# blueprints/auth/routes.py
from flask import Blueprint, render_template, request, flash, redirect, url_for, session
from models.base import db, User
from werkzeug.security import check_password_hash
from datetime import datetime
from flask_login import login_user, logout_user, login_required, current_user

# Blueprint
auth_bp = Blueprint('auth', __name__, template_folder='../../templates/auth')

# En blueprints/auth/routes.py - función login
@auth_bp.route('/login', methods=['GET', 'POST'])
def login():
    # Si el usuario ya está autenticado, redirigirlo
    if current_user.is_authenticated:
        if current_user.role == 'superadmin':
            return redirect(url_for('superadmin.superadmin'))
        else:
            return redirect(url_for('dashboard.dashboard'))

    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        remember_me = bool(request.form.get('remember'))

        # Buscar usuario
        user = User.query.filter_by(username=username).first()

        # Validar usuario y contraseña
        if user and check_password_hash(user.password_hash, password):
            # 🔒 VERIFICAR SI EL USUARIO ESTÁ BLOQUEADO
            if user.is_blocked:
                flash('Usuario bloqueado. Contacte al administrador.', 'error')
                print(f"🚫 Intento de acceso de usuario BLOQUEADO: {username}")
                return render_template('login.html')
            
            # 🔒 VERIFICAR SI EL USUARIO ESTÁ ACTIVO
            if not user.is_active:
                flash('Usuario inactivo. Contacte al administrador.', 'error')
                print(f"🚫 Intento de acceso de usuario INACTIVO: {username}")
                return render_template('login.html')

            # Verificar que tenga cliente asignado (excepto superadmin)
            if user.client_id is None and user.role != 'superadmin':
                flash('Error: el usuario no tiene un cliente asignado.', 'error')
                return render_template('login.html')

            # Iniciar sesión
            login_user(user, remember=remember_me)

            # Guardar datos en sesión
            session['user_id'] = user.id
            session['client_id'] = user.client_id  # Puede ser None si es superadmin
            session['user_role'] = user.role

            # Actualizar último login
            user.last_login = datetime.utcnow()
            db.session.commit()

            flash('¡Inicio de sesión exitoso!', 'success')
            print(f"✅ Login exitoso: {user.username} (Rol: {user.role}, Bloqueado: {user.is_blocked}, Activo: {user.is_active})")

            # Redirigir según el rol
            if user.role == 'superadmin':
                return redirect(url_for('superadmin.superadmin'))
            else:
                return redirect(url_for('dashboard.dashboard'))

        else:
            flash('Usuario o contraseña incorrectos', 'error')

    # Renderizar el formulario de login si es GET o hay error
    return render_template('login.html')

# blueprints/auth.py - Agregar esta ruta
@auth_bp.route('/no-modules')
def no_modules():
    """Página para usuarios sin módulos asignados"""
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    
    from app import db
    from models import User, Client
    
    user = db.session.get(User, session['user_id'])
    client = None
    if 'client_id' in session:
        client = db.session.get(Client, session['client_id'])
    
    return render_template('auth/no_modules.html', 
                         user=user, 
                         client=client)
@auth_bp.route('/logout')
@login_required
def logout():
    """Cerrar sesión"""
    # Limpiar toda la sesión
    session.clear()
    logout_user()
    flash('Has cerrado sesión correctamente.', 'info')
    return redirect(url_for('auth.login'))

# Opcional: Ruta para perfil de usuario
@auth_bp.route('/profile')
@login_required
def profile():
    """Perfil del usuario actual"""
    return render_template('profile.html', user=current_user)

# Opcional: Ruta para cambiar contraseña
@auth_bp.route('/change-password', methods=['GET', 'POST'])
@login_required
def change_password():
    """Cambiar contraseña del usuario actual"""
    if request.method == 'POST':
        current_password = request.form.get('current_password')
        new_password = request.form.get('new_password')
        confirm_password = request.form.get('confirm_password')
        
        if not check_password_hash(current_user.password_hash, current_password):
            flash('La contraseña actual es incorrecta', 'error')
        elif new_password != confirm_password:
            flash('Las nuevas contraseñas no coinciden', 'error')
        else:
            # Actualizar contraseña (necesitarías implementar set_password_hash)
            from werkzeug.security import generate_password_hash
            current_user.password_hash = generate_password_hash(new_password)
            db.session.commit()
            flash('Contraseña actualizada correctamente', 'success')
            return redirect(url_for('auth.profile'))
    
    return render_template('change_password.html')
@auth_bp.route('/no-access')
def no_access():
    """Página para usuarios sin acceso al dashboard"""
    return render_template('auth/no_access.html')