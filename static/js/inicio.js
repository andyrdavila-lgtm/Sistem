// static/js/inicio.js - MÓDULO DASHBOARD PRINCIPAL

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
    negocios: [],
    modulosActivos: [],
    fechaFiltros: {
        inicio: '',
        fin: ''
    }
};

// Control de inicialización
let isDashboardInitialized = false;

// Inicialización del dashboard
function initializeDashboard() {
    if (isDashboardInitialized) {
        console.log('✅ Dashboard ya inicializado');
        return;
    }

    console.log('🚀 Inicializando dashboard...');
    
    try {
        setupDashboardEventListeners();
        loadDashboardData();
        isDashboardInitialized = true;
        console.log('✅ Dashboard inicializado correctamente');
    } catch (error) {
        console.error('❌ Error inicializando dashboard:', error);
        showNotification('Error al inicializar dashboard', 'error');
    }
}

// Configurar event listeners del dashboard
function setupDashboardEventListeners() {
    console.log('🔧 Configurando event listeners del dashboard...');
    
    // Botón de actualizar
    const updateBtn = document.querySelector('.update-btn');
    if (updateBtn) {
        updateBtn.addEventListener('click', actualizarDashboardCompleto);
    }
    
    // Botón de actualizar actividad reciente
    const updateActivityBtn = document.querySelector('[onclick="cargarActividadReciente()"]');
    if (updateActivityBtn) {
        updateActivityBtn.addEventListener('click', cargarActividadReciente);
    }
    
    // Botón de actualizar alertas
    const updateAlertsBtn = document.querySelector('[onclick="actualizarAlertas()"]');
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
    
    // Toggle sidebar móvil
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

// Actualizar filtros de fecha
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

// Cargar todos los datos del dashboard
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
            cargarModulosActivos()
        ]);
        
        hideLoadingState();
        console.log('✅ Datos del dashboard cargados correctamente');
        
    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showNotification('Error al cargar datos del dashboard: ' + error.message, 'error');
        hideLoadingState();
    }
}

// =============================================
// FUNCIONES DE CARGA DE DATOS
// =============================================

// Cargar clientes asignados
async function cargarClientesAsignados() {
    try {
        console.log('👥 Cargando clientes asignados...');
        
        // Intentar desde API
        const response = await fetch('/api/clientes/asignados');
        if (response.ok) {
            const result = await response.json();
            dashboardState.clientes = result.clientes || [];
            renderClientesAsignados();
        } else {
            // Datos de ejemplo
            dashboardState.clientes = [
                { id: 1, nombre: "Restaurante La Casona", estado: "Activo", modulos: 5 },
                { id: 2, nombre: "Café del Centro", estado: "Activo", modulos: 4 },
                { id: 3, nombre: "Bar El Rincón", estado: "Inactivo", modulos: 3 },
                { id: 4, nombre: "Pizzería Napoli", estado: "Activo", modulos: 6 }
            ];
            renderClientesAsignados();
        }
        
    } catch (error) {
        console.error('Error cargando clientes:', error);
        dashboardState.clientes = [];
        renderClientesAsignados();
    }
}

// Cargar métricas principales
async function cargarMetricasPrincipales() {
    try {
        console.log('📊 Cargando métricas principales...');
        
        // Intentar desde API
        const response = await fetch('/api/dashboard/metricas-principales');
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                dashboardState.metricas = { ...dashboardState.metricas, ...result.metricas };
            }
        } else {
            // Calcular métricas desde otras APIs
            await calcularMetricasDesdeAPIs();
        }
        
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('Error cargando métricas principales:', error);
        await calcularMetricasDesdeAPIs();
        renderMetricasPrincipales();
    }
}

// Calcular métricas desde diferentes APIs
async function calcularMetricasDesdeAPIs() {
    try {
        console.log('🧮 Calculando métricas desde APIs...');
        
        // Obtener datos de ventas
        let ventasHoy = 0;
        let ingresos = 0;
        try {
            const ventasResponse = await fetch('/api/sales/stats');
            if (ventasResponse.ok) {
                const ventasData = await ventasResponse.json();
                ventasHoy = ventasData.stats?.totalSales || 0;
                ingresos = ventasData.stats?.todayRevenue || 0;
            }
        } catch (e) {
            console.log('No se pudieron obtener datos de ventas');
        }
        
        // Obtener datos de pedidos
        let pedidosActivos = 0;
        try {
            const pedidosResponse = await fetch('/api/orders?status=active');
            if (pedidosResponse.ok) {
                const pedidosData = await pedidosResponse.json();
                pedidosActivos = pedidosData.orders?.length || 0;
            }
        } catch (e) {
            console.log('No se pudieron obtener datos de pedidos');
        }
        
        // Obtener stock crítico
        let stockCritico = 0;
        try {
            const productosResponse = await fetch('/api/products');
            if (productosResponse.ok) {
                const productosData = await productosResponse.json();
                const productos = productosData.products || productosData || [];
                stockCritico = productos.filter(p => p.stock <= 5).length;
            }
        } catch (e) {
            console.log('No se pudieron obtener datos de productos');
        }
        
        // Actualizar métricas
        dashboardState.metricas = {
            ingresos: ingresos,
            ventasHoy: ventasHoy,
            pedidosActivos: pedidosActivos,
            stockCritico: stockCritico,
            satisfaccion: 94, // Placeholder
            rendimiento: 78,  // Placeholder
            flujoCaja: ingresos * 0.35, // Placeholder
            margenGanancia: 32, // Placeholder
            eficienciaOperativa: 78, // Placeholder
            rotacionInventario: 4.2 // Placeholder
        };
        
    } catch (error) {
        console.error('Error calculando métricas:', error);
    }
}

// Cargar métricas avanzadas
async function cargarMetricasAvanzadas() {
    try {
        console.log('📈 Cargando métricas avanzadas...');
        
        // Intentar desde API
        const response = await fetch('/api/dashboard/metricas-avanzadas');
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                dashboardState.metricas = { ...dashboardState.metricas, ...result.metricas };
            }
        }
        
        renderMetricasAvanzadas();
        
    } catch (error) {
        console.error('Error cargando métricas avanzadas:', error);
        renderMetricasAvanzadas();
    }
}

// Cargar actividad reciente
async function cargarActividadReciente() {
    try {
        console.log('🔄 Cargando actividad reciente...');
        
        // Intentar desde API
        const response = await fetch('/api/dashboard/actividad-reciente');
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                dashboardState.actividadReciente = result.actividad || [];
            } else {
                dashboardState.actividadReciente = generarActividadEjemplo();
            }
        } else {
            dashboardState.actividadReciente = generarActividadEjemplo();
        }
        
        renderActividadReciente();
        
    } catch (error) {
        console.error('Error cargando actividad reciente:', error);
        dashboardState.actividadReciente = generarActividadEjemplo();
        renderActividadReciente();
    }
}

// Cargar análisis de clientes
async function cargarAnalisisClientes() {
    try {
        console.log('👤 Cargando análisis de clientes...');
        
        // Intentar desde API
        const response = await fetch('/api/dashboard/analisis-clientes');
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                renderAnalisisClientes(result.datos);
            }
        }
        
        // Datos de ejemplo si la API falla
        const datosEjemplo = {
            frecuenciaCompra: '3.2',
            valorTransaccion: '42.50',
            segmentosActivos: '5'
        };
        renderAnalisisClientes(datosEjemplo);
        
    } catch (error) {
        console.error('Error cargando análisis de clientes:', error);
    }
}

// Actualizar alertas
async function actualizarAlertas() {
    try {
        console.log('🔔 Actualizando alertas...');
        
        // Intentar desde API
        const response = await fetch('/api/dashboard/alertas');
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                dashboardState.alertas = result.alertas || [];
            } else {
                dashboardState.alertas = generarAlertasEjemplo();
            }
        } else {
            dashboardState.alertas = generarAlertasEjemplo();
        }
        
        renderAlertas();
        
    } catch (error) {
        console.error('Error actualizando alertas:', error);
        dashboardState.alertas = generarAlertasEjemplo();
        renderAlertas();
    }
}

// Cargar módulos activos
async function cargarModulosActivos() {
    try {
        console.log('📦 Cargando módulos activos...');
        
        // Intentar desde API
        const response = await fetch('/api/dashboard/modulos-activos');
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                dashboardState.modulosActivos = result.modulos || [];
                renderModulosActivos();
            }
        } else {
            // Datos de ejemplo
            dashboardState.modulosActivos = [
                { id: 'ventas', nombre: 'Ventas', estado: 'active', icono: 'fas fa-shopping-cart' },
                { id: 'compras', nombre: 'Compras', estado: 'active', icono: 'fas fa-shopping-cart' },
                { id: 'contabilidad', nombre: 'Contabilidad', estado: 'active', icono: 'fas fa-calculator' },
                { id: 'productos', nombre: 'Productos', estado: 'active', icono: 'fas fa-boxes' }
            ];
            renderModulosActivos();
        }
        
    } catch (error) {
        console.error('Error cargando módulos activos:', error);
    }
}

// =============================================
// FUNCIONES DE RENDERIZADO
// =============================================

// Renderizar clientes asignados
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
        div.addEventListener('click', () => seleccionarCliente(cliente.id));
        lista.appendChild(div);
    });
}

// Renderizar métricas principales
function renderMetricasPrincipales() {
    const metricas = dashboardState.metricas;
    
    // Tarjetas principales
    const elementos = {
        'ingresos-totales': formatearMoneda(metricas.ingresos),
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
        'detalle-ingresos': `Ventas: ${formatearMoneda(metricas.ingresos * 0.75)} | Servicios: ${formatearMoneda(metricas.ingresos * 0.25)}`,
        'detalle-ventas': `Online: ${Math.floor(metricas.ventasHoy * 0.6)} | Presencial: ${Math.floor(metricas.ventasHoy * 0.4)}`,
        'detalle-pedidos': `Preparación: ${Math.floor(metricas.pedidosActivos * 0.6)} | Listos: ${Math.floor(metricas.pedidosActivos * 0.4)}`,
        'detalle-rendimiento': `Meta: ${formatearMoneda(metricas.ingresos * 1.2)} | Alcanzado: ${Math.floor((metricas.ingresos / (metricas.ingresos * 1.2)) * 100)}%`,
        'detalle-satisfaccion': `Reseñas: 42 | Rating: 4.7/5`,
        'detalle-stock': `${metricas.stockCritico} productos necesitan atención`,
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) elemento.textContent = valor;
    });
}

// Renderizar métricas avanzadas
function renderMetricasAvanzadas() {
    const metricas = dashboardState.metricas;
    
    const elementos = {
        'flujo-caja': formatearMoneda(metricas.flujoCaja),
        'margen-ganancia': `${metricas.margenGanancia}%`,
        'eficiencia-operativa': `${metricas.eficienciaOperativa}%`,
        'rotacion-inventario': `${metricas.rotacionInventario}x`,
        'trend-flujo-caja': '+15.3% vs mes anterior',
        'trend-margen': '+2.8% vs mes anterior',
        'trend-eficiencia': '+5.1% vs mes anterior',
        'trend-rotacion': '+0.7x vs mes anterior',
        'detalle-flujo-caja': `Entradas: ${formatearMoneda(metricas.flujoCaja * 1.5)} | Salidas: ${formatearMoneda(metricas.flujoCaja * 0.5)}`,
        'detalle-margen': `Ingresos: ${formatearMoneda(metricas.ingresos)} | Costos: ${formatearMoneda(metricas.ingresos * (1 - metricas.margenGanancia / 100))}`,
        'detalle-eficiencia': `Tiempo promedio: 18 min`,
        'detalle-rotacion': `Ventas: ${Math.floor(metricas.rotacionInventario * 1000)} | Stock: 1000`,
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) elemento.textContent = valor;
    });
}

// Renderizar actividad reciente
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

// Renderizar análisis de clientes
function renderAnalisisClientes(datos) {
    const elementos = {
        'frecuencia-compra': datos.frecuenciaCompra || '0',
        'valor-transaccion': datos.valorTransaccion ? `$${datos.valorTransaccion}` : '$0',
        'segmentacion-clientes': datos.segmentosActivos || '0'
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) elemento.textContent = valor;
    });
}

// Renderizar alertas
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

// Renderizar módulos activos (actualizar sidebar)
function renderModulosActivos() {
    const sidebarModulos = document.getElementById('sidebar-modulos-activos');
    if (!sidebarModulos) return;
    
    sidebarModulos.innerHTML = '';
    
    dashboardState.modulosActivos.forEach(modulo => {
        const item = document.createElement('div');
        item.className = `modulo-item ${modulo.estado}`;
        item.innerHTML = `
            <div class="modulo-icon">
                <i class="${modulo.icono}"></i>
            </div>
            <div class="modulo-nombre">${modulo.nombre}</div>
            <div class="modulo-estado-indicator ${modulo.estado}"></div>
        `;
        item.addEventListener('click', () => irAModulo(modulo.id));
        sidebarModulos.appendChild(item);
    });
}

// =============================================
// FUNCIONES AUXILIARES
// =============================================

// Generar actividad de ejemplo
function generarActividadEjemplo() {
    return [
        { 
            tipo: 'venta', 
            titulo: 'Nueva venta registrada', 
            detalles: 'Cliente: Café del Centro - Monto: $125.00', 
            tiempo: 'Hace 5 min', 
            icono: 'fas fa-shopping-cart', 
            color: 'success' 
        },
        { 
            tipo: 'pedido', 
            titulo: 'Pedido completado', 
            detalles: 'Pedido #2845 - Tiempo: 18 min', 
            tiempo: 'Hace 12 min', 
            icono: 'fas fa-utensils', 
            color: 'primary' 
        },
        { 
            tipo: 'alerta', 
            titulo: 'Stock bajo detectado', 
            detalles: 'Producto: Harina - Stock: 8 unidades', 
            tiempo: 'Hace 25 min', 
            icono: 'fas fa-exclamation-triangle', 
            color: 'warning' 
        },
        { 
            tipo: 'pago', 
            titulo: 'Pago procesado', 
            detalles: 'Proveedor: Distribuidora Central - Monto: $2,850.00', 
            tiempo: 'Hace 42 min', 
            icono: 'fas fa-dollar-sign', 
            color: 'info' 
        }
    ];
}

// Generar alertas de ejemplo
function generarAlertasEjemplo() {
    return [
        { 
            tipo: 'warning', 
            mensaje: '7 productos con stock crítico', 
            icono: 'fas fa-exclamation-triangle' 
        },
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
    ];
}

// Formatear moneda
function formatearMoneda(monto) {
    return new Intl.NumberFormat('es-EC', {
        style: 'currency',
        currency: 'USD'
    }).format(monto || 0);
}

// Mostrar estado de carga
function showLoadingState() {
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

function hideLoadingState() {
    const loading = document.querySelector('.loading-state');
    if (loading) loading.remove();
}

// =============================================
// FUNCIONES DE NAVEGACIÓN
// =============================================

// Seleccionar cliente
function seleccionarCliente(clienteId) {
    console.log('👤 Cliente seleccionado:', clienteId);
    
    // Actualizar UI
    const cliente = dashboardState.clientes.find(c => c.id === clienteId);
    if (cliente) {
        const clientNameElement = document.querySelector('.client-name');
        if (clientNameElement) {
            clientNameElement.textContent = cliente.nombre;
        }
        
        showNotification(`Cliente "${cliente.nombre}" seleccionado`, 'success');
        
        // Actualizar métricas para este cliente
        cargarMetricasPrincipales();
    }
}

// Ir a módulo
function irAModulo(moduloId) {
    console.log('📂 Navegando al módulo:', moduloId);
    
    // Redirigir al módulo correspondiente
    const rutas = {
        'ventas': '/ventas',
        'compras': '/compras',
        'contabilidad': '/contabilidad',
        'productos': '/productos',
        'menu-digital': '/menu',
        'recetas': '/recetas'
    };
    
    if (rutas[moduloId]) {
        window.location.href = rutas[moduloId];
    } else {
        showNotification(`Módulo ${moduloId} no disponible`, 'warning');
    }
}

// Cerrar sesión
function logout() {
    if (confirm('¿Está seguro de que desea cerrar sesión?')) {
        console.log('🚪 Cerrando sesión...');
        
        // Redirigir al login
        window.location.href = '/logout';
    }
}

// Sidebar móvil
function toggleSidebar() {
    const sidebar = document.getElementById('dashboardSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    
    if (sidebar && overlay) {
        sidebar.classList.toggle('mobile-open');
        overlay.classList.toggle('active');
    }
}

function closeSidebar() {
    const sidebar = document.getElementById('dashboardSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    
    if (sidebar && overlay) {
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('active');
    }
}

// Actualizar dashboard completo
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
            console.error('Error actualizando dashboard:', error);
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

// =============================================
// FUNCIONES DE NOTIFICACIÓN (de ventas.js)
// =============================================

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

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 DOM cargado, inicializando dashboard...');
    
    // Configurar fechas por defecto
    const hoy = new Date();
    const primerDiaMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    
    const startDate = document.getElementById('start-date');
    const endDate = document.getElementById('end-date');
    
    if (startDate) {
        startDate.value = primerDiaMes.toISOString().split('T')[0];
    }
    if (endDate) {
        endDate.value = hoy.toISOString().split('T')[0];
    }
    
    // Inicializar dashboard
    setTimeout(() => {
        initializeDashboard();
        
        // Actualizar automáticamente cada 5 minutos
        setInterval(actualizarDashboardCompleto, 300000);
    }, 500);
});

// Manejar redimensionamiento de ventana
window.addEventListener('resize', function() {
    if (window.innerWidth > 768) {
        closeSidebar();
    }
});

// Hacer funciones disponibles globalmente
window.actualizarDashboardCompleto = actualizarDashboardCompleto;
window.cargarActividadReciente = cargarActividadReciente;
window.actualizarAlertas = actualizarAlertas;
window.seleccionarCliente = seleccionarCliente;
window.irAModulo = irAModulo;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;

console.log('✅ Módulo dashboard cargado completamente');
