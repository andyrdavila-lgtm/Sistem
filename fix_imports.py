# fix_imports.py
import os
import sys

def fix_all_imports():
    """Corregir todas las importaciones problemáticas"""
    
    print("🔧 Aplicando correcciones a los archivos...")
    
    # 1. Corregir blueprints/core/auth_helpers.py
    auth_helpers_content = '''from flask import session, redirect, url_for
from functools import wraps

def login_required(f):
    """Decorador para requerir autenticación"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('auth.login'))
        return f(*args, **kwargs)
    return decorated_function
'''
    
    auth_helpers_path = os.path.join('blueprints', 'core', 'auth_helpers.py')
    with open(auth_helpers_path, 'w', encoding='utf-8') as f:
        f.write(auth_helpers_content)
    print("✅ auth_helpers.py corregido")
    
    # 2. Corregir models/__init__.py
    models_init_content = '''from .base import db, User, Client

__all__ = ['db', 'User', 'Client']
'''
    models_init_path = os.path.join('models', '__init__.py')
    with open(models_init_path, 'w', encoding='utf-8') as f:
        f.write(models_init_content)
    print("✅ models/__init__.py corregido")
    
    # 3. Corregir blueprints/dashboard/__init__.py
    dashboard_init_content = '''from flask import Blueprint

dashboard_bp = Blueprint('dashboard', __name__, template_folder='templates')

# Importar rutas DESPUÉS de definir el blueprint
from . import routes
'''
    dashboard_init_path = os.path.join('blueprints', 'dashboard', '__init__.py')
    with open(dashboard_init_path, 'w', encoding='utf-8') as f:
        f.write(dashboard_init_content)
    print("✅ dashboard/__init__.py corregido")
    
    # 4. Corregir blueprints/dashboard/routes.py
    dashboard_routes_content = '''from flask import render_template, session, g, redirect, url_for
from flask_login import login_required, current_user
from models import db, User, Client

# Importar el blueprint desde el mismo paquete
from . import dashboard_bp

@dashboard_bp.route('/')
@login_required
def dashboard():
    """Dashboard principal"""
    try:
        user = current_user
        
        # Datos básicos para el dashboard
        context = {
            'user': user,
            'page_title': 'Dashboard Principal'
        }
        
        # Si es superadmin, redirigir al superadmin dashboard
        if user.role == 'superadmin':
            return redirect(url_for('superadmin.superadmin'))
        
        return render_template('dashboard/index.html', **context)
        
    except Exception as e:
        print(f"Error en dashboard: {str(e)}")
        return render_template('error.html', error=str(e))
'''
    dashboard_routes_path = os.path.join('blueprints', 'dashboard', 'routes.py')
    with open(dashboard_routes_path, 'w', encoding='utf-8') as f:
        f.write(dashboard_routes_content)
    print("✅ dashboard/routes.py corregido")
    
    print("🎉 Todas las correcciones aplicadas correctamente")

if __name__ == '__main__':
    fix_all_imports()