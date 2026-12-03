// ============================================================
// prestaciones/parsers/vidt.js — Vidt Centro Médico (CUIT 33-58717794-9)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Vidt Centro Médico',
    cuit: '33587177949',
    nombres: [/VIDT\s+CENTRO/i, /vidtcm/i],
});
