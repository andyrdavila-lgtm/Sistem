from flask import Blueprint, request, jsonify, session, g
from flask_login import login_required, current_user
from datetime import datetime, timedelta
from sqlalchemy import or_, and_, func
from models.crm import Contact, Conversation, Message, Campaign, CampaignContact, ChannelConfig, CRMStats
import json


crm_bp = Blueprint('crm', __name__, url_prefix='/api/crm')

# =============================================
# MIDDLEWARE Y UTILIDADES
# =============================================

@crm_bp.before_request
@login_required
def before_crm_request():
    """Verificar acceso al módulo CRM antes de cada request"""
    if not current_user.client_id:
        return jsonify({'success': False, 'message': 'Usuario no asociado a cliente'}), 400
    
    # Verificar si el módulo CRM está activo para el cliente
    from utils.model_helpers import get_client_modules
    client_modules = get_client_modules(current_user.client_id)
    crm_module = next((m for m in client_modules if m.get('name') == 'crm' and m.get('is_active')), None)
    
    if not crm_module:
        return jsonify({'success': False, 'message': 'Módulo CRM no disponible'}), 403

# =============================================
# ENDPOINTS DEL DASHBOARD
# =============================================

@crm_bp.route('/dashboard/stats', methods=['GET'])
def get_dashboard_stats():
    """Obtener estadísticas del dashboard CRM"""
    try:
        client_id = current_user.client_id
        
        # Estadísticas básicas
        total_contacts = Contact.query.filter_by(client_id=client_id, is_active=True).count()
        
        # Conversaciones activas (últimos 7 días)
        active_conversations = Conversation.query.filter(
            Conversation.client_id == client_id,
            Conversation.last_message_at >= datetime.utcnow() - timedelta(days=7)
        ).count()
        
        # Campañas activas
        active_campaigns = Campaign.query.filter_by(
            client_id=client_id, 
            status='active'
        ).count()
        
        # Tasa de conversión (simulada por ahora)
        conversion_rate = 24.5
        
        # Nuevos leads (últimos 30 días)
        new_leads = Contact.query.filter(
            Contact.client_id == client_id,
            Contact.created_at >= datetime.utcnow() - timedelta(days=30),
            Contact.tag == 'prospect'
        ).count()
        
        stats = {
            'total_contacts': total_contacts,
            'active_conversations': active_conversations,
            'pending_tasks': 12,  # Por implementar
            'conversion_rate': conversion_rate,
            'new_leads': new_leads,
            'contacts_trend': 12,
            'conversations_trend': 8,
            'tasks_trend': -5,
            'conversion_trend': 3
        }
        
        return jsonify({
            'success': True,
            'stats': stats
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo estadísticas del dashboard: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error obteniendo estadísticas'
        }), 500

@crm_bp.route('/dashboard/channel-activity', methods=['GET'])
def get_channel_activity():
    """Obtener actividad por canal"""
    try:
        client_id = current_user.client_id
        period = request.args.get('period', '7')
        
        # Simular datos de actividad por canal
        channel_data = [
            {'name': 'WhatsApp', 'count': 85, 'color': '#25D366'},
            {'name': 'Messenger', 'count': 65, 'color': '#006AFF'},
            {'name': 'Instagram', 'count': 45, 'color': '#E4405F'},
            {'name': 'Email', 'count': 30, 'color': '#EA4335'}
        ]
        
        return jsonify({
            'success': True,
            'channel_activity': channel_data
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo actividad por canal: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error obteniendo actividad por canal'
        }), 500

@crm_bp.route('/dashboard/recent-conversations', methods=['GET'])
def get_recent_conversations():
    """Obtener conversaciones recientes"""
    try:
        client_id = current_user.client_id
        
        conversations = Conversation.query.filter_by(
            client_id=client_id
        ).order_by(Conversation.last_message_at.desc()).limit(10).all()
        
        conversations_data = []
        for conv in conversations:
            contact = Contact.query.get(conv.contact_id)
            if contact:
                conversations_data.append({
                    'id': conv.id,
                    'contact_name': f"{contact.first_name} {contact.last_name}",
                    'channel': conv.channel,
                    'last_message': conv.last_message,
                    'last_message_at': conv.last_message_at.isoformat() if conv.last_message_at else None,
                    'unread': conv.unread_count > 0,
                    'unread_count': conv.unread_count
                })
        
        return jsonify({
            'success': True,
            'conversations': conversations_data
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo conversaciones recientes: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error obteniendo conversaciones recientes'
        }), 500

# =============================================
# GESTIÓN DE CONTACTOS
# =============================================

@crm_bp.route('/contacts', methods=['GET'])
def get_contacts():
    """Obtener lista de contactos con filtros"""
    try:
        client_id = current_user.client_id
        
        # Parámetros de filtro
        search = request.args.get('search', '')
        status = request.args.get('status', 'all')
        channel = request.args.get('channel', 'all')
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 20, type=int)
        
        # Construir consulta base
        query = Contact.query.filter_by(client_id=client_id, is_active=True)
        
        # Aplicar filtros
        if search:
            search_term = f"%{search}%"
            query = query.filter(
                or_(
                    Contact.first_name.ilike(search_term),
                    Contact.last_name.ilike(search_term),
                    Contact.email.ilike(search_term),
                    Contact.phone.ilike(search_term)
                )
            )
        
        if status != 'all':
            query = query.filter(Contact.tag == status)
        
        if channel != 'all':
            query = query.filter(Contact.preferred_channel == channel)
        
        # Paginación
        contacts = query.order_by(Contact.created_at.desc()).paginate(
            page=page, per_page=per_page, error_out=False
        )
        
        contacts_data = []
        for contact in contacts.items:
            contacts_data.append({
                'id': contact.id,
                'first_name': contact.first_name,
                'last_name': contact.last_name,
                'email': contact.email,
                'phone': contact.phone,
                'preferred_channel': contact.preferred_channel,
                'tag': contact.tag,
                'last_interaction': contact.last_interaction.isoformat() if contact.last_interaction else None,
                'created_at': contact.created_at.isoformat() if contact.created_at else None
            })
        
        return jsonify({
            'success': True,
            'contacts': contacts_data,
            'total': contacts.total,
            'pages': contacts.pages,
            'current_page': page
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo contactos: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error obteniendo contactos'
        }), 500

@crm_bp.route('/contacts', methods=['POST'])
def create_contact():
    """Crear nuevo contacto"""
    try:
        client_id = current_user.client_id
        data = request.get_json()
        
        # Validar campos requeridos
        required_fields = ['first_name', 'last_name']
        for field in required_fields:
            if not data.get(field):
                return jsonify({
                    'success': False,
                    'message': f'Campo requerido faltante: {field}'
                }), 400
        
        # Verificar si el contacto ya existe (por email o teléfono)
        existing_contact = None
        if data.get('email'):
            existing_contact = Contact.query.filter_by(
                client_id=client_id, 
                email=data['email']
            ).first()
        elif data.get('phone'):
            existing_contact = Contact.query.filter_by(
                client_id=client_id, 
                phone=data['phone']
            ).first()
        
        if existing_contact:
            return jsonify({
                'success': False,
                'message': 'Ya existe un contacto con este email o teléfono'
            }), 400
        
        # Crear nuevo contacto
        new_contact = Contact(
            client_id=client_id,
            first_name=data['first_name'],
            last_name=data['last_name'],
            email=data.get('email'),
            phone=data.get('phone'),
            preferred_channel=data.get('preferred_channel', 'whatsapp'),
            tag=data.get('tag', 'prospect'),
            notes=data.get('notes'),
            created_by=current_user.id
        )
        
        db.session.add(new_contact)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Contacto creado exitosamente',
            'contact_id': new_contact.id
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error creando contacto: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error creando contacto'
        }), 500

@crm_bp.route('/contacts/<int:contact_id>', methods=['GET'])
def get_contact(contact_id):
    """Obtener detalles de un contacto"""
    try:
        client_id = current_user.client_id
        
        contact = Contact.query.filter_by(
            id=contact_id, 
            client_id=client_id
        ).first()
        
        if not contact:
            return jsonify({
                'success': False,
                'message': 'Contacto no encontrado'
            }), 404
        
        contact_data = {
            'id': contact.id,
            'first_name': contact.first_name,
            'last_name': contact.last_name,
            'email': contact.email,
            'phone': contact.phone,
            'preferred_channel': contact.preferred_channel,
            'tag': contact.tag,
            'notes': contact.notes,
            'last_interaction': contact.last_interaction.isoformat() if contact.last_interaction else None,
            'created_at': contact.created_at.isoformat() if contact.created_at else None,
            'conversations_count': Conversation.query.filter_by(contact_id=contact_id).count()
        }
        
        return jsonify({
            'success': True,
            'contact': contact_data
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo contacto: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error obteniendo contacto'
        }), 500

@crm_bp.route('/contacts/<int:contact_id>', methods=['PUT'])
def update_contact(contact_id):
    """Actualizar contacto"""
    try:
        client_id = current_user.client_id
        data = request.get_json()
        
        contact = Contact.query.filter_by(
            id=contact_id, 
            client_id=client_id
        ).first()
        
        if not contact:
            return jsonify({
                'success': False,
                'message': 'Contacto no encontrado'
            }), 404
        
        # Actualizar campos permitidos
        updatable_fields = ['first_name', 'last_name', 'email', 'phone', 
                          'preferred_channel', 'tag', 'notes']
        
        for field in updatable_fields:
            if field in data:
                setattr(contact, field, data[field])
        
        contact.updated_at = datetime.utcnow()
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Contacto actualizado exitosamente'
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error actualizando contacto: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error actualizando contacto'
        }), 500

@crm_bp.route('/contacts/<int:contact_id>', methods=['DELETE'])
def delete_contact(contact_id):
    """Eliminar contacto (soft delete)"""
    try:
        client_id = current_user.client_id
        
        contact = Contact.query.filter_by(
            id=contact_id, 
            client_id=client_id
        ).first()
        
        if not contact:
            return jsonify({
                'success': False,
                'message': 'Contacto no encontrado'
            }), 404
        
        contact.is_active = False
        contact.updated_at = datetime.utcnow()
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Contacto eliminado exitosamente'
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error eliminando contacto: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error eliminando contacto'
        }), 500

# =============================================
# GESTIÓN DE CONVERSACIONES
# =============================================

@crm_bp.route('/conversations', methods=['GET'])
def get_conversations():
    """Obtener lista de conversaciones"""
    try:
        client_id = current_user.client_id
        filter_type = request.args.get('filter', 'all')
        
        query = Conversation.query.filter_by(client_id=client_id)
        
        # Aplicar filtros
        if filter_type == 'unread':
            query = query.filter(Conversation.unread_count > 0)
        elif filter_type == 'assigned':
            query = query.filter(Conversation.assigned_to == current_user.id)
        
        conversations = query.order_by(Conversation.last_message_at.desc()).all()
        
        conversations_data = []
        for conv in conversations:
            contact = Contact.query.get(conv.contact_id)
            if contact:
                conversations_data.append({
                    'id': conv.id,
                    'contact_name': f"{contact.first_name} {contact.last_name}",
                    'contact_id': contact.id,
                    'channel': conv.channel,
                    'last_message': conv.last_message,
                    'last_message_at': conv.last_message_at.isoformat() if conv.last_message_at else None,
                    'unread_count': conv.unread_count,
                    'status': conv.status,
                    'contact_online': False  # Por implementar
                })
        
        return jsonify({
            'success': True,
            'conversations': conversations_data
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo conversaciones: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error obteniendo conversaciones'
        }), 500

@crm_bp.route('/conversations/<int:conversation_id>', methods=['GET'])
def get_conversation(conversation_id):
    """Obtener detalles de una conversación y sus mensajes"""
    try:
        client_id = current_user.client_id
        
        conversation = Conversation.query.filter_by(
            id=conversation_id, 
            client_id=client_id
        ).first()
        
        if not conversation:
            return jsonify({
                'success': False,
                'message': 'Conversación no encontrada'
            }), 404
        
        contact = Contact.query.get(conversation.contact_id)
        messages = Message.query.filter_by(
            conversation_id=conversation_id
        ).order_by(Message.created_at.asc()).all()
        
        # Marcar como leída
        conversation.unread_count = 0
        db.session.commit()
        
        conversation_data = {
            'id': conversation.id,
            'contact_name': f"{contact.first_name} {contact.last_name}" if contact else 'Contacto no encontrado',
            'contact_id': conversation.contact_id,
            'contact_phone': contact.phone if contact else None,
            'contact_email': contact.email if contact else None,
            'channel': conversation.channel,
            'status': conversation.status,
            'messages': []
        }
        
        for msg in messages:
            conversation_data['messages'].append({
                'id': msg.id,
                'content': msg.content,
                'direction': msg.direction,
                'message_type': msg.message_type,
                'timestamp': msg.created_at.isoformat() if msg.created_at else None,
                'status': msg.status
            })
        
        return jsonify({
            'success': True,
            'conversation': conversation_data
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo conversación: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error obteniendo conversación'
        }), 500

@crm_bp.route('/conversations/<int:conversation_id>/messages', methods=['POST'])
def send_message(conversation_id):
    """Enviar mensaje en una conversación"""
    try:
        client_id = current_user.client_id
        data = request.get_json()
        
        if not data.get('content'):
            return jsonify({
                'success': False,
                'message': 'El contenido del mensaje es requerido'
            }), 400
        
        conversation = Conversation.query.filter_by(
            id=conversation_id, 
            client_id=client_id
        ).first()
        
        if not conversation:
            return jsonify({
                'success': False,
                'message': 'Conversación no encontrada'
            }), 404
        
        # Crear nuevo mensaje
        new_message = Message(
            conversation_id=conversation_id,
            content=data['content'],
            direction='sent',
            message_type=data.get('message_type', 'text'),
            status='sent',
            created_by=current_user.id
        )
        
        # Actualizar conversación
        conversation.last_message = data['content']
        conversation.last_message_at = datetime.utcnow()
        conversation.status = 'active'
        
        db.session.add(new_message)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Mensaje enviado exitosamente',
            'message_id': new_message.id
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error enviando mensaje: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error enviando mensaje'
        }), 500

@crm_bp.route('/conversations/start', methods=['POST'])
def start_conversation():
    """Iniciar nueva conversación con un contacto"""
    try:
        client_id = current_user.client_id
        data = request.get_json()
        
        if not data.get('contact_id'):
            return jsonify({
                'success': False,
                'message': 'ID de contacto es requerido'
            }), 400
        
        contact = Contact.query.filter_by(
            id=data['contact_id'], 
            client_id=client_id
        ).first()
        
        if not contact:
            return jsonify({
                'success': False,
                'message': 'Contacto no encontrado'
            }), 404
        
        # Verificar si ya existe una conversación activa
        existing_conversation = Conversation.query.filter_by(
            contact_id=data['contact_id'],
            client_id=client_id,
            status='active'
        ).first()
        
        if existing_conversation:
            return jsonify({
                'success': True,
                'conversation_id': existing_conversation.id,
                'message': 'Conversación existente'
            })
        
        # Crear nueva conversación
        new_conversation = Conversation(
            client_id=client_id,
            contact_id=data['contact_id'],
            channel=data.get('channel', contact.preferred_channel),
            status='active',
            last_message='Conversación iniciada',
            last_message_at=datetime.utcnow()
        )
        
        db.session.add(new_conversation)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'conversation_id': new_conversation.id,
            'message': 'Conversación iniciada exitosamente'
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error iniciando conversación: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error iniciando conversación'
        }), 500

# =============================================
# GESTIÓN DE CAMPAÑAS
# =============================================

@crm_bp.route('/campaigns', methods=['GET'])
def get_campaigns():
    """Obtener lista de campañas"""
    try:
        client_id = current_user.client_id
        
        campaigns = Campaign.query.filter_by(client_id=client_id).order_by(
            Campaign.created_at.desc()
        ).all()
        
        campaigns_data = []
        for campaign in campaigns:
            # Calcular estadísticas
            sent_count = CampaignContact.query.filter_by(
                campaign_id=campaign.id, 
                status='sent'
            ).count()
            
            response_count = CampaignContact.query.filter_by(
                campaign_id=campaign.id, 
                status='responded'
            ).count()
            
            response_rate = (response_count / sent_count * 100) if sent_count > 0 else 0
            
            campaigns_data.append({
                'id': campaign.id,
                'name': campaign.name,
                'channel': campaign.channel,
                'status': campaign.status,
                'sent_count': sent_count,
                'response_count': response_count,
                'response_rate': round(response_rate, 1),
                'created_at': campaign.created_at.isoformat() if campaign.created_at else None,
                'scheduled_for': campaign.scheduled_for.isoformat() if campaign.scheduled_for else None
            })
        
        return jsonify({
            'success': True,
            'campaigns': campaigns_data
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo campañas: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error obteniendo campañas'
        }), 500

@crm_bp.route('/campaigns', methods=['POST'])
def create_campaign():
    """Crear nueva campaña"""
    try:
        client_id = current_user.client_id
        data = request.get_json()
        
        # Validar campos requeridos
        required_fields = ['name', 'channel', 'message']
        for field in required_fields:
            if not data.get(field):
                return jsonify({
                    'success': False,
                    'message': f'Campo requerido faltante: {field}'
                }), 400
        
        # Crear nueva campaña
        new_campaign = Campaign(
            client_id=client_id,
            name=data['name'],
            channel=data['channel'],
            message=data['message'],
            segment=data.get('segment', 'all'),
            status='draft',
            scheduled_for=datetime.fromisoformat(data['scheduled_for']) if data.get('scheduled_for') else None,
            created_by=current_user.id
        )
        
        db.session.add(new_campaign)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Campaña creada exitosamente',
            'campaign_id': new_campaign.id
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error creando campaña: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error creando campaña'
        }), 500

@crm_bp.route('/campaigns/<int:campaign_id>/launch', methods=['POST'])
def launch_campaign(campaign_id):
    """Lanzar una campaña"""
    try:
        client_id = current_user.client_id
        
        campaign = Campaign.query.filter_by(
            id=campaign_id, 
            client_id=client_id
        ).first()
        
        if not campaign:
            return jsonify({
                'success': False,
                'message': 'Campaña no encontrada'
            }), 404
        
        if campaign.status != 'draft':
            return jsonify({
                'success': False,
                'message': 'Solo se pueden lanzar campañas en estado borrador'
            }), 400
        
        # Obtener contactos según el segmento
        contacts_query = Contact.query.filter_by(client_id=client_id, is_active=True)
        
        if campaign.segment != 'all':
            contacts_query = contacts_query.filter(Contact.tag == campaign.segment)
        
        contacts = contacts_query.all()
        
        # Crear registros de CampaignContact
        for contact in contacts:
            campaign_contact = CampaignContact(
                campaign_id=campaign_id,
                contact_id=contact.id,
                status='pending'
            )
            db.session.add(campaign_contact)
        
        # Actualizar estado de la campaña
        campaign.status = 'scheduled'
        if not campaign.scheduled_for:
            campaign.scheduled_for = datetime.utcnow()
            campaign.status = 'active'
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Campaña lanzada exitosamente',
            'contacts_count': len(contacts)
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error lanzando campaña: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error lanzando campaña'
        }), 500

# =============================================
# CONFIGURACIÓN DE CANALES
# =============================================

@crm_bp.route('/channels/whatsapp/config', methods=['GET'])
def get_whatsapp_config():
    """Obtener configuración de WhatsApp"""
    try:
        client_id = current_user.client_id
        
        config = ChannelConfig.query.filter_by(
            client_id=client_id, 
            channel='whatsapp'
        ).first()
        
        config_data = {
            'phone_number': config.phone_number if config else '',
            'welcome_message': config.welcome_message if config else '',
            'connected': bool(config and config.is_active),
            'automated_responses': []
        }
        
        # Respuestas automáticas (por implementar)
        config_data['automated_responses'] = [
            {'id': 1, 'name': 'Fuera de horario', 'message': 'Estamos fuera del horario de atención...'},
            {'id': 2, 'name': 'Consulta frecuente', 'message': 'Para consultas frecuentes visita...'}
        ]
        
        return jsonify({
            'success': True,
            'config': config_data
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo configuración de WhatsApp: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error obteniendo configuración de WhatsApp'
        }), 500

@crm_bp.route('/channels/whatsapp/config', methods=['POST'])
def save_whatsapp_config():
    """Guardar configuración de WhatsApp"""
    try:
        client_id = current_user.client_id
        data = request.get_json()
        
        config = ChannelConfig.query.filter_by(
            client_id=client_id, 
            channel='whatsapp'
        ).first()
        
        if not config:
            config = ChannelConfig(
                client_id=client_id,
                channel='whatsapp',
                phone_number=data.get('phone_number', ''),
                welcome_message=data.get('welcome_message', ''),
                is_active=True
            )
            db.session.add(config)
        else:
            config.phone_number = data.get('phone_number', config.phone_number)
            config.welcome_message = data.get('welcome_message', config.welcome_message)
            config.updated_at = datetime.utcnow()
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Configuración de WhatsApp guardada exitosamente'
        })
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error guardando configuración de WhatsApp: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error guardando configuración de WhatsApp'
        }), 500

# =============================================
# MENSAJES MASIVOS
# =============================================

@crm_bp.route('/broadcast', methods=['POST'])
def send_broadcast():
    """Enviar mensaje masivo"""
    try:
        client_id = current_user.client_id
        data = request.get_json()
        
        if not data.get('message') or not data.get('channel'):
            return jsonify({
                'success': False,
                'message': 'Mensaje y canal son requeridos'
            }), 400
        
        # Obtener contactos según el filtro
        contacts_query = Contact.query.filter_by(client_id=client_id, is_active=True)
        
        if data.get('filter') and data['filter'] != 'all':
            contacts_query = contacts_query.filter(Contact.tag == data['filter'])
        
        contacts = contacts_query.all()
        
        # Por ahora solo simulamos el envío
        # En producción, aquí se integraría con los servicios de mensajería
        
        return jsonify({
            'success': True,
            'message': f'Mensaje masivo enviado a {len(contacts)} contactos',
            'contacts_count': len(contacts)
        })
        
    except Exception as e:
        print(f"❌ Error enviando mensaje masivo: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error enviando mensaje masivo'
        }), 500

# =============================================
# REPORTES
# =============================================

@crm_bp.route('/reports/overview', methods=['GET'])
def get_reports_overview():
    """Obtener reportes generales"""
    try:
        client_id = current_user.client_id
        period = request.args.get('period', '30')
        
        # Simular datos de reportes
        reports_data = {
            'period': period,
            'total_conversations': 150,
            'new_contacts': 45,
            'response_rate': 68.5,
            'average_response_time': '2.3 min',
            'top_channels': [
                {'channel': 'WhatsApp', 'percentage': 45},
                {'channel': 'Email', 'percentage': 25},
                {'channel': 'Messenger', 'percentage': 20},
                {'channel': 'Instagram', 'percentage': 10}
            ]
        }
        
        return jsonify({
            'success': True,
            'reports': reports_data
        })
        
    except Exception as e:
        print(f"❌ Error obteniendo reportes: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error obteniendo reportes'
        }), 500

# =============================================
# UTILIDADES
# =============================================

@crm_bp.route('/search', methods=['GET'])
def global_search():
    """Búsqueda global en el CRM"""
    try:
        client_id = current_user.client_id
        query = request.args.get('q', '')
        
        if not query:
            return jsonify({
                'success': True,
                'results': {
                    'contacts': [],
                    'conversations': []
                }
            })
        
        # Buscar en contactos
        contacts = Contact.query.filter(
            Contact.client_id == client_id,
            Contact.is_active == True,
            or_(
                Contact.first_name.ilike(f'%{query}%'),
                Contact.last_name.ilike(f'%{query}%'),
                Contact.email.ilike(f'%{query}%'),
                Contact.phone.ilike(f'%{query}%')
            )
        ).limit(10).all()
        
        contacts_data = []
        for contact in contacts:
            contacts_data.append({
                'id': contact.id,
                'name': f"{contact.first_name} {contact.last_name}",
                'email': contact.email,
                'phone': contact.phone,
                'type': 'contact'
            })
        
        # Buscar en conversaciones (a través de contactos)
        conversations = Conversation.query.join(Contact).filter(
            Conversation.client_id == client_id,
            or_(
                Contact.first_name.ilike(f'%{query}%'),
                Contact.last_name.ilike(f'%{query}%'),
                Conversation.last_message.ilike(f'%{query}%')
            )
        ).limit(10).all()
        
        conversations_data = []
        for conv in conversations:
            contact = Contact.query.get(conv.contact_id)
            if contact:
                conversations_data.append({
                    'id': conv.id,
                    'contact_name': f"{contact.first_name} {contact.last_name}",
                    'last_message': conv.last_message,
                    'type': 'conversation'
                })
        
        return jsonify({
            'success': True,
            'results': {
                'contacts': contacts_data,
                'conversations': conversations_data
            }
        })
        
    except Exception as e:
        print(f"❌ Error en búsqueda global: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error en búsqueda global'
        }), 500