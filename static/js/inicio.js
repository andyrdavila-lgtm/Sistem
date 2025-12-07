// =============================================================================
// DASHBOARD COMPLETO - VERSIÓN ACTUALIZADA CON NUEVAS APIs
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
        margenGanancia: 30,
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
    datosGrafica: [],
    
    // Datos brutos para filtrar en frontend
    datosBrutos: {
        ordenes: [],
        productos: [],
        ventasTotales: 0
    }
};

// =============================================================================
// FUNCIONES DE INICIALIZACIÓN DEL DASHBOARD
// =============================================================================

async function initializeDashboard() {
    console.log('🚀 Inicializando dashboard con APIs actualizadas...');
    
    try {
        await obtenerUsuarioActual();
        setupDashboardEventListeners();
        configurarFechasPorDefecto();
        
        // Cargar clientes primero
        await obtenerClientesAsignados();
        
        // Luego cargar datos del dashboard
        await loadDashboardData();
        
        console.log('✅ Dashboard inicializado correctamente');
    } catch (error) {
        console.error('❌ Error inicializando dashboard:', error);
        showNotification('Error al inicializar dashboard', 'error');
    }
}

async function obtenerUsuarioActual() {
    try {
        console.log('🔍 Obteniendo usuario actual desde API...');
        const response = await fetch('/api/dashboard/current-user');
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                dashboardState.usuarioActual = data.user;
                dashboardState.esGeneralAdmin = data.user.department === "GeneralAdmin";
                
                console.log('✅ Usuario cargado:', {
                    nombre: data.user.full_name,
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
                // Usar valores por defecto para desarrollo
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
        
        // Recargar datos del dashboard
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
                // Si hay error, usar el client_id del usuario como cliente
                clientes = [{
                    id: dashboardState.usuarioActual.client_id,
                    business_name: 'Mi Negocio',
                    is_active: true,
                    business_type_id: 8
                }];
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
            dashboardState.clienteSeleccionado = dashboardState.clientes[0];
            dashboardState.clienteFiltro = dashboardState.clientes[0].id.toString();
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo clientes asignados:', error);
        dashboardState.clientes = obtenerClientesDemo();
        dashboardState.clienteSeleccionado = dashboardState.clientes[0];
        dashboardState.clienteFiltro = dashboardState.clientes[0].id.toString();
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
        console.log('📥 Cargando datos del dashboard con APIs actualizadas...');
        console.log('🔍 Configuración actual:', {
            clienteFiltro: dashboardState.clienteFiltro,
            clienteSeleccionado: dashboardState.clienteSeleccionado?.business_name,
            esGeneralAdmin: dashboardState.esGeneralAdmin,
            fechaFiltros: dashboardState.fechaFiltros
        });
        
        showLoadingState();
        
        // Renderizar clientes en el sidebar
        renderClientesAsignados();
        
        // Crear filtro de cliente si es GeneralAdmin
        if (dashboardState.esGeneralAdmin && dashboardState.clientes.length > 1 && !document.getElementById('client-filter')) {
            crearFiltroCliente();
        }
        
        // Actualizar el filtro si existe
        actualizarFiltroClienteUI();
        
        // Cargar métricas, actividad y alertas usando las nuevas APIs
        await cargarMetricasReales();
        await cargarActividadReciente();
        await cargarAlertasReales();
        await cargarAnalisisClientes();
        
        // Actualizar UI
        renderMetricasPrincipales();
        renderActividadReciente();
        renderAlertas();
        renderAnalisisClientesUI();
        renderMetricasClave();
        
        // Inicializar gráfica con datos reales
        await inicializarGraficaVentas();
        
        hideLoadingState();
        console.log('✅ Datos del dashboard cargados correctamente');
        
    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showNotification('Error al cargar datos del dashboard', 'error');
        hideLoadingState();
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
            actualizarFiltroClienteUI();
            
            clientFilter.addEventListener('change', function() {
                const clienteId = this.value;
                dashboardState.clienteFiltro = clienteId;
                
                if (clienteId === 'all') {
                    dashboardState.clienteSeleccionado = null;
                    console.log('🔍 Filtro cambiado a: TODOS los clientes');
                } else {
                    dashboardState.clienteSeleccionado = dashboardState.clientes.find(c => c.id == clienteId);
                    console.log('🔍 Filtro cambiado a cliente:', dashboardState.clienteSeleccionado?.business_name);
                }
                
                loadDashboardData();
            });
        }
    }
}

function actualizarFiltroClienteUI() {
    const clientFilter = document.getElementById('client-filter');
    if (clientFilter) {
        // Actualizar el valor del filtro
        if (dashboardState.clienteFiltro) {
            clientFilter.value = dashboardState.clienteFiltro;
            console.log('🔍 Filtro actualizado en UI:', dashboardState.clienteFiltro);
        }
    }
}

// =============================================================================
// FUNCIONES ACTUALIZADAS PARA USAR LAS NUEVAS APIs
// =============================================================================

async function cargarMetricasReales() {
    try {
        console.log('📊 Cargando métricas reales desde API de resumen...');
        
        const clienteId = dashboardState.clienteFiltro;
        const fechaInicio = dashboardState.fechaFiltros.inicio;
        const fechaFin = dashboardState.fechaFiltros.fin;
        
        // Usar la API de resumen para obtener métricas rápidas
        try {
            let urlResumen = `/api/dashboard/summary?start_date=${fechaInicio}&end_date=${fechaFin}`;
            
            if (clienteId && clienteId !== 'all') {
                urlResumen += `&client_id=${clienteId}`;
            }
            
            console.log('🔍 URL resumen:', urlResumen);
            
            const response = await fetch(urlResumen);
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    const summary = data.summary;
                    
                    dashboardState.metricas = {
                        ingresos: summary.sold_sales || 0,
                        ventasHoy: summary.sold_sales || 0,
                        pedidosActivos: summary.pending_orders || 0,
                        stockCritico: summary.critical_stock || 0,
                        satisfaccion: 85,
                        rendimiento: summary.sold_orders > 0 ? Math.min((summary.sold_orders / 10) * 100, 100) : 0,
                        flujoCaja: summary.sold_sales || 0,
                        margenGanancia: 30,
                        eficienciaOperativa: 75,
                        rotacionInventario: 2.5,
                        transaccionesDia: summary.sold_orders || 0,
                        ticketsAbiertos: summary.pending_orders || 0,
                        totalProductos: summary.total_products || 0,
                        clientesActivos: dashboardState.clientes.filter(c => c.estado === 'Activo').length
                    };
                    
                    console.log('📊 Métricas desde API de resumen:', dashboardState.metricas);
                    return;
                }
            }
        } catch (error) {
            console.warn('⚠️ Error usando API de resumen, usando cálculo manual:', error);
        }
        
        // Si falla la API de resumen, usar cálculo manual
        console.log('🔍 Usando cálculo manual de métricas...');
        
        // Métricas por defecto (0 para todo)
        const metricas = {
            ingresos: 0,
            ventasHoy: 0,
            pedidosActivos: 0,
            stockCritico: 0,
            satisfaccion: 85,
            rendimiento: 0,
            flujoCaja: 0,
            margenGanancia: 30,
            eficienciaOperativa: 75,
            rotacionInventario: 2.5,
            transaccionesDia: 0,
            ticketsAbiertos: 0,
            totalProductos: 0,
            clientesActivos: dashboardState.clientes.filter(c => c.estado === 'Activo').length
        };
        
        // Obtener órdenes desde la API del dashboard
        try {
            let urlOrdenes = `/api/dashboard/orders?start_date=${fechaInicio}&end_date=${fechaFin}`;
            
            if (clienteId && clienteId !== 'all') {
                urlOrdenes += `&client_id=${clienteId}`;
            }
            
            console.log('🔍 URL órdenes:', urlOrdenes);
            
            const response = await fetch(urlOrdenes);
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    const ordenes = data.orders || [];
                    
                    // Calcular métricas desde órdenes
                    const ordenesVendidas = ordenes.filter(o => o.status === 'sold');
                    const ordenesPendientes = ordenes.filter(o => o.status === 'pending');
                    
                    // Filtrar órdenes del día actual
                    const hoy = new Date().toISOString().split('T')[0];
                    const ordenesHoy = ordenesVendidas.filter(o => {
                        const fechaOrden = o.created_at ? o.created_at.split('T')[0] : '';
                        return fechaOrden === hoy;
                    });
                    
                    metricas.ingresos = ordenesVendidas.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);
                    metricas.ventasHoy = ordenesHoy.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);
                    metricas.transaccionesDia = ordenesHoy.length;
                    metricas.pedidosActivos = ordenesPendientes.length;
                    metricas.ticketsAbiertos = ordenesPendientes.length;
                    
                    // Obtener productos desde la API del dashboard
                    let urlProductos = '/api/dashboard/products/list';
                    if (clienteId && clienteId !== 'all') {
                        urlProductos += `?client_id=${clienteId}`;
                    }
                    
                    const responseProductos = await fetch(urlProductos);
                    if (responseProductos.ok) {
                        const dataProductos = await responseProductos.json();
                        if (dataProductos.success) {
                            const productos = dataProductos.products || [];
                            
                            metricas.totalProductos = productos.length;
                            
                            // Calcular productos con stock crítico
                            metricas.stockCritico = productos.filter(producto => {
                                const stock = parseInt(producto.stock) || 0;
                                const threshold = parseInt(producto.low_stock_threshold) || 5;
                                return stock <= threshold;
                            }).length;
                        }
                    }
                    
                    // Calcular rendimiento
                    if (metricas.ingresos > 0) {
                        metricas.rendimiento = Math.min(Math.max((metricas.transaccionesDia / 10) * 100, 0), 100);
                    }
                    
                    // Calcular flujo de caja
                    metricas.flujoCaja = metricas.ingresos;
                    
                    dashboardState.metricas = metricas;
                    
                    console.log('📊 Métricas finales calculadas:', {
                        ingresos: metricas.ingresos,
                        ventasHoy: metricas.ventasHoy,
                        transacciones: metricas.transaccionesDia,
                        stockCritico: metricas.stockCritico,
                        totalProductos: metricas.totalProductos
                    });
                    return;
                }
            }
        } catch (error) {
            console.warn('⚠️ Error en cálculo manual de métricas:', error);
        }
        
        // Si todo falla, usar métricas por defecto
        dashboardState.metricas = metricas;
        
    } catch (error) {
        console.error('❌ Error cargando métricas:', error);
        dashboardState.metricas = {
            ingresos: 0,
            ventasHoy: 0,
            pedidosActivos: 0,
            stockCritico: 0,
            satisfaccion: 85,
            rendimiento: 0,
            flujoCaja: 0,
            margenGanancia: 30,
            eficienciaOperativa: 75,
            rotacionInventario: 2.5,
            transaccionesDia: 0,
            ticketsAbiertos: 0,
            totalProductos: 0,
            clientesActivos: 0
        };
    }
}

async function cargarActividadReciente() {
    try {
        console.log('🔄 Cargando actividad reciente desde dashboard API...');
        
        const clienteId = dashboardState.clienteFiltro;
        const fechaInicio = dashboardState.fechaFiltros.inicio;
        const fechaFin = dashboardState.fechaFiltros.fin;
        
        let urlActividad = `/api/dashboard/orders?limit=10&start_date=${fechaInicio}&end_date=${fechaFin}`;
        
        if (clienteId && clienteId !== 'all') {
            urlActividad += `&client_id=${clienteId}`;
        }
        
        console.log('🔍 URL actividad:', urlActividad);
        
        const response = await fetch(urlActividad);
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                const ordenes = data.orders || [];
                
                const actividad = ordenes.map(orden => ({
                    type: 'order',
                    description: `Orden #${orden.order_number || orden.id} ${orden.status === 'sold' ? 'completada' : 'pendiente'}`,
                    customer_name: orden.customer_name,
                    total: orden.total,
                    created_at: orden.created_at,
                    status: orden.status,
                    client_id: orden.client_id
                }));
                
                dashboardState.actividadReciente = actividad;
                console.log(`📋 ${actividad.length} actividades cargadas desde dashboard API`);
                return;
            }
        }
        
        // Si falla, mostrar mensaje vacío
        dashboardState.actividadReciente = [];
        console.log('📋 No se pudo cargar actividad desde API');
        
    } catch (error) {
        console.error('❌ Error cargando actividad reciente:', error);
        dashboardState.actividadReciente = [];
    }
}

async function cargarAlertasReales() {
    try {
        console.log('🔔 Cargando alertas reales...');
        
        const alertas = [];
        const clienteId = dashboardState.clienteFiltro;
        
        // 1. Alerta de stock crítico usando la API específica
        try {
            const response = await fetch('/api/dashboard/products/critical?threshold=5');
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.products && data.products.length > 0) {
                    
                    // Filtrar por cliente si no es "all"
                    let productosCriticos = data.products;
                    if (clienteId !== 'all') {
                        productosCriticos = productosCriticos.filter(p => p.client_id == clienteId);
                    }
                    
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
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron verificar productos críticos:', error);
        }
        
        // 2. Alerta de órdenes pendientes
        if (clienteId !== 'all') {
            try {
                const fechaInicio = dashboardState.fechaFiltros.inicio;
                const fechaFin = dashboardState.fechaFiltros.fin;
                
                let urlOrdenes = `/api/dashboard/orders?status=pending&start_date=${fechaInicio}&end_date=${fechaFin}`;
                urlOrdenes += `&client_id=${clienteId}`;
                
                const response = await fetch(urlOrdenes);
                if (response.ok) {
                    const data = await response.json();
                    if (data.success && data.orders && data.orders.length > 0) {
                        const ordenesPendientes = data.orders;
                        const totalPendiente = ordenesPendientes.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);
                        
                        alertas.push({
                            tipo: 'warning',
                            mensaje: `${ordenesPendientes.length} órdenes pendientes`,
                            icono: 'fas fa-clock',
                            detalles: `Total pendiente: $${totalPendiente.toFixed(2)}`
                        });
                    }
                }
            } catch (error) {
                console.warn('⚠️ No se pudieron verificar órdenes pendientes:', error);
            }
        }
        
        // 3. Alerta informativa del filtro actual
        if (dashboardState.clientes.length > 0) {
            let mensajeFiltro = '';
            let clienteNombre = '';
            
            if (clienteId === 'all') {
                mensajeFiltro = 'Viendo datos de TODOS los clientes';
                clienteNombre = `(${dashboardState.clientes.length} clientes)`;
            } else if (dashboardState.clienteSeleccionado) {
                mensajeFiltro = 'Viendo datos de:';
                clienteNombre = dashboardState.clienteSeleccionado.business_name;
            } else {
                mensajeFiltro = 'Viendo datos del dashboard';
            }
            
            // Agregar información de fechas
            let fechaInfo = '';
            if (dashboardState.fechaFiltros.inicio && dashboardState.fechaFiltros.fin) {
                fechaInfo = ` (${dashboardState.fechaFiltros.inicio} al ${dashboardState.fechaFiltros.fin})`;
            }
            
            alertas.push({
                tipo: 'info',
                mensaje: mensajeFiltro,
                icono: 'fas fa-filter',
                detalles: `${clienteNombre}${fechaInfo}`
            });
        }
        
        // 4. Verificar si hay datos para el cliente seleccionado
        if (clienteId !== 'all') {
            try {
                const response = await fetch(`/api/dashboard/metrics/client/${clienteId}`);
                if (response.ok) {
                    const data = await response.json();
                    if (data.success && data.metrics && data.metrics.today_orders === 0) {
                        alertas.push({
                            tipo: 'info',
                            mensaje: 'Cliente sin actividad hoy',
                            icono: 'fas fa-info-circle',
                            detalles: 'No hay órdenes registradas para hoy'
                        });
                    }
                }
            } catch (error) {
                console.warn('⚠️ No se pudieron verificar métricas del cliente:', error);
            }
        }
        
        // 5. Alerta de sistema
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
        console.log('📈 Cargando análisis de clientes...');
        
        // Esta función puede usar las APIs de analytics según sea necesario
        // Por ahora, valores basados en métricas calculadas
        
    } catch (error) {
        console.error('❌ Error cargando análisis de clientes:', error);
    }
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
        const isSelected = (dashboardState.clienteSeleccionado && cliente.id === dashboardState.clienteSeleccionado.id) ||
                          (dashboardState.clienteFiltro === cliente.id.toString());
        
        if (isSelected) {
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
    console.log('👤 Cliente seleccionado desde lista:', cliente.business_name);
    
    dashboardState.clienteSeleccionado = cliente;
    dashboardState.clienteFiltro = cliente.id.toString();
    
    // Recargar datos
    loadDashboardData();
}

function renderMetricasPrincipales() {
    const m = dashboardState.metricas;
    
    console.log('🎨 Renderizando métricas principales:', {
        ingresos: m.ingresos,
        ventasHoy: m.ventasHoy,
        transacciones: m.transaccionesDia,
        stockCritico: m.stockCritico,
        rendimiento: m.rendimiento,
        clienteFiltro: dashboardState.clienteFiltro
    });
    
    // Actualizar título según filtro
    const clientNameElement = document.querySelector('.client-name');
    if (clientNameElement) {
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                clientNameElement.textContent = `Panel General (${dashboardState.clientes.length} clientes)`;
            } else if (dashboardState.clienteSeleccionado) {
                clientNameElement.textContent = dashboardState.clienteSeleccionado.business_name;
                console.log('🔍 Actualizando título a:', dashboardState.clienteSeleccionado.business_name);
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
                    ${actividad.client_id ? ` - Negocio ID: ${actividad.client_id}` : ''}
                </div>
                <div class="activity-time">${tiempo}</div>
            </div>
        `;
        contenedor.appendChild(item);
    });
}

function renderAnalisisClientesUI() {
    const m = dashboardState.metricas;
    
    // Calcular análisis basado en métricas
    const frecuenciaCompra = m.transaccionesDia > 0 ? (m.transaccionesDia / 30).toFixed(1) : "0.0";
    const valorTransaccion = m.transaccionesDia > 0 ? `$${(m.ingresos / m.transaccionesDia).toFixed(2)}` : "$0.00";
    const segmentosActivos = Math.min(Math.floor(m.totalProductos / 3), 10);
    
    const elementos = {
        'frecuencia-compra': frecuenciaCompra,
        'valor-transaccion': valorTransaccion,
        'segmentacion-clientes': segmentosActivos
    };
    
    Object.entries(elementos).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) {
            elemento.textContent = valor;
        }
    });
}

function renderMetricasClave() {
    const m = dashboardState.metricas;
    
    let metricasClave = {
        clientes: 0,
        productos: 0,
        transacciones: 0,
        tickets: 0
    };
    
    if (dashboardState.esGeneralAdmin) {
        if (dashboardState.clienteFiltro === 'all') {
            metricasClave.clientes = dashboardState.clientes.filter(c => c.estado === 'Activo').length;
            metricasClave.productos = m.totalProductos || 0;
            metricasClave.transacciones = m.transaccionesDia || 0;
            metricasClave.tickets = m.ticketsAbiertos || 0;
        } else {
            metricasClave.clientes = 1;
            metricasClave.productos = m.totalProductos || 0;
            metricasClave.transacciones = m.transaccionesDia || 0;
            metricasClave.tickets = m.ticketsAbiertos || 0;
        }
    } else {
        metricasClave.clientes = 1;
        metricasClave.productos = m.totalProductos || 0;
        metricasClave.transacciones = m.transaccionesDia || 0;
        metricasClave.tickets = m.ticketsAbiertos || 0;
    }
    
    console.log('🔑 Métricas clave:', metricasClave);
    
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
// GRÁFICA DE VENTAS - CON NUEVAS APIs
// =============================================================================

async function inicializarGraficaVentas() {
    console.log('📊 Inicializando gráfica de ventas con nuevas APIs...');
    console.log('🔍 Estado actual:', {
        clienteFiltro: dashboardState.clienteFiltro,
        clienteSeleccionado: dashboardState.clienteSeleccionado?.business_name,
        fechaFiltros: dashboardState.fechaFiltros
    });
    
    const chartContainer = document.getElementById('negocios-chart');
    if (!chartContainer) {
        console.warn('⚠️ No se encontró el contenedor de la gráfica');
        return;
    }
    
    try {
        let ventasPorCliente = [];
        
        if (dashboardState.clienteFiltro === 'all') {
            // Para "todos los clientes", obtener datos consolidados
            console.log('🔍 Obteniendo datos para TODOS los clientes...');
            
            // Usar la API de analytics consolidada para GeneralAdmin
            if (dashboardState.esGeneralAdmin) {
                try {
                    const response = await fetch('/api/dashboard/analytics/consolidated');
                    if (response.ok) {
                        const data = await response.json();
                        if (data.success && data.analytics && data.analytics.top_clients) {
                            ventasPorCliente = data.analytics.top_clients.map(cliente => ({
                                id: cliente.client_id,
                                nombre: cliente.business_name,
                                ventas: cliente.total_sales,
                                ordenes: 0 // No disponible en esta API
                            }));
                        }
                    }
                } catch (error) {
                    console.warn('⚠️ Error obteniendo analytics consolidados:', error);
                }
            }
            
            // Si no se obtuvieron datos de analytics, usar órdenes directamente
            if (ventasPorCliente.length === 0) {
                // Obtener todas las órdenes
                const fechaInicio = dashboardState.fechaFiltros.inicio;
                const fechaFin = dashboardState.fechaFiltros.fin;
                
                const response = await fetch(`/api/dashboard/orders?start_date=${fechaInicio}&end_date=${fechaFin}`);
                if (response.ok) {
                    const data = await response.json();
                    if (data.success && data.orders) {
                        // Agrupar por cliente
                        const ventasMap = {};
                        
                        data.orders
                            .filter(o => o.status === 'sold')
                            .forEach(orden => {
                                const clientId = orden.client_id;
                                if (!ventasMap[clientId]) {
                                    ventasMap[clientId] = {
                                        ventas: 0,
                                        ordenes: 0
                                    };
                                }
                                ventasMap[clientId].ventas += parseFloat(orden.total) || 0;
                                ventasMap[clientId].ordenes += 1;
                            });
                        
                        // Convertir a array con nombres de clientes
                        ventasPorCliente = Object.entries(ventasMap).map(([clienteId, datos]) => {
                            const cliente = dashboardState.clientes.find(c => c.id == clienteId);
                            return {
                                id: clienteId,
                                nombre: cliente ? cliente.business_name : `Cliente ${clienteId}`,
                                ventas: datos.ventas,
                                ordenes: datos.ordenes
                            };
                        });
                    }
                }
            }
            
        } else {
            // Para un cliente específico
            const clienteId = parseInt(dashboardState.clienteFiltro);
            const cliente = dashboardState.clienteSeleccionado;
            
            if (!cliente) {
                console.error('❌ Cliente no encontrado:', clienteId);
                chartContainer.innerHTML = `
                    <div class="chart-placeholder">
                        <i class="fas fa-exclamation-triangle"></i>
                        <p>Cliente no encontrado</p>
                    </div>
                `;
                return;
            }
            
            console.log(`🔍 Obteniendo ventas para cliente: ${cliente.business_name}`);
            
            // Obtener órdenes del cliente específico
            const fechaInicio = dashboardState.fechaFiltros.inicio;
            const fechaFin = dashboardState.fechaFiltros.fin;
            
            const response = await fetch(`/api/dashboard/orders?client_id=${clienteId}&start_date=${fechaInicio}&end_date=${fechaFin}`);
            
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.orders) {
                    const ordenesVendidas = data.orders.filter(o => o.status === 'sold');
                    const totalVentas = ordenesVendidas.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);
                    
                    ventasPorCliente.push({
                        id: cliente.id,
                        nombre: cliente.business_name,
                        ventas: totalVentas,
                        ordenes: ordenesVendidas.length
                    });
                    
                    console.log(`📊 Ventas para ${cliente.business_name}: $${totalVentas} (${ordenesVendidas.length} órdenes)`);
                    
                    // Si no hay ventas, mostrar mensaje
                    if (ordenesVendidas.length === 0) {
                        chartContainer.innerHTML = `
                            <div class="chart-placeholder">
                                <i class="fas fa-chart-bar"></i>
                                <p>No hay ventas para este cliente</p>
                                <small>${dashboardState.fechaFiltros.inicio} al ${dashboardState.fechaFiltros.fin}</small>
                            </div>
                        `;
                        return;
                    }
                }
            }
        }
        
        // Ordenar por ventas (mayor a menor)
        ventasPorCliente.sort((a, b) => b.ventas - a.ventas);
        
        // Limitar a 10 clientes para mejor visualización
        if (ventasPorCliente.length > 10) {
            ventasPorCliente = ventasPorCliente.slice(0, 10);
        }
        
        // Renderizar gráfica
        renderGraficaVentas(chartContainer, ventasPorCliente);
        
    } catch (error) {
        console.error('❌ Error en gráfica de ventas:', error);
        
        // Mostrar datos de ejemplo con mensaje de error
        chartContainer.innerHTML = `
            <div class="chart-placeholder">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Error cargando datos de ventas</p>
                <small>${error.message}</small>
            </div>
        `;
    }
}

function renderGraficaVentas(container, datos) {
    if (!datos || datos.length === 0) {
        container.innerHTML = `
            <div class="chart-placeholder">
                <i class="fas fa-chart-bar"></i>
                <p>No hay datos de ventas</p>
                <small>No se encontraron ventas en el período seleccionado</small>
            </div>
        `;
        return;
    }
    
    // Calcular máximo para escalar barras
    const maxVentas = Math.max(...datos.map(d => d.ventas));
    
    // Formatear rango de fechas
    const fechaInicio = dashboardState.fechaFiltros.inicio;
    const fechaFin = dashboardState.fechaFiltros.fin;
    const rangoFechas = formatearRangoFechas(fechaInicio, fechaFin);
    
    // Información del filtro actual
    let infoFiltro = '';
    if (dashboardState.clienteFiltro === 'all') {
        infoFiltro = 'Todos los clientes';
    } else if (dashboardState.clienteSeleccionado) {
        infoFiltro = dashboardState.clienteSeleccionado.business_name;
    }
    
    // Crear HTML de la gráfica
    container.innerHTML = `
        <div class="chart-header">
            <div>
                <h4>Ventas del Período</h4>
                <div class="chart-subtitle">${infoFiltro}</div>
            </div>
            <div class="chart-date">${rangoFechas}</div>
        </div>
        <div class="chart-bars-container">
            ${datos.map(cliente => {
                const porcentaje = maxVentas > 0 ? (cliente.ventas / maxVentas) * 100 : 0;
                
                return `
                    <div class="chart-bar-row">
                        <div class="bar-label">
                            <span class="client-name">${cliente.nombre.substring(0, 25)}${cliente.nombre.length > 25 ? '...' : ''}</span>
                            <span class="bar-value">$${cliente.ventas.toFixed(2)}</span>
                        </div>
                        <div class="bar-container">
                            <div class="bar-fill" style="width: ${porcentaje}%"></div>
                        </div>
                        <div class="bar-details">
                            <small>${cliente.ordenes || 0} órdenes</small>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
        <div class="chart-footer">
            <div class="total-ventas">
                <i class="fas fa-dollar-sign"></i>
                <span>Total: $${datos.reduce((sum, c) => sum + c.ventas, 0).toFixed(2)}</span>
            </div>
            <div class="clientes-con-ventas">
                <i class="fas fa-store"></i>
                <span>${datos.length} cliente${datos.length !== 1 ? 's' : ''}</span>
            </div>
        </div>
    `;
    
    // Agregar estilos dinámicos
    const style = document.createElement('style');
    style.textContent = `
        .chart-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 20px;
            padding-bottom: 10px;
            border-bottom: 1px solid #eaeaea;
        }
        .chart-header h4 {
            margin: 0;
            font-size: 16px;
            color: #333;
        }
        .chart-subtitle {
            font-size: 12px;
            color: #666;
            margin-top: 2px;
        }
        .chart-date {
            font-size: 12px;
            color: #666;
            background: #f5f5f5;
            padding: 4px 8px;
            border-radius: 4px;
            text-align: center;
        }
        .chart-bars-container {
            margin-top: 15px;
        }
        .chart-bar-row {
            margin-bottom: 15px;
        }
        .bar-label {
            display: flex;
            justify-content: space-between;
            margin-bottom: 5px;
            font-size: 12px;
        }
        .client-name {
            color: #555;
            font-weight: 500;
        }
        .bar-value {
            color: #4CAF50;
            font-weight: bold;
        }
        .bar-container {
            height: 20px;
            background-color: #f0f0f0;
            border-radius: 10px;
            overflow: hidden;
        }
        .bar-fill {
            height: 100%;
            background: linear-gradient(90deg, #4CAF50, #45a049);
            border-radius: 10px;
            transition: width 0.5s ease-in-out;
        }
        .bar-details {
            text-align: right;
            margin-top: 3px;
            font-size: 10px;
            color: #999;
        }
        .chart-footer {
            display: flex;
            justify-content: space-between;
            margin-top: 20px;
            padding-top: 15px;
            border-top: 1px solid #eaeaea;
            font-size: 12px;
        }
        .total-ventas, .clientes-con-ventas {
            display: flex;
            align-items: center;
            color: #666;
        }
        .total-ventas i, .clientes-con-ventas i {
            margin-right: 5px;
            color: #4CAF50;
        }
        .chart-placeholder {
            text-align: center;
            padding: 30px 20px;
            color: #666;
        }
        .chart-placeholder i {
            font-size: 48px;
            color: #ddd;
            margin-bottom: 10px;
        }
        .chart-placeholder p {
            font-weight: bold;
            margin-bottom: 5px;
        }
        .chart-placeholder small {
            color: #999;
            font-size: 12px;
        }
    `;
    
    container.appendChild(style);
}

function formatearRangoFechas(inicio, fin) {
    if (!inicio || !fin) return 'Sin filtro de fecha';
    
    try {
        // Asegurar formato correcto
        const fechaInicio = new Date(inicio + 'T00:00:00');
        const fechaFin = new Date(fin + 'T23:59:59');
        
        // Formatear en español
        const opciones = { day: 'numeric', month: 'short' };
        
        // Usar toLocaleDateString con locale específico
        const inicioStr = fechaInicio.toLocaleDateString('es-ES', opciones);
        const finStr = fechaFin.toLocaleDateString('es-ES', opciones);
        
        return `${inicioStr} - ${finStr}`;
    } catch (error) {
        console.error('❌ Error formateando fechas:', error);
        return `${inicio} - ${fin}`;
    }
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
            // Recargar datos del dashboard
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
// FUNCIONES GLOBALES PARA ACCESO DESDE HTML
// =============================================================================

window.actualizarDashboardCompleto = actualizarDashboardCompleto;
window.seleccionarCliente = seleccionarCliente;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;

console.log('✅ Dashboard completo cargado - APIs actualizadas');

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
    
    .metric-box {
        background: white;
        border-radius: 8px;
        padding: 15px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        margin-bottom: 15px;
    }
    
    .metric-title {
        font-size: 14px;
        color: #666;
        margin-bottom: 5px;
    }
    
    .metric-value {
        font-size: 24px;
        font-weight: bold;
        color: #333;
    }
    
    .metric-trend {
        font-size: 12px;
        margin-top: 5px;
    }
    
    .metric-trend.positive {
        color: #4CAF50;
    }
    
    .metric-trend.negative {
        color: #f44336;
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
