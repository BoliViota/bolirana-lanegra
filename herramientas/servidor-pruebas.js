// Servidor de pruebas para PC: imita la máquina (misma API que Servidor.java).
// Uso: node herramientas/servidor-pruebas.js   y abre http://localhost:8080/juego/ y http://localhost:8080/panel/
const http = require('http'), fs = require('fs'), path = require('path'), url = require('url'), zlib = require('zlib');
// Conserva lo que escribió la máquina (récords y rondas nuevas) si el celular guarda una copia vieja
function conservar(act, n) {
  if (!('records' in n) && act.records) n.records = act.records;
  if (!act.liga || !n.liga || !Array.isArray(act.liga.rondas)) return;
  n.liga.rondas = n.liga.rondas || [];
  const conocidas = new Set(n.liga.rondas.map((r) => r && r.id).filter(Boolean).concat(n.liga.borradas || []));
  let agrego = false;
  act.liga.rondas.forEach((r) => { if (r && r.id && !conocidas.has(r.id)) { n.liga.rondas.push(r); agrego = true; } });
  if (agrego) n.liga.rondas.forEach((r, i) => { r.n = i + 1; });
}
const APP = path.join(__dirname, '..', 'app', 'src');
const WEBS = [path.join(APP, 'maquina', 'assets', 'web'), path.join(APP, 'main', 'assets', 'web')];
const MEDIA = path.join(require('os').tmpdir(), 'bolirana-media'); fs.mkdirSync(MEDIA, { recursive: true });
const PAQ = path.join(MEDIA, 'paquetes'); fs.mkdirSync(PAQ, { recursive: true });
let config = {}, estado = {}, cmds = [], tecla = { tecla: '', n: 0 };
const esperando = new Set(), esperanEst = new Set(); let estadoN = 0, datosN = 0;
const _push = cmds.push.bind(cmds); cmds.push = (...x) => { const r = _push(...x); [...esperando].forEach(w => w.fin()); return r; };
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.webm': 'audio/webm', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.json': 'application/json' };

// --- zip mínimo (guardar sin comprimir / leer guardado o deflate)
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function zip(files) {
  const partes = [], central = []; let off = 0;
  for (const [n, d] of files) {
    const nb = Buffer.from(n), crc = crc32(d);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(nb.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42);
    partes.push(h, nb, d); central.push(c, nb); off += 30 + nb.length + d.length;
  }
  const cb = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cb.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...partes, cb, e]);
}
function unzip(b) {
  const out = {}; let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  let p = b.readUInt32LE(e + 16); const n = b.readUInt16LE(e + 10);
  for (let i = 0; i < n; i++) {
    const met = b.readUInt16LE(p + 10), cs = b.readUInt32LE(p + 20), ln = b.readUInt16LE(p + 28), lx = b.readUInt16LE(p + 30), lc = b.readUInt16LE(p + 32), lo = b.readUInt32LE(p + 42);
    const nombre = b.slice(p + 46, p + 46 + ln).toString();
    const ini = lo + 30 + b.readUInt16LE(lo + 26) + b.readUInt16LE(lo + 28), d = b.slice(ini, ini + cs);
    out[nombre.split('/').pop()] = met === 8 ? zlib.inflateRawSync(d) : d;
    p += 46 + ln + lx + lc;
  }
  return out;
}
const leerPaq = id => { try { const m = JSON.parse(fs.readFileSync(path.join(PAQ, id, 'paquete.json'))); m.id = id; m.sonidos = m.sonidos || {}; return m; } catch (e) { return null; } };
const guardarPaq = (id, m) => { fs.mkdirSync(path.join(PAQ, id), { recursive: true }); fs.writeFileSync(path.join(PAQ, id, 'paquete.json'), JSON.stringify(m)); };
const borrarSlot = (dir, s) => { for (const f of fs.readdirSync(dir)) if (f.startsWith(s + '.')) fs.unlinkSync(path.join(dir, f)); };

http.createServer((req, res) => {
  const u = url.parse(req.url, true); const r = decodeURIComponent(u.pathname);
  const body = []; req.on('data', d => body.push(d)); req.on('end', () => {
    const b = Buffer.concat(body);
    const json = (o, c = 200) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(typeof o === 'string' ? o : JSON.stringify(o)); };
    if (r === '/') { res.writeHead(302, { Location: '/panel/' }); return res.end(); }
    if (r.startsWith('/api/')) {
      const a = r.slice(5), q = u.query, ok = () => { cmds.push({ accion: 'config' }); datosN++; estadoN++; [...esperanEst].forEach(w => w()); };
      if (a === 'ping') return json({ app: 'bolirana-lanegra', version: 3 });
      if (a === 'info') return json({ ip: '127.0.0.1', puerto: 8080, bt: '', version: '3.0', versionCodigo: 3 });
      if (a === 'config') { if (req.method === 'POST') { const n = JSON.parse(b); n.media = config.media || {}; n.contador = config.contador || { creditos: 0, jugadas: 0 }; if (config.liga && !n.liga) n.liga = config.liga; conservar(config, n); config = n; ok(); return json({ ok: true }); } return json(config); }
      if (a === 'contador') { const d = JSON.parse(b || '{}'); const c = config.contador = config.contador || { creditos: 0, jugadas: 0 }; c.creditos = Math.max(0, c.creditos + (d.delta || 0)); if (d.jugada) c.jugadas++; return json(c); }
      if (a === 'records' && req.method === 'POST') { const d = JSON.parse(b || '{}'); if (!/^[a-z0-9]{1,20}$/.test(d.modo || '')) return json({ ok: false }); config.records = config.records || {}; if (d.lista && d.lista.length) config.records[d.modo] = d.lista; else delete config.records[d.modo]; ok(); return json({ ok: true }); }
      if (a === 'liga/ronda') { const d = JSON.parse(b); config.liga = config.liga || { nombre: 'Liga familiar', puntos: [1000, 800, 600, 400, 400], rondas: [{ n: 1, fecha: '17 dic', resultados: ['Brian', 'Abuela', 'Nadya', 'Juan', 'Caro'], pagaron: 9, aporte: 2000 }, { n: 2, fecha: '', resultados: ['Nadya', 'Erika', 'Juan', 'Brian', 'Luisfer'], pagaron: 8, aporte: 2000 }], aporte: 2000 }; config.liga.rondas = config.liga.rondas || []; d.n = config.liga.rondas.length + 1; config.liga.rondas.push(d); ok(); return json({ ok: true, n: d.n }); }
      if (a === 'subir') {
        const s = q.slot, e = q.ext, n = s + '.' + e;
        if (q.paquete) { const m = leerPaq(q.paquete); if (!m) return json({ ok: false }, 404); const dir = path.join(PAQ, q.paquete); borrarSlot(dir, s); fs.writeFileSync(path.join(dir, n), b); m.sonidos[s] = n + '?v=' + Date.now(); guardarPaq(q.paquete, m); }
        else { borrarSlot(MEDIA, s); fs.writeFileSync(path.join(MEDIA, n), b); config.media = config.media || {}; config.media[s] = n + '?v=' + Date.now(); }
        ok(); return json({ ok: true, archivo: n });
      }
      if (a === 'borrar') {
        if (q.paquete) { const m = leerPaq(q.paquete); if (m) { borrarSlot(path.join(PAQ, q.paquete), q.slot); delete m.sonidos[q.slot]; guardarPaq(q.paquete, m); } }
        else if (config.media) delete config.media[q.slot];
        ok(); return json({ ok: true });
      }
      if (a === 'paquetes') return json(fs.readdirSync(PAQ).map(leerPaq).filter(Boolean));
      if (a === 'paquetes/crear') { const d = JSON.parse(b || '{}'), id = 'p' + Date.now().toString(36); const m = { id, nombre: (d.nombre || 'Mi paquete').slice(0, 40), creado: Date.now(), sonidos: {} }; guardarPaq(id, m); ok(); return json(m); }
      if (a === 'paquetes/renombrar') { const d = JSON.parse(b), m = leerPaq(d.id); if (!m) return json({ ok: false }, 404); m.nombre = d.nombre.slice(0, 40); guardarPaq(d.id, m); ok(); return json({ ok: true }); }
      if (a === 'paquetes/borrar') { fs.rmSync(path.join(PAQ, q.id), { recursive: true, force: true }); ok(); return json({ ok: true }); }
      if (a === 'paquetes/exportar') { const dir = path.join(PAQ, q.id); if (!fs.existsSync(dir)) return json({ ok: false }, 404); res.writeHead(200, { 'Content-Type': 'application/zip' }); return res.end(zip(fs.readdirSync(dir).map(f => [f, fs.readFileSync(path.join(dir, f))]))); }
      if (a === 'paquetes/importar') {
        let fsx; try { fsx = unzip(b); } catch (e) { return json({ ok: false, error: 'No es un paquete de sonidos' }, 400); }
        if (!fsx['paquete.json']) return json({ ok: false, error: 'No es un paquete de sonidos' }, 400);
        const m = JSON.parse(fsx['paquete.json']); const id = /^[a-z0-9]{1,24}$/.test(m.id || '') ? m.id : 'p' + Date.now().toString(36);
        const dir = path.join(PAQ, id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
        const son = {}; for (const [s, f] of Object.entries(m.sonidos || {})) { const base = String(f).split('?')[0]; if (fsx[base]) { fs.writeFileSync(path.join(dir, base), fsx[base]); son[s] = base + '?v=' + Date.now(); } }
        const man = { id, nombre: (m.nombre || 'Paquete importado').slice(0, 40), creado: m.creado || Date.now(), sonidos: son }; guardarPaq(id, man); ok(); return json(man);
      }
      if (a === 'cmd') { cmds.push(JSON.parse(b)); return json({ ok: true }); }
      if (a === 'cmds') {
        const responder = () => { let d = +q.desde; if (!(d >= 0) || d > cmds.length) d = cmds.length; json({ n: cmds.length, cmds: cmds.slice(d) }); };
        const esp = Math.min(20000, +q.esperar || 0);
        if (esp > 0 && +q.desde >= 0 && cmds.length <= +q.desde) { const w = { fin: () => { clearTimeout(w.t); esperando.delete(w); responder(); } }; w.t = setTimeout(w.fin, esp); esperando.add(w); return; }
        return responder();
      }
      if (a === 'estado') {
        if (req.method === 'POST') { estado = JSON.parse(b); estadoN++; [...esperanEst].forEach(w => w()); return json({ ok: true }); }
        const dar = () => json(Object.assign({}, estado, { _n: estadoN, _datos: datosN }));
        const esp = Math.min(15000, +q.esperar || 0);
        if (esp > 0 && +q.desde >= 0 && estadoN <= +q.desde) { const w = () => { clearTimeout(t); esperanEst.delete(w); dar(); }; const t = setTimeout(w, esp); esperanEst.add(w); return; }
        return dar();
      }
      if (a === 'tecla') { if (req.method === 'POST') { tecla = { tecla: JSON.parse(b).tecla, n: tecla.n + 1 }; } return json(tecla); }
      return json({ ok: false }, 404);
    }
    const envia = f => fs.readFile(f, (err, d) => { if (err) { res.writeHead(404); return res.end('404'); } res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
    if (r.includes('..')) { res.writeHead(400); return res.end(); }
    if (r.startsWith('/media/')) return envia(path.join(MEDIA, r.slice(7)));
    const rel = r.endsWith('/') ? r + 'index.html' : r;
    const f = WEBS.map(w => path.join(w, rel)).find(x => fs.existsSync(x)) || path.join(WEBS[0], rel);
    envia(f);
  });
}).listen(8080, () => console.log('Listo. Juego: http://localhost:8080/juego/  Panel: http://localhost:8080/panel/'));
