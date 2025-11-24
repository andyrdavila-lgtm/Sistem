// static/js/catalogo-digital.js

window.currentProducts = [];
window.currentCategories = [];
let eventListenersSetup = false;
let currentViewMode = 'grid'; // 'grid' o 'list'

// =============================================
// FUNCIONES DE INICIALIZACIÓN
// =============================================

function initializeDigitalCatalogModule() {
    console.log('🎬 Inicializando vista de catálogo digital...');
    showMainContent();
    setupEventListeners();
    loadProductsData();
    loadCategoriesData();
}

function showMainContent() {
    const content = document.querySelector('.dashboard-content');
    if (!content) return;
    
    content.innerHTML = `
        <!-- Cabecera del catálogo -->
        <div class="catalog-header">
            <h1 class="catalog-title">Catálogo Digital</h1>
            <p class="catalog-subtitle">Descubre nuestra selección exclusiva de productos</p>
        </div>
        
        <!-- Estadísticas -->
        <div class="module-stats">
            <div class="stat-card">
                <div class="stat-icon">
                    <i class="fas fa-box"></i>
                </div>
                <div class="stat-number" id="productos-en-catalogo">0</div>
                <div class="stat-label">Productos Totales</div>
                <div class="stat-subtext">En el catálogo</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">
                    <i class="fas fa-eye"></i>
                </div>
                <div class="stat-number" id="productos-disponibles">0</div>
                <div class="stat-label">Disponibles</div>
                <div class="stat-subtext">Con stock</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">
                    <i class="fas fa-tags"></i>
                </div>
                <div class="stat-number" id="categorias-totales">0</div>
                <div class="stat-label">Categorías</div>
                <div class="stat-subtext">Total categorías</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">
                    <i class="fas fa-star"></i>
                </div>
                <div class="stat-number" id="productos-destacados">0</div>
                <div class="stat-label">Destacados</div>
                <div class="stat-subtext">Productos populares</div>
            </div>
        </div>
        
        <!-- Controles del catálogo -->
        <div class="catalog-controls">
            <div class="catalog-filters">
                <div class="filter-group">
                    <label class="filter-label">Categoría</label>
                    <select id="filtro-categoria" class="filter-select">
                        <option value="">Todas las categorías</option>
                    </select>
                </div>
                <div class="filter-group">
                    <label class="filter-label">Estado</label>
                    <select id="filtro-estado" class="filter-select">
                        <option value="">Todos</option>
                        <option value="disponible">Disponible</option>
                        <option value="sin-stock">Sin Stock</option>
                        <option value="stock-bajo">Stock Bajo</option>
                    </select>
                </div>
                <div class="filter-group">
                    <label class="filter-label">Ordenar por</label>
                    <select id="filtro-orden" class="filter-select">
                        <option value="nombre">Nombre A-Z</option>
                        <option value="precio-asc">Precio: Menor a Mayor</option>
                        <option value="precio-desc">Precio: Mayor a Menor</option>
                        <option value="stock">Stock Disponible</option>
                    </select>
                </div>
                <div class="catalog-actions">
                    <div class="view-toggle">
                        <button class="view-toggle-btn active" data-view="grid" title="Vista de cuadrícula">
                            <i class="fas fa-th"></i>
                        </button>
                        <button class="view-toggle-btn" data-view="list" title="Vista de lista">
                            <i class="fas fa-list"></i>
                        </button>
                    </div>
                    <button class="catalog-action-btn primary" id="vista-previa">
                        <i class="fas fa-file-pdf"></i> Exportar PDF
                    </button>
                    <button class="catalog-action-btn secondary" id="gestionar-productos">
                        <i class="fas fa-cog"></i> Gestionar
                    </button>
                    <button class="catalog-action-btn secondary" id="verificar-imagenes">
                        <i class="fas fa-chart-bar"></i> Verificar Imágenes
                    </button>
                </div>
            </div>
        </div>
        
        <!-- Navegación por categorías -->
        <div class="category-navigation" id="category-navigation">
            <!-- Se cargarán dinámicamente -->
        </div>
        
        <!-- Vista de productos -->
        <div class="products-magazine-grid" id="products-container">
            <div class="empty-state">
                <i class="fas fa-spinner fa-spin"></i>
                <h3>Cargando productos...</h3>
            </div>
        </div>
    `;
    
    // Re-configurar event listeners
    eventListenersSetup = false;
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
            currentProducts = result.products || [];
            console.log(`✅ ${currentProducts.length} productos cargados`);
            renderCatalogProducts();
            updateStatsDisplay();
            updateCategoryFilter();
            updateSidebarCategories();
            updateCategoryNavigation();
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('❌ Error cargando productos:', error);
        showNotification('Error al cargar productos: ' + error.message, 'error');
        
        // Mostrar estado vacío
        currentProducts = [];
        renderCatalogProducts();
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
            currentCategories = result.categories || [];
            console.log(`✅ ${currentCategories.length} categorías cargadas`);
            updateCategoryFilter();
            updateSidebarCategories();
            updateCategoryNavigation();
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('❌ Error cargando categorías:', error);
        showNotification('Error al cargar categorías: ' + error.message, 'error');
        
        // Mostrar estado vacío
        currentCategories = [];
    }
}

// =============================================
// FUNCIONES DE FILTRADO Y ORDENAMIENTO (CORREGIDAS)
// =============================================

function applyFiltersAndSort() {
    console.log('🎛️ Aplicando filtros y ordenamiento...');
    
    let filteredProducts = [...currentProducts];
    
    // Obtener valores de filtros
    const categoryFilter = document.getElementById('filtro-categoria');
    const statusFilter = document.getElementById('filtro-estado');
    const orderFilter = document.getElementById('filtro-orden');
    
    const selectedCategory = categoryFilter ? categoryFilter.value : '';
    const selectedStatus = statusFilter ? statusFilter.value : '';
    const selectedOrder = orderFilter ? orderFilter.value : 'nombre';

    console.log('📊 Filtros aplicados:', {
        categoría: selectedCategory,
        estado: selectedStatus,
        orden: selectedOrder
    });

    // Aplicar filtro de categoría
    if (selectedCategory) {
        filteredProducts = filteredProducts.filter(product => {
            const productCategory = product.category_name || product.category;
            return productCategory === selectedCategory;
        });
        console.log(`📂 Productos después de filtrar por categoría "${selectedCategory}":`, filteredProducts.length);
    }

    // Aplicar filtro de estado
    if (selectedStatus) {
        switch (selectedStatus) {
            case 'disponible':
                filteredProducts = filteredProducts.filter(product => product.stock > 0);
                console.log(`✅ Productos disponibles:`, filteredProducts.length);
                break;
            case 'sin-stock':
                filteredProducts = filteredProducts.filter(product => product.stock === 0);
                console.log(`❌ Productos sin stock:`, filteredProducts.length);
                break;
            case 'stock-bajo':
                filteredProducts = filteredProducts.filter(product => 
                    product.stock > 0 && product.stock <= (product.min_stock || 5)
                );
                console.log(`⚠️ Productos con stock bajo:`, filteredProducts.length);
                break;
            default:
                console.log('📦 Mostrando todos los productos');
        }
    }

    // Aplicar ordenamiento
    console.log(`🔄 Ordenando por: ${selectedOrder}`);
    switch (selectedOrder) {
        case 'nombre':
            filteredProducts.sort((a, b) => a.name.localeCompare(b.name));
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
        default:
            // Orden por defecto: nombre A-Z
            filteredProducts.sort((a, b) => a.name.localeCompare(b.name));
    }

    console.log(`🎯 Productos finales después de filtros:`, filteredProducts.length);
    
    // Renderizar productos filtrados
    renderFilteredProducts(filteredProducts);
}

function renderFilteredProducts(filteredProducts) {
    const productsContainer = document.getElementById('products-container');
    if (!productsContainer) {
        console.error('❌ No se encontró el contenedor de productos');
        return;
    }
    
    console.log('🎨 Renderizando productos:', filteredProducts.length);
    
    productsContainer.innerHTML = '';
    
    if (filteredProducts.length === 0) {
        productsContainer.innerHTML = `
            <div class="catalog-empty-state">
                <div class="catalog-empty-icon">
                    <i class="fas fa-search"></i>
                </div>
                <h3 class="catalog-empty-title">No se encontraron productos</h3>
                <p class="catalog-empty-description">
                    No hay productos que coincidan con los filtros aplicados.
                    Intenta ajustar los criterios de búsqueda.
                </p>
                <button class="catalog-action-btn secondary" onclick="clearAllFilters()">
                    <i class="fas fa-times"></i> Limpiar Filtros
                </button>
            </div>
        `;
        return;
    }
    
    // Aplicar clase de modo de vista
    productsContainer.className = `products-magazine-grid ${currentViewMode === 'list' ? 'products-list-view' : ''}`;
    
    // Renderizar productos filtrados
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
    
    // Limpiar también la navegación por categorías
    document.querySelectorAll('.category-nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    // Activar el botón "Todas"
    const firstNavBtn = document.querySelector('.category-nav-btn');
    if (firstNavBtn) firstNavBtn.classList.add('active');
    
    applyFiltersAndSort();
}

function filterProductsByCategory(categoryName) {
    applyFiltersAndSort();
}

function filterProductsByStatus(status) {
    applyFiltersAndSort();
}

function sortProducts(order) {
    applyFiltersAndSort();
}

// =============================================
// RENDERIZADO DE DATOS
// =============================================

function renderCatalogProducts() {
    // Ahora simplemente aplicamos los filtros actuales
    applyFiltersAndSort();
}

function createCatalogProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-magazine-card';
    
    // Para la web, usar URL normal (más rápido) - NO Base64
    const imageUrl = getProductImageUrl(product, false); // ← false para web
    
    // Determinar badges basados en estado del producto
    const badges = [];
    if (product.stock === 0) {
        badges.push('<div class="magazine-badge badge-out-of-stock">Agotado</div>');
    } else if (product.stock <= (product.min_stock || 5)) {
        badges.push('<div class="magazine-badge badge-low-stock">Stock Bajo</div>');
    }
    
    // Agregar badge "Nuevo" para productos recientes (ejemplo: creados en los últimos 7 días)
    const createdDate = new Date(product.created_at || Date.now());
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    if (createdDate > weekAgo) {
        badges.push('<div class="magazine-badge badge-new">Nuevo</div>');
    }
    
    const displayPrice = product.price || 0;
    const categoryName = product.category_name || product.category || 'Sin categoría';
    const productId = product.id;
    const isAvailable = product.stock > 0;
    
    card.innerHTML = `
        <div class="product-magazine-image">
            <img src="${imageUrl}" alt="${product.name}" 
                 onerror="this.src='${getPlaceholderImage()}'"
                 style="max-width: 100%; height: auto;">
            <div class="product-magazine-badges">
                ${badges.join('')}
            </div>
        </div>
        <div class="product-magazine-content">
            <h3 class="product-magazine-name">${product.name}</h3>
            <p class="product-magazine-description">${product.description || 'Descripción no disponible'}</p>
            
            <div class="product-magazine-pricing">
                <span class="product-magazine-price">$${displayPrice.toFixed(2)}</span>
            </div>
            
            <div class="product-magazine-details">
                <span class="product-magazine-category">${categoryName}</span>
                <span class="product-magazine-id">#${productId}</span>
            </div>
            
            <div class="product-magazine-inventory">
                <div class="stock-indicator">
                    <div class="stock-dot ${isAvailable ? (product.stock <= (product.min_stock || 5) ? 'low-stock' : 'in-stock') : 'out-of-stock'}"></div>
                    <span class="stock-text">${isAvailable ? 'Disponible' : 'Agotado'}</span>
                </div>
                <span class="stock-count">${product.stock || 0} unidades</span>
            </div>
            
            <div class="product-magazine-actions">
                <button class="magazine-action-btn primary" onclick="editProduct(${productId})" title="Editar producto">
                    <i class="fas fa-edit"></i> Editar
                </button>
                <button class="magazine-action-btn secondary" onclick="adjustStock(${productId})" title="Ajustar stock">
                    <i class="fas fa-box"></i> Stock
                </button>
            </div>
        </div>
    `;
    
    return card;
}

function updateCategoryNavigation() {
    const navigationContainer = document.getElementById('category-navigation');
    if (!navigationContainer) return;
    
    navigationContainer.innerHTML = '';
    
    // Agregar botón "Todas"
    const allButton = document.createElement('button');
    allButton.className = 'category-nav-btn active';
    allButton.textContent = 'Todas';
    allButton.onclick = () => {
        // Remover clase activa de todos los botones
        document.querySelectorAll('.category-nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        allButton.classList.add('active');
        
        // Restablecer filtro
        const categoryFilter = document.getElementById('filtro-categoria');
        if (categoryFilter) {
            categoryFilter.value = '';
        }
        applyFiltersAndSort();
    };
    navigationContainer.appendChild(allButton);
    
    // Agregar botones para cada categoría
    currentCategories.forEach(category => {
        const categoryButton = document.createElement('button');
        categoryButton.className = 'category-nav-btn';
        categoryButton.textContent = category.name;
        categoryButton.onclick = () => {
            // Remover clase activa de todos los botones
            document.querySelectorAll('.category-nav-btn').forEach(btn => {
                btn.classList.remove('active');
            });
            categoryButton.classList.add('active');
            
            // Aplicar filtro
            const categoryFilter = document.getElementById('filtro-categoria');
            if (categoryFilter) {
                categoryFilter.value = category.name;
            }
            applyFiltersAndSort();
        };
        navigationContainer.appendChild(categoryButton);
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
    
    // Agregar categorías únicas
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

function updateStatsDisplay() {
    const totalProducts = currentProducts.length;
    const availableProducts = currentProducts.filter(product => product.stock > 0).length;
    const totalCategories = currentCategories.length;
    const featuredProducts = currentProducts.filter(product => 
        product.featured || product.stock > 10 // Ejemplo: productos con stock alto son "destacados"
    ).length;

    // Actualizar estadísticas principales
    const productosEnCatalogo = document.getElementById('productos-en-catalogo');
    const productosDisponibles = document.getElementById('productos-disponibles');
    const categoriasTotales = document.getElementById('categorias-totales');
    const productosDestacados = document.getElementById('productos-destacados');
    
    if (productosEnCatalogo) productosEnCatalogo.textContent = totalProducts;
    if (productosDisponibles) productosDisponibles.textContent = availableProducts;
    if (categoriasTotales) categoriasTotales.textContent = totalCategories;
    if (productosDestacados) productosDestacados.textContent = featuredProducts;

    // Actualizar sidebar stats
    const totalProductosElem = document.getElementById('total-productos');
    const categoriasActivasElem = document.getElementById('categorias-activas');
    const productosPopularesElem = document.getElementById('productos-populares');
    
    if (totalProductosElem) totalProductosElem.textContent = totalProducts;
    if (categoriasActivasElem) categoriasActivasElem.textContent = totalCategories;
    if (productosPopularesElem) productosPopularesElem.textContent = featuredProducts;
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
// FUNCIONES DE EVENT LISTENERS (ACTUALIZADAS)
// =============================================

function setupEventListeners() {
    if (eventListenersSetup) {
        console.log('🔧 Event listeners ya configurados, omitiendo...');
        return;
    }
    
    console.log('🔧 Configurando event listeners...');
    
    // Filtros - CORREGIDOS con delegación de eventos
    setTimeout(() => {
        const categoryFilter = document.getElementById('filtro-categoria');
        const statusFilter = document.getElementById('filtro-estado');
        const orderFilter = document.getElementById('filtro-orden');
        
        console.log('🔍 Buscando filtros...');
        console.log('Filtro categoría:', categoryFilter);
        console.log('Filtro estado:', statusFilter);
        console.log('Filtro orden:', orderFilter);
        
        if (categoryFilter) {
            console.log('✅ Configurando filtro categoría');
            categoryFilter.addEventListener('change', function() {
                console.log('🔄 Cambió filtro categoría:', this.value);
                applyFiltersAndSort();
            });
        }
        
        if (statusFilter) {
            console.log('✅ Configurando filtro estado');
            statusFilter.addEventListener('change', function() {
                console.log('🔄 Cambió filtro estado:', this.value);
                applyFiltersAndSort();
            });
        }
        
        if (orderFilter) {
            console.log('✅ Configurando filtro orden');
            orderFilter.addEventListener('change', function() {
                console.log('🔄 Cambió filtro orden:', this.value);
                applyFiltersAndSort();
            });
        }
        
        // Botones de vista
        const viewToggleButtons = document.querySelectorAll('.view-toggle-btn');
        viewToggleButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const view = e.target.closest('button').dataset.view;
                console.log('🔄 Cambiando vista a:', view);
                toggleViewMode(view);
            });
        });
        
        // Botones de acción
        const previewBtn = document.getElementById('vista-previa');
        if (previewBtn) {
            console.log('✅ Configurando botón vista previa');
            previewBtn.addEventListener('click', generateCatalogPDF);
        }
        
        const manageBtn = document.getElementById('gestionar-productos');
        if (manageBtn) {
            console.log('✅ Configurando botón gestionar productos');
            manageBtn.addEventListener('click', handleInventoryTab);
        }

        const salesBtn = document.getElementById('ventas-btn');
        if (salesBtn) {
            console.log('✅ Configurando botón ventas');
            salesBtn.addEventListener('click', handleSalesTab);
        }

        // Botón de verificar imágenes
        const verifyImagesBtn = document.getElementById('verificar-imagenes');
        if (verifyImagesBtn) {
            console.log('✅ Configurando botón verificar imágenes');
            verifyImagesBtn.addEventListener('click', checkImageStatus);
        }
        
        eventListenersSetup = true;
        console.log('🎯 Event listeners configurados correctamente');
        
    }, 500); // Pequeño delay para asegurar que el DOM esté listo
}

function toggleViewMode(mode) {
    if (mode === currentViewMode) return;
    
    console.log('👁️ Cambiando modo de vista a:', mode);
    currentViewMode = mode;
    
    // Actualizar botones de vista
    const viewToggleButtons = document.querySelectorAll('.view-toggle-btn');
    viewToggleButtons.forEach(button => {
        if (button.dataset.view === mode) {
            button.classList.add('active');
        } else {
            button.classList.remove('active');
        }
    });
    
    // Re-renderizar productos
    applyFiltersAndSort(); // Usar applyFiltersAndSort en lugar de renderCatalogProducts
}

// =============================================
// FUNCIONES DE GENERACIÓN DE PDF (SOLUCIÓN MEJORADA)
// =============================================

async function generateCatalogPDF() {
    try {
        showNotification('Generando PDF, por favor espere...', 'info');
        
        // Verificar que hay productos
        if (!window.currentProducts || window.currentProducts.length === 0) {
            showNotification('No hay productos para generar el PDF', 'error');
            return;
        }
        
        // Usar la nueva función mejorada que convierte imágenes a base64
        await generatePDFWithImages();
        
    } catch (error) {
        console.error('❌ Error generando PDF:', error);
        showNotification('Error al generar PDF: ' + error.message, 'error');
    }
}

async function generatePDFWithImages() {
    try {
        showNotification('Descargando imágenes y generando PDF...', 'info');
        
        // Verificar que las librerías estén disponibles
        if (typeof jspdf === 'undefined') {
            showNotification('Error: Librería PDF no cargada', 'error');
            return;
        }

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        
        let yPosition = 20;
        const pageWidth = pdf.internal.pageSize.width;
        const margin = 20;
        const contentWidth = pageWidth - (2 * margin);

        // Agregar título
        pdf.setFontSize(28);
        pdf.setTextColor(231, 76, 60);
        pdf.text('CATÁLOGO DIGITAL', pageWidth / 2, yPosition, { align: 'center' });
        
        pdf.setFontSize(12);
        pdf.setTextColor(102, 102, 102);
        yPosition += 10;
        pdf.text('Descubre nuestra selección exclusiva de productos', pageWidth / 2, yPosition, { align: 'center' });
        
        yPosition += 20;

        // Agrupar productos por categoría
        const productsByCategory = {};
        window.currentProducts.forEach(product => {
            const category = product.category_name || product.category || 'Sin categoría';
            if (!productsByCategory[category]) {
                productsByCategory[category] = [];
            }
            productsByCategory[category].push(product);
        });

        // Procesar cada categoría
        const categories = Object.keys(productsByCategory);
        
        for (let categoryIndex = 0; categoryIndex < categories.length; categoryIndex++) {
            const category = categories[categoryIndex];
            const products = productsByCategory[category];

            // Verificar si necesitamos nueva página
            if (yPosition > 250) {
                pdf.addPage();
                yPosition = 20;
            }

            // Encabezado de categoría
            pdf.setFontSize(18);
            pdf.setTextColor(44, 62, 80);
            pdf.setDrawColor(52, 152, 219);
            pdf.setLineWidth(1);
            pdf.line(margin, yPosition, pageWidth - margin, yPosition);
            yPosition += 5;
            pdf.text(category.toUpperCase(), margin, yPosition);
            yPosition += 15;

            // Procesar cada producto en la categoría
            for (let productIndex = 0; productIndex < products.length; productIndex++) {
                const product = products[productIndex];
                
                // Verificar si necesitamos nueva página
                if (yPosition > 200) {
                    pdf.addPage();
                    yPosition = 20;
                }

                const price = (product.price || 0).toFixed(2);
                const isAvailable = product.stock > 0;
                
                try {
                    // ✅ CAMBIO CLAVE: Usar Base64 si está disponible, sin conversión
                    let imageData;
                    
                    if (product.image_base64) {
                        // Ya tenemos Base64, usarlo directamente
                        console.log(`✅ Usando Base64 directo para: ${product.name}`);
                        imageData = product.image_base64;
                    } else {
                        // Fallback: descargar y convertir URL
                        console.log(`⚠️ Convirtiendo URL a Base64 para: ${product.name}`);
                        imageData = await downloadImageToBase64(product.image_url);
                    }
                    
                    // Agregar imagen al PDF
                    const imageWidth = 40;
                    const imageHeight = 40;
                    pdf.addImage(imageData, 'JPEG', margin, yPosition, imageWidth, imageHeight);
                    
                    // Información del producto al lado de la imagen
                    const textX = margin + imageWidth + 10;
                    const textWidth = contentWidth - imageWidth - 10;

                    // Nombre del producto
                    pdf.setFontSize(12);
                    pdf.setTextColor(44, 62, 80);
                    let productName = product.name;
                    if (!isAvailable) {
                        productName += ' (Agotado)';
                    }
                    const productNameLines = pdf.splitTextToSize(productName, textWidth);
                    pdf.text(productNameLines, textX, yPosition + 5);

                    // Descripción (si existe)
                    if (product.description) {
                        pdf.setFontSize(8);
                        pdf.setTextColor(127, 140, 141);
                        const descriptionLines = pdf.splitTextToSize(product.description, textWidth);
                        pdf.text(descriptionLines, textX, yPosition + 15);
                    }

                    // Precio
                    pdf.setFontSize(10);
                    pdf.setTextColor(39, 174, 96);
                    const priceText = `$${price}`;
                    pdf.text(priceText, textX, yPosition + 35);

                    yPosition += 50;
                } catch (error) {
                    console.error(`Error procesando producto ${product.name}:`, error);
                    // Continuar con el siguiente producto
                    yPosition += 45;
                }

                // Línea separadora entre productos
                pdf.setDrawColor(200, 200, 200);
                pdf.setLineWidth(0.2);
                pdf.line(margin, yPosition - 5, pageWidth - margin, yPosition - 5);
            }
            
            yPosition += 10;
        }

        // Pie de página
        pdf.setFontSize(10);
        pdf.setTextColor(127, 140, 141);
        pdf.text('Catálogo Digital Generado Automáticamente', pageWidth / 2, 280, { align: 'center' });
        pdf.text(`© ${new Date().getFullYear()} - Todos los derechos reservados`, pageWidth / 2, 285, { align: 'center' });

        // Descargar PDF
        pdf.save(`catalogo-digital-${new Date().toISOString().split('T')[0]}.pdf`);
        
        showNotification('PDF generado exitosamente con todas las imágenes', 'success');
        
    } catch (error) {
        console.error('❌ Error generando PDF:', error);
        showNotification('Error al generar PDF: ' + error.message, 'error');
    }
}

// Función mejorada para descargar imagen y convertir a base64
async function downloadImageToBase64(url) {
    // Si ya es base64, devolver directamente
    if (url && url.startsWith('data:')) {
        return url;
    }
    
    // Si no hay URL, usar placeholder
    if (!url) {
        return getPlaceholderImage();
    }
    
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        
        // Timeout de seguridad
        const timeout = setTimeout(() => {
            resolve(getPlaceholderImage());
        }, 10000);
        
        img.onload = function() {
            clearTimeout(timeout);
            try {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = img.naturalWidth;
                canvas.height = img.naturalHeight;
                ctx.drawImage(img, 0, 0);
                
                // Convertir a base64 con calidad optimizada
                const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                resolve(dataUrl);
            } catch (error) {
                console.error('Error en conversión de imagen:', error);
                resolve(getPlaceholderImage());
            }
        };
        
        img.onerror = function() {
            clearTimeout(timeout);
            console.warn('Error cargando imagen:', url);
            resolve(getPlaceholderImage());
        };
        
        // Intentar cargar la imagen
        img.src = url;
        
        // Si la imagen está en caché, puede cargarse inmediatamente
        if (img.complete) {
            img.onload();
        }
    });
}

// =============================================
// FUNCIÓN PARA VISTA DE IMPRESIÓN MEJORADA
// =============================================

async function openPrintPreviewModal() {
    try {
        showNotification('Preparando vista de impresión...', 'info');
        
        // Crear modal para vista previa
        const modal = document.createElement('div');
        modal.id = 'print-preview-modal';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.9);
            z-index: 10000;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 20px;
            box-sizing: border-box;
        `;
        
        const content = document.createElement('div');
        content.style.cssText = `
            background: white;
            border-radius: 8px;
            width: 100%;
            max-width: 210mm;
            height: 100%;
            max-height: 297mm;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        `;
        
        const header = document.createElement('div');
        header.style.cssText = `
            padding: 20px;
            background: #f8f9fa;
            border-bottom: 1px solid #dee2e6;
            display: flex;
            justify-content: space-between;
            align-items: center;
        `;
        header.innerHTML = `
            <h3 style="margin: 0; color: #333;">Vista Previa de Impresión</h3>
            <div>
                <button id="print-btn" style="margin-right: 10px; padding: 10px 20px; background: #28a745; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">
                    <i class="fas fa-print"></i> Imprimir
                </button>
                <button id="close-print-preview" style="padding: 10px 20px; background: #dc3545; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">
                    <i class="fas fa-times"></i> Cerrar
                </button>
            </div>
        `;
        
        const previewContent = document.createElement('div');
        previewContent.style.cssText = `
            flex: 1;
            overflow: auto;
            padding: 20px;
            background: white;
        `;
        
        // Mostrar mensaje de carga
        previewContent.innerHTML = `
            <div style="text-align: center; padding: 50px;">
                <i class="fas fa-spinner fa-spin fa-2x" style="color: #007bff;"></i>
                <p style="margin-top: 20px; color: #666;">Cargando imágenes y preparando vista previa...</p>
            </div>
        `;
        
        content.appendChild(header);
        content.appendChild(previewContent);
        modal.appendChild(content);
        document.body.appendChild(modal);
        
        // Generar contenido con imágenes
        setTimeout(async () => {
            try {
                const catalogHTML = await generatePrintableCatalogHTML();
                previewContent.innerHTML = catalogHTML;
                
                // Configurar estilos de impresión
                const style = document.createElement('style');
                style.textContent = `
                    @media print {
                        body { margin: 0; padding: 0; }
                        .print-page { 
                            page-break-after: always; 
                            width: 210mm; 
                            min-height: 297mm; 
                            padding: 20mm; 
                            box-sizing: border-box;
                        }
                        @page {
                            size: A4;
                            margin: 20mm;
                        }
                    }
                `;
                previewContent.appendChild(style);
                
            } catch (error) {
                console.error('Error generando vista previa:', error);
                previewContent.innerHTML = `
                    <div style="text-align: center; padding: 50px; color: #dc3545;">
                        <i class="fas fa-exclamation-triangle fa-2x"></i>
                        <p style="margin-top: 20px;">Error al generar la vista previa: ${error.message}</p>
                    </div>
                `;
            }
        }, 100);
        
        // Event listeners
        document.getElementById('print-btn').addEventListener('click', () => {
            const printContent = previewContent.innerHTML;
            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Catálogo Digital - Impresión</title>
                    <style>
                        body { 
                            margin: 0; 
                            padding: 20mm; 
                            font-family: Arial, sans-serif;
                            color: #333;
                        }
                        @page {
                            size: A4;
                            margin: 20mm;
                        }
                        .print-product-card {
                            page-break-inside: avoid;
                        }
                    </style>
                </head>
                <body>
                    ${printContent}
                </body>
                </html>
            `);
            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        });
        
        document.getElementById('close-print-preview').addEventListener('click', () => {
            document.body.removeChild(modal);
        });
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        });
        
    } catch (error) {
        console.error('❌ Error en vista de impresión:', error);
        showNotification('Error al preparar la vista de impresión: ' + error.message, 'error');
    }
}

// Función para generar HTML imprimible con imágenes en base64
async function generatePrintableCatalogHTML() {
    if (!window.currentProducts || window.currentProducts.length === 0) {
        return '<div style="text-align: center; padding: 50px; color: #666;">No hay productos para mostrar</div>';
    }
    
    // Agrupar productos por categoría
    const productsByCategory = {};
    window.currentProducts.forEach(product => {
        const category = product.category_name || product.category || 'Sin categoría';
        if (!productsByCategory[category]) {
            productsByCategory[category] = [];
        }
        productsByCategory[category].push(product);
    });
    
    let html = `
        <div style="font-family: 'Georgia', 'Times New Roman', serif; color: #333;">
            <div style="text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 3px solid #e74c3c;">
                <h1 style="color: #e74c3c; margin: 0; font-size: 32px; font-weight: bold;">CATÁLOGO DIGITAL</h1>
                <p style="color: #666; margin: 10px 0; font-size: 16px; font-style: italic;">
                    Descubre nuestra selección exclusiva de productos
                </p>
                <p style="color: #999; margin: 5px 0; font-size: 14px;">
                    Generado el ${new Date().toLocaleDateString('es-ES', { 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                    })}
                </p>
            </div>
    `;
    
    // Procesar cada categoría
    const categories = Object.keys(productsByCategory);
    
    for (let categoryIndex = 0; categoryIndex < categories.length; categoryIndex++) {
        const category = categories[categoryIndex];
        const products = productsByCategory[category];
        
        html += `
            <div style="margin-bottom: 30px;">
                <h2 style="color: #2c3e50; font-size: 20px; border-bottom: 2px solid #3498db; padding-bottom: 8px; margin-bottom: 15px; text-transform: uppercase;">
                    ${category}
                </h2>
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 15px;">
        `;
        
        // Procesar cada producto en la categoría
        for (let productIndex = 0; productIndex < products.length; productIndex++) {
            const product = products[productIndex];
            const price = (product.price || 0).toFixed(2);
            const isAvailable = product.stock > 0;
            
            try {
                // ✅ CAMBIO CLAVE: Priorizar Base64 para impresión
                let imageData;
                
                if (product.image_base64) {
                    imageData = product.image_base64;
                    console.log(`✅ Usando Base64 para impresión: ${product.name}`);
                } else {
                    imageData = await downloadImageToBase64(product.image_url);
                    console.log(`⚠️ Convirtiendo URL para impresión: ${product.name}`);
                }
                
                html += `
                    <div class="print-product-card" style="background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); page-break-inside: avoid;">
                        <div style="height: 120px; overflow: hidden; background: #f8f9fa; display: flex; align-items: center; justify-content: center;">
                            <img src="${imageData}" alt="${product.name}" 
                                 style="max-width: 100%; max-height: 100%; object-fit: contain;"
                                 onerror="this.src='${getPlaceholderImage()}'">
                        </div>
                        <div style="padding: 10px;">
                            <h3 style="font-size: 12px; font-weight: bold; margin: 0 0 5px 0; color: #2c3e50; line-height: 1.3;">
                                ${product.name}
                            </h3>
                            <div style="font-weight: bold; color: #27ae60; font-size: 14px; margin: 5px 0;">
                                $${price}
                            </div>
                            <p style="font-size: 10px; color: #7f8c8d; margin: 0;">
                                ${isAvailable ? 'Disponible' : 'Agotado'}
                            </p>
                        </div>
                    </div>
                `;
            } catch (error) {
                console.error(`Error procesando producto ${product.name}:`, error);
                // Continuar con el siguiente producto
            }
        }
        
        html += `
                </div>
            </div>
        `;
    }
    
    html += `
            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #bdc3c7; color: #7f8c8d; font-size: 12px;">
                <p>Catálogo Digital Generado Automáticamente</p>
                <p>© ${new Date().getFullYear()} - Todos los derechos reservados</p>
            </div>
        </div>
    `;
    
    return html;
}

// =============================================
// FUNCIONES UTILITARIAS PARA IMÁGENES
// =============================================

function getPlaceholderImage() {
    // PNG base64 de 1x1 píxel transparente como fallback
    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
}

function getProductImageUrl(product, useBase64 = false) {
    // PRIORIDAD 1: Si se solicita Base64 explícitamente y está disponible
    if (useBase64 && product.image_base64) {
        console.log('📸 Usando imagen Base64 para:', product.name);
        return product.image_base64;
    }
    
    // PRIORIDAD 2: Base64 disponible (para PDF o cuando se prefiera)
    if (product.image_base64) {
        return product.image_base64;
    }
    
    // PRIORIDAD 3: URL que ya es Base64
    if (product.image_url && product.image_url.startsWith('data:')) {
        return product.image_url;
    }
    
    // PRIORIDAD 4: URL normal
    if (product.image_url) {
        return product.image_url;
    }
    
    // PRIORIDAD 5: Fallback a placeholder
    console.log('⚠️ Usando placeholder para:', product.name);
    return getPlaceholderImage();
}

// =============================================
// FUNCIONES DE DIAGNÓSTICO DE IMÁGENES
// =============================================

// Función para verificar estado de imágenes
function checkImageStatus() {
    console.log('🔍 Diagnóstico de imágenes híbridas:');
    
    if (!window.currentProducts || window.currentProducts.length === 0) {
        showNotification('No hay productos cargados', 'warning');
        return;
    }
    
    const totalProducts = window.currentProducts.length;
    const withBase64 = window.currentProducts.filter(p => p.image_base64).length;
    const withUrl = window.currentProducts.filter(p => p.image_url && !p.image_url.startsWith('data:')).length;
    const withDataUrl = window.currentProducts.filter(p => p.image_url && p.image_url.startsWith('data:')).length;
    const withoutImages = window.currentProducts.filter(p => !p.image_url && !p.image_base64).length;
    
    console.log(`📊 Total productos: ${totalProducts}`);
    console.log(`✅ Con Base64: ${withBase64} (${((withBase64/totalProducts)*100).toFixed(1)}%)`);
    console.log(`🔗 Con URL: ${withUrl} (${((withUrl/totalProducts)*100).toFixed(1)}%)`);
    console.log(`🖼️ Con Data URL: ${withDataUrl}`);
    console.log(`❌ Sin imágenes: ${withoutImages} (${((withoutImages/totalProducts)*100).toFixed(1)}%)`);
    
    // Mostrar en interfaz
    showNotification(
        `Estado imágenes: ${withBase64}/${totalProducts} con Base64 (${((withBase64/totalProducts)*100).toFixed(1)}%)`,
        'info'
    );
    
    // Mostrar detalles en consola para productos problemáticos
    if (withoutImages > 0) {
        console.log('❌ Productos sin imágenes:');
        window.currentProducts
            .filter(p => !p.image_url && !p.image_base64)
            .forEach(p => console.log(`   - ${p.name} (ID: ${p.id})`));
    }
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
    generateCatalogPDF();
}

function handleSalesTab() {
    window.location.href = '/ventascat';
}

function handleMenuTab() {
    window.location.href = '/menu-digital';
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
window.handleMenuTab = handleMenuTab;
window.generateCatalogPDF = generateCatalogPDF;
window.generatePDFWithImages = generatePDFWithImages;
window.openPrintPreviewModal = openPrintPreviewModal;
window.downloadImageToBase64 = downloadImageToBase64;
window.checkImageStatus = checkImageStatus;
window.applyFiltersAndSort = applyFiltersAndSort;
window.clearAllFilters = clearAllFilters;
window.filterProductsByCategory = filterProductsByCategory;
window.filterProductsByStatus = filterProductsByStatus;
window.sortProducts = sortProducts;

// Inicialización cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 DOM cargado, inicializando módulo de catálogo digital...');
    
    // Cargar librerías necesarias para PDF si no están disponibles
    if (typeof html2canvas === 'undefined') {
        console.log('📚 Cargando html2canvas...');
        const script1 = document.createElement('script');
        script1.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
        script1.onload = initializeDigitalCatalogModule;
        document.head.appendChild(script1);
        
        const script2 = document.createElement('script');
        script2.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
        script2.onload = initializeDigitalCatalogModule;
        document.head.appendChild(script2);
    } else {
        initializeDigitalCatalogModule();
    }
});
