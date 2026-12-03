// ============================================================
// prestaciones/parsers/crosmed.js — Crosmed (CUIT 30-70842959-3)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Crosmed',
    cuit: '30708429593',
    nombres: [/CROSMED/i],
});
