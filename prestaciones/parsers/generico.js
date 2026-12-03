// ============================================================
// prestaciones/parsers/generico.js — Proveedor no reconocido
// Usa el motor común y toma como CUIT del prestador el primero válido que no sea el receptor.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({ nombre: 'Genérico (prestaciones)', cuit: '', nombres: [] });
