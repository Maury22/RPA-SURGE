// ============================================================
// prestaciones/index.js — Módulo PRESTACIONES / PRÓTESIS
// ------------------------------------------------------------
// Todo lo de prestaciones vive en esta carpeta y está separado de medicamentos:
//   - Cola propia:      <datos>/prestaciones_pendientes
//   - Lectores propios: prestaciones/parsers/ (uno por proveedor)
//   - Excel propio:     Escritorio/Registro_Cargas_Prestaciones.xlsx
//   - Procesadas:       Escritorio/Prestaciones_Procesadas_SSSalud
//   - Endpoints:        /api/prestaciones/...
// Del servidor solo recibe herramientas generales (logs, pausa, OCR, clicks del portal).
// ============================================================

const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { crearRobotPrestaciones } = require('./robot');

module.exports = function registrarPrestaciones(ctx) {
    const { app, rutaSeguraDatos, sendLog, notificarFin, bloqueo } = ctx;

    const carpetaPendientes = path.join(rutaSeguraDatos, 'prestaciones_pendientes');
    if (!fs.existsSync(carpetaPendientes)) fs.mkdirSync(carpetaPendientes, { recursive: true });

    const upload = multer({
        storage: multer.diskStorage({
            destination: (req, file, cb) => cb(null, carpetaPendientes),
            filename: (req, file, cb) => cb(null, file.originalname),
        }),
    });

    const robot = crearRobotPrestaciones({ ...ctx, carpetaPendientes, carpetaTrabajo: rutaSeguraDatos });

    app.post('/api/prestaciones/upload', upload.array('archivos'), (req, res) => {
        sendLog(`📥 Prestaciones: se subieron ${req.files.length} archivo(s) a la cola.`);
        res.sendStatus(200);
    });

    app.get('/api/prestaciones/archivos', (req, res) => {
        try { res.json(fs.readdirSync(carpetaPendientes)); } catch (e) { res.status(500).json([]); }
    });

    app.delete('/api/prestaciones/archivos', (req, res) => {
        try {
            const pdfs = fs.readdirSync(carpetaPendientes).filter(f => f.toLowerCase().endsWith('.pdf'));
            pdfs.forEach(f => fs.unlinkSync(path.join(carpetaPendientes, f)));
            sendLog(`🗑️ Cola de prestaciones vaciada: ${pdfs.length} archivo(s) eliminado(s)`);
            res.sendStatus(200);
        } catch (e) { res.status(500).send('Error al vaciar la cola'); }
    });

    app.delete('/api/prestaciones/archivos/:nombreArchivo', (req, res) => {
        const nombre = path.basename(req.params.nombreArchivo);
        const ruta = path.join(carpetaPendientes, nombre);
        try {
            if (!fs.existsSync(ruta)) return res.status(404).send('Archivo no encontrado');
            fs.unlinkSync(ruta);
            sendLog(`🗑️ Archivo removido de la cola de prestaciones: ${nombre}`);
            res.sendStatus(200);
        } catch (e) { res.status(500).send('Error al borrar el archivo'); }
    });

    app.post('/api/prestaciones/start', async (req, res) => {
        // Un solo robot a la vez (comparte el navegador, los logs y el botón Continuar con medicamentos)
        if (bloqueo.ocupado()) return res.status(400).send('El robot ya está corriendo.');
        bloqueo.tomar();
        res.sendStatus(200);
        try {
            await robot.iniciar();
        } catch (e) {
            sendLog(`\n❌ ERROR CRÍTICO DEL ROBOT DE PRESTACIONES: ${e.message}`);
        } finally {
            bloqueo.soltar();
            notificarFin();
        }
    });
};
