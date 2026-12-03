// ============================================================
// prestaciones/parsers/base.js — Motor de lectura de facturas de PRESTACIONES / PRÓTESIS
// ------------------------------------------------------------
// Totalmente independiente de parsers/ (medicamentos): nada de acá se usa allá ni al revés.
//
// La mayoría de estas facturas son ESCANEOS (la única capa de texto es la firma digital),
// así que el texto viene del OCR y trae errores. Por eso cada dato se busca con varias
// estrategias y el importe se confirma contra el "Son pesos: ..." escrito en letras.
// ============================================================

const CUIT_RECEPTOR = '30654855168'; // Swiss Medical (receptor de todas las facturas)

const MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8,
    septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };

const p2 = n => String(n).padStart(2, '0');
const sinAcentos = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');

// Texto con espacios/tabs colapsados (las líneas se mantienen)
function compactar(texto) {
    return String(texto || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ');
}

// Dígito verificador de CUIT
function cuitValido(c) {
    if (!/^\d{11}$/.test(c)) return false;
    const m = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
    let t = 0;
    for (let i = 0; i < 10; i++) t += Number(c[i]) * m[i];
    let v = 11 - (t % 11);
    if (v === 11) v = 0;
    if (v === 10) v = 9;
    return v === Number(c[10]);
}

// Texto con los separadores entre dígitos quitados ("30-70921726-3" → "30709217263")
function soloDigitosUnidos(texto) {
    return String(texto || '').replace(/(\d)[\s.\-]+(?=\d)/g, '$1');
}

function contieneCuit(texto, cuit) {
    return soloDigitosUnidos(texto).includes(cuit);
}

// ------------------------------------------------------------
// IMPORTES
// ------------------------------------------------------------
const REGEX_MONTO = /(?<![\d.,])\$?\s?(\d{1,3}(?:[.,]\d{3})+[.,]\d{2}|\d{1,12}[.,]\d{2})(?![\d])/g;

function parseMonto(s) {
    const limpio = String(s).replace(/[$\s]/g, '');
    const ult = Math.max(limpio.lastIndexOf('.'), limpio.lastIndexOf(','));
    if (ult === -1) return Number(limpio) || 0;
    const entero = limpio.slice(0, ult).replace(/[.,]/g, '');
    const dec = limpio.slice(ult + 1);
    return Number(`${entero}.${dec}`) || 0;
}

function montosDe(linea) {
    return [...String(linea).matchAll(REGEX_MONTO)].map(m => parseMonto(m[1]));
}

// --- Importe escrito en letras ("Son pesos: ocho millones ... con 34/100") ---
const PALABRAS = {
    un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
    diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
    dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23,
    veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
    treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
    cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300,
    cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600,
    seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800,
    novecientos: 900, novecientas: 900,
};
const esPalabraNumero = t => t in PALABRAS || t === 'mil' || t === 'millon' || t === 'millones';

// Convierte una secuencia de palabras numéricas a número
function palabrasANumero(tokens) {
    let total = 0, actual = 0;
    for (const t of tokens) {
        if (t in PALABRAS) actual += PALABRAS[t];
        else if (t === 'mil') { total += (actual || 1) * 1000; actual = 0; }
        else if (t === 'millon' || t === 'millones') { total += (actual || 1) * 1000000; actual = 0; }
    }
    return total + actual;
}

function leerCentavos(tokens, i) {
    // tokens[i] es lo que sigue a "con" (o a "pesos y").
    // El OCR puede meter texto de otra columna antes de los centavos: se saltean hasta 4 tokens.
    for (let salto = 0; salto <= 4; salto++) {
        const c = leerCentavosEn(tokens, i + salto);
        if (c !== null) return c;
        if (esPalabraNumero(tokens[i + salto] || '')) break; // empezaron palabras numéricas sin "centavos"
    }
    return null;
}

function leerCentavosEn(tokens, i) {
    const t = tokens[i] || '';
    let m = t.match(/^(\d{1,2})\/100$/);
    if (m) return Number(m[1]);
    if (/^\d{1,2}$/.test(t) && /^centavo/.test(tokens[i + 1] || '')) return Number(t);
    const pal = [];
    for (let j = i; j < Math.min(tokens.length, i + 6); j++) {
        if (tokens[j] in PALABRAS || tokens[j] === 'y') pal.push(tokens[j]);
        else if (/^centavo/.test(tokens[j]) && pal.length) return palabrasANumero(pal);
        else break;
    }
    return null;
}

// Devuelve el mayor importe en letras encontrado (o 0)
function importeEnLetras(texto) {
    const norm = sinAcentos(texto).toLowerCase()
        .replace(/\bc\s*\/\s*(\d{1,2})\b/g, ' con $1/100 ');
    const tokens = norm.match(/\d{1,2}\/100|[a-z]+|\d+/g) || [];
    let mejor = 0;
    for (let i = 0; i < tokens.length; i++) {
        if (tokens[i] !== 'son') continue;
        // Buscar la primera palabra numérica dentro de los 4 tokens siguientes ("Son pesos:", "SON Moneda Cor:")
        let j = i + 1;
        while (j < tokens.length && j <= i + 5 && !esPalabraNumero(tokens[j])) j++;
        if (j >= tokens.length || !esPalabraNumero(tokens[j])) continue;

        const pal = [];
        let centavos = 0, ruido = 0;
        for (; j < tokens.length; j++) {
            const t = tokens[j];
            if (esPalabraNumero(t)) { pal.push(t); ruido = 0; continue; }
            if (t === 'y' || t === 'de') { if (t === 'y') pal.push('y'); continue; }
            if (t === 'pesos') {
                if (tokens[j + 1] === 'y') { const c = leerCentavos(tokens, j + 2); if (c !== null) centavos = c; }
                break;
            }
            if (t === 'con') { const c = leerCentavos(tokens, j + 1); if (c !== null) centavos = c; break; }
            // El OCR a veces mete texto de otra columna en el medio de la frase.
            // Solo se tolera si la frase quedó "abierta" (termina en "y" o en una palabra de centenas/mil).
            const abierta = pal.length && (pal[pal.length - 1] === 'y' || /cientos?$|cientas$|^mil$|^millon(es)?$/.test(pal[pal.length - 1]));
            if (abierta && ruido < 10) { ruido++; continue; }
            break;
        }
        const valor = palabrasANumero(pal.filter(p => p !== 'y')) + centavos / 100;
        if (valor > mejor) mejor = valor;
    }
    return Math.round(mejor * 100) / 100;
}

// Total con etiqueta: "TOTAL: 7,181,100.00", "** TOTAL : 10.643.029,51", "Total: $ 126,886,434.53"
function totalEtiquetado(lineas) {
    let ultimo = 0;
    const re = /(?<!SUB\s?)(?<![A-Za-z])TOTAL\b(?!\s*(?:c\/|bruto|neto|unidades|kg|bultos|divisa|items?))[^0-9\n]{0,25}?\$?\s?(\d{1,3}(?:[.,]\d{3})+[.,]\d{2}|\d{1,12}[.,]\d{2})(?![\d])/gi;
    for (const l of lineas) {
        for (const m of l.matchAll(re)) {
            const v = parseMonto(m[1]);
            if (v > 100) ultimo = v;
        }
    }
    return ultimo;
}

// Total en recuadro: encabezado "Subtotal | IVA | ... | Total" y los valores en las líneas de abajo.
// El total es el mayor valor de esa fila. Se usa el ÚLTIMO recuadro de la factura.
function totalEnRecuadro(lineas) {
    let ultimo = 0;
    for (let i = 0; i < lineas.length; i++) {
        if (!/(?<![A-Za-z])TOTAL\b/i.test(lineas[i]) || montosDe(lineas[i]).some(v => v > 100)) continue;
        const valores = [];
        for (let j = i + 1; j <= Math.min(lineas.length - 1, i + 3); j++) valores.push(...montosDe(lineas[j]));
        const max = Math.max(0, ...valores);
        if (max > 100) ultimo = max;
    }
    return ultimo;
}

function extraerImporte(texto) {
    const t = compactar(texto);
    const lineas = t.split('\n');
    const todos = montosDe(t).filter(v => v > 0 && v < 1e11);
    const letras = importeEnLetras(t);
    const etiquetado = totalEtiquetado(lineas);
    const recuadro = totalEnRecuadro(lineas);
    const iguales = (a, b) => Math.abs(a - b) < 0.015;

    // 1) El importe en letras coincide con algún número de la factura → confirmado
    if (letras > 0 && todos.some(v => iguales(v, letras))) return { valor: letras, confirmado: true, origen: 'letras = número' };
    // 2) Total etiquetado
    const numerico = etiquetado || recuadro;
    if (numerico && letras) {
        // Sin confirmación: si el número es menor que las letras, probablemente se tomó un subtotal
        // (el OCR perdió la celda del total) → se usan las letras. Si es mayor, las letras están cortadas.
        return numerico >= letras
            ? { valor: numerico, confirmado: false, origen: 'total (letras no coinciden)' }
            : { valor: letras, confirmado: false, origen: 'letras (total numérico ilegible)' };
    }
    if (numerico) return { valor: numerico, confirmado: !!etiquetado && !!recuadro && iguales(etiquetado, recuadro), origen: etiquetado ? 'total etiquetado' : 'recuadro de totales' };
    if (letras) return { valor: letras, confirmado: false, origen: 'letras' };
    // 3) Último recurso: el mayor monto de la factura
    const max = Math.max(0, ...todos);
    return max ? { valor: max, confirmado: false, origen: 'mayor monto' } : { valor: 0, confirmado: false, origen: '' };
}

// ------------------------------------------------------------
// CAE
// ------------------------------------------------------------
function extraerCae(texto) {
    const t = compactar(texto);
    const candidatos = [];
    for (const m of t.matchAll(/C\.?\s?A\.?\s?E\b\.?(?!\s*A\b)/gi)) {
        let ventana = t.substr(m.index + m[0].length, 45)
            .replace(/^\s*(?:N\s*(?:RO|°|º|\*|o)?\.?|Nro\.?)?\s*[:=.\-]?\s*/i, '');
        // Primer carácter leído como letra (S/B en lugar de 8): "C.A.E. N°S6294906052799"
        ventana = ventana.replace(/^[SB](?=(?:\s?\d){13}(?!\d))/, '8');
        // Ceros de relleno a la izquierda (CAE impreso con 20 dígitos): "C.A.E.: 00000086239212107911"
        ventana = ventana.replace(/^(?:0\s?)+(?=[1-9](?:\s?[0-9]){13}(?![0-9]))/, '');
        const mm = ventana.match(/^([0-9](?:\s?[0-9]){13})(?![0-9])/);
        if (mm) candidatos.push(mm[1].replace(/\s/g, ''));
    }
    const valido = candidatos.find(c => /^[1-9]/.test(c));
    if (valido) return valido;
    // Fallback: 14 dígitos sueltos que empiecen con 7 u 8 (formato habitual de CAE)
    const sueltos = [...t.matchAll(/(?<![0-9])([78][0-9]{13})(?![0-9])/g)].map(x => x[1]);
    return sueltos.length ? sueltos[sueltos.length - 1] : '';
}

// ------------------------------------------------------------
// PUNTO DE VENTA Y NÚMERO
// ------------------------------------------------------------
const CONTEXTO_NO_FACTURA = /(REMITO|RTO|REFERENCIA|ASOCIAD|DESPACHO|LOTE|PRESUPUESTO|ORDEN|O\.?\s?C\.?|PEDIDO|SOCIO|CUENTA|LEGAJO|CBU|AFIL)[^A-Z]{0,12}$/i;

function extraerNumero(texto) {
    const t = compactar(texto);
    // a) PV y número separados por guion/espacio: "N° 0007 - 00006863", "A00011-00004901", "N° 00007 00001960"
    const re = /(?<![0-9])([0-9]{4,5})\s?[-–—]?\s?([0-9]{8})(?![0-9])/g;
    for (const m of t.matchAll(re)) {
        const antes = t.slice(Math.max(0, m.index - 25), m.index);
        if (CONTEXTO_NO_FACTURA.test(antes)) continue;
        if (/[0-9]\s*$/.test(antes)) continue; // parte de un número más largo
        return { puntoVenta: m[1], numeroComprobante: m[2] };
    }
    // b) Pegados después de "Nro": "Comp. Nro: 000400005383"
    const pegado = t.match(/(?:Comp\.?|Comprobante|Factura)\s*(?:N[°º*]?|Nro\.?)\s*:?\s*([0-9]{4,5})([0-9]{8})(?![0-9])/i);
    if (pegado) return { puntoVenta: pegado[1], numeroComprobante: pegado[2] };
    return { puntoVenta: '', numeroComprobante: '' };
}

// ------------------------------------------------------------
// FECHA DE EMISIÓN
// ------------------------------------------------------------
const CONTEXTO_NO_EMISION = /(VTO|VENC|VENCIMIENTO|CX|CIRUG|INICIO|ACTIV|CONTRATO|PAGO|FIRMA|D[IÍ]A|ENTREGA|LOTE|ARRIBO|EMBARQUE|PER[IÍ]ODO|PRESTACI|NACIM|OFICIALIZ)[^0-9]{0,18}$/i;

function normalizarFecha(d, m, a) {
    d = Number(d); m = Number(m); a = Number(a);
    if (a < 100) a += 2000;
    if (!(d >= 1 && d <= 31 && m >= 1 && m <= 12 && a >= 2015 && a <= 2100)) return '';
    return `${p2(d)}/${p2(m)}/${a}`;
}

function extraerFecha(texto) {
    const t = compactar(texto);
    const cands = [];
    // Numéricas: 03/06/2026, 22/7/2026, 11.11.2025, 26/11/25
    for (const m of t.matchAll(/(?<![0-9])([0-9]{1,2})\s?[\/.\-]\s?([0-9]{1,2})\s?[\/.\-]\s?([0-9]{4}|[0-9]{2})(?![0-9])/g)) {
        const f = normalizarFecha(m[1], m[2], m[3]);
        if (f) cands.push({ f, i: m.index });
    }
    // En letras: "10 de Septiembre de 2026", "10 FEBRERO 2026"
    const nombres = Object.keys(MESES).join('|');
    for (const m of sinAcentos(t).matchAll(new RegExp(`(?<![0-9])([0-9]{1,2})\\s+(?:de\\s+)?(${nombres})\\s+(?:de\\s+|del\\s+)?([0-9]{4})`, 'gi'))) {
        const f = normalizarFecha(m[1], MESES[m[2].toLowerCase()], m[3]);
        if (f) cands.push({ f, i: m.index });
    }
    cands.sort((a, b) => a.i - b.i);
    const contexto = c => t.slice(Math.max(0, c.i - 40), c.i);
    // 1) Con etiqueta "Fecha:" / "Fecha de Emisión:" (el OCR a veces pierde la F: "echa:")
    const etiquetada = cands.find(c => /(?:F?echa|FECHA)(?:\s+de\s+Emisi[oó]n)?\s*[:.]?\s*$/i.test(contexto(c)) && !CONTEXTO_NO_EMISION.test(contexto(c)));
    if (etiquetada) return etiquetada.f;
    // 2) La primera fecha que no sea de vencimiento, cirugía, inicio de actividades, firma, etc.
    const libre = cands.find(c => !CONTEXTO_NO_EMISION.test(contexto(c)));
    return libre ? libre.f : '';
}

// ------------------------------------------------------------
// CUIT DEL PRESTADOR (para el genérico; los proveedores conocidos lo tienen fijo)
// ------------------------------------------------------------
function extraerCuitPrestador(texto) {
    for (const m of String(texto || '').matchAll(/(?<![0-9])(3[034]|2[0347])\s?[-–.]?\s?([0-9]{8})\s?[-–.]?\s?([0-9])(?![0-9])/g)) {
        const c = m[1] + m[2] + m[3];
        if (c !== CUIT_RECEPTOR && cuitValido(c)) return c;
    }
    return '';
}

// ------------------------------------------------------------
// TIPO DE COMPROBANTE / EMISIÓN (mismos textos que usa el formulario del portal)
// ------------------------------------------------------------
function tipoComprobante(texto) {
    const t = sinAcentos(texto);
    if (/MiPyME|\bFCE\b|C[oó]d(?:igo)?\.?\s*N?[°º*]?\s*:?\s*20[1-3]\b|FACTURA\s+DE\s+CR[EÉ]DITO/i.test(t)) return 'mipyme';
    if (/C[oó]d(?:igo)?\.?\s*N?[°º*]?\s*:?\s*0?0?6\b|FACTURA\s+B\b/i.test(t)) return 'facturas b';
    if (/C[oó]d(?:igo)?\.?\s*N?[°º*]?\s*:?\s*0?11\b|FACTURA\s+C\b/i.test(t)) return 'facturas c';
    return 'facturas a';
}

function tipoEmision(texto) {
    return /\bC\.?\s?A\.?\s?E\.?\s?A\b/i.test(texto) ? 'anticipada' : 'electr';
}

// ------------------------------------------------------------
// Lectura completa
// ------------------------------------------------------------
function extraerDatosBase(texto, { cuit } = {}) {
    const imp = extraerImporte(texto);
    const nro = extraerNumero(texto);
    return {
        cuit: cuit || extraerCuitPrestador(texto),
        cae: extraerCae(texto),
        fecha: extraerFecha(texto),
        importe: imp.valor ? imp.valor.toFixed(2) : '',
        importeConfirmado: imp.confirmado,
        origenImporte: imp.origen,
        puntoVenta: nro.puntoVenta,
        numeroComprobante: nro.numeroComprobante,
        tipoComprobanteTexto: tipoComprobante(texto),
        tipoEmisionTexto: tipoEmision(texto),
    };
}

// Fábrica de proveedores: cada archivo de proveedor declara su nombre, CUIT y cómo reconocerlo,
// y puede pisar cualquier campo con su propia lógica (opción "ajustar").
function crearProveedor({ nombre, cuit, nombres = [], ajustar, noSoportado }) {
    if (cuit && !cuitValido(cuit)) throw new Error(`CUIT inválido en el proveedor ${nombre}: ${cuit}`);
    return {
        nombre,
        CUIT: cuit,
        noSoportado,
        detectarPorCuit: texto => !!cuit && contieneCuit(texto, cuit),
        detectarPorNombre: texto => nombres.some(re => re.test(texto)),
        extraerDatos(texto) {
            const datos = extraerDatosBase(texto, { cuit });
            return ajustar ? ajustar(datos, texto) : datos;
        },
    };
}

module.exports = {
    CUIT_RECEPTOR, cuitValido, contieneCuit, compactar, sinAcentos, parseMonto, montosDe,
    importeEnLetras, extraerImporte, extraerCae, extraerNumero, extraerFecha, extraerCuitPrestador,
    tipoComprobante, tipoEmision, extraerDatosBase, crearProveedor,
};
