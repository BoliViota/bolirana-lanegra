/* Bolirana LaNegra — pantalla de la máquina */
(function () {
  'use strict';
  var B = window.BLBase, api = B.api, Motor = window.Motor;
  var AN = window.AndroidBL || null;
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
  var avisoT = null;
  function aviso(t, ms) {
    var a = $('aviso'); a.textContent = t; a.classList.remove('oculto');
    clearTimeout(avisoT); avisoT = setTimeout(function () { a.classList.add('oculto'); }, ms || 2600);
  }
  function chips(lista) { $('cabChips').innerHTML = lista.map(function (c) { return '<span class="chip">' + esc(c[0]) + (c[1] != null ? '<b>' + esc(c[1]) + '</b>' : '') + '</span>'; }).join(''); }
  function pie(keys) {
    $('pie').innerHTML = (keys || []).map(function (k) { return '<span class="k"><span class="kc">' + k[0] + '</span><span class="mu">' + esc(k[1]) + '</span></span>'; }).join('') +
      (keys && keys.length ? '<span class="cel">' + ICO.cel + esc(T.tambienCel) + (info.ip ? ' · ' + esc(info.ip) : '') + '</span>' : '');
  }
  function nombreTipo(t) { return T[t] || t; }
  function creditos() { return (cfg.contador && cfg.contador.creditos) || 0; }

  // ------------------------------------------------------------ cambio de pantalla
  function ir(p) {
    pant = p; sel = 0; capa = null; $('capa').classList.add('oculto');
    detenerAtraccion();
    if (p !== 'foto') apagarCamara();
    render();
    if (p === 'inicio') iniciarAtraccion();
    publicar();
  }
  function render() {
    $('cab').style.display = '';
    var f = { inicio: rInicio, config: rConfig, foto: rFoto, sorteo: rSorteo, partida: rPartida, operador: rOperador, liga: rLiga }[pant];
    if (f) f();
  }

  // ============================================================ INICIO
  function rInicio() {
    var aj = cfg.ajustes;
    var ch = [[T.modo, nombreTipo(aj.tipoJuego)]];
    if (actu.fase === 'disponible') ch.unshift(['Actualización disponible', 'v' + actu.version]);
    chips(ch);
    var red = info.red ? '<span style="font-size:18px" class="mu">Red de la máquina: <b style="color:var(--tx)">' + esc(info.red.ssid) + '</b> · clave <b style="color:var(--tx)">' + esc(info.red.clave) + '</b></span>' : '';
    $('pant').innerHTML = '<div id="p-inicio" class="pant">' +
      '<div class="centro"><img src="../img/logo-rana-512.png" alt="" style="width:230px;height:230px;margin-bottom:8px"><span class="lb" style="font-size:20px">Juego de bolirana profesional</span>' +
      '<h1 class="h1 grande">Bolirana</h1><div class="sub"><span class="l"></span><span class="n">' + esc(cfg.nombreSala || 'LaNegra') + '</span><span class="l"></span></div>' +
      '<span class="btn cta">' + esc(T.presiona) + '</span></div>' +
      '<div class="card conex fc mb8"><span class="lb">' + esc(T.controlCel) + '</span>' +
      '<span style="font-size:30px;font-weight:700">' + esc(info.ip ? info.ip + ':' + info.puerto : 'Sin WiFi') + '</span>' +
      (info.bt ? '<span style="font-size:18px" class="mu">Bluetooth: <b style="color:var(--tx)">' + esc(info.bt) + '</b></span>' : '') + red + '</div>' +
      '<div class="modos f">' + ['normal', 'profesional', 'campeonato', 'loteria', 'liga'].map(function (t) { return '<span class="chip' + (t === aj.tipoJuego ? ' on' : '') + '" style="font-size:20px;padding:14px 24px">' + esc(nombreTipo(t)) + '</span>'; }).join('') + '</div>' +
      '<div class="pub oculto" id="pub"></div></div>';
    pie([]);
  }
  // Pantalla de atracción: alterna inicio, tabla de la liga y publicidad
  var atrT = null, atrPaso = 0;
  function iniciarAtraccion() {
    detenerAtraccion();
    atrT = setInterval(function () {
      if (pant !== 'inicio' && pant !== 'liga') return;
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
  function accInicio(a) {
    if (a === 'B') {
      var ahora = Date.now(); toquesB = toquesB.filter(function (t) { return ahora - t < 3000; }); toquesB.push(ahora);
      if (toquesB.length >= 5) { toquesB = []; ir('operador'); return; }
    }
    if (a === 'A' || a === 'ABAJO') { ir('liga'); return; }
    if (a === 'START') {
      var aj = cfg.ajustes;
      ir('config');
    }
  }

  // ============================================================ CONFIGURACIÓN
  var BOOL = [true, false];
  function opcionesConfig() {
    var aj = cfg.ajustes, max = Math.max(2, Number(aj.maxJugadores) || 8), L = [];
    var nj = []; for (var i = 1; i <= max; i++) nj.push(i);
    var metas = []; for (var m = 300; m <= (Number(aj.puntajeMaximo) || 3000); m += 100) metas.push(m);
    if (metas.indexOf(Number(aj.puntosMeta)) < 0) metas.push(Number(aj.puntosMeta));
    L.push({ k: 'tipoJuego', t: T.tipoJuego, vals: ['normal', 'profesional', 'campeonato', 'loteria', 'liga'], lb: nombreTipo });
    L.push({ k: 'nJugadores', t: T.nJugadores, vals: nj });
    L.push({ k: 'equipos', t: T.jugEq, vals: [false, true], lb: function (v) { return v ? T.equipos : T.jugadores; } });
    if (aj.equipos) { var ne = []; for (var e = 2; e <= Math.max(2, Math.min(8, aj.nJugadores)); e++) ne.push(e); L.push({ k: 'nEquipos', t: T.nEquipos, vals: ne }); }
    L.push({ k: 'puntosMeta', t: T.puntosGanar, vals: metas.sort(function (a, b) { return a - b; }), lb: fmt });
    L.push({ k: 'foto', t: T.foto, vals: BOOL, lb: siNo });
    L.push({ k: 'monona', t: T.monona, vals: ['sin', '1rana', '2ranas', '2ranas1bot'], lb: function (v) { return { sin: T.sin, '1rana': T.r1, '2ranas': T.r2, '2ranas1bot': T.r2b }[v]; } });
    L.push({ k: 'descuento', t: T.descuento, vals: ['ninguno', 'ruleta', 'puntos', 'cero'], lb: function (v) { return T[v]; } });
    L.push({ k: 'sorteoSalida', t: T.sorteo, vals: BOOL, lb: siNo });
    L.push({ k: 'cambioAutomatico', t: T.cambioAuto, vals: BOOL, lb: siNo });
    L.push({ k: '__empezar', t: T.empezar });
    return L;
  }
  function siNo(v) { return v ? T.si : T.no; }
  function lbVal(o, v) { return o.lb ? o.lb(v) : v; }
  var DESC = {
    normal: 'Gana el primero que llega a la meta.', profesional: 'Hay que llegar exacto a la meta. Si se pasa, pierde lo del turno.',
    campeonato: 'Se juega hasta definir todos los puestos.', loteria: 'Se sortea un número: quien lo haga exacto en un turno gana la lotería.',
    liga: 'Suma puntos de liga: 1.000, 800, 600, 400 y 400 a los 5 primeros. Los invitados no suman.'
  };
  function rConfig() {
    var aj = cfg.ajustes, ops = opcionesConfig(); if (sel >= ops.length) sel = ops.length - 1;
    chips([[T.modo, nombreTipo(aj.tipoJuego)]]);
    var filas = ops.map(function (o, i) {
      if (o.k === '__empezar') return '';
      return '<div class="op row' + (i === sel ? ' on' : '') + '"><span class="t">' + esc(o.t) + '</span><span class="v"><span class="fl2">' + ICO.izq + '</span>' +
        esc(lbVal(o, aj[o.k])) + '<span class="fl2">' + ICO.der + '</span></span><span class="n">' + String(i + 1).padStart(2, '0') + '</span></div>';
    }).join('');
    var enEmp = ops[sel].k === '__empezar';
    var nComp = aj.equipos ? aj.nEquipos + ' ' + T.equipos.toLowerCase() : aj.nJugadores + ' ' + T.jugadores.toLowerCase();
    $('pant').innerHTML = '<div class="cuerpo" style="display:grid;grid-template-columns:1150px 1fr;grid-gap:48px">' +
      '<div class="menu"><div class="f jb" style="align-items:flex-end"><h1 class="h1" style="font-size:60px">' + esc(T.config) + '</h1><span class="mu" style="font-size:20px">' + (sel + 1) + ' / ' + ops.length + '</span></div>' + filas + '</div>' +
      '<div class="fc"><div class="card resumen fc" style="flex:1"><span class="lb">' + esc(T.resumen) + '</span>' +
      '<span class="disp" style="font-size:50px;line-height:1.05;margin-top:14px">' + esc(nombreTipo(aj.tipoJuego)) + ' · ' + esc(nComp) + '</span>' +
      '<div class="fila"><span class="mu">' + esc(T.meta) + '</span><b>' + fmt(aj.puntosMeta) + '</b></div>' +
      '<div class="fila"><span class="mu">' + esc(T.monona) + '</span><b>' + esc(lbVal(ops.filter(function (o) { return o.k === 'monona'; })[0], aj.monona)) + '</b></div>' +
      '<div class="fila"><span class="mu">' + esc(T.descuento) + '</span><b>' + esc(T[aj.descuento]) + '</b></div>' +
      '<div class="fila"><span class="mu">Bolas por turno</span><b>' + aj.bolasPorTurno + '</b></div>' +
      '<p class="mu" style="font-size:21px;line-height:1.5;margin-top:auto">' + esc(DESC[aj.tipoJuego] || '') + '</p></div>' +
      '<span class="btn" style="font-size:34px;padding:26px;margin-top:22px' + (enEmp ? ';outline:4px solid var(--tx);outline-offset:4px' : '') + '">' + esc(T.empezar) + '</span></div></div>';
    pie([['A', T.siguiente], ['B', T.cambiar], ['START', T.empezar]]);
  }
  var guardarT = null;
  function guardarCfg() { clearTimeout(guardarT); guardarT = setTimeout(function () { api.guardar(cfg).catch(function () { }); }, 600); }
  function cambiarOpcion(dir) {
    var ops = opcionesConfig(), o = ops[sel]; if (!o || !o.vals) return;
    var aj = cfg.ajustes, i = o.vals.indexOf(aj[o.k]);
    aj[o.k] = o.vals[(i + dir + o.vals.length) % o.vals.length];
    if (o.k === 'nJugadores' && aj.nEquipos > aj.nJugadores) aj.nEquipos = Math.max(2, aj.nJugadores);
    Sonido.efecto('menu'); guardarCfg(); render();
  }
  function accConfig(a) {
    var ops = opcionesConfig();
    if (a === 'A' || a === 'ABAJO') { sel = (sel + 1) % ops.length; render(); }
    else if (a === 'ARRIBA') { sel = (sel - 1 + ops.length) % ops.length; render(); }
    else if (a === 'B' || a === 'DER') { if (ops[sel].k === '__empezar') empezar(false); else cambiarOpcion(1); }
    else if (a === 'IZQ') cambiarOpcion(-1);
    else if (a === 'START') empezar(false);
    else if (a === 'ATRAS') ir('inicio');
  }

  // ============================================================ INICIO DE PARTIDA
  var flujo = null; // {comps, fotos:[jugadores], paso}
  function empezar(desdePanel, opc) {
    opc = opc || {};
    var aj = cfg.ajustes;
    origenPanel = !!desdePanel;
    api.contador(0, true).then(function (c) { cfg.contador = c; }).catch(function () { });
    Sonido.detenerTodo();
    var comps = opc.comps || Motor.armar(cfg, opc.orden);
    var jugadores = []; comps.forEach(function (c) { c.miembros.forEach(function (m) { jugadores.push(m); }); });
    // Foto solo a quien no tiene foto guardada en su perfil (o a todos si se pide foto nueva siempre)
    var sinFotoGuardada = jugadores.filter(function (m) { return aj.fotoSiempre || !(cfg.media && cfg.media['foto_' + m.id]); });
    flujo = { comps: comps, jugadores: jugadores, fotos: sinFotoGuardada, iFoto: 0 };
    if (aj.foto && !opc.sinFoto && sinFotoGuardada.length) ir('foto');
    else despuesDeFotos();
  }
  function despuesDeFotos() {
    apagarCamara();
    var aj = cfg.ajustes;
    if (aj.equipos) { flujo.sorteo = 'equipos'; ir('sorteo'); }
    else if (aj.sorteoSalida && flujo.comps.length > 1) { flujo.sorteo = 'salida'; ir('sorteo'); }
    else arrancar(flujo.comps);
  }
  function arrancar(comps) {
    ultimosComps = comps; detenerAtraccion();
    motor = new Motor(cfg, alEvento);
    pant = 'partida'; capa = null; $('capa').classList.add('oculto'); firma = '';
    Sonido.inicio();
    motor.nueva(comps);
    render(); publicar();
  }

  // ============================================================ FOTO (cámara de la máquina)
  var flujoCam = null, camEstado = 'vivo', capturaUrl = null, capturaBlob = null;
  function rFoto() {
    var j = flujo.fotos[flujo.iFoto]; if (!j) { despuesDeFotos(); return; }
    chips([[T.jugadores, (flujo.iFoto + 1) + ' / ' + flujo.fotos.length]]);
    var lista = flujo.fotos.map(function (x, i) {
      return '<div class="' + (i === flujo.iFoto ? 'card on' : 'card') + ' f ac" style="height:104px;padding:0 20px;margin-top:14px"><span class="av" style="width:72px;height:72px;margin-right:18px">' + foto(x) + '</span>' +
        '<span class="fc"><b style="font-size:28px">' + esc(x.nombre) + '</b><span class="mu" style="font-size:18px">' + (i < flujo.iFoto ? 'Lista' : i === flujo.iFoto ? 'Ahora' : 'Pendiente') + '</span></span></div>';
    }).join('');
    $('pant').innerHTML = '<div class="cuerpo" style="display:grid;grid-template-columns:1240px 1fr;grid-gap:48px">' +
      '<div class="fc"><div class="f jb" style="align-items:flex-end;margin-bottom:20px"><h1 class="h1" style="font-size:60px">' + esc(T.fotoJugador) + '</h1><span class="disp acc2" style="font-size:34px">' + esc(j.nombre) + '</span></div>' +
      '<div class="card" style="flex:1;overflow:hidden"><div id="camara"><div class="ovalo"></div><span class="num cuenta" id="cuenta"></span><span class="nota">La pantalla recorta el centro de la foto, nunca la aplasta</span></div></div></div>' +
      '<div class="fc"><span class="lb">' + esc(T.jugadores) + '</span>' + lista + '</div></div>';
    pie(camEstado === 'revisar' ? [['B', T.repetir], ['START', T.aceptar], ['ATRAS', T.omitir]] : [['A', T.tomarFoto], ['ATRAS', T.omitir]]);
    encenderCamara();
  }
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
      if (n > 0) { n--; setTimeout(tic, 800); return; }
      var cv = document.createElement('canvas'); var w = v.videoWidth || 1280, h = v.videoHeight || 720;
      cv.width = w; cv.height = h; var g = cv.getContext('2d'); g.translate(w, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, w, h);
      cv.toBlob(function (b) { capturaBlob = b; capturaUrl = URL.createObjectURL(b); camEstado = 'revisar'; render(); }, 'image/jpeg', 0.86);
    })();
  }
  function accFoto(a) {
    var j = flujo.fotos[flujo.iFoto];
    if (camEstado === 'vivo' && (a === 'A' || a === 'START')) tomarFoto();
    else if (camEstado === 'revisar' && (a === 'B' || a === 'A')) { camEstado = 'vivo'; capturaUrl = null; render(); }
    else if (camEstado === 'revisar' && a === 'START') {
      api.subir('foto_' + j.id, capturaBlob, 'jpg').catch(function () { aviso('No se pudo guardar la foto'); });
      camEstado = 'vivo'; capturaUrl = null; flujo.iFoto++; render();
    } else if (a === 'ATRAS') { camEstado = 'vivo'; despuesDeFotos(); }
  }

  // ============================================================ SORTEOS
  var sorteo = null;
  function rSorteo() {
    if (!sorteo || sorteo.flujo !== flujo) iniciarSorteo();
    if (flujo.sorteo === 'equipos') return rSorteoEq();
    chips([[T.jugadores, flujo.comps.length], [T.modo, nombreTipo(cfg.ajustes.tipoJuego)]]);
    var filas = sorteo.res.map(function (c, i) {
      var lista = i < sorteo.paso;
      return '<div class="row' + (i === sorteo.paso - 1 ? ' on' : '') + ' f ac" style="height:' + Math.min(90, Math.floor(760 / sorteo.res.length) - 12) + 'px;padding:0 28px;margin-top:12px;opacity:' + (lista ? 1 : .55) + '">' +
        '<span class="disp acc" style="width:110px;font-size:40px">' + (i + 1) + '</span>' +
        (lista ? '<span class="av" style="width:56px;height:56px;margin-right:18px">' + foto(c.miembros[0]) + '</span><b class="fl" style="font-size:30px">' + esc(c.nombre) + '</b><span class="disp" style="font-size:32px">N° ' + (sorteo.numeros[c.id]) + '</span>' : '<span class="fl mu" style="font-size:28px">—</span>') + '</div>';
    }).join('');
    var ult = sorteo.paso > 0 ? sorteo.res[sorteo.paso - 1] : null;
    $('pant').innerHTML = '<div class="cuerpo" style="display:grid;grid-template-columns:640px 1fr;grid-gap:56px">' +
      '<div class="fc"><h1 class="h1" style="font-size:60px;margin-bottom:24px">' + esc(T.sorteoSalida) + '</h1>' +
      '<div class="card on fc ac jc" style="flex:1"><span class="lb" style="font-size:20px">' + esc(T.sorteador) + '</span><span class="num" style="font-size:300px;line-height:.9">' + (ult ? sorteo.numeros[ult.id] : '·') + '</span>' +
      '<span class="hl" style="width:60%;height:1px;margin:18px 0"></span><span class="lb" style="font-size:20px">' + esc(T.salePuesto) + '</span><span class="disp" style="font-size:150px;line-height:.95">' + (ult ? sorteo.paso : '·') + '</span></div></div>' +
      '<div class="fc"><div class="f mu" style="padding:0 28px;font-size:16px;letter-spacing:.12em;text-transform:uppercase"><span style="width:110px">' + esc(T.puesto) + '</span><span class="fl">' + esc(T.jugadores) + '</span><span>' + esc(T.sorteador) + '</span></div>' + filas + '</div></div>';
    pie([['START', sorteo.paso >= sorteo.res.length ? T.empezar : T.sorteador]]);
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
      var res = comps.slice(); mezclar(res);
      sorteo = { flujo: flujo, res: res, paso: 0, numeros: numeros };
    }
    var total = flujo.sorteo === 'equipos' ? sorteo.jug.length : sorteo.res.length;
    (function avanzar() {
      if (!sorteo || pant !== 'sorteo') return;
      if (sorteo.paso < total) {
        if (flujo.sorteo === 'equipos') { var j = sorteo.jug[sorteo.paso]; sorteo.eqs[sorteo.paso % sorteo.eqs.length].miembros.push(j); }
        sorteo.paso++; Sonido.efecto('menu'); render(); setTimeout(avanzar, 1100);
      } else { setTimeout(function () { if (pant === 'sorteo' && sorteo && sorteo.paso >= total) terminarSorteo(); }, 3500); }
    })();
  }
  function terminarSorteo() {
    var comps = flujo.sorteo === 'equipos' ? sorteo.eqs.filter(function (q) { return q.miembros.length; }) : sorteo.res;
    if (flujo.sorteo === 'equipos' && cfg.ajustes.sorteoSalida) mezclar(comps);
    sorteo = null; arrancar(comps);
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
    pie([['START', sorteo.paso >= sorteo.jug.length ? T.empezar : T.sorteador]]);
  }
  function mezclar(a) { for (var i = a.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[k]; a[k] = t; } return a; }
  function accSorteo(a) {
    if (!sorteo) return;
    var total = flujo.sorteo === 'equipos' ? sorteo.jug.length : sorteo.res.length;
    if (a === 'START' || a === 'B') {
      if (sorteo.paso >= total) terminarSorteo();
      else {
        while (sorteo.paso < total) { if (flujo.sorteo === 'equipos') sorteo.eqs[sorteo.paso % sorteo.eqs.length].miembros.push(sorteo.jug[sorteo.paso]); sorteo.paso++; }
        render();
      }
    }
  }

  // ============================================================ PARTIDA
  var firma = '';
  function rPartida() {
    if (!motor || !motor.st) { ir('inicio'); return; }
    var st = motor.st, aj = cfg.ajustes, n = st.comps.length, dos = n <= 2, act = motor.actual();
    var ch = [[nombreTipo(st.tipo), T.meta + ' ' + fmt(motor.meta())], [T.ronda, st.ronda]];
    if (st.loteria) ch.push([T.loteriaNum, st.loteria.numero]);
    chips(ch); pie([]);
    var f = (dos ? 'duo' : 'grupo:' + act.id + ':' + act.mi) + '|' + st.comps.map(function (c) { return c.id + ':' + c.mi; }).join(',') + '|' + JSON.stringify(cfg.media);
    var cont = $('pant');
    if (f !== firma || !cont.querySelector('.duo,.grupo')) {
      firma = f;
      if (dos) cont.innerHTML = '<div class="duo' + (n === 1 ? ' uno' : '') + '">' + st.comps.map(tarjeta).join('') + '</div>' +
        '<div class="barra-inf card"><span class="lb">' + esc(T.esferas) + '</span><span class="esf" id="esf"></span><span class="hl" style="width:1px;height:36px"></span>' +
        '<span class="mu" style="font-size:20px">' + esc(T.monona) + ': <b style="color:var(--tx)" id="cMon"></b></span><span class="mu" style="font-size:20px">' + esc(T.descuento) + ': <b style="color:var(--tx)" id="cDes"></b></span>' +
        '<span class="mu" style="font-size:20px;margin-left:auto" id="cExtra"></span></div>';
      else cont.innerHTML = '<div class="grupo"><div class="f">' + tarjeta(act) + '</div><div class="lista"><div class="cabl"><span style="width:56px">Pos</span><span class="fl">' + esc(T.jugadores) + '</span><span>Puntos</span></div>' +
        st.comps.map(fila).join('') + '</div></div>';
    }
    var orden = st.comps.slice().sort(function (a, b) {
      if (a.puesto != null && b.puesto != null) return a.puesto - b.puesto;
      if (a.puesto != null) return -1; if (b.puesto != null) return 1; return b.puntos - a.puntos;
    });
    var M = motor.meta();
    Array.prototype.forEach.call(cont.querySelectorAll('.tj'), function (el) {
      var c = st.comps.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (!c) return;
      var es = c === act && st.fase === 'jugando';
      el.className = 'tj card' + (es ? ' on' : '') + (dos && !es && c.puesto == null && st.fase === 'jugando' ? ' inactivo' : '');
      el.querySelector('.badge').style.display = es ? '' : 'none';
      el.querySelector('.nom').textContent = c.nombre;
      el.querySelector('.miembro').textContent = c.miembros.length > 1 ? T.lanzando + ': ' + c.miembros[c.mi % c.miembros.length].nombre : (c.invitado ? T.invitado : '');
      var p = el.querySelector('.pts'); if (p.textContent !== fmt(c.puntos)) { p.textContent = fmt(c.puntos); p.classList.remove('salto'); void p.offsetWidth; p.classList.add('salto'); }
      el.querySelector('.bar i').style.width = Math.min(100, c.puntos / M * 100) + '%';
      el.querySelector('.faltan').innerHTML = c.puesto != null ? '' : T.faltan + ' <b style="color:var(--tx)">' + fmt(Math.max(0, M - c.puntos)) + '</b>';
      var lim = Math.max(1, Number(aj.limiteBlanqueos) || 3), bl = '';
      for (var i = 0; i < lim; i++) bl += '<i class="' + (i < c.blanqueos ? 'si' : '') + '"></i>';
      el.querySelector('.blq').innerHTML = '<span class="mu">' + esc(T.blanqueos) + '</span>' + bl;
      el.querySelector('.tur').innerHTML = es ? '<span class="mu">' + esc(T.turno) + '</span> <b class="disp acc2" style="font-size:34px">+' + fmt(st.turno.puntos) + '</b>' : '';
      var pz = el.querySelector('.puesto');
      if (c.puesto != null) { pz.style.display = ''; pz.textContent = c.puesto + '° ' + T.puesto; } else pz.style.display = 'none';
    });
    Array.prototype.forEach.call(cont.querySelectorAll('.fj'), function (el) {
      var c = st.comps.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (!c) return;
      el.className = 'fj row' + (c === act && st.fase === 'jugando' ? ' on' : '');
      el.querySelector('.pos').textContent = orden.indexOf(c) + 1;
      el.querySelector('.nm').textContent = (c.puesto === 1 ? '★ ' : '') + c.nombre + (c.invitado ? ' · ' + T.invitado : '');
      el.querySelector('.pt').textContent = fmt(c.puntos);
      el.querySelector('.bar i').style.width = Math.min(100, c.puntos / M * 100) + '%';
      el.style.order = st.comps.indexOf(c);
    });
    if (!dos) {
      var alto = Math.min(150, Math.floor((900 - 12 * n) / n)), fa = Math.max(44, alto - 26);
      Array.prototype.forEach.call(cont.querySelectorAll('.fj'), function (el) {
        el.style.height = alto + 'px';
        var a = el.querySelector('.av'); a.style.width = fa + 'px'; a.style.height = fa + 'px';
        el.querySelector('.nm').style.fontSize = Math.min(30, Math.round(alto * .3)) + 'px';
        el.querySelector('.pt').style.fontSize = Math.min(54, Math.round(alto * .45)) + 'px';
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
    return '<div class="tj card" data-id="' + esc(c.id) + '"><div class="foto">' + foto(m) + '<span class="tag badge">' + esc(T.lanzando) + '</span><span class="tag puesto" style="display:none"></span></div>' +
      '<div class="cu"><div class="f jb" style="align-items:baseline"><span class="disp nom"></span><span class="faltan mu" style="font-size:22px"></span></div><span class="miembro"></span>' +
      '<span class="num pts">0</span><div class="bar"><i></i></div><div class="pie2"><span class="blq"></span><span class="tur"></span></div></div></div>';
  }
  function fila(c) {
    var m = c.miembros[c.mi % c.miembros.length];
    return '<div class="fj row" data-id="' + esc(c.id) + '"><span class="disp pos"></span><span class="av">' + foto(m) + '</span><span class="fc fl"><span class="nm"></span><span class="bar"><i></i></span></span><span class="num pt"></span></div>';
  }

  // Guardar la ronda con reintentos: no se puede perder un resultado de la liga
  function guardarRonda(ronda, intento) {
    api.ronda(ronda).then(function () { cargarConfig(); }).catch(function () {
      if (intento < 5) setTimeout(function () { guardarRonda(ronda, intento + 1); }, 2000 * (intento + 1));
      else aviso('No se pudo guardar la ronda de la liga');
    });
  }

  // ------------------------------------------------------------ anuncio del jugador que lanza (como el original)
  var turnoT = null;
  function anunciarTurno(comp, j) {
    if (capa || !comp || !j) return;
    var el = $('c-turno');
    if (!el) { el = document.createElement('div'); el.id = 'c-turno'; $('escenario').appendChild(el); }
    var equipo = comp.miembros && comp.miembros.length > 1 ? '<span class="lb" style="font-size:26px">' + esc(comp.nombre) + '</span>' : '';
    el.innerHTML = '<div class="ct-av">' + foto(j) + '</div><div class="fc ct-tx">' + equipo + '<span class="h1 ct-nm">' + esc(j.nombre) + '</span><span class="lb ct-lz">' + esc((T.lanzando || 'Lanzando') + '…') + '</span></div>';
    el.className = 'on';
    clearTimeout(turnoT); turnoT = setTimeout(function () { el.className = ''; }, 1900);
  }

  // ------------------------------------------------------------ eventos del motor
  function alEvento(tipo, d) {
    var aj = cfg.ajustes;
    if (tipo === 'tiro') {
      var ct = $('c-turno'); if (ct) ct.className = '';
      var h = d.hueco, alto = h.valor >= Number(aj.celebrarDesde);
      var celebra = Sonido.tiro(h, d.jugador);
      var et = h.tipo === 'rana' ? T.rana : h.tipo === 'botella' ? T.botella : h.tipo === 'ranita' ? T.ranita : (alto ? T.queTiro : '');
      etiqueta(et, '+' + fmt(h.valor), d.jugador.nombre);
      if (celebra) confeti(h.tipo === 'rana' ? 2600 : 1600);
    } else if (tipo === 'turno') {
      Sonido.turno(d.jugador, motor ? motor.st.comps.indexOf(d.comp) + 1 : 1);
      anunciarTurno(d.comp, d.jugador);
    } else if (tipo === 'sepaso') {
      etiqueta(T.sePaso, '', d.comp.nombre); Sonido.evento('se_paso', { nombre: d.comp.nombre });
    } else if (tipo === 'blanqueo') {
      etiqueta(T.blanqueo, '×' + d.n, d.comp.nombre); Sonido.evento('blanqueo', { nombre: d.comp.nombre });
    } else if (tipo === 'descuento') {
      etiqueta(T.descuento, '−' + fmt(d.valor), d.comp.nombre);
    } else if (tipo === 'monona') {
      etiqueta(T.mononaT, '', d.comp.nombre); confeti(4000); Sonido.monona(d.comp);
    } else if (tipo === 'bonus') {
      etiqueta(d.tipo === 'ranitas' ? T.ruletaRanitas : T.ruletaBonus, '+' + fmt(d.valor), d.comp.nombre);
    } else if (tipo === 'loteria') {
      setTimeout(function () { etiqueta(T.loteriaNum, String(d.numero), ''); }, 600);
    } else if (tipo === 'loteriaGanada') {
      etiqueta(T.ganaLoteria, String(d.numero), d.comp.nombre); confeti(3000); Sonido.evento('loteria', { nombre: d.comp.nombre }, true);
    } else if (tipo === 'ruleta') {
      setTimeout(function () { mostrarRuleta(d); }, 900);
    } else if (tipo === 'ganador') {
      if (!d.fin) setTimeout(function () { mostrarGanador(d.comp, false); }, 700);
    } else if (tipo === 'fin') {
      if (motor.st.tipo === 'liga' && motor.st.ligaRes) {
        var hoy = new Date(), mes = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][hoy.getMonth()];
        // Pagan todos los jugadores de la liga que jugaron la ronda (aunque solo 5 sumen puntos); el invitado no paga
        var pagaron = 0; motor.st.comps.forEach(function (c) { (c.miembros || [c]).forEach(function (m) { if (!m.invitado && !c.invitado) pagaron++; }); });
        var ronda = { fecha: hoy.getDate() + ' ' + mes, resultados: motor.st.ligaRes, pagaron: pagaron, aporte: Number(cfg.liga.aporte) || 0 };
        motor.st.ligaPago = ronda;
        guardarRonda(ronda, 0);
      }
      var g = d.orden[0];
      setTimeout(function () { mostrarGanador(g, true); }, 900);
    }
    if (pant === 'partida') setTimeout(rPartida, 0);
  }
  function resultado(r) {
    if (!r) return;
    if (r.finTurno) programarFinTurno();
  }
  function programarFinTurno() {
    clearTimeout(turnoT);
    var st = motor && motor.st; if (!st) return;
    var ronda = st.ronda, act = st.actual, bolas = st.turno.bolas;
    Sonido.esperarLibre(7000).then(function () {
      turnoT = setTimeout(function () {
        if (!motor || motor.st !== st || st.actual !== act || st.ronda !== ronda || st.turno.bolas !== bolas) return;
        resultado(motor.finTurno()); render();
      }, 500);
    });
  }
  function bola(h) {
    if (!motor || motor.st.fase !== 'jugando') return;
    if (motor.st.pendiente || motor.st.esperaContinuar || (capa && capa.tipo === 'ruleta')) { bolasEnEspera.push(h); return; }
    clearTimeout(turnoT);
    resultado(motor.bola(h)); rPartida();
  }
  function soltarEspera() {
    var q = bolasEnEspera.splice(0); q.forEach(function (h) { bola(h); });
  }

  var tiroT = null;
  function etiqueta(et, va, ju) {
    var c = $('c-tiro');
    $('tiroEt').textContent = et; $('tiroEt').style.display = et ? '' : 'none';
    $('tiroVa').textContent = va; $('tiroJu').textContent = ju || '';
    c.classList.remove('oculto', 'ver'); void c.offsetWidth; c.classList.add('ver');
    clearTimeout(tiroT); tiroT = setTimeout(function () { c.classList.add('oculto'); c.classList.remove('ver'); }, 1950);
  }

  // ------------------------------------------------------------ ruleta
  function mostrarRuleta(d) {
    var vals = d.valores, n = vals.length, seg = 360 / n, R = 360, cx = 400, cy = 400;
    var tema = document.body.classList.contains('tema-tv');
    var c1 = getComputedStyle(document.body).getPropertyValue('--ac').trim(), c2 = getComputedStyle(document.body).getPropertyValue('--s2').trim();
    var oscuro = tema ? c1 : (d.tipo === 'descuento' ? '#3A1010' : '#3A1030');
    var path = '', txt = '';
    vals.forEach(function (v, i) {
      var a0 = (i * seg - 90 - seg / 2) * Math.PI / 180, a1 = ((i + 1) * seg - 90 - seg / 2) * Math.PI / 180, am = (i * seg - 90) * Math.PI / 180;
      var x0 = cx + R * Math.cos(a0), y0 = cy + R * Math.sin(a0), x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1);
      path += '<path d="M' + cx + ' ' + cy + ' L' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A' + R + ' ' + R + ' 0 0 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' Z" fill="' + (i % 2 ? c2 : oscuro) + '" stroke="#000" stroke-width="4"/>';
      var tx = cx + 250 * Math.cos(am), ty = cy + 250 * Math.sin(am), rot = i * seg; if (rot > 90 && rot < 270) rot += 180;
      txt += '<text x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) + '" transform="rotate(' + rot + ' ' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ')" text-anchor="middle" dominant-baseline="middle" fill="#fff" style="font-family:var(--fd);font-weight:var(--fw);font-style:var(--fi);font-size:' + (n > 8 ? 46 : 56) + 'px">' + (d.tipo === 'descuento' ? '−' : '') + v + '</text>';
    });
    var titulo = d.tipo === 'descuento' ? T.ruletaDescuento : d.tipo === 'ranitas' ? T.ruletaRanitas : T.ruletaBonus;
    capa = { tipo: 'ruleta', d: d };
    var el = $('capa'); el.className = 'capa velo'; el.style.background = 'var(--bg)';
    el.innerHTML = '<div class="cuerpo" style="top:120px;bottom:60px;display:grid;grid-template-columns:900px 1fr;grid-gap:72px;align-items:center">' +
      '<div class="rueda"><div class="gira" id="gira"><svg width="860" height="860" viewBox="0 0 800 800" role="img" aria-label="Ruleta"><circle cx="400" cy="400" r="392" fill="' + c2 + '" stroke="' + c1 + '" stroke-width="6"/>' + path + txt +
      '<circle cx="400" cy="400" r="70" fill="#000" stroke="' + c1 + '" stroke-width="5"/></svg></div>' +
      '<svg width="860" height="80" viewBox="0 0 800 80" style="position:absolute;left:0;top:-6px" aria-hidden="true"><path d="M372 0 L428 0 L400 64 Z" fill="var(--ac2)"/></svg></div>' +
      '<div class="fc mb24"><span class="lb" style="font-size:20px">' + esc(titulo) + '</span><h1 class="h1" style="font-size:84px">' + esc(d.comp.nombre) + '</h1>' +
      '<div class="card on f jb ac" style="padding:30px 36px"><span style="font-size:28px;font-weight:700">' + esc(T.resultado) + '</span><span class="num" id="rRes" style="font-size:110px;line-height:1">…</span></div></div></div>';
    el.classList.remove('oculto');
    var idx = Math.floor(Math.random() * n), giro = 360 * 6 + (360 - idx * seg);
    Sonido.efecto('menu');
    setTimeout(function () { var g = $('gira'); if (g) g.style.transform = 'rotate(' + giro + 'deg)'; }, 120);
    setTimeout(function () {
      var v = vals[idx]; var r = $('rRes'); if (r) r.textContent = (d.tipo === 'descuento' ? '−' : '+') + fmt(v);
      Sonido.premio(v, d.tipo === 'descuento');
      if (d.tipo !== 'descuento') confeti(1400);
      setTimeout(function () {
        el.classList.add('oculto'); el.style.background = ''; capa = null;
        resultado(motor.resolverRuleta(v)); rPartida(); soltarEspera();
      }, 2200);
    }, 4500);
  }

  // ------------------------------------------------------------ ganador / revancha
  function mostrarGanador(c, fin) {
    var m = c.miembros[0], st = motor.st;
    capa = { tipo: 'ganador', fin: fin, sel: 0 };
    var el = $('capa'); el.className = 'capa velo';
    var cuerpo = '<div class="fc ac" style="position:absolute;left:0;right:0;top:46px"><span class="acc">' + ICO.trofeo + '</span><span class="lb" style="font-size:22px;margin-top:6px">' + esc(fin ? T.chicoTerminado : c.puesto + '° ' + T.puesto) + '</span>' +
      '<h1 class="h1 corta" style="font-size:' + (c.nombre.length > 12 ? 92 : 124) + 'px;margin-top:8px">' + esc(c.nombre) + '</h1><span class="num" style="font-size:54px;margin-top:6px">' + fmt(c.puntos) + ' puntos</span></div>';
    if (fin) {
      var orden = st.comps.slice().sort(function (a, b) { return a.puesto - b.puesto; });
      if (st.tipo === 'liga') {
        // Diseño en columna (flex): encabezado, tabla + pozo, revancha. Nada usa posiciones fijas que puedan pisarse.
        var P = cfg.liga.puntos || [], k = 0;
        var lista = [], sum = 0;
        orden.forEach(function (x) { if (sum < P.length && lista.length < 7) { lista.push(x); if (!x.invitado) sum++; } });
        var fila = Math.max(48, Math.min(62, Math.floor(470 / Math.max(1, lista.length)) - 8));
        var pg = st.ligaPago, pozo = B.pozoLiga(cfg.liga).total + (pg && !cfg.liga.rondas.some(function (r) { return r.resultados && r.resultados.join() === pg.resultados.join() && r.fecha === pg.fecha; }) ? pg.pagaron * pg.aporte : 0);
        cuerpo = '<div class="fc ac" style="position:absolute;left:60px;right:60px;top:36px;bottom:70px;gap:26px">' +
          '<div class="fc ac" style="flex:none;max-width:100%"><span class="acc">' + ICO.trofeo + '</span><span class="lb" style="font-size:22px;margin-top:6px">' + esc(T.chicoTerminado) + '</span>' +
          '<h1 class="h1 corta" style="font-size:' + (c.nombre.length > 12 ? 72 : 96) + 'px;margin-top:6px">' + esc(c.nombre) + '</h1><span class="num" style="font-size:40px;margin-top:4px">' + fmt(c.puntos) + ' puntos</span></div>' +
          '<div class="f" style="flex:1;min-height:0;gap:40px;align-items:flex-start;justify-content:center;width:100%">' +
          '<div class="ligares" style="width:1000px;flex:none">' + lista.map(function (x, i) {
            var pts = x.invitado ? T.noSuma : (k < P.length ? '+' + fmt(P[k++]) : '—');
            return '<div class="fr row' + (i === 0 ? ' on' : '') + '" style="height:' + fila + 'px;margin-bottom:8px"><b class="disp acc" style="width:80px;font-size:30px;flex:none">' + x.puesto + '°</b><span class="av" style="width:' + (fila - 16) + 'px;height:' + (fila - 16) + 'px;margin-right:16px;flex:none">' + foto(x.miembros[0]) + '</span><b class="fl corta">' + esc(x.nombre) + (x.invitado ? ' <span class="mu" style="font-size:18px">· ' + esc(T.invitado) + '</span>' : '') + '</b><b class="num" style="font-size:32px;flex:none;margin-left:20px">' + esc(pts) + '</b></div>';
          }).join('') + '</div>' +
          (pg && pg.aporte ? '<div class="card on fc" style="width:360px;flex:none;padding:24px 28px"><span class="lb">Pozo de la liga</span><span class="num" style="font-size:60px;line-height:1.1">' + B.pesos(pozo) + '</span><span class="mu" style="font-size:20px;margin-top:10px">Esta ronda: ' + pg.pagaron + ' × ' + B.pesos(pg.aporte) + '</span><b style="font-size:26px;margin-top:4px">+' + B.pesos(pg.pagaron * pg.aporte) + '</b></div>' : '') +
          '</div>' +
          '<div class="f ac jc" style="flex:none"><span class="disp" style="font-size:44px;margin-right:28px">' + esc(T.revancha) + '</span>' +
          '<span id="revSi" class="btn" style="font-size:30px;padding:18px 70px;margin-right:24px">' + esc(T.si) + '</span><span id="revNo" class="btn2" style="font-size:30px;padding:18px 70px">' + esc(T.no) + '</span></div></div>';
        el.innerHTML = cuerpo; el.classList.remove('oculto');
        confeti(9000); Sonido.ganador(m);
        pie([['B', T.cambiar], ['START', T.confirmar]]); publicar();
        return;
      } else {
        var pod = [orden[1], orden[0], orden[2]].filter(Boolean);
        cuerpo += '<div class="podio" style="position:absolute;left:0;right:0;top:440px">' + pod.map(function (x) {
          var alto = x.puesto === 1 ? 360 : x.puesto === 2 ? 300 : 260;
          return '<div class="pd card' + (x.puesto === 1 ? ' on' : '') + '" style="height:' + alto + 'px"><span class="av" style="width:110px;height:110px">' + foto(x.miembros[0]) + '</span><span class="disp acc" style="font-size:44px">' + x.puesto + '°</span><b style="font-size:32px">' + esc(x.nombre) + '</b><span class="mu" style="font-size:22px">' + fmt(x.puntos) + ' pts</span></div>';
        }).join('') + '</div>';
        var ult = orden[orden.length - 1];
        if (orden.length > 3 && ult.perdio) cuerpo += '<span class="mu" style="position:absolute;right:64px;top:60px;font-size:22px">' + esc(T.perdiste) + ': ' + esc(ult.nombre) + '</span>';
      }
      cuerpo += '<div class="f ac jc" style="position:absolute;left:0;right:0;bottom:110px"><span class="disp" style="font-size:48px;margin-right:28px">' + esc(T.revancha) + '</span>' +
        '<span id="revSi" class="btn" style="font-size:30px;padding:20px 70px;margin-right:24px">' + esc(T.si) + '</span><span id="revNo" class="btn2" style="font-size:30px;padding:20px 70px">' + esc(T.no) + '</span></div>';
    } else {
      cuerpo = cuerpo.replace('top:46px', 'top:200px') + '<div class="f jc" style="position:absolute;left:0;right:0;top:640px"><span class="av" style="width:220px;height:220px;border:6px solid var(--ac)">' + foto(m) + '</span></div>';
      setTimeout(function () { if (capa && capa.tipo === 'ganador' && !capa.fin) { cerrarCapa(); resultado(motor.continuar()); rPartida(); soltarEspera(); } }, 6500);
    }
    el.innerHTML = cuerpo; el.classList.remove('oculto');
    confeti(fin ? 9000 : 4000);
    if (c.puesto === 1 || fin) Sonido.ganador(m);
    pie(fin ? [['B', T.cambiar], ['START', T.confirmar]] : []);
    publicar();
  }
  function marcarRevancha() {
    var si = $('revSi'), no = $('revNo'); if (!si) return;
    si.className = capa.sel === 0 ? 'btn' : 'btn2'; no.className = capa.sel === 1 ? 'btn' : 'btn2';
  }
  function cerrarCapa() { capa = null; var el = $('capa'); el.classList.add('oculto'); el.innerHTML = ''; el.style.background = ''; pie([]); }
  function revancha(si) {
    cerrarCapa(); Sonido.detenerTodo();
    if (si && ultimosComps) {
      var aj = cfg.ajustes;
      var comps = ultimosComps.map(function (c) { return { id: c.id, nombre: c.nombre, miembros: c.miembros, invitado: c.invitado }; });
      empezar(origenPanel, { comps: comps, sinFoto: true });
    } else { motor = null; ir('inicio'); }
  }

  // ------------------------------------------------------------ menú en juego
  function abrirMenuJuego() {
    capa = { tipo: 'menu', sel: 0 }; dibujarMenuJuego();
  }
  var OPS_MENU = function () { return [['continuar', T.continuar], ['agregar', T.agregar], ['pasar', T.pasarTurno], ['deshacer', T.deshacer], ['ruleta', T.ruletaBonus], ['terminar', T.terminarJuego]]; };
  function dibujarMenuJuego() {
    var el = $('capa'); el.className = 'capa velo';
    el.innerHTML = '<div class="card menu" style="position:absolute;left:520px;width:880px;top:170px;padding:44px;background:var(--s1)">' +
      '<div class="f jb" style="align-items:baseline;margin-bottom:12px"><h1 class="h1" style="font-size:58px">' + esc(T.menu) + '</h1><span class="mu" style="font-size:20px">' + esc(T.ronda) + ' ' + motor.st.ronda + '</span></div>' +
      OPS_MENU().map(function (o, i) { return '<div class="op row' + (i === capa.sel ? ' on' : '') + '" style="height:80px"><span style="font-size:30px;font-weight:700">' + esc(o[1]) + '</span></div>'; }).join('') + '</div>';
    el.classList.remove('oculto');
    pie([['A', T.moverse], ['B', T.elegir]]);
  }
  function elegirMenuJuego() {
    var op = OPS_MENU()[capa.sel][0];
    cerrarCapa();
    if (op === 'agregar') {
      var n = motor.st.comps.length + 1, base = cfg.jugadores.filter(function (j) { return !motor.st.comps.some(function (c) { return c.id === j.id; }); })[0];
      var j = base || { id: 'auto' + n + Date.now(), nombre: 'Jugador ' + n, av: (n % 19) + 1 };
      motor.agregar({ id: j.id, nombre: j.nombre, miembros: [j], invitado: !!j.invitado }); firma = ''; aviso(T.agregar + ': ' + j.nombre);
    } else if (op === 'pasar') resultado(motor.finTurno());
    else if (op === 'deshacer') { if (motor.deshacer()) { firma = ''; aviso(T.deshacer); } }
    else if (op === 'ruleta') { resultado(motor.pedirRuleta('bonus', motor.actual())); }
    else if (op === 'terminar') { motor.terminar(); }
    rPartida();
  }

  // ============================================================ OPERADOR
  function opcionesOperador() {
    var aj = cfg.ajustes, rango = function (a, b, s) { var r = []; for (var i = a; i <= b; i += (s || 1)) r.push(i); return r; };
    return [
      { k: 'tema', t: 'Tema visual', vals: ['neon', 'tv'], lb: function (v) { return v === 'tv' ? 'Transmisión' : 'Neón'; } },
      { k: 'idioma', t: 'Idioma', vals: ['es', 'en', 'fr'], lb: function (v) { return { es: 'Español', en: 'English', fr: 'Français' }[v]; } },
      { k: 'maxJugadores', t: 'Máximo de jugadores', vals: rango(2, 16) },
      { k: 'puntajeMaximo', t: 'Puntaje máximo', vals: rango(1000, 10000, 500), lb: fmt },
      { k: 'bolasPorTurno', t: 'Bolas por turno', vals: rango(1, 12) },
      { k: 'ruletaBonus', t: 'Ruleta de bonus', vals: ['rana', 'nunca'], lb: function (v) { return v === 'rana' ? 'Al caer en la rana' : 'Apagada'; } },
      { k: 'ruletaRanitas', t: 'Ruleta ranas pequeñas', vals: BOOL, lb: siNo },
      { k: 'limiteBlanqueos', t: 'Blanqueos para descuento', vals: rango(1, 10) },
      { k: 'tablero', t: 'Tablero de juego', vals: ['clasico', 'rana'], lb: function (v) { return v === 'rana' ? 'Rana' : 'Clásico'; } },
      { k: 'publicidad', t: 'Publicidad', vals: BOOL, lb: siNo },
      { k: 'modoTeclado', t: 'Modo teclado', vals: ['estandar', 'combos'], lb: function (v) { return v === 'combos' ? 'Combos de huecos' : 'Estándar'; } },
      { k: '__actualizar', t: 'Actualizar por internet', accion: true, lb: textoActu },
      { k: '__red', t: 'Red propia de la máquina', accion: true, lb: function () { return info.red ? 'Encendida' : 'Apagada'; } },
      { k: '__calibrar', t: 'Calibrar teclas del tablero', accion: true, lb: function () { return 'Empezar'; } },
      { k: '__salir', t: 'Salir', accion: true, lb: function () { return ''; } }
    ];
  }
  function rOperador() {
    var ops = opcionesOperador(), aj = cfg.ajustes; if (sel >= ops.length) sel = ops.length - 1;
    chips([['Acceso', 'Operador']]);
    var vis = 11, ini = Math.max(0, Math.min(sel - 5, ops.length - vis));
    var filas = ops.slice(ini, ini + vis).map(function (o, k) {
      var i = ini + k, v = o.accion ? o.lb() : lbVal(o, aj[o.k]);
      return '<div class="op row' + (i === sel ? ' on' : '') + '"><span class="t">' + esc(o.t) + '</span><span class="v" style="justify-content:flex-end">' + esc(v) + '</span></div>';
    }).join('');
    var teclasOk = cfg.tablero.filter(function (h) { return h.tecla; }).length;
    $('pant').innerHTML = '<div class="cuerpo" style="display:grid;grid-template-columns:1150px 1fr;grid-gap:48px">' +
      '<div class="menu compacto"><div class="f jb" style="align-items:flex-end;margin-bottom:4px"><h1 class="h1" style="font-size:56px">' + esc(T.operador) + '</h1><span class="mu" style="font-size:20px">' + (sel + 1) + ' / ' + ops.length + '</span></div>' + filas + '</div>' +
      '<div class="fc"><div class="card fc" style="padding:32px"><span class="lb">Equipo</span>' +
      [['Versión', '2.0'], ['WiFi', info.ip || '—'], ['Bluetooth', info.bt || '—'], ['Red propia', info.red ? info.red.ssid : 'Apagada'], ['Jugadas', fmt(cfg.contador.jugadas || 0)], ['Huecos calibrados', teclasOk + ' / ' + cfg.tablero.length]]
        .map(function (r) { return '<div class="f jb" style="font-size:22px;border-bottom:1px solid var(--ln);padding:12px 0"><span class="mu">' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>' +
      (info.red ? '<div class="card fc" style="padding:28px;margin-top:20px"><span class="lb">Red propia</span><span style="font-size:24px;margin-top:10px">' + esc(info.red.ssid) + '</span><span class="mu" style="font-size:20px">Clave: ' + esc(info.red.clave) + '</span></div>' : '') + '</div></div>';
    pie([['A', T.siguiente], ['B', T.cambiar], ['START', T.confirmar]]);
  }
  function accOperador(a) {
    var ops = opcionesOperador(), o = ops[sel], aj = cfg.ajustes;
    if (a === 'A' || a === 'ABAJO') { sel = (sel + 1) % ops.length; render(); return; }
    if (a === 'ARRIBA') { sel = (sel - 1 + ops.length) % ops.length; render(); return; }
    if (a === 'ATRAS') { ir('inicio'); return; }
    var dir = a === 'IZQ' ? -1 : 1;
    if (!(a === 'B' || a === 'DER' || a === 'IZQ' || a === 'START')) return;
    if (o.k === '__salir') { ir('inicio'); return; }
    if (o.k === '__calibrar') { if (a === 'B' || a === 'START') iniciarCalibracion(); return; }
    if (o.k === '__actualizar') {
      if (!AN || !AN.actualizacionBuscar) { aviso('Solo disponible en la máquina'); return; }
      if (actu.fase === 'disponible') AN.actualizacionInstalar(); else AN.actualizacionBuscar();
      return;
    }
    if (o.k === '__red') { if (AN && AN.redPropia) AN.redPropia(!info.red); else aviso('Solo disponible en la máquina'); return; }
    var i = o.vals.indexOf(aj[o.k]); aj[o.k] = o.vals[(i + dir + o.vals.length) % o.vals.length];
    if (o.k === 'tablero') {
      var viejo = {}; cfg.tablero.forEach(function (h) { viejo[h.id] = h.tecla; });
      cfg.tablero = B.clonar(B.TABLEROS[aj.tablero]); cfg.tablero.forEach(function (h) { h.tecla = viejo[h.id] || ''; });
    }
    aplicarTema(); Sonido.efecto('menu'); guardarCfg(); render();
  }

  // ------------------------------------------------------------ calibración desde la máquina
  function iniciarCalibracion() {
    var pasos = cfg.tablero.map(function (h) { return { tipo: 'hueco', h: h, nombre: h.nombre + ' (' + h.valor + ')' }; });
    [['A', 'Botón A (moverse)'], ['B', 'Botón B (cambiar)'], ['START', 'Botón START'], ['FIN', 'Sensor de bola perdida (fin de turno)']]
      .forEach(function (x) { pasos.push({ tipo: 'accion', act: x[0], nombre: x[1] }); });
    capa = { tipo: 'calibrar', pasos: pasos, i: 0, t: null };
    pasoCalibracion();
  }
  function pasoCalibracion() {
    var c = capa; if (!c || c.tipo !== 'calibrar') return;
    clearTimeout(c.t);
    if (c.i >= c.pasos.length) { cerrarCapa(); guardarCfg(); aviso('Calibración guardada', 3000); render(); return; }
    var p = c.pasos[c.i], el = $('capa'); el.className = 'capa'; el.style.background = 'var(--bg)';
    el.innerHTML = '<div class="fc ac jc" style="position:absolute;left:0;right:0;top:0;bottom:0"><span class="lb" style="font-size:22px">Calibrando · paso ' + (c.i + 1) + ' de ' + c.pasos.length + '</span>' +
      '<span class="mu" style="font-size:44px;margin-top:20px">' + (p.tipo === 'hueco' ? 'Lanza una bola en:' : 'Presiona:') + '</span><h1 class="h1" style="font-size:130px;margin-top:16px">' + esc(p.nombre) + '</h1>' +
      '<span class="mu" style="font-size:26px;margin-top:30px">Para un combo, presiona dos huecos al mismo tiempo · sin respuesta en 20 s se omite · ATRÁS cancela</span></div>';
    el.classList.remove('oculto');
    c.t = setTimeout(function () { c.i++; pasoCalibracion(); }, 20000);
  }
  function asignarTecla(p, k) {
    cfg.tablero.forEach(function (h) { if (h.tecla === k) h.tecla = ''; });
    Object.keys(cfg.teclas).forEach(function (a) { cfg.teclas[a] = cfg.teclas[a].filter(function (x) { return x !== k; }); });
    if (p.tipo === 'hueco') p.h.tecla = k; else cfg.teclas[p.act].push(k);
  }

  // ============================================================ TABLA DE LA LIGA
  function rLiga() {
    var L = B.tablaLiga(cfg.liga), P = cfg.liga.puntos || [], rs = cfg.liga.rondas || [], ult = rs[rs.length - 1];
    chips([[T.modo, T.liga], [T.rondas, rs.length]]);
    var n = Math.max(1, L.length), alto = Math.min(92, Math.floor(820 / Math.min(n, 9)) - 10);
    $('pant').innerHTML = '<div class="cuerpo" style="bottom:48px;display:grid;grid-template-columns:1180px 1fr;grid-gap:48px">' +
      '<div class="fc"><div class="f jb" style="align-items:flex-end;margin-bottom:8px"><h1 class="h1" style="font-size:58px">' + esc(cfg.liga.nombre || T.ligaT) + '</h1><span class="mu" style="font-size:22px">' + rs.length + ' ' + esc(T.rondas.toLowerCase()) + '</span></div>' +
      '<div class="f mu" style="padding:0 28px;font-size:16px;letter-spacing:.12em;text-transform:uppercase"><span style="width:90px">' + esc(T.lugar) + '</span><span class="fl">' + esc(T.jugadores) + '</span><span style="width:140px;text-align:center">' + esc(T.rondas) + '</span><span style="width:140px;text-align:center">' + esc(T.primeros) + '</span><span style="width:200px;text-align:right">Puntos</span></div>' +
      L.slice(0, 9).map(function (x, i) {
        var j = cfg.jugadores.filter(function (y) { return y.nombre === x.nombre; })[0] || { id: x.nombre, av: (i % 19) + 1 };
        return '<div class="row' + (i === 0 ? ' on' : '') + ' f ac" style="height:' + alto + 'px;padding:0 28px;margin-top:10px"><span class="disp acc" style="width:90px;font-size:40px">' + x.lugar + '°</span>' +
          '<span class="fl f ac"><span class="av" style="width:' + (alto - 28) + 'px;height:' + (alto - 28) + 'px;margin-right:18px">' + foto(j) + '</span><b style="font-size:32px">' + esc(x.nombre) + '</b>' + (x.empate ? '<span class="mu" style="font-size:16px;margin-left:12px">Empate</span>' : '') + '</span>' +
          '<span style="width:140px;text-align:center;font-size:28px">' + x.rondas + '</span><span style="width:140px;text-align:center;font-size:28px">' + x.pos[0] + '</span><span class="num" style="width:200px;text-align:right;font-size:52px">' + fmt(x.puntos) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="fc">' + (function () { var pz = B.pozoLiga(cfg.liga); return pz.total ? '<div class="card on fc" style="padding:20px 30px;margin-bottom:18px"><span class="lb">Pozo de la liga</span><span class="num" style="font-size:64px;line-height:1.05">' + B.pesos(pz.total) + '</span><span class="mu" style="font-size:19px">' + (function () { var rv = pz.rondas.filter(function (r) { return r.valor; }); return (rv.length > 3 ? rv.length + ' rondas · ' : '') + rv.slice(-3).map(function (r) { return 'R' + r.n + ': ' + r.pagaron + ' × ' + B.pesos(r.aporte); }).join(' · '); })() + '</span></div>' : ''; })() +
      '<div class="card fc" style="padding:20px 30px"><span class="lb">Puntos por puesto</span>' + P.map(function (p, i) {
        return '<div class="f jb" style="align-items:baseline;border-bottom:1px solid var(--ln);padding:3px 0"><span class="disp" style="font-size:26px">' + (i + 1) + '°</span><span class="num" style="font-size:28px">' + fmt(p) + '</span></div>';
      }).join('') + '<span class="mu" style="font-size:17px;line-height:1.4;margin-top:8px">Solo cuenta el puesto. Los invitados no suman ni pagan.</span></div>' +
      (ult ? '<div class="card fc" style="padding:18px 30px;margin-top:18px"><span class="lb">Última · ' + esc(T.ronda) + ' ' + ult.n + (ult.fecha ? ' · ' + esc(ult.fecha) : '') + '</span>' +
        ult.resultados.map(function (nm, i) { return '<div class="f jb" style="font-size:21px;margin-top:4px"><span><b class="acc">' + (i + 1) + '°</b> ' + esc(nm) + '</span><b>+' + fmt(P[i]) + '</b></div>'; }).join('') + '</div>' : '') + '</div></div>';
    pie([['START', T.presiona], ['ATRAS', T.atras]]);
  }

  // ============================================================ TECLAS
  var NAV = { DPAD_UP: 'ARRIBA', DPAD_DOWN: 'ABAJO', DPAD_LEFT: 'IZQ', DPAD_RIGHT: 'DER', ENTER: 'START', DPAD_CENTER: 'START', NUMPAD_ENTER: 'START', BUTTON_A: 'START', BUTTON_START: 'START', ESCAPE: 'ATRAS', BACK: 'ATRAS', BUTTON_B: 'ATRAS', TAB: 'A', SPACE: 'B' };
  var buf = [], bufT = null, aprendiendo = null;
  function enCombo(k) {
    if (cfg.ajustes.modoTeclado !== 'combos' && !(capa && capa.tipo === 'calibrar') && !aprendiendo) return false;
    if ((capa && capa.tipo === 'calibrar') || aprendiendo) return true;
    return Object.keys(cfg.teclas).some(function (a) { return cfg.teclas[a].some(function (x) { return x.indexOf('+') > 0 && x.split('+').indexOf(k) >= 0; }); });
  }
  function tecla(nombre) {
    Sonido.desbloquear();
    buf.push(nombre);
    if (enCombo(nombre)) { clearTimeout(bufT); bufT = setTimeout(resolverTeclas, 240); } else resolverTeclas();
  }
  function resolverTeclas() {
    clearTimeout(bufT);
    var ks = buf.splice(0); if (!ks.length) return;
    var combo = ks.length >= 2 ? ks[0] + '+' + ks[1] : null;
    if (aprendiendo) { var nom = combo || ks[0]; api.post('/api/tecla', { tecla: nom }).catch(function () { }); var at = $('aprTecla'); if (at) at.textContent = 'Tecla recibida: ' + nom.replace(/KEYCODE_/g, ''); return; }
    if (capa && capa.tipo === 'calibrar' && ks.length === 1 && /ESCAPE|BACK$/.test(ks[0])) { clearTimeout(capa.t); cerrarCapa(); guardarCfg(); render(); return; }
    if (capa && capa.tipo === 'calibrar') { asignarTecla(capa.pasos[capa.i], combo || ks[0]); Sonido.efecto('menu'); capa.i++; pasoCalibracion(); return; }
    if (combo) {
      var alt = ks[1] + '+' + ks[0];
      var act = Object.keys(cfg.teclas).filter(function (a) { return cfg.teclas[a].indexOf(combo) >= 0 || cfg.teclas[a].indexOf(alt) >= 0; })[0];
      if (act) { accion(act); ks = ks.slice(2); }
    }
    ks.forEach(unaTecla);
  }
  function unaTecla(k) {
    var corto = k.replace('KEYCODE_', '');
    var h = cfg.tablero.filter(function (x) { return x.tecla === k; })[0];
    var act = Object.keys(cfg.teclas).filter(function (a) { return cfg.teclas[a].indexOf(k) >= 0; })[0];
    if (pant === 'partida' && !capa && motor && motor.st.fase === 'jugando') {
      if (h) { bola(h); return; }
      if (act === 'FIN') { resultado(motor.finTurno()); rPartida(); return; }
    } else if (pant === 'partida' && capa && capa.tipo === 'ruleta' && h) { bolasEnEspera.push(h); return; }
    if (act) { accion(act); return; }
    if (NAV[corto]) { accion(NAV[corto]); return; }
    if (h) { if (pant === 'inicio') aviso(h.nombre + ' (' + h.valor + ') · ' + T.presiona); return; }
    aviso('Tecla ' + corto + ' sin asignar · calíbrala en el menú del operador o desde el celular');
  }
  function accion(a) {
    if (capa) {
      if (capa.tipo === 'menu') {
        var n = OPS_MENU().length;
        if (a === 'A' || a === 'ABAJO') { capa.sel = (capa.sel + 1) % n; dibujarMenuJuego(); }
        else if (a === 'ARRIBA') { capa.sel = (capa.sel - 1 + n) % n; dibujarMenuJuego(); }
        else if (a === 'B' || a === 'START') elegirMenuJuego();
        else if (a === 'ATRAS') { cerrarCapa(); rPartida(); }
        return;
      }
      if (capa.tipo === 'ganador' && capa.fin) {
        if (a === 'A' || a === 'B' || a === 'IZQ' || a === 'DER') { capa.sel = 1 - capa.sel; marcarRevancha(); }
        else if (a === 'START') revancha(capa.sel === 0);
        else if (a === 'ATRAS') revancha(false);
        return;
      }
      if (capa.tipo === 'calibrar' && a === 'ATRAS') { cerrarCapa(); guardarCfg(); render(); }
      return;
    }
    if (pant === 'inicio') accInicio(a);
    else if (pant === 'config') accConfig(a);
    else if (pant === 'foto') accFoto(a);
    else if (pant === 'sorteo') accSorteo(a);
    else if (pant === 'operador') accOperador(a);
    else if (pant === 'liga') { if (a === 'START') { ir('inicio'); accInicio('START'); } else ir('inicio'); }
    else if (pant === 'partida') {
      if (motor && motor.st.fase === 'fin') { mostrarGanador(motor.st.comps.slice().sort(function (x, y) { return x.puesto - y.puesto; })[0], true); return; }
      if (a === 'A' || a === 'START' || a === 'ATRAS') abrirMenuJuego();
    }
  }

  // ============================================================ COMANDOS DEL CELULAR
  function remoto(c) {
    switch (c.accion) {
      case 'config': cargarConfig(); break;
      case 'iniciar': cerrarCapa(); cargarConfig().then(function () { empezar(true, { orden: c.orden, sinFoto: c.sinFoto }); }); break;
      case 'finTurno': if (motor && !capa) { resultado(motor.finTurno()); rPartida(); } break;
      case 'deshacer': if (motor && motor.deshacer()) { firma = ''; cerrarCapa(); rPartida(); aviso(T.deshacer); } break;
      case 'ajustar': if (motor) { motor.ajustar(c.id, c.delta); rPartida(); } break;
      case 'terminar': if (motor && motor.st.fase === 'jugando') { cerrarCapa(); motor.terminar(); rPartida(); } break;
      case 'revancha': if (capa && capa.tipo === 'ganador' && capa.fin) revancha(!!c.si); break;
      case 'ruleta': if (motor && !capa && motor.st.fase === 'jugando') resultado(motor.pedirRuleta(c.tipo || 'bonus', motor.actual())); break;
      case 'agregar': if (motor) { var j = cfg.jugadores.filter(function (x) { return x.id === c.id; })[0]; if (j) { motor.agregar({ id: j.id, nombre: j.nombre, miembros: [j], invitado: !!j.invitado }); firma = ''; rPartida(); } } break;
      case 'pantalla': if (!motor || motor.st.fase !== 'jugando') ir(c.nombre || 'inicio'); break;
      case 'salirPartida': motor = null; cerrarCapa(); ir('inicio'); break;
      case 'probar': Sonido.probar(c.slot, c.origen, { nombre: c.nombre || 'Jugador' }, c.paquete, c.clip); break;
      case 'callar': Sonido.detenerTodo(); break;
      case 'aprender':
        aprendiendo = c.nombre || 'hueco';
        var el = $('capa'); el.className = 'capa'; el.style.background = 'var(--bg)';
        el.innerHTML = '<div class="fc ac jc" style="position:absolute;left:0;right:0;top:0;bottom:0"><span class="lb" style="font-size:22px">Calibrando desde el celular</span><span class="mu" style="font-size:44px;margin-top:20px">Lanza una bola o presiona:</span><h1 class="h1" style="font-size:130px;margin-top:16px">' + esc(aprendiendo) + '</h1><span class="acc2" id="aprTecla" style="font-size:44px;margin-top:30px"></span></div>';
        el.classList.remove('oculto');
        break;
      case 'aprendido': aprendiendo = null; setTimeout(function () { if (!capa) { var e2 = $('capa'); e2.classList.add('oculto'); } }, c.tecla ? 900 : 0); break;
      case 'aviso': aviso(c.texto || ''); break;
    }
  }
  var nCmd = -1;
  // Versión web: si el panel pidió empezar justo antes de abrir esta pantalla, se empieza igual
  function pendienteWeb() {
    api.get('/api/cmds?desde=0').then(function (r) {
      var c = r.cmds[r.cmds.length - 1];
      if (c && c.accion === 'iniciar' && c.t && Date.now() - c.t < 30000) setTimeout(function () { cargarConfig().then(function () { remoto(c); }); }, 1200);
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
    if (o.fase === 'disponible' && pant === 'inicio') aviso('Actualización disponible: versión ' + o.version + ' · instálala desde el menú del operador o el celular', 6000);
    else if (o.fase === 'descargando') aviso('Descargando actualización ' + (o.pct || 0) + '%', 4000);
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
        actual: st ? st.actual : 0, ronda: st ? st.ronda : 0, meta: motor ? motor.meta() : cfg.ajustes.puntosMeta, bolasPorTurno: cfg.ajustes.bolasPorTurno,
        turno: st ? st.turno : null, ultimo: st ? st.ultimo : null, loteria: st ? st.loteria : null, puedeDeshacer: motor ? motor.historial.length > 0 : false,
        lanzador: motor && st && st.fase === 'jugando' ? motor.lanzador() : null,
        comps: st ? st.comps.map(function (c) { return { id: c.id, nombre: c.nombre, puntos: c.puntos, puesto: c.puesto, invitado: c.invitado, blanqueos: c.blanqueos }; }) : [],
        actualizacion: actu,
        vivo: Date.now()
      }).catch(function () { });
    }, 60);
  }

  // ------------------------------------------------------------ confeti
  var piezas = [], confHasta = 0, anim = false;
  function confeti(ms) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    confHasta = Math.max(confHasta, Date.now() + ms);
    var cs = getComputedStyle(document.body), cols = [cs.getPropertyValue('--ac').trim(), cs.getPropertyValue('--ac2').trim(), cs.getPropertyValue('--nu').trim(), '#ffffff'];
    for (var i = 0, tope = ligero ? 50 : 110; i < tope; i++) piezas.push({ x: Math.random() * 1920, y: -20 - Math.random() * 400, vx: (Math.random() - .5) * 6, vy: 3 + Math.random() * 6, r: Math.random() * 3, vr: (Math.random() - .5) * .3, w: 10 + Math.random() * 14, h: 6 + Math.random() * 10, c: cols[i % 4] });
    if (!anim) { anim = true; requestAnimationFrame(cuadro); }
  }
  // Modo liviano automático: si el aparato es lento, se apagan brillos y se reduce el confeti
  var ligero = false;
  function medirAparato() {
    var n = 0, t0 = performance.now();
    (function f(t) {
      n++;
      if (t - t0 < 2500) { requestAnimationFrame(f); return; }
      var fps = n * 1000 / (t - t0);
      if (fps < 48) { ligero = true; document.body.classList.add('ligero'); }
    })(t0);
  }
  setTimeout(medirAparato, 1500);
  function cuadro() {
    // El confeti se dibuja a media resolución (960×540): se ve igual y cuesta 4 veces menos
    var cv = $('confeti'), g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    var sigue = Date.now() < confHasta;
    if (sigue && piezas.length < (ligero ? 90 : 220) && Math.random() < (ligero ? .2 : .35)) piezas.push({ x: Math.random() * 1920, y: -20, vx: (Math.random() - .5) * 6, vy: 3 + Math.random() * 6, r: 0, vr: .2, w: 14, h: 8, c: '#ffffff' });
    var vivas = [];
    for (var i = 0; i < piezas.length; i++) {
      var p = piezas[i]; p.x += p.vx; p.y += p.vy; p.vy += .05; p.r += p.vr;
      if (p.y >= 1120) continue;
      vivas.push(p);
      var c = Math.cos(p.r) * .5, sn = Math.sin(p.r) * .5;
      g.setTransform(c, sn, -sn, c, p.x * .5, p.y * .5);
      g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    }
    piezas = vivas;
    if (piezas.length || sigue) requestAnimationFrame(cuadro); else { anim = false; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); }
  }


  // ------------------------------------------------------------ configuración
  function aplicarTema() {
    var aj = cfg.ajustes;
    document.body.className = aj.tema === 'tv' ? 'tema-tv' : 'tema-neon';
    T = B.textos(aj.idioma);
    $('sala').textContent = cfg.nombreSala || 'LaNegra';
    if (AN && AN.idioma) AN.idioma(aj.idioma);
  }
  function cargarConfig() {
    return api.config().then(function (c) {
      var temaAntes = cfg.ajustes.tema;
      cfg = c; if (motor) motor.cfg = cfg;
      // Versión web: si el tablero no tiene teclas, se juega con el teclado (1…0 = huecos, F = fin de turno, C = crédito)
      if (B.WEB && !cfg.tablero.some(function (h) { return h.tecla; })) {
        var nums = '1234567890';
        cfg.tablero.forEach(function (h, i) { if (i < nums.length) h.tecla = 'KEYCODE_' + nums[i]; });
        if (!cfg.teclas.FIN.length) cfg.teclas.FIN = ['KEYCODE_F'];
        api.guardar(cfg).catch(function () { });
      }
      Sonido.configurar(cfg); aplicarTema();
      api.paquetes().then(Sonido.paquetes).catch(function () { });
      if (temaAntes !== cfg.ajustes.tema) firma = '';
      if (!capa || capa.tipo !== 'calibrar') render();
    }).catch(function () { setTimeout(cargarConfig, 1500); });
  }
  function leerInfo() {
    if (AN) {
      info.ip = AN.ip ? AN.ip() : '';
      try { info.bt = AN.nombreBluetooth ? AN.nombreBluetooth() : ''; } catch (e) { }
      try { var r = AN.redPropiaInfo ? AN.redPropiaInfo() : ''; info.red = r ? JSON.parse(r) : null; } catch (e) { info.red = null; }
      if (pant === 'inicio' || pant === 'operador') render();
    } else {
      api.get('/api/info').then(function (i) { info.ip = i.ip; info.bt = i.bt || ''; if (pant === 'inicio') render(); }).catch(function () { });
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
    document.addEventListener('click', function () { Sonido.desbloquear(); });
  }

  window.BL = {
    tecla: tecla, remoto: remoto,
    vozFin: function (id) { Sonido.vozFin(id); },
    redCambio: function () { leerInfo(); },
    actualizacion: alActualizar
  };
  // La pantalla avisa que está abierta (el panel web la abre si no lo está)
  if (B.WEB) setInterval(publicar, 4000);
  // Revisa si hay versión nueva al arrancar y cada 6 horas
  if (AN && AN.actualizacionBuscar) { setTimeout(function () { AN.actualizacionBuscar(); }, 8000); setInterval(function () { if (!motor) AN.actualizacionBuscar(); }, 6 * 3600 * 1000); }
  escalar(); render(); iniciarAtraccion(); publicar();
  cargarConfig().then(leerInfo); leerInfo(); setInterval(leerInfo, 15000);
  sondear();
})();
