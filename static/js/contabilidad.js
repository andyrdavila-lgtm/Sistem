// static/js/contabilidad.js - MÓDULO DE CONTABILIDAD ACTUALIZADO

// =============================================================================
// FUNCIONES GLOBALES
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
        
        // Definir métodos de pago que van a Banco Principal
        const metodosBanco = [
            "DEUNA",
            "BANCO PICHINCHA",
            "TARJETA DE DÉBITO",
            "TARJETA DE CRÉDITO",
            "PRODUBANCO",
            "BANCO GUAYAQUIL",
            "OTROS BANCOS"
        ];

        // Obtener órdenes de compra para calcular cuentas por pagar y egresos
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

                // Calcular egresos del mes (estado 'pagado' en el mes actual)
                const mesActual = new Date().getMonth();
                const añoActual = new Date().getFullYear();
                
                const ordenesPagadasMes = ordenes.filter(orden => {
                    if (orden.estado !== 'pagado') return false;
                    
                    if (orden.fecha) {
                        const fechaOrden = new Date(`${String(orden.fecha).slice(0, 10)}T00:00:00`);
                        return fechaOrden.getMonth() === mesActual && 
                               fechaOrden.getFullYear() === añoActual;
                    }
                    return false;
                });
                
                egresosMes = ordenesPagadasMes.reduce((total, orden) => 
                    total + parseFloat(orden.total || 0), 0
                );

                console.log(`📊 Cuentas por pagar: $${cuentasPorPagar}, Egresos mes: $${egresosMes}`);
            }
        } catch (comprasError) {
            console.log('⚠️ No se pudieron cargar datos de compras:', comprasError.message);
        }

        // Obtener movimientos de caja y bancos (si existen)
        try {
            const response = await fetch('/api/contabilidad/movimientos?cuenta=110101');
            if (response.ok) {
                const data = await response.json();
                const movimientos = data.movimientos || [];
                
                // Calcular saldos
                movimientos.forEach(mov => {
                    const monto = parseFloat(mov.monto) || 0;
                    if (mov.cuenta_debito === '110101') {
                        caja += monto;
                    }
                    if (mov.cuenta_credito === '110101') {
                        caja -= monto;
                    }
                    if (mov.cuenta_debito === '110102') {
                        banco += monto;
                    }
                    if (mov.cuenta_credito === '110102') {
                        banco -= monto;
                    }
                    if (mov.cuenta_debito === '1102') {
                        cuentasPorCobrar += monto;
                    }
                });
            }
        } catch (error) {
            console.log('⚠️ No se pudieron cargar movimientos contables');
        }

        // Obtener órdenes vendidas para calcular caja y banco según método de pago
        try {
            console.log('💰 Calculando caja y banco desde órdenes vendidas...');
            const ordenesVendidas = await window.obtenerOrdenesVendidas();
            
            // Calcular caja (EFECTIVO) y banco (otros métodos)
            ordenesVendidas.forEach(orden => {
                const monto = parseFloat(orden.total) || 0;
                const metodoPago = orden.payment_method?.toUpperCase() || '';
                
                if (metodoPago === 'EFECTIVO') {
                    caja += monto;
                    console.log(`💵 Orden #${orden.id}: $${monto} -> Caja General (Efectivo)`);
                } else if (metodosBanco.includes(metodoPago)) {
                    banco += monto;
                    console.log(`🏦 Orden #${orden.id}: $${monto} -> Banco Principal (${metodoPago})`);
                } else if (metodoPago) {
                    // Si hay un método de pago pero no está en la lista, lo asignamos a banco por defecto
                    banco += monto;
                    console.log(`🏦 Orden #${orden.id}: $${monto} -> Banco Principal (${metodoPago} - no categorizado)`);
                }
            });
            
            console.log(`💰 Total Caja: $${caja}, Total Banco: $${banco} desde órdenes`);
        } catch (error) {
            console.log('⚠️ No se pudieron calcular caja/banco desde órdenes:', error.message);
        }

        // Verificar si tenemos datos en caja y banco, si no, intentar obtener de otros movimientos
        if (caja === 0 && banco === 0) {
            console.log('🔍 Buscando datos de caja/banco en movimientos generales...');
            try {
                const responseGeneral = await fetch('/api/contabilidad/movimientos?limit=100');
                if (responseGeneral.ok) {
                    const dataGeneral = await responseGeneral.json();
                    const movimientosGeneral = dataGeneral.movimientos || [];
                    
                    movimientosGeneral.forEach(mov => {
                        const monto = parseFloat(mov.monto) || 0;
                        const descripcion = mov.descripcion?.toUpperCase() || '';
                        
                        // Buscar indicios de método de pago en descripción
                        if (descripcion.includes('EFECTIVO') || descripcion.includes('CASH')) {
                            caja += monto;
                        } else if (descripcion.includes('TARJETA') || descripcion.includes('BANCO') || 
                                 descripcion.includes('TRANSFERENCIA') || descripcion.includes('DEBITO') || 
                                 descripcion.includes('CREDITO')) {
                            banco += monto;
                        }
                    });
                }
            } catch (error) {
                console.log('⚠️ No se pudieron obtener movimientos generales');
            }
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
        
        let response = await fetch('/api/orders?status=sold');
        
        if (!response.ok) {
            response = await fetch('/api/orders');
        }
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }

        const data = await response.json();
        const ordenes = data.orders || data || [];
        
        // Filtrar solo órdenes vendidas con total > 0
        const ordenesVendidas = ordenes.filter(orden => 
            (orden.status === 'sold' || orden.status === 'completed') && 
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
        
        // Opción 1: Desde órdenes vendidas
        const ordenes = await window.obtenerOrdenesVendidas();
        const totalVentas = ordenes.reduce((sum, orden) => sum + parseFloat(orden.total || 0), 0);
        
        // Opción 2: Desde movimientos contables de ventas
        let totalDesdeContabilidad = 0;
        try {
            const response = await fetch('/api/contabilidad/movimientos?tipo=ingreso_venta');
            if (response.ok) {
                const data = await response.json();
                const movimientosVentas = data.movimientos || [];
                totalDesdeContabilidad = movimientosVentas.reduce((sum, mov) => sum + parseFloat(mov.monto || 0), 0);
            }
        } catch (e) {
            console.log('No se pudieron obtener ventas desde contabilidad');
        }

        // Usar el mayor de los dos valores
        const total = Math.max(totalVentas, totalDesdeContabilidad);
        console.log(`💰 Total ventas: $${total} (Desde órdenes: $${totalVentas}, Desde contabilidad: $${totalDesdeContabilidad})`);
        
        return {
            total: total,
            desdeOrdenes: totalVentas,
            desdeContabilidad: totalDesdeContabilidad
        };
        
    } catch (error) {
        console.error('Error calculando total ventas:', error);
        return { total: 0, desdeOrdenes: 0, desdeContabilidad: 0 };
    }
};

/**
 * Obtener total real de servicios
 */
window.obtenerTotalServiciosReal = async function() {
    try {
        console.log('🔧 Calculando total real de servicios...');
        
        let totalServicios = 0;
        
        // Intentar obtener desde contabilidad
        try {
            const response = await fetch('/api/contabilidad/movimientos?cuenta_credito=410102');
            if (response.ok) {
                const data = await response.json();
                const movimientosServicios = data.movimientos || [];
                totalServicios = movimientosServicios.reduce((sum, mov) => sum + parseFloat(mov.monto || 0), 0);
            }
        } catch (e) {
            console.log('No se pudieron obtener servicios desde contabilidad');
        }

        // Si no hay datos en contabilidad, buscar en órdenes con categoría de servicios
        if (totalServicios === 0) {
            const ordenes = await window.obtenerOrdenesVendidas();
            const ordenesServicios = ordenes.filter(orden => 
                orden.categoria === 'servicio' || 
                orden.items?.some(item => item.categoria === 'servicio')
            );
            totalServicios = ordenesServicios.reduce((sum, orden) => sum + parseFloat(orden.total || 0), 0);
        }

        console.log(`💰 Total servicios: $${totalServicios}`);
        return { total: totalServicios };
        
    } catch (error) {
        console.error('Error calculando total servicios:', error);
        return { total: 0 };
    }
};

/**
 * Obtener datos para la gráfica
 */
window.obtenerDatosParaGrafica = async function() {
    try {
        console.log('📊 Obteniendo datos para gráfica...');
        
        const [valorInventario, datosVentas, datosServicios, datosCaja] = await Promise.all([
            window.obtenerValorInventarioReal(),
            window.obtenerTotalVentasReal(),
            window.obtenerTotalServiciosReal(),
            window.obtenerDatosCajaBancos()
        ]);

        return {
            ventas: datosVentas.total || 0,
            servicios: datosServicios.total || 0,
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
            servicios: 0, 
            inventario: 0, 
            caja: 0, 
            banco: 0,
            cuentasPorPagar: 0,
            egresosMes: 0
        };
    }
};

/**
 * Obtener stock total de productos
 */
window.obtenerStockTotal = async function() {
    try {
        console.log('📦 Calculando stock total...');
        const response = await fetch('/api/products');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }

        const data = await response.json();
        const productos = data.products || data || [];
        
        let totalStock = 0;
        productos.forEach(producto => {
            const stock = parseInt(producto.stock) || 0;
            totalStock += stock;
        });

        console.log(`📊 Total stock: ${totalStock} productos`);
        return totalStock;
        
    } catch (error) {
        console.error('Error calculando stock total:', error);
        return 0;
    }
};

// =============================================================================
// CÓDIGO PRINCIPAL - DOMContentLoaded
// =============================================================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('🔧 Inicializando módulo de contabilidad...');
    
    // Elementos del DOM
    const elementos = {
        totalIngresos: document.getElementById('total-ingresos'),
        totalEgresos: document.getElementById('total-egresos'),
        balanceActual: document.getElementById('balance-actual'),
        flujoCaja: document.getElementById('flujo-caja'),
        accountingEntries: document.getElementById('accounting-entries'),
        filterStartDate: document.getElementById('filter-start-date'),
        filterEndDate: document.getElementById('filter-end-date'),
        filterPeriod: document.getElementById('filter-period'),
        filterType: document.getElementById('filter-type'),
        applyFilters: document.getElementById('apply-filters'),
        clearFilters: document.getElementById('clear-filters')
    };

    // Estado de la aplicación
    let estado = {
        movimientos: [],
        filtros: {
            fechaInicio: '',
            fechaFin: '',
            periodo: 'monthly',
            tipo: ''
        },
        usandoDatosOrdenes: false,
        datosBalance: {
            activos: {},
            pasivos: {},
            patrimonio: {},
            ingresos: {},
            gastos: {}
        }
    };

    // Inicializar la aplicación
    inicializarApp();

    // Event Listeners
    if (elementos.applyFilters) {
        elementos.applyFilters.addEventListener('click', aplicarFiltros);
    }
    if (elementos.clearFilters) {
        elementos.clearFilters.addEventListener('click', limpiarFiltros);
    }
    
    // Configurar fechas por defecto
    configurarFechasPorDefecto();

    // =============================================================================
    // FUNCIONES PRINCIPALES
    // =============================================================================

    async function inicializarApp() {
        try {
            console.log('📊 Cargando datos de contabilidad...');
            
            // Cargar datos en paralelo para mejor rendimiento
            await Promise.all([
                cargarEstadisticas(),
                cargarMovimientosContables(),
                cargarBalanceGeneralReal(),
                cargarResumenCuentasReal(),
                cargarValorInventario(),
                cargarDatosCajaBancos(),
                cargarResumenCuentasPorPagar(),
                cargarEgresosDelMes()
            ]);
            
            // Verificar si necesitamos usar datos de órdenes como respaldo
            await verificarYUsarDatosOrdenesComoRespaldo();
            
            // Iniciar sincronización automática en segundo plano
            iniciarSincronizacionAutomatica();
            
            console.log('✅ Módulo de contabilidad inicializado correctamente');
        } catch (error) {
            console.error('❌ Error inicializando contabilidad:', error);
            // Intentar cargar datos de órdenes como último recurso
            await cargarDatosDesdeOrdenes();
        }
    }

    // =============================================================================
    // SISTEMA DE BALANCE GENERAL REAL
    // =============================================================================

    /**
     * Cargar balance general con datos reales
     */
    async function cargarBalanceGeneralReal() {
        try {
            console.log('⚖️ Cargando balance general real...');
            
            // Cargar datos de diferentes fuentes
            const [valorInventario, datosCaja, datosVentas, datosServicios] = await Promise.all([
                window.obtenerValorInventarioReal(),
                window.obtenerDatosCajaBancos(),
                window.obtenerTotalVentasReal(),
                window.obtenerTotalServiciosReal()
            ]);

            // Construir objeto de balance general
            const balanceGeneral = {
                activos: {
                    caja_general: datosCaja.caja || 0,
                    banco_principal: datosCaja.banco || 0,
                    cuentas_por_cobrar: datosCaja.cuentasPorCobrar || 0,
                    inventarios: valorInventario || 0,
                    total_activos: (datosCaja.caja || 0) + (datosCaja.banco || 0) + 
                                 (datosCaja.cuentasPorCobrar || 0) + (valorInventario || 0)
                },
                pasivos: {
                    cuentas_por_pagar: datosCaja.cuentasPorPagar || 0,
                    prestamos: 0,
                    total_pasivos: datosCaja.cuentasPorPagar || 0
                },
                patrimonio: {
                    capital: 0,
                    utilidades: (datosVentas.total + datosServicios.total) - (datosCaja.cuentasPorPagar || 0),
                    total_patrimonio: (datosVentas.total + datosServicios.total) - (datosCaja.cuentasPorPagar || 0)
                },
                ingresos: {
                    ventas: datosVentas.total,
                    servicios: datosServicios.total,
                    total_ingresos: datosVentas.total + datosServicios.total
                },
                gastos: {
                    operativos: 0,
                    administrativos: 0,
                    compras: datosCaja.egresosMes || 0,
                    total_gastos: datosCaja.egresosMes || 0
                }
            };

            estado.datosBalance = balanceGeneral;
            actualizarUIBalanceReal(balanceGeneral);
            
        } catch (error) {
            console.error('Error cargando balance general real:', error);
            // En caso de error, calcular desde movimientos
            await calcularBalanceDesdeMovimientos();
        }
    }

    /**
     * Cargar valor del inventario para mostrar en UI
     */
    async function cargarValorInventario() {
        try {
            const valorInventario = await window.obtenerValorInventarioReal();
            actualizarUIValorInventario(valorInventario);
        } catch (error) {
            console.error('Error cargando valor inventario:', error);
        }
    }

    /**
     * Cargar datos de caja y bancos para mostrar en UI
     */
    async function cargarDatosCajaBancos() {
        try {
            const datosCaja = await window.obtenerDatosCajaBancos();
            actualizarUICajaBancos(datosCaja);
            
            // También actualizar las tarjetas específicas de Caja y Bancos
            actualizarTarjetasCajaBancos(datosCaja);
        } catch (error) {
            console.error('Error cargando datos caja/bancos:', error);
        }
    }

    /**
     * Actualizar tarjetas específicas de Caja y Bancos en el dashboard
     */
    function actualizarTarjetasCajaBancos(datosCaja) {
        // Actualizar tarjeta "Caja General"
        const cajaElement = document.getElementById('caja-general-disponible');
        if (cajaElement) {
            cajaElement.textContent = formatearMoneda(datosCaja.caja || 0);
        }
        
        // Actualizar tarjeta "Banco Principal"
        const bancoElement = document.getElementById('banco-principal-disponible');
        if (bancoElement) {
            bancoElement.textContent = formatearMoneda(datosCaja.banco || 0);
        }
        
        // Actualizar tarjeta "Total Ingresos"
        const totalIngresosElement = document.getElementById('total-ingresos-disponible');
        if (totalIngresosElement) {
            const totalIngresos = (datosCaja.caja || 0) + (datosCaja.banco || 0);
            totalIngresosElement.textContent = formatearMoneda(totalIngresos);
        }
        
        // Actualizar tarjeta "Cuentas por Cobrar"
        const cuentasCobrarElement = document.getElementById('cuentas-por-cobrar-disponible');
        if (cuentasCobrarElement) {
            cuentasCobrarElement.textContent = formatearMoneda(datosCaja.cuentasPorCobrar || 0);
        }
    }

    /**
     * Cargar egresos del mes desde compras - VERSIÓN MEJORADA
     */
    async function cargarEgresosDelMes() {
        try {
            console.log('💰 Cargando egresos del mes...');
            
            const datosCaja = await window.obtenerDatosCajaBancos();
            const egresos = datosCaja.egresosMes || 0;
            
            console.log(`📊 Egresos del mes obtenidos: $${egresos}`);
            
            // Actualizar UI
            actualizarUIEgresosMes(egresos);
            
            return egresos;
            
        } catch (error) {
            console.error('❌ Error cargando egresos del mes:', error);
            actualizarUIEgresosMes(0);
            return 0;
        }
    }

    /**
     * Calcular balance desde movimientos si las APIs fallan
     */
    async function calcularBalanceDesdeMovimientos() {
        try {
            console.log('🔄 Calculando balance desde movimientos...');
            
            const movimientos = estado.movimientos;
            let totalIngresos = 0;
            let totalEgresos = 0;
            let caja = 0;
            let banco = 0;

            movimientos.forEach(mov => {
                const monto = parseFloat(mov.monto) || 0;
                
                if (mov.tipo === 'ingreso' || mov.tipo === 'ingreso_venta') {
                    totalIngresos += monto;
                } else if (mov.tipo === 'egreso' || mov.tipo === 'gasto') {
                    totalEgresos += monto;
                }

                // Calcular caja y bancos
                if (mov.cuenta_debito === '110101') caja += monto;
                if (mov.cuenta_credito === '110101') caja -= monto;
                if (mov.cuenta_debito === '110102') banco += monto;
                if (mov.cuenta_credito === '110102') banco -= monto;
            });

            const balanceCalculado = {
                activos: {
                    caja_general: caja,
                    banco_principal: banco,
                    cuentas_por_cobrar: 0,
                    inventarios: 0,
                    total_activos: caja + banco
                },
                ingresos: {
                    ventas: totalIngresos,
                    servicios: 0,
                    total_ingresos: totalIngresos
                },
                gastos: {
                    total_gastos: totalEgresos
                }
            };

            actualizarUIBalanceReal(balanceCalculado);
            
        } catch (error) {
            console.error('Error calculando balance desde movimientos:', error);
        }
    }

    // =============================================================================
    // SISTEMA DE CUENTAS POR PAGAR Y EGRESOS
    // =============================================================================

    /**
     * Cargar y mostrar resumen de cuentas por pagar desde compras
     */
    async function cargarResumenCuentasPorPagar() {
        try {
            console.log('📊 Cargando resumen de cuentas por pagar...');
            
            const datosCaja = await window.obtenerDatosCajaBancos();
            const cuentasPorPagar = datosCaja.cuentasPorPagar || 0;
            
            // Obtener detalles de las órdenes por pagar
            let ordenesPorPagar = [];
            try {
                const response = await fetch('/api/compras/ordenes');
                if (response.ok) {
                    const data = await response.json();
                    ordenesPorPagar = data.ordenes?.filter(orden => 
                        orden.estado !== 'pagado' && 
                        orden.estado !== 'cancelado'
                    ) || [];
                }
            } catch (error) {
                console.log('⚠️ No se pudieron cargar detalles de órdenes por pagar');
            }

            // Actualizar UI
            actualizarUIResumenCuentasPorPagar(ordenesPorPagar, cuentasPorPagar);
            
            console.log(`💰 Cuentas por pagar: ${ordenesPorPagar.length} órdenes, Total: $${cuentasPorPagar.toFixed(2)}`);
            
            return {
                cuentas: ordenesPorPagar,
                total: cuentasPorPagar,
                cantidad: ordenesPorPagar.length
            };
            
        } catch (error) {
            console.error('Error cargando cuentas por pagar:', error);
            return { cuentas: [], total: 0, cantidad: 0 };
        }
    }

    /**
     * Actualizar UI con resumen de cuentas por pagar
     */
    function actualizarUIResumenCuentasPorPagar(cuentas, total) {
        // Actualizar tarjeta en dashboard
        const elementoTotal = document.getElementById('total-cuentas-por-pagar');
        const elementoCantidad = document.getElementById('cantidad-cuentas-pendientes');
        
        if (elementoTotal) {
            elementoTotal.textContent = formatearMoneda(total);
        }
        if (elementoCantidad) {
            elementoCantidad.textContent = cuentas.length;
        }
        
        // Actualizar sidebar
        const sidebarTotal = document.getElementById('sidebar-cuentas-por-pagar');
        if (sidebarTotal) {
            sidebarTotal.textContent = formatearMoneda(total);
        }
        
        // Actualizar tabla detallada si existe
        actualizarUITablaCuentasPorPagar(cuentas);
    }

    /**
     * Actualizar tabla detallada de cuentas por pagar
     */
    function actualizarUITablaCuentasPorPagar(cuentas) {
        const tbody = document.getElementById('cuentas-por-pagar-body');
        if (!tbody) return;
        
        tbody.innerHTML = '';
        
        if (cuentas.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center">
                        <i class="fas fa-check-circle" style="color: #28a745; font-size: 24px; margin-bottom: 10px;"></i>
                        <p>No hay cuentas por pagar pendientes</p>
                    </td>
                </tr>
            `;
            return;
        }
        
        cuentas.forEach(cuenta => {
            const fila = document.createElement('tr');
            const fechaVencimiento = cuenta.fecha_entrega ? 
                new Date(cuenta.fecha_entrega).toLocaleDateString() : 'No definida';
            
            // Determinar si está vencida
            const hoy = new Date();
            const vencimiento = cuenta.fecha_entrega ? new Date(cuenta.fecha_entrega) : null;
            const estaVencida = vencimiento && vencimiento < hoy;
            
            fila.innerHTML = `
                <td><strong>${secHtml(cuenta.numero_orden)}</strong></td>
                <td>${secHtml(cuenta.proveedor)}</td>
                <td>${secHtml(formatearMoneda(cuenta.total))}</td>
                <td>
                    <span class="${secHtml(getOrdenEstadoClass(cuenta.estado))}">
                        ${secHtml(getOrdenEstadoText(cuenta.estado))}
                    </span>
                </td>
                <td>
                    <span class="${estaVencida ? 'out-of-stock' : 'normal-stock'}">
                        ${secHtml(fechaVencimiento)}
                        ${estaVencida ? ' ⚠️' : ''}
                    </span>
                </td>
                <td>${secHtml(cuenta.observaciones) || ''}</td>
                <td>
                    <button class="action-btn success" onclick="pagarOrden(${secArg(cuenta.id)})" title="Marcar como pagada">
                        <i class="fas fa-money-bill-wave"></i> Pagar
                    </button>
                    <button class="action-btn primary" onclick="verDetalleOrden(${secArg(cuenta.id)})" title="Ver detalles">
                        <i class="fas fa-eye"></i> Ver
                    </button>
                </td>
            `;
            tbody.appendChild(fila);
        });
    }

    /**
     * Actualizar UI con egresos del mes - VERSIÓN CORREGIDA
     */
    function actualizarUIEgresosMes(egresos) {
        console.log('💰 Actualizando UI egresos del mes:', egresos);
        
        // Actualizar tarjeta en dashboard
        const elementoEgresos = document.getElementById('total-egresos-compras');
        const sidebarEgresos = document.getElementById('sidebar-egresos-compras');
        
        if (elementoEgresos) {
            elementoEgresos.textContent = formatearMoneda(egresos);
            console.log('✅ Egresos del mes actualizados en dashboard:', egresos);
        } else {
            console.warn('❌ Elemento total-egresos-compras no encontrado en dashboard');
        }
        
        if (sidebarEgresos) {
            sidebarEgresos.textContent = formatearMoneda(egresos);
            console.log('✅ Egresos del mes actualizados en sidebar:', egresos);
        } else {
            console.warn('❌ Elemento sidebar-egresos-compras no encontrado en sidebar');
        }
        
        // También actualizar el total de egresos general si existe
        const totalEgresosElement = document.getElementById('total-egresos');
        if (totalEgresosElement) {
            const egresosActuales = parseFloat(totalEgresosElement.textContent.replace(/[^\d.-]/g, '')) || 0;
            const nuevoTotal = egresosActuales + egresos;
            totalEgresosElement.textContent = formatearMoneda(nuevoTotal);
        }
    }

    // =============================================================================
    // SISTEMA DE RESPALDO CON DATOS DE ÓRDENES
    // =============================================================================

    /**
     * Verificar si la base de datos de contabilidad está vacía y usar órdenes como respaldo
     */
    async function verificarYUsarDatosOrdenesComoRespaldo() {
        try {
            console.log('🔍 Verificando estado de la base de datos de contabilidad...');
            
            // Verificar si hay movimientos en contabilidad
            const response = await fetch('/api/contabilidad/movimientos?limit=1');
            if (response.ok) {
                const data = await response.json();
                
                // Si no hay movimientos o los ingresos son 0, usar datos de órdenes
                if (!data.movimientos || data.movimientos.length === 0) {
                    console.log('📦 Base de datos de contabilidad vacía, usando datos de órdenes...');
                    await cargarDatosDesdeOrdenes();
                    return true;
                }
            }
            
            return false;
        } catch (error) {
            console.error('Error verificando estado de contabilidad:', error);
            return false;
        }
    }

    /**
     * Cargar datos directamente desde las órdenes cuando la contabilidad está vacía
     */
    async function cargarDatosDesdeOrdenes() {
        try {
            console.log('🔄 Cargando datos directamente desde órdenes...');
            
            const ordenes = await window.obtenerOrdenesVendidas();
            
            if (ordenes.length === 0) {
                console.log('📭 No hay órdenes vendidas para mostrar');
                return;
            }

            // Calcular estadísticas desde órdenes
            const estadisticas = calcularEstadisticasDesdeOrdenes(ordenes);
            actualizarUIEstadisticas(estadisticas);
            
            // Crear movimientos simulados desde órdenes
            const movimientosSimulados = crearMovimientosDesdeOrdenes(ordenes);
            actualizarUIMovimientos(movimientosSimulados);
            
            // Actualizar estado
            estado.movimientos = movimientosSimulados;
            estado.usandoDatosOrdenes = true;
            
            console.log(`✅ Cargados ${ordenes.length} órdenes como datos de contabilidad`);
            
        } catch (error) {
            console.error('Error cargando datos desde órdenes:', error);
        }
    }

    /**
     * Calcular estadísticas contables desde las órdenes
     */
    function calcularEstadisticasDesdeOrdenes(ordenes) {
        const total_ingresos = ordenes.reduce((sum, orden) => sum + parseFloat(orden.total || 0), 0);
        const total_egresos = 0;
        const balance_actual = total_ingresos - total_egresos;
        
        return {
            total_ingresos: total_ingresos,
            total_egresos: total_egresos,
            balance_actual: balance_actual,
            flujo_caja: balance_actual,
            tendencia_ingresos: 0,
            tendencia_egresos: 0,
            tendencia_balance: 0
        };
    }

    /**
     * Crear movimientos contables simulados desde las órdenes
     */
    function crearMovimientosDesdeOrdenes(ordenes) {
        return ordenes.map(orden => ({
            id: orden.id,
            fecha: orden.created_at || new Date().toISOString(),
            descripcion: `Venta #${orden.id} - ${orden.customer_name || 'Cliente'}`,
            cuenta_debito: '110101',
            cuenta_credito: '410101',
            monto: parseFloat(orden.total),
            tipo: 'ingreso_venta',
            estado: 'completed',
            referencia: `VENTA-${orden.id}`,
            detalles: {
                orden_id: orden.id,
                cliente_nombre: orden.customer_name,
                metodo_pago: orden.payment_method || 'No especificado',
                fuente: 'ordenes_sistema'
            }
        }));
    }

    function configurarFechasPorDefecto() {
        const hoy = new Date();
        const primerDiaMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        
        if (elementos.filterStartDate) {
            elementos.filterStartDate.value = primerDiaMes.toISOString().split('T')[0];
        }
        if (elementos.filterEndDate) {
            elementos.filterEndDate.value = hoy.toISOString().split('T')[0];
        }
        
        estado.filtros.fechaInicio = elementos.filterStartDate?.value || '';
        estado.filtros.fechaFin = elementos.filterEndDate?.value || '';
    }

    async function aplicarFiltros() {
        try {
            console.log('🔍 Aplicando filtros...');
            
            estado.filtros = {
                fechaInicio: elementos.filterStartDate?.value || '',
                fechaFin: elementos.filterEndDate?.value || '',
                periodo: elementos.filterPeriod?.value || 'monthly',
                tipo: elementos.filterType?.value || ''
            };

            await Promise.all([
                cargarEstadisticas(),
                cargarMovimientosContables()
            ]);
            
        } catch (error) {
            console.error('Error aplicando filtros:', error);
        }
    }

    function limpiarFiltros() {
        if (elementos.filterStartDate) elementos.filterStartDate.value = '';
        if (elementos.filterEndDate) elementos.filterEndDate.value = '';
        if (elementos.filterPeriod) elementos.filterPeriod.value = 'monthly';
        if (elementos.filterType) elementos.filterType.value = '';
        
        estado.filtros = {
            fechaInicio: '',
            fechaFin: '',
            periodo: 'monthly',
            tipo: ''
        };
        
        inicializarApp();
    }

    // =============================================================================
    // FUNCIONES PRINCIPALES PARA CARGAR DATOS
    // =============================================================================

    async function cargarEstadisticas() {
        try {
            console.log('📈 Cargando estadísticas...');
            
            const params = new URLSearchParams({
                fecha_inicio: estado.filtros.fechaInicio,
                fecha_fin: estado.filtros.fechaFin,
                periodo: estado.filtros.periodo
            });

            const response = await fetch(`/api/contabilidad/estadisticas?${params}`);
            
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    actualizarUIEstadisticas(data.estadisticas);
                    estado.usandoDatosOrdenes = false;
                    return;
                }
            }
            
            // Si falla, intentar con datos de órdenes
            const ordenes = await window.obtenerOrdenesVendidas();
            if (ordenes.length > 0) {
                const estadisticasOrdenes = calcularEstadisticasDesdeOrdenes(ordenes);
                actualizarUIEstadisticas(estadisticasOrdenes);
                estado.usandoDatosOrdenes = true;
            }
            
        } catch (error) {
            console.error('Error cargando estadísticas:', error);
        }
    }

    async function cargarMovimientosContables() {
        try {
            console.log('📋 Cargando movimientos contables...');
            
            const params = new URLSearchParams({
                fecha_inicio: estado.filtros.fechaInicio,
                fecha_fin: estado.filtros.fechaFin,
                tipo: estado.filtros.tipo
            });

            const response = await fetch(`/api/contabilidad/movimientos?${params}`);
            
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    estado.movimientos = data.movimientos || [];
                    actualizarUIMovimientos(estado.movimientos);
                    estado.usandoDatosOrdenes = false;
                    return;
                }
            }
            
            // Si falla, intentar con datos de órdenes
            const ordenes = await window.obtenerOrdenesVendidas();
            if (ordenes.length > 0) {
                const movimientosSimulados = crearMovimientosDesdeOrdenes(ordenes);
                actualizarUIMovimientos(movimientosSimulados);
                estado.movimientos = movimientosSimulados;
                estado.usandoDatosOrdenes = true;
            }
            
        } catch (error) {
            console.error('Error cargando movimientos:', error);
        }
    }

    async function cargarResumenCuentasReal() {
        try {
            console.log('💰 Cargando resumen real de cuentas...');
            
            // Usar los datos del balance general para el resumen
            const resumen = {
                ingresos: {
                    ventas: estado.datosBalance.ingresos?.ventas || 0,
                    servicios: estado.datosBalance.ingresos?.servicios || 0,
                    total: estado.datosBalance.ingresos?.total_ingresos || 0
                },
                gastos: {
                    operativos: estado.datosBalance.gastos?.operativos || 0,
                    administrativos: estado.datosBalance.gastos?.administrativos || 0,
                    compras: estado.datosBalance.gastos?.compras || 0,
                    total: estado.datosBalance.gastos?.total_gastos || 0
                },
                activos: {
                    caja: estado.datosBalance.activos?.caja_general || 0,
                    banco: estado.datosBalance.activos?.banco_principal || 0,
                    inventario: estado.datosBalance.activos?.inventarios || 0,
                    total: estado.datosBalance.activos?.total_activos || 0
                }
            };

            actualizarUIResumenCuentasReal(resumen);
            
        } catch (error) {
            console.error('Error cargando resumen de cuentas:', error);
        }
    }

    // =============================================================================
    // FUNCIONES DE ACTUALIZACIÓN DE UI MEJORADAS
    // =============================================================================

    function actualizarUIEstadisticas(estadisticas) {
        // Actualizar tarjetas principales
        if (elementos.totalIngresos) elementos.totalIngresos.textContent = formatearMoneda(estadisticas.total_ingresos);
        if (elementos.totalEgresos) elementos.totalEgresos.textContent = formatearMoneda(estadisticas.total_egresos);
        if (elementos.balanceActual) elementos.balanceActual.textContent = formatearMoneda(estadisticas.balance_actual);
        if (elementos.flujoCaja) elementos.flujoCaja.textContent = formatearMoneda(estadisticas.flujo_caja);

        // Actualizar sidebar
        const sidebarIngresos = document.getElementById('sidebar-total-ingresos');
        const sidebarEgresos = document.getElementById('sidebar-total-egresos');
        const sidebarBalance = document.getElementById('sidebar-balance');
        
        if (sidebarIngresos) sidebarIngresos.textContent = formatearMoneda(estadisticas.total_ingresos);
        if (sidebarEgresos) sidebarEgresos.textContent = formatearMoneda(estadisticas.total_egresos);
        if (sidebarBalance) sidebarBalance.textContent = formatearMoneda(estadisticas.balance_actual);

        // Actualizar tendencias
        actualizarTendencias(estadisticas);
    }

    function actualizarUIBalanceReal(balance) {
        console.log('⚖️ Actualizando UI Balance General con datos reales:', balance);
        
        // Actualizar activos
        actualizarElementoUI('activos-caja', balance.activos.caja_general);
        actualizarElementoUI('activos-banco', balance.activos.banco_principal);
        actualizarElementoUI('activos-cuentas-cobrar', balance.activos.cuentas_por_cobrar);
        actualizarElementoUI('activos-inventario', balance.activos.inventarios);
        actualizarElementoUI('activos-total', balance.activos.total_activos);
        
        // Actualizar pasivos
        actualizarElementoUI('pasivos-cuentas-pagar', balance.pasivos.cuentas_por_pagar);
        actualizarElementoUI('pasivos-prestamos', balance.pasivos.prestamos);
        actualizarElementoUI('pasivos-total', balance.pasivos.total_pasivos);
        
        // Actualizar patrimonio
        actualizarElementoUI('patrimonio-capital', balance.patrimonio.capital);
        actualizarElementoUI('patrimonio-utilidades', balance.patrimonio.utilidades);
        actualizarElementoUI('patrimonio-total', balance.patrimonio.total_patrimonio);
        
        // Actualizar ingresos
        actualizarElementoUI('ingresos-ventas', balance.ingresos.ventas);
        actualizarElementoUI('ingresos-servicios', balance.ingresos.servicios);
        actualizarElementoUI('ingresos-total', balance.ingresos.total_ingresos);
        
        // Actualizar gastos
        actualizarElementoUI('gastos-operativos', balance.gastos.operativos);
        actualizarElementoUI('gastos-administrativos', balance.gastos.administrativos);
        actualizarElementoUI('gastos-compras', balance.gastos.compras);
        actualizarElementoUI('gastos-total', balance.gastos.total_gastos);
    }

    function actualizarUIResumenCuentasReal(resumen) {
        console.log('💰 Actualizando UI Resumen Cuentas con datos reales:', resumen);
        
        // Actualizar ingresos
        actualizarElementoUI('resumen-ventas', resumen.ingresos.ventas);
        actualizarElementoUI('resumen-servicios', resumen.ingresos.servicios);
        actualizarElementoUI('resumen-total-ingresos', resumen.ingresos.total);
        
        // Actualizar gastos
        actualizarElementoUI('resumen-gastos-operativos', resumen.gastos.operativos);
        actualizarElementoUI('resumen-gastos-administrativos', resumen.gastos.administrativos);
        actualizarElementoUI('resumen-gastos-compras', resumen.gastos.compras);
        actualizarElementoUI('resumen-total-gastos', resumen.gastos.total);
        
        // Actualizar activos
        actualizarElementoUI('resumen-caja', resumen.activos.caja);
        actualizarElementoUI('resumen-banco', resumen.activos.banco);
        actualizarElementoUI('resumen-inventario', resumen.activos.inventario);
        actualizarElementoUI('resumen-total-activos', resumen.activos.total);
    }

    function actualizarUIValorInventario(valor) {
        actualizarElementoUI('valor-inventario', valor);
        actualizarElementoUI('sidebar-valor-inventario', valor);
    }

    function actualizarUICajaBancos(datos) {
        actualizarElementoUI('caja-general', datos.caja);
        actualizarElementoUI('banco-principal', datos.banco);
        actualizarElementoUI('cuentas-por-cobrar', datos.cuentasPorCobrar);
        actualizarElementoUI('cuentas-por-pagar', datos.cuentasPorPagar);
    }

    function actualizarElementoUI(elementId, valor) {
        const elemento = document.getElementById(elementId);
        if (elemento) {
            elemento.textContent = formatearMoneda(valor);
        }
    }

    function actualizarUIMovimientos(movimientos) {
        const tbody = elementos.accountingEntries;
        if (!tbody) return;
        
        tbody.innerHTML = '';

        if (movimientos.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center">
                        <i class="fas fa-inbox"></i>
                        <p>No hay movimientos en el período seleccionado</p>
                    </td>
                </tr>
            `;
            return;
        }

        movimientos.forEach(movimiento => {
            const fila = document.createElement('tr');
            const esDeOrdenes = movimiento.detalles?.fuente === 'ordenes_sistema';
            
            fila.innerHTML = `
                <td>${secHtml(formatearFecha(movimiento.fecha))}</td>
                <td>${secHtml(movimiento.descripcion)} ${esDeOrdenes ? '📦' : ''}</td>
                <td>${secHtml(movimiento.cuenta_debito) || '-'}</td>
                <td>${secHtml(movimiento.cuenta_credito) || '-'}</td>
                <td>${secHtml(formatearMoneda(movimiento.monto))}</td>
                <td><span class="type-badge ${secHtml(movimiento.tipo)}">${movimiento.tipo === 'income' ? 'Ingreso' : movimiento.tipo === 'expense' ? 'Egreso' : 'Transferencia'}</span></td>
                <td>
                    <span class="status-badge ${secHtml(movimiento.estado)}">
                        ${movimiento.estado === 'completed' ? 'Completado' : 'Pendiente'}
                        ${esDeOrdenes ? ' (Desde Órdenes)' : ''}
                    </span>
                </td>
                <td>
                    <button class="action-btn primary" onclick="editarMovimiento(${secArg(movimiento.id)})">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="action-btn danger" onclick="eliminarMovimiento(${secArg(movimiento.id)})">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </td>
            `;
            tbody.appendChild(fila);
        });
    }

    function actualizarTendencias(estadisticas) {
        const tendencias = document.querySelectorAll('.accounting-stat-trend');
        
        if (tendencias.length > 0) {
            tendencias[0].textContent = `${estadisticas.tendencia_ingresos >= 0 ? '+' : ''}${estadisticas.tendencia_ingresos}%`;
            tendencias[0].className = `accounting-stat-trend ${estadisticas.tendencia_ingresos >= 0 ? 'positive' : 'negative'}`;
            
            if (tendencias.length > 1) {
                tendencias[1].textContent = `${estadisticas.tendencia_egresos >= 0 ? '+' : ''}${estadisticas.tendencia_egresos}%`;
                tendencias[1].className = `accounting-stat-trend ${estadisticas.tendencia_egresos >= 0 ? 'negative' : 'positive'}`;
            }
            
            if (tendencias.length > 2) {
                tendencias[2].textContent = `${estadisticas.tendencia_balance >= 0 ? '+' : ''}${estadisticas.tendencia_balance}%`;
                tendencias[2].className = `accounting-stat-trend ${estadisticas.tendencia_balance >= 0 ? 'positive' : 'negative'}`;
            }
        }
    }

    // =============================================================================
    // SISTEMA DE SINCRONIZACIÓN AUTOMÁTICA
    // =============================================================================

    /**
     * Sincronización automática al cargar la página
     */
    function iniciarSincronizacionAutomatica() {
        // Esperar 3 segundos después de cargar la página para sincronizar
        setTimeout(async () => {
            const ultimaSincronizacion = localStorage.getItem('ultima_sincronizacion_ventas');
            const ahora = new Date().getTime();
            
            // Sincronizar máximo una vez cada 5 minutos
            if (!ultimaSincronizacion || (ahora - parseInt(ultimaSincronizacion)) > 5 * 60 * 1000) {
                console.log('🔄 Ejecutando sincronización automática...');
                await sincronizarVentasAutomaticamente();
                localStorage.setItem('ultima_sincronizacion_ventas', ahora.toString());
            }
        }, 3000);
    }

    /**
     * Sincronizar automáticamente
     */
    window.sincronizarVentasAutomaticamente = async function() {
        try {
            console.log('🔄 Iniciando sincronización automática...');
            
            const ordenes = await window.obtenerOrdenesVendidas();
            
            if (ordenes.length === 0) {
                console.log('✅ No hay órdenes pendientes de sincronización');
                return 0;
            }

            console.log(`📋 Sincronizando ${ordenes.length} órdenes...`);
            
            // Recargar datos después de sincronizar
            await cargarBalanceGeneralReal();
            await cargarResumenCuentasReal();
            
            console.log('✅ Sincronización completada');
            return ordenes.length;

        } catch (error) {
            console.error('❌ Error en sincronización automática:', error);
            return 0;
        }
    };

    // =============================================================================
    // FUNCIONES DE UTILIDAD
    // =============================================================================

    function formatearMoneda(monto) {
        return new Intl.NumberFormat('es-EC', {
            style: 'currency',
            currency: 'USD'
        }).format(monto || 0);
    }

    function formatearFecha(fechaString) {
        try {
            const fecha = new Date(fechaString);
            return fecha.toLocaleDateString('es-EC');
        } catch (error) {
            return 'Fecha inválida';
        }
    }

    function getOrdenEstadoClass(estado) {
        const classes = {
            'pendiente': 'low-stock',
            'recibido': 'warning-status',
            'pagado': 'success-status',
            'cancelado': 'out-of-stock'
        };
        return classes[estado] || 'normal-stock';
    }

    function getOrdenEstadoText(estado) {
        const texts = {
            'pendiente': 'Pendiente',
            'recibido': 'Recibido',
            'pagado': 'Pagado',
            'cancelado': 'Cancelado'
        };
        return texts[estado] || estado;
    }

    // =============================================================================
    // FUNCIONES GLOBALES
    // =============================================================================

    window.actualizarContabilidadDesdeVenta = async function(datosVenta) {
        console.log('🔄 Actualizando contabilidad desde venta:', datosVenta);
        
        try {
            const response = await fetch('/api/contabilidad/registrar-venta', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(datosVenta)
            });

            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    console.log('✅ Venta registrada en contabilidad');
                    // Recargar datos
                    await cargarBalanceGeneralReal();
                    await cargarResumenCuentasReal();
                    return true;
                }
            }
        } catch (error) {
            console.error('Error registrando venta en contabilidad:', error);
        }
        return false;
    };

    window.actualizarContabilidadDesdeFactura = async function(datosFactura) {
        console.log('🔄 Actualizando contabilidad desde factura:', datosFactura);
        
        try {
            const response = await fetch('/api/contabilidad/registrar-factura', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(datosFactura)
            });

            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    console.log('✅ Factura registrada en contabilidad');
                    // Recargar datos
                    await cargarBalanceGeneralReal();
                    await cargarResumenCuentasReal();
                    return true;
                }
            }
        } catch (error) {
            console.error('Error registrando factura en contabilidad:', error);
        }
        return false;
    };

    // Funciones para cuentas por pagar
    window.pagarOrden = async function(ordenId) {
        try {
            if (!confirm('¿Está seguro de que desea marcar esta orden como PAGADA?\n\nEsta acción actualizará la contabilidad.')) {
                return;
            }
            
            const response = await fetch(`/api/compras/ordenes/${ordenId}/pagado`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) {
                throw new Error(`Error HTTP: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.success) {
                showNotification('✅ Orden marcada como pagada correctamente', 'success');
                
                // Recargar datos
                await cargarResumenCuentasPorPagar();
                await cargarBalanceGeneralReal();
                await cargarEgresosDelMes();
                
            } else {
                throw new Error(result.message);
            }
            
        } catch (error) {
            console.error('Error pagando orden:', error);
            showNotification('❌ Error marcando orden como pagada: ' + error.message, 'error');
        }
    };

    window.verDetalleOrden = function(ordenId) {
        console.log('🔍 Viendo detalle de orden:', ordenId);
        // Aquí puedes implementar un modal con los detalles
        alert(`Detalles de orden #${ordenId}\n\nEsta funcionalidad se implementará próximamente.`);
    };

    // Funciones de modal
    window.openNewEntryModal = function() {
        const modal = document.getElementById('newEntryModal');
        if (modal) {
            modal.style.display = 'flex';
        }
    };

    window.closeNewEntryModal = function() {
        const modal = document.getElementById('newEntryModal');
        if (modal) {
            modal.style.display = 'none';
        }
    };

    window.editarMovimiento = function(id) {
        console.log('Editando movimiento:', id);
    };

    window.eliminarMovimiento = function(id) {
        if (confirm('¿Está seguro de que desea eliminar este movimiento?')) {
            console.log('Eliminando movimiento:', id);
        }
    };

    document.addEventListener('click', function(event) {
        const modal = document.getElementById('newEntryModal');
        if (event.target === modal) {
            window.closeNewEntryModal();
        }
    });
});

// =============================================================================
// FUNCIONES PARA GRÁFICAS Y STOCK - CON VERIFICACIONES DE SEGURIDAD
// =============================================================================

/**
 * Actualizar gráfica con datos reales - Versión segura
 */
window.actualizarGrafica = async function() {
    try {
        console.log('🔄 Actualizando gráfica con datos reales...');
        
        const datos = await window.obtenerDatosParaGrafica();
        
        // Actualizar elementos solo si existen
        const elementosGrafica = {
            'grafica-ventas': datos.ventas,
            'grafica-servicios': datos.servicios,
            'grafica-inventario': datos.inventario,
            'grafica-caja': datos.caja,
            'grafica-banco': datos.banco,
            'grafica-cuentas-por-pagar': datos.cuentasPorPagar,
            'grafica-egresos-mes': datos.egresosMes
        };

        for (const [id, valor] of Object.entries(elementosGrafica)) {
            const elemento = document.getElementById(id);
            if (elemento) {
                elemento.textContent = formatearMoneda(valor);
            }
        }

        console.log('✅ Gráfica actualizada correctamente');
        
    } catch (error) {
        console.log('⚠️ No se pudo actualizar la gráfica (puede ser normal si no hay datos)');
        // No mostramos error completo para evitar alarmas innecesarias
    }
};

/**
 * Versión segura de actualizarDatosStock
 */
window.actualizarDatosStock = async function() {
    try {
        const stockTotal = await window.obtenerStockTotal();
        
        // Solo actualizar si los elementos existen
        const elementoStock = document.getElementById('productos-stock');
        if (elementoStock) {
            elementoStock.textContent = stockTotal;
        }
        
        const previewStock = document.getElementById('preview-stock');
        if (previewStock) {
            previewStock.textContent = stockTotal;
        }
        
    } catch (error) {
        // No mostramos error para evitar alarmas
        console.log('⚠️ No se pudieron actualizar datos de stock');
    }
};

// Función de utilidad para formatear moneda (necesaria para funciones globales)
function formatearMoneda(monto) {
    return new Intl.NumberFormat('es-EC', {
        style: 'currency',
        currency: 'USD'
    }).format(monto || 0);
}

/**
 * Función para mostrar notificaciones
 */
function showNotification(message, type) {
    // Implementación básica de notificación
    console.log(`📢 [${type.toUpperCase()}] ${message}`);
    
    // Puedes implementar notificaciones visuales aquí si es necesario
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 5px;
        color: white;
        z-index: 10000;
        font-weight: bold;
        max-width: 400px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    
    if (type === 'success') {
        notification.style.backgroundColor = '#28a745';
    } else if (type === 'error') {
        notification.style.backgroundColor = '#dc3545';
    } else if (type === 'warning') {
        notification.style.backgroundColor = '#ffc107';
        notification.style.color = '#212529';
    } else {
        notification.style.backgroundColor = '#17a2b8';
    }
    
    notification.textContent = message;
    document.body.appendChild(notification);
    
    // Auto-remover después de 5 segundos
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 5000);
}

// =============================================================================
// FUNCIONES DE DEPURACIÓN PARA EGRESOS
// =============================================================================

/**
 * Verificar estado de los elementos de egresos - PARA DEPURACIÓN
 */
window.verificarElementosEgresos = function() {
    console.log('🔍 Verificando elementos de egresos...');
    
    const elementos = {
        'total-egresos-compras': document.getElementById('total-egresos-compras'),
        'sidebar-egresos-compras': document.getElementById('sidebar-egresos-compras'),
        'total-egresos': document.getElementById('total-egresos')
    };
    
    for (const [id, elemento] of Object.entries(elementos)) {
        if (elemento) {
            console.log(`✅ Elemento ${id}: EXISTE - Valor: ${elemento.textContent}`);
        } else {
            console.warn(`❌ Elemento ${id}: NO EXISTE`);
        }
    }
    
    return elementos;
};

/**
 * Función de prueba para verificar egresos
 */
window.probarEgresos = async function() {
    console.log('🧪 Probando sistema de egresos...');
    
    // Verificar elementos
    window.verificarElementosEgresos();
    
    // Obtener datos reales
    const datos = await window.obtenerDatosCajaBancos();
    console.log('📊 Datos de egresos obtenidos:', datos);
    
    // Actualizar UI
    const elementos = window.verificarElementosEgresos();
    if (elementos['total-egresos-compras']) {
        elementos['total-egresos-compras'].textContent = formatearMoneda(datos.egresosMes || 0);
    }
    if (elementos['sidebar-egresos-compras']) {
        elementos['sidebar-egresos-compras'].textContent = formatearMoneda(datos.egresosMes || 0);
    }
    
    console.log('✅ Prueba de egresos completada');
};

// Ejecutar verificación después de cargar la página
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        window.verificarElementosEgresos();
    }, 2000);
});
