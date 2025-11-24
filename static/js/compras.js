// static/js/compras.js - MÓDULO DE COMPRAS CORREGIDO CON VERIFICACIÓN DE TABLAS Y ESTRUCTURA

// Variables globales específicas de compras
let currentCompras = [];
let currentProveedores = [];
let currentOrdenes = [];
let currentProductosCompras = [];
let currentHistorialCompras = [];
let editingOrdenId = null;
let editingProveedorId = null;

// Función para verificar endpoints de compras
async function verificarEndpointsCompras() {
    const endpoints = [
        '/api/compras/ordenes',
        '/api/compras/ordenes/1', // Probar con una orden que debería existir
        '/api/compras/proveedores',
        '/api/compras/stats'
    ];
    
    console.log('🔍 Verificando endpoints de compras...');
    
    for (const endpoint of endpoints) {
        try {
            const response = await fetch(endpoint);
            console.log(`🔍 ${endpoint}: ${response.status}`);
            
            if (!response.ok) {
                console.warn(`⚠️ Endpoint ${endpoint} respondió con estado: ${response.status}`);
            } else {
                const result = await response.json();
                console.log(`✅ ${endpoint}:`, result.success ? 'Éxito' : 'Error en respuesta');
            }
        } catch (error) {
            console.error(`❌ ${endpoint}:`, error.message);
        }
    }
}

// Función para verificar y crear tablas si es necesario
async function verificarTablasCompras() {
    try {
        console.log('🔧 Verificando tablas de compras...');
        const response = await fetch('/api/compras/crear-tablas', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        const result = await response.json();
        if (result.success) {
            console.log('✅ Tablas de compras verificadas/creadas');
        } else {
            console.warn('⚠️ No se pudieron crear las tablas de compras:', result.error);
        }
    } catch (error) {
        console.error('❌ Error verificando tablas de compras:', error);
    }
}

// Función para verificar y reparar la estructura de la tabla
async function verificarEstructuraCompleta() {
    try {
        console.log('🔧 Verificando estructura completa de tablas...');
        const response = await fetch('/api/compras/verificar-estructura-completa', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        const result = await response.json();
        if (result.success) {
            console.log('✅ Estructura completa de tablas verificada/corregida');
        } else {
            console.warn('⚠️ No se pudo verificar la estructura completa:', result.error);
        }
    } catch (error) {
        console.error('❌ Error verificando estructura completa:', error);
    }
}

// Corrección automática de eventos onclick mal formados
function fixIncorrectOnClickEvents() {
    console.log('🔧 Corrigiendo eventos onclick incorrectos...');
    
    // Buscar y corregir todos los elementos con onclick mal formado
    const elements = document.querySelectorAll('[onclick*="OC("]');
    elements.forEach(element => {
        const onclickAttr = element.getAttribute('onclick');
        if (onclickAttr.includes("OC('orden')")) {
            element.setAttribute('onclick', "openModal('orden')");
            console.log('✅ Corregido: OC(\'orden\') → openModal(\'orden\')');
        } else if (onclickAttr.includes("OC('proveedor')")) {
            element.setAttribute('onclick', "openModal('proveedor')");
            console.log('✅ Corregido: OC(\'proveedor\') → openModal(\'proveedor\')');
        } else if (onclickAttr.includes("OC('producto')")) {
            element.setAttribute('onclick', "openModal('producto')");
            console.log('✅ Corregido: OC(\'producto\') → openModal(\'producto\')');
        }
    });
    
    // También corregir cualquier otro patrón incorrecto
    const allElements = document.querySelectorAll('[onclick]');
    allElements.forEach(element => {
        const onclickAttr = element.getAttribute('onclick');
        if (onclickAttr && onclickAttr.includes('OC') && !onclickAttr.includes('openModal')) {
            console.warn('⚠️ Elemento con onclick potencialmente incorrecto:', element);
            // Intentar corregir automáticamente
            if (onclickAttr.includes('orden')) {
                element.setAttribute('onclick', "openModal('orden')");
            } else if (onclickAttr.includes('proveedor')) {
                element.setAttribute('onclick', "openModal('proveedor')");
            } else if (onclickAttr.includes('producto')) {
                element.setAttribute('onclick', "openModal('producto')");
            }
        }
    });
}

// 1. Inicialización del módulo de compras
// Modificar initializeComprasModule para incluir contabilidad
async function initializeComprasModule() {
    console.log('🛒 Inicializando módulo de compras...');
    
    try {
        // Verificar endpoints (solo para debugging)
        await verificarEndpointsCompras();
        
        // Primero verificar las tablas básicas
        await verificarTablasCompras();
        
        // Luego verificar la estructura completa (incluye contabilidad)
        await verificarEstructuraCompleta();
        
        await loadComprasData();
        setupComprasEventListeners();
        setupComprasFilters();
        await loadProveedores();
        await loadOrdenesCompra();
        
        // Cargar información de contabilidad
        await actualizarResumenCuentasPorPagar();
        
        // Cargar próximas entregas de forma segura
        try {
            await loadProximasEntregas();
        } catch (entregasError) {
            console.warn('⚠️ No se pudieron cargar próximas entregas:', entregasError.message);
        }
        
        await updateComprasStats();
        
        // Sincronizar con módulo de productos si está disponible
        syncWithProductsModule();
        
        console.log('✅ Módulo de compras inicializado correctamente');
        
    } catch (error) {
        console.error('❌ Error en inicialización:', error);
        showComprasNotification('Error inicializando módulo de compras: ' + error.message, 'error');
    }
}

// 2. Sincronización con módulo de productos
function syncWithProductsModule() {
    console.log('🔄 Sincronizando módulo de compras con productos...');
    
    // Si el módulo de productos está disponible, usar sus datos
    if (typeof currentProducts !== 'undefined' && currentProducts.length > 0) {
        console.log('✅ Usando datos existentes del módulo de productos:', currentProducts.length);
        currentProductosCompras = currentProducts;
        updateProductosSelects();
    } else {
        // Si no, cargar productos específicamente para compras
        console.log('🔄 Cargando productos específicos para compras...');
        loadProductosCompras();
    }
}

// 3. Configurar event listeners para compras
function setupComprasEventListeners() {
    console.log('🔧 Configurando event listeners de compras...');
    
    // Tabs de compras
    const comprasTabs = document.querySelectorAll('.content-tab');
    comprasTabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const tabName = this.getAttribute('data-tab');
            console.log('📂 Cambiando a pestaña:', tabName);
            showComprasTab(tabName);
        });
    });
    
    // Filtros
    const clearFiltersBtn = document.getElementById('clear-filters');
    const exportBtn = document.getElementById('export-btn');
    
    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', clearAllFilters);
    }
    
    if (exportBtn) {
        exportBtn.addEventListener('click', exportComprasReport);
    }
    
    // Formularios modales
    setupModalEventListeners();
}

// 4. Configurar filtros de compras
function setupComprasFilters() {
    const fechaInicio = document.getElementById('filter-fecha-inicio');
    const fechaFin = document.getElementById('filter-fecha-fin');
    const proveedor = document.getElementById('filter-proveedor');
    const estado = document.getElementById('filter-estado');
    
    [fechaInicio, fechaFin, proveedor, estado].forEach(element => {
        if (element) {
            element.addEventListener('change', aplicarFiltros);
        }
    });
}

// 5. Aplicar filtros
async function aplicarFiltros() {
    const filtros = {
        fecha_inicio: document.getElementById('filter-fecha-inicio')?.value || '',
        fecha_fin: document.getElementById('filter-fecha-fin')?.value || '',
        proveedor_id: document.getElementById('filter-proveedor')?.value || '',
        estado: document.getElementById('filter-estado')?.value || ''
    };
    
    // Mostrar indicador de filtros activos
    mostrarIndicadorFiltros(filtros);
    
    try {
        // Cargar órdenes con filtros
        const queryParams = new URLSearchParams();
        Object.entries(filtros).forEach(([key, value]) => {
            if (value) queryParams.append(key, value);
        });
        
        const response = await fetch(`/api/compras/ordenes?${queryParams}`);
        if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);
        
        const result = await response.json();
        if (result.success) {
            currentOrdenes = result.ordenes;
            renderOrdenesTable(currentOrdenes);
        }
    } catch (error) {
        console.error('Error aplicando filtros:', error);
        showComprasNotification('Error aplicando filtros', 'error');
    }
}

// 6. Mostrar indicador de filtros activos
function mostrarIndicadorFiltros(filtros) {
    const indicator = document.getElementById('filter-indicator');
    const filterText = document.getElementById('filter-text');
    
    if (!indicator || !filterText) return;
    
    const filtrosActivos = [];
    
    if (filtros.fecha_inicio) {
        filtrosActivos.push(`Desde: ${filtros.fecha_inicio}`);
    }
    if (filtros.fecha_fin) {
        filtrosActivos.push(`Hasta: ${filtros.fecha_fin}`);
    }
    if (filtros.proveedor_id) {
        const proveedorSelect = document.getElementById('filter-proveedor');
        const proveedorNombre = proveedorSelect.options[proveedorSelect.selectedIndex].text;
        filtrosActivos.push(`Proveedor: ${proveedorNombre}`);
    }
    if (filtros.estado) {
        filtrosActivos.push(`Estado: ${filtros.estado}`);
    }
    
    if (filtrosActivos.length > 0) {
        filterText.textContent = filtrosActivos.join(' | ');
        indicator.style.display = 'block';
    } else {
        indicator.style.display = 'none';
    }
}

// 7. Función mejorada para cargar próximas entregas
async function loadProximasEntregas() {
    try {
        console.log('📅 Intentando cargar próximas entregas...');
        const response = await fetch('/api/compras/proximas-entregas');
        
        if (!response.ok) {
            if (response.status === 404) {
                console.log('⚠️ Ruta de próximas entregas no disponible, usando datos de órdenes pendientes');
                await loadProximasEntregasFallback();
                return;
            }
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        const container = document.getElementById('proximas-entregas');
        
        if (!container) return;
        
        if (result.success && result.entregas && result.entregas.length > 0) {
            container.innerHTML = '';
            result.entregas.forEach(entrega => {
                const item = document.createElement('div');
                item.className = 'reminder-item';
                item.innerHTML = `
                    <div class="reminder-date">${formatearFechaRelativa(entrega.fecha_entrega)}</div>
                    <div class="reminder-text">${entrega.numero_orden} - ${entrega.proveedor_nombre}</div>
                `;
                container.appendChild(item);
            });
        } else {
            await loadProximasEntregasFallback();
        }
    } catch (error) {
        console.error('Error cargando próximas entregas:', error);
        await loadProximasEntregasFallback();
    }
}

// 8. Fallback para cuando la API no está disponible
async function loadProximasEntregasFallback() {
    const container = document.getElementById('proximas-entregas');
    if (!container) return;
    
    try {
        // Usar órdenes pendientes como fallback
        const ordenesPendientes = currentOrdenes.filter(orden => 
            orden.estado === 'pendiente' || orden.estado === 'en-proceso'
        ).slice(0, 3); // Máximo 3
        
        if (ordenesPendientes.length > 0) {
            container.innerHTML = '';
            ordenesPendientes.forEach(orden => {
                const item = document.createElement('div');
                item.className = 'reminder-item';
                item.innerHTML = `
                    <div class="reminder-date">${formatearFechaRelativa(orden.fecha_entrega)}</div>
                    <div class="reminder-text">${orden.numero_orden} - ${orden.proveedor}</div>
                `;
                container.appendChild(item);
            });
        } else {
            container.innerHTML = `
                <div class="reminder-item">
                    <div class="reminder-text">No hay entregas próximas</div>
                </div>
            `;
        }
    } catch (error) {
        console.error('Error en fallback de entregas:', error);
        container.innerHTML = `
            <div class="reminder-item">
                <div class="reminder-text">No hay entregas próximas</div>
            </div>
        `;
    }
}

// 9. Función auxiliar para formato de fecha
function formatearFechaRelativa(fechaString) {
    if (!fechaString) return 'Sin fecha';
    
    const fecha = new Date(fechaString);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    
    const diffTime = fecha - hoy;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Hoy';
    if (diffDays === 1) return 'Mañana';
    if (diffDays === -1) return 'Ayer';
    if (diffDays < 0) return `Hace ${Math.abs(diffDays)} días`;
    if (diffDays < 7) return `En ${diffDays} días`;
    
    return fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

// 10. Manejar pestañas de compras
function showComprasTab(tabName) {
    console.log('🔀 Mostrando pestaña de compras:', tabName);
    
    // Ocultar todos los contenidos de pestañas
    const tabContents = document.querySelectorAll('.tab-content');
    tabContents.forEach(content => {
        content.classList.remove('active');
    });
    
    // Remover active de todos los botones de pestañas
    const tabs = document.querySelectorAll('.content-tab');
    tabs.forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Mostrar pestaña seleccionada
    const activeTabContent = document.getElementById(`${tabName}-content`);
    if (activeTabContent) {
        activeTabContent.classList.add('active');
    }
    
    // Activar botón correspondiente
    const activeTabButton = document.querySelector(`.content-tab[data-tab="${tabName}"]`);
    if (activeTabButton) {
        activeTabButton.classList.add('active');
    }
    
    // Cargar datos específicos de la pestaña
    switch(tabName) {
        case 'ordenes':
            loadOrdenesCompra();
            break;
        case 'proveedores':
            loadProveedores();
            break;
        case 'productos':
            loadProductosCompras();
            break;
        case 'historial':
            loadHistorialCompras();
            break;
    }
}

// 11. Cargar datos de compras
async function loadComprasData() {
    try {
        console.log('📦 Cargando datos de compras...');
        
        // Cargar en paralelo
        await Promise.all([
            loadComprasStats(),
            loadProveedores(),
            loadOrdenesCompra()
        ]);
        
        console.log('✅ Datos de compras cargados exitosamente');
    } catch (error) {
        console.error('❌ Error cargando datos de compras:', error);
        showComprasNotification('Error cargando datos de compras: ' + error.message, 'error');
    }
}

// 12. Cargar estadísticas de compras
async function loadComprasStats() {
    try {
        const response = await fetch('/api/compras/stats');
        const result = await response.json();
        
        if (result.success) {
            updateComprasStatsUI(result.stats);
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
        console.error('Error cargando estadísticas de compras:', error);
        // No usar datos de prueba
        updateComprasStatsUI({
            total_compras: 0,
            ordenes_pendientes: 0,
            proveedores_activos: 0,
            entregas_pendientes: 0
        });
    }
}

// 13. Actualizar UI de estadísticas
function updateComprasStatsUI(stats) {
    // Sidebar
    const sidebarTotal = document.getElementById('sidebar-total-compras');
    const sidebarOrdenes = document.getElementById('sidebar-ordenes-pendientes');
    const sidebarProveedores = document.getElementById('sidebar-proveedores');
    
    if (sidebarTotal) sidebarTotal.textContent = `$${(stats.total_compras || 0).toFixed(2)}`;
    if (sidebarOrdenes) sidebarOrdenes.textContent = stats.ordenes_pendientes || 0;
    if (sidebarProveedores) sidebarProveedores.textContent = stats.proveedores_activos || 0;
    
    // Main stats - remover tendencias fijas
    const mainTotal = document.getElementById('total-compras');
    const mainOrdenes = document.getElementById('ordenes-activas');
    const mainEntregas = document.getElementById('entregas-pendientes');
    const mainProveedores = document.getElementById('proveedores-activos');
    
    if (mainTotal) {
        mainTotal.textContent = `$${(stats.total_compras || 0).toFixed(2)}`;
        // Remover o actualizar tendencia dinámicamente
        const trendElement = mainTotal.parentElement.querySelector('.finance-stat-trend');
        if (trendElement) {
            trendElement.textContent = ''; // Limpiar tendencia fija
        }
    }
    if (mainOrdenes) {
        mainOrdenes.textContent = stats.ordenes_pendientes || 0;
        const trendElement = mainOrdenes.parentElement.querySelector('.finance-stat-trend');
        if (trendElement) trendElement.textContent = '';
    }
    if (mainEntregas) {
        mainEntregas.textContent = stats.entregas_pendientes || 0;
        const trendElement = mainEntregas.parentElement.querySelector('.finance-stat-trend');
        if (trendElement) trendElement.textContent = '';
    }
    if (mainProveedores) {
        mainProveedores.textContent = stats.proveedores_activos || 0;
        const trendElement = mainProveedores.parentElement.querySelector('.finance-stat-trend');
        if (trendElement) trendElement.textContent = '';
    }
}

// 14. Cargar proveedores
async function loadProveedores() {
    try {
        console.log('🏢 Cargando proveedores...');
        const response = await fetch('/api/compras/proveedores');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            // FILTRAR: Solo mostrar proveedores activos
            currentProveedores = result.proveedores.filter(proveedor => 
                proveedor.estado === 'activo'
            );
            
            // Guardar todos los proveedores por si los necesitamos
            window.allProveedores = result.proveedores;
            
            renderProveedoresTable(currentProveedores);
            updateProveedoresSelect();
            updateFiltroProveedores();
            
            console.log('✅ Proveedores activos cargados:', currentProveedores.length);
            console.log('📋 Total de proveedores (incluyendo inactivos):', result.proveedores.length);
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
        console.error('Error cargando proveedores:', error);
        showComprasNotification('Error cargando proveedores: ' + error.message, 'error');
        currentProveedores = [];
        renderProveedoresTable(currentProveedores);
        updateProveedoresSelect();
        updateFiltroProveedores();
    }
}
// 15. Actualizar filtro de proveedores
function updateFiltroProveedores() {
    const filtroProveedor = document.getElementById('filter-proveedor');
    if (!filtroProveedor) return;
    
    const currentValue = filtroProveedor.value;
    filtroProveedor.innerHTML = '<option value="">Todos los proveedores</option>';
    
    currentProveedores.forEach(proveedor => {
        if (proveedor.estado === 'activo') {
            const option = document.createElement('option');
            option.value = proveedor.id;
            option.textContent = proveedor.nombre;
            filtroProveedor.appendChild(option);
        }
    });
    
    // Restaurar valor si existe
    if (currentValue) {
        filtroProveedor.value = currentValue;
    }
}

// 16. Renderizar tabla de proveedores
function renderProveedoresTable(proveedores) {
    const tbody = document.getElementById('proveedores-body');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (proveedores.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; padding: 20px;">
                    No hay proveedores registrados
                </td>
            </tr>
        `;
        return;
    }
    
    proveedores.forEach(proveedor => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${proveedor.id}</td>
            <td><strong>${proveedor.nombre}</strong></td>
            <td>${proveedor.contacto}</td>
            <td>${proveedor.telefono}</td>
            <td>${proveedor.email}</td>
            <td>${proveedor.productos}</td>
            <td>
                <span class="${proveedor.estado === 'activo' ? 'normal-stock' : 'out-of-stock'}">
                    ${proveedor.estado === 'activo' ? 'Activo' : 'Inactivo'}
                </span>
            </td>
            <td>
                <button class="action-btn primary" onclick="editarProveedor(${proveedor.id})">
                    <i class="fas fa-edit"></i> Editar
                </button>
                <button class="action-btn danger" onclick="eliminarProveedor(${proveedor.id})">
                    <i class="fas fa-trash"></i> Eliminar
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// 17. Cargar órdenes de compra
async function loadOrdenesCompra() {
    try {
        console.log('📋 Cargando órdenes de compra...');
        const response = await fetch('/api/compras/ordenes');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            currentOrdenes = result.ordenes;
            renderOrdenesTable(currentOrdenes);
            
            console.log('✅ Órdenes cargadas:', currentOrdenes.length);
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
        console.error('Error cargando órdenes:', error);
        showComprasNotification('Error cargando órdenes: ' + error.message, 'error');
        // No usar datos de prueba
        currentOrdenes = [];
        renderOrdenesTable(currentOrdenes);
    }
}

// 18. Renderizar tabla de órdenes
function renderOrdenesTable(ordenes) {
    const tbody = document.getElementById('ordenes-body');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (ordenes.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; padding: 20px;">
                    No hay órdenes de compra registradas
                </td>
            </tr>
        `;
        return;
    }
    
    ordenes.forEach(orden => {
        const row = document.createElement('tr');
        
        // Determinar qué botones mostrar según el estado
        const puedePagar = orden.estado === 'pendiente' || orden.estado === 'recibido';
        const puedeRecibir = orden.estado === 'pendiente' || orden.estado === 'pagado';
        const puedeCancelar = orden.estado === 'pendiente';
        
        row.innerHTML = `
            <td><strong>${orden.numero_orden}</strong></td>
            <td>${orden.proveedor}</td>
            <td>${new Date(orden.fecha).toLocaleDateString()}</td>
            <td>$${orden.total?.toFixed(2) || '0.00'}</td>
            <td>
                <span class="${getOrdenEstadoClass(orden.estado)}">
                    ${getOrdenEstadoText(orden.estado)}
                </span>
            </td>
            <td>${orden.fecha_entrega ? new Date(orden.fecha_entrega).toLocaleDateString() : 'N/A'}</td>
            <td>
                <button class="action-btn primary" onclick="verOrden(${orden.id})">
                    <i class="fas fa-eye"></i> Ver
                </button>
                ${puedePagar ? `
                <button class="action-btn success" onclick="marcarComoPagado(${orden.id})">
                    <i class="fas fa-money-bill-wave"></i> Pagado
                </button>
                ` : ''}
                ${puedeRecibir ? `
                <button class="action-btn warning" onclick="marcarComoRecibido(${orden.id})">
                    <i class="fas fa-truck-loading"></i> Recibido
                </button>
                ` : ''}
                ${puedeCancelar ? `
                <button class="action-btn danger" onclick="cancelarOrden(${orden.id})">
                    <i class="fas fa-times"></i> Cancelar
                </button>
                ` : ''}
            </td>
        `;
        tbody.appendChild(row);
    });
}

// 19. Cargar productos para compras
async function loadProductosCompras() {
    try {
        console.log('📦 Cargando productos para compras...');
        
        // Intentar usar los productos del módulo de productos si están disponibles
        if (typeof currentProducts !== 'undefined' && currentProducts.length > 0) {
            currentProductosCompras = currentProducts;
            console.log('✅ Usando productos del módulo de productos:', currentProductosCompras.length);
        } else {
            // Usar API general de productos
            console.log('🔄 Usando API general de productos...');
            const response = await fetch('/api/products');
            
            if (!response.ok) {
                throw new Error(`Error HTTP: ${response.status}`);
            }
            
            const result = await response.json();
            
            // Manejar diferentes formatos de respuesta
            if (result.success) {
                currentProductosCompras = result.products || result.data || [];
            } else if (Array.isArray(result)) {
                currentProductosCompras = result;
            } else {
                currentProductosCompras = [];
                console.warn('⚠️ Formato de respuesta inesperado:', result);
            }
            
            console.log('✅ Productos cargados para compras:', currentProductosCompras.length);
        }
        
        renderProductosComprasTable(currentProductosCompras);
        updateProductosSelects();
        
    } catch (error) {
        console.error('Error cargando productos para compras:', error);
        showComprasNotification('Error cargando productos: ' + error.message, 'error');
        // No usar datos de prueba
        currentProductosCompras = [];
        renderProductosComprasTable(currentProductosCompras);
        updateProductosSelects();
    }
}

// 20. Renderizar tabla de productos para compras
function renderProductosComprasTable(productos) {
    const tbody = document.getElementById('productos-body');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (productos.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; padding: 20px;">
                    No hay productos registrados
                </td>
            </tr>
        `;
        return;
    }
    
    productos.forEach(producto => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${producto.sku || producto.codigo || 'N/A'}</td>
            <td><strong>${producto.name}</strong></td>
            <td>${producto.category || 'General'}</td>
            <td>${producto.proveedor || 'N/A'}</td>
            <td>$${producto.price?.toFixed(2) || '0.00'}</td>
            <td>${producto.stock || 0}</td>
            <td>
                <span class="${producto.is_active !== false ? 'normal-stock' : 'out-of-stock'}">
                    ${producto.is_active !== false ? 'Activo' : 'Inactivo'}
                </span>
            </td>
            <td>
                <button class="action-btn primary" onclick="seleccionarProducto(${producto.id})">
                    <i class="fas fa-cart-plus"></i> Comprar
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// 21. Cargar historial de compras
async function loadHistorialCompras() {
    try {
        console.log('📊 Cargando historial de compras...');
        const response = await fetch('/api/compras/historial');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            currentHistorialCompras = result.historial;
            renderHistorialTable(currentHistorialCompras);
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
        console.error('Error cargando historial:', error);
        showComprasNotification('Error cargando historial: ' + error.message, 'error');
        // No usar datos de prueba
        currentHistorialCompras = [];
        renderHistorialTable(currentHistorialCompras);
    }
}

// 22. Renderizar tabla de historial
function renderHistorialTable(historial) {
    const tbody = document.getElementById('historial-body');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (!historial || historial.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; padding: 30px; color: #666;">
                    <i class="fas fa-inbox" style="font-size: 48px; margin-bottom: 16px; display: block; opacity: 0.5;"></i>
                    <h4 style="margin: 0; color: #333;">No hay historial de compras</h4>
                    <p style="margin: 8px 0 0 0; font-size: 14px;">
                        Las compras realizadas aparecerán aquí.
                    </p>
                </td>
            </tr>
        `;
        return;
    }
    
    historial.forEach(item => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${new Date(item.fecha).toLocaleDateString()}</td>
            <td>${item.proveedor}</td>
            <td><strong>${item.orden_id}</strong></td>
            <td>${item.producto}</td>
            <td>${item.cantidad}</td>
            <td>$${item.precio_unitario?.toFixed(2) || '0.00'}</td>
            <td>$${item.total?.toFixed(2) || '0.00'}</td>
            <td>
                <span class="${getOrdenEstadoClass(item.estado)}">
                    ${getOrdenEstadoText(item.estado)}
                </span>
            </td>
            <td>
                <button class="action-btn primary" onclick="verDetalleCompra(${item.id})">
                    <i class="fas fa-search"></i> Detalle
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// 23. Funciones auxiliares para estados
function getOrdenEstadoClass(estado) {
    const classes = {
        'pendiente': 'low-stock',
        'aprobado': 'normal-stock', 
        'en-proceso': 'normal-stock',
        'pagado': 'success-status',
        'recibido': 'success-status',
        'completado': 'success-status',
        'cancelado': 'out-of-stock'
    };
    return classes[estado] || 'normal-stock';
}

function getOrdenEstadoText(estado) {
    const texts = {
        'pendiente': 'Pendiente',
        'aprobado': 'Aprobado',
        'en-proceso': 'En Proceso',
        'pagado': 'Pagado',
        'recibido': 'Recibido',
        'completado': 'Completado',
        'cancelado': 'Cancelado'
    };
    return texts[estado] || estado;
}

// 24. Actualizar selects con datos cargados - CORREGIDO
function updateProveedoresSelect() {
    const selects = document.querySelectorAll('select[id*="proveedor"]');
    
    selects.forEach(select => {
        // Excluir específicamente el select de condiciones de pago
        if (select.id !== 'filter-proveedor' && select.id !== 'proveedor-condiciones') {
            const currentValue = select.value;
            select.innerHTML = '<option value="">Seleccionar proveedor</option>';
            
            currentProveedores.forEach(proveedor => {
                if (proveedor.estado === 'activo') {
                    const option = document.createElement('option');
                    option.value = proveedor.id;
                    option.textContent = proveedor.nombre;
                    select.appendChild(option);
                }
            });
            
            // Restaurar valor seleccionado si existe
            if (currentValue) {
                select.value = currentValue;
            }
        }
    });
}

function updateProductosSelects() {
    const selects = document.querySelectorAll('.producto-select');
    
    selects.forEach(select => {
        const currentValue = select.value;
        select.innerHTML = '<option value="">Seleccionar producto</option>';
        
        currentProductosCompras.forEach(producto => {
            if (producto.is_active !== false) {
                const option = document.createElement('option');
                option.value = producto.id;
                option.textContent = `${producto.name} - $${producto.price?.toFixed(2) || '0.00'}`;
                option.setAttribute('data-precio', producto.price || 0);
                select.appendChild(option);
            }
        });
        
        // Restaurar valor seleccionado si existe
        if (currentValue) {
            select.value = currentValue;
        }
    });
}

// 25. Manejo de modales - ACTUALIZADO PARA INCLUIR IMPUESTOS
function setupModalEventListeners() {
    // Cálculo automático de totales en orden
    document.addEventListener('input', function(e) {
        if (e.target.classList.contains('cantidad-input') || 
            e.target.classList.contains('precio-input') ||
            e.target.classList.contains('producto-select') ||
            e.target.id === 'orden-impuestos') {  // ← AGREGAR ESTA LÍNEA
            calcularTotalesOrden();
        }
    });
    
    // Cambio de producto en select
    document.addEventListener('change', function(e) {
        if (e.target.classList.contains('producto-select') && e.target.value) {
            const productoId = e.target.value;
            const producto = currentProductosCompras.find(p => p.id == productoId);
            if (producto && producto.price) {
                const precioInput = e.target.closest('.producto-item').querySelector('.precio-input');
                if (precioInput && !precioInput.value) {
                    precioInput.value = producto.price;
                    calcularTotalesOrden();
                }
            }
        }
    });
}

// 26. Funciones de modales
function openModal(type) {
    console.log('📝 Abriendo modal:', type);
    const modal = document.getElementById(`${type}Modal`);
    if (modal) {
        modal.style.display = 'flex';
        
        // Inicializar modal según tipo
        switch(type) {
            case 'orden':
                inicializarModalOrden();
                break;
            case 'proveedor':
                inicializarModalProveedor();
                break;
            case 'producto':
                inicializarModalProducto();
                break;
        }
    }
}

function closeModal(type) {
    const modal = document.getElementById(`${type}Modal`);
    if (modal) {
        modal.style.display = 'none';
        document.getElementById(`${type}Form`).reset();
        
        // Limpiar estados de edición
        if (type === 'orden') editingOrdenId = null;
        if (type === 'proveedor') editingProveedorId = null;
    }
}

function inicializarModalOrden() {
    // Limpiar lista de productos
    const productosLista = document.getElementById('productos-lista');
    if (productosLista) {
        productosLista.innerHTML = '';
        agregarProducto(); // Agregar primera línea
    }
    
    // Establecer fecha de entrega por defecto (3 días desde hoy)
    const fechaEntrega = document.getElementById('orden-fecha-entrega');
    if (fechaEntrega) {
        const today = new Date();
        today.setDate(today.getDate() + 3);
        fechaEntrega.value = today.toISOString().split('T')[0];
    }
    
    calcularTotalesOrden();
}

function inicializarModalProveedor() {
    // Resetear formulario
    editingProveedorId = null;
}

function inicializarModalProducto() {
    // Resetear formulario
}

// 27. Manejo de productos en orden
function agregarProducto() {
    const productosLista = document.getElementById('productos-lista');
    if (!productosLista) return;
    
    const productoItem = document.createElement('div');
    productoItem.className = 'producto-item';
    productoItem.innerHTML = `
        <div class="form-row">
            <div class="form-group">
                <select class="form-select producto-select" required>
                    <option value="">Seleccionar producto</option>
                </select>
            </div>
            <div class="form-group">
                <input type="number" class="form-input cantidad-input" placeholder="Cantidad" min="1" required value="1">
            </div>
            <div class="form-group">
                <input type="number" class="form-input precio-input" placeholder="Precio Unitario" step="0.01" min="0" required>
            </div>
            <div class="form-group">
                <button type="button" class="btn btn-danger" onclick="eliminarProducto(this)">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
    
    productosLista.appendChild(productoItem);
    updateProductosSelects();
    calcularTotalesOrden();
}

function eliminarProducto(button) {
    const productoItem = button.closest('.producto-item');
    if (productoItem && document.querySelectorAll('.producto-item').length > 1) {
        productoItem.remove();
        calcularTotalesOrden();
    } else {
        showComprasNotification('Debe haber al menos un producto en la orden', 'warning');
    }
}

// 27. Manejo de productos en orden - FUNCIÓN CALCULAR TOTALES CORREGIDA
function calcularTotalesOrden() {
    let subtotal = 0;
    
    document.querySelectorAll('.producto-item').forEach(item => {
        const cantidad = parseFloat(item.querySelector('.cantidad-input').value) || 0;
        const precio = parseFloat(item.querySelector('.precio-input').value) || 0;
        subtotal += cantidad * precio;
    });
    
    const impuestos = parseFloat(document.getElementById('orden-impuestos').value) || 0;
    const total = subtotal + impuestos;
    
    // Actualizar los campos de solo lectura
    const subtotalElement = document.getElementById('orden-subtotal');
    const totalElement = document.getElementById('orden-total');
    
    if (subtotalElement) {
        subtotalElement.value = `$${subtotal.toFixed(2)}`;
    }
    if (totalElement) {
        totalElement.value = `$${total.toFixed(2)}`;
    }
    
    console.log(`🧮 Cálculo: Subtotal: $${subtotal.toFixed(2)} + Impuestos: $${impuestos.toFixed(2)} = Total: $${total.toFixed(2)}`);
}

// 28. Registrar orden
async function registrarOrden() {
    try {
        console.log('🔄 Registrando orden...');
        
        const proveedorId = document.getElementById('orden-proveedor').value;
        const fechaEntrega = document.getElementById('orden-fecha-entrega').value;
        const observaciones = document.getElementById('orden-observaciones').value;
        const impuestos = parseFloat(document.getElementById('orden-impuestos').value) || 0;
        
        if (!proveedorId || !fechaEntrega) {
            showComprasNotification('Complete todos los campos requeridos', 'error');
            return;
        }
        
        // Recopilar productos
        const productos = [];
        let productosValidos = false;
        
        document.querySelectorAll('.producto-item').forEach(item => {
            const productoId = item.querySelector('.producto-select').value;
            const cantidad = parseFloat(item.querySelector('.cantidad-input').value);
            const precio = parseFloat(item.querySelector('.precio-input').value);
            
            if (productoId && cantidad && precio) {
                productos.push({
                    producto_id: parseInt(productoId),
                    cantidad: cantidad,
                    precio_unitario: precio
                });
                productosValidos = true;
            }
        });
        
        if (!productosValidos) {
            showComprasNotification('Agregue al menos un producto válido', 'error');
            return;
        }
        
        const ordenData = {
            proveedor_id: parseInt(proveedorId),
            fecha_entrega: fechaEntrega,
            observaciones: observaciones,
            impuestos: impuestos,
            productos: productos
        };
        
        console.log('📤 Registrando orden:', ordenData);
        
        const response = await fetch('/api/compras/ordenes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(ordenData)
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Error ${response.status}: ${errorText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showComprasNotification(`✅ Orden ${result.numero_orden} registrada exitosamente`, 'success');
            closeModal('orden');
            await loadOrdenesCompra();
            await loadComprasStats();
            
            // Cargar próximas entregas de forma segura
            try {
                await loadProximasEntregas();
            } catch (entregasError) {
                console.warn('⚠️ No se pudieron actualizar próximas entregas:', entregasError.message);
            }
        } else {
            throw new Error(result.message || result.error);
        }
        
    } catch (error) {
        console.error('Error registrando orden:', error);
        showComprasNotification('❌ Error registrando orden: ' + error.message, 'error');
    }
}

// 29. Registrar proveedor
async function registrarProveedor() {
    try {
        const proveedorData = {
            nombre: document.getElementById('proveedor-nombre').value,
            rif: document.getElementById('proveedor-rif').value,
            contacto: document.getElementById('proveedor-contacto').value,
            telefono: document.getElementById('proveedor-telefono').value,
            email: document.getElementById('proveedor-email').value,
            direccion: document.getElementById('proveedor-direccion').value,
            productos: document.getElementById('proveedor-productos').value,
            condiciones: document.getElementById('proveedor-condiciones').value
        };
        
        if (!proveedorData.nombre || !proveedorData.rif) {
            showComprasNotification('Complete los campos requeridos', 'error');
            return;
        }
        
        console.log('📤 Registrando proveedor:', proveedorData);
        
        const url = editingProveedorId ? 
            `/api/compras/proveedores/${editingProveedorId}` : 
            '/api/compras/proveedores';
            
        const method = editingProveedorId ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(proveedorData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            const message = editingProveedorId ? 
                'Proveedor actualizado exitosamente' : 
                'Proveedor registrado exitosamente';
                
            showComprasNotification(message, 'success');
            closeModal('proveedor');
            await loadProveedores();
            await loadComprasStats();
        } else {
            throw new Error(result.message);
        }
        
    } catch (error) {
        console.error('Error registrando proveedor:', error);
        showComprasNotification('Error registrando proveedor: ' + error.message, 'error');
    }
}

// 30. Registrar producto
async function registrarProducto() {
    try {
        const productoData = {
            codigo: document.getElementById('producto-codigo').value,
            nombre: document.getElementById('producto-nombre').value,
            categoria: document.getElementById('producto-categoria').value,
            proveedor_id: document.getElementById('producto-proveedor').value,
            precio: parseFloat(document.getElementById('producto-precio').value) || 0,
            unidad: document.getElementById('producto-unidad').value,
            descripcion: document.getElementById('producto-descripcion').value
        };
        
        if (!productoData.codigo || !productoData.nombre) {
            showComprasNotification('Complete los campos requeridos', 'error');
            return;
        }
        
        console.log('📤 Registrando producto:', productoData);
        
        // Buscar el nombre del proveedor para incluirlo en los datos
        const proveedor = currentProveedores.find(p => p.id == productoData.proveedor_id);
        const proveedorNombre = proveedor ? proveedor.nombre : 'N/A';
        
        // Preparar datos para la API
        const apiData = {
            name: productoData.nombre,
            sku: productoData.codigo,
            price: productoData.precio,
            category: productoData.categoria,
            description: productoData.descripcion,
            unit: productoData.unidad,
            proveedor: proveedorNombre,
            stock: 0,
            is_active: true
        };
        
        console.log('📤 Enviando a API:', apiData);
        
        const response = await fetch('/api/products', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(apiData)
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Error ${response.status}: ${errorText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            showComprasNotification('✅ Producto registrado exitosamente', 'success');
            closeModal('producto');
            
            // Actualizar listas en ambos módulos
            await loadProductosCompras();
            if (typeof loadProducts === 'function') {
                setTimeout(() => loadProducts(), 500);
            }
        } else {
            throw new Error(result.message || result.error || 'Error desconocido');
        }
        
    } catch (error) {
        console.error('Error registrando producto:', error);
        showComprasNotification('❌ Error registrando producto: ' + error.message, 'error');
    }
}

// 31. Funciones de edición
function editarProveedor(proveedorId) {
    const proveedor = currentProveedores.find(p => p.id == proveedorId);
    if (!proveedor) return;
    
    document.getElementById('proveedor-nombre').value = proveedor.nombre || '';
    document.getElementById('proveedor-rif').value = proveedor.rif || '';
    document.getElementById('proveedor-contacto').value = proveedor.contacto || '';
    document.getElementById('proveedor-telefono').value = proveedor.telefono || '';
    document.getElementById('proveedor-email').value = proveedor.email || '';
    document.getElementById('proveedor-direccion').value = proveedor.direccion || '';
    document.getElementById('proveedor-productos').value = proveedor.productos || '';
    document.getElementById('proveedor-condiciones').value = proveedor.condiciones || 'contado';
    
    editingProveedorId = proveedorId;
    openModal('proveedor');
}

// 32. Funciones de eliminación
async function eliminarProveedor(proveedorId) {
    if (!confirm('¿Está seguro de que desea eliminar este proveedor? Esta acción lo marcará como inactivo.')) {
        return;
    }
    
    try {
        console.log('🗑️ Marcando proveedor como inactivo ID:', proveedorId);
        
        const proveedor = currentProveedores.find(p => p.id == proveedorId);
        if (!proveedor) {
            showComprasNotification('Proveedor no encontrado', 'error');
            return;
        }
        
        console.log('📤 Enviando DELETE (marcar como inactivo) para:', proveedor.nombre);
        
        const response = await fetch(`/api/compras/proveedores/${proveedorId}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        console.log('📥 Respuesta recibida:', response.status);
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Error ${response.status}: ${errorText}`);
        }
        
        const result = await response.json();
        console.log('📊 Resultado:', result);
        
        if (result.success) {
            showComprasNotification('✅ Proveedor marcado como inactivo exitosamente', 'success');
            
            // ACTUALIZACIÓN INMEDIATA: Remover de la lista local
            currentProveedores = currentProveedores.filter(p => p.id != proveedorId);
            
            // Recargar datos
            await loadProveedores(); // Esto cargará solo los activos
            await loadComprasStats();
            
            console.log('🔄 Lista de proveedores actualizada. Proveedores activos:', currentProveedores.length);
            
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
        
    } catch (error) {
        console.error('❌ Error eliminando proveedor:', error);
        showComprasNotification('❌ Error eliminando proveedor: ' + error.message, 'error');
    }
}
async function cancelarOrden(ordenId) {
    if (!confirm('¿Está seguro de que desea cancelar esta orden? Esta acción no se puede deshacer.')) {
        return;
    }
    
    try {
        console.log('❌ Cancelando orden:', ordenId);
        
        const response = await fetch(`/api/compras/ordenes/${ordenId}/cancelar`, {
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
            showComprasNotification('Orden cancelada exitosamente', 'success');
            await loadOrdenesCompra();
            await loadComprasStats();
            
            // Cargar próximas entregas de forma segura
            try {
                await loadProximasEntregas();
            } catch (entregasError) {
                console.warn('⚠️ No se pudieron actualizar próximas entregas:', entregasError.message);
            }
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('Error cancelando orden:', error);
        showComprasNotification('Error cancelando orden: ' + error.message, 'error');
    }
}

// 33. Funciones de visualización
function verOrden(ordenId) {
    console.log('👀 Viendo orden:', ordenId);
    
    const orden = currentOrdenes.find(o => o.id === ordenId);
    if (orden) {
        showComprasNotification(`Visualizando orden ${orden.numero_orden}`, 'info');
        alert(`Detalles de Orden:\n\nID: ${orden.numero_orden}\nProveedor: ${orden.proveedor}\nTotal: $${orden.total}\nEstado: ${orden.estado}\nFecha Entrega: ${orden.fecha_entrega}`);
    } else {
        showComprasNotification(`Orden ${ordenId} no encontrada`, 'error');
    }
}

function verDetalleCompra(compraId) {
    console.log('🔍 Viendo detalle de compra:', compraId);
    
    const compra = currentHistorialCompras ? currentHistorialCompras.find(c => c.id == compraId) : null;
    if (compra) {
        const mensaje = `
Detalles de Compra:
        
ID: ${compra.id}
Fecha: ${compra.fecha}
Proveedor: ${compra.proveedor}
Orden: ${compra.orden_id}
Producto: ${compra.producto}
Cantidad: ${compra.cantidad}
Precio Unitario: $${compra.precio_unitario?.toFixed(2) || '0.00'}
Total: $${compra.total?.toFixed(2) || '0.00'}
Estado: ${compra.estado}
        `.trim();
        
        showComprasNotification(`Visualizando detalle de compra ${compraId}`, 'info');
        alert(mensaje);
    } else {
        showComprasNotification(`Compra ${compraId} no encontrada en el historial`, 'error');
    }
}

function seleccionarProducto(productoId) {
    console.log('🛒 Seleccionando producto para compra:', productoId);
    openModal('orden');
    
    // Buscar el producto y agregarlo automáticamente
    setTimeout(() => {
        const producto = currentProductosCompras.find(p => p.id == productoId);
        if (producto) {
            const primerSelect = document.querySelector('.producto-select');
            if (primerSelect) {
                primerSelect.value = productoId;
                const precioInput = primerSelect.closest('.producto-item').querySelector('.precio-input');
                if (precioInput) {
                    precioInput.value = producto.price || 0;
                }
                calcularTotalesOrden();
            }
        }
    }, 100);
}

// 34. Marcar como recibido con actualización de inventario - MEJORADA
// 34. Marcar como recibido con actualización de inventario - CORREGIDA
async function marcarComoRecibido(ordenId) {
    try {
        console.log('🔄 Marcando como recibido...');
        
        if (!confirm('¿Está seguro de que desea marcar esta orden como RECIBIDA?\n\n✅ Esta acción actualizará el inventario automáticamente.')) {
            return;
        }
        
        console.log('📦 Marcando orden como recibida:', ordenId);
        
        // Obtener client_id del contexto actual
        const clientId = window.currentClientId || 1;
        
        // Marcar la orden como recibida
        const response = await fetch(`/api/compras/ordenes/${ordenId}/recibido`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                client_id: clientId
            })
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Error en respuesta:', errorText);
            
            // Intentar parsear como JSON, si falla usar texto plano
            let errorMessage = 'Error desconocido';
            try {
                const errorResult = JSON.parse(errorText);
                errorMessage = errorResult.message || errorResult.error || errorText;
            } catch {
                errorMessage = errorText;
            }
            
            throw new Error(`Error ${response.status}: ${errorMessage}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            let mensaje = '✅ Orden marcada como RECIBIDA exitosamente.';
            if (result.productos_actualizados > 0) {
                mensaje += ` Inventario actualizado para ${result.productos_actualizados} producto(s).`;
            }
            
            showComprasNotification(mensaje, 'success');
            
            // Actualizar interfaces
            await loadOrdenesCompra();
            await loadComprasStats();
            
            // Cargar próximas entregas de forma segura
            try {
                await loadProximasEntregas();
            } catch (entregasError) {
                console.warn('⚠️ No se pudieron actualizar próximas entregas:', entregasError.message);
            }
            
            // Forzar actualización del módulo de productos
            if (typeof loadProducts === 'function') {
                setTimeout(() => {
                    loadProducts();
                    showComprasNotification('📦 Inventario actualizado en tiempo real', 'info');
                }, 1000);
            }
            
            // Actualizar también la tabla de productos en compras
            await loadProductosCompras();
            
        } else {
            throw new Error(result.message || 'Error desconocido al procesar la orden');
        }
        
    } catch (error) {
        console.error('❌ Error marcando como recibido:', error);
        
        // Mensaje más específico según el tipo de error
        let mensajeError = error.message;
        if (error.message.includes('transaction is aborted')) {
            mensajeError = 'Error de transacción en la base de datos. Por favor, contacte al administrador del sistema.';
        } else if (error.message.includes('500')) {
            mensajeError = 'Error interno del servidor. Por favor, intente nuevamente o contacte al soporte técnico.';
        }
        
        showComprasNotification('❌ ' + mensajeError, 'error');
    }
}

// Función para verificar si una orden puede ser marcada como recibida
async function verificarEstadoOrden(ordenId) {
    try {
        const response = await fetch(`/api/compras/ordenes/${ordenId}`);
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        if (result.success) {
            const orden = result.orden;
            const estadosPermitidos = ['pendiente', 'pagado', 'en-proceso'];
            
            if (!estadosPermitidos.includes(orden.estado)) {
                throw new Error(`La orden está en estado "${orden.estado}" y no puede ser marcada como recibida`);
            }
            
            return orden;
        } else {
            throw new Error(result.message || 'Error verificando orden');
        }
    } catch (error) {
        console.error('Error verificando estado de orden:', error);
        throw error;
    }
}

// Función para reparar transacciones bloqueadas
async function repararTransaccionesCompras() {
    try {
        console.log('🔧 Intentando reparar transacciones de compras...');
        
        const response = await fetch('/api/compras/reparar-transacciones', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                client_id: window.currentClientId || 1
            })
        });
        
        const result = await response.json();
        if (result.success) {
            console.log('✅ Transacciones reparadas');
            showComprasNotification('Sistema de compras reparado exitosamente', 'success');
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
        console.error('Error reparando transacciones:', error);
        showComprasNotification('Error en reparación: ' + error.message, 'warning');
    }
}

// Hacer disponible globalmente
window.repararTransaccionesCompras = repararTransaccionesCompras;

// 35. Marcar como pagado
async function marcarComoPagado(ordenId) {
    try {
        console.log('💰 Marcando como pagado:', ordenId);
        
        if (!confirm('¿Está seguro de que desea marcar esta orden como PAGADA?\n\n💰 Esta acción actualizará la contabilidad y eliminará la cuenta por pagar.')) {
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
            showComprasNotification('✅ Orden marcada como PAGADA. Contabilidad actualizada.', 'success');
            await loadOrdenesCompra();
            await loadComprasStats();
            
            // Actualizar contabilidad si el módulo está disponible
            if (typeof cargarBalanceGeneralReal === 'function') {
                setTimeout(() => {
                    cargarBalanceGeneralReal();
                    showComprasNotification('📊 Contabilidad actualizada en tiempo real', 'info');
                }, 1000);
            }
            
            // Cargar próximas entregas de forma segura
            try {
                await loadProximasEntregas();
            } catch (entregasError) {
                console.warn('⚠️ No se pudieron actualizar próximas entregas:', entregasError.message);
            }
        } else {
            throw new Error(result.message || 'Error desconocido');
        }
    } catch (error) {
        console.error('Error marcando como pagado:', error);
        showComprasNotification('❌ Error marcando como pagado: ' + error.message, 'error');
    }
}

// Función para cargar cuentas por pagar
async function cargarCuentasPorPagar() {
    try {
        console.log('📊 Cargando cuentas por pagar...');
        const response = await fetch('/api/contabilidad/cuentas-por-pagar');
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            return result.cuentas_por_pagar || [];
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
        console.error('Error cargando cuentas por pagar:', error);
        return [];
    }
}

// Función para mostrar resumen de cuentas por pagar en el dashboard
async function actualizarResumenCuentasPorPagar() {
    try {
        const cuentas = await cargarCuentasPorPagar();
        const cuentasPendientes = cuentas.filter(cuenta => cuenta.estado === 'pendiente');
        const totalPendiente = cuentasPendientes.reduce((sum, cuenta) => sum + cuenta.monto, 0);
        
        // Actualizar UI
        const elementoTotal = document.getElementById('total-cuentas-por-pagar');
        const elementoCantidad = document.getElementById('cantidad-cuentas-pendientes');
        
        if (elementoTotal) {
            elementoTotal.textContent = `$${totalPendiente.toFixed(2)}`;
        }
        if (elementoCantidad) {
            elementoCantidad.textContent = cuentasPendientes.length;
        }
        
        console.log(`💰 Cuentas por pagar: ${cuentasPendientes.length} órdenes, Total: $${totalPendiente.toFixed(2)}`);
        
    } catch (error) {
        console.error('Error actualizando resumen de cuentas por pagar:', error);
    }
}

// 36. Funciones de filtros
function clearAllFilters() {
    const filterFechaInicio = document.getElementById('filter-fecha-inicio');
    const filterFechaFin = document.getElementById('filter-fecha-fin');
    const filterProveedor = document.getElementById('filter-proveedor');
    const filterEstado = document.getElementById('filter-estado');
    
    if (filterFechaInicio) filterFechaInicio.value = '';
    if (filterFechaFin) filterFechaFin.value = '';
    if (filterProveedor) filterProveedor.value = '';
    if (filterEstado) filterEstado.value = '';
    
    const indicator = document.getElementById('filter-indicator');
    if (indicator) indicator.style.display = 'none';
    
    // Recargar datos sin filtros
    loadOrdenesCompra();
    showComprasNotification('Filtros limpiados', 'success');
}

// 37. Funciones de exportación
async function exportComprasReport() {
    try {
        console.log('📊 Generando reporte de compras...');
        showComprasNotification('Generando reporte de compras...', 'info');
        
        const fecha = new Date().toLocaleDateString('es-ES');
        const hora = new Date().toLocaleTimeString('es-ES');
        
        let csvContent = `"REPORTE DE COMPRAS - SISTEMACOM"\n`;
        csvContent += `"Fecha de generación: ${fecha} ${hora}"\n`;
        csvContent += `"Cliente: ${currentClient || 'Sistema Principal'}"\n`;
        csvContent += `"Usuario: ${currentUser || 'Administrador'}"\n`;
        csvContent += `"\n"`;
        
        // Resumen ejecutivo
        csvContent += `"RESUMEN EJECUTIVO DE COMPRAS"\n`;
        csvContent += `"Métrica","Valor","Detalle"\n`;
        csvContent += `"Total Compras","$${currentCompras.total_compras?.toFixed(2) || '0'}","valor total"\n`;
        csvContent += `"Órdenes Pendientes","${currentCompras.ordenes_pendientes || 0}","requieren atención"\n`;
        csvContent += `"Proveedores Activos","${currentProveedores.filter(p => p.estado === 'activo').length}","relaciones comerciales"\n`;
        csvContent += `"Entregas Pendientes","${currentCompras.entregas_pendientes || 0}","por recibir"\n`;
        csvContent += `"\n"`;
        
        // Órdenes de compra
        csvContent += `"ÓRDENES DE COMPRA"\n`;
        csvContent += `"N° Orden","Proveedor","Fecha","Total","Estado","Fecha Entrega"\n`;
        
        currentOrdenes.forEach(orden => {
            csvContent += `"${orden.numero_orden}","${orden.proveedor}","${orden.fecha}","${orden.total?.toFixed(2) || '0.00'}","${getOrdenEstadoText(orden.estado)}","${orden.fecha_entrega || 'N/A'}"\n`;
        });
        
        // Proveedores
        csvContent += `"\n"`;
        csvContent += `"PROVEEDORES"\n`;
        csvContent += `"ID","Nombre","Contacto","Teléfono","Email","Productos","Estado"\n`;
        
        currentProveedores.forEach(proveedor => {
            csvContent += `"${proveedor.id}","${proveedor.nombre}","${proveedor.contacto}","${proveedor.telefono}","${proveedor.email}","${proveedor.productos}","${proveedor.estado}"\n`;
        });
        
        downloadCSV(csvContent, `reporte_compras_${fecha.replace(/\//g, '-')}.csv`);
        
        showComprasNotification('Reporte de compras generado exitosamente', 'success');
    } catch (error) {
        console.error('Error exportando reporte de compras:', error);
        showComprasNotification('Error generando reporte: ' + error.message, 'error');
    }
}

function generarReporteCompras() {
    console.log('📈 Generando reporte avanzado de compras...');
    exportComprasReport();
}

// 38. Función de descarga CSV
function downloadCSV(csvContent, filename) {
    const blob = new Blob(['\uFEFF' + csvContent], { 
        type: 'text/csv;charset=utf-8;' 
    });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// 39. Sistema de notificaciones
function showComprasNotification(message, type) {
    // Usar la función de notificación del módulo de productos si está disponible
    if (typeof showNotification === 'function') {
        showNotification(message, type);
    } else {
        // Implementación alternativa básica
        console.log(`📢 [${type.toUpperCase()}] ${message}`);
        
        // Crear notificación visual básica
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
}

// 40. Actualización de estadísticas
function updateComprasStats() {
    loadComprasStats();
}

// 41. Inicialización cuando el DOM está listo
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 DOM cargado, inicializando módulo de compras...');
    
    setTimeout(() => {
        // Primero corregir eventos onclick incorrectos
        fixIncorrectOnClickEvents();
        
        // Luego inicializar el módulo
        initializeComprasModule();
        
        // Verificar que se inicializó correctamente
        setTimeout(() => {
            console.log('✅ Módulo de compras inicializado completamente');
            console.log('🏢 Proveedores cargados:', currentProveedores.length);
            console.log('📋 Órdenes cargadas:', currentOrdenes.length);
            console.log('📦 Productos para compras:', currentProductosCompras.length);
        }, 1000);
    }, 100);
});

// 42. Manejo de errores global
window.addEventListener('error', function(e) {
    console.error('❌ Error no capturado en módulo compras:', e.error);
});

// 43. Hacer funciones disponibles globalmente
window.initializeComprasModule = initializeComprasModule;
window.openModal = openModal;
window.closeModal = closeModal;
window.agregarProducto = agregarProducto;
window.eliminarProducto = eliminarProducto;
window.registrarOrden = registrarOrden;
window.registrarProveedor = registrarProveedor;
window.registrarProducto = registrarProducto;
window.editarProveedor = editarProveedor;
window.eliminarProveedor = eliminarProveedor;
window.cancelarOrden = cancelarOrden;
window.verOrden = verOrden;
window.seleccionarProducto = seleccionarProducto;
window.verDetalleCompra = verDetalleCompra;
window.clearAllFilters = clearAllFilters;
window.generarReporteCompras = generarReporteCompras;
window.exportComprasReport = exportComprasReport;
window.marcarComoPagado = marcarComoPagado;
window.marcarComoRecibido = marcarComoRecibido;
window.verificarTablasCompras = verificarTablasCompras;
window.verificarEstructuraTabla = verificarEstructuraCompleta;
window.verificarEstructuraCompleta = verificarEstructuraCompleta;
window.verificarEndpointsCompras = verificarEndpointsCompras;


console.log('✅ Módulo de compras cargado completamente');


