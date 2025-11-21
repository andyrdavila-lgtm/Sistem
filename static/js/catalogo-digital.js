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
// RENDERIZADO DE DATOS
// =============================================

function renderCatalogProducts() {
    const productsContainer = document.getElementById('products-container');
    if (!productsContainer) return;
    
    productsContainer.innerHTML = '';
    
    if (currentProducts.length === 0) {
        productsContainer.innerHTML = `
            <div class="catalog-empty-state">
                <div class="catalog-empty-icon">
                    <i class="fas fa-book-open"></i>
                </div>
                <h3 class="catalog-empty-title">No hay productos en el catálogo</h3>
                <p class="catalog-empty-description">
                    Agrega productos para comenzar a construir tu catálogo digital.
                    Los clientes podrán verlos en un diseño atractivo estilo revista.
                </p>
                <button class="catalog-action-btn primary" onclick="handleNewProduct()">
                    <i class="fas fa-plus"></i> Crear Primer Producto
                </button>
            </div>
        `;
        return;
    }
    
    // Aplicar clase de modo de vista
    productsContainer.className = `products-magazine-grid ${currentViewMode === 'list' ? 'products-list-view' : ''}`;
    
    // Agrupar productos por categoría si no hay filtro activo
    const categoryFilter = document.getElementById('filtro-categoria');
    const selectedCategory = categoryFilter ? categoryFilter.value : '';
    
    if (!selectedCategory) {
        // Mostrar todos los productos
        currentProducts.forEach(product => {
            const productCard = createCatalogProductCard(product);
            productsContainer.appendChild(productCard);
        });
    } else {
        // Filtrar por categoría seleccionada
        const filteredProducts = currentProducts.filter(product => 
            (product.category_name === selectedCategory) || 
            (product.category === selectedCategory)
        );
        
        if (filteredProducts.length === 0) {
            productsContainer.innerHTML = `
                <div class="catalog-empty-state">
                    <i class="fas fa-search"></i>
                    <h3 class="catalog-empty-title">No hay productos en esta categoría</h3>
                    <p class="catalog-empty-description">
                        No se encontraron productos en la categoría "${selectedCategory}".
                        Intenta con otra categoría o agrega productos a esta categoría.
                    </p>
                </div>
            `;
        } else {
            filteredProducts.forEach(product => {
                const productCard = createCatalogProductCard(product);
                productsContainer.appendChild(productCard);
            });
        }
    }
}

function createCatalogProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-magazine-card';
    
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
    
    // Usar imagen base64 para mejor compatibilidad con PDF
    const imageUrl = getProductImageUrl(product);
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
        renderCatalogProducts();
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
            renderCatalogProducts();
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

function filterProductsByCategory(categoryName) {
    renderCatalogProducts(); // La función render ya maneja el filtrado
}

function filterProductsByStatus(status) {
    // Esta función se manejará en el event listener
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
        statusFilter.addEventListener('change', (e) => {
            // Esta funcionalidad se implementará en una versión futura
            showNotification('Filtro por estado aún no implementado', 'info');
        });
    }
    
    const orderFilter = document.getElementById('filtro-orden');
    if (orderFilter) {
        console.log('✅ Encontrado filtro orden');
        orderFilter.addEventListener('change', (e) => {
            // Esta funcionalidad se implementará en una versión futura
            showNotification('Ordenamiento aún no implementado', 'info');
        });
    }
    
    // Botones de vista
    const viewToggleButtons = document.querySelectorAll('.view-toggle-btn');
    viewToggleButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            const view = e.target.closest('button').dataset.view;
            toggleViewMode(view);
        });
    });
    
    // Botones de acción
    const previewBtn = document.getElementById('vista-previa');
    if (previewBtn) {
        console.log('✅ Encontrado botón vista previa');
        previewBtn.addEventListener('click', generateCatalogPDF);
    }
    const salesBtn = document.getElementById('ventas-btn');
    if (salesBtn) {
        salesBtn.addEventListener('click', handleSalesTab);
    }
    
    const manageBtn = document.getElementById('gestionar-productos');
    if (manageBtn) {
        console.log('✅ Encontrado botón gestionar productos');
        manageBtn.addEventListener('click', handleInventoryTab);
    }
    
    eventListenersSetup = true;
    console.log('🎯 Event listeners configurados correctamente');
}

function toggleViewMode(mode) {
    if (mode === currentViewMode) return;
    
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
    renderCatalogProducts();
}

// =============================================
// FUNCIONES DE GENERACIÓN DE PDF (SOLUCIÓN COMPLETA)
// =============================================

async function generateCatalogPDF() {
    try {
        showNotification('Generando PDF, por favor espere...', 'info');
        
        // Verificar que las librerías estén disponibles
        if (typeof html2canvas === 'undefined' || typeof jspdf === 'undefined') {
            showNotification('Error: Librerías PDF no cargadas', 'error');
            return;
        }
        
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        
        // Obtener el contenedor de productos
        const productsContainer = document.getElementById('products-container');
        
        if (!productsContainer) {
            showNotification('No se encontró el contenedor de productos', 'error');
            return;
        }
        
        // Crear un contenedor temporal para el PDF
        const pdfContainer = document.createElement('div');
        pdfContainer.style.cssText = `
            position: fixed;
            left: -10000px;
            top: 0;
            width: 210mm;
            padding: 20px;
            background: white;
            z-index: -1000;
            font-family: Arial, sans-serif;
        `;
        
        // Clonar el contenido con estilos
        const contentClone = productsContainer.cloneNode(true);
        
        // Aplicar estilos específicos para PDF
        contentClone.style.width = '100%';
        contentClone.style.padding = '0';
        contentClone.style.margin = '0';
        
        // Asegurar que las imágenes tengan tamaño fijo para PDF
        const images = contentClone.querySelectorAll('img');
        images.forEach(img => {
            img.style.maxWidth = '100%';
            img.style.height = 'auto';
            img.style.display = 'block';
        });
        
        pdfContainer.appendChild(contentClone);
        document.body.appendChild(pdfContainer);
        
        // Esperar a que las imágenes se carguen
        await preloadImagesInElement(pdfContainer);
        
        // Usar html2canvas para capturar el contenido
        const canvas = await html2canvas(pdfContainer, {
            scale: 2,
            useCORS: true,
            allowTaint: false,
            logging: false,
            backgroundColor: '#ffffff'
        });
        
        const imgData = canvas.toDataURL('image/jpeg', 0.9);
        
        // Calcular dimensiones para el PDF
        const imgWidth = 190; // Ancho en mm (con márgenes)
        const pageHeight = 280; // Altura en mm (con márgenes)
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight;
        let position = 10; // Margen superior
        
        // Agregar título
        pdf.setFontSize(20);
        pdf.setTextColor(40, 40, 40);
        pdf.text('Catálogo Digital', 105, 15, { align: 'center' });
        
        pdf.setFontSize(12);
        pdf.setTextColor(100, 100, 100);
        pdf.text(`Generado el ${new Date().toLocaleDateString()}`, 105, 22, { align: 'center' });
        
        position = 30; // Empezar después del título
        
        // Agregar primera página de contenido
        pdf.addImage(imgData, 'JPEG', 10, position, imgWidth, imgHeight);
        heightLeft -= (pageHeight - position);
        
        // Agregar páginas adicionales si es necesario
        let pageCount = 1;
        while (heightLeft >= 0 && pageCount < 10) { // Límite de 10 páginas por seguridad
            position = heightLeft - imgHeight;
            if (position < 0) {
                position = 10; // Reset para nueva página
            }
            
            pdf.addPage();
            pageCount++;
            pdf.addImage(imgData, 'JPEG', 10, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
        }
        
        // Agregar pie de página
        const totalPages = pdf.internal.getNumberOfPages();
        for (let i = 1; i <= totalPages; i++) {
            pdf.setPage(i);
            pdf.setFontSize(10);
            pdf.setTextColor(150, 150, 150);
            pdf.text(`Página ${i} de ${totalPages}`, 105, 287, { align: 'center' });
        }
        
        // Descargar PDF
        pdf.save(`catalogo-digital-${new Date().toISOString().split('T')[0]}.pdf`);
        
        // Limpiar
        document.body.removeChild(pdfContainer);
        
        showNotification('PDF generado exitosamente', 'success');
        
    } catch (error) {
        console.error('❌ Error generando PDF:', error);
        showNotification('Error al generar PDF: ' + error.message, 'error');
    }
}

async function preloadImagesInElement(element) {
    const images = element.querySelectorAll('img');
    const promises = Array.from(images).map(img => {
        return new Promise((resolve) => {
            // Si la imagen ya está en base64, se carga inmediatamente
            if (img.src.startsWith('data:')) {
                resolve();
                return;
            }
            
            // Si es una URL externa, intentar cargarla
            const tempImg = new Image();
            tempImg.crossOrigin = 'Anonymous';
            tempImg.onload = () => {
                // Convertir a base64
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = tempImg.naturalWidth;
                canvas.height = tempImg.naturalHeight;
                ctx.drawImage(tempImg, 0, 0);
                
                try {
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                    img.src = dataUrl;
                } catch (e) {
                    // Si falla la conversión, usar placeholder
                    img.src = getPlaceholderImage();
                }
                resolve();
            };
            tempImg.onerror = () => {
                // Si hay error, usar placeholder base64
                img.src = getPlaceholderImage();
                resolve();
            };
            tempImg.src = img.src;
        });
    });
    
    await Promise.all(promises);
    // Esperar un poco más para asegurar la renderización
    await new Promise(resolve => setTimeout(resolve, 1000));
}

// =============================================
// FUNCIONES UTILITARIAS PARA IMÁGENES
// =============================================

function getPlaceholderImage() {
    // PNG base64 de 1x1 píxel transparente como fallback
    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
}

function getProductImageUrl(product) {
    // Priorizar imágenes base64 para mejor compatibilidad con PDF
    if (product.image_url && product.image_url.startsWith('data:')) {
        return product.image_url;
    }
    
    // Si hay URL de imagen, usarla (se convertirá a base64 después)
    if (product.image_url) {
        return product.image_url;
    }
    
    // Fallback a placeholder
    return getPlaceholderImage();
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