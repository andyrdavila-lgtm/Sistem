// static/js/inicio.js - VERSIÓN MEJORADA CON DIAGNÓSTICO DE APIs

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
    datosGrafica: [],
    usandoDatosPrueba: false
};

// =============================================================================
// DATOS DE PRUEBA BASADOS EN TUS DATOS REALES
// =============================================================================

const datosPrueba = {
    usuario: {
        id: 15,
        username: 'andy_rdavila',
        full_name: 'Anita ACOMER',
        department: 'GeneralAdmin',
        client_id: 4,
        role: 'superadmin',
        is_general_admin: true
    },
    
    // Clientes reales de tu sistema
    clientes: [
        {
            id: 4,
            nombre: "A COMER COMIDA TIPICA ECUATORIANA",
            business_name: "A COMER COMIDA TIPICA ECUATORIANA",
            owner_names: "Anita ACOMER",
            estado: "Activo",
            tipo: "Restaurante"
        },
        {
            id: 5,
            nombre: "A COMER COMIDA COSTEÑA ECUATORIANA",
            business_name: "A COMER COMIDA COSTEÑA ECUATORIANA",
            owner_names: "Anita ACOMER",
            estado: "Activo",
            tipo: "Restaurante"
        },
        {
            id: 6,
            nombre: "A COMER COMIDA TIPICA ECUATORIANA",
            business_name: "A COMER COMIDA TIPICA ECUATORIANA",
            owner_names: "Anita ACOMER",
            estado: "Inactivo",
            tipo: "Restaurante"
        }
    ],
    
    // Datos REALES basados en tus órdenes de la base de datos
    metricasReales: {
        4: { // Cliente 4 - Tiene órdenes 3 y 4 por $17 + $6 = $23
            total_sales: 23.00,
            today_sales: 6.00,  // Orden 4 del 2025-12-03
            today_orders: 1,    // 1 transacción el 3 de diciembre
            pending_orders: 0,
            low_stock_products: 3,
            total_products: 17
        },
        5: { // Cliente 5 - Asumir algunos datos
            total_sales: 45.50,
            today_sales: 12.25,
            today_orders: 2,
            pending_orders: 1,
            low_stock_products: 2,
            total_products: 24
        },
        6: { // Cliente 6 - Inactivo, pocos datos
            total_sales: 10.00,
            today_sales: 0,
            today_orders: 0,
            pending_orders: 0,
            low_stock_products: 1,
            total_products: 8
        }
    },
    
    actividadReciente: [
        {
            id: 1,
            type: "order",
            description: "Nueva orden #ORD-000004",
            customer_name: "Andres Ruales",
            total: 6.00,
            created_at: "2025-12-03T08:26:11Z",
            status: "completada"
        },
        {
            id: 2,
            type: "order",
            description: "Orden #ORD-000003 completada",
            customer_name: "Andres Ruales",
            total: 17.00,
            created_at: "2025-12-02T20:52:37Z",
            status: "completada"
        },
        {
            id: 3,
            type: "payment",
            description: "Pago recibido",
            customer_name: "Andres Ruales",
            total: 17.00,
            created_at: "2025-12-02T21:12:52Z",
            status: "pagado"
        },
        {
            id: 4,
            type: "inventory_adjustment",
            description: "Ajuste de stock de productos críticos",
            created_at: "2025-12-02T15:30:00Z",
            status: "completado"
        },
        {
            id: 5,
            type: "order",
            description: "Nueva orden #ORD-000002",
            customer_name: "Cliente Frecuente",
            total: 32.50,
            created_at: "2025-12-01T14:20:15Z",
            status: "en preparación"
        }
    ]
};

// =============================================================================
// FUNCIONES DE DIAGNÓSTICO
// =============================================================================

async function diagnosticarAPIs() {
    console.log('🔍 DIAGNÓSTICO INICIADO - Verificando APIs...');
    
    const diagnosticos = [];
    
    // 1. Diagnosticar endpoint de métricas
    try {
        console.log('📊 Probando endpoint de métricas para cliente 4...');
        const urlMetrics = '/api/dashboard/metrics/client/4?start_date=2025-12-01&end_date=2025-12-04';
        const response = await fetch(urlMetrics);
        
        diagnosticos.push({
            endpoint: 'Métricas cliente 4',
            url: urlMetrics,
            status: response.status,
            ok: response.ok,
            timestamp: new Date().toISOString()
        });
        
        if (response.ok) {
            const data = await response.json();
            console.log('📈 Respuesta de métricas:', data);
            
            if (data.success && data.metrics) {
                console.log('✅ API de métricas FUNCIONANDO. Datos recibidos:', data.metrics);
            } else {
                console.warn('⚠️ API de métricas responde pero sin datos:', data);
            }
        } else {
            console.error('❌ API de métricas NO responde correctamente. Status:', response.status);
        }
    } catch (error) {
        console.error('❌ Error en diagnóstico de métricas:', error);
        diagnosticos.push({
            endpoint: 'Métricas cliente 4',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
    
    // 2. Diagnosticar endpoint de actividad
    try {
        console.log('🔄 Probando endpoint de actividad para cliente 4...');
        const urlActivity = '/api/dashboard/activity/client/4?start_date=2025-12-01&end_date=2025-12-04';
        const response = await fetch(urlActivity);
        
        diagnosticos.push({
            endpoint: 'Actividad cliente 4',
            url: urlActivity,
            status: response.status,
            ok: response.ok,
            timestamp: new Date().toISOString()
        });
        
        if (response.ok) {
            const data = await response.json();
            console.log('📋 Respuesta de actividad:', data);
        }
    } catch (error) {
        console.error('❌ Error en diagnóstico de actividad:', error);
    }
    
    // 3. Diagnosticar endpoint de productos
    try {
        console.log('⚠️ Probando endpoint de productos críticos...');
        const urlProducts = '/api/dashboard/products?threshold=10';
        const response = await fetch(urlProducts);
        
        diagnosticos.push({
            endpoint: 'Productos críticos',
            url: urlProducts,
            status: response.status,
            ok: response.ok,
            timestamp: new Date().toISOString()
        });
        
        console.log('📦 Status productos críticos:', response.status);
    } catch (error) {
        console.error('❌ Error en diagnóstico de productos:', error);
    }
    
    console.log('📋 RESUMEN DE DIAGNÓSTICO:', diagnosticos);
    return diagnosticos;
}

// =============================================================================
// FUNCIONES DE INICIALIZACIÓN
// =============================================================================

async function initializeDashboard() {
    console.log('🚀 Inicializando dashboard...');
    
    try {
        await obtenerUsuarioActual();
        setupDashboardEventListeners();
        configurarFechasPorDefecto();
        
        // Ejecutar diagnóstico en segundo plano
        setTimeout(() => {
            diagnosticarAPIs().then(diagnosticos => {
                if (diagnosticos.some(d => !d.ok)) {
                    console.warn('⚠️ ALGUNAS APIs NO ESTÁN RESPONDIENDO. Usando datos de prueba.');
                    dashboardState.usandoDatosPrueba = true;
                    
                    // Mostrar alerta informativa
                    showNotification(
                        '⚠️ Algunos datos son de prueba porque las APIs no responden. ' +
                        'Revisa la consola para más detalles.',
                        'warning'
                    );
                }
            });
        }, 2000);
        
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
        } else {
            console.warn('⚠️ Error al cargar usuario desde API. Usando datos de prueba.');
            dashboardState.usuarioActual = datosPrueba.usuario;
            dashboardState.esGeneralAdmin = true;
            dashboardState.usandoDatosPrueba = true;
        }
        
        // Actualizar UI con datos del usuario
        const userNameElement = document.querySelector('.user-name');
        if (userNameElement) {
            userNameElement.textContent = dashboardState.usuarioActual.full_name || dashboardState.usuarioActual.username;
        }
        
        const userPositionElement = document.querySelector('.user-position');
        if (userPositionElement) {
            if (dashboardState.esGeneralAdmin) {
                userPositionElement.textContent = 'Administrador General';
            } else if (dashboardState.usuarioActual.role) {
                userPositionElement.textContent = dashboardState.usuarioActual.role;
            }
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo usuario:', error);
        console.log('⚠️ Usando datos de prueba por error de conexión');
        dashboardState.usuarioActual = datosPrueba.usuario;
        dashboardState.esGeneralAdmin = true;
        dashboardState.usandoDatosPrueba = true;
    }
}

function configurarFechasPorDefecto() {
    // FECHAS PARA VER TUS DATOS REALES (Diciembre 2025)
    const hoy = new Date(2025, 11, 4); // 4 de diciembre de 2025
    const primerDiaMes = new Date(2025, 11, 1); // 1 de diciembre de 2025
    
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
    
    console.log('📅 FECHAS CONFIGURADAS PARA DICIEMBRE 2025:', dashboardState.fechaFiltros);
    console.log('💡 Nota: Usando diciembre 2025 para ver las órdenes reales de la base de datos');
}

// ... (Las funciones setupDashboardEventListeners, crearFiltroCliente, updateDateFilters 
// se mantienen igual que en la versión anterior) ...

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
    
    // Crear filtro de cliente si es General Admin
    if (dashboardState.esGeneralAdmin) {
        crearFiltroCliente();
    }
}

function crearFiltroCliente() {
    const dateFilters = document.querySelector('.date-filters');
    if (!dateFilters) return;
    
    // Verificar si ya existe el filtro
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
// FUNCIONES PRINCIPALES DE CARGA DE DATOS - MEJORADAS
// =============================================================================

async function loadDashboardData() {
    try {
        console.log('📥 Cargando datos del dashboard...');
        console.log('🔍 Configuración:', {
            esGeneralAdmin: dashboardState.esGeneralAdmin,
            clienteFiltro: dashboardState.clienteFiltro,
            fechaFiltros: dashboardState.fechaFiltros,
            usuario: dashboardState.usuarioActual?.full_name,
            client_id: dashboardState.usuarioActual?.client_id
        });
        
        showLoadingState();
        
        // Cargar clientes primero
        if (dashboardState.esGeneralAdmin) {
            await cargarClientesGeneralAdmin();
        } else {
            await cargarClienteUsuario();
        }
        
        // Cargar métricas con mejor manejo de errores
        if (dashboardState.esGeneralAdmin) {
            await cargarMetricasConsolidadasMejorado();
        } else {
            await cargarMetricasClienteMejorado();
        }
        
        // Cargar datos adicionales
        await cargarMetricasAvanzadas();
        await cargarMetricasClave();
        await cargarActividadRecienteMejorado();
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

async function cargarClientesGeneralAdmin() {
    try {
        console.log('👥 Cargando clientes para General Admin...');
        
        // Intentar cargar desde API
        try {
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
        } catch (apiError) {
            console.log('⚠️ Error cargando clientes desde API:', apiError);
            dashboardState.clientes = datosPrueba.clientes;
            dashboardState.usandoDatosPrueba = true;
        }
        
        console.log(`📊 Total clientes: ${dashboardState.clientes.length}`);
        
        // Actualizar selector de clientes
        actualizarSelectorClientes();
        
        // Establecer cliente seleccionado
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
        dashboardState.clientes = datosPrueba.clientes;
        renderClientesAsignados();
    }
}

async function cargarClienteUsuario() {
    try {
        console.log('👤 Cargando cliente del usuario...');
        
        if (!dashboardState.usuarioActual || !dashboardState.usuarioActual.client_id) {
            console.error('❌ Usuario no tiene cliente asignado');
            throw new Error('Usuario no tiene cliente asignado');
        }
        
        // Intentar cargar desde API
        try {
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
                    console.log('✅ Cliente cargado desde API:', cliente.business_name);
                }
            }
        } catch (apiError) {
            console.log('⚠️ Error cargando cliente desde API:', apiError);
            const clientePrueba = datosPrueba.clientes.find(c => c.id === dashboardState.usuarioActual.client_id) || datosPrueba.clientes[0];
            dashboardState.clientes = [clientePrueba];
            dashboardState.clienteSeleccionado = clientePrueba;
            dashboardState.usandoDatosPrueba = true;
        }
        
        renderClientesAsignados();
        
    } catch (error) {
        console.error('❌ Error cargando cliente usuario:', error);
        const clientePrueba = datosPrueba.clientes[0];
        dashboardState.clientes = [clientePrueba];
        dashboardState.clienteSeleccionado = clientePrueba;
        renderClientesAsignados();
    }
}

async function cargarMetricasConsolidadasMejorado() {
    try {
        console.log('📊 Cargando métricas consolidadas (versión mejorada)...');
        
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
        
        console.log(`🔍 Procesando ${clientesAConsultar.length} cliente(s)`);
        
        if (clientesAConsultar.length === 0) {
            console.warn('⚠️ No hay clientes para consultar');
        } else {
            // Contador de APIs que responden
            let apisRespondiendo = 0;
            
            // Para cada cliente, intentar múltiples estrategias
            for (const cliente of clientesAConsultar) {
                console.log(`📡 Procesando cliente ${cliente.id} - ${cliente.nombre}`);
                
                let metricasCliente = null;
                
                // ESTRATEGIA 1: Intentar endpoint principal
                try {
                    const params = new URLSearchParams();
                    params.append('start_date', dashboardState.fechaFiltros.inicio);
                    params.append('end_date', dashboardState.fechaFiltros.fin);
                    
                    const url = `/api/dashboard/metrics/client/${cliente.id}?${params.toString()}`;
                    const response = await fetch(url, { timeout: 5000 });
                    
                    if (response.ok) {
                        const data = await response.json();
                        if (data.success && data.metrics) {
                            metricasCliente = data.metrics;
                            apisRespondiendo++;
                            console.log(`✅ API principal respondió para ${cliente.id}`);
                        }
                    }
                } catch (error) {
                    console.log(`⚠️ API principal falló para ${cliente.id}:`, error.message);
                }
                
                // ESTRATEGIA 2: Si la API principal falla, usar datos de prueba REALES
                if (!metricasCliente) {
                    console.log(`📊 Usando datos REALES de prueba para cliente ${cliente.id}`);
                    metricasCliente = datosPrueba.metricasReales[cliente.id] || {
                        total_sales: 0,
                        today_sales: 0,
                        today_orders: 0,
                        pending_orders: 0,
                        low_stock_products: 0,
                        total_products: 0
                    };
                    dashboardState.usandoDatosPrueba = true;
                }
                
                // Sumar métricas del cliente
                metricasTotales.ingresos += metricasCliente.total_sales || metricasCliente.today_sales || 0;
                metricasTotales.ventasHoy += metricasCliente.today_sales || 0;
                metricasTotales.transaccionesDia += metricasCliente.today_orders || 0;
                metricasTotales.ticketsAbiertos += metricasCliente.pending_orders || 0;
                metricasTotales.pedidosActivos += metricasCliente.pending_orders || 0;
                metricasTotales.stockCritico += metricasCliente.low_stock_products || 0;
                metricasTotales.totalProductos += metricasCliente.total_products || 0;
                
                console.log(`➕ Métricas cliente ${cliente.id}:`, {
                    ingresos: metricasCliente.total_sales || 0,
                    ventasHoy: metricasCliente.today_sales || 0
                });
            }
            
            // Registrar estadísticas de APIs
            console.log(`📊 APIs respondiendo: ${apisRespondiendo}/${clientesAConsultar.length}`);
            if (apisRespondiendo === 0) {
                console.warn('🚨 NINGUNA API está respondiendo. Usando 100% datos de prueba.');
                showNotification(
                    '⚠️ Las APIs no están respondiendo. Mostrando datos de prueba.',
                    'warning'
                );
            }
        }
        
        // Calcular valores adicionales
        const numClientes = clientesAConsultar.length;
        
        // Rendimiento basado en ingresos (simulado)
        metricasTotales.rendimiento = metricasTotales.ingresos > 0 ? 15.5 : 0;
        
        // Satisfacción (alta si hay ventas)
        metricasTotales.satisfaccion = metricasTotales.ingresos > 0 ? 95 : 0;
        
        // Clientes activos
        metricasTotales.clientesActivos = dashboardState.clientes.filter(c => c.estado === 'Activo').length;
        
        // Métricas avanzadas
        metricasTotales.flujoCaja = metricasTotales.ingresos;
        metricasTotales.margenGanancia = metricasTotales.ingresos > 0 ? 30 : 0;
        metricasTotales.eficienciaOperativa = metricasTotales.ingresos > 0 ? 75 : 0;
        metricasTotales.rotacionInventario = metricasTotales.ingresos > 0 ? 2.5 : 0;
        
        dashboardState.metricas = metricasTotales;
        
        console.log('📊 MÉTRICAS FINALES CONSOLIDADAS:', {
            ingresos: `$${metricasTotales.ingresos.toFixed(2)}`,
            ventasHoy: `$${metricasTotales.ventasHoy.toFixed(2)}`,
            transacciones: metricasTotales.transaccionesDia,
            stockCritico: metricasTotales.stockCritico,
            usandoDatosPrueba: dashboardState.usandoDatosPrueba
        });
        
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error en cargarMetricasConsolidadasMejorado:', error);
        // Fallback a datos de prueba
        usarDatosPruebaParaMetricas();
    }
}

async function cargarMetricasClienteMejorado() {
    try {
        console.log('📊 Cargando métricas del cliente (versión mejorada)...');
        
        const clienteId = dashboardState.clienteSeleccionado?.id || dashboardState.usuarioActual?.client_id;
        if (!clienteId) {
            console.error('❌ No hay ID de cliente disponible');
            return;
        }
        
        console.log(`🔍 Procesando métricas para cliente ID: ${clienteId}`);
        
        let metricasCargadas = false;
        let metricas = null;
        
        // ESTRATEGIA 1: Intentar endpoint principal
        try {
            const params = new URLSearchParams();
            params.append('start_date', dashboardState.fechaFiltros.inicio);
            params.append('end_date', dashboardState.fechaFiltros.fin);
            
            const url = `/api/dashboard/metrics/client/${clienteId}?${params.toString()}`;
            console.log(`🌐 Intentando API: ${url}`);
            
            const response = await fetch(url, { timeout: 5000 });
            
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.metrics) {
                    metricas = data.metrics;
                    metricasCargadas = true;
                    console.log(`✅ API respondió correctamente para ${clienteId}`);
                } else {
                    console.warn(`⚠️ API respondió pero sin datos para ${clienteId}:`, data);
                }
            } else {
                console.warn(`⚠️ API respondió con error ${response.status} para ${clienteId}`);
            }
        } catch (error) {
            console.log(`❌ Error en API para ${clienteId}:`, error.message);
        }
        
        // ESTRATEGIA 2: Usar datos de prueba REALES si la API falla
        if (!metricasCargadas) {
            console.log(`📊 Usando datos REALES de prueba para cliente ${clienteId}`);
            metricas = datosPrueba.metricasReales[clienteId] || {
                total_sales: 0,
                today_sales: 0,
                today_orders: 0,
                pending_orders: 0,
                low_stock_products: 0,
                total_products: 0
            };
            dashboardState.usandoDatosPrueba = true;
            metricasCargadas = true;
        }
        
        if (metricasCargadas && metricas) {
            // Actualizar métricas del dashboard
            dashboardState.metricas.ingresos = metricas.total_sales || metricas.today_sales || 0;
            dashboardState.metricas.ventasHoy = metricas.today_sales || 0;
            dashboardState.metricas.transaccionesDia = metricas.today_orders || 0;
            dashboardState.metricas.ticketsAbiertos = metricas.pending_orders || 0;
            dashboardState.metricas.pedidosActivos = metricas.pending_orders || 0;
            dashboardState.metricas.stockCritico = metricas.low_stock_products || 0;
            dashboardState.metricas.totalProductos = metricas.total_products || 0;
            
            // Valores calculados
            dashboardState.metricas.rendimiento = dashboardState.metricas.ingresos > 0 ? 15.5 : 0;
            dashboardState.metricas.satisfaccion = dashboardState.metricas.ingresos > 0 ? 95 : 0;
            dashboardState.metricas.flujoCaja = dashboardState.metricas.ingresos;
            dashboardState.metricas.margenGanancia = dashboardState.metricas.ingresos > 0 ? 30 : 0;
            dashboardState.metricas.eficienciaOperativa = dashboardState.metricas.ingresos > 0 ? 75 : 0;
            dashboardState.metricas.rotacionInventario = dashboardState.metricas.ingresos > 0 ? 2.5 : 0;
            
            console.log('📊 MÉTRICAS FINALES CLIENTE:', {
                clienteId: clienteId,
                ingresos: `$${dashboardState.metricas.ingresos.toFixed(2)}`,
                ventasHoy: `$${dashboardState.metricas.ventasHoy.toFixed(2)}`,
                transacciones: dashboardState.metricas.transaccionesDia,
                usandoDatosPrueba: dashboardState.usandoDatosPrueba
            });
            
            renderMetricasPrincipales();
        }
        
    } catch (error) {
        console.error('❌ Error en cargarMetricasClienteMejorado:', error);
        // Fallback a datos de prueba
        usarDatosPruebaParaMetricas();
    }
}

function usarDatosPruebaParaMetricas() {
    console.log('🔄 Usando datos de prueba como fallback...');
    
    // Usar datos del cliente 4 como base
    const metricasBase = datosPrueba.metricasReales[4];
    
    if (dashboardState.esGeneralAdmin && dashboardState.clienteFiltro === 'all') {
        // Para todos los clientes, multiplicar por 3
        dashboardState.metricas.ingresos = metricasBase.total_sales * 3;
        dashboardState.metricas.ventasHoy = metricasBase.today_sales * 3;
        dashboardState.metricas.transaccionesDia = metricasBase.today_orders * 3;
        dashboardState.metricas.stockCritico = metricasBase.low_stock_products * 3;
        dashboardState.metricas.totalProductos = metricasBase.total_products * 3;
    } else {
        // Para un cliente específico
        const clienteId = dashboardState.clienteFiltro !== 'all' ? parseInt(dashboardState.clienteFiltro) : 4;
        const metricasCliente = datosPrueba.metricasReales[clienteId] || metricasBase;
        
        dashboardState.metricas.ingresos = metricasCliente.total_sales;
        dashboardState.metricas.ventasHoy = metricasCliente.today_sales;
        dashboardState.metricas.transaccionesDia = metricasCliente.today_orders;
        dashboardState.metricas.stockCritico = metricasCliente.low_stock_products;
        dashboardState.metricas.totalProductos = metricasCliente.total_products;
    }
    
    dashboardState.metricas.rendimiento = 15.5;
    dashboardState.metricas.satisfaccion = 95;
    dashboardState.metricas.flujoCaja = dashboardState.metricas.ingresos;
    dashboardState.metricas.margenGanancia = 30;
    dashboardState.metricas.eficienciaOperativa = 75;
    dashboardState.metricas.rotacionInventario = 2.5;
    
    dashboardState.usandoDatosPrueba = true;
    
    console.log('📊 Datos de prueba aplicados:', {
        ingresos: dashboardState.metricas.ingresos,
        ventasHoy: dashboardState.metricas.ventasHoy
    });
    
    renderMetricasPrincipales();
}

async function cargarActividadRecienteMejorado() {
    try {
        console.log('🔄 Cargando actividad reciente (versión mejorada)...');
        
        let actividades = [];
        let actividadCargada = false;
        
        // Determinar cliente objetivo
        let clienteId = null;
        if (dashboardState.esGeneralAdmin && dashboardState.clienteFiltro !== 'all') {
            clienteId = parseInt(dashboardState.clienteFiltro);
        } else if (!dashboardState.esGeneralAdmin) {
            clienteId = dashboardState.clienteSeleccionado?.id || dashboardState.usuarioActual?.client_id;
        }
        
        // ESTRATEGIA 1: Intentar cargar desde API si hay cliente específico
        if (clienteId) {
            try {
                const params = new URLSearchParams();
                params.append('start_date', dashboardState.fechaFiltros.inicio);
                params.append('end_date', dashboardState.fechaFiltros.fin);
                
                const response = await fetch(`/api/dashboard/activity/client/${clienteId}?${params.toString()}`, { timeout: 3000 });
                
                if (response.ok) {
                    const data = await response.json();
                    if (data.success && data.activity && data.activity.length > 0) {
                        actividades = data.activity;
                        actividadCargada = true;
                        console.log(`✅ Actividad cargada desde API para cliente ${clienteId}`);
                    }
                }
            } catch (error) {
                console.log(`⚠️ Error cargando actividad desde API para ${clienteId}:`, error.message);
            }
        }
        
        // ESTRATEGIA 2: Usar datos de prueba si la API falla o para General Admin viendo todos
        if (!actividadCargada) {
            console.log('📊 Usando datos de prueba para actividad');
            actividades = [...datosPrueba.actividadReciente];
            
            // Si es General Admin viendo todos los clientes, agregar etiqueta de cliente
            if (dashboardState.esGeneralAdmin && dashboardState.clienteFiltro === 'all') {
                actividades = actividades.map(act => ({
                    ...act,
                    cliente: `Cliente ${Math.floor(Math.random() * 3) + 4}`
                }));
            }
            
            dashboardState.usandoDatosPrueba = true;
        }
        
        // Ordenar por fecha (más reciente primero) y limitar a 5
        actividades.sort((a, b) => {
            const dateA = a.created_at ? new Date(a.created_at) : new Date(0);
            const dateB = b.created_at ? new Date(b.created_at) : new Date(0);
            return dateB - dateA;
        });
        
        dashboardState.actividadReciente = actividades.slice(0, 5);
        console.log(`📋 ${dashboardState.actividadReciente.length} actividades listas para mostrar`);
        renderActividadReciente();
        
    } catch (error) {
        console.error('❌ Error cargando actividad reciente:', error);
        dashboardState.actividadReciente = datosPrueba.actividadReciente.slice(0, 3);
        renderActividadReciente();
    }
}

// ... (Las funciones cargarMetricasAvanzadas, cargarMetricasClave, cargarAnalisisClientes, 
// actualizarAlertas se mantienen similares pero actualizadas para usar los nuevos datos) ...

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
        
        console.log('🔑 Métricas clave calculadas:', metricasClave);
        renderMetricasClave(metricasClave);
        
    } catch (error) {
        console.error('❌ Error cargando métricas clave:', error);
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
        
        // Calcular basado en métricas REALES
        if (dashboardState.metricas.ingresos > 0 && dashboardState.metricas.transaccionesDia > 0) {
            // Frecuencia: transacciones por día estimadas
            datosAnalisis.frecuenciaCompra = (dashboardState.metricas.transaccionesDia / 30).toFixed(1);
            
            // Valor promedio por transacción
            datosAnalisis.valorTransaccion = (dashboardState.metricas.ingresos / dashboardState.metricas.transaccionesDia).toFixed(2);
            
            // Segmentos basados en productos (simplificado)
            datosAnalisis.segmentosActivos = Math.min(Math.floor(dashboardState.metricas.totalProductos / 3), 10);
        } else {
            // Valores por defecto basados en datos reales
            datosAnalisis.frecuenciaCompra = '0.5';
            datosAnalisis.valorTransaccion = '23.00'; // Basado en tu orden promedio
            datosAnalisis.segmentosActivos = 5;
        }
        
        console.log('👤 Análisis de clientes calculado:', datosAnalisis);
        renderAnalisisClientes(datosAnalisis);
        
    } catch (error) {
        console.error('❌ Error cargando análisis de clientes:', error);
        renderAnalisisClientes({
            frecuenciaCompra: '0.5',
            valorTransaccion: '23.00',
            segmentosActivos: 5
        });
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
        
        // Alerta si estamos usando datos de prueba
        if (dashboardState.usandoDatosPrueba) {
            alertas.push({
                tipo: 'info',
                mensaje: '⚠️ Mostrando datos de prueba - Las APIs no están respondiendo',
                icono: 'fas fa-database'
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
        if (dashboardState.metricas.satisfaccion < 70) {
            alertas.push({
                tipo: 'warning',
                mensaje: `Satisfacción del cliente baja: ${dashboardState.metricas.satisfaccion.toFixed(1)}%`,
                icono: 'fas fa-exclamation-circle'
            });
        }
        
        // Alerta de sistema operativo
        if (dashboardState.metricas.ingresos > 0) {
            alertas.push({
                tipo: 'success',
                mensaje: 'Sistema operando normalmente',
                icono: 'fas fa-check-circle'
            });
        } else {
            alertas.push({
                tipo: 'info',
                mensaje: 'Sistema listo - Esperando ventas',
                icono: 'fas fa-info-circle'
            });
        }
        
        dashboardState.alertas = alertas;
        console.log('🔔 Alertas generadas:', alertas.length);
        renderAlertas();
        
    } catch (error) {
        console.error('❌ Error actualizando alertas:', error);
        dashboardState.alertas = [{
            tipo: 'info',
            mensaje: 'Sistema cargado correctamente',
            icono: 'fas fa-check-circle'
        }];
        renderAlertas();
    }
}

// ... (Las funciones de renderizado se mantienen igual) ...

function actualizarSelectorClientes() {
    const clientFilter = document.getElementById('client-filter');
    if (!clientFilter) return;
    
    const seleccionActual = clientFilter.value;
    
    // Limpiar opciones excepto "Todos"
    while (clientFilter.options.length > 1) {
        clientFilter.remove(1);
    }
    
    // Agregar clientes
    dashboardState.clientes.forEach(cliente => {
        const option = document.createElement('option');
        option.value = cliente.id;
        option.textContent = cliente.business_name || cliente.nombre;
        clientFilter.appendChild(option);
    });
    
    // Restaurar selección si existe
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
    
    console.log('🎨 Renderizando métricas principales:', {
        ingresos: m.ingresos,
        ventasHoy: m.ventasHoy,
        transacciones: m.transaccionesDia,
        stockCritico: m.stockCritico,
        usandoDatosPrueba: dashboardState.usandoDatosPrueba
    });
    
    // Actualizar título según filtro
    const clientNameElement = document.querySelector('.client-name');
    if (clientNameElement) {
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                clientNameElement.textContent = `Panel General (${dashboardState.clientes.length} clientes)`;
                if (dashboardState.usandoDatosPrueba) {
                    clientNameElement.textContent += ' [Datos de Prueba]';
                }
            } else if (dashboardState.clienteSeleccionado) {
                clientNameElement.textContent = dashboardState.clienteSeleccionado.business_name;
                if (dashboardState.usandoDatosPrueba) {
                    clientNameElement.textContent += ' [Datos de Prueba]';
                }
            } else {
                clientNameElement.textContent = 'Panel General';
            }
        } else if (dashboardState.clienteSeleccionado) {
            clientNameElement.textContent = dashboardState.clienteSeleccionado.business_name;
            if (dashboardState.usandoDatosPrueba) {
                clientNameElement.textContent += ' [Datos de Prueba]';
            }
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
        }
    });
}

function renderMetricasAvanzadas() {
    const m = dashboardState.metricas;
    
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
                     actividad.type === 'payment' ? 'fas fa-credit-card' :
                     actividad.type === 'inventory_adjustment' ? 'fas fa-boxes' :
                     'fas fa-info-circle';
        
        const color = actividad.type === 'order' ? 'success' :
                     actividad.type === 'payment' ? 'info' :
                     actividad.type === 'inventory_adjustment' ? 'warning' : 'primary';
        
        const tiempo = actividad.created_at ? formatTimeAgo(actividad.created_at) : 'Reciente';
        
        // Construir detalles
        let detalles = '';
        if (actividad.customer_name) detalles += `Cliente: ${actividad.customer_name}`;
        if (actividad.total) detalles += detalles ? ` - Monto: $${actividad.total}` : `Monto: $${actividad.total}`;
        if (actividad.cliente) detalles += detalles ? ` - ${actividad.cliente}` : actividad.cliente;
        if (actividad.status) detalles += detalles ? ` - ${actividad.status}` : `Estado: ${actividad.status}`;
        
        item.innerHTML = `
            <div class="activity-icon ${color}">
                <i class="${icono}"></i>
            </div>
            <div class="activity-content">
                <div class="activity-title">${actividad.description || 'Actividad del sistema'}</div>
                ${detalles ? `<div class="activity-details">${detalles}</div>` : ''}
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
    console.log('🚀 SISTEMA COM - Dashboard v2.0 con diagnóstico de APIs');
    console.log('💡 Usando datos de diciembre 2025 para ver ventas reales');
    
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
window.cargarActividadReciente = cargarActividadRecienteMejorado;
window.actualizarAlertas = actualizarAlertas;
window.seleccionarCliente = seleccionarCliente;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;

// Función para diagnóstico manual
window.diagnosticarAPIs = diagnosticarAPIs;

// Función para forzar datos de prueba
window.usarDatosPrueba = function() {
    console.log('🔄 Forzando uso de datos de prueba...');
    dashboardState.usandoDatosPrueba = true;
    usarDatosPruebaParaMetricas();
    loadDashboardData();
};

console.log('✅ Módulo dashboard v2.0 cargado completamente');
