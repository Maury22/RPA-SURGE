// ============================================================
// prestaciones/parsers/cemic.js — CEMIC (CUIT 30-54612840-3)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'CEMIC',
    cuit: '30546128403',
    nombres: [/\bCEMIC\b/i],
});
