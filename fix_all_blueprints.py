import os

def fix_blueprint_structure():
    """Corregir la estructura de todos los blueprints"""
    
    blueprints = ['dashboard', 'auth', 'users', 'clients', 'reports', 'superadmin']
    
    for blueprint in blueprints:
        blueprint_dir = f'blueprints/{blueprint}'
        os.makedirs(blueprint_dir, exist_ok=True)
        
        # Crear __init__.py
        init_content = f'''from flask import Blueprint

# Crear el blueprint
{blueprint}_bp = Blueprint('{blueprint}', __name__)

from . import routes
'''
        
        with open(f'{blueprint_dir}/__init__.py', 'w', encoding='utf-8') as f:
            f.write(init_content)
        print(f"✅ {blueprint_dir}/__init__.py creado")
        
        # Crear routes.py básico si no existe
        routes_file = f'{blueprint_dir}/routes.py'
        if not os.path.exists(routes_file):
            routes_content = f'''from . import {blueprint}_bp
from flask import render_template

@{blueprint}_bp.route('/{blueprint}')
def {blueprint}_home():
    return render_template('{blueprint}.html')
'''
            with open(routes_file, 'w', encoding='utf-8') as f:
                f.write(routes_content)
            print(f"✅ {routes_file} creado")

if __name__ == '__main__':
    print("🔧 Corrigiendo estructura de blueprints...")
    fix_blueprint_structure()
    print("🎉 Todos los blueprints corregidos!")