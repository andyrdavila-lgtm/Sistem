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
    
    // Esperar a que el DOM esté completamente listo
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            setupDigitalCatalog();
        });
    } else {
        // Usar setTimeout para asegurar que el DOM esté listo
        setTimeout(setupDigitalCatalog, 100);
    }
}

function setupDigitalCatalog() {
    console.log('🔧 Configurando catálogo digital...');
    
    // Verificar que los elementos críticos existan
    const criticalElements = [
        'filtro-categoria',
        'filtro-estado', 
        'filtro-orden',
        'products-container'
    ];
    
    let allElementsExist = true;
    criticalElements.forEach(id => {
        if (!document.getElementById(id)) {
            console.error(`❌ Elemento crítico no encontrado: ${id}`);
            allElementsExist = false;
        }
    });
    
    if (!allElementsExist) {
        console.log('🔄 Reintentando configuración en 500ms...');
        setTimeout(setupDigitalCatalog, 500);
        return;
    }
    
    console.log('✅ Todos los elementos críticos encontrados');
    setupEventListeners();
    loadProductsData();
    loadCategoriesData();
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
// FUNCIONES DE FILTRADO Y ORDENAMIENTO
// ============================================= 
function applyFiltersAndSort() {
    console.log('🎛️ Aplicando filtros y ordenamiento...');
    
    // Verificar que hay productos cargados
    if (!window.currentProducts || window.currentProducts.length === 0) {
        console.log('📭 No hay productos para filtrar');
        renderFilteredProducts([]);
        return;
    }
    
    let filteredProducts = [...window.currentProducts];

    // Obtener valores de filtros con verificación de existencia
    const categoryFilter = document.getElementById('filtro-categoria');
    const statusFilter = document.getElementById('filtro-estado');
    const orderFilter = document.getElementById('filtro-orden');

    if (!categoryFilter || !statusFilter || !orderFilter) {
        console.error('❌ Filtros no encontrados en el DOM');
        renderFilteredProducts(filteredProducts);
        return;
    }

    const selectedCategory = categoryFilter.value || '';
    const selectedStatus = statusFilter.value || '';
    const selectedOrder = orderFilter.value || 'nombre';

    console.log('📊 Filtros aplicados:', {
        categoría: selectedCategory || 'todas',
        estado: selectedStatus || 'todos',
        orden: selectedOrder
    });

    // 1. FILTRO DE CATEGORÍA
    if (selectedCategory) {
        const beforeCount = filteredProducts.length;
        filteredProducts = filteredProducts.filter(product => {
            const productCategory = product.category_name || product.category || '';
            return productCategory === selectedCategory;
        });
        console.log(`📂 Filtro categoría "${selectedCategory}": ${beforeCount} → ${filteredProducts.length} productos`);
    }

    // 2. FILTRO DE ESTADO
    if (selectedStatus) {
        const beforeCount = filteredProducts.length;
        switch (selectedStatus) {
            case 'disponible':
                filteredProducts = filteredProducts.filter(p => {
                    const stock = parseInt(p.stock) || 0;
                    return stock > 0;
                });
                console.log(`✅ Filtro "disponible": ${beforeCount} → ${filteredProducts.length} productos`);
                break;
            case 'sin-stock':
                filteredProducts = filteredProducts.filter(p => {
                    const stock = parseInt(p.stock) || 0;
                    return stock === 0;
                });
                console.log(`❌ Filtro "sin-stock": ${beforeCount} → ${filteredProducts.length} productos`);
                break;
            case 'stock-bajo':
                filteredProducts = filteredProducts.filter(p => {
                    const stock = parseInt(p.stock) || 0;
                    const minStock = parseInt(p.min_stock) || 5;
                    return stock > 0 && stock <= minStock;
                });
                console.log(`⚠️ Filtro "stock-bajo": ${beforeCount} → ${filteredProducts.length} productos`);
                break;
        }
    }

    // 3. ORDENAMIENTO
    console.log(`🔄 Ordenando por: ${selectedOrder}`);
    switch (selectedOrder) {
        case 'nombre':
            filteredProducts.sort((a, b) => {
                const nameA = (a.name || '').toLowerCase();
                const nameB = (b.name || '').toLowerCase();
                return nameA.localeCompare(nameB);
            });
            console.log('✅ Ordenado por nombre A-Z');
            break;
        case 'precio-asc':
            filteredProducts.sort((a, b) => {
                const priceA = parseFloat(a.price) || 0;
                const priceB = parseFloat(b.price) || 0;
                return priceA - priceB;
            });
            console.log('✅ Ordenado por precio ascendente');
            break;
        case 'precio-desc':
            filteredProducts.sort((a, b) => {
                const priceA = parseFloat(a.price) || 0;
                const priceB = parseFloat(b.price) || 0;
                return priceB - priceA;
            });
            console.log('✅ Ordenado por precio descendente');
            break;
        case 'stock':
            filteredProducts.sort((a, b) => {
                const stockA = parseInt(a.stock) || 0;
                const stockB = parseInt(b.stock) || 0;
                return stockB - stockA;
            });
            console.log('✅ Ordenado por stock');
            break;
    }

    console.log(`🎯 Total productos después de filtros: ${filteredProducts.length}`);
    renderFilteredProducts(filteredProducts);
}

function renderFilteredProducts(filteredProducts) {
    const productsContainer = document.getElementById('products-container');
    if (!productsContainer) {
        console.error('❌ No se encontró el contenedor de productos');
        return;
    }

    console.log(`🎨 Renderizando ${filteredProducts.length} productos...`);
    productsContainer.innerHTML = '';

    if (filteredProducts.length === 0) {
        productsContainer.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 60px 20px;">
                <i class="fas fa-box-open" style="font-size: 64px; color: #bdc3c7; margin-bottom: 20px;"></i>
                <h3 style="color: #7f8c8d; margin-bottom: 10px;">No se encontraron productos</h3>
                <p style="color: #95a5a6; margin-bottom: 20px;">No hay productos que coincidan con los filtros aplicados.</p>
                <button onclick="clearAllFilters()" class="catalog-action-btn primary">
                    <i class="fas fa-redo"></i> Limpiar Filtros
                </button>
            </div>
        `;
        return;
    }

    // Mantener la clase del contenedor
    productsContainer.className = `products-magazine-grid ${currentViewMode === 'list' ? 'products-list-view' : ''}`;

    // Renderizar productos
    filteredProducts.forEach((product, index) => {
        const productCard = createCatalogProductCard(product);
        productsContainer.appendChild(productCard);
    });

    console.log('✅ Renderizado completado');
}

function clearAllFilters() {
    console.log('🧹 Limpiando todos los filtros...');

    const categoryFilter = document.getElementById('filtro-categoria');
    const statusFilter = document.getElementById('filtro-estado');
    const orderFilter = document.getElementById('filtro-orden');

    if (categoryFilter) {
        categoryFilter.value = '';
        console.log('  ✓ Filtro categoría limpiado');
    }
    if (statusFilter) {
        statusFilter.value = '';
        console.log('  ✓ Filtro estado limpiado');
    }
    if (orderFilter) {
        orderFilter.value = 'nombre';
        console.log('  ✓ Filtro orden restaurado a "nombre"');
    }

    // Resetear navegación de categorías
    document.querySelectorAll('.category-nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    const firstNavBtn = document.querySelector('.category-nav-btn');
    if (firstNavBtn) {
        firstNavBtn.classList.add('active');
        console.log('  ✓ Navegación de categorías reseteada');
    }

    applyFiltersAndSort();
    showNotification('Filtros limpiados correctamente', 'success');
}

// ============================================= 
// FUNCIONES DE EVENT LISTENERS - CORREGIDAS
// ============================================= 
function setupEventListeners() {
    if (eventListenersSetup) {
        console.log('🔧 Event listeners ya configurados');
        return;
    }

    console.log('🔧 Configurando event listeners...');

    // Configurar listeners con verificación de existencia
    const setupListeners = () => {
        // FILTRO DE CATEGORÍA
        const categoryFilter = document.getElementById('filtro-categoria');
        if (categoryFilter && !categoryFilter.hasListener) {
            categoryFilter.addEventListener('change', function() {
                console.log('🔄 Evento: Filtro categoría cambió a:', this.value);
                applyFiltersAndSort();
            });
            categoryFilter.hasListener = true;
            console.log('✅ Listener configurado: filtro-categoria');
        }

        // FILTRO DE ESTADO
        const statusFilter = document.getElementById('filtro-estado');
        if (statusFilter && !statusFilter.hasListener) {
            statusFilter.addEventListener('change', function() {
                console.log('🔄 Evento: Filtro estado cambió a:', this.value);
                applyFiltersAndSort();
            });
            statusFilter.hasListener = true;
            console.log('✅ Listener configurado: filtro-estado');
        }

        // FILTRO DE ORDEN
        const orderFilter = document.getElementById('filtro-orden');
        if (orderFilter && !orderFilter.hasListener) {
            orderFilter.addEventListener('change', function() {
                console.log('🔄 Evento: Filtro orden cambió a:', this.value);
                applyFiltersAndSort();
            });
            orderFilter.hasListener = true;
            console.log('✅ Listener configurado: filtro-orden');
        }

        // BOTONES DE VISTA
        const viewToggleButtons = document.querySelectorAll('.view-toggle-btn');
        if (viewToggleButtons.length > 0) {
            viewToggleButtons.forEach(button => {
                if (!button.hasListener) {
                    button.addEventListener('click', function() {
                        const view = this.getAttribute('data-view');
                        console.log('🔄 Evento: Cambio de vista a:', view);
                        toggleViewMode(view);
                    });
                    button.hasListener = true;
                }
            });
            console.log(`✅ Listeners configurados: ${viewToggleButtons.length} botones de vista`);
        }

        // BOTÓN EXPORTAR PDF
        const pdfBtn = document.getElementById('vista-previa');
        if (pdfBtn && !pdfBtn.hasListener) {
            pdfBtn.addEventListener('click', function() {
                console.log('🔄 Evento: Botón exportar PDF');
                if (typeof openPreviewModal === 'function') {
                    openPreviewModal();
                } else {
                    console.warn('⚠️ openPreviewModal no está definida');
                }
            });
            pdfBtn.hasListener = true;
            console.log('✅ Listener configurado: vista-previa');
        }

        // BOTÓN GESTIONAR
        const manageBtn = document.getElementById('gestionar-productos');
        if (manageBtn && !manageBtn.hasListener) {
            manageBtn.addEventListener('click', function() {
                console.log('🔄 Evento: Botón gestionar');
                window.location.href = '/productos';
            });
            manageBtn.hasListener = true;
            console.log('✅ Listener configurado: gestionar-productos');
        }

        // BOTÓN VENTAS
        const salesBtn = document.getElementById('ventas-btn');
        if (salesBtn && !salesBtn.hasListener) {
            salesBtn.addEventListener('click', function() {
                console.log('🔄 Evento: Botón ventas');
                window.location.href = '/ventascat';
            });
            salesBtn.hasListener = true;
            console.log('✅ Listener configurado: ventas-btn');
        }

        // Verificar si todos los listeners están configurados
        const criticalListeners = [
            categoryFilter, statusFilter, orderFilter, 
            pdfBtn, manageBtn, salesBtn
        ];
        
        const allListenersSet = criticalListeners.every(element => 
            element && element.hasListener
        );

        if (allListenersSet && viewToggleButtons.length > 0) {
            eventListenersSetup = true;
            console.log('🎯 Todos los event listeners configurados correctamente');
        } else {
            console.log('🔄 Faltan algunos listeners, reintentando...');
            setTimeout(setupListeners, 100);
        }
    };

    // Iniciar configuración de listeners
    setupListeners();
}

function toggleViewMode(mode) {
    if (mode === currentViewMode) {
        console.log('👁️ Vista ya está en modo:', mode);
        return;
    }

    console.log('👁️ Cambiando modo de vista a:', mode);
    currentViewMode = mode;

    // Actualizar botones de vista
    const viewToggleButtons = document.querySelectorAll('.view-toggle-btn');
    viewToggleButtons.forEach(button => {
        if (button.getAttribute('data-view') === mode) {
            button.classList.add('active');
        } else {
            button.classList.remove('active');
        }
    });

    // Re-renderizar productos con nueva vista
    applyFiltersAndSort();
    showNotification(`Vista cambiada a: ${mode === 'grid' ? 'cuadrícula' : 'lista'}`, 'success');
}

// ============================================= 
// RENDERIZADO DE PRODUCTOS
// ============================================= 
function createCatalogProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-magazine-card';

    const imageUrl = getProductImageUrl(product, false);
    const badges = [];

    // Badges de estado
    const stock = parseInt(product.stock) || 0;
    const minStock = parseInt(product.min_stock) || 5;

    if (stock === 0) {
        badges.push('<span class="product-badge badge-agotado" style="background: #e74c3c;">Agotado</span>');
    } else if (stock <= minStock) {
        badges.push('<span class="product-badge badge-stock-bajo" style="background: #f39c12;">Stock Bajo</span>');
    }

    // Badge de nuevo
    const createdDate = new Date(product.created_at || Date.now());
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    if (createdDate > weekAgo) {
        badges.push('<span class="product-badge badge-nuevo" style="background: #3498db;">Nuevo</span>');
    }

    const displayPrice = parseFloat(product.price) || 0;
    const categoryName = product.category_name || product.category || 'Sin categoría';
    const productId = product.id;
    const isAvailable = stock > 0;

    card.innerHTML = `
        <div class="product-image-container" style="position: relative; height: 250px; overflow: hidden; border-radius: 8px 8px 0 0;">
            <img src="${secHtml(imageUrl)}" alt="${secHtml(product.name)}" class="product-image" loading="lazy" 
                 style="width: 100%; height: 100%; object-fit: cover;">
            <div class="product-badges" style="position: absolute; top: 10px; right: 10px; display: flex; flex-direction: column; gap: 5px;">
                ${secHtml(badges.join(''))}
            </div>
        </div>
        <div class="product-info" style="padding: 20px;">
            <h3 class="product-name" style="margin: 0 0 10px 0; font-size: 18px; color: #2c3e50; font-weight: 600;">
                ${secHtml(product.name)}
            </h3>
            <p class="product-description" style="margin: 0 0 15px 0; color: #7f8c8d; font-size: 14px; line-height: 1.5;">
                ${secHtml(product.description) || 'Descripción no disponible'}
            </p>
            <div class="product-price" style="font-size: 24px; color: #27ae60; font-weight: bold; margin-bottom: 10px;">
                $${displayPrice.toFixed(2)}
            </div>
            <div class="product-meta" style="display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 12px; color: #95a5a6;">
                <span class="product-category"><i class="fas fa-tag"></i> ${secHtml(categoryName)}</span>
                <span class="product-id">#${secHtml(productId)}</span>
            </div>
            <div class="product-stock" style="display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-top: 1px solid #ecf0f1;">
                <span class="stock-label" style="font-weight: 600; color: ${isAvailable ? '#27ae60' : '#e74c3c'};">
                    ${isAvailable ? '✓ Disponible' : '✗ Agotado'}
                </span>
                <span class="stock-quantity" style="color: #7f8c8d; font-size: 14px;">
                    ${secHtml(stock)} unidades
                </span>
            </div>
            <button onclick="adjustStock(${secArg(productId)})" class="btn-adjust-stock" 
                    style="width: 100%; padding: 10px; margin-top: 10px; background: #3498db; color: white; border: none; border-radius: 5px; cursor: pointer; font-size: 14px; transition: background 0.3s;">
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
    if (!categoryFilter) {
        console.warn('⚠️ No se encontró filtro-categoria');
        return;
    }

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

    // Agregar opciones ordenadas
    Array.from(categoryNames).sort().forEach(catName => {
        const option = document.createElement('option');
        option.value = catName;
        option.textContent = catName;
        categoryFilter.appendChild(option);
    });

    // Restaurar selección si existe
    if (currentValue && categoryNames.has(currentValue)) {
        categoryFilter.value = currentValue;
    }

    console.log(`✅ Filtro de categorías actualizado: ${categoryNames.size} categorías`);
}

function updateCategoryNavigation() {
    const navigationContainer = document.getElementById('category-navigation');
    if (!navigationContainer) {
        console.warn('⚠️ No se encontró category-navigation');
        return;
    }

    navigationContainer.innerHTML = '';

    // Botón "Todas"
    const allButton = document.createElement('button');
    allButton.className = 'category-nav-btn active';
    allButton.textContent = 'Todas';
    allButton.onclick = () => {
        console.log('🔄 Click en categoría: Todas');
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
            console.log('🔄 Click en categoría:', category.name);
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

    console.log(`✅ Navegación de categorías actualizada: ${window.currentCategories.length + 1} botones`);
}

function updateStatsDisplay() {
    const totalProducts = window.currentProducts.length;
    const availableProducts = window.currentProducts.filter(p => (parseInt(p.stock) || 0) > 0).length;
    const totalCategories = window.currentCategories.length;
    const featuredProducts = window.currentProducts.filter(p => p.featured || (parseInt(p.stock) || 0) > 10).length;

    const stats = {
        'productos-en-catalogo': totalProducts,
        'productos-disponibles': availableProducts,
        'categorias-totales': totalCategories,
        'productos-destacados': featuredProducts
    };

    Object.entries(stats).forEach(([id, value]) => {
        const elem = document.getElementById(id);
        if (elem) {
            elem.textContent = value;
        }
    });

    console.log('✅ Estadísticas actualizadas:', stats);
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
            <div style="text-align: center; padding: 10px; color: #95a5a6;">
                <p style="margin: 0;">No hay categorías</p>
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
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px;">
                <strong style="color: #2c3e50;">${secHtml(category.name)}</strong>
                <span style="font-size: 0.9em; color: #7f8c8d;">
                    ${secHtml(productCount)} producto${productCount !== 1 ? 's' : ''}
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

    console.log('✅ Sidebar de categorías actualizado');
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
    
    return 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="300"%3E%3Crect fill="%23ecf0f1" width="400" height="300"/%3E%3Ctext fill="%2395a5a6" font-family="Arial" font-size="24" x="50%25" y="50%25" text-anchor="middle" dy=".3em"%3ESin imagen%3C/text%3E%3C/svg%3E';
}

function showNotification(message, type = 'info') {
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
        'success': '#27ae60',
        'error': '#e74c3c',
        'warning': '#f39c12',
        'info': '#3498db'
    };

    notification.innerHTML = `
        <i class="fas fa-${secHtml(icons[type]) || 'info-circle'}"></i>
        <span>${secHtml(message)}</span>
    `;
    
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 8px;
        background: ${colors[type] || colors.info};
        color: white;
        z-index: 10000;
        font-weight: 500;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        display: flex;
        align-items: center;
        gap: 10px;
        animation: slideIn 0.3s ease-out;
    `;

    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOut {
            from { transform: translateX(0); opacity: 1; }
            to { transform: translateX(100%); opacity: 0; }
        }
    `;
    document.head.appendChild(style);

    document.body.appendChild(notification);

    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideOut 0.3s ease-out';
            setTimeout(() => notification.remove(), 300);
        }
    }, 4000);
}

// ============================================= 
// FUNCIONES GLOBALES
// ============================================= 
window.initializeDigitalCatalogModule = initializeDigitalCatalogModule;
window.applyFiltersAndSort = applyFiltersAndSort;
window.clearAllFilters = clearAllFilters;
window.loadProductsData = loadProductsData;
window.loadCategoriesData = loadCategoriesData;
window.adjustStock = function(productId) {
    window.location.href = `/productos?adjust_stock=${productId}`;
};
window.handleInventoryTab = function() {
    window.location.href = '/productos';
};

// ============================================= 
// INICIALIZACIÓN AUTOMÁTICA
// ============================================= 
// Inicializar cuando el script se carga
initializeDigitalCatalogModule();
