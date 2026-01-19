// static/js/sales.js - VERSIÓN COMPLETA Y CORREGIDA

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
        soldOrders: 0,
        deliveredOrders: 0,
        cancelledOrders: 0
    }
};

// Control de inicialización
let isModuleInitialized = false;
let initializationAttempts = 0;
const MAX_INITIALIZATION_ATTEMPTS = 5;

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

// =============================================
// FUNCIÓN API CALL MEJORADA - VERSIÓN CORREGIDA
// =============================================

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

        // Verificar si es un endpoint opcional
        const isOptionalEndpoint = url.includes('/api/debug/') || url.includes('/api/sales/stats');
        
        if (!response.ok) {
            // Para endpoints opcionales, retornar objeto en lugar de lanzar error
            if (response.status === 404 && isOptionalEndpoint) {
                console.log(`ℹ️ Endpoint opcional no encontrado: ${url}`);
                return { success: false, message: 'Endpoint no disponible' };
            }
            
            // Para otros errores, lanzar excepción
            const errorText = await response.text();
            throw new Error(`Error HTTP ${response.status}: ${errorText}`);
        }

        const result = await response.json();
        
        // Solo validar success para endpoints no opcionales
        if (!result.success && !isOptionalEndpoint) {
            throw new Error(result.message || 'Error en la respuesta del servidor');
        }

        return result;
        
    } catch (error) {
        console.error(`❌ Error en API call ${url}:`, error);
        
        // Verificar si es endpoint opcional
        const isOptionalEndpoint = url.includes('/api/debug/') || url.includes('/api/sales/stats');
        
        if (isOptionalEndpoint) {
            console.log(`ℹ️ Endpoint opcional no disponible: ${url}`);
            return { success: false, message: 'Endpoint no disponible' };
        }
        
        // Mostrar notificación solo para errores críticos
        if (error.message.includes('500')) {
            showNotification('Error del servidor. Verifica que el backend esté funcionando.', 'error');
        } else if (error.message.includes('404')) {
            showNotification('Recurso no encontrado en el servidor', 'error');
        } else if (error.message.includes('NetworkError') || error.message.includes('Failed to fetch')) {
            showNotification('Error de conexión. Verifica que el servidor esté activo.', 'error');
        } else {
            showNotification('Error de comunicación: ' + error.message, 'error');
        }
        
        // Para endpoints no opcionales, relanzar el error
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
        return result;
    } catch (error) {
        console.log('ℹ️ Tablas ya existen o no se pudieron crear. Continuando...');
        return { success: false, message: error.message };
    }
}

// =============================================
// CARGA DE DATOS - VERSIÓN MEJORADA
// =============================================

async function loadInitialData() {
    try {
        console.log('📥 Cargando datos iniciales...');
        showLoadingState();
        
        // Pre-cargar datos del usuario
        console.log('👤 Cargando datos del usuario...');
        await getAuthenticatedClientId(); // Esto cargará y cacheará los datos
        
        // Inicializar tablas si es necesario (manejar como opcional)
        const tablesResult = await initializeSalesTables();
        if (tablesResult && tablesResult.success) {
            console.log('✅ Tablas inicializadas');
        }
        
        // Cargar datos críticos con manejo individual
        const results = await Promise.allSettled([
            loadCategories().catch(error => {
                console.error('Error cargando categorías:', error);
                return []; // Valor por defecto
            }),
            loadProducts().catch(error => {
                console.error('Error cargando productos:', error);
                return []; // Valor por defecto
            }),
            loadOrdersFromBackend().catch(error => {
                console.error('Error cargando órdenes:', error);
                return []; // Valor por defecto
            })
        ]);
        
        console.log('📊 Resultados de carga:', {
            categorías: results[0].status,
            productos: results[1].status,
            órdenes: results[2].status
        });
        
        // Cargar estadísticas (opcional) - ¡AHORA CON AWAIT!
        await loadSalesStats();
        
        hideLoadingState();
        renderSalesInterface();
        console.log('✅ Datos iniciales cargados correctamente');
        
    } catch (error) {
        console.error('❌ Error crítico en loadInitialData:', error);
        showNotification('Error crítico al cargar datos iniciales', 'error');
        hideLoadingState();
        
        // Intentar renderizar con datos por defecto
        renderSalesInterface();
    }
}

// Cargar categorías desde backend - VERSIÓN MEJORADA
async function loadCategories() {
    try {
        console.log('📂 Cargando categorías desde API...');
        const result = await apiCall('/api/products/categories');
        
        // Validar estructura de respuesta
        if (result && Array.isArray(result.categories)) {
            // Excluir categoría de materia prima si existe
            currentSalesState.categories = result.categories.filter(cat => 
                cat.name !== 'Materia Prima' && cat.name !== 'Materias Primas'
            );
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

// Cargar productos desde backend - VERSIÓN MEJORADA
async function loadProducts() {
    try {
        console.log('📦 Cargando productos desde API...');
        const result = await apiCall('/api/products');
        
        // Validar estructura de respuesta
        if (result && Array.isArray(result.products)) {
            // Excluir productos de materia prima
            currentSalesState.products = result.products.filter(product => 
                product.category !== 'Materia Prima' && product.category !== 'Materias Primas'
            );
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

// Cargar órdenes desde el backend - VERSIÓN MEJORADA CON DIAGNÓSTICO
async function loadOrdersFromBackend() {
    try {
        console.log('📋 Cargando órdenes desde API...');
        const result = await apiCall('/api/orders');
        
        console.log('📦 Respuesta completa de /api/orders:', result);
        
        if (result && Array.isArray(result.orders)) {
            currentSalesState.orders = result.orders;
            console.log(`✅ ${currentSalesState.orders.length} órdenes cargadas desde API`);
            
            // Depurar inmediatamente después de cargar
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

// Función de diagnóstico para órdenes
function debugCurrentOrders() {
    console.log('🔍 DEPURACIÓN DE ÓRDENES ACTUALES:');
    console.log('Total de órdenes en estado:', currentSalesState.orders.length);
    
    if (currentSalesState.orders.length === 0) {
        console.log('❌ No hay órdenes en el estado');
        return;
    }
    
    currentSalesState.orders.forEach((order, index) => {
        console.log(`Órden ${index + 1}:`);
        console.log(`  ID: ${order.id}`);
        console.log(`  Cliente: ${order.customer_name}`);
        console.log(`  Estado: ${order.status}`);
        console.log(`  Total: $${order.total}`);
        console.log(`  Items: ${order.items ? order.items.length : 0}`);
        console.log(`  Fecha: ${order.created_at}`);
        console.log(`  Client ID: ${order.client_id}`);
        console.log(`  ¿Es activa? ${order.status && (order.status === 'pending' || order.status === 'preparing' || order.status === 'ready') ? 'SÍ' : 'NO'}`);
        console.log('---');
    });
    
    // Verificar cuáles serían activas
    const activeOrders = currentSalesState.orders.filter(order => 
        order.status && 
        (order.status === 'pending' || order.status === 'preparing' || order.status === 'ready')
    );
    
    console.log(`📊 Total de órdenes activas según filtro: ${activeOrders.length}`);
}

// =============================================
// FUNCIONES DE ESTADÍSTICAS - VERSIÓN ASÍNCRONA Y FILTRADA
// =============================================

// Cargar estadísticas de ventas - VERSIÓN ASÍNCRONA
async function loadSalesStats() {
    try {
        console.log('📊 Cargando estadísticas de ventas...');
        
        // Siempre calcular localmente para asegurar filtrado por client_id
        await calculateLocalStats();
        
        // Actualizar display
        updateStatsDisplay();
        
    } catch (error) {
        console.log('⚠️ Error calculando estadísticas locales, usando valores por defecto');
        // Resetear estadísticas
        currentSalesState.stats = {
            totalSales: 0,
            activeOrders: 0,
            todayRevenue: 0,
            totalOrders: 0,
            totalRevenue: 0,
            avgOrderValue: 0,
            pendingOrders: 0,
            preparingOrders: 0,
            soldOrders: 0,
            deliveredOrders: 0,
            cancelledOrders: 0
        };
        updateStatsDisplay();
    }
}

// Calcular estadísticas locales - VERSIÓN ASÍNCRONA
async function calculateLocalStats() {
    try {
        const currentClientId = await getAuthenticatedClientId();
        
        if (!currentClientId) {
            console.error('❌ No se pudo obtener client_id');
            // Resetear estadísticas a cero
            currentSalesState.stats = {
                totalSales: 0,
                activeOrders: 0,
                todayRevenue: 0,
                totalOrders: 0,
                totalRevenue: 0,
                avgOrderValue: 0,
                pendingOrders: 0,
                preparingOrders: 0,
                soldOrders: 0,
                deliveredOrders: 0,
                cancelledOrders: 0
            };
            return;
        }
        
        console.log('🔍 Filtrando órdenes por client_id:', currentClientId);
        
        // Filtrar órdenes por client_id del usuario actual Y excluir canceladas
        const clientOrders = currentSalesState.orders.filter(order => {
            // Verificar si la orden tiene client_id y coincide con el usuario actual
            // Y NO es una orden cancelada
            return order.client_id === currentClientId && order.status !== 'cancelled';
        });
        
        console.log(`📊 Órdenes del cliente ${currentClientId} (excluyendo canceladas):`, clientOrders.length);
        
        const orders = clientOrders;
        const today = new Date().toDateString();
        
        console.log('📈 CALCULANDO ESTADÍSTICAS - ÓRDENES VÁLIDAS:', orders.length);
        
        // Filtrar órdenes de hoy (y no canceladas)
        const todayOrders = orders.filter(order => {
            try {
                if (!order.created_at) return false;
                const orderDate = new Date(order.created_at).toDateString();
                const isToday = orderDate === today;
                return isToday;
            } catch (error) {
                console.warn('Error procesando fecha de orden:', order);
                return false;
            }
        });
        
        console.log('📅 Órdenes hoy (no canceladas):', todayOrders.length);
        
        // Calcular todas las métricas (ya excluyendo canceladas)
        const stats = {
            // Estadísticas de hoy (sidebar)
            totalSales: todayOrders.length,
            activeOrders: orders.filter(o => 
                o.status && 
                (o.status === 'pending' || o.status === 'preparing' || o.status === 'ready')
            ).length,
            todayRevenue: todayOrders.reduce((sum, order) => {
                return sum + (parseFloat(order.total) || 0);
            }, 0),
            
            // Estadísticas totales (tarjetas principales) - SIN canceladas
            totalOrders: orders.length,
            totalRevenue: orders.reduce((sum, order) => {
                return sum + (parseFloat(order.total) || 0);
            }, 0),
            avgOrderValue: orders.length > 0 ? 
                orders.reduce((sum, order) => sum + (parseFloat(order.total) || 0), 0) / orders.length : 0,
            
            // Desglose por estado
            pendingOrders: orders.filter(o => o.status === 'pending').length,
            preparingOrders: orders.filter(o => o.status === 'preparing').length,
            soldOrders: orders.filter(o => o.status === 'sold').length,
            deliveredOrders: orders.filter(o => o.status === 'delivered').length,
            cancelledOrders: currentSalesState.orders.filter(o => 
                o.client_id === currentClientId && o.status === 'cancelled'
            ).length
        };
        
        console.log('📊 ESTADÍSTICAS CALCULADAS (sin canceladas):', {
            totalOrders: stats.totalOrders,
            totalRevenue: stats.totalRevenue,
            pendingOrders: stats.pendingOrders,
            preparingOrders: stats.preparingOrders,
            soldOrders: stats.soldOrders,
            activeOrders: stats.activeOrders,
            cancelledOrdersExcluded: stats.cancelledOrders
        });
        
        currentSalesState.stats = stats;
        
    } catch (error) {
        console.error('❌ Error en calculateLocalStats:', error);
        // Resetear estadísticas a cero en caso de error
        currentSalesState.stats = {
            totalSales: 0,
            activeOrders: 0,
            todayRevenue: 0,
            totalOrders: 0,
            totalRevenue: 0,
            avgOrderValue: 0,
            pendingOrders: 0,
            preparingOrders: 0,
            soldOrders: 0,
            deliveredOrders: 0,
            cancelledOrders: 0
        };
    }
}

// Función para actualizar rápidamente las estadísticas de hoy - VERSIÓN ASÍNCRONA
async function updateTodayStats() {
    try {
        console.log('🔄 Actualizando estadísticas de hoy...');
        
        const currentClientId = await getAuthenticatedClientId();
        const today = new Date().toDateString();
        
        if (!currentClientId) {
            console.error('❌ No se pudo obtener client_id en updateTodayStats');
            return;
        }
        
        // Filtrar órdenes de hoy, del cliente actual, y NO canceladas
        const todayOrders = currentSalesState.orders.filter(order => {
            try {
                if (!order.created_at || order.client_id !== currentClientId) return false;
                if (order.status === 'cancelled') return false;
                
                const orderDate = new Date(order.created_at).toDateString();
                return orderDate === today;
            } catch (error) {
                return false;
            }
        });
        
        // Calcular estadísticas de hoy (sin canceladas)
        const todayStats = {
            totalSales: todayOrders.length,
            todayRevenue: todayOrders.reduce((sum, order) => {
                return sum + (parseFloat(order.total) || 0);
            }, 0)
        };
        
        // Actualizar estado
        currentSalesState.stats.totalSales = todayStats.totalSales;
        currentSalesState.stats.todayRevenue = todayStats.todayRevenue;
        
        // Actualizar solo elementos de hoy en el sidebar
        const todayElements = {
            'total-ventas': todayStats.totalSales || 0,
            'pedidos-activos': currentSalesState.stats.activeOrders || 0,
            'ingresos-hoy': todayStats.todayRevenue ? `$${todayStats.todayRevenue.toFixed(2)}` : '$0.00'
        };
        
        Object.entries(todayElements).forEach(([id, value]) => {
            const element = document.getElementById(id);
            if (element) {
                element.textContent = value;
            } else {
                console.warn(`⚠️ Elemento no encontrado en updateTodayStats: ${id}`);
            }
        });
        
        console.log('✅ Estadísticas de hoy actualizadas (sin canceladas):', todayStats);
    } catch (error) {
        console.error('❌ Error en updateTodayStats:', error);
    }
}

// Actualizar display de estadísticas
function updateStatsDisplay() {
    const stats = currentSalesState.stats;
    
    console.log('📊 Actualizando display de estadísticas:', stats);
    
    // Actualizar elementos del sidebar izquierdo (Estadísticas de Hoy)
    const sidebarElements = {
        'total-ventas': stats.totalSales || 0,
        'pedidos-activos': stats.activeOrders || 0,
        'ingresos-hoy': stats.todayRevenue ? `$${stats.todayRevenue.toFixed(2)}` : '$0.00'
    };
    
    // Actualizar tarjetas del módulo principal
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
    
    // Combinar todos los elementos
    const allElements = { ...sidebarElements, ...moduleElements };
    
    Object.entries(allElements).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
            console.log(`✅ Actualizado ${id}: ${value}`);
        } else {
            console.warn(`⚠️ Elemento no encontrado: ${id}`);
        }
    });
}

// =============================================
// FUNCIÓN HANDLE ORDER SUBMIT CORREGIDA
// =============================================

async function handleOrderSubmit(e) {
    e.preventDefault();
    
    try {
        // Validaciones iniciales
        if (currentSalesState.currentOrder.items.length === 0) {
            showNotification('Agrega al menos un producto al pedido', 'error');
            return;
        }

        // Obtener y validar elementos del formulario
        const getRequiredElement = (id) => {
            const element = document.getElementById(id);
            if (!element) throw new Error(`Elemento del formulario no encontrado: ${id}`);
            return element;
        };

        const customerName = getRequiredElement('customer-name');
        const customerPhone = getRequiredElement('customer-phone');
        const deliveryAddress = getRequiredElement('delivery-address');
        const paymentMethod = getRequiredElement('payment-method');
        const tableNumber = document.getElementById('table-number'); // Opcional

        // Validar valores
        if (!customerName.value.trim() || !customerPhone.value.trim() || 
            !deliveryAddress.value.trim() || !paymentMethod.value.trim()) {
            showNotification('Completa todos los campos requeridos', 'error');
            return;
        }

        // OBTENER EL USER_ID Y CLIENT_ID DEL USUARIO AUTENTICADO
        const userId = getAuthenticatedUserId();
        const clientId = await getAuthenticatedClientId(); // Ahora es async
        
        console.log('👤 IDs obtenidos:', { userId, clientId });
        
        if (!userId) {
            showNotification('Error: No se pudo identificar al usuario. Vuelve a iniciar sesión.', 'error');
            return;
        }

        // Preparar datos para enviar - INCLUIR USER_ID Y CLIENT_ID (con guión bajo)
        const orderData = {
            customer_name: customerName.value.trim(),
            customer_phone: customerPhone.value.trim(),
            delivery_address: deliveryAddress.value.trim(),
            table_number: tableNumber ? tableNumber.value : null,
            payment_method: paymentMethod.value,
            total: currentSalesState.currentOrder.total,
            user_id: userId,
            client_id: clientId, // CORREGIDO: client_id (con guión bajo)
            items: currentSalesState.currentOrder.items.map(item => ({
                product_id: item.product.id,
                quantity: item.quantity,
                price: item.product.price,
                product_name: item.product.name
            }))
        };

        console.log('📤 Enviando pedido al servidor:', orderData);

        // Enviar pedido al backend
        const result = await apiCall('/api/orders', {
            method: 'POST',
            body: JSON.stringify(orderData)
        });

        if (result.success) {
            showNotification('✅ Pedido creado exitosamente', 'success');
            resetOrderForm();
            
            // Recargar datos actualizados
            await Promise.allSettled([
                loadOrdersFromBackend(),
                loadSalesStats()
            ]);
            
            // Actualizar estadísticas de hoy específicamente
            await updateTodayStats();
            
            renderRecentOrders();
            updateOrderCounters();
            
            // Actualizar estadísticas generales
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

// FUNCIÓN PARA OBTENER EL USER_ID DEL USUARIO AUTENTICADO
function getAuthenticatedUserId() {
    try {
        // Buscar el userId en diferentes ubicaciones posibles
        let userId = null;
        
        console.log('🔍 Buscando user_id del usuario autenticado...');
        
        // 1. Buscar en el localStorage (donde se guarda al hacer login)
        const storedUser = localStorage.getItem('currentUser');
        if (storedUser) {
            try {
                const userData = JSON.parse(storedUser);
                if (userData && userData.id) {
                    userId = parseInt(userData.id);
                    console.log('✅ User ID encontrado en localStorage:', userId, 'Datos:', userData);
                }
            } catch (e) {
                console.error('❌ Error parseando user de localStorage:', e);
            }
        }
        
        // 2. Buscar en sessionStorage
        if (!userId) {
            const sessionUser = sessionStorage.getItem('currentUser');
            if (sessionUser) {
                try {
                    const userData = JSON.parse(sessionUser);
                    if (userData && userData.id) {
                        userId = parseInt(userData.id);
                        console.log('✅ User ID encontrado en sessionStorage:', userId);
                    }
                } catch (e) {
                    console.error('❌ Error parseando user de sessionStorage:', e);
                }
            }
        }
        
        // 3. Buscar en atributos data del body o contenedor principal
        if (!userId) {
            const body = document.body;
            if (body && body.dataset && body.dataset.userId) {
                userId = parseInt(body.dataset.userId);
                console.log('✅ User ID encontrado en body data:', userId);
            }
        }
        
        // 4. Buscar en meta tags
        if (!userId) {
            const metaUserId = document.querySelector('meta[name="user-id"]');
            if (metaUserId && metaUserId.content) {
                userId = parseInt(metaUserId.content);
                console.log('✅ User ID encontrado en meta tag:', userId);
            }
        }
        
        // 5. Buscar en variable global inyectada por el backend
        if (!userId && window.currentUser && window.currentUser.id) {
            userId = parseInt(window.currentUser.id);
            console.log('✅ User ID encontrado en window.currentUser:', userId);
        }
        
        if (userId) {
            console.log('✅ User ID final obtenido:', userId);
            return userId;
        } else {
            console.error('❌ No se pudo encontrar el user_id en ninguna ubicación');
            return null;
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo user_id:', error);
        return null;
    }
}

// FUNCIÓN PARA OBTENER EL CLIENT_ID DEL USUARIO AUTENTICADO - USANDO LA API
async function getAuthenticatedClientId() {
    try {
        console.log('🔍 Buscando client_id del usuario autenticado...');
        
        let clientId = null;
        
        // 1. Primero intentar obtener de localStorage/sessionStorage (caché)
        const storedUser = localStorage.getItem('currentUser') || sessionStorage.getItem('currentUser');
        if (storedUser) {
            try {
                const userData = JSON.parse(storedUser);
                if (userData && userData.client_id) {
                    clientId = parseInt(userData.client_id);
                    console.log('✅ Client ID encontrado en storage (caché):', clientId);
                    return clientId;
                }
            } catch (e) {
                console.error('❌ Error parseando user para client_id:', e);
            }
        }
        
        // 2. Si no está en caché, llamar a la API
        console.log('📡 Llamando a API para obtener datos del usuario...');
        try {
            const response = await fetch('/api/dashboard/current-user');
            if (response.ok) {
                const result = await response.json();
                
                if (result.success && result.user && result.user.client_id) {
                    clientId = parseInt(result.user.client_id);
                    console.log('✅ Client ID obtenido desde API:', clientId);
                    
                    // Guardar en caché para futuras solicitudes
                    const userDataToCache = {
                        id: result.user.id,
                        username: result.user.username,
                        client_id: clientId,
                        full_name: result.user.full_name,
                        role: result.user.role
                    };
                    
                    localStorage.setItem('currentUser', JSON.stringify(userDataToCache));
                    console.log('💾 Datos del usuario guardados en caché');
                    
                    return clientId;
                } else {
                    console.error('❌ API no devolvió client_id válido:', result);
                }
            } else {
                console.error('❌ Error en respuesta de API:', response.status, response.statusText);
            }
        } catch (apiError) {
            console.error('❌ Error llamando a API /api/dashboard/current-user:', apiError);
        }
        
        // 3. Fallback: buscar en meta tags
        if (!clientId) {
            const metaClientId = document.querySelector('meta[name="client-id"]');
            if (metaClientId && metaClientId.content) {
                clientId = parseInt(metaClientId.content);
                console.log('✅ Client ID encontrado en meta tag (fallback):', clientId);
                return clientId;
            }
        }
        
        // 4. Fallback hardcodeado para desarrollo
        const userId = getAuthenticatedUserId();
        if (!clientId && userId === 15) {
            console.log('⚠️ Usando client_id hardcodeado para usuario 15 (solo desarrollo)');
            clientId = 4;
            return clientId;
        }
        
        if (clientId) {
            console.log('✅ Client ID final obtenido:', clientId);
            return clientId;
        } else {
            console.error('❌ No se pudo obtener el client_id de ninguna fuente');
            return null;
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo client_id:', error);
        return null;
    }
}

// Función para probar la API de usuario
async function testUserAPI() {
    try {
        console.log('🧪 Probando API /api/dashboard/current-user...');
        
        const response = await fetch('/api/dashboard/current-user');
        console.log('📊 Status:', response.status, response.statusText);
        
        if (response.ok) {
            const result = await response.json();
            console.log('✅ Respuesta de API:', result);
            
            if (result.success && result.user) {
                console.log('👤 Datos del usuario:');
                console.log('  ID:', result.user.id);
                console.log('  Client ID:', result.user.client_id);
                console.log('  Username:', result.user.username);
                console.log('  Full Name:', result.user.full_name);
                console.log('  Department:', result.user.department);
                
                // Guardar en localStorage para futuras consultas
                localStorage.setItem('currentUser', JSON.stringify(result.user));
                console.log('💾 Datos guardados en localStorage');
                
                return result.user;
            }
        } else {
            console.error('❌ Error en la API:', response.statusText);
            const errorText = await response.text();
            console.error('❌ Detalles del error:', errorText);
        }
    } catch (error) {
        console.error('❌ Error probando API:', error);
    }
    
    return null;
}

// =============================================
// FUNCIONES DE RENDERIZADO
// =============================================

// Renderizar interfaz de ventas
function renderSalesInterface() {
    console.log('🎨 Renderizando interfaz de ventas...');
    
    try {
        renderCategories();
        renderProducts();
        renderOrderSummary();
        renderRecentOrders();
        updateOrderCounters();
        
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
                <h3 class="category-name">${category.name}</h3>
                <span class="product-count">${productCount}</span>
            </div>
            <p class="category-description">${category.description || 'Sin descripción'}</p>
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
                <img src="${getProductImage(product)}" alt="${product.name}" onerror="this.src='${getPlaceholderImage()}'">
                <div class="product-badge ${getStockBadgeClass(product.stock)}">
                    ${getStockBadgeText(product.stock)}
                </div>
            </div>
            <div class="product-info">
                <h3 class="product-name">${product.name}</h3>
                <p class="product-description">${product.description || 'Sin descripción'}</p>
                <div class="product-details">
                    <span class="product-price">$${typeof product.price === 'number' ? product.price.toFixed(2) : '0.00'}</span>
                    <span class="product-category">${product.category || 'General'}</span>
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
                <div class="order-item-name">${item.product.name}</div>
                <div class="order-item-details">
                    <span>Precio: $${item.product.price.toFixed(2)}</span>
                    <span>Subtotal: $${(item.product.price * item.quantity).toFixed(2)}</span>
                </div>
            </div>
            <div class="order-item-controls">
                <div class="quantity-control">
                    <button class="quantity-btn" onclick="updateOrderItemQuantity(${item.product.id}, ${item.quantity - 1})">-</button>
                    <input type="number" class="quantity-input" value="${item.quantity}" min="1" 
                           onchange="updateOrderItemQuantity(${item.product.id}, parseInt(this.value))">
                    <button class="quantity-btn" onclick="updateOrderItemQuantity(${item.product.id}, ${item.quantity + 1})">+</button>
                </div>
                <button class="remove-item" onclick="removeOrderItem(${item.product.id})">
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

// Renderizar órdenes recientes - VERSIÓN MEJORADA CON FILTRADO POR CLIENT_ID
async function renderRecentOrders() {
    try {
        console.log('🎯 Iniciando renderRecentOrders...');
        
        const ordersTable = document.getElementById('orders-table');
        if (!ordersTable) {
            console.error('❌ ERROR: Elemento #orders-table no encontrado en el DOM');
            return;
        }
        
        ordersTable.innerHTML = '';
        
        // Obtener client_id para filtrar
        const currentClientId = await getAuthenticatedClientId();
        
        console.log('🔍 Debug: Todas las órdenes en estado:', currentSalesState.orders.map(o => ({id: o.id, status: o.status, client_id: o.client_id})));
        
        // Filtrar órdenes activas del cliente actual
        const activeOrders = currentSalesState.orders.filter(order => 
            order.client_id === currentClientId &&
            order.status && 
            (order.status === 'pending' || order.status === 'preparing' || order.status === 'ready') &&
            order.status !== 'cancelled'
        );
        
        console.log('🔍 Debug: Órdenes activas después del filtro:', activeOrders.length);
        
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
                        <button class="btn btn-sm btn-outline" onclick="viewOrderDetails(${order.id})" title="Ver detalles">
                            <i class="fas fa-eye"></i>
                        </button>
                        ${order.status === 'pending' ? `
                        <button class="btn btn-sm btn-outline" onclick="updateOrderStatusQuick(${order.id}, 'preparing')" title="En preparación">
                            <i class="fas fa-utensils"></i>
                        </button>
                        ` : ''}
                        ${order.status === 'preparing' ? `
                        <button class="btn btn-sm btn-outline" onclick="updateOrderStatusQuick(${order.id}, 'ready')" title="Marcar como Listo">
                            <i class="fas fa-check"></i>
                        </button>
                        ` : ''}
                        ${order.status === 'ready' ? `
                        <button class="btn btn-sm btn-outline" onclick="updateOrderStatusQuick(${order.id}, 'sold')" title="Marcar como Vendido">
                            <i class="fas fa-check"></i>
                        </button>
                        ` : ''}
                        <button class="btn btn-sm btn-outline" onclick="printOrder(${order.id})" title="Imprimir Pedido">
                            <i class="fas fa-print"></i>
                        </button>
                        <button class="btn btn-sm btn-outline btn-danger" onclick="cancelOrder(${order.id})" title="Cancelar">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                </td>
            `;
            ordersTable.appendChild(row);
        });
        
        console.log('✅ renderRecentOrders completado correctamente');
        
    } catch (error) {
        console.error('❌ ERROR CRÍTICO en renderRecentOrders:', error);
        console.error('Stack trace:', error.stack);
        
        const ordersTable = document.getElementById('orders-table');
        if (ordersTable) {
            ordersTable.innerHTML = `
                <tr>
                    <td colspan="8" class="error-state">
                        <i class="fas fa-exclamation-circle"></i>
                        <p>Error al cargar las órdenes</p>
                        <small>Por favor, recarga la página</small>
                    </td>
                </tr>
            `;
        }
    }
}

// Actualizar contadores de órdenes
function updateOrderCounters() {
    const stats = currentSalesState.stats;
    
    // Actualizar elementos del DOM si existen
    const elements = {
        'pending-orders': stats.pendingOrders || 0,
        'preparing-orders': stats.preparingOrders || 0,
        'ready-orders': stats.soldOrders || 0,
        'delivered-orders': stats.deliveredOrders || 0
    };

    Object.entries(elements).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });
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
        
        // Mostrar estado vacío en lugar de datos de ejemplo
        const orderHistoryTable = document.getElementById('order-history-table');
        if (orderHistoryTable) {
            orderHistoryTable.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-state">
                        <i class="fas fa-exclamation-circle"></i>
                        <p>Error al cargar el historial</p>
                        <small>Por favor, intenta nuevamente</small>
                    </td>
                </tr>
            `;
        }
    }
}

// Renderizar historial de pedidos - CON FILTRADO POR CLIENT_ID
async function renderOrderHistory() {
    const orderHistoryTable = document.getElementById('order-history-table');
    if (!orderHistoryTable) return;
    
    orderHistoryTable.innerHTML = '';
    
    // Obtener client_id para filtrar
    const currentClientId = await getAuthenticatedClientId();
    
    // Filtrar órdenes por client_id
    const clientOrders = currentSalesState.orders.filter(order => 
        order.client_id === currentClientId
    );
    
    if (clientOrders.length === 0) {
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
    const sortedOrders = [...clientOrders].sort((a, b) => 
        new Date(b.created_at) - new Date(a.created_at)
    );
    
    sortedOrders.forEach(order => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>#${order.id}</strong></td>
            <td>${order.customer_name || 'N/A'}</td>
            <td>${order.table_number || 'N/A'}</td>
            <td>${order.items ? order.items.length : 0} items</td>
            <td><strong>$${(order.total || 0).toFixed(2)}</strong></td>
            <td><span class="order-status-badge status-${order.status}">${getStatusText(order.status)}</span></td>
            <td>${formatOrderDate(order.created_at)}</td>
            <td>
                <div class="order-actions">
                    <button class="btn btn-sm btn-outline" onclick="viewOrderDetails(${order.id})" title="Ver detalles">
                        <i class="fas fa-eye"></i>
                    </button>
                    ${order.status === 'delivered' ? `
                    <button class="btn btn-sm btn-outline" onclick="reprintOrder(${order.id})" title="Reimprimir">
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

// Exportar historial
async function exportOrderHistory() {
    try {
        const currentClientId = await getAuthenticatedClientId();
        
        // Filtrar órdenes por client_id
        const clientOrders = currentSalesState.orders.filter(order => 
            order.client_id === currentClientId
        );
        
        if (clientOrders.length === 0) {
            showNotification('No hay datos para exportar', 'warning');
            return;
        }
        
        // Crear CSV
        let csv = 'ID,Cliente,Mesa,Items,Total,Estado,Fecha\n';
        
        clientOrders.forEach(order => {
            csv += `"${order.id}","${order.customer_name || ''}","${order.table_number || ''}",`;
            csv += `"${order.items ? order.items.length : 0}","${order.total || 0}","${getStatusText(order.status)}",`;
            csv += `"${formatOrderDate(order.created_at)}"\n`;
        });
        
        // Descargar archivo
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        
        link.setAttribute('href', url);
        link.setAttribute('download', `historial_pedidos_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('Historial exportado correctamente', 'success');
        
    } catch (error) {
        console.error('❌ Error exportando historial:', error);
        showNotification('Error al exportar historial', 'error');
    }
}

// Reimprimir pedido
function reprintOrder(orderId) {
    showNotification(`Función de reimpresión para pedido #${orderId}`, 'info');
}

// =============================================
// FUNCIONES PRINCIPALES DE GESTIÓN
// =============================================

// Agregar producto al pedido
function addProductToOrder(productId) {
    try {
        const product = currentSalesState.products.find(p => p.id === productId);
        if (!product) {
            showNotification('Producto no encontrado', 'error');
            return;
        }

        if (product.stock <= 0) {
            showNotification('Producto sin stock disponible', 'error');
            return;
        }

        const existingItem = currentSalesState.currentOrder.items.find(
            item => item.product.id === productId
        );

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

// Actualizar cantidad de item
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
async function viewOrderDetails(orderId) {
    try {
        const result = await apiCall(`/api/orders/${orderId}`);
        if (result.success) {
            showOrderDetailsModal(result.order);
        }
    } catch (error) {
        console.error('❌ Error cargando detalles de orden:', error);
        showNotification('Error al cargar detalles de la orden', 'error');
    }
}

// Actualizar estado de orden rápidamente
async function updateOrderStatusQuick(orderId, newStatus) {
    try {
        const result = await apiCall(`/api/orders/${orderId}`, {
            method: 'PUT',
            body: JSON.stringify({ status: newStatus })
        });

        if (result.success) {
            showNotification(`Orden actualizada a: ${getStatusText(newStatus)}`, 'success');
            
            // Recargar datos
            await loadOrdersFromBackend();
            await loadSalesStats();
            renderRecentOrders();
            updateOrderCounters();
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
            await loadSalesStats();
            renderRecentOrders();
            updateOrderCounters();
        }
    } catch (error) {
        console.error('❌ Error cancelando orden:', error);
        showNotification('Error al cancelar orden', 'error');
    }
}

// Mostrar modal de detalles de orden
function showOrderDetailsModal(order) {
    const modalContent = document.getElementById('order-details-content');
    if (!modalContent) return;

    const itemsHtml = order.items.map(item => `
        <div class="order-detail-item">
            <div class="item-name">${item.product_name}</div>
            <div class="item-quantity">${item.quantity} x $${item.price.toFixed(2)}</div>
            <div class="item-subtotal">$${(item.quantity * item.price).toFixed(2)}</div>
        </div>
    `).join('');

    modalContent.innerHTML = `
        <div class="order-details">
            <div class="detail-section">
                <h4>Información del Cliente</h4>
                <p><strong>Nombre:</strong> ${order.customer_name}</p>
                <p><strong>Teléfono:</strong> ${order.customer_phone}</p>
                <p><strong>Dirección:</strong> ${order.delivery_address}</p>
                ${order.table_number ? `<p><strong>Mesa:</strong> ${order.table_number}</p>` : ''}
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
                <h4>Información de Pago</h4>
                <p><strong>Método:</strong> ${order.payment_method}</p>
                <p><strong>Estado:</strong> <span class="order-status-badge status-${order.status}">${getStatusText(order.status)}</span></p>
                <p><strong>Creado por:</strong> ${order.created_by_name || 'Sistema'}</p>
                <p><strong>Fecha:</strong> ${new Date(order.created_at).toLocaleString()}</p>
            </div>
            <div class="detail-actions" style="margin-top: 20px; text-align: center;">
                <button class="btn btn-primary" onclick="printOrder(${order.id})">
                    <i class="fas fa-print"></i> Imprimir Pedido
                </button>
                <button class="btn btn-outline" onclick="closeModal('order-details-modal')">
                    Cerrar
                </button>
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
// FUNCIONES PARA MAPA DE MESAS
// =============================================

// Reiniciar posiciones de las mesas
function resetTablePositions() {
    try {
        console.log('🔄 Reiniciando posiciones de mesas...');
        
        if (!confirm('¿Estás seguro de que deseas reiniciar todas las posiciones de las mesas? Esta acción no se puede deshacer.')) {
            return;
        }

        // Obtener todas las mesas
        const tables = document.querySelectorAll('.table');
        
        tables.forEach(table => {
            // Remover estilos de posición personalizados
            table.style.removeProperty('left');
            table.style.removeProperty('top');
            table.style.removeProperty('position');
            
            // Remover atributos de posición guardados
            table.removeAttribute('data-x');
            table.removeAttribute('data-y');
        });

        showNotification('Posiciones de mesas reiniciadas correctamente', 'success');
        
        // Guardar en localStorage si es necesario
        if (typeof(Storage) !== "undefined") {
            localStorage.removeItem('tablePositions');
        }
        
    } catch (error) {
        console.error('❌ Error reiniciando posiciones:', error);
        showNotification('Error al reiniciar posiciones', 'error');
    }
}

// Guardar posiciones en localStorage - VERSIÓN MEJORADA
function saveTablePositions() {
    try {
        const tables = document.querySelectorAll('.table');
        const positions = {};
        
        console.log(`💾 Guardando ${tables.length} mesas...`);
        
        tables.forEach(table => {
            const tableId = table.getAttribute('data-table-id');
            if (tableId) {
                const tableNumberElem = table.querySelector('.table-number');
                const tableCapacityElem = table.querySelector('.table-capacity');
                const tableStatusElem = table.querySelector('.table-status');
                
                positions[tableId] = {
                    x: table.style.left,
                    y: table.style.top,
                    number: tableNumberElem ? tableNumberElem.textContent : 'Mesa',
                    capacity: tableCapacityElem ? tableCapacityElem.textContent : '4 pers.',
                    status: table.classList.contains('table-occupied') ? 'occupied' : 'available'
                };
            }
        });
        
        if (typeof(Storage) !== "undefined") {
            localStorage.setItem('tablePositions', JSON.stringify(positions));
            console.log(`✅ ${Object.keys(positions).length} mesas guardadas en localStorage`);
        } else {
            console.log('❌ localStorage no disponible');
        }
        
        return positions;
    } catch (error) {
        console.error('❌ Error guardando posiciones:', error);
        return {};
    }
}

// Función para cargar posiciones de mesas
function loadTablePositions() {
    try {
        if (typeof(Storage) !== "undefined") {
            const saved = localStorage.getItem('tablePositions');
            if (saved) {
                return JSON.parse(saved);
            }
        }
        return {};
    } catch (error) {
        console.error('❌ Error cargando posiciones:', error);
        return {};
    }
}

// Hacer arrastrables las mesas (si es necesario)
function makeTablesDraggable() {
    try {
        const tables = document.querySelectorAll('.table');
        let isDragging = false;
        let currentTable = null;
        let offsetX, offsetY;

        tables.forEach(table => {
            // Hacer la mesa arrastrable
            table.addEventListener('mousedown', startDrag);
            
            // Agregar estilo cursor
            table.style.cursor = 'grab';
        });

        function startDrag(e) {
            isDragging = true;
            currentTable = e.target.closest('.table');
            
            if (!currentTable) return;
            
            const rect = currentTable.getBoundingClientRect();
            offsetX = e.clientX - rect.left;
            offsetY = e.clientY - rect.top;
            
            currentTable.style.cursor = 'grabbing';
            currentTable.style.zIndex = '1000';
            
            document.addEventListener('mousemove', drag);
            document.addEventListener('mouseup', stopDrag);
            
            e.preventDefault();
        }

        function drag(e) {
            if (!isDragging || !currentTable) return;
            
            const container = document.querySelector('.table-map-container');
            if (!container) return;
            
            const containerRect = container.getBoundingClientRect();
            
            let x = e.clientX - containerRect.left - offsetX;
            let y = e.clientY - containerRect.top - offsetY;
            
            // Limitar dentro del contenedor
            x = Math.max(0, Math.min(x, containerRect.width - currentTable.offsetWidth));
            y = Math.max(0, Math.min(y, containerRect.height - currentTable.offsetHeight));
            
            currentTable.style.position = 'absolute';
            currentTable.style.left = x + 'px';
            currentTable.style.top = y + 'px';
            
            // Guardar posición
            currentTable.setAttribute('data-x', x);
            currentTable.setAttribute('data-y', y);
        }

        function stopDrag() {
            if (isDragging && currentTable) {
                currentTable.style.cursor = 'grab';
                currentTable.style.zIndex = '';
                
                // Guardar todas las posiciones
                saveTablePositions();
            }
            
            isDragging = false;
            currentTable = null;
            
            document.removeEventListener('mousemove', drag);
            document.removeEventListener('mouseup', stopDrag);
        }

        // Cargar posiciones guardadas
        const savedPositions = loadTablePositions();
        tables.forEach(table => {
            const tableId = table.getAttribute('data-table-id') || table.id;
            if (tableId && savedPositions[tableId]) {
                table.style.position = 'absolute';
                table.style.left = savedPositions[tableId].x;
                table.style.top = savedPositions[tableId].y;
            }
        });

        console.log('✅ Mesas configuradas como arrastrables');
    } catch (error) {
        console.error('❌ Error configurando mesas arrastrables:', error);
    }
}

// Inicializar funcionalidad de mesas cuando se cambie a la pestaña table-map
function initializeTableMap() {
    console.log('🗺️ Inicializando mapa de mesas...');
    
    // Verificar que el contenedor existe
    if (!ensureTableMapContainer()) {
        console.error('❌ No se pudo inicializar el mapa de mesas');
        return;
    }
    
    // Cargar mesas existentes
    loadTablesFromBackend();
    
    console.log('✅ Mapa de mesas inicializado completamente');
}

// Verificar y preparar el contenedor de mesas - VERSIÓN MEJORADA
function ensureTableMapContainer() {
    try {
        const tableMapArea = document.getElementById('table-map-area');
        if (!tableMapArea) {
            console.error('❌ table-map-area no encontrado en el DOM');
            return false;
        }
        
        // Asegurar estilos básicos
        tableMapArea.style.position = 'relative';
        tableMapArea.style.minHeight = '500px';
        tableMapArea.style.background = '#f8f9fa';
        tableMapArea.style.border = '2px dashed #dee2e6';
        tableMapArea.style.borderRadius = '8px';
        tableMapArea.style.overflow = 'auto';
        
        console.log('✅ Contenedor de mesas verificado y preparado');
        return true;
        
    } catch (error) {
        console.error('❌ Error preparando contenedor de mesas:', error);
        return false;
    }
}

// Diagnosticar el estado del mapa de mesas
function diagnoseTableMap() {
    console.log('🔍 Diagnóstico del Mapa de Mesas:');
    console.log('📍 table-map-area:', document.getElementById('table-map-area'));
    console.log('📍 tables-list:', document.getElementById('tables-list'));
    console.log('📍 Mesas en DOM:', document.querySelectorAll('.table').length);
    console.log('📍 Ancho contenedor:', document.getElementById('table-map-area')?.clientWidth);
    console.log('📍 Alto contenedor:', document.getElementById('table-map-area')?.clientHeight);
    
    // Verificar estructura de cada mesa
    const tables = document.querySelectorAll('.table');
    tables.forEach((table, index) => {
        console.log(`📋 Mesa ${index + 1}:`, {
            id: table.getAttribute('data-table-id'),
            number: table.querySelector('.table-number')?.textContent,
            capacity: table.querySelector('.table-capacity')?.textContent,
            status: table.querySelector('.table-status')?.textContent
        });
    });
}

// =============================================
// FUNCIONES ACTUALIZADAS PARA GESTIÓN DE MESAS
// =============================================

// Eliminar una mesa - VERSIÓN ACTUALIZADA
function removeTable(tableId) {
    try {
        if (!confirm('¿Estás seguro de que deseas eliminar esta mesa? Esta acción no se puede deshacer.')) {
            return;
        }
        
        console.log(`🗑️ Intentando eliminar mesa con ID: ${tableId}`);
        
        // Buscar la mesa en el mapa
        const table = document.querySelector(`.table[data-table-id="${tableId}"]`);
        if (table) {
            // Marcar como eliminada en lugar de remover inmediatamente
            const tableStatus = table.querySelector('.table-status');
            if (tableStatus) {
                tableStatus.textContent = 'Eliminada';
                table.style.opacity = '0.5';
                table.style.background = '#6c757d';
            }
            
            console.log(`✅ Mesa ${tableId} marcada como eliminada`);
        }
        
        // Actualizar lista y select
        updateTablesList();
        updateTableSelect();
        
        // Guardar cambios
        saveTablePositions();
        
        showNotification('Mesa eliminada correctamente', 'success');
        
    } catch (error) {
        console.error('❌ Error eliminando mesa:', error);
        showNotification('Error al eliminar mesa', 'error');
    }
}

// Cargar mesas existentes - VERSIÓN ACTUALIZADA
function loadTablesFromBackend() {
    try {
        console.log('📋 Cargando configuración de mesas desde localStorage...');
        
        // Cargar posiciones guardadas
        const savedPositions = loadTablePositions();
        
        if (Object.keys(savedPositions).length > 0) {
            console.log(`💾 Encontradas ${Object.keys(savedPositions).length} mesas guardadas`);
            
            // Limpiar mesas existentes para evitar duplicados
            const tableMapArea = document.getElementById('table-map-area');
            if (tableMapArea) {
                tableMapArea.innerHTML = '';
            }
            
            // Recrear mesas desde localStorage
            Object.entries(savedPositions).forEach(([tableId, tableData]) => {
                try {
                    console.log(`🔄 Cargando mesa: ${tableData.number}`, tableData);
                    
                    // Crear la mesa
                    const table = document.createElement('div');
                    table.className = `table table-${tableData.status || 'available'}`;
                    table.setAttribute('data-table-id', tableId);
                    table.innerHTML = `
                        <div class="table-number">${tableData.number}</div>
                        <div class="table-capacity">${tableData.capacity}</div>
                        <div class="table-status">${tableData.status === 'occupied' ? 'Ocupada' : 'Disponible'}</div>
                    `;
                    
                    // Restaurar posición
                    if (tableData.x && tableData.y) {
                        table.style.position = 'absolute';
                        table.style.left = tableData.x;
                        table.style.top = tableData.y;
                    } else {
                        // Posición por defecto si no hay coordenadas guardadas
                        table.style.position = 'absolute';
                        table.style.left = '50px';
                        table.style.top = '50px';
                    }
                    
                    // Hacerla arrastrable
                    makeTableDraggable(table);
                    
                    // Agregar evento de click para selección
                    table.addEventListener('click', function() {
                        selectTableForOrder({
                            id: tableId,
                            number: tableData.number,
                            capacity: parseInt(tableData.capacity) || 4,
                            status: tableData.status || 'available'
                        });
                    });
                    
                    // Agregar al DOM
                    const tableMapArea = document.getElementById('table-map-area');
                    if (tableMapArea) {
                        tableMapArea.appendChild(table);
                        console.log(`✅ Mesa ${tableData.number} cargada correctamente`);
                    }
                    
                } catch (tableError) {
                    console.error(`❌ Error cargando mesa ${tableId}:`, tableError);
                }
            });
            
            // Actualizar lista de mesas
            updateTablesList();
            
            // ✅ ACTUALIZAR SELECT DE MESAS
            updateTableSelect();
            
            console.log('✅ Mesas cargadas y select actualizado');
            
        } else {
            console.log('ℹ️ No hay mesas guardadas, creando mesas por defecto');
            createDefaultTables();
        }
        
    } catch (error) {
        console.error('❌ Error cargando mesas:', error);
        // Crear mesas por defecto en caso de error
        createDefaultTables();
    }
}

// Función para cambiar pestañas - VERSIÓN MEJORADA
function showTab(tabName) {
    console.log(`📑 Cambiando a pestaña: ${tabName}`);
    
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
    const selectedPane = document.getElementById(tabName);
    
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
                // ✅ ACTUALIZAR SELECT DE MESAS AL CAMBIAR A NUEVO PEDIDO
                updateTableSelect();
                break;
            case 'reports':
                // generateReport(); // Si tienes esta función
                break;
        }
    }
}

// Actualizar el select de mesas en el formulario de pedido
function updateTableSelect() {
    try {
        const tableSelect = document.getElementById('table-number');
        if (!tableSelect) {
            console.log('ℹ️ Select de mesas no encontrado');
            return;
        }

        // Guardar selección actual
        const currentValue = tableSelect.value;

        // Limpiar y reconstruir opciones
        tableSelect.innerHTML = `
            <option value="">Seleccionar mesa</option>
            <option value="Delivery">Delivery</option>
            <option value="Takeaway">Takeaway</option>
        `;

        // Agregar mesas disponibles de forma segura
        const tables = document.querySelectorAll('.table');
        tables.forEach(table => {
            try {
                const tableNumberElem = table.querySelector('.table-number');
                const tableStatusElem = table.querySelector('.table-status');
                
                if (tableNumberElem && tableStatusElem) {
                    const tableNumber = tableNumberElem.textContent;
                    const tableStatus = tableStatusElem.textContent;
                    
                    if (tableStatus === 'Disponible' || tableStatus === 'Available') {
                        const option = document.createElement('option');
                        option.value = tableNumber;
                        option.textContent = tableNumber;
                        tableSelect.appendChild(option);
                    }
                }
            } catch (error) {
                console.error('Error procesando mesa:', error);
            }
        });

        // Restaurar selección si existe
        if (currentValue && Array.from(tableSelect.options).some(opt => opt.value === currentValue)) {
            tableSelect.value = currentValue;
        }

        console.log(`✅ Select de mesas actualizado con ${tables.length} mesas encontradas');
    } catch (error) {
        console.error('❌ Error actualizando select de mesas:', error);
    }
}

// Crear mesas por defecto
function createDefaultTables() {
    const defaultTables = [
        { name: 'Mesa 1', capacity: 4 },
        { name: 'Mesa 2', capacity: 2 },
        { name: 'Mesa 3', capacity: 6 },
        { name: 'Mesa 4', capacity: 4 }
    ];
    
    defaultTables.forEach(table => {
        addNewTable(table.name, table.capacity);
    });
}

// Renderizar mesas en el mapa
function renderTables(tables) {
    const tableMap = document.querySelector('.table-map-container');
    if (!tableMap) return;
    
    tableMap.innerHTML = '';
    
    tables.forEach(table => {
        const tableElement = document.createElement('div');
        tableElement.className = `table table-${table.status}`;
        tableElement.setAttribute('data-table-id', table.id);
        tableElement.innerHTML = `
            <div class="table-number">${table.number}</div>
            <div class="table-capacity">${table.capacity} pers.</div>
            <div class="table-status">${getTableStatusText(table.status)}</div>
        `;
        
        // Agregar evento de click para asignar mesa a orden
        tableElement.addEventListener('click', () => {
            selectTableForOrder(table);
        });
        
        tableMap.appendChild(tableElement);
    });
    
    // Hacer las mesas arrastrables después de renderizar
    makeTablesDraggable();
}

// Obtener texto del estado de la mesa
function getTableStatusText(status) {
    const statusMap = {
        'available': 'Disponible',
        'occupied': 'Ocupada',
        'reserved': 'Reservada',
        'cleaning': 'Limpieza'
    };
    return statusMap[status] || status;
}

// Seleccionar mesa para la orden actual
function selectTableForOrder(table) {
    try {
        if (table.status !== 'available') {
            showNotification(`La ${table.number} no está disponible`, 'warning');
            return;
        }
        
        const tableNumberInput = document.getElementById('table-number');
        if (tableNumberInput) {
            tableNumberInput.value = table.number;
            showNotification(`${table.number} seleccionada para el pedido`, 'success');
        }
        
        // Resaltar la mesa seleccionada
        const tables = document.querySelectorAll('.table');
        tables.forEach(t => t.classList.remove('selected'));
        
        const selectedTable = document.querySelector(`[data-table-id="${table.id}"]`);
        if (selectedTable) {
            selectedTable.classList.add('selected');
        }
    } catch (error) {
        console.error('❌ Error seleccionando mesa:', error);
    }
}

// =============================================
// FUNCIONES PARA GESTIÓN DE MESAS - CORREGIDAS
// =============================================

// Manejar el envío del formulario de agregar mesa
function handleAddTableForm(event) {
    try {
        // ✅ PREVENIR LA RECARGA DE PÁGINA
        event.preventDefault();
        
        console.log('📝 Procesando formulario de mesa...');
        
        // Obtener valores del formulario
        const tableName = document.getElementById('table-name').value;
        const tableCapacity = document.getElementById('table-capacity').value;
        
        if (!tableName || !tableCapacity) {
            showNotification('Por favor, completa todos los campos', 'error');
            return false;
        }
        
        // Agregar la nueva mesa
        addNewTable(tableName, parseInt(tableCapacity));
        
        // Limpiar el formulario
        document.getElementById('add-table-form').reset();
        
        // ✅ IMPORTANTE: Retornar false para prevenir el submit
        return false;
        
    } catch (error) {
        console.error('❌ Error en handleAddTableForm:', error);
        showNotification('Error al procesar el formulario', 'error');
        return false;
    }
}

// Agregar nueva mesa al mapa - VERSIÓN MEJORADA
function addNewTable(name, capacity = 4) {
    try {
        console.log('➕ Agregando nueva mesa:', name, 'Capacidad:', capacity);
        
        // Obtener el contenedor de mesas
        const tableMapArea = document.getElementById('table-map-area');
        if (!tableMapArea) {
            console.error('❌ No se encontró el área de mesas (table-map-area)');
            showNotification('Error: No se encontró el área de mesas', 'error');
            return null;
        }
        
        // Validar parámetros
        const tableName = name && name.trim() !== '' ? name.trim() : `Mesa ${tableMapArea.children.length + 1}`;
        const tableCapacity = parseInt(capacity) || 4;
        
        // Contar mesas existentes
        const existingTables = tableMapArea.querySelectorAll('.table');
        const newTableId = `table-${Date.now()}`;
        
        console.log(`🆕 Creando mesa: ${tableName} (ID: ${newTableId})`);
        
        // Crear nueva mesa con estructura robusta
        const newTable = document.createElement('div');
        newTable.className = 'table table-available';
        newTable.setAttribute('data-table-id', newTableId);
        
        // ✅ USAR innerHTML CON ESTRUCTURA COMPLETA Y VERIFICADA
        newTable.innerHTML = `
            <div class="table-number">${tableName}</div>
            <div class="table-capacity">${tableCapacity} pers.</div>
            <div class="table-status">Disponible</div>
        `;
        
        // Posicionar la nueva mesa de forma inteligente
        const containerWidth = tableMapArea.clientWidth;
        const containerHeight = tableMapArea.clientHeight;
        
        // Calcular posición para evitar superposición
        const tablesPerRow = Math.floor((containerWidth - 100) / 120); // 120px por mesa + margen
        const row = Math.floor(existingTables.length / tablesPerRow);
        const col = existingTables.length % tablesPerRow;
        
        const posX = 50 + (col * 120);
        const posY = 50 + (row * 120);
        
        // Asegurar que esté dentro de los límites
        const safeX = Math.max(20, Math.min(posX, containerWidth - 120));
        const safeY = Math.max(20, Math.min(posY, containerHeight - 120));
        
        newTable.style.position = 'absolute';
        newTable.style.left = safeX + 'px';
        newTable.style.top = safeY + 'px';
        
        console.log(`📍 Posicionando mesa en: ${safeX}px, ${safeY}px`);
        
        // Hacerla arrastrable
        makeTableDraggable(newTable);
        
        // Agregar evento de click para selección
        newTable.addEventListener('click', function() {
            console.log(`🎯 Mesa ${tableName} seleccionada`);
            selectTableForOrder({
                id: newTableId,
                number: tableName,
                capacity: tableCapacity,
                status: 'available'
            });
        });
        
        // Agregar al DOM
        tableMapArea.appendChild(newTable);
        
        console.log('✅ Mesa agregada al DOM correctamente');
        
        // Actualizar la lista de mesas
        updateTablesList();
        
        // Actualizar el select de mesas
        updateTableSelect();
        
        showNotification(`Mesa "${tableName}" agregada correctamente`, 'success');
        
        return newTable;
        
    } catch (error) {
        console.error('❌ Error crítico en addNewTable:', error);
        showNotification('Error al agregar mesa', 'error');
        return null;
    }
}

// Limpiar todas las mesas y localStorage
function clearAllTables() {
    try {
        if (!confirm('¿Estás seguro de que deseas eliminar TODAS las mesas? Esta acción no se puede deshacer.')) {
            return;
        }
        
        // Eliminar todas las mesas del DOM
        const tables = document.querySelectorAll('.table');
        tables.forEach(table => table.remove());
        
        // Limpiar localStorage
        if (typeof(Storage) !== "undefined") {
            localStorage.removeItem('tablePositions');
        }
        
        // Actualizar lista
        updateTablesList();
        
        // Actualizar select
        updateTableSelect();
        
        showNotification('Todas las mesas han sido eliminadas', 'success');
        
    } catch (error) {
        console.error('❌ Error limpiando mesas:', error);
        showNotification('Error al limpiar mesas', 'error');
    }
}

// Actualizar la lista de mesas en el sidebar - VERSIÓN CON EVENT DELEGATION
function updateTablesList() {
    try {
        const tablesList = document.getElementById('tables-list');
        if (!tablesList) {
            console.log('⚠️ Elemento tables-list no encontrado en el DOM');
            return;
        }
        
        const tables = document.querySelectorAll('.table');
        console.log(`📊 Encontradas ${tables.length} mesas para actualizar lista`);

        if (tables.length === 0) {
            tablesList.innerHTML = `
                <h5>Lista de Mesas</h5>
                <div class="empty-state">
                    <i class="fas fa-table"></i>
                    <p>No hay mesas</p>
                    <small>Agrega mesas usando el formulario</small>
                </div>
            `;
            return;
        }

        let html = `
            <h5>Lista de Mesas</h5>
            <div class="tables-list-items" id="tables-list-items">
        `;
        
        tables.forEach((table, index) => {
            try {
                const tableNumberElem = table.querySelector('.table-number');
                const tableCapacityElem = table.querySelector('.table-capacity');
                const tableStatusElem = table.querySelector('.table-status');
                
                const tableNumber = tableNumberElem ? tableNumberElem.textContent : `Mesa ${index + 1}`;
                const tableCapacity = tableCapacityElem ? tableCapacityElem.textContent : '? pers.';
                const tableStatus = tableStatusElem ? tableStatusElem.textContent : 'Desconocido';
                const tableId = table.getAttribute('data-table-id') || `table-${Date.now()}-${index}`;
                
                html += `
                    <div class="table-list-item" data-table-id="${tableId}">
                        <div class="table-list-info">
                            <div class="table-list-name">${tableNumber}</div>
                            <div class="table-list-details">${tableCapacity} - ${tableStatus}</div>
                        </div>
                        <button class="table-list-action" data-table-id="${tableId}" title="Eliminar mesa">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                `;
            } catch (tableError) {
                console.error(`❌ Error procesando mesa ${index}:`, tableError);
            }
        });
        
        html += '</div>';
        tablesList.innerHTML = html;
        
        // ✅ CONFIGURAR EVENT DELEGATION PARA LOS BOTONES DE ELIMINAR
        setupTableDeleteEvents();
        
        console.log('✅ Lista de mesas actualizada correctamente');
        
    } catch (error) {
        console.error('❌ Error crítico en updateTablesList:', error);
    }
}

function setupTableDeleteEvents() {
    const tablesList = document.getElementById('tables-list');
    if (!tablesList) return;
    
    // Usar event delegation para manejar los clics en los botones de eliminar
    tablesList.addEventListener('click', function(event) {
        // Verificar si el clic fue en un botón de eliminar o en el icono dentro del botón
        const deleteButton = event.target.closest('.table-list-action');
        if (deleteButton) {
            const tableId = deleteButton.getAttribute('data-table-id');
            if (tableId) {
                removeTable(tableId);
            }
        }
    });
}

// Hacer una mesa individual arrastrable
function makeTableDraggable(table) {
    let isDragging = false;
    let offsetX, offsetY;

    table.addEventListener('mousedown', startDrag);
    table.style.cursor = 'grab';

    function startDrag(e) {
        isDragging = true;
        const rect = table.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
        
        table.style.cursor = 'grabbing';
        table.style.zIndex = '1000';
        
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', stopDrag);
        
        e.preventDefault();
    }

    function drag(e) {
        if (!isDragging) return;
        
        const container = document.querySelector('.table-map-area');
        if (!container) return;
        
        const containerRect = container.getBoundingClientRect();
        
        let x = e.clientX - containerRect.left - offsetX;
        let y = e.clientY - containerRect.top - offsetY;
        
        // Limitar dentro del contenedor
        x = Math.max(10, Math.min(x, containerRect.width - table.offsetWidth - 10));
        y = Math.max(10, Math.min(y, containerRect.height - table.offsetHeight - 10));
        
        table.style.left = x + 'px';
        table.style.top = y + 'px';
        
        table.setAttribute('data-x', x);
        table.setAttribute('data-y', y);
    }

    function stopDrag() {
        isDragging = false;
        table.style.cursor = 'grab';
        table.style.zIndex = '';
        
        document.removeEventListener('mousemove', drag);
        document.removeEventListener('mouseup', stopDrag);
        
        // Guardar posición
        saveTablePositions();
    }
}

// Guardar diseño de mesas
function saveTableLayout() {
    try {
        const positions = saveTablePositions();
        showNotification('Diseño de mesas guardado correctamente', 'success');
        console.log('💾 Diseño guardado:', positions);
    } catch (error) {
        console.error('❌ Error guardando diseño:', error);
        showNotification('Error al guardar diseño', 'error');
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
            <i class="fas fa-${getNotificationIcon(type)}"></i>
            <span>${message}</span>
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

// Obtener texto del estado
function getStatusText(status) {
    const statusMap = {
        'pending': 'Pendiente',
        'preparing': 'En Preparación',
        'ready': 'Listo',
        'sold': 'Vendido',
        'delivered': 'Entregado',
        'cancelled': 'Cancelado'
    };
    return statusMap[status] || status;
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
                <img src="${getProductImage(product)}" alt="${product.name}" onerror="this.src='${getPlaceholderImage()}'">
                <div class="product-badge ${getStockBadgeClass(product.stock)}">
                    ${getStockBadgeText(product.stock)}
                </div>
            </div>
            <div class="product-info">
                <h3 class="product-name">${product.name}</h3>
                <p class="product-description">${product.description || 'Sin descripción'}</p>
                <div class="product-details">
                    <span class="product-price">$${typeof product.price === 'number' ? product.price.toFixed(2) : '0.00'}</span>
                    <span class="product-category">${product.category || 'General'}</span>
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
// FUNCIÓN PARA IMPRIMIR PEDIDO
// =============================================

async function printOrder(orderId) {
    try {
        // Obtener los detalles del pedido
        const result = await apiCall(`/api/orders/${orderId}`);
        if (result.success) {
            const order = result.order;
            
            // Crear una ventana de impresión
            const printWindow = window.open('', '_blank');
            
            // Construir el contenido HTML para imprimir
            const printContent = `
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Pedido #${order.id} - Restaurante</title>
                    <style>
                        body { 
                            font-family: 'Courier New', monospace; 
                            margin: 0; 
                            padding: 20px; 
                            max-width: 80mm;
                        }
                        .ticket {
                            width: 100%;
                        }
                        .header {
                            text-align: center;
                            margin-bottom: 15px;
                            border-bottom: 2px dashed #000;
                            padding-bottom: 10px;
                        }
                        .header h1 {
                            font-size: 24px;
                            margin: 0;
                            font-weight: bold;
                        }
                        .header h2 {
                            font-size: 18px;
                            margin: 5px 0;
                        }
                        .info-section {
                            margin: 10px 0;
                            padding: 10px 0;
                            border-bottom: 1px dashed #ccc;
                        }
                        .info-row {
                            display: flex;
                            justify-content: space-between;
                            margin: 3px 0;
                            font-size: 14px;
                        }
                        .items-table {
                            width: 100%;
                            border-collapse: collapse;
                            margin: 15px 0;
                            font-size: 13px;
                        }
                        .items-table th {
                            text-align: left;
                            padding: 5px 0;
                            border-bottom: 1px solid #000;
                        }
                        .items-table td {
                            padding: 4px 0;
                            border-bottom: 1px dashed #ccc;
                        }
                        .total-section {
                            margin-top: 15px;
                            padding-top: 10px;
                            border-top: 2px dashed #000;
                            text-align: right;
                            font-weight: bold;
                            font-size: 16px;
                        }
                        .footer {
                            text-align: center;
                            margin-top: 20px;
                            font-size: 12px;
                            color: #666;
                        }
                        .barcode {
                            text-align: center;
                            margin: 15px 0;
                            font-family: 'Libre Barcode 128', cursive;
                            font-size: 36px;
                        }
                        .separator {
                            text-align: center;
                            margin: 10px 0;
                            font-size: 12px;
                        }
                        @media print {
                            body { margin: 0; padding: 10px; }
                            .no-print { display: none; }
                            .print-btn { display: none; }
                        }
                    </style>
                    <link href="https://fonts.googleapis.com/css2?family=Libre+Barcode+128&display=swap" rel="stylesheet">
                </head>
                <body>
                    <div class="ticket">
                        <div class="header">
                            <h1>RESTAURANTE</h1>
                            <h2>COMPROBANTE DE VENTA</h2>
                            <div class="separator">═══════════════════════</div>
                        </div>
                        
                        <div class="info-section">
                            <div class="info-row">
                                <span>Pedido #:</span>
                                <span><strong>${order.id}</strong></span>
                            </div>
                            <div class="info-row">
                                <span>Fecha:</span>
                                <span>${new Date(order.created_at).toLocaleString('es-ES')}</span>
                            </div>
                            <div class="info-row">
                                <span>Cliente:</span>
                                <span>${order.customer_name}</span>
                            </div>
                            <div class="info-row">
                                <span>Teléfono:</span>
                                <span>${order.customer_phone}</span>
                            </div>
                            ${order.table_number ? `
                            <div class="info-row">
                                <span>Mesa:</span>
                                <span>${order.table_number}</span>
                            </div>
                            ` : ''}
                            <div class="info-row">
                                <span>Tipo:</span>
                                <span>${order.table_number ? 'Mesa' : order.delivery_address ? 'Delivery' : 'Takeaway'}</span>
                            </div>
                        </div>
                        
                        <div class="separator">═══════════════════════</div>
                        
                        <table class="items-table">
                            <thead>
                                <tr>
                                    <th>Cant</th>
                                    <th>Producto</th>
                                    <th style="text-align: right;">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${order.items.map(item => `
                                    <tr>
                                        <td>${item.quantity}</td>
                                        <td>${item.product_name}</td>
                                        <td style="text-align: right;">$${(item.quantity * item.price).toFixed(2)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                        
                        <div class="separator">═══════════════════════</div>
                        
                        <div class="total-section">
                            <div class="info-row">
                                <span>SUBTOTAL:</span>
                                <span>$${order.total.toFixed(2)}</span>
                            </div>
                            <div class="info-row">
                                <span>IVA:</span>
                                <span>$0.00</span>
                            </div>
                            <div class="info-row">
                                <span>TOTAL:</span>
                                <span><strong>$${order.total.toFixed(2)}</strong></span>
                            </div>
                            <div class="info-row">
                                <span>PAGO:</span>
                                <span>${order.payment_method}</span>
                            </div>
                        </div>
                        
                        <div class="barcode">
                            *${order.id}*${order.total.toFixed(0)}*
                        </div>
                        
                        <div class="footer">
                            <p>¡Gracias por su preferencia!</p>
                            <p>Pedido preparado: ________________</p>
                            <p>Cliente recibido: ________________</p>
                        </div>
                        
                        <div class="print-btn no-print" style="text-align: center; margin-top: 20px;">
                            <button onclick="window.print()" style="padding: 10px 20px; background: #007bff; color: white; border: none; border-radius: 5px; cursor: pointer;">
                                <i class="fas fa-print"></i> Imprimir
                            </button>
                            <button onclick="window.close()" style="padding: 10px 20px; background: #6c757d; color: white; border: none; border-radius: 5px; cursor: pointer; margin-left: 10px;">
                                Cerrar
                            </button>
                        </div>
                    </div>
                    
                    <script>
                        // Auto-print cuando se cargue la ventana
                        window.onload = function() {
                            setTimeout(() => {
                                window.print();
                                // Cerrar después de imprimir (opcional)
                                // setTimeout(() => window.close(), 1000);
                            }, 500);
                        };
                    </script>
                </body>
                </html>
            `;
            
            printWindow.document.open();
            printWindow.document.write(printContent);
            printWindow.document.close();
            
        } else {
            throw new Error(result.message || 'Error al obtener los detalles del pedido');
        }
    } catch (error) {
        console.error('❌ Error imprimiendo pedido:', error);
        showNotification('Error al imprimir pedido: ' + error.message, 'error');
    }
}

// =============================================
// FUNCIONES GLOBALES Y DIAGNÓSTICO
// =============================================

// Función para mostrar todas las órdenes (modo prueba)
function renderRecentOrders_TEST() {
    const ordersTable = document.getElementById('orders-table');
    if (!ordersTable) return;
    
    ordersTable.innerHTML = '';
    
    console.log('🧪 MODO PRUEBA: Mostrando TODAS las órdenes cargadas');
    
    if (currentSalesState.orders.length === 0) {
        ordersTable.innerHTML = `
            <tr>
                <td colspan="8" class="empty-state">
                    <i class="fas fa-receipt"></i>
                    <p>No hay órdenes en absoluto</p>
                </td>
            </tr>
        `;
        return;
    }
    
    // Mostrar TODAS las órdenes sin filtrar
    currentSalesState.orders.forEach(order => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>#${order.id}</strong></td>
            <td>${order.customer_name}</td>
            <td>${order.table_number || 'N/A'}</td>
            <td>${order.items ? order.items.length : 0} items</td>
            <td><strong>$${(order.total || 0).toFixed(2)}</strong></td>
            <td><span class="order-status-badge">${order.status || 'sin estado'}</span></td>
            <td>${getTimeElapsed(order.created_at)}</td>
            <td>
                <div class="order-actions">
                    <button class="btn btn-sm btn-outline" onclick="viewOrderDetails(${order.id})">
                        <i class="fas fa-eye"></i>
                    </button>
                </div>
            </td>
        `;
        ordersTable.appendChild(row);
    });
}

// Función para debug del usuario actual
function debugCurrentUser() {
    console.log('🔍 DEBUG - USUARIO ACTUAL:');
    console.log('📱 localStorage currentUser:', localStorage.getItem('currentUser'));
    console.log('📱 sessionStorage currentUser:', sessionStorage.getItem('currentUser'));
    console.log('🏷️ Meta tag user-id:', document.querySelector('meta[name="user-id"]')?.content);
    console.log('🏷️ Meta tag client-id:', document.querySelector('meta[name="client-id"]')?.content);
    console.log('📝 Body dataset:', document.body.dataset);
    console.log('🌐 window.currentUser:', window.currentUser);
    
    // Parsear y mostrar datos del usuario si existen
    try {
        const storedUser = localStorage.getItem('currentUser') || sessionStorage.getItem('currentUser');
        if (storedUser) {
            const userData = JSON.parse(storedUser);
            console.log('👤 Datos parseados del usuario:', userData);
            console.log('📊 user_id:', userData?.id);
            console.log('🏢 client_id:', userData?.client_id || userData?.clientId);
            console.log('👤 username:', userData?.username);
            console.log('👥 full_name:', userData?.full_name);
        }
    } catch (e) {
        console.error('❌ Error parseando datos del usuario:', e);
    }
    
    // Obtener IDs usando las funciones
    console.log('🔑 getAuthenticatedUserId():', getAuthenticatedUserId());
    console.log('🏢 getAuthenticatedClientId():', getAuthenticatedClientId());
}

// Hacer funciones disponibles globalmente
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
window.makeTablesDraggable = makeTablesDraggable;
window.saveTablePositions = saveTablePositions;
window.loadTablePositions = loadTablePositions;
window.showTab = showTab;
window.handleAddTableForm = handleAddTableForm;
window.addNewTable = addNewTable;
window.updateTablesList = updateTablesList;
window.removeTable = removeTable;
window.resetTablePositions = resetTablePositions;
window.diagnoseTableMap = diagnoseTableMap;
window.clearAllTables = clearAllTables;
window.loadOrderHistory = loadOrderHistory;
window.filterOrders = filterOrders;
window.exportOrderHistory = exportOrderHistory;
window.reprintOrder = reprintOrder;
window.updateTableSelect = updateTableSelect;
window.getAuthenticatedUserId = getAuthenticatedUserId;
window.getAuthenticatedClientId = getAuthenticatedClientId;
window.debugCurrentOrders = debugCurrentOrders;
window.showAllOrders = renderRecentOrders_TEST;
window.testUserAPI = testUserAPI;
window.debugCurrentUser = debugCurrentUser;

// Función para reinicialización
window.reinitializeSalesModule = function() {
    console.log('🔄 Reinicializando módulo de ventas...');
    isModuleInitialized = false;
    initializationAttempts = 0;
    initializeSalesModule();
};

// =============================================
// FUNCIÓN DE DIAGNÓSTICO DE API
// =============================================

async function testAPIConnection() {
    console.log('🧪 Probando conexión con APIs...');
    
    const endpoints = [
        '/api/products/categories',
        '/api/products', 
        '/api/orders',
        '/api/sales/stats',
        '/api/dashboard/current-user'
    ];
    
    for (const endpoint of endpoints) {
        try {
            const response = await fetch(endpoint);
            console.log(`🔍 ${endpoint}: ${response.status} ${response.statusText}`);
        } catch (error) {
            console.error(`❌ ${endpoint}:`, error.message);
        }
    }
}

window.testAPIConnection = testAPIConnection;

// Inicialización cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 DOM cargado, verificando módulo de ventas...');
    
    // Ejecutar diagnóstico de API
    setTimeout(testAPIConnection, 1000);
    
    // Esperar a que el sistema principal esté listo
    setTimeout(() => {
        // Verificar si estamos en la ruta de ventas
        if (window.location.pathname.includes('ventas') || 
            document.querySelector('[data-module="sales"]')) {
            initializeSalesModule();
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

// Función para cerrar modales
window.closeModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
};

// Cerrar modal al hacer click fuera
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal-overlay')) {
        e.target.classList.remove('active');
    }
});
