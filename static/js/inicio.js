// static/js/inicio.js - VERSIÓN FINAL SOLO CON DATOS REALES

// =============================================================================
// CONFIGURACIÓN Y ESTADO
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
// FUNCIONES DE INICIALIZACIÓN
// =============================================================================

async function initializeDashboard() {
    console.log('🚀 Inicializando dashboard...');
    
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
            }
        }
        
        if (!dashboardState.usuarioActual) {
            console.warn('⚠️ No se pudo cargar usuario desde API');
        }
        
        // Actualizar UI
        const userNameElement = document.querySelector('.user-name');
        if (userNameElement && dashboardState.usuarioActual) {
            userNameElement.textContent = dashboardState.usuarioActual.full_name || dashboardState.usuarioActual.username;
        }
        
        const userPositionElement = document.querySelector('.user-position');
        if (userPositionElement) {
            userPositionElement.textContent = dashboardState.esGeneralAdmin ? 'Administrador General' : 'Usuario';
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo usuario:', error);
    }
}

function configurarFechasPorDefecto() {
    // Usar fecha actual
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
    
    if (dashboardState.esGeneralAdmin) {
        crearFiltroCliente();
    }
}

function crearFiltroCliente() {
    const dateFilters = document.querySelector('.date-filters');
    if (!dateFilters) return;
    
    if (document.getElementById('client-filter')) return;
    
    const filterGroup = document.createElement('div');
    filterGroup.className = 'filter-group';
    filterGroup.innerHTML = `
        <label for="client-filter">Filtrar por Cliente:</label>
        <select id="client-filter" class="client-select">
            <option value="all">Todos los Clientes</option>
        </select>
    `;
    
    const filtersRow = dateFilters.querySelector('.filters-row');
    if (filtersRow) {
        filtersRow.insertBefore(filterGroup, filtersRow.querySelector('.update-btn'));
        
        const clientFilter = document.getElementById('client-filter');
        if (clientFilter) {
            clientFilter.addEventListener('change', function() {
                dashboardState.clienteFiltro = this.value;
                console.log('🔍 Filtro cliente cambiado a:', this.value);
                loadDashboardData();
            });
        }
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
// FUNCIONES PRINCIPALES DE CARGA DE DATOS
// =============================================================================

async function loadDashboardData() {
    try {
        console.log('📥 Cargando datos del dashboard...');
        console.log('🔍 Configuración:', {
            esGeneralAdmin: dashboardState.esGeneralAdmin,
            clienteFiltro: dashboardState.clienteFiltro,
            fechaFiltros: dashboardState.fechaFiltros,
            usuario: dashboardState.usuarioActual?.full_name
        });
        
        showLoadingState();
        
        // Cargar clientes primero
        if (dashboardState.esGeneralAdmin) {
            await cargarClientesAPI();
        } else {
            await cargarClienteUsuarioAPI();
        }
        
        // Cargar métricas desde APIs reales
        if (dashboardState.esGeneralAdmin) {
            await cargarMetricasAPI();
        } else {
            await cargarMetricasClienteAPI();
        }
        
        // Cargar datos adicionales desde APIs
        await cargarActividadAPI();
        await cargarAnalisisClientesAPI();
        await actualizarAlertasAPI();
        
        // Renderizar métricas clave basadas en datos reales
        renderMetricasClaveBasicas();
        
        hideLoadingState();
        console.log('✅ Datos del dashboard cargados correctamente');
        
    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showNotification('Error al cargar datos del dashboard', 'error');
        hideLoadingState();
    }
}

async function cargarClientesAPI() {
    try {
        console.log('👥 Cargando clientes desde API...');
        
        if (!dashboardState.usuarioActual || !dashboardState.usuarioActual.full_name) {
            console.warn('⚠️ No hay usuario para cargar clientes');
            dashboardState.clientes = [];
            renderClientesAsignados();
            return;
        }
        
        const response = await fetch(`/api/dashboard/clients/by-owner?owner_names=${encodeURIComponent(dashboardState.usuarioActual.full_name)}`);
        
        if (response.ok) {
            const data = await response.json();
            if (data.success && data.clients) {
                dashboardState.clientes = data.clients.map(cliente => ({
                    id: cliente.id,
                    nombre: cliente.business_name,
                    business_name: cliente.business_name,
                    owner_names: cliente.owner_names,
                    estado: cliente.is_active ? 'Activo' : 'Inactivo',
                    tipo: cliente.business_type || 'Negocio'
                }));
                
                console.log(`✅ ${dashboardState.clientes.length} clientes cargados desde API`);
            }
        }
        
        // Si no hay clientes o error, usar array vacío
        if (!dashboardState.clientes || dashboardState.clientes.length === 0) {
            dashboardState.clientes = [];
        }
        
        console.log(`📊 Total clientes reales: ${dashboardState.clientes.length}`);
        
        actualizarSelectorClientes();
        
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
        console.error('❌ Error cargando clientes:', error);
        dashboardState.clientes = [];
        renderClientesAsignados();
    }
}

async function cargarClienteUsuarioAPI() {
    try {
        console.log('👤 Cargando cliente del usuario desde API...');
        
        if (!dashboardState.usuarioActual || !dashboardState.usuarioActual.client_id) {
            console.warn('⚠️ Usuario no tiene cliente asignado');
            dashboardState.clientes = [];
            renderClientesAsignados();
            return;
        }
        
        const response = await fetch(`/api/dashboard/clients/${dashboardState.usuarioActual.client_id}`);
        
        if (response.ok) {
            const data = await response.json();
            if (data.success && data.client) {
                const cliente = data.client;
                dashboardState.clientes = [{
                    id: cliente.id,
                    nombre: cliente.business_name,
                    business_name: cliente.business_name,
                    owner_names: cliente.owner_names,
                    estado: cliente.is_active ? 'Activo' : 'Inactivo',
                    tipo: cliente.business_type || 'Negocio'
                }];
                dashboardState.clienteSeleccionado = dashboardState.clientes[0];
                
                console.log('✅ Cliente cargado desde API:', {
                    id: cliente.id,
                    nombre: cliente.business_name
                });
            }
        }
        
        if (dashboardState.clientes.length === 0) {
            dashboardState.clientes = [];
        }
        
        renderClientesAsignados();
        
    } catch (error) {
        console.error('❌ Error cargando cliente usuario:', error);
        dashboardState.clientes = [];
        renderClientesAsignados();
    }
}

async function cargarMetricasAPI() {
    try {
        console.log('📊 Cargando métricas desde APIs reales...');
        
        let metricasTotales = {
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
        
        let clientesAConsultar = [];
        
        if (dashboardState.clienteFiltro === 'all') {
            clientesAConsultar = dashboardState.clientes.filter(c => c.estado === 'Activo');
        } else {
            const cliente = dashboardState.clientes.find(c => c.id == dashboardState.clienteFiltro);
            if (cliente) {
                clientesAConsultar = [cliente];
            }
        }
        
        console.log(`🔍 Consultando métricas para ${clientesAConsultar.length} cliente(s) activos`);
        
        if (clientesAConsultar.length === 0) {
            console.warn('⚠️ No hay clientes activos para consultar');
            dashboardState.metricas = metricasTotales;
            renderMetricasPrincipales();
            return;
        }
        
        // Para cada cliente activo, obtener métricas desde API
        for (const cliente of clientesAConsultar) {
            try {
                const params = new URLSearchParams();
                if (dashboardState.fechaFiltros.inicio) {
                    params.append('start_date', dashboardState.fechaFiltros.inicio);
                }
                if (dashboardState.fechaFiltros.fin) {
                    params.append('end_date', dashboardState.fechaFiltros.fin);
                }
                
                const response = await fetch(`/api/dashboard/metrics/client/${cliente.id}?${params.toString()}`);
                
                if (response.ok) {
                    const data = await response.json();
                    if (data.success && data.metrics) {
                        const metrics = data.metrics;
                        
                        // Sumar métricas reales
                        metricasTotales.ingresos += metrics.total_sales || metrics.today_sales || 0;
                        metricasTotales.ventasHoy += metrics.today_sales || 0;
                        metricasTotales.transaccionesDia += metrics.today_orders || 0;
                        metricasTotales.ticketsAbiertos += metrics.pending_orders || 0;
                        metricasTotales.pedidosActivos += metrics.pending_orders || 0;
                        metricasTotales.stockCritico += metrics.low_stock_products || 0;
                        metricasTotales.totalProductos += metrics.total_products || 0;
                    }
                }
            } catch (error) {
                console.log(`⚠️ Error cargando métricas para cliente ${cliente.id}:`, error);
            }
        }
        
        // Calcular métricas adicionales
        metricasTotales.clientesActivos = clientesAConsultar.length;
        metricasTotales.satisfaccion = 0; // Por defecto 0 si no hay datos
        metricasTotales.rendimiento = 0; // Por defecto 0 si no hay datos
        
        dashboardState.metricas = metricasTotales;
        
        console.log('📊 Métricas reales desde APIs:', {
            ingresos: metricasTotales.ingresos,
            ventasHoy: metricasTotales.ventasHoy,
            transacciones: metricasTotales.transaccionesDia,
            stockCritico: metricasTotales.stockCritico,
            totalProductos: metricasTotales.totalProductos
        });
        
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error cargando métricas:', error);
        dashboardState.metricas = {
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
        renderMetricasPrincipales();
    }
}

async function cargarMetricasClienteAPI() {
    try {
        console.log('📊 Cargando métricas del cliente desde API...');
        
        const clienteId = dashboardState.clienteSeleccionado?.id || dashboardState.usuarioActual?.client_id;
        if (!clienteId) {
            console.warn('⚠️ No hay ID de cliente disponible');
            return;
        }
        
        const params = new URLSearchParams();
        if (dashboardState.fechaFiltros.inicio) {
            params.append('start_date', dashboardState.fechaFiltros.inicio);
        }
        if (dashboardState.fechaFiltros.fin) {
            params.append('end_date', dashboardState.fechaFiltros.fin);
        }
        
        const response = await fetch(`/api/dashboard/metrics/client/${clienteId}?${params.toString()}`);
        
        if (response.ok) {
            const data = await response.json();
            if (data.success && data.metrics) {
                const metrics = data.metrics;
                
                dashboardState.metricas.ingresos = metrics.total_sales || metrics.today_sales || 0;
                dashboardState.metricas.ventasHoy = metrics.today_sales || 0;
                dashboardState.metricas.transaccionesDia = metrics.today_orders || 0;
                dashboardState.metricas.ticketsAbiertos = metrics.pending_orders || 0;
                dashboardState.metricas.pedidosActivos = metrics.pending_orders || 0;
                dashboardState.metricas.stockCritico = metrics.low_stock_products || 0;
                dashboardState.metricas.totalProductos = metrics.total_products || 0;
                dashboardState.metricas.clientesActivos = 1;
                
                console.log('📊 Métricas del cliente desde API:', {
                    ingresos: dashboardState.metricas.ingresos,
                    ventasHoy: dashboardState.metricas.ventasHoy,
                    transacciones: dashboardState.metricas.transaccionesDia
                });
            }
        }
        
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error cargando métricas del cliente:', error);
        dashboardState.metricas = {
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
        renderMetricasPrincipales();
    }
}

async function cargarActividadAPI() {
    try {
        console.log('🔄 Cargando actividad desde API...');
        
        let actividades = [];
        
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                // Para todos los clientes activos
                const clientesActivos = dashboardState.clientes.filter(c => c.estado === 'Activo');
                for (const cliente of clientesActivos.slice(0, 2)) {
                    try {
                        const params = new URLSearchParams();
                        if (dashboardState.fechaFiltros.inicio) {
                            params.append('start_date', dashboardState.fechaFiltros.inicio);
                        }
                        if (dashboardState.fechaFiltros.fin) {
                            params.append('end_date', dashboardState.fechaFiltros.fin);
                        }
                        
                        const response = await fetch(`/api/dashboard/activity/client/${cliente.id}?${params.toString()}`);
                        if (response.ok) {
                            const data = await response.json();
                            if (data.success && data.activity) {
                                const actividadesCliente = data.activity || [];
                                actividades = actividades.concat(
                                    actividadesCliente.map(act => ({
                                        ...act,
                                        cliente: cliente.nombre
                                    }))
                                );
                            }
                        }
                    } catch (e) {
                        console.log(`⚠️ Error cargando actividad para cliente ${cliente.id}`);
                    }
                }
            } else {
                // Para un cliente específico
                const clienteId = parseInt(dashboardState.clienteFiltro);
                const params = new URLSearchParams();
                if (dashboardState.fechaFiltros.inicio) {
                    params.append('start_date', dashboardState.fechaFiltros.inicio);
                }
                if (dashboardState.fechaFiltros.fin) {
                    params.append('end_date', dashboardState.fechaFiltros.fin);
                }
                
                const response = await fetch(`/api/dashboard/activity/client/${clienteId}?${params.toString()}`);
                if (response.ok) {
                    const data = await response.json();
                    if (data.success && data.activity) {
                        actividades = data.activity || [];
                    }
                }
            }
        } else {
            // Para usuario normal
            const clienteId = dashboardState.clienteSeleccionado?.id || dashboardState.usuarioActual?.client_id;
            if (clienteId) {
                const params = new URLSearchParams();
                if (dashboardState.fechaFiltros.inicio) {
                    params.append('start_date', dashboardState.fechaFiltros.inicio);
                }
                if (dashboardState.fechaFiltros.fin) {
                    params.append('end_date', dashboardState.fechaFiltros.fin);
                }
                
                const response = await fetch(`/api/dashboard/activity/client/${clienteId}?${params.toString()}`);
                if (response.ok) {
                    const data = await response.json();
                    if (data.success && data.activity) {
                        actividades = data.activity || [];
                    }
                }
            }
        }
        
        // Ordenar por fecha y limitar
        actividades.sort((a, b) => {
            const dateA = a.created_at ? new Date(a.created_at) : new Date(0);
            const dateB = b.created_at ? new Date(b.created_at) : new Date(0);
            return dateB - dateA;
        });
        
        dashboardState.actividadReciente = actividades.slice(0, 10);
        console.log(`📋 ${actividades.length} actividades cargadas desde API`);
        renderActividadReciente();
        
    } catch (error) {
        console.error('❌ Error cargando actividad:', error);
        dashboardState.actividadReciente = [];
        renderActividadReciente();
    }
}

async function cargarAnalisisClientesAPI() {
    try {
        console.log('👤 Cargando análisis de clientes desde API...');
        
        let datosAnalisis = {
            frecuenciaCompra: 0,
            valorTransaccion: 0,
            segmentosActivos: 0
        };
        
        // Solo calcular si hay datos
        if (dashboardState.metricas.ingresos > 0 && dashboardState.metricas.transaccionesDia > 0 && dashboardState.metricas.clientesActivos > 0) {
            datosAnalisis.frecuenciaCompra = (dashboardState.metricas.transaccionesDia / dashboardState.metricas.clientesActivos).toFixed(1);
            datosAnalisis.valorTransaccion = (dashboardState.metricas.ingresos / dashboardState.metricas.transaccionesDia).toFixed(2);
            datosAnalisis.segmentosActivos = Math.floor(dashboardState.metricas.totalProductos / 5); // Estimación
        }
        
        console.log('👤 Análisis de clientes desde API:', datosAnalisis);
        renderAnalisisClientes(datosAnalisis);
        
    } catch (error) {
        console.error('❌ Error cargando análisis de clientes:', error);
        renderAnalisisClientes({
            frecuenciaCompra: 0,
            valorTransaccion: 0,
            segmentosActivos: 0
        });
    }
}

async function actualizarAlertasAPI() {
    try {
        console.log('🔔 Actualizando alertas desde datos reales...');
        
        const alertas = [];
        
        // Solo alertas basadas en datos reales
        if (dashboardState.metricas.stockCritico > 0) {
            alertas.push({
                tipo: 'warning',
                mensaje: `${dashboardState.metricas.stockCritico} productos con stock crítico`,
                icono: 'fas fa-exclamation-triangle'
            });
        }
        
        if (dashboardState.metricas.ingresos === 0) {
            alertas.push({
                tipo: 'info',
                mensaje: 'No hay ventas en el período seleccionado',
                icono: 'fas fa-info-circle'
            });
        }
        
        // Alerta de sistema normal
        alertas.push({
            tipo: 'info',
            mensaje: 'Sistema operativo normal',
            icono: 'fas fa-check-circle'
        });
        
        dashboardState.alertas = alertas;
        console.log('🔔 Alertas generadas desde datos reales:', alertas.length);
        renderAlertas();
        
    } catch (error) {
        console.error('❌ Error actualizando alertas:', error);
        dashboardState.alertas = [];
        renderAlertas();
    }
}

function renderMetricasClaveBasicas() {
    console.log('🔑 Renderizando métricas clave desde datos reales...');
    
    let metricasClave = {
        clientes: 0,
        productos: 0,
        transacciones: 0,
        tickets: 0
    };
    
    if (dashboardState.esGeneralAdmin) {
        if (dashboardState.clienteFiltro === 'all') {
            metricasClave.clientes = dashboardState.clientes.filter(c => c.estado === 'Activo').length;
            metricasClave.productos = dashboardState.metricas.totalProductos || 0;
            metricasClave.transacciones = dashboardState.metricas.transaccionesDia || 0;
            metricasClave.tickets = dashboardState.metricas.ticketsAbiertos || 0;
        } else {
            metricasClave.clientes = 1;
            metricasClave.productos = dashboardState.metricas.totalProductos || 0;
            metricasClave.transacciones = dashboardState.metricas.transaccionesDia || 0;
            metricasClave.tickets = dashboardState.metricas.ticketsAbiertos || 0;
        }
    } else {
        metricasClave.clientes = 1;
        metricasClave.productos = dashboardState.metricas.totalProductos || 0;
        metricasClave.transacciones = dashboardState.metricas.transaccionesDia || 0;
        metricasClave.tickets = dashboardState.metricas.ticketsAbiertos || 0;
    }
    
    console.log('🔑 Métricas clave reales:', metricasClave);
    
    const elementos = {
        'metric-clientes': metricasClave.clientes,
        'metric-productos': metricasClave.productos,
        'metric-transacciones': metricasClave.transacciones,
        'metric-tickets': metricasClave.tickets
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    });
}

// =============================================================================
// FUNCIONES DE RENDERIZADO
// =============================================================================

function actualizarSelectorClientes() {
    const clientFilter = document.getElementById('client-filter');
    if (!clientFilter) return;
    
    const seleccionActual = clientFilter.value;
    
    while (clientFilter.options.length > 1) {
        clientFilter.remove(1);
    }
    
    dashboardState.clientes.forEach(cliente => {
        const option = document.createElement('option');
        option.value = cliente.id;
        option.textContent = cliente.business_name || cliente.nombre;
        clientFilter.appendChild(option);
    });
    
    if (seleccionActual && dashboardState.clientes.some(c => c.id == seleccionActual)) {
        clientFilter.value = seleccionActual;
    }
    
    dashboardState.clienteFiltro = clientFilter.value;
    console.log('🔍 Selector clientes actualizado. Filtro:', dashboardState.clienteFiltro);
}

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
            <div class="cliente-nombre">${cliente.business_name || cliente.nombre}</div>
            <div class="cliente-estado">${cliente.estado}</div>
            <div class="cliente-tipo">${cliente.tipo}</div>
        `;
        div.addEventListener('click', () => seleccionarCliente(cliente));
        lista.appendChild(div);
    });
}

function renderMetricasPrincipales() {
    const m = dashboardState.metricas;
    
    console.log('🎨 Renderizando métricas principales REALES:', {
        ingresos: m.ingresos,
        ventasHoy: m.ventasHoy,
        transacciones: m.transaccionesDia,
        stockCritico: m.stockCritico,
        totalProductos: m.totalProductos
    });
    
    // Actualizar título según filtro
    const clientNameElement = document.querySelector('.client-name');
    if (clientNameElement) {
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                clientNameElement.textContent = `Panel General (${dashboardState.clientes.filter(c => c.estado === 'Activo').length} clientes activos)`;
            } else if (dashboardState.clienteSeleccionado) {
                clientNameElement.textContent = dashboardState.clienteSeleccionado.business_name;
            } else {
                clientNameElement.textContent = 'Panel General';
            }
        } else if (dashboardState.clienteSeleccionado) {
            clientNameElement.textContent = dashboardState.clienteSeleccionado.business_name;
        } else {
            clientNameElement.textContent = 'Panel Principal';
        }
    }
    
    // Métricas avanzadas (mantener como están si no hay datos específicos)
    const elementosAvanzados = {
        'flujo-caja': `$${m.flujoCaja.toFixed(2)}`,
        'margen-ganancia': `${m.margenGanancia.toFixed(1)}%`,
        'eficiencia-operativa': `${m.eficienciaOperativa.toFixed(1)}%`,
        'rotacion-inventario': `${m.rotacionInventario.toFixed(2)}x`,
        'trend-flujo-caja': m.flujoCaja > 0 ? `Flujo positivo` : 'Sin flujo',
        'trend-margen': m.margenGanancia > 0 ? 'Margen positivo' : 'Sin margen',
        'trend-eficiencia': m.eficienciaOperativa > 0 ? 'Eficiencia normal' : 'Eficiencia baja',
        'trend-rotacion': m.rotacionInventario > 0 ? 'Rotación activa' : 'Sin rotación',
        'detalle-flujo-caja': `Total ventas: $${m.ingresos.toFixed(2)}`,
        'detalle-margen': `Ingresos: $${m.ingresos.toFixed(2)}`,
        'detalle-eficiencia': 'Basado en tiempos de preparación',
        'detalle-rotacion': `Ventas: $${m.ingresos.toFixed(2)}`
    };
    
    Object.entries(elementosAvanzados).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    });
    
    // Métricas principales
    const elementos = {
        'ingresos-totales': `$${m.ingresos.toFixed(2)}`,
        'ventas-hoy': `$${m.ventasHoy.toFixed(2)}`,
        'pedidos-activos': m.pedidosActivos,
        'stock-critico': m.stockCritico,
        'satisfaccion-clientes': `${m.satisfaccion.toFixed(1)}%`,
        'rendimiento-mensual': `${m.rendimiento.toFixed(1)}%`,
        'trend-ingresos': m.rendimiento >= 0 ? `+${m.rendimiento.toFixed(1)}% vs mes anterior` : `${m.rendimiento.toFixed(1)}% vs mes anterior`,
        'trend-ventas': m.transaccionesDia > 0 ? `${m.transaccionesDia} transacciones hoy` : 'Sin ventas hoy',
        'trend-pedidos': m.pedidosActivos > 0 ? `${m.pedidosActivos} en preparación` : 'Sin pedidos activos',
        'trend-rendimiento': m.rendimiento >= 0 ? 'Rendimiento positivo' : 'Rendimiento negativo',
        'trend-satisfaccion': m.satisfaccion >= 80 ? 'Satisfacción alta' : 'Satisfacción baja',
        'detalle-ingresos': `Ventas: $${m.ingresos.toFixed(2)}`,
        'detalle-ventas': `Transacciones: ${m.transaccionesDia}`,
        'detalle-pedidos': `Pendientes: ${m.ticketsAbiertos}`,
        'detalle-rendimiento': `Crecimiento: ${m.rendimiento.toFixed(1)}%`,
        'detalle-satisfaccion': `Cancelados: ${(100 - m.satisfaccion).toFixed(1)}%`,
        'detalle-stock': `${m.stockCritico} productos necesitan atención`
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
        
        const icono = actividad.type === 'order' ? 'fas fa-shopping-cart' :
                     actividad.type === 'inventory_adjustment' ? 'fas fa-boxes' :
                     actividad.type === 'invoice' ? 'fas fa-file-invoice-dollar' : 'fas fa-info-circle';
        
        const color = actividad.type === 'order' ? 'success' :
                     actividad.type === 'inventory_adjustment' ? 'warning' :
                     actividad.type === 'invoice' ? 'info' : 'primary';
        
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
                    ${actividad.cliente ? ` - Negocio: ${actividad.cliente}` : ''}
                </div>
                <div class="activity-time">${tiempo}</div>
            </div>
        `;
        contenedor.appendChild(item);
    });
}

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
            <p>Cargando datos...</p>
        `;
        content.appendChild(loading);
    }
}

function hideLoadingState() {
    dashboardState.isLoading = false;
    const loading = document.querySelector('.loading-state');
    if (loading) loading.remove();
}

function seleccionarCliente(cliente) {
    console.log('👤 Cliente seleccionado:', cliente);
    
    dashboardState.clienteSeleccionado = cliente;
    
    if (dashboardState.esGeneralAdmin) {
        const clientFilter = document.getElementById('client-filter');
        if (clientFilter) {
            clientFilter.value = cliente.id;
            dashboardState.clienteFiltro = cliente.id.toString();
            console.log('🔍 Filtro actualizado a cliente:', cliente.id);
        }
    }
    
    const clientNameElement = document.querySelector('.client-name');
    if (clientNameElement) {
        clientNameElement.textContent = cliente.business_name || cliente.nombre;
    }
    
    const clienteItems = document.querySelectorAll('.cliente-item');
    clienteItems.forEach(item => {
        item.classList.remove('selected');
    });
    
    event.currentTarget.classList.add('selected');
    
    loadDashboardData();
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
// INICIALIZACIÓN
// =============================================================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 DOM cargado, inicializando dashboard...');
    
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
// FUNCIONES GLOBALES
// =============================================================================

window.actualizarDashboardCompleto = actualizarDashboardCompleto;
window.seleccionarCliente = seleccionarCliente;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;

console.log('✅ Módulo dashboard cargado completamente - SOLO DATOS REALES');
