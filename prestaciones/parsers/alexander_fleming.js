// ============================================================
// prestaciones/parsers/alexander_fleming.js — Alexander Fleming (CUIT 30-64533797-9)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Alexander Fleming',
    cuit: '30645337979',
    nombres: [/ALEXANDER\s*FLEMING/i, /alexanderfleming/i],
});
