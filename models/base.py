# models/base.py - VERSIÓN CORREGIDA PARA POSTGRESQL
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from flask_login import UserMixin 
from datetime import datetime, timedelta
from sqlalchemy import func, text
from sqlalchemy.dialects.postgresql import JSONB
import json

db = SQLAlchemy()

def calcular_mora_automatica():
    """Función para calcular mora automáticamente para todos los préstamos vencidos"""
    try:
        hoy = datetime.utcnow().date()
        prestamos_vencidos = Loan.query.filter(
            Loan.next_due_date < hoy,
            Loan.status.in_(['Al día', 'active', 'Al dia']),
            Loan.outstanding_balance > 0
        ).all()
        
        for prestamo in prestamos_vencidos:
            calcular_mora_prestamo(prestamo.id)
            
        db.session.commit()
        return True
    except Exception as e:
        db.session.rollback()
        print(f"Error calculando mora automática: {str(e)}")
        return False

def calcular_mora_prestamo(loan_id):
    """Calcular mora para un préstamo específico"""
    try:
        prestamo = Loan.query.get(loan_id)
        if not prestamo or prestamo.outstanding_balance <= 0:
            return False
            
        hoy = datetime.utcnow().date()
        
        if prestamo.next_due_date and prestamo.next_due_date < hoy:
            dias_mora = (hoy - prestamo.next_due_date).days - 5
            dias_mora = max(0, dias_mora)
            
            if dias_mora > 0:
                tasa_mora = float(prestamo.tasa_mora or 0.001)
                interes_mora_diario = float(prestamo.outstanding_balance) * tasa_mora
                interes_mora_acumulado = interes_mora_diario * dias_mora
                
                prestamo.dias_mora = dias_mora
                prestamo.interes_mora_acumulado = interes_mora_acumulado
                prestamo.status = 'En mora'
                prestamo.fecha_ultimo_calculo = hoy
                
                cargo_existente = LoanCharge.query.filter_by(
                    loan_id=prestamo.id,
                    charge_type='mora',
                    applied_date=hoy
                ).first()
                
                if not cargo_existente:
                    nuevo_cargo = LoanCharge(
                        loan_id=prestamo.id,
                        charge_type='mora',
                        amount=interes_mora_acumulado,
                        applied_date=hoy,
                        description=f'Interés por mora - {dias_mora} días'
                    )
                    db.session.add(nuevo_cargo)
                
                return True
        
        return False
        
    except Exception as e:
        print(f"Error calculando mora para préstamo {loan_id}: {str(e)}")
        return False

# =============================================
# MODELOS CORREGIDOS PARA POSTGRESQL
# =============================================

class BusinessType(db.Model):
    __tablename__ = 'business_types'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), nullable=False, unique=True)
    description = db.Column(db.String(200))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    clients = db.relationship('Client', back_populates='business_type')

class Client(db.Model):
    __tablename__ = 'clients'
    
    id = db.Column(db.Integer, primary_key=True)
    business_name = db.Column(db.String(255), nullable=False)
    owner_names = db.Column(db.String(255), nullable=False)
    owner_email = db.Column(db.String(255), nullable=False)
    owner_phone = db.Column(db.String(50))
    monthly_amount = db.Column(db.Numeric(10, 2), default=0.00)
    currency = db.Column(db.String(3), default='USD')
    payment_method = db.Column(db.String(50))
    last_payment_date = db.Column(db.DateTime)
    next_payment_date = db.Column(db.DateTime)
    business_type_id = db.Column(db.Integer, db.ForeignKey('business_types.id'))
    subscription_plan = db.Column(db.String(50), default='basic')
    subscription_status = db.Column(db.String(50), default='active')
    subscription_start = db.Column(db.DateTime)
    subscription_end = db.Column(db.DateTime)
    max_users = db.Column(db.Integer, default=5)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    business_type = db.relationship('BusinessType', back_populates='clients')
    users = db.relationship('User', back_populates='client', cascade='all, delete-orphan')
    
    def __repr__(self):
        return f'<Client {self.business_name}>'

class User(db.Model, UserMixin):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.Text, nullable=True)  # ✅ Coincide con BD: text, nullable
    email = db.Column(db.Text, nullable=False)    # ✅ Coincide con BD: text
    password_hash = db.Column(db.Text, nullable=True)  # ✅ Coincide con BD: text, nullable
    full_name = db.Column(db.Text)                # ✅ Coincide con BD: text
    phone = db.Column(db.Text)                    # ✅ Coincide con BD: text
    role = db.Column(db.Text, default='user')     # ✅ Coincide con BD: text
    is_active = db.Column(db.Boolean, default=True)
    is_blocked = db.Column(db.Boolean, default=False)
    last_login = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'))
    department = db.Column(db.Text)               # ✅ Coincide con BD: text
    name = db.Column(db.Text)                     # ✅ Coincide con BD: text
    address = db.Column(db.Text)                  # ✅ Coincide con BD: text
    
    # Relaciones
    client = db.relationship('Client', back_populates='users')
    
    def __init__(self, **kwargs):
        # Asegurar que username tenga un valor por defecto si no se proporciona
        if 'username' not in kwargs or not kwargs['username']:
            kwargs['username'] = kwargs.get('email', '')
        super().__init__(**kwargs)
    
    # Métodos para Flask-Login
    @property
    def is_authenticated(self):
        return True
        
    @property
    def is_active(self):
        return not self.is_blocked and self._is_active
    
    @property
    def is_anonymous(self):
        return False
    
    def get_id(self):
        return str(self.id)
    
    def set_password(self, password):
        """Hash y guarda la contraseña"""
        if password:
            self.password_hash = generate_password_hash(password)
        else:
            self.password_hash = None
    
    def check_password(self, password):
        """Verifica la contraseña"""
        if not self.password_hash or not password:
            return False
        return check_password_hash(self.password_hash, password)
    
    def update_login_info(self):
        """Actualiza la información de último login"""
        self.last_login = datetime.utcnow()
        db.session.commit()
    
    def to_dict(self):
        """Convierte el usuario a diccionario para JSON"""
        return {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'full_name': self.full_name,
            'phone': self.phone,
            'role': self.role,
            'is_active': self.is_active,
            'is_blocked': self.is_blocked,
            'last_login': self.last_login.isoformat() if self.last_login else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'client_id': self.client_id,
            'department': self.department,
            'name': self.name,
            'address': self.address
        }
    
    @classmethod
    def create_user(cls, email, full_name, role, password=None, **kwargs):
        """Método de clase para crear usuarios de forma segura"""
        # Verificar si el usuario ya existe
        if cls.query.filter_by(email=email).first():
            raise ValueError("El email ya está registrado")
        
        # Generar username si no se proporciona
        username = kwargs.get('username')
        if not username:
            username = email
        
        # Crear instancia
        user = cls(
            username=username,
            email=email,
            full_name=full_name,
            role=role,
            **kwargs
        )
        
        # Establecer contraseña
        if password:
            user.set_password(password)
        else:
            # Generar contraseña temporal
            import secrets
            import string
            alphabet = string.ascii_letters + string.digits
            temp_password = ''.join(secrets.choice(alphabet) for i in range(12))
            user.set_password(temp_password)
        
        return user
    
    def update_user(self, **kwargs):
        """Actualizar usuario de forma segura"""
        for key, value in kwargs.items():
            if hasattr(self, key) and key not in ['id', 'password_hash']:
                setattr(self, key, value)
        
        self.updated_at = datetime.utcnow()
    
    def block_user(self):
        """Bloquear usuario"""
        self.is_blocked = True
        self.is_active = False
        self.updated_at = datetime.utcnow()
    
    def unblock_user(self):
        """Desbloquear usuario"""
        self.is_blocked = False
        self.is_active = True
        self.updated_at = datetime.utcnow()
    
    def __repr__(self):
        return f'<User {self.username} ({self.email})>'
class Module(db.Model):
    __tablename__ = 'modules'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False, unique=True)
    display_name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    icon = db.Column(db.String(100))
    route = db.Column(db.String(200))
    category = db.Column(db.String(50))
    is_active = db.Column(db.Boolean, default=True)
    is_core = db.Column(db.Boolean, default=False)
    price_tier = db.Column(db.String(20), default='basic')
    template = db.Column(db.String(100))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def __repr__(self):
        return f'<Module {self.name}>'

class UserModule(db.Model):
    __tablename__ = 'user_modules'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    module_id = db.Column(db.Integer, db.ForeignKey('modules.id'), nullable=False)
    can_view = db.Column(db.Boolean, default=True)
    can_edit = db.Column(db.Boolean, default=False)
    can_delete = db.Column(db.Boolean, default=False)
    can_manage = db.Column(db.Boolean, default=False)
    is_active = db.Column(db.Boolean, default=True)
    assigned_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    __table_args__ = (db.UniqueConstraint('user_id', 'module_id', name='unique_user_module'),)

class ClientModuleAssignment(db.Model):
    __tablename__ = 'client_module_assignments'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    module_id = db.Column(db.Integer, db.ForeignKey('modules.id'), nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    assigned_at = db.Column(db.DateTime, default=datetime.utcnow)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('module_assignments', lazy=True, cascade='all, delete-orphan'))
    module = db.relationship('Module', backref=db.backref('client_assignments', lazy=True))
    
    def __repr__(self):
        return f'<ClientModuleAssignment client:{self.client_id} module:{self.module_id}>'

class ClientModule(db.Model):
    __tablename__ = 'client_modules'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    module_id = db.Column(db.Integer, db.ForeignKey('modules.id'), nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    assigned_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('client_modules', lazy=True, cascade='all, delete-orphan'))
    module = db.relationship('Module', backref=db.backref('client_modules', lazy=True, cascade='all, delete-orphan'))
    
    def __repr__(self):
        return f'<ClientModule client_id={self.client_id} module_id={self.module_id}>'

class Subclient(db.Model):
    __tablename__ = 'subclients'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    business_name = db.Column(db.String(200), nullable=False)
    contact_name = db.Column(db.String(100))
    contact_email = db.Column(db.String(100))
    contact_phone = db.Column(db.String(20))
    address = db.Column(db.Text)
    business_type = db.Column(db.String(50))
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    parent_client = db.relationship('Client', backref=db.backref('subclients', lazy=True))

# =============================================
# MÓDULO DE FINANZAS - CORREGIDO
# =============================================

class FinanceCustomer(db.Model):
    __tablename__ = 'finance_customers'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    name = db.Column(db.String(255), nullable=False)
    identification = db.Column(db.String(50), nullable=False)
    phone = db.Column(db.String(20))
    email = db.Column(db.String(255))
    address = db.Column(db.Text)
    status = db.Column(db.String(20), default='active')
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('finance_customers', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])

class SavingsAccount(db.Model):
    __tablename__ = 'savings_accounts'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('finance_customers.id'), nullable=False)
    account_number = db.Column(db.String(50), unique=True, nullable=False)
    account_type = db.Column(db.String(50), nullable=False)
    opening_date = db.Column(db.Date, nullable=False)
    current_balance = db.Column(db.Numeric(15, 2), default=0.00)
    interest_rate = db.Column(db.Numeric(5, 2), default=0.00)
    accumulated_interest = db.Column(db.Numeric(15, 2), default=0.00)
    status = db.Column(db.String(20), default='active')
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('savings_accounts', lazy=True))
    customer = db.relationship('FinanceCustomer', backref=db.backref('savings_accounts', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])

class Loan(db.Model):
    __tablename__ = 'loans'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('finance_customers.id'), nullable=False)
    loan_number = db.Column(db.String(50), unique=True, nullable=False)
    original_amount = db.Column(db.Numeric(15, 2), nullable=False)
    outstanding_balance = db.Column(db.Numeric(15, 2), nullable=False)
    interest_rate = db.Column(db.Numeric(5, 2), nullable=False)
    term_months = db.Column(db.Integer, nullable=False)
    disbursement_date = db.Column(db.Date, nullable=False)
    guarantee_type = db.Column(db.String(50), nullable=False)
    next_due_date = db.Column(db.Date)
    cuotas_pagadas = db.Column(db.Integer, default=0)
    status = db.Column(db.String(20), default='active')
    description = db.Column(db.Text)
    monthly_payment = db.Column(db.Numeric(15, 2), default=0.00)
    total_interest = db.Column(db.Numeric(15, 2), default=0.00)
    total_amount = db.Column(db.Numeric(15, 2), default=0.00)
    tasa_mora = db.Column(db.Numeric(5, 4), default=0.0010)
    cargos_adicionales = db.Column(db.Numeric(15, 2), default=0.00)
    unidad_tiempo = db.Column(db.String(20), default='diario')
    frecuencia_mora = db.Column(db.String(20), default='diario')
    dias_mora = db.Column(db.Integer, default=0)
    interes_mora_acumulado = db.Column(db.Numeric(15, 2), default=0.00)
    fecha_ultimo_pago = db.Column(db.Date)
    fecha_ultimo_calculo = db.Column(db.Date)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('loans', lazy=True))
    customer = db.relationship('FinanceCustomer', backref=db.backref('loans', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])

class LoanCharge(db.Model):
    __tablename__ = 'loan_charges'
    
    id = db.Column(db.Integer, primary_key=True)
    loan_id = db.Column(db.Integer, db.ForeignKey('loans.id'), nullable=False)
    charge_type = db.Column(db.String(50), nullable=False)
    amount = db.Column(db.Numeric(15, 2), nullable=False)
    applied_date = db.Column(db.Date, nullable=False)
    description = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    loan = db.relationship('Loan', backref=db.backref('charges', lazy=True))
    
    def __repr__(self):
        return f'<LoanCharge {self.charge_type} {self.amount}>'

class Transaction(db.Model):
    __tablename__ = 'transactions'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('finance_customers.id'), nullable=False)
    transaction_type = db.Column(db.String(50), nullable=False)
    concept = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Numeric(15, 2), nullable=False)
    balance_after = db.Column(db.Numeric(15, 2))
    transaction_date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(20), default='completed')
    related_entity_id = db.Column(db.Integer)
    related_entity_type = db.Column(db.String(50))
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('transactions', lazy=True))
    customer = db.relationship('FinanceCustomer', backref=db.backref('transactions', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])

class Payment(db.Model):
    __tablename__ = 'payments'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    loan_id = db.Column(db.Integer, db.ForeignKey('loans.id'), nullable=False)
    amount = db.Column(db.Numeric(15, 2), nullable=False)
    payment_date = db.Column(db.Date, nullable=False)
    payment_method = db.Column(db.String(50), nullable=False)
    description = db.Column(db.Text)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('payments', lazy=True))
    loan = db.relationship('Loan', backref=db.backref('payments', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])

# =============================================
# MÓDULO DE INVENTARIO Y PRODUCTOS
# =============================================

class ProductCategory(db.Model):
    __tablename__ = 'product_categories'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('product_categories', lazy=True))
    
    def __repr__(self):
        return f'<ProductCategory {self.name}>'

class Product(db.Model):
    __tablename__ = 'products'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    name = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text)
    price = db.Column(db.Numeric(10, 2), nullable=False, default=0.00)
    stock = db.Column(db.Integer, default=0)
    image_url = db.Column(db.String(500))
    category = db.Column(db.String(100))
    low_stock_threshold = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('products', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])
    
    def __repr__(self):
        return f'<Product {self.name}>'

class InventoryAdjustment(db.Model):
    __tablename__ = 'inventory_adjustments'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    adjustment_type = db.Column(db.String(50), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    reason = db.Column(db.Text, nullable=False)
    notes = db.Column(db.Text)
    adjusted_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('inventory_adjustments', lazy=True))
    product = db.relationship('Product', backref=db.backref('inventory_adjustments', lazy=True))
    adjuster = db.relationship('User', foreign_keys=[adjusted_by])
    
    def __repr__(self):
        return f'<InventoryAdjustment {self.adjustment_type} {self.quantity}>'

# =============================================
# MÓDULO DE MENÚ DIGITAL Y PEDIDOS - CORREGIDO
# =============================================

class DigitalMenu(db.Model):
    __tablename__ = 'digital_menus'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    name = db.Column(db.String(100), nullable=False, default='Menú Principal')
    description = db.Column(db.Text)
    theme_settings = db.Column(JSONB)  # CORREGIDO: JSONB para PostgreSQL
    layout_type = db.Column(db.String(50), default='grid')
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('digital_menus', lazy=True))
    
    def __repr__(self):
        return f'<DigitalMenu {self.name}>'

class MenuSection(db.Model):
    __tablename__ = 'menu_sections'
    
    id = db.Column(db.Integer, primary_key=True)
    digital_menu_id = db.Column(db.Integer, db.ForeignKey('digital_menus.id'), nullable=False)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    display_order = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('menu_sections', lazy=True))
    
    def __repr__(self):
        return f'<MenuSection {self.name}>'

class MenuItem(db.Model):
    __tablename__ = 'menu_items'
    
    id = db.Column(db.Integer, primary_key=True)
    menu_section_id = db.Column(db.Integer, db.ForeignKey('menu_sections.id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    display_order = db.Column(db.Integer, default=0)
    is_available = db.Column(db.Boolean, default=True)
    is_featured = db.Column(db.Boolean, default=False)
    special_price = db.Column(db.Numeric(10, 2))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('menu_items', lazy=True))
    product = db.relationship('Product', backref=db.backref('menu_items', lazy=True))
    
    def __repr__(self):
        return f'<MenuItem {self.id}>'

class MenuView(db.Model):
    __tablename__ = 'menu_views'
    
    id = db.Column(db.Integer, primary_key=True)
    digital_menu_id = db.Column(db.Integer, db.ForeignKey('digital_menus.id'), nullable=False)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    session_id = db.Column(db.String(100))
    user_agent = db.Column(db.Text)
    ip_address = db.Column(db.String(45))
    viewed_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('menu_views', lazy=True))
    digital_menu = db.relationship('DigitalMenu', backref=db.backref('views', lazy=True))
    
    def __repr__(self):
        return f'<MenuView {self.id}>'

class MenuRating(db.Model):
    __tablename__ = 'menu_ratings'
    
    id = db.Column(db.Integer, primary_key=True)
    digital_menu_id = db.Column(db.Integer, db.ForeignKey('digital_menus.id'), nullable=False)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    rating = db.Column(db.Integer, nullable=False)
    comment = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('menu_ratings', lazy=True))
    digital_menu = db.relationship('DigitalMenu', backref=db.backref('ratings', lazy=True))
    
    def __repr__(self):
        return f'<MenuRating {self.rating}>'

class Order(db.Model):
    __tablename__ = 'orders'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    customer_name = db.Column(db.String(100), nullable=False)
    customer_phone = db.Column(db.String(20), nullable=False)
    delivery_address = db.Column(db.Text, nullable=False)
    table_number = db.Column(db.String(50))
    payment_method = db.Column(db.String(50), nullable=False)
    total = db.Column(db.Numeric(10, 2), nullable=False)
    status = db.Column(db.String(20), default='pending')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref='orders')
    
    def __repr__(self):
        return f'<Order {self.id} - {self.customer_name}>'

class OrderItem(db.Model):
    __tablename__ = 'order_items'
    
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey('orders.id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    product_name = db.Column(db.String(100), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    price = db.Column(db.Numeric(10, 2), nullable=False)
    
    order = db.relationship('Order', backref=db.backref('items', lazy=True, cascade='all, delete-orphan'))
    product = db.relationship('Product')
    
    def __repr__(self):
        return f'<OrderItem {self.product_name} x{self.quantity}>'


