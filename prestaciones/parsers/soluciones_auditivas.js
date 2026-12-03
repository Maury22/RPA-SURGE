// ============================================================
// prestaciones/parsers/soluciones_auditivas.js — Soluciones Auditivas S.A. / Tecnosalud
// ------------------------------------------------------------
// Emiten una "COMMERCIAL INVOICE" desde Panamá: no es una factura AFIP (no tiene CAE,
// punto de venta ni CUIT del emisor), así que el formulario "Tipo de factura: AFIP" no aplica.
// El robot la deja registrada en el Excel para cargarla a mano y sigue con la próxima.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'Soluciones Auditivas / Tecnosalud (factura del exterior)',
    cuit: '',
    nombres: [/SOLUCIONES\s+AUDITIVAS/i, /TECNOSALUD/i, /COMMERCIAL\s+INVOICE/i],
    noSoportado: 'es una factura comercial del exterior (sin CAE ni CUIT AFIP): cargarla a mano',
});
