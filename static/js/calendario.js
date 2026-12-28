// ==============================
// CLASE PRINCIPAL DEL CALENDARIO
// ==============================
class CalendarioAplicacion {
    constructor() {
        this.fechaActual = new Date();
        this.vistaActual = 'mes';
        this.eventos = [];
        this.eventoSeleccionado = null;
        this.diaSeleccionado = null;
        
        this.inicializar();
    }

    // ==============================
    // INICIALIZACIÓN
    // ==============================
    inicializar() {
        this.cargarEventosEjemplo();
        this.renderizarCalendario();
        this.configurarEventListeners();
        this.actualizarEventosProximos();
        console.log('Calendario A&D inicializado');
    }

    // ==============================
    // RENDERIZADO PRINCIPAL
    // ==============================
    renderizarCalendario() {
        this.actualizarTituloPeriodo();
        this.renderizarVistaMensual();
        this.aplicarFiltros();
    }

    // ==============================
    // VISTA MENSUAL
    // ==============================
    renderizarVistaMensual() {
        const contenedorDias = document.getElementById('month-days');
        if (!contenedorDias) return;

        const año = this.fechaActual.getFullYear();
        const mes = this.fechaActual.getMonth();
        const primerDia = new Date(año, mes, 1);
        const ultimoDia = new Date(año, mes + 1, 0);
        const diaInicio = (primerDia.getDay() + 6) % 7; // Ajuste para lunes como primer día
        const totalDias = ultimoDia.getDate();
        const hoy = new Date();

        let html = '';
        
        // Días del mes anterior
        const mesAnterior = new Date(año, mes, 0);
        const diasMesAnterior = mesAnterior.getDate();
        for (let i = diaInicio - 1; i >= 0; i--) {
            const fecha = new Date(año, mes - 1, diasMesAnterior - i);
            html += this.generarHTMLDia(fecha, true, hoy);
        }

        // Días del mes actual
        for (let dia = 1; dia <= totalDias; dia++) {
            const fecha = new Date(año, mes, dia);
            html += this.generarHTMLDia(fecha, false, hoy);
        }

        // Días del próximo mes
        const celdasRestantes = 42 - (diaInicio + totalDias);
        for (let dia = 1; dia <= celdasRestantes; dia++) {
            const fecha = new Date(año, mes + 1, dia);
            html += this.generarHTMLDia(fecha, true, hoy);
        }

        contenedorDias.innerHTML = html;
        this.aplicarEstilosResponsivos();
    }

    generarHTMLDia(fecha, esOtroMes, hoy) {
        const eventosDia = this.obtenerEventosDia(fecha);
        const esHoy = this.esMismaFecha(fecha, hoy);
        const nombreDia = this.obtenerNombreDia(fecha.getDay());
        const numeroDia = fecha.getDate();
        
        const clases = [
            'calendar-day',
            esOtroMes ? 'other-month' : '',
            esHoy ? 'today' : '',
            this.diaSeleccionado && this.esMismaFecha(fecha, this.diaSeleccionado) ? 'selected' : ''
        ].filter(Boolean).join(' ');

        return `
            <div class="${secHtml(clases)}" 
                 data-date="${fecha.toISOString()}"
                 data-weekday="${secHtml(nombreDia)}"
                 onclick="calendario.seleccionarDia('${fecha.toISOString()}')">
                <div class="day-number">${secHtml(numeroDia)}</div>
                <div class="day-events">
                    ${eventosDia.slice(0, 2).map(evento => `
                        <div class="event-preview ${secHtml(evento.tipo)}" 
                             onclick="event.stopPropagation(); calendario.mostrarDetallesEvento(${secArg(evento.id)})">
                            ${secHtml(evento.titulo)}
                        </div>
                    `).join('')}
                    ${eventosDia.length > 2 ? `
                        <div class="more-events">+${eventosDia.length - 2} más</div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    // ==============================
    // MANEJO DE EVENTOS
    // ==============================
    obtenerEventosDia(fecha) {
        return this.eventos.filter(evento => 
            this.esMismaFecha(new Date(evento.fecha), fecha)
        );
    }

    esMismaFecha(fecha1, fecha2) {
        return fecha1.toDateString() === fecha2.toDateString();
    }

    obtenerNombreDia(diaNumero) {
        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        return dias[diaNumero];
    }

    // ==============================
    // NAVEGACIÓN
    // ==============================
    navegarMes(direccion) {
        this.fechaActual.setMonth(this.fechaActual.getMonth() + direccion);
        this.diaSeleccionado = null;
        this.renderizarCalendario();
    }

    irHoy() {
        this.fechaActual = new Date();
        this.diaSeleccionado = null;
        this.renderizarCalendario();
    }

    // ==============================
    // INTERACCIÓN DEL USUARIO
    // ==============================
    seleccionarDia(fechaISO) {
        const fecha = new Date(fechaISO);
        this.diaSeleccionado = fecha;
        this.renderizarCalendario();
        this.mostrarModalNuevoEvento(fecha);
    }

    cambiarVista(nombreVista) {
        this.vistaActual = nombreVista;
        
        // Actualizar botones activos
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        event.target.classList.add('active');
        
        // Aquí puedes añadir lógica para cambiar entre vistas
        console.log('Cambiando a vista:', nombreVista);
        
        // Por ahora, solo soportamos vista mensual
        if (nombreVista === 'mes') {
            this.renderizarCalendario();
        } else {
            this.mostrarNotificacion(`Vista ${nombreVista} en desarrollo`, 'info');
        }
    }

    // ==============================
    // MODALES
    // ==============================
    mostrarModalNuevoEvento(fecha = null) {
        const modal = document.getElementById('eventModal');
        const titulo = document.getElementById('modal-event-title');
        
        if (fecha) {
            const opciones = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
            const fechaFormateada = fecha.toLocaleDateString('es-ES', opciones);
            titulo.innerHTML = `<i class="fas fa-calendar-plus"></i> Nuevo Evento - ${secHtml(fechaFormateada)}`;
        } else {
            titulo.innerHTML = `<i class="fas fa-calendar-plus"></i> Nuevo Evento`;
        }
        
        modal.style.display = 'flex';
        this.configurarFormularioEvento(fecha);
    }

    ocultarModalNuevoEvento() {
        document.getElementById('eventModal').style.display = 'none';
        this.limpiarFormularioEvento();
    }

    mostrarDetallesEvento(idEvento) {
        const evento = this.eventos.find(e => e.id === idEvento);
        if (!evento) return;

        this.eventoSeleccionado = evento;
        const modal = document.getElementById('eventDetailModal');
        const cuerpoModal = modal.querySelector('.modal-body');
        
        const opciones = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' };
        const fechaEvento = new Date(evento.fecha).toLocaleDateString('es-ES', opciones);

        cuerpoModal.innerHTML = `
            <div class="event-detail-content">
                <h4 class="event-detail-title">${secHtml(evento.titulo)}</h4>
                <div class="event-detail-info">
                    <div class="detail-item">
                        <i class="fas fa-calendar"></i>
                        <span><strong>Fecha:</strong> ${secHtml(fechaEvento)}</span>
                    </div>
                    <div class="detail-item">
                        <i class="fas fa-tag"></i>
                        <span><strong>Tipo:</strong> ${secHtml(this.obtenerNombreTipoEvento(evento.tipo))}</span>
                    </div>
                    <div class="detail-item">
                        <i class="fas fa-user"></i>
                        <span><strong>Creado por:</strong> ${secHtml(evento.creador)}</span>
                    </div>
                </div>
                ${evento.descripcion ? `
                    <div class="event-detail-description">
                        <strong>Descripción:</strong><br>
                        ${secHtml(evento.descripcion)}
                    </div>
                ` : ''}
            </div>
        `;

        modal.style.display = 'flex';
    }

    ocultarDetallesEvento() {
        document.getElementById('eventDetailModal').style.display = 'none';
        this.eventoSeleccionado = null;
    }

    // ==============================
    // GESTIÓN DE EVENTOS
    // ==============================
    configurarFormularioEvento(fecha) {
        const formulario = document.getElementById('eventModal').querySelector('form');
        if (!formulario) return;

        if (fecha) {
            const fechaInput = formulario.querySelector('#event-date');
            const horaInput = formulario.querySelector('#event-time');
            
            if (fechaInput) {
                fechaInput.value = fecha.toISOString().split('T')[0];
            }
            if (horaInput) {
                horaInput.value = '09:00';
            }
        }

        formulario.onsubmit = (e) => this.guardarEvento(e);
    }

    guardarEvento(evento) {
        evento.preventDefault();
        
        // Aquí iría la lógica para guardar el evento
        const formData = new FormData(evento.target);
        const datosEvento = Object.fromEntries(formData);
        
        console.log('Guardando evento:', datosEvento);
        this.mostrarNotificacion('Evento guardado correctamente', 'success');
        this.ocultarModalNuevoEvento();
        
        // Recargar calendario
        this.renderizarCalendario();
    }

    limpiarFormularioEvento() {
        const formulario = document.getElementById('eventModal').querySelector('form');
        if (formulario) {
            formulario.reset();
        }
    }

    // ==============================
    // FILTROS
    // ==============================
    aplicarFiltros() {
        const filtroTipo = document.getElementById('event-type-filter');
        const checkboxesModulos = document.querySelectorAll('.module-filters input[type="checkbox"]');
        
        if (filtroTipo) {
            filtroTipo.addEventListener('change', () => {
                this.renderizarCalendario();
            });
        }

        checkboxesModulos.forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                this.renderizarCalendario();
            });
        });
    }

    obtenerFiltrosActivos() {
        const filtroTipo = document.getElementById('event-type-filter');
        const checkboxesModulos = document.querySelectorAll('.module-filters input[type="checkbox"]:checked');
        
        return {
            tipo: filtroTipo ? filtroTipo.value : 'all',
            modulos: Array.from(checkboxesModulos).map(cb => cb.value)
        };
    }

    // ==============================
    // EVENTOS PRÓXIMOS
    // ==============================
    actualizarEventosProximos() {
        const contenedor = document.getElementById('upcoming-events');
        if (!contenedor) return;

        const eventosProximos = this.obtenerEventosProximos();
        
        if (eventosProximos.length === 0) {
            contenedor.innerHTML = '<div class="no-events">No hay eventos próximos</div>';
            return;
        }

        const html = eventosProximos.map(evento => `
            <div class="upcoming-event" onclick="calendario.mostrarDetallesEvento(${secArg(evento.id)})">
                <div class="upcoming-event-title">${secHtml(evento.titulo)}</div>
                <div class="upcoming-event-date">
                    ${new Date(evento.fecha).toLocaleDateString('es-ES')}
                </div>
            </div>
        `).join('');

        contenedor.innerHTML = html;
    }

    obtenerEventosProximos() {
        const hoy = new Date();
        const unaSemanaDespues = new Date(hoy);
        unaSemanaDespues.setDate(hoy.getDate() + 7);
        
        return this.eventos.filter(evento => {
            const fechaEvento = new Date(evento.fecha);
            return fechaEvento >= hoy && fechaEvento <= unaSemanaDespues;
        }).slice(0, 5); // Máximo 5 eventos
    }

    // ==============================
    // UTILIDADES
    // ==============================
    actualizarTituloPeriodo() {
        const elemento = document.getElementById('current-period-text');
        if (elemento) {
            const opciones = { year: 'numeric', month: 'long' };
            elemento.textContent = this.fechaActual.toLocaleDateString('es-ES', opciones);
        }
    }

    obtenerNombreTipoEvento(tipo) {
        const nombres = {
            'meeting': 'Reunión',
            'appointment': 'Cita',
            'task': 'Tarea',
            'deadline': 'Vencimiento',
            'reminder': 'Recordatorio',
            'custom': 'Personalizado'
        };
        return nombres[tipo] || tipo;
    }

    // ==============================
    // RESPONSIVE
    // ==============================
    aplicarEstilosResponsivos() {
        if (window.innerWidth <= 768) {
            document.querySelectorAll('.calendar-day').forEach(dia => {
                dia.style.cursor = 'pointer';
            });
        }
    }

    // ==============================
    // CONFIGURACIÓN DE EVENT LISTENERS
    // ==============================
    configurarEventListeners() {
        // Navegación
        document.getElementById('prev-period')?.addEventListener('click', () => this.navegarMes(-1));
        document.getElementById('next-period')?.addEventListener('click', () => this.navegarMes(1));
        document.getElementById('today-btn')?.addEventListener('click', () => this.irHoy());

        // Vistas
        document.querySelectorAll('.view-btn').forEach(boton => {
            boton.addEventListener('click', (e) => {
                this.cambiarVista(e.target.closest('.view-btn').dataset.view);
            });
        });

        // Botones de acción
        document.querySelectorAll('[onclick*="openEventModal"]').forEach(boton => {
            boton.addEventListener('click', () => this.mostrarModalNuevoEvento());
        });

        document.querySelectorAll('[onclick*="exportCalendar"]').forEach(boton => {
            boton.addEventListener('click', () => this.exportarCalendario());
        });

        // Cerrar modales
        document.querySelectorAll('.modal-close').forEach(boton => {
            boton.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal-overlay');
                if (modal) modal.style.display = 'none';
            });
        });

        // Cerrar modales haciendo clic fuera
        document.querySelectorAll('.modal-overlay').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.style.display = 'none';
                }
            });
        });

        // Teclado
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                document.querySelectorAll('.modal-overlay').forEach(modal => {
                    modal.style.display = 'none';
                });
            }
        });

        // Responsive
        window.addEventListener('resize', () => {
            this.aplicarEstilosResponsivos();
        });
    }

    // ==============================
    // DATOS DE EJEMPLO
    // ==============================
    cargarEventosEjemplo() {
        this.eventos = [
            {
                id: 1,
                titulo: 'Reunión de equipo',
                fecha: new Date(new Date().getFullYear(), new Date().getMonth(), 15, 10, 0),
                tipo: 'meeting',
                descripcion: 'Reunión semanal del equipo de desarrollo para revisar progresos y planificar próximas tareas.',
                creador: 'María González'
            },
            {
                id: 2,
                titulo: 'Entrega de proyecto',
                fecha: new Date(new Date().getFullYear(), new Date().getMonth(), 20, 17, 0),
                tipo: 'deadline',
                descripcion: 'Fecha límite para la entrega del proyecto principal del cliente.',
                creador: 'Carlos Rodríguez'
            },
            {
                id: 3,
                titulo: 'Revisión mensual',
                fecha: new Date(new Date().getFullYear(), new Date().getMonth(), 25, 9, 0),
                tipo: 'meeting',
                descripcion: 'Revisión mensual de resultados y establecimiento de nuevos objetivos.',
                creador: 'Ana Martínez'
            },
            {
                id: 4,
                titulo: 'Documentación del sistema',
                fecha: new Date(new Date().getFullYear(), new Date().getMonth(), 18, 14, 0),
                tipo: 'task',
                descripcion: 'Completar la documentación técnica del nuevo módulo del sistema.',
                creador: 'Pedro López'
            },
            {
                id: 5,
                titulo: 'Recordatorio: Pago nómina',
                fecha: new Date(new Date().getFullYear(), new Date().getMonth(), 28, 12, 0),
                tipo: 'reminder',
                descripcion: 'Recordatorio para procesar los pagos de nómina del mes.',
                creador: 'Sistema'
            }
        ];
    }

    // ==============================
    // FUNCIONALIDADES ADICIONALES
    // ==============================
    exportarCalendario() {
        this.mostrarNotificacion('Exportando calendario...', 'info');
        // Aquí iría la lógica real de exportación
        setTimeout(() => {
            this.mostrarNotificacion('Calendario exportado correctamente', 'success');
        }, 2000);
    }

    mostrarNotificacion(mensaje, tipo = 'info') {
        // Crear notificación
        const notificacion = document.createElement('div');
        notificacion.className = `notification notification-${tipo}`;
        notificacion.innerHTML = `
            <div class="notification-content">
                <i class="fas fa-${secHtml(this.obtenerIconoNotificacion(tipo))}"></i>
                <span>${secHtml(mensaje)}</span>
            </div>
            <button class="notification-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
            <div class="notification-progress"></div>
        `;
        
        document.body.appendChild(notificacion);
        
        // Auto-eliminar después de 5 segundos
        setTimeout(() => {
            if (notificacion.parentElement) {
                notificacion.remove();
            }
        }, 5000);
    }

    obtenerIconoNotificacion(tipo) {
        const iconos = {
            'success': 'check-circle',
            'error': 'exclamation-circle',
            'warning': 'exclamation-triangle',
            'info': 'info-circle'
        };
        return iconos[tipo] || 'info-circle';
    }
}

// ==============================
// INICIALIZACIÓN GLOBAL
// ==============================
let calendario;

document.addEventListener('DOMContentLoaded', function() {
    calendario = new CalendarioAplicacion();
    
    // Atajos de teclado globales
    document.addEventListener('keydown', function(e) {
        // Ctrl + N para nuevo evento
        if (e.ctrlKey && e.key === 'n') {
            e.preventDefault();
            calendario.mostrarModalNuevoEvento();
        }
        
        // Ctrl + → para siguiente mes
        if (e.ctrlKey && e.key === 'ArrowRight') {
            e.preventDefault();
            calendario.navegarMes(1);
        }
        
        // Ctrl + ← para mes anterior
        if (e.ctrlKey && e.key === 'ArrowLeft') {
            e.preventDefault();
            calendario.navegarMes(-1);
        }
        
        // Ctrl + H para ir a hoy
        if (e.ctrlKey && e.key === 'h') {
            e.preventDefault();
            calendario.irHoy();
        }
    });

    console.log('Calendario A&D completamente cargado y listo');
});

// ==============================
// FUNCIONES GLOBALES PARA HTML
// ==============================
function openEventModal() {
    if (calendario) {
        calendario.mostrarModalNuevoEvento();
    }
}

function closeEventModal() {
    if (calendario) {
        calendario.ocultarModalNuevoEvento();
    }
}

function closeEventDetailModal() {
    if (calendario) {
        calendario.ocultarDetallesEvento();
    }
}

function exportCalendar() {
    if (calendario) {
        calendario.exportarCalendario();
    }
}

// Función para mostrar detalles del evento (compatibilidad con HTML antiguo)
function showEventDetails(eventId) {
    if (calendario) {
        calendario.mostrarDetallesEvento(eventId);
    }
}