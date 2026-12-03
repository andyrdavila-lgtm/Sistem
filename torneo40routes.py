"""
torneo40_routes.py
==================
Conecta torneo40.py con tu app Flask mediante un Blueprint.
En app.py sólo se agregan dos líneas:

    from torneo40_routes import init_torneo40
    init_torneo40(app)

Variables de entorno (Railway -> Variables):
    TORNEO40_ADMIN_TOKEN   Clave para las rutas de administración (OBLIGATORIA
                           si quieres usar /admin/*; sin ella quedan desactivadas).
    TORNEO40_DATABASE_URL  (opcional) Otra base de datos. Por defecto usa la
                           misma de tu app (SQLALCHEMY_DATABASE_URI).
    TORNEO40_CORS_ORIGIN   (opcional) Origen permitido si el formulario está en
                           otro dominio, p. ej. https://adcompanyglobal.com

Rutas públicas (prefijo /api/torneo40):
    GET  /areas              Áreas de práctica para el <select>
    POST /inscripcion        Inscribir jugador (JSON)
    GET  /estado             Estado, inscritos y pozo
    GET  /llaves             Cruces y contrincantes
    GET  /resultados         Campeón y subcampeón (cuando termine la final)

Rutas de administración (header  X-Admin-Token: <TORNEO40_ADMIN_TOKEN>):
    POST /admin/torneo                       Crear torneo
    GET  /admin/jugadores                    Lista de inscritos (con correos)
    POST /admin/jugadores/<id>/pago          Confirmar pago  {"confirmado": true}
    POST /admin/sorteo                       Sortear parejas
    POST /admin/llaves                       Generar llaves y contrincantes
    POST /admin/partidos/<id>/partida        Registrar partida {"puntos_a":40,"puntos_b":31}
    POST /admin/reiniciar                    Reabrir inscripciones (si no hay partidas)
"""

import hmac
import os
from datetime import date, datetime
from decimal import Decimal
from functools import wraps

from flask import Blueprint, current_app, jsonify, request

from torneo40 import AREAS_PRACTICA, Torneo40, TorneoError

torneo_bp = Blueprint("torneo40", __name__, url_prefix="/api/torneo40")


# --------------------------------------------------------------------------
# Utilidades
# --------------------------------------------------------------------------

def _t40() -> Torneo40:
    return current_app.extensions["torneo40"]


def _clean(obj):
    """Convierte Decimal / fechas a tipos JSON."""
    if isinstance(obj, Decimal):
        return float(obj)
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    if isinstance(obj, dict):
        return {k: _clean(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_clean(v) for v in obj]
    return obj


def _ok(data=None, status=200):
    return jsonify(_clean({"ok": True, "data": data})), status


def _fail(msg, status=400):
    return jsonify({"ok": False, "error": msg}), status


def _torneo_id() -> int:
    """torneo_id del JSON o de la URL; si no viene, el torneo más reciente."""
    body = request.get_json(silent=True) or {}
    tid = body.get("torneo_id") or request.args.get("torneo_id")
    if tid:
        return int(tid)
    t = _t40().torneo_activo()
    if not t:
        raise TorneoError("Aún no hay ningún torneo creado.")
    return t["id"]


def admin_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        esperado = os.environ.get("TORNEO40_ADMIN_TOKEN")
        if not esperado:
            return _fail("Administración desactivada: define TORNEO40_ADMIN_TOKEN.", 503)
        recibido = request.headers.get("X-Admin-Token", "")
        if not hmac.compare_digest(recibido, esperado):
            return _fail("No autorizado.", 401)
        return fn(*args, **kwargs)
    return wrapper


@torneo_bp.errorhandler(TorneoError)
def _error_negocio(e):
    return _fail(str(e), 400)


@torneo_bp.errorhandler(Exception)
def _error_inesperado(e):
    current_app.logger.exception("Error en torneo40")
    return _fail("Error interno del servidor.", 500)


@torneo_bp.after_request
def _cors(resp):
    origen = os.environ.get("TORNEO40_CORS_ORIGIN")
    if origen:
        resp.headers["Access-Control-Allow-Origin"] = origen
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type, X-Admin-Token"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return resp


@torneo_bp.route("/<path:_>", methods=["OPTIONS"])
def _preflight(_):
    return "", 204


# --------------------------------------------------------------------------
# Rutas públicas
# --------------------------------------------------------------------------

@torneo_bp.get("/areas")
def areas():
    return _ok(AREAS_PRACTICA)


@torneo_bp.post("/inscripcion")
def inscripcion():
    d = request.get_json(silent=True) or {}
    jugador_id = _t40().inscribir_jugador(
        torneo_id=_torneo_id(),
        nombre_completo=d.get("nombre_completo", ""),
        area_practica=d.get("area_practica", ""),
        email=d.get("email", ""),
        forma_pago="rol_pagos" if d.get("descuento_rol_pagos") else d.get("forma_pago", "efectivo"),
        acepta_reglas=bool(d.get("acepta_reglas")),
        comentarios=d.get("comentarios"),
        dominio_email=os.environ.get("TORNEO40_DOMINIO_EMAIL"),  # opcional, ej. "dga.ec"
    )
    return _ok({"jugador_id": jugador_id,
                "mensaje": "Inscripción confirmada. Tu pareja se asignará por sorteo."}, 201)


@torneo_bp.get("/estado")
def estado():
    tid = _torneo_id()
    t = _t40().obtener_torneo(tid)
    pozo = _t40().calcular_pozo(tid)
    return _ok({"torneo": {"id": t["id"], "nombre": t["nombre"], "fecha": t["fecha"],
                           "estado": t["estado"]},
                "inscritos": pozo["inscritos"],
                "pozo": pozo["total_pozo"],
                "premio_primer_lugar": pozo["premio_primer_lugar"],
                "premio_segundo_lugar": pozo["premio_segundo_lugar"]})


@torneo_bp.get("/llaves")
def llaves():
    return _ok(_t40().listar_partidos(_torneo_id()))


@torneo_bp.get("/resultados")
def resultados():
    return _ok(_t40().resultados_finales(_torneo_id()))


# --------------------------------------------------------------------------
# Rutas de administración
# --------------------------------------------------------------------------

@torneo_bp.post("/admin/torneo")
@admin_required
def admin_crear_torneo():
    d = request.get_json(silent=True) or {}
    if not d.get("nombre"):
        raise TorneoError("El nombre del torneo es obligatorio.")
    tid = _t40().crear_torneo(
        nombre=d["nombre"],
        fecha=d.get("fecha"),
        valor_inscripcion=d.get("valor_inscripcion", 5.00),
        pct_primero=d.get("pct_primero", 70),
        pct_segundo=d.get("pct_segundo", 30),
    )
    return _ok({"torneo_id": tid}, 201)


@torneo_bp.get("/admin/jugadores")
@admin_required
def admin_jugadores():
    return _ok(_t40().listar_jugadores(_torneo_id()))


@torneo_bp.post("/admin/jugadores/<int:jugador_id>/pago")
@admin_required
def admin_pago(jugador_id):
    d = request.get_json(silent=True) or {}
    _t40().confirmar_pago(jugador_id, bool(d.get("confirmado", True)))
    return _ok({"jugador_id": jugador_id})


@torneo_bp.post("/admin/sorteo")
@admin_required
def admin_sorteo():
    d = request.get_json(silent=True) or {}
    equipos = _t40().sortear_parejas(
        _torneo_id(),
        evitar_misma_area=bool(d.get("evitar_misma_area", True)),
        semilla=d.get("semilla"),
    )
    return _ok(equipos)


@torneo_bp.post("/admin/llaves")
@admin_required
def admin_llaves():
    return _ok(_t40().generar_llaves(_torneo_id()))


@torneo_bp.post("/admin/partidos/<int:partido_id>/partida")
@admin_required
def admin_partida(partido_id):
    d = request.get_json(silent=True) or {}
    try:
        pa, pb = int(d["puntos_a"]), int(d["puntos_b"])
    except (KeyError, TypeError, ValueError):
        raise TorneoError("Envía puntos_a y puntos_b como números enteros.")
    return _ok(_t40().registrar_partida(partido_id, pa, pb))


@torneo_bp.post("/admin/reiniciar")
@admin_required
def admin_reiniciar():
    _t40().reiniciar_sorteo(_torneo_id())
    return _ok({"mensaje": "Sorteo reiniciado; inscripciones reabiertas."})


# --------------------------------------------------------------------------
# Punto de entrada para app.py
# --------------------------------------------------------------------------

def init_torneo40(app, dsn: str = None, crear_tablas: bool = True) -> None:
    """Registra el Blueprint y (opcionalmente) crea las tablas del torneo."""
    dsn = (dsn
           or os.environ.get("TORNEO40_DATABASE_URL")
           or app.config["SQLALCHEMY_DATABASE_URI"])
    # psycopg2 no entiende "postgresql+psycopg2://" ni "postgres://"
    dsn = dsn.replace("postgresql+psycopg2://", "postgresql://") \
             .replace("postgres://", "postgresql://")

    t40 = Torneo40(dsn)
    app.extensions["torneo40"] = t40

    if crear_tablas:
        try:
            t40.init_db()
            print("✅ Torneo40: tablas verificadas")
        except Exception as e:  # no tumbar la app si falla
            print(f"⚠️ Torneo40: no se pudieron crear las tablas: {e}")

    app.register_blueprint(torneo_bp)
    print("✅ Torneo40: rutas /api/torneo40/* registradas")
