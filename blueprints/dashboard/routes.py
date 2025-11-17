from flask import Blueprint, render_template, session, jsonify, request, redirect, url_for, g
from flask_login import login_required, current_user
from models.base import db, Client, User, BusinessType
from sqlalchemy.orm import joinedload
from werkzeug.security import generate_password_hash
from datetime import datetime, timedelta
import traceback

# CORRECCIÓN: Definir el blueprint correctamente
dashboard_bp = Blueprint('dashboard', __name__, template_folder='../../templates/dashboard')

@dashboard_bp.before_request
def restrict_dashboard_to_admins():
    """Restringir dashboard solo a admins y superadmins - VERSIÓN CORREGIDA"""
    # Solo aplicar esta verificación a rutas del dashboard
    if current_user.is_authenticated and current_user.role not in ['superadmin', 'admin']:
        print(f"🚫 ACCESO DENEGADO: Usuario {current_user.username} (rol: {current_user.role}) intentó acceder al dashboard")
        
        # Redirigir al primer módulo disponible del usuario - CORREGIDO PARA DICCIONARIOS
        if hasattr(g, 'modules') and g.modules and len(g.modules) > 0:
            # g.modules contiene diccionarios, no objetos
            first_module = g.modules[0]
            
            # Acceder como diccionario, no como objeto
            module_route = first_module.get('route', '')
            module_name = first_module.get('name', '')
            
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
        print("❌ Usuario no tiene módulos disponibles")
        return redirect(url_for('auth.no_access'))

@dashboard_bp.route('/')
@dashboard_bp.route('/dashboard')
@login_required
def dashboard():
    """Página principal del dashboard"""
    try:
        # Verificar nuevamente el acceso (por si el before_request no se ejecutó)
        if current_user.role not in ['superadmin', 'admin']:
            return redirect(url_for('auth.no_access'))
        
        # Obtener estadísticas básicas según el rol del usuario
        user_role = current_user.role
        client_id = session.get('client_id')
        
        stats = {'user_role': user_role}
        
        if user_role == 'superadmin':
            # Estadísticas para superadmin (todos los clientes)
            stats['total_clients'] = Client.query.count()
            stats['total_users'] = User.query.count()
            stats['active_clients'] = Client.query.filter_by(is_active=True).count()
        else:
            # Estadísticas para usuario normal (solo su cliente)
            stats['total_users'] = User.query.filter_by(client_id=client_id).count() if client_id else 0
            
            # Obtener información específica del cliente
            if client_id:
                current_client = Client.query.get(client_id)
                if current_client:
                    stats['client_name'] = current_client.business_name
                    stats['business_type'] = "N/A"
                    stats['active_clients'] = 1 if current_client.is_active else 0
                else:
                    stats['client_name'] = 'Mi Empresa'
                    stats['business_type'] = 'N/A'
                    stats['active_clients'] = 0
            else:
                stats['client_name'] = 'Mi Empresa'
                stats['business_type'] = 'N/A'
                stats['active_clients'] = 0

        return render_template('dashboard.html', stats=stats)
    
    except Exception as e:
        print(f"Error en dashboard: {e}")
        traceback.print_exc()
        return render_template('dashboard.html', stats={'user_role': current_user.role})
    
# Ruta adicional para datos del dashboard (API)
@dashboard_bp.route('/api/stats')
@login_required
def api_stats():
    """Endpoint API para obtener estadísticas"""
    try:
        user_role = current_user.role
        client_id = session.get('client_id')
        
        stats = {
            'user_role': user_role,
            'client_id': client_id,
            'username': current_user.username
        }
        
        return jsonify(stats)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500