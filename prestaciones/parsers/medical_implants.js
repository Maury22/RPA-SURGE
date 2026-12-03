// ============================================================
// prestaciones/parsers/medical_implants.js — Medical Implants (CUIT 30-68007278-3)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Medical Implants',
    cuit: '30680072783',
    nombres: [/MEDICAL\s+IMPLANTS/i, /medicalimplants/i],
});
