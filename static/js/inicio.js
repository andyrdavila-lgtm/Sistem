// =============================================================================
// DASHBOARD COMPLETO - VERSIÓN CORREGIDA (SÓLO CLIENTES ASIGNADOS)
// CON BOTÓN DE EXPORTAR EXCEL - VERSIÓN CORREGIDA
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
    esGeneralAdmin: false
};

// =============================================================================
// FUNCIONES DE INICIALIZACIÓN DEL DASHBOARD
// =============================================================================

async function initializeDashboard() {
    console.log('🚀 Inicializando dashboard...');
    
    try {
        await obtenerUsuarioActual();
        setupDashboardEventListeners();
        configurarFechasPorDefecto();
        
        // Cargar clientes según lógica del sistema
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
        console.log('🔍 Obteniendo usuario actual...');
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
                dashboardState.usuarioActual = {
                    id: 15,
                    full_name: 'Anita ACOMER',
                    client_id: 4,
                    department: 'GeneralAdmin'
                };
                dashboardState.esGeneralAdmin = true;
            }
        } else {
            console.warn('⚠️ No se pudo obtener usuario desde API');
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
        console.log('👥 Obteniendo clientes asignados...');
        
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
            
            console.log(`✅ ${dashboardState.clientes.length} clientes asignados cargados`);
            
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
// FUNCIONES PRINCIPALES DE CARGA DE DATOS
// =============================================================================

async function loadDashboardData() {
    try {
        console.log('📥 Cargando datos del dashboard...');
        
        showLoadingState();
        
        // Renderizar clientes en el sidebar
        renderClientesAsignados();
        
        // Crear filtro de cliente si es GeneralAdmin
        if (dashboardState.esGeneralAdmin && dashboardState.clientes.length > 1 && !document.getElementById('client-filter')) {
            crearFiltroCliente();
        }
        
        // Actualizar el filtro si existe
        actualizarFiltroClienteUI();
        
        // Cargar datos
        await cargarMetricasReales();
        await cargarActividadReciente();
        await cargarAlertasReales();
        
        // Actualizar UI
        renderMetricasPrincipales();
        renderActividadReciente();
        renderAlertas();
        renderMetricasClave();
        
        // Inicializar gráfica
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
            <option value="all">Todos los Clientes Asignados</option>
        </select>
    `;
    
    const filtersRow = dateFilters.querySelector('.filters-row');
    if (filtersRow) {
        filtersRow.insertBefore(filterGroup, filtersRow.querySelector('.update-btn'));
        
        const clientFilter = document.getElementById('client-filter');
        if (clientFilter) {
            dashboardState.clientes.forEach(cliente => {
                const option = document.createElement('option');
                option.value = cliente.id;
                option.textContent = cliente.business_name;
                clientFilter.appendChild(option);
            });
            
            actualizarFiltroClienteUI();
            
            clientFilter.addEventListener('change', function() {
                const clienteId = this.value;
                dashboardState.clienteFiltro = clienteId;
                
                if (clienteId === 'all') {
                    dashboardState.clienteSeleccionado = null;
                    console.log('🔍 Filtro cambiado a: TODOS los clientes asignados');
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
        if (dashboardState.clienteFiltro) {
            clientFilter.value = dashboardState.clienteFiltro;
        }
    }
}

// =============================================================================
// FUNCIONES DE CARGA DE DATOS - CORREGIDAS
// =============================================================================

async function cargarMetricasReales() {
    try {
        console.log('📊 Cargando métricas reales...');
        
        const clienteId = dashboardState.clienteFiltro;
        const fechaInicio = dashboardState.fechaFiltros.inicio;
        const fechaFin = dashboardState.fechaFiltros.fin;
        
        // Para GeneralAdmin con filtro "all", sumar solo clientes asignados
        if (dashboardState.esGeneralAdmin && clienteId === 'all') {
            console.log('🔍 GeneralAdmin: Sumando métricas de SOLO clientes asignados');
            
            let totalIngresos = 0;
            let totalVentasHoy = 0;
            let totalPedidosActivos = 0;
            let totalStockCritico = 0;
            let totalTransacciones = 0;
            let totalProductos = 0;
            let totalTicketsAbiertos = 0;
            
            // Para cada cliente asignado, obtener sus métricas
            for (const cliente of dashboardState.clientes) {
                try {
                    // Obtener métricas del cliente específico
                    let urlResumen = `/api/dashboard/summary?start_date=${fechaInicio}&end_date=${fechaFin}&client_id=${cliente.id}`;
                    
                    const response = await fetch(urlResumen);
                    if (response.ok) {
                        const data = await response.json();
                        if (data.success) {
                            const summary = data.summary;
                            
                            totalIngresos += summary.sold_sales || 0;
                            totalVentasHoy += summary.sold_sales || 0;
                            totalPedidosActivos += summary.pending_orders || 0;
                            totalStockCritico += summary.critical_stock || 0;
                            totalTransacciones += summary.sold_orders || 0;
                            totalProductos += summary.total_products || 0;
                            totalTicketsAbiertos += summary.pending_orders || 0;
                            
                            console.log(`📊 Cliente ${cliente.business_name}: $${summary.sold_sales || 0} (${summary.sold_orders || 0} órdenes)`);
                        }
                    }
                } catch (error) {
                    console.warn(`⚠️ Error obteniendo métricas para cliente ${cliente.id}:`, error);
                }
            }
            
            // Calcular rendimiento
            let rendimiento = 0;
            if (totalTransacciones > 0) {
                rendimiento = Math.min(Math.max((totalTransacciones / 10) * 100, 0), 100);
            }
            
            dashboardState.metricas = {
                ingresos: totalIngresos,
                ventasHoy: totalVentasHoy,
                pedidosActivos: totalPedidosActivos,
                stockCritico: totalStockCritico,
                satisfaccion: 85,
                rendimiento: rendimiento,
                flujoCaja: totalIngresos,
                margenGanancia: 30,
                eficienciaOperativa: 75,
                rotacionInventario: 2.5,
                transaccionesDia: totalTransacciones,
                ticketsAbiertos: totalTicketsAbiertos,
                totalProductos: totalProductos,
                clientesActivos: dashboardState.clientes.filter(c => c.estado === 'Activo').length
            };
            
            console.log('📊 Métricas TOTALES para clientes asignados:', {
                ingresos: totalIngresos,
                ventasHoy: totalVentasHoy,
                transacciones: totalTransacciones,
                stockCritico: totalStockCritico,
                totalProductos: totalProductos,
                totalClientes: dashboardState.clientes.length
            });
            
            return;
        }
        
        // Para cliente específico o usuario no GeneralAdmin
        let urlResumen = `/api/dashboard/summary?start_date=${fechaInicio}&end_date=${fechaFin}`;
        
        if (clienteId && clienteId !== 'all') {
            urlResumen += `&client_id=${clienteId}`;
        } else if (!dashboardState.esGeneralAdmin && dashboardState.usuarioActual.client_id) {
            // Usuario regular sin filtro específico
            urlResumen += `&client_id=${dashboardState.usuarioActual.client_id}`;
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
        
        // Si falla, establecer métricas a 0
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
            clientesActivos: dashboardState.clientes.filter(c => c.estado === 'Activo').length
        };
        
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
        console.log('🔄 Cargando actividad reciente...');
        
        const clienteId = dashboardState.clienteFiltro;
        const fechaInicio = dashboardState.fechaFiltros.inicio;
        const fechaFin = dashboardState.fechaFiltros.fin;
        
        let urlActividad = `/api/dashboard/orders?limit=10&start_date=${fechaInicio}&end_date=${fechaFin}`;
        
        // IMPORTANTE: Para GeneralAdmin con filtro "all", el backend ya debería filtrar
        // solo los clientes asignados (por permisos). Pero por si acaso, especificamos.
        if (clienteId && clienteId !== 'all') {
            urlActividad += `&client_id=${clienteId}`;
        }
        
        console.log('🔍 URL actividad:', urlActividad);
        
        const response = await fetch(urlActividad);
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                const ordenes = data.orders || [];
                
                // Filtrar solo clientes asignados (por si el backend no lo hizo)
                let ordenesFiltradas = ordenes;
                if (dashboardState.esGeneralAdmin && clienteId === 'all') {
                    const idsClientesAsignados = dashboardState.clientes.map(c => c.id);
                    ordenesFiltradas = ordenes.filter(o => idsClientesAsignados.includes(o.client_id));
                }
                
                const actividad = ordenesFiltradas.map(orden => ({
                    type: 'order',
                    description: `Orden #${orden.order_number || orden.id} ${orden.status === 'sold' ? 'completada' : 'pendiente'}`,
                    customer_name: orden.customer_name,
                    total: orden.total,
                    created_at: orden.created_at,
                    status: orden.status,
                    client_id: orden.client_id
                }));
                
                dashboardState.actividadReciente = actividad;
                console.log(`📋 ${actividad.length} actividades cargadas`);
                return;
            }
        }
        
        dashboardState.actividadReciente = [];
        console.log('📋 No se pudo cargar actividad');
        
    } catch (error) {
        console.error('❌ Error cargando actividad reciente:', error);
        dashboardState.actividadReciente = [];
    }
}

async function cargarAlertasReales() {
    try {
        console.log('🔔 Cargando alertas...');
        
        const alertas = [];
        const clienteId = dashboardState.clienteFiltro;
        
        // Alerta informativa del filtro actual
        if (dashboardState.clientes.length > 0) {
            let mensajeFiltro = '';
            let clienteNombre = '';
            
            if (clienteId === 'all') {
                mensajeFiltro = 'Viendo datos de TODOS sus clientes asignados';
                clienteNombre = `(${dashboardState.clientes.length} clientes)`;
                
                // Agregar lista de clientes en los detalles
                const nombresClientes = dashboardState.clientes.map(c => c.business_name).slice(0, 3).join(', ');
                const adicional = dashboardState.clientes.length > 3 ? ` y ${dashboardState.clientes.length - 3} más` : '';
                clienteNombre = `${nombresClientes}${adicional}`;
            } else if (dashboardState.clienteSeleccionado) {
                mensajeFiltro = 'Viendo datos de:';
                clienteNombre = dashboardState.clienteSeleccionado.business_name;
            } else {
                mensajeFiltro = 'Viendo datos del dashboard';
            }
            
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
        
        // Para GeneralAdmin con filtro "all", verificar cada cliente individualmente
        if (dashboardState.esGeneralAdmin && clienteId === 'all') {
            console.log('🔍 Verificando alertas para TODOS los clientes asignados');
            
            let totalStockCritico = 0;
            let totalOrdenesPendientes = 0;
            let clientesSinDatos = [];
            
            for (const cliente of dashboardState.clientes) {
                try {
                    // Verificar stock crítico por cliente
                    const responseStock = await fetch(`/api/dashboard/products/critical?threshold=5&client_id=${cliente.id}`);
                    if (responseStock.ok) {
                        const data = await responseStock.json();
                        if (data.success && data.products && data.products.length > 0) {
                            totalStockCritico += data.products.length;
                        }
                    }
                    
                    // Verificar órdenes pendientes por cliente
                    const fechaInicio = dashboardState.fechaFiltros.inicio;
                    const fechaFin = dashboardState.fechaFiltros.fin;
                    const urlOrdenes = `/api/dashboard/orders?status=pending&start_date=${fechaInicio}&end_date=${fechaFin}&client_id=${cliente.id}`;
                    
                    const responseOrdenes = await fetch(urlOrdenes);
                    if (responseOrdenes.ok) {
                        const data = await responseOrdenes.json();
                        if (data.success && data.orders && data.orders.length > 0) {
                            totalOrdenesPendientes += data.orders.length;
                        }
                    }
                    
                    // Verificar si el cliente tiene datos
                    const urlMetricas = `/api/dashboard/summary?start_date=${fechaInicio}&end_date=${fechaFin}&client_id=${cliente.id}`;
                    const responseMetricas = await fetch(urlMetricas);
                    if (responseMetricas.ok) {
                        const data = await responseMetricas.json();
                        if (data.success && data.summary && data.summary.sold_orders === 0) {
                            clientesSinDatos.push(cliente.business_name);
                        }
                    }
                    
                } catch (error) {
                    console.warn(`⚠️ Error verificando alertas para cliente ${cliente.id}:`, error);
                }
            }
            
            // Agregar alertas consolidadas
            if (totalStockCritico > 0) {
                alertas.push({
                    tipo: 'warning',
                    mensaje: `${totalStockCritico} productos con stock crítico en total`,
                    icono: 'fas fa-exclamation-triangle',
                    detalles: `Entre todos los clientes asignados`
                });
            }
            
            if (totalOrdenesPendientes > 0) {
                alertas.push({
                    tipo: 'warning',
                    mensaje: `${totalOrdenesPendientes} órdenes pendientes en total`,
                    icono: 'fas fa-clock',
                    detalles: `Entre todos los clientes asignados`
                });
            }
            
            if (clientesSinDatos.length > 0) {
                const nombresClientes = clientesSinDatos.slice(0, 2).join(', ');
                const adicional = clientesSinDatos.length > 2 ? ` y ${clientesSinDatos.length - 2} más` : '';
                
                alertas.push({
                    tipo: 'info',
                    mensaje: `${clientesSinDatos.length} clientes sin ventas`,
                    icono: 'fas fa-info-circle',
                    detalles: `${nombresClientes}${adicional} no tienen órdenes en el período`
                });
            }
            
        } else {
            // Para cliente específico o usuario no GeneralAdmin
            if (clienteId !== 'all') {
                // Verificar stock crítico
                try {
                    const response = await fetch(`/api/dashboard/products/critical?threshold=5&client_id=${clienteId}`);
                    if (response.ok) {
                        const data = await response.json();
                        if (data.success && data.products && data.products.length > 0) {
                            const nombresCriticos = data.products.map(p => p.name).slice(0, 3).join(', ');
                            const adicional = data.products.length > 3 ? ` y ${data.products.length - 3} más` : '';
                            
                            alertas.push({
                                tipo: 'warning',
                                mensaje: `${data.products.length} productos con stock crítico`,
                                icono: 'fas fa-exclamation-triangle',
                                detalles: `${nombresCriticos}${adicional}`
                            });
                        }
                    }
                } catch (error) {
                    console.warn('⚠️ No se pudieron verificar productos críticos:', error);
                }
                
                // Verificar órdenes pendientes
                try {
                    const fechaInicio = dashboardState.fechaFiltros.inicio;
                    const fechaFin = dashboardState.fechaFiltros.fin;
                    const urlOrdenes = `/api/dashboard/orders?status=pending&start_date=${fechaInicio}&end_date=${fechaFin}&client_id=${clienteId}`;
                    
                    const response = await fetch(urlOrdenes);
                    if (response.ok) {
                        const data = await response.json();
                        if (data.success && data.orders && data.orders.length > 0) {
                            const totalPendiente = data.orders.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);
                            
                            alertas.push({
                                tipo: 'warning',
                                mensaje: `${data.orders.length} órdenes pendientes`,
                                icono: 'fas fa-clock',
                                detalles: `Total pendiente: $${totalPendiente.toFixed(2)}`
                            });
                        }
                    }
                } catch (error) {
                    console.warn('⚠️ No se pudieron verificar órdenes pendientes:', error);
                }
            }
        }
        
        // Alerta de sistema
        alertas.push({
            tipo: 'success',
            mensaje: 'Sistema conectado',
            icono: 'fas fa-check-circle',
            detalles: `Usuario: ${dashboardState.usuarioActual?.full_name || 'No identificado'}`
        });
        
        dashboardState.alertas = alertas;
        console.log('🔔 Alertas cargadas');
        
    } catch (error) {
        console.error('❌ Error cargando alertas:', error);
        dashboardState.alertas = [{
            tipo: 'info',
            mensaje: 'Sistema cargado',
            icono: 'fas fa-check-circle'
        }];
    }
}

// =============================================================================
// FUNCIONES DE RENDERIZADO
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
    console.log('👤 Cliente seleccionado:', cliente.business_name);
    
    dashboardState.clienteSeleccionado = cliente;
    dashboardState.clienteFiltro = cliente.id.toString();
    
    loadDashboardData();
}

function renderMetricasPrincipales() {
    const m = dashboardState.metricas;
    
    console.log('🎨 Renderizando métricas:', {
        ingresos: m.ingresos,
        ventasHoy: m.ventasHoy,
        transacciones: m.transaccionesDia,
        stockCritico: m.stockCritico,
        rendimiento: m.rendimiento,
        totalProductos: m.totalProductos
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
    
    // Actualizar todas las métricas
    const metricasConfig = [
        { id: 'ingresos-totales', value: `$${m.ingresos.toFixed(2)}` },
        { id: 'ventas-hoy', value: `$${m.ventasHoy.toFixed(2)}` },
        { id: 'pedidos-activos', value: m.pedidosActivos },
        { id: 'stock-critico', value: m.stockCritico },
        { id: 'satisfaccion-clientes', value: `${m.satisfaccion.toFixed(1)}%` },
        { id: 'rendimiento-mensual', value: `${m.rendimiento.toFixed(1)}%` },
        { id: 'trend-ingresos', value: m.rendimiento >= 0 ? `+${m.rendimiento.toFixed(1)}%` : `${m.rendimiento.toFixed(1)}%` },
        { id: 'trend-ventas', value: m.transaccionesDia > 0 ? `${m.transaccionesDia} transacciones hoy` : 'Sin ventas hoy' },
        { id: 'trend-pedidos', value: m.pedidosActivos > 0 ? `${m.pedidosActivos} en preparación` : 'Sin pedidos activos' },
        { id: 'trend-rendimiento', value: m.rendimiento >= 0 ? 'Rendimiento positivo' : 'Rendimiento por mejorar' },
        { id: 'trend-satisfaccion', value: m.satisfaccion >= 80 ? 'Satisfacción alta' : 'Satisfacción normal' },
        { id: 'detalle-ingresos', value: `Total ventas: $${m.ingresos.toFixed(2)}` },
        { id: 'detalle-ventas', value: `Transacciones: ${m.transaccionesDia}` },
        { id: 'detalle-pedidos', value: `Pendientes: ${m.ticketsAbiertos}` },
        { id: 'detalle-rendimiento', value: `Crecimiento: ${m.rendimiento.toFixed(1)}%` },
        { id: 'detalle-satisfaccion', value: `Valoración: ${m.satisfaccion.toFixed(1)}%` },
        { id: 'detalle-stock', value: `${m.stockCritico} de ${m.totalProductos} productos necesitan atención` },
        
        // Métricas avanzadas
        { id: 'flujo-caja', value: `$${m.flujoCaja.toFixed(2)}` },
        { id: 'margen-ganancia', value: `${m.margenGanancia.toFixed(1)}%` },
        { id: 'eficiencia-operativa', value: `${m.eficienciaOperativa.toFixed(1)}%` },
        { id: 'rotacion-inventario', value: `${m.rotacionInventario.toFixed(2)}x` },
        { id: 'trend-flujo-caja', value: m.flujoCaja > 0 ? 'Flujo positivo' : 'Sin flujo' },
        { id: 'trend-margen', value: m.margenGanancia > 0 ? 'Margen positivo' : 'Sin margen' },
        { id: 'trend-eficiencia', value: m.eficienciaOperativa > 0 ? 'Eficiencia normal' : 'Eficiencia baja' },
        { id: 'trend-rotacion', value: m.rotacionInventario > 0 ? 'Rotación activa' : 'Sin rotación' },
        { id: 'detalle-flujo-caja', value: `Total: $${m.flujoCaja.toFixed(2)}` },
        { id: 'detalle-margen', value: `Ingresos: $${m.ingresos.toFixed(2)}` },
        { id: 'detalle-eficiencia', value: 'Basado en operaciones' },
        { id: 'detalle-rotacion', value: `Ventas: $${m.ingresos.toFixed(2)}` }
    ];
    
    metricasConfig.forEach(metrica => {
        const elemento = document.getElementById(metrica.id);
        if (elemento) {
            elemento.textContent = metrica.value;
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
                <div class="activity-title">${actividad.description}</div>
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

function renderMetricasClave() {
    const m = dashboardState.metricas;
    
    let metricasClave = {
        clientes: 0,
        productos: 0,
        transacciones: 0,
        tickets: 0
    };
    
    // SIEMPRE usar los clientes asignados, no todos los clientes del sistema
    if (dashboardState.esGeneralAdmin) {
        if (dashboardState.clienteFiltro === 'all') {
            // Mostrar el total de clientes asignados
            metricasClave.clientes = dashboardState.clientes.length;
            metricasClave.productos = m.totalProductos || 0;
            metricasClave.transacciones = m.transaccionesDia || 0;
            metricasClave.tickets = m.ticketsAbiertos || 0;
        } else {
            // Cliente específico seleccionado
            metricasClave.clientes = 1;
            metricasClave.productos = m.totalProductos || 0;
            metricasClave.transacciones = m.transaccionesDia || 0;
            metricasClave.tickets = m.ticketsAbiertos || 0;
        }
    } else {
        // Usuario regular: solo 1 cliente
        metricasClave.clientes = 1;
        metricasClave.productos = m.totalProductos || 0;
        metricasClave.transacciones = m.transaccionesDia || 0;
        metricasClave.tickets = m.ticketsAbiertos || 0;
    }
    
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
                <span>No hay alertas</span>
            </div>
        `;
        return;
    }
    
    dashboardState.alertas.forEach(alerta => {
        const item = document.createElement('div');
        item.className = `alert-item ${alerta.tipo}`;
        
        item.innerHTML = `
            <i class="${alerta.icono}"></i>
            <div class="alert-content">
                <span class="alert-message">${alerta.mensaje}</span>
                ${alerta.detalles ? `<small class="alert-details">${alerta.detalles}</small>` : ''}
            </div>
        `;
        contenedor.appendChild(item);
    });
}

// =============================================================================
// GRÁFICA DE VENTAS - Ya funciona correctamente
// =============================================================================

async function inicializarGraficaVentas() {
    console.log('📊 Inicializando gráfica de ventas...');
    
    const chartContainer = document.getElementById('negocios-chart');
    if (!chartContainer) return;
    
    try {
        let ventasPorCliente = [];
        
        if (dashboardState.clienteFiltro === 'all') {
            // Para todos los clientes asignados
            console.log('🔍 Calculando ventas para TODOS los clientes asignados...');
            
            // Para cada cliente asignado, obtener sus ventas
            for (const cliente of dashboardState.clientes) {
                try {
                    const fechaInicio = dashboardState.fechaFiltros.inicio;
                    const fechaFin = dashboardState.fechaFiltros.fin;
                    
                    const response = await fetch(`/api/dashboard/orders?client_id=${cliente.id}&start_date=${fechaInicio}&end_date=${fechaFin}`);
                    
                    if (response.ok) {
                        const data = await response.json();
                        if (data.success && data.orders) {
                            const ordenesVendidas = data.orders.filter(o => o.status === 'sold');
                            const totalVentas = ordenesVendidas.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);
                            
                            if (totalVentas > 0 || ordenesVendidas.length > 0) {
                                ventasPorCliente.push({
                                    id: cliente.id,
                                    nombre: cliente.business_name,
                                    ventas: totalVentas,
                                    ordenes: ordenesVendidas.length
                                });
                                
                                console.log(`📊 ${cliente.business_name}: $${totalVentas} (${ordenesVendidas.length} órdenes)`);
                            }
                        }
                    }
                } catch (error) {
                    console.warn(`⚠️ Error para cliente ${cliente.id}:`, error);
                }
            }
            
        } else {
            // Para un cliente específico
            const clienteId = parseInt(dashboardState.clienteFiltro);
            const cliente = dashboardState.clienteSeleccionado;
            
            if (!cliente) return;
            
            console.log(`🔍 Calculando ventas para cliente: ${cliente.business_name}`);
            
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
                }
            }
        }
        
        // Ordenar por ventas
        ventasPorCliente.sort((a, b) => b.ventas - a.ventas);
        
        // Renderizar gráfica
        renderGraficaVentas(chartContainer, ventasPorCliente);
        
    } catch (error) {
        console.error('❌ Error en gráfica de ventas:', error);
        chartContainer.innerHTML = `
            <div class="chart-placeholder">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Error cargando datos</p>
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
            </div>
        `;
        return;
    }
    
    const maxVentas = Math.max(...datos.map(d => d.ventas));
    const fechaInicio = dashboardState.fechaFiltros.inicio;
    const fechaFin = dashboardState.fechaFiltros.fin;
    const rangoFechas = formatearRangoFechas(fechaInicio, fechaFin);
    
    let infoFiltro = '';
    if (dashboardState.clienteFiltro === 'all') {
        infoFiltro = 'Todos los clientes asignados';
    } else if (dashboardState.clienteSeleccionado) {
        infoFiltro = dashboardState.clienteSeleccionado.business_name;
    }
    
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
}

function formatearRangoFechas(inicio, fin) {
    if (!inicio || !fin) return 'Sin filtro';
    
    try {
        const fechaInicio = new Date(inicio + 'T00:00:00');
        const fechaFin = new Date(fin + 'T23:59:59');
        const opciones = { day: 'numeric', month: 'short' };
        
        const inicioStr = fechaInicio.toLocaleDateString('es-ES', opciones);
        const finStr = fechaFin.toLocaleDateString('es-ES', opciones);
        
        return `${inicioStr} - ${finStr}`;
    } catch (error) {
        return `${inicio} - ${fin}`;
    }
}

// =============================================================================
// BOTÓN DE EXPORTACIÓN EXCEL - VERSIÓN CORREGIDA
// =============================================================================

function agregarBotonExportarExcel() {
    // Buscar el contenedor correcto
    const filtersRow = document.querySelector('.filters-row');
    if (!filtersRow) return;
    
    // Verificar si ya existe el botón
    if (document.getElementById('export-excel-btn')) return;
    
    const exportBtn = document.createElement('button');
    exportBtn.id = 'export-excel-btn';
    exportBtn.className = 'btn btn-success export-excel-btn';
    exportBtn.innerHTML = '<i class="fas fa-file-excel"></i> Exportar Excel';
    
    // Insertar después del botón de actualizar o al final del contenedor
    const updateBtn = filtersRow.querySelector('.update-btn');
    if (updateBtn) {
        // Insertar antes del botón de actualizar
        updateBtn.parentNode.insertBefore(exportBtn, updateBtn);
    } else {
        // Si no hay botón de actualizar, agregar al final
        filtersRow.appendChild(exportBtn);
    }
    
    // Agregar evento click
    exportBtn.addEventListener('click', exportarExcel);
}

// =============================================================================
// FUNCIÓN PRINCIPAL DE EXPORTACIÓN EXCEL
// =============================================================================

async function exportarExcel() {
    try {
        console.log('📊 Exportando a Excel...');
        
        showLoadingState();
        
        // Verificar si SheetJS está disponible
        if (typeof XLSX === 'undefined') {
            throw new Error('La biblioteca SheetJS no está cargada. Asegúrate de incluir: <script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>');
        }
        
        // Obtener datos según filtros actuales
        const datos = await obtenerDatosParaExportacion();
        
        // Crear workbook con la plantilla
        const workbook = XLSX.utils.book_new();
        
        // Crear hoja principal con el formato
        const hoja1 = crearHojaReporte(datos);
        XLSX.utils.book_append_sheet(workbook, hoja1, 'Reporte Semanal');
        
        // Crear hoja adicional con detalles
        const hoja2 = crearHojaDetalles(datos);
        XLSX.utils.book_append_sheet(workbook, hoja2, 'Detalles');
        
        // Generar nombre del archivo
        const nombreArchivo = generarNombreArchivo();
        
        // Descargar archivo
        XLSX.writeFile(workbook, nombreArchivo);
        
        hideLoadingState();
        showNotification('✅ Reporte exportado correctamente', 'success');
        
    } catch (error) {
        console.error('❌ Error exportando a Excel:', error);
        hideLoadingState();
        showNotification(`❌ Error al exportar: ${error.message}`, 'error');
    }
}

// =============================================================================
// FUNCIONES AUXILIARES PARA LA EXPORTACIÓN
// =============================================================================

async function obtenerDatosParaExportacion() {
    const fechaInicio = dashboardState.fechaFiltros.inicio;
    const fechaFin = dashboardState.fechaFiltros.fin;
    const clienteId = dashboardState.clienteFiltro;
    
    const datos = {
        ventas: [],
        compras: [],
        proveedores: [],
        productos: [],
        periodo: {
            inicio: fechaInicio,
            fin: fechaFin,
            cliente: null
        }
    };
    
    // Determinar cliente(s) para el reporte
    let clientesReporte = [];
    
    if (dashboardState.esGeneralAdmin && clienteId === 'all') {
        // Todos los clientes asignados
        clientesReporte = dashboardState.clientes;
        datos.periodo.cliente = 'TODOS LOS CLIENTES ASIGNADOS';
    } else if (clienteId && clienteId !== 'all' && dashboardState.clienteSeleccionado) {
        // Cliente específico
        clientesReporte = [dashboardState.clienteSeleccionado];
        datos.periodo.cliente = dashboardState.clienteSeleccionado.business_name;
    } else if (dashboardState.clientes.length > 0) {
        // Primer cliente por defecto
        clientesReporte = [dashboardState.clientes[0]];
        datos.periodo.cliente = dashboardState.clientes[0].business_name;
    }
    
    // Obtener ventas (órdenes)
    datos.ventas = await obtenerVentasPeriodo(fechaInicio, fechaFin, clientesReporte);
    
    // Obtener compras
    datos.compras = await obtenerComprasPeriodo(fechaInicio, fechaFin, clientesReporte);
    
    // Obtener proveedores
    datos.proveedores = await obtenerProveedores(clientesReporte);
    
    // Obtener productos
    datos.productos = await obtenerProductos(clientesReporte);
    
    return datos;
}

async function obtenerVentasPeriodo(fechaInicio, fechaFin, clientes) {
    const ventas = [];
    
    // Para cada cliente, obtener sus ventas
    for (const cliente of clientes) {
        try {
            const url = `/api/orders?status=sold&fecha_inicio=${fechaInicio}&fecha_fin=${fechaFin}&client_id=${cliente.id}`;
            const response = await fetch(url);
            
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.orders) {
                    data.orders.forEach(orden => {
                        ventas.push({
                            fecha: orden.created_at.split('T')[0],
                            dia: obtenerNombreDia(orden.created_at),
                            cliente_id: cliente.id,
                            cliente_nombre: cliente.business_name,
                            numero_orden: orden.order_number || orden.id,
                            total: parseFloat(orden.total) || 0,
                            metodo_pago: orden.payment_method || 'efectivo',
                            cliente_nombre_orden: orden.customer_name || 'N/A'
                        });
                    });
                }
            }
        } catch (error) {
            console.warn(`⚠️ Error obteniendo ventas para cliente ${cliente.id}:`, error);
        }
    }
    
    return ventas;
}

async function obtenerComprasPeriodo(fechaInicio, fechaFin, clientes) {
    const compras = [];
    
    for (const cliente of clientes) {
        try {
            const url = `/api/compras/ordenes?fecha_inicio=${fechaInicio}&fecha_fin=${fechaFin}&client_id=${cliente.id}`;
            const response = await fetch(url);
            
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.orders) {
                    data.orders.forEach(orden => {
                        if (orden.items) {
                            orden.items.forEach(item => {
                                compras.push({
                                    fecha: orden.created_at.split('T')[0],
                                    producto: item.product_name,
                                    cantidad: parseInt(item.quantity) || 0,
                                    total: parseFloat(item.total) || 0,
                                    proveedor_id: orden.proveedor_id,
                                    proveedor_nombre: orden.proveedor_name,
                                    cliente_id: cliente.id
                                });
                            });
                        }
                    });
                }
            }
        } catch (error) {
            console.warn(`⚠️ Error obteniendo compras para cliente ${cliente.id}:`, error);
        }
    }
    
    return compras;
}

async function obtenerProveedores(clientes) {
    const proveedores = [];
    const proveedoresMap = new Map();
    
    // Primero obtener todos los proveedores del sistema
    try {
        const response = await fetch('/api/compras/proveedores');
        if (response.ok) {
            const data = await response.json();
            if (data.success && data.proveedores) {
                data.proveedores.forEach(proveedor => {
                    proveedoresMap.set(proveedor.id, {
                        id: proveedor.id,
                        nombre: proveedor.nombre || proveedor.name,
                        contacto: proveedor.contacto || proveedor.contact,
                        telefono: proveedor.telefono || proveedor.phone,
                        email: proveedor.email,
                        activo: proveedor.activo || proveedor.is_active
                    });
                });
            }
        }
    } catch (error) {
        console.warn('⚠️ Error obteniendo proveedores:', error);
    }
    
    // Obtener cuentas por pagar para los clientes
    for (const cliente of clientes) {
        try {
            const response = await fetch(`/api/contabilidad/cuentas-por-pagar?client_id=${cliente.id}`);
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.cuentas) {
                    data.cuentas.forEach(cuenta => {
                        if (proveedoresMap.has(cuenta.proveedor_id)) {
                            const proveedor = proveedoresMap.get(cuenta.proveedor_id);
                            proveedores.push({
                                ...proveedor,
                                cliente_id: cliente.id,
                                saldo_pendiente: cuenta.saldo || cuenta.monto || 0
                            });
                        }
                    });
                }
            }
        } catch (error) {
            console.warn(`⚠️ Error obteniendo cuentas por pagar para cliente ${cliente.id}:`, error);
        }
    }
    
    return proveedores;
}

async function obtenerProductos(clientes) {
    const productos = [];
    
    for (const cliente of clientes) {
        try {
            const url = `/api/products?client_id=${cliente.id}`;
            const response = await fetch(url);
            
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.products) {
                    data.products.forEach(producto => {
                        productos.push({
                            nombre: producto.nombre || producto.name,
                            categoria: producto.categoria || producto.category,
                            precio: parseFloat(producto.precio) || 0,
                            costo: parseFloat(producto.costo) || 0,
                            stock: parseInt(producto.stock) || 0,
                            stock_minimo: parseInt(producto.stock_minimo) || 5,
                            cliente_id: cliente.id
                        });
                    });
                }
            }
        } catch (error) {
            console.warn(`⚠️ Error obteniendo productos para cliente ${cliente.id}:`, error);
        }
    }
    
    return productos;
}

function obtenerNombreDia(fechaStr) {
    const dias = ['DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];
    const fecha = new Date(fechaStr);
    return dias[fecha.getDay()];
}

function formatearFechaExcel(fechaStr) {
    const fecha = new Date(fechaStr);
    const dia = fecha.getDate().toString().padStart(2, '0');
    const mes = (fecha.getMonth() + 1).toString().padStart(2, '0');
    const anio = fecha.getFullYear();
    return `${dia}/${mes}/${anio}`;
}

function generarNombreArchivo() {
    const fechaInicio = dashboardState.fechaFiltros.inicio;
    const fechaFin = dashboardState.fechaFiltros.fin;
    let clienteNombre = 'Reporte';
    
    if (dashboardState.clienteSeleccionado) {
        clienteNombre = dashboardState.clienteSeleccionado.business_name.replace(/[^a-z0-9]/gi, '_');
    } else if (dashboardState.clientes.length > 0) {
        clienteNombre = dashboardState.clientes[0].business_name.replace(/[^a-z0-9]/gi, '_');
    }
    
    return `Reporte_${clienteNombre}_${fechaInicio}_a_${fechaFin}.xlsx`;
}

// =============================================================================
// CREACIÓN DE HOJAS EXCEL
// =============================================================================

function crearHojaReporte(datos) {
    // Crear estructura base según la plantilla
    const hoja = [];
    
    // Título del reporte
    const fechaInicio = new Date(datos.periodo.inicio);
    const fechaFin = new Date(datos.periodo.fin);
    const mesInicio = fechaInicio.toLocaleDateString('es-ES', { month: 'short' }).toUpperCase();
    const mesFin = fechaFin.toLocaleDateString('es-ES', { month: 'short' }).toUpperCase();
    
    hoja[0] = [`SEMANA DEL ${fechaInicio.getDate()} - ${mesInicio} - ${fechaInicio.getFullYear()} AL ${fechaFin.getDate()} - ${mesFin} - ${fechaFin.getFullYear()}`];
    hoja[1] = [];
    hoja[2] = ['', '', 'VENTAS', '', '', 'CATEGORIA 1', '', '', 'CATEGORIA 2', '', ''];
    hoja[3] = ['FECHA', 'DIA', 'EFECTIVO', 'TRANSFERENCIA', 'TOTAL', 'EFECTIVO', 'TRANSFERENCIA', 'TOTAL', 'EFECTIVO', 'TRANSFERENCIA', 'TOTAL'];
    
    // Agrupar ventas por día y método de pago
    const ventasPorDia = {};
    
    datos.ventas.forEach(venta => {
        const fechaKey = venta.fecha;
        if (!ventasPorDia[fechaKey]) {
            ventasPorDia[fechaKey] = {
                dia: venta.dia,
                efectivo: 0,
                transferencia: 0,
                efectivo_cat1: 0,
                transferencia_cat1: 0,
                efectivo_cat2: 0,
                transferencia_cat2: 0
            };
        }
        
        if (venta.metodo_pago === 'efectivo') {
            // Distribuir entre categorías (ejemplo: 60% categoría 1, 40% categoría 2)
            ventasPorDia[fechaKey].efectivo += venta.total;
            ventasPorDia[fechaKey].efectivo_cat1 += venta.total * 0.6;
            ventasPorDia[fechaKey].efectivo_cat2 += venta.total * 0.4;
        } else if (venta.metodo_pago === 'transferencia') {
            ventasPorDia[fechaKey].transferencia += venta.total;
            ventasPorDia[fechaKey].transferencia_cat1 += venta.total * 0.6;
            ventasPorDia[fechaKey].transferencia_cat2 += venta.total * 0.4;
        }
    });
    
    // Llenar datos día por día
    let filaActual = 4;
    const fechasOrdenadas = Object.keys(ventasPorDia).sort();
    
    fechasOrdenadas.forEach(fecha => {
        const ventaDia = ventasPorDia[fecha];
        const totalDia = ventaDia.efectivo + ventaDia.transferencia;
        const totalCat1 = ventaDia.efectivo_cat1 + ventaDia.transferencia_cat1;
        const totalCat2 = ventaDia.efectivo_cat2 + ventaDia.transferencia_cat2;
        
        hoja[filaActual] = [
            formatearFechaExcel(fecha),
            ventaDia.dia,
            ventaDia.efectivo.toFixed(2),
            ventaDia.transferencia.toFixed(2),
            totalDia.toFixed(2),
            ventaDia.efectivo_cat1.toFixed(2),
            ventaDia.transferencia_cat1.toFixed(2),
            totalCat1.toFixed(2),
            ventaDia.efectivo_cat2.toFixed(2),
            ventaDia.transferencia_cat2.toFixed(2),
            totalCat2.toFixed(2)
        ];
        filaActual++;
    });
    
    // Fila de totales
    const filaTotales = filaActual;
    const filaInicio = 4;
    const filaFin = filaActual - 1;
    
    hoja[filaActual] = [
        '',
        '',
        `=SUM(C${filaInicio}:C${filaFin})`,
        `=SUM(D${filaInicio}:D${filaFin})`,
        `=SUM(E${filaInicio}:E${filaFin})`,
        `=SUM(F${filaInicio}:F${filaFin})`,
        `=SUM(G${filaInicio}:G${filaFin})`,
        `=SUM(H${filaInicio}:H${filaFin})`,
        `=SUM(I${filaInicio}:I${filaFin})`,
        `=SUM(J${filaInicio}:J${filaFin})`,
        `=SUM(K${filaInicio}:K${filaFin})`
    ];
    
    filaActual += 2;
    
    // Sección de compras
    hoja[filaActual] = ['DINERO COMPRAS', '', '', '', '', 'PROVEEDORES', 'TOTAL', '', '', '', ''];
    filaActual++;
    hoja[filaActual] = ['PRODUCTO', 'TOTAL', 'CANTIDAD', '', '', 'PROVEEDOR 1', 'Cuentas por Pagar', '', '', '', ''];
    filaActual++;
    
    // Agrupar compras por producto
    const comprasPorProducto = {};
    datos.compras.forEach(compra => {
        if (!comprasPorProducto[compra.producto]) {
            comprasPorProducto[compra.producto] = {
                total: 0,
                cantidad: 0
            };
        }
        comprasPorProducto[compra.producto].total += compra.total;
        comprasPorProducto[compra.producto].cantidad += compra.cantidad;
    });
    
    // Llenar productos comprados
    let contadorProductos = 0;
    Object.entries(comprasPorProducto).forEach(([producto, datosProducto]) => {
        if (contadorProductos < 8) { // Máximo 8 productos como en la plantilla
            hoja[filaActual] = [
                producto,
                datosProducto.total.toFixed(2),
                datosProducto.cantidad
            ];
            filaActual++;
            contadorProductos++;
        }
    });
    
    // Llenar proveedores con cuentas por pagar
    const proveedoresConSaldo = datos.proveedores.filter(p => p.saldo_pendiente > 0);
    
    proveedoresConSaldo.forEach((proveedor, index) => {
        if (index < 2) { // Máximo 2 proveedores como en la plantilla
            hoja[filaActual] = [
                '', '', '', '', '',
                `PROVEEDOR ${index + 1}: ${proveedor.nombre}`,
                proveedor.saldo_pendiente.toFixed(2)
            ];
            filaActual++;
        }
    });
    
    return XLSX.utils.aoa_to_sheet(hoja);
}

function crearHojaDetalles(datos) {
    const hoja = [];
    
    // Encabezados
    hoja[0] = ['DETALLE DE VENTAS POR DÍA'];
    hoja[1] = ['Cliente', datos.periodo.cliente];
    hoja[2] = ['Periodo', `${datos.periodo.inicio} al ${datos.periodo.fin}`];
    hoja[3] = [];
    hoja[4] = ['FECHA', 'DÍA', 'NÚMERO ORDEN', 'CLIENTE', 'MÉTODO PAGO', 'TOTAL'];
    
    // Detalles de ventas
    let filaActual = 5;
    datos.ventas.forEach(venta => {
        hoja[filaActual] = [
            formatearFechaExcel(venta.fecha),
            venta.dia,
            venta.numero_orden,
            venta.cliente_nombre_orden,
            venta.metodo_pago.toUpperCase(),
            venta.total.toFixed(2)
        ];
        filaActual++;
    });
    
    filaActual += 2;
    
    // Sección de productos
    hoja[filaActual] = ['PRODUCTOS EN INVENTARIO'];
    filaActual++;
    hoja[filaActual] = ['NOMBRE', 'CATEGORÍA', 'PRECIO', 'COSTO', 'STOCK', 'STOCK MÍNIMO', 'ESTADO'];
    filaActual++;
    
    datos.productos.forEach(producto => {
        const estado = producto.stock <= producto.stock_minimo ? 'CRÍTICO' : 'NORMAL';
        hoja[filaActual] = [
            producto.nombre,
            producto.categoria || 'SIN CATEGORÍA',
            producto.precio.toFixed(2),
            producto.costo.toFixed(2),
            producto.stock,
            producto.stock_minimo,
            estado
        ];
        filaActual++;
    });
    
    return XLSX.utils.aoa_to_sheet(hoja);
}

// =============================================================================
// FUNCIONES DE UTILIDAD
// =============================================================================

function formatTimeAgo(timestamp) {
    if (!timestamp) return 'Reciente';
    
    const now = new Date();
    const date = new Date(timestamp);
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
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
            <p>Cargando...</p>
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
    if (confirm('¿Cerrar sesión?')) {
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
    console.log('🔄 Actualizando dashboard...');
    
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
            showNotification('❌ Error al actualizar', 'error');
        } finally {
            botonActualizar.innerHTML = iconoOriginal;
            botonActualizar.disabled = false;
        }
    } else {
        await loadDashboardData();
    }
}

function showNotification(message, type = 'info') {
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
    console.log('📄 DOM cargado');
    
    setTimeout(() => {
        initializeDashboard();
        setInterval(actualizarDashboardCompleto, 120000);
    }, 500);
});

window.addEventListener('resize', function() {
    if (window.innerWidth > 768) {
        closeSidebar();
    }
});

// =============================================================================
// AGREGAR BOTÓN DE EXPORTAR EXCEL DESPUÉS DE CARGAR EL DASHBOARD
// =============================================================================

// Modificamos loadDashboardData para agregar el botón después de cargar los datos
async function loadDashboardData() {
    try {
        console.log('📥 Cargando datos del dashboard...');
        
        showLoadingState();
        
        // Renderizar clientes en el sidebar
        renderClientesAsignados();
        
        // Crear filtro de cliente si es GeneralAdmin
        if (dashboardState.esGeneralAdmin && dashboardState.clientes.length > 1 && !document.getElementById('client-filter')) {
            crearFiltroCliente();
        }
        
        // Actualizar el filtro si existe
        actualizarFiltroClienteUI();
        
        // Cargar datos
        await cargarMetricasReales();
        await cargarActividadReciente();
        await cargarAlertasReales();
        
        // Actualizar UI
        renderMetricasPrincipales();
        renderActividadReciente();
        renderAlertas();
        renderMetricasClave();
        
        // Inicializar gráfica
        await inicializarGraficaVentas();
        
        // Agregar botón de exportar Excel después de cargar los datos
        agregarBotonExportarExcel();
        
        hideLoadingState();
        console.log('✅ Datos del dashboard cargados correctamente');
        
    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showNotification('Error al cargar datos del dashboard', 'error');
        hideLoadingState();
    }
}

// =============================================================================
// FUNCIONES GLOBALES
// =============================================================================

window.actualizarDashboardCompleto = actualizarDashboardCompleto;
window.seleccionarCliente = seleccionarCliente;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;
window.exportarExcel = exportarExcel;

console.log('✅ Dashboard cargado - Sólo clientes asignados - Con exportación Excel');

// =============================================================================
// ESTILOS CSS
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
    
    .export-excel-btn {
        background: linear-gradient(135deg, #1e7e34 0%, #145a32 100%);
        border: none;
        color: white;
        padding: 10px 20px;
        border-radius: 6px;
        cursor: pointer;
        font-weight: 500;
        display: flex;
        align-items: center;
        gap: 8px;
        transition: all 0.3s ease;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    
    .export-excel-btn:hover {
        background: linear-gradient(135deg, #145a32 0%, #0e4a28 100%);
        transform: translateY(-2px);
        box-shadow: 0 4px 8px rgba(0,0,0,0.2);
    }
    
    .export-excel-btn:active {
        transform: translateY(0);
    }
    
    .export-excel-btn i {
        font-size: 16px;
    }
    
    .export-excel-btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
        transform: none;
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
        
        .export-excel-btn {
            padding: 8px 16px;
            font-size: 14px;
        }
        
        .filters-row {
            flex-wrap: wrap;
            gap: 10px;
        }
        
        .export-excel-btn,
        .update-btn {
            flex: 1;
            min-width: 140px;
        }
    }
`;

document.head.appendChild(estilosCSS);