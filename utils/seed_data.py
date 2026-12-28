# utils/seed_data.py

from models.base import db, Module, Client, User
from datetime import datetime, timedelta
import sys
import os
import secrets

# Agregar el directorio actual al path para imports
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def initialize_system_data():
    """Inicializar datos básicos del sistema si no existen"""
    try:
        print("🌱 Inicializando datos del sistema...")
        
        # Verificar si ya existen módulos
        existing_modules = Module.query.count()
        if existing_modules > 0:
            print(f"✅ Ya existen {existing_modules} módulos en el sistema")
            return True
        
        print("📦 Creando módulos del sistema...")
        
        # Lista de módulos core del sistema
        core_modules = [
            {
                'name': 'dashboard',
                'display_name': 'Dashboard',
                'description': 'Panel principal del sistema',
                'icon': 'fas fa-tachometer-alt',
                'route': '/dashboard',
                'is_core': True,
                'is_active': True,
                'price_tier': 'basic',
                'category': 'core'
            },
            {
                'name': 'usuarios', 
                'display_name': 'Usuarios',
                'description': 'Gestión de usuarios del sistema',
                'icon': 'fas fa-users',
                'route': '/usuarios',
                'is_core': True,
                'is_active': True,
                'price_tier': 'basic',
                'category': 'admin'
            },
            {
                'name': 'configuracion',
                'display_name': 'Configuración',
                'description': 'Configuración del sistema',
                'icon': 'fas fa-cog',
                'route': '/configuracion',
                'is_core': True,
                'is_active': True,
                'price_tier': 'basic',
                'category': 'admin'
            }
        ]
        
        # Crear módulos core
        for module_data in core_modules:
            module = Module(**module_data)
            db.session.add(module)
        
        db.session.commit()
        print("✅ Módulos core creados exitosamente")
        
        # Verificar si existe al menos un cliente superadmin
        superadmin_client = Client.query.filter_by(business_name='Sistema Principal').first()
        if not superadmin_client:
            print("🏢 Creando cliente principal del sistema...")
            
            superadmin_client = Client(
                business_name='Sistema Principal',
                owner_names='Administrador del Sistema',
                owner_email='admin@sistema.com',
                subscription_plan='enterprise',
                subscription_status='active',
                subscription_start=datetime.utcnow(),
                subscription_end=datetime.utcnow() + timedelta(days=365),
                max_users=50,
                is_active=True
            )
            db.session.add(superadmin_client)
            db.session.commit()
            print("✅ Cliente principal creado exitosamente")
        
        # Verificar si existe usuario superadmin
        superadmin_user = User.query.filter_by(email='superadmin@sistema.com').first()
        if not superadmin_user:
            print("👑 Creando usuario superadmin...")
            
            from security import hash_password as generate_password_hash
            
            # Contraseña aleatoria (o SEED_ADMIN_PASSWORD); se muestra una sola vez
            admin_password = os.environ.get('SEED_ADMIN_PASSWORD') or secrets.token_urlsafe(12)
            superadmin_user = User(
                username='superadmin',
                email='superadmin@sistema.com',
                password_hash=generate_password_hash(admin_password),
                full_name='Super Administrador',
                role='superadmin',
                is_active=True,
                client_id=superadmin_client.id if superadmin_client else None,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            db.session.add(superadmin_user)
            db.session.commit()
            print("✅ Usuario superadmin creado exitosamente")
            print("   📧 Email: superadmin@sistema.com")
            print(f"   🔑 Contraseña inicial: {admin_password}")
        
        print("🎉 Inicialización del sistema completada")
        return True
        
    except Exception as e:
        print(f"❌ Error en inicialización: {str(e)}")
        db.session.rollback()
        return False

def create_default_modules():
    """Crear todos los módulos del sistema por defecto"""
    try:
        print("📦 Creando módulos completos del sistema...")
        
        # Lista completa de módulos del sistema
        all_modules = [
            # Módulos Core (esenciales)
            {
                'name': 'dashboard', 'display_name': 'Dashboard', 'description': 'Panel principal',
                'icon': 'fas fa-tachometer-alt', 'route': '/dashboard', 'is_core': True, 
                'price_tier': 'basic', 'category': 'core', 'is_active': True
            },
            {
                'name': 'usuarios', 'display_name': 'Usuarios', 'description': 'Gestión de usuarios',
                'icon': 'fas fa-users', 'route': '/usuarios', 'is_core': True,
                'price_tier': 'basic', 'category': 'admin', 'is_active': True
            },
            {
                'name': 'configuracion', 'display_name': 'Configuración', 'description': 'Configuración del sistema',
                'icon': 'fas fa-cog', 'route': '/configuracion', 'is_core': True,
                'price_tier': 'basic', 'category': 'admin', 'is_active': True
            },
            {
                'name': 'inicio', 'display_name': 'Inicio', 'description': 'Página de inicio del sistema',
                'icon': 'fas fa-home', 'route': '/inicio', 'is_core': True,
                'price_tier': 'basic', 'category': 'core', 'is_active': True
            },
            
            # Módulos de Operaciones
            {
                'name': 'productos', 'display_name': 'Productos', 'description': 'Gestión de productos e inventario',
                'icon': 'fas fa-boxes', 'route': '/productos', 'is_core': False,
                'price_tier': 'basic', 'category': 'operations', 'is_active': True
            },
            {
                'name': 'pedidos', 'display_name': 'Pedidos', 'description': 'Gestión de pedidos y ventas',
                'icon': 'fas fa-clipboard-list', 'route': '/pedidos', 'is_core': False,
                'price_tier': 'basic', 'category': 'operations', 'is_active': True
            },
            {
                'name': 'menu-digital', 'display_name': 'Menú Digital', 'description': 'Gestión de menú digital',
                'icon': 'fas fa-utensils', 'route': '/menu-digital', 'is_core': False,
                'price_tier': 'premium', 'category': 'operations', 'is_active': True
            },
            
            # Módulos Financieros
            {
                'name': 'finanzas', 'display_name': 'Finanzas', 'description': 'Gestión financiera y presupuestaria',
                'icon': 'fas fa-chart-line', 'route': '/finanzas', 'is_core': False,
                'price_tier': 'premium', 'category': 'finance', 'is_active': True
            },
            {
                'name': 'contabilidad', 'display_name': 'Contabilidad', 'description': 'Gestión contable del sistema',
                'icon': 'fas fa-balance-scale', 'route': '/contabilidad', 'is_core': False,
                'price_tier': 'premium', 'category': 'finance', 'is_active': True
            },
            
            # Módulos CRM
            {
                'name': 'crm', 'display_name': 'CRM', 'description': 'Gestión de relaciones con clientes',
                'icon': 'fas fa-handshake', 'route': '/crm', 'is_core': False,
                'price_tier': 'premium', 'category': 'crm', 'is_active': True
            },
            {
                'name': 'clientes', 'display_name': 'Clientes', 'description': 'Gestión de clientes',
                'icon': 'fas fa-address-book', 'route': '/clientes', 'is_core': False,
                'price_tier': 'basic', 'category': 'crm', 'is_active': True
            },
            
            # Módulos Adicionales
            {
                'name': 'reportes', 'display_name': 'Reportes', 'description': 'Reportes del sistema',
                'icon': 'fas fa-chart-bar', 'route': '/reportes', 'is_core': False,
                'price_tier': 'premium', 'category': 'analytics', 'is_active': True
            },
            {
                'name': 'calendario', 'display_name': 'Calendario', 'description': 'Gestión de eventos y tareas',
                'icon': 'fas fa-calendar-alt', 'route': '/calendario', 'is_core': False,
                'price_tier': 'basic', 'category': 'operations', 'is_active': True
            }
        ]
        
        created_count = 0
        for module_data in all_modules:
            # Verificar si el módulo ya existe
            existing = Module.query.filter_by(name=module_data['name']).first()
            if not existing:
                module = Module(**module_data)
                db.session.add(module)
                created_count += 1
                print(f"  ✅ {module_data['display_name']}")
        
        db.session.commit()
        print(f"🎉 {created_count} módulos creados exitosamente")
        return True
        
    except Exception as e:
        print(f"❌ Error creando módulos: {str(e)}")
        db.session.rollback()
        return False