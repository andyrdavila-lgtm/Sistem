from flask import Blueprint

dashboard_bp = Blueprint('dashboard', __name__, template_folder='templates')

# Importar rutas DESPUÉS de definir el blueprint
from . import routes
