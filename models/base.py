# models/base.py
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import check_password_hash
from datetime import datetime, timedelta
from sqlalchemy import text, inspect
import logging

db = SQLAlchemy()

# Configurar logging
logger = logging.getLogger(__name__)

def validate_and_repair_database():
    """
    Función para validar y reparar la estructura de la base de datos en PostgreSQL
    Se ejecuta al iniciar la aplicación
    """
    try:
        logger.info("🔍 Iniciando validación de estructura de base de datos...")
        
        with db.engine.connect() as conn:
            # 1. Verificar y crear secuencias si no existen
            sequences_to_check = [
                'users_id_seq', 'clients_id_seq', 'business_types_id_seq',
                'modules_id_seq', 'finance_customers_id_seq', 'loans_id_seq',
                'products_id_seq', 'orders_id_seq'
            ]
            
            for seq_name in sequences_to_check:
                result = conn.execute(text(f"""
                    SELECT EXISTS (
                        SELECT 1 FROM information_schema.sequences 
                        WHERE sequence_name = '{seq_name}'
                    )
                """)).scalar()
                
                if not result:
                    logger.info(f"📝 Creando secuencia: {seq_name}")
                    conn.execute(text(f"CREATE SEQUENCE {seq_name} START 1 INCREMENT 1"))
                    conn.commit()

            # 2. Verificar y corregir la tabla users
            users_columns = conn.execute(text("""
                SELECT column_name, data_type, is_nullable 
                FROM information_schema.columns 
                WHERE table_name = 'users'
            """)).fetchall()
            
            users_col_names = [col[0] for col in users_columns]
            
            # Agregar columnas faltantes en users
            expected_users_columns = {
                'id': 'INTEGER',
                'username': 'CHARACTER VARYING',
                'email': 'CHARACTER VARYING', 
                'password_hash': 'CHARACTER VARYING',
                'full_name': 'CHARACTER VARYING',
                'phone': 'CHARACTER VARYING',
                'department': 'CHARACTER VARYING',
                'role': 'CHARACTER VARYING',
                'is_active': 'BOOLEAN',
                'is_blocked': 'BOOLEAN',
                'last_login': 'TIMESTAMP WITHOUT TIME ZONE',
                'created_at': 'TIMESTAMP WITHOUT TIME ZONE',
                'updated_at': 'TIMESTAMP WITHOUT TIME ZONE',
                'client_id': 'INTEGER'
            }
            
            for col_name, data_type in expected_users_columns.items():
                if col_name not in users_col_names:
                    logger.info(f"📝 Agregando columna {col_name} a users")
                    if col_name == 'id':
                        conn.execute(text(f"""
                            ALTER TABLE users 
                            ADD COLUMN {col_name} INTEGER PRIMARY KEY DEFAULT nextval('users_id_seq')
                        """))
                    else:
                        nullable = 'NULL' if col_name in ['last_login', 'client_id'] else 'NOT NULL'
                        default = ''
                        
                        if col_name == 'created_at' or col_name == 'updated_at':
                            default = 'DEFAULT CURRENT_TIMESTAMP'
                        elif col_name == 'is_active':
                            default = 'DEFAULT true'
                        elif col_name == 'is_blocked':
                            default = 'DEFAULT false'
                        elif col_name == 'role':
                            default = "DEFAULT 'user'"
                            
                        conn.execute(text(f"""
                            ALTER TABLE users 
                            ADD COLUMN {col_name} {data_type} {nullable} {default}
                        """))
            
            # 3. Verificar y crear tabla clients si no existe
            clients_exists = conn.execute(text("""
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.tables 
                    WHERE table_name = 'clients'
                )
            """)).scalar()
            
            if not clients_exists:
                logger.info("📝 Creando tabla clients")
                conn.execute(text("""
                    CREATE TABLE clients (
                        id INTEGER PRIMARY KEY DEFAULT nextval('clients_id_seq'),
                        business_name VARCHAR(255) NOT NULL,
                        owner_names VARCHAR(255) NOT NULL,
                        owner_email VARCHAR(255) NOT NULL,
                        owner_phone VARCHAR(50),
                        monthly_amount NUMERIC(10,2) DEFAULT 0.00,
                        currency VARCHAR(3) DEFAULT 'USD',
                        payment_method VARCHAR(50),
                        last_payment_date TIMESTAMP,
                        next_payment_date TIMESTAMP,
                        business_type_id INTEGER,
                        subscription_plan VARCHAR(50) DEFAULT 'basic',
                        subscription_status VARCHAR(50) DEFAULT 'active',
                        subscription_start TIMESTAMP,
                        subscription_end TIMESTAMP,
                        max_users INTEGER DEFAULT 5,
                        is_active BOOLEAN DEFAULT true,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    )
                """))
                
                # Insertar cliente por defecto
                conn.execute(text("""
                    INSERT INTO clients (id, business_name, owner_names, owner_email)
                    VALUES (1, 'Cliente Principal', 'Administrador', 'admin@system.com')
                """))
            
            # 4. Verificar relación foreign key entre users y clients
            fk_exists = conn.execute(text("""
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints 
                    WHERE table_name = 'users' 
                    AND constraint_name = 'users_client_id_fkey'
                    AND constraint_type = 'FOREIGN KEY'
                )
            """)).scalar()
            
            if not fk_exists:
                logger.info("🔗 Agregando foreign key users_client_id_fkey")
                conn.execute(text("""
                    ALTER TABLE users 
                    ADD CONSTRAINT users_client_id_fkey 
                    FOREIGN KEY (client_id) REFERENCES clients(id)
                """))
            
            # 5. Asegurar que todos los usuarios tengan client_id
            conn.execute(text("""
                UPDATE users SET client_id = 1 WHERE client_id IS NULL
            """))
            
            conn.commit()
            logger.info("✅ Validación y reparación de base de datos completada")
            return True
            
    except Exception as e:
        logger.error(f"❌ Error en validación de base de datos: {str(e)}")
        return False

def calcular_mora_automatica(client_id=None):
    """Función para calcular mora automáticamente para todos los préstamos vencidos"""
    try:
        hoy = datetime.utcnow().date()
        prestamos_vencidos = Loan.query.filter(
            Loan.next_due_date < hoy,
            Loan.status.in_(['Al día', 'active', 'Al dia']),
            Loan.outstanding_balance > 0
        )
        if client_id is not None:
            prestamos_vencidos = prestamos_vencidos.filter(Loan.client_id == client_id)
        prestamos_vencidos = prestamos_vencidos.all()
        
        for prestamo in prestamos_vencidos:
            calcular_mora_prestamo(prestamo.id)
            
        db.session.commit()
        return True
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error calculando mora automática: {str(e)}")
        return False

def calcular_mora_prestamo(loan_id):
    """Calcular mora para un préstamo específico"""
    try:
        prestamo = Loan.query.get(loan_id)
        if not prestamo or prestamo.outstanding_balance <= 0:
            return False
            
        hoy = datetime.utcnow().date()
        
        # Verificar si está vencido
        if prestamo.next_due_date and prestamo.next_due_date < hoy:
            dias_mora = (hoy - prestamo.next_due_date).days - 5  # 5 días de gracia
            dias_mora = max(0, dias_mora)
            
            if dias_mora > 0:
                # Calcular interés de mora
                tasa_mora = prestamo.tasa_mora or 0.001  # 0.1% diario por defecto
                interes_mora_diario = float(prestamo.outstanding_balance) * tasa_mora
                interes_mora_acumulado = interes_mora_diario * dias_mora
                
                # Actualizar préstamo
                prestamo.dias_mora = dias_mora
                prestamo.interes_mora_acumulado = interes_mora_acumulado
                prestamo.status = 'En mora'
                prestamo.fecha_ultimo_calculo = hoy
                
                # Crear registro de cargo por mora si no existe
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
        logger.error(f"Error calculando mora para préstamo {loan_id}: {str(e)}")
        return False

# =============================================
# MODELOS COMPATIBLES CON POSTGRESQL RAILWAY
# =============================================
class Campaign(db.Model):
    __tablename__ = 'campaigns'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, nullable=False)  # multi‑tenant
    nombre = db.Column(db.String(200), nullable=False)
    descripcion = db.Column(db.Text)
    meta_monto = db.Column(db.Numeric(10,2), nullable=False)
    fecha_inicio = db.Column(db.Date, nullable=False)
    fecha_fin = db.Column(db.Date)
    estado = db.Column(db.String(20), default='activa')  # activa, finalizada
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    
    # Relaciones (opcional)
    aportes = db.relationship('Contribution', backref='campaign', lazy=True)
    compromisos = db.relationship('Commitment', backref='campaign', lazy=True)


class Contribution(db.Model):
    __tablename__ = 'contributions'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    campaign_id = db.Column(db.Integer, db.ForeignKey('campaigns.id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('finance_customers.id'), nullable=False)
    monto = db.Column(db.Numeric(10,2), nullable=False)
    fecha = db.Column(db.Date, nullable=False)
    metodo = db.Column(db.String(50))  # efectivo, transferencia, etc.
    descripcion = db.Column(db.String(200))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    
    # Relación con cliente (opcional)
    customer = db.relationship('FinanceCustomer')


class Commitment(db.Model):
    __tablename__ = 'commitments'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    campaign_id = db.Column(db.Integer, db.ForeignKey('campaigns.id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('finance_customers.id'), nullable=False)
    monto = db.Column(db.Numeric(10,2), nullable=False)
    fecha_compromiso = db.Column(db.Date)  # fecha en que prometió pagar
    pagado = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    
    customer = db.relationship('FinanceCustomer')

class BusinessType(db.Model):
    __tablename__ = 'business_types'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(50), nullable=False, unique=True)
    description = db.Column(db.String(200))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    clients = db.relationship('Client', back_populates='business_type')

class Client(db.Model):
    __tablename__ = 'clients'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    # Relaciones optimizadas
    business_type = db.relationship('BusinessType', back_populates='clients')
    users = db.relationship('User', back_populates='client', cascade='all, delete-orphan')
    
    def __repr__(self):
        return f'<Client {self.business_name}>'

class User(db.Model):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(128), nullable=False)
    full_name = db.Column(db.String(100))
    phone = db.Column(db.String(20))
    department = db.Column(db.String(100))
    role = db.Column(db.String(20), default='user')
    is_active = db.Column(db.Boolean, default=True)  # ✅ PostgreSQL usa TRUE/FALSE
    is_blocked = db.Column(db.Boolean, default=False)  # ✅ PostgreSQL usa TRUE/FALSE
    last_login = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # ✅ CORREGIDO: Hacer client_id nullable y sin valor por defecto problemático
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=True)
    
    # Relaciones
    client = db.relationship('Client', back_populates='users')
    
    # Métodos para Flask-Login
    @property
    def is_authenticated(self):
        return True
        
    @property
    def is_active_property(self):
        return self.is_active  
    
    @property
    def is_anonymous(self):
        return False
    
    def get_id(self):
        return str(self.id)
    
    def set_password(self, password):
        from security import hash_password as generate_password_hash
        self.password_hash = generate_password_hash(password)
    
    def check_password(self, password):
        from werkzeug.security import check_password_hash
        return check_password_hash(self.password_hash, password)
    
    def __repr__(self):
        return f'<User {self.username}>'

class Module(db.Model):
    __tablename__ = 'modules'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
# MÓDULO DE FINANZAS
# =============================================

class FinanceCustomer(db.Model):
    __tablename__ = 'finance_customers'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('finance_customers.id'), nullable=False)
    account_number = db.Column(db.String(50), unique=True, nullable=False)
    account_type = db.Column(db.String(50), nullable=False)
    opening_date = db.Column(db.Date, nullable=False)
    current_balance = db.Column(db.Numeric(15,2), default=0)
    interest_rate = db.Column(db.Numeric(5,2), default=0)
    accumulated_interest = db.Column(db.Numeric(15,2), default=0)
    status = db.Column(db.String(20), default='active')
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('savings_accounts', lazy=True))
    customer = db.relationship('FinanceCustomer', backref=db.backref('savings_accounts', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])

class Loan(db.Model):
    __tablename__ = 'loans'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('finance_customers.id'), nullable=False)
    loan_number = db.Column(db.String(50), unique=True, nullable=False)
    original_amount = db.Column(db.Numeric(15,2), nullable=False)
    outstanding_balance = db.Column(db.Numeric(15,2), nullable=False)
    interest_rate = db.Column(db.Numeric(5,2), nullable=False)
    term_months = db.Column(db.Integer, nullable=False)
    disbursement_date = db.Column(db.Date, nullable=False)
    guarantee_type = db.Column(db.String(50), nullable=False)
    next_due_date = db.Column(db.Date)
    cuotas_pagadas = db.Column(db.Integer, default=0)
    status = db.Column(db.String(20), default='active')
    description = db.Column(db.Text)
    monthly_payment = db.Column(db.Numeric(15,2))
    total_interest = db.Column(db.Numeric(15,2), default=0)
    total_amount = db.Column(db.Numeric(15,2))
    tasa_mora = db.Column(db.Numeric(5,4), default=0.001)
    cargos_adicionales = db.Column(db.Numeric(15,2), default=0)
    unidad_tiempo = db.Column(db.String(20), default='diario')
    frecuencia_mora = db.Column(db.String(20), default='diario')
    dias_mora = db.Column(db.Integer, default=0)
    interes_mora_acumulado = db.Column(db.Numeric(15,2), default=0)
    fecha_ultimo_pago = db.Column(db.Date)
    fecha_ultimo_calculo = db.Column(db.Date)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    refinanciado_a = db.Column(db.Integer, db.ForeignKey('loans.id'), nullable=True)
    
    client = db.relationship('Client', backref=db.backref('loans', lazy=True))
    customer = db.relationship('FinanceCustomer', backref=db.backref('loans', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])

class LoanCharge(db.Model):
    __tablename__ = 'loan_charges'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    loan_id = db.Column(db.Integer, db.ForeignKey('loans.id'), nullable=False)
    charge_type = db.Column(db.String(50), nullable=False)
    amount = db.Column(db.Numeric(15,2), nullable=False)
    applied_date = db.Column(db.Date, nullable=False)
    description = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    loan = db.relationship('Loan', backref=db.backref('charges', lazy=True))
    
    def __repr__(self):
        return f'<LoanCharge {self.charge_type} {self.amount}>'

class Transaction(db.Model):
    __tablename__ = 'transactions'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('finance_customers.id'), nullable=False)
    transaction_type = db.Column(db.String(50), nullable=False)
    concept = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Numeric(15,2), nullable=False)
    balance_after = db.Column(db.Numeric(15,2))
    transaction_date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(20), default='completed')
    related_entity_id = db.Column(db.Integer)
    related_entity_type = db.Column(db.String(50))
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # CONSTRUCTOR PARA COMPATIBILIDAD CON NOMBRES ANTIGUOS
    def __init__(self, **kwargs):
        # Mapear nombres antiguos a nuevos
        old_to_new = {
            'tipo': 'transaction_type',
            'concepto': 'concept',
            'monto': 'amount',
            'saldo': 'balance_after',
            'fecha': 'transaction_date',
            'estado': 'status'
        }
        
        # Crear un nuevo diccionario con los nombres correctos
        new_kwargs = {}
        for key, value in kwargs.items():
            if key in old_to_new:
                new_key = old_to_new[key]
                new_kwargs[new_key] = value
            else:
                new_kwargs[key] = value
        
        super().__init__(**new_kwargs)
    
    # Propiedades para compatibilidad hacia atrás (opcional)
    @property
    def tipo(self):
        return self.transaction_type
    
    @tipo.setter
    def tipo(self, value):
        self.transaction_type = value
    
    @property
    def concepto(self):
        return self.concept
    
    @concepto.setter
    def concepto(self, value):
        self.concept = value
    
    @property
    def monto(self):
        return self.amount
    
    @monto.setter
    def monto(self, value):
        self.amount = value
    
    @property
    def saldo(self):
        return self.balance_after
    
    @saldo.setter
    def saldo(self, value):
        self.balance_after = value
    
    @property
    def fecha(self):
        return self.transaction_date
    
    @fecha.setter
    def fecha(self, value):
        self.transaction_date = value
    
    @property
    def estado(self):
        return self.status
    
    @estado.setter
    def estado(self, value):
        self.status = value
    
    # Relaciones
    client = db.relationship('Client', backref=db.backref('transactions', lazy=True))
    customer = db.relationship('FinanceCustomer', backref=db.backref('transactions', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])
    
class Payment(db.Model):
    __tablename__ = 'payments'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    loan_id = db.Column(db.Integer, db.ForeignKey('loans.id'), nullable=False)
    amount = db.Column(db.Numeric(15,2), nullable=False)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    name = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text)
    price = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    stock = db.Column(db.Numeric(18, 6, asdecimal=False), default=0)
    image_url = db.Column(db.String(500))
    category = db.Column(db.String(100))
    low_stock_threshold = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)
    unit_id = db.Column(db.Integer, db.ForeignKey('units_of_measure.id'))
    is_raw_material = db.Column(db.Boolean, default=False)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relaciones
    unit = db.relationship('UnitOfMeasure')
    client = db.relationship('Client', backref=db.backref('products', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])
    
    def __repr__(self):
        return f'<Product {self.name}>'

class InventoryAdjustment(db.Model):
    __tablename__ = 'inventory_adjustments'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
# MÓDULO DE MENÚ DIGITAL Y PEDIDOS
# =============================================

class DigitalMenu(db.Model):
    __tablename__ = 'digital_menus'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    name = db.Column(db.String(100), nullable=False, default='Menú Principal')
    description = db.Column(db.Text)
    theme_settings = db.Column(db.JSON)
    layout_type = db.Column(db.String(50), default='grid')
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    client = db.relationship('Client', backref=db.backref('digital_menus', lazy=True))
    
    def __repr__(self):
        return f'<DigitalMenu {self.name}>'

class MenuSection(db.Model):
    __tablename__ = 'menu_sections'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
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
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    user = db.relationship('User', foreign_keys=[created_by])
    
    client = db.relationship('Client', backref='orders')
    
    def __repr__(self):
        return f'<Order {self.id} - {self.customer_name}>'

class OrderItem(db.Model):
    __tablename__ = 'order_items'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    order_id = db.Column(db.Integer, db.ForeignKey('orders.id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    price = db.Column(db.Numeric(10, 2), nullable=False)
    
    order = db.relationship('Order', backref=db.backref('items', lazy=True, cascade='all, delete-orphan'))
    product = db.relationship('Product')
    
    def __repr__(self):
        return f'<OrderItem {self.product_name} x{self.quantity}>'









