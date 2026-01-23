// Estado global de la aplicación
let appState = {
    clientId: null,
    userId: null,
    isAdmin: false,
    movimientos: [],
    ahorros: [],
    prestamos: [],
    clientes: [],
    retiros: [], // NUEVO: Para almacenar retiros de ahorros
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
        userInfo: '/user-info',
        retirarAhorro: '/ahorros/retirar', // NUEVO ENDPOINT
        registrarRetiro: '/retiros/registrar' // ENDPOINT ALTERNATIVO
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

// ========== UTILIDADES PARA API ==========

const ApiService = {
    async get(endpoint, params = {}) {
        try {
            const url = new URL(`${API_CONFIG.baseUrl}${endpoint}`, window.location.origin);
            Object.keys(params).forEach(key => {
                if (params[key]) {
                    url.searchParams.append(key, params[key]);
                }
            });
            
            console.log(`📤 GET a ${url.toString()}`);
            
            const response = await fetch(url, {
                headers: this.getAuthHeaders(),
                credentials: 'same-origin'
            });
            
            console.log(`📥 Respuesta de ${endpoint}:`, response.status, response.statusText);
            
            if (!response.ok) {
                let errorMessage = `Error ${response.status}: ${response.statusText}`;
                try {
                    const errorData = await response.json();
                    console.error('Error detallado del servidor:', errorData);
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch (e) {
                    const text = await response.text();
                    console.error('Error text:', text);
                    errorMessage = text || errorMessage;
                }
                throw new Error(errorMessage);
            }
            return await response.json();
        } catch (error) {
            console.error(`Error en GET ${endpoint}:`, error);
            throw error;
        }
    },

    async post(endpoint, data) {
        try {
            console.log(`📤 POST a ${endpoint}:`, data);
            
            const response = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, {
                method: 'POST',
                headers: this.getAuthHeaders(),
                body: JSON.stringify(data),
                credentials: 'same-origin'
            });
            
            console.log(`📥 Respuesta de ${endpoint}:`, response.status, response.statusText);
            
            if (!response.ok) {
                let errorMessage = `Error ${response.status}: ${response.statusText}`;
                try {
                    const errorData = await response.json();
                    console.error('Error detallado del servidor:', errorData);
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch (e) {
                    const text = await response.text();
                    console.error('Error text:', text);
                    errorMessage = text || errorMessage;
                }
                throw new Error(errorMessage);
            }
            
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
            
            if (!response.ok) {
                let errorMessage = `Error ${response.status}: ${response.statusText}`;
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch (e) {
                    const text = await response.text();
                    errorMessage = text || errorMessage;
                }
                throw new Error(errorMessage);
            }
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

// ========== FUNCIÓN DE TRANSFORMACIÓN DE PRÉSTAMOS ==========

function transformarCamposPrestamo(prestamo) {
    console.log('🔄 TRANSFORMANDO PRÉSTAMO desde BD:', {
        id: prestamo.id,
        loan_number: prestamo.loan_number,
        term_months: prestamo.term_months,
        unidad_tiempo: prestamo.unidad_tiempo
    });

    const prestamoTransformado = {
        id: prestamo.id,
        prestamo: prestamo.loan_number || `P-${prestamo.id}`,
        
        cliente: (() => {
            if (prestamo.cliente) return prestamo.cliente;
            if (appState.clientes && appState.clientes.length > 0) {
                const clienteEncontrado = appState.clientes.find(c => c.id == prestamo.customer_id);
                return clienteEncontrado ? clienteEncontrado.nombre : `Cliente ${prestamo.customer_id}`;
            }
            return `Cliente ${prestamo.customer_id}`;
        })(),
        
        fechaDesembolso: prestamo.disbursement_date,
        proximoVencimiento: prestamo.next_due_date,
        fechaUltimoPago: prestamo.fecha_ultimo_pago,
        
        montoOriginal: parseFloat(prestamo.original_amount) || 0,
        saldoPendiente: parseFloat(prestamo.outstanding_balance) || 0,
        tasaInteres: parseFloat(prestamo.interest_rate) || 0,
        monthlyPayment: parseFloat(prestamo.monthly_payment) || 0,
        
        plazoTotal: (() => {
            const plazo = parseInt(prestamo.term_months);
            return (plazo && plazo > 0) ? plazo : 12;
        })(),
        cuotasPagadas: parseInt(prestamo.cuotas_pagadas) || 0,
        
        tasaMora: parseFloat(prestamo.tasa_mora) || 0,
        cargosAdicionales: parseFloat(prestamo.cargos_adicionales) || 0,
        unidadTiempo: prestamo.unidad_tiempo || 'mensual',
        frecuenciaMora: prestamo.frecuencia_mora || 'diario',
        diasMora: parseInt(prestamo.dias_mora) || 0,
        interesMoraAcumulado: parseFloat(prestamo.interes_mora_acumulado) || 0,
        
        estado: prestamo.status || 'active'
    };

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

// ========== FUNCIONES DE CÁLCULO DE MORA ==========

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

function calcularInteresMora(prestamo, fechaActual = new Date()) {
    if (!prestamo.proximoVencimiento) return 0;
    
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento, fechaActual);
    
    if (diasMora <= 0) return prestamo.interesMoraAcumulado || 0;
    
    const tasaMora = prestamo.tasaMora || CONFIG_MORA.tasaMoraDiaria;
    const interesMora = prestamo.saldoPendiente * tasaMora * diasMora;
    
    return Math.max(prestamo.interesMoraAcumulado || 0, interesMora);
}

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
        }

        try {
            const prestamosResp = await ApiService.get(API_CONFIG.endpoints.prestamos);
            if (prestamosResp && prestamosResp.success) {
                console.log('📋 Datos crudos de préstamos recibidos:', prestamosResp.prestamos);
                appState.prestamos = (prestamosResp.prestamos || []).map(transformarCamposPrestamo);
                console.log('✅ Préstamos transformados:', appState.prestamos.length);
                
                if (appState.prestamos.length === 0 && appState.clientes.length > 0) {
                    console.log('📝 No hay préstamos, se pueden inicializar datos de prueba');
                }
            } else {
                throw new Error(prestamosResp?.message || 'Respuesta inválida');
            }
        } catch (prestamosError) {
            console.error('❌ Error cargando préstamos:', prestamosError);
            appState.prestamos = [];
        }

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
        }

        actualizarUI();
        
    } catch (error) {
        console.error('❌ Error inesperado en cargarDatosIndividuales:', error);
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

// ========== INICIALIZACIÓN Y CONFIGURACIÓN ==========

async function probarConexionAPI() {
    try {
        console.log('🔍 Probando conexión con la API...');
        
        const testResponse = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.userInfo}`, {
            method: 'GET',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' }
        });
        
        console.log('📡 Estado de conexión:', testResponse.status, testResponse.statusText);
        
        if (testResponse.ok) {
            const data = await testResponse.json();
            console.log('✅ API funcionando:', data);
            return { success: true, data };
        } else {
            console.error('❌ API no disponible:', testResponse.status);
            return { 
                success: false, 
                error: `API retornó ${testResponse.status}: ${testResponse.statusText}` 
            };
        }
    } catch (error) {
        console.error('❌ Error de conexión:', error);
        return { success: false, error: error.message };
    }
}

document.addEventListener('DOMContentLoaded', function() {
    inicializarApp();
    configurarEventListeners();
    agregarBotonDiagnostico();
});

async function inicializarApp() {
    try {
        const conexion = await probarConexionAPI();
        if (!conexion.success) {
            console.warn('⚠️  API no disponible, usando modo local');
            mostrarNotificacion('Modo local activado - API no disponible', 'warning');
        }
        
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
        } else {
            throw new Error('Usuario no autenticado');
        }
        
    } catch (error) {
        console.error('Error inicializando app:', error);
        mostrarNotificacion('Error cargando los datos. Por favor, recarga la página.', 'error');
    }
    
    await cargarProximosVencimientos();
    actualizarTimestamp();
    setInterval(aplicarActualizacionMora, 60 * 60 * 1000);
    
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
    const prestamoCargos = document.getElementById('prestamo-cargos-adicionales');

    if (prestamoMonto) prestamoMonto.addEventListener('input', calcularCuota);
    if (prestamoTasa) prestamoTasa.addEventListener('input', calcularCuota);
    if (prestamoPlazo) prestamoPlazo.addEventListener('input', calcularCuota);
    if (prestamoUnidadTiempo) prestamoUnidadTiempo.addEventListener('change', calcularCuota);
    if (prestamoCargos) prestamoCargos.addEventListener('input', calcularCuota);

    // NUEVO: Event listeners para retiro
    const retiroMonto = document.getElementById('retiro-monto');
    const retiroCuenta = document.getElementById('retiro-cuenta');
    
    if (retiroMonto) {
        retiroMonto.addEventListener('input', function() {
            const saldoDisponible = parseFloat(document.getElementById('retiro-saldo-disponible').textContent) || 0;
            const monto = parseFloat(this.value) || 0;
            
            if (monto > saldoDisponible) {
                this.style.borderColor = '#dc3545';
                mostrarNotificacion(`El monto excede el saldo disponible ($${saldoDisponible.toFixed(2)})`, 'warning', 3000);
            } else {
                this.style.borderColor = '';
            }
        });
    }
    
    if (retiroCuenta) {
        retiroCuenta.addEventListener('change', function() {
            const selectedOption = this.options[this.selectedIndex];
            if (selectedOption.dataset.saldo) {
                const saldo = parseFloat(selectedOption.dataset.saldo);
                document.getElementById('retiro-saldo-disponible').textContent = saldo.toFixed(2);
                document.getElementById('retiro-monto').max = saldo;
                document.getElementById('retiro-monto').placeholder = `Máximo: $${saldo.toFixed(2)}`;
            }
        });
    }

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

// ========== FUNCIONES DE CALCULADORA DE PRÉSTAMOS ==========

function calcularCuota() {
    console.log('🧮 calcularCuota() ejecutándose...');
    
    const montoInput = document.getElementById('prestamo-monto');
    const tasaInput = document.getElementById('prestamo-tasa');
    const plazoInput = document.getElementById('prestamo-plazo');
    const unidadTiempoInput = document.getElementById('prestamo-unidad-tiempo');
    const cargosInput = document.getElementById('prestamo-cargos-adicionales');
    
    const cuotaElement = document.getElementById('cuota-mensual');
    const totalElement = document.getElementById('total-pagar');
    const interesElement = document.getElementById('interes-total');
    const cargosElement = document.getElementById('cargos-total');
    
    if (!montoInput || !tasaInput || !plazoInput || !unidadTiempoInput || !cuotaElement || !totalElement || !interesElement) {
        console.error('❌ Faltan elementos HTML para la calculadora');
        return;
    }
    
    const monto = parseFloat(montoInput.value) || 0;
    const tasa = parseFloat(tasaInput.value) || 0;
    const plazo = parseInt(plazoInput.value) || 1;
    const unidadTiempo = unidadTiempoInput.value;
    const cargos = parseFloat(cargosInput?.value) || 0;
    
    console.log('Valores obtenidos:', { monto, tasa, plazo, unidadTiempo, cargos });
    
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
        const totalPagar = monto + interesTotal + cargos;
        const cuota = totalPagar / plazo;
        
        console.log('Cálculos realizados:', {
            factorTiempo,
            interesTotal,
            cargos,
            totalPagar,
            cuota
        });
        
        cuotaElement.textContent = cuota.toFixed(2);
        totalElement.textContent = totalPagar.toFixed(2);
        interesElement.textContent = interesTotal.toFixed(2);
        
        if (cargosElement) {
            cargosElement.textContent = cargos.toFixed(2);
        }
        
        console.log('✅ Elementos actualizados correctamente');
        
    } else {
        console.log('⏹️ Valores no válidos, estableciendo a cero');
        cuotaElement.textContent = '0.00';
        totalElement.textContent = '0.00';
        interesElement.textContent = '0.00';
        if (cargosElement) {
            cargosElement.textContent = '0.00';
        }
    }
}

function calcularCuotaSugerida(prestamo) {
    if (!prestamo) return 0;
    
    if (prestamo.monthlyPayment) {
        return prestamo.monthlyPayment;
    }
    
    const plazoRestante = (prestamo.plazoTotal || 0) - (prestamo.cuotasPagadas || 0);
    
    if (plazoRestante > 0) {
        const interesMora = prestamo.interesMoraAcumulado || 0;
        const cargosAdicionales = prestamo.cargosAdicionales || 0;
        const totalAPagar = prestamo.saldoPendiente + interesMora + cargosAdicionales;
        return totalAPagar / plazoRestante;
    } else {
        const interesMora = prestamo.interesMoraAcumulado || 0;
        const cargosAdicionales = prestamo.cargosAdicionales || 0;
        return prestamo.saldoPendiente + interesMora + cargosAdicionales;
    }
}

// ========== FUNCIONES DE MODALES ==========

function openModal(tipo) {
    const modal = document.getElementById(`${tipo}Modal`);
    if (modal) {
        modal.style.display = 'flex';
        
        if (tipo === 'ahorro' || tipo === 'prestamo' || tipo === 'pago' || tipo === 'cliente') {
            cargarSelectsModal(tipo);
        } else if (tipo === 'retiro') {
            cargarModalRetiro();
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
        
        if (tipo === 'retiro') {
            document.getElementById('retiro-saldo-disponible').textContent = '0.00';
            document.getElementById('retiro-monto').value = '';
            document.getElementById('retiro-motivo').value = 'Necesidad personal';
            document.getElementById('retiro-descripcion').value = 'Retiro de fondos de cuenta de ahorro';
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
        if (tipo === 'retiro') {
            document.getElementById('retiro-saldo-disponible').textContent = '0.00';
            document.getElementById('retiro-monto').value = '';
            document.getElementById('retiro-motivo').value = 'Necesidad personal';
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

// ========== FUNCIÓN PARA CARGAR MODAL DE RETIRO ==========

function cargarModalRetiro() {
    const selectCuenta = document.getElementById('retiro-cuenta');
    const selectCliente = document.getElementById('retiro-cliente');
    
    if (!selectCuenta || !selectCliente) return;
    
    selectCuenta.innerHTML = '<option value="">Seleccionar cuenta...</option>';
    selectCliente.innerHTML = '<option value="">Seleccionar cliente...</option>';
    
    const clientesConAhorro = new Set();
    const cuentasActivas = appState.ahorros.filter(a => a.estado === 'active' && a.saldoActual > 0);
    
    if (cuentasActivas.length === 0) {
        const option = document.createElement('option');
        option.value = "";
        option.textContent = "No hay cuentas con saldo disponible";
        option.disabled = true;
        selectCuenta.appendChild(option);
        return;
    }
    
    cuentasActivas.forEach(ahorro => {
        clientesConAhorro.add(ahorro.cliente);
        
        const optionCuenta = document.createElement('option');
        optionCuenta.value = ahorro.id;
        optionCuenta.textContent = `${ahorro.cuenta} - ${ahorro.cliente} (Saldo: $${ahorro.saldoActual.toFixed(2)})`;
        optionCuenta.dataset.cliente = ahorro.cliente;
        optionCuenta.dataset.saldo = ahorro.saldoActual;
        selectCuenta.appendChild(optionCuenta);
    });
    
    appState.clientes.forEach(cliente => {
        if (clientesConAhorro.has(cliente.nombre)) {
            const optionCliente = document.createElement('option');
            optionCliente.value = cliente.id;
            optionCliente.textContent = `${cliente.nombre} (${cliente.identificacion})`;
            selectCliente.appendChild(optionCliente);
        }
    });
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
        tipo: ahorroData.tipo,
        estado: 'active'
    };

    appState.ahorros.push(nuevoAhorro);

    appState.movimientos.unshift({
        id: Date.now(),
        fecha: nuevoAhorro.fechaApertura,
        cliente: nuevoAhorro.cliente,
        tipo: 'deposito_ahorro',
        concepto: `Depósito de ahorro - ${ahorroData.tipo}: ${ahorroData.descripcion}`,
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
            cliente_id: parseInt(document.getElementById('prestamo-cliente').value),
            monto: parseFloat(document.getElementById('prestamo-monto').value),
            tasa_interes: parseFloat(document.getElementById('prestamo-tasa').value),
            plazo: parseInt(document.getElementById('prestamo-plazo').value),
            unidad_tiempo: document.getElementById('prestamo-unidad-tiempo').value,
            tasa_mora: parseFloat(document.getElementById('prestamo-tasa-mora').value) || 0,
            frecuencia_mora: document.getElementById('prestamo-frecuencia-mora').value,
            cargos_adicionales: parseFloat(document.getElementById('prestamo-cargos-adicionales').value) || 0,
            fecha_desembolso: document.getElementById('prestamo-fecha').value,
            garantia: document.getElementById('prestamo-garantia').value,
            descripcion: document.getElementById('prestamo-descripcion').value
        };

        console.log('📋 Datos del préstamo a enviar:', prestamoData);

        if (!prestamoData.cliente_id || prestamoData.cliente_id <= 0) {
            mostrarNotificacion('Debe seleccionar un cliente válido', 'error');
            return;
        }
        
        if (prestamoData.monto <= 0) {
            mostrarNotificacion('El monto debe ser mayor a 0', 'error');
            return;
        }
        
        if (prestamoData.tasa_interes <= 0) {
            mostrarNotificacion('La tasa de interés debe ser mayor a 0', 'error');
            return;
        }
        
        if (prestamoData.plazo <= 0) {
            mostrarNotificacion('El plazo debe ser mayor a 0', 'error');
            return;
        }

        const cliente = appState.clientes.find(c => c.id == prestamoData.cliente_id);
        if (!cliente) {
            mostrarNotificacion('Cliente no encontrado en la base de datos', 'error');
            return;
        }

        const dataParaEnviar = {
            ...prestamoData,
            client_id: appState.clientId,
            user_id: appState.userId,
            cliente_nombre: cliente.nombre,
            estado: 'active',
            created_at: new Date().toISOString()
        };

        console.log('📤 Enviando datos completos:', dataParaEnviar);

        if (appState.clientId && appState.userId) {
            try {
                const result = await ApiService.post(API_CONFIG.endpoints.registrarPrestamo, dataParaEnviar);
                console.log('✅ Respuesta del servidor:', result);
                
                if (result.success) {
                    await actualizarDatos();
                    mostrarNotificacion(result.message || 'Préstamo registrado exitosamente', 'success');
                } else {
                    mostrarNotificacion(result.message || 'Error al registrar préstamo', 'error');
                }
            } catch (apiError) {
                console.error('❌ Error en API, intentando registro local:', apiError);
                registrarPrestamoLocal(prestamoData);
                mostrarNotificacion('Préstamo registrado localmente (API no disponible)', 'warning');
            }
        } else {
            registrarPrestamoLocal(prestamoData);
            mostrarNotificacion('Préstamo registrado exitosamente', 'success');
        }

        closeModal('prestamo');
        
    } catch (error) {
        console.error('❌ Error general registrando préstamo:', error);
        mostrarNotificacion('Error al registrar préstamo: ' + error.message, 'error');
        
        try {
            console.log('🔄 Intentando registro local como fallback...');
            const prestamoData = {
                cliente_id: parseInt(document.getElementById('prestamo-cliente').value),
                monto: parseFloat(document.getElementById('prestamo-monto').value),
                tasa_interes: parseFloat(document.getElementById('prestamo-tasa').value),
                plazo: parseInt(document.getElementById('prestamo-plazo').value),
                unidad_tiempo: document.getElementById('prestamo-unidad-tiempo').value,
                tasa_mora: parseFloat(document.getElementById('prestamo-tasa-mora').value) || 0,
                frecuencia_mora: document.getElementById('prestamo-frecuencia-mora').value,
                cargos_adicionales: parseFloat(document.getElementById('prestamo-cargos-adicionales').value) || 0,
                fecha_desembolso: document.getElementById('prestamo-fecha').value,
                garantia: document.getElementById('prestamo-garantia').value,
                descripcion: document.getElementById('prestamo-descripcion').value
            };
            
            if (prestamoData.cliente_id) {
                registrarPrestamoLocal(prestamoData);
                mostrarNotificacion('Préstamo registrado localmente debido a error en servidor', 'warning');
                closeModal('prestamo');
            }
        } catch (localError) {
            console.error('❌ Error en registro local:', localError);
        }
    }
}

function registrarPrestamoLocal(prestamoData) {
    const cliente = appState.clientes.find(c => c.id == prestamoData.cliente_id);
    if (!cliente) {
        mostrarNotificacion('Cliente no encontrado para registro local', 'error');
        return;
    }

    const interesTotal = prestamoData.monto * (prestamoData.tasa_interes / 100) * prestamoData.plazo;
    const totalConCargos = prestamoData.monto + interesTotal + (prestamoData.cargos_adicionales || 0);
    const cuotaMensual = totalConCargos / prestamoData.plazo;

    const nuevoPrestamo = {
        id: Date.now(),
        prestamo: `P-${Date.now().toString().slice(-6)}`,
        cliente: cliente.nombre,
        fechaDesembolso: prestamoData.fecha_desembolso,
        montoOriginal: prestamoData.monto,
        saldoPendiente: prestamoData.monto,
        totalConCargos: totalConCargos,
        cuotasPagadas: 0,
        plazoTotal: prestamoData.plazo,
        unidadTiempo: prestamoData.unidad_tiempo,
        proximoVencimiento: calcularProximaFecha(prestamoData.fecha_desembolso, prestamoData.unidad_tiempo),
        estado: 'Al día',
        tasaInteres: prestamoData.tasa_interes,
        tasaMora: prestamoData.tasa_mora,
        frecuenciaMora: prestamoData.frecuencia_mora,
        cargosAdicionales: prestamoData.cargos_adicionales || 0,
        diasMora: 0,
        interesMoraAcumulado: 0,
        monthlyPayment: cuotaMensual
    };

    appState.prestamos.push(nuevoPrestamo);

    appState.movimientos.unshift({
        id: Date.now() + 1,
        fecha: nuevoPrestamo.fechaDesembolso,
        cliente: nuevoPrestamo.cliente,
        tipo: 'desembolso_prestamo',
        concepto: `Desembolso de préstamo ${nuevoPrestamo.prestamo}`,
        monto: -nuevoPrestamo.montoOriginal,
        saldo: -nuevoPrestamo.montoOriginal,
        estado: 'completed'
    });

    if (nuevoPrestamo.cargosAdicionales > 0) {
        appState.movimientos.unshift({
            id: Date.now() + 2,
            fecha: nuevoPrestamo.fechaDesembolso,
            cliente: nuevoPrestamo.cliente,
            tipo: 'cargo_adicional',
            concepto: `Cargo adicional por procesamiento - Préstamo ${nuevoPrestamo.prestamo}`,
            monto: -nuevoPrestamo.cargosAdicionales,
            saldo: -nuevoPrestamo.montoOriginal - nuevoPrestamo.cargosAdicionales,
            estado: 'completed'
        });
    }

    actualizarUI();
    console.log('✅ Préstamo local registrado:', nuevoPrestamo);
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

// ========== FUNCIONES DE RETIRO DE AHORROS ==========

async function retirarAhorro() {
    const form = document.getElementById('retiroForm');
    if (!form.checkValidity()) {
        mostrarNotificacion('Por favor complete todos los campos requeridos', 'warning');
        return;
    }

    try {
        const retiroData = {
            ahorroId: parseInt(document.getElementById('retiro-cuenta').value),
            clienteId: parseInt(document.getElementById('retiro-cliente').value),
            monto: parseFloat(document.getElementById('retiro-monto').value),
            fecha: document.getElementById('retiro-fecha').value,
            motivo: document.getElementById('retiro-motivo').value.trim(),
            descripcion: document.getElementById('retiro-descripcion').value.trim()
        };

        console.log('📤 Enviando retiro:', retiroData);

        const cuentaAhorro = appState.ahorros.find(a => a.id == retiroData.ahorroId);
        if (!cuentaAhorro) {
            mostrarNotificacion('Cuenta de ahorro no encontrada', 'error');
            return;
        }

        if (retiroData.monto <= 0) {
            mostrarNotificacion('El monto debe ser mayor a 0', 'error');
            return;
        }

        if (retiroData.monto > cuentaAhorro.saldoActual) {
            mostrarNotificacion('Saldo insuficiente. Saldo disponible: $' + cuentaAhorro.saldoActual.toFixed(2), 'error');
            return;
        }

        if (appState.clientId && appState.userId) {
            try {
                const result = await ApiService.post(API_CONFIG.endpoints.retirarAhorro, retiroData);
                console.log('📥 Respuesta retiro:', result);
                
                if (result.success) {
                    await actualizarDatos();
                    mostrarNotificacion(result.message, 'success');
                } else {
                    mostrarNotificacion(result.message, 'error');
                }
            } catch (apiError) {
                console.error('❌ Error en API de retiro, usando modo local:', apiError);
                retirarAhorroLocal(retiroData, cuentaAhorro);
                mostrarNotificacion('Retiro registrado localmente (API no disponible)', 'warning');
            }
        } else {
            retirarAhorroLocal(retiroData, cuentaAhorro);
            mostrarNotificacion('Retiro registrado exitosamente', 'success');
        }

        closeModal('retiro');
        
    } catch (error) {
        console.error('❌ Error registrando retiro:', error);
        mostrarNotificacion('Error al registrar retiro: ' + error.message, 'error');
        
        try {
            const retiroData = {
                ahorroId: parseInt(document.getElementById('retiro-cuenta').value),
                clienteId: parseInt(document.getElementById('retiro-cliente').value),
                monto: parseFloat(document.getElementById('retiro-monto').value),
                fecha: document.getElementById('retiro-fecha').value,
                motivo: document.getElementById('retiro-motivo').value.trim(),
                descripcion: document.getElementById('retiro-descripcion').value.trim()
            };
            
            const cuentaAhorro = appState.ahorros.find(a => a.id == retiroData.ahorroId);
            if (cuentaAhorro) {
                retirarAhorroLocal(retiroData, cuentaAhorro);
                mostrarNotificacion('Retiro registrado localmente debido a error', 'warning');
                closeModal('retiro');
            }
        } catch (localError) {
            console.error('❌ Error en retiro local:', localError);
        }
    }
}

function retirarAhorroLocal(retiroData, cuentaAhorro) {
    const saldoAnterior = cuentaAhorro.saldoActual;
    
    cuentaAhorro.saldoActual -= retiroData.monto;
    
    if (cuentaAhorro.saldoActual <= 0) {
        cuentaAhorro.estado = 'Cerrada';
        cuentaAhorro.fechaCierre = retiroData.fecha;
    }

    appState.movimientos.unshift({
        id: Date.now(),
        fecha: retiroData.fecha,
        cliente: cuentaAhorro.cliente,
        tipo: 'retiro_ahorro',
        concepto: `Retiro de ahorro - ${retiroData.motivo}: ${retiroData.descripcion}`,
        monto: -retiroData.monto,
        saldo: cuentaAhorro.saldoActual,
        estado: 'completed'
    });

    const retiroRegistro = {
        id: Date.now(),
        fecha: retiroData.fecha,
        cuentaId: retiroData.ahorroId,
        cuenta: cuentaAhorro.cuenta,
        clienteId: retiroData.clienteId,
        cliente: cuentaAhorro.cliente,
        monto: retiroData.monto,
        motivo: retiroData.motivo,
        descripcion: retiroData.descripcion,
        saldoAnterior: saldoAnterior,
        saldoPosterior: cuentaAhorro.saldoActual,
        estado: 'completado'
    };

    if (!appState.retiros) appState.retiros = [];
    appState.retiros.push(retiroRegistro);

    actualizarUI();
    console.log('✅ Retiro local registrado:', retiroRegistro);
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
            const result = await ApiService.post(API_CONFIG.endpoints.registrarCliente, clienteData);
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
        informacion_adicional: clienteData.informacion_adicional,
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
        Información adicional: ${cliente.informacion_adicional || 'No especificado'}
        Ahorro Total: $${(cliente.ahorroTotal || 0).toFixed(2)}
        Préstamos Activos: ${cliente.prestamosActivos || 0}
        Estado: ${cliente.estado}
        Fecha de registro: ${cliente.fecha_registro || 'No especificada'}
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

        console.log('📤 Actualizando cliente:', clienteId, clienteData);

        if (appState.clientId && appState.userId) {
            const result = await ApiService.put(`${API_CONFIG.endpoints.clientes}/${clienteId}`, clienteData);
            console.log('📥 Respuesta actualización:', result);
            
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
        const nombreAnterior = appState.clientes[index].nombre;
        
        appState.clientes[index] = {
            ...appState.clientes[index],
            nombre: clienteData.nombre,
            identificacion: clienteData.identificacion,
            telefono: clienteData.telefono,
            email: clienteData.email,
            direccion: clienteData.direccion,
            informacion_adicional: clienteData.informacion_adicional,
            fecha_actualizacion: new Date().toISOString().split('T')[0]
        };
        
        appState.prestamos.forEach(p => {
            if (p.cliente === nombreAnterior) {
                p.cliente = clienteData.nombre;
            }
        });
        
        appState.ahorros.forEach(a => {
            if (a.cliente === nombreAnterior) {
                a.cliente = clienteData.nombre;
            }
        });
        
        appState.movimientos.forEach(m => {
            if (m.cliente === nombreAnterior) {
                m.cliente = clienteData.nombre;
            }
        });
        
        actualizarUI();
        console.log('✅ Cliente local actualizado:', appState.clientes[index]);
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

// ========== FUNCIONES DE INFORMACIÓN DE PRÉSTAMOS ==========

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
            <td><span class="badge badge-${ahorro.estado === 'active' ? 'success' : 'secondary'}">${ahorro.estado}</span></td>
            <td>
                <div class="action-btn-group">
                    <button class="action-btn" onclick="verDetalleAhorroCompleto(${ahorro.id})" title="Ver detalle">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="action-btn" onclick="editarAhorro(${ahorro.id})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    ${ahorro.estado === 'active' && ahorro.saldoActual > 0 ? `
                    <button class="action-btn success" onclick="abrirRetiroParaCuenta(${ahorro.id})" title="Retirar">
                        <i class="fas fa-money-bill-wave"></i>
                    </button>
                    ` : ''}
                </div>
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

function cargarTablaPrestamos() {
    console.log('📊 cargarTablaPrestamos() ejecutándose...');
    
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
        'cargo_adicional': 'Cargo Adicional',
        'retiro_ahorro': 'Retiro Ahorro',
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

// ========== FUNCIONES ADICIONALES ==========

function verDetalleAhorroCompleto(id) {
    const ahorro = appState.ahorros.find(a => a.id == id);
    if (!ahorro) return;
    
    const retirosCuenta = (appState.retiros || []).filter(r => r.cuentaId == id);
    const totalRetirado = retirosCuenta.reduce((sum, r) => sum + (r.monto || 0), 0);
    
    let mensaje = `DETALLE DE AHORRO\n`;
    mensaje += `Cuenta: ${ahorro.cuenta}\n`;
    mensaje += `Cliente: ${ahorro.cliente}\n`;
    mensaje += `Fecha apertura: ${ahorro.fechaApertura}\n`;
    mensaje += `Saldo actual: $${ahorro.saldoActual.toFixed(2)}\n`;
    mensaje += `Interés acumulado: $${ahorro.interesAcumulado.toFixed(2)}\n`;
    mensaje += `Total retirado: $${totalRetirado.toFixed(2)}\n`;
    mensaje += `Retiros realizados: ${retirosCuenta.length}\n`;
    mensaje += `Estado: ${ahorro.estado}\n`;
    
    if (retirosCuenta.length > 0) {
        mensaje += `\nÚLTIMOS RETIROS:\n`;
        retirosCuenta.slice(0, 5).forEach(retiro => {
            mensaje += `- ${retiro.fecha}: $${retiro.monto.toFixed(2)} (${retiro.motivo})\n`;
        });
    }
    
    alert(mensaje);
}

function abrirRetiroParaCuenta(ahorroId) {
    const ahorro = appState.ahorros.find(a => a.id == ahorroId);
    if (!ahorro) return;
    
    openModal('retiro');
    
    const cliente = appState.clientes.find(c => c.nombre === ahorro.cliente);
    
    setTimeout(() => {
        document.getElementById('retiro-cuenta').value = ahorroId;
        if (cliente) {
            document.getElementById('retiro-cliente').value = cliente.id;
        }
        
        const event = new Event('change');
        document.getElementById('retiro-cuenta').dispatchEvent(event);
        
        document.getElementById('retiro-monto').value = ahorro.saldoActual.toFixed(2);
        document.getElementById('retiro-descripcion').value = `Retiro completo de cuenta ${ahorro.cuenta}`;
    }, 100);
}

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

function mostrarNotificacion(mensaje, tipo = 'info', duracion = 5000) {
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
                max-width: 400px;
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
    }, duracion);
}

// ========== FUNCIONES DE DIAGNÓSTICO ==========

async function diagnosticarProblemaPrestamo() {
    console.log('🩺 DIAGNÓSTICO DE REGISTRO DE PRÉSTAMO');
    
    const campos = {
        cliente: document.getElementById('prestamo-cliente')?.value,
        monto: document.getElementById('prestamo-monto')?.value,
        tasa: document.getElementById('prestamo-tasa')?.value,
        plazo: document.getElementById('prestamo-plazo')?.value,
        unidadTiempo: document.getElementById('prestamo-unidad-tiempo')?.value
    };
    
    console.log('📋 Campos del formulario:', campos);
    
    const diagnostico = {
        formulario: campos,
        appState: {
            clientId: appState.clientId,
            userId: appState.userId,
            tieneClientes: appState.clientes.length > 0,
            clientes: appState.clientes.length
        },
        conexionAPI: await probarConexionAPI()
    };
    
    console.log('🔍 Diagnóstico completo:', diagnostico);
    
    let mensaje = 'DIAGNÓSTICO DEL SISTEMA:\n\n';
    mensaje += `✅ Clientes cargados: ${appState.clientes.length}\n`;
    mensaje += `✅ Préstamos cargados: ${appState.prestamos.length}\n`;
    mensaje += `✅ Conexión API: ${diagnostico.conexionAPI.success ? 'ACTIVA' : 'INACTIVA'}\n\n`;
    
    if (!diagnostico.conexionAPI.success) {
        mensaje += `⚠️  La API no está disponible. El sistema funcionará en modo local.\n`;
        mensaje += `Los datos se guardarán localmente y se sincronizarán cuando la API esté disponible.\n\n`;
    }
    
    mensaje += `Para registrar un préstamo:\n`;
    mensaje += `1. Seleccione un cliente de la lista\n`;
    mensaje += `2. Ingrese el monto, tasa y plazo\n`;
    mensaje += `3. Haga clic en "Registrar Préstamo"\n`;
    mensaje += `4. Si hay error 500, el sistema guardará localmente`;
    
    alert(mensaje);
    
    return diagnostico;
}

function agregarBotonDiagnostico() {
    const btnDiagnostico = document.createElement('button');
    btnDiagnostico.className = 'btn-warning';
    btnDiagnostico.innerHTML = '<i class="fas fa-bug"></i> Diagnosticar';
    btnDiagnostico.style.position = 'fixed';
    btnDiagnostico.style.bottom = '20px';
    btnDiagnostico.style.right = '20px';
    btnDiagnostico.style.zIndex = '10000';
    btnDiagnostico.style.padding = '10px 15px';
    btnDiagnostico.style.borderRadius = '5px';
    btnDiagnostico.style.border = 'none';
    btnDiagnostico.style.cursor = 'pointer';
    btnDiagnostico.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
    btnDiagnostico.onclick = async () => {
        await diagnosticarProblemaPrestamo();
    };
    
    document.body.appendChild(btnDiagnostico);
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

function editarAhorro(id) {
    alert(`Editando ahorro #${id}`);
}

function verDetallePrestamo(id) {
    const prestamo = appState.prestamos.find(p => p.id == id);
    if (!prestamo) {
        mostrarNotificacion('Préstamo no encontrado', 'error');
        return;
    }
    
    const interesMora = prestamo.interesMoraAcumulado || 0;
    const cargosAdicionales = prestamo.cargosAdicionales || 0;
    const totalAPagar = prestamo.saldoPendiente + interesMora + cargosAdicionales;
    
    let mensaje = `DETALLE DE PRÉSTAMO\n`;
    mensaje += `Número: ${prestamo.prestamo}\n`;
    mensaje += `Cliente: ${prestamo.cliente}\n`;
    mensaje += `Fecha desembolso: ${prestamo.fechaDesembolso}\n`;
    mensaje += `Monto original: $${prestamo.montoOriginal.toFixed(2)}\n`;
    mensaje += `Saldo pendiente: $${prestamo.saldoPendiente.toFixed(2)}\n`;
    mensaje += `Tasa interés: ${prestamo.tasaInteres}%\n`;
    mensaje += `Cuotas pagadas: ${prestamo.cuotasPagadas} de ${prestamo.plazoTotal}\n`;
    mensaje += `Próximo vencimiento: ${prestamo.proximoVencimiento}\n`;
    mensaje += `Estado: ${prestamo.estado}\n`;
    mensaje += `Días mora: ${prestamo.diasMora || 0}\n`;
    mensaje += `Interés mora: $${interesMora.toFixed(2)}\n`;
    mensaje += `Cargos adicionales: $${cargosAdicionales.toFixed(2)}\n`;
    mensaje += `Total a pagar: $${totalAPagar.toFixed(2)}\n`;
    
    alert(mensaje);
}

function registrarPagoPrestamo(id) {
    openModal('pago');
    document.getElementById('pago-prestamo').value = id;
    actualizarInfoPrestamo(id);
}

// ========== FUNCIONES ADICIONALES DE GESTIÓN ==========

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
        appState.retiros = [];
        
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
            console.log(`      - Cargos: $${prestamo.cargosAdicionales}`);
            console.log(`      - ¿Plazo correcto?: ${prestamo.plazoTotal && prestamo.plazoTotal > 0 ? '✅' : '❌'}`);
        });
    }
    
    console.log('📊 AHORROS Y RETIROS:');
    console.log(`   - Cuentas de ahorro: ${appState.ahorros.length}`);
    console.log(`   - Retiros registrados: ${appState.retiros?.length || 0}`);
    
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
