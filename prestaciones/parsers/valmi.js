// ============================================================
// prestaciones/parsers/valmi.js — Valmi (CUIT 30-71062180-9)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Valmi',
    cuit: '30710621809',
    nombres: [/VALMI\s+S\.?R\.?L/i, /valmi\.com/i],
});
