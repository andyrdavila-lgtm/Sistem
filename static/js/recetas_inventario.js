// recetas_inventario.js - VERSIÓN CORREGIDA COMPLETA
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
let units = [];

// =============================================
// INICIALIZACIÓN
// =============================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Inicializando módulo de Recetas e Inventario (versión corregida)...');
    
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
        });
});

async function getCurrentClientId() {
    try {
        // Priorizar localStorage
        let clientId = localStorage.getItem('currentClientId') || sessionStorage.getItem('currentClientId');
        if (clientId) return parseInt(clientId);
        
        // Obtener desde el endpoint de usuario actual
        const response = await fetch('/api/user/client-id');
        if (response.ok) {
            const data = await response.json();
            if (data.success && data.client_id) {
                localStorage.setItem('currentClientId', data.client_id);
                return data.client_id;
            }
        }
        
        // Fallback: intentar desde currentUser global
        if (window.currentUser && window.currentUser.client_id) {
            localStorage.setItem('currentClientId', window.currentUser.client_id);
            return window.currentUser.client_id;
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
            console.warn('⚠️ Respuesta inesperada, usando unidades por defecto');
            units = getDefaultUnits();
        }
        console.log(`✅ Unidades cargadas: ${units.length}`);
        return units;
    } catch (error) {
        console.error('❌ Error cargando unidades:', error);
        units = getDefaultUnits();
        return units;
    }
}

function getDefaultUnits() {
    return [
        { id: 1, name: 'gramo', symbol: 'g', category: 'mass' },
        { id: 2, name: 'kilogramo', symbol: 'kg', category: 'mass' },
        { id: 3, name: 'libra', symbol: 'lb', category: 'mass' },
        { id: 4, name: 'unidad', symbol: 'ud', category: 'unit' },
        { id: 5, name: 'litro', symbol: 'l', category: 'volume' },
        { id: 6, name: 'mililitro', symbol: 'ml', category: 'volume' }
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
        populateUnitSelects();
        updateStatistics();
        updateStockAlerts();
        
        // Cerrar sidebar en móvil
        if (window.innerWidth < 769) {
            const sidebar = document.querySelector('.dashboard-sidebar');
            if (sidebar) sidebar.classList.remove('open');
        }
        
        console.log('✅ Aplicación inicializada correctamente');
        showClientInfo();
    } catch (error) {
        console.error('❌ Error al inicializar la aplicación:', error);
        showNotification('Error al cargar los datos iniciales: ' + error.message, 'error');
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
            let errorMessage = `Error HTTP ${response.status}`;
            try {
                const errorJson = JSON.parse(errorText);
                if (errorJson.message) errorMessage = errorJson.message;
                return { success: false, status: response.status, message: errorMessage };
            } catch (e) {
                return { success: false, status: response.status, message: errorText || 'Error desconocido' };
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
// CARGA DE DATOS FILTRADOS POR CLIENTE
// =============================================

async function loadProducts() {
    try {
        console.log(`📦 Cargando productos para cliente ${currentClientId}...`);
        const result = await apiCall('/api/products/with-materia-prima');
        
        if (result.success && result.products) {
            // Filtrar estrictamente por client_id
            products = result.products.filter(p => p.client_id === currentClientId);
            
            // Identificar materias primas (is_raw_material = true O categoría contiene 'materia prima')
            rawMaterials = products.filter(p => 
                p.is_raw_material === true || 
                (p.category && p.category.toLowerCase().includes('materia prima'))
            );
            
            console.log(`✅ Productos cargados: ${products.length}`);
            console.log(`✅ Materias primas identificadas: ${rawMaterials.length}`);
            
            updateProductSelectors();
            updateInventoryTable();
            return products;
        } else {
            throw new Error(result.message || 'Error al cargar productos');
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
        console.log(`📋 Cargando recetas para cliente ${currentClientId}...`);
        const result = await apiCall('/api/recipes');
        
        if (result.success && result.recipes) {
            // Filtrar recetas del cliente actual
            recipes = result.recipes.filter(r => r.client_id === currentClientId);
            console.log(`✅ Recetas cargadas: ${recipes.length}`);
            updateRecipesTable();
            return recipes;
        } else {
            console.warn('⚠️ No se pudieron cargar recetas:', result.message);
            recipes = [];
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
        console.log('📊 Cargando historial...');
        const result = await apiCall('/api/inventory/history');
        if (result.success && result.history) {
            const allHistory = result.history || [];
            // Filtrar por productos del cliente actual
            const productIds = products.map(p => p.id);
            inventoryHistory = allHistory.filter(record => productIds.includes(record.product_id));
            console.log(`✅ Historial cargado: ${inventoryHistory.length} registros`);
        } else {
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
// CONFIGURACIÓN DE SELECTORES (solo productos del cliente)
// =============================================

function updateProductSelectors() {
    const productSelect = document.getElementById('recipe-product-select');
    const ingredientSelect = document.getElementById('ingredient-material');
    const saleProductSelect = document.getElementById('sale-product');
    const adjustProductSelect = document.getElementById('adjust-product');
    
    // Limpiar y llenar selector de productos finales (para recetas)
    if (productSelect) {
        productSelect.innerHTML = '<option value="">-- Seleccionar producto --</option>';
        const finalProducts = products.filter(p => 
            !rawMaterials.some(rm => rm.id === p.id) && p.is_active !== false
        );
        finalProducts.forEach(product => {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (${product.category || 'General'})`;
            productSelect.appendChild(option);
        });
        console.log(`📦 Selector de productos: ${finalProducts.length} opciones`);
    }
    
    // Selector de materias primas (para ingredientes)
    if (ingredientSelect) {
        ingredientSelect.innerHTML = '<option value="">Seleccionar materia prima</option>';
        rawMaterials.forEach(mp => {
            const option = document.createElement('option');
            option.value = mp.id;
            const unitSym = units.find(u => u.id === mp.unit_id)?.symbol || 'ud';
            option.textContent = `${mp.name} (Stock: ${mp.stock || 0} ${unitSym})`;
            ingredientSelect.appendChild(option);
        });
        ingredientSelect.disabled = rawMaterials.length === 0;
    }
    
    // Selector para venta simulada
    if (saleProductSelect) {
        saleProductSelect.innerHTML = '<option value="">Seleccionar producto para venta</option>';
        const finalProducts = products.filter(p => !rawMaterials.some(rm => rm.id === p.id));
        finalProducts.forEach(product => {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (${product.category || 'General'})`;
            saleProductSelect.appendChild(option);
        });
    }
    
    // Selector para ajuste de inventario (solo materias primas)
    if (adjustProductSelect) {
        adjustProductSelect.innerHTML = '<option value="">Seleccionar producto</option>';
        rawMaterials.forEach(mp => {
            const option = document.createElement('option');
            option.value = mp.id;
            option.textContent = `${mp.name} (${mp.category || 'Materia Prima'})`;
            adjustProductSelect.appendChild(option);
        });
        adjustProductSelect.disabled = rawMaterials.length === 0;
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

// =============================================
// EVENT LISTENERS (incluyendo filtro de unidades)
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
    
    // Filtro de unidades según categoría de materia prima seleccionada
    const materialSelect = document.getElementById('ingredient-material');
    const unitSelect = document.getElementById('ingredient-unit');
    
    if (materialSelect && unitSelect) {
        materialSelect.addEventListener('change', function() {
            const materialId = this.value;
            if (!materialId) {
                // Mostrar todas las unidades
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
            if (!material) return;
            
            // Obtener la unidad base del material
            const baseUnit = units.find(u => u.id == material.unit_id);
            if (!baseUnit) {
                unitSelect.innerHTML = '<option value="">Unidad base no encontrada</option>';
                return;
            }
            // Filtrar unidades de la misma categoría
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
    
    // Control del sidebar móvil
    const sidebarToggle = document.getElementById('sidebarToggleBtn');
    const sidebar = document.querySelector('.dashboard-sidebar');
    let overlay = document.querySelector('.sidebar-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        document.body.appendChild(overlay);
    }
    
    function closeSidebar() {
        if (sidebar) sidebar.classList.remove('open');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
    }
    
    function openSidebar() {
        if (sidebar) sidebar.classList.add('open');
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
    
    if (sidebarToggle && sidebar) {
        sidebarToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            if (sidebar.classList.contains('open')) closeSidebar();
            else openSidebar();
        });
    }
    
    overlay.addEventListener('click', closeSidebar);
    window.addEventListener('resize', () => {
        if (window.innerWidth >= 769 && sidebar && sidebar.classList.contains('open')) closeSidebar();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && sidebar && sidebar.classList.contains('open')) closeSidebar();
    });
}

// =============================================
// GESTIÓN DE INGREDIENTES (CORREGIDA)
// =============================================

function openIngredientModal() {
    console.log('➕ Abriendo modal de ingredientes...');
    const modal = document.getElementById('ingredientModal');
    if (modal) {
        modal.style.display = 'flex';
        const materialSelect = document.getElementById('ingredient-material');
        if (materialSelect) materialSelect.dispatchEvent(new Event('change'));
        document.getElementById('ingredient-quantity').focus();
    }
}

function closeIngredientModal() {
    const modal = document.getElementById('ingredientModal');
    if (modal) modal.style.display = 'none';
    document.getElementById('ingredient-form').reset();
}

function addIngredient() {
    console.log('➕ Agregando ingrediente...');
    
    const materialSelect = document.getElementById('ingredient-material');
    const quantityInput = document.getElementById('ingredient-quantity');
    const unitSelect = document.getElementById('ingredient-unit');
    
    const materialId = parseInt(materialSelect.value);
    const quantity = parseFloat(quantityInput.value);
    const unitId = parseInt(unitSelect.value);
    
    // Validaciones
    if (!materialId || isNaN(materialId)) {
        showNotification('Seleccione una materia prima', 'warning');
        materialSelect.focus();
        return;
    }
    if (isNaN(quantity) || quantity <= 0) {
        showNotification('Ingrese una cantidad válida', 'warning');
        quantityInput.focus();
        return;
    }
    if (!unitId || isNaN(unitId)) {
        showNotification('Seleccione una unidad', 'warning');
        unitSelect.focus();
        return;
    }
    
    const material = rawMaterials.find(m => m.id === materialId);
    if (!material) {
        showNotification('Materia prima no encontrada', 'error');
        return;
    }
    
    const selectedUnit = units.find(u => u.id === unitId);
    const baseUnit = units.find(u => u.id === material.unit_id);
    if (!selectedUnit || !baseUnit) {
        showNotification('Unidad no válida', 'error');
        return;
    }
    
    // Validar compatibilidad de categoría
    if (selectedUnit.category !== baseUnit.category) {
        showNotification(`La unidad "${selectedUnit.name}" (${selectedUnit.category}) no es compatible con la unidad base del ingrediente "${baseUnit.name}" (${baseUnit.category})`, 'error');
        return;
    }
    
    // Buscar si ya existe el ingrediente en la receta actual
    const existingIndex = currentRecipeIngredients.findIndex(ing => ing.materialId === materialId);
    if (existingIndex !== -1) {
        if (confirm('Este ingrediente ya está en la receta. ¿Desea actualizar la cantidad?')) {
            currentRecipeIngredients[existingIndex] = {
                materialId: materialId,
                name: material.name,
                quantity: quantity,
                unit_id: unitId,
                unit_symbol: selectedUnit.symbol
            };
            showNotification('Ingrediente actualizado', 'success');
        } else {
            return;
        }
    } else {
        currentRecipeIngredients.push({
            materialId: materialId,
            name: material.name,
            quantity: quantity,
            unit_id: unitId,
            unit_symbol: selectedUnit.symbol
        });
        showNotification('Ingrediente agregado', 'success');
    }
    
    updateIngredientsList();
    closeIngredientModal();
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
                <span>${escapeHtml(ing.name)}</span>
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
        materialSelect.dispatchEvent(new Event('change'));
        quantityInput.value = ingredient.quantity;
        // Esperar a que el selector de unidades se llene según la categoría
        setTimeout(() => {
            unitSelect.value = ingredient.unit_id;
        }, 50);
        
        // Eliminar el ingrediente actual para reemplazarlo después
        currentRecipeIngredients.splice(index, 1);
        updateIngredientsList();
        openIngredientModal();
        showNotification('✏️ Editando ingrediente...', 'info');
    }
}

function removeIngredient(index) {
    if (index < 0 || index >= currentRecipeIngredients.length) return;
    const ingredient = currentRecipeIngredients[index];
    if (confirm(`¿Eliminar ${ingredient.name} de la receta?`)) {
        currentRecipeIngredients.splice(index, 1);
        updateIngredientsList();
        showNotification('Ingrediente eliminado', 'success');
    }
}

// =============================================
// GUARDAR RECETA (CORREGIDO)
// =============================================

async function saveRecipe(e) {
    e.preventDefault();
    console.log('💾 Guardando receta...');
    
    const productSelect = document.getElementById('recipe-product-select');
    const chefInput = document.getElementById('recipe-chef');
    const prepTimeInput = document.getElementById('recipe-prep-time');
    
    const productId = parseInt(productSelect.value);
    const chef = chefInput ? chefInput.value.trim() : '';
    let prepTime = prepTimeInput ? parseInt(prepTimeInput.value) : 0;
    if (isNaN(prepTime)) prepTime = 0;
    
    if (!productId || isNaN(productId)) {
        showNotification('Seleccione un producto', 'warning');
        productSelect.focus();
        return;
    }
    
    if (currentRecipeIngredients.length === 0) {
        showNotification('Agregue al menos un ingrediente', 'warning');
        return;
    }
    
    // Validar que el producto pertenezca al cliente actual
    const product = products.find(p => p.id === productId);
    if (!product || product.client_id !== currentClientId) {
        showNotification('El producto seleccionado no pertenece a su cliente', 'error');
        return;
    }
    
    // Preparar datos de ingredientes
    const ingredientsData = currentRecipeIngredients.map(ing => ({
        ingredient_id: ing.materialId,
        quantity: ing.quantity,
        unit_id: ing.unit_id
    }));
    
    const recipeData = {
        product_id: productId,
        client_id: currentClientId,
        chef: chef,
        prep_time: prepTime,
        ingredients: ingredientsData
    };
    
    console.log('📤 Enviando receta:', recipeData);
    
    try {
        const result = await apiCall('/api/recipes', {
            method: 'POST',
            body: JSON.stringify(recipeData)
        });
        
        if (result.success) {
            showNotification('✅ Receta guardada exitosamente', 'success');
            clearRecipeForm();
            await loadRecipes();  // Recargar lista
            updateStatistics();
        } else {
            // Mostrar errores detallados
            let errorMsg = result.message || 'Error al guardar receta';
            if (result.errores && result.errores.length) {
                errorMsg += ': ' + result.errores.join('; ');
            }
            showNotification('❌ ' + errorMsg, 'error');
            console.error('Error detallado:', result);
        }
    } catch (error) {
        console.error('❌ Error en saveRecipe:', error);
        showNotification('Error de conexión: ' + error.message, 'error');
    }
}

function editRecipe(recipeId) {
    console.log(`✏️ Editando receta ID: ${recipeId}`);
    const recipe = recipes.find(r => r.id === recipeId);
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }
    
    const productSelect = document.getElementById('recipe-product-select');
    const chefInput = document.getElementById('recipe-chef');
    const prepTimeInput = document.getElementById('recipe-prep-time');
    
    if (productSelect) productSelect.value = recipe.product_id;
    if (chefInput) chefInput.value = recipe.chef || '';
    if (prepTimeInput) prepTimeInput.value = recipe.prep_time || '';
    
    // Cargar ingredientes desde la receta
    currentRecipeIngredients = (recipe.ingredients || []).map(ing => {
        // Buscar el nombre de la materia prima
        const material = rawMaterials.find(m => m.id === ing.ingredient_id);
        const unit = units.find(u => u.id === ing.unit_id);
        return {
            materialId: ing.ingredient_id,
            name: material ? material.name : 'Ingrediente',
            quantity: parseFloat(ing.quantity),
            unit_id: ing.unit_id,
            unit_symbol: unit ? unit.symbol : 'ud'
        };
    });
    
    updateIngredientsList();
    editingRecipeId = recipe.id;
    
    const submitBtn = document.querySelector('#recipe-form .btn-primary');
    if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> Actualizar Receta';
    
    const formContainer = document.querySelector('.form-container');
    if (formContainer) formContainer.scrollIntoView({ behavior: 'smooth' });
    
    showNotification(`✏️ Editando receta: ${recipe.name || recipe.product_name}`, 'info');
}

async function deleteRecipe(recipeId) {
    const recipe = recipes.find(r => r.id === recipeId);
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }
    
    if (!confirm(`¿Eliminar la receta "${recipe.name || recipe.product_name}"?`)) return;
    
    try {
        const result = await apiCall(`/api/recipes/${recipe.product_id}`, { method: 'DELETE' });
        if (result.success) {
            showNotification('Receta eliminada', 'success');
            await loadRecipes();
            updateStatistics();
        } else {
            showNotification('Error: ' + (result.message || 'No se pudo eliminar'), 'error');
        }
    } catch (error) {
        console.error(error);
        showNotification('Error de conexión', 'error');
    }
}

function clearRecipeForm() {
    document.getElementById('recipe-form').reset();
    currentRecipeIngredients = [];
    updateIngredientsList();
    editingRecipeId = null;
    const submitBtn = document.querySelector('#recipe-form .btn-primary');
    if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-check-circle"></i> Guardar Receta';
}

// =============================================
// SIMULACIÓN DE VENTA (DESCUENTO DE INVENTARIO)
// =============================================

async function simulateSale() {
    const productSelect = document.getElementById('sale-product');
    const quantityInput = document.getElementById('sale-quantity');
    
    const productId = parseInt(productSelect.value);
    const quantity = parseInt(quantityInput.value);
    
    if (!productId || isNaN(productId) || !quantity || quantity <= 0) {
        showNotification('Seleccione producto y cantidad válida', 'warning');
        return;
    }
    
    const recipe = recipes.find(r => r.product_id === productId);
    if (!recipe) {
        showNotification('No hay receta para este producto', 'error');
        return;
    }
    
    // Verificar stock suficiente
    const stockIssues = [];
    for (const ing of recipe.ingredients) {
        const material = rawMaterials.find(m => m.id === ing.ingredient_id);
        if (!material) continue;
        
        let required = ing.quantity * quantity;
        // Convertir unidades si es necesario
        if (ing.unit_id && material.unit_id && ing.unit_id !== material.unit_id) {
            const fromUnit = units.find(u => u.id === ing.unit_id);
            const toUnit = units.find(u => u.id === material.unit_id);
            if (fromUnit && toUnit && fromUnit.category === toUnit.category) {
                required = (required * (fromUnit.conversion_factor || 1)) / (toUnit.conversion_factor || 1);
            }
        }
        if ((material.stock || 0) < required) {
            stockIssues.push(`${material.name}: requiere ${required.toFixed(2)} ${material.unit_symbol || 'ud'}, stock ${material.stock || 0}`);
        }
    }
    
    if (stockIssues.length > 0) {
        showNotification('Stock insuficiente:\n' + stockIssues.join('\n'), 'error');
        return;
    }
    
    // Realizar descuento
    for (const ing of recipe.ingredients) {
        const material = rawMaterials.find(m => m.id === ing.ingredient_id);
        if (!material) continue;
        
        let required = ing.quantity * quantity;
        if (ing.unit_id && material.unit_id && ing.unit_id !== material.unit_id) {
            const fromUnit = units.find(u => u.id === ing.unit_id);
            const toUnit = units.find(u => u.id === material.unit_id);
            if (fromUnit && toUnit && fromUnit.category === toUnit.category) {
                required = (required * (fromUnit.conversion_factor || 1)) / (toUnit.conversion_factor || 1);
            }
        }
        
        const previousStock = material.stock || 0;
        material.stock -= required;
        
        // Registrar en historial local
        inventoryHistory.push({
            product_id: material.id,
            product_name: material.name,
            movement_type: 'sale',
            quantity: -required,
            previous_quantity: previousStock,
            new_quantity: material.stock,
            reason: `Venta de ${recipe.name || recipe.product_name} x${quantity}`,
            created_at: new Date().toISOString()
        });
        
        // Actualizar en backend (opcional, no bloquear)
        try {
            await apiCall(`/api/products/${material.id}/stock`, {
                method: 'PUT',
                body: JSON.stringify({ stock: material.stock, reason: `Venta de ${recipe.name}` })
            });
        } catch (e) { console.warn('No se pudo actualizar stock en API', e); }
    }
    
    updateInventoryTable();
    updateHistoryTable();
    updateStatistics();
    updateStockAlerts();
    showNotification(`Venta de ${quantity} ${recipe.name} procesada`, 'success');
}

// =============================================
// GESTIÓN DE INVENTARIO (AGREGAR / AJUSTAR)
// =============================================

async function saveInventoryProduct(e) {
    e.preventDefault();
    const nameInput = document.getElementById('inventory-product-name');
    const quantityInput = document.getElementById('inventory-quantity');
    const unitSelect = document.getElementById('inventory-unit');
    const supplierInput = document.getElementById('inventory-supplier');
    const costInput = document.getElementById('inventory-cost');
    
    const unitId = parseInt(unitSelect.value);
    if (!unitId) {
        showNotification('Seleccione unidad', 'warning');
        return;
    }
    
    const productData = {
        name: nameInput.value.trim(),
        stock: parseFloat(quantityInput.value) || 0,
        unit_id: unitId,
        supplier: supplierInput.value.trim(),
        price: parseFloat(costInput.value) || 0,
        category: 'Materia Prima',
        is_raw_material: true,
        client_id: currentClientId
    };
    
    if (!productData.name || !productData.supplier) {
        showNotification('Nombre y proveedor son requeridos', 'warning');
        return;
    }
    
    try {
        const result = await apiCall('/api/products', { method: 'POST', body: JSON.stringify(productData) });
        if (result.success) {
            showNotification('Producto agregado', 'success');
            await loadProducts();
            document.getElementById('inventory-form').reset();
        } else {
            showNotification('Error: ' + result.message, 'error');
        }
    } catch (error) {
        console.error(error);
        showNotification('Error de conexión', 'error');
    }
}

async function adjustInventory() {
    const productSelect = document.getElementById('adjust-product');
    const adjustmentType = document.getElementById('adjust-type').value;
    const quantity = parseFloat(document.getElementById('adjust-quantity').value);
    const reason = document.getElementById('adjust-reason').value.trim();
    
    const productId = parseInt(productSelect.value);
    if (!productId || isNaN(quantity) || quantity <= 0 || !reason) {
        showNotification('Complete todos los campos', 'warning');
        return;
    }
    
    const product = rawMaterials.find(p => p.id === productId);
    if (!product) {
        showNotification('Producto no encontrado', 'error');
        return;
    }
    
    let newStock = product.stock || 0;
    if (adjustmentType === 'add') newStock += quantity;
    else if (adjustmentType === 'remove') newStock -= quantity;
    else if (adjustmentType === 'set') newStock = quantity;
    
    if (newStock < 0) {
        showNotification('Stock no puede ser negativo', 'error');
        return;
    }
    
    const previousStock = product.stock || 0;
    product.stock = newStock;
    
    // Registrar historial
    inventoryHistory.push({
        product_id: product.id,
        product_name: product.name,
        movement_type: 'adjustment',
        quantity: adjustmentType === 'add' ? quantity : -quantity,
        previous_quantity: previousStock,
        new_quantity: newStock,
        reason: reason,
        created_at: new Date().toISOString()
    });
    
    try {
        await apiCall(`/api/products/${product.id}/stock`, {
            method: 'PUT',
            body: JSON.stringify({ stock: newStock, reason: reason })
        });
    } catch (e) { console.warn(e); }
    
    updateInventoryTable();
    updateHistoryTable();
    updateStatistics();
    updateStockAlerts();
    showNotification(`Inventario ajustado: ${product.name} -> ${newStock} unidades`, 'success');
}

// =============================================
// ACTUALIZACIÓN DE TABLAS Y ESTADÍSTICAS
// =============================================

function updateRecipesTable() {
    const tbody = document.getElementById('recipes-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (recipes.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="empty-table">No hay recetas registradas</td></tr>`;
        return;
    }
    
    recipes.forEach(recipe => {
        const ingredientsList = (recipe.ingredients || []).map(ing => {
            const unitSym = units.find(u => u.id === ing.unit_id)?.symbol || 'ud';
            return `${ing.name || '?'} (${ing.quantity} ${unitSym})`;
        }).join(', ');
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${escapeHtml(recipe.name || recipe.product_name)}</td>
            <td>${ingredientsList || 'Sin ingredientes'}</td>
            <td>$${(recipe.cost_price || 0).toFixed(2)}</td>
            <td>
                <button class="action-btn primary" onclick="editRecipe(${recipe.id})">Editar</button>
                <button class="action-btn danger" onclick="deleteRecipe(${recipe.id})">Eliminar</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function updateInventoryTable() {
    const tbody = document.getElementById('inventory-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (rawMaterials.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-table">No hay materias primas</td></tr>`;
        return;
    }
    
    rawMaterials.forEach(p => {
        const unitSym = units.find(u => u.id === p.unit_id)?.symbol || 'ud';
        let statusClass = 'status-ok';
        let statusText = 'OK';
        if ((p.stock || 0) <= 0) { statusClass = 'status-out'; statusText = 'SIN STOCK'; }
        else if ((p.stock || 0) <= 5) { statusClass = 'status-critical'; statusText = 'BAJO'; }
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${escapeHtml(p.name)}</td>
            <td>${p.stock || 0}</td>
            <td>${unitSym}</td>
            <td>${p.supplier || ''}</td>
            <td>$${(p.price || 0).toFixed(2)}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>
                <button class="action-btn primary" onclick="editInventoryProduct(${p.id})">Editar</button>
                <button class="action-btn danger" onclick="deleteInventoryProduct(${p.id})">Eliminar</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function updateHistoryTable() {
    const tbody = document.getElementById('history-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (inventoryHistory.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-table">No hay movimientos</td></tr>`;
        return;
    }
    
    const sorted = [...inventoryHistory].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 50);
    sorted.forEach(m => {
        const date = new Date(m.created_at);
        const formatted = `${date.toLocaleDateString()} ${date.toLocaleTimeString().slice(0,5)}`;
        const typeText = m.movement_type === 'sale' ? 'Venta' : (m.movement_type === 'purchase' ? 'Compra' : 'Ajuste');
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${formatted}</td>
            <td>${escapeHtml(m.product_name)}</td>
            <td>${typeText}</td>
            <td>${m.quantity > 0 ? '+' : ''}${m.quantity}</td>
            <td>${m.previous_quantity}</td>
            <td>${m.new_quantity}</td>
            <td>${m.reason || ''}</td>
        `;
        tbody.appendChild(row);
    });
}

function updateStatistics() {
    const totalMP = rawMaterials.length;
    const lowStock = rawMaterials.filter(p => (p.stock || 0) > 0 && (p.stock || 0) <= 5).length;
    const outOfStock = rawMaterials.filter(p => (p.stock || 0) <= 0).length;
    const inventoryValue = rawMaterials.reduce((sum, p) => sum + ((p.stock || 0) * (p.price || 0)), 0);
    const totalRecipes = recipes.length;
    const totalSuppliers = [...new Set(rawMaterials.map(p => p.supplier).filter(Boolean))].length;
    
    const elements = {
        'total-products': totalMP,
        'total-suppliers': totalSuppliers,
        'total-cost': `$${inventoryValue.toFixed(2)}`,
        'pending-payments': `$${inventoryValue.toFixed(2)}`,
        'sidebar-total-recipes': totalRecipes,
        'sidebar-low-stock': lowStock + outOfStock,
        'sidebar-total-cost': `$${inventoryValue.toFixed(2)}`
    };
    
    for (const [id, value] of Object.entries(elements)) {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    }
}

function updateStockAlerts() {
    const alertEl = document.getElementById('sidebar-low-stock');
    if (alertEl) {
        const lowCount = rawMaterials.filter(p => (p.stock || 0) <= 5).length;
        alertEl.textContent = lowCount;
        alertEl.style.color = lowCount > 0 ? '#dc3545' : '';
    }
}

// =============================================
// FUNCIONES AUXILIARES
// =============================================

function showClientInfo() {
    const infoDiv = document.getElementById('client-info');
    if (infoDiv) {
        infoDiv.innerHTML = `<div class="client-badge"><i class="fas fa-user-tag"></i> Cliente ID: ${currentClientId}</div>`;
    }
}

function showNotification(message, type = 'info') {
    console.log(`📢 [${type}] ${message}`);
    let container = document.querySelector('.notification-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'notification-container';
        container.style.cssText = 'position:fixed;top:20px;right:20px;z-index:9999';
        document.body.appendChild(container);
    }
    const notif = document.createElement('div');
    notif.className = `notification notification-${type}`;
    notif.style.cssText = `padding:12px 20px;margin-bottom:10px;border-radius:4px;color:#fff;background:${type==='success'?'#28a745':type==='error'?'#dc3545':type==='warning'?'#ffc107':'#17a2b8'};box-shadow:0 2px 5px rgba(0,0,0,0.2)`;
    notif.innerHTML = `<div><i class="fas ${type==='success'?'fa-check-circle':type==='error'?'fa-exclamation-circle':type==='warning'?'fa-exclamation-triangle':'fa-info-circle'}"></i> ${message}</div>`;
    container.appendChild(notif);
    setTimeout(() => notif.remove(), 5000);
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

// Funciones globales requeridas por HTML
window.editRecipe = editRecipe;
window.deleteRecipe = deleteRecipe;
window.editInventoryProduct = editInventoryProduct;
window.deleteInventoryProduct = deleteInventoryProduct;
window.adjustInventory = adjustInventory;
window.simulateSale = simulateSale;
window.editIngredient = editIngredient;
window.removeIngredient = removeIngredient;
window.closeIngredientModal = closeIngredientModal;
window.addIngredient = addIngredient;

function editInventoryProduct(id) {
    const product = rawMaterials.find(p => p.id === id);
    if (!product) return;
    document.getElementById('inventory-product-name').value = product.name || '';
    document.getElementById('inventory-quantity').value = product.stock || 0;
    document.getElementById('inventory-unit').value = product.unit_id || '';
    document.getElementById('inventory-supplier').value = product.supplier || '';
    document.getElementById('inventory-cost').value = product.price || 0;
    showNotification('Editando producto. Al guardar se creará uno nuevo (por ahora).', 'info');
}

async function deleteInventoryProduct(id) {
    const product = rawMaterials.find(p => p.id === id);
    if (!product) return;
    if (!confirm(`¿Eliminar ${product.name}?`)) return;
    try {
        await apiCall(`/api/products/${id}`, { method: 'DELETE' });
        await loadProducts();
        showNotification('Producto eliminado', 'success');
    } catch (error) {
        showNotification('Error al eliminar', 'error');
    }
}

console.log('✅ recetas_inventario.js (versión corregida) cargado');
