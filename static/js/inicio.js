// static/js/inicio.js - VERSIÓN CON MÁS LOGS DE DEPURACIÓN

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
        const response = await fetch('/api/dashboard/current-user');
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                dashboardState.usuarioActual = data.user;
                dashboardState.esGeneralAdmin = data.user.is_general_admin || false;
                
                console.log('✅ Usuario cargado:', {
                    id: data.user.id,
                    nombre: data.user.full_name,
                    departamento: data.user.department,
                    esGeneralAdmin: dashboardState.esGeneralAdmin,
                    role: data.user.role,
                    client_id: data.user.client_id
                });
                
                const userNameElement = document.querySelector('.user-name');
                if (userNameElement) {
                    userNameElement.textContent = data.user.full_name || data.user.username;
                }
                
                const userPositionElement = document.querySelector('.user-position');
                if (userPositionElement) {
                    if (dashboardState.esGeneralAdmin) {
                        userPositionElement.textContent = 'Administrador General';
                    } else if (data.user.role) {
                        userPositionElement.textContent = data.user.role;
                    }
                }
            }
        } else {
            console.error('❌ Error en respuesta de usuario:', response.status);
        }
    } catch (error) {
        console.error('❌ Error obteniendo usuario:', error);
        // Datos de fallback para testing
        dashboardState.usuarioActual = {
            id: 10,
            username: 'andy_rdavila',
            full_name: 'Andres',
            department: 'GeneralAdmin',
            client_id: null,
            role: 'superadmin',
            is_general_admin: true
        };
        dashboardState.esGeneralAdmin = true;
        console.log('⚠️ Usando datos de fallback:', dashboardState.usuarioActual);
    }
}

function configurarFechasPorDefecto() {
    // Usar fecha actual para pruebas reales
    const hoy = new Date();
    const primerDiaMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    
    // PARA TESTING CON DATOS DE DICIEMBRE 2025, DESCOMENTAR:
    // const hoy = new Date(2025, 11, 4); // 4 de diciembre de 2025
    // const primerDiaMes = new Date(2025, 11, 1); // 1 de diciembre de 2025
    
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
    
    console.log('📅 Fechas configuradas:', {
        inicio: dashboardState.fechaFiltros.inicio,
        fin: dashboardState.fechaFiltros.fin
    });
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
        console.log('🔍 Configuración actual:', {
            esGeneralAdmin: dashboardState.esGeneralAdmin,
            clienteFiltro: dashboardState.clienteFiltro,
            fechaFiltros: dashboardState.fechaFiltros,
            usuario: dashboardState.usuarioActual
        });
        
        showLoadingState();
        
        if (dashboardState.esGeneralAdmin) {
            await cargarClientesGeneralAdmin();
            await cargarMetricasConsolidadas();
        } else {
            await cargarClienteUsuario();
            await cargarMetricasCliente();
        }
        
        await cargarMetricasAvanzadas();
        await cargarMetricasClave();
        await cargarActividadReciente();
        await cargarAnalisisClientes();
        
        // Manejar error en productos stock crítico
        try {
            await cargarProductosStockCritico();
        } catch (error) {
            console.log('⚠️ Error ignorado en productos stock crítico:', error);
        }
        
        await actualizarAlertas();
        
        hideLoadingState();
        console.log('✅ Datos del dashboard cargados correctamente');
        
    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showNotification('Error al cargar datos del dashboard', 'error');
        hideLoadingState();
    }
}

async function cargarClientesGeneralAdmin() {
    try {
        if (!dashboardState.usuarioActual || !dashboardState.usuarioActual.full_name) {
            console.error('❌ No se pudo obtener nombre del usuario');
            dashboardState.clientes = [];
            return;
        }
        
        console.log(`🔍 Buscando clientes para: ${dashboardState.usuarioActual.full_name}`);
        
        const response = await fetch(`/api/dashboard/clients/by-owner?owner_names=${encodeURIComponent(dashboardState.usuarioActual.full_name)}`);
        
        if (response.ok) {
            const data = await response.json();
            console.log('📊 Respuesta de clientes:', data);
            
            if (data.success) {
                dashboardState.clientes = data.clients.map(cliente => ({
                    id: cliente.id,
                    nombre: cliente.business_name,
                    business_name: cliente.business_name,
                    owner_names: cliente.owner_names,
                    estado: cliente.is_active ? 'Activo' : 'Inactivo',
                    tipo: 'Negocio'
                }));
                console.log(`✅ Encontrados ${dashboardState.clientes.length} clientes:`, dashboardState.clientes);
            } else {
                console.error('❌ Error en respuesta de clientes:', data);
            }
        } else {
            console.error('❌ Error HTTP al cargar clientes:', response.status);
        }
        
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
        console.error('❌ Error cargando clientes General Admin:', error);
        dashboardState.clientes = [];
        renderClientesAsignados();
    }
}

async function cargarClienteUsuario() {
    try {
        if (!dashboardState.usuarioActual || !dashboardState.usuarioActual.client_id) {
            console.error('❌ Usuario no tiene cliente asignado');
            throw new Error('Usuario no tiene cliente asignado');
        }
        
        console.log(`🔍 Buscando cliente ID: ${dashboardState.usuarioActual.client_id}`);
        
        const response = await fetch(`/api/dashboard/clients/${dashboardState.usuarioActual.client_id}`);
        
        if (response.ok) {
            const data = await response.json();
            console.log('📊 Respuesta de cliente:', data);
            
            if (data.success) {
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
                console.log('✅ Cliente cargado:', {
                    id: cliente.id,
                    nombre: cliente.business_name
                });
            }
        } else {
            console.error('❌ Error HTTP al cargar cliente:', response.status);
        }
        
        renderClientesAsignados();
        
    } catch (error) {
        console.error('❌ Error cargando cliente usuario:', error);
        dashboardState.clientes = [];
        renderClientesAsignados();
    }
}

async function cargarMetricasConsolidadas() {
    try {
        console.log('📊 Cargando métricas consolidadas...');
        console.log('🔍 Filtro de cliente:', dashboardState.clienteFiltro);
        console.log('🔍 Fechas:', dashboardState.fechaFiltros);
        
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
            clientesAConsultar = dashboardState.clientes;
        } else {
            const cliente = dashboardState.clientes.find(c => c.id == dashboardState.clienteFiltro);
            if (cliente) {
                clientesAConsultar = [cliente];
            }
        }
        
        console.log(`🔍 Consultando métricas para ${clientesAConsultar.length} cliente(s)`);
        
        if (clientesAConsultar.length === 0) {
            console.warn('⚠️ No hay clientes para consultar');
            dashboardState.metricas = metricasTotales;
            renderMetricasPrincipales();
            return;
        }
        
        // Para cada cliente, obtener métricas
        for (const cliente of clientesAConsultar) {
            try {
                console.log(`📡 Consultando métricas para cliente ${cliente.id} - ${cliente.nombre}`);
                
                // Construir URL con parámetros de fecha
                const params = new URLSearchParams();
                if (dashboardState.fechaFiltros.inicio) {
                    params.append('start_date', dashboardState.fechaFiltros.inicio);
                }
                if (dashboardState.fechaFiltros.fin) {
                    params.append('end_date', dashboardState.fechaFiltros.fin);
                }
                
                const url = `/api/dashboard/metrics/client/${cliente.id}?${params.toString()}`;
                console.log(`🌐 URL de métricas: ${url}`);
                
                // Obtener métricas del cliente
                const responseMetrics = await fetch(url);
                console.log(`📊 Respuesta de métricas para ${cliente.id}:`, {
                    status: responseMetrics.status,
                    ok: responseMetrics.ok
                });
                
                if (responseMetrics.ok) {
                    const data = await responseMetrics.json();
                    console.log(`📈 Datos de métricas para ${cliente.id}:`, data);
                    
                    if (data.success) {
                        const metrics = data.metrics || {};
                        
                        console.log(`📊 Métricas obtenidas para ${cliente.id}:`, {
                            total_sales: metrics.total_sales,
                            today_sales: metrics.today_sales,
                            today_orders: metrics.today_orders,
                            pending_orders: metrics.pending_orders,
                            low_stock_products: metrics.low_stock_products,
                            total_products: metrics.total_products
                        });
                        
                        // Sumar métricas
                        metricasTotales.ingresos += metrics.total_sales || metrics.today_sales || 0;
                        metricasTotales.ventasHoy += metrics.today_sales || 0;
                        metricasTotales.transaccionesDia += metrics.today_orders || 0;
                        metricasTotales.ticketsAbiertos += metrics.pending_orders || 0;
                        metricasTotales.pedidosActivos += metrics.pending_orders || 0;
                        metricasTotales.stockCritico += metrics.low_stock_products || 0;
                        metricasTotales.totalProductos += metrics.total_products || 0;
                    } else {
                        console.error(`❌ Error en respuesta de métricas para ${cliente.id}:`, data);
                    }
                } else {
                    console.error(`❌ Error HTTP en métricas para ${cliente.id}:`, responseMetrics.status);
                }
                
                // Obtener análisis del cliente para rendimiento
                const urlAnalytics = `/api/dashboard/analytics/client/${cliente.id}?${params.toString()}`;
                console.log(`🌐 URL de análisis: ${urlAnalytics}`);
                
                const responseAnalytics = await fetch(urlAnalytics);
                if (responseAnalytics.ok) {
                    const data = await responseAnalytics.json();
                    if (data.success && data.analytics) {
                        const growth = data.analytics.sales_comparison?.growth_percentage || 0;
                        console.log(`📈 Rendimiento para ${cliente.id}: ${growth}%`);
                        metricasTotales.rendimiento += growth;
                    }
                }
                
            } catch (error) {
                console.error(`❌ Error cargando métricas para cliente ${cliente.id}:`, error);
            }
        }
        
        // Calcular promedios
        const numClientes = clientesAConsultar.length;
        metricasTotales.rendimiento = numClientes > 0 ? metricasTotales.rendimiento / numClientes : 0;
        metricasTotales.clientesActivos = dashboardState.clientes.filter(c => c.estado === 'Activo').length;
        
        // Valores por defecto para métricas avanzadas
        metricasTotales.flujoCaja = metricasTotales.ingresos || 0;
        metricasTotales.margenGanancia = 30; // Valor por defecto
        metricasTotales.eficienciaOperativa = 75; // Valor por defecto
        metricasTotales.rotacionInventario = 0;
        
        // Calcular satisfacción (esto sería mejor calcularlo desde las órdenes)
        metricasTotales.satisfaccion = metricasTotales.ingresos > 0 ? 95 : 0;
        
        dashboardState.metricas = metricasTotales;
        console.log('📊 Métricas totales calculadas:', metricasTotales);
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error cargando métricas consolidadas:', error);
    }
}

async function cargarMetricasCliente() {
    try {
        console.log('📊 Cargando métricas del cliente...');
        
        if (!dashboardState.clienteSeleccionado && !dashboardState.usuarioActual?.client_id) {
            console.error('❌ No hay cliente seleccionado ni client_id en usuario');
            return;
        }
        
        const clienteId = dashboardState.clienteSeleccionado?.id || dashboardState.usuarioActual.client_id;
        console.log(`🔍 Consultando métricas para cliente ID: ${clienteId}`);
        
        // Construir URL con parámetros de fecha
        const params = new URLSearchParams();
        if (dashboardState.fechaFiltros.inicio) {
            params.append('start_date', dashboardState.fechaFiltros.inicio);
        }
        if (dashboardState.fechaFiltros.fin) {
            params.append('end_date', dashboardState.fechaFiltros.fin);
        }
        
        const url = `/api/dashboard/metrics/client/${clienteId}?${params.toString()}`;
        console.log(`🌐 URL de métricas: ${url}`);
        
        // Obtener métricas del cliente
        const responseMetrics = await fetch(url);
        console.log(`📊 Respuesta de métricas:`, {
            status: responseMetrics.status,
            ok: responseMetrics.ok
        });
        
        if (responseMetrics.ok) {
            const data = await responseMetrics.json();
            console.log('📈 Datos de métricas recibidos:', data);
            
            if (data.success) {
                const metrics = data.metrics || {};
                console.log('📊 Métricas del API:', {
                    total_sales: metrics.total_sales,
                    today_sales: metrics.today_sales,
                    today_orders: metrics.today_orders,
                    pending_orders: metrics.pending_orders,
                    low_stock_products: metrics.low_stock_products,
                    total_products: metrics.total_products
                });
                
                dashboardState.metricas.ingresos = metrics.total_sales || metrics.today_sales || 0;
                dashboardState.metricas.ventasHoy = metrics.today_sales || 0;
                dashboardState.metricas.transaccionesDia = metrics.today_orders || 0;
                dashboardState.metricas.ticketsAbiertos = metrics.pending_orders || 0;
                dashboardState.metricas.pedidosActivos = metrics.pending_orders || 0;
                dashboardState.metricas.stockCritico = metrics.low_stock_products || 0;
                dashboardState.metricas.totalProductos = metrics.total_products || 0;
            } else {
                console.error('❌ Error en respuesta de métricas:', data);
            }
        } else {
            console.error('❌ Error HTTP en métricas:', responseMetrics.status);
        }
        
        // Obtener análisis del cliente para rendimiento
        const urlAnalytics = `/api/dashboard/analytics/client/${clienteId}?${params.toString()}`;
        console.log(`🌐 URL de análisis: ${urlAnalytics}`);
        
        const responseAnalytics = await fetch(urlAnalytics);
        if (responseAnalytics.ok) {
            const data = await responseAnalytics.json();
            if (data.success && data.analytics) {
                dashboardState.metricas.rendimiento = data.analytics.sales_comparison?.growth_percentage || 0;
                console.log(`📈 Rendimiento obtenido: ${dashboardState.metricas.rendimiento}%`);
            }
        }
        
        // Calcular satisfacción
        dashboardState.metricas.satisfaccion = dashboardState.metricas.ingresos > 0 ? 95 : 0;
        
        // Métricas avanzadas
        dashboardState.metricas.flujoCaja = dashboardState.metricas.ingresos || 0;
        dashboardState.metricas.margenGanancia = 30;
        dashboardState.metricas.eficienciaOperativa = 75;
        dashboardState.metricas.rotacionInventario = 0;
        
        console.log('📊 Métricas finales:', dashboardState.metricas);
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error cargando métricas del cliente:', error);
    }
}

async function cargarMetricasAvanzadas() {
    try {
        console.log('📈 Cargando métricas avanzadas...');
        renderMetricasAvanzadas();
    } catch (error) {
        console.error('❌ Error cargando métricas avanzadas:', error);
    }
}

async function cargarMetricasClave() {
    try {
        console.log('🔑 Cargando métricas clave...');
        
        let metricasClave = {
            clientes: 0,
            productos: 0,
            transacciones: 0,
            tickets: 0
        };
        
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                metricasClave.clientes = dashboardState.clientes.length;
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
        
        console.log('🔑 Métricas clave:', metricasClave);
        renderMetricasClave(metricasClave);
        
    } catch (error) {
        console.error('❌ Error cargando métricas clave:', error);
    }
}

async function cargarActividadReciente() {
    try {
        console.log('🔄 Cargando actividad reciente...');
        
        let actividades = [];
        
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                // Para General Admin viendo todos los clientes
                for (const cliente of dashboardState.clientes.slice(0, 2)) {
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
                            if (data.success) {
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
                // Para General Admin viendo un cliente específico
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
                    if (data.success) {
                        actividades = data.activity || [];
                    }
                }
            }
        } else {
            // Para usuario normal
            const clienteId = dashboardState.usuarioActual?.client_id;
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
                    if (data.success) {
                        actividades = data.activity || [];
                    }
                }
            }
        }
        
        // Ordenar por fecha (más reciente primero) y limitar a 10
        actividades.sort((a, b) => {
            const dateA = a.created_at ? new Date(a.created_at) : new Date(0);
            const dateB = b.created_at ? new Date(b.created_at) : new Date(0);
            return dateB - dateA;
        });
        
        dashboardState.actividadReciente = actividades.slice(0, 10);
        console.log(`📋 ${actividades.length} actividades encontradas`);
        renderActividadReciente();
        
    } catch (error) {
        console.error('❌ Error cargando actividad reciente:', error);
        dashboardState.actividadReciente = [];
        renderActividadReciente();
    }
}

async function cargarAnalisisClientes() {
    try {
        console.log('👤 Cargando análisis de clientes...');
        
        let datosAnalisis = {
            frecuenciaCompra: 0,
            valorTransaccion: 0,
            segmentosActivos: 0
        };
        
        // Valores por defecto
        datosAnalisis.frecuenciaCompra = dashboardState.metricas.transaccionesDia > 0 ? 0.3 : 0;
        datosAnalisis.valorTransaccion = dashboardState.metricas.ingresos > 0 ? 23.00 : 0;
        datosAnalisis.segmentosActivos = dashboardState.metricas.totalProductos > 0 ? 5 : 0;
        
        console.log('👤 Análisis de clientes:', datosAnalisis);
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

async function cargarProductosStockCritico() {
    try {
        console.log('⚠️ Cargando productos con stock crítico...');
        
        const response = await fetch('/api/dashboard/products?threshold=10');
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                console.log('⚠️ Productos stock crítico:', data);
                dashboardState.metricas.stockCritico = data.count || 0;
                
                const stockCriticoElement = document.getElementById('stock-critico');
                if (stockCriticoElement) {
                    stockCriticoElement.textContent = data.count || 0;
                }
            }
        } else {
            console.error('❌ Error en productos stock crítico:', response.status);
            // Valor por defecto para testing
            dashboardState.metricas.stockCritico = 3;
        }
        
    } catch (error) {
        console.error('❌ Error cargando productos stock crítico:', error);
        // Valor por defecto para testing
        dashboardState.metricas.stockCritico = 3;
    }
}

async function actualizarAlertas() {
    try {
        console.log('🔔 Actualizando alertas...');
        
        const alertas = [];
        
        // Alertas de stock crítico
        if (dashboardState.metricas.stockCritico > 0) {
            alertas.push({
                tipo: 'warning',
                mensaje: `${dashboardState.metricas.stockCritico} productos con stock crítico`,
                icono: 'fas fa-exclamation-triangle'
            });
        }
        
        // Alertas de rendimiento negativo
        if (dashboardState.metricas.rendimiento < 0) {
            alertas.push({
                tipo: 'error',
                mensaje: `Rendimiento negativo: ${dashboardState.metricas.rendimiento.toFixed(1)}%`,
                icono: 'fas fa-chart-line'
            });
        }
        
        // Alertas de satisfacción baja
        if (dashboardState.metricas.satisfaccion < 80) {
            alertas.push({
                tipo: 'warning',
                mensaje: `Satisfacción del cliente baja: ${dashboardState.metricas.satisfaccion.toFixed(1)}%`,
                icono: 'fas fa-exclamation-circle'
            });
        }
        
        // Alerta de sistema operativo normal
        alertas.push({
            tipo: 'info',
            mensaje: 'Sistema operativo normal',
            icono: 'fas fa-check-circle'
        });
        
        dashboardState.alertas = alertas;
        console.log('🔔 Alertas generadas:', alertas.length);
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
    
    console.log('🎨 Renderizando métricas principales:', m);
    
    // Actualizar título según filtro
    const clientNameElement = document.querySelector('.client-name');
    if (clientNameElement) {
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                clientNameElement.textContent = `Panel General (${dashboardState.clientes.length} clientes)`;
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
            console.log(`🎨 Actualizando ${id}: ${valor}`);
        } else {
            console.log(`⚠️ Elemento no encontrado: ${id}`);
        }
    });
}

function renderMetricasAvanzadas() {
    const m = dashboardState.metricas;
    console.log('🎨 Renderizando métricas avanzadas:', m);
    
    const elementos = {
        'flujo-caja': `$${m.flujoCaja.toFixed(2)}`,
        'margen-ganancia': `${m.margenGanancia.toFixed(1)}%`,
        'eficiencia-operativa': `${m.eficienciaOperativa.toFixed(1)}%`,
        'rotacion-inventario': `${m.rotacionInventario.toFixed(2)}x`,
        'trend-flujo-caja': m.flujoCaja > 0 ? `Flujo positivo` : 'Sin flujo',
        'trend-margen': m.margenGanancia > 0 ? 'Margen positivo' : 'Sin margen',
        'trend-eficiencia': m.eficienciaOperativa > 0 ? 'Eficiencia normal' : 'Eficiencia baja',
        'trend-rotacion': m.rotacionInventario > 0 ? 'Rotación activa' : 'Sin rotación',
        'detalle-flujo-caja': `Total ventas: $${m.flujoCaja.toFixed(2)}`,
        'detalle-margen': `Ingresos: $${m.ingresos.toFixed(2)}`,
        'detalle-eficiencia': 'Basado en tiempos de preparación',
        'detalle-rotacion': `Ventas: $${m.ingresos.toFixed(2)}`
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    });
}

function renderMetricasClave(metricas) {
    console.log('🎨 Renderizando métricas clave:', metricas);
    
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
                    ${actividad.cliente ? ` - Cliente: ${actividad.cliente}` : ''}
                </div>
                <div class="activity-time">${tiempo}</div>
            </div>
        `;
        contenedor.appendChild(item);
    });
}

function renderAnalisisClientes(datos) {
    console.log('🎨 Renderizando análisis clientes:', datos);
    
    const elementos = {
        'frecuencia-compra': datos.frecuenciaCompra.toFixed(1),
        'valor-transaccion': `$${datos.valorTransaccion.toFixed(2)}`,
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
window.cargarActividadReciente = cargarActividadReciente;
window.actualizarAlertas = actualizarAlertas;
window.seleccionarCliente = seleccionarCliente;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;

console.log('✅ Módulo dashboard cargado completamente');

// Función para probar manualmente las APIs
window.probarAPIs = async function() {
    console.log('🔍 Probando APIs manualmente...');
    
    // Probar endpoint de métricas para cliente 4
    const testUrl = '/api/dashboard/metrics/client/4?start_date=2025-12-01&end_date=2025-12-04';
    console.log('🌐 Probando:', testUrl);
    
    try {
        const response = await fetch(testUrl);
        console.log('📊 Respuesta:', {
            status: response.status,
            ok: response.ok
        });
        
        if (response.ok) {
            const data = await response.json();
            console.log('📈 Datos:', data);
        }
    } catch (error) {
        console.error('❌ Error en prueba:', error);
    }
};
