// ============================================================
// prestaciones/parsers/bio_lap.js — Bio-Lap (CUIT 30-70956065-0)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Bio-Lap',
    cuit: '30709560650',
    nombres: [/BIO\s?-?\s?LAP\b/i, /biolapsa/i],
});
