# routes/integrations.py
from flask import Blueprint, request, jsonify
import requests
import json
from database import db
from models import SocialAccount, WhatsAppConfig

integrations_bp = Blueprint('integrations', __name__)

# ========== WHATSAPP BUSINESS API ==========
@integrations_bp.route('/api/integrations/whatsapp/config', methods=['GET', 'POST'])
def whatsapp_config():
    if request.method == 'GET':
        config = WhatsAppConfig.query.filter_by(client_id=current_user.client_id).first()
        return jsonify({
            'success': True,
            'config': config.to_dict() if config else None
        })
    
    elif request.method == 'POST':
        data = request.json
        
        config = WhatsAppConfig.query.filter_by(client_id=current_user.client_id).first()
        if not config:
            config = WhatsAppConfig(client_id=current_user.client_id)
        
        config.phone_number = data.get('phone_number')
        config.business_id = data.get('business_id')
        config.access_token = data.get('access_token')
        config.webhook_verify_token = data.get('webhook_verify_token')
        config.welcome_message = data.get('welcome_message')
        config.is_active = data.get('is_active', False)
        
        db.session.add(config)
        db.session.commit()
        
        return jsonify({'success': True, 'message': 'Configuración guardada'})

@integrations_bp.route('/api/integrations/whatsapp/test-connection', methods=['POST'])
def test_whatsapp_connection():
    try:
        config = WhatsAppConfig.query.filter_by(client_id=current_user.client_id).first()
        if not config:
            return jsonify({'success': False, 'message': 'Configuración no encontrada'})
        
        # Test connection to WhatsApp Business API
        url = f"https://graph.facebook.com/v17.0/{config.business_id}/phone_numbers"
        headers = {
            'Authorization': f'Bearer {config.access_token}',
            'Content-Type': 'application/json'
        }
        
        response = requests.get(url, headers=headers)
        
        if response.status_code == 200:
            return jsonify({'success': True, 'message': 'Conexión exitosa'})
        else:
            return jsonify({'success': False, 'message': f'Error: {response.status_code}'})
            
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@integrations_bp.route('/api/integrations/whatsapp/send-message', methods=['POST'])
def send_whatsapp_message():
    try:
        data = request.json
        config = WhatsAppConfig.query.filter_by(client_id=current_user.client_id).first()
        
        if not config or not config.is_active:
            return jsonify({'success': False, 'message': 'WhatsApp no configurado'})
        
        url = f"https://graph.facebook.com/v17.0/{config.business_id}/messages"
        headers = {
            'Authorization': f'Bearer {config.access_token}',
            'Content-Type': 'application/json'
        }
        
        message_data = {
            "messaging_product": "whatsapp",
            "to": data['to'],
            "type": "text",
            "text": {"body": data['message']}
        }
        
        response = requests.post(url, headers=headers, json=message_data)
        
        if response.status_code == 200:
            return jsonify({'success': True, 'message': 'Mensaje enviado'})
        else:
            return jsonify({'success': False, 'message': f'Error: {response.text}'})
            
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

# ========== FACEBOOK/META INTEGRATION ==========
@integrations_bp.route('/api/integrations/facebook/auth', methods=['POST'])
def facebook_auth():
    data = request.json
    access_token = data.get('access_token')
    
    try:
        # Verify token and get page list
        url = f"https://graph.facebook.com/v17.0/me/accounts?access_token={access_token}"
        response = requests.get(url)
        
        if response.status_code == 200:
            pages = response.json().get('data', [])
            
            # Save social account
            social_account = SocialAccount(
                client_id=current_user.client_id,
                platform='facebook',
                access_token=access_token,
                is_active=True
            )
            db.session.add(social_account)
            db.session.commit()
            
            return jsonify({
                'success': True, 
                'message': 'Autenticación exitosa',
                'pages': pages
            })
        else:
            return jsonify({'success': False, 'message': 'Token inválido'})
            
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@integrations_bp.route('/api/integrations/instagram/auth', methods=['POST'])
def instagram_auth():
    data = request.json
    access_token = data.get('access_token')
    
    try:
        # Get Instagram business accounts
        url = f"https://graph.facebook.com/v17.0/me/accounts?fields=connected_instagram_account&access_token={access_token}"
        response = requests.get(url)
        
        if response.status_code == 200:
            accounts = response.json().get('data', [])
            instagram_accounts = []
            
            for account in accounts:
                if 'connected_instagram_account' in account:
                    instagram_accounts.append(account)
            
            # Save social account
            social_account = SocialAccount(
                client_id=current_user.client_id,
                platform='instagram',
                access_token=access_token,
                is_active=True
            )
            db.session.add(social_account)
            db.session.commit()
            
            return jsonify({
                'success': True,
                'message': 'Autenticación exitosa',
                'accounts': instagram_accounts
            })
        else:
            return jsonify({'success': False, 'message': 'Token inválido'})
            
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

# ========== WEBHOOKS ==========
@integrations_bp.route('/webhook/whatsapp', methods=['GET', 'POST'])
def whatsapp_webhook():
    if request.method == 'GET':
        # Webhook verification
        verify_token = request.args.get('hub.verify_token')
        config = WhatsAppConfig.query.filter_by(webhook_verify_token=verify_token).first()
        
        if config:
            return request.args.get('hub.challenge')
        else:
            return 'Error', 403
    
    elif request.method == 'POST':
        # Handle incoming WhatsApp messages
        data = request.json
        print("WhatsApp webhook received:", data)
        
        # Process the message here
        # Save to database, trigger automated responses, etc.
        
        return 'OK'

@integrations_bp.route('/api/integrations/social-accounts', methods=['GET'])
def get_social_accounts():
    accounts = SocialAccount.query.filter_by(client_id=current_user.client_id).all()
    return jsonify({
        'success': True,
        'accounts': [account.to_dict() for account in accounts]
    })