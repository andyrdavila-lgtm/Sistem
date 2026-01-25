// ========== CONFIGURACIÓN GLOBAL ==========
const DEBUG_MODE = true;
const FORZAR_MODO_LOCAL = false; // Cambiar a true solo para desarrollo sin backend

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
        retirarAhorro: '/ahorros/retirar',
        registrarRetiro: '/retiros/registrar',
        login: '/auth/login',
        logout: '/auth/logout',
        syncData: '/sync-data'
    }
};

// ========== CONFIGURACIÓN FINANCIERA ==========
const CONFIG_MORA = {
    tasaMoraDiaria: 0.001,
    diasGracia: 5,
    aplicarInteresCompuesto: false,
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

function convertirASnakeCase(obj) {
    const nuevoObj = {};
    Object.keys(obj).forEach(key => {
        const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        nuevoObj[snakeKey] = obj[key];
    });
    return nuevoObj;
}

function convertirACamelCase(obj) {
    const nuevoObj = {};
    Object.keys(obj).forEach(key => {
        const camelKey = key.replace(/_([a-z])/g, (_, letra) => letra.toUpperCase());
        nuevoObj[camelKey] = obj[key];
    });
    return nuevoObj;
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
            const url = `${API_CONFIG.baseUrl}${endpoint}`;
            const options = {
                method,
                headers: this.getAuthHeaders(),
                credentials: 'same-origin'
            };
            
            if (data && (method === 'POST' || method === 'PUT')) {
                options.body = JSON.stringify(data);
                logDebug(`📤 ${method} a ${endpoint}:`, data);
            }
            
            const response = await fetch(url, options);
            logDebug(`📥 Respuesta de ${endpoint}:`, response.status);
            
            if (!response.ok) {
                let errorMessage = `Error ${response.status}: ${response.statusText}`;
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch {
                    const text = await response.text();
                    if (text.includes('<!doctype html>')) {
                        errorMessage = 'Error interno del servidor';
                    } else {
                        errorMessage = text.substring(0, 200) || errorMessage;
                    }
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
        const url = new URL(`${API_CONFIG.baseUrl}${endpoint}`, window.location.origin);
        Object.keys(params).forEach(key => {
            if (params[key]) url.searchParams.append(key, params[key]);
        });
        return this.request(url.pathname + url.search, 'GET');
    },

    async post(endpoint, data) {
        return this.request(endpoint, 'POST', data);
    },

    async put(endpoint, data) {
        return this.request(endpoint, 'PUT', data);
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
        // Si ya está en formato frontend, retornar
        if (prestamo.prestamo && prestamo.cliente) {
            return prestamo;
        }
        
        const transformado = {
            id: prestamo.id,
            prestamo: prestamo.loan_number || `P-${prestamo.id}`,
            cliente: prestamo.cliente || prestamo.cliente_nombre || `Cliente ${prestamo.customer_id}`,
            fechaDesembolso: prestamo.disbursement_date,
            proximoVencimiento: prestamo.next_due_date,
            fechaUltimoPago: prestamo.fecha_ultimo_pago,
            montoOriginal: parseFloat(prestamo.original_amount) || 0,
            saldoPendiente: parseFloat(prestamo.outstanding_balance) || 0,
            tasaInteres: parseFloat(prestamo.interest_rate) || 0,
            monthlyPayment: parseFloat(prestamo.monthly_payment) || 0,
            plazoTotal: parseInt(prestamo.term_months) || 12,
            cuotasPagadas: parseInt(prestamo.cuotas_pagadas) || 0,
            tasaMora: parseFloat(prestamo.tasa_mora) || CONFIG_MORA.tasaMoraDiaria,
            frecuenciaMora: prestamo.frecuencia_mora || 'diario',
            cargosAdicionales: parseFloat(prestamo.cargos_adicionales) || 0,
            unidadTiempo: prestamo.unidad_tiempo || 'mensual',
            diasMora: parseInt(prestamo.dias_mora) || 0,
            interesMoraAcumulado: parseFloat(prestamo.interes_mora_acumulado) || 0,
            estado: prestamo.status || 'active',
            garantia: prestamo.garantia || '',
            descripcion: prestamo.descripcion || '',
            createdAt: prestamo.created_at
        };
        
        // Validar datos críticos
        if (!transformado.plazoTotal || transformado.plazoTotal <= 0) {
            transformado.plazoTotal = 12;
        }
        
        return transformado;
    } catch (error) {
        logDebug('❌ Error transformando préstamo:', error);
        return prestamo;
    }
}

function transformarCliente(cliente) {
    return {
        id: cliente.id,
        nombre: cliente.nombre,
        identificacion: cliente.identificacion,
        telefono: cliente.telefono || '',
        email: cliente.email || '',
        direccion: cliente.direccion || '',
        informacion_adicional: cliente.informacion_adicional || '',
        ahorroTotal: parseFloat(cliente.ahorro_total || 0),
        prestamosActivos: parseInt(cliente.prestamos_activos || 0),
        estado: cliente.estado || 'Activo',
        fecha_registro: cliente.fecha_registro
    };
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
    
    const tasaMora = prestamo.tasaMora || CONFIG_MORA.tasaMoraDiaria;
    return prestamo.saldoPendiente * tasaMora * diasMora;
}

function actualizarEstadoPorMora(prestamo) {
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
    
    if (diasMora > 0) {
        prestamo.estado = 'En mora';
        prestamo.diasMora = diasMora;
        prestamo.interesMoraAcumulado = calcularInteresMora(prestamo);
    } else if (prestamo.estado === 'En mora' && diasMora <= 0) {
        prestamo.estado = 'Al día';
        prestamo.diasMora = 0;
        prestamo.interesMoraAcumulado = 0;
    }
    
    return prestamo;
}

function aplicarActualizacionMora() {
    if (!CONFIG_MORA.calcularMoraAutomatica) return;
    
    appState.prestamos.forEach(prestamo => {
        if (prestamo.estado !== 'Pagado' && prestamo.saldoPendiente > 0) {
            actualizarEstadoPorMora(prestamo);
        }
    });
}

// ========== GESTIÓN DE DATOS ==========
async function cargarDatosIniciales() {
    try {
        logDebug('📊 Cargando datos iniciales...');
        
        if (!appState.clientId || !appState.userId) {
            throw new Error('Usuario no autenticado');
        }
        
        await Promise.all([
            cargarClientes(),
            cargarPrestamos(),
            cargarAhorros(),
            cargarMovimientos()
        ]);
        
        aplicarActualizacionMora();
        await actualizarDashboard();
        
        logDebug('✅ Datos cargados exitosamente');
        mostrarNotificacion('Datos actualizados', 'success');
        
    } catch (error) {
        logDebug('❌ Error cargando datos:', error);
        
        if (FORZAR_MODO_LOCAL) {
            cargarDatosDemo();
            mostrarNotificacion('Usando datos de demostración', 'info');
        } else {
            mostrarNotificacion('Error cargando datos', 'error');
        }
    }
}

async function cargarClientes() {
    try {
        const response = await ApiService.get(API_CONFIG.endpoints.clientes);
        if (response.success) {
            appState.clientes = (response.clientes || []).map(transformarCliente);
            logDebug(`✅ Clientes cargados: ${appState.clientes.length}`);
        }
    } catch (error) {
        logDebug('❌ Error cargando clientes:', error);
        appState.clientes = [];
    }
}

async function cargarPrestamos() {
    try {
        const response = await ApiService.get(API_CONFIG.endpoints.prestamos);
        if (response.success) {
            appState.prestamos = (response.prestamos || []).map(transformarPrestamo);
            logDebug(`✅ Préstamos cargados: ${appState.prestamos.length}`);
        }
    } catch (error) {
        logDebug('❌ Error cargando préstamos:', error);
        appState.prestamos = [];
    }
}

async function cargarAhorros() {
    try {
        const response = await ApiService.get(API_CONFIG.endpoints.ahorros);
        if (response.success) {
            appState.ahorros = response.ahorros || [];
            logDebug(`✅ Ahorros cargados: ${appState.ahorros.length}`);
        }
    } catch (error) {
        logDebug('❌ Error cargando ahorros:', error);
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
        }
    } catch (error) {
        logDebug('❌ Error cargando movimientos:', error);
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
        logDebug('❌ Error cargando dashboard:', error);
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
    
    tbody.innerHTML = appState.ahorros.map(ahorro => `
        <tr>
            <td>${ahorro.cuenta || 'N/A'}</td>
            <td>${ahorro.cliente || 'N/A'}</td>
            <td>${formatearFecha(ahorro.fechaApertura)}</td>
            <td>${formatearMoneda(ahorro.saldoActual)}</td>
            <td>${formatearMoneda(ahorro.interesAcumulado)}</td>
            <td><span class="badge badge-${ahorro.estado === 'active' ? 'success' : 'secondary'}">${ahorro.estado || 'Inactivo'}</span></td>
            <td>
                <div class="action-btn-group">
                    <button class="action-btn" onclick="verDetalleAhorro(${ahorro.id})" title="Ver detalle">
                        <i class="fas fa-eye"></i>
                    </button>
                    ${ahorro.estado === 'active' && ahorro.saldoActual > 0 ? `
                    <button class="action-btn success" onclick="abrirRetiroAhorro(${ahorro.id})" title="Retirar">
                        <i class="fas fa-money-bill-wave"></i>
                    </button>
                    ` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

function cargarTablaPrestamos() {
    const tbody = document.getElementById('prestamos-body');
    const counter = document.getElementById('prestamos-counter');
    if (!tbody) return;
    
    if (counter) counter.textContent = `${appState.prestamos.length} préstamo${appState.prestamos.length !== 1 ? 's' : ''}`;
    
    if (appState.prestamos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center">No hay préstamos</td></tr>';
        return;
    }
    
    tbody.innerHTML = appState.prestamos.map(prestamo => {
        const cuotasPagadas = prestamo.cuotasPagadas || 0;
        const plazoTotal = prestamo.plazoTotal || 12;
        const porcentaje = Math.min(100, Math.round((cuotasPagadas / plazoTotal) * 100));
        const claseProgreso = porcentaje < 30 ? 'bajo' : porcentaje < 70 ? 'medio' : 'alto';
        
        return `
        <tr>
            <td>${prestamo.prestamo || 'N/A'}</td>
            <td>${prestamo.cliente || 'N/A'}</td>
            <td>${formatearFecha(prestamo.fechaDesembolso)}</td>
            <td>${formatearMoneda(prestamo.montoOriginal)}</td>
            <td><strong>${formatearMoneda(prestamo.saldoPendiente)}</strong></td>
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
            <td><span class="badge badge-${getBadgeType(prestamo.estado)}">${prestamo.estado}</span></td>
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
    
    if (counter) counter.textContent = `${appState.clientes.length} cliente${appState.clientes.length !== 1 ? 's' : ''}`;
    
    if (appState.clientes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center">No hay clientes</td></tr>';
        return;
    }
    
    tbody.innerHTML = appState.clientes.map(cliente => `
        <tr>
            <td>${cliente.id}</td>
            <td>${cliente.nombre}</td>
            <td>${cliente.identificacion}</td>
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
        
        const prestamoData = {
            clienteId: parseInt(document.getElementById('prestamo-cliente').value),
            monto: parseFloat(document.getElementById('prestamo-monto').value),
            tasaInteres: parseFloat(document.getElementById('prestamo-tasa').value),
            plazo: parseInt(document.getElementById('prestamo-plazo').value),
            unidadTiempo: document.getElementById('prestamo-unidad-tiempo').value,
            fechaDesembolso: document.getElementById('prestamo-fecha').value,
            tasaMora: parseFloat(document.getElementById('prestamo-tasa-mora').value) || 0,
            frecuenciaMora: document.getElementById('prestamo-frecuencia-mora').value,
            cargosAdicionales: parseFloat(document.getElementById('prestamo-cargos-adicionales').value) || 0,
            garantia: document.getElementById('prestamo-garantia').value,
            descripcion: document.getElementById('prestamo-descripcion').value
        };
        
        logDebug('📤 Registrando préstamo:', prestamoData);
        
        // Validaciones
        if (!prestamoData.clienteId) throw new Error('Seleccione un cliente');
        if (prestamoData.monto <= 0) throw new Error('Monto inválido');
        if (prestamoData.tasaInteres <= 0) throw new Error('Tasa de interés inválida');
        if (prestamoData.plazo <= 0) throw new Error('Plazo inválido');
        
        let response;
        
        if (!FORZAR_MODO_LOCAL && appState.clientId) {
            response = await ApiService.post(API_CONFIG.endpoints.registrarPrestamo, prestamoData);
        } else {
            const cliente = appState.clientes.find(c => c.id == prestamoData.clienteId);
            if (!cliente) throw new Error('Cliente no encontrado');
            
            registrarPrestamoLocal(prestamoData, cliente);
            response = { success: true, message: 'Préstamo registrado localmente' };
        }
        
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

function registrarPrestamoLocal(prestamoData, cliente) {
    const interesTotal = prestamoData.monto * (prestamoData.tasaInteres / 100) * prestamoData.plazo;
    const totalConCargos = prestamoData.monto + interesTotal + (prestamoData.cargosAdicionales || 0);
    const cuotaMensual = totalConCargos / prestamoData.plazo;
    
    const nuevoPrestamo = {
        id: Date.now(),
        loan_number: `P-${Date.now().toString().slice(-6)}`,
        customer_id: prestamoData.clienteId,
        cliente: cliente.nombre,
        disbursement_date: prestamoData.fechaDesembolso,
        original_amount: prestamoData.monto,
        outstanding_balance: prestamoData.monto,
        interest_rate: prestamoData.tasaInteres,
        term_months: prestamoData.plazo,
        monthly_payment: cuotaMensual,
        unidad_tiempo: prestamoData.unidadTiempo,
        next_due_date: calcularProximaFecha(prestamoData.fechaDesembolso, prestamoData.unidadTiempo),
        status: 'active',
        tasa_mora: prestamoData.tasaMora || 0,
        frecuencia_mora: prestamoData.frecuenciaMora || 'diario',
        cargos_adicionales: prestamoData.cargosAdicionales || 0,
        cuotas_pagadas: 0
    };
    
    const prestamoTransformado = transformarPrestamo(nuevoPrestamo);
    appState.prestamos.push(prestamoTransformado);
    
    appState.movimientos.unshift({
        id: Date.now(),
        fecha: prestamoData.fechaDesembolso,
        cliente: cliente.nombre,
        tipo: 'desembolso_prestamo',
        concepto: `Desembolso de préstamo ${prestamoTransformado.prestamo}`,
        monto: -prestamoData.monto,
        saldo: -prestamoData.monto,
        estado: 'completed'
    });
    
    logDebug('✅ Préstamo registrado localmente:', prestamoTransformado);
}

async function registrarAhorro() {
    try {
        const form = document.getElementById('ahorroForm');
        if (!form.checkValidity()) {
            mostrarNotificacion('Complete todos los campos requeridos', 'warning');
            return;
        }
        
        const ahorroData = {
            clienteId: parseInt(document.getElementById('ahorro-cliente').value),
            monto: parseFloat(document.getElementById('ahorro-monto').value),
            fecha: document.getElementById('ahorro-fecha').value,
            tipo: document.getElementById('ahorro-tipo').value,
            descripcion: document.getElementById('ahorro-descripcion').value
        };
        
        let response;
        
        if (!FORZAR_MODO_LOCAL && appState.clientId) {
            response = await ApiService.post(API_CONFIG.endpoints.registrarAhorro, ahorroData);
        } else {
            const cliente = appState.clientes.find(c => c.id == ahorroData.clienteId);
            if (cliente) {
                registrarAhorroLocal(ahorroData, cliente);
            }
            response = { success: true, message: 'Ahorro registrado localmente' };
        }
        
        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            closeModal('ahorro');
            await cargarAhorros();
            actualizarUI();
        }
        
    } catch (error) {
        logDebug('❌ Error registrando ahorro:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

function registrarAhorroLocal(ahorroData, cliente) {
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
        fecha: ahorroData.fecha,
        cliente: cliente.nombre,
        tipo: 'deposito_ahorro',
        concepto: `Depósito de ahorro - ${ahorroData.tipo}`,
        monto: ahorroData.monto,
        saldo: ahorroData.monto,
        estado: 'completed'
    });
    
    logDebug('✅ Ahorro registrado localmente:', nuevoAhorro);
}

async function registrarPago() {
    try {
        const form = document.getElementById('pagoForm');
        if (!form.checkValidity()) {
            mostrarNotificacion('Complete todos los campos requeridos', 'warning');
            return;
        }
        
        const pagoData = {
            prestamoId: parseInt(document.getElementById('pago-prestamo').value),
            monto: parseFloat(document.getElementById('pago-monto').value),
            fecha: document.getElementById('pago-fecha').value,
            metodo: document.getElementById('pago-metodo').value,
            descripcion: document.getElementById('pago-descripcion').value
        };
        
        const prestamo = appState.prestamos.find(p => p.id == pagoData.prestamoId);
        if (!prestamo) throw new Error('Préstamo no encontrado');
        
        let response;
        
        if (!FORZAR_MODO_LOCAL && appState.clientId) {
            response = await ApiService.post(API_CONFIG.endpoints.registrarPago, pagoData);
        } else {
            registrarPagoLocal(pagoData, prestamo);
            response = { success: true, message: 'Pago registrado localmente' };
        }
        
        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            closeModal('pago');
            await cargarPrestamos();
            await cargarMovimientos();
            actualizarUI();
        }
        
    } catch (error) {
        logDebug('❌ Error registrando pago:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

function registrarPagoLocal(pagoData, prestamo) {
    const interesMora = prestamo.interesMoraAcumulado || 0;
    const cargosAdicionales = prestamo.cargosAdicionales || 0;
    
    let montoAplicadoMora = Math.min(pagoData.monto, interesMora);
    let restante = pagoData.monto - montoAplicadoMora;
    
    let montoAplicadoCargos = Math.min(restante, cargosAdicionales);
    restante -= montoAplicadoCargos;
    
    let montoAplicadoCapital = Math.min(restante, prestamo.saldoPendiente);
    
    // Aplicar pagos
    prestamo.interesMoraAcumulado -= montoAplicadoMora;
    prestamo.cargosAdicionales -= montoAplicadoCargos;
    prestamo.saldoPendiente -= montoAplicadoCapital;
    prestamo.cuotasPagadas += 1;
    
    if (montoAplicadoMora > 0) {
        prestamo.interesMoraAcumulado = Math.max(0, prestamo.interesMoraAcumulado);
    }
    
    if (montoAplicadoCargos > 0) {
        prestamo.cargosAdicionales = Math.max(0, prestamo.cargosAdicionales);
    }
    
    // Actualizar estado
    if (prestamo.saldoPendiente <= 0) {
        prestamo.estado = 'Pagado';
        prestamo.interesMoraAcumulado = 0;
        prestamo.cargosAdicionales = 0;
    } else if (prestamo.interesMoraAcumulado <= 0 && prestamo.diasMora <= 0) {
        prestamo.estado = 'Al día';
    }
    
    prestamo.proximoVencimiento = calcularProximaFecha(
        new Date().toISOString().split('T')[0], 
        prestamo.unidadTiempo
    );
    
    // Registrar movimiento
    let concepto = `Pago de préstamo ${prestamo.prestamo}`;
    if (montoAplicadoMora > 0) concepto += ' (incl. mora)';
    if (montoAplicadoCargos > 0) concepto += ' (incl. cargos)';
    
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
    
    logDebug('✅ Pago registrado localmente:', pagoData);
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
        
        const clienteExistente = appState.clientes.find(c => 
            c.identificacion === clienteData.identificacion
        );
        
        if (clienteExistente) {
            mostrarNotificacion('Ya existe un cliente con esta identificación', 'warning');
            return;
        }
        
        let response;
        
        if (!FORZAR_MODO_LOCAL && appState.clientId) {
            response = await ApiService.post(API_CONFIG.endpoints.registrarCliente, clienteData);
        } else {
            registrarClienteLocal(clienteData);
            response = { success: true, message: 'Cliente registrado localmente' };
        }
        
        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            closeModal('cliente');
            await cargarClientes();
            actualizarUI();
        }
        
    } catch (error) {
        logDebug('❌ Error registrando cliente:', error);
        mostrarNotificacion(error.message, 'error');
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
    logDebug('✅ Cliente registrado localmente:', nuevoCliente);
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
            clienteId: parseInt(document.getElementById('retiro-cliente').value),
            monto: parseFloat(document.getElementById('retiro-monto').value),
            fecha: document.getElementById('retiro-fecha').value,
            motivo: document.getElementById('retiro-motivo').value,
            descripcion: document.getElementById('retiro-descripcion').value
        };
        
        const cuenta = appState.ahorros.find(a => a.id == retiroData.ahorroId);
        if (!cuenta) throw new Error('Cuenta no encontrada');
        
        if (retiroData.monto > cuenta.saldoActual) {
            throw new Error(`Saldo insuficiente. Saldo disponible: ${formatearMoneda(cuenta.saldoActual)}`);
        }
        
        let response;
        
        if (!FORZAR_MODO_LOCAL && appState.clientId) {
            response = await ApiService.post(API_CONFIG.endpoints.retirarAhorro, retiroData);
        } else {
            retirarAhorroLocal(retiroData, cuenta);
            response = { success: true, message: 'Retiro registrado localmente' };
        }
        
        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            closeModal('retiro');
            await cargarAhorros();
            await cargarMovimientos();
            actualizarUI();
        }
        
    } catch (error) {
        logDebug('❌ Error registrando retiro:', error);
        mostrarNotificacion(error.message, 'error');
    }
}

function retirarAhorroLocal(retiroData, cuenta) {
    const saldoAnterior = cuenta.saldoActual;
    cuenta.saldoActual -= retiroData.monto;
    
    if (cuenta.saldoActual <= 0) {
        cuenta.estado = 'Cerrada';
    }
    
    appState.movimientos.unshift({
        id: Date.now(),
        fecha: retiroData.fecha,
        cliente: cuenta.cliente,
        tipo: 'retiro_ahorro',
        concepto: `Retiro de ahorro - ${retiroData.motivo}: ${retiroData.descripcion}`,
        monto: -retiroData.monto,
        saldo: cuenta.saldoActual,
        estado: 'completed'
    });
    
    // Registrar retiro
    if (!appState.retiros) appState.retiros = [];
    
    appState.retiros.push({
        id: Date.now(),
        fecha: retiroData.fecha,
        cuentaId: retiroData.ahorroId,
        clienteId: retiroData.clienteId,
        monto: retiroData.monto,
        motivo: retiroData.motivo,
        descripcion: retiroData.descripcion,
        saldoAnterior: saldoAnterior,
        saldoPosterior: cuenta.saldoActual,
        estado: 'completado'
    });
    
    logDebug('✅ Retiro registrado localmente:', retiroData);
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

// ========== MODALES ==========
function openModal(tipo) {
    const modal = document.getElementById(`${tipo}Modal`);
    if (modal) {
        modal.style.display = 'flex';
        
        switch(tipo) {
            case 'prestamo':
                calcularCuota();
                cargarSelectCliente('prestamo-cliente');
                break;
            case 'ahorro':
                cargarSelectCliente('ahorro-cliente');
                break;
            case 'pago':
                cargarSelectPrestamosPago();
                break;
            case 'retiro':
                cargarModalRetiro();
                break;
        }
        
        const fechaInput = modal.querySelector('input[type="date"]');
        if (fechaInput && !fechaInput.value) {
            fechaInput.value = new Date().toISOString().split('T')[0];
        }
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
    
    if (monto > 0 && tasa > 0 && plazo > 0) {
        const unidad = UNIDADES_TIEMPO[unidadTiempo] || UNIDADES_TIEMPO.mensual;
        const factorTiempo = (unidad.meses * plazo) / 12;
        
        const interesTotal = monto * (tasa / 100) * factorTiempo;
        const totalPagar = monto + interesTotal;
        const cuota = totalPagar / plazo;
        
        document.getElementById('cuota-mensual').textContent = cuota.toFixed(2);
        document.getElementById('total-pagar').textContent = totalPagar.toFixed(2);
        document.getElementById('interes-total').textContent = interesTotal.toFixed(2);
    } else {
        document.getElementById('cuota-mensual').textContent = '0.00';
        document.getElementById('total-pagar').textContent = '0.00';
        document.getElementById('interes-total').textContent = '0.00';
    }
}

// ========== SELECTS DINÁMICOS ==========
async function cargarSelectCliente(selectId) {
    const select = document.getElementById(selectId);
    if (!select) return;
    
    select.innerHTML = '<option value="">Seleccionar cliente...</option>';
    
    if (appState.clientes.length === 0) {
        await cargarClientes();
    }
    
    appState.clientes.forEach(cliente => {
        const option = document.createElement('option');
        option.value = cliente.id;
        option.textContent = `${cliente.nombre} (${cliente.identificacion})`;
        select.appendChild(option);
    });
}

async function cargarSelectPrestamosPago() {
    const select = document.getElementById('pago-prestamo');
    if (!select) return;
    
    select.innerHTML = '<option value="">Seleccionar préstamo...</option>';
    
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
        const option = document.createElement('option');
        option.value = prestamo.id;
        option.textContent = `${prestamo.prestamo} - ${prestamo.cliente} (Saldo: ${formatearMoneda(prestamo.saldoPendiente)})`;
        select.appendChild(option);
    });
}

function cargarModalRetiro() {
    const selectCuenta = document.getElementById('retiro-cuenta');
    const selectCliente = document.getElementById('retiro-cliente');
    
    if (!selectCuenta || !selectCliente) return;
    
    selectCuenta.innerHTML = '<option value="">Seleccionar cuenta...</option>';
    selectCliente.innerHTML = '<option value="">Seleccionar cliente...</option>';
    
    const ahorrosActivos = appState.ahorros.filter(a => 
        a.estado === 'active' && a.saldoActual > 0
    );
    
    ahorrosActivos.forEach(ahorro => {
        const option = document.createElement('option');
        option.value = ahorro.id;
        option.textContent = `${ahorro.cuenta} - ${ahorro.cliente} (${formatearMoneda(ahorro.saldoActual)})`;
        option.dataset.saldo = ahorro.saldoActual;
        selectCuenta.appendChild(option);
    });
    
    // Clientes con ahorros
    const clientesConAhorro = [...new Set(ahorrosActivos.map(a => a.cliente))];
    appState.clientes.forEach(cliente => {
        if (clientesConAhorro.includes(cliente.nombre)) {
            const option = document.createElement('option');
            option.value = cliente.id;
            option.textContent = `${cliente.nombre} (${cliente.identificacion})`;
            selectCliente.appendChild(option);
        }
    });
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
    if (!cliente) return;
    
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

function verDetallePrestamo(id) {
    const prestamo = appState.prestamos.find(p => p.id == id);
    if (!prestamo) return;
    
    actualizarEstadoPorMora(prestamo);
    
    const mensaje = `
        📋 Préstamo: ${prestamo.prestamo}
        👤 Cliente: ${prestamo.cliente}
        📅 Desembolso: ${formatearFecha(prestamo.fechaDesembolso)}
        💰 Monto Original: ${formatearMoneda(prestamo.montoOriginal)}
        💵 Saldo Pendiente: ${formatearMoneda(prestamo.saldoPendiente)}
        📊 Tasa Interés: ${prestamo.tasaInteres}%
        📅 Próximo Vencimiento: ${formatearFecha(prestamo.proximoVencimiento)}
        ⚠️  Días Mora: ${prestamo.diasMora || 0}
        💸 Interés Mora: ${formatearMoneda(prestamo.interesMoraAcumulado)}
        📊 Cuotas: ${prestamo.cuotasPagadas} de ${prestamo.plazoTotal}
        📈 Estado: ${prestamo.estado}
    `;
    
    alert(mensaje);
}

function registrarPagoPrestamo(id) {
    openModal('pago');
    document.getElementById('pago-prestamo').value = id;
    
    const prestamo = appState.prestamos.find(p => p.id == id);
    if (prestamo) {
        const totalAPagar = prestamo.saldoPendiente + (prestamo.interesMoraAcumulado || 0);
        document.getElementById('pago-monto').value = totalAPagar.toFixed(2);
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
        
        setInterval(aplicarActualizacionMora, 60 * 60 * 1000);
        
        logDebug('✅ Aplicación inicializada');
        
    } catch (error) {
        logDebug('❌ Error inicializando:', error);
        
        if (FORZAR_MODO_LOCAL) {
            cargarDatosDemo();
            mostrarNotificacion('Modo demo activado', 'warning');
        } else {
            mostrarNotificacion('Error cargando los datos', 'error');
        }
    }
}

function configurarEventListeners() {
    // Filtros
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
    
    // Pestañas
    document.querySelectorAll('.content-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            cambiarTabContenido(this.dataset.tab);
        });
    });
    
    // Calculadora
    const prestamoInputs = ['prestamo-monto', 'prestamo-tasa', 'prestamo-plazo'];
    prestamoInputs.forEach(id => {
        const input = document.getElementById(id);
        if (input) input.addEventListener('input', calcularCuota);
    });
    
    const prestamoUnidadTiempo = document.getElementById('prestamo-unidad-tiempo');
    if (prestamoUnidadTiempo) prestamoUnidadTiempo.addEventListener('change', calcularCuota);
    
    // Sincronizar
    const sincronizarBtn = document.getElementById('sincronizar-btn');
    if (sincronizarBtn) sincronizarBtn.addEventListener('click', sincronizarDatos);
    
    // Modal retiro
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
    
    // Cerrar modales con Escape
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

// ========== DATOS DE DEMOSTRACIÓN ==========
function cargarDatosDemo() {
    appState.clientes = [
        {
            id: 1,
            nombre: 'Cliente Demo 1',
            identificacion: '1234567890',
            telefono: '0999999999',
            email: 'demo1@ejemplo.com',
            direccion: 'Dirección demo 1',
            ahorroTotal: 5000,
            prestamosActivos: 2,
            estado: 'Activo'
        },
        {
            id: 2,
            nombre: 'Cliente Demo 2',
            identificacion: '0987654321',
            telefono: '0988888888',
            email: 'demo2@ejemplo.com',
            direccion: 'Dirección demo 2',
            ahorroTotal: 3000,
            prestamosActivos: 1,
            estado: 'Activo'
        }
    ];
    
    appState.prestamos = [
        {
            id: 1,
            prestamo: 'P-2024001',
            cliente: 'Cliente Demo 1',
            fechaDesembolso: '2024-01-15',
            montoOriginal: 5000,
            saldoPendiente: 3500,
            tasaInteres: 12,
            plazoTotal: 12,
            cuotasPagadas: 5,
            proximoVencimiento: '2024-06-15',
            estado: 'Al día',
            monthlyPayment: 450,
            unidadTiempo: 'mensual'
        }
    ];
    
    appState.ahorros = [
        {
            id: 1,
            cuenta: 'A-2024001',
            cliente: 'Cliente Demo 1',
            fechaApertura: '2024-01-10',
            saldoActual: 5000,
            interesAcumulado: 150,
            estado: 'active'
        }
    ];
    
    appState.movimientos = [
        {
            id: 1,
            fecha: '2024-01-15',
            cliente: 'Cliente Demo 1',
            tipo: 'desembolso_prestamo',
            concepto: 'Desembolso de préstamo P-2024001',
            monto: -5000,
            saldo: -5000,
            estado: 'completed'
        }
    ];
    
    actualizarUI();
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
window.verDetallePrestamo = verDetallePrestamo;
window.registrarPagoPrestamo = registrarPagoPrestamo;
window.abrirRetiroAhorro = abrirRetiroAhorro;
window.sincronizarDatos = sincronizarDatos;

logDebug('✅ finanzas.js cargado correctamente');
