import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app import app, db
from models.base import User, Client, Module, ClientModule, UserPermission

def recreate_tables_in_order():
    """Recrear tablas en el orden correcto"""
    with app.app_context():
        print("🗑️ Eliminando tablas existentes...")
        
        # Eliminar en orden inverso (primero las que dependen de otras)
        try:
            UserPermission.__table__.drop(db.engine)
            print("✅ Tabla user_permissions eliminada")
        except:
            print("⚠️ Tabla user_permissions no existía")
        
        try:
            ClientModule.__table__.drop(db.engine)
            print("✅ Tabla client_modules eliminada")
        except:
            print("⚠️ Tabla client_modules no existía")
        
        try:
            Module.__table__.drop(db.engine)
            print("✅ Tabla modules eliminada")
        except:
            print("⚠️ Tabla modules no existía")
        
        try:
            User.__table__.drop(db.engine)
            print("✅ Tabla users eliminada")
        except:
            print("⚠️ Tabla users no existía")
        
        try:
            Client.__table__.drop(db.engine)
            print("✅ Tabla clients eliminada")
        except:
            print("⚠️ Tabla clients no existía")
        
        print("\n🔄 Creando tablas en orden correcto...")
        
        # Crear en orden (primero las tablas base)
        Client.__table__.create(db.engine)
        print("✅ Tabla clients creada")
        
        User.__table__.create(db.engine)
        print("✅ Tabla users creada")
        
        Module.__table__.create(db.engine)
        print("✅ Tabla modules creada")
        
        ClientModule.__table__.create(db.engine)
        print("✅ Tabla client_modules creada")
        
        UserPermission.__table__.create(db.engine)
        print("✅ Tabla user_permissions creada")
        
        print("\n🎉 Base de datos recreada correctamente!")

if __name__ == '__main__':
    recreate_tables_in_order()