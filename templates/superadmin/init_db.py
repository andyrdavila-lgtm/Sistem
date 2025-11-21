import os
from app import app, db
from models import User, Client  # Ajusta según tus modelos

def init_db():
    with app.app_context():
        # Crear todas las tablas
        db.create_all()
        print("✅ Tablas creadas exitosamente")
        
        # Verificar si ya existe un usuario admin
        admin = User.query.filter_by(username='admin').first()
        if not admin:
            # Crear usuario admin por defecto
            admin_user = User(
                username='admin',
                email='admin@sistemacom.com',
                password_hash='hashed_password_here',  # Debes hashear la contraseña
                role='admin',
                is_active=True
            )
            db.session.add(admin_user)
            db.session.commit()
            print("✅ Usuario admin creado")
        else:
            print("✅ Usuario admin ya existe")

if __name__ == '__main__':
    init_db()
