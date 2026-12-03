// ============================================================
// prestaciones/parsers/favaloro.js — Fundación Favaloro (CUIT 33-55976886-9)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Fundación Favaloro',
    cuit: '33559768869',
    nombres: [/FAVALORO/i],
});
