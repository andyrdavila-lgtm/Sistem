// CRM Multi-Tenant System - Versión Completa con Integraciones
class CRM {
    static currentUser = null;
    static currentClient = null;
    static currentTab = 'dashboard';
    static contacts = [];
    static conversations = [];
    static campaigns = [];
    static socialAccounts = [];

    // Inicialización del sistema
    static async initialize() {
        try {
            console.log('🚀 Inicializando sistema CRM...');
            
            // Obtener información del usuario y cliente
            await this.loadUserInfo();
            
            // Configurar event listeners
            this.setupEventListeners();
            
            // Cargar datos iniciales
            await this.loadInitialData();
            
            // Iniciar actualizaciones en tiempo real
            this.startRealTimeUpdates();
            
            console.log('✅ CRM inicializado correctamente');
            
        } catch (error) {
            console.error('❌ Error inicializando CRM:', error);
            this.showError('Error al inicializar el sistema CRM');
        }
    }

    // Cargar información del usuario y cliente
    static async loadUserInfo() {
        try {
            // Simular datos de usuario
            this.currentUser = {
                id: 1,
                name: 'Juan Pérez',
                email: 'juan@empresa.com',
                role: 'user',
                client_id: 1
            };
            
            this.currentClient = {
                id: 1,
                name: 'Empresa ABC'
            };
            
            // Actualizar UI con información del usuario
            this.updateElementText('current-user-name', this.currentUser.name);
            this.updateElementText('current-client-name', this.currentClient.name);
            
        } catch (error) {
            console.error('❌ Error cargando información del usuario:', error);
            throw new Error('Error cargando información del usuario');
        }
    }

    // ========== CONFIGURACIÓN DE EVENT LISTENERS ==========
    static setupEventListeners() {
        console.log('🔧 Configurando event listeners...');
        
        // Event listener para tecla Escape en modales
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
        });

        // Event listener para clicks fuera de modales
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal-overlay')) {
                this.closeAllModals();
            }
        });

        // Event listener para búsqueda global
        const globalSearch = document.getElementById('global-search');
        if (globalSearch) {
            globalSearch.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.handleGlobalSearch();
                }
            });
        }

        // Event listener para búsqueda de contactos
        const contactsSearch = document.getElementById('contacts-search');
        if (contactsSearch) {
            contactsSearch.addEventListener('input', this.debounce(() => {
                this.searchContacts();
            }, 300));
        }

        // Event listener para vista previa de broadcast
        const broadcastMessage = document.getElementById('broadcast-message');
        if (broadcastMessage) {
            broadcastMessage.addEventListener('input', () => {
                this.updateBroadcastPreview();
            });
        }

        console.log('✅ Event listeners configurados');
    }

    // ========== GESTIÓN DE PESTAÑAS ==========
    static switchTab(tabName) {
        console.log(`🔄 Cambiando a pestaña: ${tabName}`);
        
        // Validar que la pestaña existe
        const tabContent = document.getElementById(`tab-${tabName}`);
        if (!tabContent) {
            console.error(`❌ Pestaña ${tabName} no encontrada`);
            this.showError(`No se pudo cargar la pestaña ${tabName}`);
            return;
        }

        // Ocultar todas las pestañas de contenido
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Mostrar pestaña seleccionada
        tabContent.classList.add('active');
        
        // Actualizar tabs activos en la navegación
        document.querySelectorAll('.dashboard-tabs .tab').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Encontrar y activar el tab correcto
        const activeTab = document.querySelector(`[data-tab="${tabName}"]`);
        if (activeTab) {
            activeTab.classList.add('active');
        }
        
        this.currentTab = tabName;
        
        // Cargar datos específicos de la pestaña
        this.loadTabData(tabName);
    }

    static loadTabData(tabName) {
        console.log(`📂 Cargando datos para pestaña: ${tabName}`);
        
        switch(tabName) {
            case 'dashboard':
                this.loadDashboardStats();
                break;
            case 'contacts':
                this.loadContacts();
                break;
            case 'conversations':
                this.loadConversations();
                break;
            case 'campaigns':
                this.loadCampaigns();
                break;
            case 'reports':
                this.loadReports();
                break;
        }
    }

    // ========== DASHBOARD ==========
    static async loadDashboardStats() {
        try {
            console.log('📊 Cargando estadísticas del dashboard...');
            
            // Simular datos del dashboard
            const stats = {
                totalContacts: 1542,
                activeConversations: 28,
                pendingTasks: 12,
                conversionRate: 24.5,
                newLeads: 45,
                contactsTrend: 12,
                conversationsTrend: 8,
                tasksTrend: -5,
                conversionTrend: 3
            };
            
            // Actualizar estadísticas principales
            this.updateElementText('total-contacts', stats.totalContacts.toLocaleString());
            this.updateElementText('active-conversations', stats.activeConversations.toLocaleString());
            this.updateElementText('pending-tasks', stats.pendingTasks.toLocaleString());
            this.updateElementText('conversion-rate', `${stats.conversionRate}%`);
            
            // Actualizar sidebar
            this.updateElementText('sidebar-total-clients', stats.totalContacts.toLocaleString());
            this.updateElementText('sidebar-new-leads', stats.newLeads.toLocaleString());
            this.updateElementText('sidebar-pending-tasks', stats.pendingTasks.toLocaleString());
            
            // Actualizar tendencias
            this.updateElementText('contacts-trend', `${stats.contactsTrend}%`);
            this.updateElementText('conversations-trend', `${stats.conversationsTrend}%`);
            this.updateElementText('tasks-trend', `${stats.tasksTrend}%`);
            this.updateElementText('conversion-trend', `${stats.conversionTrend}%`);
            
            // Cargar actividad por canal
            await this.loadChannelActivity();
            
            // Cargar conversaciones recientes
            await this.loadRecentConversations();
            
            // Cargar estadísticas de conversaciones
            await this.loadConversationStats();
            
            console.log('✅ Dashboard cargado correctamente');
            
        } catch (error) {
            console.error('❌ Error cargando estadísticas del dashboard:', error);
            this.showError('Error cargando estadísticas del dashboard');
        }
    }

    static async loadChannelActivity() {
        try {
            const period = document.getElementById('channel-activity-filter')?.value || '7';
            
            // Simular datos de actividad por canal
            const channelData = [
                { name: 'WhatsApp', count: 85, color: '#25D366' },
                { name: 'Messenger', count: 65, color: '#006AFF' },
                { name: 'Instagram', count: 45, color: '#E4405F' },
                { name: 'Email', count: 30, color: '#EA4335' }
            ];
            
            const chartContainer = document.getElementById('channel-activity-chart');
            if (chartContainer) {
                chartContainer.innerHTML = this.generateChannelActivityChart(channelData);
            }
            
        } catch (error) {
            console.error('❌ Error cargando actividad por canal:', error);
        }
    }

    static generateChannelActivityChart(data) {
        const maxValue = Math.max(...data.map(item => item.count));
        const maxHeight = 150; // Altura máxima en píxeles
        
        return `
            <div class="chart-bars">
                ${data.map(channel => `
                    <div class="chart-bar" 
                         style="height: ${(channel.count / maxValue) * maxHeight}px; background-color: ${secHtml(channel.color)}" 
                         data-channel="${secHtml(channel.name)}"
                         title="${secHtml(channel.name)}: ${secHtml(channel.count)} interacciones">
                    </div>
                `).join('')}
            </div>
            <div class="chart-labels">
                ${data.map(channel => `
                    <span>
                        <div class="channel-color" style="background-color: ${secHtml(channel.color)}"></div>
                        ${secHtml(channel.name)}
                    </span>
                `).join('')}
            </div>
        `;
    }

    static async loadConversationStats() {
        try {
            const container = document.getElementById('conversation-stats');
            if (!container) return;
            
            // Simular datos de estado de conversaciones
            const stats = [
                { status: 'new', count: 15, label: 'Nuevas', color: 'new' },
                { status: 'active', count: 28, label: 'Activas', color: 'active' },
                { status: 'pending', count: 12, label: 'Pendientes', color: 'pending' },
                { status: 'resolved', count: 45, label: 'Resueltas', color: 'resolved' }
            ];
            
            container.innerHTML = stats.map(stat => `
                <div class="conversation-stat">
                    <div class="stat-dot ${secHtml(stat.color)}"></div>
                    <span>${secHtml(stat.label)} (${secHtml(stat.count)})</span>
                </div>
            `).join('');
            
        } catch (error) {
            console.error('❌ Error cargando estadísticas de conversaciones:', error);
        }
    }

    static async loadRecentConversations() {
        try {
            // Simular datos de conversaciones recientes
            const conversations = [
                {
                    id: 1,
                    contactName: 'María González',
                    channel: 'whatsapp',
                    lastMessage: 'Hola, me interesa el servicio premium que ofrecen...',
                    lastMessageAt: new Date(Date.now() - 5 * 60000).toISOString(),
                    unread: true,
                    unreadCount: 3
                },
                {
                    id: 2,
                    contactName: 'Carlos López',
                    channel: 'messenger',
                    lastMessage: '¿Podrían enviarme más información sobre los precios?',
                    lastMessageAt: new Date(Date.now() - 15 * 60000).toISOString(),
                    unread: false,
                    unreadCount: 0
                }
            ];
            
            const container = document.getElementById('recent-conversations-list');
            if (container) {
                container.innerHTML = conversations.map(conv => `
                    <div class="conversation-item ${conv.unread ? 'unread' : ''}" onclick="CRM.openConversation(${secArg(conv.id)})">
                        <div class="conversation-avatar">
                            <i class="${secHtml(this.getChannelIcon(conv.channel))}"></i>
                        </div>
                        <div class="conversation-content">
                            <div class="conversation-header">
                                <span class="contact-name">${secHtml(conv.contactName)}</span>
                                <span class="conversation-time">${secHtml(this.formatTime(conv.lastMessageAt))}</span>
                            </div>
                            <div class="conversation-preview">
                                ${secHtml(conv.lastMessage)}
                            </div>
                        </div>
                        ${conv.unreadCount > 0 ? `
                            <div class="conversation-badge">${secHtml(conv.unreadCount)}</div>
                        ` : ''}
                    </div>
                `).join('');
            }
            
        } catch (error) {
            console.error('❌ Error cargando conversaciones recientes:', error);
        }
    }

    // ========== GESTIÓN DE CONTACTOS ==========
    static async loadContacts(filters = {}) {
        try {
            // Simular datos de contactos
            this.contacts = [
                {
                    id: 1,
                    firstName: 'María',
                    lastName: 'González',
                    email: 'maria@email.com',
                    phone: '+1 234 567 890',
                    preferredChannel: 'whatsapp',
                    tag: 'client',
                    lastInteraction: new Date().toISOString()
                },
                {
                    id: 2,
                    firstName: 'Carlos',
                    lastName: 'López',
                    email: 'carlos@email.com',
                    phone: '+1 234 567 891',
                    preferredChannel: 'messenger',
                    tag: 'prospect',
                    lastInteraction: new Date(Date.now() - 24 * 60 * 60000).toISOString()
                }
            ];
            
            // Aplicar filtros
            let filteredContacts = this.applyContactFilters(this.contacts, filters);
            this.renderContactsList(filteredContacts);
            
        } catch (error) {
            console.error('❌ Error cargando contactos:', error);
            this.showError('Error cargando contactos');
        }
    }

    static applyContactFilters(contacts, filters) {
        let filtered = [...contacts];
        
        if (filters.search) {
            const searchTerm = filters.search.toLowerCase();
            filtered = filtered.filter(contact => 
                contact.firstName.toLowerCase().includes(searchTerm) ||
                contact.lastName.toLowerCase().includes(searchTerm) ||
                contact.email.toLowerCase().includes(searchTerm)
            );
        }
        
        if (filters.status && filters.status !== 'all') {
            filtered = filtered.filter(contact => contact.tag === filters.status);
        }
        
        if (filters.channel && filters.channel !== 'all') {
            filtered = filtered.filter(contact => contact.preferredChannel === filters.channel);
        }
        
        return filtered;
    }

    static renderContactsList(contacts) {
        const container = document.getElementById('contacts-list-container');
        if (!container) return;
        
        if (contacts.length === 0) {
            container.innerHTML = this.getEmptyStateHTML('contactos', 'Agregar primer contacto');
            return;
        }
        
        container.innerHTML = contacts.map(contact => `
            <div class="contact-card">
                <div class="contact-header">
                    <div class="contact-avatar" style="background-color: ${secHtml(this.stringToColor(contact.firstName + ' ' + contact.lastName))}">
                        ${secHtml(contact.firstName.charAt(0))}${secHtml(contact.lastName.charAt(0))}
                    </div>
                    <div class="contact-info">
                        <h4>${secHtml(contact.firstName)} ${secHtml(contact.lastName)}</h4>
                        <span class="contact-tag ${secHtml(contact.tag)}">${secHtml(this.getTagLabel(contact.tag))}</span>
                    </div>
                    <div class="contact-actions">
                        <button class="icon-btn" onclick="event.stopPropagation(); CRM.viewContactDetails(${secArg(contact.id)})" title="Ver detalles">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="icon-btn" onclick="event.stopPropagation(); CRM.startConversation(${secArg(contact.id)})" title="Iniciar conversación">
                            <i class="fas fa-comment"></i>
                        </button>
                    </div>
                </div>
                <div class="contact-details">
                    ${contact.phone ? `
                        <div class="contact-channel">
                            <i class="${secHtml(this.getChannelIcon(contact.preferredChannel))}"></i> ${secHtml(contact.phone)}
                        </div>
                    ` : ''}
                    ${contact.email ? `
                        <div class="contact-email">
                            <i class="fas fa-envelope"></i> ${secHtml(contact.email)}
                        </div>
                    ` : ''}
                </div>
                <div class="contact-footer">
                    <span class="last-interaction">Última interacción: ${secHtml(this.formatTime(contact.lastInteraction))}</span>
                </div>
            </div>
        `).join('');
    }

    static searchContacts() {
        const searchInput = document.getElementById('contacts-search');
        const statusFilter = document.getElementById('contacts-status-filter');
        const channelFilter = document.getElementById('contacts-channel-filter');
        
        this.loadContacts({
            search: searchInput?.value || '',
            status: statusFilter?.value || 'all',
            channel: channelFilter?.value || 'all'
        });
    }

    static filterContacts() {
        this.searchContacts();
    }

    // ========== GESTIÓN DE CONVERSACIONES ==========
    static async loadConversations(filter = 'all') {
        try {
            // Simular datos de conversaciones
            this.conversations = [
                {
                    id: 1,
                    contactName: 'María González',
                    channel: 'whatsapp',
                    lastMessage: 'Hola, me interesa el servicio premium...',
                    lastMessageAt: new Date().toISOString(),
                    unread: true,
                    unreadCount: 3,
                    contactOnline: true,
                    contactPhone: '+1 234 567 890',
                    messages: [
                        {
                            content: 'Hola, me interesa el servicio premium que ofrecen',
                            direction: 'received',
                            timestamp: new Date(Date.now() - 10 * 60000).toISOString()
                        },
                        {
                            content: '¡Hola María! Claro, con gusto te ayudo. ¿Qué información específica necesitas?',
                            direction: 'sent',
                            timestamp: new Date(Date.now() - 5 * 60000).toISOString()
                        }
                    ]
                }
            ];
            
            this.renderConversationsSidebar(filter);
            
        } catch (error) {
            console.error('❌ Error cargando conversaciones:', error);
            this.showError('Error cargando conversaciones');
        }
    }

    static renderConversationsSidebar(filter) {
        const container = document.getElementById('conversations-sidebar-list');
        if (!container) return;
        
        let filteredConversations = this.conversations;
        
        if (filter === 'unread') {
            filteredConversations = filteredConversations.filter(conv => conv.unread);
        } else if (filter === 'assigned') {
            // Simular conversaciones asignadas
            filteredConversations = filteredConversations.filter(conv => conv.id % 2 === 0);
        }
        
        container.innerHTML = filteredConversations.map(conv => `
            <div class="conversation-sidebar-item ${conv.unread ? 'unread' : ''}" 
                 onclick="CRM.openConversation(${secArg(conv.id)})">
                <div class="conversation-avatar-small">
                    <i class="${secHtml(this.getChannelIcon(conv.channel))}"></i>
                </div>
                <div class="conversation-info">
                    <div class="contact-name">${secHtml(conv.contactName)}</div>
                    <div class="last-message">${secHtml(conv.lastMessage)}</div>
                </div>
                <div class="conversation-meta">
                    <div class="conversation-time">${secHtml(this.formatTime(conv.lastMessageAt))}</div>
                    ${conv.unreadCount > 0 ? `
                        <div class="unread-badge">${secHtml(conv.unreadCount)}</div>
                    ` : ''}
                </div>
            </div>
        `).join('');
    }

    static async openConversation(conversationId) {
        try {
            const conversation = this.conversations.find(c => c.id === conversationId);
            if (!conversation) {
                this.showError('Conversación no encontrada');
                return;
            }
            
            this.renderConversationDetail(conversation);
            
        } catch (error) {
            console.error('❌ Error abriendo conversación:', error);
            this.showError('Error abriendo conversación');
        }
    }

    static renderConversationDetail(conversation) {
        const container = document.getElementById('conversation-detail');
        if (!container) return;
        
        container.innerHTML = `
            <div class="conversation-header-detail">
                <div class="conversation-contact">
                    <div class="contact-avatar-small" style="background-color: ${secHtml(this.stringToColor(conversation.contactName))}">
                        ${secHtml(conversation.contactName.split(' ').map(n => n[0]).join(''))}
                    </div>
                    <div>
                        <h4>${secHtml(conversation.contactName)}</h4>
                        <span class="contact-status ${conversation.contactOnline ? 'online' : 'offline'}">
                            ${conversation.contactOnline ? 'En línea' : 'Desconectado'}
                        </span>
                    </div>
                </div>
                <div class="conversation-actions">
                    <button class="icon-btn" onclick="CRM.startCall('${secJs(conversation.contactPhone)}')" title="Llamar">
                        <i class="fas fa-phone"></i>
                    </button>
                    <button class="icon-btn" onclick="CRM.startVideoCall('${secJs(conversation.contactPhone)}')" title="Videollamada">
                        <i class="fas fa-video"></i>
                    </button>
                </div>
            </div>
            <div class="conversation-messages" id="conversation-messages">
                ${conversation.messages.map(msg => `
                    <div class="message ${secHtml(msg.direction)}">
                        <div class="message-content">${secHtml(msg.content)}</div>
                        <div class="message-time">${secHtml(this.formatTime(msg.timestamp, true))}</div>
                    </div>
                `).join('')}
            </div>
            <div class="conversation-input">
                <input type="text" 
                       id="message-input-${secHtml(conversation.id)}" 
                       placeholder="Escribe un mensaje..." 
                       class="message-input"
                       onkeypress="CRM.handleMessageKeypress(event, ${secArg(conversation.id)})">
                <button class="send-btn" onclick="CRM.sendMessage(${secArg(conversation.id)})" title="Enviar mensaje">
                    <i class="fas fa-paper-plane"></i>
                </button>
            </div>
        `;
        
        // Scroll al final de los mensajes
        const messagesContainer = document.getElementById('conversation-messages');
        if (messagesContainer) {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }
    }

    static async sendMessage(conversationId) {
        const input = document.getElementById(`message-input-${conversationId}`);
        if (!input) return;
        
        const message = input.value.trim();
        if (!message) return;
        
        try {
            // Simular envío de mensaje
            await this.simulateAPICall(1000);
            
            // Aquí iría la llamada real a la API
            input.value = '';
            this.showSuccess('Mensaje enviado');
            
        } catch (error) {
            console.error('❌ Error enviando mensaje:', error);
            this.showError('Error enviando mensaje');
        }
    }

    static handleMessageKeypress(event, conversationId) {
        if (event.key === 'Enter') {
            this.sendMessage(conversationId);
        }
    }

    // ========== GESTIÓN DE CAMPAÑAS ==========
    static async loadCampaigns() {
        try {
            // Simular datos de campañas
            this.campaigns = [
                {
                    id: 1,
                    name: 'Campaña WhatsApp Primavera',
                    channel: 'whatsapp',
                    status: 'active',
                    sentCount: 1250,
                    responseCount: 312,
                    responseRate: 25
                },
                {
                    id: 2,
                    name: 'Newsletter Marzo',
                    channel: 'email',
                    status: 'completed',
                    sentCount: 5000,
                    responseCount: 750,
                    responseRate: 15
                }
            ];
            
            this.renderCampaignsList();
            
        } catch (error) {
            console.error('❌ Error cargando campañas:', error);
            this.showError('Error cargando campañas');
        }
    }

    static renderCampaignsList() {
        const container = document.getElementById('campaigns-list-container');
        if (!container) return;
        
        if (this.campaigns.length === 0) {
            container.innerHTML = this.getEmptyStateHTML('campañas', 'Crear primera campaña');
            return;
        }
        
        container.innerHTML = this.campaigns.map(campaign => `
            <div class="campaign-card">
                <div class="campaign-header">
                    <h4>${secHtml(campaign.name)}</h4>
                    <span class="campaign-status ${secHtml(campaign.status)}">${secHtml(this.getCampaignStatusLabel(campaign.status))}</span>
                </div>
                <div class="campaign-details">
                    <div class="campaign-channel">
                        <i class="${secHtml(this.getChannelIcon(campaign.channel))}"></i> ${secHtml(this.capitalizeFirst(campaign.channel))}
                    </div>
                    <div class="campaign-stats">
                        <span>Enviados: ${secHtml(campaign.sentCount)}</span>
                        <span>Respuestas: ${secHtml(campaign.responseCount)}</span>
                        <span>Tasa: ${secHtml(campaign.responseRate)}%</span>
                    </div>
                </div>
                <div class="campaign-actions">
                    <button class="btn-small" onclick="CRM.viewCampaignDetails(${secArg(campaign.id)})">
                        Ver Detalles
                    </button>
                    ${campaign.status === 'draft' ? `
                        <button class="btn-small btn-primary" onclick="CRM.launchCampaign(${secArg(campaign.id)})">
                            Lanzar
                        </button>
                    ` : ''}
                </div>
            </div>
        `).join('');
    }

    // ========== GESTIÓN DE INTEGRACIONES ==========
    static async loadIntegrations() {
        try {
            // En producción, esto haría una llamada real a la API
            // const response = await this.apiCall('/api/integrations/social-accounts');
            
            // Simular respuesta de la API
            const response = {
                success: true,
                accounts: [
                    { platform: 'whatsapp', connected: true, name: 'WhatsApp Business' },
                    { platform: 'facebook', connected: false, name: 'Facebook Messenger' },
                    { platform: 'instagram', connected: false, name: 'Instagram' }
                ]
            };
            
            if (response.success) {
                this.socialAccounts = response.accounts;
                this.renderSocialAccounts();
            }
        } catch (error) {
            console.error('❌ Error cargando integraciones:', error);
            this.showError('Error cargando configuraciones de integración');
        }
    }

    static renderSocialAccounts() {
        const container = document.getElementById('channel-status-container');
        if (!container) return;
        
        const accounts = [
            { platform: 'whatsapp', connected: this.socialAccounts.some(acc => acc.platform === 'whatsapp' && acc.connected) },
            { platform: 'messenger', connected: this.socialAccounts.some(acc => acc.platform === 'facebook' && acc.connected) },
            { platform: 'instagram', connected: this.socialAccounts.some(acc => acc.platform === 'instagram' && acc.connected) },
            { platform: 'email', connected: true } // Email siempre está disponible
        ];
        
        container.innerHTML = accounts.map(account => `
            <div class="channel-item ${account.connected ? 'online' : 'offline'}">
                <i class="${secHtml(this.getChannelIcon(account.platform))}"></i>
                <span>${secHtml(this.capitalizeFirst(account.platform))}</span>
                <div class="status-dot"></div>
            </div>
        `).join('');
    }

    // ========== CONFIGURACIÓN AVANZADA DE WHATSAPP ==========
    static async openWhatsAppConfigModal() {
        this.openModal('whatsappConfigModal');
        await this.loadWhatsAppConfig();
    }

    static async loadWhatsAppConfig() {
        try {
            // En producción, esto haría una llamada real a la API
            // const response = await this.apiCall('/api/integrations/whatsapp/config');
            
            // Simular respuesta de la API
            const response = {
                success: true,
                config: {
                    phone_number: '+1 234 567 890',
                    business_id: '123456789',
                    access_token: '••••••••••',
                    welcome_message: '¡Hola! Gracias por contactarnos. ¿En qué podemos ayudarte?',
                    is_active: true
                }
            };
            
            if (response.success && response.config) {
                const config = response.config;
                
                document.getElementById('whatsapp-business-number').value = config.phone_number || '';
                document.getElementById('whatsapp-business-id').value = config.business_id || '';
                document.getElementById('whatsapp-access-token').value = config.access_token || '';
                document.getElementById('whatsapp-welcome-message').value = config.welcome_message || '';
                
                this.updateWhatsAppStatus(config.is_active);
            }
        } catch (error) {
            console.error('❌ Error cargando configuración de WhatsApp:', error);
            this.showError('Error cargando configuración de WhatsApp');
        }
    }

    static updateWhatsAppStatus(connected) {
        const statusIndicator = document.getElementById('whatsapp-status-indicator');
        const statusText = document.getElementById('whatsapp-status-text');
        
        if (statusIndicator && statusText) {
            if (connected) {
                statusIndicator.className = 'status-indicator connected';
                statusText.textContent = 'Conectado';
            } else {
                statusIndicator.className = 'status-indicator disconnected';
                statusText.textContent = 'Desconectado';
            }
        }
    }

    static async testWhatsAppConnection() {
        try {
            this.showInfo('Probando conexión con WhatsApp...');
            
            // Simular prueba de conexión
            await this.simulateAPICall(2000);
            
            // En producción, esto haría una llamada real a la API
            // const response = await this.apiCall('/api/integrations/whatsapp/test-connection', {
            //     method: 'POST'
            // });
            
            const response = { success: true, message: 'Conexión exitosa' };
            
            if (response.success) {
                this.showSuccess('Conexión con WhatsApp exitosa');
                this.updateWhatsAppStatus(true);
            } else {
                this.showError('Error en la conexión: ' + response.message);
                this.updateWhatsAppStatus(false);
            }
        } catch (error) {
            console.error('❌ Error probando conexión de WhatsApp:', error);
            this.showError('Error probando conexión');
        }
    }

    static async saveWhatsAppConfig() {
        try {
            const config = {
                phone_number: document.getElementById('whatsapp-business-number').value,
                business_id: document.getElementById('whatsapp-business-id').value,
                access_token: document.getElementById('whatsapp-access-token').value,
                welcome_message: document.getElementById('whatsapp-welcome-message').value,
                is_active: true
            };
            
            if (!config.phone_number || !config.business_id || !config.access_token) {
                this.showError('Todos los campos obligatorios deben ser llenados');
                return;
            }
            
            // Simular guardado en API
            await this.simulateAPICall(1500);
            
            // En producción, esto haría una llamada real a la API
            // const response = await this.apiCall('/api/integrations/whatsapp/config', {
            //     method: 'POST',
            //     body: JSON.stringify(config)
            // });
            
            const response = { success: true, message: 'Configuración guardada' };
            
            if (response.success) {
                this.showSuccess('Configuración de WhatsApp guardada correctamente');
                await this.loadIntegrations(); // Recargar integraciones
                this.closeModal('whatsappConfigModal');
            } else {
                this.showError('Error guardando configuración: ' + response.message);
            }
        } catch (error) {
            console.error('❌ Error guardando configuración de WhatsApp:', error);
            this.showError('Error guardando configuración');
        }
    }

    // ========== INTEGRACIÓN CON FACEBOOK ==========
    static async openFacebookAuth() {
        this.openModal('facebookAuthModal');
    }

    static async connectFacebook() {
        try {
            const accessToken = document.getElementById('facebook-access-token').value;
            if (!accessToken) {
                this.showError('El token de acceso es requerido');
                return;
            }
            
            this.showInfo('Conectando con Facebook...');
            
            // Simular conexión
            await this.simulateAPICall(2000);
            
            // En producción, esto haría una llamada real a la API
            // const response = await this.apiCall('/api/integrations/facebook/auth', {
            //     method: 'POST',
            //     body: JSON.stringify({ access_token: accessToken })
            // });
            
            const response = { success: true, message: 'Conexión exitosa' };
            
            if (response.success) {
                this.showSuccess('Facebook conectado exitosamente');
                this.closeModal('facebookAuthModal');
                await this.loadIntegrations();
            } else {
                this.showError('Error conectando Facebook: ' + response.message);
            }
        } catch (error) {
            console.error('❌ Error conectando Facebook:', error);
            this.showError('Error en la conexión');
        }
    }

    // ========== INTEGRACIÓN CON INSTAGRAM ==========
    static async openInstagramAuth() {
        this.openModal('instagramAuthModal');
    }

    static async connectInstagram() {
        try {
            const accessToken = document.getElementById('instagram-access-token').value;
            if (!accessToken) {
                this.showError('El token de acceso es requerido');
                return;
            }
            
            this.showInfo('Conectando con Instagram...');
            
            // Simular conexión
            await this.simulateAPICall(2000);
            
            // En producción, esto haría una llamada real a la API
            // const response = await this.apiCall('/api/integrations/instagram/auth', {
            //     method: 'POST',
            //     body: JSON.stringify({ access_token: accessToken })
            // });
            
            const response = { success: true, message: 'Conexión exitosa' };
            
            if (response.success) {
                this.showSuccess('Instagram conectado exitosamente');
                this.closeModal('instagramAuthModal');
                await this.loadIntegrations();
            } else {
                this.showError('Error conectando Instagram: ' + response.message);
            }
        } catch (error) {
            console.error('❌ Error conectando Instagram:', error);
            this.showError('Error en la conexión');
        }
    }

    // ========== ENVÍO DE MENSAJES ==========
    static async sendWhatsAppMessage(phoneNumber, message) {
        try {
            // En producción, esto haría una llamada real a la API
            // const response = await this.apiCall('/api/integrations/whatsapp/send-message', {
            //     method: 'POST',
            //     body: JSON.stringify({
            //         to: phoneNumber,
            //         message: message
            //     })
            // });
            
            // Simular envío
            await this.simulateAPICall(1000);
            const response = { success: true, message: 'Mensaje enviado' };
            
            if (response.success) {
                this.showSuccess('Mensaje de WhatsApp enviado');
                return true;
            } else {
                this.showError('Error enviando mensaje: ' + response.message);
                return false;
            }
        } catch (error) {
            console.error('❌ Error enviando mensaje de WhatsApp:', error);
            this.showError('Error enviando mensaje');
            return false;
        }
    }

    // ========== FUNCIÓN API CALL SIMULADA ==========
    static async apiCall(endpoint, options = {}) {
        // En producción, esto se conectaría con una API real
        console.log(`📡 Llamando a API: ${endpoint}`, options);
        
        // Simular delay de red
        await this.simulateAPICall(1000);
        
        // Simular respuestas básicas para desarrollo
        return { success: true, message: 'Operación simulada exitosa' };
    }

    // ========== GESTIÓN DE MODALES ==========
    static openNewContactModal() {
        this.openModal('newContactModal');
        const form = document.getElementById('newContactForm');
        if (form) form.reset();
    }

    static openCampaignModal() {
        this.openModal('campaignModal');
        const form = document.getElementById('campaignForm');
        if (form) form.reset();
    }

    static openBroadcastModal() {
        this.openModal('broadcastModal');
        const form = document.getElementById('broadcastForm');
        if (form) form.reset();
        this.updateBroadcastPreview();
    }

    static updateBroadcastPreview() {
        const message = document.getElementById('broadcast-message')?.value || '';
        const preview = document.getElementById('broadcast-preview');
        if (preview) {
            preview.textContent = message || 'El mensaje se mostrará aquí...';
        }
    }

    static openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }

    static closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    }

    static closeAllModals() {
        document.querySelectorAll('.modal-overlay').forEach(modal => {
            modal.classList.remove('active');
        });
        document.body.style.overflow = '';
    }

    // ========== FUNCIONES PRINCIPALES ==========
    static async loadInitialData() {
        await Promise.all([
            this.loadDashboardStats(),
            this.loadContacts(),
            this.loadConversations(),
            this.loadCampaigns(),
            this.loadIntegrations(), // Reemplaza loadSocialAccounts
            this.loadChannelStatus()
        ]);
    }

    static async loadSocialAccounts() {
        // Mantener para compatibilidad, pero usar loadIntegrations en su lugar
        await this.loadIntegrations();
    }

    static async loadChannelStatus() {
        // Esta función ahora es manejada por renderSocialAccounts
        const container = document.getElementById('channel-status-container');
        if (!container) return;
        
        // Si no hay integraciones cargadas, mostrar estado por defecto
        if (this.socialAccounts.length === 0) {
            const accounts = [
                { platform: 'whatsapp', connected: true },
                { platform: 'messenger', connected: true },
                { platform: 'instagram', connected: false },
                { platform: 'email', connected: true }
            ];
            
            container.innerHTML = accounts.map(account => `
                <div class="channel-item ${account.connected ? 'online' : 'offline'}">
                    <i class="${secHtml(this.getChannelIcon(account.platform))}"></i>
                    <span>${secHtml(this.capitalizeFirst(account.platform))}</span>
                    <div class="status-dot"></div>
                </div>
            `).join('');
        }
    }

    static startRealTimeUpdates() {
        // Actualizaciones en tiempo real cada 30 segundos
        setInterval(() => {
            if (this.currentTab === 'dashboard') {
                this.loadDashboardStats();
            }
        }, 30000);
    }

    // ========== FUNCIONES DE FORMULARIOS ==========
    static async saveContact() {
        try {
            const contactData = {
                firstName: document.getElementById('contact-first-name')?.value || '',
                lastName: document.getElementById('contact-last-name')?.value || '',
                email: document.getElementById('contact-email')?.value || '',
                phone: document.getElementById('contact-phone')?.value || '',
                preferredChannel: document.getElementById('contact-preferred-channel')?.value || 'whatsapp',
                tag: document.getElementById('contact-tag')?.value || 'prospect',
                notes: document.getElementById('contact-notes')?.value || ''
            };
            
            if (!contactData.firstName || !contactData.lastName) {
                this.showError('Nombre y apellido son obligatorios');
                return;
            }
            
            await this.simulateAPICall(1000);
            
            this.closeModal('newContactModal');
            this.showSuccess('Contacto guardado exitosamente');
            await this.loadContacts();
            
        } catch (error) {
            console.error('❌ Error guardando contacto:', error);
            this.showError('Error guardando contacto');
        }
    }

    static async saveCampaign() {
        try {
            const campaignData = {
                name: document.getElementById('campaign-name')?.value || '',
                channel: document.getElementById('campaign-channel')?.value || 'whatsapp',
                segment: document.getElementById('campaign-segment')?.value || 'all',
                message: document.getElementById('campaign-message')?.value || '',
                schedule: document.getElementById('campaign-schedule')?.value || ''
            };
            
            if (!campaignData.name || !campaignData.channel || !campaignData.message) {
                this.showError('Nombre, canal y mensaje son obligatorios');
                return;
            }
            
            await this.simulateAPICall(1500);
            
            this.closeModal('campaignModal');
            this.showSuccess('Campaña creada exitosamente');
            await this.loadCampaigns();
            
        } catch (error) {
            console.error('❌ Error creando campaña:', error);
            this.showError('Error creando campaña');
        }
    }

    static async sendBroadcast() {
        try {
            const broadcastData = {
                message: document.getElementById('broadcast-message')?.value || '',
                channel: document.getElementById('broadcast-channel')?.value || 'whatsapp',
                filter: document.getElementById('broadcast-filter')?.value || 'all'
            };
            
            if (!broadcastData.message) {
                this.showError('El mensaje es obligatorio');
                return;
            }
            
            await this.simulateAPICall(2000);
            
            this.closeModal('broadcastModal');
            this.showSuccess('Mensaje masivo enviado exitosamente');
            
        } catch (error) {
            console.error('❌ Error enviando mensaje masivo:', error);
            this.showError('Error enviando mensaje masivo');
        }
    }

    // ========== FUNCIONES DE UTILIDAD ==========
    static getChannelIcon(channel) {
        const icons = {
            whatsapp: 'fab fa-whatsapp',
            messenger: 'fab fa-facebook-messenger',
            instagram: 'fab fa-instagram',
            email: 'fas fa-envelope',
            sms: 'fas fa-sms'
        };
        return icons[channel] || 'fas fa-comment';
    }

    static getTagLabel(tag) {
        const labels = {
            prospect: 'Prospecto',
            qualified: 'Lead calificado',
            client: 'Cliente',
            vendor: 'Proveedor'
        };
        return labels[tag] || tag;
    }

    static getCampaignStatusLabel(status) {
        const labels = {
            draft: 'Borrador',
            scheduled: 'Programada',
            active: 'Activa',
            completed: 'Completada',
            cancelled: 'Cancelada'
        };
        return labels[status] || status;
    }

    static formatTime(timestamp, includeTime = false) {
        if (!timestamp) return 'Nunca';
        
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);
        
        if (diffMins < 1) return 'Ahora';
        if (diffMins < 60) return `Hace ${diffMins} min`;
        if (diffHours < 24) return `Hace ${diffHours} h`;
        if (diffDays === 1) return 'Ayer';
        if (diffDays < 7) return `Hace ${diffDays} días`;
        
        if (includeTime) {
            return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        
        return date.toLocaleDateString();
    }

    static stringToColor(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        const hue = hash % 360;
        return `hsl(${hue}, 70%, 60%)`;
    }

    static updateElementText(elementId, text) {
        const element = document.getElementById(elementId);
        if (element) element.textContent = text;
    }

    static debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    static capitalizeFirst(string) {
        return string.charAt(0).toUpperCase() + string.slice(1);
    }

    static getEmptyStateHTML(type, actionText) {
        return `
            <div class="empty-state">
                <i class="fas fa-${secHtml(this.getEmptyStateIcon(type))} fa-3x"></i>
                <p>No se encontraron ${secHtml(type)}</p>
                <button class="btn-primary" onclick="CRM.open${secArg(actionText.replace(' ', ''))}()">
                    <i class="fas fa-plus"></i> ${secHtml(actionText)}
                </button>
            </div>
        `;
    }

    static getEmptyStateIcon(type) {
        const icons = {
            'contactos': 'users',
            'campañas': 'bullhorn',
            'conversaciones': 'comments',
            'reportes': 'chart-line'
        };
        return icons[type] || 'inbox';
    }

    static async simulateAPICall(delay = 1000) {
        return new Promise(resolve => setTimeout(resolve, delay));
    }

    // ========== NOTIFICACIONES ==========
    static showError(message) {
        this.showNotification(message, 'error');
    }

    static showSuccess(message) {
        this.showNotification(message, 'success');
    }

    static showInfo(message) {
        this.showNotification(message, 'info');
    }

    static showNotification(message, type = 'info') {
        // Crear notificación
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <i class="fas fa-${type === 'error' ? 'exclamation-circle' : type === 'success' ? 'check-circle' : 'info-circle'}"></i>
                <span>${secHtml(message)}</span>
            </div>
            <button class="notification-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        document.body.appendChild(notification);
        
        // Auto-remover después de 5 segundos
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, 5000);
    }

    // ========== FUNCIONES DE INTERACCIÓN ==========
    static handleGlobalSearch() {
        const searchInput = document.getElementById('global-search');
        const searchTerm = searchInput?.value.trim() || '';
        
        if (searchTerm) {
            this.switchTab('contacts');
            const contactsSearch = document.getElementById('contacts-search');
            if (contactsSearch) {
                contactsSearch.value = searchTerm;
                this.searchContacts();
            }
        }
    }

    static async refreshData() {
        await this.loadInitialData();
        this.showSuccess('Datos actualizados correctamente');
    }

    // ========== FUNCIONES PENDIENTES DE IMPLEMENTACIÓN COMPLETA ==========
    static async loadReports() {
        const container = document.getElementById('reports-container');
        if (container) {
            container.innerHTML = this.getEmptyStateHTML('reportes', 'Generar reporte');
        }
    }

    static viewContactDetails(contactId) {
        this.showInfo(`Detalles del contacto ${contactId} - En desarrollo`);
    }

    static startConversation(contactId) {
        this.switchTab('conversations');
        this.showInfo(`Iniciando conversación con contacto ${contactId}`);
    }

    static filterConversations(filter) {
        this.loadConversations(filter);
        
        // Actualizar UI de filtros
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        
        const activeFilter = document.querySelector(`.filter-tab[onclick*="${filter}"]`);
        if (activeFilter) {
            activeFilter.classList.add('active');
        }
    }

    static searchConversations() {
        const searchInput = document.getElementById('conversations-search');
        const searchTerm = searchInput?.value || '';
        this.showInfo(`Buscando conversaciones: ${searchTerm}`);
    }

    static startCall(phoneNumber) {
        this.showInfo(`Llamando a ${phoneNumber}`);
    }

    static startVideoCall(phoneNumber) {
        this.showInfo(`Iniciando videollamada con ${phoneNumber}`);
    }

    static editAutomatedResponse(responseId) {
        this.showInfo(`Editando respuesta automática ${responseId}`);
    }

    static viewCampaignDetails(campaignId) {
        this.showInfo(`Detalles de campaña ${campaignId}`);
    }

    static launchCampaign(campaignId) {
        this.showSuccess(`Campaña ${campaignId} lanzada exitosamente`);
        this.loadCampaigns();
    }

    static openSettings() {
        this.showInfo('Configuración del sistema');
    }

    static openAllConversations() {
        this.switchTab('conversations');
    }

    static importContacts() {
        this.showInfo('Importar contactos - En desarrollo');
    }

    static exportContacts() {
        this.showInfo('Exportar contactos - En desarrollo');
    }
}

// Inicializar el CRM cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    CRM.initialize();
});

// Manejar errores no capturados
window.addEventListener('error', function(e) {
    console.error('❌ Error no capturado:', e.error);
});