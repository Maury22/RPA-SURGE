// ============================================================
// prestaciones/parsers/artrotek.js — Artrotek (CUIT 30-71197403-9)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Artrotek',
    cuit: '30711974039',
    nombres: [/ARTROTEK/i],
});
