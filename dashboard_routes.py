# dashboard_routes.py - APIs específicas para el dashboard
from flask import Blueprint, jsonify, request, current_app
from flask_login import login_required, current_user
from sqlalchemy import text
import json
from datetime import datetime, timedelta

dashboard_bp = Blueprint('dashboard', __name__, url_prefix='/api/dashboard')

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
        if hasattr(current_user, 'department') and current_user.department != "GeneralAdmin":
            if hasattr(current_user, 'client_id'):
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
        
        # Ordenar y limitar
        query += " ORDER BY created_at DESC"
        
        if limit and limit.isdigit():
            query += f" LIMIT {int(limit)}"
        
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

@dashboard_bp.route('/products', methods=['GET'])
@login_required
def get_dashboard_products():
    """
    Obtener productos con filtros para el dashboard
    Parámetros:
    - client_id: ID del cliente (opcional)
    """
    try:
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
            WHERE is_active = 1
        """
        params = {}
        
        # Si el usuario NO es GeneralAdmin, solo puede ver productos de su cliente
        if hasattr(current_user, 'department') and current_user.department != "GeneralAdmin":
            if hasattr(current_user, 'client_id'):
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
            WHERE is_active = 1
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

@dashboard_bp.route('/clients/by-owner', methods=['GET'])
@login_required
def get_clients_by_owner():
    """Obtener clientes por nombre del propietario"""
    try:
        owner_names = request.args.get('owner_names')
        
        if not owner_names:
            return jsonify({
                'success': False,
                'message': 'Se requiere el parámetro owner_names'
            }), 400
        
        print(f"👥 Buscando clientes para owner: {owner_names}")
        
        query = text("""
            SELECT 
                id, business_name, owner_names, ruc, 
                owner_email, owner_phone, is_active,
                business_type_id, created_at
            FROM clients 
            WHERE owner_names LIKE :owner_pattern
            AND is_active = 1
            ORDER BY business_name
        """)
        
        # Buscar coincidencias parciales
        owner_pattern = f"%{owner_names}%"
        
        clients_result = db.session.execute(query, {'owner_pattern': owner_pattern}).fetchall()
        
        clients = []
        for client in clients_result:
            client_data = {
                'id': client.id,
                'business_name': client.business_name,
                'owner_names': client.owner_names,
                'ruc': client.ruc or '',
                'owner_email': client.owner_email or '',
                'owner_phone': client.owner_phone or '',
                'is_active': bool(client.is_active),
                'business_type_id': client.business_type_id,
                'created_at': client.created_at.isoformat() if client.created_at else None
            }
            clients.append(client_data)
        
        print(f"✅ {len(clients)} clientes encontrados para {owner_names}")
        
        return jsonify({
            'success': True,
            'clients': clients,
            'count': len(clients)
        })
        
    except Exception as e:
        print(f"❌ Error en get_clients_by_owner: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error interno del servidor: {str(e)}'
        }), 500

@dashboard_bp.route('/clients/<int:client_id>', methods=['GET'])
@login_required
def get_client(client_id):
    """Obtener un cliente específico"""
    try:
        print(f"👤 Obteniendo cliente ID: {client_id}")
        
        query = text("""
            SELECT 
                id, business_name, owner_names, ruc, 
                owner_email, owner_phone, is_active,
                business_type_id, created_at
            FROM clients 
            WHERE id = :client_id
            AND is_active = 1
        """)
        
        client = db.session.execute(query, {'client_id': client_id}).fetchone()
        
        if not client:
            return jsonify({
                'success': False,
                'message': 'Cliente no encontrado'
            }), 404
        
        client_data = {
            'id': client.id,
            'business_name': client.business_name,
            'owner_names': client.owner_names,
            'ruc': client.ruc or '',
            'owner_email': client.owner_email or '',
            'owner_phone': client.owner_phone or '',
            'is_active': bool(client.is_active),
            'business_type_id': client.business_type_id,
            'created_at': client.created_at.isoformat() if client.created_at else None
        }
        
        return jsonify({
            'success': True,
            'client': client_data
        })
        
    except Exception as e:
        print(f"❌ Error en get_client: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error interno del servidor: {str(e)}'
        }), 500

@dashboard_bp.route('/current-user', methods=['GET'])
@login_required
def get_current_user_info():
    """Obtener información del usuario actual"""
    try:
        user_data = {
            'id': current_user.id,
            'username': getattr(current_user, 'username', ''),
            'email': getattr(current_user, 'email', ''),
            'full_name': getattr(current_user, 'full_name', ''),
            'client_id': getattr(current_user, 'client_id', None),
            'role': getattr(current_user, 'role', 'user'),
            'department': getattr(current_user, 'department', '')
        }
        
        return jsonify({
            'success': True,
            'user': user_data
        })
        
    except Exception as e:
        print(f"❌ Error en get_current_user_info: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error interno del servidor: {str(e)}'
        }), 500
