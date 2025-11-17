// static/js/menu-digital.js - VERSIÓN CORREGIDA

window.currentProducts = [];
window.currentCategories = [];
window.currentMenuStats = {};
let eventListenersSetup = false;

// =============================================
// FUNCIONES DE INICIALIZACIÓN
// =============================================

function initializeDigitalMenuModule() {
    console.log('🎬 Inicializando vista de menú digital...');
    showMainContent();
    setupEventListeners();
    loadProductsData();
    loadCategoriesData();
}

function showMainContent() {
    const content = document.querySelector('.dashboard-content');
    if (!content) return;
    
    content.innerHTML = `
        <!-- Estadísticas Mejoradas -->
        <div class="module-stats">
            <div class="stat-card">
                <div class="stat-icon">
                    <i class="fas fa-utensils"></i>
                </div>
                <div class="stat-number" id="productos-en-menu">0</div>
                <div class="stat-label">Productos Totales</div>
                <div class="stat-subtext">En el sistema</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">
                    <i class="fas fa-eye"></i>
                </div>
                <div class="stat-number" id="vistas-menu">0</div>
                <div class="stat-label">Disponibles</div>
                <div class="stat-subtext">Con stock</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">
                    <i class="fas fa-box"></i>
                </div>
                <div class="stat-number" id="productos-stock-bajo">0</div>
                <div class="stat-label">Stock Bajo</div>
                <div class="stat-subtext">Próximo a agotarse</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">
                    <i class="fas fa-tags"></i>
                </div>
                <div class="stat-number" id="productos-destacados">0</div>
                <div class="stat-label">Categorías</div>
                <div class="stat-subtext">Total categorías</div>
            </div>
        </div>
        
        <!-- Filtros y Acciones Mejorados -->
        <div class="filters-container">
            <div class="filters-row">
                <div class="filter-group">
                    <label class="filter-label">Categoría</label>
                    <select id="filtro-categoria" class="filter-input">
                        <option value="">Todas las categorías</option>
                    </select>
                </div>
                <div class="filter-group">
                    <label class="filter-label">Estado Stock</label>
                    <select id="filtro-estado" class="filter-input">
                        <option value="">Todos</option>
                        <option value="disponible">Disponible</option>
                        <option value="sin-stock">Sin Stock</option>
                        <option value="stock-bajo">Stock Bajo</option>
                    </select>
                </div>
                <div class="filter-group">
                    <button class="filter-btn" id="nuevo-producto">
                        <i class="fas fa-plus"></i> Crear Producto
                    </button>
                </div>
                <div class="filter-group">
                    <button class="filter-btn secondary" id="vista-previa">
                        <i class="fas fa-eye"></i> Vista Previa
                    </button>
                </div>
                <div class="filter-group">
                    <button class="filter-btn info" id="gestionar-productos">
                        <i class="fas fa-boxes"></i> Gestionar Productos
                    </button>
                </div>
            </div>
        </div>

        <!-- Vista de Productos -->
        <div class="section-header">
            <h2><i class="fas fa-list"></i> Productos en el Sistema</h2>
            <div class="header-actions">
                <span class="product-count" id="contador-productos">0 productos</span>
            </div>
        </div>
        <div class="products-grid">
            <div class="empty-state">
                <i class="fas fa-spinner fa-spin"></i>
                <h3>Cargando productos...</h3>
            </div>
        </div>

        <!-- Gestión de Categorías -->
        <div class="categories-section">
            <div class="section-header">
                <h2><i class="fas fa-tags"></i> Categorías de Productos</h2>
                <div class="header-actions">
                </div>
            </div>
            <div class="categories-grid">
                <div class="empty-state">
                    <i class="fas fa-tags"></i>
                    <h3>Cargando categorías...</h3>
                </div>
            </div>
        </div>
    `;
    
    // Re-configurar event listeners
    eventListenersSetup = false;
    setupEventListeners();
}

// =============================================
// CARGA DE DATOS - VERSIÓN CORREGIDA
// =============================================

async function loadProductsData() {
    try {
        console.log('📦 Cargando productos desde API...');
        const response = await fetch('/api/products');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            currentProducts = result.products || [];
            console.log(`✅ ${currentProducts.length} productos cargados`);
            renderMenuProducts();
            updateStatsDisplay();
            updateProductCounter();
            updateCategoryFilter();
            updateSidebarCategories();
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('❌ Error cargando productos:', error);
        showNotification('Error al cargar productos: ' + error.message, 'error');
        
        // Mostrar estado vacío
        currentProducts = [];
        renderMenuProducts();
        updateStatsDisplay();
        updateProductCounter();
    }
}

async function loadCategoriesData() {
    try {
        console.log('📂 Cargando categorías desde API...');
        const response = await fetch('/api/products/categories');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            currentCategories = result.categories || [];
            console.log(`✅ ${currentCategories.length} categorías cargadas`);
            renderCategoriesManagement();
            updateCategoryFilter();
            updateSidebarCategories();
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('❌ Error cargando categorías:', error);
        showNotification('Error al cargar categorías: ' + error.message, 'error');
        
        // Mostrar estado vacío
        currentCategories = [];
        renderCategoriesManagement();
    }
}

// =============================================
// RENDERIZADO DE DATOS
// =============================================

function renderMenuProducts() {
    const productsGrid = document.querySelector('.products-grid');
    if (!productsGrid) return;
    
    productsGrid.innerHTML = '';
    
    if (currentProducts.length === 0) {
        productsGrid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-utensils"></i>
                <h3>No hay productos</h3>
                <p>Crea tu primer producto usando el botón "Crear Producto"</p>
            </div>
        `;
        return;
    }
    
    currentProducts.forEach(product => {
        const productCard = createProductCard(product);
        productsGrid.appendChild(productCard);
    });
}

function createProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-card';
    
    // Determinar badges basados en estado del producto
    const badges = [];
    if (product.stock === 0) {
        badges.push('<div class="product-badge no-stock">Agotado</div>');
    } else if (product.stock <= (product.min_stock || 5)) {
        badges.push('<div class="product-badge low-stock">Stock Bajo</div>');
    }
    
    const imageUrl = product.image_url || getPlaceholderImage();
    const displayPrice = product.price || 0;
    const categoryName = product.category_name || product.category || 'Sin categoría';
    const productId = product.id;

    card.innerHTML = `
        <div class="product-image">
            <img src="${imageUrl}" alt="${product.name}" onerror="this.src='${getPlaceholderImage()}'">
            ${badges.join('')}
        </div>
        <div class="product-info">
            <h3 class="product-name">${product.name}</h3>
            <p class="product-description">${product.description || 'Sin descripción'}</p>
            
            <div class="product-pricing">
                <span class="product-price">$${displayPrice.toFixed(2)}</span>
            </div>
            
            <div class="product-details">
                <span class="product-category">${categoryName}</span>
                <span class="product-id">#${productId}</span>
            </div>
            
            <div class="product-inventory">
                <div class="stock-info">
                    <span class="stock-badge ${product.stock > 0 ? 'in-stock' : 'out-of-stock'}">
                        ${product.stock > 0 ? 'En Stock' : 'Agotado'}
                    </span>
                    <span class="stock-count">${product.stock || 0} unidades</span>
                </div>
                ${product.stock <= (product.min_stock || 5) && product.stock > 0 ? 
                    '<div class="stock-warning">⚠️ Stock bajo</div>' : ''}
            </div>
        </div>
        <div class="product-actions">
            <button class="action-btn primary" onclick="editProduct(${productId})" title="Editar producto">
                <i class="fas fa-edit"></i> Editar
            </button>
            <button class="action-btn info" onclick="adjustStock(${productId})" title="Ajustar stock">
                <i class="fas fa-box"></i> Stock
            </button>
        </div>
    `;
    
    return card;
}

function renderCategoriesManagement() {
    const categoriesGrid = document.querySelector('.categories-grid');
    if (!categoriesGrid) return;
    
    categoriesGrid.innerHTML = '';
    
    if (currentCategories.length === 0) {
        categoriesGrid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-tags"></i>
                <h3>No hay categorías</h3>
                <p>Usa el botón "Nueva Categoría" para crear categorías</p>
            </div>
        `;
        return;
    }
    
    // Crear tarjetas de categorías
    currentCategories.forEach(category => {
        const categoryCard = document.createElement('div');
        categoryCard.className = 'category-card';
        
        const categoryId = category.id;
        const productCount = category.product_count || 0;
        const isActive = category.is_active !== false;
        
        categoryCard.innerHTML = `
            <div class="category-header">
                <h4 class="category-name">${category.name}</h4>
                <div class="category-actions">
                    <button class="category-action-btn delete" onclick="deleteCategory(${categoryId}, '${category.name.replace(/'/g, "\\'")}')" title="Eliminar categoría">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
            <p class="category-description">${category.description || 'Sin descripción'}</p>
            <div class="category-stats">
                <span class="product-count">${productCount} productos</span>
                <span class="category-badge ${isActive ? 'active' : 'inactive'}">
                    ${isActive ? 'Activa' : 'Inactiva'}
                </span>
            </div>
        `;
        categoriesGrid.appendChild(categoryCard);
    });
}

function updateSidebarCategories() {
    const sidebarSection = document.querySelector('.sidebar-section:nth-child(2)');
    if (!sidebarSection) return;
    
    // Limpiar sección existente
    const existingItems = sidebarSection.querySelectorAll('.reminder-item');
    existingItems.forEach(item => item.remove());
    
    // Verificar si hay categorías
    if (currentCategories.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'reminder-item';
        emptyMsg.innerHTML = `
            <div class="reminder-text">No hay categorías</div>
            <small>Usa "Nueva Categoría" para crear</small>
        `;
        sidebarSection.appendChild(emptyMsg);
        return;
    }
    
    // Agregar nuevas categorías al sidebar
    currentCategories.forEach(category => {
        const item = document.createElement('div');
        item.className = 'reminder-item';
        item.style.cursor = 'pointer';
        const productCount = category.product_count || 0;
        
        item.innerHTML = `
            <div class="reminder-text">${category.name}</div>
            <small>${productCount} producto${productCount !== 1 ? 's' : ''}</small>
        `;
        
        // Agregar evento de clic para filtrar
        item.addEventListener('click', () => {
            const categoryFilter = document.getElementById('filtro-categoria');
            if (categoryFilter) {
                categoryFilter.value = category.name;
                filterProductsByCategory(category.name);
            }
        });
        
        sidebarSection.appendChild(item);
    });
}

// =============================================
// FUNCIONES DE FILTRADO Y ACTUALIZACIÓN
// =============================================

function updateCategoryFilter() {
    const categoryFilter = document.getElementById('filtro-categoria');
    if (!categoryFilter) return;
    
    const currentValue = categoryFilter.value;
    
    // Limpiar opciones excepto la primera
    while (categoryFilter.options.length > 1) {
        categoryFilter.remove(1);
    }
    
    // Agregar categorías únicas de productos y categorías
    const categoryNames = new Set();
    
    // De categorías existentes
    currentCategories.forEach(category => {
        categoryNames.add(category.name);
    });
    
    // De productos (por si hay categorías en productos que no están en la lista de categorías)
    currentProducts.forEach(product => {
        const categoryName = product.category_name || product.category;
        if (categoryName) {
            categoryNames.add(categoryName);
        }
    });
    
    // Agregar al filtro
    categoryNames.forEach(categoryName => {
        const option = document.createElement('option');
        option.value = categoryName;
        option.textContent = categoryName;
        categoryFilter.appendChild(option);
    });
    
    // Restaurar selección si existe
    if (currentValue && categoryNames.has(currentValue)) {
        categoryFilter.value = currentValue;
    }
}

function filterProductsByCategory(categoryName) {
    let filtered = currentProducts;
    
    if (categoryName && categoryName !== '') {
        filtered = currentProducts.filter(product => 
            (product.category_name === categoryName) || 
            (product.category === categoryName)
        );
    }
    
    renderFilteredProducts(filtered);
}

function filterProductsByStatus(status) {
    let filtered = currentProducts;
    
    switch(status) {
        case 'disponible':
            filtered = currentProducts.filter(product => product.stock > 0);
            break;
        case 'sin-stock':
            filtered = currentProducts.filter(product => product.stock === 0);
            break;
        case 'stock-bajo':
            filtered = currentProducts.filter(product => 
                product.stock > 0 && product.stock <= (product.min_stock || 5)
            );
            break;
        default:
            // Mostrar todos
            break;
    }
    
    renderFilteredProducts(filtered);
}

function renderFilteredProducts(products) {
    const productsGrid = document.querySelector('.products-grid');
    if (!productsGrid) return;
    
    productsGrid.innerHTML = '';
    
    if (products.length === 0) {
        productsGrid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-search"></i>
                <h3>No se encontraron productos</h3>
                <p>Intenta con otros filtros o crea nuevos productos</p>
            </div>
        `;
        return;
    }
    
    products.forEach(product => {
        const productCard = createProductCard(product);
        productsGrid.appendChild(productCard);
    });
    
    updateProductCounter(products.length);
}

function updateStatsDisplay() {
    const totalProducts = currentProducts.length;
    const availableProducts = currentProducts.filter(product => product.stock > 0).length;
    const lowStockProducts = currentProducts.filter(product => 
        product.stock > 0 && product.stock <= (product.min_stock || 5)
    ).length;
    const totalCategories = currentCategories.length;

    // Actualizar estadísticas principales
    const productosEnMenu = document.getElementById('productos-en-menu');
    const vistasMenu = document.getElementById('vistas-menu');
    const productosStockBajo = document.getElementById('productos-stock-bajo');
    const productosDestacados = document.getElementById('productos-destacados');
    
    if (productosEnMenu) productosEnMenu.textContent = totalProducts;
    if (vistasMenu) vistasMenu.textContent = availableProducts;
    if (productosStockBajo) productosStockBajo.textContent = lowStockProducts;
    if (productosDestacados) productosDestacados.textContent = totalCategories;

    // Actualizar sidebar stats
    const totalProductosElem = document.getElementById('total-productos');
    const categoriasActivasElem = document.getElementById('categorias-activas');
    const productosPopularesElem = document.getElementById('productos-populares');
    
    if (totalProductosElem) totalProductosElem.textContent = totalProducts;
    if (categoriasActivasElem) categoriasActivasElem.textContent = totalCategories;
    if (productosPopularesElem) productosPopularesElem.textContent = availableProducts;
}

function updateProductCounter(count = null) {
    const counter = document.getElementById('contador-productos');
    if (counter) {
        const actualCount = count !== null ? count : currentProducts.length;
        counter.textContent = `${actualCount} productos`;
    }
}

// =============================================
// FUNCIONES DE EVENT LISTENERS
// =============================================

function setupEventListeners() {
    if (eventListenersSetup) {
        console.log('🔧 Event listeners ya configurados, omitiendo...');
        return;
    }
    
    console.log('🔧 Configurando event listeners...');
    
    // Filtros
    const categoryFilter = document.getElementById('filtro-categoria');
    if (categoryFilter) {
        console.log('✅ Encontrado filtro categoría');
        categoryFilter.addEventListener('change', (e) => filterProductsByCategory(e.target.value));
    }
    
    const statusFilter = document.getElementById('filtro-estado');
    if (statusFilter) {
        console.log('✅ Encontrado filtro estado');
        statusFilter.addEventListener('change', (e) => filterProductsByStatus(e.target.value));
    }
    
    // Botones de acción
    const newProductBtn = document.getElementById('nuevo-producto');
    if (newProductBtn) {
        console.log('✅ Encontrado botón nuevo producto');
        newProductBtn.addEventListener('click', handleNewProduct);
    }
    
    const previewBtn = document.getElementById('vista-previa');
    if (previewBtn) {
        console.log('✅ Encontrado botón vista previa');
        previewBtn.addEventListener('click', handlePreview);
    }
    const salesBtn = document.getElementById('ventas-btn');
    if (salesBtn) {
        salesBtn.addEventListener('click', handleSalesTab);
    }
    
    const inventoryBtn = document.getElementById('gestionar-productos');
    if (inventoryBtn) {
        console.log('✅ Encontrado botón gestionar productos');
        inventoryBtn.addEventListener('click', handleInventoryTab);
    }
    
    eventListenersSetup = true;
    console.log('🎯 Event listeners configurados correctamente');
}

// =============================================
// FUNCIONES DE ACCIÓN
// =============================================

function handleNewProduct() {
    window.location.href = '/productos?action=create';
}

function handlePreview() {
    if (!window.currentProducts || window.currentProducts.length === 0) {
        showNotification('No hay productos para mostrar en la vista previa', 'warning');
        return;
    }
    openPreviewModal();
}

function handleSalesTab() {
    window.location.href = '/ventas';
}

function handleInventoryTab() {
    window.location.href = '/productos';
}

function viewProductsInCategory(categoryName) {
    const categoryFilter = document.getElementById('filtro-categoria');
    if (categoryFilter) {
        categoryFilter.value = categoryName;
        filterProductsByCategory(categoryName);
    }
}

function editProduct(productId) {
    window.location.href = `/productos?edit=${productId}`;
}

function adjustStock(productId) {
    window.location.href = `/productos?adjust_stock=${productId}`;
}

// =============================================
// FUNCIONES UTILITARIAS
// =============================================

function getPlaceholderImage() {
    return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OTk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPk5vIGltYWdlbiBkaXNwb25pYmxlPC90ZXh0Pjwvc3ZnPg==';
}

function showNotification(message, type) {
    // Buscar notificación existente y removerla
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${getNotificationIcon(type)}"></i>
            <span>${message}</span>
        </div>
    `;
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
        ${type === 'info' ? 'background: #17a2b8;' : ''}
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 4000);
}

function getNotificationIcon(type) {
    const icons = {
        'success': 'check-circle',
        'error': 'exclamation-circle',
        'warning': 'exclamation-triangle',
        'info': 'info-circle'
    };
    return icons[type] || 'info-circle';
}

// =============================================
// INICIALIZACIÓN
// =============================================

// Hacer funciones disponibles globalmente
window.handleInventoryTab = handleInventoryTab;
window.handlePreview = handlePreview;
window.handleNewProduct = handleNewProduct;
window.viewProductsInCategory = viewProductsInCategory;
window.editProduct = editProduct;
window.handlePreview = handlePreview;
window.currentProducts = currentProducts;
window.adjustStock = adjustStock;

// Inicialización cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 DOM cargado, inicializando módulo de menú digital...');
    initializeDigitalMenuModule();
});