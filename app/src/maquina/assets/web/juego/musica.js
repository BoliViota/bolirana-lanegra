/*
 * Música en la máquina: buscar, poner y guardar canciones (DMusic) con solo los dos botones.
 * CAMBIAR mueve, ACEPTAR elige. Se abre desde el menú de la partida y desde Partida nueva; un toque de los dos botones la cierra.
 * Usa la misma API que el celular: /api/musica/buscar, enspotify, datos (sonar/cola), bajar, descargas, guardada.
 */
(function () {
  'use strict';
  var B = window.BLBase, api = B.api;
  var NOTA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M9 18V5l12-2v13"/></svg>';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // Teclado: se escoge la fila con CAMBIAR y se entra con ACEPTAR; adentro CAMBIAR pasa de letra y ACEPTAR la escribe
  var FILAS = [
    { id: 'res' },
    { id: 'l', teclas: 'ABCDEFGH'.split('') },
    { id: 'l', teclas: 'IJKLMNÑO'.split('') },
    { id: 'l', teclas: 'PQRSTUVW'.split('') },
    { id: 'l', teclas: ['X', 'Y', 'Z', ' ', '⌫'] },
    { id: 'n', teclas: '0123456789'.split('') },
    { id: 'fin' }
  ];
  var NOMBRE_TECLA = { ' ': 'Espacio', '⌫': 'Borrar' };

  var S = {
    abierta: false, vista: 'menu', sel: 0, pila: [],
    q: '', fila: 1, enFila: false, col: 0,
    res: null, buscando: false, error: '', n: 0, t: 0, revisa: false, sinSpotify: false,
    gu: null, dm: null, cancion: null, ops: null, aviso: '', avisoT: 0, poll: 0
  };

  // ------------------------------------------------------------ datos
  function simple(s) {
    s = String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    var r = s.replace(/[(\[].*?[)\]]/g, ' ').replace(/ - .*$/, ' ').replace(/[^a-z0-9ñ]+/g, ' ').trim();
    return r || s.replace(/[^a-z0-9ñ]+/g, ' ').trim();
  }
  function clave(c) { return simple(c.t) + '|' + simple(c.a); }
  function guardadaDe(c) {
    if (!S.gu || !c) return null;
    var k = clave(c), p = k.split('|');
    return S.gu.canciones.filter(function (x) { return clave(x) === k; })[0] ||
      S.gu.canciones.filter(function (x) { var q = clave(x).split('|'); return q[0] === p[0] && (!p[1] || !q[1]); })[0] || null;
  }
  function bajadaDe(c) { if (!S.dm || !c) return null; var k = clave(c); return S.dm.trabajos.filter(function (x) { return clave(x) === k; })[0] || null; }
  function activas() { return S.dm ? S.dm.trabajos.filter(function (x) { return ['lista', 'fallo', 'cancelada'].indexOf(x.estado) < 0; }) : []; }

  function traerGuardada() { return api.get('/api/musica/guardada').then(function (r) { if (r && r.canciones) { S.gu = r; pintar(); } }).catch(function () { }); }
  var listasAntes = -1;
  function traerDescargas() {
    return api.get('/api/musica/descargas').then(function (r) {
      if (!r || !r.trabajos) return;
      S.dm = r;
      var listas = r.trabajos.filter(function (x) { return x.estado === 'lista'; }).length;
      if (listas !== listasAntes) { listasAntes = listas; traerGuardada(); }
      pintar();
    }).catch(function () { });
  }

  function avisar(t, ms) { S.aviso = t; clearTimeout(S.avisoT); S.avisoT = setTimeout(function () { S.aviso = ''; pintar(); }, ms || 2600); pintar(); }

  function buscar() {
    clearTimeout(S.t);
    var q = S.q.trim();
    if (q.length < 2) { S.n++; S.res = null; S.buscando = false; S.error = ''; pintar(); return; }
    S.t = setTimeout(function () {
      var n = ++S.n; S.buscando = true; S.error = ''; pintar();
      api.get('/api/musica/buscar?q=' + encodeURIComponent(q)).then(function (r) {
        if (n !== S.n) return;
        S.buscando = false; S.res = (r && r.canciones) || []; S.error = r && r.error || ''; S.revisa = false; S.sinSpotify = false;
        pintar();
        // Como en el celular: la máquina mira en Spotify cuáles están (verde) y cuáles no (solo para descargar)
        if (!S.res.length || S.error) return;
        setTimeout(function () {
          if (n !== S.n) return;
          S.revisa = true; pintar();
          api.get('/api/musica/enspotify?q=' + encodeURIComponent(q)).then(function (s) {
            if (n !== S.n) return;
            S.revisa = false;
            if (s && s.canciones && s.canciones.length && !s.sinRevisar) S.res = s.canciones; else S.sinSpotify = true;
            pintar();
          }).catch(function () { if (n === S.n) { S.revisa = false; S.sinSpotify = true; pintar(); } });
        }, 900);
      }).catch(function () { if (n === S.n) { S.buscando = false; S.res = []; S.error = 'No se pudo buscar'; pintar(); } });
    }, 700);
  }

  function datos(op, d, dicho) {
    return api.post('/api/musica/datos', Object.assign({ op: op }, d || {})).then(function (r) {
      if (!r || !r.ok) { avisar((r && r.error) || 'No se pudo'); return false; }
      if (dicho) avisar(dicho); return true;
    }).catch(function () { avisar('No se pudo'); return false; });
  }
  function bajar(c) {
    return api.post('/api/musica/bajar', { cancion: c }).then(function (r) {
      if (!r || !r.ok) { avisar((r && r.error) || 'No se pudo bajar'); return; }
      S.dm = r;
      avisar(r.nuevas ? 'Bajando a la máquina: ' + c.t : r.ya ? 'Ya está guardada en la máquina' : 'Ya se está bajando');
    }).catch(function () { avisar('No se pudo bajar'); });
  }
  function accionDescarga(op, id) {
    return api.post('/api/musica/descargas', { op: op, id: id }).then(function (r) { if (r && r.ok) { S.dm = r; pintar(); } else avisar((r && r.error) || 'No se pudo'); }).catch(function () { });
  }

  // Carátulas: las de la máquina (/api/...) se piden por la API (la pantalla no es una página del servidor)
  var caras = {}, pidiendo = {};
  function cara(c) {
    var u = c && c.c;
    if (!u) return '';
    if (!/^\/api\//.test(u)) return u;
    if (caras[u]) return caras[u];
    if (!pidiendo[u]) {
      pidiendo[u] = 1;
      api.pedir('GET', u).then(function (r) {
        var bytes = r.ab ? new Uint8Array(r.ab) : Uint8Array.from(atob(r.b64 || ''), function (x) { return x.charCodeAt(0); });
        var ks = Object.keys(caras);
        if (ks.length > 80) ks.slice(0, 40).forEach(function (k) { URL.revokeObjectURL(caras[k]); delete caras[k]; delete pidiendo[k]; });   // poca memoria
        caras[u] = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })); pintar();
      }).catch(function () { });
    }
    return '';
  }
  function caraH(c) { var u = cara(c); return '<span class="mzm-c">' + NOTA + (u ? '<img src="' + esc(u) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '</span>'; }

  // ------------------------------------------------------------ qué hay en cada pantalla
  function opcionesMenu() {
    var L = [{ id: 'buscar', t: 'Buscar canción', s: S.q ? '“' + S.q + '”' : 'Escribe con los botones' },
      { id: 'guardada', t: 'Música guardada', s: S.gu ? S.gu.canciones.length + (S.gu.canciones.length === 1 ? ' canción' : ' canciones') + ' · suenan sin internet' : '' }];
    var a = activas(); if (S.dm && S.dm.trabajos.length) L.push({ id: 'bajando', t: 'Bajando a la máquina', s: a.length ? a.length + ' en curso' : 'Terminadas' });
    L.push({ id: 'cerrar', t: 'Cerrar' });
    return L;
  }
  function estadoBajada(x) {
    return x.estado === 'espera' ? 'En fila' : x.estado === 'buscando' ? 'Buscando la mejor versión' : x.estado === 'preparando' ? 'Preparando el audio' + (x.pct > 2 ? ' · ' + x.pct + '%' : '')
      : x.estado === 'bajando' ? 'Bajando · ' + x.pct + '%' : x.estado === 'guardando' ? 'Guardando' : x.estado === 'lista' ? 'Guardada' : x.estado === 'cancelada' ? 'Cancelada' : 'No se pudo: ' + (x.error || '');
  }
  function etiquetaCancion(c) {
    if (guardadaDe(c)) return ['g', 'Guardada · suena sin internet'];
    var b = bajadaDe(c);
    if (b && b.estado === 'fallo') return ['f', 'No se pudo bajar'];
    if (b && ['lista', 'cancelada'].indexOf(b.estado) < 0) return ['b', estadoBajada(b)];
    if (c.e === 1) return ['si', 'En Spotify'];
    if (c.e === -1) return ['no', 'Disponible solo para descargar'];
    if (S.revisa || c.e === 2) return ['re', 'Revisando en Spotify'];
    return null;
  }
  /** Lo que se puede hacer con una canción */
  function opcionesCancion(c) {
    var g = guardadaDe(c), b = bajadaDe(c), L = [];
    if (g) { L.push({ id: 'sonar', t: 'Poner ahora', s: 'Desde la máquina, sin internet' }); L.push({ id: 'cola', t: 'Agregar a la cola' }); }
    else {
      if (c.e !== -1) { L.push({ id: 'sonar', t: 'Poner ahora', s: 'En Spotify' }); L.push({ id: 'cola', t: 'Agregar a la cola' }); }
      if (!b || b.estado === 'cancelada') L.push({ id: 'bajar', t: 'Guardar en la máquina', s: 'Después suena sin internet' });
      else if (b.estado === 'fallo') L.push({ id: 'bajar', t: 'Intentar bajarla otra vez', s: b.error || '' });
      else if (b.estado !== 'lista') L.push({ id: 'nada', t: estadoBajada(b), s: 'Se está guardando en la máquina' });
    }
    L.push({ id: 'volver', t: 'Volver' });
    return L;
  }
  function items() {
    if (S.vista === 'menu') return opcionesMenu();
    if (S.vista === 'resultados') return (S.res || []).map(function (c) { return { c: c }; }).concat([{ id: 'escribir', t: 'Escribir otra búsqueda' }]);
    if (S.vista === 'guardada') return (S.gu ? S.gu.canciones : []).map(function (c) { return { c: c }; }).concat([{ id: 'volver', t: 'Volver' }]);
    if (S.vista === 'bajando') {
      var L = (S.dm ? S.dm.trabajos.slice().reverse() : []).map(function (x) { return { x: x }; });
      if (S.dm && S.dm.trabajos.some(function (x) { return ['lista', 'fallo', 'cancelada'].indexOf(x.estado) >= 0; })) L.push({ id: 'limpiar', t: 'Quitar las terminadas' });
      return L.concat([{ id: 'volver', t: 'Volver' }]);
    }
    if (S.vista === 'cancion') return opcionesCancion(S.cancion);
    return [];
  }

  // ------------------------------------------------------------ dibujo
  var el = null;
  function capa() {
    if (el) return el;
    el = document.createElement('div'); el.id = 'mzm'; el.className = 'oculto';
    (document.getElementById('escenario') || document.body).appendChild(el);
    return el;
  }
  function lista(L, sel, fila) {
    // Se ven 7 a la vez; la marcada siempre queda a la vista
    var desde = Math.max(0, Math.min(sel - 3, L.length - 7));
    return '<div class="mzm-l">' + (desde > 0 ? '<div class="mzm-mas">▲ ' + desde + ' más</div>' : '') +
      L.slice(desde, desde + 7).map(function (o, k) { return fila(o, desde + k === sel); }).join('') +
      (desde + 7 < L.length ? '<div class="mzm-mas">▼ ' + (L.length - desde - 7) + ' más</div>' : '') + '</div>';
  }
  function filaOpcion(o, on) { return '<div class="mzm-f op' + (on ? ' on' : '') + (o.id === 'nada' ? ' apagada' : '') + '"><span class="mzm-t"><b>' + esc(o.t) + '</b>' + (o.s ? '<small>' + esc(o.s) + '</small>' : '') + '</span></div>'; }
  function filaCancion(o, on) {
    if (!o.c) return filaOpcion(o, on);
    var e = etiquetaCancion(o.c);
    return '<div class="mzm-f' + (on ? ' on' : '') + (e ? ' e-' + e[0] : '') + '">' + caraH(o.c) + '<span class="mzm-t"><b>' + esc(o.c.t) + '</b><small>' + esc(o.c.a) + '</small>' + (e ? '<em>' + esc(e[1]) + '</em>' : '') + '</span></div>';
  }
  function filaBajada(o, on) {
    if (!o.x) return filaOpcion(o, on);
    var x = o.x, fin = ['lista', 'fallo', 'cancelada'].indexOf(x.estado) >= 0;
    return '<div class="mzm-f' + (on ? ' on' : '') + ' d-' + x.estado + '">' + caraH(x) + '<span class="mzm-t"><b>' + esc(x.t) + '</b><small>' + esc(estadoBajada(x)) + '</small>' +
      (on ? '<em>' + (x.estado === 'fallo' || x.estado === 'cancelada' ? 'ACEPTAR: intentar otra vez' : fin ? '' : 'ACEPTAR: cancelar') + '</em>' : '') + '</span>' +
      (!fin ? '<span class="mzm-p"><i style="width:' + (x.estado === 'bajando' ? x.pct : x.estado === 'preparando' ? Math.max(4, x.pct) : 2) + '%"></i></span>' : '') + '</div>';
  }
  function teclado() {
    var h = '<div class="mzm-q"><span>' + (S.q ? esc(S.q) : '<i>Escribe el nombre o el artista</i>') + '</span><b class="cur"></b></div><div class="mzm-k">';
    FILAS.forEach(function (f, i) {
      var on = !S.enFila && S.fila === i, dentro = S.enFila && S.fila === i;
      if (f.id === 'res') {
        var tx = S.buscando ? 'Buscando…' : S.res ? (S.res.length ? 'Ver resultados · ' + S.res.length : (S.error || 'No se encontró')) : 'Ver resultados (escribe 2 letras o más)';
        h += '<div class="mzm-r ac' + (on ? ' on' : '') + (S.res && S.res.length ? ' listo' : '') + '">' + esc(tx) + '</div>'; return;
      }
      if (f.id === 'fin') { h += '<div class="mzm-r ac' + (on ? ' on' : '') + '">Volver al menú</div>'; return; }
      h += '<div class="mzm-r' + (on ? ' on' : '') + (dentro ? ' dentro' : '') + '">' + f.teclas.map(function (t, k) {
        return '<span class="mzm-key' + (dentro && S.col === k ? ' on' : '') + (NOMBRE_TECLA[t] ? ' larga' : '') + '">' + esc(NOMBRE_TECLA[t] || t) + '</span>';
      }).join('') + (dentro ? '<span class="mzm-key larga salir' + (S.col === f.teclas.length ? ' on' : '') + '">↩ Fila</span>' : '') + '</div>';
    });
    return h + '</div>';
  }
  function titulo() {
    return { menu: 'Música', teclado: 'Buscar canción', resultados: 'Resultados', guardada: 'Música guardada', bajando: 'Bajando a la máquina', cancion: S.cancion ? S.cancion.t : '' }[S.vista] || 'Música';
  }
  function pintar() {
    if (!S.abierta) return;
    var c = capa(), cuerpo;
    if (S.vista === 'teclado') cuerpo = teclado();
    else if (S.vista === 'resultados' || S.vista === 'guardada') {
      var L = items();
      cuerpo = (S.vista === 'resultados' && S.sinSpotify ? '<div class="mzm-av">Spotify no contestó: igual se pueden guardar en la máquina</div>' : '') +
        (L.length > 1 ? lista(L, S.sel, filaCancion) : '<div class="mzm-v">' + NOTA + '<b>' + (S.vista === 'guardada' ? 'Aún no hay música guardada' : 'No se encontró') + '</b></div>' + lista(L, S.sel, filaOpcion));
    } else if (S.vista === 'bajando') cuerpo = lista(items(), S.sel, filaBajada);
    else if (S.vista === 'cancion') cuerpo = '<div class="mzm-can">' + caraH(S.cancion) + '<span class="mzm-t"><b>' + esc(S.cancion.t) + '</b><small>' + esc(S.cancion.a) + '</small></span></div>' + lista(items(), S.sel, filaOpcion);
    else cuerpo = lista(items(), S.sel, filaOpcion);
    var act = activas();
    c.innerHTML = '<div class="mzm-caja"><div class="mzm-cab">' + NOTA + '<h2>' + esc(titulo()) + '</h2>' +
      (act.length && S.vista !== 'bajando' ? '<span class="mzm-chip">Bajando ' + act.length + '</span>' : '') + '</div>' + cuerpo +
      '<div class="mzm-pie"><span><b>CAMBIAR</b> mueve</span><span><b>ACEPTAR</b> elige</span><span><b>LOS DOS</b> cierran</span></div>' +
      (S.aviso ? '<div class="mzm-toast">' + esc(S.aviso) + '</div>' : '') + '</div>';
  }

  // ------------------------------------------------------------ botones
  function ir(v, sel) { S.pila.push([S.vista, S.sel]); S.vista = v; S.sel = sel || 0; pintar(); }
  function volver() { var p = S.pila.pop(); if (!p) { cerrar(); return; } S.vista = p[0]; S.sel = p[1]; if (S.vista === 'teclado') S.enFila = false; pintar(); }
  function mover(d) {
    if (S.vista === 'teclado') {
      if (S.enFila) { var n = FILAS[S.fila].teclas.length + 1; S.col = (S.col + d + n) % n; }
      else S.fila = (S.fila + d + FILAS.length) % FILAS.length;
      pintar(); return;
    }
    var L = items(); if (!L.length) return;
    S.sel = (S.sel + d + L.length) % L.length; pintar();
  }
  function aceptar() {
    if (S.vista === 'teclado') return aceptarTeclado();
    var o = items()[S.sel]; if (!o) return;
    if (S.vista === 'menu') {
      if (o.id === 'buscar') { ir('teclado'); S.enFila = false; S.fila = S.res && S.res.length ? 0 : 1; pintar(); }
      else if (o.id === 'guardada') { traerGuardada(); ir('guardada'); }
      else if (o.id === 'bajando') { traerDescargas(); ir('bajando'); }
      else cerrar();
      return;
    }
    if (o.id === 'volver') return volver();
    if (o.id === 'escribir') { volver(); return; }
    if (o.id === 'limpiar') { accionDescarga('limpiar'); S.sel = 0; return; }
    if (S.vista === 'resultados' || S.vista === 'guardada') { S.cancion = o.c; ir('cancion'); return; }
    if (S.vista === 'bajando' && o.x) {
      if (o.x.estado === 'fallo' || o.x.estado === 'cancelada') accionDescarga('reintentar', o.x.id);
      else if (o.x.estado !== 'lista') accionDescarga('cancelar', o.x.id);
      return;
    }
    if (S.vista === 'cancion') {
      var c = S.cancion;
      if (o.id === 'sonar') { datos('sonar', { cancion: c }, 'Poniendo ' + c.t); volver(); }
      else if (o.id === 'cola') { datos('cola', { cancion: c }, 'Agregada a la cola'); volver(); }
      else if (o.id === 'bajar') { bajar(c); pintar(); }
    }
  }
  function aceptarTeclado() {
    var f = FILAS[S.fila];
    if (f.id === 'res') { if (S.res && S.res.length) ir('resultados'); else if (S.q.trim().length >= 2) { clearTimeout(S.t); buscar(); } return; }
    if (f.id === 'fin') { volver(); return; }
    if (!S.enFila) { S.enFila = true; S.col = 0; pintar(); return; }
    if (S.col === f.teclas.length) { S.enFila = false; pintar(); return; }   // ↩ salir de la fila
    var t = f.teclas[S.col];
    if (t === '⌫') S.q = S.q.slice(0, -1);
    else if (S.q.length < 60) S.q += t === ' ' ? (S.q && !/ $/.test(S.q) ? ' ' : '') : (S.q && !/ $/.test(S.q) ? t.toLowerCase() : t);
    // Escrita la letra, se vuelve a escoger fila (la mayoría de letras están en filas distintas)
    if (t !== '⌫') S.enFila = false;
    buscar(); pintar();
  }

  // ------------------------------------------------------------ abrir y cerrar
  function abrir() {
    if (B.WEB) return false;   // en la versión web no hay máquina que baje música
    S.abierta = true; S.vista = 'menu'; S.sel = 0; S.pila = [];
    capa().className = '';
    traerGuardada(); traerDescargas();
    clearInterval(S.poll);
    S.ultimo = Date.now();
    S.poll = setInterval(function () {
      if (!S.abierta) return;
      // Nadie la usa hace 2 minutos: se cierra sola (la máquina vuelve a mostrar el juego y su atracción)
      if (Date.now() - S.ultimo > CIERRE_SOLA_MS) { cerrar(); return; }
      if (activas().length || S.vista === 'bajando' || S.vista === 'cancion') traerDescargas();
    }, 1000);
    pintar();
    return true;
  }
  function cerrar() { S.abierta = false; clearInterval(S.poll); if (el) { el.className = 'oculto'; el.innerHTML = ''; } }
  var CIERRE_SOLA_MS = 120000;
  function accion(a) {
    S.ultimo = Date.now();
    if (a === 'A' || a === 'ABAJO' || a === 'DER') mover(1);
    else if (a === 'ARRIBA' || a === 'IZQ') mover(-1);
    else if (a === 'B' || a === 'START') aceptar();
    else if (a === 'ATRAS') { if (S.vista === 'teclado' && S.enFila) { S.enFila = false; pintar(); } else volver(); }
  }

  window.BLMusicaMaquina = {
    abierta: function () { return S.abierta; },
    abrir: abrir, cerrar: cerrar, accion: accion,
    alternar: function () { if (S.abierta) { cerrar(); return true; } return abrir(); },
    _estado: S   // para las pruebas
  };
})();
