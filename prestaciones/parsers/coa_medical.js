// ============================================================
// prestaciones/parsers/coa_medical.js — C.O.A. Medical Products (CUIT 30-70780683-0)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'C.O.A. Medical Products',
    cuit: '30707806830',
    nombres: [/C\.?\s?O\.?\s?A\.?\s+MEDICAL/i, /coamedical/i],
});
