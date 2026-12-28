"""
security.py
===========
Capa central de seguridad de la aplicación.

- Toda ruta exige sesión salvo las listadas en PUBLIC_ENDPOINTS (denegar por defecto).
- Las rutas de superadministración y mantenimiento exigen rol superadmin.
- Los registros pedidos por ID o clave de acceso deben ser de la empresa del usuario.
- Protección CSRF por origen, límite de intentos de login, cookies y cabeceras seguras.
"""

import os
import re
import secrets
import threading
import time
from collections import deque
from datetime import timedelta
from urllib.parse import urlsplit
from xml.etree import ElementTree

from flask import current_app, jsonify, redirect, request, url_for
from flask_login import current_user
from itsdangerous import BadData, URLSafeSerializer
from lxml import etree
from sqlalchemy import text
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import generate_password_hash

# --------------------------------------------------------------------------
# Política de acceso
# --------------------------------------------------------------------------

PUBLIC_ENDPOINTS = {
    'static',
    'index',
    'cuarenta_page',
    'menu_publico',
    'health_check',
    'redirect_to_auth_login',
    'no_access',
    'auth_login',
    'auth.login',
    'auth.no_access',
    # Torneo: solo la parte pública
    'torneo40._preflight',
    'torneo40.areas',
    'torneo40.inscripcion',
    'torneo40.estado',
    'torneo40.inscritos',
    'torneo40.equipos',
    'torneo40.mi_cruce',
    'torneo40.llaves',
    'torneo40.resultados',
}

# Rutas que modifican el esquema de la base o muestran datos internos de todas
# las empresas: solo superadmin.
SUPERADMIN_PATHS = re.compile(
    r'^/(?:'
    r'superadmin(?:/|$)'
    r'|api/superadmin/'
    r'|api/system/'
    r'|api/debug/'
    r'|dashboard/debug/'
    r'|api/torneo40/admin/|40/DGA/admin'
    r'|api/facturacion/(?:'
    r'reparar-(?!formato-fecha|problema-fechas)'
    r'|reparacion-|auto-reparar|crear-tabla|corregir-estructura|corregir-estados'
    r'|eliminar-fk|agregar-columna|forzar-|debug|buscar-instancias'
    r'|diagnosticar-bd|diagnosticar-tabla-clients|diagnosticar-guardado'
    r'|diagnosticar-problema-guardado|diagnosticar-error-constructor'
    r'|verificar-estructura|verificar-tabla|verificar-estado-bd-corregido'
    r'|verificar-estado-bd$|verificar-metodos|verificar-dependencias'
    r'|test-(?!conectividad|sri|comunicacion))'
    r'|api/compras/(?:crear-tablas|verificar-estructura|verificar-tabla)'
    r'|api/finanzas/(?:init-test-data|debug)'
    r'|api/client-admin/(?:upgrade|create)-user-modules-table'
    r')'
)

# parámetro de la URL -> (tabla, columna) que debe pertenecer a la empresa.
# Los nombres son constantes: nunca salen de la petición.
OWNED_PARAMS = {
    'order_id': ('orders', 'id'),
    'pedido_id': ('orders', 'id'),
    'purchase_id': ('purchases', 'id'),
    'loan_id': ('loans', 'id'),
    'recipe_id': ('recipes', 'id'),
    'orden_id': ('ordenes_compra', 'id'),
    'proveedor_id': ('proveedores', 'id'),
    'user_id': ('users', 'id'),
}

CLAVE_KEYS = ('clave_acceso', 'claveAcceso', 'clave_acceso_problematica')
CLAVE_RE = re.compile(r'[A-Za-z0-9_-]{1,64}\Z')

SAFE_METHODS = {'GET', 'HEAD', 'OPTIONS'}

# Valores que estuvieron publicados en el repositorio: no sirven como secreto.
LEAKED_SECRETS = {
    'mi-clave-secreta-muy-segura',
    'mi-clave-secreta-muy-segura-sistemacom-2025',
    'tu-clave-secreta-muy-segura-aqui',
}

MIN_PASSWORD_LENGTH = 8
CLIENT_ADMIN_ROLES = {'user', 'admin', 'client'}


# --------------------------------------------------------------------------
# Utilidades para las rutas
# --------------------------------------------------------------------------

def is_superadmin() -> bool:
    return bool(current_user.is_authenticated and current_user.role == 'superadmin')


def password_error(password):
    """Devuelve un mensaje si la contraseña no es aceptable, o None."""
    if not isinstance(password, str) or len(password) < MIN_PASSWORD_LENGTH:
        return f'La contraseña debe tener al menos {MIN_PASSWORD_LENGTH} caracteres'
    return None


def hash_password(password: str) -> str:
    """PBKDF2: el scrypt por defecto (162 caracteres) no cabe en users.password_hash (128)."""
    return generate_password_hash(password, method='pbkdf2:sha256')


def _menu_signer():
    return URLSafeSerializer(current_app.config['SECRET_KEY'], salt='menu-publico')


def menu_token(client_id: int) -> str:
    return _menu_signer().dumps(client_id)


def read_menu_token(token: str):
    """ID de la empresa, o None si el enlace no es auténtico."""
    try:
        return int(_menu_signer().loads(token))
    except (BadData, TypeError, ValueError):
        return None


def safe_xml_parser(**kwargs):
    """Parser de lxml sin entidades externas, DTD ni red (evita XXE)."""
    return etree.XMLParser(resolve_entities=False, no_network=True,
                           load_dtd=False, huge_tree=False, **kwargs)


def parse_untrusted_xml(content):
    """ElementTree sin DTD: rechaza entidades (expansión exponencial incluida)."""
    if re.search(r'<!(?:DOCTYPE|ENTITY)', content, re.IGNORECASE):
        raise ElementTree.ParseError('El XML no puede contener DOCTYPE ni ENTITY')
    return ElementTree.fromstring(content)


def belongs_to_client(table, column, value, missing_ok=False) -> bool:
    """¿El registro es de la empresa del usuario? `table`/`column` son constantes."""
    from models import db
    try:
        row = db.session.execute(
            text(f'SELECT client_id FROM {table} WHERE {column} = :value'),
            {'value': value},
        ).fetchone()
    except Exception:
        db.session.rollback()
        current_app.logger.warning('No se pudo verificar el propietario en %s', table)
        return False
    if row is None:
        return missing_ok
    return row[0] is not None and row[0] == current_user.client_id


# --------------------------------------------------------------------------
# Límite de intentos de login (en memoria, por proceso)
# --------------------------------------------------------------------------

class LoginLimiter:
    WINDOW = 15 * 60
    MAX_PER_ACCOUNT_IP = 5
    MAX_PER_IP = 30
    MAX_KEYS = 20_000

    def __init__(self):
        self._hits = {}
        self._lock = threading.Lock()

    @staticmethod
    def _keys(account):
        ip = request.remote_addr or '?'
        return (('cuenta', ip, str(account or '').strip().lower()[:200]), ('ip', ip))

    def _recent(self, key, now):
        hits = self._hits.get(key)
        if not hits:
            return 0
        while hits and now - hits[0] > self.WINDOW:
            hits.popleft()
        if not hits:
            del self._hits[key]
            return 0
        return len(hits)

    def blocked(self, account) -> bool:
        now = time.monotonic()
        with self._lock:
            cuenta, ip = self._keys(account)
            return (self._recent(cuenta, now) >= self.MAX_PER_ACCOUNT_IP
                    or self._recent(ip, now) >= self.MAX_PER_IP)

    def failed(self, account):
        now = time.monotonic()
        with self._lock:
            if len(self._hits) > self.MAX_KEYS:
                for key in list(self._hits):
                    self._recent(key, now)
            for key in self._keys(account):
                self._hits.setdefault(key, deque()).append(now)

    def succeeded(self, account):
        with self._lock:
            self._hits.pop(self._keys(account)[0], None)


login_limiter = LoginLimiter()


# --------------------------------------------------------------------------
# Controles por petición
# --------------------------------------------------------------------------

def _deny(status, message, code):
    if request.path.startswith('/api/') or request.is_json or request.method not in SAFE_METHODS:
        return jsonify({'success': False, 'ok': False, 'message': message,
                        'error': message, 'code': code}), status
    if status == 401:
        return redirect(url_for('auth.login'))
    return message, status


def _is_cross_site() -> bool:
    """El navegador envía Origin (o Referer) en las peticiones que modifican datos."""
    if request.headers.get('Sec-Fetch-Site') == 'cross-site':
        return True
    source = request.headers.get('Origin') or request.headers.get('Referer')
    if not source:
        return False  # clientes que no son navegadores: no hay cookies que abusar
    propios = {request.host.lower(), request.headers.get('X-Forwarded-Host', '').lower()}
    return urlsplit(source).netloc.lower() not in propios


def _claves_en_peticion():
    view_args = request.view_args or {}
    if view_args.get('clave_acceso'):
        yield view_args['clave_acceso']
    if request.path.startswith('/api/facturacion/') and request.is_json:
        data = request.get_json(silent=True)
        if isinstance(data, dict):
            for key in CLAVE_KEYS:
                if data.get(key) and data[key] != 'N/A':
                    yield data[key]


def _guard():
    endpoint = request.endpoint
    if endpoint is None:
        return None  # 404 / 405 normales

    es_publica = endpoint in PUBLIC_ENDPOINTS
    # La inscripción al torneo no usa sesión y puede servirse desde otro dominio.
    exenta_csrf = es_publica and endpoint.startswith('torneo40.')
    if request.method not in SAFE_METHODS and not exenta_csrf and _is_cross_site():
        return _deny(403, 'Origen de la petición no permitido', 'CSRF')

    if es_publica or request.method == 'OPTIONS':
        return None

    if not current_user.is_authenticated:
        return _deny(401, 'Usuario no autenticado. Por favor inicie sesión.', 'UNAUTHORIZED')

    if SUPERADMIN_PATHS.match(request.path) and not is_superadmin():
        return _deny(403, 'No autorizado', 'FORBIDDEN')

    for clave in _claves_en_peticion():
        if not isinstance(clave, str) or not CLAVE_RE.match(clave):
            return _deny(400, 'Clave de acceso inválida', 'BAD_REQUEST')
        # Una clave aún no guardada es normal al emitir; si existe, debe ser propia.
        if not is_superadmin() and not belongs_to_client(
                'facturas', 'clave_acceso', clave, missing_ok=True):
            return _deny(404, 'Factura no encontrada', 'NOT_FOUND')

    if not is_superadmin():
        for name, value in (request.view_args or {}).items():
            if name in OWNED_PARAMS and not belongs_to_client(*OWNED_PARAMS[name], value):
                return _deny(404, 'Registro no encontrado', 'NOT_FOUND')
    return None


# --------------------------------------------------------------------------
# Respuestas
# --------------------------------------------------------------------------

_INTERNAL_ERROR = re.compile(
    r'psycopg2|sqlalchemy|\[SQL:|Traceback|File "|object has no attribute'
    r'|is not defined|unexpected keyword|UndefinedTable|UndefinedColumn'
    r'|relation "|column "|postgres(?:ql)?://|Errno|No module named',
    re.IGNORECASE,
)


def _scrub(value):
    if isinstance(value, dict):
        return {k: _scrub(v) for k, v in value.items() if k != 'traceback'}
    if isinstance(value, list):
        return [_scrub(v) for v in value]
    if isinstance(value, str) and _INTERNAL_ERROR.search(value):
        return 'Error interno del servidor'
    return value


def _secure_response(resp):
    # Algunas rutas informan del fallo con código 200 y success=false
    if resp.is_json and (resp.status_code >= 400 or b'"success":false' in resp.get_data()[-40:].replace(b' ', b'')
                         or b'"success":false' in resp.get_data()[:40].replace(b' ', b'')):
        body = resp.get_json(silent=True)
        clean = _scrub(body)
        if clean != body:
            current_app.logger.error('Error en %s %s: %s', request.method, request.path, body)
            resp.set_data(current_app.json.dumps(clean))

    headers = resp.headers
    headers.setdefault('X-Content-Type-Options', 'nosniff')
    headers.setdefault('X-Frame-Options', 'SAMEORIGIN')
    headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
    # Las plantillas usan scripts y eventos en línea, así que no se restringe script-src.
    headers.setdefault('Content-Security-Policy',
                       "object-src 'none'; base-uri 'self'; "
                       "frame-ancestors 'self'; form-action 'self'")
    if request.is_secure:
        headers.setdefault('Strict-Transport-Security', 'max-age=31536000')
    if request.endpoint != 'static' and current_user.is_authenticated:
        headers.setdefault('Cache-Control', 'no-store')
    return resp


# --------------------------------------------------------------------------
# Inicialización
# --------------------------------------------------------------------------

def _secret_key() -> str:
    key = os.environ.get('SECRET_KEY', '')
    if len(key) >= 32 and key not in LEAKED_SECRETS:
        return key
    print('⚠️ SECRET_KEY no está definida, es corta o es una clave filtrada. '
          'Se usa una temporal: las sesiones se cerrarán en cada reinicio. '
          'Defínela con: python -c "import secrets; print(secrets.token_hex(32))"')
    return secrets.token_hex(32)


def init_security(app, production: bool) -> None:
    """Llamar justo después de crear LoginManager y antes de registrar rutas."""
    app.config.update(
        SECRET_KEY=_secret_key(),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE='Lax',
        SESSION_COOKIE_SECURE=production,
        REMEMBER_COOKIE_HTTPONLY=True,
        REMEMBER_COOKIE_SAMESITE='Lax',
        REMEMBER_COOKIE_SECURE=production,
        REMEMBER_COOKIE_DURATION=timedelta(days=14),
        MAX_CONTENT_LENGTH=20 * 1024 * 1024,
    )
    if production:
        # Railway pone un único proxy delante de la aplicación.
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)
    app.before_request(_guard)
    app.after_request(_secure_response)
