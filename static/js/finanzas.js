// ========== finanzas.js - VERSIÓN CORREGIDA (interés compuesto diario, interés ordinario vencido) ==========
// CORRECCIONES: 
// - Tasa diaria compuesta equivalente al 4% mensual
// - Cálculo de interés ordinario de la(s) cuota(s) vencida(s)
// - Próximo vencimiento sumando meses exactos
// - Días de gracia = 0
// - Modal perdonar interés con clases CSS
// - CORRECCIÓN MODALES: openModal y closeModal ahora usan clase .active
// - CORRECCIÓN SIGNOS: Desembolsos y retiros se muestran con signo negativo en movimientos
// - CORRECCIÓN FECHAS: formateo directo de YYYY-MM-DD a DD/MM/YYYY sin zona horaria (incluso si viene con hora)
// - CORRECCIÓN TABLA PRÉSTAMOS: se usa explícitamente disbursement_date para la columna Fecha Desembolso

// ========== CONFIGURACIÓN GLOBAL ==========
const DEBUG_MODE = true;
const FORZAR_MODO_LOCAL = false;

// ========== ESTADO DE LA APLICACIÓN ==========
let appState = {
    clientId: null,
    userId: null,
    isAdmin: false,
    movimientos: [],
    ahorros: [],
    prestamos: [],
    clientes: [],
    retiros: [],
    filtros: {
        fechaInicio: '',
        fechaFin: '',
        tipo: '',
        estado: '',
        cliente: ''
    },
    lastUpdate: null,
    sessionToken: null
};

// ========== CONFIGURACIÓN DE API ==========
const API_CONFIG = {
    baseUrl: window.location.origin,
    endpoints: {
        dashboard: '/api/finanzas/dashboard',
        movimientos: '/api/finanzas/movimientos',
        ahorros: '/api/finanzas/ahorros',
        prestamos: '/api/finanzas/prestamos',
        prestamosActivos: '/api/finanzas/prestamos/activos',
        clientes: '/api/finanzas/clientes',
        registrarAhorro: '/api/finanzas/ahorros/registrar',
        depositarAhorro: '/api/finanzas/ahorros/depositar',
        registrarPrestamo: '/api/finanzas/prestamos/registrar',
        registrarPago: '/api/finanzas/pagos/registrar',
        registrarCliente: '/api/finanzas/clientes/registrar',
        proximosVencimientos: '/api/finanzas/proximos-vencimientos',
        userInfo: '/api/finanzas/user-info',
        retirarAhorro: '/api/finanzas/ahorros/retirar',
        registrarRetiro: '/api/finanzas/retiros/registrar',
        login: '/auth/login',
        logout: '/auth/logout',
        syncData: '/api/finanzas/sync-data',
        campanias: '/api/campanias',
        crearCampania: '/api/campanias/crear',
        registrarAporte: '/api/campanias/aporte',
        detalleCampania: '/api/campanias/',
        finalizarCampania: '/api/campanias/',
        compromisosCampania: '/api/campanias/compromisos',
        crearCompromiso: '/api/campanias/compromisos/crear',
        marcarCompromisoPagado: '/api/campanias/compromisos/pagar',
        refinanciarPrestamo: '/api/finanzas/prestamos/refinanciar',
        pagarIntereses: '/api/finanzas/prestamos/pagar-intereses',
        perdonarInteres: '/api/finanzas/prestamos/perdonar-interes'
    }
};

// ========== CONFIGURACIÓN FINANCIERA ==========
const CONFIG_MORA = {
    diasGracia: 0,                         // Sin días de gracia
    aplicarInteresCompuesto: true,
    calcularMoraAutomatica: true
};

const MULTA_MORA = {
    diasMinimos: 60,
    montoFijo: 10,
    fechaInicioAplicacion: '2026-01-01'
};

const UNIDADES_TIEMPO = {
    diario: { label: 'Diario', dias: 1, meses: 0.033 },
    semanal: { label: 'Semanal', dias: 7, meses: 0.233 },
    mensual: { label: 'Mensual', dias: 30, meses: 1 },
    bimestral: { label: 'Bimestral', dias: 60, meses: 2 },
    trimestral: { label: 'Trimestral', dias: 90, meses: 3 },
    semestral: { label: 'Semestral', dias: 180, meses: 6 },
    anual: { label: 'Anual', dias: 365, meses: 12 }
};

// ========== FUNCIONES DE UTILIDAD ==========
function logDebug(mensaje, datos = null) {
    if (DEBUG_MODE) {
        const timestamp = new Date().toLocaleTimeString();
        console.log(`[${timestamp}] ${mensaje}`, datos || '');
    }
}

function parseNumber(valor) {
    if (typeof valor === 'string') {
        return parseFloat(valor.replace(',', '.'));
    }
    return parseFloat(valor);
}

// Función CORREGIDA: extrae la parte YYYY-MM-DD y la formatea sin conversión de zona horaria
function formatearFecha(fechaString) {
    if (!fechaString) return 'N/A';
    try {
        // Si la cadena contiene 'T', extraer solo la parte YYYY-MM-DD
        let fechaStr = fechaString;
        if (fechaString.includes('T')) {
            fechaStr = fechaString.split('T')[0];
        }
        // Si ya está en formato YYYY-MM-DD, convertir a DD/MM/YYYY directamente
        if (/^\d{4}-\d{2}-\d{2}$/.test(fechaStr)) {
            const [year, month, day] = fechaStr.split('-');
            return `${day}/${month}/${year}`;
        }
        // Para otros formatos (ej. DD/MM/YYYY), devolver tal cual
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(fechaStr)) {
            return fechaStr;
        }
        // Fallback: intentar con Date (solo por si acaso)
        const fecha = new Date(fechaString);
        if (isNaN(fecha.getTime())) return fechaString;
        return fecha.toLocaleDateString('es-ES', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch (e) {
        return fechaString;
    }
}

function formatearMoneda(monto) {
    return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(monto || 0);
}

function formatearFechaCorta(fechaString) {
    if (!fechaString) return 'N/A';
    try {
        let fechaStr = fechaString;
        if (fechaString.includes('T')) fechaStr = fechaString.split('T')[0];
        if (/^\d{4}-\d{2}-\d{2}$/.test(fechaStr)) {
            const [year, month, day] = fechaStr.split('-');
            const fecha = new Date(year, month-1, day);
            return fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
        }
        const fecha = new Date(fechaString);
        if (isNaN(fecha.getTime())) return fechaString;
        return fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    } catch {
        return fechaString;
    }
}

function normalizarFecha(fechaStr) {
    if (!fechaStr) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(fechaStr)) return fechaStr;
    const partes = fechaStr.split('/');
    if (partes.length === 3) {
        const [dia, mes, anio] = partes;
        if (dia.length === 2 && mes.length === 2 && anio.length === 4) {
            return `${anio}-${mes}-${dia}`;
        }
    }
    return fechaStr;
}

// ========== SERVICIO API ==========
const ApiService = {
    async request(endpoint, method = 'GET', data = null) {
        try {
            const fullUrl = endpoint.startsWith('http')
                ? endpoint
                : `${API_CONFIG.baseUrl}${endpoint}`;
            logDebug(`🌐 URL completa: ${fullUrl}`);
            const options = {
                method,
                headers: this.getAuthHeaders(),
                credentials: 'same-origin'
            };
            if (data && (method === 'POST' || method === 'PUT')) {
                options.body = JSON.stringify(data);
                logDebug(`📤 ${method} a ${endpoint}:`, data);
            }
            const response = await fetch(fullUrl, options);
            logDebug(`📥 Respuesta de ${endpoint}:`, response.status);
            if (!response.ok) {
                let errorMessage = `Error ${response.status}: ${response.statusText}`;
                try {
                    const responseText = await response.text();
                    if (responseText) {
                        const errorData = JSON.parse(responseText);
                        errorMessage = errorData.message || errorData.error || errorMessage;
                    }
                } catch { }
                throw new Error(errorMessage);
            }
            const responseData = await response.json();
            return responseData;
        } catch (error) {
            logDebug(`❌ Error en ${method} ${endpoint}:`, error.message);
            throw error;
        }
    },
    async get(endpoint, params = {}) {
        let url = endpoint;
        if (Object.keys(params).length > 0) {
            const urlObj = new URL(`${API_CONFIG.baseUrl}${endpoint}`);
            Object.keys(params).forEach(key => {
                if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
                    urlObj.searchParams.append(key, params[key]);
                }
            });
            url = urlObj.pathname + urlObj.search;
        }
        return this.request(url, 'GET');
    },
    async post(endpoint, data) {
        return this.request(endpoint, 'POST', data);
    },
    getAuthHeaders() {
        const headers = { 'Content-Type': 'application/json' };
        if (appState.sessionToken) {
            headers['Authorization'] = `Bearer ${appState.sessionToken}`;
        }
        return headers;
    }
};

// ========== TRANSFORMACIÓN DE DATOS ==========
function transformarPrestamo(prestamo) {
    try {
        // Normalizar fechas
        if (prestamo.disbursement_date) prestamo.disbursement_date = normalizarFecha(prestamo.disbursement_date);
        if (prestamo.fechaDesembolso) prestamo.fechaDesembolso = normalizarFecha(prestamo.fechaDesembolso);
        if (prestamo.next_due_date) prestamo.next_due_date = normalizarFecha(prestamo.next_due_date);
        if (prestamo.proximoVencimiento) prestamo.proximoVencimiento = normalizarFecha(prestamo.proximoVencimiento);
        if (prestamo.last_payment_date) prestamo.last_payment_date = normalizarFecha(prestamo.last_payment_date);
        if (prestamo.fecha_ultimo_pago) prestamo.fecha_ultimo_pago = normalizarFecha(prestamo.fecha_ultimo_pago);

        const plazoTotal = prestamo.term_months || prestamo.plazoTotal || 1;
        let proximoVencimiento = prestamo.next_due_date || prestamo.proximoVencimiento;
        if (!proximoVencimiento && (prestamo.disbursement_date || prestamo.fechaDesembolso)) {
            proximoVencimiento = calcularProximaFecha(prestamo.disbursement_date || prestamo.fechaDesembolso, 'mensual', 1);
        }

        let unidadTiempo = prestamo.unidad_tiempo || prestamo.payment_frequency || 'mensual';
        const mapUnidad = {
            monthly: 'mensual', mensual: 'mensual',
            daily: 'diario', diario: 'diario',
            weekly: 'semanal', semanal: 'semanal',
            bimonthly: 'bimestral', bimestral: 'bimestral',
            quarterly: 'trimestral', trimestral: 'trimestral',
            semiannual: 'semestral', semestral: 'semestral',
            annual: 'anual', anual: 'anual'
        };
        unidadTiempo = mapUnidad[unidadTiempo] || 'mensual';

        const montoOriginal = parseFloat(prestamo.original_amount || prestamo.montoOriginal || 0);
        const tasaInteres = parseFloat(prestamo.interest_rate || prestamo.tasaInteres || 0);
        let monthlyPayment = parseFloat(prestamo.monthly_payment || 0);
        if (monthlyPayment === 0 && montoOriginal > 0 && tasaInteres > 0 && plazoTotal > 0) {
            const interesTotal = montoOriginal * (tasaInteres / 100) * plazoTotal;
            const totalPagar = montoOriginal + interesTotal;
            monthlyPayment = totalPagar / plazoTotal;
        }

        let estado = prestamo.status || prestamo.estado || 'active';
        const saldoPendiente = parseFloat(prestamo.outstanding_balance || prestamo.saldoPendiente || 0);
        if (saldoPendiente > 0 && estado.toLowerCase() === 'pagado') {
            estado = 'Al día';
        }

        const diasMora = calcularDiasMora(proximoVencimiento);
        const interesOrdinarioVencido = calcularInteresOrdinarioVencido({
            saldoPendiente: saldoPendiente,
            tasaInteres: tasaInteres,
            proximoVencimiento: proximoVencimiento,
            estado: estado
        });
        const interesMora = calcularInteresMora({
            saldoPendiente: saldoPendiente,
            tasaInteres: tasaInteres,
            proximoVencimiento: proximoVencimiento,
            estado: estado
        });

        return {
            id: prestamo.id || 0,
            prestamo: prestamo.loan_number || prestamo.prestamo || `P-${prestamo.id}`,
            cliente: prestamo.cliente || prestamo.customer_name || 'Cliente no especificado',
            disbursement_date: prestamo.disbursement_date, // campo original
            fechaDesembolso: prestamo.disbursement_date || prestamo.fechaDesembolso,
            proximoVencimiento: proximoVencimiento,
            fechaUltimoPago: prestamo.last_payment_date || prestamo.fecha_ultimo_pago,
            montoOriginal: montoOriginal,
            saldoPendiente: saldoPendiente,
            tasaInteres: tasaInteres,
            monthlyPayment: monthlyPayment,
            plazoTotal: plazoTotal,
            cuotasPagadas: parseInt(prestamo.cuotas_pagadas || prestamo.cuotasPagadas || 0),
            tasaMora: 0,
            frecuenciaMora: prestamo.late_fee_frequency || 'diario',
            cargosAdicionales: parseFloat(prestamo.additional_charges || prestamo.cargos_adicionales || 0),
            unidadTiempo: unidadTiempo,
            diasMora: diasMora,
            interesOrdinarioVencido: interesOrdinarioVencido,
            interesMoraAcumulado: interesMora,
            estado: estado,
            garantia: prestamo.guarantee_type || prestamo.garantia || '',
            descripcion: prestamo.description || '',
            createdAt: prestamo.created_at,
            interes_pagado: prestamo.interes_pagado || false
        };
    } catch (error) {
        console.error('❌ Error transformando préstamo:', error);
        return {
            id: prestamo.id || 0,
            prestamo: prestamo.loan_number || `P-${prestamo.id}`,
            cliente: 'Error al cargar',
            disbursement_date: prestamo.disbursement_date || '2025-01-01',
            fechaDesembolso: prestamo.disbursement_date || '2025-01-01',
            proximoVencimiento: prestamo.next_due_date || '2025-02-01',
            montoOriginal: 500,
            saldoPendiente: 500,
            tasaInteres: 4,
            plazoTotal: 1,
            diasMora: 0,
            interesOrdinarioVencido: 0,
            interesMoraAcumulado: 0,
            estado: 'active',
            unidadTiempo: 'mensual'
        };
    }
}

function transformarCliente(cliente) {
    try {
        return {
            id: cliente.id || 0,
            nombre: cliente.nombre || cliente.name || 'Sin nombre',
            identificacion: cliente.identificacion || cliente.identification || '',
            telefono: cliente.telefono || cliente.phone || '',
            email: cliente.email || '',
            direccion: cliente.direccion || cliente.address || '',
            informacion_adicional: cliente.informacion_adicional || cliente.additional_info || '',
            ahorroTotal: parseFloat(cliente.ahorroTotal || cliente.total_savings || 0),
            prestamosActivos: parseInt(cliente.prestamosActivos || cliente.active_loans || 0),
            estado: cliente.estado || cliente.status || 'Activo',
            fecha_registro: cliente.created_at || cliente.fecha_registro
        };
    } catch (error) {
        console.error('❌ Error transformando cliente:', error);
        return {
            id: cliente?.id || 0,
            nombre: 'Error al cargar',
            identificacion: '',
            telefono: '',
            email: '',
            direccion: '',
            ahorroTotal: 0,
            prestamosActivos: 0,
            estado: 'Error',
            fecha_registro: ''
        };
    }
}

function transformarAhorro(ahorro) {
    try {
        return {
            id: ahorro.id || 0,
            cuenta: ahorro.account_number || ahorro.cuenta || ahorro.account || `AH-${ahorro.id}`,
            cliente: ahorro.customer_name || ahorro.cliente || ahorro.customer || ahorro.nombre || 'N/A',
            fechaApertura: ahorro.opening_date || ahorro.fechaApertura || ahorro.created_at || '',
            saldoActual: parseFloat(ahorro.current_balance || ahorro.balance || ahorro.saldo || ahorro.saldoActual || 0),
            interesAcumulado: parseFloat(ahorro.accumulated_interest || ahorro.interes || ahorro.interesAcumulado || 0),
            estado: ahorro.status || ahorro.estado || 'Inactivo',
            tipo: ahorro.account_type || ahorro.tipo || 'Ahorros'
        };
    } catch (error) {
        logDebug('❌ Error transformando ahorro:', error);
        return {
            id: ahorro.id || 0,
            cuenta: 'Error',
            cliente: '',
            fechaApertura: '',
            saldoActual: 0,
            interesAcumulado: 0,
            estado: 'Error',
            tipo: 'Ahorros'
        };
    }
}

// ========== CÁLCULOS FINANCIEROS CORREGIDOS ==========
function calcularProximaFecha(fechaBase, unidadTiempo, incremento = 1) {
    if (!fechaBase) return new Date().toISOString().split('T')[0];
    try {
        let fecha = new Date(fechaBase);
        if (isNaN(fecha.getTime())) throw new Error('Fecha inválida');
        
        if (unidadTiempo === 'mensual') {
            fecha.setMonth(fecha.getMonth() + incremento);
            if (fecha.getDate() !== new Date(fechaBase).getDate()) {
                fecha.setDate(0);
            }
        } else {
            const unidad = UNIDADES_TIEMPO[unidadTiempo] || UNIDADES_TIEMPO.mensual;
            fecha.setDate(fecha.getDate() + (unidad.dias * incremento));
        }
        return fecha.toISOString().split('T')[0];
    } catch (error) {
        logDebug('❌ Error calculando próxima fecha:', error);
        return new Date().toISOString().split('T')[0];
    }
}

function calcularDiasMora(fechaVencimiento) {
    if (!fechaVencimiento) return 0;
    try {
        const vencimiento = new Date(fechaVencimiento);
        const actual = new Date();
        if (isNaN(vencimiento.getTime())) return 0;
        vencimiento.setHours(0, 0, 0, 0);
        actual.setHours(0, 0, 0, 0);
        const diferenciaMs = actual - vencimiento;
        const diasDiferencia = Math.floor(diferenciaMs / (1000 * 60 * 60 * 24));
        return Math.max(0, diasDiferencia - CONFIG_MORA.diasGracia);
    } catch (error) {
        logDebug('❌ Error calculando días mora:', error);
        return 0;
    }
}

function calcularInteresOrdinarioVencido(prestamo) {
    if (prestamo.tasaInteres == 0) return 0;
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
    if (diasMora <= 0 || prestamo.estado === 'Pagado') return 0;
    
    const capital = prestamo.saldoPendiente;
    const tasaMensual = prestamo.tasaInteres / 100;
    const mesesVencidos = Math.floor(diasMora / 30);
    if (mesesVencidos === 0) return 0;
    return capital * tasaMensual * mesesVencidos;
}

function calcularInteresMora(prestamo) {
    if (prestamo.tasaInteres == 0) return 0;
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
    if (diasMora <= 0 || prestamo.estado === 'Pagado') return 0;
    
    const capital = prestamo.saldoPendiente;
    const tasaMensual = prestamo.tasaInteres / 100;
    const tasaDiaria = Math.pow(1 + tasaMensual, 1/30) - 1;
    const diasRestantes = diasMora % 30;
    if (diasRestantes === 0) return 0;
    const interes = capital * (Math.pow(1 + tasaDiaria, diasRestantes) - 1);
    return interes;
}

function calcularMultaMora(prestamo) {
    if (prestamo.fechaDesembolso && prestamo.fechaDesembolso >= MULTA_MORA.fechaInicioAplicacion) {
        const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
        if (diasMora >= MULTA_MORA.diasMinimos) {
            return MULTA_MORA.montoFijo;
        }
    }
    return 0;
}

function calcularTotalPagar(prestamo) {
    const capital = prestamo.saldoPendiente || 0;
    const interesOrdinario = calcularInteresOrdinarioVencido(prestamo);
    const mora = calcularInteresMora(prestamo);
    const multa = calcularMultaMora(prestamo);
    return capital + interesOrdinario + mora + multa;
}

function actualizarEstadoPorMora(prestamo) {
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
    let actualizado = false;
    if (prestamo.estado === 'Pagado') return false;
    if (diasMora > 0 && prestamo.estado !== 'En mora' && prestamo.saldoPendiente > 0) {
        prestamo.estado = 'En mora';
        prestamo.diasMora = diasMora;
        prestamo.interesMoraAcumulado = calcularInteresMora(prestamo);
        actualizado = true;
        logDebug(`⚠️  Préstamo ${prestamo.prestamo} en mora: ${diasMora} días, Mora: ${formatearMoneda(prestamo.interesMoraAcumulado)}`);
    } else if (diasMora <= 0 && prestamo.estado === 'En mora') {
        prestamo.estado = 'Al día';
        prestamo.diasMora = 0;
        prestamo.interesMoraAcumulado = 0;
        actualizado = true;
        logDebug(`✅ Préstamo ${prestamo.prestamo} regularizado`);
    }
    const index = appState.prestamos.findIndex(p => p.id === prestamo.id);
    if (index !== -1) appState.prestamos[index] = prestamo;
    return actualizado;
}

function aplicarActualizacionMora() {
    if (!CONFIG_MORA.calcularMoraAutomatica) return;
    logDebug('🔄 Aplicando actualización de mora...');
    let actualizados = 0;
    appState.prestamos.forEach(prestamo => {
        if (prestamo.estado !== 'Pagado' && prestamo.saldoPendiente > 0) {
            if (actualizarEstadoPorMora(prestamo)) actualizados++;
        }
    });
    logDebug(`✅ Actualización de mora completada: ${actualizados} préstamos actualizados`);
}

// ========== GESTIÓN DE DATOS ==========
async function cargarDatosIniciales() {
    try {
        logDebug('📊 Cargando datos iniciales...');
        if (!appState.clientId || !appState.userId) throw new Error('Usuario no autenticado');
        await cargarClientes();
        await cargarPrestamos();
        await cargarAhorros();
        await cargarMovimientos();
        aplicarActualizacionMora();
        await actualizarDashboard();
        logDebug('✅ Datos cargados exitosamente');
        mostrarNotificacion('Datos actualizados', 'success');
    } catch (error) {
        logDebug('❌ Error cargando datos:', error);
        mostrarNotificacion('Error cargando datos. Algunas funciones pueden no estar disponibles.', 'warning');
    }
}

async function cargarClientes() {
    try {
        const response = await ApiService.get(API_CONFIG.endpoints.clientes);
        if (response.success) {
            appState.clientes = (response.clientes || []).map(transformarCliente);
            logDebug(`✅ Clientes cargados: ${appState.clientes.length}`);
            actualizarDatalistClientes();
        } else {
            appState.clientes = [];
        }
    } catch (error) {
        logDebug('❌ Error cargando clientes:', error.message);
        appState.clientes = [];
    }
}

function actualizarDatalistClientes() {
    const datalist = document.getElementById('clientes-list');
    if (!datalist) return;
    datalist.innerHTML = '';
    appState.clientes.forEach(cliente => {
        const option = document.createElement('option');
        option.value = cliente.nombre;
        datalist.appendChild(option);
    });
}

async function cargarPrestamos() {
    try {
        const response = await ApiService.get(API_CONFIG.endpoints.prestamos);
        if (response.success) {
            appState.prestamos = (response.prestamos || []).map(transformarPrestamo);
            appState.prestamos.forEach(prestamo => {
                if (!prestamo.diasMora || isNaN(prestamo.diasMora)) prestamo.diasMora = calcularDiasMora(prestamo.proximoVencimiento);
            });
            logDebug(`✅ Préstamos cargados: ${appState.prestamos.length}`);
            verificarPrestamosFaltantes();
        } else {
            appState.prestamos = [];
        }
    } catch (error) {
        logDebug('❌ Error cargando préstamos:', error.message);
        appState.prestamos = [];
    }
}

function verificarPrestamosFaltantes() {
    if (!appState.movimientos.length) return;
    const desembolsos = appState.movimientos.filter(m => m.tipo === 'desembolso_prestamo');
    const prestamosIds = new Set(appState.prestamos.map(p => p.prestamo));
    const faltantes = [];
    desembolsos.forEach(d => {
        const match = d.concepto?.match(/(L-\d+|P-\d+-\d+)/i);
        if (match && !prestamosIds.has(match[1])) {
            faltantes.push({ prestamo: match[1], cliente: d.cliente, fecha: d.fecha });
        }
    });
    if (faltantes.length > 0) {
        console.warn('⚠️ Posibles préstamos faltantes en la tabla (no están en appState.prestamos):', faltantes);
        mostrarNotificacion(`Atención: ${faltantes.length} préstamo(s) no se han cargado. Revisa la consola.`, 'warning');
    }
}

async function cargarAhorros() {
    try {
        const response = await ApiService.get(API_CONFIG.endpoints.ahorros);
        if (response.success) {
            appState.ahorros = (response.ahorros || []).map(transformarAhorro);
            logDebug(`✅ Ahorros cargados: ${appState.ahorros.length}`);
        } else {
            appState.ahorros = [];
        }
    } catch (error) {
        logDebug('❌ Error cargando ahorros:', error.message);
        appState.ahorros = [];
    }
}

async function cargarMovimientos() {
    try {
        const params = appState.filtros;
        const response = await ApiService.get(API_CONFIG.endpoints.movimientos, {
            fecha_inicio: params.fechaInicio,
            fecha_fin: params.fechaFin,
            tipo: params.tipo,
            estado: params.estado
        });
        if (response.success) {
            appState.movimientos = response.movimientos || [];
            logDebug(`✅ Movimientos cargados: ${appState.movimientos.length}`);
        } else {
            appState.movimientos = [];
        }
    } catch (error) {
        logDebug('❌ Error cargando movimientos:', error.message);
        appState.movimientos = [];
    }
}

async function actualizarDashboard() {
    try {
        const response = await ApiService.get(API_CONFIG.endpoints.dashboard);
        const local = calcularKPILocales(appState.filtros);
        if (response.success && response.data) {
            const data = response.data;
            data.flujo_neto = local.flujo_neto;
            data.ingresos_intereses = local.ingresos_intereses;
            data.ingresos_mes = local.ingresos_mes;
            data.total_ahorros = local.total_ahorros;
            data.prestamos_activos = local.prestamos_activos;
            data.prestamos_mora = local.prestamos_mora;
            data.ingresos_ahorros_mes = local.ingresos_ahorros_mes;
            data.ingresos_prestamos_mes = local.ingresos_prestamos_mes;
            actualizarKPI(data);
        } else {
            actualizarKPI(local);
        }
    } catch (error) {
        logDebug('❌ Error cargando dashboard:', error.message);
        actualizarKPI(calcularKPILocales(appState.filtros));
    }
}

function calcularKPILocales(filtros = null) {
    const totalAhorros = appState.ahorros.reduce((sum, a) => sum + (a.saldoActual || 0), 0);
    const prestamosActivos = appState.prestamos.filter(p =>
        p.estado && (p.estado.toLowerCase().includes('al día') || p.estado.toLowerCase().includes('active') || p.estado.toLowerCase().includes('en mora'))
    ).length;
    const prestamosMora = appState.prestamos.filter(p =>
        p.estado && p.estado.toLowerCase().includes('en mora')
    ).length;

    const tiposIngreso = ['pago_prestamo'];
    const tiposEgreso = ['desembolso_prestamo', 'retiro_ahorro', 'otros_egresos'];

    let fechaInicio = filtros?.fechaInicio;
    let fechaFin = filtros?.fechaFin;
    if (!fechaInicio || !fechaFin) {
        const hoy = new Date();
        const primerDiaMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        fechaInicio = primerDiaMes.toISOString().split('T')[0];
        fechaFin = hoy.toISOString().split('T')[0];
    }

    const tipoFiltro = filtros?.tipo;
    const estadoFiltro = filtros?.estado;

    let ingresosPeriodo = 0;
    let egresosPeriodo = 0;
    let ingresosInteresesPeriodo = 0;
    let ingresosAhorros = 0;
    let ingresosPrestamos = 0;

    const movimientosFiltrados = appState.movimientos.filter(m => {
        if (m.fecha < fechaInicio) return false;
        if (m.fecha > fechaFin) return false;
        if (tipoFiltro && !m.tipo?.toLowerCase().includes(tipoFiltro.toLowerCase())) return false;
        if (estadoFiltro && !m.estado?.toLowerCase().includes(estadoFiltro.toLowerCase())) return false;
        return true;
    });

    movimientosFiltrados.forEach(m => {
        const monto = Math.abs(parseFloat(m.monto) || 0);
        const tipo = m.tipo;
        if (tipo === 'deposito_ahorro') ingresosAhorros += monto;
        else if (tipo === 'pago_prestamo') ingresosPrestamos += monto;
        if (tiposIngreso.includes(tipo)) {
            ingresosPeriodo += monto;
            if (tipo === 'interes') ingresosInteresesPeriodo += monto;
        } else if (tiposEgreso.includes(tipo)) {
            egresosPeriodo += monto;
        } else {
            const montoOriginal = parseFloat(m.monto) || 0;
            if (montoOriginal > 0) ingresosPeriodo += montoOriginal;
            else egresosPeriodo += Math.abs(montoOriginal);
        }
    });

    const fechaInicioFija = '2026-02-01';
    const hoy = new Date();
    const fechaFinFija = hoy.toISOString().split('T')[0];
    let ingresosDesdeFebrero = 0;
    let egresosDesdeFebrero = 0;
    appState.movimientos.forEach(m => {
        if (m.fecha < fechaInicioFija) return;
        if (m.fecha > fechaFinFija) return;
        const monto = Math.abs(parseFloat(m.monto) || 0);
        const tipo = m.tipo;
        if (tiposIngreso.includes(tipo)) ingresosDesdeFebrero += monto;
        else if (tiposEgreso.includes(tipo)) egresosDesdeFebrero += monto;
        else {
            const montoOriginal = parseFloat(m.monto) || 0;
            if (montoOriginal > 0) ingresosDesdeFebrero += montoOriginal;
            else egresosDesdeFebrero += Math.abs(montoOriginal);
        }
    });
    const flujoNetoDesdeFebrero = ingresosDesdeFebrero - egresosDesdeFebrero;

    return {
        total_ahorros: totalAhorros,
        prestamos_activos: prestamosActivos,
        prestamos_mora: prestamosMora,
        ingresos_mes: ingresosPeriodo,
        ingresos_intereses: ingresosInteresesPeriodo,
        flujo_neto: flujoNetoDesdeFebrero,
        ingresos_ahorros_mes: ingresosAhorros,
        ingresos_prestamos_mes: ingresosPrestamos
    };
}

function actualizarKPI(dashboardData) {
    const elementos = {
        totalAhorros: document.getElementById('total-ahorros'),
        prestamosActivos: document.getElementById('prestamos-activos'),
        ingresosMes: document.getElementById('ingresos-mes'),
        prestamosMora: document.getElementById('prestamos-mora'),
        neto: document.getElementById('neto-monto'),
        netoPorcentaje: document.getElementById('neto-porcentaje'),
        ingresosIntereses: document.getElementById('ingresos-intereses'),
        sidebarTotalAhorros: document.getElementById('sidebar-total-ahorros'),
        sidebarPrestamosActivos: document.getElementById('sidebar-prestamos-activos'),
        sidebarMora: document.getElementById('sidebar-mora'),
        sidebarNeto: document.getElementById('sidebar-neto-monto'),
        ingresosAhorros: document.getElementById('ingresos-ahorros-mes'),
        ingresosPrestamos: document.getElementById('ingresos-prestamos-mes')
    };
    const valores = {
        totalAhorros: dashboardData.total_ahorros || 0,
        prestamosActivos: dashboardData.prestamos_activos || 0,
        ingresosMes: dashboardData.ingresos_mes || 0,
        prestamosMora: dashboardData.prestamos_mora || 0,
        flujoNeto: dashboardData.flujo_neto || 0,
        ingresosIntereses: dashboardData.ingresos_intereses || 0,
        ingresosAhorros: dashboardData.ingresos_ahorros_mes || 0,
        ingresosPrestamos: dashboardData.ingresos_prestamos_mes || 0
    };
    if (elementos.totalAhorros) elementos.totalAhorros.textContent = formatearMoneda(valores.totalAhorros);
    if (elementos.prestamosActivos) elementos.prestamosActivos.textContent = valores.prestamosActivos;
    if (elementos.ingresosMes) elementos.ingresosMes.textContent = formatearMoneda(valores.ingresosMes);
    if (elementos.prestamosMora) elementos.prestamosMora.textContent = valores.prestamosMora;
    if (elementos.neto) elementos.neto.textContent = formatearMoneda(valores.flujoNeto);
    if (elementos.netoPorcentaje) elementos.netoPorcentaje.textContent = '0%';
    if (elementos.ingresosIntereses) elementos.ingresosIntereses.textContent = formatearMoneda(valores.ingresosIntereses);
    if (elementos.sidebarTotalAhorros) elementos.sidebarTotalAhorros.textContent = formatearMoneda(valores.totalAhorros);
    if (elementos.sidebarPrestamosActivos) elementos.sidebarPrestamosActivos.textContent = valores.prestamosActivos;
    if (elementos.sidebarMora) elementos.sidebarMora.textContent = valores.prestamosMora;
    if (elementos.sidebarNeto) elementos.sidebarNeto.textContent = formatearMoneda(valores.flujoNeto);
    if (elementos.ingresosAhorros) elementos.ingresosAhorros.textContent = formatearMoneda(valores.ingresosAhorros);
    if (elementos.ingresosPrestamos) elementos.ingresosPrestamos.textContent = formatearMoneda(valores.ingresosPrestamos);
}

function calcularIngresosEgresos() {
    const hoy = new Date();
    const mesActual = hoy.toISOString().substring(0, 7);
    let ingresosMes = 0;
    let egresosMes = 0;
    appState.movimientos.forEach(m => {
        if (!m.fecha || !m.fecha.startsWith(mesActual)) return;
        const monto = parseFloat(m.monto) || 0;
        if (monto > 0) ingresosMes += monto;
        else egresosMes += Math.abs(monto);
    });
    return { ingresosMes, egresosMes, flujoNeto: ingresosMes - egresosMes };
}

function calcularObjetivoCuentasAhorro() {
    const fechaBase = new Date(2026, 1, 1);
    const valorBase = 320;
    const hoy = new Date();
    let meses = (hoy.getFullYear() - fechaBase.getFullYear()) * 12 + (hoy.getMonth() - fechaBase.getMonth());
    return valorBase + meses * 20;
}

// ========== INTERFAZ DE USUARIO ==========
function actualizarUI() {
    logDebug('🎯 Actualizando interfaz...');
    aplicarActualizacionMora();
    cargarTablaMovimientos();
    cargarTablaAhorros();
    cargarTablaPrestamos();
    cargarTablaClientes();
    const kpis = calcularKPILocales(appState.filtros);
    actualizarKPI(kpis);
    actualizarTimestamp();
    cargarProximosVencimientos();
    logDebug('✅ UI actualizada');
}

function actualizarTimestamp() {
    const now = new Date();
    appState.lastUpdate = now;
    const elemento = document.getElementById('last-update');
    if (elemento) elemento.textContent = `Última actualización: ${now.toLocaleTimeString()}`;
}

// ========== TABLAS ==========
function cargarTablaMovimientos() {
    const tbody = document.getElementById('movimientos-body');
    const counter = document.getElementById('movimientos-counter');
    if (!tbody) return;
    let movimientos = [...appState.movimientos];
    const { fechaInicio, fechaFin, tipo, estado, cliente } = appState.filtros;
    if (fechaInicio) movimientos = movimientos.filter(m => m.fecha >= fechaInicio);
    if (fechaFin) movimientos = movimientos.filter(m => m.fecha <= fechaFin);
    if (tipo) movimientos = movimientos.filter(m => m.tipo.toLowerCase().includes(tipo.toLowerCase()));
    if (estado) movimientos = movimientos.filter(m => m.estado.toLowerCase().includes(estado.toLowerCase()));
    if (cliente) movimientos = movimientos.filter(m => m.cliente && m.cliente.toLowerCase().includes(cliente.toLowerCase()));
    if (counter) counter.textContent = `${movimientos.length} movimiento${movimientos.length !== 1 ? 's' : ''}`;
    if (movimientos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center">No hay movimientos<\/td><\/tr>';
        return;
    }
    // Tipos que deben mostrarse como egreso (negativo)
    const tiposEgreso = ['desembolso_prestamo', 'retiro_ahorro', 'otros_egresos'];
    tbody.innerHTML = movimientos.map(mov => {
        const esEgreso = tiposEgreso.includes(mov.tipo);
        let montoMostrar = Math.abs(parseFloat(mov.monto) || 0);
        let signo = '+';
        if (esEgreso) {
            signo = '-';
        } else {
            // Si el monto original es negativo (por ejemplo ajustes), mantener el signo
            const montoOriginal = parseFloat(mov.monto) || 0;
            if (montoOriginal < 0) signo = '-';
        }
        const montoFormateado = formatearMoneda(montoMostrar);
        return `
        <tr>
            <td>${formatearFecha(mov.fecha)}<\/td>
            <td>${mov.cliente || 'N/A'}<\/td>
            <td><span class="badge badge-${getBadgeType(mov.tipo)}">${formatearTipoMovimiento(mov.tipo)}<\/span><\/td>
            <td>${mov.concepto || 'Sin descripción'}<\/td>
            <td class="${signo === '-' ? 'negative' : 'positive'}">${signo}${montoFormateado}<\/td>
            <td>${formatearMoneda(Math.abs(mov.saldo || 0))}<\/td>
            <td><span class="badge badge-${getBadgeType(mov.estado)}">${mov.estado}<\/span><\/td>
            <td><button class="action-btn" onclick="verDetalleMovimiento(${mov.id})" title="Ver detalle"><i class="fas fa-eye"><\/i><\/button><\/td>
        <\/tr>
        `;
    }).join('');
}

function cargarTablaAhorros() {
    const tbody = document.getElementById('ahorros-body');
    const counter = document.getElementById('ahorros-counter');
    if (!tbody) return;
    let ahorrosFiltrados = [...appState.ahorros];
    const { cliente, estado } = appState.filtros;
    if (cliente) ahorrosFiltrados = ahorrosFiltrados.filter(a => a.cliente && a.cliente.toLowerCase().includes(cliente.toLowerCase()));
    if (estado) ahorrosFiltrados = ahorrosFiltrados.filter(a => a.estado && a.estado.toLowerCase().includes(estado.toLowerCase()));
    if (counter) counter.textContent = `${ahorrosFiltrados.length} cuenta${ahorrosFiltrados.length !== 1 ? 's' : ''}`;
    const objetivoEl = document.getElementById('ahorros-objetivo');
    if (objetivoEl) objetivoEl.textContent = calcularObjetivoCuentasAhorro();
    if (ahorrosFiltrados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">No hay cuentas de ahorro<\/td><\/tr>';
        return;
    }
    tbody.innerHTML = ahorrosFiltrados.map(ahorro => {
        const saldo = ahorro.saldoActual || 0;
        const estado = ahorro.estado || 'Inactivo';
        const estadoClass = estado.toLowerCase() === 'active' || estado.toLowerCase() === 'activo' ? 'success' : 'secondary';
        return `
        <tr>
            <td>${ahorro.cuenta || 'N/A'}<\/td>
            <td>${ahorro.cliente || 'N/A'}<\/td>
            <td>${formatearFecha(ahorro.fechaApertura)}<\/td>
            <td>${formatearMoneda(saldo)}<\/td>
            <td>${formatearMoneda(ahorro.interesAcumulado || 0)}<\/td>
            <td><span class="badge badge-${estadoClass}">${estado}<\/span><\/td>
            <td>
                <div class="action-btn-group">
                    <button class="action-btn" onclick="verHistorialAhorro(${ahorro.id})" title="Ver historial"><i class="fas fa-history"><\/i><\/button>
                    ${(estado.toLowerCase() === 'active' || estado.toLowerCase() === 'activo') && saldo > 0 ? `
                    <button class="action-btn success" onclick="abrirDepositoAhorro(${ahorro.id})" title="Depositar"><i class="fas fa-plus-circle"><\/i><\/button>
                    <button class="action-btn success" onclick="abrirRetiroAhorro(${ahorro.id})" title="Retirar"><i class="fas fa-money-bill-wave"><\/i><\/button>
                    ` : ''}
                </div>
            <\/td>
        <\/tr>
        `;
    }).join('');
}

function cargarTablaPrestamos() {
    const tbody = document.getElementById('prestamos-body');
    const counter = document.getElementById('prestamos-counter');
    if (!tbody) {
        console.error("No se encontró tbody para préstamos");
        return;
    }
    aplicarActualizacionMora();

    let prestamosFiltrados = [...appState.prestamos];
    const { cliente, estado } = appState.filtros;
    if (cliente) {
        prestamosFiltrados = prestamosFiltrados.filter(p => p.cliente && p.cliente.toLowerCase().includes(cliente.toLowerCase()));
    }
    if (estado) {
        prestamosFiltrados = prestamosFiltrados.filter(p => p.estado && p.estado.toLowerCase().includes(estado.toLowerCase()));
    }

    const totalPrestamos = appState.prestamos.length;
    const mostrados = prestamosFiltrados.length;
    if (counter) {
        if (estado || cliente) {
            counter.textContent = `${mostrados} de ${totalPrestamos} préstamo${totalPrestamos !== 1 ? 's' : ''} (filtrados)`;
        } else {
            counter.textContent = `${totalPrestamos} préstamo${totalPrestamos !== 1 ? 's' : ''}`;
        }
    }

    const filtrosActivos = (estado || cliente);
    if (filtrosActivos && mostrados < totalPrestamos) {
        const warningMsg = document.getElementById('prestamos-filtro-warning');
        if (!warningMsg) {
            const warningDiv = document.createElement('div');
            warningDiv.id = 'prestamos-filtro-warning';
            warningDiv.className = 'alert alert-warning';
            warningDiv.innerHTML = `<i class="fas fa-filter"></i> Hay ${totalPrestamos - mostrados} préstamo(s) ocultos por los filtros actuales. Usa "Limpiar filtros" para verlos todos.`;
            const tablaContainer = document.querySelector('#prestamos-content .table-container');
            if (tablaContainer) tablaContainer.prepend(warningDiv);
        }
    } else {
        const warningDiv = document.getElementById('prestamos-filtro-warning');
        if (warningDiv) warningDiv.remove();
    }

    if (prestamosFiltrados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="11" class="text-center">No hay préstamos que coincidan con los filtros<\/td><\/tr>';
        return;
    }

    tbody.innerHTML = prestamosFiltrados.map(prestamo => {
        const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
        const interesOrdinario = calcularInteresOrdinarioVencido(prestamo);
        const interesMora = calcularInteresMora(prestamo);
        const multa = calcularMultaMora(prestamo);
        const totalPagar = prestamo.saldoPendiente + interesOrdinario + interesMora + multa;
        const tieneMora = diasMora > 0 && prestamo.estado !== 'Pagado';

        let cuotasPagadas = prestamo.cuotasPagadas || 0;
        const plazoTotal = prestamo.plazoTotal || 1;
        if (prestamo.estado === 'Pagado') cuotasPagadas = plazoTotal;
        let porcentaje = prestamo.estado === 'Pagado' ? 100 : Math.min(100, Math.round((cuotasPagadas / plazoTotal) * 100));
        const claseProgreso = porcentaje < 30 ? 'bajo' : porcentaje < 70 ? 'medio' : 'alto';

        const unidadTiempo = prestamo.unidadTiempo || 'mensual';
        const traducciones = {
            diario: 'días', semanal: 'semanas', mensual: 'meses',
            bimestral: 'bimestres', trimestral: 'trimestres',
            semestral: 'semestres', anual: 'años'
        };
        const etiquetaPlazo = traducciones[unidadTiempo] || 'meses';

        return `
        <tr>
            <td>${prestamo.prestamo || 'N/A'}<\/td>
            <td>${prestamo.cliente || 'N/A'}<\/td>
            <td>${formatearFecha(prestamo.disbursement_date || prestamo.fechaDesembolso)}<\/td>
            <td>${formatearMoneda(prestamo.montoOriginal)}<\/td>
            <td>
                <strong>${formatearMoneda(totalPagar)}<\/strong>
                ${tieneMora ? `
                <div class="mora-detalle">
                    <small class="text-danger">
                        <i class="fas fa-exclamation-triangle"></i>
                        Interés: ${formatearMoneda(interesOrdinario)} (${Math.floor(diasMora/30)} mes(es))<br>
                        Mora: ${formatearMoneda(interesMora)} (${diasMora % 30} días)
                        ${multa > 0 ? `<br>Multa: ${formatearMoneda(multa)}` : ''}
                    </small>
                </div>
                ` : ''}
            <\/td>
            <td class="${tieneMora ? 'text-danger font-weight-bold' : ''}">${tieneMora ? `${diasMora} días` : '0'}<\/td>
            <td>
                <div class="cuotas-progress">
                    <span class="cuotas-text">${cuotasPagadas} de ${plazoTotal} ${etiquetaPlazo}</span>
                    <div class="progress-bar"><div class="progress-fill ${claseProgreso}" style="width: ${porcentaje}%"></div></div>
                    <div class="cuotas-porcentaje">${porcentaje}%</div>
                </div>
            <\/td>
            <td>${prestamo.estado === 'Pagado' ? 'N/A' : formatearFecha(prestamo.proximoVencimiento)}<\/td>
            <td><span class="badge badge-${getBadgeType(prestamo.estado)}">${prestamo.estado}<\/span><\/td>
            <td>
                <div class="action-btn-group">
                    <button class="action-btn" onclick="verDetallePrestamo(${prestamo.id})" title="Ver detalle"><i class="fas fa-eye"><\/i><\/button>
                    <button class="action-btn success" onclick="registrarPagoPrestamo(${prestamo.id})" title="Registrar pago"><i class="fas fa-money-check"><\/i><\/button>
                    <button class="action-btn warning" onclick="perdonarInteres(${prestamo.id})" title="Perdonar interés"><i class="fas fa-hand-holding-heart"><\/i><\/button>
                    <button class="action-btn warning" onclick="abrirRefinanciamiento(${prestamo.id})" title="Refinanciar"><i class="fas fa-sync-alt"><\/i><\/button>
                </div>
            <\/td>
        <\/tr>
        `;
    }).join('');
}

function cargarTablaClientes() {
    const tbody = document.getElementById('clientes-body');
    const counter = document.getElementById('clientes-counter');
    if (!tbody) return;
    let clientesFiltrados = [...appState.clientes];
    const { cliente, estado } = appState.filtros;
    if (cliente) clientesFiltrados = clientesFiltrados.filter(c => c.nombre && c.nombre.toLowerCase().includes(cliente.toLowerCase()));
    if (estado) clientesFiltrados = clientesFiltrados.filter(c => c.estado && c.estado.toLowerCase().includes(estado.toLowerCase()));
    if (counter) counter.textContent = clientesFiltrados.length === 0 ? 'No se pudieron cargar los clientes' : `${clientesFiltrados.length} cliente${clientesFiltrados.length !== 1 ? 's' : ''}`;
    if (clientesFiltrados.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="text-center"><div style="color: #dc3545; padding: 20px;"><i class="fas fa-exclamation-triangle fa-2x" style="margin-bottom: 10px;"></i><p>Error al cargar clientes desde el servidor</p><small>Por favor, contacta al administrador del sistema.</small></div><\/td><\/tr>`;
        return;
    }
    tbody.innerHTML = clientesFiltrados.map(cliente => `
        <tr>
            <td>${cliente.id}<\/td>
            <td>${cliente.nombre}<\/td>
            <td>${cliente.identificacion}<\/td>
            <td>${cliente.telefono || ''}<\/td>
            <td>${cliente.email || ''}<\/td>
            <td>${formatearMoneda(cliente.ahorroTotal)}<\/td>
            <td>${cliente.prestamosActivos || 0}<\/td>
            <td><span class="badge badge-success">${cliente.estado}<\/span><\/td>
            <td>
                <div class="action-btn-group">
                    <button class="action-btn" onclick="verDetalleCliente(${cliente.id})" title="Ver detalle"><i class="fas fa-eye"><\/i><\/button>
                    <button class="action-btn" onclick="editarCliente(${cliente.id})" title="Editar"><i class="fas fa-edit"><\/i><\/button>
                </div>
            <\/td>
        <\/tr>
    `).join('');
}

// ========== FUNCIONES PRINCIPALES ==========
async function registrarPrestamo() {
    try {
        const form = document.getElementById('prestamoForm');
        if (!form.checkValidity()) {
            mostrarNotificacion('Complete todos los campos requeridos', 'warning');
            return;
        }

        let tasaMora = parseNumber(document.getElementById('prestamo-tasa-mora').value) || 0;
        if (tasaMora >= 1) tasaMora = (tasaMora / 100) / 30;
        else if (tasaMora > 0) tasaMora = tasaMora / 100;

        const montoOriginal = parseNumber(document.getElementById('prestamo-monto').value);
        const tasaInteres = parseNumber(document.getElementById('prestamo-tasa').value);
        const plazo = parseInt(document.getElementById('prestamo-plazo').value, 10);
        const cargosAdicionales = parseNumber(document.getElementById('prestamo-cargos-adicionales').value) || 0;

        const prestamoData = {
            customer_id: parseInt(document.getElementById('prestamo-cliente').value, 10),
            original_amount: montoOriginal.toFixed(2),
            interest_rate: tasaInteres.toFixed(2),
            term_months: plazo,
            payment_frequency: document.getElementById('prestamo-unidad-tiempo').value,
            disbursement_date: document.getElementById('prestamo-fecha').value,
            late_fee_rate: tasaMora.toFixed(6),
            late_fee_frequency: document.getElementById('prestamo-frecuencia-mora').value,
            additional_charges: cargosAdicionales.toFixed(2),
            collateral: document.getElementById('prestamo-garantia').value,
            description: document.getElementById('prestamo-descripcion').value || ''
        };

        if (!prestamoData.customer_id) throw new Error('Seleccione un cliente');
        if (montoOriginal <= 0) throw new Error('Monto inválido');
        if (tasaInteres < 0) throw new Error('Tasa de interés inválida');
        if (plazo <= 0) throw new Error('Plazo inválido');

        const response = await ApiService.post(API_CONFIG.endpoints.registrarPrestamo, prestamoData);
        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            closeModal('prestamo');
            await cargarPrestamos();
            await cargarMovimientos();
            actualizarUI();
        } else {
            throw new Error(response.message || 'Error registrando préstamo');
        }
    } catch (error) {
        logDebug('❌ Error registrando préstamo:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

async function registrarAhorro() {
    try {
        const form = document.getElementById('ahorroForm');
        if (!form.checkValidity()) {
            mostrarNotificacion('Complete todos los campos requeridos', 'warning');
            return;
        }

        const monto = parseNumber(document.getElementById('ahorro-monto').value);

        const ahorroData = {
            customer_id: parseInt(document.getElementById('ahorro-cliente').value, 10),
            monto: monto.toFixed(2),
            fecha: document.getElementById('ahorro-fecha').value,
            tipo: document.getElementById('ahorro-tipo').value,
            descripcion: document.getElementById('ahorro-descripcion').value || ''
        };

        const response = await ApiService.post(API_CONFIG.endpoints.registrarAhorro, ahorroData);
        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            closeModal('ahorro');
            await cargarAhorros();
            actualizarUI();
        } else {
            throw new Error(response.message || 'Error registrando ahorro');
        }
    } catch (error) {
        logDebug('❌ Error registrando ahorro:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

async function abrirDepositoAhorro(id) {
    const ahorro = appState.ahorros.find(a => a.id == id);
    if (!ahorro) {
        mostrarNotificacion('Cuenta no encontrada', 'error');
        return;
    }
    document.getElementById('deposito-cuenta-id').value = ahorro.id;
    document.getElementById('deposito-cuenta-numero').value = ahorro.cuenta || '';
    document.getElementById('deposito-cliente-nombre').value = ahorro.cliente || '';
    document.getElementById('deposito-saldo-actual').value = formatearMoneda(ahorro.saldoActual).replace('US$', '').trim();
    document.getElementById('deposito-fecha').value = new Date().toISOString().split('T')[0];
    document.getElementById('deposito-monto').value = '';
    document.getElementById('deposito-concepto').value = '';
    openModal('deposito');
}

async function registrarDeposito() {
    try {
        const form = document.getElementById('depositoForm');
        if (!form.checkValidity()) {
            mostrarNotificacion('Complete todos los campos requeridos', 'warning');
            return;
        }
        const ahorroId = parseInt(document.getElementById('deposito-cuenta-id').value);
        const monto = parseNumber(document.getElementById('deposito-monto').value);
        const fecha = document.getElementById('deposito-fecha').value;
        const concepto = document.getElementById('deposito-concepto').value;

        if (monto <= 0) throw new Error('Monto inválido');

        const data = {
            ahorro_id: ahorroId,
            monto: monto.toFixed(2),
            fecha: fecha,
            concepto: concepto
        };

        const response = await ApiService.post(API_CONFIG.endpoints.depositarAhorro, data);
        if (response.success) {
            mostrarNotificacion('Depósito registrado', 'success');
            closeModal('deposito');
            await cargarAhorros();
            await cargarMovimientos();
            actualizarUI();
        } else {
            throw new Error(response.message || 'Error registrando depósito');
        }
    } catch (error) {
        logDebug('❌ Error registrando depósito:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

async function registrarCliente() {
    try {
        const form = document.getElementById('clienteForm');
        if (!form.checkValidity()) {
            mostrarNotificacion('Complete todos los campos requeridos', 'warning');
            return;
        }
        const clienteData = {
            nombre: document.getElementById('cliente-nombre').value.trim(),
            identificacion: document.getElementById('cliente-identificacion').value.trim(),
            telefono: document.getElementById('cliente-telefono').value.trim(),
            email: document.getElementById('cliente-email').value.trim(),
            direccion: document.getElementById('cliente-direccion').value.trim(),
            informacion_adicional: document.getElementById('cliente-informacion-adicional').value.trim()
        };
        if (clienteData.email && !isValidEmail(clienteData.email)) {
            mostrarNotificacion('Email inválido', 'warning');
            return;
        }
        const response = await ApiService.post(API_CONFIG.endpoints.registrarCliente, clienteData);
        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            closeModal('cliente');
            await cargarClientes();
            actualizarUI();
        } else {
            throw new Error(response.message || 'Error registrando cliente');
        }
    } catch (error) {
        logDebug('❌ Error registrando cliente:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

async function registrarPago() {
    try {
        const form = document.getElementById('pagoForm');
        if (!form.checkValidity()) {
            mostrarNotificacion('Complete todos los campos requeridos', 'warning');
            return;
        }

        const monto = parseNumber(document.getElementById('pago-monto').value);
        const loanId = parseInt(document.getElementById('pago-prestamo').value, 10);

        if (!loanId) {
            mostrarNotificacion('Seleccione un préstamo', 'warning');
            return;
        }

        const pagoData = {
            loan_id: loanId,
            amount: monto.toFixed(2),
            fecha: document.getElementById('pago-fecha').value,
            metodo: document.getElementById('pago-metodo').value,
            descripcion: document.getElementById('pago-descripcion').value || '',
            client_id: appState.clientId,
            created_by: appState.userId
        };

        const prestamo = appState.prestamos.find(p => p.id == loanId);
        if (!prestamo) throw new Error('Préstamo no encontrado');
        if (monto <= 0) throw new Error('Monto inválido');

        const response = await ApiService.post(API_CONFIG.endpoints.registrarPago, pagoData);
        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            closeModal('pago');
            await cargarPrestamos();
            await cargarMovimientos();
            actualizarUI();
        } else {
            throw new Error(response.message || 'Error registrando pago');
        }
    } catch (error) {
        logDebug('❌ Error registrando pago:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

async function retirarAhorro() {
    try {
        const form = document.getElementById('retiroForm');
        if (!form.checkValidity()) {
            mostrarNotificacion('Complete todos los campos requeridos', 'warning');
            return;
        }

        const ahorroId = parseInt(document.getElementById('retiro-cuenta-id').value);
        const monto = parseNumber(document.getElementById('retiro-monto').value);
        const fecha = document.getElementById('retiro-fecha').value;
        const motivo = document.getElementById('retiro-motivo').value;
        const descripcion = document.getElementById('retiro-descripcion').value;

        const retiroData = {
            ahorro_id: ahorroId,
            monto: monto.toFixed(2),
            fecha: fecha,
            motivo: motivo,
            descripcion: descripcion
        };

        const response = await ApiService.post(API_CONFIG.endpoints.retirarAhorro, retiroData);
        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            closeModal('retiro');
            await cargarAhorros();
            await cargarMovimientos();
            actualizarUI();
        } else {
            throw new Error(response.message || 'Error registrando retiro');
        }
    } catch (error) {
        logDebug('❌ Error registrando retiro:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

// ========== FUNCIONES AUXILIARES ==========
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getBadgeType(estado) {
    if (!estado) return 'info';
    const estadoLower = estado.toLowerCase();
    if (estadoLower.includes('activo') || estadoLower.includes('active') || estadoLower.includes('completado') || estadoLower.includes('día') || estadoLower.includes('pagado') || estadoLower.includes('success')) return 'success';
    if (estadoLower.includes('mora') || estadoLower.includes('vencido') || estadoLower.includes('error') || estadoLower.includes('cancelado')) return 'danger';
    if (estadoLower.includes('pendiente') || estadoLower.includes('proceso') || estadoLower.includes('warning')) return 'warning';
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
        'otros_ingresos': 'Otros Ingresos',
        'otros_egresos': 'Otros Egresos',
        'ajuste_contable': 'Ajuste Contable',
        'perdon_interes': 'Condonación Interés',
        'otro': 'Otro'
    };
    return tipos[tipo] || tipo;
}

// ========== MODALES CORREGIDOS ==========
async function openModal(tipo) {
    try {
        const modal = document.getElementById(`${tipo}Modal`);
        if (modal) {
            // Activar modal mediante clase CSS
            modal.classList.add('active');
            // Bloquear scroll del body mientras el modal está abierto
            document.body.style.overflow = 'hidden';

            // Cargar datos específicos según el tipo de modal
            switch (tipo) {
                case 'prestamo':
                    const tasaMoraInput = document.getElementById('prestamo-tasa-mora');
                    if (tasaMoraInput && (!tasaMoraInput.value || tasaMoraInput.value === '0.1')) {
                        tasaMoraInput.value = '0.1333';
                    }
                    calcularCuota();
                    await cargarSelectCliente('prestamo-cliente');
                    break;
                case 'ahorro':
                    await cargarSelectCliente('ahorro-cliente');
                    break;
                case 'pago':
                    await cargarSelectPrestamosPago();
                    break;
                case 'retiro':
                    break;
                case 'deposito':
                    break;
                case 'cliente':
                    break;
                case 'campania':
                    document.getElementById('campania-fecha-inicio').value = new Date().toISOString().split('T')[0];
                    break;
                case 'aporte':
                    break;
                case 'historialAhorro':
                    break;
            }

            // Si existe un campo fecha dentro del modal y está vacío, asignar hoy
            const fechaInput = modal.querySelector('input[type="date"]');
            if (fechaInput && !fechaInput.value) {
                fechaInput.value = new Date().toISOString().split('T')[0];
            }
        } else {
            console.error(`Modal con id "${tipo}Modal" no encontrado`);
        }
    } catch (error) {
        logDebug(`❌ Error abriendo modal ${tipo}:`, error);
        mostrarNotificacion(`Error al abrir el formulario: ${error.message}`, 'error');
    }
}

function closeModal(tipo) {
    const modal = document.getElementById(`${tipo}Modal`);
    if (modal) {
        // Desactivar modal
        modal.classList.remove('active');
        // Restaurar scroll del body
        document.body.style.overflow = '';
        // Resetear el formulario si existe
        const form = document.getElementById(`${tipo}Form`);
        if (form) form.reset();
    }
}

// ========== CÁLCULO DE CUOTAS ==========
function calcularCuota() {
    const monto = parseNumber(document.getElementById('prestamo-monto').value) || 0;
    const tasa = parseNumber(document.getElementById('prestamo-tasa').value) || 0;
    const plazo = parseInt(document.getElementById('prestamo-plazo').value, 10) || 1;
    const cargosAdicionales = parseNumber(document.getElementById('prestamo-cargos-adicionales').value) || 0;
    if (monto > 0 && plazo > 0) {
        const interesTotal = monto * (tasa / 100) * plazo;
        const totalPagar = monto + interesTotal;
        const cuota = totalPagar / plazo;
        const montoADesembolsar = monto - cargosAdicionales;
        document.getElementById('cuota-mensual').textContent = cuota.toFixed(2);
        document.getElementById('total-pagar').textContent = totalPagar.toFixed(2);
        document.getElementById('interes-total').textContent = interesTotal.toFixed(2);
        const desembolsoEl = document.getElementById('monto-desembolsar');
        if (desembolsoEl) desembolsoEl.textContent = montoADesembolsar.toFixed(2);
    } else {
        document.getElementById('cuota-mensual').textContent = '0.00';
        document.getElementById('total-pagar').textContent = '0.00';
        document.getElementById('interes-total').textContent = '0.00';
        const desembolsoEl = document.getElementById('monto-desembolsar');
        if (desembolsoEl) desembolsoEl.textContent = '0.00';
    }
}

// ========== SELECTS DINÁMICOS ==========
async function cargarSelectCliente(selectId) {
    try {
        const select = document.getElementById(selectId);
        if (!select) return;
        select.innerHTML = '<option value="">Seleccionar cliente...</option>';
        if (appState.clientes.length === 0) await cargarClientes();
        if (appState.clientes.length === 0) {
            const option = document.createElement('option');
            option.value = "";
            option.textContent = "No hay clientes disponibles";
            option.disabled = true;
            select.appendChild(option);
            return;
        }
        appState.clientes.forEach(cliente => {
            const option = document.createElement('option');
            option.value = cliente.id;
            const nombreMostrar = cliente.nombre || `Cliente ${cliente.id}`;
            const identificacionMostrar = cliente.identificacion || '';
            option.textContent = identificacionMostrar ? `${nombreMostrar} (${identificacionMostrar})` : nombreMostrar;
            select.appendChild(option);
        });
    } catch (error) {
        console.error(`❌ Error cargando select ${selectId}:`, error);
        const select = document.getElementById(selectId);
        if (select) select.innerHTML = '<option value="">Error al cargar clientes</option>';
    }
}

async function cargarSelectPrestamosPago() {
    try {
        const select = document.getElementById('pago-prestamo');
        if (!select) return;
        select.innerHTML = '<option value="">Seleccionar préstamo...</option>';
        if (appState.prestamos.length === 0) await cargarPrestamos();
        const prestamosActivos = appState.prestamos.filter(p =>
            p.estado !== 'Pagado' && p.saldoPendiente > 0
        );
        if (prestamosActivos.length === 0) {
            const option = document.createElement('option');
            option.value = "";
            option.textContent = "No hay préstamos activos";
            option.disabled = true;
            select.appendChild(option);
            return;
        }
        prestamosActivos.forEach(prestamo => {
            const totalPagar = calcularTotalPagar(prestamo);
            const option = document.createElement('option');
            option.value = prestamo.id;
            option.textContent = `${prestamo.prestamo} - ${prestamo.cliente} (Total: ${formatearMoneda(totalPagar)})`;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('❌ Error cargando select de préstamos para pago:', error);
    }
}

// ========== FILTROS ==========
function aplicarFiltros() {
    appState.filtros = {
        fechaInicio: document.getElementById('filter-fecha-inicio').value,
        fechaFin: document.getElementById('filter-fecha-fin').value,
        tipo: document.getElementById('filter-tipo').value,
        estado: document.getElementById('filter-estado').value,
        cliente: document.getElementById('filter-cliente').value
    };
    actualizarUI();
    actualizarIndicadorFiltros();
}

function limpiarFiltros() {
    document.getElementById('filter-fecha-inicio').value = '';
    document.getElementById('filter-fecha-fin').value = '';
    document.getElementById('filter-tipo').value = '';
    document.getElementById('filter-estado').value = '';
    document.getElementById('filter-cliente').value = '';
    appState.filtros = { fechaInicio: '', fechaFin: '', tipo: '', estado: '', cliente: '' };
    actualizarUI();
    document.getElementById('filter-indicator').style.display = 'none';
}

function actualizarIndicadorFiltros() {
    const filtros = appState.filtros;
    const filtrosActivos = [];
    if (filtros.fechaInicio) filtrosActivos.push(`Desde: ${filtros.fechaInicio}`);
    if (filtros.fechaFin) filtrosActivos.push(`Hasta: ${filtros.fechaFin}`);
    if (filtros.tipo) filtrosActivos.push(`Tipo: ${filtros.tipo}`);
    if (filtros.estado) filtrosActivos.push(`Estado: ${filtros.estado}`);
    if (filtros.cliente) filtrosActivos.push(`Cliente: ${filtros.cliente}`);
    const indicator = document.getElementById('filter-indicator');
    const filterText = document.getElementById('filter-text');
    if (filtrosActivos.length > 0) {
        filterText.textContent = filtrosActivos.join(' | ');
        indicator.style.display = 'block';
    } else {
        indicator.style.display = 'none';
    }
}

// ========== NAVEGACIÓN ==========
function cambiarTabContenido(tabId) {
    document.querySelectorAll('.content-tab').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    const activeTab = document.querySelector(`.content-tab[data-tab="${tabId}"]`);
    if (activeTab) activeTab.classList.add('active');
    const activeContent = document.getElementById(`${tabId}-content`);
    if (activeContent) activeContent.classList.add('active');
    cargarDatosTab(tabId);
}

async function cargarDatosTab(tabId) {
    switch (tabId) {
        case 'movimientos': await cargarMovimientos(); cargarTablaMovimientos(); break;
        case 'ahorros': await cargarAhorros(); cargarTablaAhorros(); break;
        case 'prestamos': await cargarPrestamos(); cargarTablaPrestamos(); break;
        case 'clientes': await cargarClientes(); cargarTablaClientes(); break;
        case 'campanias': await cargarCampanias(); break;
    }
}

// ========== FUNCIONES DE VISTA ==========
function verDetalleCliente(id) {
    const cliente = appState.clientes.find(c => c.id == id);
    if (!cliente) { mostrarNotificacion('Cliente no encontrado', 'error'); return; }
    const mensaje = `👤 Cliente: ${cliente.nombre}\n📝 Identificación: ${cliente.identificacion}\n📞 Teléfono: ${cliente.telefono || 'No especificado'}\n📧 Email: ${cliente.email || 'No especificado'}\n🏠 Dirección: ${cliente.direccion || 'No especificado'}\n💰 Ahorro Total: ${formatearMoneda(cliente.ahorroTotal)}\n📊 Préstamos Activos: ${cliente.prestamosActivos || 0}\n📅 Estado: ${cliente.estado}`;
    alert(mensaje);
}

function editarCliente(id) {
    const cliente = appState.clientes.find(c => c.id == id);
    if (!cliente) { mostrarNotificacion('Cliente no encontrado', 'error'); return; }
    mostrarNotificacion(`Función de edición para cliente ${cliente.nombre} no implementada aún.`, 'info');
}

function verDetallePrestamo(id) {
    const prestamo = appState.prestamos.find(p => p.id == id);
    if (!prestamo) { mostrarNotificacion('Préstamo no encontrado', 'error'); return; }
    actualizarEstadoPorMora(prestamo);
    const totalPagar = calcularTotalPagar(prestamo);
    const interesOrdinario = calcularInteresOrdinarioVencido(prestamo);
    const interesMora = calcularInteresMora(prestamo);
    const multa = calcularMultaMora(prestamo);
    const mensaje = `📋 Préstamo: ${prestamo.prestamo || 'N/A'}\n👤 Cliente: ${prestamo.cliente || 'N/A'}\n📅 Desembolso: ${formatearFecha(prestamo.disbursement_date || prestamo.fechaDesembolso)}\n💰 Monto Original: ${formatearMoneda(prestamo.montoOriginal)}\n💵 Saldo Capital: ${formatearMoneda(prestamo.saldoPendiente)}\n⚠️  Días Mora: ${prestamo.diasMora || 0}\n📈 Interés Ordinario Vencido: ${formatearMoneda(interesOrdinario)}\n💸 Interés Mora Acumulado: ${formatearMoneda(interesMora)}\n💰 Multa por mora prolongada: ${formatearMoneda(multa)}\n💰 TOTAL A PAGAR: ${formatearMoneda(totalPagar)}\n📊 Tasa Interés: ${prestamo.tasaInteres}%\n📅 Próximo Vencimiento: ${formatearFecha(prestamo.proximoVencimiento)}\n📊 Cuotas: ${prestamo.cuotasPagadas} de ${prestamo.plazoTotal} ${prestamo.unidadTiempo || 'meses'}\n📈 Estado: ${prestamo.estado}`;
    alert(mensaje);
}

async function registrarPagoPrestamo(id) {
    try {
        console.log("Abriendo modal de pago para préstamo:", id);
        await openModal('pago');

        setTimeout(async () => {
            const select = document.getElementById('pago-prestamo');
            const prestamo = appState.prestamos.find(p => p.id == id);

            if (!prestamo) {
                mostrarNotificacion('Préstamo no encontrado', 'error');
                return;
            }

            if (prestamo.saldoPendiente <= 0) {
                mostrarNotificacion('Este préstamo ya no tiene saldo pendiente', 'warning');
                closeModal('pago');
                return;
            }

            if (prestamo.estado === 'Pagado' && prestamo.saldoPendiente > 0) {
                mostrarNotificacion('Atención: El préstamo está marcado como pagado pero tiene saldo pendiente. Se corregirá automáticamente al registrar el pago.', 'warning');
            }

            if (select) {
                select.value = id;
                select.dispatchEvent(new Event('change'));
            }

            actualizarInfoPagoModal(prestamo);

            const totalPagar = calcularTotalPagar(prestamo);
            const montoInput = document.getElementById('pago-monto');
            if (montoInput) {
                montoInput.value = totalPagar.toFixed(2);
            }
        }, 500);
    } catch (error) {
        console.error('❌ Error preparando pago:', error);
        mostrarNotificacion('Error al cargar información del préstamo', 'error');
    }
}

function actualizarInfoPagoModal(prestamo) {
    const saldoCapital = prestamo.saldoPendiente || 0;
    const interesOrdinario = calcularInteresOrdinarioVencido(prestamo);
    const interesMora = calcularInteresMora(prestamo);
    const multa = calcularMultaMora(prestamo);
    const totalPagar = saldoCapital + interesOrdinario + interesMora + multa;
    const cuota = prestamo.monthlyPayment || 0;

    const clienteInfo = document.getElementById('pago-cliente-info');
    const saldoInfo = document.getElementById('pago-saldo-info');
    const cuotaInfo = document.getElementById('pago-cuota-info');
    const moraInfo = document.getElementById('pago-mora-info');
    const multaInfo = document.getElementById('pago-multa-info');
    const cargosInfo = document.getElementById('pago-cargos-info');
    const totalInfo = document.getElementById('pago-total-info');

    if (clienteInfo) clienteInfo.textContent = prestamo.cliente || '-';
    if (saldoInfo) saldoInfo.textContent = formatearMoneda(saldoCapital).replace('US$', '').trim();
    if (cuotaInfo) cuotaInfo.textContent = formatearMoneda(cuota).replace('US$', '').trim();
    if (moraInfo) moraInfo.textContent = formatearMoneda(interesMora).replace('US$', '').trim();
    if (multaInfo) multaInfo.textContent = formatearMoneda(multa).replace('US$', '').trim();
    if (cargosInfo) cargosInfo.textContent = formatearMoneda(prestamo.cargosAdicionales || 0).replace('US$', '').trim();
    if (totalInfo) totalInfo.textContent = formatearMoneda(totalPagar).replace('US$', '').trim();
}

function abrirRetiroAhorro(id) {
    const ahorro = appState.ahorros.find(a => a.id == id);
    if (!ahorro) {
        mostrarNotificacion('Cuenta no encontrada', 'error');
        return;
    }
    document.getElementById('retiro-cuenta-id').value = ahorro.id;
    document.getElementById('retiro-cuenta-numero').value = ahorro.cuenta || '';
    document.getElementById('retiro-cliente-nombre').value = ahorro.cliente || '';
    document.getElementById('retiro-saldo-disponible').value = formatearMoneda(ahorro.saldoActual).replace('US$', '').trim();
    document.getElementById('retiro-fecha').value = new Date().toISOString().split('T')[0];
    document.getElementById('retiro-monto').value = '';
    document.getElementById('retiro-motivo').value = '';
    document.getElementById('retiro-descripcion').value = '';
    openModal('retiro');
}

function verHistorialAhorro(id) {
    const ahorro = appState.ahorros.find(a => a.id == id);
    if (!ahorro) {
        mostrarNotificacion('Cuenta no encontrada', 'error');
        return;
    }

    const movimientosAhorro = appState.movimientos.filter(m =>
        (m.related_entity_id && m.related_entity_id == id && m.related_entity_type === 'savings') ||
        (m.cliente === ahorro.cliente && (m.tipo === 'deposito_ahorro' || m.tipo === 'retiro_ahorro' || m.tipo === 'interes'))
    );

    movimientosAhorro.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

    const modal = document.getElementById('historialAhorroModal');
    if (!modal) {
        mostrarNotificacion('No se encontró el modal de historial', 'error');
        return;
    }

    const titulo = document.getElementById('historial-ahorro-titulo');
    if (titulo) titulo.textContent = `Historial de ${ahorro.cuenta} - ${ahorro.cliente}`;

    const tbody = document.getElementById('historial-ahorro-body');
    if (!tbody) return;

    if (movimientosAhorro.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center">No hay movimientos para esta cuenta<\/td><\/tr>';
    } else {
        tbody.innerHTML = movimientosAhorro.map(m => `
            <tr>
                <td>${formatearFecha(m.fecha)}<\/td>
                <td>${formatearTipoMovimiento(m.tipo)}<\/td>
                <td>${m.concepto || '-'}<\/td>
                <td class="${m.monto > 0 ? 'positive' : 'negative'}">${m.monto > 0 ? '+' : ''}${formatearMoneda(m.monto)}<\/td>
                <td>${formatearMoneda(m.saldo || 0)}<\/td>
            <\/tr>
        `).join('');
    }

    modal.style.display = 'flex';
}

function cerrarHistorialAhorro() {
    const modal = document.getElementById('historialAhorroModal');
    if (modal) modal.style.display = 'none';
}

// ========== FUNCIONES DE REFINANCIAMIENTO ==========
let refinanciamientoLoanId = null;

async function abrirRefinanciamiento(loanId) {
    refinanciamientoLoanId = loanId;
    const prestamo = appState.prestamos.find(p => p.id == loanId);
    if (!prestamo) {
        mostrarNotificacion('Préstamo no encontrado', 'error');
        return;
    }

    const interesPagado = prestamo.interes_pagado || false;

    const modal = document.getElementById('refinanciarModal');
    const step1 = document.getElementById('refinanciar-step1');
    const step2 = document.getElementById('refinanciar-step2');
    const mensajeInteres = document.getElementById('refinanciar-mensaje-interes');
    const btnPagarIntereses = document.getElementById('refinanciar-pagar-intereses');
    const btnSiguiente = document.getElementById('refinanciar-siguiente');
    const btnConfirmar = document.getElementById('refinanciar-confirmar');

    if (!interesPagado) {
        step1.style.display = 'block';
        step2.style.display = 'none';
        mensajeInteres.textContent = 'Los intereses de este préstamo no están completamente pagados. Debe pagarlos antes de refinanciar.';
        btnPagarIntereses.style.display = 'inline-block';
        btnSiguiente.style.display = 'none';
        btnConfirmar.style.display = 'none';
    } else {
        step1.style.display = 'none';
        step2.style.display = 'block';
        btnConfirmar.style.display = 'inline-block';
        document.getElementById('refinanciar-prestamo-id').value = prestamo.id;
        document.getElementById('refinanciar-monto').value = prestamo.saldoPendiente.toFixed(2);
        document.getElementById('refinanciar-tasa').value = prestamo.tasaInteres;
        document.getElementById('refinanciar-plazo').value = prestamo.plazoTotal;
        document.getElementById('refinanciar-frecuencia').value = prestamo.unidadTiempo || 'mensual';
        document.getElementById('refinanciar-fecha').value = new Date().toISOString().split('T')[0];
        document.getElementById('refinanciar-cargos').value = '0';
        document.getElementById('refinanciar-garantia').value = prestamo.garantia || '';
        document.getElementById('refinanciar-descripcion').value = '';
    }

    modal.style.display = 'flex';
}

async function pagarInteresesRefinanciamiento() {
    try {
        const prestamo = appState.prestamos.find(p => p.id == refinanciamientoLoanId);
        if (!prestamo) throw new Error('Préstamo no encontrado');

        const response = await ApiService.post(API_CONFIG.endpoints.pagarIntereses, {
            loan_id: refinanciamientoLoanId
        });

        if (response.success) {
            mostrarNotificacion('Intereses pagados correctamente', 'success');
            await cargarPrestamos();
            document.getElementById('refinanciar-step1').style.display = 'none';
            document.getElementById('refinanciar-step2').style.display = 'block';
            document.getElementById('refinanciar-confirmar').style.display = 'inline-block';
            const prestamoActualizado = appState.prestamos.find(p => p.id == refinanciamientoLoanId);
            document.getElementById('refinanciar-monto').value = prestamoActualizado.saldoPendiente.toFixed(2);
            document.getElementById('refinanciar-tasa').value = prestamoActualizado.tasaInteres;
            document.getElementById('refinanciar-plazo').value = prestamoActualizado.plazoTotal;
            document.getElementById('refinanciar-frecuencia').value = prestamoActualizado.unidadTiempo || 'mensual';
        } else {
            throw new Error(response.message || 'Error al pagar intereses');
        }
    } catch (error) {
        logDebug('❌ Error pagando intereses:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

async function confirmarRefinanciamiento() {
    try {
        const monto = parseNumber(document.getElementById('refinanciar-monto').value);
        const tasa = parseNumber(document.getElementById('refinanciar-tasa').value);
        const plazo = parseInt(document.getElementById('refinanciar-plazo').value, 10);
        const frecuencia = document.getElementById('refinanciar-frecuencia').value;
        const fecha = document.getElementById('refinanciar-fecha').value;
        const cargos = parseNumber(document.getElementById('refinanciar-cargos').value) || 0;
        const garantia = document.getElementById('refinanciar-garantia').value;
        const descripcion = document.getElementById('refinanciar-descripcion').value;

        if (!monto || monto <= 0) throw new Error('Monto inválido');
        if (!tasa || tasa < 0) throw new Error('Tasa inválida');
        if (!plazo || plazo <= 0) throw new Error('Plazo inválido');

        const data = {
            loan_id: refinanciamientoLoanId,
            new_amount: monto.toFixed(2),
            new_interest_rate: tasa.toFixed(2),
            new_term_months: plazo,
            new_payment_frequency: frecuencia,
            new_disbursement_date: fecha,
            additional_charges: cargos.toFixed(2),
            collateral: garantia,
            description: descripcion
        };

        const response = await ApiService.post(API_CONFIG.endpoints.refinanciarPrestamo, data);
        if (response.success) {
            mostrarNotificacion('Préstamo refinanciado exitosamente', 'success');
            closeModal('refinanciar');
            await cargarPrestamos();
            await cargarMovimientos();
            actualizarUI();
        } else {
            throw new Error(response.message || 'Error al refinanciar');
        }
    } catch (error) {
        logDebug('❌ Error refinanciando:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

function cerrarRefinanciamiento() {
    closeModal('refinanciar');
    refinanciamientoLoanId = null;
}

// ========== PERDONAR INTERESES (MEJORADO) ==========
let perdonInteresLoanId = null;

async function perdonarInteres(loanId) {
    try {
        const prestamo = appState.prestamos.find(p => p.id == loanId);
        if (!prestamo) {
            mostrarNotificacion('Préstamo no encontrado', 'error');
            return;
        }

        const capital = prestamo.saldoPendiente;
        const interesOrdinario = calcularInteresOrdinarioVencido(prestamo);
        const interesMora = calcularInteresMora(prestamo);
        const totalActual = capital + interesOrdinario + interesMora;

        const modalHtml = `
            <div id="perdonInteresModal" class="modal-overlay active">
                <div class="modal">
                    <div class="modal-header">
                        <h3><i class="fas fa-hand-holding-heart"></i> Perdonar Intereses</h3>
                        <button class="modal-close" onclick="cerrarPerdonInteres()">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-bottom: 20px;">
                            <p><strong>Préstamo:</strong> ${prestamo.prestamo}</p>
                            <p><strong>Cliente:</strong> ${prestamo.cliente}</p>
                            <p><strong>Capital pendiente:</strong> ${formatearMoneda(capital)}</p>
                            <p><strong>Interés ordinario vencido:</strong> ${formatearMoneda(interesOrdinario)}</p>
                            <p><strong>Interés de mora actual:</strong> ${formatearMoneda(interesMora)}</p>
                            <p><strong>Total a pagar sin condonación:</strong> ${formatearMoneda(totalActual)}</p>
                        </div>
                        <div class="form-group">
                            <label for="montoPerdonar" class="form-label">Monto a perdonar (interés)</label>
                            <input type="number" id="montoPerdonar" class="form-input" step="0.01" value="${(interesOrdinario + interesMora).toFixed(2)}" min="0" max="${(interesOrdinario + interesMora)}">
                            <small class="text-muted">Ingrese 0 para no perdonar, o un valor menor o igual al total de intereses.</small>
                        </div>
                        <div class="form-group">
                            <label for="nuevoTotalPagar" class="form-label">Nuevo total a pagar (capital + interés restante)</label>
                            <input type="text" id="nuevoTotalPagar" class="form-input" readonly style="background: #e9ecef;">
                        </div>
                        <div class="form-group">
                            <label for="montoCobrar" class="form-label">Monto a cobrar (opcional)</label>
                            <input type="number" id="montoCobrar" class="form-input" step="0.01" placeholder="Dejar vacío si solo se condona">
                            <small class="text-muted">Si se registra un cobro, se actualizará el saldo pendiente.</small>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" onclick="cerrarPerdonInteres()">Cancelar</button>
                        <button class="btn btn-success" onclick="confirmarPerdonInteres(${loanId})">Aplicar Condonación</button>
                    </div>
                </div>
            </div>
        `;

        const existingModal = document.getElementById('perdonInteresModal');
        if (existingModal) existingModal.remove();
        document.body.insertAdjacentHTML('beforeend', modalHtml);

        const montoPerdonarInput = document.getElementById('montoPerdonar');
        const nuevoTotalInput = document.getElementById('nuevoTotalPagar');
        const actualizarNuevoTotal = () => {
            const perdon = parseFloat(montoPerdonarInput.value) || 0;
            const interesesTotales = interesOrdinario + interesMora;
            const nuevoTotal = capital + (interesesTotales - perdon);
            nuevoTotalInput.value = formatearMoneda(nuevoTotal);
        };
        montoPerdonarInput.addEventListener('input', actualizarNuevoTotal);
        actualizarNuevoTotal();

        perdonInteresLoanId = loanId;
    } catch (error) {
        console.error('Error en perdonarInteres:', error);
        mostrarNotificacion('Error al preparar la condonación', 'error');
    }
}

function cerrarPerdonInteres() {
    const modal = document.getElementById('perdonInteresModal');
    if (modal) modal.remove();
    perdonInteresLoanId = null;
}

async function confirmarPerdonInteres(loanId) {
    try {
        const montoPerdonar = parseFloat(document.getElementById('montoPerdonar').value);
        const montoCobrar = parseFloat(document.getElementById('montoCobrar').value) || null;

        if (isNaN(montoPerdonar) || montoPerdonar < 0) {
            mostrarNotificacion('Monto a perdonar inválido', 'warning');
            return;
        }

        const prestamo = appState.prestamos.find(p => p.id == loanId);
        if (!prestamo) throw new Error('Préstamo no encontrado');

        const interesesTotales = calcularInteresOrdinarioVencido(prestamo) + calcularInteresMora(prestamo);
        if (montoPerdonar > interesesTotales) {
            mostrarNotificacion(`El monto a perdonar no puede superar el total de intereses (${formatearMoneda(interesesTotales)})`, 'warning');
            return;
        }

        const response = await ApiService.post(API_CONFIG.endpoints.perdonarInteres, {
            loan_id: loanId,
            monto_perdonar: montoPerdonar,
            monto_cobrar: montoCobrar
        });

        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            cerrarPerdonInteres();
            await cargarPrestamos();
            await cargarMovimientos();
            actualizarUI();
        } else {
            throw new Error(response.message || 'Error al perdonar interés');
        }
    } catch (error) {
        console.error('Error en confirmarPerdonInteres:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

// ========== NOTIFICACIONES ==========
function mostrarNotificacion(mensaje, tipo = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${tipo}`;
    notification.innerHTML = `<div class="notification-content"><span>${mensaje}</span><button class="notification-close">&times;</button></div>`;
    notification.style.cssText = `position: fixed; top: 20px; right: 20px; padding: 15px 20px; border-radius: 5px; color: white; z-index: 10000; min-width: 300px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); animation: slideIn 0.3s ease-out;`;
    const colors = { success: '#28a745', error: '#dc3545', info: '#17a2b8', warning: '#ffc107' };
    notification.style.backgroundColor = colors[tipo] || colors.info;
    if (tipo === 'warning') notification.style.color = '#212529';
    document.body.appendChild(notification);
    notification.querySelector('.notification-close').addEventListener('click', () => notification.remove());
    setTimeout(() => { if (notification.parentElement) notification.remove(); }, 5000);
}

// ========== SINCRONIZACIÓN ==========
async function sincronizarDatos() {
    try {
        mostrarNotificacion('🔄 Sincronizando datos...', 'info');
        await cargarDatosIniciales();
        mostrarNotificacion('✅ Datos sincronizados', 'success');
    } catch (error) {
        logDebug('❌ Error sincronizando:', error);
        mostrarNotificacion('Error sincronizando', 'error');
    }
}

async function recargarPrestamos() {
    mostrarNotificacion('🔄 Recargando lista de préstamos...', 'info');
    await cargarPrestamos();
    cargarTablaPrestamos();
    mostrarNotificacion(`✅ ${appState.prestamos.length} préstamos cargados`, 'success');
}

// ========== PROXIMOS VENCIMIENTOS ==========
async function cargarProximosVencimientos() {
    try {
        const container = document.getElementById('proximos-vencimientos');
        if (!container) return;
        let vencimientos = [];
        if (!FORZAR_MODO_LOCAL && appState.clientId) {
            try {
                const response = await ApiService.get(API_CONFIG.endpoints.proximosVencimientos);
                if (response.success) vencimientos = response.vencimientos || [];
            } catch (error) {
                logDebug('⚠️  Error cargando vencimientos:', error);
            }
        }
        if (vencimientos.length === 0) {
            vencimientos = appState.prestamos
                .filter(p => p.estado === 'Al día' || p.estado === 'active')
                .slice(0, 5)
                .map(p => ({ fecha: p.proximoVencimiento, prestamo: p.prestamo, cliente: p.cliente }));
        }
        if (vencimientos.length === 0) {
            container.innerHTML = '<div class="reminder-item"><div class="reminder-text">No hay vencimientos próximos</div></div>';
            return;
        }
        container.innerHTML = vencimientos.map(v => `<div class="reminder-item"><div class="reminder-date">${formatearFechaCorta(v.fecha)}</div><div class="reminder-text">${v.prestamo} - ${v.cliente}</div></div>`).join('');
    } catch (error) {
        logDebug('❌ Error cargando vencimientos:', error);
    }
}

// ========== FUNCIONES DE DEBUG ==========
function debugPrestamos() {
    console.log("=== DEBUG PRÉSTAMOS ===");
    appState.prestamos.forEach((p, i) => {
        console.log(`${i + 1}. ${p.prestamo}: Estado=${p.estado}, Saldo=${p.saldoPendiente}, InterésOrd=${calcularInteresOrdinarioVencido(p)}, Mora=${calcularInteresMora(p)}, Multa=${calcularMultaMora(p)}, DíasMora=${p.diasMora}`);
    });
    console.log("======================");
}

function verificarCalculoP0014() {
    const prestamo = appState.prestamos.find(p => p.prestamo === 'P-007-0011');
    if (!prestamo) {
        console.log("Préstamo P-007-0011 no encontrado");
        return;
    }
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
    const interesOrdinario = calcularInteresOrdinarioVencido(prestamo);
    const interesMora = calcularInteresMora(prestamo);
    console.log("=== CÁLCULO CORRECTO ===");
    console.log(`Capital: ${prestamo.saldoPendiente}`);
    console.log(`Días mora: ${diasMora}`);
    console.log(`Interés ordinario vencido: ${interesOrdinario.toFixed(2)}`);
    console.log(`Interés mora: ${interesMora.toFixed(2)}`);
    console.log(`Total: ${(prestamo.saldoPendiente + interesOrdinario + interesMora).toFixed(2)}`);
}

function calcularMoraForzada() {
    console.log("=== RECALCULANDO MORA MANUALMENTE ===");
    let totalMora = 0;
    let actualizados = 0;
    appState.prestamos.forEach(prestamo => {
        if (prestamo.saldoPendiente > 0 && prestamo.proximoVencimiento) {
            const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
            if (diasMora > 0 && prestamo.estado !== 'Pagado') {
                const interesOrdinario = calcularInteresOrdinarioVencido(prestamo);
                const interesMora = calcularInteresMora(prestamo);
                prestamo.diasMora = diasMora;
                prestamo.interesMoraAcumulado = interesOrdinario + interesMora;
                prestamo.estado = 'En mora';
                totalMora += interesMora;
                actualizados++;
                console.log(`${prestamo.prestamo}: ${diasMora} días, InterésOrd: $${interesOrdinario.toFixed(2)}, Mora: $${interesMora.toFixed(2)}`);
            }
        }
    });
    console.log(`\n=== RESUMEN ===`);
    console.log(`Préstamos actualizados: ${actualizados}`);
    console.log(`Mora total calculada: $${totalMora.toFixed(2)}`);
    cargarTablaPrestamos();
    mostrarNotificacion(`Mora calculada para ${actualizados} préstamos`, 'success');
}

function verDatosReales() {
    console.log("=== DATOS REALES EN MEMORIA ===");
    console.log("--- CLIENTES ---");
    appState.clientes.forEach((c, i) => console.log(`${i + 1}. ID: ${c.id}, Nombre: "${c.nombre}", Email: ${c.email}`));
    console.log("--- PRÉSTAMOS ---");
    appState.prestamos.forEach((p, i) => {
        console.log(`${i + 1}. ${p.prestamo}:`);
        console.log(`   Cliente: ${p.cliente}`);
        console.log(`   Saldo: ${p.saldoPendiente}`);
        console.log(`   Fecha Desembolso: ${p.disbursement_date || p.fechaDesembolso}`);
        console.log(`   Próximo Vencimiento: ${p.proximoVencimiento}`);
        console.log(`   Estado: ${p.estado}`);
        console.log(`   Plazo: ${p.plazoTotal} ${p.unidadTiempo}`);
        console.log(`   Cuotas Pagadas: ${p.cuotasPagadas}`);
        console.log(`   Días Mora: ${p.diasMora}`);
    });
    console.log("--- AHORROS ---");
    appState.ahorros.forEach((a, i) => console.log(`${i + 1}. ID: ${a.id}, Cuenta: "${a.cuenta}", Cliente: ${a.cliente}, Saldo: ${a.saldoActual}`));
    console.log("===============================");
}

// ========== GENERACIÓN DE REPORTE EXCEL ==========
async function generarReporte() {
    try {
        mostrarNotificacion('Generando reporte...', 'info');
        await sincronizarDatos();
        const wb = XLSX.utils.book_new();

        const resumenData = [
            ['RESUMEN FINANCIERO', ''],
            ['Fecha de generación', new Date().toLocaleString()],
            ['', ''],
            ['Indicador', 'Valor'],
            ['Total Ahorrado', formatearMoneda(appState.ahorros.reduce((sum, a) => sum + (a.saldoActual || 0), 0))],
            ['Préstamos Activos', appState.prestamos.filter(p => p.estado !== 'Pagado').length],
            ['Préstamos en Mora', appState.prestamos.filter(p => p.estado === 'En mora').length],
            ['Ingresos del Período', formatearMoneda(calcularIngresosEgresos().ingresosMes)],
            ['Egresos del Período', formatearMoneda(calcularIngresosEgresos().egresosMes)],
            ['Flujo Neto del Período', formatearMoneda(calcularIngresosEgresos().flujoNeto)],
            ['Ganancia por Intereses', formatearMoneda(calcularInteresesCobrados())],
        ];
        const wsResumen = XLSX.utils.aoa_to_sheet(resumenData);
        XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');

        const ingresos = appState.movimientos.filter(m =>
            ['pago_prestamo', 'deposito_ahorro', 'interes', 'cargo_adicional', 'otros_ingresos', 'ajuste_contable'].includes(m.tipo)
        ).map(m => ({
            Fecha: formatearFecha(m.fecha),
            Cliente: m.cliente || '',
            Tipo: formatearTipoMovimiento(m.tipo),
            Concepto: m.concepto || '',
            Monto: m.monto || 0
        }));
        const wsIngresos = XLSX.utils.json_to_sheet(ingresos, { header: ['Fecha', 'Cliente', 'Tipo', 'Concepto', 'Monto'] });
        XLSX.utils.book_append_sheet(wb, wsIngresos, 'Ingresos');

        const egresos = appState.movimientos.filter(m =>
            ['desembolso_prestamo', 'retiro_ahorro', 'otros_egresos'].includes(m.tipo)
        ).map(m => ({
            Fecha: formatearFecha(m.fecha),
            Cliente: m.cliente || '',
            Tipo: formatearTipoMovimiento(m.tipo),
            Concepto: m.concepto || '',
            Monto: Math.abs(m.monto) || 0
        }));
        const wsEgresos = XLSX.utils.json_to_sheet(egresos, { header: ['Fecha', 'Cliente', 'Tipo', 'Concepto', 'Monto'] });
        XLSX.utils.book_append_sheet(wb, wsEgresos, 'Egresos');

        const intereses = appState.prestamos.map(p => {
            const interesProgramado = (p.montoOriginal || 0) * ((p.tasaInteres || 0) / 100) * (p.plazoTotal || 1);
            const interesOrdinarioVencido = calcularInteresOrdinarioVencido(p);
            const interesMora = calcularInteresMora(p);
            const multa = calcularMultaMora(p);
            return {
                Préstamo: p.prestamo || '',
                Cliente: p.cliente || '',
                'Monto Original': p.montoOriginal || 0,
                'Tasa Interés (%)': p.tasaInteres || 0,
                Plazo: p.plazoTotal || 1,
                'Interés Programado': interesProgramado,
                'Interés Ordinario Vencido': interesOrdinarioVencido,
                'Días Mora': p.diasMora || 0,
                'Interés Mora': interesMora,
                'Multa': multa,
                'Total Intereses': interesProgramado + interesOrdinarioVencido + interesMora + multa
            };
        });
        const wsIntereses = XLSX.utils.json_to_sheet(intereses, {
            header: ['Préstamo', 'Cliente', 'Monto Original', 'Tasa Interés (%)', 'Plazo', 'Interés Programado', 'Interés Ordinario Vencido', 'Días Mora', 'Interés Mora', 'Multa', 'Total Intereses']
        });
        XLSX.utils.book_append_sheet(wb, wsIntereses, 'Intereses por Préstamo');

        const prestamosActivos = appState.prestamos.filter(p => p.estado !== 'Pagado').map(p => ({
            Préstamo: p.prestamo || '',
            Cliente: p.cliente || '',
            'Monto Original': p.montoOriginal || 0,
            'Saldo Pendiente': p.saldoPendiente || 0,
            'Tasa Interés (%)': p.tasaInteres || 0,
            'Próximo Vencimiento': formatearFecha(p.proximoVencimiento),
            'Días Mora': p.diasMora || 0,
            'Interés Ordinario Vencido': calcularInteresOrdinarioVencido(p),
            'Interés Mora': calcularInteresMora(p),
            'Multa': calcularMultaMora(p),
            'Total a Pagar': calcularTotalPagar(p),
            Estado: p.estado || ''
        }));
        const wsPrestamos = XLSX.utils.json_to_sheet(prestamosActivos, {
            header: ['Préstamo', 'Cliente', 'Monto Original', 'Saldo Pendiente', 'Tasa Interés (%)', 'Próximo Vencimiento', 'Días Mora', 'Interés Ordinario Vencido', 'Interés Mora', 'Multa', 'Total a Pagar', 'Estado']
        });
        XLSX.utils.book_append_sheet(wb, wsPrestamos, 'Préstamos Activos');

        const ahorrosData = appState.ahorros.map(a => ({
            Cuenta: a.cuenta || '',
            Cliente: a.cliente || '',
            'Fecha Apertura': formatearFecha(a.fechaApertura),
            'Saldo Actual': a.saldoActual || 0,
            'Interés Acumulado': a.interesAcumulado || 0,
            Estado: a.estado || ''
        }));
        const wsAhorros = XLSX.utils.json_to_sheet(ahorrosData, {
            header: ['Cuenta', 'Cliente', 'Fecha Apertura', 'Saldo Actual', 'Interés Acumulado', 'Estado']
        });
        XLSX.utils.book_append_sheet(wb, wsAhorros, 'Ahorros');

        const nombreArchivo = `Reporte_Finanzas_${new Date().toISOString().split('T')[0]}.xlsx`;
        XLSX.writeFile(wb, nombreArchivo);
        mostrarNotificacion('Reporte generado exitosamente', 'success');
    } catch (error) {
        logDebug('❌ Error generando reporte:', error);
        mostrarNotificacion('Error al generar el reporte', 'error');
    }
}

function calcularInteresesCobrados() {
    return appState.prestamos.reduce((sum, p) => {
        const interesProgramado = (p.montoOriginal || 0) * ((p.tasaInteres || 0) / 100) * (p.plazoTotal || 1);
        const interesOrdinarioVencido = calcularInteresOrdinarioVencido(p);
        const interesMora = calcularInteresMora(p);
        const multa = calcularMultaMora(p);
        return sum + interesProgramado + interesOrdinarioVencido + interesMora + multa;
    }, 0);
}

// ========== FUNCIONES DE OBRA SOCIAL / CAMPAÑAS ==========
let campañas = [];
let compromisosActuales = [];

async function cargarCampanias() {
    try {
        const response = await ApiService.get(API_CONFIG.endpoints.campanias);
        if (response.success) {
            campañas = response.campanias || [];
            logDebug(`✅ Campañas cargadas: ${campañas.length}`);
            cargarTablaCampanias();
        } else {
            campañas = [];
        }
    } catch (error) {
        logDebug('❌ Error cargando campañas:', error.message);
        campañas = [];
    }
}

function cargarTablaCampanias() {
    const tbody = document.getElementById('campanias-body');
    const counter = document.getElementById('campanias-counter');
    if (!tbody) return;

    let campaniasFiltradas = [...campañas];
    const { estado } = appState.filtros;
    if (estado) {
        campaniasFiltradas = campaniasFiltradas.filter(c => c.estado && c.estado.toLowerCase().includes(estado.toLowerCase()));
    }

    if (counter) counter.textContent = `${campaniasFiltradas.length} campaña${campaniasFiltradas.length !== 1 ? 's' : ''}`;

    if (campaniasFiltradas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center">No hay campañas<\/td><\/tr>';
        return;
    }

    tbody.innerHTML = campaniasFiltradas.map(c => {
        const progreso = c.progreso || 0;
        const claseProgreso = progreso < 30 ? 'bajo' : progreso < 70 ? 'medio' : 'alto';
        return `
        <tr>
            <td>${c.nombre}<\/td>
            <td>${c.descripcion || ''}<\/td>
            <td>${formatearMoneda(c.meta_monto)}<\/td>
            <td>${formatearMoneda(c.total_aportes)}<\/td>
            <td>
                <div class="cuotas-progress">
                    <span class="cuotas-text">${progreso}%</span>
                    <div class="progress-bar"><div class="progress-fill ${claseProgreso}" style="width: ${progreso}%"></div></div>
                </div>
            <\/td>
            <td>${formatearFecha(c.fecha_inicio)}<\/td>
            <td>${c.fecha_fin ? formatearFecha(c.fecha_fin) : 'N/A'}<\/td>
            <td><span class="badge badge-${getBadgeType(c.estado)}">${c.estado}<\/span><\/td>
            <td>
                <div class="action-btn-group">
                    <button class="action-btn" onclick="verDetalleCampania(${c.id})" title="Ver detalles"><i class="fas fa-eye"><\/i><\/button>
                    <button class="action-btn success" onclick="abrirModalAporte(${c.id}, '${c.nombre}')" title="Registrar aporte"><i class="fas fa-donate"><\/i><\/button>
                    <button class="action-btn info" onclick="mostrarCompromisos(${c.id})" title="Gestionar compromisos"><i class="fas fa-tasks"><\/i><\/button>
                    ${c.estado === 'activa' ? `
                    <button class="action-btn warning" onclick="finalizarCampania(${c.id})" title="Finalizar campaña"><i class="fas fa-check-circle"><\/i><\/button>
                    ` : ''}
                </div>
            <\/td>
        <\/tr>
        `;
    }).join('');
}

async function mostrarCompromisos(campaniaId) {
    try {
        const response = await ApiService.get(`${API_CONFIG.endpoints.compromisosCampania}/${campaniaId}`);
        if (response.success) {
            compromisosActuales = response.compromisos || [];
            const campania = campañas.find(c => c.id == campaniaId);
            if (!campania) return;

            const panel = document.getElementById('compromisos-panel');
            const titulo = document.getElementById('compromisos-campania-titulo');
            const tbody = document.getElementById('compromisos-body');

            if (titulo) titulo.textContent = `Compromisos - ${campania.nombre}`;

            if (tbody) {
                if (compromisosActuales.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="5" class="text-center">No hay compromisos registrados<\/td><\/tr>';
                } else {
                    tbody.innerHTML = compromisosActuales.map(c => `
                        <tr>
                            <td>${c.cliente}<\/td>
                            <td>${formatearMoneda(c.monto)}<\/td>
                            <td><span class="badge badge-${c.pagado ? 'success' : 'warning'}">${c.pagado ? 'Pagado' : 'Pendiente'}<\/span><\/td>
                            <td>${c.fecha_compromiso ? formatearFecha(c.fecha_compromiso) : '-'}<\/td>
                            <td>
                                ${!c.pagado ? `
                                    <button class="action-btn success" onclick="marcarCompromisoPagado(${c.id}, ${campaniaId})" title="Marcar como pagado"><i class="fas fa-check"><\/i><\/button>
                                ` : ''}
                            <\/td>
                        <\/tr>
                    `).join('');
                }
            }

            await cargarSelectCliente('compromiso-cliente');
            const inputCampaniaId = document.getElementById('compromiso-campania-id');
            if (inputCampaniaId) {
                inputCampaniaId.value = campaniaId;
            }

            if (panel) panel.style.display = 'block';
        } else {
            mostrarNotificacion('Error cargando compromisos', 'error');
        }
    } catch (error) {
        logDebug('❌ Error cargando compromisos:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

async function agregarCompromiso() {
    try {
        const campaniaId = document.getElementById('compromiso-campania-id').value;
        const clienteId = document.getElementById('compromiso-cliente').value;
        const monto = parseNumber(document.getElementById('compromiso-monto').value);
        const fechaCompromiso = document.getElementById('compromiso-fecha').value;

        if (!clienteId || monto <= 0) {
            mostrarNotificacion('Complete todos los campos', 'warning');
            return;
        }

        const data = {
            campania_id: parseInt(campaniaId),
            customer_id: parseInt(clienteId),
            monto: monto,
            fecha_compromiso: fechaCompromiso || null
        };

        const response = await ApiService.post(API_CONFIG.endpoints.crearCompromiso, data);
        if (response.success) {
            mostrarNotificacion('Compromiso agregado', 'success');
            document.getElementById('compromiso-monto').value = '';
            document.getElementById('compromiso-fecha').value = '';
            await mostrarCompromisos(campaniaId);
        } else {
            throw new Error(response.message);
        }
    } catch (error) {
        logDebug('❌ Error agregando compromiso:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

async function marcarCompromisoPagado(compromisoId, campaniaId) {
    try {
        const response = await ApiService.post(API_CONFIG.endpoints.marcarCompromisoPagado, {
            compromiso_id: compromisoId
        });
        if (response.success) {
            mostrarNotificacion('Compromiso marcado como pagado', 'success');
            await mostrarCompromisos(campaniaId);
            await cargarCampanias();
        } else {
            throw new Error(response.message);
        }
    } catch (error) {
        logDebug('❌ Error marcando compromiso:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

function cerrarPanelCompromisos() {
    document.getElementById('compromisos-panel').style.display = 'none';
    compromisosActuales = [];
}

async function crearCampania() {
    try {
        const form = document.getElementById('campaniaForm');
        if (!form.checkValidity()) {
            mostrarNotificacion('Complete todos los campos requeridos', 'warning');
            return;
        }
        const data = {
            nombre: document.getElementById('campania-nombre').value.trim(),
            meta_monto: parseNumber(document.getElementById('campania-meta').value),
            fecha_inicio: document.getElementById('campania-fecha-inicio').value,
            fecha_fin: document.getElementById('campania-fecha-fin').value || null,
            descripcion: document.getElementById('campania-descripcion').value.trim()
        };
        if (data.meta_monto <= 0) throw new Error('La meta debe ser mayor a cero');

        const response = await ApiService.post(API_CONFIG.endpoints.crearCampania, data);
        if (response.success) {
            mostrarNotificacion('Campaña creada', 'success');
            closeModal('campania');
            await cargarCampanias();
        } else {
            throw new Error(response.message);
        }
    } catch (error) {
        logDebug('❌ Error creando campaña:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

async function abrirModalAporte(campaniaId, campaniaNombre) {
    await cargarSelectCliente('aporte-cliente');
    document.getElementById('aporte-campania-id').value = campaniaId;
    document.getElementById('aporte-campania-nombre').value = campaniaNombre;
    document.getElementById('aporte-fecha').value = new Date().toISOString().split('T')[0];
    openModal('aporte');
}

async function registrarAporte() {
    try {
        const form = document.getElementById('aporteForm');
        if (!form.checkValidity()) {
            mostrarNotificacion('Complete todos los campos requeridos', 'warning');
            return;
        }
        const data = {
            campania_id: parseInt(document.getElementById('aporte-campania-id').value),
            customer_id: parseInt(document.getElementById('aporte-cliente').value),
            monto: parseNumber(document.getElementById('aporte-monto').value),
            fecha: document.getElementById('aporte-fecha').value,
            metodo: document.getElementById('aporte-metodo').value,
            descripcion: document.getElementById('aporte-descripcion').value
        };
        if (data.monto <= 0) throw new Error('Monto inválido');

        const response = await ApiService.post(API_CONFIG.endpoints.registrarAporte, data);
        if (response.success) {
            mostrarNotificacion('Aporte registrado', 'success');
            closeModal('aporte');
            await cargarCampanias();
        } else {
            throw new Error(response.message);
        }
    } catch (error) {
        logDebug('❌ Error registrando aporte:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

async function verDetalleCampania(id) {
    try {
        const response = await ApiService.get(`${API_CONFIG.endpoints.detalleCampania}${id}`);
        if (!response.success) throw new Error(response.message);
        const campania = response.campania;
        document.getElementById('detalle-campania-nombre').textContent = campania.nombre;
        const tbody = document.getElementById('aportes-body');
        if (campania.aportes.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">No hay aportes registrados<\/td><\/tr>';
        } else {
            tbody.innerHTML = campania.aportes.map(a => `
                <tr>
                    <td>${a.cliente}<\/td>
                    <td>${formatearMoneda(a.monto)}<\/td>
                    <td>${formatearFecha(a.fecha)}<\/td>
                    <td>${a.metodo || '-'}<\/td>
                    <td>${a.descripcion || '-'}<\/td>
                <\/tr>
            `).join('');
        }
        document.getElementById('detalle-campania').style.display = 'block';
    } catch (error) {
        logDebug('❌ Error cargando detalle:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

function cerrarDetalleCampania() {
    document.getElementById('detalle-campania').style.display = 'none';
}

async function finalizarCampania(id) {
    if (!confirm('¿Estás seguro de finalizar esta campaña? No se podrán registrar más aportes.')) return;
    try {
        const response = await ApiService.post(`${API_CONFIG.endpoints.finalizarCampania}${id}/finalizar`, {});
        if (response.success) {
            mostrarNotificacion('Campaña finalizada', 'success');
            await cargarCampanias();
        } else {
            throw new Error(response.message);
        }
    } catch (error) {
        logDebug('❌ Error finalizando campaña:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

// ========== INICIALIZACIÓN ==========
document.addEventListener('DOMContentLoaded', function () {
    inicializarApp();
    configurarEventListeners();
});

async function inicializarApp() {
    try {
        logDebug('🚀 Inicializando aplicación...');
        if (window.userInfo && window.userInfo.success) {
            appState.clientId = window.userInfo.clientId;
            appState.userId = window.userInfo.userId;
            appState.isAdmin = window.userInfo.isAdmin || false;
            const userNameElement = document.getElementById('user-name');
            const userWelcomeElement = document.getElementById('user-welcome');
            if (userNameElement) userNameElement.textContent = window.userInfo.name || 'Usuario';
            if (userWelcomeElement) userWelcomeElement.textContent = `Bienvenido, ${window.userInfo.name || 'Usuario'}`;
            await cargarDatosIniciales();
        } else {
            throw new Error('Usuario no autenticado');
        }
        await cargarProximosVencimientos();
        actualizarTimestamp();
        setTimeout(() => debugPrestamos(), 2000);
        setInterval(aplicarActualizacionMora, 60 * 60 * 1000);
        logDebug('✅ Aplicación inicializada');
    } catch (error) {
        logDebug('❌ Error inicializando:', error);
        mostrarNotificacion('Error cargando la aplicación', 'error');
    }
}

function configurarEventListeners() {
    const filterFechaInicio = document.getElementById('filter-fecha-inicio');
    const filterFechaFin = document.getElementById('filter-fecha-fin');
    const filterTipo = document.getElementById('filter-tipo');
    const filterEstado = document.getElementById('filter-estado');
    const filterCliente = document.getElementById('filter-cliente');
    const clearFilters = document.getElementById('clear-filters');
    if (filterFechaInicio) filterFechaInicio.addEventListener('change', aplicarFiltros);
    if (filterFechaFin) filterFechaFin.addEventListener('change', aplicarFiltros);
    if (filterTipo) filterTipo.addEventListener('change', aplicarFiltros);
    if (filterEstado) filterEstado.addEventListener('change', aplicarFiltros);
    if (filterCliente) filterCliente.addEventListener('input', aplicarFiltros);
    if (clearFilters) clearFilters.addEventListener('click', limpiarFiltros);

    document.querySelectorAll('.content-tab').forEach(tab => {
        tab.addEventListener('click', function () { cambiarTabContenido(this.dataset.tab); });
    });

    const prestamoInputs = ['prestamo-monto', 'prestamo-tasa', 'prestamo-plazo', 'prestamo-cargos-adicionales'];
    prestamoInputs.forEach(id => {
        const input = document.getElementById(id);
        if (input) input.addEventListener('input', calcularCuota);
    });
    const prestamoUnidadTiempo = document.getElementById('prestamo-unidad-tiempo');
    if (prestamoUnidadTiempo) prestamoUnidadTiempo.addEventListener('change', calcularCuota);

    const sincronizarBtn = document.getElementById('sincronizar-btn');
    if (sincronizarBtn) sincronizarBtn.addEventListener('click', sincronizarDatos);

    const recargarPrestamosBtn = document.getElementById('recargar-prestamos-btn');
    if (recargarPrestamosBtn) recargarPrestamosBtn.addEventListener('click', recargarPrestamos);

    const pagoPrestamo = document.getElementById('pago-prestamo');
    if (pagoPrestamo) {
        pagoPrestamo.addEventListener('change', function () {
            const loanId = this.value;
            if (loanId) {
                const prestamo = appState.prestamos.find(p => p.id == loanId);
                if (prestamo) {
                    actualizarInfoPagoModal(prestamo);
                    const totalPagar = calcularTotalPagar(prestamo);
                    const montoInput = document.getElementById('pago-monto');
                    if (montoInput) {
                        montoInput.value = totalPagar.toFixed(2);
                    }
                }
            }
        });
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            const modalesAbiertos = document.querySelectorAll('.modal-overlay.active');
            if (modalesAbiertos.length > 0) {
                const modal = modalesAbiertos[0];
                const id = modal.id;
                const tipo = id.replace('Modal', '');
                closeModal(tipo);
            }
        }
    });
}

// ========== EXPORTAR FUNCIONES GLOBALES ==========
window.openModal = openModal;
window.closeModal = closeModal;
window.registrarPrestamo = registrarPrestamo;
window.registrarAhorro = registrarAhorro;
window.registrarPago = registrarPago;
window.registrarCliente = registrarCliente;
window.retirarAhorro = retirarAhorro;
window.abrirDepositoAhorro = abrirDepositoAhorro;
window.registrarDeposito = registrarDeposito;
window.calcularCuota = calcularCuota;
window.aplicarFiltros = aplicarFiltros;
window.limpiarFiltros = limpiarFiltros;
window.cambiarTabContenido = cambiarTabContenido;
window.verDetalleCliente = verDetalleCliente;
window.editarCliente = editarCliente;
window.verDetallePrestamo = verDetallePrestamo;
window.registrarPagoPrestamo = registrarPagoPrestamo;
window.abrirRetiroAhorro = abrirRetiroAhorro;
window.sincronizarDatos = sincronizarDatos;
window.recargarPrestamos = recargarPrestamos;
window.debugPrestamos = debugPrestamos;
window.verificarCalculoP0014 = verificarCalculoP0014;
window.calcularMoraForzada = calcularMoraForzada;
window.verDatosReales = verDatosReales;
window.generarReporte = generarReporte;
window.cargarCampanias = cargarCampanias;
window.crearCampania = crearCampania;
window.registrarAporte = registrarAporte;
window.verDetalleCampania = verDetalleCampania;
window.cerrarDetalleCampania = cerrarDetalleCampania;
window.finalizarCampania = finalizarCampania;
window.abrirModalAporte = abrirModalAporte;
window.mostrarCompromisos = mostrarCompromisos;
window.agregarCompromiso = agregarCompromiso;
window.marcarCompromisoPagado = marcarCompromisoPagado;
window.cerrarPanelCompromisos = cerrarPanelCompromisos;
window.verHistorialAhorro = verHistorialAhorro;
window.cerrarHistorialAhorro = cerrarHistorialAhorro;
window.abrirRefinanciamiento = abrirRefinanciamiento;
window.pagarInteresesRefinanciamiento = pagarInteresesRefinanciamiento;
window.confirmarRefinanciamiento = confirmarRefinanciamiento;
window.cerrarRefinanciamiento = cerrarRefinanciamiento;
window.perdonarInteres = perdonarInteres;
window.cerrarPerdonInteres = cerrarPerdonInteres;
window.confirmarPerdonInteres = confirmarPerdonInteres;
window.actualizarUI = actualizarUI;

logDebug('✅ finanzas.js cargado correctamente (versión final con interés compuesto, modal mejorado, signos corregidos y fechas sin zona horaria)');
