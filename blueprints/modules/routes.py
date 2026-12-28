from flask import Blueprint, redirect, render_template, g, url_for
from flask_login import login_required

modules_bp = Blueprint('modules', __name__, template_folder='templates')

@modules_bp.route('/calendario')
@login_required
def calendario():
    """Página del módulo."""
    return render_template('modules/calendario.html')

@modules_bp.route('/inicio')
@login_required
def Inicio():
    """Página del módulo."""
    return render_template('modules/Inicio.html')

@modules_bp.route('/ventascat')
@login_required
def VentasCatalogo():
    """Página del módulo."""
    return render_template('modules/ventascat.html')

@modules_bp.route('/contabilidad')
@login_required
def contabilidad():
    """Página del módulo."""
    return render_template('modules/contabilidad.html')

@modules_bp.route('/compras')
@login_required
def compras():
    """Página del módulo."""
    return render_template('modules/compras.html')

@modules_bp.route('/finanzas')
@login_required
def finanzas():
    """Página del módulo."""
    return render_template('modules/finanzas.html')

@modules_bp.route('/menu-digital')
@login_required
def menudigital():
    """Página del módulo."""
    return render_template('modules/menu-digital.html')

@modules_bp.route('/catalogo-digital')
@login_required
def catalogoigital():
    """Página del módulo."""
    return render_template('modules/catalogo-digital.html')
@modules_bp.route('/ventas')
@login_required
def ventas():
    """Página del módulo."""
    return render_template('modules/ventas.html')

@modules_bp.route('/nomina')
@login_required
def nomina():
    """Página del módulo."""
    return render_template('modules/nomina.html')

@modules_bp.route('/pedidos')
@login_required
def pedidos():
    """Página del módulo."""
    return render_template('modules/pedidos.html')

@modules_bp.route('/productos')
@login_required
def productos():
    """Página del módulo."""
    return render_template('modules/productos.html')

@modules_bp.route('/recetas-inventario')
@login_required
def recetasinventario():
    """Página del módulo."""
    return render_template('modules/recetas_inventario.html')

@modules_bp.route('/reportes')
@login_required
def reportes():
    """Página del módulo."""
    return render_template('modules/reportes.html')

@modules_bp.route('/turnos')
@login_required
def turnos():
    """Página del módulo."""
    return render_template('modules/turnos.html')

@modules_bp.route('/facturacion')
@login_required
def facturacion():
    """Página del módulo."""
    return render_template('modules/facturacion.html')


@modules_bp.route('/calidad')
@login_required
def calidad():
    """Página del módulo."""
    return render_template('modules/calidad.html')

@modules_bp.route('/crm')
@login_required
def crm():
    """Página del módulo."""
    return render_template('modules/crm.html')

@modules_bp.route('/clientes')
@login_required
def clientes():
    """Módulo Clientes para usuarios normales"""
    return render_template('modules/clientes.html')

@modules_bp.route('/')
@login_required
def inicio():
    """Página de inicio - redirige al primer módulo activo"""
    if hasattr(g, 'modules') and g.modules and len(g.modules) > 0:
        first_module = g.modules[0]
        if hasattr(first_module, 'route') and first_module.route:
            return redirect(first_module.route)
        else:
            return redirect(f'/{first_module.name}')
    else:
        return redirect(url_for('auth.no_modules'))

