// ============================================================
// prestaciones/parsers/orl_med.js — ORL Med (CUIT 30-71469944-6)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'ORL Med',
    cuit: '30714699446',
    nombres: [/ORL\s?MED\b/i, /orlosh/i],
});
