// static/js/sales.js - VERSIÓN CORREGIDA (EXCLUYE MATERIA PRIMA)

// Estado global de la aplicación
let currentSalesState = {
    categories: [],
    products: [],
    currentOrder: {
        items: [],
        total: 0,
        customer: {},
        paymentMethod: ''
    },
    orders: [],
    selectedCategory: null,
    stats: {
        totalSales: 0,
        activeOrders: 0,
        todayRevenue: 0,
        totalOrders: 0,
        totalRevenue: 0,
        avgOrderValue: 0
    }
};

// Control de inicialización
let isModuleInitialized = false;
let initializationAttempts = 0;
const MAX_INITIALIZATION_ATTEMPTS = 5;

// =============================================
// FUNCIÓN AUXILIAR PARA EXCLUIR MATERIA PRIMA
// =============================================
function isMateriaPrimaCategory(categoryName) {
    if (!categoryName) return false;
    // Normalizar: minúsculas, eliminar acentos
    const normalized = categoryName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    // Detecta "materia prima", "materia-prima", "materiaprima"
    return normalized.includes('materia prima') || 
           normalized.includes('materia-prima') || 
           normalized === 'materiaprima';
}

// =============================================
// INICIALIZACIÓN
// =============================================
function initializeSalesModule() {
    if (isModuleInitialized) {
        console.log('✅ Módulo de ventas ya inicializado');
        return;
    }

    console.log('🚀 Inicializando módulo de ventas...');
    initializationAttempts++;

    if (!isSalesModuleAvailable()) {
        if (initializationAttempts < MAX_INITIALIZATION_ATTEMPTS) {
            console.log(`⏳ Módulo no disponible, reintentando... (${initializationAttempts}/${MAX_INITIALIZATION_ATTEMPTS})`);
            setTimeout(initializeSalesModule, 1000);
            return;
        } else {
            console.error('❌ Módulo de ventas no disponible después de múltiples intentos');
            showNotification('Error: Módulo de ventas no disponible', 'error');
            return;
        }
    }

    try {
        setupEventListeners();
        setupTableDeleteEvents();
        loadInitialData();
        isModuleInitialized = true;
        console.log('✅ Módulo de ventas inicializado correctamente');
    } catch (error) {
        console.error('❌ Error en inicialización:', error);
        showNotification('Error al inicializar módulo de ventas', 'error');
    }
}

function isSalesModuleAvailable() {
    const essentialElements = [
        'categories-grid',
        'products-grid',
        'order-items-list',
        'order-total'
    ];
    const missingElements = essentialElements.filter(id => !document.getElementById(id));
    if (missingElements.length > 0) {
        console.log('❌ Elementos faltantes:', missingElements);
        return false;
    }
    return true;
}

function setupEventListeners() {
    console.log('🔧 Configurando event listeners...');
    const orderForm = document.getElementById('order-form');
    if (orderForm) orderForm.addEventListener('submit', handleOrderSubmit);

    const searchInput = document.getElementById('search-products');
    if (searchInput) searchInput.addEventListener('input', handleProductSearch);

    const tabs = document.querySelectorAll('.dashboard-tabs .tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            const tabId = e.target.getAttribute('data-tab') || e.target.closest('.tab').getAttribute('data-tab');
            if (tabId) showTab(tabId);
        });
    });
    console.log('✅ Event listeners configurados');
}

// =============================================
// API CALL
// =============================================
async function apiCall(url, options = {}) {
    try {
        console.log(`📡 API Call: ${url}`);
        const response = await fetch(url, {
            headers: { 'Content-Type': 'application/json', ...options.headers },
            ...options
        });
        const isOptionalEndpoint = url.includes('/api/debug/') || url.includes('/api/sales/stats');
        if (!response.ok) {
            if (response.status === 404 && isOptionalEndpoint) {
                console.log(`ℹ️ Endpoint opcional no encontrado: ${url}`);
                return { success: false, message: 'Endpoint no disponible' };
            }
            const errorText = await response.text();
            throw new Error(`Error HTTP ${response.status}: ${errorText}`);
        }
        const result = await response.json();
        if (!result.success && !isOptionalEndpoint) throw new Error(result.message || 'Error en la respuesta del servidor');
        return result;
    } catch (error) {
        console.error(`❌ Error en API call ${url}:`, error);
        const isOptionalEndpoint = url.includes('/api/debug/') || url.includes('/api/sales/stats');
        if (isOptionalEndpoint) return { success: false, message: 'Endpoint no disponible' };
        if (error.message.includes('500')) showNotification('Error del servidor. Verifica que el backend esté funcionando.', 'error');
        else if (error.message.includes('404')) showNotification('Recurso no encontrado en el servidor', 'error');
        else if (error.message.includes('NetworkError') || error.message.includes('Failed to fetch')) showNotification('Error de conexión. Verifica que el servidor esté activo.', 'error');
        else showNotification('Error de comunicación: ' + error.message, 'error');
        throw error;
    }
}

async function initializeSalesTables() {
    try {
        console.log('🔧 Inicializando tablas de ventas...');
        const result = await apiCall('/api/debug/create-sales-tables', { method: 'POST' });
        if (result.success) console.log('✅ Tablas de ventas inicializadas');
        else console.log('ℹ️ Tablas ya existen o no se pudieron crear');
        return result;
    } catch (error) {
        console.log('ℹ️ Tablas ya existen o no se pudieron crear. Continuando...');
        return { success: false, message: error.message };
    }
}

// =============================================
// CARGA DE DATOS (CON EXCLUSIÓN DE MATERIA PRIMA)
// =============================================
async function loadInitialData() {
    try {
        console.log('📥 Cargando datos iniciales...');
        showLoadingState();
        await getAuthenticatedClientId();
        await initializeSalesTables();

        const results = await Promise.allSettled([
            loadCategories().catch(error => { console.error('Error cargando categorías:', error); return []; }),
            loadProducts().catch(error => { console.error('Error cargando productos:', error); return []; }),
            loadOrdersFromBackend().catch(error => { console.error('Error cargando órdenes:', error); return []; })
        ]);
        console.log('📊 Resultados de carga:', {
            categorías: results[0].status,
            productos: results[1].status,
            órdenes: results[2].status
        });
        await loadSalesStats();
        hideLoadingState();
        renderSalesInterface();
        console.log('✅ Datos iniciales cargados correctamente');
    } catch (error) {
        console.error('❌ Error crítico en loadInitialData:', error);
        showNotification('Error crítico al cargar datos iniciales', 'error');
        hideLoadingState();
        renderSalesInterface();
    }
}

async function loadCategories() {
    try {
        console.log('📂 Cargando categorías desde API...');
        const result = await apiCall('/api/products/categories');
        if (result && Array.isArray(result.categories)) {
            // Excluir cualquier variante de "Materia Prima"
            currentSalesState.categories = result.categories.filter(cat => !isMateriaPrimaCategory(cat.name));
            console.log(`✅ ${currentSalesState.categories.length} categorías cargadas (materia prima excluida)`);
        } else {
            console.warn('⚠️ Respuesta de categorías inválida, usando array vacío');
            currentSalesState.categories = [];
        }
        return currentSalesState.categories;
    } catch (error) {
        console.error('❌ Error cargando categorías:', error);
        currentSalesState.categories = [];
        throw error;
    }
}

async function loadProducts() {
    try {
        console.log('📦 Cargando productos desde API...');
        const result = await apiCall('/api/products');
        if (result && Array.isArray(result.products)) {
            // Excluir productos cuya categoría sea materia prima
            currentSalesState.products = result.products.filter(product => {
                const categoryName = product.category_name || product.category || '';
                return !isMateriaPrimaCategory(categoryName);
            });
            console.log(`✅ ${currentSalesState.products.length} productos cargados (materias primas excluidas)`);
        } else {
            console.warn('⚠️ Respuesta de productos inválida, usando array vacío');
            currentSalesState.products = [];
        }
        return currentSalesState.products;
    } catch (error) {
        console.error('❌ Error cargando productos:', error);
        currentSalesState.products = [];
        throw error;
    }
}

async function loadOrdersFromBackend() {
    try {
        console.log('📋 Cargando órdenes desde API...');
        const result = await apiCall('/api/orders');
        if (result && Array.isArray(result.orders)) {
            currentSalesState.orders = result.orders;
            console.log(`✅ ${currentSalesState.orders.length} órdenes cargadas desde API`);
            debugCurrentOrders();
        } else {
            console.warn('⚠️ Respuesta de órdenes inválida, usando array vacío');
            currentSalesState.orders = [];
        }
        return currentSalesState.orders;
    } catch (error) {
        console.error('❌ Error cargando órdenes:', error);
        currentSalesState.orders = [];
        throw error;
    }
}

function debugCurrentOrders() {
    console.log('🔍 DEPURACIÓN DE ÓRDENES ACTUALES:', currentSalesState.orders.length);
    currentSalesState.orders.forEach((order, index) => {
        console.log(`Órden ${index+1}: ID ${order.id}, Estado ${order.status}, Total $${order.total}`);
    });
}

async function loadSalesStats() {
    try {
        console.log('📊 Cargando estadísticas de ventas...');
        const result = await apiCall('/api/sales/stats');
        if (result.success && result.stats) {
            if (currentSalesState.orders.length < 3) {
                currentSalesState.stats = { ...currentSalesState.stats, ...result.stats };
            } else {
                calculateLocalStats();
            }
        } else {
            calculateLocalStats();
        }
        updateStatsDisplay();
    } catch (error) {
        console.log('⚠️ No se pudieron cargar estadísticas del API, calculando localmente');
        calculateLocalStats();
        updateStatsDisplay();
    }
}

function updateTodayStats() {
    const today = new Date().toDateString();
    const todayOrders = currentSalesState.orders.filter(order => {
        if (!order.created_at) return false;
        return new Date(order.created_at).toDateString() === today;
    });
    const todayStats = {
        totalSales: todayOrders.length,
        todayRevenue: todayOrders.reduce((sum, order) => sum + (parseFloat(order.total) || 0), 0)
    };
    currentSalesState.stats.totalSales = todayStats.totalSales;
    currentSalesState.stats.todayRevenue = todayStats.todayRevenue;
    const todayElements = {
        'total-ventas': todayStats.totalSales || 0,
        'ingresos-hoy': todayStats.todayRevenue ? `$${todayStats.todayRevenue.toFixed(2)}` : '$0.00'
    };
    Object.entries(todayElements).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });
}

function calculateLocalStats() {
    const orders = currentSalesState.orders;
    const today = new Date().toDateString();
    const todayOrders = orders.filter(order => {
        if (!order.created_at) return false;
        return new Date(order.created_at).toDateString() === today;
    });
    const stats = {
        totalSales: todayOrders.length,
        activeOrders: orders.filter(o => o.status && (o.status === 'pending' || o.status === 'preparing' || o.status === 'ready')).length,
        todayRevenue: todayOrders.reduce((sum, order) => sum + (parseFloat(order.total) || 0), 0),
        totalOrders: orders.length,
        totalRevenue: orders.reduce((sum, order) => sum + (parseFloat(order.total) || 0), 0),
        avgOrderValue: orders.length > 0 ? orders.reduce((sum, order) => sum + (parseFloat(order.total) || 0), 0) / orders.length : 0,
        pendingOrders: orders.filter(o => o.status === 'pending').length,
        preparingOrders: orders.filter(o => o.status === 'preparing').length,
        soldOrders: orders.filter(o => o.status === 'sold').length,
        deliveredOrders: orders.filter(o => o.status === 'delivered').length,
        cancelledOrders: orders.filter(o => o.status === 'cancelled').length
    };
    currentSalesState.stats = stats;
    return stats;
}

function updateStatsDisplay() {
    const stats = currentSalesState.stats;
    const sidebarElements = {
        'total-ventas': stats.totalSales || 0,
        'pedidos-activos': stats.activeOrders || 0,
        'ingresos-hoy': stats.todayRevenue ? `$${stats.todayRevenue.toFixed(2)}` : '$0.00'
    };
    const moduleElements = {
        'total-orders': stats.totalOrders || 0,
        'total-revenue': stats.totalRevenue ? `$${stats.totalRevenue.toFixed(2)}` : '$0.00',
        'avg-prep-time': stats.avgOrderValue ? `${Math.round(stats.avgOrderValue)} min` : '0 min',
        'satisfaction-rate': '94%',
        'pending-orders': stats.pendingOrders || 0,
        'preparing-orders': stats.preparingOrders || 0,
        'ready-orders': stats.soldOrders || 0,
        'delivered-orders': stats.deliveredOrders || 0
    };
    const allElements = { ...sidebarElements, ...moduleElements };
    Object.entries(allElements).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });
}

// =============================================
// HANDLE ORDER SUBMIT (con user_id y client_id)
// =============================================
async function handleOrderSubmit(e) {
    e.preventDefault();
    try {
        if (currentSalesState.currentOrder.items.length === 0) {
            showNotification('Agrega al menos un producto al pedido', 'error');
            return;
        }
        const getRequiredElement = (id) => {
            const element = document.getElementById(id);
            if (!element) throw new Error(`Elemento del formulario no encontrado: ${id}`);
            return element;
        };
        const customerName = getRequiredElement('customer-name');
        const customerPhone = getRequiredElement('customer-phone');
        const deliveryAddress = getRequiredElement('delivery-address');
        const paymentMethod = getRequiredElement('payment-method');
        const tableNumber = document.getElementById('table-number');

        if (!customerName.value.trim() || !customerPhone.value.trim() || 
            !deliveryAddress.value.trim() || !paymentMethod.value.trim()) {
            showNotification('Completa todos los campos requeridos', 'error');
            return;
        }

        const userId = getAuthenticatedUserId();
        const clientId = await getAuthenticatedClientId(true);
        if (!userId || !clientId) {
            showNotification('Error de autenticación. Recarga la página.', 'error');
            return;
        }

        const orderData = {
            customer_name: customerName.value.trim(),
            customer_phone: customerPhone.value.trim(),
            delivery_address: deliveryAddress.value.trim(),
            table_number: tableNumber ? tableNumber.value : null,
            payment_method: paymentMethod.value,
            total: currentSalesState.currentOrder.total,
            user_id: userId,
            client_id: clientId,
            items: currentSalesState.currentOrder.items.map(item => ({
                product_id: item.product.id,
                quantity: item.quantity,
                price: item.product.price,
            }))
        };

        const result = await apiCall('/api/orders', { method: 'POST', body: JSON.stringify(orderData) });
        if (result.success) {
            showNotification('✅ Pedido creado exitosamente', 'success');
            resetOrderForm();
            await Promise.allSettled([loadOrdersFromBackend(), loadSalesStats()]);
            updateTodayStats();
            renderRecentOrders();
            updateOrderCounters();
            updateStatsDisplay();
        } else {
            throw new Error(result.message || 'Error desconocido al crear pedido');
        }
    } catch (error) {
        console.error('❌ Error creando pedido:', error);
        showNotification('Error al crear pedido: ' + error.message, 'error');
    }
}

// =============================================
// FUNCIONES PARA OBTENER USER_ID Y CLIENT_ID
// =============================================
function getAuthenticatedUserId() {
    try {
        let userId = null;
        const storedUser = localStorage.getItem('currentUser');
        if (storedUser) {
            try {
                const userData = JSON.parse(storedUser);
                if (userData && userData.id) userId = parseInt(userData.id);
            } catch(e) {}
        }
        if (!userId) {
            const sessionUser = sessionStorage.getItem('currentUser');
            if (sessionUser) {
                const userData = JSON.parse(sessionUser);
                if (userData && userData.id) userId = parseInt(userData.id);
            }
        }
        if (!userId && window.currentUser?.id) userId = parseInt(window.currentUser.id);
        return userId;
    } catch (error) {
        console.error('❌ Error obteniendo user_id:', error);
        return null;
    }
}

async function getAuthenticatedClientId(forceRefresh = false) {
    try {
        if (!forceRefresh) {
            const storedUser = localStorage.getItem('currentUser');
            if (storedUser) {
                const userData = JSON.parse(storedUser);
                if (userData && userData.client_id) return parseInt(userData.client_id);
            }
        }
        const response = await fetch('/api/dashboard/current-user');
        if (!response.ok) return null;
        const result = await response.json();
        if (result.success && result.user && result.user.client_id) {
            const clientId = parseInt(result.user.client_id);
            localStorage.setItem('currentUser', JSON.stringify(result.user));
            return clientId;
        }
        return null;
    } catch (error) {
        console.error('❌ Error en getAuthenticatedClientId:', error);
        return null;
    }
}

// =============================================
// RENDERIZADO PRINCIPAL (CON EXCLUSIÓN)
// =============================================
function renderSalesInterface() {
    console.log('🎨 Renderizando interfaz de ventas...');
    try {
        renderCategories();
        renderProducts();
        renderOrderSummary();
        renderRecentOrders();
        updateOrderCounters();
    } catch (error) {
        console.error('❌ Error renderizando interfaz:', error);
    }
}

function renderCategories() {
    const categoriesGrid = document.getElementById('categories-grid');
    if (!categoriesGrid) return;
    categoriesGrid.innerHTML = '';

    // Filtro adicional de seguridad
    const validCategories = currentSalesState.categories.filter(cat => !isMateriaPrimaCategory(cat.name));

    if (validCategories.length === 0) {
        categoriesGrid.innerHTML = `<div class="empty-state"><i class="fas fa-tags"></i><p>No hay categorías disponibles</p></div>`;
        return;
    }

    // Opción "Todas"
    const allCard = document.createElement('div');
    allCard.className = `category-card ${currentSalesState.selectedCategory === null ? 'active' : ''}`;
    allCard.innerHTML = `<div class="category-header"><h3 class="category-name">Todas las Categorías</h3><span class="product-count">${currentSalesState.products.length}</span></div><p class="category-description">Ver todos los productos</p>`;
    allCard.addEventListener('click', () => selectCategory(null));
    categoriesGrid.appendChild(allCard);

    validCategories.forEach(category => {
        const productCount = currentSalesState.products.filter(p => (p.category === category.name) || (p.category_name === category.name)).length;
        const catCard = document.createElement('div');
        catCard.className = `category-card ${currentSalesState.selectedCategory === category.id ? 'active' : ''}`;
        catCard.innerHTML = `<div class="category-header"><h3 class="category-name">${category.name}</h3><span class="product-count">${productCount}</span></div><p class="category-description">${category.description || 'Sin descripción'}</p>`;
        catCard.addEventListener('click', () => selectCategory(category.id));
        categoriesGrid.appendChild(catCard);
    });
}

function renderProducts(categoryId = null) {
    const productsGrid = document.getElementById('products-grid');
    if (!productsGrid) return;

    let productsToShow = [...currentSalesState.products];
    // Filtro de seguridad: excluir cualquier producto con categoría materia prima
    productsToShow = productsToShow.filter(p => {
        const catName = p.category_name || p.category || '';
        return !isMateriaPrimaCategory(catName);
    });

    if (categoryId) {
        const category = currentSalesState.categories.find(cat => cat.id === categoryId);
        if (category) {
            productsToShow = productsToShow.filter(product => 
                (product.category === category.name) || (product.category_name === category.name)
            );
        }
    }

    if (productsToShow.length === 0) {
        productsGrid.innerHTML = `<div class="empty-state"><i class="fas fa-utensils"></i><p>No hay productos disponibles</p></div>`;
        return;
    }

    productsGrid.innerHTML = '';
    productsToShow.forEach(product => {
        const isAvailable = product.stock > 0;
        const productCard = document.createElement('div');
        productCard.className = 'product-card';
        productCard.innerHTML = `
            <div class="product-image">
                <img src="${getProductImage(product)}" alt="${product.name}" onerror="this.onerror=null; this.src='${getPlaceholderImage()}'">
                <div class="product-badge ${getStockBadgeClass(product.stock)}">${getStockBadgeText(product.stock)}</div>
            </div>
            <div class="product-info">
                <h3 class="product-name">${product.name}</h3>
                <p class="product-description">${product.description || 'Sin descripción'}</p>
                <div class="product-details">
                    <span class="product-price">$${typeof product.price === 'number' ? product.price.toFixed(2) : '0.00'}</span>
                    <span class="product-category">${product.category || product.category_name || 'General'}</span>
                </div>
                <div class="product-stock">
                    <span>Stock: ${product.stock || 0}</span>
                    <button class="btn btn-primary btn-sm" onclick="addProductToOrder(${product.id})" ${!isAvailable ? 'disabled' : ''}>
                        <i class="fas fa-plus"></i> ${isAvailable ? 'Agregar' : 'Sin Stock'}
                    </button>
                </div>
            </div>
        `;
        productsGrid.appendChild(productCard);
    });
}

function renderFilteredProducts(products) {
    const productsGrid = document.getElementById('products-grid');
    if (!productsGrid) return;
    // Filtrar productos excluyendo materia prima
    const filtered = products.filter(p => {
        const catName = p.category_name || p.category || '';
        return !isMateriaPrimaCategory(catName);
    });
    productsGrid.innerHTML = '';
    if (filtered.length === 0) {
        productsGrid.innerHTML = `<div class="empty-state"><i class="fas fa-search"></i><p>No se encontraron productos</p></div>`;
        return;
    }
    filtered.forEach(product => {
        const isAvailable = product.stock > 0;
        const card = document.createElement('div');
        card.className = 'product-card';
        card.innerHTML = `
            <div class="product-image">
                <img src="${getProductImage(product)}" alt="${product.name}" onerror="this.onerror=null; this.src='${getPlaceholderImage()}'">
                <div class="product-badge ${getStockBadgeClass(product.stock)}">${getStockBadgeText(product.stock)}</div>
            </div>
            <div class="product-info">
                <h3 class="product-name">${product.name}</h3>
                <p class="product-description">${product.description || 'Sin descripción'}</p>
                <div class="product-details">
                    <span class="product-price">$${typeof product.price === 'number' ? product.price.toFixed(2) : '0.00'}</span>
                    <span class="product-category">${product.category || product.category_name || 'General'}</span>
                </div>
                <div class="product-stock">
                    <span>Stock: ${product.stock || 0}</span>
                    <button class="btn btn-primary btn-sm" onclick="addProductToOrder(${product.id})" ${!isAvailable ? 'disabled' : ''}>
                        <i class="fas fa-plus"></i> ${isAvailable ? 'Agregar' : 'Sin Stock'}
                    </button>
                </div>
            </div>
        `;
        productsGrid.appendChild(card);
    });
}

function renderOrderSummary() {
    const orderItemsList = document.getElementById('order-items-list');
    const orderTotal = document.getElementById('order-total');
    if (!orderItemsList || !orderTotal) return;
    orderItemsList.innerHTML = '';
    if (currentSalesState.currentOrder.items.length === 0) {
        orderItemsList.innerHTML = `<div class="empty-state"><i class="fas fa-shopping-cart"></i><p>No hay productos en el pedido</p></div>`;
        orderTotal.value = '$0.00';
        return;
    }
    currentSalesState.currentOrder.items.forEach(item => {
        const row = document.createElement('div');
        row.className = 'order-item-row';
        row.innerHTML = `
            <div class="order-item-info">
                <div class="order-item-name">${item.product.name}</div>
                <div class="order-item-details">
                    <span>Precio: $${item.product.price.toFixed(2)}</span>
                    <span>Subtotal: $${(item.product.price * item.quantity).toFixed(2)}</span>
                </div>
            </div>
            <div class="order-item-controls">
                <div class="quantity-control">
                    <button class="quantity-btn" onclick="updateOrderItemQuantity(${item.product.id}, ${item.quantity - 1})">-</button>
                    <input type="number" class="quantity-input" value="${item.quantity}" min="1" onchange="updateOrderItemQuantity(${item.product.id}, parseInt(this.value))">
                    <button class="quantity-btn" onclick="updateOrderItemQuantity(${item.product.id}, ${item.quantity + 1})">+</button>
                </div>
                <button class="remove-item" onclick="removeOrderItem(${item.product.id})"><i class="fas fa-trash"></i></button>
            </div>
        `;
        orderItemsList.appendChild(row);
    });
    const total = currentSalesState.currentOrder.items.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
    currentSalesState.currentOrder.total = total;
    orderTotal.value = `$${total.toFixed(2)}`;
}

function renderRecentOrders() {
    try {
        const ordersTable = document.getElementById('orders-table');
        if (!ordersTable) return;
        ordersTable.innerHTML = '';
        const activeOrders = currentSalesState.orders.filter(order => 
            order.status && (order.status === 'pending' || order.status === 'preparing' || order.status === 'ready')
        );
        if (activeOrders.length === 0) {
            ordersTable.innerHTML = `<tr><td colspan="8" class="empty-state"><i class="fas fa-receipt"></i><p>No hay órdenes activas</p></td></tr>`;
            return;
        }
        activeOrders.forEach(order => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><strong>#${order.id}</strong></td>
                <td>${order.customer_name}</td>
                <td>${order.table_number || 'N/A'}</td>
                <td>${order.items ? order.items.length : 0} items</td>
                <td><strong>$${(order.total || 0).toFixed(2)}</strong></td>
                <td><span class="order-status-badge status-${order.status}">${getStatusText(order.status)}</span></td>
                <td>${getTimeElapsed(order.created_at)}</td>
                <td>
                    <div class="order-actions">
                        <button class="btn btn-sm btn-outline" onclick="viewOrderDetails(${order.id})"><i class="fas fa-eye"></i></button>
                        ${order.status === 'pending' ? `<button class="btn btn-sm btn-outline" onclick="updateOrderStatusQuick(${order.id}, 'preparing')"><i class="fas fa-utensils"></i></button>` : ''}
                        ${order.status === 'preparing' ? `<button class="btn btn-sm btn-outline" onclick="updateOrderStatusQuick(${order.id}, 'ready')"><i class="fas fa-check"></i></button>` : ''}
                        ${order.status === 'ready' ? `<button class="btn btn-sm btn-outline" onclick="updateOrderStatusQuick(${order.id}, 'sold')"><i class="fas fa-check"></i></button>` : ''}
                        <button class="btn btn-sm btn-outline" onclick="printOrder(${order.id})"><i class="fas fa-print"></i></button>
                        <button class="btn btn-sm btn-outline btn-danger" onclick="cancelOrder(${order.id})"><i class="fas fa-times"></i></button>
                    </div>
                </td>
            `;
            ordersTable.appendChild(row);
        });
    } catch (error) {
        console.error('❌ Error en renderRecentOrders:', error);
        const ordersTable = document.getElementById('orders-table');
        if (ordersTable) ordersTable.innerHTML = `<tr><td colspan="8" class="error-state">Error al cargar órdenes</td></tr>`;
    }
}

function updateOrderCounters() {
    const stats = currentSalesState.stats;
    const elements = {
        'pending-orders': stats.pendingOrders || 0,
        'preparing-orders': stats.preparingOrders || 0,
        'ready-orders': stats.soldOrders || 0,
        'delivered-orders': stats.deliveredOrders || 0
    };
    Object.entries(elements).forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    });
}

// =============================================
// FUNCIONES DE GESTIÓN DE PEDIDOS
// =============================================
function addProductToOrder(productId) {
    const product = currentSalesState.products.find(p => p.id === productId);
    if (!product) { showNotification('Producto no encontrado', 'error'); return; }
    if (product.stock <= 0) { showNotification('Producto sin stock disponible', 'error'); return; }
    const existingItem = currentSalesState.currentOrder.items.find(item => item.product.id === productId);
    if (existingItem) existingItem.quantity += 1;
    else currentSalesState.currentOrder.items.push({ product: product, quantity: 1 });
    renderOrderSummary();
    showNotification(`${product.name} agregado al pedido`, 'success');
}

function updateOrderItemQuantity(productId, newQuantity) {
    if (newQuantity < 1) { removeOrderItem(productId); return; }
    const orderItem = currentSalesState.currentOrder.items.find(item => item.product.id === productId);
    if (orderItem) {
        if (newQuantity > orderItem.product.stock) {
            showNotification(`Stock insuficiente. Disponible: ${orderItem.product.stock}`, 'warning');
            return;
        }
        orderItem.quantity = newQuantity;
        renderOrderSummary();
    }
}

function removeOrderItem(productId) {
    currentSalesState.currentOrder.items = currentSalesState.currentOrder.items.filter(item => item.product.id !== productId);
    renderOrderSummary();
    showNotification('Producto removido del pedido', 'info');
}

function selectCategory(categoryId) {
    currentSalesState.selectedCategory = categoryId;
    renderCategories();
    renderProducts(categoryId);
}

function resetOrderForm() {
    currentSalesState.currentOrder = { items: [], total: 0, customer: {}, paymentMethod: '' };
    const form = document.getElementById('order-form');
    if (form) form.reset();
    renderOrderSummary();
    showNotification('Formulario reiniciado', 'info');
}

// =============================================
// HISTORIAL, REPORTES, MESAS, ETC.
// =============================================
async function loadOrderHistory() {
    try {
        const startDate = document.getElementById('start-date')?.value;
        const endDate = document.getElementById('end-date')?.value;
        const statusFilter = document.getElementById('status-filter')?.value;
        const params = new URLSearchParams();
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        if (statusFilter) params.append('status', statusFilter);
        const url = params.toString() ? `/api/orders?${params}` : '/api/orders';
        const result = await apiCall(url);
        if (result.success) {
            currentSalesState.orders = result.orders || [];
            renderOrderHistory();
            showNotification(`Historial cargado: ${currentSalesState.orders.length} pedidos`, 'success');
        } else throw new Error(result.message);
    } catch (error) {
        console.error('❌ Error cargando historial:', error);
        showNotification('Error al cargar historial', 'error');
        const historyTable = document.getElementById('order-history-table');
        if (historyTable) historyTable.innerHTML = `<tr><td colspan="8">Error al cargar</td></tr>`;
    }
}

function renderOrderHistory() {
    const historyTable = document.getElementById('order-history-table');
    if (!historyTable) return;
    historyTable.innerHTML = '';
    if (currentSalesState.orders.length === 0) {
        historyTable.innerHTML = `<tr><td colspan="8" class="empty-state"><i class="fas fa-history"></i><p>No hay pedidos en el historial</p></td></tr>`;
        return;
    }
    const sorted = [...currentSalesState.orders].sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
    sorted.forEach(order => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>#${order.id}</strong></td>
            <td>${order.customer_name || 'N/A'}</td>
            <td>${order.table_number || 'N/A'}</td>
            <td>${order.items ? order.items.length : 0} items</td>
            <td><strong>$${(order.total || 0).toFixed(2)}</strong></td>
            <td><span class="order-status-badge status-${order.status}">${getStatusText(order.status)}</span></td>
            <td>${formatOrderDate(order.created_at)}</td>
            <td><div class="order-actions"><button class="btn btn-sm btn-outline" onclick="viewOrderDetails(${order.id})"><i class="fas fa-eye"></i></button>${order.status === 'delivered' ? `<button class="btn btn-sm btn-outline" onclick="reprintOrder(${order.id})"><i class="fas fa-print"></i></button>` : ''}</div></td>
        `;
        historyTable.appendChild(row);
    });
}

function formatOrderDate(dateString) {
    if (!dateString) return 'N/A';
    try { return new Date(dateString).toLocaleString('es-ES'); } catch(e) { return dateString; }
}

function filterOrders() { loadOrderHistory(); }

function exportOrderHistory() {
    if (currentSalesState.orders.length === 0) { showNotification('No hay datos para exportar', 'warning'); return; }
    let csv = 'ID,Cliente,Mesa,Items,Total,Estado,Fecha\n';
    currentSalesState.orders.forEach(order => {
        csv += `"${order.id}","${order.customer_name || ''}","${order.table_number || ''}",`;
        csv += `"${order.items ? order.items.length : 0}","${order.total || 0}","${getStatusText(order.status)}","${formatOrderDate(order.created_at)}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `historial_pedidos_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
    URL.revokeObjectURL(url);
    showNotification('Historial exportado correctamente', 'success');
}

function reprintOrder(orderId) { showNotification(`Reimpresión de pedido #${orderId}`, 'info'); }

// =============================================
// FUNCIONES DE MAPA DE MESAS (simplificadas)
// =============================================
function initializeTableMap() { console.log('🗺️ Inicializando mapa de mesas...'); loadTablesFromBackend(); }
function ensureTableMapContainer() { return true; }
function loadTablesFromBackend() {
    try {
        const saved = localStorage.getItem('tablePositions');
        if (saved) {
            const positions = JSON.parse(saved);
            const container = document.getElementById('table-map-area');
            if (container) container.innerHTML = '';
            Object.entries(positions).forEach(([id, data]) => addNewTable(data.number, data.capacity, data.x, data.y));
        } else createDefaultTables();
        updateTablesList();
        updateTableSelect();
    } catch(e) { console.error(e); createDefaultTables(); }
}
function createDefaultTables() {
    const defaults = [{name:'Mesa 1',capacity:4},{name:'Mesa 2',capacity:2},{name:'Mesa 3',capacity:6},{name:'Mesa 4',capacity:4}];
    defaults.forEach(t => addNewTable(t.name, t.capacity, 50, 50));
}
function addNewTable(name, capacity, left=null, top=null) {
    const container = document.getElementById('table-map-area');
    if (!container) return;
    const tableId = `table-${Date.now()}-${Math.random()}`;
    const table = document.createElement('div');
    table.className = 'table table-available';
    table.setAttribute('data-table-id', tableId);
    table.innerHTML = `<div class="table-number">${name}</div><div class="table-capacity">${capacity} pers.</div><div class="table-status">Disponible</div>`;
    table.style.position = 'absolute';
    table.style.left = (left !== null ? left : '50px');
    table.style.top = (top !== null ? top : '50px');
    makeTableDraggable(table);
    table.addEventListener('click', () => selectTableForOrder({id:tableId, number:name, capacity, status:'available'}));
    container.appendChild(table);
    saveTablePositions();
    updateTablesList();
    updateTableSelect();
    return table;
}
function makeTableDraggable(table) {
    let isDragging=false, offsetX, offsetY;
    table.addEventListener('mousedown', startDrag);
    function startDrag(e) {
        isDragging=true;
        const rect = table.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
        table.style.cursor = 'grabbing';
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', stopDrag);
        e.preventDefault();
    }
    function drag(e) {
        if(!isDragging) return;
        const container = document.querySelector('.table-map-area');
        if(!container) return;
        const containerRect = container.getBoundingClientRect();
        let x = e.clientX - containerRect.left - offsetX;
        let y = e.clientY - containerRect.top - offsetY;
        x = Math.max(10, Math.min(x, containerRect.width - table.offsetWidth - 10));
        y = Math.max(10, Math.min(y, containerRect.height - table.offsetHeight - 10));
        table.style.left = x+'px';
        table.style.top = y+'px';
    }
    function stopDrag() {
        isDragging=false;
        table.style.cursor='grab';
        document.removeEventListener('mousemove',drag);
        document.removeEventListener('mouseup',stopDrag);
        saveTablePositions();
    }
}
function saveTablePositions() {
    const tables = document.querySelectorAll('.table');
    const positions = {};
    tables.forEach(table => {
        const id = table.getAttribute('data-table-id');
        if(id) {
            positions[id] = {
                number: table.querySelector('.table-number')?.textContent,
                capacity: table.querySelector('.table-capacity')?.textContent?.replace(' pers.',''),
                x: table.style.left,
                y: table.style.top
            };
        }
    });
    localStorage.setItem('tablePositions', JSON.stringify(positions));
}
function updateTablesList() {
    const list = document.getElementById('tables-list');
    if(!list) return;
    const tables = document.querySelectorAll('.table');
    if(tables.length===0) { list.innerHTML = '<h5>Lista de Mesas</h5><div class="empty-state"><i class="fas fa-table"></i><p>No hay mesas</p></div>'; return; }
    let html = '<h5>Lista de Mesas</h5><div class="tables-list-items">';
    tables.forEach(table => {
        const name = table.querySelector('.table-number')?.textContent || 'Mesa';
        const capacity = table.querySelector('.table-capacity')?.textContent || '?';
        const status = table.querySelector('.table-status')?.textContent || 'Desconocido';
        const id = table.getAttribute('data-table-id');
        html += `<div class="table-list-item" data-table-id="${id}">
                    <div class="table-list-info"><div class="table-list-name">${name}</div><div class="table-list-details">${capacity} - ${status}</div></div>
                    <button class="table-list-action" data-table-id="${id}"><i class="fas fa-trash"></i></button>
                </div>`;
    });
    html += '</div>';
    list.innerHTML = html;
    setupTableDeleteEvents();
}
function setupTableDeleteEvents() {
    const list = document.getElementById('tables-list');
    if(!list) return;
    list.addEventListener('click', (e) => {
        const btn = e.target.closest('.table-list-action');
        if(btn) removeTable(btn.getAttribute('data-table-id'));
    });
}
function removeTable(tableId) {
    const table = document.querySelector(`.table[data-table-id="${tableId}"]`);
    if(table) table.remove();
    saveTablePositions();
    updateTablesList();
    updateTableSelect();
    showNotification('Mesa eliminada', 'success');
}
function clearAllTables() {
    if(!confirm('¿Eliminar TODAS las mesas?')) return;
    document.querySelectorAll('.table').forEach(t => t.remove());
    localStorage.removeItem('tablePositions');
    updateTablesList();
    updateTableSelect();
    showNotification('Todas las mesas eliminadas', 'success');
}
function resetTablePositions() { localStorage.removeItem('tablePositions'); location.reload(); }
function saveTableLayout() { saveTablePositions(); showNotification('Diseño guardado', 'success'); }
function updateTableSelect() {
    const select = document.getElementById('table-number');
    if(!select) return;
    const current = select.value;
    select.innerHTML = '<option value="">Seleccionar mesa</option><option value="Delivery">Delivery</option><option value="Takeaway">Takeaway</option>';
    document.querySelectorAll('.table').forEach(table => {
        const name = table.querySelector('.table-number')?.textContent;
        const status = table.querySelector('.table-status')?.textContent;
        if(name && status === 'Disponible') {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            select.appendChild(opt);
        }
    });
    if(current && Array.from(select.options).some(o=>o.value===current)) select.value = current;
}
function selectTableForOrder(table) {
    if(table.status !== 'available') { showNotification(`La mesa ${table.number} no está disponible`, 'warning'); return; }
    const input = document.getElementById('table-number');
    if(input) input.value = table.number;
    showNotification(`${table.number} seleccionada`, 'success');
}

// =============================================
// UTILIDADES
// =============================================
function showNotification(message, type='info') {
    console.log(`📢 [${type}] ${message}`);
    let container = document.querySelector('.notification-container');
    if(!container) {
        container = document.createElement('div');
        container.className = 'notification-container';
        document.body.appendChild(container);
    }
    const notif = document.createElement('div');
    notif.className = `notification notification-${type}`;
    notif.innerHTML = `<div class="notification-content"><i class="fas fa-${getNotificationIcon(type)}"></i><span>${message}</span></div><button class="notification-close" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>`;
    container.appendChild(notif);
    setTimeout(() => notif.remove(), 5000);
}
function getNotificationIcon(type) { const icons={success:'check-circle',error:'exclamation-circle',warning:'exclamation-triangle',info:'info-circle'}; return icons[type]||'info-circle'; }
function getStatusText(status) { const map={pending:'Pendiente',preparing:'En Preparación',ready:'Listo',sold:'Vendido',delivered:'Entregado',cancelled:'Cancelado'}; return map[status]||status; }
function getTimeElapsed(date) { if(!date) return 'N/A'; const mins = Math.floor((new Date()-new Date(date))/60000); if(mins<1) return 'Ahora'; if(mins<60) return `${mins} min`; if(mins<1440) return `${Math.floor(mins/60)} h`; return `${Math.floor(mins/1440)} d`; }
function getProductImage(product) { return product.image_url || 'https://placehold.co/200x120/CCCCCC/FFFFFF?text=Producto'; }
function getPlaceholderImage() { return 'https://placehold.co/200x120/CCCCCC/FFFFFF?text=Producto'; }
function getStockBadgeClass(stock) { if(stock===0) return 'out-of-stock'; if(stock<=5) return 'low-stock'; return 'in-stock'; }
function getStockBadgeText(stock) { if(stock===0) return 'Sin Stock'; if(stock<=5) return 'Stock Bajo'; return 'En Stock'; }
function handleProductSearch(e) {
    const term = e.target.value.toLowerCase().trim();
    if(!term) { renderProducts(currentSalesState.selectedCategory); return; }
    const filtered = currentSalesState.products.filter(p => 
        p.name.toLowerCase().includes(term) || (p.description && p.description.toLowerCase().includes(term)) || (p.category && p.category.toLowerCase().includes(term))
    ).filter(p => !isMateriaPrimaCategory(p.category_name || p.category || ''));
    renderFilteredProducts(filtered);
}
function showLoadingState() { const loadDiv = document.createElement('div'); loadDiv.className = 'loading-state'; loadDiv.innerHTML = '<i class="fas fa-spinner fa-spin"></i><p>Cargando...</p>'; document.body.appendChild(loadDiv); }
function hideLoadingState() { const el = document.querySelector('.loading-state'); if(el) el.remove(); }

// =============================================
// FUNCIONES DE PEDIDOS (detalles, impresión, etc.)
// =============================================
async function viewOrderDetails(orderId) {
    try {
        const result = await apiCall(`/api/orders/${orderId}`);
        if(result.success) showOrderDetailsModal(result.order);
    } catch(e) { showNotification('Error al cargar detalles', 'error'); }
}
async function updateOrderStatusQuick(orderId, newStatus) {
    try {
        const result = await apiCall(`/api/orders/${orderId}`, { method:'PUT', body:JSON.stringify({status:newStatus}) });
        if(result.success) {
            showNotification(`Orden actualizada a ${getStatusText(newStatus)}`, 'success');
            await loadOrdersFromBackend();
            await loadSalesStats();
            renderRecentOrders();
            updateOrderCounters();
        }
    } catch(e) { showNotification('Error al actualizar orden', 'error'); }
}
async function cancelOrder(orderId) {
    if(!confirm('¿Cancelar esta orden?')) return;
    try {
        const result = await apiCall(`/api/orders/${orderId}`, { method:'PUT', body:JSON.stringify({status:'cancelled'}) });
        if(result.success) {
            showNotification('Orden cancelada', 'success');
            await loadOrdersFromBackend();
            await loadSalesStats();
            renderRecentOrders();
            updateOrderCounters();
        }
    } catch(e) { showNotification('Error al cancelar orden', 'error'); }
}
function showOrderDetailsModal(order) {
    const modalContent = document.getElementById('order-details-content');
    if(!modalContent) return;
    const itemsHtml = order.items.map(item => `<div class="order-detail-item"><div class="item-name">${item.product_name}</div><div class="item-quantity">${item.quantity} x $${item.price.toFixed(2)}</div><div class="item-subtotal">$${(item.quantity*item.price).toFixed(2)}</div></div>`).join('');
    modalContent.innerHTML = `<div class="order-details"><div class="detail-section"><h4>Cliente</h4><p><strong>Nombre:</strong> ${order.customer_name}</p><p><strong>Teléfono:</strong> ${order.customer_phone}</p><p><strong>Dirección:</strong> ${order.delivery_address}</p>${order.table_number?`<p><strong>Mesa:</strong> ${order.table_number}</p>`:''}</div><div class="detail-section"><h4>Productos</h4>${itemsHtml}<div class="order-total-detail"><strong>Total: $${order.total.toFixed(2)}</strong></div></div><div class="detail-section"><h4>Pago</h4><p><strong>Método:</strong> ${order.payment_method}</p><p><strong>Estado:</strong> <span class="order-status-badge status-${order.status}">${getStatusText(order.status)}</span></p><p><strong>Fecha:</strong> ${new Date(order.created_at).toLocaleString()}</p></div><div class="detail-actions"><button class="btn btn-primary" onclick="printOrder(${order.id})">Imprimir</button><button class="btn btn-outline" onclick="closeModal('order-details-modal')">Cerrar</button></div></div>`;
    const modal = document.getElementById('order-details-modal');
    if(modal) modal.classList.add('active');
}
async function printOrder(orderId) {
    try {
        const result = await apiCall(`/api/orders/${orderId}`);
        if(result.success) {
            const order = result.order;
            const win = window.open('', '_blank');
            win.document.write(`
                <html><head><title>Pedido #${order.id}</title><style>body{font-family:monospace;margin:0;padding:20px;max-width:80mm}.header{text-align:center}.items-table{width:100%}.total-section{text-align:right}</style></head>
                <body><div class="ticket"><div class="header"><h1>RESTAURANTE</h1><h2>COMPROBANTE DE VENTA</h2></div>
                <div><p>Pedido #${order.id}</p><p>Cliente: ${order.customer_name}</p><p>Mesa: ${order.table_number||'N/A'}</p></div>
                <table class="items-table"><thead><tr><th>Cant</th><th>Producto</th><th>Total</th></tr></thead><tbody>
                ${order.items.map(i=>`<tr><td>${i.quantity}</td><td>${i.product_name}</td><td>$${(i.quantity*i.price).toFixed(2)}</td></tr>`).join('')}
                </tbody></table><div class="total-section"><p>Total: $${order.total.toFixed(2)}</p><p>Pago: ${order.payment_method}</p></div>
                <div class="footer"><p>¡Gracias por su preferencia!</p></div><div class="no-print" style="text-align:center;margin-top:20px;"><button onclick="window.print()">Imprimir</button> <button onclick="window.close()">Cerrar</button></div></div>
                <script>window.onload=()=>setTimeout(()=>window.print(),500);<\/script></body></html>
            `);
            win.document.close();
        }
    } catch(e) { showNotification('Error al imprimir', 'error'); }
}
function closeModal(modalId) { const m = document.getElementById(modalId); if(m) m.classList.remove('active'); }
function showTab(tabName) {
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    document.getElementById(tabName).classList.add('active');
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    const activeTab = document.querySelector(`.tab[data-tab="${tabName}"]`);
    if(activeTab) activeTab.classList.add('active');
    if(tabName === 'active-orders') { loadOrdersFromBackend(); renderRecentOrders(); }
    if(tabName === 'order-history') loadOrderHistory();
    if(tabName === 'table-map') initializeTableMap();
    if(tabName === 'new-order') updateTableSelect();
}
function handleAddTableForm(e) { e.preventDefault(); addNewTable(document.getElementById('table-name').value, parseInt(document.getElementById('table-capacity').value)); e.target.reset(); return false; }

// Exponer funciones globales
window.addProductToOrder = addProductToOrder;
window.printOrder = printOrder;
window.updateOrderItemQuantity = updateOrderItemQuantity;
window.removeOrderItem = removeOrderItem;
window.selectCategory = selectCategory;
window.handleOrderSubmit = handleOrderSubmit;
window.resetOrderForm = resetOrderForm;
window.handleProductSearch = handleProductSearch;
window.viewOrderDetails = viewOrderDetails;
window.updateOrderStatusQuick = updateOrderStatusQuick;
window.cancelOrder = cancelOrder;
window.initializeTableMap = initializeTableMap;
window.saveTablePositions = saveTablePositions;
window.showTab = showTab;
window.handleAddTableForm = handleAddTableForm;
window.addNewTable = addNewTable;
window.removeTable = removeTable;
window.resetTablePositions = resetTablePositions;
window.clearAllTables = clearAllTables;
window.loadOrderHistory = loadOrderHistory;
window.filterOrders = filterOrders;
window.exportOrderHistory = exportOrderHistory;
window.reprintOrder = reprintOrder;
window.updateTableSelect = updateTableSelect;
window.getAuthenticatedUserId = getAuthenticatedUserId;
window.getAuthenticatedClientId = getAuthenticatedClientId;
window.closeModal = closeModal;
window.initializeSalesModule = initializeSalesModule;
window.reinitializeSalesModule = () => { isModuleInitialized=false; initializationAttempts=0; initializeSalesModule(); };

// Inicialización automática
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        if(window.location.pathname.includes('ventas') || document.querySelector('[data-module="sales"]')) initializeSalesModule();
    }, 500);
});
