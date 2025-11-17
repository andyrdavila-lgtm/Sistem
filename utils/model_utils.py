# utils/model_utils.py
from models.base import db, ClientModule, Module, Client

def initialize_client_modules_for_client(client_id):
    """Inicializar módulos core para un cliente - VERSIÓN SEGURA"""
    try:
        print(f"🔧 Inicializando módulos core para cliente {client_id}")
        
        # Obtener todos los módulos core
        core_modules = Module.query.filter_by(is_core=True).all()
        
        for module in core_modules:
            # Verificar si ya está asignado
            existing = ClientModule.query.filter_by(
                client_id=client_id, 
                module_id=module.id
            ).first()
            
            if not existing:
                # Asignar módulo core
                new_client_module = ClientModule(
                    client_id=client_id,
                    module_id=module.id,
                    is_active=True
                )
                db.session.add(new_client_module)
                print(f"✅ Módulo core '{module.name}' asignado al cliente {client_id}")
        
        db.session.commit()
        return True
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error inicializando módulos core: {str(e)}")
        return False

def get_client_modules(client_id):
    """Obtener módulos de un cliente de forma segura"""
    try:
        from models.base import ClientModule, Module
        
        # Usar join para obtener datos de módulos y client_modules
        client_modules = db.session.query(
            Module, ClientModule
        ).outerjoin(
            ClientModule, 
            (ClientModule.module_id == Module.id) & (ClientModule.client_id == client_id)
        ).filter(
            Module.is_active == True
        ).all()
        
        return client_modules
        
    except Exception as e:
        print(f"❌ Error obteniendo módulos del cliente: {str(e)}")
        return []