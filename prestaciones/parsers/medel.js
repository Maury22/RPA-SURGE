// ============================================================
// prestaciones/parsers/medel.js — MED-EL Latinoamérica (CUIT 30-69620881-2)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'MED-EL Latinoamérica',
    cuit: '30696208812',
    nombres: [/MED\s?-?\s?EL\s+LATINO/i],
});
