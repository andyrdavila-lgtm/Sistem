/**
 * Escapado de datos antes de insertarlos en HTML (evita XSS almacenado).
 * Debe cargarse antes que cualquier otro script de la aplicación.
 *
 *   secHtml(v)  texto o atributo:          <td>${secHtml(cliente.nombre)}</td>
 *   secJs(v)    dentro de comillas en on*: onclick="ver('${secJs(p.nombre)}')"
 *   secArg(v)   argumento sin comillas:    onclick="ver(${secArg(p.id)})"
 *   secUrl(v)   href: solo http(s), mailto, tel o rutas relativas
 */
(function () {
    'use strict';

    const HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

    function secHtml(value) {
        if (value === null || value === undefined) return ''; // permite secHtml(x) || 'alternativa'
        return String(value).replace(/[&<>"'`]/g, c => HTML[c]);
    }

    function secJs(value) {
        if (value === null || value === undefined) return '';
        const js = String(value).replace(/[\\'"`<>&\u2028\u2029\r\n$]/g,
            c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
        return secHtml(js);
    }

    function secArg(value) {
        if (value === undefined) return 'undefined';
        if (value === null || typeof value === 'boolean') return String(value);
        if (/^-?\d{1,15}(\.\d+)?$/.test(String(value))) return String(value);
        return secHtml("'") + secJs(value) + secHtml("'");
    }

    function secUrl(value) {
        const url = String(value ?? '').trim();
        const scheme = url.replace(/[\u0000-\u0020]/g, '').match(/^([a-z][a-z0-9+.-]*):/i);
        if (scheme && !/^(https?|mailto|tel)$/i.test(scheme[1])) return '#';
        return secHtml(url);
    }

    Object.assign(window, { secHtml, secJs, secArg, secUrl });
})();
