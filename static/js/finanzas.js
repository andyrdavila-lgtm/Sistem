// ========== CONFIGURACIÓN GLOBAL ==========
const DEBUG_MODE = true;
const FORZAR_MODO_LOCAL = false; // Cambiado a false para usar la API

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

// ========== CONFIGURACIÓN DE API CORREGIDA ==========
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
    tasaMoraDiaria: (0.04 / 30), // 4% mensual = 0.1333% diario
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

// ========== SERVICIO API CORREGIDO ==========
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
        console.log("Préstamo original recibido:", prestamo);
        console.log("Campos disponibles:", Object.keys(prestamo));
        
        // SI el préstamo ya tiene los campos transformados, devolverlo
        if (prestamo.prestamo && prestamo.fechaDesembolso !== undefined && prestamo.montoOriginal > 0) {
            console.log("Ya está transformado, devolviendo tal cual");
            // Asegurar que tasaMora no sea NaN
            if (!prestamo.tasaMora || isNaN(prestamo.tasaMora)) {
                prestamo.tasaMora = 0.04 / 30; // Valor por defecto
            }
            // Asegurar que plazoTotal esté correcto
            if (!prestamo.plazoTotal || prestamo.plazoTotal === 12) {
                prestamo.plazoTotal = prestamo.term_months || 1;
            }
            return prestamo;
        }
        
        // Calcular tasa de mora diaria con valores por defecto
        let tasaMoraDecimal = 0.04 / 30; // Valor por defecto: 4% mensual
        
        if (prestamo.tasa_mora !== undefined && prestamo.tasa_mora !== null) {
            const tasaRaw = parseFloat(prestamo.tasa_mora);
            
            if (tasaRaw > 0) {
                if (tasaRaw >= 1) {
                    tasaMoraDecimal = (tasaRaw / 100) / 30; // Convertir % mensual a decimal diario
                    console.log(`Conversión: ${tasaRaw}% mensual -> ${(tasaMoraDecimal * 100).toFixed(4)}% diario`);
                } else {
                    tasaMoraDecimal = tasaRaw;
                    console.log(`Usando decimal: ${(tasaMoraDecimal * 100).toFixed(4)}% diario`);
                }
            }
        } else if (prestamo.tasaMora !== undefined && prestamo.tasaMora !== null) {
            tasaMoraDecimal = prestamo.tasaMora;
        }
        
        console.log(`Tasa mora final: ${(tasaMoraDecimal * 100).toFixed(4)}% diario`);
        
        // Obtener plazo del préstamo - IMPORTANTE: usar term_months de la base de datos
        const plazoTotal = prestamo.term_months || prestamo.plazoTotal || 1;
        console.log(`Plazo del préstamo: ${plazoTotal} meses (term_months: ${prestamo.term_months})`);
        
        // Calcular próximo vencimiento si no existe
        let proximoVencimiento = prestamo.next_due_date || prestamo.proximoVencimiento;
        if (!proximoVencimiento && (prestamo.disbursement_date || prestamo.fechaDesembolso)) {
            const fechaDes = new Date(prestamo.disbursement_date || prestamo.fechaDesembolso);
            fechaDes.setDate(fechaDes.getDate() + 30);
            proximoVencimiento = fechaDes.toISOString().split('T')[0];
            console.log(`Calculado próximo vencimiento: ${proximoVencimiento}`);
        }
        
        // Calcular días de mora si no existen
        let diasMora = prestamo.dias_mora || prestamo.diasMora;
        if (!diasMora && proximoVencimiento) {
            diasMora = calcularDiasMora(proximoVencimiento);
        }
        
        // Determinar unidad de tiempo basada en payment_frequency o unidad_tiempo
        let unidadTiempo = prestamo.unidad_tiempo || prestamo.payment_frequency || 'mensual';
        // Normalizar valores
        if (unidadTiempo === 'mensual' || unidadTiempo === 'monthly') unidadTiempo = 'mensual';
        if (unidadTiempo === 'diario' || unidadTiempo === 'daily') unidadTiempo = 'diario';
        if (unidadTiempo === 'semanal' || unidadTiempo === 'weekly') unidadTiempo = 'semanal';
        if (unidadTiempo === 'bimestral' || unidadTiempo === 'bimonthly') unidadTiempo = 'bimestral';
        if (unidadTiempo === 'trimestral' || unidadTiempo === 'quarterly') unidadTiempo = 'trimestral';
        if (unidadTiempo === 'semestral' || unidadTiempo === 'semiannual') unidadTiempo = 'semestral';
        if (unidadTiempo === 'anual' || unidadTiempo === 'annual') unidadTiempo = 'anual';
        
        const transformado = {
            id: prestamo.id || 0,
            prestamo: prestamo.loan_number || prestamo.prestamo || `P-${prestamo.id}`,
            cliente: prestamo.cliente || 'Edwin German Ruales Arias',
            fechaDesembolso: prestamo.disbursement_date || prestamo.fechaDesembolso,
            proximoVencimiento: proximoVencimiento,
            fechaUltimoPago: prestamo.last_payment_date || prestamo.fecha_ultimo_pago,
            montoOriginal: parseFloat(prestamo.original_amount || prestamo.montoOriginal || 0),
            saldoPendiente: parseFloat(prestamo.outstanding_balance || prestamo.saldoPendiente || 0),
            tasaInteres: parseFloat(prestamo.interest_rate || prestamo.tasaInteres || 0),
            monthlyPayment: parseFloat(prestamo.monthly_payment || 0),
            plazoTotal: plazoTotal, // Usamos el plazo correcto
            cuotasPagadas: parseInt(prestamo.cuotas_pagadas || prestamo.cuotasPagadas || 0),
            tasaMora: tasaMoraDecimal,
            frecuenciaMora: prestamo.late_fee_frequency || 'diario',
            cargosAdicionales: parseFloat(prestamo.additional_charges || prestamo.cargos_adicionales || 0),
            unidadTiempo: unidadTiempo,
            diasMora: diasMora || 0,
            interesMoraAcumulado: parseFloat(prestamo.interes_mora_acumulado || prestamo.interesMoraAcumulado || 0),
            estado: prestamo.status || prestamo.estado || 'active',
            garantia: prestamo.guarantee_type || prestamo.garantia || '',
            descripcion: prestamo.description || '',
            createdAt: prestamo.created_at
        };
        
        console.log("Préstamo transformado:", transformado);
        console.log("=============================");
        
        return transformado;
    } catch (error) {
        console.error('❌ Error transformando préstamo:', error);
        console.error('Datos que causaron el error:', prestamo);
        return {
            id: prestamo.id || 0,
            prestamo: prestamo.loan_number || `P-${prestamo.id}`,
            cliente: 'Edwin German Ruales Arias',
            fechaDesembolso: prestamo.disbursement_date || '2025-01-01',
            proximoVencimiento: prestamo.next_due_date || '2025-02-01',
            montoOriginal: 500,
            saldoPendiente: 500,
            tasaInteres: 4,
            plazoTotal: 1, // Valor por defecto 1, no 12
            tasaMora: 0.04 / 30,
            diasMora: 0,
            estado: 'active',
            unidadTiempo: 'mensual'
        };
    }
}

function transformarCliente(cliente) {
    try {
        console.log("=== TRANSFORMANDO CLIENTE ===");
        console.log("Cliente original:", cliente);
        
        const clienteTransformado = {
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
        console.log("=== TRANSFORMANDO AHORRO ===");
        console.log("Ahorro original:", ahorro);
        console.log("Campos disponibles:", Object.keys(ahorro));
        
        // Intentar múltiples nombres de campos posibles
        const transformado = {
            id: ahorro.id || 0,
            cuenta: ahorro.account_number || ahorro.cuenta || ahorro.account || `AH-${ahorro.id}`,
            cliente: ahorro.customer_name || ahorro.cliente || ahorro.customer || ahorro.nombre || 'N/A',
            fechaApertura: ahorro.opening_date || ahorro.fechaApertura || ahorro.created_at || '',
            saldoActual: parseFloat(ahorro.current_balance || ahorro.balance || ahorro.saldo || ahorro.saldoActual || 0),
            interesAcumulado: parseFloat(ahorro.accumulated_interest || ahorro.interes || ahorro.interesAcumulado || 0),
            estado: ahorro.status || ahorro.estado || 'Inactivo',
            tipo: ahorro.account_type || ahorro.tipo || 'Ahorros'
        };
        
        console.log("Ahorro transformado:", transformado);
        console.log("============================");
        
        return transformado;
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
        
        const diasMora = Math.max(0, diasDiferencia - CONFIG_MORA.diasGracia);
        console.log(`Cálculo días mora: ${fechaVencimiento} -> ${diasMora} días (diferencia: ${diasDiferencia} - ${CONFIG_MORA.diasGracia} días gracia)`);
        return diasMora;
    } catch (error) {
        logDebug('❌ Error calculando días mora:', error);
        return 0;
    }
}

function calcularInteresMora(prestamo) {
    // Validar tasaMora
    const tasaMoraDiaria = !isNaN(prestamo.tasaMora) && prestamo.tasaMora > 0 
        ? prestamo.tasaMora 
        : (0.04 / 30); // Default 4% mensual = 0.1333% diario
    
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
    
    console.log(`=== CÁLCULO MORA para ${prestamo.prestamo} ===`);
    console.log(`Días mora: ${diasMora}`);
    console.log(`Saldo: ${prestamo.saldoPendiente}`);
    console.log(`Tasa mora diaria: ${(tasaMoraDiaria * 100).toFixed(4)}%`);
    console.log(`Tasa mora mensual equivalente: ${(tasaMoraDiaria * 30 * 100).toFixed(2)}%`);
    
    if (diasMora <= 0 || prestamo.estado === 'Pagado') {
        console.log(`Sin días de mora o préstamo pagado, devolviendo: ${prestamo.interesMoraAcumulado || 0}`);
        return prestamo.interesMoraAcumulado || 0;
    }
    
    let saldo = parseFloat(prestamo.saldoPendiente) || 0;
    let interesAcumulado = 0;
    
    console.log("--- Cálculo día por día ---");
    
    // Interés compuesto diario
    for (let dia = 1; dia <= diasMora; dia++) {
        const interesDelDia = saldo * tasaMoraDiaria;
        interesAcumulado += interesDelDia;
        saldo += interesDelDia; // Interés compuesto
        
        if (dia <= 5 || dia % 30 === 0 || dia === diasMora) {
            console.log(`Día ${dia}: Interés del día = $${interesDelDia.toFixed(4)}, Acumulado = $${interesAcumulado.toFixed(2)}, Nuevo saldo = $${saldo.toFixed(2)}`);
        }
    }
    
    console.log(`Interés total calculado: $${interesAcumulado.toFixed(2)}`);
    console.log(`===================================`);
    
    return interesAcumulado;
}

function calcularTotalConMora(prestamo) {
    const cuotasRestantes = prestamo.plazoTotal - prestamo.cuotasPagadas;
    const totalBase = prestamo.monthlyPayment * cuotasRestantes; // Total restante sin mora
    const mora = calcularInteresMora(prestamo);
    return totalBase + mora;
}

function actualizarEstadoPorMora(prestamo) {
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
    let actualizado = false;
    
    console.log(`Actualizando estado por mora: ${prestamo.prestamo}, días mora: ${diasMora}, estado actual: ${prestamo.estado}`);
    
    if (prestamo.estado === 'Pagado') {
        // Si ya está pagado, no hacer nada
        return false;
    }
    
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
    
    // Asegurarnos que los cambios se guarden en appState
    const index = appState.prestamos.findIndex(p => p.id === prestamo.id);
    if (index !== -1) {
        appState.prestamos[index] = prestamo;
    }
    
    return actualizado;
}

// ========== FUNCIÓN FALTANTE AÑADIDA ==========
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

// ========== GESTIÓN DE DATOS ==========
async function cargarDatosIniciales() {
    try {
        logDebug('📊 Cargando datos iniciales...');
        
        if (!appState.clientId || !appState.userId) {
            throw new Error('Usuario no autenticado');
        }
        
        // Cargar datos secuencialmente para mejor manejo de errores
        await cargarClientes();
        await cargarPrestamos();
        await cargarAhorros();
        await cargarMovimientos();
        
        // Aplicar cálculos de mora
        aplicarActualizacionMora();
        
        // Actualizar dashboard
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
            appState.clientes = (response.clientes || []).map(transformarCliente);
            
            // DEBUG: Mostrar clientes cargados
            console.log("=== CLIENTES CARGADOS ===");
            appState.clientes.forEach((c, i) => {
                console.log(`${i+1}. ID: ${c.id}, Nombre: "${c.nombre}", Email: ${c.email}`);
            });
            console.log("==========================");
            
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
        logDebug('📋 Cargando préstamos desde API...');
        const response = await ApiService.get(API_CONFIG.endpoints.prestamos);
        if (response.success) {
            appState.prestamos = (response.prestamos || []).map(transformarPrestamo);
            
            // TEMPORARY FIX: Ensure all loans have correct data
            appState.prestamos.forEach(prestamo => {
                if (!prestamo.tasaMora || isNaN(prestamo.tasaMora)) {
                    prestamo.tasaMora = 0.04 / 30; // Default value
                }
                if (!prestamo.diasMora || isNaN(prestamo.diasMora)) {
                    prestamo.diasMora = calcularDiasMora(prestamo.proximoVencimiento);
                }
                // Asegurar que el plazo no sea 12 por defecto
                if (prestamo.plazoTotal === 12) {
                    prestamo.plazoTotal = prestamo.term_months || 1;
                }
            });
            
            // DEBUG: Ver primeros préstamos
            console.log("=== PRÉSTAMOS DESPUÉS DE TRANSFORMAR ===");
            appState.prestamos.slice(0, 3).forEach((p, i) => {
                console.log(`${i+1}. ${p.prestamo}:`);
                console.log(`   Fecha Desembolso: ${p.fechaDesembolso}`);
                console.log(`   Saldo: ${p.saldoPendiente}`);
                console.log(`   Próximo Vencimiento: ${p.proximoVencimiento}`);
                console.log(`   Tasa Mora: ${(p.tasaMora * 100).toFixed(4)}% diario`);
                console.log(`   Días Mora: ${p.diasMora}`);
                console.log(`   Plazo: ${p.plazoTotal} ${p.unidadTiempo}`);
                console.log(`   Estado: ${p.estado}`);
            });
            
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
            
            // DEBUG: Mostrar ahorros cargados
            console.log("=== AHORROS CARGADOS ===");
            appState.ahorros.forEach((a, i) => {
                console.log(`${i+1}. ID: ${a.id}, Cuenta: "${a.cuenta}", Cliente: ${a.cliente}, Saldo: ${a.saldoActual}`);
            });
            console.log("==========================");
            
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
    // CORREGIDO: Usar saldoActual del objeto transformado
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
    
    // Forzar recálculo de mora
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
        const estadoClass = estado.toLowerCase() === 'active' ? 'success' : 
                          estado.toLowerCase() === 'activo' ? 'success' : 'secondary';
        
        return `
        <tr>
            <td>${ahorro.cuenta || 'N/A'}</td>
            <td>${ahorro.cliente || 'N/A'}</td>
            <td>${formatearFecha(ahorro.fechaApertura)}</td>
            <td>${formatearMoneda(saldo)}</td>
            <td>${formatearMoneda(ahorro.interesAcumulado || 0)}</td>
            <td><span class="badge badge-${estadoClass}">${estado}</span></td>
            <td>
                <div class="action-btn-group">
                    <button class="action-btn" onclick="verDetalleAhorro(${ahorro.id})" title="Ver detalle">
                        <i class="fas fa-eye"></i>
                    </button>
                    ${(estado.toLowerCase() === 'active' || estado.toLowerCase() === 'activo') && saldo > 0 ? `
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
    if (!tbody) {
        console.error("No se encontró tbody para préstamos");
        return;
    }
    
    console.log("=== CARGANDO TABLA PRÉSTAMOS ===");
    console.log(`Cantidad de préstamos: ${appState.prestamos.length}`);
    
    // Verificar primer préstamo
    if (appState.prestamos.length > 0) {
        const primerPrestamo = appState.prestamos[0];
        console.log("Primer préstamo para mostrar:", primerPrestamo);
        console.log(`Plazo: ${primerPrestamo.plazoTotal} ${primerPrestamo.unidadTiempo || 'meses'}`);
    }
    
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
        let cuotasPagadas = prestamo.cuotasPagadas || 0;
        const plazoTotal = prestamo.plazoTotal || 1;
        
        // Si el préstamo está pagado, mostrar que todas las cuotas están pagadas
        if (prestamo.estado === 'Pagado') {
            cuotasPagadas = plazoTotal;
        }
        
        // Calcular porcentaje de progreso
        let porcentaje = 0;
        if (prestamo.estado === 'Pagado') {
            porcentaje = 100;
        } else {
            porcentaje = Math.min(100, Math.round((cuotasPagadas / plazoTotal) * 100));
        }
        
        const claseProgreso = porcentaje < 30 ? 'bajo' : porcentaje < 70 ? 'medio' : 'alto';
        
        // Calcular total con mora CORRECTAMENTE
        const interesMora = calcularInteresMora(prestamo);
        const totalConMora = (prestamo.saldoPendiente || 0) + interesMora;
        const tieneMora = prestamo.diasMora > 0 && prestamo.estado !== 'Pagado';
        
        // Determinar la etiqueta del plazo basada en unidadTiempo
        const unidadTiempo = prestamo.unidadTiempo || 'mensual';
        let etiquetaPlazo = unidadTiempo;
        
        // Traducir unidad de tiempo a español
        const traducciones = {
            'diario': 'días',
            'semanal': 'semanas',
            'mensual': 'meses',
            'bimestral': 'bimestres',
            'trimestral': 'trimestres',
            'semestral': 'semestres',
            'anual': 'años'
        };
        
        etiquetaPlazo = traducciones[unidadTiempo] || 'meses';
        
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
                    <span class="cuotas-text">${cuotasPagadas} de ${plazoTotal} ${etiquetaPlazo}</span>
                    <div class="progress-bar">
                        <div class="progress-fill ${claseProgreso}" style="width: ${porcentaje}%"></div>
                    </div>
                    <div class="cuotas-porcentaje">${porcentaje}%</div>
                </div>
            </td>
            <td>${prestamo.estado === 'Pagado' ? 'N/A' : formatearFecha(prestamo.proximoVencimiento)}</td>
            <td>
                <span class="badge badge-${getBadgeType(prestamo.estado)}">
                    ${prestamo.estado}
                </span>
            </td>
            <td>
                <button class="action-btn" onclick="verDetallePrestamo(${prestamo.id})" title="Ver detalle">
                    <i class="fas fa-eye"></i>
                </button>
                ${prestamo.estado !== 'Pagado' && prestamo.saldoPendiente > 0 ? `
                <button class="action-btn success" onclick="registrarPagoPrestamo(${prestamo.id})" title="Registrar pago">
                    <i class="fas fa-money-check"></i>
                </button>
                ` : ''}
            </td>
        </tr>
        `;
    }).join('');
}

function cargarTablaClientes() {
    const tbody = document.getElementById('clientes-body');
    const counter = document.getElementById('clientes-counter');
    if (!tbody) return;
    
    // Mostrar clientes cargados o mensaje de error
    if (counter) {
        if (appState.clientes.length === 0) {
            counter.textContent = 'No se pudieron cargar los clientes';
        } else {
            counter.textContent = `${appState.clientes.length} cliente${appState.clientes.length !== 1 ? 's' : ''}`;
        }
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
        
        // Convertir tasa de mora de porcentaje diario a decimal
        let tasaMora = parseFloat(document.getElementById('prestamo-tasa-mora').value) || 0;
        
        // Si el usuario ingresa 0.1333 (para 4% mensual), ya está correcto
        // Si ingresa 4 (para 4% mensual), convertir a decimal diario
        if (tasaMora >= 1) {
            tasaMora = (tasaMora / 100) / 30; // 4% mensual -> 0.001333 diario
        } else if (tasaMora > 0) {
            // Si ingresa 0.1333 (porcentaje diario), convertir a decimal
            tasaMora = tasaMora / 100;
        }
        
        const prestamoData = {
            customer_id: parseInt(document.getElementById('prestamo-cliente').value),
            original_amount: parseFloat(document.getElementById('prestamo-monto').value),
            interest_rate: parseFloat(document.getElementById('prestamo-tasa').value),
            term_months: parseInt(document.getElementById('prestamo-plazo').value),
            payment_frequency: document.getElementById('prestamo-unidad-tiempo').value,
            disbursement_date: document.getElementById('prestamo-fecha').value,
            late_fee_rate: tasaMora, // <-- Ya convertida a decimal
            late_fee_frequency: document.getElementById('prestamo-frecuencia-mora').value,
            additional_charges: parseFloat(document.getElementById('prestamo-cargos-adicionales').value) || 0,
            collateral: document.getElementById('prestamo-garantia').value,
            description: document.getElementById('prestamo-descripcion').value
        };
        
        logDebug('📤 Registrando préstamo:', prestamoData);
        
        // Validaciones básicas
        if (!prestamoData.customer_id) throw new Error('Seleccione un cliente');
        if (prestamoData.original_amount <= 0) throw new Error('Monto inválido');
        if (prestamoData.interest_rate <= 0) throw new Error('Tasa de interés inválida');
        if (prestamoData.term_months <= 0) throw new Error('Plazo inválido');
        
        const response = await ApiService.post(API_CONFIG.endpoints.registrarPrestamo, prestamoData);
        
        if (response.success) {
            mostrarNotificacion(response.message, 'success');
            closeModal('prestamo');
            // Recargar datos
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
            // Agregar campos que el servidor podría necesitar
            client_id: appState.clientId,
            created_by: appState.userId
        };
        
        logDebug('📤 Registrando pago:', pagoData);
        
        // Validar que el préstamo exista
        const prestamo = appState.prestamos.find(p => p.id == pagoData.loan_id);
        if (!prestamo) {
            throw new Error('Préstamo no encontrado');
        }
        
        // Validar que el monto sea positivo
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

// ========== MODALES ==========
async function openModal(tipo) {
    try {
        const modal = document.getElementById(`${tipo}Modal`);
        if (modal) {
            modal.style.display = 'flex';
            
            switch(tipo) {
                case 'prestamo':
                    // Establecer valor por defecto para tasa de mora (0.1333 para 4% mensual)
                    const tasaMoraInput = document.getElementById('prestamo-tasa-mora');
                    if (tasaMoraInput && (!tasaMoraInput.value || tasaMoraInput.value === '0.1')) {
                        tasaMoraInput.value = '0.1333'; // 0.1333% diario = 4% mensual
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
    const cargosAdicionales = parseFloat(document.getElementById('prestamo-cargos-adicionales').value) || 0;
    
    if (monto > 0 && tasa > 0 && plazo > 0) {
        // Interés simple mensual: monto * (tasa/100) * plazo
        const interesTotal = monto * (tasa / 100) * plazo;
        const totalPagar = monto + interesTotal;
        const cuota = totalPagar / plazo;
        const montoADesembolsar = monto - cargosAdicionales;
        
        document.getElementById('cuota-mensual').textContent = cuota.toFixed(2);
        document.getElementById('total-pagar').textContent = totalPagar.toFixed(2);
        document.getElementById('interes-total').textContent = interesTotal.toFixed(2);
        
        // Mostrar monto a desembolsar si existe el elemento
        const desembolsoEl = document.getElementById('monto-desembolsar');
        if (desembolsoEl) {
            desembolsoEl.textContent = montoADesembolsar.toFixed(2);
        }
        
        console.log("=== CÁLCULO DE CUOTA ===");
        console.log(`Monto: $${monto}, Tasa: ${tasa}% mensual, Plazo: ${plazo} meses`);
        console.log(`Interés total: $${interesTotal.toFixed(2)}`);
        console.log(`Total a pagar: $${totalPagar.toFixed(2)}`);
        console.log(`Cuota: $${cuota.toFixed(2)}`);
        console.log(`Monto a desembolsar (neto de cargos): $${montoADesembolsar.toFixed(2)}`);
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
        if (!select) {
            console.error(`No se encontró select con id: ${selectId}`);
            return;
        }
        
        select.innerHTML = '<option value="">Seleccionar cliente...</option>';
        
        // Si no hay clientes, intentar cargarlos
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
            
            // Usar nombre transformado
            const nombreMostrar = cliente.nombre || `Cliente ${cliente.id}`;
            const identificacionMostrar = cliente.identificacion || '';
            
            option.textContent = identificacionMostrar 
                ? `${nombreMostrar} (${identificacionMostrar})`
                : nombreMostrar;
            
            select.appendChild(option);
        });
        
        console.log(`✅ Select ${selectId} cargado con ${appState.clientes.length} clientes`);
    } catch (error) {
        console.error(`❌ Error cargando select ${selectId}:`, error);
        const select = document.getElementById(selectId);
        if (select) {
            select.innerHTML = '<option value="">Error al cargar clientes</option>';
        }
    }
}

async function cargarSelectPrestamosPago() {
    try {
        const select = document.getElementById('pago-prestamo');
        if (!select) {
            console.error("No se encontró select de préstamos para pago");
            return;
        }
        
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
        console.error('❌ Error cargando select de préstamos para pago:', error);
    }
}

function cargarModalRetiro() {
    try {
        const selectCuenta = document.getElementById('retiro-cuenta');
        const selectCliente = document.getElementById('retiro-cliente');
        
        if (!selectCuenta || !selectCliente) return;
        
        selectCuenta.innerHTML = '<option value="">Seleccionar cuenta...</option>';
        selectCliente.innerHTML = '<option value="">Seleccionar cliente...</option>';
        
        // CORREGIDO: Usar nombres de campos consistentes
        const ahorrosActivos = appState.ahorros.filter(a => {
            const estado = a.estado ? a.estado.toLowerCase() : '';
            const saldo = a.saldoActual || 0;
            return (estado === 'active' || estado === 'activo') && saldo > 0;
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
        console.error('❌ Error cargando modal de retiro:', error);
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
    
    // Por ahora, solo mostraremos un mensaje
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
        console.log("Abriendo modal de pago para préstamo:", id);
        openModal('pago');
        
        // Esperar a que el modal se abra completamente
        setTimeout(async () => {
            try {
                const select = document.getElementById('pago-prestamo');
                const prestamo = appState.prestamos.find(p => p.id == id);
                
                if (!prestamo) {
                    console.error("Préstamo no encontrado:", id);
                    mostrarNotificacion('Préstamo no encontrado', 'error');
                    return;
                }
                
                console.log("Préstamo encontrado:", prestamo);
                
                // Si no hay select, crear uno simple
                if (!select) {
                    console.log("Select no encontrado, creando uno...");
                    const modalBody = document.querySelector('#pagoForm .modal-body');
                    if (modalBody) {
                        const selectHtml = `
                            <div class="form-group">
                                <label for="pago-prestamo-select">Préstamo *</label>
                                <select id="pago-prestamo-select" class="form-control" required>
                                    <option value="${prestamo.id}">${prestamo.prestamo} - ${prestamo.cliente}</option>
                                </select>
                            </div>
                        `;
                        modalBody.insertAdjacentHTML('afterbegin', selectHtml);
                    }
                } else {
                    // Cargar opciones normalmente
                    await cargarSelectPrestamosPago();
                    select.value = id;
                }
                
                // Recalcular mora
                actualizarEstadoPorMora(prestamo);
                
                const saldoCapital = parseFloat(prestamo.saldoPendiente) || 0;
                const interesMora = calcularInteresMora(prestamo);
                const totalPagar = saldoCapital + interesMora;
                
                // Actualizar monto
                const montoInput = document.getElementById('pago-monto');
                if (montoInput) {
                    montoInput.value = totalPagar.toFixed(2);
                }
                
                // Crear o actualizar div de información
                let infoDiv = document.getElementById('pago-info');
                if (!infoDiv) {
                    const form = document.getElementById('pagoForm');
                    if (form) {
                        infoDiv = document.createElement('div');
                        infoDiv.id = 'pago-info';
                        infoDiv.className = 'alert alert-info mt-3';
                        form.insertBefore(infoDiv, form.firstChild);
                    }
                }
                
                if (infoDiv) {
                    infoDiv.innerHTML = `
                        <strong>Información del Préstamo</strong><br>
                        <strong>Cliente:</strong> ${prestamo.cliente || 'N/A'}<br>
                        <strong>Saldo Capital:</strong> ${formatearMoneda(saldoCapital)}<br>
                        <strong>Interés por Mora (${prestamo.diasMora || 0} días):</strong> ${formatearMoneda(interesMora)}<br>
                        <strong>Total a Pagar:</strong> <strong class="text-success">${formatearMoneda(totalPagar)}</strong>
                    `;
                }
                
            } catch (innerError) {
                console.error("Error interno en modal de pago:", innerError);
            }
        }, 500); // Más tiempo para que el modal se renderice
    } catch (error) {
        console.error('❌ Error preparando pago:', error);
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

// ========== FUNCIONES DE DEBUG Y CÁLCULO FORZADO ==========
function debugPrestamos() {
    console.log("=== DEBUG PRÉSTAMOS ===");
    appState.prestamos.forEach((p, i) => {
        console.log(`${i+1}. ${p.prestamo}: Estado=${p.estado}, Saldo=${p.saldoPendiente}, Mora=${calcularInteresMora(p)}, DíasMora=${p.diasMora}, TasaMora=${(p.tasaMora * 100).toFixed(4)}%`);
    });
    console.log("======================");
}

function verificarCalculoP0014() {
    const prestamo = appState.prestamos.find(p => p.prestamo === 'P-007-0014');
    if (!prestamo) {
        console.log("Préstamo P-007-0014 no encontrado");
        return;
    }
    
    const diasMora = calcularDiasMora(prestamo.proximoVencimiento);
    const tasaDiaria = 0.04 / 30; // 4% mensual
    let saldo = prestamo.saldoPendiente || 500;
    let interesTotal = 0;
    
    console.log("=== CÁLCULO CORRECTO 4% MENSUAL ===");
    console.log(`Capital inicial: $${saldo}`);
    console.log(`Días mora: ${diasMora}`);
    console.log(`Tasa diaria: ${(tasaDiaria * 100).toFixed(4)}%`);
    
    for (let dia = 1; dia <= diasMora; dia++) {
        const interesDelDia = saldo * tasaDiaria;
        interesTotal += interesDelDia;
        saldo += interesDelDia;
        
        if (dia === 30 || dia === 60 || dia === 67) {
            console.log(`Día ${dia}: Saldo = $${saldo.toFixed(2)}, Interés acumulado = $${interesTotal.toFixed(2)}`);
        }
    }
    
    console.log(`Total después de ${diasMora} días: $${saldo.toFixed(2)}`);
    console.log(`Interés total: $${interesTotal.toFixed(2)}`);
    console.log(`El interés correcto debería ser: $${(saldo - 500).toFixed(2)}`);
}

function calcularMoraForzada() {
    console.log("=== CÁLCULO DE MORA FORZADA (4% mensual) ===");
    
    // Tasa diaria de 4% mensual
    const TASA_DIARIA = 0.04 / 30; // 0.001333
    
    let totalMora = 0;
    let actualizados = 0;
    
    appState.prestamos.forEach(prestamo => {
        if (prestamo.saldoPendiente > 0 && prestamo.proximoVencimiento) {
            // Calcular días de mora manualmente
            const vencimiento = new Date(prestamo.proximoVencimiento);
            const hoy = new Date();
            const diferenciaMs = hoy - vencimiento;
            const diasDiferencia = Math.floor(diferenciaMs / (1000 * 60 * 60 * 24));
            const diasMora = Math.max(0, diasDiferencia - 5);
            
            if (diasMora > 0) {
                // Calcular interés compuesto
                let saldo = prestamo.saldoPendiente;
                let interesAcumulado = 0;
                
                console.log(`\n${prestamo.prestamo}: ${diasMora} días de mora`);
                
                for (let i = 0; i < diasMora; i++) {
                    const interesDelDia = saldo * TASA_DIARIA;
                    interesAcumulado += interesDelDia;
                    saldo += interesDelDia;
                }
                
                // Actualizar objeto
                prestamo.diasMora = diasMora;
                prestamo.interesMoraAcumulado = interesAcumulado;
                prestamo.estado = 'En mora';
                prestamo.tasaMora = TASA_DIARIA;
                
                totalMora += interesAcumulado;
                actualizados++;
                
                console.log(`  Interés: $${interesAcumulado.toFixed(2)}`);
                console.log(`  Total con mora: $${(prestamo.saldoPendiente + interesAcumulado).toFixed(2)}`);
            }
        }
    });
    
    console.log(`\n=== RESUMEN ===`);
    console.log(`Préstamos actualizados: ${actualizados}`);
    console.log(`Mora total calculada: $${totalMora.toFixed(2)}`);
    
    // Actualizar UI
    cargarTablaPrestamos();
    mostrarNotificacion(`Mora calculada para ${actualizados} préstamos`, 'success');
}

function verDatosReales() {
    console.log("=== DATOS REALES EN MEMORIA ===");
    
    console.log("--- CLIENTES ---");
    appState.clientes.forEach((c, i) => {
        console.log(`${i+1}. ID: ${c.id}, Nombre: "${c.nombre}", Email: ${c.email}`);
    });
    
    console.log("--- PRÉSTAMOS ---");
    appState.prestamos.forEach((p, i) => {
        console.log(`${i+1}. ${p.prestamo}:`);
        console.log(`   Cliente: ${p.cliente}`);
        console.log(`   Saldo: ${p.saldoPendiente}`);
        console.log(`   Fecha Desembolso: ${p.fechaDesembolso}`);
        console.log(`   Próximo Vencimiento: ${p.proximoVencimiento}`);
        console.log(`   Estado: ${p.estado}`);
        console.log(`   Plazo: ${p.plazoTotal} ${p.unidadTiempo}`);
        console.log(`   Cuotas Pagadas: ${p.cuotasPagadas}`);
        console.log(`   Tasa Mora: ${(p.tasaMora * 100).toFixed(4)}%`);
        console.log(`   Días Mora: ${p.diasMora}`);
    });
    
    console.log("--- AHORROS ---");
    appState.ahorros.forEach((a, i) => {
        console.log(`${i+1}. ID: ${a.id}, Cuenta: "${a.cuenta}", Cliente: ${a.cliente}, Saldo: ${a.saldoActual}`);
    });
    
    console.log("===============================");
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
        
        // Ejecutar debug después de cargar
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
window.verificarCalculoP0014 = verificarCalculoP0014;
window.calcularMoraForzada = calcularMoraForzada;
window.verDatosReales = verDatosReales;

logDebug('✅ finanzas.js cargado correctamente');


