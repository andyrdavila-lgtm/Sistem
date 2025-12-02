// static/js/inicio.js - MÓDULO DASHBOARD PRINCIPAL FINAL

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
        satisfaccion: 94,
        rendimiento: 78,
        flujoCaja: 0,
        margenGanancia: 32,
        eficienciaOperativa: 78,
        rotacionInventario: 4.2
    },
    actividadReciente: [],
    alertas: [],
    fechaFiltros: {
        inicio: '',
        fin: ''
    },
    clienteSeleccionado: null,
    isLoading: false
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
        
        // Cargar datos secuencialmente para evitar errores
        await cargarClientesAsignados();
        await cargarMetricasPrincipales();
        await cargarMetricasAvanzadas();
        await cargarMetricasClave();
        await cargarActividadReciente();
        await cargarAnalisisClientes();
        await actualizarAlertas();
        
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
        
        // Datos de ejemplo
        const clientesEjemplo = [
            { 
                id: 1, 
                nombre: "Restaurante La Casona", 
                estado: "Activo", 
                modulos: 5,
                tipo: "Restaurante"
            },
            { 
                id: 2, 
                nombre: "Café del Centro", 
                estado: "Activo", 
                modulos: 4,
                tipo: "Cafetería"
            },
            { 
                id: 3, 
                nombre: "Bar El Rincón", 
                estado: "Inactivo", 
                modulos: 3,
                tipo: "Bar"
            },
            { 
                id: 4, 
                nombre: "Pizzería Napoli", 
                estado: "Activo", 
                modulos: 6,
                tipo: "Pizzería"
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
 * Cargar métricas principales
 */
async function cargarMetricasPrincipales() {
    try {
        console.log('📊 Cargando métricas principales...');
        
        // Obtener datos reales de APIs
        await obtenerDatosRealesDeAPIs();
        
        // Renderizar las métricas
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error cargando métricas principales:', error);
        // Usar datos de ejemplo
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
        renderMetricasPrincipales();
    }
}

/**
 * Obtener datos reales de APIs
 */
async function obtenerDatosRealesDeAPIs() {
    try {
        console.log('🔄 Obteniendo datos reales de APIs...');
        
        // Intentar obtener datos de ventas
        try {
            const response = await fetch('/api/sales/stats');
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.stats) {
                    dashboardState.metricas.ventasHoy = data.stats.totalSales || 0;
                    dashboardState.metricas.ingresos = data.stats.todayRevenue || 0;
                    dashboardState.metricas.pedidosActivos = data.stats.activeOrders || 0;
                }
            }
        } catch (e) {
            console.log('⚠️ No se pudieron obtener datos de ventas');
        }
        
        // Intentar obtener datos de productos
        try {
            const response = await fetch('/api/products');
            if (response.ok) {
                const data = await response.json();
                const productos = data.products || data || [];
                // Contar productos con stock bajo (<= 5)
                dashboardState.metricas.stockCritico = productos.filter(p => {
                    const stock = parseInt(p.stock) || 0;
                    return stock > 0 && stock <= 5;
                }).length;
            }
        } catch (e) {
            console.log('⚠️ No se pudieron obtener datos de productos');
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo datos reales:', error);
        throw error;
    }
}

/**
 * Cargar métricas avanzadas
 */
async function cargarMetricasAvanzadas() {
    try {
        console.log('📈 Cargando métricas avanzadas...');
        
        // Calcular métricas avanzadas basadas en las principales
        dashboardState.metricas.flujoCaja = dashboardState.metricas.ingresos * 0.35;
        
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
            clientes: dashboardState.clientes.filter(c => c.estado === 'Activo').length,
            productos: 0,
            transacciones: dashboardState.metricas.ventasHoy,
            tickets: 12
        };
        
        // Intentar obtener número real de productos
        try {
            const response = await fetch('/api/products');
            if (response.ok) {
                const data = await response.json();
                const productos = data.products || data || [];
                metricasClave.productos = productos.length;
            }
        } catch (e) {
            console.log('⚠️ No se pudieron obtener número de productos');
            metricasClave.productos = 245; // Valor por defecto
        }
        
        renderMetricasClave(metricasClave);
        
    } catch (error) {
        console.error('❌ Error cargando métricas clave:', error);
        renderMetricasClave({
            clientes: 4,
            productos: 245,
            transacciones: 42,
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
        
        // Generar actividad de ejemplo
        dashboardState.actividadReciente = [
            { 
                titulo: 'Nueva venta registrada', 
                detalles: 'Cliente: Café del Centro - Monto: $125.00', 
                tiempo: 'Hace 5 min', 
                icono: 'fas fa-shopping-cart', 
                color: 'success' 
            },
            { 
                titulo: 'Pedido completado', 
                detalles: 'Pedido #2845 - Tiempo: 18 min', 
                tiempo: 'Hace 12 min', 
                icono: 'fas fa-utensils', 
                color: 'primary' 
            },
            { 
                titulo: 'Stock bajo detectado', 
                detalles: 'Producto: Harina - Stock: 8 unidades', 
                tiempo: 'Hace 25 min', 
                icono: 'fas fa-exclamation-triangle', 
                color: 'warning' 
            },
            { 
                titulo: 'Pago procesado', 
                detalles: 'Proveedor: Distribuidora Central - Monto: $2,850.00', 
                tiempo: 'Hace 42 min', 
                icono: 'fas fa-dollar-sign', 
                color: 'info' 
            }
        ];
        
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
            valorTransaccion: (dashboardState.metricas.ingresos / Math.max(dashboardState.metricas.ventasHoy, 1)).toFixed(2),
            segmentosActivos: '5'
        };
        
        renderAnalisisClientes(datosAnalisis);
        
    } catch (error) {
        console.error('❌ Error cargando análisis de clientes:', error);
    }
}

/**
 * Actualizar alertas
 */
async function actualizarAlertas() {
    try {
        console.log('🔔 Actualizando alertas...');
        
        // Generar alertas basadas en métricas
        const alertas = [];
        
        if (dashboardState.metricas.stockCritico > 0) {
            alertas.push({
                tipo: 'warning',
                mensaje: `${dashboardState.metricas.stockCritico} productos con stock crítico`,
                icono: 'fas fa-exclamation-triangle'
            });
        }
        
        if (dashboardState.metricas.pedidosActivos > 10) {
            alertas.push({
                tipo: 'info',
                mensaje: `${dashboardState.metricas.pedidosActivos} pedidos activos`,
                icono: 'fas fa-utensils'
            });
        }
        
        // Alertas fijas de ejemplo
        alertas.push(
            {
                tipo: 'error',
                mensaje: '3 facturas pendientes de pago',
                icono: 'fas fa-file-invoice-dollar'
            },
            {
                tipo: 'info',
                mensaje: 'Actualización del sistema disponible',
                icono: 'fas fa-sync'
            }
        );
        
        dashboardState.alertas = alertas;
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
 * Renderizar clientes asignados
 */
function renderClientesAsignados() {
    const lista = document.getElementById('clientes-lista');
    if (!lista) return;
    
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
    
    // Actualizar elementos si existen
    const elementos = {
        'ingresos-totales': `$${metricas.ingresos.toLocaleString()}`,
        'ventas-hoy': metricas.ventasHoy,
        'pedidos-activos': metricas.pedidosActivos,
        'stock-critico': metricas.stockCritico,
        'satisfaccion-clientes': `${metricas.satisfaccion}%`,
        'rendimiento-mensual': `${metricas.rendimiento}%`,
        'trend-ingresos': '+12.5% vs mes anterior',
        'trend-ventas': '+8.2% vs ayer',
        'trend-pedidos': '-5.3% vs semana anterior',
        'trend-rendimiento': '+2.1% vs mes anterior',
        'trend-satisfaccion': '+1.8% vs mes anterior',
        'detalle-ingresos': `Ventas: $${(metricas.ingresos * 0.75).toLocaleString()} | Servicios: $${(metricas.ingresos * 0.25).toLocaleString()}`,
        'detalle-ventas': `Online: ${Math.floor(metricas.ventasHoy * 0.6)} | Presencial: ${Math.floor(metricas.ventasHoy * 0.4)}`,
        'detalle-pedidos': `Preparación: ${Math.floor(metricas.pedidosActivos * 0.6)} | Listos: ${Math.floor(metricas.pedidosActivos * 0.4)}`,
        'detalle-rendimiento': `Meta: $${(metricas.ingresos * 1.2).toLocaleString()} | Alcanzado: ${Math.floor((metricas.ingresos / (metricas.ingresos * 1.2)) * 100)}%`,
        'detalle-satisfaccion': 'Reseñas: 42 | Rating: 4.7/5',
        'detalle-stock': `${metricas.stockCritico} productos necesitan atención`
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    });
}

/**
 * Renderizar métricas avanzadas
 */
function renderMetricasAvanzadas() {
    const metricas = dashboardState.metricas;
    
    const elementos = {
        'flujo-caja': `$${metricas.flujoCaja.toLocaleString()}`,
        'margen-ganancia': `${metricas.margenGanancia}%`,
        'eficiencia-operativa': `${metricas.eficienciaOperativa}%`,
        'rotacion-inventario': `${metricas.rotacionInventario}x`,
        'trend-flujo-caja': '+15.3% vs mes anterior',
        'trend-margen': '+2.8% vs mes anterior',
        'trend-eficiencia': '+5.1% vs mes anterior',
        'trend-rotacion': '+0.7x vs mes anterior',
        'detalle-flujo-caja': `Entradas: $${(metricas.flujoCaja * 1.5).toLocaleString()} | Salidas: $${(metricas.flujoCaja * 0.5).toLocaleString()}`,
        'detalle-margen': `Ingresos: $${metricas.ingresos.toLocaleString()} | Costos: $${(metricas.ingresos * (1 - metricas.margenGanancia / 100)).toLocaleString()}`,
        'detalle-eficiencia': 'Tiempo promedio: 18 min',
        'detalle-rotacion': `Ventas: ${Math.floor(metricas.rotacionInventario * 1000)} | Stock: 1000`
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    });
}

/**
 * Renderizar métricas clave
 */
function renderMetricasClave(metricas) {
    const elementos = {
        'metric-clientes': metricas.clientes,
        'metric-productos': metricas.productos,
        'metric-transacciones': metricas.transacciones,
        'metric-tickets': metricas.tickets
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    });
}

/**
 * Renderizar actividad reciente
 */
function renderActividadReciente() {
    const contenedor = document.getElementById('actividad-reciente');
    if (!contenedor) return;
    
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
            <div class="activity-icon ${actividad.color}">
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
    const elementos = {
        'frecuencia-compra': datos.frecuenciaCompra,
        'valor-transaccion': `$${datos.valorTransaccion}`,
        'segmentacion-clientes': datos.segmentosActivos
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    });
}

/**
 * Renderizar alertas
 */
function renderAlertas() {
    const contenedor = document.getElementById('system-alerts');
    if (!contenedor) return;
    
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
// FUNCIONES DE UTILIDAD
// =============================================================================

/**
 * Mostrar estado de carga
 */
function showLoadingState() {
    if (dashboardState.isLoading) return;
    
    dashboardState.isLoading = true;
    const content = document.querySelector('.dashboard-content');
    if (content && !content.querySelector('.loading-state')) {
        const loading = document.createElement('div');
        loading.className = 'loading-state';
        loading.innerHTML = `
            <i class="fas fa-spinner fa-spin"></i>
            <p>Cargando dashboard...</p>
        `;
        content.appendChild(loading);
    }
}

/**
 * Ocultar estado de carga
 */
function hideLoadingState() {
    dashboardState.isLoading = false;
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
    
    // Actualizar nombre del cliente en la barra superior
    const clientNameElement = document.querySelector('.client-name');
    if (clientNameElement) {
        clientNameElement.textContent = cliente.nombre;
    }
    
    // Resaltar cliente seleccionado
    const clienteItems = document.querySelectorAll('.cliente-item');
    clienteItems.forEach(item => {
        item.classList.remove('selected');
    });
    
    event.currentTarget.classList.add('selected');
    
    showNotification(`Cliente "${cliente.nombre}" seleccionado`, 'success');
    
    // Actualizar métricas para este cliente
    cargarMetricasPrincipales();
}

/**
 * Cerrar sesión
 */
function logout() {
    if (confirm('¿Está seguro de que desea cerrar sesión?')) {
        console.log('🚪 Cerrando sesión...');
        showNotification('Cerrando sesión...', 'info');
        
        // Simular redirección
        setTimeout(() => {
            window.location.href = '/logout';
        }, 1000);
    }
}

/**
 * Alternar sidebar móvil
 */
function toggleSidebar() {
    const sidebar = document.getElementById('dashboardSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    
    if (sidebar && overlay) {
        sidebar.classList.toggle('mobile-open');
        overlay.classList.toggle('active');
    }
}

/**
 * Cerrar sidebar móvil
 */
function closeSidebar() {
    const sidebar = document.getElementById('dashboardSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    
    if (sidebar && overlay) {
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('active');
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
        botonActualizar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Actualizando...';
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
    `;

    notificationContainer.appendChild(notification);

    // Auto-remover después de 5 segundos
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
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
// INICIALIZACIÓN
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

console.log('✅ Módulo dashboard cargado completamente');
