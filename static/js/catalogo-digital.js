// static/js/catalogo-digital.js
window.currentProducts = [];
window.currentCategories = [];
let eventListenersSetup = false;
let currentViewMode = 'grid';

// ============================================= 
// FUNCIONES DE INICIALIZACIÓN
// ============================================= 
function initializeDigitalCatalogModule() {
    console.log('🎬 Inicializando vista de catálogo digital...');
    showMainContent();
    loadProductsData();
    loadCategoriesData();
}

function showMainContent() {
    const content = document.querySelector('.dashboard-content');
    if (!content) return;

    content.innerHTML = `
        <div class="catalog-header">
            <h1 class="catalog-title">Catálogo Digital</h1>
            <p class="catalog-subtitle">Descubre nuestra selección exclusiva de productos</p>
        </div>

        <div class="catalog-stats">
            <div class="stat-card">
                <div class="stat-icon">📦</div>
                <div class="stat-info">
                    <h3 id="productos-en-catalogo">0</h3>
                    <p>Productos Totales</p>
                    <span>En el catálogo</span>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">✅</div>
                <div class="stat-info">
                    <h3 id="productos-disponibles">0</h3>
                    <p>Disponibles</p>
                    <span>Con stock</span>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">📂</div>
                <div class="stat-info">
                    <h3 id="categorias-totales">0</h3>
                    <p>Categorías</p>
                    <span>Total categorías</span>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">⭐</div>
                <div class="stat-info">
                    <h3 id="productos-destacados">0</h3>
                    <p>Destacados</p>
                    <span>Productos populares</span>
                </div>
            </div>
        </div>

        <div id="category-navigation" class="category-navigation"></div>

        <div class="catalog-controls">
            <div class="filter-group">
                <label>
                    <i class="fas fa-folder"></i> Categoría
                    <select id="filtro-categoria" class="filter-select">
                        <option value="">Todas las categorías</option>
                    </select>
                </label>
                <label>
                    <i class="fas fa-tag"></i> Estado
                    <select id="filtro-estado" class="filter-select">
                        <option value="">Todos</option>
                        <option value="disponible">Disponible</option>
                        <option value="sin-stock">Sin Stock</option>
                        <option value="stock-bajo">Stock Bajo</option>
                    </select>
                </label>
                <label>
                    <i class="fas fa-sort"></i> Ordenar por
                    <select id="filtro-orden" class="filter-select">
                        <option value="nombre">Nombre A-Z</option>
                        <option value="precio-asc">Precio: Menor a Mayor</option>
                        <option value="precio-desc">Precio: Mayor a Menor</option>
                        <option value="stock">Stock Disponible</option>
                    </select>
                </label>
                <button onclick="clearAllFilters()" class="btn-secondary">
                    <i class="fas fa-redo"></i> Limpiar
                </button>
            </div>
            <div class="action-group">
                <button onclick="generateCatalogPDF()" class="btn-primary">
                    <i class="fas fa-file-pdf"></i> Exportar PDF
                </button>
                <button onclick="handleInventoryTab()" class="btn-secondary">
                    <i class="fas fa-cog"></i> Gestionar
                </button>
                <button onclick="checkImageStatus()" class="btn-secondary">
                    <i class="fas fa-image"></i> Verificar Imágenes
                </button>
            </div>
        </div>

        <div id="products-container" class="products-magazine-grid">
            <div class="loading-state">
                <i class="fas fa-spinner fa-spin"></i>
                <p>Cargando productos...</p>
            </div>
        </div>
    `;

    // Configurar event listeners después de crear el HTML
    setupEventListeners();
}

// ============================================= 
// CARGA DE DATOS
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
            window.currentProducts = result.products || [];
            console.log(`✅ ${window.currentProducts.length} productos cargados`);
            
            updateStatsDisplay();
            updateCategoryFilter();
            updateSidebarCategories();
            updateCategoryNavigation();
            applyFiltersAndSort();
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('❌ Error cargando productos:', error);
        showNotification('Error al cargar productos: ' + error.message, 'error');
        window.currentProducts = [];
        renderFilteredProducts([]);
        updateStatsDisplay();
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
            window.currentCategories = result.categories || [];
            console.log(`✅ ${window.currentCategories.length} categorías cargadas`);
            
            updateCategoryFilter();
            updateSidebarCategories();
            updateCategoryNavigation();
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('❌ Error cargando categorías:', error);
        showNotification('Error al cargar categorías: ' + error.message, 'error');
        window.currentCategories = [];
    }
}

// ============================================= 
// FUNCIONES DE FILTRADO Y ORDENAMIENTO (CORREGIDAS)
// ============================================= 
function applyFiltersAndSort() {
    console.log('🎛️ Aplicando filtros y ordenamiento...');
    
    let filteredProducts = [...window.currentProducts];

    // Obtener valores de filtros
    const categoryFilter = document.getElementById('filtro-categoria');
    const statusFilter = document.getElementById('filtro-estado');
    const orderFilter = document.getElementById('filtro-orden');

    const selectedCategory = categoryFilter?.value || '';
    const selectedStatus = statusFilter?.value || '';
    const selectedOrder = orderFilter?.value || 'nombre';

    console.log('📊 Filtros:', {
        categoría: selectedCategory || 'todas',
        estado: selectedStatus || 'todos',
        orden: selectedOrder
    });

    // 1. FILTRO DE CATEGORÍA
    if (selectedCategory) {
        filteredProducts = filteredProducts.filter(product => {
            const productCategory = product.category_name || product.category || '';
            return productCategory === selectedCategory;
        });
        console.log(`📂 Después de filtrar categoría: ${filteredProducts.length}`);
    }

    // 2. FILTRO DE ESTADO
    if (selectedStatus) {
        switch (selectedStatus) {
            case 'disponible':
                filteredProducts = filteredProducts.filter(p => (p.stock || 0) > 0);
                break;
            case 'sin-stock':
                filteredProducts = filteredProducts.filter(p => (p.stock || 0) === 0);
                break;
            case 'stock-bajo':
                filteredProducts = filteredProducts.filter(p => {
                    const stock = p.stock || 0;
                    const minStock = p.min_stock || 5;
                    return stock > 0 && stock <= minStock;
                });
                break;
        }
        console.log(`✅ Después de filtrar estado: ${filteredProducts.length}`);
    }

    // 3. ORDENAMIENTO
    switch (selectedOrder) {
        case 'nombre':
            filteredProducts.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
            break;
        case 'precio-asc':
            filteredProducts.sort((a, b) => (a.price || 0) - (b.price || 0));
            break;
        case 'precio-desc':
            filteredProducts.sort((a, b) => (b.price || 0) - (a.price || 0));
            break;
        case 'stock':
            filteredProducts.sort((a, b) => (b.stock || 0) - (a.stock || 0));
            break;
    }

    console.log(`🎯 Productos finales: ${filteredProducts.length}`);
    renderFilteredProducts(filteredProducts);
}

function renderFilteredProducts(filteredProducts) {
    const productsContainer = document.getElementById('products-container');
    if (!productsContainer) {
        console.error('❌ No se encontró el contenedor de productos');
        return;
    }

    productsContainer.innerHTML = '';

    if (filteredProducts.length === 0) {
        productsContainer.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-box-open"></i>
                <h3>No se encontraron productos</h3>
                <p>No hay productos que coincidan con los filtros aplicados.</p>
                <button onclick="clearAllFilters()" class="btn-primary">
                    <i class="fas fa-redo"></i> Limpiar Filtros
                </button>
            </div>
        `;
        return;
    }

    productsContainer.className = `products-magazine-grid ${currentViewMode === 'list' ? 'products-list-view' : ''}`;

    filteredProducts.forEach(product => {
        const productCard = createCatalogProductCard(product);
        productsContainer.appendChild(productCard);
    });

    console.log('✅ Productos renderizados exitosamente');
}

function clearAllFilters() {
    console.log('🧹 Limpiando todos los filtros...');

    const categoryFilter = document.getElementById('filtro-categoria');
    const statusFilter = document.getElementById('filtro-estado');
    const orderFilter = document.getElementById('filtro-orden');

    if (categoryFilter) categoryFilter.value = '';
    if (statusFilter) statusFilter.value = '';
    if (orderFilter) orderFilter.value = 'nombre';

    // Resetear navegación de categorías
    document.querySelectorAll('.category-nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    const firstNavBtn = document.querySelector('.category-nav-btn');
    if (firstNavBtn) firstNavBtn.classList.add('active');

    applyFiltersAndSort();
    showNotification('Filtros limpiados', 'success');
}

// ============================================= 
// FUNCIONES DE EVENT LISTENERS (CORREGIDAS)
// ============================================= 
function setupEventListeners() {
    if (eventListenersSetup) {
        console.log('🔧 Event listeners ya configurados');
        return;
    }

    console.log('🔧 Configurando event listeners...');

    // USAR setTimeout para asegurar que los elementos existen
    setTimeout(() => {
        // FILTROS
        const categoryFilter = document.getElementById('filtro-categoria');
        const statusFilter = document.getElementById('filtro-estado');
        const orderFilter = document.getElementById('filtro-orden');

        if (categoryFilter) {
            categoryFilter.addEventListener('change', function() {
                console.log('🔄 Filtro categoría cambió:', this.value);
                applyFiltersAndSort();
            });
            console.log('✅ Listener categoría configurado');
        } else {
            console.warn('⚠️ Filtro categoría no encontrado');
        }

        if (statusFilter) {
            statusFilter.addEventListener('change', function() {
                console.log('🔄 Filtro estado cambió:', this.value);
                applyFiltersAndSort();
            });
            console.log('✅ Listener estado configurado');
        } else {
            console.warn('⚠️ Filtro estado no encontrado');
        }

        if (orderFilter) {
            orderFilter.addEventListener('change', function() {
                console.log('🔄 Filtro orden cambió:', this.value);
                applyFiltersAndSort();
            });
            console.log('✅ Listener orden configurado');
        } else {
            console.warn('⚠️ Filtro orden no encontrado');
        }

        eventListenersSetup = true;
        console.log('🎯 Event listeners configurados correctamente');
    }, 300);
}

// ============================================= 
// RENDERIZADO DE PRODUCTOS
// ============================================= 
function createCatalogProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-magazine-card';

    const imageUrl = getProductImageUrl(product, false);
    const badges = [];

    if (product.stock === 0) {
        badges.push('<span class="product-badge badge-agotado">Agotado</span>');
    } else if (product.stock <= (product.min_stock || 5)) {
        badges.push('<span class="product-badge badge-stock-bajo">Stock Bajo</span>');
    }

    const createdDate = new Date(product.created_at || Date.now());
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    if (createdDate > weekAgo) {
        badges.push('<span class="product-badge badge-nuevo">Nuevo</span>');
    }

    const displayPrice = product.price || 0;
    const categoryName = product.category_name || product.category || 'Sin categoría';
    const productId = product.id;
    const isAvailable = product.stock > 0;

    card.innerHTML = `
        <div class="product-image-container">
            <img src="${imageUrl}" alt="${product.name}" class="product-image" loading="lazy">
            ${badges.join('')}
        </div>
        <div class="product-info">
            <h3 class="product-name">${product.name}</h3>
            <p class="product-description">${product.description || 'Descripción no disponible'}</p>
            <div class="product-price">$${displayPrice.toFixed(2)}</div>
            <div class="product-meta">
                <span class="product-category">${categoryName}</span>
                <span class="product-id">#${productId}</span>
            </div>
            <div class="product-stock">
                <span class="stock-label ${isAvailable ? 'stock-available' : 'stock-unavailable'}">
                    ${isAvailable ? 'Disponible' : 'Agotado'}
                </span>
                <span class="stock-quantity">${product.stock || 0} unidades</span>
            </div>
            <button onclick="adjustStock(${productId})" class="btn-adjust-stock">
                <i class="fas fa-edit"></i> Editar Stock
            </button>
        </div>
    `;

    return card;
}

// ============================================= 
// ACTUALIZACIÓN DE INTERFAZ
// ============================================= 
function updateCategoryFilter() {
    const categoryFilter = document.getElementById('filtro-categoria');
    if (!categoryFilter) return;

    const currentValue = categoryFilter.value;
    
    // Limpiar opciones excepto la primera
    while (categoryFilter.options.length > 1) {
        categoryFilter.remove(1);
    }

    // Obtener categorías únicas
    const categoryNames = new Set();
    
    window.currentCategories.forEach(cat => {
        if (cat.name) categoryNames.add(cat.name);
    });
    
    window.currentProducts.forEach(product => {
        const catName = product.category_name || product.category;
        if (catName) categoryNames.add(catName);
    });

    // Agregar opciones
    Array.from(categoryNames).sort().forEach(catName => {
        const option = document.createElement('option');
        option.value = catName;
        option.textContent = catName;
        categoryFilter.appendChild(option);
    });

    // Restaurar selección
    if (currentValue && categoryNames.has(currentValue)) {
        categoryFilter.value = currentValue;
    }
}

function updateCategoryNavigation() {
    const navigationContainer = document.getElementById('category-navigation');
    if (!navigationContainer) return;

    navigationContainer.innerHTML = '';

    // Botón "Todas"
    const allButton = document.createElement('button');
    allButton.className = 'category-nav-btn active';
    allButton.textContent = 'Todas';
    allButton.onclick = () => {
        document.querySelectorAll('.category-nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        allButton.classList.add('active');

        const categoryFilter = document.getElementById('filtro-categoria');
        if (categoryFilter) categoryFilter.value = '';
        
        applyFiltersAndSort();
    };
    navigationContainer.appendChild(allButton);

    // Botones de categorías
    window.currentCategories.forEach(category => {
        const btn = document.createElement('button');
        btn.className = 'category-nav-btn';
        btn.textContent = category.name;
        btn.onclick = () => {
            document.querySelectorAll('.category-nav-btn').forEach(b => {
                b.classList.remove('active');
            });
            btn.classList.add('active');

            const categoryFilter = document.getElementById('filtro-categoria');
            if (categoryFilter) categoryFilter.value = category.name;
            
            applyFiltersAndSort();
        };
        navigationContainer.appendChild(btn);
    });
}

function updateStatsDisplay() {
    const totalProducts = window.currentProducts.length;
    const availableProducts = window.currentProducts.filter(p => (p.stock || 0) > 0).length;
    const totalCategories = window.currentCategories.length;
    const featuredProducts = window.currentProducts.filter(p => p.featured || (p.stock || 0) > 10).length;

    const elements = {
        'productos-en-catalogo': totalProducts,
        'productos-disponibles': availableProducts,
        'categorias-totales': totalCategories,
        'productos-destacados': featuredProducts
    };

    Object.entries(elements).forEach(([id, value]) => {
        const elem = document.getElementById(id);
        if (elem) elem.textContent = value;
    });
}

function updateSidebarCategories() {
    const sidebarSection = document.querySelector('.sidebar-section:nth-child(2)');
    if (!sidebarSection) return;

    const existingItems = sidebarSection.querySelectorAll('.reminder-item');
    existingItems.forEach(item => item.remove());

    if (window.currentCategories.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'reminder-item';
        emptyMsg.innerHTML = `
            <div style="text-align: center; padding: 10px;">
                <p>No hay categorías</p>
                <small>Usa "Nueva Categoría" para crear</small>
            </div>
        `;
        sidebarSection.appendChild(emptyMsg);
        return;
    }

    window.currentCategories.forEach(category => {
        const item = document.createElement('div');
        item.className = 'reminder-item';
        item.style.cursor = 'pointer';
        
        const productCount = category.product_count || 0;
        
        item.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <strong>${category.name}</strong>
                <span style="font-size: 0.9em; color: #666;">
                    ${productCount} producto${productCount !== 1 ? 's' : ''}
                </span>
            </div>
        `;

        item.addEventListener('click', () => {
            const categoryFilter = document.getElementById('filtro-categoria');
            if (categoryFilter) {
                categoryFilter.value = category.name;
                applyFiltersAndSort();
            }
        });

        sidebarSection.appendChild(item);
    });
}

// ============================================= 
// FUNCIONES UTILITARIAS
// ============================================= 
function getProductImageUrl(product, useBase64 = false) {
    if (useBase64 && product.image_base64) {
        return product.image_base64;
    }
    
    if (product.image_base64) {
        return product.image_base64;
    }
    
    if (product.image_url && product.image_url.startsWith('data:')) {
        return product.image_url;
    }
    
    if (product.image_url) {
        return product.image_url;
    }
    
    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
}

function showNotification(message, type) {
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    const icons = {
        'success': 'check-circle',
        'error': 'exclamation-circle',
        'warning': 'exclamation-triangle',
        'info': 'info-circle'
    };
    
    const colors = {
        'success': '#28a745',
        'error': '#dc3545',
        'warning': '#ffc107',
        'info': '#17a2b8'
    };

    notification.innerHTML = `
        <i class="fas fa-${icons[type] || 'info-circle'}"></i>
        <span>${message}</span>
    `;
    
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 8px;
        background: ${colors[type] || colors.info};
        color: ${type === 'warning' ? '#212529' : 'white'};
        z-index: 10000;
        font-weight: 500;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        display: flex;
        align-items: center;
        gap: 10px;
        animation: slideIn 0.3s ease-out;
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideOut 0.3s ease-out';
            setTimeout(() => notification.remove(), 300);
        }
    }, 4000);
}

function checkImageStatus() {
    if (!window.currentProducts || window.currentProducts.length === 0) {
        showNotification('No hay productos cargados', 'warning');
        return;
    }

    const totalProducts = window.currentProducts.length;
    const withBase64 = window.currentProducts.filter(p => p.image_base64).length;
    const withUrl = window.currentProducts.filter(p => p.image_url && !p.image_url.startsWith('data:')).length;
    const withoutImages = window.currentProducts.filter(p => !p.image_url && !p.image_base64).length;

    console.log('📊 Estado de imágenes:');
    console.log(`Total: ${totalProducts}`);
    console.log(`Con Base64: ${withBase64} (${((withBase64/totalProducts)*100).toFixed(1)}%)`);
    console.log(`Con URL: ${withUrl} (${((withUrl/totalProducts)*100).toFixed(1)}%)`);
    console.log(`Sin imágenes: ${withoutImages}`);

    showNotification(
        `Imágenes: ${withBase64}/${totalProducts} en Base64 (${((withBase64/totalProducts)*100).toFixed(1)}%)`,
        'info'
    );
}

// ============================================= 
// FUNCIONES GLOBALES
// ============================================= 
window.initializeDigitalCatalogModule = initializeDigitalCatalogModule;
window.applyFiltersAndSort = applyFiltersAndSort;
window.clearAllFilters = clearAllFilters;
window.checkImageStatus = checkImageStatus;
window.adjustStock = function(productId) {
    window.location.href = `/productos?adjust_stock=${productId}`;
};
window.handleInventoryTab = function() {
    window.location.href = '/productos';
};
window.generateCatalogPDF = function() {
    showNotification('Función de PDF disponible en versión completa', 'info');
};

// ============================================= 
// INICIALIZACIÓN
// ============================================= 
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeDigitalCatalogModule);
} else {
    initializeDigitalCatalogModule();
}
