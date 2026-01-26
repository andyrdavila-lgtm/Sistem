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
        estado: ''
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
        registrarPrestamo: '/api/finanzas/prestamos/registrar',
        registrarPago: '/api/finanzas/pagos/registrar',
        registrarCliente: '/api/finanzas/clientes/registrar',
        proximosVencimientos: '/api/finanzas/proximos-vencimientos',
        userInfo: '/api/finanzas/user-info',
        retirarAhorro: '/api/finanzas/ahorros/retirar',
        registrarRetiro: '/api/finanzas/retiros/registrar',
        login: '/auth/login',
        logout: '/auth/logout',
        syncData: '/api/finanzas/sync-data'
    }
};

// ========== CONFIGURACIÓN FINANCIERA ==========
const CONFIG_MORA = {
    tasaMoraDiaria: 0.04 / 30, // 4% mensual = 0.001333 diario
    diasGracia: 5,
    aplicarInteresCompuesto: true,
    calcularMoraAutomatica: true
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

function formatearFecha(fechaString) {
    if (!fechaString) return 'N/A';
    try {
        const fecha = new Date(fechaString);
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
                } catch {
                    // Ignorar error de parseo
                }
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
        const headers = {
            'Content-Type': 'application/json'
        };
        
        if (appState.sessionToken) {
            headers['Authorization'] = `Bearer ${appState.sessionToken}`;
        }
        
        return headers;
    }
};

// ========== TRANSFORMACIÓN DE DATOS ==========
function transformarPrestamo(prestamo) {
    try {
        console.log("=== TRANSFORMANDO PRÉSTAMO ===");
        console.log("Préstamo original:", prestamo);
        
        // Asegurar que la tasa de mora sea 4% mensual (0.001333 diario)
        let tasaMora = parseFloat(prestamo.tasa_mora) || CONFIG_MORA.tasaMoraDiaria;
        if (Math.abs(tasaMora - 0.001) < 0.0001) { // Si es aproximadamente 0.1%
            tasaMora = 0.04 / 30; // Convertir a 4% mensual
        }
        
        const transformado = {
            id: prestamo.id,
            prestamo: prestamo.loan_number || `P-${prestamo.id}`,
            cliente: prestamo.customer_name || prestamo.cliente || `Cliente ${prestamo.customer_id}`,
            fechaDesembolso: prestamo.disbursement_date,
            proximoVencimiento: prestamo.next_due_date,
            fechaUltimoPago: prestamo.last_payment_date,
            montoOriginal: parseFloat(prestamo.original_amount) || 0,
            saldoPendiente: parseFloat(prestamo.outstanding_balance) || 0,
            tasaInteres: parseFloat(prestamo.interest_rate) || 0,
            monthlyPayment: parseFloat(prestamo.monthly_payment) || 0,
            plazoTotal: parseInt(prestamo.term_months) || 12,
            cuotasPagadas: parseInt(prestamo.payments_made) || 0,
            tasaMora: tasaMora,
            frecuenciaMora: prestamo.late_fee_frequency || 'diario',
            cargosAdicionales: parseFloat(prestamo.additional_charges) || 0,
            unidadTiempo: prestamo.payment_frequency || 'mensual',
            diasMora: parseInt(prestamo.days_late) || 0,
            interesMoraAcumulado: parseFloat(prestamo.accumulated_late_interest) || 0,
            estado: prestamo.status || 'active',
            garantia: prestamo.collateral || '',
            descripcion: prestamo.description || '',
            createdAt: prestamo.created_at
        };
        
        if (!transformado.plazoTotal || transformado.plazoTotal <= 0) {
            transformado.plazoTotal = 12;
        }
        
        console.log("Préstamo transformado:", transformado);
        console.log("==============================");
        
        return transformado;
    } catch (error) {
        logDebug('❌ Error transformando préstamo:', error);
        return prestamo;
    }
}

function transformarCliente(cliente) {
    try {
        console.log("=== TRANSFORMANDO CLIENTE ===");
        console.log("Cliente original:", cliente);
        
        // Buscar nombre en todos los campos posibles
        let nombre = '';
        const posiblesNombres = ['name', 'nombre', 'full_name', 'nombres', 'customer_name'];
        for (const campo of posiblesNombres) {
            if (cliente[campo] && typeof cliente[campo] === 'string') {
                nombre = cliente[campo].trim();
                break;
            }
        }
        if (!nombre) nombre = `Cliente ${cliente.id || ''}`;
        
        // Buscar identificación
        let identificacion = '';
        const posiblesIDs = ['identification', 'identificacion', 'dni', 'cedula', 'ruc'];
        for (const campo of posiblesIDs) {
            if (cliente[campo] && typeof cliente[campo] === 'string') {
                identificacion = cliente[campo].trim();
                break;
            }
        }
        if (!identificacion) identificacion = 'Sin ID';
        
        // Buscar teléfono
        let telefono = '';
        const posiblesTel = ['phone', 'telefono', 'celular', 'telephone'];
        for (const campo of posiblesTel) {
            if (cliente[campo] && typeof cliente[campo] === 'string') {
                telefono = cliente[campo].trim();
                break;
            }
        }
        
        const clienteTransformado = {
            id: cliente.id || 0,
            nombre: nombre,
            identificacion: identificacion,
            telefono: telefono,
            email: (cliente.email || '').trim(),
            direccion: (cliente.address || cliente.direccion || '').trim(),
            informacion_adicional: (cliente.additional_info || cliente.informacion_adicional || '').trim(),
            ahorroTotal: parseFloat(cliente.total_savings || cliente.ahorroTotal || cliente.current_balance || 0),
            prestamosActivos: parseInt(cliente.active_loans || cliente.prestamosActivos || 0),
            estado: cliente.status || cliente.estado || 'Activo',
            fecha_registro: cliente.created_at || cliente.fecha_registro
        };
        
        console.log("Cliente transformado:", clienteTransformado);
        console.log("============================");
        
        return clienteTransformado;
    } catch (error) {
        console.error('❌ Error transformando cliente:', error);
        console.error('Datos del cliente que causaron el error:', cliente);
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
            id: ahorro.id,
            cuenta: ahorro.account_number || '',
            cliente: ahorro.customer_name || '',
            fechaApertura: ahorro.opening_date,
            saldoActual: parseFloat(ahorro.current_balance) || 0,
            interesAcumulado: parseFloat(ahorro.accumulated_interest) || 0,
            estado: ahorro.status || 'Inactivo',
            tipo: ahorro.account_type || 'Ahorros'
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

// ========== CÁLCULOS FINANCIEROS ==========
function calcularProximaFecha(fechaBase, unidadTiempo, incremento = 1) {
    if (!fechaBase) return new Date().toISOString().split('T')[0];
    
    try {
        const fecha = new Date(fechaBase);
        if (isNaN(fecha.getTime())) throw new Error('Fecha inválida');
        
        const nuevaFecha = new Date(fecha);
        const unidad = UNIDADES_TIEMPO[unidadTiempo] || UNIDADES_TIEMPO.mensual;
        
        nuevaFecha.setDate(nuevaFecha.getDate() + (unidad.dias * incremento));
        return nuevaFecha.toISOString().split('T')[0];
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

function calcularInteresMora(prestamo) {
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
    
    if (diasMora <= 0) {
        return prestamo.interesMoraAcumulado || 0;
    }
    
    // Tasa diaria: 4% mensual = 0.04/30 = 0.001333 diario
    const tasaMoraDiaria = prestamo.tasaMora || (0.04 / 30);
    let saldo = parseFloat(prestamo.saldoPendiente) || 0;
    let interesAcumulado = 0;
    
    // Interés compuesto diario
    for (let i = 0; i < diasMora; i++) {
        const interesDelDia = saldo * tasaMoraDiaria;
        interesAcumulado += interesDelDia;
        saldo += interesDelDia;
    }
    
    return interesAcumulado;
}

function calcularTotalConMora(prestamo) {
    const saldo = parseFloat(prestamo.saldoPendiente) || 0;
    const mora = calcularInteresMora(prestamo);
    return saldo + mora;
}

function actualizarEstadoPorMora(prestamo) {
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
    let actualizado = false;
    
    if (diasMora > 0 && prestamo.estado !== 'En mora') {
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
    
    // Actualizar en appState
    const index = appState.prestamos.findIndex(p => p.id === prestamo.id);
    if (index !== -1) {
        appState.prestamos[index] = prestamo;
    }
    
    return actualizado;
}

// ========== GESTIÓN DE DATOS ==========
async function cargarDatosIniciales() {
    try {
        logDebug('📊 Cargando datos iniciales...');
        
        if (!appState.clientId || !appState.userId) {
            throw new Error('Usuario no autenticado');
        }
        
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
        logDebug('📋 Cargando clientes desde API...');
        const response = await ApiService.get(API_CONFIG.endpoints.clientes);
        
        if (response.success) {
            // DEBUG: Mostrar respuesta completa
            console.log("=== RESPUESTA COMPLETA API CLIENTES ===");
            console.log(JSON.stringify(response, null, 2));
            console.log("======================================");
            
            if (response.clientes && response.clientes.length > 0) {
                console.log("=== PRIMER CLIENTE CRUDO ===");
                console.log(response.clientes[0]);
                console.log("Campos disponibles:", Object.keys(response.clientes[0]));
                console.log("============================");
            }
            
            appState.clientes = (response.clientes || []).map(transformarCliente);
            logDebug(`✅ Clientes cargados: ${appState.clientes.length}`);
        } else {
            logDebug('⚠️  Respuesta de clientes no exitosa:', response.message);
            appState.clientes = [];
        }
    } catch (error) {
        logDebug('❌ Error cargando clientes:', error.message);
        appState.clientes = [];
    }
}

async function cargarPrestamos() {
    try {
        const response = await ApiService.get(API_CONFIG.endpoints.prestamos);
        if (response.success) {
            appState.prestamos = (response.prestamos || []).map(transformarPrestamo);
            logDebug(`✅ Préstamos cargados: ${appState.prestamos.length}`);
        } else {
            appState.prestamos = [];
        }
    } catch (error) {
        logDebug('❌ Error cargando préstamos:', error.message);
        appState.prestamos = [];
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
        if (response.success && response.data) {
            actualizarKPI(response.data);
        } else {
            actualizarKPI(calcularKPILocales());
        }
    } catch (error) {
        logDebug('❌ Error cargando dashboard:', error.message);
        actualizarKPI(calcularKPILocales());
    }
}

function calcularKPILocales() {
    const totalAhorros = appState.ahorros.reduce((sum, a) => sum + (a.saldoActual || 0), 0);
    
    const prestamosActivos = appState.prestamos.filter(p => 
        p.estado === 'Al día' || p.estado === 'active' || p.estado === 'En mora'
    ).length;
    
    const prestamosMora = appState.prestamos.filter(p => 
        p.estado === 'En mora'
    ).length;
    
    const hoy = new Date();
    const mesActual = hoy.toISOString().substring(0, 7);
    
    const ingresosMes = appState.movimientos
        .filter(m => m.tipo === 'pago_prestamo' && m.fecha && m.fecha.startsWith(mesActual))
        .reduce((sum, m) => sum + (m.monto || 0), 0);
    
    return {
        total_ahorros: totalAhorros,
        prestamos_activos: prestamosActivos,
        prestamos_mora: prestamosMora,
        ingresos_mes: ingresosMes
    };
}

// ========== INTERFAZ DE USUARIO ==========
function actualizarUI() {
    logDebug('🎯 Actualizando interfaz...');
    
    aplicarActualizacionMora();
    
    cargarTablaMovimientos();
    cargarTablaAhorros();
    cargarTablaPrestamos();
    cargarTablaClientes();
    
    const kpis = calcularKPILocales();
    actualizarKPI(kpis);
    
    actualizarTimestamp();
    cargarProximosVencimientos();
    
    logDebug('✅ UI actualizada');
}

function actualizarKPI(dashboardData) {
    const elementos = {
        totalAhorros: document.getElementById('total-ahorros'),
        prestamosActivos: document.getElementById('prestamos-activos'),
        ingresosMes: document.getElementById('ingresos-mes'),
        prestamosMora: document.getElementById('prestamos-mora'),
        sidebarTotalAhorros: document.getElementById('sidebar-total-ahorros'),
        sidebarPrestamosActivos: document.getElementById('sidebar-prestamos-activos'),
        sidebarMora: document.getElementById('sidebar-mora')
    };
    
    const valores = {
        totalAhorros: dashboardData.total_ahorros || 0,
        prestamosActivos: dashboardData.prestamos_activos || 0,
        ingresosMes: dashboardData.ingresos_mes || 0,
        prestamosMora: dashboardData.prestamos_mora || 0
    };
    
    if (elementos.totalAhorros) elementos.totalAhorros.textContent = formatearMoneda(valores.totalAhorros);
    if (elementos.prestamosActivos) elementos.prestamosActivos.textContent = valores.prestamosActivos;
    if (elementos.ingresosMes) elementos.ingresosMes.textContent = formatearMoneda(valores.ingresosMes);
    if (elementos.prestamosMora) elementos.prestamosMora.textContent = valores.prestamosMora;
    if (elementos.sidebarTotalAhorros) elementos.sidebarTotalAhorros.textContent = formatearMoneda(valores.totalAhorros);
    if (elementos.sidebarPrestamosActivos) elementos.sidebarPrestamosActivos.textContent = valores.prestamosActivos;
    if (elementos.sidebarMora) elementos.sidebarMora.textContent = valores.prestamosMora;
}

function actualizarTimestamp() {
    const now = new Date();
    appState.lastUpdate = now;
    const elemento = document.getElementById('last-update');
    if (elemento) {
        elemento.textContent = `Última actualización: ${now.toLocaleTimeString()}`;
    }
}

// ========== TABLAS ==========
function cargarTablaMovimientos() {
    const tbody = document.getElementById('movimientos-body');
    const counter = document.getElementById('movimientos-counter');
    if (!tbody) return;
    
    let movimientos = [...appState.movimientos];
    const { fechaInicio, fechaFin, tipo, estado } = appState.filtros;
    
    if (fechaInicio) movimientos = movimientos.filter(m => m.fecha >= fechaInicio);
    if (fechaFin) movimientos = movimientos.filter(m => m.fecha <= fechaFin);
    if (tipo) movimientos = movimientos.filter(m => m.tipo.toLowerCase().includes(tipo.toLowerCase()));
    if (estado) movimientos = movimientos.filter(m => m.estado.toLowerCase().includes(estado.toLowerCase()));
    
    if (counter) counter.textContent = `${movimientos.length} movimiento${movimientos.length !== 1 ? 's' : ''}`;
    
    if (movimientos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center">No hay movimientos</td></tr>';
        return;
    }
    
    tbody.innerHTML = movimientos.map(mov => `
        <tr>
            <td>${formatearFecha(mov.fecha)}</td>
            <td>${mov.cliente || 'N/A'}</td>
            <td><span class="badge badge-${getBadgeType(mov.tipo)}">${formatearTipoMovimiento(mov.tipo)}</span></td>
            <td>${mov.concepto || 'Sin descripción'}</td>
            <td class="${mov.monto >= 0 ? 'positive' : 'negative'}">
                ${mov.monto >= 0 ? '+' : ''}${formatearMoneda(mov.monto)}
            </td>
            <td>${formatearMoneda(Math.abs(mov.saldo || 0))}</td>
            <td><span class="badge badge-${getBadgeType(mov.estado)}">${mov.estado}</span></td>
            <td>
                <button class="action-btn" onclick="verDetalleMovimiento(${mov.id})" title="Ver detalle">
                    <i class="fas fa-eye"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

function cargarTablaAhorros() {
    const tbody = document.getElementById('ahorros-body');
    const counter = document.getElementById('ahorros-counter');
    if (!tbody) return;
    
    if (counter) counter.textContent = `${appState.ahorros.length} cuenta${appState.ahorros.length !== 1 ? 's' : ''}`;
    
    if (appState.ahorros.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">No hay cuentas de ahorro</td></tr>';
        return;
    }
    
    tbody.innerHTML = appState.ahorros.map(ahorro => {
        const saldo = ahorro.saldoActual || 0;
        const estado = ahorro.estado || 'Inactivo';
        
        return `
        <tr>
            <td>${ahorro.cuenta || 'N/A'}</td>
            <td>${ahorro.cliente || 'N/A'}</td>
            <td>${formatearFecha(ahorro.fechaApertura)}</td>
            <td>${formatearMoneda(saldo)}</td>
            <td>${formatearMoneda(ahorro.interesAcumulado || 0)}</td>
            <td><span class="badge badge-${estado === 'active' ? 'success' : 'secondary'}">${estado}</span></td>
            <td>
                <div class="action-btn-group">
                    <button class="action-btn" onclick="verDetalleAhorro(${ahorro.id})" title="Ver detalle">
                        <i class="fas fa-eye"></i>
                    </button>
                    ${estado === 'active' && saldo > 0 ? `
                    <button class="action-btn success" onclick="abrirRetiroAhorro(${ahorro.id})" title="Retirar">
                        <i class="fas fa-money-bill-wave"></i>
                    </button>
                    ` : ''}
                </div>
            </td>
        </tr>
        `;
    }).join('');
}

function cargarTablaPrestamos() {
    const tbody = document.getElementById('prestamos-body');
    const counter = document.getElementById('prestamos-counter');
    if (!tbody) return;
    
    // Aplicar actualización de mora antes de mostrar
    if (CONFIG_MORA.calcularMoraAutomatica) {
        appState.prestamos.forEach(prestamo => {
            if (prestamo.estado !== 'Pagado' && prestamo.saldoPendiente > 0) {
                actualizarEstadoPorMora(prestamo);
            }
        });
    }
    
    if (counter) counter.textContent = `${appState.prestamos.length} préstamo${appState.prestamos.length !== 1 ? 's' : ''}`;
    
    if (appState.prestamos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" class="text-center">No hay préstamos</td></tr>';
        return;
    }
    
    tbody.innerHTML = appState.prestamos.map(prestamo => {
        const cuotasPagadas = prestamo.cuotasPagadas || 0;
        const plazoTotal = prestamo.plazoTotal || 12;
        const porcentaje = Math.min(100, Math.round((cuotasPagadas / plazoTotal) * 100));
        const claseProgreso = porcentaje < 30 ? 'bajo' : porcentaje < 70 ? 'medio' : 'alto';
        
        // Calcular total con mora
        const interesMora = calcularInteresMora(prestamo);
        const totalConMora = (prestamo.saldoPendiente || 0) + interesMora;
        const tieneMora = prestamo.diasMora > 0;
        
        return `
        <tr>
            <td>${prestamo.prestamo || 'N/A'}</td>
            <td>${prestamo.cliente || 'N/A'}</td>
            <td>${formatearFecha(prestamo.fechaDesembolso)}</td>
            <td>${formatearMoneda(prestamo.montoOriginal)}</td>
            <td>
                <strong>${formatearMoneda(totalConMora)}</strong>
                ${tieneMora ? `
                <br>
                <div class="mora-detalle">
                    <small class="text-danger">
                        <i class="fas fa-exclamation-triangle"></i>
                        Incluye ${formatearMoneda(interesMora)} de mora (${prestamo.diasMora} días)
                    </small>
                </div>
                ` : ''}
            </td>
            <td class="${tieneMora ? 'text-danger font-weight-bold' : ''}">
                ${tieneMora ? `${prestamo.diasMora} días` : '0'}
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
            <td>${formatearFecha(prestamo.proximoVencimiento)}</td>
            <td>
                <span class="badge badge-${getBadgeType(prestamo.estado)}">
                    ${prestamo.estado}
                </span>
            </td>
            <td>
                <button class="action-btn" onclick="verDetallePrestamo(${prestamo.id})" title="Ver detalle">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="action-btn success" onclick="registrarPagoPrestamo(${prestamo.id})" title="Registrar pago">
                    <i class="fas fa-money-check"></i>
                </button>
            </td>
        </tr>
        `;
    }).join('');
}

function cargarTablaClientes() {
    const tbody = document.getElementById('clientes-body');
    const counter = document.getElementById('clientes-counter');
    if (!tbody) return;
    
    if (counter) {
        counter.textContent = appState.clientes.length === 0 
            ? 'No se pudieron cargar los clientes' 
            : `${appState.clientes.length} cliente${appState.clientes.length !== 1 ? 's' : ''}`;
    }
    
    if (appState.clientes.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center">
                    <div style="color: #dc3545; padding: 20px;">
                        <i class="fas fa-exclamation-triangle fa-2x" style="margin-bottom: 10px;"></i>
                        <p>Error al cargar clientes desde el servidor</p>
                        <small>Por favor, contacta al administrador del sistema.</small>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = appState.clientes.map(cliente => `
        <tr>
            <td>${cliente.id}</td>
            <td>${cliente.nombre || 'Sin nombre'}</td>
            <td>${cliente.identificacion || 'Sin ID'}</td>
            <td>${cliente.telefono || ''}</td>
            <td>${cliente.email || ''}</td>
            <td>${formatearMoneda(cliente.ahorroTotal)}</td>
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
                </div>
            </td>
        </tr>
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
        
        // Convertir tasa de mora
        let tasaMoraInput = document.getElementById('prestamo-tasa-mora').value;
        let tasaMoraDecimal;
        
        if (tasaMoraInput === '0.1') {
            // Si el usuario dejó el valor antiguo (0.1%), convertir a 4% mensual
            tasaMoraDecimal = 0.04 / 30; // 0.001333
        } else {
            // Convertir porcentaje diario a decimal
            tasaMoraDecimal = parseFloat(tasaMoraInput) / 100;
        }
        
        const prestamoData = {
            customer_id: parseInt(document.getElementById('prestamo-cliente').value),
            original_amount: parseFloat(document.getElementById('prestamo-monto').value),
            interest_rate: parseFloat(document.getElementById('prestamo-tasa').value),
            term_months: parseInt(document.getElementById('prestamo-plazo').value),
            payment_frequency: document.getElementById('prestamo-unidad-tiempo').value,
            disbursement_date: document.getElementById('prestamo-fecha').value,
            late_fee_rate: tasaMoraDecimal,
            late_fee_frequency: document.getElementById('prestamo-frecuencia-mora').value,
            additional_charges: parseFloat(document.getElementById('prestamo-cargos-adicionales').value) || 0,
            collateral: document.getElementById('prestamo-garantia').value,
            description: document.getElementById('prestamo-descripcion').value
        };
        
        logDebug('📤 Registrando préstamo:', prestamoData);
        
        // Validaciones
        if (!prestamoData.customer_id) throw new Error('Seleccione un cliente');
        if (prestamoData.original_amount <= 0) throw new Error('Monto inválido');
        if (prestamoData.interest_rate <= 0) throw new Error('Tasa de interés inválida');
        if (prestamoData.term_months <= 0) throw new Error('Plazo inválido');
        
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
        
        const ahorroData = {
            customer_id: parseInt(document.getElementById('ahorro-cliente').value),
            monto: parseFloat(document.getElementById('ahorro-monto').value),
            fecha: document.getElementById('ahorro-fecha').value,
            tipo: document.getElementById('ahorro-tipo').value,
            descripcion: document.getElementById('ahorro-descripcion').value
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
        
        const pagoData = {
            loan_id: parseInt(document.getElementById('pago-prestamo').value),
            amount: parseFloat(document.getElementById('pago-monto').value),
            fecha: document.getElementById('pago-fecha').value,
            metodo: document.getElementById('pago-metodo').value,
            descripcion: document.getElementById('pago-descripcion').value,
            client_id: appState.clientId,
            created_by: appState.userId
        };
        
        logDebug('📤 Registrando pago:', pagoData);
        
        const prestamo = appState.prestamos.find(p => p.id == pagoData.loan_id);
        if (!prestamo) {
            throw new Error('Préstamo no encontrado');
        }
        
        if (pagoData.amount <= 0) {
            throw new Error('Monto inválido');
        }
        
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
        
        const retiroData = {
            ahorroId: parseInt(document.getElementById('retiro-cuenta').value),
            customer_id: parseInt(document.getElementById('retiro-cliente').value),
            monto: parseFloat(document.getElementById('retiro-monto').value),
            fecha: document.getElementById('retiro-fecha').value,
            motivo: document.getElementById('retiro-motivo').value,
            descripcion: document.getElementById('retiro-descripcion').value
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
    
    if (estadoLower.includes('activo') || estadoLower.includes('completado') || 
        estadoLower.includes('día') || estadoLower.includes('pagado') || 
        estadoLower.includes('success')) {
        return 'success';
    } else if (estadoLower.includes('mora') || estadoLower.includes('vencido') || 
               estadoLower.includes('error') || estadoLower.includes('cancelado')) {
        return 'danger';
    } else if (estadoLower.includes('pendiente') || estadoLower.includes('proceso') || 
               estadoLower.includes('warning')) {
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
        'retiro_ahorro': 'Retiro Ahorro'
    };
    
    return tipos[tipo] || tipo;
}

function aplicarActualizacionMora() {
    if (!CONFIG_MORA.calcularMoraAutomatica) return;
    
    logDebug('🔄 Aplicando actualización de mora...');
    let actualizados = 0;
    
    appState.prestamos.forEach(prestamo => {
        if (prestamo.estado !== 'Pagado' && prestamo.saldoPendiente > 0) {
            if (actualizarEstadoPorMora(prestamo)) {
                actualizados++;
            }
        }
    });
    
    logDebug(`✅ Actualización de mora completada: ${actualizados} préstamos actualizados`);
}

// ========== MODALES ==========
async function openModal(tipo) {
    try {
        const modal = document.getElementById(`${tipo}Modal`);
        if (modal) {
            modal.style.display = 'flex';
            
            switch(tipo) {
                case 'prestamo':
                    // Establecer valor por defecto para tasa de mora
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
                    cargarModalRetiro();
                    break;
                case 'cliente':
                    // Resetear formulario de cliente
                    break;
            }
            
            const fechaInput = modal.querySelector('input[type="date"]');
            if (fechaInput && !fechaInput.value) {
                fechaInput.value = new Date().toISOString().split('T')[0];
            }
        }
    } catch (error) {
        logDebug(`❌ Error abriendo modal ${tipo}:`, error);
        mostrarNotificacion(`Error al abrir el formulario: ${error.message}`, 'error');
    }
}

function closeModal(tipo) {
    const modal = document.getElementById(`${tipo}Modal`);
    if (modal) {
        modal.style.display = 'none';
        const form = document.getElementById(`${tipo}Form`);
        if (form) form.reset();
    }
}

// ========== CÁLCULO DE CUOTAS ==========
function calcularCuota() {
    const monto = parseFloat(document.getElementById('prestamo-monto').value) || 0;
    const tasa = parseFloat(document.getElementById('prestamo-tasa').value) || 0;
    const plazo = parseInt(document.getElementById('prestamo-plazo').value) || 1;
    const unidadTiempo = document.getElementById('prestamo-unidad-tiempo').value;
    const cargosAdicionales = parseFloat(document.getElementById('prestamo-cargos-adicionales').value) || 0;
    
    if (monto > 0 && tasa > 0 && plazo > 0) {
        // INTERÉS SIMPLE: Capital * Tasa * Tiempo
        // Si la tasa es anual, plazo en meses: interés = monto * (tasa/100) * (plazo/12)
        const interesTotal = monto * (tasa / 100) * (plazo / 12);
        const totalPagar = monto + interesTotal + cargosAdicionales;
        const cuota = totalPagar / plazo;
        
        document.getElementById('cuota-mensual').textContent = cuota.toFixed(2);
        document.getElementById('total-pagar').textContent = totalPagar.toFixed(2);
        document.getElementById('interes-total').textContent = interesTotal.toFixed(2);
        
        console.log("=== CÁLCULO DE CUOTA ===");
        console.log(`Monto: $${monto}, Tasa: ${tasa}%, Plazo: ${plazo} meses`);
        console.log(`Interés total: $${interesTotal.toFixed(2)}`);
        console.log(`Total a pagar: $${totalPagar.toFixed(2)}`);
        console.log(`Cuota mensual: $${cuota.toFixed(2)}`);
        
    } else {
        document.getElementById('cuota-mensual').textContent = '0.00';
        document.getElementById('total-pagar').textContent = '0.00';
        document.getElementById('interes-total').textContent = '0.00';
    }
}

// ========== SELECTS DINÁMICOS ==========
async function cargarSelectCliente(selectId) {
    try {
        const select = document.getElementById(selectId);
        if (!select) return;
        
        select.innerHTML = '<option value="">Seleccionar cliente...</option>';
        
        if (appState.clientes.length === 0) {
            await cargarClientes();
        }
        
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
            const nombre = cliente.nombre || `Cliente ${cliente.id}`;
            const identificacion = cliente.identificacion || 'Sin ID';
            option.textContent = `${nombre} (${identificacion})`;
            select.appendChild(option);
        });
        
        logDebug(`✅ Select ${selectId} cargado con ${appState.clientes.length} clientes`);
    } catch (error) {
        logDebug(`❌ Error cargando select ${selectId}:`, error);
        const select = document.getElementById(selectId);
        if (select) {
            select.innerHTML = '<option value="">Error al cargar clientes</option>';
        }
    }
}

async function cargarSelectPrestamosPago() {
    try {
        const select = document.getElementById('pago-prestamo');
        if (!select) return;
        
        select.innerHTML = '<option value="">Seleccionar préstamo...</option>';
        
        if (appState.prestamos.length === 0) {
            await cargarPrestamos();
        }
        
        const prestamosActivos = appState.prestamos.filter(p => 
            (p.estado === 'Al día' || p.estado === 'En mora') && 
            p.saldoPendiente > 0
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
            const totalConMora = calcularTotalConMora(prestamo);
            const option = document.createElement('option');
            option.value = prestamo.id;
            option.textContent = `${prestamo.prestamo} - ${prestamo.cliente} (Total: ${formatearMoneda(totalConMora)})`;
            select.appendChild(option);
        });
        
    } catch (error) {
        logDebug('❌ Error cargando select de préstamos para pago:', error);
    }
}

function cargarModalRetiro() {
    try {
        const selectCuenta = document.getElementById('retiro-cuenta');
        const selectCliente = document.getElementById('retiro-cliente');
        
        if (!selectCuenta || !selectCliente) return;
        
        selectCuenta.innerHTML = '<option value="">Seleccionar cuenta...</option>';
        selectCliente.innerHTML = '<option value="">Seleccionar cliente...</option>';
        
        const ahorrosActivos = appState.ahorros.filter(a => {
            const estado = a.estado;
            const saldo = a.saldoActual || 0;
            return estado === 'active' && saldo > 0;
        });
        
        if (ahorrosActivos.length === 0) {
            const option = document.createElement('option');
            option.value = "";
            option.textContent = "No hay cuentas de ahorro activas";
            option.disabled = true;
            selectCuenta.appendChild(option);
            return;
        }
        
        ahorrosActivos.forEach(ahorro => {
            const saldo = ahorro.saldoActual || 0;
            const option = document.createElement('option');
            option.value = ahorro.id;
            option.textContent = `${ahorro.cuenta} - ${ahorro.cliente} (${formatearMoneda(saldo)})`;
            option.dataset.saldo = saldo;
            selectCuenta.appendChild(option);
        });
        
        const clientesConAhorro = [...new Set(ahorrosActivos.map(a => a.cliente))];
        appState.clientes.forEach(cliente => {
            if (clientesConAhorro.includes(cliente.nombre)) {
                const option = document.createElement('option');
                option.value = cliente.id;
                option.textContent = `${cliente.nombre} (${cliente.identificacion})`;
                selectCliente.appendChild(option);
            }
        });
        
    } catch (error) {
        logDebug('❌ Error cargando modal de retiro:', error);
    }
}

// ========== FILTROS ==========
function aplicarFiltros() {
    appState.filtros = {
        fechaInicio: document.getElementById('filter-fecha-inicio').value,
        fechaFin: document.getElementById('filter-fecha-fin').value,
        tipo: document.getElementById('filter-tipo').value,
        estado: document.getElementById('filter-estado').value
    };
    
    cargarTablaMovimientos();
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
    
    cargarTablaMovimientos();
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

// ========== NAVEGACIÓN ==========
function cambiarTabContenido(tabId) {
    document.querySelectorAll('.content-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    
    const activeTab = document.querySelector(`.content-tab[data-tab="${tabId}"]`);
    if (activeTab) activeTab.classList.add('active');
    
    const activeContent = document.getElementById(`${tabId}-content`);
    if (activeContent) activeContent.classList.add('active');
    
    cargarDatosTab(tabId);
}

async function cargarDatosTab(tabId) {
    switch(tabId) {
        case 'movimientos':
            await cargarMovimientos();
            cargarTablaMovimientos();
            break;
        case 'ahorros':
            await cargarAhorros();
            cargarTablaAhorros();
            break;
        case 'prestamos':
            await cargarPrestamos();
            cargarTablaPrestamos();
            break;
        case 'clientes':
            await cargarClientes();
            cargarTablaClientes();
            break;
    }
}

// ========== FUNCIONES DE VISTA ==========
function verDetalleCliente(id) {
    const cliente = appState.clientes.find(c => c.id == id);
    if (!cliente) {
        mostrarNotificacion('Cliente no encontrado', 'error');
        return;
    }
    
    const mensaje = `
        👤 Cliente: ${cliente.nombre}
        📝 Identificación: ${cliente.identificacion}
        📞 Teléfono: ${cliente.telefono || 'No especificado'}
        📧 Email: ${cliente.email || 'No especificado'}
        🏠 Dirección: ${cliente.direccion || 'No especificado'}
        💰 Ahorro Total: ${formatearMoneda(cliente.ahorroTotal)}
        📊 Préstamos Activos: ${cliente.prestamosActivos || 0}
        📅 Estado: ${cliente.estado}
    `;
    
    alert(mensaje);
}

function editarCliente(id) {
    const cliente = appState.clientes.find(c => c.id == id);
    if (!cliente) {
        mostrarNotificacion('Cliente no encontrado', 'error');
        return;
    }
    
    mostrarNotificacion(`Función de edición para cliente ${cliente.nombre} no implementada aún.`, 'info');
}

function verDetallePrestamo(id) {
    const prestamo = appState.prestamos.find(p => p.id == id);
    if (!prestamo) {
        mostrarNotificacion('Préstamo no encontrado', 'error');
        return;
    }
    
    actualizarEstadoPorMora(prestamo);
    
    const totalConMora = calcularTotalConMora(prestamo);
    const interesMora = calcularInteresMora(prestamo);
    
    const mensaje = `
        📋 Préstamo: ${prestamo.prestamo || 'N/A'}
        👤 Cliente: ${prestamo.cliente || 'N/A'}
        📅 Desembolso: ${formatearFecha(prestamo.fechaDesembolso)}
        💰 Monto Original: ${formatearMoneda(prestamo.montoOriginal)}
        💵 Saldo Capital: ${formatearMoneda(prestamo.saldoPendiente)}
        ⚠️  Días Mora: ${prestamo.diasMora || 0}
        💸 Interés Mora Acumulado: ${formatearMoneda(interesMora)}
        💰 TOTAL A PAGAR: ${formatearMoneda(totalConMora)}
        📊 Tasa Interés: ${prestamo.tasaInteres}%
        📅 Próximo Vencimiento: ${formatearFecha(prestamo.proximoVencimiento)}
        📊 Cuotas: ${prestamo.cuotasPagadas} de ${prestamo.plazoTotal} ${prestamo.unidadTiempo || 'meses'}
        📈 Estado: ${prestamo.estado}
        📝 Tasa Mora Diaria: ${((prestamo.tasaMora || 0) * 100).toFixed(4)}%
        📝 Tasa Mora Mensual: ${((prestamo.tasaMora || 0) * 30 * 100).toFixed(2)}%
    `;
    
    alert(mensaje);
}

async function registrarPagoPrestamo(id) {
    try {
        openModal('pago');
        
        setTimeout(async () => {
            const select = document.getElementById('pago-prestamo');
            if (!select) return;
            
            select.innerHTML = '<option value="">Cargando...</option>';
            await cargarSelectPrestamosPago();
            select.value = id;
            
            const prestamo = appState.prestamos.find(p => p.id == id);
            if (prestamo) {
                actualizarEstadoPorMora(prestamo);
                
                const saldoCapital = parseFloat(prestamo.saldoPendiente) || 0;
                const interesMora = calcularInteresMora(prestamo);
                const totalPagar = saldoCapital + interesMora;
                
                document.getElementById('pago-monto').value = totalPagar.toFixed(2);
                
                const infoDiv = document.getElementById('pago-info') || (() => {
                    const div = document.createElement('div');
                    div.id = 'pago-info';
                    div.className = 'alert alert-info mt-2';
                    document.querySelector('#pagoForm .modal-body').appendChild(div);
                    return div;
                })();
                
                infoDiv.innerHTML = `
                    <strong>Información del Préstamo</strong><br>
                    Cliente: ${prestamo.cliente || 'N/A'}<br>
                    Saldo Capital: ${formatearMoneda(saldoCapital)}<br>
                    Interés por Mora (${prestamo.diasMora || 0} días): ${formatearMoneda(interesMora)}<br>
                    Total a Pagar: <strong>${formatearMoneda(totalPagar)}</strong>
                `;
            }
        }, 300);
    } catch (error) {
        logDebug('❌ Error preparando pago:', error);
        mostrarNotificacion('Error al cargar información del préstamo', 'error');
    }
}

function abrirRetiroAhorro(id) {
    openModal('retiro');
    
    setTimeout(() => {
        const selectCuenta = document.getElementById('retiro-cuenta');
        if (selectCuenta) {
            selectCuenta.value = id;
            selectCuenta.dispatchEvent(new Event('change'));
        }
    }, 100);
}

// ========== NOTIFICACIONES ==========
function mostrarNotificacion(mensaje, tipo = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${tipo}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span>${mensaje}</span>
            <button class="notification-close">&times;</button>
        </div>
    `;
    
    notification.style.cssText = `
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
    `;
    
    const colors = {
        success: '#28a745',
        error: '#dc3545',
        info: '#17a2b8',
        warning: '#ffc107'
    };
    
    notification.style.backgroundColor = colors[tipo] || colors.info;
    
    if (tipo === 'warning') {
        notification.style.color = '#212529';
    }
    
    document.body.appendChild(notification);
    
    notification.querySelector('.notification-close').addEventListener('click', () => {
        notification.remove();
    });
    
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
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

// ========== PROXIMOS VENCIMIENTOS ==========
async function cargarProximosVencimientos() {
    try {
        const container = document.getElementById('proximos-vencimientos');
        if (!container) return;
        
        let vencimientos = [];
        
        if (!FORZAR_MODO_LOCAL && appState.clientId) {
            try {
                const response = await ApiService.get(API_CONFIG.endpoints.proximosVencimientos);
                if (response.success) {
                    vencimientos = response.vencimientos || [];
                }
            } catch (error) {
                logDebug('⚠️  Error cargando vencimientos:', error);
            }
        }
        
        if (vencimientos.length === 0) {
            vencimientos = appState.prestamos
                .filter(p => p.estado === 'Al día' || p.estado === 'active')
                .slice(0, 5)
                .map(p => ({
                    fecha: p.proximoVencimiento,
                    prestamo: p.prestamo,
                    cliente: p.cliente
                }));
        }
        
        if (vencimientos.length === 0) {
            container.innerHTML = '<div class="reminder-item"><div class="reminder-text">No hay vencimientos próximos</div></div>';
            return;
        }
        
        container.innerHTML = vencimientos.map(v => `
            <div class="reminder-item">
                <div class="reminder-date">${formatearFechaCorta(v.fecha)}</div>
                <div class="reminder-text">${v.prestamo} - ${v.cliente}</div>
            </div>
        `).join('');
        
    } catch (error) {
        logDebug('❌ Error cargando vencimientos:', error);
    }
}

function formatearFechaCorta(fechaString) {
    if (!fechaString) return 'N/A';
    try {
        const fecha = new Date(fechaString);
        return fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    } catch {
        return fechaString;
    }
}

// ========== FUNCIONES DE DEBUG ==========
function debugPrestamos() {
    console.log("=== DEBUG PRÉSTAMOS ===");
    appState.prestamos.forEach((p, i) => {
        console.log(`${i+1}. ${p.prestamo}: Estado=${p.estado}, Saldo=${p.saldoPendiente}, Mora=${calcularInteresMora(p)}, DíasMora=${p.diasMora}, TasaMora=${(p.tasaMora * 100).toFixed(4)}%`);
    });
    console.log("======================");
}

function verificarCalculoDetallado(prestamoId) {
    const prestamo = appState.prestamos.find(p => p.id == prestamoId || p.prestamo === prestamoId);
    if (!prestamo) {
        console.log(`Préstamo ${prestamoId} no encontrado`);
        return;
    }
    
    const diasMora = prestamo.diasMora || calcularDiasMora(prestamo.proximoVencimiento);
    const tasaDiaria = prestamo.tasaMora || (0.04 / 30);
    let saldo = prestamo.saldoPendiente || prestamo.montoOriginal || 500;
    let interesAcumulado = 0;
    
    console.log(`=== CÁLCULO DETALLADO PRÉSTAMO ${prestamo.prestamo} ===`);
    console.log(`Capital inicial: $${saldo.toFixed(2)}`);
    console.log(`Días mora: ${diasMora}`);
    console.log(`Tasa diaria: ${(tasaDiaria * 100).toFixed(4)}%`);
    console.log(`Tasa mensual equivalente: ${(tasaDiaria * 30 * 100).toFixed(2)}%`);
    console.log(`--- Progreso día por día ---`);
    
    for (let dia = 1; dia <= diasMora; dia++) {
        const interesDelDia = saldo * tasaDiaria;
        interesAcumulado += interesDelDia;
        saldo += interesDelDia;
        
        if (dia <= 10 || dia % 30 === 0 || dia === diasMora) {
            console.log(`Día ${dia}: Saldo = $${saldo.toFixed(2)}, Interés acumulado = $${interesAcumulado.toFixed(2)}`);
        }
    }
    
    console.log(`--- RESUMEN ---`);
    console.log(`Total después de ${diasMora} días: $${saldo.toFixed(2)}`);
    console.log(`Interés total: $${interesAcumulado.toFixed(2)}`);
    console.log(`Interés según sistema: $${(prestamo.interesMoraAcumulado || 0).toFixed(2)}`);
    
    // Fórmula compuesta: M = C * (1 + i)^n - C
    const deberiaSer = (prestamo.saldoPendiente || 500) * (Math.pow(1 + tasaDiaria, diasMora) - 1);
    console.log(`Debería ser (fórmula compuesta): $${deberiaSer.toFixed(2)}`);
    console.log(`===================================`);
}

async function recalcularMoraTodos() {
    try {
        mostrarNotificacion('🔄 Recalculando mora para todos los préstamos...', 'info');
        
        appState.prestamos.forEach(prestamo => {
            prestamo.tasaMora = 0.04 / 30;
            prestamo.interesMoraAcumulado = 0;
            prestamo.diasMora = calcularDiasMora(prestamo.proximoVencimiento);
            
            if (prestamo.diasMora > 0) {
                prestamo.estado = 'En mora';
                prestamo.interesMoraAcumulado = calcularInteresMora(prestamo);
            }
        });
        
        cargarTablaPrestamos();
        mostrarNotificacion('✅ Mora recalculada con tasa 4% mensual', 'success');
        
    } catch (error) {
        logDebug('❌ Error recalculando mora:', error);
        mostrarNotificacion('Error recalculando mora', 'error');
    }
}

// ========== INICIALIZACIÓN ==========
document.addEventListener('DOMContentLoaded', function() {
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
        
        setTimeout(() => {
            debugPrestamos();
        }, 2000);
        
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
    const clearFilters = document.getElementById('clear-filters');
    
    if (filterFechaInicio) filterFechaInicio.addEventListener('change', aplicarFiltros);
    if (filterFechaFin) filterFechaFin.addEventListener('change', aplicarFiltros);
    if (filterTipo) filterTipo.addEventListener('change', aplicarFiltros);
    if (filterEstado) filterEstado.addEventListener('change', aplicarFiltros);
    if (clearFilters) clearFilters.addEventListener('click', limpiarFiltros);
    
    document.querySelectorAll('.content-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            cambiarTabContenido(this.dataset.tab);
        });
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
    
    const retiroCuenta = document.getElementById('retiro-cuenta');
    if (retiroCuenta) {
        retiroCuenta.addEventListener('change', function() {
            const selectedOption = this.options[this.selectedIndex];
            if (selectedOption.dataset.saldo) {
                document.getElementById('retiro-saldo-disponible').textContent = 
                    parseFloat(selectedOption.dataset.saldo).toFixed(2);
            }
        });
    }
    
    const retiroMonto = document.getElementById('retiro-monto');
    if (retiroMonto) {
        retiroMonto.addEventListener('input', function() {
            const saldoDisponible = parseFloat(document.getElementById('retiro-saldo-disponible').textContent);
            const monto = parseFloat(this.value) || 0;
            
            if (monto > saldoDisponible) {
                this.style.borderColor = '#dc3545';
                mostrarNotificacion(`Monto excede el saldo disponible (${formatearMoneda(saldoDisponible)})`, 'warning');
            } else {
                this.style.borderColor = '';
            }
        });
    }
    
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

// ========== EXPORTAR FUNCIONES GLOBALES ==========
window.openModal = openModal;
window.closeModal = closeModal;
window.registrarPrestamo = registrarPrestamo;
window.registrarAhorro = registrarAhorro;
window.registrarPago = registrarPago;
window.registrarCliente = registrarCliente;
window.retirarAhorro = retirarAhorro;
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
window.debugPrestamos = debugPrestamos;
window.verificarCalculoDetallado = verificarCalculoDetallado;
window.recalcularMoraTodos = recalcularMoraTodos;

logDebug('✅ finanzas.js cargado correctamente');
