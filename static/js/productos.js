// static/js/productos.js - VERSIÓN COMPLETA CORREGIDA

// Variables globales
let currentProducts = [];
let currentCategories = [];
let currentUser = null;
let currentClient = null;
let cachedInventoryHistory = null;
let currentTab = 'productos';
let editingProductId = null;

// 1. Inicialización
function initializeProductsModule() {
    console.log('🚀 Inicializando módulo de productos...');
    
    const criticalElements = [
        'product-form', 'product-name', 'product-price', 'product-stock', 
        'product-category', 'products-body'
    ];
    
    const missingElements = criticalElements.filter(id => !document.getElementById(id));
    
    if (missingElements.length > 0) {
        console.error('❌ Elementos críticos no encontrados:', missingElements);
        showNotification('Error: Algunos elementos de la página no se cargaron correctamente. Recarga la página.', 'error');
        return;
    }
    
    loadUserData();
    setupEventListeners();
    setupImageUpload();
    loadCategories();
    loadProducts();
    updateSidebarStats();
    initializeMobileSidebar();
    
    showTab('productos');
    console.log('✅ Módulo de productos inicializado correctamente');
}

// 2. Configurar event listeners
function setupEventListeners() {
    console.log('Configurando event listeners...');
    
    const productForm = document.getElementById('product-form');
    if (productForm) {
        productForm.addEventListener('submit', handleProductSubmit);
    }
    
    const priceInput = document.getElementById('product-price');
    const stockInput = document.getElementById('product-stock');
    if (priceInput && stockInput) {
        priceInput.addEventListener('input', calculateTotalValue);
        stockInput.addEventListener('input', calculateTotalValue);
    }
    
    const searchInput = document.getElementById('global-search');
    if (searchInput) {
        searchInput.addEventListener('input', handleGlobalSearch);
    }
    
    const categoriasTab = document.querySelector('[data-tab="categorias"]');
    if (categoriasTab) {
        categoriasTab.addEventListener('click', function() {
            console.log('🔔 Evento directo de clic en pestaña categorías');
            setTimeout(() => {
                if (currentCategories && currentCategories.length > 0) {
                    console.log('🔔 Renderizando desde evento directo');
                    renderCategoriesTable(currentCategories);
                }
            }, 100);
        });
    }
    
    const tabs = document.querySelectorAll('.tab');
    console.log('Encontradas pestañas:', tabs.length);
    
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const tabName = this.getAttribute('data-tab');
            console.log('Pestaña clickeada:', tabName);
            showTab(tabName);
        });
    });
}

// 3. Manejar pestañas
function showTab(tabName) {
    console.log('🔀 Mostrando pestaña:', tabName);
    
    const validTabs = ['productos', 'categorias', 'inventario'];
    if (!validTabs.includes(tabName)) {
        console.error('Pestaña no válida:', tabName);
        return;
    }
    
    const tabContents = document.querySelectorAll('.tab-content');
    tabContents.forEach(content => {
        content.classList.remove('active');
    });
    
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.classList.remove('active');
    });
    
    const activeTabContent = document.getElementById(`tab-${tabName}`);
    if (activeTabContent) {
        activeTabContent.classList.add('active');
        console.log('📦 Contenido de pestaña mostrado:', activeTabContent.id);
    } else {
        console.error('❌ No se encontró el contenido para la pestaña:', tabName);
        return;
    }
    
    const activeTabButton = document.querySelector(`.tab[data-tab="${tabName}"]`);
    if (activeTabButton) {
        activeTabButton.classList.add('active');
        console.log('🔘 Botón de pestaña activado:', activeTabButton.textContent);
    }
    
    currentTab = tabName;
    
    switch(tabName) {
        case 'categorias':
            console.log('📂 Cargando datos de categorías...');
            if (currentCategories && currentCategories.length > 0) {
                console.log('🎯 Renderizando categorías existentes...');
                setTimeout(() => {
                    renderCategoriesTable(currentCategories);
                }, 50);
            } else {
                console.log('🔄 No hay categorías en cache, cargando...');
                loadCategories();
            }
            break;
            
        case 'inventario':
            console.log('📊 Cargando datos de inventario...');
            setTimeout(() => {
                console.log('🔄 Ejecutando carga de inventario...');
                loadInventoryData();
                loadAdjustmentProducts();
                
                setTimeout(() => {
                    console.log('📋 Forzando carga del historial...');
                    loadInventoryHistory().then(() => {
                        console.log('✅ Historial cargado desde showTab');
                    });
                }, 200);
            }, 100);
            break;
    }
}

// 4. Cargar datos del usuario
function loadUserData() {
    console.log('Datos de usuario cargados desde sesión');
}

// 5. Cargar productos desde la API - VERSIÓN MÁS ROBUSTA
async function loadProducts() {
    try {
        console.log('Cargando productos desde API...');
        const response = await fetch('/api/products');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            // Asegurarnos de que currentProducts sea un array
            currentProducts = Array.isArray(result.products) ? result.products : [];
            
            renderProductsTable(currentProducts);
            updateInventoryStats();
            updateSidebarStats(); // Asegurar que se actualice el sidebar
            updateStockAlerts(); // Actualizar alertas
            loadAdjustmentProducts();
            
            console.log('✅ Productos cargados:', currentProducts.length);
            console.log('📊 Estadísticas actualizadas en sidebar');
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('Error al cargar productos:', error);
        showNotification('Error al cargar productos: ' + error.message, 'error');
        
        // En caso de error, asegurar que currentProducts sea un array vacío
        currentProducts = [];
        updateSidebarStats(); // Actualizar con datos vacíos
    }
}

// Función para forzar actualización del sidebar - VERSIÓN SEGURA
function forceUpdateSidebar() {
    console.log('🔄 Forzando actualización del sidebar...');
    
    // Asegurar que currentProducts esté definido
    if (!currentProducts) {
        currentProducts = [];
    }
    
    updateSidebarStats();
    updateStockAlerts();
}
// 6. Renderizar tabla de productos
function renderProductsTable(products) {
    const tbody = document.getElementById('products-body');
    if (!tbody) {
        console.error('No se encontró el tbody para productos');
        return;
    }
    
    tbody.innerHTML = '';
    
    if (products.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 20px;">
                    No hay productos registrados
                </td>
            </tr>
        `;
        return;
    }
    
    products.forEach(product => {
        const row = createProductRow(product);
        tbody.appendChild(row);
    });
}

// 7. Crear fila de producto
function createProductRow(product) {
    const row = document.createElement('tr');
    
    const defaultImage = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjUwIiBoZWlnaHQ9IjUwIiBmaWxsPSIjRjVGNUY1Ii8+CjxwYXRoIGQ9Ik0zMCAyMEMzMCAyMi4yMDkxIDI4LjIwOTEgMjQgMjYgMjRDMjMuNzkwOSAyNCAyMiAyMi4yMDkxIDIyIDIwQzIyIDE3Ljc5MDkgMjMuNzkwOSAxNiAyNiAxNkMyOC4yMDkxIDE2IDMwIDE3Ljc5MDkgMzAgMjBaIiBmaWxsPSIjQ0VDRUNFIi8+CjxwYXRoIGQ9Ik0zNiAzNkMzNiAzNy42NTY5IDM0LjY1NjkgMzkgMzMgMzlIMTdDMTUuMzQzMSAzOSAxNCAzNy42NTY5IDE0IDM2VjIyQzE0IDIwLjM0MzEgMTUuMzQzMSAxOSAxNyAxOUgzM0MzNC42NTY5IDE5IDM2IDIwLjM0MzEgMzYgMjJWMzZaIiBmaWxsPSIjQ0VDRUNFIi8+Cjwvc3ZnPgo=';
    const fallbackImage = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjUwIiBoZWlnaHQ9IjUwIiBmaWxsPSIjRjVGNUY1Ii8+CjxwYXRoIGQ9Ik0zMCAyMEMzMCAyMi4yMDkxIDI4LjIwOTEgMjQgMjYgMjRDMjMuNzkwOSAyNCAyMiAyMi4zMDkxIDIyIDIwQzIyIDE3Ljc5MDkgMjMuNzkwOSAxNiAyNiAxNkMyOC4yMDkxIDE2IDMwIDE3Ljc5MDkgMzAgMjBaIiBmaWxsPSIjQ0VDRUNFIi8+CjxwYXRoIGQ9Ik0zNiAzNkMzNiAzNy42NTY5IDM0LjY1NjkgMzkgMzMgMzlIMTdDMTUuMzQzMSAzOSAxNCAzNy42NTY5IDE0IDM2VjIyQzE0IDIwLjM0MzEgMTUuMzQzMSAxOSAxNyAxOUgzM0MzNC42NTY5IDE5IDM2IDIwLjM0MzEgMzYgMjJWMzZaIiBmaWxsPSIjQ0VDRUNFIi8+Cjwvc3ZnPgo=';
    
    row.innerHTML = `
        <td>
            <div class="product-image">
                <img src="${product.image_url || defaultImage}" 
                     alt="${product.name}" 
                     class="product-img"
                     onerror="this.src='${fallbackImage}'">
            </div>
        </td>
        <td>
            <span class="product-name">${product.name}</span>
            ${product.description ? `<small class="product-description">${product.description}</small>` : ''}
            ${product.sku ? `<br><small class="text-muted">SKU: ${product.sku}</small>` : ''}
        </td>
        <td>
            <span class="product-price">$${product.price ? product.price.toFixed(2) : '0.00'}</span>
        </td>
        <td>
            <span class="product-stock">${product.stock || 0}</span>
        </td>
        <td>
            <span class="product-min-stock">${product.min_stock || 0}</span>
        </td>
        <td>
            <span class="product-category">${product.category_name || product.category || 'Sin categoría'}</span>
        </td>
        <td>
            <span class="${getStockClass(product.stock, product.min_stock)}">${getStockStatus(product.stock, product.min_stock)}</span>
        </td>
        <td>
            <button class="action-btn primary" onclick="editProduct(${product.id})">
                <i class="fas fa-edit"></i> Editar
            </button>
            <button class="action-btn danger" onclick="deleteProduct(${product.id})">
                <i class="fas fa-trash"></i> Eliminar
            </button>
        </td>
    `;
    return row;
}

// 8. Clase CSS según stock
function getStockClass(stock, minStock = 0) {
    if (stock === 0) return 'out-of-stock';
    if (stock <= minStock) return 'low-stock';
    return 'normal-stock';
}

// 9. Texto de estado de stock
function getStockStatus(stock, minStock = 0) {
    if (stock === 0) return 'Sin Stock';
    if (stock <= minStock) return 'Stock Bajo';
    return 'En Stock';
}

// 10. Cargar categorías desde la API
async function loadCategories() {
    try {
        console.log('🔄 Cargando categorías desde API...');
        const response = await fetch('/api/products/categories');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            currentCategories = result.categories;
            console.log('✅ Categorías cargadas:', currentCategories.length);
            
            updateCategorySelect();
            
            if (currentTab === 'categorias') {
                console.log('🎯 Actualizando tabla de categorías después de carga...');
                setTimeout(() => {
                    renderCategoriesTable(currentCategories);
                }, 50);
            }
            
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('❌ Error al cargar categorías:', error);
        showNotification('Error al cargar categorías: ' + error.message, 'error');
    }
}

// 11. Actualizar select de categorías
function updateCategorySelect() {
    const select = document.getElementById('product-category');
    if (!select) {
        console.error('No se encontró el select de categorías');
        return;
    }
    
    select.innerHTML = '<option value="">Seleccionar categoría</option>';
    
    if (currentCategories && currentCategories.length > 0) {
        currentCategories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        });
    }
}

// 12. Cargar tabla de categorías
function loadCategoriesTable() {
    console.log('Renderizando tabla de categorías con:', currentCategories ? currentCategories.length : 0, 'categorías');
    
    if (!currentCategories || currentCategories.length === 0) {
        console.log('No hay categorías en cache, cargando...');
        loadCategories();
    } else {
        renderCategoriesTable(currentCategories);
    }
}

// 13. Renderizar tabla de categorías
function renderCategoriesTable(categories) {
    console.log('🎨 Iniciando renderizado de tabla de categorías...');
    
    const tbody = document.getElementById('categories-body');
    if (!tbody) {
        console.error('❌ No se encontró el tbody para categorías');
        return;
    }
    
    tbody.innerHTML = '';
    
    if (!categories || categories.length === 0) {
        console.log('📭 No hay categorías para mostrar');
        tbody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: center; padding: 20px;">
                    No hay categorías registradas
                </td>
            </tr>
        `;
        return;
    }
    
    console.log(`🔄 Renderizando ${categories.length} categorías...`);
    
    const categoriesWithCount = categories.map(category => {
        const productCount = currentProducts.filter(product => 
            product.category_id == category.id || 
            product.category === category.name ||
            product.category_name === category.name
        ).length;
        
        return {
            ...category,
            product_count: productCount
        };
    });
    
    categoriesWithCount.forEach((category, index) => {
        console.log(`➕ Procesando categoría ${index + 1}:`, category.name, 'Productos:', category.product_count);
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${category.name || 'Sin nombre'}</strong></td>
            <td class="hidden-mobile">${category.description || 'Sin descripción'}</td>
            <td class="hidden-mobile">${category.product_count || 0} productos</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" onclick="editCategory(${category.id})">
                        <i class="fas fa-edit"></i> <span class="btn-text">Editar</span>
                    </button>
                    <button class="action-btn danger" onclick="deleteCategory(${category.id})">
                        <i class="fas fa-trash"></i> <span class="btn-text">Eliminar</span>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });
    
    console.log('✅ Tabla de categorías renderizada completamente');
}

// 14. Agregar categoría
async function addCategory() {
    const nameInput = document.getElementById('category-name');
    const descriptionInput = document.getElementById('category-description');
    
    if (!nameInput || !descriptionInput) {
        showNotification('Error: Campos no encontrados', 'error');
        return;
    }
    
    const name = nameInput.value.trim();
    const description = descriptionInput.value.trim();
    
    if (!name) {
        showNotification('El nombre de la categoría es requerido', 'error');
        return;
    }
    
    try {
        console.log('Agregando categoría:', name);
        
        const response = await fetch('/api/products/categories', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                name: name,
                description: description
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            await loadCategories();
            
            if (currentTab === 'categorias') {
                renderCategoriesTable(currentCategories);
            }
            
            nameInput.value = '';
            descriptionInput.value = '';
            showNotification('Categoría agregada exitosamente', 'success');
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
        
    } catch (error) {
        console.error('Error al agregar categoría:', error);
        showNotification('Error al agregar categoría: ' + error.message, 'error');
    }
}

// 15. Cargar datos de inventario
function loadInventoryData() {
    console.log('📊 Iniciando carga completa de datos de inventario...');
    
    updateInventoryStats();
    
    loadInventoryHistory().then(() => {
        console.log('✅ Carga de inventario completada');
    }).catch(error => {
        console.error('❌ Error en carga de inventario:', error);
    });
}

// 16. Actualizar estadísticas de inventario
function updateInventoryStats() {
    console.log('📈 Actualizando estadísticas de inventario...');
    
    try {
        const totalValue = currentProducts.reduce((sum, product) => {
            const price = product.price || 0;
            const stock = product.stock || 0;
            return sum + (price * stock);
        }, 0);
        
        const lowStockCount = currentProducts.filter(p => {
            const stock = p.stock || 0;
            const minStock = p.min_stock || 0;
            return stock > 0 && stock <= minStock;
        }).length;
        
        const outOfStockCount = currentProducts.filter(p => (p.stock || 0) === 0).length;
        
        console.log(`📊 Estadísticas calculadas - Valor: $${totalValue.toFixed(2)}, Stock Bajo: ${lowStockCount}, Sin Stock: ${outOfStockCount}`);
        
        const totalValueElement = document.getElementById('total-inventory-value');
        const lowStockElement = document.getElementById('low-stock-count');
        const outOfStockElement = document.getElementById('out-of-stock-count');
        
        if (totalValueElement) {
            totalValueElement.textContent = `$${totalValue.toFixed(2)}`;
            console.log('✅ Valor total actualizado');
        }
        
        if (lowStockElement) {
            lowStockElement.textContent = lowStockCount;
            console.log('✅ Contador de stock bajo actualizado');
        }
        
        if (outOfStockElement) {
            outOfStockElement.textContent = outOfStockCount;
            console.log('✅ Contador de sin stock actualizado');
        }
        
    } catch (error) {
        console.error('❌ Error actualizando estadísticas de inventario:', error);
    }
}

// 17. Cargar productos para ajustes
function loadAdjustmentProducts() {
    const select = document.getElementById('adjust-product');
    if (!select) {
        console.error('No se encontró el select de ajustes');
        return;
    }
    
    select.innerHTML = '<option value="">Seleccionar producto</option>';
    
    if (currentProducts && currentProducts.length > 0) {
        currentProducts.forEach(product => {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (Stock: ${product.stock || 0})`;
            select.appendChild(option);
        });
        
        console.log('Productos para ajustes cargados:', currentProducts.length);
    } else {
        console.log('No hay productos para cargar en ajustes');
    }
}

// 18. Ajustar inventario
async function adjustInventory() {
    const productSelect = document.getElementById('adjust-product');
    const adjustTypeSelect = document.getElementById('adjust-type');
    const quantityInput = document.getElementById('adjust-quantity');
    const reasonInput = document.getElementById('adjust-reason');
    
    if (!productSelect || !adjustTypeSelect || !quantityInput || !reasonInput) {
        showNotification('Error: Campos no encontrados', 'error');
        return;
    }
    
    const productId = parseInt(productSelect.value);
    const adjustType = adjustTypeSelect.value;
    const quantity = parseInt(quantityInput.value);
    const reason = reasonInput.value.trim();
    
    if (!productId || !quantity || quantity <= 0 || !reason) {
        showNotification('Complete todos los campos correctamente', 'error');
        return;
    }
    
    try {
        console.log('Ajustando inventario...', { productId, adjustType, quantity, reason });
        
        const response = await fetch('/api/products/inventory/adjust', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                product_id: productId,
                adjustment_type: adjustType,
                quantity: quantity,
                reason: reason
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            await loadProducts();
            quantityInput.value = '';
            reasonInput.value = '';
            showNotification('Inventario ajustado exitosamente', 'success');
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
        
    } catch (error) {
        console.error('Error al ajustar inventario:', error);
        showNotification('Error al ajustar inventario: ' + error.message, 'error');
    }
}

// 19. Cargar historial de ajustes
async function loadInventoryHistory() {
    try {
        console.log('📋 Solicitando historial de ajustes de inventario...');
        
        const response = await fetch('/api/products/inventory/history');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status} - ${response.statusText}`);
        }
        
        const result = await response.json();
        console.log('📨 Respuesta completa del historial:', result);
        
        if (result.success) {
            console.log(`✅ Historial recibido: ${result.history ? result.history.length : 0} registros`);
            
            if (result.history && result.history.length > 0) {
                console.log('📊 Ejemplo del primer registro:', result.history[0]);
                renderInventoryHistory(result.history);
            } else {
                console.log('📭 El historial está vacío');
                renderInventoryHistory([]);
            }
        } else {
            console.error('❌ Error en la respuesta del historial:', result.message);
            showNotification('Error al cargar historial: ' + result.message, 'error');
            renderInventoryHistory([]);
        }
        
    } catch (error) {
        console.error('❌ Error crítico al cargar historial:', error);
        showNotification('Error crítico al cargar historial: ' + error.message, 'error');
        renderInventoryHistory([]);
    }
}

// 20. Renderizar historial de inventario
function renderInventoryHistory(history) {
    console.log('🎨 EJECUTANDO renderInventoryHistory con datos:', history);
    
    const tbody = document.getElementById('inventory-history-body');
    if (!tbody) {
        console.error('❌ TBody no encontrado en renderInventoryHistory');
        return;
    }
    
    console.log('✅ TBody encontrado, limpiando contenido...');
    
    tbody.innerHTML = '';
    
    if (!history || !Array.isArray(history) || history.length === 0) {
        console.log('📭 No hay datos de historial para renderizar');
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 30px; color: #666;">
                    <i class="fas fa-inbox" style="font-size: 48px; margin-bottom: 16px; display: block; opacity: 0.5;"></i>
                    <h4 style="margin: 0; color: #333;">No hay historial de ajustes</h4>
                    <p style="margin: 8px 0 0 0; font-size: 14px;">
                        Los ajustes de inventario aparecerán aquí cuando los realices.
                    </p>
                </td>
            </tr>
        `;
        return;
    }
    
    console.log(`🔄 Renderizando ${history.length} registros...`);
    
    history.forEach((record, index) => {
        console.log(`➕ Procesando registro ${index + 1}:`, record);
        
        const row = document.createElement('tr');
        
        let fecha = 'N/A';
        try {
            if (record.adjustment_date) {
                fecha = new Date(record.adjustment_date).toLocaleDateString();
            } else if (record.created_at) {
                fecha = new Date(record.created_at).toLocaleDateString();
            }
        } catch (e) {
            console.warn('⚠️ Error formateando fecha:', e);
        }
        
        const adjustTypeClass = getAdjustTypeClass(record.adjustment_type);
        const adjustTypeText = getAdjustTypeText(record.adjustment_type);
        
        row.innerHTML = `
            <td style="white-space: nowrap;">${fecha}</td>
            <td><strong>${record.product_name || 'Producto desconocido'}</strong></td>
            <td>
                <span class="${adjustTypeClass}" style="padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 500;">
                    ${adjustTypeText}
                </span>
            </td>
            <td style="text-align: center; font-weight: bold;">${record.quantity || 0}</td>
            <td>${record.reason || 'Sin razón especificada'}</td>
            <td style="color: #666;">${record.created_by_name || 'Sistema'}</td>
        `;
        
        tbody.appendChild(row);
    });
    
    console.log('✅ Renderizado completado. Filas creadas:', tbody.children.length);
    
    fixInventoryTableStyles();
}

// 21. Clase para tipo de ajuste
function getAdjustTypeClass(type) {
    const classes = {
        'add': 'normal-stock',
        'remove': 'low-stock',
        'set': 'out-of-stock',
        'entrada': 'normal-stock',
        'salida': 'low-stock',
        'ajuste': 'out-of-stock'
    };
    return classes[type] || 'normal-stock';
}

// 22. Texto para tipo de ajuste
function getAdjustTypeText(type) {
    const texts = {
        'add': 'Agregar',
        'remove': 'Quitar', 
        'set': 'Establecer',
        'entrada': 'Entrada',
        'salida': 'Salida',
        'ajuste': 'Ajuste'
    };
    return texts[type] || type;
}

// 23. Manejar búsqueda global
function handleGlobalSearch(e) {
    const searchTerm = e.target.value.toLowerCase().trim();
    console.log('🔍 Búsqueda global:', `"${searchTerm}"`, 'en pestaña:', currentTab);
    
    if (!searchTerm) {
        console.log('🔄 Restaurando datos completos...');
        switch(currentTab) {
            case 'productos':
                renderProductsTable(currentProducts);
                break;
            case 'categorias':
                renderCategoriesTable(currentCategories);
                break;
            case 'inventario':
                loadInventoryHistory();
                break;
        }
        return;
    }
    
    switch(currentTab) {
        case 'productos':
            console.log('📦 Buscando en productos...');
            const filteredProducts = currentProducts.filter(product => {
                const searchFields = [
                    product.name,
                    product.description,
                    product.category_name,
                    product.category,
                    product.sku
                ];
                
                return searchFields.some(field => 
                    field && field.toString().toLowerCase().includes(searchTerm)
                );
            });
            console.log(`✅ Productos encontrados: ${filteredProducts.length}`);
            renderProductsTable(filteredProducts);
            break;
            
        case 'categorias':
            console.log('📂 Buscando en categorías...');
            const filteredCategories = currentCategories.filter(category => {
                const searchFields = [
                    category.name,
                    category.description
                ];
                
                return searchFields.some(field => 
                    field && field.toString().toLowerCase().includes(searchTerm)
                );
            });
            console.log(`✅ Categorías encontradas: ${filteredCategories.length}`);
            renderCategoriesTable(filteredCategories);
            break;
            
        case 'inventario':
            console.log('📊 Buscando en historial de inventario...');
            searchInventoryHistory(searchTerm);
            break;
            
        default:
            console.log('⚠️ Búsqueda no implementada para pestaña:', currentTab);
    }
}

// Función auxiliar para buscar en el historial de inventario
async function searchInventoryHistory(searchTerm) {
    try {
        console.log('🔍 Buscando en historial de inventario:', searchTerm);
        
        if (!cachedInventoryHistory) {
            console.log('🔄 Cargando historial para búsqueda...');
            const response = await fetch('/api/products/inventory/history');
            const result = await response.json();
            
            if (result.success && result.history) {
                cachedInventoryHistory = result.history;
                console.log(`✅ Historial cargado en caché: ${cachedInventoryHistory.length} registros`);
            } else {
                console.log('❌ No se pudo cargar el historial');
                renderInventoryHistory([]);
                return;
            }
        }
        
        const filteredHistory = cachedInventoryHistory.filter(record => {
            const searchFields = [
                record.product_name,
                record.reason,
                record.created_by_name,
                record.adjustment_type,
                record.quantity ? record.quantity.toString() : '',
                record.adjustment_date ? new Date(record.adjustment_date).toLocaleDateString() : ''
            ];
            
            const found = searchFields.some(field => 
                field && field.toString().toLowerCase().includes(searchTerm)
            );
            
            if (found) {
                console.log('✅ Coincidencia encontrada:', record.product_name);
            }
            
            return found;
        });
        
        console.log(`📊 Resultados de búsqueda: ${filteredHistory.length} registros`);
        renderInventoryHistory(filteredHistory);
        
    } catch (error) {
        console.error('❌ Error buscando en historial:', error);
        showNotification('Error al buscar en historial: ' + error.message, 'error');
    }
}

// 24. Funciones de exportación - CORREGIDAS
async function exportProducts() {
    try {
        console.log('📊 Generando reporte administrativo de productos...');
        showNotification('Generando reporte de productos...', 'success');
        
        await updateSidebarStats();
        
        const fecha = new Date().toLocaleDateString('es-ES');
        const hora = new Date().toLocaleTimeString('es-ES');
        
        // ✅ CORREGIDO: Usar currentProducts en lugar de products
        let csvContent = `"REPORTE DE PRODUCTOS - SISTEMACOM"\n`;
        csvContent += `"Fecha de generación: ${fecha} ${hora}"\n`;
        csvContent += `"Cliente: ${currentClient || 'Sistema Principal'}"\n`;
        csvContent += `"Usuario: ${currentUser || 'Administrador'}"\n`;
        csvContent += `"\n"`;
        csvContent += `"RESUMEN EJECUTIVO"\n`;
        csvContent += `"Total de Productos: ${currentProducts.length}"\n`;
        csvContent += `"Valor Total del Inventario: $${calculateTotalInventoryValue().toFixed(2)}"\n`;
        csvContent += `"Productos Activos: ${currentProducts.filter(p => p.is_active).length}"\n`;
        csvContent += `"Productos Inactivos: ${currentProducts.filter(p => !p.is_active).length}"\n`;
        csvContent += `"\n"`;
        
        csvContent += `"DETALLE DE PRODUCTOS"\n`;
        csvContent += `"ID","Nombre","Descripción","Categoría","Precio","Stock","Stock Mínimo","Valor Total","Estado","Fecha Creación"\n`;
        
        currentProducts.forEach(product => {
            const valorTotal = (product.price || 0) * (product.stock || 0);
            const estado = product.is_active ? 'ACTIVO' : 'INACTIVO';
            const fechaCreacion = product.created_at ? 
                new Date(product.created_at).toLocaleDateString('es-ES') : 'N/A';
            
            csvContent += `"${product.id}","${escapeCSV(product.name)}","${escapeCSV(product.description || '')}","${escapeCSV(product.category_name || product.category || 'General')}","${product.price || 0}","${product.stock || 0}","${product.min_stock || 0}","${valorTotal.toFixed(2)}","${estado}","${fechaCreacion}"\n`;
        });
        
        csvContent += `"\n"`;
        csvContent += `"ANÁLISIS POR CATEGORÍA"\n`;
        csvContent += `"Categoría","Cantidad Productos","Valor Total","% del Total"\n`;
        
        const analysisByCategory = analyzeByCategory();
        analysisByCategory.forEach(cat => {
            csvContent += `"${escapeCSV(cat.category)}","${cat.count}","${cat.totalValue.toFixed(2)}","${cat.percentage.toFixed(1)}%"\n`;
        });
        
        csvContent += `"\n"`;
        csvContent += `"ALERTAS DE STOCK"\n`;
        csvContent += `"Tipo Alerta","Cantidad","Productos Afectados"\n`;
        
        const alerts = getStockAlerts();
        alerts.forEach(alert => {
            csvContent += `"${alert.type}","${alert.count}","${alert.products}"\n`;
        });
        
        downloadCSV(csvContent, `reporte_productos_${fecha.replace(/\//g, '-')}.csv`);
        
        showNotification('Reporte de productos generado exitosamente', 'success');
    } catch (error) {
        console.error('Error exportando productos:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

async function exportInventory() {
    try {
        console.log('📈 Generando reporte administrativo de inventario...');
        showNotification('Generando reporte de inventario...', 'success');

        await loadProducts();
        
        const fecha = new Date().toLocaleDateString('es-ES');
        const hora = new Date().toLocaleTimeString('es-ES');
        const totalValue = calculateTotalInventoryValue();

        let csvContent = `"REPORTE DE INVENTARIO - SISTEMACOM"\n`;
        csvContent += `"Fecha de generación","${fecha} ${hora}"\n`;
        csvContent += `"Cliente","${currentClient || 'Sistema Principal'}"\n`;
        csvContent += `"Usuario","${currentUser || 'Administrador'}"\n`;
        csvContent += `"",""\n`;

        csvContent += `"RESUMEN EJECUTIVO","","","",""\n`;
        csvContent += `"Métrica","Valor","Detalle","",""\n`;
        csvContent += `"Total de Productos","${currentProducts.length}","productos registrados","",""\n`;
        csvContent += `"Valor Total del Inventario","$${totalValue.toFixed(2)}","valor total en stock","",""\n`;
        csvContent += `"Productos con Stock Bajo","${getLowStockCount()}","requieren atención","",""\n`;
        csvContent += `"Productos Sin Stock","${getOutOfStockCount()}","urgente reabastecer","",""\n`;
        csvContent += `"Valor Promedio por Producto","$${(totalValue / currentProducts.length).toFixed(2)}","por producto","",""\n`;
        csvContent += `"","","","",""\n`;

        csvContent += `"MATRIZ DE INVENTARIO (ABC)","","","","","","",""\n`;
        csvContent += `"#","Categoría","Producto","SKU","Precio Unitario","Stock Actual","Valor Total","% del Total","Clasificación ABC"\n`;
        
        const abcAnalysis = performABCAnalysis();
        abcAnalysis.forEach((item, index) => {
            csvContent += `"${index + 1}","${escapeCSV(item.category)}","${escapeCSV(item.name)}","${item.sku || 'N/A'}","${item.price || 0}","${item.stock || 0}","${item.totalValue.toFixed(2)}","${item.percentage.toFixed(1)}%","${item.class}"\n`;
        });
        csvContent += `"","","","","","","","",""\n`;

        csvContent += `"ANÁLISIS DE ROTACIÓN","","","",""\n`;
        csvContent += `"Clasificación","Cantidad Productos","Valor Total","% Valor","Recomendación"\n`;
        
        const rotationAnalysis = getRotationAnalysis(abcAnalysis);
        rotationAnalysis.forEach(analysis => {
            csvContent += `"${analysis.class}","${analysis.count}","${analysis.totalValue.toFixed(2)}","${analysis.percentage}%","${analysis.recommendation}"\n`;
        });
        csvContent += `"","","","",""\n`;

        const criticalProducts = getCriticalProducts();
        if (criticalProducts.length > 0) {
            csvContent += `"PRODUCTOS CRÍTICOS - ATENCIÓN INMEDIATA","","","","","",""\n`;
            csvContent += `"#","Producto","Categoría","Stock Actual","Stock Mínimo","Déficit","Estado","Acción Requerida"\n`;
            
            criticalProducts.forEach((product, index) => {
                csvContent += `"${index + 1}","${escapeCSV(product.name)}","${escapeCSV(product.category)}","${product.stock}","${product.min_stock}","${product.deficit}","${product.status}","${product.action}"\n`;
            });
            csvContent += `"","","","","","","",""\n`;
        } else {
            csvContent += `"PRODUCTOS CRÍTICOS","","","","","",""\n`;
            csvContent += `"Estado","No hay productos críticos en este momento","","","","",""\n`;
            csvContent += `"","","","","","",""\n`;
        }

        if (cachedInventoryHistory && cachedInventoryHistory.length > 0) {
            csvContent += `"ÚLTIMOS MOVIMIENTOS (Últimos 30 días)","","","","",""\n`;
            csvContent += `"#","Fecha","Producto","Tipo Movimiento","Cantidad","Razón","Usuario"\n`;
            
            const recentMovements = cachedInventoryHistory.slice(0, 20);
            recentMovements.forEach((movement, index) => {
                const fechaMov = movement.adjustment_date ? 
                    new Date(movement.adjustment_date).toLocaleDateString('es-ES') : 'N/A';
                csvContent += `"${index + 1}","${fechaMov}","${escapeCSV(movement.product_name)}","${getMovementTypeText(movement.adjustment_type)}","${movement.quantity}","${escapeCSV(movement.reason)}","${movement.created_by_name}"\n`;
            });
        } else {
            csvContent += `"HISTORIAL DE MOVIMIENTOS","","","","",""\n`;
            csvContent += `"Estado","No hay movimientos registrados","","","",""\n`;
        }

        csvContent += `"","","","","","",""\n`;
        csvContent += `"NOTAS:","","","","","",""\n`;
        csvContent += `"• Clasificación ABC: A (Alto valor), B (Medio valor), C (Bajo valor)","","","","","",""\n`;
        csvContent += `"• Stock Bajo: Productos con stock igual o menor al stock mínimo","","","","","",""\n`;
        csvContent += `"• Productos Críticos: Sin stock o con déficit significativo","","","","","",""\n`;
        csvContent += `"• Generado automáticamente por SISTEMACOM","","","","","",""\n`;

        downloadCSV(csvContent, `reporte_inventario_${fecha.replace(/\//g, '-')}.csv`);
        
        showNotification('Reporte de inventario generado exitosamente', 'success');
    } catch (error) {
        console.error('Error exportando inventario:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

// Funciones auxiliares para los reportes
function escapeCSV(text) {
    if (!text) return '';
    const stringText = text.toString();
    if (stringText.includes(',') || stringText.includes('"') || stringText.includes('\n')) {
        return '"' + stringText.replace(/"/g, '""') + '"';
    }
    return stringText;
}

function downloadCSV(csvContent, filename) {
    const blob = new Blob(['\uFEFF' + csvContent], { 
        type: 'text/csv;charset=utf-8;' 
    });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// 25. Función para importar CSV
async function importCSV() {
    try {
        console.log('📤 Iniciando importación de CSV...');
        
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.csv,.txt';
        fileInput.style.display = 'none';
        
        fileInput.addEventListener('change', async function(event) {
            const file = event.target.files[0];
            if (!file) {
                showNotification('No se seleccionó ningún archivo', 'warning');
                return;
            }
            
            if (!file.name.toLowerCase().endsWith('.csv')) {
                showNotification('Solo se permiten archivos CSV', 'error');
                return;
            }
            
            try {
                console.log('📖 Leyendo archivo CSV:', file.name);
                showNotification('Procesando archivo CSV...', 'info');
                
                const text = await readFileAsText(file);
                const products = parseCSV(text);
                
                if (products.length === 0) {
                    showNotification('No se encontraron productos en el archivo', 'warning');
                    return;
                }
                
                console.log(`📦 Productos encontrados en CSV: ${products.length}`);
                
                const shouldImport = confirm(
                    `Se encontraron ${products.length} productos en el archivo.\n\n` +
                    `¿Desea importarlos al sistema?`
                );
                
                if (shouldImport) {
                    await importProducts(products);
                }
                
            } catch (error) {
                console.error('Error procesando CSV:', error);
                showNotification('Error al procesar el archivo CSV: ' + error.message, 'error');
            } finally {
                document.body.removeChild(fileInput);
            }
        });
        
        document.body.appendChild(fileInput);
        fileInput.click();
        
    } catch (error) {
        console.error('Error en importCSV:', error);
        showNotification('Error al importar CSV: ' + error.message, 'error');
    }
}

function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (e) => reject(new Error('Error leyendo el archivo'));
        reader.readAsText(file);
    });
}

function parseCSV(csvText) {
    console.log('🔍 Parseando CSV...');
    
    const lines = csvText.split('\n').filter(line => line.trim() !== '');
    
    if (lines.length <= 1) {
        console.log('CSV vacío o solo encabezados');
        return [];
    }
    
    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    console.log('📋 Encabezados detectados:', headers);
    
    const products = [];
    
    for (let i = 1; i < lines.length; i++) {
        try {
            const line = lines[i].trim();
            if (!line) continue;
            
            const regex = /(?:,|\n|^)("(?:(?:"")*[^"]*)*"|[^",\n]*|(?:\n|$))/g;
            let matches = [];
            let match;
            
            while ((match = regex.exec(line)) !== null) {
                matches.push(match[1] || '');
            }
            
            if (matches.length === 0) {
                matches = line.split(',');
            }
            
            const values = matches.map(value => {
                let cleaned = value.trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"');
                return cleaned;
            });
            
            const product = {
                name: values[0] || `Producto ${i}`,
                description: values[1] || '',
                price: parseFloat(values[2]) || 0,
                stock: parseInt(values[3]) || 0,
                category: values[4] || 'General',
                min_stock: parseInt(values[5]) || 0,
                sku: values[6] || '',
                image_url: values[7] || ''
            };
            
            if (!product.name || product.name === 'Nombre') continue;
            if (product.price < 0) product.price = 0;
            if (product.stock < 0) product.stock = 0;
            if (product.min_stock < 0) product.min_stock = 0;
            
            products.push(product);
            console.log(`✅ Producto parseado: ${product.name}`);
            
        } catch (error) {
            console.warn(`⚠️ Error parseando línea ${i + 1}:`, error);
            continue;
        }
    }
    
    console.log(`📊 Productos parseados exitosamente: ${products.length}`);
    return products;
}

async function importProducts(products) {
    try {
        console.log('🚀 Iniciando importación de productos...');
        showNotification(`Importando ${products.length} productos...`, 'info');
        
        let successCount = 0;
        let errorCount = 0;
        const errors = [];
        
        for (let i = 0; i < products.length; i++) {
            const product = products[i];
            
            try {
                console.log(`📦 Importando producto ${i + 1}/${products.length}: ${product.name}`);
                
                const response = await fetch('/api/products', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(product)
                });
                
                const result = await response.json();
                
                if (result.success) {
                    successCount++;
                    console.log(`✅ Producto importado: ${product.name}`);
                } else {
                    errorCount++;
                    errors.push(`${product.name}: ${result.message}`);
                    console.warn(`❌ Error importando ${product.name}: ${result.message}`);
                }
                
                await new Promise(resolve => setTimeout(resolve, 100));
                
            } catch (error) {
                errorCount++;
                errors.push(`${product.name}: ${error.message}`);
                console.error(`❌ Error importando ${product.name}:`, error);
            }
        }
        
        let message = `Importación completada: ${successCount} exitosos, ${errorCount} errores`;
        
        if (errorCount > 0) {
            message += `\n\nErrores:\n${errors.slice(0, 5).join('\n')}`;
            if (errors.length > 5) {
                message += `\n... y ${errors.length - 5} más`;
            }
        }
        
        showNotification(message, errorCount > 0 ? 'warning' : 'success');
        
        if (successCount > 0) {
            setTimeout(() => {
                loadProducts();
                loadCategories();
            }, 2000);
        }
        
    } catch (error) {
        console.error('Error en importProducts:', error);
        showNotification('Error durante la importación: ' + error.message, 'error');
    }
}

function generateCSVTemplate() {
    console.log('📝 Generando plantilla CSV...');
    
    const headers = [
        'Nombre',
        'Descripción', 
        'Precio',
        'Stock',
        'Categoría',
        'Stock Mínimo',
        'SKU',
        'URL Imagen'
    ];
    
    const exampleRow = [
        'Producto Ejemplo',
        'Descripción del producto',
        '99.99',
        '50',
        'Electrónicos',
        '10',
        'SKU-001',
        'https://ejemplo.com/imagen.jpg'
    ];
    
    let csvContent = headers.join(',') + '\n';
    csvContent += exampleRow.join(',') + '\n';
    
    csvContent += '\n"INSTRUCCIONES:"\n';
    csvContent += '"1. La primera línea debe contener los encabezados (no modificar)"\n';
    csvContent += '"2. Complete los datos en las filas siguientes"\n';
    csvContent += '"3. Campos obligatorios: Nombre, Precio, Stock"\n';
    csvContent += '"4. Use comas para separar valores"\n';
    csvContent += '"5. Use comillas para campos que contengan comas"\n';
    csvContent += '"6. Elimine esta sección de instrucciones antes de importar"\n';
    
    downloadCSV(csvContent, 'plantilla_productos.csv');
    showNotification('Plantilla CSV generada exitosamente', 'success');
}

// 26. Función generateReport
async function generateReport() {
    try {
        console.log('📊 Generando reporte general...');
        
        const reportTypes = [
            {
                id: 'products',
                name: 'Reporte de Productos',
                description: 'Lista completa de productos con análisis por categoría',
                icon: 'fas fa-boxes'
            },
            {
                id: 'inventory',
                name: 'Reporte de Inventario',
                description: 'Análisis ABC y matriz de rotación de inventario',
                icon: 'fas fa-clipboard-list'
            },
            {
                id: 'financial',
                name: 'Reporte Financiero',
                description: 'Análisis de valor y recomendaciones estratégicas',
                icon: 'fas fa-chart-line'
            },
            {
                id: 'stock-alerts',
                name: 'Alertas de Stock',
                description: 'Reporte de productos críticos y stock bajo',
                icon: 'fas fa-exclamation-triangle'
            }
        ];
        
        const modalHtml = `
            <div class="modal-overlay" id="reportModal" style="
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
            ">
                <div class="modal-content" style="
                    background: white;
                    padding: 30px;
                    border-radius: 8px;
                    max-width: 600px;
                    width: 90%;
                    max-height: 80vh;
                    overflow-y: auto;
                ">
                    <div class="modal-header" style="
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-bottom: 20px;
                        border-bottom: 1px solid #eee;
                        padding-bottom: 15px;
                    ">
                        <h3 style="margin: 0; color: #333;">
                            <i class="fas fa-chart-bar"></i> Generar Reporte
                        </h3>
                        <button onclick="closeReportModal()" style="
                            background: none;
                            border: none;
                            font-size: 20px;
                            cursor: pointer;
                            color: #666;
                        ">&times;</button>
                    </div>
                    
                    <div class="modal-body">
                        <p style="margin-bottom: 20px; color: #666;">
                            Selecciona el tipo de reporte que deseas generar:
                        </p>
                        
                        <div class="report-options" style="display: grid; gap: 15px;">
                            ${reportTypes.map(type => `
                                <div class="report-option" onclick="selectReportType('${type.id}')" style="
                                    border: 2px solid #e9ecef;
                                    border-radius: 8px;
                                    padding: 20px;
                                    cursor: pointer;
                                    transition: all 0.3s ease;
                                    background: #f8f9fa;
                                ">
                                    <div style="display: flex; align-items: center; gap: 15px;">
                                        <div style="
                                            width: 50px;
                                            height: 50px;
                                            background: #007bff;
                                            border-radius: 8px;
                                            display: flex;
                                            align-items: center;
                                            justify-content: center;
                                            color: white;
                                            font-size: 20px;
                                        ">
                                            <i class="${type.icon}"></i>
                                        </div>
                                        <div style="flex: 1;">
                                            <h4 style="margin: 0 0 5px 0; color: #333;">
                                                ${type.name}
                                            </h4>
                                            <p style="margin: 0; color: #666; font-size: 14px;">
                                                ${type.description}
                                            </p>
                                        </div>
                                        <i class="fas fa-chevron-right" style="color: #666;"></i>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                        
                        <div style="margin-top: 25px; padding-top: 20px; border-top: 1px solid #eee;">
                            <label style="display: block; margin-bottom: 10px; font-weight: 500;">
                                <input type="checkbox" id="includeCharts" style="margin-right: 8px;">
                                Incluir gráficos y análisis visual
                            </label>
                            <label style="display: block; margin-bottom: 10px; font-weight: 500;">
                                <input type="checkbox" id="includeRecommendations" checked style="margin-right: 8px;">
                                Incluir recomendaciones estratégicas
                            </label>
                            <label style="display: block; margin-bottom: 10px; font-weight: 500;">
                                <input type="checkbox" id="sendEmail" style="margin-right: 8px;">
                                Enviar por email (próximamente)
                            </label>
                        </div>
                    </div>
                    
                    <div class="modal-footer" style="
                        margin-top: 25px;
                        padding-top: 20px;
                        border-top: 1px solid #eee;
                        display: flex;
                        justify-content: flex-end;
                        gap: 10px;
                    ">
                        <button onclick="closeReportModal()" style="
                            padding: 10px 20px;
                            border: 1px solid #ddd;
                            background: white;
                            border-radius: 4px;
                            cursor: pointer;
                        ">Cancelar</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
        const reportOptions = document.querySelectorAll('.report-option');
        reportOptions.forEach(option => {
            option.addEventListener('mouseenter', function() {
                this.style.borderColor = '#007bff';
                this.style.background = '#f0f8ff';
                this.style.transform = 'translateY(-2px)';
                this.style.boxShadow = '0 4px 12px rgba(0,123,255,0.15)';
            });
            
            option.addEventListener('mouseleave', function() {
                this.style.borderColor = '#e9ecef';
                this.style.background = '#f8f9fa';
                this.style.transform = 'translateY(0)';
                this.style.boxShadow = 'none';
            });
        });
        
    } catch (error) {
        console.error('Error en generateReport:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

function closeReportModal() {
    const modal = document.getElementById('reportModal');
    if (modal) {
        modal.remove();
    }
}

function selectReportType(reportType) {
    console.log('📊 Tipo de reporte seleccionado:', reportType);
    
    const includeCharts = document.getElementById('includeCharts')?.checked || false;
    const includeRecommendations = document.getElementById('includeRecommendations')?.checked || true;
    
    console.log('⚙️ Opciones:', { includeCharts, includeRecommendations });
    
    closeReportModal();
    
    switch(reportType) {
        case 'products':
            exportProducts();
            break;
        case 'inventory':
            exportInventory();
            break;
        case 'financial':
            generateFinancialReport();
            break;
        case 'stock-alerts':
            generateStockAlertsReport();
            break;
        default:
            showNotification('Tipo de reporte no válido', 'error');
    }
}

// 27. Actualizar estadísticas del sidebar - VERSIÓN MEJORADA Y SEGURA
async function updateSidebarStats() {
    try {
        console.log('📊 Actualizando estadísticas del sidebar...');
        
        // Verificar que currentProducts esté definido
        if (!currentProducts || !Array.isArray(currentProducts)) {
            console.warn('⚠️ currentProducts no está disponible, usando array vacío');
            currentProducts = [];
        }
        
        const totalProducts = currentProducts.length;
        const lowStockCount = currentProducts.filter(p => 
            (p.stock || 0) > 0 && (p.stock || 0) <= (p.min_stock || 0)
        ).length;
        const outOfStockCount = currentProducts.filter(p => 
            (p.stock || 0) === 0
        ).length;
        
        console.log(`📈 Estadísticas calculadas: ${totalProducts} productos, ${lowStockCount} stock bajo, ${outOfStockCount} sin stock`);
        
        // Actualizar sidebar de escritorio
        const totalElement = document.getElementById('sidebar-total-products');
        const lowStockElement = document.getElementById('sidebar-low-stock');
        const outOfStockElement = document.getElementById('sidebar-out-of-stock');
        
        if (totalElement) {
            totalElement.textContent = totalProducts;
            console.log('✅ Total productos actualizado:', totalProducts);
        }
        if (lowStockElement) {
            lowStockElement.textContent = lowStockCount;
            console.log('✅ Stock bajo actualizado:', lowStockCount);
        }
        if (outOfStockElement) {
            outOfStockElement.textContent = outOfStockCount;
            console.log('✅ Sin stock actualizado:', outOfStockCount);
        }
        
        // Actualizar sidebar móvil
        const mobileTotalElement = document.getElementById('mobile-total-products');
        const mobileLowStockElement = document.getElementById('mobile-low-stock');
        const mobileOutOfStockElement = document.getElementById('mobile-out-of-stock');
        
        if (mobileTotalElement) mobileTotalElement.textContent = totalProducts;
        if (mobileLowStockElement) mobileLowStockElement.textContent = lowStockCount;
        if (mobileOutOfStockElement) mobileOutOfStockElement.textContent = outOfStockCount;
        
        updateStockAlerts();
        
    } catch (error) {
        console.error('❌ Error al actualizar estadísticas del sidebar:', error);
        // En caso de error, establecer valores por defecto
        const elements = [
            'sidebar-total-products', 'sidebar-low-stock', 'sidebar-out-of-stock',
            'mobile-total-products', 'mobile-low-stock', 'mobile-out-of-stock'
        ];
        elements.forEach(id => {
            const element = document.getElementById(id);
            if (element) element.textContent = '0';
        });
    }
}

// 28. Actualizar alertas de stock - VERSIÓN CORREGIDA
function updateStockAlerts() {
    const container = document.getElementById('stock-alerts-container');
    if (!container) return;
    
    // CORREGIR: usar currentProducts en lugar de products
    const lowStockProducts = currentProducts.filter(p => 
        (p.stock || 0) > 0 && (p.stock || 0) <= (p.min_stock || 0)
    );
    const outOfStockProducts = currentProducts.filter(p => 
        (p.stock || 0) === 0
    );
    
    container.innerHTML = '';
    
    if (lowStockProducts.length === 0 && outOfStockProducts.length === 0) {
        container.innerHTML = '<div class="reminder-item"><div class="reminder-text">No hay alertas de stock</div></div>';
        return;
    }
    
    outOfStockProducts.forEach(product => {
        const item = document.createElement('div');
        item.className = 'reminder-item';
        item.innerHTML = `
            <div class="reminder-date urgent">Urgente</div>
            <div class="reminder-text">${product.name} - Sin Stock</div>
        `;
        container.appendChild(item);
    });
    
    lowStockProducts.forEach(product => {
        const item = document.createElement('div');
        item.className = 'reminder-item';
        item.innerHTML = `
            <div class="reminder-date warning">Próximo</div>
            <div class="reminder-text">${product.name} - Stock: ${product.stock || 0} unidades</div>
        `;
        container.appendChild(item);
    });
}

// 29. Mostrar notificaciones
function showNotification(message, type) {
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notification => notification.remove());
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 4px;
        color: white;
        z-index: 10000;
        font-weight: 500;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        ${type === 'success' ? 'background: #28a745;' : ''}
        ${type === 'error' ? 'background: #dc3545;' : ''}
        ${type === 'warning' ? 'background: #ffc107; color: #212529;' : ''}
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 4000);
}

// 30. Cálculo de valor total
function calculateTotalValue() {
    const priceInput = document.getElementById('product-price');
    const stockInput = document.getElementById('product-stock');
    const totalInput = document.getElementById('product-total');
    
    if (!priceInput || !stockInput || !totalInput) {
        console.warn('❌ Elementos para cálculo de valor total no encontrados');
        return;
    }
    
    const price = parseFloat(priceInput.value) || 0;
    const stock = parseInt(stockInput.value) || 0;
    const total = price * stock;
    
    totalInput.value = total.toFixed(2);
}

// 31. Manejar envío del formulario de producto
async function handleProductSubmit(e) {
    e.preventDefault();
    
    console.log('🔄 Iniciando envío del formulario...');
    
    const getElement = (id) => {
        const element = document.getElementById(id);
        if (!element) {
            console.error(`❌ Elemento no encontrado: ${id}`);
            return null;
        }
        return element;
    };

    const categorySelect = getElement('product-category');
    const nameInput = getElement('product-name');
    const priceInput = getElement('product-price');
    const stockInput = getElement('product-stock');
    const minStockInput = getElement('product-min-stock');
    const imageUrlInput = getElement('product-image-url');
    const imageBase64Input = getElement('product-image-base64');
    const descriptionInput = getElement('product-description');
    
    if (!categorySelect || !nameInput || !priceInput || !stockInput) {
        console.error('❌ Elementos críticos del formulario no encontrados');
        showNotification('Error: Campos del formulario no encontrados. Recarga la página.', 'error');
        return;
    }
    
    const name = nameInput.value ? nameInput.value.trim() : '';
    const price = priceInput.value ? parseFloat(priceInput.value) : 0;
    const stock = stockInput.value ? parseInt(stockInput.value) : 0;
    const minStock = minStockInput && minStockInput.value ? parseInt(minStockInput.value) : 0;
    const categoryId = categorySelect.value;
    const imageUrl = imageUrlInput && imageUrlInput.value ? imageUrlInput.value.trim() : '';
    const imageBase64 = imageBase64Input && imageBase64Input.value ? imageBase64Input.value : '';
    const description = descriptionInput && descriptionInput.value ? descriptionInput.value.trim() : '';

    console.log('📦 Datos del producto:', {
        name, price, stock, minStock, categoryId, 
        imageUrl: imageUrl ? 'URL proporcionada' : 'Sin URL',
        imageBase64: imageBase64 ? 'Base64 proporcionado' : 'Sin Base64',
        description
    });
    
    let categoryName = '';
    if (categoryId && currentCategories) {
        const selectedCategory = currentCategories.find(cat => cat.id == categoryId);
        if (selectedCategory) {
            categoryName = selectedCategory.name;
            console.log('✅ Categoría seleccionada:', categoryName);
        } else {
            console.warn('⚠️ Categoría no encontrada con ID:', categoryId);
            const selectedOption = categorySelect.options[categorySelect.selectedIndex];
            if (selectedOption) {
                categoryName = selectedOption.text;
            }
        }
    }
    
    const productData = {
        name: name,
        price: price,
        stock: stock,
        min_stock: minStock,
        image_url: imageUrl,
        image_base64: imageBase64,
        category: categoryName,
        description: description
    };
    
    console.log('📤 Datos finales del producto a enviar:', productData);
    
    if (!productData.name) {
        showNotification('El nombre del producto es requerido', 'error');
        nameInput.focus();
        return;
    }
    
    if (isNaN(productData.price) || productData.price <= 0) {
        showNotification('El precio debe ser mayor a 0', 'error');
        priceInput.focus();
        return;
    }
    
    if (isNaN(productData.stock) || productData.stock < 0) {
        showNotification('El stock no puede ser negativo', 'error');
        stockInput.focus();
        return;
    }
    
    if (isNaN(productData.min_stock) || productData.min_stock < 0) {
        showNotification('El stock mínimo no puede ser negativo', 'error');
        if (minStockInput) minStockInput.focus();
        return;
    }
    
    try {
        let response;
        let url;
        let method;
        
        if (editingProductId) {
            url = `/api/products/${editingProductId}`;
            method = 'PUT';
        } else {
            url = '/api/products';
            method = 'POST';
        }
        
        console.log('🌐 Enviando solicitud:', { url, method, productData });
        
        response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(productData)
        });
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status} - ${response.statusText}`);
        }
        
        const result = await response.json();
        console.log('📨 Respuesta del servidor:', result);
        
        if (result.success) {
            await Promise.all([
                loadProducts(),
                loadCategories()
            ]);
            
            updateSidebarStats();
            updateInventoryStats();
            
            if (currentTab === 'categorias') {
                setTimeout(() => {
                    renderCategoriesTable(currentCategories);
                }, 100);
            }
            
            resetForm();
            
            showNotification(
                editingProductId ? '✅ Producto actualizado exitosamente' : '✅ Producto agregado exitosamente', 
                'success'
            );
            
            editingProductId = null;
            
        } else {
            throw new Error(result.message || 'Error desconocido del servidor');
        }
        
    } catch (error) {
        console.error('❌ Error al procesar producto:', error);
        showNotification('Error al procesar producto: ' + error.message, 'error');
    }
}

// 32. Resetear formulario
function resetForm() {
    console.log('🔄 Reseteando formulario...');
    
    const getElement = (id) => {
        const element = document.getElementById(id);
        if (!element) {
            console.warn(`⚠️ Elemento no encontrado: ${id}`);
            return null;
        }
        return element;
    };
    
    const fields = [
        'product-name', 'product-price', 'product-stock', 'product-min-stock',
        'product-image-url', 'product-image-base64', 'product-description'
    ];
    
    fields.forEach(fieldId => {
        const element = getElement(fieldId);
        if (element) {
            element.value = '';
        }
    });
    
    const categorySelect = getElement('product-category');
    if (categorySelect) {
        categorySelect.value = '';
    }
    
    const totalInput = getElement('product-total');
    if (totalInput) {
        totalInput.value = '';
    }
    
    clearImagePreview();
    
    const submitButton = document.querySelector('#product-form button[type="submit"]');
    if (submitButton) {
        submitButton.innerHTML = '<i class="fas fa-plus"></i> Agregar Producto';
        submitButton.classList.remove('btn-primary');
        submitButton.classList.add('btn-success');
    }
    
    const cancelButton = getElement('cancel-edit-btn');
    if (cancelButton) {
        cancelButton.style.display = 'none';
    }
    
    editingProductId = null;
    
    console.log('✅ Formulario reseteado correctamente');
}

// 33. Funciones de edición y eliminación
function editProduct(productId) {
    console.log('✏️ Editando producto:', productId);
    
    const product = currentProducts.find(p => p.id === productId);
    if (!product) {
        showNotification('Producto no encontrado', 'error');
        return;
    }
    
    console.log('📋 Datos del producto a editar:', product);
    
    const setValue = (elementId, value) => {
        const element = document.getElementById(elementId);
        if (element) {
            const safeValue = value !== null && value !== undefined ? value : '';
            element.value = safeValue;
        } else {
            console.warn(`⚠️ Elemento no encontrado al editar: ${elementId}`);
        }
    };
    
    setValue('product-name', product.name);
    setValue('product-price', product.price);
    setValue('product-stock', product.stock);
    setValue('product-min-stock', product.min_stock || 0);
    setValue('product-description', product.description);
    
    if (product.image_base64) {
        setValue('product-image-base64', product.image_base64);
        setValue('product-image-url', '');
        showImagePreview(product.image_base64);
    } else if (product.image_url) {
        setValue('product-image-url', product.image_url);
        setValue('product-image-base64', '');
        clearImagePreview();
    } else {
        setValue('product-image-url', '');
        setValue('product-image-base64', '');
        clearImagePreview();
    }
    
    const categorySelect = document.getElementById('product-category');
    if (categorySelect && product.category) {
        const options = Array.from(categorySelect.options);
        const categoryOption = options.find(option => 
            option.text === product.category || option.value === product.category
        );
        
        if (categoryOption) {
            categorySelect.value = categoryOption.value;
            console.log('✅ Categoría seleccionada para edición:', product.category);
        } else {
            console.warn('⚠️ Categoría no encontrada en el select:', product.category);
            categorySelect.value = '';
        }
    } else if (categorySelect) {
        categorySelect.value = '';
    }
    
    calculateTotalValue();
    
    const submitButton = document.querySelector('#product-form button[type="submit"]');
    if (submitButton) {
        submitButton.innerHTML = '<i class="fas fa-sync-alt"></i> Actualizar Producto';
        submitButton.classList.remove('btn-success');
        submitButton.classList.add('btn-primary');
    }
    
    const cancelButton = document.getElementById('cancel-edit-btn');
    if (cancelButton) {
        cancelButton.style.display = 'inline-block';
    }
    
    editingProductId = productId;
    
    showNotification(`Editando producto: ${product.name}`, 'info');
    
    const form = document.getElementById('product-form');
    if (form) {
        form.scrollIntoView({ behavior: 'smooth' });
    }
    
    console.log('✅ Formulario de edición configurado');
}

async function deleteProduct(productId) {
    if (!confirm('¿Estás seguro de que quieres eliminar este producto?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/products/${productId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        console.log('🗑️ Respuesta de eliminación:', result);
        
        if (result.success) {
            await loadProducts();
            showNotification('Producto eliminado exitosamente', 'success');
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('Error al eliminar producto:', error);
        showNotification('Error al eliminar producto: ' + error.message, 'error');
    }
}

function editCategory(categoryId) {
    console.log('Editando categoría:', categoryId);
    showNotification(`Función de edición para categoría ID: ${categoryId}`, 'warning');
}

async function deleteCategory(categoryId) {
    if (!confirm('¿Estás seguro de que quieres eliminar esta categoría?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/products/categories/${categoryId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            await loadCategories();
            showNotification('Categoría eliminada exitosamente', 'success');
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('Error al eliminar categoría:', error);
        showNotification('Error al eliminar categoría: ' + error.message, 'error');
    }
}

// Funciones auxiliares para manejo de imágenes
function setupImageUpload() {
    const fileInput = document.getElementById('product-image-file');
    const base64Input = document.getElementById('product-image-base64');
    const urlInput = document.getElementById('product-image-url');
    
    if (!fileInput) return;
    
    fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        if (!file.type.startsWith('image/')) {
            showNotification('Por favor selecciona un archivo de imagen válido', 'error');
            return;
        }
        
        if (file.size > 2 * 1024 * 1024) {
            showNotification('La imagen no debe superar los 2MB', 'error');
            return;
        }
        
        convertImageToBase64(file)
            .then(base64 => {
                base64Input.value = base64;
                showNotification('Imagen convertida a Base64 exitosamente', 'success');
                showImagePreview(base64);
            })
            .catch(error => {
                console.error('Error convirtiendo imagen:', error);
                showNotification('Error al procesar la imagen', 'error');
            });
    });
}

function convertImageToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = function(e) {
            resolve(e.target.result);
        };
        
        reader.onerror = function(error) {
            reject(new Error('Error leyendo el archivo'));
        };
        
        reader.readAsDataURL(file);
    });
}

function showImagePreview(base64Data) {
    let previewContainer = document.getElementById('image-preview-container');
    
    if (!previewContainer) {
        previewContainer = document.createElement('div');
        previewContainer.id = 'image-preview-container';
        previewContainer.style.cssText = `
            margin-top: 10px;
            text-align: center;
            border: 1px solid #ddd;
            padding: 10px;
            border-radius: 4px;
        `;
        
        const fileInput = document.getElementById('product-image-file');
        fileInput.parentNode.appendChild(previewContainer);
    }
    
    previewContainer.innerHTML = `
        <p><strong>Vista previa (Base64):</strong></p>
        <img src="${base64Data}" alt="Preview" style="max-width: 200px; max-height: 150px;">
        <div style="margin-top: 5px;">
            <small style="color: #666;">
                ✅ Imagen lista para PDF | 
                <button type="button" onclick="clearImagePreview()" style="color: #dc3545; border: none; background: none; cursor: pointer;">
                    Quitar
                </button>
            </small>
        </div>
    `;
}

function clearImagePreview() {
    const previewContainer = document.getElementById('image-preview-container');
    const base64Input = document.getElementById('product-image-base64');
    const fileInput = document.getElementById('product-image-file');
    
    if (previewContainer) previewContainer.remove();
    if (base64Input) base64Input.value = '';
    if (fileInput) fileInput.value = '';
}

// Funciones auxiliares para reportes
function calculateTotalInventoryValue() {
    return currentProducts.reduce((sum, product) => {
        return sum + ((product.price || 0) * (product.stock || 0));
    }, 0);
}

function analyzeByCategory() {
    const categories = {};
    
    currentProducts.forEach(product => {
        const category = product.category_name || product.category || 'General';
        if (!categories[category]) {
            categories[category] = {
                category: category,
                count: 0,
                totalValue: 0
            };
        }
        categories[category].count++;
        categories[category].totalValue += (product.price || 0) * (product.stock || 0);
    });
    
    const totalValue = calculateTotalInventoryValue();
    const result = Object.values(categories).map(cat => ({
        ...cat,
        percentage: totalValue > 0 ? (cat.totalValue / totalValue) * 100 : 0
    }));
    
    return result.sort((a, b) => b.totalValue - a.totalValue);
}

function getStockAlerts() {
    // ✅ CORREGIDO: Usar currentProducts en lugar de products
    const lowStock = currentProducts.filter(p => 
        p.stock > 0 && p.stock <= (p.min_stock || 0)
    );
    const outOfStock = currentProducts.filter(p => p.stock === 0);
    const overStock = currentProducts.filter(p => 
        p.stock > (p.min_stock || 0) * 3
    );
    
    return [
        {
            type: 'Stock Bajo',
            count: lowStock.length,
            products: lowStock.map(p => p.name).join(', ')
        },
        {
            type: 'Sin Stock',
            count: outOfStock.length,
            products: outOfStock.map(p => p.name).join(', ')
        },
        {
            type: 'Exceso de Stock',
            count: overStock.length,
            products: overStock.map(p => p.name).join(', ')
        }
    ];
}

function performABCAnalysis() {
    const productsWithValue = currentProducts.map(product => ({
        ...product,
        totalValue: (product.price || 0) * (product.stock || 0)
    })).sort((a, b) => b.totalValue - a.totalValue);
    
    const totalValue = calculateTotalInventoryValue();
    let cumulativePercentage = 0;
    
    return productsWithValue.map(product => {
        const percentage = totalValue > 0 ? (product.totalValue / totalValue) * 100 : 0;
        cumulativePercentage += percentage;
        
        let classification = 'C';
        if (cumulativePercentage <= 80) classification = 'A';
        else if (cumulativePercentage <= 95) classification = 'B';
        
        return {
            ...product,
            percentage: percentage,
            cumulativePercentage: cumulativePercentage,
            class: classification
        };
    });
}

function getRotationAnalysis(abcAnalysis) {
    const classA = abcAnalysis.filter(item => item.class === 'A');
    const classB = abcAnalysis.filter(item => item.class === 'B');
    const classC = abcAnalysis.filter(item => item.class === 'C');
    
    const totalValue = calculateTotalInventoryValue();
    
    const analysis = [
        {
            class: 'A - Alta Rotación',
            count: classA.length,
            totalValue: classA.reduce((sum, item) => sum + item.totalValue, 0),
            percentage: totalValue > 0 ? (classA.reduce((sum, item) => sum + item.totalValue, 0) / totalValue * 100).toFixed(1) : '0.0',
            recommendation: 'Control estricto - Revisión semanal'
        },
        {
            class: 'B - Rotación Media', 
            count: classB.length,
            totalValue: classB.reduce((sum, item) => sum + item.totalValue, 0),
            percentage: totalValue > 0 ? (classB.reduce((sum, item) => sum + item.totalValue, 0) / totalValue * 100).toFixed(1) : '0.0',
            recommendation: 'Control periódico - Revisión mensual'
        },
        {
            class: 'C - Baja Rotación',
            count: classC.length,
            totalValue: classC.reduce((sum, item) => sum + item.totalValue, 0),
            percentage: totalValue > 0 ? (classC.reduce((sum, item) => sum + item.totalValue, 0) / totalValue * 100).toFixed(1) : '0.0',
            recommendation: 'Control básico - Revisión trimestral'
        }
    ];
    
    return analysis;
}

function getCriticalProducts() {
    const critical = currentProducts
        .filter(product => {
            const stock = product.stock || 0;
            const minStock = product.min_stock || 0;
            return stock === 0 || (minStock > 0 && stock <= minStock);
        })
        .map(product => {
            const stock = product.stock || 0;
            const minStock = product.min_stock || 0;
            const deficit = Math.max(0, minStock - stock);
            
            let status = 'ALERTA MEDIA';
            let action = 'MONITOREAR';
            
            if (stock === 0) {
                status = 'CRÍTICO';
                action = 'REABASTECER INMEDIATO';
            } else if (stock <= minStock * 0.3) {
                status = 'ALERTA ALTA';
                action = 'REABASTECER URGENTE';
            } else if (stock <= minStock * 0.7) {
                status = 'ALERTA MEDIA';
                action = 'REABASTECER PRONTO';
            }
            
            return {
                name: product.name,
                category: product.category_name || product.category || 'General',
                stock: stock,
                min_stock: minStock,
                deficit: deficit,
                status: status,
                action: action
            };
        })
        .sort((a, b) => {
            if (a.stock === 0 && b.stock > 0) return -1;
            if (b.stock === 0 && a.stock > 0) return 1;
            return b.deficit - a.deficit;
        });
    
    return critical;
}

function getLowStockCount() {
    return currentProducts.filter(p => 
        p.stock > 0 && p.stock <= (p.min_stock || 0)
    ).length;
}

function getOutOfStockCount() {
    return currentProducts.filter(p => p.stock === 0).length;
}

function getMovementTypeText(type) {
    const types = {
        'add': 'ENTRADA',
        'remove': 'SALIDA',
        'set': 'AJUSTE',
        'entrada': 'ENTRADA',
        'salida': 'SALIDA',
        'ajuste': 'AJUSTE'
    };
    return types[type] || type;
}

// Funciones de utilidad
function fixInventoryTableStyles() {
    console.log('🎨 Verificando estilos de la tabla de inventario...');
    
    const tbody = document.getElementById('inventory-history-body');
    const table = tbody ? tbody.closest('table') : null;
    const tableContainer = tbody ? tbody.closest('.table-scroll') : null;
    
    if (tableContainer) {
        console.log('🔧 Aplicando estilos al contenedor...');
        tableContainer.style.display = 'block';
        tableContainer.style.overflow = 'auto';
        tableContainer.style.maxHeight = '400px';
        tableContainer.style.minHeight = '200px';
        tableContainer.style.border = '1px solid #e9ecef';
        tableContainer.style.borderRadius = '4px';
        tableContainer.style.background = 'white';
    }
    
    if (table) {
        console.log('🔧 Aplicando estilos a la tabla...');
        table.style.width = '100%';
        table.style.visibility = 'visible';
        table.style.opacity = '1';
        table.style.display = 'table';
    }
    
    if (tbody) {
        console.log('🔧 Aplicando estilos al tbody...');
        tbody.style.display = 'table-row-group';
        tbody.style.visibility = 'visible';
        tbody.style.opacity = '1';
    }
    
    console.log('✅ Estilos aplicados');
}

function initializeMobileSidebar() {
    const sidebar = document.getElementById('calendarSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const toggleBtn = document.getElementById('sidebarToggle');
    const toggleIcon = document.getElementById('sidebarToggleIcon');
    
    if (!sidebar || !overlay || !toggleBtn) return;
    
    function openSidebar() {
        sidebar.classList.add('mobile-open');
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
        toggleIcon.className = 'fas fa-times';
    }
    
    function closeSidebar() {
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
        toggleIcon.className = 'fas fa-bars';
    }
    
    toggleBtn.addEventListener('click', function() {
        if (sidebar.classList.contains('mobile-open')) {
            closeSidebar();
        } else {
            openSidebar();
        }
    });
    
    overlay.addEventListener('click', closeSidebar);
    
    sidebar.addEventListener('click', function(e) {
        if (e.target.tagName === 'A' || e.target.closest('a')) {
            closeSidebar();
        }
    });
    
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && sidebar.classList.contains('mobile-open')) {
            closeSidebar();
        }
    });
}

// Funciones globales
function cancelEdit() {
    console.log('❌ Cancelando edición...');
    resetForm();
    showNotification('Edición cancelada', 'info');
    
    const submitButton = document.querySelector('#product-form button[type="submit"]');
    if (submitButton) {
        submitButton.innerHTML = '<i class="fas fa-plus"></i> Agregar Producto';
        submitButton.classList.remove('btn-primary');
        submitButton.classList.add('btn-success');
    }
    
    editingProductId = null;
}

function closeMobileSidebar() {
    const mobileSidebar = document.getElementById('mobileSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const toggleIcon = document.getElementById('sidebarToggleIcon');
    
    if (mobileSidebar) mobileSidebar.classList.remove('mobile-open');
    if (overlay) overlay.classList.remove('active');
    if (toggleIcon) toggleIcon.className = 'fas fa-bars';
}

// Funciones de reportes adicionales
function generateFinancialReport() {
    showNotification('Reporte financiero en desarrollo', 'info');
}

function generateStockAlertsReport() {
    showNotification('Reporte de alertas de stock en desarrollo', 'info');
}

function exportInventoryExcel() {
    exportInventory();
}

// Inicialización
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 DOM cargado, inicializando módulo de productos...');
    
    setTimeout(() => {
        try {
            initializeProductsModule();
            
            setTimeout(() => {
                console.log('✅ Módulo de productos inicializado completamente');
                console.log('📊 Productos cargados:', currentProducts ? currentProducts.length : 0);
                console.log('📂 Categorías cargadas:', currentCategories ? currentCategories.length : 0);
            }, 1000);
        } catch (error) {
            console.error('❌ Error crítico en inicialización:', error);
        }
    }, 100);
});

// Hacer funciones disponibles globalmente
window.showTab = showTab;
window.importCSV = importCSV;
window.generateCSVTemplate = generateCSVTemplate;
window.generateReport = generateReport;
window.exportProducts = exportProducts;
window.exportInventory = exportInventory;
window.exportInventoryExcel = exportInventoryExcel;
window.generateFinancialReport = generateFinancialReport;
window.generateStockAlertsReport = generateStockAlertsReport;
window.addCategory = addCategory;
window.adjustInventory = adjustInventory;
window.editProduct = editProduct;
window.deleteProduct = deleteProduct;
window.editCategory = editCategory;
window.deleteCategory = deleteCategory;
window.cancelEdit = cancelEdit;
window.closeMobileSidebar = closeMobileSidebar;
window.clearImagePreview = clearImagePreview;
window.closeReportModal = closeReportModal;
window.selectReportType = selectReportType;

// Manejar errores no capturados
window.addEventListener('error', function(e) {
    console.error('❌ Error no capturado:', e.error);
    console.error('📝 En:', e.filename, 'línea:', e.lineno);
});


