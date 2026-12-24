// Imitaciones de las páginas que usa DMusic en la máquina, para probar sin internet:
//  · DFree (misma API: aviso legal, /download async, estado, archivo final)
//  · el respaldo de YouTube (misma página: #ID/mp3 → convertir → botón Download)
//  · la búsqueda de YouTube (ytInitialData con videoRenderer)
// Cada una en su propia dirección (127.0.0.2/3/4), como sitios distintos.
// Como pasó de verdad: DFree y el respaldo se mudaron de dominio. La dirección vieja redirige a la nueva (127.0.0.7 y
// 127.0.0.6), y la página de DFree tarda en cargar (internet lento). Con { mudanza: false } se comportan como antes.
// Uso: require('./imitaciones').arrancar({ cancion }) → { bases, log, cerrar }
'use strict';
const http = require('http');

function arrancar({ cancion, puerto = 0, mudanza = true }) {
  const log = { mudanzas: { dfree: 0, y2: 0 }, dfree: { pedidos: [], sinAviso: 0, estados: 0, archivos: 0, archivoSinCookie: 0 }, y2: { paginas: 0, anuncios: 0, archivos: 0, popups: 0 }, yt: { busquedas: [] } };
  const servidores = [];
  const escuchar = (host, manejar) => new Promise((ok) => {
    const s = http.createServer((req, res) => { manejar(req, res).catch((e) => { res.writeHead(500); res.end(String(e)); }); });
    s.listen(puerto, host, () => ok({ s, base: `http://${host}:${s.address().port}` }));
    servidores.push(s);
  });
  const json = (res, o, st = 200) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const html = (res, h) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(h); };
  const cookie = (req, k) => (String(req.headers.cookie || '').split(/;\s*/).find((x) => x.startsWith(k + '=')) || '').split('=')[1] || '';
  const mandarAudio = async (res, extra = {}) => {
    res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': String(cancion.length), 'content-disposition': 'attachment; filename="audio.mp3"', ...extra });
    for (let i = 0; i < cancion.length; i += 32768) { res.write(cancion.subarray(i, i + 32768)); await new Promise((r) => setTimeout(r, 4)); }
    res.end();
  };

  const trabajos = new Map();
  const dfree = async (req, res) => {
    const u = new URL(req.url, 'http://x');
    const aviso = Number(cookie(req, 'noadsdl_lawful_ack')) > Date.now(), cabecera = req.headers['x-noadsdl-lawful-ack'] === '1';
    if (u.pathname === '/download') {
      if (!aviso || !cabecera) { log.dfree.sinAviso++; return json(res, { error: 'Please confirm lawful use.' }, 403); }
      const url = u.searchParams.get('url') || '';
      log.dfree.pedidos.push({ url, formato: u.searchParams.get('format'), kbps: u.searchParams.get('audio_bitrate') });
      if (/OCUPA|MALO/.test(url)) return json(res, { status: 'error', detail: 'Server overloaded, try again later.' }, 503);
      if (/PRIVA/.test(url)) return json(res, { status: 'error', detail: 'This video is private.' }, 400);
      const id = 'j' + (trabajos.size + 1); trabajos.set(id, 0);
      return json(res, { status: 'queued', status_url: '/api/download-status/' + id });
    }
    if (u.pathname.startsWith('/api/download-status/')) {
      if (!aviso || !cabecera) { log.dfree.sinAviso++; return json(res, { error: 'Please confirm lawful use.' }, 403); }
      const id = u.pathname.split('/').pop(); log.dfree.estados++;
      const n = (trabajos.get(id) || 0) + 1; trabajos.set(id, n);
      return n < 3 ? json(res, { status: 'processing', progress: n * 35 }) : json(res, { status: 'ready', direct_url: '/files/' + id + '.mp3' });
    }
    if (u.pathname.startsWith('/files/')) {
      // el archivo final pide la cookie del aviso: así se comprueba que la máquina manda las cookies del navegador oculto
      if (!aviso) { log.dfree.archivoSinCookie++; res.writeHead(403); res.end('cookie'); return; }
      log.dfree.archivos++;
      return mandarAudio(res);
    }
    return html(res, '<!doctype html><html><head><title>Downloader</title></head><body><h1>Downloader</h1></body></html>');
  };

  let baseCdn = '', baseDfNueva = '', baseY2Nueva = '';
  // dirección vieja: la página tarda y redirige al dominio nuevo (sin el #…, el navegador lo conserva solo)
  const dfreeVieja = async (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (!mudanza || u.pathname.startsWith('/files/') || u.pathname.startsWith('/api/') || u.pathname === '/download') return dfree(req, res);
    log.mudanzas.dfree++;
    await new Promise((r) => setTimeout(r, 1500));
    res.writeHead(302, { location: baseDfNueva + u.pathname + u.search }); res.end();
  };
  const y2Vieja = async (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (!mudanza || u.pathname === '/ad.js') return y2(req, res);
    log.mudanzas.y2++;
    res.writeHead(302, { location: baseY2Nueva + '/' }); res.end();
  };
  const y2 = async (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/ad.js') { log.y2.anuncios++; res.writeHead(200, { 'content-type': 'text/javascript' }); res.end('window.__anuncio = 1;'); return; }
    log.y2.paginas++;
    return html(res, `<!doctype html><html><head><meta charset="utf-8"><title>Converter</title></head><body>
<form><div class="form__title"><label>Paste your YouTube link</label></div><div class="form__input"><input id="link"></div><div class="form__actions"><button type="submit">Convert</button></div></form>
<script src="${baseCdn}/ad.js"></script>
<script>(function(){ function go(){ var h=location.hash.slice(1).split('/'); if(!h[0]) return; var f=document.querySelector('form');
 var p=document.createElement('div'); p.className='form__input--progress'; p.innerHTML='<span></span><span>checking video</span>'; f.replaceChild(p,f.children[1]);
 var a=document.createElement('div'); a.className='form__actions--download'; var b1=document.createElement('button'); b1.className='more'; b1.disabled=true; var b2=document.createElement('button'); b2.className='download'; b2.disabled=true; b2.textContent='Download'; a.append(b1,b2); f.replaceChild(a,f.children[2]);
 if(/OCUPAG/.test(h[0])) return;   // el respaldo se queda en "checking video" para siempre
 if(/MALO/.test(h[0])){ setTimeout(function(){ f.innerHTML='<div class="form__error--title">Error</div><div class="form__error--message">Code: 3.643</div>'; },600); return; }
 setTimeout(function(){ p.lastChild.textContent='converting video (40%)'; },400);
 setTimeout(function(){ p.textContent='completed'; b2.disabled=false; b2.onclick=function(e){ e.preventDefault(); window.open('${baseCdn}/popup','_blank'); location.href='${baseCdn}/dl?id='+h[0]+'&f=mp3'; }; },1000);
 } go(); })();</script></body></html>`);
  };
  const cdn = async (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/ad.js') { log.y2.anuncios++; res.writeHead(200, { 'content-type': 'text/javascript' }); res.end('window.__anuncio = 1;'); return; }
    if (u.pathname === '/popup') { log.y2.popups++; return html(res, 'publicidad'); }
    if (u.pathname === '/cara.jpg') { res.writeHead(200, { 'content-type': 'image/jpeg' }); res.end(require('fs').readFileSync(require('path').join(__dirname, 'caratula.jpg'))); return; }
    if (u.pathname === '/dl') { log.y2.archivos++; return mandarAudio(res); }
    res.writeHead(404); res.end();
  };

  // Búsqueda de YouTube: devuelve, para cualquier búsqueda, lo típico: el videoclip, la versión de audio
  // (canal «- Topic»), una con letra, una en vivo, un karaoke y algo que no tiene nada que ver.
  const vr = (id, title, channel, duration, extra = {}) => ({ videoRenderer: { videoId: id, title: { runs: [{ text: title }] }, ownerText: { runs: [{ text: channel }] }, lengthText: duration ? { simpleText: duration } : undefined, ...extra } });
  const yt = async (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname !== '/results') return html(res, 'youtube');
    const q = u.searchParams.get('search_query') || '';
    log.yt.busquedas.push(q);
    // la palabra clave de la búsqueda decide qué videos hay (para probar casos)
    // solo la versión de audio (la que se escoge primero) lleva la marca del caso
    const k = /pegada/i.test(q) ? 'OCUPAG' : /privada/i.test(q) ? 'PRIVA' : /ocupada/i.test(q) ? 'OCUPA' : /mala/i.test(q) ? 'MALO' : 'OK';
    const t = q.replace(/^.*? - /, '');
    const items = /nada existe/i.test(q) ? [vr('zzzzzzzzzz1', 'Otra cosa distinta', 'Canal', '3:00')] : [
      vr('VIDEOCLIP_1', 'Los Artistas - La Canción (Video Oficial)', 'LosArtistasVEVO', '4:12'),
      vr('ENVIVO_____', 'Los Artistas - La Canción (En Vivo)', 'Los Artistas', '5:02', { badges: [] }),
      vr('KARAOKE____', 'La Canción - Karaoke', 'Karaoke Total', '3:31'),
      vr('AUDIO' + k.padEnd(6, '_'), 'La Canción', 'Los Artistas - Topic', '3:30'),
      vr('LETRA______', 'Los Artistas - La Canción (Letra)', 'Letras Ya', '3:33'),
      vr('NADAQUEV_ER', 'Tutorial de cocina', 'Cocina Fácil', '10:00'),
      vr('MEZCLA_HORA', 'La Canción mix 1 hora', 'Mixes', '1:02:00'),
      { videoRenderer: { videoId: 'DIRECTO_YAA', title: { runs: [{ text: 'La Canción en directo ahora' }] }, ownerText: { runs: [{ text: 'X' }] }, badges: [{ metadataBadgeRenderer: { label: 'LIVE' } }] } },
    ];
    void t;
    const data = { contents: { twoColumnSearchResultsRenderer: { primaryContents: { sectionListRenderer: { contents: [{ itemSectionRenderer: { contents: items } }] } } } } };
    // como YouTube: la página tarda un poco y los datos llegan dentro de un script
    await new Promise((r) => setTimeout(r, 150));
    return html(res, `<!doctype html><html><body><div id="app"></div><script>var ytInitialData = ${JSON.stringify(data)}; window.ytInitialData = ytInitialData;</script></body></html>`);
  };

  return Promise.all([escuchar('127.0.0.2', dfreeVieja), escuchar('127.0.0.3', y2Vieja), escuchar('127.0.0.4', yt), escuchar('127.0.0.5', cdn), escuchar('127.0.0.7', dfree), escuchar('127.0.0.6', y2)]).then(([a, b, c, d, e, f]) => {
    baseCdn = d.base; baseDfNueva = e.base; baseY2Nueva = f.base;
    return { bases: { dfree: a.base, y2: b.base, yt: c.base, cdn: d.base }, log, cerrar: () => servidores.forEach((s) => s.close()) };
  });
}
module.exports = { arrancar };
