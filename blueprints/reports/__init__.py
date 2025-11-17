from flask import Blueprint

# Crear el blueprint
reports_bp = Blueprint('reports', __name__)

from . import routes
