from flask import Blueprint

# Crear el blueprint
superadmin_bp = Blueprint('superadmin', __name__)

from . import routes
