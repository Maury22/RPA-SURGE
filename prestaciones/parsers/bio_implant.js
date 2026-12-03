// ============================================================
// prestaciones/parsers/bio_implant.js — Bio Implant (CUIT 30-70921726-3)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Bio Implant',
    cuit: '30709217263',
    nombres: [/BIO\s?-?\s?IMPLANT/i, /bioprot/i],
});
