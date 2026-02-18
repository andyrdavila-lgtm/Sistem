from models.base import db
from datetime import datetime

class Campaign(db.Model):
    __tablename__ = 'campaigns'
    
    id = db.Column(db.Integer, primary_key=True)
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
    
    id = db.Column(db.Integer, primary_key=True)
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
    
    id = db.Column(db.Integer, primary_key=True)
    campaign_id = db.Column(db.Integer, db.ForeignKey('campaigns.id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('finance_customers.id'), nullable=False)
    monto = db.Column(db.Numeric(10,2), nullable=False)
    fecha_compromiso = db.Column(db.Date)  # fecha en que prometió pagar
    pagado = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    
    customer = db.relationship('FinanceCustomer')
