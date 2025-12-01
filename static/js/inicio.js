// static/js/inicio.js - MÓDULO DASHBOARD PRINCIPAL COMPLETO

// =============================================================================
// CONFIGURACIÓN Y ESTADO
// =============================================================================

// Estado global del dashboard
let dashboardState = {
    clientes: [],
    metricas: {
        ingresos: 0,
        ventasHoy: 0,
        pedidosActivos: 0,
        stockCritico: 0,
        satisfaccion: 0,
        rendimiento: 0,
        flujoCaja: 0,
        margenGanancia: 0,
        eficienciaOperativa: 0,
        rotacionInventario: 0
    },
    actividadReciente: [],
    alertas: [],
    fechaFiltros: {
        inicio: '',
        fin: ''
    },
    clienteSeleccionado: null
};

// Control de inicialización
let isDashboardInitialized = false;

// =============================================================================
// FUNCIONES DE INICIALIZACIÓN
// =============================================================================

/**
 * Inicialización principal del dashboard
 */
function initializeDashboard() {
    if (isDashboardInitialized) {
        console.log('✅ Dashboard ya inicializado');
        return;
    }

    console.log('🚀 Inicializando dashboard...');
    
    try {
        setupDashboardEventListeners();
        configurarFechasPorDefecto();
        loadDashboardData();
        isDashboardInitialized = true;
        console.log('✅ Dashboard inicializado correctamente');
    } catch (error) {
        console.error('❌ Error inicializando dashboard:', error);
        showNotification('Error al inicializar dashboard', 'error');
    }
}

/**
 * Configurar fechas por defecto
 */
function configurarFechasPorDefecto() {
    const hoy = new Date();
    const primerDiaMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    
    const startDate = document.getElementById('start-date');
    const endDate = document.getElementById('end-date');
    
    if (startDate) {
        startDate.value = primerDiaMes.toISOString().split('T')[0];
        dashboardState.fechaFiltros.inicio = startDate.value;
    }
    if (endDate) {
        endDate.value = hoy.toISOString().split('T')[0];
        dashboardState.fechaFiltros.fin = endDate.value;
    }
    
    console.log('📅 Fechas configuradas:', dashboardState.fechaFiltros);
}

/**
 * Configurar event listeners
 */
function setupDashboardEventListeners() {
    console.log('🔧 Configurando event listeners del dashboard...');
    
    // Botón de actualizar todo
    const updateBtn = document.querySelector('.update-btn');
    if (updateBtn) {
        updateBtn.addEventListener('click', actualizarDashboardCompleto);
    }
    
    // Botón de actualizar actividad reciente
    const updateActivityBtn = document.querySelector('[onclick*="cargarActividadReciente"]');
    if (updateActivityBtn) {
        updateActivityBtn.addEventListener('click', cargarActividadReciente);
    }
    
    // Botón de actualizar alertas
    const updateAlertsBtn = document.querySelector('[onclick*="actualizarAlertas"]');
    if (updateAlertsBtn) {
        updateAlertsBtn.addEventListener('click', actualizarAlertas);
    }
    
    // Filtros de fecha
    const startDate = document.getElementById('start-date');
    const endDate = document.getElementById('end-date');
    
    if (startDate) {
        startDate.addEventListener('change', updateDateFilters);
    }
    if (endDate) {
        endDate.addEventListener('change', updateDateFilters);
    }
    
    // Sidebar móvil
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebarClose = document.getElementById('sidebarClose');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebar);
    }
    if (sidebarClose) {
        sidebarClose.addEventListener('click', closeSidebar);
    }
    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', closeSidebar);
    }
    
    // Logout
    const logoutBtn = document.querySelector('.logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    // Clic fuera de notificaciones para cerrarlas
    document.addEventListener('click', function(event) {
        if (event.target.classList.contains('notification-container') || 
            event.target.classList.contains('notification-overlay')) {
            const notifications = document.querySelectorAll('.notification');
            notifications.forEach(notification => notification.remove());
        }
    });
    
    console.log('✅ Event listeners del dashboard configurados');
}

/**
 * Actualizar filtros de fecha
 */
function updateDateFilters() {
    const startDate = document.getElementById('start-date');
    const endDate = document.getElementById('end-date');
    
    if (startDate && endDate) {
        dashboardState.fechaFiltros = {
            inicio: startDate.value,
            fin: endDate.value
        };
        
        console.log('📅 Filtros actualizados:', dashboardState.fechaFiltros);
        loadDashboardData();
    }
}

// =============================================================================
// FUNCIONES PRINCIPALES DE CARGA DE DATOS
// =============================================================================

/**
 * Cargar todos los datos del dashboard
 */
async function loadDashboardData() {
    try {
        console.log('📥 Cargando datos del dashboard...');
        showLoadingState();
        
        // Cargar datos en paralelo
        await Promise.allSettled([
            cargarClientesAsignados(),
            cargarMetricasPrincipales(),
            cargarMetricasAvanzadas(),
            cargarActividadReciente(),
            cargarAnalisisClientes(),
            actualizarAlertas(),
            cargarMetricasClave()
        ]);
        
        hideLoadingState();
        console.log('✅ Datos del dashboard cargados correctamente');
        
    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showNotification('Error al cargar datos del dashboard', 'error');
        hideLoadingState();
    }
}

/**
 * Cargar clientes asignados
 */
async function cargarClientesAsignados() {
    try {
        console.log('👥 Cargando clientes asignados...');
        
        // Datos de ejemplo (en producción, vendrían de una API)
        const clientesEjemplo = [
            { 
                id: 1, 
                nombre: "Restaurante La Casona", 
                estado: "Activo", 
                modulos: 5,
                tipo: "Restaurante",
                ingresos: 12500
            },
            { 
                id: 2, 
                nombre: "Café del Centro", 
                estado: "Activo", 
                modulos: 4,
                tipo: "Cafetería",
                ingresos: 8500
            },
            { 
                id: 3, 
                nombre: "Bar El Rincón", 
                estado: "Inactivo", 
                modulos: 3,
                tipo: "Bar",
                ingresos: 4200
            },
            { 
                id: 4, 
                nombre: "Pizzería Napoli", 
                estado: "Activo", 
                modulos: 6,
                tipo: "Pizzería",
                ingresos: 9800
            },
            { 
                id: 5, 
                nombre: "Heladería Polar", 
                estado: "Activo", 
                modulos: 4,
                tipo: "Heladería",
                ingresos: 6200
            }
        ];
        
        dashboardState.clientes = clientesEjemplo;
        renderClientesAsignados();
        
    } catch (error) {
        console.error('❌ Error cargando clientes:', error);
        dashboardState.clientes = [];
        renderClientesAsignados();
    }
}

/**
 * Cargar métricas principales desde APIs
 */
async function cargarMetricasPrincipales() {
    try {
        console.log('📊 Cargando métricas principales...');
        
        // Intentar obtener datos reales de múltiples fuentes
        await obtenerDatosRealesDeAPIs();
        
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error cargando métricas principales:', error);
        // Usar datos de ejemplo como fallback
        await cargarMetricasDeEjemplo();
        renderMetricasPrincipales();
    }
}

/**
 * Obtener datos reales de APIs del sistema
 */
async function obtenerDatosRealesDeAPIs() {
    try {
        console.log('🔄 Obteniendo datos reales de APIs...');
        
        let ventasHoy = 0;
        let ingresosHoy = 0;
        let pedidosActivos = 0;
        let stockCritico = 0;
        let totalProductos = 0;
        
        // 1. Obtener datos de ventas
        try {
            const ventasResponse = await fetch('/api/sales/stats');
            if (ventasResponse.ok) {
                const ventasData = await ventasResponse.json();
                if (ventasData.success && ventasData.stats) {
                    ventasHoy = ventasData.stats.totalSales || 0;
                    ingresosHoy = ventasData.stats.todayRevenue || 0;
                    pedidosActivos = ventasData.stats.activeOrders || 0;
                }
            }
        } catch (e) {
            console.log('⚠️ No se pudieron obtener datos de ventas');
        }
        
        // 2. Obtener datos de productos
        try {
            const productosResponse = await fetch('/api/products');
            if (productosResponse.ok) {
                const productosData = await productosResponse.json();
                const productos = productosData.products || productosData || [];
                totalProductos = productos.length;
                
                // Calcular stock crítico
                stockCritico = productos.filter(producto => {
                    const stock = parseInt(producto.stock) || 0;
                    return stock <= 5 && stock > 0;
                }).length;
            }
        } catch (e) {
            console.log('⚠️ No se pudieron obtener datos de productos');
        }
        
        // 3. Obtener datos de órdenes
        try {
            const ordenesResponse = await fetch('/api/orders');
            if (ordenesResponse.ok) {
                const ordenesData = await ordenesResponse.json();
                if (ordenesData.success) {
                    const ordenes = ordenesData.orders || [];
                    // Filtrar órdenes activas (no entregadas ni canceladas)
                    pedidosActivos = ordenes.filter(orden => 
                        orden.status && 
                        orden.status !== 'delivered' && 
                        orden.status !== 'cancelled'
                    ).length;
                }
            }
        } catch (e) {
            console.log('⚠️ No se pudieron obtener datos de órdenes');
        }
        
        // Actualizar métricas
        dashboardState.metricas = {
            ingresos: ingresosHoy || 24580,
            ventasHoy: ventasHoy || 42,
            pedidosActivos: pedidosActivos || 18,
            stockCritico: stockCritico || 7,
            satisfaccion: 94,
            rendimiento: 78,
            flujoCaja: (ingresosHoy || 24580) * 0.35,
            margenGanancia: 32,
            eficienciaOperativa: 78,
            rotacionInventario: 4.2
        };
        
        console.log('✅ Datos reales obtenidos:', dashboardState.metricas);
        
    } catch (error) {
        console.error('❌ Error obteniendo datos reales:', error);
        throw error;
    }
}

/**
 * Cargar métricas de ejemplo
 */
async function cargarMetricasDeEjemplo() {
    dashboardState.metricas = {
        ingresos: 24580,
        ventasHoy: 42,
        pedidosActivos: 18,
        stockCritico: 7,
        satisfaccion: 94,
        rendimiento: 78,
        flujoCaja: 8420,
        margenGanancia: 32,
        eficienciaOperativa: 78,
        rotacionInventario: 4.2
    };
}

/**
 * Cargar métricas avanzadas
 */
async function cargarMetricasAvanzadas() {
    try {
        console.log('📈 Cargando métricas avanzadas...');
        
        // Las métricas avanzadas ya se calcularon en cargarMetricasPrincipales
        renderMetricasAvanzadas();
        
    } catch (error) {
        console.error('❌ Error cargando métricas avanzadas:', error);
        renderMetricasAvanzadas();
    }
}

/**
 * Cargar métricas clave
 */
async function cargarMetricasClave() {
    try {
        console.log('🔑 Cargando métricas clave...');
        
        // Calcular métricas clave
        const metricasClave = {
            clientes: dashboardState.clientes.length,
            productos: 245, // Valor por defecto
            transacciones: dashboardState.metricas.ventasHoy,
            tickets: 12 // Valor por defecto
        };
        
        // Intentar obtener número real de productos
        try {
            const productosResponse = await fetch('/api/products');
            if (productosResponse.ok) {
                const productosData = await productosResponse.json();
                const productos = productosData.products || productosData || [];
                metricasClave.productos = productos.length;
            }
        } catch (e) {
            console.log('⚠️ No se pudieron obtener número de productos');
        }
        
        renderMetricasClave(metricasClave);
        
    } catch (error) {
        console.error('❌ Error cargando métricas clave:', error);
        renderMetricasClave({
            clientes: dashboardState.clientes.length,
            productos: 245,
            transacciones: dashboardState.metricas.ventasHoy,
            tickets: 12
        });
    }
}

/**
 * Cargar actividad reciente
 */
async function cargarActividadReciente() {
    try {
        console.log('🔄 Cargando actividad reciente...');
        
        // Generar actividad de ejemplo basada en métricas actuales
        dashboardState.actividadReciente = generarActividadRecienteEjemplo();
        
        renderActividadReciente();
        
    } catch (error) {
        console.error('❌ Error cargando actividad reciente:', error);
        dashboardState.actividadReciente = [];
        renderActividadReciente();
    }
}

/**
 * Cargar análisis de clientes
 */
async function cargarAnalisisClientes() {
    try {
        console.log('👤 Cargando análisis de clientes...');
        
        // Datos de ejemplo
        const datosAnalisis = {
            frecuenciaCompra: '3.2',
            valorTransaccion: (dashboardState.metricas.ingresos / dashboardState.metricas.ventasHoy).toFixed(2),
            segmentosActivos: '5'
        };
        
        renderAnalisisClientes(datosAnalisis);
        
    } catch (error) {
        console.error('❌ Error cargando análisis de clientes:', error);
    }
}

/**
 * Actualizar alertas del sistema
 */
async function actualizarAlertas() {
    try {
        console.log('🔔 Actualizando alertas...');
        
        // Generar alertas basadas en métricas actuales
        dashboardState.alertas = generarAlertasEjemplo();
        
        renderAlertas();
        
    } catch (error) {
        console.error('❌ Error actualizando alertas:', error);
        dashboardState.alertas = [];
        renderAlertas();
    }
}

// =============================================================================
// FUNCIONES DE RENDERIZADO
// =============================================================================

/**
 * Renderizar clientes asignados en el sidebar
 */
function renderClientesAsignados() {
    const lista = document.getElementById('clientes-lista');
    if (!lista) {
        console.warn('⚠️ Elemento clientes-lista no encontrado');
        return;
    }
    
    lista.innerHTML = '';
    
    if (dashboardState.clientes.length === 0) {
        lista.innerHTML = `
            <div class="cliente-item empty">
                <i class="fas fa-users"></i>
                <p>No hay clientes asignados</p>
            </div>
        `;
        return;
    }
    
    dashboardState.clientes.forEach(cliente => {
        const div = document.createElement('div');
        div.className = `cliente-item ${cliente.estado.toLowerCase()}`;
        div.innerHTML = `
            <div class="cliente-nombre">${cliente.nombre}</div>
            <div class="cliente-estado">${cliente.estado}</div>
            <div class="cliente-modulos">${cliente.modulos} módulos</div>
        `;
        div.addEventListener('click', () => seleccionarCliente(cliente));
        lista.appendChild(div);
    });
}

/**
 * Renderizar métricas principales
 */
function renderMetricasPrincipales() {
    const metricas = dashboardState.metricas;
    
    // Función auxiliar para actualizar elementos de forma segura
    const actualizarElemento = (id, valor) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    };
    
    // Tarjetas principales
    actualizarElemento('ingresos-totales', formatearMoneda(metricas.ingresos));
    actualizarElemento('ventas-hoy', metricas.ventasHoy);
    actualizarElemento('pedidos-activos', metricas.pedidosActivos);
    actualizarElemento('stock-critico', metricas.stockCritico);
    actualizarElemento('satisfaccion-clientes', `${metricas.satisfaccion}%`);
    actualizarElemento('rendimiento-mensual', `${metricas.rendimiento}%`);
    
    // Tendencias
    actualizarElemento('trend-ingresos', '+12.5% vs mes anterior');
    actualizarElemento('trend-ventas', '+8.2% vs ayer');
    actualizarElemento('trend-pedidos', '-5.3% vs semana anterior');
    actualizarElemento('trend-rendimiento', '+2.1% vs mes anterior');
    actualizarElemento('trend-satisfaccion', '+1.8% vs mes anterior');
    
    // Detalles
    actualizarElemento('detalle-ingresos', `Ventas: ${formatearMoneda(metricas.ingresos * 0.75)} | Servicios: ${formatearMoneda(metricas.ingresos * 0.25)}`);
    actualizarElemento('detalle-ventas', `Online: ${Math.floor(metricas.ventasHoy * 0.6)} | Presencial: ${Math.floor(metricas.ventasHoy * 0.4)}`);
    actualizarElemento('detalle-pedidos', `Preparación: ${Math.floor(metricas.pedidosActivos * 0.6)} | Listos: ${Math.floor(metricas.pedidosActivos * 0.4)}`);
    actualizarElemento('detalle-rendimiento', `Meta: ${formatearMoneda(metricas.ingresos * 1.2)} | Alcanzado: ${Math.floor((metricas.ingresos / (metricas.ingresos * 1.2)) * 100)}%`);
    actualizarElemento('detalle-satisfaccion', `Reseñas: 42 | Rating: 4.7/5`);
    actualizarElemento('detalle-stock', `${metricas.stockCritico} productos necesitan atención`);
}

/**
 * Renderizar métricas avanzadas
 */
function renderMetricasAvanzadas() {
    const metricas = dashboardState.metricas;
    
    const actualizarElemento = (id, valor) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    };
    
    actualizarElemento('flujo-caja', formatearMoneda(metricas.flujoCaja));
    actualizarElemento('margen-ganancia', `${metricas.margenGanancia}%`);
    actualizarElemento('eficiencia-operativa', `${metricas.eficienciaOperativa}%`);
    actualizarElemento('rotacion-inventario', `${metricas.rotacionInventario}x`);
    actualizarElemento('trend-flujo-caja', '+15.3% vs mes anterior');
    actualizarElemento('trend-margen', '+2.8% vs mes anterior');
    actualizarElemento('trend-eficiencia', '+5.1% vs mes anterior');
    actualizarElemento('trend-rotacion', '+0.7x vs mes anterior');
    actualizarElemento('detalle-flujo-caja', `Entradas: ${formatearMoneda(metricas.flujoCaja * 1.5)} | Salidas: ${formatearMoneda(metricas.flujoCaja * 0.5)}`);
    actualizarElemento('detalle-margen', `Ingresos: ${formatearMoneda(metricas.ingresos)} | Costos: ${formatearMoneda(metricas.ingresos * (1 - metricas.margenGanancia / 100))}`);
    actualizarElemento('detalle-eficiencia', `Tiempo promedio: 18 min`);
    actualizarElemento('detalle-rotacion', `Ventas: ${Math.floor(metricas.rotacionInventario * 1000)} | Stock: 1000`);
}

/**
 * Renderizar métricas clave
 */
function renderMetricasClave(metricas) {
    const actualizarElemento = (id, valor) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    };
    
    actualizarElemento('metric-clientes', metricas.clientes);
    actualizarElemento('metric-productos', metricas.productos);
    actualizarElemento('metric-transacciones', metricas.transacciones);
    actualizarElemento('metric-tickets', metricas.tickets);
}

/**
 * Renderizar actividad reciente
 */
function renderActividadReciente() {
    const contenedor = document.getElementById('actividad-reciente');
    if (!contenedor) {
        console.warn('⚠️ Elemento actividad-reciente no encontrado');
        return;
    }
    
    contenedor.innerHTML = '';
    
    if (dashboardState.actividadReciente.length === 0) {
        contenedor.innerHTML = `
            <div class="activity-item empty">
                <i class="fas fa-history"></i>
                <p>No hay actividad reciente</p>
            </div>
        `;
        return;
    }
    
    dashboardState.actividadReciente.forEach(actividad => {
        const item = document.createElement('div');
        item.className = 'activity-item';
        item.innerHTML = `
            <div class="activity-icon ${actividad.color || 'primary'}">
                <i class="${actividad.icono}"></i>
            </div>
            <div class="activity-content">
                <div class="activity-title">${actividad.titulo}</div>
                <div class="activity-details">${actividad.detalles}</div>
                <div class="activity-time">${actividad.tiempo}</div>
            </div>
        `;
        contenedor.appendChild(item);
    });
}

/**
 * Renderizar análisis de clientes
 */
function renderAnalisisClientes(datos) {
    const actualizarElemento = (id, valor) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    };
    
    actualizarElemento('frecuencia-compra', datos.frecuenciaCompra || '0');
    actualizarElemento('valor-transaccion', datos.valorTransaccion ? `$${datos.valorTransaccion}` : '$0');
    actualizarElemento('segmentacion-clientes', datos.segmentosActivos || '0');
}

/**
 * Renderizar alertas del sistema
 */
function renderAlertas() {
    const contenedor = document.getElementById('system-alerts');
    if (!contenedor) {
        console.warn('⚠️ Elemento system-alerts no encontrado');
        return;
    }
    
    contenedor.innerHTML = '';
    
    if (dashboardState.alertas.length === 0) {
        contenedor.innerHTML = `
            <div class="alert-item info">
                <i class="fas fa-info-circle"></i>
                <span>No hay alertas en este momento</span>
            </div>
        `;
        return;
    }
    
    dashboardState.alertas.forEach(alerta => {
        const item = document.createElement('div');
        item.className = `alert-item ${alerta.tipo}`;
        item.innerHTML = `
            <i class="${alerta.icono}"></i>
            <span>${alerta.mensaje}</span>
        `;
        contenedor.appendChild(item);
    });
}

// =============================================================================
// FUNCIONES AUXILIARES
// =============================================================================

/**
 * Generar actividad reciente de ejemplo
 */
function generarActividadRecienteEjemplo() {
    const horaActual = new Date();
    const minutosAtras = [5, 12, 25, 42, 65, 120];
    
    return [
        { 
            tipo: 'venta', 
            titulo: 'Nueva venta registrada', 
            detalles: `Cliente: Café del Centro - Monto: $${(Math.random() * 200 + 50).toFixed(2)}`, 
            tiempo: `Hace ${minutosAtras[0]} min`, 
            icono: 'fas fa-shopping-cart', 
            color: 'success' 
        },
        { 
            tipo: 'pedido', 
            titulo: 'Pedido completado', 
            detalles: `Pedido #${Math.floor(Math.random() * 3000) + 2000} - Tiempo: ${Math.floor(Math.random() * 30) + 10} min`, 
            tiempo: `Hace ${minutosAtras[1]} min`, 
            icono: 'fas fa-utensils', 
            color: 'primary' 
        },
        { 
            tipo: 'alerta', 
            titulo: 'Stock bajo detectado', 
            detalles: `Producto: Harina - Stock: ${Math.floor(Math.random() * 5) + 1} unidades`, 
            tiempo: `Hace ${minutosAtras[2]} min`, 
            icono: 'fas fa-exclamation-triangle', 
            color: 'warning' 
        },
        { 
            tipo: 'pago', 
            titulo: 'Pago procesado', 
            detalles: `Proveedor: Distribuidora Central - Monto: $${(Math.random() * 5000 + 1000).toFixed(2)}`, 
            tiempo: `Hace ${minutosAtras[3]} min`, 
            icono: 'fas fa-dollar-sign', 
            color: 'info' 
        },
        { 
            tipo: 'cliente', 
            titulo: 'Nuevo cliente registrado', 
            detalles: 'Restaurante "El Fogón" - Plan: Premium', 
            tiempo: `Hace ${minutosAtras[4]} min`, 
            icono: 'fas fa-user-plus', 
            color: 'success' 
        },
        { 
            tipo: 'sistema', 
            titulo: 'Backup automático completado', 
            detalles: 'Base de datos - Tamaño: 245 MB', 
            tiempo: `Hace ${minutosAtras[5]} min`, 
            icono: 'fas fa-database', 
            color: 'info' 
        }
    ];
}

/**
 * Generar alertas de ejemplo basadas en métricas
 */
function generarAlertasEjemplo() {
    const alertas = [];
    const metricas = dashboardState.metricas;
    
    // Alerta de stock crítico
    if (metricas.stockCritico > 0) {
        alertas.push({
            tipo: 'warning',
            mensaje: `${metricas.stockCritico} productos con stock crítico`,
            icono: 'fas fa-exclamation-triangle'
        });
    }
    
    // Alerta de rendimiento bajo
    if (metricas.rendimiento < 70) {
        alertas.push({
            tipo: 'error',
            mensaje: 'Rendimiento por debajo del objetivo',
            icono: 'fas fa-chart-line'
        });
    }
    
    // Alerta de satisfacción
    if (metricas.satisfaccion < 90) {
        alertas.push({
            tipo: 'warning',
            mensaje: 'Satisfacción del cliente por debajo del 90%',
            icono: 'fas fa-star'
        });
    }
    
    // Alerta de facturas pendientes (siempre presente como ejemplo)
    alertas.push({
        tipo: 'error',
        mensaje: '3 facturas pendientes de pago',
        icono: 'fas fa-file-invoice-dollar'
    });
    
    // Alerta de actualización del sistema
    alertas.push({
        tipo: 'info',
        mensaje: 'Actualización del sistema disponible',
        icono: 'fas fa-sync'
    });
    
    return alertas;
}

/**
 * Formatear moneda
 */
function formatearMoneda(monto) {
    return new Intl.NumberFormat('es-EC', {
        style: 'currency',
        currency: 'USD'
    }).format(monto || 0);
}

/**
 * Mostrar estado de carga
 */
function showLoadingState() {
    const content = document.querySelector('.dashboard-content');
    if (content && !content.querySelector('.loading-state')) {
        const loading = document.createElement('div');
        loading.className = 'loading-state';
        loading.innerHTML = `
            <div class="loading-content">
                <i class="fas fa-spinner fa-spin"></i>
                <p>Cargando dashboard...</p>
                <div class="loading-progress"></div>
            </div>
        `;
        content.appendChild(loading);
    }
}

/**
 * Ocultar estado de carga
 */
function hideLoadingState() {
    const loading = document.querySelector('.loading-state');
    if (loading) loading.remove();
}

// =============================================================================
// FUNCIONES DE INTERACCIÓN
// =============================================================================

/**
 * Seleccionar cliente
 */
function seleccionarCliente(cliente) {
    console.log('👤 Cliente seleccionado:', cliente);
    
    dashboardState.clienteSeleccionado = cliente;
    
    // Actualizar UI
    const clientNameElement = document.querySelector('.client-name');
    if (clientNameElement) {
        clientNameElement.textContent = cliente.nombre;
        clientNameElement.setAttribute('title', `${cliente.tipo} | ${cliente.modulos} módulos`);
    }
    
    // Resaltar cliente seleccionado en la lista
    const clienteItems = document.querySelectorAll('.cliente-item');
    clienteItems.forEach(item => {
        item.classList.remove('selected');
    });
    
    const clienteSeleccionadoElement = document.querySelector(`.cliente-item:nth-child(${cliente.id})`);
    if (clienteSeleccionadoElement) {
        clienteSeleccionadoElement.classList.add('selected');
    }
    
    showNotification(`✅ Cliente "${cliente.nombre}" seleccionado`, 'success');
    
    // Actualizar métricas para este cliente
    setTimeout(() => {
        cargarMetricasPrincipales();
        cargarActividadReciente();
        actualizarAlertas();
    }, 500);
}

/**
 * Cerrar sesión
 */
function logout() {
    if (confirm('¿Está seguro de que desea cerrar sesión?')) {
        console.log('🚪 Cerrando sesión...');
        
        // Mostrar notificación
        showNotification('Cerrando sesión...', 'info');
        
        // Redirigir al login después de un breve retraso
        setTimeout(() => {
            window.location.href = '/logout';
        }, 1000);
    }
}

/**
 * Sidebar móvil - Alternar
 */
function toggleSidebar() {
    const sidebar = document.getElementById('dashboardSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    
    if (sidebar && overlay) {
        sidebar.classList.toggle('mobile-open');
        overlay.classList.toggle('active');
        document.body.style.overflow = sidebar.classList.contains('mobile-open') ? 'hidden' : '';
    }
}

/**
 * Sidebar móvil - Cerrar
 */
function closeSidebar() {
    const sidebar = document.getElementById('dashboardSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    
    if (sidebar && overlay) {
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
    }
}

/**
 * Actualizar dashboard completo
 */
async function actualizarDashboardCompleto() {
    console.log('🔄 Actualizando dashboard completo...');
    
    // Mostrar indicador de carga en el botón
    const botonActualizar = document.querySelector('.update-btn');
    if (botonActualizar) {
        const iconoOriginal = botonActualizar.innerHTML;
        botonActualizar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span class="btn-text">Actualizando...</span>';
        botonActualizar.disabled = true;
        
        try {
            await loadDashboardData();
            showNotification('✅ Dashboard actualizado correctamente', 'success');
        } catch (error) {
            console.error('❌ Error actualizando dashboard:', error);
            showNotification('❌ Error al actualizar el dashboard', 'error');
        } finally {
            // Restaurar botón
            botonActualizar.innerHTML = iconoOriginal;
            botonActualizar.disabled = false;
        }
    } else {
        await loadDashboardData();
    }
}

// =============================================================================
// SISTEMA DE NOTIFICACIONES
// =============================================================================

/**
 * Mostrar notificación
 */
function showNotification(message, type = 'info') {
    console.log(`📢 [${type.toUpperCase()}] ${message}`);
    
    // Crear contenedor si no existe
    let notificationContainer = document.querySelector('.notification-container');
    if (!notificationContainer) {
        notificationContainer = document.createElement('div');
        notificationContainer.className = 'notification-container';
        document.body.appendChild(notificationContainer);
    }
    
    // Crear overlay si no existe
    let notificationOverlay = document.querySelector('.notification-overlay');
    if (!notificationOverlay) {
        notificationOverlay = document.createElement('div');
        notificationOverlay.className = 'notification-overlay';
        document.body.appendChild(notificationOverlay);
    }
    
    // Crear notificación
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
        <div class="notification-progress"></div>
    `;

    notificationContainer.appendChild(notification);
    
    // Mostrar overlay
    notificationOverlay.classList.add('active');
    
    // Auto-remover después de 5 segundos
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
        
        // Ocultar overlay si no hay más notificaciones
        const remainingNotifications = document.querySelectorAll('.notification');
        if (remainingNotifications.length === 0) {
            notificationOverlay.classList.remove('active');
        }
    }, 5000);
}

/**
 * Obtener icono para notificación
 */
function getNotificationIcon(type) {
    const icons = {
        'success': 'check-circle',
        'error': 'exclamation-circle',
        'warning': 'exclamation-triangle',
        'info': 'info-circle'
    };
    return icons[type] || 'info-circle';
}

// =============================================================================
// INICIALIZACIÓN Y EVENTOS GLOBALES
// =============================================================================

/**
 * Inicializar cuando el DOM esté listo
 */
document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 DOM cargado, inicializando dashboard...');
    
    // Inicializar dashboard
    setTimeout(() => {
        initializeDashboard();
        
        // Actualizar automáticamente cada 5 minutos
        setInterval(actualizarDashboardCompleto, 300000);
    }, 500);
});

/**
 * Manejar redimensionamiento de ventana
 */
window.addEventListener('resize', function() {
    if (window.innerWidth > 768) {
        closeSidebar();
    }
});

/**
 * Manejar tecla Escape para cerrar sidebar
 */
document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
        closeSidebar();
        
        // Cerrar notificaciones
        const notifications = document.querySelectorAll('.notification');
        notifications.forEach(notification => notification.remove());
        
        const notificationOverlay = document.querySelector('.notification-overlay');
        if (notificationOverlay) {
            notificationOverlay.classList.remove('active');
        }
    }
});

// =============================================================================
// FUNCIONES GLOBALES
// =============================================================================

// Hacer funciones disponibles globalmente
window.actualizarDashboardCompleto = actualizarDashboardCompleto;
window.cargarActividadReciente = cargarActividadReciente;
window.actualizarAlertas = actualizarAlertas;
window.seleccionarCliente = seleccionarCliente;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;

// Función para reinicializar
window.reiniciarDashboard = function() {
    console.log('🔄 Reinicializando dashboard...');
    isDashboardInitialized = false;
    dashboardState.clienteSeleccionado = null;
    initializeDashboard();
};

console.log('✅ Módulo dashboard cargado completamente');
