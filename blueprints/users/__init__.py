from flask import Blueprint

# Crear el blueprint
users_bp = Blueprint('users', __name__)

from . import routes
