from flask import Blueprint

# Crear el blueprint
clients_bp = Blueprint('clients', __name__)

from . import routes
