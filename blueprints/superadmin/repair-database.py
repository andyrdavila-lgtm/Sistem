@app.route('/api/superadmin/repair-database', methods=['POST'])
@superadmin_required
def repair_database():
    """Reparar problemas de base de datos"""
    try:
        from models.base import Client, Module
        from utils.model_helpers import initialize_client_modules_safe
        
        print("🔧 Iniciando reparación de base de datos...")
        
        # 1. Verificar y crear tabla modules si no existe
        try:
            # Intentar contar módulos
            module_count = Module.query.count()
            print(f"✅ Tabla modules existe con {module_count} módulos")
        except Exception as e:
            print(f"❌ Tabla modules no existe: {str(e)}")
            # Crear tabla
            db.create_all()
            print("✅ Tablas recreadas")
        
        # 2. Inicializar módulos core para todos los clientes
        clients = Client.query.all()
        repaired_count = 0
        
        for client in clients:
            if initialize_client_modules_safe(client.id):
                repaired_count += 1
        
        return jsonify({
            'success': True,
            'message': f'Reparación completada: {repaired_count} clientes procesados',
            'repaired_count': repaired_count,
            'total_clients': len(clients)
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Error en reparación: {str(e)}'
        }), 500