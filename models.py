# models.py
from datetime import datetime
from database import db

class WhatsAppConfig(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('client.id'), nullable=False)
    phone_number = db.Column(db.String(20))
    business_id = db.Column(db.String(100))
    access_token = db.Column(db.Text)
    webhook_verify_token = db.Column(db.String(100))
    welcome_message = db.Column(db.Text)
    is_active = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'phone_number': self.phone_number,
            'business_id': self.business_id,
            'welcome_message': self.welcome_message,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat()
        }

class SocialAccount(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.Integer, db.ForeignKey('client.id'), nullable=False)
    platform = db.Column(db.String(50))  # 'facebook', 'instagram', 'whatsapp'
    account_id = db.Column(db.String(100))
    account_name = db.Column(db.String(200))
    access_token = db.Column(db.Text)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'platform': self.platform,
            'account_id': self.account_id,
            'account_name': self.account_name,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat()
        }