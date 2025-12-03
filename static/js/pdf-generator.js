// static/js/pdf-generator.js - Generador de PDF personalizado para menú - VERSIÓN COMPACTA Y MEJORADA

// Usar una IIFE para evitar conflictos
(function() {
    'use strict';

    console.log('📄 Inicializando PDFGenerator Compacto...');

    // Verificar si PDFGenerator ya está definido
    if (window.PDFGenerator && typeof window.PDFGenerator === 'function') {
        console.warn('⚠️ PDFGenerator ya está definido. Usando la instancia existente.');
        return;
    }

    class PDFGenerator {
        constructor() {
            console.log('✅ PDFGenerator Compacto instanciado');
            this.selectedProducts = [];
            this.backgroundImage = null;
            this.textArea = { x: 0, y: 0, width: 210, height: 297 }; // Área de texto en mm (A4 por defecto)
            this.fontSize = 10;
            this.textColor = '#000000';
            this.headerColor = '#26658C';
            this.priceColor = '#28a745';
            this.fontFamily = 'helvetica'; // helvetica, times, courier
            this.lineHeight = 4; // mm entre líneas
            this.includePrices = true;
            this.showCategoryHeaders = true;
            this.isDragging = false;
            this.dragStart = { x: 0, y: 0 };
        }

        // =============================================
        // MÉTODO PRINCIPAL - Inicializar selector
        // =============================================

        initializeProductSelector() {
            console.log('📋 Inicializando selector de productos compacto...');
            
            const modalContent = document.getElementById('pdfSelectionModalContent');
            if (!modalContent) {
                console.error('❌ No se encontró el contenedor del modal de selección');
                this.showNotification('Error: No se pudo cargar el selector de productos', 'error');
                return;
            }

            try {
                // Verificar si hay productos disponibles
                if (!window.currentProducts || window.currentProducts.length === 0) {
                    modalContent.innerHTML = this.renderErrorState('No hay productos disponibles');
                    return;
                }

                this.renderProductSelector();
                
            } catch (error) {
                console.error('❌ Error inicializando selector:', error);
                this.showError('Error al cargar productos para PDF');
            }
        }

        renderProductSelector() {
            const modalContent = document.getElementById('pdfSelectionModalContent');
            if (!modalContent) return;

            // Agrupar productos por categoría
            const productsByCategory = this.groupProductsByCategory();
            
            if (Object.keys(productsByCategory).length === 0) {
                modalContent.innerHTML = this.renderErrorState('No hay productos para mostrar');
                return;
            }
            
            let html = `
                <div class="pdf-selection-compact">
                    <div class="selection-header mb-3">
                        <h6 class="mb-2">Selecciona los productos que quieres incluir:</h6>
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

            // Recorrer cada categoría
            Object.keys(productsByCategory).forEach(category => {
                const products = productsByCategory[category];
                
                html += `
                    <div class="category-section-compact mb-3">
                        <div class="category-header-compact bg-light p-2 rounded mb-2">
                            <div class="form-check mb-0">
                                <input class="form-check-input category-checkbox" 
                                       type="checkbox" 
                                       id="category-${category.replace(/\s+/g, '-')}"
                                       data-category="${category}">
                                <label class="form-check-label fw-bold" for="category-${category.replace(/\s+/g, '-')}">
                                    ${category} <span class="badge bg-secondary ms-2">${products.length}</span>
                                </label>
                            </div>
                        </div>
                        <div class="row g-1">
                `;

                // Mostrar productos de esta categoría
                products.forEach(product => {
                    const productId = product.id;
                    const isAvailable = product.stock > 0;
                    
                    html += `
                        <div class="col-6 col-md-4">
                            <div class="product-item-compact border rounded p-2 h-100 ${!isAvailable ? 'opacity-50' : ''}">
                                <div class="form-check mb-1">
                                    <input class="form-check-input product-checkbox" 
                                           type="checkbox" 
                                           value="${productId}"
                                           id="product-${productId}"
                                           data-category="${category}"
                                           ${isAvailable ? '' : 'disabled'}>
                                    <label class="form-check-label w-100" for="product-${productId}">
                                        <div class="product-info-compact">
                                            <div class="product-name small fw-bold mb-1">${product.name}</div>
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

        // =============================================
        // SELECCIÓN DE PRODUCTOS
        // =============================================

        setupSelectionEvents() {
            // Botón seleccionar todos
            const btnSelectAll = document.getElementById('btnSelectAll');
            if (btnSelectAll) {
                btnSelectAll.addEventListener('click', () => this.selectAllProducts());
            }
            
            // Botón deseleccionar todos
            const btnDeselectAll = document.getElementById('btnDeselectAll');
            if (btnDeselectAll) {
                btnDeselectAll.addEventListener('click', () => this.deselectAllProducts());
            }
            
            // Checkboxes de productos
            document.querySelectorAll('.product-checkbox').forEach(checkbox => {
                checkbox.addEventListener('change', () => {
                    this.updateSelectedProducts();
                    this.updateSelectionSummary();
                });
            });
            
            // Checkboxes de categorías
            document.querySelectorAll('.category-checkbox').forEach(checkbox => {
                checkbox.addEventListener('change', (e) => {
                    const category = e.target.dataset.category;
                    this.toggleCategory(category, e.target.checked);
                });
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
            
            // Actualizar checkbox de categoría
            const categoryCheckbox = document.querySelector(`.category-checkbox[data-category="${categoryName}"]`);
            if (categoryCheckbox) {
                categoryCheckbox.checked = select;
            }
            
            this.updateSelectedProducts();
            this.updateSelectionSummary();
        }

        updateSelectionSummary() {
            const selectedCount = this.selectedProducts.length;
            
            // Contar categorías únicas seleccionadas
            const uniqueCategories = new Set();
            this.selectedProducts.forEach(product => {
                const category = product.category_name || product.category || 'Sin categoría';
                uniqueCategories.add(category);
            });
            
            // Calcular precio total
            const totalPrice = this.selectedProducts.reduce((sum, product) => {
                return sum + (product.price || 0);
            }, 0);
            
            // Actualizar UI
            const selectedCountElem = document.getElementById('selectedCount');
            const selectedCategoriesElem = document.getElementById('selectedCategories');
            const totalPriceElem = document.getElementById('totalPrice');
            
            if (selectedCountElem) selectedCountElem.textContent = selectedCount;
            if (selectedCategoriesElem) selectedCategoriesElem.textContent = uniqueCategories.size;
            if (totalPriceElem) totalPriceElem.textContent = `$${totalPrice.toFixed(2)}`;
        }

        // =============================================
        // CONFIGURACIÓN DE PDF - Pantalla completa
        // =============================================

        showPDFConfiguration() {
            console.log('🎨 Mostrando configuración de PDF en pantalla completa...');
            
            // Validar que hay productos seleccionados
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

            // Mostrar modal de configuración en pantalla completa
            const configModal = document.getElementById('pdfConfigModal');
            if (configModal) {
                // Hacer pantalla completa
                configModal.classList.add('modal-fullscreen');
                
                const modalInstance = new bootstrap.Modal(configModal);
                this.renderFullscreenConfiguration();
                modalInstance.show();
            }
        }

        renderFullscreenConfiguration() {
            const modalContent = document.getElementById('pdfConfigModalContent');
            if (!modalContent) return;

            modalContent.innerHTML = `
                <div class="pdf-config-fullscreen">
                    <div class="row g-0 h-100">
                        <!-- Panel izquierdo: Configuración -->
                        <div class="col-md-4 border-end" style="height: 100vh; overflow-y: auto;">
                            <div class="p-3">
                                <h4 class="mb-4">
                                    <i class="fas fa-cogs me-2"></i>Configuración del PDF
                                </h4>
                                
                                <!-- Opciones de texto -->
                                <div class="config-group mb-4">
                                    <h6 class="mb-3">Texto y Fuente</h6>
                                    
                                    <div class="mb-3">
                                        <label class="form-label">Fuente:</label>
                                        <select class="form-select" id="fontFamily">
                                            <option value="helvetica">Helvetica</option>
                                            <option value="times">Times New Roman</option>
                                            <option value="courier">Courier</option>
                                        </select>
                                    </div>
                                    
                                    <div class="mb-3">
                                        <label class="form-label">Tamaño de fuente: <span id="fontSizeValue">10</span>px</label>
                                        <input type="range" class="form-range" id="fontSize" min="8" max="16" value="10">
                                    </div>
                                    
                                    <div class="mb-3">
                                        <label class="form-label">Espaciado entre líneas: <span id="lineHeightValue">4</span>mm</label>
                                        <input type="range" class="form-range" id="lineHeight" min="2" max="8" value="4">
                                    </div>
                                </div>
                                
                                <!-- Colores -->
                                <div class="config-group mb-4">
                                    <h6 class="mb-3">Colores</h6>
                                    
                                    <div class="row g-2">
                                        <div class="col-6">
                                            <label class="form-label small">Texto normal</label>
                                            <input type="color" class="form-control form-control-color" id="textColor" value="#000000">
                                        </div>
                                        <div class="col-6">
                                            <label class="form-label small">Encabezados</label>
                                            <input type="color" class="form-control form-control-color" id="headerColor" value="#26658C">
                                        </div>
                                        <div class="col-6">
                                            <label class="form-label small">Precios</label>
                                            <input type="color" class="form-control form-control-color" id="priceColor" value="#28a745">
                                        </div>
                                    </div>
                                </div>
                                
                                <!-- Opciones -->
                                <div class="config-group mb-4">
                                    <h6 class="mb-3">Opciones</h6>
                                    
                                    <div class="form-check mb-2">
                                        <input class="form-check-input" type="checkbox" id="showCategoryHeaders" checked>
                                        <label class="form-check-label" for="showCategoryHeaders">
                                            Mostrar categorías
                                        </label>
                                    </div>
                                    
                                    <div class="form-check mb-2">
                                        <input class="form-check-input" type="checkbox" id="includePrices" checked>
                                        <label class="form-check-label" for="includePrices">
                                            Mostrar precios
                                        </label>
                                    </div>
                                </div>
                                
                                <!-- Fondo -->
                                <div class="config-group mb-4">
                                    <h6 class="mb-3">Fondo</h6>
                                    
                                    <div class="mb-3">
                                        <label class="form-label">Subir imagen de fondo:</label>
                                        <input type="file" class="form-control" id="backgroundUpload" accept="image/*">
                                        <div class="form-text small">PNG o JPG. Tamaño recomendado: A4 (210×297mm)</div>
                                    </div>
                                    
                                    <div id="backgroundControls" style="display: none;">
                                        <div class="mb-3">
                                            <label class="form-label">Posición del área de texto:</label>
                                            <div class="d-flex gap-2 flex-wrap">
                                                <button type="button" class="btn btn-sm btn-outline-secondary" data-position="top-left">
                                                    <i class="fas fa-arrow-up-left"></i> Superior Izquierda
                                                </button>
                                                <button type="button" class="btn btn-sm btn-outline-secondary" data-position="top-center">
                                                    <i class="fas fa-arrow-up"></i> Superior Centro
                                                </button>
                                                <button type="button" class="btn btn-sm btn-outline-secondary" data-position="top-right">
                                                    <i class="fas fa-arrow-up-right"></i> Superior Derecha
                                                </button>
                                                <button type="button" class="btn btn-sm btn-outline-secondary" data-position="center">
                                                    <i class="fas fa-dot-circle"></i> Centro
                                                </button>
                                            </div>
                                        </div>
                                        
                                        <div class="alert alert-info small">
                                            <i class="fas fa-info-circle"></i> Arrastra el rectángulo azul en la vista previa para ajustar el área de texto
                                        </div>
                                    </div>
                                </div>
                                
                                <!-- Resumen -->
                                <div class="config-group">
                                    <div class="alert alert-light">
                                        <h6 class="mb-2">Resumen</h6>
                                        <p class="mb-1 small">Productos seleccionados: <strong>${this.selectedProducts.length}</strong></p>
                                        <p class="mb-0 small">Vista previa actualizada en tiempo real</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <!-- Panel derecho: Vista previa del fondo -->
                        <div class="col-md-8 bg-dark" style="height: 100vh; overflow: hidden;">
                            <div class="position-relative h-100">
                                <!-- Vista previa de fondo -->
                                <div id="backgroundPreviewContainer" class="position-relative w-100 h-100 overflow-auto">
                                    <div class="position-absolute top-50 start-50 translate-middle bg-white shadow-lg" 
                                         style="width: 210mm; height: 297mm; max-width: 90%; max-height: 90%;">
                                        
                                        <!-- Imagen de fondo -->
                                        <div id="backgroundImageContainer" class="w-100 h-100 position-relative">
                                            <img id="backgroundPreviewImage" src="" alt="Vista previa" 
                                                 class="w-100 h-100 object-fit-contain" style="background: #f8f9fa;">
                                            
                                            <!-- Área de texto (rectángulo arrastrable) -->
                                            <div id="textAreaOverlay" 
                                                 class="position-absolute border-2 border-primary"
                                                 style="
                                                    left: 20mm; 
                                                    top: 20mm; 
                                                    width: 170mm; 
                                                    height: 257mm;
                                                    cursor: move;
                                                    border-style: dashed !important;
                                                    opacity: 0.7;
                                                    background: rgba(38, 101, 140, 0.1);
                                                 ">
                                                <div class="position-absolute top-0 start-100 translate-middle mt-1 ms-1">
                                                    <span class="badge bg-primary">
                                                        <i class="fas fa-arrows-alt"></i> Área de texto
                                                    </span>
                                                </div>
                                                
                                                <!-- Manijas para redimensionar -->
                                                <div class="position-absolute top-0 start-0 translate-middle" style="cursor: nw-resize;">
                                                    <div class="bg-primary rounded-circle" style="width: 12px; height: 12px;"></div>
                                                </div>
                                                <div class="position-absolute top-0 end-0 translate-middle" style="cursor: ne-resize;">
                                                    <div class="bg-primary rounded-circle" style="width: 12px; height: 12px;"></div>
                                                </div>
                                                <div class="position-absolute bottom-0 start-0 translate-middle" style="cursor: sw-resize;">
                                                    <div class="bg-primary rounded-circle" style="width: 12px; height: 12px;"></div>
                                                </div>
                                                <div class="position-absolute bottom-0 end-0 translate-middle" style="cursor: se-resize;">
                                                    <div class="bg-primary rounded-circle" style="width: 12px; height: 12px;"></div>
                                                </div>
                                            </div>
                                            
                                            <!-- Vista previa del texto -->
                                            <div id="textPreview" class="position-absolute"
                                                 style="
                                                    left: 25mm; 
                                                    top: 25mm; 
                                                    width: 160mm; 
                                                    height: 247mm;
                                                    pointer-events: none;
                                                    font-family: 'Helvetica', sans-serif;
                                                    font-size: 10px;
                                                    color: #000000;
                                                    line-height: 1.2;
                                                    overflow: hidden;
                                                 ">
                                                ${this.renderTextPreview()}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                
                                <!-- Controles de zoom -->
                                <div class="position-absolute bottom-0 end-0 m-3">
                                    <div class="btn-group shadow">
                                        <button type="button" class="btn btn-light" id="zoomOut">
                                            <i class="fas fa-search-minus"></i>
                                        </button>
                                        <button type="button" class="btn btn-light" id="zoomReset">
                                            100%
                                        </button>
                                        <button type="button" class="btn btn-light" id="zoomIn">
                                            <i class="fas fa-search-plus"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Barra inferior fija -->
                    <div class="position-fixed bottom-0 start-0 end-0 bg-white border-top p-3">
                        <div class="container-fluid">
                            <div class="d-flex justify-content-between align-items-center">
                                <div>
                                    <button type="button" class="btn btn-outline-secondary" onclick="window.history.back()">
                                        <i class="fas fa-arrow-left me-1"></i> Atrás
                                    </button>
                                </div>
                                <div class="d-flex gap-2">
                                    <button type="button" class="btn btn-secondary" id="btnPreviewPDF">
                                        <i class="fas fa-eye me-1"></i> Vista Previa
                                    </button>
                                    <button type="button" class="btn btn-primary" id="btnGeneratePDF">
                                        <i class="fas fa-file-pdf me-1"></i> Generar PDF
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            this.setupFullscreenConfigEvents();
            this.setupTextAreaDrag();
            this.updateTextPreview();
        }

        renderTextPreview() {
            if (this.selectedProducts.length === 0) {
                return '<div class="text-center text-muted p-4">No hay productos seleccionados</div>';
            }

            // Agrupar productos por categoría
            const productsByCategory = this.groupSelectedProductsByCategory();
            let html = '';

            Object.keys(productsByCategory).forEach(category => {
                if (this.showCategoryHeaders) {
                    html += `<div style="color: #26658C; font-weight: bold; margin-bottom: 2px; font-size: 11px;">${category}</div>`;
                }
                
                productsByCategory[category].forEach(product => {
                    html += `<div style="margin-bottom: 1px;">`;
                    html += `<span>${product.name}</span>`;
                    
                    if (this.includePrices) {
                        html += `<span style="float: right; color: #28a745; font-weight: bold;">$${(product.price || 0).toFixed(2)}</span>`;
                    }
                    
                    html += `</div>`;
                });
                
                html += `<div style="margin-bottom: 3px;"></div>`; // Espacio entre categorías
            });

            return html;
        }

        setupFullscreenConfigEvents() {
            // Fuente
            const fontFamily = document.getElementById('fontFamily');
            if (fontFamily) {
                fontFamily.value = this.fontFamily;
                fontFamily.addEventListener('change', (e) => {
                    this.fontFamily = e.target.value;
                    this.updateTextPreview();
                });
            }
            
            // Tamaño de fuente
            const fontSize = document.getElementById('fontSize');
            const fontSizeValue = document.getElementById('fontSizeValue');
            if (fontSize && fontSizeValue) {
                fontSize.value = this.fontSize;
                fontSizeValue.textContent = this.fontSize;
                fontSize.addEventListener('input', (e) => {
                    this.fontSize = parseInt(e.target.value);
                    fontSizeValue.textContent = this.fontSize;
                    this.updateTextPreview();
                });
            }
            
            // Espaciado entre líneas
            const lineHeight = document.getElementById('lineHeight');
            const lineHeightValue = document.getElementById('lineHeightValue');
            if (lineHeight && lineHeightValue) {
                lineHeight.value = this.lineHeight;
                lineHeightValue.textContent = this.lineHeight;
                lineHeight.addEventListener('input', (e) => {
                    this.lineHeight = parseInt(e.target.value);
                    lineHeightValue.textContent = this.lineHeight;
                    this.updateTextPreview();
                });
            }
            
            // Colores
            const textColor = document.getElementById('textColor');
            const headerColor = document.getElementById('headerColor');
            const priceColor = document.getElementById('priceColor');
            
            if (textColor) {
                textColor.value = this.textColor;
                textColor.addEventListener('change', (e) => {
                    this.textColor = e.target.value;
                    this.updateTextPreview();
                });
            }
            
            if (headerColor) {
                headerColor.value = this.headerColor;
                headerColor.addEventListener('change', (e) => {
                    this.headerColor = e.target.value;
                    this.updateTextPreview();
                });
            }
            
            if (priceColor) {
                priceColor.value = this.priceColor;
                priceColor.addEventListener('change', (e) => {
                    this.priceColor = e.target.value;
                    this.updateTextPreview();
                });
            }
            
            // Opciones
            const showCategoryHeaders = document.getElementById('showCategoryHeaders');
            const includePrices = document.getElementById('includePrices');
            
            if (showCategoryHeaders) {
                showCategoryHeaders.checked = this.showCategoryHeaders;
                showCategoryHeaders.addEventListener('change', (e) => {
                    this.showCategoryHeaders = e.target.checked;
                    this.updateTextPreview();
                });
            }
            
            if (includePrices) {
                includePrices.checked = this.includePrices;
                includePrices.addEventListener('change', (e) => {
                    this.includePrices = e.target.checked;
                    this.updateTextPreview();
                });
            }
            
            // Subida de fondo
            const backgroundUpload = document.getElementById('backgroundUpload');
            if (backgroundUpload) {
                backgroundUpload.addEventListener('change', (e) => this.handleBackgroundUpload(e));
            }
            
            // Botones de posición
            document.querySelectorAll('[data-position]').forEach(button => {
                button.addEventListener('click', (e) => {
                    const position = e.target.closest('button').dataset.position;
                    this.setTextAreaPosition(position);
                });
            });
            
            // Botones de zoom
            const zoomOut = document.getElementById('zoomOut');
            const zoomReset = document.getElementById('zoomReset');
            const zoomIn = document.getElementById('zoomIn');
            const previewContainer = document.getElementById('backgroundPreviewContainer');
            
            let zoomLevel = 1;
            
            if (zoomOut && previewContainer) {
                zoomOut.addEventListener('click', () => {
                    zoomLevel = Math.max(0.5, zoomLevel - 0.1);
                    previewContainer.style.transform = `scale(${zoomLevel})`;
                });
            }
            
            if (zoomReset && previewContainer) {
                zoomReset.addEventListener('click', () => {
                    zoomLevel = 1;
                    previewContainer.style.transform = 'scale(1)';
                });
            }
            
            if (zoomIn && previewContainer) {
                zoomIn.addEventListener('click', () => {
                    zoomLevel = Math.min(2, zoomLevel + 0.1);
                    previewContainer.style.transform = `scale(${zoomLevel})`;
                });
            }
            
            // Botón Generar PDF
            const generateBtn = document.getElementById('btnGeneratePDF');
            if (generateBtn) {
                generateBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.generateCompactPDF();
                });
            }
            
            // Botón Vista Previa
            const previewBtn = document.getElementById('btnPreviewPDF');
            if (previewBtn) {
                previewBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.previewPDF();
                });
            }
        }

        handleBackgroundUpload(event) {
            const file = event.target.files[0];
            if (!file) return;

            // Validar tipo de archivo
            if (!file.type.match('image.*')) {
                this.showNotification('Por favor, selecciona un archivo de imagen (PNG, JPG, JPEG)', 'error');
                return;
            }

            // Validar tamaño (max 5MB)
            if (file.size > 5 * 1024 * 1024) {
                this.showNotification('La imagen es demasiado grande. Máximo 5MB', 'error');
                return;
            }

            const reader = new FileReader();
            reader.onload = (e) => {
                this.backgroundImage = e.target.result;
                this.showBackgroundPreview(e.target.result);
                
                // Mostrar controles de fondo
                const backgroundControls = document.getElementById('backgroundControls');
                if (backgroundControls) {
                    backgroundControls.style.display = 'block';
                }
            };
            reader.onerror = () => {
                this.showNotification('Error al leer el archivo', 'error');
            };
            reader.readAsDataURL(file);
        }

        showBackgroundPreview(imageData) {
            const previewImage = document.getElementById('backgroundPreviewImage');
            if (previewImage) {
                previewImage.src = imageData;
            }
        }

        setupTextAreaDrag() {
            const textAreaOverlay = document.getElementById('textAreaOverlay');
            if (!textAreaOverlay) return;

            // Coordenadas iniciales
            let startX, startY, startLeft, startTop, startWidth, startHeight;
            let isResizing = false;
            let resizeCorner = '';

            textAreaOverlay.addEventListener('mousedown', (e) => {
                const rect = textAreaOverlay.getBoundingClientRect();
                startX = e.clientX;
                startY = e.clientY;
                startLeft = parseFloat(textAreaOverlay.style.left);
                startTop = parseFloat(textAreaOverlay.style.top);
                startWidth = parseFloat(textAreaOverlay.style.width);
                startHeight = parseFloat(textAreaOverlay.style.height);
                
                // Verificar si se hizo clic en una esquina para redimensionar
                const corners = {
                    'nw': { x: 0, y: 0 },
                    'ne': { x: rect.width, y: 0 },
                    'sw': { x: 0, y: rect.height },
                    'se': { x: rect.width, y: rect.height }
                };
                
                for (const [corner, pos] of Object.entries(corners)) {
                    const cornerX = rect.left + pos.x;
                    const cornerY = rect.top + pos.y;
                    if (Math.abs(e.clientX - cornerX) < 10 && Math.abs(e.clientY - cornerY) < 10) {
                        isResizing = true;
                        resizeCorner = corner;
                        break;
                    }
                }
                
                if (!isResizing) {
                    this.isDragging = true;
                }
                
                e.preventDefault();
            });

            document.addEventListener('mousemove', (e) => {
                if (!this.isDragging && !isResizing) return;
                
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;
                
                if (this.isDragging) {
                    // Arrastrar
                    const newLeft = Math.max(0, Math.min(210 - startWidth, startLeft + dx));
                    const newTop = Math.max(0, Math.min(297 - startHeight, startTop + dy));
                    
                    textAreaOverlay.style.left = `${newLeft}mm`;
                    textAreaOverlay.style.top = `${newTop}mm`;
                    
                    // Actualizar área de texto
                    this.textArea.x = newLeft;
                    this.textArea.y = newTop;
                } else if (isResizing) {
                    // Redimensionar
                    let newWidth = startWidth;
                    let newHeight = startHeight;
                    let newLeft = startLeft;
                    let newTop = startTop;
                    
                    switch(resizeCorner) {
                        case 'se':
                            newWidth = Math.max(50, Math.min(210 - startLeft, startWidth + dx));
                            newHeight = Math.max(50, Math.min(297 - startTop, startHeight + dy));
                            break;
                        case 'sw':
                            newWidth = Math.max(50, Math.min(startWidth - dx + startLeft, startWidth - dx));
                            newHeight = Math.max(50, Math.min(297 - startTop, startHeight + dy));
                            newLeft = Math.max(0, Math.min(startLeft + dx, startLeft + startWidth - 50));
                            break;
                        case 'ne':
                            newWidth = Math.max(50, Math.min(210 - startLeft, startWidth + dx));
                            newHeight = Math.max(50, Math.min(startHeight - dy + startTop, startHeight - dy));
                            newTop = Math.max(0, Math.min(startTop + dy, startTop + startHeight - 50));
                            break;
                        case 'nw':
                            newWidth = Math.max(50, Math.min(startWidth - dx + startLeft, startWidth - dx));
                            newHeight = Math.max(50, Math.min(startHeight - dy + startTop, startHeight - dy));
                            newLeft = Math.max(0, Math.min(startLeft + dx, startLeft + startWidth - 50));
                            newTop = Math.max(0, Math.min(startTop + dy, startTop + startHeight - 50));
                            break;
                    }
                    
                    textAreaOverlay.style.left = `${newLeft}mm`;
                    textAreaOverlay.style.top = `${newTop}mm`;
                    textAreaOverlay.style.width = `${newWidth}mm`;
                    textAreaOverlay.style.height = `${newHeight}mm`;
                    
                    // Actualizar área de texto
                    this.textArea.x = newLeft;
                    this.textArea.y = newTop;
                    this.textArea.width = newWidth;
                    this.textArea.height = newHeight;
                }
                
                this.updateTextPreview();
            });

            document.addEventListener('mouseup', () => {
                this.isDragging = false;
                isResizing = false;
                resizeCorner = '';
            });
        }

        setTextAreaPosition(position) {
            const textAreaOverlay = document.getElementById('textAreaOverlay');
            if (!textAreaOverlay) return;

            const containerWidth = 210; // mm
            const containerHeight = 297; // mm
            const textAreaWidth = 170; // mm
            const textAreaHeight = 257; // mm

            let left, top;

            switch(position) {
                case 'top-left':
                    left = 20;
                    top = 20;
                    break;
                case 'top-center':
                    left = (containerWidth - textAreaWidth) / 2;
                    top = 20;
                    break;
                case 'top-right':
                    left = containerWidth - textAreaWidth - 20;
                    top = 20;
                    break;
                case 'center':
                    left = (containerWidth - textAreaWidth) / 2;
                    top = (containerHeight - textAreaHeight) / 2;
                    break;
                default:
                    left = 20;
                    top = 20;
            }

            textAreaOverlay.style.left = `${left}mm`;
            textAreaOverlay.style.top = `${top}mm`;
            
            // Actualizar área de texto
            this.textArea.x = left;
            this.textArea.y = top;
            this.textArea.width = textAreaWidth;
            this.textArea.height = textAreaHeight;
            
            this.updateTextPreview();
        }

        updateTextPreview() {
            const textPreview = document.getElementById('textPreview');
            if (!textPreview) return;

            // Actualizar posición y tamaño
            textPreview.style.left = `${this.textArea.x + 5}mm`;
            textPreview.style.top = `${this.textArea.y + 5}mm`;
            textPreview.style.width = `${this.textArea.width - 10}mm`;
            textPreview.style.height = `${this.textArea.height - 10}mm`;

            // Actualizar estilos de texto
            textPreview.style.fontFamily = this.getFontFamily(this.fontFamily);
            textPreview.style.fontSize = `${this.fontSize}px`;
            textPreview.style.color = this.textColor;
            textPreview.style.lineHeight = `${this.lineHeight}mm`;

            // Actualizar contenido
            textPreview.innerHTML = this.renderTextPreview();
            
            // Aplicar colores específicos
            setTimeout(() => {
                // Aplicar color a los encabezados
                const headers = textPreview.querySelectorAll('div[style*="color: #26658C"]');
                headers.forEach(header => {
                    header.style.color = this.headerColor;
                });
                
                // Aplicar color a los precios
                const prices = textPreview.querySelectorAll('span[style*="color: #28a745"]');
                prices.forEach(price => {
                    price.style.color = this.priceColor;
                });
            }, 10);
        }

        getFontFamily(font) {
            const fontMap = {
                'helvetica': 'Helvetica, Arial, sans-serif',
                'times': 'Times New Roman, Times, serif',
                'courier': 'Courier New, monospace'
            };
            return fontMap[font] || 'Helvetica, Arial, sans-serif';
        }

        // =============================================
        // GENERACIÓN DE PDF COMPACTO
        // =============================================

        async generateCompactPDF() {
            console.log('🔄 Generando PDF compacto...');
            
            // Validar selección
            if (this.selectedProducts.length === 0) {
                this.showNotification('Selecciona al menos un producto para generar el PDF', 'warning');
                return;
            }

            // Cerrar modal de configuración
            const configModal = document.getElementById('pdfConfigModal');
            if (configModal) {
                const modalInstance = bootstrap.Modal.getInstance(configModal);
                if (modalInstance) {
                    modalInstance.hide();
                }
            }

            // Mostrar estado de carga
            this.showLoadingState('Generando PDF...');

            try {
                // Verificar que jsPDF está disponible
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
                    } catch (error) {
                        console.warn('⚠️ No se pudo agregar la imagen de fondo:', error);
                    }
                }

                // Agrupar productos por categoría
                const productsByCategory = this.groupSelectedProductsByCategory();

                // Configurar área de texto
                let y = this.textArea.y + 5; // Margen interior de 5mm
                const x = this.textArea.x + 5;
                const maxWidth = this.textArea.width - 10;
                const maxHeight = this.textArea.height - 10;

                // Convertir colores a RGB
                const textRGB = this.hexToRgb(this.textColor);
                const headerRGB = this.hexToRgb(this.headerColor);
                const priceRGB = this.hexToRgb(this.priceColor);

                // Agregar cada categoría
                Object.keys(productsByCategory).forEach((category) => {
                    // Verificar si hay espacio suficiente
                    if (y > this.textArea.y + maxHeight - 10) {
                        // Podríamos agregar una nueva página aquí si fuera necesario
                        return;
                    }

                    // Encabezado de categoría
                    if (this.showCategoryHeaders) {
                        doc.setFontSize(this.fontSize + 1);
                        doc.setTextColor(headerRGB[0], headerRGB[1], headerRGB[2]);
                        doc.text(category, x, y);
                        y += this.lineHeight + 1;
                    }

                    // Productos de la categoría
                    productsByCategory[category].forEach((product) => {
                        // Verificar espacio
                        if (y > this.textArea.y + maxHeight - 5) {
                            return;
                        }

                        // Texto del producto
                        doc.setFontSize(this.fontSize);
                        doc.setTextColor(textRGB[0], textRGB[1], textRGB[2]);
                        
                        const productName = product.name;
                        const productPrice = this.includePrices ? `$${(product.price || 0).toFixed(2)}` : '';
                        
                        // Dibujar nombre
                        doc.text(productName, x, y);
                        
                        // Dibujar precio si está habilitado
                        if (this.includePrices && productPrice) {
                            const priceWidth = doc.getTextWidth(productPrice);
                            doc.setTextColor(priceRGB[0], priceRGB[1], priceRGB[2]);
                            doc.text(productPrice, x + maxWidth - priceWidth, y);
                            doc.setTextColor(textRGB[0], textRGB[1], textRGB[2]);
                        }
                        
                        y += this.lineHeight;
                    });

                    y += 2; // Espacio extra entre categorías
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

        previewPDF() {
            // Mostrar una vista previa en una nueva ventana
            const previewWindow = window.open('', '_blank');
            if (!previewWindow) {
                this.showNotification('Por favor, permite las ventanas emergentes para ver la vista previa', 'warning');
                return;
            }

            const previewHTML = `
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Vista Previa del Menú</title>
                    <style>
                        body {
                            font-family: ${this.getFontFamily(this.fontFamily)};
                            font-size: ${this.fontSize}px;
                            line-height: ${this.lineHeight}mm;
                            margin: 0;
                            padding: ${this.textArea.y}mm ${210 - this.textArea.x - this.textArea.width}mm ${297 - this.textArea.y - this.textArea.height}mm ${this.textArea.x}mm;
                            background-color: white;
                            ${this.backgroundImage ? `background-image: url('${this.backgroundImage}'); background-size: 210mm 297mm; background-repeat: no-repeat;` : ''}
                        }
                        .category-header {
                            color: ${this.headerColor};
                            font-size: ${this.fontSize + 1}px;
                            font-weight: bold;
                            margin-bottom: 2mm;
                        }
                        .product-item {
                            margin-bottom: 1mm;
                        }
                        .product-name {
                            display: inline-block;
                            color: ${this.textColor};
                        }
                        .product-price {
                            float: right;
                            color: ${this.priceColor};
                            font-weight: bold;
                        }
                        .clearfix::after {
                            content: "";
                            clear: both;
                            display: table;
                        }
                    </style>
                </head>
                <body>
                    ${this.renderHTMLPreview()}
                </body>
                </html>
            `;

            previewWindow.document.write(previewHTML);
            previewWindow.document.close();
        }

        renderHTMLPreview() {
            const productsByCategory = this.groupSelectedProductsByCategory();
            let html = '';

            Object.keys(productsByCategory).forEach(category => {
                if (this.showCategoryHeaders) {
                    html += `<div class="category-header">${category}</div>`;
                }
                
                productsByCategory[category].forEach(product => {
                    html += `
                        <div class="product-item clearfix">
                            <span class="product-name">${product.name}</span>
                            ${this.includePrices ? 
                                `<span class="product-price">$${(product.price || 0).toFixed(2)}</span>` : ''}
                        </div>
                    `;
                });
                
                html += `<div style="margin-bottom: 2mm;"></div>`;
            });

            return html;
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

        renderErrorState(message) {
            return `
                <div class="text-center p-5">
                    <div class="alert alert-warning">
                        <i class="fas fa-exclamation-triangle fa-2x mb-3"></i>
                        <h5>${message}</h5>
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
                    <p class="mt-3 fs-5">${message}</p>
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
    console.log('✅ Clase PDFGenerator Compacto registrada globalmente');

})();
