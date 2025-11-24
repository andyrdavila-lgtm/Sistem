// static/js/productos.js - VERSIÓN COMPLETAMENTE CORREGIDA CON COMPATIBILIDAD

// Variables globales - DEFINIMOS AMBAS PARA COMPATIBILIDAD
let currentProducts = [];
let products = []; // Variable de compatibilidad
let currentCategories = [];
let currentUser = null;
let currentClient = null;
let cachedInventoryHistory = null;
let currentTab = 'productos';
let editingProductId = null;

// Función para sincronizar ambas variables
function syncProducts() {
    products = currentProducts; // Mantener sincronizadas
    console.log('🔄 Productos sincronizados:', products.length);
}

// 1. Inicialización
function initializeProductsModule() {
    console.log('Inicializando módulo de productos...');
    loadUserData();
    setupEventListeners();
    loadCategories();
    loadProducts();
    updateSidebarStats();
    initializeMobileSidebar();
    
    // Mostrar la pestaña productos por defecto
    showTab('productos');
}

// 2. Configurar event listeners
function setupEventListeners() {
    console.log('Configurando event listeners...');
    
    // Formulario de producto
    const productForm = document.getElementById('product-form');
    if (productForm) {
        productForm.addEventListener('submit', handleProductSubmit);
    }
    
    // Cálculo automático de valor total
    const priceInput = document.getElementById('product-price');
    const stockInput = document.getElementById('product-stock');
    if (priceInput && stockInput) {
        priceInput.addEventListener('input', calculateTotalValue);
        stockInput.addEventListener('input', calculateTotalValue);
    }
    
    // Búsqueda global
    const searchInput = document.getElementById('global-search');
    if (searchInput) {
        searchInput.addEventListener('input', handleGlobalSearch);
    }
    
    // Event listener específico para la pestaña categorías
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
    
    // Pestañas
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
    
    // Validar que la pestaña existe
    const validTabs = ['productos', 'categorias', 'inventario'];
    if (!validTabs.includes(tabName)) {
        console.error('Pestaña no válida:', tabName);
        return;
    }
    
    // Ocultar todos los contenidos de pestañas
    const tabContents = document.querySelectorAll('.tab-content');
    tabContents.forEach(content => {
        content.classList.remove('active');
    });
    
    // Remover active de todos los botones de pestañas
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Mostrar pestaña seleccionada
    const activeTabContent = document.getElementById(`tab-${tabName}`);
    if (activeTabContent) {
        activeTabContent.classList.add('active');
        console.log('📦 Contenido de pestaña mostrado:', activeTabContent.id);
    } else {
        console.error('❌ No se encontró el contenido para la pestaña:', tabName);
        return;
    }
    
    // Activar botón correspondiente
    const activeTabButton = document.querySelector(`.tab[data-tab="${tabName}"]`);
    if (activeTabButton) {
        activeTabButton.classList.add('active');
        console.log('🔘 Botón de pestaña activado:', activeTabButton.textContent);
    }
    
    currentTab = tabName;
    
    // Cargar datos específicos de la pestaña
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
            
        case 'productos':
            console.log('📦 Cargando datos de productos...');
            break;
    }
}

// 4. Cargar datos del usuario
function loadUserData() {
    console.log('Datos de usuario cargados desde sesión');
}

// 5. Cargar productos desde la API - VERSIÓN MEJORADA
async function loadProducts() {
    try {
        console.log('🔄 Cargando productos desde API...');
        const response = await fetch('/api/products');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            currentProducts = Array.isArray(result.products) ? result.products : [];
            syncProducts(); // Sincronizar ambas variables
            
            renderProductsTable(currentProducts);
            updateInventoryStats();
            updateSidebarStats();
            loadAdjustmentProducts();
            
            console.log('✅ Productos cargados:', currentProducts.length);
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('❌ Error al cargar productos:', error);
        showNotification('Error al cargar productos: ' + error.message, 'error');
        
        currentProducts = [];
        syncProducts();
        updateSidebarStats();
    }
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
                <td colspan="8" style="text-align: center; padding: 20px;">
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

// 7. Crear fila de producto - COMPATIBLE CON AMBAS VARIABLES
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
    
    console.log('✅ TBody encontrado, limpiando contenido...');
    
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
    
    categories.forEach((category, index) => {
        console.log(`➕ Procesando categoría ${index + 1}:`, category);
        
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
        console.log(`✅ Categoría "${category.name}" agregada a la tabla`);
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

// 23. Manejar búsqueda global - COMPATIBLE CON AMBAS VARIABLES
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

// 24. Funciones de exportación MEJORADAS

// Función para verificar si SheetJS está disponible
function checkSheetJSAvailability() {
    if (typeof XLSX === 'undefined') {
        console.error('SheetJS no está disponible. Cargando biblioteca...');
        loadSheetJSLibrary();
        return false;
    }
    return true;
}

// Función para cargar SheetJS dinámicamente
function loadSheetJSLibrary() {
    return new Promise((resolve, reject) => {
        if (typeof XLSX !== 'undefined') {
            resolve();
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
        script.integrity = 'sha512-1ulF+Q9eH8WJ2Xg0WnXkS/3uDHRQvFzR1x6S7L7Hl5t3G1qF5L5L5l5l5Q5F5F5F5F5F5F5F5F5F5F5F5F5F5F5';
        script.crossOrigin = 'anonymous';
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

// Función mejorada para exportar productos en formato XLSX
async function exportProducts() {
    try {
        console.log('📊 Generando reporte administrativo de productos en XLSX...');
        showNotification('Generando reporte de productos...', 'success');

        await loadProducts();
        
        const fecha = new Date().toLocaleDateString('es-ES');
        const hora = new Date().toLocaleTimeString('es-ES');
        const totalValue = calculateTotalInventoryValue();
        const analysisByCategory = analyzeByCategory();
        const stockAlerts = getStockAlerts();

        // Crear un libro de trabajo
        const wb = XLSX.utils.book_new();
        
        // ===== HOJA 1: REPORTE PRINCIPAL =====
        const ws_data = [];

        // Encabezado del reporte
        ws_data.push(['REPORTE DE PRODUCTOS - SISTEMACOM']);
        ws_data.push(['Fecha de generación:', `${fecha} ${hora}`]);
        ws_data.push(['Cliente:', currentClient || 'Sistema Principal']);
        ws_data.push(['Usuario:', currentUser || 'Administrador']);
        ws_data.push([]);

        // Resumen ejecutivo
        ws_data.push(['RESUMEN EJECUTIVO']);
        ws_data.push(['Total de Productos:', currentProducts.length]);
        ws_data.push(['Valor Total del Inventario:', `$${totalValue.toFixed(2)}`]);
        ws_data.push(['Productos Activos:', currentProducts.filter(p => p.is_active).length]);
        ws_data.push(['Productos Inactivos:', currentProducts.filter(p => !p.is_active).length]);
        ws_data.push([]);

        // Detalle de productos
        ws_data.push(['DETALLE DE PRODUCTOS']);
        ws_data.push([
            'ID', 'Nombre', 'Descripción', 'Categoría', 'Precio', 'Stock', 
            'Stock Mínimo', 'Valor Total', 'Estado', 'Fecha Creación',
            'Conteo Físico', 'Fecha de conteo', 'Responsable'
        ]);

        currentProducts.forEach(product => {
            const valorTotal = (product.price || 0) * (product.stock || 0);
            const estado = product.is_active ? 'ACTIVO' : 'INACTIVO';
            const fechaCreacion = product.created_at ? 
                new Date(product.created_at).toLocaleDateString('es-ES') : 'N/A';

            ws_data.push([
                product.id,
                product.name,
                product.description || '',
                product.category_name || product.category || 'General',
                product.price || 0,
                product.stock || 0,
                product.min_stock || 0,
                valorTotal.toFixed(2),
                estado,
                fechaCreacion,
                '', // Conteo Físico (vacío)
                '', // Fecha de conteo (vacío)
                ''  // Responsable (vacío)
            ]);
        });

        ws_data.push([]);

        // Análisis por categoría
        ws_data.push(['ANÁLISIS POR CATEGORÍA']);
        ws_data.push(['Categoría', 'Cantidad Productos', 'Valor Total', '% del Total']);

        analysisByCategory.forEach(cat => {
            ws_data.push([
                cat.category,
                cat.count,
                cat.totalValue.toFixed(2),
                `${cat.percentage.toFixed(1)}%`
            ]);
        });

        ws_data.push([]);

        // Alertas de stock
        ws_data.push(['ALERTAS DE STOCK']);
        ws_data.push(['Tipo Alerta', 'Cantidad', 'Productos Afectados']);

        stockAlerts.forEach(alert => {
            ws_data.push([
                alert.type,
                alert.count,
                alert.products
            ]);
        });

        // Convertir los datos a una hoja de trabajo
        const ws = XLSX.utils.aoa_to_sheet(ws_data);

        // Ajustar el ancho de las columnas
        const colWidths = [
            { wch: 10 }, { wch: 20 }, { wch: 30 }, { wch: 15 }, { wch: 10 },
            { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 15 },
            { wch: 15 }, { wch: 15 }, { wch: 15 }
        ];
        ws['!cols'] = colWidths;

        XLSX.utils.book_append_sheet(wb, ws, 'Reporte de Productos');

        // ===== HOJA 2: PLANTILLA DE CONTROL FÍSICO =====
        const template_data = [
            ['PLANTILLA PARA CONTROL FÍSICO DE INVENTARIO'],
            ['Fecha de control:', ''],
            ['Responsable del conteo:', ''],
            ['Área/Ubicación:', ''],
            [],
            ['INSTRUCCIONES:'],
            ['1. Complete la fecha y responsable del conteo'],
            ['2. Realice el conteo físico de cada producto'],
            ['3. Registre la cantidad real en "Conteo Físico"'],
            ['4. Anote observaciones en caso de diferencias'],
            ['5. Guarde este archivo como evidencia del conteo'],
            [],
            ['CONTROL FÍSICO DETALLADO'],
            ['ID', 'Producto', 'Categoría', 'Stock Sistema', 'Conteo Físico', 'Diferencia', 'Observaciones']
        ];

        currentProducts.forEach(product => {
            template_data.push([
                product.id,
                product.name,
                product.category_name || product.category || 'General',
                product.stock || 0,
                '', // Conteo Físico (vacío para llenar)
                `=E${template_data.length + 1}-D${template_data.length + 1}`,
                ''  // Observaciones (vacío)
            ]);
        });

        const ws_template = XLSX.utils.aoa_to_sheet(template_data);
        const template_colWidths = [
            { wch: 8 }, { wch: 25 }, { wch: 15 }, { wch: 12 }, 
            { wch: 12 }, { wch: 12 }, { wch: 25 }
        ];
        ws_template['!cols'] = template_colWidths;
        XLSX.utils.book_append_sheet(wb, ws_template, 'Control Físico');

        // Generar el archivo y descargarlo
        XLSX.writeFile(wb, `reporte_productos_${fecha.replace(/\//g, '-')}.xlsx`);

        showNotification('Reporte de productos generado exitosamente en formato Excel', 'success');
    } catch (error) {
        console.error('Error exportando productos:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

// Función auxiliar para exportar productos (mantener compatibilidad)
async function exportProductsWithFallback() {
    try {
        if (!checkSheetJSAvailability()) {
            await loadSheetJSLibrary();
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        if (typeof XLSX !== 'undefined') {
            await exportProducts();
        } else {
            throw new Error('No se pudo cargar la biblioteca SheetJS');
        }
    } catch (error) {
        console.warn('No se pudo generar XLSX, usando CSV como fallback:', error);
        await exportProductsCSV();
    }
}

// Mantener la función original como fallback
async function exportProductsCSV() {
    try {
        console.log('📊 Generando reporte administrativo de productos (CSV)...');
        showNotification('Generando reporte de productos...', 'success');

        await loadProducts();
        
        const fecha = new Date().toLocaleDateString('es-ES');
        const hora = new Date().toLocaleTimeString('es-ES');
        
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
        csvContent += `"ID","Nombre","Descripción","Categoría","Precio","Stock","Stock Mínimo","Valor Total","Estado","Fecha Creación","Conteo Fisico","Fecha de conteo","Responsable"\n`;
        
        currentProducts.forEach(product => {
            const valorTotal = (product.price || 0) * (product.stock || 0);
            const estado = product.is_active ? 'ACTIVO' : 'INACTIVO';
            const fechaCreacion = product.created_at ? 
                new Date(product.created_at).toLocaleDateString('es-ES') : 'N/A';
            
            csvContent += `"${product.id}","${escapeCSV(product.name)}","${escapeCSV(product.description || '')}","${escapeCSV(product.category_name || product.category || 'General')}","${product.price || 0}","${product.stock || 0}","${product.min_stock || 0}","${valorTotal.toFixed(2)}","${estado}","${fechaCreacion}","","",""\n`;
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

// Función auxiliar para leer archivo como texto
function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (e) => reject(new Error('Error leyendo el archivo'));
        reader.readAsText(file);
    });
}

// Función para parsear CSV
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
                min_stock: parseInt(values[5]) || 0,
                category: values[4] || 'General',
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

// Función para importar productos al sistema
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

// Función para generar plantilla de CSV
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

// Función para cerrar el modal de reportes
function closeReportModal() {
    const modal = document.getElementById('reportModal');
    if (modal) {
        modal.remove();
    }
}

// Función para seleccionar tipo de reporte
function selectReportType(reportType) {
    console.log('📊 Tipo de reporte seleccionado:', reportType);
    
    const includeCharts = document.getElementById('includeCharts')?.checked || false;
    const includeRecommendations = document.getElementById('includeRecommendations')?.checked || true;
    
    console.log('⚙️ Opciones:', { includeCharts, includeRecommendations });
    
    closeReportModal();
    
    switch(reportType) {
        case 'products':
            exportProductsWithFallback();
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

// 26.1 Función para generar reporte de alertas de stock
async function generateStockAlertsReport() {
    try {
        console.log('🚨 Generando reporte de alertas de stock...');
        showNotification('Generando reporte de alertas...', 'success');
        
        await loadProducts();
        
        const fecha = new Date().toLocaleDateString('es-ES');
        const hora = new Date().toLocaleTimeString('es-ES');
        
        const criticalProducts = getCriticalProducts();
        const lowStockProducts = currentProducts.filter(p => 
            p.stock > 0 && p.stock <= (p.min_stock || 0)
        );
        const outOfStockProducts = currentProducts.filter(p => p.stock === 0);
        
        let csvContent = `"REPORTE DE ALERTAS DE STOCK - SISTEMACOM"\n`;
        csvContent += `"Fecha de generación: ${fecha} ${hora}"\n`;
        csvContent += `"Cliente: ${currentClient || 'Sistema Principal'}"\n`;
        csvContent += `"Usuario: ${currentUser || 'Administrador'}"\n`;
        csvContent += `"\n"`;
        
        csvContent += `"RESUMEN EJECUTIVO DE ALERTAS"\n`;
        csvContent += `"Tipo Alerta","Cantidad Productos","Valor Total Afectado","Urgencia"\n`;
        
        const totalValue = calculateTotalInventoryValue();
        const criticalValue = criticalProducts.reduce((sum, p) => sum + (p.price * p.stock), 0);
        const lowStockValue = lowStockProducts.reduce((sum, p) => sum + (p.price * p.stock), 0);
        const outOfStockValue = outOfStockProducts.reduce((sum, p) => sum + (p.price * p.stock), 0);
        
        csvContent += `"CRÍTICO - Sin Stock","${outOfStockProducts.length}","$${outOfStockValue.toFixed(2)}","ALTA URGENCIA"\n`;
        csvContent += `"ALTO - Stock Bajo","${lowStockProducts.length}","$${lowStockValue.toFixed(2)}","MEDIA URGENCIA"\n`;
        csvContent += `"MEDIO - Atención Requerida","${criticalProducts.length}","$${criticalValue.toFixed(2)}","BAJA URGENCIA"\n`;
        
        csvContent += `"\n"`;
        csvContent += `"PRODUCTOS SIN STOCK - REABASTECER INMEDIATAMENTE"\n`;
        csvContent += `"Producto","Categoría","Último Precio","Días Sin Stock","Pérdida Diaria Estimada"\n`;
        
        outOfStockProducts.forEach(product => {
            const perdidaDiaria = (product.price || 0) * 10;
            csvContent += `"${escapeCSV(product.name)}","${escapeCSV(product.category_name || product.category || 'General')}","$${product.price || 0}","7","$${perdidaDiaria.toFixed(2)}"\n`;
        });
        
        csvContent += `"\n"`;
        csvContent += `"PRODUCTOS CON STOCK BAJO - REABASTECER PRONTO"\n`;
        csvContent += `"Producto","Categoría","Stock Actual","Stock Mínimo","Déficit","Días Restantes"\n`;
        
        lowStockProducts.forEach(product => {
            const deficit = (product.min_stock || 0) - (product.stock || 0);
            const diasRestantes = Math.max(0, Math.floor((product.stock || 0) / 5));
            csvContent += `"${escapeCSV(product.name)}","${escapeCSV(product.category_name || product.category || 'General')}","${product.stock}","${product.min_stock || 0}","${deficit}","${diasRestantes}"\n`;
        });
        
        csvContent += `"\n"`;
        csvContent += `"PRODUCTOS QUE REQUIEREN ATENCIÓN"\n`;
        csvContent += `"Producto","Categoría","Stock Actual","Stock Mínimo","Rotación","Recomendación"\n`;
        
        criticalProducts.forEach(product => {
            const rotacion = product.stock > 0 ? 'BAJA' : 'NULA';
            const recomendacion = getStockRecommendation(product);
            csvContent += `"${escapeCSV(product.name)}","${escapeCSV(product.category_name || product.category || 'General')}","${product.stock}","${product.min_stock || 0}","${rotacion}","${recomendacion}"\n`;
        });
        
        csvContent += `"\n"`;
        csvContent += `"PLAN DE ACCIÓN RECOMENDADO"\n`;
        csvContent += `"Prioridad","Acción","Productos","Responsable","Plazo"\n`;
        
        if (outOfStockProducts.length > 0) {
            csvContent += `"ALTA","Reabastecimiento inmediato","${outOfStockProducts.length} productos","Compras","24 horas"\n`;
        }
        if (lowStockProducts.length > 0) {
            csvContent += `"MEDIA","Reabastecimiento programado","${lowStockProducts.length} productos","Compras","72 horas"\n`;
        }
        if (criticalProducts.length > 0) {
            csvContent += `"BAJA","Revisión de inventario","${criticalProducts.length} productos","Almacén","1 semana"\n`;
        }
        
        downloadCSV(csvContent, `reporte_alertas_stock_${fecha.replace(/\//g, '-')}.csv`);
        
        showNotification('Reporte de alertas generado exitosamente', 'success');
        
    } catch (error) {
        console.error('Error generando reporte de alertas:', error);
        showNotification('Error al generar reporte de alertas: ' + error.message, 'error');
    }
}

// Función auxiliar para recomendaciones de stock
function getStockRecommendation(product) {
    const stock = product.stock || 0;
    const minStock = product.min_stock || 0;
    
    if (stock === 0) {
        return 'REABASTECER URGENTE - Producto agotado';
    } else if (stock <= minStock * 0.3) {
        return 'REABASTECER INMEDIATO - Stock crítico';
    } else if (stock <= minStock * 0.7) {
        return 'REABASTECER PRONTO - Stock bajo';
    } else if (stock > minStock * 2) {
        return 'REDUCIR PEDIDOS - Exceso de stock';
    } else {
        return 'MANTENER - Stock óptimo';
    }
}

// Reporte financiero avanzado
async function generateFinancialReport() {
    try {
        console.log('💰 Generando reporte financiero avanzado...');
        showNotification('Generando reporte financiero...', 'success');
        
        await loadProducts();
        
        const fecha = new Date().toLocaleDateString('es-ES');
        const hora = new Date().toLocaleTimeString('es-ES');
        const totalValue = calculateTotalInventoryValue();
        
        let csvContent = `"REPORTE FINANCIERO DE INVENTARIO - SISTEMACOM"\n`;
        csvContent += `"Fecha de generación: ${fecha} ${hora}"\n`;
        csvContent += `"Cliente: ${currentClient || 'Sistema Principal'}"\n`;
        csvContent += `"Usuario: ${currentUser || 'Administrador'}"\n`;
        csvContent += `"\n"`;
        
        csvContent += `"ANÁLISIS DE VALOR DEL INVENTARIO"\n`;
        csvContent += `"Concepto","Valor","Porcentaje"\n`;
        
        const valueAnalysis = getValueAnalysis();
        valueAnalysis.forEach(item => {
            csvContent += `"${item.concept}","$${item.value.toFixed(2)}","${item.percentage}%"\n`;
        });
        
        csvContent += `"\n"`;
        csvContent += `"TOP 10 PRODUCTOS MÁS VALIOSOS"\n`;
        csvContent += `"Posición","Producto","Categoría","Valor Total","% del Total"\n`;
        
        const topProducts = getTopValuableProducts(10);
        topProducts.forEach((product, index) => {
            csvContent += `"${index + 1}","${escapeCSV(product.name)}","${escapeCSV(product.category)}","$${product.totalValue.toFixed(2)}","${product.percentage.toFixed(1)}%"\n`;
        });
        
        csvContent += `"\n"`;
        csvContent += `"RECOMENDACIONES ESTRATÉGICAS"\n`;
        csvContent += `"Área","Recomendación","Impacto Esperado","Prioridad"\n`;
        
        const recommendations = getStrategicRecommendations();
        recommendations.forEach(rec => {
            csvContent += `"${rec.area}","${rec.recommendation}","${rec.impact}","${rec.priority}"\n`;
        });
        
        downloadCSV(csvContent, `reporte_financiero_${fecha.replace(/\//g, '-')}.csv`);
        
        showNotification('Reporte financiero generado exitosamente', 'success');
    } catch (error) {
        console.error('Error generando reporte financiero:', error);
        showNotification('Error al generar reporte financiero: ' + error.message, 'error');
    }
}

// Función para exportar inventario con CSV optimizado para Excel
async function exportInventoryExcel() {
    try {
        console.log('📈 Generando reporte optimizado para Excel...');
        showNotification('Generando reporte para Excel...', 'success');

        await loadProducts();
        
        const fecha = new Date().toLocaleDateString('es-ES');
        const hora = new Date().toLocaleTimeString('es-ES');
        const totalValue = calculateTotalInventoryValue();
        const abcAnalysis = performABCAnalysis();
        const rotationAnalysis = getRotationAnalysis(abcAnalysis);
        const criticalProducts = getCriticalProducts();

        let csvContent = '';

        csvContent += 'REPORTE DE INVENTARIO - SISTEMACOM\n';
        csvContent += `"Fecha de generación: ${fecha} ${hora}"\n`;
        csvContent += `"Cliente: ${currentClient || 'Sistema Principal'}"\n`;
        csvContent += `"Usuario: ${currentUser || 'Administrador'}"\n\n`;

        csvContent += '"RESUMEN EJECUTIVO"\n';
        csvContent += '"","","",""\n';
        csvContent += '"MÉTRICA","VALOR","DETALLE","URGENCIA"\n';
        csvContent += `"Total de Productos","${currentProducts.length}","productos registrados","BAJA"\n`;
        csvContent += `"Valor Total del Inventario","$${totalValue.toFixed(2)}","valor en stock","MEDIA"\n`;
        csvContent += `"Productos con Stock Bajo","${getLowStockCount()}","requieren atención","${getLowStockCount() > 0 ? 'ALTA' : 'BAJA'}"\n`;
        csvContent += `"Productos Sin Stock","${getOutOfStockCount()}","reabastecer urgente","${getOutOfStockCount() > 0 ? 'CRÍTICA' : 'BAJA'}"\n`;
        csvContent += `"Valor Promedio","$${(totalValue / currentProducts.length).toFixed(2)}","por producto","BAJA"\n\n`;

        csvContent += '"MATRIZ DE INVENTARIO - ANÁLISIS ABC"\n';
        csvContent += '"","","","","","","","",""\n';
        csvContent += '"RANKING","PRODUCTO","CATEGORÍA","PRECIO","STOCK","VALOR TOTAL","% TOTAL","CLASIFICACIÓN","PRIORIDAD"\n';
        
        abcAnalysis.forEach((item, index) => {
            const priority = item.class === 'A' ? 'ALTA' : item.class === 'B' ? 'MEDIA' : 'BAJA';
            csvContent += `"${index + 1}","${item.name}","${item.category}","$${item.price}","${item.stock}","$${item.totalValue.toFixed(2)}","${item.percentage.toFixed(1)}%","${item.class}","${priority}"\n`;
        });
        csvContent += '\n';

        csvContent += '"ANÁLISIS DE ROTACIÓN Y VALOR"\n';
        csvContent += '"","","","",""\n';
        csvContent += '"CLASIFICACIÓN","CANTIDAD","VALOR TOTAL","% VALOR","RECOMENDACIÓN"\n';
        
        rotationAnalysis.forEach(analysis => {
            csvContent += `"${analysis.class}","${analysis.count} productos","$${analysis.totalValue.toFixed(2)}","${analysis.percentage}%","${analysis.recommendation}"\n`;
        });
        csvContent += '\n';

        if (criticalProducts.length > 0) {
            csvContent += '"PRODUCTOS CRÍTICOS - PLAN DE ACCIÓN URGENTE"\n';
            csvContent += '"","","","","","","",""\n';
            csvContent += '"PRIORIDAD","PRODUCTO","CATEGORÍA","STOCK ACTUAL","STOCK MÍNIMO","DÉFICIT","ESTADO","ACCIÓN"\n';
            
            criticalProducts.forEach((product, index) => {
                const priority = product.status === 'CRÍTICO' ? 'URGENTE' : 
                               product.status === 'ALERTA ALTA' ? 'ALTA' : 'MEDIA';
                csvContent += `"${priority}","${product.name}","${product.category}","${product.stock}","${product.min_stock}","${product.deficit}","${product.status}","${product.action}"\n`;
            });
            csvContent += '\n';
        }

        csvContent += '"RECOMENDACIONES ESTRATÉGICAS"\n';
        csvContent += '"","","",""\n';
        csvContent += '"ÁREA","RECOMENDACIÓN","IMPACTO","PLAZO"\n';
        
        const recommendations = getStrategicRecommendations();
        recommendations.forEach(rec => {
            csvContent += `"${rec.area}","${rec.recommendation}","${rec.impact}","${rec.priority}"\n`;
        });

        const excelCSV = `SEP=,\n${csvContent}`;
        
        downloadCSV(excelCSV, `reporte_inventario_${fecha.replace(/\//g, '-')}.csv`);
        
        showNotification('Reporte para Excel generado exitosamente', 'success');
    } catch (error) {
        console.error('Error exportando inventario:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

// Función mejorada para exportar inventario con formato HTML/Excel
async function exportInventory() {
    try {
        console.log('📈 Generando reporte administrativo de inventario...');
        showNotification('Generando reporte de inventario...', 'success');

        await loadProducts();
        
        const fecha = new Date().toLocaleDateString('es-ES');
        const hora = new Date().toLocaleTimeString('es-ES');
        const totalValue = calculateTotalInventoryValue();
        const abcAnalysis = performABCAnalysis();
        const rotationAnalysis = getRotationAnalysis(abcAnalysis);
        const criticalProducts = getCriticalProducts();

        const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Reporte de Inventario - SISTEMACOM</title>
    <style>
        body { font-family: 'Arial', sans-serif; margin: 20px; color: #333; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px; margin-bottom: 30px; text-align: center; }
        .section { background: white; border: 1px solid #e0e0e0; border-radius: 8px; padding: 20px; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .section-title { color: #2c3e50; border-bottom: 2px solid #3498db; padding-bottom: 10px; margin-bottom: 15px; font-size: 18px; font-weight: bold; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        th { background: #34495e; color: white; padding: 12px; text-align: left; font-weight: bold; }
        td { padding: 10px; border-bottom: 1px solid #ecf0f1; }
        tr:hover { background: #f8f9fa; }
        .metric-card { background: white; border: 1px solid #e0e0e0; border-radius: 8px; padding: 15px; margin: 10px 0; text-align: center; }
        .metric-value { font-size: 24px; font-weight: bold; color: #2c3e50; }
        .metric-label { color: #7f8c8d; font-size: 14px; }
        .class-a { background: #e8f5e8; border-left: 4px solid #27ae60; }
        .class-b { background: #fff3cd; border-left: 4px solid #f39c12; }
        .class-c { background: #f8d7da; border-left: 4px solid #e74c3c; }
        .critical { background: #ffeaa7; font-weight: bold; }
        .footer { text-align: center; margin-top: 30px; color: #7f8c8d; font-size: 12px; border-top: 1px solid #ecf0f1; padding-top: 20px; }
        .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="header">
        <h1>📊 REPORTE DE INVENTARIO</h1>
        <h2>SISTEMACOM</h2>
        <p>Generado el ${fecha} a las ${hora}</p>
    </div>

    <div class="section">
        <div class="section-title">📈 RESUMEN EJECUTIVO</div>
        <div class="summary-grid">
            <div class="metric-card">
                <div class="metric-value">${currentProducts.length}</div>
                <div class="metric-label">Total Productos</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">$${totalValue.toFixed(2)}</div>
                <div class="metric-label">Valor Total</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${getLowStockCount()}</div>
                <div class="metric-label">Stock Bajo</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${getOutOfStockCount()}</div>
                <div class="metric-label">Sin Stock</div>
            </div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">📦 MATRIZ DE INVENTARIO (ANÁLISIS ABC)</div>
        <table>
            <thead>
                <tr>
                    <th>#</th>
                    <th>Producto</th>
                    <th>Categoría</th>
                    <th>Precio</th>
                    <th>Stock</th>
                    <th>Valor Total</th>
                    <th>% del Total</th>
                    <th>Clasificación</th>
                </tr>
            </thead>
            <tbody>
                ${abcAnalysis.map((item, index) => `
                <tr class="class-${item.class.toLowerCase()}">
                    <td>${index + 1}</td>
                    <td><strong>${escapeHTML(item.name)}</strong></td>
                    <td>${escapeHTML(item.category)}</td>
                    <td>$${item.price || 0}</td>
                    <td>${item.stock || 0}</td>
                    <td><strong>$${item.totalValue.toFixed(2)}</strong></td>
                    <td>${item.percentage.toFixed(1)}%</td>
                    <td><strong>${item.class}</strong></td>
                </tr>
                `).join('')}
            </tbody>
        </table>
    </div>

    <div class="section">
        <div class="section-title">🔄 ANÁLISIS DE ROTACIÓN</div>
        <table>
            <thead>
                <tr>
                    <th>Clasificación</th>
                    <th>Cantidad</th>
                    <th>Valor Total</th>
                    <th>% Valor</th>
                    <th>Recomendación</th>
                </tr>
            </thead>
            <tbody>
                ${rotationAnalysis.map(analysis => `
                <tr>
                    <td><strong>${analysis.class}</strong></td>
                    <td>${analysis.count} productos</td>
                    <td>$${analysis.totalValue.toFixed(2)}</td>
                    <td>${analysis.percentage}%</td>
                    <td>${analysis.recommendation}</td>
                </tr>
                `).join('')}
            </tbody>
        </table>
    </div>

    ${criticalProducts.length > 0 ? `
    <div class="section">
        <div class="section-title">🚨 PRODUCTOS CRÍTICOS - ATENCIÓN INMEDIATA</div>
        <table>
            <thead>
                <tr>
                    <th>#</th>
                    <th>Producto</th>
                    <th>Categoría</th>
                    <th>Stock Actual</th>
                    <th>Stock Mínimo</th>
                    <th>Déficit</th>
                    <th>Estado</th>
                    <th>Acción Requerida</th>
                </tr>
            </thead>
            <tbody>
                ${criticalProducts.map((product, index) => `
                <tr class="critical">
                    <td>${index + 1}</td>
                    <td><strong>${escapeHTML(product.name)}</strong></td>
                    <td>${escapeHTML(product.category)}</td>
                    <td>${product.stock}</td>
                    <td>${product.min_stock}</td>
                    <td>${product.deficit}</td>
                    <td><span style="color: #e74c3c;">${product.status}</span></td>
                    <td><strong>${product.action}</strong></td>
                </tr>
                `).join('')}
            </tbody>
        </table>
    </div>
    ` : ''}

    <div class="footer">
        <p>📋 Generado automáticamente por SISTEMACOM</p>
        <p>📍 Cliente: ${currentClient || 'Sistema Principal'} | 👤 Usuario: ${currentUser || 'Administrador'}</p>
        <p>📅 ${fecha} ${hora}</p>
    </div>
</body>
</html>
        `;

        downloadHTML(htmlContent, `reporte_inventario_${fecha.replace(/\//g, '-')}.html`);
        
        showNotification('Reporte de inventario generado exitosamente', 'success');
    } catch (error) {
        console.error('Error exportando inventario:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

// Función para descargar HTML
function downloadHTML(htmlContent, filename) {
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Función para escapar HTML
function escapeHTML(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Funciones auxiliares para análisis de datos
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

function getValueAnalysis() {
    const totalValue = calculateTotalInventoryValue();
    const activeProducts = currentProducts.filter(p => p.is_active);
    const inactiveProducts = currentProducts.filter(p => !p.is_active);
    const activeValue = activeProducts.reduce((sum, p) => sum + (p.price * p.stock), 0);
    const inactiveValue = inactiveProducts.reduce((sum, p) => sum + (p.price * p.stock), 0);
    
    return [
        {
            concept: 'Valor Total del Inventario',
            value: totalValue,
            percentage: 100
        },
        {
            concept: 'Valor de Productos Activos',
            value: activeValue,
            percentage: totalValue > 0 ? (activeValue / totalValue * 100) : 0
        },
        {
            concept: 'Valor de Productos Inactivos',
            value: inactiveValue,
            percentage: totalValue > 0 ? (inactiveValue / totalValue * 100) : 0
        },
        {
            concept: 'Valor Promedio por Producto',
            value: totalValue / currentProducts.length,
            percentage: '-'
        }
    ];
}

function getTopValuableProducts(limit = 10) {
    return currentProducts
        .map(product => ({
            ...product,
            totalValue: (product.price || 0) * (product.stock || 0)
        }))
        .sort((a, b) => b.totalValue - a.totalValue)
        .slice(0, limit)
        .map((product, index, array) => {
            const totalValue = array.reduce((sum, p) => sum + p.totalValue, 0);
            return {
                ...product,
                percentage: (product.totalValue / totalValue) * 100
            };
        });
}

function getStrategicRecommendations() {
    const recommendations = [];
    const totalValue = calculateTotalInventoryValue();
    const inactiveValue = currentProducts
        .filter(p => !p.is_active)
        .reduce((sum, p) => sum + (p.price * p.stock), 0);
    
    if (inactiveValue > totalValue * 0.1) {
        recommendations.push({
            area: 'Optimización',
            recommendation: 'Reactivar o eliminar productos inactivos con valor significativo',
            impact: 'Alto',
            priority: 'Alta'
        });
    }
    
    const lowStockValue = currentProducts
        .filter(p => p.stock > 0 && p.stock <= (p.min_stock || 0))
        .reduce((sum, p) => sum + (p.price * p.stock), 0);
    
    if (lowStockValue > totalValue * 0.15) {
        recommendations.push({
            area: 'Abastecimiento',
            recommendation: 'Plan de reabastecimiento para productos con stock bajo',
            impact: 'Alto',
            priority: 'Alta'
        });
    }
    
    const abcAnalysis = performABCAnalysis();
    const classAProducts = abcAnalysis.filter(item => item.class === 'A');
    
    if (classAProducts.length > 0) {
        recommendations.push({
            area: 'Gestión',
            recommendation: 'Implementar control estricto para productos Clase A',
            impact: 'Medio',
            priority: 'Media'
        });
    }
    
    return recommendations;
}

// Función auxiliar para recomendaciones estratégicas
function getStrategicRecommendations() {
    const recommendations = [];
    const totalValue = calculateTotalInventoryValue();
    const abcAnalysis = performABCAnalysis();
    
    const classAProducts = abcAnalysis.filter(item => item.class === 'A');
    const criticalProducts = getCriticalProducts();
    
    if (classAProducts.length > 0) {
        recommendations.push({
            area: 'GESTIÓN DE INVENTARIO',
            recommendation: 'Implementar control estricto para productos Clase A (alto valor)',
            impact: 'ALTO',
            priority: 'INMEDIATO'
        });
    }
    
    if (criticalProducts.length > 0) {
        recommendations.push({
            area: 'REABASTECIMIENTO',
            recommendation: `Plan de reabastecimiento para ${criticalProducts.length} productos críticos`,
            impact: 'ALTO',
            priority: 'URGENTE'
        });
    }
    
    const lowStockCount = getLowStockCount();
    if (lowStockCount > 0) {
        recommendations.push({
            area: 'OPTIMIZACIÓN',
            recommendation: `Revisar niveles de stock mínimo para ${lowStockCount} productos`,
            impact: 'MEDIO',
            priority: '1 SEMANA'
        });
    }
    
    recommendations.push({
        area: 'ANÁLISIS CONTINUO',
        recommendation: 'Revisar reporte ABC mensualmente para ajustar estrategias',
        impact: 'MEDIO',
        priority: 'CONTINUO'
    });
    
    return recommendations;
}

// 27. Actualizar estadísticas del sidebar - VERSIÓN CORREGIDA Y COMPATIBLE
async function updateSidebarStats() {
    try {
        console.log('📊 Actualizando estadísticas del sidebar...');
        
        if (!currentProducts || !Array.isArray(currentProducts)) {
            console.warn('⚠️ currentProducts no está disponible, usando array vacío');
            currentProducts = [];
            syncProducts();
        }
        
        const totalProducts = currentProducts.length;
        const lowStockCount = currentProducts.filter(p => {
            const stock = p.stock || 0;
            const minStock = p.min_stock || 0;
            return stock > 0 && stock <= minStock;
        }).length;
        
        const outOfStockCount = currentProducts.filter(p => (p.stock || 0) === 0).length;
        
        console.log(`📈 Estadísticas calculadas: ${totalProducts} productos, ${lowStockCount} stock bajo, ${outOfStockCount} sin stock`);
        
        updateSidebarElements(totalProducts, lowStockCount, outOfStockCount);
        updateStockAlerts();
        
    } catch (error) {
        console.error('❌ Error al actualizar estadísticas del sidebar:', error);
        updateSidebarElements(0, 0, 0);
    }
}

// Función auxiliar para actualizar elementos del sidebar
function updateSidebarElements(total, lowStock, outOfStock) {
    const totalElement = document.getElementById('sidebar-total-products');
    const lowStockElement = document.getElementById('sidebar-low-stock');
    const outOfStockElement = document.getElementById('sidebar-out-of-stock');
    
    if (totalElement) totalElement.textContent = total;
    if (lowStockElement) lowStockElement.textContent = lowStock;
    if (outOfStockElement) outOfStockElement.textContent = outOfStock;
    
    const mobileTotalElement = document.getElementById('mobile-total-products');
    const mobileLowStockElement = document.getElementById('mobile-low-stock');
    const mobileOutOfStockElement = document.getElementById('mobile-out-of-stock');
    
    if (mobileTotalElement) mobileTotalElement.textContent = total;
    if (mobileLowStockElement) mobileLowStockElement.textContent = lowStock;
    if (mobileOutOfStockElement) mobileOutOfStockElement.textContent = outOfStock;
}

// 28. Actualizar alertas de stock - VERSIÓN COMPATIBLE CON AMBAS VARIABLES
function updateStockAlerts() {
    const container = document.getElementById('stock-alerts-container');
    if (!container) {
        console.log('❌ Contenedor de alertas de stock no encontrado');
        return;
    }
    
    // COMPATIBILIDAD: Puede usar currentProducts o products
    const productsToUse = currentProducts && currentProducts.length > 0 ? currentProducts : products;
    
    if (!productsToUse || !Array.isArray(productsToUse)) {
        console.warn('⚠️ No hay productos disponibles para alertas de stock');
        productsToUse = [];
    }
    
    console.log('📊 Calculando alertas de stock con:', productsToUse.length, 'productos');
    
    const lowStockProducts = productsToUse.filter(p => {
        const stock = p.stock || 0;
        const minStock = p.min_stock || 0;
        return stock > 0 && stock <= minStock;
    });
    
    const outOfStockProducts = productsToUse.filter(p => (p.stock || 0) === 0);
    
    console.log(`🚨 Alertas encontradas: ${lowStockProducts.length} stock bajo, ${outOfStockProducts.length} sin stock`);
    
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
            <div class="reminder-date warning">Advertencia</div>
            <div class="reminder-text">${product.name} - Stock: ${product.stock || 0} unidades</div>
        `;
        container.appendChild(item);
    });
    
    console.log('✅ Alertas de stock actualizadas correctamente');
}

// Función para forzar actualización del sidebar
function forceUpdateSidebar() {
    console.log('🔄 Forzando actualización del sidebar...');
    syncProducts(); // Asegurar sincronización
    updateSidebarStats();
    updateStockAlerts();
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
    const price = parseFloat(document.getElementById('product-price').value) || 0;
    const stock = parseInt(document.getElementById('product-stock').value) || 0;
    const total = price * stock;
    document.getElementById('product-total').value = total.toFixed(2);
}

// 31. Manejar envío del formulario de producto - ACTUALIZADA CON STOCK MÍNIMO
async function handleProductSubmit(e) {
    e.preventDefault();
    
    const categorySelect = document.getElementById('product-category');
    const categoryId = categorySelect.value;
    
    let categoryName = '';
    if (categoryId) {
        const selectedCategory = currentCategories.find(cat => cat.id == categoryId);
        if (selectedCategory) {
            categoryName = selectedCategory.name;
            console.log('✅ Categoría seleccionada:', categoryName);
        }
    }
    
    const productData = {
        name: document.getElementById('product-name').value.trim(),
        price: parseFloat(document.getElementById('product-price').value),
        stock: parseInt(document.getElementById('product-stock').value),
        min_stock: parseInt(document.getElementById('product-min-stock').value) || 0,
        image_url: document.getElementById('product-image').value.trim(),
        category: categoryName,
        description: document.getElementById('product-description').value.trim()
    };
    
    console.log('📦 Datos del producto a enviar:', productData);
    
    if (!productData.name || !productData.price || productData.stock === undefined) {
        showNotification('Complete los campos requeridos', 'error');
        return;
    }
    
    if (productData.price <= 0) {
        showNotification('El precio debe ser mayor a 0', 'error');
        return;
    }
    
    if (productData.stock < 0) {
        showNotification('El stock no puede ser negativo', 'error');
        return;
    }
    
    if (productData.min_stock < 0) {
        showNotification('El stock mínimo no puede ser negativo', 'error');
        return;
    }
    
    try {
        let response;
        
        if (editingProductId) {
            console.log('✏️ Actualizando producto existente ID:', editingProductId);
            
            response = await fetch(`/api/products/${editingProductId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(productData)
            });
            
            const result = await response.json();
            console.log('📨 Respuesta de actualización:', result);
            
            if (result.success) {
                await loadProducts();
                resetForm();
                showNotification('Producto actualizado exitosamente', 'success');
                editingProductId = null;
            } else {
                throw new Error(result.message || 'Error desconocido');
            }
            
        } else {
            console.log('🆕 Creando nuevo producto:', productData);
            
            response = await fetch('/api/products', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(productData)
            });
            
            const result = await response.json();
            console.log('📨 Respuesta del servidor:', result);
            
            if (result.success) {
                await loadProducts();
                resetForm();
                showNotification('Producto agregado exitosamente', 'success');
            } else {
                throw new Error(result.message || 'Error desconocido');
            }
        }
        
    } catch (error) {
        console.error('Error al procesar producto:', error);
        showNotification('Error al procesar producto: ' + error.message, 'error');
    }
}

// 32. Resetear formulario - ACTUALIZADA CON STOCK MÍNIMO
function resetForm() {
    const form = document.getElementById('product-form');
    if (form) {
        form.reset();
        document.getElementById('product-total').value = '';
        document.getElementById('product-min-stock').value = '0';
        
        const submitButton = document.querySelector('#product-form button[type="submit"]');
        if (submitButton) {
            submitButton.innerHTML = '<i class="fas fa-plus"></i> Agregar Producto';
            submitButton.classList.remove('btn-primary');
            submitButton.classList.add('btn-success');
        }
        
        const cancelButton = document.getElementById('cancel-edit-btn');
        if (cancelButton) {
            cancelButton.style.display = 'none';
        }
        
        editingProductId = null;
    }
}

// 33. Funciones de edición y eliminación

// Función de edición mejorada - ACTUALIZADA CON STOCK MÍNIMO
function editProduct(productId) {
    console.log('✏️ Editando producto:', productId);
    
    const product = currentProducts.find(p => p.id === productId);
    
    if (!product) {
        showNotification('Producto no encontrado', 'error');
        return;
    }
    
    console.log('📋 Datos del producto a editar:', product);
    
    document.getElementById('product-name').value = product.name || '';
    document.getElementById('product-price').value = product.price || '';
    document.getElementById('product-stock').value = product.stock || '';
    document.getElementById('product-min-stock').value = product.min_stock || '0';
    document.getElementById('product-image').value = product.image_url || '';
    document.getElementById('product-description').value = product.description || '';
    
    const categorySelect = document.getElementById('product-category');
    if (product.category) {
        const categoryOption = Array.from(categorySelect.options).find(
            option => option.text === product.category
        );
        if (categoryOption) {
            categorySelect.value = categoryOption.value;
            console.log('✅ Categoría seleccionada para edición:', product.category);
        } else {
            console.log('⚠️ Categoría no encontrada en el select:', product.category);
            categorySelect.value = '';
        }
    } else {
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
    
    showNotification(`Editando producto: ${product.name} - Desplázate al formulario`, 'info');
    
    document.getElementById('product-form').scrollIntoView({ behavior: 'smooth' });
}

// Función para cancelar edición
function cancelEdit() {
    resetForm();
    
    const submitButton = document.querySelector('#product-form button[type="submit"]');
    submitButton.innerHTML = '<i class="fas fa-plus"></i> Agregar Producto';
    submitButton.classList.remove('btn-primary');
    submitButton.classList.add('btn-success');
    
    const cancelButton = document.getElementById('cancel-edit-btn');
    if (cancelButton) {
        cancelButton.style.display = 'none';
    }
    
    editingProductId = null;
    showNotification('Edición cancelada', 'info');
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

// Funciones de diagnóstico y utilidades

// Función para verificar y corregir automáticamente el inventario

// Inicialización mejorada para el módulo de inventario
function initializeInventoryModule() {
    console.log('🚀 Inicializando módulo de inventario...');
    
    if (currentTab === 'inventario') {
        console.log('📊 Pestaña de inventario activa, cargando datos...');
        setTimeout(() => {
            loadInventoryData();
            loadAdjustmentProducts();
            initializeInventoryTable();
        }, 500);
    }
    
    setInterval(() => {
        if (currentTab === 'inventario') {
            const tbody = document.getElementById('inventory-history-body');
            if (tbody && tbody.children.length === 0) {
                console.log('🔍 Inventario vacío detectado, verificando datos...');
                loadInventoryHistory();
            }
        }
    }, 5000);
}

// Función para verificar y corregir estilos de la tabla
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

// Función de diagnóstico del buscador
function debugSearch() {
    console.log('🔍 Diagnóstico del buscador global...');
    
    const searchInput = document.getElementById('global-search');
    if (!searchInput) {
        console.log('❌ Input de búsqueda no encontrado');
        return;
    }
    
    console.log('📝 Input de búsqueda encontrado:', true);
    console.log('🔍 Valor actual:', searchInput.value);
    console.log('🏷️ Placeholder:', searchInput.placeholder);
    console.log('📏 Estilos:', {
        display: searchInput.style.display,
        visibility: searchInput.style.visibility,
        opacity: searchInput.style.opacity
    });
    
    try {
        if (typeof getEventListeners === 'function') {
            const listeners = getEventListeners(searchInput);
            console.log('Event listeners:', listeners);
        } else {
            console.log('ℹ️ getEventListeners no disponible (solo en Chrome DevTools)');
        }
    } catch (e) {
        console.log('ℹ️ No se pudieron verificar los event listeners:', e.message);
    }
    
    console.log('📊 Datos disponibles para búsqueda:');
    console.log('- Productos:', currentProducts ? currentProducts.length : 0);
    console.log('- Categorías:', currentCategories ? currentCategories.length : 0);
    console.log('- Pestaña actual:', currentTab);
    
    console.log('- handleGlobalSearch definida:', typeof handleGlobalSearch === 'function');
}

// Funcionalidad del sidebar móvil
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

// Verificar visibilidad de la tabla de historial
function checkInventoryVisibility() {
    console.log('🔍 Verificando visibilidad del historial...');
    
    const historySection = document.querySelector('#tab-inventario');
    const historyTable = document.querySelector('#inventory-history-body');
    const tableContainer = document.querySelector('.table-scroll');
    
    console.log('📋 Sección de inventario:', historySection ? '✅ Visible' : '❌ No encontrada');
    console.log('📊 Tabla de historial:', historyTable ? '✅ Encontrada' : '❌ No encontrada');
    console.log('📦 Contenedor de tabla:', tableContainer ? '✅ Encontrado' : '❌ No encontrado');
    
    if (historyTable) {
        console.log('👀 Estilos de la tabla:');
        console.log('- display:', window.getComputedStyle(historyTable).display);
        console.log('- visibility:', window.getComputedStyle(historyTable).visibility);
        console.log('- opacity:', window.getComputedStyle(historyTable).opacity);
        console.log('- height:', window.getComputedStyle(historyTable).height);
    }
    
    if (tableContainer) {
        console.log('📏 Dimensiones del contenedor:');
        console.log('- height:', tableContainer.offsetHeight, 'px');
        console.log('- overflow:', window.getComputedStyle(tableContainer).overflow);
        console.log('- max-height:', window.getComputedStyle(tableContainer).maxHeight);
    }
    
    const rows = historyTable ? historyTable.querySelectorAll('tr') : [];
    console.log(`📊 Filas en la tabla: ${rows.length}`);
    
    rows.forEach((row, index) => {
        console.log(`🔍 Fila ${index + 1}:`, {
            visible: row.offsetParent !== null,
            display: window.getComputedStyle(row).display,
            content: row.textContent
        });
    });
}

async function initializeInventoryTable() {
    try {
        console.log('🔧 Inicializando tabla de ajustes de inventario...');
        const response = await fetch('/api/products/inventory/create-table', {
            method: 'POST'
        });
        const result = await response.json();
        
        if (result.success) {
            console.log('✅ ' + result.message);
        } else {
            console.warn('⚠️ ' + result.message);
        }
    } catch (error) {
        console.error('❌ Error inicializando tabla de inventario:', error);
    }
}

// Función de diagnóstico rápida
function quickDebug() {
    console.log('🔧 Diagnóstico rápido:');
    console.log('- Current products:', currentProducts ? currentProducts.length : 0);
    console.log('- Products:', products ? products.length : 0);
    console.log('- Current categories:', currentCategories ? currentCategories.length : 0);
    console.log('- Current tab:', currentTab);
    console.log('- Editing product ID:', editingProductId);
    
    const elements = [
        'products-body', 'categories-body', 'inventory-history-body',
        'product-form', 'global-search'
    ];
    
    elements.forEach(id => {
        const element = document.getElementById(id);
        console.log(`- ${id}:`, element ? '✅ Encontrado' : '❌ No encontrado');
    });
}

// Funciones auxiliares para diagnóstico
function forceRenderInventoryHistory() {
    console.log('🔄 Forzando renderizado del historial...');
    loadInventoryHistory();
}

function debugInventory() {
    console.log('🔍 Diagnóstico de inventario:');
    console.log('- Current tab:', currentTab);
    console.log('- Cached history:', cachedInventoryHistory ? cachedInventoryHistory.length : 0);
    
    const tbody = document.getElementById('inventory-history-body');
    console.log('- History table body:', tbody ? `Encontrado (${tbody.children.length} filas)` : 'No encontrado');
    
    loadInventoryHistory();
}

// Limpiar caché del historial
function clearInventoryHistoryCache() {
    cachedInventoryHistory = null;
    console.log('🗑️ Caché del historial de inventario limpiada');
}

// Inicialización mejorada
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 DOM cargado, inicializando módulo de productos...');
    
    setTimeout(() => {
        initializeProductsModule();
        initializeInventoryModule();
        
        setTimeout(() => {
            console.log('✅ Módulo de productos inicializado completamente');
            console.log('📊 Productos cargados:', currentProducts ? currentProducts.length : 0);
            console.log('📂 Categorías cargadas:', currentCategories ? currentCategories.length : 0);
        }, 1000);
    }, 100);
});

// Manejar errores no capturados
window.addEventListener('error', function(e) {
    console.error('❌ Error no capturado:', e.error);
    console.error('📝 En:', e.filename, 'línea:', e.lineno);
});

// Hacer funciones disponibles globalmente para los onclick
window.showTab = showTab;
window.importCSV = importCSV;
window.generateCSVTemplate = generateCSVTemplate;
window.generateReport = generateReport; 
window.exportProducts = exportProductsWithFallback;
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

// Funciones del modal de reportes
window.closeReportModal = closeReportModal; 
window.selectReportType = selectReportType; 

// Funciones de diagnóstico globales
window.quickDebug = quickDebug;
window.loadCategories = loadCategories;
window.renderCategoriesTable = renderCategoriesTable;
window.debugSearch = debugSearch;
window.checkInventoryVisibility = checkInventoryVisibility;
window.fixInventoryTableStyles = fixInventoryTableStyles;
window.forceRenderInventoryHistory = forceRenderInventoryHistory;
window.debugInventory = debugInventory;
window.clearInventoryHistoryCache = clearInventoryHistoryCache;
window.forceUpdateSidebar = forceUpdateSidebar;
window.syncProducts = syncProducts; // Exponer función de sincronización
