// ============================================================
// prestaciones/parsers/sanabo.js — Sanabo (CUIT 30-71553254-5)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Sanabo',
    cuit: '30715532545',
    nombres: [/SANABO/i],
});
