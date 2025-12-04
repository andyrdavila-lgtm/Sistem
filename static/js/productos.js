// static/js/productos.js - VERSIÓN COMPLETAMENTE CORREGIDA Y MEJORADA

// Variables globales
let currentProducts = [];
let currentCategories = [];
let currentUser = null;
let currentClient = null;
let cachedInventoryHistory = null;
let currentTab = 'productos';
let editingProductId = null; // Variable para controlar edición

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

// 2. Configurar event listeners - CORREGIDA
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

     setupMateriaPrimaToggle();
    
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

// 3. Manejar pestañas - CORREGIDA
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
            // FORZAR carga completa de inventario con delay para asegurar DOM
            setTimeout(() => {
                console.log('🔄 Ejecutando carga de inventario...');
                loadInventoryData();
                loadAdjustmentProducts();
                
                // FORZAR carga del historial después de un breve delay adicional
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

// 5. Cargar productos desde la API
async function loadProducts() {
    try {
        console.log('Cargando productos desde API...');
        const response = await fetch('/api/products');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            currentProducts = result.products;
            renderProductsTable(currentProducts);
            updateInventoryStats();
            updateSidebarStats();
            loadAdjustmentProducts();
            
            console.log('Productos cargados:', currentProducts.length);
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('Error al cargar productos:', error);
        showNotification('Error al cargar productos: ' + error.message, 'error');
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
    const fallbackImage = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjUwIiBoZWlnaHQ9IjUwIiBmaWxsPSIjRjVGNUY1Ii8+CjxwYXRoIGQ9Ik0zMCAyMEMzMCAyMi4yMDkxIDI4LjIwOTEgMjQgMjYgMjRDMjMuNzkwOSAyNCAyMiAyMi4yMDkxIDIyIDIwQzIyIDE3Ljc5MDkgMjMuNzkwOSAxNiAyNiAxNkMyOC4yMDkxIDE2IDMwIDE3Ljc5MDkgMzAgMjBaIiBmaWxsPSIjQ0VDRUNFIi8+CjxwYXRoIGQ9Ik0zNiAzNkMzNiAzNy42NTY5IDM0LjY1NjkgMzkgMzMgMzlIMTdDMTUuMzQzMSAzOSAxNCAzNy42NTY5IDE0IDM2VjIyQzE0IDIwLjM0MzEgMTUuMzQzMSAxOSAxNyAxOUgzM0MzNC42NTY5IDE5IDM2IDIwLjM0MzEgMzYgMjJWMzZaIiBmaWxsPSIjQ0VDRUNFIi8+Cjwvc3ZnPgo=';
    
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

// 15. Cargar datos de inventario - MEJORADA
function loadInventoryData() {
    console.log('📊 Iniciando carga completa de datos de inventario...');
    
    // Actualizar estadísticas inmediatamente
    updateInventoryStats();
    
    // Cargar historial
    loadInventoryHistory().then(() => {
        console.log('✅ Carga de inventario completada');
    }).catch(error => {
        console.error('❌ Error en carga de inventario:', error);
    });
}

// 16. Actualizar estadísticas de inventario - CORREGIDA Y MEJORADA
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

// 19. Cargar historial de ajustes - VERSIÓN MEJORADA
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
                
                // Asegurar que estamos pasando el array correctamente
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

// 20. Renderizar historial de inventario - VERSIÓN DEFINITIVA (PROBADA)
function renderInventoryHistory(history) {
    console.log('🎨 EJECUTANDO renderInventoryHistory con datos:', history);
    
    const tbody = document.getElementById('inventory-history-body');
    if (!tbody) {
        console.error('❌ TBody no encontrado en renderInventoryHistory');
        return;
    }
    
    console.log('✅ TBody encontrado, limpiando contenido...');
    
    // LIMPIAR COMPLETAMENTE el tbody
    tbody.innerHTML = '';
    
    // Verificar si hay datos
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
    
    // Renderizar cada registro (USANDO EL MÉTODO QUE SABEMOS FUNCIONA)
    history.forEach((record, index) => {
        console.log(`➕ Procesando registro ${index + 1}:`, record);
        
        const row = document.createElement('tr');
        
        // Formatear fecha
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
        
        // Determinar clase y texto para el tipo de ajuste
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
    
    // Aplicar estilos de visualización
    fixInventoryTableStyles();
}

// 21. Clase para tipo de ajuste - MEJORADA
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

// 22. Texto para tipo de ajuste - MEJORADA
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

// 23. Manejar búsqueda global - VERSIÓN MEJORADA Y CORREGIDA
function handleGlobalSearch(e) {
    const searchTerm = e.target.value.toLowerCase().trim();
    console.log('🔍 Búsqueda global:', `"${searchTerm}"`, 'en pestaña:', currentTab);
    
    if (!searchTerm) {
        // Si la búsqueda está vacía, restaurar datos completos
        console.log('🔄 Restaurando datos completos...');
        switch(currentTab) {
            case 'productos':
                renderProductsTable(currentProducts);
                break;
            case 'categorias':
                renderCategoriesTable(currentCategories);
                break;
            case 'inventario':
                // Para inventario, recargar el historial completo
                loadInventoryHistory();
                break;
        }
        return;
    }
    
    // Realizar búsqueda según la pestaña activa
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
            // Para inventario, necesitamos buscar en el historial cargado
            // Esto requiere una implementación diferente ya que el historial se carga por separado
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
        
        // Si no tenemos datos en caché, cargarlos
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
        
        // Filtrar los datos en caché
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

// =============================================================================
// FUNCIONES DE EXPORTACIÓN MEJORADAS - FORMATO XLSX
// =============================================================================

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
        script.integrity = 'sha512-1ulF+Q9eH8WJ2Xg0WnXkS/3uDHRQvFzR1x6S7L7Hl5t3G1qF5L5L5l5l5Q5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5';
        script.crossOrigin = 'anonymous';
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

// Función principal para exportar productos en formato XLSX
async function exportProducts() {
    try {
        console.log('📊 Generando reporte administrativo de productos en XLSX...');
        showNotification('Generando reporte de productos...', 'success');

        // Verificar y cargar SheetJS si es necesario
        if (!checkSheetJSAvailability()) {
            await loadSheetJSLibrary();
            // Esperar a que se cargue la biblioteca
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        if (typeof XLSX === 'undefined') {
            throw new Error('No se pudo cargar la biblioteca SheetJS');
        }

        // Obtener estadísticas actualizadas
        await updateSidebarStats();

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
        ws_data.push([]); // Línea vacía

        // Resumen ejecutivo
        ws_data.push(['RESUMEN EJECUTIVO']);
        ws_data.push(['Total de Productos:', currentProducts.length]);
        ws_data.push(['Valor Total del Inventario:', `$${totalValue.toFixed(2)}`]);
        ws_data.push(['Productos Activos:', currentProducts.filter(p => p.is_active).length]);
        ws_data.push(['Productos Inactivos:', currentProducts.filter(p => !p.is_active).length]);
        ws_data.push([]); // Línea vacía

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

        ws_data.push([]); // Línea vacía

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

        ws_data.push([]); // Línea vacía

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
            { wch: 10 }, // ID
            { wch: 20 }, // Nombre
            { wch: 30 }, // Descripción
            { wch: 15 }, // Categoría
            { wch: 10 }, // Precio
            { wch: 10 }, // Stock
            { wch: 12 }, // Stock Mínimo
            { wch: 12 }, // Valor Total
            { wch: 10 }, // Estado
            { wch: 15 }, // Fecha Creación
            { wch: 15 }, // Conteo Físico
            { wch: 15 }, // Fecha de conteo
            { wch: 15 }  // Responsable
        ];
        ws['!cols'] = colWidths;

        // Agregar la hoja al libro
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
                `=E${template_data.length + 1}-D${template_data.length + 1}`, // Fórmula para diferencia
                ''  // Observaciones (vacío)
            ]);
        });

        const ws_template = XLSX.utils.aoa_to_sheet(template_data);
        const template_colWidths = [
            { wch: 8 },  // ID
            { wch: 25 }, // Producto
            { wch: 15 }, // Categoría
            { wch: 12 }, // Stock Sistema
            { wch: 12 }, // Conteo Físico
            { wch: 12 }, // Diferencia
            { wch: 25 }  // Observaciones
        ];
        ws_template['!cols'] = template_colWidths;
        XLSX.utils.book_append_sheet(wb, ws_template, 'Control Físico');

        // ===== HOJA 3: RESUMEN EJECUTIVO =====
        const summary_data = [
            ['RESUMEN EJECUTIVO - INVENTARIO'],
            ['Fecha:', fecha],
            ['Hora:', hora],
            [],
            ['ESTADÍSTICAS GENERALES'],
            ['Total de Productos', currentProducts.length],
            ['Valor Total del Inventario', `$${totalValue.toFixed(2)}`],
            ['Productos Activos', currentProducts.filter(p => p.is_active).length],
            ['Productos Inactivos', currentProducts.filter(p => !p.is_active).length],
            ['Valor Promedio por Producto', `$${(totalValue / currentProducts.length).toFixed(2)}`],
            [],
            ['ALERTAS Y ESTADO'],
            ['Productos con Stock Bajo', getLowStockCount()],
            ['Productos Sin Stock', getOutOfStockCount()],
            ['Productos con Exceso de Stock', currentProducts.filter(p => p.stock > (p.min_stock || 0) * 3).length],
            [],
            ['DISTRIBUCIÓN POR CATEGORÍA'],
            ['Categoría', 'Cantidad', 'Valor Total', '%']
        ];

        analysisByCategory.forEach(cat => {
            summary_data.push([
                cat.category,
                cat.count,
                `$${cat.totalValue.toFixed(2)}`,
                `${cat.percentage.toFixed(1)}%`
            ]);
        });

        const ws_summary = XLSX.utils.aoa_to_sheet(summary_data);
        const summary_colWidths = [
            { wch: 20 }, // Categoría
            { wch: 12 }, // Cantidad
            { wch: 15 }, // Valor Total
            { wch: 10 }  // %
        ];
        ws_summary['!cols'] = summary_colWidths;
        XLSX.utils.book_append_sheet(wb, ws_summary, 'Resumen');

        // Generar el archivo y descargarlo
        XLSX.writeFile(wb, `reporte_productos_${fecha.replace(/\//g, '-')}.xlsx`);

        showNotification('Reporte de productos generado exitosamente en formato Excel', 'success');
    } catch (error) {
        console.error('Error exportando productos:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
        
        // Fallback a CSV si XLSX falla
        console.log('🔄 Intentando fallback a formato CSV...');
        await exportProductsCSV();
    }
}

// Función de fallback para exportar en CSV (mantener compatibilidad)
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
        
        // Detalle de productos con nuevas columnas
        csvContent += `"DETALLE DE PRODUCTOS"\n`;
        csvContent += `"ID","Nombre","Descripción","Categoría","Precio","Stock","Stock Mínimo","Valor Total","Estado","Fecha Creación","Conteo Fisico","Fecha de conteo","Responsable"\n`;
        
        currentProducts.forEach(product => {
            const valorTotal = (product.price || 0) * (product.stock || 0);
            const estado = product.is_active ? 'ACTIVO' : 'INACTIVO';
            const fechaCreacion = product.created_at ? 
                new Date(product.created_at).toLocaleDateString('es-ES') : 'N/A';
            
            csvContent += `"${product.id}","${escapeCSV(product.name)}","${escapeCSV(product.description || '')}","${escapeCSV(product.category_name || product.category || 'General')}","${product.price || 0}","${product.stock || 0}","${product.min_stock || 0}","${valorTotal.toFixed(2)}","${estado}","${fechaCreacion}","","",""\n`;
        });
        
        // Análisis por categoría
        csvContent += `"\n"`;
        csvContent += `"ANÁLISIS POR CATEGORÍA"\n`;
        csvContent += `"Categoría","Cantidad Productos","Valor Total","% del Total"\n`;
        
        const analysisByCategory = analyzeByCategory();
        analysisByCategory.forEach(cat => {
            csvContent += `"${escapeCSV(cat.category)}","${cat.count}","${cat.totalValue.toFixed(2)}","${cat.percentage.toFixed(1)}%"\n`;
        });
        
        // Alertas de stock
        csvContent += `"\n"`;
        csvContent += `"ALERTAS DE STOCK"\n`;
        csvContent += `"Tipo Alerta","Cantidad","Productos Afectados"\n`;
        
        const alerts = getStockAlerts();
        alerts.forEach(alert => {
            csvContent += `"${alert.type}","${alert.count}","${alert.products}"\n`;
        });
        
        downloadCSV(csvContent, `reporte_productos_${fecha.replace(/\//g, '-')}.csv`);
        
        showNotification('Reporte de productos generado exitosamente en formato CSV', 'success');
    } catch (error) {
        console.error('Error exportando productos:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

// Función auxiliar para escape de CSV
function escapeCSV(text) {
    if (!text) return '';
    // Escapar comillas y caracteres especiales para CSV
    const stringText = text.toString();
    // Si contiene comas, comillas o saltos de línea, envolver en comillas
    if (stringText.includes(',') || stringText.includes('"') || stringText.includes('\n')) {
        return '"' + stringText.replace(/"/g, '""') + '"';
    }
    return stringText;
}

// Función para descargar CSV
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

// 25. Función para importar CSV - VERSIÓN CORREGIDA
async function importCSV() {
    try {
        console.log('📤 Iniciando importación de CSV...');
        
        // Crear input file dinámicamente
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
                
                // Mostrar resumen antes de importar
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
                // Limpiar el input
                document.body.removeChild(fileInput);
            }
        });
        
        // Agregar al DOM y hacer click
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

// Función para parsear CSV - VERSIÓN ROBUSTA
function parseCSV(csvText) {
    console.log('🔍 Parseando CSV...');
    
    const lines = csvText.split('\n').filter(line => line.trim() !== '');
    
    if (lines.length <= 1) {
        console.log('CSV vacío o solo encabezados');
        return [];
    }
    
    // Detectar encabezados (primera línea)
    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    console.log('📋 Encabezados detectados:', headers);
    
    const products = [];
    
    // Procesar cada línea (empezando desde la 1)
    for (let i = 1; i < lines.length; i++) {
        try {
            const line = lines[i].trim();
            if (!line) continue;
            
            // Manejar comas dentro de campos entre comillas
            const regex = /(?:,|\n|^)("(?:(?:"")*[^"]*)*"|[^",\n]*|(?:\n|$))/g;
            let matches = [];
            let match;
            
            while ((match = regex.exec(line)) !== null) {
                matches.push(match[1] || '');
            }
            
            // Si no funciona el regex, usar split simple
            if (matches.length === 0) {
                matches = line.split(',');
            }
            
            const values = matches.map(value => {
                let cleaned = value.trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"');
                return cleaned;
            });
            
            // Mapear valores a campos de producto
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
            
            // Validaciones básicas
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
        
        // Importar productos uno por uno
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
                
                // Pequeña pausa para no saturar el servidor
                await new Promise(resolve => setTimeout(resolve, 100));
                
            } catch (error) {
                errorCount++;
                errors.push(`${product.name}: ${error.message}`);
                console.error(`❌ Error importando ${product.name}:`, error);
            }
        }
        
        // Mostrar resultados
        let message = `Importación completada: ${successCount} exitosos, ${errorCount} errores`;
        
        if (errorCount > 0) {
            message += `\n\nErrores:\n${errors.slice(0, 5).join('\n')}`;
            if (errors.length > 5) {
                message += `\n... y ${errors.length - 5} más`;
            }
        }
        
        showNotification(message, errorCount > 0 ? 'warning' : 'success');
        
        // Recargar productos si hubo éxitos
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
    
    // Agregar instrucciones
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

// ... (el resto del código permanece igual, manteniendo las otras funciones de exportación)

// 27. Actualizar estadísticas del sidebar
async function updateSidebarStats() {
    try {
        const response = await fetch('/api/products/stats');
        const result = await response.json();
        
        if (result.success) {
            const stats = result.stats;
            
            const totalElement = document.getElementById('sidebar-total-products');
            const lowStockElement = document.getElementById('sidebar-low-stock');
            const outOfStockElement = document.getElementById('sidebar-out-of-stock');
            
            if (totalElement) totalElement.textContent = stats.total_products;
            if (lowStockElement) lowStockElement.textContent = stats.low_stock_count;
            if (outOfStockElement) outOfStockElement.textContent = stats.out_of_stock_count;
            
            updateStockAlerts();
        }
    } catch (error) {
        console.error('Error al actualizar estadísticas:', error);
    }
}

// 28. Actualizar alertas de stock
function updateStockAlerts() {
    const container = document.getElementById('stock-alerts-container');
    if (!container) return;
    
    const lowStockProducts = currentProducts.filter(p => p.stock > 0 && p.stock <= p.min_stock);
    const outOfStockProducts = currentProducts.filter(p => p.stock === 0);
    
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
            <div class="reminder-text">${product.name} - Stock: ${product.stock} unidades</div>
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
    const price = parseFloat(document.getElementById('product-price').value) || 0;
    const stock = parseInt(document.getElementById('product-stock').value) || 0;
    const total = price * stock;
    document.getElementById('product-total').value = total.toFixed(2);
}

// 31. Manejar envío del formulario de producto - CORREGIDA PARA EDITAR
async function handleProductSubmit(e) {
    e.preventDefault();
    
    const categorySelect = document.getElementById('product-category');
    const categoryId = categorySelect.value;
    
    // OBTENER EL NOMBRE DE LA CATEGORÍA SELECCIONADA
    let categoryName = '';
    if (categoryId) {
        const selectedCategory = currentCategories.find(cat => cat.id == categoryId);
        if (selectedCategory) {
            categoryName = selectedCategory.name;
            console.log('✅ Categoría seleccionada:', categoryName);
        }
    }
    
    // DETERMINAR SI ES MATERIA PRIMA
    const isMateriaPrima = categoryName.toLowerCase().includes('materia') || 
                          categoryName.toLowerCase().includes('materia prima') ||
                          categoryName.toLowerCase().includes('materia-prima') ||
                          categoryName.toLowerCase().includes('materiaprima') ||
                          categoryName.toLowerCase().includes('insumo') ||
                          categoryName.toLowerCase().includes('raw material');
    
    const productData = {
        nombre: document.getElementById('product-name').value.trim(),
        precio: parseFloat(document.getElementById('product-price').value),
        stock: parseFloat(document.getElementById('product-stock').value), // Usar parseFloat para decimales
        min_stock: parseInt(document.getElementById('product-min-stock').value) || 0,
        unidad: document.getElementById('product-unit').value,
        categoria: categoryName,
        descripcion: document.getElementById('product-description').value.trim(),
        imagen_url: document.getElementById('product-image-url').value.trim(),
        es_materia_prima: isMateriaPrima
    };
    
    // Si es materia prima, agregar campos adicionales
    if (isMateriaPrima) {
        productData.proveedor = document.getElementById('product-proveedor').value.trim();
        productData.ubicacion = document.getElementById('product-ubicacion').value.trim();
        productData.estado_pago = document.getElementById('product-estado-pago').value;
        productData.notas = document.getElementById('product-notas').value.trim();
    }
    
    console.log('📦 Datos del producto a enviar:', productData);
    
    // Validaciones
    if (!productData.nombre || !productData.precio || productData.stock === undefined) {
        showNotification('Complete los campos requeridos', 'error');
        return;
    }
    
    if (!productData.unidad) {
        showNotification('Seleccione una unidad de medida', 'error');
        return;
    }
    
    if (productData.precio <= 0) {
        showNotification('El precio debe ser mayor a 0', 'error');
        return;
    }
    
    if (productData.stock < 0) {
        showNotification('El stock no puede ser negativo', 'error');
        return;
    }
    
    try {
        let endpoint, method;
        
        if (editingProductId) {
            // MODO EDICIÓN
            endpoint = `/api/productos/${editingProductId}`;
            method = 'PUT';
            console.log('✏️ Actualizando producto existente ID:', editingProductId);
        } else {
            // MODO CREACIÓN
            endpoint = '/api/productos';
            method = 'POST';
            console.log('🆕 Creando nuevo producto:', productData);
        }
        
        // Enviar datos al backend - SIEMPRE a la tabla productos
        const response = await fetch(endpoint, {
            method: method,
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
            const message = editingProductId ? 
                'Producto actualizado exitosamente' : 
                'Producto agregado exitosamente';
            showNotification(message, 'success');
            editingProductId = null;
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
        
    } catch (error) {
        console.error('Error al procesar producto:', error);
        showNotification('Error al procesar producto: ' + error.message, 'error');
    }
}

// Agrega esto en la inicialización (setupEventListeners o DOMContentLoaded)
function setupMateriaPrimaToggle() {
    const categorySelect = document.getElementById('product-category');
    const materiaPrimaFields = document.getElementById('materia-prima-fields');
    
    if (categorySelect && materiaPrimaFields) {
        categorySelect.addEventListener('change', function() {
            const selectedOption = this.options[this.selectedIndex];
            const categoryName = selectedOption.text.toLowerCase();
            
            const isMateriaPrima = categoryName.includes('materia') || 
                                  categoryName.includes('materia prima') ||
                                  categoryName.includes('materia-prima') ||
                                  categoryName.includes('materiaprima') ||
                                  categoryName.includes('insumo') ||
                                  categoryName.includes('raw material');
            
            if (isMateriaPrima) {
                materiaPrimaFields.style.display = 'block';
                // Hacer campos requeridos
                document.getElementById('product-proveedor').required = true;
                document.getElementById('product-ubicacion').required = true;
            } else {
                materiaPrimaFields.style.display = 'none';
                // Quitar requerido
                document.getElementById('product-proveedor').required = false;
                document.getElementById('product-ubicacion').required = false;
            }
        });
    }
}

// 32. Resetear formulario - CORREGIDA
function resetForm() {
    const form = document.getElementById('product-form');
    if (form) {
        form.reset();
        document.getElementById('product-total').value = '';
        
        // Ocultar campos de materia prima
        const materiaPrimaFields = document.getElementById('materia-prima-fields');
        if (materiaPrimaFields) {
            materiaPrimaFields.style.display = 'none';
        }
        
        // Restaurar botón a estado normal
        const submitButton = document.querySelector('#product-form button[type="submit"]');
        if (submitButton) {
            submitButton.innerHTML = '<i class="fas fa-plus"></i> Agregar Producto';
            submitButton.classList.remove('btn-primary');
            submitButton.classList.add('btn-success');
        }
        
        // Ocultar botón de cancelar
        const cancelButton = document.getElementById('cancel-edit-btn');
        if (cancelButton) {
            cancelButton.style.display = 'none';
        }
        
        // Resetear ID de edición
        editingProductId = null;
    }
}
// 33. Funciones de edición y eliminación - CORREGIDAS
function editProduct(productId) {
    console.log('✏️ Editando producto:', productId);
    
    // Buscar el producto en los datos actuales
    const product = currentProducts.find(p => p.id === productId);
    
    if (!product) {
        showNotification('Producto no encontrado', 'error');
        return;
    }
    
    console.log('📋 Datos del producto a editar:', product);
    
    // Llenar el formulario con los datos del producto
    document.getElementById('product-name').value = product.nombre || product.name || '';
    document.getElementById('product-price').value = product.precio || product.price || '';
    document.getElementById('product-stock').value = product.stock || '';
    document.getElementById('product-min-stock').value = product.min_stock || '';
    document.getElementById('product-unit').value = product.unidad || product.unit || '';
    document.getElementById('product-image-url').value = product.imagen_url || product.image_url || '';
    document.getElementById('product-description').value = product.descripcion || product.description || '';
    
    // Campos específicos de materia prima
    if (product.es_materia_prima) {
        document.getElementById('product-proveedor').value = product.proveedor || '';
        document.getElementById('product-ubicacion').value = product.ubicacion || '';
        document.getElementById('product-estado-pago').value = product.estado_pago || '';
        document.getElementById('product-notas').value = product.notas || '';
        
        // Mostrar campos de materia prima
        const materiaPrimaFields = document.getElementById('materia-prima-fields');
        if (materiaPrimaFields) {
            materiaPrimaFields.style.display = 'block';
        }
    }
    
    // Seleccionar la categoría correcta
    const categorySelect = document.getElementById('product-category');
    const categoryName = product.categoria || product.category || '';
    
    if (categoryName) {
        const categoryOption = Array.from(categorySelect.options).find(
            option => option.text === categoryName
        );
        if (categoryOption) {
            categorySelect.value = categoryOption.value;
            console.log('✅ Categoría seleccionada para edición:', categoryName);
            
            // Activar el toggle de materia prima si es necesario
            const event = new Event('change');
            categorySelect.dispatchEvent(event);
        } else {
            console.log('⚠️ Categoría no encontrada en el select:', categoryName);
            categorySelect.value = '';
        }
    } else {
        categorySelect.value = '';
    }
    
    // Recalcular valor total
    calculateTotalValue();
    
    // Cambiar el texto del botón a "Actualizar Producto"
    const submitButton = document.querySelector('#product-form button[type="submit"]');
    if (submitButton) {
        submitButton.innerHTML = '<i class="fas fa-sync-alt"></i> Actualizar Producto';
        submitButton.classList.remove('btn-success');
        submitButton.classList.add('btn-primary');
    }
    
    // Mostrar botón de cancelar
    const cancelButton = document.getElementById('cancel-edit-btn');
    if (cancelButton) {
        cancelButton.style.display = 'inline-block';
    }
    
    // Guardar ID del producto en edición
    editingProductId = productId;
    
    showNotification(`Editando producto: ${product.nombre || product.name} - Desplázate al formulario`, 'info');
    
    // Desplazarse al formulario
    document.getElementById('product-form').scrollIntoView({ behavior: 'smooth' });
}
// Función para cancelar edición
function cancelEdit() {
    resetForm();
    
    // Restaurar botón a estado normal
    const submitButton = document.querySelector('#product-form button[type="submit"]');
    submitButton.innerHTML = '<i class="fas fa-plus"></i> Agregar Producto';
    submitButton.classList.remove('btn-primary');
    submitButton.classList.add('btn-success');
    
    // Ocultar botón de cancelar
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

// =============================================================================
// FUNCIONES AUXILIARES PARA REPORTES
// =============================================================================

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

function getLowStockCount() {
    return currentProducts.filter(p => 
        p.stock > 0 && p.stock <= (p.min_stock || 0)
    ).length;
}

function getOutOfStockCount() {
    return currentProducts.filter(p => p.stock === 0).length;
}

// =============================================================================
// FUNCIONES DE DIAGNÓSTICO Y UTILIDADES
// =============================================================================

// Inicialización mejorada para el módulo de inventario
function initializeInventoryModule() {
    console.log('🚀 Inicializando módulo de inventario...');
    
    // Si la pestaña activa es inventario, cargar datos inmediatamente
    if (currentTab === 'inventario') {
        console.log('📊 Pestaña de inventario activa, cargando datos...');
        setTimeout(() => {
            loadInventoryData();
            loadAdjustmentProducts();
            initializeInventoryTable();
        }, 500);
    }
    
    // Configurar verificación periódica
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

// Función de diagnóstico del buscador - CORREGIDA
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
    
    // Verificar event listeners
    console.log('🎯 Verificando event listeners...');
    try {
        // Esta función solo funciona en Chrome DevTools
        if (typeof getEventListeners === 'function') {
            const listeners = getEventListeners(searchInput);
            console.log('Event listeners:', listeners);
        } else {
            console.log('ℹ️ getEventListeners no disponible (solo en Chrome DevTools)');
        }
    } catch (e) {
        console.log('ℹ️ No se pudieron verificar los event listeners:', e.message);
    }
    
    // Verificar datos disponibles para búsqueda - CORREGIDO
    console.log('📊 Datos disponibles para búsqueda:');
    console.log('- Productos:', currentProducts ? currentProducts.length : 0);
    console.log('- Categorías:', currentCategories ? currentCategories.length : 0);
    console.log('- Pestaña actual:', currentTab);
    
    // Verificar si la función handleGlobalSearch está definida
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
    
    // Verificar si hay filas visibles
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
    console.log('- Current categories:', currentCategories ? currentCategories.length : 0);
    console.log('- Current tab:', currentTab);
    console.log('- Editing product ID:', editingProductId);
    
    // Verificar elementos del DOM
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
    
    // Pequeño delay para asegurar que todo esté listo
    setTimeout(() => {
        initializeProductsModule();
        initializeInventoryModule();
        
        // Verificación de que todo funcionó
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

// =============================================================================
// EXPORTACIÓN DE FUNCIONES GLOBALES
// =============================================================================

// Hacer funciones disponibles globalmente para los onclick
window.showTab = showTab;
window.importCSV = importCSV;
window.generateCSVTemplate = generateCSVTemplate;
window.generateReport = generateReport; 
window.exportProducts = exportProducts;
window.exportInventory = exportInventory;
window.addCategory = addCategory;
window.adjustInventory = adjustInventory;
window.editProduct = editProduct;
window.deleteProduct = deleteProduct;
window.editCategory = editCategory;
window.deleteCategory = deleteCategory;
window.cancelEdit = cancelEdit;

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


