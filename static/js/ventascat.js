// static/js/sales.js - VERSIÓN COMBINADA CON TODAS LAS FUNCIONES Y GESTIÓN DE INVENTARIO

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
        avgOrderValue: 0,
        pendingOrders: 0,
        preparingOrders: 0,
        readyOrders: 0,
        soldOrders: 0,
        deliveredOrders: 0,
        cancelledOrders: 0,
        avgPreparationTime: 0,
        satisfactionRate: 0
    },
    popularProducts: [],
    currentReportData: null // Nuevo: almacenar datos del reporte actual
};

// Control de inicialización
let isModuleInitialized = false;
let initializationAttempts = 0;
const MAX_INITIALIZATION_ATTEMPTS = 5;

// =============================================
// FUNCIONES DE GESTIÓN DE INVENTARIO (AGREGADAS)
// =============================================

// Función para ajustar inventario de productos
async function adjustProductInventory(productId, quantity, adjustmentType = 'remove', reason = 'Venta') {
    try {
        const adjustmentData = {
            product_id: productId,
            adjustment_type: adjustmentType,
            quantity: Math.abs(quantity),
            reason: reason
        };

        console.log(`📦 Ajustando inventario:`, adjustmentData);

        const response = await fetch('/api/products/inventory/adjust', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(adjustmentData)
        });

        // Si la respuesta no es exitosa, usar el respaldo
        if (!response.ok) {
            console.log('⚠️ API de inventario no disponible, usando ajuste local');
            return await adjustProductInventoryBackup(productId, quantity, adjustmentType, reason);
        }

        const result = await response.json();

        if (result.success) {
            console.log(`✅ Inventario ajustado: Producto ${productId}, Nuevo stock: ${result.new_stock}`);
            
            // Actualizar stock localmente
            updateLocalProductStock(productId, result.new_stock);
            
            return { success: true, newStock: result.new_stock };
        } else {
            console.error(`❌ Error ajustando inventario: ${result.message}`);
            return { success: false, message: result.message };
        }
    } catch (error) {
        console.error('❌ Error en adjustProductInventory, usando respaldo:', error);
        // En caso de error, usar el método de respaldo
        return await adjustProductInventoryBackup(productId, quantity, adjustmentType, reason);
    }
}

// Actualizar stock localmente después de ajustes
function updateLocalProductStock(productId, newStock) {
    const productIndex = currentSalesState.products.findIndex(p => p.id === productId);
    if (productIndex !== -1) {
        currentSalesState.products[productIndex].stock = newStock;
        
        console.log(`🔄 Stock actualizado localmente: Producto ${productId} = ${newStock}`);
        
        // Actualizar UI si estamos en la pestaña de productos
        if (currentSalesState.selectedCategory !== null) {
            renderProducts(currentSalesState.selectedCategory);
        }
        
        // Actualizar productos populares si es necesario
        renderPopularProducts();
        
        // Actualizar también en el pedido actual si el producto está allí
        currentSalesState.currentOrder.items.forEach(item => {
            if (item.product.id === productId) {
                item.product.stock = newStock;
            }
        });
        
        // Re-renderizar el resumen del pedido para reflejar cambios de stock
        renderOrderSummary();
    } else {
        console.warn(`⚠️ Producto ${productId} no encontrado para actualizar stock local`);
    }
}

// Función de respaldo para ajustar inventario si la API no está disponible
async function adjustProductInventoryBackup(productId, quantity, adjustmentType = 'remove', reason = 'Venta') {
    try {
        console.log(`🔄 Usando ajuste local de inventario para producto ${productId}`);
        
        const productIndex = currentSalesState.products.findIndex(p => p.id === productId);
        if (productIndex === -1) {
            return { success: false, message: 'Producto no encontrado' };
        }
        
        const currentStock = currentSalesState.products[productIndex].stock;
        let newStock;
        
        if (adjustmentType === 'remove') {
            newStock = currentStock - quantity;
            if (newStock < 0) {
                return { success: false, message: 'Stock insuficiente' };
            }
        } else if (adjustmentType === 'add') {
            newStock = currentStock + quantity;
        } else {
            return { success: false, message: 'Tipo de ajuste no válido' };
        }
        
        // Actualizar localmente
        updateLocalProductStock(productId, newStock);
        
        console.log(`✅ Ajuste local completado: ${currentStock} -> ${newStock}`);
        return { success: true, newStock: newStock };
        
    } catch (error) {
        console.error('❌ Error en ajuste local de inventario:', error);
        return { success: false, message: error.message };
    }
}

// =============================================
// FUNCIONES DE PERMISOS Y INICIALIZACIÓN (ORIGINALES)
// =============================================

// Verificar si el usuario tiene permisos de admin
async function hasAdminPermissions() {
    try {
        const response = await fetch('/api/user/check-admin-permissions');
        const result = await response.json();
        
        console.log('🔐 Resultado verificación admin:', result);
        return result.is_admin === true;
        
    } catch (error) {
        console.error('❌ Error verificando permisos admin:', error);
        return false;
    }
}

// Función mejorada para actualizar UI con permisos
async function updateUIForPermissions() {
    const isAdmin = await hasAdminPermissions();
    
    console.log(`🔐 Permisos de usuario: ${isAdmin ? 'ADMIN' : 'USUARIO REGULAR'}`);
    
    // Ocultar/mostrar elementos basado en permisos
    const adminElements = document.querySelectorAll('[data-tab="reports"], .admin-only, [data-admin="true"]');
    
    adminElements.forEach(element => {
        if (isAdmin) {
            element.style.display = '';
            element.classList.remove('hidden');
        } else {
            element.style.display = 'none';
            element.classList.add('hidden');
        }
    });
    
    // Actualizar las estadísticas del módulo (solo para admin)
    const moduleStats = document.querySelector('.module-stats');
    if (moduleStats) {
        moduleStats.style.display = isAdmin ? 'flex' : 'none';
    }
    
    // Si no es admin y está en la pestaña de reportes, redirigir
    if (!isAdmin) {
        const activeTab = document.querySelector('.tab-pane.active');
        if (activeTab && activeTab.id === 'reports') {
            showTab('active-orders');
        }
    }
}

// Verificación de permisos admin como respaldo
function initializeAdminCheck() {
    // Verificar si el botón de reportes debería mostrarse
    const reportsTab = document.getElementById('reports-tab');
    const adminStats = document.querySelector('.module-stats');
    
    // Si las estadísticas de admin están visibles, mostrar el botón de reportes
    if (adminStats && adminStats.style.display !== 'none') {
        if (reportsTab) {
            reportsTab.style.display = 'flex';
        }
    } else {
        // Si no, verificar via API
        hasAdminPermissions().then(isAdmin => {
            if (reportsTab) {
                reportsTab.style.display = isAdmin ? 'flex' : 'none';
            }
        });
    }
}

// Inicialización del módulo
function initializeSalesModule() {
    if (isModuleInitialized) {
        console.log('✅ Módulo de ventas ya inicializado');
        return;
    }

    console.log('🚀 Inicializando módulo de ventas...');
    initializationAttempts++;

    // Verificar si el módulo está realmente disponible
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
        // Verificar permisos y ajustar UI PRIMERO
        updateUIForPermissions();
        
        setupEventListeners();
        loadInitialData();
        isModuleInitialized = true;
        console.log('✅ Módulo de ventas inicializado correctamente');
        
        // Forzar una verificación final de permisos después de la carga
        setTimeout(() => {
            updateUIForPermissions();
            console.log('🔐 Verificación final de permisos completada');
        }, 2000);
        
    } catch (error) {
        console.error('❌ Error en inicialización:', error);
        showNotification('Error al inicializar módulo de ventas', 'error');
    }
}

// Verificar si el módulo está disponible
function isSalesModuleAvailable() {
    // Verificar elementos esenciales sin crearlos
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

// Configurar event listeners
function setupEventListeners() {
    console.log('🔧 Configurando event listeners...');

    // Event listener para el formulario de pedido
    const orderForm = document.getElementById('order-form');
    if (orderForm) {
        orderForm.addEventListener('submit', handleOrderSubmit);
    }

    // Event listener para búsqueda
    const searchInput = document.getElementById('search-products');
    if (searchInput) {
        searchInput.addEventListener('input', handleProductSearch);
    }

    // Event listeners para pestañas si existen
    const tabs = document.querySelectorAll('.dashboard-tabs .tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            const tabId = e.target.getAttribute('data-tab') || 
                          e.target.closest('.tab').getAttribute('data-tab');
            if (tabId) {
                showTab(tabId);
            }
        });
    });

    console.log('✅ Event listeners configurados');
}

// Función para cambiar pestañas - VERSIÓN MEJORADA CON CONTROL DE PERMISOS
function showTab(tabName) {
    console.log(`📑 Cambiando a pestaña: ${tabName}`);
    
    // Verificar permisos para pestaña de reportes
    if (tabName === 'reports' && !hasAdminPermissions()) {
        console.log('⛔ Usuario sin permisos intentó acceder a reportes');
        showNotification('No tienes permisos para acceder a los reportes', 'warning');
        
        // Buscar una pestaña alternativa para redirigir
        const alternativeTabs = ['active-orders', 'new-order', 'order-history'];
        const availableTab = alternativeTabs.find(tab => document.getElementById(tab));
        
        if (availableTab) {
            console.log(`🔄 Redirigiendo a pestaña: ${availableTab}`);
            // Usar setTimeout para evitar problemas de recursión
            setTimeout(() => showTab(availableTab), 100);
        }
        return;
    }
    
    // Verificar si la pestaña existe
    const selectedPane = document.getElementById(tabName);
    if (!selectedPane) {
        console.log(`⚠️ Pestaña ${tabName} no encontrada`);
        showNotification(`La pestaña ${tabName} no está disponible`, 'warning');
        return;
    }
    
    // Ocultar todas las pestañas
    const tabPanes = document.querySelectorAll('.tab-pane');
    tabPanes.forEach(pane => {
        pane.classList.remove('active');
    });
    
    // Remover activo de todas las pestañas
    const tabs = document.querySelectorAll('.dashboard-tabs .tab');
    tabs.forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Activar pestaña seleccionada
    const selectedTab = document.querySelector(`[data-tab="${tabName}"]`);
    
    if (selectedTab && selectedPane) {
        selectedTab.classList.add('active');
        selectedPane.classList.add('active');
        
        // Ejecutar acciones específicas de cada pestaña
        switch(tabName) {
            case 'active-orders':
                loadOrdersFromBackend();
                renderRecentOrders();
                break;
            case 'order-history':
                loadOrderHistory();
                break;
            case 'table-map':
                initializeTableMap();
                break;
            case 'new-order':
                updateTableSelect();
                break;
            case 'reports':
                if (hasAdminPermissions()) {
                    initializeReportsTab();
                }
                break;
        }
        
        console.log(`✅ Pestaña ${tabName} activada correctamente`);
    } else {
        console.error(`❌ No se pudo activar la pestaña ${tabName}`);
    }
}

// Función mejorada para manejar errores de API
async function apiCall(url, options = {}) {
    try {
        console.log(`📡 API Call: ${url}`);
        const response = await fetch(url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

        if (!response.ok) {
            // Si es un 404, no lanzar error para endpoints opcionales
            if (response.status === 404 && 
                (url.includes('/api/debug/') || url.includes('/api/sales/stats'))) {
                console.log(`ℹ️ Endpoint no encontrado (opcional): ${url}`);
                return { success: false, message: 'Endpoint no disponible' };
            }
            throw new Error(`Error HTTP: ${response.status} - ${response.statusText}`);
        }

        const result = await response.json();
        
        if (!result.success) {
            throw new Error(result.message || 'Error en la respuesta del servidor');
        }

        return result;
    } catch (error) {
        console.error(`❌ Error en API call ${url}:`, error);
        
        // Mostrar error específico según el tipo
        if (error.message.includes('500')) {
            showNotification('Error del servidor. Verifica que las tablas existan.', 'error');
        } else if (error.message.includes('404')) {
            // Para endpoints opcionales, no mostrar error
            if (url.includes('/api/debug/') || url.includes('/api/sales/stats')) {
                console.log(`ℹ️ Endpoint opcional no disponible: ${url}`);
                return { success: false, message: 'Endpoint no disponible' };
            }
            showNotification('Recurso no encontrado', 'error');
        } else {
            showNotification(error.message, 'error');
        }
        
        throw error;
    }
}

// Función para inicializar tablas si es necesario
async function initializeSalesTables() {
    try {
        console.log('🔧 Inicializando tablas de ventas...');
        const result = await apiCall('/api/debug/create-sales-tables', { method: 'POST' });
        if (result.success) {
            console.log('✅ Tablas de ventas inicializadas');
        } else {
            console.log('ℹ️ Tablas ya existen o no se pudieron crear');
        }
    } catch (error) {
        console.log('ℹ️ Tablas ya existen o no se pudieron crear. Continuando...');
        // No lanzar el error, continuar con la carga normal
    }
}

// Cargar datos iniciales - VERSIÓN MEJORADA
async function loadInitialData() {
    try {
        console.log('📥 Cargando datos iniciales...');
        showLoadingState();
        
        // Primero inicializar tablas si es necesario
        await initializeSalesTables();
        
        // Cargar datos en paralelo pero con manejo individual de errores
        await Promise.allSettled([
            loadCategories(),
            loadProducts(),
            loadOrdersFromBackend()
        ]);
        
        // Cargar estadísticas después de tener los datos
        await loadSalesStats();
        
        hideLoadingState();
        renderSalesInterface();
        console.log('✅ Datos iniciales cargados correctamente');
        
    } catch (error) {
        console.error('❌ Error cargando datos iniciales:', error);
        showNotification('Error al cargar datos: ' + error.message, 'error');
        hideLoadingState();
        
        // Intentar renderizar con los datos que tengamos
        renderSalesInterface();
    }
}

// Cargar categorías desde backend
async function loadCategories() {
    try {
        console.log('📂 Cargando categorías desde API...');
        const result = await apiCall('/api/products/categories');
        currentSalesState.categories = result.categories || [];
        console.log(`✅ ${currentSalesState.categories.length} categorías cargadas desde API`);
    } catch (error) {
        console.error('❌ Error cargando categorías desde API:', error);
        currentSalesState.categories = [];
        // No relanzar el error para permitir que continúe la carga de otros datos
    }
}

// Cargar productos desde backend
async function loadProducts() {
    try {
        console.log('📦 Cargando productos desde API...');
        const result = await apiCall('/api/products');
        currentSalesState.products = result.products || [];
        console.log(`✅ ${currentSalesState.products.length} productos cargados desde API`);
    } catch (error) {
        console.error('❌ Error cargando productos desde API:', error);
        currentSalesState.products = [];
        // No relanzar el error para permitir que continúe la carga de otros datos
    }
}

// Cargar órdenes desde el backend - VERSIÓN MEJORADA
async function loadOrdersFromBackend() {
    try {
        console.log('📋 Cargando órdenes desde API...');
        const result = await apiCall('/api/orders');
        currentSalesState.orders = result.orders || [];
        console.log(`✅ ${currentSalesState.orders.length} órdenes cargadas desde API`);
        
        // Recalcular estadísticas después de cargar órdenes
        refreshStats();
    } catch (error) {
        console.log('⚠️ No se pudieron cargar órdenes, usando datos vacíos');
        currentSalesState.orders = [];
        refreshStats();
    }
}

// =============================================
// FUNCIÓN AUXILIAR: BUSCAR ID DE PRODUCTO POR NOMBRE
// =============================================

function findProductIdByName(productName) {
    const product = currentSalesState.products.find(p => 
        p.name.toLowerCase() === productName.toLowerCase()
    );
    return product ? product.id : null;
}

// =============================================
// FUNCIÓN MEJORADA: RENDERIZAR PRODUCTOS POPULARES
// =============================================

function renderPopularProducts() {
    const popularProductsContainer = document.getElementById('popular-products');
    if (!popularProductsContainer) {
        console.log('❌ Contenedor de productos populares no encontrado');
        return;
    }

    // Ocultar el estado de carga
    const loadingElement = document.getElementById('popular-products-loading');
    if (loadingElement) {
        loadingElement.style.display = 'none';
    }

    // Limpiar contenedor
    popularProductsContainer.innerHTML = '';

    if (currentSalesState.popularProducts.length === 0) {
        popularProductsContainer.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-utensils"></i>
                <p>No hay datos de productos populares</p>
                <small>Los productos más vendidos aparecerán aquí</small>
            </div>
        `;
        return;
    }

    // Crear contenedor para productos populares
    const popularList = document.createElement('div');
    popularList.className = 'popular-products-list';

    // Renderizar productos populares
    currentSalesState.popularProducts.forEach((product, index) => {
        const productElement = document.createElement('div');
        productElement.className = 'popular-product-item';
        productElement.innerHTML = `
            <div class="popular-product-rank">${index + 1}</div>
            <div class="popular-product-info">
                <div class="popular-product-name">${secHtml(product.name)}</div>
                <div class="popular-product-sales">${secHtml(product.sales)} ventas</div>
            </div>
            <div class="popular-product-badge">
                <i class="fas fa-fire"></i>
            </div>
        `;
        
        // Hacer clickeable para agregar al pedido actual
        productElement.addEventListener('click', function() {
            const productId = findProductIdByName(product.name);
            if (productId) {
                addProductToOrder(productId);
            }
        });
        
        popularList.appendChild(productElement);
    });

    popularProductsContainer.appendChild(popularList);
    console.log('✅ Productos populares renderizados');
}

// Cargar estadísticas de ventas
async function loadSalesStats() {
    try {
        console.log('📊 Cargando estadísticas de ventas...');
        const result = await apiCall('/api/sales/stats');
        
        if (result.success && result.stats) {
            currentSalesState.stats = { ...currentSalesState.stats, ...result.stats };
            console.log('✅ Estadísticas cargadas desde API');
        } else {
            // Calcular estadísticas básicas desde los datos locales
            calculateLocalStats();
            console.log('ℹ️ Usando estadísticas calculadas localmente');
        }
        
        updateStatsDisplay();
    } catch (error) {
        console.log('⚠️ No se pudieron cargar estadísticas, calculando localmente');
        calculateLocalStats();
        updateStatsDisplay();
    }
}

// Calcular estadísticas locales - VERSIÓN COMPLETAMENTE CORREGIDA
function calculateLocalStats() {
    const orders = currentSalesState.orders;
    const today = new Date().toDateString();
    const now = new Date();
    
    // Filtrar órdenes no canceladas
    const nonCancelledOrders = orders.filter(order => order.status !== 'cancelled');
    
    // Órdenes de hoy (no canceladas)
    const todayOrders = nonCancelledOrders.filter(order => {
        const orderDate = new Date(order.created_at).toDateString();
        return orderDate === today;
    });

    // Órdenes entregadas hoy
    const todayDeliveredOrders = nonCancelledOrders.filter(order => {
        const orderDate = new Date(order.created_at).toDateString();
        return orderDate === today && (order.status === 'delivered' || order.status === 'sold');
    });

    // Calcular tiempo promedio de preparación (solo para órdenes entregadas/vendidas)
    const deliveredOrders = nonCancelledOrders.filter(order => 
        order.status === 'delivered' || order.status === 'sold'
    );
    
    let totalPreparationTime = 0;
    let ordersWithTimeData = 0;

    deliveredOrders.forEach(order => {
        const created = new Date(order.created_at);
        const updated = new Date(order.updated_at || order.created_at);
        const preparationTime = (updated - created) / (1000 * 60); // Convertir a minutos
        
        if (preparationTime > 0 && preparationTime < 24 * 60 * 60) { // Máximo 24 horas
            totalPreparationTime += preparationTime;
            ordersWithTimeData++;
        }
    });

    const avgPreparationTime = ordersWithTimeData > 0 ? 
        Math.round(totalPreparationTime / ordersWithTimeData) : 0;

    // Calcular tasa de satisfacción
    const totalOrdersCount = orders.length;
    const cancelledOrdersCount = orders.filter(order => order.status === 'cancelled').length;
    const satisfactionRate = totalOrdersCount > 0 ? 
        Math.round(((totalOrdersCount - cancelledOrdersCount) / totalOrdersCount) * 100) : 100;

    // Contadores de estado actualizados
    currentSalesState.stats = {
        // Tarjetas principales
        totalSales: todayOrders.length,
        activeOrders: nonCancelledOrders.filter(o => 
            o.status === 'pending' || o.status === 'preparing' || o.status === 'ready'
        ).length,
        todayRevenue: todayOrders.reduce((sum, order) => sum + (order.total || 0), 0),
        
        // Estadísticas generales
        totalOrders: nonCancelledOrders.length, // Solo órdenes no canceladas
        totalRevenue: nonCancelledOrders.reduce((sum, order) => sum + (order.total || 0), 0),
        avgOrderValue: nonCancelledOrders.length > 0 ? 
            nonCancelledOrders.reduce((sum, order) => sum + (order.total || 0), 0) / nonCancelledOrders.length : 0,
        
        // Contadores por estado
        pendingOrders: nonCancelledOrders.filter(o => o.status === 'pending').length,
        preparingOrders: nonCancelledOrders.filter(o => o.status === 'preparing').length,
        readyOrders: nonCancelledOrders.filter(o => o.status === 'ready').length,
        soldOrders: nonCancelledOrders.filter(o => o.status === 'sold').length,
        deliveredOrders: todayDeliveredOrders.length, // Solo entregados HOY
        cancelledOrders: cancelledOrdersCount,
        
        // Nuevas métricas
        avgPreparationTime: avgPreparationTime,
        satisfactionRate: satisfactionRate
    };
}

// Actualizar display de estadísticas - VERSIÓN COMPLETAMENTE CORREGIDA
function updateStatsDisplay() {
    const stats = currentSalesState.stats;
    
    // Actualizar tarjetas principales
    const mainStatElements = {
        'total-ventas': stats.totalSales, // Pedidos de hoy
        'pedidos-activos': stats.activeOrders, // Pendientes + En preparación + Listos
        'ingresos-hoy': `$${stats.todayRevenue.toFixed(2)}`, // Ingresos de hoy
        'total-orders': stats.totalOrders, // Total de órdenes (no canceladas)
        'total-revenue': `$${stats.totalRevenue.toFixed(2)}`, // Ingresos totales (no canceladas)
        'avg-prep-time': `${stats.avgPreparationTime} min`, // Tiempo promedio real
        'satisfaction-rate': `${stats.satisfactionRate}%` // Tasa de satisfacción real
    };
    
    Object.entries(mainStatElements).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
        }
    });

    // Actualizar contadores de estado
    const statusElements = {
        'pending-orders': stats.pendingOrders,
        'preparing-orders': stats.preparingOrders,
        'ready-orders': stats.readyOrders,
        'sold-orders': stats.soldOrders,
        'delivered-orders': stats.deliveredOrders // Entregados hoy
    };

    Object.entries(statusElements).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });

    // Actualizar textos descriptivos de contadores
    updateStatusCountersText();
}

// Actualizar textos de los contadores de estado
function updateStatusCountersText() {
    const stats = currentSalesState.stats;
    
    const counters = {
        'pending': `Pendientes: ${stats.pendingOrders}`,
        'preparing': `En Preparación: ${stats.preparingOrders}`,
        'ready': `Listos para Entregar: ${stats.readyOrders}`,
        'sold': `Vendidos: ${stats.soldOrders}`,
        'delivered': `Entregados Hoy: ${stats.deliveredOrders}`
    };

    Object.entries(counters).forEach(([status, text]) => {
        const element = document.querySelector(`[data-counter="${status}"]`);
        if (element) {
            element.textContent = text;
        }
    });
}

// Función auxiliar para calcular tiempo entre dos fechas en minutos
function getTimeDifferenceInMinutes(startDate, endDate) {
    if (!startDate || !endDate) return 0;
    
    try {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const diffMs = end - start;
        return Math.round(diffMs / (1000 * 60)); // Convertir a minutos
    } catch (error) {
        console.error('Error calculando diferencia de tiempo:', error);
        return 0;
    }
}

// Función para forzar recálculo de estadísticas
function refreshStats() {
    calculateLocalStats();
    updateStatsDisplay();
    console.log('✅ Estadísticas recalculadas');
}

// Renderizar interfaz de ventas
function renderSalesInterface() {
    console.log('🎨 Renderizando interfaz de ventas...');
    
    try {
        renderCategories();
        renderProducts();
        renderOrderSummary();
        renderRecentOrders();
        updateOrderCounters();
        renderPopularProducts();
        
        console.log('✅ Interfaz renderizada correctamente');
    } catch (error) {
        console.error('❌ Error renderizando interfaz:', error);
    }
}

// Renderizar categorías
function renderCategories() {
    const categoriesGrid = document.getElementById('categories-grid');
    if (!categoriesGrid) return;
    
    categoriesGrid.innerHTML = '';
    
    if (currentSalesState.categories.length === 0) {
        categoriesGrid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-tags"></i>
                <p>No hay categorías disponibles</p>
            </div>
        `;
        return;
    }
    
    // Agregar opción "Todas"
    const allCategoriesCard = document.createElement('div');
    allCategoriesCard.className = `category-card ${currentSalesState.selectedCategory === null ? 'active' : ''}`;
    allCategoriesCard.innerHTML = `
        <div class="category-header">
            <h3 class="category-name">Todas las Categorías</h3>
            <span class="product-count">${currentSalesState.products.length}</span>
        </div>
        <p class="category-description">Ver todos los productos</p>
    `;
    allCategoriesCard.addEventListener('click', () => selectCategory(null));
    categoriesGrid.appendChild(allCategoriesCard);
    
    // Renderizar categorías
    currentSalesState.categories.forEach(category => {
        const productCount = currentSalesState.products.filter(p => 
            p.category === category.name
        ).length;
        
        const categoryCard = document.createElement('div');
        categoryCard.className = `category-card ${currentSalesState.selectedCategory === category.id ? 'active' : ''}`;
        categoryCard.innerHTML = `
            <div class="category-header">
                <h3 class="category-name">${secHtml(category.name)}</h3>
                <span class="product-count">${secHtml(productCount)}</span>
            </div>
            <p class="category-description">${secHtml(category.description) || 'Sin descripción'}</p>
        `;
        categoryCard.addEventListener('click', () => selectCategory(category.id));
        categoriesGrid.appendChild(categoryCard);
    });
}

// Renderizar productos
function renderProducts(categoryId = null) {
    const productsGrid = document.getElementById('products-grid');
    if (!productsGrid) return;
    
    productsGrid.innerHTML = '';
    
    let productsToShow = currentSalesState.products;
    
    // Filtrar por categoría
    if (categoryId) {
        const category = currentSalesState.categories.find(cat => cat.id === categoryId);
        if (category) {
            productsToShow = currentSalesState.products.filter(product => 
                product.category === category.name
            );
        }
    }
    
    if (productsToShow.length === 0) {
        productsGrid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-utensils"></i>
                <p>No hay productos disponibles</p>
            </div>
        `;
        return;
    }
    
    productsToShow.forEach(product => {
        const isAvailable = product.stock > 0;
        const productCard = document.createElement('div');
        productCard.className = 'product-card';
        productCard.innerHTML = `
            <div class="product-image">
                <img src="${secHtml(getProductImage(product))}" alt="${secHtml(product.name)}" onerror="this.src='${secJs(getPlaceholderImage())}'">
                <div class="product-badge ${secHtml(getStockBadgeClass(product.stock))}">
                    ${secHtml(getStockBadgeText(product.stock))}
                </div>
            </div>
            <div class="product-info">
                <h3 class="product-name">${secHtml(product.name)}</h3>
                <p class="product-description">${secHtml(product.description) || 'Sin descripción'}</p>
                <div class="product-details">
                    <span class="product-price">$${typeof product.price === 'number' ? product.price.toFixed(2) : '0.00'}</span>
                    <span class="product-category">${secHtml(product.category) || 'General'}</span>
                </div>
                <div class="product-stock">
                    <span>Stock: ${secHtml(product.stock) || 0}</span>
                    <button class="btn btn-primary btn-sm" onclick="addProductToOrder(${secArg(product.id)})" ${!isAvailable ? 'disabled' : ''}>
                        <i class="fas fa-plus"></i> ${isAvailable ? 'Agregar' : 'Sin Stock'}
                    </button>
                </div>
            </div>
        `;
        productsGrid.appendChild(productCard);
    });
}

// Renderizar resumen del pedido
function renderOrderSummary() {
    const orderItemsList = document.getElementById('order-items-list');
    const orderTotal = document.getElementById('order-total');
    
    if (!orderItemsList || !orderTotal) return;
    
    orderItemsList.innerHTML = '';
    
    if (currentSalesState.currentOrder.items.length === 0) {
        orderItemsList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-shopping-cart"></i>
                <p>No hay productos en el pedido</p>
            </div>
        `;
        orderTotal.value = '$0.00';
        return;
    }
    
    // Renderizar items
    currentSalesState.currentOrder.items.forEach(item => {
        const orderItemRow = document.createElement('div');
        orderItemRow.className = 'order-item-row';
        orderItemRow.innerHTML = `
            <div class="order-item-info">
                <div class="order-item-name">${secHtml(item.product.name)}</div>
                <div class="order-item-details">
                    <span>Precio: $${item.product.price.toFixed(2)}</span>
                    <span>Subtotal: $${(item.product.price * item.quantity).toFixed(2)}</span>
                </div>
            </div>
            <div class="order-item-controls">
                <div class="quantity-control">
                    <button class="quantity-btn" onclick="updateOrderItemQuantity(${secArg(item.product.id)}, ${item.quantity - 1})">-</button>
                    <input type="number" class="quantity-input" value="${secHtml(item.quantity)}" min="1" 
                           onchange="updateOrderItemQuantity(${secArg(item.product.id)}, parseInt(this.value))">
                    <button class="quantity-btn" onclick="updateOrderItemQuantity(${secArg(item.product.id)}, ${item.quantity + 1})">+</button>
                </div>
                <button class="remove-item" onclick="removeOrderItem(${secArg(item.product.id)})">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        orderItemsList.appendChild(orderItemRow);
    });
    
    // Actualizar total
    const total = currentSalesState.currentOrder.items.reduce((sum, item) => {
        return sum + (item.product.price * item.quantity);
    }, 0);
    
    currentSalesState.currentOrder.total = total;
    orderTotal.value = `$${total.toFixed(2)}`;
}

// =============================================
// FUNCIONES PARA RENDERIZAR ÓRDENES - ACTUALIZADAS CON ESTADO "VENDIDO"
// =============================================

// Renderizar órdenes recientes - VERSIÓN CORREGIDA
function renderRecentOrders() {
    const ordersTable = document.getElementById('orders-table');
    if (!ordersTable) return;
    
    ordersTable.innerHTML = '';
    
    // Mostrar órdenes activas (pendientes, en preparación, listas)
    const activeOrders = currentSalesState.orders.filter(order => 
        order.status === 'pending' || order.status === 'preparing' || order.status === 'ready'
    );
    
    if (activeOrders.length === 0) {
        ordersTable.innerHTML = `
            <tr>
                <td colspan="8" class="empty-state">
                    <i class="fas fa-receipt"></i>
                    <p>No hay órdenes activas</p>
                    <small>Todos los pedidos han sido completados</small>
                </td>
            </tr>
        `;
        return;
    }
    
    // Ordenar por fecha de creación (más recientes primero)
    const sortedOrders = [...activeOrders].sort((a, b) => 
        new Date(b.created_at) - new Date(a.created_at)
    );
    
    sortedOrders.forEach(order => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>#${secHtml(order.id)}</strong></td>
            <td>${secHtml(order.customer_name)}</td>
            <td>${secHtml(order.table_number) || 'N/A'}</td>
            <td>${order.items ? order.items.length : 0} items</td>
            <td><strong>$${(order.total || 0).toFixed(2)}</strong></td>
            <td><span class="order-status-badge status-${secHtml(order.status)}">${secHtml(getStatusText(order.status))}</span></td>
            <td>${secHtml(getTimeElapsed(order.created_at))}</td>
            <td>
                <div class="order-actions">
                    <button class="btn btn-sm btn-outline" onclick="viewOrderDetails(${secArg(order.id)})" title="Ver detalles">
                        <i class="fas fa-eye"></i>
                    </button>
                    ${order.status === 'pending' ? `
                    <button class="btn btn-sm btn-outline" onclick="updateOrderStatusQuick(${secArg(order.id)}, 'preparing')" title="Marcar como Despachado">
                        <i class="fas fa-truck"></i>
                    </button>
                    ` : ''}
                    ${order.status === 'preparing' ? `
                    <button class="btn btn-sm btn-outline" onclick="updateOrderStatusQuick(${secArg(order.id)}, 'ready')" title="Marcar como Instalado">
                        <i class="fas fa-wrench"></i>
                    </button>
                    ` : ''}
                    ${order.status === 'ready' ? `
                    <button class="btn btn-sm btn-success" onclick="updateOrderStatusQuick(${secArg(order.id)}, 'sold')" title="Marcar como Vendido">
                        <i class="fas fa-dollar-sign"></i>
                    </button>
                    ` : ''}
                    <button class="btn btn-sm btn-outline btn-danger" onclick="cancelOrder(${secArg(order.id)})" title="Cancelar">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </td>
        `;
        ordersTable.appendChild(row);
    });
}

// Obtener texto del estado - VERSIÓN ACTUALIZADA CON "VENDIDO"
function getStatusText(status) {
    const statusMap = {
        'pending': 'Pendiente',
        'preparing': 'Despachado',
        'ready': 'Instalado',
        'sold': 'Vendido',
        'delivered': 'Entregado',
        'cancelled': 'Cancelado'
    };
    return statusMap[status] || status;
}

// Actualizar contadores de órdenes - VERSIÓN ACTUALIZADA CON "VENDIDO"
function updateOrderCounters() {
    const stats = currentSalesState.stats;
    
    // Actualizar elementos del DOM si existen
    const elements = {
        'pending-orders': stats.pendingOrders || 0,
        'preparing-orders': stats.preparingOrders || 0,
        'ready-orders': stats.readyOrders || 0,
        'sold-orders': stats.soldOrders || 0,
        'delivered-orders': stats.deliveredOrders || 0
    };

    Object.entries(elements).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });

    // Actualizar textos de los contadores si es necesario
    updateStatusCountersText();
}

// =============================================
// FUNCIONES PARA HISTORIAL DE PEDIDOS
// =============================================

// Cargar historial de pedidos
async function loadOrderHistory() {
    try {
        console.log('📜 Cargando historial de pedidos...');
        
        // Obtener filtros
        const startDate = document.getElementById('start-date')?.value;
        const endDate = document.getElementById('end-date')?.value;
        const statusFilter = document.getElementById('status-filter')?.value;
        
        // Construir parámetros de consulta
        const params = new URLSearchParams();
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        if (statusFilter) params.append('status', statusFilter);
        
        const queryString = params.toString();
        const url = queryString ? `/api/orders?${queryString}` : '/api/orders';
        
        const result = await apiCall(url);
        
        if (result.success) {
            currentSalesState.orders = result.orders || [];
            renderOrderHistory();
            showNotification(`Historial cargado: ${currentSalesState.orders.length} pedidos`, 'success');
        } else {
            throw new Error(result.message || 'Error al cargar historial');
        }
        
    } catch (error) {
        console.error('❌ Error cargando historial de pedidos:', error);
        showNotification('Error al cargar historial de pedidos', 'error');
        // Mostrar datos de ejemplo para desarrollo
        renderOrderHistoryWithSampleData();
    }
}

// Renderizar historial de pedidos - VERSIÓN ACTUALIZADA
function renderOrderHistory() {
    const orderHistoryTable = document.getElementById('order-history-table');
    if (!orderHistoryTable) return;
    
    orderHistoryTable.innerHTML = '';
    
    // Filtrar órdenes no canceladas para el historial
    const nonCancelledOrders = currentSalesState.orders.filter(order => order.status !== 'cancelled');
    
    if (nonCancelledOrders.length === 0) {
        orderHistoryTable.innerHTML = `
            <tr>
                <td colspan="8" class="empty-state">
                    <i class="fas fa-history"></i>
                    <p>No hay pedidos en el historial</p>
                    <small>Los pedidos completados aparecerán aquí</small>
                </td>
            </tr>
        `;
        return;
    }
    
    // Ordenar pedidos por fecha (más reciente primero)
    const sortedOrders = [...nonCancelledOrders].sort((a, b) => 
        new Date(b.created_at) - new Date(a.created_at)
    );
    
    sortedOrders.forEach(order => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>#${secHtml(order.id)}</strong></td>
            <td>${secHtml(order.customer_name) || 'N/A'}</td>
            <td>${secHtml(order.table_number) || 'N/A'}</td>
            <td>${order.items ? order.items.length : 0} items</td>
            <td><strong>$${(order.total || 0).toFixed(2)}</strong></td>
            <td><span class="order-status-badge status-${secHtml(order.status)}">${secHtml(getStatusText(order.status))}</span></td>
            <td>${secHtml(formatOrderDate(order.created_at))}</td>
            <td>
                <div class="order-actions">
                    <button class="btn btn-sm btn-outline" onclick="viewOrderDetails(${secArg(order.id)})" title="Ver detalles">
                        <i class="fas fa-eye"></i>
                    </button>
                    ${order.status === 'delivered' || order.status === 'sold' ? `
                    <button class="btn btn-sm btn-outline" onclick="reprintOrder(${secArg(order.id)})" title="Reimprimir">
                        <i class="fas fa-print"></i>
                    </button>
                    ` : ''}
                </div>
            </td>
        `;
        orderHistoryTable.appendChild(row);
    });
}

// Formatear fecha del pedido
function formatOrderDate(dateString) {
    if (!dateString) return 'N/A';
    
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('es-ES', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (error) {
        return dateString;
    }
}

// Filtrar pedidos
function filterOrders() {
    loadOrderHistory();
}

// =============================================
// FUNCIONES DE EXPORTACIÓN REALES - CORREGIDAS
// =============================================

// Exportar historial - VERSIÓN MEJORADA
function exportOrderHistory() {
    try {
        // Filtrar órdenes no canceladas
        const nonCancelledOrders = currentSalesState.orders.filter(order => order.status !== 'cancelled');
        
        if (nonCancelledOrders.length === 0) {
            showNotification('No hay datos para exportar', 'warning');
            return;
        }
        
        // Crear CSV con nuevos nombres de estado
        let csv = 'ID,Cliente,Mesa,Items,Total,Estado,Fecha\n';
        
        nonCancelledOrders.forEach(order => {
            csv += `"${order.id}","${order.customer_name || ''}","${order.table_number || ''}",`;
            csv += `"${order.items ? order.items.length : 0}","${order.total || 0}","${getStatusText(order.status)}",`;
            csv += `"${formatOrderDate(order.created_at)}"\n`;
        });
        
        // Descargar archivo
        downloadCSV(csv, `historial_pedidos_${new Date().toISOString().split('T')[0]}.csv`);
        showNotification('Historial exportado correctamente', 'success');
        
    } catch (error) {
        console.error('❌ Error exportando historial:', error);
        showNotification('Error al exportar historial', 'error');
    }
}

// Función genérica para descargar CSV
function downloadCSV(csv, filename) {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Función genérica para descargar PDF
function downloadPDF(pdf, filename) {
    const blob = new Blob([pdf], { type: 'application/pdf' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Exportar a Excel (CSV)
function exportToExcel(data, headers, filename) {
    try {
        let csv = headers.join(',') + '\n';
        
        data.forEach(row => {
            const rowData = headers.map(header => {
                const value = row[header] || '';
                // Escapar comillas y comas
                return `"${String(value).replace(/"/g, '""')}"`;
            });
            csv += rowData.join(',') + '\n';
        });
        
        downloadCSV(csv, filename);
        showNotification('Archivo Excel exportado correctamente', 'success');
    } catch (error) {
        console.error('❌ Error exportando a Excel:', error);
        showNotification('Error al exportar a Excel', 'error');
    }
}

// Exportar a PDF usando jsPDF
function exportToPDF(title, headers, data, filename) {
    try {
        // Verificar si jsPDF está disponible
        if (typeof jsPDF === 'undefined') {
            showNotification('Error: Librería PDF no disponible', 'error');
            return;
        }

        const doc = new jsPDF();
        
        // Título
        doc.setFontSize(16);
        doc.text(title, 14, 15);
        
        // Fecha de generación
        doc.setFontSize(10);
        doc.text(`Generado: ${new Date().toLocaleString()}`, 14, 22);
        
        // Tabla
        doc.autoTable({
            startY: 30,
            head: [headers],
            body: data,
            styles: { fontSize: 8 },
            headStyles: { fillColor: [66, 139, 202] }
        });
        
        // Descargar
        doc.save(filename);
        showNotification('Archivo PDF exportado correctamente', 'success');
    } catch (error) {
        console.error('❌ Error exportando a PDF:', error);
        showNotification('Error al exportar a PDF', 'error');
    }
}

// Exportar reporte de ventas a Excel
function exportSalesReportToExcel() {
    if (!currentSalesState.currentReportData) {
        showNotification('No hay datos de reporte para exportar', 'warning');
        return;
    }

    const headers = ['Fecha', 'Órdenes', 'Ingresos', 'Ticket Promedio'];
    const data = Object.entries(currentSalesState.currentReportData.dailySales || {}).map(([date, sales]) => ({
        'Fecha': formatDateForDisplay(date),
        'Órdenes': sales.orders,
        'Ingresos': `$${sales.revenue.toFixed(2)}`,
        'Ticket Promedio': `$${sales.orders > 0 ? (sales.revenue / sales.orders).toFixed(2) : '0.00'}`
    }));

    exportToExcel(data, headers, `reporte_ventas_${new Date().toISOString().split('T')[0]}.csv`);
}

// Exportar reporte de ventas a PDF
function exportSalesReportToPDF() {
    if (!currentSalesState.currentReportData) {
        showNotification('No hay datos de reporte para exportar', 'warning');
        return;
    }

    const title = 'Reporte de Ventas';
    const headers = ['Fecha', 'Órdenes', 'Ingresos', 'Ticket Promedio'];
    const data = Object.entries(currentSalesState.currentReportData.dailySales || {}).map(([date, sales]) => [
        formatDateForDisplay(date),
        sales.orders.toString(),
        `$${sales.revenue.toFixed(2)}`,
        `$${sales.orders > 0 ? (sales.revenue / sales.orders).toFixed(2) : '0.00'}`
    ]);

    exportToPDF(title, headers, data, `reporte_ventas_${new Date().toISOString().split('T')[0]}.pdf`);
}

// Exportar reporte diario
function exportDailyReport(date) {
    const ordersForDay = currentSalesState.orders.filter(order => {
        const orderDate = new Date(order.created_at).toISOString().split('T')[0];
        return orderDate === date && order.status !== 'cancelled';
    });

    if (ordersForDay.length === 0) {
        showNotification('No hay datos para el día seleccionado', 'warning');
        return;
    }

    const headers = ['ID', 'Cliente', 'Items', 'Total', 'Estado', 'Fecha'];
    const data = ordersForDay.map(order => ({
        'ID': order.id,
        'Cliente': order.customer_name,
        'Items': order.items ? order.items.length : 0,
        'Total': `$${order.total?.toFixed(2) || '0.00'}`,
        'Estado': getStatusText(order.status),
        'Fecha': formatOrderDate(order.created_at)
    }));

    exportToExcel(data, headers, `reporte_diario_${date}.csv`);
}

// Exportar reporte semanal
function exportWeeklyReport(startDate, endDate) {
    const ordersForWeek = currentSalesState.orders.filter(order => {
        const orderDate = new Date(order.created_at).toISOString().split('T')[0];
        return orderDate >= startDate && orderDate <= endDate && order.status !== 'cancelled';
    });

    if (ordersForWeek.length === 0) {
        showNotification('No hay datos para el período seleccionado', 'warning');
        return;
    }

    const headers = ['Fecha', 'Órdenes', 'Ingresos', 'Promedio/Orden'];
    const data = Object.entries(groupOrdersByDate(ordersForWeek)).map(([date, sales]) => ({
        'Fecha': formatDateForDisplay(date),
        'Órdenes': sales.orders,
        'Ingresos': `$${sales.revenue.toFixed(2)}`,
        'Promedio/Orden': `$${sales.orders > 0 ? (sales.revenue / sales.orders).toFixed(2) : '0.00'}`
    }));

    exportToExcel(data, headers, `reporte_semanal_${startDate}_a_${endDate}.csv`);
}

// Exportar reporte mensual
function exportMonthlyReport(startDate, endDate) {
    const ordersForMonth = currentSalesState.orders.filter(order => {
        const orderDate = new Date(order.created_at).toISOString().split('T')[0];
        return orderDate >= startDate && orderDate <= endDate && order.status !== 'cancelled';
    });

    if (ordersForMonth.length === 0) {
        showNotification('No hay datos para el período seleccionado', 'warning');
        return;
    }

    const headers = ['Semana', 'Órdenes', 'Ingresos', 'Promedio/Orden'];
    const data = Object.entries(groupOrdersByWeek(ordersForMonth)).map(([week, sales]) => ({
        'Semana': week,
        'Órdenes': sales.orders,
        'Ingresos': `$${sales.revenue.toFixed(2)}`,
        'Promedio/Orden': `$${sales.orders > 0 ? (sales.revenue / sales.orders).toFixed(2) : '0.00'}`
    }));

    exportToExcel(data, headers, `reporte_mensual_${startDate}_a_${endDate}.csv`);
}

// Función auxiliar para agrupar órdenes por fecha
function groupOrdersByDate(orders) {
    const grouped = {};
    orders.forEach(order => {
        const orderDate = new Date(order.created_at).toISOString().split('T')[0];
        if (!grouped[orderDate]) {
            grouped[orderDate] = { orders: 0, revenue: 0 };
        }
        grouped[orderDate].orders += 1;
        grouped[orderDate].revenue += order.total || 0;
    });
    return grouped;
}

// Función auxiliar para agrupar órdenes por semana
function groupOrdersByWeek(orders) {
    const grouped = {};
    orders.forEach(order => {
        const orderDate = new Date(order.created_at);
        const weekNumber = getWeekNumber(orderDate);
        const weekKey = `Semana ${weekNumber}`;
        
        if (!grouped[weekKey]) {
            grouped[weekKey] = { orders: 0, revenue: 0 };
        }
        grouped[weekKey].orders += 1;
        grouped[weekKey].revenue += order.total || 0;
    });
    return grouped;
}

// Datos de ejemplo para desarrollo
function renderOrderHistoryWithSampleData() {
    const orderHistoryTable = document.getElementById('order-history-table');
    if (!orderHistoryTable) return;
    
    const sampleOrders = [
        {
            id: 1001,
            customer_name: 'Juan Pérez',
            table_number: 'Mesa 5',
            items: [{}, {}, {}],
            total: 45.50,
            status: 'delivered',
            created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
        },
        {
            id: 1002,
            customer_name: 'María García',
            table_number: 'Mesa 2',
            items: [{}, {}],
            total: 32.75,
            status: 'sold',
            created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
        },
        {
            id: 1003,
            customer_name: 'Carlos López',
            table_number: 'Mesa 8',
            items: [{}],
            total: 18.00,
            status: 'ready',
            created_at: new Date().toISOString()
        }
    ];
    
    currentSalesState.orders = sampleOrders;
    renderOrderHistory();
    showNotification('Mostrando datos de ejemplo para desarrollo', 'info');
}

// Reimprimir pedido
function reprintOrder(orderId) {
    showNotification(`Función de reimpresión para pedido #${orderId}`, 'info');
    // Aquí iría la lógica para reimprimir el pedido
}

// =============================================
// FUNCIONES PARA REPORTES - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
// =============================================

// Función para generar reportes - VERSIÓN CORREGIDA
function generateReport() {
    try {
        console.log('📊 Generando reporte...');
        
        // Obtener parámetros del formulario de reportes CON VERIFICACIÓN
        const reportTypeElement = document.getElementById('report-type');
        const startDateElement = document.getElementById('report-start-date');
        const endDateElement = document.getElementById('report-end-date');
        const formatElement = document.getElementById('report-format');
        
        // Verificar que los elementos existen
        if (!reportTypeElement || !startDateElement || !endDateElement || !formatElement) {
            console.error('❌ Elementos del formulario de reportes no encontrados');
            showNotification('Error: Formulario de reportes no cargado correctamente', 'error');
            return;
        }
        
        const reportType = reportTypeElement.value || 'sales';
        let startDate = startDateElement.value;
        let endDate = endDateElement.value;
        const format = formatElement.value || 'html';
        
        console.log(`📈 Tipo de reporte: ${reportType}, Fecha inicio: ${startDate}, Fecha fin: ${endDate}`);
        
        // Validar fechas
        if (!startDate || !endDate) {
            console.log('⚠️ Fechas no especificadas, usando valores por defecto');
            const defaultDates = getDefaultDates(reportType);
            startDate = defaultDates.start;
            endDate = defaultDates.end;
            
            // Actualizar los campos del formulario
            startDateElement.value = startDate;
            endDateElement.value = endDate;
        }
        
        console.log(`🎯 Fechas finales - Inicio: ${startDate}, Fin: ${endDate}`);
        
        // Mostrar estado de carga
        showNotification('Generando reporte...', 'info');
        
        // Llamar a la función específica según el tipo de reporte
        switch(reportType) {
            case 'sales':
                generateSalesReport(startDate, endDate, format);
                break;
            case 'products':
                generateProductsReport(startDate, endDate, format);
                break;
            case 'customers':
                generateCustomersReport(startDate, endDate, format);
                break;
            case 'daily':
                generateDailyReport(startDate, endDate, format);
                break;
            case 'weekly':
                generateWeeklyReport(startDate, endDate, format);
                break;
            case 'monthly':
                generateMonthlyReport(startDate, endDate, format);
                break;
            default:
                showNotification('Tipo de reporte no válido', 'error');
        }
        
    } catch (error) {
        console.error('❌ Error generando reporte:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

// Función para obtener fechas por defecto según el tipo de reporte
function getDefaultDates(reportType) {
    const today = new Date();
    const endDate = today.toISOString().split('T')[0];
    
    let startDate = new Date();
    
    switch(reportType) {
        case 'daily':
            // Hoy nada más
            startDate = today;
            break;
        case 'weekly':
            // Últimos 7 días
            startDate.setDate(today.getDate() - 7);
            break;
        case 'monthly':
            // Últimos 30 días
            startDate.setDate(today.getDate() - 30);
            break;
        default:
            // Por defecto: últimos 7 días
            startDate.setDate(today.getDate() - 7);
    }
    
    return {
        start: startDate.toISOString().split('T')[0],
        end: endDate
    };
}

// Reporte diario - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
async function generateDailyReport(startDate, endDate, format = 'html') {
    try {
        console.log('📅 Generando reporte diario...');
        
        // Para reporte diario, usar solo un día
        if (startDate !== endDate) {
            endDate = startDate; // Reporte diario muestra solo un día
        }
        
        const result = await apiCall(`/api/reports/daily?date=${startDate}`);
        
        if (result.success) {
            displayDailyReport(result.report, format);
        } else {
            generateLocalDailyReport(startDate, format);
        }
        
    } catch (error) {
        console.log('⚠️ Usando datos locales para reporte diario');
        generateLocalDailyReport(startDate, format);
    }
}

// Reporte semanal - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
async function generateWeeklyReport(startDate, endDate, format = 'html') {
    try {
        console.log('📅 Generando reporte semanal...');
        
        const result = await apiCall(`/api/reports/weekly?start_date=${startDate}&end_date=${endDate}`);
        
        if (result.success) {
            displayWeeklyReport(result.report, format);
        } else {
            generateLocalWeeklyReport(startDate, endDate, format);
        }
        
    } catch (error) {
        console.log('⚠️ Usando datos locales para reporte semanal');
        generateLocalWeeklyReport(startDate, endDate, format);
    }
}

// Reporte mensual - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
async function generateMonthlyReport(startDate, endDate, format = 'html') {
    try {
        console.log('📅 Generando reporte mensual...');
        
        const result = await apiCall(`/api/reports/monthly?start_date=${startDate}&end_date=${endDate}`);
        
        if (result.success) {
            displayMonthlyReport(result.report, format);
        } else {
            generateLocalMonthlyReport(startDate, endDate, format);
        }
        
    } catch (error) {
        console.log('⚠️ Usando datos locales para reporte mensual');
        generateLocalMonthlyReport(startDate, endDate, format);
    }
}

// Generar reporte diario local - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
function generateLocalDailyReport(date, format) {
    const ordersForDay = currentSalesState.orders.filter(order => {
        const orderDate = new Date(order.created_at).toISOString().split('T')[0];
        return orderDate === date && order.status !== 'cancelled';
    });
    
    const reportData = {
        date: date,
        totalOrders: ordersForDay.length,
        totalRevenue: ordersForDay.reduce((sum, order) => sum + (order.total || 0), 0),
        orders: ordersForDay,
        period: 'daily'
    };
    
    displayDailyReport(reportData, format);
}

// Generar reporte semanal local - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
function generateLocalWeeklyReport(startDate, endDate, format) {
    const ordersForWeek = currentSalesState.orders.filter(order => {
        const orderDate = new Date(order.created_at).toISOString().split('T')[0];
        return orderDate >= startDate && orderDate <= endDate && order.status !== 'cancelled';
    });
    
    // Agrupar por día
    const dailySales = {};
    ordersForWeek.forEach(order => {
        const orderDate = new Date(order.created_at).toISOString().split('T')[0];
        if (!dailySales[orderDate]) {
            dailySales[orderDate] = {
                orders: 0,
                revenue: 0,
                date: orderDate
            };
        }
        dailySales[orderDate].orders += 1;
        dailySales[orderDate].revenue += order.total || 0;
    });
    
    const reportData = {
        startDate: startDate,
        endDate: endDate,
        totalOrders: ordersForWeek.length,
        totalRevenue: ordersForWeek.reduce((sum, order) => sum + (order.total || 0), 0),
        dailySales: dailySales,
        period: 'weekly'
    };
    
    displayWeeklyReport(reportData, format);
}

// Generar reporte mensual local - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
function generateLocalMonthlyReport(startDate, endDate, format) {
    const ordersForMonth = currentSalesState.orders.filter(order => {
        const orderDate = new Date(order.created_at).toISOString().split('T')[0];
        return orderDate >= startDate && orderDate <= endDate && order.status !== 'cancelled';
    });
    
    // Agrupar por semana
    const weeklySales = {};
    ordersForMonth.forEach(order => {
        const orderDate = new Date(order.created_at);
        const weekNumber = getWeekNumber(orderDate);
        const weekKey = `Semana ${weekNumber}`;
        
        if (!weeklySales[weekKey]) {
            weeklySales[weekKey] = {
                orders: 0,
                revenue: 0,
                week: weekNumber
            };
        }
        weeklySales[weekKey].orders += 1;
        weeklySales[weekKey].revenue += order.total || 0;
    });
    
    const reportData = {
        startDate: startDate,
        endDate: endDate,
        totalOrders: ordersForMonth.length,
        totalRevenue: ordersForMonth.reduce((sum, order) => sum + (order.total || 0), 0),
        weeklySales: weeklySales,
        period: 'monthly'
    };
    
    displayMonthlyReport(reportData, format);
}

// Función auxiliar para obtener número de semana
function getWeekNumber(date) {
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
    const pastDaysOfYear = (date - firstDayOfYear) / 86400000;
    return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
}

// Mostrar reporte diario
function displayDailyReport(reportData, format) {
    const reportOutput = document.getElementById('report-output');
    if (!reportOutput) return;
    
    const ordersHTML = reportData.orders.map(order => `
        <tr>
            <td>#${secHtml(order.id)}</td>
            <td>${secHtml(order.customer_name)}</td>
            <td>${order.items ? order.items.length : 0} items</td>
            <td>$${order.total?.toFixed(2) || '0.00'}</td>
            <td><span class="order-status-badge status-${secHtml(order.status)}">${secHtml(getStatusText(order.status))}</span></td>
        </tr>
    `).join('');
    
    reportOutput.innerHTML = `
        <div class="daily-report">
            <div class="report-header">
                <h3>📅 Reporte Diario - ${secHtml(reportData.date)}</h3>
                <div class="report-summary">
                    <div class="summary-item">
                        <span class="summary-value">${secHtml(reportData.totalOrders)}</span>
                        <span class="summary-label">Órdenes Totales</span>
                    </div>
                    <div class="summary-item">
                        <span class="summary-value">$${reportData.totalRevenue.toFixed(2)}</span>
                        <span class="summary-label">Ingresos Totales</span>
                    </div>
                </div>
            </div>
            
            <div class="report-section">
                <h4>Órdenes del Día</h4>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th># Orden</th>
                            <th>Cliente</th>
                            <th>Items</th>
                            <th>Total</th>
                            <th>Estado</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${ordersHTML}
                    </tbody>
                </table>
            </div>
            
            <div class="report-actions">
                <button class="btn btn-primary" onclick="exportDailyReport('${secJs(reportData.date)}')">
                    <i class="fas fa-download"></i> Exportar Reporte Diario
                </button>
            </div>
        </div>
    `;
    
    showNotification('Reporte diario generado', 'success');
}

// Mostrar reporte semanal
function displayWeeklyReport(reportData, format) {
    const reportOutput = document.getElementById('report-output');
    if (!reportOutput) return;
    
    const dailySalesHTML = Object.entries(reportData.dailySales || {})
        .map(([date, data]) => `
            <tr>
                <td>${secHtml(formatDateForDisplay(date))}</td>
                <td>${secHtml(data.orders)}</td>
                <td>$${data.revenue.toFixed(2)}</td>
                <td>$${data.orders > 0 ? (data.revenue / data.orders).toFixed(2) : '0.00'}</td>
            </tr>
        `).join('');
    
    reportOutput.innerHTML = `
        <div class="weekly-report">
            <div class="report-header">
                <h3>📅 Reporte Semanal</h3>
                <div class="report-period">${secHtml(reportData.startDate)} - ${secHtml(reportData.endDate)}</div>
                <div class="report-summary">
                    <div class="summary-item">
                        <span class="summary-value">${secHtml(reportData.totalOrders)}</span>
                        <span class="summary-label">Órdenes Totales</span>
                    </div>
                    <div class="summary-item">
                        <span class="summary-value">$${reportData.totalRevenue.toFixed(2)}</span>
                        <span class="summary-label">Ingresos Totales</span>
                    </div>
                    <div class="summary-item">
                        <span class="summary-value">$${reportData.totalOrders > 0 ? (reportData.totalRevenue / reportData.totalOrders).toFixed(2) : '0.00'}</span>
                        <span class="summary-label">Ticket Promedio</span>
                    </div>
                </div>
            </div>
            
            <div class="report-section">
                <h4>Ventas por Día</h4>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>Fecha</th>
                            <th>Órdenes</th>
                            <th>Ingresos</th>
                            <th>Promedio/Orden</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${dailySalesHTML}
                    </tbody>
                </table>
            </div>
            
            <div class="report-actions">
                <button class="btn btn-primary" onclick="exportWeeklyReport('${secJs(reportData.startDate)}', '${secJs(reportData.endDate)}')">
                    <i class="fas fa-download"></i> Exportar Reporte Semanal
                </button>
            </div>
        </div>
    `;
    
    showNotification('Reporte semanal generado', 'success');
}

// Mostrar reporte mensual
function displayMonthlyReport(reportData, format) {
    const reportOutput = document.getElementById('report-output');
    if (!reportOutput) return;
    
    const weeklySalesHTML = Object.entries(reportData.weeklySales || {})
        .map(([week, data]) => `
            <tr>
                <td>${secHtml(week)}</td>
                <td>${secHtml(data.orders)}</td>
                <td>$${data.revenue.toFixed(2)}</td>
                <td>$${data.orders > 0 ? (data.revenue / data.orders).toFixed(2) : '0.00'}</td>
            </tr>
        `).join('');
    
    reportOutput.innerHTML = `
        <div class="monthly-report">
            <div class="report-header">
                <h3>📅 Reporte Mensual</h3>
                <div class="report-period">${secHtml(reportData.startDate)} - ${secHtml(reportData.endDate)}</div>
                <div class="report-summary">
                    <div class="summary-item">
                        <span class="summary-value">${secHtml(reportData.totalOrders)}</span>
                        <span class="summary-label">Órdenes Totales</span>
                    </div>
                    <div class="summary-item">
                        <span class="summary-value">$${reportData.totalRevenue.toFixed(2)}</span>
                        <span class="summary-label">Ingresos Totales</span>
                    </div>
                    <div class="summary-item">
                        <span class="summary-value">$${reportData.totalOrders > 0 ? (reportData.totalRevenue / reportData.totalOrders).toFixed(2) : '0.00'}</span>
                        <span class="summary-label">Ticket Promedio</span>
                    </div>
                </div>
            </div>
            
            <div class="report-section">
                <h4>Ventas por Semana</h4>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>Semana</th>
                            <th>Órdenes</th>
                            <th>Ingresos</th>
                            <th>Promedio/Orden</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${weeklySalesHTML}
                    </tbody>
                </table>
            </div>
            
            <div class="report-actions">
                <button class="btn btn-primary" onclick="exportMonthlyReport('${secJs(reportData.startDate)}', '${secJs(reportData.endDate)}')">
                    <i class="fas fa-download"></i> Exportar Reporte Mensual
                </button>
            </div>
        </div>
    `;
    
    showNotification('Reporte mensual generado', 'success');
}

// Reporte de ventas - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
async function generateSalesReport(startDate, endDate, format = 'html') {
    try {
        console.log('💰 Generando reporte de ventas...');
        
        // Construir parámetros
        const params = new URLSearchParams();
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        params.append('type', 'sales');
        
        const queryString = params.toString();
        const url = queryString ? `/api/reports/sales?${queryString}` : '/api/reports/sales';
        
        const result = await apiCall(url);
        
        if (result.success) {
            currentSalesState.currentReportData = result.report;
            displaySalesReport(result.report, format);
        } else {
            // Fallback: generar reporte local
            generateLocalSalesReport(startDate, endDate, format);
        }
        
    } catch (error) {
        console.log('⚠️ Usando datos locales para reporte de ventas');
        generateLocalSalesReport(startDate, endDate, format);
    }
}

// Reporte de productos - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
async function generateProductsReport(startDate, endDate, format = 'html') {
    try {
        console.log('📦 Generando reporte de productos...');
        
        // Filtrar órdenes no canceladas en el período
        const ordersInPeriod = currentSalesState.orders.filter(order => {
            const orderDate = new Date(order.created_at).toISOString().split('T')[0];
            return orderDate >= startDate && orderDate <= endDate && order.status !== 'cancelled';
        });
        
        // Calcular productos populares desde órdenes
        const productSales = {};
        ordersInPeriod.forEach(order => {
            if (order.items) {
                order.items.forEach(item => {
                    const productId = item.product_id || item.product?.id;
                    const productName = item.product_name || item.product?.name;
                    if (productId && productName) {
                        if (!productSales[productId]) {
                            productSales[productId] = {
                                name: productName,
                                sales: 0,
                                revenue: 0
                            };
                        }
                        productSales[productId].sales += item.quantity || 1;
                        productSales[productId].revenue += (item.price || 0) * (item.quantity || 1);
                    }
                });
            }
        });
        
        const popularProducts = Object.values(productSales)
            .sort((a, b) => b.sales - a.sales)
            .slice(0, 10);
        
        if (popularProducts.length === 0) {
            showNotification('No hay datos de productos para generar el reporte', 'warning');
            return;
        }
        
        displayProductsReport(popularProducts, format);
        
    } catch (error) {
        console.error('❌ Error en reporte de productos:', error);
        showNotification('Error al generar reporte de productos', 'error');
    }
}

// Reporte de clientes - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
async function generateCustomersReport(startDate, endDate, format = 'html') {
    try {
        console.log('👥 Generando reporte de clientes...');
        
        // Calcular datos de clientes desde las órdenes no canceladas
        const customerData = calculateCustomerData(startDate, endDate);
        
        if (customerData.length === 0) {
            showNotification('No hay datos de clientes para generar el reporte', 'warning');
            return;
        }
        
        displayCustomersReport(customerData, format);
        
    } catch (error) {
        console.error('❌ Error en reporte de clientes:', error);
        showNotification('Error al generar reporte de clientes', 'error');
    }
}

// Calcular datos de clientes desde órdenes locales - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
function calculateCustomerData(startDate = null, endDate = null) {
    const customerMap = {};
    
    currentSalesState.orders.forEach(order => {
        // Filtrar por fecha si se especifica
        if (startDate && endDate) {
            const orderDate = new Date(order.created_at).toISOString().split('T')[0];
            if (orderDate < startDate || orderDate > endDate) {
                return;
            }
        }
        
        // Excluir órdenes canceladas
        if (order.status !== 'cancelled' && order.customer_name && order.customer_name !== 'N/A') {
            const customerName = order.customer_name;
            
            if (!customerMap[customerName]) {
                customerMap[customerName] = {
                    name: customerName,
                    orders: 0,
                    total: 0,
                    lastOrder: order.created_at
                };
            }
            
            customerMap[customerName].orders += 1;
            customerMap[customerName].total += order.total || 0;
            
            // Mantener la fecha más reciente
            if (new Date(order.created_at) > new Date(customerMap[customerName].lastOrder)) {
                customerMap[customerName].lastOrder = order.created_at;
            }
        }
    });
    
    return Object.values(customerMap)
        .sort((a, b) => b.total - a.total)
        .slice(0, 20); // Top 20 clientes
}

// Generar reporte de ventas local - VERSIÓN CORREGIDA (EXCLUYE CANCELADOS)
function generateLocalSalesReport(startDate, endDate, format) {
    try {
        console.log('💻 Generando reporte local de ventas...');
        
        let ordersToAnalyze = currentSalesState.orders.filter(order => order.status !== 'cancelled');
        
        // Filtrar por fecha si se especificó
        if (startDate || endDate) {
            ordersToAnalyze = ordersToAnalyze.filter(order => {
                const orderDate = new Date(order.created_at);
                const start = startDate ? new Date(startDate) : new Date('2000-01-01');
                const end = endDate ? new Date(endDate) : new Date('2100-01-01');
                
                return orderDate >= start && orderDate <= end;
            });
        }
        
        // Calcular métricas
        const totalOrders = ordersToAnalyze.length;
        const totalRevenue = ordersToAnalyze.reduce((sum, order) => sum + (order.total || 0), 0);
        const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
        
        // Órdenes por estado
        const ordersByStatus = {};
        ordersToAnalyze.forEach(order => {
            const status = order.status || 'unknown';
            ordersByStatus[status] = (ordersByStatus[status] || 0) + 1;
        });
        
        // Ventas por día (últimos 7 días)
        const salesByDay = {};
        const last7Days = [...Array(7)].map((_, i) => {
            const date = new Date();
            date.setDate(date.getDate() - i);
            return date.toISOString().split('T')[0];
        }).reverse();
        
        last7Days.forEach(day => {
            const dayOrders = ordersToAnalyze.filter(order => {
                const orderDate = new Date(order.created_at).toISOString().split('T')[0];
                return orderDate === day;
            });
            salesByDay[day] = {
                orders: dayOrders.length,
                revenue: dayOrders.reduce((sum, order) => sum + (order.total || 0), 0)
            };
        });
        
        const reportData = {
            period: {
                start: startDate || 'Inicio',
                end: endDate || 'Actual'
            },
            summary: {
                totalOrders,
                totalRevenue,
                avgOrderValue,
                ordersByStatus
            },
            dailySales: salesByDay,
            generatedAt: new Date().toISOString()
        };
        
        currentSalesState.currentReportData = reportData;
        displaySalesReport(reportData, format);
        
    } catch (error) {
        console.error('❌ Error en reporte local:', error);
        showNotification('Error al generar reporte local', 'error');
    }
}

// Mostrar reporte de ventas
function displaySalesReport(reportData, format) {
    try {
        const reportOutput = document.getElementById('report-output');
        if (!reportOutput) {
            showNotification('No se encontró el contenedor de reportes', 'error');
            return;
        }
        
        if (format === 'html') {
            reportOutput.innerHTML = generateSalesReportHTML(reportData);
        } else if (format === 'pdf') {
            exportSalesReportToPDF();
        } else if (format === 'excel') {
            exportSalesReportToExcel();
        } else {
            showNotification('Formato no soportado', 'error');
        }
        
        if (format === 'html') {
            showNotification('Reporte de ventas generado correctamente', 'success');
        }
        
    } catch (error) {
        console.error('❌ Error mostrando reporte:', error);
        showNotification('Error al mostrar reporte', 'error');
    }
}

// Generar HTML para reporte de ventas
function generateSalesReportHTML(reportData) {
    const statusItems = Object.entries(reportData.summary.ordersByStatus || {})
        .map(([status, count]) => `
            <div class="status-item">
                <span class="status-name">${secHtml(getStatusText(status))}</span>
                <span class="status-count">${secHtml(count)} órdenes</span>
            </div>
        `).join('');
    
    const dailySalesItems = Object.entries(reportData.dailySales || {})
        .map(([date, data]) => `
            <tr>
                <td>${secHtml(formatDateForDisplay(date))}</td>
                <td>${secHtml(data.orders)}</td>
                <td>$${data.revenue.toFixed(2)}</td>
            </tr>
        `).join('');
    
    return `
        <div class="sales-report">
            <div class="report-header">
                <h3>📊 Reporte de Ventas</h3>
                <div class="report-period">
                    Período: ${secHtml(reportData.period.start)} - ${secHtml(reportData.period.end)}
                </div>
                <div class="report-generated">
                    Generado: ${new Date(reportData.generatedAt).toLocaleString()}
                </div>
            </div>
            
            <div class="report-summary">
                <h4>Resumen General</h4>
                <div class="summary-cards">
                    <div class="summary-card">
                        <div class="summary-value">${secHtml(reportData.summary.totalOrders)}</div>
                        <div class="summary-label">Total Órdenes</div>
                    </div>
                    <div class="summary-card">
                        <div class="summary-value">$${reportData.summary.totalRevenue.toFixed(2)}</div>
                        <div class="summary-label">Ingresos Totales</div>
                    </div>
                    <div class="summary-card">
                        <div class="summary-value">$${reportData.summary.avgOrderValue.toFixed(2)}</div>
                        <div class="summary-label">Ticket Promedio</div>
                    </div>
                </div>
            </div>
            
            <div class="report-section">
                <h4>Órdenes por Estado</h4>
                <div class="status-grid">
                    ${statusItems}
                </div>
            </div>
            
            <div class="report-section">
                <h4>Ventas por Día (Últimos 7 días)</h4>
                <table class="sales-table">
                    <thead>
                        <tr>
                            <th>Fecha</th>
                            <th>Órdenes</th>
                            <th>Ingresos</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${dailySalesItems}
                    </tbody>
                </table>
            </div>
            
            <div class="report-actions">
                <button class="btn btn-primary" onclick="exportSalesReportToPDF()">
                    <i class="fas fa-download"></i> Exportar PDF
                </button>
                <button class="btn btn-success" onclick="exportSalesReportToExcel()">
                    <i class="fas fa-file-excel"></i> Exportar Excel
                </button>
                <button class="btn btn-info" onclick="printReport()">
                    <i class="fas fa-print"></i> Imprimir
                </button>
            </div>
        </div>
    `;
}

// Mostrar reporte de productos
function displayProductsReport(productsData, format) {
    const reportOutput = document.getElementById('report-output');
    if (!reportOutput) return;
    
    const productsHTML = productsData.map((product, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${secHtml(product.name)}</td>
            <td>${secHtml(product.sales)}</td>
            <td>$${product.revenue.toFixed(2)}</td>
        </tr>
    `).join('');
    
    reportOutput.innerHTML = `
        <div class="products-report">
            <div class="report-header">
                <h3>📦 Productos Más Vendidos</h3>
                <div class="report-generated">
                    Generado: ${new Date().toLocaleString()}
                </div>
            </div>
            
            <table class="products-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Producto</th>
                        <th>Unidades Vendidas</th>
                        <th>Ingresos Generados</th>
                    </tr>
                </thead>
                <tbody>
                    ${productsHTML}
                </tbody>
            </table>
            
            <div class="report-actions">
                <button class="btn btn-primary" onclick="exportProductsReport()">
                    <i class="fas fa-download"></i> Exportar Reporte
                </button>
            </div>
        </div>
    `;
    
    showNotification('Reporte de productos generado', 'success');
}

// Mostrar reporte de clientes
function displayCustomersReport(customersData, format) {
    const reportOutput = document.getElementById('report-output');
    if (!reportOutput) return;
    
    const customersHTML = customersData.map((customer, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${secHtml(customer.name)}</td>
            <td>${secHtml(customer.orders)}</td>
            <td>$${customer.total.toFixed(2)}</td>
            <td>${new Date(customer.lastOrder).toLocaleDateString()}</td>
        </tr>
    `).join('');
    
    reportOutput.innerHTML = `
        <div class="customers-report">
            <div class="report-header">
                <h3>👥 Clientes Más Valiosos</h3>
                <div class="report-generated">
                    Generado: ${new Date().toLocaleString()}
                </div>
            </div>
            
            <table class="customers-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Cliente</th>
                        <th>Total Órdenes</th>
                        <th>Total Gastado</th>
                        <th>Última Orden</th>
                    </tr>
                </thead>
                <tbody>
                    ${customersHTML}
                </tbody>
            </table>
            
            <div class="report-actions">
                <button class="btn btn-primary" onclick="exportCustomersReport()">
                    <i class="fas fa-download"></i> Exportar Reporte
                </button>
            </div>
        </div>
    `;
    
    showNotification('Reporte de clientes generado', 'success');
}

// Funciones de utilidad para reportes
function formatDateForDisplay(dateString) {
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('es-ES', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch (error) {
        return dateString;
    }
}

// Exportar reporte de productos
function exportProductsReport() {
    const productsData = currentSalesState.popularProducts || [];
    if (productsData.length === 0) {
        showNotification('No hay datos de productos para exportar', 'warning');
        return;
    }

    const headers = ['#', 'Producto', 'Unidades Vendidas', 'Ingresos Generados'];
    const data = productsData.map((product, index) => ({
        '#': index + 1,
        'Producto': product.name,
        'Unidades Vendidas': product.sales,
        'Ingresos Generados': `$${product.revenue?.toFixed(2) || '0.00'}`
    }));

    exportToExcel(data, headers, `reporte_productos_${new Date().toISOString().split('T')[0]}.csv`);
}

// Exportar reporte de clientes
function exportCustomersReport() {
    const customersData = calculateCustomerData();
    if (customersData.length === 0) {
        showNotification('No hay datos de clientes para exportar', 'warning');
        return;
    }

    const headers = ['#', 'Cliente', 'Total Órdenes', 'Total Gastado', 'Última Orden'];
    const data = customersData.map((customer, index) => ({
        '#': index + 1,
        'Cliente': customer.name,
        'Total Órdenes': customer.orders,
        'Total Gastado': `$${customer.total.toFixed(2)}`,
        'Última Orden': new Date(customer.lastOrder).toLocaleDateString()
    }));

    exportToExcel(data, headers, `reporte_clientes_${new Date().toISOString().split('T')[0]}.csv`);
}

function printReport() {
    window.print();
}

// Inicializar pestaña de reportes - VERSIÓN MEJORADA
function initializeReportsTab() {
    try {
        console.log('📊 Inicializando pestaña de reportes...');
        
        // Verificar que los elementos existen
        const startDateInput = document.getElementById('report-start-date');
        const endDateInput = document.getElementById('report-end-date');
        const reportTypeInput = document.getElementById('report-type');
        
        if (!startDateInput || !endDateInput || !reportTypeInput) {
            console.error('❌ Elementos del formulario de reportes no encontrados');
            return;
        }
        
        // Establecer fechas por defecto (últimos 7 días)
        const today = new Date();
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(today.getDate() - 7);
        
        startDateInput.value = oneWeekAgo.toISOString().split('T')[0];
        endDateInput.value = today.toISOString().split('T')[0];
        
        // Establecer tipo de reporte por defecto
        reportTypeInput.value = 'sales';
        
        console.log('✅ Pestaña de reportes inicializada correctamente');
        
    } catch (error) {
        console.error('❌ Error inicializando pestaña de reportes:', error);
    }
}

// =============================================
// FUNCIONES PRINCIPALES DE GESTIÓN (CON DESCUENTO DE STOCK)
// =============================================

// Agregar producto al pedido - VERSIÓN MEJORADA CON VERIFICACIÓN DE STOCK
function addProductToOrder(productId) {
    try {
        const product = currentSalesState.products.find(p => p.id === productId);
        if (!product) {
            showNotification('Producto no encontrado', 'error');
            return;
        }

        // Verificar stock disponible
        if (product.stock <= 0) {
            showNotification('Producto sin stock disponible', 'error');
            return;
        }

        const existingItem = currentSalesState.currentOrder.items.find(
            item => item.product.id === productId
        );

        // Verificar si al agregar más unidades se excede el stock
        const newQuantity = existingItem ? existingItem.quantity + 1 : 1;
        if (newQuantity > product.stock) {
            showNotification(`Stock insuficiente. Disponible: ${product.stock} unidades`, 'warning');
            return;
        }

        if (existingItem) {
            existingItem.quantity += 1;
        } else {
            currentSalesState.currentOrder.items.push({
                product: product,
                quantity: 1
            });
        }

        renderOrderSummary();
        showNotification(`${product.name} agregado al pedido`, 'success');
        
    } catch (error) {
        console.error('❌ Error agregando producto:', error);
        showNotification('Error al agregar producto', 'error');
    }
}

// Actualizar cantidad de item - VERSIÓN MEJORADA CON VERIFICACIÓN DE STOCK
function updateOrderItemQuantity(productId, newQuantity) {
    try {
        if (newQuantity < 1) {
            removeOrderItem(productId);
            return;
        }

        const orderItem = currentSalesState.currentOrder.items.find(
            item => item.product.id === productId
        );

        if (orderItem) {
            // Verificar stock disponible
            if (newQuantity > orderItem.product.stock) {
                showNotification(`Stock insuficiente. Disponible: ${orderItem.product.stock}`, 'warning');
                return;
            }
            
            orderItem.quantity = newQuantity;
            renderOrderSummary();
        }
    } catch (error) {
        console.error('❌ Error actualizando cantidad:', error);
    }
}

// Remover item del pedido
function removeOrderItem(productId) {
    try {
        currentSalesState.currentOrder.items = currentSalesState.currentOrder.items.filter(
            item => item.product.id !== productId
        );
        renderOrderSummary();
        showNotification('Producto removido del pedido', 'info');
    } catch (error) {
        console.error('❌ Error removiendo item:', error);
    }
}

// Seleccionar categoría
function selectCategory(categoryId) {
    currentSalesState.selectedCategory = categoryId;
    renderCategories();
    renderProducts(categoryId);
}

// Manejar envío del pedido - VERSIÓN MEJORADA CON DESCUENTO DE STOCK
async function handleOrderSubmit(e) {
    e.preventDefault();
    
    try {
        if (currentSalesState.currentOrder.items.length === 0) {
            showNotification('Agrega al menos un producto al pedido', 'error');
            return;
        }

        // Obtener datos del formulario
        const customerName = document.getElementById('customer-name');
        const customerPhone = document.getElementById('customer-phone');
        const deliveryAddress = document.getElementById('delivery-address');
        const tableNumber = document.getElementById('table-number');
        const paymentMethod = document.getElementById('payment-method');

        // Validaciones
        if (!customerName || !customerPhone || !deliveryAddress || !paymentMethod) {
            showNotification('Error: Formulario incompleto. Recarga la página.', 'error');
            return;
        }

        // Obtener valores
        const customerNameValue = customerName.value;
        const customerPhoneValue = customerPhone.value;
        const deliveryAddressValue = deliveryAddress.value;
        const tableNumberValue = tableNumber ? tableNumber.value : null;
        const paymentMethodValue = paymentMethod.value;

        // Validar campos requeridos
        if (!customerNameValue.trim() || !customerPhoneValue.trim() || !deliveryAddressValue.trim() || !paymentMethodValue.trim()) {
            showNotification('Completa todos los campos requeridos', 'error');
            return;
        }

        // VERIFICAR STOCK ANTES DE PROCEDER
        const stockCheckResults = [];
        for (const item of currentSalesState.currentOrder.items) {
            if (item.product.stock < item.quantity) {
                stockCheckResults.push({
                    product: item.product.name,
                    requested: item.quantity,
                    available: item.product.stock
                });
            }
        }

        if (stockCheckResults.length > 0) {
            const errorMessage = `Stock insuficiente:\n${stockCheckResults.map(item => 
                `• ${item.product}: Solicitado ${item.requested}, Disponible ${item.available}`
            ).join('\n')}`;
            
            showNotification(errorMessage, 'error');
            return;
        }

        // Preparar datos para enviar
        const orderData = {
            customer_name: customerNameValue,
            customer_phone: customerPhoneValue,
            delivery_address: deliveryAddressValue,
            table_number: tableNumberValue,
            payment_method: paymentMethodValue,
            total: currentSalesState.currentOrder.total,
            items: currentSalesState.currentOrder.items.map(item => ({
                product_id: item.product.id,
                quantity: item.quantity,
                price: item.product.price
            }))
        };

        console.log('📤 Enviando pedido:', orderData);

        // PASO 1: Crear el pedido en el sistema
        const result = await apiCall('/api/orders', {
            method: 'POST',
            body: JSON.stringify(orderData)
        });

        if (result.success) {
            const orderId = result.order?.id || 'NUEVO';
            
            // PASO 2: Ajustar el inventario para cada producto del pedido
            const inventoryAdjustments = [];
            let allAdjustmentsSuccessful = true;
            
            for (const item of currentSalesState.currentOrder.items) {
                console.log(`🔧 Ajustando inventario para producto ${item.product.id}, cantidad: ${item.quantity}`);
                
                const adjustmentResult = await adjustProductInventory(
                    item.product.id,
                    item.quantity,
                    'remove',
                    `Venta - Pedido #${orderId} - Cliente: ${customerNameValue}`
                );
                
                inventoryAdjustments.push({
                    productId: item.product.id,
                    productName: item.product.name,
                    quantity: item.quantity,
                    success: adjustmentResult.success,
                    message: adjustmentResult.message
                });
                
                if (!adjustmentResult.success) {
                    allAdjustmentsSuccessful = false;
                    console.error(`❌ Error ajustando inventario para ${item.product.name}:`, adjustmentResult.message);
                } else {
                    console.log(`✅ Inventario ajustado para ${item.product.name}, nuevo stock: ${adjustmentResult.newStock}`);
                }
            }

            // Verificar resultados de ajustes de inventario
            if (!allAdjustmentsSuccessful) {
                const failedAdjustments = inventoryAdjustments.filter(adj => !adj.success);
                console.error('❌ Algunos ajustes de inventario fallaron:', failedAdjustments);
                
                showNotification(
                    `Pedido #${orderId} creado pero hubo errores en el inventario. ` +
                    `Productos afectados: ${failedAdjustments.map(adj => adj.productName).join(', ')}`, 
                    'warning'
                );
            } else {
                showNotification(`Pedido #${orderId} creado exitosamente y stock actualizado`, 'success');
            }

            // PASO 3: Resetear el formulario y recargar datos
            resetOrderForm();
            
            // Recargar datos para reflejar cambios en stock
            await Promise.all([
                loadOrdersFromBackend(),
                loadProducts() // ¡IMPORTANTE! Recargar productos para actualizar stock en UI
            ]);
            
            renderRecentOrders();
            
        } else {
            throw new Error(result.message || 'Error al crear pedido');
        }

    } catch (error) {
        console.error('❌ Error creando pedido:', error);
        showNotification('Error al crear pedido: ' + error.message, 'error');
    }
}

// Reiniciar formulario de pedido
function resetOrderForm() {
    currentSalesState.currentOrder = {
        items: [],
        total: 0,
        customer: {},
        paymentMethod: ''
    };

    const orderForm = document.getElementById('order-form');
    if (orderForm) orderForm.reset();

    renderOrderSummary();
    showNotification('Formulario reiniciado', 'info');
}

// =============================================
// FUNCIONES ADICIONALES PARA GESTIÓN DE ÓRDENES
// =============================================

// Ver detalles de orden
// Función mejorada para ver detalles de orden
async function viewOrderDetails(orderId) {
    try {
        console.log(`👀 Solicitando detalles de orden: ${orderId}`);
        
        const result = await apiCall(`/api/orders/${orderId}`);
        
        if (result.success) {
            showOrderDetailsModal(result.order);
        } else {
            throw new Error(result.message || 'Error al cargar detalles');
        }
        
    } catch (error) {
        console.error('❌ Error cargando detalles de orden:', error);
        showNotification('Error al cargar detalles de la orden: ' + error.message, 'error');
        
        // Mostrar datos de ejemplo como respaldo
        showSampleOrderDetails(orderId);
    }
}

// Función de respaldo para mostrar detalles de orden de ejemplo
function showSampleOrderDetails(orderId) {
    const modalContent = document.getElementById('order-details-content');
    if (!modalContent) return;

    modalContent.innerHTML = `
        <div class="order-details">
            <div class="detail-section">
                <h4>Información del Cliente</h4>
                <p><strong>Nombre:</strong> Cliente de Ejemplo</p>
                <p><strong>Teléfono:</strong> 123-456-7890</p>
                <p><strong>Dirección:</strong> Dirección de ejemplo</p>
                <p><strong>Mesa:</strong> Mesa 1</p>
            </div>
            
            <div class="detail-section">
                <h4>Detalles del Pedido</h4>
                <div class="order-items-details">
                    <div class="order-detail-item">
                        <div class="item-name">Producto de Ejemplo</div>
                        <div class="item-quantity">2 x $22.75</div>
                        <div class="item-subtotal">$45.50</div>
                    </div>
                </div>
                <div class="order-total-detail">
                    <strong>Total: $45.50</strong>
                </div>
            </div>
            
            <div class="detail-section">
                <h4>Información de Estado</h4>
                <p><strong>Método:</strong> efectivo</p>
                <p><strong>Estado:</strong> <span class="order-status-badge status-pending">Pendiente</span></p>
                <p><strong>Creado por:</strong> Sistema</p>
                <p><strong>Fecha:</strong> ${new Date().toLocaleString()}</p>
            </div>

            <div class="detail-section">
                <h4>Acciones Rápidas</h4>
                <div class="quick-actions">
                    <button class="btn btn-primary" onclick="updateOrderStatusQuick(${secArg(orderId)}, 'preparing')">
                        <i class="fas fa-truck"></i> Marcar como Despachado
                    </button>
                    <button class="btn btn-danger" onclick="cancelOrder(${secArg(orderId)})">
                        <i class="fas fa-times"></i> Cancelar Orden
                    </button>
                </div>
            </div>
            
            <div class="alert alert-warning">
                <i class="fas fa-exclamation-triangle"></i>
                <strong>Modo de demostración:</strong> Mostrando datos de ejemplo
            </div>
        </div>
    `;

    // Abrir modal
    const modal = document.getElementById('order-details-modal');
    if (modal) {
        modal.classList.add('active');
    }
}
// Actualizar estado de orden rápidamente - VERSIÓN ACTUALIZADA CON "VENDIDO"
async function updateOrderStatusQuick(orderId, newStatus) {
    try {
        const result = await apiCall(`/api/orders/${orderId}`, {
            method: 'PUT',
            body: JSON.stringify({ 
                status: newStatus,
                updated_at: new Date().toISOString()
            })
        });

        if (result.success) {
            showNotification(`Orden marcada como: ${getStatusText(newStatus)}`, 'success');
            
            // Recargar datos y recalcular estadísticas
            await loadOrdersFromBackend();
            renderRecentOrders();
        }
    } catch (error) {
        console.error('❌ Error actualizando orden:', error);
        showNotification('Error al actualizar orden', 'error');
    }
}

// Cancelar orden
async function cancelOrder(orderId) {
    if (!confirm('¿Estás seguro de que deseas cancelar esta orden?')) {
        return;
    }

    try {
        const result = await apiCall(`/api/orders/${orderId}`, {
            method: 'PUT',
            body: JSON.stringify({ status: 'cancelled' })
        });

        if (result.success) {
            showNotification('Orden cancelada exitosamente', 'success');
            
            // Recargar datos
            await loadOrdersFromBackend();
            renderRecentOrders();
        }
    } catch (error) {
        console.error('❌ Error cancelando orden:', error);
        showNotification('Error al cancelar orden', 'error');
    }
}

// =============================================
// FUNCIONES PARA MODAL DE DETALLES - ACTUALIZADAS CON "VENDIDO"
// =============================================

// Mostrar modal de detalles de orden - VERSIÓN ACTUALIZADA CON BOTÓN "VENDIDO"
function showOrderDetailsModal(order) {
    const modalContent = document.getElementById('order-details-content');
    if (!modalContent) return;

    const itemsHtml = order.items.map(item => `
        <div class="order-detail-item">
            <div class="item-name">${secHtml(item.product_name)}</div>
            <div class="item-quantity">${secHtml(item.quantity)} x $${item.price.toFixed(2)}</div>
            <div class="item-subtotal">$${(item.quantity * item.price).toFixed(2)}</div>
        </div>
    `).join('');

    modalContent.innerHTML = `
        <div class="order-details">
            <div class="detail-section">
                <h4>Información del Cliente</h4>
                <p><strong>Nombre:</strong> ${secHtml(order.customer_name)}</p>
                <p><strong>Teléfono:</strong> ${secHtml(order.customer_phone)}</p>
                <p><strong>Dirección:</strong> ${secHtml(order.delivery_address)}</p>
                ${order.table_number ? `<p><strong>Mesa:</strong> ${secHtml(order.table_number)}</p>` : ''}
            </div>
            
            <div class="detail-section">
                <h4>Detalles del Pedido</h4>
                <div class="order-items-details">
                    ${itemsHtml}
                </div>
                <div class="order-total-detail">
                    <strong>Total: $${order.total.toFixed(2)}</strong>
                </div>
            </div>
            
            <div class="detail-section">
                <h4>Información de Estado</h4>
                <p><strong>Método:</strong> ${secHtml(order.payment_method)}</p>
                <p><strong>Estado:</strong> <span class="order-status-badge status-${secHtml(order.status)}">${secHtml(getStatusText(order.status))}</span></p>
                <p><strong>Creado por:</strong> ${secHtml(order.created_by_name) || 'Sistema'}</p>
                <p><strong>Fecha:</strong> ${new Date(order.created_at).toLocaleString()}</p>
            </div>

            <div class="detail-section">
                <h4>Acciones Rápidas</h4>
                <div class="quick-actions">
                    ${order.status === 'pending' ? `
                    <button class="btn btn-primary" onclick="updateOrderStatusQuick(${secArg(order.id)}, 'preparing')">
                        <i class="fas fa-truck"></i> Marcar como Despachado
                    </button>
                    ` : ''}
                    
                    ${order.status === 'preparing' ? `
                    <button class="btn btn-success" onclick="updateOrderStatusQuick(${secArg(order.id)}, 'ready')">
                        <i class="fas fa-wrench"></i> Marcar como Instalado
                    </button>
                    ` : ''}
                    
                    ${order.status === 'ready' ? `
                    <button class="btn btn-success" onclick="updateOrderStatusQuick(${secArg(order.id)}, 'sold')">
                        <i class="fas fa-dollar-sign"></i> Marcar como Vendido
                    </button>
                    ` : ''}
                    
                    ${order.status !== 'sold' && order.status !== 'delivered' && order.status !== 'cancelled' ? `
                    <button class="btn btn-danger" onclick="cancelOrder(${secArg(order.id)})">
                        <i class="fas fa-times"></i> Cancelar Orden
                    </button>
                    ` : ''}
                </div>
            </div>
        </div>
    `;

    // Abrir modal
    const modal = document.getElementById('order-details-modal');
    if (modal) {
        modal.classList.add('active');
    }
}

// =============================================
// FUNCIONES DE UTILIDAD
// =============================================

// Mostrar notificación
function showNotification(message, type = 'info') {
    console.log(`📢 [${type.toUpperCase()}] ${message}`);
    
    // Buscar contenedor de notificaciones existente o crear uno
    let notificationContainer = document.querySelector('.notification-container');
    if (!notificationContainer) {
        notificationContainer = document.createElement('div');
        notificationContainer.className = 'notification-container';
        document.body.appendChild(notificationContainer);
    }
    
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${secHtml(getNotificationIcon(type))}"></i>
            <span>${secHtml(message)}</span>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;

    notificationContainer.appendChild(notification);

    // Auto-remover después de 5 segundos
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

// Obtener icono de notificación
function getNotificationIcon(type) {
    const icons = {
        'success': 'check-circle',
        'error': 'exclamation-circle',
        'warning': 'exclamation-triangle',
        'info': 'info-circle'
    };
    return icons[type] || 'info-circle';
}

// Obtener tiempo transcurrido
function getTimeElapsed(date) {
    if (!date) return 'N/A';
    
    const now = new Date();
    const orderDate = new Date(date);
    const diffMs = now - orderDate;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    
    if (diffMins < 1) return 'Ahora';
    if (diffMins < 60) return `${diffMins} min`;
    if (diffHours < 24) return `${diffHours} h`;
    return `${Math.floor(diffHours / 24)} d`;
}

// Obtener imagen del producto
function getProductImage(product) {
    if (product.image_url) return product.image_url;
    
    const categoryImages = {
        'Hamburguesas': 'https://via.placeholder.com/200x120/FF6B6B/FFFFFF?text=Hamburguesa',
        'Pizzas': 'https://via.placeholder.com/200x120/4ECDC4/FFFFFF?text=Pizza',
        'Bebidas': 'https://via.placeholder.com/200x120/45B7D1/FFFFFF?text=Bebida',
        'Postres': 'https://via.placeholder.com/200x120/96CEB4/FFFFFF?text=Postre'
    };
    
    return categoryImages[product.category] || getPlaceholderImage();
}

// Obtener imagen placeholder
function getPlaceholderImage() {
    return 'https://via.placeholder.com/200x120/CCCCCC/FFFFFF?text=Producto';
}

// Obtener clase del badge de stock
function getStockBadgeClass(stock) {
    if (stock === 0) return 'out-of-stock';
    if (stock <= 5) return 'low-stock';
    return 'in-stock';
}

// Obtener texto del badge de stock
function getStockBadgeText(stock) {
    if (stock === 0) return 'Sin Stock';
    if (stock <= 5) return 'Stock Bajo';
    return 'En Stock';
}

// Manejar búsqueda de productos
function handleProductSearch(e) {
    const searchTerm = e.target.value.toLowerCase().trim();
    
    if (!searchTerm) {
        renderProducts(currentSalesState.selectedCategory);
        return;
    }

    const filteredProducts = currentSalesState.products.filter(product => 
        product.name.toLowerCase().includes(searchTerm) ||
        (product.description && product.description.toLowerCase().includes(searchTerm)) ||
        (product.category && product.category.toLowerCase().includes(searchTerm))
    );

    renderFilteredProducts(filteredProducts);
}

// Renderizar productos filtrados
function renderFilteredProducts(products) {
    const productsGrid = document.getElementById('products-grid');
    if (!productsGrid) return;

    productsGrid.innerHTML = '';

    if (products.length === 0) {
        productsGrid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-search"></i>
                <p>No se encontraron productos</p>
            </div>
        `;
        return;
    }

    products.forEach(product => {
        const isAvailable = product.stock > 0;
        const productCard = document.createElement('div');
        productCard.className = 'product-card';
        productCard.innerHTML = `
            <div class="product-image">
                <img src="${secHtml(getProductImage(product))}" alt="${secHtml(product.name)}" onerror="this.src='${secJs(getPlaceholderImage())}'">
                <div class="product-badge ${secHtml(getStockBadgeClass(product.stock))}">
                    ${secHtml(getStockBadgeText(product.stock))}
                </div>
            </div>
            <div class="product-info">
                <h3 class="product-name">${secHtml(product.name)}</h3>
                <p class="product-description">${secHtml(product.description) || 'Sin descripción'}</p>
                <div class="product-details">
                    <span class="product-price">$${typeof product.price === 'number' ? product.price.toFixed(2) : '0.00'}</span>
                    <span class="product-category">${secHtml(product.category) || 'General'}</span>
                </div>
                <div class="product-stock">
                    <span>Stock: ${secHtml(product.stock) || 0}</span>
                    <button class="btn btn-primary btn-sm" onclick="addProductToOrder(${secArg(product.id)})" ${!isAvailable ? 'disabled' : ''}>
                        <i class="fas fa-plus"></i> ${isAvailable ? 'Agregar' : 'Sin Stock'}
                    </button>
                </div>
            </div>
        `;
        productsGrid.appendChild(productCard);
    });
}

// Función de loading state
function showLoadingState() {
    const content = document.querySelector('.dashboard-content');
    if (content && !content.querySelector('.loading-state')) {
        const loading = document.createElement('div');
        loading.className = 'loading-state';
        loading.innerHTML = `
            <i class="fas fa-spinner fa-spin"></i>
            <p>Cargando módulo de ventas...</p>
        `;
        content.appendChild(loading);
    }
}

function hideLoadingState() {
    const loading = document.querySelector('.loading-state');
    if (loading) loading.remove();
}

// =============================================
// FUNCIONES GLOBALES
// =============================================

// Hacer funciones disponibles globalmente
window.addProductToOrder = addProductToOrder;
window.updateOrderItemQuantity = updateOrderItemQuantity;
window.removeOrderItem = removeOrderItem;
window.selectCategory = selectCategory;
window.handleOrderSubmit = handleOrderSubmit;
window.resetOrderForm = resetOrderForm;
window.handleProductSearch = handleProductSearch;
window.viewOrderDetails = viewOrderDetails;
window.updateOrderStatusQuick = updateOrderStatusQuick;
window.cancelOrder = cancelOrder;
window.showTab = showTab;
window.loadOrderHistory = loadOrderHistory;
window.filterOrders = filterOrders;
window.exportOrderHistory = exportOrderHistory;
window.reprintOrder = reprintOrder;
window.generateReport = generateReport;
window.printReport = printReport;
window.exportProductsReport = exportProductsReport;
window.exportCustomersReport = exportCustomersReport;
window.exportDailyReport = exportDailyReport;
window.exportWeeklyReport = exportWeeklyReport;
window.exportMonthlyReport = exportMonthlyReport;
window.exportSalesReportToExcel = exportSalesReportToExcel;
window.exportSalesReportToPDF = exportSalesReportToPDF;

// Agregar función global para forzar actualización
window.refreshSalesStats = function() {
    refreshStats();
    showNotification('Estadísticas actualizadas', 'info');
};

// Función para reinicialización
window.reinitializeSalesModule = function() {
    console.log('🔄 Reinicializando módulo de ventas...');
    isModuleInitialized = false;
    initializationAttempts = 0;
    initializeSalesModule();
};

// Función para cerrar modales
window.closeModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
};

// Inicialización mejorada
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(initializeAdminCheck, 100);
    console.log('📄 DOM cargado, verificando módulo de ventas...');
    
    setTimeout(() => {
        if (window.location.pathname.includes('ventas') || 
            document.querySelector('[data-module="sales"]')) {
            initializeSalesModule();
            
            // Forzar recálculo inicial después de un breve delay
            setTimeout(() => {
                refreshStats();
            }, 1000);
        }
    }, 500);
});

// Inicialización cuando se detecta cambio de módulo
if (typeof window.onModuleChange === 'function') {
    const originalOnModuleChange = window.onModuleChange;
    window.onModuleChange = function(moduleName) {
        originalOnModuleChange(moduleName);
        if (moduleName === 'sales' || moduleName === 'ventas') {
            window.reinitializeSalesModule();
        }
    };
}

// Cerrar modal al hacer click fuera
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal-overlay')) {
        e.target.classList.remove('active');
    }
});


console.log('✅ sales.js cargado completamente con todas las funciones y gestión de inventario');
