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

  // Teclado: se escoge el renglón con CAMBIAR y se entra con ACEPTAR; adentro CAMBIAR pasa de letra y ACEPTAR la escribe
  var LETRAS = ['ABCDEFGH'.split(''), 'IJKLMNÑO'.split(''), 'PQRSTUVW'.split(''), ['X', 'Y', 'Z', ' ', '⌫', '123']];
  var NUMEROS = ['12345'.split(''), '67890'.split(''), [' ', '⌫', 'ABC']];
  var COL_R = ['az', 've', 'mo', 'na'];
  var GENEROS = ['Vallenato', 'Salsa', 'Popular', 'Ranchera', 'Cumbia', 'Merengue', 'Bachata', 'Reguetón', 'Carranga', 'Champeta', 'Bolero', 'Tango', 'Guaracha', 'Norteña'];
  var NOMBRE_TECLA = { ' ': 'Espacio', '⌫': 'Borrar' };

  var S = {
    abierta: false, vista: 'menu', sel: 0, pag: 0, pila: [],
    q: '', fila: 'k0', enFila: false, col: 0, num: false, sug: [],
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

  function buscar(ya) {
    clearTimeout(S.t);
    var q = S.q.trim();
    if (q.length < 2) { S.n++; S.res = null; S.buscando = false; S.error = ''; pintar(); return; }
    S.t = setTimeout(function () {
      var n = ++S.n; S.buscando = true; S.error = ''; pintar();
      api.get('/api/musica/buscar?q=' + encodeURIComponent(q)).then(function (r) {
        if (n !== S.n) return;
        var enVolver = S.vista === 'resultados' && !S.res && S.sel > 0;
        S.buscando = false; S.res = (r && r.canciones) || []; if (enVolver) S.sel = visibles().length - 1; S.error = r && r.error || ''; S.revisa = false; S.sinSpotify = false;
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
    }, ya ? 0 : 700);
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

  /** Lo que la máquina sabe de Spotify: si tiene permiso para verlo y para manejarlo */
  function spotify() { try { var A = window.AndroidBL; return A && A.musica ? JSON.parse(A.musica() || 'null') : null; } catch (e) { return null; } }
  function faltaSpotify() { var m = spotify(); return !m ? '' : !m.permiso ? 'perm' : m.faltaVolver ? 'ayuda' : ''; }

  // ------------------------------------------------------------ qué hay en cada pantalla
  function opcionesMenu() {
    var L = [{ id: 'buscar', t: 'Buscar canción', s: 'Por canción o artista' },
      { id: 'guardada', t: 'Música guardada', s: S.gu ? S.gu.canciones.length + (S.gu.canciones.length === 1 ? ' canción' : ' canciones') + ' · suenan sin internet' : '' }];
    var a = activas(); if (S.dm && S.dm.trabajos.length) L.push({ id: 'bajando', t: 'Bajando a la máquina', s: a.length ? a.length + ' en curso' : 'Terminadas' });
    // Si Android le quitó a la máquina el permiso de Spotify, se dice claro y se abre el ajuste exacto
    var f = faltaSpotify();
    if (f === 'perm') L.unshift({ id: 'perm', t: 'Activar Spotify', s: 'Ajustes › Acceso a notificaciones › Bolirana' });
    if (f === 'ayuda') L.unshift({ id: 'ayuda', t: 'Activar la ayuda de Spotify', s: 'Ajustes › Accesibilidad › Bolirana' });
    L.push({ id: 'cerrar', t: 'Volver' });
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
    if (S.vista === 'resultados') return (S.res || []).map(function (c) { return { c: c }; }).concat([{ id: 'escribir', t: 'Buscar otra' }, { id: 'volver', t: 'Volver' }]);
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
  /** Lo que se ve: de a cinco canciones, siempre con "Ver más" y "Volver" a la mano (sin recorrer toda la lista para salir) */
  function porPagina() { return S.vista === 'resultados' ? 4 : 5; }
  function visibles() {
    var L = items(), C = L.filter(function (o) { return o.c || o.x; }), O = L.filter(function (o) { return !o.c && !o.x; }), P = porPagina();
    if (!C.length) return L;
    var n = Math.ceil(C.length / P); S.pag = ((S.pag % n) + n) % n;
    return C.slice(S.pag * P, S.pag * P + P).concat(n > 1 ? [{ id: 'mas', t: 'Ver más' }] : [], O);
  }
  var DIB_ID = { buscar: ['lapiz', 'az'], guardada: ['musica', 've'], bajando: ['turno', 'mo'], cerrar: ['volver', 'ma'], perm: ['musica', 'ro'], ayuda: ['musica', 'ro'], volver: ['volver', 'ma'], sonar: ['jugar', 'ro'], cola: ['mas', 've'], bajar: ['turno', 'az'], nada: ['reloj', 'mo'], escribir: ['lapiz', 'na'], limpiar: ['quitar', 'na'], mas: ['pasa', 'az'] };
  var COL_E = { g: 'tu', si: 've', no: 'ro', f: 'ro', b: 'mo', re: 'az' };
  function casilla(o, i, L) {
    var c = o.c || o.x;
    if (c) {
      var e = o.c ? etiquetaCancion(c) : null;
      return { id: 'c' + i + c.t + c.a, t: c.a || 'Canción', v: c.t, col: o.x ? { lista: 've', fallo: 'ro', cancelada: 'na' }[c.estado] || 'mo' : e ? COL_E[e[0]] : 'az', foto: caraH(c), dib: '', fit: true, ancho: true };
    }
    var G = window.BLMenuGrande, d = DIB_ID[o.id] || ['musica', 'tu'], pocas = L.length <= 5, resto = L.filter(function (x) { return !x.c && !x.x; }), k = resto.indexOf(o);
    return { id: o.id, t: o.t, v: null, col: d[1], dib: G.dib[d[0]](true), fit: true, ancho: pocas && resto.length === L.length || k === resto.length - 1 && resto.length % 2 === 1 };
  }
  function escena(o) {
    var G = window.BLMenuGrande, c = o.c || o.x, d = DIB_ID[o.id] || ['musica'];
    if (c) { var e = o.c ? etiquetaCancion(c) : ['', estadoBajada(c)]; return { arte: '<div class="mzm-g">' + caraH(c) + '</div>', lb: c.a || 'Canción', val: c.t, desc: e ? e[1] : '' }; }
    if (S.vista === 'cancion' && o.id !== 'volver') return { arte: '<div class="mzm-g">' + caraH(S.cancion) + '</div>', lb: S.cancion.a || 'Canción', val: S.cancion.t, desc: o.s || o.t };
    var vacia = S.vista === 'guardada' && !(S.gu && S.gu.canciones.length) || S.vista === 'resultados' && !(S.res && S.res.length);
    return { arte: G.grande(G.dib[d[0]](true)), lb: titulo(), val: vacia ? (S.vista === 'guardada' ? 'Aún no hay canciones' : S.buscando || !S.res ? 'Buscando…' : S.error || 'No se encontró') : o.t, desc: o.s || '' };
  }
  function tecla2(o) {
    if (o.x) return o.x.estado === 'fallo' || o.x.estado === 'cancelada' ? 'Intentar otra vez' : o.x.estado === 'lista' ? 'Guardada' : 'Cancelar';
    return o.c ? 'Abrir' : /^(volver|cerrar)$/.test(o.id) ? 'Volver' : 'Elegir';
  }
  /** Lo último que se buscó: queda a un toque la próxima vez */
  function recientes() { try { return JSON.parse(localStorage.getItem('blMusRec') || '[]').filter(function (x) { return typeof x === 'string'; }); } catch (e) { return []; } }
  function recordar() {
    var q = S.q.trim(); if (q.length < 2) return;
    try { localStorage.setItem('blMusRec', JSON.stringify([q].concat(recientes().filter(function (x) { return simple(x) !== simple(q); })).slice(0, 6))); } catch (e) { }
  }
  /** Hasta tres búsquedas completas que se ponen con un toque: lo reciente al empezar; después, lo que concuerda con lo escrito */
  function sugerencias() {
    var q = simple(S.q), L = [], ya = {};
    function mete(x) {
      x = String(x || '').replace(/[(\[].*?[)\]]/g, ' ').replace(/ - .*$/, '').replace(/\s+/g, ' ').trim();
      var k = simple(x); if (!k || k === q || ya[k] || x.length > 26 || L.length >= 3) return; ya[k] = 1; L.push(x);
    }
    if (!q) { recientes().slice(0, 2).forEach(mete); GENEROS.forEach(mete); return L; }
    var P = [], va = function (x) { return (' ' + simple(x)).indexOf(' ' + q) >= 0; }, R = S.res || [], G = S.gu ? S.gu.canciones : [];
    recientes().forEach(function (x) { P.push(x); }); R.forEach(function (c) { P.push(c.a); }); G.forEach(function (c) { P.push(c.a); });
    GENEROS.forEach(function (x) { P.push(x); }); R.concat(G).forEach(function (c) { P.push(c.t); });
    P.filter(function (x) { return simple(x).indexOf(q) === 0; }).forEach(mete); P.filter(va).forEach(mete);
    return L;
  }
  function renglones() {
    var L = (S.num ? NUMEROS : LETRAS).map(function (t, i) { return { id: 'k' + i, teclas: t, col: COL_R[i] }; });
    if (S.sug.length) L.push({ id: 'sug', teclas: S.sug, col: 'tu' });
    return L.concat([{ id: 'res' }, { id: 'fin' }]);
  }
  function renglon() { var L = renglones(); return L.filter(function (f) { return f.id === S.fila; })[0] || L[0]; }
  function teclado() {
    var G = window.BLMenuGrande, R = S.res || [], h;
    // Adentro del renglón de sugerencias no cambian: nadie escoge una palabra y le sale otra
    if (!(S.enFila && S.fila === 'sug')) S.sug = sugerencias();
    if (!renglones().some(function (f) { return f.id === S.fila; })) { S.fila = 'k0'; S.enFila = false; }
    h = '<div class="mzm-q' + (S.q ? '' : ' vac') + '"><span>' + esc(S.q || 'Canción o artista') + '</span><b class="cur"></b></div>';
    if (R.length) h += '<div class="mzm-vivo">' + R.slice(0, 4).map(function (c) { return '<div class="mzm-v">' + caraH(c) + '<span><b>' + esc(c.t) + '</b><small>' + esc(c.a || '') + '</small></span></div>'; }).join('') + '</div>';
    else h += '<div class="mzm-nada">' + G.grande(G.dib.musica(true)) + '<b>' + esc(S.buscando ? 'Buscando…' : S.error || (S.res ? 'No se encontró' : 'Busca tu música')) + '</b></div>';
    h = G.tarjeta(S.res && !R.length && !S.buscando ? 'ro' : 'az', h, 'mzm-izq' + (S.fila === 'res' ? ' on' : '')) + '<div class="mzm-k">';
    renglones().forEach(function (f) {
      var on = !S.enFila && S.fila === f.id, dentro = S.enFila && S.fila === f.id, c;
      if (f.id === 'res' || f.id === 'fin') {
        var res = f.id === 'res', tx = !res ? 'Volver' : S.buscando ? 'Buscando…' : R.length ? 'Ver canciones' : 'Buscar'; c = G.col[res ? 've' : 'ma'];
        h += (res ? '<div class="mzm-fin">' : '') + '<div class="mg-o' + (on ? ' on' : '') + '" style="background:linear-gradient(135deg,' + c[0] + ',' + c[1] + ')">' + G.grande(G.dib[res ? 'musica' : 'volver'](true)) + '<span class="mg-tx"><b>' + tx + '</b></span></div>' + (res ? '' : '</div>'); return;
      }
      c = G.col[f.col];
      h += '<div class="mzm-r' + (on ? ' on' : '') + (dentro ? ' dentro' : '') + (f.id === 'sug' ? ' sug' : '') + '" style="background:linear-gradient(135deg,' + c[0] + ',' + c[1] + ')">' + f.teclas.map(function (t, k) {
        return '<span class="mzm-key' + (dentro && S.col === k ? ' on' : '') + (NOMBRE_TECLA[t] ? ' larga' : '') + '"><i>' + esc(NOMBRE_TECLA[t] || t) + '</i></span>';
      }).join('') + (dentro ? '<span class="mzm-key salir' + (S.col === f.teclas.length ? ' on' : '') + '"><i>Otro renglón</i></span>' : '') + '</div>';
    });
    return h + '</div>';
  }
  function teclaTeclado() {
    var f = renglon();
    if (f.id === 'res') return S.res && S.res.length ? 'Ver canciones' : 'Buscar';
    if (f.id === 'fin') return 'Volver';
    if (!S.enFila) return 'Entrar';
    var t = f.teclas[S.col]; return t == null ? 'Salir del renglón' : f.id === 'sug' ? 'Buscar' : t === '⌫' ? 'Borrar' : t === '123' ? 'Números' : t === 'ABC' ? 'Letras' : 'Escribir';
  }
  function titulo() {
    return { menu: 'Música', teclado: 'Buscar canción', resultados: 'Resultados', guardada: 'Música guardada', bajando: 'Bajando a la máquina', cancion: 'Canción' }[S.vista] || 'Música';
  }
  function pintar() {
    if (!S.abierta) return;
    var c = capa(), G = window.BLMenuGrande, act = activas(), chips = act.length && S.vista !== 'bajando' ? [['Bajando', act.length]] : [], h;
    if (S.vista === 'teclado') h = G.marco(titulo(), chips, teclado(), [['CAMBIAR', S.enFila ? 'Siguiente' : 'Otro renglón'], ['ACEPTAR', teclaTeclado()], ['LOS DOS', 'Atrás']]);
    else {
      var L = visibles(); S.sel = Math.max(0, Math.min(S.sel, L.length - 1));
      var o = L[S.sel], n = items().filter(function (x) { return x.c || x.x; }).length;
      if (n > porPagina()) chips.push(['Página', (S.pag + 1) + ' de ' + Math.ceil(n / porPagina())]);
      if (S.vista === 'resultados' && S.sinSpotify) chips.unshift(['Spotify', faltaSpotify() ? 'sin permiso' : 'no contestó']);
      else if (faltaSpotify()) chips.unshift(['Spotify', 'sin permiso']);
      h = G.html({ titulo: titulo(), chips: chips, sel: S.sel, ops: L.map(casilla), esc: escena(o), teclas: [['CAMBIAR', 'Siguiente'], ['ACEPTAR', tecla2(o)], ['LOS DOS', 'Atrás']] });
    }
    G.igualar(c, h + (S.aviso ? '<div class="mzm-toast">' + esc(S.aviso) + '</div>' : ''));
  }

  // ------------------------------------------------------------ botones
  function ir(v, sel) { S.pila.push([S.vista, S.sel, S.pag]); S.vista = v; S.sel = sel || 0; S.pag = 0; pintar(); }
  function volver() { var p = S.pila.pop(); if (!p) { cerrar(); return; } S.vista = p[0]; S.sel = p[1]; S.pag = p[2] || 0; if (S.vista === 'teclado') S.enFila = false; pintar(); }
  function mover(d) {
    if (S.vista === 'teclado') {
      if (S.enFila) { var n = renglon().teclas.length + 1; S.col = (S.col + d + n) % n; }
      else { var ids = renglones().map(function (f) { return f.id; }); S.fila = ids[(ids.indexOf(S.fila) + d + ids.length) % ids.length]; }
      pintar(); return;
    }
    var L = visibles(); if (!L.length) return;
    S.sel = (S.sel + d + L.length) % L.length; pintar();
  }
  function aceptar() {
    if (S.vista === 'teclado') return aceptarTeclado();
    var o = visibles()[S.sel]; if (!o) return;
    if (S.vista === 'menu') {
      if (o.id === 'perm' || o.id === 'ayuda') {
        api.cmd('musica', { op: o.id === 'perm' ? 'permiso' : 'volver' }).then(function () { avisar('En los Ajustes de la máquina activa Bolirana', 5000); }).catch(function () { avisar('No se pudieron abrir los Ajustes'); });
        return;
      }
      if (o.id === 'buscar') { limpio(); ir('teclado'); }
      else if (o.id === 'guardada') { traerGuardada(); ir('guardada'); }
      else if (o.id === 'bajando') { traerDescargas(); ir('bajando'); }
      else cerrar();
      return;
    }
    if (o.id === 'mas') { S.pag++; S.sel = 0; pintar(); return; }
    if (o.id === 'volver') return volver();
    if (o.id === 'escribir') { limpio(); volver(); return; }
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
  /** Búsqueda nueva: teclado en blanco (lo anterior queda en las sugerencias) */
  function limpio() { clearTimeout(S.t); S.n++; S.q = ''; S.res = null; S.buscando = false; S.revisa = false; S.sinSpotify = false; S.error = ''; S.fila = 'k0'; S.enFila = false; S.col = 0; S.num = false; }
  function aceptarTeclado() {
    var f = renglon();
    if (f.id === 'res') { if (S.res && S.res.length) { recordar(); ir('resultados'); } else if (S.q.trim().length >= 2) buscar(true); else avisar('Escribe al menos dos letras'); return; }
    if (f.id === 'fin') { volver(); return; }
    if (!S.enFila) { S.enFila = true; S.col = 0; pintar(); return; }
    if (S.col >= f.teclas.length) { S.enFila = false; pintar(); return; }
    var t = f.teclas[S.col];
    if (f.id === 'sug') { S.q = t; S.res = null; S.enFila = false; S.fila = 'res'; recordar(); buscar(true); ir('resultados'); return; }
    if (t === '123' || t === 'ABC') { S.num = t === '123'; S.fila = 'k0'; S.enFila = false; pintar(); return; }
    if (t === '⌫') S.q = S.q.slice(0, -1);
    else if (S.q.length < 60) S.q += t === ' ' ? (S.q && !/ $/.test(S.q) ? ' ' : '') : (S.q && !/ $/.test(S.q) ? t.toLowerCase() : t);
    // Escrita la letra se vuelve al primer renglón: siempre se empieza a contar desde el mismo sitio
    if (t !== '⌫') { S.enFila = false; S.fila = 'k0'; }
    buscar(); pintar();
  }

  // ------------------------------------------------------------ abrir y cerrar
  function abrir() {
    if (B.WEB) return false;   // en la versión web no hay máquina que baje música
    S.abierta = true; S.vista = 'menu'; S.sel = 0; S.pag = 0; S.pila = [];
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
    abrir: abrir, cerrar: cerrar, accion: accion, avisar: avisar,
    alternar: function () { if (S.abierta) { cerrar(); return true; } return abrir(); },
    _estado: S   // para las pruebas
  };
})();
