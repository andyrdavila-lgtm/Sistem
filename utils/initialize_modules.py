# utils/initialize_modules.py
from models.base import db, Module

def initialize_system_modules():
    """Inicializar módulos del sistema"""
    
    modules_data = [
        {
            'name': 'dashboard',
            'display_name': 'Dashboard',
            'description': 'Panel principal de control',
            'icon': 'fas fa-tachometer-alt',
            'route': '/dashboard',
            'template': 'dashboard.html'
        },
        {
            'name': 'facturacion',
            'display_name': 'Facturación',
            'description': 'Sistema de facturación electrónica',
            'icon': 'fas fa-file-invoice',
            'route': '/facturacion',
            'template': 'facturacion.html'
        },
        {
            'name': 'compras',
            'display_name': 'Compras',
            'description': 'Gestión de compras y proveedores',
            'icon': 'fas fa-shopping-cart',
            'route': '/compras',
            'template': 'compras.html'
        },
        {
            'name': 'reportes',
            'display_name': 'Reportes',
            'description': 'Reportes y análisis del sistema',
            'icon': 'fas fa-chart-bar',
            'route': '/reportes',
            'template': 'reportes.html'
        },
        {
            'name': 'backups',
            'display_name': 'Backups',
            'description': 'Sistema de respaldo y recuperación',
            'icon': 'fas fa-database',
            'route': '/backups',
            'template': 'backups.html'
        },
        {
            'name': 'configuracion',
            'display_name': 'Configuración',
            'description': 'Configuración del sistema',
            'icon': 'fas fa-cog',
            'route': '/configuracion',
            'template': 'configuracion.html'
        },
        {
            'name': 'menu_digital',
            'display_name': 'Menú Digital',
            'description': 'Gestión de menú digital',
            'icon': 'fas fa-utensils',
            'route': '/menu-digital',
            'template': 'menu-digital.html'
        }
    ]
    
    for module_data in modules_data:
        # Verificar si el módulo ya existe
        existing_module = Module.query.filter_by(name=module_data['name']).first()
        if not existing_module:
            new_module = Module(**module_data)
            db.session.add(new_module)
            print(f"✅ Módulo creado: {module_data['display_name']}")
        else:
            print(f"⚠️ Módulo ya existe: {module_data['display_name']}")
    
    db.session.commit()
    print("🎉 Módulos del sistema inicializados correctamente")