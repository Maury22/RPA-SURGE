// ============================================================
// prestaciones/parsers/cirugia_alemana.js — Cirugía Alemana (CUIT 30-70924765-0)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Cirugía Alemana',
    cuit: '30709247650',
    nombres: [/CIRUG[IÍ]A\s+ALEMANA/i],
});
