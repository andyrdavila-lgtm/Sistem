// Funciones globales de la aplicación
console.log('App.js cargado - SistemaCOM');

// Manejo básico de errores de API
async function safeApiCall(url, options = {}) {
    try {
        const response = await fetch(url, options);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.warn(`API call failed to ${url}:`, error);
        return { success: false, error: error.message };
    }
}

// Cargar datos de widgets cuando sea necesario
document.addEventListener('DOMContentLoaded', function() {
    // Los widgets se cargarán bajo demanda según el módulo actual
    const currentPath = window.location.pathname;
    console.log('Ruta actual:', currentPath);
});