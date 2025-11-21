from flask import Blueprint, render_template, session, jsonify, request, redirect, url_for, g
from flask_login import login_required, current_user
from models.base import db, Client, User, BusinessType
from sqlalchemy.orm import joinedload
from sqlalchemy import text, func
from werkzeug.security import generate_password_hash
from datetime import datetime, timedelta
import traceback

# CORRECCIÓN: Definir el blueprint con ruta de templates correcta
dashboard_bp = Blueprint('dashboard', __name__, template_folder='templates')

@dashboard_bp.before_request
def restrict_dashboard_to_admins():
    """Restringir dashboard solo a admins y superadmins - VERSIÓN CORREGIDA PARA POSTGRESQL"""
    try:
        # Solo aplicar esta verificación a rutas del dashboard
        if current_user.is_authenticated and current_user.role not in ['superadmin', 'admin']:
            print(f"🚫 ACCESO DENEGADO: Usuario {current_user.username} (rol: {current_user.role}) intentó acceder al dashboard")
            
            # Redirigir al primer módulo disponible del usuario - CORREGIDO
            try:
                # Verificar si g.modules está disponible y es una lista
                if hasattr(g, 'modules') and isinstance(g.modules, list) and len(g.modules) > 0:
                    first_module = g.modules[0]
                    
                    # Manejar tanto diccionarios como objetos
                    if isinstance(first_module, dict):
                        module_route = first_module.get('route', '')
                        module_name = first_module.get('name', '')
                    else:
                        # Si es un objeto, acceder a sus atributos
                        module_route = getattr(first_module, 'route', '')
                        module_name = getattr(first_module, 'name', '')
                    
                    if module_route:
                        # Asegurar que la ruta comience con /
                        if not module_route.startswith('/'):
                            module_route = '/' + module_route
                        print(f"✅ Redirigiendo a módulo por ruta: {module_route}")
                        return redirect(module_route)
                    elif module_name:
                        # Usar el nombre como fallback
                        route_from_name = f'/{module_name.replace("_", "-")}'
                        print(f"🔄 Redirigiendo a módulo por nombre: {route_from_name}")
                        return redirect(route_from_name)
                
                # Si no hay módulos, redirigir a página de no acceso
                print("❌ Usuario no tiene módulos disponibles en g.modules")
                return redirect(url_for('auth.no_access'))
                
            except Exception as redirect_error:
                print(f"❌ Error en redirección: {redirect_error}")
                return redirect(url_for('auth.no_access'))
                
    except Exception as e:
        print(f"❌ Error en before_request del dashboard: {e}")
        # En caso de error, permitir el acceso para evitar bucles de redirección
        return None

@dashboard_bp.route('/')
@dashboard_bp.route('/dashboard')
@login_required
def dashboard():
    """Página principal del dashboard - VERSIÓN CORREGIDA PARA POSTGRESQL"""
    try:
        # Verificar nuevamente el acceso
        if current_user.role not in ['superadmin', 'admin']:
            print(f"🔒 Usuario {current_user.username} no tiene acceso al dashboard")
            return redirect(url_for('auth.no_access'))
        
        # Obtener estadísticas básicas según el rol del usuario
        user_role = current_user.role
        client_id = getattr(current_user, 'client_id', None)
        
        stats = {
            'user_role': user_role,
            'client_id': client_id,
            'username': current_user.username
        }
        
        try:
            if user_role == 'superadmin':
                # Estadísticas para superadmin (todos los clientes) - CON MANEJO DE ERRORES
                stats['total_clients'] = db.session.query(Client).count()
                stats['total_users'] = db.session.query(User).count()
                stats['active_clients'] = db.session.query(Client).filter_by(is_active=True).count()
                
                # Intentar obtener estadísticas adicionales
                try:
                    # Clientes recientes (últimos 30 días)
                    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
                    stats['recent_clients'] = db.session.query(Client).filter(
                        Client.created_at >= thirty_days_ago
                    ).count()
                except Exception as recent_error:
                    print(f"⚠️ Error obteniendo clientes recientes: {recent_error}")
                    stats['recent_clients'] = 0
                    
            else:
                # Estadísticas para admin (solo su cliente) - CON MANEJO DE ERRORES
                if client_id:
                    stats['total_users'] = db.session.query(User).filter_by(client_id=client_id).count()
                    
                    # Obtener información específica del cliente
                    current_client = db.session.query(Client).get(client_id)
                    if current_client:
                        stats['client_name'] = current_client.business_name
                        stats['business_type'] = getattr(current_client, 'business_type', 'N/A')
                        stats['active_clients'] = 1 if current_client.is_active else 0
                        stats['subscription_status'] = getattr(current_client, 'subscription_status', 'N/A')
                        
                        # Intentar obtener estadísticas de usuarios activos
                        try:
                            stats['active_users'] = db.session.query(User).filter_by(
                                client_id=client_id, 
                                is_active=True
                            ).count()
                        except Exception as user_error:
                            print(f"⚠️ Error obteniendo usuarios activos: {user_error}")
                            stats['active_users'] = 0
                    else:
                        stats['client_name'] = 'Mi Empresa'
                        stats['business_type'] = 'N/A'
                        stats['active_clients'] = 0
                        stats['active_users'] = 0
                else:
                    stats['client_name'] = 'Mi Empresa'
                    stats['business_type'] = 'N/A'
                    stats['active_clients'] = 0
                    stats['total_users'] = 0
                    stats['active_users'] = 0

            # Verificación final de estadísticas
            required_stats = ['total_users', 'active_clients', 'client_name']
            for stat in required_stats:
                if stat not in stats:
                    stats[stat] = 0 if stat != 'client_name' else 'Mi Empresa'
                    
            print(f"📊 Dashboard cargado para {current_user.username} - Stats: {stats}")
            
            return render_template('dashboard/dashboard.html', stats=stats)
            
        except Exception as query_error:
            print(f"❌ Error en consultas del dashboard: {query_error}")
            # Estadísticas de emergencia
            emergency_stats = {
                'user_role': user_role,
                'client_name': 'Mi Empresa',
                'total_users': 0,
                'active_clients': 0,
                'error': 'Error cargando estadísticas'
            }
            return render_template('dashboard/dashboard.html', stats=emergency_stats)
    
    except Exception as e:
        print(f"❌ Error crítico en dashboard: {e}")
        traceback.print_exc()
        # Página de error mínima
        return render_template('dashboard/dashboard.html', 
                             stats={'user_role': getattr(current_user, 'role', 'user'), 
                                   'error': 'Error cargando el dashboard'})

@dashboard_bp.route('/api/stats')
@login_required
def api_stats():
    """Endpoint API para obtener estadísticas - VERSIÓN CORREGIDA"""
    try:
        user_role = current_user.role
        client_id = getattr(current_user, 'client_id', None)
        
        stats = {
            'success': True,
            'user_role': user_role,
            'client_id': client_id,
            'username': current_user.username,
            'timestamp': datetime.utcnow().isoformat()
        }
        
        # Agregar estadísticas según el rol
        try:
            if user_role == 'superadmin':
                stats['total_clients'] = db.session.query(Client).count()
                stats['total_users'] = db.session.query(User).count()
                stats['active_clients'] = db.session.query(Client).filter_by(is_active=True).count()
            else:
                if client_id:
                    stats['total_users'] = db.session.query(User).filter_by(client_id=client_id).count()
                    stats['active_users'] = db.session.query(User).filter_by(
                        client_id=client_id, 
                        is_active=True
                    ).count()
                    
                    current_client = db.session.query(Client).get(client_id)
                    if current_client:
                        stats['client_name'] = current_client.business_name
                        stats['subscription_status'] = getattr(current_client, 'subscription_status', 'active')
                else:
                    stats['total_users'] = 0
                    stats['active_users'] = 0
                    stats['client_name'] = 'Mi Empresa'
                    
        except Exception as stats_error:
            stats['success'] = False
            stats['error'] = f'Error obteniendo estadísticas: {str(stats_error)}'
            print(f"❌ Error en api_stats: {stats_error}")
        
        return jsonify(stats)
    
    except Exception as e:
        print(f"❌ Error crítico en api_stats: {e}")
        return jsonify({
            'success': False,
            'error': f'Error interno del servidor: {str(e)}',
            'timestamp': datetime.utcnow().isoformat()
        }), 500

@dashboard_bp.route('/api/health')
@login_required
def api_health():
    """Endpoint de salud para verificar la base de datos"""
    try:
        # Verificar conexión a la base de datos
        db.session.execute(text('SELECT 1'))
        db_status = 'healthy'
        
        # Obtener información básica
        user_count = db.session.query(User).count()
        client_count = db.session.query(Client).count()
        
        return jsonify({
            'success': True,
            'status': 'operational',
            'database': db_status,
            'timestamp': datetime.utcnow().isoformat(),
            'statistics': {
                'total_users': user_count,
                'total_clients': client_count
            },
            'user': {
                'id': current_user.id,
                'username': current_user.username,
                'role': current_user.role,
                'client_id': getattr(current_user, 'client_id', None)
            }
        })
        
    except Exception as e:
        print(f"❌ Error en health check: {e}")
        return jsonify({
            'success': False,
            'status': 'database_error',
            'error': str(e),
            'timestamp': datetime.utcnow().isoformat()
        }), 500

# Ruta adicional para diagnóstico del dashboard
@dashboard_bp.route('/debug/dashboard')
@login_required
def debug_dashboard():
    """Página de diagnóstico del dashboard"""
    if current_user.role not in ['superadmin', 'admin']:
        return jsonify({'error': 'No autorizado'}), 403
        
    try:
        diagnostic = {
            'current_user': {
                'id': current_user.id,
                'username': current_user.username,
                'role': current_user.role,
                'client_id': getattr(current_user, 'client_id', None),
                'is_authenticated': current_user.is_authenticated
            },
            'session': dict(session),
            'g_modules': hasattr(g, 'modules'),
            'g_modules_type': type(getattr(g, 'modules', None)),
            'g_modules_length': len(getattr(g, 'modules', [])),
            'database_connected': False,
            'queries_working': False
        }
        
        # Verificar base de datos
        try:
            db.session.execute(text('SELECT 1'))
            diagnostic['database_connected'] = True
            
            # Verificar consultas básicas
            user_count = db.session.query(User).count()
            client_count = db.session.query(Client).count()
            diagnostic['queries_working'] = True
            diagnostic['user_count'] = user_count
            diagnostic['client_count'] = client_count
            
        except Exception as db_error:
            diagnostic['database_error'] = str(db_error)
            
        return jsonify(diagnostic)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
