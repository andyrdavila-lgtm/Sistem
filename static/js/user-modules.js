// static/js/user-modules.js

class UserModulesManager {
    constructor() {
        this.currentUser = null;
        this.availableModules = [];
        this.userModules = [];
        this.init();
    }

    init() {
        console.log("🔧 Inicializando gestor de módulos de usuario...");
        this.loadUsers();
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Event listener para selección de usuario
        const userSelect = document.getElementById('userSelect');
        if (userSelect) {
            userSelect.addEventListener('change', (e) => {
                this.onUserSelected(e.target.value);
            });
        }

        // Event listener para búsqueda
        const searchInput = document.getElementById('userSearch');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchUsers(e.target.value);
            });
        }

        // Event listener para filtros de estado
        const statusFilter = document.getElementById('statusFilter');
        if (statusFilter) {
            statusFilter.addEventListener('change', (e) => {
                this.loadUsers(e.target.value);
            });
        }
    }

    async loadUsers(statusFilter = 'all') {
        try {
            console.log(`🔍 Cargando usuarios con filtro: ${statusFilter}`);
            
            const response = await fetch(`/api/client-admin/users?status=${statusFilter}`);
            const data = await response.json();

            if (data.success) {
                this.displayUsers(data.users);
            } else {
                console.error('❌ Error al cargar usuarios:', data.message);
                this.showError('Error al cargar usuarios: ' + data.message);
            }
        } catch (error) {
            console.error('❌ Error de red:', error);
            this.showError('Error de conexión al cargar usuarios');
        }
    }

    async searchUsers(searchTerm) {
        try {
            console.log(`🔍 Buscando usuarios: ${searchTerm}`);
            
            const response = await fetch(`/api/client-admin/users?search=${encodeURIComponent(searchTerm)}`);
            const data = await response.json();

            if (data.success) {
                this.displayUsers(data.users);
            } else {
                console.error('❌ Error al buscar usuarios:', data.message);
            }
        } catch (error) {
            console.error('❌ Error de red:', error);
        }
    }

    displayUsers(users) {
        const userSelect = document.getElementById('userSelect');
        const usersContainer = document.getElementById('usersContainer');
        
        if (!userSelect && !usersContainer) {
            console.error('❌ No se encontraron elementos para mostrar usuarios');
            return;
        }

        // Limpiar opciones existentes
        if (userSelect) {
            userSelect.innerHTML = '<option value="">Seleccionar usuario...</option>';
        }

        if (usersContainer) {
            usersContainer.innerHTML = '';
        }

        if (users.length === 0) {
            if (usersContainer) {
                usersContainer.innerHTML = '<div class="col-12"><div class="alert alert-info">No se encontraron usuarios</div></div>';
            }
            return;
        }

        users.forEach(user => {
            // Agregar al select
            if (userSelect) {
                const option = document.createElement('option');
                option.value = user.id;
                option.textContent = `${user.full_name} (${user.email}) - ${user.role}`;
                userSelect.appendChild(option);
            }

            // Agregar al contenedor de tarjetas
            if (usersContainer) {
                const userCard = this.createUserCard(user);
                usersContainer.appendChild(userCard);
            }
        });

        console.log(`✅ ${users.length} usuarios mostrados`);
    }

    createUserCard(user) {
        const col = document.createElement('div');
        col.className = 'col-md-6 col-lg-4 mb-3';
        
        const statusBadge = user.is_blocked ? 
            '<span class="badge bg-danger">Bloqueado</span>' : 
            '<span class="badge bg-success">Activo</span>';

        col.innerHTML = `
            <div class="card user-card h-100" data-user-id="${secHtml(user.id)}">
                <div class="card-body">
                    <h6 class="card-title">${secHtml(user.full_name) || 'Sin nombre'}</h6>
                    <p class="card-text small text-muted mb-1">${secHtml(user.email)}</p>
                    <p class="card-text small mb-1">
                        <strong>Rol:</strong> ${secHtml(user.role)}
                    </p>
                    <p class="card-text small mb-2">
                        <strong>Estado:</strong> ${statusBadge}
                    </p>
                    <button class="btn btn-primary btn-sm select-user-btn" 
                            onclick="userModulesManager.selectUser(${secArg(user.id)})">
                        Seleccionar
                    </button>
                </div>
            </div>
        `;
        
        return col;
    }

    selectUser(userId) {
        console.log(`👤 Usuario seleccionado: ${userId}`);
        const userSelect = document.getElementById('userSelect');
        if (userSelect) {
            userSelect.value = userId;
        }
        this.onUserSelected(userId);
    }

    async onUserSelected(userId) {
        if (!userId) {
            this.hideUserModules();
            return;
        }

        console.log(`🔍 Cargando módulos para usuario: ${userId}`);
        
        try {
            // Mostrar loading
            this.showLoading();

            // Cargar módulos del usuario
            const response = await fetch(`/api/client-admin/user-modules/${userId}`);
            const data = await response.json();

            if (data.success) {
                this.currentUser = data.user;
                this.availableModules = data.modules || [];
                this.displayUserModules();
            } else {
                console.error('❌ Error al cargar módulos:', data.message);
                this.showError('Error al cargar módulos del usuario: ' + data.message);
            }
        } catch (error) {
            console.error('❌ Error de red:', error);
            this.showError('Error de conexión al cargar módulos');
        } finally {
            this.hideLoading();
        }
    }

    displayUserModules() {
        const modulesContainer = document.getElementById('userModulesContainer');
        const userInfo = document.getElementById('selectedUserInfo');
        
        if (!modulesContainer) {
            console.error('❌ No se encontró el contenedor de módulos');
            return;
        }

        // Actualizar información del usuario seleccionado
        if (userInfo && this.currentUser) {
            userInfo.innerHTML = `
                <h5>Módulos de: ${secHtml(this.currentUser.full_name)}</h5>
                <p class="text-muted">${secHtml(this.currentUser.email)}</p>
            `;
        }

        // Limpiar contenedor
        modulesContainer.innerHTML = '';

        if (this.availableModules.length === 0) {
            modulesContainer.innerHTML = `
                <div class="col-12">
                    <div class="alert alert-info">
                        No hay módulos disponibles para este usuario
                    </div>
                </div>
            `;
            return;
        }

        // Agrupar módulos por categoría
        const modulesByCategory = this.groupModulesByCategory(this.availableModules);

        // Crear HTML para cada categoría
        Object.keys(modulesByCategory).forEach(category => {
            const categorySection = this.createCategorySection(category, modulesByCategory[category]);
            modulesContainer.appendChild(categorySection);
        });

        console.log(`✅ ${this.availableModules.length} módulos mostrados para usuario ${this.currentUser.id}`);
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
        section.className = 'category-section mb-4';
        
        const categoryTitle = this.getCategoryDisplayName(category);
        
        section.innerHTML = `
            <div class="category-header mb-3">
                <h6 class="category-title text-uppercase text-muted fw-bold">
                    <i class="fas fa-folder me-2"></i>${secHtml(categoryTitle)}
                </h6>
                <hr>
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
        
        return categoryNames[category] || category;
    }

    createModuleCard(module) {
        const isActive = module.is_active && module.is_assigned;
        const isCore = module.is_core;
        const canToggle = !isCore; // No se pueden desactivar módulos core
        
        return `
            <div class="col-md-6 col-lg-4 mb-3">
                <div class="card module-card h-100 ${isActive ? 'border-success' : 'border-light'}">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <h6 class="card-title mb-0">
                                <i class="${secHtml(module.icon)} me-2"></i>
                                ${secHtml(module.display_name)}
                            </h6>
                            ${isCore ? '<span class="badge bg-primary">Core</span>' : ''}
                        </div>
                        
                        <p class="card-text small text-muted mb-2">
                            ${secHtml(module.description)}
                        </p>
                        
                        <div class="module-meta small mb-3">
                            <span class="badge bg-secondary">${secHtml(module.price_tier)}</span>
                            <span class="badge bg-info">${secHtml(module.category)}</span>
                        </div>

                        <div class="module-actions">
                            ${canToggle ? `
                                <div class="form-check form-switch">
                                    <input class="form-check-input module-toggle" 
                                           type="checkbox" 
                                           ${isActive ? 'checked' : ''}
                                           data-module-id="${secHtml(module.id)}"
                                           onchange="userModulesManager.toggleModule(${secArg(module.id)}, this.checked)">
                                    <label class="form-check-label small">
                                        ${isActive ? 'Activado' : 'Desactivado'}
                                    </label>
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

    async toggleModule(moduleId, isActive) {
        if (!this.currentUser) {
            this.showError('No hay usuario seleccionado');
            return;
        }

        console.log(`🔧 ${isActive ? 'Activando' : 'Desactivando'} módulo ${moduleId} para usuario ${this.currentUser.id}`);

        try {
            const method = isActive ? 'POST' : 'DELETE';
            const response = await fetch(`/api/client-admin/user-modules/${this.currentUser.id}/${moduleId}`, {
                method: method,
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const data = await response.json();

            if (data.success) {
                this.showSuccess(data.message);
                // Recargar módulos para actualizar estado
                this.onUserSelected(this.currentUser.id);
            } else {
                this.showError(data.message);
                // Revertir el toggle
                const toggle = document.querySelector(`.module-toggle[data-module-id="${moduleId}"]`);
                if (toggle) {
                    toggle.checked = !isActive;
                }
            }
        } catch (error) {
            console.error('❌ Error al cambiar estado del módulo:', error);
            this.showError('Error de conexión');
            // Revertir el toggle
            const toggle = document.querySelector(`.module-toggle[data-module-id="${moduleId}"]`);
            if (toggle) {
                toggle.checked = !isActive;
            }
        }
    }

    hideUserModules() {
        const modulesContainer = document.getElementById('userModulesContainer');
        const userInfo = document.getElementById('selectedUserInfo');
        
        if (modulesContainer) modulesContainer.innerHTML = '';
        if (userInfo) userInfo.innerHTML = '<h5>Selecciona un usuario para ver sus módulos</h5>';
    }

    showLoading() {
        const modulesContainer = document.getElementById('userModulesContainer');
        if (modulesContainer) {
            modulesContainer.innerHTML = `
                <div class="col-12 text-center">
                    <div class="spinner-border text-primary" role="status">
                        <span class="visually-hidden">Cargando...</span>
                    </div>
                    <p class="mt-2">Cargando módulos...</p>
                </div>
            `;
        }
    }

    hideLoading() {
        // El loading se reemplaza cuando se cargan los módulos
    }

    showError(message) {
        // Implementar notificación de error
        console.error('❌ Error:', message);
        alert('Error: ' + message); // Reemplazar con tu sistema de notificaciones
    }

    showSuccess(message) {
        // Implementar notificación de éxito
        console.log('✅ Éxito:', message);
        alert('Éxito: ' + message); // Reemplazar con tu sistema de notificaciones
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    window.userModulesManager = new UserModulesManager();
    console.log("🚀 Gestor de módulos de usuario inicializado");
});