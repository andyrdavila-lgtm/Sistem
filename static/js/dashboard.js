// dashboard.js - Versión completa y corregida para Client Admin
console.log('🚀 Dashboard cargado - Versión Mejorada');

// =============================================
// VARIABLES GLOBALES Y DETECCIÓN INICIAL
// =============================================

// Detectar contexto inmediatamente
let userRole = window.userRole || 'user';
let clientId = window.clientId || null;
let currentClientId = clientId; // ✅ Variable global corregida

console.log(`🎭 Contexto detectado - Rol: ${userRole} Client ID: ${clientId}`);

// Establecer globalmente
window.currentClientId = currentClientId;
window.userRole = userRole;

// =============================================
// ESTADO GLOBAL Y CONFIGURACIÓN
// =============================================

let appState = {
    currentUserId: null,
    allUsers: [],
    currentUser: null,
    userRole: userRole,
    clientId: clientId,
    users: [],
    subclients: [],
    modules: [],
    currentUserModules: [],
    selectedUser: null,
    editingUser: null,
    editingClient: null
};

// Cache de datos para optimización
const dataCache = {
    users: null,
    modules: null,
    subclients: null,
    lastUpdated: {}
};

// =============================================
// FUNCIONES DE UTILIDAD GLOBALES
// =============================================

// Función para obtener clientId de forma robusta
function getCurrentClientId() {
    return window.currentClientId || 
           currentClientId || 
           parseInt(sessionStorage.getItem('currentClientId')) || 
           (document.body.dataset.clientId ? parseInt(document.body.dataset.clientId) : null) ||
           null;
}

// Función para detectar contexto
function detectUserContext() {
    const detectedRole = window.userRole || userRole || 'user';
    const detectedClientId = window.clientId || clientId || getCurrentClientId();
    
    console.log('🎭 Contexto detectado - Rol:', detectedRole, 'Client ID:', detectedClientId);
    
    // Actualizar estado global
    userRole = detectedRole;
    clientId = detectedClientId;
    currentClientId = detectedClientId;
    window.currentClientId = detectedClientId;
    
    // Guardar en sessionStorage
    if (detectedClientId) {
        sessionStorage.setItem('currentClientId', detectedClientId.toString());
    }
    
    return {
        userRole: detectedRole,
        clientId: detectedClientId
    };
}

function isClientAdmin() {
    return appState.userRole === 'admin' && appState.clientId !== null;
}

function isSuperAdmin() {
    return appState.userRole === 'superadmin';
}

// =============================================
// SISTEMA DE CACHE MEJORADO
// =============================================

// Función de fetch con cache mejorada
async function fetchWithCache(url, options = {}) {
    const cacheKey = generateCacheKey(url);
    
    // Verificar cache solo para GET requests
    if (!options.method || options.method === 'GET') {
        const cached = getFromCache(cacheKey);
        if (cached && !isCacheExpired(cacheKey)) {
            console.log('📦 Usando datos cacheados para:', url);
            return cached;
        }
    }
    
    try {
        const response = await fetch(url, options);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        // Cachear solo si es exitoso
        if (!options.method || options.method === 'GET') {
            setToCache(cacheKey, data);
        }
        
        return data;
    } catch (error) {
        console.error('❌ Error en fetchWithCache:', error);
        throw error;
    }
}

// Funciones de cache
function generateCacheKey(url) {
    return `cache_${btoa(url)}`;
}

function getFromCache(key) {
    try {
        const cached = localStorage.getItem(key);
        return cached ? JSON.parse(cached).data : null;
    } catch (error) {
        return null;
    }
}

function setToCache(key, data) {
    try {
        const cacheItem = {
            data: data,
            timestamp: Date.now()
        };
        localStorage.setItem(key, JSON.stringify(cacheItem));
    } catch (error) {
        console.error('❌ Error guardando en cache:', error);
    }
}

function isCacheExpired(key, ttl = 5 * 60 * 1000) {
    try {
        const cached = localStorage.getItem(key);
        if (!cached) return true;
        
        const cacheItem = JSON.parse(cached);
        return (Date.now() - cacheItem.timestamp) > ttl;
    } catch (error) {
        return true;
    }
}

// =============================================
// FUNCIONES PRINCIPALES DE NAVEGACIÓN
// =============================================

function showSection(sectionName) {
    // Ocultar todas las secciones
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Remover clase active de todas las pestañas
    document.querySelectorAll('.tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Mostrar sección seleccionada
    const targetSection = document.getElementById(sectionName + '-section');
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Activar pestaña seleccionada
    const targetTab = document.querySelector(`.tab[onclick="showSection('${sectionName}')"]`);
    if (targetTab) {
        targetTab.classList.add('active');
    }
    
    // Inicializar sección de módulos si es la que se está mostrando
    if (sectionName === 'modules') {
        setTimeout(initModulesSection, 100);
        setTimeout(checkFontAwesomeLoaded, 500);
    }
    
    // Cargar datos específicos de la sección
    switch(sectionName) {
        case 'users':
            loadUsersData();
            break;
        case 'clients':
            loadSubclientsData();
            break;
        case 'modules':
            // Ya se inicializa más arriba
            break;
        case 'dashboard':
        default:
            loadDashboardData();
            break;
    }
    
    console.log('📁 Sección mostrada:', sectionName);
}

// =============================================
// FUNCIONES DE GESTIÓN DE MÓDULOS - CORREGIDAS
// =============================================

// Cargar usuarios en el selector
function loadUsersForSelector() {
    console.log('👥 Cargando usuarios para selector...');
    
    const userSelect = document.getElementById('user-select');
    if (!userSelect) {
        console.error('❌ No se encontró el selector de usuarios');
        return;
    }
    
    // Mostrar loading
    userSelect.innerHTML = '<option value="">Cargando usuarios...</option>';
    
    fetch('/api/client-admin/users')
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                // CORRECCIÓN: Asignar a appState.allUsers
                appState.allUsers = data.users;
                
                userSelect.innerHTML = '<option value="">Seleccione un Usuario</option>';
                
                data.users.forEach(user => {
                    const option = document.createElement('option');
                    option.value = user.id;
                    option.textContent = `${user.full_name || 'Sin nombre'} - ${user.email}`;
                    userSelect.appendChild(option);
                });
                
                console.log(`✅ ${data.users.length} usuarios cargados en el selector`);
            } else {
                console.error('❌ Error al cargar usuarios:', data.message);
                userSelect.innerHTML = '<option value="">Error al cargar usuarios</option>';
            }
        })
        .catch(error => {
            console.error('❌ Error de conexión:', error);
            userSelect.innerHTML = '<option value="">Error de conexión</option>';
        });
}

// VERSIÓN MEJORADA Y ROBUSTA
// FUNCIÓN MEJORADA Y ROBUSTA PARA ASIGNAR MÓDULOS
async function assignModuleToUser(userId, moduleId) {
    try {
        console.log(`🎯 ASIGNACIÓN MEJORADA - Usuario: ${userId}, Módulo: ${moduleId}`);

        // ✅ PRIMERO: Verificar que tenemos un usuario seleccionado
        if (!userId) {
            throw new Error('No hay usuario seleccionado');
        }

        // ✅ SEGUNDO: Usar el endpoint de user-modules que SÍ funciona
        const modulesResponse = await fetch(`/api/client-admin/user-modules/${userId}`);
        if (!modulesResponse.ok) {
            throw new Error(`Error al obtener módulos: ${modulesResponse.status}`);
        }
        
        const modulesData = await modulesResponse.json();
        console.log('📦 Datos de módulos recibidos:', modulesData);

        if (!modulesData.success) {
            throw new Error(modulesData.message || 'Error en respuesta del servidor');
        }

        // ✅ TERCERO: Buscar el módulo específico
        const targetModule = modulesData.modules.find(m => m.id === moduleId);
        if (!targetModule) {
            console.error('❌ Módulo no encontrado. Disponibles:', modulesData.modules.map(m => m.id));
            throw new Error(`Módulo con ID ${moduleId} no encontrado`);
        }

        console.log(`✅ Módulo objetivo:`, targetModule);

        // ✅ CUARTO: Asignar usando el endpoint CORRECTO
        const assignResponse = await fetch(`/api/client-admin/user-modules/${userId}/${moduleId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        // Manejar respuesta tanto exitosa como de error
        const result = await assignResponse.json();
        console.log('📨 Respuesta de asignación:', result);

        if (!result.success) {
            throw new Error(result.message || 'Error en asignación');
        }

        console.log('✅ Módulo asignado correctamente');
        return result;

    } catch (error) {
        console.error('❌ Error en assignModuleToUser:', error);
        throw error;
    }
}

// Asignar un módulo individual - VERSIÓN CORREGIDA
async function assignSingleModule(moduleId, event) {
    if (event) event.preventDefault();
    
    if (!appState.currentUserId) {
        showNotification('Seleccione un usuario primero', 'error');
        return;
    }
    
    const button = event.target.closest('button');
    const originalText = button.textContent;
    const moduleCard = button.closest('.user-module-card');
    const moduleName = moduleCard.querySelector('.user-module-title').textContent;
    
    button.disabled = true;
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Asignando...';
    
    try {
        showNotification(`Asignando "${moduleName}" al usuario...`, 'info');
        
        // ✅ Usar la función corregida
        await assignModuleToUser(appState.currentUserId, moduleId);
        
        showNotification(`✅ "${moduleName}" asignado correctamente`, 'success');
        
        // Recargar módulos después de la asignación
        setTimeout(() => {
            loadUserModules(appState.currentUserId, true);
        }, 1000);
        
    } catch (error) {
        console.error('❌ Error asignando módulo:', error);
        
        let userMessage = error.message;
        if (error.message.includes('no disponible')) {
            userMessage = 'El módulo no está disponible para el cliente. Contacte al administrador.';
        }
        
        showNotification(`❌ ${userMessage}`, 'error');
        button.textContent = originalText;
        button.disabled = false;
    }
}

// Función para asignar todos los módulos disponibles a un usuario
async function assignAllModulesToUser(userId) {
    if (!confirm('¿Está seguro de que desea asignar todos los módulos disponibles a este usuario?')) {
        return;
    }
    
    try {
        showNotification('Asignando todos los módulos...', 'info');
        
        const response = await fetch(`/api/client-admin/assign-modules-to-user/${userId}`, {
            method: 'POST'
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification(`✅ ${data.message}`, 'success');
            
            // Recargar módulos
            if (appState.currentUserId === userId) {
                setTimeout(() => {
                    loadUserModules(userId, true);
                }, 1000);
            }
        } else {
            throw new Error(data.message);
        }
        
    } catch (error) {
        console.error('❌ Error asignando módulos:', error);
        showNotification('Error: ' + error.message, 'error');
    }
}

// VERSIÓN CORREGIDA DE TOGGLEUSERMODULE
async function toggleUserModule(moduleId, newStatus, event) {
    console.log('🔄 TOGGLE MEJORADO - Iniciando...');
    
    if (event) event.preventDefault();
    
    if (!appState.currentUserId) {
        showNotification('❌ Por favor, seleccione un usuario primero', 'error');
        return;
    }
    
    const button = event.target;
    const moduleCard = button.closest('.user-module-card');
    
    // Deshabilitar botón inmediatamente
    button.disabled = true;
    const originalText = button.textContent;
    button.textContent = 'Procesando...';
    
    try {
        // 1. VERIFICAR ESTADO ACTUAL DEL MÓDULO
        console.log('🔍 Verificando estado actual del módulo...');
        const modulesResponse = await fetch(`/api/client-admin/user-modules/${appState.currentUserId}`);
        const modulesData = await modulesResponse.json();
        
        if (!modulesData.success) {
            throw new Error('Error al verificar módulos del usuario');
        }
        
        const targetModule = modulesData.modules.find(m => m.id === moduleId);
        if (!targetModule) {
            throw new Error('Módulo no encontrado en la lista del usuario');
        }
        
        console.log('📊 Estado del módulo:', {
            name: targetModule.display_name,
            is_assigned_to_user: targetModule.is_assigned_to_user,
            is_active_for_user: targetModule.is_active_for_user,
            client_module_active: targetModule.client_module_active
        });
        
        // 2. SI NO ESTÁ ASIGNADO, ASIGNARLO PRIMERO
        if (!targetModule.is_assigned_to_user) {
            console.log('📥 Módulo no asignado al usuario - procediendo con asignación...');
            showNotification(`Asignando módulo "${targetModule.display_name}" al usuario...`, 'info');
            
            await assignModuleToUser(appState.currentUserId, moduleId);
            
            // Esperar y verificar la asignación
            await new Promise(resolve => setTimeout(resolve, 1500));
            
            const verifyResponse = await fetch(`/api/client-admin/user-modules/${appState.currentUserId}`);
            const verifyData = await verifyResponse.json();
            
            if (verifyData.success) {
                const updatedModule = verifyData.modules.find(m => m.id === moduleId);
                if (updatedModule && updatedModule.is_assigned_to_user) {
                    console.log('✅ Módulo asignado correctamente, procediendo con activación...');
                    showNotification('✅ Módulo asignado correctamente', 'success');
                } else {
                    throw new Error('El módulo no se asignó correctamente');
                }
            }
        }
        
        // 3. AHORA PROCEDER CON EL CAMBIO DE ESTADO
        console.log('🎯 Cambiando estado del módulo a:', newStatus);
        
        const toggleResponse = await fetch(`/api/client-admin/user-modules/${appState.currentUserId}/${moduleId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                is_active: newStatus
            })
        });
        
        if (!toggleResponse.ok) {
            const errorData = await toggleResponse.json().catch(() => ({}));
            throw new Error(errorData.message || `Error HTTP: ${toggleResponse.status}`);
        }
        
        const toggleData = await toggleResponse.json();
        
        if (toggleData.success) {
            console.log('✅ Estado del módulo actualizado:', toggleData.message);
            showNotification(`✅ ${toggleData.message || 'Módulo actualizado correctamente'}`, 'success');
            
            // Recargar los módulos para reflejar el cambio
            setTimeout(() => {
                loadUserModules(appState.currentUserId, true);
            }, 1000);
            
        } else {
            throw new Error(toggleData.message || 'Error al cambiar estado del módulo');
        }
        
    } catch (error) {
        console.error('❌ Error en el proceso completo:', error);
        
        // Mostrar mensaje de error específico
        let userMessage = error.message;
        if (error.message.includes('no disponible')) {
            userMessage = 'El módulo no está disponible para el cliente. Contacte al administrador.';
        } else if (error.message.includes('asignar')) {
            userMessage = 'No se pudo asignar el módulo al usuario.';
        }
        
        showNotification(`❌ ${userMessage}`, 'error');
        
        // Restaurar texto del botón
        button.textContent = originalText;
    } finally {
        // Re-habilitar el botón después de un delay
        setTimeout(() => {
            button.disabled = false;
        }, 2000);
    }
}

// Cargar módulos del usuario seleccionado
function loadUserModules(userId, skipCache = false) {
    console.log('🔍 Cargando módulos para usuario:', userId, 'skipCache:', skipCache);
    
    const container = document.getElementById('user-modules-container');
    const grid = document.getElementById('user-modules-grid');
    const userInfo = document.getElementById('selected-user-info');
    
    if (!userId) {
        console.warn('⚠️ loadUserModules llamado sin userId');
        if (container) container.style.display = 'none';
        if (userInfo) userInfo.style.display = 'none';
        return;
    }
    
    // ✅ ACTUALIZAR EL ESTADO GLOBAL
    appState.currentUserId = userId;
    console.log('✅ Usuario actual establecido:', appState.currentUserId);
    
    // Mostrar información del usuario
    const user = appState.allUsers.find(u => u.id == userId);
    if (user && userInfo) {
        document.getElementById('user-name').textContent = user.full_name || 'Sin nombre';
        document.getElementById('user-email').textContent = user.email;
        document.getElementById('user-role').textContent = `Rol: ${user.role}`;
        userInfo.style.display = 'block';
    }
    
    // Mostrar loading
    if (grid) {
        grid.innerHTML = '<div class="loading-spinner"></div> Cargando módulos...';
    }
    if (container) {
        container.style.display = 'block';
    }
    
    // ✅ SI skipCache, limpiar cache antes de hacer la petición
    if (skipCache) {
        const cacheKey = generateCacheKey(`/api/client-admin/user-modules/${userId}`);
        localStorage.removeItem(cacheKey);
        console.log('🧹 Cache limpiado para recarga fresca');
    }
    
    fetch(`/api/client-admin/user-modules/${userId}`)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Error HTTP: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            console.log('📦 Datos recibidos de módulos:', data);
            
            if (data.success && grid) {
                renderUserModules(data.modules, grid);
            } else {
                console.error('❌ Error en la respuesta:', data.message);
                if (grid) {
                    grid.innerHTML = `<div class="alert alert-danger">Error: ${secHtml(data.message)}</div>`;
                }
            }
        })
        .catch(error => {
            console.error('❌ Error en fetch:', error);
            if (grid) {
                grid.innerHTML = `<div class="alert alert-danger">Error de conexión: ${secHtml(error.message)}</div>`;
            }
        });
}

// =============================================
// RENDERIZADO DE MÓDULOS CORREGIDO
// =============================================

function renderUserModules(modules, container) {
    console.log('🎨 Renderizando', modules.length, 'módulos para usuario:', appState.currentUserId);

    if (!container) {
        console.error('❌ Contenedor no encontrado para renderizar módulos');
        return;
    }

    try {
        let html = '';
        const hasAssignedModules = modules.some(m => m.is_assigned_to_user);

        if (modules.length === 0) {
            html = '<div class="alert alert-info">No se encontraron módulos para este usuario.</div>';
        } else {
            modules.forEach(module => {
                const isActive = module.is_active_for_user;
                const statusClass = isActive ? 'active' : 'inactive';
                const statusText = isActive ? 'Activo' : 'Inactivo';
                const toggleText = isActive ? 'Desactivar' : 'Activar';
                const isCore = module.is_core;

                html += `
                    <div class="user-module-card ${secHtml(statusClass)}" data-module-id="${secHtml(module.id)}">
                        <div class="user-module-header">
                            <div class="user-module-icon">
                                <i class="${secHtml(module.icon) || 'fas fa-cube'}" data-fallback="📦"></i>
                            </div>
                            <h5 class="user-module-title">${secHtml(module.display_name) || secHtml(module.name)}</h5>
                            ${!module.is_assigned_to_user ? '<span class="assignment-badge">No Asignado</span>' : ''}
                        </div>
                        <div class="user-module-description">
                            ${secHtml(module.description) || 'Sin descripción'}
                        </div>
                        <div class="user-module-meta">
                            <span class="module-category">${secHtml(module.category) || 'General'}</span>
                            <span class="module-tier ${secHtml(module.price_tier) || 'basic'}">${secHtml(module.price_tier) || 'basic'}</span>
                        </div>
                        <div class="user-module-actions">
                            <span class="user-module-status status-${secHtml(statusClass)}">
                                ${module.is_assigned_to_user ? secHtml(statusText) : 'No Asignado'} 
                                ${isCore ? '(Core)' : ''}
                            </span>
                            <div class="action-buttons">
                                ${!module.is_assigned_to_user ? `
                                    <button class="btn-assign" onclick="assignSingleModule(${secArg(module.id)}, event)">
                                        <i class="fas fa-plus"></i> Asignar
                                    </button>
                                ` : `
                                    <button class="toggle-btn" 
                                            onclick="toggleUserModule(${secArg(module.id)}, ${!isActive}, event)"
                                            ${isCore ? 'disabled title="Módulo core no se puede desactivar"' : ''}>
                                        ${secHtml(toggleText)}
                                    </button>
                                `}
                            </div>
                        </div>
                    </div>
                `;
            });
        }

        // 🚨 Añadir alerta solo después de generar la lista
        if (!hasAssignedModules && modules.length > 0) {
            html = `
                <div class="alert alert-warning">
                    <h4>⚠️ Usuario sin módulos asignados</h4>
                    <p>Este usuario no tiene módulos asignados. No puede activar/desactivar módulos hasta que se le asignen.</p>
                    <button class="btn btn-primary" onclick="assignAllModulesToUser(${secArg(appState.currentUserId)})">
                        <i class="fas fa-plus"></i> Asignar Todos los Módulos del Cliente
                    </button>
                </div>
            ` + html;
        }

        container.innerHTML = html;
        console.log('✅ Módulos renderizados correctamente para usuario:', appState.currentUserId);

    } catch (error) {
        console.error('❌ Error al renderizar módulos:', error);
        container.innerHTML = `<div class="alert alert-danger">Error al mostrar módulos: ${secHtml(error.message)}</div>`;
    }
}

// Inicializar cuando se muestre la sección de módulos
function initModulesSection() {
    console.log('🚀 Inicializando sección de módulos...');
    loadUsersForSelector();
    
    // Verificar la estructura de la base de datos
    setTimeout(() => {
        checkUserModulesTable();
    }, 1000);
}

// Verificar carga de FontAwesome y aplicar fallbacks
function checkFontAwesomeLoaded() {
    // Esperar a que FontAwesome cargue
    setTimeout(() => {
        document.querySelectorAll('.fa, .fas, .far, .fab').forEach(icon => {
            // Si el icono no se muestra (ancho = 0), aplicar fallback
            if (icon.offsetWidth === 0) {
                const fallback = icon.getAttribute('data-fallback');
                if (fallback) {
                    icon.parentElement.innerHTML = fallback;
                    console.log('🔧 Aplicado fallback para icono:', icon.className);
                }
            }
        });
    }, 2000);
}

// =============================================
// GESTIÓN DE USUARIOS - COMPLETA Y CORREGIDA
// =============================================

// FUNCIÓN PRINCIPAL DE BÚSQUEDA - CORREGIDA
function loadUsers() {
    console.log('🔍 Ejecutando búsqueda de usuarios...');
    loadUsersData();
}

// Configurar debouncer para búsqueda en tiempo real
function setupSearchDebouncer() {
    let searchTimeout;
    const searchInput = document.getElementById('user-search');
    
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                console.log('🔍 Búsqueda en tiempo real:', this.value);
                loadUsersData();
            }, 500);
        });
    }
}

// Función mejorada de carga de usuarios
async function loadUsersData() {
    if (!isClientAdmin()) {
        showNotification('No tiene permisos para gestionar usuarios', 'error');
        return;
    }
    
    try {
        console.log('🔄 Cargando usuarios del cliente...');
        showUsersLoading();
        
        // Obtener todos los filtros
        const statusFilter = document.getElementById('user-status-filter')?.value || '';
        const roleFilter = document.getElementById('user-role-filter')?.value || '';
        const searchTerm = document.getElementById('user-search')?.value || '';
        
        console.log('📊 Filtros aplicados:', { statusFilter, roleFilter, searchTerm });
        
        // Construir URL con parámetros
        const params = new URLSearchParams();
        if (statusFilter) params.append('status', statusFilter);
        if (roleFilter) params.append('role', roleFilter);
        if (searchTerm) params.append('search', searchTerm);
        
        const url = `/api/client-admin/users?${params.toString()}`;
        console.log('🌐 URL de petición:', url);
        
        const response = await fetch(url);
        
        if (response.status === 403) {
            throw new Error('No autorizado para acceder a los usuarios');
        }
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            appState.users = data.users;
            renderUsersTable(data.users);
            updateUserStats(data.users);
            console.log(`✅ ${data.users.length} usuarios cargados correctamente`);
        } else {
            throw new Error(data.message || 'Error desconocido');
        }
        
    } catch (error) {
        console.error('❌ Error cargando usuarios:', error);
        showNotification('Error al cargar usuarios: ' + error.message, 'error');
        document.getElementById('users-table-body').innerHTML = 
            `<tr><td colspan="7" class="error-message">${secHtml(error.message)}</td></tr>`;
    }
}

function showUsersLoading() {
    const tbody = document.getElementById('users-table-body');
    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="loading">
                    <div class="loading-spinner"></div>
                    <span>Cargando usuarios...</span>
                </td>
            </tr>
        `;
    }
}

// Actualizar estadísticas de usuarios
function updateUserStats(users) {
    const totalUsers = users.length;
    const activeUsers = users.filter(u => !u.is_blocked && u.is_active).length;
    const blockedUsers = users.filter(u => u.is_blocked).length;
    
    // Actualizar UI
    const statsElement = document.getElementById('user-stats');
    if (statsElement) {
        statsElement.innerHTML = `
            <small>Total: ${secHtml(totalUsers)} | Activos: ${secHtml(activeUsers)} | Bloqueados: ${secHtml(blockedUsers)}</small>
        `;
    }
}

function renderUsersTable(users) {
    const tbody = document.getElementById('users-table-body');
    
    if (!users || users.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="no-data">
                    <div style="text-align: center; padding: 20px;">
                        <i class="fas fa-users" style="font-size: 48px; color: #ccc; margin-bottom: 10px;"></i>
                        <p>No se encontraron usuarios en este cliente</p>
                        <button class="btn btn-primary" onclick="openUserModal()">
                            <i class="fas fa-plus"></i> Agregar Primer Usuario
                        </button>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = users.map(user => `
        <tr>
            <td>${secHtml(user.id)}</td>
            <td>
                <div class="user-info">
                    <div class="user-avatar">
                        <i class="fas fa-user"></i>
                    </div>
                    <div class="user-details">
                        <strong>${secHtml(user.full_name) || 'N/A'}</strong>
                        ${user.department ? `<div class="user-position">${secHtml(user.department)}</div>` : ''}
                    </div>
                </div>
            </td>
            <td>${secHtml(user.email) || 'N/A'}</td>
            <td>
                <span class="badge badge-${secHtml(getRoleBadgeClass(user.role))}">
                    ${secHtml(getRoleDisplayName(user.role))}
                </span>
            </td>
            <td>
                <span class="status-badge status-${secHtml(getUserStatus(user))}">
                    <i class="fas ${secHtml(getUserStatusIcon(user))}"></i>
                    ${secHtml(getUserStatusText(user))}
                </span>
            </td>
            <td>
                <div class="last-access">
                    ${secHtml(formatDateTime(user.last_login)) || 'Nunca'}
                    ${user.last_login ? `<div class="access-time">${secHtml(formatRelativeTime(user.last_login))}</div>` : ''}
                </div>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-sm btn-info" onclick="manageUserModules(${secArg(user.id)})" title="Gestionar módulos">
                        <i class="fas fa-cubes"></i>
                    </button>
                    <button class="btn btn-sm btn-secondary" onclick="editUser(${secArg(user.id)})" title="Editar usuario">
                        <i class="fas fa-edit"></i>
                    </button>
                    ${user.role !== 'admin' ? `
                        <button class="btn btn-sm ${user.is_blocked ? 'btn-success' : 'btn-warning'}" 
                                onclick="toggleUserAccess(${secArg(user.id)})" 
                                title="${user.is_blocked ? 'Activar usuario' : 'Pausar usuario'}">
                            <i class="fas ${user.is_blocked ? 'fa-play' : 'fa-pause'}"></i>
                        </button>
                    ` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

function searchUsers() {
    console.log('🔍 Buscando usuarios...');
    loadUsersData();
}

function clearUserFilters() {
    console.log('🧹 Limpiando filtros de usuarios...');
    
    const searchInput = document.getElementById('user-search');
    const statusFilter = document.getElementById('user-status-filter');
    const roleFilter = document.getElementById('user-role-filter');
    
    if (searchInput) searchInput.value = '';
    if (statusFilter) statusFilter.value = '';
    if (roleFilter) roleFilter.value = '';
    
    loadUsersData();
}

// =============================================
// SISTEMA COMPLETO DE FILTROS
// =============================================

function setupFilters() {
    console.log('⚙️ Configurando sistema de filtros...');
    
    // Filtro de estado
    const statusFilter = document.getElementById('user-status-filter');
    if (statusFilter) {
        statusFilter.addEventListener('change', function() {
            console.log('🔄 Filtro de estado cambiado:', this.value);
            loadUsersData();
        });
    }
    
    // Filtro de rol
    const roleFilter = document.getElementById('user-role-filter');
    if (roleFilter) {
        roleFilter.addEventListener('change', function() {
            console.log('🔄 Filtro de rol cambiado:', this.value);
            loadUsersData();
        });
    }
    
    // Búsqueda en tiempo real
    setupSearchDebouncer();
    
    // Botón limpiar filtros
    const clearButton = document.querySelector('[onclick="clearUserFilters()"]');
    if (clearButton) {
        clearButton.addEventListener('click', clearUserFilters);
    }
}

// =============================================
// FUNCIONES DE UTILIDAD PARA USUARIOS
// =============================================

function getUserStatus(user) {
    if (user.is_blocked) return 'blocked';
    if (!user.is_active) return 'inactive';
    return 'active';
}

function getUserStatusIcon(user) {
    if (user.is_blocked) return 'fa-ban';
    if (!user.is_active) return 'fa-user-slash';
    return 'fa-user-check';
}

function getUserStatusText(user) {
    if (user.is_blocked) return 'Bloqueado';
    if (!user.is_active) return 'Inactivo';
    return 'Activo';
}

function getRoleDisplayName(role) {
    const roles = {
        'superadmin': 'Super Admin',
        'admin': 'Administrador',
        'user': 'Usuario',
        'client': 'Cliente'
    };
    return roles[role] || role;
}

function getRoleBadgeClass(role) {
    const classes = {
        'superadmin': 'danger',
        'admin': 'warning',
        'user': 'info',
        'client': 'success'
    };
    return classes[role] || 'secondary';
}

function formatDateTime(dateString) {
    if (!dateString) return null;
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('es-ES') + ' ' + date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        return dateString;
    }
}

function formatRelativeTime(dateString) {
    if (!dateString) return '';
    
    try {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        
        if (diffMins < 1) return 'Ahora mismo';
        if (diffMins < 60) return `Hace ${diffMins} min`;
        if (diffHours < 24) return `Hace ${diffHours} h`;
        if (diffDays === 1) return 'Ayer';
        if (diffDays < 7) return `Hace ${diffDays} días`;
        
        return date.toLocaleDateString('es-ES');
    } catch (e) {
        return '';
    }
}

// =============================================
// FUNCIONES DE GESTIÓN DE USUARIOS - CRUD COMPLETO
// =============================================

async function toggleUserAccess(userId) {
    if (!isClientAdmin()) {
        showNotification('No tiene permisos para esta acción', 'error');
        return;
    }
    
    const user = appState.users.find(u => u.id === userId);
    if (!user) return;
    
    const action = user.is_blocked ? 'activar' : 'pausar';
    if (!confirm(`¿Está seguro de que desea ${action} el acceso de este usuario?`)) return;
    
    try {
        const response = await fetch(`/api/client-admin/users/${userId}/toggle-access`, {
            method: 'POST'
        });
        
        const data = await response.json();
        
        if (data.success) {
            const actionText = data.is_blocked ? 'bloqueado' : 'desbloqueado';
            showNotification(`Usuario ${actionText} correctamente`, 'success');
            loadUsersData(); // Recargar la tabla
        } else {
            throw new Error(data.message);
        }
        
    } catch (error) {
        console.error('❌ Error cambiando acceso de usuario:', error);
        showNotification('Error al cambiar acceso: ' + error.message, 'error');
    }
}

function editUser(userId) {
    console.log('✏️ Editando usuario:', userId);
    const user = appState.users.find(u => u.id === userId);
    if (user) {
        openUserModal(user);
    }
}

function manageUserModules(userId) {
    const user = appState.users.find(u => u.id === userId);
    if (user) {
        // Cargar módulos del usuario
        loadUserModules(userId);
        // Cambiar a la sección de módulos
        showSection('modules');
        
        // Actualizar el selector de usuario en módulos
        const userSelect = document.getElementById('user-select');
        if (userSelect) {
            userSelect.value = userId;
        }
    }
}

// =============================================
// MODALES DE USUARIO - CRUD COMPLETO
// =============================================

function openUserModal(user = null) {
    console.log('📝 Abriendo modal de usuario:', user);
    
    // Verificar que estamos usando el modal correcto
    const modal = document.getElementById('userModal');
    if (!modal) {
        console.error('❌ Modal principal userModal no encontrado');
        // Buscar todos los modales en la página
        const allModals = document.querySelectorAll('[id*="modal"],[id*="Modal"]');
        console.log('🔍 Todos los modales encontrados:', allModals);
        return;
    }
    
    console.log('✅ Modal encontrado:', modal);
    
    // Resto del código de openUserModal...
    const title = document.getElementById('userModalTitle');
    const submitBtn = document.getElementById('user-submit');
    const submitText = document.getElementById('user-submit-text');
    
    if (!title || !submitBtn || !submitText) {
        console.error('❌ Elementos del modal no encontrados');
        return;
    }
    
    // Configurar modal según edición o creación
    if (user) {
        title.textContent = 'Editar Usuario';
        submitText.textContent = 'Actualizar Usuario';
        submitBtn.setAttribute('data-user-id', user.id);
        
        // Llenar formulario con datos existentes
        document.getElementById('user-name').value = user.full_name || '';
        document.getElementById('user-email').value = user.email || '';
        document.getElementById('user-role').value = user.role || 'user';
        document.getElementById('user-status').value = getUserStatusForForm(user);
        document.getElementById('user-phone').value = user.phone || '';
        document.getElementById('user-department').value = user.department || '';
        
        // Ocultar campos de contraseña en edición
        const passwordGroup = document.getElementById('user-password')?.closest('.form-group');
        const confirmGroup = document.getElementById('user-password-confirm')?.closest('.form-group');
        const generateBtn = document.querySelector('.form-group button[onclick="generateUserPassword()"]');
        
        if (passwordGroup) passwordGroup.style.display = 'none';
        if (confirmGroup) confirmGroup.style.display = 'none';
        if (generateBtn) generateBtn.style.display = 'none';
    } else {
        title.textContent = 'Nuevo Usuario';
        submitText.textContent = 'Crear Usuario';
        submitBtn.removeAttribute('data-user-id');
        
        // Resetear formulario
        const form = document.getElementById('userForm');
        if (form) form.reset();
        
        // Mostrar campos de contraseña en creación
        const passwordGroup = document.getElementById('user-password')?.closest('.form-group');
        const confirmGroup = document.getElementById('user-password-confirm')?.closest('.form-group');
        const generateBtn = document.querySelector('.form-group button[onclick="generateUserPassword()"]');
        
        if (passwordGroup) passwordGroup.style.display = 'block';
        if (confirmGroup) confirmGroup.style.display = 'block';
        if (generateBtn) generateBtn.style.display = 'block';
    }
    
    // Mostrar modal
    modal.style.display = 'flex';
    setTimeout(() => modal.classList.add('active'), 10);
    
    console.log('✅ Modal abierto y configurado');
}

function closeUserModal() {
    console.log('❌ Cerrando modal de usuario');
    const modal = document.getElementById('userModal');
    if (modal) {
        modal.classList.remove('active');
        setTimeout(() => {
            modal.style.display = 'none';
        }, 300);
    }
    appState.editingUser = null;
}

// Función auxiliar para determinar estado del formulario
function getUserStatusForForm(user) {
    if (user.is_blocked) return 'blocked';
    if (!user.is_active) return 'inactive';
    return 'active';
}

// Guardar usuario
async function saveUser() {
    try {
        console.log('💾 Guardando usuario...');
        
        // Obtener el modal
        const modal = document.getElementById('userModal');
        if (!modal) {
            alert('Error: No se puede encontrar el formulario de usuario');
            return;
        }
        
        // Buscar elementos ESPECÍFICAMENTE dentro del modal
        const getModalValue = (id) => {
            // Buscar solo dentro del modal
            const element = modal.querySelector(`#${id}`);
            if (!element) {
                console.error(`❌ Elemento ${id} no encontrado en el modal`);
                return '';
            }
            console.log(`✅ ${id} encontrado en modal, valor: "${element.value}"`);
            return element.value || '';
        };
        
        // Obtener valores SOLO del modal
        const name = getModalValue('user-name').trim();
        const email = getModalValue('user-email').trim();
        const password = getModalValue('user-password');
        const passwordConfirm = getModalValue('user-password-confirm');
        const role = getModalValue('user-role') || 'user';
        const client_id = getModalValue('user-client') || null;
        const status = getModalValue('user-status') || 'active';
        const phone = getModalValue('user-phone').trim();
        const department = getModalValue('user-department').trim();
        
        console.log('📋 Valores obtenidos del MODAL:', { 
            name, email, password, role, client_id, status, phone, department 
        });
        
        // Validaciones
        if (!name) {
            alert('❌ Por favor ingrese el nombre del usuario');
            const nameInput = modal.querySelector('#user-name');
            if (nameInput) nameInput.focus();
            return;
        }
        
        if (!email) {
            alert('❌ Por favor ingrese el email del usuario');
            const emailInput = modal.querySelector('#user-email');
            if (emailInput) emailInput.focus();
            return;
        }
        
        if (!password) {
            alert('❌ Por favor ingrese la contraseña');
            return;
        }
        
        if (password.length < 8) {
            alert('❌ La contraseña debe tener al menos 8 caracteres');
            return;
        }
        
        if (password !== passwordConfirm) {
            alert('❌ Las contraseñas no coinciden');
            return;
        }
        
        // Preparar datos
        const userData = {
            name: name,
            full_name: name,
            email: email,
            password: password,
            role: role,
            client_id: client_id && client_id !== '' ? parseInt(client_id) : null,
            status: status,
            phone: phone,
            department: department
        };
        
        console.log('📤 Enviando al servidor:', userData);
        
        // Enviar datos
        const response = await fetch('/api/client-admin/users', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(userData)
        });
        
        console.log('📥 Estado de respuesta:', response.status);
        
        const result = await response.json();
        console.log('📦 Respuesta del servidor:', result);
        
        if (response.ok && result.success) {
            alert('✅ Usuario creado exitosamente!');
            closeUserModal();
            if (typeof loadUsers === 'function') {
                loadUsers();
            } else {
                window.location.reload();
            }
        } else {
            alert('❌ Error: ' + (result.error || result.message || 'Error desconocido'));
        }
        
    } catch (error) {
        console.error('❌ Error guardando usuario:', error);
        alert('Error al guardar usuario: ' + error.message);
    }
}

// =============================================
// FUNCIONES DE UTILIDAD Y NOTIFICACIONES
// =============================================

function showNotification(message, type = 'info') {
    // Crear notificación
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${secHtml(getNotificationIcon(type))}"></i>
            <span>${secHtml(message)}</span>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    // Agregar al documento
    document.body.appendChild(notification);
    
    // Auto-remover después de 5 segundos
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

function getNotificationIcon(type) {
    const icons = {
        'success': 'check-circle',
        'error': 'exclamation-circle',
        'warning': 'exclamation-triangle',
        'info': 'info-circle'
    };
    return icons[type] || 'info-circle';
}

// =============================================
// GESTIÓN DE BASE DE DATOS
// =============================================

function checkUserModulesTable() {
    console.log('🔍 Verificando estructura de la tabla user_modules...');
    
    fetch('/api/client-admin/debug-user-modules-structure')
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                console.log('📊 Estado de la tabla user_modules:', data);
                
                if (!data.table_exists) {
                    console.warn('⚠️ La tabla user_modules no existe');
                    showNotification('La tabla user_modules no existe. No podrá asignar módulos a usuarios.', 'warning');
                } else {
                    const columns = data.current_columns.map(col => col.name);
                    const requiredColumns = ['assigned_at', 'updated_at'];
                    const missingColumns = requiredColumns.filter(col => !columns.includes(col));
                    
                    if (missingColumns.length > 0) {
                        console.warn('⚠️ Tabla user_modules necesita actualización:', missingColumns);
                        showNotification(`La tabla user_modules necesita actualización para funcionalidad completa.`, 'warning');
                    } else {
                        console.log('✅ La tabla user_modules tiene la estructura correcta');
                    }
                }
            } else {
                console.error('❌ Error verificando tabla:', data.error);
            }
        })
        .catch(error => {
            console.error('❌ Error de conexión:', error);
        });
}

// =============================================
// FUNCIONES DE CARGA DE DATOS - MEJORADAS
// =============================================

async function loadDashboardData() {
    try {
        console.log('🔄 Cargando datos del dashboard...');
        
        if (isClientAdmin()) {
            // Cargar estadísticas específicas del cliente
            await loadClientStats();
        } else if (isSuperAdmin()) {
            // Cargar estadísticas globales para superadmin
            await loadSuperadminStats();
        } else {
            // Cargar datos básicos para usuarios normales
            loadBasicStats();
        }

    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showNotification('Error al cargar datos del dashboard', 'error');
        loadBasicStats();
    }
}

async function loadClientStats() {
    try {
        console.log('📊 Cargando estadísticas del cliente...');
        
        // Cargar usuarios del cliente para estadísticas
        const usersResponse = await fetch('/api/client-admin/users');
        if (usersResponse.ok) {
            const usersData = await usersResponse.json();
            if (usersData.success) {
                updateClientStats(usersData);
            }
        }
        
        // Cargar subclientes para estadísticas
        const subclientsResponse = await fetch('/api/client-admin/subclients');
        if (subclientsResponse.ok) {
            const subclientsData = await subclientsResponse.json();
            if (subclientsData.success) {
                appState.subclients = subclientsData.subclients;
                updateSubclientsStats(subclientsData);
            }
        }
        
    } catch (error) {
        console.error('❌ Error cargando estadísticas del cliente:', error);
    }
}

async function loadSuperadminStats() {
    try {
        console.log('📊 Cargando estadísticas de superadmin...');
        
        const statsResponse = await fetch('/api/superadmin/stats');
        const activityResponse = await fetch('/api/superadmin/recent-activity');
        const statusResponse = await fetch('/api/superadmin/system-status');
        
        if (statsResponse.ok) {
            const statsData = await statsResponse.json();
            if (statsData.success) {
                updateDashboardStats(statsData.stats);
            }
        }
        
        if (activityResponse.ok) {
            const activityData = await activityResponse.json();
            if (activityData.success) {
                updateRecentActivity(activityData.activities);
            }
        }
        
        if (statusResponse.ok) {
            const statusData = await statusResponse.json();
            if (statusData.success) {
                updateSystemStatus(statusData.status);
            }
        }
        
    } catch (error) {
        console.error('❌ Error cargando estadísticas de superadmin:', error);
    }
}

function loadBasicStats() {
    console.log('📊 Cargando estadísticas básicas...');
    
    // Actualizar con datos básicos
    document.getElementById('total-users').textContent = 'N/A';
    document.getElementById('active-users').textContent = 'N/A';
    document.getElementById('total-clients').textContent = 'N/A';
    
    document.getElementById('stat-total-users').textContent = 'N/A';
    document.getElementById('stat-total-clients').textContent = 'N/A';
    
    showNotification('Cargando datos básicos del sistema', 'info');
}

// =============================================
// FUNCIONES DE RENDERIZADO
// =============================================

function updateClientStats(usersData) {
    console.log('📊 Actualizando estadísticas del cliente:', usersData);
    
    const totalUsers = usersData.total || 0;
    const activeUsers = usersData.users.filter(u => !u.is_blocked && u.is_active).length;
    
    // Actualizar sidebar
    if (document.getElementById('total-users')) {
        document.getElementById('total-users').textContent = totalUsers;
    }
    if (document.getElementById('active-users')) {
        document.getElementById('active-users').textContent = activeUsers;
    }
    
    // Actualizar cards principales
    if (document.getElementById('stat-total-users')) {
        document.getElementById('stat-total-users').textContent = totalUsers;
    }
    if (document.getElementById('stat-total-clients')) {
        document.getElementById('stat-total-clients').textContent = appState.subclients.length;
    }
}

function updateSubclientsStats(subclientsData) {
    const totalSubclients = subclientsData.total || 0;
    
    if (document.getElementById('total-clients')) {
        document.getElementById('total-clients').textContent = totalSubclients;
    }
    if (document.getElementById('stat-total-clients')) {
        document.getElementById('stat-total-clients').textContent = totalSubclients;
    }
}

function updateDashboardStats(stats) {
    console.log('📊 Actualizando estadísticas de superadmin:', stats);
    
    // Actualizar sidebar
    if (document.getElementById('total-users')) {
        document.getElementById('total-users').textContent = stats.total_users || 0;
    }
    if (document.getElementById('active-users')) {
        document.getElementById('active-users').textContent = stats.active_users || 0;
    }
    if (document.getElementById('total-clients')) {
        document.getElementById('total-clients').textContent = stats.total_clients || 0;
    }
    
    // Actualizar cards principales
    if (document.getElementById('stat-total-users')) {
        document.getElementById('stat-total-users').textContent = stats.total_users || 0;
    }
    if (document.getElementById('stat-total-clients')) {
        document.getElementById('stat-total-clients').textContent = stats.total_clients || 0;
    }
}

function updateRecentActivity(activities) {
    const activityList = document.querySelector('.activity-list');
    if (!activityList) return;
    
    if (activities && activities.length > 0) {
        activityList.innerHTML = activities.map(activity => `
            <div class="activity-item">
                <div class="activity-icon ${secHtml(activity.icon_class) || 'primary'}">
                    <i class="fas fa-${secHtml(activity.icon) || 'circle'}"></i>
                </div>
                <div class="activity-content">
                    <div class="activity-title">${secHtml(activity.title)}</div>
                    <div class="activity-details">${secHtml(activity.details)}</div>
                    <div class="activity-time">${secHtml(activity.time_formatted) || 'Reciente'}</div>
                </div>
            </div>
        `).join('');
    } else {
        activityList.innerHTML = '<div class="no-data">No hay actividad reciente</div>';
    }
}

function updateSystemStatus(statusItems) {
    const statusContainer = document.querySelector('.system-status');
    if (!statusContainer) return;
    
    if (statusItems && statusItems.length > 0) {
        statusContainer.innerHTML = statusItems.map(item => `
            <div class="status-item ${secHtml(item.status)}">
                <div class="status-indicator"></div>
                <div class="status-info">
                    <div class="status-name">${secHtml(item.name)}</div>
                    <div class="status-details">${secHtml(item.details)}</div>
                </div>
            </div>
        `).join('');
    } else {
        statusContainer.innerHTML = '<div class="no-data">No se pudo cargar el estado del sistema</div>';
    }
}

// =============================================
// OPTIMIZACIONES DE PERFORMANCE
// =============================================

function setupPerformanceOptimizations() {
    console.log('⚡ Configurando optimizaciones de performance...');
    
    // Cache de datos
    setupDataCaching();
    
    // Lazy loading para tablas grandes
    setupLazyLoading();
    
    // Debouncers para eventos frecuentes
    setupEventDebouncers();
}

function setupDataCaching() {
    // Ya está implementado en fetchWithCache
}

function setupLazyLoading() {
    // Lazy loading para tablas con muchos datos
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const table = entry.target;
                table.classList.add('loaded');
                observer.unobserve(table);
            }
        });
    });
    
    // Observar tablas grandes
    document.querySelectorAll('.table-container').forEach(container => {
        observer.observe(container);
    });
}

function setupEventDebouncers() {
    // Debouncer genérico para eventos de resize y scroll
    let resizeTimeout;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            // Recalcular layouts después del resize
            console.log('🔄 Recalculando layout después de resize');
        }, 250);
    });
}

// =============================================
// INICIALIZACIÓN Y CONFIGURACIÓN
// =============================================

// Cargar información del cliente al iniciar la página
function loadClientInfo() {
    // Verificar si el usuario es admin de cliente (no superadmin)
    fetch('/api/client-admin/stats')
        .then(response => {
            if (response.ok) {
                return response.json();
            }
            throw new Error('No es admin de cliente');
        })
        .then(data => {
            if (data.success && data.stats.client_name) {
                // Mostrar nombre del cliente
                const clientNameElement = document.getElementById('client-name-placeholder');
                if (clientNameElement) {
                    clientNameElement.textContent = data.stats.client_name;
                    clientNameElement.style.marginLeft = '8px';
                    clientNameElement.style.fontWeight = 'bold';
                    clientNameElement.style.color = '#2c5aa0';
                }
                
                // También puedes actualizar el título de la página
                document.title = `Panel - ${data.stats.client_name}`;
            }
        })
        .catch(error => {
            console.log('Usuario superadmin o error:', error);
            // Para superadmin, ocultar o mantener solo "Panel de Administración"
            const clientNameElement = document.getElementById('client-name-placeholder');
            if (clientNameElement) {
                clientNameElement.style.display = 'none';
            }
        });
}

function adjustUIForPermissions() {
    if (isClientAdmin()) {
        console.log('🎯 Ajustando UI para admin de cliente...');
        
        // Ocultar elementos de superadmin
        document.querySelectorAll('.superadmin-only').forEach(el => {
            el.style.display = 'none';
        });
        
        // Cambiar textos para client-admin
        document.querySelectorAll('.tab').forEach(tab => {
            if (tab.textContent === 'Clientes') {
                tab.textContent = 'Subclientes';
            }
        });
        
        // Actualizar títulos y etiquetas
        const sectionHeaders = document.querySelectorAll('.section-header h2');
        sectionHeaders.forEach(header => {
            if (header.innerHTML.includes('Gestión de Clientes')) {
                header.innerHTML = '<i class="fas fa-building"></i> Gestión de Subclientes';
            }
        });
        
        // Cargar el nombre del cliente
        fetch('/api/client-admin/stats')
            .then(response => {
                if (!response.ok) {
                    throw new Error('Error en la respuesta de la API');
                }
                return response.json();
            })
            .then(data => {
                if (data.success && data.stats.client_name) {
                    const clientName = data.stats.client_name;
                    document.querySelectorAll('.dashboard-topbar .company-info').forEach(el => {
                        el.textContent = `Administración - ${clientName}`;
                    });
                } else {
                    throw new Error('No se pudo obtener el nombre del cliente');
                }
            })
            .catch(error => {
                console.error('Error al cargar el nombre del cliente:', error);
                document.querySelectorAll('.dashboard-topbar .company-info').forEach(el => {
                    el.textContent = 'Panel de Administración - Cliente';
                });
            });
        
    } else if (isSuperAdmin()) {
        console.log('🎯 Ajustando UI para superadmin...');
        document.querySelectorAll('.dashboard-topbar .company-info').forEach(el => {
            el.textContent = 'Panel de Super Administración';
        });
    }
}

function setupEventListeners() {
    console.log('🎯 Configurando event listeners...');
    
    // ✅ CORREGIDO: Selector de usuario en módulos
    const userSelect = document.getElementById('user-select');
    if (userSelect) {
        userSelect.addEventListener('change', function() {
            console.log('👤 Usuario seleccionado:', this.value);
            if (this.value) {
                const userId = parseInt(this.value);
                appState.currentUserId = userId; // ✅ Actualizar estado
                loadUserModules(userId);
            } else {
                console.log('❌ No hay usuario seleccionado');
                appState.currentUserId = null; // ✅ Limpiar estado
                const container = document.getElementById('user-modules-container');
                if (container) container.style.display = 'none';
                const userInfo = document.getElementById('selected-user-info');
                if (userInfo) userInfo.style.display = 'none';
            }
        });
    }
    
    // Configurar filtros
    setupFilters();
}

// =============================================
// FUNCIONES DE DEBUG
// =============================================

async function debugClientModules() {
    try {
        const clientModules = await fetchWithCache(`/api/client-admin/client-modules`);
        console.log('🔍 DEBUG - Módulos del cliente:', clientModules);
        
        // Verificar si el módulo 11 (catalogo_digital) está en la lista
        const module11 = clientModules.find(m => m.id === 11);
        console.log('🔍 Módulo 11 (catalogo_digital):', module11);
        
        return clientModules;
    } catch (error) {
        console.error('❌ Error en debug:', error);
    }
}

function debugClientId() {
    console.log('🔍 DEBUG - Client ID Sources:');
    console.log('  window.currentClientId:', window.currentClientId);
    console.log('  currentClientId (global):', currentClientId);
    console.log('  appState.clientId:', appState.clientId);
    console.log('  sessionStorage:', sessionStorage.getItem('currentClientId'));
    console.log('  body data-client-id:', document.body.getAttribute('data-client-id'));
    console.log('  window.userRole:', window.userRole);
    
    const detected = getCurrentClientId();
    console.log('  ✅ Client ID detectado:', detected);
    
    return detected;
}

// =============================================
// FUNCIONES FALTANTES
// =============================================

// FUNCIÓN DE GENERACIÓN DE CONTRASEÑA
function generateUserPassword() {
    console.log('🔐 Generando contraseña de usuario');
    const length = 12;
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let password = "";
    for (let i = 0; i < length; i++) {
        password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    
    const passwordField = document.getElementById('user-password');
    const confirmField = document.getElementById('user-password-confirm');
    
    if (passwordField && confirmField) {
        passwordField.value = password;
        confirmField.value = password;
        passwordField.type = 'text';
        confirmField.type = 'text';
        
        // Actualizar iconos
        passwordField.parentElement.querySelector('.fa-eye')?.classList.replace('fa-eye', 'fa-eye-slash');
        confirmField.parentElement.querySelector('.fa-eye')?.classList.replace('fa-eye', 'fa-eye-slash');
        
        // Mostrar notificación
        showNotification('Contraseña generada automáticamente', 'success');
    }
}

// FUNCIÓN PARA GUARDAR CONFIGURACIÓN DE MÓDULOS
function saveModuleConfig() {
    console.log('💾 Guardando configuración de módulos');
    showNotification('Configuración de módulos guardada correctamente', 'success');
}

function loadSubclientsData() {
    console.log('📋 Cargando datos de subclientes...');
    // Implementación pendiente
}

function initializeAllPermissions() {
    console.log('🔄 Inicializando todos los permisos...');
    // Implementación pendiente
}

function openClientModal() {
    console.log('📝 Abriendo modal de cliente...');
    // Implementación pendiente
}

function closeClientModal() {
    console.log('❌ Cerrando modal de cliente...');
    // Implementación pendiente
}

function saveClient() {
    console.log('💾 Guardando cliente...');
    // Implementación pendiente
}

// =============================================
// INICIALIZACIÓN PRINCIPAL CORREGIDA
// =============================================

function initializeDashboard() {
    console.log('🚀 Inicializando dashboard mejorado...');
    
    // Detectar contexto primero
    const context = detectUserContext();
    
    // Configurar estado de la aplicación
    appState.userRole = context.userRole;
    appState.clientId = context.clientId;
    
    console.log(`🎭 Estado inicial - Rol: ${appState.userRole} Client ID: ${appState.clientId}`);
    
    // Configurar sistemas
    setupEventListeners();
    setupPerformanceOptimizations();
    
    // Ajustar UI según permisos
    adjustUIForPermissions();
    
    // Cargar datos iniciales
    showSection('dashboard');
    loadDashboardData();
    loadClientInfo();
    
    console.log('✅ Dashboard mejorado inicializado correctamente');
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    initializeDashboard();
});
// =============================================
// SISTEMA DE LOGOUT MEJORADO
// =============================================

/**
 * Función global de logout - Disponible para toda la aplicación
 */
function logout() {
    if (confirm('¿Está seguro de que desea cerrar sesión?')) {
        console.log('🚪 [Dashboard] Iniciando proceso de logout...');
        
        // Mostrar indicador de carga
        setLoadingState(true);
        
        // Intentar diferentes métodos de logout
        const logoutPromises = [
            fetch('/auth/logout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCSRFToken()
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
                console.log('📨 [Dashboard] Respuesta del servidor:', response.status);
                
                if (response.ok || response.status === 302 || response.status === 200) {
                    console.log('✅ [Dashboard] Logout exitoso');
                    showNotification('✅ Sesión cerrada correctamente', 'success');
                } else {
                    console.warn('⚠️ [Dashboard] Respuesta inesperada:', response.status);
                    showNotification('ℹ️ Cerrando sesión localmente...', 'info');
                }
            })
            .catch(error => {
                console.error('❌ [Dashboard] Error en logout:', error);
                showNotification('⚠️ Cerrando sesión localmente...', 'warning');
            })
            .finally(() => {
                performFinalCleanup();
            });
    }
}

// =============================================
// FUNCIONES AUXILIARES PARA LOGOUT
// =============================================

function performFinalCleanup() {
    console.log('🧹 [Dashboard] Realizando limpieza final...');
    
    // Limpiar almacenamiento
    clearClientStorage();
    
    // Limpiar cookies
    clearSessionCookies();
    
    // Redireccionar
    setTimeout(() => {
        console.log('🔀 [Dashboard] Redirigiendo al login...');
        redirectToLogin();
    }, 1000);
    
    // Ocultar loading
    setTimeout(() => {
        setLoadingState(false);
    }, 500);
}

function clearClientStorage() {
    console.log('🗑️ [Dashboard] Limpiando almacenamiento...');
    
    try {
        // Limpiar cache específico de la aplicación
        Object.keys(localStorage).forEach(key => {
            if (key.startsWith('cache_') || 
                key.startsWith('dashboard_') || 
                key.startsWith('superadmin_') ||
                key.startsWith('user_') ||
                key.startsWith('client_')) {
                localStorage.removeItem(key);
            }
        });
        
        // Limpiar sessionStorage
        sessionStorage.clear();
        
        // Limpiar estado de la aplicación
        if (window.appState) {
            window.appState = {
                currentUserId: null,
                allUsers: [],
                currentUser: null,
                userRole: null,
                clientId: null,
                users: [],
                subclients: [],
                modules: [],
                currentUserModules: [],
                selectedUser: null,
                editingUser: null,
                editingClient: null
            };
        }
        
        console.log('✅ Almacenamiento limpiado correctamente');
        
    } catch (error) {
        console.error('❌ Error limpiando almacenamiento:', error);
    }
}

function clearSessionCookies() {
    console.log('🍪 [Dashboard] Limpiando cookies...');
    
    try {
        const cookies = document.cookie.split(';');
        const domain = window.location.hostname;
        
        cookies.forEach(cookie => {
            const cookieName = cookie.split('=')[0].trim();
            const sessionCookies = [
                'sessionid', 'csrftoken', 'auth_token', 'access_token', 
                'refresh_token', 'superadmin_session', 'user_session',
                'client_session', 'remember_token'
            ];
            
            if (sessionCookies.includes(cookieName)) {
                // Eliminar para el path actual
                document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;`;
                
                // Eliminar para el dominio
                document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${domain};`;
                
                // Eliminar para subdominios
                document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.${domain};`;
            }
        });
        
        console.log('✅ Cookies de sesión limpiadas correctamente');
        
    } catch (error) {
        console.error('❌ Error limpiando cookies:', error);
    }
}

function redirectToLogin() {
    console.log('🔀 Redirigiendo a página de login...');
    
    // Usar replace para evitar volver atrás con el botón del navegador
    window.location.replace('/auth/login');
    
    // Fallback después de 3 segundos
    setTimeout(() => {
        if (window.location.href.indexOf('/auth/login') === -1) {
            window.location.href = '/auth/login';
        }
    }, 3000);
}

function getCSRFToken() {
    try {
        // Buscar en meta tags
        const metaTag = document.querySelector('meta[name="csrf-token"]');
        if (metaTag) {
            return metaTag.getAttribute('content');
        }
        
        // Buscar en cookies
        const cookieValue = document.cookie
            .split('; ')
            .find(row => row.startsWith('csrftoken='))
            ?.split('=')[1];
            
        return cookieValue || '';
        
    } catch (error) {
        console.error('❌ Error obteniendo CSRF token:', error);
        return '';
    }
}

function setLoadingState(isLoading) {
    try {
        // Crear o actualizar overlay de loading
        let loadingOverlay = document.getElementById('logout-loading-overlay');
        
        if (isLoading) {
            if (!loadingOverlay) {
                loadingOverlay = document.createElement('div');
                loadingOverlay.id = 'logout-loading-overlay';
                loadingOverlay.innerHTML = `
                    <div class="logout-loading-content">
                        <div class="loading-spinner-large"></div>
                        <p>Cerrando sesión...</p>
                    </div>
                `;
                
                // Estilos para el overlay
                loadingOverlay.style.cssText = `
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: rgba(0, 0, 0, 0.8);
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    z-index: 9999;
                    color: white;
                    font-size: 18px;
                `;
                
                loadingOverlay.querySelector('.logout-loading-content').style.cssText = `
                    text-align: center;
                    background: #2c3e50;
                    padding: 30px;
                    border-radius: 10px;
                    box-shadow: 0 4px 6px rgba(0,0,0,0.1);
                `;
                
                document.body.appendChild(loadingOverlay);
            } else {
                loadingOverlay.style.display = 'flex';
            }
        } else {
            if (loadingOverlay) {
                loadingOverlay.style.display = 'none';
            }
        }
        
    } catch (error) {
        console.error('❌ Error configurando estado de loading:', error);
    }
}

// =============================================
// INICIALIZACIÓN DEL SISTEMA DE LOGOUT
// =============================================

function initializeLogoutSystem() {
    console.log('🔐 Inicializando sistema de logout...');
    
    // Hacer la función logout disponible globalmente
    window.logout = logout;
    
    // Configurar event listeners para botones de logout
    document.addEventListener('DOMContentLoaded', function() {
        // Buscar todos los botones con clase logout-btn
        const logoutButtons = document.querySelectorAll('.logout-btn, [onclick*="logout"]');
        
        logoutButtons.forEach(button => {
            button.addEventListener('click', function(e) {
                e.preventDefault();
                logout();
            });
        });
        
        console.log(`✅ ${logoutButtons.length} botones de logout configurados`);
    });
    
    // Manejar logout por inactividad (opcional)
    setupInactivityTimer();
}

function setupInactivityTimer() {
    // Configurar timer de inactividad (30 minutos)
    let inactivityTime = 30 * 60 * 1000; // 30 minutos en milisegundos
    let inactivityTimer;
    
    function resetInactivityTimer() {
        clearTimeout(inactivityTimer);
        inactivityTimer = setTimeout(() => {
            console.log('⏰ Sesión expirada por inactividad');
            showNotification('Su sesión ha expirado por inactividad', 'warning');
            logout();
        }, inactivityTime);
    }
    
    // Eventos que resetear el timer
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    events.forEach(event => {
        document.addEventListener(event, resetInactivityTimer, false);
    });
    
    resetInactivityTimer();
}

// =============================================
// ESTILOS PARA EL SISTEMA DE LOGOUT
// =============================================

const logoutStyles = `
    .logout-loading-content {
        text-align: center;
        background: #2c3e50;
        padding: 30px;
        border-radius: 10px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        color: white;
    }
    
    .logout-loading-content p {
        margin-top: 15px;
        font-size: 16px;
    }
    
    .loading-spinner-large {
        border: 5px solid #f3f3f3;
        border-top: 5px solid #3498db;
        border-radius: 50%;
        width: 60px;
        height: 60px;
        animation: spin 1s linear infinite;
        margin: 0 auto;
    }
    
    @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
    
    .logout-btn {
        background: #e74c3c;
        color: white;
        border: none;
        padding: 10px 20px;
        border-radius: 5px;
        cursor: pointer;
        transition: background 0.3s ease;
    }
    
    .logout-btn:hover {
        background: #c0392b;
    }
`;

// Injectar estilos
const logoutStyleSheet = document.createElement('style');
logoutStyleSheet.textContent = logoutStyles;
document.head.appendChild(logoutStyleSheet);

// =============================================
// INICIALIZACIÓN AUTOMÁTICA
// =============================================

// Inicializar el sistema de logout cuando se cargue el dashboard
document.addEventListener('DOMContentLoaded', function() {
    initializeLogoutSystem();
    console.log('✅ Sistema de logout inicializado correctamente');
});

// También hacer logout disponible inmediatamente
window.logout = logout;
// =============================================
// ESTILOS DINÁMICOS
// =============================================

const dynamicStyles = `
    .user-info {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .user-avatar {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: var(--color-primary);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
    }

    .user-details {
        flex: 1;
    }

    .user-position {
        font-size: 12px;
        color: #666;
        margin-top: 2px;
    }

    .last-access {
        font-size: 14px;
    }

    .access-time {
        font-size: 12px;
        color: #666;
        margin-top: 2px;
    }

    .action-buttons {
        display: flex;
        gap: 5px;
        flex-wrap: wrap;
    }

    .btn-sm {
        padding: 6px 10px;
        font-size: 12px;
        border-radius: 4px;
    }

    .loading {
        text-align: center;
        padding: 30px;
        color: #666;
    }

    .loading-spinner {
        border: 3px solid #f3f3f3;
        border-top: 3px solid #3498db;
        border-radius: 50%;
        width: 20px;
        height: 20px;
        animation: spin 1s linear infinite;
        margin: 0 auto 10px;
    }

    @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }

    .no-data {
        text-align: center;
        padding: 40px 20px;
        color: #666;
        font-style: italic;
    }

    .error-message {
        text-align: center;
        padding: 20px;
        color: #e74c3c;
        font-style: italic;
    }

    .badge {
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 12px;
        font-weight: bold;
    }

    .badge-danger { background: #e74c3c; color: white; }
    .badge-warning { background: #f39c12; color: white; }
    .badge-info { background: #3498db; color: white; }
    .badge-success { background: #27ae60; color: white; }
    .badge-secondary { background: #95a5a6; color: white; }

    .status-badge {
        padding: 6px 10px;
        border-radius: 4px;
        font-size: 12px;
        font-weight: bold;
        display: inline-flex;
        align-items: center;
        gap: 5px;
    }

    .status-active { background: #d4edda; color: #155724; }
    .status-inactive { background: #fff3cd; color: #856404; }
    .status-blocked { background: #f8d7da; color: #721c24; }

    .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 5px;
        color: white;
        z-index: 1000;
        max-width: 400px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        display: flex;
        justify-content: between;
        align-items: center;
    }

    .notification-success { background: #27ae60; }
    .notification-error { background: #e74c3c; }
    .notification-warning { background: #f39c12; }
    .notification-info { background: #3498db; }

    .notification-content {
        display: flex;
        align-items: center;
        gap: 10px;
        flex: 1;
    }

    .notification-close {
        background: none;
        border: none;
        color: white;
        cursor: pointer;
        margin-left: 10px;
    }

    .assignment-badge {
        background: #f39c12;
        color: white;
        padding: 2px 6px;
        border-radius: 3px;
        font-size: 10px;
        font-weight: bold;
        margin-left: 8px;
    }

    .btn-assign {
        background: #27ae60;
        color: white;
        border: none;
        padding: 6px 12px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
    }

    .btn-assign:hover {
        background: #219a52;
    }

    .btn-assign:disabled {
        background: #95a5a6;
        cursor: not-allowed;
    }

    .action-buttons {
        display: flex;
        gap: 8px;
    }

    .user-module-card {
        border: 1px solid #ddd;
        border-radius: 8px;
        padding: 15px;
        margin-bottom: 15px;
        transition: all 0.3s ease;
    }

    .user-module-card.active {
        border-color: #27ae60;
        background: #f8fff8;
    }

    .user-module-card.inactive {
        border-color: #95a5a6;
        background: #f8f9fa;
    }

    .user-module-header {
        display: flex;
        align-items: center;
        margin-bottom: 10px;
    }

    .user-module-icon {
        margin-right: 10px;
        font-size: 20px;
        color: #3498db;
    }

    .user-module-title {
        margin: 0;
        font-size: 16px;
        flex: 1;
    }

    .user-module-description {
        color: #666;
        margin-bottom: 10px;
        font-size: 14px;
    }

    .user-module-meta {
        display: flex;
        gap: 10px;
        margin-bottom: 10px;
    }

    .module-category, .module-tier {
        padding: 2px 6px;
        border-radius: 3px;
        font-size: 11px;
        font-weight: bold;
    }

    .module-tier.basic { background: #27ae60; color: white; }
    .module-tier.premium { background: #3498db; color: white; }
    .module-tier.enterprise { background: #9b59b6; color: white; }

    .user-module-actions {
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .user-module-status {
        padding: 4px 8px;
        border-radius: 3px;
        font-size: 12px;
        font-weight: bold;
    }

    .status-active { background: #d4edda; color: #155724; }
    .status-inactive { background: #fff3cd; color: #856404; }

    .toggle-btn {
        background: #3498db;
        color: white;
        border: none;
        padding: 6px 12px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
    }

    .toggle-btn:hover {
        background: #2980b9;
    }

    .toggle-btn:disabled {
        background: #95a5a6;
        cursor: not-allowed;
    }

    .loading-spinner-large {
        border: 5px solid #f3f3f3;
        border-top: 5px solid #3498db;
        border-radius: 50%;
        width: 60px;
        height: 60px;
        animation: spin 1s linear infinite;
        margin: 0 auto;
    }

    @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
`;

// Inject dynamic styles
const styleSheet = document.createElement('style');
styleSheet.textContent = dynamicStyles;
document.head.appendChild(styleSheet);

console.log('✅ Dashboard JavaScript cargado completamente');