// static/js/pdf-generator.js - Generador de PDF profesional para menús digitales
// Versión: 2.1 - Corregido superposición texto-precio

(function() {
    'use strict';

    console.log('📄 Inicializando PDF Generator Pro...');

    // Verificar si ya está definido
    if (window.PDFGenerator && typeof window.PDFGenerator === 'function') {
        console.warn('⚠️ PDFGenerator ya está definido. Usando la instancia existente.');
        return;
    }

    class PDFGenerator {
        constructor() {
            console.log('✅ PDFGenerator Pro instanciado');
            this.selectedProducts = [];
            this.backgroundImage = null;
            this.textArea = { x: 20, y: 20, width: 170, height: 257 };
            this.fontSize = 10;
            this.textColor = '#000000';
            this.headerColor = '#26658C';
            this.priceColor = '#28a745';
            this.fontFamily = 'helvetica';
            this.lineHeight = 4;
            this.priceSpacing = 60;
            this.includePrices = true;
            this.showCategoryHeaders = true;
            this.editorWindow = null;
            this.isDragging = false;
            this.isResizing = false;
            this.resizeCorner = '';
            this.pageScale = 0.8;
            this.isInitialized = false;
        }

        // =============================================
        // SELECTOR DE PRODUCTOS
        // =============================================

        initializeProductSelector() {
            if (this.isInitialized) {
                console.log('⚠️ Selector ya inicializado');
                return;
            }
            
            console.log('📋 Inicializando selector de productos...');
            
            const modalContent = document.getElementById('pdfSelectionModalContent');
            if (!modalContent) {
                this.showError('No se pudo cargar el selector de productos');
                return;
            }

            try {
                if (!window.currentProducts || window.currentProducts.length === 0) {
                    modalContent.innerHTML = this.renderErrorState('No hay productos disponibles');
                    return;
                }

                this.renderProductSelector();
                this.isInitialized = true;
            } catch (error) {
                console.error('❌ Error:', error);
                this.showError('Error al cargar productos');
            }
        }

        renderProductSelector() {
            const modalContent = document.getElementById('pdfSelectionModalContent');
            if (!modalContent) return;

            const productsByCategory = this.groupProductsByCategory();
            
            let html = `
                <div class="pdf-selection-compact">
                    <div class="selection-header mb-3">
                        <h6 class="mb-2"><i class="fas fa-clipboard-list me-1"></i> Selecciona productos:</h6>
                        <div class="d-flex gap-2 flex-wrap">
                            <button class="btn btn-sm btn-outline-primary" id="btnSelectAll">
                                <i class="fas fa-check-square me-1"></i> Todos
                            </button>
                            <button class="btn btn-sm btn-outline-secondary" id="btnDeselectAll">
                                <i class="far fa-square me-1"></i> Ninguno
                            </button>
                        </div>
                    </div>

                    <div class="products-selection-compact" style="max-height: 400px; overflow-y: auto;">
            `;

            Object.keys(productsByCategory).forEach(category => {
                const products = productsByCategory[category];
                
                html += `
                    <div class="category-section-compact mb-3">
                        <div class="category-header-compact bg-light p-2 rounded mb-2">
                            <div class="form-check mb-0">
                                <input class="form-check-input category-checkbox" 
                                       type="checkbox" 
                                       id="category-${secHtml(category.replace(/\s+/g, '-'))}"
                                       data-category="${secHtml(category)}">
                                <label class="form-check-label fw-bold" for="category-${secHtml(category.replace(/\s+/g, '-'))}">
                                    ${secHtml(category)} <span class="badge bg-secondary ms-2">${products.length}</span>
                                </label>
                            </div>
                        </div>
                        <div class="row g-1">
                `;

                products.forEach(product => {
                    const productId = product.id;
                    const isAvailable = product.stock > 0;
                    
                    html += `
                        <div class="col-6 col-md-4">
                            <div class="product-item-compact border rounded p-2 h-100 ${!isAvailable ? 'opacity-50' : ''}">
                                <div class="form-check mb-1">
                                    <input class="form-check-input product-checkbox" 
                                           type="checkbox" 
                                           value="${secHtml(productId)}"
                                           id="product-${secHtml(productId)}"
                                           data-category="${secHtml(category)}"
                                           ${isAvailable ? '' : 'disabled'}>
                                    <label class="form-check-label w-100" for="product-${secHtml(productId)}">
                                        <div class="product-info-compact">
                                            <div class="product-name small fw-bold mb-1">${secHtml(product.name)}</div>
                                            <div class="d-flex justify-content-between align-items-center">
                                                <span class="product-price small text-success fw-bold">
                                                    $${(product.price || 0).toFixed(2)}
                                                </span>
                                                <span class="product-stock small ${isAvailable ? 'text-success' : 'text-danger'}">
                                                    ${isAvailable ? '✓' : '✗'}
                                                </span>
                                            </div>
                                        </div>
                                    </label>
                                </div>
                            </div>
                        </div>
                    `;
                });

                html += `
                        </div>
                    </div>
                `;
            });

            html += `
                    </div>

                    <div class="selection-summary-compact mt-3 p-2 bg-light rounded">
                        <div class="row text-center">
                            <div class="col-4">
                                <div class="summary-item">
                                    <i class="fas fa-box text-primary"></i>
                                    <div class="mt-1">
                                        <h6 class="mb-0" id="selectedCount">0</h6>
                                        <small>Productos</small>
                                    </div>
                                </div>
                            </div>
                            <div class="col-4">
                                <div class="summary-item">
                                    <i class="fas fa-layer-group text-primary"></i>
                                    <div class="mt-1">
                                        <h6 class="mb-0" id="selectedCategories">0</h6>
                                        <small>Categorías</small>
                                    </div>
                                </div>
                            </div>
                            <div class="col-4">
                                <div class="summary-item">
                                    <i class="fas fa-dollar-sign text-primary"></i>
                                    <div class="mt-1">
                                        <h6 class="mb-0" id="totalPrice">$0.00</h6>
                                        <small>Total</small>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            modalContent.innerHTML = html;
            this.setupSelectionEvents();
            this.updateSelectionSummary();
        }

        groupProductsByCategory() {
            const grouped = {};
            
            if (!window.currentProducts || !Array.isArray(window.currentProducts)) {
                return grouped;
            }
            
            window.currentProducts.forEach(product => {
                const category = product.category_name || product.category || 'Sin categoría';
                if (!grouped[category]) {
                    grouped[category] = [];
                }
                grouped[category].push(product);
            });
            
            return grouped;
        }

        setupSelectionEvents() {
            // Limpiar event listeners anteriores
            const btnSelectAll = document.getElementById('btnSelectAll');
            const btnDeselectAll = document.getElementById('btnDeselectAll');
            
            if (btnSelectAll) {
                btnSelectAll.onclick = () => this.selectAllProducts();
            }
            
            if (btnDeselectAll) {
                btnDeselectAll.onclick = () => this.deselectAllProducts();
            }
            
            document.querySelectorAll('.product-checkbox').forEach(checkbox => {
                checkbox.onchange = () => {
                    this.updateSelectedProducts();
                    this.updateSelectionSummary();
                };
            });
            
            document.querySelectorAll('.category-checkbox').forEach(checkbox => {
                checkbox.onchange = (e) => {
                    const category = e.target.dataset.category;
                    this.toggleCategory(category, e.target.checked);
                };
            });
        }

        updateSelectedProducts() {
            const selectedCheckboxes = document.querySelectorAll('.product-checkbox:checked:not(:disabled)');
            this.selectedProducts = Array.from(selectedCheckboxes).map(cb => {
                const productId = parseInt(cb.value);
                return window.currentProducts.find(p => p.id === productId);
            }).filter(Boolean);
        }

        selectAllProducts() {
            document.querySelectorAll('.product-checkbox:not(:disabled)').forEach(checkbox => {
                checkbox.checked = true;
            });
            this.updateSelectedProducts();
            this.updateSelectionSummary();
        }

        deselectAllProducts() {
            document.querySelectorAll('.product-checkbox').forEach(checkbox => {
                checkbox.checked = false;
            });
            this.updateSelectedProducts();
            this.updateSelectionSummary();
        }

        toggleCategory(categoryName, select) {
            const categoryCheckboxes = document.querySelectorAll(
                `.product-checkbox[data-category="${categoryName}"]:not(:disabled)`
            );
            categoryCheckboxes.forEach(checkbox => {
                checkbox.checked = select;
            });
            
            const categoryCheckbox = document.querySelector(`.category-checkbox[data-category="${categoryName}"]`);
            if (categoryCheckbox) {
                categoryCheckbox.checked = select;
            }
            
            this.updateSelectedProducts();
            this.updateSelectionSummary();
        }

        updateSelectionSummary() {
            const selectedCount = this.selectedProducts.length;
            const uniqueCategories = new Set();
            
            this.selectedProducts.forEach(product => {
                const category = product.category_name || product.category || 'Sin categoría';
                uniqueCategories.add(category);
            });
            
            const totalPrice = this.selectedProducts.reduce((sum, product) => {
                return sum + (product.price || 0);
            }, 0);
            
            const selectedCountElem = document.getElementById('selectedCount');
            const selectedCategoriesElem = document.getElementById('selectedCategories');
            const totalPriceElem = document.getElementById('totalPrice');
            
            if (selectedCountElem) selectedCountElem.textContent = selectedCount;
            if (selectedCategoriesElem) selectedCategoriesElem.textContent = uniqueCategories.size;
            if (totalPriceElem) totalPriceElem.textContent = `$${totalPrice.toFixed(2)}`;
        }

        // =============================================
        // EDITOR EN VENTANA COMPLETA
        // =============================================

        showPDFConfiguration() {
            console.log('🎨 Abriendo editor en ventana completa...');
            
            if (this.selectedProducts.length === 0) {
                this.showNotification('Debes seleccionar al menos un producto', 'warning');
                return;
            }

            // Cerrar modal de selección
            const selectionModal = document.getElementById('pdfSelectionModal');
            if (selectionModal) {
                const modalInstance = bootstrap.Modal.getInstance(selectionModal);
                if (modalInstance) {
                    modalInstance.hide();
                }
            }

            // Abrir ventana nueva
            this.openFullscreenEditor();
        }

        openFullscreenEditor() {
            // Cerrar ventana anterior si existe
            if (this.editorWindow && !this.editorWindow.closed) {
                this.editorWindow.close();
            }

            // Configurar tamaño de ventana
            const screenWidth = window.screen.availWidth;
            const screenHeight = window.screen.availHeight;
            
            this.editorWindow = window.open(
                '',
                'PDFEditor',
                `width=${screenWidth},height=${screenHeight},left=0,top=0,scrollbars=yes,resizable=yes,fullscreen=yes`
            );

            if (!this.editorWindow) {
                this.showNotification('Por favor, permite ventanas emergentes para usar el editor', 'warning');
                return;
            }

            // Configurar contenido de la ventana
            this.editorWindow.document.title = 'Editor de PDF - Menú Digital';
            
            // Inyectar HTML completo
            const htmlContent = this.generateEditorHTML();
            this.editorWindow.document.write(htmlContent);
            this.editorWindow.document.close();
            
            // Inyectar scripts después de cargar el contenido
            setTimeout(() => {
                this.setupFullscreenEditor();
            }, 100);
        }

        generateEditorHTML() {
            return `
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Editor de PDF - Menú Digital</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        :root {
            --primary-color: #26658C;
            --secondary-color: #023859;
            --success-color: #28a745;
            --danger-color: #dc3545;
            --light-bg: #f8f9fa;
            --border-color: #dee2e6;
            --text-dark: #212529;
            --text-light: #6c757d;
        }
        
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
            background: #f5f7fa;
            height: 100vh;
            overflow: hidden;
            color: var(--text-dark);
        }
        
        .editor-container {
            display: flex;
            height: 100vh;
            width: 100vw;
        }
        
        /* Panel de controles */
        .controls-panel {
            width: 380px;
            min-width: 380px;
            background: white;
            border-right: 1px solid var(--border-color);
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }
        
        .controls-header {
            padding: 20px;
            background: linear-gradient(135deg, var(--primary-color) 0%, var(--secondary-color) 100%);
            color: white;
            border-bottom: 1px solid rgba(255,255,255,0.1);
        }
        
        .controls-header h4 {
            margin: 0;
            font-size: 1.25rem;
            font-weight: 600;
        }
        
        .controls-header small {
            opacity: 0.9;
        }
        
        .controls-body {
            flex: 1;
            overflow-y: auto;
            padding: 20px;
        }
        
        /* Panel de vista previa */
        .preview-panel {
            flex: 1;
            background: linear-gradient(45deg, #1a1a2e, #16213e);
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }
        
        .preview-header {
            padding: 15px 20px;
            background: rgba(0,0,0,0.4);
            color: white;
            border-bottom: 1px solid rgba(255,255,255,0.1);
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        
        .preview-header h5 {
            margin: 0;
            font-size: 1.1rem;
        }
        
        .preview-content {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            overflow: auto;
            position: relative;
        }
        
        .page-preview-container {
            transform: scale(${secHtml(this.pageScale)});
            transform-origin: center center;
            transition: transform 0.3s ease;
            position: relative;
        }
        
        .page-preview {
            width: 210mm;
            height: 297mm;
            background: white;
            box-shadow: 0 20px 60px rgba(0,0,0,0.4);
            position: relative;
            border-radius: 2px;
            overflow: hidden;
        }
        
        /* Área de texto */
        .text-area-overlay {
            position: absolute;
            border: 2px dashed #3498db;
            cursor: move;
            background: rgba(52, 152, 219, 0.1);
            transition: border-color 0.3s;
        }
        
        .text-area-overlay:hover {
            border-color: #2980b9;
        }
        
        .resize-handle {
            position: absolute;
            width: 12px;
            height: 12px;
            background: #3498db;
            border: 2px solid white;
            border-radius: 50%;
            box-shadow: 0 2px 4px rgba(0,0,0,0.2);
            cursor: pointer;
        }
        
        .resize-nw { top: -6px; left: -6px; cursor: nw-resize; }
        .resize-ne { top: -6px; right: -6px; cursor: ne-resize; }
        .resize-sw { bottom: -6px; left: -6px; cursor: sw-resize; }
        .resize-se { bottom: -6px; right: -6px; cursor: se-resize; }
        
        .text-area-label {
            position: absolute;
            top: -30px;
            left: 0;
            background: #3498db;
            color: white;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 12px;
            white-space: nowrap;
        }
        
        /* Vista previa del texto */
        .text-preview {
            position: absolute;
            pointer-events: none;
            overflow: hidden;
            padding: 10px;
            word-wrap: break-word;
        }
        
        /* Secciones de configuración */
        .config-section {
            background: var(--light-bg);
            border-radius: 10px;
            padding: 20px;
            margin-bottom: 20px;
            border: 1px solid var(--border-color);
        }
        
        .config-section h5 {
            color: var(--primary-color);
            font-size: 1rem;
            font-weight: 600;
            margin-bottom: 15px;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        
        .config-section h5 i {
            font-size: 1.1rem;
        }
        
        .form-range-container {
            position: relative;
            margin-bottom: 15px;
        }
        
        .form-range-value {
            position: absolute;
            right: 0;
            top: 0;
            background: var(--primary-color);
            color: white;
            padding: 2px 8px;
            border-radius: 4px;
            font-size: 0.9rem;
            font-weight: 600;
        }
        
        .color-preview {
            width: 28px;
            height: 28px;
            border-radius: 6px;
            display: inline-block;
            margin-left: 10px;
            vertical-align: middle;
            border: 2px solid var(--border-color);
            cursor: pointer;
            transition: transform 0.2s;
        }
        
        .color-preview:hover {
            transform: scale(1.1);
        }
        
        /* Botones */
        .action-buttons {
            padding: 20px;
            background: white;
            border-top: 1px solid var(--border-color);
        }
        
        .btn-full {
            width: 100%;
            padding: 12px;
            font-weight: 600;
        }
        
        /* Controles de zoom */
        .zoom-controls {
            position: absolute;
            bottom: 20px;
            right: 20px;
            background: rgba(0,0,0,0.8);
            border-radius: 10px;
            padding: 10px;
            display: flex;
            gap: 8px;
            backdrop-filter: blur(10px);
        }
        
        .zoom-controls .btn {
            width: 40px;
            height: 40px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            background: rgba(255,255,255,0.1);
            border: 1px solid rgba(255,255,255,0.2);
            border-radius: 8px;
            transition: all 0.2s;
        }
        
        .zoom-controls .btn:hover {
            background: rgba(255,255,255,0.2);
            transform: translateY(-1px);
        }
        
        /* Indicador de tamaño */
        .page-size-indicator {
            position: absolute;
            bottom: 20px;
            left: 20px;
            background: rgba(0,0,0,0.8);
            color: white;
            padding: 8px 16px;
            border-radius: 8px;
            font-size: 0.9rem;
            backdrop-filter: blur(10px);
        }
        
        /* Imagen de fondo */
        #backgroundImage {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: none;
        }
        
        /* Estilos de preview de texto */
        .category-header-preview {
            font-weight: bold;
            margin-bottom: 5px;
        }
        
        .product-item-preview {
            position: relative;
            margin-bottom: 2px;
        }
        
        .product-name-preview {
            position: absolute;
            left: 0;
        }
        
        .product-price-preview {
            position: absolute;
            right: 0;
            font-weight: bold;
        }
        
        /* Scrollbar personalizado */
        .controls-body::-webkit-scrollbar {
            width: 6px;
        }
        
        .controls-body::-webkit-scrollbar-track {
            background: #f1f1f1;
            border-radius: 3px;
        }
        
        .controls-body::-webkit-scrollbar-thumb {
            background: #c1c1c1;
            border-radius: 3px;
        }
        
        .controls-body::-webkit-scrollbar-thumb:hover {
            background: #a1a1a1;
        }
        
        /* Responsive */
        @media (max-width: 1200px) {
            .controls-panel {
                width: 320px;
                min-width: 320px;
            }
        }
        
        @media (max-height: 800px) {
            .config-section {
                padding: 15px;
                margin-bottom: 15px;
            }
            
            .controls-header {
                padding: 15px;
            }
        }
    </style>
</head>
<body>
    <div class="editor-container">
        <!-- Panel de controles izquierdo -->
        <div class="controls-panel">
            <div class="controls-header">
                <h4><i class="fas fa-cogs me-2"></i>Editor de PDF</h4>
                <small>Configuración avanzada del menú</small>
            </div>
            
            <div class="controls-body">
                <!-- Configuración de texto -->
                <div class="config-section">
                    <h5><i class="fas fa-font"></i> Texto</h5>
                    
                    <div class="form-range-container mb-3">
                        <label class="form-label d-block mb-2">Tamaño de fuente</label>
                        <input type="range" class="form-range" id="fontSize" min="8" max="16" step="0.5" value="${secHtml(this.fontSize)}">
                        <span class="form-range-value" id="fontSizeValue">${secHtml(this.fontSize)}</span>
                    </div>
                    
                    <div class="mb-3">
                        <label class="form-label">Fuente:</label>
                        <select class="form-select" id="fontFamily">
                            <option value="helvetica">Helvetica (Recomendada)</option>
                            <option value="times">Times New Roman</option>
                            <option value="courier">Courier New</option>
                        </select>
                    </div>
                    
                    <div class="form-range-container mb-3">
                        <label class="form-label d-block mb-2">Espaciado entre líneas</label>
                        <input type="range" class="form-range" id="lineHeight" min="2" max="8" step="0.5" value="${secHtml(this.lineHeight)}">
                        <span class="form-range-value" id="lineHeightValue">${secHtml(this.lineHeight)}</span>
                    </div>
                </div>
                
                <!-- Configuración de colores -->
                <div class="config-section">
                    <h5><i class="fas fa-palette"></i> Colores</h5>
                    
                    <div class="mb-3">
                        <label class="form-label d-flex align-items-center justify-content-between">
                            <span>Color del texto</span>
                            <span class="color-preview" id="textColorPreview" style="background: ${secHtml(this.textColor)};"></span>
                        </label>
                        <input type="color" class="form-control form-control-color" id="textColor" value="${secHtml(this.textColor)}">
                    </div>
                    
                    <div class="mb-3">
                        <label class="form-label d-flex align-items-center justify-content-between">
                            <span>Encabezados</span>
                            <span class="color-preview" id="headerColorPreview" style="background: ${secHtml(this.headerColor)};"></span>
                        </label>
                        <input type="color" class="form-control form-control-color" id="headerColor" value="${secHtml(this.headerColor)}">
                    </div>
                    
                    <div class="mb-3">
                        <label class="form-label d-flex align-items-center justify-content-between">
                            <span>Precios</span>
                            <span class="color-preview" id="priceColorPreview" style="background: ${secHtml(this.priceColor)};"></span>
                        </label>
                        <input type="color" class="form-control form-control-color" id="priceColor" value="${secHtml(this.priceColor)}">
                    </div>
                </div>
                
                <!-- Separación texto-precio -->
                <div class="config-section">
                    <h5><i class="fas fa-arrows-alt-h"></i> Separación texto-precio</h5>
                    
                    <div class="form-range-container mb-3">
                        <label class="form-label d-block mb-2">Distancia del precio</label>
                        <input type="range" class="form-range" id="priceSpacing" min="20" max="100" value="${secHtml(this.priceSpacing)}">
                        <span class="form-range-value" id="priceSpacingValue">${secHtml(this.priceSpacing)}mm</span>
                    </div>
                    <div class="form-text">
                        Distancia desde el borde derecho del área de texto donde aparecen los precios
                    </div>
                </div>
                
                <!-- Opciones -->
                <div class="config-section">
                    <h5><i class="fas fa-cog"></i> Opciones</h5>
                    
                    <div class="form-check form-switch mb-3">
                        <input class="form-check-input" type="checkbox" id="showCategoryHeaders" checked>
                        <label class="form-check-label" for="showCategoryHeaders">
                            Mostrar encabezados de categorías
                        </label>
                    </div>
                    
                    <div class="form-check form-switch mb-3">
                        <input class="form-check-input" type="checkbox" id="includePrices" checked>
                        <label class="form-check-label" for="includePrices">
                            Mostrar precios
                        </label>
                    </div>
                </div>
                
                <!-- Fondo -->
                <div class="config-section">
                    <h5><i class="fas fa-image"></i> Fondo</h5>
                    
                    <div class="mb-3">
                        <label class="form-label mb-2">Subir imagen de fondo:</label>
                        <input type="file" class="form-control" id="backgroundUpload" accept="image/*">
                        <div class="form-text mt-2">
                            <i class="fas fa-info-circle me-1"></i>
                            PNG o JPG. Tamaño recomendado: 210×297mm (A4)
                        </div>
                    </div>
                    
                    <div class="d-flex gap-2">
                        <button class="btn btn-outline-danger btn-sm flex-grow-1" id="btnClearBackground">
                            <i class="fas fa-trash-alt me-1"></i> Quitar fondo
                        </button>
                        <button class="btn btn-outline-info btn-sm" id="btnTestTextArea">
                            <i class="fas fa-expand-alt me-1"></i> Ajustar área
                        </button>
                    </div>
                </div>
            </div>
            
            <!-- Botones de acción -->
            <div class="action-buttons">
                <div class="d-grid gap-2">
                    <button class="btn btn-primary btn-full" id="btnGeneratePDF">
                        <i class="fas fa-file-pdf me-2"></i> Generar PDF
                    </button>
                    <button class="btn btn-outline-secondary btn-full" id="btnCloseEditor">
                        <i class="fas fa-times me-2"></i> Cerrar Editor
                    </button>
                </div>
            </div>
        </div>
        
        <!-- Panel de vista previa derecho -->
        <div class="preview-panel">
            <div class="preview-header">
                <h5><i class="fas fa-eye me-2"></i> Vista Previa</h5>
                <div>
                    <span class="badge bg-info">
                        <i class="fas fa-box me-1"></i>
                        <span id="previewProductCount">${this.selectedProducts.length}</span> productos
                    </span>
                </div>
            </div>
            
            <div class="preview-content">
                <!-- Contenedor principal de vista previa -->
                <div class="page-preview-container" id="pagePreviewContainer">
                    <div class="page-preview" id="pagePreview">
                        <!-- Imagen de fondo -->
                        <img id="backgroundImage" src="" alt="Fondo del menú">
                        
                        <!-- Área de texto (arrastrable y redimensionable) -->
                        <div class="text-area-overlay" id="textAreaOverlay"
                             style="left: ${secHtml(this.textArea.x)}mm; 
                                    top: ${secHtml(this.textArea.y)}mm; 
                                    width: ${secHtml(this.textArea.width)}mm; 
                                    height: ${secHtml(this.textArea.height)}mm;">
                            
                            <!-- Manijas de redimensionamiento -->
                            <div class="resize-handle resize-nw"></div>
                            <div class="resize-handle resize-ne"></div>
                            <div class="resize-handle resize-sw"></div>
                            <div class="resize-handle resize-se"></div>
                            
                            <div class="text-area-label">
                                <i class="fas fa-arrows-alt me-1"></i> Área de texto
                            </div>
                        </div>
                        
                        <!-- Vista previa del texto -->
                        <div class="text-preview" id="textPreview"
                             style="left: ${this.textArea.x + 5}mm; 
                                    top: ${this.textArea.y + 5}mm;
                                    width: ${this.textArea.width - 10}mm; 
                                    height: ${this.textArea.height - 10}mm;">
                            ${this.renderTextPreview()}
                        </div>
                    </div>
                </div>
                
                <!-- Controles de zoom -->
                <div class="zoom-controls">
                    <button class="btn" id="btnZoomOut" title="Alejar">
                        <i class="fas fa-search-minus"></i>
                    </button>
                    <button class="btn" id="btnZoomReset" title="Tamaño real">
                        100%
                    </button>
                    <button class="btn" id="btnZoomIn" title="Acercar">
                        <i class="fas fa-search-plus"></i>
                    </button>
                </div>
                
                <!-- Indicador de tamaño -->
                <div class="page-size-indicator">
                    <i class="fas fa-expand-alt me-1"></i>
                    210 × 297 mm (A4)
                </div>
            </div>
        </div>
    </div>

    <script>
        // Scripts serán inyectados después
    </script>
</body>
</html>
            `;
        }

        setupFullscreenEditor() {
            if (!this.editorWindow) return;

            const doc = this.editorWindow.document;
            const win = this.editorWindow;

            // Guardar referencia al generador en la ventana
            win.pdfGenerator = this;

            // Inyectar scripts CORREGIDOS
            const script = doc.createElement('script');
            script.textContent = `
                (function() {
                    'use strict';
                    
                    const generator = window.pdfGenerator;
                    if (!generator) {
                        console.error('Generador no disponible');
                        return;
                    }
                    
                    // Función para convertir hex a RGB
                    function hexToRgb(hex) {
                        hex = hex.replace('#', '');
                        
                        if (hex.length === 3) {
                            hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
                        }
                        
                        const r = parseInt(hex.substring(0, 2), 16);
                        const g = parseInt(hex.substring(2, 4), 16);
                        const b = parseInt(hex.substring(4, 6), 16);
                        
                        return [r, g, b];
                    }
                    
                    // Inicializar controles
                    const fontSizeInput = document.getElementById('fontSize');
                    const fontSizeValue = document.getElementById('fontSizeValue');
                    
                    if (fontSizeInput && fontSizeValue) {
                        fontSizeInput.value = generator.fontSize;
                        fontSizeValue.textContent = generator.fontSize;
                        
                        fontSizeInput.addEventListener('input', (e) => {
                            generator.fontSize = parseFloat(e.target.value);
                            fontSizeValue.textContent = generator.fontSize;
                            generator.updateEditorPreview();
                        });
                    }
                    
                    // Familia de fuente
                    const fontFamilySelect = document.getElementById('fontFamily');
                    if (fontFamilySelect) {
                        fontFamilySelect.value = generator.fontFamily;
                        fontFamilySelect.addEventListener('change', (e) => {
                            generator.fontFamily = e.target.value;
                            generator.updateEditorPreview();
                        });
                    }
                    
                    // Espaciado entre líneas
                    const lineHeightInput = document.getElementById('lineHeight');
                    const lineHeightValue = document.getElementById('lineHeightValue');
                    
                    if (lineHeightInput && lineHeightValue) {
                        lineHeightInput.value = generator.lineHeight;
                        lineHeightValue.textContent = generator.lineHeight;
                        
                        lineHeightInput.addEventListener('input', (e) => {
                            generator.lineHeight = parseFloat(e.target.value);
                            lineHeightValue.textContent = generator.lineHeight;
                            generator.updateEditorPreview();
                        });
                    }
                    
                    // Configurar controles de color
                    const setupColorControl = (inputId, previewId, propertyName) => {
                        const input = document.getElementById(inputId);
                        const preview = document.getElementById(previewId);
                        
                        if (input && preview) {
                            input.value = generator[propertyName];
                            preview.style.backgroundColor = generator[propertyName];
                            
                            input.addEventListener('input', (e) => {
                                generator[propertyName] = e.target.value;
                                preview.style.backgroundColor = e.target.value;
                                generator.updateEditorPreview();
                            });
                        }
                    };
                    
                    setupColorControl('textColor', 'textColorPreview', 'textColor');
                    setupColorControl('headerColor', 'headerColorPreview', 'headerColor');
                    setupColorControl('priceColor', 'priceColorPreview', 'priceColor');
                    
                    // Separación texto-precio
                    const priceSpacingInput = document.getElementById('priceSpacing');
                    const priceSpacingValue = document.getElementById('priceSpacingValue');
                    
                    if (priceSpacingInput && priceSpacingValue) {
                        priceSpacingInput.value = generator.priceSpacing;
                        priceSpacingValue.textContent = generator.priceSpacing + 'mm';
                        
                        priceSpacingInput.addEventListener('input', (e) => {
                            generator.priceSpacing = parseInt(e.target.value);
                            priceSpacingValue.textContent = generator.priceSpacing + 'mm';
                            generator.updateEditorPreview();
                        });
                    }
                    
                    // Opciones
                    const showCategoryHeaders = document.getElementById('showCategoryHeaders');
                    const includePrices = document.getElementById('includePrices');
                    
                    if (showCategoryHeaders) {
                        showCategoryHeaders.checked = generator.showCategoryHeaders;
                        showCategoryHeaders.addEventListener('change', (e) => {
                            generator.showCategoryHeaders = e.target.checked;
                            generator.updateEditorPreview();
                        });
                    }
                    
                    if (includePrices) {
                        includePrices.checked = generator.includePrices;
                        includePrices.addEventListener('change', (e) => {
                            generator.includePrices = e.target.checked;
                            generator.updateEditorPreview();
                        });
                    }
                    
                    // Fondo
                    const backgroundUpload = document.getElementById('backgroundUpload');
                    const btnClearBackground = document.getElementById('btnClearBackground');
                    const btnTestTextArea = document.getElementById('btnTestTextArea');
                    const backgroundImage = document.getElementById('backgroundImage');
                    
                    if (backgroundUpload) {
                        backgroundUpload.addEventListener('change', (e) => {
                            const file = e.target.files[0];
                            if (!file) return;
                            
                            if (!file.type.match('image.*')) {
                                alert('Selecciona una imagen válida (PNG, JPG, JPEG)');
                                return;
                            }
                            
                            if (file.size > 5 * 1024 * 1024) {
                                alert('La imagen es demasiado grande. Máximo 5MB');
                                return;
                            }
                            
                            const reader = new FileReader();
                            reader.onload = (event) => {
                                generator.backgroundImage = event.target.result;
                                if (backgroundImage) {
                                    backgroundImage.src = generator.backgroundImage;
                                    backgroundImage.style.display = 'block';
                                }
                                generator.updateEditorPreview();
                            };
                            reader.onerror = () => {
                                alert('Error al leer la imagen');
                            };
                            reader.readAsDataURL(file);
                        });
                    }
                    
                    if (btnClearBackground) {
                        btnClearBackground.addEventListener('click', () => {
                            generator.backgroundImage = null;
                            if (backgroundImage) {
                                backgroundImage.src = '';
                                backgroundImage.style.display = 'none';
                            }
                            if (backgroundUpload) {
                                backgroundUpload.value = '';
                            }
                            generator.updateEditorPreview();
                        });
                    }
                    
                    if (btnTestTextArea) {
                        btnTestTextArea.addEventListener('click', () => {
                            generator.textArea = { x: 25, y: 25, width: 160, height: 247 };
                            generator.updateEditorPreview();
                        });
                    }
                    
                    // Zoom
                    const btnZoomOut = document.getElementById('btnZoomOut');
                    const btnZoomReset = document.getElementById('btnZoomReset');
                    const btnZoomIn = document.getElementById('btnZoomIn');
                    const pagePreviewContainer = document.getElementById('pagePreviewContainer');
                    
                    if (btnZoomOut && pagePreviewContainer) {
                        btnZoomOut.addEventListener('click', () => {
                            generator.pageScale = Math.max(0.3, generator.pageScale - 0.1);
                            pagePreviewContainer.style.transform = 'scale(' + generator.pageScale + ')';
                        });
                    }
                    
                    if (btnZoomReset && pagePreviewContainer) {
                        btnZoomReset.addEventListener('click', () => {
                            generator.pageScale = 0.8;
                            pagePreviewContainer.style.transform = 'scale(' + generator.pageScale + ')';
                        });
                    }
                    
                    if (btnZoomIn && pagePreviewContainer) {
                        btnZoomIn.addEventListener('click', () => {
                            generator.pageScale = Math.min(1.5, generator.pageScale + 0.1);
                            pagePreviewContainer.style.transform = 'scale(' + generator.pageScale + ')';
                        });
                    }
                    
                    // Botones de acción
                    const btnGeneratePDF = document.getElementById('btnGeneratePDF');
                    const btnCloseEditor = document.getElementById('btnCloseEditor');
                    
                    if (btnGeneratePDF) {
                        btnGeneratePDF.addEventListener('click', () => {
                            generator.generateCompactPDF();
                        });
                    }
                    
                    if (btnCloseEditor) {
                        btnCloseEditor.addEventListener('click', () => {
                            if (generator.editorWindow && !generator.editorWindow.closed) {
                                generator.editorWindow.close();
                                generator.editorWindow = null;
                            }
                        });
                    }
                    
                    // Actualizar contador
                    const previewProductCount = document.getElementById('previewProductCount');
                    if (previewProductCount) {
                        previewProductCount.textContent = generator.selectedProducts.length;
                    }
                    
                    // Configurar interacción del área de texto
                    const textAreaOverlay = document.getElementById('textAreaOverlay');
                    if (textAreaOverlay) {
                        let startX, startY, startLeft, startTop, startWidth, startHeight;
                        let isResizing = false;
                        let resizeCorner = '';
                        
                        const getStyleValue = (element, property) => {
                            const value = element.style[property];
                            return parseFloat(value) || 0;
                        };
                        
                        const updateTextAreaPosition = (left, top, width, height) => {
                            const minWidth = 30;
                            const minHeight = 30;
                            const maxWidth = 200;
                            const maxHeight = 287;
                            
                            left = Math.max(0, Math.min(210 - minWidth, left));
                            top = Math.max(0, Math.min(297 - minHeight, top));
                            width = Math.max(minWidth, Math.min(maxWidth, width));
                            height = Math.max(minHeight, Math.min(maxHeight, height));
                            
                            textAreaOverlay.style.left = left + 'mm';
                            textAreaOverlay.style.top = top + 'mm';
                            textAreaOverlay.style.width = width + 'mm';
                            textAreaOverlay.style.height = height + 'mm';
                            
                            generator.textArea.x = left;
                            generator.textArea.y = top;
                            generator.textArea.width = width;
                            generator.textArea.height = height;
                            
                            generator.updateEditorPreview();
                        };
                        
                        textAreaOverlay.addEventListener('mousedown', (e) => {
                            const rect = textAreaOverlay.getBoundingClientRect();
                            startX = e.clientX;
                            startY = e.clientY;
                            startLeft = getStyleValue(textAreaOverlay, 'left');
                            startTop = getStyleValue(textAreaOverlay, 'top');
                            startWidth = getStyleValue(textAreaOverlay, 'width');
                            startHeight = getStyleValue(textAreaOverlay, 'height');
                            
                            const handle = e.target.closest('.resize-handle');
                            if (handle) {
                                isResizing = true;
                                resizeCorner = handle.className.split(' ')[1].replace('resize-', '');
                            } else {
                                generator.isDragging = true;
                            }
                            
                            e.preventDefault();
                            e.stopPropagation();
                        });
                        
                        document.addEventListener('mousemove', (e) => {
                            if (!generator.isDragging && !isResizing) return;
                            
                            const dx = e.clientX - startX;
                            const dy = e.clientY - startY;
                            const scaleFactor = 1 / generator.pageScale;
                            
                            if (generator.isDragging) {
                                const newLeft = startLeft + (dx / scaleFactor);
                                const newTop = startTop + (dy / scaleFactor);
                                updateTextAreaPosition(newLeft, newTop, startWidth, startHeight);
                            } else if (isResizing) {
                                let newLeft = startLeft;
                                let newTop = startTop;
                                let newWidth = startWidth;
                                let newHeight = startHeight;
                                
                                const scaledDx = dx / scaleFactor;
                                const scaledDy = dy / scaleFactor;
                                
                                switch(resizeCorner) {
                                    case 'se':
                                        newWidth = startWidth + scaledDx;
                                        newHeight = startHeight + scaledDy;
                                        break;
                                    case 'sw':
                                        newLeft = startLeft + scaledDx;
                                        newWidth = startWidth - scaledDx;
                                        newHeight = startHeight + scaledDy;
                                        break;
                                    case 'ne':
                                        newTop = startTop + scaledDy;
                                        newWidth = startWidth + scaledDx;
                                        newHeight = startHeight - scaledDy;
                                        break;
                                    case 'nw':
                                        newLeft = startLeft + scaledDx;
                                        newTop = startTop + scaledDy;
                                        newWidth = startWidth - scaledDx;
                                        newHeight = startHeight - scaledDy;
                                        break;
                                }
                                
                                updateTextAreaPosition(newLeft, newTop, newWidth, newHeight);
                            }
                        });
                        
                        document.addEventListener('mouseup', () => {
                            generator.isDragging = false;
                            isResizing = false;
                            resizeCorner = '';
                        });
                        
                        textAreaOverlay.addEventListener('dragstart', (e) => {
                            e.preventDefault();
                        });
                    }
                    
                    // Actualizar vista previa inicial
                    setTimeout(() => {
                        generator.updateEditorPreview();
                        console.log('✅ Editor inicializado correctamente');
                    }, 100);
                })();
            `;
            doc.body.appendChild(script);
        }

        updateEditorPreview() {
            if (!this.editorWindow) return;
            
            const doc = this.editorWindow.document;
            const textPreview = doc.getElementById('textPreview');
            const textAreaOverlay = doc.getElementById('textAreaOverlay');
            
            if (!textPreview || !textAreaOverlay) return;
            
            // Actualizar posición del área de texto
            textAreaOverlay.style.left = this.textArea.x + 'mm';
            textAreaOverlay.style.top = this.textArea.y + 'mm';
            textAreaOverlay.style.width = this.textArea.width + 'mm';
            textAreaOverlay.style.height = this.textArea.height + 'mm';
            
            // Actualizar posición y tamaño del texto
            const padding = 5;
            textPreview.style.left = (this.textArea.x + padding) + 'mm';
            textPreview.style.top = (this.textArea.y + padding) + 'mm';
            textPreview.style.width = (this.textArea.width - (padding * 2)) + 'mm';
            textPreview.style.height = (this.textArea.height - (padding * 2)) + 'mm';
            
            // Actualizar estilos de texto base
            textPreview.style.fontFamily = this.getFontFamily(this.fontFamily);
            textPreview.style.fontSize = this.fontSize + 'px';
            textPreview.style.color = this.textColor;
            textPreview.style.lineHeight = this.lineHeight + 'mm';
            
            // Actualizar contenido
            textPreview.innerHTML = this.renderTextPreview();
        }

        renderTextPreview() {
            if (this.selectedProducts.length === 0) {
                return '<div class="text-muted text-center">No hay productos seleccionados</div>';
            }

            const productsByCategory = this.groupSelectedProductsByCategory();
            let html = '';

            Object.keys(productsByCategory).forEach(category => {
                if (this.showCategoryHeaders) {
                    html += `<div class="category-header-preview" style="margin-bottom: ${secHtml(this.lineHeight)}mm; color: ${secHtml(this.headerColor)}; font-weight: bold; font-size: ${parseFloat(this.fontSize) + 1}px;">${secHtml(category)}</div>`;
                }
                
                productsByCategory[category].forEach(product => {
                    const price = (product.price || 0).toFixed(2);
                    const maxNameWidth = `calc(100% - ${this.priceSpacing}mm - 10px)`;
                    
                    html += `
                        <div class="product-item-preview" style="position: relative; min-height: ${secHtml(this.lineHeight)}mm; margin-bottom: 1px;">
                            <div class="product-name-preview" style="position: absolute; left: 0; width: ${secHtml(maxNameWidth)}; word-wrap: break-word; font-size: ${secHtml(this.fontSize)}px; line-height: ${secHtml(this.lineHeight)}mm;">
                                ${secHtml(product.name)}
                            </div>
                    `;
                    
                    if (this.includePrices) {
                        html += `<div class="product-price-preview" style="position: absolute; right: 0; width: ${secHtml(this.priceSpacing)}mm; text-align: right; font-weight: bold; font-size: ${secHtml(this.fontSize)}px; line-height: ${secHtml(this.lineHeight)}mm; color: ${secHtml(this.priceColor)};">$${secHtml(price)}</div>`;
                    }
                    
                    html += `</div>`;
                });
                
                html += `<div style="margin-bottom: ${this.lineHeight/2}mm;"></div>`;
            });

            return html;
        }

        getFontFamily(font) {
            const fontMap = {
                'helvetica': "'Helvetica Neue', Helvetica, Arial, sans-serif",
                'times': "'Times New Roman', Times, serif",
                'courier': "'Courier New', Courier, monospace"
            };
            return fontMap[font] || fontMap.helvetica;
        }

        // =============================================
        // GENERACIÓN DE PDF - CORREGIDA
        // =============================================

        async generateCompactPDF() {
            console.log('🔄 Generando PDF compacto...');
            
            if (this.selectedProducts.length === 0) {
                this.showNotification('Debes seleccionar al menos un producto', 'warning');
                return;
            }

            // Cerrar ventana del editor si está abierta
            if (this.editorWindow && !this.editorWindow.closed) {
                this.editorWindow.close();
                this.editorWindow = null;
            }

            // Mostrar estado de carga
            this.showLoadingState('Generando PDF...');

            try {
                if (!window.jspdf || !window.jspdf.jsPDF) {
                    throw new Error('La biblioteca jsPDF no está cargada. Recarga la página.');
                }
                
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF({
                    orientation: 'portrait',
                    unit: 'mm',
                    format: 'a4'
                });

                // Configurar fuente
                doc.setFont(this.fontFamily);

                // Agregar fondo si existe
                if (this.backgroundImage) {
                    try {
                        doc.addImage(this.backgroundImage, 'PNG', 0, 0, 210, 297);
                        console.log('✅ Imagen de fondo agregada');
                    } catch (error) {
                        console.warn('⚠️ No se pudo agregar la imagen de fondo:', error);
                    }
                }

                // Agrupar productos por categoría
                const productsByCategory = this.groupSelectedProductsByCategory();

                // Configurar posición inicial
                let y = this.textArea.y + 5;
                const x = this.textArea.x + 5;
                const maxWidth = this.textArea.width - 10;

                // Convertir colores hexadecimales a RGB
                const textRGB = this.hexToRgb(this.textColor);
                const headerRGB = this.hexToRgb(this.headerColor);
                const priceRGB = this.hexToRgb(this.priceColor);

                // Agregar cada categoría
                Object.keys(productsByCategory).forEach((category) => {
                    // Verificar si hay espacio suficiente en la página
                    if (y > this.textArea.y + this.textArea.height - 15) {
                        return;
                    }

                    // Encabezado de categoría
                    if (this.showCategoryHeaders) {
                        doc.setFontSize(this.fontSize + 1);
                        doc.setTextColor(headerRGB[0], headerRGB[1], headerRGB[2]);
                        doc.text(category, x, y);
                        y += this.lineHeight + 2;
                    }

                    // Productos de la categoría
                    productsByCategory[category].forEach((product) => {
                        // Verificar espacio
                        if (y > this.textArea.y + this.textArea.height - 10) {
                            return;
                        }

                        // Nombre del producto
                        doc.setFontSize(this.fontSize);
                        doc.setTextColor(textRGB[0], textRGB[1], textRGB[2]);
                        
                        const productName = product.name;
                        const productPrice = this.includePrices ? `$${(product.price || 0).toFixed(2)}` : '';
                        
                        // Calcular ancho disponible para el nombre del producto
                        // Restamos el espacio para el precio más un margen de 5mm
                        const priceWidth = this.includePrices ? doc.getTextWidth(productPrice) : 0;
                        const availableWidth = maxWidth - this.priceSpacing - 5;
                        
                        // Dividir el nombre en líneas si es muy largo
                        const nameLines = doc.splitTextToSize(productName, availableWidth);
                        
                        // Dibujar primera línea del nombre
                        doc.text(nameLines[0], x, y);
                        
                        // Dibujar precio (alineado a la derecha)
                        if (this.includePrices && productPrice) {
                            doc.setTextColor(priceRGB[0], priceRGB[1], priceRGB[2]);
                            const priceX = x + maxWidth - priceWidth;
                            doc.text(productPrice, priceX, y);
                            doc.setTextColor(textRGB[0], textRGB[1], textRGB[2]);
                        }
                        
                        // Si hay más líneas, dibujarlas debajo (sin precio)
                        if (nameLines.length > 1) {
                            for (let i = 1; i < nameLines.length; i++) {
                                y += this.lineHeight;
                                if (y > this.textArea.y + this.textArea.height - 10) {
                                    break;
                                }
                                doc.text(nameLines[i], x, y);
                            }
                        }
                        
                        y += this.lineHeight + 1; // Espacio entre productos
                    });

                    y += 3; // Espacio extra entre categorías
                });

                // Descargar PDF
                const fileName = `menu-${new Date().toISOString().slice(0, 10)}.pdf`;
                doc.save(fileName);

                this.hideLoadingState();
                this.showNotification('PDF generado exitosamente', 'success');

            } catch (error) {
                console.error('❌ Error generando PDF:', error);
                this.hideLoadingState();
                this.showNotification('Error al generar PDF: ' + error.message, 'error');
            }
        }

        groupSelectedProductsByCategory() {
            const grouped = {};
            
            this.selectedProducts.forEach(product => {
                const category = product.category_name || product.category || 'Sin categoría';
                if (!grouped[category]) {
                    grouped[category] = [];
                }
                grouped[category].push(product);
            });
            
            return grouped;
        }

        hexToRgb(hex) {
            hex = hex.replace('#', '');
            
            if (hex.length === 3) {
                hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
            }
            
            const r = parseInt(hex.substring(0, 2), 16);
            const g = parseInt(hex.substring(2, 4), 16);
            const b = parseInt(hex.substring(4, 6), 16);
            
            return [r, g, b];
        }

        // =============================================
        // UTILIDADES
        // =============================================

        renderErrorState(message) {
            return `
                <div class="text-center p-5">
                    <div class="alert alert-warning">
                        <i class="fas fa-exclamation-triangle fa-2x mb-3"></i>
                        <h5>${secHtml(message)}</h5>
                        <p class="mb-0">Por favor, agrega productos primero.</p>
                    </div>
                </div>
            `;
        }

        showLoadingState(message = 'Procesando...') {
            this.hideLoadingState();
            
            const loadingDiv = document.createElement('div');
            loadingDiv.className = 'pdf-loading-overlay';
            loadingDiv.innerHTML = `
                <div class="pdf-loading-content">
                    <div class="spinner-border text-primary" style="width: 3rem; height: 3rem;"></div>
                    <p class="mt-3 fs-5">${secHtml(message)}</p>
                </div>
            `;
            
            Object.assign(loadingDiv.style, {
                position: 'fixed',
                top: '0',
                left: '0',
                width: '100%',
                height: '100%',
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: '99999',
                color: 'white'
            });
            
            document.body.appendChild(loadingDiv);
            document.body.style.overflow = 'hidden';
        }

        hideLoadingState() {
            const loadingOverlay = document.querySelector('.pdf-loading-overlay');
            if (loadingOverlay) loadingOverlay.remove();
            document.body.style.overflow = '';
        }

        showNotification(message, type = 'info') {
            if (typeof window.showNotification === 'function') {
                window.showNotification(message, type);
                return;
            }
            
            // Fallback simple
            alert(`${type.toUpperCase()}: ${message}`);
        }

        showError(message) {
            this.showNotification(message, 'error');
        }
    }

    // Exportar la clase
    window.PDFGenerator = PDFGenerator;
    console.log('✅ PDFGenerator Pro registrado globalmente');

})();
