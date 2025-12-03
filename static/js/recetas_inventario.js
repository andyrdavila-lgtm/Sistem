// recetas_inventario.js - VERSIÓN CORREGIDA CON NOMBRES CORRECTOS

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
        const response = await fetch(url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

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
        showNotification('Error de comunicación: ' + error.message, 'error');
        throw error;
    }
}

// =============================================
// CARGA DE DATOS DESDE LAS APIS
// =============================================

async function loadProducts() {
    try {
        console.log('📦 Cargando productos desde API...');
        const result = await apiCall('/api/products');
        
        products = result.products || [];
        
        // Filtrar materias primas (ajusta según tu categoría)
        rawMaterials = products.filter(p => 
            p.category === 'Materia Prima' || 
            p.category === 'MATERIA_PRIMA'
        );
        
        console.log(`✅ Productos cargados: ${products.length}`);
        console.log(`✅ Materias primas: ${rawMaterials.length}`);
        
        updateProductSelectors();
        updateInventoryTable();
        
        return products;
        
    } catch (error) {
        console.error('❌ Error al cargar productos:', error);
        throw error;
    }
}

async function loadRecipes() {
    try {
        console.log('📋 Cargando recetas desde API...');
        const result = await apiCall('/api/recipes');
        
        recipes = result.recipes || [];
        console.log(`✅ Recetas cargadas: ${recipes.length}`);
        
        updateRecipesTable();
        return recipes;
        
    } catch (error) {
        console.error('❌ Error al cargar recetas:', error);
        showNotification('Error al cargar las recetas', 'warning');
        return [];
    }
}

async function loadInventoryHistory() {
    try {
        console.log('📊 Cargando historial de movimientos...');
        const result = await apiCall('/api/inventory/history');
        
        inventoryHistory = result.history || [];
        console.log(`✅ Historial cargado: ${inventoryHistory.length} registros`);
        
        updateHistoryTable();
        return inventoryHistory;
        
    } catch (error) {
        console.error('❌ Error al cargar historial:', error);
        return [];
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
    const recipeNameInput = document.getElementById('recipe-name');
    const descriptionInput = document.getElementById('recipe-description');
    const costPriceInput = document.getElementById('recipe-cost-price');
    
    if (!productSelect || !recipeNameInput) {
        showNotification('Error: Formulario incompleto', 'error');
        return;
    }
    
    const productId = parseInt(productSelect.value);
    const recipeName = recipeNameInput.value.trim();
    const description = descriptionInput ? descriptionInput.value.trim() : '';
    const costPrice = costPriceInput ? parseFloat(costPriceInput.value) : 0;
    
    // Validaciones
    if (!productId || isNaN(productId)) {
        showNotification('Por favor seleccione un producto', 'warning');
        productSelect.focus();
        return;
    }
    
    if (!recipeName) {
        showNotification('Por favor ingrese el nombre de la receta', 'warning');
        recipeNameInput.focus();
        return;
    }
    
    if (currentRecipeIngredients.length === 0) {
        showNotification('Debe agregar al menos un ingrediente a la receta', 'warning');
        return;
    }
    
    // Preparar datos para la API
    const recipeData = {
        name: recipeName,
        description: description,
        product_id: productId,
        cost_price: costPrice,
        ingredients: currentRecipeIngredients.map(ing => ({
            ingredient_id: ing.materialId,
            quantity: ing.quantity,
            unit: ing.unit
        }))
    };
    
    try {
        let result;
        
        if (editingRecipeId) {
            // Actualizar receta existente
            console.log(`✏️ Actualizando receta ID: ${editingRecipeId}`);
            result = await apiCall(`/api/recipes/${editingRecipeId}`, {
                method: 'PUT',
                body: JSON.stringify(recipeData)
            });
            
            showNotification('✅ Receta actualizada correctamente', 'success');
        } else {
            // Nueva receta
            console.log('🆕 Creando nueva receta');
            result = await apiCall('/api/recipes', {
                method: 'POST',
                body: JSON.stringify(recipeData)
            });
            
            showNotification('✅ Receta guardada correctamente', 'success');
        }
        
        // Limpiar formulario
        clearRecipeForm();
        
        // Recargar datos
        await loadRecipes();
        updateStatistics();
        
        console.log('📋 Resultado del guardado:', result);
        
    } catch (error) {
        console.error('❌ Error al guardar receta:', error);
        showNotification('Error al guardar la receta: ' + error.message, 'error');
    }
}

async function editRecipe(recipeId) {
    try {
        console.log(`✏️ Cargando receta para edición ID: ${recipeId}`);
        
        const result = await apiCall(`/api/recipes/${recipeId}`);
        const recipe = result.recipe;
        
        if (!recipe) {
            showNotification('Receta no encontrada', 'error');
            return;
        }
        
        // Llenar formulario con datos de la receta
        const recipeNameInput = document.getElementById('recipe-name');
        const descriptionInput = document.getElementById('recipe-description');
        const productSelect = document.getElementById('recipe-product-select');
        const costPriceInput = document.getElementById('recipe-cost-price');
        
        if (recipeNameInput && productSelect) {
            recipeNameInput.value = recipe.name || '';
            if (descriptionInput) descriptionInput.value = recipe.description || '';
            productSelect.value = recipe.product_id || '';
            if (costPriceInput) costPriceInput.value = recipe.cost_price || '';
            
            // Cargar ingredientes
            currentRecipeIngredients = recipe.ingredients.map(ing => ({
                materialId: ing.ingredient_id,
                name: ing.ingredient_name || `Ingrediente ${ing.ingredient_id}`,
                quantity: ing.quantity,
                unit: ing.unit
            }));
            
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
        
    } catch (error) {
        console.error('❌ Error al cargar receta para edición:', error);
        showNotification('Error al cargar la receta', 'error');
    }
}

async function deleteRecipe(recipeId) {
    if (!confirm('¿Está seguro de que desea eliminar esta receta?')) {
        return;
    }
    
    try {
        console.log(`🗑️ Eliminando receta ID: ${recipeId}`);
        
        const result = await apiCall(`/api/recipes/${recipeId}`, {
            method: 'DELETE'
        });
        
        if (result.success) {
            // Recargar recetas
            await loadRecipes();
            updateStatistics();
            
            showNotification('✅ Receta eliminada correctamente', 'success');
        }
        
    } catch (error) {
        console.error('❌ Error al eliminar receta:', error);
        showNotification('Error al eliminar la receta: ' + error.message, 'error');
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
        console.log(`🛒 Simulando venta: Producto ${productId}, Cantidad ${quantity}`);
        
        const result = await apiCall('/api/sales/process-recipe', {
            method: 'POST',
            body: JSON.stringify({
                product_id: productId,
                quantity: quantity,
                movement_type: 'sale',
                reason: 'Venta simulada desde módulo de recetas'
            })
        });
        
        if (result.success) {
            showNotification(`✅ Venta procesada correctamente. Inventario actualizado.`, 'success');
            
            // Recargar datos actualizados
            await loadProducts();
            await loadInventoryHistory();
            updateStatistics();
            updateStockAlerts();
            
            // Mostrar resumen del descuento
            if (result.discount_details) {
                console.log('📋 Detalle del descuento:', result.discount_details);
                
                let message = '📊 Descuento aplicado:\n';
                result.discount_details.forEach(item => {
                    message += `\n• ${item.ingredient_name}: ${item.discount_quantity} ${item.unit}`;
                });
                
                // Mostrar en modal o alerta
                alert(message);
            }
        }
        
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
    const categorySelect = document.getElementById('inventory-category');
    const priceInput = document.getElementById('inventory-price');
    const minStockInput = document.getElementById('inventory-min-stock');
    
    if (!nameInput || !quantityInput || !unitSelect || !categorySelect) {
        showNotification('Error: Formulario incompleto', 'error');
        return;
    }
    
    const name = nameInput.value.trim();
    const quantity = parseFloat(quantityInput.value);
    const unit = unitSelect.value;
    const category = categorySelect.value;
    const price = priceInput ? parseFloat(priceInput.value) : 0;
    const minStock = minStockInput ? parseFloat(minStockInput.value) : 0;
    
    // Validaciones
    if (!name) {
        showNotification('Por favor ingrese el nombre del producto', 'warning');
        nameInput.focus();
        return;
    }
    
    if (isNaN(quantity) || quantity < 0) {
        showNotification('Por favor ingrese una cantidad válida', 'warning');
        quantityInput.focus();
        return;
    }
    
    if (!category) {
        showNotification('Por favor seleccione una categoría', 'warning');
        categorySelect.focus();
        return;
    }
    
    try {
        const productData = {
            name: name,
            stock: quantity,
            unit: unit,
            category: category,
            price: price,
            low_stock_threshold: minStock,
            is_active: true
        };
        
        console.log('📤 Enviando datos:', productData);
        
        let result;
        
        // Nueva producto
        console.log('🆕 Creando nuevo producto');
        result = await apiCall('/api/products', {
            method: 'POST',
            body: JSON.stringify(productData)
        });
        
        showNotification('✅ Producto agregado al inventario', 'success');
        
        // Limpiar formulario
        const inventoryForm = document.getElementById('inventory-form');
        if (inventoryForm) {
            inventoryForm.reset();
        }
        
        // Recargar productos
        await loadProducts();
        updateStatistics();
        
        console.log('📋 Resultado del guardado:', result);
        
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
        console.log(`⚙️ Ajustando inventario: Producto ${productId}, Tipo: ${adjustmentType}, Cantidad: ${quantity}`);
        
        const result = await apiCall('/api/inventory/adjust', {
            method: 'POST',
            body: JSON.stringify({
                product_id: productId,
                adjustment_type: adjustmentType,
                quantity: quantity,
                reason: reason
            })
        });
        
        if (result.success) {
            showNotification('✅ Inventario ajustado correctamente', 'success');
            
            // Recargar datos
            await loadProducts();
            await loadInventoryHistory();
            updateStatistics();
            updateStockAlerts();
            
            // Limpiar formulario
            quantityInput.value = '';
            reasonInput.value = '';
        }
        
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
    [productSelect, ingredientSelect, saleProductSelect, adjustProductSelect].forEach(select => {
        if (select) {
            select.innerHTML = '<option value="">-- Seleccionar --</option>';
        }
    });
    
    // Agregar productos al selector (productos finales)
    const finalProducts = products.filter(p => 
        p.category !== 'Materia Prima' && 
        p.category !== 'MATERIA_PRIMA'
    );
    
    finalProducts.forEach(product => {
        if (productSelect) {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (Stock: ${product.stock})`;
            productSelect.appendChild(option);
        }
        
        if (saleProductSelect) {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (Stock: ${product.stock})`;
            saleProductSelect.appendChild(option);
        }
    });
    
    // Agregar materias primas al selector
    rawMaterials.forEach(product => {
        if (ingredientSelect) {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (Stock: ${product.stock} ${product.unit || 'unidad'})`;
            ingredientSelect.appendChild(option);
        }
        
        if (adjustProductSelect) {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (Stock: ${product.stock})`;
            adjustProductSelect.appendChild(option);
        }
    });
    
    console.log('✅ Selectores de productos actualizados');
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
                <td colspan="5" class="empty-table">
                    <i class="fas fa-book"></i>
                    <p>No hay recetas registradas</p>
                </td>
            </tr>
        `;
        return;
    }
    
    recipes.forEach(recipe => {
        const row = document.createElement('tr');
        
        // Calcular costo total de la receta
        const totalCost = recipe.ingredients.reduce((total, ing) => {
            return total + (ing.quantity * (ing.unit_price || 0));
        }, 0);
        
        row.innerHTML = `
            <td>
                <strong>${recipe.name || recipe.product_name}</strong>
                <div class="recipe-meta">Producto: ${recipe.product_name}</div>
            </td>
            <td>
                <div class="ingredients-preview">
                    ${recipe.ingredients.slice(0, 2).map(ing => 
                        `${ing.ingredient_name} (${ing.quantity} ${ing.unit})`
                    ).join(', ')}
                    ${recipe.ingredients.length > 2 ? `... +${recipe.ingredients.length - 2} más` : ''}
                </div>
            </td>
            <td>${recipe.ingredients.length} ingredientes</td>
            <td>$${totalCost.toFixed(2)}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" onclick="editRecipe(${recipe.id})" title="Editar receta">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="action-btn danger" onclick="deleteRecipe(${recipe.id})" title="Eliminar receta">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                    <button class="action-btn success" onclick="testRecipe(${recipe.id})" title="Probar receta">
                        <i class="fas fa-utensils"></i> Probar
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
        let isCritical = false;
        
        const minStock = product.low_stock_threshold || 5;
        
        if (product.stock <= 0) {
            statusClass = 'status-out';
            statusText = 'SIN STOCK';
            isCritical = true;
        } else if (product.stock <= minStock) {
            statusClass = 'status-critical';
            statusText = 'BAJO';
            isCritical = true;
        } else if (product.stock <= minStock * 2) {
            statusClass = 'status-warning';
            statusText = 'ALERTA';
        }
        
        row.innerHTML = `
            <td>
                <div class="product-name ${isCritical ? 'critical-stock' : ''}">
                    ${product.name}
                    ${isCritical ? '<i class="fas fa-exclamation-triangle"></i>' : ''}
                </div>
                <small class="text-muted">${product.category}</small>
            </td>
            <td>${product.stock}</td>
            <td>${product.unit || 'unidad'}</td>
            <td>${minStock}</td>
            <td>$${(product.price || 0).toFixed(2)}</td>
            <td>
                <span class="status-badge ${statusClass}">
                    ${statusText}
                </span>
            </td>
            <td>${product.location || 'Almacén'}</td>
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
        console.error('❌ No se encontró el tbody de historial');
        return;
    }
    
    tbody.innerHTML = '';
    
    if (inventoryHistory.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-table">
                    <i class="fas fa-history"></i>
                    <p>No hay historial de movimientos</p>
                </td>
            </tr>
        `;
        return;
    }
    
    // Mostrar solo los últimos 50 movimientos
    const recentMovements = inventoryHistory.slice(0, 50);
    
    recentMovements.forEach(movement => {
        const row = document.createElement('tr');
        
        // Formatear fecha
        const date = new Date(movement.created_at).toLocaleDateString() + ' ' + 
                     new Date(movement.created_at).toLocaleTimeString().slice(0, 5);
        
        // Determinar clase según tipo de movimiento
        let typeClass = '';
        let typeIcon = 'fas fa-exchange-alt';
        
        switch(movement.movement_type) {
            case 'sale':
                typeClass = 'text-danger';
                typeIcon = 'fas fa-arrow-down';
                break;
            case 'purchase':
                typeClass = 'text-success';
                typeIcon = 'fas fa-arrow-up';
                break;
            case 'adjustment':
                typeClass = 'text-warning';
                typeIcon = 'fas fa-adjust';
                break;
            case 'production':
                typeClass = 'text-info';
                typeIcon = 'fas fa-industry';
                break;
        }
        
        row.innerHTML = `
            <td>${date}</td>
            <td>${movement.product_name || 'Producto'}</td>
            <td class="${typeClass}">
                <i class="${typeIcon}"></i> ${movement.movement_type}
            </td>
            <td>${movement.quantity}</td>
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
            const minStock = p.low_stock_threshold || 5;
            return p.stock > 0 && p.stock <= minStock;
        }).length;
        
        const outOfStock = rawMaterials.filter(p => p.stock <= 0).length;
        
        const inventoryValue = rawMaterials.reduce((total, p) => {
            return total + (p.stock * (p.price || 0));
        }, 0);
        
        // Calcular estadísticas de recetas
        const totalRecipes = recipes.length;
        const activeRecipes = recipes.filter(r => r.is_active !== false).length;
        
        // Actualizar elementos del DOM
        const updateElement = (id, value) => {
            const element = document.getElementById(id);
            if (element) {
                element.textContent = value;
            }
        };
        
        updateElement('total-products', totalProducts);
        updateElement('total-raw-materials', totalRawMaterials);
        updateElement('low-stock-count', lowStock);
        updateElement('out-of-stock-count', outOfStock);
        updateElement('inventory-value', `$${inventoryValue.toFixed(2)}`);
        updateElement('total-recipes', totalRecipes);
        updateElement('active-recipes', activeRecipes);
        
        console.log('✅ Estadísticas actualizadas');
        
    } catch (error) {
        console.error('❌ Error al actualizar estadísticas:', error);
    }
}

function updateStockAlerts() {
    const container = document.getElementById('stock-alerts-container');
    if (!container) return;
    
    // Obtener materias primas con stock bajo o sin stock
    const alerts = rawMaterials.filter(p => {
        const minStock = p.low_stock_threshold || 5;
        return p.stock <= minStock;
    }).sort((a, b) => a.stock - b.stock);
    
    container.innerHTML = '';
    
    if (alerts.length === 0) {
        container.innerHTML = `
            <div class="reminder-item">
                <div class="reminder-date success">OK</div>
                <div class="reminder-text">Stock de materias primas en buen estado</div>
            </div>
        `;
        return;
    }
    
    // Mostrar máximo 5 alertas
    const alertsToShow = alerts.slice(0, 5);
    
    alertsToShow.forEach(product => {
        const minStock = product.low_stock_threshold || 5;
        const isOutOfStock = product.stock <= 0;
        
        const item = document.createElement('div');
        item.className = 'reminder-item';
        item.onclick = () => editInventoryProduct(product.id);
        item.style.cursor = 'pointer';
        
        item.innerHTML = `
            <div class="reminder-date ${isOutOfStock ? 'urgent' : 'warning'}">
                ${isOutOfStock ? 'Urgente' : 'Alerta'}
            </div>
            <div class="reminder-text">
                <strong>${product.name}</strong>
                <br>
                <small>Stock: ${product.stock} ${product.unit || 'unidad'} 
                (Mínimo: ${minStock})</small>
            </div>
        `;
        container.appendChild(item);
    });
    
    // Si hay más alertas, mostrar contador
    if (alerts.length > 5) {
        const item = document.createElement('div');
        item.className = 'reminder-item';
        item.innerHTML = `
            <div class="reminder-date info">+${alerts.length - 5}</div>
            <div class="reminder-text">${alerts.length - 5} alertas más...</div>
        `;
        container.appendChild(item);
    }
}

function showNotification(message, type = 'info') {
    console.log(`📢 [${type.toUpperCase()}] ${message}`);
    
    // Crear contenedor si no existe
    let container = document.querySelector('.notification-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'notification-container';
        document.body.appendChild(container);
    }
    
    // Crear notificación
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    
    const icons = {
        'success': 'fa-check-circle',
        'error': 'fa-exclamation-circle',
        'warning': 'fa-exclamation-triangle',
        'info': 'fa-info-circle'
    };
    
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas ${icons[type] || 'fa-info-circle'}"></i>
            <span>${message}</span>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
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

// Función para probar receta específica
async function testRecipe(recipeId) {
    const recipe = recipes.find(r => r.id === recipeId);
    
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }
    
    const quantity = prompt(`¿Cuántas unidades de "${recipe.name || recipe.product_name}" desea procesar?`, "1");
    
    if (!quantity || isNaN(quantity) || parseInt(quantity) <= 0) {
        showNotification('Cantidad inválida', 'warning');
        return;
    }
    
    try {
        console.log(`🛒 Procesando receta: ${recipe.id}, Cantidad: ${quantity}`);
        
        const result = await apiCall('/api/sales/process-recipe', {
            method: 'POST',
            body: JSON.stringify({
                recipe_id: recipe.id,
                quantity: parseInt(quantity),
                movement_type: 'sale',
                reason: 'Prueba de receta desde módulo de recetas'
            })
        });
        
        if (result.success) {
            showNotification(`✅ Receta procesada correctamente.`, 'success');
            
            // Recargar datos
            await loadProducts();
            await loadInventoryHistory();
            updateStatistics();
            updateStockAlerts();
        }
        
    } catch (error) {
        console.error('❌ Error al procesar receta:', error);
        showNotification('Error al procesar receta: ' + error.message, 'error');
    }
}

// Función para editar producto de inventario
async function editInventoryProduct(productId) {
    const product = rawMaterials.find(p => p.id === productId);
    
    if (!product) {
        showNotification('Producto no encontrado', 'error');
        return;
    }
    
    console.log(`✏️ Editando producto de inventario ID: ${productId}`);
    
    // Aquí puedes implementar la lógica para editar el producto
    // Por ejemplo, abrir un modal con el formulario pre-llenado
    showNotification(`Editar producto: ${product.name}`, 'info');
}

// Función para eliminar producto de inventario
async function deleteInventoryProduct(productId) {
    if (!confirm('¿Está seguro de que desea eliminar este producto del inventario?')) {
        return;
    }
    
    try {
        console.log(`🗑️ Eliminando producto ID: ${productId}`);
        
        const result = await apiCall(`/api/products/${productId}`, {
            method: 'DELETE'
        });
        
        if (result.success) {
            showNotification('✅ Producto eliminado correctamente', 'success');
            
            // Recargar productos
            await loadProducts();
            updateStatistics();
        }
        
    } catch (error) {
        console.error('❌ Error al eliminar producto:', error);
        showNotification('Error al eliminar producto: ' + error.message, 'error');
    }
}

// Función para exportar reportes
async function exportInventoryReport() {
    try {
        console.log('📤 Exportando reporte de inventario...');
        
        const response = await fetch('/api/inventory/report');
        const result = await response.blob();
        
        // Crear enlace de descarga
        const url = window.URL.createObjectURL(result);
        const a = document.createElement('a');
        a.href = url;
        a.download = `reporte_inventario_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        showNotification('✅ Reporte exportado correctamente', 'success');
        
    } catch (error) {
        console.error('❌ Error al exportar reporte:', error);
        showNotification('Error al exportar reporte', 'error');
    }
}

// =============================================
// INICIALIZACIÓN ADICIONAL PARA APIS
// =============================================

// Función para crear tablas si no existen
async function initializeTables() {
    try {
        console.log('🛠️ Inicializando tablas de recetas e inventario...');
        
        const result = await apiCall('/api/recipes/initialize-tables', {
            method: 'POST'
        });
        
        if (result.success) {
            console.log('✅ Tablas inicializadas correctamente');
        }
        
    } catch (error) {
        console.log('ℹ️ Tablas ya existen o no se pudieron crear');
    }
}

// Llamar a la inicialización de tablas al cargar
document.addEventListener('DOMContentLoaded', function() {
    // Pequeño delay para asegurar que todo esté listo
    setTimeout(async () => {
        await initializeTables();
        await initializeApp();
    }, 500);
});

console.log('✅ Módulo de Recetas e Inventario cargado correctamente');
