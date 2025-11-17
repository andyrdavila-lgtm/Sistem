# utils/model_helpers.py - VERSIÓN CORREGIDA
from models.base import db
from datetime import datetime
from sqlalchemy import text

def create_client_module_assignment(client_id, module_id):
    """Asignar un módulo a un cliente - VERSIÓN SIMPLIFICADA"""
    try:
        # Verificar si ya existe la asignación
        existing = db.session.execute(
            text("SELECT * FROM client_modules WHERE client_id = :client_id AND module_id = :module_id"),
            {'client_id': client_id, 'module_id': module_id}
        ).fetchone()
        
        if existing:
            print(f"⚠️ Asignación ya existe: Cliente {client_id}, Módulo {module_id}")
            return existing
        
        # Crear nueva asignación - SOLO columnas que existen
        result = db.session.execute(
            text("""
            INSERT INTO client_modules (client_id, module_id, is_active)
            VALUES (:client_id, :module_id, :is_active)
            """),
            {
                'client_id': client_id,
                'module_id': module_id,
                'is_active': 1  # Usar 1 para SQL Server en lugar de True
            }
        )
        db.session.commit()
        
        print(f"✅ Asignación creada: Cliente {client_id}, Módulo {module_id}")
        return result
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error creando asignación: {str(e)}")
        return None

def delete_client_module_assignment(client_id, module_id):
    """Desasignar un módulo de un cliente"""
    try:
        result = db.session.execute(
            text("DELETE FROM client_modules WHERE client_id = :client_id AND module_id = :module_id"),
            {'client_id': client_id, 'module_id': module_id}
        )
        db.session.commit()
        
        if result.rowcount > 0:
            print(f"✅ Asignación eliminada: Cliente {client_id}, Módulo {module_id}")
            return True
        else:
            print(f"⚠️ No se encontró asignación para eliminar: Cliente {client_id}, Módulo {module_id}")
            return False
            
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error eliminando asignación: {str(e)}")
        return False

def update_client_module_status(client_id, module_id, is_active):
    """Actualizar estado de un módulo para un cliente - VERSIÓN CON MÁS DEBUG"""
    try:
        # Convertir boolean a bit para SQL Server
        is_active_bit = 1 if is_active else 0
        
        print(f"🔄 EJECUTANDO UPDATE: client_id={client_id}, module_id={module_id}, is_active={is_active_bit}")
        
        # Verificar el estado ANTES del update
        before = db.session.execute(
            text("SELECT is_active FROM client_modules WHERE client_id = :client_id AND module_id = :module_id"),
            {'client_id': client_id, 'module_id': module_id}
        ).fetchone()
        print(f"📊 ESTADO ANTES: {before}")
        
        result = db.session.execute(
            text("""
            UPDATE client_modules 
            SET is_active = :is_active
            WHERE client_id = :client_id AND module_id = :module_id
            """),
            {
                'client_id': client_id,
                'module_id': module_id,
                'is_active': is_active_bit
            }
        )
        db.session.commit()
        
        print(f"📊 FILAS AFECTADAS: {result.rowcount}")
        
        # Verificar el estado DESPUÉS del update
        after = db.session.execute(
            text("SELECT is_active FROM client_modules WHERE client_id = :client_id AND module_id = :module_id"),
            {'client_id': client_id, 'module_id': module_id}
        ).fetchone()
        print(f"📊 ESTADO DESPUÉS: {after}")
        
        if result.rowcount > 0:
            status = "activado" if is_active else "desactivado"
            print(f"✅ Módulo {status}: Cliente {client_id}, Módulo {module_id}")
            return True
        else:
            print(f"⚠️ No se encontró asignación para actualizar: Cliente {client_id}, Módulo {module_id}")
            return False
            
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error actualizando estado del módulo: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

# Agrega debug a esta función también
def get_client_module_assignment(client_id, module_id):
    """Obtener asignación de módulo para cliente - VERSIÓN CON DEBUG"""
    try:
        result = db.session.execute(
            text("""
            SELECT * FROM client_modules 
            WHERE client_id = :client_id AND module_id = :module_id
            """),
            {'client_id': client_id, 'module_id': module_id}
        ).fetchone()
        
        print(f"🔍 get_client_module_assignment: client_id={client_id}, module_id={module_id}, result={result}")
        
        return result
        
    except Exception as e:
        print(f"❌ Error en get_client_module_assignment: {str(e)}")
        return None

# utils/model_helpers.py
def update_user_module_status(user_id, module_id, is_active):
    """Actualizar estado de un módulo para un usuario"""
    try:
        from sqlalchemy import text
        from app import db
        
        result = db.session.execute(
            text("""
                UPDATE user_modules 
                SET is_active = :is_active, updated_at = GETDATE()
                WHERE user_id = :user_id AND module_id = :module_id
            """),
            {
                'user_id': user_id,
                'module_id': module_id, 
                'is_active': is_active
            }
        )
        
        db.session.commit()
        return result.rowcount > 0
        
    except Exception as e:
        print(f"❌ Error actualizando user module status: {str(e)}")
        db.session.rollback()
        return False
    
def get_client_modules(client_id):
    """Obtener todos los módulos de un cliente - VERSIÓN CORREGIDA"""
    try:
        # LIMPIAR CACHE DE SQLALCHEMY
        db.session.expire_all()
        
        result = db.session.execute(
            text("""
            SELECT 
                m.id,
                m.name, 
                m.display_name,
                m.description,
                m.icon, 
                m.category,
                m.is_core,
                m.price_tier,
                cm.is_active,  -- ⚠️ ESTE ES EL CAMPO CRÍTICO
                cm.client_id,
                cm.module_id
            FROM modules m
            INNER JOIN client_modules cm ON m.id = cm.module_id  -- ⚠️ CAMBIAR A INNER JOIN
            WHERE cm.client_id = :client_id  -- ⚠️ SOLO MÓDULOS ASIGNADOS
            ORDER BY m.is_core DESC, m.category, m.display_name
            """),
            {'client_id': client_id}
        ).fetchall()
        
        modules = []
        for row in result:
            # ⚠️ VERIFICAR QUE ESTAMOS USANDO cm.is_active, NO un valor por defecto
            is_active_value = bool(row.is_active) if row.is_active is not None else False
            
            module_dict = {
                'id': row.id,
                'name': row.name,
                'display_name': row.display_name,
                'description': row.description, 
                'icon': row.icon,
                'category': row.category,
                'is_core': bool(row.is_core),
                'price_tier': row.price_tier,
                'is_active': is_active_value,  # ⚠️ VALOR REAL DE LA BD
                'is_assigned': True,
                'client_id': row.client_id,
                'module_id': row.module_id
            }
            modules.append(module_dict)
        
        print(f"✅ Módulos cargados CORRECTAMENTE desde BD: {len(modules)}")
        return modules
        
    except Exception as e:
        print(f"❌ Error en get_client_modules: {str(e)}")
        return []
def has_digital_menu_access(user_id, client_id=None):
    """Verificar si el usuario tiene acceso al módulo de menú digital - VERSIÓN CORREGIDA"""
    try:
        from sqlalchemy import text
        from models.base import db
        
        # CONSULTA CORREGIDA: Usar JOIN correcto con la tabla modules
        result = db.session.execute(
            text("""
                SELECT um.is_active 
                FROM user_modules um
                INNER JOIN modules m ON um.module_id = m.id
                WHERE um.user_id = :user_id 
                AND m.name = 'menu-digital'
                AND um.is_active = 1
            """),
            {'user_id': user_id}
        ).fetchone()
        
        access_granted = result is not None
        print(f"🔐 Verificación acceso menú digital - Usuario {user_id}: {'✅ ACCESO CONCEDIDO' if access_granted else '❌ SIN ACCESO'}")
        
        return access_granted
        
    except Exception as e:
        print(f"❌ Error verificando acceso a menú digital: {str(e)}")
        import traceback
        traceback.print_exc()
        # En caso de error, conceder acceso temporalmente para desarrollo
        return True
def get_user_modules(user_id, client_id):
    """Obtener módulos asignados a un usuario - VERSIÓN CORREGIDA"""
    try:
        from models.base import Module
        from sqlalchemy import text, inspect
        
        print(f"🔍 Buscando módulos para usuario {user_id}, cliente {client_id}")
        
        # Verificar si las tablas existen y tienen las columnas correctas
        inspector = inspect(db.engine)
        
        # Si no existen las tablas, devolver módulos core
        if 'client_modules' not in inspector.get_table_names() or 'user_modules' not in inspector.get_table_names():
            print("⚠️ Tablas de asignación no existen, devolviendo módulos core")
            return get_core_modules_fallback()
        
        # Verificar estructura de client_modules
        client_modules_columns = [col['name'] for col in inspector.get_columns('client_modules')]
        user_modules_columns = [col['name'] for col in inspector.get_columns('user_modules')]
        
        print(f"📋 client_modules columns: {client_modules_columns}")
        print(f"📋 user_modules columns: {user_modules_columns}")
        
        # Determinar los nombres de columnas reales
        module_id_column = 'module_id'
        client_id_column = 'client_id'
        user_id_column = 'user_id'
        is_active_column = 'is_active'
        
        # Verificar si las columnas esperadas existen
        if 'module_id' not in client_modules_columns:
            # Buscar columnas alternativas
            if 'id_module' in client_modules_columns:
                module_id_column = 'id_module'
            elif 'moduleId' in client_modules_columns:
                module_id_column = 'moduleId'
            else:
                print("❌ No se encontró columna module_id en client_modules")
                return get_core_modules_fallback()
        
        if 'client_id' not in client_modules_columns:
            if 'id_client' in client_modules_columns:
                client_id_column = 'id_client'
            elif 'clientId' in client_modules_columns:
                client_id_column = 'clientId'
        
        if 'user_id' not in user_modules_columns:
            if 'id_user' in user_modules_columns:
                user_id_column = 'id_user'
            elif 'userId' in user_modules_columns:
                user_id_column = 'userId'
        
        # Construir consulta con nombres de columnas reales
        query = text(f"""
            SELECT m.*
            FROM modules m
            INNER JOIN client_modules cm ON m.id = cm.{module_id_column} AND cm.{client_id_column} = :client_id
            INNER JOIN user_modules um ON m.id = um.{module_id_column} AND um.{user_id_column} = :user_id
            WHERE cm.{is_active_column} = 1
            AND um.{is_active_column} = 1
        """)
        
        print(f"🔍 Ejecutando consulta: {query}")
        
        modules = db.session.execute(query, {
            'user_id': user_id,
            'client_id': client_id
        }).fetchall()
        
        # Convertir a diccionarios
        modules_list = []
        for module in modules:
            module_dict = {
                'id': module.id,
                'name': module.name,
                'display_name': module.display_name,
                'description': module.description,
                'icon': module.icon,
                'route': module.route,
                'is_active': module.is_active,
                'is_core': module.is_core,
                'price_tier': module.price_tier,
                'category': module.category
            }
            modules_list.append(module_dict)
        
        print(f"✅ Módulos encontrados: {len(modules_list)}")
        return modules_list
        
    except Exception as e:
        print(f"❌ Error en get_user_modules: {e}")
        import traceback
        traceback.print_exc()
        return get_core_modules_fallback()

def get_core_modules_fallback():
    """Fallback para devolver módulos core"""
    try:
        from models.base import Module
        core_modules = Module.query.filter_by(is_core=True).all()
        modules_list = []
        for module in core_modules:
            modules_list.append({
                'id': module.id,
                'name': module.name,
                'display_name': module.display_name,
                'description': module.description,
                'icon': module.icon,
                'route': module.route,
                'is_active': module.is_active,
                'is_core': module.is_core,
                'price_tier': module.price_tier,
                'category': module.category
            })
        print(f"✅ Fallback: {len(modules_list)} módulos core")
        return modules_list
    except Exception as e:
        print(f"❌ Error en fallback: {e}")
        return []