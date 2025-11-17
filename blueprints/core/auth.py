# blueprints/core/auth.py
from models.base import User, Client

# blueprints/core/auth.py
def get_user_modules(user_id, client_id):
    """Obtener módulos asignados al usuario - VERSIÓN CORREGIDA"""
    try:
        from app import db
        from sqlalchemy import text
        
        print(f"🔍 Buscando módulos para usuario {user_id}, cliente {client_id}")
        
        # Consulta que verifica AMBAS tablas: client_modules Y user_modules
        query = text("""
            SELECT m.* 
            FROM modules m
            INNER JOIN client_modules cm ON m.id = cm.module_id AND cm.client_id = :client_id
            INNER JOIN user_modules um ON m.id = um.module_id AND um.user_id = :user_id
            WHERE cm.is_active = 1 
            AND um.is_active = 1
        """)
        
        result = db.session.execute(query, {
            'client_id': client_id, 
            'user_id': user_id
        })
        rows = result.fetchall()
        
        # Convertir a objetos simples
        class SimpleModule:
            def __init__(self, **kwargs):
                self.__dict__.update(kwargs)
        
        modules = []
        for row in rows:
            module_dict = dict(row._mapping)
            module = SimpleModule(**module_dict)
            modules.append(module)
        
        module_names = [m.name for m in modules]
        print(f"✅ Módulos activos para usuario {user_id}: {module_names} (total: {len(modules)})")
        return modules
        
    except Exception as e:
        print(f"❌ Error en get_user_modules: {e}")
        # Fallback a lista vacía por seguridad
        return []

def has_module_access(user_id, client_id, module_name):
    """
    Verificar si el usuario tiene acceso a un módulo específico
    """
    try:
        modules = get_user_modules(user_id, client_id)
        return module_name in modules
    except Exception as e:
        print(f"Error en has_module_access: {e}")
        return False

def get_user_permissions(user_id, client_id):
    """
    Obtener permisos del usuario (puedes expandir esta función)
    """
    user = User.query.get(user_id)
    if not user:
        return {}
    return {
        'can_view': True,
        'can_edit': user.role in ['superadmin', 'admin'],
        'can_delete': user.role == 'superadmin'
    }