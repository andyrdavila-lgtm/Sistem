// static/js/inicio.js - MÓDULO DASHBOARD PRINCIPAL FINAL (VERSIÓN MEJORADA)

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
    clienteFiltro: 'all', // 'all' o ID específico
    isLoading: false,
    usuarioActual: null,
    esGeneralAdmin: false
};

// Control de inicialización
let isDashboardInitialized = false;

// =============================================================================
// FUNCIONES DE INICIALIZACIÓN
// =============================================================================

/**
 * Inicialización principal del dashboard
 */
async function initializeDashboard() {
    if (isDashboardInitialized) {
        console.log('✅ Dashboard ya inicializado');
        return;
    }

    console.log('🚀 Inicializando dashboard...');
    
    try {
        // Obtener información del usuario actual
        await obtenerUsuarioActual();
        
        setupDashboardEventListeners();
        configurarFechasPorDefecto();
        await loadDashboardData();
        isDashboardInitialized = true;
        console.log('✅ Dashboard inicializado correctamente');
    } catch (error) {
        console.error('❌ Error inicializando dashboard:', error);
        showNotification('Error al inicializar dashboard', 'error');
    }
}

/**
 * Obtener información del usuario actual desde el servidor
 */
async function obtenerUsuarioActual() {
    try {
        console.log('👤 Obteniendo información del usuario...');
        const response = await fetch('/api/current-user');
        
        if (response.ok) {
            const data = await response.json();
            dashboardState.usuarioActual = data.user;
            dashboardState.esGeneralAdmin = data.user.department === 'GeneralAdmin';
            
            console.log('✅ Usuario cargado:', {
                nombre: data.user.full_name,
                departamento: data.user.department,
                esGeneralAdmin: dashboardState.esGeneralAdmin
            });
            
            // Actualizar interfaz con nombre del usuario
            const userNameElement = document.querySelector('.user-name');
            if (userNameElement) {
                userNameElement.textContent = data.user.full_name;
            }
            
            // Actualizar posición
            const userPositionElement = document.querySelector('.user-position');
            if (userPositionElement && dashboardState.esGeneralAdmin) {
                userPositionElement.textContent = 'Administrador General';
            }
        } else {
            throw new Error('No se pudo obtener información del usuario');
        }
    } catch (error) {
        console.error('❌ Error obteniendo usuario:', error);
        // Usar datos de ejemplo para desarrollo
        dashboardState.usuarioActual = {
            id: 10,
            username: 'andy_rdavila',
            full_name: 'Andres',
            department: 'GeneralAdmin',
            client_id: null
        };
        dashboardState.esGeneralAdmin = true;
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
    
    // Crear selector de filtro de cliente si es General Admin
    if (dashboardState.esGeneralAdmin) {
        crearFiltroCliente();
    }
    
    console.log('✅ Event listeners del dashboard configurados');
}

/**
 * Crear selector de filtro por cliente para General Admin
 */
function crearFiltroCliente() {
    const dateFilters = document.querySelector('.date-filters');
    if (!dateFilters) return;
    
    // Crear contenedor para el filtro
    const filterGroup = document.createElement('div');
    filterGroup.className = 'filter-group';
    filterGroup.innerHTML = `
        <label for="client-filter">Filtrar por Cliente:</label>
        <select id="client-filter" class="client-select">
            <option value="all">Todos los Clientes</option>
        </select>
    `;
    
    // Insertar después de los filtros de fecha
    const filtersRow = dateFilters.querySelector('.filters-row');
    if (filtersRow) {
        filtersRow.insertBefore(filterGroup, filtersRow.querySelector('.update-btn'));
        
        // Agregar event listener
        const clientFilter = document.getElementById('client-filter');
        if (clientFilter) {
            clientFilter.addEventListener('change', function() {
                dashboardState.clienteFiltro = this.value;
                loadDashboardData();
            });
        }
    }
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
        
        if (dashboardState.esGeneralAdmin) {
            // Para General Admin: cargar todos los clientes que coinciden
            await cargarClientesGeneralAdmin();
            await cargarMetricasConsolidadas();
        } else {
            // Para usuario normal: cargar solo su cliente
            await cargarClienteUsuario();
            await cargarMetricasCliente();
        }
        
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
 * Cargar clientes para General Admin (coincidencia por owner_names)
 */
async function cargarClientesGeneralAdmin() {
    try {
        console.log('👑 Cargando clientes para General Admin...');
        
        // Obtener clientes donde owner_names coincide con el usuario actual
        const response = await fetch(`/api/clients/by-owner?owner_names=${encodeURIComponent(dashboardState.usuarioActual.full_name)}`);
        
        if (response.ok) {
            const data = await response.json();
            dashboardState.clientes = data.clients || [];
            console.log(`✅ Encontrados ${dashboardState.clientes.length} clientes`);
        } else {
            throw new Error('No se pudieron obtener los clientes');
        }
        
        // Actualizar selector de filtro
        actualizarSelectorClientes();
        
        // Si hay clientes, seleccionar el primero o el filtrado
        if (dashboardState.clientes.length > 0) {
            if (dashboardState.clienteFiltro === 'all') {
                dashboardState.clienteSeleccionado = null;
            } else {
                const clienteId = parseInt(dashboardState.clienteFiltro);
                dashboardState.clienteSeleccionado = dashboardState.clientes.find(c => c.id === clienteId) || null;
            }
        }
        
        renderClientesAsignados();
        
    } catch (error) {
        console.error('❌ Error cargando clientes General Admin:', error);
        // Datos de ejemplo para desarrollo
        dashboardState.clientes = [
            { 
                id: 1, 
                nombre: "Restaurante La Casona", 
                owner_names: dashboardState.usuarioActual?.full_name || "Andres",
                estado: "Activo", 
                modulos: 5,
                tipo: "Restaurante",
                total_usuarios: 3
            },
            { 
                id: 2, 
                nombre: "Café del Centro", 
                owner_names: dashboardState.usuarioActual?.full_name || "Andres",
                estado: "Activo", 
                modulos: 4,
                tipo: "Cafetería",
                total_usuarios: 2
            }
        ];
        actualizarSelectorClientes();
        renderClientesAsignados();
    }
}

/**
 * Actualizar selector de clientes en el filtro
 */
function actualizarSelectorClientes() {
    const clientFilter = document.getElementById('client-filter');
    if (!clientFilter) return;
    
    // Guardar selección actual
    const seleccionActual = clientFilter.value;
    
    // Limpiar opciones (excepto "Todos")
    while (clientFilter.options.length > 1) {
        clientFilter.remove(1);
    }
    
    // Agregar clientes
    dashboardState.clientes.forEach(cliente => {
        const option = document.createElement('option');
        option.value = cliente.id;
        option.textContent = cliente.nombre;
        clientFilter.appendChild(option);
    });
    
    // Restaurar selección si existe
    if (seleccionActual && dashboardState.clientes.some(c => c.id == seleccionActual)) {
        clientFilter.value = seleccionActual;
    }
    
    dashboardState.clienteFiltro = clientFilter.value;
}

/**
 * Cargar cliente para usuario normal
 */
async function cargarClienteUsuario() {
    try {
        console.log('👤 Cargando cliente del usuario...');
        
        const response = await fetch(`/api/clients/${dashboardState.usuarioActual.client_id}`);
        
        if (response.ok) {
            const data = await response.json();
            dashboardState.clientes = [data.client];
            dashboardState.clienteSeleccionado = data.client;
            console.log('✅ Cliente cargado:', data.client.nombre);
        } else {
            throw new Error('No se pudo obtener el cliente');
        }
        
        renderClientesAsignados();
        
    } catch (error) {
        console.error('❌ Error cargando cliente usuario:', error);
        // Datos de ejemplo
        dashboardState.clientes = [
            { 
                id: dashboardState.usuarioActual?.client_id || 3,
                nombre: "Mi Negocio", 
                estado: "Activo", 
                modulos: 5,
                tipo: "Restaurante",
                total_usuarios: 1
            }
        ];
        renderClientesAsignados();
    }
}

/**
 * Cargar métricas consolidadas para General Admin
 */
async function cargarMetricasConsolidadas() {
    try {
        console.log('📊 Cargando métricas consolidadas...');
        
        let metricasTotales = {
            ingresos: 0,
            ventasHoy: 0,
            pedidosActivos: 0,
            stockCritico: 0,
            satisfaccion: 0,
            rendimiento: 0,
            totalUsuarios: 0
        };
        
        let clientesAConsultar = [];
        
        if (dashboardState.clienteFiltro === 'all') {
            // Consultar métricas de todos los clientes
            clientesAConsultar = dashboardState.clientes;
        } else {
            // Consultar métricas del cliente específico
            const cliente = dashboardState.clientes.find(c => c.id == dashboardState.clienteFiltro);
            if (cliente) {
                clientesAConsultar = [cliente];
            }
        }
        
        // Obtener métricas para cada cliente
        for (const cliente of clientesAConsultar) {
            try {
                const response = await fetch(`/api/metrics/client/${cliente.id}?start=${dashboardState.fechaFiltros.inicio}&end=${dashboardState.fechaFiltros.fin}`);
                
                if (response.ok) {
                    const data = await response.json();
                    
                    // Sumar métricas
                    metricasTotales.ingresos += data.ingresos || 0;
                    metricasTotales.ventasHoy += data.ventasHoy || 0;
                    metricasTotales.pedidosActivos += data.pedidosActivos || 0;
                    metricasTotales.stockCritico += data.stockCritico || 0;
                    metricasTotales.satisfaccion += data.satisfaccion || 0;
                    metricasTotales.rendimiento += data.rendimiento || 0;
                    metricasTotales.totalUsuarios += data.totalUsuarios || 0;
                }
            } catch (e) {
                console.log(`⚠️ No se pudieron obtener métricas para ${cliente.nombre}`);
            }
        }
        
        // Calcular promedios
        const numClientes = clientesAConsultar.length || 1;
        dashboardState.metricas = {
            ingresos: metricasTotales.ingresos,
            ventasHoy: metricasTotales.ventasHoy,
            pedidosActivos: metricasTotales.pedidosActivos,
            stockCritico: metricasTotales.stockCritico,
            satisfaccion: Math.round(metricasTotales.satisfaccion / numClientes),
            rendimiento: Math.round(metricasTotales.rendimiento / numClientes),
            flujoCaja: metricasTotales.ingresos * 0.35,
            margenGanancia: 32,
            eficienciaOperativa: 78,
            rotacionInventario: 4.2
        };
        
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error cargando métricas consolidadas:', error);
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
 * Cargar métricas para cliente específico
 */
async function cargarMetricasCliente() {
    try {
        console.log('📊 Cargando métricas del cliente...');
        
        if (!dashboardState.clienteSeleccionado) return;
        
        const response = await fetch(`/api/metrics/client/${dashboardState.clienteSeleccionado.id}?start=${dashboardState.fechaFiltros.inicio}&end=${dashboardState.fechaFiltros.fin}`);
        
        if (response.ok) {
            const data = await response.json();
            dashboardState.metricas = {
                ingresos: data.ingresos || 0,
                ventasHoy: data.ventasHoy || 0,
                pedidosActivos: data.pedidosActivos || 0,
                stockCritico: data.stockCritico || 0,
                satisfaccion: data.satisfaccion || 0,
                rendimiento: data.rendimiento || 0,
                flujoCaja: (data.ingresos || 0) * 0.35,
                margenGanancia: 32,
                eficienciaOperativa: 78,
                rotacionInventario: 4.2
            };
        }
        
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error cargando métricas del cliente:', error);
        // Datos de ejemplo
        dashboardState.metricas = {
            ingresos: 12500,
            ventasHoy: 25,
            pedidosActivos: 8,
            stockCritico: 3,
            satisfaccion: 92,
            rendimiento: 85,
            flujoCaja: 4375,
            margenGanancia: 32,
            eficienciaOperativa: 78,
            rotacionInventario: 4.2
        };
        renderMetricasPrincipales();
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
        
        let metricasClave = {
            clientes: 0,
            productos: 0,
            transacciones: dashboardState.metricas.ventasHoy,
            tickets: 12
        };
        
        if (dashboardState.esGeneralAdmin) {
            // Para General Admin
            if (dashboardState.clienteFiltro === 'all') {
                metricasClave.clientes = dashboardState.clientes.length;
            } else {
                metricasClave.clientes = 1;
            }
            
            // Obtener total de productos de todos los clientes
            let totalProductos = 0;
            for (const cliente of dashboardState.clientes) {
                try {
                    const response = await fetch(`/api/products/client/${cliente.id}/count`);
                    if (response.ok) {
                        const data = await response.json();
                        totalProductos += data.count || 0;
                    }
                } catch (e) {
                    console.log(`⚠️ No se pudieron obtener productos de ${cliente.nombre}`);
                }
            }
            metricasClave.productos = totalProductos || 245;
            
        } else {
            // Para usuario normal
            metricasClave.clientes = 1;
            
            try {
                const response = await fetch(`/api/products/client/${dashboardState.usuarioActual.client_id}/count`);
                if (response.ok) {
                    const data = await response.json();
                    metricasClave.productos = data.count || 0;
                }
            } catch (e) {
                console.log('⚠️ No se pudieron obtener número de productos');
                metricasClave.productos = 120; // Valor por defecto
            }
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
        
        let actividades = [];
        
        if (dashboardState.esGeneralAdmin) {
            // Para General Admin: obtener actividad de todos los clientes
            const clientesIds = dashboardState.clienteFiltro === 'all' 
                ? dashboardState.clientes.map(c => c.id)
                : [parseInt(dashboardState.clienteFiltro)];
            
            for (const clienteId of clientesIds) {
                try {
                    const response = await fetch(`/api/activity/client/${clienteId}`);
                    if (response.ok) {
                        const data = await response.json();
                        actividades = actividades.concat(data.activities || []);
                    }
                } catch (e) {
                    console.log(`⚠️ No se pudo obtener actividad para cliente ${clienteId}`);
                }
            }
        } else {
            // Para usuario normal: obtener actividad de su cliente
            try {
                const response = await fetch(`/api/activity/client/${dashboardState.usuarioActual.client_id}`);
                if (response.ok) {
                    const data = await response.json();
                    actividades = data.activities || [];
                }
            } catch (e) {
                console.log('⚠️ No se pudo obtener actividad');
            }
        }
        
        // Limitar a 10 actividades más recientes
        actividades.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        dashboardState.actividadReciente = actividades.slice(0, 10).map(act => ({
            titulo: act.title,
            detalles: act.details,
            tiempo: formatTimeAgo(act.timestamp),
            icono: act.icon || 'fas fa-info-circle',
            color: act.type || 'info'
        }));
        
        // Si no hay actividades, usar datos de ejemplo
        if (dashboardState.actividadReciente.length === 0) {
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
                }
            ];
        }
        
        renderActividadReciente();
        
    } catch (error) {
        console.error('❌ Error cargando actividad reciente:', error);
        dashboardState.actividadReciente = [];
        renderActividadReciente();
    }
}

/**
 * Formatear tiempo transcurrido
 */
function formatTimeAgo(timestamp) {
    const now = new Date();
    const date = new Date(timestamp);
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Hace unos segundos';
    if (diffMins < 60) return `Hace ${diffMins} min`;
    if (diffHours < 24) return `Hace ${diffHours} horas`;
    return `Hace ${diffDays} días`;
}

/**
 * Cargar análisis de clientes
 */
async function cargarAnalisisClientes() {
    try {
        console.log('👤 Cargando análisis de clientes...');
        
        let datosAnalisis = {
            frecuenciaCompra: '0',
            valorTransaccion: '0',
            segmentosActivos: '0'
        };
        
        if (dashboardState.esGeneralAdmin) {
            // Para General Admin: análisis consolidado
            try {
                const response = await fetch('/api/analytics/consolidated');
                if (response.ok) {
                    const data = await response.json();
                    datosAnalisis = {
                        frecuenciaCompra: data.frecuencia_compra || '3.2',
                        valorTransaccion: data.valor_transaccion || '45.80',
                        segmentosActivos: data.segmentos_activos || '5'
                    };
                }
            } catch (e) {
                console.log('⚠️ No se pudieron obtener análisis consolidados');
                datosAnalisis = {
                    frecuenciaCompra: '3.2',
                    valorTransaccion: (dashboardState.metricas.ingresos / Math.max(dashboardState.metricas.ventasHoy, 1)).toFixed(2),
                    segmentosActivos: '5'
                };
            }
        } else {
            // Para usuario normal: análisis de su cliente
            try {
                const response = await fetch(`/api/analytics/client/${dashboardState.usuarioActual.client_id}`);
                if (response.ok) {
                    const data = await response.json();
                    datosAnalisis = {
                        frecuenciaCompra: data.frecuencia_compra || '2.8',
                        valorTransaccion: data.valor_transaccion || '38.50',
                        segmentosActivos: data.segmentos_activos || '3'
                    };
                }
            } catch (e) {
                console.log('⚠️ No se pudieron obtener análisis del cliente');
                datosAnalisis = {
                    frecuenciaCompra: '2.8',
                    valorTransaccion: (dashboardState.metricas.ingresos / Math.max(dashboardState.metricas.ventasHoy, 1)).toFixed(2),
                    segmentosActivos: '3'
                };
            }
        }
        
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
        
        const alertas = [];
        
        if (dashboardState.esGeneralAdmin) {
            // Alertas para General Admin
            if (dashboardState.clientes.length === 0) {
                alertas.push({
                    tipo: 'warning',
                    mensaje: 'No tienes clientes asignados',
                    icono: 'fas fa-users'
                });
            }
            
            // Verificar clientes inactivos
            const clientesInactivos = dashboardState.clientes.filter(c => c.estado === 'Inactivo');
            if (clientesInactivos.length > 0) {
                alertas.push({
                    tipo: 'error',
                    mensaje: `${clientesInactivos.length} cliente(s) inactivo(s)`,
                    icono: 'fas fa-exclamation-circle'
                });
            }
            
            // Verificar stock crítico consolidado
            if (dashboardState.metricas.stockCritico > 0) {
                alertas.push({
                    tipo: 'warning',
                    mensaje: `${dashboardState.metricas.stockCritico} productos con stock crítico en total`,
                    icono: 'fas fa-exclamation-triangle'
                });
            }
            
        } else {
            // Alertas para usuario normal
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
        }
        
        // Alertas generales
        alertas.push({
            tipo: 'info',
            mensaje: 'Sistema operativo normal',
            icono: 'fas fa-check-circle'
        });
        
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
        if (dashboardState.clienteSeleccionado && cliente.id === dashboardState.clienteSeleccionado.id) {
            div.classList.add('selected');
        }
        div.innerHTML = `
            <div class="cliente-nombre">${cliente.nombre}</div>
            <div class="cliente-estado">${cliente.estado}</div>
            <div class="cliente-modulos">${cliente.modulos} módulos</div>
            ${cliente.total_usuarios ? `<div class="cliente-usuarios">${cliente.total_usuarios} usuarios</div>` : ''}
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
    
    // Actualizar título según filtro
    const clientNameElement = document.querySelector('.client-name');
    if (clientNameElement) {
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                clientNameElement.textContent = `Panel General (${dashboardState.clientes.length} clientes)`;
            } else if (dashboardState.clienteSeleccionado) {
                clientNameElement.textContent = dashboardState.clienteSeleccionado.nombre;
            }
        } else if (dashboardState.clienteSeleccionado) {
            clientNameElement.textContent = dashboardState.clienteSeleccionado.nombre;
        }
    }
    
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
    
    // Actualizar filtro si es General Admin
    if (dashboardState.esGeneralAdmin) {
        const clientFilter = document.getElementById('client-filter');
        if (clientFilter) {
            clientFilter.value = cliente.id;
            dashboardState.clienteFiltro = cliente.id.toString();
        }
    }
    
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
    if (dashboardState.esGeneralAdmin) {
        loadDashboardData();
    } else {
        cargarMetricasCliente();
    }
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
