// ============================================================
// prestaciones/parsers/femani.js — Femani Medical (CUIT 30-70770763-8)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Femani Medical',
    cuit: '30707707638',
    nombres: [/FEMANI/i],
});
