// ============================================================
// prestaciones/parsers/medtronic.js — Medtronic Latin America (CUIT 30-66004264-0)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Medtronic Latin America',
    cuit: '30660042640',
    nombres: [/MEDTRONIC\s+LATIN\s+AMERICA/i],
});
