// recetas_inventario.js - VERSIÓN CORREGIDA

// =============================================
// VARIABLES GLOBALES Y ESTADO DE LA APLICACIÓN
// =============================================

let productos = [];
let recetas = [];
let currentRecipeIngredients = [];
let editingRecipeId = null;
let editingInventoryId = null;

// =============================================
// INICIALIZACIÓN DE LA APLICACIÓN
// =============================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('Inicializando módulo de Recetas e Inventario...');
    inicializarApp();
});

async function inicializarApp() {
    try {
        await cargarProductos();
        await cargarRecetas();
        configurarEventListeners();
        actualizarEstadisticas();
        console.log('Aplicación inicializada correctamente');
    } catch (error) {
        console.error('Error al inicializar la aplicación:', error);
        mostrarNotificacion('Error al cargar los datos iniciales', 'error');
    }
}

// =============================================
// CARGA DE DATOS DESDE LAS APIS
// =============================================

async function cargarProductos() {
    try {
        console.log('Cargando productos desde API...');
        // Simulación de API - en producción usar fetch real
        productos = await simularAPICall('/api/products');
        console.log(`Productos cargados: ${productos.length}`);
        
        actualizarSelectoresProductos();
        actualizarTablaInventario();
        
    } catch (error) {
        console.error('Error al cargar productos:', error);
        mostrarNotificacion('Error al cargar los productos del inventario', 'error');
        // Datos de ejemplo para desarrollo
        productos = await cargarProductosEjemplo();
        actualizarSelectoresProductos();
        actualizarTablaInventario();
    }
}

async function cargarRecetas() {
    try {
        console.log('Cargando recetas...');
        // En una aplicación real, esto vendría de una API
        const recetasGuardadas = localStorage.getItem('recetas');
        
        if (recetasGuardadas) {
            recetas = JSON.parse(recetasGuardadas);
            console.log(`Recetas cargadas desde localStorage: ${recetas.length}`);
        } else {
            recetas = await cargarRecetasEjemplo();
            localStorage.setItem('recetas', JSON.stringify(recetas));
            console.log(`Recetas de ejemplo cargadas: ${recetas.length}`);
        }
        
        actualizarTablaRecetas();
        
    } catch (error) {
        console.error('Error al cargar recetas:', error);
        mostrarNotificacion('Error al cargar las recetas', 'error');
    }
}

// =============================================
// CONFIGURACIÓN DE EVENT LISTENERS - CORREGIDO
// =============================================

function configurarEventListeners() {
    console.log('Configurando event listeners...');
    
    // Formulario de recetas
    const recipeForm = document.getElementById('recipe-form');
    if (recipeForm) {
        recipeForm.addEventListener('submit', guardarReceta);
    }
    
    // Botón para agregar ingredientes
    const addIngredientBtn = document.getElementById('add-recipe-ingredient');
    if (addIngredientBtn) {
        addIngredientBtn.addEventListener('click', abrirModalIngrediente);
    }
    
    // Formulario de inventario
    const inventoryForm = document.getElementById('inventory-form');
    if (inventoryForm) {
        inventoryForm.addEventListener('submit', guardarProductoInventario);
    }
    
    // Cerrar modal con ESC
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            closeIngredientModal();
        }
    });
    
    // Cerrar modal haciendo click fuera
    document.addEventListener('click', function(e) {
        const modal = document.getElementById('ingredientModal');
        if (e.target === modal) {
            closeIngredientModal();
        }
    });
    
    // Delegación de eventos para botones de acción - CORREGIDO
    document.addEventListener('click', function(e) {
        const target = e.target;
        
        // Botones de recetas
        if (target.closest('#recipes-body')) {
            const row = target.closest('tr');
            const rows = Array.from(document.querySelectorAll('#recipes-body tr'));
            const index = rows.indexOf(row);
            
            if (target.classList.contains('action-btn')) {
                if (target.classList.contains('primary')) {
                    editarReceta(recetas[index]);
                } else if (target.classList.contains('danger')) {
                    eliminarReceta(recetas[index].id);
                } else if (target.classList.contains('success')) {
                    simularVentaReceta(recetas[index].id);
                }
            }
        }
        
        // Botones de inventario
        if (target.closest('#inventory-body')) {
            const row = target.closest('tr');
            const rows = Array.from(document.querySelectorAll('#inventory-body tr'));
            const index = rows.indexOf(row);
            
            if (target.classList.contains('action-btn')) {
                if (target.classList.contains('primary')) {
                    editarProductoInventario(productos[index]);
                } else if (target.classList.contains('danger')) {
                    eliminarProductoInventario(productos[index].id);
                }
            }
        }
        
        // Botones de alertas en sidebar
        if (target.closest('.reminder-item') && !target.closest('.reminder-item .reminder-text')) {
            const reminderItem = target.closest('.reminder-item');
            const reminderText = reminderItem.querySelector('.reminder-text').textContent;
            manejarAlertaSidebar(reminderText);
        }
    });
    
    console.log('Event listeners configurados correctamente');
}

// =============================================
// GESTIÓN DE RECETAS - CORREGIDO
// =============================================

function abrirModalIngrediente() {
    console.log('Abriendo modal de ingredientes...');
    const modal = document.getElementById('ingredientModal');
    if (modal) {
        modal.style.display = 'flex';
        document.getElementById('ingredient-material').focus();
    }
}

function closeIngredientModal() {
    console.log('Cerrando modal de ingredientes...');
    const modal = document.getElementById('ingredientModal');
    if (modal) {
        modal.style.display = 'none';
    }
    const ingredientForm = document.getElementById('ingredient-form');
    if (ingredientForm) {
        ingredientForm.reset();
    }
}

function addIngredient() {
    const materialSelect = document.getElementById('ingredient-material');
    const cantidadInput = document.getElementById('ingredient-quantity');
    const unidadSelect = document.getElementById('ingredient-unit');
    
    if (!materialSelect || !cantidadInput || !unidadSelect) {
        mostrarNotificacion('Error: Elementos del formulario no encontrados', 'error');
        return;
    }
    
    const materialId = materialSelect.value;
    const cantidad = parseFloat(cantidadInput.value);
    const unidad = unidadSelect.value;
    
    // Validaciones
    if (!materialId) {
        mostrarNotificacion('Por favor seleccione una materia prima', 'warning');
        materialSelect.focus();
        return;
    }
    
    if (isNaN(cantidad) || cantidad <= 0) {
        mostrarNotificacion('Por favor ingrese una cantidad válida', 'warning');
        cantidadInput.focus();
        return;
    }
    
    const materialNombre = materialSelect.options[materialSelect.selectedIndex].text;
    
    // Verificar si el ingrediente ya existe
    const ingredienteExistente = currentRecipeIngredients.find(
        ing => ing.materialId === parseInt(materialId)
    );
    
    if (ingredienteExistente) {
        if (confirm('Este ingrediente ya está en la receta. ¿Desea actualizar la cantidad?')) {
            ingredienteExistente.cantidad = cantidad;
            ingredienteExistente.unidad = unidad;
        } else {
            return;
        }
    } else {
        // Agregar nuevo ingrediente
        currentRecipeIngredients.push({
            materialId: parseInt(materialId),
            nombre: materialNombre,
            cantidad: cantidad,
            unidad: unidad
        });
    }
    
    // Actualizar la visualización
    actualizarListaIngredientes();
    
    // Cerrar el modal y limpiar
    closeIngredientModal();
    
    mostrarNotificacion('Ingrediente agregado correctamente', 'success');
}

function actualizarListaIngredientes() {
    const container = document.getElementById('recipe-ingredients-list');
    if (!container) return;
    
    if (currentRecipeIngredients.length === 0) {
        container.innerHTML = '<p class="empty-state">No hay ingredientes agregados.</p>';
        return;
    }
    
    let html = `
        <div class="ingredients-list">
            <div class="ingredients-header">
                <span>Materia Prima</span>
                <span>Cantidad</span>
                <span>Unidad</span>
                <span>Acciones</span>
            </div>
    `;
    
    currentRecipeIngredients.forEach((ing, index) => {
        html += `
            <div class="ingredient-item">
                <span>${ing.nombre}</span>
                <span>${ing.cantidad}</span>
                <span>${ing.unidad}</span>
                <div class="ingredient-actions">
                    <button type="button" class="btn-icon" onclick="editarIngrediente(${index})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button type="button" class="btn-icon danger" onclick="eliminarIngrediente(${index})" title="Eliminar">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    container.innerHTML = html;
}

function editarIngrediente(index) {
    if (index < 0 || index >= currentRecipeIngredients.length) return;
    
    const ingrediente = currentRecipeIngredients[index];
    
    // Llenar el modal con los datos del ingrediente
    const materialSelect = document.getElementById('ingredient-material');
    const cantidadInput = document.getElementById('ingredient-quantity');
    const unidadSelect = document.getElementById('ingredient-unit');
    
    if (materialSelect && cantidadInput && unidadSelect) {
        materialSelect.value = ingrediente.materialId;
        cantidadInput.value = ingrediente.cantidad;
        unidadSelect.value = ingrediente.unidad;
        
        // Eliminar el ingrediente actual para reemplazarlo
        currentRecipeIngredients.splice(index, 1);
        
        // Abrir el modal
        abrirModalIngrediente();
        
        mostrarNotificacion('Editando ingrediente...', 'info');
    }
}

function eliminarIngrediente(index) {
    if (index < 0 || index >= currentRecipeIngredients.length) return;
    
    const ingrediente = currentRecipeIngredients[index];
    
    if (confirm(`¿Está seguro de que desea eliminar ${ingrediente.nombre} de la receta?`)) {
        currentRecipeIngredients.splice(index, 1);
        actualizarListaIngredientes();
        mostrarNotificacion('Ingrediente eliminado', 'success');
    }
}

async function guardarReceta(e) {
    e.preventDefault();
    console.log('Guardando receta...');
    
    const productSelect = document.getElementById('recipe-product-select');
    const chefInput = document.getElementById('recipe-chef');
    const prepTimeInput = document.getElementById('recipe-prep-time');
    
    if (!productSelect || !chefInput || !prepTimeInput) {
        mostrarNotificacion('Error: Formulario incompleto', 'error');
        return;
    }
    
    const productoId = productSelect.value;
    const chef = chefInput.value.trim();
    const tiempoPreparacion = parseInt(prepTimeInput.value);
    
    // Validaciones
    if (!productoId) {
        mostrarNotificacion('Por favor seleccione un producto', 'warning');
        productSelect.focus();
        return;
    }
    
    if (!chef) {
        mostrarNotificacion('Por favor ingrese el nombre del chef', 'warning');
        chefInput.focus();
        return;
    }
    
    if (isNaN(tiempoPreparacion) || tiempoPreparacion <= 0) {
        mostrarNotificacion('Por favor ingrese un tiempo de preparación válido', 'warning');
        prepTimeInput.focus();
        return;
    }
    
    if (currentRecipeIngredients.length === 0) {
        mostrarNotificacion('Debe agregar al menos un ingrediente a la receta', 'warning');
        return;
    }
    
    const productoNombre = productSelect.options[productSelect.selectedIndex].text;
    
    // Crear objeto receta
    const receta = {
        id: editingRecipeId || Date.now(),
        productoId: parseInt(productoId),
        nombreProducto: productoNombre,
        chef: chef,
        tiempoPreparacion: tiempoPreparacion,
        ingredientes: [...currentRecipeIngredients],
        fechaActualizacion: new Date().toISOString()
    };
    
    try {
        // En una aplicación real, aquí enviaríamos a la API
        if (editingRecipeId) {
            // Actualizar receta existente
            const index = recetas.findIndex(r => r.id === editingRecipeId);
            if (index !== -1) {
                recetas[index] = receta;
                mostrarNotificacion('Receta actualizada correctamente', 'success');
            }
        } else {
            // Nueva receta
            recetas.push(receta);
            mostrarNotificacion('Receta guardada correctamente', 'success');
        }
        
        // Guardar en localStorage (simulación)
        localStorage.setItem('recetas', JSON.stringify(recetas));
        
        // Limpiar formulario
        limpiarFormularioReceta();
        
        // Actualizar interfaz
        actualizarTablaRecetas();
        actualizarEstadisticas();
        
        console.log('Receta guardada:', receta);
        
    } catch (error) {
        console.error('Error al guardar receta:', error);
        mostrarNotificacion('Error al guardar la receta', 'error');
    }
}

function editarReceta(receta) {
    if (!receta) return;
    
    console.log('Editando receta:', receta);
    
    // Llenar formulario con datos de la receta
    const productSelect = document.getElementById('recipe-product-select');
    const chefInput = document.getElementById('recipe-chef');
    const prepTimeInput = document.getElementById('recipe-prep-time');
    
    if (productSelect && chefInput && prepTimeInput) {
        productSelect.value = receta.productoId;
        chefInput.value = receta.chef;
        prepTimeInput.value = receta.tiempoPreparacion;
        
        // Cargar ingredientes
        currentRecipeIngredients = [...receta.ingredientes];
        actualizarListaIngredientes();
        
        // Configurar para edición
        editingRecipeId = receta.id;
        
        // Cambiar texto del botón
        const submitBtn = document.querySelector('#recipe-form .btn-primary');
        if (submitBtn) {
            submitBtn.innerHTML = '<i class="fas fa-save"></i> Actualizar Receta';
        }
        
        // Scroll al formulario
        const formContainer = document.querySelector('.form-container');
        if (formContainer) {
            formContainer.scrollIntoView({ behavior: 'smooth' });
        }
        
        mostrarNotificacion(`Editando receta: ${receta.nombreProducto}`, 'info');
    }
}

function eliminarReceta(id) {
    const receta = recetas.find(r => r.id === id);
    
    if (!receta) {
        mostrarNotificacion('Receta no encontrada', 'error');
        return;
    }
    
    if (confirm(`¿Está seguro de que desea eliminar la receta "${receta.nombreProducto}"?`)) {
        recetas = recetas.filter(r => r.id !== id);
        localStorage.setItem('recetas', JSON.stringify(recetas));
        
        actualizarTablaRecetas();
        actualizarEstadisticas();
        
        mostrarNotificacion(`Receta "${receta.nombreProducto}" eliminada`, 'success');
        console.log('Receta eliminada:', receta);
    }
}

function limpiarFormularioReceta() {
    const recipeForm = document.getElementById('recipe-form');
    if (recipeForm) {
        recipeForm.reset();
    }
    currentRecipeIngredients = [];
    actualizarListaIngredientes();
    editingRecipeId = null;
    
    // Restaurar texto del botón
    const submitBtn = document.querySelector('#recipe-form .btn-primary');
    if (submitBtn) {
        submitBtn.innerHTML = '<i class="fas fa-check-circle"></i> Guardar Receta';
    }
}

// =============================================
// GESTIÓN DE INVENTARIO - CORREGIDO
// =============================================

async function guardarProductoInventario(e) {
    e.preventDefault();
    console.log('Guardando producto en inventario...');
    
    const nombreInput = document.getElementById('inventory-product-name');
    const cantidadInput = document.getElementById('inventory-quantity');
    const unidadSelect = document.getElementById('inventory-unit');
    const ubicacionInput = document.getElementById('inventory-location');
    const proveedorInput = document.getElementById('inventory-supplier');
    const costoInput = document.getElementById('inventory-cost');
    const estadoPagoSelect = document.getElementById('inventory-payment-status');
    const notasInput = document.getElementById('inventory-notes');
    
    if (!nombreInput || !cantidadInput || !unidadSelect || !proveedorInput || !costoInput || !estadoPagoSelect) {
        mostrarNotificacion('Error: Formulario incompleto', 'error');
        return;
    }
    
    const nombre = nombreInput.value.trim();
    const cantidad = parseFloat(cantidadInput.value);
    const unidad = unidadSelect.value;
    const ubicacion = ubicacionInput ? ubicacionInput.value.trim() : '';
    const proveedor = proveedorInput.value.trim();
    const costo = parseFloat(costoInput.value);
    const estadoPago = estadoPagoSelect.value;
    const notas = notasInput ? notasInput.value.trim() : '';
    
    // Validaciones
    if (!nombre) {
        mostrarNotificacion('Por favor ingrese el nombre del producto', 'warning');
        nombreInput.focus();
        return;
    }
    
    if (isNaN(cantidad) || cantidad <= 0) {
        mostrarNotificacion('Por favor ingrese una cantidad válida', 'warning');
        cantidadInput.focus();
        return;
    }
    
    if (!unidad) {
        mostrarNotificacion('Por favor seleccione una unidad de medida', 'warning');
        unidadSelect.focus();
        return;
    }
    
    if (!proveedor) {
        mostrarNotificacion('Por favor ingrese el nombre del proveedor', 'warning');
        proveedorInput.focus();
        return;
    }
    
    if (isNaN(costo) || costo < 0) {
        mostrarNotificacion('Por favor ingrese un costo válido', 'warning');
        costoInput.focus();
        return;
    }
    
    if (!estadoPago) {
        mostrarNotificacion('Por favor seleccione el estado de pago', 'warning');
        estadoPagoSelect.focus();
        return;
    }
    
    try {
        // Crear orden de compra
        const ordenCompra = {
            producto: nombre,
            cantidad: cantidad,
            unidad: unidad,
            ubicacion: ubicacion || 'Almacén Principal',
            proveedor: proveedor,
            costo: costo,
            estadoPago: estadoPago,
            notas: notas,
            fecha: new Date().toISOString()
        };
        
        console.log('Creando orden de compra:', ordenCompra);
        
        // Simular llamada a API
        const ordenCreada = await simularAPICall('/api/compras/ordenes', 'POST', ordenCompra);
        
        // Si el estado de pago es "Pagado", marcar como recibido
        if (estadoPago === 'Pagado') {
            console.log('Marcando orden como recibida...');
            await simularAPICall(`/api/compras/ordenes/${ordenCreada.id}/recibido`, 'PUT');
            
            // Actualizar el inventario local
            await actualizarInventarioLocal(ordenCompra);
        }
        
        // Limpiar formulario
        const inventoryForm = document.getElementById('inventory-form');
        if (inventoryForm) {
            inventoryForm.reset();
        }
        
        // Recargar productos para actualizar inventario
        await cargarProductos();
        
        mostrarNotificacion('Producto agregado al inventario correctamente', 'success');
        
    } catch (error) {
        console.error('Error al guardar producto:', error);
        mostrarNotificacion('Error al guardar producto en inventario', 'error');
    }
}

function editarProductoInventario(producto) {
    if (!producto) return;
    
    console.log('Editando producto de inventario:', producto);
    
    // Llenar formulario con datos del producto
    const nombreInput = document.getElementById('inventory-product-name');
    const cantidadInput = document.getElementById('inventory-quantity');
    const unidadSelect = document.getElementById('inventory-unit');
    const ubicacionInput = document.getElementById('inventory-location');
    const proveedorInput = document.getElementById('inventory-supplier');
    const costoInput = document.getElementById('inventory-cost');
    const estadoPagoSelect = document.getElementById('inventory-payment-status');
    const notasInput = document.getElementById('inventory-notes');
    
    if (nombreInput && cantidadInput && unidadSelect && proveedorInput && costoInput && estadoPagoSelect) {
        nombreInput.value = producto.nombre || '';
        cantidadInput.value = producto.stock || '';
        unidadSelect.value = producto.unidad || '';
        if (ubicacionInput) ubicacionInput.value = producto.ubicacion || '';
        proveedorInput.value = producto.proveedor || '';
        costoInput.value = producto.costo || '';
        estadoPagoSelect.value = producto.estadoPago || '';
        if (notasInput) notasInput.value = producto.notas || '';
        
        // Configurar para edición
        editingInventoryId = producto.id;
        
        // Cambiar texto del botón
        const submitBtn = document.querySelector('#inventory-form .btn-primary');
        if (submitBtn) {
            submitBtn.textContent = 'Actualizar Producto';
        }
        
        // Scroll al formulario
        const formContainer = document.querySelector('#inventario-section .form-container');
        if (formContainer) {
            formContainer.scrollIntoView({ behavior: 'smooth' });
        }
        
        mostrarNotificacion(`Editando producto: ${producto.nombre}`, 'info');
    }
}

function eliminarProductoInventario(id) {
    const producto = productos.find(p => p.id === id);
    
    if (!producto) {
        mostrarNotificacion('Producto no encontrado', 'error');
        return;
    }
    
    if (confirm(`¿Está seguro de que desea eliminar "${producto.nombre}" del inventario?`)) {
        // En una aplicación real, aquí llamaríamos a la API para eliminar
        productos = productos.filter(p => p.id !== id);
        
        actualizarTablaInventario();
        actualizarEstadisticas();
        
        mostrarNotificacion(`Producto "${producto.nombre}" eliminado`, 'success');
        console.log('Producto eliminado:', producto);
    }
}

// =============================================
// ACTUALIZACIÓN DE LA INTERFAZ - CORREGIDO
// =============================================

function actualizarSelectoresProductos() {
    const productSelect = document.getElementById('recipe-product-select');
    const ingredientSelect = document.getElementById('ingredient-material');
    
    // Limpiar opciones existentes
    if (productSelect) {
        productSelect.innerHTML = '<option value="">-- Seleccionar producto --</option>';
    }
    
    if (ingredientSelect) {
        ingredientSelect.innerHTML = '<option value="">Seleccionar materia prima</option>';
    }
    
    // Agregar productos al selector (productos finales)
    const productosFinales = productos.filter(p => !p.esMateriaPrima);
    productosFinales.forEach(producto => {
        if (productSelect) {
            const option = document.createElement('option');
            option.value = producto.id;
            option.textContent = producto.nombre;
            productSelect.appendChild(option);
        }
    });
    
    // Agregar materias primas al selector
    const materiasPrimas = productos.filter(p => p.esMateriaPrima);
    materiasPrimas.forEach(producto => {
        if (ingredientSelect) {
            const option = document.createElement('option');
            option.value = producto.id;
            option.textContent = producto.nombre;
            ingredientSelect.appendChild(option);
        }
    });
    
    console.log('Selectores de productos actualizados');
}

function actualizarTablaRecetas() {
    const tbody = document.getElementById('recipes-body');
    
    if (!tbody) {
        console.error('No se encontró el tbody de recetas');
        return;
    }
    
    tbody.innerHTML = '';
    
    if (recetas.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="empty-table">
                    <i class="fas fa-book"></i>
                    <p>No hay recetas registradas</p>
                </td>
            </tr>
        `;
        return;
    }
    
    recetas.forEach(receta => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <strong>${receta.nombreProducto}</strong>
                <div class="recipe-meta">Chef: ${receta.chef}</div>
            </td>
            <td>
                <div class="ingredients-preview">
                    ${receta.ingredientes.slice(0, 2).map(ing => 
                        `${ing.nombre} (${ing.cantidad} ${ing.unidad})`
                    ).join(', ')}
                    ${receta.ingredientes.length > 2 ? `... +${receta.ingredientes.length - 2} más` : ''}
                </div>
            </td>
            <td>${receta.tiempoPreparacion} min</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" title="Editar receta">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="action-btn success" title="Simular venta">
                        <i class="fas fa-shopping-cart"></i> Vender
                    </button>
                    <button class="action-btn danger" title="Eliminar receta">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });
    
    console.log('Tabla de recetas actualizada');
}

function actualizarTablaInventario() {
    const tbody = document.getElementById('inventory-body');
    
    if (!tbody) {
        console.error('No se encontró el tbody de inventario');
        return;
    }
    
    tbody.innerHTML = '';
    
    if (productos.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-table">
                    <i class="fas fa-boxes"></i>
                    <p>No hay productos en el inventario</p>
                </td>
            </tr>
        `;
        return;
    }
    
    productos.forEach(producto => {
        const row = document.createElement('tr');
        
        // Determinar clase de estado según stock
        let estadoClase = 'status-ok';
        let estadoTexto = 'OK';
        let esCritico = false;
        
        if (producto.stock <= (producto.stockMinimo || 5)) {
            estadoClase = 'status-critical';
            estadoTexto = 'Crítico';
            esCritico = true;
        } else if (producto.stock <= (producto.stockMinimo || 5) * 2) {
            estadoClase = 'status-warning';
            estadoTexto = 'Bajo';
        }
        
        row.innerHTML = `
            <td>
                <div class="product-name ${esCritico ? 'critical-stock' : ''}">
                    ${producto.nombre}
                    ${esCritico ? '<i class="fas fa-exclamation-triangle"></i>' : ''}
                </div>
            </td>
            <td>${producto.stock}</td>
            <td>${producto.unidad}</td>
            <td>${producto.ubicacion || 'N/A'}</td>
            <td>${producto.proveedor || 'N/A'}</td>
            <td>$${(producto.costo || 0).toFixed(2)}</td>
            <td>
                <span class="status-badge ${estadoClase}">
                    ${estadoTexto}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn primary" title="Editar producto">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="action-btn danger" title="Eliminar producto">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });
    
    console.log('Tabla de inventario actualizada');
}

// =============================================
// FUNCIONES AUXILIARES Y UTILIDADES
// =============================================

// ... (el resto de las funciones auxiliares se mantienen igual)

// =============================================
// FUNCIONES GLOBALES PARA HTML
// =============================================

// Hacer funciones disponibles globalmente para los onclick en HTML
window.closeIngredientModal = closeIngredientModal;
window.addIngredient = addIngredient;
window.eliminarIngrediente = eliminarIngrediente;
window.editarIngrediente = editarIngrediente;

console.log('Módulo de Recetas e Inventario cargado correctamente');
