// recetas_inventario.js - VERSIÓN CON FILTRADO POR CLIENT_ID COMPLETAMENTE CORREGIDO

// =============================================
// VARIABLES GLOBALES Y ESTADO DE LA APLICACIÓN
// =============================================

let products = [];
let recipes = [];
let rawMaterials = [];
let currentRecipeIngredients = [];
let editingRecipeId = null;
let inventoryHistory = [];
let currentClientId = null; // ❌ QUITAR VALOR POR DEFECTO

// =============================================
// INICIALIZACIÓN DE LA APLICACIÓN
// =============================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Inicializando módulo de Recetas e Inventario...');
    
    // ✅ MEJORADO: Obtener client_id de múltiples fuentes
    getCurrentClientId()
        .then(clientId => {
            if (clientId) {
                currentClientId = clientId;
                console.log(`🔑 Client ID establecido: ${currentClientId}`);
                initializeApp();
            } else {
                console.error('❌ No se pudo obtener el client_id. Usuario no autenticado.');
                showNotification('Error: No se pudo identificar su cliente. Por favor, inicie sesión nuevamente.', 'error');
                // Redirigir al login después de 3 segundos
                setTimeout(() => {
                    window.location.href = '/login';
                }, 3000);
            }
        })
        .catch(error => {
            console.error('❌ Error obteniendo client_id:', error);
            showNotification('Error de autenticación. Por favor, inicie sesión.', 'error');
        });
});

// ✅ NUEVA FUNCIÓN: Obtener client_id del usuario autenticado
async function getCurrentClientId() {
    try {
        // 1. Intentar del localStorage/sessionStorage
        let clientId = localStorage.getItem('currentClientId') || 
                       sessionStorage.getItem('currentClientId');
        
        if (clientId) {
            console.log(`📱 Client ID encontrado en storage: ${clientId}`);
            return parseInt(clientId);
        }
        
        // 2. Intentar de una variable global (si existe)
        if (window.currentUser && window.currentUser.client_id) {
            console.log(`👤 Client ID encontrado en window.currentUser: ${window.currentUser.client_id}`);
            localStorage.setItem('currentClientId', window.currentUser.client_id);
            return window.currentUser.client_id;
        }
        
        // 3. Intentar de una cookie (si existe)
        const cookies = document.cookie.split(';').reduce((acc, cookie) => {
            const [key, value] = cookie.trim().split('=');
            acc[key] = value;
            return acc;
        }, {});
        
        if (cookies.client_id) {
            console.log(`🍪 Client ID encontrado en cookies: ${cookies.client_id}`);
            localStorage.setItem('currentClientId', cookies.client_id);
            return parseInt(cookies.client_id);
        }
        
        // 4. Intentar de la API (endpoint de perfil de usuario)
        console.log('🔍 Intentando obtener client_id desde API...');
        const result = await apiCall('/api/user/profile');
        
        if (result.success && result.user && result.user.client_id) {
            const clientId = result.user.client_id;
            console.log(`🌐 Client ID obtenido desde API: ${clientId}`);
            
            // Guardar en localStorage para futuras peticiones
            localStorage.setItem('currentClientId', clientId);
            localStorage.setItem('currentUser', JSON.stringify(result.user));
            
            return clientId;
        }
        
        // 5. Último recurso: verificar si hay un usuario en la sesión
        const authResult = await apiCall('/api/auth/check');
        if (authResult.success && authResult.user && authResult.user.client_id) {
            const clientId = authResult.user.client_id;
            console.log(`🔐 Client ID obtenido desde auth check: ${clientId}`);
            localStorage.setItem('currentClientId', clientId);
            return clientId;
        }
        
        console.error('❌ No se pudo obtener client_id de ninguna fuente');
        return null;
        
    } catch (error) {
        console.error('❌ Error en getCurrentClientId:', error);
        return null;
    }
}

// ✅ FUNCIÓN AUXILIAR: Verificar permisos de usuario
async function checkUserPermissions() {
    try {
        if (!currentClientId) {
            throw new Error('No se ha establecido client_id');
        }
        
        console.log(`🔐 Verificando permisos para cliente: ${currentClientId}`);
        
        // Puedes agregar aquí validaciones adicionales si es necesario
        return true;
        
    } catch (error) {
        console.error('❌ Error verificando permisos:', error);
        showNotification('Error de permisos. Contacte al administrador.', 'error');
        return false;
    }
}

async function initializeApp() {
    try {
        // Verificar permisos antes de cargar datos
        const hasPermission = await checkUserPermissions();
        if (!hasPermission) {
            return;
        }
        
        console.log(`✅ Inicializando aplicación para cliente: ${currentClientId}`);
        
        // Cargar todos los datos iniciales
        await loadProducts();
        await loadRecipes();
        await loadInventoryHistory();
        
        setupEventListeners();
        updateStatistics();
        updateStockAlerts();
        
        console.log('✅ Aplicación inicializada correctamente');
        
        // Mostrar info del cliente en la interfaz
        showClientInfo();
        
    } catch (error) {
        console.error('❌ Error al inicializar la aplicación:', error);
        showNotification('Error al cargar los datos iniciales: ' + error.message, 'error');
    }
}

// ✅ NUEVA FUNCIÓN: Mostrar información del cliente
function showClientInfo() {
    const clientInfoElement = document.getElementById('client-info');
    if (clientInfoElement) {
        clientInfoElement.innerHTML = `
            <div class="client-badge">
                <i class="fas fa-user-tag"></i>
                <span>Cliente ID: ${currentClientId}</span>
            </div>
        `;
    }
    
    // También actualizar título de página
    const pageTitle = document.getElementById('page-title');
    if (pageTitle) {
        pageTitle.textContent = `Recetas e Inventario - Cliente ${currentClientId}`;
    }
}

// =============================================
// FUNCIONES API CALL MEJORADAS
// =============================================

async function apiCall(url, options = {}) {
    try {
        console.log(`📡 API Call: ${url}`, options.method || 'GET');
        
        const response = await fetch(url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`❌ API Error ${response.status} para ${url}:`, errorText);
            
            let errorMessage = `Error HTTP ${response.status}`;
            try {
                const errorJson = JSON.parse(errorText);
                if (errorJson.message) {
                    errorMessage = errorJson.message;
                }
                return { 
                    success: false, 
                    status: response.status,
                    message: errorMessage,
                    error: errorJson
                };
            } catch (e) {
                return { 
                    success: false, 
                    status: response.status,
                    message: errorText || 'Error desconocido',
                    rawError: errorText
                };
            }
        }

        const result = await response.json();
        return result;
        
    } catch (error) {
        console.error(`❌ Error de red en API call ${url}:`, error);
        return {
            success: false,
            message: 'Error de conexión: ' + error.message
        };
    }
}

// =============================================
// CARGA DE DATOS DESDE LAS APIS
// =============================================

async function loadProducts() {
    try {
        // ✅ VERIFICAR que tenemos client_id
        if (!currentClientId) {
            console.error('❌ Error: currentClientId no está definido');
            showNotification('Error: No se pudo identificar el cliente', 'error');
            return [];
        }
        
        console.log('📦 Cargando productos...');
        console.log(`👤 Filtro activo: Solo productos del cliente ${currentClientId}`);
        
        const result = await apiCall('/api/products/with-materia-prima');
        
        if (result.success && result.products) {
            // ✅ FILTRAR POR CLIENT_ID - Solo productos del cliente actual
            const allProducts = result.products || [];
            
            // Filtrar productos del cliente actual
            products = allProducts.filter(p => p.client_id === currentClientId);
            
            if (products.length === 0) {
                console.log('⚠️  No se encontraron productos para este cliente');
                console.log(`ℹ️  Total productos recibidos: ${allProducts.length}`);
                console.log(`ℹ️  Client IDs encontrados: ${[...new Set(allProducts.map(p => p.client_id))]}`);
                
                // Mostrar mensaje al usuario
                showNotification(`No se encontraron productos para su cliente (ID: ${currentClientId}). Contacte al administrador si cree que esto es un error.`, 'warning');
            }
            
            // ✅ FILTRO CORREGIDO - Solo productos con categoría EXPLÍCITA de materia prima
            rawMaterials = products.filter(p => {
                const categoryName = (p.category || '').toLowerCase().trim();
                
                // Solo productos con categoría EXPLÍCITA de materia prima
                const isRawMaterial = 
                    categoryName === 'materia prima' ||
                    categoryName.includes('materia prima') ||
                    categoryName === 'materia' ||
                    (categoryName.includes('materia') && categoryName.includes('prima'));
                
                // EXCLUIR productos de COMIDA y BEBIDAS explícitamente
                const isFoodOrDrink = 
                    categoryName.includes('comida') ||
                    categoryName.includes('bebida') ||
                    categoryName.includes('bebidas') ||
                    categoryName.includes('plato') ||
                    categoryName.includes('menu');
                
                return isRawMaterial && !isFoodOrDrink;
            });
            
            // ✅ FILTRAR MATERIAS PRIMAS POR CLIENT_ID TAMBIÉN (seguridad adicional)
            rawMaterials = rawMaterials.filter(rm => rm.client_id === currentClientId);
            
            console.log(`✅ Productos cargados (filtrados por cliente ${currentClientId}): ${products.length}/${allProducts.length}`);
            console.log(`✅ Materias primas identificadas (del cliente ${currentClientId}): ${rawMaterials.length}`);
            
            // Mostrar debug de productos filtrados
            console.log('📊 Debug productos filtrados (primeros 10):');
            products.slice(0, Math.min(10, products.length)).forEach((p, i) => {
                const isRawMaterial = rawMaterials.some(rm => rm.id === p.id);
                console.log(`  ${i+1}. ID: ${p.id}, Cliente: ${p.client_id}, Nombre: "${p.name}", Categoría: "${p.category}", ¿Es MP?: ${isRawMaterial ? 'SÍ' : 'NO'}`);
            });
            
            // Mostrar advertencia si hay productos de otros clientes
            const otherClientProducts = allProducts.filter(p => p.client_id !== currentClientId);
            if (otherClientProducts.length > 0) {
                console.log(`⚠️  Se omitieron ${otherClientProducts.length} productos de otros clientes`);
                const otherClients = [...new Set(otherClientProducts.map(p => p.client_id))];
                console.log(`   Clientes omitidos: ${otherClients.join(', ')}`);
            }
            
            updateProductSelectors();
            updateInventoryTable();
            
            return products;
        } else {
            console.error('❌ Error en la respuesta de productos:', result.message);
            showNotification('Error al cargar productos: ' + (result.message || 'Error desconocido'), 'error');
            
            // NO crear datos de emergencia
            products = [];
            rawMaterials = [];
            updateProductSelectors();
            updateInventoryTable();
            
            return products;
        }
        
    } catch (error) {
        console.error('❌ Error al cargar productos:', error);
        showNotification('Error al cargar productos: ' + error.message, 'error');
        
        // NO crear datos de emergencia
        products = [];
        rawMaterials = [];
        updateProductSelectors();
        updateInventoryTable();
        
        return products;
    }
}

async function loadRecipes() {
    try {
        // ✅ VERIFICAR que tenemos client_id
        if (!currentClientId) {
            console.error('❌ Error: currentClientId no está definido en loadRecipes');
            return [];
        }
        
        console.log('📋 Cargando recetas...');
        
        const result = await apiCall('/api/recipes');
        
        if (result.success && result.recipes) {
            // ✅ FILTRAR RECETAS POR CLIENT_ID
            const allRecipes = result.recipes || [];
            
            // Asumimos que las recetas tienen client_id o están asociadas a productos del cliente
            // Si no hay client_id en las recetas, usamos los productos filtrados
            const filteredRecipeIds = products.map(p => p.id);
            
            recipes = allRecipes.filter(recipe => {
                // Si la receta tiene client_id, filtrar por eso
                if (recipe.client_id !== undefined) {
                    return recipe.client_id === currentClientId;
                }
                // Si no, filtrar por si el producto asociado está en nuestros productos filtrados
                return filteredRecipeIds.includes(recipe.product_id);
            });
            
            console.log(`✅ Recetas cargadas desde API (filtradas): ${recipes.length}/${allRecipes.length}`);
            
            // Guardar en localStorage como respaldo
            localStorage.setItem('recipes_backup', JSON.stringify(recipes));
            
            updateRecipesTable();
            
            return recipes;
            
        } else {
            console.warn('⚠️  No se pudieron cargar recetas de la API:', result.message);
            
            // Intentar cargar de localStorage
            const savedRecipes = localStorage.getItem('recipes_backup');
            if (savedRecipes) {
                try {
                    recipes = JSON.parse(savedRecipes);
                    console.log(`✅ Recetas cargadas desde localStorage: ${recipes.length}`);
                } catch (parseError) {
                    console.error('❌ Error parseando recetas de localStorage:', parseError);
                    recipes = [];
                }
            } else {
                console.log('ℹ️  No hay recetas guardadas localmente');
                recipes = [];
            }
            
            updateRecipesTable();
            
            return recipes;
        }
        
    } catch (error) {
        console.error('❌ Error al cargar recetas:', error);
        showNotification('Error al cargar recetas: ' + error.message, 'error');
        
        recipes = [];
        updateRecipesTable();
        
        return recipes;
    }
}

async function loadInventoryHistory() {
    try {
        // ✅ VERIFICAR que tenemos client_id
        if (!currentClientId) {
            console.error('❌ Error: currentClientId no está definido en loadInventoryHistory');
            return [];
        }
        
        console.log('📊 Cargando historial...');
        
        const result = await apiCall('/api/inventory/history');
        
        if (result.success && result.history) {
            // ✅ FILTRAR HISTORIAL POR CLIENT_ID
            const allHistory = result.history || [];
            
            // Filtrar historial por productos del cliente actual
            const productIds = products.map(p => p.id);
            inventoryHistory = allHistory.filter(record => 
                productIds.includes(record.product_id)
            );
            
            console.log(`✅ Historial cargado (filtrado): ${inventoryHistory.length}/${allHistory.length} registros`);
        } else {
            console.log('ℹ️  No hay historial disponible');
            inventoryHistory = [];
        }
        
        updateHistoryTable();
        return inventoryHistory;
        
    } catch (error) {
        console.error('❌ Error cargando historial:', error);
        inventoryHistory = [];
        updateHistoryTable();
        return inventoryHistory;
    }
}

// =============================================
// CONFIGURACIÓN DE EVENT LISTENERS
// =============================================

function setupEventListeners() {
    console.log('🔧 Configurando event listeners...');
    
    // Formulario de recetas
    const recipeForm = document.getElementById('recipe-form');
    if (recipeForm) {
        recipeForm.addEventListener('submit', saveRecipe);
    }
    
    // Botón para agregar ingredientes
    const addIngredientBtn = document.getElementById('add-recipe-ingredient');
    if (addIngredientBtn) {
        addIngredientBtn.addEventListener('click', openIngredientModal);
    }
    
    // Formulario de ingrediente
    const ingredientForm = document.getElementById('ingredient-form');
    if (ingredientForm) {
        ingredientForm.addEventListener('submit', function(e) {
            e.preventDefault();
            addIngredient();
        });
    }
    
    // Formulario de inventario
    const inventoryForm = document.getElementById('inventory-form');
    if (inventoryForm) {
        inventoryForm.addEventListener('submit', saveInventoryProduct);
    }
    
    // Botón de ajuste de inventario
    const adjustInventoryBtn = document.getElementById('adjust-inventory-btn');
    if (adjustInventoryBtn) {
        adjustInventoryBtn.addEventListener('click', adjustInventory);
    }
    
    // Botón de simular venta
    const simulateSaleBtn = document.getElementById('simulate-sale-btn');
    if (simulateSaleBtn) {
        simulateSaleBtn.addEventListener('click', simulateSale);
    }
    
    // Botón para recargar recetas
    const reloadRecipesBtn = document.getElementById('reload-recipes-btn');
    if (reloadRecipesBtn) {
        reloadRecipesBtn.addEventListener('click', async function() {
            console.log('🔄 Recargando recetas...');
            showNotification('Recargando recetas...', 'info');
            await loadRecipes();
        });
    }
    
    // Botón para recargar productos
    const reloadProductsBtn = document.getElementById('reload-products-btn');
    if (reloadProductsBtn) {
        reloadProductsBtn.addEventListener('click', async function() {
            console.log('🔄 Recargando productos...');
            showNotification('Recargando productos...', 'info');
            await loadProducts();
        });
    }
    
    // Botón para debug
    const debugBtn = document.getElementById('debug-btn');
    if (debugBtn) {
        debugBtn.addEventListener('click', async function() {
            console.log('🐛 Ejecutando diagnóstico...');
            showNotification('Ejecutando diagnóstico del sistema...', 'info');
            await runDiagnostic();
        });
    }
    
    // Botón para cambiar cliente (solo para debugging)
    const clientDebugBtn = document.getElementById('client-debug-btn');
    if (clientDebugBtn) {
        clientDebugBtn.addEventListener('click', function() {
            const newClientId = prompt('Ingrese el nuevo client_id (actual: ' + currentClientId + '):', currentClientId);
            if (newClientId && !isNaN(newClientId)) {
                currentClientId = parseInt(newClientId);
                localStorage.setItem('currentClientId', currentClientId);
                showNotification(`Client ID cambiado a: ${currentClientId}. Recargando...`, 'info');
                setTimeout(() => location.reload(), 1000);
            }
        });
    }
    
    // Configurar cierre de modal
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            closeIngredientModal();
        }
    });
    
    document.addEventListener('click', function(e) {
        const modal = document.getElementById('ingredientModal');
        if (e.target === modal) {
            closeIngredientModal();
        }
    });
    
    console.log('✅ Event listeners configurados correctamente');
}

async function runDiagnostic() {
    try {
        console.log('🔍 Ejecutando diagnóstico...');
        
        // Mostrar estado actual
        console.log('📊 ESTADO ACTUAL DEL SISTEMA:');
        console.log(`  Client ID actual: ${currentClientId}`);
        console.log(`  Total productos: ${products.length}`);
        console.log(`  Materias primas: ${rawMaterials.length}`);
        console.log(`  Productos finales: ${products.length - rawMaterials.length}`);
        console.log(`  Recetas: ${recipes.length}`);
        console.log(`  Historial: ${inventoryHistory.length}`);
        
        // Verificar que todos los productos sean del cliente actual
        const wrongClientProducts = products.filter(p => p.client_id !== currentClientId);
        if (wrongClientProducts.length > 0) {
            console.error('❌ ERROR: Hay productos de otros clientes en la lista:');
            wrongClientProducts.forEach(p => {
                console.error(`    ID: ${p.id}, Nombre: "${p.name}", Cliente: ${p.client_id}, Categoría: "${p.category}"`);
            });
        } else {
            console.log('✅ Todos los productos son del cliente actual');
        }
        
        // Verificar materias primas
        const wrongClientRawMaterials = rawMaterials.filter(rm => rm.client_id !== currentClientId);
        if (wrongClientRawMaterials.length > 0) {
            console.error('❌ ERROR: Hay materias primas de otros clientes:');
            wrongClientRawMaterials.forEach(rm => {
                console.error(`    ID: ${rm.id}, Nombre: "${rm.name}", Cliente: ${rm.client_id}`);
            });
        } else {
            console.log('✅ Todas las materias primas son del cliente actual');
        }
        
        // Mostrar productos finales disponibles
        const rawMaterialIds = rawMaterials.map(rm => rm.id);
        const finalProducts = products.filter(p => !rawMaterialIds.includes(p.id));
        
        console.log('📊 PRODUCTOS FINALES DISPONIBLES PARA ESTE CLIENTE:');
        if (finalProducts.length === 0) {
            console.log('   No hay productos finales disponibles');
        } else {
            finalProducts.forEach(p => {
                console.log(`  ID: ${p.id}, Cliente: ${p.client_id}, Nombre: "${p.name}", Categoría: "${p.category}"`);
            });
        }
        
        // Mostrar categorías únicas
        const categories = [...new Set(products.map(p => p.category))];
        console.log('📊 CATEGORÍAS ÚNICAS:');
        categories.forEach(cat => {
            const count = products.filter(p => p.category === cat).length;
            const mpCount = rawMaterials.filter(p => p.category === cat).length;
            console.log(`  "${cat}": ${count} productos (${mpCount} materias primas)`);
        });
        
        showNotification('Diagnóstico completado. Ver consola para detalles.', 'success');
        
    } catch (error) {
        console.error('❌ Error en diagnóstico:', error);
        showNotification('Error en diagnóstico: ' + error.message, 'error');
    }
}

// =============================================
// GESTIÓN DE RECETAS
// =============================================

function openIngredientModal() {
    console.log('➕ Abriendo modal de ingredientes...');
    const modal = document.getElementById('ingredientModal');
    if (modal) {
        modal.style.display = 'flex';
        document.getElementById('ingredient-material').focus();
    }
}

function closeIngredientModal() {
    console.log('✖️ Cerrando modal de ingredientes...');
    const modal = document.getElementById('ingredientModal');
    if (modal) {
        modal.style.display = 'none';
    }
    const ingredientForm = document.getElementById('ingredient-form');
    if (ingredientForm) {
        ingredientForm.reset();
    }
}

function addIngredient() {
    const materialSelect = document.getElementById('ingredient-material');
    const quantityInput = document.getElementById('ingredient-quantity');
    const unitSelect = document.getElementById('ingredient-unit');
    
    if (!materialSelect || !quantityInput || !unitSelect) {
        showNotification('Error: Elementos del formulario no encontrados', 'error');
        return;
    }
    
    const materialId = parseInt(materialSelect.value);
    const quantity = parseFloat(quantityInput.value);
    const unit = unitSelect.value;
    
    // Validaciones
    if (!materialId || isNaN(materialId)) {
        showNotification('Por favor seleccione una materia prima', 'warning');
        materialSelect.focus();
        return;
    }
    
    if (isNaN(quantity) || quantity <= 0) {
        showNotification('Por favor ingrese una cantidad válida', 'warning');
        quantityInput.focus();
        return;
    }
    
    const material = rawMaterials.find(mp => mp.id === materialId);
    if (!material) {
        showNotification('Materia prima no encontrada', 'error');
        return;
    }
    
    // Verificar si el ingrediente ya existe
    const existingIndex = currentRecipeIngredients.findIndex(
        ing => ing.materialId === materialId
    );
    
    if (existingIndex !== -1) {
        if (confirm('Este ingrediente ya está en la receta. ¿Desea actualizar la cantidad?')) {
            currentRecipeIngredients[existingIndex] = {
                materialId: materialId,
                name: material.name,
                quantity: quantity,
                unit: unit
            };
        } else {
            return;
        }
    } else {
        // Agregar nuevo ingrediente
        currentRecipeIngredients.push({
            materialId: materialId,
            name: material.name,
            quantity: quantity,
            unit: unit
        });
    }
    
    // Actualizar la visualización
    updateIngredientsList();
    
    // Cerrar el modal y limpiar
    closeIngredientModal();
    
    showNotification('✅ Ingrediente agregado correctamente', 'success');
}

function updateIngredientsList() {
    const container = document.getElementById('recipe-ingredients-list');
    if (!container) return;
    
    if (currentRecipeIngredients.length === 0) {
        container.innerHTML = '<p class="empty-state">No hay ingredientes agregados.</p>';
        return;
    }
    
    let html = `
        <div class="ingredients-list">
            <div class="ingredients-header">
                <span>Materia Prima</span>
                <span>Cantidad</span>
                <span>Unidad</span>
                <span>Acciones</span>
            </div>
    `;
    
    currentRecipeIngredients.forEach((ing, index) => {
        html += `
            <div class="ingredient-item">
                <span>${ing.name}</span>
                <span>${ing.quantity}</span>
                <span>${ing.unit}</span>
                <div class="ingredient-actions">
                    <button type="button" class="btn-icon" onclick="editIngredient(${index})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button type="button" class="btn-icon danger" onclick="removeIngredient(${index})" title="Eliminar">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    container.innerHTML = html;
}

function editIngredient(index) {
    if (index < 0 || index >= currentRecipeIngredients.length) return;
    
    const ingredient = currentRecipeIngredients[index];
    
    // Llenar el modal con los datos del ingrediente
    const materialSelect = document.getElementById('ingredient-material');
    const quantityInput = document.getElementById('ingredient-quantity');
    const unitSelect = document.getElementById('ingredient-unit');
    
    if (materialSelect && quantityInput && unitSelect) {
        materialSelect.value = ingredient.materialId;
        quantityInput.value = ingredient.quantity;
        unitSelect.value = ingredient.unit;
        
        // Eliminar el ingrediente actual para reemplazarlo
        currentRecipeIngredients.splice(index, 1);
        
        // Abrir el modal
        openIngredientModal();
        
        showNotification('✏️ Editando ingrediente...', 'info');
    }
}

function removeIngredient(index) {
    if (index < 0 || index >= currentRecipeIngredients.length) return;
    
    const ingredient = currentRecipeIngredients[index];
    
    if (confirm(`¿Está seguro de que desea eliminar ${ingredient.name} de la receta?`)) {
        currentRecipeIngredients.splice(index, 1);
        updateIngredientsList();
        showNotification('🗑️ Ingrediente eliminado', 'success');
    }
}

async function saveRecipe(e) {
    e.preventDefault();
    console.log('💾 Guardando receta...');
    
    const productSelect = document.getElementById('recipe-product-select');
    const chefInput = document.getElementById('recipe-chef');
    const prepTimeInput = document.getElementById('recipe-prep-time');
    
    if (!productSelect) {
        showNotification('Error: Formulario incompleto', 'error');
        return;
    }
    
    const productId = parseInt(productSelect.value);
    const chef = chefInput ? chefInput.value.trim() : '';
    const prepTime = prepTimeInput ? parseInt(prepTimeInput.value) : 0;
    
    // Validaciones
    if (!productId || isNaN(productId)) {
        showNotification('Por favor seleccione un producto', 'warning');
        productSelect.focus();
        return;
    }
    
    if (currentRecipeIngredients.length === 0) {
        showNotification('Debe agregar al menos un ingrediente a la receta', 'warning');
        return;
    }
    
    try {
        // Buscar producto para obtener su nombre
        const rawMaterialIds = rawMaterials.map(rm => rm.id);
        const finalProducts = products.filter(p => !rawMaterialIds.includes(p.id));
        const product = finalProducts.find(p => p.id === productId);
        const productName = product ? product.name : `Producto ${productId}`;
        
        // Preparar datos para la API
        const recipeData = {
            product_id: productId,
            client_id: currentClientId, // ✅ Incluir client_id en la petición
            chef: chef,
            prep_time: prepTime,
            ingredients: currentRecipeIngredients.map(ing => ({
                ingredient_id: ing.materialId,
                quantity: ing.quantity,
                unit: ing.unit
            }))
        };
        
        console.log('📤 Enviando receta a API:', recipeData);
        
        // Intentar guardar en la API
        const result = await apiCall('/api/recipes', {
            method: 'POST',
            body: JSON.stringify(recipeData)
        });
        
        if (result.success) {
            showNotification('✅ Receta guardada en el servidor', 'success');
            
            // Recargar recetas para obtener la versión actualizada
            await loadRecipes();
            
        } else {
            console.error('❌ Error al guardar receta en API:', result.message);
            
            // Guardar localmente
            const existingIndex = recipes.findIndex(r => r.product_id === productId);
            const newRecipe = {
                id: productId,
                product_id: productId,
                client_id: currentClientId, // ✅ Incluir client_id localmente
                product_name: productName,
                name: productName,
                chef: chef,
                prep_time: prepTime,
                ingredients: [...currentRecipeIngredients],
                created_at: new Date().toISOString()
            };
            
            if (existingIndex !== -1) {
                recipes[existingIndex] = newRecipe;
                showNotification('✅ Receta actualizada localmente', 'info');
            } else {
                recipes.push(newRecipe);
                showNotification('✅ Receta creada localmente', 'info');
            }
            
            // Guardar en localStorage como respaldo
            localStorage.setItem('recipes_backup', JSON.stringify(recipes));
            
            // Actualizar tabla
            updateRecipesTable();
            updateStatistics();
        }
        
        // Limpiar formulario
        clearRecipeForm();
        
    } catch (error) {
        console.error('❌ Error al guardar receta:', error);
        showNotification('Error al guardar la receta: ' + error.message, 'error');
    }
}

function editRecipe(recipeId) {
    console.log(`✏️ Editando receta ID: ${recipeId}`);
    
    // Buscar receta por ID o product_id
    const recipe = recipes.find(r => r.id === recipeId || r.product_id === recipeId);
    
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }
    
    // Llenar formulario con datos de la receta
    const productSelect = document.getElementById('recipe-product-select');
    const chefInput = document.getElementById('recipe-chef');
    const prepTimeInput = document.getElementById('recipe-prep-time');
    
    if (productSelect) {
        productSelect.value = recipe.product_id || '';
        
        if (chefInput) chefInput.value = recipe.chef || '';
        if (prepTimeInput) prepTimeInput.value = recipe.prep_time || '';
        
        // Cargar ingredientes
        currentRecipeIngredients = [...recipe.ingredients];
        updateIngredientsList();
        
        // Configurar para edición
        editingRecipeId = recipe.id || recipe.product_id;
        
        // Cambiar texto del botón
        const submitBtn = document.querySelector('#recipe-form .btn-primary');
        if (submitBtn) {
            submitBtn.innerHTML = '<i class="fas fa-save"></i> Actualizar Receta';
        }
        
        // Scroll al formulario
        const formContainer = document.querySelector('.form-container');
        if (formContainer) {
            formContainer.scrollIntoView({ behavior: 'smooth' });
        }
        
        showNotification(`✏️ Editando receta: ${recipe.name}`, 'info');
    }
}

async function deleteRecipe(recipeId) {
    // Buscar receta por ID o product_id
    const recipe = recipes.find(r => r.id === recipeId || r.product_id === recipeId);
    
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }
    
    const recipeName = recipe.name || recipe.product_name || `Producto ${recipe.product_id}`;
    
    if (confirm(`¿Está seguro de que desea eliminar la receta "${recipeName}"?`)) {
        try {
            // Intentar eliminar de la API
            const result = await apiCall(`/api/recipes/${recipe.product_id || recipeId}`, {
                method: 'DELETE'
            });
            
            if (result.success) {
                // Eliminar de la lista local
                recipes = recipes.filter(r => r.id !== recipeId && r.product_id !== recipeId);
                showNotification(`✅ Receta "${recipeName}" eliminada del servidor`, 'success');
            } else {
                console.error('❌ Error eliminando receta de API:', result.message);
                
                // Verificar si es el error específico de client_id
                if (result.message && result.message.includes('client_id does not exist')) {
                    // Eliminar localmente y mostrar mensaje específico
                    recipes = recipes.filter(r => r.id !== recipeId && r.product_id !== recipeId);
                    localStorage.setItem('recipes_backup', JSON.stringify(recipes));
                    showNotification(`⚠️ Receta "${recipeName}" eliminada localmente (error de configuración en servidor)`, 'warning');
                } else {
                    showNotification('Error eliminando receta del servidor: ' + result.message, 'error');
                }
            }
        } catch (error) {
            console.error('❌ Error al eliminar receta:', error);
            
            // Eliminar localmente
            recipes = recipes.filter(r => r.id !== recipeId && r.product_id !== recipeId);
            localStorage.setItem('recipes_backup', JSON.stringify(recipes));
            showNotification(`✅ Receta "${recipeName}" eliminada localmente`, 'warning');
        }
        
        updateRecipesTable();
        updateStatistics();
    }
}

function clearRecipeForm() {
    const recipeForm = document.getElementById('recipe-form');
    if (recipeForm) {
        recipeForm.reset();
    }
    currentRecipeIngredients = [];
    updateIngredientsList();
    editingRecipeId = null;
    
    // Restaurar texto del botón
    const submitBtn = document.querySelector('#recipe-form .btn-primary');
    if (submitBtn) {
        submitBtn.innerHTML = '<i class="fas fa-check-circle"></i> Guardar Receta';
    }
}

// =============================================
// GESTIÓN DE VENTAS Y DESCUENTO DE INVENTARIO
// =============================================

async function simulateSale() {
    const productSelect = document.getElementById('sale-product');
    const quantityInput = document.getElementById('sale-quantity');
    
    if (!productSelect || !quantityInput) {
        showNotification('Error: Campos de venta no encontrados', 'error');
        return;
    }
    
    const productId = parseInt(productSelect.value);
    const quantity = parseInt(quantityInput.value);
    
    if (!productId || isNaN(productId) || !quantity || quantity <= 0) {
        showNotification('Por favor ingrese un producto y cantidad válidos', 'warning');
        return;
    }
    
    try {
        console.log(`🛒 Procesando venta: Producto ${productId}, Cantidad ${quantity}`);
        
        // Buscar receta para el producto
        const recipe = recipes.find(r => r.product_id === productId);
        
        if (!recipe) {
            showNotification('No se encontró receta para este producto', 'error');
            return;
        }
        
        // Verificar stock de ingredientes
        const stockIssues = [];
        
        for (const ingredient of recipe.ingredients) {
            const rawMaterial = rawMaterials.find(rm => rm.id === ingredient.materialId);
            if (!rawMaterial) {
                stockIssues.push(`No se encuentra materia prima: ${ingredient.name}`);
                continue;
            }
            
            const requiredQuantity = ingredient.quantity * quantity;
            if ((rawMaterial.stock || 0) < requiredQuantity) {
                stockIssues.push(`Stock insuficiente: ${ingredient.name} (Requiere: ${requiredQuantity}, Stock: ${rawMaterial.stock})`);
            }
        }
        
        if (stockIssues.length > 0) {
            showNotification('❌ Problemas de stock:\n' + stockIssues.join('\n'), 'error');
            return;
        }
        
        // Descontar ingredientes
        const discountDetails = [];
        
        for (const ingredient of recipe.ingredients) {
            const rawMaterial = rawMaterials.find(rm => rm.id === ingredient.materialId);
            const requiredQuantity = ingredient.quantity * quantity;
            
            // Guardar stock anterior
            const previousStock = rawMaterial.stock || 0;
            
            // Descontar
            rawMaterial.stock -= requiredQuantity;
            
            // Registrar en historial local
            inventoryHistory.push({
                product_id: rawMaterial.id,
                product_name: rawMaterial.name,
                client_id: currentClientId,
                movement_type: 'sale',
                quantity: -requiredQuantity,
                previous_quantity: previousStock,
                new_quantity: rawMaterial.stock,
                reason: `Venta de ${recipe.name || recipe.product_name} - ${quantity} unidades`,
                created_at: new Date().toISOString()
            });
            
            discountDetails.push({
                ingredient_name: rawMaterial.name,
                discount_quantity: requiredQuantity,
                unit: ingredient.unit
            });
            
            console.log(`📉 Descontado: ${rawMaterial.name} - ${requiredQuantity} ${ingredient.unit}`);
            
            // Intentar actualizar en la API
            try {
                await apiCall(`/api/products/${rawMaterial.id}/stock`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        stock: rawMaterial.stock,
                        reason: `Venta de ${recipe.name || recipe.product_name}`,
                        client_id: currentClientId
                    })
                });
            } catch (apiError) {
                console.log('ℹ️  No se pudo actualizar stock en la API, continuando localmente...');
            }
        }
        
        // Guardar cambios en localStorage
        localStorage.setItem('products_backup', JSON.stringify(products));
        localStorage.setItem('inventoryHistory_backup', JSON.stringify(inventoryHistory));
        
        // Actualizar interfaz
        updateInventoryTable();
        updateHistoryTable();
        updateStatistics();
        updateStockAlerts();
        
        // Mostrar resumen
        let summary = `✅ Venta procesada:\nProducto: ${recipe.name || recipe.product_name}\nCantidad: ${quantity}\n\nDescuentos aplicados:\n`;
        discountDetails.forEach(item => {
            summary += `• ${item.ingredient_name}: ${item.discount_quantity} ${item.unit}\n`;
        });
        
        showNotification(summary, 'success');
        
    } catch (error) {
        console.error('❌ Error al procesar venta:', error);
        showNotification('Error al procesar venta: ' + error.message, 'error');
    }
}

// =============================================
// GESTIÓN DE INVENTARIO
// =============================================

async function saveInventoryProduct(e) {
    e.preventDefault();
    console.log('📦 Guardando producto en inventario...');
    
    const nameInput = document.getElementById('inventory-product-name');
    const quantityInput = document.getElementById('inventory-quantity');
    const unitSelect = document.getElementById('inventory-unit');
    const locationInput = document.getElementById('inventory-location');
    const supplierInput = document.getElementById('inventory-supplier');
    const costInput = document.getElementById('inventory-cost');
    const paymentStatusSelect = document.getElementById('inventory-payment-status');
    const notesInput = document.getElementById('inventory-notes');
    
    if (!nameInput || !quantityInput || !unitSelect || !supplierInput || !costInput) {
        showNotification('Error: Formulario incompleto', 'error');
        return;
    }
    
    const productData = {
        name: nameInput.value.trim(),
        stock: parseFloat(quantityInput.value) || 0,
        unit: unitSelect.value,
        location: locationInput ? locationInput.value.trim() : '',
        supplier: supplierInput.value.trim(),
        price: parseFloat(costInput.value) || 0,
        payment_status: paymentStatusSelect ? paymentStatusSelect.value : 'Pendiente',
        notes: notesInput ? notesInput.value.trim() : '',
        category: 'Materia Prima',
        client_id: currentClientId // ✅ Incluir client_id
    };
    
    // Validaciones
    if (!productData.name) {
        showNotification('Por favor ingrese el nombre del producto', 'warning');
        nameInput.focus();
        return;
    }
    
    if (isNaN(productData.stock) || productData.stock < 0) {
        showNotification('Por favor ingrese una cantidad válida', 'warning');
        quantityInput.focus();
        return;
    }
    
    if (!productData.supplier) {
        showNotification('Por favor ingrese el nombre del proveedor', 'warning');
        supplierInput.focus();
        return;
    }
    
    if (isNaN(productData.price) || productData.price < 0) {
        showNotification('Por favor ingrese un costo válido', 'warning');
        costInput.focus();
        return;
    }
    
    try {
        // Enviar a la API
        const result = await apiCall('/api/products', {
            method: 'POST',
            body: JSON.stringify(productData)
        });
        
        if (result.success) {
            // Recargar productos desde la API
            await loadProducts();
            
            // Limpiar formulario
            const inventoryForm = document.getElementById('inventory-form');
            if (inventoryForm) {
                inventoryForm.reset();
            }
            
            showNotification('✅ Producto agregado al inventario', 'success');
        } else {
            showNotification('Error al guardar producto: ' + (result.message || 'Error desconocido'), 'error');
        }
        
    } catch (error) {
        console.error('❌ Error al guardar producto:', error);
        showNotification('Error al guardar producto: ' + error.message, 'error');
    }
}

async function adjustInventory() {
    const productSelect = document.getElementById('adjust-product');
    const adjustmentTypeSelect = document.getElementById('adjust-type');
    const quantityInput = document.getElementById('adjust-quantity');
    const reasonInput = document.getElementById('adjust-reason');
    
    if (!productSelect || !adjustmentTypeSelect || !quantityInput || !reasonInput) {
        showNotification('Error: Campos de ajuste no encontrados', 'error');
        return;
    }
    
    const productId = parseInt(productSelect.value);
    const adjustmentType = adjustmentTypeSelect.value;
    const quantity = parseFloat(quantityInput.value);
    const reason = reasonInput.value.trim();
    
    // Validaciones
    if (!productId || isNaN(productId)) {
        showNotification('Por favor seleccione un producto', 'warning');
        productSelect.focus();
        return;
    }
    
    if (!adjustmentType) {
        showNotification('Por favor seleccione un tipo de ajuste', 'warning');
        adjustmentTypeSelect.focus();
        return;
    }
    
    if (isNaN(quantity) || quantity <= 0) {
        showNotification('Por favor ingrese una cantidad válida', 'warning');
        quantityInput.focus();
        return;
    }
    
    if (!reason) {
        showNotification('Por favor ingrese un motivo', 'warning');
        reasonInput.focus();
        return;
    }
    
    try {
        const product = rawMaterials.find(p => p.id === productId);
        if (!product) {
            showNotification('Producto no encontrado', 'error');
            return;
        }
        
        // Calcular nuevo stock
        const previousStock = product.stock || 0;
        let newStock = previousStock;
        
        if (adjustmentType === 'add') {
            newStock += quantity;
        } else if (adjustmentType === 'remove') {
            newStock -= quantity;
            if (newStock < 0) {
                showNotification('No se puede tener stock negativo', 'error');
                return;
            }
        }
        
        // Actualizar producto en la API
        try {
            const result = await apiCall(`/api/products/${productId}/stock`, {
                method: 'PUT',
                body: JSON.stringify({
                    stock: newStock,
                    reason: reason,
                    client_id: currentClientId
                })
            });
            
            if (result.success) {
                // Recargar productos
                await loadProducts();
            }
        } catch (apiError) {
            // Si la API falla, actualizar localmente
            product.stock = newStock;
            localStorage.setItem('products_backup', JSON.stringify(products));
            showNotification('✅ Ajuste realizado localmente', 'warning');
        }
        
        // Registrar en historial
        inventoryHistory.push({
            product_id: product.id,
            product_name: product.name,
            client_id: currentClientId,
            movement_type: 'adjustment',
            quantity: adjustmentType === 'add' ? quantity : -quantity,
            previous_quantity: previousStock,
            new_quantity: newStock,
            reason: reason,
            created_at: new Date().toISOString()
        });
        
        // Guardar en localStorage
        localStorage.setItem('inventoryHistory_backup', JSON.stringify(inventoryHistory));
        
        // Actualizar interfaz
        updateInventoryTable();
        updateHistoryTable();
        updateStatistics();
        updateStockAlerts();
        
        // Limpiar formulario
        quantityInput.value = '';
        reasonInput.value = '';
        
        showNotification(`✅ Inventario ajustado: ${product.name} - ${adjustmentType === 'add' ? '+' : '-'}${quantity} unidades`, 'success');
        
    } catch (error) {
        console.error('❌ Error al ajustar inventario:', error);
        showNotification('Error al ajustar inventario: ' + error.message, 'error');
    }
}

// =============================================
// ACTUALIZACIÓN DE LA INTERFAZ
// =============================================

function updateProductSelectors() {
    const productSelect = document.getElementById('recipe-product-select');
    const ingredientSelect = document.getElementById('ingredient-material');
    const saleProductSelect = document.getElementById('sale-product');
    const adjustProductSelect = document.getElementById('adjust-product');
    
    // Limpiar opciones existentes
    if (productSelect) {
        productSelect.innerHTML = '<option value="">-- Seleccionar producto --</option>';
    }
    
    if (ingredientSelect) {
        if (rawMaterials.length === 0) {
            ingredientSelect.innerHTML = '<option value="">No hay materias primas disponibles</option>';
            ingredientSelect.disabled = true;
        } else {
            ingredientSelect.innerHTML = '<option value="">Seleccionar materia prima</option>';
            ingredientSelect.disabled = false;
        }
    }
    
    if (saleProductSelect) {
        saleProductSelect.innerHTML = '<option value="">Seleccionar producto para venta</option>';
    }
    
    if (adjustProductSelect) {
        if (rawMaterials.length === 0) {
            adjustProductSelect.innerHTML = '<option value="">No hay productos para ajustar</option>';
            adjustProductSelect.disabled = true;
        } else {
            adjustProductSelect.innerHTML = '<option value="">Seleccionar producto</option>';
            adjustProductSelect.disabled = false;
        }
    }
    
    // ✅ CORRECCIÓN: Solo productos finales del cliente actual
    // Primero identificamos qué IDs son materias primas
    const rawMaterialIds = rawMaterials.map(rm => rm.id);
    
    // Luego filtramos productos que:
    // 1. Pertenecen al cliente actual (products ya está filtrado por client_id)
    // 2. NO son materias primas (no están en rawMaterialIds)
    const finalProducts = products.filter(p => !rawMaterialIds.includes(p.id));
    
    console.log(`🔍 Productos finales para cliente ${currentClientId}: ${finalProducts.length}`);
    
    // Agregar productos finales (NO materias primas) al selector de recetas
    finalProducts.forEach(product => {
        if (productSelect) {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (${product.category})`;
            productSelect.appendChild(option);
        }
        
        // También para el selector de ventas
        if (saleProductSelect) {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (${product.category})`;
            saleProductSelect.appendChild(option);
        }
    });
    
    // Agregar SOLO materias primas del cliente actual al selector de ingredientes y ajustes
    rawMaterials.forEach(product => {
        // ✅ VERIFICAR que la materia prima pertenezca al cliente actual
        if (product.client_id !== currentClientId) {
            console.warn(`⚠️ Materia prima ${product.id} (${product.name}) no pertenece al cliente ${currentClientId}, se omite`);
            return; // Saltar esta iteración
        }
        
        if (ingredientSelect && rawMaterials.length > 0) {
            const option = document.createElement('option');
            option.value = product.id;
            const productName = product.name || `Materia prima ${product.id}`;
            const productStock = product.stock || 0;
            const productUnit = product.unit || 'unidad';
            option.textContent = `${productName} (Stock: ${productStock} ${productUnit})`;
            ingredientSelect.appendChild(option);
        }
        
        if (adjustProductSelect && rawMaterials.length > 0) {
            const option = document.createElement('option');
            option.value = product.id;
            const productName = product.name || `Producto ${product.id}`;
            option.textContent = `${productName} (${product.category})`;
            adjustProductSelect.appendChild(option);
        }
    });
    
    console.log(`✅ Selectores actualizados: ${finalProducts.length} productos finales, ${rawMaterials.length} materias primas (todas del cliente ${currentClientId})`);
}

function updateRecipesTable() {
    const tbody = document.getElementById('recipes-body');
    
    if (!tbody) {
        console.error('❌ No se encontró el tbody de recetas');
        return;
    }
    
    tbody.innerHTML = '';
    
    if (recipes.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="empty-table">
                    <i class="fas fa-book"></i>
                    <p>No hay recetas registradas</p>
                    <small>Vincula un producto con ingredientes para crear una receta</small>
                </td>
            </tr>
        `;
        return;
    }
    
    recipes.forEach(recipe => {
        const row = document.createElement('tr');
        
        const recipeName = recipe.name || recipe.product_name || `Producto ${recipe.product_id}`;
        const ingredients = recipe.ingredients || [];
        
        row.innerHTML = `
            <td>${recipeName}</td>
            <td>
                <div class="ingredients-preview">
                    ${ingredients.slice(0, 3).map(ing => 
                        `${ing.name} (${ing.quantity} ${ing.unit})`
                    ).join(', ')}
                    ${ingredients.length > 3 ? `... +${ingredients.length - 3} más` : ''}
                    ${ingredients.length === 0 ? 'Sin ingredientes' : ''}
                </div>
            </td>
            <td>${ingredients.length} ingredientes</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" onclick="editRecipe(${recipe.product_id || recipe.id})" title="Editar receta">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="action-btn danger" onclick="deleteRecipe(${recipe.product_id || recipe.id})" title="Eliminar receta">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });
    
    console.log('✅ Tabla de recetas actualizada');
}

function updateInventoryTable() {
    const tbody = document.getElementById('inventory-body');
    
    if (!tbody) {
        console.error('❌ No se encontró el tbody de inventario');
        return;
    }
    
    tbody.innerHTML = '';
    
    if (rawMaterials.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-table">
                    <i class="fas fa-boxes"></i>
                    <p>No hay materias primas en el inventario</p>
                    <small>Agrega materias primas usando el formulario</small>
                </td>
            </tr>
        `;
        return;
    }
    
    rawMaterials.forEach(product => {
        const row = document.createElement('tr');
        
        // Determinar clase de estado según stock
        let statusClass = 'status-ok';
        let statusText = 'OK';
        
        if ((product.stock || 0) <= 0) {
            statusClass = 'status-out';
            statusText = 'SIN STOCK';
        } else if ((product.stock || 0) <= 5) {
            statusClass = 'status-critical';
            statusText = 'BAJO';
        }
        
        const productName = product.name || `Producto ${product.id}`;
        
        row.innerHTML = `
            <td>${productName}</td>
            <td>${product.stock || 0}</td>
            <td>${product.unit || 'unidad'}</td>
            <td>${product.category || ''}</td>
            <td>${product.supplier || ''}</td>
            <td>$${(product.price || 0).toFixed(2)}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" onclick="editInventoryProduct(${product.id})" title="Editar producto">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="action-btn danger" onclick="deleteInventoryProduct(${product.id})" title="Eliminar producto">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });
    
    console.log('✅ Tabla de inventario actualizada');
}

function updateHistoryTable() {
    const tbody = document.getElementById('history-body');
    
    if (!tbody) {
        console.log('ℹ️ No se encontró tabla de historial en el HTML');
        return;
    }
    
    tbody.innerHTML = '';
    
    if (inventoryHistory.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-table">
                    <i class="fas fa-history"></i>
                    <p>No hay historial de movimientos</p>
                    <small>Los movimientos aparecerán aquí cuando realices ajustes o ventas</small>
                </td>
            </tr>
        `;
        return;
    }
    
    // Ordenar por fecha (más reciente primero)
    const sortedHistory = [...inventoryHistory].sort((a, b) => 
        new Date(b.created_at) - new Date(a.created_at)
    ).slice(0, 50);
    
    sortedHistory.forEach(movement => {
        const row = document.createElement('tr');
        
        // Formatear fecha
        const date = new Date(movement.created_at);
        const formattedDate = date.toLocaleDateString() + ' ' + date.toLocaleTimeString().slice(0, 5);
        
        // Determinar clase según tipo de movimiento
        let typeClass = '';
        let typeIcon = 'fas fa-exchange-alt';
        let typeText = movement.movement_type;
        
        switch(movement.movement_type) {
            case 'sale':
                typeClass = 'text-danger';
                typeIcon = 'fas fa-arrow-down';
                typeText = 'Venta';
                break;
            case 'purchase':
                typeClass = 'text-success';
                typeIcon = 'fas fa-arrow-up';
                typeText = 'Compra';
                break;
            case 'adjustment':
                typeClass = 'text-warning';
                typeIcon = 'fas fa-adjust';
                typeText = 'Ajuste';
                break;
        }
        
        const productName = movement.product_name || 'Producto';
        
        row.innerHTML = `
            <td>${formattedDate}</td>
            <td>${productName}</td>
            <td class="${typeClass}">
                <i class="${typeIcon}"></i> ${typeText}
            </td>
            <td>${movement.quantity > 0 ? '+' : ''}${movement.quantity}</td>
            <td>${movement.previous_quantity}</td>
            <td>${movement.new_quantity}</td>
            <td>${movement.reason || 'N/A'}</td>
        `;
        tbody.appendChild(row);
    });
    
    console.log('✅ Tabla de historial actualizada');
}

// =============================================
// FUNCIONES AUXILIARES Y UTILIDADES
// =============================================

function updateStatistics() {
    try {
        console.log('📊 Actualizando estadísticas...');
        
        // Calcular estadísticas de inventario
        const totalRawMaterials = rawMaterials.length;
        
        const lowStock = rawMaterials.filter(p => {
            return (p.stock || 0) > 0 && (p.stock || 0) <= 5;
        }).length;
        
        const outOfStock = rawMaterials.filter(p => (p.stock || 0) <= 0).length;
        
        const inventoryValue = rawMaterials.reduce((total, p) => {
            return total + ((p.stock || 0) * (p.price || 0));
        }, 0);
        
        // Calcular estadísticas de recetas
        const totalRecipes = recipes.length;
        const totalSuppliers = [...new Set(rawMaterials.map(p => p.supplier).filter(Boolean))].length;
        
        // Actualizar elementos del DOM
        const updateElement = (id, value) => {
            const element = document.getElementById(id);
            if (element) {
                element.textContent = value;
            }
        };
        
        // Actualizar KPI cards
        updateElement('total-products', totalRawMaterials);
        updateElement('total-suppliers', totalSuppliers || 0);
        updateElement('total-cost', `$${inventoryValue.toFixed(2)}`);
        updateElement('pending-payments', `$${inventoryValue.toFixed(2)}`);
        
        // Actualizar sidebar si existe
        const sidebarRecipes = document.getElementById('sidebar-total-recipes');
        if (sidebarRecipes) sidebarRecipes.textContent = totalRecipes;
        
        const sidebarLowStock = document.getElementById('sidebar-low-stock');
        if (sidebarLowStock) sidebarLowStock.textContent = lowStock + outOfStock;
        
        const sidebarCost = document.getElementById('sidebar-total-cost');
        if (sidebarCost) sidebarCost.textContent = `$${inventoryValue.toFixed(2)}`;
        
        console.log('✅ Estadísticas actualizadas');
        
    } catch (error) {
        console.error('❌ Error al actualizar estadísticas:', error);
    }
}

function updateStockAlerts() {
    const sidebarStats = document.getElementById('sidebar-low-stock');
    if (!sidebarStats) return;
    
    // Obtener materias primas con stock bajo o sin stock
    const alerts = rawMaterials.filter(p => {
        return (p.stock || 0) <= 5;
    });
    
    sidebarStats.textContent = alerts.length;
    
    // Cambiar color si hay alertas
    if (alerts.length > 0) {
        sidebarStats.style.color = '#dc3545';
        sidebarStats.style.fontWeight = 'bold';
    } else {
        sidebarStats.style.color = '';
        sidebarStats.style.fontWeight = '';
    }
}

function showNotification(message, type = 'info') {
    console.log(`📢 [${type.toUpperCase()}] ${message}`);
    
    // Crear contenedor si no existe
    let container = document.querySelector('.notification-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'notification-container';
        container.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 9999;
        `;
        document.body.appendChild(container);
    }
    
    // Crear notificación
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        padding: 15px 20px;
        margin-bottom: 10px;
        border-radius: 4px;
        color: white;
        font-weight: 500;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        min-width: 300px;
        max-width: 500px;
        word-wrap: break-word;
        ${type === 'success' ? 'background: #28a745;' : ''}
        ${type === 'error' ? 'background: #dc3545;' : ''}
        ${type === 'warning' ? 'background: #ffc107; color: #212529;' : ''}
        ${type === 'info' ? 'background: #17a2b8;' : ''}
    `;
    
    const icons = {
        'success': 'fa-check-circle',
        'error': 'fa-exclamation-circle',
        'warning': 'fa-exclamation-triangle',
        'info': 'fa-info-circle'
    };
    
    notification.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between;">
            <div style="display: flex; align-items: center;">
                <i class="fas ${icons[type] || 'fa-info-circle'}" style="margin-right: 10px;"></i>
                <span>${message}</span>
            </div>
            <button onclick="this.parentElement.parentElement.remove()" style="background: none; border: none; color: white; cursor: pointer; margin-left: 15px;">
                <i class="fas fa-times"></i>
            </button>
        </div>
    `;
    
    container.appendChild(notification);
    
    // Auto-eliminar después de 5 segundos
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

// =============================================
// FUNCIONES GLOBALES PARA HTML
// =============================================

// Hacer funciones disponibles globalmente
window.closeIngredientModal = closeIngredientModal;
window.addIngredient = addIngredient;
window.removeIngredient = removeIngredient;
window.editIngredient = editIngredient;
window.editRecipe = editRecipe;
window.deleteRecipe = deleteRecipe;
window.editInventoryProduct = editInventoryProduct;
window.deleteInventoryProduct = deleteInventoryProduct;
window.adjustInventory = adjustInventory;
window.simulateSale = simulateSale;
window.loadProducts = loadProducts;
window.loadRecipes = loadRecipes;
window.runDiagnostic = runDiagnostic;

// Función para mostrar detalle de producto
function showProductDetail(productId) {
    const product = rawMaterials.find(p => p.id === productId);
    if (!product) return;
    
    const detail = `
        <strong>${product.name}</strong><br>
        <small>Categoría: ${product.category || 'No especificado'}</small><br>
        <small>Stock: ${product.stock || 0} ${product.unit || 'unidad'}</small><br>
        <small>Precio: $${(product.price || 0).toFixed(2)}</small><br>
        <small>Proveedor: ${product.supplier || 'No especificado'}</small>
    `;
    
    showNotification(detail, 'info');
}

function editInventoryProduct(productId) {
    const product = rawMaterials.find(p => p.id === productId);
    
    if (!product) {
        showNotification('Producto no encontrado', 'error');
        return;
    }
    
    // Llenar formulario con datos del producto
    const nameInput = document.getElementById('inventory-product-name');
    const quantityInput = document.getElementById('inventory-quantity');
    const unitSelect = document.getElementById('inventory-unit');
    const locationInput = document.getElementById('inventory-location');
    const supplierInput = document.getElementById('inventory-supplier');
    const costInput = document.getElementById('inventory-cost');
    const paymentStatusSelect = document.getElementById('inventory-payment-status');
    const notesInput = document.getElementById('inventory-notes');
    
    if (nameInput && quantityInput && unitSelect && supplierInput && costInput) {
        nameInput.value = product.name || '';
        quantityInput.value = product.stock || 0;
        unitSelect.value = product.unit || 'unidad';
        if (locationInput) locationInput.value = product.location || '';
        supplierInput.value = product.supplier || '';
        costInput.value = product.price || 0;
        if (paymentStatusSelect) paymentStatusSelect.value = product.payment_status || 'Pendiente';
        if (notesInput) notesInput.value = product.notes || '';
        
        showNotification(`✏️ Editando producto: ${product.name}. Recuerda que esto creará un nuevo producto.`, 'info');
        
        // Scroll al formulario
        const formContainer = document.querySelector('#inventory-section .form-container');
        if (formContainer) {
            formContainer.scrollIntoView({ behavior: 'smooth' });
        }
    }
}

function deleteInventoryProduct(productId) {
    const product = rawMaterials.find(p => p.id === productId);
    
    if (!product) {
        showNotification('Producto no encontrado', 'error');
        return;
    }
    
    const productName = product.name || `Producto ${productId}`;
    
    if (confirm(`¿Está seguro de que desea eliminar "${productName}" del inventario?`)) {
        // Intentar eliminar de la API
        try {
            apiCall(`/api/products/${productId}`, {
                method: 'DELETE'
            }).then(result => {
                if (result.success) {
                    // Eliminar de ambas listas
                    products = products.filter(p => p.id !== productId);
                    rawMaterials = rawMaterials.filter(p => p.id !== productId);
                    
                    // Actualizar interfaz
                    updateProductSelectors();
                    updateInventoryTable();
                    updateStatistics();
                    updateStockAlerts();
                    
                    showNotification(`✅ Producto "${productName}" eliminado del servidor`, 'success');
                }
            }).catch(error => {
                // Si la API falla, eliminar localmente
                products = products.filter(p => p.id !== productId);
                rawMaterials = rawMaterials.filter(p => p.id !== productId);
                
                // Guardar en localStorage
                localStorage.setItem('products_backup', JSON.stringify(products));
                
                // Actualizar interfaz
                updateProductSelectors();
                updateInventoryTable();
                updateStatistics();
                updateStockAlerts();
                
                showNotification(`✅ Producto "${productName}" eliminado localmente`, 'warning');
            });
        } catch (error) {
            // Eliminar localmente
            products = products.filter(p => p.id !== productId);
            rawMaterials = rawMaterials.filter(p => p.id !== productId);
            
            // Guardar en localStorage
            localStorage.setItem('products_backup', JSON.stringify(products));
            
            // Actualizar interfaz
            updateProductSelectors();
            updateInventoryTable();
            updateStatistics();
            updateStockAlerts();
            
            showNotification(`✅ Producto "${productName}" eliminado localmente`, 'warning');
        }
    }
}

// =============================================
// INICIALIZACIÓN COMPLETA
// =============================================

console.log('✅ Módulo de Recetas e Inventario cargado correctamente');

// Función para probar conexión manualmente
window.testConnection = async function() {
    console.log('🔗 Probando conexión con el servidor...');
    showNotification('Probando conexión con el servidor...', 'info');
    
    try {
        // Prueba endpoint simple
        const result = await apiCall('/api/test/products-simple');
        console.log('Resultado de prueba:', result);
        
        if (result.success) {
            showNotification('✅ Conexión exitosa con el servidor', 'success');
        } else {
            showNotification('❌ Error en la conexión: ' + result.message, 'error');
        }
    } catch (error) {
        showNotification('❌ Error de conexión: ' + error.message, 'error');
    }
};

// Función de debug para diagnóstico manual
window.debugProductFilter = function() {
    console.log('🔍 DEBUG: Análisis de filtrado de productos');
    console.log('===========================================');
    
    console.log(`Client ID actual: ${currentClientId}`);
    console.log(`Total productos: ${products.length}`);
    
    // Mostrar todos los productos con su categorización
    products.forEach(p => {
        const isRawMaterial = rawMaterials.some(rm => rm.id === p.id);
        console.log(`${p.id}: Cliente: ${p.client_id}, Nombre: "${p.name}", Categoría: "${p.category}", ¿MP?: ${isRawMaterial ? 'SÍ' : 'NO'}`);
    });
    
    console.log('===========================================');
    console.log(`Materias primas: ${rawMaterials.length} productos`);
    console.log(`Productos finales: ${products.length - rawMaterials.length} productos`);
    
    // Mostrar categorías únicas
    const categories = [...new Set(products.map(p => p.category))];
    console.log('Categorías únicas:', categories);
};

// ✅ NUEVA FUNCIÓN: Recargar con un client_id específico
window.reloadWithClientId = function(clientId) {
    if (clientId && !isNaN(clientId)) {
        currentClientId = parseInt(clientId);
        localStorage.setItem('currentClientId', currentClientId);
        showNotification(`🔄 Recargando con Client ID: ${currentClientId}...`, 'info');
        setTimeout(() => {
            location.reload();
        }, 1000);
    }
};

// ✅ NUEVA FUNCIÓN: Detectar y corregir client_id incorrecto
async function detectAndFixClientId() {
    try {
        console.log('🔍 Detectando problemas de client_id...');
        
        // Obtener perfil actual
        const profile = await apiCall('/api/user/profile');
        if (profile.success && profile.user) {
            const actualClientId = profile.user.client_id;
            const storedClientId = localStorage.getItem('currentClientId');
            
            console.log(`🔍 Client ID almacenado: ${storedClientId}, Real: ${actualClientId}`);
            
            if (parseInt(storedClientId) !== actualClientId) {
                console.log('⚠️  Client ID incorrecto detectado, corrigiendo...');
                localStorage.setItem('currentClientId', actualClientId);
                showNotification(`✅ Client ID corregido a: ${actualClientId}. Recargando...`, 'success');
                setTimeout(() => location.reload(), 1500);
            }
        }
    } catch (error) {
        console.error('❌ Error detectando client_id:', error);
    }
}

// Función para cambiar el client_id dinámicamente (solo para debugging)
window.changeClientId = function(newClientId) {
    if (newClientId && !isNaN(newClientId)) {
        currentClientId = parseInt(newClientId);
        localStorage.setItem('currentClientId', currentClientId);
        showNotification(`Client ID cambiado a: ${currentClientId}. Recargando...`, 'info');
        setTimeout(() => location.reload(), 1000);
    }
};

// Llamar a la detección después de un tiempo (para desarrollo)
setTimeout(() => {
    detectAndFixClientId();
}, 5000);

// ✅ FUNCIÓN PARA FORZAR CORRECCIÓN INMEDIATA (para el usuario con problema)
window.fixClientIdIssue = function() {
    const userClientId = prompt('Por favor, ingrese su Client ID (debería ser 3 para ventas@demo.com):', '3');
    if (userClientId && !isNaN(userClientId)) {
        reloadWithClientId(userClientId);
    }
};
