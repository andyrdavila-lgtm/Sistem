// static/js/pdf-generator.js - Generador de PDF personalizado para menú

// Usar una IIFE para evitar conflictos
(function() {
    'use strict';

    // Verificar si PDFGenerator ya está definido
    if (window.PDFGenerator && typeof window.PDFGenerator === 'function') {
        console.warn('PDFGenerator ya está definido. Usando la instancia existente.');
        return;
    }

    class PDFGenerator {
        constructor() {
            console.log('📄 Inicializando PDFGenerator...');
            this.selectedProducts = [];
            this.backgroundImage = null;
            this.textPosition = { x: 30, y: 50 };
            this.fontSize = 12;
            this.textColor = '#000000';
            this.showImages = true;
            this.includePrices = true;
            this.showCategoryHeaders = true;
            
            // Inicializar cuando el DOM esté listo
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => this.init());
            } else {
                this.init();
            }
        }

        init() {
            console.log('✅ PDFGenerator inicializado');
            this.bindEvents();
        }

        bindEvents() {
            // Usar event delegation para botones dinámicos
            document.addEventListener('click', (e) => {
                // Botón de siguiente en el modal de selección
                if (e.target.id === 'btnNextToConfig' || 
                    e.target.closest('#btnNextToConfig') || 
                    (e.target.textContent && e.target.textContent.includes('Siguiente: Configuración'))) {
                    e.preventDefault();
                    this.showPDFConfiguration();
                }
                
                // Botón de generar PDF
                if (e.target.id === 'btnGeneratePDF' || 
                    e.target.closest('#btnGeneratePDF')) {
                    e.preventDefault();
                    this.generateCustomPDF();
                }
            });
        }

        // =============================================
        // INICIALIZACIÓN DE SELECTOR DE PRODUCTOS
        // =============================================

        async initializeProductSelector() {
            console.log('📋 Inicializando selector de productos para PDF...');
            
            try {
                // Cargar productos si no están disponibles
                if (!window.currentProducts || window.currentProducts.length === 0) {
                    await this.loadProductsForPDF();
                } else {
                    this.renderProductSelector();
                }
            } catch (error) {
                console.error('❌ Error inicializando selector:', error);
                this.showNotification('Error al cargar productos para PDF', 'error');
            }
        }

        async loadProductsForPDF() {
            try {
                const response = await fetch('/api/products');
                if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
                
                const result = await response.json();
                if (result.success) {
                    window.currentProducts = result.products || [];
                    this.renderProductSelector();
                } else {
                    throw new Error(result.message || 'Error al cargar productos');
                }
            } catch (error) {
                console.error('❌ Error cargando productos:', error);
                this.showNotification('Error al cargar productos: ' + error.message, 'error');
                // Intentar cargar productos locales como fallback
                this.loadLocalProducts();
            }
        }

        loadLocalProducts() {
            // Intentar cargar productos del almacenamiento local
            try {
                const localProducts = localStorage.getItem('cachedProducts');
                if (localProducts) {
                    window.currentProducts = JSON.parse(localProducts);
                    this.renderProductSelector();
                    console.log('📦 Productos cargados desde caché local');
                }
            } catch (e) {
                console.error('❌ Error cargando productos locales:', e);
            }
        }

        renderProductSelector() {
            const modalContent = document.getElementById('pdfSelectionModalContent');
            if (!modalContent) {
                console.error('❌ No se encontró el contenedor del modal de selección');
                return;
            }

            // Agrupar productos por categoría
            const productsByCategory = this.groupProductsByCategory();
            
            if (Object.keys(productsByCategory).length === 0) {
                modalContent.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-box-open fa-3x"></i>
                        <h4>No hay productos disponibles</h4>
                        <p>Agrega productos primero para generar un PDF.</p>
                        <button class="btn" onclick="location.href='/productos'">
                            <i class="fas fa-plus"></i> Ir a Productos
                        </button>
                    </div>
                `;
                return;
            }
            
            let html = `
                <div class="pdf-selection-container">
                    <div class="pdf-selection-header">
                        <h3><i class="fas fa-clipboard-check"></i> Seleccionar Productos para el PDF</h3>
                        <div class="selection-actions">
                            <button class="btn small" id="btnSelectAll">
                                <i class="fas fa-check-square"></i> Seleccionar Todos
                            </button>
                            <button class="btn small secondary" id="btnDeselectAll">
                                <i class="far fa-square"></i> Deseleccionar Todos
                            </button>
                        </div>
                    </div>

                    <div class="products-selection-list">
            `;

            // Recorrer categorías
            Object.keys(productsByCategory).forEach(category => {
                html += `
                    <div class="category-section">
                        <div class="category-header-selector">
                            <label class="category-select-all">
                                <input type="checkbox" class="category-checkbox" 
                                       data-category="${category}">
                                <h4>${category}</h4>
                            </label>
                            <span class="product-count">${productsByCategory[category].length} productos</span>
                        </div>
                        <div class="products-checkbox-grid">
                `;

                // Productos de esta categoría
                productsByCategory[category].forEach(product => {
                    const productId = product.id;
                    const isAvailable = product.stock > 0;
                    
                    html += `
                        <div class="product-select-item ${!isAvailable ? 'out-of-stock' : ''}">
                            <label class="product-checkbox-label">
                                <input type="checkbox" 
                                       class="product-checkbox" 
                                       value="${productId}" 
                                       data-category="${category}"
                                       ${isAvailable ? '' : 'disabled'}>
                                <div class="product-select-info">
                                    <div class="product-select-name">${product.name}</div>
                                    <div class="product-select-details">
                                        <span class="product-price">$${(product.price || 0).toFixed(2)}</span>
                                        <span class="product-stock ${isAvailable ? 'in-stock' : 'out-of-stock'}">
                                            ${isAvailable ? 'Disponible' : 'Agotado'}
                                        </span>
                                    </div>
                                    ${product.description ? `<small>${product.description.substring(0, 50)}...</small>` : ''}
                                </div>
                            </label>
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

                    <div class="selection-summary">
                        <div class="summary-item">
                            <i class="fas fa-box"></i>
                            <span>Productos seleccionados: <strong id="selectedCount">0</strong></span>
                        </div>
                        <div class="summary-item">
                            <i class="fas fa-layer-group"></i>
                            <span>Categorías: <strong id="selectedCategories">0</strong></span>
                        </div>
                        <div class="summary-item">
                            <i class="fas fa-dollar-sign"></i>
                            <span>Precio total: <strong id="totalPrice">$0.00</strong></span>
                        </div>
                    </div>
                </div>
            `;

            modalContent.innerHTML = html;
            this.setupSelectionEvents();
            this.updateSelectionSummary();
        }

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
        // CONFIGURACIÓN DE PDF
        // =============================================

        showPDFConfiguration() {
            console.log('🎨 Mostrando configuración de PDF...');
            
            const modalContent = document.getElementById('pdfConfigModalContent');
            if (!modalContent) {
                console.error('❌ No se encontró el contenedor del modal de configuración');
                return;
            }

            // Validar que hay productos seleccionados
            if (this.selectedProducts.length === 0) {
                this.showNotification('Debes seleccionar al menos un producto antes de configurar el PDF', 'warning');
                return;
            }

            modalContent.innerHTML = `
                <div class="pdf-config-container">
                    <div class="config-section">
                        <h4><i class="fas fa-paint-brush"></i> Personalización del PDF</h4>
                        
                        <div class="config-option">
                            <label>
                                <input type="checkbox" id="showCategoryHeaders" checked>
                                Mostrar encabezados de categorías
                            </label>
                        </div>
                        
                        <div class="config-option">
                            <label>
                                <input type="checkbox" id="includePrices" checked>
                                Incluir precios
                            </label>
                        </div>
                        
                        <div class="config-option">
                            <label>
                                <input type="checkbox" id="showImages" checked>
                                Mostrar imágenes de productos
                            </label>
                        </div>
                        
                        <div class="config-option">
                            <label>
                                <input type="checkbox" id="useCustomBackground">
                                Usar fondo personalizado
                            </label>
                        </div>
                    </div>

                    <div id="backgroundUploadSection" style="display: none;">
                        <div class="config-section">
                            <h4><i class="fas fa-image"></i> Subir Fondo</h4>
                            <div class="file-upload">
                                <input type="file" id="backgroundUpload" accept="image/*">
                                <label for="backgroundUpload" class="upload-label">
                                    <i class="fas fa-cloud-upload-alt"></i>
                                    <span>Seleccionar imagen de fondo</span>
                                </label>
                                <small class="text-muted">Recomendado: PNG o JPG, tamaño A4 (210x297mm)</small>
                            </div>
                            
                            <div id="backgroundPreview" class="background-preview" style="display: none;">
                                <h5>Vista previa del fondo:</h5>
                                <div class="preview-container">
                                    <img id="backgroundPreviewImage" src="" alt="Vista previa del fondo">
                                    <div class="preview-overlay">
                                        <div class="position-marker" id="textPositionMarker" 
                                             style="left: ${this.textPosition.x}%; top: ${this.textPosition.y}%;">
                                            <i class="fas fa-text-height"></i>
                                        </div>
                                    </div>
                                </div>
                                <div class="position-controls">
                                    <button type="button" class="btn small" data-direction="up">
                                        <i class="fas fa-arrow-up"></i> Arriba
                                    </button>
                                    <button type="button" class="btn small" data-direction="down">
                                        <i class="fas fa-arrow-down"></i> Abajo
                                    </button>
                                    <button type="button" class="btn small" data-direction="left">
                                        <i class="fas fa-arrow-left"></i> Izquierda
                                    </button>
                                    <button type="button" class="btn small" data-direction="right">
                                        <i class="fas fa-arrow-right"></i> Derecha
                                    </button>
                                </div>
                                <p class="text-muted">Arrastra el marcador o usa los botones para definir donde irá el texto</p>
                            </div>
                        </div>
                    </div>

                    <div class="config-section">
                        <h4><i class="fas fa-font"></i> Configuración de Texto</h4>
                        
                        <div class="form-group">
                            <label for="fontSize">Tamaño de fuente:</label>
                            <input type="range" id="fontSize" min="8" max="24" value="${this.fontSize}">
                            <span id="fontSizeValue">${this.fontSize}px</span>
                        </div>
                        
                        <div class="form-group">
                            <label for="textColor">Color del texto:</label>
                            <input type="color" id="textColor" value="${this.textColor}">
                        </div>
                    </div>
                    
                    <div class="config-actions">
                        <button class="btn secondary" onclick="this.closeModal()">
                            <i class="fas fa-arrow-left"></i> Atrás
                        </button>
                        <button class="btn" id="btnGeneratePDF">
                            <i class="fas fa-file-pdf"></i> Generar PDF
                        </button>
                    </div>
                </div>
            `;

            this.setupConfigEvents();
            
            // Cambiar al modal de configuración
            const pdfModal = document.getElementById('pdfModal');
            if (pdfModal) {
                const modalInstance = bootstrap.Modal.getInstance(pdfModal);
                if (modalInstance) {
                    modalInstance.hide();
                }
            }
            
            const configModal = new bootstrap.Modal(document.getElementById('pdfConfigModal'));
            configModal.show();
        }

        setupConfigEvents() {
            // Fondo personalizado
            const useCustomBackground = document.getElementById('useCustomBackground');
            const backgroundUpload = document.getElementById('backgroundUpload');
            
            if (useCustomBackground) {
                useCustomBackground.addEventListener('change', (e) => {
                    const backgroundSection = document.getElementById('backgroundUploadSection');
                    if (backgroundSection) {
                        backgroundSection.style.display = e.target.checked ? 'block' : 'none';
                    }
                    if (!e.target.checked) {
                        this.backgroundImage = null;
                    }
                });
            }
            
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
            
            // Botones de movimiento del marcador
            document.querySelectorAll('.position-controls button').forEach(button => {
                button.addEventListener('click', (e) => {
                    const direction = e.target.closest('button').dataset.direction;
                    this.moveMarker(direction);
                });
            });
            
            // Configurar arrastre del marcador
            this.setupMarkerDrag();
        }

        handleBackgroundUpload(event) {
            const file = event.target.files[0];
            if (!file) return;

            // Validar tipo de archivo
            if (!file.type.match('image.*')) {
                this.showNotification('Por favor, selecciona un archivo de imagen', 'error');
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
                this.showBackgroundPreview();
            };
            reader.onerror = () => {
                this.showNotification('Error al leer el archivo', 'error');
            };
            reader.readAsDataURL(file);
        }

        showBackgroundPreview() {
            const previewSection = document.getElementById('backgroundPreview');
            const previewImage = document.getElementById('backgroundPreviewImage');
            
            if (previewSection && previewImage && this.backgroundImage) {
                previewImage.src = this.backgroundImage;
                previewSection.style.display = 'block';
                
                // Si hay fondo, deshabilitar mostrar imágenes
                const showImagesCheckbox = document.getElementById('showImages');
                if (showImagesCheckbox) {
                    showImagesCheckbox.checked = false;
                    showImagesCheckbox.disabled = true;
                    this.showImages = false;
                }
            }
        }

        setupMarkerDrag() {
            const marker = document.getElementById('textPositionMarker');
            if (!marker) return;

            let isDragging = false;

            marker.addEventListener('mousedown', (e) => {
                isDragging = true;
                e.preventDefault();
            });

            document.addEventListener('mousemove', (e) => {
                if (!isDragging || !marker.parentElement) return;

                const container = marker.parentElement;
                const containerRect = container.getBoundingClientRect();
                
                // Calcular posición relativa
                const x = ((e.clientX - containerRect.left) / containerRect.width) * 100;
                const y = ((e.clientY - containerRect.top) / containerRect.height) * 100;
                
                // Limitar al área del contenedor
                const boundedX = Math.max(0, Math.min(100, x));
                const boundedY = Math.max(0, Math.min(100, y));
                
                marker.style.left = `${boundedX}%`;
                marker.style.top = `${boundedY}%`;
                
                // Actualizar posición en porcentaje para el PDF
                this.textPosition = { x: boundedX, y: boundedY };
            });

            document.addEventListener('mouseup', () => {
                isDragging = false;
            });

            // Soporte táctil
            marker.addEventListener('touchstart', (e) => {
                isDragging = true;
                e.preventDefault();
            });

            document.addEventListener('touchmove', (e) => {
                if (!isDragging || !marker.parentElement) return;
                
                const touch = e.touches[0];
                const container = marker.parentElement;
                const containerRect = container.getBoundingClientRect();
                
                const x = ((touch.clientX - containerRect.left) / containerRect.width) * 100;
                const y = ((touch.clientY - containerRect.top) / containerRect.height) * 100;
                
                const boundedX = Math.max(0, Math.min(100, x));
                const boundedY = Math.max(0, Math.min(100, y));
                
                marker.style.left = `${boundedX}%`;
                marker.style.top = `${boundedY}%`;
                this.textPosition = { x: boundedX, y: boundedY };
                
                e.preventDefault();
            });

            document.addEventListener('touchend', () => {
                isDragging = false;
            });
        }

        moveMarker(direction) {
            const marker = document.getElementById('textPositionMarker');
            if (!marker) return;

            let left = parseFloat(marker.style.left) || this.textPosition.x;
            let top = parseFloat(marker.style.top) || this.textPosition.y;

            switch(direction) {
                case 'up': top = Math.max(0, top - 5); break;
                case 'down': top = Math.min(100, top + 5); break;
                case 'left': left = Math.max(0, left - 5); break;
                case 'right': left = Math.min(100, left + 5); break;
            }

            marker.style.left = `${left}%`;
            marker.style.top = `${top}%`;
            this.textPosition = { x: left, y: top };
        }

        // =============================================
        // GENERACIÓN DE PDF
        // =============================================

        async generateCustomPDF() {
            // Validar selección
            if (this.selectedProducts.length === 0) {
                this.showNotification('Selecciona al menos un producto para generar el PDF', 'warning');
                return;
            }
        
            // Mostrar estado de carga
            this.showLoadingState('Generando PDF personalizado...');
        
            try {
                // Verificar que jsPDF está disponible
                if (!window.jspdf || !window.jspdf.jsPDF) {
                    throw new Error('La biblioteca jsPDF no está cargada. Por favor, recarga la página.');
                }
                
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF({
                    orientation: 'portrait',
                    unit: 'mm',
                    format: 'a4'
                });
        
                // Configurar márgenes y dimensiones
                const pageWidth = 210;
                const pageHeight = 297;
                const margin = 15;
        
                // Agrupar productos por categoría
                const productsByCategory = this.groupSelectedProductsByCategory();
        
                // Agregar fondo si existe
                if (this.backgroundImage) {
                    // Agregar la imagen de fondo
                    doc.addImage(this.backgroundImage, 'PNG', 0, 0, pageWidth, pageHeight);
                    
                    // Calcular posición del texto basada en porcentajes
                    const textX = margin + (this.textPosition.x / 100) * (pageWidth - (2 * margin));
                    const textY = margin + (this.textPosition.y / 100) * (pageHeight - (2 * margin));
                    
                    // Agregar texto en la posición especificada
                    this.addTextToPDF(doc, productsByCategory, textX, textY, pageWidth - (2 * margin));
                } else {
                    // Sin fondo - generar PDF normal
                    let yPosition = margin;
                    
                    // Agregar encabezado
                    doc.setFontSize(20);
                    doc.setTextColor(231, 76, 60);
                    doc.text('MENÚ DIGITAL', pageWidth / 2, yPosition, { align: 'center' });
                    
                    yPosition += 15;
                    doc.setFontSize(12);
                    doc.setTextColor(102, 102, 102);
                    doc.text('Productos seleccionados', pageWidth / 2, yPosition, { align: 'center' });
                    yPosition += 20;
        
                    // Agregar cada categoría
                    Object.keys(productsByCategory).forEach((category, categoryIndex) => {
                        // Verificar si necesitamos nueva página
                        if (yPosition > pageHeight - margin - 30) {
                            doc.addPage();
                            yPosition = margin;
                        }
        
                        // Encabezado de categoría
                        if (this.showCategoryHeaders) {
                            doc.setFontSize(16);
                            doc.setTextColor(44, 62, 80);
                            doc.setFillColor(236, 240, 241);
                            doc.rect(margin, yPosition - 5, pageWidth - (2 * margin), 10, 'F');
                            doc.text(category, margin + 5, yPosition + 2);
                            yPosition += 20;
                        }
        
                        // Productos de la categoría
                        productsByCategory[category].forEach((product, productIndex) => {
                            // Verificar si necesitamos nueva página
                            if (yPosition > pageHeight - margin - 50) {
                                doc.addPage();
                                yPosition = margin;
                            }
        
                            // Texto del producto
                            const productName = product.name;
                            const productPrice = this.includePrices ? `$${(product.price || 0).toFixed(2)}` : '';
                            
                            doc.setFontSize(this.fontSize);
                            doc.setTextColor(0, 0, 0);
                            
                            const textX = margin;
                            doc.text(productName, textX, yPosition + 5);
                            
                            if (this.includePrices && productPrice) {
                                const priceWidth = doc.getTextWidth(productPrice);
                                doc.text(productPrice, pageWidth - margin - priceWidth, yPosition + 5);
                            }
                            
                            yPosition += 10;
                        });
                        
                        yPosition += 10; // Espacio entre categorías
                    });
        
                    // Pie de página
                    doc.setFontSize(10);
                    doc.setTextColor(102, 102, 102);
                    doc.text(`Generado el ${new Date().toLocaleDateString()}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
                }
        
                // Descargar PDF
                const fileName = `menu-personalizado-${new Date().toISOString().slice(0, 10)}.pdf`;
                doc.save(fileName);
                
                this.hideLoadingState();
                this.showNotification('PDF generado exitosamente', 'success');
                
                // Cerrar modal
                const configModal = document.getElementById('pdfConfigModal');
                if (configModal) {
                    const modalInstance = bootstrap.Modal.getInstance(configModal);
                    if (modalInstance) {
                        modalInstance.hide();
                    }
                }
                
            } catch (error) {
                console.error('❌ Error generando PDF:', error);
                this.hideLoadingState();
                this.showNotification('Error al generar PDF: ' + error.message, 'error');
            }
        }

        addTextToPDF(doc, productsByCategory, startX, startY, maxWidth) {
            let yPosition = startY;
            
            // Convertir color hexadecimal a RGB
            const rgbColor = this.hexToRgb(this.textColor);
            doc.setFontSize(this.fontSize);
            doc.setTextColor(rgbColor.r, rgbColor.g, rgbColor.b);
        
            // Recorrer cada categoría
            Object.keys(productsByCategory).forEach((category, categoryIndex) => {
                // Encabezado de categoría si está habilitado
                if (this.showCategoryHeaders) {
                    doc.setFontSize(this.fontSize + 2);
                    doc.text(category, startX, yPosition);
                    yPosition += 8;
                    doc.setFontSize(this.fontSize);
                }
        
                // Productos de la categoría
                productsByCategory[category].forEach((product, productIndex) => {
                    const productName = product.name;
                    const productPrice = this.includePrices ? `$${(product.price || 0).toFixed(2)}` : '';
                    const productText = productPrice ? `${productName} - ${productPrice}` : productName;
                    
                    // Asegurarse de que el texto no se salga del ancho máximo
                    const textWidth = doc.getTextWidth(productText);
                    if (textWidth > maxWidth) {
                        // Si el texto es muy largo, dividirlo en líneas
                        const maxCharsPerLine = Math.floor(maxWidth / (this.fontSize * 0.6));
                        if (productName.length > maxCharsPerLine) {
                            const lines = this.splitTextIntoLines(productName, maxCharsPerLine);
                            lines.forEach((line, lineIndex) => {
                                if (yPosition > 280) { // Si se acerca al final de la página
                                    doc.addPage();
                                    yPosition = startY;
                                }
                                doc.text(line, startX, yPosition);
                                yPosition += 6;
                            });
                            if (productPrice) {
                                doc.text(`$${(product.price || 0).toFixed(2)}`, startX, yPosition);
                                yPosition += 6;
                            }
                        } else {
                            doc.text(productText, startX, yPosition);
                            yPosition += 6;
                        }
                    } else {
                        doc.text(productText, startX, yPosition);
                        yPosition += 6;
                    }
                });
        
                yPosition += 4; // Espacio entre categorías
            });
        }
        
        splitTextIntoLines(text, maxChars) {
            const words = text.split(' ');
            const lines = [];
            let currentLine = '';
        
            words.forEach(word => {
                if ((currentLine + ' ' + word).length <= maxChars) {
                    currentLine += (currentLine ? ' ' : '') + word;
                } else {
                    if (currentLine) lines.push(currentLine);
                    currentLine = word;
                }
            });
        
            if (currentLine) lines.push(currentLine);
            return lines;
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
            // Convertir color hex a RGB
            const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
            return result ? {
                r: parseInt(result[1], 16),
                g: parseInt(result[2], 16),
                b: parseInt(result[3], 16)
            } : { r: 0, g: 0, b: 0 };
        }

        // =============================================
        // UTILIDADES DE INTERFAZ
        // =============================================

        showLoadingState(message = 'Procesando...') {
            // Eliminar cualquier overlay existente
            this.hideLoadingState();
            
            const loadingDiv = document.createElement('div');
            loadingDiv.className = 'pdf-loading-overlay';
            loadingDiv.innerHTML = `
                <div class="pdf-loading-content">
                    <div class="spinner-border text-primary" role="status">
                        <span class="visually-hidden">Cargando...</span>
                    </div>
                    <p class="mt-3">${message}</p>
                </div>
            `;
            
            // Aplicar estilos
            Object.assign(loadingDiv.style, {
                position: 'fixed',
                top: '0',
                left: '0',
                width: '100%',
                height: '100%',
                backgroundColor: 'rgba(0, 0, 0, 0.8)',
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
            // Usar Toast de Bootstrap si está disponible
            if (typeof bootstrap !== 'undefined' && bootstrap.Toast) {
                const toastEl = document.createElement('div');
                toastEl.className = `toast align-items-center text-bg-${type} border-0`;
                toastEl.innerHTML = `
                    <div class="d-flex">
                        <div class="toast-body">
                            ${message}
                        </div>
                        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
                    </div>
                `;
                
                document.body.appendChild(toastEl);
                const toast = new bootstrap.Toast(toastEl);
                toast.show();
                
                // Remover después de que se oculte
                toastEl.addEventListener('hidden.bs.toast', () => {
                    toastEl.remove();
                });
            } else {
                // Fallback a alert
                alert(`${type.toUpperCase()}: ${message}`);
            }
        }
    }

    // Exportar la clase
    window.PDFGenerator = PDFGenerator;
    
    // Crear instancia global
    if (!window.pdfGenerator) {
        window.pdfGenerator = new PDFGenerator();
        console.log('✅ Instancia pdfGenerator creada globalmente');
    }
})();
