// recetas_inventario.js - VERSIÓN FINAL CON CHEF Y PREP_TIME
// Incluye corrección de unidades al editar recetas
// Y corrección de scrollIntoView en editInventoryProduct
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
        .then(() => initializeApp())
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
        
        const result = await apiCall('/api/user/profile');
        if (result.success && result.user && result.user.client_id) {
            localStorage.setItem('currentClientId', result.user.client_id);
            return result.user.client_id;
        }
        
        return null;
    } catch (error) {
        console.error('❌ Error en getCurrentClientId:', error);
        return null;
    }
}

async function loadUnits() {
    // Intentar cargar desde la API, si falla usar unidades por defecto
    try {
        const result = await apiCall('/api/units');
        if (result.success && result.units) {
            units = result.units;
            console.log(`✅ Unidades cargadas desde API: ${units.length}`);
            return units;
        }
    } catch (e) {
        console.warn('No se pudieron cargar unidades desde API, usando por defecto');
    }
    units = getDefaultUnits();
    console.log(`✅ Unidades cargadas (por defecto): ${units.length}`);
    return units;
}

function getDefaultUnits() {
    return [
        { id: 1, name: 'gramo', symbol: 'g', category: 'mass', is_active: true, conversion_factor: 1 },
        { id: 2, name: 'kilogramo', symbol: 'kg', category: 'mass', is_active: true, conversion_factor: 1000 },
        { id: 3, name: 'libra', symbol: 'lb', category: 'mass', is_active: true, conversion_factor: 453.592 },
        { id: 4, name: 'onza', symbol: 'oz', category: 'mass', is_active: true, conversion_factor: 28.3495 },
        { id: 5, name: 'litro', symbol: 'l', category: 'volume', is_active: true, conversion_factor: 1000 },
        { id: 6, name: 'mililitro', symbol: 'ml', category: 'volume', is_active: true, conversion_factor: 1 },
        { id: 7, name: 'galón', symbol: 'gal', category: 'volume', is_active: true, conversion_factor: 3785.41 },
        { id: 8, name: 'unidad', symbol: 'ud', category: 'unit', is_active: true, conversion_factor: 1 },
        { id: 9, name: 'docena', symbol: 'doc', category: 'unit', is_active: true, conversion_factor: 12 },
        { id: 10, name: 'caja', symbol: 'caja', category: 'unit', is_active: true, conversion_factor: 24 }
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
        
        if (window.innerWidth < 769) {
            const sidebar = document.querySelector('.dashboard-sidebar');
            if (sidebar) sidebar.classList.remove('open');
        }
        
        console.log('✅ Aplicación inicializada correctamente');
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
            if (u.is_active !== false) {
                const option = document.createElement('option');
                option.value = u.id;
                option.textContent = `${u.name} (${u.symbol})`;
                select.appendChild(option);
            }
        });
        if (currentValue && units.some(u => u.id == currentValue)) {
            select.value = currentValue;
        }
    });
}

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
            } catch (e) {}
            return { success: false, status: response.status, message: errorMessage };
        }

        const result = await response.json();
        return result;
    } catch (error) {
        console.error(`❌ Error de red:`, error);
        return { success: false, message: 'Error de conexión: ' + error.message };
    }
}

async function loadProducts() {
    try {
        console.log('📦 Cargando productos...');
        const result = await apiCall('/api/products/with-materia-prima');
        
        if (result.success && result.products) {
            const allProducts = result.products || [];
            products = allProducts.filter(p => p.client_id === currentClientId);
            
            rawMaterials = products.filter(p => {
                if (p.is_raw_material === true) return true;
                let cat = (p.category || '').toLowerCase();
                cat = cat.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                const catNoSeparators = cat.replace(/[\s\-_]+/g, '');
                if (catNoSeparators.includes('materiaprima')) return true;
                if (cat.includes('materia') && cat.includes('prima')) return true;
                return false;
            });
            
            rawMaterials.forEach(m => {
                if (!m.unit_id) {
                    const defaultUnit = units.find(u => u.category === 'unit') || units.find(u => u.id === 8);
                    if (defaultUnit) {
                        m.unit_id = defaultUnit.id;
                        console.warn(`⚠️ Producto "${m.name}" sin unidad base, se asigna "${defaultUnit.name}" temporalmente.`);
                    }
                }
            });
            
            console.log(`✅ Productos cargados: ${products.length}`);
            console.log(`✅ Materias primas identificadas: ${rawMaterials.length}`);
            console.log('📋 Materias primas:', rawMaterials.map(m => ({ id: m.id, name: m.name, unit_id: m.unit_id, category: m.category })));
            
            updateProductSelectors();
            updateInventoryTable();
            
            return products;
        } else {
            console.error('Error en la respuesta:', result.message);
            products = [];
            rawMaterials = [];
            updateProductSelectors();
            updateInventoryTable();
            return products;
        }
    } catch (error) {
        console.error('Error al cargar productos:', error);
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
        const result = await apiCall('/api/recipes');
        if (result.success && result.recipes) {
            recipes = result.recipes.map(r => ({
                ...r,
                chef: r.chef || '',
                prep_time: r.prep_time || 0
            }));
            console.log(`✅ Recetas cargadas: ${recipes.length}`);
            updateRecipesTable();
            return recipes;
        } else {
            console.warn('No se pudieron cargar recetas:', result.message);
            recipes = [];
            updateRecipesTable();
            return recipes;
        }
    } catch (error) {
        console.error('Error cargando recetas:', error);
        recipes = [];
        updateRecipesTable();
        return recipes;
    }
}

async function loadInventoryHistory() {
    try {
        const result = await apiCall('/api/inventory/history');
        if (result.success && result.history) {
            const allHistory = result.history || [];
            const productIds = products.map(p => p.id);
            inventoryHistory = allHistory.filter(record => productIds.includes(record.product_id));
            console.log(`✅ Historial cargado: ${inventoryHistory.length} registros`);
        } else {
            inventoryHistory = [];
        }
        updateHistoryTable();
        return inventoryHistory;
    } catch (error) {
        console.error('Error cargando historial:', error);
        inventoryHistory = [];
        updateHistoryTable();
        return inventoryHistory;
    }
}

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
    
    const materialSelect = document.getElementById('ingredient-material');
    if (materialSelect) {
        materialSelect.addEventListener('change', function() {
            const materialId = parseInt(this.value);
            const unitSelect = document.getElementById('ingredient-unit');
            
            if (!materialId) {
                unitSelect.innerHTML = '<option value="">Seleccionar unidad</option>';
                return;
            }
            
            const material = rawMaterials.find(m => m.id === materialId);
            if (!material || !material.unit_id) {
                unitSelect.innerHTML = '<option value="">Unidad base no definida para este producto</option>';
                return;
            }
            
            const baseUnit = units.find(u => u.id === material.unit_id);
            if (!baseUnit) {
                unitSelect.innerHTML = '<option value="">Unidad base no encontrada en el sistema</option>';
                return;
            }
            
            const compatibleUnits = units.filter(u => u.category === baseUnit.category && u.is_active !== false);
            unitSelect.innerHTML = '<option value="">Seleccionar unidad</option>';
            compatibleUnits.forEach(u => {
                const option = document.createElement('option');
                option.value = u.id;
                option.textContent = `${u.name} (${u.symbol})`;
                unitSelect.appendChild(option);
            });
            
            const currentUnitSelect = document.getElementById('ingredient-unit');
            if (currentUnitSelect && currentUnitSelect.dataset.selectedUnitId) {
                const selectedId = parseInt(currentUnitSelect.dataset.selectedUnitId);
                if (compatibleUnits.some(u => u.id === selectedId)) {
                    currentUnitSelect.value = selectedId;
                }
                delete currentUnitSelect.dataset.selectedUnitId;
            } else if (compatibleUnits.some(u => u.id === material.unit_id)) {
                unitSelect.value = material.unit_id;
            }
        });
    }
    
    // Sidebar móvil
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
        if (e.key === 'Escape') closeSidebar();
    });
    
    const modal = document.getElementById('ingredientModal');
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) closeIngredientModal();
        });
    }
}

function openIngredientModal() {
    const modal = document.getElementById('ingredientModal');
    if (modal) {
        modal.style.display = 'flex';
        const ingredientSelect = document.getElementById('ingredient-material');
        if (ingredientSelect) {
            ingredientSelect.innerHTML = '<option value="">Seleccionar materia prima</option>';
            rawMaterials.forEach(m => {
                const option = document.createElement('option');
                option.value = m.id;
                const unitSymbol = units.find(u => u.id === m.unit_id)?.symbol || 'sin unidad';
                option.textContent = `${m.name} (Stock: ${m.stock || 0} ${unitSymbol})`;
                ingredientSelect.appendChild(option);
            });
        }
        const materialSelect = document.getElementById('ingredient-material');
        if (materialSelect && materialSelect.value) {
            materialSelect.dispatchEvent(new Event('change'));
        }
    }
}

function closeIngredientModal() {
    const modal = document.getElementById('ingredientModal');
    if (modal) modal.style.display = 'none';
    const ingredientForm = document.getElementById('ingredient-form');
    if (ingredientForm) ingredientForm.reset();
    const unitSelect = document.getElementById('ingredient-unit');
    if (unitSelect) {
        unitSelect.innerHTML = '<option value="">Seleccionar unidad</option>';
        delete unitSelect.dataset.selectedUnitId;
    }
}

// ==================== NUEVA FUNCIÓN DE NORMALIZACIÓN DE UNIDADES ====================
function normalizeQuantity(quantity, fromUnitId, toUnitId) {
    if (fromUnitId === toUnitId) return quantity;
    const fromUnit = units.find(u => u.id == fromUnitId);
    const toUnit = units.find(u => u.id == toUnitId);
    if (!fromUnit || !toUnit) return quantity;
    if (fromUnit.category !== toUnit.category) return quantity;
    // Convertir a unidad base y luego a la unidad destino
    const baseQty = quantity * fromUnit.conversion_factor;
    return baseQty / toUnit.conversion_factor;
}
// =================================================================================

function addIngredient() {
    const materialSelect = document.getElementById('ingredient-material');
    const quantityInput = document.getElementById('ingredient-quantity');
    const unitSelect = document.getElementById('ingredient-unit');
    
    const materialId = parseInt(materialSelect.value);
    const quantity = parseFloat(quantityInput.value);
    const unitId = parseInt(unitSelect.value);
    
    if (isNaN(materialId) || isNaN(quantity) || isNaN(unitId)) {
        showNotification('Complete todos los campos del ingrediente', 'warning');
        return;
    }
    
    const material = rawMaterials.find(m => m.id === materialId);
    if (!material) {
        showNotification('Materia prima no encontrada', 'error');
        return;
    }
    
    if (!material.unit_id) {
        showNotification(`La materia prima "${material.name}" no tiene una unidad base definida. Contacte al administrador.`, 'error');
        return;
    }
    
    const selectedUnit = units.find(u => u.id === unitId);
    if (!selectedUnit) {
        showNotification('Unidad no válida', 'error');
        return;
    }
    
    const baseUnit = units.find(u => u.id === material.unit_id);
    if (!baseUnit) {
        showNotification(`Unidad base de "${material.name}" no encontrada en el sistema.`, 'error');
        return;
    }
    
    if (selectedUnit.category !== baseUnit.category) {
        showNotification(
            `La unidad "${selectedUnit.name}" (categoría ${selectedUnit.category}) no es compatible con la unidad base de "${material.name}" (${baseUnit.category}).\n` +
            `Seleccione una unidad de la categoría "${baseUnit.category}".`,
            'error'
        );
        return;
    }
    
    const newIngredient = {
        materialId: material.id,
        name: material.name,
        quantity: quantity,
        unit_id: unitId,
        unit_symbol: selectedUnit.symbol
    };
    
    const existingIndex = currentRecipeIngredients.findIndex(ing => ing.materialId === materialId);
    if (existingIndex !== -1) {
        currentRecipeIngredients[existingIndex] = newIngredient;
        showNotification(`✅ Cantidad de "${material.name}" actualizada`, 'success');
    } else {
        currentRecipeIngredients.push(newIngredient);
        showNotification(`✅ "${material.name}" agregado a la receta`, 'success');
    }
    
    updateIngredientsList();
    closeIngredientModal();
}

function updateIngredientsList() {
    const container = document.getElementById('recipe-ingredients-list');
    if (!container) return;
    
    if (!currentRecipeIngredients.length) {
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
    
    currentRecipeIngredients.forEach((ing, idx) => {
        let unitSymbol = ing.unit_symbol;
        if (!unitSymbol && ing.unit_id) {
            const foundUnit = units.find(u => u.id == ing.unit_id);
            unitSymbol = foundUnit ? foundUnit.symbol : 'ud';
        }
        if (!unitSymbol) unitSymbol = 'ud';
        
        html += `
            <div class="ingredient-item">
                <span>${escapeHtml(ing.name)}</span>
                <span>${ing.quantity}</span>
                <span>${unitSymbol}</span>
                <div class="ingredient-actions">
                    <button type="button" class="btn-icon" onclick="editIngredient(${idx})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button type="button" class="btn-icon danger" onclick="removeIngredient(${idx})" title="Eliminar">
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

    // 1) Remover primero para evitar duplicados al re-agregar
    currentRecipeIngredients.splice(index, 1);

    // 2) Abrir el modal con el select de materia prima limpio y poblado
    openIngredientModal();

    // 3) Ahora asignar el material en el select
    const materialSelect = document.getElementById('ingredient-material');
    const unitSelect = document.getElementById('ingredient-unit');
    const quantityInput = document.getElementById('ingredient-quantity');

    if (!materialSelect || !unitSelect || !quantityInput) return;

    // 4) Guardar el unit_id que queremos restaurar ANTES de disparar el change
    if (ingredient.unit_id) {
        unitSelect.dataset.selectedUnitId = ingredient.unit_id;
    }

    // 5) Asignar el material — esto poblará el select de unidades vía el listener 'change'
    materialSelect.value = ingredient.materialId;
    materialSelect.dispatchEvent(new Event('change'));

    // 6) Cantidad al final (el change pudo haberla resetado si el form se resetea)
    quantityInput.value = ingredient.quantity;

    showNotification('✏️ Editando ingrediente — modifique y presione Agregar', 'info');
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
    
    if (!productId) {
        showNotification('Seleccione un producto', 'warning');
        productSelect.focus();
        return;
    }
    
    if (currentRecipeIngredients.length === 0) {
        showNotification('Debe agregar al menos un ingrediente', 'warning');
        return;
    }
    
    const recipeData = {
        product_id: productId,
        client_id: currentClientId,
        chef: chef,
        prep_time: prepTime,
        ingredients: currentRecipeIngredients.map(ing => ({
            ingredient_id: ing.materialId,
            quantity: ing.quantity,
            unit_id: ing.unit_id,
            notes: ''
        }))
    };
    
    try {
        let result;
        if (editingRecipeId) {
            result = await apiCall(`/api/recipes/${editingRecipeId}`, {
                method: 'PUT',
                body: JSON.stringify(recipeData)
            });
        } else {
            result = await apiCall('/api/recipes', {
                method: 'POST',
                body: JSON.stringify(recipeData)
            });
        }
        
        if (result.success) {
            showNotification(editingRecipeId ? '✅ Receta actualizada correctamente' : '✅ Receta guardada correctamente', 'success');
            await loadRecipes();
            clearRecipeForm();
        } else {
            showNotification('Error: ' + (result.message || 'No se pudo guardar la receta'), 'error');
            console.error('Error detallado:', result);
        }
    } catch (error) {
        showNotification('Error al guardar: ' + error.message, 'error');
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
// EDITAR RECETA - CORREGIDO CON NORMALIZACIÓN DE UNIDADES
// =============================================
function editRecipe(recipeId) {
    const recipe = recipes.find(r => r.id === recipeId);
    if (!recipe) {
        showNotification('Receta no encontrada', 'error');
        return;
    }

    // Asegurarse de que la sección recetas esté activa
    if (typeof showSection === 'function') showSection('recetas-section');

    const productSelect = document.getElementById('recipe-product-select');
    const chefInput = document.getElementById('recipe-chef');
    const prepTimeInput = document.getElementById('recipe-prep-time');

    // Restaurar campos chef y prep_time
    if (chefInput) chefInput.value = recipe.chef || '';
    if (prepTimeInput) prepTimeInput.value = recipe.prep_time || 0;

    // Restaurar producto seleccionado
    if (productSelect) {
        const optionExists = Array.from(productSelect.options).some(o => parseInt(o.value) === recipe.product_id);
        if (optionExists) {
            productSelect.value = recipe.product_id;
        } else {
            updateProductSelectors();
            productSelect.value = recipe.product_id;
        }
    }

    // Mapeo de ingredientes con normalización de unidad
    currentRecipeIngredients = (recipe.ingredients || []).map(ing => {
        const material = rawMaterials.find(m => m.id === ing.ingredient_id);
        const baseUnitId = material ? material.unit_id : null;
        let displayQuantity = ing.quantity;
        let displayUnitId = ing.unit_id;

        // Si la unidad guardada en la receta es diferente de la unidad base del material,
        // convertir la cantidad a la unidad base para mostrarla correctamente.
        if (baseUnitId && ing.unit_id && ing.unit_id !== baseUnitId) {
            displayQuantity = normalizeQuantity(ing.quantity, ing.unit_id, baseUnitId);
            displayUnitId = baseUnitId;
        }

        const unit = units.find(u => u.id == displayUnitId);
        return {
            materialId: ing.ingredient_id,
            name: ing.name || ing.ingredient_name || 'Ingrediente',
            quantity: parseFloat(displayQuantity.toFixed(3)),
            unit_id: displayUnitId,
            unit_symbol: unit ? unit.symbol : 'ud'
        };
    });

    updateIngredientsList();
    editingRecipeId = recipe.id;

    const submitBtn = document.querySelector('#recipe-form .btn-primary');
    if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> Actualizar Receta';

    const formContainer = document.querySelector('#recetas-section .form-container');
    if (formContainer) formContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showNotification(`✏️ Editando receta: ${recipe.name || recipe.product_name}`, 'info');
}

async function deleteRecipe(recipeId) {
    const recipe = recipes.find(r => r.id === recipeId);
    if (!recipe) return;
    const recipeName = recipe.name || recipe.product_name || `Receta ${recipeId}`;
    if (!confirm(`¿Eliminar la receta "${recipeName}"?`)) return;
    
    try {
        const result = await apiCall(`/api/recipes/${recipeId}`, { method: 'DELETE' });
        if (result.success) {
            showNotification('Receta eliminada', 'success');
            await loadRecipes();
        } else {
            showNotification('Error al eliminar: ' + (result.message || 'Desconocido'), 'error');
        }
    } catch (error) {
        showNotification('Error: ' + error.message, 'error');
    }
}

// =============================================
// GESTIÓN DE INVENTARIO (resumido pero completo)
// =============================================

function updateProductSelectors() {
    const recipeProductSelect = document.getElementById('recipe-product-select');
    const ingredientSelect = document.getElementById('ingredient-material');
    const saleProductSelect = document.getElementById('sale-product');
    const adjustProductSelect = document.getElementById('adjust-product');
    
    const finalProducts = products.filter(p => !rawMaterials.some(rm => rm.id === p.id));
    
    if (recipeProductSelect) {
        recipeProductSelect.innerHTML = '<option value="">-- Seleccionar producto --</option>';
        finalProducts.forEach(p => {
            const option = document.createElement('option');
            option.value = p.id;
            option.textContent = `${p.name} (${p.category || 'General'})`;
            recipeProductSelect.appendChild(option);
        });
    }
    
    if (ingredientSelect) {
        ingredientSelect.innerHTML = '<option value="">Seleccionar materia prima</option>';
        if (rawMaterials.length === 0) {
            const option = document.createElement('option');
            option.value = "";
            option.textContent = "⚠️ No hay materias primas registradas";
            option.disabled = true;
            ingredientSelect.appendChild(option);
        } else {
            rawMaterials.forEach(m => {
                const option = document.createElement('option');
                option.value = m.id;
                const unitSymbol = units.find(u => u.id === m.unit_id)?.symbol || 'sin unidad';
                option.textContent = `${m.name} (Stock: ${m.stock || 0} ${unitSymbol})`;
                ingredientSelect.appendChild(option);
            });
        }
        console.log(`📋 Selector de materias primas poblado con ${rawMaterials.length} opciones`);
    }
    
    if (saleProductSelect) {
        saleProductSelect.innerHTML = '<option value="">Seleccionar producto</option>';
        finalProducts.forEach(p => {
            const option = document.createElement('option');
            option.value = p.id;
            option.textContent = `${p.name} (${p.category || 'General'})`;
            saleProductSelect.appendChild(option);
        });
    }
    
    if (adjustProductSelect) {
        adjustProductSelect.innerHTML = '<option value="">Seleccionar producto</option>';
        rawMaterials.forEach(m => {
            const option = document.createElement('option');
            option.value = m.id;
            option.textContent = `${m.name} (${m.category || 'Materia Prima'})`;
            adjustProductSelect.appendChild(option);
        });
    }
}

async function saveInventoryProduct(e) {
    e.preventDefault();
    const name = document.getElementById('inventory-product-name').value.trim();
    const quantity = parseFloat(document.getElementById('inventory-quantity').value);
    const unitId = document.getElementById('inventory-unit').value;
    const location = document.getElementById('inventory-location').value.trim();
    const supplier = document.getElementById('inventory-supplier').value.trim();
    const cost = parseFloat(document.getElementById('inventory-cost').value);
    const paymentStatus = document.getElementById('inventory-payment-status').value;
    const notes = document.getElementById('inventory-notes').value.trim();
    
    if (!name || isNaN(quantity) || quantity <= 0 || !unitId || !supplier || isNaN(cost) || cost <= 0) {
        showNotification('Complete todos los campos obligatorios', 'warning');
        return;
    }
    
    const selectedUnit = units.find(u => u.id == unitId);
    const productData = {
        name: name,
        stock: quantity,
        unit_id: parseInt(unitId),
        unit_symbol: selectedUnit ? selectedUnit.symbol : 'ud',
        location: location,
        supplier: supplier,
        price: cost,
        payment_status: paymentStatus,
        notes: notes,
        category: 'MATERIA PRIMA',
        is_raw_material: true,
        client_id: currentClientId
    };
    
    try {
        const result = await apiCall('/api/products', {
            method: 'POST',
            body: JSON.stringify(productData)
        });
        if (result.success) {
            showNotification('Producto agregado al inventario', 'success');
            await loadProducts();
            document.getElementById('inventory-form').reset();
        } else {
            showNotification('Error: ' + (result.message || 'No se pudo guardar'), 'error');
        }
    } catch (error) {
        showNotification('Error: ' + error.message, 'error');
    }
}

async function adjustInventory() {
    const productSelect = document.getElementById('adjust-product');
    const adjustmentType = document.getElementById('adjust-type').value;
    const quantity = parseFloat(document.getElementById('adjust-quantity').value);
    const reason = document.getElementById('adjust-reason').value.trim();
    
    const productId = parseInt(productSelect.value);
    if (!productId || isNaN(quantity) || quantity <= 0 || !reason) {
        showNotification('Complete todos los campos del ajuste', 'warning');
        return;
    }
    
    const product = rawMaterials.find(p => p.id === productId);
    if (!product) {
        showNotification('Producto no encontrado', 'error');
        return;
    }
    
    const previousStock = product.stock || 0;
    let newStock = previousStock;
    if (adjustmentType === 'add') newStock += quantity;
    else if (adjustmentType === 'remove') newStock -= quantity;
    else if (adjustmentType === 'set') newStock = quantity;
    
    if (newStock < 0) {
        showNotification('No se puede tener stock negativo', 'error');
        return;
    }
    
    try {
        const result = await apiCall(`/api/products/${productId}/stock`, {
            method: 'PUT',
            body: JSON.stringify({ stock: newStock, reason: reason, client_id: currentClientId })
        });
        if (result.success) {
            showNotification('Stock actualizado', 'success');
            await loadProducts();
            inventoryHistory.unshift({
                product_id: product.id,
                product_name: product.name,
                movement_type: 'adjustment',
                quantity: adjustmentType === 'add' ? quantity : -quantity,
                previous_quantity: previousStock,
                new_quantity: newStock,
                reason: reason,
                created_at: new Date().toISOString()
            });
            updateHistoryTable();
            updateStatistics();
            updateStockAlerts();
        } else {
            showNotification('Error: ' + (result.message || 'No se pudo ajustar'), 'error');
        }
    } catch (error) {
        showNotification('Error: ' + error.message, 'error');
    }
}

async function simulateSale() {
    const productSelect = document.getElementById('sale-product');
    const quantity = parseInt(document.getElementById('sale-quantity').value);
    const productId = parseInt(productSelect.value);
    
    if (!productId || isNaN(quantity) || quantity <= 0) {
        showNotification('Seleccione producto y cantidad válida', 'warning');
        return;
    }
    
    const recipe = recipes.find(r => r.product_id === productId);
    if (!recipe) {
        showNotification('El producto no tiene receta asociada', 'error');
        return;
    }
    
    let insufficient = [];
    for (const ing of recipe.ingredients) {
        const material = rawMaterials.find(m => m.id === ing.ingredient_id);
        if (!material) continue;
        let needed = ing.quantity * quantity;
        const ingUnit = units.find(u => u.id === ing.unit_id);
        const matUnit = units.find(u => u.id === material.unit_id);
        if (ingUnit && matUnit && ingUnit.category === matUnit.category) {
            const ingFactor = ingUnit.conversion_factor || 1;
            const matFactor = matUnit.conversion_factor || 1;
            needed = (needed * ingFactor) / matFactor;
        }
        if ((material.stock || 0) < needed) {
            insufficient.push(`${material.name} (necesita ${needed.toFixed(2)} ${matUnit?.symbol || 'ud'}, stock ${material.stock || 0})`);
        }
    }
    
    if (insufficient.length > 0) {
        showNotification('Stock insuficiente:\n' + insufficient.join('\n'), 'error');
        return;
    }
    
    for (const ing of recipe.ingredients) {
        const material = rawMaterials.find(m => m.id === ing.ingredient_id);
        if (!material) continue;
        let needed = ing.quantity * quantity;
        const ingUnit = units.find(u => u.id === ing.unit_id);
        const matUnit = units.find(u => u.id === material.unit_id);
        if (ingUnit && matUnit && ingUnit.category === matUnit.category) {
            const ingFactor = ingUnit.conversion_factor || 1;
            const matFactor = matUnit.conversion_factor || 1;
            needed = (needed * ingFactor) / matFactor;
        }
        const previousStock = material.stock || 0;
        const newStock = previousStock - needed;
        
        await apiCall(`/api/products/${material.id}/stock`, {
            method: 'PUT',
            body: JSON.stringify({ stock: newStock, reason: `Venta de ${recipe.name || recipe.product_name} x${quantity}`, client_id: currentClientId })
        });
        
        inventoryHistory.unshift({
            product_id: material.id,
            product_name: material.name,
            movement_type: 'sale',
            quantity: -needed,
            previous_quantity: previousStock,
            new_quantity: newStock,
            reason: `Venta de ${recipe.name || recipe.product_name}`,
            created_at: new Date().toISOString()
        });
    }
    
    await loadProducts();
    updateHistoryTable();
    updateStatistics();
    updateStockAlerts();
    showNotification('Venta simulada completada. Inventario actualizado.', 'success');
}

function updateRecipesTable() {
    const tbody = document.getElementById('recipes-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (recipes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-table">No hay recetas registradas</td></tr>';
        return;
    }
    
    recipes.forEach(recipe => {
        const row = document.createElement('tr');
        const productName = recipe.name || recipe.product_name || `Producto ${recipe.product_id}`;
        let ingredientsText = '';
        if (recipe.ingredients && recipe.ingredients.length) {
            ingredientsText = recipe.ingredients.slice(0, 3).map(ing => {
                const ingName = ing.name || ing.ingredient_name || '?';
                const qty = ing.quantity;
                let unitSym = null;
                if (ing.unit_id) {
                    const foundUnit = units.find(u => u.id == ing.unit_id);
                    if (foundUnit) unitSym = foundUnit.symbol;
                }
                if (!unitSym) unitSym = ing.unit_symbol || ing.unit || 'ud';
                return `${ingName} (${qty} ${unitSym})`;
            }).join(', ');
            if (recipe.ingredients.length > 3) ingredientsText += `... +${recipe.ingredients.length - 3} más`;
        } else {
            ingredientsText = 'Sin ingredientes';
        }
        const cost = recipe.cost_price || 0;
        
        row.innerHTML = `
            <td>${escapeHtml(productName)}</td>
            <td>${escapeHtml(ingredientsText)}</td>
            <td>$${cost.toFixed(2)}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" onclick="editRecipe(${recipe.id})"><i class="fas fa-edit"></i> Editar</button>
                    <button class="action-btn danger" onclick="deleteRecipe(${recipe.id})"><i class="fas fa-trash"></i> Eliminar</button>
                </div>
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
        tbody.innerHTML = '<tr><td colspan="8" class="empty-table">No hay materias primas registradas</td></tr>';
        return;
    }
    
    rawMaterials.forEach(product => {
        const row = document.createElement('tr');
        const unitSymbol = units.find(u => u.id === product.unit_id)?.symbol || 'ud';
        let statusClass = 'status-ok';
        let statusText = 'OK';
        if ((product.stock || 0) <= 0) {
            statusClass = 'status-out';
            statusText = 'SIN STOCK';
        } else if ((product.stock || 0) <= (product.low_stock_threshold || 5)) {
            statusClass = 'status-critical';
            statusText = 'BAJO';
        }
        
        row.innerHTML = `
            <td>${escapeHtml(product.name)}</td>
            <td>${product.stock || 0}</td>
            <td>${unitSymbol}</td>
            <td>${escapeHtml(product.location || '')}</td>
            <td>${escapeHtml(product.supplier || '')}</td>
            <td>$${(product.price || 0).toFixed(2)}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" onclick="editInventoryProduct(${product.id})"><i class="fas fa-edit"></i> Editar</button>
                    <button class="action-btn danger" onclick="deleteInventoryProduct(${product.id})"><i class="fas fa-trash"></i> Eliminar</button>
                </div>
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
        tbody.innerHTML = '<tr><td colspan="7" class="empty-table">No hay movimientos registrados</td></tr>';
        return;
    }
    
    const sorted = [...inventoryHistory].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 50);
    sorted.forEach(mov => {
        const row = document.createElement('tr');
        const date = new Date(mov.created_at);
        const formattedDate = date.toLocaleDateString() + ' ' + date.toLocaleTimeString().slice(0,5);
        let typeIcon = 'fa-exchange-alt';
        let typeClass = '';
        let typeText = mov.movement_type;
        if (mov.movement_type === 'sale') {
            typeIcon = 'fa-arrow-down';
            typeClass = 'text-danger';
            typeText = 'Venta';
        } else if (mov.movement_type === 'purchase') {
            typeIcon = 'fa-arrow-up';
            typeClass = 'text-success';
            typeText = 'Compra';
        } else if (mov.movement_type === 'adjustment') {
            typeIcon = 'fa-adjust';
            typeClass = 'text-warning';
            typeText = 'Ajuste';
        }
        
        row.innerHTML = `
            <td>${formattedDate}</td>
            <td>${escapeHtml(mov.product_name || 'Producto')}</td>
            <td class="${typeClass}"><i class="fas ${typeIcon}"></i> ${typeText}</td>
            <td>${mov.quantity > 0 ? '+' : ''}${mov.quantity}</td>
            <td>${mov.previous_quantity}</td>
            <td>${mov.new_quantity}</td>
            <td>${escapeHtml(mov.reason || 'N/A')}</td>
        `;
        tbody.appendChild(row);
    });
}

function updateStatistics() {
    const totalRaw = rawMaterials.length;
    const lowStock = rawMaterials.filter(p => (p.stock || 0) > 0 && (p.stock || 0) <= (p.low_stock_threshold || 5)).length;
    const outOfStock = rawMaterials.filter(p => (p.stock || 0) <= 0).length;
    const inventoryValue = rawMaterials.reduce((sum, p) => sum + ((p.stock || 0) * (p.price || 0)), 0);
    const totalRecipes = recipes.length;
    const totalSuppliers = new Set(rawMaterials.map(p => p.supplier).filter(Boolean)).size;
    
    const updateElement = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };
    
    updateElement('total-products', totalRaw);
    updateElement('total-suppliers', totalSuppliers);
    updateElement('total-cost', `$${inventoryValue.toFixed(2)}`);
    updateElement('pending-payments', `$${inventoryValue.toFixed(2)}`);
    
    const sidebarRecipes = document.getElementById('sidebar-total-recipes');
    if (sidebarRecipes) sidebarRecipes.textContent = totalRecipes;
    const sidebarLowStock = document.getElementById('sidebar-low-stock');
    if (sidebarLowStock) sidebarLowStock.textContent = lowStock + outOfStock;
    const sidebarTotalCost = document.getElementById('sidebar-total-cost');
    if (sidebarTotalCost) sidebarTotalCost.textContent = `$${inventoryValue.toFixed(2)}`;
}

function updateStockAlerts() {
    const sidebarStats = document.getElementById('sidebar-low-stock');
    if (!sidebarStats) return;
    const alerts = rawMaterials.filter(p => (p.stock || 0) <= (p.low_stock_threshold || 5));
    sidebarStats.textContent = alerts.length;
    if (alerts.length > 0) {
        sidebarStats.style.color = '#dc3545';
        sidebarStats.style.fontWeight = 'bold';
    } else {
        sidebarStats.style.color = '';
        sidebarStats.style.fontWeight = '';
    }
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

function showNotification(message, type = 'info') {
    console.log(`📢 [${type}] ${message}`);
    let container = document.querySelector('.notification-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'notification-container';
        container.style.cssText = 'position:fixed; top:20px; right:20px; z-index:9999;';
        document.body.appendChild(container);
    }
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    const bgColor = type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : type === 'warning' ? '#ffc107' : '#17a2b8';
    notification.style.cssText = `padding:12px 16px; margin-bottom:10px; border-radius:4px; color:${type === 'warning' ? '#212529' : 'white'}; background:${bgColor}; box-shadow:0 2px 5px rgba(0,0,0,0.2); min-width:250px; max-width:500px;`;
    notification.innerHTML = `<div><i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i> ${message}</div>`;
    container.appendChild(notification);
    setTimeout(() => notification.remove(), 5000);
}

// Funciones globales expuestas
window.editRecipe = editRecipe;
window.deleteRecipe = deleteRecipe;

// ------------------------------------------------------------
// FUNCIÓN CORREGIDA: scrollIntoView solo si el elemento existe
// ------------------------------------------------------------
window.editInventoryProduct = function(productId) {
    const product = rawMaterials.find(p => p.id === productId);
    if (!product) return;
    document.getElementById('inventory-product-name').value = product.name;
    document.getElementById('inventory-quantity').value = product.stock || 0;
    if (product.unit_id) document.getElementById('inventory-unit').value = product.unit_id;
    document.getElementById('inventory-location').value = product.location || '';
    document.getElementById('inventory-supplier').value = product.supplier || '';
    document.getElementById('inventory-cost').value = product.price || 0;
    document.getElementById('inventory-payment-status').value = product.payment_status || 'Pendiente';
    document.getElementById('inventory-notes').value = product.notes || '';
    showNotification(`Editando: ${product.name}. Guarda los cambios como nuevo producto.`, 'info');
    
    // Solo hacer scroll si el contenedor existe
    const formContainer = document.querySelector('#inventory-section .form-container');
    if (formContainer) {
        formContainer.scrollIntoView({ behavior: 'smooth' });
    } else {
        console.warn('No se encontró el contenedor .form-container dentro de #inventory-section');
        // Fallback: scroll al principio de la página o a la sección de inventario
        const inventorySection = document.getElementById('inventory-section');
        if (inventorySection) inventorySection.scrollIntoView({ behavior: 'smooth' });
    }
};

window.deleteInventoryProduct = async function(productId) {
    const product = rawMaterials.find(p => p.id === productId);
    if (!product) return;
    if (!confirm(`¿Eliminar "${product.name}" del inventario?`)) return;
    try {
        const result = await apiCall(`/api/products/${productId}`, { method: 'DELETE' });
        if (result.success) {
            showNotification('Producto eliminado', 'success');
            await loadProducts();
        } else {
            showNotification('Error al eliminar', 'error');
        }
    } catch (error) {
        showNotification('Error: ' + error.message, 'error');
    }
};
window.adjustInventory = adjustInventory;
window.simulateSale = simulateSale;
window.clearRecipeForm = clearRecipeForm;
window.closeIngredientModal = closeIngredientModal;
window.addIngredient = addIngredient;
window.editIngredient = editIngredient;
window.removeIngredient = removeIngredient;
