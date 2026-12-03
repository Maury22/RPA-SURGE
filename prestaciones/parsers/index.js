// ============================================================
// prestaciones/parsers/index.js — Despachador de proveedores de PRESTACIONES / PRÓTESIS
// Independiente de parsers/index.js (medicamentos).
//
// Detección en dos pasadas:
//   1) por CUIT del emisor (lo más confiable; el OCR suele leerlo bien)
//   2) por nombre / mail / web del proveedor
// Ojo: en las descripciones aparecen marcas de otros (ej. In Out vende "MARCA MEDTRONIC"),
// por eso los nombres buscan la razón social completa y el CUIT va primero.
// ============================================================

const fs = require('fs');
const path = require('path');
const generico = require('./generico');

const NO_SON_PROVEEDORES = new Set(['index.js', 'base.js', 'generico.js']);

const PROVEEDORES = fs.readdirSync(__dirname)
    .filter(f => f.endsWith('.js') && !NO_SON_PROVEEDORES.has(f))
    .sort()
    .map(f => require(path.join(__dirname, f)));

function detectarProveedor(texto) {
    return PROVEEDORES.find(p => p.detectarPorCuit(texto))
        || PROVEEDORES.find(p => p.detectarPorNombre(texto))
        || generico;
}

module.exports = { PROVEEDORES, detectarProveedor, generico };
