// recetas_inventario.js - VERSIÓN COMPLETA ACTUALIZADA

// =============================================
// VARIABLES GLOBALES Y ESTADO DE LA APLICACIÓN
// =============================================

let products = [];
let recipes = [];
let rawMaterials = [];
let currentRecipeIngredients = [];
let editingRecipeId = null;
let inventoryHistory = [];

// =============================================
// INICIALIZACIÓN DE LA APLICACIÓN
// =============================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Inicializando módulo de Recetas e Inventario...');
    initializeApp();
});

async function initializeApp() {
    try {
        // Cargar todos los datos iniciales
        await Promise.all([
            loadProducts(),
            loadRecipes(),
            loadInventoryHistory()
        ]);
        
        setupEventListeners();
        updateStatistics();
        updateStockAlerts();
        
        console.log('✅ Aplicación inicializada correctamente');
    } catch (error) {
        console.error('❌ Error al inicializar la aplicación:', error);
        showNotification('Error al cargar los datos iniciales', 'error');
    }
}

// =============================================
// FUNCIONES API CALL MEJORADAS
// =============================================

async function apiCall(url, options = {}) {
    try {
        console.log(`📡 API Call: ${url}`);
        
        // Realizar la solicitud primero
        const response = await fetch(url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

        // Verificar el código de estado
        if (response.status === 500) {
            console.log(`⚠️  API retornó 500 para ${url}, usando datos locales`);
            
            if (url.includes('/api/recipes') && !options.method) {
                return { success: true, recipes: [] };
            }
            if (url.includes('/api/debug/recipes')) {
                return { success: true, debug_info: { table_exists: false, recipe_count: 0 } };
            }
            if (url.includes('/api/inventory/history')) {
                return { success: true, history: [] };
            }
            
            throw new Error(`Error HTTP ${response.status}`);
        }

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Error HTTP ${response.status}: ${errorText}`);
        }

        const result = await response.json();
        
        if (!result.success) {
            throw new Error(result.message || 'Error en la respuesta del servidor');
        }

        return result;
        
    } catch (error) {
        console.error(`❌ Error en API call ${url}:`, error);
        
        // Para endpoints de recetas, retornar vacío en lugar de lanzar error
        if (url.includes('/api/recipes') && !options.method) {
            return { success: true, recipes: [] };
        }
        
        // Para debug recipes, retornar información básica
        if (url.includes('/api/debug/recipes')) {
            return { 
                success: true, 
                debug_info: { 
                    table_exists: false, 
                    recipe_count: 0,
                    note: 'Error de conexión con API' 
                } 
            };
        }
        
        // Para historial, retornar array vacío
        if (url.includes('/api/inventory/history')) {
            return { success: true, history: [] };
        }
        
        throw error;
    }
}

// =============================================
// CARGA DE DATOS DESDE LAS APIS
// =============================================

async function loadProducts() {
    try {
        console.log('📦 Cargando productos desde API...');
        const result = await apiCall('/api/products/with-materia-prima');
        
        products = result.products || [];
        
        // Filtrar materias primas de forma más robusta
        rawMaterials = products.filter(p => {
            // Verificar múltiples formas de identificar materias primas
            const categoryName = (p.category || p.categoria || '').toLowerCase();
            const name = (p.name || p.nombre || '').toLowerCase();
            
            const isRawMaterial = 
                p.is_raw_material === true ||
                p.es_materia_prima === true ||
                categoryName.includes('materia') ||
                categoryName.includes('materia prima') ||
                categoryName.includes('materia-prima') ||
                categoryName.includes('materiaprima') ||
                categoryName.includes('insumo') ||
                categoryName.includes('raw material') ||
                categoryName.includes('ingrediente') ||
                name.includes('(mp)') ||
                p.supplier || // Si tiene proveedor, es materia prima
                p.location || // Si tiene ubicación, es materia prima
                p.payment_status; // Si tiene estado de pago, es materia prima
            
            return isRawMaterial;
        });
        
        console.log(`✅ Productos cargados: ${products.length}`);
        console.log(`✅ Materias primas identificadas: ${rawMaterials.length}`);
        
        // Mostrar en consola para debugging
        rawMaterials.forEach((mp, i) => {
            console.log(`📦 Materia prima ${i+1}: ${mp.name || mp.nombre} (Categoría: ${mp.category || mp.categoria || 'Sin categoría'})`);
        });
        
        updateProductSelectors();
        updateInventoryTable();
        
        return products;
        
    } catch (error) {
        console.error('❌ Error al cargar productos:', error);
        showNotification('Error al cargar productos. Revisa tu conexión.', 'error');
        
        products = [];
        rawMaterials = [];
        
        updateProductSelectors();
        updateInventoryTable();
        
        return products;
    }
}

async function loadRecipes() {
    try {
        console.log('📋 Cargando recetas...');
        
        try {
            const result = await apiCall('/api/recipes');
            
            // Transformar datos para la estructura esperada
            recipes = (result.recipes || []).map(recipe => ({
                ...recipe,
                // Asegurar que tenemos un ID único
                id: recipe.id || recipe.product_id,
                // Si no hay ingredients, usar array vacío
                ingredients: recipe.ingredients || [],
                // Si no hay name, usar product_name
                name: recipe.name || recipe.product_name || `Receta ${recipe.product_id}`
            }));
            
            console.log(`✅ Recetas cargadas desde API: ${recipes.length} productos con recetas`);
            
            // Guardar en localStorage como respaldo
            localStorage.setItem('recipes', JSON.stringify(recipes));
            
        } catch (apiError) {
            console.log('⚠️  No se pudo cargar desde API, usando localStorage...');
            
            // Cargar de localStorage
            const savedRecipes = localStorage.getItem('recipes');
            if (savedRecipes) {
                try {
                    recipes = JSON.parse(savedRecipes);
                    console.log(`✅ Recetas cargadas desde localStorage: ${recipes.length}`);
                } catch (parseError) {
                    console.error('❌ Error al parsear recetas de localStorage:', parseError);
                    recipes = getSampleRecipes();
                }
            } else {
                recipes = getSampleRecipes();
                console.log('ℹ️  No hay recetas guardadas localmente, usando datos de muestra');
            }
        }
        
        updateRecipesTable();
        return recipes;
        
    } catch (error) {
        console.error('❌ Error crítico al cargar recetas:', error);
        recipes = getSampleRecipes();
        updateRecipesTable();
        return recipes;
    }
}

function getSampleRecipes() {
    return [
        {
            id: 1,
            name: "Pizza Margarita",
            description: "Pizza clásica italiana",
            product_id: 1,
            product_name: "Pizza Margarita",
            cost_price: 3.50,
            ingredients: [
                { materialId: 1, name: "Harina de Trigo", quantity: 0.3, unit: "kg" },
                { materialId: 3, name: "Queso Mozzarella", quantity: 0.2, unit: "kg" },
                { materialId: 4, name: "Tomate", quantity: 0.15, unit: "kg" }
            ],
            created_at: new Date().toISOString()
        },
        {
            id: 2,
            name: "Hamburguesa Clásica",
            description: "Hamburguesa con carne de res",
            product_id: 2,
            product_name: "Hamburguesa Clásica",
            cost_price: 2.75,
            ingredients: [
                { materialId: 5, name: "Carne de Res", quantity: 0.25, unit: "kg" },
                { materialId: 6, name: "Pan de Hamburguesa", quantity: 2, unit: "unidades" },
                { materialId: 7, name: "Lechuga", quantity: 0.05, unit: "kg" }
            ],
            created_at: new Date().toISOString()
        }
    ];
}

async function loadInventoryHistory() {
    try {
        console.log('📊 Intentando cargar historial desde API...');
        const result = await apiCall('/api/inventory/history');
        
        inventoryHistory = result.history || [];
        console.log(`✅ Historial cargado desde API: ${inventoryHistory.length} registros`);
        
        updateHistoryTable();
        return inventoryHistory;
        
    } catch (error) {
        console.log('ℹ️  No hay API de historial disponible. Continuando con historial local...');
        
        // Cargar historial de localStorage si existe
        try {
            const savedHistory = localStorage.getItem('inventoryHistory');
            if (savedHistory) {
                inventoryHistory = JSON.parse(savedHistory);
                console.log(`✅ Historial cargado desde localStorage: ${inventoryHistory.length} registros`);
            } else {
                inventoryHistory = [];
                console.log('ℹ️  No hay historial guardado localmente');
            }
        } catch (localError) {
            console.error('❌ Error al cargar historial de localStorage:', localError);
            inventoryHistory = [];
        }
        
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
    
    // Botón de diagnóstico (solo en desarrollo)
    const debugBtn = document.getElementById('debug-selectors-btn');
    if (debugBtn) {
        debugBtn.addEventListener('click', debugProductSelectors);
    }
    
    console.log('✅ Event listeners configurados correctamente');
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
        // Preparar datos para la API
        const recipeData = {
            product_id: productId,
            chef: chef,
            prep_time: prepTime,
            ingredients: currentRecipeIngredients.map(ing => ({
                ingredient_id: ing.materialId,
                quantity: ing.quantity,
                unit: ing.unit
            }))
        };
        
        // Intentar guardar en la API
        try {
            const result = await apiCall('/api/recipes', {
                method: 'POST',
                body: JSON.stringify(recipeData)
            });
            
            if (result.success) {
                showNotification('✅ Receta guardada en el servidor', 'success');
                // Recargar recetas desde la API
                await loadRecipes();
            }
        } catch (apiError) {
            console.log('ℹ️  API no disponible, guardando localmente...');
            
            // Obtener nombre del producto
            const product = products.find(p => p.id === productId && !rawMaterials.some(rm => rm.id === p.id));
            const productName = product ? product.name : `Producto ${productId}`;
            
            // Guardar localmente
            const newRecipe = {
                id: editingRecipeId || Date.now(),
                name: productName,
                product_id: productId,
                product_name: productName,
                chef: chef,
                prep_time: prepTime,
                ingredients: [...currentRecipeIngredients],
                created_at: new Date().toISOString()
            };
            
            if (editingRecipeId) {
                const index = recipes.findIndex(r => r.id === editingRecipeId);
                if (index !== -1) {
                    recipes[index] = newRecipe;
                    showNotification('✅ Receta actualizada localmente', 'success');
                }
            } else {
                recipes.push(newRecipe);
                showNotification('✅ Receta guardada localmente', 'success');
            }
            
            // Guardar en localStorage para persistencia
            localStorage.setItem('recipes', JSON.stringify(recipes));
        }
        
        // Limpiar formulario
        clearRecipeForm();
        
        // Actualizar tabla
        updateRecipesTable();
        updateStatistics();
        
    } catch (error) {
        console.error('❌ Error al guardar receta:', error);
        showNotification('Error al guardar la receta', 'error');
    }
}

function editRecipe(recipeId) {
    const recipe = recipes.find(r => r.id === recipeId);
    
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }
    
    console.log(`✏️ Editando receta ID: ${recipeId}`);
    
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
        editingRecipeId = recipe.id;
        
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

function deleteRecipe(recipeId) {
    const recipe = recipes.find(r => r.id === recipeId);
    
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }
    
    if (confirm(`¿Está seguro de que desea eliminar la receta "${recipe.name}"?`)) {
        // Intentar eliminar de la API
        try {
            apiCall(`/api/recipes/${recipeId}`, {
                method: 'DELETE'
            }).then(result => {
                if (result.success) {
                    // Eliminar de la lista local
                    recipes = recipes.filter(r => r.id !== recipeId);
                    showNotification(`✅ Receta "${recipe.name}" eliminada del servidor`, 'success');
                }
            }).catch(error => {
                // Si la API falla, eliminar localmente
                recipes = recipes.filter(r => r.id !== recipeId);
                localStorage.setItem('recipes', JSON.stringify(recipes));
                showNotification(`✅ Receta "${recipe.name}" eliminada localmente`, 'warning');
            });
        } catch (error) {
            // Eliminar localmente
            recipes = recipes.filter(r => r.id !== recipeId);
            localStorage.setItem('recipes', JSON.stringify(recipes));
            showNotification(`✅ Receta "${recipe.name}" eliminada localmente`, 'warning');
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
            if (rawMaterial.stock < requiredQuantity) {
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
            const previousStock = rawMaterial.stock;
            
            // Descontar
            rawMaterial.stock -= requiredQuantity;
            
            // Registrar en historial local
            inventoryHistory.push({
                product_id: rawMaterial.id,
                product_name: rawMaterial.name,
                movement_type: 'sale',
                quantity: -requiredQuantity,
                previous_quantity: previousStock,
                new_quantity: rawMaterial.stock,
                reason: `Venta de ${recipe.name} - ${quantity} unidades`,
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
                        reason: `Venta de ${recipe.name}`
                    })
                });
            } catch (apiError) {
                console.log('ℹ️  No se pudo actualizar stock en la API, continuando localmente...');
            }
        }
        
        // Guardar cambios en localStorage
        localStorage.setItem('products', JSON.stringify(products));
        localStorage.setItem('inventoryHistory', JSON.stringify(inventoryHistory));
        
        // Actualizar interfaz
        updateInventoryTable();
        updateHistoryTable();
        updateStatistics();
        updateStockAlerts();
        
        // Mostrar resumen
        let summary = `✅ Venta procesada:\nProducto: ${recipe.name}\nCantidad: ${quantity}\n\nDescuentos aplicados:\n`;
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
        is_raw_material: true  // Los productos del inventario son materias primas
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
        const previousStock = product.stock;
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
                    reason: reason
                })
            });
            
            if (result.success) {
                // Recargar productos
                await loadProducts();
            }
        } catch (apiError) {
            // Si la API falla, actualizar localmente
            product.stock = newStock;
            localStorage.setItem('products', JSON.stringify(products));
            showNotification('✅ Ajuste realizado localmente', 'warning');
        }
        
        // Registrar en historial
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
        
        // Guardar en localStorage
        localStorage.setItem('inventoryHistory', JSON.stringify(inventoryHistory));
        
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
    
    // Limpiar opciones existentes
    if (productSelect) {
        productSelect.innerHTML = '<option value="">-- Seleccionar producto --</option>';
    }
    
    if (ingredientSelect) {
        ingredientSelect.innerHTML = '<option value="">Seleccionar materia prima</option>';
    }
    
    // Obtener IDs de materias primas
    const rawMaterialIds = rawMaterials.map(rm => rm.id);
    
    // Filtrar productos que NO son materias primas (productos finales)
    const finalProducts = products.filter(p => !rawMaterialIds.includes(p.id));
    
    // Agregar productos finales (NO materias primas) al selector de recetas
    finalProducts.forEach(product => {
        if (productSelect) {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = product.name || product.nombre || `Producto ${product.id}`;
            productSelect.appendChild(option);
        }
    });
    
    // Agregar SOLO materias primas al selector de ingredientes
    rawMaterials.forEach(product => {
        if (ingredientSelect) {
            const option = document.createElement('option');
            option.value = product.id;
            const productName = product.name || product.nombre || `Materia prima ${product.id}`;
            const productStock = product.stock || 0;
            const productUnit = product.unit || product.unidad || 'unidad';
            option.textContent = `${productName} (Stock: ${productStock} ${productUnit})`;
            ingredientSelect.appendChild(option);
        }
    });
    
    console.log(`✅ Selectores actualizados: ${finalProducts.length} productos finales, ${rawMaterials.length} materias primas`);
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
        
        row.innerHTML = `
            <td>${recipe.name || recipe.product_name || 'Sin nombre'}</td>
            <td>
                <div class="ingredients-preview">
                    ${recipe.ingredients.slice(0, 3).map(ing => 
                        `${ing.name || ing.ingredient_name} (${ing.quantity} ${ing.unit})`
                    ).join(', ')}
                    ${recipe.ingredients.length > 3 ? `... +${recipe.ingredients.length - 3} más` : ''}
                    ${recipe.ingredients.length === 0 ? 'Sin ingredientes' : ''}
                </div>
            </td>
            <td>${recipe.prep_time || recipe.ingredients?.length || 0} min</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" onclick="editRecipe(${recipe.id})" title="Editar receta">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="action-btn danger" onclick="deleteRecipe(${recipe.id})" title="Eliminar receta">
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
        
        // Determinar clase de estado según stock y estado de pago
        let statusClass = 'status-ok';
        let statusText = 'OK';
        
        if (product.stock <= 0) {
            statusClass = 'status-out';
            statusText = 'SIN STOCK';
        } else if (product.stock <= 5) { // Stock bajo
            statusClass = 'status-critical';
            statusText = 'BAJO';
        }
        
        // Para estado de pago
        const paymentClass = product.payment_status === 'Pagado' ? 'status-paid' : 'status-pending';
        const paymentText = product.payment_status || 'Pendiente';
        
        row.innerHTML = `
            <td>${product.name || product.nombre}</td>
            <td>${product.stock || 0}</td>
            <td>${product.unit || product.unidad || 'unidad'}</td>
            <td>${product.location || 'Almacén'}</td>
            <td>${product.supplier || ''}</td>
            <td>$${(product.price || 0).toFixed(2)}</td>
            <td><span class="status-badge ${paymentClass}">${paymentText}</span></td>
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
        
        row.innerHTML = `
            <td>${formattedDate}</td>
            <td>${movement.product_name || 'Producto'}</td>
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
        const totalProducts = products.length;
        const totalRawMaterials = rawMaterials.length;
        
        const lowStock = rawMaterials.filter(p => {
            return p.stock > 0 && p.stock <= 5; // Stock bajo si es <= 5
        }).length;
        
        const outOfStock = rawMaterials.filter(p => (p.stock || 0) <= 0).length;
        
        const inventoryValue = rawMaterials.reduce((total, p) => {
            return total + ((p.stock || 0) * (p.price || 0));
        }, 0);
        
        // Calcular pagos pendientes
        const pendingPayments = rawMaterials
            .filter(p => p.payment_status === 'Pendiente' || p.payment_status === 'Pendiente de pago')
            .reduce((total, p) => total + ((p.stock || 0) * (p.price || 0)), 0);
        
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
        updateElement('total-suppliers', totalSuppliers);
        updateElement('total-cost', `$${inventoryValue.toFixed(2)}`);
        updateElement('pending-payments', `$${pendingPayments.toFixed(2)}`);
        
        // Actualizar sidebar
        updateElement('sidebar-total-recipes', totalRecipes);
        updateElement('sidebar-low-stock', lowStock + outOfStock);
        updateElement('sidebar-total-cost', `$${inventoryValue.toFixed(2)}`);
        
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
        return (p.stock || 0) <= 5; // Stock bajo o sin stock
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
// FUNCIONES DE DIAGNÓSTICO
// =============================================

function debugProductSelectors() {
    console.log('🔍 Diagnóstico de selectores de productos:');
    
    const productSelect = document.getElementById('recipe-product-select');
    const ingredientSelect = document.getElementById('ingredient-material');
    
    console.log(`- Selector de productos (receta): ${productSelect?.children.length || 0} opciones`);
    console.log(`- Selector de ingredientes: ${ingredientSelect?.children.length || 0} opciones`);
    
    // Mostrar contenido de los selectores
    if (productSelect) {
        console.log('📋 Productos en selector de recetas (NO deben ser materias primas):');
        Array.from(productSelect.children).forEach(option => {
            console.log(`  ${option.value}: ${option.textContent}`);
        });
    }
    
    if (ingredientSelect) {
        console.log('📋 Materias primas en selector de ingredientes (SOLO materias primas):');
        Array.from(ingredientSelect.children).forEach(option => {
            console.log(`  ${option.value}: ${option.textContent}`);
        });
    }
    
    console.log(`📦 Total de productos cargados: ${products.length}`);
    console.log(`📦 Materias primas identificadas: ${rawMaterials.length}`);
    
    // Mostrar detalles de materias primas
    console.log('📋 Lista de materias primas identificadas:');
    rawMaterials.forEach((mp, i) => {
        console.log(`  ${i+1}. ID: ${mp.id}, Nombre: ${mp.name || mp.nombre}, Categoría: ${mp.category || mp.categoria || 'Sin categoría'}, is_raw_material: ${mp.is_raw_material}`);
    });
    
    // Mostrar detalles de productos no materias primas
    const rawMaterialIds = rawMaterials.map(rm => rm.id);
    const finalProducts = products.filter(p => !rawMaterialIds.includes(p.id));
    console.log('📋 Productos finales (no materias primas):');
    finalProducts.forEach((p, i) => {
        console.log(`  ${i+1}. ID: ${p.id}, Nombre: ${p.name || p.nombre}, Categoría: ${p.category || p.categoria || 'Sin categoría'}`);
    });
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
window.debugProductSelectors = debugProductSelectors;

// Función para probar receta específica
function testRecipe(recipeId) {
    const recipe = recipes.find(r => r.id === recipeId);
    
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }
    
    const quantity = prompt(`¿Cuántas unidades de "${recipe.name}" desea procesar?`, "1");
    
    if (!quantity || isNaN(quantity) || parseInt(quantity) <= 0) {
        showNotification('Cantidad inválida', 'warning');
        return;
    }
    
    showNotification(`✅ Listo para procesar ${quantity} unidades de ${recipe.name}.`, 'info');
}

function showProductDetail(productId) {
    const product = rawMaterials.find(p => p.id === productId);
    if (!product) return;
    
    const detail = `
        <strong>${product.name || product.nombre}</strong><br>
        <small>Proveedor: ${product.supplier || 'No especificado'}</small><br>
        <small>Stock: ${product.stock || 0} ${product.unit || product.unidad || 'unidad'}</small><br>
        <small>Precio: $${(product.price || 0).toFixed(2)}</small><br>
        <small>Estado de pago: ${product.payment_status || 'Pendiente'}</small>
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
        nameInput.value = product.name || product.nombre || '';
        quantityInput.value = product.stock || 0;
        unitSelect.value = product.unit || product.unidad || 'unidad';
        if (locationInput) locationInput.value = product.location || '';
        supplierInput.value = product.supplier || '';
        costInput.value = product.price || 0;
        if (paymentStatusSelect) paymentStatusSelect.value = product.payment_status || 'Pendiente';
        if (notesInput) notesInput.value = product.notes || '';
        
        showNotification(`✏️ Editando producto: ${product.name || product.nombre}. Recuerda que esto creará un nuevo producto.`, 'info');
        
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
    
    if (confirm(`¿Está seguro de que desea eliminar "${product.name || product.nombre}" del inventario?`)) {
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
                    
                    showNotification(`✅ Producto "${product.name || product.nombre}" eliminado del servidor`, 'success');
                }
            }).catch(error => {
                // Si la API falla, eliminar localmente
                products = products.filter(p => p.id !== productId);
                rawMaterials = rawMaterials.filter(p => p.id !== productId);
                
                // Guardar en localStorage
                localStorage.setItem('products', JSON.stringify(products));
                
                // Actualizar interfaz
                updateProductSelectors();
                updateInventoryTable();
                updateStatistics();
                updateStockAlerts();
                
                showNotification(`✅ Producto "${product.name || product.nombre}" eliminado localmente`, 'warning');
            });
        } catch (error) {
            // Eliminar localmente
            products = products.filter(p => p.id !== productId);
            rawMaterials = rawMaterials.filter(p => p.id !== productId);
            
            // Guardar en localStorage
            localStorage.setItem('products', JSON.stringify(products));
            
            // Actualizar interfaz
            updateProductSelectors();
            updateInventoryTable();
            updateStatistics();
            updateStockAlerts();
            
            showNotification(`✅ Producto "${product.name || product.nombre}" eliminado localmente`, 'warning');
        }
    }
}

// =============================================
// INICIALIZACIÓN COMPLETA
// =============================================

console.log('✅ Módulo de Recetas e Inventario cargado correctamente');
