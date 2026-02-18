# models/crm.py
from .base import db
from datetime import datetime
from sqlalchemy import Text

class Contact(db.Model):
    __tablename__ = 'crm_contacts'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    first_name = db.Column(db.String(100), nullable=False)
    last_name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(255))
    phone = db.Column(db.String(50))
    preferred_channel = db.Column(db.String(20), default='whatsapp')
    tag = db.Column(db.String(50), default='prospect')  # prospect, qualified, client, vendor
    notes = db.Column(db.Text)
    last_interaction = db.Column(db.DateTime)
    is_active = db.Column(db.Boolean, default=True)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relaciones
    client = db.relationship('Client', backref=db.backref('crm_contacts', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])
    
    def __repr__(self):
        return f'<Contact {self.first_name} {self.last_name}>'

class Conversation(db.Model):
    __tablename__ = 'crm_conversations'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    contact_id = db.Column(db.Integer, db.ForeignKey('crm_contacts.id'), nullable=False)
    channel = db.Column(db.String(20), nullable=False)  # whatsapp, messenger, instagram, email
    status = db.Column(db.String(20), default='active')  # active, closed, pending
    last_message = db.Column(db.Text)
    last_message_at = db.Column(db.DateTime)
    unread_count = db.Column(db.Integer, default=0)
    assigned_to = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relaciones
    client = db.relationship('Client', backref=db.backref('crm_conversations', lazy=True))
    contact = db.relationship('Contact', backref=db.backref('conversations', lazy=True))
    assignee = db.relationship('User', foreign_keys=[assigned_to])
    
    def __repr__(self):
        return f'<Conversation {self.id} - Contact {self.contact_id}>'

class Message(db.Model):
    __tablename__ = 'crm_messages'
    
    id = db.Column(db.Integer, primary_key=True)
    conversation_id = db.Column(db.Integer, db.ForeignKey('crm_conversations.id'), nullable=False)
    content = db.Column(db.Text, nullable=False)
    direction = db.Column(db.String(10), nullable=False)  # received, sent
    message_type = db.Column(db.String(20), default='text')  # text, image, file, etc.
    status = db.Column(db.String(20), default='sent')  # sent, delivered, read, failed
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relaciones
    conversation = db.relationship('Conversation', backref=db.backref('messages', lazy=True))
    sender = db.relationship('User', foreign_keys=[created_by])
    
    def __repr__(self):
        return f'<Message {self.id} - {self.direction}>'

class CRMCampaign(db.Model):
    __tablename__ = 'crm_campaigns'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    name = db.Column(db.String(200), nullable=False)
    channel = db.Column(db.String(20), nullable=False)  # whatsapp, email, sms
    message = db.Column(db.Text, nullable=False)
    segment = db.Column(db.String(50), default='all')  # all, clients, prospects, etc.
    status = db.Column(db.String(20), default='draft')  # draft, scheduled, active, completed, cancelled
    scheduled_for = db.Column(db.DateTime)
    sent_at = db.Column(db.DateTime)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relaciones
    client = db.relationship('Client', backref=db.backref('crm_campaigns', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by])
    # La relación inversa con CampaignContact se define en esa clase
    
    def __repr__(self):
        return f'<CRMCampaign {self.name}>'

class CampaignContact(db.Model):
    __tablename__ = 'crm_campaign_contacts'
    
    id = db.Column(db.Integer, primary_key=True)
    campaign_id = db.Column(db.Integer, db.ForeignKey('crm_campaigns.id'), nullable=False)
    contact_id = db.Column(db.Integer, db.ForeignKey('crm_contacts.id'), nullable=False)
    status = db.Column(db.String(20), default='pending')  # pending, sent, delivered, read, responded, failed
    sent_at = db.Column(db.DateTime)
    responded_at = db.Column(db.DateTime)
    response_content = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relaciones
    campaign = db.relationship('CRMCampaign', backref=db.backref('campaign_contacts', lazy=True))
    contact = db.relationship('Contact', backref=db.backref('campaign_contacts', lazy=True))
    
    def __repr__(self):
        return f'<CampaignContact campaign:{self.campaign_id} contact:{self.contact_id}>'

class ChannelConfig(db.Model):
    __tablename__ = 'crm_channel_configs'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    channel = db.Column(db.String(20), nullable=False)  # whatsapp, messenger, etc.
    phone_number = db.Column(db.String(50))
    welcome_message = db.Column(db.Text)
    is_active = db.Column(db.Boolean, default=False)
    config_data = db.Column(db.Text)  # JSON para configuración específica del canal
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relaciones
    client = db.relationship('Client', backref=db.backref('crm_channel_configs', lazy=True))
    
    def __repr__(self):
        return f'<ChannelConfig {self.channel} - Client {self.client_id}>'

class CRMStats(db.Model):
    __tablename__ = 'crm_stats'
    
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id'), nullable=False)
    date = db.Column(db.Date, nullable=False)
    total_contacts = db.Column(db.Integer, default=0)
    new_contacts = db.Column(db.Integer, default=0)
    active_conversations = db.Column(db.Integer, default=0)
    messages_sent = db.Column(db.Integer, default=0)
    messages_received = db.Column(db.Integer, default=0)
    response_rate = db.Column(db.Float, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relaciones
    client = db.relationship('Client', backref=db.backref('crm_stats', lazy=True))
    
    def __repr__(self):
        return f'<CRMStats {self.date} - Client {self.client_id}>'
