// static/js/user-permissions-manager.js

class UserPermissionsManager {
    constructor() {
        this.currentUser = null;
        this.availableModules = [];
        this.init();
    }

    init() {
        console.log("🔧 Inicializando gestor de permisos por usuario...");
        this.loadUsers();
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Búsqueda de usuarios
        const searchInput = document.getElementById('user-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchUsers(e.target.value);
            });
        }

        // Filtro de estado
        const statusFilter = document.getElementById('user-status-filter');
        if (statusFilter) {
            statusFilter.addEventListener('change', (e) => {
                this.loadUsers(e.target.value);
            });
        }
    }

    async loadUsers(statusFilter = 'all') {
        try {
            console.log(`🔍 Cargando usuarios con filtro: ${statusFilter}`);
            this.showUserLoading();
            
            const response = await fetch(`/api/client-admin/users?status=${statusFilter}`);
            const data = await response.json();

            if (data.success) {
                this.populateUserSelect(data.users);
                this.hideUserLoading();
            } else {
                console.error('❌ Error al cargar usuarios:', data.message);
                this.showError('Error al cargar usuarios: ' + data.message);
                this.hideUserLoading();
            }
        } catch (error) {
            console.error('❌ Error de red:', error);
            this.showError('Error de conexión al cargar usuarios');
            this.hideUserLoading();
        }
    }

    async searchUsers(searchTerm) {
        try {
            console.log(`🔍 Buscando usuarios: ${searchTerm}`);
            
            const response = await fetch(`/api/client-admin/users?search=${encodeURIComponent(searchTerm)}`);
            const data = await response.json();

            if (data.success) {
                this.populateUserSelect(data.users);
            } else {
                console.error('❌ Error al buscar usuarios:', data.message);
            }
        } catch (error) {
            console.error('❌ Error de red:', error);
        }
    }

    populateUserSelect(users) {
        const userSelect = document.getElementById('user-select');
        if (!userSelect) {
            console.error('❌ No se encontró el elemento user-select');
            return;
        }

        // Guardar selección actual
        const currentSelection = userSelect.value;

        // Limpiar opciones
        userSelect.innerHTML = '<option value="">Seleccione un Usuario</option>';

        if (users.length === 0) {
            const option = document.createElement('option');
            option.value = '';
            option.textContent = 'No se encontraron usuarios';
            option.disabled = true;
            userSelect.appendChild(option);
            return;
        }

        users.forEach(user => {
            const option = document.createElement('option');
            option.value = user.id;
            
            let optionText = user.full_name || 'Sin nombre';
            optionText += ` (${user.email})`;
            
            // Indicadores de estado
            if (user.is_blocked) {
                optionText += ' - 🔒 Bloqueado';
            } else if (!user.is_active) {
                optionText += ' - ⏸️ Inactivo';
            }
            
            option.textContent = optionText;
            userSelect.appendChild(option);
        });

        // Restaurar selección anterior
        if (currentSelection && userSelect.querySelector(`option[value="${currentSelection}"]`)) {
            userSelect.value = currentSelection;
        }

        console.log(`✅ ${users.length} usuarios cargados en el selector`);
    }

    async loadUserModules(userId) {
        if (!userId) {
            this.hideUserModules();
            return;
        }

        console.log(`🔍 Cargando módulos para usuario: ${userId}`);
        
        try {
            this.showModulesLoading();

            const response = await fetch(`/api/client-admin/user-modules/${userId}`);
            const data = await response.json();

            if (data.success) {
                this.currentUser = data.user;
                this.availableModules = data.modules || [];
                this.displayUserInfo();
                this.displayUserModules();
            } else {
                console.error('❌ Error al cargar módulos:', data.message);
                this.showError('Error al cargar módulos del usuario: ' + data.message);
                this.hideUserModules();
            }
        } catch (error) {
            console.error('❌ Error de red:', error);
            this.showError('Error de conexión al cargar módulos');
            this.hideUserModules();
        } finally {
            this.hideModulesLoading();
        }
    }

    displayUserInfo() {
        const userInfoContainer = document.getElementById('selected-user-info');
        const userName = document.getElementById('user-name');
        const userEmail = document.getElementById('user-email');
        const userRole = document.getElementById('user-role');

        if (userInfoContainer && userName && userEmail && userRole && this.currentUser) {
            userName.textContent = this.currentUser.full_name || 'Sin nombre';
            userEmail.textContent = this.currentUser.email;
            userRole.textContent = `Rol: ${this.currentUser.role}`;
            userInfoContainer.style.display = 'block';
        }
    }

    displayUserModules() {
        const modulesContainer = document.getElementById('user-modules-container');
        if (!modulesContainer) {
            console.error('❌ No se encontró el contenedor de módulos');
            return;
        }

        modulesContainer.innerHTML = '';

        if (this.availableModules.length === 0) {
            modulesContainer.innerHTML = `
                <div class="col-12">
                    <div class="alert alert-info">
                        <i class="fas fa-info-circle me-2"></i>
                        No hay módulos disponibles para este usuario
                    </div>
                </div>
            `;
            return;
        }

        // Agrupar módulos por categoría
        const modulesByCategory = this.groupModulesByCategory(this.availableModules);

        // Crear secciones por categoría
        Object.keys(modulesByCategory).forEach(category => {
            const categorySection = this.createCategorySection(category, modulesByCategory[category]);
            modulesContainer.appendChild(categorySection);
        });

        console.log(`✅ ${this.availableModules.length} módulos mostrados para usuario`);
    }

    groupModulesByCategory(modules) {
        return modules.reduce((groups, module) => {
            const category = module.category || 'general';
            if (!groups[category]) {
                groups[category] = [];
            }
            groups[category].push(module);
            return groups;
        }, {});
    }

    createCategorySection(category, modules) {
        const section = document.createElement('div');
        section.className = 'col-12 mb-4';
        
        const categoryTitle = this.getCategoryDisplayName(category);
        const activeCount = modules.filter(m => m.is_active_for_user).length;
        
        section.innerHTML = `
            <div class="category-header mb-3">
                <h6 class="category-title text-uppercase text-muted fw-bold">
                    <i class="fas fa-folder me-2"></i>${secHtml(categoryTitle)}
                    <span class="badge bg-secondary ms-2">${secHtml(activeCount)}/${modules.length} activos</span>
                </h6>
                <hr class="mt-2">
            </div>
            <div class="row">
                ${modules.map(module => this.createModuleCard(module)).join('')}
            </div>
        `;
        
        return section;
    }

    getCategoryDisplayName(category) {
        const categoryNames = {
            'core': 'Módulos Core',
            'admin': 'Administración',
            'crm': 'CRM',
            'analytics': 'Analíticas',
            'finance': 'Finanzas',
            'operations': 'Operaciones',
            'hr': 'Recursos Humanos',
            'general': 'General'
        };
        
        return categoryNames[category] || category.charAt(0).toUpperCase() + category.slice(1);
    }

    createModuleCard(module) {
        const isAssigned = module.is_assigned_to_user;
        const isActive = module.is_active_for_user;
        const isCore = module.is_core;
        
        // Determinar estado y clases
        let statusBadge = '';
        if (isCore) {
            statusBadge = '<span class="badge bg-primary">Core</span>';
        } else if (isActive) {
            statusBadge = '<span class="badge bg-success">Activo</span>';
        } else if (isAssigned) {
            statusBadge = '<span class="badge bg-warning">Asignado</span>';
        } else {
            statusBadge = '<span class="badge bg-secondary">No asignado</span>';
        }

        return `
            <div class="col-xl-3 col-lg-4 col-md-6 mb-3">
                <div class="card module-card h-100 ${isActive ? 'border-success' : 'border-light'}">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <h6 class="card-title mb-0">
                                <i class="${secHtml(module.icon)} me-2"></i>
                                ${secHtml(module.display_name)}
                            </h6>
                            ${statusBadge}
                        </div>
                        
                        <p class="card-text small text-muted mb-2">
                            ${secHtml(module.description)}
                        </p>
                        
                        <div class="module-meta small mb-3">
                            <span class="badge bg-light text-dark border">${secHtml(module.price_tier)}</span>
                            <span class="badge bg-info text-white">${secHtml(module.category)}</span>
                        </div>

                        <div class="module-actions">
                            ${!isCore ? `
                                <div class="btn-group w-100" role="group">
                                    ${!isAssigned ? `
                                        <button type="button" class="btn btn-success btn-sm" 
                                                onclick="userPermissionsManager.assignModule(${secArg(module.id)})">
                                            <i class="fas fa-plus me-1"></i>Asignar
                                        </button>
                                    ` : ''}
                                    
                                    ${isAssigned && !isActive ? `
                                        <button type="button" class="btn btn-warning btn-sm" 
                                                onclick="userPermissionsManager.activateModule(${secArg(module.id)})">
                                            <i class="fas fa-play me-1"></i>Activar
                                        </button>
                                        <button type="button" class="btn btn-danger btn-sm" 
                                                onclick="userPermissionsManager.unassignModule(${secArg(module.id)})">
                                            <i class="fas fa-times me-1"></i>Quitar
                                        </button>
                                    ` : ''}
                                    
                                    ${isActive ? `
                                        <button type="button" class="btn btn-warning btn-sm" 
                                                onclick="userPermissionsManager.deactivateModule(${secArg(module.id)})">
                                            <i class="fas fa-pause me-1"></i>Pausar
                                        </button>
                                        <button type="button" class="btn btn-danger btn-sm" 
                                                onclick="userPermissionsManager.unassignModule(${secArg(module.id)})">
                                            <i class="fas fa-times me-1"></i>Quitar
                                        </button>
                                    ` : ''}
                                </div>
                            ` : `
                                <span class="badge bg-success">Siempre activo</span>
                            `}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    async assignModule(moduleId) {
        if (!this.currentUser) {
            this.showError('No hay usuario seleccionado');
            return;
        }

        console.log(`➕ Asignando módulo ${moduleId} a usuario ${this.currentUser.id}`);

        try {
            const response = await fetch(`/api/client-admin/user-modules/${this.currentUser.id}/${moduleId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const data = await response.json();

            if (data.success) {
                this.showSuccess(data.message);
                this.loadUserModules(this.currentUser.id);
            } else {
                this.showError(data.message);
            }
        } catch (error) {
            console.error('❌ Error al asignar módulo:', error);
            this.showError('Error de conexión');
        }
    }

    async unassignModule(moduleId) {
        if (!this.currentUser) {
            this.showError('No hay usuario seleccionado');
            return;
        }

        console.log(`➖ Quitando módulo ${moduleId} del usuario ${this.currentUser.id}`);

        try {
            const response = await fetch(`/api/client-admin/user-modules/${this.currentUser.id}/${moduleId}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const data = await response.json();

            if (data.success) {
                this.showSuccess(data.message);
                this.loadUserModules(this.currentUser.id);
            } else {
                this.showError(data.message);
            }
        } catch (error) {
            console.error('❌ Error al quitar módulo:', error);
            this.showError('Error de conexión');
        }
    }

    async activateModule(moduleId) {
        await this.setModuleStatus(moduleId, true, 'activar');
    }

    async deactivateModule(moduleId) {
        await this.setModuleStatus(moduleId, false, 'desactivar');
    }

    async setModuleStatus(moduleId, isActive, action) {
        if (!this.currentUser) {
            this.showError('No hay usuario seleccionado');
            return;
        }

        console.log(`🔧 ${action} módulo ${moduleId} para usuario ${this.currentUser.id}`);

        try {
            const response = await fetch(`/api/client-admin/user-modules/${this.currentUser.id}/${moduleId}/status`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ is_active: isActive })
            });

            const data = await response.json();

            if (data.success) {
                this.showSuccess(data.message);
                this.loadUserModules(this.currentUser.id);
            } else {
                this.showError(data.message);
            }
        } catch (error) {
            console.error(`❌ Error al ${action} módulo:`, error);
            this.showError('Error de conexión');
        }
    }

    // Métodos de UI
    showUserLoading() {
        const userSelect = document.getElementById('user-select');
        if (userSelect) {
            userSelect.disabled = true;
        }
    }

    hideUserLoading() {
        const userSelect = document.getElementById('user-select');
        if (userSelect) {
            userSelect.disabled = false;
        }
    }

    showModulesLoading() {
        const modulesContainer = document.getElementById('user-modules-container');
        if (modulesContainer) {
            modulesContainer.innerHTML = `
                <div class="col-12 text-center py-4">
                    <div class="spinner-border text-primary" role="status">
                        <span class="visually-hidden">Cargando módulos...</span>
                    </div>
                    <p class="mt-2 text-muted">Cargando módulos del usuario...</p>
                </div>
            `;
        }
    }

    hideModulesLoading() {
        // Se reemplaza automáticamente al cargar los módulos
    }

    hideUserModules() {
        const modulesContainer = document.getElementById('user-modules-container');
        const userInfo = document.getElementById('selected-user-info');
        
        if (modulesContainer) modulesContainer.innerHTML = '';
        if (userInfo) userInfo.style.display = 'none';
    }

    showError(message) {
        console.error('❌ Error:', message);
        // Usar tu sistema de notificaciones preferido
        alert('Error: ' + message);
    }

    showSuccess(message) {
        console.log('✅ Éxito:', message);
        // Usar tu sistema de notificaciones preferido
        alert('Éxito: ' + message);
    }
}

// Función global para ser llamada desde el HTML
function loadUserModules(userId) {
    if (window.userPermissionsManager) {
        window.userPermissionsManager.loadUserModules(userId);
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    window.userPermissionsManager = new UserPermissionsManager();
    console.log("🚀 Gestor de permisos por usuario inicializado");
});