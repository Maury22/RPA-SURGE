// ============================================================
// prestaciones/parsers/ortopedia_alemana.js — Ortopedia Alemana (CUIT 30-54170555-0)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Ortopedia Alemana',
    cuit: '30541705550',
    nombres: [/ORTOPEDIA\s+ALEMANA/i],
});
