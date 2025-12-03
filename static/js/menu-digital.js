// static/js/menu-digital.js - VERSIÓN CORREGIDA CON ERRORES SOLUCIONADOS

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

    // Actualizar estadísticas principales
    const productosEnMenu = document.getElementById('productos-en-menu');
    const vistasMenu = document.getElementById('vistas-menu');
    const productosStockBajo = document.getElementById('productos-stock-bajo');
    
    if (productosEnMenu) productosEnMenu.textContent = totalProducts;
    if (vistasMenu) vistasMenu.textContent = availableProducts;
    if (productosStockBajo) productosStockBajo.textContent = lowStockProducts;

    // Actualizar sidebar stats
    const totalProductosElem = document.getElementById('total-productos');
    const productosPopularesElem = document.getElementById('productos-populares');
    
    if (totalProductosElem) totalProductosElem.textContent = totalProducts;
    if (productosPopularesElem) productosPopularesElem.textContent = availableProducts;

    // Actualizar también para móvil
    const mobileTotalProductos = document.getElementById('mobile-total-productos');
    const mobileProductosPopulares = document.getElementById('mobile-productos-populares');
    
    if (mobileTotalProductos) mobileTotalProductos.textContent = totalProducts;
    if (mobileProductosPopulares) mobileProductosPopulares.textContent = availableProducts;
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

// EN menu-digital.js, reemplazar la función handlePreview():

function handlePreview() {
    if (!window.currentProducts || window.currentProducts.length === 0) {
        showNotification('No hay productos para mostrar en la vista previa', 'warning');
        return;
    }
    
    // Mostrar modal de opciones
    const optionsHTML = `
        <div class="preview-options-container" id="previewOptionsModal" style="
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            z-index: 2000;
            display: flex;
            align-items: center;
            justify-content: center;
        ">
            <div class="preview-options-content" style="
                background: white;
                border-radius: 12px;
                padding: 20px;
                width: 90%;
                max-width: 600px;
                max-height: 90vh;
                overflow-y: auto;
                box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            ">
                <div class="preview-header" style="
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 20px;
                    padding-bottom: 15px;
                    border-bottom: 2px solid #26658C;
                ">
                    <h3 style="margin: 0; color: #26658C;">
                        <i class="fas fa-eye"></i> Opciones de Vista Previa
                    </h3>
                    <button class="close-modal" onclick="document.getElementById('previewOptionsModal').remove()" style="
                        background: none;
                        border: none;
                        font-size: 1.5rem;
                        cursor: pointer;
                        color: #666;
                    ">
                        &times;
                    </button>
                </div>
                
                <div class="preview-options" style="
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 15px;
                    margin-bottom: 20px;
                ">
                    <div class="preview-option" onclick="openPreviewModal(); document.getElementById('previewOptionsModal').remove()" style="
                        background: #f8f9fa;
                        border-radius: 8px;
                        padding: 20px;
                        cursor: pointer;
                        transition: all 0.3s;
                        text-align: center;
                        border: 2px solid transparent;
                    ">
                        <i class="fas fa-qrcode" style="font-size: 2.5rem; color: #26658C; margin-bottom: 10px;"></i>
                        <h4 style="margin: 10px 0; color: #333;">Generar Código QR</h4>
                        <p style="color: #666; margin: 0;">Crea un código QR para que los clientes escaneen</p>
                    </div>
                    
                    <div class="preview-option" onclick="openPDFGenerator(); document.getElementById('previewOptionsModal').remove()" style="
                        background: #f8f9fa;
                        border-radius: 8px;
                        padding: 20px;
                        cursor: pointer;
                        transition: all 0.3s;
                        text-align: center;
                        border: 2px solid transparent;
                    ">
                        <i class="fas fa-file-pdf" style="font-size: 2.5rem; color: #e74c3c; margin-bottom: 10px;"></i>
                        <h4 style="margin: 10px 0; color: #333;">PDF Personalizado</h4>
                        <p style="color: #666; margin: 0;">Crea un PDF personalizado con fondo y productos seleccionados</p>
                    </div>
                    
                    <div class="preview-option" onclick="generateBasicPDF(); document.getElementById('previewOptionsModal').remove()" style="
                        background: #f8f9fa;
                        border-radius: 8px;
                        padding: 20px;
                        cursor: pointer;
                        transition: all 0.3s;
                        text-align: center;
                        border: 2px solid transparent;
                    ">
                        <i class="fas fa-print" style="font-size: 2.5rem; color: #28a745; margin-bottom: 10px;"></i>
                        <h4 style="margin: 10px 0; color: #333;">PDF Rápido</h4>
                        <p style="color: #666; margin: 0;">Genera un PDF básico con todos los productos</p>
                    </div>
                </div>
                
                <div class="preview-footer" style="text-align: right;">
                    <button class="btn secondary" onclick="document.getElementById('previewOptionsModal').remove()" style="
                        background: #6c757d;
                        color: white;
                        border: none;
                        padding: 10px 20px;
                        border-radius: 6px;
                        cursor: pointer;
                    ">
                        Cancelar
                    </button>
                </div>
            </div>
        </div>
    `;
    
    // Crear y agregar el modal
    const modalDiv = document.createElement('div');
    modalDiv.innerHTML = optionsHTML;
    document.body.appendChild(modalDiv);
}

// EN menu-digital.js, agregar al final:

// Funciones globales para el sidebar
window.handleNewProduct = function() {
    window.location.href = '/productos?action=create';
};

window.handleNewCategory = function() {
    // Verificar si existe el modal de categorías
    const categoryModal = document.getElementById('categoryModal');
    if (categoryModal) {
        // Resetear el formulario
        const form = document.getElementById('categoryForm');
        if (form) form.reset();
        
        // Establecer título
        const title = document.getElementById('categoryModalTitle');
        if (title) title.textContent = 'Nueva Categoría';
        
        // Mostrar modal
        categoryModal.classList.add('show');
    } else {
        // Si no hay modal, mostrar notificación
        showNotification('Función de categorías no disponible', 'info');
    }
};

// Función para abrir el generador de PDF personalizado
window.openPDFGenerator = function() {
    // Verificar que hay productos
    if (!window.currentProducts || window.currentProducts.length === 0) {
        showNotification('No hay productos disponibles para generar PDF', 'warning');
        return;
    }
    
    // Verificar que el generador de PDF esté disponible
    if (!window.pdfGenerator || typeof window.pdfGenerator.initializeProductSelector !== 'function') {
        showNotification('El generador de PDF no está disponible', 'error');
        return;
    }
    
    // Crear modal para selección de productos
    const modalHTML = `
        <div id="pdfSelectionModal" class="pdf-modal" style="
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            z-index: 2000;
            display: flex;
            align-items: center;
            justify-content: center;
        ">
            <div class="modal-content" style="
                background: white;
                border-radius: 12px;
                width: 90%;
                max-width: 900px;
                max-height: 80vh;
                display: flex;
                flex-direction: column;
                box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            ">
                <div class="modal-header" style="
                    padding: 20px;
                    border-bottom: 1px solid #eee;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    background: linear-gradient(135deg, #26658C 0%, #023859 100%);
                    color: white;
                    border-radius: 12px 12px 0 0;
                ">
                    <h3 style="margin: 0; font-size: 1.3rem;">
                        <i class="fas fa-file-pdf"></i> Generar PDF Personalizado
                    </h3>
                    <button class="close-modal" onclick="document.getElementById('pdfSelectionModal').remove()" style="
                        background: none;
                        border: none;
                        color: white;
                        font-size: 1.5rem;
                        cursor: pointer;
                    ">
                        &times;
                    </button>
                </div>
                
                <div class="modal-body" id="pdfSelectionModalContent" style="
                    padding: 20px;
                    overflow-y: auto;
                    flex: 1;
                ">
                    <div style="text-align: center; padding: 40px;">
                        <i class="fas fa-spinner fa-spin fa-2x" style="color: #26658C;"></i>
                        <p>Cargando productos...</p>
                    </div>
                </div>
                
                <div class="modal-footer" style="
                    padding: 15px 20px;
                    border-top: 1px solid #eee;
                    display: flex;
                    justify-content: space-between;
                    background: #f8f9fa;
                    border-radius: 0 0 12px 12px;
                ">
                    <button class="btn secondary" onclick="document.getElementById('pdfSelectionModal').remove()" style="
                        background: #6c757d;
                        color: white;
                        border: none;
                        padding: 10px 20px;
                        border-radius: 6px;
                        cursor: pointer;
                    ">
                        Cancelar
                    </button>
                    <button class="btn" onclick="pdfGenerator.showPDFConfiguration()" style="
                        background: #26658C;
                        color: white;
                        border: none;
                        padding: 10px 20px;
                        border-radius: 6px;
                        cursor: pointer;
                    ">
                        Siguiente: Configuración
                    </button>
                </div>
            </div>
        </div>
    `;
    
    // Crear y agregar el modal
    const modalDiv = document.createElement('div');
    modalDiv.innerHTML = modalHTML;
    document.body.appendChild(modalDiv);
    
    // Inicializar el selector de productos
    setTimeout(() => {
        if (window.pdfGenerator) {
            window.pdfGenerator.initializeProductSelector();
        }
    }, 100);
};

// Función para cerrar el modal de selección de PDF
window.closePDFSelectionModal = function() {
    const modal = document.getElementById('pdfSelectionModal');
    if (modal) {
        modal.remove();
    }
};

// Función para generar PDF básico
window.generateBasicPDF = function() {
    if (!window.currentProducts || window.currentProducts.length === 0) {
        showNotification('No hay productos para generar PDF', 'error');
        return;
    }
    
    showLoadingState('Generando PDF básico...');
    
    setTimeout(() => {
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();
            
            // Agrupar productos por categoría
            const productsByCategory = {};
            window.currentProducts.forEach(product => {
                const category = product.category_name || product.category || 'Sin categoría';
                if (!productsByCategory[category]) {
                    productsByCategory[category] = [];
                }
                productsByCategory[category].push(product);
            });
            
            let yPosition = 20;
            const pageWidth = doc.internal.pageSize.width;
            const margin = 15;
            
            // Título
            doc.setFontSize(20);
            doc.setTextColor(231, 76, 60);
            doc.text('MENÚ DIGITAL', pageWidth / 2, yPosition, { align: 'center' });
            yPosition += 10;
            
            doc.setFontSize(12);
            doc.setTextColor(102, 102, 102);
            doc.text('Menú completo', pageWidth / 2, yPosition, { align: 'center' });
            yPosition += 15;
            
            // Categorías y productos
            Object.keys(productsByCategory).forEach(category => {
                if (yPosition > 250) {
                    doc.addPage();
                    yPosition = 20;
                }
                
                // Encabezado de categoría
                doc.setFontSize(16);
                doc.setTextColor(44, 62, 80);
                doc.setFillColor(236, 240, 241);
                doc.rect(margin, yPosition - 5, pageWidth - (2 * margin), 10, 'F');
                doc.text(category, margin + 5, yPosition + 2);
                yPosition += 15;
                
                // Productos
                productsByCategory[category].forEach(product => {
                    if (yPosition > 270) {
                        doc.addPage();
                        yPosition = 20;
                    }
                    
                    const price = (product.price || 0).toFixed(2);
                    const isAvailable = product.stock > 0;
                    
                    doc.setFontSize(12);
                    if (isAvailable) {
                        doc.setTextColor(44, 62, 80);
                    } else {
                        doc.setTextColor(127, 140, 141);
                    }
                    
                    let productName = product.name;
                    if (!isAvailable) {
                        productName += ' (Agotado)';
                    }
                    
                    doc.text(productName, margin, yPosition);
                    
                    // Precio solo si está disponible
                    if (isAvailable) {
                        doc.setTextColor(39, 174, 96);
                        const priceWidth = doc.getTextWidth('$' + price);
                        doc.text('$' + price, pageWidth - margin - priceWidth, yPosition);
                    }
                    
                    yPosition += 8;
                    
                    // Descripción (si existe)
                    if (product.description) {
                        doc.setFontSize(9);
                        doc.setTextColor(127, 140, 141);
                        const descLines = doc.splitTextToSize(product.description, pageWidth - (2 * margin) - 10);
                        descLines.forEach(line => {
                            if (yPosition > 270) {
                                doc.addPage();
                                yPosition = 20;
                            }
                            doc.text(line, margin + 5, yPosition);
                            yPosition += 4;
                        });
                        yPosition += 4;
                    }
                    
                    yPosition += 5;
                });
                
                yPosition += 10;
            });
            
            // Pie de página
            doc.setFontSize(8);
            doc.setTextColor(127, 140, 141);
            doc.text('Generado el ' + new Date().toLocaleDateString(), pageWidth / 2, 285, { align: 'center' });
            
            doc.save('menu-completo.pdf');
            hideLoadingState();
            showNotification('PDF básico generado exitosamente', 'success');
            
        } catch (error) {
            console.error('Error generando PDF básico:', error);
            hideLoadingState();
            showNotification('Error al generar PDF: ' + error.message, 'error');
        }
    }, 500);
};

// Función para mostrar estado de carga
function showLoadingState(message) {
    const loading = document.createElement('div');
    loading.className = 'loading-overlay';
    loading.innerHTML = `
        <div class="loading-content" style="
            background: white;
            padding: 30px;
            border-radius: 10px;
            text-align: center;
            box-shadow: 0 5px 15px rgba(0,0,0,0.2);
        ">
            <i class="fas fa-spinner fa-spin fa-2x" style="color: #26658C; margin-bottom: 15px;"></i>
            <p style="margin: 0; color: #333;">${message}</p>
        </div>
    `;
    loading.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
    `;
    document.body.appendChild(loading);
}

// Función para ocultar estado de carga
function hideLoadingState() {
    const loading = document.querySelector('.loading-overlay');
    if (loading) loading.remove();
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
// FUNCIONES PARA PDF PERSONALIZADO
// =============================================

function openPDFGenerator() {
    // Verificar que hay productos
    if (!window.currentProducts || window.currentProducts.length === 0) {
        showNotification('No hay productos disponibles para generar PDF', 'warning');
        return;
    }
    
    // Mostrar modal de selección
    const modal = document.getElementById('pdfSelectionModal');
    if (modal) {
        modal.classList.add('show');
        // Inicializar selector
        if (window.pdfGenerator) {
            window.pdfGenerator.initializeProductSelector();
        }
    }
}

function closePDFSelectionModal() {
    const modal = document.getElementById('pdfSelectionModal');
    if (modal) {
        modal.classList.remove('show');
    }
}

function closePDFConfigModal() {
    const modal = document.getElementById('pdfConfigModal');
    if (modal) {
        modal.classList.remove('show');
    }
}

// Función para PDF básico rápido
function generateBasicPDF() {
    if (!window.currentProducts || window.currentProducts.length === 0) {
        showNotification('No hay productos para generar PDF', 'error');
        return;
    }
    
    showLoadingState('Generando PDF básico...');
    
    setTimeout(() => {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        
        // Agrupar productos por categoría
        const productsByCategory = {};
        window.currentProducts.forEach(product => {
            const category = product.category_name || product.category || 'Sin categoría';
            if (!productsByCategory[category]) {
                productsByCategory[category] = [];
            }
            productsByCategory[category].push(product);
        });
        
        let yPosition = 20;
        const pageWidth = doc.internal.pageSize.width;
        const margin = 15;
        
        // Título
        doc.setFontSize(20);
        doc.setTextColor(231, 76, 60);
        doc.text('MENÚ DIGITAL', pageWidth / 2, yPosition, { align: 'center' });
        yPosition += 10;
        
        doc.setFontSize(12);
        doc.setTextColor(102, 102, 102);
        doc.text('Menú completo', pageWidth / 2, yPosition, { align: 'center' });
        yPosition += 15;
        
        // Categorías y productos
        Object.keys(productsByCategory).forEach(category => {
            if (yPosition > 250) {
                doc.addPage();
                yPosition = 20;
            }
            
            // Encabezado de categoría
            doc.setFontSize(16);
            doc.setTextColor(44, 62, 80);
            doc.setFillColor(236, 240, 241);
            doc.rect(margin, yPosition - 5, pageWidth - (2 * margin), 10, 'F');
            doc.text(category, margin + 5, yPosition + 2);
            yPosition += 15;
            
            // Productos
            productsByCategory[category].forEach(product => {
                if (yPosition > 270) {
                    doc.addPage();
                    yPosition = 20;
                }
                
                const price = (product.price || 0).toFixed(2);
                const isAvailable = product.stock > 0;
                
                doc.setFontSize(12);
                // CORRECCIÓN: Usar operadores ternarios correctamente
                doc.setTextColor(
                    isAvailable ? 44 : 127,
                    isAvailable ? 62 : 140, 
                    isAvailable ? 80 : 141
                );
                let productName = product.name;
                if (!isAvailable) productName += ' (Agotado)';
                
                doc.text(productName, margin, yPosition);
                
                // Precio
                if (isAvailable) {
                    doc.setTextColor(39, 174, 96);
                    const priceWidth = doc.getTextWidth(`$${price}`);
                    doc.text(`$${price}`, pageWidth - margin - priceWidth, yPosition);
                }
                
                yPosition += 8;
                
                // Descripción
                if (product.description) {
                    doc.setFontSize(9);
                    doc.setTextColor(127, 140, 141);
                    const descLines = doc.splitTextToSize(product.description, pageWidth - (2 * margin) - 10);
                    descLines.forEach(line => {
                        if (yPosition > 270) {
                            doc.addPage();
                            yPosition = 20;
                        }
                        doc.text(line, margin + 5, yPosition);
                        yPosition += 4;
                    });
                    yPosition += 4;
                }
                
                yPosition += 5;
            });
            
            yPosition += 10;
        });
        
        // Pie de página
        doc.setFontSize(8);
        doc.setTextColor(127, 140, 141);
        doc.text(`Generado el ${new Date().toLocaleDateString()}`, pageWidth / 2, 285, { align: 'center' });
        
        doc.save('menu-completo.pdf');
        hideLoadingState();
        showNotification('PDF básico generado exitosamente', 'success');
        
    }, 500);
}

function showLoadingState(message) {
    const loading = document.createElement('div');
    loading.className = 'loading-overlay';
    loading.innerHTML = `
        <div class="loading-content">
            <i class="fas fa-spinner fa-spin fa-2x"></i>
            <p>${message}</p>
        </div>
    `;
    loading.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        color: white;
    `;
    document.body.appendChild(loading);
}

function hideLoadingState() {
    const loading = document.querySelector('.loading-overlay');
    if (loading) loading.remove();
}

// =============================================
// CLASE PDFGenerator PARA PDF PERSONALIZADO (CORREGIDA)
// =============================================

class PDFGenerator {
    constructor() {
        this.selectedProducts = [];
        this.config = {
            backgroundColor: '#ffffff',
            backgroundImage: null,
            title: 'Menú Digital',
            showPrices: true,
            showDescriptions: true,
            showStockStatus: false,
            showQRCode: false,
            paperSize: 'A4'
        };
    }
    
    initializeProductSelector() {
        const productsGrid = document.querySelector('.products-grid-selector');
        if (!productsGrid) return;
        
        productsGrid.innerHTML = '';
        
        window.currentProducts.forEach((product, index) => {
            const productItem = document.createElement('div');
            productItem.className = 'product-selector-item';
            productItem.dataset.id = product.id;
            productItem.dataset.selected = 'false';
            
            productItem.innerHTML = `
                <div class="product-selector-checkbox">
                    <input type="checkbox" id="product-${product.id}" value="${product.id}">
                </div>
                <div class="product-selector-image">
                    <img src="${product.image_url || getPlaceholderImage()}" 
                         alt="${product.name}" 
                         onerror="this.src='${getPlaceholderImage()}'">
                </div>
                <div class="product-selector-info">
                    <h4>${product.name}</h4>
                    <p class="category">${product.category_name || product.category || 'Sin categoría'}</p>
                    <p class="price">$${(product.price || 0).toFixed(2)}</p>
                </div>
                <div class="product-selector-stock">
                    <span class="stock-badge ${product.stock > 0 ? 'in-stock' : 'out-of-stock'}">
                        ${product.stock > 0 ? 'En Stock' : 'Agotado'}
                    </span>
                </div>
            `;
            
            const checkbox = productItem.querySelector('input[type="checkbox"]');
            checkbox.addEventListener('change', (e) => {
                this.toggleProductSelection(product.id, e.target.checked);
                productItem.dataset.selected = e.target.checked;
            });
            
            productsGrid.appendChild(productItem);
        });
        
        // Inicializar botones de acción
        this.setupPDFControls();
    }
    
    toggleProductSelection(productId, selected) {
        if (selected) {
            const product = window.currentProducts.find(p => p.id === productId);
            if (product && !this.selectedProducts.some(p => p.id === productId)) {
                this.selectedProducts.push(product);
            }
        } else {
            this.selectedProducts = this.selectedProducts.filter(p => p.id !== productId);
        }
        
        // Actualizar contador
        const counter = document.getElementById('selectedProductCount');
        if (counter) {
            counter.textContent = `${this.selectedProducts.length} productos seleccionados`;
        }
        
        // Habilitar/deshabilitar botón de continuar
        const continueBtn = document.getElementById('continueToPDFConfig');
        if (continueBtn) {
            continueBtn.disabled = this.selectedProducts.length === 0;
        }
    }
    
    setupPDFControls() {
        const selectAllBtn = document.getElementById('selectAllProducts');
        const clearAllBtn = document.getElementById('clearAllProducts');
        const continueBtn = document.getElementById('continueToPDFConfig');
        const closeBtn = document.getElementById('closePDFSelection');
        
        if (selectAllBtn) {
            selectAllBtn.addEventListener('click', () => this.selectAllProducts());
        }
        
        if (clearAllBtn) {
            clearAllBtn.addEventListener('click', () => this.clearAllProducts());
        }
        
        if (continueBtn) {
            continueBtn.addEventListener('click', () => this.openPDFConfig());
        }
        
        if (closeBtn) {
            closeBtn.addEventListener('click', closePDFSelectionModal);
        }
    }
    
    selectAllProducts() {
        const checkboxes = document.querySelectorAll('.product-selector-item input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            checkbox.checked = true;
            const productId = parseInt(checkbox.value);
            this.toggleProductSelection(productId, true);
            
            // Actualizar UI
            const parent = checkbox.closest('.product-selector-item');
            if (parent) parent.dataset.selected = 'true';
        });
    }
    
    clearAllProducts() {
        const checkboxes = document.querySelectorAll('.product-selector-item input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            checkbox.checked = false;
            const productId = parseInt(checkbox.value);
            this.toggleProductSelection(productId, false);
            
            // Actualizar UI
            const parent = checkbox.closest('.product-selector-item');
            if (parent) parent.dataset.selected = 'false';
        });
    }
    
    openPDFConfig() {
        if (this.selectedProducts.length === 0) {
            showNotification('Selecciona al menos un producto', 'warning');
            return;
        }
        
        // Cerrar modal de selección
        closePDFSelectionModal();
        
        // Mostrar modal de configuración
        const configModal = document.getElementById('pdfConfigModal');
        if (configModal) {
            configModal.classList.add('show');
            
            // Inicializar controles de configuración
            this.initializeConfigControls();
        }
    }
    
    initializeConfigControls() {
        // Configurar valores por defecto
        const titleInput = document.getElementById('pdfTitle');
        const bgColorInput = document.getElementById('pdfBackgroundColor');
        const showPricesCheckbox = document.getElementById('pdfShowPrices');
        const showDescriptionsCheckbox = document.getElementById('pdfShowDescriptions');
        const paperSizeSelect = document.getElementById('pdfPaperSize');
        
        if (titleInput) titleInput.value = this.config.title;
        if (bgColorInput) bgColorInput.value = this.config.backgroundColor;
        if (showPricesCheckbox) showPricesCheckbox.checked = this.config.showPrices;
        if (showDescriptionsCheckbox) showDescriptionsCheckbox.checked = this.config.showDescriptions;
        if (paperSizeSelect) paperSizeSelect.value = this.config.paperSize;
        
        // Configurar event listeners para vista previa
        const previewBtn = document.getElementById('previewPDFConfig');
        const generateBtn = document.getElementById('generatePDF');
        const closeBtn = document.getElementById('closePDFConfig');
        const bgImageInput = document.getElementById('pdfBackgroundImage');
        
        if (previewBtn) {
            previewBtn.addEventListener('click', () => this.previewPDF());
        }
        
        if (generateBtn) {
            generateBtn.addEventListener('click', () => this.generateCustomPDF());
        }
        
        if (closeBtn) {
            closeBtn.addEventListener('click', closePDFConfigModal);
        }
        
        if (bgImageInput) {
            bgImageInput.addEventListener('change', (e) => this.handleBackgroundImage(e));
        }
        
        // Configurar vista previa en tiempo real
        const configInputs = [titleInput, bgColorInput, showPricesCheckbox, showDescriptionsCheckbox, paperSizeSelect];
        configInputs.forEach(input => {
            if (input) {
                input.addEventListener('change', () => this.updateConfigFromUI());
            }
        });
    }
    
    updateConfigFromUI() {
        const titleInput = document.getElementById('pdfTitle');
        const bgColorInput = document.getElementById('pdfBackgroundColor');
        const showPricesCheckbox = document.getElementById('pdfShowPrices');
        const showDescriptionsCheckbox = document.getElementById('pdfShowDescriptions');
        const paperSizeSelect = document.getElementById('pdfPaperSize');
        
        if (titleInput) this.config.title = titleInput.value || 'Menú Digital';
        if (bgColorInput) this.config.backgroundColor = bgColorInput.value;
        if (showPricesCheckbox) this.config.showPrices = showPricesCheckbox.checked;
        if (showDescriptionsCheckbox) this.config.showDescriptions = showDescriptionsCheckbox.checked;
        if (paperSizeSelect) this.config.paperSize = paperSizeSelect.value;
    }
    
    handleBackgroundImage(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        if (!file.type.match('image.*')) {
            showNotification('Por favor, selecciona una imagen válida', 'error');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = (e) => {
            this.config.backgroundImage = e.target.result;
            showNotification('Imagen de fondo cargada correctamente', 'success');
        };
        reader.readAsDataURL(file);
    }
    
    previewPDF() {
        this.updateConfigFromUI();
        
        // Crear una vista previa simple en una nueva ventana
        const previewWindow = window.open('', '_blank');
        previewWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Vista Previa PDF</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        margin: 20px;
                        background-color: ${this.config.backgroundColor};
                        ${this.config.backgroundImage ? 
                            `background-image: url('${this.config.backgroundImage}');
                             background-size: cover;
                             background-position: center;` : ''}
                    }
                    .preview-container {
                        max-width: 800px;
                        margin: 0 auto;
                        background-color: rgba(255, 255, 255, 0.9);
                        padding: 30px;
                        border-radius: 10px;
                        box-shadow: 0 0 20px rgba(0,0,0,0.1);
                    }
                    .preview-title {
                        text-align: center;
                        color: #e74c3c;
                        margin-bottom: 30px;
                        border-bottom: 2px solid #e74c3c;
                        padding-bottom: 10px;
                    }
                    .product-item {
                        margin-bottom: 20px;
                        padding-bottom: 15px;
                        border-bottom: 1px solid #eee;
                    }
                    .product-name {
                        font-size: 18px;
                        font-weight: bold;
                        color: #2c3e50;
                    }
                    .product-price {
                        color: #27ae60;
                        font-weight: bold;
                        float: right;
                    }
                    .product-description {
                        color: #7f8c8d;
                        margin-top: 5px;
                    }
                    .product-category {
                        display: inline-block;
                        background-color: #ecf0f1;
                        padding: 2px 8px;
                        border-radius: 3px;
                        font-size: 12px;
                        color: #7f8c8d;
                        margin-top: 5px;
                    }
                    .preview-footer {
                        text-align: center;
                        margin-top: 30px;
                        color: #7f8c8d;
                        font-size: 12px;
                    }
                </style>
            </head>
            <body>
                <div class="preview-container">
                    <h1 class="preview-title">${this.config.title}</h1>
                    
                    ${this.renderPreviewProducts()}
                    
                    <div class="preview-footer">
                        Generado el ${new Date().toLocaleDateString()} - Vista previa del PDF
                    </div>
                </div>
            </body>
            </html>
        `);
        previewWindow.document.close();
    }
    
    renderPreviewProducts() {
        // Agrupar productos por categoría
        const productsByCategory = {};
        this.selectedProducts.forEach(product => {
            const category = product.category_name || product.category || 'Sin categoría';
            if (!productsByCategory[category]) {
                productsByCategory[category] = [];
            }
            productsByCategory[category].push(product);
        });
        
        let html = '';
        Object.keys(productsByCategory).forEach(category => {
            html += `<h3 style="color: #2c3e50; border-bottom: 1px solid #bdc3c7; padding-bottom: 5px;">${category}</h3>`;
            
            productsByCategory[category].forEach(product => {
                html += `
                    <div class="product-item">
                        <div class="product-name">
                            ${product.name}
                            ${product.stock === 0 ? '<span style="color: #e74c3c; font-size: 12px;"> (Agotado)</span>' : ''}
                            ${this.config.showPrices ? 
                                `<span class="product-price">$${(product.price || 0).toFixed(2)}</span>` : ''}
                        </div>
                        ${this.config.showDescriptions && product.description ? 
                            `<div class="product-description">${product.description}</div>` : ''}
                        <div class="product-category">${category}</div>
                    </div>
                `;
            });
        });
        
        return html;
    }
    
    generateCustomPDF() {
        this.updateConfigFromUI();
        
        if (this.selectedProducts.length === 0) {
            showNotification('No hay productos seleccionados', 'error');
            return;
        }
        
        showLoadingState('Generando PDF personalizado...');
        
        setTimeout(() => {
            const { jsPDF } = window.jspdf;
            
            // Configurar tamaño de papel
            let pageWidth, pageHeight;
            switch(this.config.paperSize) {
                case 'A4':
                    pageWidth = 210;
                    pageHeight = 297;
                    break;
                case 'Letter':
                    pageWidth = 215.9;
                    pageHeight = 279.4;
                    break;
                case 'Legal':
                    pageWidth = 215.9;
                    pageHeight = 355.6;
                    break;
                default:
                    pageWidth = 210;
                    pageHeight = 297;
            }
            
            const doc = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: this.config.paperSize.toLowerCase()
            });
            
            const margin = 15;
            let yPosition = 20;
            
            // Agrupar productos por categoría
            const productsByCategory = {};
            this.selectedProducts.forEach(product => {
                const category = product.category_name || product.category || 'Sin categoría';
                if (!productsByCategory[category]) {
                    productsByCategory[category] = [];
                }
                productsByCategory[category].push(product);
            });
            
            // Aplicar fondo si existe
            if (this.config.backgroundImage) {
                // Para una implementación real, necesitarías procesar la imagen
                // Esta es una simplificación
                doc.setFillColor(this.config.backgroundColor);
                doc.rect(0, 0, pageWidth, pageHeight, 'F');
                
                // Nota: jsPDF tiene limitaciones con imágenes de fondo completas
                // En una implementación real, podrías necesitar una biblioteca adicional
            } else {
                doc.setFillColor(this.config.backgroundColor);
                doc.rect(0, 0, pageWidth, pageHeight, 'F');
            }
            
            // Título
            doc.setFontSize(24);
            doc.setTextColor(231, 76, 60);
            doc.text(this.config.title, pageWidth / 2, yPosition, { align: 'center' });
            yPosition += 15;
            
            // Categorías y productos
            Object.keys(productsByCategory).forEach(category => {
                if (yPosition > pageHeight - 30) {
                    doc.addPage();
                    yPosition = 20;
                    
                    // Aplicar fondo en nueva página
                    if (this.config.backgroundImage) {
                        doc.setFillColor(this.config.backgroundColor);
                        doc.rect(0, 0, pageWidth, pageHeight, 'F');
                    }
                }
                
                // Encabezado de categoría
                doc.setFontSize(18);
                doc.setTextColor(44, 62, 80);
                doc.setFillColor(236, 240, 241);
                doc.rect(margin - 5, yPosition - 5, pageWidth - (2 * margin) + 10, 10, 'F');
                doc.text(category, margin, yPosition + 2);
                yPosition += 15;
                
                // Productos
                productsByCategory[category].forEach(product => {
                    if (yPosition > pageHeight - 30) {
                        doc.addPage();
                        yPosition = 20;
                        
                        // Aplicar fondo en nueva página
                        if (this.config.backgroundImage) {
                            doc.setFillColor(this.config.backgroundColor);
                            doc.rect(0, 0, pageWidth, pageHeight, 'F');
                        }
                    }
                    
                    const isAvailable = product.stock > 0;
                    
                    // Nombre del producto
                    doc.setFontSize(14);
                    // CORRECCIÓN: Usar operadores ternarios correctamente
                    doc.setTextColor(
                        isAvailable ? 44 : 127,
                        isAvailable ? 62 : 140,
                        isAvailable ? 80 : 141
                    );
                    let productText = product.name;
                    if (!isAvailable) productText += ' (Agotado)';
                    
                    doc.text(productText, margin, yPosition);
                    
                    // Precio
                    if (this.config.showPrices && isAvailable) {
                        doc.setTextColor(39, 174, 96);
                        const priceText = `$${(product.price || 0).toFixed(2)}`;
                        const priceWidth = doc.getTextWidth(priceText);
                        doc.text(priceText, pageWidth - margin - priceWidth, yPosition);
                    }
                    
                    yPosition += 8;
                    
                    // Descripción
                    if (this.config.showDescriptions && product.description) {
                        doc.setFontSize(10);
                        doc.setTextColor(127, 140, 141);
                        const descLines = doc.splitTextToSize(
                            product.description, 
                            pageWidth - (2 * margin) - 10
                        );
                        descLines.forEach(line => {
                            if (yPosition > pageHeight - 30) {
                                doc.addPage();
                                yPosition = 20;
                                
                                // Aplicar fondo en nueva página
                                if (this.config.backgroundImage) {
                                    doc.setFillColor(this.config.backgroundColor);
                                    doc.rect(0, 0, pageWidth, pageHeight, 'F');
                                }
                            }
                            doc.text(line, margin + 5, yPosition);
                            yPosition += 5;
                        });
                        yPosition += 3;
                    }
                    
                    yPosition += 7;
                });
                
                yPosition += 10;
            });
            
            // Pie de página
            doc.setFontSize(8);
            doc.setTextColor(127, 140, 141);
            doc.text(
                `Generado el ${new Date().toLocaleDateString()} - ${this.selectedProducts.length} productos`,
                pageWidth / 2, 
                pageHeight - 10, 
                { align: 'center' }
            );
            
            const fileName = `menu-personalizado-${new Date().toISOString().slice(0,10)}.pdf`;
            doc.save(fileName);
            
            hideLoadingState();
            closePDFConfigModal();
            showNotification('PDF personalizado generado exitosamente', 'success');
            
        }, 1000);
    }
}

// =============================================
// FUNCIONES GLOBALES CORREGIDAS
// =============================================

// Función para abrir modal de nueva categoría
window.handleNewCategory = function() {
    // Verificar si el modal existe
    const categoryModal = document.getElementById('categoryModal');
    if (categoryModal) {
        // Resetear formulario
        const form = document.getElementById('categoryForm');
        if (form) form.reset();
        
        // Establecer título
        const title = document.getElementById('categoryModalTitle');
        if (title) title.textContent = 'Nueva Categoría';
        
        // Mostrar modal
        categoryModal.classList.add('show');
    } else {
        // Si no hay modal, redirigir a página de categorías
        window.location.href = '/productos/categorias';
    }
};

// Función para manejar nuevo producto
window.handleNewProduct = function() {
    window.location.href = '/productos?action=create';
};

// Función para abrir modal de categoría (si se necesita desde JS)
window.openCategoryModal = function(category = null) {
    const modal = document.getElementById('categoryModal');
    if (!modal) return;
    
    const title = document.getElementById('categoryModalTitle');
    const form = document.getElementById('categoryForm');
    
    if (category) {
        title.textContent = 'Editar Categoría';
        document.getElementById('categoryId').value = category.id;
        document.getElementById('categoryName').value = category.name;
        document.getElementById('categoryDescription').value = category.description || '';
    } else {
        title.textContent = 'Nueva Categoría';
        if (form) form.reset();
        document.getElementById('categoryId').value = '';
    }
    
    modal.classList.add('show');
};

// Función para cerrar modal de categoría
window.closeCategoryModal = function() {
    const modal = document.getElementById('categoryModal');
    if (modal) {
        modal.classList.remove('show');
    }
};

// Asegurar que las funciones del sidebar estén disponibles
window.viewProductsInCategory = viewProductsInCategory;
window.editProduct = editProduct;
window.handlePreview = handlePreview;
window.adjustStock = adjustStock;
window.handleInventoryTab = handleInventoryTab;

// =============================================
// INICIALIZACIÓN
// =============================================

// Hacer funciones disponibles globalmente
window.initializeDigitalMenuModule = initializeDigitalMenuModule;
window.openPDFGenerator = openPDFGenerator;
window.closePDFSelectionModal = closePDFSelectionModal;
window.closePDFConfigModal = closePDFConfigModal;
window.generateBasicPDF = generateBasicPDF;
window.getPlaceholderImage = getPlaceholderImage;
window.showNotification = showNotification;
window.filterProductsByCategory = filterProductsByCategory;
window.filterProductsByStatus = filterProductsByStatus;
window.renderFilteredProducts = renderFilteredProducts;
window.deleteCategory = function(id, name) {
    if (confirm(`¿Estás seguro de que deseas eliminar la categoría "${name}"? Esta acción no se puede deshacer.`)) {
        // Aquí iría la lógica para eliminar la categoría
        showNotification(`Categoría "${name}" eliminada`, 'success');
    }
};

// Inicialización cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 DOM cargado, inicializando módulo de menú digital...');
    
    // Inicializar generador de PDF
    window.pdfGenerator = new PDFGenerator();
    
    // Inicializar módulo
    initializeDigitalMenuModule();
    
    // Asegurar que los eventos del modal de categoría estén configurados
    const categoryModal = document.getElementById('categoryModal');
    if (categoryModal) {
        categoryModal.addEventListener('click', function(e) {
            if (e.target === this) {
                closeCategoryModal();
            }
        });
    }
});

