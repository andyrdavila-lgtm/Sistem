// static/js/pdf-generator.js - Generador de PDF personalizado para menú - VERSIÓN CORREGIDA

// Usar una IIFE para evitar conflictos
(function() {
    'use strict';

    console.log('📄 Inicializando PDFGenerator...');

    // Verificar si PDFGenerator ya está definido
    if (window.PDFGenerator && typeof window.PDFGenerator === 'function') {
        console.warn('⚠️ PDFGenerator ya está definido. Usando la instancia existente.');
        return;
    }

    class PDFGenerator {
        constructor() {
            console.log('✅ PDFGenerator instanciado');
            this.selectedProducts = [];
            this.backgroundImage = null;
            this.textPosition = { x: 30, y: 50 };
            this.fontSize = 12;
            this.textColor = '#000000';
            this.showImages = true;
            this.includePrices = true;
            this.showCategoryHeaders = true;
            this.isInitialized = false;
        }

        // =============================================
        // MÉTODO PRINCIPAL - Inicializar selector
        // =============================================

        initializeProductSelector() {
            console.log('📋 Inicializando selector de productos...');
            
            const modalContent = document.getElementById('pdfSelectionModalContent');
            if (!modalContent) {
                console.error('❌ No se encontró el contenedor del modal de selección');
                this.showNotification('Error: No se pudo cargar el selector de productos', 'error');
                return;
            }

            try {
                // Mostrar estado de carga
                modalContent.innerHTML = `
                    <div class="text-center p-5">
                        <div class="spinner-border text-primary" role="status">
                            <span class="visually-hidden">Cargando productos...</span>
                        </div>
                        <p class="mt-3">Cargando productos disponibles...</p>
                    </div>
                `;

                // Verificar si hay productos disponibles
                if (!window.currentProducts || window.currentProducts.length === 0) {
                    this.loadProducts();
                } else {
                    this.renderProductSelector();
                }
            } catch (error) {
                console.error('❌ Error inicializando selector:', error);
                this.showError('Error al cargar productos para PDF');
            }
        }

        async loadProducts() {
            try {
                console.log('🔄 Cargando productos desde API...');
                const response = await fetch('/api/products');
                
                if (!response.ok) {
                    throw new Error(`Error HTTP: ${response.status}`);
                }
                
                const result = await response.json();
                
                if (result.success) {
                    window.currentProducts = result.products || [];
                    console.log(`✅ ${window.currentProducts.length} productos cargados`);
                    this.renderProductSelector();
                } else {
                    throw new Error(result.message || 'Error al cargar productos');
                }
            } catch (error) {
                console.error('❌ Error cargando productos:', error);
                this.showError('No se pudieron cargar los productos. Intenta de nuevo.');
                
                // Mostrar estado de error
                const modalContent = document.getElementById('pdfSelectionModalContent');
                if (modalContent) {
                    modalContent.innerHTML = `
                        <div class="alert alert-danger" role="alert">
                            <h4 class="alert-heading"><i class="fas fa-exclamation-triangle"></i> Error</h4>
                            <p>No se pudieron cargar los productos. Por favor, verifica tu conexión.</p>
                            <hr>
                            <button class="btn btn-primary" onclick="window.pdfGenerator.initializeProductSelector()">
                                <i class="fas fa-redo"></i> Reintentar
                            </button>
                        </div>
                    `;
                }
            }
        }

        renderProductSelector() {
            const modalContent = document.getElementById('pdfSelectionModalContent');
            if (!modalContent) return;

            try {
                // Verificar que hay productos
                if (!window.currentProducts || window.currentProducts.length === 0) {
                    modalContent.innerHTML = `
                        <div class="alert alert-warning" role="alert">
                            <h4 class="alert-heading"><i class="fas fa-box-open"></i> Sin productos</h4>
                            <p>No hay productos disponibles para generar PDF.</p>
                            <hr>
                            <p class="mb-0">Por favor, agrega productos primero.</p>
                        </div>
                    `;
                    return;
                }

                // Agrupar productos por categoría
                const productsByCategory = this.groupProductsByCategory();
                
                let html = `
                    <div class="pdf-selection-container">
                        <div class="pdf-selection-header mb-4">
                            <h5 class="mb-2"><i class="fas fa-clipboard-check me-2"></i>Seleccionar productos para el PDF</h5>
                            <div class="d-flex gap-2 mb-3">
                                <button class="btn btn-sm btn-outline-primary" id="btnSelectAll">
                                    <i class="fas fa-check-square me-1"></i> Seleccionar Todos
                                </button>
                                <button class="btn btn-sm btn-outline-secondary" id="btnDeselectAll">
                                    <i class="far fa-square me-1"></i> Deseleccionar Todos
                                </button>
                            </div>
                        </div>
                `;

                // Recorrer cada categoría
                Object.keys(productsByCategory).forEach(category => {
                    const products = productsByCategory[category];
                    
                    html += `
                        <div class="category-section mb-4">
                            <div class="category-header-selector p-3 bg-light rounded mb-2">
                                <div class="form-check">
                                    <input class="form-check-input category-checkbox" 
                                           type="checkbox" 
                                           id="category-${category.replace(/\s+/g, '-')}"
                                           data-category="${category}">
                                    <label class="form-check-label fw-bold" for="category-${category.replace(/\s+/g, '-')}">
                                        ${category}
                                    </label>
                                    <span class="badge bg-secondary float-end">${products.length} productos</span>
                                </div>
                            </div>
                            <div class="row g-2">
                    `;

                    // Mostrar productos de esta categoría
                    products.forEach(product => {
                        const productId = product.id;
                        const isAvailable = product.stock > 0;
                        
                        html += `
                            <div class="col-md-6">
                                <div class="product-select-item border rounded p-3 h-100 ${!isAvailable ? 'opacity-50' : ''}">
                                    <div class="form-check">
                                        <input class="form-check-input product-checkbox" 
                                               type="checkbox" 
                                               value="${productId}"
                                               id="product-${productId}"
                                               data-category="${category}"
                                               ${isAvailable ? '' : 'disabled'}>
                                        <label class="form-check-label w-100" for="product-${productId}">
                                            <div class="d-flex justify-content-between align-items-start">
                                                <div class="product-info">
                                                    <h6 class="mb-1">${product.name}</h6>
                                                    ${product.description ? 
                                                        `<p class="small text-muted mb-1">${product.description.substring(0, 60)}${product.description.length > 60 ? '...' : ''}</p>` : ''}
                                                    <div class="d-flex gap-2">
                                                        <span class="badge ${isAvailable ? 'bg-success' : 'bg-danger'}">
                                                            ${isAvailable ? 'Disponible' : 'Agotado'}
                                                        </span>
                                                        <span class="text-success fw-bold">
                                                            $${(product.price || 0).toFixed(2)}
                                                        </span>
                                                    </div>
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
                        <div class="selection-summary mt-4 p-3 bg-light rounded">
                            <div class="row text-center">
                                <div class="col-md-4">
                                    <div class="summary-item">
                                        <i class="fas fa-box fa-2x text-primary mb-2"></i>
                                        <div>
                                            <h5 id="selectedCount">0</h5>
                                            <small>Productos seleccionados</small>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-md-4">
                                    <div class="summary-item">
                                        <i class="fas fa-layer-group fa-2x text-primary mb-2"></i>
                                        <div>
                                            <h5 id="selectedCategories">0</h5>
                                            <small>Categorías</small>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-md-4">
                                    <div class="summary-item">
                                        <i class="fas fa-dollar-sign fa-2x text-primary mb-2"></i>
                                        <div>
                                            <h5 id="totalPrice">$0.00</h5>
                                            <small>Precio total</small>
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
                
            } catch (error) {
                console.error('❌ Error renderizando selector:', error);
                this.showError('Error al mostrar los productos');
            }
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
        // CONFIGURACIÓN DE PDF - Método principal
        // =============================================

        showPDFConfiguration() {
            console.log('🎨 Mostrando configuración de PDF...');
            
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

            // Mostrar modal de configuración
            const configModal = document.getElementById('pdfConfigModal');
            if (configModal) {
                const modalInstance = new bootstrap.Modal(configModal);
                
                // Configurar el contenido del modal
                this.renderConfigurationModal();
                
                // Mostrar el modal
                modalInstance.show();
            } else {
                console.error('❌ No se encontró el modal de configuración');
                this.showNotification('Error: No se pudo cargar la configuración', 'error');
            }
        }

        renderConfigurationModal() {
            const modalContent = document.getElementById('pdfConfigModalContent');
            if (!modalContent) return;

            modalContent.innerHTML = `
                <div class="pdf-config-container">
                    <div class="config-section mb-4">
                        <h5 class="mb-3"><i class="fas fa-paint-brush me-2"></i> Personalización del PDF</h5>
                        
                        <div class="mb-3">
                            <div class="form-check">
                                <input class="form-check-input" type="checkbox" id="showCategoryHeaders" checked>
                                <label class="form-check-label" for="showCategoryHeaders">
                                    Mostrar encabezados de categorías
                                </label>
                            </div>
                        </div>
                        
                        <div class="mb-3">
                            <div class="form-check">
                                <input class="form-check-input" type="checkbox" id="includePrices" checked>
                                <label class="form-check-label" for="includePrices">
                                    Incluir precios
                                </label>
                            </div>
                        </div>
                        
                        <div class="mb-3">
                            <div class="form-check">
                                <input class="form-check-input" type="checkbox" id="showImages">
                                <label class="form-check-label" for="showImages">
                                    Mostrar imágenes de productos
                                </label>
                            </div>
                        </div>
                    </div>

                    <div class="config-section mb-4">
                        <h5 class="mb-3"><i class="fas fa-font me-2"></i> Configuración de Texto</h5>
                        
                        <div class="mb-3">
                            <label for="fontSize" class="form-label">Tamaño de fuente:</label>
                            <input type="range" class="form-range" id="fontSize" min="8" max="24" value="12">
                            <div class="d-flex justify-content-between">
                                <small>Pequeño</small>
                                <span id="fontSizeValue" class="fw-bold">12px</span>
                                <small>Grande</small>
                            </div>
                        </div>
                        
                        <div class="mb-3">
                            <label for="textColor" class="form-label">Color del texto:</label>
                            <input type="color" class="form-control form-control-color" id="textColor" value="#000000">
                        </div>
                    </div>

                    <div class="config-section mb-4">
                        <h5 class="mb-3"><i class="fas fa-image me-2"></i> Fondo Personalizado (Opcional)</h5>
                        
                        <div class="mb-3">
                            <div class="form-check">
                                <input class="form-check-input" type="checkbox" id="useCustomBackground">
                                <label class="form-check-label" for="useCustomBackground">
                                    Usar imagen de fondo personalizada
                                </label>
                            </div>
                        </div>
                        
                        <div id="backgroundUploadSection" style="display: none;">
                            <div class="mb-3">
                                <label for="backgroundUpload" class="form-label">Subir imagen:</label>
                                <input type="file" class="form-control" id="backgroundUpload" accept="image/*">
                                <div class="form-text">Formatos recomendados: PNG, JPG. Tamaño máximo: 5MB</div>
                            </div>
                            
                            <div id="backgroundPreview" style="display: none;" class="mt-3">
                                <h6>Vista previa del fondo:</h6>
                                <div class="border rounded p-2 bg-light" style="max-height: 200px; overflow: hidden;">
                                    <img id="backgroundPreviewImage" src="" alt="Vista previa" class="img-fluid">
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            this.setupConfigEvents();
        }

        setupConfigEvents() {
            // Fondo personalizado toggle
            const useCustomBackground = document.getElementById('useCustomBackground');
            const backgroundUploadSection = document.getElementById('backgroundUploadSection');
            
            if (useCustomBackground && backgroundUploadSection) {
                useCustomBackground.addEventListener('change', (e) => {
                    backgroundUploadSection.style.display = e.target.checked ? 'block' : 'none';
                    if (!e.target.checked) {
                        this.backgroundImage = null;
                        const preview = document.getElementById('backgroundPreview');
                        if (preview) preview.style.display = 'none';
                    }
                });
            }
            
            // Subida de imagen de fondo
            const backgroundUpload = document.getElementById('backgroundUpload');
            if (backgroundUpload) {
                backgroundUpload.addEventListener('change', (e) => this.handleBackgroundUpload(e));
            }
            
            // Tamaño de fuente
            const fontSize = document.getElementById('fontSize');
            const fontSizeValue = document.getElementById('fontSizeValue');
            
            if (fontSize && fontSizeValue) {
                fontSize.addEventListener('input', (e) => {
                    this.fontSize = parseInt(e.target.value);
                    fontSizeValue.textContent = `${this.fontSize}px`;
                });
            }
            
            // Color del texto
            const textColor = document.getElementById('textColor');
            if (textColor) {
                textColor.addEventListener('change', (e) => {
                    this.textColor = e.target.value;
                });
            }
            
            // Opciones de configuración
            const showCategoryHeaders = document.getElementById('showCategoryHeaders');
            const includePrices = document.getElementById('includePrices');
            const showImages = document.getElementById('showImages');
            
            if (showCategoryHeaders) {
                showCategoryHeaders.addEventListener('change', (e) => {
                    this.showCategoryHeaders = e.target.checked;
                });
            }
            
            if (includePrices) {
                includePrices.addEventListener('change', (e) => {
                    this.includePrices = e.target.checked;
                });
            }
            
            if (showImages) {
                showImages.addEventListener('change', (e) => {
                    this.showImages = e.target.checked;
                });
            }
            
            // Botón Generar PDF - CORREGIDO
            const generateBtn = document.getElementById('btnGeneratePDF');
            if (generateBtn) {
                // Remover event listeners anteriores
                const newGenerateBtn = generateBtn.cloneNode(true);
                generateBtn.parentNode.replaceChild(newGenerateBtn, generateBtn);
                
                // Agregar nuevo event listener
                document.getElementById('btnGeneratePDF').addEventListener('click', (e) => {
                    e.preventDefault();
                    this.generateCustomPDF();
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
            };
            reader.onerror = () => {
                this.showNotification('Error al leer el archivo', 'error');
            };
            reader.readAsDataURL(file);
        }

        showBackgroundPreview(imageData) {
            const previewSection = document.getElementById('backgroundPreview');
            const previewImage = document.getElementById('backgroundPreviewImage');
            
            if (previewSection && previewImage) {
                previewImage.src = imageData;
                previewSection.style.display = 'block';
            }
        }

        // =============================================
        // GENERACIÓN DE PDF - CORREGIDO
        // =============================================

        async generateCustomPDF() {
            console.log('🔄 Generando PDF personalizado...');
            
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
            this.showLoadingState('Generando PDF personalizado...');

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

                // Configurar dimensiones
                const pageWidth = doc.internal.pageSize.width;
                const pageHeight = doc.internal.pageSize.height;
                const margin = 20;
                let yPosition = margin;

                // Agregar fondo si existe
                if (this.backgroundImage) {
                    try {
                        // Intentar agregar la imagen de fondo
                        doc.addImage(this.backgroundImage, 'PNG', 0, 0, pageWidth, pageHeight);
                        console.log('✅ Imagen de fondo agregada');
                    } catch (error) {
                        console.warn('⚠️ No se pudo agregar la imagen de fondo:', error);
                        // Continuar sin fondo
                    }
                }

                // Agrupar productos por categoría
                const productsByCategory = this.groupSelectedProductsByCategory();

                // Convertir color hexadecimal a RGB
                const textColorRGB = this.hexToRgb(this.textColor);
                const blueColorRGB = this.hexToRgb('#26658C');
                const greenColorRGB = this.hexToRgb('#28a745');
                const redColorRGB = this.hexToRgb('#dc3545');
                const grayColorRGB = this.hexToRgb('#6c757d');

                // Título del PDF
                doc.setFontSize(20);
                doc.setTextColor(textColorRGB[0], textColorRGB[1], textColorRGB[2]);
                doc.text('MENÚ PERSONALIZADO', pageWidth / 2, yPosition, { align: 'center' });
                yPosition += 15;

                doc.setFontSize(12);
                doc.text(`${this.selectedProducts.length} productos seleccionados`, pageWidth / 2, yPosition, { align: 'center' });
                yPosition += 20;

                // Agregar cada categoría
                Object.keys(productsByCategory).forEach((category) => {
                    // Verificar si necesitamos nueva página
                    if (yPosition > pageHeight - margin - 30) {
                        doc.addPage();
                        yPosition = margin;
                    }

                    // Encabezado de categoría si está habilitado
                    if (this.showCategoryHeaders) {
                        doc.setFontSize(16);
                        doc.setTextColor(blueColorRGB[0], blueColorRGB[1], blueColorRGB[2]);
                        doc.text(category, margin, yPosition);
                        yPosition += 10;
                        
                        // Línea decorativa
                        doc.setDrawColor(blueColorRGB[0], blueColorRGB[1], blueColorRGB[2]);
                        doc.setLineWidth(0.5);
                        doc.line(margin, yPosition, pageWidth - margin, yPosition);
                        yPosition += 10;
                    }

                    // Productos de la categoría
                    productsByCategory[category].forEach((product, index) => {
                        // Verificar si necesitamos nueva página
                        if (yPosition > pageHeight - margin - 40) {
                            doc.addPage();
                            yPosition = margin;
                        }

                        // Nombre del producto
                        doc.setFontSize(this.fontSize);
                        doc.setTextColor(textColorRGB[0], textColorRGB[1], textColorRGB[2]);
                        
                        const productName = product.name;
                        doc.text(productName, margin, yPosition);
                        
                        // Precio si está habilitado
                        if (this.includePrices) {
                            const price = `$${(product.price || 0).toFixed(2)}`;
                            const priceWidth = doc.getTextWidth(price);
                            doc.setTextColor(greenColorRGB[0], greenColorRGB[1], greenColorRGB[2]);
                            doc.text(price, pageWidth - margin - priceWidth, yPosition);
                            doc.setTextColor(textColorRGB[0], textColorRGB[1], textColorRGB[2]);
                        }
                        
                        yPosition += 8;

                        // Descripción si existe
                        if (product.description) {
                            doc.setFontSize(this.fontSize - 2);
                            const descriptionLines = doc.splitTextToSize(
                                product.description, 
                                pageWidth - (2 * margin) - 10
                            );
                            
                            descriptionLines.forEach(line => {
                                if (yPosition > pageHeight - margin - 10) {
                                    doc.addPage();
                                    yPosition = margin;
                                }
                                doc.text(line, margin + 5, yPosition);
                                yPosition += 5;
                            });
                            doc.setFontSize(this.fontSize);
                        }

                        // Indicador de stock
                        if (product.stock === 0) {
                            doc.setFontSize(this.fontSize - 2);
                            doc.setTextColor(redColorRGB[0], redColorRGB[1], redColorRGB[2]);
                            doc.text('(Agotado)', margin + 5, yPosition);
                            doc.setTextColor(textColorRGB[0], textColorRGB[1], textColorRGB[2]);
                            doc.setFontSize(this.fontSize);
                            yPosition += 5;
                        }

                        yPosition += 8;
                    });

                    yPosition += 5;
                });

                // Pie de página
                doc.setFontSize(10);
                doc.setTextColor(grayColorRGB[0], grayColorRGB[1], grayColorRGB[2]);
                doc.text(`Generado el ${new Date().toLocaleDateString()}`, pageWidth / 2, pageHeight - 10, { align: 'center' });

                // Descargar PDF
                const fileName = `menu-personalizado-${new Date().toISOString().slice(0, 10)}.pdf`;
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
            // Convertir color hexadecimal a componentes RGB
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

        showLoadingState(message = 'Procesando...') {
            // Eliminar cualquier overlay existente
            this.hideLoadingState();
            
            const loadingDiv = document.createElement('div');
            loadingDiv.className = 'pdf-loading-overlay';
            loadingDiv.innerHTML = `
                <div class="pdf-loading-content">
                    <div class="spinner-border text-primary" role="status" style="width: 3rem; height: 3rem;">
                        <span class="visually-hidden">Cargando...</span>
                    </div>
                    <p class="mt-3 fs-5">${message}</p>
                </div>
            `;
            
            // Aplicar estilos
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
            if (loadingOverlay) {
                loadingOverlay.remove();
            }
            document.body.style.overflow = '';
        }

        showNotification(message, type = 'info') {
            // Usar la función global showNotification si existe
            if (typeof window.showNotification === 'function') {
                window.showNotification(message, type);
                return;
            }

            // Fallback: usar Bootstrap toast
            if (typeof bootstrap !== 'undefined' && bootstrap.Toast) {
                const toastContainer = document.querySelector('.toast-container');
                if (!toastContainer) {
                    const container = document.createElement('div');
                    container.className = 'toast-container position-fixed top-0 end-0 p-3';
                    container.style.zIndex = '9999';
                    document.body.appendChild(container);
                }
                
                const toastId = 'toast-' + Date.now();
                const toastEl = document.createElement('div');
                toastEl.id = toastId;
                toastEl.className = `toast align-items-center text-bg-${type} border-0`;
                toastEl.innerHTML = `
                    <div class="d-flex">
                        <div class="toast-body">
                            ${message}
                        </div>
                        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
                    </div>
                `;
                
                document.querySelector('.toast-container').appendChild(toastEl);
                const toast = new bootstrap.Toast(toastEl);
                toast.show();
                
                // Remover después de que se oculte
                toastEl.addEventListener('hidden.bs.toast', () => {
                    toastEl.remove();
                });
            } else {
                // Fallback final
                alert(`${type.toUpperCase()}: ${message}`);
            }
        }

        showError(message) {
            this.showNotification(message, 'error');
        }
    }

    // Exportar la clase
    window.PDFGenerator = PDFGenerator;
    console.log('✅ Clase PDFGenerator registrada globalmente');

    // NO crear instancia automáticamente - se creará cuando se necesite
    // Esto evita conflictos con otras inicializaciones

})();
