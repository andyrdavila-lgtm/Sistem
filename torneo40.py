"""
torneo40.py
===========
Módulo para el Torneo Interno de 40 DGA (Durini & Guerrero Abogados).

Cubre:
  1. Inscripción individual ($5, descuento por rol de pagos opcional).
  2. Listado público de inscritos, consulta de pareja sorteada y contrincante.
  3. Sorteo aleatorio y auditable de parejas.
  4. Generación de llaves de eliminación directa y asignación de contrincantes.
  5. Registro de partidas (mejor de 2 de 3, a 40 puntos) y avance automático.
  6. Cálculo del pozo (70% primer lugar / 30% segundo lugar).

Todo se guarda en PostgreSQL.

Requisitos:  pip install psycopg2-binary
Conexión:    variable de entorno DATABASE_URL, por ejemplo
             postgresql://usuario:clave@localhost:5432/torneo40
"""

from __future__ import annotations

import math
import os
import random
import re
import secrets
from contextlib import contextmanager
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

import psycopg2
from psycopg2 import errors as pg_errors
from psycopg2.extras import RealDictCursor

# --------------------------------------------------------------------------
# Constantes (tomadas del formulario de inscripción)
# --------------------------------------------------------------------------

AREAS_PRACTICA = [
    "Datos Personales",
    "Derecho Tributario y Planificación Fiscal",
    "Derecho Laboral",
    "Derecho Inmobiliario",
    "Derecho Corporativo",
    "Derecho Administrativo",
    "Área de Propiedad Intelectual",
    "Contratación Pública",
    "Derecho de Familia",
    "Cobranza y Cartera",
    "Derecho Ambiental",
    "Derecho Bancario",
    "Resolución de Conflictos",
    "Derecho Constitucional",
    "Administración",
    "Multiserv",
]

# Equivalencias entre los value cortos del <select> y el nombre completo
AREA_ALIASES = {
    "datos personales": "Datos Personales",
    "tributario": "Derecho Tributario y Planificación Fiscal",
    "laboral": "Derecho Laboral",
    "inmobiliario": "Derecho Inmobiliario",
    "corporativo": "Derecho Corporativo",
    "administrativo": "Derecho Administrativo",
    "propiedad intelectual": "Área de Propiedad Intelectual",
    "contratacion publica": "Contratación Pública",
    "familia": "Derecho de Familia",
    "cobranza y cartera": "Cobranza y Cartera",
    "ambiental": "Derecho Ambiental",
    "bancario": "Derecho Bancario",
    "resolucion de conflictos": "Resolución de Conflictos",
    "constitucional": "Derecho Constitucional",
    "administracion": "Administración",
    "multiserv": "Multiserv",
}

FORMAS_PAGO = ("rol_pagos", "efectivo")

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _sin_tildes(texto: str) -> str:
    return (
        (texto or "")
        .strip()
        .lower()
        .replace("á", "a")
        .replace("é", "e")
        .replace("í", "i")
        .replace("ó", "o")
        .replace("ú", "u")
    )


_MAPA_AREAS = {
    **{_sin_tildes(a): a for a in AREAS_PRACTICA},
    **{_sin_tildes(k): v for k, v in AREA_ALIASES.items()},
}


def normalizar_area(area: str) -> Optional[str]:
    """Convierte el value corto o nombre completo al nombre oficial del área."""
    clave = _sin_tildes(area)
    if not clave:
        return None
    return _MAPA_AREAS.get(clave)


class TorneoError(Exception):
    """Error de reglas de negocio (inscripción cerrada, datos inválidos, etc.)."""


# --------------------------------------------------------------------------
# Esquema de base de datos
# --------------------------------------------------------------------------

SCHEMA = """
CREATE TABLE IF NOT EXISTS torneos (
    id                   SERIAL PRIMARY KEY,
    nombre               TEXT         NOT NULL,
    fecha                DATE,
    valor_inscripcion    NUMERIC(8,2) NOT NULL DEFAULT 5.00,
    pct_primero          NUMERIC(5,2) NOT NULL DEFAULT 70,
    pct_segundo          NUMERIC(5,2) NOT NULL DEFAULT 30,
    puntos_partida       INT          NOT NULL DEFAULT 40,
    partidas_para_ganar  INT          NOT NULL DEFAULT 2,
    estado               TEXT         NOT NULL DEFAULT 'inscripcion'
        CHECK (estado IN ('inscripcion','parejas_asignadas','en_curso','finalizado')),
    sorteo_semilla       TEXT,
    creado_en            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (pct_primero + pct_segundo <= 100)
);

CREATE TABLE IF NOT EXISTS equipos (
    id         SERIAL PRIMARY KEY,
    torneo_id  INT NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
    numero     INT NOT NULL,
    UNIQUE (torneo_id, numero)
);

CREATE TABLE IF NOT EXISTS jugadores (
    id               SERIAL PRIMARY KEY,
    torneo_id        INT  NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
    nombre_completo  TEXT NOT NULL,
    area_practica    TEXT NOT NULL,
    email            TEXT NOT NULL,
    forma_pago       TEXT NOT NULL CHECK (forma_pago IN ('rol_pagos','efectivo')),
    pago_confirmado  BOOLEAN NOT NULL DEFAULT FALSE,
    acepta_reglas    BOOLEAN NOT NULL CHECK (acepta_reglas),
    comentarios      TEXT,
    equipo_id        INT REFERENCES equipos(id) ON DELETE SET NULL,
    creado_en        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_jugadores_torneo_email
    ON jugadores (torneo_id, lower(email));
CREATE INDEX IF NOT EXISTS ix_jugadores_equipo ON jugadores (equipo_id);

CREATE TABLE IF NOT EXISTS partidos (
    id                    SERIAL PRIMARY KEY,
    torneo_id             INT NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
    ronda                 INT NOT NULL,          -- 1 = primera ronda
    posicion              INT NOT NULL,          -- posición dentro de la ronda
    equipo_a_id           INT REFERENCES equipos(id),
    equipo_b_id           INT REFERENCES equipos(id),
    ganador_id            INT REFERENCES equipos(id),
    siguiente_partido_id  INT REFERENCES partidos(id),
    siguiente_slot        CHAR(1) CHECK (siguiente_slot IN ('a','b')),
    es_bye                BOOLEAN NOT NULL DEFAULT FALSE,
    estado                TEXT NOT NULL DEFAULT 'esperando'
        CHECK (estado IN ('esperando','listo','finalizado')),
    UNIQUE (torneo_id, ronda, posicion)
);

CREATE TABLE IF NOT EXISTS partidas (
    id          SERIAL PRIMARY KEY,
    partido_id  INT NOT NULL REFERENCES partidos(id) ON DELETE CASCADE,
    numero      INT NOT NULL CHECK (numero BETWEEN 1 AND 5),
    puntos_a    INT NOT NULL CHECK (puntos_a >= 0),
    puntos_b    INT NOT NULL CHECK (puntos_b >= 0),
    ganador_id  INT NOT NULL REFERENCES equipos(id),
    jugada_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (partido_id, numero)
);

CREATE OR REPLACE VIEW v_equipos AS
SELECT e.id, e.torneo_id, e.numero,
       string_agg(j.nombre_completo, ' / ' ORDER BY j.nombre_completo) AS integrantes
FROM equipos e
LEFT JOIN jugadores j ON j.equipo_id = e.id
GROUP BY e.id;
"""


# --------------------------------------------------------------------------
# Funciones puras (sin base de datos, fáciles de probar)
# --------------------------------------------------------------------------

def orden_de_siembra(tamano: int) -> list[int]:
    """
    Orden estándar de llaves para un tamaño potencia de 2.
    Ej.: 8 -> [1, 8, 4, 5, 2, 7, 3, 6]. Cada par consecutivo es un cruce.
    Con esto, los 'byes' (descansos) nunca se enfrentan entre sí.
    """
    orden = [1]
    while len(orden) < tamano:
        total = len(orden) * 2 + 1
        orden = [x for s in orden for x in (s, total - s)]
    return orden


def armar_equipos(
    jugadores: list[dict],
    rng: random.Random,
    evitar_misma_area: bool = True,
    intentos: int = 500,
) -> list[list[dict]]:
    """
    Mezcla a los jugadores y los agrupa en parejas.
    - Si el número es impar, un equipo queda de 3 integrantes (trío).
    - Si evitar_misma_area=True, hace varios sorteos y se queda con el que
      tenga menos parejas del mismo área de práctica (el resultado sigue
      siendo aleatorio; sólo se descartan sorteos "malos").
    """
    if len(jugadores) < 4:
        raise TorneoError("Se necesitan al menos 4 jugadores para formar 2 parejas.")

    def costo(equipos: list[list[dict]]) -> int:
        c = 0
        for eq in equipos:
            for i in range(len(eq)):
                for j in range(i + 1, len(eq)):
                    if eq[i]["area_practica"] == eq[j]["area_practica"]:
                        c += 1
        return c

    mejor, mejor_costo = None, None
    for _ in range(intentos if evitar_misma_area else 1):
        orden = jugadores[:]
        rng.shuffle(orden)
        if len(orden) % 2:
            extra = orden.pop()
        else:
            extra = None
        equipos = [orden[i:i + 2] for i in range(0, len(orden), 2)]
        if extra is not None:
            equipos[-1].append(extra)  # trío
        c = costo(equipos)
        if mejor is None or c < mejor_costo:
            mejor, mejor_costo = equipos, c
        if c == 0:
            break
    return mejor


def _money(x: Decimal) -> Decimal:
    return x.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


# --------------------------------------------------------------------------
# Clase principal
# --------------------------------------------------------------------------

class Torneo40:
    def __init__(self, dsn: Optional[str] = None):
        raw_dsn = dsn or os.environ.get("DATABASE_URL")
        if not raw_dsn:
            raise RuntimeError("Define DATABASE_URL o pasa el dsn al constructor.")
        self.dsn = (
            raw_dsn
            .replace("postgresql+psycopg2://", "postgresql://")
            .replace("postgres://", "postgresql://")
        )

    # ---- conexión / transacciones -----------------------------------------

    @contextmanager
    def _tx(self):
        """Una transacción por operación: commit si todo sale bien, rollback si no."""
        conn = psycopg2.connect(self.dsn)
        try:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                yield cur
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def init_db(self) -> None:
        """Crea tablas y vista si no existen."""
        with self._tx() as cur:
            cur.execute(SCHEMA)

    # ---- torneos ---------------------------------------------------------

    def crear_torneo(
        self,
        nombre: str,
        fecha: Optional[str] = None,
        valor_inscripcion: float = 5.00,
        pct_primero: float = 70,
        pct_segundo: float = 30,
        puntos_partida: int = 40,
        partidas_para_ganar: int = 2,
    ) -> int:
        with self._tx() as cur:
            cur.execute(
                """INSERT INTO torneos (nombre, fecha, valor_inscripcion, pct_primero,
                                        pct_segundo, puntos_partida, partidas_para_ganar)
                   VALUES (%s,%s,%s,%s,%s,%s,%s) RETURNING id""",
                (nombre, fecha, valor_inscripcion, pct_primero, pct_segundo,
                 puntos_partida, partidas_para_ganar),
            )
            return cur.fetchone()["id"]

    def obtener_torneo(self, torneo_id: int) -> dict:
        with self._tx() as cur:
            cur.execute("SELECT * FROM torneos WHERE id=%s", (torneo_id,))
            t = cur.fetchone()
        if not t:
            raise TorneoError(f"No existe el torneo {torneo_id}.")
        return t

    def torneo_activo(self) -> Optional[dict]:
        """Torneo más reciente (el que se usa cuando no se indica torneo_id)."""
        with self._tx() as cur:
            cur.execute("SELECT * FROM torneos ORDER BY id DESC LIMIT 1")
            return cur.fetchone()

    def asegurar_torneo_activo(
        self,
        nombre_default: str = "Torneo Interno de 40 DGA",
    ) -> dict:
        """Devuelve el torneo activo o crea uno inicial automáticamente si no existe."""
        with self._tx() as cur:
            cur.execute("SELECT * FROM torneos ORDER BY id DESC LIMIT 1")
            t = cur.fetchone()
            if not t:
                cur.execute(
                    """INSERT INTO torneos (nombre, valor_inscripcion, pct_primero,
                                            pct_segundo, puntos_partida, partidas_para_ganar)
                       VALUES (%s, 5.00, 70, 30, 40, 2) RETURNING *""",
                    (nombre_default,),
                )
                t = cur.fetchone()
            return t

    # ---- inscripciones ----------------------------------------------------

    def inscribir_jugador(
        self,
        torneo_id: int,
        nombre_completo: str,
        area_practica: str,
        email: str,
        forma_pago: str = "efectivo",
        acepta_reglas: bool = False,
        comentarios: Optional[str] = None,
        dominio_email: Optional[str] = None,
    ) -> int:
        """
        Inscribe a un jugador individual. Devuelve el id del jugador.
        dominio_email: si lo indicas (ej. "dga.ec"), exige correo institucional.
        """
        nombre_completo = (nombre_completo or "").strip()
        email = (email or "").strip().lower()
        forma_pago = (forma_pago or "efectivo").strip().lower()

        if len(nombre_completo) < 3:
            raise TorneoError("El nombre completo es obligatorio.")

        area_normalizada = normalizar_area(area_practica)
        if not area_normalizada:
            raise TorneoError("Área de práctica no válida.")
        area_practica = area_normalizada

        if not _EMAIL_RE.match(email):
            raise TorneoError("Correo electrónico no válido.")
        if dominio_email and not email.endswith("@" + dominio_email.lower().lstrip("@")):
            raise TorneoError(f"Usa tu correo institucional (@{dominio_email}).")
        if forma_pago not in FORMAS_PAGO:
            raise TorneoError(f"Forma de pago inválida. Opciones: {FORMAS_PAGO}")
        if not acepta_reglas:
            raise TorneoError("Debes aceptar las reglas del torneo.")

        try:
            with self._tx() as cur:
                cur.execute("SELECT estado FROM torneos WHERE id=%s FOR SHARE", (torneo_id,))
                t = cur.fetchone()
                if not t:
                    raise TorneoError(f"No existe el torneo {torneo_id}.")
                if t["estado"] != "inscripcion":
                    raise TorneoError("Las inscripciones ya están cerradas.")
                cur.execute(
                    """INSERT INTO jugadores (torneo_id, nombre_completo, area_practica,
                                              email, forma_pago, acepta_reglas, comentarios)
                       VALUES (%s,%s,%s,%s,%s,TRUE,%s) RETURNING id""",
                    (torneo_id, nombre_completo, area_practica, email, forma_pago,
                     (comentarios or "").strip() or None),
                )
                return cur.fetchone()["id"]
        except pg_errors.UniqueViolation:
            raise TorneoError("Ese correo ya está inscrito en este torneo.")

    def confirmar_pago(self, jugador_id: int, confirmado: bool = True) -> None:
        with self._tx() as cur:
            cur.execute("UPDATE jugadores SET pago_confirmado=%s WHERE id=%s",
                        (confirmado, jugador_id))
            if cur.rowcount == 0:
                raise TorneoError(f"No existe el jugador {jugador_id}.")

    def cancelar_inscripcion(self, jugador_id: int) -> None:
        """Sólo mientras las inscripciones sigan abiertas."""
        with self._tx() as cur:
            cur.execute(
                """DELETE FROM jugadores j USING torneos t
                   WHERE j.id=%s AND t.id=j.torneo_id AND t.estado='inscripcion'""",
                (jugador_id,),
            )
            if cur.rowcount == 0:
                raise TorneoError("No se pudo cancelar (no existe o ya se cerró la inscripción).")

    def listar_jugadores(self, torneo_id: int) -> list[dict]:
        with self._tx() as cur:
            cur.execute(
                """SELECT j.*, e.numero AS equipo_numero
                   FROM jugadores j LEFT JOIN equipos e ON e.id = j.equipo_id
                   WHERE j.torneo_id=%s ORDER BY j.creado_en""",
                (torneo_id,),
            )
            return cur.fetchall()

    def listar_jugadores_publico(self, torneo_id: int) -> list[dict]:
        """Listado público de inscritos con su equipo y pareja (sin exponer correos)."""
        with self._tx() as cur:
            cur.execute(
                """SELECT j.id, j.nombre_completo, j.area_practica, j.forma_pago,
                          j.pago_confirmado, j.equipo_id, e.numero AS equipo_numero,
                          j.creado_en
                   FROM jugadores j
                   LEFT JOIN equipos e ON e.id = j.equipo_id
                   WHERE j.torneo_id = %s
                   ORDER BY j.creado_en ASC, j.id ASC""",
                (torneo_id,),
            )
            filas = cur.fetchall()

        por_equipo: dict[int, list[dict]] = {}
        for f in filas:
            if f["equipo_id"]:
                por_equipo.setdefault(f["equipo_id"], []).append(f)

        resultado = []
        for f in filas:
            item = dict(f)
            eq_id = f["equipo_id"]
            if eq_id and eq_id in por_equipo:
                item["pareja"] = [
                    m["nombre_completo"]
                    for m in por_equipo[eq_id]
                    if m["id"] != f["id"]
                ]
            else:
                item["pareja"] = []
            resultado.append(item)
        return resultado

    def listar_equipos(self, torneo_id: int) -> list[dict]:
        """Lista de parejas sorteadas con sus integrantes."""
        with self._tx() as cur:
            cur.execute(
                """SELECT e.id, e.numero, ve.integrantes,
                          COALESCE(
                              json_agg(
                                  json_build_object(
                                      'id', j.id,
                                      'nombre_completo', j.nombre_completo,
                                      'area_practica', j.area_practica,
                                      'pago_confirmado', j.pago_confirmado
                                  ) ORDER BY j.nombre_completo
                              ) FILTER (WHERE j.id IS NOT NULL),
                              '[]'::json
                          ) AS jugadores
                   FROM equipos e
                   LEFT JOIN jugadores j ON j.equipo_id = e.id
                   LEFT JOIN v_equipos ve ON ve.id = e.id
                   WHERE e.torneo_id = %s
                   GROUP BY e.id, e.numero, ve.integrantes
                   ORDER BY e.numero ASC""",
                (torneo_id,),
            )
            return cur.fetchall()

    # ---- sorteo de parejas ------------------------------------------------

    def sortear_parejas(
        self,
        torneo_id: int,
        evitar_misma_area: bool = True,
        semilla: Optional[str] = None,
    ) -> list[dict]:
        """
        Cierra inscripciones y asigna parejas al azar.
        La semilla se guarda en la BD: con ella el sorteo se puede reproducir
        y auditar. Devuelve la lista de equipos con sus integrantes.
        """
        semilla = semilla or secrets.token_hex(8)
        rng = random.Random(semilla)

        with self._tx() as cur:
            cur.execute("SELECT * FROM torneos WHERE id=%s FOR UPDATE", (torneo_id,))
            t = cur.fetchone()
            if not t:
                raise TorneoError(f"No existe el torneo {torneo_id}.")
            if t["estado"] != "inscripcion":
                raise TorneoError("El sorteo ya se realizó. Usa reiniciar_sorteo() si debes repetirlo.")

            # Orden fijo por id para que la misma semilla dé siempre el mismo resultado.
            cur.execute("SELECT id, nombre_completo, area_practica FROM jugadores "
                        "WHERE torneo_id=%s ORDER BY id", (torneo_id,))
            jugadores = cur.fetchall()
            equipos = armar_equipos(jugadores, rng, evitar_misma_area)

            resultado = []
            for numero, integrantes in enumerate(equipos, start=1):
                cur.execute("INSERT INTO equipos (torneo_id, numero) VALUES (%s,%s) RETURNING id",
                            (torneo_id, numero))
                equipo_id = cur.fetchone()["id"]
                cur.execute("UPDATE jugadores SET equipo_id=%s WHERE id = ANY(%s)",
                            (equipo_id, [j["id"] for j in integrantes]))
                resultado.append({
                    "equipo_id": equipo_id,
                    "numero": numero,
                    "integrantes": [j["nombre_completo"] for j in integrantes],
                })

            cur.execute("UPDATE torneos SET estado='parejas_asignadas', sorteo_semilla=%s WHERE id=%s",
                        (semilla, torneo_id))
        return resultado

    def reiniciar_sorteo(self, torneo_id: int) -> None:
        """Borra parejas y llaves y reabre inscripciones (sólo si no se jugó ninguna partida)."""
        with self._tx() as cur:
            cur.execute("SELECT 1 FROM torneos WHERE id=%s FOR UPDATE", (torneo_id,))
            if not cur.fetchone():
                raise TorneoError(f"No existe el torneo {torneo_id}.")
            cur.execute("""SELECT count(*) AS n FROM partidas pa
                           JOIN partidos p ON p.id = pa.partido_id WHERE p.torneo_id=%s""",
                        (torneo_id,))
            if cur.fetchone()["n"] > 0:
                raise TorneoError("Ya hay partidas registradas; no se puede reiniciar el sorteo.")
            cur.execute("DELETE FROM partidos WHERE torneo_id=%s", (torneo_id,))
            cur.execute("UPDATE jugadores SET equipo_id=NULL WHERE torneo_id=%s", (torneo_id,))
            cur.execute("DELETE FROM equipos WHERE torneo_id=%s", (torneo_id,))
            cur.execute("UPDATE torneos SET estado='inscripcion', sorteo_semilla=NULL WHERE id=%s",
                        (torneo_id,))

    # ---- llaves y contrincantes -------------------------------------------

    def generar_llaves(self, torneo_id: int) -> list[dict]:
        """
        Crea el cuadro de eliminación directa a partir de los equipos sorteados.
        Los contrincantes de la primera ronda se asignan al azar; si el número
        de equipos no es potencia de 2, algunos equipos descansan (bye) y pasan
        directo a la segunda ronda.
        """
        with self._tx() as cur:
            cur.execute("SELECT * FROM torneos WHERE id=%s FOR UPDATE", (torneo_id,))
            t = cur.fetchone()
            if not t:
                raise TorneoError(f"No existe el torneo {torneo_id}.")
            if t["estado"] != "parejas_asignadas":
                raise TorneoError("Primero debes sortear las parejas (y no generar llaves dos veces).")

            cur.execute("SELECT id FROM equipos WHERE torneo_id=%s ORDER BY numero", (torneo_id,))
            equipos = [r["id"] for r in cur.fetchall()]
            n = len(equipos)
            if n < 2:
                raise TorneoError("Se necesitan al menos 2 equipos.")

            # Los cruces usan la misma semilla del sorteo -> reproducible.
            rng = random.Random((t["sorteo_semilla"] or "") + ":llaves")
            rng.shuffle(equipos)  # equipos[0] = cabeza 1, etc.

            tamano = 1 << math.ceil(math.log2(n))
            rondas = int(math.log2(tamano))
            orden = orden_de_siembra(tamano)

            def equipo_de(seed: int) -> Optional[int]:
                return equipos[seed - 1] if seed <= n else None

            # Se insertan desde la final hacia la ronda 1 para conocer el "siguiente".
            ids: dict[tuple[int, int], int] = {}
            byes: list[dict] = []
            for r in range(rondas, 0, -1):
                for pos in range(1, tamano // (2 ** r) + 1):
                    sig_id = ids.get((r + 1, (pos + 1) // 2))
                    slot = ("a" if pos % 2 == 1 else "b") if sig_id else None
                    a = b = ganador = None
                    es_bye, estado = False, "esperando"
                    if r == 1:
                        a = equipo_de(orden[2 * pos - 2])
                        b = equipo_de(orden[2 * pos - 1])
                        if a and b:
                            estado = "listo"
                        else:  # bye: el equipo con pareja de cruce vacía pasa solo
                            es_bye, estado, ganador = True, "finalizado", a or b
                    cur.execute(
                        """INSERT INTO partidos (torneo_id, ronda, posicion, equipo_a_id, equipo_b_id,
                                                 ganador_id, siguiente_partido_id, siguiente_slot,
                                                 es_bye, estado)
                           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id""",
                        (torneo_id, r, pos, a, b, ganador, sig_id, slot, es_bye, estado),
                    )
                    pid = cur.fetchone()["id"]
                    ids[(r, pos)] = pid
                    if es_bye:
                        byes.append({"torneo_id": torneo_id, "ganador": ganador,
                                     "siguiente_partido_id": sig_id, "siguiente_slot": slot})

            for bye in byes:
                self._avanzar(cur, bye["torneo_id"], bye["siguiente_partido_id"],
                              bye["siguiente_slot"], bye["ganador"])

            cur.execute("UPDATE torneos SET estado='en_curso' WHERE id=%s", (torneo_id,))
        return self.listar_partidos(torneo_id)

    @staticmethod
    def _avanzar(cur, torneo_id: int, siguiente_id: Optional[int],
                 slot: Optional[str], equipo_id: int) -> None:
        """Mueve al ganador al siguiente cruce; si era la final, cierra el torneo."""
        if siguiente_id is None:
            cur.execute("UPDATE torneos SET estado='finalizado' WHERE id=%s", (torneo_id,))
            return
        col = "equipo_a_id" if slot == "a" else "equipo_b_id"
        cur.execute(f"UPDATE partidos SET {col}=%s WHERE id=%s "
                    "RETURNING equipo_a_id, equipo_b_id", (equipo_id, siguiente_id))
        r = cur.fetchone()
        if r["equipo_a_id"] and r["equipo_b_id"]:
            cur.execute("UPDATE partidos SET estado='listo' WHERE id=%s", (siguiente_id,))

    def listar_partidos(self, torneo_id: int, solo_listos: bool = False) -> list[dict]:
        """Cruces con nombres de los equipos. solo_listos=True -> los que ya se pueden jugar."""
        sql = """
            SELECT p.id, p.ronda, p.posicion, p.estado, p.es_bye,
                   p.equipo_a_id, ea.numero AS equipo_a_numero, ea.integrantes AS equipo_a,
                   p.equipo_b_id, eb.numero AS equipo_b_numero, eb.integrantes AS equipo_b,
                   p.ganador_id,
                   (SELECT count(*) FROM partidas x WHERE x.partido_id=p.id AND x.ganador_id=p.equipo_a_id) AS victorias_a,
                   (SELECT count(*) FROM partidas x WHERE x.partido_id=p.id AND x.ganador_id=p.equipo_b_id) AS victorias_b
            FROM partidos p
            LEFT JOIN v_equipos ea ON ea.id = p.equipo_a_id
            LEFT JOIN v_equipos eb ON eb.id = p.equipo_b_id
            WHERE p.torneo_id=%s {extra}
            ORDER BY p.ronda, p.posicion"""
        extra = "AND p.estado='listo'" if solo_listos else ""
        with self._tx() as cur:
            cur.execute(sql.format(extra=extra), (torneo_id,))
            return cur.fetchall()

    def contrincante_de(self, jugador_id: int) -> Optional[dict]:
        """Próximo cruce pendiente del equipo del jugador (pareja y rival)."""
        with self._tx() as cur:
            cur.execute("SELECT equipo_id FROM jugadores WHERE id=%s", (jugador_id,))
            j = cur.fetchone()
            if not j or not j["equipo_id"]:
                return None
            cur.execute(
                """SELECT p.id AS partido_id, p.ronda, p.estado,
                          CASE WHEN p.equipo_a_id=%(e)s THEN ea.integrantes ELSE eb.integrantes END AS mi_equipo,
                          CASE WHEN p.equipo_a_id=%(e)s THEN eb.integrantes ELSE ea.integrantes END AS rival
                   FROM partidos p
                   LEFT JOIN v_equipos ea ON ea.id = p.equipo_a_id
                   LEFT JOIN v_equipos eb ON eb.id = p.equipo_b_id
                   WHERE (p.equipo_a_id=%(e)s OR p.equipo_b_id=%(e)s) AND p.estado <> 'finalizado'
                   ORDER BY p.ronda LIMIT 1""",
                {"e": j["equipo_id"]},
            )
            return cur.fetchone()

    def mi_asignacion(
        self,
        torneo_id: int,
        email: Optional[str] = None,
        jugador_id: Optional[int] = None,
    ) -> dict:
        """Devuelve la inscripción de un jugador, su pareja sorteada y sus cruces."""
        with self._tx() as cur:
            if jugador_id is not None:
                cur.execute(
                    """SELECT j.id, j.nombre_completo, j.area_practica, j.forma_pago,
                              j.pago_confirmado, j.equipo_id, e.numero AS equipo_numero
                       FROM jugadores j
                       LEFT JOIN equipos e ON e.id = j.equipo_id
                       WHERE j.torneo_id = %s AND j.id = %s""",
                    (torneo_id, jugador_id),
                )
            elif email:
                cur.execute(
                    """SELECT j.id, j.nombre_completo, j.area_practica, j.forma_pago,
                              j.pago_confirmado, j.equipo_id, e.numero AS equipo_numero
                       FROM jugadores j
                       LEFT JOIN equipos e ON e.id = j.equipo_id
                       WHERE j.torneo_id = %s AND lower(j.email) = lower(%s)""",
                    (torneo_id, email.strip()),
                )
            else:
                raise TorneoError("Ingresa tu correo o selecciona tu inscripción.")

            jugador = cur.fetchone()
            if not jugador:
                raise TorneoError("No encontramos una inscripción con ese correo en este torneo.")

            pareja = []
            historial_cruces = []
            if jugador["equipo_id"]:
                cur.execute(
                    """SELECT id, nombre_completo, area_practica
                       FROM jugadores
                       WHERE equipo_id = %s AND id <> %s
                       ORDER BY nombre_completo""",
                    (jugador["equipo_id"], jugador["id"]),
                )
                pareja = cur.fetchall()

                cur.execute(
                    """SELECT p.id AS partido_id, p.ronda, p.posicion, p.estado, p.es_bye,
                              p.equipo_a_id, ea.numero AS equipo_a_numero, ea.integrantes AS equipo_a,
                              p.equipo_b_id, eb.numero AS equipo_b_numero, eb.integrantes AS equipo_b,
                              p.ganador_id,
                              (SELECT count(*) FROM partidas x WHERE x.partido_id = p.id AND x.ganador_id = p.equipo_a_id) AS victorias_a,
                              (SELECT count(*) FROM partidas x WHERE x.partido_id = p.id AND x.ganador_id = p.equipo_b_id) AS victorias_b
                       FROM partidos p
                       LEFT JOIN v_equipos ea ON ea.id = p.equipo_a_id
                       LEFT JOIN v_equipos eb ON eb.id = p.equipo_b_id
                       WHERE p.torneo_id = %s AND (p.equipo_a_id = %s OR p.equipo_b_id = %s)
                       ORDER BY p.ronda ASC, p.posicion ASC""",
                    (torneo_id, jugador["equipo_id"], jugador["equipo_id"]),
                )
                historial_cruces = cur.fetchall()

        proximo = self.contrincante_de(jugador["id"])
        return {
            "jugador": jugador,
            "pareja": pareja,
            "proximo_cruce": proximo,
            "cruces": historial_cruces,
        }

    # ---- resultados -------------------------------------------------------

    def registrar_partida(self, partido_id: int, puntos_a: int, puntos_b: int) -> dict:
        """
        Registra UNA partida (a 40 puntos) de un cruce. Cuando un equipo suma
        2 victorias, el cruce se cierra y el ganador avanza automáticamente.
        """
        with self._tx() as cur:
            cur.execute(
                """SELECT p.*, t.puntos_partida, t.partidas_para_ganar
                   FROM partidos p JOIN torneos t ON t.id = p.torneo_id
                   WHERE p.id=%s FOR UPDATE OF p""",
                (partido_id,),
            )
            p = cur.fetchone()
            if not p:
                raise TorneoError(f"No existe el cruce {partido_id}.")
            if p["estado"] != "listo":
                raise TorneoError("Este cruce no está listo para jugarse o ya terminó.")
            if puntos_a == puntos_b:
                raise TorneoError("No puede haber empate en una partida.")
            if max(puntos_a, puntos_b) < p["puntos_partida"]:
                raise TorneoError(f"El ganador debe llegar a {p['puntos_partida']} puntos.")

            ganador = p["equipo_a_id"] if puntos_a > puntos_b else p["equipo_b_id"]
            cur.execute("SELECT count(*) AS n FROM partidas WHERE partido_id=%s", (partido_id,))
            numero = cur.fetchone()["n"] + 1
            cur.execute(
                """INSERT INTO partidas (partido_id, numero, puntos_a, puntos_b, ganador_id)
                   VALUES (%s,%s,%s,%s,%s)""",
                (partido_id, numero, puntos_a, puntos_b, ganador),
            )

            cur.execute("SELECT ganador_id, count(*) AS n FROM partidas "
                        "WHERE partido_id=%s GROUP BY ganador_id", (partido_id,))
            victorias = {r["ganador_id"]: r["n"] for r in cur.fetchall()}
            va, vb = victorias.get(p["equipo_a_id"], 0), victorias.get(p["equipo_b_id"], 0)

            ganador_cruce = None
            if va >= p["partidas_para_ganar"]:
                ganador_cruce = p["equipo_a_id"]
            elif vb >= p["partidas_para_ganar"]:
                ganador_cruce = p["equipo_b_id"]

            if ganador_cruce:
                cur.execute("UPDATE partidos SET ganador_id=%s, estado='finalizado' WHERE id=%s",
                            (ganador_cruce, partido_id))
                self._avanzar(cur, p["torneo_id"], p["siguiente_partido_id"],
                              p["siguiente_slot"], ganador_cruce)

            return {
                "partido_id": partido_id,
                "numero_partida": numero,
                "victorias_a": va,
                "victorias_b": vb,
                "cruce_finalizado": ganador_cruce is not None,
                "ganador_id": ganador_cruce,
            }

    # ---- pozo y premios ---------------------------------------------------

    def calcular_pozo(self, torneo_id: int) -> dict:
        """
        Pozo = inscritos x valor. Se informa también lo ya confirmado
        (los descuentos por rol de pagos se confirman al cobrarse).
        """
        with self._tx() as cur:
            cur.execute("SELECT * FROM torneos WHERE id=%s", (torneo_id,))
            t = cur.fetchone()
            if not t:
                raise TorneoError(f"No existe el torneo {torneo_id}.")
            cur.execute(
                """SELECT count(*) AS inscritos,
                          count(*) FILTER (WHERE pago_confirmado) AS confirmados,
                          count(*) FILTER (WHERE forma_pago='rol_pagos') AS por_rol
                   FROM jugadores WHERE torneo_id=%s""",
                (torneo_id,),
            )
            c = cur.fetchone()
        valor = Decimal(t["valor_inscripcion"])
        total = _money(valor * c["inscritos"])
        return {
            "inscritos": c["inscritos"],
            "pagos_confirmados": c["confirmados"],
            "inscritos_por_rol_de_pagos": c["por_rol"],
            "total_pozo": total,
            "recaudado_confirmado": _money(valor * c["confirmados"]),
            "premio_primer_lugar": _money(total * Decimal(t["pct_primero"]) / 100),
            "premio_segundo_lugar": _money(total * Decimal(t["pct_segundo"]) / 100),
        }

    def resultados_finales(self, torneo_id: int) -> dict:
        """Campeón, subcampeón y premios (disponible cuando termina la final)."""
        with self._tx() as cur:
            cur.execute(
                """SELECT p.ganador_id, p.equipo_a_id, p.equipo_b_id
                   FROM partidos p WHERE p.torneo_id=%s
                   ORDER BY p.ronda DESC LIMIT 1""",
                (torneo_id,),
            )
            final = cur.fetchone()
            if not final or not final["ganador_id"]:
                raise TorneoError("La final aún no se ha jugado.")
            sub_id = (final["equipo_b_id"] if final["ganador_id"] == final["equipo_a_id"]
                      else final["equipo_a_id"])
            cur.execute("SELECT id, numero, integrantes FROM v_equipos WHERE id = ANY(%s)",
                        ([final["ganador_id"], sub_id],))
            eq = {r["id"]: r for r in cur.fetchall()}
        pozo = self.calcular_pozo(torneo_id)
        return {
            "campeon": eq[final["ganador_id"]],
            "premio_campeon": pozo["premio_primer_lugar"],
            "subcampeon": eq[sub_id],
            "premio_subcampeon": pozo["premio_segundo_lugar"],
        }


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1 and sys.argv[1] == "init":
        Torneo40().init_db()
        print("Tablas creadas / verificadas.")
    else:
        print("Uso: python torneo40.py init   (requiere DATABASE_URL)")
