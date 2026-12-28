"""Movimientos de inventario.

Todo cambio de stock pasa por `mover` o `fijar`: la suma o resta la hace la base
de datos (dos cajas a la vez no se pisan) y cada cambio queda en
`inventory_history`. Las filas con `order_id` son además la cuenta de lo que un
pedido tiene descontado, así que cancelar devuelve exactamente lo que salió y
una sola vez, aunque la receta haya cambiado.

Ninguna función hace commit: la ruta confirma o revierte la operación completa.
"""
import logging
from decimal import Decimal, ROUND_FLOOR

from sqlalchemy import text

from models import db

log = logging.getLogger('amr')

MINIMO_POR_DEFECTO = 5
PRECISION = Decimal('0.000001')
ESTADOS_CANCELADOS = {'cancelled', 'canceled', 'cancelada', 'cancelado'}

# Fragmentos SQL para una tabla `products p`; las alertas de todas las pantallas usan estos.
SQL_MINIMO = f'COALESCE(NULLIF(p.low_stock_threshold, 0), {MINIMO_POR_DEFECTO})'
# Un plato con receta no tiene stock propio: lo que se agota son sus insumos.
SQL_CONTROLA_STOCK = ('(COALESCE(p.is_raw_material, FALSE) OR NOT EXISTS '
                      '(SELECT 1 FROM recipes rc JOIN recipe_ingredients ri ON ri.recipe_id = rc.id '
                      'WHERE rc.product_id = p.id))')
SQL_ACTIVO = 'COALESCE(p.is_active, TRUE)'
SQL_ALERTA = f'({SQL_ACTIVO} AND {SQL_CONTROLA_STOCK} AND COALESCE(p.stock, 0) <= {SQL_MINIMO})'
SQL_COSTO = 'COALESCE(NULLIF(p.cost_price, 0), p.price, 0)'


class ErrorInventario(ValueError):
    """Operación imposible; el mensaje se puede mostrar al usuario."""


class StockInsuficiente(ErrorInventario):
    pass


def numero(valor, nombre='cantidad', minimo=None, estricto=False):
    """Decimal finito con 6 decimales; ErrorInventario si no es válido."""
    try:
        n = Decimal(str(valor))
        if not n.is_finite() or abs(n) >= Decimal(10) ** 10:
            raise ArithmeticError
        n = n.quantize(PRECISION)
    except ArithmeticError:
        raise ErrorInventario(f'Valor de {nombre} no válido') from None
    if minimo is not None and (n < minimo or (estricto and n == minimo)):
        raise ErrorInventario(f'El valor de {nombre} debe ser mayor que {minimo}' if estricto
                              else f'El valor de {nombre} no puede ser menor que {minimo}')
    return n


def bonito(n):
    return f'{Decimal(n):,.3f}'.rstrip('0').rstrip('.')


def nivel(stock, minimo):
    stock = Decimal(str(stock or 0))
    if stock <= 0:
        return 'agotado'
    return 'critico' if stock <= (minimo or MINIMO_POR_DEFECTO) else 'ok'


# --------------------------------------------------------------------------
# Unidades
# --------------------------------------------------------------------------

def convertir(cantidad, de_id, a_id):
    """Convierte entre unidades de la misma categoría (kg a g, docena a unidad…)."""
    cantidad = Decimal(str(cantidad))
    if de_id == a_id:
        return cantidad
    filas = db.session.execute(
        text('SELECT id, name, category, conversion_factor FROM units_of_measure WHERE id IN (:a, :b)'),
        {'a': de_id, 'b': a_id}).fetchall()
    u = {f.id: f for f in filas}
    if len(u) != 2:
        raise ErrorInventario('Unidad de medida no encontrada')
    de, a = u[de_id], u[a_id]
    if de.category != a.category:
        raise ErrorInventario(f'No se puede convertir {de.name} a {a.name}')
    return cantidad * Decimal(str(de.conversion_factor)) / Decimal(str(a.conversion_factor))


def buscar_unidad(nombre):
    """Id de una unidad por su nombre o símbolo, o None."""
    if not nombre:
        return None
    return db.session.execute(
        text('SELECT id FROM units_of_measure WHERE LOWER(symbol) = LOWER(:n) OR LOWER(name) = LOWER(:n) '
             'ORDER BY id LIMIT 1'), {'n': str(nombre).strip()}).scalar()


# --------------------------------------------------------------------------
# Movimientos
# --------------------------------------------------------------------------

def _registrar(producto_id, tipo, cambio, antes, ahora, motivo, user_id, order_id, recipe_id):
    db.session.execute(text("""
        INSERT INTO inventory_history (product_id, movement_type, quantity, previous_quantity,
                                       new_quantity, reason, user_id, order_id, recipe_id, created_at)
        VALUES (:p, :t, :q, :a, :n, :r, :u, :o, :rc, NOW())
    """), {'p': producto_id, 't': tipo, 'q': cambio, 'a': antes, 'n': ahora,
           'r': (motivo or '')[:255], 'u': user_id, 'o': order_id, 'rc': recipe_id})


def mover(producto_id, cambio, tipo, motivo, client_id, user_id,
          order_id=None, recipe_id=None, permitir_negativo=False):
    """Suma `cambio` (negativo para descontar) al stock y lo anota en el historial."""
    cambio = numero(cambio)
    datos = {'id': producto_id, 'c': client_id, 'd': cambio, 'libre': permitir_negativo or cambio >= 0}
    fila = db.session.execute(text("""
        UPDATE products
        SET stock = ROUND(CAST(COALESCE(stock, 0) + :d AS NUMERIC), 6), updated_at = NOW()
        WHERE id = :id AND client_id = :c
          AND (:libre OR ROUND(CAST(COALESCE(stock, 0) + :d AS NUMERIC), 6) >= 0)
        RETURNING stock, name, low_stock_threshold
    """), datos).fetchone()
    if not fila:
        p = db.session.execute(text('SELECT name, COALESCE(stock, 0) AS stock FROM products '
                                    'WHERE id = :id AND client_id = :c'), datos).fetchone()
        if not p:
            raise ErrorInventario('Producto no encontrado')
        raise StockInsuficiente(f'Stock insuficiente de {p.name}: hay {bonito(p.stock)} '
                                f'y se necesitan {bonito(-cambio)}')
    ahora = Decimal(str(fila.stock))
    antes = ahora - cambio
    _registrar(producto_id, tipo, cambio, antes, ahora, motivo, user_id, order_id, recipe_id)
    return {'id': producto_id, 'name': fila.name, 'antes': antes, 'stock': ahora,
            'minimo': fila.low_stock_threshold or MINIMO_POR_DEFECTO}


def fijar(producto_id, nuevo, motivo, client_id, user_id):
    """Deja el stock en `nuevo` (conteo físico)."""
    nuevo = numero(nuevo, 'stock', minimo=0)
    actual = db.session.execute(
        text('SELECT COALESCE(stock, 0) FROM products WHERE id = :id AND client_id = :c FOR UPDATE'),
        {'id': producto_id, 'c': client_id}).scalar()
    if actual is None:
        raise ErrorInventario('Producto no encontrado')
    return mover(producto_id, nuevo - Decimal(str(actual)), 'adjustment', motivo, client_id, user_id,
                 permitir_negativo=True)


def ajustar(producto_id, accion, cantidad, motivo, client_id, user_id):
    if accion == 'set':
        return fijar(producto_id, cantidad, motivo, client_id, user_id)
    if accion not in ('add', 'remove'):
        raise ErrorInventario('Tipo de ajuste no válido')
    cantidad = numero(cantidad, minimo=0, estricto=True)
    return mover(producto_id, cantidad if accion == 'add' else -cantidad, 'adjustment', motivo,
                 client_id, user_id)


def alertas_de(movimientos):
    """Productos que con estos movimientos acaban de llegar a su mínimo."""
    return [{'id': m['id'], 'name': m['name'], 'stock': float(m['stock']), 'min_stock': m['minimo'],
             'status': nivel(m['stock'], m['minimo'])}
            for m in movimientos if m['stock'] <= m['minimo'] < m['antes']]


# --------------------------------------------------------------------------
# Pedidos
# --------------------------------------------------------------------------

def insumos_de_receta(producto_id, client_id):
    """[(insumo_id, cantidad por unidad vendida en la unidad del insumo, recipe_id)]"""
    filas = db.session.execute(text("""
        SELECT ri.ingredient_id, ri.quantity, ri.unit_id, p.unit_id AS unidad_insumo, p.name, rc.id AS receta
        FROM recipes rc
        JOIN recipe_ingredients ri ON ri.recipe_id = rc.id
        JOIN products p ON p.id = ri.ingredient_id AND p.client_id = :c
        WHERE rc.product_id = :p AND rc.client_id = :c
    """), {'p': producto_id, 'c': client_id}).fetchall()
    salida = []
    for f in filas:
        try:
            q = convertir(f.quantity, f.unit_id, f.unidad_insumo) if f.unit_id and f.unidad_insumo else f.quantity
        except ErrorInventario as e:
            raise ErrorInventario(f'Revisa la receta, insumo {f.name}: {e}') from None
        salida.append((f.ingredient_id, Decimal(str(q)), f.receta))
    return salida


def _consumo(items, client_id, solo_controlados=False):
    """{producto_id: [cantidad, es_venta_directa]} de unas líneas (producto_id, cantidad)."""
    total = {}
    for producto_id, cantidad in items:
        cantidad = Decimal(str(cantidad))
        crudo = db.session.execute(
            text('SELECT COALESCE(is_raw_material, FALSE) FROM products WHERE id = :p AND client_id = :c'),
            {'p': producto_id, 'c': client_id}).scalar()
        if crudo is None:
            raise ErrorInventario('Producto no encontrado')
        receta = [] if crudo else insumos_de_receta(producto_id, client_id)
        if receta:
            for insumo, q, _ in receta:
                total.setdefault(insumo, [Decimal(0), False])[0] += q * cantidad
        elif crudo or not solo_controlados:
            linea = total.setdefault(producto_id, [Decimal(0), True])
            linea[0] += cantidad
            linea[1] = True
    return total


def _esta_cancelado(o):
    estado = lambda campo: (getattr(o, campo, None) or '').lower()
    return (estado('status') in ESTADOS_CANCELADOS or estado('delivery_status') in ESTADOS_CANCELADOS
            or (estado('payment_status') in ESTADOS_CANCELADOS and estado('delivery_status') == 'delivered'))


def bloquear_pedido(order_id):
    """Fila del pedido, reservada hasta el commit para que dos clics no actúen a la vez."""
    return db.session.execute(text('SELECT * FROM orders WHERE id = :o FOR UPDATE'), {'o': order_id}).fetchone()


def _items(order_id):
    return [(i.product_id, i.quantity) for i in db.session.execute(
        text('SELECT product_id, quantity FROM order_items WHERE order_id = :o'), {'o': order_id})]


def _descontado(order_id):
    """Lo que el pedido tiene fuera del inventario; None si es anterior a este registro.

    Cuentan las salidas posteriores a la última devolución.
    """
    filas = db.session.execute(text("""
        SELECT id, product_id, movement_type, quantity FROM inventory_history
        WHERE order_id = :o ORDER BY id
    """), {'o': order_id}).fetchall()
    if not filas:
        return None
    ultima = max((f.id for f in filas if f.movement_type == 'return'), default=0)
    total = {}
    for f in filas:
        if f.movement_type == 'sale' and f.id > ultima:
            total[f.product_id] = total.get(f.product_id, Decimal(0)) - Decimal(str(f.quantity))
    return total


def descontar_pedido(order_id, client_id, user_id):
    """Descuenta un pedido entero o nada. Un plato puede dejar insumos en negativo:
    ya se está sirviendo, y el negativo avisa de que falta registrar una compra."""
    movimientos = []
    for producto_id, (cantidad, directa) in sorted(_consumo(_items(order_id), client_id).items()):
        movimientos.append(mover(producto_id, -cantidad, 'sale', f'Venta, pedido #{order_id}', client_id,
                                 user_id, order_id=order_id, permitir_negativo=not directa))
    return movimientos


def _devolver(order_id, cantidades, client_id, user_id):
    return [mover(p, q, 'return', f'Devolución, pedido #{order_id}', client_id, user_id, order_id=order_id)
            for p, q in sorted(cantidades.items())]


def ajustar_pedido(antes, order_id, user_id, eliminado=False):
    """Iguala el inventario al estado del pedido: activo = descontado, cancelado = devuelto.

    `antes` es la fila obtenida con `bloquear_pedido` antes de cambiar el estado.
    """
    client_id = antes.client_id
    fuera = eliminado or _esta_cancelado(bloquear_pedido(order_id))
    descontado = _descontado(order_id)
    if descontado is None:
        # Pedido anterior a este registro. Entonces solo se descontaban materias primas y
        # recetas, y solo devolvían el estado «cancelada» y la entrega cancelada.
        ya_devuelto = ((antes.status or '') == 'cancelada'
                       or (getattr(antes, 'delivery_status', None) or '') == 'cancelled')
        if fuera == ya_devuelto:
            return []
        if not fuera:
            return descontar_pedido(order_id, client_id, user_id)
        cantidades = {p: q for p, (q, _) in _consumo(_items(order_id), client_id, True).items()}
        return _devolver(order_id, cantidades, client_id, user_id)
    if fuera:
        return _devolver(order_id, descontado, client_id, user_id)
    return [] if descontado else descontar_pedido(order_id, client_id, user_id)


# --------------------------------------------------------------------------
# Compras
# --------------------------------------------------------------------------

def recibir_linea(producto_id, cantidad, unit_id, subtotal, motivo, client_id, user_id):
    """Entra una línea de compra: convierte unidades, suma stock y actualiza el costo promedio."""
    p = db.session.execute(text("""
        SELECT name, unit_id, unit, COALESCE(stock, 0) AS stock, cost_price
        FROM products WHERE id = :p AND client_id = :c FOR UPDATE
    """), {'p': producto_id, 'c': client_id}).fetchone()
    if not p:
        raise ErrorInventario('Uno de los productos de la orden ya no existe')
    unidad = p.unit_id
    if not unidad and unit_id:
        # Productos creados sin unidad: se usa la que tienen escrita o la de esta compra
        unidad = buscar_unidad(p.unit) or unit_id
        db.session.execute(text('UPDATE products SET unit_id = :u WHERE id = :p'), {'u': unidad, 'p': producto_id})
    try:
        entra = convertir(cantidad, unit_id, unidad) if unit_id and unidad else Decimal(str(cantidad))
    except ErrorInventario as e:
        raise ErrorInventario(f'{p.name}: {e}') from None
    m = mover(producto_id, entra, 'purchase', motivo, client_id, user_id)
    if subtotal and entra > 0:
        costo = Decimal(str(subtotal)) / entra
        previo = max(Decimal(str(p.stock)), Decimal(0))
        anterior = Decimal(str(p.cost_price or 0))
        promedio = (previo * anterior + Decimal(str(subtotal))) / (previo + entra) if anterior > 0 else costo
        db.session.execute(text('UPDATE products SET last_cost = :l, cost_price = :a WHERE id = :p'),
                           {'l': costo.quantize(PRECISION), 'a': promedio.quantize(PRECISION), 'p': producto_id})
    return m


# --------------------------------------------------------------------------
# Consultas
# --------------------------------------------------------------------------

def platos_disponibles(client_id):
    """{producto con receta: cuántos se pueden preparar con los insumos actuales}"""
    filas = db.session.execute(text("""
        SELECT rc.product_id, ri.quantity, COALESCE(i.stock, 0) AS stock,
               CASE WHEN ur.category = ui.category THEN ur.conversion_factor ELSE 1 END AS f_receta,
               CASE WHEN ur.category = ui.category THEN ui.conversion_factor ELSE 1 END AS f_insumo
        FROM recipes rc
        JOIN products p ON p.id = rc.product_id AND NOT COALESCE(p.is_raw_material, FALSE)
        JOIN recipe_ingredients ri ON ri.recipe_id = rc.id
        JOIN products i ON i.id = ri.ingredient_id
        LEFT JOIN units_of_measure ur ON ur.id = ri.unit_id
        LEFT JOIN units_of_measure ui ON ui.id = i.unit_id
        WHERE rc.client_id = :c AND ri.quantity > 0
    """), {'c': client_id}).fetchall()
    salida = {}
    for f in filas:
        por_plato = Decimal(str(f.quantity)) * Decimal(str(f.f_receta)) / Decimal(str(f.f_insumo))
        n = max(0, int((Decimal(str(f.stock)) / por_plato).to_integral_value(ROUND_FLOOR)))
        salida[f.product_id] = min(n, salida.get(f.product_id, n))
    return salida


def resumen(client_id):
    """Conteos y valor del inventario, con el mismo criterio que las alertas."""
    f = db.session.execute(text(f"""
        SELECT COUNT(*) AS productos,
               COUNT(*) FILTER (WHERE {SQL_ALERTA} AND COALESCE(p.stock, 0) <= 0) AS agotados,
               COUNT(*) FILTER (WHERE {SQL_ALERTA} AND COALESCE(p.stock, 0) > 0) AS criticos,
               COALESCE(SUM({SQL_COSTO} * GREATEST(COALESCE(p.stock, 0), 0)), 0) AS valor
        FROM products p WHERE p.client_id = :c AND {SQL_ACTIVO}
    """), {'c': client_id}).fetchone()
    return {'productos': f.productos, 'agotados': f.agotados, 'criticos': f.criticos,
            'valor': round(float(f.valor), 2)}


# --------------------------------------------------------------------------
# Esquema
# --------------------------------------------------------------------------

def preparar_esquema():
    """Deja la base lista para cantidades con decimales. Solo amplía: no borra ni recorta nada."""
    tipos = {(f.table_name, f.column_name): f for f in db.session.execute(text("""
        SELECT table_name, column_name, data_type, numeric_scale FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name IN ('products', 'inventory_history', 'ordenes_compra')
    """))}
    db.session.rollback()
    cambios = []
    for columna in ('stock', 'cost_price', 'last_cost'):
        c = tipos.get(('products', columna))
        if c and (c.data_type in ('integer', 'bigint', 'smallint')
                  or (c.data_type == 'numeric' and c.numeric_scale is not None and c.numeric_scale < 6)):
            cambios.append(f'ALTER TABLE products ALTER COLUMN {columna} TYPE NUMERIC(18, 6)')
        elif not c and ('products', 'id') in tipos:
            cambios.append(f'ALTER TABLE products ADD COLUMN IF NOT EXISTS {columna} NUMERIC(18, 6)')
    if ('inventory_history', 'id') not in tipos and ('products', 'id') in tipos:
        cambios.append("""CREATE TABLE IF NOT EXISTS inventory_history (
            id SERIAL PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id),
            movement_type VARCHAR(50) NOT NULL, quantity DOUBLE PRECISION NOT NULL,
            previous_quantity DOUBLE PRECISION NOT NULL, new_quantity DOUBLE PRECISION NOT NULL,
            reason VARCHAR(255), order_id INTEGER, recipe_id INTEGER, user_id INTEGER, created_at TIMESTAMP)""")
    elif ('inventory_history', 'id') in tipos:
        for columna in ('order_id', 'recipe_id'):
            if ('inventory_history', columna) not in tipos:
                cambios.append(f'ALTER TABLE inventory_history ADD COLUMN IF NOT EXISTS {columna} INTEGER')
        for columna in ('quantity', 'previous_quantity', 'new_quantity'):
            c = tipos.get(('inventory_history', columna))
            if c and c.data_type != 'double precision':
                cambios.append(f'ALTER TABLE inventory_history ALTER COLUMN {columna} TYPE DOUBLE PRECISION')
    if ('ordenes_compra', 'id') in tipos:
        for columna in ('fecha_recepcion', 'fecha_pago'):
            if ('ordenes_compra', columna) not in tipos:
                cambios.append(f'ALTER TABLE ordenes_compra ADD COLUMN IF NOT EXISTS {columna} TIMESTAMP')
    if ('products', 'id') in tipos:
        cambios += ['CREATE INDEX IF NOT EXISTS ix_inventory_history_order ON inventory_history (order_id)',
                    'CREATE INDEX IF NOT EXISTS ix_inventory_history_product ON inventory_history (product_id)']
    for ddl in cambios:
        try:
            db.session.execute(text("SET LOCAL lock_timeout = '5s'"))
            db.session.execute(text(ddl))
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            log.error('No se pudo preparar el esquema de inventario (%s): %s', ddl.split('(')[0].strip(), e)
