/* Bolirana LaNegra — motor de sonido
 *
 * Capas que suenan en cada tiro:
 *   1) VOZ BASE: canta el puntaje ("doscientos")
 *   2) VOZ DE CELEBRACIÓN: celebra el tiro ("¡Rana! ¡Qué tiro!")
 *   3) MÚSICA: acompaña la celebración (se puede apagar)
 *
 * Fuentes (se eligen desde el celular):
 *   biblioteca  sonidos de fábrica que vienen en la APK de la máquina (algunos ya traen música)
 *   paquete     paquete personalizado; lo que no tenga puede sonar con la biblioteca
 *   sintetica   voz del Android + música generada
 */
(function () {
  'use strict';
  var B = window.BLBase;
  var cfg = B.fusionar({});
  var paquetes = {};   // id -> paquete.json
  var android = window.AndroidBL || null;

  // Una sola salida de audio para los efectos y la música generada, con búfer amplio ('playback'): en cajitas lentas el modo
  // de baja demora se entrecorta y ensucia también las voces. Si pasa un rato sin usarse se apaga, para no gastar procesador.
  var ctx = null, dormida = false, duermeT = null;
  /** solo: true = se necesita para preparar un audio, sin despertar la salida */
  function audioCtx(solo) {
    if (!ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (C) { try { ctx = new C({ latencyHint: 'playback' }); } catch (e) { try { ctx = new C(); } catch (e2) { return null; } } }
    }
    if (!ctx || solo) return ctx;
    if (ctx.state !== 'running') { try { var p = ctx.resume(); if (p && p.then) p.then(function () { dormida = false; }, function () { }); } catch (e) { } }
    clearTimeout(duermeT); duermeT = setTimeout(dormir, 25000);
    return ctx;
  }
  function dormir() {
    if (!ctx || ctx.state !== 'running') return;
    if (musicas.length || clipsActivos.length) { duermeT = setTimeout(dormir, 10000); return; }
    dormida = true; try { ctx.suspend(); } catch (e) { }
  }

  // ------------------------------------------------------------ efectos inmediatos (botones y entrada del inicio)
  // Van ya decodificados en memoria: suenan apenas se toca.
  var fx = {}, entradaSuena = null, sinMenu = false, giraSuena = null;
  /** En qué momento (0..1) la curva de movimiento cubic-bezier llega a la parte y (0..1) del recorrido */
  function tiempoCurva(y, k) {
    var f = function (u, p, q) { return 3 * (1 - u) * (1 - u) * u * p + 3 * (1 - u) * u * u * q + u * u * u; }, a = 0, b = 1;
    for (var i = 0; i < 22; i++) { var m = (a + b) / 2; if (f(m, k[1], k[3]) < y) a = m; else b = m; }
    return f((a + b) / 2, k[0], k[2]);
  }
  function fxAudio() { return audioCtx(); }
  function cargarFx() {
    var c = fxAudio(); if (!c) return;
    ['cambiar', 'aceptar', 'entrada', 'destello', 'tiempo', 'tic', 'premio', 'bolas'].forEach(function (n) {
      fetch(n === 'bolas' ? '../video/inicio-partida.m4a' : 'fx/' + n + '.wav').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
        .then(function (b) { c.decodeAudioData(b, function (a) { fx[n] = a; }, function () { }); }).catch(function () { });
    });
  }
  function tocarFx(n, vol) {
    var c = fxAudio(); if (!c || !fx[n] || !(vol > 0)) return null;
    var s = c.createBufferSource(), g = c.createGain(); s.buffer = fx[n]; g.gain.value = vol; s.connect(g); g.connect(c.destination);
    // Si el audio aún está bloqueado (navegador sin tocar), no se deja en cola para que suene tarde
    if (c.state !== 'running' && !dormida && n === 'entrada') return null;
    s.start(); return { s: s, g: g };
  }
  setTimeout(cargarFx, 0);
  // El sonido del video de bienvenida va aparte, por la salida de las voces: con el propio, el video le quitaba el sonido a Spotify
  var intro = null, introFalla = false, introSuena = null;
  setTimeout(function () {
    if (!MEZCLADO) return;
    var mal = function () { introFalla = true; };
    fetch('../video/intro.m4a').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(function (b) { var c = audioCtx(true); if (!c) { mal(); return; } c.decodeAudioData(b, function (a) { intro = a; }, mal); }).catch(mal);
  }, 0);

  function txt(slot, vars) { return B.textoVoz(slot, vars, cfg.ajustes.idioma); }
  function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // ------------------------------------------------------------ música de otra app (Spotify) sonando detrás
  // Mientras habla la bolirana se le pide a Android que baje la otra música (no que la pause); al terminar vuelve a subir.
  var bajada = false, bajadaHasta = 0, bajadaT = null;
  function bajarOtra(ms) {
    if (!android || !android.bajarMusica) return;
    bajadaHasta = Math.max(bajadaHasta, Date.now() + (ms || 900));
    if (!bajada) { bajada = true; document.body.classList.add('voz-suena'); try { android.bajarMusica(true); } catch (e) { } }
    if (!bajadaT) bajadaT = setInterval(function () {
      // Un respiro al final: entre una voz y la siguiente la música no sube y baja a cada rato
      if (clipsActivos.length || musicas.length || pendientesVozHay()) { bajadaHasta = Math.max(bajadaHasta, Date.now() + 900); return; }
      if (Date.now() < bajadaHasta) return;
      clearInterval(bajadaT); bajadaT = null; bajada = false; bajadaHasta = 0; document.body.classList.remove('voz-suena'); try { android.bajarMusica(false); } catch (e) { }
    }, 200);
  }
  /** Salida de las voces: empareja el volumen (sube lo suave sin que lo fuerte se distorsione) para que se entiendan sobre la música */
  var busVoz = null;
  function salidaVoz(c) {
    if (busVoz) return busVoz;
    try {
      var k = c.createDynamicsCompressor(), g = c.createGain(); k.threshold.value = -30; k.knee.value = 8; k.ratio.value = 12; k.attack.value = 0.002; k.release.value = 0.15; g.gain.value = 2.4;
      k.connect(g); g.connect(c.destination); busVoz = k;
    } catch (e) { busVoz = c.destination; }
    return busVoz;
  }

  // ------------------------------------------------------------ voz sintetizada (TTS)
  var vozId = 0;
  var pendientesVoz = {};
  function tts(texto, tono, velocidad, volumen) {
    return new Promise(function (resolver) {
      if (!texto) { resolver(); return; }
      bajarOtra();
      var id = 'v' + (++vozId);
      var listo = false;
      function fin() { if (!listo) { listo = true; delete pendientesVoz[id]; resolver(); } }
      pendientesVoz[id] = fin;
      // Por si el aviso de fin nunca llega
      setTimeout(fin, 1500 + texto.length * 110);
      if (android && android.hablar) {
        android.hablar(texto, id, tono || 1, velocidad || 1, volumen == null ? 1 : volumen);
      } else if (window.speechSynthesis) {
        var u = new SpeechSynthesisUtterance(texto);
        u.lang = ({ es: 'es-ES', en: 'en-US', fr: 'fr-FR' })[cfg.ajustes.idioma] || 'es-ES'; u.pitch = tono || 1; u.rate = velocidad || 1; u.volume = volumen == null ? 1 : volumen;
        u.onend = fin; u.onerror = fin;
        speechSynthesis.speak(u);
      } else {
        setTimeout(fin, 600);
      }
    });
  }
  function vozFin(id) { if (pendientesVoz[id]) pendientesVoz[id](); }
  function callarTts() {
    if (android && android.callar) android.callar();
    else if (window.speechSynthesis) speechSynthesis.cancel();
    Object.keys(pendientesVoz).forEach(function (k) { pendientesVoz[k](); });
  }

  // ------------------------------------------------------------ archivos de audio
  var clipsActivos = [];
  // Cada audio se trae COMPLETO a la memoria antes de necesitarlo. Al sonar no se lee nada del servidor ni del disco.
  //
  // En Android suena por la misma salida de los efectos (no con un reproductor): los reproductores de más de 5 segundos le piden
  // a Android el sonido para ellos solos y eso apagaba Spotify u otra música que estuviera sonando detrás.
  // En iPhone y computador se usa el reproductor normal (en el iPhone la otra salida se calla con el botón de silencio).
  var MEZCLADO = !!android || /Android/i.test(navigator.userAgent);
  var crudos = {};      // url -> archivo completo en memoria
  var datos = {};       // url -> dirección del archivo en memoria (solo para el reproductor normal)
  var duraciones = {};  // url -> segundos
  var porTraer = [], trayendo = false, pedidas = {};
  function cargar(url, alInstante) {
    if (!url) return;
    if (alInstante && crudos[url]) { if (MEZCLADO) adelantar(url); else abrir(url, true); }
    if (crudos[url] || pedidas[url]) return;
    pedidas[url] = alInstante ? 2 : 1; porTraer.push(url); traer();
  }
  // De a uno, para no ahogar la máquina al encender
  function traer() {
    if (trayendo) return; var url = porTraer.shift(); if (!url) return;
    trayendo = true;
    var sigue = function () { trayendo = false; traer(); };
    leerArchivo(url).then(function () {
      if (!MEZCLADO) { abrir(url, pedidas[url] === 2); return; }
      // Ya listos para sonar: los puntajes (deben salir en el instante) y las grabaciones propias (de esas no se sabe cuánto duran)
      if (pedidas[url] === 2 || url.indexOf('biblioteca/') < 0) adelantar(url);
    }).catch(function () { delete pedidas[url]; }).then(sigue, sigue);
  }
  function leerArchivo(url) {
    if (crudos[url]) return Promise.resolve(crudos[url]);
    return fetch(url).then(function (r) { if (!r.ok) throw 0; var t = r.headers.get('Content-Type') || ''; return r.arrayBuffer().then(function (b) { crudos[url] = b; tipos[url] = t; return b; }); });
  }
  var tipos = {};
  /** Dirección para el reproductor normal */
  function direccion(url) {
    if (!datos[url] && crudos[url]) datos[url] = URL.createObjectURL(new Blob([crudos[url]], { type: tipos[url] || 'audio/mp4' }));
    return datos[url] || url;
  }

  // ---- salida mezclada (Android)
  var pcm = {}, PCM_MAX = 40e6, porAbrir = [], abriendo = false, falla = {};
  /** Audio listo para sonar. Los que llevan más tiempo sin usarse se sueltan al pasar el tope de memoria */
  function decodificar(url) {
    var x = pcm[url]; if (x) { x.t = Date.now(); return x.p; }
    if (falla[url]) return Promise.reject(0);
    x = pcm[url] = { t: Date.now(), bytes: 0 };
    x.p = leerArchivo(url).then(function (b) {
      return new Promise(function (si, no) {
        var c = audioCtx(true); if (!c) { no(0); return; }
        var q = c.decodeAudioData(b.slice(0), si, function () { falla[url] = 1; no(0); }); if (q && q.catch) q.catch(function () { });
      });
    }).then(function (a) {
      duraciones[url] = a.duration; x.bytes = a.length * a.numberOfChannels * 4;
      var total = 0, L = Object.keys(pcm); L.forEach(function (u) { total += pcm[u].bytes; });
      L.sort(function (p, q) { return pcm[p].t - pcm[q].t; }).forEach(function (u) { if (total > PCM_MAX && u !== url && pcm[u].bytes) { total -= pcm[u].bytes; delete pcm[u]; } });
      return a;
    });
    x.p.catch(function () { if (pcm[url] === x) delete pcm[url]; });
    return x.p;
  }
  /** Lo deja listo sin afán: de a uno y nunca mientras corre el video de bienvenida */
  function adelantar(url) { if (!MEZCLADO || !url || pcm[url] || porAbrir.indexOf(url) >= 0) return; porAbrir.push(url); abrirSiguiente(); }
  function abrirSiguiente() {
    if (abriendo || !porAbrir.length) return; abriendo = true;
    var sigue = function () { abriendo = false; abrirSiguiente(); };
    if (document.querySelector('#vidCapa:not(.oculto)')) { setTimeout(sigue, 700); return; }
    decodificar(porAbrir.shift()).then(sigue, sigue);
  }

  // ---- reproductor normal (iPhone, computador)
  var listos = {};      // url -> reproductor ya abierto (solo los que deben sonar en el instante: puntos, bola perdida)
  function abrir(url, dejar) {
    if (dejar && listos[url]) return;
    var a = new Audio(); a.preload = 'auto'; a.src = direccion(url);
    if (dejar) listos[url] = a;
    a.onloadedmetadata = function () {
      if (isFinite(a.duration) && a.duration > 0) duraciones[url] = a.duration;
      a.onloadedmetadata = null;
      if (!dejar) { a.removeAttribute('src'); try { a.load(); } catch (e) { } }   // solo se quería la duración: no deja un reproductor abierto
    };
    try { a.load(); } catch (e) { }
  }
  /** Suelta los audios que ya no usa nadie (por ejemplo, grabaciones reemplazadas) */
  function soltarViejos(sirven) {
    Object.keys(crudos).forEach(function (u) {
      if (sirven[u] || clipsActivos.some(function (a) { return a._url === u; })) return;
      if (datos[u]) URL.revokeObjectURL(datos[u]);
      [crudos, tipos, datos, listos, pedidas, duraciones, pcm, falla].forEach(function (o) { delete o[u]; });
    });
  }
  function clip(url, volumen, maxMs) {
    var vol = Math.max(0, Math.min(1, volumen == null ? 1 : volumen));
    if (!MEZCLADO || falla[url]) return clipNormal(url, vol, maxMs);
    cargar(url);
    return new Promise(function (resolver) {
      var listo = false, s = null, g = null, tope = null;
      var h = { _url: url, _fin: fin, pause: callar, bajar: function () { if (g) try { g.gain.setTargetAtTime(vol * 0.3, ctx.currentTime, 0.05); } catch (e) { } } };
      function fin() { if (listo) return; listo = true; clearTimeout(tope); clipsActivos = clipsActivos.filter(function (x) { return x !== h; }); resolver(); }
      function callar() {
        listo = listo || !s;   // todavía no había arrancado: ya no suena
        if (!s) { clearTimeout(tope); clipsActivos = clipsActivos.filter(function (x) { return x !== h; }); resolver(); return; }
        try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.012); s.stop(ctx.currentTime + 0.07); } catch (e) { }   // baja en un suspiro: sin chasquido
      }
      clipsActivos.push(h); if (maxMs !== 3000) bajarOtra();   // los toques de botón no bajan la música
      tope = setTimeout(function () { callar(); fin(); }, maxMs || 20000);
      decodificar(url).then(function (b) {
        if (listo) return;
        var c = audioCtx(); if (!c) throw 0;
        s = c.createBufferSource(); g = c.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(salidaVoz(c));
        s.onended = fin; s.start();
      }).catch(function () { if (!listo) clipNormal(url, vol, maxMs).then(fin); });
    });
  }
  function clipNormal(url, vol, maxMs) {
    var pre = listos[url];
    cargar(url);   // para la próxima vez
    return new Promise(function (resolver) {
      // El ya cargado si está libre; si está sonando (dos bolas seguidas), uno nuevo
      var a = pre && pre.paused && clipsActivos.indexOf(pre) < 0 ? pre : new Audio(direccion(url));
      a._url = url;
      if (a === pre) { try { a.currentTime = 0; } catch (e) { } }
      a.volume = vol;
      var listo = false, uso = a._uso = (a._uso || 0) + 1;
      function fin() {
        if (listo) return; listo = true;
        clipsActivos = clipsActivos.filter(function (x) { return x !== a; });
        resolver();
      }
      a.onended = fin; a.onerror = fin;
      a._fin = fin;
      clipsActivos.push(a);
      var p = a.play();
      if (p && p.catch) p.catch(fin);
      // Tope de duración; si el mismo audio ya se volvió a usar, este tope viejo no lo toca
      setTimeout(function () { if (a._uso === uso) { try { a.pause(); } catch (e) { } } fin(); }, maxMs || 20000);
    });
  }

  function fuente() { return cfg.ajustes.fuenteSonido || 'biblioteca'; }
  function volVoz() { return Number(cfg.ajustes.volVoz); }
  function volMus() { return Number(cfg.ajustes.volMusica); }
  function azar(L) { return L[Math.floor(Math.random() * L.length)]; }

  /**
   * ¿Qué archivo suena para este evento?
   * Devuelve { url, dur, origen } o null (entonces se usa la voz sintética o el silencio).
   * origen forzado (para probar): 'biblioteca' | 'paquete' | 'sintetica'; paqId: paquete a usar.
   */
  /** Sonido de la biblioteca: si el operador lo reemplazó (grabó o subió el suyo), suena el suyo */
  function urlBib(id) {
    var propio = cfg.ajustes.paquetePropio && paquetes[cfg.ajustes.paquetePropio];
    return (propio && B.urlPaquete(propio, 'bib_' + id)) || B.urlBiblioteca(id);
  }
  function resolver(slot, vars, origen, paqId) {
    var f = origen || fuente();
    if (f === 'sintetica') return null;
    // Grabaciones propias por momento (hechas desde la lista "Qué suena en cada momento"): mandan sobre la biblioteca
    var propio = cfg.ajustes.paquetePropio && paquetes[cfg.ajustes.paquetePropio];
    var up = propio ? B.urlPaquete(propio, slot) : null;
    if (f === 'paquete') {
      var paq = paquetes[paqId || cfg.ajustes.paqueteSonidos];
      var u = B.urlPaquete(paq, slot);
      if (u) return { url: u, dur: 0, origen: 'paquete' };
      if (origen === 'paquete') return null;
      if (up) return { url: up, dur: 0, origen: 'propia' };
      if (!cfg.ajustes.completarConBiblioteca) return null;
    } else if (up) return { url: up, dur: 0, origen: 'propia' };
    var ids = B.asignacion(cfg, slot).map(function (id) {
      if (id === '@jugador') { var n = vars && vars.n; return n >= 1 && n <= 16 ? 'jugadores_' + n : null; }
      return id;
    }).filter(function (id) { return id && B.clipBiblioteca(id); });
    if (!ids.length) return null;
    var id = azar(ids);
    return { url: urlBib(id), dur: B.clipBiblioteca(id).dur, origen: 'biblioteca' };
  }

  /** Reproduce un evento de voz. Resuelve con lo que sonó: { dur } (dur 0 = voz sintética o grabación) o null si no sonó nada. */
  function voz(slot, vars, estilo, origen, paqId) {
    var r = resolver(slot, vars, origen, paqId);
    if (r) return clip(r.url, volVoz(), 16000).then(function () { return r; });
    var f = origen || fuente();
    // Celebraciones sin sonido asignado: en biblioteca/paquete se quedan en silencio
    if (f !== 'sintetica' && estilo === 'cel') return Promise.resolve(null);
    var celebra = estilo === 'cel';
    return tts(txt(slot, vars), celebra ? 1.3 : 1.0, celebra ? 1.12 : 0.95, volVoz()).then(function () { return { dur: 0, origen: 'sintetica' }; });
  }
  /** Segundos que dura un audio (el real si ya cargó) o una frase dicha por la voz sintética */
  function durAudio(r, frase) {
    if (!r) return 0.8 + String(frase || '').length * 0.075;
    return duraciones[r.url] || r.dur || 3;
  }
  /** Los clips largos de la biblioteca ya traen su música y su celebración. */
  function traeMusica(r) { return r && r.origen === 'biblioteca' && r.dur >= 7; }

  // ------------------------------------------------------------ música
  var musicas = [];

  /** Música incluida, generada en el momento (no usa archivos). */
  function musicaSintetica(tipo, volumen) {
    var c = audioCtx();
    if (!c) return { bajar: function () { }, subir: function () { }, parar: function () { } };
    var master = c.createGain();
    master.gain.value = 0;
    master.connect(c.destination);
    master.gain.linearRampToValueAtTime(volumen * 0.5, c.currentTime + 0.08);

    var ganador = tipo === 'ganador';
    var tempo = ganador ? 132 : 150;
    var corchea = 60 / tempo / 2;
    // Melodía (semitonos sobre Do5) y bajo (sobre Do3)
    var mel = ganador
      ? [0, 4, 7, 12, null, 12, 11, 12, 14, null, 12, 7, 9, 11, 12, null]
      : [0, 4, 7, 12, 7, 12, 16, null, 14, 12, 7, 4, 7, 12, null, null];
    var bajo = ganador ? [0, null, 7, null, 5, null, 7, null] : [0, null, 7, null, 0, null, 7, 9];
    var paso = 0;
    var siguiente = c.currentTime + 0.05;
    var activo = true;
    var ruido = c.createBuffer(1, Math.floor(c.sampleRate * 0.08), c.sampleRate);
    var d = ruido.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);

    function nota(freq, t, dur, forma, vol) {
      var o = c.createOscillator();
      var g = c.createGain();
      o.type = forma; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    }
    function guacharaca(t, vol) {
      var s = c.createBufferSource(); s.buffer = ruido;
      var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 6000; f.Q.value = 1.2;
      var g = c.createGain(); g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(master); s.start(t);
    }
    function bombo(t) {
      var o = c.createOscillator(); var g = c.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
      g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.3);
    }
    function programar() {
      if (!activo) return;
      // Con más de un segundo por delante: si la pantalla se ocupa un momento, la música no se corta
      if (siguiente < c.currentTime) siguiente = c.currentTime + 0.05;
      while (siguiente < c.currentTime + 1.3) {
        var m = mel[paso % mel.length];
        if (m != null) {
          var f = 523.25 * Math.pow(2, m / 12);
          nota(f, siguiente, corchea * 1.6, 'square', 0.16);
          nota(f * 2, siguiente, corchea * 1.2, 'triangle', 0.08);
        }
        var bj = bajo[paso % bajo.length];
        if (bj != null) nota(130.81 * Math.pow(2, bj / 12), siguiente, corchea * 1.8, 'sawtooth', 0.14);
        if (paso % 4 === 0) bombo(siguiente);
        guacharaca(siguiente, paso % 2 ? 0.25 : 0.45);
        siguiente += corchea;
        paso++;
      }
    }
    var timer = setInterval(programar, 60);
    programar();
    var h = {
      bajar: function () { master.gain.cancelScheduledValues(c.currentTime); master.gain.linearRampToValueAtTime(volumen * 0.18, c.currentTime + 0.15); },
      subir: function () { master.gain.cancelScheduledValues(c.currentTime); master.gain.linearRampToValueAtTime(volumen * 0.5, c.currentTime + 0.3); },
      parar: function (ms) {
        if (!activo) return; activo = false; clearInterval(timer);
        var t = (ms == null ? 700 : ms) / 1000;
        master.gain.cancelScheduledValues(c.currentTime);
        master.gain.setValueAtTime(master.gain.value, c.currentTime);
        master.gain.linearRampToValueAtTime(0, c.currentTime + t);
        setTimeout(function () { try { master.disconnect(); } catch (e) { } }, t * 1000 + 300);
        musicas = musicas.filter(function (x) { return x !== h; });
      }
    };
    musicas.push(h);
    return h;
  }

  /** La misma, por la salida mezclada (Android) */
  function musicaMezclada(url, volumen) {
    var c = audioCtx(), g = c.createGain(), s = null, activo = true; g.gain.value = volumen; g.connect(c.destination);
    var a = function (v, ms) { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(v, c.currentTime, ms / 3000); };
    decodificar(url).then(function (b) { if (!activo) return; s = c.createBufferSource(); s.buffer = b; s.connect(g); s.start(); }).catch(function () { });
    var h = {
      bajar: function () { a(volumen * 0.35, 150); },
      subir: function () { a(volumen, 300); },
      parar: function (ms) {
        if (!activo) return; activo = false; ms = ms == null ? 700 : ms; a(0, ms);
        setTimeout(function () { try { if (s) s.stop(); g.disconnect(); } catch (e) { } }, ms + 100);
        musicas = musicas.filter(function (x) { return x !== h; });
      }
    };
    musicas.push(h);
    return h;
  }

  /** Música desde archivo subido (modo personalizado). */
  function musicaArchivo(url, volumen) {
    cargar(url);
    if (MEZCLADO && !falla[url]) return musicaMezclada(url, volumen);
    var a = new Audio(direccion(url));
    a.volume = volumen;
    var p = a.play(); if (p && p.catch) p.catch(function () { });
    var fade = null;
    function rampa(destino, ms, alFinal) {
      clearInterval(fade);
      var ini = a.volume, pasos = Math.max(1, Math.round(ms / 40)), n = 0;
      fade = setInterval(function () {
        n++; a.volume = Math.max(0, Math.min(1, ini + (destino - ini) * n / pasos));
        if (n >= pasos) { clearInterval(fade); if (alFinal) alFinal(); }
      }, 40);
    }
    var h = {
      bajar: function () { rampa(volumen * 0.35, 150); },
      subir: function () { rampa(volumen, 300); },
      parar: function (ms) {
        rampa(0, ms == null ? 700 : ms, function () { try { a.pause(); } catch (e) { } });
        musicas = musicas.filter(function (x) { return x !== h; });
      }
    };
    musicas.push(h);
    return h;
  }

  /** Música de celebración: la del paquete si la trae; si no, la generada. */
  function musica(slot, tipo, origen, paqId) {
    bajarOtra();
    var f = origen || fuente();
    var u = f === 'paquete' ? B.urlPaquete(paquetes[paqId || cfg.ajustes.paqueteSonidos], slot) : null;
    return u ? musicaArchivo(u, volMus()) : musicaSintetica(tipo, volMus());
  }
  /** ¿Se agrega música a esta celebración? */
  function conMusica(slot) {
    if (!cfg.ajustes.musicaCelebracion) return false;
    if (fuente() === 'sintetica') return true;
    // En biblioteca los clips ya traen música; solo se agrega la del paquete si existe
    return fuente() === 'paquete' && !!B.urlPaquete(paquetes[cfg.ajustes.paqueteSonidos], slot);
  }

  // ------------------------------------------------------------ cola de sonidos
  var cola = [];
  var corriendo = false;
  function encolar(tarea) {
    cola.push(tarea);
    if (!corriendo) correr();
  }
  var soltarTarea = null;   // termina ya la tarea que suena (al cortar)
  function correr() {
    corriendo = true;
    var t = cola.shift();
    if (!t) { corriendo = false; soltarTarea = null; return; }
    var hecho = false;
    function siguiente() { if (hecho) return; hecho = true; soltarTarea = null; correr(); }
    soltarTarea = siguiente;
    Promise.resolve().then(function () { return t(cola.length); }).catch(function (e) { console.warn(e); }).then(siguiente);
  }
  var generacion = 0;
  /** Calla todo lo que suena o espera turno (una bola nueva no espera a que termine el sonido anterior) */
  var turnoSerie = 0, turnoEspera = false;   // el último turno pedido, y si aún no ha empezado a sonar
  function cortar() {
    generacion++; turnoEspera = false; sonandoInicio = false; celebracion = false;
    cola.length = 0;
    clipsActivos.slice().forEach(function (a) { try { a.pause(); } catch (e) { } if (a._fin) a._fin(); });
    if (pendientesVozHay()) callarTts();
    musicas.slice().forEach(function (m) { m.parar(250); });
    // La tarea que estaba sonando se suelta ya: lo nuevo suena en el momento, no detrás
    if (soltarTarea) soltarTarea();
  }
  function pendientesVozHay() { return Object.keys(pendientesVoz).length > 0; }
  /** Deja cargados los sonidos de los puntajes y celebraciones del tablero */
  var precargaT = null;
  function precargar() {
    clearTimeout(precargaT);
    precargaT = setTimeout(function () {
      var sirven = {}, poner = function (u, ya) { if (u) { sirven[u] = 1; cargar(u, ya); } };
      var momento = function (sl, ya) {
        try { var r = resolver(sl, { valor: 0, nombre: '' }); if (r) poner(r.url, ya); } catch (e) { }
        // Todos los clips que pueden tocar (se elige uno al azar al sonar): así ninguno llega tarde
        try {
          if (fuente() !== 'sintetica') B.asignacion(cfg, sl).forEach(function (id) {
            if (id === '@jugador') { for (var n = 1; n <= Math.max(8, Math.min(16, (cfg.jugadores || []).length)); n++) if (B.clipBiblioteca('jugadores_' + n)) poner(urlBib('jugadores_' + n)); }
            else if (B.clipBiblioteca(id)) poner(urlBib(id), ya);
          });
        } catch (e) { }
      };
      // Primero lo que suena al instante con cada bola; después el resto
      var vistos = {}; (cfg.tablero || []).map(function (h) { return h.valor; }).concat([200, 250, 300, 350, 400, 450, 500, 550, 600]).forEach(function (v) { if (!vistos[v]) { vistos[v] = 1; momento('voz_v' + v, true); } });
      momento('perdida', true); momento('menu', true); for (var q = 5; q > 0; q--) momento('cuenta_' + q, true);
      ['inicio', 'turno', 'cel_rana', 'cel_botella', 'cel_ranita', 'cel_alto', 'cel_monona', 'cel_ganador', 'gano', 'llego', 'blanqueo', 'se_paso', 'loteria', 'empate', 'cero', 'credito'].forEach(function (x) { momento(x); });
      Object.keys(vistos).forEach(function (v) { momento('cel_v' + v); });
      (cfg.jugadores || []).forEach(function (j) { poner(B.urlMedia(cfg, 'nombre_' + j.id)); });
      if (fuente() === 'paquete') ['mus_cel', 'mus_ganador'].forEach(function (x) { poner(B.urlPaquete(paquetes[cfg.ajustes.paqueteSonidos], x)); });
      soltarViejos(sirven);
    }, 400);
  }
  function esperarLibre(maxMs) {
    var ini = Date.now();
    return new Promise(function (r) {
      (function revisar() {
        if ((!corriendo && cola.length === 0) || Date.now() - ini > maxMs) r();
        else setTimeout(revisar, 120);
      })();
    });
  }

  /** ¿Qué espacio de celebración le toca a este tiro? */
  function slotCelebracion(hueco) {
    var porValor = 'cel_v' + hueco.valor;
    if (fuente() === 'paquete' && B.urlPaquete(paquetes[cfg.ajustes.paqueteSonidos], porValor)) return porValor;
    if (hueco.tipo === 'rana') return 'cel_rana';
    if (hueco.tipo === 'botella') return 'cel_botella';
    if (hueco.tipo === 'ranita') return 'cel_ranita';
    if (hueco.valor >= Number(cfg.ajustes.celebrarDesde)) return 'cel_alto';
    return null;
  }

  /** Celebración con música opcional que baja mientras habla la voz. */
  function celebrar(slot, vars, musSlot, tipoMus, durMus) {
    var g = generacion;
    var m = conMusica(musSlot) ? musica(musSlot, tipoMus) : null;
    if (m) m.bajar();
    return voz(slot, vars, 'cel').then(function () {
      if (!m) return;
      if (g !== generacion) { m.parar(200); return; }
      m.subir(); return esperar(durMus).then(function () { m.parar(1200); });
    });
  }
  /** Lo importante (moñona, se pasó, blanqueo, lotería) suena en el momento: corta lo que venía sonando */
  var ahoraT = 0, sonandoInicio = false, celebracion = false;
  function ahora(tarea) { cortar(); ahoraT = Date.now(); var g = generacion; encolar(function (n) { if (g === generacion) return tarea(n); }); }

  /** "Wah wah": tres notas que bajan (se oye al instante, sin archivos) */
  function trompetaTriste() {
    var c = audioCtx(); if (!c) return Promise.resolve();
    bajarOtra(1800);
    var t = c.currentTime + 0.02, vol = Math.max(0.05, volVoz()) * 0.35;
    [[392, 0.22], [370, 0.22], [349, 0.55]].forEach(function (n, i) {
      var o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 1400;
      var ini = t + i * 0.26;
      o.frequency.setValueAtTime(n[0], ini);
      if (i === 2) { o.frequency.linearRampToValueAtTime(n[0] * 0.94, ini + n[1]); }
      g.gain.setValueAtTime(0, ini); g.gain.linearRampToValueAtTime(vol, ini + 0.03); g.gain.setValueAtTime(vol, ini + n[1] - 0.06); g.gain.linearRampToValueAtTime(0, ini + n[1]);
      o.connect(f); f.connect(g); g.connect(c.destination); o.start(ini); o.stop(ini + n[1] + 0.05);
    });
    return esperar(1150);
  }

  var ruidoP = null, truenoT = 0;
  var Sonido = {
    configurar: function (c) { cfg = c; precargar(); },
    precargar: precargar,
    /** Lista de paquetes de la máquina (para el paquete activo y para probar otros). */
    paquetes: function (lista) { paquetes = {}; (lista || []).forEach(function (p) { paquetes[p.id] = p; }); precargar(); },
    desbloquear: audioCtx,
    vozFin: vozFin,
    esperarLibre: esperarLibre,

    /** Un tiro: voz del puntaje + (celebración + música). Devuelve true si hubo celebración. */
    tiro: function (hueco, jugador) {
      var celSlot = slotCelebracion(hueco);
      // El puntaje suena en el momento: lo que siga sonando del tiro o del turno anterior se corta
      cortar();
      var g = generacion;
      encolar(function (pendientes) {
        if (g !== generacion) return;
        var celebra = celSlot && pendientes === 0;
        var m = null, ini = Date.now();
        // La rana: primero la voz del puntaje ("doscientos", o tu grabación) y luego su celebración (Rana 1, 2 o 3, o la tuya)
        if (hueco.tipo === 'rana') {
          var rVoz = resolver('voz_v' + hueco.valor, { valor: hueco.valor });
          var rRana = resolver('cel_rana', { nombre: jugador.nombre, valor: hueco.valor });
          var pv = rVoz ? clip(rVoz.url, volVoz(), 16000) : voz('voz_v' + hueco.valor, { valor: hueco.valor }, 'base');
          return pv.then(function () {
            if (!rRana || g !== generacion || traeMusica(rVoz)) return;
            var mr = conMusica('mus_cel') ? musica('mus_cel', 'cel') : null; if (mr) mr.bajar();
            return clip(rRana.url, volVoz(), 16000).then(function () { if (mr && g === generacion) { mr.subir(); return esperar(1500).then(function () { mr.parar(900); }); } if (mr) mr.parar(300); });
          });
        }
        var rPuntos = resolver('voz_v' + hueco.valor, { valor: hueco.valor });
        if (traeMusica(rPuntos)) {
          // El clip de fábrica ya celebra; si el paquete trae su propia celebración, también suena
          var rCel = celebra ? resolver(celSlot, { nombre: jugador.nombre, valor: hueco.valor }) : null;
          return clip(rPuntos.url, volVoz(), 16000).then(function () { if (rCel && rCel.origen === 'paquete' && g === generacion) return clip(rCel.url, volVoz(), 16000); });
        }
        if (celebra && conMusica('mus_cel')) { m = musica('mus_cel', 'cel'); m.bajar(); }
        var p = rPuntos ? clip(rPuntos.url, volVoz(), 16000) : voz('voz_v' + hueco.valor, { valor: hueco.valor }, 'base');
        return p
          .then(function () { if (celebra && g === generacion) return voz(celSlot, { nombre: jugador.nombre, valor: hueco.valor }, 'cel'); })
          .then(function () {
            if (!m || g !== generacion) return;
            m.subir();
            var resta = 3200 - (Date.now() - ini);
            return esperar(Math.max(600, resta)).then(function () { m.parar(900); });
          });
      });
      return !!celSlot;
    },

    /** Cambio de turno. n = número del jugador en la partida (1…16), para la biblioteca. */
    /** empieza(ms): se llama en el momento en que arranca la voz, para que el anuncio en pantalla salga con ella */
    turno: function (jugador, n, empieza) {
      // El audio va con la acción: al cambiar de jugador se calla lo que venga sonando. Solo se deja terminar lo que nació en
      // esta misma jugada: la moñona y la lotería completas (son celebración) y el blanqueo hasta 2,8 s.
      var junto = !turnoEspera && (corriendo || cola.length > 0) && (sonandoInicio || Date.now() - ahoraT < 250), largo = junto && !sonandoInicio && !celebracion;
      if (!junto) cortar();
      if (!cfg.ajustes.decirTurno) { if (empieza) encolar(function () { empieza(0); }); return; }
      turnoEspera = true;
      var g = generacion, serie = ++turnoSerie, vale = function () { return g === generacion && serie === turnoSerie; };
      // Se deja listo mientras termina lo que suena
      if (fuente() !== 'sintetica') { var ya = B.urlMedia(cfg, 'nombre_' + jugador.id); if (!ya) { var rt = resolver('turno', { n: n }); ya = rt && rt.url; } adelantar(ya); }
      encolar(function () {
        if (!vale()) return;
        turnoEspera = false;
        var nombre = B.urlMedia(cfg, 'nombre_' + jugador.id);
        if (empieza) empieza(1000 * durAudio(nombre ? null : resolver('turno', { n: n }), txt('turno', { nombre: jugador.nombre })));
        if (nombre && fuente() !== 'sintetica') {
          // Nombre grabado: "Turno de" (del paquete o voz) + el nombre
          var r = fuente() === 'paquete' ? resolver('turno', {}, 'paquete') : null;
          var antes = r ? clip(r.url, volVoz()) : tts(txt('turno', { nombre: '' }).replace(/\s+$/, ''), 1, 0.95, volVoz());
          return antes.then(function () { if (vale()) return clip(nombre, volVoz()); });
        }
        return voz('turno', { nombre: jugador.nombre, n: n }, 'base');
      });
      if (largo) setTimeout(function () { if (turnoEspera && vale()) { musicas.slice().forEach(function (m) { m.parar(250); }); Sonido.saltar(); } }, 2800);
    },

    /**
     * La ruleta girando: un golpe por cada división que pasa bajo la flecha, con la misma curva de frenado de la imagen.
     * Todos se programan de una en la salida de audio: aunque la pantalla se ocupe, no se atrasan ni se cortan.
     */
    ruletaGira: function (giro, seg, dur, curva, ini) {
      Sonido.ruletaPara(); bajarOtra(dur * 1000 + 900);
      var c = audioCtx(); if (!c || !fx.tic || (c.state !== 'running' && !dormida) || !(volMus() > 0)) return;
      var sale = c.createGain(); sale.gain.value = 1; sale.connect(c.destination); giraSuena = sale;
      var t0 = c.currentTime + 0.03 - Math.min(0.12, c.outputLatency || c.baseLatency || 0), antes = -1, vol = 0.3 + 0.6 * volMus();
      // La división está a media casilla del número: se cruza en seg/2, seg*3/2… (contando desde donde arrancó)
      for (var a = ((seg / 2 - (ini || 0)) % seg + seg) % seg; a < giro; a += seg) {
        var t = tiempoCurva(a / giro, curva) * dur; if (t - antes < 0.05) continue;   // muy rápido no se distinguen: suena parejo
        var hueco = antes < 0 ? 0.05 : t - antes; antes = t;
        var b = c.createBufferSource(), g = c.createGain(); b.buffer = fx.tic;
        b.playbackRate.value = 1.12 - Math.min(0.3, hueco * 0.5); g.gain.value = vol * (0.5 + Math.min(0.5, hueco * 1.6));
        b.connect(g); g.connect(sale); b.start(Math.max(c.currentTime, t0 + t));
      }
    },
    ruletaPara: function () { var s = giraSuena; giraSuena = null; if (s) { try { s.gain.setTargetAtTime(0, ctx.currentTime, 0.03); setTimeout(function () { s.disconnect(); }, 300); } catch (e) { } } },
    /**
     * Cayó la ruleta: fanfarria, la voz canta los puntos y luego la celebración (la de la rana o la de tiro alto, la que esté puesta).
     * En el descuento, las trompetas tristes y lo que se resta.
     */
    premio: function (valor, resta, tipo) {
      ahora(function () {
        var g = generacion;
        if (resta) return trompetaTriste().then(function () { if (g === generacion) return tts('Menos ' + valor, 1.1, 1, volVoz()); });
        if (tipo === 'perdido') return trompetaTriste();   // se pasó de la meta: no hay nada que celebrar
        tocarFx('premio', 0.3 + 0.55 * volMus());
        var r = resolver('voz_v' + valor, { valor: valor });
        return esperar(650).then(function () {
          if (g !== generacion) return;
          return r ? clip(r.url, volVoz(), 16000) : tts(String(valor), 1.1, 1, volVoz());
        }).then(function () {
          if (g !== generacion || traeMusica(r)) return;
          var slot = tipo === 'ranitas' ? 'cel_ranita' : tipo === 'fondo' ? 'cel_rana' : 'cel_alto', c = resolver(slot, { valor: valor }) || resolver('cel_rana', { valor: valor });
          if (c) return clip(c.url, volVoz(), 12000);
        });
      });
    },

    /** Inicio de partida. Suena ya y devuelve cuántos ms dura, para que la pantalla se arme al mismo ritmo */
    inicio: function () {
      var r = resolver('inicio', {}), s = Math.min(12, durAudio(r, txt('inicio', {})));
      // El audio de la biblioteca termina con una cola suave: el anuncio del jugador entra sobre ella, sin silencio en medio
      var util = (r && r.origen === 'biblioteca' && s >= 6 ? s - 1.1 : s) * 1000;
      ahora(function () {
        if (!r) return voz('inicio', {}, 'base');
        return Promise.race([clip(r.url, volVoz(), 16000), util < s * 1000 ? esperar(util) : new Promise(function () { })]);
      });
      sonandoInicio = true; encolar(function () { sonandoInicio = false; });
      return util;
    },
    /** ¿Ya se sabe si el sonido del video está listo? */
    introLista: function () { return !MEZCLADO || !!intro || introFalla; },
    /** true si el video va en silencio y su sonido lo pone la salida mezclada */
    introAparte: function () { return !!intro; },
    /** Mantiene el sonido pegado a la imagen: arranca, se detiene y se corrige con ella */
    introSigue: function (v, vol) {
      var c = audioCtx(); if (!c || !intro) return;
      var x = introSuena, va = v.currentTime + 0.03;
      if (x && (v.paused || v.ended)) { Sonido.introPara(); return; }
      if (v.paused || v.ended || va < 0.04 || va >= intro.duration || c.state !== 'running') return;
      if (x && Math.abs(c.currentTime - x.t0 - va) < 0.22) return;
      Sonido.introPara(); bajarOtra((intro.duration - va) * 1000);
      var s = c.createBufferSource(), g = c.createGain(); s.buffer = intro; g.gain.value = vol; s.connect(g); g.connect(c.destination);
      s.start(0, va); introSuena = { s: s, g: g, t0: c.currentTime - va };
    },
    introPara: function (suave) {
      var x = introSuena; introSuena = null; if (!x) return; bajadaHasta = Date.now() + 900;
      try { x.g.gain.setTargetAtTime(0, ctx.currentTime, suave ? 0.12 : 0.02); x.s.stop(ctx.currentTime + (suave ? 0.7 : 0.12)); } catch (e) { }
    },
    /** Calla las voces y la música que venían, sin tocar la ruleta */
    callarAntes: cortar,
    /** Corta lo que suena ahora y sigue con lo que viene en la cola */
    saltar: function () {
      clipsActivos.slice().forEach(function (a) { try { a.pause(); } catch (e) { } if (a._fin) a._fin(); });
      callarTts(); if (soltarTarea) soltarTarea();
    },

    /** Pólvora: el trueno de un volador al reventar, con su chisporroteo. Hecho al instante, sin archivos */
    polvora: function (fuerza) {
      var c = audioCtx(); if (!c || Date.now() - truenoT < 170) return;
      truenoT = Date.now();
      if (!ruidoP) { ruidoP = c.createBuffer(1, Math.floor(c.sampleRate * 1.4), c.sampleRate); var dt = ruidoP.getChannelData(0); for (var i = 0; i < dt.length; i++) dt[i] = Math.random() * 2 - 1; }
      var t = c.currentTime + .01, vol = Math.max(.05, volMus()) * (fuerza || 1), pan = c.createStereoPanner ? c.createStereoPanner() : null, sal = c.createGain();
      sal.gain.value = vol; if (pan) { pan.pan.value = Math.random() * 1.4 - .7; sal.connect(pan); pan.connect(c.destination); } else sal.connect(c.destination);
      var n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = ruidoP; f.type = 'lowpass';
      f.frequency.setValueAtTime(1500 + Math.random() * 900, t); f.frequency.exponentialRampToValueAtTime(110, t + .8);
      g.gain.setValueAtTime(.95, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.05); n.connect(f); f.connect(g); g.connect(sal); n.start(t); n.stop(t + 1.1);
      var o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + .35); og.gain.setValueAtTime(.8, t); og.gain.exponentialRampToValueAtTime(.001, t + .45); o.connect(og); og.connect(sal); o.start(t); o.stop(t + .5);
      for (var k = 0; k < 7; k++) { var q = c.createBufferSource(), h = c.createBiquadFilter(), hg = c.createGain(), tk = t + .3 + Math.random() * .8; q.buffer = ruidoP; h.type = 'highpass'; h.frequency.value = 3200; hg.gain.setValueAtTime(.16 + Math.random() * .16, tk); hg.gain.exponentialRampToValueAtTime(.001, tk + .05); q.connect(h); h.connect(hg); hg.connect(sal); q.start(tk, Math.random()); q.stop(tk + .06); }
    },

    monona: function (jugador) {
      ahora(function () { return celebrar('cel_monona', { nombre: jugador.nombre }, 'mus_cel', 'cel', 2500); });
      celebracion = true;
    },

    /**
     * Ganador: primero QUÉ (el audio "Ganó") y luego QUIÉN (su nombre grabado, o "¡Ganó Brian!"), y al final la celebración con música.
     * info: { n: número del jugador en la partida, puesto, frase: 'meta' cuando llegó y espera que cierre la ronda }
     */
    ganador: function (jugador, info) {
      info = info || {};
      Sonido.detenerTodo();
      var g = generacion;
      if (info.callado) return;   // ya se nombró y se celebró cuando ganó: aquí solo se ven los resultados
      encolar(function () {
        if (!jugador) return;
        var vale = function () { return g === generacion; };
        // Nunca se usa aquí el audio "Jugador N": es el del cambio de turno y suena como si le tocara lanzar.
        // Se dice primero que ganó y luego quién: "¡Ganador! … Brian"
        var nombre = B.urlMedia(cfg, 'nombre_' + jugador.id), r = resolver('gano', { nombre: jugador.nombre });
        return esperar(300).then(function () { if (vale() && r) return clip(r.url, volVoz(), 8000); }).then(function () {
          if (!vale()) return;
          if (nombre && fuente() !== 'sintetica') return (r ? Promise.resolve() : tts('¡Ganó!', 1.15, 1.05, volVoz())).then(function () { if (vale()) return clip(nombre, volVoz(), 6000); });
          return tts('¡Ganó ' + jugador.nombre + '!', 1.15, 1.05, volVoz());
        }).then(function () { if (vale()) return celebrar('cel_ganador', { nombre: jugador.nombre }, 'mus_ganador', 'ganador', 6000); });
      });
    },

    credito: function () {
      var r = resolver('credito', {});
      if (r) { clip(r.url, volVoz(), 4000); return; }
      Sonido.efecto('credito');
      if (fuente() === 'sintetica') encolar(function () { return voz('credito', {}, 'base'); });
    },

    /**
     * Probar desde el celular.
     *   origen 'biblioteca' | 'paquete' | 'sintetica' (+ paquete: id)   suena el evento con esa fuente
     *   clip: id                                                       suena un clip de la biblioteca
     */
    probar: function (slot, origen, vars, paqId, clipId) {
      Sonido.detenerTodo();
      encolar(function () {
        if (clipId) return B.clipBiblioteca(clipId) ? clip(urlBib(clipId), volVoz(), 16000) : null;
        if (origen === 'media') { var um = B.urlMedia(cfg, slot); return um ? clip(um, volVoz(), 16000) : null; }
        if (/^mus_/.test(slot)) {
          var m = musica(slot, slot === 'mus_ganador' ? 'ganador' : 'cel', origen, paqId);
          return esperar(5000).then(function () { m.parar(800); });
        }
        var estilo = /^cel_/.test(slot) ? 'cel' : 'base';
        var v = vars || {}; if (v.n == null) v.n = 1; if (v.valor == null) { var mm = /^voz_v(\d+)$/.exec(slot); v.valor = mm ? mm[1] : ''; }
        return voz(slot, v, estilo, origen, paqId);
      });
    },

    /** Evento simple con voz (y música opcional): blanqueo, se pasó, lotería… */
    evento: function (slot, vars, musicaExtra) {
      ahora(function () {
        if (musicaExtra) return celebrar(slot, vars, 'mus_cel', 'cel', 2200);
        return voz(slot, vars, slot === 'blanqueo' ? 'cel' : 'base');
      });
      celebracion = !!musicaExtra;
    },
    /**
     * Bola perdida (no le atinó a nada): la grabación o voz asignada a "Bola perdida";
     * si no hay ninguna, un "uy" corto de trompeta triste para que nunca quede en silencio.
     */
    perdida: function (jugador) {
      ahora(function () {
        var r = resolver('perdida', { nombre: jugador ? jugador.nombre : '' });
        if (r) return clip(r.url, volVoz(), 6000);
        if (fuente() === 'sintetica') return tts(txt('perdida', {}), 0.9, 1, volVoz());
        return trompetaTriste();
      });
    },
    /** Sonido de los botones de la máquina: suena al oprimir. Si hay un sonido de menú grabado por el dueño, manda ese */
    boton: function (act) {
      var r = null; try { r = resolver('menu', {}); } catch (e) { }
      if (r && (r.origen === 'paquete' || r.origen === 'propia')) { clip(r.url, volMus() * 0.8 + 0.2, 3000); return; }
      tocarFx(act === 'B' ? 'aceptar' : 'cambiar', 0.2 + 0.45 * volMus());
    },
    /** Hace f sin repetir el efecto de menú (el botón que la disparó ya sonó) */
    sinEfectoMenu: function (f) { sinMenu = true; try { f(); } finally { sinMenu = false; } },
    /** Los golpes de la entrada del inicio, en una sola pista. Devuelve cuántos ms tarda en oírse, para mover la imagen a la par */
    entrada: function () {
      entradaSuena = tocarFx('entrada', 0.9 * volMus());
      return entradaSuena ? Math.min(120, Math.round(1000 * (ctx.outputLatency || ctx.baseLatency || 0))) : 0;
    },
    /** Las bolas y chispas de la transición. false si no se pudo (se usa el archivo directo) */
    bolas: function () { return !(volMus() > 0) || !!(ctx && ctx.state === 'running' && tocarFx('bolas', Math.min(1, volMus()))); },
    /**
     * Los últimos segundos del desafío: 5, 4, 3, 2, 1. Va por fuera de la cola: ni espera a que termine otro sonido ni lo corta
     * una bola que entre en ese momento, y lo demás que suene baja para que se oiga.
     */
    cuenta: function (n) {
      var slot = 'cuenta_' + n, r = resolver(slot, {});
      clipsActivos.forEach(function (h) { if (h.bajar) h.bajar(); else if ('volume' in h) h.volume = Math.min(h.volume, volVoz() * 0.3); });
      musicas.forEach(function (m) { m.bajar(); });
      bajarOtra(1300);
      if (!r) { if (pendientesVozHay()) callarTts(); tts(txt(slot, {}), 1.1, 1.1, volVoz()); return; }
      if (!MEZCLADO || falla[r.url]) { var a = new Audio(direccion(r.url)); a.volume = volVoz(); var p = a.play(); if (p && p.catch) p.catch(function () { }); return; }
      var t0 = Date.now();
      decodificar(r.url).then(function (b) {
        if (Date.now() - t0 > 700) return;   // tarde ya no sirve: viene el siguiente número
        var c = audioCtx(), s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = volVoz(); s.connect(g); g.connect(salidaVoz(c)); s.start();
      }).catch(function () { });
    },
    /** Se acabó el tiempo del desafío */
    tiempo: function () { tocarFx('tiempo', 0.35 + 0.6 * volMus()); },
    destello: function () { tocarFx('destello', 0.85 * volMus()); },
    cortarEntrada: function () {
      var e = entradaSuena; entradaSuena = null; if (!e) return;
      try { e.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); e.s.stop(ctx.currentTime + 0.3); } catch (x) { }
    },
    /** Sonido corto inmediato (crédito, menú) sin hacer cola */
    efecto: function (tipo) {
      if (tipo === 'menu' && sinMenu) return;   // el botón ya sonó
      if (tipo === 'menu') { var r = resolver('menu', {}); if (r) { clip(r.url, volMus() * 0.8 + 0.2, 3000); return; } }
      var c = audioCtx(); if (!c) return;
      var o = c.createOscillator(), g = c.createGain(); o.type = 'triangle';
      var t = c.currentTime; var notas = tipo === 'credito' ? [988, 1319, 1760] : tipo === 'error' ? [220, 180] : [660];
      notas.forEach(function (f, i) { o.frequency.setValueAtTime(f, t + i * 0.08); });
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 * volMus() + 0.05, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12 + notas.length * 0.08);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.2 + notas.length * 0.08);
    },
    ocupado: function () { return corriendo || cola.length > 0; },

    detenerTodo: function () {
      Sonido.ruletaPara();
      callarTts(); cortar();
    }
  };

  window.Sonido = Sonido;
})();
