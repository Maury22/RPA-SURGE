// ============================================================
// prestaciones/parsers/spine_argentina.js — Spine Argentina (CUIT 30-70796592-0)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Spine Argentina',
    cuit: '30707965920',
    nombres: [/SPINE\s+ARGENTINA/i],
});
