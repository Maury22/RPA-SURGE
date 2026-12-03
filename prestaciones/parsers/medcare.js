// ============================================================
// prestaciones/parsers/medcare.js — Medcare (CUIT 30-71418415-2)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Medcare',
    cuit: '30714184152',
    // El nombre y el CUIT del encabezado están impresos en color muy claro y el OCR casi nunca
    // los lee: se reconoce también por el logo ("ED CARE") y la fecha de contrato social.
    nombres: [/MED\s?CARE\s+S\.?R\.?L/i, /\bM?ED\s?CARE\b/, /Con\w{0,3}rato\s+So\w{0,3}al:?\s*13-06-2013/i],
});
