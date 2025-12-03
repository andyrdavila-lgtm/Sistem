// static/js/inicio.js - MÓDULO DASHBOARD PRINCIPAL CON DATOS REALES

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
    console.log('🚀 Inicializando dashboard con datos reales...');
    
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
                dashboardState.esGeneralAdmin = data.user.department === 'GeneralAdmin';
                
                const userNameElement = document.querySelector('.user-name');
                if (userNameElement) {
                    userNameElement.textContent = data.user.full_name;
                }
                
                const userPositionElement = document.querySelector('.user-position');
                if (userPositionElement && dashboardState.esGeneralAdmin) {
                    userPositionElement.textContent = 'Administrador General';
                }
            }
        }
    } catch (error) {
        console.error('❌ Error obteniendo usuario:', error);
        dashboardState.usuarioActual = {
            id: 10,
            username: 'andy_rdavila',
            full_name: 'Andres',
            department: 'GeneralAdmin',
            client_id: null,
            role: 'superadmin'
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
        
        loadDashboardData();
    }
}

// =============================================================================
// FUNCIONES PRINCIPALES DE CARGA DE DATOS REALES
// =============================================================================

async function loadDashboardData() {
    try {
        console.log('📥 Cargando datos reales del dashboard...');
        showLoadingState();
        
        if (dashboardState.esGeneralAdmin) {
            await cargarClientesGeneralAdmin();
            await cargarMetricasConsolidadasReales();
        } else {
            await cargarClienteUsuario();
            await cargarMetricasClienteReales();
        }
        
        await cargarMetricasAvanzadasReales();
        await cargarMetricasClaveReales();
        await cargarActividadRecienteReal();
        await cargarAnalisisClientesReal();
        await cargarDatosGraficaReal();
        await actualizarAlertasReales();
        
        hideLoadingState();
        console.log('✅ Datos reales del dashboard cargados correctamente');
        
    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showNotification('Error al cargar datos del dashboard', 'error');
        hideLoadingState();
    }
}

async function cargarClientesGeneralAdmin() {
    try {
        const response = await fetch(`/api/dashboard/clients/by-owner?owner_names=${encodeURIComponent(dashboardState.usuarioActual.full_name)}`);
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                dashboardState.clientes = data.clients.map(cliente => ({
                    id: cliente.id,
                    nombre: cliente.business_name,
                    business_name: cliente.business_name,
                    owner_names: cliente.owner_names,
                    estado: cliente.is_active ? 'Activo' : 'Inactivo',
                    tipo: cliente.business_type || 'Negocio'
                }));
            }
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
        if (!dashboardState.usuarioActual.client_id) {
            throw new Error('Usuario no tiene cliente asignado');
        }
        
        const response = await fetch(`/api/dashboard/clients/${dashboardState.usuarioActual.client_id}`);
        
        if (response.ok) {
            const data = await response.json();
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
            }
        }
        
        renderClientesAsignados();
        
    } catch (error) {
        console.error('❌ Error cargando cliente usuario:', error);
        dashboardState.clientes = [];
        renderClientesAsignados();
    }
}

async function cargarMetricasConsolidadasReales() {
    try {
        console.log('📊 Cargando métricas consolidadas reales...');
        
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
        
        if (clientesAConsultar.length === 0) {
            dashboardState.metricas = metricasTotales;
            renderMetricasPrincipales();
            return;
        }
        
        // Obtener métricas para cada cliente
        for (const cliente of clientesAConsultar) {
            const metricasCliente = await obtenerMetricasClienteReal(cliente.id);
            
            // Sumar métricas
            Object.keys(metricasTotales).forEach(key => {
                if (typeof metricasCliente[key] === 'number') {
                    metricasTotales[key] += metricasCliente[key];
                }
            });
        }
        
        // Calcular promedios para porcentajes
        const numClientes = clientesAConsultar.length;
        metricasTotales.satisfaccion = numClientes > 0 ? metricasTotales.satisfaccion / numClientes : 0;
        metricasTotales.rendimiento = numClientes > 0 ? metricasTotales.rendimiento / numClientes : 0;
        metricasTotales.margenGanancia = numClientes > 0 ? metricasTotales.margenGanancia / numClientes : 0;
        metricasTotales.eficienciaOperativa = numClientes > 0 ? metricasTotales.eficienciaOperativa / numClientes : 0;
        
        dashboardState.metricas = metricasTotales;
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error cargando métricas consolidadas:', error);
    }
}

async function cargarMetricasClienteReales() {
    try {
        console.log('📊 Cargando métricas reales del cliente...');
        
        if (!dashboardState.clienteSeleccionado) return;
        
        const metricasCliente = await obtenerMetricasClienteReal(dashboardState.clienteSeleccionado.id);
        
        dashboardState.metricas = metricasCliente;
        renderMetricasPrincipales();
        
    } catch (error) {
        console.error('❌ Error cargando métricas del cliente:', error);
    }
}

async function obtenerMetricasClienteReal(clienteId) {
    try {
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
            clientesActivos: 1
        };
        
        // Obtener órdenes del cliente
        const responseOrders = await fetch(`/api/orders/client/${clienteId}?start=${dashboardState.fechaFiltros.inicio}&end=${dashboardState.fechaFiltros.fin}`);
        if (responseOrders.ok) {
            const data = await responseOrders.json();
            const ordenes = data.orders || [];
            
            // 1. Ingresos Totales (total de órdenes con status = 'sold')
            const ordenesVendidas = ordenes.filter(o => o.status === 'sold');
            metricas.ingresos = ordenesVendidas.reduce((sum, orden) => sum + parseFloat(orden.total || 0), 0);
            
            // 2. Ventas del Día (total vendido hoy)
            const hoy = new Date().toISOString().split('T')[0];
            const ventasHoy = ordenesVendidas.filter(o => {
                const fechaOrden = o.created_at ? o.created_at.split('T')[0] : null;
                return fechaOrden === hoy;
            });
            metricas.ventasHoy = ventasHoy.reduce((sum, orden) => sum + parseFloat(orden.total || 0), 0);
            
            // 3. Transacciones/Día (cantidad de órdenes vendidas hoy)
            metricas.transaccionesDia = ventasHoy.length;
            
            // 4. Tickets Abiertos (órdenes con status != 'sold')
            metricas.ticketsAbiertos = ordenes.filter(o => o.status !== 'sold').length;
            
            // 5. Pedidos Activos (para Menú Digital - órdenes con status específicos)
            const statusPedidosActivos = ['pending', 'preparing', 'ready'];
            metricas.pedidosActivos = ordenes.filter(o => statusPedidosActivos.includes(o.status)).length;
            
            // 6. Satisfacción (Total Pedidos - cancelados) / Total Pedidos
            const totalPedidos = ordenes.length;
            const cancelados = ordenes.filter(o => o.status === 'cancelled').length;
            metricas.satisfaccion = totalPedidos > 0 ? ((totalPedidos - cancelados) / totalPedidos) * 100 : 0;
            
            // 7. Flujo de Caja (total de órdenes vendidas)
            metricas.flujoCaja = metricas.ingresos;
        }
        
        // Obtener productos del cliente
        const responseProducts = await fetch(`/api/products/client/${clienteId}`);
        if (responseProducts.ok) {
            const data = await responseProducts.json();
            const productos = data.products || [];
            metricas.totalProductos = productos.length;
            
            // 8. Stock Crítico (productos con stock <= low_stock_threshold + 2)
            metricas.stockCritico = productos.filter(p => {
                const stock = parseInt(p.stock) || 0;
                const threshold = parseInt(p.low_stock_threshold) || 10;
                return stock <= (threshold + 2);
            }).length;
            
            // 9. Rotación de Inventario (ventas / inventario promedio)
            const valorInventario = productos.reduce((sum, p) => {
                const stock = parseInt(p.stock) || 0;
                const precio = parseFloat(p.price) || 0;
                return sum + (stock * precio);
            }, 0);
            
            metricas.rotacionInventario = valorInventario > 0 ? (metricas.ingresos / valorInventario) : 0;
        }
        
        // Obtener rendimiento mensual (comparación con mes anterior)
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
        const lastMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
        
        const firstDayCurrentMonth = new Date(currentYear, currentMonth, 1);
        const lastDayCurrentMonth = new Date(currentYear, currentMonth + 1, 0);
        const firstDayLastMonth = new Date(lastMonthYear, lastMonth, 1);
        const lastDayLastMonth = new Date(lastMonthYear, lastMonth + 1, 0);
        
        // Obtener ventas del mes actual
        const responseCurrentMonth = await fetch(`/api/orders/client/${clienteId}?start=${firstDayCurrentMonth.toISOString().split('T')[0]}&end=${lastDayCurrentMonth.toISOString().split('T')[0]}&status=sold`);
        let ventasCurrentMonth = 0;
        if (responseCurrentMonth.ok) {
            const data = await responseCurrentMonth.json();
            const ordenesCurrent = data.orders || [];
            ventasCurrentMonth = ordenesCurrent.reduce((sum, orden) => sum + parseFloat(orden.total || 0), 0);
        }
        
        // Obtener ventas del mes anterior
        const responseLastMonth = await fetch(`/api/orders/client/${clienteId}?start=${firstDayLastMonth.toISOString().split('T')[0]}&end=${lastDayLastMonth.toISOString().split('T')[0]}&status=sold`);
        let ventasLastMonth = 0;
        if (responseLastMonth.ok) {
            const data = await responseLastMonth.json();
            const ordenesLast = data.orders || [];
            ventasLastMonth = ordenesLast.reduce((sum, orden) => sum + parseFloat(orden.total || 0), 0);
        }
        
        // 10. Rendimiento Mensual (crecimiento vs mes anterior)
        metricas.rendimiento = ventasLastMonth > 0 ? ((ventasCurrentMonth - ventasLastMonth) / ventasLastMonth) * 100 : 100;
        
        // 11. Margen de Ganancia (usando datos de contabilidad.js)
        try {
            const datosContabilidad = await window.obtenerDatosParaGrafica();
            metricas.margenGanancia = datosContabilidad.margen || 0;
        } catch (e) {
            metricas.margenGanancia = 0;
        }
        
        // 12. Eficiencia Operativa (usando datos de contabilidad.js)
        try {
            const datosContabilidad = await window.obtenerDatosParaGrafica();
            metricas.eficienciaOperativa = datosContabilidad.eficiencia || 0;
        } catch (e) {
            metricas.eficienciaOperativa = 0;
        }
        
        return metricas;
        
    } catch (error) {
        console.error(`❌ Error obteniendo métricas para cliente ${clienteId}:`, error);
        return {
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
            clientesActivos: 1
        };
    }
}

async function cargarMetricasAvanzadasReales() {
    try {
        renderMetricasAvanzadas();
    } catch (error) {
        console.error('❌ Error cargando métricas avanzadas:', error);
    }
}

async function cargarMetricasClaveReales() {
    try {
        console.log('🔑 Cargando métricas clave reales...');
        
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
        
        renderMetricasClave(metricasClave);
        
    } catch (error) {
        console.error('❌ Error cargando métricas clave:', error);
    }
}

async function cargarActividadRecienteReal() {
    try {
        console.log('🔄 Cargando actividad reciente real...');
        
        let actividades = [];
        let clientesIds = [];
        
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                clientesIds = dashboardState.clientes.map(c => c.id);
            } else {
                clientesIds = [parseInt(dashboardState.clienteFiltro)];
            }
        } else {
            clientesIds = [dashboardState.usuarioActual.client_id];
        }
        
        for (const clienteId of clientesIds) {
            try {
                // Obtener órdenes recientes
                const responseOrders = await fetch(`/api/orders/client/${clienteId}?limit=10&order_by=created_at&order=desc`);
                if (responseOrders.ok) {
                    const data = await responseOrders.json();
                    const ordenes = data.orders || [];
                    
                    const actividadesOrdenes = ordenes.map(orden => ({
                        titulo: orden.status === 'sold' ? 'Venta registrada' : 
                               orden.status === 'pending' ? 'Pedido pendiente' :
                               orden.status === 'preparing' ? 'Pedido en preparación' :
                               orden.status === 'ready' ? 'Pedido listo' :
                               orden.status === 'cancelled' ? 'Pedido cancelado' : 'Actualización de pedido',
                        detalles: `Pedido #${orden.id} - Cliente: ${orden.customer_name || 'N/A'} - Monto: $${parseFloat(orden.total || 0).toFixed(2)}`,
                        tiempo: formatTimeAgo(orden.created_at),
                        icono: orden.status === 'sold' ? 'fas fa-shopping-cart' :
                              orden.status === 'cancelled' ? 'fas fa-times-circle' :
                              'fas fa-utensils',
                        color: orden.status === 'sold' ? 'success' :
                              orden.status === 'cancelled' ? 'error' :
                              'primary'
                    }));
                    
                    actividades = actividades.concat(actividadesOrdenes);
                }
                
                // Obtener alertas de stock
                const responseProducts = await fetch(`/api/products/client/${clienteId}?low_stock=true`);
                if (responseProducts.ok) {
                    const data = await responseProducts.json();
                    const productosBajos = data.products || [];
                    
                    const actividadesStock = productosBajos.map(producto => ({
                        titulo: 'Stock bajo detectado',
                        detalles: `Producto: ${producto.name} - Stock: ${producto.stock} unidades`,
                        tiempo: 'Reciente',
                        icono: 'fas fa-exclamation-triangle',
                        color: 'warning'
                    }));
                    
                    actividades = actividades.concat(actividadesStock);
                }
            } catch (e) {
                console.log(`⚠️ No se pudo obtener actividad para cliente ${clienteId}`);
            }
        }
        
        // Ordenar por tiempo (más reciente primero)
        actividades.sort((a, b) => {
            const timeA = a.tiempo.includes('segundos') ? 0 : 
                         a.tiempo.includes('min') ? parseInt(a.tiempo) : 
                         a.tiempo.includes('horas') ? parseInt(a.tiempo) * 60 : 9999;
            const timeB = b.tiempo.includes('segundos') ? 0 : 
                         b.tiempo.includes('min') ? parseInt(b.tiempo) : 
                         b.tiempo.includes('horas') ? parseInt(b.tiempo) * 60 : 9999;
            return timeA - timeB;
        });
        
        dashboardState.actividadReciente = actividades.slice(0, 10);
        renderActividadReciente();
        
    } catch (error) {
        console.error('❌ Error cargando actividad reciente:', error);
        dashboardState.actividadReciente = [];
        renderActividadReciente();
    }
}

async function cargarAnalisisClientesReal() {
    try {
        console.log('👤 Cargando análisis de clientes real...');
        
        let datosAnalisis = {
            frecuenciaCompra: 0,
            valorTransaccion: 0,
            segmentosActivos: 0
        };
        
        let clientesIds = [];
        
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                clientesIds = dashboardState.clientes.map(c => c.id);
            } else {
                clientesIds = [parseInt(dashboardState.clienteFiltro)];
            }
        } else {
            clientesIds = [dashboardState.usuarioActual.client_id];
        }
        
        for (const clienteId of clientesIds) {
            try {
                // Obtener órdenes del cliente
                const responseOrders = await fetch(`/api/orders/client/${clienteId}?start=${dashboardState.fechaFiltros.inicio}&end=${dashboardState.fechaFiltros.fin}&status=sold`);
                if (responseOrders.ok) {
                    const data = await responseOrders.json();
                    const ordenes = data.orders || [];
                    
                    if (ordenes.length > 0) {
                        // Calcular frecuencia de compra (transacciones por cliente)
                        const clientesUnicos = [...new Set(ordenes.map(o => o.customer_id || o.customer_name))];
                        datosAnalisis.frecuenciaCompra += ordenes.length / Math.max(clientesUnicos.length, 1);
                        
                        // Calcular valor promedio de transacción
                        const totalVentas = ordenes.reduce((sum, orden) => sum + parseFloat(orden.total || 0), 0);
                        datosAnalisis.valorTransaccion += totalVentas / ordenes.length;
                        
                        // Segmentos activos (clientes únicos)
                        datosAnalisis.segmentosActivos += clientesUnicos.length;
                    }
                }
            } catch (e) {
                console.log(`⚠️ No se pudo obtener análisis para cliente ${clienteId}`);
            }
        }
        
        // Promediar si hay múltiples clientes
        if (clientesIds.length > 1) {
            datosAnalisis.frecuenciaCompra = datosAnalisis.frecuenciaCompra / clientesIds.length;
            datosAnalisis.valorTransaccion = datosAnalisis.valorTransaccion / clientesIds.length;
        }
        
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

async function cargarDatosGraficaReal() {
    try {
        console.log('📊 Cargando datos para gráfica real...');
        
        let datosGrafica = [];
        let clientesIds = [];
        
        if (dashboardState.esGeneralAdmin) {
            if (dashboardState.clienteFiltro === 'all') {
                clientesIds = dashboardState.clientes.map(c => c.id);
            } else {
                clientesIds = [parseInt(dashboardState.clienteFiltro)];
            }
        } else {
            clientesIds = [dashboardState.usuarioActual.client_id];
        }
        
        for (const clienteId of clientesIds) {
            try {
                // Obtener ventas por día/mes para la gráfica
                const responseSales = await fetch(`/api/dashboard/sales/chart?client_id=${clienteId}&start=${dashboardState.fechaFiltros.inicio}&end=${dashboardState.fechaFiltros.fin}`);
                if (responseSales.ok) {
                    const data = await responseSales.json();
                    if (data.success && data.chart_data) {
                        datosGrafica = datosGrafica.concat(data.chart_data);
                    }
                }
            } catch (e) {
                console.log(`⚠️ No se pudo obtener datos de gráfica para cliente ${clienteId}`);
            }
        }
        
        dashboardState.datosGrafica = datosGrafica;
        renderGrafica();
        
    } catch (error) {
        console.error('❌ Error cargando datos de gráfica:', error);
        dashboardState.datosGrafica = [];
        renderGrafica();
    }
}

async function actualizarAlertasReales() {
    try {
        console.log('🔔 Actualizando alertas reales...');
        
        const alertas = [];
        
        // Alertas de stock crítico
        if (dashboardState.metricas.stockCritico > 0) {
            alertas.push({
                tipo: 'warning',
                mensaje: `${dashboardState.metricas.stockCritico} productos con stock crítico`,
                icono: 'fas fa-exclamation-triangle'
            });
        }
        
        // Alertas de tickets abiertos
        if (dashboardState.metricas.ticketsAbiertos > 10) {
            alertas.push({
                tipo: 'info',
                mensaje: `${dashboardState.metricas.ticketsAbiertos} pedidos pendientes`,
                icono: 'fas fa-utensils'
            });
        }
        
        // Alertas de satisfacción baja
        if (dashboardState.metricas.satisfaccion < 80) {
            alertas.push({
                tipo: 'error',
                mensaje: `Satisfacción del cliente baja: ${dashboardState.metricas.satisfaccion.toFixed(1)}%`,
                icono: 'fas fa-exclamation-circle'
            });
        }
        
        // Alertas de rendimiento negativo
        if (dashboardState.metricas.rendimiento < 0) {
            alertas.push({
                tipo: 'warning',
                mensaje: `Rendimiento negativo: ${dashboardState.metricas.rendimiento.toFixed(1)}%`,
                icono: 'fas fa-chart-line'
            });
        }
        
        // Alerta de sistema operativo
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

function renderAnalisisClientes(datos) {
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

function renderGrafica() {
    const contenedor = document.getElementById('negocios-chart');
    if (!contenedor) return;
    
    if (dashboardState.datosGrafica.length === 0) {
        contenedor.innerHTML = `
            <div class="chart-placeholder">
                <i class="fas fa-chart-pie"></i>
                <p>No hay datos para mostrar</p>
                <small>Seleccione un cliente o período con datos</small>
            </div>
        `;
        return;
    }
    
    // Implementar gráfica real aquí (usando Chart.js o similar)
    // Por ahora mostramos un resumen simple
    contenedor.innerHTML = `
        <div class="chart-summary">
            <h4>Resumen de Rendimiento</h4>
            <div class="chart-data">
                <div class="chart-item">
                    <span class="label">Total Ventas:</span>
                    <span class="value">$${dashboardState.metricas.ingresos.toFixed(2)}</span>
                </div>
                <div class="chart-item">
                    <span class="label">Transacciones:</span>
                    <span class="value">${dashboardState.metricas.transaccionesDia}</span>
                </div>
                <div class="chart-item">
                    <span class="label">Clientes Activos:</span>
                    <span class="value">${dashboardState.clientes.filter(c => c.estado === 'Activo').length}</span>
                </div>
            </div>
        </div>
    `;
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
            <p>Cargando datos reales...</p>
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
            showNotification('✅ Dashboard actualizado con datos reales', 'success');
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
    console.log('📄 DOM cargado, inicializando dashboard con datos reales...');
    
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
window.cargarActividadReciente = cargarActividadRecienteReal;
window.actualizarAlertas = actualizarAlertasReales;
window.seleccionarCliente = seleccionarCliente;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;

console.log('✅ Módulo dashboard con datos reales cargado completamente');
