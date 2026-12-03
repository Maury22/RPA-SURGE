// ============================================================
// prestaciones/parsers/ipmag.js — IPMAG (CUIT 30-70802391-0)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'IPMAG',
    cuit: '30708023910',
    nombres: [/I\.?\s?P\.?\s?MAG\b/i, /IPMAGNA/i],
});
