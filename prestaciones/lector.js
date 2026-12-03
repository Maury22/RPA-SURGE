// ============================================================
// prestaciones/lector.js — Lectura de la factura PDF de una prestación / prótesis
// ------------------------------------------------------------
// Tres pasadas que se complementan (cada dato se toma de la más confiable que lo tenga):
//   1) Capa de texto del PDF (pdftotext). Solo sirve si el PDF es nativo: en los escaneos
//      la única capa de texto es la firma digital ("Firmado digitalmente por ...").
//   2) OCR normal (300 dpi, color) de las primeras páginas.
//   3) OCR a 400 dpi en escala de grises de la página 1, solo si faltan datos o no se
//      reconoció el proveedor (rescata textos en color claro y números chicos).
// ============================================================

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { detectarProveedor } = require('./parsers');

const CAMPOS = ['cuit', 'cae', 'fecha', 'importe', 'puntoVenta', 'numeroComprobante'];
const MAX_PAGINAS_OCR = 3;
const PREFIJO_IMG = 'prestacion-';

function crearLector({ carpetaTrabajo, binPoppler, ocrImagen, log = () => {} }) {
    const exe = nombre => {
        const ruta = binPoppler && path.join(binPoppler, `${nombre}.exe`);
        return ruta && fs.existsSync(ruta) ? ruta : nombre;
    };

    function limpiarImagenes() {
        for (const f of fs.readdirSync(carpetaTrabajo)) {
            if (f.startsWith(PREFIJO_IMG) && f.endsWith('.png')) try { fs.unlinkSync(path.join(carpetaTrabajo, f)); } catch (e) {}
        }
    }

    function textoDelPDF(pdf) {
        try { return execFileSync(exe('pdftotext'), ['-layout', pdf, '-'], { stdio: 'pipe' }).toString('utf8'); } catch (e) { return ''; }
    }

    function cantidadPaginas(pdf) {
        try {
            const info = execFileSync(exe('pdfinfo'), [pdf], { stdio: 'pipe' }).toString();
            return Number((info.match(/Pages:\s+(\d+)/) || [])[1]) || 1;
        } catch (e) { return 1; }
    }

    async function ocrPagina(pdf, pagina, opciones) {
        limpiarImagenes();
        const prefijo = path.join(carpetaTrabajo, `${PREFIJO_IMG}${pagina}`);
        execFileSync(exe('pdftoppm'), [...opciones, '-png', '-f', String(pagina), '-l', String(pagina), pdf, prefijo], { stdio: 'pipe' });
        const img = fs.readdirSync(carpetaTrabajo).find(f => f.startsWith(`${PREFIJO_IMG}${pagina}`) && f.endsWith('.png'));
        if (!img) return '';
        try { return await ocrImagen(path.join(carpetaTrabajo, img)); } finally { limpiarImagenes(); }
    }

    // Une los datos de varias lecturas: cada campo sale de la primera lectura que lo tenga.
    // El importe prefiere una lectura "confirmada" (número = importe en letras).
    function combinar(lecturas) {
        const datos = {};
        for (const c of CAMPOS) datos[c] = (lecturas.find(l => l[c]) || {})[c] || '';
        const imp = lecturas.find(l => l.importe && l.importeConfirmado) || lecturas.find(l => l.importe) || {};
        datos.importe = imp.importe || '';
        datos.importeConfirmado = !!imp.importeConfirmado;
        datos.origenImporte = imp.origenImporte || '';
        const base = lecturas.find(l => l.tipoComprobanteTexto) || {};
        datos.tipoComprobanteTexto = base.tipoComprobanteTexto || 'facturas a';
        datos.tipoEmisionTexto = lecturas.some(l => l.tipoEmisionTexto === 'anticipada') ? 'anticipada' : 'electr';
        return datos;
    }

    const faltantes = d => CAMPOS.filter(c => !d[c]);

    async function leerFactura(pdf) {
        const textos = [];      // todo lo leído, para detectar el proveedor
        const fuentes = [];     // [{ nombre, texto }] en orden de confiabilidad

        const capa = textoDelPDF(pdf);
        if (/C\.?\s?A\.?\s?E\b/i.test(capa)) {
            fuentes.push({ nombre: 'texto del PDF', texto: capa });
            textos.push(capa);
        }

        const evaluar = () => {
            const proveedor = detectarProveedor(textos.join('\n'));
            const lecturas = fuentes.map(f => proveedor.extraerDatos(f.texto));
            return { proveedor, datos: lecturas.length ? combinar(lecturas) : {} };
        };

        let r = evaluar();
        if (!fuentes.length || faltantes(r.datos).length) {
            const paginas = Math.min(cantidadPaginas(pdf), MAX_PAGINAS_OCR);
            let acumulado = '';
            for (let p = 1; p <= paginas; p++) {
                log(`   🔍 OCR de la página ${p}/${paginas}...`);
                acumulado += `\n===== página ${p} =====\n` + await ocrPagina(pdf, p, ['-r', '300']);
                const i = fuentes.findIndex(f => f.nombre === 'OCR');
                if (i === -1) fuentes.push({ nombre: 'OCR', texto: acumulado }); else fuentes[i].texto = acumulado;
                textos.splice(0, textos.length, ...fuentes.map(f => f.texto));
                r = evaluar();
                // Se corta solo si está todo Y el importe está confirmado con las letras:
                // en facturas de varias hojas el total suele estar en la última (ej. Medtronic,
                // cuya página 1 solo trae el SUBTOTAL).
                if (!faltantes(r.datos).length && r.proveedor.CUIT && r.datos.importeConfirmado) break;
            }
        }

        if (faltantes(r.datos).length || !r.proveedor.CUIT) {
            log(`   🔍 Segunda lectura en alta resolución (faltan: ${faltantes(r.datos).join(', ') || 'proveedor'})...`);
            const alta = await ocrPagina(pdf, 1, ['-r', '400', '-gray']);
            fuentes.push({ nombre: 'OCR alta resolución', texto: alta });
            textos.push(alta);
            r = evaluar();
        }

        return { ...r.datos, proveedor: r.proveedor, textoLeido: textos.join('\n') };
    }

    return { leerFactura, CAMPOS };
}

module.exports = { crearLector, CAMPOS };
