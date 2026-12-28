import sys
import os
import secrets

# Agregar el directorio raíz al path de Python
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from models.base import db, BusinessType, Client, User
from security import hash_password as generate_password_hash
from datetime import datetime, timedelta

def initialize_system_data():
    """Inicializa los datos básicos del sistema"""
    try:
        # Crear tipos de negocio básicos si no existen
        business_types = [
            {'name': 'Tecnología', 'description': 'Empresas de tecnología'},
            {'name': 'Retail', 'description': 'Tiendas de venta al por menor'},
            {'name': 'Servicios', 'description': 'Empresas de servicios profesionales'},
            {'name': 'Manufactura', 'description': 'Empresas de fabricación'},
            {'name': 'Salud', 'description': 'Clínicas y centros de salud'},
            {'name': 'Educación', 'description': 'Instituciones educativas'},
            {'name': 'Restaurante', 'description': 'Negocios de comida y bebidas'},
            {'name': 'Otros', 'description': 'Otros tipos de negocio'}
        ]
        
        for bt_data in business_types:
            existing = BusinessType.query.filter_by(name=bt_data['name']).first()
            if not existing:
                business_type = BusinessType(
                    name=bt_data['name'],
                    description=bt_data['description']
                )
                db.session.add(business_type)
        
        db.session.commit()
        print("✅ Datos del sistema inicializados")
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error inicializando datos del sistema: {e}")

def create_demo_users():
    """Crea usuarios de demostración"""
    try:
        # Verificar si ya existe el superadmin
        superadmin_user = User.query.filter_by(username='superadmin').first()
        if not superadmin_user:
            # Crear cliente para superadmin
            superadmin_client = Client(
                owner_names='Super Administrador',
                owner_email='superadmin@sistemacom.com',
                owner_phone='000-000-0000',
                business_name='Sistema Central',
                business_type_id=1,
                max_users=100,
                subscription_plan='enterprise',
                subscription_status='active',
                subscription_start=datetime.utcnow()
            )
            db.session.add(superadmin_client)
            db.session.commit()
            
            # Crear usuario superadmin
            admin_password = os.environ.get('SEED_ADMIN_PASSWORD') or secrets.token_urlsafe(12)
            print(f"🔑 Contraseña inicial de superadmin: {admin_password}")
            superadmin_user = User(
                username='superadmin',
                email='superadmin@sistemacom.com',
                password_hash=generate_password_hash(admin_password),
                full_name='Super Administrador',
                role='superadmin',
                client_id=superadmin_client.id
            )
            db.session.add(superadmin_user)
            
            # Crear cliente demo
            demo_client = Client(
                owner_names='Empresa Demo',
                owner_email='demo@empresa.com',
                owner_phone='555-1234',
                business_name='Empresa Demo S.A.',
                business_type_id=1,
                max_users=20,
                subscription_plan='premium',
                subscription_status='active',
                subscription_start=datetime.utcnow()
            )
            db.session.add(demo_client)
            db.session.commit()
            
            # Crear usuario demo
            demo_password = secrets.token_urlsafe(12)
            print(f"🔑 Contraseña inicial de demo: {demo_password}")
            demo_user = User(
                username='demo',
                email='demo@empresa.com',
                password_hash=generate_password_hash(demo_password),
                full_name='Usuario Demo',
                role='owner',
                client_id=demo_client.id
            )
            db.session.add(demo_user)
            
            db.session.commit()
            print("✅ Usuarios demo creados")
        else:
            print("✅ Usuarios demo ya existen")
            
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error creando usuarios demo: {e}")