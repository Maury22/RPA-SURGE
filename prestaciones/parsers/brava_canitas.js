// ============================================================
// prestaciones/parsers/brava_canitas.js — Brava Cañitas (CUIT 30-71673704-3)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Brava Cañitas',
    cuit: '30716737043',
    nombres: [/BRAVA\s+CA[ÑN]ITAS/i, /BRAVACANITAS/i],
});
