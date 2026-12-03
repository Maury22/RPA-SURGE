// ============================================================
// prestaciones/parsers/corpomedica.js — Corpomédica (CUIT 30-62591300-0)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Corpomédica',
    cuit: '30625913000',
    nombres: [/CORPO\s?M[EÉ]DICA/i],
});
