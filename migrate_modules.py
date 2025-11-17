import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app import app, db
from models import Module, ClientModule, UserPermission

def migrate_database():
    with app.app_context():
        print("🔄 Creando tablas de módulos...")
        
        # Crear las nuevas tablas
        db.create_all()
        
        print("✅ Tablas creadas correctamente")
        print("📊 Estructura actualizada:")
        print("   • modules")
        print("   • client_modules") 
        print("   • user_permissions")

if __name__ == '__main__':
    migrate_database()