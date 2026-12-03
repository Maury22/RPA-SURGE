// ============================================================
// prestaciones/parsers/mevaterapia.js — Mevaterapia (CUIT 30-57160186-5)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Mevaterapia',
    cuit: '30571601865',
    nombres: [/MEVATERAPIA/i],
});
