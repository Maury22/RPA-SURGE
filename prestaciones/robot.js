// ============================================================
// prestaciones/robot.js — Carga de facturas de PRESTACIONES / PRÓTESIS en el portal
// ------------------------------------------------------------
// Recorrido propio de prestaciones (la solicitud ya existe en Borrador; no vincula medicamentos):
//   Solicitudes → Borrador → Filtros → CUIL → ícono de factura de la fila del período →
//   Agregar factura → formulario + 4 archivos → Guardar → Inicio → próximo afiliado.
//
// Manejo de errores:
//   - Antes de abrir el formulario (PDF ilegible, afiliado/solicitud no encontrada): se registra
//     en el Excel y se sigue con el próximo afiliado SIN pausa (no hay nada para corregir en la web).
//   - Con el formulario abierto (el portal rechaza algún dato): se pausa para que lo corrijas
//     y guardes a mano; al presionar Continuar se registra y se sigue con el próximo.
// ============================================================

const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const puppeteer = require('puppeteer');
const { crearLector, CAMPOS } = require('./lector');

const CUIT_RECEPTOR = '30654855168';
const ARCHIVO_EXCEL = 'Registro_Cargas_Prestaciones.xlsx';
const CARPETA_PROCESADAS = 'Prestaciones_Procesadas_SSSalud';

function crearRobotPrestaciones(ctx) {
    const {
        carpetaPendientes, carpetaTrabajo, rutaEscritorio, binPoppler, ocrImagen,
        sendLog, esperarBotonWeb, portal,
    } = ctx;
    const { clickearPorTextoPreciso, completarDropdown, clickGuardarVisible, asegurarMenuPrincipal,
        recuperarNavegacionTrasError, formatearMes, fechaHoraActual } = portal;

    const lector = crearLector({ carpetaTrabajo, binPoppler, ocrImagen, log: sendLog });
    const espera = ms => new Promise(r => setTimeout(r, ms));

    function registrarFilaExcel(fila) {
        const arc = path.join(rutaEscritorio, ARCHIVO_EXCEL);
        let filas = [];
        if (fs.existsSync(arc)) filas = xlsx.utils.sheet_to_json(xlsx.readFile(arc).Sheets['Cargas'] || {});
        filas.push(fila);
        const hoja = xlsx.utils.json_to_sheet(filas);
        hoja['!cols'] = [{ wch: 35 }, { wch: 15 }, { wch: 10 }, { wch: 28 }, { wch: 18 }, { wch: 15 }, { wch: 12 }, { wch: 60 }, { wch: 18 }];
        const libro = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(libro, hoja, 'Cargas');
        xlsx.writeFile(libro, arc);
    }

    // Después de Guardar la factura:
    //   OK    → desaparece el formulario (campo "Archivo de factura") o aparece "Vincularle ...".
    //   ERROR → el portal se queda en el formulario con mensajes en rojo.
    async function esperarGuardadoFactura(page) {
        const leerEstado = () => {
            const visible = el => el && el.offsetParent !== null;
            const errores = Array.from(document.querySelectorAll('body *'))
                .filter(el => el.children.length === 0 && visible(el) &&
                    /es obligatori|debe ser|no es v[aá]lid|inv[aá]lid|ya existe|ya fue|no coincide|rechaz|no se pudo/i.test(el.textContent || ''))
                .map(el => el.textContent.trim().replace(/\s+/g, ' '));
            if (errores.length) return 'error:' + [...new Set(errores)].join(' / ');
            const hayVincular = Array.from(document.querySelectorAll('button, a')).some(el => visible(el) && /Vincularle/i.test(el.innerText || ''));
            const hayFormulario = Array.from(document.querySelectorAll('label')).some(el => visible(el) && /Archivo de factura/i.test(el.textContent || ''));
            return hayVincular || !hayFormulario ? 'ok' : 'esperando';
        };
        const limite = Date.now() + 30000;
        while (Date.now() < limite) {
            let estado = 'esperando';
            try { estado = await page.evaluate(leerEstado); } catch (e) { /* navegando */ }
            if (estado === 'ok') { await espera(1500); return; }
            if (estado.startsWith('error:')) throw new Error(`el portal rechazó la factura: ${estado.slice(6)}`);
            await espera(500);
        }
        throw new Error('el portal no confirmó el guardado de la factura (30s)');
    }

    // Recorrido de prestaciones: Solicitudes → Borrador → Filtros → CUIL → ícono de factura
    // (el primero de "Acciones"). Devuelve { numSol, periodo } de la fila elegida.
    // periodoFactura (AAAAMM, del mes de la fecha de la factura) solo desempata si hay varias en Borrador.
    async function buscarSolicitud(page, cuil, periodoFactura) {
        await asegurarMenuPrincipal(page);
        // Posición en pantalla de un ítem del menú lateral con ese texto, SOLO si de verdad se ve
        // (un submenú plegado sigue en la página pero tapado/altura 0: ahí devuelve null).
        const ubicarMenu = t => page.evaluate(txt => {
            const norm = s => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
            const cands = Array.from(document.querySelectorAll('a, span, li, div, p, button'))
                .filter(el => norm(el.innerText) === norm(txt) && !Array.from(el.children).some(h => norm(h.innerText) === norm(txt)));
            const vistos = cands.map(el => {
                const r = el.getBoundingClientRect();
                if (r.width < 2 || r.height < 2) return null;
                const x = r.left + r.width / 2, y = r.top + r.height / 2;
                if (y < 0 || y > window.innerHeight) { el.scrollIntoView({ block: 'center' }); }
                const r2 = el.getBoundingClientRect();
                const cx = r2.left + Math.min(r2.width / 2, 40), cy = r2.top + r2.height / 2;
                const arriba = document.elementFromPoint(cx, cy);
                return arriba && (el.contains(arriba) || arriba.contains(el)) ? { x: cx, y: cy } : null;
            }).filter(Boolean);
            vistos.sort((a, b) => a.x - b.x);   // el del menú lateral (más a la izquierda), no el título de la página
            return vistos[0] || null;
        }, t);
        const clickMenu = async (t, intentos = 10) => {
            for (let i = 0; i < intentos; i++) {
                const p = await ubicarMenu(t);
                if (p) { sendLog(`➡️ Menú: ${t}`); await page.mouse.click(p.x, p.y); return true; }
                await espera(400);
            }
            return false;
        };

        // "Solicitudes" despliega el submenú; "Borrador" se toca recién cuando se ve.
        if (!(await ubicarMenu('Borrador'))) {
            if (!(await clickMenu('Solicitudes'))) throw new Error('no se encontró el menú "Solicitudes"');
            await espera(800);
            if (!(await ubicarMenu('Borrador'))) { await clickMenu('Solicitudes', 3); await espera(800); }   // por si estaba abierto y se cerró
        }
        if (!(await clickMenu('Borrador'))) throw new Error('no se desplegó la opción "Borrador" dentro de Solicitudes');
        await espera(2500);

        const selCuil = '::-p-xpath(//label[contains(translate(., "CUIL", "cuil"), "cuil")]/parent::*//input)';
        const cuilVisible = async () => { try { await page.waitForSelector(selCuil, { visible: true, timeout: 1500 }); return true; } catch (e) { return false; } };
        if (!(await cuilVisible())) { await clickearPorTextoPreciso(page, 'Filtros', 5000); await espera(1200); }
        await page.waitForSelector(selCuil, { visible: true, timeout: 5000 });
        await page.click(selCuil, { clickCount: 3 }); await page.keyboard.press('Backspace');
        await page.type(selCuil, cuil, { delay: 30 }); await page.keyboard.press('Enter');

        sendLog('➡️ Buscando la solicitud en Borrador...');
        // Solo cuentan las filas cuyo CUIL beneficiario es el buscado (la tabla sin filtrar trae otros).
        const hayFilas = c => Array.from(document.querySelectorAll('tbody tr')).some(tr => tr.innerText.includes(c));
        try {
            await page.waitForFunction(hayFilas, { timeout: 6000 }, cuil);
        } catch (e) {
            // Por si el filtro no se aplica con Enter sino con un botón.
            await page.evaluate(() => {
                const b = Array.from(document.querySelectorAll('button')).find(x => x.offsetParent !== null && /^(buscar|filtrar|aplicar)/i.test((x.innerText || '').trim()));
                if (b) b.click();
            });
            try { await page.waitForFunction(hayFilas, { timeout: 8000 }, cuil); }
            catch (e2) { throw new Error(`no hay ninguna solicitud en Borrador para el CUIL ${cuil}`); }
        }
        await espera(1000);

        const r = await page.evaluate((c, p) => {
            const ths = Array.from(document.querySelectorAll('thead th, tr th'));
            const col = rx => ths.findIndex(th => rx.test((th.innerText || '').trim()));
            const iNum = col(/^#$/), iPer = col(/^per[ií]odo$/i);
            const filas = Array.from(document.querySelectorAll('tbody tr')).filter(tr => tr.innerText.includes(c));
            const celda = (tr, i) => (i >= 0 && tr.children[i] ? tr.children[i].innerText.trim() : '');
            // Una sola solicitud en Borrador → esa. Varias → la del período = mes de la fecha de la factura.
            let fila = null;
            if (filas.length === 1) fila = filas[0];
            else if (p) fila = filas.find(tr => celda(tr, iPer) === p) || null;
            if (!fila) return { error: `hay ${filas.length} solicitudes en Borrador para el CUIL (períodos: ${filas.map(tr => celda(tr, iPer)).join(', ') || '¿?'}) y ninguna coincide con el mes de la factura (${p || '¿?'}): cargala a mano` };

            // Ícono de factura: el que tenga "factura" en el título; si no, el PRIMER ícono de Acciones.
            // Nunca el tacho (eliminar) ni el corazón (vincular).
            const prohibido = el => /elimin|borrar|delete|trash|vincul|medicament/i.test((el.getAttribute('title') || '') + ' ' + (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || ''));
            const acciones = fila.children[0];
            const candidatos = Array.from(acciones.querySelectorAll('a, button, [title], svg, i, img, [role="button"]'));
            let btn = candidatos.find(el => /factura/i.test(el.getAttribute('title') || ''));
            if (!btn) btn = candidatos.find(el => !prohibido(el) && !(el.closest && prohibido(el.closest('a, button') || el)));
            if (!btn) return { error: 'no se encontró el ícono de factura en la fila' };
            const clickable = btn.closest('a, button, [role="button"]') || btn;
            clickable.scrollIntoView({ block: 'center' });
            clickable.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
            return { numSol: celda(fila, iNum) || 'S/N', periodo: celda(fila, iPer), titulo: clickable.getAttribute('title') || '' };
        }, cuil, periodoFactura);
        if (r.error) throw new Error(r.error);
        sendLog(`   📄 Solicitud #${r.numSol} (período ${r.periodo || '¿?'}) → abriendo facturas${r.titulo ? ` ("${r.titulo}")` : ''}...`);
        await espera(4000);
        return r;
    }

    async function completarFactura(page, datos, archivos) {
        const bAgF = '::-p-xpath(//*[contains(translate(text(), "AGRE", "agre"), "agregar factura")])';
        await page.waitForSelector(bAgF, { timeout: 10000 }); await page.click(bAgF); await espera(3000);

        await completarDropdown(page, 'Tipo de factura', 'AFIP'); await espera(1000);
        sendLog('✍️ Completando formulario de la factura...');
        await completarDropdown(page, 'Tipo de comprobante', datos.tipoComprobanteTexto);
        await completarDropdown(page, 'Tipo de emisión', datos.tipoEmisionTexto);
        await completarDropdown(page, 'Cuil/Cuit receptor', CUIT_RECEPTOR);

        const escribir = async (selector, valor) => {
            await page.waitForSelector(selector, { timeout: 5000 });
            await page.click(selector, { clickCount: 3 }); await page.keyboard.press('Backspace');
            await page.type(selector, String(valor), { delay: 30 });
        };
        await escribir('input[placeholder*="cuit del prestador" i]', datos.cuit);
        await escribir('input[placeholder*="punto de venta" i]', datos.puntoVenta);
        await escribir('::-p-xpath(//label[contains(., "mero comprobante")]/parent::*//input)', datos.numeroComprobante);
        await escribir('input[placeholder*="fecha" i]', datos.fecha);
        await escribir('input[placeholder*="numero de" i]', datos.cae);
        await escribir('::-p-xpath(//label[contains(., "Importe")]/parent::*//input)', datos.importe);

        sendLog('☁️ Subiendo PDFs...');
        const subir = async (label, archivo) => {
            if (!archivo) return;
            const input = await page.waitForSelector(`::-p-xpath(//label[contains(., "${label}")]/parent::*//input[@type="file"])`, { timeout: 5000 });
            await input.uploadFile(path.join(carpetaPendientes, archivo));
        };
        await subir('Archivo de factura', archivos.factura);
        await subir('Archivo de remito', archivos.remito);
        await subir('Archivo de transferencia', archivos.comprobante);
        await subir('Archivo de orden de pago', archivos.op);
    }

    function moverAProcesadas(archivos) {
        const dir = path.join(rutaEscritorio, CARPETA_PROCESADAS);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir);
        archivos.forEach(f => { try { fs.renameSync(path.join(carpetaPendientes, f), path.join(dir, f)); } catch (e) {} });
    }

    async function iniciar() {
        sendLog('🦴 Iniciando el Robot de PRESTACIONES / PRÓTESIS (solo carga de factura)...');

        let rutaChrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
        if (!fs.existsSync(rutaChrome)) rutaChrome = 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe';
        const browser = await puppeteer.launch({ headless: false, defaultViewport: null, executablePath: fs.existsSync(rutaChrome) ? rutaChrome : undefined });
        try {
            const page = await browser.newPage();
            sendLog('🌐 Navegando al sistema SSSalud...');
            await page.goto('https://cuentas.sssalud.gob.ar/login', { waitUntil: 'networkidle2' });
            await esperarBotonWeb('Inicia sesión manualmente en la ventana que se abrió.', false);

            const todos = fs.readdirSync(carpetaPendientes);
            const facturas = todos.filter(f => /FACTURA/i.test(f) && /\.pdf$/i.test(f));
            if (!facturas.length) { sendLog('❌ No hay archivos de FACTURA en la cola de Prestaciones.'); return; }
            sendLog(`🚀 Procesando ${facturas.length} factura(s) de prestaciones...`);

            for (const archivo of facturas) {
                let etapa = 'Lectura del PDF';
                let formularioAbierto = false;
                let numSol = 'S/N';
                let datos = {};
                let nombre = 'Desconocido', cuil = 'Desconocido', periodo = '';
                let archivosAfil = [archivo];
                const activePage = (await browser.pages()).pop();
                try {
                    sendLog('\n---------------------------------------------------------');
                    sendLog(`📂 Procesando: ${archivo}`);
                    // Formato: "CUIL - NOMBRE - FACTURA.pdf" (el nombre es opcional: "CUIL - FACTURA.pdf").
                    const matchBase = archivo.match(/^(.*?)\s*-\s*FACTURA.*\.pdf$/i);
                    if (!matchBase) throw new Error('el nombre no respeta el formato "CUIL - NOMBRE - FACTURA.pdf"');
                    const baseName = matchBase[1].trim();
                    const partes = baseName.split('-').map(p => p.trim()).filter(Boolean);
                    cuil = (partes[0] || '').replace(/\D/g, '');
                    if (!/^\d{11}$/.test(cuil)) throw new Error(`CUIL inválido en el nombre del archivo ("${partes[0] || ''}"): tiene que ser el primer dato, con 11 dígitos`);
                    nombre = partes.slice(1).join(' - ') || '(sin nombre)';
                    sendLog(`👤 Afiliado: ${nombre} | CUIL: ${cuil}`);

                    archivosAfil = todos.filter(f => f.startsWith(baseName));
                    const archivos = {
                        factura: archivo,
                        remito: archivosAfil.find(f => /REMITO/i.test(f)),
                        comprobante: archivosAfil.find(f => /COMPROBANTE/i.test(f)),
                        op: archivosAfil.find(f => /- OP\b/i.test(f) || / OP\.PDF$/i.test(f)),
                    };

                    datos = await lector.leerFactura(path.join(carpetaPendientes, archivo));
                    sendLog(`   🏥 Proveedor: ${datos.proveedor.nombre}`);
                    if (datos.proveedor.noSoportado) throw new Error(`${datos.proveedor.nombre}: ${datos.proveedor.noSoportado}`);
                    sendLog(`   📋 CUIT ${datos.cuit || '¿?'} | Comprobante ${datos.puntoVenta || '¿?'}-${datos.numeroComprobante || '¿?'} | Fecha ${datos.fecha || '¿?'} | CAE ${datos.cae || '¿?'} | Importe ${datos.importe || '¿?'} | ${datos.tipoComprobanteTexto}`);
                    const faltan = CAMPOS.filter(k => !datos[k]);
                    if (faltan.length) throw new Error(`no se pudieron leer de la factura: ${faltan.join(', ')}`);
                    if (!datos.importeConfirmado) sendLog(`   ⚠️ Importe tomado de "${datos.origenImporte}" (no coincidió con el importe en letras): revisalo en el Excel.`);

                    etapa = 'Búsqueda de solicitud';
                    const mf = String(datos.fecha || '').match(/^\d{1,2}\/(\d{1,2})\/(\d{4})$/);
                    const sol = await buscarSolicitud(activePage, cuil, mf ? `${mf[2]}${mf[1].padStart(2, '0')}` : '');
                    numSol = sol.numSol;
                    if (sol.periodo) periodo = sol.periodo;

                    etapa = 'Carga de factura';
                    formularioAbierto = true;
                    await completarFactura(activePage, datos, archivos);

                    sendLog('💾 Guardando la factura...');
                    await clickGuardarVisible(activePage, 'factura de prestación');
                    await esperarGuardadoFactura(activePage);
                    sendLog('   ✅ Factura guardada.');

                    registrarFila({ nombre, cuil, periodo, datos, numSol, estado: datos.importeConfirmado ? 'Cargado' : `Cargado (revisar importe: ${datos.origenImporte})` });
                    moverAProcesadas(archivosAfil);
                    try { await clickearPorTextoPreciso(activePage, 'Inicio', 3000); await espera(2000); } catch (e) {}
                } catch (error) {
                    sendLog(`❌ Error con ${archivo} (${etapa}): ${error.message}`);
                    if (formularioAbierto) {
                        await esperarBotonWeb(`La factura de ${nombre} no se pudo guardar (${error.message}). Corregila y guardala a mano (o descartala), volvé a Inicio y presioná Continuar.`);
                        registrarFila({ nombre, cuil, periodo, datos, numSol, estado: `Error (${etapa}) — resuelto a mano: ${error.message}` });
                        moverAProcesadas(archivosAfil);
                    } else {
                        // Nada que corregir en la web: se registra y se sigue sin pausa. Los PDFs quedan en la cola.
                        registrarFila({ nombre, cuil, periodo, datos, numSol, estado: `Error (${etapa}): ${error.message}` });
                        if (etapa !== 'Lectura del PDF') await recuperarNavegacionTrasError(activePage);
                        sendLog('⏭️ Se continúa con el próximo afiliado.');
                    }
                }
            }
            sendLog('🎉 ¡FIN DEL PROCESO DE PRESTACIONES!');
        } finally {
            await browser.close().catch(() => {});
        }
    }

    function registrarFila({ nombre, cuil, periodo, datos, numSol, estado }) {
        try {
            registrarFilaExcel({
                'AFILIADO': nombre,
                'CUIL': cuil,
                'PERIODO': periodo,
                'PROVEEDOR': datos.proveedor ? datos.proveedor.nombre : '',
                'N FACTURA': datos.puntoVenta && datos.numeroComprobante ? `${datos.puntoVenta}-${datos.numeroComprobante}` : '',
                'IMPORTE': datos.importe || '',
                'N SOLICITUD': numSol,
                'ESTADO': estado,
                'FECHA DE CARGA': fechaHoraActual(),
            });
            sendLog(`   📊 Registrado en ${ARCHIVO_EXCEL}: ${estado}`);
        } catch (e) {
            sendLog(`   ⚠️ No se pudo escribir en ${ARCHIVO_EXCEL} (¿está abierto?): ${e.message}`);
        }
    }

    return { iniciar };
}

module.exports = { crearRobotPrestaciones };
