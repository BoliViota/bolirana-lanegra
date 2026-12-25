/* Bolirana LaNegra — pantalla de la máquina */
(function () {
  'use strict';
  var B = window.BLBase, api = B.api, Motor = window.Motor;
  var AN = window.AndroidBL || null;
  /** Música en la máquina (musica.js): buscar, poner y guardar canciones con los dos botones */
  function MZ() { return window.BLMusicaMaquina || null; }
  var AJ = window.BLAjustes;   // ajustes completos con los dos botones (ajustes.js)
  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString('es-CO'); }

  var cfg = B.fusionar({});
  var T = B.textos('es');
  var info = { ip: '', puerto: 8080, bt: '', red: null };
  var pant = 'inicio';
  var motor = null;
  var capa = null;          // capa abierta: {tipo, ...}
  var sel = 0;              // opción seleccionada en menús
  var bolasEnEspera = [];   // bolas que caen mientras gira una ruleta
  var ultimosComps = null;  // para la revancha
  var origenPanel = false;
  var turnoT = null;

  // ------------------------------------------------------------ escala 16:9
  function escalar() {
    var e = $('escenario'), s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    e.style.transform = 'translate(' + (window.innerWidth - 1920 * s) / 2 + 'px,' + (window.innerHeight - 1080 * s) / 2 + 'px) scale(' + s + ')';
  }
  window.addEventListener('resize', escalar);

  // ------------------------------------------------------------ utilidades de pantalla
  var ICO = {
    izq: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    der: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    cel: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" style="vertical-align:-4px;margin-right:8px"><rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M10.5 18.5h3"/></svg>',
    trofeo: '<svg width="110" height="110" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M15 6h18v12c0 6-4 10-9 10s-9-4-9-10z"/><path d="M15 10H8c0 6 3 9 7 9M33 10h7c0 6-3 9-7 9M24 28v8M16 42h16l-2-6H18z"/></svg>'
  };
  function foto(j) { return '<img src="' + esc(B.fotoJugador(cfg, j).url) + '" alt="" decoding="async">'; }
  /** Foto completa para recuadros anchos: la imagen entera (sin cortar la cara) sobre un fondo difuminado de ella misma */
  function fotoEntera(j) { var u = esc(B.fotoJugador(cfg, j).url); return '<img class="fondo" src="' + u + '" alt="" aria-hidden="true" decoding="async"><img class="fig" src="' + u + '" alt="" decoding="async" onload="BLAjustarFoto(this)">'; }
  /** Foto horizontal (de la cámara): llena el recuadro. Cuadrada o vertical (las ranas): completa sobre su fondo difuminado */
  window.BLAjustarFoto = function (img) {
    var caja = img.parentNode; if (!caja || !img.naturalWidth) return;
    var horizontal = img.naturalWidth / img.naturalHeight >= 1.2;
    horizontales[img.getAttribute('src')] = horizontal;   // se recuerda: al redibujar la pantalla no se pierde
    caja.classList.toggle('llena', horizontal);
  };
  var horizontales = {};
  function claseFoto(j) { return 'foto entera' + (horizontales[B.fotoJugador(cfg, j).url] ? ' llena' : ''); }
  var avisoT = null;
  function aviso(t, ms) {
    var a = $('aviso'); a.textContent = t; a.classList.remove('oculto'); document.body.classList.add('con-aviso');
    // Se acomoda en el espacio libre entre el logo y los datos: nunca queda encima de ellos
    var ma = document.querySelector('#cab .marca'), ch = $('cabChips'), i0 = ma ? ma.offsetLeft + ma.offsetWidth : 0, i1 = ch ? ch.offsetLeft : 0, cabe = i1 - i0 > 260;
    a.style.left = cabe ? (i0 + i1) / 2 + 'px' : ''; a.style.maxWidth = cabe ? Math.min(600, i1 - i0 - 44) + 'px' : '';
    clearTimeout(avisoT); avisoT = setTimeout(function () { a.classList.add('oculto'); document.body.classList.remove('con-aviso'); }, ms || 2600);
  }
  // ------------------------------------------------------------ la canción que suena detrás (Spotify u otra app)
  var cancion = null, NOTA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M9 18V5l12-2v13"/></svg>';
  var falloMus = '';
  function ponerMusica(m) {
    // No se pudo poner una canción: se dice, no se queda callada
    var fa = m && m.fallo || ''; if (fa && fa !== falloMus && MZ() && MZ().abierta()) MZ().avisar(fa, 6000); falloMus = fa;
    cancion = m && m.titulo && m.suena ? m : null; pintarMusica(); }
  function pintarMusica() {
    var el = $('mus'); if (!el) return;
    if (!cancion) { el.className = 'oculto'; el.innerHTML = ''; return; }
    el.innerHTML = '<span class="mu-c">' + (/^data:image\//.test(cancion.cara || '') ? '<img src="' + esc(cancion.cara) + '" alt="">' : NOTA) + '</span><span class="mu-t"><b>' + esc(cancion.titulo) + '</b>' + (cancion.artista ? '<span>' + esc(cancion.artista) + '</span>' : '') + '</span><span class="mu-b"><i></i><i></i><i></i><i></i></span>';
    cabeMusica();
  }
  /** Si los datos de la partida casi no dejan espacio, la canción no se muestra (nunca queda apretada) */
  function cabeMusica() {
    var el = $('mus'); if (!el || !cancion) return;
    el.className = ''; if (el.offsetWidth && el.offsetWidth < 300) el.className = 'oculto';
  }
  function chips(lista) { $('cabChips').innerHTML = lista.map(function (c) { return '<span class="chip">' + esc(c[0]) + (c[1] != null ? '<b>' + esc(c[1]) + '</b>' : '') + '</span>'; }).join(''); if (cancion) cabeMusica(); }
  function pie(keys) {
    $('pie').innerHTML = (keys || []).map(function (k) { return '<span class="k"><span class="kc">' + k[0] + '</span><span class="mu">' + esc(k[1]) + '</span></span>'; }).join('') +
      (keys && keys.length ? '<span class="cel">' + ICO.cel + esc(T.tambienCel) + (info.ip ? ' · ' + esc(info.ip) : '') + '</span>' : '');
  }
  function nombreTipo(t) { return T[t] || t; }
  function creditos() { return (cfg.contador && cfg.contador.creditos) || 0; }

  // ------------------------------------------------------------ cambio de pantalla
  function ir(p) {
    if (p !== 'operador' && p !== 'foto') AJ.limpiar();
    if (p !== 'inicio') quitarCarga();
    if (p !== 'inicio') terminarVideo(true);   // la bienvenida nunca tapa otra pantalla (configuración, sorteo…)
    if (p !== 'partida' && p !== 'desafio') { terminarConstruccion(); turnoN++; var ctu = $('c-turno'); if (ctu) ctu.className = ''; }
    if (p !== 'inicio') { Sonido.cortarEntrada(); entraHasta = 0; }
    else if (pant !== 'inicio' && (pant === 'partida' || pant === 'desafio' || pant === 'torneo')) Sonido.detenerTodo();   // al salir no se queda sonando la celebración
    if (p === 'inicio' && torneo && torneo.jugando && !(motor && motor.st && motor.st.fase === 'jugando')) { torneo.jugando = null; guardarTorneo(); }   // salió del partido: queda por jugar
    pant = p; document.body.classList.toggle('en-inicio', p === 'inicio'); sel = 0; capa = null; $('capa').classList.add('oculto');
    detenerAtraccion();
    if (p !== 'foto') apagarCamara();
    render();
    if (p === 'elegir' || p === 'foto' || p === 'sorteo' || p === 'config') setTimeout(calentarBolas, 350);
    if (p === 'inicio') iniciarAtraccion();
    publicar();
  }
  /** Cambia en la pantalla solo lo que es distinto: mover la selección no vuelve a crear fotos ni tarjetas */
  function pintar(html) {
    var t = document.createElement('div'); t.innerHTML = html; igualar($('pant'), t);
  }
  function igualar(a, b) {
    var x = a.firstChild, y = b.firstChild;
    while (y) {
      var sy = y.nextSibling, sx = x && x.nextSibling;
      if (!x) a.appendChild(y);
      else if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) a.replaceChild(y, x);
      else if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; }
      else {
        var i, at = y.attributes, ax = x.attributes;
        for (i = ax.length - 1; i >= 0; i--) if (!y.hasAttribute(ax[i].name)) x.removeAttribute(ax[i].name);
        for (i = 0; i < at.length; i++) if (x.getAttribute(at[i].name) !== at[i].value) x.setAttribute(at[i].name, at[i].value);
        igualar(x, y);
      }
      x = sx; y = sy;
    }
    while (x) { var z = x.nextSibling; a.removeChild(x); x = z; }
  }
  function render() {
    $('cab').style.display = '';
    document.body.classList.toggle('en-inicio', pant === 'inicio');
    document.body.classList.toggle('en-partida', pant === 'partida');
    var f = { inicio: rInicio, config: rConfig, foto: rFoto, sorteo: rSorteo, partida: rPartida, elegir: rElegir, operador: rOperador, liga: rLiga, torneo: rTorneo, desafio: rDesafio }[pant];
    if (f) f();
  }

  // ============================================================ INICIO
  function rInicio() {
    // Mientras las piezas están entrando no se vuelve a dibujar (se cortaría la animación): se deja para el final
    var falta = entraHasta - Date.now();
    if (falta > 0 && $('p-inicio')) { clearTimeout(entraT); entraT = setTimeout(function () { if (pant === 'inicio') rInicio(); }, falta + 30); return; }
    var aj = cfg.ajustes;
    chips([]);
    var red = info.red ? '<span class="ti-mu">Red de la máquina: <b>' + esc(info.red.ssid) + '</b> · clave <b>' + esc(info.red.clave) + '</b></span>' : '';
    var botonB = '<span class="ti-b">B</span>';
    // Antes y durante la bienvenida solo está la taberna; al terminar, las piezas entran encima (entrarInicio)
    var previa = arrancando || VID.activo;
    var focos = [[372, 196], [478, 222], [578, 218], [1342, 218], [1446, 222], [1548, 196], [168, 282], [1752, 282]];
    $('pant').innerHTML = '<div id="p-inicio" class="pant taberna' + (previa ? ' previa' : '') + '">' +
      '<div class="ti-fondo" aria-hidden="true"></div>' +
      // Espera: bombillos que titilan, neones que respiran, brillo que cruza el letrero, chispas de la rana y confeti
      '<div class="ti-vida" aria-hidden="true">' + focos.map(function (f, i) { return '<i class="ti-foco" style="left:' + f[0] + 'px;top:' + f[1] + 'px;animation-delay:' + (i * 0.37).toFixed(2) + 's"></i>'; }).join('') +
      '<i class="ti-neon" style="left:345px;top:345px"></i><i class="ti-neon" style="left:1590px;top:352px;animation-delay:1.3s"></i>' +
      '<span class="ti-brillo"><i></i></span>' +
      '<span class="ti-chispas">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (k) { return '<i style="left:' + (900 + (k * 37) % 130) + 'px;animation-delay:' + (k * 0.31).toFixed(2) + 's"></i>'; }).join('') + '</span>' +
      '<span class="ti-confeti">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (k) { return '<i style="left:' + ((k * 163) % 1880 + 20) + 'px;animation-delay:' + (k * 0.9).toFixed(1) + 's;animation-duration:' + (9 + (k % 4) * 1.5) + 's;background:' + ['#FCD116', '#003893', '#CE1126', '#ffd23f'][k % 4] + '"></i>'; }).join('') + '</span></div>' +
      '<div class="ti-sombra" aria-hidden="true"></div>' +
      '<div class="ti-led" aria-live="polite"><div class="ti-led-txt" id="tiLed"></div></div>' +
      '<div class="ti-modo"><i></i><span>Modo</span><b>' + esc(nombreTipo(aj.tipoJuego)) + '</b></div>' +
      tarjetaActu() +
      '<div class="ti-qr' + (B.WEB ? '' : ' dos' + (avisoApp() ? ' app' : '')) + '" id="tiQr"><div class="ti-av">' + (info.ip && !B.WEB ? '<div class="qr">' + B.qrSvg(B.urlPanelMaquina(info.ip, info.puerto), 148) + '</div>' : '') +
      '<div class="ti-qr-tx"><span class="ti-lb">' + esc(T.controlCel) + '</span>' +
      (info.ip && !B.WEB ? '<span class="ti-mu">Escanea con la cámara o abre</span>' : '') +
      '<span class="ti-ip">' + esc(info.ip ? info.ip + ':' + info.puerto : 'Sin WiFi') + '</span>' +
      (info.bt ? '<span class="ti-mu">Bluetooth: <b>' + esc(info.bt) + '</b></span>' : '') + red + '</div></div>' +
      (B.WEB ? '' : '<div class="ti-av"><div class="qr">' + qrApp() + '</div><div class="ti-qr-tx"><span class="ti-lb">Descarga la app</span><span class="ti-mu">Escanea con la cámara</span><span class="ti-app">Bolirana Operador</span><span class="ti-mu">Celular <b>Android</b> con internet</span></div></div>') + '</div>' +
      '<div class="ti-cta">' + botonB + '<span>Presiona ACEPTAR para jugar</span></div>' +
      '<div class="ti-modos">' + ['normal', 'profesional', 'campeonato', 'loteria', 'liga', 'torneo', 'desafio'].map(function (t) { return '<span class="' + (t === aj.tipoJuego ? 'on' : '') + '">' + esc(nombreTipo(t)) + '</span>'; }).join('') + '</div>' +
      '<div class="pub oculto" id="pub"></div></div>';
    pie([]);
    iniciarLed();
  }
  // El aviso de abajo se turna: 7 s control desde el celular y 7 s descargar la app del operador
  // (el inicio dura 14 s antes de rotar con la liga o la publicidad: así siempre alcanzan a salir los dos)
  var URL_APP = 'https://github.com/BoliViota/bolirana-lanegra/releases/latest/download/Bolirana-Operador.apk', qrAppH = '';
  function qrApp() { return qrAppH || (qrAppH = B.qrSvg(URL_APP, 148)); }
  var avIni = 0;
  function avisoApp() { return avIni > 0 && Math.floor((Date.now() - avIni) / 7000) % 2 === 1; }
  setInterval(function () { if (pant !== 'inicio' || document.querySelector('#p-inicio.previa')) { avIni = 0; return; } if (!avIni) avIni = Date.now(); var q = !B.WEB && $('tiQr'); if (q) q.classList.toggle('app', avisoApp()); }, 500);
  // Tablero de luces de la pantalla de inicio: mensajes reales que van cambiando
  var ledT = null, ledI = 0, arrancando = true, configLista = false, entraHasta = 0, entraT = null;
  /** Las piezas del inicio entran una por una, cada una con su golpe. Ya están dibujadas desde antes: solo se mueven */
  function entrarInicio() {
    quitarCarga();
    if (pant !== 'inicio') return;
    entraHasta = 0; var el = $('p-inicio'); if (!el || !el.classList.contains('previa')) { rInicio(); el = $('p-inicio'); }
    entraHasta = Date.now() + 1900;
    detenerAtraccion(); iniciarAtraccion();   // la rotación de la espera cuenta desde aquí, no desde el encendido
    var ms = Sonido.entrada();
    setTimeout(function () { if (pant === 'inicio' && el.isConnected) { el.classList.remove('previa'); el.classList.add('entra'); } }, ms);
  }
  function mensajesLed() {
    var aj = cfg.ajustes, L = [['BIENVENIDOS', 'A JUGAR', (cfg.nombreSala || 'LA NEGRA').toUpperCase()]];
    L.push(['MODO', nombreTipo(aj.tipoJuego).toUpperCase(), 'META ' + fmt(aj.puntosMeta)]);
    try { var u = JSON.parse(localStorage.getItem('blUltimoGanador') || 'null'); if (u && u.n) L.push(['ÚLTIMO GANADOR', String(u.n).toUpperCase(), fmt(u.p) + ' PTS']); } catch (e) { }
    if (cfg.liga && cfg.liga.rondas && cfg.liga.rondas.length) { var tl = B.tablaLiga(cfg.liga)[0]; if (tl) L.push(['LÍDER DE LA LIGA', String(tl.nombre).toUpperCase(), fmt(tl.puntos) + ' PTS']); }
    return L;
  }
  function pintarLed() {
    var el = $('tiLed'); if (!el) { clearInterval(ledT); ledT = null; return; }
    var L = mensajesLed(), m = L[ledI % L.length];
    var tam = Math.max(26, Math.min(54, Math.floor(270 / (m[1].length * 0.66))));
    el.innerHTML = '<span class="a">' + esc(m[0]) + '</span><span class="c" style="font-size:' + tam + 'px">' + esc(m[1]) + '</span><span class="b">' + esc(m[2]) + '</span>';
    el.classList.remove('ent'); void el.offsetWidth; el.classList.add('ent');
  }
  function iniciarLed() {
    clearInterval(ledT); ledI = 0; pintarLed();
    var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!quieto) ledT = setInterval(function () { if (pant !== 'inicio') { clearInterval(ledT); ledT = null; return; } ledI++; pintarLed(); }, 3200);
  }
  // Pantalla de atracción: alterna inicio, tabla de la liga y publicidad
  var atrT = null, atrPaso = 0;
  function iniciarAtraccion() {
    detenerAtraccion();
    atrT = setInterval(function () {
      if (pant !== 'inicio' && pant !== 'liga') return;
      if (VID.activo) return;   // mientras suena el video de bienvenida no se cambia de pantalla
      atrPaso++;
      var hayLiga = cfg.liga && cfg.liga.rondas && cfg.liga.rondas.length;
      var pub = cfg.ajustes.publicidad && B.urlMedia(cfg, 'publicidad');
      var ciclo = ['inicio'];
      if (hayLiga) ciclo.push('liga');
      if (pub) ciclo.push('pub');
      var paso = ciclo[atrPaso % ciclo.length];
      if (paso === 'liga') { pant = 'liga'; render(); }
      else { if (pant !== 'inicio') { pant = 'inicio'; render(); } mostrarPub(paso === 'pub' ? pub : null); }
    }, 14000);
  }
  function detenerAtraccion() { clearInterval(atrT); atrT = null; }
  function mostrarPub(url) {
    var p = $('pub'); if (!p) return;
    if (!url) { p.classList.add('oculto'); p.innerHTML = ''; return; }
    var esVideo = /\.(mp4|webm|3gp)(\?|$)/i.test(url);
    p.innerHTML = esVideo ? '<video src="' + esc(url) + '" autoplay muted playsinline></video>' : '<img src="' + esc(url) + '" alt="">';
    p.classList.remove('oculto');
  }
  var toquesB = [];
  /** Aviso grande en la pantalla de inicio cuando hay una versión nueva: se instala con el botón B de la máquina */
  function tarjetaActu() {
    var f = actu.fase;
    if (!AN || ['disponible', 'descargando', 'instalando', 'confirmar', 'permiso', 'error'].indexOf(f) < 0 || (f === 'error' && !actu.version)) return '';
    var txt = f === 'disponible' ? 'Versión ' + esc(actu.version) + ' disponible' : f === 'descargando' ? 'Descargando ' + (actu.pct || 0) + '%' : f === 'permiso' ? 'Falta un permiso' : f === 'error' ? 'No se pudo actualizar' : 'Instalando…';
    var sub = f === 'disponible' ? 'Está en Ajustes, Máquina y conexión' : f === 'descargando' ? '<span class="barra"><i style="width:' + (actu.pct || 0) + '%"></i></span>' : f === 'permiso' ? 'Permite "Instalar apps desconocidas" para Bolirana y presiona <b class="tecla">B</b>' : f === 'error' ? 'Presiona <b class="tecla">B</b> para reintentar' : 'Confirma en la pantalla de Android si lo pide';
    return '<div class="card on actu-ini fc"><span class="lb">Actualización</span><span class="disp" style="font-size:34px">' + txt + '</span><span class="mu" style="font-size:20px">' + sub + '</span></div>';
  }
  function accInicio(a) {
    if (a === 'B' && AN && AN.actualizacionInstalar && (actu.fase === 'disponible' || actu.fase === 'permiso' || (actu.fase === 'error' && actu.version))) {
      toquesB = []; AN.actualizacionInstalar(); return;
    }
    if (a === 'B') {
      var ahora = Date.now(); toquesB = toquesB.filter(function (t) { return ahora - t < 3000; }); toquesB.push(ahora);
      if (toquesB.length >= 5) { toquesB = []; ir('operador'); return; }
    }
    if (a === 'A' || a === 'ABAJO') { ir('liga'); return; }
    if (a === 'START') {
      if (torneo && !torneo.campeon && cfg.ajustes.tipoJuego === 'torneo') { ir('torneo'); return; }
      ir('config');
    }
  }

  // ============================================================ MENÚS GRANDES (pantalla completa, a todo color)
  // A la izquierda, la escena viva de lo que está marcado; a la derecha, todas las opciones, cada una con su color.
  // Todo se mueve solo con transform y opacity, para que no frene el aparato
  var MG_COL = { am: ['#FFD93B', '#F5A000'], az: ['#3D8BFF', '#0B3FB3'], ro: ['#FF5A4D', '#B8101F'], ve: ['#35D07F', '#0B7A45'], na: ['#FFA13D', '#DB4C00'], ma: ['#FF62AE', '#B31263'], tu: ['#2BD8CF', '#087A8A'], mo: ['#B07CFF', '#5A21B8'] };
  var mgN = 0, mgAntes = '', mgVal = '', mgVn = 0, mgId = 0;
  function capaD(d, c, st) { return '<svg viewBox="0 0 200 200" class="dl' + (c ? ' ' + c : '') + '"' + (st ? ' style="' + st + '"' : '') + ' aria-hidden="true">' + d + '</svg>'; }
  function bolaD(x, y, rr, n, col) {
    var id = 'mb' + (++mgId % 400);
    return '<defs><radialGradient id="' + id + '" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="' + (col || '#C9CED6') + '"/><stop offset="1" stop-color="' + (col ? '#3a1200' : '#4d535c') + '"/></radialGradient></defs><circle cx="' + x + '" cy="' + y + '" r="' + rr + '" fill="url(#' + id + ')"/>' +
      (n != null ? '<circle cx="' + x + '" cy="' + y + '" r="' + rr * .56 + '" fill="#fff"/><text x="' + x + '" y="' + (y + rr * .24) + '" text-anchor="middle" font-family="Inter,sans-serif" font-weight="900" font-size="' + rr * .68 + '" fill="#2a1400">' + n + '</text>' : '');
  }
  function arcoD(i, n, R, col) { var a = Math.PI * 2 * i / n, b = Math.PI * 2 * (i + 1) / n; return '<path d="M100 100L' + (100 + R * Math.sin(a)).toFixed(1) + ' ' + (100 - R * Math.cos(a)).toFixed(1) + 'A' + R + ' ' + R + ' 0 0 1 ' + (100 + R * Math.sin(b)).toFixed(1) + ' ' + (100 - R * Math.cos(b)).toFixed(1) + 'z" fill="' + col + '"/>'; }
  var MG_BAN = ['#FCD116', '#1F5BD8', '#E0202E'];
  var DIB = {
    jugar: function () { return capaD('<circle cx="100" cy="100" r="86" fill="#fff" opacity=".18"/>', 'd-late') + capaD('<circle cx="100" cy="100" r="68" fill="#FFF4D6"/><path d="M80 62v76l62-38z" fill="#E0202E" stroke="#E0202E" stroke-width="8" stroke-linejoin="round"/>'); },
    ruleta: function () { var c = ['#FCD116', '#1F5BD8', '#E0202E', '#1FA35C', '#FF8A1F', '#8E44EC'], a = ''; for (var i = 0; i < 12; i++) a += arcoD(i, 12, 76, c[i % 6]); return capaD('<circle cx="100" cy="100" r="88" fill="#5a2a08"/><circle cx="100" cy="100" r="84" fill="#FFE9A8"/>') + capaD(a + '<circle cx="100" cy="100" r="17" fill="#FFF4D6"/><circle cx="100" cy="100" r="8" fill="#5a2a08"/>', 'd-gira') + capaD('<path d="M100 34L86 4h28z" fill="#fff" stroke="#5a2a08" stroke-width="4" stroke-linejoin="round"/>'); },
    diana: function () { return capaD('<circle cx="100" cy="108" r="78" fill="#FFF4D6"/><circle cx="100" cy="108" r="62" fill="#1F5BD8"/><circle cx="100" cy="108" r="44" fill="#FFF4D6"/><circle cx="100" cy="108" r="27" fill="#E0202E"/><circle cx="100" cy="108" r="11" fill="#FCD116"/>') + capaD(bolaD(100, 100, 21), 'd-cae'); },
    exacto: function () { return capaD('<circle cx="100" cy="100" r="80" fill="none" stroke="#FFF4D6" stroke-width="13"/><path d="M100 4v46M100 150v46M4 100h46M150 100h46" stroke="#FFF4D6" stroke-width="13" stroke-linecap="round"/>', 'd-mece') + capaD('<circle cx="100" cy="100" r="30" fill="#E0202E"/><path d="M86 100l10 11 19-22" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', 'd-late'); },
    podio: function () { return capaD('<path d="M72 78h56v112H72z" fill="#FCD116"/><path d="M12 112h56v78H12z" fill="#D7DEE8"/><path d="M132 132h56v58h-56z" fill="#E58A3C"/><g font-family="Inter,sans-serif" font-weight="900" font-size="36" fill="#3a1700" text-anchor="middle"><text x="100" y="142">1</text><text x="40" y="164">2</text><text x="160" y="176">3</text></g>') + capaD('<path d="M100 8l12 25 27 3-20 19 6 27-25-14-25 14 6-27-20-19 27-3z" fill="#fff" stroke="#F5A000" stroke-width="4" stroke-linejoin="round"/>', 'd-salta'); },
    loteria: function () { return capaD(bolaD(58, 122, 44, 7, '#E0202E'), 'd-salta') + capaD(bolaD(144, 126, 44, 23, '#1F5BD8'), 'd-salta', 'animation-delay:.25s') + capaD(bolaD(102, 58, 44, 5, '#FCB816'), 'd-salta', 'animation-delay:.5s'); },
    escudo: function () { return capaD('<path d="M100 10l78 24v62c0 46-32 78-78 94-46-16-78-48-78-94V34z" fill="#FFF4D6"/><path d="M34 44l66-20 66 20v32H34z" fill="#FCD116"/><path d="M34 76h132v20c0 8-1 14-3 22H37c-2-8-3-14-3-22z" fill="#1F5BD8"/><path d="M37 118h126c-8 26-30 46-63 58-33-12-55-32-63-58z" fill="#E0202E"/>') + capaD('<path d="M100 58l13 27 29 4-21 20 5 29-26-14-26 14 5-29-21-20 29-4z" fill="#fff" stroke="#3a1700" stroke-width="3" stroke-linejoin="round"/>', 'd-late'); },
    llaves: function () { return capaD('<g fill="none" stroke="#FFF4D6" stroke-width="9" stroke-linejoin="round"><path d="M22 34h34v44H22M22 122h34v44H22M56 56h28v88H56M178 34h-34v44h34M178 122h-34v44h34M144 56h-28v88h28"/></g>') + capaD('<path d="M74 72h52v22c0 18-10 28-26 28s-26-10-26-28z" fill="#FCD116" stroke="#8a4b00" stroke-width="4"/><path d="M94 122h12v16H94zM80 138h40v12H80z" fill="#FCD116" stroke="#8a4b00" stroke-width="4"/>', 'd-late'); },
    sol: function () { return capaD('<g stroke="#FCD116" stroke-width="14" stroke-linecap="round"><path d="M100 14v26M100 160v26M14 100h26M160 100h26M39 39l19 19M142 142l19 19M161 39l-19 19M58 142l-19 19"/></g><circle cx="100" cy="100" r="42" fill="#FCD116" stroke="#FFF4D6" stroke-width="8"/>', 'd-late'); },
    reloj: function () { return capaD('<path d="M86 6h28v18H86z" fill="#E0202E"/><circle cx="100" cy="108" r="82" fill="#E0202E"/><circle cx="100" cy="108" r="66" fill="#FFF4D6"/><g stroke="#3a1700" stroke-width="7" stroke-linecap="round"><path d="M100 52v10M100 154v10M44 108h10M146 108h10"/></g>') + capaD('<path d="M100 108V64" stroke="#1F5BD8" stroke-width="11" stroke-linecap="round"/><circle cx="100" cy="108" r="10" fill="#1F5BD8"/>', 'd-aguja'); },
    camara: function () { return capaD('<path d="M22 62h38l14-22h52l14 22h38v104H22z" fill="#FFF4D6" stroke="#FFF4D6" stroke-width="12" stroke-linejoin="round"/><path d="M16 88h168v18H16z" fill="#FCD116"/><circle cx="100" cy="112" r="42" fill="#3a1700"/><circle cx="100" cy="112" r="30" fill="#1F5BD8"/><circle cx="90" cy="102" r="9" fill="#fff" opacity=".8"/>') + capaD('<path d="M160 6l7 20 20 7-20 7-7 20-7-20-20-7 20-7z" fill="#fff"/>', 'd-flash'); },
    musica: function () { return capaD('<circle cx="100" cy="100" r="86" fill="#fff" opacity=".16"/>', 'd-late') + capaD('<path d="M78 150V54l78-16v94" fill="none" stroke="#FFF4D6" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="58" cy="150" r="24" fill="#FFF4D6"/><circle cx="136" cy="132" r="24" fill="#FCD116"/>', 'd-salta'); },
    rana: function (si) { return '<img class="dl' + (si ? ' d-salta' : ' d-gris') + '" src="../img/logo-rana-512.png" alt="">'; },
    dados: function () { var p = function (x, y, a, c, ps) { return '<g transform="rotate(' + a + ' ' + x + ' ' + y + ')"><rect x="' + (x - 40) + '" y="' + (y - 40) + '" width="80" height="80" rx="17" fill="' + c + '"/>' + ps.map(function (q) { return '<circle cx="' + (x + q[0] * 21) + '" cy="' + (y + q[1] * 21) + '" r="8" fill="' + (c === '#FFF4D6' ? '#E0202E' : '#fff') + '"/>'; }).join('') + '</g>'; }; return capaD(p(64, 118, -14, '#FFF4D6', [[-1, -1], [1, 1], [0, 0], [-1, 1], [1, -1]]), 'd-dado') + capaD(p(140, 76, 16, '#E0202E', [[-1, -1], [1, 1], [0, 0]]), 'd-dado', 'animation-delay:.35s'); },
    meta: function () { var c = ''; for (var y = 0; y < 4; y++) for (var x = 0; x < 5; x++) c += '<path d="M' + (54 + x * 24) + ' ' + (22 + y * 24) + 'h24v24h-24z" fill="' + ((x + y) % 2 ? '#FFF4D6' : '#2a1400') + '"/>'; return capaD('<path d="M46 12v178" stroke="#FCD116" stroke-width="12" stroke-linecap="round"/>') + capaD(c, 'd-ondea'); },
    turno: function () { return capaD('<g fill="none" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"><path d="M32 92a70 70 0 01122-38" stroke="#FCD116"/><path d="M158 20v38h-38" stroke="#FCD116"/><path d="M168 108a70 70 0 01-122 38" stroke="#FFF4D6"/><path d="M42 180v-38h38" stroke="#FFF4D6"/></g>', 'd-gira'); },
    deshacer: function () { return capaD('<ellipse cx="100" cy="160" rx="66" ry="20" fill="#1a0a02"/><ellipse cx="100" cy="157" rx="54" ry="13" fill="#000"/>') + capaD(bolaD(100, 96, 40), 'd-sale') + capaD('<path d="M50 74A56 56 0 01152 80M46 40l2 38 36-8" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>'); },
    bolas: function (si, n) { var h = ''; for (var i = 0; i < 6; i++) h += capaD(bolaD(44 + (i % 3) * 56, 68 + Math.floor(i / 3) * 62, 24), si ? 'd-turna' : 'd-tenue', 'animation-delay:' + (i * .22).toFixed(2) + 's'); return h; },
    boton: function (si) { return capaD('<rect x="12" y="52" width="176" height="96" rx="48" fill="' + (si ? '#1FA35C' : '#6b5a4c') + '" stroke="#FFF4D6" stroke-width="9"/>') + capaD('<circle cx="' + (si ? 140 : 60) + '" cy="100" r="37" fill="#FFF4D6"/>', 'd-late'); },
    ajustes: function () { var d = ''; for (var i = 0; i < 8; i++) d += '<rect x="84" y="8" width="32" height="44" rx="9" fill="#FFF4D6" transform="rotate(' + (i * 45) + ' 100 100)"/>'; return capaD(d + '<circle cx="100" cy="100" r="62" fill="#FFF4D6"/><circle cx="100" cy="100" r="27" fill="#1F5BD8"/>', 'd-gira'); },
    volver: function () { return capaD('<path d="M180 78h-84V34l-78 66 78 66v-44h84z" fill="#FFF4D6"/>', 'd-late'); },
    estrella: function () { return capaD('<path d="M100 14l26 56 61 7-45 42 12 61-54-30-54 30 12-61-45-42 61-7z" fill="#FCD116" stroke="#FFF4D6" stroke-width="8" stroke-linejoin="round"/>', 'd-late'); },
    mas: function () { return capaD('<circle cx="100" cy="100" r="82" fill="#FFF4D6"/><path d="M100 56v88M56 100h88" stroke="#14823F" stroke-width="24" stroke-linecap="round"/>', 'd-late'); },
    menos: function () { return capaD('<circle cx="100" cy="100" r="82" fill="#FFF4D6"/><path d="M56 100h88" stroke="#C4161F" stroke-width="24" stroke-linecap="round"/>', 'd-late'); },
    listo: function () { return capaD('<circle cx="100" cy="100" r="82" fill="#FFF4D6"/><path d="M58 104l30 30 56-62" fill="none" stroke="#14823F" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>', 'd-late'); },
    quitar: function () { return capaD('<path d="M50 62h100l-10 118H60z" fill="#FFF4D6"/><path d="M36 48h128M80 48V28h40v20" fill="none" stroke="#FFF4D6" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><path d="M82 88l4 64M118 88l-4 64" stroke="#C4161F" stroke-width="10" stroke-linecap="round"/>', 'd-mece'); },
    lapiz: function () { return capaD('<path d="M34 166l10-46L132 32l36 36-88 88z" fill="#FFF4D6"/><path d="M34 166l10-46 36 36z" fill="#FCD116"/><path d="M116 48l36 36" stroke="#1F5BD8" stroke-width="10"/>', 'd-mece'); },
    voz: function () { return capaD('<rect x="70" y="20" width="60" height="100" rx="30" fill="#FFF4D6"/><path d="M46 92c0 34 22 54 54 54s54-20 54-54M100 146v34M68 180h64" fill="none" stroke="#FFF4D6" stroke-width="13" stroke-linecap="round"/><path d="M84 52h32M84 74h32" stroke="#C4161F" stroke-width="8" stroke-linecap="round"/>', 'd-late'); },
    plata: function () { return capaD('<circle cx="100" cy="100" r="82" fill="#FCD116"/><circle cx="100" cy="100" r="62" fill="none" stroke="#B87400" stroke-width="7"/><path d="M124 74c-6-10-14-14-26-14-16 0-26 8-26 20 0 28 56 14 56 42 0 12-12 20-28 20-14 0-24-5-30-16M100 46v108" fill="none" stroke="#8A4B00" stroke-width="12" stroke-linecap="round"/>', 'd-late'); },
    fecha: function () { return capaD('<rect x="26" y="36" width="148" height="140" rx="18" fill="#FFF4D6"/><path d="M26 54a18 18 0 0 1 18-18h112a18 18 0 0 1 18 18v24H26z" fill="#E0202E"/><path d="M66 22v32M134 22v32" stroke="#2a1400" stroke-width="12" stroke-linecap="round"/><g fill="#1F5BD8"><rect x="50" y="98" width="24" height="22" rx="4"/><rect x="88" y="98" width="24" height="22" rx="4"/><rect x="126" y="98" width="24" height="22" rx="4"/><rect x="50" y="134" width="24" height="22" rx="4"/></g><rect x="88" y="134" width="24" height="22" rx="4" fill="#FCD116"/>'); },
    colores: function () { return capaD('<path d="M100 20c-48 0-82 34-82 80s36 80 76 80c16 0 20-12 14-24-8-16 2-28 18-28h24c20 0 32-14 32-34 0-42-36-74-82-74z" fill="#FFF4D6"/><circle cx="62" cy="80" r="14" fill="#E0202E"/><circle cx="100" cy="56" r="14" fill="#FCD116"/><circle cx="138" cy="78" r="14" fill="#1F5BD8"/><circle cx="54" cy="120" r="14" fill="#1FA35C"/>'); },
    gente: function () { return capaD('<g fill="#FFF4D6"><circle cx="70" cy="74" r="32"/><path d="M12 176c4-42 26-62 58-62s54 20 58 62z"/></g><g fill="#FCD116"><circle cx="140" cy="88" r="26"/><path d="M96 176c3-34 20-50 44-50s44 16 48 50z"/></g>'); },
    pasa: function () { return capaD('<path d="M20 78h84V34l78 66-78 66v-44H20z" fill="#FFF4D6"/>', 'd-empuja'); },
    red: function () { return capaD('<g fill="none" stroke="#FFF4D6" stroke-width="16" stroke-linecap="round"><path d="M24 82c44-40 108-40 152 0M50 112c30-26 70-26 100 0M76 140c14-12 34-12 48 0"/></g><circle cx="100" cy="164" r="12" fill="#FCD116"/>', 'd-late'); },
    trofeo: function () { return capaD('<path d="M56 24h88v44c0 32-17 52-44 52S56 100 56 68z" fill="#FCD116" stroke="#8a4b00" stroke-width="5"/><path d="M56 40H24c0 30 14 44 36 44M144 40h32c0 30-14 44-36 44" fill="none" stroke="#FCD116" stroke-width="13"/><path d="M90 118h20v28H90z" fill="#F5A000"/><path d="M60 146h80v32H60z" fill="#E0202E" stroke="#8a1020" stroke-width="5"/>') + capaD('<path d="M100 38l9 18 20 3-15 14 4 20-18-10-18 10 4-20-15-14 20-3z" fill="#fff"/>', 'd-late'); },
    puntos: function () { return capaD('<rect x="16" y="26" width="168" height="148" rx="22" fill="#1a0a02" stroke="#FCD116" stroke-width="9"/><path d="M58 100h84" stroke="#FF5A4D" stroke-width="20" stroke-linecap="round"/>', 'd-late'); }
  };
  /** Caras de los jugadores en la escena: hasta 8, cada una con su brinquito */
  function carasMg(L, mas) {
    var n = Math.min(8, L.length), t = n <= 1 ? 330 : n === 2 ? 250 : n <= 4 ? 200 : 146;
    return '<div class="mg-caras" style="width:' + (n <= 2 ? 620 : n <= 4 ? 440 : 660) + 'px">' + L.slice(0, n).map(function (j, i) { return '<span class="d-brinca" style="width:' + t + 'px;height:' + t + 'px;border-color:' + MG_BAN[i % 3] + ';animation-delay:' + (i * .14).toFixed(2) + 's">' + foto(j) + '</span>'; }).join('') + (mas || '') + '</div>';
  }
  function dibMg(h) { return '<div class="dib">' + h + '</div>'; }
  /** La letra de una casilla se ajusta a la palabra más larga, así nunca se corta (hasta dos líneas) */
  function ajusteMg(t, chico, ancho) {
    t = String(t); var L = Math.max.apply(null, t.split(' ').map(function (w) { return w.length; })), an = ancho ? 780 : chico ? 330 : 290, max = ancho ? 52 : chico ? 34 : 40;
    var f = Math.min(max, an / (L * .74)); if (t.length * .72 * f > an * 2) f = Math.min(f, an * 1.8 / (t.length * .72));
    return ' style="font-size:' + Math.max(17, Math.floor(f)) + 'px"';
  }
  /** o: {titulo, chips: [[a, b]], sel, ops: [{id, t, v, col, dib, ancho, oro}], esc: {arte, lb, val, desc, led}, teclas: [[tecla, texto]]} */
  function htmlMenuGrande(o) {
    var x = o.ops[o.sel], c = MG_COL[x.col], cl = o.titulo + x.id, vl = String(o.esc.val);
    if (cl !== mgAntes) { mgAntes = cl; mgVal = vl; mgN++; } else if (vl !== mgVal) { mgVal = vl; mgVn++; }
    var filas = 0, k = 0; o.ops.forEach(function (p) { k += p.ancho ? 2 : 1; }); filas = Math.ceil(k / 2);
    var largo = vl.length, fs = largo <= 7 ? 116 : largo <= 11 ? 84 : largo <= 16 ? 60 : largo <= 32 ? 50 : 36;
    if (largo <= 16) fs = Math.min(fs, Math.floor(630 / (largo * .78)));
    var ban = ''; for (var i = 0; i < 32; i++) ban += '<path d="M' + (i * 60) + ' ' + (6 + 16 * Math.sin((i % 8) / 8 * Math.PI)).toFixed(0) + 'h52l-26 44z" fill="' + MG_BAN[i % 3] + '"/>';
    return '<div class="mg' + (filas > 5 ? ' chico' : '') + '"><svg class="mg-ban" viewBox="0 0 1920 70" aria-hidden="true">' + ban + '</svg>' +
      '<h1 class="mg-t">' + esc(o.titulo) + '</h1><div class="mg-ch">' + o.chips.map(function (h) { return '<span>' + esc(h[0]) + ' <b>' + esc(h[1]) + '</b></span>'; }).join('') + '</div>' +
      '<div class="mg-esc" style="background:' + c[1] + '"><svg class="mg-sol" viewBox="0 0 200 200" aria-hidden="true">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (q) { return arcoD(q * 2, 24, 140, c[0]); }).join('') + '</svg>' +
      '<div class="mg-in e' + (mgN % 2) + '"><div class="mg-arte">' + o.esc.arte + '</div><div class="mg-pie"><span class="mg-lb">' + esc(o.esc.lb) + '</span><b class="mg-val v' + (mgVn % 2) + (largo > 16 ? ' larga' : '') + '" style="font-size:' + fs + 'px">' + esc(vl) + '</b><span class="mg-de">' + esc(o.esc.desc || '') + '</span></div></div><i class="mg-vue" aria-hidden="true"></i></div>' +
      '<div class="mg-g" style="grid-template-rows:repeat(' + filas + ',minmax(0,' + (filas < 4 ? '190px' : '1fr') + '))' + (filas < 4 ? ';align-content:center' : '') + '">' + o.ops.map(function (p, i) {
        var q = MG_COL[p.col]; return '<div class="mg-o' + (i === o.sel ? ' on' : '') + (p.ancho ? ' ancho' : '') + (p.oro ? ' oro' : '') + '" style="background:linear-gradient(135deg,' + q[0] + ',' + q[1] + ')' + (p.orden ? ';order:' + p.orden : '') + '">' + (p.foto ? '<span class="mg-foto">' + p.foto + '</span>' : dibMg(p.dib)) + '<span class="mg-tx' + (p.fit ? ' fit' : '') + '">' + (p.v != null ? '<small>' + esc(p.t) + '</small><b' + (p.fit ? ajusteMg(p.v, filas > 5, p.ancho) : String(p.v).length > 11 ? ' class="lar"' : '') + '>' + esc(p.v) + '</b>' : '<b' + (p.fit ? ajusteMg(p.t, filas > 5, p.ancho) : '') + '>' + esc(p.t) + '</b>') + '</span><i class="mg-br" aria-hidden="true"></i></div>'; }).join('') + '</div>' +
      '<div class="mg-k">' + o.teclas.map(function (h) { return '<span><b>' + h[0] + '</b>' + esc(h[1]) + '</span>'; }).join('') + '</div></div>';
  }

  /** El mismo marco del menú principal para otras pantallas (teclado de la música): banderines, título y teclas */
  function marcoGrande(titulo, chips, cuerpo, teclas) {
    var ban = ''; for (var i = 0; i < 32; i++) ban += '<path d="M' + (i * 60) + ' ' + (6 + 16 * Math.sin((i % 8) / 8 * Math.PI)).toFixed(0) + 'h52l-26 44z" fill="' + MG_BAN[i % 3] + '"/>';
    return '<div class="mg"><svg class="mg-ban" viewBox="0 0 1920 70" aria-hidden="true">' + ban + '</svg><h1 class="mg-t">' + esc(titulo) + '</h1><div class="mg-ch">' + chips.map(function (h) { return '<span>' + esc(h[0]) + ' <b>' + esc(h[1]) + '</b></span>'; }).join('') + '</div>' +
      cuerpo + '<div class="mg-k">' + teclas.map(function (h) { return '<span><b>' + h[0] + '</b>' + esc(h[1]) + '</span>'; }).join('') + '</div></div>';
  }
  /** La tarjeta grande de la izquierda, con sus rayos de color, para otro contenido */
  function tarjetaGrande(col, h, clase) {
    var c = MG_COL[col];
    return '<div class="mg-esc ' + (clase || '') + '" style="background:' + c[1] + '"><svg class="mg-sol" viewBox="0 0 200 200" aria-hidden="true">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (q) { return arcoD(q * 2, 24, 140, c[0]); }).join('') + '</svg>' + h + '</div>';
  }
  window.BLMenuGrande = { html: htmlMenuGrande, marco: marcoGrande, tarjeta: tarjetaGrande, col: MG_COL, dib: DIB, grande: dibMg, igualar: function (el, h) { var t = document.createElement('div'); t.innerHTML = h; igualar(el, t); } };

  // ============================================================ CONFIGURACIÓN
  var BOOL = [true, false];
  function opcionesConfig() {
    var L = opcionesPartida();
    if (MZ() && !B.WEB) L.push({ k: '__musica', t: 'Música' });
    L.push({ k: '__ajustes', t: 'Ajustes' }, { k: '__volver', t: 'Volver' });
    return L;
  }
  function opcionesPartida() {
    var aj = cfg.ajustes, max = Math.max(16, cfg.jugadores.length, Number(aj.nJugadores) || 0), L = [];
    var nj = []; for (var i = 1; i <= max; i++) nj.push(i);
    var metas = []; for (var m = 300; m <= (Number(aj.puntajeMaximo) || 3000); m += 100) metas.push(m);
    if (metas.indexOf(Number(aj.puntosMeta)) < 0) metas.push(Number(aj.puntosMeta));
    L.push({ k: '__empezar', t: T.empezar });   // primero: con el botón ACEPTAR se empieza enseguida
    L.push({ k: 'tipoJuego', t: T.tipoJuego, vals: ['normal', 'profesional', 'campeonato', 'loteria', 'liga', 'torneo', 'desafio'], lb: nombreTipo });
    if (aj.tipoJuego === 'desafio') {
      aj.desafioTiros = tirosDesafio(); aj.desafioSeg = segDesafio();
      L.push({ k: 'desafio', t: 'Desafío', vals: ['rana3', 'alto5', 'reloj60'], lb: function (v) { return DESAFIOS[v].nombre; } });
      if (aj.desafio === 'reloj60') L.push({ k: 'desafioSeg', t: 'Tiempo por jugador', vals: [30, 45, 60, 90, 120], lb: function (v) { return v + ' segundos'; } });
      else L.push({ k: 'desafioTiros', t: 'Tiros por jugador', vals: [3, 5, 6, 7, 10], lb: function (v) { return v + ' tiros'; } });
      L.push({ k: 'nJugadores', t: T.nJugadores, vals: nj });
      L.push({ k: 'sorteoSalida', t: T.sorteo, vals: BOOL, lb: siNo });
      L.push({ k: 'foto', t: T.foto, vals: BOOL, lb: siNo });
      return L;
    }
    L.push({ k: 'nJugadores', t: T.nJugadores, vals: nj });
    if (aj.tipoJuego !== 'torneo' && aj.tipoJuego !== 'desafio' && aj.tipoJuego !== 'liga') L.push({ k: 'equipos', t: T.jugEq, vals: [false, true], lb: function (v) { return v ? T.equipos : T.jugadores; } });
    if (porEquipos() && aj.tipoJuego !== 'torneo' && aj.tipoJuego !== 'desafio') { var ne = []; for (var e = 2; e <= Math.max(2, Math.min(8, aj.nJugadores)); e++) ne.push(e); L.push({ k: 'nEquipos', t: T.nEquipos, vals: ne }); }
    if (aj.tipoJuego !== 'desafio') L.push({ k: 'puntosMeta', t: aj.tipoJuego === 'torneo' ? 'Puntos por partido' : T.puntosGanar, vals: metas.sort(function (a, b) { return a - b; }), lb: fmt });
    L.push({ k: 'foto', t: T.foto, vals: BOOL, lb: siNo });
    L.push({ k: 'monona', t: T.monona, vals: ['sin', '1rana', '2ranas', '2ranas1bot'], lb: function (v) { return { sin: T.sin, '1rana': T.r1, '2ranas': T.r2, '2ranas1bot': T.r2b }[v]; } });
    L.push({ k: 'descuento', t: T.descuento, vals: ['ninguno', 'ruleta', 'puntos', 'cero'], lb: function (v) { return T[v]; } });
    L.push({ k: 'sorteoSalida', t: T.sorteo, vals: BOOL, lb: siNo });
    L.push({ k: 'cambioAutomatico', t: T.cambioAuto, vals: BOOL, lb: siNo });
    return L;
  }
  function siNo(v) { return v ? T.si : T.no; }
  function lbVal(o, v) { return o.lb ? o.lb(v) : v; }
  var DESC = {
    normal: 'Gana el primero que llega a la meta.', profesional: 'Hay que llegar exacto a la meta. Si se pasa, pierde lo del turno.',
    campeonato: 'Se juega hasta definir todos los puestos.', loteria: 'Se sortea un número: quien lo haga exacto en un turno gana la lotería.',
    liga: 'Suma puntos de liga: 1.000, 800, 600, 400 y 400 a los 5 primeros. Los invitados no suman.',
    torneo: 'Eliminación directa por llaves: partidos uno contra uno, el ganador avanza hasta la final.',
    desafio: 'Reto corto por turnos con su propia tabla de récords.'
  };
  /** Nombre corto, color, dibujo y explicación de cada opción */
  var CORTO = { tipoJuego: 'Tipo de juego', nJugadores: 'Jugadores', equipos: 'Juegan', nEquipos: 'Equipos', puntosMeta: 'Puntos para ganar', foto: 'Foto', monona: 'Moñona', descuento: 'Descuento', sorteoSalida: 'Sorteo de salida', cambioAutomatico: 'Pasa el turno', desafio: 'Reto', desafioSeg: 'Tiempo', desafioTiros: 'Tiros' };
  var COL_OP = { __empezar: 'am', __musica: 'tu', __ajustes: 'az', __volver: 'ma', tipoJuego: 'ro', nJugadores: 'az', equipos: 'tu', nEquipos: 'mo', puntosMeta: 've', foto: 'ma', monona: 'na', descuento: 'mo', sorteoSalida: 'az', cambioAutomatico: 'tu', desafio: 'na', desafioSeg: 've', desafioTiros: 've' };
  var DIB_TIPO = { normal: 'diana', profesional: 'exacto', campeonato: 'podio', loteria: 'loteria', liga: 'escudo', torneo: 'llaves', desafio: 'reloj' };
  function valorOp(o) {
    var v = cfg.ajustes[o.k], es = (cfg.ajustes.idioma || 'es') === 'es';
    if (es && o.k === 'monona') return { sin: 'No', '1rana': '1 rana', '2ranas': '2 ranas', '2ranas1bot': '2 ranas y botella' }[v];
    if (es && o.k === 'equipos') return v ? 'En equipo' : 'Solos';
    if (es && o.k === 'cambioAutomatico') return v ? 'Solo' : 'Con botón';
    return String(lbVal(o, v));
  }
  function dibOp(o) {
    var aj = cfg.ajustes, v = aj[o.k], k = o.k;
    if (k === '__empezar') return DIB.jugar();
    if (k === '__musica') return DIB.musica();
    if (k === '__ajustes') return DIB.ajustes();
    if (k === '__volver') return DIB.volver();
    if (k === 'tipoJuego') return DIB[DIB_TIPO[v] || 'diana']();
    if (k === 'nJugadores' || k === 'equipos' || k === 'nEquipos') return capaD('<g fill="#FFF4D6"><circle cx="70" cy="74" r="32"/><path d="M12 176c4-42 26-62 58-62s54 20 58 62z"/></g><g fill="#FCD116"><circle cx="140" cy="88" r="26"/><path d="M96 176c3-34 20-50 44-50s44 16 48 50z"/></g>');
    if (k === 'puntosMeta') return DIB.meta();
    if (k === 'foto') return DIB.camara();
    if (k === 'monona') return DIB.rana(v !== 'sin');
    if (k === 'descuento') return v === 'ruleta' ? DIB.ruleta() : v === 'ninguno' ? DIB.boton(false) : DIB.puntos();
    if (k === 'sorteoSalida') return DIB.dados();
    if (k === 'cambioAutomatico') return DIB.turno();
    if (k === 'desafio') return v === 'reloj60' ? DIB.reloj() : v === 'rana3' ? DIB.rana(true) : DIB.diana();
    return k === 'desafioSeg' ? DIB.reloj() : DIB.bolas(true);
  }
  /** Los que van a jugar: los elegidos la última vez, y si faltan, los primeros de la lista */
  function carasConfig(n) {
    var P = cfg.jugadores, E = (cfg.ajustes.elegidos || []).map(function (id) { return P.filter(function (j) { return j.id === id; })[0]; }).filter(Boolean);
    P.forEach(function (j) { if (E.indexOf(j) < 0) E.push(j); });
    for (var i = E.length; i < n; i++) E.push({ id: 'x' + i, nombre: '', av: (i % 19) + 1 });
    return E.slice(0, n);
  }
  function descOp(o) {
    var aj = cfg.ajustes, v = aj[o.k];
    switch (o.k) {
      case '__empezar': return nombreTipo(aj.tipoJuego) + (aj.tipoJuego === 'desafio' ? '' : ' · meta ' + fmt(aj.puntosMeta));
      case 'tipoJuego': return v === 'desafio' ? parametrosDesafio().desc : DESC[v] || '';
      case 'nJugadores': return v === 1 ? 'Juega una persona' : 'Juegan ' + v + ' personas';
      case 'equipos': return v ? 'Suman los puntos entre todos' : 'Cada uno por su cuenta';
      case 'nEquipos': return 'Se reparten los jugadores';
      case 'puntosMeta': return aj.tipoJuego === 'profesional' ? 'Hay que llegar exacto' : 'El que llega, gana';
      case 'foto': return v ? 'Se toma antes de empezar' : 'Se usa la del perfil';
      case 'monona': return v === 'sin' ? 'No se juega con moñona' : 'Todas las bolas adentro';
      case 'descuento': return { ninguno: 'Los blanqueos no quitan puntos', ruleta: 'La ruleta dice cuánto se pierde', puntos: 'Los blanqueos quitan puntos', cero: 'Los blanqueos dejan en cero' }[v] || '';
      case 'sorteoSalida': return v ? 'La suerte dice quién sale' : 'Salen en el orden elegido';
      case 'cambioAutomatico': return v ? 'Pasa al lanzar la última bola' : 'Se pasa con ACEPTAR';
      case 'desafio': return parametrosDesafio().desc;
    }
    return '';
  }
  function rConfig() {
    var aj = cfg.ajustes, ops = opcionesConfig(); if (sel >= ops.length) sel = ops.length - 1;
    chips([]); pie([]);
    var es = (aj.idioma || 'es') === 'es', x = ops[sel], emp = x.k === '__empezar', fijo = { __musica: ['Canciones', 'Busca, pon y guarda', 'Abrir la música'], __ajustes: ['De la máquina', 'Perfiles, liga, sonidos y más', 'Abrir los ajustes'], __volver: ['Al inicio', '', 'Volver al inicio'] }[x.k], impar = (ops.length - 1) % 2 === 1;
    var gente = x.k === '__empezar' || x.k === 'nJugadores' || x.k === 'equipos' || x.k === 'nEquipos';
    var sig = ''; if (x.vals) { var g = aj[x.k]; aj[x.k] = x.vals[(x.vals.indexOf(g) + 1) % x.vals.length]; sig = valorOp(x); aj[x.k] = g; }
    pintar(htmlMenuGrande({
      titulo: es ? 'Partida nueva' : T.config, chips: [[T.modo, nombreTipo(aj.tipoJuego)]], sel: sel,
      ops: ops.map(function (o) { var e = o.k === '__empezar'; return { id: o.k, t: e ? T.empezar : es && CORTO[o.k] || o.t, v: e ? null : o.k === '__musica' ? 'Canciones' : o.k === '__ajustes' ? 'De la máquina' : o.k === '__volver' ? 'Al inicio' : valorOp(o), col: COL_OP[o.k] || 'na', dib: dibOp(o), ancho: e || impar && o.k === 'tipoJuego', oro: e, orden: e ? 9 : 0 }; }),
      esc: { arte: gente ? carasMg(carasConfig(Number(aj.nJugadores) || 2)) : dibMg(dibOp(x)), lb: emp ? (es ? '¿Listos?' : '') : es && CORTO[x.k] || x.t, val: emp ? (es ? '¡A jugar!' : T.empezar) : fijo ? fijo[0] : valorOp(x), desc: fijo ? fijo[1] : es ? descOp(x) : '' },
      teclas: [['CAMBIAR', T.siguiente], ['ACEPTAR', emp ? T.empezar : fijo ? fijo[2] : esNumero(x) ? T.cambiar : es ? 'Poner ' + sig : T.cambiar]]
    }));
  }
  var guardarT = null;
  function guardarCfg() { clearTimeout(guardarT); guardarT = setTimeout(guardarYa, 600); }
  /** Guarda de una. Si no se pudo, se vuelve a intentar solo */
  function guardarYa() {
    clearTimeout(guardarT); guardarT = null;
    return api.guardar(cfg).catch(function () { if (!guardarT) guardarT = setTimeout(guardarYa, 3000); });
  }
  function cambiarOpcion(dir) {
    var ops = opcionesConfig(), o = ops[sel]; if (!o || !o.vals) return;
    var aj = cfg.ajustes, i = o.vals.indexOf(aj[o.k]);
    aj[o.k] = o.vals[(i + dir + o.vals.length) % o.vals.length];
    if (o.k === 'nJugadores' && aj.nEquipos > aj.nJugadores) aj.nEquipos = Math.max(2, aj.nJugadores);
    Sonido.efecto('menu'); guardarCfg(); render();
  }
  /** Solo los números largos se suman y restan; lo que tiene nombre (tipo de juego, moñona…) pasa al siguiente con ACEPTAR */
  function esNumero(o) { return o.vals.length > 6 && o.vals.every(function (v) { return typeof v === 'number' && isFinite(v); }); }
  /** Un número con muchas opciones: se suma y se resta, sin dar toda la vuelta si se pasaron */
  function ponerNumero(o) {
    var k = o.k, aj = function () { return cfg.ajustes; };
    Sonido.efecto('menu');
    AJ.pedirNumero(CORTO[k] || o.t, function () { return Number(aj()[k]) || 0; }, function (v) { aj()[k] = v; if (k === 'nJugadores' && aj().nEquipos > v) aj().nEquipos = Math.max(2, v); guardarCfg(); },
      { min: Math.min.apply(null, o.vals), max: Math.max.apply(null, o.vals), pasos: k === 'puntosMeta' ? [100, 500] : [1] }, function () { cerrarCapa(); render(); });
  }
  function accConfig(a) {
    var ops = opcionesConfig();
    if (a === 'A' || a === 'ABAJO') { sel = (sel + 1) % ops.length; Sonido.efecto('menu'); render(); }
    else if (a === 'ARRIBA') { sel = (sel - 1 + ops.length) % ops.length; render(); }
    else if (a === 'B' || a === 'DER') { if (ops[sel].k === '__empezar') abrirElegir(); else if (ops[sel].k === '__musica') { Sonido.efecto('menu'); MZ().abrir(); } else if (ops[sel].k === '__ajustes') { Sonido.efecto('menu'); ir('operador'); } else if (ops[sel].k === '__volver') { Sonido.efecto('menu'); ir('inicio'); } else if (a === 'B' && esNumero(ops[sel])) ponerNumero(ops[sel]); else cambiarOpcion(1); }
    else if (a === 'IZQ') cambiarOpcion(-1);
    else if (a === 'START') abrirElegir();
    else if (a === 'ATRAS') ir('inicio');
  }

  // ============================================================ ¿QUIÉNES JUEGAN? (elegir de los jugadores creados)
  // CAMBIAR se mueve · ACEPTAR marca/desmarca. El orden en que se marcan es el orden de salida.
  // "Nuevo jugador" crea uno y ahí mismo se escribe su nombre (la foto, desde el celular o con la cámara al empezar).
  // El cursor: 0… = jugadores, -1 Empezar, -2 Volver, -3 Cambiar nombre (del último que se marcó)
  var elig = null;
  function minimoJugadores() { return cfg.ajustes.tipoJuego === 'torneo' ? 2 : 1; }
  function maximoJugadores() { return 999; }   // sin tope: juegan todos los que se marquen
  function abrirElegir() {
    var aj = cfg.ajustes, ids = cfg.jugadores.map(function (j) { return j.id; });
    var antes = (aj.elegidos || []).filter(function (id) { return ids.indexOf(id) >= 0; });
    if (!antes.length) antes = ids.slice(0, Math.min(ids.length, Number(aj.nJugadores) || 2));
    elig = { sel: antes.slice(0, maximoJugadores()), cur: -1 };   // -1 = el botón Empezar (lo más rápido si repiten los mismos)
    ir('elegir');
  }
  function itemsElegir() { return cfg.jugadores.map(function (j) { return { j: j }; }).concat([{ nuevo: true }]); }
  function rElegir() {
    if (!elig) { abrirElegir(); return; }
    var aj = cfg.ajustes, items = itemsElegir(), n = elig.sel.length, max = maximoJugadores();
    chips([[T.modo, nombreTipo(aj.tipoJuego)], ['Elegidos', n]]);
    var COLS = 5, FILAS = 3, porPag = COLS * FILAS;
    var pag = elig.cur < 0 ? 0 : Math.floor(elig.cur / porPag), desde = pag * porPag, pags = Math.ceil(items.length / porPag);
    var celdas = items.slice(desde, desde + porPag).map(function (it, k) {
      var i = desde + k, on = i === elig.cur;
      if (it.nuevo) return '<div class="el-c el-nuevo card' + (on ? ' on' : '') + '"><span class="el-mas">+</span><b class="el-nom">Nuevo jugador</b><span class="mu el-sub">Escribe su nombre</span></div>';
      var pos = elig.sel.indexOf(it.j.id);
      return '<div class="el-c card' + (on ? ' on' : '') + (pos >= 0 ? ' elegido' : '') + '"><span class="av el-av">' + foto(it.j) + '</span>' +
        (pos >= 0 ? '<span class="el-pos">' + (pos + 1) + '°</span>' : '') + '<b class="el-nom corta">' + esc(it.j.nombre) + '</b>' +
        '<span class="mu el-sub">' + (pos >= 0 ? 'Juega' : it.j.invitado ? 'Invitado' : 'Toca ACEPTAR') + '</span></div>';
    }).join('');
    var lista = elig.sel.map(function (id, k) {
      var j = cfg.jugadores.filter(function (x) { return x.id === id; })[0]; if (!j) return '';
      var fh = Math.max(16, Math.min(56, Math.floor(540 / Math.max(1, elig.sel.length)))), fa = fh - 10;
      return '<div class="f ac el-fila" style="height:' + fh + 'px;font-size:' + Math.min(24, Math.round(fh * .45)) + 'px"><b class="disp acc" style="width:52px">' + (k + 1) + '°</b><span class="av" style="width:' + fa + 'px;height:' + fa + 'px;margin-right:12px;flex:none">' + foto(j) + '</span><span class="corta">' + esc(j.nombre) + '</span></div>';
    }).join('');
    var puede = n >= minimoJugadores(), nm = jugadorRenombrar();
    pintar('<div class="cuerpo el">' +
      '<div class="fc" style="min-width:0"><div class="f jb" style="align-items:flex-end;margin-bottom:18px"><h1 class="h1" style="font-size:60px">¿Quiénes juegan?</h1>' +
      '<span class="mu" style="font-size:20px">' + (pags > 1 ? 'Página ' + (pag + 1) + ' de ' + pags : cfg.jugadores.length + ' creados') + '</span></div>' +
      '<div class="el-grid">' + celdas + '</div></div>' +
      '<div class="card fc el-lado"><span class="lb">Orden de salida' + (aj.sorteoSalida ? ' (luego se sortea)' : '') + '</span><div class="fc el-lista">' + (lista || '<span class="mu" style="font-size:20px;margin-top:12px">Marca a los que juegan</span>') + '</div>' +
      '<span class="btn el-emp' + (elig.cur === -1 ? ' foco' : '') + (puede ? '' : ' apagado') + '">Empezar · ' + n + '</span>' +
      '<div class="el-ab"><span class="btn2' + (elig.cur === -2 ? ' foco' : '') + '">Volver</span>' + (nm ? '<span class="btn2 el-nb' + (elig.cur === -3 ? ' foco' : '') + '"><small>Cambiar nombre</small>' + esc(nm.nombre) + '</span>' : '') + '</div></div></div>');
    var itc = items[elig.cur];
    pie([['CAMBIAR', 'Moverse'], ['ACEPTAR', elig.cur === -1 ? 'Empezar' : elig.cur === -2 ? 'Volver a las opciones' : elig.cur === -3 ? 'Cambiar nombre' : itc && itc.nuevo ? 'Crear jugador' : 'Marcar / quitar']]);
  }
  /** A quién se le cambia el nombre con el botón del lado: el último que se marcó o se creó */
  function jugadorRenombrar() {
    var id = elig.ult && elig.sel.indexOf(elig.ult) >= 0 ? elig.ult : elig.sel[elig.sel.length - 1];
    return cfg.jugadores.filter(function (x) { return x.id === id; })[0] || null;
  }
  function accElegir(a) {
    var items = itemsElegir(), total = items.length;
    // Empezar → Volver → Cambiar nombre → los jugadores → Empezar
    var orden = [-1, -2].concat(jugadorRenombrar() ? [-3] : []); for (var z = 0; z < total; z++) orden.push(z);
    var pos = Math.max(0, orden.indexOf(elig.cur));
    if (a === 'A' || a === 'ABAJO' || a === 'DER') { elig.cur = orden[(pos + 1) % orden.length]; render(); return; }
    if (a === 'ARRIBA' || a === 'IZQ') { elig.cur = orden[(pos - 1 + orden.length) % orden.length]; render(); return; }
    if (a === 'B' && elig.cur === -2) { Sonido.efecto('menu'); ir('config'); return; }
    if (a === 'B' && elig.cur === -3) { abrirNombre(jugadorRenombrar(), false); return; }
    if (a === 'ATRAS') { ir('config'); return; }
    if (a === 'START' || (a === 'B' && elig.cur < 0)) { empezarElegidos(); return; }
    if (a !== 'B') return;
    var it = items[elig.cur]; if (!it) return;
    if (it.nuevo) {
      if (elig.sel.length >= maximoJugadores()) { aviso('Máximo ' + maximoJugadores() + ' jugadores'); return; }
      var n = cfg.jugadores.length + 1, nombres = cfg.jugadores.map(function (j) { return j.nombre; });
      while (nombres.indexOf('Jugador ' + n) >= 0) n++;
      var nj = { id: 'j' + Date.now().toString(36), nombre: 'Jugador ' + n, av: (n % B.N_RANAS) + 1 };
      cfg.jugadores.push(nj); elig.sel.push(nj.id); guardarCfg();
      Sonido.efecto('menu'); elig.ult = nj.id;
      elig.cur = total; render(); abrirNombre(nj, true); return;   // el cursor queda en "Nuevo jugador" para crear otro
    }
    var k = elig.sel.indexOf(it.j.id);
    if (k >= 0) elig.sel.splice(k, 1);
    else if (elig.sel.length >= maximoJugadores()) { aviso('Máximo ' + maximoJugadores() + ' jugadores'); return; }
    else { elig.sel.push(it.j.id); elig.ult = it.j.id; }
    Sonido.efecto('menu'); render();
  }

  // ------------------------------------------------------------ escribir el nombre con los dos botones
  // Primero se escoge el renglón y luego la letra. Con la primera letra ya salen nombres conocidos para no escribirlo todo.
  var ABC = ['ABCDEFG', 'HIJKLMN', 'ÑOPQRST', 'UVWXYZ', 'ÁÉÍÓÚ'];
  var NOMBRES = ('Adriana Alberto Alejandra Alejandro Alex Alicia Álvaro Ana Andrea Andrés Ángel Ángela Antonio Armando Beatriz Brayan Camila Camilo Carlos Carmen Carolina Catalina César Claudia Cristian Cristina ' +
    'Daniel Daniela David Diana Diego Edgar Eduardo Elena Elkin Enrique Esteban Fabián Felipe Fernanda Fernando Francisco Gabriel Gabriela Germán Gloria Gustavo Harold Héctor Henry Hernán Hugo Iván Isabel ' +
    'Jaime Jairo Javier Jenny Jesús Jhon Jorge José Juan Juana Julián Juliana Julio Karen Kevin Laura Leidy Leonardo Lina Lucía Luis Luisa Luz Manuel Marcela Marcos Margarita María Mariana Mario Marta Martín Mateo Mauricio Melissa Miguel Milena Mónica ' +
    'Natalia Néstor Nelson Nicolás Nubia Octavio Olga Omar Óscar Pablo Paola Patricia Paula Pedro Pilar Rafael Ramiro Raúl Ricardo Roberto Rodrigo Rosa Rubén Samuel Sandra Santiago Sara Sebastián Sergio Sofía Sonia Tatiana Teresa Tomás Valentina Valeria Vanessa Verónica Víctor Viviana Walter William Wilson Ximena Yamile Yesid Yolanda Yuliana').split(' ');
  function sinTilde(t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  /** Escribir cualquier nombre (liga, local, paquete…). poner devuelve un texto si no se puede */
  function abrirTexto(o) {
    capa = { tipo: 'nombre', libre: o, txt: o.txt, max: o.max, f: 0, c: -1, t0: Date.now() };
    capa.f = o.txt ? 0 : 2; rNombre();
  }
  function abrirNombre(j, nuevo, fin) {
    if (!j) return;
    Sonido.efecto('menu');
    capa = { tipo: 'nombre', id: j.id, nuevo: nuevo, txt: nuevo ? '' : j.nombre, f: 0, c: -1, t0: Date.now() };
    capa.f = nuevo ? 1 : 0; capa.fin = fin;   // nuevo: arranca en las letras; si se cambia, arranca en Listo / Borrar
    rNombre();
  }
  function filasNombre() {
    var L = [], q = sinTilde(capa.txt.trim());
    if (q && !/\s/.test(q) && (!capa.libre || /jugador/.test(capa.libre.titulo))) {
      var s = NOMBRES.filter(function (x) { var y = sinTilde(x); return y.indexOf(q) === 0 && y !== q; }).slice(0, 4);
      if (s.length) L.push({ k: 'sug', c: s });
    }
    L.push({ k: 'acc', c: ['Listo', 'Borrar', 'Espacio', 'Volver'] });
    if (capa.libre && L.length < 2) L.push({ k: 'abc', c: '0123456789'.split('') });
    return L.concat(ABC.map(function (x) { return { k: 'abc', c: x.split('') }; }));
  }
  function rNombre() {
    var F = filasNombre(), j = cfg.jugadores.filter(function (x) { return x.id === capa.id; })[0] || {}, el = $('capa');
    capa.f = Math.min(capa.f, F.length - 1);
    el.className = 'capa velo'; el.style.background = '';
    el.innerHTML = '<div class="tn"><div class="tn-cab">' + (capa.libre ? '' : '<span class="av tn-av">' + foto(j) + '</span>') + '<div class="tn-tx"><span class="lb">' + (capa.libre ? esc(capa.libre.titulo) : capa.nuevo ? 'Nombre del jugador nuevo' : 'Cambiar nombre') + '</span>' +
      '<b class="tn-nom" style="font-size:' + (capa.txt.length > 12 ? 74 : 96) + 'px">' + esc(capa.txt).replace(/ /g, '&nbsp;') + '<i></i></b></div></div>' +
      F.map(function (r, i) {
        var enF = i === capa.f;
        return '<div class="tn-f ' + r.k + (enF ? ' on' : '') + '">' + r.c.map(function (x, k) { return '<span class="tn-l' + (enF && capa.c === k ? ' on' : '') + '">' + esc(x) + '</span>'; }).join('') +
          '<span class="tn-l tn-otra' + (enF && capa.c === r.c.length ? ' on' : '') + '">' + (enF && capa.c >= 0 ? 'Otro renglón' : '') + '</span></div>';
      }).join('') + '<div class="tn-ay"><span class="kc">CAMBIAR</span>Moverse<span class="kc">ACEPTAR</span>' + (capa.c < 0 ? 'Entrar al renglón' : 'Escoger') + '</div></div>';
    el.classList.remove('oculto');
    pie(capa.c < 0 ? [['CAMBIAR', 'Otro renglón'], ['ACEPTAR', 'Entrar']] : [['CAMBIAR', 'Siguiente'], ['ACEPTAR', 'Escoger']]);
  }
  function accNombre(a) {
    var F = filasNombre(), r = F[Math.min(capa.f, F.length - 1)], n = r.c.length;
    if (a === 'ATRAS') { if (capa.c >= 0) { capa.c = -1; rNombre(); } else dejarNombre(); return; }
    if (a === 'START') { guardarNombre(); return; }
    var paso = a === 'A' || a === 'ABAJO' || a === 'DER' ? 1 : a === 'ARRIBA' || a === 'IZQ' ? -1 : 0;
    if (paso) {
      if (capa.c < 0) capa.f = (capa.f + paso + F.length) % F.length; else capa.c = (capa.c + paso + n + 1) % (n + 1);
      Sonido.efecto('menu'); rNombre(); return;
    }
    if (a !== 'B' || Date.now() - capa.t0 < 350) return;
    Sonido.efecto('menu');
    if (capa.c < 0) { capa.c = 0; rNombre(); return; }
    if (capa.c >= n) { capa.c = -1; rNombre(); return; }
    var v = r.c[capa.c];
    if (r.k === 'acc') {
      if (v === 'Listo') { guardarNombre(); return; }
      if (v === 'Volver') { dejarNombre(); return; }
      if (v === 'Borrar') { capa.txt = capa.txt.slice(0, -1); capa.f = filasNombre().map(function (x) { return x.k; }).indexOf('acc'); rNombre(); return; }   // queda en Borrar para seguir
      if (capa.txt && !/ $/.test(capa.txt) && capa.txt.length < (capa.max || 16)) capa.txt += ' ';
      capa.c = -1; irFila('abc');
    } else if (r.k === 'sug') { capa.txt = v; capa.c = -1; irFila('acc'); }
    else {
      if (capa.txt.length >= (capa.max || 16)) { aviso('Hasta ' + (capa.max || 16) + ' letras'); return; }
      capa.txt += !capa.txt || / $/.test(capa.txt) ? v : v.toLowerCase();
      capa.c = -1; if (filasNombre()[0].k === 'sug') capa.f = 0; else irFila('acc');
    }
    rNombre();
  }
  function irFila(k) { var F = filasNombre(); for (var i = 0; i < F.length; i++) if (F[i].k === k) { capa.f = i; return; } }
  /** Volver sin guardar. Si era un jugador que se estaba creando, no se crea */
  function dejarNombre() {
    var o = capa.libre, fin = o ? o.fin : capa.fin, id = capa.nuevo && capa.id;
    if (id) { cfg.jugadores = cfg.jugadores.filter(function (x) { return x.id !== id; }); if (elig) elig.sel = elig.sel.filter(function (x) { return x !== id; }); guardarCfg(); }
    cerrarCapa(); if (fin) fin(); else render();
  }
  function guardarNombre() {
    if (capa.libre) {
      var yo = capa, mal = capa.libre.poner(capa.txt.trim());
      if (typeof mal === 'string') { aviso(mal, 2600); return; }
      if (capa === yo) cerrarCapa();
      yo.libre.fin(); return;
    }
    var fin = capa.fin;
    var id = capa.id, j = cfg.jugadores.filter(function (x) { return x.id === id; })[0], nuevo = capa.txt.trim();
    if (j && nuevo && nuevo !== j.nombre) {
      if (cfg.jugadores.some(function (x) { return x !== j && x.nombre.trim().toLowerCase() === nuevo.toLowerCase(); })) { aviso('Ya hay un jugador llamado ' + nuevo, 2600); return; }
      // La liga guarda los puntos por nombre: se van con él
      var antes = j.nombre, cambia = function (L) { return L ? L.map(function (x) { return x === antes ? nuevo : x; }) : L; };
      var R = (cfg.liga.rondas || []).slice(); (cfg.liga.terminadas || []).forEach(function (t) { R = R.concat(t.rondas || []); });
      R.forEach(function (r) { r.resultados = cambia(r.resultados); if (r.jugaron) r.jugaron = cambia(r.jugaron); if (r.deben) r.deben = cambia(r.deben); });
      j.nombre = nuevo; guardarCfg();
    }
    cerrarCapa(); if (fin) fin(); else render();
  }
  function empezarElegidos() {
    if (elig.sel.length < minimoJugadores()) { aviso(minimoJugadores() > 1 ? 'Elige al menos 2 jugadores' : 'Elige al menos un jugador'); return; }
    var aj = cfg.ajustes;
    aj.elegidos = elig.sel.slice(); aj.nJugadores = elig.sel.length;
    if (aj.equipos && aj.nEquipos > aj.nJugadores) aj.nEquipos = Math.max(2, aj.nJugadores);
    guardarCfg();
    empezar(false, { orden: elig.sel.slice() });
  }

  // ============================================================ INICIO DE PARTIDA
  var flujo = null; // {comps, fotos:[jugadores], paso}
  function empezar(desdePanel, opc) {
    opc = opc || {};
    var aj = cfg.ajustes;
    // Desde la máquina no se borra un torneo a medias: se sigue (ahí mismo se puede abandonar)
    if (!desdePanel && !opc.comps && aj.tipoJuego === 'torneo' && torneo && !torneo.campeon) { ir('torneo'); return; }
    origenPanel = !!desdePanel;
    api.contador(0, true).then(function (c) { cfg.contador = c; }).catch(function () { });
    Sonido.detenerTodo();
    var individual = aj.tipoJuego === 'torneo' || aj.tipoJuego === 'desafio';
    var comps = opc.comps || (individual ? Motor.armar({ ajustes: Object.assign({}, aj, { equipos: false }), jugadores: cfg.jugadores }, opc.orden) : Motor.armar(cfg, opc.orden));
    if (aj.tipoJuego === 'torneo' && !opc.comps && comps.length < 2) { aviso('El torneo necesita al menos 2 jugadores'); return; }
    var jugadores = []; comps.forEach(function (c) { c.miembros.forEach(function (m) { jugadores.push(m); }); });
    // Foto solo a quien no tiene foto guardada en su perfil (o a todos si se pide foto nueva siempre)
    var sinFotoGuardada = jugadores.filter(function (m) { return aj.fotoSiempre || !(cfg.media && cfg.media['foto_' + m.id]); });
    flujo = { comps: comps, jugadores: jugadores, fotos: sinFotoGuardada, iFoto: 0 };
    if (aj.foto && !opc.sinFoto && sinFotoGuardada.length) ir('foto');
    else despuesDeFotos();
  }
  /** En la liga los puntos son de cada persona: no hay equipos aunque hayan quedado prendidos de otro modo */
  function porEquipos() { return !!cfg.ajustes.equipos && cfg.ajustes.tipoJuego !== 'liga'; }
  function despuesDeFotos() {
    apagarCamara();
    if (flujo.alFin) { flujo.alFin(); return; }
    var aj = cfg.ajustes;
    var solos = aj.tipoJuego === 'torneo' || aj.tipoJuego === 'desafio';
    if (!solos && porEquipos()) { flujo.sorteo = 'equipos'; ir('sorteo'); }
    else if (aj.sorteoSalida && flujo.comps.length > 1) { flujo.sorteo = 'salida'; ir('sorteo'); }
    else empezarCon(flujo.comps);
  }
  /** Ya se sabe el orden (sorteado o el escogido): empieza lo que toque */
  function empezarCon(comps) {
    var t = cfg.ajustes.tipoJuego;
    if (t === 'torneo') iniciarTorneo(comps); else if (t === 'desafio') iniciarDesafio(comps); else arrancar(comps);
  }
  // ============================================================ VIDEOS (bienvenida al abrir y transición al empezar partida)
  // Pantalla completa encima de todo. ACEPTAR o CAMBIAR lo saltan. Si el video no carga, se sigue sin esperar.
  var VID = { activo: false, fin: null, t: null };
  // Android dibuja un ícono gris en los videos que aún no tienen imagen: se tapa con uno transparente
  // y la capa solo aparece cuando el video ya avanzó (hay un cuadro de verdad en pantalla).
  var SIN_POSTER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  function mostrarConImagen(cont, v) {
    cont.classList.remove('listo');
    var ver = function () { if (v.currentTime > 0.02 && v.readyState >= 2) { v.removeEventListener('timeupdate', ver); cont.classList.add('listo'); quitarCarga(); } };
    v.addEventListener('timeupdate', ver);
  }
  function capaVideo() {
    var cont = $('vidCapa');
    if (!cont) { cont = document.createElement('div'); cont.id = 'vidCapa'; cont.className = 'vid oculto'; cont.innerHTML = '<video playsinline preload="auto" poster="' + SIN_POSTER + '"></video><span class="vid-saltar"><b>ACEPTAR</b> Saltar</span>'; $('escenario').appendChild(cont); }
    return cont;
  }
  function verVideo(archivo, alFin) {
    terminarVideo(true);
    var cont = capaVideo();
    var v = cont.querySelector('video');
    VID.activo = true; VID.fin = alFin || null;
    Sonido.detenerTodo();
    VID.t0 = 0; VID.avance = Date.now(); VID.pos = 0; VID.repetido = false;
    var arrancar1 = function () {
      var p = v.play(); if (p && p.catch) p.catch(function (e) {
        if (!VID.activo || (e && e.name === 'AbortError')) return;
        v.muted = true; var p2 = v.play(); if (p2 && p2.catch) p2.catch(function (e2) {
          if (!VID.activo || (e2 && e2.name !== 'NotAllowedError')) return;
          terminarVideo(); alTocar(function () { if (pant === 'inicio' && !motor) verVideo(archivo, alFin); });
        });
      });
    };
    v.onended = function () { terminarVideo(); };
    // Si el aparato falla al abrirlo (pasa recién encendido), se intenta otra vez desde el comienzo antes de rendirse
    v.onerror = function () {
      if (!VID.activo) return; diag('intro error ' + (v.error && v.error.code));
      if (VID.repetido) { terminarVideo(); return; }
      VID.repetido = true; cont.classList.remove('listo'); VID.avance = Date.now() + 1200;
      setTimeout(function () { if (!VID.activo) return; v.src = '../video/' + archivo; mostrarConImagen(cont, v); arrancar1(); }, 1200);
    };
    // Android puede pausarlo solo (otro sonido del sistema, un aviso al encender): sigue donde iba
    v.onpause = function () { if (VID.activo && !v.ended) setTimeout(function () { if (VID.activo && v.paused && !v.ended && !document.hidden) arrancar1(); }, 150); };
    var volV = Math.max(0, Math.min(1, Number(cfg.ajustes.volMusica) || 0.8)), aparte = Sonido.introAparte();
    v.muted = aparte; v.volume = volV; v.ontimeupdate = aparte ? function () { if (VID.activo) Sonido.introSigue(v, volV); } : null;
    var dir = VID.datos && VID.datos.archivo === archivo ? VID.datos.url : '../video/' + archivo;
    if (VID.abierto !== dir || v.error) v.src = dir;   // si ya se dejó abierto, no se vuelve a cargar
    VID.abierto = null;
    mostrarConImagen(cont, v); cont.classList.remove('oculto', 'sale', 'ya');
    arrancar1();
    // Vigila que avance (no un reloj fijo: si el aparato va lento, el video termina igual completo)
    clearInterval(VID.t); VID.t = setInterval(function () {
      if (v.currentTime > VID.pos + 0.02) { VID.pos = v.currentTime; VID.avance = Date.now(); if (!VID.t0) VID.t0 = Date.now(); return; }
      if (document.hidden) { VID.avance = Date.now(); return; }
      var quieto = Date.now() - VID.avance;
      if (quieto > 7000) { diag('intro quieto en ' + v.currentTime.toFixed(1)); terminarVideo(); }
      else if (quieto > 1500 && v.paused) arrancar1();
    }, 500);
    // Un instante antes del final sale el destello; en su punto más fuerte se cambia el video por la portada
    (function mirar() {
      if (!VID.activo || v.ended) return;
      if (v.duration && v.currentTime >= v.duration - FUNDE_S) { terminarVideo(); return; }
      requestAnimationFrame(mirar);
    })();
  }
  var FUNDE_S = 0.22, PICO_MS = 130;
  /** Destello dorado con su golpe: tapa el cambio de una imagen a otra. enPico se llama cuando está más fuerte */
  function destello(enPico) {
    var d = $('destello');
    if (!d) { d = document.createElement('div'); d.id = 'destello'; d.innerHTML = '<i></i>'; $('escenario').appendChild(d); }
    d.className = ''; void d.offsetWidth; d.className = 'on';
    Sonido.destello(); setTimeout(enPico, PICO_MS + 20); setTimeout(function () { d.className = ''; }, 1100);
  }
  function terminarVideo(sinSeguir) {
    if (!VID.activo) return false;
    VID.activo = false; clearInterval(VID.t); Sonido.introPara(true);
    var cont = $('vidCapa'), fin = VID.fin; VID.fin = null;
    var seVeia = !!cont && cont.classList.contains('listo'), conFin = !!fin && !sinSeguir, n = VID.n = (VID.n || 0) + 1;
    var quitar = function (deUna) {
      quitarCarga(); if (!cont || VID.n !== n) return;
      var v = cont.querySelector('video'); try { v.pause(); } catch (e) { }
      cont.classList.toggle('ya', !!deUna); cont.classList.add('sale');
      setTimeout(function () { if (!VID.activo && VID.n === n) { cont.classList.add('oculto'); v.removeAttribute('src'); try { v.load(); } catch (e) { } } }, 2400);
    };
    if (seVeia && conFin) {
      arrancando = true;
      destello(function () { quitar(true); });
      // Las piezas entran mientras el destello se apaga
      setTimeout(function () { arrancando = false; fin(); }, PICO_MS + 330);
      return true;
    }
    quitar(false);
    if (conFin) { arrancando = true; setTimeout(function () { arrancando = false; fin(); }, 200); }
    return true;
  }
  /** Pantalla de carga: se quita (fundida) cuando el video ya se está viendo o cuando no hay video */
  function avanceCarga(f) { var b = $('caBarra'); if (b) b.style.transform = 'translateX(' + (Math.min(1, f) * 100 - 100) + '%)'; }
  function quitarCarga() {
    var c = $('carga'); if (!c || c.classList.contains('sale')) return;
    avanceCarga(1); c.classList.add('sale'); setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 600);
  }
  /**
   * Al empezar cada partida: las bolas con chispas (video transparente) vuelan sobre la pantalla;
   * en plena explosión aparece la partida debajo y se va armando pieza por pieza.
   * (El video de la taberna es solo para cuando se enciende la máquina.)
   */
  var alfaT = null;
  var audioBolas = null;
  // En un celular con ahorro de batería el navegador no deja arrancar videos solos: se reproduce con el primer toque
  function alTocar(f) { var h = function () { document.removeEventListener('pointerup', h, true); f(); }; document.addEventListener('pointerup', h, true); }
  // El video lleva el color arriba y la transparencia abajo, y se combinan al dibujar: así lo descifra el chip de video
  // (el webm transparente lo descifra el procesador, que en la máquina no alcanza) y también sirve en iPhone.
  // El webm queda de respaldo para aparatos sin WebGL.
  var SAFARI = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent) || /[?&]safari\b/.test(location.search);
  var MEZCLA = null;
  function hayMezcla() { return SAFARI || (function () { try { var g = document.createElement('canvas').getContext('webgl'); if (!g) return false; var x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return true; } catch (e) { return false; } })(); }
  /**
   * Deja las bolas listas en el primer cuadro (video abierto, primer cuadro descifrado y ya dibujado una vez), para que
   * salgan apenas termina el sorteo. Android suelta los videos quietos: por eso se repite al acercarse el momento.
   */
  function calentarBolas() {
    if (!cfg.ajustes.bolasInicio || VID.activo || pant === 'partida' || pant === 'desafio') return;
    var cont = capaBolas(), v = cont.querySelector('video');
    if (cont.enUso || cont.calienta || v.error || Date.now() - (cont.caliente || 0) < 8000) return;
    cont.calienta = true; var t0 = Date.now();
    var fin = function () { cont.calienta = false; try { v.pause(); if (v.currentTime) v.currentTime = 0; } catch (e) { } };
    var p; try { p = v.play(); } catch (e) { } if (p && p.catch) p.catch(function () { if (!cont.enUso) cont.calienta = false; });
    (function mirar() {
      if (!cont.calienta) return;   // empezó la partida: ya la maneja conTransicion
      if (v.readyState >= 2 && v.currentTime > 0) { if (cont.pintar) cont.pintar(); cont.caliente = Date.now(); fin(); return; }
      if (Date.now() - t0 > 4000) { fin(); return; }
      setTimeout(mirar, 30);
    })();
  }
  function capaBolas() {
    var cont = $('capaAlfa');
    if (cont) return cont;
    if (MEZCLA === null) MEZCLA = hayMezcla();
    cont = document.createElement('div'); cont.id = 'capaAlfa'; cont.className = 'alfa oculto';
    cont.innerHTML = '<video playsinline muted preload="auto" poster="' + SIN_POSTER + '"></video>' + (MEZCLA ? '<canvas width="960" height="540"></canvas>' : '');
    $('escenario').appendChild(cont);
    var v = cont.querySelector('video'); v.muted = true;
    v.src = '../video/' + (MEZCLA ? 'inicio-partida-ios.mp4' : 'inicio-partida.webm');
    if (MEZCLA) { v.className = 'fuente'; cont.pintar = pintorAlfa(cont.querySelector('canvas'), v); }
    try { v.load(); } catch (e) { }
    return cont;
  }
  function pintorAlfa(cv, v) {
    var g = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true }); if (!g) return null;
    var sh = function (t, s) { var x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); return x; }, pr = g.createProgram();
    g.attachShader(pr, sh(g.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'));
    g.attachShader(pr, sh(g.FRAGMENT_SHADER, 'precision mediump float;varying vec2 u;uniform sampler2D t;void main(){vec3 c=texture2D(t,vec2(u.x,u.y*.498)).rgb;float a=texture2D(t,vec2(u.x,.502+u.y*.498)).r;a=clamp((a-.03)*1.04,0.,1.);gl_FragColor=vec4(min(c,vec3(a)),a);}'));
    g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.bindAttribLocation(pr, 0, 'p'); g.vertexAttribPointer(g.getAttribLocation(pr, 'p'), 2, g.FLOAT, false, 0, 0);
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]].forEach(function (x) { g.texParameteri(g.TEXTURE_2D, x[0], x[1]); });
    return function () { if (v.readyState < 2) return; try { g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, v); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); } catch (e) { } };
  }
  function conTransicion(seguir) {
    terminarVideo(true);   // si la bienvenida seguía sonando, se corta
    if (!cfg.ajustes.bolasInicio) { seguir(); return; }
    // El sonido de las bolas y chispas (el del mismo clip)
    Sonido.detenerTodo(); Sonido.cortarEntrada();
    var suena = function () { if (Sonido.bolas()) return; try { if (!audioBolas) { audioBolas = new Audio('../video/inicio-partida.m4a'); audioBolas.preload = 'auto'; } audioBolas.currentTime = 0; audioBolas.volume = Math.max(0, Math.min(1, Number(cfg.ajustes.volMusica) || 0.8)); var pa = audioBolas.play(); if (pa && pa.catch) pa.catch(function () { }); } catch (e) { } };
    var cont = capaBolas(), v = cont.querySelector('video'), hecho = false, vivo = true, t0 = Date.now(), t1 = 0;
    cont.enUso = true; cont.calienta = false; cont.caliente = 0;
    var sigue = function () { if (hecho) return; hecho = true; seguir(); };
    var quitar = function () { if (!vivo) return; vivo = false; cont.enUso = false; clearTimeout(alfaT); cont.classList.add('oculto'); try { v.pause(); } catch (e) { } sigue(); };
    v.onended = quitar; v.onerror = quitar;
    if (v.error || (MEZCLA && !cont.pintar)) { quitar(); return; }
    try { if (v.currentTime > 0.05) v.currentTime = 0; } catch (e) { }
    cont.classList.remove('oculto', 'listo');
    var p = v.play(); if (p && p.catch) p.catch(quitar);
    // La partida entra en la explosión de chispas, según el video (no según el reloj): si el aparato es lento, van juntos
    (function cuadro() {
      if (!vivo) return;
      if (cont.pintar) cont.pintar();
      // El sonido arranca con el primer cuadro: imagen y golpe van juntos
      if (!t1 && v.currentTime > .02 && v.readyState >= 2) { t1 = Date.now(); cont.classList.add('listo'); suena(); }
      if (v.currentTime >= 1.25 || (t1 && Date.now() - t1 > 1700)) sigue();
      else if (!t1 && Date.now() - t0 > 1800) { quitar(); return; }   // no cargó: se juega sin esperar más
      requestAnimationFrame(cuadro);
    })();
    clearTimeout(alfaT); alfaT = setTimeout(quitar, 7500);
  }
  /**
   * La partida se arma por partes al ritmo del audio de inicio: encabezado, tarjetas, fotos, nombres, puntajes, esferas y
   * por último "Lanzando". ms = lo que dura ese audio; la última pieza cae cuando la voz termina.
   */
  var construyeT = null;
  function construirPartida(ms) {
    var D = Math.max(1.6, (ms || 0) / 1000 - 0.5);
    terminarConstruccion(); void document.body.offsetWidth;
    document.body.style.setProperty('--D', D.toFixed(2) + 's');
    document.body.classList.add('construye');
    construyeT = setTimeout(terminarConstruccion, D * 1000 + 900);
  }
  function construyendo() { return document.body.classList.contains('construye'); }
  function terminarConstruccion() { clearTimeout(construyeT); document.body.classList.remove('construye'); }
  function arrancar(comps, reglas) {
    conTransicion(function () { arrancarYa(comps, reglas); });
  }
  var partidaDesde = null;
  function arrancarYa(comps, reglas) {
    clearInterval(desReloj); relojEncima(null); des = null;   // si había un desafío, ya no cuenta: sus resultados no pueden salir encima de la partida
    ultimosComps = comps; detenerAtraccion(); partidaDesde = new Date(); rondaHecha = null;
    motor = new Motor(cfg, alEvento); colaMeta = []; hayAjuste = false;
    pant = 'partida'; capa = null; $('capa').classList.add('oculto'); firma = '';
    construirPartida(Sonido.inicio());
    motor.nueva(comps, reglas);
    render(); publicar();
  }

  // ============================================================ FOTO (cámara de la máquina)
  var flujoCam = null, camEstado = 'vivo', capturaUrl = null, capturaBlob = null;
  function rFoto() {
    var j = flujo.fotos[flujo.iFoto]; if (!j) { despuesDeFotos(); return; }
    chips([[T.jugadores, (flujo.iFoto + 1) + ' / ' + flujo.fotos.length]]);
    var dsd = Math.max(0, Math.min(flujo.iFoto - 1, flujo.fotos.length - 4)), B3 = botonesFoto(); if (fotoSel >= B3.length) fotoSel = 0;
    var lista = flujo.fotos.slice(dsd, dsd + 4).map(function (x, k) {
      var i = dsd + k;
      return '<div class="' + (i === flujo.iFoto ? 'card on' : 'card') + ' f ac" style="height:104px;padding:0 20px;margin-top:14px"><span class="av" style="width:72px;height:72px;margin-right:18px">' + foto(x) + '</span>' +
        '<span class="fc"><b style="font-size:28px">' + esc(x.nombre) + '</b><span class="mu" style="font-size:18px">' + (i < flujo.iFoto ? 'Lista' : i === flujo.iFoto ? 'Ahora' : 'Pendiente') + '</span></span></div>';
    }).join('');
    $('pant').innerHTML = '<div class="cuerpo" style="display:grid;grid-template-columns:1240px 1fr;grid-gap:48px">' +
      '<div class="fc"><div class="f jb" style="align-items:flex-end;margin-bottom:20px"><h1 class="h1" style="font-size:60px">' + esc(T.fotoJugador) + '</h1><span class="disp acc2" style="font-size:34px">' + esc(j.nombre) + '</span></div>' +
      '<div class="card" style="flex:1;overflow:hidden"><div id="camara"><div class="ovalo"></div><span class="num cuenta" id="cuenta"></span><span class="nota">La pantalla recorta el centro de la foto, nunca la aplasta</span></div></div></div>' +
      '<div class="fc"><span class="lb">' + esc(T.jugadores) + '</span>' + lista + '<div class="ft-bts">' + B3.map(function (b, i) { return '<span class="' + (i === fotoSel ? 'btn' : 'btn2') + '">' + esc(b[1]) + '</span>'; }).join('') + '</div></div></div>';
    pie([['CAMBIAR', T.moverse], ['ACEPTAR', T.elegir]]);
    encenderCamara();
  }
  /** Todo con dos botones: tomarla, seguir sin foto o devolverse (así nunca se queda ahí si no hay cámara) */
  var fotoSel = 0;
  function botonesFoto() { return camEstado === 'revisar' ? [['usar', 'Usar esta foto'], ['repetir', T.repetir], ['volver', 'Volver']] : [['tomar', T.tomarFoto]].concat(flujo.alFin ? [] : [['sin', 'Seguir sin foto']], [['volver', 'Volver']]); }
  function encenderCamara() {
    var cont = $('camara'); if (!cont) return;
    if (camEstado === 'revisar' && capturaUrl) { var im = document.createElement('img'); im.className = 'cap'; im.src = capturaUrl; cont.appendChild(im); return; }
    var poner = function (s) { var v = document.createElement('video'); v.autoplay = true; v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = s; cont.insertBefore(v, cont.firstChild); };
    if (flujoCam) { poner(flujoCam); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { aviso('Esta máquina no tiene cámara disponible'); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then(function (s) { flujoCam = s; if (pant === 'foto') poner(s); })
      .catch(function () { aviso('No se pudo abrir la cámara'); });
  }
  function apagarCamara() { if (flujoCam) { flujoCam.getTracks().forEach(function (t) { t.stop(); }); flujoCam = null; } }
  function tomarFoto() {
    var v = document.querySelector('#camara video'); if (!v || camEstado !== 'vivo') return;
    camEstado = 'cuenta'; var n = 3;
    (function tic() {
      var c = $('cuenta'); if (c) c.textContent = n > 0 ? n : '';
      if (pant !== 'foto' || !v.isConnected) { camEstado = 'vivo'; return; }
      if (n > 0) { n--; setTimeout(tic, 800); return; }
      var cv = document.createElement('canvas'); var w = v.videoWidth || 1280, h = v.videoHeight || 720;
      cv.width = w; cv.height = h; var g = cv.getContext('2d'); g.translate(w, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, w, h);
      cv.toBlob(function (b) { capturaBlob = b; capturaUrl = URL.createObjectURL(b); if (pant !== 'foto') { camEstado = 'vivo'; return; } camEstado = 'revisar'; fotoSel = 0; render(); }, 'image/jpeg', 0.86);
    })();
  }
  function accFoto(a) {
    var j = flujo.fotos[flujo.iFoto], L = botonesFoto();
    if (!j || camEstado === 'cuenta') return;
    if (a === 'A' || a === 'ABAJO' || a === 'DER') { fotoSel = (fotoSel + 1) % L.length; Sonido.efecto('menu'); botonesFotoVer(); return; }
    if (a === 'ARRIBA' || a === 'IZQ') { fotoSel = (fotoSel - 1 + L.length) % L.length; botonesFotoVer(); return; }
    var q = a === 'ATRAS' ? 'volver' : a === 'B' || a === 'START' ? L[fotoSel][0] : '';
    if (q === 'tomar') { if (!document.querySelector('#camara video')) aviso('Esta máquina no tiene cámara disponible'); else tomarFoto(); }
    else if (q === 'repetir') { camEstado = 'vivo'; capturaUrl = null; fotoSel = 0; render(); }
    else if (q === 'usar') {
      api.subir('foto_' + j.id, capturaBlob, 'jpg').catch(function () { aviso('No se pudo guardar la foto'); });
      camEstado = 'vivo'; capturaUrl = null; fotoSel = 0; flujo.iFoto++; render();
    } else if (q === 'sin') { camEstado = 'vivo'; fotoSel = 0; flujo.iFoto++; render(); }
    else if (q === 'volver') { camEstado = 'vivo'; capturaUrl = null; fotoSel = 0; if (flujo.alFin) despuesDeFotos(); else ir(elig ? 'elegir' : 'config'); }
  }
  /** Solo cambia cuál está marcado: la cámara no se apaga ni parpadea */
  function botonesFotoVer() { Array.prototype.forEach.call(document.querySelectorAll('.ft-bts > span'), function (e, i) { e.className = i === fotoSel ? 'btn' : 'btn2'; }); }

  // ============================================================ SORTEOS
  var sorteo = null, calorIv = null;
  function rSorteo() {
    if (!sorteo || sorteo.flujo !== flujo) iniciarSorteo();
    if (flujo.sorteo === 'equipos') return rSorteoEq();
    chips([[T.jugadores, flujo.comps.length], [T.modo, nombreTipo(cfg.ajustes.tipoJuego)]]);
    var n = sorteo.res.length, listo = !!sorteo.fin, esTorneo = cfg.ajustes.tipoJuego === 'torneo';
    // A la izquierda: el jugador que acaba de sacar su balota y el puesto que le salió
    var prev = sorteo.paso > 0 ? sorteo.orden[sorteo.paso - 1] : null, act = !listo ? prev : null;
    var izq;
    if (!listo && act) {
      izq = '<div class="card on fc ac jc sr-act"><span class="av" style="width:220px;height:220px;border:6px solid var(--ac)">' + foto(act.miembros[0]) + '</span>' +
        '<b class="sr-nom corta">' + esc(act.nombre) + '</b><span class="lb" style="font-size:20px">' + esc(esTorneo ? 'Entra a las llaves en el puesto' : T.salePuesto) + '</span>' +
        '<span class="num sr-num" id="srNum">?</span></div>';
    } else {
      izq = '<div class="card on fc ac jc sr-act"><span class="lb" style="font-size:24px">' + (esTorneo ? 'Llaves listas' : 'Orden listo') + '</span><b class="sr-nom">' + (esTorneo ? 'Primero en las llaves: ' : 'Empieza ') + esc(sorteo.res[0].nombre) + '</b>' +
        '<span class="av" style="width:220px;height:220px;border:6px solid var(--ac);margin-top:10px">' + foto(sorteo.res[0].miembros[0]) + '</span>' +
        '<span class="mu" style="font-size:24px;margin-top:18px" id="srCuenta">' + (esTorneo ? 'El torneo' : 'La partida') + ' empieza en unos segundos</span></div>';
    }
    // A la derecha: los puestos, que se van llenando
    var dosCol = n > 8, porCol = dosCol ? Math.ceil(n / 2) : n;
    var alto = Math.max(54, Math.min(92, Math.floor((800 - (porCol - 1) * 12) / porCol)));
    var av = Math.min(64, alto - 14), fs = Math.min(32, Math.max(22, Math.floor(alto * 0.38)));
    var filas = sorteo.res.map(function (c, i) {
      var visto = sorteo.vistos[c.id];
      var nuevo = prev && prev.id === c.id && !listo;
      return '<div class="row f ac' + (nuevo ? ' on sr-nuevo' : '') + '" style="height:' + alto + 'px;padding:0 22px;gap:16px;opacity:' + (visto ? 1 : .45) + '">' +
        '<span class="disp acc" style="width:' + Math.round(fs * 2.5) + 'px;font-size:' + (fs + 6) + 'px;flex:none">' + (i + 1) + '°</span>' +
        (visto ? '<span class="av" style="width:' + av + 'px;height:' + av + 'px;flex:none">' + foto(c.miembros[0]) + '</span><b class="fl corta" style="font-size:' + fs + 'px">' + esc(c.nombre) + '</b>'
          : '<span class="fl mu" style="font-size:' + fs + 'px">—</span>') + '</div>';
    });
    var der = dosCol
      ? '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-gap:12px 24px;grid-auto-flow:column;grid-template-rows:repeat(' + porCol + ',auto)">' + filas.join('') + '</div>'
      : '<div class="fc" style="gap:12px">' + filas.join('') + '</div>';
    $('pant').innerHTML = '<div class="cuerpo" style="display:grid;grid-template-columns:600px minmax(0,1fr);grid-gap:56px">' +
      '<div class="fc"><h1 class="h1" style="font-size:60px;margin-bottom:24px">' + esc(esTorneo ? 'Sorteo de llaves' : T.sorteoSalida) + '</h1>' + izq + '</div>' +
      '<div class="fc"><div class="f jb mu" style="padding:0 22px 14px;font-size:16px;letter-spacing:.12em;text-transform:uppercase"><span>' + (esTorneo ? 'Puesto en las llaves' : 'Orden de salida') + '</span><span>' + Object.keys(sorteo.vistos).length + ' de ' + n + '</span></div>' + der + '</div></div>';
    pie([['CAMBIAR', 'Volver'], ['ACEPTAR', listo ? T.empezar : 'Ver todo el sorteo']]);
    if (!listo && act) girarNumero(n, sorteo.res.indexOf(act) + 1);
  }
  /** El número "gira" y cae en el puesto que le salió al jugador */
  function girarNumero(n, final) {
    var el = $('srNum'); if (!el) return;
    var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (quieto || n < 2) { el.textContent = final; return; }
    var k = 0, pasos = 9;
    (function tic() {
      var e2 = $('srNum'); if (!e2) return;
      if (k++ < pasos) { e2.textContent = 1 + Math.floor(Math.random() * n); setTimeout(tic, 70); }
      else { e2.textContent = final; e2.classList.add('sr-cae'); }
    })();
  }
  function iniciarSorteo() {
    var comps = flujo.comps.slice(), numeros = {};
    comps.forEach(function (c, i) { numeros[c.id] = i + 1; });
    if (flujo.sorteo === 'equipos') {
      var jug = flujo.jugadores.slice(); mezclar(jug);
      var ne = Math.max(2, Number(cfg.ajustes.nEquipos) || 2), eqs = [];
      for (var e = 0; e < ne; e++) eqs.push({ id: 'eq' + (e + 1), nombre: T.equipo + ' ' + (e + 1), miembros: [], invitado: false });
      sorteo = { flujo: flujo, jug: jug, eqs: eqs, paso: 0, numeros: numeros };
    } else {
      // res = el orden de salida que salió; orden = el orden en que cada jugador saca su balota (la lista original)
      var res = comps.slice(); mezclar(res);
      sorteo = { flujo: flujo, res: res, orden: comps, paso: 0, numeros: numeros, vistos: {} };
    }
    var yo = sorteo;
    clearInterval(calorIv); calorIv = setInterval(function () { if (sorteo !== yo || pant !== 'sorteo') { clearInterval(calorIv); return; } calentarBolas(); }, 3000);
    var total = flujo.sorteo === 'equipos' ? sorteo.jug.length : sorteo.res.length;
    var ritmo = flujo.sorteo === 'equipos' ? 850 : 1250;
    (function avanzar() {
      if (sorteo !== yo || pant !== 'sorteo') return;
      if (sorteo.paso < total) {
        if (flujo.sorteo === 'equipos') { var j = sorteo.jug[sorteo.paso]; sorteo.eqs[sorteo.paso % sorteo.eqs.length].miembros.push(j); sorteo.paso++; }
        else { var cj = sorteo.orden[sorteo.paso]; sorteo.paso++; sorteo.vistos[cj.id] = 1; }
        Sonido.efecto('menu'); render(); yo.t = setTimeout(avanzar, ritmo);
      } else {
        yo.fin = true; render();
        yo.t = setTimeout(function () { if (sorteo === yo && pant === 'sorteo') terminarSorteo(); }, flujo.sorteo === 'equipos' ? 3500 : 2200);
      }
    })();
  }
  function terminarSorteo() {
    if (!sorteo) return;
    clearTimeout(sorteo.t);
    var comps = flujo.sorteo === 'equipos' ? sorteo.eqs.filter(function (q) { return q.miembros.length; }) : sorteo.res;
    if (flujo.sorteo === 'equipos' && cfg.ajustes.sorteoSalida) mezclar(comps);
    sorteo = null; if (flujo.sorteo === 'equipos') arrancar(comps); else empezarCon(comps);
  }
  function rSorteoEq() {
    chips([[T.equipos, sorteo.eqs.length]]);
    var ult = sorteo.paso > 0 ? sorteo.jug[sorteo.paso - 1] : null, eqUlt = sorteo.paso > 0 ? sorteo.eqs[(sorteo.paso - 1) % sorteo.eqs.length] : null;
    var cols = Math.min(4, sorteo.eqs.length);
    $('pant').innerHTML = '<div class="cuerpo fc"><div class="f jb ac"><h1 class="h1" style="font-size:60px">' + esc(T.sorteoEquipos) + '</h1>' +
      '<span class="chip" style="font-size:22px">' + sorteo.eqs.length + ' ' + esc(T.equipos.toLowerCase()) + '</span></div>' +
      '<div class="card on f ac" style="padding:28px 40px;margin-top:26px"><span class="num" style="font-size:110px;line-height:1;margin-right:36px">' + (ult ? sorteo.numeros[ult.id] || sorteo.paso : '·') + '</span>' +
      '<span class="fc"><span class="lb">' + esc(T.sorteador) + (ult ? ' · ' + esc(ult.nombre) : '') + '</span><span class="disp" style="font-size:52px">' + (eqUlt ? esc(ult.nombre) + ' → <span class="acc">' + esc(eqUlt.nombre) + '</span>' : esc(T.esperando)) + '</span></span></div>' +
      '<div style="flex:1;display:grid;grid-template-columns:repeat(' + cols + ',minmax(0,1fr));grid-gap:24px;margin-top:26px">' +
      sorteo.eqs.map(function (q) {
        return '<div class="card' + (q === eqUlt ? ' on' : '') + ' fc" style="padding:28px"><span class="disp" style="font-size:40px">' + esc(q.nombre) + '</span>' +
          q.miembros.map(function (m) { return '<div class="f ac" style="height:64px;border-top:1px solid var(--ln);margin-top:12px"><span class="av" style="width:48px;height:48px;margin-right:16px">' + foto(m) + '</span><b style="font-size:26px">' + esc(m.nombre) + '</b></div>'; }).join('') + '</div>';
      }).join('') + '</div></div>';
    pie([['CAMBIAR', 'Volver'], ['ACEPTAR', sorteo.paso >= sorteo.jug.length ? T.empezar : T.sorteador]]);
  }
  function mezclar(a) { for (var i = a.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[k]; a[k] = t; } return a; }
  function accSorteo(a) {
    if (!sorteo) return;
    if (a === 'A' || a === 'ATRAS') { clearTimeout(sorteo.t); sorteo = null; Sonido.efecto('menu'); ir(elig ? 'elegir' : 'config'); return; }
    var total = flujo.sorteo === 'equipos' ? sorteo.jug.length : sorteo.res.length;
    if (a === 'START' || a === 'B') {
      if (flujo.sorteo === 'equipos' ? sorteo.paso >= total : sorteo.fin) terminarSorteo();
      else {
        while (sorteo.paso < total) {
          if (flujo.sorteo === 'equipos') sorteo.eqs[sorteo.paso % sorteo.eqs.length].miembros.push(sorteo.jug[sorteo.paso]);
          else sorteo.vistos[sorteo.orden[sorteo.paso].id] = 1;
          sorteo.paso++;
        }
        sorteo.fin = true; render();
        // Visto todo: a los 6 s empieza solo (o con ACEPTAR)
        var yo = sorteo; clearTimeout(yo.t); yo.t = setTimeout(function () { if (sorteo === yo && pant === 'sorteo') terminarSorteo(); }, flujo.sorteo === 'equipos' ? 3500 : 2200);
      }
    }
  }

  // ============================================================ PARTIDA
  var firma = '', puestosAntes = '';
  function rPartida() {
    if (!motor || !motor.st) { ir('inicio'); return; }
    if (hayAjuste && !capa) setTimeout(revisarAjuste, 0);
    var st = motor.st, aj = motor.aj(), n = st.comps.length, dos = n <= 2, act = motor.actual();
    var ch = [[st.tipo === 'torneo' && torneo && torneo.jugando ? nombreRondaTorneo(torneo.jugando.r, torneo.rondas.length) : nombreTipo(st.tipo), T.meta + ' ' + fmt(motor.meta())], [T.ronda, st.ronda]];
    if (st.desempate) ch[1] = ['Desempate'];
    if (st.loteria) ch.push([T.loteriaNum, st.loteria.numero]);
    ch.push(['Pasador', aj.cambioAutomatico ? 'Auto' : 'Manual']);
    chips(ch); pie([['CAMBIAR', 'Menú'], ['ACEPTAR', 'Pasar turno']]);
    document.body.classList.toggle('con-barra', !!dos);
    var enTor = st.tipo === 'torneo' && torneo && torneo.jugando;
    var f = (dos ? (enTor ? 'tor:' + torneo.jugando.r + ':' + torneo.jugando.i + ':' : '') + 'duo' : 'grupo:' + act.id + ':' + act.mi) + '|' + st.comps.map(function (c) { return c.id + ':' + c.mi; }).join(',') + '|' + JSON.stringify(cfg.media);
    var cont = $('pant');
    if (f !== firma || !cont.querySelector('.duo,.grupo')) {
      firma = f;
      if (dos) cont.innerHTML = '<div class="duo' + (n === 1 ? ' uno' : '') + (enTor ? ' tor' : '') + '">' + st.comps.map(tarjeta).join('') + (enTor ? centroTorneo() : '') + '</div>' +
        '<div class="barra-inf card"><span class="lb">' + esc(T.esferas) + '</span><span class="esf" id="esf"></span><span class="hl" style="width:1px;height:36px"></span>' +
        '<span class="mu" style="font-size:20px">' + esc(T.monona) + ': <b style="color:var(--tx)" id="cMon"></b></span><span class="mu" style="font-size:20px">' + esc(T.descuento) + ': <b style="color:var(--tx)" id="cDes"></b></span>' +
        '<span class="mu" style="font-size:20px;margin-left:auto" id="cExtra"></span></div>';
      else cont.innerHTML = '<div class="grupo"><div class="f">' + tarjeta(act) + '</div><div class="lista"><div class="cabl"><span style="width:56px">Pos</span><span class="fl">' + esc(T.jugadores) + '</span><span>Puntos</span></div>' +
        st.comps.map(fila).join('') + '<div class="ganan" id="ganan"></div></div></div>';
    }
    var orden = st.comps.slice().sort(function (a, b) {
      if (a.puesto != null && b.puesto != null) return a.puesto - b.puesto;
      if (a.puesto != null) return -1; if (b.puesto != null) return 1; return b.puntos - a.puntos;
    });
    var M = motor.meta();
    Array.prototype.forEach.call(cont.querySelectorAll('.tj'), function (el) {
      var c = st.comps.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (!c) return;
      var es = c === act && st.fase === 'jugando' && !st.esperaContinuar && c.puesto == null;
      el.className = 'tj card' + (es ? ' on' : '') + (dos && !es && c.puesto == null && st.fase === 'jugando' ? ' inactivo' : '') + (c.puesto != null ? ' gano' : '');
      el.querySelector('.badge').style.display = es ? '' : 'none';
      el.querySelector('.nom').textContent = c.nombre; if (enTor) el.querySelector('.nom').style.fontSize = Math.min(58, Math.floor(620 / Math.max(1, c.nombre.length))) + 'px';
      el.querySelector('.miembro').textContent = c.miembros.length > 1 ? T.lanzando + ': ' + c.miembros[c.mi % c.miembros.length].nombre : (c.invitado ? T.invitado : '');
      var p = el.querySelector('.pts'); if (p.textContent !== fmt(c.puntos)) { p.textContent = fmt(c.puntos); p.classList.remove('salto'); void p.offsetWidth; p.classList.add('salto'); }
      el.querySelector('.bar i').style.width = Math.min(100, c.puntos / M * 100) + '%';
      el.querySelector('.faltan').innerHTML = c.puesto != null ? '' : st.desempate ? '<b style="color:var(--tx)">Desempate</b>' : (es && st.loteria ? '<b class="lot">' + (st.turno.loto || st.turno.puntos > st.loteria.numero ? 'Lotería ' + fmt(st.loteria.numero) : 'Lotería ' + fmt(st.loteria.numero) + ' · faltan ' + fmt(st.loteria.numero - st.turno.puntos)) + '</b>' : '') + T.faltan + ' <b style="color:var(--tx)">' + fmt(Math.max(0, M - c.puntos)) + '</b>';
      var lim = Math.max(1, Number(aj.limiteBlanqueos) || 3), bl = '';
      for (var i = 0; i < lim; i++) bl += '<i class="' + (i < c.blanqueos ? 'si' : '') + '"></i>';
      el.querySelector('.blq').innerHTML = '<span class="mu">' + esc(T.blanqueos) + '</span>' + bl;
      // Caja "Lanzando": las esferas del turno (las usadas apagadas) y los puntos del turno en curso
      var lc = el.querySelector('.lanza-caja');
      lc.style.display = es ? '' : 'none';
      if (es) {
        var nb = motor.bolasTurno(), hb = '';
        for (var b = 0; b < Math.min(nb, 10); b++) hb += '<i class="' + (b < st.turno.bolas ? 'usada' : '') + '"></i>';
        el.querySelector('.esf-t').innerHTML = hb;
        el.querySelector('.tur').innerHTML = '<span class="lb">Ptos turno</span><b class="num">+' + fmt(st.turno.puntos) + '</b>';
      }
      var pz = el.querySelector('.puesto');
      if (c.puesto != null) { pz.style.display = ''; pz.className = 'tag puesto ' + clasePuesto(c, st); pz.textContent = nombrePuesto(c, st); } else pz.style.display = 'none';
    });
    vaGanando();
    // La lista se ordena por posición (quien va ganando arriba) y las filas se deslizan a su nuevo lugar
    var filasFj = Array.prototype.slice.call(cont.querySelectorAll('.fj'));
    // Medir la pantalla cuesta: solo se hace si alguien cambió de puesto
    var puestosAhora = orden.map(function (c) { return c.id; }).join(','), mueve = puestosAhora !== puestosAntes; puestosAntes = puestosAhora;
    var antes = {}; if (mueve) filasFj.forEach(function (el) { antes[el.getAttribute('data-id')] = el.getBoundingClientRect().top; });
    Array.prototype.forEach.call(cont.querySelectorAll('.fj'), function (el) {
      var c = st.comps.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (!c) return;
      // Quien ya ganó su puesto lleva aro dorado y medalla; quien llegó a la meta y espera que cierre la ronda, estrella
      el.className = 'fj row' + (c === act && st.fase === 'jugando' && !st.esperaContinuar && c.puesto == null ? ' on' : '') + (c.puesto != null ? ' gano' : c.esperaGanar ? ' enmeta' : '');
      el.querySelector('.pos').textContent = orden.indexOf(c) + 1;
      el.querySelector('.nm').textContent = c.nombre + (c.invitado ? ' · ' + T.invitado : '');
      var pzf = el.querySelector('.pzf');
      if (c.puesto != null) { if (!pzf) { pzf = document.createElement('span'); el.insertBefore(pzf, el.querySelector('.pt')); } pzf.className = 'pzf pz ' + clasePuesto(c, st); pzf.textContent = nombrePuesto(c, st); }
      else if (pzf) pzf.parentNode.removeChild(pzf);
      var med = el.querySelector('.medalla');
      if (c.puesto != null || c.esperaGanar) { if (!med) { med = document.createElement('span'); med.className = 'medalla'; el.querySelector('.av').appendChild(med); } if (c.puesto != null) med.textContent = c.puesto + '°'; else med.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>'; }
      else if (med) med.parentNode.removeChild(med);
      el.querySelector('.pt').textContent = fmt(c.puntos);
      el.querySelector('.bar i').style.width = Math.min(100, c.puntos / M * 100) + '%';
      el.style.order = orden.indexOf(c);
    });
    var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var esc2 = mueve && filasFj.length ? (document.getElementById('escenario').getBoundingClientRect().height / 1080) || 1 : 1;
    if (!quieto && mueve) filasFj.forEach(function (el) {
      var a = antes[el.getAttribute('data-id')]; if (a == null) return;
      var d = (a - el.getBoundingClientRect().top) / esc2;
      if (Math.abs(d) < 2) return;
      el.style.transition = 'none'; el.style.transform = 'translateY(' + d + 'px)';
      void el.offsetWidth;
      el.style.transition = 'transform .6s cubic-bezier(.2,.8,.2,1)'; el.style.transform = '';
    });
    if (!dos) {
      // Quien ya ganó sale de la lista y pasa a "Ganadores": arriba quedan solo los que siguen lanzando
      var gz = $('ganan'), G = orden.filter(function (c) { return c.puesto != null || c.esperaGanar; });
      n = Math.max(1, st.comps.length - G.length);
      Array.prototype.forEach.call(cont.querySelectorAll('.fj'), function (el) { var id = el.getAttribute('data-id'); el.style.display = G.some(function (c) { return c.id === id; }) ? 'none' : ''; });
      var porF = 6, filasG = Math.ceil(G.length / porF), altoG = G.length ? 46 + filasG * (filasG > 1 ? 84 : 104) + 18 : 0, hg = '';
      if (G.length) hg = '<div class="gn-t"><span class="gn-ic">' + ICO.trofeo + '</span>Ganadores</div><div class="gn-l' + (filasG > 1 ? ' varias' : '') + '">' + G.map(function (c) {
        var p = puestoVer(c, st); return '<span class="gn"><span class="av">' + foto(c.miembros[0]) + '</span><i>' + (c.puesto == null ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>' : p == null ? 'Inv' : p + '°') + '</i><b style="font-size:' + Math.max(12, Math.min(18, Math.floor(112 / (c.nombre.length * .58)))) + 'px">' + esc(c.nombre) + '</b></span>'; }).join('') + '</div>';
      if (gz._h !== hg) { gz._h = hg; gz.innerHTML = hg; } gz.style.display = G.length ? '' : 'none';
      var muchos = n > 9, sep = muchos ? 6 : 12, alto = Math.min(150, Math.floor((826 - altoG - sep * n) / n)), fa = muchos ? alto - 8 : Math.max(44, alto - 26);
      Array.prototype.forEach.call(cont.querySelectorAll('.fj'), function (el) {
        el.style.height = alto + 'px'; el.style.marginTop = sep + 'px';
        el.querySelector('.bar').style.display = muchos ? 'none' : '';
        var a = el.querySelector('.av'); a.style.width = fa + 'px'; a.style.height = fa + 'px';
        el.querySelector('.nm').style.fontSize = (muchos ? Math.min(30, Math.round(alto * .58)) : Math.max(24, Math.min(34, Math.round(alto * .3)))) + 'px';
        el.querySelector('.pt').style.fontSize = Math.min(54, Math.round(alto * (muchos ? .8 : .45))) + 'px';
      });
    }
    var esf = $('esf');
    if (esf) {
      var nb = motor.bolasTurno(), h = '';
      for (var b = 0; b < Math.min(nb, 12); b++) h += '<i class="' + (b < st.turno.bolas ? 'usada' : '') + '"></i>';
      esf.innerHTML = h;
      $('cMon').textContent = { sin: T.sin, '1rana': T.r1, '2ranas': T.r2, '2ranas1bot': T.r2b }[aj.monona];
      $('cDes').textContent = T[aj.descuento];
      $('cExtra').innerHTML = st.loteria ? esc(T.loteriaNum) + ' <b style="color:var(--tx)">' + st.loteria.numero + '</b>' : esc(T.ronda) + ' <b style="color:var(--tx)">' + st.ronda + '</b>';
    }
    publicar();
  }
  function tarjeta(c) {
    var m = c.miembros[c.mi % c.miembros.length];
    return '<div class="tj card" data-id="' + esc(c.id) + '"><div class="' + claseFoto(m) + '">' + fotoEntera(m) + '<span class="tag badge">' + esc(T.lanzando) + '</span><span class="tag puesto" style="display:none"></span></div>' +
      '<div class="cu"><div class="f jb" style="align-items:baseline"><span class="disp nom"></span><span class="faltan mu" style="font-size:22px"></span></div><span class="miembro"></span>' +
      '<span class="num pts">0</span><div class="bar"><i></i></div><div class="pie2"><span class="blq"></span><span class="lanza-caja"><span class="esf esf-t"></span><span class="tur"></span></span></div></div></div>';
  }
  function fila(c) {
    var m = c.miembros[c.mi % c.miembros.length];
    return '<div class="fj row" data-id="' + esc(c.id) + '"><span class="disp pos"></span><span class="av">' + foto(m) + '</span><span class="fc fl"><span class="nm"></span><span class="bar"><i></i></span></span><span class="num pt"></span></div>';
  }

  /** Deshacer la última jugada. Si con ella se había terminado una ronda de la liga, esa ronda se quita (se guarda otra vez al terminar) */
  function deshacerJugada() {
    var fin = motor.st.fase === 'fin';
    if (!motor.deshacer()) return false;
    festejo = 0; porCelebrar = []; colaMeta = []; hayAjuste = false;
    if (fin && motor.st.fase !== 'fin') anularGanadorTorneo();
    // Nunca se vuelve a la mitad de una ruleta (quedaría esperando un giro que ya no está): se deshace hasta la bola
    while ((motor.st.pendiente || motor.st.esperaContinuar) && motor.deshacer()) { }
    if (fin && rondaHecha && motor.st.fase !== 'fin') {
      var ro = rondaHecha; rondaHecha = null; ro.anulada = true;
      cfg.liga.rondas = (cfg.liga.rondas || []).filter(function (x) { return x.id !== ro.id; });
      (function quitar(k) { api.quitarRonda(ro.id).then(function () { cargarConfig(); }).catch(function () { if (k < 6) setTimeout(function () { quitar(k + 1); }, 2000 * (k + 1)); }); })(0);
    }
    return true;
  }
  // Guardar la ronda con reintentos: no se puede perder un resultado de la liga
  /** El nombre que tiene hoy el perfil (por si lo cambiaron durante la partida) */
  function nombreHoy(m) { var j = cfg.jugadores.filter(function (x) { return x.id === m.id; })[0]; return j && j.nombre ? j.nombre : m.nombre; }
  var rondaHecha = null;   // la última ronda de liga guardada desde esta pantalla
  function guardarRonda(ronda, intento) {
    if (ronda.anulada) return;
    api.ronda(ronda).then(function () { cargarConfig(); }).catch(function () {
      if (intento < 5) setTimeout(function () { guardarRonda(ronda, intento + 1); }, 2000 * (intento + 1));
      else aviso('No se pudo guardar la ronda de la liga');
    });
  }

  // ------------------------------------------------------------ anuncio del jugador que lanza (como el original)
  var anuncioT = null;
  /** Cambio de turno: la voz y el cartel "Jugador número N" salen juntos (el cartel espera a que la voz arranque) */
  var turnoN = 0;
  function darTurno(comp, j, n) {
    var yo = ++turnoN;
    Sonido.turno(j, n, function (ms) { if (yo === turnoN) { terminarConstruccion(); anunciarTurno(comp, j, n, ms); } });
  }
  /** Fuera el cartel del turno (y el que venga en camino): se usa al terminar, para que no tape los resultados */
  function quitarCartel() { turnoN++; terminarConstruccion(); var ct = $('c-turno'); if (ct) ct.className = ''; }
  function anunciarTurno(comp, j, n, ms) {
    if (capa || !comp || !j || (pant !== 'partida' && pant !== 'desafio')) return;
    var el = $('c-turno');
    if (!el) { el = document.createElement('div'); el.id = 'c-turno'; $('escenario').appendChild(el); }
    var equipo = comp.miembros && comp.miembros.length > 1, nom = equipo ? j.nombre + ' · ' + comp.nombre : j.nombre;
    var tam = nom.length > 22 ? 52 : nom.length > 14 ? 68 : 92;
    el.innerHTML = '<div class="ct-caja"><div class="ct-av">' + foto(j) + '</div><div class="ct-tx"><span class="ct-j">' + (equipo ? 'Equipo número' : 'Jugador número') + '</span>' +
      '<span class="ct-nm" style="font-size:' + tam + 'px">' + esc(nom) + '</span><span class="ct-lz">¡Es tu turno!</span></div><div class="ct-n' + (n > 9 ? ' dos' : '') + '"><b>' + n + '</b></div></div>';
    el.className = ''; void el.offsetWidth; el.className = 'on';
    // Dura lo que se demora la voz en decirlo
    clearTimeout(anuncioT); anuncioT = setTimeout(function () { el.className = ''; }, Math.max(2200, Math.min(3400, (ms || 0) * 0.62)));
  }

  // ------------------------------------------------------------ eventos del motor
  /** Alguien acaba de ganar: hasta que den ACEPTAR no se nombra a nadie más ni cuentan las bolas (son las que le sobraron o las que están recogiendo) */
  var festejo = 0, porCelebrar = [];
  var colaMeta = [], hayAjuste = false;   // si dos llegan a la meta al tiempo, se celebra uno y luego el otro
  function siguienteMeta() {
    while (colaMeta.length) {
      var d = colaMeta[0];
      if (motor && motor.st.fase === 'jugando' && motor.st.comps.some(function (x) { return x.id === d.comp.id && (x.esperaGanar || x.puesto != null); })) { mostrarLlegoMeta(d); return true; }
      colaMeta.shift();
    }
    if (!capa) festejo = 0;
    return false;
  }
  /** Le corrigieron los puntos a alguien: si completó la meta se celebra ahí mismo, antes de nombrar a nadie más */
  function revisarAjuste() {
    if (!hayAjuste || !motor || (capa && capa.tipo !== 'menu') || festejando()) return;
    var r = motor.revisarMeta(); if (r === false) return;
    hayAjuste = false; if (!r) return;
    if (capa) cerrarCapa();
    clearTimeout(turnoT); festejo = Math.max(festejo, Date.now() + 1500);
    resultado(r);
  }
  function festejando() { return Date.now() < festejo || !!(capa && (capa.tipo === 'meta' || (capa.tipo === 'ganador' && !capa.fin))); }
  function alEvento(tipo, d) {
    var aj = cfg.ajustes;
    if (tipo === 'tiro') {
      turnoN++; terminarConstruccion();   // lanzó antes de que terminara el anuncio: la bola manda
      var ct = $('c-turno'); if (ct) ct.className = '';
      var h = d.hueco, alto = h.valor >= Number(aj.celebrarDesde);
      var celebra = Sonido.tiro(h, d.jugador);
      var et = h.tipo === 'rana' ? T.rana : h.tipo === 'botella' ? T.botella : h.tipo === 'ranita' ? T.ranita : (alto ? T.queTiro : '');
      etiqueta(et, '+' + fmt(h.valor), d.jugador.nombre);
      if (celebra) confeti(h.tipo === 'rana' ? 2600 : 1600);
    } else if (tipo === 'turno') {
      // Mientras se celebra a quien ganó no se nombra al siguiente: se anuncia cuando den ACEPTAR
      if (!festejando()) darTurno(d.comp, d.jugador, motor ? motor.st.comps.indexOf(d.comp) + 1 : 1);
    } else if (tipo === 'igualar') {
      // Llegó a la meta pero faltan jugadores en la ronda: se le celebra y los demás igualan
      quitarCartel(); d.comp.festejado = true; festejo = Date.now() + 1500;
      colaMeta.push(d);
      if (colaMeta.length === 1) setTimeout(siguienteMeta, 350);
    } else if (tipo === 'perdida') {
      turnoN++; terminarConstruccion();
      var ct2 = $('c-turno'); if (ct2) ct2.className = '';
      etiqueta('Bola perdida', '+0', d.jugador.nombre); Sonido.perdida(d.jugador);
    } else if (tipo === 'sepaso') {
      etiqueta(T.sePaso, '', d.comp.nombre); Sonido.evento('se_paso', { nombre: d.comp.nombre });
    } else if (tipo === 'blanqueo') {
      etiqueta(T.blanqueo, '×' + d.n, d.comp.nombre); Sonido.evento('blanqueo', { nombre: d.comp.nombre });
    } else if (tipo === 'descuento') {
      etiqueta(T.descuento, '−' + fmt(d.valor), d.comp.nombre);
    } else if (tipo === 'monona' && !d.gana) {
      // La moñona da bono: cartel EXTRA BONUS con lo que suma
      etiqueta('¡Extra bonus!', '+' + fmt(Number(aj.bonusMonona) || 0), d.comp.nombre, { estilo: 'a', bonus: true }); confeti(4000); Sonido.monona(d.comp);
    } else if (tipo === 'monona') {
      etiqueta(T.mononaT, '', d.comp.nombre); confeti(4000); Sonido.monona(d.comp);
    } else if (tipo === 'bonus') {
      etiqueta(d.tipo === 'ranitas' ? T.ruletaRanitas : d.tipo === 'fondo' ? T.ruletaFondo : T.ruletaBonus, '+' + fmt(d.valor), d.comp.nombre);
    } else if (tipo === 'loteria') {
      setTimeout(function () { etiqueta(T.loteriaNum, String(d.numero), ''); }, 600);
    } else if (tipo === 'loteriaGanada' && !d.gana) {
      // Sale un momento después de la bola con la que lo completó
      var ml = motor; setTimeout(function () { if (motor !== ml) return; etiqueta('¡Extra bonus!', '+' + fmt(Number(aj.bonusLoteria) || 0), d.comp.nombre, { estilo: 'a', bonus: true }); confeti(3000); Sonido.evento('loteria', { nombre: d.comp.nombre }, true); }, 1300);
    } else if (tipo === 'loteriaGanada') {
      etiqueta(T.ganaLoteria, String(d.numero), d.comp.nombre, { estilo: 'a' }); confeti(3000);
    } else if (tipo === 'desempate') {
      quitarCartel(); etiqueta('¡Empate!', fmt(d.puntos), 'Una ronda más: gana quien sume más', { estilo: 'a' }); Sonido.evento('empate', {});
    } else if (tipo === 'ruleta') {
      // Primero la celebración de la rana y luego la ruleta (ACEPTAR la adelanta)
      var mio = motor, pend = motor && motor.st.pendiente;
      alCallar(900, 9000, function () { if (motor === mio && mio && mio.st.pendiente && mio.st.pendiente === pend) mostrarRuleta(d); });
    } else if (tipo === 'ganador') {
      quitarCartel();
      // A cada quien se le nombra y se le celebra una sola vez: los que ya se celebraron al llegar a la meta solo toman su puesto
      var tomaron = motor.st.comps.filter(function (x) { return x === d.comp || (d.otros || []).some(function (o) { return o.puesto === x.puesto; }); }).sort(function (a, b) { return a.puesto - b.puesto; });
      var nuevos = tomaron.filter(function (x) { return !x.festejado; }), mg = motor;
      nuevos.forEach(function (x) { x.festejado = true; });
      porCelebrar = d.fin ? nuevos : [];
      if (!d.fin) {
        var dicePuestos = function () { if (tomaron.length > 1 || !nuevos.length) aviso(tomaron.map(function (x) { var p = puestoVer(x); return (p == null ? '' : p + '° ') + x.nombre; }).join(' · '), 5000); };
        if (nuevos.length) {
          festejo = Date.now() + 1500;
          setTimeout(function () { if (motor === mg && mg.st.esperaContinuar) mostrarGanador(nuevos[0], false, { cola: nuevos.slice(1) }); else festejo = 0; }, 350);
          setTimeout(function () { if (motor === mg && tomaron.length > nuevos.length) dicePuestos(); }, 1400);
        } else alCallar(700, 9000, function () { if (motor === mg && mg.st.esperaContinuar && !capa) { dicePuestos(); siguienteTrasGanador(); } });
      }
    } else if (tipo === 'fin') {
      quitarCartel();
      if (motor.st.tipo === 'liga' && motor.st.ligaRes) {
        // La fecha se pone sola: el día en que empezó la partida (si termina pasada la medianoche, sigue siendo la de esa noche)
        var dia = partidaDesde && partidaDesde.getFullYear() >= 2025 ? partidaDesde : new Date();
        // Pagan todos los jugadores de la liga que jugaron la ronda (aunque solo 5 sumen puntos); el invitado no paga
        var jugaron = []; motor.st.comps.forEach(function (c) { (c.miembros || [c]).forEach(function (m) { if (!m.invitado && !c.invitado && jugaron.indexOf(nombreHoy(m)) < 0) jugaron.push(nombreHoy(m)); }); });
        var res = motor.st.ligaRes.map(function (nm) { var c = motor.st.comps.filter(function (x) { return x.nombre === nm && !x.invitado; })[0]; return c ? nombreHoy(c) : nm; });
        // Quien quedó debiendo se marca después desde el celular (pestaña Liga)
        var ronda = { id: 'r' + Date.now().toString(36), fecha: dia.getFullYear() >= 2025 ? B.fechaISO(dia) : '', resultados: res, pagaron: jugaron.length, jugaron: jugaron, deben: [], aporte: Number(cfg.liga.aporte) || 0 };
        motor.st.ligaPago = rondaHecha = ronda;
        guardarRonda(ronda, 0);
      }
      var g = d.orden[0];
      if (motor.st.tipo === 'liga') g = d.orden.filter(function (x) { return !x.invitado; })[0] || g;   // el invitado no se queda con el primer puesto
      registrarGanadorTorneo(g);
      // Quien acaba de ganar un puesto también tiene su celebración antes de los resultados
      var cierran = porCelebrar.filter(function (x) { return x !== g; }), mf = motor, ya = !!g.festejado && porCelebrar.indexOf(g) < 0;
      porCelebrar = [];
      if (cierran.length) festejo = Date.now() + 1700;
      setTimeout(function () {
        if (motor !== mf || mf.st.fase !== 'fin') return;
        if (cierran.length) mostrarGanador(cierran[0], false, { cola: cierran.slice(1), luego: function () { mostrarGanador(g, true, { callado: ya }); } });
        else mostrarGanador(g, true, { callado: ya });
      }, 900);
    }
    if (pant === 'partida') setTimeout(rPartida, 0);
  }
  function resultado(r) {
    if (!r) return;
    if (r.finTurno) programarFinTurno();
  }
  /** Hace f cuando termina la celebración que suena (mínimo y máximo en ms). Un botón o una bola nueva no esperan: la cortan */
  function alCallar(min, max, f) { setTimeout(function () { Sonido.esperarLibre(max - min).then(f); }, min); }
  function programarFinTurno() {
    clearTimeout(turnoT);
    var st = motor && motor.st; if (!st) return;
    var ronda = st.ronda, act = st.actual, bolas = st.turno.bolas;
    // Las celebraciones largas se oyen completas antes de pasar solo al siguiente
    Sonido.esperarLibre(16000).then(function () {
      turnoT = setTimeout(function () {
        if (!motor || motor.st !== st || st.actual !== act || st.ronda !== ronda || st.turno.bolas !== bolas) return;
        resultado(motor.finTurno()); render();
      }, 500);
    });
  }
  function bola(h) {
    if (!motor || motor.st.fase !== 'jugando' || festejando()) return;
    if (motor.st.pendiente || motor.st.esperaContinuar || (capa && capa.tipo === 'ruleta')) { bolasEnEspera.push(h); return; }
    clearTimeout(turnoT);
    // Ya lanzó todas sus esferas: esta bola es del siguiente jugador (nunca se le suman más bolas de las del turno)
    if (motor.st.turno.bolas >= motor.bolasTurno()) {
      var rf = motor.finTurno(); render();
      if (!rf || !rf.turno || motor.st.fase !== 'jugando' || motor.st.pendiente || motor.st.esperaContinuar) { resultado(rf); return; }
    }
    resultado(motor.bola(h)); rPartida();
  }
  function soltarEspera() {
    var q = bolasEnEspera.splice(0); q.forEach(function (h) { bola(h); });
  }

  var tiroT = null, anEstilo = 0;
  /** Busca al jugador (foto) y a su equipo (tarjeta) por el nombre que trae el anuncio */
  function quienEs(nombre) {
    var st = motor && motor.st; if (!st || !nombre) return null;
    for (var i = 0; i < st.comps.length; i++) {
      var c = st.comps[i];
      if (c.nombre === nombre) return { c: c, m: c.miembros[c.mi % c.miembros.length] };
      for (var k = 0; k < c.miembros.length; k++) if (c.miembros[k].nombre === nombre) return { c: c, m: c.miembros[k] };
    }
    return null;
  }
  /** Achica la letra hasta que el texto quepa en su ancho (nunca se sale ni pisa otro texto) */
  function ajustarTexto(el, ancho) {
    if (!el) return;
    // Se mide el ancho real del texto (como línea suelta) y se ajusta la letra en un solo paso
    var t = parseFloat(getComputedStyle(el).fontSize) || 100, d = el.style.display;
    el.style.display = 'inline-block'; var w = el.offsetWidth; el.style.display = d;
    if (w > ancho && ancho > 0) el.style.fontSize = Math.max(30, Math.floor(t * ancho / w)) + 'px';
  }
  /**
   * Anuncio de cada bola. Tres diseños que se van turnando (sin tapar textos: siempre sobre su propio fondo):
   *   A · cartel al centro   B · franja de lado a lado   C · dentro de la tarjeta del jugador
   * Las bolas sencillas (sin título) salen en la tarjeta (C) para no interrumpir; las celebraciones rotan A → B → C.
   */
  function etiqueta(et, va, ju, opc) {
    opc = opc || {};
    var c = $('c-tiro'); if (!c) return;
    var q = quienEs(ju), st = motor && motor.st;
    var tarjeta = pant === 'desafio' ? document.querySelector('#escenario .ds-foto') : pant === 'partida' && q ? document.querySelector('#escenario .tj[data-id="' + (window.CSS && CSS.escape ? CSS.escape(q.c.id) : q.c.id) + '"] .foto') : null;
    var grande = !!et && va !== '+0';
    var estilo = opc.estilo || (!grande ? 'c' : ['a', 'b', 'c'][anEstilo++ % 3]);
    if (estilo === 'c' && !tarjeta) estilo = grande ? 'a' : 'mini';
    var bolaTx = '';
    if (st && st.fase === 'jugando' && st.turno && q && st.comps[st.actual] === q.c) bolaTx = 'Bola ' + Math.max(1, st.turno.bolas) + ' de ' + motor.bolasTurno();
    var sub = '';
    if (st && q && grande && !opc.bonus && /^\+/.test(va)) sub = (st.comps[st.actual] === q.c && st.turno ? 'Turno <b>+' + fmt(st.turno.puntos) + '</b> · ' : '') + 'Total <b>' + fmt(q.c.puntos) + '</b>';
    var av = q ? '<span class="an-av">' + foto(q.m) + '</span>' : '';
    var vaH = va ? '<span class="num an-va">' + esc(va) + '</span>' : '';
    var etH = et ? '<span class="h1 an-et">' + esc(et) + '</span>' : '';
    var tri = '<i class="an-tri" aria-hidden="true"><b></b><b></b><b></b></i>';
    var viejo = document.querySelector('.an-c'); if (viejo) { viejo.parentNode.classList.remove('con-tiro'); viejo.parentNode.removeChild(viejo); }
    clearTimeout(tiroT);
    c.className = 'capa';
    if (estilo === 'a') {
      c.innerHTML = '<div class="an-velo"></div><div class="an an-a' + (opc.bonus ? ' an-bonus' : '') + '">' + (opc.bonus ? '<i class="an-rayos" aria-hidden="true"></i><span class="an-estrellas" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg></span>' : tri) + '<div class="an-quien">' + av + '<span>' + esc(ju || '') + '</span></div>' + etH + vaH + (sub ? '<div class="an-sub">' + sub + '</div>' : '') + '</div>';
      ajustarTexto(c.querySelector('.an-et'), 860); ajustarTexto(c.querySelector('.an-va'), 860);
    } else if (estilo === 'b') {
      c.innerHTML = '<div class="an-velo"></div><div class="an an-b">' + tri + '<i class="an-tri abajo" aria-hidden="true"><b></b><b></b><b></b></i>' + av +
        '<div class="an-txt"><span class="lb an-lb">' + esc((ju || '') + (bolaTx ? ' · ' + bolaTx : '')) + '</span>' + etH + '</div>' + vaH + '</div>';
      var bv = c.querySelector('.an-va'), bt = c.querySelector('.an-et');
      ajustarTexto(bv, 620); ajustarTexto(bt, 1500 - 260 - (bv ? bv.offsetWidth : 0));
    } else if (estilo === 'c') {
      c.className = 'capa oculto'; c.innerHTML = '';
      var d = document.createElement('div'); d.className = 'an-c';
      d.innerHTML = (bolaTx ? '<span class="tag an-bola">' + esc(bolaTx) + '</span>' : '') + etH + vaH;
      tarjeta.appendChild(d); tarjeta.classList.add('con-tiro');
      ajustarTexto(d.querySelector('.an-et'), tarjeta.clientWidth - 60); ajustarTexto(d.querySelector('.an-va'), tarjeta.clientWidth - 60);
      // También a lo alto: con la etiqueta "Bola X de Y" arriba, el título y el valor caben sin tocarla ni tocarse
      var et2 = d.querySelector('.an-et'), va2 = d.querySelector('.an-va');
      var disp = tarjeta.clientHeight - (bolaTx ? 124 : 40), alto = (et2 ? et2.offsetHeight : 0) + (va2 ? va2.offsetHeight : 0);
      if (disp > 0 && alto > disp) { var fx = Math.max(.35, disp / alto); [et2, va2].forEach(function (x) { if (x) x.style.fontSize = Math.floor(parseFloat(getComputedStyle(x).fontSize) * fx) + 'px'; }); }
      tiroT = setTimeout(function () { d.classList.add('fuera'); setTimeout(function () { if (d.parentNode) { d.parentNode.classList.remove('con-tiro'); d.parentNode.removeChild(d); } }, 350); }, 1900);
      return;
    } else {
      c.innerHTML = '<div class="an an-mini">' + (ju ? '<span class="lb">' + esc(ju) + '</span>' : '') + etH + vaH + '</div>';
      ajustarTexto(c.querySelector('.an-et'), 1100); ajustarTexto(c.querySelector('.an-va'), 1100);
    }
    void c.offsetWidth; c.classList.add('ver', 'an-' + estilo + '-v');
    tiroT = setTimeout(function () { c.className = 'capa oculto'; c.innerHTML = ''; }, 2050);
  }

  // ------------------------------------------------------------ ruleta
  /** Azar del aparato (no el de la página): cada número con la misma suerte */
  function suerte(n) {
    try { var u = new Uint32Array(1), tope = Math.floor(4294967296 / n) * n; do { crypto.getRandomValues(u); } while (u[0] >= tope); return u[0] % n; } catch (e) { return Math.floor(Math.random() * n); }
  }
  var salieron = {};   // los dos últimos premios de cada ruleta
  function mostrarRuleta(d) {
    // En cada giro los números cambian de lugar: no se puede adivinar mirando la rueda
    var vals = d.valores.slice(); for (var z = vals.length - 1; z > 0; z--) { var z2 = suerte(z + 1), zt = vals[z]; vals[z] = vals[z2]; vals[z2] = zt; }
    var n = vals.length, seg = 360 / n, R = 360, cx = 400, cy = 400;
    var tema = document.body.classList.contains('tema-tv');
    var css = getComputedStyle(document.body);
    var c1 = css.getPropertyValue('--ac').trim(), c2 = css.getPropertyValue('--s2').trim(), oro = css.getPropertyValue('--nu').trim() || '#FFD23F';
    var descuento = d.tipo === 'descuento';
    var taberna = document.body.classList.contains('tema-taberna');
    var oscuro = tema ? c1 : taberna ? (descuento ? '#5A1608' : '#4A2410') : (descuento ? '#3A1010' : '#3A1030');
    var path = '', txt = '';
    vals.forEach(function (v, i) {
      var a0 = (i * seg - 90 - seg / 2) * Math.PI / 180, a1 = ((i + 1) * seg - 90 - seg / 2) * Math.PI / 180, am = (i * seg - 90) * Math.PI / 180;
      var x0 = cx + R * Math.cos(a0), y0 = cy + R * Math.sin(a0), x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1);
      path += '<path class="rl-seg" id="rlSeg' + i + '" d="M' + cx + ' ' + cy + ' L' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A' + R + ' ' + R + ' 0 0 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' Z" fill="' + (i % 2 ? c2 : oscuro) + '" stroke="#000" stroke-width="4"/>';
      // Cada número mira hacia afuera de su casilla: el que gana queda derecho bajo la flecha
      var tx = cx + 255 * Math.cos(am), ty = cy + 255 * Math.sin(am);
      txt += '<text class="rl-num" id="rlNum' + i + '" x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) + '" transform="rotate(' + (i * seg) + ' ' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ')" text-anchor="middle" dominant-baseline="middle" fill="#fff" style="font-family:var(--fd);font-weight:var(--fw);font-style:var(--fi);font-size:' + (n > 8 ? 46 : 58) + 'px">' + (descuento ? '−' : '') + v + '</text>';
    });
    var titulo = descuento ? T.ruletaDescuento : d.tipo === 'ranitas' ? T.ruletaRanitas : d.tipo === 'fondo' ? T.ruletaFondo : T.ruletaBonus;
    var m = d.comp.miembros ? d.comp.miembros[(d.comp.mi || 0) % d.comp.miembros.length] : null;
    capa = { tipo: 'ruleta', d: d };
    var el = $('capa'); el.className = 'capa velo rl' + (descuento ? ' rl-desc' : ''); el.style.background = '';
    el.innerHTML = '<div class="cuerpo rl-cuerpo">' +
      '<div class="rueda" id="rlRueda"><div class="rl-halo"></div><div class="gira" id="gira"><svg width="860" height="860" viewBox="0 0 800 800" role="img" aria-label="Ruleta"><circle cx="400" cy="400" r="392" fill="' + c2 + '" stroke="' + c1 + '" stroke-width="6"/>' + path + txt +
      '<circle cx="400" cy="400" r="74" fill="#000" stroke="' + c1 + '" stroke-width="5"/></svg></div>' +
      '<div class="rl-centro">' + (m ? '<span class="av">' + foto(m) + '</span>' : '') + '</div>' +
      '<svg class="rl-flecha" width="860" height="90" viewBox="0 0 800 90" aria-hidden="true"><path d="M368 0 L432 0 L400 72 Z" fill="var(--ac2)"/></svg></div>' +
      '<div class="rl-pan"><span class="lb rl-tit">' + esc(titulo) + '</span><h1 class="h1 rl-nom corta">' + esc(d.comp.nombre) + '</h1>' +
      '<div class="card on rl-caja" id="rlCaja"><span class="lb2 rl-est" id="rlEst">Girando</span><span class="rl-puntos" id="rRes"><i></i><i></i><i></i></span>' +
      '<span class="rl-total" id="rlTot">Lleva ' + fmt(d.comp.puntos) + ' pts</span></div></div></div>';
    el.classList.remove('oculto');
    // Sale cualquiera, pero no se repiten los dos últimos (si hay de dónde escoger)
    var antes = salieron[d.tipo] || [], idx, vueltas = 0;
    do idx = suerte(n); while (n >= 5 && antes.indexOf(vals[idx]) >= 0 && ++vueltas < 60);
    salieron[d.tipo] = [vals[idx]].concat(antes).slice(0, 2);
    // Cada giro es distinto: arranca en otra posición, con otra fuerza, y para en cualquier punto de la casilla (a veces al borde)
    var ini = suerte(360), dentro = (suerte(1001) / 1000 - .5) * .86 * seg, dur = 4.4 + suerte(23) / 10;
    var curva = [[.12, .6, .1, 1], [.1, .5, .08, 1], [.16, .62, .16, 1]][suerte(3)];
    var giro = 360 * (Math.round(dur * 1.15) + suerte(2)) + ((dentro - idx * seg - ini) % 360 + 360) % 360, MS = 120 + dur * 1000 + 180;
    var g0 = $('gira'); g0.style.transition = 'none'; g0.style.transform = 'rotate(' + ini + 'deg)'; void g0.offsetWidth;
    setTimeout(function () { var g = $('gira'); if (g && g === g0) { g.style.transition = 'transform ' + dur + 's cubic-bezier(' + curva.join(',') + ')'; g.style.transform = 'rotate(' + (ini + giro) + 'deg)'; Sonido.ruletaGira(giro, seg, dur, curva, ini); } }, 120);
    var motorRuleta = motor, desRuleta = des, conMotor = !d.alResolver;
    var sigue = function () { return conMotor ? (motor === motorRuleta && !!motor) : (des === desRuleta && !!des); };
    // Si otra ventana tapó la ruleta mientras giraba (menú, comando del celular), el premio igual se aplica
    var miCapa = capa, mia = function () { return capa === miCapa; };
    var vigila = setInterval(function () { if (!mia()) Sonido.ruletaPara(); }, 150); setTimeout(function () { clearInterval(vigila); }, MS);
    setTimeout(function () { if (mia()) Sonido.callarAntes(); }, 800);   // lo que quedaba de la bola no tapa la ruleta
    var poner = function (id, prop, val) { var e = mia() ? $(id) : null; if (e) e[prop] = val; };
    setTimeout(function () {
      if (!sigue()) return;   // la partida se cerró mientras giraba
      var v = vals[idx];
      var aj = cfg.ajustes, meta = conMotor && motor.meta ? motor.meta() : Infinity;
      var nuevo = descuento ? Math.max(0, d.comp.puntos - v) : d.comp.puntos + v;
      var perdido = conMotor && !descuento && motor.st.tipo === 'profesional' && aj.exactoProfesional && nuevo > meta;
      // Casilla ganadora resaltada, las demás se apagan
      var svg = el.querySelector('#gira svg'); if (svg) svg.classList.add('listo');
      var sg = $('rlSeg' + idx); if (sg) { sg.classList.add('gana'); sg.setAttribute('stroke', descuento ? c1 : oro); }
      var nm = $('rlNum' + idx); if (nm) nm.classList.add('gana');
      var rr = $('rlRueda'); if (rr) rr.classList.add('listo');
      var caja = $('rlCaja'); if (caja) caja.classList.add('ya');
      poner('rlEst', 'textContent', descuento ? 'Descuento' : perdido ? 'Se pasa de la meta' : '¡Premio!');
      poner('rRes', 'innerHTML', (descuento ? '−' : '+') + fmt(v));
      poner('rlTot', 'innerHTML', perdido ? 'No suma: en profesional hay que llegar exacto' : d.comp.nombre.replace(/[<>&]/g, '') + ' queda con <b>' + fmt(nuevo) + '</b> pts');
      Sonido.premio(v, descuento, perdido ? 'perdido' : d.tipo);
      if (!descuento && !perdido && mia()) confeti(2200);
      setTimeout(function () {
        if (!sigue()) return;
        var tapada = !mia();
        if (!tapada) { el.classList.add('oculto'); el.className = 'capa oculto'; el.style.background = ''; capa = null; }
        if (!conMotor) { d.alResolver(v); return; }
        resultado(motor.resolverRuleta(v)); if (!tapada) rPartida(); soltarEspera();
      }, descuento || perdido ? 3000 : 3600);   // el premio deja oír la celebración
    }, MS);
  }

  // ------------------------------------------------------------ ganador / revancha
  /** La celebración de alguien, a pantalla completa: su foto grande fundida con la tarjeta y su nombre y puntos al lado */
  function celebracionGrande(c, m, titulo, sigue) {
    var L = c.nombre.length, eq = c.miembros.length > 1;
    return '<div class="cg"><div class="rg-gan card on"><div class="' + claseFoto(m) + ' rg-foto">' + fotoEntera(m) + '</div></div><div class="cg-tx"><span class="acc">' + ICO.trofeo + '</span>' +
      '<span class="lb cg-ti">' + esc(titulo) + '</span><h1 class="h1 cg-nm" style="font-size:' + (L > 16 ? 76 : L > 11 ? 96 : L > 7 ? 124 : 160) + 'px">' + esc(c.nombre) + '</h1>' +
      '<span class="cg-pt"><b class="num">' + fmt(c.puntos) + '</b><i>puntos</i></span>' +
      (eq ? '<div class="cg-eq">' + c.miembros.slice(0, 7).map(function (x) { return '<span class="av">' + foto(x) + '</span>'; }).join('') + '</div>' : '') +
      '<span class="cg-ok"><span class="kc">ACEPTAR</span>' + esc(sigue) + '</span></div></div>';
  }
  /** Celebración de quien llegó a la meta cuando los demás todavía deben igualar la ronda */
  function mostrarLlegoMeta(d) {
    if (!motor) return;
    var c = d.comp, m = c.miembros[(c.mi || 0) % c.miembros.length] || c.miembros[0];
    var titulo = d.motivo === 'monona' ? T.mononaT : d.motivo === 'loteria' ? T.ganaLoteria : tituloGano(c);
    capa = { tipo: 'meta', t0: Date.now() };
    var el = $('capa'); el.className = 'capa velo'; el.style.background = '';
    el.innerHTML = celebracionGrande(c, m, titulo, 'Seguir la ronda');
    el.classList.remove('oculto');
    fiesta(9000); Sonido.ganador(m, { n: numJugador(c), frase: 'meta' });
    pie([['ACEPTAR', 'Seguir jugando']]); publicar();
    // No se cierra solo: la celebración dura lo que quieran, hasta que den ACEPTAR
  }
  function cerrarLlegoMeta() {
    if (!(capa && capa.tipo === 'meta')) return false;
    cerrarCapa(); colaMeta.shift();
    if (colaMeta.length) { festejo = Date.now() + 1500; if (siguienteMeta()) return true; }
    rPartida();
    // La celebración tapó el anuncio: ahora sí se anuncia a quien le toca (y se calla la celebración)
    var c = motor && motor.st.fase === 'jugando' && !motor.st.esperaContinuar && !motor.st.pendiente && !bolasEnEspera.length && !(motor.actual() || {}).esperaGanar ? motor.actual() : null;
    if (c) darTurno(c, motor.lanzador(), numJugador(c));
    soltarEspera();
    return true;
  }
  /** "Siguiente" con alguien que acaba de ganar en pantalla: pasa al que sigue (nunca se queda en quien ya ganó) */
  function siguienteTrasGanador() {
    if (motor && capa && capa.tipo === 'ganador' && !capa.fin) return seguirTrasGanador();
    if (!motor || !motor.st.esperaContinuar) return false;
    if (capa) return false;
    resultado(motor.continuar()); rPartida(); soltarEspera(); return true;
  }
  /** Ganó uno pero la partida sigue (se juegan todos los puestos): vuelve a la partida */
  function seguirTrasGanador() {
    if (!(capa && capa.tipo === 'ganador' && !capa.fin) || !motor) return false;
    var o = capa.opc || {};
    cerrarCapa();
    if (o.cola && o.cola.length) { mostrarGanador(o.cola[0], false, { cola: o.cola.slice(1), luego: o.luego }); return true; }
    if (o.luego) { o.luego(); return true; }
    resultado(motor.continuar()); rPartida(); soltarEspera();
    return true;
  }
  /** En la liga el invitado no ocupa puesto: aunque gane, los puestos se cuentan solo entre los de la liga */
  function puestoVer(c, st) {
    st = st || (motor && motor.st);
    if (!st || st.tipo !== 'liga') return c.puesto;
    if (c.invitado || c.puesto == null) return null;
    return 1 + st.comps.filter(function (x) { return !x.invitado && x.puesto != null && x.puesto < c.puesto; }).length;
  }
  function tituloGano(c) {
    if (motor && motor.st.tipo === 'liga' && c.invitado) return '¡Ganó! · Invitado';
    var p = puestoVer(c); return p != null && p > 1 ? '¡Ganó! · ' + p + '° puesto' : '¡Ganador!';
  }
  /** Etiqueta de puesto como en la máquina original: Ganador, Subcampeón, Tercero… y "Acabó" para el último */
  function nombrePuesto(c, st) {
    if (c.perdio && c.puesto > 3 && st && st.fase === 'fin') return 'Acabó';
    var p = puestoVer(c, st); if (p == null) return T.invitado;
    return p === 1 ? 'Ganador' : p === 2 ? 'Subcampeón' : p === 3 ? 'Tercero' : p + '° puesto';
  }
  function clasePuesto(c, st) {
    if (c.perdio && c.puesto > 3 && st && st.fase === 'fin') return 'pz-acabo';
    var p = puestoVer(c, st); return p === 1 ? 'pz-1' : p === 2 ? 'pz-2' : p === 3 ? 'pz-3' : 'pz-n';
  }
  /** Número del jugador en la partida (el mismo del audio "Jugador N" del cambio de turno) */
  function numJugador(c) { return motor && motor.st ? motor.st.comps.indexOf(c) + 1 : 0; }
  /** opc: {cola: otros por celebrar, luego: qué sigue al dar ACEPTAR, callado: ya se nombró} */
  function mostrarGanador(c, fin, opc) {
    opc = opc || {};
    if (fin && torneo && torneo.ultimo && motor && motor.st && motor.st.tipo === 'torneo') { ganadorTorneo(c, opc.callado); return; }
    var m = c.miembros[0], st = motor.st;
    if (fin) { try { localStorage.setItem('blUltimoGanador', JSON.stringify({ n: c.nombre, p: c.puntos })); } catch (e) { } }
    capa = { tipo: 'ganador', fin: fin, sel: 0, t0: Date.now(), opc: opc };
    var el = $('capa'); el.className = 'capa velo'; el.style.background = '';
    var cuerpo = '';
    if (fin) {
      var orden = st.comps.slice().sort(function (a, b) { return a.puesto - b.puesto; });
      if (st.tipo === 'liga') {
        // Diseño en columna (flex): encabezado, tabla + pozo, revancha. Nada usa posiciones fijas que puedan pisarse.
        var P = cfg.liga.puntos || [], k = 0;
        // Los de la liga, del primero al último con sus puestos de liga; los invitados al final, sin puesto
        var lista = orden.filter(function (x) { return !x.invitado; }).concat(orden.filter(function (x) { return x.invitado; }));
        var pg = st.ligaPago, pozo = B.pozoLiga(cfg.liga).total + (pg && !cfg.liga.rondas.some(function (r) { return r.id === pg.id; }) ? pg.pagaron * pg.aporte : 0);
        cuerpo = resultadosGrandes({ titulo: T.chicoTerminado, j: c.miembros[0], nombre: c.nombre, valor: fmt(c.puntos), unidad: 'puntos', pregunta: T.revancha,
          filas: lista.map(function (x) { return { puesto: puestoVer(x, st), gris: !!x.invitado, j: x.miembros[0], nombre: x.nombre, nota: x.invitado ? T.invitado : fmt(x.puntos) + ' pts', valor: x.invitado ? '' : (k < P.length ? '+' + fmt(P[k++]) : '—'), texto: x.invitado ? T.noSuma : '' }; }),
          extra: pg && pg.aporte ? '<div class="rg-pozo card on"><span class="lb">Pozo de la liga</span><b class="num">' + B.pesos(pozo) + '</b><span class="rg-ron">Esta ronda<em>' + pg.pagaron + ' × ' + B.pesos(pg.aporte) + '</em></span></div>' : '' });
        el.innerHTML = cuerpo; el.classList.remove('oculto');
        if (!opc.callado) fiesta(9000); Sonido.ganador(m, { n: numJugador(c), puesto: 1, callado: opc.callado });   // ya se celebró: solo los resultados
        pie([['CAMBIAR', T.cambiar], ['ACEPTAR', T.confirmar]]); publicar();
        return;
      } else {
        // Todos los puestos, del primero al último (nadie queda por fuera)
        cuerpo = resultadosGrandes({ titulo: T.chicoTerminado, j: m, nombre: c.nombre, valor: fmt(c.puntos), unidad: 'puntos', pregunta: T.revancha,
          filas: orden.map(function (x) { return { puesto: x.puesto, j: x.miembros[0], nombre: x.nombre, pz: clasePuesto(x, st), nota: nombrePuesto(x, st), gris: !!x.perdio && x.puesto > 3, valor: fmt(x.puntos) }; }) });
      }
    } else {
      cuerpo = celebracionGrande(c, m, tituloGano(c), opc.luego ? 'Ver los resultados' : 'Seguir la partida');
    }
    el.innerHTML = cuerpo; el.classList.remove('oculto');
    if (!opc.callado) fiesta(9000);
    Sonido.ganador(m, { n: numJugador(c), puesto: fin ? 1 : c.puesto, callado: opc.callado });
    pie(fin ? [['CAMBIAR', T.cambiar], ['ACEPTAR', T.confirmar]] : [['ACEPTAR', opc.luego ? 'Ver resultados' : 'Seguir jugando']]);
    publicar();
  }
  function marcarRevancha() {
    var si = $('revSi'), no = $('revNo'); if (!si) return;
    si.className = capa.sel === 0 ? 'btn' : 'btn2'; no.className = capa.sel === 1 ? 'btn' : 'btn2';
  }
  function cerrarCapa() { if (capa && capa.tipo === 'lista') AJ.limpiar(); capa = null; festejo = 0; var el = $('capa'); el.classList.add('oculto'); el.innerHTML = ''; el.style.background = ''; pie([]); }
  function revancha(si) {
    cerrarCapa(); Sonido.detenerTodo();
    if (si && ultimosComps) {
      var aj = cfg.ajustes;
      var comps = ultimosComps.map(function (c) { return { id: c.id, nombre: c.nombre, miembros: c.miembros, invitado: c.invitado }; });
      empezar(origenPanel, { comps: comps, sinFoto: true });
    } else { motor = null; ir('inicio'); }
  }

  // ------------------------------------------------------------ menú en juego
  /** Terminar antes de tiempo: gana quien va arriba. En el torneo, si van iguales, no se puede saber quién avanza */
  function terminarYa() {
    var c = motor.st.comps;
    if (motor.st.tipo === 'torneo' && c[0].puntos === c[1].puntos) { aviso('Van empatados: falta saber quién avanza', 3500); return; }
    motor.terminar();
  }
  function abrirMenuJuego() {
    terminarConstruccion();
    var ct = $('c-turno'); if (ct) ct.className = '';   // el anuncio del turno no queda encima del menú
    mgAntes = ''; $('capa').innerHTML = ''; capa = { tipo: 'menu', sel: 0, t0: Date.now() }; dibujarMenuJuego();
  }
  var OPS_MENU = function () { return [['continuar', T.continuar], ['agregar', T.agregar], ['pasar', T.pasarTurno], ['pasador', 'Pasador automático: ' + (cfg.ajustes.cambioAutomatico ? 'Encendido' : 'Apagado')], ['deshacer', T.deshacer], ['puntos', 'Corregir puntos'], ['ruleta', T.ruletaBonus], ['musica', 'Música'], ['terminar', T.terminarJuego]].filter(function (o) { return o[0] !== 'agregar' || !motor || motor.st.tipo !== 'torneo'; }); };
  /** Prende o apaga el pasador automático en plena partida (desde el menú de la máquina o el celular) */
  function ponerPasador(v) {
    cfg.ajustes.cambioAutomatico = !!v; guardarCfg();
    if (!capa || capa.tipo !== 'menu') aviso(v ? 'Pasador automático encendido: pasa solo al lanzar las ' + (motor ? motor.bolasTurno() : 6) + ' bolas' : 'Pasador automático apagado: el turno se pasa con ACEPTAR', 3200);
    // Si ya lanzó todas sus bolas, pasa de una vez
    if (v && motor && motor.st.fase === 'jugando' && !motor.st.pendiente && !motor.st.esperaContinuar && motor.st.turno.bolas >= motor.bolasTurno()) programarFinTurno();
    if (!v) clearTimeout(turnoT);
    if (pant === 'partida') rPartida();
  }
  /** Quién sigue: el próximo que todavía no ha terminado */
  function proximoComp() { var c = motor.st.comps, n = c.length; for (var i = 1; i < n; i++) { var x = c[(motor.st.actual + i) % n]; if (!x.puesto && !x.perdio && !x.esperaGanar) return x; } return motor.actual(); }
  function caraComp(c) { return c.miembros[(c.mi || 0) % c.miembros.length] || c.miembros[0]; }
  function nuevoDelMenu() { return cfg.jugadores.filter(function (j) { return !motor.st.comps.some(function (c) { return c.id === j.id; }); })[0]; }
  function dibujarMenuJuego() {
    var el = $('capa'), st = motor.st, act = motor.actual(), sig = proximoComp(), es = (cfg.ajustes.idioma || 'es') === 'es', L = OPS_MENU(), auto = !!cfg.ajustes.cambioAutomatico;
    el.className = 'capa velo'; el.style.background = '';
    var lider = st.comps.slice().sort(function (a, b) { return b.puntos - a.puntos; })[0], empate = st.comps.filter(function (c) { return c.puntos === lider.puntos; }).length > 1;
    var M = {
      continuar: ['ro', DIB.jugar(), carasMg([caraComp(act)]), 'Sigue lanzando', act.nombre, fmt(act.puntos) + ' puntos'],
      agregar: ['az', capaD('<circle cx="82" cy="70" r="36" fill="#FFF4D6"/><path d="M16 178c4-46 30-66 66-66s62 20 66 66z" fill="#FFF4D6"/>') + capaD('<circle cx="152" cy="62" r="34" fill="#1FA35C" stroke="#fff" stroke-width="7"/><path d="M152 46v32M136 62h32" stroke="#fff" stroke-width="9" stroke-linecap="round"/>', 'd-late'), carasMg([nuevoDelMenu() || { id: 'n', nombre: '', av: (st.comps.length % 19) + 1 }]), 'Entra a jugar', (nuevoDelMenu() || {}).nombre || 'Jugador ' + (st.comps.length + 1), 'Empieza en cero'],
      pasar: ['ve', capaD('<path d="M20 78h84V34l78 66-78 66v-44H20z" fill="#FFF4D6"/>', 'd-empuja'), carasMg(sig === act ? [caraComp(act)] : [caraComp(act), caraComp(sig)]), 'Sigue', sig.nombre, act.nombre + ' termina su turno'],
      pasador: ['tu', DIB.turno(), dibMg(DIB.boton(auto)), 'Pasa el turno', auto ? 'Solo' : 'Con botón', auto ? 'Pasa al lanzar la última bola' : 'Se pasa con ACEPTAR'],
      deshacer: ['na', DIB.deshacer(), dibMg(DIB.deshacer()), 'Se borra', 'La última bola', 'Los puntos quedan como estaban'],
      puntos: ['az', DIB.estrella(), dibMg(DIB.estrella()), 'Suma o resta', 'Puntos', 'De cualquier jugador'],
      ruleta: ['mo', DIB.ruleta(), dibMg(DIB.ruleta()), 'Gira para', act.nombre, 'Lo que salga se le suma'],
      musica: ['tu', DIB.musica(), dibMg(DIB.musica()), 'Busca, pon y guarda', 'Canciones', 'Busca y pon la que quieras'],
      terminar: ['ma', DIB.trofeo(), empate ? dibMg(DIB.trofeo()) : carasMg([caraComp(lider)]), empate ? 'Van' : 'Va ganando', empate ? 'Empatados' : lider.nombre, 'Con resultados o sin guardar']
    }, N = es ? { continuar: 'Seguir jugando', agregar: 'Agregar jugador', pasar: 'Pasar turno', pasador: 'Pasa el turno', deshacer: 'Deshacer', puntos: 'Corregir puntos', ruleta: 'Ruleta', musica: 'Música', terminar: 'Terminar' } : {};
    var impar = L.length % 2 === 1, k = L[capa.sel][0], m = M[k], t = document.createElement('div');
    t.innerHTML = htmlMenuGrande({
      titulo: T.menu, chips: [[es ? 'Turno de' : '', act.nombre], [T.ronda, st.ronda]], sel: capa.sel,
      ops: L.map(function (o, i) { return { id: o[0], t: N[o[0]] || o[1], v: o[0] === 'pasador' && es ? (auto ? 'Solo' : 'Con botón') : null, col: M[o[0]][0], dib: M[o[0]][1], ancho: o[0] === 'continuar' || !impar && i === L.length - 1 }; }),
      esc: { arte: m[2], lb: m[3], val: m[4], desc: m[5] },
      teclas: [['CAMBIAR', T.moverse], ['ACEPTAR', T.elegir]].concat(es ? [['LOS DOS', 'Seguir jugando']] : [])
    });
    igualar(el, t);
    el.classList.remove('oculto');
    pie([]);
  }
  function elegirMenuJuego() {
    var op = OPS_MENU()[capa.sel][0];
    // El pasador se prende/apaga sin cerrar el menú, para ver cómo quedó
    if (op === 'pasador') { ponerPasador(!cfg.ajustes.cambioAutomatico); dibujarMenuJuego(); return; }
    cerrarCapa();
    if (op === 'musica') { rPartida(); if (MZ()) MZ().abrir(); return; }
    var pag = { agregar: AJ.agregar, puntos: AJ.puntos, terminar: AJ.terminarPartida }[op];
    if (pag) { AJ.abrir(pag, 'capa', function () { cerrarCapa(); if (motor && motor.st.fase === 'jugando') { firma = ''; revisarAjuste(); rPartida(); if (!festejando() && !capa && motor.st.fase === 'jugando') abrirMenuJuego(); } }); return; }
    if (op === 'pasar') resultado(motor.finTurno());
    else if (op === 'deshacer') { if (deshacerJugada()) { firma = ''; aviso(T.deshacer); } }
    else if (op === 'ruleta') { resultado(motor.pedirRuleta('bonus', motor.actual())); }
    rPartida();
  }

  // ============================================================ OPERADOR
  function rOperador() { if (AJ.abierto() === 'pant') AJ.dibujar(); else AJ.abrir(null, 'pant', function () { ir('config'); }); }
  function datosEquipo() { return { version: AN && AN.versionApp ? AN.versionApp() : 'Web', ip: info.ip || 'Sin WiFi', bt: info.bt || '', red: info.red, jugadas: cfg.contador.jugadas || 0 }; }
  function soloMaquina(f) { return function () { if (!AN) aviso('Solo disponible en la máquina'); else f(); }; }
  AJ.conectar({
    cfg: function () { return cfg; }, guardar: guardarCfg, guardarYa: guardarYa, recargar: cargarConfig, aviso: aviso, foto: foto, equipo: datosEquipo, textoActu: function () { return textoActu(); },
    info: function () { return info; }, efecto: function () { Sonido.efecto('menu'); }, tema: aplicarTema, brillo: aplicarBrillo, hayMusica: function () { return !!MZ() && !B.WEB; }, musica: function () { MZ().abrir(); },
    texto: abrirTexto, renombrar: function (j, fin) { abrirNombre(j, false, fin); }, campeon: function (id) { guardarYa(); ir('inicio'); mostrarCampeon(id); }, records: guardarRecords, cerrarCapa: cerrarCapa,
    paquetes: function (p) { Sonido.paquetes(p); }, silencio: function () { Sonido.detenerTodo(); }, sonar: function (u) { var x = new Audio(u); x.play().catch(function () { aviso('No se pudo escuchar'); }); },
    probar: function (slot) { Sonido.probar(slot, null, { nombre: (cfg.jugadores[0] || {}).nombre || 'Jugador' }); }, probarClip: function (c) { Sonido.probar(null, null, { nombre: 'Jugador' }, null, c); },
    calibrar: iniciarCalibracion, cambiarTablero: function () {
      var viejo = {}; cfg.tablero.forEach(function (h) { viejo[h.id] = h.tecla; });
      cfg.tablero = B.clonar(B.TABLEROS[cfg.ajustes.tablero] || B.TABLEROS.original); cfg.tablero.forEach(function (h) { h.tecla = viejo[h.id] || h.tecla || ''; });
    },
    foto1: function (j) { flujo = { fotos: [j], iFoto: 0, alFin: function () { ir('operador'); } }; camEstado = 'vivo'; capturaUrl = null; ir('foto'); },
    actualizar: soloMaquina(function () { if (['disponible', 'permiso'].indexOf(actu.fase) >= 0 || (actu.fase === 'error' && actu.version)) AN.actualizacionInstalar(); else AN.actualizacionBuscar(); }),
    red: soloMaquina(function () { AN.redPropia(!info.red); }), bluetooth: soloMaquina(function () { AN.bluetoothVisible(); }),
    // en la partida y el desafío
    comps: function () { return motor && motor.st.fase === 'jugando' ? motor.st.comps : null; },
    ajustar: function (id, d) { if (motor && d) { motor.ajustar(id, d); hayAjuste = true; firma = ''; publicar(); } },
    agregar: function (j) { cerrarCapa(); agregarA(j); rPartida(); }, terminar: function () { cerrarCapa(); terminarYa(); rPartida(); }, salirPartida: function () { remoto({ accion: 'desafioSalir' }); remoto({ accion: 'salirPartida' }); },
    desafio: function () { return des; }, desafioTurno: function () { cerrarCapa(); if (!desAceptar()) desTerminarJugador(); }, desafioTerminar: function () { cerrarCapa(); terminarDesafio(); },
    dib: function (k, v) { return DIB[k](v); }, caras: carasMg, grande: dibMg,
    /** Todos los submenús usan el mismo diseño del menú principal */
    poner: function (sitio, o) {
      if (sitio === 'pant') { if (pant !== 'operador') return; chips([]); pie([]); pintar(htmlMenuGrande(o)); return; }
      if (capa && capa.tipo !== 'lista' && capa.tipo !== 'menu') return;
      var el = $('capa'); if (!capa || capa.tipo !== 'lista') { capa = { tipo: 'lista', t0: Date.now() }; mgAntes = ''; el.innerHTML = ''; var ctn = $('c-turno'); if (ctn) ctn.className = ''; }
      el.className = 'capa velo'; el.style.background = ''; var t = document.createElement('div'); t.innerHTML = htmlMenuGrande(o); igualar(el, t); el.classList.remove('oculto'); pie([]);
    }
  });
  function agregarA(j) { motor.agregar({ id: j.id, nombre: j.nombre, miembros: [j], invitado: !!j.invitado }); firma = ''; aviso(T.agregar + ': ' + j.nombre); }

  // ------------------------------------------------------------ calibración desde la máquina
  function iniciarCalibracion(solo) {
    var antes = { tablero: B.clonar(cfg.tablero), teclas: B.clonar(cfg.teclas) };
    var pasos = solo || cfg.tablero.map(function (h) { return { tipo: 'hueco', id: h.id, nombre: h.nombre + ' (' + h.valor + ')' }; });
    if (!solo) [['A', 'Botón CAMBIAR'], ['B', 'Botón ACEPTAR'], ['FIN', 'Sensor de bola perdida (cayó sin atinar)']]
      .forEach(function (x) { pasos.push({ tipo: 'accion', act: x[0], nombre: x[1] }); });
    capa = { tipo: 'calibrar', pasos: pasos, i: 0, t: null, antes: antes };
    pasoCalibracion();
  }
  function cancelarCalibracion() { clearTimeout(capa.t); cfg.tablero = capa.antes.tablero; cfg.teclas = capa.antes.teclas; cerrarCapa(); aviso('No se cambió nada'); render(); }
  function pasoCalibracion() {
    var c = capa; if (!c || c.tipo !== 'calibrar') return;
    clearTimeout(c.t);
    if (c.i >= c.pasos.length) { cerrarCapa(); guardarCfg(); aviso('Calibración guardada', 3000); render(); return; }
    var p = c.pasos[c.i], el = $('capa'); el.className = 'capa'; el.style.background = 'var(--bg)';
    el.innerHTML = '<div class="fc ac jc" style="position:absolute;left:0;right:0;top:0;bottom:0"><span class="lb" style="font-size:22px">Calibrando · paso ' + (c.i + 1) + ' de ' + c.pasos.length + '</span>' +
      '<span class="mu" style="font-size:44px;margin-top:20px">' + (p.tipo === 'hueco' ? 'Lanza una bola en:' : 'Presiona:') + '</span><h1 class="h1" style="font-size:130px;margin-top:16px">' + esc(p.nombre) + '</h1>' +
      '<span class="mu" style="font-size:30px;margin-top:40px">' + (p.tipo === 'hueco' ? '<span class="kc">CAMBIAR</span> Volver sin cambiar nada &nbsp; <span class="kc">ACEPTAR</span> Saltar este' : 'Sin respuesta en 20 segundos se salta') + '</span></div>';
    el.classList.remove('oculto');
    c.t = setTimeout(function () { c.i++; pasoCalibracion(); }, 20000);
  }
  function asignarTecla(p, k) {
    k = norm(k);
    cfg.tablero.forEach(function (h) { if (norm(h.tecla) === k) h.tecla = ''; });
    Object.keys(cfg.teclas).forEach(function (a) { cfg.teclas[a] = cfg.teclas[a].filter(function (x) { return norm(x) !== k; }); });
    if (p.tipo === 'hueco') cfg.tablero.forEach(function (h) { if (h.id === p.id) h.tecla = k; }); else cfg.teclas[p.act].push(k);
  }

  // ============================================================ CAMPEÓN DE LA LIGA (al terminarla desde el celular)
  function mostrarCampeon(id) {
    var lg = (cfg.liga.terminadas || []).filter(function (x) { return x.id === id; })[0];
    if (!lg || (motor && motor.st.fase === 'jugando') || des || torneo && torneo.jugando || pant === 'sorteo' || pant === 'foto') return;
    var C = B.cierreLiga(lg); if (!C.campeones.length) return;
    cerrarCapa(); motor = null; rondaHecha = null; Sonido.detenerTodo(); if (pant !== 'inicio') ir('inicio'); detenerAtraccion();
    var jug = function (x) { return cfg.jugadores.filter(function (y) { return y.nombre === x.nombre; })[0] || { id: x.nombre, av: 1 }; };
    var tarj = function (x, clase, grande) {
      return '<div class="cl-q ' + clase + '">' + (grande ? '<svg class="cl-cor" viewBox="0 0 190 96" aria-hidden="true"><path d="M14 88L4 22l46 30L95 6l45 46 46-30-10 66z" fill="#FFD23F" stroke="#8A3A00" stroke-width="5" stroke-linejoin="round"/><circle cx="95" cy="66" r="9" fill="#CE1126"/><circle cx="50" cy="70" r="7" fill="#003893"/><circle cx="140" cy="70" r="7" fill="#003893"/></svg>' : '<span class="cl-ps">' + x.lugar + '°</span>') +
        '<span class="cl-av">' + foto(jug(x)) + '</span><span class="cl-nm"' + (grande ? ' style="font-size:' + (x.nombre.length > 11 ? 60 : x.nombre.length > 7 ? 80 : 104) + 'px"' : '') + '>' + esc(x.nombre) + '</span><span class="cl-pt">' + fmt(x.puntos) + ' puntos</span></div>';
    };
    var varios = C.campeones.length > 1, seg = varios ? [] : C.tabla.slice(1, 3);
    var fila = varios ? C.campeones.slice(0, 3).map(function (x) { return tarj(x, 'uno par', true); }).join('')
      : (seg[0] ? tarj(seg[0], 'dos') : '') + tarj(C.campeones[0], 'uno', true) + (seg[1] ? tarj(seg[1], 'tres') : '');
    capa = { tipo: 'campeon', t0: Date.now() };
    var el = $('capa'); el.className = 'capa cl'; el.style.background = '';
    el.innerHTML = '<div class="cl-a">' + (varios ? 'Campeones' : 'Campeón') + ' · ' + esc(lg.nombre || 'Liga') + '</div><div class="cl-fil">' + fila + '</div>' +
      (C.pozo ? '<div class="cl-pz"><span>Pozo</span><b>' + B.pesos(C.pozo) + '</b>' + (varios ? '<i>' + B.pesos(C.cada) + ' cada uno</i>' : '') + '</div>' : '') +
      '<div class="cl-co"><span class="kc">ACEPTAR</span>Continuar</div>';
    pie([]); publicar();
    // El nombre, el confeti y la celebración salen cuando cae el campeón
    var yo = capa;
    setTimeout(function () {
      if (capa !== yo) return;
      fiesta(9000); Sonido.ganador(varios ? { id: '', nombre: C.campeones.map(function (x) { return x.nombre; }).join(' y ') } : jug(C.campeones[0]), { puesto: 1 });
    }, seg.length ? 1500 : 500);
  }
  // ============================================================ TABLA DE LA LIGA
  function rLiga() {
    var L = B.tablaLiga(cfg.liga), P = cfg.liga.puntos || [], rs = cfg.liga.rondas || [], ult = rs[rs.length - 1];
    chips([[T.modo, T.liga], [T.rondas, rs.length]]);
    var n = Math.max(1, L.length), sepL = n > 12 ? 5 : 10, alto = Math.min(92, Math.floor(716 / n) - sepL), chica = alto < 78, tl = function (x) { return Math.min(x, Math.floor(alto * .74)); };
    $('pant').innerHTML = '<div class="cuerpo" style="bottom:48px;display:grid;grid-template-columns:1180px 1fr;grid-gap:48px">' +
      '<div class="fc"><div class="f jb" style="align-items:flex-end;margin-bottom:8px"><h1 class="h1 lg-nom" style="font-size:58px">' + esc(cfg.liga.nombre || T.ligaT) + '</h1><span class="lg-ron"><b>' + rs.length + '</b>' + esc(rs.length === 1 ? T.ronda : T.rondas) + '</span></div>' +
      '<div class="f mu" style="padding:0 28px;font-size:16px;letter-spacing:.12em;text-transform:uppercase"><span style="width:90px">' + esc(T.lugar) + '</span><span class="fl">' + esc(T.jugadores) + '</span><span style="width:140px;text-align:center">' + esc(T.rondas) + '</span><span style="width:140px;text-align:center">' + esc(T.primeros) + '</span><span style="width:200px;text-align:right">Puntos</span></div>' +
      L.map(function (x, i) {
        var j = cfg.jugadores.filter(function (y) { return y.nombre === x.nombre; })[0] || { id: x.nombre, av: (i % 19) + 1 };
        return '<div class="row' + (i === 0 ? ' on' : '') + ' f ac" style="height:' + alto + 'px;padding:0 28px;margin-top:' + sepL + 'px"><span class="disp acc" style="width:90px;font-size:' + tl(chica ? 30 : 40) + 'px">' + x.lugar + '°</span>' +
          '<span class="fl f ac"><span class="av" style="width:' + (alto - (alto < 48 ? 6 : chica ? 14 : 28)) + 'px;height:' + (alto - (alto < 48 ? 6 : chica ? 14 : 28)) + 'px;margin-right:18px">' + foto(j) + '</span><b style="font-size:' + tl(chica ? 26 : 32) + 'px">' + esc(x.nombre) + '</b>' + (x.empate ? '<span class="mu" style="font-size:16px;margin-left:12px">Empate</span>' : '') + '</span>' +
          '<b style="width:140px;text-align:center;font-size:' + tl(chica ? 32 : 40) + 'px">' + x.rondas + '</b><b style="width:140px;text-align:center;font-size:' + tl(chica ? 32 : 40) + 'px">' + x.pos[0] + '</b><span class="num" style="width:200px;text-align:right;font-size:' + tl(chica ? 38 : 52) + 'px">' + fmt(x.puntos) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="fc">' + (function () { var pz = B.pozoLiga(cfg.liga); return pz.total ? '<div class="card on fc" style="padding:20px 30px;margin-bottom:18px"><span class="lb">Pozo de la liga</span><span class="num" style="font-size:64px;line-height:1.05">' + B.pesos(pz.total) + '</span><span class="mu" style="font-size:19px">' + (function () { var rv = pz.rondas.filter(function (r) { return r.valor; }); return (rv.length > 3 ? rv.length + ' rondas · ' : '') + rv.slice(-3).map(function (r) { return 'R' + r.n + ': ' + r.pagaron + ' × ' + B.pesos(r.aporte); }).join(' · '); })() + '</span></div>' : ''; })() +
      '<div class="card fc" style="padding:20px 30px"><span class="lb">Puntos por puesto</span>' + P.map(function (p, i) {
        return '<div class="f jb" style="align-items:baseline;border-bottom:1px solid var(--ln);padding:3px 0"><span class="disp" style="font-size:26px">' + (i + 1) + '°</span><span class="num" style="font-size:28px">' + fmt(p) + '</span></div>';
      }).join('') + '<span class="mu" style="font-size:17px;line-height:1.4;margin-top:8px">Solo cuenta el puesto. Los invitados no suman ni pagan.</span></div>' +
      (ult ? '<div class="card fc" style="padding:18px 30px;margin-top:18px"><span class="lb">Última · ' + esc(T.ronda) + ' ' + ult.n + (ult.fecha ? ' · ' + esc(B.fechaCorta(ult.fecha)) : '') + '</span>' +
        ult.resultados.slice(0, P.length).map(function (nm, i) { return !nm ? '' : '<div class="f jb" style="font-size:21px;margin-top:4px"><span><b class="acc">' + (i + 1) + '°</b> ' + esc(nm) + '</span><b>+' + fmt(P[i]) + '</b></div>'; }).join('') + '</div>' : '') + '</div></div>';
    pie([['ACEPTAR', 'Jugar'], ['CAMBIAR', 'Volver']]);
  }

  // ============================================================ TECLAS
  var NAV = { DPAD_UP: 'ARRIBA', DPAD_DOWN: 'ABAJO', DPAD_LEFT: 'IZQ', DPAD_RIGHT: 'DER', ENTER: 'START', DPAD_CENTER: 'START', NUMPAD_ENTER: 'START', BUTTON_A: 'START', BUTTON_START: 'START', ESCAPE: 'ATRAS', BACK: 'ATRAS', BUTTON_B: 'ATRAS', TAB: 'A', SPACE: 'B' };
  var buf = [], bufT = null, aprendiendo = null, aprAcum = null;
  // ------------------------------------------------------------ teclas de la máquina
  // Cada hueco puede mandar varias teclas casi al mismo tiempo (ej. L+Z+T). Se juntan las que llegan juntas,
  // se ordenan y se comparan con lo calibrado. Así "L+Z+T" (rana) y "L+Z+K" (botella) nunca se confunden.
  var JUNTAS_MS = 110, MAX_COMBO_MS = 400, bufIni = 0;
  function norm(k) { return String(k || '').split('+').filter(Boolean).sort().join('+'); }
  function usaCombos() {
    if ((capa && capa.tipo === 'calibrar') || aprendiendo) return true;
    if (cfg.ajustes.modoTeclado === 'combos') return true;
    var hay = function (x) { return String(x || '').indexOf('+') > 0; };
    return cfg.tablero.some(function (h) { return hay(h.tecla); }) || Object.keys(cfg.teclas).some(function (a) { return cfg.teclas[a].some(hay); });
  }
  function tecla(nombre) {
    Sonido.desbloquear();
    teclasAbajo[nombre] = Date.now();
    if (!bloqueado()) {
      var ab = actDeTecla(nombre); if (ab) { botonAbajo(ab); return; }
      // La letra propia del botón (Y o U) basta para saber cuál es: actúa de una, sin esperar el resto del combo
      ab = letraDeBoton(nombre);
      if (ab) {
        var suyas = companeras(ab, nombre);
        if (suyas.every(function (k) { return teclasAbajo[k] || buf.indexOf(k) >= 0; })) faltaBoton = null;
        else faltaBoton = { ks: suyas, t: Date.now() };
        prestadas = { ks: suyas, t: Date.now() };
        // Si en la espera solo están las teclas de este botón, se gastan aquí; si hay además una bola a medias, esa sigue
        if (buf.every(function (k) { return suyas.indexOf(k) >= 0; })) { buf = []; clearTimeout(bufT); }
        botonAbajo(ab); return;
      }
      // La L que llegó justo después de la Y es del mismo botón
      if (faltaBoton && !buf.length && Date.now() - faltaBoton.t < 60 && faltaBoton.ks.indexOf(nombre) >= 0) { faltaBoton = null; return; }
    }
    if (!buf.length) bufIni = Date.now();
    if (buf.indexOf(nombre) < 0) buf.push(nombre);
    // Una bola que entra con el botón apretado (o recién oprimido) no repite la L: se le presta para completar el hueco
    if (!bloqueado() && prestadas) prestadas.ks.forEach(function (k) {
      var viva = Date.now() - prestadas.t < 400 || (conArriba && teclasAbajo[k]);
      if (viva && k !== nombre && buf.indexOf(k) < 0 && cfg.tablero.some(function (h) { var ps = norm(h.tecla).split('+'); return ps.indexOf(k) >= 0 && ps.indexOf(nombre) >= 0; })) buf.push(k);
    });
    var vivo = $('aprTecla'); if (vivo && aprendiendo) vivo.textContent = 'Teclas recibidas: ' + buf.map(function (k) { return k.replace('KEYCODE_', ''); }).join(' + ');
    if (!usaCombos()) { resolverTeclas(); return; }
    clearTimeout(bufT);
    bufT = setTimeout(resolverTeclas, esperaCombo());
  }
  /**
   * Cuánto esperar la siguiente tecla. La máquina manda primero L y Z (iguales en todos los huecos) y la letra del hueco
   * (D, K, T…) puede llegar un poco después: mientras lo recibido sea solo una parte de un hueco, se sigue esperando.
   */
  var MAX_PARTE_MS = 1000, ESPERA_APRENDER_MS = 380, MAX_APRENDER_MS = 1500;
  var faltaBoton = null, prestadas = null;
  /** Las otras teclas del combo de un botón (la L de L+Y) */
  function companeras(act, letra) {
    var c = cfg.teclas[act].map(function (x) { return norm(x).split('+'); }).filter(function (ps) { return ps.indexOf(letra) >= 0; })[0] || [];
    return c.filter(function (k) { return k !== letra; });
  }
  function esperaCombo() {
    var pasado = Date.now() - bufIni;
    if (aprendiendo || (capa && capa.tipo === 'calibrar')) return pasado > MAX_APRENDER_MS ? 0 : ESPERA_APRENDER_MS;
    var c = norm(buf.join('+')), partes = c.split('+');
    var asignados = cfg.tablero.map(function (h) { return norm(h.tecla); });
    Object.keys(cfg.teclas).forEach(function (a) { cfg.teclas[a].forEach(function (x) { asignados.push(norm(x)); }); });
    asignados = asignados.filter(Boolean);
    var exacto = asignados.indexOf(c) >= 0;
    if (partes.length === 1 && letraDeBoton(partes[0])) return pasado > MAX_COMBO_MS ? 0 : JUNTAS_MS;   // Y o U solas: botón (la L ya estaba apretada)
    var esParte = asignados.some(function (a) { var ps = a.split('+'); return ps.length > partes.length && partes.every(function (p) { return ps.indexOf(p) >= 0; }); });
    if (exacto && !esParte) return pasado > MAX_COMBO_MS ? 0 : 40;   // ya está completo: casi de una
    if (esParte) return Math.max(0, MAX_PARTE_MS - pasado);   // solo L+Z (o L): hasta 1 s para que llegue la letra del hueco
    return pasado > MAX_COMBO_MS ? 0 : JUNTAS_MS;
  }
  /** Qué hueco o acción corresponde a un conjunto de teclas */
  function buscarAsignado(combo) {
    var c = norm(combo);
    var h = cfg.tablero.filter(function (x) { return x.tecla && norm(x.tecla) === c; })[0];
    if (h) return { h: h };
    var act = Object.keys(cfg.teclas).filter(function (a) { return cfg.teclas[a].some(function (x) { return norm(x) === c; }); })[0];
    return act ? { act: act } : null;
  }
  function resolverTeclas() {
    clearTimeout(bufT);
    var ks = buf.splice(0); if (!ks.length) return;
    var combo = norm(ks.join('+'));
    if (aprendiendo) {
      // Si las teclas de un mismo hueco llegan en dos tandas (L+Z y luego D), se juntan
      if (aprAcum && Date.now() - aprAcum.t < 1500) combo = norm(aprAcum.k + '+' + combo.split('+').filter(function (x) { return aprAcum.k.split('+').indexOf(x) < 0; }).join('+'));
      aprAcum = { k: combo, t: Date.now() };
      api.post('/api/tecla', { tecla: combo }).catch(function () { }); var at = $('aprTecla'); if (at) at.textContent = 'Tecla recibida: ' + combo.replace(/KEYCODE_/g, ''); return;
    }
    if (capa && capa.tipo === 'calibrar' && ks.length === 1 && /ESCAPE|BACK$/.test(ks[0])) { cancelarCalibracion(); return; }
    if (capa && capa.tipo === 'calibrar' && capa.pasos[capa.i].tipo === 'hueco') {
      var bt = buscarAsignado(combo); bt = bt && bt.act;
      if (bt === 'A') { cancelarCalibracion(); return; }
      if (bt === 'B') { clearTimeout(capa.t); capa.i++; pasoCalibracion(); return; }
    }
    if (capa && capa.tipo === 'calibrar') { asignarTecla(capa.pasos[capa.i], combo); Sonido.efecto('menu'); capa.i++; pasoCalibracion(); return; }
    // 1) el conjunto completo
    var r = buscarAsignado(combo);
    if (r) { ejecutar(r); return; }
    // 2) dos bolas casi al tiempo: llegan las teclas de los dos huecos mezcladas (las que comparten, como L y Z, una sola vez).
    //    Se toman los combos calibrados que están completos en lo que llegó, sin contar los que son parte de otro más largo.
    if (ks.length > 1) {
      var puestos = {}; ks.forEach(function (k) { puestos[k] = 1; });
      var candidatos = [];
      cfg.tablero.forEach(function (h) { if (h.tecla) candidatos.push({ k: norm(h.tecla), r: { h: h } }); });
      Object.keys(cfg.teclas).forEach(function (a) { cfg.teclas[a].forEach(function (x) { candidatos.push({ k: norm(x), r: { act: a } }); }); });
      var completos = candidatos.filter(function (c) { return c.k.split('+').every(function (p) { return puestos[p]; }); });
      completos = completos.filter(function (c) {
        var mio = c.k.split('+');
        return !completos.some(function (o) { return o !== c && o.k.length > c.k.length && mio.every(function (p) { return o.k.split('+').indexOf(p) >= 0; }); });
      });
      var actos = completos.map(function (c) { return c.r.act; });
      if (actos.indexOf('A') >= 0 && actos.indexOf('B') >= 0) { botonAbajo('A'); botonAbajo('B'); completos = completos.filter(function (c) { return c.r.act !== 'A' && c.r.act !== 'B'; }); }
      if (completos.length) { completos.forEach(function (c) { ejecutar(c.r); }); return; }
      if (actos.length) return;
    }
    ks.forEach(unaTecla);
  }
  function ejecutar(r) {
    if (r.act === 'A' || r.act === 'B') { botonAbajo(r.act); return; }
    if (r.h) unaTeclaHueco(r.h);
    else if (r.act === 'FIN' && finDeTurno()) return;
    else accionFisica(r.act);
  }
  /** Sensor de bola perdida / fin de turno: en partida pasa el turno, en desafío cuenta un tiro fallado */
  var BOLA_PERDIDA = { id: '__perdida', nombre: 'Bola perdida', valor: 0, tipo: 'perdida' };
  function finDeTurno() {
    if (MZ() && MZ().abierta() && (pant === 'partida' || pant === 'desafio')) MZ().cerrar();
    if ((pant === 'desafio' || pant === 'partida' && motor && motor.st.fase === 'jugando') && capa && (capa.tipo === 'lista' || capa.tipo === 'menu')) { AJ.limpiar(); cerrarCapa(); if (pant === 'partida') rPartida(); }
    if (pant === 'desafio' && !capa && des) { desTiro(null); return true; }
    // Como en la app original: la bola que cae sin atinar cuenta como tiro sin puntos; al completar las bolas del turno, pasa el turno
    if (pant === 'partida' && festejando()) return true;   // celebrando a quien ganó: sigue con ACEPTAR
    if (pant === 'partida' && motor && motor.st.fase === 'jugando' && (!capa || capa.tipo === 'ruleta')) { bola(BOLA_PERDIDA); return true; }
    return false;
  }
  function unaTeclaHueco(h) {
    if (VID.activo) return;   // una bola durante el video no cuenta
    if (MZ() && MZ().abierta() && (pant === 'partida' || pant === 'desafio')) MZ().cerrar();
    if (pant === 'partida' && festejando()) return;   // celebrando a quien ganó: sigue con ACEPTAR
    if (pant === 'desafio' && des && capa && capa.tipo === 'lista') { AJ.limpiar(); cerrarCapa(); }
    if (pant === 'desafio' && !capa && des) { desTiro(h); return; }
    if (pant === 'desafio' && des && capa && capa.tipo === 'ruleta') { desEspera.push(h); return; }
    if (pant === 'partida' && !capa && motor && motor.st.fase === 'jugando') { bola(h); return; }
    if (pant === 'partida' && capa && capa.tipo === 'ruleta') { bolasEnEspera.push(h); return; }
    // Si la bola entra con el menú del operador abierto, igual cuenta: se cierra el menú y se suma a quien lanzó
    if (pant === 'partida' && capa && (capa.tipo === 'menu' || capa.tipo === 'lista') && motor && motor.st.fase === 'jugando') { AJ.limpiar(); cerrarCapa(); rPartida(); bola(h); return; }
    if (pant === 'inicio') aviso(h.nombre + ' (' + h.valor + ') · ' + T.presiona);
  }
  function unaTecla(k) {
    var corto = k.replace('KEYCODE_', '');
    var r = buscarAsignado(k);
    if (r && r.h) { unaTeclaHueco(r.h); return; }
    var act = r && r.act;
    if (act === 'FIN' && finDeTurno()) return;
    if (act === 'A' || act === 'B') { botonAbajo(act); return; }
    if (act) { accionFisica(act); return; }
    // Letra de un botón que llegó sola (la L ya estaba apretada): es ese botón
    var lb = letraDeBoton(k); if (lb) { botonAbajo(lb); return; }
    if (NAV[corto]) { accion(NAV[corto]); return; }
    // L, Z, H… sueltas son parte de un hueco o botón: no se avisa nada
    if (esParteDeAlgo(k)) return;
    aviso('Tecla ' + corto + ' sin asignar · calíbrala en el menú del operador o desde el celular');
  }
  // ------------------------------------------------------------ los dos botones de la máquina: CAMBIAR (A) y ACEPTAR (B)
  // Cada pulsación es UNA acción, aunque la máquina repita la tecla mientras se mantiene (si no, el menú se abre y se cierra solo).
  // Mantener los dos 2 s: vuelve al inicio. En el inicio, mantenerlos 6 s: menú del operador.
  var diagLog = [];
  function diag(t) { diagLog.push(Math.round(performance.now()) + ' ' + t); if (diagLog.length > 80) diagLog.shift(); }
  var conArriba = (function () { try { return localStorage.getItem('blTeclaArriba') === '1'; } catch (e) { return false; } })();
  var BT = { A: null, B: null }, dobleIni = 0, dobleHecho = '', dobleIv = null;
  var ESPERA_OTRO_MS = 90, SUELTA_MS = 130, SIN_EVENTOS_MS = 700;
  function actDeTecla(nombre) { var r = buscarAsignado(nombre); return r && r.act && (r.act === 'A' || r.act === 'B') ? r.act : null; }
  /** Letra propia de un botón (Y de L+Y, U de L+U): no la usa el otro botón ni ningún hueco */
  function letraDeBoton(nombre) {
    var deA = cfg.teclas.A.some(function (x) { return norm(x).split('+').indexOf(nombre) >= 0; });
    var deB = cfg.teclas.B.some(function (x) { return norm(x).split('+').indexOf(nombre) >= 0; });
    if (deA === deB) return null;
    var enHueco = cfg.tablero.some(function (h) { return norm(h.tecla).split('+').indexOf(nombre) >= 0; });
    return enHueco ? null : (deA ? 'A' : 'B');
  }
  function esParteDeAlgo(k) {
    if (cfg.tablero.some(function (h) { return norm(h.tecla).split('+').indexOf(k) >= 0; })) return true;
    return Object.keys(cfg.teclas).some(function (a) { return cfg.teclas[a].some(function (x) { return norm(x).split('+').indexOf(k) >= 0; }); });
  }
  function bloqueado() { return (capa && capa.tipo === 'calibrar') || aprendiendo; }
  function botonAbajo(act) {
    diag('abajo ' + act + (BT[act] ? ' (repite)' : ''));
    if (bloqueado()) { accionFisica(act); return; }
    var s = BT[act];
    // Si el botón ya se soltó antes de reconocer el combo (toque rápido), la pulsación ya terminó
    var suelto = conArriba && !botonApretado(act);
    if (s) { s.arriba = suelto; programarFinBoton(act); return; }   // la máquina repite la tecla: sigue siendo la misma pulsación
    Sonido.boton(act);
    s = BT[act] = { ini: Date.now(), arriba: suelto, finT: null, actT: null };
    programarFinBoton(act);
    if (BT[act === 'A' ? 'B' : 'A']) { empezarDoble(); return; }
    // CAMBIAR que solo mueve la selección: de una. Si resulta que eran los dos botones, se devuelve
    if (act === 'A' && soloMueve()) { diag('accion A'); s.volver = pant + (capa ? capa.tipo : ''); Sonido.sinEfectoMenu(function () { accionFisica('A'); }); return; }
    // Se espera un instante por si llega el otro botón (los dos juntos no hacen la acción de ninguno)
    s.hacer = function () { clearTimeout(s.actT); s.hacer = null; if (!dobleIni) { diag('accion ' + act); Sonido.sinEfectoMenu(function () { accionFisica(act); }); } };
    s.actT = setTimeout(s.hacer, esperaOtro(act));
  }
  function soloMueve() { if (MZ() && MZ().abierta()) return true; return capa ? capa.tipo === 'menu' || capa.tipo === 'nombre' || capa.tipo === 'lista' : (pant === 'config' || pant === 'elegir' || pant === 'operador' || pant === 'foto'); }
  /** Donde equivocarse cuesta (pasar el turno, salir del inicio) se da más tiempo a que llegue el otro botón */
  function esperaOtro(act) { return !capa && ((act === 'B' && pant === 'partida') || pant === 'inicio') ? 140 : ESPERA_OTRO_MS; }
  var teclasAbajo = {};
  function botonApretado(act) { return Object.keys(teclasAbajo).some(function (k) { return actDeTecla(k) === act || letraDeBoton(k) === act; }); }
  function botonArriba(act) { var s = BT[act]; if (!s) return; s.arriba = true; programarFinBoton(act); }
  function programarFinBoton(act) {
    var s = BT[act]; clearTimeout(s.finT);
    if (conArriba && !s.arriba) return;   // está apretado: espera a que lo suelten
    s.finT = setTimeout(function () { terminarBoton(act); }, s.arriba ? SUELTA_MS : SIN_EVENTOS_MS);
  }
  function terminarBoton(act) {
    var s = BT[act]; if (!s) return; diag('suelto ' + act);
    clearTimeout(s.finT); BT[act] = null;
    if (s.hacer) s.hacer();   // toque muy corto: se soltó antes de terminar la espera, igual cuenta
    if (dobleIni) {
      var toqueDoble = !dobleHecho && Date.now() - dobleIni < TOQUE_DOBLE_MS;
      dobleIni = 0; clearInterval(dobleIv); avisoDoble('');
      // Los dos botones son para salir al inicio (sostenidos). La música se abre desde los menús; un toque corto solo la cierra
      if (toqueDoble && !VID.activo) {
        dobleHecho = 'toque';
        if (MZ() && MZ().abierta()) { MZ().accion('ATRAS'); Sonido.efecto('menu'); }
        else if (capa && capa.tipo === 'nombre') accNombre('ATRAS');
        else if (AJ.abierto() && (pant === 'operador' || capa && capa.tipo === 'lista')) { AJ.volver(); Sonido.efecto('menu'); }
        else if (pant !== 'inicio') aviso('Sostén los dos botones para volver al inicio', 2500);
      }
    }
    if (!BT.A && !BT.B) dobleHecho = '';
  }
  var TOQUE_DOBLE_MS = 900;
  function empezarDoble() {
    ['A', 'B'].forEach(function (k) { if (BT[k]) { clearTimeout(BT[k].actT); BT[k].hacer = null; } });
    ['A', 'B'].forEach(function (k) {
      var s = BT[k]; if (!s || !s.volver) return;
      if (s.volver === pant + (capa ? capa.tipo : '') && Date.now() - s.ini < 500) accion('ARRIBA');
      s.volver = '';
    });
    if (dobleHecho) return;
    dobleIni = Date.now(); clearInterval(dobleIv);
    avisoDoble(pant === 'inicio' ? 'Mantén los dos botones: menú del operador' : 'Mantén los dos botones: volver al inicio');
    dobleIv = setInterval(function () {
      if (!BT.A || !BT.B || !dobleIni) { clearInterval(dobleIv); return; }
      var t = Date.now() - dobleIni;
      if (pant !== 'inicio' && t >= 1500 && !dobleHecho) { dobleHecho = 'inicio'; salirAlInicio(); avisoDoble(''); aviso('Volviste al inicio', 2500); Sonido.efecto('menu'); }
      else if (pant === 'inicio' && t >= 6000 && dobleHecho !== 'operador') { dobleHecho = 'operador'; clearInterval(dobleIv); avisoDoble(''); ir('operador'); Sonido.efecto('menu'); }
      else if (!dobleHecho || dobleHecho === 'inicio') {
        var meta = pant === 'inicio' ? 6000 : 1500, falta = Math.max(0, Math.ceil((meta - t) / 1000));
        avisoDoble((pant === 'inicio' ? 'Menú del operador en ' : 'Volviendo al inicio en ') + falta + ' s · mantén los dos botones', t / meta);
      }
    }, 100);
  }
  /** Aviso con barra de progreso mientras se mantienen los dos botones */
  function avisoDoble(txt, frac) {
    var el = $('avisoDoble');
    if (!el) { el = document.createElement('div'); el.id = 'avisoDoble'; el.className = 'aviso-doble oculto'; el.innerHTML = '<span></span><i><b></b></i>'; document.body.appendChild(el); }
    if (!txt) { el.classList.add('oculto'); return; }
    el.querySelector('span').textContent = txt;
    el.querySelector('b').style.width = Math.round(Math.min(1, frac || 0) * 100) + '%';
    el.classList.remove('oculto');
  }
  function teclaArriba(nombre) {
    delete teclasAbajo[nombre];
    if (!conArriba) { conArriba = true; try { localStorage.setItem('blTeclaArriba', '1'); } catch (e) { } }
    var act = actDeTecla(nombre) || letraDeBoton(nombre);
    if (act) botonArriba(act);
  }
  function salirAlInicio() {
    if (MZ() && MZ().abierta()) MZ().cerrar();
    clearInterval(desReloj); relojEncima(null); des = null; motor = null; cerrarCapa(); ir('inicio');
  }
  /** ACEPTAR hace lo que corresponde en cada pantalla; CAMBIAR mueve o alterna */
  function pasarTurnoBoton() {
    if (motor && motor.st.pendiente && !capa) { Sonido.callarAntes(); return; }   // que gire ya la ruleta
    if (!motor || motor.st.pendiente || motor.st.esperaContinuar) { siguienteTrasGanador(); return; }
    clearTimeout(turnoT);
    var r = motor.finTurno(); if (!r) return;
    Sonido.efecto('menu');
    resultado(r); rPartida();
  }
  function accionFisica(act) {
    // Con la música abierta los botones son solo de la música (ACEPTAR no pasa el turno ni arma la partida)
    if (MZ() && MZ().abierta()) { MZ().accion(act); return; }
    // Mientras la partida se arma, ACEPTAR la termina de armar de una (no pasa el turno)
    if (construyendo() && !capa && (pant === 'partida' || pant === 'desafio')) { terminarConstruccion(); if (act === 'B') { Sonido.saltar(); return; } }
    if (act === 'B') {
      if (capa) return accion((capa.tipo === 'ganador' && capa.fin) || capa.tipo === 'desafioFin' ? 'START' : 'B');
      // En la partida, ACEPTAR pasa al siguiente jugador (CAMBIAR abre el menú)
      if (pant === 'partida' && motor && motor.st.fase === 'jugando') { pasarTurnoBoton(); return; }
      if (pant === 'inicio' || pant === 'liga' || pant === 'partida' || pant === 'sorteo') return accion('START');
      return accion('B');
    }
    accion(act);
  }
  function accion(a) {
    // Al encender, la botonera puede mandar toques falsos: el video no se salta en su primer segundo y medio
    if (VID.activo) { if (!VID.t0 || Date.now() - VID.t0 < 1500) return; if (a === 'A' || a === 'B' || a === 'START' || a === 'ATRAS') terminarVideo(); return; }
    if (MZ() && MZ().abierta()) { MZ().accion(a); return; }
    if (capa) {
      if (capa.tipo === 'nombre') { accNombre(a); return; }
      if (capa.tipo === 'lista') { if (a !== 'A' && a !== 'ABAJO' && a !== 'ARRIBA' && Date.now() - (capa.t0 || 0) < 350) return; AJ.accion(a); return; }
      if (capa.tipo === 'menu') {
        var n = OPS_MENU().length;
        if (a === 'A' || a === 'ABAJO') { capa.sel = (capa.sel + 1) % n; dibujarMenuJuego(); }
        else if (a === 'ARRIBA') { capa.sel = (capa.sel - 1 + n) % n; dibujarMenuJuego(); }
        else if (a === 'B' || a === 'START') { if (Date.now() - (capa.t0 || 0) < 450) return; elegirMenuJuego(); }
        else if (a === 'ATRAS') { cerrarCapa(); rPartida(); }
        return;
      }
      if (capa.tipo === 'campeon') {
        // Un segundo de gracia: que nadie lo quite sin querer apenas aparece
        if (Date.now() - capa.t0 > 1200) { cerrarCapa(); Sonido.detenerTodo(); ir('inicio'); }
        return;
      }
      if (capa.tipo === 'torneoFin') {
        if ((a === 'START' || a === 'B') && Date.now() - capa.t0 > 900) { cerrarCapa(); Sonido.detenerTodo(); motor = null; if (torneo && torneo.campeon) { borrarTorneo(); ir('inicio'); } else ir('torneo'); }
        return;
      }
      if (capa.tipo === 'desafioFin') {
        if (a === 'A' || a === 'B' || a === 'IZQ' || a === 'DER') { capa.sel = 1 - capa.sel; marcarRevancha(); }
        else if (a === 'START') { var otra = capa.sel === 0; cerrarCapa(); if (otra) iniciarDesafio(des.comps); else { des = null; ir('inicio'); } }
        else if (a === 'ATRAS') { cerrarCapa(); des = null; ir('inicio'); }
        return;
      }
      if (capa.tipo === 'ganador' && !capa.fin) { if ((a === 'A' || a === 'B' || a === 'START') && Date.now() - capa.t0 > 800) seguirTrasGanador(); return; }
      if (capa.tipo === 'meta') { if ((a === 'A' || a === 'B' || a === 'START') && Date.now() - capa.t0 > 800) cerrarLlegoMeta(); return; }
      if (capa.tipo === 'ganador' && capa.fin) {
        if (a === 'A' || a === 'B' || a === 'IZQ' || a === 'DER') { capa.sel = 1 - capa.sel; marcarRevancha(); }
        else if (a === 'START') revancha(capa.sel === 0);
        else if (a === 'ATRAS') revancha(false);
        return;
      }
      if (capa.tipo === 'calibrar' && a === 'ATRAS') cancelarCalibracion();
      return;
    }
    if (pant === 'inicio') accInicio(a);
    else if (pant === 'config') accConfig(a);
    else if (pant === 'elegir') accElegir(a);
    else if (pant === 'foto') accFoto(a);
    else if (pant === 'sorteo') accSorteo(a);
    else if (pant === 'operador') AJ.accion(a);
    else if (pant === 'torneo') accTorneo(a);
    else if (pant === 'desafio') accDesafio(a);
    else if (pant === 'liga') { if (a === 'START') { ir('inicio'); accInicio('START'); } else ir('inicio'); }
    else if (pant === 'partida') {
      if (motor && motor.st.fase === 'fin') { var of = motor.st.comps.slice().sort(function (x, y) { return x.puesto - y.puesto; }); mostrarGanador((motor.st.tipo === 'liga' && of.filter(function (x) { return !x.invitado; })[0]) || of[0], true, { callado: true }); return; }
      if (a === 'A' || a === 'START' || a === 'ATRAS') abrirMenuJuego();
    }
  }


  // ============================================================ TORNEO POR LLAVES (eliminación directa)
  var torneo = null; // { jugadores, rondas: [[{a, b, g}]], jugando: {r, i}, ultimo, campeon }
  try { torneo = JSON.parse(localStorage.getItem('blTorneo') || 'null'); } catch (e) { torneo = null; }
  if (torneo && !(torneo.rondas && torneo.rondas.length)) torneo = null;
  if (torneo) torneo.jugando = null;   // se apagó en pleno partido: ese partido se juega otra vez
  function guardarTorneo() { try { localStorage.setItem('blTorneo', JSON.stringify(torneo)); } catch (e) { } }
  function borrarTorneo() { torneo = null; try { localStorage.removeItem('blTorneo'); } catch (e) { } }
  function nombreRondaTorneo(r, total) {
    var faltan = total - r;
    return faltan === 1 ? 'Final' : faltan === 2 ? 'Semifinal' : faltan === 3 ? 'Cuartos de final' : faltan === 4 ? 'Octavos de final' : 'Ronda ' + (r + 1);
  }
  function iniciarTorneo(comps) {
    // El orden ya viene sorteado (o el escogido, si el sorteo está apagado)
    var lista = comps.map(function (c) { return { id: c.id, nombre: c.nombre, av: c.miembros[0].av, jid: c.miembros[0].id }; });
    var tam = 2; while (tam < lista.length) tam *= 2;
    var byes = tam - lista.length, k = 0, rondas = [], primera = [], pasa = {};
    // Los que pasan directo quedan repartidos por el cuadro (no todos del mismo lado)
    for (var w = 0, bits = Math.round(Math.log(tam / 2) / Math.LN2); w < byes; w++) { var pos = 0; for (var bt = 0; bt < bits; bt++) if (w & (1 << bt)) pos |= 1 << (bits - 1 - bt); pasa[pos] = 1; }
    for (var i = 0; i < tam / 2; i++) {
      var a = lista[k++], b = pasa[i] ? null : lista[k++];
      primera.push({ a: a, b: b, g: b ? null : a, bye: !b });
    }
    rondas.push(primera);
    for (var n = tam / 4; n >= 1; n /= 2) { var r = []; for (var j = 0; j < n; j++) r.push({ a: null, b: null, g: null }); rondas.push(r); }
    torneo = { rondas: rondas, jugando: null, ultimo: null, campeon: null, creado: Date.now() };
    primera.forEach(function (m, i) { if (m.g) avanzarTorneo(0, i); });
    selT = 0; guardarTorneo(); Sonido.inicio(); ir('torneo');
  }
  function avanzarTorneo(r, i) {
    var m = torneo.rondas[r][i];
    if (r + 1 >= torneo.rondas.length) { torneo.campeon = m.g; return; }
    var sig = torneo.rondas[r + 1][Math.floor(i / 2)];
    if (i % 2 === 0) sig.a = m.g; else sig.b = m.g;
  }
  function siguientePartido() {
    if (!torneo) return null;
    for (var r = 0; r < torneo.rondas.length; r++)
      for (var i = 0; i < torneo.rondas[r].length; i++) { var m = torneo.rondas[r][i]; if (m.a && m.b && !m.g) return { r: r, i: i, m: m }; }
    return null;
  }
  function jugadorTorneo(p) {
    var j = cfg.jugadores.filter(function (x) { return x.id === p.jid; })[0] || { id: p.jid, nombre: p.nombre, av: p.av };
    return { id: p.id, nombre: p.nombre, miembros: [j], invitado: false };
  }
  function jugarPartidoTorneo() {
    var s = siguientePartido(); if (!s) return;
    torneo.jugando = { r: s.r, i: s.i }; torneo.ultimo = null; guardarTorneo();
    // Quién lanza primero también es por suerte en cada partido
    var dos = [jugadorTorneo(s.m.a), jugadorTorneo(s.m.b)]; if (cfg.ajustes.sorteoSalida && suerte(2)) dos.reverse();
    // Siempre con las reglas del torneo, aunque en el celular hayan dejado escogido otro modo
    arrancar(dos, { tipoJuego: 'torneo', equipos: false, terminar: 'primero', igualarRonda: true });
  }
  function registrarGanadorTorneo(c) {
    var J = torneo && torneo.jugando; if (!J || !motor || motor.st.tipo !== 'torneo') return;
    var m = torneo.rondas[J.r][J.i], pts = {}; motor.st.comps.forEach(function (x) { pts[x.id] = x.puntos; });
    if (!m || !m.a || !m.b || pts[m.a.id] == null || pts[m.b.id] == null || (c.id !== m.a.id && c.id !== m.b.id)) { torneo.jugando = null; return; }
    m.g = m.a.id === c.id ? m.a : m.b;
    m.marcador = [pts[m.a.id], pts[m.b.id]];
    torneo.ultimo = { r: J.r, i: J.i }; torneo.jugando = null;
    avanzarTorneo(J.r, J.i); guardarTorneo();
  }
  /** Deshicieron la última bola de un partido ya terminado: vuelve a estar en juego */
  function anularGanadorTorneo() {
    var U = torneo && torneo.ultimo; if (!U || motor.st.tipo !== 'torneo') return;
    var m = torneo.rondas[U.r][U.i], sig = torneo.rondas[U.r + 1] && torneo.rondas[U.r + 1][Math.floor(U.i / 2)];
    if (sig) { if (U.i % 2 === 0) sig.a = null; else sig.b = null; }
    m.g = null; delete m.marcador; torneo.campeon = null; torneo.jugando = U; torneo.ultimo = null; guardarTorneo();
  }
  function ganadorTorneo(c, callado) {
    var el = $('capa'); el.className = 'capa velo'; el.style.background = '';
    var U = torneo.ultimo, total = torneo.rondas.length, camp = torneo.campeon;
    var m = c.miembros[0], sig = siguientePartido();
    capa = { tipo: 'torneoFin', t0: Date.now() };
    var mu = torneo.rondas[U.r][U.i], per = mu.g === mu.a || (mu.g && mu.a && mu.g.id === mu.a.id) ? mu.b : mu.a, mk = mu.marcador ? mu.marcador.slice().sort(function (x, y) { return y - x; }) : null;
    var cuerpo = '<div class="tg' + (camp ? ' camp' : '') + '"><span class="tg-foto">' + foto(m) + '</span><div class="tg-tx">' +
      '<span class="lb">' + esc(camp ? 'Campeón del torneo' : nombreRondaTorneo(U.r, total) + ' · Gana y avanza') + '</span>' +
      '<h1 class="h1 corta">' + esc(c.nombre) + '</h1>' +
      (per && mk ? '<div class="tg-mk"><b class="num">' + fmt(mk[0]) + '</b><i>a</i><b class="num per">' + fmt(mk[1]) + '</b><span class="tg-per">' + foto(cfg.jugadores.filter(function (x) { return x.id === per.jid; })[0] || { id: per.jid, av: per.av }) + '</span><span class="corta">contra ' + esc(per.nombre) + '</span></div>' : '') +
      (camp ? '' : '<div class="tg-sig"><span class="lb">Sigue</span><b class="corta">' + (sig ? esc(sig.m.a.nombre) + ' <i class="acc">vs</i> ' + esc(sig.m.b.nombre) : 'Esperando al rival') + '</b></div>') +
      '<span class="btn">' + esc(camp ? 'Terminar torneo' : 'Ver las llaves') + '</span></div></div>';
    el.innerHTML = cuerpo; el.classList.remove('oculto');
    callado = callado && !camp;   // al campeón del torneo siempre se le celebra
    if (!callado) fiesta(10000); Sonido.ganador(m, { callado: callado });
    pie([['ACEPTAR', camp ? 'Terminar torneo' : 'Ver las llaves']]); publicar();
  }
  var salirTorneoT = 0, selT = 0;
  function accTorneo(a) {
    if (!torneo) { ir('inicio'); return; }
    var abandonar = function () {
      if (Date.now() - salirTorneoT < 4000) { salirTorneoT = 0; borrarTorneo(); ir('inicio'); return; }
      salirTorneoT = Date.now(); rTorneo(); setTimeout(function () { if (pant === 'torneo' && !capa && Date.now() - salirTorneoT >= 4000) rTorneo(); }, 4100);
    };
    if (a === 'START') { if (torneo.campeon) { borrarTorneo(); ir('inicio'); } else if (selT === 1) { Sonido.efecto('menu'); selT = 0; ir('config'); } else if (selT === 2) abandonar(); else jugarPartidoTorneo(); }
    else if (a === 'B') accTorneo('START');
    else if (a === 'ATRAS') { if (!torneo.campeon) { selT = 0; ir('config'); } }
    else if (!torneo.campeon) { selT = (selT + 1) % 3; salirTorneoT = 0; Sonido.efecto('menu'); rTorneo(); }
  }
  function perfilTorneo(p) { return cfg.jugadores.filter(function (x) { return x.id === p.jid; })[0] || { id: p.jid, nombre: p.nombre, av: p.av }; }
  /** Cuántos partidos tiene el torneo y cuántos van */
  function cuentaTorneo() {
    var h = 0, t = 0; torneo.rondas.forEach(function (r) { r.forEach(function (m) { if (m.bye) return; t++; if (m.g) h++; }); });
    return { hechos: h, todos: t };
  }
  /** Dibuja las llaves. sig: el partido resaltado. puntos: {id: puntos} para verlo en vivo. mini: la versión pequeña de la partida */
  function cuadroTorneo(sig, puntos, mini) {
    var total = torneo.rondas.length, camp = torneo.campeon, todos = cuentaTorneo().todos;
    var cara = function (j) { return mini ? '<img src="' + esc(B.fotoJugador(cfg, j, null, total > 2).url) + '" alt="" decoding="async">' : foto(j); };
    // Llave de dos lados: cada mitad avanza hacia la final, que está en el centro. Todo se ubica con medidas, así siempre cabe
    var W = 1792, H = 656, Y0 = 42, lados = total - 1, dosT = todos === 1;
    var cw = dosT ? 900 : total === 2 ? 560 : total === 3 ? 440 : 330, g = total === 2 ? 96 : total === 3 ? 60 : 34;
    var col = lados ? Math.min(430, Math.floor((W - cw - 2 * lados * g) / (2 * lados))) : 0;
    if (lados) g = Math.floor((W - cw - 2 * lados * col) / (2 * lados + (total === 2 ? 2 : 0)));
    var borde = total === 2 ? g : 0, tit = '', tarj = '', lineas = '', letra = total >= 4 ? 17 : total === 3 ? 25 : mini ? 54 : 32;
    // El nombre siempre entero: si tiene dos palabras va en dos líneas y la letra se ajusta a la más larga
    var letraN = function (p, w) { var L = Math.max.apply(null, p.nombre.split(' ').map(function (x) { return x.length; })); return Math.max(11, Math.min(w > 600 ? 40 : w > 320 ? letra * 1.25 : letra, Math.floor((w / 2 - 14) / (L * .64)))); };
    var caraV = function (p, m, k, clase, w) {
      if (!p) return '<span class="tv-p vacio"><i class="disp">?</i></span>';
      var gana = m.g && m.g.id === p.id, pierde = m.g && !gana, pt = m.marcador ? m.marcador[k] : puntos && m === sig.m ? puntos[p.id] || 0 : null;
      return '<span class="tv-p' + (gana ? ' gana' : '') + (pierde ? ' pierde' : '') + (clase || '') + '">' + cara(perfilTorneo(p)) + '<span class="tv-n"><b style="font-size:' + letraN(p, w) + 'px">' + esc(mini ? p.nombre.split(' ')[0] : p.nombre) + '</b>' + (pt != null ? '<em data-id="' + esc(p.id) + '">' + fmt(pt) + '</em>' : '') + '</span></span>';
    };
    var tarjeta1 = function (m, x, y, w, h, esSig, fin) {
      return '<div class="tv-m' + (esSig ? ' sig' : '') + (m.g ? ' hecho' : '') + (fin ? ' fin' : '') + '" style="left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px">' + caraV(m.a, m, 0, '', w) + caraV(m.b, m, 1, '', w) + (m.a || m.b ? '<i class="tv-vs disp">VS</i>' : '') + '</div>';
    };
    var pone = function (texto, x, w) { tit += '<span class="lb tv-t" style="left:' + x + 'px;width:' + w + 'px">' + esc(texto) + '</span>'; };
    var caja = function (r, i) {   // dónde va cada partido de los lados
      var n = torneo.rondas[r].length / 2, der = i >= n, k = der ? i - n : i, alto1 = H / n, h = Math.round(Math.min(alto1 - 20, col * (total >= 4 && r === 0 ? 1.4 : 1.12), 430));
      var x = borde + r * (col + g); if (der) x = W - x - col;
      return { x: x, y: Math.round(Y0 + alto1 * (k + .5) - h / 2), w: col, h: h, cy: Y0 + alto1 * (k + .5), der: der };
    };
    var cx = (W - cw) / 2, hf = dosT ? 520 : total === 2 ? 470 : total === 3 ? 400 : 330, yf = Y0 + (H - hf) / 2 + (camp || dosT ? 0 : 38);
    torneo.rondas.slice(0, lados).forEach(function (ronda, r) {
      var nr = total >= 4 ? nombreRondaTorneo(r, total).replace(' de final', '') : nombreRondaTorneo(r, total);
      var hay = function (x) { return !x.bye; }, mit = ronda.length / 2;   // sin partidos en ese lado (pasó directo) no va el título
      if (ronda.slice(0, mit).some(hay)) pone(nr, borde + r * (col + g), col); if (ronda.slice(mit).some(hay)) pone(nr, W - borde - r * (col + g) - col, col);
      ronda.forEach(function (m, i) {
        if (m.bye) return;   // quien pasa directo aparece ya en la ronda siguiente
        var c = caja(r, i), s2 = c.der ? -1 : 1, x0 = c.der ? c.x : c.x + c.w, d = r + 1 < lados ? caja(r + 1, Math.floor(i / 2)) : null;
        var x1 = d ? (c.der ? d.x + d.w : d.x) : (c.der ? cx + cw : cx), y1 = d ? d.cy + (i % 2 ? 1 : -1) * Math.min(26, d.h / 5) : Y0 + H / 2, mx = x0 + s2 * g / 2;
        lineas += '<path class="' + (m.g ? 'ya' : '') + '" d="M' + x0 + ' ' + c.cy + ' H' + mx + ' V' + y1 + ' H' + x1 + '"/>';
        tarj += tarjeta1(m, c.x, c.y, c.w, c.h, sig && sig.r === r && sig.i === i);
      });
    });
    var F = torneo.rondas[total - 1][0];
    pone(camp ? 'Campeón' : 'Final', cx, cw);
    if (camp) { var hc = 560, wc = Math.min(cw, 440); tarj += '<div class="tv-m campeon" style="left:' + (W - wc) / 2 + 'px;top:' + (Y0 + (H - hc) / 2) + 'px;width:' + wc + 'px;height:' + hc + 'px">' + caraV(camp, {}, 0, '', wc * 2) + '<span class="tv-copa">' + ICO.trofeo + '</span></div>'; }
    else tarj += (dosT ? '' : '<span class="tv-copa sola" style="left:' + cx + 'px;width:' + cw + 'px;top:' + (yf - 112) + 'px">' + ICO.trofeo + '</span>') + tarjeta1(F, cx, yf, cw, hf, sig && sig.r === total - 1, true);
    return '<div class="tv' + (mini ? ' chica' + (total > 2 ? ' caras' : '') : '') + '" style="font-size:' + letra + 'px"><svg class="tv-l" width="' + W + '" height="' + (H + Y0) + '" viewBox="0 0 ' + W + ' ' + (H + Y0) + '" aria-hidden="true">' + lineas + '</svg>' + tit + tarj + '</div>';
  }
  /** El centro de la pantalla mientras se juega un partido: en qué va el torneo, quién gana y qué se juegan */
  function centroTorneo() {
    var J = torneo.jugando, m = torneo.rondas[J.r][J.i], total = torneo.rondas.length, n = cuentaTorneo(), sg = torneo.rondas[J.r + 1] && torneo.rondas[J.r + 1][Math.floor(J.i / 2)];
    var riv = sg && (J.i % 2 === 0 ? sg.b : sg.a), previo = sg && torneo.rondas[J.r][J.i % 2 === 0 ? J.i + 1 : J.i - 1], nr = sg ? nombreRondaTorneo(J.r + 1, total) : '';
    var pts = {}; motor.st.comps.forEach(function (c) { pts[c.id] = c.puntos; });
    var premio = !sg ? '<span class="acc">' + ICO.trofeo + '</span><span class="tm-pt"><span class="lb">Quien gane</span><b>Es el campeón</b></span>' :
      (riv ? '<span class="tv-mini">' + foto(perfilTorneo(riv)) + '</span>' : previo && previo.a && previo.b ? '<span class="tv-mini">' + foto(perfilTorneo(previo.a)) + '</span><span class="tv-mini">' + foto(perfilTorneo(previo.b)) + '</span>' : '<span class="acc">' + ICO.trofeo + '</span>') +
      '<span class="tm-pt"><span class="lb">Quien gane va a ' + esc({ Final: 'la final', Semifinal: 'semifinal', 'Cuartos de final': 'cuartos de final' }[nr] || nr) + '</span><b>' + (riv ? 'Contra ' + esc(riv.nombre) : previo && previo.a && previo.b ? esc(previo.a.nombre) + ' o ' + esc(previo.b.nombre) : 'Rival por definir') + '</b></span>';
    return '<div class="tm card"><div class="tm-cab"><span class="disp">' + esc(nombreRondaTorneo(J.r, total)) + '</span><span class="lb">Partido ' + (n.hechos + 1) + ' de ' + n.todos + '</span></div>' +
      '<div class="tm-va" id="tmVa"></div><div class="tm-cuadro">' + cuadroTorneo({ r: J.r, i: J.i, m: m }, pts, true) + '</div><div class="tm-pre">' + premio + '</div></div>';
  }
  function vaGanando() {
    var el = $('tmVa'), st = motor && motor.st; if (!el || !st || st.comps.length < 2) return;
    var a = st.comps[0], b = st.comps[1], d = Math.abs(a.puntos - b.puntos), g = a.puntos >= b.puntos ? a : b;
    var h = st.desempate ? '<span class="lb">Desempate</span><b class="disp">' + (d ? esc(g.nombre) + ' +' + fmt(d) : 'Siguen iguales') + '</b>' :
      !a.puntos && !b.puntos ? '<b class="disp tm-vs">VS</b>' : !d ? '<span class="lb">Van</span><b class="disp">Iguales</b>' :
      '<span class="lb">Va ganando ' + esc(g.nombre) + '</span><b class="num">+' + fmt(d) + '</b>';
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
    Array.prototype.forEach.call(document.querySelectorAll('.tm-cuadro .sig em'), function (e) { var c = st.comps.filter(function (x) { return x.id === e.getAttribute('data-id'); })[0]; if (c) e.textContent = fmt(c.puntos); });
  }
  function rTorneo() {
    if (!torneo) { ir('inicio'); return; }
    var total = torneo.rondas.length, sig = siguientePartido(), camp = torneo.campeon, hechos = 0, todos = 0;
    torneo.rondas.forEach(function (r) { r.forEach(function (m) { if (m.bye) return; todos++; if (m.g) hechos++; }); });
    chips([[T.modo, nombreTipo('torneo')], ['Jugadores', todos + 1], ['Partidos', hechos + ' de ' + todos]]);
    var perfil = perfilTorneo;
    var mini = function (p) { return '<span class="tv-mini">' + foto(perfil(p)) + '</span>'; };
    var conf = Date.now() - salirTorneoT < 4000;
    var abajo = camp ? '<span class="tl-quien"><span class="lb">Torneo terminado</span><span class="disp corta" style="font-size:46px">¡' + esc(camp.nombre) + ' gana el torneo!</span></span><span class="btn tl-bt">Terminar</span>' :
      sig ? mini(sig.m.a) + mini(sig.m.b) + '<span class="tl-quien"><span class="lb">' + esc(nombreRondaTorneo(sig.r, total)) + ' · Partido ' + (hechos + 1) + ' de ' + todos + '</span><span class="tl-vs"><b class="disp corta">' + esc(sig.m.a.nombre) + '</b><i class="disp acc">vs</i><b class="disp corta">' + esc(sig.m.b.nombre) + '</b></span></span>' +
        '<span class="tl-bts"><span class="' + (selT === 0 ? 'btn' : 'btn2') + ' tl-bt">Jugar partido</span><span class="' + (selT === 1 ? 'btn' : 'btn2') + ' tl-bt chico">Volver</span><span class="' + (selT === 2 ? 'btn' : 'btn2') + ' tl-bt chico">' + (conf ? 'Otra vez para abandonar' : 'Abandonar') + '</span></span>' : '';
    $('pant').innerHTML = '<div class="tl">' + cuadroTorneo(sig) + '<div class="tl-pie card">' + abajo + '</div></div>';
    pie(camp ? [['ACEPTAR', 'Terminar']] : [['CAMBIAR', T.moverse], ['ACEPTAR', T.elegir]]);
  }
  function resumenTorneo() {
    if (!torneo) return null;
    var s = siguientePartido(), total = torneo.rondas.length, nm = function (p) { return p ? p.nombre : null; };
    return {
      rondas: torneo.rondas.map(function (r, k) { return { nombre: nombreRondaTorneo(k, total), partidos: r.map(function (m) { return { a: nm(m.a), b: nm(m.b), g: nm(m.g), bye: !!m.bye, marcador: m.marcador || null }; }) }; }),
      siguiente: s ? { a: s.m.a.nombre, b: s.m.b.nombre, ronda: nombreRondaTorneo(s.r, total) } : null,
      jugando: !!torneo.jugando, campeon: nm(torneo.campeon)
    };
  }

  // ============================================================ DESAFÍOS RÁPIDOS
  var DESAFIOS = {
    rana3: { nombre: 'Atina la rana', desc: '3 tiros por jugador: solo cuenta la rana. Gana quien atine más; si empatan, desempate.', tiros: 3, unidad: 'ranas' },
    alto5: { nombre: 'El más alto', desc: '5 tiros por jugador: gana quien sume más puntos.', tiros: 5, unidad: 'puntos' },
    reloj60: { nombre: 'Contra reloj', desc: '60 segundos por jugador para sumar todos los puntos que pueda. El reloj arranca con el primer tiro.', seg: 60, unidad: 'puntos' }
  };
  var des = null, desReloj = null;
  /** El desafío en juego con los tiros o segundos elegidos en la configuración */
  function parametrosDesafio() {
    var base = DESAFIOS[des ? des.modo : cfg.ajustes.desafio] || DESAFIOS.alto5, D = {};
    Object.keys(base).forEach(function (k) { D[k] = base[k]; });
    if (D.seg) { D.seg = segDesafio(); D.desc = D.seg + ' segundos por jugador para sumar todos los puntos que pueda. El reloj arranca con el primer tiro.'; }
    else { D.tiros = tirosDesafio(); D.desc = D.tiros + ' tiros por jugador: ' + (base.unidad === 'ranas' ? 'solo cuenta la rana. Gana quien atine más; si empatan, desempate.' : 'gana quien sume más puntos.'); }
    return D;
  }
  /** Los récords se guardan aparte según los tiros o segundos (no se compara 3 tiros con 10) */
  function claveRecord(modo) {
    var base = DESAFIOS[modo] || DESAFIOS.alto5, n = base.seg ? segDesafio() : tirosDesafio(), def = base.seg || base.tiros;
    return n === def ? modo : modo + '_' + n;
  }
  function tirosDesafio() { var v = Number(cfg.ajustes.desafioTiros); return v > 0 ? v : (DESAFIOS[cfg.ajustes.desafio] || DESAFIOS.alto5).tiros || 5; }
  function segDesafio() { var v = Number(cfg.ajustes.desafioSeg); return v > 0 ? v : 60; }
  function iniciarDesafio(comps) {
    var modo = DESAFIOS[cfg.ajustes.desafio] ? cfg.ajustes.desafio : 'alto5';
    des = { modo: modo, comps: comps, ronda: 1, lista: comps.map(function (c) { return { c: c, j: c.miembros[0], tiros: [], total: 0, ranas: 0, fin: false, t0: 0, nivel: 0, fuera: false, primera: null }; }), i: 0 };
    detenerAtraccion();
    conTransicion(function () { if (!des) return; construirPartida(Sonido.inicio()); ir('desafio'); darTurno(des.lista[0].c, des.lista[0].j, 1); });
  }
  function valorDesafio(p) { return des.modo === 'rana3' ? p.ranas : p.total; }
  /**
   * Posiciones: primero quien sigue en el desempate (nivel), luego el valor del reto y, en "Atina la rana", los puntos.
   * Quien quedó por fuera en un desempate conserva su puesto con el resultado de la ronda en que salió.
   */
  function ordenDesafio() {
    return des.lista.slice().sort(function (a, b) { return b.nivel - a.nivel || valorDesafio(b) - valorDesafio(a); });
  }
  /** ¿Empatan en todo lo que decide el reto? (en "Atina la rana" desempatan los puntos) */
  function empatanDesafio(a, b) { return valorDesafio(a) === valorDesafio(b); }
  /**
   * Un tiro del desafío. Cada reto solo reacciona a lo que cuenta en él:
   *   Atina la rana: solo la rana suma (y celebra); otro hueco gasta el tiro en silencio, sin puntos ni anuncio.
   *   El más alto / Contra reloj: suman los puntos; la rana del fondo gira su ruleta y suma lo que salga.
   */
  var desEspera = [];
  function desTiro(h) {
    if (!des) return;
    var D = parametrosDesafio(), p = des.lista[des.i];
    // Ya terminó y todavía suena su celebración: la bola nueva es del siguiente
    if (p && p.fin && !des.espera && !capa) { desSiguiente(p); if (!des || capa) return; p = des.lista[des.i]; }
    if (!p || p.fin) return;
    if (D.seg && !p.t0) { if (!h) return; p.t0 = Date.now(); relojDesafio(); }
    var ct = $('c-turno'); if (ct) ct.className = '';
    if (des.modo === 'rana3') {
      var esRana = !!h && h.tipo === 'rana';
      p.tiros.push(esRana ? 1 : 0);
      if (esRana) { p.ranas++; etiqueta(T.rana, p.ranas + (p.ranas === 1 ? ' rana' : ' ranas'), p.j.nombre); Sonido.evento('cel_rana', { nombre: p.j.nombre }); confeti(2600); }
      else if (!h) { etiqueta('Bola perdida', '+0', p.j.nombre); Sonido.perdida(p.j); }
      // otro hueco: no cuenta, no se anuncia
    } else if (h && h.tipo === 'ruleta') {
      // Rana del fondo: gira la ruleta y el premio se suma a este tiro
      var k = p.tiros.length; p.tiros.push(0);
      mostrarRuleta({ tipo: 'fondo', comp: { nombre: p.j.nombre, puntos: p.total, miembros: [p.j], mi: 0 }, valores: (cfg.ajustes.valoresFondo || [250, 300, 350, 400, 450, 500, 550, 600]).slice(),
        alResolver: function (v) { if (!des || des.lista.indexOf(p) < 0) return; p.tiros[k] = v; p.total += v; rDesafio(); terminarSiCompleto(p); var q = desEspera.splice(0); q.forEach(function (x) { desTiro(x); }); } });
      rDesafio(); return;
    } else {
      var v = h ? Number(h.valor) || 0 : 0;
      p.tiros.push(v); p.total += v; if (h && h.tipo === 'rana') p.ranas++;
      if (h) { var cel = Sonido.tiro(h, p.j); etiqueta(h.tipo === 'rana' ? T.rana : '', '+' + fmt(v), p.j.nombre); if (cel) confeti(h.tipo === 'rana' ? 2600 : 1200); }
      else { etiqueta('Bola perdida', '+0', p.j.nombre); Sonido.perdida(p.j); }
    }
    terminarSiCompleto(p);
    rDesafio();
  }
  function terminarSiCompleto(p) {
    var D = parametrosDesafio();
    if (D.tiros && p.tiros.length >= D.tiros && !p.fin && !(capa && capa.tipo === 'ruleta')) desTerminarJugador();
  }
  /** Si algo tapa la pantalla del desafío (la ruleta, un menú), el tiempo que queda se sigue viendo encima */
  function relojEncima(r) {
    var e = $('desEncima'), ver = r != null && capa && capa.tipo !== 'desafioFin' && pant === 'desafio';
    if (!ver) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('div'); e.id = 'desEncima'; e.innerHTML = '<small>Tiempo</small><b></b>'; $('escenario').appendChild(e); }
    e.lastChild.textContent = Math.ceil(r); e.className = (r <= 10 ? 'poco' : '') + (capa.tipo === 'ruleta' ? '' : ' abajo');
  }
  function relojDesafio() {
    clearInterval(desReloj);
    desReloj = setInterval(function () {
      if (!des) { clearInterval(desReloj); relojEncima(null); return; }
      var p = des.lista[des.i], D = parametrosDesafio();
      if (!p || !p.t0 || p.fin) { clearInterval(desReloj); relojEncima(null); return; }
      var r = Math.max(0, D.seg - (Date.now() - p.t0) / 1000), el = $('desReloj');
      if (el) { el.textContent = Math.ceil(r); el.classList.toggle('poco', r <= 10); }
      relojEncima(r);
      var faltan = Math.ceil(r); if (faltan >= 1 && faltan <= 5 && p.cuenta !== faltan) { p.cuenta = faltan; Sonido.cuenta(faltan); }
      if (r <= 0) desTerminarJugador(true);
    }, 100);
  }
  /**
   * Terminó el turno de un jugador. En los retos por tiros se pasa solo. En el de tiempo (acabado = se acabó el reloj) se espera
   * a que opriman ACEPTAR: las bolas que le sobraron y sigan cayendo no se le suman a nadie.
   */
  function desTerminarJugador(acabado) {
    if (!des) return;
    if (acabado && capa && capa.tipo === 'lista') { AJ.limpiar(); cerrarCapa(); }
    var p = des.lista[des.i]; if (!p || p.fin) return;
    p.fin = true; clearInterval(desReloj); relojEncima(null);
    if (acabado) { des.espera = Date.now(); Sonido.tiempo(); rDesafio(); return; }
    rDesafio(); alCallar(1600, 16000, function () { desSiguiente(p); });
  }
  /** El que lanza después del actual (o null si ya lanzaron todos) */
  function desProximo() {
    for (var k = des.i + 1; k < des.lista.length; k++) if (!des.lista[k].fuera) return des.lista[k];
    return null;
  }
  function desSiguiente(p) {
    if (!des || des.lista[des.i] !== p || !p.fin) return;
    des.espera = 0; desEspera = [];
    var q = desProximo(); if (!q) { cerrarRondaDesafio(); return; }
    des.i = des.lista.indexOf(q); rDesafio(); darTurno(q.c, q.j, des.i + 1);
  }
  /** ACEPTAR (o el celular) cuando ya se acabó el tiempo. Medio segundo de gracia para no saltarlo con un toque que venía de antes */
  function desAceptar() {
    if (des && !des.espera && !capa && des.lista[des.i] && des.lista[des.i].fin) { desSiguiente(des.lista[des.i]); return true; }
    if (!des || !des.espera) return false;
    if (Date.now() - des.espera > 500 && !(capa && capa.tipo === 'ruleta')) desSiguiente(des.lista[des.i]);
    return true;
  }
  function rDesafio() {
    if (!des) { ir('inicio'); return; }
    var D = parametrosDesafio(), p = des.lista[des.i], orden = ordenDesafio(), rec = ((cfg.records || {})[claveRecord(des.modo)] || [])[0];
    chips([[T.modo, 'Desafío'], ['Reto', D.nombre]]);
    var marcas = '';
    if (D.tiros) for (var k = 0; k < D.tiros; k++) {
      var t = p.tiros[k], r3 = des.modo === 'rana3';
      marcas += '<span class="ds-t' + (t != null ? (r3 && !t ? ' fallo' : ' hecho') : '') + '">' + (t == null ? '' : r3 ? (t ? 'RANA' : '—') : fmt(t)) + '</span>';
    }
    var reloj = D.seg ? '<div class="fc"><span class="lb" style="font-size:22px">Tiempo</span><span class="num ds-reloj" id="desReloj">' + (p.t0 ? Math.max(0, Math.ceil(D.seg - (Date.now() - p.t0) / 1000)) : D.seg) + '</span>' + (p.t0 ? '' : '<span class="mu" style="font-size:28px">Arranca con el primer tiro</span>') + '</div>' : '';
    var sigue = des.espera ? desProximo() : null;
    // Tarjeta del jugador como en la partida: foto grande arriba (entera, sin cortar) y el marcador abajo
    var vivos = des.lista.filter(function (q) { return !q.fuera; }), nTurno = vivos.indexOf(p) + 1;
    var izq = '<div class="card on ds-act"><div class="' + claseFoto(p.j) + ' ds-foto">' + fotoEntera(p.j) +
      '<span class="tag ds-tag1">' + esc(D.nombre) + (des.ronda > 1 ? (des.desempate ? ' · Desempate' : ' · Ronda ' + des.ronda) : '') + '</span>' +
      '<span class="tag ds-tag2">Turno ' + nTurno + ' de ' + vivos.length + '</span></div>' +
      '<div class="ds-cu"><h1 class="h1 corta ds-nom">' + esc(p.j.nombre) + '</h1>' +
      '<div class="f" style="gap:70px;align-items:flex-start"><div class="fc"><span class="lb" style="font-size:22px">' + (des.modo === 'rana3' ? 'Ranas' : 'Puntos') + '</span><span class="num ds-val">' + fmt(valorDesafio(p)) + '</span></div>' +
      reloj + '</div>' +
      (marcas ? '<div class="f ds-tiros">' + marcas + '</div>' : '') +
      (des.espera ? '<div class="ds-sig"><b>¡Tiempo!</b><span><span class="kc">ACEPTAR</span><em>' + (sigue ? 'Sigue ' + esc(sigue.j.nombre) : 'Ver resultado') + '</em></span></div>'
        : p.fin ? '<span class="lb acc2" style="font-size:26px;margin-top:10px">Turno terminado</span>' : '') + '</div></div>';
    var hf = Math.min(116, Math.floor(640 / Math.max(1, orden.length)) - 4);
    var der = '<div class="fc ds-lado"><div class="card fc" style="padding:22px 26px"><span class="lb">Récord</span>' +
      (rec ? '<span class="disp corta" style="font-size:42px">' + esc(rec.nombre) + '</span><span class="num" style="font-size:72px">' + fmt(rec.valor) + ' <small class="mu" style="font-size:22px">' + esc(rec.valor === 1 ? D.unidad.replace(/s$/, '') : D.unidad) + '</small></span>' : '<span class="mu" style="font-size:30px">Aún no hay récord. ¡Pon el primero!</span>') + '</div>' +
      '<div class="card fc" style="padding:18px 22px;margin-top:18px;flex:1;min-height:0;overflow:hidden"><span class="lb">Posiciones</span>' +
      orden.map(function (q, k) { return '<div class="f ac ds-fila' + (q === p ? ' on' : '') + (q.fuera ? ' fuera' : '') + '" style="height:' + hf + 'px"><b class="disp acc" style="width:' + (hf > 90 ? 70 : 54) + 'px;font-size:' + Math.round(hf * (hf < 60 ? .62 : .4)) + 'px">' + (k + 1) + '</b><span class="av" style="width:' + Math.max(20, hf - 22) + 'px;height:' + Math.max(20, hf - 22) + 'px;margin-right:18px;flex:none">' + foto(q.j) + '</span><span class="fl corta" style="font-size:' + Math.round(Math.max(18, Math.min(44, hf * (hf < 60 ? .68 : .42), 225 / (q.j.nombre.length * .56)))) + 'px">' + esc(q.j.nombre) + '</span><b class="num" style="flex:none;margin-left:14px;font-size:' + Math.round(hf * (hf < 60 ? .85 : .66)) + 'px">' + (q.tiros.length || q.fin ? fmt(valorDesafio(q)) : '—') + '</b></div>'; }).join('') + '</div></div>';
    pintar('<div class="ds">' + izq + der + '</div>');
    if (!capa) pie([['CAMBIAR', 'Menú'], ['CAMBIAR + ACEPTAR', 'Sostenlos para salir']]);
    publicar();
  }
  var salirDesT = 0;
  function accDesafio(a) {
    if ((a === 'B' || a === 'START') && desAceptar()) return;
    if (a === 'A' && des) { AJ.abrir(AJ.desafio, 'capa', function () { cerrarCapa(); if (des) rDesafio(); }); return; }
    if (a === 'ATRAS') {
      if (Date.now() - salirDesT < 3000) { des = null; clearInterval(desReloj); relojEncima(null); ir('inicio'); }
      else { salirDesT = Date.now(); aviso('Presiona ATRÁS otra vez para salir del desafío'); }
    }
  }
  /**
   * Terminó la ronda: si hay un solo primero (y sumó algo) gana; si empatan arriba, desempate solo entre ellos;
   * si nadie sumó, otra ronda con todos. Así sigue hasta que alguien gane.
   */
  function cerrarRondaDesafio() {
    var vivos = des.lista.filter(function (p) { return !p.fuera; });
    vivos.forEach(function (p) { if (p.primera == null) p.primera = valorDesafio(p); });
    var orden = vivos.slice().sort(function (a, b) { return valorDesafio(b) - valorDesafio(a); });
    var top = orden[0], empatados = orden.filter(function (p) { return empatanDesafio(p, top); });
    var nadie = valorDesafio(top) <= 0;
    if (!nadie && empatados.length === 1) { finDesafio(); return; }
    var siguen = nadie ? vivos : empatados;
    des.lista.forEach(function (p) {
      if (siguen.indexOf(p) >= 0) { p.nivel++; p.tiros = []; p.total = 0; p.ranas = 0; p.fin = false; p.t0 = 0; }
      else p.fuera = true;
    });
    des.ronda++; des.desempate = !nadie;
    var nombres = siguen.map(function (p) { return p.j.nombre; });
    var texto = nadie ? 'Nadie sumó: otra ronda con todos' : '¡Empate! Desempate entre ' + (nombres.length > 3 ? nombres.length + ' jugadores' : nombres.join(' y '));
    aviso(texto, 3500); confeti(1500);
    Sonido.evento(nadie ? 'cero' : 'empate', {});
    des.i = des.lista.indexOf(siguen[0]);
    setTimeout(function () { if (!des) return; var q = des.lista[des.i]; rDesafio(); darTurno(q.c, q.j, des.i + 1); }, 2600);
    rDesafio();
  }
  /**
   * Resultados a pantalla completa: el ganador grande a la izquierda (foto, nombre y su número) y todos los puestos a la derecha,
   * con filas y números que crecen hasta llenar el espacio según cuántos jugaron.
   */
  function resultadosGrandes(o) {
    // Más de 8: dos columnas
    var F = o.filas, dosCol = F.length > 8, n = dosCol ? Math.ceil(F.length / 2) : F.length, libre = 842 - (o.extra ? 166 : 0), alto = Math.min(n < 3 ? 250 : n < 4 ? 220 : 180, Math.floor((libre + 14) / n) - 14);
    var av = alto - (alto > 110 ? 36 : 18), fn = Math.round(Math.max(32, Math.min(76, alto * .38))), fv = Math.round(Math.max(44, Math.min(150, alto * .66)));
    // El tamaño lo pone también lo más largo que haya que escribir: ni el número ni el nombre se pisan o se cortan
    var lv = Math.max.apply(null, F.map(function (x) { return String(x.valor || '').length; }).concat(1)), ln = Math.max.apply(null, F.map(function (x) { return x.nombre.length; }));
    fv = Math.min(fv, Math.floor(630 / lv));
    fn = Math.max(26, Math.min(fn, Math.floor((1072 - 68 - 112 - av - 26 - 24 - lv * fv * .62) / (ln * .6))));
    if (dosCol) { fn = 30; fv = Math.min(fv, 48); av = Math.min(av, 70); }
    // Un nombre largo achica solo su letra: se lee completo, sin puntos suspensivos
    var letra = function (x) { return dosCol ? Math.max(17, Math.min(fn, Math.floor((529 - 36 - 62 - av - 14 - 12 - lv * fv * .64) / (x.nombre.length * .57)))) : fn; };
    var tam = o.nombre.length > 13 ? 56 : o.nombre.length > 9 ? 72 : 100, tv = String(o.valor).length > 5 ? 150 : 190;
    return '<div class="rg"><div class="rg-gan card on"><div class="' + claseFoto(o.j) + ' rg-foto">' + fotoEntera(o.j) + '<span class="tag rg-t1">' + esc(o.titulo) + '</span>' + (o.record ? '<span class="tag rg-t2">¡Nuevo récord!</span>' : '') + '</div>' +
      '<div class="rg-cu"><b class="rg-nom" style="font-size:' + tam + 'px">' + esc(o.nombre) + '</b><span class="rg-val"><b class="num" style="font-size:' + tv + 'px">' + esc(o.valor) + '</b><i>' + esc(o.unidad) + '</i></span></div></div>' +
      '<div class="rg-lista' + (dosCol ? ' dos' : '') + '"' + (dosCol ? ' style="grid-template-rows:repeat(' + n + ',' + alto + 'px)"' : '') + '>' + F.map(function (x, i) {
        return '<div class="rg-f row' + (i === 0 ? ' on' : '') + (x.gris ? ' gris' : '') + '" style="height:' + alto + 'px"><b class="disp acc" style="width:' + (dosCol ? 62 : alto > 110 ? 112 : 84) + 'px;font-size:' + Math.round(fn * 1.05) + 'px">' + (x.puesto == null ? '·' : x.puesto + '°') + '</b><span class="av" style="width:' + av + 'px;height:' + av + 'px">' + foto(x.j) + '</span>' +
          '<span class="rg-n"><b style="font-size:' + letra(x) + 'px">' + esc(x.nombre) + '</b>' + (x.nota && alto >= 62 ? '<small style="font-size:' + Math.max(dosCol ? 17 : 20, Math.round(fn * .5)) + 'px">' + (x.pz ? '<span class="pz ' + x.pz + '">' + esc(x.nota) + '</span>' : esc(x.nota)) + '</small>' : '') + '</span>' +
          (x.valor ? '<b class="num" style="font-size:' + fv + 'px">' + esc(x.valor) + '</b>' : '<span class="mu" style="font-size:' + Math.round(fn * .7) + 'px">' + esc(x.texto || '') + '</span>') + '</div>';
      }).join('') + (o.extra ? (dosCol ? '<div style="grid-column:1/-1;grid-row:' + (n + 1) + '">' + o.extra + '</div>' : o.extra) : '') + '</div></div>' +
      '<div class="rg-preg"><span class="disp">' + esc(o.pregunta) + '</span><span id="revSi" class="btn">' + esc(T.si) + '</span><span id="revNo" class="btn2">' + esc(T.no) + '</span></div>';
  }
  /** Acabarlo ya, con lo que lleven (desde el celular) */
  function terminarDesafio() {
    if (pant !== 'desafio') return;
    if (!des || (capa && capa.tipo === 'desafioFin')) return;
    clearInterval(desReloj); des.espera = 0; desEspera = [];
    AJ.limpiar(); if (capa) cerrarCapa();
    Sonido.detenerTodo();
    if (des.lista.some(function (p) { return valorDesafio(p) > 0 || p.primera > 0; })) { des.lista.forEach(function (p) { p.fin = true; }); finDesafio(); return; }
    des = null; quitarCartel(); ir('inicio'); aviso('Terminado: nadie alcanzó a sumar', 3500);
  }
  function finDesafio() {
    AJ.limpiar();
    var D = parametrosDesafio(), orden = ordenDesafio(), g = orden[0];
    var recs = ((cfg.records || {})[claveRecord(des.modo)] || []).slice(), nuevo = false;
    var hoy = new Date(), fecha = hoy.getDate() + ' ' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][hoy.getMonth()];
    orden.forEach(function (q) {
      var v = q.primera != null ? q.primera : valorDesafio(q); if (v <= 0) return;
      var antes = recs[0] ? recs[0].valor : -1;
      recs.push({ nombre: q.j.nombre, valor: v, fecha: fecha });
      recs.sort(function (a, b) { return b.valor - a.valor; }); recs = recs.slice(0, 10);
      if (q === g && v > antes) nuevo = true;
    });
    guardarRecords(claveRecord(des.modo), recs); quitarCartel();
    capa = { tipo: 'desafioFin', sel: 0 };
    var el = $('capa'); el.className = 'capa velo'; el.style.background = '';
    var uni = function (v) { return v === 1 ? D.unidad.replace(/s$/, '') : D.unidad; };
    el.innerHTML = resultadosGrandes({ titulo: D.nombre, record: nuevo, j: g.j, nombre: g.j.nombre, valor: fmt(valorDesafio(g)), unidad: uni(valorDesafio(g)), pregunta: '¿Otra vez?',
      filas: orden.map(function (q, k) { return { puesto: k + 1, j: q.j, nombre: q.j.nombre, nota: q.tiros.length + (q.tiros.length === 1 ? ' tiro' : ' tiros'), valor: fmt(valorDesafio(q)) }; }) });
    el.classList.remove('oculto');
    fiesta(9000); Sonido.ganador(g.j);
    pie([['CAMBIAR', T.cambiar], ['ACEPTAR', T.confirmar]]); publicar();
  }
  function guardarRecords(modo, recs) {
    cfg.records = cfg.records || {}; cfg.records[modo] = recs;
    // Se lee la configuración más reciente antes de guardar, para no pisar cambios hechos desde el celular
    api.records(modo, recs).then(function () { }).catch(function () { setTimeout(function () { api.records(modo, recs).catch(function () { aviso('No se pudo guardar el récord'); }); }, 2000); });
  }
  function resumenDesafio() {
    if (!des) return null;
    var p = des.lista[des.i];
    return { modo: des.modo, espera: !!des.espera, sigue: des.espera && desProximo() ? desProximo().j.nombre : '', nombre: DESAFIOS[des.modo].nombre, jugador: p ? p.j.nombre : null, turno: des.i + 1, de: des.lista.length,
      posiciones: ordenDesafio().map(function (q) { return { nombre: q.j.nombre, valor: valorDesafio(q), tiros: q.tiros.length, fin: q.fin }; }) };
  }


  // ============================================================ COMANDOS DEL CELULAR
  function remoto(c) {
    switch (c.accion) {
      case 'config': cargarConfig(); break;
      case 'iniciar': cerrarCapa(); cargarConfig().then(function () { empezar(true, { orden: c.orden, sinFoto: c.sinFoto }); }); break;
      case 'campeonLiga': cargarConfig().then(function () { mostrarCampeon(c.id); }); break;
      case 'finTurno': if (pant === 'desafio' && des && !capa) { if (!desAceptar()) desTerminarJugador(); } else if (siguienteTrasGanador() || cerrarLlegoMeta()) { } else if (motor && !capa) { resultado(motor.finTurno()); rPartida(); } break;
      case 'torneoJugar': if (pant === 'torneo' || (pant === 'inicio' && torneo && !torneo.campeon)) jugarPartidoTorneo(); break;
      case 'torneoVer': if (torneo && (!motor || motor.st.fase !== 'jugando')) { cerrarCapa(); motor = null; ir('torneo'); } break;
      case 'torneoTerminar': borrarTorneo(); if (!motor || motor.st.fase !== 'jugando') { cerrarCapa(); motor = null; ir('inicio'); } else publicar(); break;
      case 'desafioTerminar': terminarDesafio(); break;
      case 'desafioSalir': if (des) { clearInterval(desReloj); relojEncima(null); des = null; quitarCartel(); Sonido.detenerTodo(); cerrarCapa(); ir('inicio'); } break;
      case 'desafioOtra': if (des && capa && capa.tipo === 'desafioFin') { cerrarCapa(); iniciarDesafio(des.comps); } break;
      case 'pasador': ponerPasador(!!c.v); if (capa && capa.tipo === 'menu') dibujarMenuJuego(); break;
      case 'deshacer': if (motor && deshacerJugada()) { firma = ''; cerrarCapa(); rPartida(); aviso(T.deshacer); } break;
      case 'ajustar': if (motor) { motor.ajustar(c.id, c.delta); hayAjuste = true; revisarAjuste(); rPartida(); } break;
      // Modo demostración (celular sin máquina): tirar una bola en un hueco o presionar un botón desde el celular
      case 'bolaDemo': { var hd = cfg && cfg.tablero.filter(function (x) { return x.id === c.id; })[0]; if (hd) unaTeclaHueco(hd); break; }
      case 'botonDemo': if (c.b === 'FIN') { if (!finDeTurno()) accionFisica('FIN'); } else if (c.b === 'A' || c.b === 'B') accionFisica(c.b); break;
      case 'menu': if (pant === 'partida' && motor && motor.st.fase === 'jugando' && !capa) abrirMenuJuego(); break;
      case 'terminar': if (motor && motor.st.fase === 'jugando') { cerrarCapa(); terminarYa(); rPartida(); } break;
      case 'revancha': if (capa && capa.tipo === 'ganador' && capa.fin) revancha(!!c.si); else if (capa && (capa.tipo === 'torneoFin' || capa.tipo === 'desafioFin')) accion(c.si && capa.tipo === 'desafioFin' ? (capa.sel = 0, 'START') : (capa.tipo === 'desafioFin' ? (capa.sel = 1, 'START') : 'START')); break;
      case 'ruleta': if (motor && !capa && motor.st.fase === 'jugando') resultado(motor.pedirRuleta(c.tipo || 'bonus', motor.actual())); break;
      case 'agregar': if (motor && motor.st.tipo !== 'torneo') { var j = cfg.jugadores.filter(function (x) { return x.id === c.id; })[0]; if (j) { motor.agregar({ id: j.id, nombre: j.nombre, miembros: [j], invitado: !!j.invitado }); firma = ''; rPartida(); } } break;
      case 'pantalla': if (!motor || motor.st.fase !== 'jugando') ir(c.nombre || 'inicio'); break;
      case 'salirPartida': motor = null; des = null; cerrarCapa(); ir('inicio'); break;
      case 'probar': Sonido.probar(c.slot, c.origen, { nombre: c.nombre || 'Jugador' }, c.paquete, c.clip); break;
      case 'callar': Sonido.detenerTodo(); break;
      case 'aprender':
        aprendiendo = c.nombre || 'hueco'; aprAcum = null; clearTimeout(aprT); aprT = setTimeout(function () { if (aprendiendo) remoto({ accion: 'aprendido' }); }, 95000);
        var el = $('capa'); el.className = 'capa'; el.style.background = 'var(--bg)';
        el.innerHTML = '<div class="fc ac jc" style="position:absolute;left:0;right:0;top:0;bottom:0"><span class="lb" style="font-size:22px">Calibrando desde el celular</span><span class="mu" style="font-size:44px;margin-top:20px">Lanza una bola o presiona:</span><h1 class="h1" style="font-size:130px;margin-top:16px">' + esc(aprendiendo) + '</h1><span class="acc2" id="aprTecla" style="font-size:44px;margin-top:30px"></span></div>';
        el.classList.remove('oculto');
        break;
      case 'aprendido': aprendiendo = null; clearTimeout(aprT); setTimeout(function () { if (!capa) { var e2 = $('capa'); e2.classList.add('oculto'); } }, c.tecla ? 900 : 0); break;
      case 'aviso': aviso(c.texto || ''); break;
    }
  }
  var nCmd = -1, aprT = null;
  // Versión web: si el panel pidió empezar justo antes de abrir esta pantalla, se empieza igual
  function pendienteWeb() {
    api.get('/api/cmds?desde=0').then(function (r) {
      // El último "iniciar" de los últimos 30 s (después pudieron llegar otros comandos, como guardar la configuración)
      var c = r.cmds.filter(function (x) { return x.accion === 'iniciar'; }).pop();
      if (c && c.t && Date.now() - c.t < 30000) setTimeout(function () { cargarConfig().then(function () { remoto(c); }); }, 1200);
    }).catch(function () { });
  }
  function sondear() {
    // Espera larga: el servidor responde apenas llega un comando del celular
    api.get('/api/cmds?desde=' + nCmd + (nCmd >= 0 ? '&esperar=15000' : '')).then(function (r) {
      var primera = nCmd < 0; nCmd = r.n;
      if (primera && B.WEB) pendienteWeb();
      if (!primera) r.cmds.forEach(function (c) { try { remoto(c); } catch (e) { console.error(e); } });
      setTimeout(sondear, 20);
    }).catch(function () { setTimeout(sondear, 800); });
  }

  // ------------------------------------------------------------ estado para el celular
  var pubT = null;
  // ------------------------------------------------------------ actualizaciones por internet
  var actu = { fase: '' };
  function textoActu() {
    var v = AN && AN.versionApp ? 'v' + AN.versionApp() : '';
    switch (actu.fase) {
      case 'buscando': return 'Buscando…';
      case 'disponible': return 'Instalar v' + actu.version;
      case 'al_dia': return 'Al día ' + v;
      case 'descargando': return 'Descargando ' + (actu.pct || 0) + '%';
      case 'instalando': case 'confirmar': return 'Instalando…';
      case 'permiso': return 'Falta permiso';
      case 'error': return 'Reintentar';
      default: return 'Buscar · ' + v;
    }
  }
  function alActualizar(o) {
    actu = o || { fase: '' };
    if (o.fase === 'descargando' && pant !== 'inicio') aviso('Descargando actualización ' + (o.pct || 0) + '%', 4000);
    else if (o.fase === 'instalando') aviso('Instalando la actualización…', 6000);
    else if (o.fase === 'confirmar') aviso('Confirma la instalación en la pantalla de Android', 8000);
    else if (o.fase === 'permiso') aviso('Permite "Instalar apps desconocidas" para Bolirana y vuelve a intentar', 8000);
    else if (o.fase === 'error' && pant === 'operador') aviso(o.error || 'No se pudo actualizar', 6000);
    if (pant === 'operador' || pant === 'inicio') render();
    publicar();
  }

  function publicar() {
    clearTimeout(pubT);
    pubT = setTimeout(function () {
      var st = motor && motor.st;
      api.post('/api/estado', {
        pantalla: pant, capa: capa ? capa.tipo : null, fase: st ? st.fase : 'espera', tipo: st ? st.tipo : cfg.ajustes.tipoJuego,
        actual: st ? st.actual : 0, ronda: st ? st.ronda : 0, meta: motor ? motor.meta() : cfg.ajustes.puntosMeta, bolasPorTurno: motor ? motor.bolasTurno() : cfg.ajustes.bolasPorTurno,
        turno: st ? st.turno : null, ultimo: st ? st.ultimo : null, loteria: st ? st.loteria : null, puedeDeshacer: motor ? motor.historial.length > 0 : false,
        lanzador: motor && st && st.fase === 'jugando' && !st.esperaContinuar ? motor.lanzador() : null,
        comps: st ? st.comps.map(function (c) { return { id: c.id, nombre: c.nombre, puntos: c.puntos, puesto: c.puesto, invitado: c.invitado, blanqueos: c.blanqueos }; }) : [],
        actualizacion: actu,
        torneo: resumenTorneo(),
        desafio: resumenDesafio(),
        vivo: Date.now()
      }).catch(function () { });
    }, 60);
  }

  // ------------------------------------------------------------ confeti
  /**
   * Confeti y pólvora. Nada se dibuja cuadro por cuadro: son piezas ya pintadas que solo se mueven, crecen y se apagan
   * (transform y opacity), y de eso se encarga la parte gráfica del aparato. Va a su velocidad aunque el procesador esté ocupado.
   */
  var PAPEL = ['#FCD116', '#1F5BD8', '#E0202E', '#FFFFFF', '#25D366', '#FF7A1A'];
  var CHISPAS = [['#FCD116', '#FFF6C8'], ['#4D84FF', '#CFE1FF'], ['#FF3B4C', '#FFC2C7'], ['#FFFFFF', '#FFD23F'], ['#25D366', '#D6FFE4'], ['#FF7A1A', '#FFDDAE']], estallidos = [];
  /** Las explosiones se pintan una sola vez, al arrancar: una por color y dos formas (la de afuera y la de adentro) */
  function pintarEstallidos() {
    if (estallidos.length) return;
    CHISPAS.forEach(function (c, n) {
      estallidos[n] = [];
      [[54, 62, 158, 5], [30, 22, 96, 5]].forEach(function (f, q) {
        var cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = 320; g.lineCap = 'round';
        for (var i = 0; i < f[0]; i++) {
          var a = Math.PI * 2 * (i + Math.random() * .5) / f[0], r = f[1] + Math.random() * (f[2] - f[1] - 6), largo = 16 + r * .16, x = Math.cos(a), y = Math.sin(a);
          g.strokeStyle = c[q ? 1 : i % 3 ? 0 : 1]; g.lineWidth = f[3];
          g.beginPath(); g.moveTo(160 + x * (r - largo), 160 + y * (r - largo)); g.lineTo(160 + x * r, 160 + y * r); g.stroke();
        }
        estallidos[n][q] = cv.toDataURL(); new Image().src = estallidos[n][q];
      });
    });
  }
  setTimeout(pintarEstallidos, 6000);
  function mover(e, pasos, o) { var a = e.animate(pasos, o); a.onfinish = function () { if (e.parentNode) e.parentNode.removeChild(e); }; return a; }
  /** Papelitos que caen girando durante un rato. Cada uno se usa varias veces y al final se quita solo */
  function papelitos(sitio, n, ms) {
    for (var i = 0; i < n && sitio.childElementCount < 70; i++) {
      var e = document.createElement('i'), d = 950 + Math.random() * 650, w = 24 + Math.random() * 20;
      e.className = 'papelito'; e.style.cssText = 'left:' + Math.round(Math.random() * 1900) + 'px;width:' + Math.round(w) + 'px;height:' + Math.round(w * .6) + 'px;background:' + PAPEL[i % PAPEL.length];
      sitio.appendChild(e);
      var eje = (.4 + Math.random()).toFixed(2) + ',' + (Math.random() * .8).toFixed(2) + ',1,', va = Math.round((Math.random() - .5) * 420);
      mover(e, [{ transform: 'translate3d(0,0,0) rotate3d(' + eje + '0deg)' }, { transform: 'translate3d(' + va + 'px,1190px,0) rotate3d(' + eje + (Math.random() < .5 ? -1 : 1) * Math.round(500 + Math.random() * 700) + 'deg)' }],
        { duration: d, delay: Math.random() * Math.min(900, ms * .45), iterations: Math.max(1, Math.round(ms / d)) });
    }
  }
  function confeti(ms) {
    var c = $('confeti'); papelitos(c, ligero ? 22 : 40, Math.min(ms, ligero ? 1800 : 4000));
  }
  /** Celebrar a lo grande: confeti y pólvora hasta que den ACEPTAR */
  function fiesta(ms) {
    $('confeti').innerHTML = ''; pintarEstallidos();
    var el = $('capa'), cj = document.createElement('div'), ini = Date.now(), ult = -1, flojo = ligero, nq = 0, q0 = 0; cj.className = 'polvora'; el.insertBefore(cj, el.firstChild);
    document.body.classList.add('en-fiesta');
    function revienta(x, y, t) {
      if (!cj.isConnected) return;
      var n = Math.floor(Math.random() * CHISPAS.length); if (n === ult) n = (n + 1) % CHISPAS.length; ult = n;
      for (var q = 0; q < (flojo ? 1 : 2); q++) {
        var e = document.createElement('i'), giro = Math.round(Math.random() * 360), f = t * (q ? .92 : 1), p = 'translate3d(0,', r = 'rotate(' + giro + 'deg)';
        e.className = 'estallido'; e.style.left = (x - 160) + 'px'; e.style.top = (y - 160) + 'px'; e.style.backgroundImage = 'url(' + estallidos[n][q] + ')'; cj.appendChild(e);
        mover(e, [{ transform: p + '0,0) scale(.06) ' + r, opacity: 1, easing: 'cubic-bezier(.08,.75,.3,1)' }, { transform: p + '6px,0) scale(' + (f * .94).toFixed(2) + ') ' + r, opacity: 1, offset: .5, easing: 'ease-in' }, { transform: p + '64px,0) scale(' + f.toFixed(2) + ') ' + r, opacity: 0 }],
          { duration: q ? 700 : 820 });
      }
      Sonido.polvora(Date.now() - ini < 4200 ? .28 : .6);   // mientras dicen el nombre, los truenos van por debajo de la voz
    }
    function cohete() {
      if (!cj.isConnected) { if (!document.querySelector('.polvora')) document.body.classList.remove('en-fiesta'); return; }
      var van = Date.now() - ini, x = Math.random() < .7 ? 940 + Math.random() * 860 : 120 + Math.random() * 1680, y = 130 + Math.random() * 420, t = 1.5 + Math.random() * 1.1;
      if (cj.querySelectorAll('.estallido').length < (flojo ? 5 : 14)) {
        var e = document.createElement('i'); e.className = 'cohete'; e.style.left = x + 'px'; cj.appendChild(e);
        mover(e, [{ transform: 'translate3d(0,0,0)', easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: 'translate3d(0,' + Math.round(y - 1080) + 'px,0)' }], { duration: 330 + Math.random() * 120 });
        setTimeout(function () { revienta(x, y, t); }, 360);
      }
      setTimeout(cohete, (van < 20000 ? 130 + Math.random() * 230 : van < 60000 ? 700 + Math.random() * 700 : 2600) * (flojo ? 1.7 : 1));
    }
    // Se mide mientras corre: si el aparato no alcanza, salen menos piezas a la vez, pero siempre a la misma velocidad
    requestAnimationFrame(function mide(t) {
      if (!q0) q0 = t; nq++;
      if (t - q0 < 1500) { requestAnimationFrame(mide); return; }
      if (nq * 1000 / (t - q0) < 40 && !flojo) { flojo = true; [].slice.call(cj.querySelectorAll('.papelito')).forEach(function (e, i) { if (i % 2) cj.removeChild(e); }); }
    });
    papelitos(cj, flojo ? 26 : 50, Math.max(16000, ms || 0));
    // De entrada, varias seguidas
    [[1180, 280], [1600, 300], [360, 200], [1400, 620], [980, 760], [1740, 640]].forEach(function (q, i) { setTimeout(function () { revienta(q[0], q[1], 2.3); }, 30 + i * 85); });
    setTimeout(cohete, 560);
  }
  // Modo liviano automático: si el aparato es lento, se apagan brillos y se reduce el confeti
  var ligero = false;
  function medirAparato() {
    if (ligero) return;   // ya se sabe que es lento: medirlo así daría bien y volvería a encender lo pesado
    var n = 0, t0 = performance.now();
    (function f(t) {
      n++;
      if (t - t0 < 2500) { requestAnimationFrame(f); return; }
      var fps = n * 1000 / (t - t0);
      if (fps >= 50) return;
      ligero = true; document.body.classList.add('ligero');
      try { localStorage.setItem('blLigero', '1'); } catch (e) { }   // desde el próximo encendido arranca ya así
    })(t0);
  }
  try { if (localStorage.getItem('blLigero')) { ligero = true; document.body.classList.add('ligero'); } } catch (e) { }
  setTimeout(medirAparato, 24000); setTimeout(medirAparato, 90000); setInterval(medirAparato, 600000);


  // ------------------------------------------------------------ configuración
  function aplicarTema() {
    var aj = cfg.ajustes;
    var temas = { tv: 'tema-tv', neon: 'tema-neon', taberna: 'tema-taberna' };
    ['tema-tv', 'tema-neon', 'tema-taberna'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add(temas[aj.tema] || 'tema-taberna');
    T = B.textos(aj.idioma);
    $('sala').textContent = cfg.nombreSala || 'LaNegra';
    if (AN && AN.idioma) AN.idioma(aj.idioma);
    aplicarBrillo();
  }
  /** Hasta 100% manda el brillo real de la pantalla; de ahí para arriba, con la pantalla al máximo, se aclara el dibujo */
  function aplicarBrillo() {
    var v = B.brillo(cfg.ajustes.brillo), hay = !!(AN && AN.brillo), x = Math.max(0, v - 1), f = '';
    if (hay) try { AN.brillo(Math.min(1, v)); } catch (e) { }
    if (x > 0) f = 'contrast(' + (1 - x * 0.25).toFixed(3) + ') brightness(' + (1 + x).toFixed(2) + ')';
    else if (!hay && v < 1) f = 'brightness(' + v + ')';
    var e = $('escenario'); if (e.style.filter !== f) e.style.filter = f;
  }
  function cargarConfig() {
    // Lo que se acaba de cambiar aquí se guarda primero: leer antes lo borraría
    if (guardarT) return guardarYa().then(function () { return guardarT ? new Promise(function (ok) { setTimeout(ok, 1500); }).then(cargarConfig) : cargarConfig(); });
    return api.config().then(function (c) {
      if (guardarT) return cargarConfig();
      var temaAntes = cfg.ajustes.tema;
      cfg = c; if (motor) motor.cfg = cfg;
      // Versión web: si el tablero no tiene teclas, se juega con el teclado (1…0 = huecos, F = fin de turno, C = crédito)
      if (B.WEB && !cfg.tablero.some(function (h) { return h.tecla; })) {
        var nums = '1234567890';
        cfg.tablero.forEach(function (h, i) { if (i < nums.length) h.tecla = 'KEYCODE_' + nums[i]; });
        if (!cfg.teclas.FIN.length) cfg.teclas.FIN = ['KEYCODE_F'];
        api.guardar(cfg).catch(function () { });
      }
      // Al encender, el brillo siempre arranca en 100%: lo que se subió o bajó es solo para ese rato
      if (!configLista && cfg.ajustes.brillo !== 1) { cfg.ajustes.brillo = 1; guardarCfg(); }
      Sonido.configurar(cfg); aplicarTema();
      api.paquetes().then(Sonido.paquetes).catch(function () { });
      if (temaAntes !== cfg.ajustes.tema) firma = '';
      if (!capa || capa.tipo !== 'calibrar') render();
      configLista = true;
    }, function () { return new Promise(function (ok) { setTimeout(ok, 1500); }).then(cargarConfig); });
  }
  var infoVista = '';
  /** El inicio solo se vuelve a dibujar si cambió la red: rehacerlo cada 15 s trababa la máquina un momento */
  function infoCambio() {
    var s = JSON.stringify(info), igual = s === infoVista; infoVista = s;
    if (!igual && (pant === 'inicio' || pant === 'operador')) render();
  }
  function leerInfo() {
    if (AN) {
      if (motor || des || capa) return;   // jugando no hace falta la red y preguntarla frena la pantalla
      info.ip = AN.ip ? AN.ip() : '';
      try { info.bt = AN.nombreBluetooth ? AN.nombreBluetooth() : ''; } catch (e) { }
      try { var r = AN.redPropiaInfo ? AN.redPropiaInfo() : ''; info.red = r ? JSON.parse(r) : null; } catch (e) { info.red = null; }
      infoCambio();
    } else {
      api.get('/api/info').then(function (i) { info.ip = i.ip; info.bt = i.bt || ''; infoCambio(); }).catch(function () { });
    }
  }

  // ------------------------------------------------------------ navegador (pruebas en PC)
  if (!AN) {
    document.addEventListener('keydown', function (e) {
      if (e.repeat) return; e.preventDefault();
      var k = e.key && e.key.length === 1 && /[a-z0-9]/i.test(e.key) ? e.key.toUpperCase() :
        ({ Enter: 'ENTER', Escape: 'ESCAPE', ' ': 'SPACE', ArrowUp: 'DPAD_UP', ArrowDown: 'DPAD_DOWN', ArrowLeft: 'DPAD_LEFT', ArrowRight: 'DPAD_RIGHT', Tab: 'TAB', Backspace: 'DEL' })[e.key] || String(e.code || e.key).toUpperCase();
      var nom = 'KEYCODE_' + k;
      api.post('/api/tecla', { tecla: nom }).catch(function () { });
      tecla(nom);
    });
    document.addEventListener('keyup', function (e) {
      var k2 = e.key && e.key.length === 1 && /[a-z0-9]/i.test(e.key) ? e.key.toUpperCase() : ({ Enter: 'ENTER', Escape: 'ESCAPE', ' ': 'SPACE' })[e.key];
      if (k2) teclaArriba('KEYCODE_' + k2);
    });
    document.addEventListener('click', function () { Sonido.desbloquear(); });
  }

  window.BL = { diag: function () { return diagLog.slice(); },
    tecla: tecla, teclaArriba: teclaArriba, remoto: remoto,
    vozFin: function (id) { Sonido.vozFin(id); },
    entradaInicio: entrarInicio,
    redCambio: function () { leerInfo(); },
    musica: ponerMusica,
    actualizacion: alActualizar
  };
  // La pantalla avisa que está abierta (el panel web la abre si no lo está)
  if (B.WEB) setInterval(publicar, 4000);
  // Revisa si hay versión nueva al arrancar y cada 6 horas
  if (AN && AN.actualizacionBuscar) { setTimeout(function () { AN.actualizacionBuscar(); }, 30000); setInterval(function () { if (!motor) AN.actualizacionBuscar(); }, 6 * 3600 * 1000); }
  escalar(); render(); iniciarAtraccion(); publicar();
  if (AN && AN.musica) { try { ponerMusica(JSON.parse(AN.musica() || 'null')); } catch (e) { } }
  // Las bolas quedan cargadas desde el principio, para que salgan apenas se toca Start
  setTimeout(calentarBolas, 26000);
  // Video de bienvenida al encender la máquina (una vez por arranque). Recién encendida, la máquina está ocupada abriendo
  // todo lo demás: primero se guarda el video completo en memoria y se espera a que la pantalla vaya fluida.
  // Mientras tanto se ve la pantalla de carga; el video solo sale cuando ya está abierto y andando.
  (function () {
    var t0 = Date.now(), cargado = false, portada = false, seguidos = 0, antes = 0, hecho = false, bajado = 0;
    var salir = function () { if (pant !== 'inicio' || motor) { arrancando = false; quitarCarga(); return; } verVideo('intro.mp4', entrarInicio); arrancando = false; };
    // Se abre el video en silencio y se deja quieto en el comienzo: así arranca de una y sin tirones
    var ensayar = function () {
      var v = capaVideo().querySelector('video'), listo = false, t1 = Date.now();
      var fin = function () { if (listo) return; listo = true; v.onseeked = null; v.onerror = null; diag('intro lista en ' + (Date.now() - t0) + ' ms'); salir(); };
      var volver = function () { try { v.pause(); v.onseeked = fin; v.currentTime = 0; } catch (e) { } setTimeout(fin, 700); };
      v.onerror = fin; v.muted = true; v.src = VID.datos.url; VID.abierto = VID.datos.url;
      var p = v.play(); if (p && p.catch) p.catch(fin);
      (function mirar() { if (listo) return; if (v.currentTime > 0.25) { volver(); return; } if (Date.now() - t1 > 3000) { fin(); return; } setTimeout(mirar, 40); })();
    };
    var seguir = function () {
      if (hecho) return; hecho = true; avanceCarga(1);
      if (pant !== 'inicio' || motor) { arrancando = false; quitarCarga(); return; }
      if (cfg.ajustes.videoIntro === false) { arrancando = false; entrarInicio(); return; }
      if (VID.datos) ensayar(); else salir();
    };
    var im = new Image(); im.onload = function () { var f = function () { portada = true; }; if (im.decode) im.decode().then(f, f); else f(); }; im.onerror = function () { portada = true; }; im.src = '../img/fondo-inicio-ext.jpg';
    if (cfg.ajustes.videoIntro === false) cargado = true;
    else fetch('../video/intro.mp4').then(function (r) {
      if (!r.ok) throw 0;
      var total = Number(r.headers.get('content-length')) || 4e6;
      if (!r.body || !r.body.getReader) return r.blob();
      var lee = r.body.getReader(), partes = [];
      return (function mas() { return lee.read().then(function (x) { if (x.done) return new Blob(partes, { type: 'video/mp4' }); partes.push(x.value); bajado += x.value.length; avanceCarga(0.1 + 0.75 * bajado / total); return mas(); }); })();
    }).then(function (b) { VID.datos = { archivo: 'intro.mp4', url: URL.createObjectURL(b.type === 'video/mp4' ? b : new Blob([b], { type: 'video/mp4' })) }; cargado = true; }, function () { cargado = true; });
    (function mirar(t) {
      if (hecho) return;
      var d = t - antes; antes = t; seguidos = d > 0 && d < 45 ? seguidos + 1 : 0;
      var van = Date.now() - t0;
      // Con internet lento (versión web) no se espera el video para siempre: a los 9 s se entra directo a la portada
      if (pant !== 'inicio' || (van > 900 && cargado && Sonido.introLista() && portada && configLista && seguidos >= 40) || van > 9000) { seguir(); return; }
      requestAnimationFrame(mirar);
    })(performance.now());
    setTimeout(function () { if (!hecho) seguir(); }, 12000);
  })();
  cargarConfig().then(leerInfo); leerInfo(); setInterval(leerInfo, 15000);
  try { localStorage.removeItem('blNube'); localStorage.removeItem('blNubeEstado'); } catch (e) { }
  sondear();
})();
