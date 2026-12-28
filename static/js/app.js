/* AMR — comportamiento común: menú, panel de resumen, avisos y tablas en celular. */
(function () {
    'use strict';
    const $ = (s, r = document) => r.querySelector(s);

    /* Aviso no bloqueante. Los módulos pueden definir su propia versión. */
    window.showNotification = function (message, type = 'info', duration = 5000) {
        document.querySelectorAll('.notification').forEach(n => n.remove());
        const iconos = { success: 'check-circle', error: 'exclamation-circle', warning: 'exclamation-triangle' };
        const caja = document.createElement('div');
        caja.className = `notification notification-${type}`;
        caja.setAttribute('role', type === 'error' ? 'alert' : 'status');
        caja.innerHTML = `<div class="notification-content"><i class="fas fa-${iconos[type] || 'info-circle'}"></i><span>${secHtml(message)}</span></div>
            <button type="button" class="notification-close" aria-label="Cerrar aviso"><i class="fas fa-times"></i></button>`;
        caja.querySelector('button').onclick = () => caja.remove();
        document.body.appendChild(caja);
        setTimeout(() => caja.remove(), duration);
    };

    /* Paneles deslizantes: menú (celular) y resumen del módulo */
    let abierto = null;
    function cerrar() {
        if (!abierto) return;
        abierto.panel.classList.remove('abierto');
        abierto.boton.setAttribute('aria-expanded', 'false');
        abierto.boton.focus({ preventScroll: true });
        $('.velo').hidden = true;
        document.body.style.overflow = '';
        abierto = null;
    }
    function conectar(boton, panel) {
        if (!boton || !panel) return;
        boton.hidden = false;
        boton.setAttribute('aria-expanded', 'false');
        boton.addEventListener('click', () => {
            const mismo = abierto && abierto.panel === panel;
            cerrar();
            if (mismo) return;
            panel.classList.add('abierto');
            boton.setAttribute('aria-expanded', 'true');
            $('.velo').hidden = false;
            document.body.style.overflow = 'hidden';
            abierto = { panel, boton };
        });
        panel.addEventListener('click', e => {
            if (abierto && abierto.panel === panel && e.target.closest('a, button, [onclick]')) cerrar();
        });
    }

    /* En celular cada celda muestra el título de su columna */
    function fichas(tabla) {
        const titulos = [...tabla.querySelectorAll('thead th')].map(th => th.textContent.trim());
        if (titulos.length < 3) return;
        tabla.classList.add('fichas');
        tabla.querySelectorAll('tbody tr').forEach(tr => {
            if (tr.cells.length !== titulos.length) return;
            [...tr.cells].forEach((td, i) => { if (titulos[i]) td.dataset.titulo = titulos[i]; });
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        conectar($('#abrirMenu'), $('#menu'));
        conectar($('#abrirResumen'), $('.dashboard-container > .dashboard-sidebar:not(#mobileSidebar)')
            || $('.dashboard-sidebar:not(#mobileSidebar)') || $('.dashboard-sidebar'));
        const velo = $('.velo');
        if (velo) velo.addEventListener('click', cerrar);
        document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });

        /* Administración: mantener iguales el menú, la barra inferior y el título */
        if (typeof window.showSection === 'function') {
            const original = window.showSection;
            const sincronizar = seccion => {
                const item = $(`.menu-item[onclick="showSection('${seccion}')"]`);
                if (item) $('#tituloSeccion').textContent = item.textContent.trim();
                document.querySelectorAll('[data-seccion]').forEach(b =>
                    b.toggleAttribute('aria-current', b.dataset.seccion === seccion));
                window.scrollTo(0, 0);
            };
            window.showSection = seccion => { original(seccion); sincronizar(seccion); };
            document.querySelectorAll('[data-seccion]').forEach(b =>
                b.addEventListener('click', () => window.showSection(b.dataset.seccion)));
            sincronizar('dashboard');
        }

        const revisar = () => document.querySelectorAll('table:not(.calendar-table)').forEach(fichas);
        revisar();
        let espera;
        new MutationObserver(() => { clearTimeout(espera); espera = setTimeout(revisar, 120); })
            .observe(document.body, { childList: true, subtree: true });
    });
})();
