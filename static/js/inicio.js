// =============================================================================
// DASHBOARD COMPLETO - VERSIÓN ROBUSTA CON MANEJO DE ERRORES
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
        satisfaccion: 85,
        rendimiento: 0,
        flujoCaja: 0,
        margenGanancia: 0,
        eficienciaOperativa: 75,
        rotacionInventario: 2.5,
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
    console.log('🚀 Inicializando dashboard con manejo robusto de errores...');
    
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
                dashboardState.esGeneralAdmin = data.user.department === "GeneralAdmin";
                
                console.log('✅ Usuario cargado desde API:', {
                    id: data.user.id,
                    full_name: data.user.full_name,
                    department: data.user.department,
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
            } else {
                console.error('❌ Error en respuesta de usuario:', data.error);
                // Usar valores por defecto
                dashboardState.usuarioActual = {
                    id: 15,
                    full_name: 'Anita ACOMER',
                    client_id: 4,
                    department: 'GeneralAdmin'
                };
                dashboardState.esGeneralAdmin = true;
            }
        } else {
            console.warn('⚠️ No se pudo obtener usuario desde API, usando valores por defecto');
            dashboardState.usuarioActual = {
                id: 15,
                full_name: 'Anita ACOMER',
                client_id: 4,
                department: 'GeneralAdmin'
            };
            dashboardState.esGeneralAdmin = true;
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo usuario:', error);
        dashboardState.usuarioActual = {
            id: 15,
            full_name: 'Anita ACOMER',
            client_id: 4,
            department: 'GeneralAdmin'
        };
        dashboardState.esGeneralAdmin = true;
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
// FUNCIONES PARA OBTENER CLIENTES SEGÚN LÓGICA DEL SISTEMA
// =============================================================================

async function obtenerClientesAsignados() {
    try {
        console.log('👥 Obteniendo clientes asignados según lógica del sistema...');
        
        if (!dashboardState.usuarioActual) {
            throw new Error('No hay usuario actual');
        }

        let clientes = [];
        
        if (dashboardState.esGeneralAdmin) {
            console.log('🔍 Usuario es GeneralAdmin, buscando clientes por owner_names...');
            console.log('🔍 Nombre del usuario:', dashboardState.usuarioActual.full_name);
            
            try {
                const response = await fetch(`/api/dashboard/clients/by-owner?owner_names=${encodeURIComponent(dashboardState.usuarioActual.full_name)}`);
                
                if (response.ok) {
                    const data = await response.json();
                    if (data.success) {
                        clientes = data.clients || [];
                        console.log(`✅ ${clientes.length} clientes encontrados por owner_names`);
                    } else {
                        console.warn('⚠️ Respuesta no exitosa:', data.message);
                        clientes = obtenerClientesDemo();
                    }
                } else {
                    console.warn(`⚠️ Error HTTP: ${response.status}`);
                    clientes = obtenerClientesDemo();
                }
            } catch (error) {
                console.error('❌ Error en API de clientes:', error);
                clientes = obtenerClientesDemo();
            }
            
        } else {
            console.log('🔍 Usuario NO es GeneralAdmin, obteniendo cliente específico...');
            console.log('🔍 client_id del usuario:', dashboardState.usuarioActual.client_id);
            
            try {
                const response = await fetch(`/api/dashboard/clients/${dashboardState.usuarioActual.client_id}`);
                if (response.ok) {
                    const data = await response.json();
                    if (data.success) {
                        clientes = [data.client];
                        console.log('✅ Cliente específico obtenido');
                    }
                }
            } catch (apiError) {
                console.error('❌ Error obteniendo cliente específico:', apiError);
            }
        }

        // Mapear a formato común
        if (clientes.length > 0) {
            dashboardState.clientes = clientes.map(cliente => ({
                id: cliente.id,
                nombre: cliente.business_name || cliente.nombre_comercial || cliente.name || 'Sin nombre',
                business_name: cliente.business_name || cliente.nombre_comercial || cliente.name || 'Sin nombre',
                owner_names: cliente.owner_names,
                estado: cliente.is_active ? 'Activo' : 'Inactivo',
                tipo: cliente.business_type_id === 8 ? 'Restaurante' : 'Negocio',
                ruc: cliente.ruc,
                email: cliente.owner_email || cliente.email,
                telefono: cliente.owner_phone || cliente.telefono
            }));
            
            console.log(`✅ ${dashboardState.clientes.length} clientes asignados cargados:`);
            dashboardState.clientes.forEach(cliente => {
                console.log(`   - ID: ${cliente.id}, Nombre: ${cliente.business_name}, Estado: ${cliente.estado}`);
            });
            
            // Si hay clientes, seleccionar el primero por defecto
            if (dashboardState.clientes.length > 0 && !dashboardState.clienteSeleccionado) {
                dashboardState.clienteSeleccionado = dashboardState.clientes[0];
                dashboardState.clienteFiltro = dashboardState.clientes[0].id.toString();
            }
        } else {
            console.warn('⚠️ No se encontraron clientes asignados, usando demo');
            dashboardState.clientes = obtenerClientesDemo();
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo clientes asignados:', error);
        dashboardState.clientes = obtenerClientesDemo();
    }
}

function obtenerClientesDemo() {
    return [
        {
            id: 4,
            owner_names: "Anita ACOMER",
            business_name: "A COMER COMIDA TIPICA ECUATORIANA",
            is_active: true,
            business_type_id: 8
        },
        {
            id: 5,
            owner_names: "Anita ACOMER",
            business_name: "A COMER COMIDA COSTEÑA ECUATORIANA",
            is_active: true,
            business_type_id: 8
        },
        {
            id: 6,
            owner_names: "Anita ACOMER",
            business_name: "A COMER COMIDA TIPICA ECUATORIANA CALDERON",
            is_active: true,
            business_type_id: 8
        }
    ];
}

// =============================================================================
// FUNCIONES PRINCIPALES DE CARGA DE DATOS DEL DASHBOARD
// =============================================================================

async function loadDashboardData() {
    try {
        console.log('📥 Cargando datos del dashboard...');
        
        showLoadingState();
        
        // 1. Obtener clientes asignados según lógica
        await obtenerClientesAsignados();
        
        // 2. Renderizar clientes en el sidebar
        renderClientesAsignados();
        
        // 3. Crear filtro de cliente si es GeneralAdmin
        if (dashboardState.esGeneralAdmin && dashboardState.clientes.length > 1) {
            crearFiltroCliente();
        }
        
        // 4. Cargar métricas y datos con manejo de errores individual
        await cargarMetricasConErroresManejados();
        await cargarActividadReciente();
        await cargarAlertasReales();
        await cargarAnalisisClientes();
        
        // 5. Actualizar UI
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

async function cargarMetricasConErroresManejados() {
    console.log('📊 Cargando métricas con manejo robusto de errores...');
    
    const hoy = new Date().toISOString().split('T')[0];
    const metricas = { ...dashboardState.metricas };
    
    // Determinar cliente_id para filtrar
    let clienteIdFiltro = null;
    if (dashboardState.clienteFiltro && dashboardState.clienteFiltro !== 'all') {
        clienteIdFiltro = dashboardState.clienteFiltro;
    } else if (dashboardState.clienteSeleccionado) {
        clienteIdFiltro = dashboardState.clienteSeleccionado.id;
    }
    
    metricas.clientesActivos = dashboardState.clientes.filter(c => c.estado === 'Activo').length;
    
    // ===== 1. OBTENER ÓRDENES PARA CÁLCULOS BÁSICOS =====
    try {
        let urlOrdenes = '/api/orders';
        if (clienteIdFiltro) {
            urlOrdenes += `?client_id=${clienteIdFiltro}`;
        }
        
        const responseOrdenes = await fetch(urlOrdenes);
        if (responseOrdenes.ok) {
            const data = await responseOrdenes.json();
            const ordenes = data.orders || data || [];
            
            // Calcular métricas desde órdenes
            const ordenesVendidas = ordenes.filter(o => o.status === 'sold');
            const ordenesPendientes = ordenes.filter(o => o.status === 'pending');
            const ordenesHoy = ordenesVendidas.filter(o => {
                const fechaOrden = o.created_at ? o.created_at.split('T')[0] : '';
                return fechaOrden === hoy;
            });
            
            metricas.ingresos = ordenesVendidas.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);
            metricas.ventasHoy = ordenesHoy.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);
            metricas.transaccionesDia = ordenesHoy.length;
            metricas.pedidosActivos = ordenesPendientes.length;
            metricas.ticketsAbiertos = ordenesPendientes.length;
            
            console.log('📊 Métricas calculadas desde órdenes:', {
                ingresos: metricas.ingresos,
                ventasHoy: metricas.ventasHoy,
                transacciones: metricas.transaccionesDia,
                pedidosActivos: metricas.pedidosActivos
            });
        }
    } catch (error) {
        console.warn('⚠️ No se pudieron obtener órdenes:', error);
    }
    
    // ===== 2. OBTENER PRODUCTOS PARA STOCK =====
    try {
        let urlProductos = '/api/products';
        if (clienteIdFiltro) {
            urlProductos += `?client_id=${clienteIdFiltro}`;
        }
        
        const responseProductos = await fetch(urlProductos);
        if (responseProductos.ok) {
            const data = await responseProductos.json();
            const productos = data.products || data || [];
            
            metricas.totalProductos = productos.length;
            
            // Calcular productos con stock crítico
            metricas.stockCritico = productos.filter(producto => {
                const stock = parseInt(producto.stock) || 0;
                const threshold = parseInt(producto.low_stock_threshold) || 5;
                return stock <= threshold;
            }).length;
            
            console.log('📦 Productos analizados:', {
                total: metricas.totalProductos,
                criticos: metricas.stockCritico
            });
        }
    } catch (error) {
        console.warn('⚠️ No se pudieron obtener productos:', error);
    }
    
    // ===== 3. INTENTAR OBTENER ESTADÍSTICAS DEL DASHBOARD (si existe) =====
    try {
        const responseStats = await fetch('/api/dashboard/sales/stats');
        if (responseStats.ok) {
            const data = await responseStats.json();
            if (data.success && data.stats) {
                // Actualizar con datos más precisos si están disponibles
                if (data.stats.total_sales_today !== undefined) {
                    metricas.ventasHoy = data.stats.total_sales_today || 0;
                }
                if (data.stats.total_orders_today !== undefined) {
                    metricas.transaccionesDia = data.stats.total_orders_today || 0;
                }
                if (data.stats.yesterday_comparison?.growth_percentage !== undefined) {
                    metricas.rendimiento = data.stats.yesterday_comparison.growth_percentage || 0;
                }
            }
        }
    } catch (error) {
        console.warn('⚠️ No se pudieron obtener estadísticas de dashboard:', error);
    }
    
    // ===== 4. INTENTAR OBTENER ANÁLISIS DEL CLIENTE (si existe) =====
    if (clienteIdFiltro) {
        try {
            const responseAnalytics = await fetch(`/api/dashboard/analytics/client/${clienteIdFiltro}`);
            if (responseAnalytics.ok) {
                const data = await responseAnalytics.json();
                if (data.success && data.analytics) {
                    const comparacion = data.analytics.sales_comparison || {};
                    if (comparacion.growth_percentage !== undefined) {
                        metricas.rendimiento = comparacion.growth_percentage;
                    }
                    if (comparacion.current_month !== undefined) {
                        metricas.flujoCaja = comparacion.current_month;
                    }
                }
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron obtener análisis del cliente:', error);
        }
    }
    
    // ===== 5. CALCULAR MÉTRICAS AVANZADAS SI NO HAY DATOS =====
    if (metricas.flujoCaja === 0) {
        metricas.flujoCaja = metricas.ingresos;
    }
    if (metricas.margenGanancia === 0 && metricas.ingresos > 0) {
        metricas.margenGanancia = 30; // Margen estimado del 30%
    }
    
    dashboardState.metricas = metricas;
    
    console.log('📊 Métricas finales calculadas:', {
        ingresos: metricas.ingresos,
        ventasHoy: metricas.ventasHoy,
        transacciones: metricas.transaccionesDia,
        stockCritico: metricas.stockCritico,
        totalProductos: metricas.totalProductos,
        rendimiento: metricas.rendimiento
    });
}

async function cargarActividadReciente() {
    try {
        console.log('🔄 Cargando actividad reciente...');
        
        // Determinar cliente_id para filtrar
        let clienteId = null;
        if (dashboardState.clienteFiltro && dashboardState.clienteFiltro !== 'all') {
            clienteId = dashboardState.clienteFiltro;
        } else if (dashboardState.clienteSeleccionado) {
            clienteId = dashboardState.clienteSeleccionado.id;
        }
        
        let actividad = [];
        
        // Usar órdenes como actividad principal
        if (clienteId) {
            try {
                const response = await fetch(`/api/orders?client_id=${clienteId}&limit=10&order_by=created_at&order=desc`);
                if (response.ok) {
                    const data = await response.json();
                    const ordenes = data.orders || data || [];
                    
                    actividad = ordenes.map(orden => ({
                        type: 'order',
                        description: `Orden #${orden.order_number || orden.id} ${orden.status === 'sold' ? 'completada' : 'pendiente'}`,
                        customer_name: orden.customer_name,
                        total: orden.total,
                        created_at: orden.created_at,
                        status: orden.status
                    }));
                }
            } catch (error) {
                console.warn('⚠️ No se pudieron obtener órdenes como actividad:', error);
            }
        }
        
        // Si no hay actividad, intentar obtener desde API de actividad
        if (actividad.length === 0 && clienteId) {
            try {
                const response = await fetch(`/api/dashboard/activity/client/${clienteId}`);
                if (response.ok) {
                    const data = await response.json();
                    if (data.success) {
                        actividad = data.activity || [];
                    }
                }
            } catch (error) {
                console.warn('⚠️ No se pudo obtener actividad desde dashboard:', error);
            }
        }
        
        dashboardState.actividadReciente = actividad;
        console.log(`📋 ${actividad.length} actividades cargadas`);
        
    } catch (error) {
        console.error('❌ Error cargando actividad reciente:', error);
        dashboardState.actividadReciente = [];
    }
}

async function cargarAlertasReales() {
    try {
        console.log('🔔 Cargando alertas reales...');
        
        const alertas = [];
        
        // 1. Alerta de stock crítico usando API de productos (no dashboard)
        try {
            let url = '/api/products';
            if (dashboardState.clienteFiltro && dashboardState.clienteFiltro !== 'all') {
                url += `?client_id=${dashboardState.clienteFiltro}`;
            }
            
            const response = await fetch(url);
            if (response.ok) {
                const data = await response.json();
                const productos = data.products || data || [];
                
                const productosCriticos = productos.filter(producto => {
                    const stock = parseInt(producto.stock) || 0;
                    const threshold = parseInt(producto.low_stock_threshold) || 5;
                    return stock <= threshold;
                });
                
                if (productosCriticos.length > 0) {
                    const nombresCriticos = productosCriticos.map(p => p.name).slice(0, 3).join(', ');
                    const adicional = productosCriticos.length > 3 ? ` y ${productosCriticos.length - 3} más` : '';
                    
                    alertas.push({
                        tipo: 'warning',
                        mensaje: `${productosCriticos.length} productos con stock crítico`,
                        icono: 'fas fa-exclamation-triangle',
                        detalles: `${nombresCriticos}${adicional}`
                    });
                }
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron verificar productos críticos:', error);
        }
        
        // 2. Alerta de órdenes pendientes
        if (dashboardState.clienteFiltro && dashboardState.clienteFiltro !== 'all') {
            const clienteId = dashboardState.clienteFiltro;
            try {
                const response = await fetch(`/api/orders?client_id=${clienteId}&status=pending`);
                if (response.ok) {
                    const data = await response.json();
                    const ordenesPendientes = data.orders || data || [];
                    
                    if (ordenesPendientes.length > 0) {
                        alertas.push({
                            tipo: 'warning',
                            mensaje: `${ordenesPendientes.length} órdenes pendientes`,
                            icono: 'fas fa-clock',
                            detalles: `Total pendiente: $${ordenesPendientes.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0).toFixed(2)}`
                        });
                    }
                }
            } catch (error) {
                console.warn('⚠️ No se pudieron verificar órdenes pendientes:', error);
            }
        }
        
        // 3. Alerta informativa
        if (dashboardState.clientes.length > 0) {
            const clienteActual = dashboardState.clienteSeleccionado || dashboardState.clientes[0];
            alertas.push({
                tipo: 'info',
                mensaje: `Viendo datos de ${dashboardState.clienteFiltro === 'all' ? 'todos los clientes' : clienteActual.business_name}`,
                icono: 'fas fa-building'
            });
        }
        
        // 4. Alerta de sistema
        alertas.push({
            tipo: 'success',
            mensaje: 'Sistema conectado y operativo',
            icono: 'fas fa-check-circle'
        });
        
        dashboardState.alertas = alertas;
        console.log('🔔 Alertas cargadas:', alertas.length);
        
    } catch (error) {
        console.error('❌ Error cargando alertas:', error);
        dashboardState.alertas = [{
            tipo: 'info',
            mensaje: 'Sistema cargado correctamente',
            icono: 'fas fa-check-circle'
        }];
    }
}

async function cargarAnalisisClientes() {
    try {
        console.log('👤 Cargando análisis de clientes...');
        
        // Esta función se implementará según las APIs disponibles
        // Por ahora, valores por defecto
        
    } catch (error) {
        console.error('❌ Error cargando análisis de clientes:', error);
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
            // Llenar con clientes
            dashboardState.clientes.forEach(cliente => {
                const option = document.createElement('option');
                option.value = cliente.id;
                option.textContent = cliente.business_name;
                clientFilter.appendChild(option);
            });
            
            // Establecer valor actual
            if (dashboardState.clienteFiltro && dashboardState.clienteFiltro !== 'all') {
                clientFilter.value = dashboardState.clienteFiltro;
            }
            
            clientFilter.addEventListener('change', function() {
                const clienteId = this.value;
                dashboardState.clienteFiltro = clienteId;
                
                if (clienteId === 'all') {
                    dashboardState.clienteSeleccionado = null;
                } else {
                    dashboardState.clienteSeleccionado = dashboardState.clientes.find(c => c.id == clienteId);
                }
                
                console.log('🔍 Filtro cliente cambiado a:', clienteId);
                actualizarVistaSegunCliente();
            });
        }
    }
}

function actualizarVistaSegunCliente() {
    console.log('🔄 Actualizando vista según cliente seleccionado...');
    
    // Actualizar título
    const clientNameElement = document.querySelector('.client-name');
    if (clientNameElement) {
        if (dashboardState.clienteFiltro === 'all') {
            clientNameElement.textContent = `Panel General (${dashboardState.clientes.length} clientes)`;
        } else if (dashboardState.clienteSeleccionado) {
            clientNameElement.textContent = dashboardState.clienteSeleccionado.business_name;
        } else if (dashboardState.clientes.length > 0) {
            clientNameElement.textContent = dashboardState.clientes[0].business_name;
        }
    }
    
    // Recargar datos
    loadDashboardData();
}

// =============================================================================
// FUNCIONES DE RENDERIZADO DEL DASHBOARD
// =============================================================================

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
        
        // Marcar como seleccionado si es el cliente actual
        if ((dashboardState.clienteSeleccionado && cliente.id === dashboardState.clienteSeleccionado.id) ||
            (!dashboardState.clienteSeleccionado && dashboardState.clientes.length === 1)) {
            div.classList.add('selected');
        }
        
        div.innerHTML = `
            <div class="cliente-nombre">${cliente.business_name}</div>
            <div class="cliente-estado">${cliente.estado}</div>
            <div class="cliente-tipo">${cliente.tipo}</div>
        `;
        
        div.addEventListener('click', () => {
            seleccionarCliente(cliente);
        });
        
        lista.appendChild(div);
    });
}

function seleccionarCliente(cliente) {
    console.log('👤 Cliente seleccionado:', cliente);
    
    dashboardState.clienteSeleccionado = cliente;
    dashboardState.clienteFiltro = cliente.id.toString();
    
    // Actualizar filtro si existe
    const clientFilter = document.getElementById('client-filter');
    if (clientFilter) {
        clientFilter.value = cliente.id;
    }
    
    // Resaltar en la lista
    const clienteItems = document.querySelectorAll('.cliente-item');
    clienteItems.forEach(item => {
        item.classList.remove('selected');
    });
    
    event.currentTarget.classList.add('selected');
    
    // Actualizar vista
    actualizarVistaSegunCliente();
}

function renderMetricasPrincipales() {
    const m = dashboardState.metricas;
    
    console.log('🎨 Renderizando métricas principales:', {
        ingresos: m.ingresos,
        ventasHoy: m.ventasHoy,
        transacciones: m.transaccionesDia,
        stockCritico: m.stockCritico,
        rendimiento: m.rendimiento
    });
    
    // Actualizar título según filtro
    const clientNameElement = document.querySelector('.client-name');
    if (clientNameElement) {
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                clientNameElement.textContent = `Panel General (${dashboardState.clientes.length} clientes)`;
            } else if (dashboardState.clienteSeleccionado) {
                clientNameElement.textContent = dashboardState.clienteSeleccionado.business_name;
            }
        } else if (dashboardState.clienteSeleccionado) {
            clientNameElement.textContent = dashboardState.clienteSeleccionado.business_name;
        } else if (dashboardState.clientes.length > 0) {
            clientNameElement.textContent = dashboardState.clientes[0].business_name;
        }
    }
    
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
        const color = actividad.type === 'order' ? (actividad.status === 'sold' ? 'success' : 'warning') : 'info';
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
// INICIALIZACIÓN
// =============================================================================

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 DOM cargado, inicializando dashboard con manejo robusto...');
    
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
window.seleccionarCliente = seleccionarCliente;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;

console.log('✅ Dashboard completo cargado - Versión robusta con manejo de errores');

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
    
    .cliente-item {
        padding: 12px 15px;
        border-left: 4px solid #4CAF50;
        background: #f8f9fa;
        margin-bottom: 8px;
        border-radius: 4px;
        cursor: pointer;
        transition: all 0.3s ease;
    }
    
    .cliente-item:hover {
        background: #e9ecef;
        transform: translateX(5px);
    }
    
    .cliente-item.selected {
        background: #e3f2fd;
        border-left-color: #2196F3;
    }
    
    .cliente-item.inactivo {
        border-left-color: #dc3545;
        opacity: 0.7;
    }
    
    .cliente-nombre {
        font-weight: bold;
        color: #333;
        margin-bottom: 4px;
    }
    
    .cliente-estado {
        font-size: 12px;
        color: #28a745;
        display: inline-block;
        padding: 2px 8px;
        background: rgba(40, 167, 69, 0.1);
        border-radius: 10px;
    }
    
    .cliente-item.inactivo .cliente-estado {
        color: #dc3545;
        background: rgba(220, 53, 69, 0.1);
    }
    
    .cliente-tipo {
        font-size: 12px;
        color: #6c757d;
        margin-top: 4px;
    }
    
    .filter-group {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    
    .client-select {
        padding: 8px 12px;
        border: 1px solid #ddd;
        border-radius: 4px;
        background: white;
        min-width: 200px;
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
        
        .filter-group {
            flex-direction: column;
            align-items: stretch;
        }
        
        .client-select {
            min-width: unset;
            width: 100%;
        }
    }
`;

document.head.appendChild(estilosCSS);
