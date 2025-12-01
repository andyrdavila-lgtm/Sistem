// SuperAdmin JavaScript - Gestión de Clientes y Usuarios - Versión Corregida Completa
let currentEditingId = null;

// Constantes para URLs API
const API_BASE = '/api/superadmin';
const API_ENDPOINTS = {
    STATS: `${API_BASE}/stats`,
    CLIENTS: `${API_BASE}/clients`,
    USERS: `${API_BASE}/users`,
    MODULES: `${API_BASE}/modules`,
    BUSINESS_TYPES: `${API_BASE}/business-types`,
    CLIENT_MODULES: `${API_BASE}/client-modules`,
    SUBSCRIPTIONS: `${API_BASE}/subscriptions`,
    SEARCH: `${API_BASE}/search`
};

document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Inicializando SuperAdmin...');
    
    // Verificar que los elementos principales existan antes de cargar
    if (document.getElementById('dashboard-section')) {
        loadDashboardStats();
    }
    
    setupEventListeners();
    
    if (document.getElementById('clients-section')) {
        loadClients();
    }
    
    loadBusinessTypes();
    handleNotifications();
    
    // Iniciar auto-refresh del dashboard solo si existe
    if (document.getElementById('dashboard-section')) {
        startDashboardAutoRefresh();
    }
    
    console.log('✅ SuperAdmin inicializado correctamente');
});

function setupEventListeners() {
    // Navegación entre secciones
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const section = this.getAttribute('onclick').match(/'([^']+)'/)[1];
            showSection(section);
        });
    });
    
    // Búsqueda global con debounce
    const globalSearch = document.getElementById('global-search');
    if (globalSearch) {
        globalSearch.addEventListener('input', 
            debounce(function(e) {
                performGlobalSearch(e.target.value);
            }, 300)
        );
    }

    // Event listeners para formularios
    const clientForm = document.getElementById('clientForm');
    if (clientForm) {
        clientForm.addEventListener('submit', function(e) {
            e.preventDefault();
            saveClient();
        });
    }

    const userForm = document.getElementById('userForm');
    if (userForm) {
        userForm.addEventListener('submit', function(e) {
            e.preventDefault();
            saveUser();
        });
    }

    // Filtros de usuarios
    const userStatusFilter = document.getElementById('user-status-filter');
    const userRoleFilter = document.getElementById('user-role-filter');
    
    if (userStatusFilter) {
        userStatusFilter.addEventListener('change', function() {
            loadUsers();
        });
    }
    
    if (userRoleFilter) {
        userRoleFilter.addEventListener('change', function() {
            loadUsers();
        });
    }

    // Filtros de clientes
    const clientStatusFilter = document.getElementById('client-status-filter');
    const clientPlanFilter = document.getElementById('client-plan-filter');
    
    if (clientStatusFilter) {
        clientStatusFilter.addEventListener('change', function() {
            loadClients();
        });
    }
    
    if (clientPlanFilter) {
        clientPlanFilter.addEventListener('change', function() {
            loadClients();
        });
    }

    // Filtros de suscripciones
    const subscriptionStatusFilter = document.getElementById('subscription-status-filter');
    const subscriptionPlanFilter = document.getElementById('subscription-plan-filter');
    
    if (subscriptionStatusFilter) {
        subscriptionStatusFilter.addEventListener('change', function() {
            loadSubscriptions();
        });
    }
    
    if (subscriptionPlanFilter) {
        subscriptionPlanFilter.addEventListener('change', function() {
            loadSubscriptions();
        });
    }

    // Event listeners para botones de exportación
    const exportButtons = document.querySelectorAll('[id^="export-"]');
    exportButtons.forEach(button => {
        button.addEventListener('click', function() {
            const type = this.id.split('-')[1];
            const format = this.dataset.format || 'csv';
            exportData(type, format);
        });
    });

    // Sidebar toggle
    const sidebar = document.getElementById('dashboardSidebar');
    const toggleBtn = document.getElementById('toggleSidebarBtn');
    const container = document.querySelector('.dashboard-container');

    if (toggleBtn && sidebar && container) {
        toggleBtn.addEventListener('click', () => {
            // Modo desktop: colapsa el sidebar
            sidebar.classList.toggle('hidden');
            container.classList.toggle('sidebar-collapsed');

            // Modo móvil: mostrar/ocultar tipo overlay
            if (window.innerWidth <= 992) {
                sidebar.classList.toggle('visible');
            }
        });
    }
}

// =============================================
// FUNCIONES DE NAVEGACIÓN CORREGIDAS
// =============================================
// Función para obtener el token CSRF (si tu API lo requiere)
function getCSRFToken() {
    const token = document.querySelector('meta[name="csrf-token"]');
    return token ? token.getAttribute('content') : '';
}

// Función para probar el endpoint de creación de usuarios
async function testUserCreationEndpoint() {
    console.log('🧪 Probando endpoint de creación de usuarios...');
    
    try {
        // Primero probar con un GET para verificar que el endpoint existe
        const getResponse = await fetch('/api/superadmin/users', {
            method: 'GET'
        });
        console.log('✅ GET /api/superadmin/users:', getResponse.status);
        
        // Probar un POST con datos mínimos
        const testData = {
            full_name: "Usuario de Prueba",
            email: "test_" + Date.now() + "@example.com",
            role: "user",
            is_active: true,
            password: "TestPassword123"
        };
        
        console.log('📤 Enviando datos de prueba:', testData);
        
        const postResponse = await fetch('/api/superadmin/users', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(testData)
        });
        
        console.log('📥 Respuesta POST:', {
            status: postResponse.status,
            statusText: postResponse.statusText
        });
        
        const responseText = await postResponse.text();
        console.log('📄 Cuerpo de la respuesta:', responseText);
        
        if (postResponse.ok) {
            console.log('✅ Endpoint funciona correctamente');
            return true;
        } else {
            console.error('❌ Endpoint no funciona:', responseText);
            return false;
        }
    } catch (error) {
        console.error('❌ Error probando endpoint:', error);
        return false;
    }
}

// Hacer la función disponible globalmente para pruebas
window.testUserCreationEndpoint = testUserCreationEndpoint;

function startDashboardAutoRefresh() {
    setInterval(() => {
        const activeSection = document.querySelector('.content-section.active');
        if (activeSection && activeSection.id === 'dashboard-section') {
            loadDashboardStats();
            loadRecentActivity();
            loadSystemStatus();
        }
    }, 30000); // 30 segundos
}

function showSection(sectionName) {
    // Ocultar todas las secciones
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Mostrar sección seleccionada
    const targetSection = document.getElementById(`${sectionName}-section`);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Actualizar pestañas activas
    document.querySelectorAll('.tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Encontrar y activar la pestaña correspondiente
    const activeTab = document.querySelector(`.tab[onclick*="${sectionName}"]`);
    if (activeTab) {
        activeTab.classList.add('active');
    }
    
    // Cargar datos específicos de la sección
    switch(sectionName) {
        case 'dashboard':
            loadDashboardStats();
            loadRecentActivity();    // ← NUEVO: Cargar actividad real
            loadSystemStatus();      // ← NUEVO: Cargar estado del sistema real
            break;
        case 'clients':
            loadClients();
            break;
        case 'users':
            loadUsers();
            break;
        case 'modules':
            loadSystemModules();
            loadClientsForModules();
            break;
        case 'subscriptions':
            loadSubscriptions();
            break;
    }
}

// =============================================
// DASHBOARD Y ESTADÍSTICAS
// =============================================

async function loadDashboardStats() {
    // Solo establecer loading si el elemento existe
    const statsElement = document.getElementById('dashboard-stats');
    if (statsElement) {
        setLoadingState('dashboard-stats', true);
    }
    
    try {
        const response = await fetch(API_ENDPOINTS.STATS);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const stats = data.stats || data.data;
            
            // Actualizar estadísticas solo si los elementos existen
            const updateIfExists = (id, value) => {
                const element = document.getElementById(id);
                if (element) element.textContent = value || 0;
            };
            
            updateIfExists('total-users', stats.total_users);
            updateIfExists('active-users', stats.active_users);
            updateIfExists('total-clients', stats.total_clients);
            updateIfExists('pending-payments', 
                (stats.basic_clients || 0) + (stats.premium_clients || 0) + (stats.enterprise_clients || 0)
            );
            
            updateIfExists('stat-total-users', stats.total_users);
            updateIfExists('stat-total-clients', stats.total_clients);
            updateIfExists('stat-active-modules', stats.active_modules || '15');
            updateIfExists('stat-pending-issues', stats.blocked_users);
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error cargando estadísticas:', error);
        showAlert('Error al cargar estadísticas: ' + error.message, 'error');
    } finally {
        if (statsElement) {
            setLoadingState('dashboard-stats', false);
        }
    }
}

async function loadRecentActivity() {
    try {
        console.log("🔄 Cargando actividad reciente...");
        const response = await fetch('/api/superadmin/recent-activity');
        const data = await response.json();
        
        if (data.success) {
            renderRecentActivity(data.activities);
        } else {
            console.error('Error cargando actividad reciente:', data.message);
            // Mantener datos de ejemplo si hay error
            showStaticActivity();
        }
    } catch (error) {
        console.error('Error cargando actividad reciente:', error);
        // Mantener datos de ejemplo si hay error
        showStaticActivity();
    }
}

function renderRecentActivity(activities) {
    const container = document.querySelector('.activity-list');
    if (!container) return;
    
    if (!activities || activities.length === 0) {
        showStaticActivity();
        return;
    }
    
    container.innerHTML = activities.map(activity => `
        <div class="activity-item">
            <div class="activity-icon ${activity.icon_class}">
                <i class="fas fa-${activity.icon}"></i>
            </div>
            <div class="activity-content">
                <div class="activity-title">${escapeHtml(activity.title)}</div>
                <div class="activity-details">${escapeHtml(activity.details)}</div>
                <div class="activity-time">${activity.time_formatted || 'Reciente'}</div>
            </div>
        </div>
    `).join('');
    
    console.log(`✅ Actividad reciente renderizada: ${activities.length} items`);
}

function renderSystemStatus(statusItems) {
    const container = document.querySelector('.system-status');
    if (!container) return;
    
    if (!statusItems || statusItems.length === 0) {
        showStaticSystemStatus();
        return;
    }
    
    container.innerHTML = statusItems.map(item => `
        <div class="status-item ${item.status}">
            <div class="status-indicator"></div>
            <div class="status-info">
                <div class="status-name">${escapeHtml(item.name)}</div>
                <div class="status-details">${escapeHtml(item.details)}</div>
            </div>
        </div>
    `).join('');
    
    console.log(`✅ Estado del sistema renderizado: ${statusItems.length} componentes`);
}

// Funciones de fallback para mostrar datos estáticos si hay error
function showStaticActivity() {
    const container = document.querySelector('.activity-list');
    if (!container) return;
    
    // Mantener el HTML original como fallback
    console.log("ℹ️ Mostrando actividad estática (fallback)");
}

function showStaticSystemStatus() {
    const container = document.querySelector('.system-status');
    if (!container) return;
    
    // Mantener el HTML original como fallback
    console.log("ℹ️ Mostrando estado del sistema estático (fallback)");
}

async function loadSystemStatus() {
    try {
        console.log("🔄 Cargando estado del sistema...");
        const response = await fetch('/api/superadmin/system-status');
        const data = await response.json();
        
        if (data.success) {
            renderSystemStatus(data.status);
        } else {
            console.error('Error cargando estado del sistema:', data.message);
            // Mantener datos de ejemplo si hay error
            showStaticSystemStatus();
        }
    } catch (error) {
        console.error('Error cargando estado del sistema:', error);
        // Mantener datos de ejemplo si hay error
        showStaticSystemStatus();
    }
}

// =============================================
// GESTIÓN DE CLIENTES CORREGIDA
// =============================================

async function loadClients() {
    const tableElement = document.getElementById('clients-table');
    if (tableElement) {
        setLoadingState('clients-table', true);
    }
    
    try {
        // Obtener valores de filtros solo si existen
        const statusFilter = document.getElementById('client-status-filter')?.value || '';
        const planFilter = document.getElementById('client-plan-filter')?.value || '';
        
        // Resto del código original...
        let url = API_ENDPOINTS.CLIENTS;
        const params = new URLSearchParams();
        
        if (statusFilter) params.append('status', statusFilter);
        if (planFilter) params.append('plan', planFilter);
        
        if (params.toString()) {
            url += '?' + params.toString();
        }
        
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const clients = data.clients || data.data || [];
            renderClientsTable(clients);
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('Error al cargar clientes: ' + error.message, 'error');
        renderClientsTable([]);
    } finally {
        if (tableElement) {
            setLoadingState('clients-table', false);
        }
    }
}

function renderClientsTable(clients) {
    const tbody = document.getElementById('clients-table-body');
    if (!tbody) return;
    
    if (!clients || clients.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center">No hay clientes registrados</td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = clients.map(client => `
        <tr>
            <td>${client.id || 'N/A'}</td>
            <td>
                <strong>${client.business_name || 'Sin nombre'}</strong><br>
                <small class="text-muted">${client.owner_names || 'Sin propietario'}</small>
            </td>
            <td>
                ${client.owner_email || 'N/A'}<br>
                <small class="text-muted">${client.owner_phone || 'N/A'}</small>
            </td>
            <td>
                <span class="badge badge-plan-${client.subscription_plan || 'basic'}">
                    ${client.subscription_plan || 'N/A'}
                </span>
            </td>
            <td>
                <span class="status-badge status-${client.subscription_status || 'inactive'}">
                    ${client.subscription_status || 'Inactivo'}
                </span>
            </td>
            <td>${formatDate(client.subscription_end)}</td>
            <td>
                <span class="user-count">${client.active_users_count || 0}/${client.max_users || 0}</span>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-sm btn-info" onclick="viewClient(${client.id})" title="Ver detalles">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn btn-sm btn-warning" onclick="editClient(${client.id})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteClient(${client.id})" title="Eliminar">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

async function loadBusinessTypes() {
    try {
        const response = await fetch(API_ENDPOINTS.BUSINESS_TYPES);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const select = document.getElementById('client-business-type');
            const types = data.types || data.data;
            
            if (select) {
                select.innerHTML = '<option value="">Seleccionar tipo de negocio</option>' +
                    types.map(type => 
                        `<option value="${type.id}">${type.name}</option>`
                    ).join('');
            }
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error cargando tipos de negocio:', error);
        showAlert('Error al cargar tipos de negocio: ' + error.message, 'error');
    }
}

function openClientModal(clientId = null) {
    currentEditingId = clientId;
    const modal = document.getElementById('clientModal');
    const title = document.getElementById('clientModalTitle');
    
    // Configurar toggles de contraseña
    setupPasswordToggles();
    
    // Cargar tipos de negocio si no están cargados
    loadBusinessTypes();
    
    if (clientId) {
        title.textContent = 'Editar Cliente';
        loadClientData(clientId);
        
        // En edición, hacer opcionales las contraseñas
        document.getElementById('client-password').required = false;
        document.getElementById('client-password-confirm').required = false;
    } else {
        title.textContent = 'Nuevo Cliente';
        document.getElementById('clientForm').reset();
        
        // En creación, hacer requeridas las contraseñas
        document.getElementById('client-password').required = true;
        document.getElementById('client-password-confirm').required = true;
        
        // Generar una contraseña por defecto
        setTimeout(() => {
            generateClientPassword();
        }, 100);
    }
    
    modal.style.display = 'block';
}

async function loadClientData(clientId) {
    setLoadingState('client-form', true);
    
    try {
        const response = await fetch(`${API_ENDPOINTS.CLIENTS}/${clientId}`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const client = data.client || data.data;
            document.getElementById('client-company').value = client.business_name || '';
            document.getElementById('client-contact').value = client.owner_names || '';
            document.getElementById('client-email').value = client.owner_email || '';
            document.getElementById('client-phone').value = client.owner_phone || '';
            document.getElementById('client-business-type').value = client.business_type_id || '';
            document.getElementById('client-plan').value = client.subscription_plan || '';
            document.getElementById('client-status').value = client.subscription_status || '';
            document.getElementById('client-user-limit').value = client.max_users || 5;
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error cargando datos del cliente:', error);
        showAlert('Error al cargar datos del cliente: ' + error.message, 'error');
    } finally {
        setLoadingState('client-form', false);
    }
}

async function saveUser() {
    console.log('💾 Iniciando saveUser...');
    
    try {
        // Obtener valores del formulario
        const name = document.getElementById('user-name')?.value.trim();
        const email = document.getElementById('user-email')?.value.trim();
        const password = document.getElementById('user-password')?.value;
        const confirmPassword = document.getElementById('user-password-confirm')?.value;
        const role = document.getElementById('user-role')?.value;
        const clientId = document.getElementById('user-client')?.value;
        const status = document.getElementById('user-status')?.value;
        const phone = document.getElementById('user-phone')?.value.trim();
        const department = document.getElementById('user-department')?.value.trim();

        console.log('📝 Datos del formulario:', {
            name, email, role, clientId, status, phone, department
        });

        // Validaciones básicas
        if (!name || !email || !role) {
            showNotification('❌ Nombre, email y rol son requeridos', 'error');
            return false;
        }

        if (!currentEditingId && (!password || !confirmPassword)) {
            showNotification('❌ La contraseña es requerida para nuevos usuarios', 'error');
            return false;
        }

        if (password && password !== confirmPassword) {
            showNotification('❌ Las contraseñas no coinciden', 'error');
            return false;
        }

        if (password && password.length < 8) {
            showNotification('❌ La contraseña debe tener al menos 8 caracteres', 'error');
            return false;
        }

        // Construir objeto de datos SIMPLIFICADO
        const userData = {
            full_name: name,
            email: email,
            role: role,
            password: password || "DefaultPass123",
            is_active: status === 'active'
        };

        // Agregar campos opcionales solo si tienen valor
        if (clientId && clientId !== "") {
            userData.client_id = parseInt(clientId);
        }
        if (phone) userData.phone = phone;
        if (department) userData.department = department;

        console.log('📤 Enviando datos:', userData);

        // Mostrar estado de carga
        const submitBtn = document.getElementById('user-submit');
        if (submitBtn) {
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...';
            submitBtn.disabled = true;
        }

        // URL CORRECTA - Usar la misma que en la prueba exitosa
        const url = '/api/superadmin/users';
        const method = 'POST';
        
        console.log(`📡 Enviando ${method} a: ${url}`);

        // Hacer la petición SIN usar el interceptor problemático
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(userData)
        });

        console.log('📥 Estado de respuesta:', response.status, response.statusText);

        // Leer la respuesta como texto primero
        const responseText = await response.text();
        console.log('📄 Respuesta del servidor:', responseText);

        // Restaurar botón
        if (submitBtn) {
            submitBtn.innerHTML = 'Guardar Usuario';
            submitBtn.disabled = false;
        }

        if (response.ok) {
            // Intentar parsear como JSON
            let result;
            try {
                result = JSON.parse(responseText);
            } catch (e) {
                // Si no es JSON válido, mostrar el texto
                showNotification('✅ Usuario guardado correctamente', 'success');
                console.log('⚠️ La respuesta no es JSON válido, pero la operación fue exitosa');
                result = { success: true, message: 'Operación exitosa' };
            }

            if (result.success) {
                showNotification(result.message || '✅ Usuario guardado correctamente', 'success');
                
                // Cerrar modal y recargar
                setTimeout(() => {
                    closeUserModal();
                    loadUsers();
                    loadDashboardStats();
                }, 1500);
                
                return true;
            } else {
                throw new Error(result.message || 'Error desconocido');
            }
        } else {
            // Manejar errores del servidor
            let errorMessage = `Error ${response.status}: `;
            
            try {
                const errorData = JSON.parse(responseText);
                if (errorData.message) {
                    errorMessage += errorData.message;
                } else if (errorData.error) {
                    errorMessage += errorData.error;
                } else {
                    errorMessage += responseText;
                }
            } catch (e) {
                errorMessage += responseText || response.statusText;
            }
            
            throw new Error(errorMessage);
        }

    } catch (error) {
        console.error('❌ Error en saveUser:', error);
        
        // Mostrar mensaje de error apropiado
        let userMessage = 'Error al guardar usuario: ' + error.message;
        
        if (error.message.includes('500')) {
            userMessage = '❌ Error interno del servidor. Por favor, contacte al administrador.';
        } else if (error.message.includes('NetworkError') || error.message.includes('Failed to fetch')) {
            userMessage = '❌ Error de conexión. Verifique su internet.';
        } else if (error.message.toLowerCase().includes('email') || error.message.toLowerCase().includes('duplicate')) {
            userMessage = '❌ Error con el email: ' + error.message;
        }
        
        showNotification(userMessage, 'error');
        
        // Restaurar botón en caso de error
        const submitBtn = document.getElementById('user-submit');
        if (submitBtn) {
            submitBtn.innerHTML = 'Guardar Usuario';
            submitBtn.disabled = false;
        }
        
        return false;
    }
}
// Función para obtener el token CSRF
function getCSRFToken() {
    const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    return token || '';
}

// Agrega al inicio del archivo, después de las constantes
function handleApiError(response, defaultMessage = 'Error en la solicitud') {
    if (!response.ok) {
        return response.json().then(data => {
            throw new Error(data.message || data.error || defaultMessage);
        }).catch(() => {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        });
    }
    return response.json();
}

// Agrega esta función como alternativa
async function saveUserFallback(userData, isEdit = false) {
    console.log('🔄 Usando método alternativo para guardar usuario...');
    
    // Intentar diferentes endpoints
    const endpoints = [
        API_ENDPOINTS.USERS,
        '/api/superadmin/create_user',
        '/api/admin/users',
        '/api/users'
    ];
    
    for (const endpoint of endpoints) {
        try {
            const url = isEdit ? `${endpoint}/${currentEditingId}` : endpoint;
            const method = isEdit ? 'PUT' : 'POST';
            
            console.log(`🔧 Probando endpoint: ${url}`);
            
            const response = await fetch(url, {
                method: method,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(userData)
            });
            
            if (response.ok) {
                const result = await response.json();
                return result;
            }
        } catch (error) {
            console.log(`❌ Falló ${endpoint}:`, error.message);
            continue;
        }
    }
    
    throw new Error('Todos los endpoints fallaron');
}


// =============================================
// FUNCIÓN AUXILIAR PARA DIAGNÓSTICO
// =============================================

async function diagnoseSaveUserIssue() {
    console.log('🔍 Iniciando diagnóstico de saveUser...');
    
    // Verificar que los elementos del formulario existan
    const elements = [
        'user-name', 'user-email', 'user-password', 
        'user-password-confirm', 'user-role', 'user-client', 
        'user-status', 'user-phone', 'user-department'
    ];
    
    elements.forEach(id => {
        const element = document.getElementById(id);
        console.log(`✓ Elemento ${id}:`, element ? 'EXISTE' : 'NO EXISTE');
    });
    
    // Verificar endpoints
    console.log('✓ API_ENDPOINTS.USERS:', API_ENDPOINTS.USERS);
    
    // Verificar currentEditingId
    console.log('✓ currentEditingId:', currentEditingId);
    
    // Hacer una prueba de conexión simple
    try {
        console.log('🔄 Probando conexión con el endpoint...');
        const testResponse = await fetch(API_ENDPOINTS.USERS, {
            method: 'GET'
        });
        console.log('✓ Estado de conexión:', testResponse.status);
    } catch (error) {
        console.error('✗ Error de conexión:', error);
    }
    
    console.log('✅ Diagnóstico completado');
}

// Función temporal para debug del error 500
async function debugSaveUser() {
    console.log('🐛 DEBUG: Probando saveUser con datos mínimos...');
    
    const testData = {
        full_name: "Usuario Test",
        email: "test@example.com",
        role: "user",
        is_active: true,
        password: "password123"
    };
    
    console.log('📤 Enviando datos de prueba:', testData);
    
    try {
        const response = await fetch(API_ENDPOINTS.USERS, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(testData)
        });
        
        console.log('📥 Respuesta:', {
            status: response.status,
            statusText: response.statusText,
            headers: Object.fromEntries(response.headers)
        });
        
        const text = await response.text();
        console.log('📄 Cuerpo de la respuesta:', text);
        
    } catch (error) {
        console.error('❌ Error en debug:', error);
    }
}
async function saveClient() {
    console.log('🔧 saveClient() iniciado...');
    
    // Obtener valores de los campos
    const company = document.getElementById('client-company');
    const contact = document.getElementById('client-contact');
    const email = document.getElementById('client-email');
    const password = document.getElementById('client-password');
    const confirmPassword = document.getElementById('client-password-confirm');
    
    // Verificar que los elementos existen
    if (!company || !contact || !email || !password || !confirmPassword) {
        console.error('❌ No se encontraron algunos elementos del formulario');
        showAlert('Error: No se pudieron encontrar los campos del formulario', 'error');
        return;
    }
    
    const formData = {
        business_name: company.value,
        owner_names: contact.value,
        owner_email: email.value,
        owner_phone: document.getElementById('client-phone').value,
        business_type_id: document.getElementById('client-business-type').value,
        subscription_plan: document.getElementById('client-plan').value,
        subscription_status: document.getElementById('client-status').value,
        max_users: document.getElementById('client-user-limit').value || 5
    };

    console.log('📦 Datos del cliente a guardar:', formData);

    // Validación de contraseña para nuevos clientes
    const passwordValue = password.value;
    const confirmPasswordValue = confirmPassword.value;
    
    if (!currentEditingId) {
        if (!passwordValue) {
            showAlert('La contraseña es requerida para nuevos clientes', 'error');
            return;
        }
    }
    
    // Si se proporciona contraseña, validarla
    if (passwordValue || confirmPasswordValue) {
        const passwordError = validatePassword(passwordValue, confirmPasswordValue);
        if (passwordError) {
            showAlert(passwordError, 'error');
            return;
        }
        formData.owner_password = passwordValue;
    }
    
    // Resto de validaciones
    const errors = validateClientForm(formData);
    if (errors.length > 0) {
        showAlert(errors.join(', '), 'error');
        return;
    }

    console.log('🚀 Enviando datos al servidor...');
    setLoadingState('client-submit', true);

    try {
        const url = currentEditingId ? 
            `${API_ENDPOINTS.CLIENTS}/${currentEditingId}` : 
            API_ENDPOINTS.CLIENTS;
        
        const method = currentEditingId ? 'PUT' : 'POST';
        
        console.log(`📡 Enviando ${method} a: ${url}`);
        
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        console.log('📨 Respuesta del servidor:', result);
        
        if (result.success) {
            showAlert(
                currentEditingId ? 'Cliente actualizado correctamente' : 'Cliente creado correctamente',
                'success'
            );
            closeClientModal();
            loadClients();
            loadDashboardStats();
        } else {
            throw new Error(result.message || 'Error al guardar el cliente');
        }
    } catch (error) {
        console.error('❌ Error en saveClient:', error);
        showAlert('Error al guardar cliente: ' + error.message, 'error');
    } finally {
        setLoadingState('client-submit', false);
    }
}

function closeClientModal() {
    const modal = document.getElementById('clientModal');
    if (modal) {
        modal.style.display = 'none';
    }
    currentEditingId = null;
    
    // Resetear formulario
    document.getElementById('clientForm').reset();
    
    // Resetear campos de contraseña específicamente
    const passwordInputs = document.querySelectorAll('#client-password, #client-password-confirm');
    passwordInputs.forEach(input => {
        input.value = '';
        input.type = 'password';
    });
    
    // Resetear iconos de los toggles
    document.querySelectorAll('.password-toggle').forEach(toggle => {
        toggle.innerHTML = '<i class="fas fa-eye"></i>';
        toggle.title = 'Mostrar contraseña';
    });
}

async function deleteClient(clientId) {
    if (!confirm('¿Está seguro de que desea eliminar este cliente? Esta acción no se puede deshacer.')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_ENDPOINTS.CLIENTS}/${clientId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert('Cliente eliminado correctamente', 'success');
            loadClients();
            loadDashboardStats();
        } else {
            throw new Error(result.message || 'Error al eliminar el cliente');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('Error al eliminar cliente: ' + error.message, 'error');
    }
}

function viewClient(clientId) {
    // Implementar vista de detalles del cliente
    showCustomModal('Detalles del Cliente', `Cargando detalles del cliente ID: ${clientId}...`);
    
    // Aquí iría la llamada a la API para obtener detalles completos
    setTimeout(() => {
        showCustomModal('Detalles del Cliente', `
            <h3>Cliente #${clientId}</h3>
            <p>Esta funcionalidad está en desarrollo.</p>
            <p>Próximamente se mostrarán los detalles completos del cliente.</p>
        `);
    }, 1000);
}

function editClient(clientId) {
    openClientModal(clientId);
}

function clearClientFilters() {
    document.getElementById('client-status-filter').value = '';
    document.getElementById('client-plan-filter').value = '';
    loadClients();
}

// =============================================
// GESTIÓN DE USUARIOS CORREGIDA
// =============================================

async function loadUsers() {
    setLoadingState('users-table', true);
    
    try {
        // Obtener valores de filtros
        const statusFilter = document.getElementById('user-status-filter')?.value || '';
        const roleFilter = document.getElementById('user-role-filter')?.value || '';
        
        // Construir URL con filtros
        let url = API_ENDPOINTS.USERS;
        const params = new URLSearchParams();
        
        if (statusFilter) params.append('status', statusFilter);
        if (roleFilter) params.append('role', roleFilter);
        
        if (params.toString()) {
            url += '?' + params.toString();
        }
        
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const users = data.users || data.data || [];
            renderUsersTable(users);
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('Error al cargar usuarios: ' + error.message, 'error');
        // Mostrar tabla vacía en caso de error
        renderUsersTable([]);
    } finally {
        setLoadingState('users-table', false);
    }
}

function renderUsersTable(users) {
    const tbody = document.getElementById('users-table-body');
    if (!tbody) return;
    
    if (!users || users.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center">No hay usuarios registrados</td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = users.map(user => {
        const status = user.is_blocked ? 'Bloqueado' : (user.is_active ? 'Activo' : 'Inactivo');
        const statusClass = user.is_blocked ? 'blocked' : (user.is_active ? 'active' : 'inactive');
        
        return `
        <tr>
            <td>${user.id || 'N/A'}</td>
            <td>${user.full_name || 'Sin nombre'}</td>
            <td>${user.email || 'N/A'}</td>
            <td>
                <span class="badge badge-role-${user.role || 'user'}">
                    ${user.role || 'Usuario'}
                </span>
            </td>
            <td>${user.client_name || 'N/A'}</td>
            <td>
                <span class="status-badge status-${statusClass}">
                    ${status}
                </span>
            </td>
            <td>${user.last_login ? formatDate(user.last_login) : 'Nunca'}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-sm btn-info" onclick="viewUser(${user.id})" title="Ver detalles">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn btn-sm btn-warning" onclick="editUser(${user.id})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteUser(${user.id})" title="Eliminar">
                        <i class="fas fa-trash"></i>
                    </button>
                    ${user.is_blocked ? 
                        `<button class="btn btn-sm btn-success" onclick="unblockUser(${user.id})" title="Desbloquear">
                            <i class="fas fa-lock-open"></i>
                        </button>` :
                        `<button class="btn btn-sm btn-secondary" onclick="blockUser(${user.id})" title="Bloquear">
                            <i class="fas fa-lock"></i>
                        </button>`
                    }
                </div>
            </td>
        </tr>
        `;
    }).join('');
}

function openUserModal(userId = null) {
    currentEditingId = userId;
    const modal = document.getElementById('userModal');
    const title = document.getElementById('userModalTitle');

    if (userId) {
        title.textContent = 'Editar Usuario';
        loadUserData(userId);
    } else {
        title.textContent = 'Nuevo Usuario';
        document.getElementById('userForm').reset();
        document.getElementById('user-client').value = '';
    }
    
    loadClientsForUserModal();
    setupPasswordToggles();
    modal.style.display = 'block';
}

async function loadUserData(userId) {
    setLoadingState('user-form', true);
    
    try {
        const response = await fetch(`${API_ENDPOINTS.USERS}/${userId}`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const user = data.user || data.data;
            document.getElementById('user-name').value = user.full_name || '';
            document.getElementById('user-email').value = user.email || '';
            document.getElementById('user-role').value = user.role || 'user';
            document.getElementById('user-client').value = user.client_id || '';
            document.getElementById('user-status').value = user.is_active ? 'active' : 'inactive';
            document.getElementById('user-phone').value = user.phone || '';
            document.getElementById('user-department').value = user.department || '';
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error cargando datos del usuario:', error);
        showAlert('Error al cargar datos del usuario: ' + error.message, 'error');
    } finally {
        setLoadingState('user-form', false);
    }
}

async function loadClientsForUserModal() {
    try {
        const response = await fetch(API_ENDPOINTS.CLIENTS);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const select = document.getElementById('user-client');
            const clients = data.clients || data.data;
            
            if (select) {
                select.innerHTML = '<option value="">Sin cliente</option>' +
                    clients.map(client => 
                        `<option value="${client.id}">${client.business_name}</option>`
                    ).join('');
            }
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error cargando clientes:', error);
        showAlert('Error al cargar lista de clientes: ' + error.message, 'error');
    }
}
function closeUserModal() {
    const modal = document.getElementById('userModal');
    if (modal) {
        modal.style.display = 'none';
    }
    currentEditingId = null;
    document.getElementById('userForm').reset();
}

function clearUserFilters() {
    document.getElementById('user-status-filter').value = '';
    document.getElementById('user-role-filter').value = '';
    loadUsers();
}

async function viewUser(userId) {
    try {
        const response = await fetch(`${API_ENDPOINTS.USERS}/${userId}`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const user = data.user || data.data;
            showUserDetailsModal(user);
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error cargando detalles del usuario:', error);
        showAlert('Error al cargar detalles del usuario: ' + error.message, 'error');
    }
}

function editUser(userId) {
    openUserModal(userId);
}

async function deleteUser(userId) {
    if (!confirm('¿Está seguro de que desea eliminar este usuario?')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_ENDPOINTS.USERS}/${userId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert('Usuario eliminado correctamente', 'success');
            loadUsers();
            loadDashboardStats();
        } else {
            throw new Error(result.message || 'Error al eliminar el usuario');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('Error al eliminar usuario: ' + error.message, 'error');
    }
}

// =============================================
// FUNCIONES MEJORADAS DE BLOQUEO/DESBLOQUEO
// =============================================
// =============================================
// FUNCIONES CORREGIDAS DE BLOQUEO/DESBLOQUEO
// =============================================

async function blockUser(userId) {
    if (!confirm('¿Está seguro de que desea bloquear este usuario? El usuario no podrá acceder al sistema hasta que sea desbloqueado.')) {
        return;
    }
    
    try {
        console.log(`🔒 Bloqueando usuario ID: ${userId}`);
        
        const response = await fetch(`${API_ENDPOINTS.USERS}/${userId}/block`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `HTTP ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(result.message, 'success');
            
            // Actualizar la interfaz inmediatamente usando el nuevo método
            updateUserStatusUICorrected(userId, 'blocked');
            
            // Recargar estadísticas del dashboard
            setTimeout(() => loadDashboardStats(), 1000);
        } else {
            throw new Error(result.message || 'Error al bloquear el usuario');
        }
    } catch (error) {
        console.error('❌ Error bloqueando usuario:', error);
        showAlert('Error al bloquear usuario: ' + error.message, 'error');
    }
}

async function unblockUser(userId) {
    try {
        console.log(`🔓 Desbloqueando usuario ID: ${userId}`);
        
        const response = await fetch(`${API_ENDPOINTS.USERS}/${userId}/unblock`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `HTTP ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(result.message, 'success');
            
            // Actualizar la interfaz inmediatamente
            updateUserStatusUICorrected(userId, 'active');
            
            // Recargar estadísticas del dashboard
            setTimeout(() => loadDashboardStats(), 1000);
        } else {
            throw new Error(result.message || 'Error al desbloquear el usuario');
        }
    } catch (error) {
        console.error('❌ Error desbloqueando usuario:', error);
        showAlert('Error al desbloquear usuario: ' + error.message, 'error');
    }
}

// FUNCIÓN CORREGIDA para actualizar la UI - MÉTODO COMPATIBLE
function updateUserStatusUICorrected(userId, status) {
    console.log(`🔄 Actualizando UI para usuario ${userId} con estado: ${status}`);
    
    // Buscar todas las filas de la tabla de usuarios
    const rows = document.querySelectorAll('#users-table-body tr');
    let rowFound = false;
    
    rows.forEach(row => {
        // El ID del usuario está en la primera celda (td)
        const firstCell = row.cells[0];
        if (firstCell && firstCell.textContent.trim() === userId.toString()) {
            rowFound = true;
            updateUserRowStatus(row, status);
        }
    });
    
    if (!rowFound) {
        console.warn(`No se encontró fila para usuario ${userId}, recargando tabla...`);
        loadUsers(); // Recargar toda la tabla si no encontramos la fila
    }
}

// Función auxiliar para actualizar una fila específica
function updateUserRowStatus(row, status) {
    // Actualizar badge de estado (está en la celda 5 - índice 4)
    const statusCell = row.cells[4];
    if (statusCell) {
        const statusBadge = statusCell.querySelector('.status-badge');
        if (statusBadge) {
            // Remover todas las clases de estado
            statusBadge.classList.remove('status-active', 'status-inactive', 'status-blocked');
            // Agregar la clase correcta
            statusBadge.classList.add(`status-${status}`);
            
            // Actualizar texto
            statusBadge.textContent = 
                status === 'blocked' ? 'Bloqueado' : 
                status === 'active' ? 'Activo' : 'Inactivo';
        }
    }
    
    // Actualizar botones de acción (están en la última celda)
    const actionCell = row.cells[7];
    if (actionCell) {
        const actionButtons = actionCell.querySelector('.action-buttons');
        if (actionButtons) {
            if (status === 'blocked') {
                // Cambiar botón de bloqueo a desbloqueo
                const blockBtn = actionButtons.querySelector('button[onclick*="blockUser"]');
                if (blockBtn) {
                    blockBtn.className = 'btn btn-sm btn-success';
                    blockBtn.innerHTML = '<i class="fas fa-lock-open"></i>';
                    blockBtn.setAttribute('onclick', `unblockUser(${userId})`);
                    blockBtn.setAttribute('title', 'Desbloquear');
                }
            } else {
                // Cambiar botón de desbloqueo a bloqueo
                const unblockBtn = actionButtons.querySelector('button[onclick*="unblockUser"]');
                if (unblockBtn) {
                    unblockBtn.className = 'btn btn-sm btn-secondary';
                    unblockBtn.innerHTML = '<i class="fas fa-lock"></i>';
                    unblockBtn.setAttribute('onclick', `blockUser(${userId})`);
                    unblockBtn.setAttribute('title', 'Bloquear');
                }
            }
        }
    }
    
    console.log(`✅ UI actualizada para usuario ${userId}`);
}

// Función mejorada para bloqueo/desbloqueo con toggle
async function toggleUserBlock(userId, currentStatus) {
    const action = currentStatus === 'blocked' ? 'unblock' : 'block';
    const actionText = currentStatus === 'blocked' ? 'desbloquear' : 'bloquear';
    
    if (!confirm(`¿Está seguro de que desea ${actionText} este usuario?`)) {
        return;
    }
    
    try {
        console.log(`🔄 Alternando bloqueo usuario ID: ${userId}, acción: ${action}`);
        
        const response = await fetch(`${API_ENDPOINTS.USERS}/${userId}/toggle-block`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `HTTP ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(result.message, 'success');
            
            // Actualizar la interfaz inmediatamente
            const newStatus = result.is_blocked ? 'blocked' : 'active';
            updateUserStatusUICorrected(userId, newStatus);
            
            // Recargar estadísticas
            setTimeout(() => loadDashboardStats(), 1000);
        } else {
            throw new Error(result.message || `Error al ${actionText} usuario`);
        }
    } catch (error) {
        console.error(`❌ Error en toggle bloqueo:`, error);
        showAlert(`Error al ${actionText} usuario: ` + error.message, 'error');
    }
}

// Función para bloqueo/desbloqueo masivo CORREGIDA
async function bulkUserAction(userIds, action) {
    if (!userIds || userIds.length === 0) {
        showAlert('No hay usuarios seleccionados', 'warning');
        return;
    }
    
    const actionText = action === 'block' ? 'bloquear' : 'desbloquear';
    const confirmMessage = action === 'block' 
        ? `¿Está seguro de que desea BLOQUEAR ${userIds.length} usuario(s)? Los usuarios no podrán acceder al sistema.`
        : `¿Está seguro de que desea DESBLOQUEAR ${userIds.length} usuario(s)?`;
    
    if (!confirm(confirmMessage)) {
        return;
    }
    
    try {
        console.log(`🔄 Acción masiva: ${action} para ${userIds.length} usuarios`);
        
        const response = await fetch(`${API_ENDPOINTS.USERS}/bulk-block`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                user_ids: userIds,
                action: action
            })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `HTTP ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(result.message, 'success');
            
            // Recargar la tabla completa para reflejar cambios
            setTimeout(() => {
                loadUsers();
                loadDashboardStats();
            }, 500);
        } else {
            throw new Error(result.message || `Error en ${actionText} masivo`);
        }
    } catch (error) {
        console.error(`❌ Error en acción masiva:`, error);
        showAlert(`Error al ${actionText} usuarios: ` + error.message, 'error');
    }
}

// Función para obtener usuarios seleccionados (útil para acciones masivas)
function getSelectedUserIds() {
    const checkboxes = document.querySelectorAll('.user-checkbox:checked');
    return Array.from(checkboxes).map(checkbox => parseInt(checkbox.value));
}

// Agregar esta función para mejorar el renderizado de la tabla de usuarios
function updateUsersTableRow(user, row) {
    const status = user.is_blocked ? 'blocked' : (user.is_active ? 'active' : 'inactive');
    const statusClass = user.is_blocked ? 'blocked' : (user.is_active ? 'active' : 'inactive');
    
    row.innerHTML = `
        <td>${user.id || 'N/A'}</td>
        <td>${user.full_name || 'Sin nombre'}</td>
        <td>${user.email || 'N/A'}</td>
        <td>
            <span class="badge badge-role-${user.role || 'user'}">
                ${user.role || 'Usuario'}
            </span>
        </td>
        <td>${user.client_name || 'N/A'}</td>
        <td>
            <span class="status-badge status-${statusClass}">
                ${status === 'blocked' ? 'Bloqueado' : (status === 'active' ? 'Activo' : 'Inactivo')}
            </span>
        </td>
        <td>${user.last_login ? formatDate(user.last_login) : 'Nunca'}</td>
        <td>
            <div class="action-buttons">
                <button class="btn btn-sm btn-info" onclick="viewUser(${user.id})" title="Ver detalles">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="btn btn-sm btn-warning" onclick="editUser(${user.id})" title="Editar">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn btn-sm btn-danger" onclick="deleteUser(${user.id})" title="Eliminar">
                    <i class="fas fa-trash"></i>
                </button>
                ${user.is_blocked ? 
                    `<button class="btn btn-sm btn-success" onclick="unblockUser(${user.id})" title="Desbloquear">
                        <i class="fas fa-lock-open"></i>
                    </button>` :
                    `<button class="btn btn-sm btn-secondary" onclick="blockUser(${user.id})" title="Bloquear">
                        <i class="fas fa-lock"></i>
                    </button>`
                }
            </div>
        </td>
    `;
}

// Función auxiliar para actualizar la UI sin recargar toda la tabla
function updateUserStatusUI(userId, status) {
    const row = document.querySelector(`tr:has(td:first-child:contains("${userId}"))`);
    if (!row) {
        console.warn(`No se encontró fila para usuario ${userId}, recargando tabla...`);
        loadUsers(); // Recargar toda la tabla si no encontramos la fila
        return;
    }
    
    // Actualizar badge de estado
    const statusBadge = row.querySelector('.status-badge');
    if (statusBadge) {
        statusBadge.className = `status-badge status-${status}`;
        statusBadge.textContent = 
            status === 'blocked' ? 'Bloqueado' : 
            status === 'active' ? 'Activo' : 'Inactivo';
    }
    
    // Actualizar botones de acción
    const actionCell = row.querySelector('.action-buttons');
    if (actionCell) {
        if (status === 'blocked') {
            // Cambiar botón de bloqueo a desbloqueo
            const blockBtn = actionCell.querySelector('.btn-secondary[onclick*="blockUser"]');
            if (blockBtn) {
                blockBtn.className = 'btn btn-sm btn-success';
                blockBtn.innerHTML = '<i class="fas fa-lock-open"></i>';
                blockBtn.setAttribute('onclick', `unblockUser(${userId})`);
                blockBtn.setAttribute('title', 'Desbloquear');
            }
        } else {
            // Cambiar botón de desbloqueo a bloqueo
            const unblockBtn = actionCell.querySelector('.btn-success[onclick*="unblockUser"]');
            if (unblockBtn) {
                unblockBtn.className = 'btn btn-sm btn-secondary';
                unblockBtn.innerHTML = '<i class="fas fa-lock"></i>';
                unblockBtn.setAttribute('onclick', `blockUser(${userId})`);
                unblockBtn.setAttribute('title', 'Bloquear');
            }
        }
    }
}

// Función para bloqueo/desbloqueo masivo
async function bulkUserAction(userIds, action) {
    if (!userIds || userIds.length === 0) {
        showAlert('No hay usuarios seleccionados', 'warning');
        return;
    }
    
    const actionText = action === 'block' ? 'bloquear' : 'desbloquear';
    const confirmMessage = action === 'block' 
        ? `¿Está seguro de que desea BLOQUEAR ${userIds.length} usuario(s)? Los usuarios no podrán acceder al sistema.`
        : `¿Está seguro de que desea DESBLOQUEAR ${userIds.length} usuario(s)?`;
    
    if (!confirm(confirmMessage)) {
        return;
    }
    
    try {
        console.log(`🔄 Acción masiva: ${action} para ${userIds.length} usuarios`);
        
        const response = await fetch(`${API_ENDPOINTS.USERS}/bulk-block`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                user_ids: userIds,
                action: action
            })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `HTTP ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(result.message, 'success');
            
            // Recargar la tabla completa para reflejar cambios
            setTimeout(() => {
                loadUsers();
                loadDashboardStats();
            }, 500);
        } else {
            throw new Error(result.message || `Error en ${actionText} masivo`);
        }
    } catch (error) {
        console.error(`❌ Error en acción masiva:`, error);
        showAlert(`Error al ${actionText} usuarios: ` + error.message, 'error');
    }
}

// Función para obtener usuarios seleccionados (útil para acciones masivas)
function getSelectedUserIds() {
    const checkboxes = document.querySelectorAll('.user-checkbox:checked');
    return Array.from(checkboxes).map(checkbox => parseInt(checkbox.value));
}

// Agregar esta función para mejorar el renderizado de la tabla de usuarios
function updateUsersTableRow(user, row) {
    const status = user.is_blocked ? 'blocked' : (user.is_active ? 'active' : 'inactive');
    const statusClass = user.is_blocked ? 'blocked' : (user.is_active ? 'active' : 'inactive');
    
    row.innerHTML = `
        <td>${user.id || 'N/A'}</td>
        <td>${user.full_name || 'Sin nombre'}</td>
        <td>${user.email || 'N/A'}</td>
        <td>
            <span class="badge badge-role-${user.role || 'user'}">
                ${user.role || 'Usuario'}
            </span>
        </td>
        <td>${user.client_name || 'N/A'}</td>
        <td>
            <span class="status-badge status-${statusClass}">
                ${status === 'blocked' ? 'Bloqueado' : (status === 'active' ? 'Activo' : 'Inactivo')}
            </span>
        </td>
        <td>${user.last_login ? formatDate(user.last_login) : 'Nunca'}</td>
        <td>
            <div class="action-buttons">
                <button class="btn btn-sm btn-info" onclick="viewUser(${user.id})" title="Ver detalles">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="btn btn-sm btn-warning" onclick="editUser(${user.id})" title="Editar">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn btn-sm btn-danger" onclick="deleteUser(${user.id})" title="Eliminar">
                    <i class="fas fa-trash"></i>
                </button>
                ${user.is_blocked ? 
                    `<button class="btn btn-sm btn-success" onclick="unblockUser(${user.id})" title="Desbloquear">
                        <i class="fas fa-lock-open"></i>
                    </button>` :
                    `<button class="btn btn-sm btn-secondary" onclick="blockUser(${user.id})" title="Bloquear">
                        <i class="fas fa-lock"></i>
                    </button>`
                }
            </div>
        </td>
    `;
}

// =============================================
// GESTIÓN DE MÓDULOS - CORREGIDA PARA MOSTRAR TODOS
// =============================================

async function loadSystemModules() {
    try {
        console.log("🔄 Cargando módulos desde la base de datos...");
        
        // Llamar a la API para obtener módulos reales
        const response = await fetch(API_ENDPOINTS.MODULES);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const modules = data.modules || data.data || [];
            console.log(`✅ ${modules.length} módulos cargados desde BD:`, modules.map(m => m.name));
            
            if (modules.length === 0) {
                console.warn('⚠️ La API devolvió 0 módulos, usando datos de fallback');
                const fallbackModules = getFallbackModules();
                renderModulesGrid(fallbackModules);
            } else {
                renderModulesGrid(modules);
            }
        } else {
            throw new Error(data.message || 'Error al cargar módulos');
        }
    } catch (error) {
        console.error('❌ Error cargando módulos desde BD:', error);
        showAlert('Error al cargar módulos: ' + error.message, 'error');
        
        // Fallback con datos de ejemplo basados en tu BD
        console.log('🔄 Usando datos de fallback...');
        const fallbackModules = getFallbackModules();
        renderModulesGrid(fallbackModules);
    }
}

// Función de fallback actualizada con TODOS tus módulos
function getFallbackModules() {
    return [
        { id: 1, name: 'dashboard', display_name: 'Dashboard', description: 'Panel principal', icon: 'fas fa-tachometer-alt', category: 'core', is_core: true, price_tier: 'basic' },
        { id: 2, name: 'usuarios', display_name: 'Usuarios', description: 'Gestión de usuarios', icon: 'fas fa-users', category: 'admin', is_core: true, price_tier: 'basic' },
        { id: 3, name: 'clientes', display_name: 'Clientes', description: 'Gestión de clientes', icon: 'fas fa-address-book', category: 'crm', is_core: false, price_tier: 'basic' },
        { id: 4, name: 'reportes', display_name: 'Reportes', description: 'Reportes del sistema', icon: 'fas fa-chart-bar', category: 'analytics', is_core: false, price_tier: 'premium' },
        { id: 5, name: 'facturacion', display_name: 'Facturación', description: 'Módulo de facturación', icon: 'fas fa-file-invoice', category: 'finance', is_core: false, price_tier: 'premium' },
        { id: 6, name: 'compras', display_name: 'Compras', description: 'Gestión de compras', icon: 'fas fa-shopping-cart', category: 'operations', is_core: false, price_tier: 'premium' },
        { id: 7, name: 'configuracion', display_name: 'Configuración', description: 'Configuración del sistema', icon: 'fas fa-cog', category: 'admin', is_core: true, price_tier: 'basic' },
        { id: 9, name: 'backups', display_name: 'Backups', description: 'Sistema de respaldos', icon: 'fas fa-database', category: 'admin', is_core: false, price_tier: 'premium' },
        { id: 10, name: 'menu-digital', display_name: 'Menú Digital', description: 'Gestión de menú digital', icon: 'fas fa-utensils', category: 'operations', is_core: false, price_tier: 'premium' },
        { id: 11, name: 'menu_digital', display_name: 'Menú Digital', description: 'Gestión de menú digital', icon: 'fas fa-utensils', category: 'general', is_core: false, price_tier: 'basic' },
        { id: 12, name: '403', display_name: '403 Error', description: 'Página de acceso denegado', icon: 'fas fa-ban', category: 'core', is_core: true, price_tier: 'basic' },
        { id: 13, name: 'base', display_name: 'Base', description: 'Configuraciones base del sistema', icon: 'fas fa-cubes', category: 'core', is_core: true, price_tier: 'basic' },
        { id: 14, name: 'base_client', display_name: 'Base Cliente', description: 'Configuración base por cliente', icon: 'fas fa-users-cog', category: 'admin', is_core: false, price_tier: 'basic' },
        { id: 15, name: 'calendario', display_name: 'Calendario', description: 'Gestión de eventos y tareas', icon: 'fas fa-calendar-alt', category: 'operations', is_core: false, price_tier: 'basic' },
        { id: 16, name: 'calidad', display_name: 'Calidad', description: 'Control y gestión de calidad', icon: 'fas fa-check-circle', category: 'operations', is_core: false, price_tier: 'premium' },
        { id: 17, name: 'contabilidad', display_name: 'Contabilidad', description: 'Gestión contable del sistema', icon: 'fas fa-balance-scale', category: 'finance', is_core: false, price_tier: 'premium' },
        { id: 18, name: 'crm', display_name: 'CRM', description: 'Gestión de relaciones con clientes', icon: 'fas fa-handshake', category: 'crm', is_core: false, price_tier: 'premium' },
        { id: 19, name: 'finanzas', display_name: 'Finanzas', description: 'Gestión financiera y presupuestaria', icon: 'fas fa-chart-line', category: 'finance', is_core: false, price_tier: 'premium' },
        { id: 20, name: 'inicio', display_name: 'Inicio', description: 'Página de inicio del sistema', icon: 'fas fa-home', category: 'core', is_core: true, price_tier: 'basic' },
        { id: 21, name: 'nomina', display_name: 'Nómina', description: 'Gestión de nómina y empleados', icon: 'fas fa-money-check-alt', category: 'hr', is_core: false, price_tier: 'premium' },
        { id: 22, name: 'pedidos', display_name: 'Pedidos', description: 'Gestión de pedidos y ventas', icon: 'fas fa-clipboard-list', category: 'operations', is_core: false, price_tier: 'basic' },
        { id: 23, name: 'productos', display_name: 'Productos', description: 'Gestión de productos e inventario', icon: 'fas fa-boxes', category: 'operations', is_core: false, price_tier: 'basic' },
        { id: 24, name: 'pruebas', display_name: 'Pruebas', description: 'Módulo de pruebas del sistema', icon: 'fas fa-vials', category: 'core', is_core: false, price_tier: 'basic' },
        { id: 25, name: 'recetas_inventario', display_name: 'Recetas e Inventario', description: 'Gestión de recetas y control de inventario', icon: 'fas fa-utensil-spoon', category: 'operations', is_core: false, price_tier: 'premium' },
        { id: 26, name: 'turnos', display_name: 'Turnos', description: 'Gestión de turnos de trabajo', icon: 'fas fa-user-clock', category: 'hr', is_core: false, price_tier: 'basic' }
    ];
}

function renderModulesGrid(modules) {
    const grid = document.getElementById('modules-grid');
    if (!grid) return;
    
    if (!modules || modules.length === 0) {
        grid.innerHTML = '<p class="text-center">No hay módulos disponibles en la base de datos</p>';
        return;
    }
    
    // Ordenar módulos: core primero, luego por categoría
    const sortedModules = [...modules].sort((a, b) => {
        if (a.is_core && !b.is_core) return -1;
        if (!a.is_core && b.is_core) return 1;
        return (a.category || '').localeCompare(b.category || '');
    });
    
    grid.innerHTML = sortedModules.map(module => `
        <div class="module-card" data-module-id="${module.id}" data-tier="${module.price_tier || 'basic'}">
            <div class="module-header">
                <div class="module-icon">
                    <i class="${module.icon || 'fas fa-cube'}"></i>
                </div>
                <div class="module-info">
                    <h4>${module.display_name || module.name || 'Sin nombre'}</h4>
                    <p class="module-description">${module.description || 'Sin descripción'}</p>
                    <div class="module-meta">
                        <span class="module-category">${module.category || 'General'}</span>
                        ${module.is_core ? '<span class="core-indicator">Core</span>' : ''}
                    </div>
                </div>
            </div>
            <div class="module-footer">
                <span class="module-tier tier-${module.price_tier || 'basic'}">
                    ${getTierDisplayName(module.price_tier)}
                </span>
                <span class="module-status ${module.is_active ? 'active' : 'inactive'}">
                    ${module.is_active ? 'Activo' : 'Inactivo'}
                </span>
            </div>
        </div>
    `).join('');
    
    console.log(`✅ ${modules.length} módulos renderizados desde BD`);
}

function getTierDisplayName(tier) {
    const tiers = {
        'basic': 'Básico',
        'premium': 'Premium', 
        'enterprise': 'Empresarial'
    };
    return tiers[tier] || 'Básico';
}


async function loadClientsForModules() {
    try {
        const response = await fetch(API_ENDPOINTS.CLIENTS);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const select = document.getElementById('client-select');
            const clients = data.clients || data.data;
            
            if (select) {
                select.innerHTML = '<option value="">Seleccionar cliente</option>' +
                    clients.map(client => 
                        `<option value="${client.id}">${client.business_name} (${client.subscription_plan})</option>`
                    ).join('');
                
                // Prevenir múltiples event listeners
                select.removeEventListener('change', loadClientModules);
                select.addEventListener('change', loadClientModules);
            }
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error cargando clientes:', error);
        showAlert('Error al cargar lista de clientes: ' + error.message, 'error');
    }
}

// FUNCIÓN MEJORADA - Manejo robusto de errores
async function loadClientModules() {
    const clientSelect = document.getElementById('client-select');
    if (!clientSelect) return;
    
    const clientId = clientSelect.value;
    
    if (!clientId) {
        const container = document.getElementById('client-modules-container');
        if (container) container.style.display = 'none';
        return;
    }
    
    console.log(`🔍 Cargando módulos para cliente ID: ${clientId}`);
    
    // Solo establecer loading si el elemento existe
    const modulesElement = document.getElementById('client-modules');
    if (modulesElement) {
        setLoadingState('client-modules', true);
    }
    
    try {
        let modules;
        
        try {
            modules = await loadClientModulesCompatible(clientId);
            console.log('✅ Módulos cargados desde API:', Array.isArray(modules) ? modules.length : 'No es array');
        } catch (apiError) {
            console.warn('⚠️ Error con API, intentando carga local:', apiError.message);
            modules = await loadClientModulesFromLocal(clientId);
            if (modules) {
                console.log('✅ Módulos cargados desde almacenamiento local');
                showAlert('Usando datos locales. Los cambios se guardarán localmente.', 'info');
            } else {
                throw apiError;
            }
        }
        
        if (modules && Array.isArray(modules)) {
            renderClientModulesWithData(clientId, modules);
        } else {
            console.error('❌ modules no es un array:', typeof modules, modules);
            throw new Error('La respuesta no contiene un array válido de módulos');
        }
        
    } catch (error) {
        console.error('❌ Error cargando módulos del cliente:', error);
        await loadFallbackClientModules(clientId);
    } finally {
        if (modulesElement) {
            setLoadingState('client-modules', false);
        }
    }
}

// Función mejorada para cargar módulos con compatibilidad
// FUNCIÓN CORREGIDA - Reemplaza la función existente
async function loadClientModulesCompatible(clientId) {
    console.log(`🔍 Intentando endpoint: /api/superadmin/clients/${clientId}/modules`);
    
    try {
        // Primero intentar el endpoint principal
        let response = await fetch(`/api/superadmin/clients/${clientId}/modules`);
        if (response.ok) {
            console.log('✅ Éxito con endpoint principal');
            const data = await response.json();
            
            // ✅ CORRECCIÓN: Extraer modules de la respuesta
            if (data.success && data.modules) {
                return data.modules; // Retornar solo el array de módulos
            } else if (data.success && data.data && data.data.modules) {
                return data.data.modules; // Para estructura alternativa
            } else {
                throw new Error('Estructura de respuesta inesperada');
            }
        } else {
            console.log(`⚠️ Falló endpoint principal: ${response.status}`);
            
            // Si falla, hacer diagnóstico
            const diagnosticResponse = await fetch(`/api/superadmin/debug-client-modules-query/${clientId}`);
            if (diagnosticResponse.ok) {
                const diagnosticData = await diagnosticResponse.json();
                console.log('📊 Diagnóstico:', diagnosticData);
            }
            
            // Intentar endpoint simple como fallback
            console.log(`🔍 Intentando endpoint: /api/superadmin/clients/${clientId}/modules-simple`);
            response = await fetch(`/api/superadmin/clients/${clientId}/modules-simple`);
            if (response.ok) {
                console.log('✅ Éxito con endpoint simple');
                const data = await response.json();
                
                // ✅ CORRECCIÓN: Extraer modules de la respuesta simple también
                if (data.success && data.modules) {
                    return data.modules;
                } else {
                    throw new Error('Estructura de respuesta inesperada en endpoint simple');
                }
            }
            throw new Error(`HTTP error! status: ${response.status}`);
        }
    } catch (error) {
        console.error('❌ Error cargando módulos:', error);
        throw error;
    }
}

// Función auxiliar para renderizar con datos
function renderClientModulesWithData(clientId, clientModules) {
    const clientSelect = document.getElementById('client-select');
    const clientName = clientSelect.selectedOptions[0].text;
    const selectedClientName = document.getElementById('selected-client-name');
    
    if (selectedClientName) {
        selectedClientName.textContent = clientName;
    }
    
    renderClientModules(clientModules);
    
    const container = document.getElementById('client-modules-container');
    if (container) {
        container.style.display = 'block';
        updateModulesSummary(clientModules);
        
        // Mostrar advertencia si hay pocos módulos
        if (clientModules.length < 20) {
            const warning = document.createElement('div');
            warning.className = 'alert alert-warning mb-3';
            warning.innerHTML = `
                <i class="fas fa-exclamation-triangle"></i> 
                <strong>Advertencia:</strong> Solo se encontraron ${clientModules.length} módulos. 
                Se esperaban 25. Verifique la conexión con la base de datos.
            `;
            // Insertar después del título
            const title = container.querySelector('h4');
            if (title && !container.querySelector('.alert')) {
                title.parentNode.insertBefore(warning, title.nextSibling);
            }
        }
    }
    
    console.log(`✅ Interfaz actualizada con ${clientModules.length} módulos`);
}

// Función de fallback mejorada
async function loadFallbackClientModules(clientId) {
    console.log('🔄 Cargando módulos de fallback...');
    
    const fallbackModules = getFallbackModules();
    const clientModules = fallbackModules.map(module => ({
        ...module,
        is_assigned: module.is_core === true || module.is_core === 1,
        is_active: module.is_core === true || module.is_core === 1,
        is_core: module.is_core === true || module.is_core === 1
    }));
    
    renderClientModulesWithData(clientId, clientModules);
    
    // Agregar advertencia de modo desarrollo
    const container = document.getElementById('client-modules-container');
    if (container) {
        const warning = document.createElement('div');
        warning.className = 'alert alert-info mb-3';
        warning.innerHTML = `
            <i class="fas fa-info-circle"></i> 
            <strong>Modo demostración:</strong> Mostrando ${clientModules.length} módulos de ejemplo. 
            Los cambios se simularán localmente.
        `;
        const title = container.querySelector('h4');
        if (title && !container.querySelector('.alert.alert-info')) {
            title.parentNode.insertBefore(warning, title.nextSibling);
        }
    }
    
    showAlert(`Cargados ${clientModules.length} módulos de demostración`, 'info');
}

// Función para mostrar resumen de módulos
function updateModulesSummary(modules) {
    // ✅ VERIFICACIÓN ROBUSTA: Asegurar que modules es un array
    if (!modules || !Array.isArray(modules)) {
        console.error('❌ Error: modules no es un array en updateModulesSummary:', typeof modules, modules);
        
        // Intentar recuperar módulos del DOM como fallback
        const moduleElements = document.querySelectorAll('.client-module-item');
        if (moduleElements.length > 0) {
            console.log('🔄 Recuperando módulos del DOM como fallback');
            const totalModules = moduleElements.length;
            const assignedModules = document.querySelectorAll('.client-module-item.assigned').length;
            const activeModules = document.querySelectorAll('.client-module-item.active').length;
            const coreModules = document.querySelectorAll('.client-module-item.core-module').length;
            
            updateSummaryDisplay(totalModules, assignedModules, activeModules, coreModules);
            return;
        }
        
        // Fallback final con valores por defecto
        updateSummaryDisplay(0, 0, 0, 0);
        return;
    }
    
    const totalModules = modules.length;
    const assignedModules = modules.filter(m => m.is_assigned).length;
    const activeModules = modules.filter(m => m.is_active).length;
    const coreModules = modules.filter(m => m.is_core).length;
    
    console.log(`📊 Resumen: ${assignedModules}/${totalModules} asignados, ${activeModules} activos, ${coreModules} core`);
    
    updateSummaryDisplay(totalModules, assignedModules, activeModules, coreModules);
}

function updateSummaryDisplay(total, assigned, active, core) {
    // Crear o actualizar el elemento de resumen
    let summaryElement = document.getElementById('modules-summary');
    if (!summaryElement) {
        const container = document.getElementById('client-modules-container');
        if (!container) return;
        
        summaryElement = document.createElement('div');
        summaryElement.id = 'modules-summary';
        summaryElement.className = 'modules-summary mb-3 p-3 bg-light rounded';
        
        // Insertar después del título
        const title = container.querySelector('h4');
        if (title) {
            title.parentNode.insertBefore(summaryElement, title.nextSibling);
        } else {
            container.prepend(summaryElement);
        }
    }
    
    summaryElement.innerHTML = `
        <div class="row text-center justify-content-center g-3 flex-nowrap">
            <div class="col-auto">
                <div class="summary-stat">
                    <div class="stat-value text-primary">${assigned}</div>
                    <div class="stat-label">Asignados</div>
                </div>
            </div>
            <div class="col-auto">
                <div class="summary-stat">
                    <div class="stat-value text-success">${active}</div>
                    <div class="stat-label">Activos</div>
                </div>
            </div>
            <div class="col-auto">
                <div class="summary-stat">
                    <div class="stat-value text-warning">${core}</div>
                    <div class="stat-label">Core</div>
                </div>
            </div>
            <div class="col-auto">
                <div class="summary-stat">
                    <div class="stat-value text-info">${total}</div>
                    <div class="stat-label">Total</div>
                </div>
            </div>
        </div>
    `;
}

function renderClientModules(modules) {
    const container = document.getElementById('client-modules-list');
    if (!container) {
        console.error('❌ No se encontró el contenedor client-modules-list');
        return;
    }
    
    if (!modules || modules.length === 0) {
        container.innerHTML = `
            <div class="text-center p-4">
                <i class="fas fa-cubes fa-3x text-muted mb-3"></i>
                <h5>No hay módulos disponibles</h5>
                <p class="text-muted">No se encontraron módulos en el sistema.</p>
            </div>
        `;
        return;
    }
    
    console.log(`🎨 Renderizando ${modules.length} módulos en la interfaz...`);
    
    // Ordenar: módulos core primero, luego por categoría y nombre
    const sortedModules = [...modules].sort((a, b) => {
        // Core primero
        if (a.is_core && !b.is_core) return -1;
        if (!a.is_core && b.is_core) return 1;
        // Luego por categoría
        const categoryCompare = (a.category || '').localeCompare(b.category || '');
        if (categoryCompare !== 0) return categoryCompare;
        // Finalmente por nombre
        return (a.display_name || a.name).localeCompare(b.display_name || b.name);
    });
    
    container.innerHTML = sortedModules.map((module, index) => {
        const isAssigned = module.is_assigned;
        const isActive = module.is_active;
        const isCore = module.is_core;
        
        return `
        <div class="client-module-item ${isCore ? 'core-module' : ''} ${isAssigned ? 'assigned' : 'not-assigned'} ${isActive ? 'active' : 'inactive'}" data-module-id="${module.id}">
            <div class="module-checkbox">
                <input type="checkbox" 
                       id="module-${module.id}"
                       ${isAssigned ? 'checked' : ''}
                       onchange="toggleModuleAssignment(${module.id}, '${module.name}', this.checked)"
                       ${isCore ? 'disabled' : ''}>
                <label for="module-${module.id}" class="checkbox-label" title="${isCore ? 'Módulo core - No se puede desasignar' : (isAssigned ? 'Desasignar módulo' : 'Asignar módulo')}"></label>
            </div>
            
            <div class="module-details">
                <div class="module-header">
                    <div class="module-title">
                        <span class="module-name">${module.display_name || module.name}</span>
                        <span class="module-id">#${module.id}</span>
                    </div>
                    <div class="module-badges">
                        ${isCore ? '<span class="badge badge-core" title="Módulo esencial del sistema">Core</span>' : ''}
                        <span class="badge badge-tier-${module.price_tier}" title="Plan ${getTierDisplayName(module.price_tier)}">${getTierDisplayName(module.price_tier)}</span>
                        <span class="badge badge-category">${module.category || 'General'}</span>
                        ${!isAssigned ? '<span class="badge badge-unassigned">No asignado</span>' : ''}
                    </div>
                </div>
                <p class="module-description">${module.description || 'Sin descripción disponible'}</p>
                <div class="module-info">
                    <small class="text-muted">
                        <i class="${module.icon || 'fas fa-cube'}"></i> 
                        Ruta: <code>${module.route || 'N/A'}</code>
                    </small>
                </div>
            </div>
            
            <div class="module-actions">
                <div class="toggle-container">
                    <label class="switch" title="${isAssigned ? (isActive ? 'Desactivar módulo' : 'Activar módulo') : 'Asigne el módulo para activarlo'}">
                        <input type="checkbox" 
                               ${isActive ? 'checked' : ''}
                               onchange="toggleModuleStatus(${module.id}, '${module.name}', this.checked)"
                               ${!isAssigned ? 'disabled' : ''}>
                        <span class="slider"></span>
                    </label>
                    <span class="status-text ${isActive ? 'text-success' : 'text-warning'}">
                        <i class="fas ${isActive ? 'fa-play-circle' : 'fa-pause-circle'}"></i>
                        ${isAssigned ? (isActive ? 'Activo' : 'Inactivo') : 'No asignado'}
                    </span>
                </div>
                ${!isCore ? `
                <button class="btn btn-sm btn-outline-info module-info-btn" 
                        onclick="showModuleDetails(${module.id})"
                        title="Ver detalles del módulo">
                    <i class="fas fa-info-circle"></i>
                </button>
                ` : ''}
            </div>
        </div>
        `;
    }).join('');
    
    console.log(`✅ ${modules.length} módulos renderizados correctamente`);
}

// Función mejorada para asignar/desasignar módulos
async function toggleModuleAssignment(moduleId, moduleName, isAssigned) {
    const clientSelect = document.getElementById('client-select');
    if (!clientSelect) {
        showAlert('No hay cliente seleccionado', 'error');
        return;
    }
    
    const clientId = clientSelect.value;
    if (!clientId) {
        showAlert('Seleccione un cliente primero', 'error');
        return;
    }
    
    // Prevenir múltiples clics
    const checkbox = document.getElementById(`module-${moduleId}`);
    if (checkbox) {
        checkbox.disabled = true;
    }
    
    console.log(`🔧 ${isAssigned ? 'Asignando' : 'Desasignando'} módulo ${moduleId} (${moduleName}) al cliente ${clientId}`);
    
    try {
        const method = isAssigned ? 'POST' : 'DELETE';
        const url = `/api/superadmin/clients/${clientId}/modules/${moduleId}`;
        
        console.log(`📡 Enviando ${method} a: ${url}`);
        
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
            }
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Error del servidor:', errorText);
            
            if (response.status === 404) {
                console.warn('⚠️ Endpoint no implementado, usando almacenamiento local');
                await saveModuleAssignmentLocal(clientId, moduleId, isAssigned);
                
                // Actualizar UI inmediatamente
                updateModuleAssignmentUI(moduleId, isAssigned);
                updateModulesSummaryAfterChange(); // Nueva función
                
                showAlert(`Módulo ${isAssigned ? 'asignado' : 'desasignado'} (modo local)`, 'success');
                return;
            }
            
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        console.log('📨 Respuesta del servidor:', result);
        
        if (result.success) {
            showAlert(result.message, 'success');
            
            // Actualizar UI inmediatamente sin recargar todo
            updateModuleAssignmentUI(moduleId, isAssigned);
            updateModulesSummaryAfterChange();
            
            // Solo recargar si es necesario para sincronizar con el backend
            setTimeout(() => {
                loadClientModules();
            }, 500);
        } else {
            throw new Error(result.message || `Error al ${isAssigned ? 'asignar' : 'desasignar'} el módulo`);
        }
    } catch (error) {
        console.error('❌ Error cambiando asignación de módulo:', error);
        showAlert(`Error: ${error.message}`, 'error');
        
        // Revertir el checkbox en caso de error
        if (checkbox) {
            checkbox.checked = !isAssigned;
            checkbox.disabled = false;
        }
    }
}

function updateModulesSummaryAfterChange() {
    const moduleItems = document.querySelectorAll('.client-module-item');
    let assignedCount = 0;
    let activeCount = 0;
    
    moduleItems.forEach(item => {
        if (item.classList.contains('assigned')) {
            assignedCount++;
            if (item.classList.contains('active')) {
                activeCount++;
            }
        }
    });
    
    updateModulesSummary({
        length: moduleItems.length,
        assigned: assignedCount,
        active: activeCount,
        core: document.querySelectorAll('.client-module-item.core-module').length
    });
}


// Función auxiliar para actualizar UI de asignación
function updateModuleAssignmentUI(moduleId, isAssigned) {
    const moduleElement = document.querySelector(`[data-module-id="${moduleId}"]`);
    if (moduleElement) {
        moduleElement.classList.toggle('assigned', isAssigned);
        moduleElement.classList.toggle('not-assigned', !isAssigned);
        
        // Habilitar/deshabilitar el toggle de activación
        const toggle = moduleElement.querySelector('.switch input');
        if (toggle) {
            toggle.disabled = !isAssigned;
            if (!isAssigned) {
                toggle.checked = false; // Desactivar si se desasigna
            }
        }
        
        // Actualizar texto de estado
        const statusText = moduleElement.querySelector('.status-text');
        if (statusText) {
            if (!isAssigned) {
                statusText.innerHTML = '<i class="fas fa-pause-circle"></i> No asignado';
                statusText.className = 'status-text text-warning';
                moduleElement.classList.remove('active');
                moduleElement.classList.add('inactive');
            } else {
                // Cuando se asigna, mantener el estado actual (activo/inactivo)
                const isActive = moduleElement.classList.contains('active');
                statusText.innerHTML = isActive ? 
                    '<i class="fas fa-play-circle"></i> Activo' : 
                    '<i class="fas fa-pause-circle"></i> Inactivo';
                statusText.className = `status-text ${isActive ? 'text-success' : 'text-warning'}`;
            }
        }
        
        // Re-habilitar el checkbox después de la actualización
        const checkbox = document.getElementById(`module-${moduleId}`);
        if (checkbox) {
            checkbox.disabled = false;
        }
    }
}
async function forceRefreshClientModules() {
    const clientSelect = document.getElementById('client-select');
    if (!clientSelect || !clientSelect.value) {
        showAlert('Seleccione un cliente primero', 'error');
        return;
    }
    
    const clientId = clientSelect.value;
    console.log('🔄 Forzando actualización de módulos desde el backend...');
    
    try {
        // Limpiar cache local para forzar recarga desde BD
        const key = `client_${clientId}_modules`;
        localStorage.removeItem(key);
        
        // Recargar módulos
        await loadClientModules();
        showAlert('Módulos actualizados desde el backend', 'success');
    } catch (error) {
        console.error('Error forzando actualización:', error);
        showAlert('Error actualizando módulos', 'error');
    }
}

function debugModuleData(modules) {
    console.log('🔍 DEBUG - Estructura de módulos recibida:');
    modules.forEach((module, index) => {
        console.log(`Módulo ${index + 1}:`, {
            id: module.id,
            name: module.name,
            display_name: module.display_name,
            is_assigned: module.is_assigned,
            is_active: module.is_active,
            is_core: module.is_core
        });
    });
    
    // Contar módulos asignados
    const assignedCount = modules.filter(m => m.is_assigned).length;
    const activeCount = modules.filter(m => m.is_active).length;
    console.log(`📊 Resumen real: ${assignedCount}/${modules.length} asignados, ${activeCount} activos`);
}

// Función auxiliar para actualizar UI de estado
function updateModuleStatusUI(moduleId, isActive) {
    const moduleElement = document.querySelector(`#module-${moduleId}`).closest('.client-module-item');
    if (moduleElement) {
        moduleElement.classList.toggle('active', isActive);
        moduleElement.classList.toggle('inactive', !isActive);
        
        const statusText = moduleElement.querySelector('.status-text');
        if (statusText) {
            statusText.innerHTML = isActive ? 
                '<i class="fas fa-play-circle"></i> Activo' : 
                '<i class="fas fa-pause-circle"></i> Inactivo';
            statusText.className = `status-text ${isActive ? 'text-success' : 'text-warning'}`;
        }
    }
}

// Función mejorada para activar/desactivar módulos
async function toggleModuleStatus(moduleId, moduleName, isActive) {
    const clientSelect = document.getElementById('client-select');
    if (!clientSelect) {
        showAlert('No hay cliente seleccionado', 'error');
        return;
    }
    
    const clientId = clientSelect.value;
    if (!clientId) {
        showAlert('Seleccione un cliente primero', 'error');
        return;
    }
    
    console.log(`🔧 ${isActive ? 'Activando' : 'Desactivando'} módulo ${moduleId} (${moduleName}) para el cliente ${clientId}`);
    
    try {
        const url = `/api/superadmin/clients/${clientId}/modules/${moduleId}/status`;
        
        const response = await fetch(url, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ is_active: isActive })
        });

        let result;
        
        if (response.status === 404) {
            // Backend no implementado - usar localStorage
            console.warn('⚠️ Endpoint no implementado en backend, usando almacenamiento local');
            await saveModuleStatusLocal(clientId, moduleId, isActive);
            result = { success: true, message: `Módulo ${moduleName} ${isActive ? 'activado' : 'desactivado'} (modo local)` };
        } else {
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            result = await response.json();
        }
        
        if (result.success) {
            showAlert(result.message, 'success');
            
            // Actualizar UI inmediatamente
            updateModuleStatusUI(moduleId, isActive);
            
            // Si fue exitoso en backend, también guardar localmente como backup
            if (response.status !== 404) {
                await saveModuleStatusLocal(clientId, moduleId, isActive);
            }
        } else {
            throw new Error(result.message || `Error al ${isActive ? 'activar' : 'desactivar'} el módulo`);
        }
    } catch (error) {
        console.error('❌ Error cambiando estado de módulo:', error);
        showAlert(`Error: ${error.message}`, 'error');
        
        // Revertir el toggle en caso de error
        const toggle = document.querySelector(`#module-${moduleId}`).closest('.client-module-item').querySelector('.switch input');
        if (toggle) {
            toggle.checked = !isActive;
        }
    }
}

// Sistema de persistencia local mejorado
async function saveModuleAssignmentLocal(clientId, moduleId, isAssigned) {
    try {
        const key = `client_${clientId}_modules`;
        let clientModules = JSON.parse(localStorage.getItem(key)) || {};
        
        if (isAssigned) {
            clientModules[moduleId] = {
                ...clientModules[moduleId],
                assigned: true,
                assigned_at: new Date().toISOString()
            };
        } else {
            // Si se desasigna, también desactivar
            if (clientModules[moduleId]) {
                clientModules[moduleId].assigned = false;
                clientModules[moduleId].active = false;
            } else {
                clientModules[moduleId] = {
                    assigned: false,
                    active: false,
                    assigned_at: new Date().toISOString()
                };
            }
        }
        
        localStorage.setItem(key, JSON.stringify(clientModules));
        console.log(`💾 Guardado local: Módulo ${moduleId} ${isAssigned ? 'asignado' : 'desasignado'} para cliente ${clientId}`);
        return true;
    } catch (error) {
        console.error('Error guardando en localStorage:', error);
        return false;
    }
}

async function saveModuleStatusLocal(clientId, moduleId, isActive) {
    try {
        const key = `client_${clientId}_modules`;
        let clientModules = JSON.parse(localStorage.getItem(key)) || {};
        
        clientModules[moduleId] = {
            ...clientModules[moduleId],
            active: isActive,
            status_updated_at: new Date().toISOString()
        };
        
        localStorage.setItem(key, JSON.stringify(clientModules));
        console.log(`💾 Guardado local: Módulo ${moduleId} ${isActive ? 'activado' : 'desactivado'} para cliente ${clientId}`);
        return true;
    } catch (error) {
        console.error('Error guardando en localStorage:', error);
        return false;
    }
}

// Cargar módulos desde almacenamiento local
async function loadClientModulesFromLocal(clientId) {
    try {
        const key = `client_${clientId}_modules`;
        const localData = localStorage.getItem(key);
        
        if (!localData) {
            return null;
        }
        
        const clientModules = JSON.parse(localData);
        const allModules = await getAllSystemModules();
        
        // ✅ PRIORIZAR BASE DE DATOS sobre localStorage
        const modulesWithAssignments = allModules.map(module => {
            const localAssignment = clientModules[module.id];
            
            // Si hay datos en BD, usarlos. Solo usar localStorage como fallback
            return {
                ...module,
                // Usar is_assigned de la BD si existe, sino del localStorage
                is_assigned: module.is_assigned !== undefined ? module.is_assigned : 
                            (localAssignment ? localAssignment.assigned : false),
                // Usar is_active de la BD si existe, sino del localStorage  
                is_active: module.is_active !== undefined ? module.is_active :
                          (localAssignment ? localAssignment.active : false)
            };
        });
        
        return modulesWithAssignments;
    } catch (error) {
        console.error('Error cargando módulos locales:', error);
        return null;
    }
}

// Obtener todos los módulos del sistema
async function getAllSystemModules() {
    try {
        const response = await fetch(API_ENDPOINTS.MODULES);
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                return data.modules || data.data || getFallbackModules();
            }
        }
    } catch (error) {
        console.error('Error cargando módulos del sistema:', error);
    }
    return getFallbackModules();
}

// FUNCIÓN PARA SINCRONIZAR CON BASE DE DATOS
async function syncWithDatabase(clientId) {
    console.log('🔄 Sincronizando con base de datos...');
    
    try {
        // 1. Limpiar cache local
        const key = `client_${clientId}_modules`;
        localStorage.removeItem(key);
        console.log('✅ Cache local limpiado');
        
        // 2. Forzar recarga desde BD
        const modules = await loadClientModulesCompatible(clientId);
        
        // 3. Actualizar localStorage con datos reales de BD
        const dbModules = {};
        modules.forEach(module => {
            dbModules[module.id] = {
                assigned: module.is_assigned || false,
                active: module.is_active || false,
                synced_at: new Date().toISOString()
            };
        });
        
        localStorage.setItem(key, JSON.stringify(dbModules));
        console.log('✅ Cache actualizado con datos de BD');
        
        // 4. Renderizar interfaz
        renderClientModulesWithData(clientId, modules);
        
        showAlert('Sincronización con base de datos completada', 'success');
        
    } catch (error) {
        console.error('❌ Error sincronizando con BD:', error);
        showAlert('Error sincronizando con base de datos', 'error');
    }
}

// Función para exportar configuración de módulos
function exportModuleConfig() {
    const clientSelect = document.getElementById('client-select');
    if (!clientSelect || !clientSelect.value) {
        showAlert('Seleccione un cliente primero', 'error');
        return;
    }
    
    const clientId = clientSelect.value;
    const key = `client_${clientId}_modules`;
    const config = localStorage.getItem(key);
    
    if (!config) {
        showAlert('No hay configuración para exportar', 'warning');
        return;
    }
    
    const blob = new Blob([config], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `client_${clientId}_modules_config.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    showAlert('Configuración exportada correctamente', 'success');
}

// Función para importar configuración de módulos
function importModuleConfig(event) {
    const clientSelect = document.getElementById('client-select');
    if (!clientSelect || !clientSelect.value) {
        showAlert('Seleccione un cliente primero', 'error');
        return;
    }
    
    const file = event.target.files[0];
    if (!file) return;
    
    const clientId = clientSelect.value;
    const reader = new FileReader();
    
    reader.onload = function(e) {
        try {
            const config = JSON.parse(e.target.result);
            const key = `client_${clientId}_modules`;
            
            localStorage.setItem(key, JSON.stringify(config));
            showAlert('Configuración importada correctamente', 'success');
            
            // Recargar los módulos
            setTimeout(() => {
                loadClientModules();
            }, 1000);
            
        } catch (error) {
            showAlert('Error importando configuración: Archivo inválido', 'error');
        }
    };
    
    reader.readAsText(file);
    
    // Limpiar el input
    event.target.value = '';
}

// Función para mostrar detalles del módulo
function showModuleDetails(moduleId) {
    // Implementar modal con detalles completos del módulo
    showCustomModal(
        'Detalles del Módulo',
        `
        <div class="text-center">
            <i class="fas fa-cube fa-3x text-primary mb-3"></i>
            <h4>Módulo ID: ${moduleId}</h4>
            <p>Funcionalidad en desarrollo...</p>
            <p>Aquí se mostrarán los detalles completos del módulo, permisos, dependencias, etc.</p>
        </div>
        <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick="closeCustomModal()">Cerrar</button>
        </div>
        `
    );
}

// =============================================
// GESTIÓN DE SUSCRIPCIONES CORREGIDA
// =============================================

async function loadSubscriptions() {
    console.log("📥 Cargando suscripciones...");
    
    try {
        // Obtener valores de filtros
        const statusFilter = document.getElementById('subscription-status-filter')?.value || 'all';
        const planFilter = document.getElementById('subscription-plan-filter')?.value || 'all';
        
        // Construir URL con filtros
        let url = API_ENDPOINTS.SUBSCRIPTIONS;
        const params = new URLSearchParams();
        
        if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter);
        if (planFilter && planFilter !== 'all') params.append('plan', planFilter);
        
        if (params.toString()) {
            url += '?' + params.toString();
        }
        
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            console.log("✅ Suscripciones cargadas:", data.subscriptions);
            renderSubscriptionsTable(data.subscriptions || []);
            if (data.stats) {
                renderSubscriptionsStats(data.stats);
            }
        } else {
            throw new Error(data.message || 'Error al cargar suscripciones');
        }
    } catch (error) {
        console.error('❌ Error cargando suscripciones:', error);
        showAlert('Error cargando suscripciones: ' + error.message, 'error');
        // Mostrar tabla vacía en caso de error
        renderSubscriptionsTable([]);
    }
}

function renderSubscriptionsStats(stats) {
    const statsContainer = document.getElementById('subscriptions-stats');
    if (!statsContainer) {
        console.error('❌ No se encontró el contenedor de estadísticas');
        return;
    }
    
    statsContainer.innerHTML = `
        <div class="subscription-stats">
            <div class="subscription-stat">
                <div class="stat-value">${stats.active || 0}</div>
                <div class="stat-label">Activas</div>
            </div>
            <div class="subscription-stat">
                <div class="stat-value">${stats.expiring || 0}</div>
                <div class="stat-label">Por Vencer</div>
            </div>
            <div class="subscription-stat">
                <div class="stat-value">${stats.expired || 0}</div>
                <div class="stat-label">Vencidas</div>
            </div>
            <div class="subscription-stat">
                <div class="stat-value">$${stats.total_revenue || 0}</div>
                <div class="stat-label">Ingresos Mensuales</div>
            </div>
        </div>
    `;
}

function renderSubscriptionsTable(subscriptions) {
    console.log("📊 Renderizando tabla de suscripciones...");
    
    const tableBody = document.getElementById('subscriptions-table-body');
    if (!tableBody) {
        console.error('❌ No se encontró el elemento subscriptions-table-body');
        return;
    }
    
    tableBody.innerHTML = '';
    
    if (subscriptions.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center">No hay suscripciones registradas</td>
            </tr>
        `;
        return;
    }
    
    subscriptions.forEach(subscription => {
        const row = document.createElement('tr');
        const statusClass = getStatusClass(subscription.subscription_status || subscription.status);
        const planClass = getPlanClass(subscription.subscription_plan || subscription.plan);
        const daysRemaining = subscription.days_remaining || 0;
        
        row.innerHTML = `
            <td>
                <strong>${escapeHtml(subscription.business_name || subscription.name || 'Sin nombre')}</strong>
                <br><small class="text-muted">${escapeHtml(subscription.owner_email || subscription.email || 'N/A')}</small>
            </td>
            <td>
                <span class="badge ${planClass}">${escapeHtml(subscription.subscription_plan || subscription.plan || 'N/A')}</span>
            </td>
            <td>
                <span class="badge ${statusClass}">${escapeHtml(subscription.subscription_status || subscription.status || 'N/A')}</span>
            </td>
            <td>${formatDate(subscription.subscription_start || subscription.start_date)}</td>
            <td>${formatDate(subscription.subscription_end || subscription.end_date)}</td>
            <td>${formatDate(subscription.next_payment_date || subscription.next_payment)}</td>
            <td>
                $${subscription.monthly_amount || subscription.amount || 0}
            </td>
            <td>
                ${daysRemaining > 0 ? 
                  `<span class="text-success"><strong>${daysRemaining}</strong> días</span>` : 
                  `<span class="text-danger"><strong>Expirada</strong></span>`}
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-sm btn-warning" onclick="editSubscription(${subscription.id})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-info" onclick="renewSubscription(${subscription.id})" title="Renovar">
                        <i class="fas fa-sync"></i>
                    </button>
                    ${(subscription.subscription_status === 'active' || subscription.status === 'active') ? 
                      `<button class="btn btn-sm btn-secondary" onclick="suspendSubscription(${subscription.id})" title="Suspender">
                          <i class="fas fa-pause"></i>
                       </button>` :
                      `<button class="btn btn-sm btn-success" onclick="activateSubscription(${subscription.id})" title="Activar">
                          <i class="fas fa-play"></i>
                       </button>`
                    }
                    <button class="btn btn-sm btn-danger" onclick="deleteSubscription(${subscription.id})" title="Eliminar">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        `;
        
        tableBody.appendChild(row);
    });
    
    console.log("✅ Tabla de suscripciones renderizada correctamente");
}

async function deleteSubscription(subscriptionId) {
    if (!confirm('¿Está seguro de que desea eliminar esta suscripción? Esta acción no se puede deshacer.')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_ENDPOINTS.SUBSCRIPTIONS}/${subscriptionId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert('Suscripción eliminada correctamente', 'success');
            loadSubscriptions();
        } else {
            throw new Error(result.message || 'Error al eliminar la suscripción');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('Error al eliminar suscripción: ' + error.message, 'error');
    }
}

function openSubscriptionModal(clientId = null) {
    showCustomModal(
        'Nueva Suscripción', 
        `
        <div class="form-group">
            <label>Cliente</label>
            <select id="new-subscription-client" class="form-select">
                <option value="">Seleccionar cliente</option>
            </select>
        </div>
        <div class="form-group">
            <label>Plan</label>
            <select id="new-subscription-plan" class="form-select">
                <option value="basic">Básico</option>
                <option value="premium">Premium</option>
                <option value="enterprise">Empresarial</option>
            </select>
        </div>
        <div class="form-group">
            <label>Duración (meses)</label>
            <input type="number" id="new-subscription-duration" class="form-input" value="12" min="1" max="36">
        </div>
        <div class="form-group">
            <label>Monto mensual</label>
            <input type="number" id="new-subscription-amount" class="form-input" step="0.01" placeholder="0.00">
        </div>
        <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick="closeCustomModal()">Cancelar</button>
            <button type="button" class="btn btn-primary" onclick="createSubscription()">Crear Suscripción</button>
        </div>
        `
    );
    
    loadClientsForSubscription();
}

async function loadClientsForSubscription() {
    try {
        const response = await fetch(API_ENDPOINTS.CLIENTS);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const select = document.getElementById('new-subscription-client');
            const clients = data.clients || data.data;
            
            if (select) {
                select.innerHTML = '<option value="">Seleccionar cliente</option>' +
                    clients.map(client => 
                        `<option value="${client.id}">${client.business_name} (${client.subscription_plan})</option>`
                    ).join('');
            }
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error cargando clientes:', error);
        showAlert('Error al cargar clientes: ' + error.message, 'error');
    }
}

async function createSubscription() {
    const clientId = document.getElementById('new-subscription-client').value;
    const plan = document.getElementById('new-subscription-plan').value;
    const duration = document.getElementById('new-subscription-duration').value;
    const amount = document.getElementById('new-subscription-amount').value;
    
    if (!clientId || !plan || !duration) {
        showAlert('Cliente, plan y duración son requeridos', 'error');
        return;
    }
    
    try {
        const response = await fetch(API_ENDPOINTS.SUBSCRIPTIONS, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                client_id: clientId,
                plan: plan,
                duration_months: parseInt(duration),
                monthly_amount: parseFloat(amount) || 0
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert('Suscripción creada correctamente', 'success');
            closeCustomModal();
            loadSubscriptions();
            loadDashboardStats();
        } else {
            throw new Error(result.message || 'Error al crear suscripción');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('Error al crear suscripción: ' + error.message, 'error');
    }
}

async function editSubscription(subscriptionId) {
    try {
        const response = await fetch(`${API_ENDPOINTS.SUBSCRIPTIONS}/${subscriptionId}`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            const subscription = data.subscription || data.data;
            
            showCustomModal(
                'Editar Suscripción', 
                `
                <div class="form-group">
                    <label>Plan</label>
                    <select id="edit-subscription-plan" class="form-select">
                        <option value="basic" ${subscription.plan === 'basic' ? 'selected' : ''}>Básico</option>
                        <option value="premium" ${subscription.plan === 'premium' ? 'selected' : ''}>Premium</option>
                        <option value="enterprise" ${subscription.plan === 'enterprise' ? 'selected' : ''}>Empresarial</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Estado</label>
                    <select id="edit-subscription-status" class="form-select">
                        <option value="active" ${subscription.status === 'active' ? 'selected' : ''}>Activa</option>
                        <option value="suspended" ${subscription.status === 'suspended' ? 'selected' : ''}>Suspendida</option>
                        <option value="expired" ${subscription.status === 'expired' ? 'selected' : ''}>Expirada</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Monto mensual</label>
                    <input type="number" id="edit-subscription-amount" class="form-input" 
                           value="${subscription.monthly_amount || 0}" step="0.01">
                </div>
                <div class="form-group">
                    <label>Fecha de vencimiento</label>
                    <input type="date" id="edit-subscription-end" class="form-input" 
                           value="${subscription.end_date ? new Date(subscription.end_date).toISOString().split('T')[0] : ''}">
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeCustomModal()">Cancelar</button>
                    <button type="button" class="btn btn-primary" onclick="updateSubscription(${subscriptionId})">Actualizar</button>
                </div>
                `
            );
        } else {
            throw new Error(data.message || 'Error desconocido del servidor');
        }
    } catch (error) {
        console.error('Error cargando suscripción:', error);
        showAlert('Error al cargar datos de la suscripción: ' + error.message, 'error');
    }
}

async function updateSubscription(subscriptionId) {
    const plan = document.getElementById('edit-subscription-plan').value;
    const status = document.getElementById('edit-subscription-status').value;
    const amount = document.getElementById('edit-subscription-amount').value;
    const endDate = document.getElementById('edit-subscription-end').value;
    
    try {
        const response = await fetch(`${API_ENDPOINTS.SUBSCRIPTIONS}/${subscriptionId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                plan: plan,
                status: status,
                monthly_amount: parseFloat(amount),
                end_date: endDate
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert('Suscripción actualizada correctamente', 'success');
            closeCustomModal();
            loadSubscriptions();
        } else {
            throw new Error(result.message || 'Error al actualizar suscripción');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('Error al actualizar suscripción: ' + error.message, 'error');
    }
}

async function renewSubscription(subscriptionId) {
    if (!confirm('¿Está seguro de que desea renovar esta suscripción?')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_ENDPOINTS.SUBSCRIPTIONS}/${subscriptionId}/renew`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                duration_months: 12
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert('Suscripción renovada correctamente', 'success');
            loadSubscriptions();
            loadDashboardStats();
        } else {
            throw new Error(result.message || 'Error al renovar suscripción');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('Error al renovar suscripción: ' + error.message, 'error');
    }
}

async function suspendSubscription(subscriptionId) {
    if (!confirm('¿Está seguro de que desea suspender esta suscripción?')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_ENDPOINTS.SUBSCRIPTIONS}/${subscriptionId}/suspend`, {
            method: 'POST'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert('Suscripción suspendida correctamente', 'success');
            loadSubscriptions();
        } else {
            throw new Error(result.message || 'Error al suspender suscripción');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('Error al suspender suscripción: ' + error.message, 'error');
    }
}

async function activateSubscription(subscriptionId) {
    try {
        const response = await fetch(`${API_ENDPOINTS.SUBSCRIPTIONS}/${subscriptionId}/activate`, {
            method: 'POST'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showAlert('Suscripción activada correctamente', 'success');
            loadSubscriptions();
        } else {
            throw new Error(result.message || 'Error al activar suscripción');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('Error al activar suscripción: ' + error.message, 'error');
    }
}

function clearSubscriptionFilters() {
    document.getElementById('subscription-status-filter').value = 'all';
    document.getElementById('subscription-plan-filter').value = 'all';
    loadSubscriptions();
}

// =============================================
// FUNCIONES DE UTILIDAD MEJORADAS
// =============================================

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('es-ES');
    } catch (error) {
        return 'Fecha inválida';
    }
}

function showAlert(message, type = 'info') {
    // Eliminar alertas existentes
    const existingAlerts = document.querySelectorAll('.custom-alert');
    existingAlerts.forEach(alert => alert.remove());
    
    const alertDiv = document.createElement('div');
    alertDiv.className = `custom-alert alert-${type}`;
    alertDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 9999;
        min-width: 300px;
        padding: 15px;
        border-radius: 5px;
        color: white;
        font-weight: bold;
        box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    `;
    
    // Colores según el tipo
    const colors = {
        success: '#28a745',
        error: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8'
    };
    
    alertDiv.style.backgroundColor = colors[type] || colors.info;
    
    alertDiv.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
            <span>${message}</span>
            <button onclick="this.parentElement.parentElement.remove()" 
                    style="background: none; border: none; color: white; font-size: 18px; cursor: pointer;">
                &times;
            </button>
        </div>
    `;
    
    document.body.appendChild(alertDiv);
    
    // Auto-remover después de 5 segundos
    setTimeout(() => {
        if (alertDiv.parentNode) {
            alertDiv.remove();
        }
    }, 5000);
}

// FUNCIÓN ÚNICA CORREGIDA para setLoadingState
function setLoadingState(elementId, isLoading) {
    // Si el elemento no existe, no hacer nada
    if (typeof elementId === 'string') {
        const element = document.getElementById(elementId);
        if (!element) {
            return; // Silenciosamente retornar si el elemento no existe
        }
    }
    
    let element;
    
    if (typeof elementId === 'string') {
        element = document.getElementById(elementId);
    } else if (typeof elementId === 'object') {
        element = elementId;
    }
    
    if (!element) {
        console.warn(`⚠️ Elemento no encontrado: ${elementId}`);
        return;
    }
    
    if (isLoading) {
        element.classList.add('loading');
        element.disabled = true;
        
        // Guardar texto original si es un botón
        if (element.tagName === 'BUTTON') {
            element.setAttribute('data-original-text', element.innerHTML);
            element.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Procesando...';
        }
    } else {
        element.classList.remove('loading');
        element.disabled = false;
        
        // Restaurar texto original si es un botón
        if (element.tagName === 'BUTTON' && element.hasAttribute('data-original-text')) {
            element.innerHTML = element.getAttribute('data-original-text');
        }
    }
}

function validateClientForm(formData) {
    const errors = [];
    
    if (!formData.business_name?.trim()) {
        errors.push('Nombre de empresa es requerido');
    }
    
    if (!formData.owner_names?.trim()) {
        errors.push('Nombre del propietario es requerido');
    }
    
    if (!formData.owner_email?.trim()) {
        errors.push('Email es requerido');
    } else if (!isValidEmail(formData.owner_email)) {
        errors.push('Email no es válido');
    }
    
    if (formData.owner_phone && !isValidPhone(formData.owner_phone)) {
        errors.push('Teléfono no es válido');
    }
    
    if (!formData.subscription_plan) {
        errors.push('Plan de suscripción es requerido');
    }
    
    if (!formData.subscription_status) {
        errors.push('Estado de suscripción es requerido');
    }
    
    // Validar límite de usuarios
    if (!formData.max_users || formData.max_users < 1) {
        errors.push('Límite de usuarios debe ser mayor a 0');
    }
    
    return errors;
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function isValidPhone(phone) {
    const phoneRegex = /^[+]?[\d\s\-()]{10,}$/;
    return phoneRegex.test(phone);
}

function debounce(func, wait) {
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

function showClientDetailsModal(client) {
    const modalContent = `
        <h3>${client.business_name}</h3>
        <p><strong>Propietario:</strong> ${client.owner_names}</p>
        <p><strong>Email:</strong> ${client.owner_email}</p>
        <p><strong>Teléfono:</strong> ${client.owner_phone || 'N/A'}</p>
        <p><strong>Plan:</strong> ${client.subscription_plan}</p>
        <p><strong>Estado:</strong> ${client.subscription_status}</p>
        <p><strong>Usuarios activos:</strong> ${client.active_users_count || 0}/${client.max_users || 0}</p>
        <p><strong>Fecha de creación:</strong> ${formatDate(client.created_at)}</p>
    `;
    
    showCustomModal('Detalles del Cliente', modalContent);
}

function showUserDetailsModal(user) {
    const modalContent = `
        <h3>${user.full_name}</h3>
        <p><strong>Email:</strong> ${user.email}</p>
        <p><strong>Rol:</strong> ${user.role}</p>
        <p><strong>Cliente:</strong> ${user.client_name || 'N/A'}</p>
        <p><strong>Estado:</strong> ${user.is_blocked ? 'Bloqueado' : (user.is_active ? 'Activo' : 'Inactivo')}</p>
        <p><strong>Último acceso:</strong> ${user.last_login ? formatDate(user.last_login) : 'Nunca'}</p>
        <p><strong>Fecha de creación:</strong> ${formatDate(user.created_at)}</p>
    `;
    
    showCustomModal('Detalles del Usuario', modalContent);
}

function showCustomModal(title, content) {
    const modalId = 'custom-modal';
    let modal = document.getElementById(modalId);
    
    if (!modal) {
        modal = document.createElement('div');
        modal.id = modalId;
        modal.className = 'modal-overlay';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 10000;
        `;
        modal.innerHTML = `
            <div class="modal" style="background: white; padding: 20px; border-radius: 8px; max-width: 500px; width: 90%; max-height: 80vh; overflow-y: auto;">
                <div class="modal-header" style="display: flex; justify-content: between; align-items: center; margin-bottom: 15px; border-bottom: 1px solid #eee; padding-bottom: 10px;">
                    <h3 style="margin: 0;">${title}</h3>
                    <button class="modal-close" onclick="closeCustomModal()" style="background: none; border: none; font-size: 24px; cursor: pointer;">&times;</button>
                </div>
                <div class="modal-body">
                    ${content}
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    } else {
        modal.querySelector('h3').textContent = title;
        modal.querySelector('.modal-body').innerHTML = content;
        modal.style.display = 'flex';
    }
    
    modal.onclick = function(event) {
        if (event.target === modal) {
            closeCustomModal();
        }
    };
}

function closeCustomModal() {
    const modal = document.getElementById('custom-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function handleNotifications() {
    const notificationBell = document.querySelector('.notification-bell');
    if (notificationBell) {
        notificationBell.addEventListener('click', function() {
            showCustomModal(
                'Notificaciones',
                `
                <div class="notification-list">
                    <div class="notification-item">
                        <div class="notification-icon warning">
                            <i class="fas fa-exclamation-triangle"></i>
                        </div>
                        <div class="notification-content">
                            <div class="notification-title">3 usuarios bloqueados</div>
                            <div class="notification-time">Hace 2 horas</div>
                        </div>
                    </div>
                    <div class="notification-item">
                        <div class="notification-icon primary">
                            <i class="fas fa-credit-card"></i>
                        </div>
                        <div class="notification-content">
                            <div class="notification-title">5 suscripciones por vencer</div>
                            <div class="notification-time">Esta semana</div>
                        </div>
                    </div>
                    <div class="notification-item">
                        <div class="notification-icon success">
                            <i class="fas fa-check-circle"></i>
                        </div>
                        <div class="notification-content">
                            <div class="notification-title">Sistema funcionando correctamente</div>
                            <div class="notification-time">Hoy</div>
                        </div>
                    </div>
                </div>
                <div class="modal-footer" style="margin-top: 20px; border-top: 1px solid #eee; padding-top: 15px; text-align: right;">
                    <button type="button" class="btn btn-secondary" onclick="closeCustomModal()" style="padding: 8px 16px; margin-right: 10px; background: #6c757d; color: white; border: none; border-radius: 4px; cursor: pointer;">Cerrar</button>
                    <button type="button" class="btn btn-primary" onclick="markAllAsRead()" style="padding: 8px 16px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">Marcar todo como leído</button>
                </div>
                `
            );
        });
    }
}

function markAllAsRead() {
    const badge = document.querySelector('.notification-badge');
    if (badge) {
        badge.style.display = 'none';
    }
    showAlert('Todas las notificaciones marcadas como leídas', 'success');
    closeCustomModal();
}

function getStatusClass(status) {
    switch (status) {
        case 'active': return 'bg-success';
        case 'suspended': return 'bg-warning';
        case 'expired': return 'bg-danger';
        default: return 'bg-secondary';
    }
}

function getPlanClass(plan) {
    switch (plan) {
        case 'basic': return 'bg-primary';
        case 'premium': return 'bg-info';
        case 'enterprise': return 'bg-dark';
        default: return 'bg-secondary';
    }
}

function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return unsafe
        .toString()
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

async function exportData(type, format = 'csv') {
    try {
        let endpoint;
        switch(type) {
            case 'clients':
                endpoint = API_ENDPOINTS.CLIENTS;
                break;
            case 'users':
                endpoint = API_ENDPOINTS.USERS;
                break;
            case 'subscriptions':
                endpoint = API_ENDPOINTS.SUBSCRIPTIONS;
                break;
            default:
                throw new Error('Tipo de exportación no válido');
        }
        
        const response = await fetch(`${endpoint}/export?format=${format}`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const blob = await response.blob();
        
        // Crear enlace de descarga
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${type}_export.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        showAlert(`Datos exportados correctamente como ${format.toUpperCase()}`, 'success');
    } catch (error) {
        console.error('Error exportando datos:', error);
        showAlert('Error al exportar datos: ' + error.message, 'error');
    }
}

// =============================================
// GESTIÓN DE CONTRASEÑAS
// =============================================

function generateUserPassword() {
    const password = generateSecurePassword();
    document.getElementById('user-password').value = password;
    document.getElementById('user-password-confirm').value = password;
    showAlert('Contraseña generada automáticamente', 'info');
}

function generateClientPassword() {
    const password = generateSecurePassword();
    const passwordInput = document.getElementById('client-password');
    const confirmInput = document.getElementById('client-password-confirm');
    
    passwordInput.value = password;
    confirmInput.value = password;
    
    // Mostrar la contraseña temporalmente para que el usuario la vea
    passwordInput.type = 'text';
    confirmInput.type = 'text';
    
    showAlert('Contraseña generada automáticamente. Copie esta contraseña para enviarla al cliente.', 'info');
    
    // Volver a ocultar después de 5 segundos
    setTimeout(() => {
        if (passwordInput.type === 'text') {
            passwordInput.type = 'password';
            confirmInput.type = 'password';
            
            // Actualizar iconos de los toggles
            document.querySelectorAll('.password-input-container').forEach(container => {
                const toggle = container.querySelector('.password-toggle');
                if (toggle) {
                    toggle.innerHTML = '<i class="fas fa-eye"></i>';
                    toggle.title = 'Mostrar contraseña';
                }
            });
        }
    }, 5000);
}

function generateSecurePassword(length = 12) {
    const lowercase = "abcdefghijklmnopqrstuvwxyz";
    const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const numbers = "0123456789";
    const symbols = "!@#$%^&*";
    
    // Asegurar al menos un carácter de cada tipo
    let password = "";
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += symbols[Math.floor(Math.random() * symbols.length)];
    
    // Completar el resto
    const allChars = lowercase + uppercase + numbers + symbols;
    for (let i = password.length; i < length; i++) {
        password += allChars[Math.floor(Math.random() * allChars.length)];
    }
    
    // Mezclar los caracteres
    return password.split('').sort(() => 0.5 - Math.random()).join('');
}

function validatePassword(password, confirmPassword) {
    if (password !== confirmPassword) {
        return "Las contraseñas no coinciden";
    }
    if (password.length < 8) {
        return "La contraseña debe tener al menos 8 caracteres";
    }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
        return "La contraseña debe contener mayúsculas, minúsculas y números";
    }
    return null;
}

// Función para toggle de mostrar/ocultar contraseña
function setupPasswordToggles() {
    document.querySelectorAll('.password-input-container').forEach(container => {
        const input = container.querySelector('input[type="password"], input[type="text"]');
        const toggle = container.querySelector('.password-toggle');
        
        if (toggle && input) {
            // Remover event listeners previos para evitar duplicados
            toggle.replaceWith(toggle.cloneNode(true));
            const newToggle = container.querySelector('.password-toggle');
            
            newToggle.addEventListener('click', function() {
                if (input.type === 'password') {
                    input.type = 'text';
                    newToggle.innerHTML = '<i class="fas fa-eye-slash"></i>';
                    newToggle.title = 'Ocultar contraseña';
                } else {
                    input.type = 'password';
                    newToggle.innerHTML = '<i class="fas fa-eye"></i>';
                    newToggle.title = 'Mostrar contraseña';
                }
            });
            
            // Establecer tooltip inicial
            newToggle.title = 'Mostrar contraseña';
        }
    });
}

// FUNCIONES DE FILTRADO
function filterModulesByAssignment() {
    const filterValue = document.getElementById('module-assignment-filter').value;
    const moduleItems = document.querySelectorAll('.client-module-item');
    
    moduleItems.forEach(item => {
        const isAssigned = item.classList.contains('assigned');
        
        switch(filterValue) {
            case 'assigned':
                item.style.display = isAssigned ? 'flex' : 'none';
                break;
            case 'not-assigned':
                item.style.display = !isAssigned ? 'flex' : 'none';
                break;
            default:
                item.style.display = 'flex';
        }
    });
}

function filterModulesByStatus() {
    const filterValue = document.getElementById('module-status-filter').value;
    const moduleItems = document.querySelectorAll('.client-module-item');
    
    moduleItems.forEach(item => {
        const isActive = item.classList.contains('active');
        
        switch(filterValue) {
            case 'active':
                item.style.display = isActive ? 'flex' : 'none';
                break;
            case 'inactive':
                item.style.display = !isActive ? 'flex' : 'none';
                break;
            default:
                item.style.display = 'flex';
        }
    });
}

// Función para limpiar todos los filtros
function clearModuleFilters() {
    document.getElementById('module-assignment-filter').value = 'all';
    document.getElementById('module-status-filter').value = 'all';
    
    const moduleItems = document.querySelectorAll('.client-module-item');
    moduleItems.forEach(item => {
        item.style.display = 'flex';
    });
}

// FUNCIÓN PARA DESACTIVAR TODOS LOS MÓDULOS
async function deactivateAllModules() {
    const clientSelect = document.getElementById('client-select');
    if (!clientSelect || !clientSelect.value) {
        showAlert('Seleccione un cliente primero', 'error');
        return;
    }
    
    const clientId = clientSelect.value;
    const clientName = clientSelect.selectedOptions[0].text;
    
    if (!confirm(`¿Está seguro de que desea DESACTIVAR TODOS los módulos asignados para el cliente "${clientName}"?`)) {
        return;
    }
    
    try {
        // Obtener todos los módulos asignados y activos
        const assignedActiveModules = document.querySelectorAll('.client-module-item.assigned.active');
        
        if (assignedActiveModules.length === 0) {
            showAlert('No hay módulos activos para desactivar', 'info');
            return;
        }
        
        let successCount = 0;
        let errorCount = 0;
        
        // Desactivar cada módulo
        for (const moduleElement of assignedActiveModules) {
            const moduleId = moduleElement.dataset.moduleId;
            const moduleName = moduleElement.querySelector('.module-name').textContent;
            
            try {
                const url = `/api/superadmin/clients/${clientId}/modules/${moduleId}/status`;
                const response = await fetch(url, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ is_active: false })
                });

                if (response.ok) {
                    const result = await response.json();
                    if (result.success) {
                        successCount++;
                        // Actualizar UI inmediatamente
                        updateModuleStatusUI(moduleId, false);
                    } else {
                        errorCount++;
                    }
                } else if (response.status === 404) {
                    // Usar localStorage si el endpoint no existe
                    await saveModuleStatusLocal(clientId, moduleId, false);
                    successCount++;
                    updateModuleStatusUI(moduleId, false);
                } else {
                    errorCount++;
                }
            } catch (error) {
                console.error(`Error desactivando módulo ${moduleName}:`, error);
                errorCount++;
            }
        }
        
        if (errorCount === 0) {
            showAlert(`✅ Todos los módulos (${successCount}) han sido desactivados correctamente`, 'success');
        } else {
            showAlert(`✅ ${successCount} módulos desactivados, ❌ ${errorCount} errores`, 'warning');
        }
        
        // Actualizar resumen
        setTimeout(() => loadClientModules(), 1000);
        
    } catch (error) {
        console.error('Error desactivando módulos:', error);
        showAlert('Error al desactivar módulos: ' + error.message, 'error');
    }
}

// =============================================
// FUNCIÓN DE LOGOUT CORREGIDA PARA SUPERADMIN
// =============================================

function logout() {
    if (confirm('¿Está seguro de que desea cerrar sesión?')) {
        console.log('🚪 [SuperAdmin] Iniciando proceso de logout...');
        
        // Mostrar indicador de carga
        setLoadingStateSuperAdmin(true);
        
        // Intentar diferentes métodos de logout
        const logoutPromises = [
            fetch('/auth/logout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCSRFTokenSuperAdmin()
                },
                credentials: 'include'
            }),
            fetch('/auth/logout', {
                method: 'GET',
                credentials: 'include'
            }),
            fetch('/logout', {
                method: 'POST',
                credentials: 'include'
            })
        ];
        
        // Ejecutar el primer método que funcione
        Promise.any(logoutPromises.map(p => p.catch(e => e)))
            .then(response => {
                console.log('📨 [SuperAdmin] Respuesta del servidor:', response.status);
                
                if (response.ok || response.status === 302 || response.status === 200) {
                    console.log('✅ [SuperAdmin] Logout exitoso');
                    showNotificationSuperAdmin('✅ Sesión cerrada correctamente', 'success');
                } else {
                    console.warn('⚠️ [SuperAdmin] Respuesta inesperada:', response.status);
                    showNotificationSuperAdmin('ℹ️ Cerrando sesión localmente...', 'info');
                }
            })
            .catch(error => {
                console.error('❌ [SuperAdmin] Error en logout:', error);
                showNotificationSuperAdmin('⚠️ Cerrando sesión localmente...', 'warning');
            })
            .finally(() => {
                performFinalCleanupSuperAdmin();
            });
    }
}

// =============================================
// FUNCIONES AUXILIARES PARA SUPERADMIN
// =============================================

function performFinalCleanupSuperAdmin() {
    console.log('🧹 [SuperAdmin] Realizando limpieza final...');
    
    // Limpiar almacenamiento
    clearClientStorageSuperAdmin();
    
    // Limpiar cookies
    clearSessionCookiesSuperAdmin();
    
    // Redireccionar
    setTimeout(() => {
        console.log('🔀 [SuperAdmin] Redirigiendo al login...');
        redirectToLoginSuperAdmin();
    }, 1000);
    
    // Ocultar loading
    setTimeout(() => {
        setLoadingStateSuperAdmin(false);
    }, 500);
}

function clearClientStorageSuperAdmin() {
    console.log('🗑️ [SuperAdmin] Limpiando almacenamiento...');
    
    try {
        localStorage.clear();
        sessionStorage.clear();
        
        Object.keys(localStorage).forEach(key => {
            if (key.startsWith('cache_') || key.startsWith('superadmin_')) {
                localStorage.removeItem(key);
            }
        });
    } catch (error) {
        console.error('❌ Error limpiando almacenamiento:', error);
    }
}

function clearSessionCookiesSuperAdmin() {
    console.log('🍪 [SuperAdmin] Limpiando cookies...');
    
    try {
        const cookies = document.cookie.split(';');
        const domain = window.location.hostname;
        
        cookies.forEach(cookie => {
            const cookieName = cookie.split('=')[0].trim();
            const sessionCookies = [
                'sessionid', 'csrftoken', 'auth_token', 'access_token', 
                'refresh_token', 'superadmin_session'
            ];
            
            if (sessionCookies.includes(cookieName)) {
                document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;`;
                document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${domain};`;
            }
        });
    } catch (error) {
        console.error('❌ Error limpiando cookies:', error);
    }
}

function redirectToLoginSuperAdmin() {
    window.location.replace('/auth/login');
}

function getCSRFTokenSuperAdmin() {
    try {
        const metaTag = document.querySelector('meta[name="csrf-token"]');
        return metaTag ? metaTag.getAttribute('content') : '';
    } catch (error) {
        return '';
    }
}

function setLoadingStateSuperAdmin(isLoading) {
    let loadingOverlay = document.getElementById('loading-overlay');
    
    if (!loadingOverlay) {
        loadingOverlay = document.createElement('div');
        loadingOverlay.id = 'loading-overlay';
        loadingOverlay.style.position = 'fixed';
        loadingOverlay.style.top = '0';
        loadingOverlay.style.left = '0';
        loadingOverlay.style.width = '100%';
        loadingOverlay.style.height = '100%';
        loadingOverlay.style.background = 'rgba(0,0,0,0.7)';
        loadingOverlay.style.color = 'white';
        loadingOverlay.style.display = 'flex';
        loadingOverlay.style.flexDirection = 'column';
        loadingOverlay.style.justifyContent = 'center';
        loadingOverlay.style.alignItems = 'center';
        loadingOverlay.style.zIndex = '9999';
        loadingOverlay.innerHTML = `
            <div style="text-align: center;">
                <div style="border: 5px solid #f3f3f3; border-top: 5px solid #3498db; border-radius: 50%; width: 60px; height: 60px; animation: spin 1s linear infinite;"></div>
                <div style="margin-top: 20px; font-size: 18px; font-weight: bold;">Cerrando sesión...</div>
            </div>
        `;
        document.body.appendChild(loadingOverlay);
    }
    
    loadingOverlay.style.display = isLoading ? 'flex' : 'none';
}

// Agrega esto AL INICIO del archivo, después de las constantes
function showNotification(message, type = 'info') {
    console.log(`🔔 Mostrando notificación [${type}]: ${message}`);
    
    // Crear elemento de notificación
    const notification = document.createElement('div');
    notification.className = 'custom-notification';
    
    // Estilos
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 5px;
        color: white;
        font-weight: bold;
        z-index: 9999;
        min-width: 300px;
        max-width: 500px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        animation: slideIn 0.3s ease-out;
        display: flex;
        justify-content: space-between;
        align-items: center;
    `;
    
    // Colores según tipo
    const colors = {
        success: '#28a745',
        error: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8'
    };
    
    notification.style.backgroundColor = colors[type] || colors.info;
    notification.innerHTML = `
        <div style="flex: 1; margin-right: 15px;">
            ${message}
        </div>
        <button onclick="this.parentElement.remove()" 
                style="background: none; border: none; color: white; font-size: 20px; cursor: pointer; padding: 0; line-height: 1;">
            &times;
        </button>
    `;
    
    // Agregar al documento
    document.body.appendChild(notification);
    
    // Auto-remover después de 5 segundos
    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideOut 0.3s ease-in';
            setTimeout(() => notification.remove(), 300);
        }
    }, 5000);
}

// Agregar estilos CSS para animaciones
const notificationStyles = document.createElement('style');
notificationStyles.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(notificationStyles);
// Función para verificar y manejar elementos opcionales
function safeElementOperation(elementId, operation) {
    const element = document.getElementById(elementId);
    if (element) {
        operation(element);
    }
}
// Cerrar modales al hacer clic fuera
window.onclick = function(event) {
    const clientModal = document.getElementById('clientModal');
    const userModal = document.getElementById('userModal');
    const customModal = document.getElementById('custom-modal');
    
    if (event.target === clientModal) {
        closeClientModal();
    }
    if (event.target === userModal) {
        closeUserModal();
    }
    if (event.target === customModal) {
        closeCustomModal();
    }
}

// =============================================
// VERIFICACIÓN FINAL DE FUNCIONES
// =============================================

// Verificar que todas las funciones estén disponibles
console.log('🔍 Verificando funciones disponibles:');
console.log('saveUser:', typeof saveUser);
console.log('saveClient:', typeof saveClient);
console.log('openUserModal:', typeof openUserModal);
console.log('openClientModal:', typeof openClientModal);
console.log('closeUserModal:', typeof closeUserModal);
console.log('closeClientModal:', typeof closeClientModal);
console.log('renderClientModules:', typeof renderClientModules); // ✅ Ahora existe

console.log("✅ JavaScript del SuperAdmin cargado y configurado correctamente");

// =============================================
// CSS ADICIONAL PARA ESTILOS
// =============================================

// Agregar estos estilos dinámicamente
const additionalStyles = `
.loading {
    opacity: 0.6;
    pointer-events: none;
}

.status-badge {
    padding: 4px 8px;
    border-radius: 12px;
    font-size: 12px;
    font-weight: bold;
}

.status-active {
    background: #d4edda;
    color: #155724;
}

.status-inactive {
    background: #f8d7da;
    color: #721c24;
}

.status-blocked {
    background: #fff3cd;
    color: #856404;
}

.badge {
    padding: 4px 8px;
    border-radius: 4px;
    color: white;
    font-size: 12px;
}

.badge-plan-basic { background: #007bff; }
.badge-plan-premium { background: #6f42c1; }
.badge-plan-enterprise { background: #fd7e14; }

.badge-role-admin { background: #dc3545; }
.badge-role-user { background: #28a745; }
.badge-role-client { background: #17a2b8; }

.action-buttons {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
}

.action-buttons .btn {
    padding: 4px 8px;
    font-size: 12px;
}

.subscription-stats {
    display: flex;
    justify-content: space-between;
    margin-bottom: 20px;
}

.subscription-stat {
    text-align: center;
    padding: 15px;
    background: #f8f9fa;
    border-radius: 8px;
    flex: 1;
    margin: 0 5px;
}

.stat-value {
    font-size: 24px;
    font-weight: bold;
    color: #007bff;
}

.stat-label {
    font-size: 14px;
    color: #6c757d;
    margin-top: 5px;
}

.module-card {
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 15px;
    margin-bottom: 15px;
    background: white;
}

.module-header {
    display: flex;
    align-items: center;
    margin-bottom: 10px;
}

.module-icon {
    font-size: 24px;
    margin-right: 15px;
    color: #007bff;
}

.module-info h4 {
    margin: 0 0 5px 0;
}

.module-description {
    color: #6c757d;
    font-size: 14px;
    margin: 0;
}

.module-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.module-tier {
    padding: 3px 8px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: bold;
}

.tier-basic { background: #e3f2fd; color: #1976d2; }
.tier-premium { background: #f3e5f5; color: #7b1fa2; }
.tier-enterprise { background: #fff3e0; color: #f57c00; }

.client-module-item {
    display: flex;
    align-items: center;
    padding: 10px;
    border: 1px solid #e0e0e0;
    border-radius: 4px;
    margin-bottom: 10px;
    background: white;
}

.module-checkbox {
    margin-right: 15px;
}

.module-details {
    flex: 1;
}

.module-name {
    font-weight: bold;
    margin-bottom: 5px;
    display: block;
}

.module-meta {
    display: flex;
    gap: 10px;
}

.core-badge {
    background: #ff9800;
    color: white;
    padding: 2px 6px;
    border-radius: 3px;
    font-size: 10px;
}

.switch {
    position: relative;
    display: inline-block;
    width: 50px;
    height: 24px;
}

.switch input {
    opacity: 0;
    width: 0;
    height: 0;
}

.slider {
    position: absolute;
    cursor: pointer;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: #ccc;
    transition: .4s;
    border-radius: 24px;
}

.slider:before {
    position: absolute;
    content: "";
    height: 16px;
    width: 16px;
    left: 4px;
    bottom: 4px;
    background-color: white;
    transition: .4s;
    border-radius: 50%;
}

input:checked + .slider {
    background-color: #28a745;
}

input:checked + .slider:before {
    transform: translateX(26px);
}

input:disabled + .slider {
    background-color: #e9ecef;
    cursor: not-allowed;
}
`;

const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;

document.head.appendChild(styleSheet);









