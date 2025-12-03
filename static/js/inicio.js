// =============================================================================
// DASHBOARD COMPLETO CON GENERADOR DE EXCEL EXACTO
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
    console.log('🚀 Inicializando dashboard...');
    
    try {
        await obtenerUsuarioActual();
        setupDashboardEventListeners();
        configurarFechasPorDefecto();
        await loadDashboardData();
        
        inicializarBotonReporteExcel();
        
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
        
        // Si no hay respuesta, usar datos por defecto
        if (!dashboardState.usuarioActual) {
            dashboardState.usuarioActual = {
                id: 15,
                full_name: 'Administrador',
                client_id: null,
                is_general_admin: false
            };
            dashboardState.esGeneralAdmin = false;
        }
        
        // Actualizar UI
        const userNameElement = document.querySelector('.user-name');
        if (userNameElement) {
            userNameElement.textContent = dashboardState.usuarioActual.full_name || 'Administrador';
        }
        
        const userPositionElement = document.querySelector('.user-position');
        if (userPositionElement) {
            userPositionElement.textContent = dashboardState.esGeneralAdmin ? 'Administrador General' : 'Usuario';
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo usuario:', error);
        dashboardState.usuarioActual = {
            id: 15,
            full_name: 'Administrador',
            client_id: null,
            is_general_admin: false
        };
        dashboardState.esGeneralAdmin = false;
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
// GENERADOR DE REPORTE EXCEL EXACTO
// =============================================================================

function inicializarBotonReporteExcel() {
    console.log('📊 Inicializando botón de reporte Excel...');
    
    const botonExistente = document.getElementById('btn-generar-reporte-excel');
    if (!botonExistente) {
        crearBotonGenerarReporte();
    }
}

function crearBotonGenerarReporte() {
    const contenedorBotones = document.querySelector('.filters-row') || 
                              document.querySelector('.date-filters') ||
                              document.querySelector('.dashboard-header');
    
    if (contenedorBotones) {
        const boton = document.createElement('button');
        boton.id = 'btn-generar-reporte-excel';
        boton.className = 'btn btn-excel update-btn';
        boton.innerHTML = '<i class="fas fa-file-excel"></i> Generar Reporte Excel';
        boton.addEventListener('click', generarReporteExcelExacto);
        
        contenedorBotones.appendChild(boton);
        console.log('✅ Botón de reporte Excel agregado');
    }
}

async function generarReporteExcelExacto() {
    try {
        console.log('🚀 Generando reporte Excel EXACTO...');
        
        const boton = event?.currentTarget || document.getElementById('btn-generar-reporte-excel');
        if (boton) {
            boton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generando...';
            boton.disabled = true;
        }
        
        showNotification('⏳ Generando reporte Excel...', 'info');
        
        // Obtener datos reales para el reporte
        const datosReporte = await obtenerDatosRealesParaReporte();
        
        // Crear el archivo Excel exacto
        crearExcelExacto(datosReporte);
        
        showNotification('✅ Reporte Excel generado correctamente', 'success');
        
    } catch (error) {
        console.error('❌ Error generando reporte Excel:', error);
        showNotification(`❌ Error: ${error.message}`, 'error');
    } finally {
        const boton = event?.currentTarget || document.getElementById('btn-generar-reporte-excel');
        if (boton) {
            boton.innerHTML = '<i class="fas fa-file-excel"></i> Generar Reporte Excel';
            boton.disabled = false;
        }
    }
}

async function obtenerDatosRealesParaReporte() {
    console.log('📊 Obteniendo datos reales para reporte...');
    
    try {
        // Obtener ventas del período
        const ventas = await obtenerVentasReales();
        
        // Obtener datos de compras
        const compras = await obtenerComprasReales();
        
        // Obtener cuentas por pagar
        const cuentasPorPagar = await obtenerCuentasPorPagarReales();
        
        // Obtener categorías reales
        const categorias = await obtenerCategoriasReales();
        
        console.log('📊 Datos obtenidos para reporte:', {
            ventas: ventas.length,
            compras: compras.length,
            cuentasPorPagar: cuentasPorPagar.length,
            categorias: categorias.length
        });
        
        return {
            ventas: ventas,
            compras: compras,
            cuentasPorPagar: cuentasPorPagar,
            categorias: categorias,
            fechaInicio: dashboardState.fechaFiltros.inicio,
            fechaFin: dashboardState.fechaFiltros.fin
        };
        
    } catch (error) {
        console.error('Error obteniendo datos para reporte:', error);
        throw error;
    }
}

async function obtenerVentasReales() {
    try {
        console.log('🛍️ Obteniendo ventas reales...');
        
        const fechaInicio = dashboardState.fechaFiltros.inicio;
        const fechaFin = dashboardState.fechaFiltros.fin;
        
        // Obtener órdenes desde la API
        let ordenes = [];
        try {
            const response = await fetch(`/api/orders?fecha_inicio=${fechaInicio}&fecha_fin=${fechaFin}`);
            if (response.ok) {
                const data = await response.json();
                ordenes = data.orders || data || [];
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron obtener órdenes desde API');
        }
        
        // Si no hay órdenes desde API, intentar obtener desde contabilidad
        if (ordenes.length === 0) {
            try {
                const response = await fetch(`/api/contabilidad/movimientos?fecha_inicio=${fechaInicio}&fecha_fin=${fechaFin}&tipo=ingreso_venta`);
                if (response.ok) {
                    const data = await response.json();
                    ordenes = data.movimientos || [];
                }
            } catch (error) {
                console.warn('⚠️ No se pudieron obtener ventas desde contabilidad');
            }
        }
        
        // Calcular ventas por día
        const ventasPorDia = calcularVentasPorDia(ordenes, fechaInicio, fechaFin);
        
        console.log(`📊 Ventas reales obtenidas: ${ventasPorDia.length} días`);
        return ventasPorDia;
        
    } catch (error) {
        console.error('Error obteniendo ventas reales:', error);
        return [];
    }
}

function calcularVentasPorDia(ordenes, fechaInicio, fechaFin) {
    const ventasPorDia = {};
    const fechaInicioObj = new Date(fechaInicio);
    const fechaFinObj = new Date(fechaFin);
    
    // Crear estructura para cada día del período
    for (let fecha = new Date(fechaInicioObj); fecha <= fechaFinObj; fecha.setDate(fecha.getDate() + 1)) {
        const fechaStr = fecha.toISOString().split('T')[0];
        const diaSemana = obtenerNombreDia(fecha.getDay());
        
        ventasPorDia[fechaStr] = {
            fecha: fechaStr,
            dia: diaSemana,
            efectivo: 0,
            transferencia: 0,
            total: 0,
            cat1_efectivo: 0,
            cat1_transferencia: 0,
            cat1_total: 0,
            cat2_efectivo: 0,
            cat2_transferencia: 0,
            cat2_total: 0
        };
    }
    
    // Procesar cada orden
    ordenes.forEach(orden => {
        let fechaOrden;
        
        if (orden.fecha) {
            fechaOrden = new Date(orden.fecha);
        } else if (orden.created_at) {
            fechaOrden = new Date(orden.created_at);
        } else {
            return; // Saltar órdenes sin fecha
        }
        
        const fechaStr = fechaOrden.toISOString().split('T')[0];
        
        // Solo procesar órdenes dentro del período
        if (fechaOrden < fechaInicioObj || fechaOrden > fechaFinObj) {
            return;
        }
        
        if (!ventasPorDia[fechaStr]) {
            return;
        }
        
        const monto = parseFloat(orden.total || orden.monto || 0);
        const metodoPago = determinarMetodoPago(orden);
        const categoria = determinarCategoriaVenta(orden);
        
        // Agregar por método de pago
        if (metodoPago === 'efectivo') {
            ventasPorDia[fechaStr].efectivo += monto;
        } else if (metodoPago === 'transferencia') {
            ventasPorDia[fechaStr].transferencia += monto;
        }
        
        ventasPorDia[fechaStr].total += monto;
        
        // Agregar por categoría
        if (categoria === 'categoria1') {
            if (metodoPago === 'efectivo') {
                ventasPorDia[fechaStr].cat1_efectivo += monto;
            } else {
                ventasPorDia[fechaStr].cat1_transferencia += monto;
            }
            ventasPorDia[fechaStr].cat1_total += monto;
        } else if (categoria === 'categoria2') {
            if (metodoPago === 'efectivo') {
                ventasPorDia[fechaStr].cat2_efectivo += monto;
            } else {
                ventasPorDia[fechaStr].cat2_transferencia += monto;
            }
            ventasPorDia[fechaStr].cat2_total += monto;
        }
    });
    
    // Convertir a array y ordenar por fecha
    return Object.values(ventasPorDia).sort((a, b) => 
        new Date(a.fecha) - new Date(b.fecha)
    );
}

async function obtenerComprasReales() {
    try {
        console.log('📦 Obteniendo compras reales...');
        
        let compras = [];
        
        // Intentar obtener desde API de compras
        try {
            const response = await fetch('/api/compras/ordenes');
            if (response.ok) {
                const data = await response.json();
                compras = data.ordenes || [];
                
                // Filtrar por fecha del período
                compras = compras.filter(compra => {
                    if (!compra.fecha) return false;
                    const fechaCompra = new Date(compra.fecha);
                    const fechaInicio = new Date(dashboardState.fechaFiltros.inicio);
                    const fechaFin = new Date(dashboardState.fechaFiltros.fin);
                    return fechaCompra >= fechaInicio && fechaCompra <= fechaFin;
                });
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron obtener compras desde API');
        }
        
        // Si no hay compras, intentar obtener desde contabilidad
        if (compras.length === 0) {
            try {
                const response = await fetch('/api/contabilidad/movimientos?tipo=gasto_compras');
                if (response.ok) {
                    const data = await response.json();
                    compras = data.movimientos || [];
                }
            } catch (error) {
                console.warn('⚠️ No se pudieron obtener compras desde contabilidad');
            }
        }
        
        // Procesar compras para el formato
        const comprasProcesadas = [];
        
        compras.forEach(compra => {
            // Si tiene items, procesar cada item
            if (compra.items && Array.isArray(compra.items)) {
                compra.items.forEach(item => {
                    comprasProcesadas.push({
                        producto: item.nombre || item.product_name || 'Producto sin nombre',
                        total: parseFloat(item.precio || item.price || item.total || 0),
                        cantidad: parseInt(item.cantidad || item.quantity || 1),
                        proveedor: compra.proveedor || 'Sin proveedor'
                    });
                });
            } else {
                // Si no tiene items, agregar como compra general
                comprasProcesadas.push({
                    producto: compra.descripcion || compra.concepto || 'Compra General',
                    total: parseFloat(compra.total || compra.monto || 0),
                    cantidad: 1,
                    proveedor: compra.proveedor || 'Sin proveedor'
                });
            }
        });
        
        console.log(`📦 Compras reales obtenidas: ${comprasProcesadas.length} items`);
        return comprasProcesadas;
        
    } catch (error) {
        console.error('Error obteniendo compras reales:', error);
        return [];
    }
}

async function obtenerCuentasPorPagarReales() {
    try {
        console.log('💰 Obteniendo cuentas por pagar reales...');
        
        let cuentasPorPagar = [];
        
        // Intentar obtener desde API de compras
        try {
            const response = await fetch('/api/compras/ordenes?estado=pendiente');
            if (response.ok) {
                const data = await response.json();
                const ordenesPendientes = data.ordenes || [];
                
                cuentasPorPagar = ordenesPendientes.map(orden => ({
                    proveedor: orden.proveedor || 'Proveedor General',
                    total: parseFloat(orden.total || 0),
                    estado: orden.estado || 'pendiente'
                }));
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron obtener cuentas por pagar desde API de compras');
        }
        
        // Si no hay cuentas, intentar obtener desde contabilidad
        if (cuentasPorPagar.length === 0) {
            try {
                const response = await fetch('/api/contabilidad/cuentas-por-pagar');
                if (response.ok) {
                    const data = await response.json();
                    cuentasPorPagar = data.cuentas || [];
                }
            } catch (error) {
                console.warn('⚠️ No se pudieron obtener cuentas por pagar desde contabilidad');
            }
        }
        
        console.log(`💰 Cuentas por pagar obtenidas: ${cuentasPorPagar.length}`);
        return cuentasPorPagar;
        
    } catch (error) {
        console.error('Error obteniendo cuentas por pagar:', error);
        return [];
    }
}

async function obtenerCategoriasReales() {
    try {
        console.log('🏷️ Obteniendo categorías reales...');
        
        let categorias = [];
        
        // Intentar obtener desde API de productos
        try {
            const response = await fetch('/api/products/categories');
            if (response.ok) {
                const data = await response.json();
                categorias = data.categories || data || [];
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron obtener categorías desde API de productos');
        }
        
        // Si no hay categorías, usar valores por defecto
        if (categorias.length === 0) {
            categorias = ['Productos', 'Servicios'];
        }
        
        console.log(`🏷️ Categorías obtenidas: ${categorias.length}`);
        return categorias;
        
    } catch (error) {
        console.error('Error obteniendo categorías:', error);
        return ['Productos', 'Servicios'];
    }
}

function determinarMetodoPago(orden) {
    if (!orden) return 'efectivo';
    
    const metodo = (orden.payment_method || orden.metodo_pago || '').toLowerCase();
    
    if (metodo.includes('transfer') || metodo.includes('banco') || metodo.includes('digital') || 
        metodo.includes('deposito') || metodo.includes('credito') || metodo.includes('debito')) {
        return 'transferencia';
    }
    
    return 'efectivo';
}

function determinarCategoriaVenta(orden) {
    // Esta función determina si una venta pertenece a categoria1 o categoria2
    // Puedes personalizar esta lógica según tus necesidades
    
    if (!orden) return 'categoria1';
    
    // Por defecto, alternar entre categorías
    const ordenId = orden.id || 0;
    return ordenId % 2 === 0 ? 'categoria1' : 'categoria2';
}

function obtenerNombreDia(numeroDia) {
    const dias = [
        'DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'
    ];
    return dias[numeroDia] || 'DESCONOCIDO';
}

function crearExcelExacto(datosReporte) {
    try {
        console.log('📄 Creando Excel exacto...');
        
        if (typeof XLSX === 'undefined') {
            throw new Error('SheetJS no está cargado. Incluye: <script src="https://cdn.sheetjs.com/xlsx-0.19.3/package/dist/xlsx.full.min.js"></script>');
        }
        
        // Crear libro de trabajo
        const wb = XLSX.utils.book_new();
        
        // Crear hoja de cálculo con datos EXACTOS como en la plantilla
        const datosExcel = crearEstructuraExactaExcel(datosReporte);
        
        // Convertir a hoja de trabajo
        const ws = XLSX.utils.aoa_to_sheet(datosExcel);
        
        // Configurar anchos de columnas
        const wscols = [
            { wch: 25 }, // Columna A ancha para SEMANA DEL...
            { wch: 10 }, // Columna B
            { wch: 12 }, // Columna C
            { wch: 15 }, // Columna D
            { wch: 10 }, // Columna E
            { wch: 12 }, // Columna F
            { wch: 15 }, // Columna G
            { wch: 10 }, // Columna H
            { wch: 12 }, // Columna I
            { wch: 15 }, // Columna J
            { wch: 10 }  // Columna K
        ];
        ws['!cols'] = wscols;
        
        // Agregar hoja al libro
        XLSX.utils.book_append_sheet(wb, ws, "Reporte Semanal");
        
        // Generar y descargar archivo
        const fechaActual = new Date();
        const nombreArchivo = `Reporte_Semanal_${fechaActual.getFullYear()}_${fechaActual.getMonth() + 1}_${fechaActual.getDate()}.xlsx`;
        
        XLSX.writeFile(wb, nombreArchivo);
        
        console.log('✅ Excel generado exacto:', nombreArchivo);
        
    } catch (error) {
        console.error('❌ Error creando Excel:', error);
        throw error;
    }
}

function crearEstructuraExactaExcel(datos) {
    console.log('📋 Creando estructura exacta de Excel...');
    
    const { ventas, compras, cuentasPorPagar, categorias, fechaInicio, fechaFin } = datos;
    
    // Formatear título con fechas reales
    const fechaInicioObj = new Date(fechaInicio);
    const fechaFinObj = new Date(fechaFin);
    const mesInicio = obtenerNombreMesCorto(fechaInicioObj.getMonth());
    const mesFin = obtenerNombreMesCorto(fechaFinObj.getMonth());
    const añoInicio = fechaInicioObj.getFullYear();
    const añoFin = fechaFinObj.getFullYear();
    
    // Determinar qué días mostrar (máximo 5 días como en la plantilla)
    const diasParaMostrar = ventas.slice(0, 5); // Tomar máximo 5 días
    
    // Array para almacenar todas las filas del Excel
    const filas = [];
    
    // ===== FILA 1: TÍTULO =====
    let titulo;
    if (fechaInicio === fechaFin) {
        titulo = `SEMANA DEL ${fechaInicioObj.getDate()} - ${mesInicio} - ${añoInicio}`;
    } else {
        titulo = `SEMANA DEL ${fechaInicioObj.getDate()} - ${mesInicio} - ${añoInicio} AL ${fechaFinObj.getDate()} - ${mesFin} - ${añoFin}`;
    }
    filas.push([titulo]);
    
    // ===== FILA 2: VACÍA =====
    filas.push([]);
    
    // ===== FILA 3: ENCABEZADOS DE VENTAS Y CATEGORÍAS =====
    const categoria1Nombre = categorias[0] || 'CATEGORIA 1';
    const categoria2Nombre = categorias[1] || 'CATEGORIA 2';
    filas.push(['', '', 'VENTAS', '', '', categoria1Nombre, '', '', categoria2Nombre, '', '']);
    
    // ===== FILA 4: ENCABEZADOS DETALLADOS =====
    filas.push(['FECHA', 'DIA', 'EFECTIVO', 'TRANSFERENCIA', 'TOTAL', 'EFECTIVO', 'TRANSFERENCIA', 'TOTAL', 'EFECTIVO', 'TRANSFERENCIA', 'TOTAL']);
    
    // ===== FILAS 5-9: DATOS DE VENTAS POR DÍA =====
    // Si no hay ventas, crear filas vacías para mantener el formato
    const numeroFilasVentas = Math.max(diasParaMostrar.length, 5);
    
    for (let i = 0; i < numeroFilasVentas; i++) {
        const filaNum = 5 + i;
        
        if (i < diasParaMostrar.length) {
            const venta = diasParaMostrar[i];
            const fecha = new Date(venta.fecha);
            const fechaFormateada = `${fecha.getDate().toString().padStart(2, '0')}/${(fecha.getMonth() + 1).toString().padStart(2, '0')}/${fecha.getFullYear()}`;
            
            // Crear fórmulas para TOTAL
            const totalFormula = `SUM(C${filaNum}:D${filaNum})`;
            const cat1TotalFormula = `SUM(F${filaNum}:G${filaNum})`;
            const cat2TotalFormula = `SUM(I${filaNum}:J${filaNum})`;
            
            filas.push([
                fechaFormateada,
                venta.dia,
                venta.efectivo || 0,
                venta.transferencia || 0,
                { f: totalFormula, v: venta.total || 0 },
                venta.cat1_efectivo || 0,
                venta.cat1_transferencia || 0,
                { f: cat1TotalFormula, v: venta.cat1_total || 0 },
                venta.cat2_efectivo || 0,
                venta.cat2_transferencia || 0,
                { f: cat2TotalFormula, v: venta.cat2_total || 0 }
            ]);
        } else {
            // Fila vacía para mantener el formato
            filas.push([
                '', '', 0, 0, { f: `SUM(C${filaNum}:D${filaNum})`, v: 0 },
                0, 0, { f: `SUM(F${filaNum}:G${filaNum})`, v: 0 },
                0, 0, { f: `SUM(I${filaNum}:J${filaNum})`, v: 0 }
            ]);
        }
    }
    
    // ===== FILA DE TOTALES: Fila 10 =====
    const filaTotales = 5 + numeroFilasVentas;
    
    // Calcular fórmulas de SUM para toda la semana
    const totalEfectivoFormula = `SUM(C5:C${filaTotales - 1})`;
    const totalTransferenciaFormula = `SUM(D5:D${filaTotales - 1})`;
    const totalGeneralFormula = `SUM(E5:E${filaTotales - 1})`;
    const totalCat1EfectivoFormula = `SUM(F5:F${filaTotales - 1})`;
    const totalCat1TransferenciaFormula = `SUM(G5:G${filaTotales - 1})`;
    const totalCat1Formula = `SUM(H5:H${filaTotales - 1})`;
    const totalCat2EfectivoFormula = `SUM(I5:I${filaTotales - 1})`;
    const totalCat2TransferenciaFormula = `SUM(J5:J${filaTotales - 1})`;
    const totalCat2Formula = `SUM(K5:K${filaTotales - 1})`;
    
    // Calcular valores reales
    const totalEfectivo = diasParaMostrar.reduce((sum, v) => sum + (v.efectivo || 0), 0);
    const totalTransferencia = diasParaMostrar.reduce((sum, v) => sum + (v.transferencia || 0), 0);
    const totalGeneral = diasParaMostrar.reduce((sum, v) => sum + (v.total || 0), 0);
    const totalCat1Efectivo = diasParaMostrar.reduce((sum, v) => sum + (v.cat1_efectivo || 0), 0);
    const totalCat1Transferencia = diasParaMostrar.reduce((sum, v) => sum + (v.cat1_transferencia || 0), 0);
    const totalCat1 = diasParaMostrar.reduce((sum, v) => sum + (v.cat1_total || 0), 0);
    const totalCat2Efectivo = diasParaMostrar.reduce((sum, v) => sum + (v.cat2_efectivo || 0), 0);
    const totalCat2Transferencia = diasParaMostrar.reduce((sum, v) => sum + (v.cat2_transferencia || 0), 0);
    const totalCat2 = diasParaMostrar.reduce((sum, v) => sum + (v.cat2_total || 0), 0);
    
    filas.push([
        '',
        'TOTALES',
        { f: totalEfectivoFormula, v: totalEfectivo },
        { f: totalTransferenciaFormula, v: totalTransferencia },
        { f: totalGeneralFormula, v: totalGeneral },
        { f: totalCat1EfectivoFormula, v: totalCat1Efectivo },
        { f: totalCat1TransferenciaFormula, v: totalCat1Transferencia },
        { f: totalCat1Formula, v: totalCat1 },
        { f: totalCat2EfectivoFormula, v: totalCat2Efectivo },
        { f: totalCat2TransferenciaFormula, v: totalCat2Transferencia },
        { f: totalCat2Formula, v: totalCat2 }
    ]);
    
    // ===== FILAS VACÍAS =====
    filas.push([]);
    filas.push([]);
    
    // ===== FILA: ENCABEZADOS COMPRAS Y PROVEEDORES =====
    filas.push(['DINERO COMPRAS', '', '', '', '', 'POVEEDORES', 'TOTAL', '', '', '', '']);
    
    // ===== FILA: ENCABEZADOS DETALLADOS COMPRAS =====
    filas.push(['PRODUCTO', 'TOTAL', 'CANTIDA', '', '', 'PROVEEDOR 1', 'Cuentas por Pagar', '', 'PROVEEDOR 2', 'Cuentas por Pagar', '']);
    
    // ===== FILAS: DATOS DE COMPRAS Y PROVEEDORES =====
    // Limitar a 8 productos como en la plantilla
    const comprasParaMostrar = compras.slice(0, 8);
    const filaInicioCompras = filas.length + 1;
    
    // Agrupar cuentas por pagar por proveedor
    const cuentasPorProveedor = {};
    cuentasPorPagar.forEach(cuenta => {
        const proveedor = cuenta.proveedor;
        if (!cuentasPorProveedor[proveedor]) {
            cuentasPorProveedor[proveedor] = 0;
        }
        cuentasPorProveedor[proveedor] += cuenta.total || 0;
    });
    
    // Obtener los dos primeros proveedores
    const proveedores = Object.keys(cuentasPorProveedor).slice(0, 2);
    const proveedor1 = proveedores[0] || 'PROVEEDOR 1';
    const proveedor2 = proveedores[1] || 'PROVEEDOR 2';
    const totalProveedor1 = cuentasPorProveedor[proveedor1] || 0;
    const totalProveedor2 = cuentasPorProveedor[proveedor2] || 0;
    
    // Agregar compras
    for (let i = 0; i < 8; i++) {
        const filaNum = filaInicioCompras + i;
        
        if (i < comprasParaMostrar.length) {
            const compra = comprasParaMostrar[i];
            
            // Para la primera fila, mostrar los proveedores
            if (i === 0) {
                filas.push([
                    compra.producto,
                    compra.total || 0,
                    compra.cantidad || 0,
                    '', '',
                    proveedor1,
                    totalProveedor1,
                    '', '',
                    proveedor2,
                    totalProveedor2,
                    ''
                ]);
            } else {
                filas.push([
                    compra.producto,
                    compra.total || 0,
                    compra.cantidad || 0,
                    '', '', '', '', '', '', '', ''
                ]);
            }
        } else {
            // Fila vacía para mantener el formato
            if (i === 0) {
                filas.push([
                    `PRODUCTO ${i + 1}`,
                    0,
                    0,
                    '', '',
                    proveedor1,
                    totalProveedor1,
                    '', '',
                    proveedor2,
                    totalProveedor2,
                    ''
                ]);
            } else {
                filas.push([
                    `PRODUCTO ${i + 1}`,
                    0,
                    0,
                    '', '', '', '', '', '', '', ''
                ]);
            }
        }
    }
    
    // ===== FILA: TOTALES COMPRAS =====
    const filaTotalesCompras = filaInicioCompras + 8;
    const totalCompras = comprasParaMostrar.reduce((sum, c) => sum + (c.total || 0), 0);
    const totalCantidad = comprasParaMostrar.reduce((sum, c) => sum + (c.cantidad || 0), 0);
    
    const totalComprasFormula = `SUM(B${filaInicioCompras}:B${filaTotalesCompras - 1})`;
    const totalCantidadFormula = `SUM(C${filaInicioCompras}:C${filaTotalesCompras - 1})`;
    const totalProveedoresFormula = `SUM(G${filaInicioCompras}:G${filaTotalesCompras - 1}, J${filaInicioCompras}:J${filaTotalesCompras - 1})`;
    
    filas.push([
        'TOTAL COMPRAS',
        { f: totalComprasFormula, v: totalCompras },
        { f: totalCantidadFormula, v: totalCantidad },
        '', '',
        'TOTAL PROVEEDORES',
        { f: totalProveedoresFormula, v: totalProveedor1 + totalProveedor2 },
        '', '', '', ''
    ]);
    
    console.log('📋 Estructura de Excel creada con', filas.length, 'filas');
    return filas;
}

function obtenerNombreMesCorto(mesIndex) {
    const meses = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
    return meses[mesIndex] || 'DESC';
}

// =============================================================================
// FUNCIONES DEL DASHBOARD
// =============================================================================

async function loadDashboardData() {
    try {
        console.log('📥 Cargando datos del dashboard...');
        
        showLoadingState();
        
        // Cargar clientes
        await cargarClientesReales();
        
        if (dashboardState.clientes.length > 0) {
            if (dashboardState.clienteFiltro === 'all') {
                dashboardState.clienteSeleccionado = null;
            } else {
                const clienteId = parseInt(dashboardState.clienteFiltro);
                dashboardState.clienteSeleccionado = dashboardState.clientes.find(c => c.id === clienteId) || null;
            }
        }
        
        renderClientesAsignados();
        
        // Cargar métricas
        await cargarMetricasReales();
        
        // Cargar actividad
        await cargarActividadRecienteReal();
        
        // Actualizar alertas
        await actualizarAlertasReales();
        
        // Renderizar métricas clave
        renderMetricasClaveReales();
        
        // Inicializar gráfica
        inicializarGraficaVentasPorClienteReal();
        
        hideLoadingState();
        console.log('✅ Datos del dashboard cargados');
        
    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showNotification('Error al cargar datos del dashboard', 'error');
        hideLoadingState();
    }
}

async function cargarClientesReales() {
    try {
        console.log('👥 Cargando clientes reales...');
        
        const response = await fetch('/api/clientes');
        if (response.ok) {
            const data = await response.json();
            dashboardState.clientes = data.clientes || data || [];
        }
        
        actualizarSelectorClientes();
        
    } catch (error) {
        console.error('Error cargando clientes:', error);
        dashboardState.clientes = [];
    }
}

async function cargarMetricasReales() {
    try {
        console.log('📊 Cargando métricas reales...');
        
        const fechaInicio = dashboardState.fechaFiltros.inicio;
        const fechaFin = dashboardState.fechaFiltros.fin;
        
        let metricas = {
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
        
        // Obtener métricas desde API
        try {
            const response = await fetch(`/api/dashboard/metricas?fecha_inicio=${fechaInicio}&fecha_fin=${fechaFin}`);
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    metricas = data.metricas;
                }
            }
        } catch (error) {
            console.warn('⚠️ No se pudieron obtener métricas desde API');
        }
        
        dashboardState.metricas = metricas;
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

async function cargarActividadRecienteReal() {
    try {
        console.log('🔄 Cargando actividad reciente real...');
        
        let actividades = [];
        
        try {
            const response = await fetch('/api/dashboard/actividad-reciente');
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    actividades = data.actividades || [];
                }
            }
        } catch (error) {
            console.warn('⚠️ No se pudo obtener actividad reciente');
        }
        
        // Ordenar por fecha
        actividades.sort((a, b) => {
            const dateA = a.created_at ? new Date(a.created_at) : new Date(0);
            const dateB = b.created_at ? new Date(b.created_at) : new Date(0);
            return dateB - dateA;
        });
        
        dashboardState.actividadReciente = actividades.slice(0, 10);
        renderActividadReciente();
        
    } catch (error) {
        console.error('❌ Error cargando actividad:', error);
        dashboardState.actividadReciente = [];
        renderActividadReciente();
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
        
        // Alertas de pedidos pendientes
        if (dashboardState.metricas.pedidosActivos > 0) {
            alertas.push({
                tipo: 'warning',
                mensaje: `${dashboardState.metricas.pedidosActivos} pedidos pendientes`,
                icono: 'fas fa-clock'
            });
        }
        
        // Alertas de sistema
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

function renderMetricasClaveReales() {
    console.log('🔑 Renderizando métricas clave reales...');
    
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

function inicializarGraficaVentasPorClienteReal() {
    console.log('📊 Inicializando gráfica de ventas real...');
    
    const chartContainer = document.getElementById('negocios-chart');
    if (!chartContainer) {
        console.warn('⚠️ No se encontró el contenedor de la gráfica');
        return;
    }
    
    // Esta función se puede implementar para mostrar gráficas reales
    // Por ahora, mostrar un mensaje
    chartContainer.innerHTML = `
        <div class="chart-placeholder">
            <i class="fas fa-chart-line"></i>
            <p>Gráfica de Ventas</p>
            <small>Datos en tiempo real</small>
        </div>
    `;
}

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
        div.className = `cliente-item ${cliente.estado ? cliente.estado.toLowerCase() : 'activo'}`;
        if (dashboardState.clienteSeleccionado && cliente.id === dashboardState.clienteSeleccionado.id) {
            div.classList.add('selected');
        }
        div.innerHTML = `
            <div class="cliente-nombre">${cliente.business_name || cliente.nombre}</div>
            <div class="cliente-estado">${cliente.estado || 'Activo'}</div>
            <div class="cliente-tipo">${cliente.tipo || 'Cliente'}</div>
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
        'rendimiento-mensual': `${m.rendimiento.toFixed(1)}%`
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
        
        const icono = actividad.tipo === 'venta' ? 'fas fa-shopping-cart' :
                     actividad.tipo === 'sistema' ? 'fas fa-cog' : 'fas fa-info-circle';
        
        const color = actividad.tipo === 'venta' ? 'success' :
                     actividad.tipo === 'sistema' ? 'primary' : 'info';
        
        const tiempo = actividad.fecha ? formatTimeAgo(actividad.fecha) : 'Reciente';
        
        item.innerHTML = `
            <div class="activity-icon ${color}">
                <i class="${icono}"></i>
            </div>
            <div class="activity-content">
                <div class="activity-title">${actividad.descripcion || 'Actividad del sistema'}</div>
                <div class="activity-details">
                    ${actividad.cliente ? `Cliente: ${actividad.cliente}` : ''}
                    ${actividad.monto ? ` - Monto: $${actividad.monto}` : ''}
                </div>
                <div class="activity-time">${tiempo}</div>
            </div>
        `;
        contenedor.appendChild(item);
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
// INICIALIZACIÓN Y EVENTOS GLOBALES
// =============================================================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 DOM cargado, inicializando dashboard...');
    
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

function logout() {
    if (confirm('¿Está seguro de que desea cerrar sesión?')) {
        window.location.href = '/logout';
    }
}

// =============================================================================
// FUNCIONES GLOBALES PARA ACCESO DESDE HTML
// =============================================================================

window.actualizarDashboardCompleto = actualizarDashboardCompleto;
window.seleccionarCliente = seleccionarCliente;
window.logout = logout;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;
window.generarReporteExcelExacto = generarReporteExcelExacto;

console.log('✅ Dashboard completo con generador de Excel EXACTO cargado');
