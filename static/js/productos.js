// static/js/productos.js - VERSIÓN COMPLETA Y COMBINADA (FINALMENTE CORREGIDA)

// ===========================================
// I. VARIABLES GLOBALES
// ===========================================
let currentProducts = [];
let currentCategories = [];
let currentUser = 'Administrador'; // Ejemplo, debe cargarse de la sesión
let currentClient = 'Sistema Principal'; // Ejemplo, debe cargarse de la sesión
let cachedInventoryHistory = null;
let currentTab = 'productos';
let editingProductId = null;
let editingCategoryId = null;

// ===========================================
// II. FUNCIONES AUXILIARES GENERALES
// ===========================================

/**
 * Muestra una notificación temporal.
 */
function showNotification(message, type) {
    console.log(`[Notificación ${type.toUpperCase()}]: ${message}`);
    // Implementación real de notificación
    const container = document.getElementById('notification-container') || document.body;
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    container.appendChild(notification);
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

/**
 * Clase CSS según stock.
 */
function getStockClass(stock, minStock = 0) {
    stock = stock || 0;
    minStock = minStock || 0;
    if (stock === 0) return 'out-of-stock';
    if (stock <= minStock) return 'low-stock';
    return 'normal-stock';
}

/**
 * Texto de estado de stock.
 */
function getStockStatus(stock, minStock = 0) {
    stock = stock || 0;
    minStock = minStock || 0;
    if (stock === 0) return 'Sin Stock';
    if (stock <= minStock) return 'Stock Bajo';
    return 'En Stock';
}

/**
 * Clase para tipo de ajuste de inventario.
 */
function getAdjustTypeClass(type) {
    const classes = {
        'add': 'badge-success',
        'remove': 'badge-danger',
        'set': 'badge-warning',
        'entrada': 'badge-success',
        'salida': 'badge-danger',
        'ajuste': 'badge-warning'
    };
    return classes[type] || 'badge-secondary';
}

/**
 * Texto para tipo de ajuste de inventario.
 */
function getAdjustTypeText(type) {
    const texts = {
        'add': 'Entrada (Add)',
        'remove': 'Salida (Remove)', 
        'set': 'Ajuste (Set)',
        'entrada': 'Entrada',
        'salida': 'Salida',
        'ajuste': 'Ajuste'
    };
    return texts[type] || type;
}

/**
 * Calcula el valor total de un producto en el formulario (Placeholder).
 */
function calculateTotalValue() {
    console.log('Calculando valor total (Placeholder)...');
}

/**
 * Lógica para la subida de imágenes (Placeholder).
 */
function setupImageUpload() {
    console.log('Configurando subida de imágenes (Placeholder)...');
}

/**
 * Inicialización de la barra lateral móvil (Placeholder).
 */
function initializeMobileSidebar() {
    console.log('Inicializando barra lateral móvil (Placeholder)...');
}

/**
 * Función de utilidad para editar producto (Placeholder).
 */
function editProduct(id) {
    console.log('Editando producto (Placeholder):', id);
}

/**
 * Función de utilidad para eliminar producto (Placeholder).
 */
function deleteProduct(id) {
    console.log('Eliminando producto (Placeholder):', id);
}

/**
 * Función de utilidad para editar categoría (Placeholder).
 */
function editCategory(id) {
    console.log('Editando categoría (Placeholder):', id);
}

/**
 * Función de utilidad para eliminar categoría (Placeholder).
 */
function deleteCategory(id) {
    console.log('Eliminando categoría (Placeholder):', id);
}

/**
 * Función de utilidad para corregir estilos (Placeholder).
 */
function fixInventoryTableStyles() {
    console.log('Ajustando estilos de tabla de inventario (Placeholder)...');
}

// ===========================================
// III. LÓGICA DE ESTADÍSTICAS (CORREGIDA)
// ===========================================

/**
 * Función que genera el conteo de alertas de stock.
 * ✅ CORREGIDO: Ahora usa currentProducts en lugar de la variable 'products' no definida.
 */
function updateStockAlerts() {
    console.log('🔔 Calculando alertas de stock...');
    
    // USAR LA VARIABLE GLOBAL CORRECTA: currentProducts
    if (!currentProducts || currentProducts.length === 0) {
        console.log(`📈 Estadísticas calculadas: 0 productos, 0 stock bajo, 0 sin stock`);
        return { lowStockCount: 0, outOfStockCount: 0, totalProducts: 0 };
    }

    const totalProducts = currentProducts.length;

    // Filtrar sobre currentProducts
    const lowStockCount = currentProducts.filter(p => {
        const stock = p.stock || 0;
        const minStock = p.min_stock || 0;
        return stock > 0 && stock <= minStock;
    }).length;

    // Filtrar sobre currentProducts
    const outOfStockCount = currentProducts.filter(p => (p.stock || 0) === 0).length;
    
    console.log(`📈 Estadísticas calculadas: ${totalProducts} productos, ${lowStockCount} stock bajo, ${outOfStockCount} sin stock`);

    return { lowStockCount, outOfStockCount, totalProducts };
}

/**
 * Función para actualizar las estadísticas en el sidebar o dashboard.
 */
function updateSidebarStats() {
    console.log('📊 Actualizando estadísticas del sidebar...');
    
    try {
        const stats = updateStockAlerts();
        
        const totalProductsElement = document.getElementById('sidebar-total-products');
        const lowStockElement = document.getElementById('sidebar-low-stock');
        const outOfStockElement = document.getElementById('sidebar-out-of-stock');
        
        if (totalProductsElement) {
            totalProductsElement.textContent = stats.totalProducts;
        }
        if (lowStockElement) {
            lowStockElement.textContent = stats.lowStockCount;
            if (stats.lowStockCount > 0) {
                lowStockElement.classList.add('alert-active');
            } else {
                lowStockElement.classList.remove('alert-active');
            }
        }
        if (outOfStockElement) {
            outOfStockElement.textContent = stats.outOfStockCount;
        }

        console.log('✅ Estadísticas del sidebar actualizadas');
    } catch (error) {
        // Al haber corregido updateStockAlerts, este bloque ya no debería ejecutarse.
        console.error('❌ Error al actualizar estadísticas del sidebar:', error);
    }
}

// ===========================================
// IV. LÓGICA DE EXPORTACIÓN
// ===========================================

// --- Funciones Auxiliares para Reporte ---

/**
 * Calcula el valor total del inventario.
 */
function calculateTotalInventoryValue() {
    return currentProducts.reduce((sum, product) => {
        const price = parseFloat(product.price) || 0;
        const stock = parseInt(product.stock) || 0;
        return sum + (price * stock);
    }, 0);
}

/**
 * Obtiene el conteo de productos con stock bajo.
 */
function getLowStockCount() {
    return currentProducts.filter(p => {
        const stock = parseInt(p.stock) || 0;
        const minStock = parseInt(p.min_stock) || 0;
        return stock > 0 && stock <= minStock;
    }).length;
}

/**
 * Obtiene el conteo de productos sin stock.
 */
function getOutOfStockCount() {
    return currentProducts.filter(p => (parseInt(p.stock) || 0) === 0).length;
}

/**
 * Realiza análisis por categoría (cantidad, valor total, porcentaje).
 */
function analyzeByCategory() {
    const totalValue = calculateTotalInventoryValue();
    const categoryMap = new Map();

    currentProducts.forEach(product => {
        const categoryName = product.category_name || product.category || 'General';
        const value = (parseFloat(product.price) || 0) * (parseInt(product.stock) || 0);

        if (!categoryMap.has(categoryName)) {
            categoryMap.set(categoryName, { count: 0, totalValue: 0 });
        }

        const cat = categoryMap.get(categoryName);
        cat.count += 1;
        cat.totalValue += value;
    });

    const analysis = Array.from(categoryMap).map(([category, data]) => ({
        category,
        count: data.count,
        totalValue: data.totalValue,
        percentage: totalValue > 0 ? (data.totalValue / totalValue) * 100 : 0
    }));

    return analysis.sort((a, b) => b.totalValue - a.totalValue);
}

/**
 * Genera la lista de alertas de stock.
 */
function getStockAlerts() {
    const alerts = [];
    const lowStockProducts = [];
    const outOfStockProducts = [];
    
    currentProducts.forEach(p => {
        const stock = parseInt(p.stock) || 0;
        const minStock = parseInt(p.min_stock) || 0;
        const productName = p.name;

        if (stock === 0) {
            outOfStockProducts.push(productName);
        } else if (stock <= minStock) {
            lowStockProducts.push(productName);
        }
    });

    if (lowStockProducts.length > 0) {
        alerts.push({
            type: 'Stock Bajo',
            count: lowStockProducts.length,
            products: lowStockProducts.slice(0, 5).join(', ') + (lowStockProducts.length > 5 ? ' y más...' : '')
        });
    }

    if (outOfStockProducts.length > 0) {
        alerts.push({
            type: 'Sin Stock (Agotado)',
            count: outOfStockProducts.length,
            products: outOfStockProducts.slice(0, 5).join(', ') + (outOfStockProducts.length > 5 ? ' y más...' : '')
        });
    }

    const excessStockProducts = currentProducts.filter(p => p.stock > (p.min_stock || 0) * 5);
    if (excessStockProducts.length > 0) {
         alerts.push({
            type: 'Exceso de Stock',
            count: excessStockProducts.length,
            products: excessStockProducts.map(p => p.name).slice(0, 5).join(', ') + (excessStockProducts.length > 5 ? ' y más...' : '')
        });
    }

    return alerts;
}

// --- Funciones para manejo de Archivos ---

/**
 * Escapa comillas dobles y saltos de línea para formato CSV.
 */
function escapeCSV(value) {
    if (value === null || typeof value === 'undefined') return '';
    let str = value.toString();
    str = str.replace(/"/g, '""'); 
    return `"${str}"`; 
}

/**
 * Descarga un archivo CSV.
 */
function downloadCSV(content, filename) {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) { 
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

/**
 * Verifica si SheetJS está disponible.
 */
function checkSheetJSAvailability() {
    if (typeof XLSX === 'undefined') {
        return false;
    }
    return true;
}

/**
 * Carga SheetJS dinámicamente.
 */
function loadSheetJSLibrary() {
    return new Promise((resolve, reject) => {
        if (typeof XLSX !== 'undefined') {
            resolve();
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; 
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}


/**
 * Función principal para exportar productos en formato XLSX
 */
async function exportProducts() {
    if (typeof XLSX === 'undefined') {
        showNotification('Error: La librería de Excel no está disponible.', 'error');
        return;
    }
    
    try {
        console.log('📊 Generando reporte administrativo de productos en XLSX...');
        showNotification('Generando reporte de productos...', 'info');

        await loadProducts();
        
        const fecha = new Date().toLocaleDateString('es-ES').replace(/\//g, '-');
        const hora = new Date().toLocaleTimeString('es-ES');
        const totalValue = calculateTotalInventoryValue();
        const analysisByCategory = analyzeByCategory();
        const stockAlerts = getStockAlerts();

        const wb = XLSX.utils.book_new();
        
        // --- HOJA 1: REPORTE PRINCIPAL ---
        const ws_data = [];
        ws_data.push(['REPORTE DE PRODUCTOS - SISTEMACOM']);
        ws_data.push(['Fecha de generación:', `${fecha} ${hora}`]);
        ws_data.push(['Cliente:', currentClient || 'Sistema Principal']);
        ws_data.push(['Usuario:', currentUser || 'Administrador']);
        ws_data.push([]);
        ws_data.push(['RESUMEN EJECUTIVO']);
        ws_data.push(['Total de Productos:', currentProducts.length]);
        ws_data.push(['Valor Total del Inventario:', totalValue]);
        ws_data.push(['Productos Activos:', currentProducts.filter(p => p.is_active).length]);
        ws_data.push(['Productos Inactivos:', currentProducts.filter(p => !p.is_active).length]);
        ws_data.push([]);
        ws_data.push(['DETALLE DE PRODUCTOS']);
        ws_data.push([
            'ID', 'Nombre', 'Descripción', 'Categoría', 'Precio', 'Stock', 'Stock Mínimo', 'Valor Total', 'Estado', 'Fecha Creación',
            'Conteo Físico', 'Fecha de conteo', 'Responsable'
        ]);

        currentProducts.forEach(product => {
            const price = parseFloat(product.price) || 0;
            const stock = parseInt(product.stock) || 0;
            const valorTotal = price * stock;
            const estado = product.is_active ? 'ACTIVO' : 'INACTIVO';
            const fechaCreacion = product.created_at ? new Date(product.created_at).toLocaleDateString('es-ES') : 'N/A';

            ws_data.push([
                product.id, product.name, product.description || '',
                product.category_name || product.category || 'General',
                price, stock, product.min_stock || 0,
                valorTotal, estado, fechaCreacion,
                '', '', ''
            ]);
        });

        ws_data.push([]);
        ws_data.push(['ANÁLISIS POR CATEGORÍA']);
        ws_data.push(['Categoría', 'Cantidad Productos', 'Valor Total', '% del Total']);

        analysisByCategory.forEach(cat => {
            ws_data.push([
                cat.category, cat.count, cat.totalValue, cat.percentage / 100
            ]);
        });

        ws_data.push([]);
        ws_data.push(['ALERTAS DE STOCK']);
        ws_data.push(['Tipo Alerta', 'Cantidad', 'Productos Afectados']);

        stockAlerts.forEach(alert => {
            ws_data.push([alert.type, alert.count, alert.products]);
        });

        const ws = XLSX.utils.aoa_to_sheet(ws_data);

        // Aplicar formatos (Ej: moneda/porcentaje)
        ws['C7'].z = '$#,##0.00';
        for (let R = 14; R < 14 + currentProducts.length; ++R) {
             const cellE = ws[XLSX.utils.encode_cell({ r: R, c: 4 })];
             const cellH = ws[XLSX.utils.encode_cell({ r: R, c: 7 })];
             if(cellE) cellE.z = '$#,##0.00';
             if(cellH) cellH.z = '$#,##0.00';
        }
        let R_Analysis = ws_data.length - stockAlerts.length - 2 - analysisByCategory.length;
        analysisByCategory.forEach(() => {
            const cellC = ws[XLSX.utils.encode_cell({ r: R_Analysis, c: 2 })];
            const cellD = ws[XLSX.utils.encode_cell({ r: R_Analysis, c: 3 })];
            if(cellC) cellC.z = '$#,##0.00';
            if(cellD) cellD.z = '0.0%';
            R_Analysis++;
        });

        ws['!cols'] = [{ wch: 8 }, { wch: 20 }, { wch: 30 }, { wch: 15 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 }];
        XLSX.utils.book_append_sheet(wb, ws, 'Reporte de Productos');

        // --- HOJA 2: PLANTILLA DE CONTROL FÍSICO ---
        const template_data = [
            ['PLANTILLA PARA CONTROL FÍSICO DE INVENTARIO'],
            ['Fecha de control:', ''], ['Responsable del conteo:', ''], ['Área/Ubicación:', ''], [],
            ['INSTRUCCIONES:'], ['1. Complete la fecha y responsable del conteo'], ['2. Realice el conteo físico de cada producto'],
            ['3. Registre la cantidad real en la columna "Conteo Físico" (E)'],
            ['4. La diferencia se calculará automáticamente (Diferencia = E - D)'],
            ['5. Guarde este archivo como evidencia del conteo'], [],
            ['CONTROL FÍSICO DETALLADO'],
            ['ID', 'Producto', 'Categoría', 'Stock Sistema', 'Conteo Físico', 'Diferencia', 'Observaciones']
        ];

        currentProducts.forEach(product => {
            template_data.push([
                product.id, product.name, product.category_name || product.category || 'General',
                product.stock || 0, null, 
                `=E${template_data.length + 1}-D${template_data.length + 1}`, ''
            ]);
        });

        const ws_template = XLSX.utils.aoa_to_sheet(template_data);
        ws_template['!cols'] = [{ wch: 8 }, { wch: 25 }, { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 25 }];
        
        // Aplicar fórmulas en columna F
        for (let R = 14; R < 14 + currentProducts.length; ++R) {
            const cellF = ws_template[XLSX.utils.encode_cell({ r: R, c: 5 })];
            if (cellF && cellF.v && cellF.v.startsWith('=')) {
                cellF.f = cellF.v.substring(1); // Mover fórmula a propiedad 'f'
                delete cellF.v;
            }
        }
        
        XLSX.utils.book_append_sheet(wb, ws_template, 'Control Físico');

        // --- HOJA 3: RESUMEN EJECUTIVO ---
        const lowStockCount = getLowStockCount();
        const outOfStockCount = getOutOfStockCount();
        const excessStockCount = currentProducts.filter(p => p.stock > (p.min_stock || 0) * 3).length;

        const summary_data = [
            ['RESUMEN EJECUTIVO - INVENTARIO'],
            ['Fecha:', fecha], ['Hora:', hora], [],
            ['ESTADÍSTICAS GENERALES'],
            ['Total de Productos', currentProducts.length],
            ['Valor Total del Inventario', totalValue],
            ['Productos Activos', currentProducts.filter(p => p.is_active).length],
            ['Productos Inactivos', currentProducts.filter(p => !p.is_active).length],
            ['Valor Promedio por Producto', totalValue / currentProducts.length],
            [],
            ['ALERTAS Y ESTADO'],
            ['Productos con Stock Bajo', lowStockCount],
            ['Productos Sin Stock', outOfStockCount],
            ['Productos con Exceso de Stock', excessStockCount],
            [],
            ['DISTRIBUCIÓN POR CATEGORÍA'],
            ['Categoría', 'Cantidad', 'Valor Total', '%']
        ];

        analysisByCategory.forEach(cat => {
            summary_data.push([
                cat.category, cat.count, cat.totalValue, cat.percentage / 100
            ]);
        });

        const ws_summary = XLSX.utils.aoa_to_sheet(summary_data);
        ws_summary['!cols'] = [{ wch: 25 }, { wch: 15 }, { wch: 15 }, { wch: 10 }];
        
        // Aplicar formatos
        ws_summary['B7'].z = '$#,##0.00';
        ws_summary['B10'].z = '$#,##0.00';
        R_Analysis = summary_data.length - analysisByCategory.length;
        analysisByCategory.forEach(() => {
            const cellC = ws_summary[XLSX.utils.encode_cell({ r: R_Analysis, c: 2 })];
            const cellD = ws_summary[XLSX.utils.encode_cell({ r: R_Analysis, c: 3 })];
            if(cellC) cellC.z = '$#,##0.00';
            if(cellD) cellD.z = '0.0%';
            R_Analysis++;
        });

        XLSX.utils.book_append_sheet(wb, ws_summary, 'Resumen');

        XLSX.writeFile(wb, `reporte_productos_${fecha}.xlsx`);
        showNotification('Reporte de productos generado exitosamente en formato Excel', 'success');
    } catch (error) {
        console.error('❌ Error exportando productos:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

/**
 * Función auxiliar para exportar productos (Intenta XLSX, cae a CSV si SheetJS falla).
 */
async function exportProductsWithFallback() {
    try {
        if (!checkSheetJSAvailability()) {
            await loadSheetJSLibrary();
            await new Promise(resolve => setTimeout(resolve, 500)); 
        }

        if (typeof XLSX !== 'undefined') {
            await exportProducts();
        } else {
            throw new Error('La librería SheetJS no se pudo cargar a tiempo.');
        }
    } catch (error) {
        console.warn('⚠️ No se pudo generar XLSX, usando CSV como fallback:', error);
        await exportProductsCSV();
    }
}

/**
 * Función de fallback: exporta el reporte en formato CSV.
 */
async function exportProductsCSV() {
    try {
        console.log('📊 Generando reporte administrativo de productos (CSV)...');
        showNotification('Generando reporte de productos...', 'info');

        await loadProducts();
        
        const fecha = new Date().toLocaleDateString('es-ES').replace(/\//g, '-');
        const hora = new Date().toLocaleTimeString('es-ES');
        
        let csvContent = `"REPORTE DE PRODUCTOS - SISTEMACOM"\n`;
        csvContent += `"Fecha de generación: ${fecha} ${hora}"\n`;
        csvContent += `"Cliente: ${currentClient || 'Sistema Principal'}"\n`;
        csvContent += `"Usuario: ${currentUser || 'Administrador'}"\n`;
        csvContent += `"\n"`;
        csvContent += `"RESUMEN EJECUTIVO"\n`;
        csvContent += `"Total de Productos: ${currentProducts.length}"\n`;
        csvContent += `"Valor Total del Inventario: $${calculateTotalInventoryValue().toFixed(2)}"\n`;
        csvContent += `"Productos Activos: ${currentProducts.filter(p => p.is_active).length}"\n`;
        csvContent += `"Productos Inactivos: ${currentProducts.filter(p => !p.is_active).length}"\n`;
        csvContent += `"\n"`;
        
        // Detalle de productos
        csvContent += `"DETALLE DE PRODUCTOS"\n`;
        csvContent += `"ID","Nombre","Descripción","Categoría","Precio","Stock","Stock Mínimo","Valor Total","Estado","Fecha Creación","Conteo Fisico","Fecha de conteo","Responsable"\n`;
        
        currentProducts.forEach(product => {
            const price = parseFloat(product.price) || 0;
            const stock = parseInt(product.stock) || 0;
            const valorTotal = price * stock;
            const estado = product.is_active ? 'ACTIVO' : 'INACTIVO';
            const fechaCreacion = product.created_at ? new Date(product.created_at).toLocaleDateString('es-ES') : 'N/A';
            
            // Usar coma (,) como separador para CSV
            csvContent += `${escapeCSV(product.id)},${escapeCSV(product.name)},${escapeCSV(product.description || '')},${escapeCSV(product.category_name || product.category || 'General')},${escapeCSV(price)},${escapeCSV(stock)},${escapeCSV(product.min_stock || 0)},${escapeCSV(valorTotal.toFixed(2))},${escapeCSV(estado)},${escapeCSV(fechaCreacion)},${escapeCSV('')},${escapeCSV('')},${escapeCSV('')}\n`;
        });
        
        // Análisis por categoría
        csvContent += `"\n"`;
        csvContent += `"ANÁLISIS POR CATEGORÍA"\n`;
        csvContent += `"Categoría","Cantidad Productos","Valor Total","% del Total"\n`;
        
        const analysisByCategory = analyzeByCategory();
        analysisByCategory.forEach(cat => {
            csvContent += `${escapeCSV(cat.category)},${escapeCSV(cat.count)},${escapeCSV(cat.totalValue.toFixed(2))},${escapeCSV(cat.percentage.toFixed(1) + '%')}\n`;
        });
        
        // Alertas de stock
        csvContent += `"\n"`;
        csvContent += `"ALERTAS DE STOCK"\n`;
        csvContent += `"Tipo Alerta","Cantidad","Productos Afectados"\n`;
        
        const alerts = getStockAlerts();
        alerts.forEach(alert => {
            csvContent += `${escapeCSV(alert.type)},${escapeCSV(alert.count)},${escapeCSV(alert.products)}\n`;
        });
        
        downloadCSV(csvContent, `reporte_productos_${fecha}.csv`);
        showNotification('Reporte de productos generado exitosamente en formato CSV', 'success');
    } catch (error) {
        console.error('❌ Error exportando productos:', error);
        showNotification('Error al generar reporte CSV: ' + error.message, 'error');
    }
}

// ===========================================
// V. MÓDULO PRINCIPAL DE PRODUCTOS
// ===========================================

/**
 * Cargar datos del usuario (Placeholder).
 */
function loadUserData() {
    console.log('Cargando datos de usuario (Placeholder)...');
}

/**
 * Manejar el envío del formulario de producto (Placeholder).
 */
function handleProductSubmit(e) { 
    e.preventDefault(); 
    console.log('Manejando envío de formulario (Placeholder)...'); 
}

/**
 * Cargar productos desde la API (Placeholder - SIMULACIÓN).
 */
async function loadProducts() {
    console.log('🔄 Cargando productos desde API (Placeholder - SIMULACIÓN)...');
    try {
        // Simulación de carga (reemplaza con tu fetch real)
        const mockProducts = [
            { id: 1, name: 'Laptop Pro', description: 'Alta gama', category: 'Electrónica', category_name: 'Electrónica', price: 1200.50, stock: 15, min_stock: 5, is_active: true, created_at: '2025-01-01' },
            { id: 2, name: 'Monitor LED 27"', description: 'Gaming', category: 'Electrónica', category_name: 'Electrónica', price: 350.00, stock: 3, min_stock: 5, is_active: true, created_at: '2025-01-05' },
            { id: 3, name: 'Mouse Inalámbrico', description: 'Ergonómico', category: 'Accesorios', category_name: 'Accesorios', price: 25.00, stock: 0, min_stock: 2, is_active: true, created_at: '2025-02-10' },
            { id: 4, name: 'Teclado Mecánico', description: 'RGB', category: 'Accesorios', category_name: 'Accesorios', price: 75.00, stock: 20, min_stock: 10, is_active: true, created_at: '2025-03-15' },
        ];
        currentProducts = mockProducts; 
        
        renderProductsTable(currentProducts);
        updateInventoryStats();
        updateSidebarStats(); // CORREGIDO: Usando la función que llama a la versión corregida
        loadAdjustmentProducts();
        
        console.log('✅ Productos cargados (Simulación)');
    } catch (error) {
        console.error('Error cargando productos (Placeholder):', error);
        currentProducts = [];
        updateSidebarStats();
    }
}

/**
 * Renderizar tabla de productos.
 */
function renderProductsTable(products) {
    const tbody = document.getElementById('products-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (products.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 20px;">No hay productos registrados</td></tr>`;
        return;
    }
    
    products.forEach(product => {
        const row = createProductRow(product);
        tbody.appendChild(row);
    });
}

/**
 * Crear fila de producto.
 */
function createProductRow(product) {
    const row = document.createElement('tr');
    // Falbacks de imagen simplificados
    const fallbackImage = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cGF0aCBkPSJNMjEgMTFWMjFINjIuNDZNMjQgMjEuODhINjAuODVNMTMuMTEyIDIxLjg2MUgxMC43NTQ2IiBzdHJva2U9IiM1NTUiIHN0cm9va2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjwvc3ZnPg=='; 

    row.innerHTML = `
        <td>
            <div class="product-image">
                <img src="${product.image_url || fallbackImage}" 
                     alt="${product.name}" 
                     class="product-img"
                     onerror="this.src='${fallbackImage}'">
            </div>
        </td>
        <td>
            <span class="product-name">${product.name}</span>
            ${product.description ? `<small class="product-description">${product.description}</small>` : ''}
            ${product.sku ? `<br><small class="text-muted">SKU: ${product.sku}</small>` : ''}
        </td>
        <td>
            <span class="product-price">$${product.price ? parseFloat(product.price).toFixed(2) : '0.00'}</span>
        </td>
        <td>
            <span class="product-stock">${product.stock || 0}</span>
        </td>
        <td>
            <span class="product-min-stock">${product.min_stock || 0}</span>
        </td>
        <td>
            <span class="product-category">${product.category_name || product.category || 'Sin categoría'}</span>
        </td>
        <td>
            <span class="${getStockClass(product.stock, product.min_stock)}">${getStockStatus(product.stock, product.min_stock)}</span>
        </td>
        <td>
            <button class="action-btn primary" onclick="editProduct(${product.id})"><i class="fas fa-edit"></i> Editar</button>
            <button class="action-btn danger" onclick="deleteProduct(${product.id})"><i class="fas fa-trash"></i> Eliminar</button>
        </td>
    `;
    return row;
}

/**
 * Cargar categorías desde la API (Placeholder - SIMULACIÓN).
 */
async function loadCategories() {
    console.log('🔄 Cargando categorías desde API (Placeholder - SIMULACIÓN)...');
    try {
        const mockCategories = [
            { id: 1, name: 'Electrónica', description: 'Gadgets y equipos digitales' },
            { id: 2, name: 'Accesorios', description: 'Periféricos y complementos' },
            { id: 3, name: 'Software', description: 'Licencias y programas' }
        ];
        currentCategories = mockCategories;
        
        updateCategorySelect();
        if (currentTab === 'categorias') {
            renderCategoriesTable(currentCategories);
        }
        
        console.log('✅ Categorías cargadas (Simulación)');
    } catch (error) {
        console.error('Error cargando categorías (Placeholder):', error);
    }
}

/**
 * Actualizar select de categorías en el formulario.
 */
function updateCategorySelect() {
    const select = document.getElementById('product-category');
    if (!select) return;
    
    select.innerHTML = '<option value="">Seleccionar categoría</option>';
    
    if (currentCategories && currentCategories.length > 0) {
        currentCategories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        });
    }
}

/**
 * Renderizar tabla de categorías.
 */
function renderCategoriesTable(categories) {
    const tbody = document.getElementById('categories-body');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (!categories || categories.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 20px;">No hay categorías registradas</td></tr>`;
        return;
    }
    
    const categoriesWithCount = categories.map(category => {
        const productCount = currentProducts.filter(product => 
            product.category_id == category.id || 
            product.category === category.name ||
            product.category_name === category.name
        ).length;
        
        return { ...category, product_count: productCount };
    });
    
    categoriesWithCount.forEach((category) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${category.name || 'Sin nombre'}</strong></td>
            <td class="hidden-mobile">${category.description || 'Sin descripción'}</td>
            <td class="hidden-mobile">${category.product_count || 0} productos</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" onclick="editCategory(${category.id})"><i class="fas fa-edit"></i> <span class="btn-text">Editar</span></button>
                    <button class="action-btn danger" onclick="deleteCategory(${category.id})"><i class="fas fa-trash"></i> <span class="btn-text">Eliminar</span></button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });
}

/**
 * Agregar categoría (Placeholder).
 */
async function addCategory() {
    console.log('Agregando categoría (Placeholder)...');
    showNotification('Categoría agregada exitosamente (Simulación)', 'success');
    await loadCategories(); 
}

/**
 * Cargar datos de inventario (Placeholder).
 */
function loadInventoryData() {
    console.log('📊 Iniciando carga completa de datos de inventario (Placeholder)...');
    updateInventoryStats();
    loadInventoryHistory();
}

/**
 * Actualizar estadísticas de inventario.
 */
function updateInventoryStats() {
    console.log('📈 Actualizando estadísticas de inventario...');
    
    try {
        const totalValue = calculateTotalInventoryValue();
        const lowStockCount = getLowStockCount();
        const outOfStockCount = getOutOfStockCount();
        
        const totalValueElement = document.getElementById('total-inventory-value');
        const lowStockElement = document.getElementById('low-stock-count');
        const outOfStockElement = document.getElementById('out-of-stock-count');
        
        if (totalValueElement) totalValueElement.textContent = `$${totalValue.toFixed(2)}`;
        if (lowStockElement) lowStockElement.textContent = lowStockCount;
        if (outOfStockElement) outOfStockElement.textContent = outOfStockCount;
        
    } catch (error) {
        console.error('❌ Error actualizando estadísticas de inventario:', error);
    }
}

/**
 * Cargar productos para ajustes de inventario.
 */
function loadAdjustmentProducts() {
    const select = document.getElementById('adjust-product');
    if (!select) return;
    
    select.innerHTML = '<option value="">Seleccionar producto</option>';
    
    if (currentProducts && currentProducts.length > 0) {
        currentProducts.forEach(product => {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (Stock: ${product.stock || 0})`;
            select.appendChild(option);
        });
    }
}

/**
 * Ajustar inventario (Placeholder).
 */
async function adjustInventory() {
    console.log('Ajustando inventario (Placeholder)...');
    showNotification('Inventario ajustado exitosamente (Simulación)', 'success');
    await loadProducts(); // Recargar productos para actualizar stock
}

/**
 * Cargar historial de ajustes (Placeholder - SIMULACIÓN).
 */
async function loadInventoryHistory() {
    console.log('📋 Solicitando historial de ajustes de inventario (Placeholder - SIMULACIÓN)...');
    const mockHistory = [
        { product_name: 'Laptop Pro', adjustment_type: 'entrada', quantity: 5, reason: 'Compra a proveedor', created_at: '2025-10-01T10:00:00Z', created_by_name: 'Usuario 1' },
        { product_name: 'Monitor LED 27"', adjustment_type: 'salida', quantity: 2, reason: 'Venta #1001', created_at: '2025-10-02T15:30:00Z', created_by_name: 'Usuario 2' },
        { product_name: 'Mouse Inalámbrico', adjustment_type: 'ajuste', quantity: 1, reason: 'Corrección de conteo', created_at: '2025-10-03T09:00:00Z', created_by_name: 'Admin' }
    ];
    cachedInventoryHistory = mockHistory;
    renderInventoryHistory(cachedInventoryHistory);
}

/**
 * Renderizar historial de inventario.
 */
function renderInventoryHistory(history) {
    const tbody = document.getElementById('inventory-history-body');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (!history || history.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 30px; color: #666;">No hay historial de ajustes</td></tr>`;
        return;
    }
    
    history.forEach((record) => {
        const row = document.createElement('tr');
        let fecha = 'N/A';
        try {
            const dateSource = record.adjustment_date || record.created_at;
            if (dateSource) {
                fecha = new Date(dateSource).toLocaleDateString('es-ES', {
                    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                }).replace(/\./g, '');
            }
        } catch (e) {
            console.warn('⚠️ Error formateando fecha:', e);
        }
        
        const adjustTypeClass = getAdjustTypeClass(record.adjustment_type);
        const adjustTypeText = getAdjustTypeText(record.adjustment_type);
        
        row.innerHTML = `
            <td style="white-space: nowrap;">${fecha}</td>
            <td><strong>${record.product_name || 'Producto desconocido'}</strong></td>
            <td><span class="${adjustTypeClass}" style="padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 500;">${adjustTypeText}</span></td>
            <td style="text-align: center; font-weight: bold;">${record.quantity || 0}</td>
            <td>${record.reason || 'Sin razón especificada'}</td>
            <td style="color: #666;">${record.created_by_name || 'Sistema'}</td>
        `;
        
        tbody.appendChild(row);
    });
    fixInventoryTableStyles();
}

/**
 * Manejar búsqueda global.
 */
function handleGlobalSearch(e) {
    const searchTerm = e.target.value.toLowerCase().trim();
    
    if (!searchTerm) {
        switch(currentTab) {
            case 'productos': renderProductsTable(currentProducts); break;
            case 'categorias': renderCategoriesTable(currentCategories); break;
            case 'inventario': renderInventoryHistory(cachedInventoryHistory || []); break;
        }
        return;
    }
    
    switch(currentTab) {
        case 'productos':
            const filteredProducts = currentProducts.filter(product => 
                Object.values(product).some(field => 
                    field && field.toString().toLowerCase().includes(searchTerm)
                )
            );
            renderProductsTable(filteredProducts);
            break;
            
        case 'categorias':
            const filteredCategories = currentCategories.filter(category => 
                Object.values(category).some(field => 
                    field && field.toString().toLowerCase().includes(searchTerm)
                )
            );
            renderCategoriesTable(filteredCategories);
            break;
            
        case 'inventario':
            const filteredHistory = (cachedInventoryHistory || []).filter(record => 
                Object.values(record).some(field => 
                    field && field.toString().toLowerCase().includes(searchTerm)
                )
            );
            renderInventoryHistory(filteredHistory);
            break;
    }
}

// ===========================================
// VI. INICIALIZACIÓN Y LISTENERS
// ===========================================

/**
 * Inicialización principal del módulo.
 */
function initializeProductsModule() {
    console.log('🚀 Inicializando módulo de productos...');
    
    loadUserData();
    setupEventListeners();
    setupImageUpload();
    loadCategories();
    loadProducts(); 
    initializeMobileSidebar();
    
    showTab('productos');
    console.log('✅ Módulo de productos inicializado correctamente');
}

/**
 * Configurar event listeners.
 */
function setupEventListeners() {
    console.log('Configurando event listeners...');
    
    const productForm = document.getElementById('product-form');
    if (productForm) {
        productForm.addEventListener('submit', handleProductSubmit);
    }
    
    const priceInput = document.getElementById('product-price');
    const stockInput = document.getElementById('product-stock');
    if (priceInput && stockInput) {
        priceInput.addEventListener('input', calculateTotalValue);
        stockInput.addEventListener('input', calculateTotalValue);
    }
    
    const searchInput = document.getElementById('global-search');
    if (searchInput) {
        searchInput.addEventListener('input', handleGlobalSearch);
    }
    
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const tabName = this.getAttribute('data-tab');
            showTab(tabName);
        });
    });

    const addCategoryBtn = document.getElementById('add-category-btn');
    if (addCategoryBtn) {
        addCategoryBtn.addEventListener('click', addCategory);
    }

    const adjustInventoryBtn = document.getElementById('adjust-inventory-btn');
    if (adjustInventoryBtn) {
        adjustInventoryBtn.addEventListener('click', adjustInventory);
    }

    // Listener para el botón de exportación
    const exportBtn = document.getElementById('export-products-btn');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportProductsWithFallback);
    }
}

/**
 * Manejar pestañas.
 */
function showTab(tabName) {
    console.log('🔀 Mostrando pestaña:', tabName);
    
    const validTabs = ['productos', 'categorias', 'inventario'];
    if (!validTabs.includes(tabName)) {
        console.error('Pestaña no válida:', tabName);
        return;
    }
    
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
    
    const activeTabContent = document.getElementById(`tab-${tabName}`);
    if (activeTabContent) activeTabContent.classList.add('active');
    
    const activeTabButton = document.querySelector(`.tab[data-tab="${tabName}"]`);
    if (activeTabButton) activeTabButton.classList.add('active');
    
    currentTab = tabName;
    
    switch(tabName) {
        case 'categorias':
            if (currentCategories && currentCategories.length > 0) {
                setTimeout(() => renderCategoriesTable(currentCategories), 50);
            } else {
                loadCategories();
            }
            break;
            
        case 'inventario':
            setTimeout(() => {
                loadInventoryData();
                loadAdjustmentProducts();
                loadInventoryHistory().then(() => {
                    console.log('✅ Historial cargado desde showTab');
                });
            }, 100);
            break;
    }
}

// Asegurar que la inicialización se ejecute al cargar la página
document.addEventListener('DOMContentLoaded', initializeProductsModule);

// Sobrescribir la función global para usar la versión con fallback (XLSX/CSV)
window.exportProducts = exportProductsWithFallback;
