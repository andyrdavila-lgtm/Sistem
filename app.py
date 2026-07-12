# =============================================================================
# app.py - SISTEMA DE FACTURACIÓN ELECTRÓNICA Y GESTIÓN EMPRESARIAL
# VERSIÓN COMPLETA CORREGIDA Y SEGURA - POSTGRESQL COMPATIBLE
# =============================================================================

import sys
import os
import re
import json
import time
import uuid
import base64
import hashlib
import secrets
import tempfile
import random
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, date
from decimal import Decimal, ROUND_HALF_UP
from functools import wraps
from dateutil.relativedelta import relativedelta

# =============================================================================
# SEGURIDAD: VALIDACIÓN Y SANITIZACIÓN
# =============================================================================

def sanitize_filename(filename):
    """Sanitiza nombres de archivo para evitar inyección en headers"""
    if not filename:
        return "archivo"
    filename = re.sub(r'[^\w\-_.]', '_', filename)
    filename = re.sub(r'\.\./', '', filename)
    filename = re.sub(r'\.\.\\', '', filename)
    return filename[:200]

def validate_clave_acceso(clave):
    """Valida que la clave de acceso tenga formato correcto (49 dígitos)"""
    if not clave:
        return False
    clave = str(clave).strip()
    return bool(re.match(r'^\d{49}$', clave))

def validate_email(email):
    """Valida formato de email de forma segura"""
    if not email:
        return False
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return bool(re.match(pattern, email.strip()))

def sanitize_sql_string(value):
    """Sanitiza strings para evitar inyección SQL"""
    if value is None:
        return None
    dangerous = ["'", '"', ";", "--", "/*", "*/", "xp_", "exec", "union", "select"]
    sanitized = str(value)
    for char in dangerous:
        sanitized = sanitized.replace(char, "")
    return sanitized

def validate_monto(monto):
    """Valida que el monto sea un número positivo"""
    try:
        monto = float(monto)
        if monto < 0 or monto > 999999999.99:
            return False
        return True
    except (ValueError, TypeError):
        return False

def validate_uuid4(uuid_string):
    """Valida formato UUID v4"""
    try:
        val = uuid.UUID(uuid_string, version=4)
        return str(val) == uuid_string
    except ValueError:
        return False

def validate_date(date_string):
    """Valida formato de fecha YYYY-MM-DD"""
    try:
        datetime.strptime(date_string, '%Y-%m-%d')
        return True
    except (ValueError, TypeError):
        return False

def validate_phone(phone):
    """Valida número de teléfono básico"""
    if not phone:
        return True
    phone = re.sub(r'[\s\-\(\)\+]', '', str(phone))
    return bool(re.match(r'^\d{7,15}$', phone))

# =============================================================================
# IMPORTS DE FLASK Y EXTENSIONES
# =============================================================================

from flask import (
    Flask, render_template, session, g, redirect, url_for, 
    request, jsonify, make_response, send_file, send_from_directory
)
from flask_migrate import Migrate
from flask_login import LoginManager, login_required, current_user, login_user, logout_user
from flask_jwt_extended import JWTManager, jwt_required, get_jwt_identity, create_access_token
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from sqlalchemy import text, inspect, and_, or_, desc, asc
from sqlalchemy.exc import SQLAlchemyError, IntegrityError, OperationalError
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography import x509
from cryptography.hazmat.primitives.serialization import pkcs12
from lxml import etree

# Zeep con manejo de errores seguro
try:
    from zeep import Client as ZeepClient
    from zeep.transports import Transport
    from requests import Session
    from requests.auth import HTTPBasicAuth
    ZEEP_AVAILABLE = True
except ImportError:
    ZEEP_AVAILABLE = False
    print("⚠️ Zeep no está instalado")

# =============================================================================
# IMPORTAR BLUEPRINTS
# =============================================================================

try:
    from blueprints.auth.routes import auth_bp
    from blueprints.dashboard.routes import dashboard_bp
    from blueprints.users.routes import users_bp
    from blueprints.clients.routes import clients_bp
    from blueprints.reports.routes import reports_bp
    from blueprints.superadmin.routes import superadmin_bp
    from blueprints.modules.routes import modules_bp
    from blueprints.crm.routes import crm_bp
    from dashboard_routes import dashboard_bp as dashboard_bp_alt
except ImportError as e:
    print(f"⚠️ Error cargando blueprints: {e}")

# =============================================================================
# CONFIGURACIÓN DE SEGURIDAD
# =============================================================================

MAX_XML_SIZE = 10 * 1024 * 1024
MAX_P12_SIZE = 5 * 1024 * 1024
MAX_IMAGE_SIZE = 5 * 1024 * 1024
MAX_EMAIL_SIZE = 10 * 1024 * 1024
ALLOWED_EXTENSIONS = {'xml', 'p12', 'pdf', 'png', 'jpg', 'jpeg', 'gif'}

SECURITY_HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:;"
}

# =============================================================================
# INICIALIZACIÓN DE FLASK
# =============================================================================

app = Flask(__name__, static_folder='static', static_url_path='/static')

# Configuración de seguridad
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', secrets.token_hex(32))
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', secrets.token_hex(32))
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = 3600
app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(days=1)
app.config['SESSION_COOKIE_SECURE'] = True
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['DEBUG'] = False
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024
app.config['STATIC_FOLDER'] = 'static'
app.config['STATIC_URL_PATH'] = '/static'

# Verificar entorno Railway
IS_RAILWAY = 'RAILWAY_ENVIRONMENT' in os.environ or 'RAILWAY_STATIC_URL' in os.environ
if IS_RAILWAY:
    print("🚀 Ejecutando en entorno Railway")

# =============================================================================
# CONFIGURACIÓN DE BASE DE DATOS
# =============================================================================

def get_database_config():
    """Obtiene configuración de BD de manera segura"""
    database_url = os.environ.get('DATABASE_URL') or os.environ.get('POSTGRES_URL')
    
    if not database_url:
        print("❌ No se encontró DATABASE_URL")
        raise RuntimeError("DATABASE_URL no configurada")
    
    safe_url = re.sub(r'://[^@]+@', '://***:***@', database_url)
    print(f"✅ BD configurada: {safe_url}")
    
    if database_url.startswith('postgres://'):
        database_url = database_url.replace('postgres://', 'postgresql://')
    
    return database_url

app.config['SQLALCHEMY_DATABASE_URI'] = get_database_config()
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# =============================================================================
# INICIALIZACIÓN DE EXTENSIONES
# =============================================================================

from models import db, User, Client, BusinessType, Module, UserModule, ClientModuleAssignment
from models import Subclient, ClientModule, ProductCategory, Product, InventoryAdjustment
from models import FinanceCustomer, SavingsAccount, Loan, Transaction, Payment
from models import DigitalMenu, MenuSection, MenuItem, MenuView, MenuRating, Order, OrderItem
from models import Contact, Conversation, Message, Campaign, CampaignContact, ChannelConfig, CRMStats
from models import Contribution, Commitment, FinanceCustomer

# Inicializar db
db.init_app(app)
migrate = Migrate(app, db)

# Flask-Login
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'auth.login'
login_manager.session_protection = "strong"

# JWT
jwt = JWTManager(app)

# =============================================================================
# FUNCIÓN DE CARGA DE USUARIO (SEGURA)
# =============================================================================

@login_manager.user_loader
def load_user(user_id):
    try:
        return db.session.get(User, int(user_id))
    except (ValueError, TypeError, SQLAlchemyError):
        return None

# =============================================================================
# HEADERS DE SEGURIDAD GLOBALES
# =============================================================================

@app.after_request
def add_security_headers(response):
    for header, value in SECURITY_HEADERS.items():
        response.headers[header] = value
    return response

# =============================================================================
# MANEJO DE ERRORES SEGURO
# =============================================================================

@app.errorhandler(400)
def bad_request(e):
    return jsonify({'success': False, 'message': 'Solicitud inválida'}), 400

@app.errorhandler(401)
def unauthorized(e):
    return jsonify({'success': False, 'message': 'No autorizado'}), 401

@app.errorhandler(403)
def forbidden(e):
    return jsonify({'success': False, 'message': 'Acceso denegado'}), 403

@app.errorhandler(404)
def not_found(e):
    return jsonify({'success': False, 'message': 'Recurso no encontrado'}), 404

@app.errorhandler(413)
def too_large(e):
    return jsonify({'success': False, 'message': 'Archivo demasiado grande'}), 413

@app.errorhandler(500)
def internal_error(e):
    app.logger.error(f"Error interno: {str(e)}")
    return jsonify({'success': False, 'message': 'Error interno del servidor'}), 500

# =============================================================================
# DECORADORES DE SEGURIDAD
# =============================================================================

def validate_json(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not request.is_json:
            return jsonify({'success': False, 'message': 'Se requiere Content-Type: application/json'}), 400
        try:
            data = request.get_json()
            if data is None:
                return jsonify({'success': False, 'message': 'JSON inválido'}), 400
            return f(data, *args, **kwargs)
        except Exception as e:
            app.logger.warning(f"Error parseando JSON: {str(e)}")
            return jsonify({'success': False, 'message': 'JSON inválido'}), 400
    return decorated

def superadmin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not current_user.is_authenticated:
            return jsonify({'success': False, 'message': 'No autenticado'}), 401
        if current_user.role != 'superadmin':
            app.logger.warning(f"Intento de acceso superadmin denegado: {current_user.id}")
            return jsonify({'success': False, 'message': 'Se requiere rol superadmin'}), 403
        return f(*args, **kwargs)
    return decorated

def client_admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not current_user.is_authenticated:
            return jsonify({'success': False, 'message': 'No autenticado'}), 401
        if current_user.role != 'admin' or not current_user.client_id:
            return jsonify({'success': False, 'message': 'Se requiere ser administrador del cliente'}), 403
        return f(*args, **kwargs)
    return decorated

def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not current_user.is_authenticated:
            return jsonify({'success': False, 'message': 'No autenticado'}), 401
        if current_user.role not in ['superadmin', 'admin']:
            return jsonify({'success': False, 'message': 'No autorizado'}), 403
        return f(*args, **kwargs)
    return decorated

# =============================================================================
# FUNCIONES DE UTILIDAD SEGURAS
# =============================================================================

def safe_execute_query(query, params=None, commit=False):
    try:
        if params:
            result = db.session.execute(query, params)
        else:
            result = db.session.execute(query)
        if commit:
            db.session.commit()
        return result
    except SQLAlchemyError as e:
        db.session.rollback()
        app.logger.error(f"Error en consulta SQL: {str(e)}")
        raise

def safe_get_client_id():
    """Obtiene client_id de forma segura"""
    if hasattr(current_user, 'client_id') and current_user.client_id:
        return current_user.client_id
    return None

def sanitize_clave_acceso(clave):
    if not clave:
        return None
    clave = str(clave).strip()
    if re.match(r'^\d{49}$', clave):
        return clave
    return None

def format_error_response(message, status=400):
    return jsonify({'success': False, 'message': str(message)}), status

def format_success_response(data=None, message="Operación exitosa"):
    return jsonify({'success': True, 'message': message, 'data': data})

def is_allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def get_user_department(user_id):
    """Obtiene el departamento del usuario de forma segura"""
    try:
        user = db.session.get(User, user_id)
        if user:
            return user.department or 'user'
        return 'user'
    except Exception:
        return 'user'

def is_user_admin():
    """Verifica si el usuario actual es admin de forma segura"""
    if not current_user or not current_user.is_authenticated:
        return False
    return get_user_department(current_user.id) == 'admin'

def get_core_modules_fallback():
    """Fallback para módulos core en caso de error"""
    return [
        {'id': 1, 'name': 'dashboard', 'display_name': 'Dashboard', 'description': 'Panel principal', 
         'icon': 'fas fa-tachometer-alt', 'route': '/dashboard', 'is_active': True, 'is_core': True,
         'price_tier': 'basic', 'category': 'core'},
        {'id': 2, 'name': 'usuarios', 'display_name': 'Usuarios', 'description': 'Gestión de usuarios',
         'icon': 'fas fa-users', 'route': '/usuarios', 'is_active': True, 'is_core': True,
         'price_tier': 'basic', 'category': 'admin'}
    ]

def get_user_modules_fixed(user_id, client_id):
    """Versión mejorada de get_user_modules - CORREGIDA PARA POSTGRESQL"""
    try:
        app.logger.info(f"🔍 [POSTGRES-USER-MODULES] Buscando módulos para usuario {user_id}, cliente {client_id}")
        
        user = db.session.get(User, user_id)
        if not user:
            app.logger.warning("❌ Usuario no encontrado")
            return get_core_modules_fallback()
        
        if user.role == 'admin' and user.client_id == client_id:
            query = text("""
                SELECT m.*
                FROM modules m
                WHERE m.name IN ('dashboard', 'usuarios', 'modules')
                AND m.is_active = TRUE
                ORDER BY m.id
            """)
            modules = safe_execute_query(query).fetchall()
        else:
            query = text("""
                SELECT DISTINCT m.*
                FROM modules m
                INNER JOIN client_modules cm ON m.name = cm.module_name AND cm.client_id = :client_id
                LEFT JOIN user_modules um ON m.name = um.module_name AND um.user_id = :user_id
                WHERE cm.is_active = TRUE
                AND (um.is_active = TRUE OR um.id IS NULL)
                ORDER BY m.is_core DESC, m.id
            """)
            modules = safe_execute_query(query, {'user_id': user_id, 'client_id': client_id}).fetchall()
        
        modules_list = []
        for module in modules:
            route = getattr(module, 'route', '')
            if not route and hasattr(module, 'name'):
                route = f"/{getattr(module, 'name', '').replace('_', '-')}"
            
            modules_list.append({
                'id': getattr(module, 'id', 0),
                'name': getattr(module, 'name', ''),
                'display_name': getattr(module, 'display_name', ''),
                'description': getattr(module, 'description', ''),
                'icon': getattr(module, 'icon', 'fas fa-cube'),
                'route': route,
                'is_active': bool(getattr(module, 'is_active', True)),
                'is_core': bool(getattr(module, 'is_core', False)),
                'price_tier': getattr(module, 'price_tier', 'basic'),
                'category': getattr(module, 'category', 'general')
            })
        
        app.logger.info(f"✅ {len(modules_list)} módulos procesados")
        return modules_list
        
    except Exception as e:
        app.logger.error(f"❌ Error en get_user_modules_fixed: {str(e)}")
        import traceback
        traceback.print_exc()
        return get_core_modules_fallback()

def get_client_modules_fixed(client_id):
    """Obtener módulos del cliente - VERSIÓN CORREGIDA PARA POSTGRESQL"""
    try:
        app.logger.info(f"🔍 [POSTGRES-FIXED] Buscando módulos para cliente {client_id}")
        
        query = text("""
            SELECT 
                m.id,
                m.name,
                m.display_name,
                m.description,
                m.icon,
                m.category,
                m.is_core,
                m.price_tier,
                TRUE as is_active,
                :client_id as client_id,
                CASE 
                    WHEN cm.id IS NOT NULL OR cma.id IS NOT NULL THEN TRUE
                    ELSE FALSE
                END as is_assigned
            FROM modules m
            LEFT JOIN client_modules cm ON m.name = cm.module_name AND cm.client_id = :client_id AND cm.is_active = TRUE
            LEFT JOIN client_module_assignments cma ON m.id = cma.module_id AND cma.client_id = :client_id AND cma.is_active = TRUE
            WHERE (cm.id IS NOT NULL OR cma.id IS NOT NULL OR m.is_core = TRUE)
            ORDER BY m.is_core DESC, m.category, m.display_name
        """)
        
        result = safe_execute_query(query, {'client_id': client_id}).fetchall()
        
        modules = []
        for row in result:
            try:
                module_data = {
                    'id': row[0],
                    'name': row[1],
                    'display_name': row[2],
                    'description': row[3],
                    'icon': row[4],
                    'category': row[5],
                    'is_core': bool(row[6]),
                    'price_tier': row[7],
                    'is_active': bool(row[8]),
                    'client_id': row[9],
                    'is_assigned': bool(row[10])
                }
                modules.append(module_data)
            except Exception as row_error:
                app.logger.error(f"❌ Error procesando fila: {row_error}")
                continue
        
        app.logger.info(f"✅ {len(modules)} módulos procesados, {sum(1 for m in modules if m['is_assigned'])} asignados")
        return modules
        
    except Exception as e:
        app.logger.error(f"❌ Error en get_client_modules_fixed: {e}")
        return []

def create_client_module_assignment_fixed(client_id, module_id):
    """Crear asignación usando module_name - CORREGIDA PARA POSTGRESQL"""
    try:
        client_check = safe_execute_query(
            text("SELECT id FROM clients WHERE id = :client_id"),
            {'client_id': client_id}
        ).fetchone()
        
        if not client_check:
            app.logger.error(f"❌ Cliente {client_id} no encontrado")
            return False
        
        module_result = safe_execute_query(
            text("SELECT name, is_core FROM modules WHERE id = :module_id"),
            {'module_id': module_id}
        ).fetchone()
        
        if not module_result:
            app.logger.error(f"❌ Módulo con ID {module_id} no encontrado")
            return False
        
        module_name = module_result[0]
        is_core = module_result[1]
        
        existing = safe_execute_query(
            text("SELECT id, is_active FROM client_modules WHERE client_id = :client_id AND module_name = :module_name"),
            {'client_id': client_id, 'module_name': module_name}
        ).fetchone()
        
        if existing:
            if not existing[1]:
                safe_execute_query(
                    text("UPDATE client_modules SET is_active = TRUE WHERE id = :id"),
                    {'id': existing[0]}, True
                )
            return True
        
        safe_execute_query(
            text("INSERT INTO client_modules (client_id, module_name, is_active, granted_at) VALUES (:client_id, :module_name, TRUE, NOW())"),
            {'client_id': client_id, 'module_name': module_name}, True
        )
        
        app.logger.info(f"✅ Módulo {module_name} asignado al cliente {client_id}")
        return True
        
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"❌ Error asignando módulo: {str(e)}")
        return False

def delete_client_module_assignment_fixed(client_id, module_id):
    """Eliminar asignación usando module_name - CORREGIDA PARA POSTGRESQL"""
    try:
        module_result = safe_execute_query(
            text("SELECT name, is_core FROM modules WHERE id = :module_id"),
            {'module_id': module_id}
        ).fetchone()
        
        if not module_result:
            return False
        
        module_name = module_result[0]
        is_core = module_result[1]
        
        if is_core:
            result = safe_execute_query(
                text("UPDATE client_modules SET is_active = FALSE WHERE client_id = :client_id AND module_name = :module_name"),
                {'client_id': client_id, 'module_name': module_name}, True
            )
        else:
            result = safe_execute_query(
                text("DELETE FROM client_modules WHERE client_id = :client_id AND module_name = :module_name"),
                {'client_id': client_id, 'module_name': module_name}, True
            )
        
        return result.rowcount > 0
        
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"❌ Error desasignando módulo: {str(e)}")
        return False

def normalize_icon(icon_string):
    """Normalizar formato de iconos para FontAwesome"""
    if not icon_string:
        return 'fas fa-cube'
    
    icon = str(icon_string).strip()
    
    if icon.startswith(('fa-', 'fas ', 'fab ', 'far ', 'fal ', 'fad ')):
        return icon
    
    if not icon.startswith('fa-') and ' ' not in icon:
        return f'fas fa-{icon}'
    
    if 'fa-' in icon:
        parts = icon.split('fa-')
        if len(parts) > 1:
            icon_name = parts[1].split(' ')[0] if ' ' in parts[1] else parts[1]
            return f'fas fa-{icon_name}'
    
    return 'fas fa-cube'

def calcular_total_adeudado(loan, fecha_referencia=None):
    """Calcula el total a pagar usando interés simple sobre el capital pendiente"""
    from decimal import Decimal, ROUND_HALF_UP
    
    if fecha_referencia is None:
        fecha_referencia = date.today()
    
    capital = Decimal(str(loan.original_amount))
    
    if capital <= 0:
        return Decimal('0')
    
    fecha_base = getattr(loan, 'fecha_ultimo_pago', None) or loan.disbursement_date
    if not fecha_base:
        return capital
    
    meses = (fecha_referencia.year - fecha_base.year) * 12 + (fecha_referencia.month - fecha_base.month)
    if meses < 0:
        meses = 0
    
    tasa_mensual = Decimal(str(loan.interest_rate)) / Decimal('100')
    interes_ordinario = capital * tasa_mensual * meses
    total = capital + interes_ordinario
    
    return total.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

# =============================================================================
# CLASE GENERADOR CLAVE ACCESO (SEGURA)
# =============================================================================

class GeneradorClaveAcceso:
    """Generador de clave de acceso para SRI - VERSIÓN CORREGIDA Y SEGURA"""
    
    def _calcular_digito_verificador(self, clave_48):
        """Calcular dígito verificador usando módulo 11 - CORREGIDO"""
        try:
            if not clave_48 or len(clave_48) != 48:
                raise ValueError("Clave base debe tener 48 dígitos")
            if not re.match(r'^\d{48}$', clave_48):
                raise ValueError("Clave base debe contener solo dígitos")
            
            factores = [2, 3, 4, 5, 6, 7] * 8
            suma = 0
            
            for i in range(48):
                pos = 47 - i
                digito = int(clave_48[pos])
                factor = factores[i]
                suma += digito * factor
            
            modulo = 11
            residuo = suma % modulo
            digito = modulo - residuo
            
            if digito == 10:
                return 1
            elif digito == 11:
                return 0
            return digito
            
        except Exception as e:
            app.logger.error(f"Error calculando dígito verificador: {str(e)}")
            return 1

    def generar_clave_acceso(self, fecha_emision, tipo_comprobante, ruc_emisor, 
                           ambiente, establecimiento, punto_emision, secuencial,
                           codigo_numerico=None, tipo_emision='1'):
        """Generar clave de acceso con validaciones de seguridad"""
        try:
            if not re.match(r'^\d{2}/\d{2}/\d{4}$', fecha_emision):
                raise ValueError("Formato de fecha inválido")
            if tipo_comprobante not in ['01', '02', '03']:
                raise ValueError("Tipo de comprobante inválido")
            if not re.match(r'^\d{13}$', ruc_emisor):
                raise ValueError("RUC inválido")
            if ambiente not in ['1', '2']:
                raise ValueError("Ambiente inválido")
            if not re.match(r'^\d{3}$', establecimiento):
                raise ValueError("Establecimiento inválido")
            if not re.match(r'^\d{3}$', punto_emision):
                raise ValueError("Punto de emisión inválido")
            if not re.match(r'^\d{9}$', secuencial):
                raise ValueError("Secuencial inválido")
            
            if not codigo_numerico:
                codigo_numerico = str(secrets.randbelow(99999999)).zfill(8)
            if not re.match(r'^\d{8}$', codigo_numerico):
                raise ValueError("Código numérico inválido")
            if tipo_emision not in ['1', '2']:
                raise ValueError("Tipo de emisión inválido")
            
            fecha = datetime.strptime(fecha_emision, '%d/%m/%Y').strftime('%d%m%Y')
            
            clave_48 = (fecha + tipo_comprobante + ruc_emisor + ambiente + 
                       establecimiento + punto_emision + secuencial + 
                       codigo_numerico + tipo_emision)
            
            if len(clave_48) != 48:
                raise ValueError("Error en construcción de clave")
            
            digito = self._calcular_digito_verificador(clave_48)
            return clave_48 + str(digito)
            
        except Exception as e:
            app.logger.error(f"Error generando clave acceso: {str(e)}")
            raise

    def validar_clave_acceso(self, clave_acceso):
        """Valida una clave de acceso existente"""
        try:
            if not clave_acceso:
                return False, "Clave no proporcionada"
            
            clave = str(clave_acceso).strip()
            
            if not re.match(r'^\d{49}$', clave):
                return False, "Clave debe tener 49 dígitos"
            
            clave_48 = clave[:48]
            digito = int(clave[48])
            calculado = self._calcular_digito_verificador(clave_48)
            
            if digito == calculado:
                return True, "Clave válida"
            return False, f"Dígito verificador inválido"
            
        except Exception as e:
            app.logger.error(f"Error validando clave: {str(e)}")
            return False, f"Error de validación"

    def extraer_informacion_clave(self, clave_acceso):
        """Extrae información de una clave de acceso"""
        try:
            if not self.validar_clave_acceso(clave_acceso)[0]:
                return None
            
            return {
                'fecha': f"{clave_acceso[0:2]}/{clave_acceso[2:4]}/{clave_acceso[4:8]}",
                'tipo_comprobante': clave_acceso[8:10],
                'ruc': clave_acceso[10:23],
                'ambiente': clave_acceso[23:24],
                'establecimiento': clave_acceso[24:27],
                'punto_emision': clave_acceso[27:30],
                'secuencial': clave_acceso[30:39],
                'codigo_numerico': clave_acceso[39:47],
                'tipo_emision': clave_acceso[47:48],
                'digito_verificador': clave_acceso[48:49]
            }
        except Exception as e:
            app.logger.error(f"Error extrayendo información de clave: {str(e)}")
            return None

# =============================================================================
# CLASE SERVICIO SRI (SEGURA)
# =============================================================================

class ServicioSRIReal:
    """Servicio de comunicación con SRI - Versión segura"""
    
    def __init__(self, ambiente='produccion'):
        if ambiente not in ['pruebas', 'produccion', '1', '2']:
            ambiente = 'produccion'
        self.ambiente = 'pruebas' if ambiente in ['pruebas', '1'] else 'produccion'
        self.wsdl_autorizacion = 'https://cel.sri.gob.ec/comprobantes-electronicos-ws/AutorizacionComprobantesOffline?wsdl'
        self.wsdl_recepcion = 'https://cel.sri.gob.ec/comprobantes-electronicos-ws/RecepcionComprobantesOffline?wsdl'
        app.logger.info(f"ServicioSRIReal inicializado - Ambiente: {self.ambiente}")

    def autorizacion_comprobante(self, clave_acceso):
        """Consulta autorización de comprobante - Versión segura"""
        try:
            if not validate_clave_acceso(clave_acceso):
                return {
                    'success': False,
                    'estado': 'ERROR_VALIDACION',
                    'mensajes': ['Clave de acceso inválida'],
                    'comunicacion_real': False
                }
            
            if not ZEEP_AVAILABLE:
                return {
                    'success': False,
                    'estado': 'ERROR_DEPENDENCIA',
                    'mensajes': ['Zeep no disponible'],
                    'comunicacion_real': False
                }
            
            app.logger.info(f"Consultando autorización para: {clave_acceso[:8]}...")
            
            session = Session()
            session.timeout = 30
            transport = Transport(session=session)
            client = ZeepClient(wsdl=self.wsdl_autorizacion, transport=transport)
            respuesta = client.service.autorizacionComprobante(clave_acceso)
            
            estado = getattr(respuesta, 'estado', 'NO_RECIBIDO')
            numero_autorizacion = getattr(respuesta, 'numeroAutorizacion', None)
            fecha_autorizacion = getattr(respuesta, 'fechaAutorizacion', None)
            
            return {
                'success': estado == 'AUTORIZADO',
                'comunicacion_real': True,
                'estado': estado,
                'numero_autorizacion': numero_autorizacion,
                'fecha_autorizacion': fecha_autorizacion.isoformat() if fecha_autorizacion else None,
                'mensajes': [f'Respuesta SRI: {estado}'],
                'ambiente': self.ambiente
            }
                
        except Exception as e:
            app.logger.error(f"Error en autorización SRI: {str(e)}")
            return {
                'success': False,
                'estado': 'ERROR_COMUNICACION',
                'mensajes': ['Error de comunicación con SRI'],
                'comunicacion_real': False
            }

    def enviar_comprobante_sri_produccion(self, xml_content):
        """Envía comprobante a recepción SRI - Versión segura"""
        try:
            if not xml_content:
                return {
                    'success': False,
                    'estado': 'ERROR_VALIDACION',
                    'mensajes': ['XML no proporcionado'],
                    'comunicacion_real': False
                }
            
            if len(xml_content) > MAX_XML_SIZE:
                return {
                    'success': False,
                    'estado': 'ERROR_TAMANO',
                    'mensajes': ['XML excede el tamaño máximo permitido'],
                    'comunicacion_real': False
                }
            
            if not xml_content.strip().startswith('<?xml'):
                return {
                    'success': False,
                    'estado': 'ERROR_FORMATO',
                    'mensajes': ['El contenido no parece ser XML válido'],
                    'comunicacion_real': False
                }
            
            if not ZEEP_AVAILABLE:
                return {
                    'success': False,
                    'estado': 'ERROR_DEPENDENCIA',
                    'mensajes': ['Zeep no disponible'],
                    'comunicacion_real': False
                }
            
            app.logger.info("Enviando comprobante a recepción SRI...")
            
            session = Session()
            session.timeout = 30
            transport = Transport(session=session)
            client = ZeepClient(wsdl=self.wsdl_recepcion, transport=transport)
            xml_base64 = base64.b64encode(xml_content.encode('utf-8')).decode('utf-8')
            respuesta = client.service.validarComprobante(xml_base64)
            
            estado = getattr(respuesta, 'estado', 'ERROR')
            mensajes = getattr(respuesta, 'mensajes', ['Sin mensaje del SRI'])
            
            return {
                'success': estado == 'RECIBIDA',
                'comunicacion_real': True,
                'estado': estado,
                'mensajes': mensajes,
                'ambiente': self.ambiente
            }
                
        except Exception as e:
            app.logger.error(f"Error enviando a recepción SRI: {str(e)}")
            return {
                'success': False,
                'estado': 'ERROR_COMUNICACION',
                'mensajes': ['Error de comunicación con SRI'],
                'comunicacion_real': False
            }

class SRICompleto:
    """Clase completa para comunicación con SRI"""
    
    def __init__(self, ambiente='produccion'):
        self.ambiente = 'pruebas' if ambiente in ['pruebas', '1'] else 'produccion'
        self.sri_service = ServicioSRIReal(ambiente=self.ambiente)
        self.url_recepcion = 'https://cel.sri.gob.ec/comprobantes-electronicos-ws/RecepcionComprobantesOffline'
        self.url_autorizacion = 'https://cel.sri.gob.ec/comprobantes-electronicos-ws/AutorizacionComprobantesOffline'
        app.logger.info(f"SRICompleto inicializado - Ambiente: {self.ambiente}")

    def _consultar_autorizacion_con_reintentos(self, clave_acceso, max_intentos=3):
        """Consulta autorización con reintentos"""
        for intento in range(max_intentos):
            try:
                resultado = self.sri_service.autorizacion_comprobante(clave_acceso)
                if resultado.get('success', False) or intento == max_intentos - 1:
                    return resultado
                time.sleep(2)
            except Exception as e:
                app.logger.warning(f"Intento {intento+1} falló: {str(e)}")
                if intento == max_intentos - 1:
                    return {'success': False, 'estado': 'ERROR', 'error': str(e)}
        return {'success': False, 'estado': 'ERROR', 'error': 'Máximos reintentos alcanzados'}

    def verificar_y_corregir_xml(self, xml_path):
        """Verifica y corrige la estructura del XML"""
        try:
            from lxml import etree
            
            with open(xml_path, 'rb') as f:
                xml_content = f.read()
            
            parser = etree.XMLParser(remove_blank_text=False, strip_cdata=False)
            root = etree.fromstring(xml_content, parser=parser)
            
            # Buscar clave de acceso
            clave_elem = root.find('.//{*}claveAcceso')
            if clave_elem is None:
                return False, None, None
            
            clave_acceso = clave_elem.text
            
            # Verificar estructura mínima
            if root.find('.//{*}infoTributaria') is None:
                return False, None, clave_acceso
            
            return True, etree.tostring(root, encoding='utf-8', xml_declaration=True).decode('utf-8'), clave_acceso
            
        except Exception as e:
            app.logger.error(f"Error verificando XML: {str(e)}")
            return False, None, None

    def _enviar_recepcion(self, xml_path):
        """Envía comprobante a recepción"""
        try:
            with open(xml_path, 'r', encoding='utf-8') as f:
                xml_content = f.read()
            return self.sri_service.enviar_comprobante_sri_produccion(xml_content)
        except Exception as e:
            app.logger.error(f"Error enviando a recepción: {str(e)}")
            return {'success': False, 'estado': 'ERROR', 'error': str(e)}

# =============================================================================
# CLASE FIRMA XADES SRI (SEGURA)
# =============================================================================

class FirmaXadesSRI:
    """Clase para firma XAdES completa para SRI Ecuador - Versión segura"""
    
    def __init__(self, p12_path, p12_password):
        self.p12_path = p12_path
        self.p12_password = p12_password
        
        try:
            if not os.path.exists(p12_path):
                raise Exception(f"Archivo P12 no encontrado: {p12_path}")
            
            with open(p12_path, 'rb') as p12_file:
                p12_data = p12_file.read()
            
            if len(p12_data) > MAX_P12_SIZE:
                raise Exception("Archivo P12 excede el tamaño máximo permitido")
            
            private_key, certificate, additional_certs = pkcs12.load_key_and_certificates(
                p12_data, p12_password.encode() if p12_password else None
            )
            
            if not private_key or not certificate:
                raise Exception("No se pudo cargar la clave privada o el certificado")
            
            self.private_key = private_key
            self.certificate = certificate
            self.cert_der = certificate.public_bytes(serialization.Encoding.DER)
            
            app.logger.info(f"✅ Certificado cargado: {certificate.subject.rfc4514_string()}")
            
        except Exception as e:
            app.logger.error(f"❌ Error cargando certificado: {str(e)}")
            raise

    def firmar_xades_ecuador(self, xml_path, output_path=None):
        """Implementación COMPLETA para SRI Ecuador - XAdES con seguridad"""
        try:
            NS_DS = "http://www.w3.org/2000/09/xmldsig#"
            NS_XADES = "http://uri.etsi.org/01903/v1.3.2#"
            
            if not os.path.exists(xml_path):
                raise Exception(f"Archivo XML no encontrado: {xml_path}")
            
            with open(xml_path, 'rb') as f:
                xml_original = f.read()
            
            if len(xml_original) > MAX_XML_SIZE:
                raise Exception("XML excede el tamaño máximo permitido")
            
            parser = etree.XMLParser(remove_blank_text=False, strip_cdata=False)
            root = etree.fromstring(xml_original, parser=parser)
            
            root.set('id', 'comprobante')
            
            signature_id = f"Signature-{uuid.uuid4()}"
            signature = etree.Element(f"{{{NS_DS}}}Signature", Id=signature_id)
            
            signed_info = etree.SubElement(signature, f"{{{NS_DS}}}SignedInfo")
            etree.SubElement(signed_info, f"{{{NS_DS}}}CanonicalizationMethod", 
                           Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315")
            etree.SubElement(signed_info, f"{{{NS_DS}}}SignatureMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256")
            
            ref_id = f"{signature_id}-ref0"
            reference1 = etree.SubElement(signed_info, f"{{{NS_DS}}}Reference", URI="#comprobante", Id=ref_id)
            transforms1 = etree.SubElement(reference1, f"{{{NS_DS}}}Transforms")
            etree.SubElement(transforms1, f"{{{NS_DS}}}Transform", 
                           Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature")
            
            etree.SubElement(reference1, f"{{{NS_DS}}}DigestMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmlenc#sha256")
            
            temp_root = etree.fromstring(xml_original, parser=parser)
            temp_root.set('id', 'comprobante')
            for elem in temp_root.xpath("//ds:Signature", namespaces={'ds': NS_DS}):
                elem.getparent().remove(elem)
            
            comprobante_c14n = etree.tostring(temp_root, method="c14n", with_comments=False)
            digest_comprobante = base64.b64encode(hashlib.sha256(comprobante_c14n).digest()).decode()
            etree.SubElement(reference1, f"{{{NS_DS}}}DigestValue").text = digest_comprobante
            
            key_info_id = f"KeyInfo-{signature_id}"
            reference2 = etree.SubElement(signed_info, f"{{{NS_DS}}}Reference", URI=f"#{key_info_id}")
            etree.SubElement(reference2, f"{{{NS_DS}}}DigestMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmlenc#sha256")
            
            key_info_temp = etree.Element(f"{{{NS_DS}}}KeyInfo", Id=key_info_id)
            x509_data_temp = etree.SubElement(key_info_temp, f"{{{NS_DS}}}X509Data")
            etree.SubElement(x509_data_temp, f"{{{NS_DS}}}X509Certificate").text = \
                base64.b64encode(self.cert_der).decode()
            
            key_info_c14n = etree.tostring(key_info_temp, method="c14n", with_comments=False)
            digest_key_info = base64.b64encode(hashlib.sha256(key_info_c14n).digest()).decode()
            etree.SubElement(reference2, f"{{{NS_DS}}}DigestValue").text = digest_key_info
            
            signed_props_id = f"{signature_id}-signedprops"
            reference3 = etree.SubElement(signed_info, f"{{{NS_DS}}}Reference", 
                                        URI=f"#{signed_props_id}", 
                                        Type="http://uri.etsi.org/01903#SignedProperties")
            etree.SubElement(reference3, f"{{{NS_DS}}}DigestMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmlenc#sha256")
            
            signed_info_temp = etree.tostring(signed_info, method="c14n", with_comments=False)
            signature_value = self.private_key.sign(
                signed_info_temp,
                padding.PKCS1v15(),
                hashes.SHA256()
            )
            
            sig_value_id = f"{signature_id}-sigvalue"
            etree.SubElement(signature, f"{{{NS_DS}}}SignatureValue", Id=sig_value_id).text = \
                base64.b64encode(signature_value).decode()
            
            key_info = etree.SubElement(signature, f"{{{NS_DS}}}KeyInfo", Id=key_info_id)
            x509_data = etree.SubElement(key_info, f"{{{NS_DS}}}X509Data")
            etree.SubElement(x509_data, f"{{{NS_DS}}}X509Certificate").text = \
                base64.b64encode(self.cert_der).decode()
            
            object_elem = etree.SubElement(signature, f"{{{NS_DS}}}Object")
            qualifying_props = etree.SubElement(object_elem, f"{{{NS_XADES}}}QualifyingProperties")
            qualifying_props.set("Target", f"#{signature_id}")
            
            signed_props = etree.SubElement(qualifying_props, f"{{{NS_XADES}}}SignedProperties")
            signed_props.set("Id", signed_props_id)
            
            signed_sig_props = etree.SubElement(signed_props, f"{{{NS_XADES}}}SignedSignatureProperties")
            
            signing_time = etree.SubElement(signed_sig_props, f"{{{NS_XADES}}}SigningTime")
            now = datetime.now().astimezone()
            tz_offset = now.strftime("%z")
            tz_formatted = f"{tz_offset[:-2]}:{tz_offset[-2:]}"
            signing_time.text = now.strftime("%Y-%m-%dT%H:%M:%S") + tz_formatted
            
            signing_cert = etree.SubElement(signed_sig_props, f"{{{NS_XADES}}}SigningCertificate")
            cert_elem = etree.SubElement(signing_cert, f"{{{NS_XADES}}}Cert")
            
            cert_digest = etree.SubElement(cert_elem, f"{{{NS_XADES}}}CertDigest")
            etree.SubElement(cert_digest, f"{{{NS_DS}}}DigestMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmlenc#sha256")
            
            cert_digest_value = base64.b64encode(hashlib.sha256(self.cert_der).digest()).decode()
            etree.SubElement(cert_digest, f"{{{NS_DS}}}DigestValue").text = cert_digest_value
            
            issuer_serial = etree.SubElement(cert_elem, f"{{{NS_XADES}}}IssuerSerial")
            etree.SubElement(issuer_serial, f"{{{NS_DS}}}X509IssuerName").text = \
                self.certificate.issuer.rfc4514_string()
            etree.SubElement(issuer_serial, f"{{{NS_DS}}}X509SerialNumber").text = \
                str(self.certificate.serial_number)
            
            sig_policy_id = etree.SubElement(signed_sig_props, f"{{{NS_XADES}}}SignaturePolicyIdentifier")
            sig_policy = etree.SubElement(sig_policy_id, f"{{{NS_XADES}}}SignaturePolicyId")
            
            sig_policy_id_elem = etree.SubElement(sig_policy, f"{{{NS_XADES}}}SigPolicyId")
            identifier = etree.SubElement(sig_policy_id_elem, f"{{{NS_XADES}}}Identifier")
            identifier.text = "https://www.sri.gob.ec/o/sri-portlet-biblioteca-archivos/download?ruta=normativa%2Fdescarga%2FResolucion%202019000025.pdf"
            
            sig_policy_hash = etree.SubElement(sig_policy, f"{{{NS_XADES}}}SigPolicyHash")
            digest_method = etree.SubElement(sig_policy_hash, f"{{{NS_DS}}}DigestMethod")
            digest_method.set("Algorithm", "http://www.w3.org/2001/04/xmlenc#sha256")
            
            policy_content = "https://www.sri.gob.ec/o/sri-portlet-biblioteca-archivos/download?ruta=normativa%2Fdescarga%2FResolucion%202019000025.pdf"
            policy_hash = hashlib.sha256(policy_content.encode()).digest()
            policy_hash_b64 = base64.b64encode(policy_hash).decode()
            
            digest_value = etree.SubElement(sig_policy_hash, f"{{{NS_DS}}}DigestValue")
            digest_value.text = policy_hash_b64
            
            sig_policy_qualifiers = etree.SubElement(sig_policy, f"{{{NS_XADES}}}SigPolicyQualifiers")
            sig_policy_qualifier = etree.SubElement(sig_policy_qualifiers, f"{{{NS_XADES}}}SigPolicyQualifier")
            sp_uri = etree.SubElement(sig_policy_qualifier, f"{{{NS_XADES}}}SPURI")
            sp_uri.text = "https://www.sri.gob.ec/o/sri-portlet-biblioteca-archivos/download?ruta=normativa%2Fdescarga%2FResolucion%202019000025.pdf"
            
            signed_data_props = etree.SubElement(signed_props, f"{{{NS_XADES}}}SignedDataObjectProperties")
            data_obj_format = etree.SubElement(signed_data_props, f"{{{NS_XADES}}}DataObjectFormat")
            data_obj_format.set("ObjectReference", f"#{ref_id}")
            etree.SubElement(data_obj_format, f"{{{NS_XADES}}}MimeType").text = "text/xml"
            etree.SubElement(data_obj_format, f"{{{NS_XADES}}}Encoding").text = "UTF-8"
            
            signed_props_c14n = etree.tostring(signed_props, method="c14n", with_comments=False)
            digest_signed_props = base64.b64encode(hashlib.sha256(signed_props_c14n).digest()).decode()
            
            reference3_digest = reference3.find(f"{{{NS_DS}}}DigestValue")
            if reference3_digest is not None:
                reference3_digest.text = digest_signed_props
            else:
                etree.SubElement(reference3, f"{{{NS_DS}}}DigestValue").text = digest_signed_props
            
            signed_info_final = etree.tostring(signed_info, method="c14n", with_comments=False)
            signature_value_final = self.private_key.sign(
                signed_info_final,
                padding.PKCS1v15(),
                hashes.SHA256()
            )
            
            sig_value_elem = signature.find(f"{{{NS_DS}}}SignatureValue")
            if sig_value_elem is not None:
                sig_value_elem.text = base64.b64encode(signature_value_final).decode()
            
            root.append(signature)
            
            xml_final = etree.tostring(
                root, 
                encoding='UTF-8',
                xml_declaration=True,
                pretty_print=False
            ).decode('utf-8')
            
            xml_final = xml_final.replace("<?xml version='1.0' encoding='UTF-8'?>", 
                                        '<?xml version="1.0" encoding="UTF-8"?>')
            
            if output_path:
                directory = os.path.dirname(output_path)
                if directory and not os.path.exists(directory):
                    os.makedirs(directory, exist_ok=True)
                
                with open(output_path, 'w', encoding='utf-8') as f:
                    f.write(xml_final)
                app.logger.info(f"✅ XML firmado guardado: {output_path}")
            
            return xml_final
            
        except Exception as e:
            app.logger.error(f"Error en firma XAdES Ecuador: {str(e)}")
            raise

# =============================================================================
# MODELOS ADICIONALES (RECETAS, INVENTARIO, ETC.)
# =============================================================================

class Recipe(db.Model):
    __tablename__ = 'recipes'
    __table_args__ = {'extend_existing': True}
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    cost_price = db.Column(db.Float, default=0.0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    chef = db.Column(db.String(100))
    prep_time = db.Column(db.Integer)
    
    product = db.relationship('Product', foreign_keys=[product_id])
    client = db.relationship('Client', backref='recipes')
    ingredients = db.relationship('RecipeIngredient', backref='recipe', cascade='all, delete-orphan', lazy='dynamic')

class RecipeIngredient(db.Model):
    __tablename__ = 'recipe_ingredients'
    __table_args__ = {'extend_existing': True}
    
    id = db.Column(db.Integer, primary_key=True)
    recipe_id = db.Column(db.Integer, db.ForeignKey('recipes.id'), nullable=False)
    ingredient_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    quantity = db.Column(db.Numeric(12,3), nullable=False)
    unit_id = db.Column(db.Integer, db.ForeignKey('units_of_measure.id'))
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    ingredient = db.relationship('Product', foreign_keys=[ingredient_id])
    unit = db.relationship('UnitOfMeasure')

class InventoryTransaction(db.Model):
    __tablename__ = 'inventory_transactions'
    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'))
    transaction_type = db.Column(db.String(20))
    quantity = db.Column(db.Numeric(12,3))
    unit_id = db.Column(db.Integer, db.ForeignKey('units_of_measure.id'))
    quantity_original = db.Column(db.Numeric(12,3))
    reference_id = db.Column(db.Integer)
    reference_type = db.Column(db.String(20))
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))

class UnitOfMeasure(db.Model):
    __tablename__ = 'units_of_measure'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), nullable=False)
    symbol = db.Column(db.String(10), nullable=False)
    description = db.Column(db.Text)
    base_unit_id = db.Column(db.Integer, db.ForeignKey('units_of_measure.id'))
    conversion_factor = db.Column(db.Numeric(18,9), nullable=False, default=1)
    is_base = db.Column(db.Boolean, nullable=False, default=False)
    category = db.Column(db.String(30), nullable=False)
    decimal_places = db.Column(db.Integer, default=2)
    is_active = db.Column(db.Boolean, default=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    base_unit = db.relationship('UnitOfMeasure', remote_side=[id])
    
    def convert_to_base(self, quantity):
        return quantity * self.conversion_factor
    
    def convert_from_base(self, quantity_base):
        return quantity_base / self.conversion_factor
    
    @staticmethod
    def convert(quantity, from_unit, to_unit):
        if from_unit.category != to_unit.category:
            raise ValueError(f"No se puede convertir entre {from_unit.category} y {to_unit.category}")
        base_qty = quantity * from_unit.conversion_factor
        return base_qty / to_unit.conversion_factor

class PurchaseOrderItem(db.Model):
    __tablename__ = 'purchase_order_items'
    id = db.Column(db.Integer, primary_key=True)
    purchase_order_id = db.Column(db.Integer, db.ForeignKey('purchase_orders.id'))
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'))
    quantity = db.Column(db.Numeric(12,3), nullable=False)
    unit_id = db.Column(db.Integer, db.ForeignKey('units_of_measure.id'))
    price = db.Column(db.Numeric(10,2))

class Cliente(db.Model):
    __tablename__ = 'clientes'
    __table_args__ = {'extend_existing': True}
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    nombre = db.Column(db.String(100), nullable=False)
    identificacion = db.Column(db.String(50), unique=True, nullable=False)
    telefono = db.Column(db.String(20))
    email = db.Column(db.String(100))
    direccion = db.Column(db.Text)
    informacion_adicional = db.Column(db.Text)
    estado = db.Column(db.String(20), default='Activo')
    fecha_registro = db.Column(db.DateTime, default=datetime.utcnow)
    fecha_actualizacion = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    prestamos = db.relationship('Prestamo', backref='cliente_rel', lazy=True)
    movimientos = db.relationship('Movimiento', backref='cliente_mov', lazy=True)

class Prestamo(db.Model):
    __tablename__ = 'prestamos'
    __table_args__ = {'extend_existing': True}
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    loan_number = db.Column(db.String(50), unique=True, nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('clientes.id'), nullable=False)
    original_amount = db.Column(db.Numeric(10, 2), nullable=False)
    outstanding_balance = db.Column(db.Numeric(10, 2), nullable=False)
    interest_rate = db.Column(db.Numeric(5, 2), nullable=False)
    term_months = db.Column(db.Integer, nullable=False)
    monthly_payment = db.Column(db.Numeric(10, 2), nullable=False)
    unidad_tiempo = db.Column(db.String(20), default='mensual')
    disbursement_date = db.Column(db.Date, nullable=False)
    next_due_date = db.Column(db.Date)
    tasa_mora = db.Column(db.Numeric(5, 4), default=0.001)
    frecuencia_mora = db.Column(db.String(20), default='diario')
    cargos_adicionales = db.Column(db.Numeric(10, 2), default=0)
    garantia = db.Column(db.Text)
    descripcion = db.Column(db.Text)
    status = db.Column(db.String(20), default='active')
    cuotas_pagadas = db.Column(db.Integer, default=0)
    dias_mora = db.Column(db.Integer, default=0)
    interes_mora_acumulado = db.Column(db.Numeric(10, 2), default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class Movimiento(db.Model):
    __tablename__ = 'movimientos'
    __table_args__ = {'extend_existing': True}
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('clientes.id'), nullable=False)
    tipo = db.Column(db.String(50), nullable=False)
    concepto = db.Column(db.String(200), nullable=False)
    monto = db.Column(db.Numeric(10, 2), nullable=False)
    saldo = db.Column(db.Numeric(10, 2), nullable=False)
    fecha = db.Column(db.Date, nullable=False)
    estado = db.Column(db.String(20), default='completed')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class InventoryHistory(db.Model):
    __tablename__ = 'inventory_history'
    __table_args__ = {'extend_existing': True}
    
    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    movement_type = db.Column(db.String(50), nullable=False)
    quantity = db.Column(db.Float, nullable=False)
    previous_quantity = db.Column(db.Float, nullable=False)
    new_quantity = db.Column(db.Float, nullable=False)
    reason = db.Column(db.String(255))
    order_id = db.Column(db.Integer, db.ForeignKey('orders.id'))
    recipe_id = db.Column(db.Integer, db.ForeignKey('recipes.id'))
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    product = db.relationship('Product', foreign_keys=[product_id])

# =============================================================================
# FUNCIONES DE INVENTARIO
# =============================================================================

def convert_units(quantity, from_unit_id, to_unit_id):
    """Convierte cantidad de from_unit a to_unit usando la tabla units_of_measure."""
    from_unit = UnitOfMeasure.query.get(from_unit_id)
    to_unit = UnitOfMeasure.query.get(to_unit_id)
    if not from_unit or not to_unit:
        raise ValueError("Unidad no encontrada")
    if from_unit.category != to_unit.category:
        raise ValueError("No se pueden convertir entre categorías diferentes")
    base_qty = quantity * from_unit.conversion_factor
    return base_qty / to_unit.conversion_factor

def deduct_inventory_for_order(order_id):
    """Descontar inventario para una orden usando conversión de unidades."""
    app.logger.info(f"🔧 [INVENTORY] Iniciando descuento para orden {order_id}")
    try:
        order = Order.query.get(order_id)
        if not order:
            app.logger.error(f"❌ [INVENTORY] Orden {order_id} no encontrada")
            return

        for item in order.items:
            product = item.product
            app.logger.info(f"📦 [INVENTORY] Procesando producto: {product.name} (ID: {product.id}), is_raw_material={product.is_raw_material}")

            if product.is_raw_material:
                base_qty = item.quantity
                result = safe_execute_query(
                    text("UPDATE products SET stock = stock - :base_qty WHERE id = :product_id"),
                    {'base_qty': base_qty, 'product_id': product.id}, True
                )
            else:
                recipe = Recipe.query.filter_by(product_id=product.id).first()
                if not recipe:
                    app.logger.warning(f"⚠️ No se encontró receta para producto {product.id}")
                    continue
                
                for ing in recipe.ingredients:
                    ingredient = ing.ingredient
                    if not ingredient:
                        continue
                    needed = ing.quantity * item.quantity
                    try:
                        from_unit = UnitOfMeasure.query.get(ing.unit_id)
                        to_unit = UnitOfMeasure.query.get(ingredient.unit_id)
                        if not from_unit or not to_unit:
                            continue
                        
                        base_needed = convert_units(needed, ing.unit_id, ingredient.unit_id)
                        safe_execute_query(
                            text("UPDATE products SET stock = stock - :base_needed WHERE id = :product_id"),
                            {'base_needed': base_needed, 'product_id': ingredient.id}, True
                        )
                        
                        trans = InventoryTransaction(
                            product_id=ingredient.id,
                            transaction_type='sale',
                            quantity=-base_needed,
                            unit_id=ingredient.unit_id,
                            quantity_original=needed,
                            reference_id=order.id,
                            reference_type='sale',
                            notes=f'Venta orden {order.id}',
                            created_by=order.created_by
                        )
                        db.session.add(trans)
                    except Exception as e:
                        app.logger.error(f"Error en conversión para {ingredient.name}: {str(e)}")
                        continue
        
        db.session.commit()
        app.logger.info(f"✅ [INVENTORY] Descuento completado para orden {order_id}")
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"❌ [INVENTORY] Error fatal: {str(e)}")
        raise

def return_inventory_for_order(order_id):
    """Devolver productos al inventario (para cancelaciones)"""
    try:
        order = Order.query.get(order_id)
        if not order:
            return

        for item in order.items:
            product = item.product
            if product.is_raw_material:
                product.stock += item.quantity
            else:
                recipe = Recipe.query.filter_by(product_id=product.id).first()
                if not recipe:
                    continue
                for ing in recipe.ingredients:
                    ingredient = ing.ingredient
                    needed = ing.quantity * item.quantity
                    base_needed = convert_units(needed, ing.unit_id, ingredient.unit_id)
                    ingredient.stock += base_needed
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        raise e

# =============================================================================
# FUNCIONES DE REPARACIÓN Y MANTENIMIENTO
# =============================================================================

def crear_tablas_compras_automatico():
    """Crear tablas de compras automáticamente al iniciar la aplicación"""
    try:
        app.logger.info("🔧 Verificando y creando tablas de compras...")
        
        # Tabla de proveedores
        crear_proveedores = """
        CREATE TABLE IF NOT EXISTS proveedores (
            id SERIAL PRIMARY KEY,
            nombre VARCHAR(255) NOT NULL,
            rif VARCHAR(20),
            contacto VARCHAR(255),
            telefono VARCHAR(50),
            email VARCHAR(255),
            direccion TEXT,
            productos TEXT,
            condiciones VARCHAR(50) DEFAULT 'contado',
            estado VARCHAR(20) DEFAULT 'activo',
            client_id INTEGER,
            created_at TIMESTAMP DEFAULT NOW(),
            updated_at TIMESTAMP DEFAULT NOW()
        )
        """
        safe_execute_query(text(crear_proveedores), commit=True)
        app.logger.info("✅ Tabla proveedores verificada/creada")
        
        # Tabla de órdenes de compra
        crear_ordenes = """
        CREATE TABLE IF NOT EXISTS ordenes_compra (
            id SERIAL PRIMARY KEY,
            numero_orden VARCHAR(50) UNIQUE NOT NULL,
            proveedor_id INTEGER,
            fecha_creacion TIMESTAMP DEFAULT NOW(),
            fecha_entrega TIMESTAMP,
            fecha_recepcion TIMESTAMP,
            total DECIMAL(18,2) DEFAULT 0,
            estado VARCHAR(20) DEFAULT 'pendiente',
            observaciones TEXT,
            client_id INTEGER,
            created_by INTEGER,
            created_at TIMESTAMP DEFAULT NOW(),
            updated_at TIMESTAMP DEFAULT NOW()
        )
        """
        safe_execute_query(text(crear_ordenes), commit=True)
        app.logger.info("✅ Tabla ordenes_compra verificada/creada")
        
        # Tabla de detalles de órdenes
        crear_detalles = """
        CREATE TABLE IF NOT EXISTS orden_compra_detalles (
            id SERIAL PRIMARY KEY,
            orden_id INTEGER,
            producto_id INTEGER,
            cantidad DECIMAL(18,3) DEFAULT 1,
            precio_unitario DECIMAL(18,2) DEFAULT 0,
            subtotal DECIMAL(18,2) DEFAULT 0,
            unit_id INTEGER,
            created_at TIMESTAMP DEFAULT NOW()
        )
        """
        safe_execute_query(text(crear_detalles), commit=True)
        app.logger.info("✅ Tabla orden_compra_detalles verificada/creada")
        
        app.logger.info("✅ Todas las tablas de compras verificadas/creadas exitosamente")
        
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"❌ Error creando tablas de compras: {str(e)}")

def validate_and_repair_database():
    """Validar y reparar la base de datos al iniciar"""
    try:
        app.logger.info("🔧 Validando estructura de la base de datos...")
        
        # Verificar tablas existentes
        inspector = inspect(db.engine)
        tables = inspector.get_table_names()
        
        if 'users' not in tables:
            app.logger.warning("⚠️ Tabla users no existe, creando...")
            db.create_all()
        
        # Verificar columnas críticas en users
        if 'users' in tables:
            columns = [col['name'] for col in inspector.get_columns('users')]
            if 'client_id' not in columns:
                safe_execute_query(text("ALTER TABLE users ADD COLUMN client_id INTEGER"), commit=True)
                app.logger.info("✅ Columna client_id agregada a users")
        
        app.logger.info("✅ Base de datos validada")
        return True
        
    except Exception as e:
        app.logger.error(f"❌ Error validando base de datos: {str(e)}")
        return False

# =============================================================================
# BEFORE REQUEST - SEGURO
# =============================================================================

@app.before_request
def before_request():
    """Configuración antes de cada request - VERSIÓN MEJORADA CON REDIRECCIÓN"""
    g.user = None
    g.tenant = None
    g.modules = []
    
    if 'user_id' in session:
        try:
            g.user = db.session.get(User, session['user_id'])
            
            if g.user:
                app.logger.debug(f"👤 Usuario en sesión: {g.user.username}, rol: {g.user.role}")
                
                if g.user.role == 'superadmin':
                    g.tenant = None
                    g.modules = []
                else:
                    if 'client_id' in session:
                        g.tenant = db.session.get(Client, session['client_id'])
                        if g.tenant:
                            try:
                                g.modules = get_user_modules_fixed(session['user_id'], session['client_id'])
                                if g.modules:
                                    app.logger.debug(f"✅ Módulos cargados: {len(g.modules)} módulos")
                            except Exception as e:
                                app.logger.error(f"⚠️ Error cargando módulos: {e}")
                                g.modules = []
        except Exception as e:
            app.logger.error(f"❌ Error en before_request: {e}")
            session.clear()

# =============================================================================
# RUTAS DE AUTHENTICACIÓN (SEGURAS)
# =============================================================================

@app.route('/api/auth/login', methods=['POST'])
@validate_json
def auth_login(data):
    try:
        email = sanitize_sql_string(data.get('email', '').strip().lower())
        password = data.get('password', '')
        
        if not email or not validate_email(email):
            return format_error_response('Email inválido', 400)
        if not password or len(password) < 6:
            return format_error_response('Contraseña inválida', 400)
        
        user = User.query.filter_by(email=email).first()
        
        if not user or not check_password_hash(user.password_hash, password):
            app.logger.warning(f"Intento de login fallido: {email}")
            return format_error_response('Credenciales inválidas', 401)
        
        if not user.is_active:
            return format_error_response('Usuario inactivo', 403)
        if user.is_blocked:
            return format_error_response('Usuario bloqueado', 403)
        
        login_user(user, remember=data.get('remember', False))
        user.last_login = datetime.utcnow()
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Login exitoso',
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'role': user.role,
                'client_id': user.client_id
            }
        })
    except Exception as e:
        app.logger.error(f"Error en login: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/auth/logout', methods=['POST'])
@login_required
def auth_logout():
    try:
        logout_user()
        session.clear()
        return jsonify({'success': True, 'message': 'Sesión cerrada'})
    except Exception as e:
        app.logger.error(f"Error en logout: {str(e)}")
        return format_error_response('Error al cerrar sesión', 500)

@app.route('/api/auth/check', methods=['GET'])
@login_required
def check_auth_status():
    try:
        return jsonify({
            'success': True,
            'authenticated': True,
            'user': {
                'id': current_user.id,
                'username': current_user.username,
                'email': current_user.email,
                'role': current_user.role,
                'client_id': getattr(current_user, 'client_id', None)
            }
        })
    except Exception as e:
        return format_error_response('Error interno', 500)

# =============================================================================
# RUTAS PRINCIPALES
# =============================================================================

@app.route('/')
@app.route('/index')
def index():
    try:
        if current_user.is_authenticated:
            app.logger.info(f"🔀 Usuario autenticado: {current_user.username}")
            return redirect(url_for('dashboard.dashboard'))
        return render_template('index.html')
    except Exception as e:
        app.logger.error(f"❌ Error en index: {str(e)}")
        return render_template('index.html')

@app.route('/login')
def redirect_to_auth_login():
    return redirect(url_for('auth.login'))

@app.route('/no-access')
def no_access():
    return render_template('no_access.html')

@app.route('/health')
def health_check():
    try:
        result = safe_execute_query(text("SELECT 1"))
        return jsonify({
            'status': 'healthy',
            'database': 'connected',
            'timestamp': datetime.utcnow().isoformat()
        })
    except Exception as e:
        app.logger.error(f"Health check falló: {str(e)}")
        return jsonify({
            'status': 'unhealthy',
            'database': 'disconnected',
            'error': str(e)
        }), 500

# =============================================================================
# RUTAS DE USUARIO (SEGURAS)
# =============================================================================

@app.route('/api/user/profile', methods=['GET'])
@login_required
def get_user_profile():
    try:
        return jsonify({
            'success': True,
            'user': {
                'id': current_user.id,
                'username': current_user.username,
                'email': current_user.email,
                'full_name': getattr(current_user, 'full_name', ''),
                'role': current_user.role,
                'client_id': getattr(current_user, 'client_id', None),
                'department': getattr(current_user, 'department', ''),
                'is_active': current_user.is_active,
                'created_at': current_user.created_at.isoformat() if current_user.created_at else None
            }
        })
    except Exception as e:
        app.logger.error(f"Error en perfil: {str(e)}")
        return format_error_response('Error al obtener perfil', 500)

@app.route('/api/user/client-id', methods=['GET'])
@login_required
def get_client_id():
    try:
        return jsonify({
            'success': True,
            'client_id': getattr(current_user, 'client_id', None),
            'user_id': current_user.id,
            'username': current_user.username
        })
    except Exception as e:
        app.logger.error(f"Error obteniendo client_id: {str(e)}")
        return format_error_response('Error interno', 500)

@app.route('/api/user/check-admin-permissions', methods=['GET'])
@login_required
def check_admin_permissions():
    try:
        user_id = current_user.id
        query = text("SELECT department FROM users WHERE id = :user_id")
        result = safe_execute_query(query, {'user_id': user_id}).fetchone()
        
        if not result:
            return jsonify({'is_admin': False, 'reason': 'Usuario no encontrado'})
        
        department = result[0] if result else None
        is_admin = department == 'admin'
        
        return jsonify({
            'is_admin': is_admin,
            'department': department,
            'user_id': user_id
        })
    except Exception as e:
        app.logger.error(f"Error verificando permisos admin: {str(e)}")
        return jsonify({'is_admin': False, 'error': str(e)}), 500

# =============================================================================
# RUTAS SUPERADMIN (SEGURAS)
# =============================================================================

@app.route('/api/superadmin/users', methods=['GET'])
@superadmin_required
def superadmin_users():
    try:
        status_filter = sanitize_sql_string(request.args.get('status', ''))
        role_filter = sanitize_sql_string(request.args.get('role', ''))
        
        query = User.query
        
        if status_filter == 'active':
            query = query.filter(User.is_active == True, User.is_blocked == False)
        elif status_filter == 'inactive':
            query = query.filter(User.is_active == False)
        elif status_filter == 'blocked':
            query = query.filter(User.is_blocked == True)
        
        if role_filter and role_filter in ['superadmin', 'admin', 'user']:
            query = query.filter(User.role == role_filter)
        
        users = query.order_by(User.created_at.desc()).all()
        
        users_data = []
        for user in users:
            client_name = 'N/A'
            if user.client_id:
                client = db.session.get(Client, user.client_id)
                if client:
                    client_name = sanitize_sql_string(client.business_name)
            
            users_data.append({
                'id': user.id,
                'username': user.username or '',
                'email': user.email or '',
                'full_name': user.full_name or '',
                'role': user.role or 'user',
                'client_id': user.client_id,
                'client_name': client_name,
                'is_active': bool(user.is_active),
                'is_blocked': bool(user.is_blocked),
                'phone': user.phone or '',
                'department': user.department or '',
                'last_login': user.last_login.isoformat() if user.last_login else None,
                'created_at': user.created_at.isoformat() if user.created_at else None,
                'updated_at': user.updated_at.isoformat() if user.updated_at else None
            })
        
        return jsonify({'success': True, 'users': users_data, 'total': len(users_data)})
    except Exception as e:
        app.logger.error(f"Error en superadmin_users: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/superadmin/users', methods=['POST'])
@superadmin_required
@validate_json
def superadmin_create_user(data):
    try:
        required = ['full_name', 'email', 'role']
        for field in required:
            if not data.get(field):
                return format_error_response(f'Campo requerido: {field}', 400)
        
        email = data.get('email', '').strip().lower()
        if not validate_email(email):
            return format_error_response('Email inválido', 400)
        
        role = data.get('role', '').strip()
        if role not in ['superadmin', 'admin', 'user']:
            return format_error_response('Rol inválido', 400)
        
        client_id = data.get('client_id')
        if client_id:
            try:
                client_id = int(client_id)
                client = db.session.get(Client, client_id)
                if not client:
                    return format_error_response('Cliente no existe', 400)
            except (ValueError, TypeError):
                return format_error_response('Client ID inválido', 400)
        else:
            client_id = None
        
        if User.query.filter_by(email=email).first():
            return format_error_response('Email ya registrado', 400)
        
        password = data.get('password')
        if password:
            if len(password) < 8:
                return format_error_response('Contraseña debe tener al menos 8 caracteres', 400)
            password_hash = generate_password_hash(password)
        else:
            alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*'
            password = ''.join(secrets.choice(alphabet) for _ in range(16))
            password_hash = generate_password_hash(password)
        
        new_user = User(
            username=data.get('username', email.split('@')[0]),
            email=email,
            password_hash=password_hash,
            full_name=sanitize_sql_string(data['full_name']),
            phone=sanitize_sql_string(data.get('phone', '')),
            role=role,
            is_active=bool(data.get('is_active', True)),
            is_blocked=bool(data.get('is_blocked', False)),
            client_id=client_id,
            department=sanitize_sql_string(data.get('department', '')),
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        
        db.session.add(new_user)
        db.session.commit()
        
        app.logger.info(f"Usuario creado: {email} (ID: {new_user.id})")
        
        return jsonify({
            'success': True,
            'message': 'Usuario creado correctamente',
            'user_id': new_user.id,
            'temp_password': password if not data.get('password') else None
        }), 201
    except IntegrityError:
        db.session.rollback()
        return format_error_response('Error de integridad en la base de datos', 500)
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Error creando usuario: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/superadmin/users/<int:user_id>', methods=['DELETE'])
@superadmin_required
def superadmin_delete_user(user_id):
    try:
        if user_id == current_user.id:
            return format_error_response('No puedes eliminar tu propia cuenta', 400)
        
        user = db.session.get(User, user_id)
        if not user:
            return format_error_response('Usuario no encontrado', 404)
        
        tables = ['user_modules', 'orders', 'transactions', 'facturas']
        for table in tables:
            try:
                safe_execute_query(text(f"DELETE FROM {table} WHERE created_by = :user_id"), 
                                  {'user_id': user_id}, True)
            except Exception as e:
                app.logger.warning(f"Error eliminando dependencias en {table}: {str(e)}")
        
        db.session.delete(user)
        db.session.commit()
        
        app.logger.info(f"Usuario eliminado: {user.email}")
        return jsonify({'success': True, 'message': 'Usuario eliminado correctamente'})
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Error eliminando usuario {user_id}: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/superadmin/clients', methods=['GET'])
@superadmin_required
def superadmin_clients():
    try:
        clients = Client.query.all()
        
        clients_data = []
        for client in clients:
            active_users_count = User.query.filter_by(
                client_id=client.id, is_active=True
            ).count()
            
            clients_data.append({
                'id': client.id,
                'business_name': client.business_name,
                'owner_names': client.owner_names,
                'owner_email': client.owner_email,
                'owner_phone': client.owner_phone,
                'business_type_id': client.business_type_id,
                'subscription_plan': client.subscription_plan,
                'subscription_status': client.subscription_status,
                'subscription_end': client.subscription_end.isoformat() if client.subscription_end else None,
                'max_users': client.max_users,
                'is_active': client.is_active,
                'active_users_count': active_users_count,
                'created_at': client.created_at.isoformat() if client.created_at else None
            })
        
        return jsonify({'success': True, 'clients': clients_data})
    except Exception as e:
        app.logger.error(f"Error en superadmin_clients: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/superadmin/clients/<int:client_id>/modules', methods=['GET'])
@superadmin_required
def superadmin_client_modules(client_id):
    try:
        client = db.session.get(Client, client_id)
        if not client:
            return jsonify({'success': False, 'message': 'Cliente no encontrado', 'modules': []}), 404
        
        client_modules = get_client_modules_fixed(client_id)
        
        return jsonify({
            'success': True,
            'modules': client_modules,
            'client': {
                'id': client.id,
                'business_name': client.business_name,
                'subscription_plan': client.subscription_plan
            }
        })
    except Exception as e:
        app.logger.error(f"Error en superadmin_client_modules: {str(e)}")
        return jsonify({'success': False, 'message': str(e), 'modules': []}), 500

# =============================================================================
# RUTAS DE CLIENTE ADMIN (SEGURAS)
# =============================================================================

@app.route('/api/client-admin/users', methods=['GET'])
@client_admin_required
def client_admin_users():
    try:
        client_id = current_user.client_id
        status_filter = sanitize_sql_string(request.args.get('status', ''))
        search_term = sanitize_sql_string(request.args.get('search', ''))
        
        query = User.query.filter_by(client_id=client_id).filter(User.id != current_user.id)
        
        if status_filter == 'active':
            query = query.filter(User.is_active == True, User.is_blocked == False)
        elif status_filter == 'inactive':
            query = query.filter(User.is_active == False)
        elif status_filter == 'blocked':
            query = query.filter(User.is_blocked == True)
        
        if search_term:
            query = query.filter(
                (User.full_name.ilike(f'%{search_term}%')) |
                (User.email.ilike(f'%{search_term}%'))
            )
        
        users = query.order_by(User.created_at.desc()).all()
        
        users_data = []
        for user in users:
            users_data.append({
                'id': user.id,
                'username': user.username or '',
                'email': user.email or '',
                'full_name': user.full_name or 'Sin nombre',
                'role': user.role or 'user',
                'is_active': bool(user.is_active),
                'is_blocked': bool(user.is_blocked),
                'phone': user.phone or '',
                'department': user.department or '',
                'last_login': user.last_login.isoformat() if user.last_login else None,
                'created_at': user.created_at.isoformat() if user.created_at else None,
                'updated_at': user.updated_at.isoformat() if user.updated_at else None
            })
        
        return jsonify({'success': True, 'users': users_data, 'total': len(users_data)})
    except Exception as e:
        app.logger.error(f"Error en client_admin_users: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/client-admin/users', methods=['POST'])
@client_admin_required
@validate_json
def client_admin_create_user(data):
    try:
        client_id = current_user.client_id
        
        required = ['full_name', 'email', 'password']
        for field in required:
            if not data.get(field):
                return format_error_response(f'Campo requerido: {field}', 400)
        
        email = data.get('email', '').strip().lower()
        if not validate_email(email):
            return format_error_response('Email inválido', 400)
        
        if len(data.get('password', '')) < 8:
            return format_error_response('Contraseña debe tener al menos 8 caracteres', 400)
        
        if User.query.filter_by(email=email).first():
            return format_error_response('Email ya registrado', 400)
        
        new_user = User(
            username=email,
            email=email,
            password_hash=generate_password_hash(data['password']),
            full_name=sanitize_sql_string(data['full_name']),
            phone=sanitize_sql_string(data.get('phone', '')),
            role=data.get('role', 'user'),
            is_active=True,
            is_blocked=False,
            client_id=client_id,
            department=sanitize_sql_string(data.get('department', '')),
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        
        db.session.add(new_user)
        db.session.commit()
        
        app.logger.info(f"Usuario creado por admin {current_user.id}: {email}")
        
        return jsonify({
            'success': True,
            'message': 'Usuario creado correctamente',
            'user_id': new_user.id
        }), 201
    except IntegrityError:
        db.session.rollback()
        return format_error_response('Error de integridad en la base de datos', 500)
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Error creando usuario por admin: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/client-admin/user-modules/<int:user_id>', methods=['GET'])
@client_admin_required
def client_admin_user_modules(user_id):
    try:
        client_id = current_user.client_id
        
        user = User.query.filter_by(id=user_id, client_id=client_id).first()
        if not user:
            return format_error_response('Usuario no encontrado', 404)
        
        query = text("""
            SELECT 
                m.id, m.name, m.display_name, m.description, m.icon, 
                m.category, m.price_tier, m.is_core, m.route,
                cm.is_active as client_module_active,
                um.is_active as user_module_active,
                CASE WHEN um.id IS NOT NULL THEN 1 ELSE 0 END as is_assigned_to_user
            FROM modules m
            INNER JOIN client_modules cm ON m.name = cm.module_name
            LEFT JOIN user_modules um ON m.name = um.module_name AND um.user_id = :user_id
            WHERE cm.client_id = :client_id AND cm.is_active = true 
            ORDER BY m.is_core DESC, m.display_name
        """)
        
        result = safe_execute_query(query, {'user_id': user_id, 'client_id': client_id}).fetchall()
        
        modules_data = []
        for row in result:
            module_dict = dict(row._mapping)
            
            is_active_for_user = bool(module_dict.get('user_module_active'))
            is_assigned_to_user = bool(module_dict.get('is_assigned_to_user'))
            
            if module_dict['is_core'] and not is_assigned_to_user:
                is_assigned_to_user = True
                is_active_for_user = False
            
            modules_data.append({
                'id': module_dict['id'],
                'name': module_dict['name'],
                'display_name': module_dict['display_name'],
                'description': module_dict['description'],
                'icon': module_dict['icon'],
                'category': module_dict['category'],
                'price_tier': module_dict['price_tier'],
                'is_core': module_dict['is_core'],
                'route': module_dict['route'],
                'is_assigned_to_user': is_assigned_to_user,
                'is_active_for_user': is_active_for_user,
                'client_module_active': module_dict['client_module_active']
            })
        
        return jsonify({
            'success': True,
            'modules': modules_data,
            'user': {
                'id': user.id,
                'full_name': user.full_name or 'Sin nombre',
                'email': user.email,
                'role': user.role
            }
        })
    except Exception as e:
        app.logger.error(f"Error en client_admin_user_modules: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

# =============================================================================
# RUTAS DE FACTURACIÓN (SEGURAS)
# =============================================================================

@app.route('/api/facturacion/guardar-factura-ultra-robusta', methods=['POST'])
@login_required
@validate_json
def guardar_factura_ultra_robusta(data):
    try:
        client_id = current_user.client_id
        clave_acceso = sanitize_clave_acceso(data.get('clave_acceso', ''))
        
        if not clave_acceso:
            return format_error_response('Clave de acceso inválida', 400)
        
        xml_firmado = data.get('xml_firmado', '')
        if xml_firmado and len(xml_firmado) > MAX_XML_SIZE:
            return format_error_response('XML demasiado grande', 413)
        
        existing = safe_execute_query(
            text("SELECT id FROM facturas WHERE clave_acceso = :clave"),
            {'clave': clave_acceso}
        ).fetchone()
        
        if existing:
            return format_error_response('Factura ya existe', 409)
        
        insert_query = text("""
            INSERT INTO facturas (clave_acceso, estado_sri, client_id, created_at, updated_at)
            VALUES (:clave, 'PENDIENTE', :client_id, NOW(), NOW())
            RETURNING id
        """)
        
        result = safe_execute_query(insert_query, {
            'clave': clave_acceso,
            'client_id': client_id
        }, True)
        
        factura_id = result.scalar()
        
        app.logger.info(f"Factura guardada: {clave_acceso[:8]}... por usuario {current_user.id}")
        
        return jsonify({
            'success': True,
            'message': 'Factura guardada exitosamente',
            'factura_id': factura_id,
            'clave_acceso': clave_acceso
        })
    except SQLAlchemyError as e:
        db.session.rollback()
        app.logger.error(f"Error BD guardando factura: {str(e)}")
        return format_error_response('Error en la base de datos', 500)
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Error guardando factura: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/facturacion/historial', methods=['GET'])
@login_required
def obtener_historial_facturas():
    try:
        client_id = current_user.client_id
        
        try:
            page = int(request.args.get('page', 1))
            per_page = int(request.args.get('per_page', 10))
            if page < 1:
                page = 1
            if per_page < 1 or per_page > 100:
                per_page = 10
        except ValueError:
            page, per_page = 1, 10
        
        inspector = inspect(db.engine)
        if 'facturas' not in inspector.get_table_names():
            return jsonify({
                'success': True,
                'facturas': [],
                'total': 0,
                'page': page,
                'per_page': per_page,
                'pages': 0
            })
        
        query = text("""
            SELECT id, clave_acceso, numero_factura, fecha_emision,
                   cliente_razon_social, subtotal, iva, total, estado_sri,
                   created_at, xml_firmado
            FROM facturas 
            WHERE client_id = :client_id
            ORDER BY created_at DESC
            OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY
        """)
        
        result = safe_execute_query(query, {
            'client_id': client_id,
            'offset': (page - 1) * per_page,
            'limit': per_page
        })
        
        facturas = []
        for row in result:
            facturas.append({
                'id': row[0],
                'clave_acceso': row[1],
                'numero_factura': row[2],
                'fecha_emision': row[3].isoformat() if row[3] else None,
                'cliente_razon_social': sanitize_sql_string(row[4]),
                'subtotal': float(row[5]) if row[5] else 0.0,
                'iva': float(row[6]) if row[6] else 0.0,
                'total': float(row[7]) if row[7] else 0.0,
                'estado_sri': row[8] or 'PENDIENTE',
                'created_at': row[9].isoformat() if row[9] else None,
                'tiene_xml': bool(row[10])
            })
        
        count_query = text("SELECT COUNT(*) FROM facturas WHERE client_id = :client_id")
        total = safe_execute_query(count_query, {'client_id': client_id}).scalar() or 0
        
        return jsonify({
            'success': True,
            'facturas': facturas,
            'total': total,
            'page': page,
            'per_page': per_page,
            'pages': (total + per_page - 1) // per_page
        })
    except Exception as e:
        app.logger.error(f"Error obteniendo historial: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/facturacion/descargar-xml/<string:clave_acceso>', methods=['GET'])
@login_required
def descargar_xml(clave_acceso):
    try:
        clave = sanitize_clave_acceso(clave_acceso)
        if not clave:
            return format_error_response('Clave de acceso inválida', 400)
        
        query = text("""
            SELECT xml_firmado, xml_generado, numero_factura 
            FROM facturas 
            WHERE clave_acceso = :clave AND client_id = :client_id
        """)
        
        result = safe_execute_query(query, {
            'clave': clave,
            'client_id': current_user.client_id
        }).fetchone()
        
        if not result:
            return format_error_response('Factura no encontrada', 404)
        
        xml_firmado = result[0]
        xml_generado = result[1]
        numero_factura = sanitize_filename(result[2] or clave)
        
        xml_content = xml_firmado or xml_generado
        
        if not xml_content:
            return format_error_response('XML no disponible', 404)
        
        response = make_response(xml_content)
        response.headers['Content-Type'] = 'application/xml; charset=utf-8'
        response.headers['Content-Disposition'] = f'attachment; filename="FACTURA_{numero_factura}.xml"'
        
        app.logger.info(f"XML descargado: {clave[:8]}... por usuario {current_user.id}")
        return response
    except Exception as e:
        app.logger.error(f"Error descargando XML: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/facturacion/descargar-pdf/<string:clave_acceso>', methods=['GET'])
@login_required
def descargar_pdf_factura(clave_acceso):
    try:
        clave = sanitize_clave_acceso(clave_acceso)
        if not clave:
            return format_error_response('Clave de acceso inválida', 400)
        
        query = text("""
            SELECT f.*, c.ruc as emisor_ruc, c.business_name as emisor_razon_social,
                   c.direccion_matriz as emisor_direccion, c.telefono as emisor_telefono
            FROM facturas f
            LEFT JOIN clients c ON f.client_id = c.id
            WHERE f.clave_acceso = :clave AND f.client_id = :client_id
        """)
        
        factura = safe_execute_query(query, {
            'clave': clave,
            'client_id': current_user.client_id
        }).fetchone()
        
        if not factura:
            return format_error_response('Factura no encontrada', 404)
        
        from io import BytesIO
        from reportlab.pdfgen import canvas
        from reportlab.lib.pagesizes import letter
        
        buffer = BytesIO()
        c = canvas.Canvas(buffer, pagesize=letter)
        
        numero_factura = sanitize_sql_string(getattr(factura, 'numero_factura', 'S/N'))
        cliente_razon_social = sanitize_sql_string(getattr(factura, 'cliente_razon_social', 'CONSUMIDOR FINAL'))
        total = float(getattr(factura, 'total', 0))
        
        c.drawString(100, 750, "FACTURA ELECTRONICA")
        c.drawString(100, 730, f"Numero: {numero_factura}")
        c.drawString(100, 710, f"Cliente: {cliente_razon_social}")
        c.drawString(100, 690, f"Total: ${total:.2f}")
        c.showPage()
        c.save()
        
        pdf_data = buffer.getvalue()
        buffer.close()
        
        response = make_response(pdf_data)
        response.headers['Content-Type'] = 'application/pdf'
        response.headers['Content-Disposition'] = f'attachment; filename="FACTURA_{sanitize_filename(numero_factura)}.pdf"'
        
        return response
    except Exception as e:
        app.logger.error(f"Error generando PDF: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/facturacion/estadisticas-reales', methods=['GET'])
@login_required
def obtener_estadisticas_reales():
    try:
        client_id = current_user.client_id
        
        query = text("""
            SELECT estado_sri, COUNT(*) as count
            FROM facturas 
            WHERE client_id = :client_id
            GROUP BY estado_sri
        """)
        
        result = safe_execute_query(query, {'client_id': client_id}).fetchall()
        
        estadisticas = {
            'total': 0,
            'autorizadas': 0,
            'rechazadas': 0,
            'pendientes': 0,
            'en_proceso': 0
        }
        
        for row in result:
            estado = row[0]
            count = row[1]
            estadisticas['total'] += count
            
            if estado == 'AUTORIZADO':
                estadisticas['autorizadas'] = count
            elif estado == 'RECHAZADO':
                estadisticas['rechazadas'] = count
            elif estado == 'PENDIENTE':
                estadisticas['pendientes'] = count
            elif estado == 'EN_PROCESO':
                estadisticas['en_proceso'] = count
        
        return jsonify({'success': True, 'estadisticas': estadisticas})
    except Exception as e:
        app.logger.error(f"Error obteniendo estadísticas: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

# =============================================================================
# RUTAS DE COMPRAS (SEGURAS)
# =============================================================================

@app.route('/api/compras/ordenes', methods=['GET'])
@login_required
def get_ordenes_compra():
    try:
        client_id = current_user.client_id
        
        query = text("""
            SELECT id, numero_orden, proveedor_id, fecha_creacion, fecha_entrega,
                   total, estado, observaciones
            FROM ordenes_compra 
            WHERE client_id = :client_id
            ORDER BY fecha_creacion DESC
        """)
        
        result = safe_execute_query(query, {'client_id': client_id}).fetchall()
        
        ordenes = []
        for row in result:
            proveedor_nombre = 'Proveedor No Encontrado'
            if row[2]:
                proveedor_query = text("SELECT nombre FROM proveedores WHERE id = :proveedor_id")
                proveedor_result = safe_execute_query(proveedor_query, {'proveedor_id': row[2]}).fetchone()
                proveedor_nombre = proveedor_result[0] if proveedor_result else 'Proveedor No Encontrado'
            
            ordenes.append({
                'id': row[0],
                'numero_orden': row[1] or f"OC-{row[0]}",
                'proveedor_id': row[2],
                'proveedor': proveedor_nombre,
                'fecha': row[3].strftime('%Y-%m-%d') if row[3] else '',
                'fecha_entrega': row[4].strftime('%Y-%m-%d') if row[4] else '',
                'total': float(row[5]) if row[5] else 0.0,
                'estado': row[6] or 'pendiente',
                'observaciones': row[7] or ''
            })
        
        return jsonify({'success': True, 'ordenes': ordenes})
    except Exception as e:
        app.logger.error(f"Error obteniendo órdenes: {str(e)}")
        return jsonify({'success': True, 'ordenes': []})

@app.route('/api/compras/ordenes', methods=['POST'])
@login_required
@validate_json
def crear_orden_compra(data):
    try:
        client_id = current_user.client_id
        
        if not data.get('proveedor_id'):
            return format_error_response('Proveedor requerido', 400)
        
        productos = data.get('productos', [])
        if not productos or not isinstance(productos, list):
            return format_error_response('Debe incluir al menos un producto', 400)
        
        for idx, prod in enumerate(productos):
            required = ['producto_id', 'cantidad', 'precio_unitario', 'unit_id']
            for field in required:
                if field not in prod:
                    return format_error_response(f'Producto {idx+1}: falta {field}', 400)
            
            try:
                cantidad = float(prod['cantidad'])
                if cantidad <= 0 or cantidad > 999999:
                    return format_error_response(f'Producto {idx+1}: cantidad inválida', 400)
            except ValueError:
                return format_error_response(f'Producto {idx+1}: cantidad inválida', 400)
            
            try:
                precio = float(prod['precio_unitario'])
                if precio < 0 or precio > 99999999:
                    return format_error_response(f'Producto {idx+1}: precio inválido', 400)
            except ValueError:
                return format_error_response(f'Producto {idx+1}: precio inválido', 400)
        
        count = safe_execute_query(
            text("SELECT COUNT(*) FROM ordenes_compra WHERE client_id = :client_id"),
            {'client_id': client_id}
        ).scalar() or 0
        
        numero_orden = f"OC-{count + 1:04d}"
        total = sum(prod['cantidad'] * prod['precio_unitario'] for prod in productos)
        
        insert_orden = text("""
            INSERT INTO ordenes_compra 
                (numero_orden, proveedor_id, fecha_entrega, total, estado, observaciones, client_id, created_at)
            VALUES 
                (:numero_orden, :proveedor_id, :fecha_entrega, :total, 'pendiente', :observaciones, :client_id, NOW())
            RETURNING id
        """)
        
        result = safe_execute_query(insert_orden, {
            'numero_orden': numero_orden,
            'proveedor_id': int(data['proveedor_id']),
            'fecha_entrega': data.get('fecha_entrega'),
            'total': total,
            'observaciones': sanitize_sql_string(data.get('observaciones', '')),
            'client_id': client_id
        }, True)
        
        orden_id = result.scalar()
        
        for prod in productos:
            insert_detalle = text("""
                INSERT INTO orden_compra_detalles 
                    (orden_id, producto_id, cantidad, precio_unitario, subtotal, unit_id)
                VALUES 
                    (:orden_id, :producto_id, :cantidad, :precio_unitario, :subtotal, :unit_id)
            """)
            
            subtotal = float(prod['cantidad']) * float(prod['precio_unitario'])
            
            safe_execute_query(insert_detalle, {
                'orden_id': orden_id,
                'producto_id': int(prod['producto_id']),
                'cantidad': float(prod['cantidad']),
                'precio_unitario': float(prod['precio_unitario']),
                'subtotal': subtotal,
                'unit_id': int(prod['unit_id'])
            }, True)
        
        app.logger.info(f"Orden de compra creada: {numero_orden} por usuario {current_user.id}")
        
        return jsonify({
            'success': True,
            'message': 'Orden creada exitosamente',
            'numero_orden': numero_orden,
            'orden_id': orden_id
        })
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Error creando orden: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/compras/proveedores', methods=['GET'])
@login_required
def get_proveedores():
    try:
        query = text("""
            SELECT id, nombre, rif, contacto, telefono, email, 
                   direccion, productos, condiciones, estado
            FROM proveedores 
            WHERE client_id = :client_id AND estado = 'activo'
            ORDER BY nombre
        """)
        
        result = safe_execute_query(query, {'client_id': current_user.client_id}).fetchall()
        
        proveedores = []
        for row in result:
            proveedores.append({
                'id': row[0],
                'nombre': row[1] or '',
                'rif': row[2] or '',
                'contacto': row[3] or '',
                'telefono': row[4] or '',
                'email': row[5] or '',
                'direccion': row[6] or '',
                'productos': row[7] or '',
                'condiciones': row[8] or 'contado',
                'estado': row[9] or 'activo'
            })
        
        return jsonify({'success': True, 'proveedores': proveedores})
    except Exception as e:
        app.logger.error(f"Error obteniendo proveedores: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/compras/proveedores', methods=['POST'])
@login_required
@validate_json
def crear_proveedor(data):
    try:
        insert_query = text("""
            INSERT INTO proveedores 
            (nombre, rif, contacto, telefono, email, direccion, productos, condiciones, estado, client_id)
            VALUES 
            (:nombre, :rif, :contacto, :telefono, :email, :direccion, :productos, :condiciones, 'activo', :client_id)
        """)
        
        safe_execute_query(insert_query, {
            'nombre': sanitize_sql_string(data.get('nombre')),
            'rif': sanitize_sql_string(data.get('rif')),
            'contacto': sanitize_sql_string(data.get('contacto')),
            'telefono': sanitize_sql_string(data.get('telefono')),
            'email': sanitize_sql_string(data.get('email')),
            'direccion': sanitize_sql_string(data.get('direccion')),
            'productos': sanitize_sql_string(data.get('productos')),
            'condiciones': data.get('condiciones', 'contado'),
            'client_id': current_user.client_id
        }, True)
        
        return jsonify({'success': True, 'message': 'Proveedor creado exitosamente'})
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Error creando proveedor: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/compras/ordenes/<int:orden_id>/recibido', methods=['PUT'])
@login_required
def marcar_orden_recibida(orden_id):
    try:
        client_id = current_user.client_id
        
        orden_query = text("""
            SELECT id, numero_orden, estado FROM ordenes_compra
            WHERE id = :orden_id AND client_id = :client_id
        """)
        orden = safe_execute_query(orden_query, {'orden_id': orden_id, 'client_id': client_id}).fetchone()
        
        if not orden:
            return format_error_response('Orden no encontrada', 404)
        
        if orden[2] in ['recibido', 'cancelado']:
            return format_error_response(f'Orden ya está en estado {orden[2]}', 400)
        
        items_query = text("""
            SELECT producto_id, cantidad, unit_id FROM orden_compra_detalles WHERE orden_id = :orden_id
        """)
        items = safe_execute_query(items_query, {'orden_id': orden_id}).fetchall()
        
        if not items:
            return format_error_response('La orden no tiene productos', 400)
        
        actualizados = 0
        for item in items:
            producto_id = item[0]
            cantidad = float(item[1])
            unit_id = item[2]
            
            safe_execute_query(
                text("UPDATE products SET stock = stock + :cantidad WHERE id = :producto_id AND client_id = :client_id"),
                {'cantidad': cantidad, 'producto_id': producto_id, 'client_id': client_id}, True
            )
            
            safe_execute_query(
                text("""
                    INSERT INTO inventory_history 
                    (product_id, movement_type, quantity, reason, user_id, created_at)
                    VALUES (:producto_id, 'purchase', :cantidad, :reason, :user_id, NOW())
                """),
                {
                    'producto_id': producto_id,
                    'cantidad': cantidad,
                    'reason': f'Recepción de orden {orden[1]}',
                    'user_id': current_user.id
                }, True
            )
            actualizados += 1
        
        if actualizados == 0:
            return format_error_response('No se pudo actualizar ningún producto', 500)
        
        safe_execute_query(
            text("UPDATE ordenes_compra SET estado = 'recibido', fecha_recepcion = NOW() WHERE id = :orden_id"),
            {'orden_id': orden_id}, True
        )
        
        return jsonify({
            'success': True,
            'message': f'Orden {orden[1]} marcada como recibida. {actualizados} productos actualizados.'
        })
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Error marcando orden como recibida: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

# =============================================================================
# RUTAS DE PRODUCTOS (SEGURAS)
# =============================================================================

@app.route('/api/products/all', methods=['GET'])
@login_required
def get_all_products():
    try:
        client_id = current_user.client_id
        
        query = text("""
            SELECT id, name, COALESCE(description, '') as description, 
                   price, stock, COALESCE(image_url, '') as image_url, 
                   COALESCE(category, 'General') as category, 
                   COALESCE(low_stock_threshold, 0) as min_stock,
                   COALESCE(unit, 'unidad') as unidad,
                   COALESCE(sku, '') as sku, is_active, created_at
            FROM products 
            WHERE client_id = :client_id AND is_active = true
            ORDER BY name
        """)
        
        result = safe_execute_query(query, {'client_id': client_id})
        
        products = []
        for row in result:
            products.append({
                'id': row[0],
                'name': sanitize_sql_string(row[1]),
                'description': sanitize_sql_string(row[2]),
                'price': float(row[3]) if row[3] else 0.0,
                'stock': float(row[4]) if row[4] else 0,
                'image_url': row[5] or '',
                'category': sanitize_sql_string(row[6]),
                'min_stock': row[7] or 0,
                'unidad': sanitize_sql_string(row[8]),
                'sku': sanitize_sql_string(row[9]),
                'is_active': bool(row[10]),
                'created_at': row[11].isoformat() if row[11] else None
            })
        
        return jsonify({'success': True, 'products': products, 'count': len(products)})
    except Exception as e:
        app.logger.error(f"Error obteniendo productos: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/products', methods=['POST'])
@login_required
@validate_json
def create_product(data):
    try:
        client_id = current_user.client_id
        
        if not data.get('name'):
            return format_error_response('Nombre requerido', 400)
        
        if 'price' not in data:
            return format_error_response('Precio requerido', 400)
        
        try:
            price = float(data['price'])
            if price < 0 or price > 99999999:
                return format_error_response('Precio inválido', 400)
        except ValueError:
            return format_error_response('Precio inválido', 400)
        
        try:
            stock = float(data.get('stock', 0))
            if stock < 0 or stock > 9999999:
                return format_error_response('Stock inválido', 400)
        except ValueError:
            return format_error_response('Stock inválido', 400)
        
        insert_query = text("""
            INSERT INTO products 
                (name, description, price, stock, image_url, category, 
                 low_stock_threshold, is_active, client_id, created_at, updated_at)
            VALUES 
                (:name, :description, :price, :stock, :image_url, :category,
                 :min_stock, true, :client_id, NOW(), NOW())
            RETURNING id
        """)
        
        result = safe_execute_query(insert_query, {
            'name': sanitize_sql_string(data['name']),
            'description': sanitize_sql_string(data.get('description', '')),
            'price': price,
            'stock': stock,
            'image_url': sanitize_sql_string(data.get('image_url', '')),
            'category': sanitize_sql_string(data.get('category', 'General')),
            'min_stock': int(data.get('min_stock', 0)),
            'client_id': client_id
        }, True)
        
        product_id = result.scalar()
        
        app.logger.info(f"Producto creado: {data['name']} por usuario {current_user.id}")
        
        return jsonify({
            'success': True,
            'message': 'Producto creado exitosamente',
            'id': product_id
        }), 201
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Error creando producto: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

# =============================================================================
# RUTAS DE FINANZAS (SEGURAS)
# =============================================================================

@app.route('/api/finanzas/dashboard', methods=['GET'])
@login_required
def finanzas_dashboard():
    try:
        client_id = current_user.client_id
        
        if not client_id:
            return jsonify({
                'success': True,
                'data': {
                    'total_ahorros': 0,
                    'prestamos_activos': 0,
                    'prestamos_mora': 0,
                    'ingresos_mes': 0,
                    'flujo_neto': 0,
                    'ingresos_intereses': 0
                }
            })
        
        hoy = datetime.utcnow()
        inicio_mes = hoy.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        
        ahorros_query = text("""
            SELECT COALESCE(SUM(current_balance), 0) 
            FROM savings_accounts 
            WHERE client_id = :client_id AND status = 'active'
        """)
        total_ahorros = safe_execute_query(ahorros_query, {'client_id': client_id}).scalar() or 0
        
        prestamos_activos_query = text("""
            SELECT COUNT(*) 
            FROM loans 
            WHERE client_id = :client_id AND status IN ('active', 'Al día', 'En mora')
        """)
        prestamos_activos = safe_execute_query(prestamos_activos_query, {'client_id': client_id}).scalar() or 0
        
        prestamos_mora_query = text("""
            SELECT COUNT(*) 
            FROM loans 
            WHERE client_id = :client_id AND status = 'En mora'
        """)
        prestamos_mora = safe_execute_query(prestamos_mora_query, {'client_id': client_id}).scalar() or 0
        
        ingresos_mes_query = text("""
            SELECT COALESCE(SUM(amount), 0) 
            FROM transactions 
            WHERE client_id = :client_id 
            AND transaction_date >= :inicio_mes 
            AND amount > 0
        """)
        ingresos_mes = safe_execute_query(ingresos_mes_query, {
            'client_id': client_id,
            'inicio_mes': inicio_mes
        }).scalar() or 0
        
        egresos_mes_query = text("""
            SELECT COALESCE(SUM(ABS(amount)), 0) 
            FROM transactions 
            WHERE client_id = :client_id 
            AND transaction_date >= :inicio_mes 
            AND amount < 0
        """)
        egresos_mes = safe_execute_query(egresos_mes_query, {
            'client_id': client_id,
            'inicio_mes': inicio_mes
        }).scalar() or 0
        
        intereses_mora = safe_execute_query(
            text("SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE client_id = :client_id AND transaction_type = 'interes'"),
            {'client_id': client_id}
        ).scalar() or 0
        
        intereses_programados = safe_execute_query(
            text("SELECT COALESCE(SUM(total_interest), 0) FROM loans WHERE client_id = :client_id AND status = 'Pagado'"),
            {'client_id': client_id}
        ).scalar() or 0
        
        ingresos_total = safe_execute_query(
            text("SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE client_id = :client_id AND amount > 0"),
            {'client_id': client_id}
        ).scalar() or 0
        
        egresos_total = safe_execute_query(
            text("SELECT COALESCE(SUM(ABS(amount)), 0) FROM transactions WHERE client_id = :client_id AND amount < 0"),
            {'client_id': client_id}
        ).scalar() or 0
        
        return jsonify({
            'success': True,
            'data': {
                'total_ahorros': float(total_ahorros),
                'prestamos_activos': prestamos_activos,
                'prestamos_mora': prestamos_mora,
                'ingresos_mes': float(ingresos_mes),
                'egresos_mes': float(egresos_mes),
                'flujo_neto': float(ingresos_total - egresos_total),
                'ingresos_intereses': float(intereses_mora + intereses_programados)
            }
        })
    except Exception as e:
        app.logger.error(f"Error en dashboard finanzas: {str(e)}")
        return jsonify({
            'success': True,
            'data': {
                'total_ahorros': 0,
                'prestamos_activos': 0,
                'prestamos_mora': 0,
                'ingresos_mes': 0,
                'flujo_neto': 0,
                'ingresos_intereses': 0
            }
        })

@app.route('/api/finanzas/prestamos', methods=['GET'])
@login_required
def finanzas_prestamos():
    try:
        client_id = current_user.client_id
        
        query = text("""
            SELECT 
                l.id, l.loan_number, l.customer_id, l.disbursement_date,
                l.original_amount, l.outstanding_balance, l.interest_rate,
                l.tasa_mora, l.status, l.next_due_date, l.term_months,
                COALESCE(l.cuotas_pagadas, 0) as cuotas_pagadas,
                fc.name as customer_name
            FROM loans l
            LEFT JOIN finance_customers fc ON l.customer_id = fc.id
            WHERE l.client_id = :client_id
            ORDER BY l.disbursement_date DESC
        """)
        
        result = safe_execute_query(query, {'client_id': client_id}).fetchall()
        
        prestamos_data = []
        for row in result:
            total_a_pagar = calcular_total_adeudado(row, date.today()) if row[8] != 'Pagado' else 0.0
            
            prestamos_data.append({
                'id': row[0],
                'prestamo': row[1],
                'cliente': row[12] or f'Cliente {row[2]}',
                'fechaDesembolso': row[3].isoformat() if row[3] else None,
                'montoOriginal': float(row[4]),
                'saldoPendiente': float(row[5]),
                'tasaInteres': float(row[6]) if row[6] else 0,
                'tasa_mora': float(row[7]) if row[7] else 0.001333,
                'cuotasPagadas': int(row[11]),
                'term_months': int(row[10]) if row[10] else 1,
                'proximoVencimiento': row[9].isoformat() if row[9] else None,
                'estado': row[8],
                'total_a_pagar': float(total_a_pagar) if isinstance(total_a_pagar, Decimal) else 0.0
            })
        
        return jsonify({'success': True, 'prestamos': prestamos_data})
    except Exception as e:
        app.logger.error(f"Error en finanzas_prestamos: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/finanzas/ahorros', methods=['GET'])
@login_required
def finanzas_ahorros():
    try:
        client_id = current_user.client_id
        ahorros = SavingsAccount.query.filter_by(client_id=client_id).all()
        
        ahorros_data = []
        for ahorro in ahorros:
            result = safe_execute_query(
                text("SELECT name FROM finance_customers WHERE id = :id"),
                {'id': ahorro.customer_id}
            ).fetchone()
            customer_name = result[0] if result else 'Cliente no encontrado'
            
            ahorros_data.append({
                'id': ahorro.id,
                'cuenta': ahorro.account_number,
                'cliente': customer_name,
                'fechaApertura': ahorro.opening_date.isoformat() if ahorro.opening_date else None,
                'saldoActual': float(ahorro.current_balance) if ahorro.current_balance else 0,
                'interesAcumulado': float(ahorro.accumulated_interest) if ahorro.accumulated_interest else 0,
                'estado': ahorro.status
            })
        
        return jsonify({'success': True, 'ahorros': ahorros_data})
    except Exception as e:
        app.logger.error(f"Error obteniendo ahorros: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/finanzas/clientes', methods=['GET'])
@login_required
def finanzas_clientes():
    try:
        client_id = current_user.client_id
        
        clientes = FinanceCustomer.query.filter_by(client_id=client_id).all()
        
        clientes_data = []
        for cliente in clientes:
            total_ahorros = safe_execute_query(
                text("SELECT COALESCE(SUM(current_balance), 0) FROM savings_accounts WHERE customer_id = :id AND status = 'active'"),
                {'id': cliente.id}
            ).scalar() or 0
            
            prestamos_activos = safe_execute_query(
                text("SELECT COUNT(*) FROM loans WHERE customer_id = :id AND status IN ('active', 'Al día', 'En mora')"),
                {'id': cliente.id}
            ).scalar() or 0
            
            clientes_data.append({
                'id': cliente.id,
                'nombre': cliente.name,
                'identificacion': cliente.identification,
                'telefono': cliente.phone or '',
                'email': cliente.email or '',
                'ahorroTotal': float(total_ahorros),
                'prestamosActivos': prestamos_activos,
                'estado': cliente.status
            })
        
        return jsonify({'success': True, 'clientes': clientes_data})
    except Exception as e:
        app.logger.error(f"Error en finanzas_clientes: {str(e)}")
        return jsonify({'success': True, 'clientes': []})

# =============================================================================
# RUTAS DE RECETAS (SEGURAS)
# =============================================================================

@app.route('/api/recipes', methods=['GET'])
@login_required
def get_recipes():
    try:
        client_id = current_user.client_id
        app.logger.info(f"Obteniendo recetas para cliente: {client_id}")
        
        recipes = Recipe.query.filter_by(client_id=client_id).all()
        result = []
        
        for recipe in recipes:
            product = recipe.product
            product_name = product.name if product else ''
            product_category = product.category if product else ''
            product_price = float(product.price) if product and product.price else 0.0
            
            ingredients_list = []
            total_cost = 0.0
            earliest_date = recipe.created_at
            
            for ing in recipe.ingredients:
                ingredient = ing.ingredient
                ingredient_name = ingredient.name if ingredient else 'Desconocido'
                ingredient_price = float(ingredient.price) if ingredient and ingredient.price else 0.0
                quantity = float(ing.quantity)
                cost = quantity * ingredient_price
                total_cost += cost
                
                if ing.created_at and (not earliest_date or ing.created_at < earliest_date):
                    earliest_date = ing.created_at
                
                ingredients_list.append({
                    'id': ing.id,
                    'ingredient_id': ing.ingredient_id,
                    'name': ingredient_name,
                    'quantity': quantity,
                    'unit_id': ing.unit_id,
                    'unit': ing.unit.symbol if ing.unit else '',
                    'cost': cost,
                    'notes': ing.notes or '',
                    'created_at': ing.created_at.isoformat() if ing.created_at else None
                })
            
            result.append({
                'id': recipe.id,
                'name': recipe.name,
                'description': recipe.description or '',
                'product_id': recipe.product_id,
                'product_name': product_name,
                'product_category': product_category,
                'product_price': product_price,
                'chef': getattr(recipe, 'chef', '') or '',
                'prep_time': getattr(recipe, 'prep_time', 0) or 0,
                'cost_price': total_cost,
                'ingredient_count': len(ingredients_list),
                'ingredients': ingredients_list,
                'client_id': recipe.client_id,
                'created_at': earliest_date.isoformat() if earliest_date else None
            })
        
        app.logger.info(f"Recetas cargadas: {len(result)} para cliente {client_id}")
        return jsonify({'success': True, 'recipes': result})
    except Exception as e:
        app.logger.error(f"Error en get_recipes: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/recipes', methods=['POST'])
@login_required
@validate_json
def create_recipe(data):
    try:
        client_id = current_user.client_id
        user_id = current_user.id
        
        product_id = data.get('product_id')
        if not product_id:
            return format_error_response('product_id es requerido', 400)
        
        product = Product.query.filter_by(id=product_id, client_id=client_id).first()
        if not product:
            return format_error_response('Producto no encontrado o no pertenece al cliente', 404)
        
        ingredients_data = data.get('ingredients', [])
        if not ingredients_data:
            return format_error_response('Debe incluir al menos un ingrediente', 400)
        
        existing_recipe = Recipe.query.filter_by(product_id=product_id, client_id=client_id).first()
        if existing_recipe:
            RecipeIngredient.query.filter_by(recipe_id=existing_recipe.id).delete()
            db.session.delete(existing_recipe)
            db.session.flush()
        
        recipe_name = data.get('name', '').strip() or product.name
        recipe_description = data.get('description', '').strip()
        
        new_recipe = Recipe(
            name=recipe_name,
            description=recipe_description,
            product_id=product.id,
            client_id=client_id,
            created_by=user_id,
            chef=data.get('chef', '').strip(),
            prep_time=int(data.get('prep_time', 0) or 0),
            updated_at=datetime.utcnow()
        )
        db.session.add(new_recipe)
        db.session.flush()
        
        errors = []
        added_count = 0
        
        for idx, ing in enumerate(ingredients_data):
            if not all(k in ing for k in ('ingredient_id', 'quantity', 'unit_id')):
                errors.append(f"Ingrediente {idx+1}: faltan campos")
                continue
            
            ingredient_id = ing['ingredient_id']
            quantity = float(ing['quantity'])
            unit_id = int(ing['unit_id'])
            
            if quantity <= 0:
                errors.append(f"Ingrediente {idx+1}: cantidad debe ser positiva")
                continue
            
            ingredient = Product.query.filter_by(id=ingredient_id, client_id=client_id).first()
            if not ingredient:
                errors.append(f"Ingrediente {idx+1}: materia prima ID {ingredient_id} no encontrada")
                continue
            
            unit = UnitOfMeasure.query.filter(
                UnitOfMeasure.id == unit_id,
                (UnitOfMeasure.client_id == client_id) | (UnitOfMeasure.client_id.is_(None)),
                UnitOfMeasure.is_active == True
            ).first()
            if not unit:
                errors.append(f"Ingrediente {idx+1}: unidad ID {unit_id} no válida")
                continue
            
            detail = RecipeIngredient(
                recipe_id=new_recipe.id,
                ingredient_id=ingredient.id,
                quantity=quantity,
                unit_id=unit.id,
                notes=ing.get('notes', '').strip()
            )
            db.session.add(detail)
            added_count += 1
        
        if added_count == 0:
            db.session.rollback()
            return jsonify({
                'success': False,
                'message': 'No se pudo agregar ningún ingrediente válido',
                'errores': errors
            }), 400
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': f'Receta creada con {added_count} ingrediente(s)',
            'recipe_id': new_recipe.id,
            'product_id': product.id
        })
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Error al crear receta: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

# =============================================================================
# RUTAS DE UNIDADES DE MEDIDA (SEGURAS)
# =============================================================================

@app.route('/api/units', methods=['GET'])
@login_required
def get_units():
    try:
        units = UnitOfMeasure.query.filter_by(is_active=True).all()
        return jsonify([{
            'id': u.id,
            'name': u.name,
            'symbol': u.symbol,
            'category': u.category,
            'conversion_factor': float(u.conversion_factor) if u.conversion_factor else 1.0,
            'is_base': u.is_base
        } for u in units])
    except Exception as e:
        app.logger.error(f"Error obteniendo unidades: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/units/category/<category>', methods=['GET'])
@login_required
def get_units_by_category(category):
    try:
        units = UnitOfMeasure.query.filter_by(category=category, is_active=True).all()
        return jsonify([{
            'id': u.id,
            'name': u.name,
            'symbol': u.symbol,
            'conversion_factor': float(u.conversion_factor) if u.conversion_factor else 1.0,
            'is_base': u.is_base
        } for u in units])
    except Exception as e:
        app.logger.error(f"Error obteniendo unidades por categoría: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/units/convert', methods=['POST'])
@login_required
@validate_json
def convert_units_api(data):
    try:
        quantity = float(data['quantity'])
        from_unit_id = int(data['from_unit_id'])
        to_unit_id = int(data['to_unit_id'])
        
        result = convert_units(quantity, from_unit_id, to_unit_id)
        return jsonify({'success': True, 'result': float(result)})
    except ValueError as e:
        return format_error_response(str(e), 400)
    except Exception as e:
        app.logger.error(f"Error en conversión de unidades: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

# =============================================================================
# RUTAS DE DIAGNÓSTICO (SEGURAS)
# =============================================================================

@app.route('/api/debug/check-connection', methods=['GET'])
@login_required
def check_connection():
    try:
        result = safe_execute_query(text("SELECT 1 as test"))
        return jsonify({
            'success': True,
            'database': 'connected',
            'user_id': current_user.id,
            'client_id': current_user.client_id
        })
    except Exception as e:
        app.logger.error(f"Error en check_connection: {str(e)}")
        return jsonify({'success': False, 'database': 'disconnected', 'error': str(e)}), 500

@app.route('/api/debug/database-info', methods=['GET'])
@superadmin_required
def debug_database_info():
    try:
        inspector = inspect(db.engine)
        tables = inspector.get_table_names()
        
        return jsonify({
            'success': True,
            'tables': tables,
            'table_count': len(tables),
            'database_url': 'configured' if app.config['SQLALCHEMY_DATABASE_URI'] else 'not configured'
        })
    except Exception as e:
        app.logger.error(f"Error en debug_database_info: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

@app.route('/api/debug/fix-sequence-definitive', methods=['POST'])
@superadmin_required
def fix_sequence_definitive():
    try:
        max_id_result = safe_execute_query(text("SELECT COALESCE(MAX(id), 0) FROM user_modules"))
        max_id = max_id_result.scalar()
        
        safe_execute_query(text("SELECT setval('user_modules_id_seq', :new_val, true)"), 
                          {'new_val': max_id + 1}, True)
        
        next_val_result = safe_execute_query(text("SELECT nextval('user_modules_id_seq')"))
        next_val = next_val_result.scalar()
        
        safe_execute_query(text("SELECT setval('user_modules_id_seq', :current_val, false)"),
                          {'current_val': next_val - 1}, True)
        
        return jsonify({
            'success': True,
            'message': f'Secuencia reparada. Máximo ID: {max_id}, Próximo ID: {next_val}'
        })
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Error en fix_sequence_definitive: {str(e)}")
        return format_error_response('Error interno del servidor', 500)

# =============================================================================
# REGISTRO DE BLUEPRINTS
# =============================================================================

try:
    from blueprints.auth.routes import auth_bp
    from blueprints.dashboard.routes import dashboard_bp
    from blueprints.users.routes import users_bp
    from blueprints.clients.routes import clients_bp
    from blueprints.reports.routes import reports_bp
    from blueprints.superadmin.routes import superadmin_bp
    from blueprints.modules.routes import modules_bp
    from blueprints.crm.routes import crm_bp
    from dashboard_routes import dashboard_bp as dashboard_bp_alt
    
    app.register_blueprint(auth_bp, url_prefix='/auth')
    app.register_blueprint(dashboard_bp, url_prefix='/dashboard')
    app.register_blueprint(users_bp, url_prefix='/users')
    app.register_blueprint(clients_bp, url_prefix='/clients')
    app.register_blueprint(reports_bp, url_prefix='/reports')
    app.register_blueprint(superadmin_bp, url_prefix='/superadmin')
    app.register_blueprint(modules_bp)
    app.register_blueprint(crm_bp, url_prefix='/api/crm')
    app.register_blueprint(dashboard_bp_alt)
    
    app.logger.info("✅ Blueprints cargados correctamente")
except ImportError as e:
    app.logger.warning(f"⚠️ Error cargando blueprints: {e}")

# =============================================================================
# CONTEXT PROCESSOR
# =============================================================================

@app.context_processor
def utility_processor():
    def is_user_admin_corrected():
        return is_user_admin()
    
    return dict(
        is_user_admin_corrected=is_user_admin_corrected,
        is_user_admin=is_user_admin,
        normalize_icon=normalize_icon
    )

# =============================================================================
# INICIALIZACIÓN Y EJECUCIÓN
# =============================================================================

def init_application():
    try:
        with app.app_context():
            db.create_all()
            app.logger.info("✅ Tablas verificadas/creadas")
            
            # Crear tablas de compras
            crear_tablas_compras_automatico()
            
            # Validar base de datos
            validate_and_repair_database()
            
            db.session.execute(text("SELECT 1"))
            app.logger.info("✅ Conexión a base de datos verificada")
            
    except Exception as e:
        app.logger.error(f"❌ Error en inicialización: {str(e)}")
        raise

if __name__ == '__main__':
    init_application()
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=False)
