# dashboard_routes.py - APIs específicas para el dashboard
from flask import Blueprint, jsonify, request
from flask_login import login_required, current_user
from sqlalchemy import text
import json
from datetime import datetime, timedelta

# Blueprint único con nombre específico
dashboard_bp = Blueprint('dashboard_api', __name__, url_prefix='/api/dashboard')

# =============================================================================
# FUNCIÓN PARA IMPORTACIÓN DIFERIDA DE DB
# =============================================================================

def get_db():
    """Importación diferida para evitar circular imports"""
    from app import db
    return db

# =============================================================================
# FUNCIONES AUXILIARES
# =============================================================================

def get_user_department(user_id):
    """Obtener el department del usuario"""
    try:
        db = get_db()
        result = db.session.execute(
            text("SELECT department FROM users WHERE id = :user_id"),
            {'user_id': user_id}
        ).fetchone()
        return result[0] if result else None
    except Exception as e:
        print(f"❌ Error obteniendo department: {str(e)}")
        return None

def is_general_admin():
    """Verificar si el usuario actual tiene department = 'GeneralAdmin'"""
    if not current_user or not current_user.is_authenticated:
        return False
    
    # Obtener el department del usuario actual
    user_department = get_user_department(current_user.id)
    return user_department == 'GeneralAdmin'

def check_permissions(client_id):
    """Verificar permisos para acceder a datos de un cliente específico"""
    # Si es GeneralAdmin, puede acceder a todo
    if is_general_admin():
        return True
    
    # Usuario regular: solo puede acceder a su propio cliente
    if hasattr(current_user, 'client_id') and current_user.client_id == client_id:
        return True
    
    return False
    
# =============================================================================
# RUTAS PRINCIPALES DEL DASHBOARD
# =============================================================================
@dashboard_bp.route('/orders', methods=['GET'])
@login_required
def get_dashboard_orders():
    """
    Obtener órdenes con filtros avanzados para el dashboard
    Parámetros:
    - client_id: ID del cliente (opcional)
    - start_date: Fecha inicio (YYYY-MM-DD)
    - end_date: Fecha fin (YYYY-MM-DD)
    - status: Estado de la orden (sold, pending, etc.)
    - limit: Límite de resultados
    """
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        # Obtener parámetros de filtro
        client_id = request.args.get('client_id')
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')
        status = request.args.get('status')
        limit = request.args.get('limit', 50)
        
        print(f"📊 Dashboard Orders - Parámetros recibidos:")
        print(f"  client_id: {client_id}")
        print(f"  start_date: {start_date}")
        print(f"  end_date: {end_date}")
        print(f"  status: {status}")
        print(f"  limit: {limit}, tipo: {type(limit)}")
        print(f"  usuario: {current_user.id}, client_id: {getattr(current_user, 'client_id', None)}")
        
        # Construir consulta base
        query = """
            SELECT 
                id, customer_name, customer_phone, delivery_address,
                table_number, payment_method, total, status,
                created_by, created_at, updated_at,
                payment_status, delivery_status, client_id
            FROM orders 
            WHERE 1=1
        """
        params = {}
        
        # Si el usuario NO es GeneralAdmin, solo puede ver órdenes de su cliente
        if not is_general_admin():
            if hasattr(current_user, 'client_id') and current_user.client_id:
                client_id = current_user.client_id
                query += " AND client_id = :client_id"
                params['client_id'] = client_id
                print(f"  🔒 Usuario no es GeneralAdmin, filtrando por su client_id: {client_id}")
        # Si el usuario ES GeneralAdmin y se especificó un client_id, filtrar por él
        elif client_id and client_id != 'all':
            query += " AND client_id = :client_id"
            params['client_id'] = client_id
            print(f"  🔍 GeneralAdmin filtrando por client_id: {client_id}")
        
        # Filtrar por fecha
        if start_date and end_date:
            query += " AND DATE(created_at) BETWEEN :start_date AND :end_date"
            params['start_date'] = start_date
            params['end_date'] = end_date
        elif start_date:
            query += " AND DATE(created_at) >= :start_date"
            params['start_date'] = start_date
        elif end_date:
            query += " AND DATE(created_at) <= :end_date"
            params['end_date'] = end_date
        
        # Filtrar por estado
        if status:
            query += " AND status = :status"
            params['status'] = status
        
        # Ordenar
        query += " ORDER BY created_at DESC"
        
        # CORRECCIÓN: Manejar limit correctamente
        try:
            if limit:
                # Convertir limit a entero
                if isinstance(limit, str):
                    limit_int = int(limit)
                else:
                    limit_int = int(limit)
                
                if limit_int > 0:
                    query += f" LIMIT {limit_int}"
                    print(f"  ✅ Aplicando LIMIT: {limit_int}")
                else:
                    print(f"  ⚠️ Limit no válido: {limit}, usando valor por defecto")
                    query += " LIMIT 50"
            else:
                print(f"  ⚠️ Limit no proporcionado, usando valor por defecto")
                query += " LIMIT 50"
        except (ValueError, TypeError) as e:
            print(f"  ⚠️ Error con parámetro limit '{limit}': {e}, usando valor por defecto")
            query += " LIMIT 50"
        
        print(f"  📋 Query SQL: {query}")
        print(f"  📋 Params: {params}")
        
        # Ejecutar consulta
        orders_result = db.session.execute(text(query), params).fetchall()
        
        print(f"  ✅ {len(orders_result)} órdenes encontradas")
        
        # Formatear resultados
        orders = []
        for order in orders_result:
            order_data = {
                'id': order.id,
                'order_number': f"ORD-{order.id:06d}",
                'customer_name': order.customer_name,
                'customer_phone': order.customer_phone,
                'delivery_address': order.delivery_address or '',
                'table_number': order.table_number or '',
                'total': float(order.total) if order.total else 0.0,
                'payment_method': order.payment_method,
                'status': order.status or 'pending',
                'created_at': order.created_at.isoformat() if order.created_at else None,
                'updated_at': order.updated_at.isoformat() if order.updated_at else None,
                'payment_status': order.payment_status or 'pending',
                'delivery_status': order.delivery_status or 'pending',
                'client_id': order.client_id
            }
            orders.append(order_data)
        
        return jsonify({
            'success': True,
            'orders': orders,
            'count': len(orders),
            'filters': {
                'client_id': client_id,
                'start_date': start_date,
                'end_date': end_date,
                'status': status
            }
        })
        
    except Exception as e:
        print(f"❌ Error en get_dashboard_orders: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'message': f'Error interno del servidor: {str(e)}'
        }), 500
@dashboard_bp.route('/products/list', methods=['GET'])
@login_required
def get_dashboard_products():
    """
    Obtener productos con filtros para el dashboard
    Parámetros:
    - client_id: ID del cliente (opcional)
    """
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        # Obtener parámetros de filtro
        client_id = request.args.get('client_id')
        
        print(f"📦 Dashboard Products - Parámetros recibidos:")
        print(f"  client_id: {client_id}")
        print(f"  usuario: {current_user.id}, client_id: {getattr(current_user, 'client_id', None)}")
        
        # Construir consulta base
        query = """
            SELECT 
                id, name, description, price, cost, stock, low_stock_threshold,
                category, brand, sku, barcode, unit, client_id, is_active,
                created_at, updated_at
            FROM products 
            WHERE is_active = TRUE
        """
        params = {}
        
        # Si el usuario NO es GeneralAdmin, solo puede ver productos de su cliente
        if not is_general_admin():
            if hasattr(current_user, 'client_id') and current_user.client_id:
                client_id = current_user.client_id
                query += " AND client_id = :client_id"
                params['client_id'] = client_id
                print(f"  🔒 Usuario no es GeneralAdmin, filtrando por su client_id: {client_id}")
        # Si el usuario ES GeneralAdmin y se especificó un client_id, filtrar por él
        elif client_id and client_id != 'all':
            query += " AND client_id = :client_id"
            params['client_id'] = client_id
            print(f"  🔍 GeneralAdmin filtrando por client_id: {client_id}")
        
        query += " ORDER BY name"
        
        print(f"  📋 Query SQL: {query}")
        print(f"  📋 Params: {params}")
        
        # Ejecutar consulta
        products_result = db.session.execute(text(query), params).fetchall()
        
        print(f"  ✅ {len(products_result)} productos encontrados")
        
        # Formatear resultados
        products = []
        for product in products_result:
            product_data = {
                'id': product.id,
                'name': product.name,
                'description': product.description or '',
                'price': float(product.price) if product.price else 0.0,
                'cost': float(product.cost) if product.cost else 0.0,
                'stock': int(product.stock) if product.stock else 0,
                'low_stock_threshold': int(product.low_stock_threshold) if product.low_stock_threshold else 5,
                'category': product.category or '',
                'brand': product.brand or '',
                'sku': product.sku or '',
                'barcode': product.barcode or '',
                'unit': product.unit or 'unidad',
                'client_id': product.client_id,
                'is_active': bool(product.is_active),
                'created_at': product.created_at.isoformat() if product.created_at else None,
                'updated_at': product.updated_at.isoformat() if product.updated_at else None
            }
            products.append(product_data)
        
        return jsonify({
            'success': True,
            'products': products,
            'count': len(products),
            'filters': {
                'client_id': client_id
            }
        })
        
    except Exception as e:
        print(f"❌ Error en get_dashboard_products: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'message': f'Error interno del servidor: {str(e)}'
        }), 500

@dashboard_bp.route('/summary', methods=['GET'])
@login_required
def get_dashboard_summary():
    """
    Obtener resumen de métricas para el dashboard
    Parámetros:
    - client_id: ID del cliente (opcional)
    - start_date: Fecha inicio (YYYY-MM-DD)
    - end_date: Fecha fin (YYYY-MM-DD)
    """
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        client_id = request.args.get('client_id')
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')
        
        print(f"📊 Dashboard Summary - Parámetros:")
        print(f"  client_id: {client_id}")
        print(f"  start_date: {start_date}")
        print(f"  end_date: {end_date}")
        
        summary = {
            'total_orders': 0,
            'total_sales': 0.0,
            'pending_orders': 0,
            'pending_sales': 0.0,
            'sold_orders': 0,
            'sold_sales': 0.0,
            'critical_stock': 0,
            'total_products': 0
        }
        
        # 1. Obtener estadísticas de órdenes
        orders_query = """
            SELECT 
                COUNT(*) as total_orders,
                SUM(CASE WHEN status = 'sold' THEN total ELSE 0 END) as sold_sales,
                SUM(CASE WHEN status = 'pending' THEN total ELSE 0 END) as pending_sales,
                COUNT(CASE WHEN status = 'sold' THEN 1 END) as sold_orders,
                COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_orders,
                SUM(total) as total_sales
            FROM orders 
            WHERE 1=1
        """
        orders_params = {}
        
        # Aplicar filtros
        if client_id and client_id != 'all':
            orders_query += " AND client_id = :client_id"
            orders_params['client_id'] = client_id
        
        if start_date and end_date:
            orders_query += " AND DATE(created_at) BETWEEN :start_date AND :end_date"
            orders_params['start_date'] = start_date
            orders_params['end_date'] = end_date
        
        orders_result = db.session.execute(text(orders_query), orders_params).fetchone()
        
        if orders_result:
            summary['total_orders'] = orders_result.total_orders or 0
            summary['total_sales'] = float(orders_result.total_sales or 0)
            summary['pending_orders'] = orders_result.pending_orders or 0
            summary['pending_sales'] = float(orders_result.pending_sales or 0)
            summary['sold_orders'] = orders_result.sold_orders or 0
            summary['sold_sales'] = float(orders_result.sold_sales or 0)
        
        # 2. Obtener estadísticas de productos
        products_query = """
            SELECT 
                COUNT(*) as total_products,
                COUNT(CASE WHEN stock <= low_stock_threshold THEN 1 END) as critical_stock
            FROM products 
            WHERE is_active = TRUE
        """
        products_params = {}
        
        if client_id and client_id != 'all':
            products_query += " AND client_id = :client_id"
            products_params['client_id'] = client_id
        
        products_result = db.session.execute(text(products_query), products_params).fetchone()
        
        if products_result:
            summary['total_products'] = products_result.total_products or 0
            summary['critical_stock'] = products_result.critical_stock or 0
        
        print(f"  📊 Resumen calculado: {summary}")
        
        return jsonify({
            'success': True,
            'summary': summary,
            'filters': {
                'client_id': client_id,
                'start_date': start_date,
                'end_date': end_date
            }
        })
        
    except Exception as e:
        print(f"❌ Error en get_dashboard_summary: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'message': f'Error interno del servidor: {str(e)}'
        }), 500

# =============================================================================
# RUTAS DE USUARIO Y CLIENTES
# =============================================================================

@dashboard_bp.route('/current-user', methods=['GET'])
@login_required
def get_current_user_info():
    """Obtiene la información del usuario actual"""
    try:
        # Obtener department del usuario
        user_department = get_user_department(current_user.id)
        
        user_data = {
            'id': current_user.id,
            'username': current_user.username,
            'email': getattr(current_user, 'email', ''),
            'full_name': getattr(current_user, 'full_name', ''),
            'role': current_user.role,
            'client_id': getattr(current_user, 'client_id', None),
            'is_active': getattr(current_user, 'is_active', True),
            'is_blocked': getattr(current_user, 'is_blocked', False),
            'department': user_department,
            'is_general_admin': user_department == 'GeneralAdmin'
        }
        
        return jsonify({
            'success': True,
            'user': user_data
        })
    except Exception as e:
        print(f"❌ Error obteniendo usuario actual: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Error obteniendo usuario: {str(e)}'
        }), 500

@dashboard_bp.route('/clients/by-owner', methods=['GET'])
@login_required
def get_clients_by_owner():
    """Obtiene clientes por owner_names (solo para GeneralAdmin)"""
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        # Verificar si el usuario es GeneralAdmin
        if not is_general_admin():
            return jsonify({
                'success': False,
                'message': 'No autorizado. Se requiere department = "GeneralAdmin"'
            }), 403
        
        owner_names = request.args.get('owner_names', '')
        if not owner_names:
            return jsonify({
                'success': False,
                'message': 'Se requiere el parámetro owner_names'
            }), 400
        
        query = text("""
            SELECT id, business_name, ruc, email, phone, owner_names, 
                   created_at, is_active
            FROM clients 
            WHERE owner_names LIKE :owner_pattern
            ORDER BY business_name
        """)
        
        clients = db.session.execute(query, {
            'owner_pattern': f'%{owner_names}%'
        }).fetchall()
        
        clients_list = []
        for client in clients:
            clients_list.append({
                'id': client[0],
                'business_name': client[1],
                'ruc': client[2],
                'email': client[3],
                'phone': client[4],
                'owner_names': client[5],
                'created_at': client[6].isoformat() if client[6] else None,
                'is_active': bool(client[7]) if client[7] is not None else True
            })
        
        return jsonify({
            'success': True,
            'clients': clients_list,
            'count': len(clients_list)
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo clientes por owner: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Error obteniendo clientes: {str(e)}'
        }), 500

@dashboard_bp.route('/products/client/<int:client_id>', methods=['GET'])
@login_required
def get_client_products(client_id):
    """Obtener productos de un cliente específico"""
    try:
        db = get_db()  # Obtener la conexión a la base de datos
        
        print(f"📦 Obteniendo productos para cliente ID: {client_id}")
        print(f"👤 Usuario actual: {current_user.id}, client_id: {getattr(current_user, 'client_id', None)}")
        
        # Verificar permisos
        if not check_permissions(client_id):
            print(f"❌ Permiso denegado para cliente {client_id}")
            return jsonify({
                'success': False,
                'message': 'No autorizado para ver productos de este cliente'
            }), 403
        
        # Consulta CORREGIDA según la estructura real de la tabla
        query = text("""
            SELECT 
                id, name, description, price, cost_price, stock, 
                low_stock_threshold, category, brand, code, 
                sku, unit, client_id, is_active,
                created_at, updated_at, image_url
            FROM products 
            WHERE client_id = :client_id
            ORDER BY name
        """)
        
        print(f"📋 Ejecutando consulta para cliente {client_id}")
        
        products = db.session.execute(query, {'client_id': client_id}).fetchall()
        
        print(f"✅ {len(products)} productos encontrados para cliente {client_id}")
        
        # Convertir a diccionario
        products_list = []
        for product in products:
            try:
                product_dict = {
                    'id': product[0],
                    'name': product[1],
                    'description': product[2] or '',
                    'price': float(product[3]) if product[3] else 0.0,
                    'cost_price': float(product[4]) if product[4] else 0.0,
                    'stock': int(product[5]) if product[5] else 0,
                    'low_stock_threshold': int(product[6]) if product[6] else 5,
                    'category': product[7] or '',
                    'brand': product[8] or '',
                    'code': product[9] or '',
                    'sku': product[10] or '',
                    'unit': product[11] or 'unidad',
                    'client_id': product[12],
                    'is_active': bool(product[13]),
                    'created_at': product[14].isoformat() if product[14] else None,
                    'updated_at': product[15].isoformat() if product[15] else None,
                    'image_url': product[16] or ''
                }
                
                # Determinar si es materia prima basado en el nombre de la categoría
                category_name = (product_dict.get('category') or '').lower()
                product_dict['is_raw_material'] = (
                    'materia prima' in category_name or
                    'raw material' in category_name or
                    'insumo' in category_name
                )
                
                products_list.append(product_dict)
                
            except Exception as e:
                print(f"⚠️ Error procesando producto: {e}")
                continue
        
        return jsonify({
            'success': True,
            'products': products_list,
            'count': len(products_list),
            'client_id': client_id
        })
        
    except Exception as e:
        print(f"❌ Error crítico obteniendo productos del cliente {client_id}: {str(e)}")
        import traceback
        error_details = traceback.format_exc()
        print(f"🔍 Detalles del error:\n{error_details}")
        
        return jsonify({
            'success': False,
            'message': f'Error obteniendo productos: {str(e)}'
        }), 500
        
@dashboard_bp.route('/clients/<int:client_id>', methods=['GET'])
@login_required
def get_client_by_id(client_id):
    """Obtiene un cliente específico por ID"""
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        # Verificar permisos: GeneralAdmin puede ver todos, otros solo su propio cliente
        if not is_general_admin() and getattr(current_user, 'client_id', None) != client_id:
            return jsonify({
                'success': False,
                'message': 'No autorizado para ver este cliente'
            }), 403
        
        query = text("""
            SELECT id, business_name, ruc, email, phone, owner_names,
                   direccion_matriz, nombre_comercial, created_at, updated_at,
                   is_active, ambiente_sri, tipo_emision
            FROM clients 
            WHERE id = :client_id
        """)
        
        client = db.session.execute(query, {'client_id': client_id}).fetchone()
        
        if not client:
            return jsonify({
                'success': False,
                'message': 'Cliente no encontrado'
            }), 404
        
        client_data = {
            'id': client[0],
            'business_name': client[1],
            'ruc': client[2],
            'email': client[3],
            'phone': client[4],
            'owner_names': client[5],
            'direccion_matriz': client[6],
            'nombre_comercial': client[7],
            'created_at': client[8].isoformat() if client[8] else None,
            'updated_at': client[9].isoformat() if client[9] else None,
            'is_active': bool(client[10]) if client[10] is not None else True,
            'ambiente_sri': client[11],
            'tipo_emision': client[12]
        }
        
        return jsonify({
            'success': True,
            'client': client_data
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo cliente: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Error obteniendo cliente: {str(e)}'
        }), 500

# =============================================================================
# RUTAS DE MÉTRICAS Y ANÁLISIS
# =============================================================================

@dashboard_bp.route('/metrics/client/<int:client_id>', methods=['GET'])
@login_required
def get_client_metrics(client_id):
    """Obtiene métricas de un cliente específico"""
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        from datetime import datetime, timedelta
        
        # Verificar permisos
        if not check_permissions(client_id):
            return jsonify({
                'success': False,
                'message': 'No autorizado para ver métricas de este cliente'
            }), 403
        
        # Métricas básicas
        metrics = {
            'client_id': client_id,
            'today': datetime.now().strftime('%Y-%m-%d'),
            'period': 'daily'
        }
        
        # 1. Total de productos
        try:
            product_count = db.session.execute(
                text("SELECT COUNT(*) FROM products WHERE client_id = :client_id"),
                {'client_id': client_id}
            ).scalar()
            metrics['total_products'] = product_count or 0
        except:
            metrics['total_products'] = 0
        
        # 2. Productos con stock bajo (menos de 10)
        try:
            low_stock_count = db.session.execute(
                text("SELECT COUNT(*) FROM products WHERE client_id = :client_id AND stock < 10"),
                {'client_id': client_id}
            ).scalar()
            metrics['low_stock_products'] = low_stock_count or 0
        except:
            metrics['low_stock_products'] = 0
        
        # 3. Órdenes del día
        try:
            today = datetime.now().date()
            today_orders = db.session.execute(
                text("SELECT COUNT(*) FROM orders WHERE client_id = :client_id AND DATE(created_at) = :today"),
                {'client_id': client_id, 'today': today}
            ).scalar()
            metrics['today_orders'] = today_orders or 0
        except:
            metrics['today_orders'] = 0
        
        # 4. Total de ventas del día
        try:
            today_sales = db.session.execute(
                text("SELECT COALESCE(SUM(total), 0) FROM orders WHERE client_id = :client_id AND DATE(created_at) = :today AND status = 'completed'"),
                {'client_id': client_id, 'today': today}
            ).scalar()
            metrics['today_sales'] = float(today_sales) if today_sales else 0.0
        except:
            metrics['today_sales'] = 0.0
        
        # 5. Órdenes pendientes
        try:
            pending_orders = db.session.execute(
                text("SELECT COUNT(*) FROM orders WHERE client_id = :client_id AND status IN ('pending', 'processing')"),
                {'client_id': client_id}
            ).scalar()
            metrics['pending_orders'] = pending_orders or 0
        except:
            metrics['pending_orders'] = 0
        
        return jsonify({
            'success': True,
            'metrics': metrics
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo métricas del cliente: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Error obteniendo métricas: {str(e)}'
        }), 500

@dashboard_bp.route('/products/client/<int:client_id>/count', methods=['GET'])
@login_required
def get_client_products_count(client_id):
    """Obtiene el conteo de productos de un cliente"""
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        # Verificar permisos
        if not check_permissions(client_id):
            return jsonify({
                'success': False,
                'message': 'No autorizado'
            }), 403
        
        # Conteo total de productos
        total_count = db.session.execute(
            text("SELECT COUNT(*) FROM products WHERE client_id = :client_id"),
            {'client_id': client_id}
        ).scalar()
        
        # Conteo por categoría
        category_query = text("""
            SELECT category, COUNT(*) as count 
            FROM products 
            WHERE client_id = :client_id 
            GROUP BY category
        """)
        
        category_counts = db.session.execute(category_query, {'client_id': client_id}).fetchall()
        
        categories = []
        for cat in category_counts:
            categories.append({
                'category': cat[0] or 'Sin categoría',
                'count': cat[1]
            })
        
        return jsonify({
            'success': True,
            'client_id': client_id,
            'total_products': total_count or 0,
            'by_category': categories
        })
        
    except Exception as e:
        print(f"❌ Error contando productos: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Error contando productos: {str(e)}'
        }), 500

@dashboard_bp.route('/activity/client/<int:client_id>', methods=['GET'])
@login_required
def get_client_activity(client_id):
    """Obtiene actividad reciente de un cliente"""
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        from datetime import datetime, timedelta
        
        # Verificar permisos
        if not check_permissions(client_id):
            return jsonify({
                'success': False,
                'message': 'No autorizado para ver actividad de este cliente'
            }), 403
        
        # Obtener los últimos 7 días de actividad
        seven_days_ago = (datetime.now() - timedelta(days=7)).date()
        
        activity = []
        
        # 1. Órdenes recientes
        try:
            recent_orders = db.session.execute(text("""
                SELECT id, total, status, created_at, customer_name
                FROM orders 
                WHERE client_id = :client_id AND DATE(created_at) >= :since_date
                ORDER BY created_at DESC 
                LIMIT 10
            """), {
                'client_id': client_id,
                'since_date': seven_days_ago
            }).fetchall()
            
            for order in recent_orders:
                activity.append({
                    'type': 'order',
                    'id': order[0],
                    'order_number': order[1],
                    'total': float(order[2]) if order[2] else 0.0,
                    'status': order[3],
                    'created_at': order[4].isoformat() if order[4] else None,
                    'customer_name': order[5],
                    'description': f'Nueva orden #{order[1]} - {order[5]}'
                })
        except Exception as e:
            print(f"⚠️ Error obteniendo órdenes: {e}")
        
        # 2. Ajustes de inventario recientes
        try:
            recent_adjustments = db.session.execute(text("""
                SELECT a.id, p.name, a.quantity, a.adjustment_type, a.reason, a.created_at
                FROM inventory_adjustments a
                JOIN products p ON a.product_id = p.id
                WHERE p.client_id = :client_id AND DATE(a.created_at) >= :since_date
                ORDER BY a.created_at DESC 
                LIMIT 10
            """), {
                'client_id': client_id,
                'since_date': seven_days_ago
            }).fetchall()
            
            for adj in recent_adjustments:
                activity.append({
                    'type': 'inventory_adjustment',
                    'id': adj[0],
                    'product_name': adj[1],
                    'quantity': adj[2],
                    'adjustment_type': adj[3],
                    'reason': adj[4],
                    'created_at': adj[5].isoformat() if adj[5] else None,
                    'description': f'Ajuste de inventario: {adj[3]} {adj[2]} unidades de {adj[1]}'
                })
        except Exception as e:
            print(f"⚠️ Error obteniendo ajustes: {e}")
        
        # 3. Facturas recientes
        try:
            recent_invoices = db.session.execute(text("""
                SELECT id, clave_acceso, estado_sri, created_at, total
                FROM facturas 
                WHERE client_id = :client_id AND DATE(created_at) >= :since_date
                ORDER BY created_at DESC 
                LIMIT 10
            """), {
                'client_id': client_id,
                'since_date': seven_days_ago
            }).fetchall()
            
            for inv in recent_invoices:
                activity.append({
                    'type': 'invoice',
                    'id': inv[0],
                    'clave_acceso': inv[1],
                    'status': inv[2],
                    'created_at': inv[3].isoformat() if inv[3] else None,
                    'total': float(inv[4]) if inv[4] else 0.0,
                    'description': f'Factura generada: {inv[1]} - Estado: {inv[2]}'
                })
        except Exception as e:
            print(f"⚠️ Error obteniendo facturas: {e}")
        
        # Ordenar por fecha (más reciente primero)
        activity.sort(key=lambda x: x['created_at'] if x.get('created_at') else '', reverse=True)
        
        # Limitar a 20 actividades
        activity = activity[:20]
        
        return jsonify({
            'success': True,
            'client_id': client_id,
            'activity': activity,
            'count': len(activity)
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo actividad: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Error obteniendo actividad: {str(e)}'
        }), 500

@dashboard_bp.route('/analytics/consolidated', methods=['GET'])
@login_required
def get_consolidated_analytics():
    """Obtiene análisis consolidado (solo para usuarios con department = 'GeneralAdmin')"""
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        from datetime import datetime, timedelta
        
        # Solo usuarios con department = 'GeneralAdmin' pueden ver análisis consolidado
        if not is_general_admin():
            return jsonify({
                'success': False,
                'message': 'No autorizado. Se requiere department = "GeneralAdmin"'
            }), 403
        
        analytics = {
            'generated_at': datetime.now().isoformat(),
            'period': 'last_30_days'
        }
        
        # 1. Total de clientes
        total_clients = db.session.execute(
            text("SELECT COUNT(*) FROM clients WHERE is_active = TRUE")
        ).scalar()
        analytics['total_clients'] = total_clients or 0
        
        # 2. Total de usuarios activos
        total_users = db.session.execute(
            text("SELECT COUNT(*) FROM users WHERE is_active = TRUE AND is_blocked = FALSE")
        ).scalar()
        analytics['total_active_users'] = total_users or 0
        
        # 3. Total de órdenes en los últimos 30 días
        thirty_days_ago = (datetime.now() - timedelta(days=30)).date()
        total_orders_30d = db.session.execute(
            text("SELECT COUNT(*) FROM orders WHERE DATE(created_at) >= :since_date"),
            {'since_date': thirty_days_ago}
        ).scalar()
        analytics['total_orders_30d'] = total_orders_30d or 0
        
        # 4. Total de ventas en los últimos 30 días
        total_sales_30d = db.session.execute(
            text("SELECT COALESCE(SUM(total), 0) FROM orders WHERE DATE(created_at) >= :since_date AND status = 'completed'"),
            {'since_date': thirty_days_ago}
        ).scalar()
        analytics['total_sales_30d'] = float(total_sales_30d) if total_sales_30d else 0.0
        
        # 5. Clientes nuevos en los últimos 30 días
        new_clients_30d = db.session.execute(
            text("SELECT COUNT(*) FROM clients WHERE DATE(created_at) >= :since_date"),
            {'since_date': thirty_days_ago}
        ).scalar()
        analytics['new_clients_30d'] = new_clients_30d or 0
        
        # 6. Distribución de órdenes por estado
        try:
            orders_by_status = db.session.execute(text("""
                SELECT status, COUNT(*) as count 
                FROM orders 
                WHERE DATE(created_at) >= :since_date
                GROUP BY status
            """), {'since_date': thirty_days_ago}).fetchall()
            
            analytics['orders_by_status'] = [
                {'status': status[0] or 'unknown', 'count': status[1]}
                for status in orders_by_status
            ]
        except:
            analytics['orders_by_status'] = []
        
        # 7. Top 5 clientes por ventas
        try:
            top_clients = db.session.execute(text("""
                SELECT c.id, c.business_name, COALESCE(SUM(o.total), 0) as total_sales
                FROM clients c
                LEFT JOIN orders o ON c.id = o.client_id AND o.status = 'completed' AND DATE(o.created_at) >= :since_date
                WHERE c.is_active = TRUE
                GROUP BY c.id, c.business_name
                ORDER BY total_sales DESC
                LIMIT 5
            """), {'since_date': thirty_days_ago}).fetchall()
            
            analytics['top_clients'] = [
                {
                    'client_id': client[0],
                    'business_name': client[1],
                    'total_sales': float(client[2]) if client[2] else 0.0
                }
                for client in top_clients
            ]
        except Exception as e:
            print(f"⚠️ Error obteniendo top clientes: {e}")
            analytics['top_clients'] = []
        
        return jsonify({
            'success': True,
            'analytics': analytics
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo análisis consolidado: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Error obteniendo análisis: {str(e)}'
        }), 500

@dashboard_bp.route('/analytics/client/<int:client_id>', methods=['GET'])
@login_required
def get_client_analytics(client_id):
    """Obtiene análisis detallado de un cliente específico"""
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        from datetime import datetime, timedelta
        
        # Verificar permisos
        if not check_permissions(client_id):
            return jsonify({
                'success': False,
                'message': 'No autorizado para ver análisis de este cliente'
            }), 403
        
        analytics = {
            'client_id': client_id,
            'generated_at': datetime.now().isoformat(),
            'period': 'last_30_days'
        }
        
        # 1. Ventas por día (últimos 7 días)
        sales_by_day = []
        for i in range(6, -1, -1):
            date = (datetime.now() - timedelta(days=i)).date()
            day_sales = db.session.execute(
                text("""
                    SELECT COALESCE(SUM(total), 0) 
                    FROM orders 
                    WHERE client_id = :client_id 
                    AND status = 'completed' 
                    AND DATE(created_at) = :date
                """),
                {'client_id': client_id, 'date': date}
            ).scalar()
            
            sales_by_day.append({
                'date': date.isoformat(),
                'sales': float(day_sales) if day_sales else 0.0
            })
        analytics['sales_by_day'] = sales_by_day
        
        # 2. Productos más vendidos (últimos 30 días)
        thirty_days_ago = (datetime.now() - timedelta(days=30)).date()
        try:
            top_products = db.session.execute(text("""
                SELECT p.id, p.name, SUM(oi.quantity) as total_quantity, 
                       SUM(oi.quantity * oi.unit_price) as total_revenue
                FROM order_items oi
                JOIN products p ON oi.product_id = p.id
                JOIN orders o ON oi.order_id = o.id
                WHERE o.client_id = :client_id 
                AND o.status = 'completed'
                AND DATE(o.created_at) >= :since_date
                GROUP BY p.id, p.name
                ORDER BY total_quantity DESC
                LIMIT 10
            """), {
                'client_id': client_id,
                'since_date': thirty_days_ago
            }).fetchall()
            
            analytics['top_products'] = [
                {
                    'product_id': prod[0],
                    'name': prod[1],
                    'total_quantity': int(prod[2]) if prod[2] else 0,
                    'total_revenue': float(prod[3]) if prod[3] else 0.0
                }
                for prod in top_products
            ]
        except:
            analytics['top_products'] = []
        
        # 3. Métricas de ventas comparativas
        try:
            # Ventas del mes actual
            current_month_start = datetime.now().replace(day=1).date()
            current_month_sales = db.session.execute(
                text("""
                    SELECT COALESCE(SUM(total), 0) 
                    FROM orders 
                    WHERE client_id = :client_id 
                    AND status = 'completed' 
                    AND DATE(created_at) >= :month_start
                """),
                {'client_id': client_id, 'month_start': current_month_start}
            ).scalar()
            
            # Ventas del mes anterior
            last_month_end = current_month_start - timedelta(days=1)
            last_month_start = last_month_end.replace(day=1)
            last_month_sales = db.session.execute(
                text("""
                    SELECT COALESCE(SUM(total), 0) 
                    FROM orders 
                    WHERE client_id = :client_id 
                    AND status = 'completed' 
                    AND DATE(created_at) >= :month_start 
                    AND DATE(created_at) <= :month_end
                """),
                {
                    'client_id': client_id,
                    'month_start': last_month_start,
                    'month_end': last_month_end
                }
            ).scalar()
            
            analytics['sales_comparison'] = {
                'current_month': float(current_month_sales) if current_month_sales else 0.0,
                'last_month': float(last_month_sales) if last_month_sales else 0.0,
                'growth_percentage': (
                    ((float(current_month_sales) - float(last_month_sales)) / float(last_month_sales)) * 100
                    if last_month_sales and float(last_month_sales) > 0 else 0.0
                )
            }
        except:
            analytics['sales_comparison'] = {
                'current_month': 0.0,
                'last_month': 0.0,
                'growth_percentage': 0.0
            }
        
        # 4. Distribución por categoría de productos
        try:
            category_distribution = db.session.execute(text("""
                SELECT p.category, COUNT(*) as product_count, 
                       SUM(p.stock * p.price) as stock_value
                FROM products p
                WHERE p.client_id = :client_id
                GROUP BY p.category
            """), {'client_id': client_id}).fetchall()
            
            analytics['category_distribution'] = [
                {
                    'category': cat[0] or 'Sin categoría',
                    'product_count': cat[1],
                    'stock_value': float(cat[2]) if cat[2] else 0.0
                }
                for cat in category_distribution
            ]
        except:
            analytics['category_distribution'] = []
        
        return jsonify({
            'success': True,
            'analytics': analytics
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo análisis del cliente: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Error obteniendo análisis: {str(e)}'
        }), 500

@dashboard_bp.route('/sales/stats', methods=['GET'])
@login_required
def get_sales_stats():
    """Obtiene estadísticas de ventas para el día"""
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        from datetime import datetime, date
        
        today = date.today()
        stats = {
            'date': today.isoformat(),
            'generated_at': datetime.now().isoformat()
        }
        
        # Si el usuario es GeneralAdmin, ver todas las ventas del día
        if is_general_admin():
            # Total de ventas del día
            today_sales = db.session.execute(
                text("SELECT COALESCE(SUM(total), 0) FROM orders WHERE DATE(created_at) = :today AND status = 'completed'"),
                {'today': today}
            ).scalar()
            stats['total_sales_today'] = float(today_sales) if today_sales else 0.0
            
            # Total de órdenes del día
            today_orders = db.session.execute(
                text("SELECT COUNT(*) FROM orders WHERE DATE(created_at) = :today"),
                {'today': today}
            ).scalar()
            stats['total_orders_today'] = today_orders or 0
            
            # Promedio de venta por orden
            stats['average_order_value'] = (
                stats['total_sales_today'] / stats['total_orders_today']
                if stats['total_orders_today'] > 0 else 0.0
            )
            
            # Clientes con órdenes hoy
            clients_with_orders = db.session.execute(
                text("SELECT COUNT(DISTINCT client_id) FROM orders WHERE DATE(created_at) = :today"),
                {'today': today}
            ).scalar()
            stats['active_clients_today'] = clients_with_orders or 0
            
        else:
            # Usuario regular: solo ver las ventas de su cliente
            client_id = getattr(current_user, 'client_id', None)
            if not client_id:
                return jsonify({
                    'success': False,
                    'message': 'Usuario no asociado a un cliente'
                }), 400
            
            # Ventas del cliente hoy
            today_sales = db.session.execute(
                text("""
                    SELECT COALESCE(SUM(total), 0) 
                    FROM orders 
                    WHERE client_id = :client_id 
                    AND DATE(created_at) = :today 
                    AND status = 'completed'
                """),
                {'client_id': client_id, 'today': today}
            ).scalar()
            stats['total_sales_today'] = float(today_sales) if today_sales else 0.0
            
            # Órdenes del cliente hoy
            today_orders = db.session.execute(
                text("SELECT COUNT(*) FROM orders WHERE client_id = :client_id AND DATE(created_at) = :today"),
                {'client_id': client_id, 'today': today}
            ).scalar()
            stats['total_orders_today'] = today_orders or 0
            
            # Promedio de venta por orden
            stats['average_order_value'] = (
                stats['total_sales_today'] / stats['total_orders_today']
                if stats['total_orders_today'] > 0 else 0.0
            )
            
            # Productos vendidos hoy
            products_sold = db.session.execute(
                text("""
                    SELECT COUNT(DISTINCT oi.product_id)
                    FROM order_items oi
                    JOIN orders o ON oi.order_id = o.id
                    WHERE o.client_id = :client_id 
                    AND DATE(o.created_at) = :today
                    AND o.status = 'completed'
                """),
                {'client_id': client_id, 'today': today}
            ).scalar()
            stats['products_sold_today'] = products_sold or 0
        
        # Comparación con ayer (si hay datos)
        yesterday = (datetime.now() - timedelta(days=1)).date()
        
        if is_general_admin():
            yesterday_sales = db.session.execute(
                text("SELECT COALESCE(SUM(total), 0) FROM orders WHERE DATE(created_at) = :yesterday AND status = 'completed'"),
                {'yesterday': yesterday}
            ).scalar()
        else:
            client_id = getattr(current_user, 'client_id', None)
            yesterday_sales = db.session.execute(
                text("""
                    SELECT COALESCE(SUM(total), 0) 
                    FROM orders 
                    WHERE client_id = :client_id 
                    AND DATE(created_at) = :yesterday 
                    AND status = 'completed'
                """),
                {'client_id': client_id, 'yesterday': yesterday}
            ).scalar()
        
        yesterday_sales_value = float(yesterday_sales) if yesterday_sales else 0.0
        
        stats['yesterday_comparison'] = {
            'yesterday_sales': yesterday_sales_value,
            'growth_percentage': (
                ((stats['total_sales_today'] - yesterday_sales_value) / yesterday_sales_value) * 100
                if yesterday_sales_value > 0 else 0.0
            )
        }
        
        return jsonify({
            'success': True,
            'stats': stats
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo estadísticas de ventas: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Error obteniendo estadísticas: {str(e)}'
        }), 500

@dashboard_bp.route('/debug/test-client-products/<int:client_id>', methods=['GET'])
@login_required
def test_client_products(client_id):
    """Endpoint de prueba para productos del cliente"""
    try:
        db = get_db()
        
        # Prueba 1: Verificar que la tabla existe
        table_check = db.session.execute(
            text("SHOW TABLES LIKE 'products'")
        ).fetchone()
        
        # Prueba 2: Contar productos del cliente
        count_query = text("SELECT COUNT(*) FROM products WHERE client_id = :client_id")
        count_result = db.session.execute(count_query, {'client_id': client_id}).fetchone()
        
        # Prueba 3: Obtener algunos productos
        sample_query = text("SELECT id, name, category FROM products WHERE client_id = :client_id LIMIT 5")
        sample_results = db.session.execute(sample_query, {'client_id': client_id}).fetchall()
        
        return jsonify({
            'success': True,
            'client_id': client_id,
            'table_exists': table_check is not None,
            'product_count': count_result[0] if count_result else 0,
            'sample_products': [
                {'id': row[0], 'name': row[1], 'category': row[2]}
                for row in sample_results
            ]
        })
        
    except Exception as e:
        import traceback
        return jsonify({
            'success': False,
            'error': str(e),
            'traceback': traceback.format_exc()
        }), 500

@dashboard_bp.route('/products/critical', methods=['GET'])
@login_required
def get_critical_stock_products():
    """Obtiene lista de productos con stock crítico"""
    try:
        db = get_db()  # ← Obtener db al inicio de cada función
        
        # Umbral de stock crítico (puede ser parametrizado)
        critical_threshold = request.args.get('threshold', 10, type=int)
        
        # Si el usuario es GeneralAdmin, ver productos de todos los clientes
        if is_general_admin():
            query = text("""
                SELECT p.id, p.name, p.stock, p.min_stock, p.price, 
                       c.business_name as client_name, c.id as client_id
                FROM products p
                JOIN clients c ON p.client_id = c.id
                WHERE p.stock <= :threshold
                ORDER BY p.stock ASC, c.business_name
                LIMIT 50
            """)
            
            products = db.session.execute(query, {'threshold': critical_threshold}).fetchall()
        else:
            # Usuario regular: solo productos de su cliente
            client_id = getattr(current_user, 'client_id', None)
            if not client_id:
                return jsonify({
                    'success': False,
                    'message': 'Usuario no asociado a un cliente'
                }), 400
            
            query = text("""
                SELECT p.id, p.name, p.code, p.stock, p.min_stock, p.price,
                       c.business_name as client_name, c.id as client_id
                FROM products p
                JOIN clients c ON p.client_id = c.id
                WHERE p.client_id = :client_id 
                AND p.stock <= :threshold
                ORDER BY p.stock ASC
                LIMIT 50
            """)
            
            products = db.session.execute(query, {
                'client_id': client_id,
                'threshold': critical_threshold
            }).fetchall()
        
        products_list = []
        for prod in products:
            products_list.append({
                'id': prod[0],
                'name': prod[1],
                'code': prod[2],
                'stock': prod[3],
                'min_stock': prod[4],
                'price': float(prod[5]) if prod[5] else 0.0,
                'client_name': prod[6],
                'client_id': prod[7],
                'status': 'CRITICAL' if prod[3] <= (prod[4] or 0) else 'LOW'
            })
        
        return jsonify({
            'success': True,
            'products': products_list,
            'count': len(products_list),
            'critical_threshold': critical_threshold,
            'warning': f'Se encontraron {len(products_list)} productos con stock crítico' if products_list else 'No hay productos con stock crítico'
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo productos con stock crítico: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Error obteniendo productos: {str(e)}'
        }), 500
