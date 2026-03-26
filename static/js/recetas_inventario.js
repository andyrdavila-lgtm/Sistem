// recetas_inventario.js - VERSIÓN FINAL CORREGIDA

// =============================================
// VARIABLES GLOBALES Y ESTADO DE LA APLICACIÓN
// =============================================

let products = [];
let recipes = [];
let rawMaterials = [];
let currentRecipeIngredients = [];
let editingRecipeId = null;
let inventoryHistory = [];
let currentClientId = null;
let units = []; // Unidades de medida

// =============================================
// FUNCIÓN DE VERIFICACIÓN DE PERMISOS (definida temprano)
// =============================================
async function checkUserPermissions() {
    try {
        if (!currentClientId) {
            throw new Error('No se ha establecido client_id');
        }
        console.log(`🔐 Verificando permisos para cliente: ${currentClientId}`);
        return true;
    } catch (error) {
        console.error('❌ Error verificando permisos:', error);
        showNotification('Error de permisos. Contacte al administrador.', 'error');
        return false;
    }
}

// =============================================
// INICIALIZACIÓN DE LA APLICACIÓN
// =============================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Inicializando módulo de Recetas e Inventario...');
    
    getCurrentClientId()
        .then(clientId => {
            if (clientId) {
                currentClientId = clientId;
                console.log(`🔑 Client ID establecido: ${currentClientId}`);
                return loadUnits();
            } else {
                throw new Error('No se pudo obtener el client_id');
            }
        })
        .then(() => {
            initializeApp();
        })
        .catch(error => {
            console.error('❌ Error en inicialización:', error);
            showNotification('Error de autenticación. Por favor, inicie sesión.', 'error');
            setTimeout(() => window.location.href = '/login', 3000);
        });
});

async function getCurrentClientId() {
    try {
        let clientId = localStorage.getItem('currentClientId') || sessionStorage.getItem('currentClientId');
        if (clientId) return parseInt(clientId);
        
        if (window.currentUser && window.currentUser.client_id) {
            localStorage.setItem('currentClientId', window.currentUser.client_id);
            return window.currentUser.client_id;
        }
        
        const cookies = document.cookie.split(';').reduce((acc, cookie) => {
            const [key, value] = cookie.trim().split('=');
            acc[key] = value;
            return acc;
        }, {});
        if (cookies.client_id) {
            localStorage.setItem('currentClientId', cookies.client_id);
            return parseInt(cookies.client_id);
        }
        
        const result = await apiCall('/api/user/profile');
        if (result.success && result.user && result.user.client_id) {
            localStorage.setItem('currentClientId', result.user.client_id);
            return result.user.client_id;
        }
        
        const authResult = await apiCall('/api/auth/check');
        if (authResult.success && authResult.user && authResult.user.client_id) {
            localStorage.setItem('currentClientId', authResult.user.client_id);
            return authResult.user.client_id;
        }
        
        return null;
    } catch (error) {
        console.error('❌ Error en getCurrentClientId:', error);
        return null;
    }
}

async function loadUnits() {
    try {
        console.log('📏 Cargando unidades de medida...');
        const result = await apiCall('/api/units');
        if (result.success && Array.isArray(result)) {
            units = result;
        } else if (result.success && result.units) {
            units = result.units;
        } else {
            console.warn('⚠️ Respuesta inesperada, usando array de unidades por defecto (completo)');
            units = getDefaultUnits(); // Función que devuelve todas las unidades de tu base de datos
        }
        console.log(`✅ Unidades cargadas: ${units.length}`);
        return units;
    } catch (error) {
        console.error('❌ Error cargando unidades:', error);
        units = getDefaultUnits();
        return units;
    }
}

// Lista completa de unidades según tu base de datos (para fallback)
function getDefaultUnits() {
    return [
        { id: 1, name: 'kilogramo', symbol: 'kg', category: 'mass' },
        { id: 2, name: 'gramo', symbol: 'g', category: 'mass' },
        { id: 3, name: 'libra', symbol: 'lb', category: 'mass' },
        { id: 4, name: 'onza', symbol: 'oz', category: 'mass' },
        { id: 5, name: 'litro', symbol: 'l', category: 'volume' },
        { id: 6, name: 'mililitro', symbol: 'ml', category: 'volume' },
        { id: 7, name: 'galón', symbol: 'gal', category: 'volume' },
        { id: 8, name: 'unidad', symbol: 'ud', category: 'unit' },
        { id: 9, name: 'docena', symbol: 'doc', category: 'unit' },
        { id: 10, name: 'caja', symbol: 'caja', category: 'unit' },
        { id: 68, name: 'miligramo', symbol: 'mg', category: 'mass' },
        { id: 69, name: 'tonelada', symbol: 't', category: 'mass' },
        { id: 72, name: 'quintal', symbol: 'qq', category: 'mass' },
        { id: 73, name: 'arroba', symbol: '@', category: 'mass' },
        { id: 76, name: 'centilitro', symbol: 'cl', category: 'volume' },
        { id: 77, name: 'decilitro', symbol: 'dl', category: 'volume' },
        { id: 79, name: 'cuarto', symbol: 'qt', category: 'volume' },
        { id: 80, name: 'pinta', symbol: 'pt', category: 'volume' },
        { id: 81, name: 'onza líquida', symbol: 'fl oz', category: 'volume' },
        { id: 82, name: 'barril', symbol: 'bbl', category: 'volume' },
        { id: 83, name: 'metro cúbico', symbol: 'm³', category: 'volume' },
        { id: 96, name: 'media docena', symbol: '½ doc', category: 'unit' },
        { id: 98, name: 'par', symbol: 'par', category: 'unit' },
        { id: 99, name: 'metro', symbol: 'm', category: 'length' },
        { id: 100, name: 'centímetro', symbol: 'cm', category: 'length' },
        { id: 101, name: 'milímetro', symbol: 'mm', category: 'length' },
        { id: 102, name: 'kilómetro', symbol: 'km', category: 'length' },
        { id: 103, name: 'pulgada', symbol: 'in', category: 'length' },
        { id: 104, name: 'pie', symbol: 'ft', category: 'length' },
        { id: 105, name: 'yarda', symbol: 'yd', category: 'length' }
    ];
}

async function initializeApp() {
    try {
        if (!currentClientId) {
            showNotification('Error: No se pudo identificar el cliente', 'error');
            return;
        }
        
        console.log(`✅ Inicializando aplicación para cliente: ${currentClientId}`);
        
        await loadProducts();
        await loadRecipes();
        await loadInventoryHistory();
        
        setupEventListeners();
        populateUnitSelects(); // Llenar selects de unidad después de cargar
        updateStatistics();
        updateStockAlerts();
        
        console.log('✅ Aplicación inicializada correctamente');
        showClientInfo();
    } catch (error) {
        console.error('❌ Error al inicializar la aplicación:', error);
        showNotification('Error al cargar los datos iniciales: ' + error.message, 'error');
    }
}

function populateUnitSelects() {
    const unitSelects = [
        document.getElementById('inventory-unit'),
        document.getElementById('ingredient-unit')
    ];
    
    unitSelects.forEach(select => {
        if (!select) return;
        const currentValue = select.value;
        select.innerHTML = '<option value="">Seleccionar unidad</option>';
        units.forEach(u => {
            const option = document.createElement('option');
            option.value = u.id;
            option.textContent = `${u.name} (${u.symbol})`;
            select.appendChild(option);
        });
        if (currentValue && units.some(u => u.id == currentValue)) {
            select.value = currentValue;
        }
    });
}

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
    const pageTitle = document.getElementById('page-title');
    if (pageTitle) {
        pageTitle.textContent = `Recetas e Inventario - Cliente ${currentClientId}`;
    }
}

// =============================================
// FUNCIONES API CALL
// =============================================

async function apiCall(url, options = {}) {
    try {
        console.log(`📡 API Call: ${url}`, options.method || 'GET');
        const response = await fetch(url, {
            headers: { 'Content-Type': 'application/json', ...options.headers },
            ...options
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`❌ API Error ${response.status} para ${url}:`, errorText);
            let errorMessage = `Error HTTP ${response.status}`;
            try {
                const errorJson = JSON.parse(errorText);
                if (errorJson.message) errorMessage = errorJson.message;
                return { success: false, status: response.status, message: errorMessage, error: errorJson };
            } catch (e) {
                return { success: false, status: response.status, message: errorText || 'Error desconocido', rawError: errorText };
            }
        }

        const result = await response.json();
        return result;
    } catch (error) {
        console.error(`❌ Error de red en API call ${url}:`, error);
        return { success: false, message: 'Error de conexión: ' + error.message };
    }
}

// =============================================
// CARGA DE DATOS DESDE LAS APIS
// =============================================

async function loadProducts() {
    try {
        if (!currentClientId) {
            console.error('❌ Error: currentClientId no está definido');
            showNotification('Error: No se pudo identificar el cliente', 'error');
            return [];
        }
        console.log('📦 Cargando productos...');
        console.log(`👤 Filtro activo: Solo productos del cliente ${currentClientId}`);
        
        const result = await apiCall('/api/products/with-materia-prima');
        
        if (result.success && result.products) {
            const allProducts = result.products || [];
            products = allProducts.filter(p => p.client_id === currentClientId);
            
            if (products.length === 0) {
                console.log('⚠️  No se encontraron productos para este cliente');
                console.log(`ℹ️  Total productos recibidos: ${allProducts.length}`);
                console.log(`ℹ️  Client IDs encontrados: ${[...new Set(allProducts.map(p => p.client_id))]}`);
                showNotification(`No se encontraron productos para su cliente (ID: ${currentClientId}). Contacte al administrador si cree que esto es un error.`, 'warning');
            }
            
            // Clasificar materias primas
            rawMaterials = products.filter(p => {
                if (p.is_raw_material !== undefined) return p.is_raw_material === true;
                const categoryName = (p.category || '').toLowerCase().trim();
                const isRawMaterial = 
                    categoryName === 'materia prima' ||
                    categoryName.includes('materia prima') ||
                    categoryName === 'materia' ||
                    (categoryName.includes('materia') && categoryName.includes('prima'));
                const isFoodOrDrink = 
                    categoryName.includes('comida') ||
                    categoryName.includes('bebida') ||
                    categoryName.includes('bebidas') ||
                    categoryName.includes('plato') ||
                    categoryName.includes('menu');
                return isRawMaterial && !isFoodOrDrink;
            });
            
            rawMaterials = rawMaterials.filter(rm => rm.client_id === currentClientId);
            
            console.log(`✅ Productos cargados (filtrados por cliente ${currentClientId}): ${products.length}/${allProducts.length}`);
            console.log(`✅ Materias primas identificadas (del cliente ${currentClientId}): ${rawMaterials.length}`);
            
            updateProductSelectors();
            updateInventoryTable();
            
            return products;
        } else {
            console.error('❌ Error en la respuesta de productos:', result.message);
            showNotification('Error al cargar productos: ' + (result.message || 'Error desconocido'), 'error');
            products = [];
            rawMaterials = [];
            updateProductSelectors();
            updateInventoryTable();
            return products;
        }
    } catch (error) {
        console.error('❌ Error al cargar productos:', error);
        showNotification('Error al cargar productos: ' + error.message, 'error');
        products = [];
        rawMaterials = [];
        updateProductSelectors();
        updateInventoryTable();
        return products;
    }
}

async function loadRecipes() {
    try {
        if (!currentClientId) {
            console.error('❌ Error: currentClientId no está definido');
            return [];
        }
        console.log('📋 Cargando recetas...');
        console.log(`👤 Filtro activo: Solo recetas del cliente ${currentClientId}`);
        
        const result = await apiCall('/api/recipes');
        
        if (result.success && result.recipes) {
            recipes = result.recipes || [];
            console.log(`✅ Recetas cargadas desde API: ${recipes.length}`);
            localStorage.setItem('recipes_backup', JSON.stringify(recipes));
            updateRecipesTable();
            return recipes;
        } else {
            console.warn('⚠️  No se pudieron cargar recetas de la API:', result.message);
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
        if (!currentClientId) {
            console.error('❌ Error: currentClientId no está definido en loadInventoryHistory');
            return [];
        }
        console.log('📊 Cargando historial...');
        const result = await apiCall('/api/inventory/history');
        if (result.success && result.history) {
            const allHistory = result.history || [];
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
    
    const recipeForm = document.getElementById('recipe-form');
    if (recipeForm) recipeForm.addEventListener('submit', saveRecipe);
    
    const addIngredientBtn = document.getElementById('add-recipe-ingredient');
    if (addIngredientBtn) addIngredientBtn.addEventListener('click', openIngredientModal);
    
    const ingredientForm = document.getElementById('ingredient-form');
    if (ingredientForm) ingredientForm.addEventListener('submit', function(e) { e.preventDefault(); addIngredient(); });
    
    const inventoryForm = document.getElementById('inventory-form');
    if (inventoryForm) inventoryForm.addEventListener('submit', saveInventoryProduct);
    
    const adjustInventoryBtn = document.getElementById('adjust-inventory-btn');
    if (adjustInventoryBtn) adjustInventoryBtn.addEventListener('click', adjustInventory);
    
    const simulateSaleBtn = document.getElementById('simulate-sale-btn');
    if (simulateSaleBtn) simulateSaleBtn.addEventListener('click', simulateSale);
    
    const reloadRecipesBtn = document.getElementById('reload-recipes-btn');
    if (reloadRecipesBtn) reloadRecipesBtn.addEventListener('click', async () => { await loadRecipes(); });
    
    const reloadProductsBtn = document.getElementById('reload-products-btn');
    if (reloadProductsBtn) reloadProductsBtn.addEventListener('click', async () => { await loadProducts(); });
    
    const debugBtn = document.getElementById('debug-btn');
    if (debugBtn) debugBtn.addEventListener('click', runDiagnostic);
    
    const clientDebugBtn = document.getElementById('client-debug-btn');
    if (clientDebugBtn) clientDebugBtn.addEventListener('click', function() {
        const newClientId = prompt('Ingrese el nuevo client_id (actual: ' + currentClientId + '):', currentClientId);
        if (newClientId && !isNaN(newClientId)) {
            currentClientId = parseInt(newClientId);
            localStorage.setItem('currentClientId', currentClientId);
            showNotification(`Client ID cambiado a: ${currentClientId}. Recargando...`, 'info');
            setTimeout(() => location.reload(), 1000);
        }
    });
    
    // --- FILTRO DE UNIDADES POR CATEGORÍA (configurado una sola vez) ---
    const materialSelect = document.getElementById('ingredient-material');
    const unitSelect = document.getElementById('ingredient-unit');
    
    if (materialSelect && unitSelect) {
        materialSelect.addEventListener('change', function() {
            const materialId = this.value;
            if (!materialId) {
                // Mostrar todas las unidades si no hay materia prima seleccionada
                unitSelect.innerHTML = '<option value="">Seleccionar unidad</option>';
                units.forEach(u => {
                    const option = document.createElement('option');
                    option.value = u.id;
                    option.textContent = `${u.name} (${u.symbol})`;
                    unitSelect.appendChild(option);
                });
                return;
            }
            const material = rawMaterials.find(m => m.id == materialId);
            if (!material) {
                unitSelect.innerHTML = '<option value="">Seleccionar unidad</option>';
                return;
            }
            const baseUnit = units.find(u => u.id == material.unit_id);
            if (!baseUnit) {
                unitSelect.innerHTML = '<option value="">Unidad base no encontrada</option>';
                return;
            }
            const compatibleUnits = units.filter(u => u.category === baseUnit.category);
            unitSelect.innerHTML = '<option value="">Seleccionar unidad</option>';
            compatibleUnits.forEach(u => {
                const option = document.createElement('option');
                option.value = u.id;
                option.textContent = `${u.name} (${u.symbol})`;
                unitSelect.appendChild(option);
            });
        });
    }
    
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') closeIngredientModal(); });
    document.addEventListener('click', function(e) { if (e.target === document.getElementById('ingredientModal')) closeIngredientModal(); });
    
    console.log('✅ Event listeners configurados correctamente');
}

async function runDiagnostic() {
    try {
        console.log('🔍 Ejecutando diagnóstico...');
        console.log('📊 ESTADO ACTUAL DEL SISTEMA:');
        console.log(`  Client ID actual: ${currentClientId}`);
        console.log(`  Total productos: ${products.length}`);
        console.log(`  Materias primas: ${rawMaterials.length}`);
        console.log(`  Productos finales: ${products.length - rawMaterials.length}`);
        console.log(`  Recetas: ${recipes.length}`);
        console.log(`  Historial: ${inventoryHistory.length}`);
        
        const wrongClientProducts = products.filter(p => p.client_id !== currentClientId);
        if (wrongClientProducts.length > 0) {
            console.error('❌ ERROR: Hay productos de otros clientes en la lista:');
            wrongClientProducts.forEach(p => console.error(`    ID: ${p.id}, Nombre: "${p.name}", Cliente: ${p.client_id}, Categoría: "${p.category}"`));
        } else {
            console.log('✅ Todos los productos son del cliente actual');
        }
        
        const wrongClientRawMaterials = rawMaterials.filter(rm => rm.client_id !== currentClientId);
        if (wrongClientRawMaterials.length > 0) {
            console.error('❌ ERROR: Hay materias primas de otros clientes:');
            wrongClientRawMaterials.forEach(rm => console.error(`    ID: ${rm.id}, Nombre: "${rm.name}", Cliente: ${rm.client_id}`));
        } else {
            console.log('✅ Todas las materias primas son del cliente actual');
        }
        
        const rawMaterialIds = rawMaterials.map(rm => rm.id);
        const finalProducts = products.filter(p => !rawMaterialIds.includes(p.id));
        console.log('📊 PRODUCTOS FINALES DISPONIBLES PARA ESTE CLIENTE:');
        if (finalProducts.length === 0) {
            console.log('   No hay productos finales disponibles');
        } else {
            finalProducts.forEach(p => console.log(`  ID: ${p.id}, Cliente: ${p.client_id}, Nombre: "${p.name}", Categoría: "${p.category}"`));
        }
        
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
        // Asegurar que el select de unidades esté poblado
        populateUnitSelects();
        
        // Forzar que el select de unidades se filtre según la materia prima seleccionada actualmente
        const materialSelect = document.getElementById('ingredient-material');
        if (materialSelect) {
            materialSelect.dispatchEvent(new Event('change'));
        }
    }
}

function closeIngredientModal() {
    console.log('✖️ Cerrando modal de ingredientes...');
    const modal = document.getElementById('ingredientModal');
    if (modal) modal.style.display = 'none';
    const ingredientForm = document.getElementById('ingredient-form');
    if (ingredientForm) ingredientForm.reset();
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
    const unitId = unitSelect.value; // ID de la unidad
    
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
    
    if (!unitId) {
        showNotification('Por favor seleccione una unidad', 'warning');
        unitSelect.focus();
        return;
    }
    
    const material = rawMaterials.find(mp => mp.id === materialId);
    if (!material) {
        showNotification('Materia prima no encontrada', 'error');
        return;
    }
    
    const selectedUnit = units.find(u => u.id == unitId);
    if (!selectedUnit) {
        showNotification('Unidad no válida', 'error');
        return;
    }
    
    // VALIDAR COMPATIBILIDAD DE CATEGORÍA
    const ingredientBaseUnit = units.find(u => u.id === material.unit_id);
    if (ingredientBaseUnit && selectedUnit.category !== ingredientBaseUnit.category) {
        showNotification(`La unidad "${selectedUnit.name}" (categoría ${selectedUnit.category}) no es compatible con la unidad base del ingrediente "${ingredientBaseUnit.name}" (categoría ${ingredientBaseUnit.category}). Seleccione una unidad de la misma categoría.`, 'error');
        return;
    }
    
    const existingIndex = currentRecipeIngredients.findIndex(ing => ing.materialId === materialId);
    
    if (existingIndex !== -1) {
        if (confirm('Este ingrediente ya está en la receta. ¿Desea actualizar la cantidad?')) {
            currentRecipeIngredients[existingIndex] = {
                materialId: materialId,
                name: material.name,
                quantity: quantity,
                unit_id: parseInt(unitId),
                unit_symbol: selectedUnit.symbol
            };
        } else {
            return;
        }
    } else {
        currentRecipeIngredients.push({
            materialId: materialId,
            name: material.name,
            quantity: quantity,
            unit_id: parseInt(unitId),
            unit_symbol: selectedUnit.symbol
        });
    }
    
    updateIngredientsList();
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
                <span>${ing.unit_symbol}</span>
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
    
    const materialSelect = document.getElementById('ingredient-material');
    const quantityInput = document.getElementById('ingredient-quantity');
    const unitSelect = document.getElementById('ingredient-unit');
    
    if (materialSelect && quantityInput && unitSelect) {
        materialSelect.value = ingredient.materialId;
        // Disparar evento change para actualizar las unidades disponibles según la materia prima
        materialSelect.dispatchEvent(new Event('change'));
        quantityInput.value = ingredient.quantity;
        unitSelect.value = ingredient.unit_id;
        
        currentRecipeIngredients.splice(index, 1);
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
    let prepTime = prepTimeInput ? parseInt(prepTimeInput.value) : 0;
    if (isNaN(prepTime)) prepTime = 0;
    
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
        const rawMaterialIds = rawMaterials.map(rm => rm.id);
        const finalProducts = products.filter(p => !rawMaterialIds.includes(p.id));
        const product = finalProducts.find(p => p.id === productId);
        const productName = product ? product.name : `Producto ${productId}`;
        
        const recipeData = {
            product_id: productId,
            client_id: currentClientId,
            chef: chef,
            prep_time: prepTime,
            ingredients: currentRecipeIngredients.map(ing => ({
                ingredient_id: ing.materialId,
                quantity: ing.quantity,
                unit_id: ing.unit_id   // Enviar unit_id
            }))
        };
        
        console.log('📤 Enviando receta a API:', recipeData);
        
        const result = await apiCall('/api/recipes', {
            method: 'POST',
            body: JSON.stringify(recipeData)
        });
        
        if (result.success) {
            showNotification('✅ Receta guardada en el servidor', 'success');
            await loadRecipes();
        } else {
            console.error('❌ Error al guardar receta en API:', result.message);
            const existingIndex = recipes.findIndex(r => r.product_id === productId);
            const newRecipe = {
                id: productId,
                product_id: productId,
                client_id: currentClientId,
                product_name: productName,
                name: productName,
                chef: chef,
                prep_time: prepTime,
                ingredients: currentRecipeIngredients.map(ing => ({
                    ...ing,
                    unit_id: ing.unit_id,
                    unit_symbol: ing.unit_symbol
                })),
                created_at: new Date().toISOString()
            };
            
            if (existingIndex !== -1) {
                recipes[existingIndex] = newRecipe;
                showNotification('✅ Receta actualizada localmente', 'info');
            } else {
                recipes.push(newRecipe);
                showNotification('✅ Receta creada localmente', 'info');
            }
            
            localStorage.setItem('recipes_backup', JSON.stringify(recipes));
            updateRecipesTable();
            updateStatistics();
        }
        
        clearRecipeForm();
    } catch (error) {
        console.error('❌ Error al guardar receta:', error);
        showNotification('Error al guardar la receta: ' + error.message, 'error');
    }
}

function editRecipe(recipeId) {
    console.log(`✏️ Editando receta ID: ${recipeId}`);
    const recipe = recipes.find(r => r.id === recipeId || r.product_id === recipeId);
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }
    const productSelect = document.getElementById('recipe-product-select');
    const chefInput = document.getElementById('recipe-chef');
    const prepTimeInput = document.getElementById('recipe-prep-time');
    
    if (productSelect) {
        productSelect.value = recipe.product_id || '';
        if (chefInput) chefInput.value = recipe.chef || '';
        if (prepTimeInput) prepTimeInput.value = recipe.prep_time || '';
        
        currentRecipeIngredients = recipe.ingredients.map(ing => ({
            materialId: ing.ingredient_id || ing.materialId,
            name: ing.name || ing.ingredient_name || 'Ingrediente',
            quantity: ing.quantity,
            unit_id: ing.unit_id,
            unit_symbol: ing.unit_symbol || (units.find(u => u.id == ing.unit_id)?.symbol) || 'ud'
        }));
        
        updateIngredientsList();
        editingRecipeId = recipe.id || recipe.product_id;
        
        const submitBtn = document.querySelector('#recipe-form .btn-primary');
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> Actualizar Receta';
        
        const formContainer = document.querySelector('.form-container');
        if (formContainer) formContainer.scrollIntoView({ behavior: 'smooth' });
        
        showNotification(`✏️ Editando receta: ${recipe.name}`, 'info');
    }
}

async function deleteRecipe(recipeId) {
    const recipe = recipes.find(r => r.id === recipeId || r.product_id === recipeId);
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }
    const recipeName = recipe.name || recipe.product_name || `Producto ${recipe.product_id}`;
    
    if (confirm(`¿Está seguro de que desea eliminar la receta "${recipeName}"?`)) {
        try {
            const result = await apiCall(`/api/recipes/${recipe.product_id || recipeId}`, { method: 'DELETE' });
            if (result.success) {
                recipes = recipes.filter(r => r.id !== recipeId && r.product_id !== recipeId);
                showNotification(`✅ Receta "${recipeName}" eliminada del servidor`, 'success');
            } else {
                console.error('❌ Error eliminando receta de API:', result.message);
                if (result.message && result.message.includes('client_id does not exist')) {
                    recipes = recipes.filter(r => r.id !== recipeId && r.product_id !== recipeId);
                    localStorage.setItem('recipes_backup', JSON.stringify(recipes));
                    showNotification(`⚠️ Receta "${recipeName}" eliminada localmente (error de configuración en servidor)`, 'warning');
                } else {
                    showNotification('Error eliminando receta del servidor: ' + result.message, 'error');
                }
            }
        } catch (error) {
            console.error('❌ Error al eliminar receta:', error);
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
    if (recipeForm) recipeForm.reset();
    currentRecipeIngredients = [];
    updateIngredientsList();
    editingRecipeId = null;
    
    const submitBtn = document.querySelector('#recipe-form .btn-primary');
    if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-check-circle"></i> Guardar Receta';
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
        const recipe = recipes.find(r => r.product_id === productId);
        
        if (!recipe) {
            showNotification('No se encontró receta para este producto', 'error');
            return;
        }
        
        const stockIssues = [];
        
        for (const ingredient of recipe.ingredients) {
            // 🔥 CORRECCIÓN PRINCIPAL: usar ingredient.ingredient_id (o materialId para compatibilidad)
            const rawMaterial = rawMaterials.find(rm => rm.id === (ingredient.ingredient_id || ingredient.materialId));
            if (!rawMaterial) {
                stockIssues.push(`No se encuentra materia prima: ${ingredient.name}`);
                continue;
            }
            
            let requiredQuantity = ingredient.quantity * quantity;
            
            // 🔄 CONVERSIÓN DE UNIDADES SI ES NECESARIO
            // Suponemos que ingredient.unit_id es la unidad en la que está la cantidad de la receta,
            // y rawMaterial.unit_id es la unidad en la que se almacena el stock.
            // Si no coinciden, convertimos usando los factores de conversión.
            if (ingredient.unit_id && rawMaterial.unit_id && ingredient.unit_id !== rawMaterial.unit_id) {
                const fromUnit = units.find(u => u.id == ingredient.unit_id);
                const toUnit = units.find(u => u.id == rawMaterial.unit_id);
                if (fromUnit && toUnit && fromUnit.category === toUnit.category) {
                    // Convertir a la unidad base primero
                    const fromFactor = fromUnit.conversion_factor || 1;
                    const toFactor = toUnit.conversion_factor || 1;
                    requiredQuantity = (requiredQuantity * fromFactor) / toFactor;
                    console.log(`🔄 Conversión de unidades: ${ingredient.quantity * quantity} ${fromUnit.symbol} → ${requiredQuantity} ${toUnit.symbol}`);
                } else {
                    console.warn(`⚠️ No se pudo convertir unidades para ${rawMaterial.name}. Asegúrate de que las unidades tengan factores de conversión.`);
                }
            }
            
            if ((rawMaterial.stock || 0) < requiredQuantity) {
                stockIssues.push(`Stock insuficiente: ${rawMaterial.name} (Requiere: ${requiredQuantity.toFixed(2)} ${rawMaterial.unit_symbol || 'ud'}, Stock: ${rawMaterial.stock || 0})`);
            }
        }
        
        if (stockIssues.length > 0) {
            showNotification('❌ Problemas de stock:\n' + stockIssues.join('\n'), 'error');
            return;
        }
        
        const discountDetails = [];
        
        for (const ingredient of recipe.ingredients) {
            const rawMaterial = rawMaterials.find(rm => rm.id === (ingredient.ingredient_id || ingredient.materialId));
            if (!rawMaterial) continue;
            
            let requiredQuantity = ingredient.quantity * quantity;
            
            // Convertir unidades si es necesario (mismo bloque que arriba)
            if (ingredient.unit_id && rawMaterial.unit_id && ingredient.unit_id !== rawMaterial.unit_id) {
                const fromUnit = units.find(u => u.id == ingredient.unit_id);
                const toUnit = units.find(u => u.id == rawMaterial.unit_id);
                if (fromUnit && toUnit && fromUnit.category === toUnit.category) {
                    const fromFactor = fromUnit.conversion_factor || 1;
                    const toFactor = toUnit.conversion_factor || 1;
                    requiredQuantity = (requiredQuantity * fromFactor) / toFactor;
                }
            }
            
            const previousStock = rawMaterial.stock || 0;
            rawMaterial.stock -= requiredQuantity;
            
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
                unit: rawMaterial.unit_symbol || (units.find(u => u.id == rawMaterial.unit_id)?.symbol) || 'ud'
            });
            
            console.log(`📉 Descontado: ${rawMaterial.name} - ${requiredQuantity} ${rawMaterial.unit_symbol || 'ud'}`);
            
            try {
                await apiCall(`/api/products/${rawMaterial.id}/stock`, {
                    method: 'PUT',
                    body: JSON.stringify({ stock: rawMaterial.stock, reason: `Venta de ${recipe.name || recipe.product_name}`, client_id: currentClientId })
                });
            } catch (apiError) {
                console.log('ℹ️  No se pudo actualizar stock en la API, continuando localmente...');
            }
        }
        
        localStorage.setItem('products_backup', JSON.stringify(products));
        localStorage.setItem('inventoryHistory_backup', JSON.stringify(inventoryHistory));
        
        updateInventoryTable();
        updateHistoryTable();
        updateStatistics();
        updateStockAlerts();
        
        let summary = `✅ Venta procesada:\nProducto: ${recipe.name || recipe.product_name}\nCantidad: ${quantity}\n\nDescuentos aplicados:\n`;
        discountDetails.forEach(item => {
            summary += `• ${item.ingredient_name}: ${item.discount_quantity.toFixed(2)} ${item.unit}\n`;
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
    
    const unitId = unitSelect.value;
    if (!unitId) {
        showNotification('Por favor seleccione una unidad de medida', 'warning');
        unitSelect.focus();
        return;
    }
    
    const selectedUnit = units.find(u => u.id == unitId);
    
    const productData = {
        name: nameInput.value.trim(),
        stock: parseFloat(quantityInput.value) || 0,
        unit_id: parseInt(unitId),
        unit_symbol: selectedUnit ? selectedUnit.symbol : 'ud',
        location: locationInput ? locationInput.value.trim() : '',
        supplier: supplierInput.value.trim(),
        price: parseFloat(costInput.value) || 0,
        payment_status: paymentStatusSelect ? paymentStatusSelect.value : 'Pendiente',
        notes: notesInput ? notesInput.value.trim() : '',
        category: 'Materia Prima',
        client_id: currentClientId
    };
    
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
        const result = await apiCall('/api/products', {
            method: 'POST',
            body: JSON.stringify(productData)
        });
        
        if (result.success) {
            await loadProducts();
            const inventoryForm = document.getElementById('inventory-form');
            if (inventoryForm) inventoryForm.reset();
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
        
        try {
            const result = await apiCall(`/api/products/${productId}/stock`, {
                method: 'PUT',
                body: JSON.stringify({ stock: newStock, reason: reason, client_id: currentClientId })
            });
            if (result.success) {
                await loadProducts();
            }
        } catch (apiError) {
            product.stock = newStock;
            localStorage.setItem('products_backup', JSON.stringify(products));
            showNotification('✅ Ajuste realizado localmente', 'warning');
        }
        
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
        
        localStorage.setItem('inventoryHistory_backup', JSON.stringify(inventoryHistory));
        
        updateInventoryTable();
        updateHistoryTable();
        updateStatistics();
        updateStockAlerts();
        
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
    
    if (productSelect) productSelect.innerHTML = '<option value="">-- Seleccionar producto --</option>';
    
    if (ingredientSelect) {
        if (rawMaterials.length === 0) {
            ingredientSelect.innerHTML = '<option value="">No hay materias primas disponibles</option>';
            ingredientSelect.disabled = true;
        } else {
            ingredientSelect.innerHTML = '<option value="">Seleccionar materia prima</option>';
            ingredientSelect.disabled = false;
        }
    }
    
    if (saleProductSelect) saleProductSelect.innerHTML = '<option value="">Seleccionar producto para venta</option>';
    
    if (adjustProductSelect) {
        if (rawMaterials.length === 0) {
            adjustProductSelect.innerHTML = '<option value="">No hay productos para ajustar</option>';
            adjustProductSelect.disabled = true;
        } else {
            adjustProductSelect.innerHTML = '<option value="">Seleccionar producto</option>';
            adjustProductSelect.disabled = false;
        }
    }
    
    const rawMaterialIds = rawMaterials.map(rm => rm.id);
    const finalProducts = products.filter(p => !rawMaterialIds.includes(p.id));
    
    console.log(`🔍 Productos finales para cliente ${currentClientId}: ${finalProducts.length}`);
    
    finalProducts.forEach(product => {
        if (productSelect) {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (${product.category})`;
            productSelect.appendChild(option);
        }
        if (saleProductSelect) {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (${product.category})`;
            saleProductSelect.appendChild(option);
        }
    });
    
    rawMaterials.forEach(product => {
        if (product.client_id !== currentClientId) return;
        if (ingredientSelect && rawMaterials.length > 0) {
            const option = document.createElement('option');
            option.value = product.id;
            const productName = product.name || `Materia prima ${product.id}`;
            const productStock = product.stock || 0;
            const unitSymbol = product.unit_symbol || (units.find(u => u.id == product.unit_id)?.symbol) || 'ud';
            option.textContent = `${productName} (Stock: ${productStock} ${unitSymbol})`;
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
        console.log('📋 Mostrando receta:', recipe);
        const row = document.createElement('tr');
        const recipeName = recipe.name || recipe.product_name || `Producto ${recipe.product_id}`;
        const ingredients = recipe.ingredients || [];
        
        let ingredientsText = '';
        if (ingredients.length > 0) {
            ingredientsText = ingredients.slice(0, 3).map(ing => {
                const name = ing.name || ing.ingredient_name || 'Sin nombre';
                const unitSymbol = ing.unit_symbol || (units.find(u => u.id == ing.unit_id)?.symbol) || 'ud';
                return `${name} (${ing.quantity} ${unitSymbol})`;
            }).join(', ');
            if (ingredients.length > 3) {
                ingredientsText += `... +${ingredients.length - 3} más`;
            }
        } else {
            ingredientsText = 'Sin ingredientes';
        }
        
        let costPrice = 0;
        if (recipe.cost_price !== null && recipe.cost_price !== undefined) {
            costPrice = parseFloat(recipe.cost_price) || 0;
        } else if (ingredients.length > 0) {
            costPrice = ingredients.reduce((total, ing) => {
                return total + (parseFloat(ing.cost) || 0);
            }, 0);
        }
        
        row.innerHTML = `
            <td>${recipeName}</td>
            <td><div class="ingredients-preview">${ingredientsText}</div></td>
            <td>$${costPrice.toFixed(2)}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" onclick="editRecipe(${recipe.id})" title="Editar receta"><i class="fas fa-edit"></i> Editar</button>
                    <button class="action-btn danger" onclick="deleteRecipe(${recipe.id})" title="Eliminar receta"><i class="fas fa-trash"></i> Eliminar</button>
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
        const unitSymbol = product.unit_symbol || (units.find(u => u.id == product.unit_id)?.symbol) || 'ud';
        
        row.innerHTML = `
            <td>${productName}</td>
            <td>${product.stock || 0}</td>
            <td>${unitSymbol}</td>
            <td>${product.category || ''}</td>
            <td>${product.supplier || ''}</td>
            <td>$${(product.price || 0).toFixed(2)}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" onclick="editInventoryProduct(${product.id})" title="Editar producto"><i class="fas fa-edit"></i> Editar</button>
                    <button class="action-btn danger" onclick="deleteInventoryProduct(${product.id})" title="Eliminar producto"><i class="fas fa-trash"></i> Eliminar</button>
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
    
    const sortedHistory = [...inventoryHistory].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 50);
    
    sortedHistory.forEach(movement => {
        const row = document.createElement('tr');
        const date = new Date(movement.created_at);
        const formattedDate = date.toLocaleDateString() + ' ' + date.toLocaleTimeString().slice(0, 5);
        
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
            <td class="${typeClass}"><i class="${typeIcon}"></i> ${typeText}</td>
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
        const totalRawMaterials = rawMaterials.length;
        const lowStock = rawMaterials.filter(p => (p.stock || 0) > 0 && (p.stock || 0) <= 5).length;
        const outOfStock = rawMaterials.filter(p => (p.stock || 0) <= 0).length;
        const inventoryValue = rawMaterials.reduce((total, p) => total + ((p.stock || 0) * (p.price || 0)), 0);
        const totalRecipes = recipes.length;
        const totalSuppliers = [...new Set(rawMaterials.map(p => p.supplier).filter(Boolean))].length;
        
        const updateElement = (id, value) => {
            const element = document.getElementById(id);
            if (element) element.textContent = value;
        };
        
        updateElement('total-products', totalRawMaterials);
        updateElement('total-suppliers', totalSuppliers || 0);
        updateElement('total-cost', `$${inventoryValue.toFixed(2)}`);
        updateElement('pending-payments', `$${inventoryValue.toFixed(2)}`);
        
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
    const alerts = rawMaterials.filter(p => (p.stock || 0) <= 5);
    sidebarStats.textContent = alerts.length;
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
    setTimeout(() => {
        if (notification.parentElement) notification.remove();
    }, 5000);
}

// =============================================
// FUNCIONES GLOBALES PARA HTML
// =============================================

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

function showProductDetail(productId) {
    const product = rawMaterials.find(p => p.id === productId);
    if (!product) return;
    const unitSymbol = product.unit_symbol || (units.find(u => u.id == product.unit_id)?.symbol) || 'ud';
    const detail = `
        <strong>${product.name}</strong><br>
        <small>Categoría: ${product.category || 'No especificado'}</small><br>
        <small>Stock: ${product.stock || 0} ${unitSymbol}</small><br>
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
        if (product.unit_id) {
            unitSelect.value = product.unit_id;
        } else {
            unitSelect.value = '';
        }
        if (locationInput) locationInput.value = product.location || '';
        supplierInput.value = product.supplier || '';
        costInput.value = product.price || 0;
        if (paymentStatusSelect) paymentStatusSelect.value = product.payment_status || 'Pendiente';
        if (notesInput) notesInput.value = product.notes || '';
        
        showNotification(`✏️ Editando producto: ${product.name}. Recuerda que esto creará un nuevo producto.`, 'info');
        const formContainer = document.querySelector('#inventory-section .form-container');
        if (formContainer) formContainer.scrollIntoView({ behavior: 'smooth' });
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
        try {
            apiCall(`/api/products/${productId}`, { method: 'DELETE' }).then(result => {
                if (result.success) {
                    products = products.filter(p => p.id !== productId);
                    rawMaterials = rawMaterials.filter(p => p.id !== productId);
                    updateProductSelectors();
                    updateInventoryTable();
                    updateStatistics();
                    updateStockAlerts();
                    showNotification(`✅ Producto "${productName}" eliminado del servidor`, 'success');
                }
            }).catch(error => {
                products = products.filter(p => p.id !== productId);
                rawMaterials = rawMaterials.filter(p => p.id !== productId);
                localStorage.setItem('products_backup', JSON.stringify(products));
                updateProductSelectors();
                updateInventoryTable();
                updateStatistics();
                updateStockAlerts();
                showNotification(`✅ Producto "${productName}" eliminado localmente`, 'warning');
            });
        } catch (error) {
            products = products.filter(p => p.id !== productId);
            rawMaterials = rawMaterials.filter(p => p.id !== productId);
            localStorage.setItem('products_backup', JSON.stringify(products));
            updateProductSelectors();
            updateInventoryTable();
            updateStatistics();
            updateStockAlerts();
            showNotification(`✅ Producto "${productName}" eliminado localmente`, 'warning');
        }
    }
}

console.log('✅ Módulo de Recetas e Inventario cargado correctamente');

window.testConnection = async function() {
    console.log('🔗 Probando conexión con el servidor...');
    showNotification('Probando conexión con el servidor...', 'info');
    try {
        const result = await apiCall('/api/test/products-simple');
        if (result.success) {
            showNotification('✅ Conexión exitosa con el servidor', 'success');
        } else {
            showNotification('❌ Error en la conexión: ' + result.message, 'error');
        }
    } catch (error) {
        showNotification('❌ Error de conexión: ' + error.message, 'error');
    }
};

window.debugProductFilter = function() {
    console.log('🔍 DEBUG: Análisis de filtrado de productos');
    console.log('===========================================');
    console.log(`Client ID actual: ${currentClientId}`);
    console.log(`Total productos: ${products.length}`);
    products.forEach(p => {
        const isRawMaterial = rawMaterials.some(rm => rm.id === p.id);
        console.log(`${p.id}: Cliente: ${p.client_id}, Nombre: "${p.name}", Categoría: "${p.category}", ¿MP?: ${isRawMaterial ? 'SÍ' : 'NO'}`);
    });
    console.log('===========================================');
    console.log(`Materias primas: ${rawMaterials.length} productos`);
    console.log(`Productos finales: ${products.length - rawMaterials.length} productos`);
    const categories = [...new Set(products.map(p => p.category))];
    console.log('Categorías únicas:', categories);
};

window.reloadWithClientId = function(clientId) {
    if (clientId && !isNaN(clientId)) {
        currentClientId = parseInt(clientId);
        localStorage.setItem('currentClientId', currentClientId);
        showNotification(`🔄 Recargando con Client ID: ${currentClientId}...`, 'info');
        setTimeout(() => location.reload(), 1000);
    }
};

async function detectAndFixClientId() {
    try {
        console.log('🔍 Detectando problemas de client_id...');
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

window.changeClientId = function(newClientId) {
    if (newClientId && !isNaN(newClientId)) {
        currentClientId = parseInt(newClientId);
        localStorage.setItem('currentClientId', currentClientId);
        showNotification(`Client ID cambiado a: ${currentClientId}. Recargando...`, 'info');
        setTimeout(() => location.reload(), 1000);
    }
};

setTimeout(() => { detectAndFixClientId(); }, 5000);

window.fixClientIdIssue = function() {
    const userClientId = prompt('Por favor, ingrese su Client ID (debería ser 3 para ventas@demo.com):', '3');
    if (userClientId && !isNaN(userClientId)) {
        reloadWithClientId(userClientId);
    }
};
