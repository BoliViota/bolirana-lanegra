// Puente de pruebas: hace de "navegador oculto" de la máquina (NavegadorOculto.java) con un Chromium real.
// La prueba en Java (DescargasMusica + RedHttp de verdad) le habla por HTTP: abrir, js, pedida, cerrar, cookies.
// Reglas iguales a las de la máquina: sin ventanas emergentes, y en el respaldo no cargan scripts de otros sitios.
// Uso: node puente.js <chrome>  → imprime "LISTO <puerto> <json de direcciones>"
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PW_CORE || 'playwright-core');
const { arrancar } = require('./imitaciones');

const AGENTE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

(async () => {
  const cancion = fs.readFileSync(path.join(__dirname, 'cancion-prueba.mp3'));
  const im = await arrancar({ cancion });
  // sin proxy: las imitaciones están en este mismo equipo
  const browser = await chromium.launch({ executablePath: process.argv[2], args: ['--no-proxy-server'] });
  const ctx = await browser.newContext({ userAgent: AGENTE, acceptDownloads: true });
  const pestanas = new Map(), pedidas = new Map();
  const hostDe = (u) => { try { return new URL(u).host; } catch { return ''; } };
  // sitio actual del respaldo: como en ReglasNavegador, si el sitio redirige su página a otro dominio, se muda ahí
  let y2Host = hostDe(im.bases.y2);
  // ventanas emergentes: se cierran (se mira un instante después, cuando ya se sabe si es una pestaña propia)
  ctx.on('page', (p) => setTimeout(() => { if (![...pestanas.values()].includes(p)) p.close().catch(() => {}); }, 100));

  async function pestana(nombre) {
    let p = pestanas.get(nombre);
    if (p && !p.isClosed()) return p;
    p = await ctx.newPage();
    pestanas.set(nombre, p);
    p.on('popup', (x) => x.close().catch(() => {}));
    p.on('download', (d) => { pedidas.set(nombre, d.url()); d.cancel().catch(() => {}); });
    if (nombre === 'y2') {
      y2Host = hostDe(im.bases.y2);
      // Playwright no pasa por route las redirecciones: la página que quedó cargada dice dónde vive ahora el sitio
      p.on('framenavigated', (f) => { if (f === p.mainFrame() && /^http/.test(f.url())) y2Host = hostDe(f.url()); });
      await p.route('**/*', (r) => {
        const req = r.request(), h = hostDe(req.url());
        if (h !== y2Host && (req.resourceType() === 'script' || (req.resourceType() === 'document' && req.frame() !== p.mainFrame()))) return r.abort();
        // navegar a otro sitio = el archivo: se toma la dirección y no se abre
        if (h !== y2Host && req.isNavigationRequest() && req.frame() === p.mainFrame()) { pedidas.set(nombre, req.url()); return r.abort(); }
        return r.continue();
      });
    }
    return p;
  }

  const srv = http.createServer(async (req, res) => {
    let cuerpo = '';
    for await (const c of req) cuerpo += c;
    const o = cuerpo ? JSON.parse(cuerpo) : {};
    const listo = (x) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(x === undefined ? null : x)); };
    try {
      switch (req.url) {
        case '/abrir': { const p = await pestana(o.p); p.goto(o.url).catch(() => {}); return listo(true); }
        case '/js': {
          const p = pestanas.get(o.p);
          if (!p || p.isClosed()) return listo({ r: null });
          // como en la máquina: el resultado se entrega en JSON (o null si la página aún no está)
          const r = await Promise.race([p.evaluate((code) => Promise.resolve((0, eval)(code)).then((v) => JSON.stringify(v === undefined ? null : v)), o.code), new Promise((ok) => setTimeout(() => ok(null), o.ms || 10000))]).catch((e) => { if (process.env.DEPURAR) console.error('js:', e.message); return null; });
          return listo({ r });
        }
        case '/pedida': { const u = pedidas.get(o.p) || null; pedidas.delete(o.p); return listo({ r: u }); }
        case '/cerrar': { const p = pestanas.get(o.p); pestanas.delete(o.p); if (p) await p.close().catch(() => {}); return listo(true); }
        case '/cookies': { const ck = await ctx.cookies(o.url); return listo({ r: ck.map((c) => c.name + '=' + c.value).join('; ') }); }
        case '/log': return listo(im.log);
        case '/fin': listo(true); await browser.close(); im.cerrar(); srv.close(); return;
        default: res.writeHead(404); res.end();
      }
    } catch (e) { res.writeHead(500); res.end(String(e && e.message)); }
  });
  srv.listen(0, '127.0.0.1', () => console.log('LISTO ' + srv.address().port + ' ' + JSON.stringify(im.bases)));
})().catch((e) => { console.error(e); process.exit(1); });
