from flask import Blueprint, render_template, jsonify, request
from models.base import db, Client, User, BusinessType
from sqlalchemy.orm import joinedload
from security import hash_password as generate_password_hash
from datetime import datetime, timedelta
import traceback

from security import is_superadmin, password_error

superadmin_bp = Blueprint('superadmin', __name__, template_folder='../../templates/superadmin')

@superadmin_bp.before_request
def require_superadmin():
    """Todo el blueprint es exclusivo del superadmin."""
    if not is_superadmin():
        return jsonify({'success': False, 'error': 'No autorizado'}), 403

@superadmin_bp.route('/')
def superadmin():
    return render_template('superadmin.html')

# --- API Routes ---

@superadmin_bp.route('/stats')
def api_stats():
    """API para obtener estadísticas del sistema"""
    try:
        total_clients = Client.query.count()
        total_users = User.query.count()
        active_clients = Client.query.filter_by(is_active=True).count()
        
        return jsonify({
            'success': True,
            'data': {
                'total_clients': total_clients,
                'total_users': total_users,
                'active_clients': active_clients
            }
        })
    except Exception as e:
        print(f"❌ Error en api_stats: {e}")
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': 'Error interno del servidor'
        }), 500

@superadmin_bp.route('/business-types')
def api_business_types():
    """API para obtener tipos de negocio"""
    try:
        business_types = BusinessType.query.all()
        business_types_data = []
        
        for bt in business_types:
            business_types_data.append({
                'id': bt.id,
                'name': bt.name,
                'description': bt.description or ''
            })
        
        return jsonify({
            'success': True,
            'data': business_types_data
        })
    except Exception as e:
        print(f"❌ Error en api_business_types: {e}")
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': 'Error interno del servidor'
        }), 500

@superadmin_bp.route('/clients', methods=['GET', 'POST'])
def api_clients():
    """API para obtener lista de clientes y crear nuevos clientes"""
    try:
        if request.method == 'GET':
            print("🔍 Ejecutando api_clients (GET)...")
            
            clients = Client.query.options(joinedload(Client.business_type)).all()
            print(f"📊 Encontrados {len(clients)} clientes")
            
            clients_data = []
            
            for client in clients:
                business_type_name = 'N/A'
                if client.business_type:
                    business_type_name = client.business_type.name
                
                # CORREGIDO: Usar los campos correctos del modelo
                client_data = {
                    'id': client.id,
                    'name': client.business_name or '',  # Cambiado de client.name
                    'business_name': client.business_name or '',  # Nuevo campo
                    'owner_names': client.owner_names or '',  # Nuevo campo
                    'owner_email': client.owner_email or '',  # Nuevo campo
                    'business_type': business_type_name,
                    'email': client.owner_email or '',  # Cambiado de client.email
                    'phone': client.owner_phone or '',  # Cambiado de client.phone
                    'monthly_amount': float(client.monthly_amount) if client.monthly_amount else 0.00,  # Nuevo campo
                    'currency': client.currency or 'USD',  # Nuevo campo
                    'subscription_plan': client.subscription_plan or 'basic',  # Nuevo campo
                    'subscription_status': client.subscription_status or 'active',  # Nuevo campo
                    'is_active': bool(client.is_active),
                    'created_at': client.created_at.isoformat() if client.created_at else None
                }
                clients_data.append(client_data)
            
            print("✅ api_clients (GET) completado exitosamente")
            return jsonify({
                'success': True,
                'data': clients_data
            })
            
        elif request.method == 'POST':
            print("🆕 Ejecutando api_clients (POST)...")
            data = request.get_json()
            print(f"📦 Datos recibidos: {data}")
            
            # Validar campos requeridos
            required_fields = ['business_name', 'owner_names', 'owner_email', 'subscription_plan', 'subscription_status']
            for field in required_fields:
                if not data.get(field):
                    return jsonify({
                        'success': False,
                        'error': f'Campo requerido faltante: {field}'
                    }), 400
            
            # Manejar business_type_id - convertir cadena vacía a None
            business_type_id = data.get('business_type_id')
            if business_type_id == '':
                business_type_id = None
            
            # Calcular fechas de suscripción
            subscription_start = datetime.utcnow()
            subscription_end = subscription_start + timedelta(days=30)
            
            # CORREGIDO: Crear nuevo cliente con todos los campos requeridos
            new_client = Client(
                business_name=data['business_name'],
                owner_names=data['owner_names'],
                owner_email=data['owner_email'],
                owner_phone=data.get('owner_phone', ''),
                monthly_amount=data.get('monthly_amount', 0.00),  # Campo requerido
                currency=data.get('currency', 'USD'),  # Campo requerido
                payment_method=data.get('payment_method', ''),  # Campo requerido
                business_type_id=business_type_id,
                subscription_plan=data['subscription_plan'],
                subscription_status=data['subscription_status'],
                subscription_start=subscription_start,
                subscription_end=subscription_end,
                max_users=data.get('max_users', 5),
                is_active=True,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            
            db.session.add(new_client)
            db.session.commit()
            
            print(f"✅ Cliente creado exitosamente - ID: {new_client.id}")
            
            return jsonify({
                'success': True,
                'message': 'Cliente creado correctamente',
                'client_id': new_client.id
            }), 201
            
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error en api_clients: {e}")
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': f'Error interno del servidor: {str(e)}'
        }), 500

@superadmin_bp.route('/users', methods=['GET', 'POST'])
def api_users():
    """API para obtener lista de usuarios y crear nuevos usuarios"""
    try:
        if request.method == 'GET':
            print("🔍 Ejecutando api_users (GET)...")
            
            users = User.query.options(joinedload(User.client)).all()
            print(f"📊 Encontrados {len(users)} usuarios")
            
            users_data = []
            
            for user in users:
                client_name = 'N/A'
                if user.client:
                    client_name = user.client.business_name
                
                last_login = user.last_login.isoformat() if user.last_login else None
                created_at = user.created_at.isoformat() if user.created_at else None
                
                # CORREGIDO: Usar is_active_user en lugar de is_active_property
                user_data = {
                    'id': user.id,
                    'username': user.username or '',
                    'email': user.email or '',
                    'full_name': user.full_name or '',
                    'role': user.role or 'user',
                    'is_active': bool(user.is_active),
                    'is_active_user': bool(user.is_active),  # Para compatibilidad
                    'last_login': last_login,
                    'created_at': created_at,
                    'client_name': client_name,
                    'client_id': user.client_id
                }
                users_data.append(user_data)
            
            print("✅ api_users (GET) completado exitosamente")
            return jsonify({
                'success': True,
                'data': users_data
            })
            
        elif request.method == 'POST':
            print("🆕 Ejecutando api_users (POST)...")
            data = request.get_json()
            
            # Validar campos requeridos
            required_fields = ['full_name', 'email', 'role']
            for field in required_fields:
                if not data.get(field):
                    return jsonify({
                        'success': False,
                        'error': f'Campo requerido faltante: {field}'
                    }), 400
            
            # Verificar si el usuario ya existe
            existing_user = User.query.filter_by(email=data['email']).first()
            if existing_user:
                return jsonify({
                    'success': False,
                    'error': 'Ya existe un usuario con este email'
                }), 400
            
            # Manejar client_id - convertir cadena vacía a None
            client_id = data.get('client_id')
            if client_id == '':
                client_id = None
            
            error = password_error(data.get('password'))
            if error:
                return jsonify({'success': False, 'error': error}), 400
            password_hash = generate_password_hash(data['password'])
            
            # CORREGIDO: Crear nuevo usuario con username
            new_user = User(
                username=data['email'],  # Usar email como username
                email=data['email'],
                password_hash=password_hash,
                full_name=data['full_name'],
                role=data['role'],
                is_active=data.get('is_active', True),
                client_id=client_id,
                phone=data.get('phone', ''),
                department=data.get('department', ''),
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            
            db.session.add(new_user)
            db.session.commit()
            
            print(f"✅ Usuario creado exitosamente - ID: {new_user.id}")
            
            return jsonify({
                'success': True,
                'message': 'Usuario creado correctamente',
                'user_id': new_user.id
            }), 201
            
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error en api_users: {e}")
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': f'Error interno del servidor: {str(e)}'
        }), 500

@superadmin_bp.route('/modules')
def api_modules():
    """API para obtener módulos del sistema"""
    try:
        # CORREGIDO: Usar datos reales de la base de datos si es posible
        from models.base import Module
        modules = Module.query.filter_by(is_active=True).all()
        
        modules_data = []
        for module in modules:
            modules_data.append({
                'id': module.id,
                'name': module.name,
                'display_name': module.display_name,
                'description': module.description or '',
                'icon': module.icon or '',
                'category': module.category or '',
                'is_core': module.is_core,
                'price_tier': module.price_tier or 'basic'
            })
        
        return jsonify({
            'success': True,
            'data': modules_data
        })
    except Exception as e:
        print(f"❌ Error en api_modules: {e}")
        # Fallback a datos estáticos si hay error
        modules = [
            {'id': 1, 'name': 'dashboard', 'display_name': 'Dashboard', 'description': 'Panel principal'},
            {'id': 2, 'name': 'users', 'display_name': 'Usuarios', 'description': 'Gestión de usuarios'},
            {'id': 3, 'name': 'clients', 'display_name': 'Clientes', 'description': 'Gestión de clientes'},
            {'id': 4, 'name': 'reports', 'display_name': 'Reportes', 'description': 'Reportes del sistema'},
            {'id': 5, 'name': 'superadmin', 'display_name': 'Super Admin', 'description': 'Administración del sistema'}
        ]
        
        return jsonify({
            'success': True,
            'data': modules
        })

# Rutas adicionales para operaciones específicas
@superadmin_bp.route('/users/<int:user_id>', methods=['GET', 'PUT', 'DELETE'])
def api_user_detail(user_id):
    """API para operaciones específicas de un usuario"""
    try:
        user = User.query.get_or_404(user_id)
        
        if request.method == 'GET':
            user_data = {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'full_name': user.full_name,
                'role': user.role,
                'is_active': user.is_active,
                'client_id': user.client_id,
                'phone': user.phone or '',
                'department': user.department or '',
                'last_login': user.last_login.isoformat() if user.last_login else None,
                'created_at': user.created_at.isoformat() if user.created_at else None
            }
            
            return jsonify({
                'success': True,
                'data': user_data
            })
            
        elif request.method == 'PUT':
            data = request.get_json()
            
            # Actualizar campos permitidos
            if 'full_name' in data:
                user.full_name = data['full_name']
            if 'email' in data:
                user.email = data['email']
                user.username = data['email']  # Actualizar username también
            if 'role' in data:
                user.role = data['role']
            if 'is_active' in data:
                user.is_active = data['is_active']
            if 'client_id' in data:
                user.client_id = data['client_id'] if data['client_id'] != '' else None
            if 'phone' in data:
                user.phone = data['phone']
            if 'department' in data:
                user.department = data['department']
            
            # Actualizar contraseña si se proporciona
            if data.get('password'):
                error = password_error(data['password'])
                if error:
                    db.session.rollback()
                    return jsonify({'success': False, 'error': error}), 400
                user.password_hash = generate_password_hash(data['password'])
            
            user.updated_at = datetime.utcnow()
            db.session.commit()
            
            return jsonify({
                'success': True,
                'message': 'Usuario actualizado correctamente'
            })
            
        elif request.method == 'DELETE':
            db.session.delete(user)
            db.session.commit()
            
            return jsonify({
                'success': True,
                'message': 'Usuario eliminado correctamente'
            })
            
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error en api_user_detail: {e}")
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': f'Error interno del servidor: {str(e)}'
        }), 500

@superadmin_bp.route('/clients/<int:client_id>', methods=['GET', 'PUT', 'DELETE'])
def api_client_detail(client_id):
    """API para operaciones específicas de un cliente"""
    try:
        client = Client.query.get_or_404(client_id)
        
        if request.method == 'GET':
            client_data = {
                'id': client.id,
                'business_name': client.business_name,
                'owner_names': client.owner_names,
                'owner_email': client.owner_email,
                'owner_phone': client.owner_phone or '',
                'monthly_amount': float(client.monthly_amount) if client.monthly_amount else 0.00,
                'currency': client.currency or 'USD',
                'payment_method': client.payment_method or '',
                'business_type_id': client.business_type_id,
                'subscription_plan': client.subscription_plan,
                'subscription_status': client.subscription_status,
                'max_users': client.max_users,
                'is_active': client.is_active,
                'created_at': client.created_at.isoformat() if client.created_at else None
            }
            
            return jsonify({
                'success': True,
                'data': client_data
            })
            
        elif request.method == 'PUT':
            data = request.get_json()
            
            # Actualizar campos permitidos
            if 'business_name' in data:
                client.business_name = data['business_name']
            if 'owner_names' in data:
                client.owner_names = data['owner_names']
            if 'owner_email' in data:
                client.owner_email = data['owner_email']
            if 'owner_phone' in data:
                client.owner_phone = data['owner_phone']
            if 'monthly_amount' in data:
                client.monthly_amount = data['monthly_amount']
            if 'currency' in data:
                client.currency = data['currency']
            if 'payment_method' in data:
                client.payment_method = data['payment_method']
            if 'business_type_id' in data:
                client.business_type_id = data['business_type_id'] if data['business_type_id'] != '' else None
            if 'subscription_plan' in data:
                client.subscription_plan = data['subscription_plan']
            if 'subscription_status' in data:
                client.subscription_status = data['subscription_status']
            if 'max_users' in data:
                client.max_users = data['max_users']
            if 'is_active' in data:
                client.is_active = data['is_active']
            
            client.updated_at = datetime.utcnow()
            db.session.commit()
            
            return jsonify({
                'success': True,
                'message': 'Cliente actualizado correctamente'
            })
            
        elif request.method == 'DELETE':
            db.session.delete(client)
            db.session.commit()
            
            return jsonify({
                'success': True,
                'message': 'Cliente eliminado correctamente'
            })
            
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error en api_client_detail: {e}")
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': f'Error interno del servidor: {str(e)}'
        }), 500

# Nueva ruta para activar/desactivar clientes
@superadmin_bp.route('/clients/<int:client_id>/toggle-status', methods=['POST'])
def api_toggle_client_status(client_id):
    """API para activar/desactivar cliente"""
    try:
        client = Client.query.get_or_404(client_id)
        client.is_active = not client.is_active
        client.updated_at = datetime.utcnow()
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': f'Cliente {"activado" if client.is_active else "desactivado"} correctamente',
            'is_active': client.is_active
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error en api_toggle_client_status: {e}")
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': f'Error interno del servidor: {str(e)}'
        }), 500

# Nueva ruta para activar/desactivar usuarios
@superadmin_bp.route('/users/<int:user_id>/toggle-status', methods=['POST'])
def api_toggle_user_status(user_id):
    """API para activar/desactivar usuario"""
    try:
        user = User.query.get_or_404(user_id)
        user.is_active = not user.is_active
        user.updated_at = datetime.utcnow()
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': f'Usuario {"activado" if user.is_active else "desactivado"} correctamente',
            'is_active': user.is_active
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error en api_toggle_user_status: {e}")
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': f'Error interno del servidor: {str(e)}'
        }), 500
