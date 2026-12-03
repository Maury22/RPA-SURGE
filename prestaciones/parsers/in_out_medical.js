// ============================================================
// prestaciones/parsers/in_out_medical.js — In Out Medical (CUIT 30-71132322-4)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'In Out Medical',
    cuit: '30711323224',
    nombres: [/IN\s?OUT\s+MEDICAL/i, /inoutmed/i],
});
