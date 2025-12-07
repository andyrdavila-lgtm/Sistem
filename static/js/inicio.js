// =============================================================================
// DASHBOARD COMPLETO - CONEXIÓN A APIS REALES
// =============================================================================

// =============================================================================
// CONFIGURACIÓN GLOBAL
// =============================================================================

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
        rotacionInventario: 0,
        transaccionesDia: 0,
        ticketsAbiertos: 0,
        totalProductos: 0,
        clientesActivos: 0
    },
    actividadReciente: [],
    alertas: [],
    fechaFiltros: {
        inicio: '',
        fin: ''
    },
    clienteSeleccionado: null,
    clienteFiltro: 'all',
    isLoading: false,
    usuarioActual: null,
    esGeneralAdmin: false,
    datosGrafica: []
};

// =============================================================================
// FUNCIONES DE INICIALIZACIÓN DEL DASHBOARD
// =============================================================================

async function initializeDashboard() {
    console.log('🚀 Inicializando dashboard CON DATOS REALES DE APIS...');
    
    try {
        await obtenerUsuarioActual();
        setupDashboardEventListeners();
        configurarFechasPorDefecto();
        await loadDashboardData();
        
        console.log('✅ Dashboard inicializado correctamente');
    } catch (error) {
        console.error('❌ Error inicializando dashboard:', error);
        showNotification('Error al inicializar dashboard', 'error');
    }
}

async function obtenerUsuarioActual() {
    try {
        console.log('🔍 Obteniendo usuario actual...');
        const response = await fetch('/api/dashboard/current-user');
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                dashboardState.usuarioActual = data.user;
                dashboardState.esGeneralAdmin = data.user.is_general_admin || false;
                
                console.log('✅ Usuario cargado desde API:', {
                    id: data.user.id,
                    nombre: data.user.full_name,
                    client_id: data.user.client_id,
                    esGeneralAdmin: dashboardState.esGeneralAdmin
                });
                
                // Actualizar UI
                const userNameElement = document.querySelector('.user-name');
                if (userNameElement) {
                    userNameElement.textContent = dashboardState.usuarioActual.full_name || 'Usuario';
                }
                
                const userPositionElement = document.querySelector('.user-position');
                if (userPositionElement) {
                    userPositionElement.textContent = dashboardState.esGeneralAdmin ? 'Administrador General' : 'Usuario';
                }
            }
        } else {
            throw new Error('Error al obtener usuario');
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo usuario:', error);
        showNotification('Error al obtener datos del usuario', 'error');
        dashboardState.usuarioActual = {
            id: 0,
            full_name: 'Usuario',
            client_id: 0,
            is_general_admin: false
        };
    }
}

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

function setupDashboardEventListeners() {
    const updateBtn = document.querySelector('.update-btn');
    if (updateBtn) {
        updateBtn.addEventListener('click', actualizarDashboardCompleto);
    }
    
    const startDate = document.getElementById('start-date');
    const endDate = document.getElementById('end-date');
    
    if (startDate) {
        startDate.addEventListener('change', updateDateFilters);
    }
    if (endDate) {
        endDate.addEventListener('change', updateDateFilters);
    }
    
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
    
    const logoutBtn = document.querySelector('.logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
}

function updateDateFilters() {
    const startDate = document.getElementById('start-date');
    const endDate = document.getElementById('end-date');
    
    if (startDate && endDate) {
        dashboardState.fechaFiltros = {
            inicio: startDate.value,
            fin: endDate.value
        };
        
        console.log('📅 Filtros de fecha actualizados:', dashboardState.fechaFiltros);
        loadDashboardData();
    }
}

// =============================================================================
// FUNCIONES PRINCIPALES DE CARGA DE DATOS DEL DASHBOARD
// =============================================================================

async function loadDashboardData() {
    try {
        console.log('📥 Cargando datos del dashboard desde APIs reales...');
        
        showLoadingState();
        
        // Cargar todos los datos en paralelo para mayor eficiencia
        await Promise.all([
            cargarMetricasReales(),
            cargarActividadReciente(),
            cargarAlertasReales(),
            cargarAnalisisClientes()
        ]);
        
        // Actualizar UI
        renderMetricasPrincipales();
        renderActividadReciente();
        renderAlertas();
        renderAnalisisClientesUI();
        
        hideLoadingState();
        console.log('✅ Datos del dashboard cargados correctamente');
        
    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showNotification('Error al cargar datos del dashboard', 'error');
        hideLoadingState();
    }
}

async function cargarMetricasReales() {
    try {
        console.log('📊 Cargando métricas reales...');
        
        const hoy = new Date().toISOString().split('T')[0];
        const metricas = {
            ingresos: 0,
            ventasHoy: 0,
            pedidosActivos: 0,
            stockCritico: 0,
            satisfaccion: 0,
            rendimiento: 0,
            flujoCaja: 0,
            margenGanancia: 0,
            eficienciaOperativa: 0,
            rotacionInventario: 0,
            transaccionesDia: 0,
            ticketsAbiertos: 0,
            totalProductos: 0,
            clientesActivos: 0
        };
        
        // 1. Obtener estadísticas de ventas
        try {
            const response = await fetch('/api/sales/stats');
            if (response.ok) {
                const data = await response.json();
                metricas.ingresos = data.total_sales || 0;
                metricas.ventasHoy = data.today_sales || 0;
                metricas.transaccionesDia = data.today_transactions || 0;
                metricas.rendimiento = data.growth_percentage || 0;
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron obtener estadísticas de ventas:', error);
        }
        
        // 2. Obtener órdenes activas (pending)
        try {
            const response = await fetch('/api/orders?status=pending');
            if (response.ok) {
                const data = await response.json();
                metricas.pedidosActivos = data.orders?.length || 0;
                metricas.ticketsAbiertos = data.orders?.length || 0;
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron obtener órdenes pendientes:', error);
        }
        
        // 3. Obtener productos con stock crítico
        try {
            const response = await fetch('/api/products');
            if (response.ok) {
                const data = await response.json();
                const productos = data.products || data || [];
                metricas.totalProductos = productos.length;
                
                // Calcular productos con stock crítico (stock <= low_stock_threshold)
                metricas.stockCritico = productos.filter(producto => {
                    const stock = parseInt(producto.stock) || 0;
                    const threshold = parseInt(producto.low_stock_threshold) || 5;
                    return stock <= threshold;
                }).length;
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron obtener productos:', error);
        }
        
        // 4. Obtener estadísticas contables
        try {
            const response = await fetch('/api/contabilidad/estadisticas');
            if (response.ok) {
                const data = await response.json();
                metricas.flujoCaja = data.flujo_caja || 0;
                metricas.margenGanancia = data.margen_ganancia || 0;
                metricas.eficienciaOperativa = data.eficiencia_operativa || 0;
                metricas.rotacionInventario = data.rotacion_inventario || 0;
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron obtener estadísticas contables:', error);
        }
        
        dashboardState.metricas = metricas;
        
        console.log('📊 Métricas cargadas:', {
            ingresos: metricas.ingresos,
            ventasHoy: metricas.ventasHoy,
            transacciones: metricas.transaccionesDia,
            stockCritico: metricas.stockCritico,
            totalProductos: metricas.totalProductos
        });
        
    } catch (error) {
        console.error('❌ Error cargando métricas:', error);
        throw error;
    }
}

async function cargarActividadReciente() {
    try {
        console.log('🔄 Cargando actividad reciente...');
        
        // Obtener últimas 10 órdenes
        const response = await fetch('/api/orders?limit=10&order_by=created_at&order=desc');
        
        if (response.ok) {
            const data = await response.json();
            const ordenes = data.orders || data || [];
            
            dashboardState.actividadReciente = ordenes.map(orden => ({
                type: "order",
                description: `Orden #${orden.order_number || orden.id} ${orden.status === 'sold' ? 'completada' : 'pendiente'}`,
                customer_name: orden.customer_name,
                total: orden.total,
                created_at: orden.created_at,
                status: orden.status
            }));
            
            console.log(`📋 ${ordenes.length} actividades cargadas`);
        } else {
            throw new Error('Error al obtener actividad reciente');
        }
        
    } catch (error) {
        console.error('❌ Error cargando actividad reciente:', error);
        dashboardState.actividadReciente = [];
    }
}

async function cargarAlertasReales() {
    try {
        console.log('🔔 Cargando alertas reales...');
        
        const alertas = [];
        
        // 1. Alerta de stock crítico
        try {
            const response = await fetch('/api/products');
            if (response.ok) {
                const data = await response.json();
                const productos = data.products || data || [];
                
                const productosCriticos = productos.filter(producto => {
                    const stock = parseInt(producto.stock) || 0;
                    const threshold = parseInt(producto.low_stock_threshold) || 5;
                    return stock <= threshold;
                });
                
                if (productosCriticos.length > 0) {
                    alertas.push({
                        tipo: 'warning',
                        mensaje: `${productosCriticos.length} productos con stock crítico`,
                        icono: 'fas fa-exclamation-triangle',
                        detalles: productosCriticos.map(p => p.name).join(', ')
                    });
                }
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron verificar productos críticos:', error);
        }
        
        // 2. Alerta de órdenes pendientes de pago
        try {
            const response = await fetch('/api/orders?payment_status=pending');
            if (response.ok) {
                const data = await response.json();
                const ordenesPendientes = data.orders || data || [];
                
                if (ordenesPendientes.length > 0) {
                    alertas.push({
                        tipo: 'warning',
                        mensaje: `${ordenesPendientes.length} órdenes pendientes de pago`,
                        icono: 'fas fa-clock'
                    });
                }
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron verificar órdenes pendientes:', error);
        }
        
        // 3. Alerta de sistema
        alertas.push({
            tipo: 'info',
            mensaje: 'Sistema conectado a APIs reales',
            icono: 'fas fa-check-circle'
        });
        
        dashboardState.alertas = alertas;
        console.log('🔔 Alertas cargadas:', alertas.length);
        
    } catch (error) {
        console.error('❌ Error cargando alertas:', error);
        dashboardState.alertas = [{
            tipo: 'info',
            mensaje: 'Cargando datos del sistema...',
            icono: 'fas fa-spinner fa-spin'
        }];
    }
}

async function cargarAnalisisClientes() {
    try {
        console.log('👤 Cargando análisis de clientes...');
        
        // Obtener datos de ventas para análisis
        const response = await fetch('/api/sales/stats');
        
        if (response.ok) {
            const data = await response.json();
            
            // Calcular métricas de análisis
            const frecuenciaCompra = data.average_frequency || "0.0";
            const valorTransaccion = data.average_transaction_value || "0.00";
            const segmentosActivos = data.active_segments || 0;
            
            dashboardState.metricas.satisfaccion = data.customer_satisfaction || 0;
            
            console.log('👤 Análisis de clientes:', {
                frecuenciaCompra,
                valorTransaccion,
                segmentosActivos
            });
        }
        
    } catch (error) {
        console.error('❌ Error cargando análisis de clientes:', error);
    }
}

// =============================================================================
// FUNCIONES DE RENDERIZADO DEL DASHBOARD
// =============================================================================

function renderMetricasPrincipales() {
    const m = dashboardState.metricas;
    
    console.log('🎨 Renderizando métricas principales:', m);
    
    // Actualizar elementos de métricas principales
    const elementos = {
        'ingresos-totales': `$${m.ingresos.toFixed(2)}`,
        'ventas-hoy': `$${m.ventasHoy.toFixed(2)}`,
        'pedidos-activos': m.pedidosActivos,
        'stock-critico': m.stockCritico,
        'satisfaccion-clientes': `${m.satisfaccion.toFixed(1)}%`,
        'rendimiento-mensual': `${m.rendimiento.toFixed(1)}%`,
        'trend-ingresos': m.rendimiento >= 0 ? `+${m.rendimiento.toFixed(1)}%` : `${m.rendimiento.toFixed(1)}%`,
        'trend-ventas': m.transaccionesDia > 0 ? `${m.transaccionesDia} transacciones hoy` : 'Sin ventas hoy',
        'trend-pedidos': m.pedidosActivos > 0 ? `${m.pedidosActivos} en preparación` : 'Sin pedidos activos',
        'trend-rendimiento': m.rendimiento >= 0 ? 'Rendimiento positivo' : 'Rendimiento por mejorar',
        'trend-satisfaccion': m.satisfaccion >= 80 ? 'Satisfacción alta' : 'Satisfacción normal',
        'detalle-ingresos': `Total ventas: $${m.ingresos.toFixed(2)}`,
        'detalle-ventas': `Transacciones: ${m.transaccionesDia}`,
        'detalle-pedidos': `Pendientes: ${m.ticketsAbiertos}`,
        'detalle-rendimiento': `Crecimiento: ${m.rendimiento.toFixed(1)}%`,
        'detalle-satisfaccion': `Valoración: ${m.satisfaccion.toFixed(1)}%`,
        'detalle-stock': `${m.stockCritico} de ${m.totalProductos} productos necesitan atención`,
        
        // Métricas avanzadas
        'flujo-caja': `$${m.flujoCaja.toFixed(2)}`,
        'margen-ganancia': `${m.margenGanancia.toFixed(1)}%`,
        'eficiencia-operativa': `${m.eficienciaOperativa.toFixed(1)}%`,
        'rotacion-inventario': `${m.rotacionInventario.toFixed(2)}x`,
        'trend-flujo-caja': m.flujoCaja > 0 ? 'Flujo positivo' : 'Sin flujo',
        'trend-margen': m.margenGanancia > 0 ? 'Margen positivo' : 'Sin margen',
        'trend-eficiencia': m.eficienciaOperativa > 0 ? 'Eficiencia normal' : 'Eficiencia baja',
        'trend-rotacion': m.rotacionInventario > 0 ? 'Rotación activa' : 'Sin rotación',
        'detalle-flujo-caja': `Total: $${m.flujoCaja.toFixed(2)}`,
        'detalle-margen': `Ingresos: $${m.ingresos.toFixed(2)}`,
        'detalle-eficiencia': 'Basado en operaciones',
        'detalle-rotacion': `Ventas: $${m.ingresos.toFixed(2)}`
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    });
}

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
        
        const icono = actividad.type === 'order' ? 'fas fa-shopping-cart' : 'fas fa-info-circle';
        const color = actividad.type === 'order' ? 'success' : 'info';
        const tiempo = actividad.created_at ? formatTimeAgo(actividad.created_at) : 'Reciente';
        
        item.innerHTML = `
            <div class="activity-icon ${color}">
                <i class="${icono}"></i>
            </div>
            <div class="activity-content">
                <div class="activity-title">${actividad.description || 'Actividad del sistema'}</div>
                <div class="activity-details">
                    ${actividad.customer_name ? `Cliente: ${actividad.customer_name}` : ''}
                    ${actividad.total ? ` - Monto: $${actividad.total}` : ''}
                </div>
                <div class="activity-time">${tiempo}</div>
            </div>
        `;
        contenedor.appendChild(item);
    });
}

function renderAnalisisClientesUI() {
    // Esta función podría actualizar elementos específicos de análisis de clientes
    // Por ahora, los valores se muestran en las métricas principales
}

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
        
        let contenido = `
            <i class="${alerta.icono}"></i>
            <div class="alert-content">
                <span class="alert-message">${alerta.mensaje}</span>
        `;
        
        if (alerta.detalles) {
            contenido += `<small class="alert-details">${alerta.detalles}</small>`;
        }
        
        contenido += `</div>`;
        item.innerHTML = contenido;
        contenedor.appendChild(item);
    });
}

// =============================================================================
// FUNCIONES DE UTILIDAD DEL DASHBOARD
// =============================================================================

function formatTimeAgo(timestamp) {
    if (!timestamp) return 'Hace un momento';
    
    const now = new Date();
    const date = new Date(timestamp);
    const diffMs = now - date;
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffSecs < 60) return 'Hace unos segundos';
    if (diffMins < 60) return `Hace ${diffMins} min`;
    if (diffHours < 24) return `Hace ${diffHours} horas`;
    if (diffDays < 7) return `Hace ${diffDays} días`;
    return `Hace ${Math.floor(diffDays / 7)} semanas`;
}

function showLoadingState() {
    dashboardState.isLoading = true;
    const content = document.querySelector('.dashboard-content');
    if (content && !content.querySelector('.loading-state')) {
        const loading = document.createElement('div');
        loading.className = 'loading-state';
        loading.innerHTML = `
            <i class="fas fa-spinner fa-spin"></i>
            <p>Cargando datos desde servidor...</p>
        `;
        content.appendChild(loading);
    }
}

function hideLoadingState() {
    dashboardState.isLoading = false;
    const loading = document.querySelector('.loading-state');
    if (loading) loading.remove();
}

function logout() {
    if (confirm('¿Está seguro de que desea cerrar sesión?')) {
        window.location.href = '/logout';
    }
}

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

async function actualizarDashboardCompleto() {
    console.log('🔄 Actualizando dashboard completo...');
    
    const botonActualizar = document.querySelector('.update-btn');
    if (botonActualizar) {
        const iconoOriginal = botonActualizar.innerHTML;
        botonActualizar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Actualizando...';
        botonActualizar.disabled = true;
        
        try {
            await loadDashboardData();
            showNotification('✅ Dashboard actualizado', 'success');
        } catch (error) {
            console.error('❌ Error actualizando dashboard:', error);
            showNotification('❌ Error al actualizar el dashboard', 'error');
        } finally {
            botonActualizar.innerHTML = iconoOriginal;
            botonActualizar.disabled = false;
        }
    } else {
        await loadDashboardData();
    }
}

function showNotification(message, type = 'info') {
    console.log(`📢 [${type.toUpperCase()}] ${message}`);
    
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

// =============================================================================
// MÓDULO DE CONTABILIDAD - FUNCIONES CON APIS REALES
// =============================================================================

/**
 * Obtener valor real del inventario desde API de productos
 */
window.obtenerValorInventarioReal = async function() {
    try {
        console.log('📦 Calculando valor real del inventario...');
        const response = await fetch('/api/products');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }

        const data = await response.json();
        const productos = data.products || data || [];
        
        let valorTotal = 0;
        productos.forEach(producto => {
            const stock = parseInt(producto.stock) || 0;
            const precio = parseFloat(producto.price) || 0;
            valorTotal += stock * precio;
        });

        console.log(`💰 Valor total del inventario: $${valorTotal}`);
        return valorTotal;
        
    } catch (error) {
        console.error('Error calculando valor inventario:', error);
        return 0;
    }
};

/**
 * Obtener datos reales de caja, bancos y cuentas por pagar desde compras
 */
window.obtenerDatosCajaBancos = async function() {
    try {
        console.log('🏦 Cargando datos de caja, bancos y cuentas por pagar...');
        
        let caja = 0;
        let banco = 0;
        let cuentasPorCobrar = 0;
        let cuentasPorPagar = 0;
        let egresosMes = 0;

        // Obtener movimientos contables
        try {
            const response = await fetch('/api/contabilidad/movimientos');
            if (response.ok) {
                const data = await response.json();
                const movimientos = data.movimientos || [];
                
                // Calcular saldos de caja (cuenta 110101) y banco (110102)
                movimientos.forEach(mov => {
                    const monto = parseFloat(mov.monto) || 0;
                    
                    // Caja (debe ser cuenta 110101)
                    if (mov.cuenta_debito === '110101') {
                        caja += monto;
                    }
                    if (mov.cuenta_credito === '110101') {
                        caja -= monto;
                    }
                    
                    // Banco (debe ser cuenta 110102)
                    if (mov.cuenta_debito === '110102') {
                        banco += monto;
                    }
                    if (mov.cuenta_credito === '110102') {
                        banco -= monto;
                    }
                    
                    // Cuentas por cobrar (cuenta 1102)
                    if (mov.cuenta_debito === '1102') {
                        cuentasPorCobrar += monto;
                    }
                });
            }
        } catch (error) {
            console.log('⚠️ No se pudieron cargar movimientos contables');
        }

        // Obtener órdenes de compra para calcular cuentas por pagar
        try {
            const responseCompras = await fetch('/api/compras/ordenes');
            if (responseCompras.ok) {
                const dataCompras = await responseCompras.json();
                const ordenes = dataCompras.ordenes || [];
                
                // Calcular cuentas por pagar (estado diferente a 'pagado')
                const ordenesPorPagar = ordenes.filter(orden => 
                    orden.estado !== 'pagado' && 
                    orden.estado !== 'cancelado'
                );
                cuentasPorPagar = ordenesPorPagar.reduce((total, orden) => 
                    total + parseFloat(orden.total || 0), 0
                );

                // Calcular egresos del mes
                const mesActual = new Date().getMonth();
                const añoActual = new Date().getFullYear();
                
                const ordenesPagadasMes = ordenes.filter(orden => {
                    if (orden.estado !== 'pagado') return false;
                    
                    if (orden.fecha) {
                        const fechaOrden = new Date(orden.fecha);
                        return fechaOrden.getMonth() === mesActual && 
                               fechaOrden.getFullYear() === añoActual;
                    }
                    return false;
                });
                
                egresosMes = ordenesPagadasMes.reduce((total, orden) => 
                    total + parseFloat(orden.total || 0), 0
                );
            }
        } catch (comprasError) {
            console.log('⚠️ No se pudieron cargar datos de compras:', comprasError.message);
        }

        return {
            caja: caja,
            banco: banco,
            cuentasPorCobrar: cuentasPorCobrar,
            cuentasPorPagar: cuentasPorPagar,
            egresosMes: egresosMes
        };
        
    } catch (error) {
        console.error('Error cargando datos caja/bancos:', error);
        return { 
            caja: 0, 
            banco: 0, 
            cuentasPorCobrar: 0, 
            cuentasPorPagar: 0,
            egresosMes: 0 
        };
    }
};

/**
 * Obtener órdenes vendidas desde la API
 */
window.obtenerOrdenesVendidas = async function() {
    try {
        console.log('📋 Obteniendo órdenes vendidas...');
        
        const response = await fetch('/api/orders?status=sold');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }

        const data = await response.json();
        const ordenes = data.orders || data || [];
        
        // Filtrar solo órdenes vendidas con total > 0
        const ordenesVendidas = ordenes.filter(orden => 
            orden.status === 'sold' && 
            parseFloat(orden.total) > 0
        );

        console.log(`📊 Encontradas ${ordenesVendidas.length} órdenes vendidas`);
        return ordenesVendidas;
        
    } catch (error) {
        console.error('Error obteniendo órdenes vendidas:', error);
        return [];
    }
};

/**
 * Obtener total real de ventas
 */
window.obtenerTotalVentasReal = async function() {
    try {
        console.log('🛒 Calculando total real de ventas...');
        
        // Usar estadísticas de ventas si están disponibles
        try {
            const response = await fetch('/api/sales/stats');
            if (response.ok) {
                const data = await response.json();
                return {
                    total: data.total_sales || 0,
                    desdeOrdenes: data.total_sales || 0,
                    desdeContabilidad: 0
                };
            }
        } catch (e) {
            console.log('No se pudieron obtener ventas desde stats');
        }
        
        // Si no hay stats, usar órdenes vendidas
        const ordenes = await window.obtenerOrdenesVendidas();
        const totalVentas = ordenes.reduce((sum, orden) => sum + parseFloat(orden.total || 0), 0);
        
        console.log(`💰 Total ventas: $${totalVentas}`);
        
        return {
            total: totalVentas,
            desdeOrdenes: totalVentas,
            desdeContabilidad: 0
        };
        
    } catch (error) {
        console.error('Error calculando total ventas:', error);
        return { total: 0, desdeOrdenes: 0, desdeContabilidad: 0 };
    }
};

/**
 * Obtener datos para la gráfica de contabilidad
 */
window.obtenerDatosParaGrafica = async function() {
    try {
        console.log('📊 Obteniendo datos para gráfica de contabilidad...');
        
        const [valorInventario, datosVentas, datosCaja] = await Promise.all([
            window.obtenerValorInventarioReal(),
            window.obtenerTotalVentasReal(),
            window.obtenerDatosCajaBancos()
        ]);

        return {
            ventas: datosVentas.total || 0,
            inventario: valorInventario || 0,
            caja: datosCaja.caja || 0,
            banco: datosCaja.banco || 0,
            cuentasPorPagar: datosCaja.cuentasPorPagar || 0,
            egresosMes: datosCaja.egresosMes || 0
        };
        
    } catch (error) {
        console.error('Error obteniendo datos para gráfica:', error);
        return { 
            ventas: 0, 
            inventario: 0, 
            caja: 0, 
            banco: 0,
            cuentasPorPagar: 0,
            egresosMes: 0
        };
    }
};

// =============================================================================
// FUNCIONES GLOBALES Y EVENTOS
// =============================================================================

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 DOM cargado, inicializando dashboard con APIs reales...');
    
    setTimeout(() => {
        initializeDashboard();
        
        // Actualizar automáticamente cada 2 minutos
        setInterval(actualizarDashboardCompleto, 120000);
    }, 500);
});

window.addEventListener('resize', function() {
    if (window.innerWidth > 768) {
        closeSidebar();
    }
});

// =============================================================================
// FUNCIONES GLOBALES PARA ACCESO DESDE HTML
// =============================================================================

window.actualizarDashboardCompleto = actualizarDashboardCompleto;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;

console.log('✅ Dashboard completo cargado - Usando solo APIs reales');

// =============================================================================
// ESTILOS CSS ADICIONALES
// =============================================================================

const estilosCSS = document.createElement('style');
estilosCSS.textContent = `
    .loading-state {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(255, 255, 255, 0.9);
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        z-index: 9999;
        font-size: 18px;
        color: #333;
    }
    
    .loading-state i {
        font-size: 48px;
        margin-bottom: 20px;
        color: #4CAF50;
    }
    
    .notification-container {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        max-width: 400px;
    }
    
    .notification {
        padding: 15px 20px;
        margin-bottom: 10px;
        border-radius: 8px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        animation: slideIn 0.3s ease;
    }
    
    .notification-success {
        background: #d4edda;
        color: #155724;
        border-left: 4px solid #28a745;
    }
    
    .notification-error {
        background: #f8d7da;
        color: #721c24;
        border-left: 4px solid #dc3545;
    }
    
    .notification-warning {
        background: #fff3cd;
        color: #856404;
        border-left: 4px solid #ffc107;
    }
    
    .notification-info {
        background: #d1ecf1;
        color: #0c5460;
        border-left: 4px solid #17a2b8;
    }
    
    .notification-content {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    
    .notification-close {
        background: none;
        border: none;
        cursor: pointer;
        color: inherit;
        opacity: 0.7;
        transition: opacity 0.2s;
    }
    
    .notification-close:hover {
        opacity: 1;
    }
    
    .alert-item {
        display: flex;
        align-items: flex-start;
        padding: 12px 15px;
        border-radius: 8px;
        margin-bottom: 10px;
        font-size: 14px;
        transition: all 0.3s ease;
    }
    
    .alert-item i {
        margin-right: 10px;
        font-size: 16px;
        margin-top: 2px;
    }
    
    .alert-content {
        flex: 1;
    }
    
    .alert-message {
        display: block;
        font-weight: 500;
        margin-bottom: 3px;
    }
    
    .alert-details {
        display: block;
        color: rgba(0, 0, 0, 0.6);
        font-size: 12px;
        line-height: 1.3;
    }
    
    .alert-item.warning {
        background-color: rgba(255, 193, 7, 0.15);
        border-left: 4px solid #ffc107;
        color: #856404;
    }
    
    .alert-item.warning i {
        color: #ffc107;
    }
    
    .alert-item.info {
        background-color: rgba(23, 162, 184, 0.15);
        border-left: 4px solid #17a2b8;
        color: #0c5460;
    }
    
    .alert-item.info i {
        color: #17a2b8;
    }
    
    .alert-item.success {
        background-color: rgba(40, 167, 69, 0.15);
        border-left: 4px solid #28a745;
        color: #155724;
    }
    
    .alert-item.success i {
        color: #28a745;
    }
    
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @media (max-width: 768px) {
        .notification-container {
            left: 20px;
            right: 20px;
            max-width: none;
        }
    }
`;

document.head.appendChild(estilosCSS);
