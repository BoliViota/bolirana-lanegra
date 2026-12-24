/* Bolirana LaNegra — versión web.
 * Este service worker hace de "máquina": atiende /api/* y /media/* dentro del navegador
 * (misma API que Servidor.java), guardando todo en el propio navegador.
 * Así el juego (juego/) y el panel (panel/) funcionan en GitHub Pages, incluso en pestañas distintas.
 */
'use strict';
const RAIZ = new URL(self.registration.scope).pathname.replace(/\/$/, '');
const ALMACEN = 'bolirana-web-v1';
const KV = RAIZ + '/__kv/';

// Conserva lo que escribió la máquina (récords y rondas nuevas) si el panel guarda una copia vieja
function conservar(act, n) {
  if (!('records' in n) && act.records) n.records = act.records;
  // La clave y la voz natural: una copia vieja que no las traía no las borra
  if (act.ajustes && n.ajustes) ['vozClave', 'vozId', 'vozNombre'].forEach((k) => { if (!(k in n.ajustes) && k in act.ajustes) n.ajustes[k] = act.ajustes[k]; });
  if (!act.liga || !n.liga || !Array.isArray(act.liga.rondas)) return;
  // v sube al terminar, reabrir o borrar una liga: una copia de antes de eso no puede deshacerlo
  if ((Number(n.liga.v) || 0) < (Number(act.liga.v) || 0)) { n.liga = act.liga; return; }
  n.liga.rondas = n.liga.rondas || [];
  // Las borradas se recuerdan: un celular con una copia vieja no las devuelve
  const borradas = Array.from(new Set((act.liga.borradas || []).concat(n.liga.borradas || []))).slice(-100);
  if (borradas.length) n.liga.borradas = borradas;
  const antes = n.liga.rondas.length;
  n.liga.rondas = n.liga.rondas.filter((r) => !(r && r.id && borradas.includes(r.id)));
  const conocidas = new Set(n.liga.rondas.map((r) => r && r.id).filter(Boolean).concat(borradas));
  (n.liga.terminadas || []).forEach((t) => (t.rondas || []).forEach((r) => { if (r && r.id) conocidas.add(r.id); }));
  let agrego = n.liga.rondas.length !== antes;
  act.liga.rondas.forEach((r) => { if (r && r.id && !conocidas.has(r.id)) { n.liga.rondas.push(r); agrego = true; } });
  if (agrego) n.liga.rondas.forEach((r, i) => { r.n = i + 1; });
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  const p = decodeURIComponent(u.pathname);
  if (p.startsWith(RAIZ + '/api/')) e.respondWith(api(e.request, u, p.slice(RAIZ.length + 5)).catch((er) => json({ ok: false, error: String(er) }, 500)));
  else if (p.startsWith(RAIZ + '/media/')) e.respondWith(medio(p.slice(RAIZ.length + 7), e.request.headers.get('range')));
  else if (e.request.method === 'GET' && !e.request.headers.get('range') && !/\.(mp4|webm|apk)$/.test(p)) e.respondWith(archivoApp(e, p));
});

// ------------------------------------------------------------------ la app guardada en el aparato
// Abre al instante desde el propio celular (también sin internet). La versión nueva se baja completa aparte y
// solo entonces reemplaza a la anterior: nunca quedan mezclados archivos de dos versiones.
const APP = 'bolirana-app-';
const BASICOS = ['', 'panel/', 'juego/', 'manifest.webmanifest', 'panel/panel.css', 'panel/panel.js', 'comun/base.js', 'comun/logica.js', 'comun/qrcode.js', 'comun/recorte.js', 'juego/juego.css', 'juego/juego.js', 'juego/ajustes.js', 'juego/musica.js', 'juego/sonido.js', 'juego/fx/cambiar.wav', 'juego/fx/aceptar.wav', 'juego/fx/entrada.wav', 'juego/fx/destello.wav', 'juego/fx/tiempo.wav', 'juego/fx/tic.wav', 'juego/fx/premio.wav', 'img/favicon.png', 'img/logo-rana-96.png', 'img/fondo-taberna.jpg', 'img/fondo-inicio-ext.jpg', 'img/logo-rana-512.png', 'fuentes/barlow-700i.woff2', 'fuentes/barlow-800i.woff2', 'fuentes/bungee-400.woff2', 'fuentes/chakra-600.woff2', 'fuentes/chakra-700.woff2', 'fuentes/doto-900.woff2', 'fuentes/fuentes.css', 'fuentes/inter-400.woff2', 'fuentes/inter-500.woff2', 'fuentes/inter-600.woff2', 'fuentes/inter-700.woff2', 'fuentes/inter-800.woff2', 'img/ranas/mini/1.jpg', 'img/ranas/mini/2.jpg', 'img/ranas/mini/3.jpg', 'img/ranas/mini/4.jpg', 'img/ranas/mini/5.jpg', 'img/ranas/mini/6.jpg', 'img/ranas/mini/7.jpg', 'img/ranas/mini/8.jpg', 'img/ranas/mini/9.jpg', 'img/ranas/mini/10.jpg', 'img/ranas/mini/11.jpg', 'img/ranas/mini/12.jpg', 'img/ranas/mini/13.jpg', 'img/ranas/mini/14.jpg', 'img/ranas/mini/15.jpg', 'img/ranas/mini/16.jpg', 'img/ranas/mini/17.jpg', 'img/ranas/mini/18.jpg', 'img/ranas/mini/19.jpg'];
let vigente = null;   // { cache, marca }
async function appVigente() { if (!vigente) vigente = await leer('app', null) || { cache: '', marca: '' }; return vigente; }
async function archivoApp(e, p) {
  const v = await appVigente();
  if (!v.cache) return fetch(e.request);
  const c = await caches.open(v.cache), clave = p.replace(/index\.html$/, '');
  const g = await c.match(clave);
  if (g) return g;
  const r = await fetch(e.request);
  if (r.ok && r.status === 200 && !r.redirected) { const copia = r.clone(); e.waitUntil(c.put(clave, copia).catch(() => { })); }
  return r;
}
const marcaDe = (r) => r.headers.get('etag') || r.headers.get('last-modified') || '';
let revisando = null;
function revisarVersion() { return revisando || (revisando = revisarYa().catch(() => { }).then(() => { revisando = null; })); }
async function revisarYa() {
  const v = await appVigente();
  const cab = await fetch(RAIZ + '/panel/panel.js', { method: 'HEAD', cache: 'no-store' });
  const marca = cab.ok ? marcaDe(cab) : '';
  if (!marca || marca === v.marca) return;
  const nombre = APP + Date.now(), c = await caches.open(nombre);
  try {
    await Promise.all(BASICOS.map(async (x) => {
      const r = await fetch(RAIZ + '/' + x, { cache: 'reload' });
      if (!r.ok) throw new Error(x);
      await c.put(RAIZ + '/' + x, r);
    }));
  } catch (er) { await caches.delete(nombre); throw er; }
  const habia = !!v.cache;
  vigente = { cache: nombre, marca };
  await guardar('app', vigente);
  for (const k of await caches.keys()) if (k.startsWith(APP) && k !== nombre) await caches.delete(k);
  if (habia) for (const cl of await self.clients.matchAll({ type: 'window' })) cl.postMessage({ tipo: 'version' });
}
self.addEventListener('message', (e) => { if (e.data && e.data.tipo === 'revisar') e.waitUntil(revisarVersion()); });

// ------------------------------------------------------------------ almacenamiento
let cache = null;
const abrir = async () => cache || (cache = await caches.open(ALMACEN));
async function leer(k, def) { const r = await (await abrir()).match(KV + k); return r ? r.json() : def; }
async function guardar(k, v) { await (await abrir()).put(KV + k, new Response(JSON.stringify(v), { headers: { 'Content-Type': 'application/json' } })); }
async function guardarArchivo(ruta, datos, tipo) { await (await abrir()).put(RAIZ + '/media/' + ruta, new Response(datos, { headers: { 'Content-Type': tipo || mime(ruta) } })); }
async function borrarArchivo(ruta) { await (await abrir()).delete(RAIZ + '/media/' + ruta); }
async function listarArchivos(prefijo) {
  const ks = await (await abrir()).keys();
  return ks.map((r) => decodeURIComponent(new URL(r.url).pathname)).filter((x) => x.startsWith(RAIZ + '/media/' + prefijo)).map((x) => x.slice((RAIZ + '/media/').length));
}
async function leerArchivo(ruta) { const r = await (await abrir()).match(RAIZ + '/media/' + ruta); return r ? new Uint8Array(await r.arrayBuffer()) : null; }

// Una sola cola de escritura para que dos pestañas no se pisen
let cadena = Promise.resolve();
const enOrden = (f) => (cadena = cadena.then(f, f));

const json = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { 'Content-Type': 'application/json' } });
const MIMES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/mp4', ogg: 'audio/ogg', webm: 'audio/webm', wav: 'audio/wav', mp4: 'video/mp4' };
function mime(n) { const m = /\.([a-z0-9]+)$/i.exec(n || ''); return (m && MIMES[m[1].toLowerCase()]) || 'application/octet-stream'; }

// El iPhone pide el audio por partes (Range) y si no recibe 206 no lo reproduce
async function medio(ruta, rango) {
  const r = await (await abrir()).match(RAIZ + '/media/' + ruta.split('?')[0]);
  if (!r) return new Response('', { status: 404 });
  const tipo = r.headers.get('Content-Type') || mime(ruta);
  const datos = await r.arrayBuffer(), largo = datos.byteLength;
  const m = rango && /bytes=(\d*)-(\d*)/.exec(rango);
  if (m && largo) {
    let ini = m[1] === '' ? Math.max(0, largo - Number(m[2] || 0)) : Number(m[1]);
    let fin = m[1] !== '' && m[2] !== '' ? Math.min(Number(m[2]), largo - 1) : largo - 1;
    if (ini >= largo || ini > fin) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + largo } });
    return new Response(datos.slice(ini, fin + 1), { status: 206, headers: { 'Content-Type': tipo, 'Accept-Ranges': 'bytes', 'Content-Range': 'bytes ' + ini + '-' + fin + '/' + largo, 'Content-Length': String(fin - ini + 1) } });
  }
  return new Response(datos, { status: 200, headers: { 'Content-Type': tipo, 'Accept-Ranges': 'bytes', 'Content-Length': String(largo) } });
}

const LIGA = { nombre: 'Liga familiar', puntos: [1000, 800, 600, 400, 400], rondas: [{ n: 1, fecha: '17 dic', resultados: ['Brian', 'Abuela', 'Nadya', 'Juan', 'Caro'], pagaron: 9, aporte: 2000 }, { n: 2, fecha: '', resultados: ['Nadya', 'Erika', 'Juan', 'Brian', 'Luisfer'], pagaron: 8, aporte: 2000 }], aporte: 2000 };
const limpio = (v, re) => (v && re.test(v.toLowerCase()) ? v.toLowerCase() : null);

// ------------------------------------------------------------------ API
async function api(req, u, a) {
  const q = Object.fromEntries(u.searchParams), post = req.method === 'POST';
  const cuerpo = post ? new Uint8Array(await req.arrayBuffer()) : new Uint8Array(0);
  const texto = () => new TextDecoder().decode(cuerpo) || '{}';
  const avisar = () => agregarCmd({ accion: 'config' });   // ya dentro de enOrden

  switch (a) {
    case 'ping': return json({ app: 'bolirana-lanegra', version: 3, web: true });
    case 'info': return json({ ip: '', puerto: 0, bt: '', version: 'web', web: true });
    case 'config':
      if (!post) return json(await leer('config', {}));
      return enOrden(async () => {
        const n = JSON.parse(texto()), act = await leer('config', {});
        n.media = act.media || {}; n.contador = act.contador || { creditos: 0, jugadas: 0 };
        if (!n.liga && act.liga) n.liga = act.liga;
        conservar(act, n);
        await guardar('config', n); await avisar(); return json({ ok: true });
      });
    case 'records':
      return enOrden(async () => {
        const d = JSON.parse(texto() || '{}'), cfg = await leer('config', {});
        if (!/^[a-z0-9]{1,20}$/.test(d.modo || '')) return json({ ok: false }, 400);
        cfg.records = cfg.records || {};
        if (d.lista && d.lista.length) cfg.records[d.modo] = d.lista; else delete cfg.records[d.modo];
        await guardar('config', cfg); await avisar(); return json({ ok: true });
      });
    case 'contador':
      return enOrden(async () => {
        const d = JSON.parse(texto()), cfg = await leer('config', {});
        const c = cfg.contador = cfg.contador || { creditos: 0, jugadas: 0 };
        c.creditos = Math.max(0, (c.creditos || 0) + (d.delta || 0)); if (d.jugada) c.jugadas = (c.jugadas || 0) + 1;
        await guardar('config', cfg); return json(c);
      });
    case 'liga/ronda':
      return enOrden(async () => {
        const d = JSON.parse(texto()), cfg = await leer('config', {});
        cfg.liga = cfg.liga || JSON.parse(JSON.stringify(LIGA)); cfg.liga.rondas = cfg.liga.rondas || [];
        const R = cfg.liga.rondas;
        if (d.quitar) {
          cfg.liga.borradas = (cfg.liga.borradas || []).concat(d.quitar).slice(-100);
          cfg.liga.rondas = R.filter((r) => r.id !== d.quitar); cfg.liga.rondas.forEach((r, i) => { r.n = i + 1; });
        } else {
          // Si llega repetida (se reintentó porque se perdió la respuesta) no se suma dos veces
          const ya = R.find((r) => d.id && r.id === d.id); if (ya) return json({ ok: true, n: ya.n });
          d.n = R.length + 1; R.push(d);
        }
        await guardar('config', cfg); await avisar(); return json({ ok: true, n: d.n });
      });
    case 'subir':
      return enOrden(async () => {
        const s = limpio(q.slot, /^[a-z0-9_]{1,60}$/), e = limpio(q.ext, /^[a-z0-9]{1,5}$/), paq = limpio(q.paquete, /^[a-z0-9]{1,24}$/);
        if (!s || !e || !cuerpo.length) return json({ ok: false, error: 'datos inválidos' }, 400);
        const n = s + '.' + e, v = n + '?v=' + Date.now(), tipo = req.headers.get('Content-Type');
        if (paq) {
          const m = await leer('paq_' + paq, null); if (!m) return json({ ok: false }, 404);
          for (const f of await listarArchivos('paquetes/' + paq + '/' + s + '.')) await borrarArchivo(f);
          await guardarArchivo('paquetes/' + paq + '/' + n, cuerpo, tipo); m.sonidos[s] = v; await guardar('paq_' + paq, m);
        } else {
          for (const f of await listarArchivos(s + '.')) await borrarArchivo(f);
          await guardarArchivo(n, cuerpo, tipo);
          const cfg = await leer('config', {}); cfg.media = cfg.media || {}; cfg.media[s] = v; await guardar('config', cfg);
        }
        await avisar(); return json({ ok: true, archivo: n });
      });
    case 'borrar':
      return enOrden(async () => {
        const s = limpio(q.slot, /^[a-z0-9_]{1,60}$/), paq = limpio(q.paquete, /^[a-z0-9]{1,24}$/);
        if (s && paq) {
          const m = await leer('paq_' + paq, null);
          if (m) { for (const f of await listarArchivos('paquetes/' + paq + '/' + s + '.')) await borrarArchivo(f); delete m.sonidos[s]; await guardar('paq_' + paq, m); }
        } else if (s) {
          for (const f of await listarArchivos(s + '.')) await borrarArchivo(f);
          const cfg = await leer('config', {}); if (cfg.media) delete cfg.media[s]; await guardar('config', cfg);
        }
        await avisar(); return json({ ok: true });
      });
    case 'paquetes': {
      const ids = await leer('paquetes', []);
      return json((await Promise.all(ids.map((id) => leer('paq_' + id, null)))).filter(Boolean));
    }
    case 'paquetes/crear':
      return enOrden(async () => {
        const d = JSON.parse(texto()), id = 'p' + Date.now().toString(36);
        const m = { id, nombre: String(d.nombre || 'Mi paquete').slice(0, 40), creado: Date.now(), sonidos: {} };
        await guardar('paq_' + id, m); await guardar('paquetes', (await leer('paquetes', [])).concat(id)); await avisar(); return json(m);
      });
    case 'paquetes/renombrar':
      return enOrden(async () => {
        const d = JSON.parse(texto()), m = await leer('paq_' + d.id, null); if (!m) return json({ ok: false }, 404);
        m.nombre = String(d.nombre || '').slice(0, 40); await guardar('paq_' + d.id, m); await avisar(); return json({ ok: true });
      });
    case 'paquetes/borrar':
      return enOrden(async () => {
        const id = limpio(q.id, /^[a-z0-9]{1,24}$/);
        if (id) { for (const f of await listarArchivos('paquetes/' + id + '/')) await borrarArchivo(f); await (await abrir()).delete(KV + 'paq_' + id); await guardar('paquetes', (await leer('paquetes', [])).filter((x) => x !== id)); }
        await avisar(); return json({ ok: true });
      });
    case 'paquetes/exportar': {
      const m = await leer('paq_' + q.id, null); if (!m) return json({ ok: false }, 404);
      const files = [['paquete.json', new TextEncoder().encode(JSON.stringify(m))]];
      for (const f of await listarArchivos('paquetes/' + q.id + '/')) files.push([f.split('/').pop(), await leerArchivo(f)]);
      return new Response(zip(files), { headers: { 'Content-Type': 'application/zip' } });
    }
    case 'paquetes/importar':
      return enOrden(async () => {
        let fs; try { fs = await unzip(cuerpo); } catch (e) { return json({ ok: false, error: 'No es un paquete de sonidos' }, 400); }
        if (!fs['paquete.json']) return json({ ok: false, error: 'No es un paquete de sonidos' }, 400);
        const m = JSON.parse(new TextDecoder().decode(fs['paquete.json']));
        const id = /^[a-z0-9]{1,24}$/.test(m.id || '') ? m.id : 'p' + Date.now().toString(36);
        for (const f of await listarArchivos('paquetes/' + id + '/')) await borrarArchivo(f);
        const son = {};
        for (const [s, f] of Object.entries(m.sonidos || {})) {
          const base = String(f).split('?')[0];
          if (/^[a-z0-9_]{1,60}$/.test(s) && fs[base]) { await guardarArchivo('paquetes/' + id + '/' + base, fs[base]); son[s] = base + '?v=' + Date.now(); }
        }
        const man = { id, nombre: String(m.nombre || 'Paquete importado').slice(0, 40), creado: m.creado || Date.now(), sonidos: son };
        await guardar('paq_' + id, man);
        const ids = await leer('paquetes', []); if (!ids.includes(id)) await guardar('paquetes', ids.concat(id));
        await avisar(); return json(man);
      });
    case 'cmd': {
      const o = JSON.parse(texto());
      if (['launcher', 'salir', 'redPropia', 'actualizar', 'buscarActualizacion'].includes(o.accion)) return json({ ok: true, web: true });
      await encolar(o); return json({ ok: true });
    }
    case 'cmds': {
      let c = await leer('cmds', { base: 0, lista: [] });
      const esp = Math.min(15000, +q.esperar || 0);
      if (esp > 0 && +q.desde >= 0 && c.base + c.lista.length <= +q.desde) {
        await new Promise((ok) => { const w = () => { clearTimeout(t); esperan.delete(w); ok(); }; const t = setTimeout(w, esp); esperan.add(w); });
        c = await leer('cmds', { base: 0, lista: [] });
      }
      const fin = c.base + c.lista.length;
      let d = +q.desde; if (!(d >= 0) || d > fin) d = fin;
      return json({ n: fin, cmds: c.lista.slice(Math.max(0, d - c.base)) });
    }
    case 'estado': {
      if (post) { const e = JSON.parse(texto()); e._n = (await leer('estadoN', 0)) + 1; await guardar('estadoN', e._n); await guardar('estado', e); [...esperanEst].forEach((w) => w()); return json({ ok: true }); }
      const esp = Math.min(12000, +q.esperar || 0);
      if (esp > 0 && +q.desde >= 0 && (await leer('estadoN', 0)) <= +q.desde) await new Promise((ok) => { const w = () => { clearTimeout(t); esperanEst.delete(w); ok(); }; const t = setTimeout(w, esp); esperanEst.add(w); });
      return json(await leer('estado', {}));
    }
    case 'tecla':
      return enOrden(async () => {
        const t = await leer('tecla', { tecla: '', n: 0 });
        if (post) { const n = { tecla: JSON.parse(texto()).tecla, n: t.n + 1 }; await guardar('tecla', n); return json(n); }
        return json(t);
      });
    default: return json({ ok: false }, 404);
  }
}

const esperan = new Set();   // pantallas esperando comandos nuevos
const esperanEst = new Set(); // paneles esperando cambios del estado
async function agregarCmd(o) {
  o.t = Date.now();
  const c = await leer('cmds', { base: 0, lista: [] });
  c.lista.push(o); while (c.lista.length > 200) { c.lista.shift(); c.base++; }
  await guardar('cmds', c);
  [...esperan].forEach((w) => w());
}
const encolar = (o) => enOrden(() => agregarCmd(o));

// ------------------------------------------------------------------ zip mínimo (paquetes .blsonidos)
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
function crc32(b) { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function zip(files) {
  const partes = [], central = []; let off = 0;
  for (const [n, d] of files) {
    const nb = new TextEncoder().encode(n), crc = crc32(d);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nb.length, true);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    partes.push(new Uint8Array(h.buffer), nb, d); central.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + d.length;
  }
  const tc = central.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, tc, true); e.setUint32(16, off, true);
  return new Blob([...partes, ...central, new Uint8Array(e.buffer)]);
}
async function unzip(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = {};
  let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
  for (let i = 0; i < n; i++) {
    const met = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), ln = v.getUint16(p + 28, true), lx = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const nombre = new TextDecoder().decode(b.slice(p + 46, p + 46 + ln)).split('/').pop();
    const ini = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), d = b.slice(ini, ini + cs);
    out[nombre] = met === 8 ? new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : d;
    p += 46 + ln + lx + lc;
  }
  return out;
}
