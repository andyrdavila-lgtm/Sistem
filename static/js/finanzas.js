// Estado global de la aplicación
let appState = {
    clientId: null,
    userId: null,
    isAdmin: false,
    movimientos: [],
    ahorros: [],
    prestamos: [],
    clientes: [],
    filtros: {
        fechaInicio: '',
        fechaFin: '',
        tipo: '',
        estado: ''
    },
    lastUpdate: null
};

// Configuración de API
const API_CONFIG = {
    baseUrl: '/api/finanzas',
    endpoints: {
        dashboard: '/dashboard',
        movimientos: '/movimientos',
        ahorros: '/ahorros',
        prestamos: '/prestamos',
        prestamosActivos: '/prestamos/activos',
        clientes: '/clientes',
        registrarAhorro: '/ahorros/registrar',
        registrarPrestamo: '/prestamos/registrar',
        registrarPago: '/pagos/registrar',
        registrarCliente: '/clientes/registrar',
        proximosVencimientos: '/proximos-vencimientos',
        userInfo: '/user-info'
    }
};

// Configuración de intereses por mora
const CONFIG_MORA = {
    tasaMoraDiaria: 0.001, // 0.1% diario (aproximadamente 3% mensual)
    diasGracia: 5, // Días de gracia antes de aplicar mora
    aplicarInteresCompuesto: false
};

// Configuración de unidades de tiempo
const UNIDADES_TIEMPO = {
    diario: { label: 'Diario', dias: 1 },
    semanal: { label: 'Semanal', dias: 7 },
    mensual: { label: 'Mensual', dias: 30 },
    bimestral: { label: 'Bimestral', dias: 60 },
    trimestral: { label: 'Trimestral', dias: 90 },
    semestral: { label: 'Semestral', dias: 180 },
    anual: { label: 'Anual', dias: 365 }
};

// Utilidades para API
const ApiService = {
    async get(endpoint, params = {}) {
        try {
            const url = new URL(`${API_CONFIG.baseUrl}${endpoint}`, window.location.origin);
            Object.keys(params).forEach(key => {
                if (params[key]) {
                    url.searchParams.append(key, params[key]);
                }
            });
            
            const response = await fetch(url, {
                headers: this.getAuthHeaders(),
                credentials: 'same-origin'
            });
            
            if (!response.ok) throw new Error(`Error ${response.status}: ${response.statusText}`);
            return await response.json();
        } catch (error) {
            console.error(`Error en GET ${endpoint}:`, error);
            throw error;
        }
    },

    async post(endpoint, data) {
        try {
            const response = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, {
                method: 'POST',
                headers: this.getAuthHeaders(),
                body: JSON.stringify(data),
                credentials: 'same-origin'
            });
            
            if (!response.ok) throw new Error(`Error ${response.status}: ${response.statusText}`);
            return await response.json();
        } catch (error) {
            console.error(`Error en POST ${endpoint}:`, error);
            throw error;
        }
    },

    async put(endpoint, data) {
        try {
            const response = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, {
                method: 'PUT',
                headers: this.getAuthHeaders(),
                body: JSON.stringify(data),
                credentials: 'same-origin'
            });
            
            if (!response.ok) throw new Error(`Error ${response.status}: ${response.statusText}`);
            return await response.json();
        } catch (error) {
            console.error(`Error en PUT ${endpoint}:`, error);
            throw error;
        }
    },

    getAuthHeaders() {
        return {
            'Content-Type': 'application/json'
        };
    }
};

// Función de transformación robusta
function transformarCamposPrestamo(prestamo) {
    console.log('🔄 TRANSFORMANDO PRÉSTamo desde BD:', {
        id: prestamo.id,
        loan_number: prestamo.loan_number,
        term_months: prestamo.term_months,
        unidad_tiempo: prestamo.unidad_tiempo
    });

    // ✅ MANEJO ROBUSTO DE TODOS LOS CAMPOS
    const prestamoTransformado = {
        // ✅ IDENTIFICACIÓN
        id: prestamo.id,
        prestamo: prestamo.loan_number || `P-${prestamo.id}`, // ¡NUNCA debería ser undefined!
        
        // ✅ CLIENTE - Buscar nombre real en appState.clientes
        cliente: (() => {
            if (prestamo.cliente) return prestamo.cliente;
            if (appState.clientes && appState.clientes.length > 0) {
                const clienteEncontrado = appState.clientes.find(c => c.id == prestamo.customer_id);
                return clienteEncontrado ? clienteEncontrado.nombre : `Cliente ${prestamo.customer_id}`;
            }
            return `Cliente ${prestamo.customer_id}`;
        })(),
        
        // ✅ FECHAS
        fechaDesembolso: prestamo.disbursement_date,
        proximoVencimiento: prestamo.next_due_date,
        fechaUltimoPago: prestamo.fecha_ultimo_pago,
        
        // ✅ MONETARIOS
        montoOriginal: parseFloat(prestamo.original_amount) || 0,
        saldoPendiente: parseFloat(prestamo.outstanding_balance) || 0,
        tasaInteres: parseFloat(prestamo.interest_rate) || 0,
        monthlyPayment: parseFloat(prestamo.monthly_payment) || 0,
        
        // ✅ CUOTAS Y PLAZOS (¡CRÍTICO!)
        plazoTotal: (() => {
            const plazo = parseInt(prestamo.term_months);
            return (plazo && plazo > 0) ? plazo : 12; // Fallback a 12
        })(),
        cuotasPagadas: parseInt(prestamo.cuotas_pagadas) || 0,
        
        // ✅ MORA Y CARGOS
        tasaMora: parseFloat(prestamo.tasa_mora) || 0,
        cargosAdicionales: parseFloat(prestamo.cargos_adicionales) || 0,
        unidadTiempo: prestamo.unidad_tiempo || 'mensual', // Fallback a 'mensual'
        frecuenciaMora: prestamo.frecuencia_mora || 'diario',
        diasMora: parseInt(prestamo.dias_mora) || 0,
        interesMoraAcumulado: parseFloat(prestamo.interes_mora_acumulado) || 0,
        
        // ✅ ESTADO
        estado: prestamo.status || 'active'
    };

    // ✅ VALIDACIÓN FINAL CRÍTICA
    if (!prestamoTransformado.plazoTotal || prestamoTransformado.plazoTotal <= 0) {
        console.error('🚨 CRÍTICO: Préstamo sin plazo después de transformación:', prestamoTransformado);
        prestamoTransformado.plazoTotal = 12;
    }

    console.log('✅ PRÉSTAMO TRANSFORMADO:', {
        id: prestamoTransformado.id,
        prestamo: prestamoTransformado.prestamo,
        plazoTotal: prestamoTransformado.plazoTotal,
        unidadTiempo: prestamoTransformado.unidadTiempo,
        cliente: prestamoTransformado.cliente
    });

    return prestamoTransformado;
}

// Función para calcular días de mora
function calcularDiasMora(fechaVencimiento, fechaActual = new Date()) {
    if (!fechaVencimiento) return 0;
    
    const vencimiento = new Date(fechaVencimiento);
    const actual = new Date(fechaActual);
    
    vencimiento.setHours(0, 0, 0, 0);
    actual.setHours(0, 0, 0, 0);
    
    const diferenciaMs = actual - vencimiento;
    const diasDiferencia = Math.floor(diferenciaMs / (1000 * 60 * 60 * 24));
    
    return Math.max(0, diasDiferencia - CONFIG_MORA.diasGracia);
}

// Función para calcular interés por mora con tasa personalizada
function calcularInteresMora(prestamo, fechaActual = new Date()) {
    if (!prestamo.proximoVencimiento) return 0;
    
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento, fechaActual);
    
    if (diasMora <= 0) return prestamo.interesMoraAcumulado || 0;
    
    const tasaMora = prestamo.tasaMora || CONFIG_MORA.tasaMoraDiaria;
    const interesMora = prestamo.saldoPendiente * tasaMora * diasMora;
    
    return Math.max(prestamo.interesMoraAcumulado || 0, interesMora);
}

// Función para actualizar estado por mora
function actualizarEstadoPorMora(prestamo, fechaActual = new Date()) {
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento, fechaActual);
    
    if (diasMora > 0) {
        prestamo.estado = 'En mora';
        prestamo.diasMora = diasMora;
        prestamo.interesMoraAcumulado = calcularInteresMora(prestamo, fechaActual);
    } else if (prestamo.estado === 'En mora' && diasMora <= 0) {
        prestamo.estado = 'Al día';
        prestamo.diasMora = 0;
    }
    
    return prestamo;
}

// Función para aplicar intereses por mora automáticamente
function aplicarInteresMoraAutomatico() {
    console.log('💰 Aplicando interés por mora automáticamente...');
    const fechaActual = new Date();
    
    appState.prestamos.forEach(prestamo => {
        // Solo aplicar a préstamos activos con saldo pendiente
        if (prestamo.estado !== 'Pagado' && prestamo.saldoPendiente > 0) {
            const diasMora = calcularDiasMora(prestamo.proximoVencimiento, fechaActual);
            
            if (diasMora > 0) {
                // Calcular interés de mora
                const tasaMoraDiaria = prestamo.tasaMora || CONFIG_MORA.tasaMoraDiaria;
                const interesDiario = prestamo.saldoPendiente * tasaMoraDiaria;
                const interesAcumulado = interesDiario * diasMora;
                
                // Actualizar el préstamo
                prestamo.interesMoraAcumulado = (prestamo.interesMoraAcumulado || 0) + interesAcumulado;
                prestamo.estado = 'En mora';
                prestamo.diasMora = diasMora;
                
                // Registrar movimiento automático de interés por mora
                registrarMovimientoInteresMora(prestamo, interesAcumulado, fechaActual);
                
                console.log(`📈 Interés aplicado: ${prestamo.prestamo} - $${interesAcumulado.toFixed(2)} por ${diasMora} días`);
            }
        }
    });
    
    // Actualizar la interfaz
    actualizarUI();
}

// Función para registrar movimiento de interés por mora
function registrarMovimientoInteresMora(prestamo, montoInteres, fecha) {
    const movimiento = {
        id: Date.now(),
        fecha: fecha.toISOString().split('T')[0],
        cliente: prestamo.cliente,
        tipo: 'interes_mora',
        concepto: `Interés por mora - ${prestamo.prestamo} (${prestamo.diasMora} días)`,
        monto: montoInteres,
        saldo: prestamo.saldoPendiente + (prestamo.interesMoraAcumulado || 0),
        estado: 'completado'
    };
    
    appState.movimientos.unshift(movimiento);
    console.log('📝 Movimiento de interés por mora registrado:', movimiento);
}

// Función para aplicar actualización de mora a todos los préstamos
function aplicarActualizacionMora() {
    console.log('🔄 Aplicando actualización de mora...');
    const fechaActual = new Date();
    
    appState.prestamos.forEach(prestamo => {
        if (prestamo.estado !== 'Pagado' && prestamo.saldoPendiente > 0) {
            const antes = {
                estado: prestamo.estado,
                diasMora: prestamo.diasMora,
                interesMora: prestamo.interesMoraAcumulado
            };
            
            actualizarEstadoPorMora(prestamo, fechaActual);
            
            const despues = {
                estado: prestamo.estado,
                diasMora: prestamo.diasMora,
                interesMora: prestamo.interesMoraAcumulado
            };
            
            if (JSON.stringify(antes) !== JSON.stringify(despues)) {
                console.log('📈 Préstamo actualizado por mora:', {
                    prestamo: prestamo.prestamo,
                    antes,
                    despues
                });
            }
        }
    });
    
    actualizarUI();
}

// Función para obtener el total a pagar incluyendo mora y cargos
function obtenerTotalAPagar(prestamoId) {
    const prestamo = appState.prestamos.find(p => p.id == prestamoId);
    if (!prestamo) return 0;
    
    const interesMora = prestamo.interesMoraAcumulado || 0;
    const cargosAdicionales = prestamo.cargosAdicionales || 0;
    return prestamo.saldoPendiente + interesMora + cargosAdicionales;
}

// ========== FUNCIONES PARA CARGAR DATOS INICIALES ==========

async function cargarDatosIniciales() {
    try {
        console.log('📊 Cargando datos iniciales...');
        
        if (appState.clientId && appState.userId) {
            await cargarDatosIndividuales();
            aplicarActualizacionMora();
            
            try {
                const dashboardResp = await ApiService.get(API_CONFIG.endpoints.dashboard);
                console.log('📦 Dashboard API response:', dashboardResp);

                if (dashboardResp.success) {
                    console.log('✅ Dashboard data cargada:', dashboardResp.data);
                    actualizarKPI(dashboardResp.data);
                }
            } catch (dashboardError) {
                console.error('❌ Error en dashboard API, usando cálculos locales:', dashboardError);
                actualizarKPI(calcularKPILocales());
            }
        }
        
    } catch (error) {
        console.error('❌ Error cargando datos iniciales:', error);
        mostrarNotificacion('Error cargando datos. Por favor, recarga la página.', 'error');
    }
}

async function cargarDatosIndividuales() {
    try {
        console.log('🔄 Iniciando carga de datos individuales...');
        
        // ✅ CARGAR CLIENTES CON MANEJO ROBUSTO DE ERRORES
        try {
            const clientesResp = await ApiService.get(API_CONFIG.endpoints.clientes);
            if (clientesResp && clientesResp.success) {
                appState.clientes = clientesResp.clientes || [];
                console.log('✅ Clientes cargados:', appState.clientes.length);
            } else {
                throw new Error(clientesResp?.message || 'Respuesta inválida');
            }
        } catch (clientesError) {
            console.error('❌ Error cargando clientes:', clientesError);
            appState.clientes = [];
            // No lanzar error para permitir que continúe la carga
        }

        // ✅ CARGAR PRÉSTAMOS 
        try {
            const prestamosResp = await ApiService.get(API_CONFIG.endpoints.prestamos);
            if (prestamosResp && prestamosResp.success) {
                console.log('📋 Datos crudos de préstamos recibidos:', prestamosResp.prestamos);
                appState.prestamos = (prestamosResp.prestamos || []).map(transformarCamposPrestamo);
                console.log('✅ Préstamos transformados:', appState.prestamos.length);
                
                // Si no hay préstamos, ofrecer inicializar datos de prueba
                if (appState.prestamos.length === 0 && appState.clientes.length > 0) {
                    console.log('📝 No hay préstamos, se pueden inicializar datos de prueba');
                    // No mostrar notificación aquí para no ser intrusivo
                }
            } else {
                throw new Error(prestamosResp?.message || 'Respuesta inválida');
            }
        } catch (prestamosError) {
            console.error('❌ Error cargando préstamos:', prestamosError);
            appState.prestamos = [];
        }

        // ✅ CARGAR MOVIMIENTOS Y AHORROS EN PARALELO
        try {
            const [movimientosResp, ahorrosResp] = await Promise.all([
                ApiService.get(API_CONFIG.endpoints.movimientos).catch(e => {
                    console.error('Error movimientos:', e);
                    return {success: false};
                }),
                ApiService.get(API_CONFIG.endpoints.ahorros).catch(e => {
                    console.error('Error ahorros:', e);
                    return {success: false};
                })
            ]);

            if (movimientosResp && movimientosResp.success) {
                appState.movimientos = movimientosResp.movimientos || [];
                console.log('✅ Movimientos cargados:', appState.movimientos.length);
            }

            if (ahorrosResp && ahorrosResp.success) {
                appState.ahorros = ahorrosResp.ahorros || [];
                console.log('✅ Ahorros cargados:', appState.ahorros.length);
            }
            
        } catch (error) {
            console.error('❌ Error cargando movimientos/ahorros:', error);
            // Continuar con arrays vacíos
        }

        actualizarUI();
        
    } catch (error) {
        console.error('❌ Error inesperado en cargarDatosIndividuales:', error);
        // No lanzar el error para permitir que la aplicación continúe
    }
}

function calcularKPILocales() {
    console.log('🔍 Calculando KPIs desde datos locales...');
    
    const totalAhorros = appState.ahorros.reduce((sum, a) => sum + (a.saldoActual || 0), 0);
    const prestamosActivos = appState.prestamos.filter(p => 
        p.estado === 'Al día' || p.estado === 'active' || p.estado === 'Al dia' || p.estado === 'En mora'
    ).length;
    const prestamosMora = appState.prestamos.filter(p => 
        p.estado === 'En mora' || p.estado === 'mora' || p.estado === 'vencido'
    ).length;
    
    const hoy = new Date();
    const mesActual = hoy.toISOString().substring(0, 7);
    const ingresosMes = appState.movimientos
        .filter(m => m.tipo === 'pago_prestamo' && m.fecha && m.fecha.startsWith(mesActual))
        .reduce((sum, m) => sum + (m.monto || 0), 0);

    console.log('📊 KPIs locales calculados:', {
        totalAhorros,
        prestamosActivos,
        prestamosMora,
        ingresosMes,
        totalPrestamos: appState.prestamos.length
    });

    return {
        total_ahorros: totalAhorros,
        prestamos_activos: prestamosActivos,
        prestamos_mora: prestamosMora,
        ingresos_mes: ingresosMes
    };
}

function actualizarKPI(dashboardData) {
    console.log('🎯 Actualizando KPI con datos:', dashboardData);
    
    let totalAhorros, prestamosActivos, ingresosMes, prestamosMora;
    
    if (dashboardData && dashboardData.total_ahorros !== undefined) {
        totalAhorros = dashboardData.total_ahorros || dashboardData.totalAhorros || 0;
        prestamosActivos = dashboardData.prestamos_activos || dashboardData.prestamosActivos || 0;
        ingresosMes = dashboardData.ingresos_mes || dashboardData.ingresosMes || 0;
        prestamosMora = dashboardData.prestamos_mora || dashboardData.prestamosMora || 0;
    } else {
        console.log('🔍 Calculando KPIs localmente desde appState.prestamos');
        totalAhorros = appState.ahorros.reduce((sum, a) => sum + (a.saldoActual || 0), 0);
        prestamosActivos = appState.prestamos.filter(p => 
            p.estado === 'Al día' || p.estado === 'active' || p.estado === 'Al dia' || p.estado === 'En mora'
        ).length;
        prestamosMora = appState.prestamos.filter(p => 
            p.estado === 'En mora' || p.estado === 'mora' || p.estado === 'vencido'
        ).length;
        
        const hoy = new Date();
        const mesActual = hoy.toISOString().substring(0, 7);
        ingresosMes = appState.movimientos
            .filter(m => m.tipo === 'pago_prestamo' && m.fecha && m.fecha.startsWith(mesActual))
            .reduce((sum, m) => sum + (m.monto || 0), 0);
    }
    
    console.log('📊 Valores finales para KPI:', {
        totalAhorros,
        prestamosActivos,
        ingresosMes,
        prestamosMora
    });
    
    const elementos = {
        totalAhorros: document.getElementById('total-ahorros'),
        prestamosActivos: document.getElementById('prestamos-activos'),
        ingresosMes: document.getElementById('ingresos-mes'),
        prestamosMora: document.getElementById('prestamos-mora')
    };
    
    if (elementos.totalAhorros) elementos.totalAhorros.textContent = `$${totalAhorros.toFixed(2)}`;
    if (elementos.prestamosActivos) elementos.prestamosActivos.textContent = prestamosActivos;
    if (elementos.ingresosMes) elementos.ingresosMes.textContent = `$${ingresosMes.toFixed(2)}`;
    if (elementos.prestamosMora) elementos.prestamosMora.textContent = prestamosMora;
    
    const sidebarElements = {
        totalAhorros: document.getElementById('sidebar-total-ahorros'),
        prestamosActivos: document.getElementById('sidebar-prestamos-activos'),
        mora: document.getElementById('sidebar-mora')
    };
    
    if (sidebarElements.totalAhorros) sidebarElements.totalAhorros.textContent = `$${totalAhorros.toFixed(2)}`;
    if (sidebarElements.prestamosActivos) sidebarElements.prestamosActivos.textContent = prestamosActivos;
    if (sidebarElements.mora) sidebarElements.mora.textContent = prestamosMora;
}

// Inicialización cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    inicializarApp();
    configurarEventListeners();
});

async function inicializarApp() {
    try {
        if (window.userInfo && window.userInfo.success) {
            appState.clientId = window.userInfo.clientId;
            appState.userId = window.userInfo.userId;
            appState.isAdmin = window.userInfo.isAdmin || false;
            
            const userNameElement = document.getElementById('user-name');
            const userWelcomeElement = document.getElementById('user-welcome');
            
            if (userNameElement) {
                userNameElement.textContent = window.userInfo.name || 'Usuario';
            }
            if (userWelcomeElement) {
                userWelcomeElement.textContent = `Bienvenido, ${window.userInfo.name || 'Usuario'}`;
            }
            
            await cargarDatosIniciales();
            
            // Aplicar interés por mora automáticamente al cargar
            aplicarInteresMoraAutomatico();
            
        } else {
            throw new Error('Usuario no autenticado');
        }
        
    } catch (error) {
        console.error('Error inicializando app:', error);
        mostrarNotificacion('Error cargando los datos. Por favor, recarga la página.', 'error');
    }
    
    await cargarProximosVencimientos();
    actualizarTimestamp();
    
    // Ejecutar cada hora para aplicar intereses automáticos
    setInterval(() => {
        aplicarInteresMoraAutomatico();
        aplicarActualizacionMora();
    }, 60 * 60 * 1000);
    
    setTimeout(() => {
        console.log('🔁 Forzando re-renderización final...');
        if (appState.prestamos && appState.prestamos.length > 0) {
            cargarTablaPrestamos();
        }
    }, 100);
}

function configurarEventListeners() {
    const filterFechaInicio = document.getElementById('filter-fecha-inicio');
    const filterFechaFin = document.getElementById('filter-fecha-fin');
    const filterTipo = document.getElementById('filter-tipo');
    const filterEstado = document.getElementById('filter-estado');
    const clearFilters = document.getElementById('clear-filters');
    const exportBtn = document.getElementById('export-btn');
    const pagoPrestamo = document.getElementById('pago-prestamo');

    if (pagoPrestamo) pagoPrestamo.addEventListener('change', function() {
        console.log('Préstamo seleccionado:', this.value);
        actualizarInfoPrestamo(this.value);
    });
    if (filterFechaInicio) filterFechaInicio.addEventListener('change', aplicarFiltros);
    if (filterFechaFin) filterFechaFin.addEventListener('change', aplicarFiltros);
    if (filterTipo) filterTipo.addEventListener('change', aplicarFiltros);
    if (filterEstado) filterEstado.addEventListener('change', aplicarFiltros);
    if (clearFilters) clearFilters.addEventListener('click', limpiarFiltros);
    if (exportBtn) exportBtn.addEventListener('click', exportarDatos);

    document.querySelectorAll('.content-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            cambiarTabContenido(this.dataset.tab);
        });
    });

    const prestamoMonto = document.getElementById('prestamo-monto');
    const prestamoTasa = document.getElementById('prestamo-tasa');
    const prestamoPlazo = document.getElementById('prestamo-plazo');
    const prestamoUnidadTiempo = document.getElementById('prestamo-unidad-tiempo');

    if (prestamoMonto) prestamoMonto.addEventListener('input', calcularCuota);
    if (prestamoTasa) prestamoTasa.addEventListener('input', calcularCuota);
    if (prestamoPlazo) prestamoPlazo.addEventListener('input', calcularCuota);
    if (prestamoUnidadTiempo) prestamoUnidadTiempo.addEventListener('change', calcularCuota);

    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal-overlay')) {
            const modal = e.target.closest('.modal-overlay');
            const tipo = modal.id.replace('Modal', '');
            closeModal(tipo);
        }
    });

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            const modalesAbiertos = document.querySelectorAll('.modal-overlay[style*="display: flex"]');
            if (modalesAbiertos.length > 0) {
                const modal = modalesAbiertos[0];
                const tipo = modal.id.replace('Modal', '');
                closeModal(tipo);
            }
        }
    });
}

function calcularCuota() {
    console.log('🧮 calcularCuota() ejecutándose...');
    
    const montoInput = document.getElementById('prestamo-monto');
    const tasaInput = document.getElementById('prestamo-tasa');
    const plazoInput = document.getElementById('prestamo-plazo');
    const unidadTiempoInput = document.getElementById('prestamo-unidad-tiempo');
    
    const cuotaElement = document.getElementById('cuota-mensual');
    const totalElement = document.getElementById('total-pagar');
    const interesElement = document.getElementById('interes-total');
    
    if (!montoInput || !tasaInput || !plazoInput || !unidadTiempoInput || !cuotaElement || !totalElement || !interesElement) {
        console.error('❌ Faltan elementos HTML para la calculadora');
        return;
    }
    
    const monto = parseFloat(montoInput.value) || 0;
    const tasa = parseFloat(tasaInput.value) || 0;
    const plazo = parseInt(plazoInput.value) || 1;
    const unidadTiempo = unidadTiempoInput.value;
    
    console.log('Valores obtenidos:', { monto, tasa, plazo, unidadTiempo });
    
    if (monto > 0 && tasa > 0 && plazo > 0) {
        let factorTiempo = 1;
        
        switch(unidadTiempo) {
            case 'diario':
                factorTiempo = plazo / 30;
                break;
            case 'semanal':
                factorTiempo = plazo / 4.3;
                break;
            case 'mensual':
                factorTiempo = plazo;
                break;
            case 'bimestral':
                factorTiempo = plazo * 2;
                break;
            case 'trimestral':
                factorTiempo = plazo * 3;
                break;
            case 'semestral':
                factorTiempo = plazo * 6;
                break;
            case 'anual':
                factorTiempo = plazo * 12;
                break;
            default:
                factorTiempo = plazo;
        }
        
        const interesTotal = monto * (tasa / 100) * factorTiempo;
        const totalPagar = monto + interesTotal;
        const cuota = totalPagar / plazo;
        
        console.log('Cálculos realizados:', {
            factorTiempo,
            interesTotal,
            totalPagar,
            cuota
        });
        
        cuotaElement.textContent = cuota.toFixed(2);
        totalElement.textContent = totalPagar.toFixed(2);
        interesElement.textContent = interesTotal.toFixed(2);
        
        console.log('✅ Elementos actualizados correctamente');
        
    } else {
        console.log('⏹️ Valores no válidos, estableciendo a cero');
        cuotaElement.textContent = '0.00';
        totalElement.textContent = '0.00';
        interesElement.textContent = '0.00';
    }
}

// ========== FUNCIONES DE MODALES ==========
function openModal(tipo) {
    const modal = document.getElementById(`${tipo}Modal`);
    if (modal) {
        modal.style.display = 'flex';
        
        if (tipo === 'ahorro' || tipo === 'prestamo' || tipo === 'pago' || tipo === 'cliente') {
            cargarSelectsModal(tipo);
        }
        
        const fechaInput = modal.querySelector('input[type="date"]');
        if (fechaInput && !fechaInput.value) {
            fechaInput.value = new Date().toISOString().split('T')[0];
        }
        
        if (tipo === 'prestamo') {
            console.log('🎯 Modal de préstamo abierto, ejecutando calculadora...');
            setTimeout(calcularCuota, 100);
            cargarOpcionesUnidadTiempo();
        }
    }
}

function cargarOpcionesUnidadTiempo() {
    const selectUnidadTiempo = document.getElementById('prestamo-unidad-tiempo');
    const selectFrecuenciaMora = document.getElementById('prestamo-frecuencia-mora');
    
    if (selectUnidadTiempo) {
        selectUnidadTiempo.innerHTML = '';
        Object.keys(UNIDADES_TIEMPO).forEach(key => {
            const option = document.createElement('option');
            option.value = key;
            option.textContent = UNIDADES_TIEMPO[key].label;
            selectUnidadTiempo.appendChild(option);
        });
        selectUnidadTiempo.value = 'mensual';
    }
    
    if (selectFrecuenciaMora) {
        selectFrecuenciaMora.innerHTML = '';
        Object.keys(UNIDADES_TIEMPO).forEach(key => {
            const option = document.createElement('option');
            option.value = key;
            option.textContent = UNIDADES_TIEMPO[key].label;
            selectFrecuenciaMora.appendChild(option);
        });
        selectFrecuenciaMora.value = 'diario';
    }
}

function closeModal(tipo) {
    const modal = document.getElementById(`${tipo}Modal`);
    if (modal) {
        modal.style.display = 'none';
        const form = document.getElementById(`${tipo}Form`);
        if (form) form.reset();
        if (tipo === 'prestamo') {
            document.getElementById('cuota-mensual').textContent = '0.00';
            document.getElementById('total-pagar').textContent = '0.00';
            document.getElementById('interes-total').textContent = '0.00';
            cargarOpcionesUnidadTiempo();
        }
        if (tipo === 'pago') {
            document.getElementById('pago-cliente-info').textContent = '-';
            document.getElementById('pago-saldo-info').textContent = '0.00';
            document.getElementById('pago-cuota-info').textContent = '0.00';
            document.getElementById('pago-mora-info').textContent = '0.00';
            document.getElementById('pago-cargos-info').textContent = '0.00';
            document.getElementById('pago-total-info').textContent = '0.00';
        }
    }
}

async function cargarSelectsModal(tipo) {
    const selects = {
        'ahorro': 'ahorro-cliente',
        'prestamo': 'prestamo-cliente',
        'pago': 'pago-prestamo',
        'cliente': 'cliente-select'
    };

    const selectId = selects[tipo];
    const select = document.getElementById(selectId);
    
    if (select) {
        select.innerHTML = '<option value="">Seleccionar...</option>';
        
        try {
            if (tipo === 'pago') {
                console.log('Cargando préstamos para pago...');
                
                let prestamosActivos = [];
                
                try {
                    const prestamosResp = await ApiService.get(API_CONFIG.endpoints.prestamosActivos);
                    console.log('Respuesta de préstamos activos:', prestamosResp);
                    
                    if (prestamosResp.success && prestamosResp.prestamos) {
                        prestamosActivos = prestamosResp.prestamos;
                    } else {
                        throw new Error(prestamosResp.message || 'Error cargando préstamos activos');
                    }
                } catch (apiError) {
                    console.warn('⚠️  Error en API, usando datos locales:', apiError);
                    prestamosActivos = appState.prestamos.filter(p => 
                        (p.estado === 'Al día' || p.estado === 'En mora' || p.estado === 'active') && 
                        (p.saldoPendiente > 0)
                    );
                }
                
                console.log('Préstamos activos encontrados:', prestamosActivos);
                
                if (prestamosActivos.length === 0) {
                    const option = document.createElement('option');
                    option.value = "";
                    option.textContent = "No hay préstamos activos";
                    option.disabled = true;
                    select.appendChild(option);
                } else {
                    prestamosActivos.forEach(prestamo => {
                        const option = document.createElement('option');
                        option.value = prestamo.id;
                        option.textContent = `${prestamo.prestamo} - ${prestamo.cliente} (Saldo: $${prestamo.saldoPendiente.toFixed(2)})`;
                        option.dataset.saldo = prestamo.saldoPendiente;
                        option.dataset.cliente = prestamo.cliente;
                        select.appendChild(option);
                    });
                }
            } else if (tipo === 'ahorro' || tipo === 'prestamo') {
                const clientesResp = await ApiService.get(API_CONFIG.endpoints.clientes);
                if (clientesResp.success) {
                    clientesResp.clientes.forEach(cliente => {
                        const option = document.createElement('option');
                        option.value = cliente.id;
                        option.textContent = `${cliente.nombre} (${cliente.identificacion})`;
                        select.appendChild(option);
                    });
                }
            }
        } catch (error) {
            console.error('Error cargando datos para modal:', error);
            cargarSelectsModalLocal(tipo, select);
        }
    }
}

function cargarSelectsModalLocal(tipo, select) {
    if (tipo === 'pago') {
        console.log('Cargando préstamos locales para pago...');
        
        const prestamosActivos = appState.prestamos.filter(p => 
            (p.estado === 'Al día' || p.estado === 'En mora' || p.estado === 'active') && 
            (p.saldoPendiente > 0)
        );
        
        console.log('Préstamos activos encontrados:', prestamosActivos);
        
        if (prestamosActivos.length === 0) {
            const option = document.createElement('option');
            option.value = "";
            option.textContent = "No hay préstamos activos";
            option.disabled = true;
            select.appendChild(option);
        } else {
            prestamosActivos.forEach(prestamo => {
                const option = document.createElement('option');
                option.value = prestamo.id;
                option.textContent = `${prestamo.prestamo} - ${prestamo.cliente} (Saldo: $${prestamo.saldoPendiente.toFixed(2)})`;
                option.dataset.saldo = prestamo.saldoPendiente;
                option.dataset.cliente = prestamo.cliente;
                select.appendChild(option);
            });
        }
    } else if (tipo === 'ahorro' || tipo === 'prestamo') {
        appState.clientes.forEach(cliente => {
            const option = document.createElement('option');
            option.value = cliente.id;
            option.textContent = `${cliente.nombre} (${cliente.identificacion})`;
            select.appendChild(option);
        });
    }
}

// ========== FUNCIONES DE FORMULARIOS ==========
async function registrarAhorro() {
    const form = document.getElementById('ahorroForm');
    if (!form.checkValidity()) {
        mostrarNotificacion('Por favor complete todos los campos requeridos', 'warning');
        return;
    }

    try {
        const ahorroData = {
            clienteId: parseInt(document.getElementById('ahorro-cliente').value),
            monto: parseFloat(document.getElementById('ahorro-monto').value),
            fecha: document.getElementById('ahorro-fecha').value,
            tipo: document.getElementById('ahorro-tipo').value,
            descripcion: document.getElementById('ahorro-descripcion').value
        };

        if (appState.clientId && appState.userId) {
            const result = await ApiService.post(API_CONFIG.endpoints.registrarAhorro, ahorroData);
            if (result.success) {
                await actualizarDatos();
                mostrarNotificacion(result.message, 'success');
            } else {
                mostrarNotificacion(result.message, 'error');
            }
        } else {
            registrarAhorroLocal(ahorroData);
            mostrarNotificacion('Ahorro registrado exitosamente', 'success');
        }

        closeModal('ahorro');
        
    } catch (error) {
        console.error('Error registrando ahorro:', error);
        mostrarNotificacion('Error al registrar ahorro: ' + error.message, 'error');
    }
}

function registrarAhorroLocal(ahorroData) {
    const cliente = appState.clientes.find(c => c.id == ahorroData.clienteId);
    if (!cliente) return;

    const nuevoAhorro = {
        id: Date.now(),
        cuenta: `A-${Date.now().toString().slice(-6)}`,
        cliente: cliente.nombre,
        fechaApertura: ahorroData.fecha,
        saldoActual: ahorroData.monto,
        interesAcumulado: 0,
        estado: 'active'
    };

    appState.ahorros.push(nuevoAhorro);

    appState.movimientos.unshift({
        id: Date.now(),
        fecha: nuevoAhorro.fechaApertura,
        cliente: nuevoAhorro.cliente,
        tipo: 'deposito_ahorro',
        concepto: `Depósito de ahorro - ${ahorroData.tipo}`,
        monto: ahorroData.monto,
        saldo: ahorroData.monto,
        estado: 'completed'
    });

    actualizarUI();
}

async function registrarPrestamo() {
    const form = document.getElementById('prestamoForm');
    if (!form.checkValidity()) {
        mostrarNotificacion('Por favor complete todos los campos requeridos', 'warning');
        return;
    }

    try {
        const prestamoData = {
            clienteId: parseInt(document.getElementById('prestamo-cliente').value),
            monto: parseFloat(document.getElementById('prestamo-monto').value),
            tasaInteres: parseFloat(document.getElementById('prestamo-tasa').value),
            plazo: parseInt(document.getElementById('prestamo-plazo').value),
            unidadTiempo: document.getElementById('prestamo-unidad-tiempo').value,
            tasaMora: parseFloat(document.getElementById('prestamo-tasa-mora').value) || 0,
            frecuenciaMora: document.getElementById('prestamo-frecuencia-mora').value,
            cargosAdicionales: parseFloat(document.getElementById('prestamo-cargos-adicionales').value) || 0,
            fechaDesembolso: document.getElementById('prestamo-fecha').value,
            garantia: document.getElementById('prestamo-garantia').value,
            descripcion: document.getElementById('prestamo-descripcion').value
        };

        console.log('Enviando datos del préstamo:', prestamoData);

        if (appState.clientId && appState.userId) {
            const result = await ApiService.post(API_CONFIG.endpoints.registrarPrestamo, prestamoData);
            if (result.success) {
                await actualizarDatos();
                mostrarNotificacion(result.message, 'success');
            } else {
                mostrarNotificacion(result.message, 'error');
            }
        } else {
            registrarPrestamoLocal(prestamoData);
            mostrarNotificacion('Préstamo registrado exitosamente', 'success');
        }

        closeModal('prestamo');
        
    } catch (error) {
        console.error('Error registrando préstamo:', error);
        mostrarNotificacion('Error al registrar préstamo: ' + error.message, 'error');
    }
}

function registrarPrestamoLocal(prestamoData) {
    const cliente = appState.clientes.find(c => c.id == prestamoData.clienteId);
    if (!cliente) return;

    const nuevoPrestamo = {
        id: Date.now(),
        prestamo: `P-${Date.now().toString().slice(-6)}`,
        cliente: cliente.nombre,
        fechaDesembolso: prestamoData.fechaDesembolso,
        montoOriginal: prestamoData.monto,
        saldoPendiente: prestamoData.monto,
        cuotasPagadas: 0,
        plazoTotal: prestamoData.plazo,
        unidadTiempo: prestamoData.unidadTiempo,
        proximoVencimiento: calcularProximaFecha(prestamoData.fechaDesembolso, prestamoData.unidadTiempo),
        estado: 'Al día',
        tasaInteres: prestamoData.tasaInteres,
        tasaMora: prestamoData.tasaMora,
        frecuenciaMora: prestamoData.frecuenciaMora,
        cargosAdicionales: prestamoData.cargosAdicionales,
        diasMora: 0,
        interesMoraAcumulado: 0
    };

    appState.prestamos.push(nuevoPrestamo);

    appState.movimientos.unshift({
        id: Date.now() + 1,
        fecha: nuevoPrestamo.fechaDesembolso,
        cliente: nuevoPrestamo.cliente,
        tipo: 'desembolso_prestamo',
        concepto: `Desembolso de préstamo`,
        monto: -nuevoPrestamo.montoOriginal,
        saldo: -nuevoPrestamo.montoOriginal,
        estado: 'completed'
    });

    actualizarUI();
}

function calcularProximaFecha(fechaBase, unidadTiempo) {
    const fecha = new Date(fechaBase);
    
    switch(unidadTiempo) {
        case 'diario':
            fecha.setDate(fecha.getDate() + 1);
            break;
        case 'semanal':
            fecha.setDate(fecha.getDate() + 7);
            break;
        case 'mensual':
            fecha.setMonth(fecha.getMonth() + 1);
            break;
        case 'bimestral':
            fecha.setMonth(fecha.getMonth() + 2);
            break;
        case 'trimestral':
            fecha.setMonth(fecha.getMonth() + 3);
            break;
        case 'semestral':
            fecha.setMonth(fecha.getMonth() + 6);
            break;
        case 'anual':
            fecha.setFullYear(fecha.getFullYear() + 1);
            break;
        default:
            fecha.setMonth(fecha.getMonth() + 1);
    }
    
    return fecha.toISOString().split('T')[0];
}

async function registrarPago() {
    const form = document.getElementById('pagoForm');
    if (!form.checkValidity()) {
        mostrarNotificacion('Por favor complete todos los campos requeridos', 'warning');
        return;
    }

    try {
        const prestamoId = parseInt(document.getElementById('pago-prestamo').value);
        const prestamo = appState.prestamos.find(p => p.id == prestamoId);
        
        if (!prestamo) {
            mostrarNotificacion('Préstamo no encontrado', 'error');
            return;
        }

        const montoPago = parseFloat(document.getElementById('pago-monto').value);
        const interesMora = prestamo.interesMoraAcumulado || 0;
        const cargosAdicionales = prestamo.cargosAdicionales || 0;
        
        let montoAplicadoMora = 0;
        let montoAplicadoCargos = 0;
        let montoAplicadoCapital = 0;
        
        if (interesMora > 0) {
            montoAplicadoMora = Math.min(montoPago, interesMora);
        }
        
        const restanteDespuesMora = montoPago - montoAplicadoMora;
        
        if (cargosAdicionales > 0 && restanteDespuesMora > 0) {
            montoAplicadoCargos = Math.min(restanteDespuesMora, cargosAdicionales);
        }
        
        const restanteDespuesCargos = restanteDespuesMora - montoAplicadoCargos;
        
        if (restanteDespuesCargos > 0) {
            montoAplicadoCapital = Math.min(restanteDespuesCargos, prestamo.saldoPendiente);
        }

        const pagoData = {
            prestamoId: prestamoId,
            monto: montoPago,
            fecha: document.getElementById('pago-fecha').value,
            metodo: document.getElementById('pago-metodo').value,
            descripcion: document.getElementById('pago-descripcion').value,
            montoAplicadoMora: montoAplicadoMora,
            montoAplicadoCargos: montoAplicadoCargos,
            montoAplicadoCapital: montoAplicadoCapital
        };

        if (appState.clientId && appState.userId) {
            const result = await ApiService.post(API_CONFIG.endpoints.registrarPago, pagoData);
            if (result.success) {
                await actualizarDatos();
                mostrarNotificacion(result.message, 'success');
            } else {
                mostrarNotificacion(result.message, 'error');
            }
        } else {
            registrarPagoLocal(pagoData, prestamo);
            mostrarNotificacion('Pago registrado exitosamente', 'success');
        }

        closeModal('pago');
        
    } catch (error) {
        console.error('Error registrando pago:', error);
        mostrarNotificacion('Error al registrar pago: ' + error.message, 'error');
    }
}

function registrarPagoLocal(pagoData, prestamo) {
    if (pagoData.montoAplicadoMora > 0) {
        prestamo.interesMoraAcumulado -= pagoData.montoAplicadoMora;
        if (prestamo.interesMoraAcumulado < 0) prestamo.interesMoraAcumulado = 0;
    }
    
    if (pagoData.montoAplicadoCargos > 0) {
        prestamo.cargosAdicionales -= pagoData.montoAplicadoCargos;
        if (prestamo.cargosAdicionales < 0) prestamo.cargosAdicionales = 0;
    }
    
    prestamo.saldoPendiente -= pagoData.montoAplicadoCapital;
    prestamo.cuotasPagadas += 1;
    
    prestamo.proximoVencimiento = calcularProximaFecha(new Date().toISOString().split('T')[0], prestamo.unidadTiempo);
    
    if (prestamo.saldoPendiente <= 0) {
        prestamo.estado = 'Pagado';
        prestamo.interesMoraAcumulado = 0;
        prestamo.diasMora = 0;
        prestamo.cargosAdicionales = 0;
    } else if (prestamo.interesMoraAcumulado <= 0 && prestamo.diasMora <= 0) {
        prestamo.estado = 'Al día';
        prestamo.diasMora = 0;
    }
    
    let concepto = `Pago de préstamo ${prestamo.prestamo}`;
    if (pagoData.montoAplicadoMora > 0) concepto += ' (incl. mora)';
    if (pagoData.montoAplicadoCargos > 0) concepto += ' (incl. cargos)';
    
    appState.movimientos.unshift({
        id: Date.now(),
        fecha: pagoData.fecha,
        cliente: prestamo.cliente,
        tipo: 'pago_prestamo',
        concepto: concepto,
        monto: pagoData.monto,
        saldo: prestamo.saldoPendiente,
        estado: 'completed'
    });

    actualizarUI();
}

// ========== FUNCIONES PARA CLIENTES ==========
async function registrarCliente() {
    const form = document.getElementById('clienteForm');
    if (!form.checkValidity()) {
        mostrarNotificacion('Por favor complete todos los campos requeridos', 'warning');
        return;
    }

    try {
        const clienteData = {
            nombre: document.getElementById('cliente-nombre').value.trim(),
            identificacion: document.getElementById('cliente-identificacion').value.trim(),
            telefono: document.getElementById('cliente-telefono').value.trim(),
            email: document.getElementById('cliente-email').value.trim(),
            direccion: document.getElementById('cliente-direccion').value.trim(),
            informacion_adicional: document.getElementById('cliente-informacion-adicional').value.trim()
        };

        if (clienteData.email && !isValidEmail(clienteData.email)) {
            mostrarNotificacion('Por favor ingrese un email válido', 'warning');
            return;
        }

        const clienteExistente = appState.clientes.find(c => 
            c.identificacion === clienteData.identificacion
        );
        if (clienteExistente) {
            mostrarNotificacion('Ya existe un cliente con esta identificación', 'warning');
            return;
        }

        if (appState.clientId && appState.userId) {
            const result = await ApiService.post(API_CONFIG.endpoints.registrarCliente, {
                nombre: clienteData.nombre,
                identificacion: clienteData.identificacion,
                telefono: clienteData.telefono,
                email: clienteData.email,
                direccion: clienteData.direccion
            });

            if (result.success) {
                await actualizarDatos();
                mostrarNotificacion(result.message, 'success');
            } else {
                mostrarNotificacion(result.message, 'error');
            }
        } else {
            registrarClienteLocal(clienteData);
            mostrarNotificacion('Cliente registrado exitosamente', 'success');
        }

        closeModal('cliente');
        
    } catch (error) {
        console.error('Error registrando cliente:', error);
        mostrarNotificacion('Error al registrar cliente: ' + error.message, 'error');
    }
}

function registrarClienteLocal(clienteData) {
    const nuevoCliente = {
        id: Date.now(),
        nombre: clienteData.nombre,
        identificacion: clienteData.identificacion,
        telefono: clienteData.telefono,
        email: clienteData.email,
        direccion: clienteData.direccion,
        ahorroTotal: 0,
        prestamosActivos: 0,
        estado: 'Activo',
        fecha_registro: new Date().toISOString().split('T')[0]
    };

    appState.clientes.push(nuevoCliente);
    actualizarUI();
    mostrarNotificacion('Cliente agregado exitosamente', 'success');
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function verDetalleCliente(id) {
    const cliente = appState.clientes.find(c => c.id == id);
    if (!cliente) {
        mostrarNotificacion('Cliente no encontrado', 'error');
        return;
    }

    const mensaje = `
        Cliente: ${cliente.nombre}
        Identificación: ${cliente.identificacion}
        Teléfono: ${cliente.telefono || 'No especificado'}
        Email: ${cliente.email || 'No especificado'}
        Dirección: ${cliente.direccion || 'No especificado'}
        Ahorro Total: $${(cliente.ahorroTotal || 0).toFixed(2)}
        Préstamos Activos: ${cliente.prestamosActivos || 0}
        Estado: ${cliente.estado}
    `;

    alert(mensaje);
}

function editarCliente(id) {
    const cliente = appState.clientes.find(c => c.id == id);
    if (!cliente) {
        mostrarNotificacion('Cliente no encontrado', 'error');
        return;
    }

    document.getElementById('cliente-nombre').value = cliente.nombre;
    document.getElementById('cliente-identificacion').value = cliente.identificacion;
    document.getElementById('cliente-telefono').value = cliente.telefono || '';
    document.getElementById('cliente-email').value = cliente.email || '';
    document.getElementById('cliente-direccion').value = cliente.direccion || '';
    document.getElementById('cliente-informacion-adicional').value = cliente.informacion_adicional || '';

    document.getElementById('clienteForm').dataset.editId = id;

    const btnRegistrar = document.querySelector('#clienteModal .btn-primary');
    btnRegistrar.innerHTML = '<i class="fas fa-save"></i> Actualizar Cliente';
    btnRegistrar.setAttribute('onclick', 'actualizarCliente()');

    openModal('cliente');
}

async function actualizarCliente() {
    const form = document.getElementById('clienteForm');
    const clienteId = form.dataset.editId;
    
    if (!form.checkValidity()) {
        mostrarNotificacion('Por favor complete todos los campos requeridos', 'warning');
        return;
    }

    try {
        const clienteData = {
            nombre: document.getElementById('cliente-nombre').value.trim(),
            identificacion: document.getElementById('cliente-identificacion').value.trim(),
            telefono: document.getElementById('cliente-telefono').value.trim(),
            email: document.getElementById('cliente-email').value.trim(),
            direccion: document.getElementById('cliente-direccion').value.trim(),
            informacion_adicional: document.getElementById('cliente-informacion-adicional').value.trim()
        };

        if (appState.clientId && appState.userId) {
            const result = await ApiService.put(`${API_CONFIG.endpoints.clientes}/${clienteId}`, clienteData);
            if (result.success) {
                await cargarDatosIniciales();
                mostrarNotificacion(result.message, 'success');
            } else {
                mostrarNotificacion(result.message, 'error');
            }
        } else {
            actualizarClienteLocal(clienteId, clienteData);
            mostrarNotificacion('Cliente actualizado exitosamente', 'success');
        }

        closeModal('cliente');
        resetFormCliente();
        
    } catch (error) {
        console.error('Error actualizando cliente:', error);
        mostrarNotificacion('Error al actualizar cliente: ' + error.message, 'error');
    }
}

function actualizarClienteLocal(clienteId, clienteData) {
    const index = appState.clientes.findIndex(c => c.id == clienteId);
    if (index !== -1) {
        appState.clientes[index] = {
            ...appState.clientes[index],
            ...clienteData
        };
        actualizarUI();
    }
}

function resetFormCliente() {
    const form = document.getElementById('clienteForm');
    form.reset();
    delete form.dataset.editId;
    
    const btnRegistrar = document.querySelector('#clienteModal .btn-primary');
    btnRegistrar.innerHTML = '<i class="fas fa-save"></i> Registrar Cliente';
    btnRegistrar.setAttribute('onclick', 'registrarCliente()');
}

function eliminarCliente(id) {
    const cliente = appState.clientes.find(c => c.id == id);
    if (!cliente) {
        mostrarNotificacion('Cliente no encontrado', 'error');
        return;
    }

    const tieneAhorros = appState.ahorros.some(a => a.cliente === cliente.nombre);
    const tienePrestamos = appState.prestamos.some(p => p.cliente === cliente.nombre && (p.estado === 'Al día' || p.estado === 'En mora'));

    if (tieneAhorros || tienePrestamos) {
        mostrarNotificacion('No se puede eliminar el cliente porque tiene ahorros o préstamos activos', 'warning');
        return;
    }

    if (confirm(`¿Está seguro de eliminar al cliente "${cliente.nombre}"? Esta acción no se puede deshacer.`)) {
        appState.clientes = appState.clientes.filter(c => c.id != id);
        actualizarUI();
        mostrarNotificacion('Cliente eliminado exitosamente', 'success');
    }
}

// ========== FUNCIONES DE CALCULADORA ==========
function calcularCuotaSugerida(prestamo) {
    if (!prestamo) return 0;
    
    if (prestamo.monthlyPayment) {
        return prestamo.monthlyPayment;
    }
    
    const plazoRestante = (prestamo.plazoTotal || 0) - (prestamo.cuotasPagadas || 0);
    
    if (plazoRestante > 0) {
        return prestamo.saldoPendiente / plazoRestante;
    } else {
        return prestamo.saldoPendiente;
    }
}

function actualizarInfoPrestamo(prestamoId) {
    console.log('Actualizando info para préstamo ID:', prestamoId);
    
    if (!prestamoId) {
        document.getElementById('pago-cliente-info').textContent = '-';
        document.getElementById('pago-saldo-info').textContent = '0.00';
        document.getElementById('pago-cuota-info').textContent = '0.00';
        document.getElementById('pago-mora-info').textContent = '0.00';
        document.getElementById('pago-cargos-info').textContent = '0.00';
        document.getElementById('pago-total-info').textContent = '0.00';
        document.getElementById('pago-monto').value = '';
        return;
    }

    const prestamo = appState.prestamos.find(p => p.id == prestamoId);
    
    if (prestamo) {
        actualizarEstadoPorMora(prestamo);
        
        const interesMora = prestamo.interesMoraAcumulado || 0;
        const cargosAdicionales = prestamo.cargosAdicionales || 0;
        const totalAPagar = prestamo.saldoPendiente + interesMora + cargosAdicionales;
        
        let cuotaSugerida = prestamo.monthlyPayment || prestamo.cuotaMensual;
        
        if (!cuotaSugerida && prestamo.plazoTotal > 0) {
            const plazoRestante = prestamo.plazoTotal - (prestamo.cuotasPagadas || 0);
            if (plazoRestante > 0) {
                cuotaSugerida = totalAPagar / plazoRestante;
            } else {
                cuotaSugerida = totalAPagar;
            }
        }
        
        document.getElementById('pago-cliente-info').textContent = prestamo.cliente;
        document.getElementById('pago-saldo-info').textContent = prestamo.saldoPendiente.toFixed(2);
        document.getElementById('pago-cuota-info').textContent = cuotaSugerida.toFixed(2);
        document.getElementById('pago-mora-info').textContent = interesMora.toFixed(2);
        document.getElementById('pago-cargos-info').textContent = cargosAdicionales.toFixed(2);
        document.getElementById('pago-total-info').textContent = totalAPagar.toFixed(2);
        
        document.getElementById('pago-monto').value = totalAPagar.toFixed(2);
        document.getElementById('pago-monto').max = totalAPagar;
        
        console.log('💰 Información actualizada (con mora y cargos):', {
            cliente: prestamo.cliente,
            saldo: prestamo.saldoPendiente,
            interesMora: interesMora,
            cargosAdicionales: cargosAdicionales,
            totalAPagar: totalAPagar,
            cuotaSugerida: cuotaSugerida,
            estado: prestamo.estado,
            diasMora: prestamo.diasMora
        });
    } else {
        console.error('Préstamo no encontrado con ID:', prestamoId);
        document.getElementById('pago-cliente-info').textContent = 'Préstamo no encontrado';
        document.getElementById('pago-saldo-info').textContent = '0.00';
        document.getElementById('pago-cuota-info').textContent = '0.00';
        document.getElementById('pago-mora-info').textContent = '0.00';
        document.getElementById('pago-cargos-info').textContent = '0.00';
        document.getElementById('pago-total-info').textContent = '0.00';
    }
}

// ========== FUNCIONES DE FILTROS ==========
function aplicarFiltros() {
    appState.filtros = {
        fechaInicio: document.getElementById('filter-fecha-inicio').value,
        fechaFin: document.getElementById('filter-fecha-fin').value,
        tipo: document.getElementById('filter-tipo').value,
        estado: document.getElementById('filter-estado').value
    };

    cargarDatosTab('movimientos');
    actualizarIndicadorFiltros();
}

function limpiarFiltros() {
    document.getElementById('filter-fecha-inicio').value = '';
    document.getElementById('filter-fecha-fin').value = '';
    document.getElementById('filter-tipo').value = '';
    document.getElementById('filter-estado').value = '';
    
    appState.filtros = {
        fechaInicio: '',
        fechaFin: '',
        tipo: '',
        estado: ''
    };

    cargarDatosTab('movimientos');
    document.getElementById('filter-indicator').style.display = 'none';
}

function actualizarIndicadorFiltros() {
    const filtros = appState.filtros;
    const filtrosActivos = [];
    
    if (filtros.fechaInicio) filtrosActivos.push(`Desde: ${filtros.fechaInicio}`);
    if (filtros.fechaFin) filtrosActivos.push(`Hasta: ${filtros.fechaFin}`);
    if (filtros.tipo) filtrosActivos.push(`Tipo: ${filtros.tipo}`);
    if (filtros.estado) filtrosActivos.push(`Estado: ${filtros.estado}`);
    
    const indicator = document.getElementById('filter-indicator');
    const filterText = document.getElementById('filter-text');
    
    if (filtrosActivos.length > 0) {
        filterText.textContent = filtrosActivos.join(' | ');
        indicator.style.display = 'block';
    } else {
        indicator.style.display = 'none';
    }
}

// ========== FUNCIONES DE NAVEGACIÓN ==========
function cambiarTabContenido(tabId) {
    document.querySelectorAll('.content-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    
    const activeTab = document.querySelector(`.content-tab[data-tab="${tabId}"]`);
    if (activeTab) {
        activeTab.classList.add('active');
    }
    
    const activeContent = document.getElementById(`${tabId}-content`);
    if (activeContent) {
        activeContent.classList.add('active');
    }
    
    cargarDatosTab(tabId);
}

async function cargarDatosTab(tabId) {
    try {
        switch(tabId) {
            case 'movimientos':
                if (appState.clientId && appState.userId) {
                    const params = {
                        fecha_inicio: appState.filtros.fechaInicio,
                        fecha_fin: appState.filtros.fechaFin,
                        tipo: appState.filtros.tipo,
                        estado: appState.filtros.estado
                    };
                    const movimientosResp = await ApiService.get(API_CONFIG.endpoints.movimientos, params);
                    if (movimientosResp.success) {
                        appState.movimientos = movimientosResp.movimientos || [];
                    }
                }
                cargarTablaMovimientos();
                break;
                
            case 'ahorros':
                if (appState.clientId && appState.userId) {
                    const ahorrosResp = await ApiService.get(API_CONFIG.endpoints.ahorros);
                    if (ahorrosResp.success) {
                        appState.ahorros = ahorrosResp.ahorros || [];
                    }
                }
                cargarTablaAhorros();
                break;
                
            case 'prestamos':
                if (appState.clientId && appState.userId) {
                    const prestamosResp = await ApiService.get(API_CONFIG.endpoints.prestamos);
                    if (prestamosResp.success) {
                        appState.prestamos = prestamosResp.prestamos || [];
                    }
                }
                cargarTablaPrestamos();
                break;
                
            case 'clientes':
                if (appState.clientId && appState.userId) {
                    const clientesResp = await ApiService.get(API_CONFIG.endpoints.clientes);
                    if (clientesResp.success) {
                        appState.clientes = clientesResp.clientes || [];
                    }
                }
                cargarTablaClientes();
                break;
        }
    } catch (error) {
        console.error(`Error cargando datos para tab ${tabId}:`, error);
        switch(tabId) {
            case 'movimientos': cargarTablaMovimientos(); break;
            case 'ahorros': cargarTablaAhorros(); break;
            case 'prestamos': cargarTablaPrestamos(); break;
            case 'clientes': cargarTablaClientes(); break;
        }
    }
}

// ========== FUNCIONES DE TABLAS ==========
function cargarTablaMovimientos() {
    const tbody = document.getElementById('movimientos-body');
    const counter = document.getElementById('movimientos-counter');
    if (!tbody) return;

    let movimientosFiltrados = [...appState.movimientos];

    if (appState.filtros.fechaInicio) {
        movimientosFiltrados = movimientosFiltrados.filter(m => m.fecha >= appState.filtros.fechaInicio);
    }
    if (appState.filtros.fechaFin) {
        movimientosFiltrados = movimientosFiltrados.filter(m => m.fecha <= appState.filtros.fechaFin);
    }
    if (appState.filtros.tipo) {
        movimientosFiltrados = movimientosFiltrados.filter(m => m.tipo.toLowerCase().includes(appState.filtros.tipo.toLowerCase()));
    }
    if (appState.filtros.estado) {
        movimientosFiltrados = movimientosFiltrados.filter(m => m.estado.toLowerCase().includes(appState.filtros.estado.toLowerCase()));
    }

    if (counter) {
        counter.textContent = `${movimientosFiltrados.length} movimiento${movimientosFiltrados.length !== 1 ? 's' : ''}`;
    }

    tbody.innerHTML = movimientosFiltrados.map(movimiento => `
        <tr>
            <td>${movimiento.fecha}</td>
            <td>${movimiento.cliente}</td>
            <td><span class="badge badge-${getBadgeType(movimiento.tipo)}">${formatearTipoMovimiento(movimiento.tipo)}</span></td>
            <td>${movimiento.concepto}</td>
            <td class="${movimiento.monto >= 0 ? 'positive' : 'negative'}">${movimiento.monto >= 0 ? '+' : ''}$${Math.abs(movimiento.monto).toFixed(2)}</td>
            <td>$${Math.abs(movimiento.saldo || 0).toFixed(2)}</td>
            <td><span class="badge badge-${getBadgeType(movimiento.estado)}">${movimiento.estado}</span></td>
            <td>
                <button class="action-btn" onclick="editarMovimiento(${movimiento.id})" title="Editar">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="action-btn danger" onclick="eliminarMovimiento(${movimiento.id})" title="Eliminar">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');

    if (movimientosFiltrados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center">No hay movimientos</td></tr>';
    }
}

function cargarTablaAhorros() {
    const tbody = document.getElementById('ahorros-body');
    const counter = document.getElementById('ahorros-counter');
    if (!tbody) return;

    if (counter) {
        counter.textContent = `${appState.ahorros.length} cuenta${appState.ahorros.length !== 1 ? 's' : ''}`;
    }

    tbody.innerHTML = appState.ahorros.map(ahorro => `
        <tr>
            <td>${ahorro.cuenta}</td>
            <td>${ahorro.cliente}</td>
            <td>${ahorro.fechaApertura}</td>
            <td>$${(ahorro.saldoActual || 0).toFixed(2)}</td>
            <td>$${(ahorro.interesAcumulado || 0).toFixed(2)}</td>
            <td><span class="badge badge-success">${ahorro.estado}</span></td>
            <td>
                <button class="action-btn" onclick="verDetalleAhorro(${ahorro.id})" title="Ver detalle">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="action-btn" onclick="editarAhorro(${ahorro.id})" title="Editar">
                    <i class="fas fa-edit"></i>
                </button>
            </td>
        </tr>
    `).join('');

    if (appState.ahorros.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">No hay cuentas de ahorro</td></tr>';
    }
}

function forzarCorreccionPlazos() {
    console.log('🛠️  FORZANDO CORRECCIÓN DE PLAZOS...');
    
    let correcciones = 0;
    
    appState.prestamos.forEach(prestamo => {
        if (!prestamo.plazoTotal || prestamo.plazoTotal <= 0) {
            const plazoOriginal = prestamo.plazoTotal;
            
            // Intentar obtener de múltiples fuentes
            prestamo.plazoTotal = 
                parseInt(prestamo.term_months) || 
                parseInt(prestamo.plazo) || 
                12;
            
            console.log('🔧 Préstamo corregido:', {
                loan: prestamo.prestamo,
                plazoOriginal,
                plazoNuevo: prestamo.plazoTotal,
                term_months: prestamo.term_months
            });
            
            correcciones++;
        }
    });
    
    console.log(`✅ Correcciones aplicadas: ${correcciones} préstamos`);
    return correcciones;
}

// Modificar cargarTablaPrestamos para usar el forzado
function cargarTablaPrestamos() {
    console.log('📊 cargarTablaPrestamos() ejecutándose...');
    
    // ✅ FORZAR CORRECCIÓN ANTES DE RENDERIZAR
    const correcciones = forzarCorreccionPlazos();
    if (correcciones > 0) {
        console.warn(`⚠️  Se corrigieron ${correcciones} préstamos sin plazoTotal`);
    }
    const tbody = document.getElementById('prestamos-body');
    const counter = document.getElementById('prestamos-counter');
    
    if (!tbody) {
        console.error('❌ No se encontró el tbody de préstamos');
        return;
    }

    console.log('📊 cargarTablaPrestamos() ejecutándose...');
    console.log('🔍 Estado actual de préstamos:', appState.prestamos);

    if (!appState.prestamos || appState.prestamos.length === 0) {
        console.log('⏳ No hay préstamos para mostrar');
        tbody.innerHTML = '<tr><td colspan="9" class="text-center">No hay préstamos</td></tr>';
        return;
    }

    const prestamosValidos = appState.prestamos.filter(p => 
        p.plazoTotal !== undefined && p.plazoTotal !== null
    );
    
    if (prestamosValidos.length !== appState.prestamos.length) {
        console.warn('⚠️  Algunos préstamos no tienen plazoTotal:', 
            appState.prestamos.filter(p => !p.plazoTotal).map(p => p.prestamo)
        );
    }

    if (counter) {
        counter.textContent = `${prestamosValidos.length} préstamo${prestamosValidos.length !== 1 ? 's' : ''}`;
    }

    tbody.innerHTML = prestamosValidos.map(prestamo => {
        const cuotasPagadas = prestamo.cuotasPagadas || 0;
        const plazoTotal = prestamo.plazoTotal;
        const porcentaje = calcularPorcentajeCuotas(cuotasPagadas, plazoTotal);
        const claseProgreso = obtenerClaseProgreso(porcentaje);
        
        console.log('🎨 Renderizando en tabla:', {
            prestamo: prestamo.prestamo,
            cuotasPagadas,
            plazoTotal,
            porcentaje,
            unidadTiempo: prestamo.unidadTiempo
        });
        
        return `
        <tr>
            <td>${prestamo.prestamo}</td>
            <td>${prestamo.cliente}</td>
            <td>${prestamo.fechaDesembolso}</td>
            <td>$${prestamo.montoOriginal.toFixed(2)}</td>
            <td>
                <strong>$${prestamo.saldoPendiente.toFixed(2)}</strong>
            </td>
            <td>
                <div class="cuotas-progress">
                    <span class="cuotas-text">${cuotasPagadas} de ${plazoTotal} ${prestamo.unidadTiempo || 'meses'}</span>
                    <div class="progress-bar">
                        <div class="progress-fill ${claseProgreso}" style="width: ${porcentaje}%"></div>
                    </div>
                    <div class="cuotas-porcentaje">${porcentaje}%</div>
                </div>
            </td>
            <td>${prestamo.proximoVencimiento || 'N/A'}</td>
            <td><span class="badge badge-${getBadgeType(prestamo.estado)}">${prestamo.estado}</span></td>
            <td>
                <button class="action-btn" onclick="verDetallePrestamo(${prestamo.id})" title="Ver detalle">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="action-btn" onclick="registrarPagoPrestamo(${prestamo.id})" title="Registrar pago">
                    <i class="fas fa-money-check"></i>
                </button>
            </td>
        </tr>
        `;
    }).join('');

    console.log('✅ Tabla de préstamos renderizada correctamente');
}

function calcularPorcentajeCuotas(cuotasPagadas, plazoTotal) {
    if (!plazoTotal || plazoTotal === 0) return 0;
    const porcentaje = Math.min(100, Math.round((cuotasPagadas / plazoTotal) * 100));
    return isNaN(porcentaje) ? 0 : porcentaje;
}

function obtenerClaseProgreso(porcentaje) {
    if (porcentaje < 30) return 'bajo';
    if (porcentaje < 70) return 'medio';
    return 'alto';
}

function cargarTablaClientes() {
    const tbody = document.getElementById('clientes-body');
    const counter = document.getElementById('clientes-counter');
    if (!tbody) return;

    if (counter) {
        counter.textContent = `${appState.clientes.length} cliente${appState.clientes.length !== 1 ? 's' : ''}`;
    }

    tbody.innerHTML = appState.clientes.map(cliente => `
        <tr>
            <td>${cliente.id}</td>
            <td>${cliente.nombre}</td>
            <td>${cliente.identificacion}</td>
            <td>${cliente.telefono || ''}</td>
            <td>${cliente.email || ''}</td>
            <td>$${(cliente.ahorroTotal || 0).toFixed(2)}</td>
            <td>${cliente.prestamosActivos || 0}</td>
            <td><span class="badge badge-success">${cliente.estado}</span></td>
            <td>
                <div class="action-btn-group">
                    <button class="action-btn" onclick="verDetalleCliente(${cliente.id})" title="Ver detalle">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="action-btn" onclick="editarCliente(${cliente.id})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="action-btn danger" onclick="eliminarCliente(${cliente.id})" title="Eliminar">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    if (appState.clientes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center">No hay clientes</td></tr>';
    }
}

// ========== FUNCIONES DE UTILIDAD ==========
function getBadgeType(estado) {
    if (!estado) return 'info';
    
    const estadoLower = estado.toLowerCase();
    if (estadoLower.includes('activo') || estadoLower.includes('completado') || estadoLower.includes('día') || estadoLower.includes('pagado') || estadoLower.includes('success') || estadoLower.includes('completed')) {
        return 'success';
    } else if (estadoLower.includes('mora') || estadoLower.includes('vencido') || estadoLower.includes('error') || estadoLower.includes('cancelled')) {
        return 'danger';
    } else if (estadoLower.includes('pendiente') || estadoLower.includes('proceso') || estadoLower.includes('warning') || estadoLower.includes('pending')) {
        return 'warning';
    }
    return 'info';
}

function formatearTipoMovimiento(tipo) {
    const tipos = {
        'deposito_ahorro': 'Depósito Ahorro',
        'desembolso_prestamo': 'Desembolso Préstamo',
        'pago_prestamo': 'Pago Préstamo',
        'interes': 'Interés',
        'interes_mora': 'Interés por Mora',
        'completed': 'Completado',
        'pending': 'Pendiente'
    };
    return tipos[tipo] || tipo;
}

async function exportarDatos() {
    try {
        const tabActivo = document.querySelector('.content-tab.active');
        if (!tabActivo) return;
        
        const tabId = tabActivo.dataset.tab;
        let datos = [];
        let nombreArchivo = '';
        
        switch(tabId) {
            case 'movimientos':
                datos = appState.movimientos;
                nombreArchivo = 'movimientos';
                break;
            case 'ahorros':
                datos = appState.ahorros;
                nombreArchivo = 'ahorros';
                break;
            case 'prestamos':
                datos = appState.prestamos;
                nombreArchivo = 'prestamos';
                break;
            case 'clientes':
                datos = appState.clientes;
                nombreArchivo = 'clientes';
                break;
            default:
                return;
        }
        
        const csv = convertirACSV(datos);
        descargarCSV(csv, `${nombreArchivo}_${new Date().toISOString().split('T')[0]}.csv`);
        mostrarNotificacion('Datos exportados exitosamente', 'success');
    } catch (error) {
        console.error('Error exportando datos:', error);
        mostrarNotificacion('Error al exportar datos', 'error');
    }
}

function convertirACSV(datos) {
    if (datos.length === 0) return '';
    
    const headers = Object.keys(datos[0]);
    const filas = datos.map(fila => 
        headers.map(header => {
            const value = fila[header];
            return JSON.stringify(value !== undefined ? value : '');
        }).join(',')
    );
    
    return [headers.join(','), ...filas].join('\n');
}

function descargarCSV(csv, filename) {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', filename);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

function generarReporte() {
    try {
        console.log('📊 Iniciando generación de reporte Excel gerencial...');
        
        if (typeof XLSX === 'undefined') {
            mostrarNotificacion('❌ Error: Biblioteca Excel no disponible. Cargue SheetJS primero.', 'error');
            return;
        }
        
        const wb = XLSX.utils.book_new();
        
        // ========== HOJA 1: PORTADA ==========
        const portadaData = generarPortada();
        const wsPortada = XLSX.utils.aoa_to_sheet(portadaData);
        XLSX.utils.book_append_sheet(wb, wsPortada, "Portada");

        // ========== HOJA 2: RESUMEN EJECUTIVO ==========
        const resumenData = generarResumenEjecutivo();
        const wsResumen = XLSX.utils.aoa_to_sheet(resumenData);
        XLSX.utils.book_append_sheet(wb, wsResumen, "Resumen Ejecutivo");

        // ========== HOJA 3: DASHBOARD FINANCIERO ==========
        const dashboardData = generarDashboardFinanciero();
        const wsDashboard = XLSX.utils.aoa_to_sheet(dashboardData);
        XLSX.utils.book_append_sheet(wb, wsDashboard, "Dashboard");

        // ========== HOJA 4: ANÁLISIS DE CARTERA ==========
        const carteraData = generarAnalisisCartera();
        const wsCartera = XLSX.utils.json_to_sheet(carteraData);
        XLSX.utils.book_append_sheet(wb, wsCartera, "Análisis Cartera");

        // ========== HOJA 5: INDICADORES DE GESTIÓN ==========
        const indicadoresData = generarIndicadoresGestion();
        const wsIndicadores = XLSX.utils.aoa_to_sheet(indicadoresData);
        XLSX.utils.book_append_sheet(wb, wsIndicadores, "Indicadores Gestión");

        // ========== HOJA 6: MOVIMIENTOS DETALLADOS ==========
        const movimientosData = generarMovimientosDetallados();
        if (movimientosData.length > 0) {
            const wsMovimientos = XLSX.utils.json_to_sheet(movimientosData);
            XLSX.utils.book_append_sheet(wb, wsMovimientos, "Movimientos");
        }

        // ========== HOJA 7: CLIENTES ==========
        const clientesData = generarDatosClientesCompleto();
        const wsClientes = XLSX.utils.json_to_sheet(clientesData);
        XLSX.utils.book_append_sheet(wb, wsClientes, "Clientes");

        // ========== HOJA 8: PRÉSTAMOS ACTIVOS ==========
        const prestamosData = generarDatosPrestamosCompleto();
        const wsPrestamos = XLSX.utils.json_to_sheet(prestamosData);
        XLSX.utils.book_append_sheet(wb, wsPrestamos, "Préstamos");

        // ========== HOJA 9: AHORROS ==========
        const ahorrosData = generarDatosAhorrosCompleto();
        const wsAhorros = XLSX.utils.json_to_sheet(ahorrosData);
        XLSX.utils.book_append_sheet(wb, wsAhorros, "Ahorros");

        // ========== HOJA 10: ANÁLISIS DE MORA ==========
        const moraData = generarAnalisisMoraCompleto();
        const wsMora = XLSX.utils.json_to_sheet(moraData.detalle);
        XLSX.utils.book_append_sheet(wb, wsMora, "Análisis Mora");

        // ========== GENERAR ARCHIVO EXCEL ==========
        const fecha = new Date();
        const nombreArchivo = `Informe_Gerencial_Financiero_${fecha.getFullYear()}${(fecha.getMonth()+1).toString().padStart(2,'0')}${fecha.getDate().toString().padStart(2,'0')}.xlsx`;
        
        XLSX.writeFile(wb, nombreArchivo);
        
        mostrarNotificacion('✅ Informe gerencial Excel generado exitosamente', 'success');
        
    } catch (error) {
        console.error('❌ Error generando reporte Excel:', error);
        mostrarNotificacion('❌ Error al generar reporte Excel: ' + error.message, 'error');
    }
}

// ========== FUNCIONES DE GENERACIÓN DE DATOS ==========

function generarPortada() {
    const fecha = new Date();
    return [
        ['INFORME GERENCIAL FINANCIERO'],
        ['SISTEMA DE GESTIÓN FINANCIERA'],
        [''],
        ['Fecha de Generación:', fecha.toLocaleDateString('es-ES', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        })],
        ['Hora:', fecha.toLocaleTimeString('es-ES')],
        [''],
        ['RESUMEN EJECUTIVO'],
        ['Este informe contiene análisis detallado de:'],
        ['• Cartera de préstamos y estado de mora'],
        ['• Flujo de movimientos financieros'],
        ['• Indicadores de gestión y rentabilidad'],
        ['• Análisis de clientes y segmentación'],
        ['• Proyecciones y recomendaciones'],
        [''],
        ['CONFIDENCIAL - USO INTERNO']
    ];
}

function generarResumenEjecutivo() {
    const totalAhorros = appState.ahorros.reduce((sum, a) => sum + (a.saldoActual || 0), 0);
    const totalPrestamos = appState.prestamos
        .filter(p => p.estado !== 'Pagado')
        .reduce((sum, p) => sum + (p.saldoPendiente || 0), 0);
    
    const prestamosActivos = appState.prestamos.filter(p => 
        p.estado === 'Al día' || p.estado === 'active' || p.estado === 'Al dia' || p.estado === 'En mora'
    ).length;
    
    const prestamosMora = appState.prestamos.filter(p => p.estado === 'En mora').length;
    const porcentajeMora = prestamosActivos > 0 ? (prestamosMora / prestamosActivos * 100).toFixed(2) : 0;

    const moraTotal = appState.prestamos
        .filter(p => p.estado === 'En mora')
        .reduce((sum, p) => sum + (p.interesMoraAcumulado || 0), 0);

    const hoy = new Date();
    const mesActual = hoy.toISOString().substring(0, 7);
    
    // Cálculo de ingresos
    const ingresosPrestamos = appState.movimientos
        .filter(m => m.tipo === 'pago_prestamo' && m.fecha && m.fecha.startsWith(mesActual))
        .reduce((sum, m) => sum + (m.monto || 0), 0);

    const ingresosIntereses = appState.movimientos
        .filter(m => m.tipo === 'interes' && m.fecha && m.fecha.startsWith(mesActual))
        .reduce((sum, m) => sum + (m.monto || 0), 0);

    const totalClientes = appState.clientes.length;
    const clientesConAhorro = new Set(appState.ahorros.map(a => a.cliente)).size;
    const clientesConPrestamo = new Set(appState.prestamos.map(p => p.cliente)).size;

    return [
        ['RESUMEN EJECUTIVO - INDICADORES CLAVE'],
        [''],
        ['SEGMENTO', 'INDICADOR', 'VALOR', 'ANÁLISIS'],
        ['CARTERA', 'Total Ahorros', `$${totalAhorros.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, totalAhorros > 0 ? 'Fondo activo' : 'Sin fondos'],
        ['CARTERA', 'Cartera Préstamos', `$${totalPrestamos.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Capital en circulación'],
        ['CARTERA', 'Préstamos Activos', prestamosActivos, 'Operaciones vigentes'],
        ['RIESGO', 'Préstamos en Mora', prestamosMora, `${porcentajeMora}% de cartera`],
        ['RIESGO', 'Mora Acumulada', `$${moraTotal.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Intereses por cobrar'],
        ['INGRESOS', 'Ingresos Préstamos', `$${ingresosPrestamos.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Del mes actual'],
        ['INGRESOS', 'Ingresos Intereses', `$${ingresosIntereses.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Del mes actual'],
        ['CLIENTES', 'Total Clientes', totalClientes, 'Base de clientes'],
        ['CLIENTES', 'Clientes con Ahorro', clientesConAhorro, `${((clientesConAhorro/totalClientes)*100).toFixed(1)}% penetración`],
        ['CLIENTES', 'Clientes con Préstamo', clientesConPrestamo, `${((clientesConPrestamo/totalClientes)*100).toFixed(1)}% penetración`],
        [''],
        ['ANÁLISIS DE SALUD FINANCIERA'],
        ['INDICADOR', 'VALOR', 'INTERPRETACIÓN'],
        ['Ratio de Mora', `${porcentajeMora}%`, porcentajeMora < 5 ? 'EXCELENTE' : porcentajeMora < 10 ? 'ACEPTABLE' : 'CRÍTICO'],
        ['Cobertura Ahorros/Préstamos', totalPrestamos > 0 ? `${(totalAhorros/totalPrestamos*100).toFixed(1)}%` : 'N/A', totalAhorros >= totalPrestamos ? 'SALUDABLE' : 'ATENCIÓN'],
        ['Ingresos Totales Mes', `$${(ingresosPrestamos + ingresosIntereses).toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Flujo mensual']
    ];
}

function generarDashboardFinanciero() {
    const totalAhorros = appState.ahorros.reduce((sum, a) => sum + (a.saldoActual || 0), 0);
    const totalPrestamos = appState.prestamos
        .filter(p => p.estado !== 'Pagado')
        .reduce((sum, p) => sum + (p.saldoPendiente || 0), 0);
    
    const prestamosPorEstado = appState.prestamos.reduce((acc, p) => {
        const estado = p.estado;
        acc[estado] = (acc[estado] || 0) + 1;
        return acc;
    }, {});

    const hoy = new Date();
    const ultimos30Dias = new Date(hoy.getTime() - 30 * 24 * 60 * 60 * 1000);
    const movimientosRecientes = appState.movimientos.filter(m => 
        new Date(m.fecha) >= ultimos30Dias
    ).length;

    return [
        ['DASHBOARD FINANCIERO - VISIÓN GENERAL'],
        [''],
        ['INDICADORES DE VOLUMEN', '', ''],
        ['Total Ahorros Administrados:', `$${totalAhorros.toLocaleString('es-ES', {minimumFractionDigits: 2})}`],
        ['Cartera de Préstamos:', `$${totalPrestamos.toLocaleString('es-ES', {minimumFractionDigits: 2})}`],
        ['Movimientos (30 días):', movimientosRecientes],
        [''],
        ['DISTRIBUCIÓN DE PRÉSTAMOS POR ESTADO', '', ''],
        ...Object.entries(prestamosPorEstado).map(([estado, cantidad]) => [
            estado, cantidad, `${((cantidad/appState.prestamos.length)*100).toFixed(1)}%`
        ]),
        [''],
        ['ANÁLISIS DE LIQUIDEZ', '', ''],
        ['Ratio Ahorros/Préstamos:', totalPrestamos > 0 ? (totalAhorros/totalPrestamos).toFixed(2) : 'N/A'],
        ['Disponibilidad Inmediata:', `$${totalAhorros.toLocaleString('es-ES', {minimumFractionDigits: 2})}`],
        ['Compromisos Pendientes:', `$${totalPrestamos.toLocaleString('es-ES', {minimumFractionDigits: 2})}`]
    ];
}

function generarAnalisisCartera() {
    return appState.prestamos.map(prestamo => {
        const diasMora = prestamo.diasMora || 0;
        const riesgo = diasMora === 0 ? 'BAJO' : 
                      diasMora <= 15 ? 'MEDIO' : 
                      diasMora <= 30 ? 'ALTO' : 'CRÍTICO';
        
        const porcentajePagado = prestamo.plazoTotal > 0 ? 
            (prestamo.cuotasPagadas / prestamo.plazoTotal) * 100 : 0;

        return {
            'PRÉSTAMO': prestamo.prestamo,
            'CLIENTE': prestamo.cliente,
            'MONTO ORIGINAL': prestamo.montoOriginal || 0,
            'SALDO PENDIENTE': prestamo.saldoPendiente || 0,
            'CUOTAS PAGADAS': prestamo.cuotasPagadas || 0,
            'TOTAL CUOTAS': prestamo.plazoTotal || 0,
            '% PAGADO': `${porcentajePagado.toFixed(1)}%`,
            'PRÓXIMO VENCIMIENTO': prestamo.proximoVencimiento || 'N/A',
            'DÍAS MORA': diasMora,
            'INTERÉS MORA': prestamo.interesMoraAcumulado || 0,
            'TASA INTERÉS': `${(prestamo.tasaInteres || 0).toFixed(2)}%`,
            'NIVEL RIESGO': riesgo,
            'ESTADO': prestamo.estado
        };
    });
}

function generarIndicadoresGestion() {
    const totalAhorros = appState.ahorros.reduce((sum, a) => sum + (a.saldoActual || 0), 0);
    const totalPrestamos = appState.prestamos
        .filter(p => p.estado !== 'Pagado')
        .reduce((sum, p) => sum + (p.saldoPendiente || 0), 0);
    
    const prestamosActivos = appState.prestamos.filter(p => 
        p.estado === 'Al día' || p.estado === 'active' || p.estado === 'Al dia' || p.estado === 'En mora'
    ).length;
    
    const prestamosMora = appState.prestamos.filter(p => p.estado === 'En mora').length;
    const porcentajeMora = prestamosActivos > 0 ? (prestamosMora / prestamosActivos * 100) : 0;

    const hoy = new Date();
    const mesActual = hoy.toISOString().substring(0, 7);
    const ingresosMes = appState.movimientos
        .filter(m => m.tipo === 'pago_prestamo' && m.fecha && m.fecha.startsWith(mesActual))
        .reduce((sum, m) => sum + (m.monto || 0), 0);

    // Calcular eficiencia de cobranza
    const prestamosAlDia = prestamosActivos - prestamosMora;
    const eficienciaCobranza = prestamosActivos > 0 ? (prestamosAlDia / prestamosActivos * 100) : 100;

    return [
        ['INDICADORES DE GESTIÓN Y DESEMPEÑO'],
        [''],
        ['CATEGORÍA', 'INDICADOR', 'VALOR', 'META', 'DESVIACIÓN'],
        ['CARTERA', 'Tamaño Cartera', `$${totalPrestamos.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Creciente', 'N/A'],
        ['CARTERA', 'Crecimiento Ahorros', `$${totalAhorros.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Creciente', 'N/A'],
        ['RIESGO', 'Tasa de Mora', `${porcentajeMora.toFixed(2)}%`, '< 5%', porcentajeMora > 5 ? 'ALTA' : 'OK'],
        ['RIESGO', 'Eficiencia Cobranza', `${eficienciaCobranza.toFixed(2)}%`, '> 95%', eficienciaCobranza < 95 ? 'BAJA' : 'OK'],
        ['INGRESOS', 'Flujo Mensual', `$${ingresosMes.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Creciente', 'N/A'],
        ['OPERACIÓN', 'Préstamos Activos', prestamosActivos, 'Creciente', 'N/A'],
        ['OPERACIÓN', 'Clientes Atendidos', appState.clientes.length, 'Creciente', 'N/A'],
        [''],
        ['ANÁLISIS DE RENTABILIDAD'],
        ['CONCEPTO', 'VALOR', 'OBSERVACIONES'],
        ['Margen Financiero', 'Por calcular', 'Requiere costos operativos'],
        ['ROA (Return on Assets)', 'Por calcular', 'Eficiencia uso activos'],
        ['ROE (Return on Equity)', 'Por calcular', 'Rentabilidad sobre capital']
    ];
}

function generarMovimientosDetallados() {
    return appState.movimientos.map(movimiento => ({
        'FECHA': movimiento.fecha,
        'CLIENTE': movimiento.cliente,
        'CONCEPTO': movimiento.concepto,
        'TIPO': formatearTipoMovimiento(movimiento.tipo),
        'MONTO': movimiento.monto || 0,
        'SALDO': movimiento.saldo || 0,
        'ESTADO': movimiento.estado,
        'ID MOVIMIENTO': movimiento.id
    }));
}

function generarDatosClientesCompleto() {
    return appState.clientes.map(cliente => {
        const ahorrosCliente = appState.ahorros
            .filter(a => a.cliente === cliente.nombre)
            .reduce((sum, a) => sum + (a.saldoActual || 0), 0);
            
        const prestamosCliente = appState.prestamos
            .filter(p => p.cliente === cliente.nombre && p.estado !== 'Pagado')
            .reduce((sum, p) => sum + (p.saldoPendiente || 0), 0);

        const prestamosMoraCliente = appState.prestamos
            .filter(p => p.cliente === cliente.nombre && p.estado === 'En mora')
            .length;

        const saldoNeto = ahorrosCliente - prestamosCliente;
        const clasificacionRiesgo = saldoNeto >= 0 ? 'BAJO' : 
                                   prestamosMoraCliente > 0 ? 'ALTO' : 'MEDIO';

        return {
            'ID CLIENTE': cliente.id,
            'NOMBRE': cliente.nombre,
            'IDENTIFICACIÓN': cliente.identificacion,
            'TELÉFONO': cliente.telefono || 'N/A',
            'EMAIL': cliente.email || 'N/A',
            'TOTAL AHORROS': ahorrosCliente,
            'TOTAL PRÉSTAMOS': prestamosCliente,
            'SALDO NETO': saldoNeto,
            'PRÉSTAMOS MORA': prestamosMoraCliente,
            'CLASIFICACIÓN RIESGO': clasificacionRiesgo,
            'ESTADO': cliente.estado,
            'VALORACIÓN': saldoNeto >= 0 ? 'CLIENTE VALIOSO' : 'REQUIERE ATENCIÓN'
        };
    });
}

function generarDatosPrestamosCompleto() {
    return appState.prestamos.map(prestamo => {
        const porcentajePagado = prestamo.plazoTotal > 0 ? 
            (prestamo.cuotasPagadas / prestamo.plazoTotal) * 100 : 0;

        return {
            'NÚMERO PRÉSTAMO': prestamo.prestamo,
            'CLIENTE': prestamo.cliente,
            'FECHA DESEMBOLSO': prestamo.fechaDesembolso,
            'MONTO ORIGINAL': prestamo.montoOriginal || 0,
            'SALDO PENDIENTE': prestamo.saldoPendiente || 0,
            'CUOTAS PAGADAS': prestamo.cuotasPagadas || 0,
            'TOTAL CUOTAS': prestamo.plazoTotal || 0,
            '% PAGADO': `${porcentajePagado.toFixed(1)}%`,
            'PRÓXIMO VENCIMIENTO': prestamo.proximoVencimiento || 'N/A',
            'TASA INTERÉS': `${(prestamo.tasaInteres || 0).toFixed(2)}%`,
            'DÍAS MORA': prestamo.diasMora || 0,
            'INTERÉS MORA': prestamo.interesMoraAcumulado || 0,
            'TASA MORA': `${((prestamo.tasaMora || CONFIG_MORA.tasaMoraDiaria) * 100).toFixed(3)}%`,
            'CARGO ADICIONALES': prestamo.cargosAdicionales || 0,
            'TOTAL A PAGAR': (prestamo.saldoPendiente || 0) + (prestamo.interesMoraAcumulado || 0) + (prestamo.cargosAdicionales || 0),
            'ESTADO': prestamo.estado,
            'UNIDAD TIEMPO': prestamo.unidadTiempo || 'mensual'
        };
    });
}

function generarDatosAhorrosCompleto() {
    return appState.ahorros.map(ahorro => ({
        'NÚMERO CUENTA': ahorro.cuenta,
        'CLIENTE': ahorro.cliente,
        'FECHA APERTURA': ahorro.fechaApertura,
        'TIPO CUENTA': ahorro.tipo || 'Voluntario',
        'SALDO ACTUAL': ahorro.saldoActual || 0,
        'INTERÉS ACUMULADO': ahorro.interesAcumulado || 0,
        'SALDO TOTAL': (ahorro.saldoActual || 0) + (ahorro.interesAcumulado || 0),
        'TASA INTERÉS': ahorro.tasaInteres ? `${ahorro.tasaInteres}%` : 'N/A',
        'ESTADO': ahorro.estado,
        'DÍAS ACTIVO': Math.floor((new Date() - new Date(ahorro.fechaApertura)) / (1000 * 60 * 60 * 24))
    }));
}

function generarAnalisisMoraCompleto() {
    const prestamosEnMora = appState.prestamos.filter(p => p.estado === 'En mora');
    
    const detalle = prestamosEnMora.map(prestamo => {
        const moraDiaria = prestamo.saldoPendiente * (prestamo.tasaMora || CONFIG_MORA.tasaMoraDiaria);
        const proyeccion7Dias = moraDiaria * 7;
        const proyeccion30Dias = moraDiaria * 30;

        return {
            'PRÉSTAMO': prestamo.prestamo,
            'CLIENTE': prestamo.cliente,
            'SALDO PENDIENTE': prestamo.saldoPendiente || 0,
            'DÍAS MORA': prestamo.diasMora || 0,
            'INTERÉS MORA ACUMULADO': prestamo.interesMoraAcumulado || 0,
            'TASA MORA DIARIA': `${((prestamo.tasaMora || CONFIG_MORA.tasaMoraDiaria) * 100).toFixed(3)}%`,
            'MORA DIARIA': moraDiaria,
            'PROYECCIÓN 7 DÍAS': proyeccion7Dias,
            'PROYECCIÓN 30 DÍAS': proyeccion30Dias,
            'ÚLTIMO VENCIMIENTO': prestamo.proximoVencimiento || 'N/A',
            'PRIORIDAD': prestamo.diasMora > 30 ? 'ALTA' : prestamo.diasMora > 15 ? 'MEDIA' : 'BAJA'
        };
    });

    const totalMora = prestamosEnMora.reduce((sum, p) => sum + (p.interesMoraAcumulado || 0), 0);
    const promedioDiasMora = prestamosEnMora.length > 0 ? 
        prestamosEnMora.reduce((sum, p) => sum + (p.diasMora || 0), 0) / prestamosEnMora.length : 0;

    return {
        detalle,
        resumen: {
            totalMora,
            cantidadPrestamosMora: prestamosEnMora.length,
            promedioDiasMora: Math.round(promedioDiasMora),
            moraMasAntigua: Math.max(...prestamosEnMora.map(p => p.diasMora || 0))
        }
    };
}

// ========== FUNCIONES PARA HOJA DE CÁLCULO DE CAPITAL E INTERÉS ==========

function generarHojaCalculoCapitalInteres() {
    try {
        console.log('📊 Generando hoja de cálculo de capital e interés...');
        
        if (typeof XLSX === 'undefined') {
            mostrarNotificacion('❌ Error: Biblioteca Excel no disponible', 'error');
            return;
        }
        
        const wb = XLSX.utils.book_new();
        const fechaActual = new Date();
        const fechaFormato = fechaActual.toISOString().split('T')[0];
        
        // ========== HOJA 1: RESUMEN POR CLIENTE ==========
        const resumenClientes = calcularResumenPorCliente();
        const wsResumen = XLSX.utils.json_to_sheet(resumenClientes);
        XLSX.utils.book_append_sheet(wb, wsResumen, "Resumen Clientes");
        
        // ========== HOJA 2: DETALLE DE AHORROS POR CLIENTE ==========
        const detalleAhorros = generarDetalleAhorrosPorCliente();
        const wsAhorros = XLSX.utils.json_to_sheet(detalleAhorros);
        XLSX.utils.book_append_sheet(wb, wsAhorros, "Detalle Ahorros");
        
        // ========== HOJA 3: DETALLE DE PRÉSTAMOS DESEMBOLSADOS ==========
        const detallePrestamos = generarDetallePrestamosDesembolsados();
        const wsPrestamos = XLSX.utils.json_to_sheet(detallePrestamos);
        XLSX.utils.book_append_sheet(wb, wsPrestamos, "Préstamos Desembolsados");
        
        // ========== HOJA 4: INTERESES GENERADOS ==========
        const detalleIntereses = generarDetalleInteresesGenerados();
        const wsIntereses = XLSX.utils.json_to_sheet(detalleIntereses);
        XLSX.utils.book_append_sheet(wb, wsIntereses, "Intereses Generados");
        
        // ========== HOJA 5: CALCULO DE CAPITAL E INTERÉS ==========
        const calculoCapitalInteres = generarCalculoCapitalInteres();
        const wsCalculo = XLSX.utils.json_to_sheet(calculoCapitalInteres);
        XLSX.utils.book_append_sheet(wb, wsCalculo, "Cálculo Capital/Interés");
        
        // ========== HOJA 6: RESUMEN GENERAL ==========
        const resumenGeneral = generarResumenGeneral();
        const wsGeneral = XLSX.utils.aoa_to_sheet(resumenGeneral);
        XLSX.utils.book_append_sheet(wb, wsGeneral, "Resumen General");
        
        // Generar archivo
        const nombreArchivo = `Calculo_Capital_Interes_${fechaFormato}.xlsx`;
        XLSX.writeFile(wb, nombreArchivo);
        
        mostrarNotificacion('✅ Hoja de cálculo generada exitosamente', 'success');
        
    } catch (error) {
        console.error('❌ Error generando hoja de cálculo:', error);
        mostrarNotificacion('❌ Error al generar hoja de cálculo: ' + error.message, 'error');
    }
}

function calcularResumenPorCliente() {
    const resumen = {};
    
    // Inicializar resumen para cada cliente
    appState.clientes.forEach(cliente => {
        resumen[cliente.id] = {
            'ID CLIENTE': cliente.id,
            'NOMBRE': cliente.nombre,
            'IDENTIFICACIÓN': cliente.identificacion,
            'TOTAL AHORRADO': 0,
            'TOTAL PRESTAMOS DESEMBOLSADOS': 0,
            'SALDO PRESTAMOS PENDIENTE': 0,
            'INTERESES GENERADOS': 0,
            'INTERESES MORA': 0,
            'SALDO NETO': 0,
            'FECHA ÚLTIMO MOVIMIENTO': ''
        };
    });
    
    // Calcular ahorros por cliente
    appState.ahorros.forEach(ahorro => {
        const cliente = appState.clientes.find(c => c.nombre === ahorro.cliente);
        if (cliente && resumen[cliente.id]) {
            resumen[cliente.id]['TOTAL AHORRADO'] += ahorro.saldoActual || 0;
        }
    });
    
    // Calcular préstamos desembolsados y saldos pendientes
    appState.prestamos.forEach(prestamo => {
        const cliente = appState.clientes.find(c => c.nombre === prestamo.cliente);
        if (cliente && resumen[cliente.id]) {
            resumen[cliente.id]['TOTAL PRESTAMOS DESEMBOLSADOS'] += prestamo.montoOriginal || 0;
            resumen[cliente.id]['SALDO PRESTAMOS PENDIENTE'] += prestamo.saldoPendiente || 0;
            resumen[cliente.id]['INTERESES MORA'] += prestamo.interesMoraAcumulado || 0;
        }
    });
    
    // Calcular intereses generados (de movimientos)
    appState.movimientos.forEach(movimiento => {
        if (movimiento.tipo === 'interes' || movimiento.tipo === 'pago_prestamo') {
            const cliente = appState.clientes.find(c => c.nombre === movimiento.cliente);
            if (cliente && resumen[cliente.id]) {
                // Estimar que el 30% del pago es interés (esto es una estimación)
                if (movimiento.tipo === 'pago_prestamo' && movimiento.monto > 0) {
                    resumen[cliente.id]['INTERESES GENERADOS'] += movimiento.monto * 0.3;
                } else if (movimiento.tipo === 'interes') {
                    resumen[cliente.id]['INTERESES GENERADOS'] += movimiento.monto || 0;
                }
                
                // Actualizar fecha último movimiento
                if (movimiento.fecha > (resumen[cliente.id]['FECHA ÚLTIMO MOVIMIENTO'] || '')) {
                    resumen[cliente.id]['FECHA ÚLTIMO MOVIMIENTO'] = movimiento.fecha;
                }
            }
        }
    });
    
    // Calcular saldo neto
    Object.keys(resumen).forEach(clienteId => {
        const item = resumen[clienteId];
        item['SALDO NETO'] = item['TOTAL AHORRADO'] - item['SALDO PRESTAMOS PENDIENTE'];
    });
    
    return Object.values(resumen);
}

function generarDetalleAhorrosPorCliente() {
    return appState.ahorros.map(ahorro => {
        const cliente = appState.clientes.find(c => c.nombre === ahorro.cliente);
        return {
            'ID CLIENTE': cliente ? cliente.id : 'N/A',
            'CLIENTE': ahorro.cliente,
            'CUENTA': ahorro.cuenta,
            'FECHA APERTURA': ahorro.fechaApertura,
            'SALDO INICIAL': ahorro.saldoInicial || ahorro.saldoActual || 0,
            'SALDO ACTUAL': ahorro.saldoActual || 0,
            'INTERESES ACUMULADOS': ahorro.interesAcumulado || 0,
            'TASA INTERÉS': ahorro.tasaInteres ? `${ahorro.tasaInteres}%` : 'N/A',
            'DÍAS ACTIVO': Math.floor((new Date() - new Date(ahorro.fechaApertura)) / (1000 * 60 * 60 * 24)),
            'ESTADO': ahorro.estado
        };
    });
}

function generarDetallePrestamosDesembolsados() {
    return appState.prestamos.map(prestamo => {
        const cliente = appState.clientes.find(c => c.nombre === prestamo.cliente);
        return {
            'PRÉSTAMO': prestamo.prestamo,
            'ID CLIENTE': cliente ? cliente.id : 'N/A',
            'CLIENTE': prestamo.cliente,
            'FECHA DESEMBOLSO': prestamo.fechaDesembolso,
            'MONTO DESEMBOLSADO': prestamo.montoOriginal || 0,
            'SALDO CAPITAL': prestamo.saldoPendiente || 0,
            'INTERESES PAGADOS': (prestamo.montoOriginal || 0) - (prestamo.saldoPendiente || 0),
            'TASA INTERÉS': `${(prestamo.tasaInteres || 0).toFixed(2)}%`,
            'PLAZO': `${prestamo.plazoTotal || 0} ${prestamo.unidadTiempo || 'meses'}`,
            'CUOTAS PAGADAS': prestamo.cuotasPagadas || 0,
            'CUOTAS PENDIENTES': (prestamo.plazoTotal || 0) - (prestamo.cuotasPagadas || 0),
            'ESTADO': prestamo.estado
        };
    });
}

function generarDetalleInteresesGenerados() {
    // Filtrar movimientos de interés
    const movimientosInteres = appState.movimientos.filter(m => 
        m.tipo === 'interes' || m.tipo === 'interes_mora' || m.tipo === 'pago_prestamo'
    );
    
    return movimientosInteres.map(movimiento => {
        // Para pagos de préstamos, estimar el interés
        let interesCalculado = movimiento.monto || 0;
        let tipoInteres = movimiento.tipo;
        
        if (movimiento.tipo === 'pago_prestamo') {
            // Estimación: 30% del pago es interés
            interesCalculado = movimiento.monto * 0.3;
            tipoInteres = 'interes_prestamo_estimado';
        }
        
        return {
            'FECHA': movimiento.fecha,
            'CLIENTE': movimiento.cliente,
            'CONCEPTO': movimiento.concepto,
            'TIPO INTERÉS': tipoInteres,
            'MONTO INTERÉS': interesCalculado,
            'MONTO TOTAL': movimiento.monto || 0,
            'SALDO POSTERIOR': movimiento.saldo || 0,
            'ESTADO': movimiento.estado
        };
    });
}

function generarCalculoCapitalInteres() {
    const calculos = [];
    
    appState.prestamos.forEach(prestamo => {
        const cliente = appState.clientes.find(c => c.nombre === prestamo.cliente);
        
        // Calcular interés total del préstamo
        const interesTotalEsperado = prestamo.montoOriginal * (prestamo.tasaInteres / 100) * (prestamo.plazoTotal / 12);
        
        // Calcular interés pagado hasta ahora
        const capitalPagado = prestamo.montoOriginal - prestamo.saldoPendiente;
        const interesPagadoEstimado = capitalPagado * (prestamo.tasaInteres / 100);
        
        // Calcular interés pendiente
        const interesPendiente = interesTotalEsperado - interesPagadoEstimado;
        
        calculos.push({
            'PRÉSTAMO': prestamo.prestamo,
            'ID CLIENTE': cliente ? cliente.id : 'N/A',
            'CLIENTE': prestamo.cliente,
            'CAPITAL INICIAL': prestamo.montoOriginal,
            'CAPITAL PAGADO': capitalPagado,
            'CAPITAL PENDIENTE': prestamo.saldoPendiente,
            'TASA INTERÉS ANUAL': `${prestamo.tasaInteres}%`,
            'INTERÉS TOTAL ESPERADO': interesTotalEsperado,
            'INTERÉS PAGADO ESTIMADO': interesPagadoEstimado,
            'INTERÉS PENDIENTE': interesPendiente,
            'INTERÉS MORA ACUMULADO': prestamo.interesMoraAcumulado || 0,
            'TOTAL A PAGAR': prestamo.saldoPendiente + interesPendiente + (prestamo.interesMoraAcumulado || 0),
            'PRÓXIMO VENCIMIENTO': prestamo.proximoVencimiento || 'N/A'
        });
    });
    
    return calculos;
}

function generarResumenGeneral() {
    const totalAhorrado = appState.ahorros.reduce((sum, a) => sum + (a.saldoActual || 0), 0);
    const totalPrestamosDesembolsados = appState.prestamos.reduce((sum, p) => sum + (p.montoOriginal || 0), 0);
    const totalSaldoPendiente = appState.prestamos.reduce((sum, p) => sum + (p.saldoPendiente || 0), 0);
    const totalInteresMora = appState.prestamos.reduce((sum, p) => sum + (p.interesMoraAcumulado || 0), 0);
    
    const hoy = new Date();
    const mesActual = hoy.toISOString().substring(0, 7);
    const ingresosMes = appState.movimientos
        .filter(m => m.tipo === 'pago_prestamo' && m.fecha && m.fecha.startsWith(mesActual))
        .reduce((sum, m) => sum + (m.monto || 0), 0);
    
    return [
        ['RESUMEN GENERAL DEL SISTEMA'],
        [''],
        ['CONCEPTO', 'VALOR', 'OBSERVACIONES'],
        ['Total Ahorrado por Clientes', `$${totalAhorrado.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Suma de todos los ahorros'],
        ['Total Préstamos Desembolsados', `$${totalPrestamosDesembolsados.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Histórico de desembolsos'],
        ['Saldo de Préstamos Pendiente', `$${totalSaldoPendiente.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Capital por cobrar'],
        ['Intereses por Mora Acumulados', `$${totalInteresMora.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Intereses generados por mora'],
        ['Ingresos del Mes Actual', `$${ingresosMes.toLocaleString('es-ES', {minimumFractionDigits: 2})}`, 'Pagos recibidos este mes'],
        ['Número Total de Clientes', appState.clientes.length, 'Clientes registrados'],
        ['Préstamos Activos', appState.prestamos.filter(p => p.estado !== 'Pagado').length, 'Préstamos vigentes'],
        ['Cuentas de Ahorro Activas', appState.ahorros.length, 'Cuentas activas'],
        [''],
        ['FECHA DE GENERACIÓN', new Date().toLocaleDateString('es-ES')],
        ['HORA DE GENERACIÓN', new Date().toLocaleTimeString('es-ES')]
    ];
}

// ========== FUNCIÓN PARA MOSTRAR RESUMEN FINANCIERO ==========
function mostrarResumenFinanciero() {
    console.log('📊 RESUMEN FINANCIERO COMPLETO');
    console.log('==============================');
    
    // Total ahorrado por cliente
    console.log('\n💰 AHORROS POR CLIENTE:');
    appState.clientes.forEach(cliente => {
        const ahorrosCliente = appState.ahorros
            .filter(a => a.cliente === cliente.nombre)
            .reduce((sum, a) => sum + (a.saldoActual || 0), 0);
        
        console.log(`   ${cliente.nombre}: $${ahorrosCliente.toFixed(2)}`);
    });
    
    // Total préstamos desembolsados
    console.log('\n🏦 PRÉSTAMOS DESEMBOLSADOS:');
    const totalDesembolsado = appState.prestamos.reduce((sum, p) => sum + (p.montoOriginal || 0), 0);
    console.log(`   Total: $${totalDesembolsado.toFixed(2)}`);
    
    // Intereses generados
    console.log('\n💵 INTERESES GENERADOS:');
    const interesPrestamos = appState.prestamos.reduce((sum, p) => {
        const interesTotal = p.montoOriginal * (p.tasaInteres / 100) * (p.plazoTotal / 12);
        return sum + (interesTotal || 0);
    }, 0);
    
    const interesMora = appState.prestamos.reduce((sum, p) => sum + (p.interesMoraAcumulado || 0), 0);
    
    console.log(`   Intereses de préstamos: $${interesPrestamos.toFixed(2)}`);
    console.log(`   Intereses por mora: $${interesMora.toFixed(2)}`);
    console.log(`   Total intereses: $${(interesPrestamos + interesMora).toFixed(2)}`);
    
    // Resumen general
    console.log('\n📈 RESUMEN GENERAL:');
    console.log(`   Clientes: ${appState.clientes.length}`);
    console.log(`   Cuentas de ahorro: ${appState.ahorros.length}`);
    console.log(`   Préstamos activos: ${appState.prestamos.filter(p => p.estado !== 'Pagado').length}`);
    console.log(`   Movimientos registrados: ${appState.movimientos.length}`);
}

function actualizarUI() {
    console.log('🎯 Actualizando interfaz de usuario...');
    
    if (!appState.prestamos || appState.prestamos.length === 0) {
        console.log('⏳ Préstamos no disponibles, esperando...');
        return;
    }
    
    console.log('📊 Datos disponibles para UI:');
    console.log('   - Préstamos:', appState.prestamos.length);
    console.log('   - Primer préstamo:', {
        prestamo: appState.prestamos[0].prestamo,
        cuotasPagadas: appState.prestamos[0].cuotasPagadas,
        plazoTotal: appState.prestamos[0].plazoTotal
    });
    
    const kpisLocales = calcularKPILocales();
    actualizarKPI(kpisLocales);
    
    cargarTablaMovimientos();
    cargarTablaAhorros();
    cargarTablaPrestamos();
    cargarTablaClientes();
    
    actualizarTimestamp();
    
    console.log('✅ UI actualizada correctamente');
}

function actualizarTimestamp() {
    const now = new Date();
    appState.lastUpdate = now;
    const lastUpdateElement = document.getElementById('last-update');
    if (lastUpdateElement) {
        lastUpdateElement.textContent = `Última actualización: ${now.toLocaleTimeString()}`;
    }
}

function mostrarNotificacion(mensaje, tipo = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${tipo}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span class="notification-message">${mensaje}</span>
            <button class="notification-close" onclick="this.parentElement.parentElement.remove()">&times;</button>
        </div>
    `;
    
    if (!document.querySelector('#notification-styles')) {
        const styles = document.createElement('style');
        styles.id = 'notification-styles';
        styles.textContent = `
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 15px 20px;
                border-radius: 5px;
                color: white;
                z-index: 10000;
                min-width: 300px;
                box-shadow: 0 4px 6px rgba(0,0,0,0.1);
                animation: slideIn 0.3s ease-out;
            }
            .notification-success { background-color: #28a745; }
            .notification-error { background-color: #dc3545; }
            .notification-info { background-color: #17a2b8; }
            .notification-warning { background-color: #ffc107; color: #212529; }
            .notification-content {
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .notification-close {
                background: none;
                border: none;
                color: inherit;
                font-size: 18px;
                cursor: pointer;
                margin-left: 10px;
            }
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(styles);
    }
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

// ========== FUNCIONES DE ACCIONES ==========
function editarMovimiento(id) {
    alert(`Editando movimiento #${id}`);
}

function eliminarMovimiento(id) {
    if (confirm('¿Está seguro de eliminar este movimiento?')) {
        appState.movimientos = appState.movimientos.filter(m => m.id !== id);
        actualizarUI();
        mostrarNotificacion('Movimiento eliminado', 'success');
    }
}

function verDetalleAhorro(id) {
    alert(`Viendo detalle de ahorro #${id}`);
}

function editarAhorro(id) {
    alert(`Editando ahorro #${id}`);
}

function verDetallePrestamo(id) {
    alert(`Viendo detalle de préstamo #${id}`);
}

function registrarPagoPrestamo(id) {
    openModal('pago');
    document.getElementById('pago-prestamo').value = id;
    actualizarInfoPrestamo(id);
}

// ========== FUNCIONES ADICIONALES ==========
async function cargarProximosVencimientos() {
    try {
        const vencimientosContainer = document.getElementById('proximos-vencimientos');
        if (!vencimientosContainer) {
            console.log('❌ Contenedor de vencimientos no encontrado');
            return;
        }

        let vencimientos = [];
        
        if (appState.clientId && appState.userId) {
            try {
                const response = await ApiService.get(API_CONFIG.endpoints.proximosVencimientos);
                if (response.success) {
                    vencimientos = response.vencimientos || [];
                    console.log('✅ Vencimientos cargados desde API:', vencimientos.length);
                }
            } catch (error) {
                console.log('⚠️  Endpoint de vencimientos no disponible, usando datos locales');
                vencimientos = appState.prestamos
                    .filter(p => p.estado === 'Al día' || p.estado === 'active' || p.estado === 'Al dia')
                    .slice(0, 5)
                    .map(p => ({
                        fecha: p.proximoVencimiento,
                        prestamo: p.prestamo,
                        cliente: p.cliente
                    }));
            }
        }

        if (vencimientos.length === 0) {
            vencimientosContainer.innerHTML = `
                <div class="reminder-item">
                    <div class="reminder-text">No hay vencimientos próximos</div>
                </div>
            `;
            return;
        }

        vencimientosContainer.innerHTML = vencimientos.map(vencimiento => `
            <div class="reminder-item">
                <div class="reminder-date">${formatearFechaCorta(vencimiento.fecha)}</div>
                <div class="reminder-text">${vencimiento.prestamo} - ${vencimiento.cliente}</div>
            </div>
        `).join('');

    } catch (error) {
        console.error('Error cargando vencimientos:', error);
        const vencimientosContainer = document.getElementById('proximos-vencimientos');
        if (vencimientosContainer) {
            vencimientosContainer.innerHTML = `
                <div class="reminder-item">
                    <div class="reminder-text">Error cargando vencimientos</div>
                </div>
            `;
        }
    }
}

function formatearFechaCorta(fechaString) {
    if (!fechaString) return 'N/A';
    const fecha = new Date(fechaString);
    return fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

async function actualizarDatos() {
    try {
        mostrarNotificacion('🔄 Actualizando datos...', 'info');
        await cargarDatosIniciales();
        await cargarProximosVencimientos();
        mostrarNotificacion('✅ Datos actualizados correctamente', 'success');
    } catch (error) {
        console.error('Error actualizando datos:', error);
        mostrarNotificacion('❌ Error al actualizar datos', 'error');
    }
}

function clearAllFilters() {
    limpiarFiltros();
}

async function forzarActualizacionCompleta() {
    console.log('🔄 FORZANDO ACTUALIZACIÓN COMPLETA...');
    
    try {
        appState.prestamos = [];
        appState.movimientos = [];
        appState.ahorros = [];
        appState.clientes = [];
        
        await cargarDatosIniciales();
        
        setTimeout(() => {
            verificarEstadoCompleto();
        }, 1000);
        
    } catch (error) {
        console.error('❌ Error forzando actualización:', error);
    }
}

function verificarEstadoCompleto() {
    console.log('🔍 VERIFICACIÓN COMPLETA DEL ESTADO DE LA APLICACIÓN');
    console.log('📊 appState.prestamos:', appState.prestamos);
    
    if (appState.prestamos && appState.prestamos.length > 0) {
        console.log('📋 DETALLE DE PRÉSTAMOS EN APPSTATE:');
        appState.prestamos.forEach((prestamo, index) => {
            console.log(`   ${index + 1}. ${prestamo.prestamo}:`);
            console.log(`      - Cuotas: ${prestamo.cuotasPagadas} de ${prestamo.plazoTotal}`);
            console.log(`      - Estado: ${prestamo.estado}`);
            console.log(`      - Mora: ${prestamo.diasMora} días, $${prestamo.interesMoraAcumulado}`);
            console.log(`      - ¿Plazo correcto?: ${prestamo.plazoTotal && prestamo.plazoTotal > 0 ? '✅' : '❌'}`);
        });
    }
    
    const tbody = document.getElementById('prestamos-body');
    if (tbody) {
        console.log('📋 CONTENIDO ACTUAL DE LA TABLA:');
        const rows = tbody.querySelectorAll('tr');
        rows.forEach((row, index) => {
            const cuotasText = row.querySelector('.cuotas-text');
            if (cuotasText) {
                console.log(`   Fila ${index + 1}: ${cuotasText.textContent}`);
            }
        });
    }
    
    console.log('🔚 FIN DE VERIFICACIÓN');
}

console.log('✅ finanzas.js cargado correctamente con todas las mejoras implementadas');
