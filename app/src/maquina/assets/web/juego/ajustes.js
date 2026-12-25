/*
 * Ajustes completos desde la máquina, con solo los dos botones: CAMBIAR se mueve, ACEPTAR entra o cambia.
 * La máquina no depende del celular: aquí están perfiles, liga, reglas, sonidos, tablero, récords y conexión.
 * Cada menú es una función que devuelve { titulo, filas, lado } y se vuelve a calcular en cada dibujo. Todos terminan en "Volver".
 */
(function () {
  'use strict';
  var B = window.BLBase, api = B.api, J = null;   // J: lo que presta juego.js
  var pila = [], sitio = null, alSalir = null, graba = null, paqs = [];

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (n) { return Number(n || 0).toLocaleString('es-CO'); };
  var sn = function (v) { return v ? 'Sí' : 'No'; };
  function cfg() { return J.cfg(); }
  function aj() { return cfg().ajustes; }
  function guardar() { J.guardar(); }

  // ------------------------------------------------------------ navegación
  function entrar(f, sel) { var N = { f: f, sel: sel || 0, pag: 0 }; pila.push(N); apuntar(N, N.sel); dibujar(); }
  /** Deja marcada la opción i de un menú largo: en su página */
  function apuntar(N, i) { var p = N.f(), n = p ? p.filas.filter(Boolean).length : 0; if (n > 11) { N.pag = Math.floor(i / 10); N.sel = i % 10; } else { N.pag = 0; N.sel = i; } }
  function volver() {
    pararGrabacion();
    pila.pop();
    if (!pila.length) { salir(); return; }
    dibujar();
  }
  function salir() { var f = alSalir, s = sitio; limpiar(); if (f) f(s); }
  function limpiar() { pararGrabacion(); pila = []; sitio = null; alSalir = null; }
  /** Abre un menú. donde: 'pant' (pantalla propia) o 'capa' (encima de la partida) */
  function abrir(f, donde, fin) { limpiar(); sitio = donde; alSalir = fin; pila = [{ f: f || raiz, sel: 0 }]; if (!f) traerPaquetes(); dibujar(); }
  function pagina() {
    while (pila.length) {
      var p = pila[pila.length - 1].f();
      if (p) {
        p.filas = p.filas.filter(Boolean);
        // Los menús largos van de a diez, con "Ver más" y "Volver" siempre a la vista
        var N = pila[pila.length - 1], n = p.filas.length;
        if (n > 11) {
          var pg = Math.ceil(n / 10); N.pag = Math.min(N.pag || 0, pg - 1); p.pagina = [N.pag + 1, pg];
          p.filas = p.filas.slice(N.pag * 10, N.pag * 10 + 10).concat({ t: 'Ver más', dib: 'pasa', col: 'na', ac: 'Ver más', a: function () { N.pag = (N.pag + 1) % pg; N.sel = 0; } });
        }
        if (!p.sinVolver) p.filas[p.volverPrimero ? 'unshift' : 'push']({ t: p.volver || 'Volver', a: volver, atras: true, dib: p.volverPrimero ? 'jugar' : null, col: 'ro', esc: p.volverEsc });
        return p;
      }
      pila.pop();   // lo que se estaba viendo ya no existe (lo borraron desde otro lado)
    }
    return null;
  }
  function dibujar() {
    if (!sitio) return;
    var p = pagina(); if (!p) { salir(); return; }
    var N = pila[pila.length - 1], n = p.filas.length; N.sel = Math.max(0, Math.min(N.sel, n - 1));
    var x = p.filas[N.sel], V = p.filas;
    var info = p.esc || {}, xe = x.esc || {}, jx = x.j || xe.j || info.j, val = info.val != null ? info.val : x.v != null ? x.v : x.t;
    var teclas = [['CAMBIAR', 'Siguiente'], ['ACEPTAR', x.atras ? x.t : x.ac || (x.sub ? 'Entrar' : x.v != null ? 'Cambiar' : 'Elegir')], ['LOS DOS', 'Atrás']];
    J.poner(sitio, {
      titulo: p.titulo, chips: p.pagina ? [['Página', p.pagina[0] + ' de ' + p.pagina[1]]] : [], sel: N.sel,
      ops: V.map(function (o, i) {
        var d = dibujo(o, p);
        var v = o.v == null || o.v === '' ? null : o.v;
        return { id: i + o.t, t: o.j && v != null ? v : o.t, v: o.j && v != null ? o.t : v, col: d[1] || COL[i % COL.length], dib: J.dib(d[0], d[2]), foto: o.j ? J.foto(o.j) : '', fit: true, ancho: n <= 5 || i === V.length - 1 && V.length % 2 === 1 };
      }),
      esc: { arte: jx ? J.caras([jx]) : J.grande((function (d) { return J.dib(d[0], d[2]); })(dibujo(x, p))), lb: info.lb != null ? info.lb : xe.lb || (x.v != null ? x.t : p.titulo), val: xe.val != null ? xe.val : val, desc: xe.desc || info.desc || '' },
      teclas: teclas
    });
  }
  var COL = ['az', 'tu', 've', 'mo', 'na'];
  /** El dibujo y el color de cada opción, como en el menú principal */
  var DIBUJOS = [
    [/^Listo$/, 'listo', 'am'], [/^(Volver|No, volver|Seguir jugando|Atrás)/, 'volver', 'ma'], [/^Sumar/, 'mas', 've'], [/^Restar/, 'menos', 'na'],
    [/voz|voces|graba|escuchar|micr|anunciar/i, 'voz'], [/nombre$|^Nombre/i, 'lapiz'], [/foto|cámara/i, 'camara'], [/rana$|^Cambiar rana/i, 'rana'], [/música|sonido|paquete|suena|volumen|canciones|celebr/i, 'musica'],
    [/perfil|jugador|quién pagó|cuántos pagaron/i, 'gente'], [/cobrar|pozo|aporte|debe|pagó/i, 'plata'], [/tabla$|puesto|terminar liga|liga/i, 'escudo'], [/ronda|campeón/i, 'podio'], [/fecha|hoy|día|semana/i, 'fecha'],
    [/ruleta/i, 'ruleta'], [/lotería/i, 'loteria'], [/récord|resultados/i, 'trofeo'], [/turno|igualar/i, 'pasa'], [/^Brillo de/i, 'sol', 'na'], [/apariencia|tema|idioma/i, 'colores'], [/bola|hueco|tablero|tipo$/i, 'diana'],
    [/^agregar|biblioteca/i, 'mas'], [/fábrica|detectar/i, 'deshacer'], [/descuento|blanqueo/i, 'puntos'], [/puntaje|puntos|valor|bonus/i, 'estrella'], [/internet|red|bluetooth|conexión/i, 'red'], [/subir|bajar/i, 'turno'], [/reglas|profesional/i, 'exacto'], [/partida termina|premio|moñona/i, 'trofeo'], [/agregar|nuev|crear|anotar/i, 'mas']
  ];
  function dibujo(o, p) {
    if (o.dib) return [o.dib, o.col, true];
    if (o.peligro) return ['quitar', 'ro'];
    if (o.v === 'Sí' || o.v === 'No' || o.v === 'Suena') return ['boton', null, o.v !== 'No'];
    for (var k = 0; k < 2; k++) { var t = k ? p.titulo : o.t; for (var i = 0; i < DIBUJOS.length; i++) if (DIBUJOS[i][0].test(t) && !(k && i < 4)) return [DIBUJOS[i][1], k ? null : DIBUJOS[i][2], true]; }
    return ['ajustes', null, true];
  }
  function accion(a) {
    if (!pila.length) return;
    var p = pagina(); if (!p) { salir(); return; }
    var N = pila[pila.length - 1], n = p.filas.length; N.sel = Math.min(N.sel, n - 1);
    if (a === 'A' || a === 'ABAJO') { N.sel = (N.sel + 1) % n; dibujar(); return; }
    if (a === 'ARRIBA') { N.sel = (N.sel - 1 + n) % n; dibujar(); return; }
    if (a === 'ATRAS' || a === 'IZQ') { volver(); return; }
    if (a !== 'B' && a !== 'START' && a !== 'DER') return;
    var o = p.filas[N.sel], antes = pila.length, yo = N;
    J.efecto();
    o.a();
    if (sitio && pila[pila.length - 1] === yo && pila.length === antes) dibujar();
  }

  // ------------------------------------------------------------ piezas
  function sub(t, f, v) { return { t: t, v: v, sub: true, ac: 'Entrar', a: function () { entrar(f); } }; }
  function hacer(t, f, v, ac) { return { t: t, v: v, a: f, ac: ac }; }
  function con(f, esc, dib) { if (esc) f.esc = esc; if (dib) f.dib = dib; return f; }
  function si(t, k, luego) { return { t: t, v: sn(aj()[k]), a: function () { aj()[k] = !aj()[k]; if (luego) luego(); guardar(); } }; }
  /** Escoger de una lista: con dos o tres se cambia ahí mismo; con más se abre la lista */
  function escoger(t, ops, val, poner) {
    var i = -1; ops.forEach(function (o, k) { if (String(o[0]) === String(val())) i = k; });
    return {
      t: t, v: i < 0 ? '—' : ops[i][1], sub: ops.length > 3, a: function () {
        if (ops.length <= 3) { poner(ops[(i + 1) % ops.length][0]); return; }
        entrar(function () { return { titulo: t, filas: ops.map(function (o) { return { t: o[1], j: o[2], v: String(o[0]) === String(val()) ? 'Puesto' : null, ac: 'Poner', a: function () { poner(o[0]); volver(); } }; }) }; }, Math.max(0, i));
      }
    };
  }
  function opc(t, k, ops, luego) { return escoger(t, ops, function () { return aj()[k]; }, function (v) { aj()[k] = v; if (luego) luego(); guardar(); }); }
  /** Un número: sumar, restar y listo */
  function numero(t, val, poner, o) {
    var ver = o.ver || fmt;
    return {
      t: t, v: ver(val()), sub: true, ac: 'Cambiar', a: function () {
        entrar(function () {
          if (o.vive && !o.vive()) return null;
          var L = o.pasos, mover = function (d) { return function () { var v = Math.max(o.min, Math.min(o.max, Math.round(((Number(val()) || 0) + d) * 100) / 100)); poner(v); }; };
          var et = o.verPaso || fmt;
          return {
            titulo: t, volver: 'Listo',
            filas: L.map(function (d) { return { t: 'Sumar ' + et(d), a: mover(d), ac: 'Sumar' }; }).concat(L.map(function (d) { return { t: 'Restar ' + et(d), a: mover(-d), ac: 'Restar' }; })),
            esc: { lb: t, val: ver(val()) }
          };
        });
      }
    };
  }
  function num(t, k, o) { return numero(t, function () { return aj()[k]; }, function (v) { aj()[k] = v; guardar(); }, o); }
  function preguntar(t, boton, f) {
    entrar(function () { return { titulo: 'Confirmar', sinVolver: true, filas: [{ t: 'No, volver', a: volver, atras: true }, { t: boton, peligro: true, a: function () { pila.pop(); f(); dibujar(); } }], esc: { lb: 'Confirmar', val: t } }; });
  }
  function texto(titulo, txt, poner, max) { J.texto({ titulo: titulo, txt: txt || '', max: max || 16, poner: poner, fin: dibujar }); }
  /** Lista de números (los valores de una ruleta) */
  function valores(t, k, paso) {
    return sub(t, function () {
      var L = aj()[k] || [];
      return {
        titulo: t, filas: L.map(function (v, i) {
          return sub('Valor ' + (i + 1), function () {
            var M = aj()[k]; if (M[i] == null) return null;
            return { titulo: 'Valor ' + (i + 1), filas: [
              numero('Valor', function () { return aj()[k][i]; }, function (x) { aj()[k][i] = x; guardar(); }, { min: 5, max: 5000, pasos: [paso, paso * 10] }),
              M.length > 2 ? hacer('Quitar', function () { M.splice(i, 1); guardar(); volver(); }) : null] };
          }, fmt(v));
        }).concat(L.length < 12 ? [hacer('Agregar valor', function () { L.push(L[L.length - 1] || paso * 10); aj()[k] = L; guardar(); })] : [])
      };
    }, (aj()[k] || []).length + ' valores');
  }
  function quien(id) { return cfg().jugadores.filter(function (j) { return j.id === id; })[0]; }
  function porNombre(n) { return cfg().jugadores.filter(function (j) { return j.nombre === n; })[0] || { id: String(n), nombre: n, av: 1 }; }
  function ladoJug(j, extra) { return { j: j, lb: extra || '', val: j.nombre }; }

  // ------------------------------------------------------------ principal
  function raiz() {
    var c = cfg();
    return {
      titulo: 'Ajustes', filas: [
        sub('Perfiles', perfiles, c.jugadores.length + ' jugadores'),
        sub('Liga', liga, c.liga.nombre || 'Liga'),
        sub('Reglas del juego', reglas),
        sub('Sonidos y voces', sonidos),
        sub('Brillo y apariencia', apariencia),
        sub('Tablero y botones', tablero),
        sub('Récords de desafíos', records),
        J.hayMusica() ? hacer('Música', J.musica, null, 'Abrir') : null,
        sub('Máquina y conexión', maquina)
      ]
    };
  }

  // ------------------------------------------------------------ perfiles
  function perfiles() {
    return {
      titulo: 'Perfiles', filas: [hacer('Nuevo perfil', nuevoPerfil, null, 'Crear')].concat(cfg().jugadores.map(function (j) {
        var f = sub(j.nombre, function () { return perfil(j.id); }, j.invitado ? 'Invitado' : 'Liga'); f.j = j; return f;
      }))
    };
  }
  function repetido(n, id) { return cfg().jugadores.some(function (x) { return x.id !== id && x.nombre.trim().toLowerCase() === n.toLowerCase(); }); }
  function crearPerfil(luego) {
    texto('Nombre del jugador nuevo', '', function (n) {
      if (!n) return 'Falta el nombre';
      if (repetido(n)) return 'Ya hay un jugador llamado ' + n;
      var j = { id: 'j' + Date.now().toString(36), nombre: n, av: (cfg().jugadores.length % B.N_RANAS) + 1 };
      cfg().jugadores.push(j); guardar(); luego(j);
    });
  }
  function nuevoPerfil() { crearPerfil(function (j) { pila.push({ f: function () { return perfil(j.id); }, sel: 0 }); }); }
  function perfil(id) {
    var P = cfg().jugadores, j = quien(id); if (!j) return null;
    var i = P.indexOf(j), con = !!cfg().media['foto_' + id], voz = !!cfg().media['nombre_' + id];
    var mover = function (d) { return function () { var L = cfg().jugadores, a = L.indexOf(quien(id)), b = a + d; if (b < 0 || b >= L.length) return; var x = L[a]; L[a] = L[b]; L[b] = x; guardar(); }; };
    return {
      titulo: j.nombre, esc: ladoJug(j, (i + 1) + '° de la lista'), filas: [
        hacer('Cambiar nombre', function () { J.renombrar(j, dibujar); }),
        hacer(con ? 'Cambiar foto' : 'Tomar foto', function () { J.foto1(j); }, null, 'Abrir cámara'),
        con ? hacer('Quitar foto', function () { preguntar('¿Quitar la foto de ' + j.nombre + '?', 'Sí, quitar', function () { borrarMedio('foto_' + id); }); }) : null,
        con ? null : hacer('Cambiar rana', function () { j.av = (Number(j.av) || 1) % B.N_RANAS + 1; guardar(); }, null, 'Otra rana'),
        { t: 'Juega en la liga', v: sn(!j.invitado), a: function () { j.invitado = !j.invitado; guardar(); } },
        sub('Voz del nombre', function () { return quien(id) ? grabadora('Voz del nombre', 'nombre_' + id, null, !!cfg().media['nombre_' + id]) : null; }, voz ? 'Tu voz' : 'Automática'),
        i > 0 ? hacer('Subir en la lista', mover(-1)) : null,
        i < P.length - 1 ? hacer('Bajar en la lista', mover(1)) : null,
        P.length > 1 ? { t: 'Borrar perfil', peligro: true, a: function () { preguntar('¿Borrar a ' + j.nombre + '?', 'Sí, borrar', function () { var L = cfg().jugadores; L.splice(L.indexOf(quien(id)), 1); guardar(); }); } } : null
      ]
    };
  }
  function borrarMedio(slot) { delete cfg().media[slot]; api.borrar(slot).catch(function () { J.aviso('No se pudo borrar'); }); }

  // ------------------------------------------------------------ liga
  function L() { return cfg().liga; }
  function ronda(id) { return L().rondas.filter(function (r) { return r.id === id; })[0]; }
  function deLiga() { return cfg().jugadores.filter(function (j) { return !j.invitado; }); }
  function liga() {
    var l = L(), dd = B.deudasLiga(l), pz = B.pozoLiga(l), T = B.tablaLiga(l), ter = l.terminadas || [];
    return {
      titulo: l.nombre || 'Liga', filas: [
        sub('Tabla', function () {
          var X = B.tablaLiga(L());
          return { titulo: 'Tabla', filas: X.map(function (x) { return { t: x.lugar + '° ' + x.nombre, v: fmt(x.puntos), j: porNombre(x.nombre), ac: 'Ver', a: function () { } }; }) };
        }, T.length ? T[0].nombre + ' va primero' : 'Sin puntos'),
        sub('Rondas', function () {
          return { titulo: 'Rondas', filas: [hacer('Anotar una ronda', nuevaRonda, null, 'Anotar')].concat(L().rondas.slice().reverse().map(function (r) { return sub('Ronda ' + r.n, function () { return verRonda(r.id); }, r.fecha ? B.fechaCorta(r.fecha) : 'Sin fecha'); })) };
        }, l.rondas.length),
        sub('Por cobrar', function () {
          var D = B.deudasLiga(L());
          return { titulo: 'Por cobrar', filas: D.map(function (x) { return { t: x.nombre, v: B.pesos(x.total), j: porNombre(x.nombre), ac: 'Ya pagó', a: function () { preguntar('¿' + x.nombre + ' pagó ' + B.pesos(x.total) + '?', 'Sí, pagó', function () { L().rondas.forEach(function (r) { if (r.deben) r.deben = r.deben.filter(function (y) { return y !== x.nombre; }); }); guardar(); }); } }; }) };
        }, dd.length ? B.pesos(pz.pendiente) : 'Nada'),
        { t: 'Pozo', v: B.pesos(pz.total), ac: 'Ver', a: function () { } },
        numero('Aporte por jugador', function () { return L().aporte; }, function (v) { L().aporte = v; guardar(); }, { min: 0, max: 100000, pasos: [500, 5000], ver: B.pesos, verPaso: B.pesos }),
        sub('Puntos por puesto', function () {
          return { titulo: 'Puntos por puesto', filas: L().puntos.map(function (p, i) { return numero((i + 1) + '° puesto', function () { return L().puntos[i]; }, function (v) { L().puntos[i] = v; guardar(); }, { min: 0, max: 10000, pasos: [50, 500] }); }) };
        }),
        hacer('Nombre de la liga', function () { texto('Nombre de la liga', L().nombre, function (n) { if (!n) return 'Falta el nombre'; L().nombre = n; guardar(); }, 24); }, null),
        T.some(function (x) { return x.puntos > 0; }) ? { t: 'Terminar liga', peligro: true, a: terminarLiga } : null,
        ter.length ? sub('Ligas terminadas', function () {
          return { titulo: 'Ligas terminadas', filas: (L().terminadas || []).slice().reverse().map(function (t) { var C = B.cierreLiga(t).campeones; return sub(t.nombre, function () { return verLiga(t.id); }, C.map(function (x) { return x.nombre; }).join(' y ')); }) };
        }, ter.length) : null
      ]
    };
  }
  function nuevaRonda() {
    var l = L(), G = deLiga(), r = { id: 'm' + Date.now().toString(36), n: l.rondas.length + 1, fecha: B.fechaISO(), resultados: G.slice(0, l.puntos.length).map(function (j) { return j.nombre; }), pagaron: G.length, aporte: Number(l.aporte) || 0 };
    l.rondas.push(r); guardar(); entrar(function () { return verRonda(r.id); });
  }
  function mover1(f, d) { var p = f.split('-'); return B.fechaISO(new Date(+p[0], +p[1] - 1, +p[2] + d, 12)); }
  function verRonda(id) {
    var r = ronda(id); if (!r) return null;
    var l = L(), P = l.puntos;
    var nombres = r.jugaron && r.jugaron.length ? r.jugaron.concat(r.resultados) : cfg().jugadores.map(function (j) { return j.nombre; }).concat(r.resultados);
    nombres = nombres.filter(function (n, i) { return n && nombres.indexOf(n) === i; });
    var filas = P.map(function (p, i) {
      return escoger((i + 1) + '° puesto', [['', 'Nadie']].concat(nombres.map(function (n) { return [n, n, porNombre(n)]; })).concat(nombres.length < 3 ? [['', 'Nadie']] : []), function () { return (ronda(id) || r).resultados[i] || ''; }, function (n) {
        var R = ronda(id).resultados, ya = n ? R.indexOf(n) : -1;   // nadie queda en dos puestos: se intercambian
        while (R.length <= i) R.push('');
        if (ya >= 0 && ya !== i) R[ya] = R[i]; R[i] = n; guardar();
      });
    });
    filas.push(sub('Fecha', function () {
      var x = ronda(id); if (!x) return null;
      var hoy = B.fechaISO(), f = /^\d{4}-\d\d-\d\d$/.test(x.fecha || '') ? x.fecha : hoy, poner = function (d) { return function () { var q = mover1(f, d); x.fecha = q > hoy ? hoy : q; guardar(); }; };
      return { titulo: 'Fecha de la ronda ' + x.n, volver: 'Listo', filas: [hacer('Hoy', function () { x.fecha = hoy; guardar(); }), hacer('Un día antes', poner(-1)), hacer('Un día después', poner(1)), hacer('Una semana antes', poner(-7)), hacer('Una semana después', poner(7))],
        esc: { lb: 'Ronda ' + x.n, val: x.fecha ? B.fechaCorta(x.fecha) : 'Sin fecha' } };
    }, r.fecha ? B.fechaCorta(r.fecha) : 'Sin fecha'));
    if (r.jugaron) filas.push(sub('Quién pagó', function () {
      var x = ronda(id); if (!x) return null;
      return { titulo: 'Quién pagó la ronda ' + x.n, filas: x.jugaron.map(function (n) { var debe = (x.deben || []).indexOf(n) >= 0; return { t: n, v: debe ? 'Debe' : 'Pagó', j: porNombre(n), a: function () { x.deben = x.deben || []; var k = x.deben.indexOf(n); if (k >= 0) x.deben.splice(k, 1); else x.deben.push(n); guardar(); } }; }) };
    }, B.pagaronRonda(r) + ' de ' + r.jugaron.length));
    else filas.push(numero('Cuántos pagaron', function () { return (ronda(id) || r).pagaron || 0; }, function (v) { var x = ronda(id); x.pagaron = v; if (x.aporte == null) x.aporte = Number(L().aporte) || 0; guardar(); }, { min: 0, max: 99, pasos: [1], vive: function () { return !!ronda(id); } }));
    filas.push({ t: 'Borrar ronda', peligro: true, a: function () { preguntar('¿Borrar la ronda ' + r.n + '?', 'Sí, borrar', function () { var l = L(); l.borradas = (l.borradas || []).concat(id).slice(-50); l.rondas = l.rondas.filter(function (x) { return x.id !== id; }); l.rondas.forEach(function (x, i) { x.n = i + 1; }); guardar(); }); } });
    return { titulo: 'Ronda ' + r.n, filas: filas };
  }
  function subeV() { var l = L(); l.v = (Number(l.v) || 0) + 1; }
  function terminarLiga() {
    var l = L(), C = B.cierreLiga(l), nom = l.nombre || 'Liga', m = /^(.*?)(\d+)\s*$/.exec(nom), sig = m ? m[1] + (Number(m[2]) + 1) : nom + ' 2';
    if (!C.campeones.length) return;
    preguntar('¿Terminar ' + nom + '? Gana ' + C.campeones.map(function (x) { return x.nombre; }).join(' y '), 'Sí, anunciar', function () {
      var l = L(), id = 'l' + Date.now().toString(36);
      l.terminadas = (l.terminadas || []).concat({ id: id, nombre: nom, fin: B.fechaISO(), puntos: l.puntos.slice(), aporte: l.aporte, rondas: l.rondas });
      l.rondas = []; l.nombre = sig; subeV(); guardar(); limpiar(); J.campeon(id);
    });
  }
  function verLiga(id) {
    var ter = L().terminadas || [], t = ter.filter(function (x) { return x.id === id; })[0]; if (!t) return null;
    var C = B.cierreLiga(t), dd = B.deudasLiga(t), ultima = ter[ter.length - 1] === t && !L().rondas.length;
    return {
      titulo: t.nombre, filas: [
        hacer('Mostrar campeón', function () { limpiar(); J.campeon(id); }, null, 'Mostrar'),
        sub('Tabla', function () { return { titulo: t.nombre, filas: B.tablaLiga(t).map(function (x) { return { t: x.lugar + '° ' + x.nombre, v: fmt(x.puntos), j: porNombre(x.nombre), ac: 'Ver', a: function () { } }; }) }; }),
        { t: 'Pozo', v: B.pesos(C.pozo), ac: 'Ver', a: function () { } }].concat(dd.map(function (x) {
          return { t: x.nombre + ' debe', v: B.pesos(x.total), ac: 'Ya pagó', a: function () { preguntar('¿' + x.nombre + ' pagó ' + B.pesos(x.total) + '?', 'Sí, pagó', function () { var q = (L().terminadas || []).filter(function (y) { return y.id === id; })[0]; if (q) q.rondas.forEach(function (r) { if (r.deben) r.deben = r.deben.filter(function (y) { return y !== x.nombre; }); }); guardar(); }); } };
        })).concat([
          ultima ? hacer('Seguir jugando esta liga', function () { preguntar('¿Reabrir ' + t.nombre + '?', 'Sí, reabrir', function () { var l = L(); l.terminadas = l.terminadas.filter(function (x) { return x.id !== id; }); l.nombre = t.nombre; l.puntos = t.puntos; l.aporte = t.aporte; l.rondas = t.rondas; subeV(); guardar(); }); }) : null,
          { t: 'Borrar liga', peligro: true, a: function () { preguntar('¿Borrar ' + t.nombre + ' para siempre?', 'Sí, borrar', function () { var l = L(); l.terminadas = l.terminadas.filter(function (x) { return x.id !== id; }); subeV(); guardar(); }); } }])
    };
  }

  // ------------------------------------------------------------ reglas
  function reglas() {
    var g = [['gana', 'Gana el chico'], ['bonus', 'Suma bonus']];
    return {
      titulo: 'Reglas del juego', filas: [
        num('Bolas por turno', 'bolasPorTurno', { min: 1, max: 12, pasos: [1] }),
        num('Puntaje máximo', 'puntajeMaximo', { min: 1000, max: 10000, pasos: [500] }),
        opc('Rana del centro', 'ruletaBonus', [['nunca', 'Valor fijo'], ['rana', 'Gira la ruleta']]),
        si('Ruleta de ranas pequeñas', 'ruletaRanitas'),
        num('Blanqueos para descuento', 'limiteBlanqueos', { min: 1, max: 10, pasos: [1] }),
        num('Descuento fijo', 'puntosDescuento', { min: 0, max: 2000, pasos: [10, 100] }),
        opc('La moñona', 'efectoMonona', g),
        num('Bonus de moñona', 'bonusMonona', { min: 0, max: 5000, pasos: [50, 500] }),
        si('Profesional: llegar exacto', 'exactoProfesional'),
        opc('Premio de la lotería', 'premioLoteria', g),
        num('Bonus de lotería', 'bonusLoteria', { min: 0, max: 5000, pasos: [50, 500] }),
        opc('La partida termina', 'terminar', [['todos', 'Con todos los puestos'], ['primero', 'Al primer ganador']]),
        si('Igualar la ronda', 'igualarRonda'),
        valores('Ruleta de la rana del fondo', 'valoresFondo', 10),
        valores('Ruleta de bonus', 'valoresRuleta', 10),
        valores('Ruleta de ranas pequeñas', 'valoresRanitas', 10),
        valores('Ruleta de descuento', 'valoresDescuento', 10),
        valores('Números de lotería', 'loteriaValores', 10)
      ]
    };
  }

  // ------------------------------------------------------------ apariencia
  /** Se ve de una vez en la pantalla mientras se cambia */
  function brillo() {
    var va = B.brillo(aj().brillo), pon = function (v) { return function () { aj().brillo = B.brillo(v); J.brillo(); guardar(); }; };
    var fijo = function (t, v) { return { t: t, v: Math.round(v * 100) + '%', ac: 'Poner', dib: 'sol', col: v > 1 ? 'na' : v < 1 ? 'mo' : 'az', a: pon(v) }; };
    return {
      titulo: 'Brillo de la pantalla', volver: 'Listo',
      esc: { lb: va > 1 ? 'Para mucha luz' : va <= 0.4 ? 'Para la noche' : 'Brillo', val: Math.round(va * 100) + '%', desc: 'De 10% a 160%' },
      filas: [
        { t: 'Subir brillo', ac: 'Subir', dib: 'mas', col: 've', a: pon(va + 0.1) }, { t: 'Bajar brillo', ac: 'Bajar', dib: 'menos', col: 'tu', a: pon(va - 0.1) },
        fijo('Mucha luz', 1.6), fijo('Normal', 1), fijo('Noche', 0.3)
      ]
    };
  }
  function apariencia() {
    return {
      titulo: 'Brillo y apariencia', filas: [
        sub('Brillo de la pantalla', brillo, Math.round(B.brillo(aj().brillo) * 100) + '%'),
        opc('Tema', 'tema', [['taberna', 'Taberna'], ['neon', 'Neón'], ['tv', 'Transmisión']], J.tema),
        opc('Idioma', 'idioma', [['es', 'Español'], ['en', 'English'], ['fr', 'Français']], J.tema),
        hacer('Nombre del local', function () { texto('Nombre del local', cfg().nombreSala, function (n) { if (!n) return 'Falta el nombre'; cfg().nombreSala = n; J.tema(); guardar(); }, 20); }, cfg().nombreSala, 'Escribir'),
        si('Video al encender', 'videoIntro'), si('Bolas al empezar la partida', 'bolasInicio'), si('Publicidad en la espera', 'publicidad')
      ]
    };
  }

  // ------------------------------------------------------------ sonidos
  function traerPaquetes() { return api.paquetes().then(function (p) { paqs = p || []; J.paquetes(paqs); if (sitio) dibujar(); }).catch(function () { }); }
  function propio() { return paqs.filter(function (p) { return p.id === aj().paquetePropio; })[0]; }
  function mio(slot) { var p = propio(); return !!(p && p.sonidos && p.sonidos[slot]); }
  function volumen(t, k) { return num(t, k, { min: 0, max: 1, pasos: [0.05], ver: function (v) { return Math.round(v * 100) + '%'; }, verPaso: function (v) { return Math.round(v * 100) + '%'; } }); }
  function sonidos() {
    return {
      titulo: 'Sonidos y voces', filas: [
        opc('Qué suena', 'fuenteSonido', [['biblioteca', 'Biblioteca'], ['paquete', 'Mi paquete'], ['sintetica', 'Voz sintética']], function () { if (aj().fuenteSonido === 'paquete' && !aj().paqueteSonidos && paqs[0]) aj().paqueteSonidos = paqs[0].id; }),
        volumen('Volumen de las voces', 'volVoz'), volumen('Volumen de la música', 'volMusica'),
        si('Anunciar el turno', 'decirTurno'), si('Música en las celebraciones', 'musicaCelebracion'),
        opc('Celebrar tiros desde', 'celebrarDesde', B.valoresUnicos(cfg()).slice().sort(function (a, b) { return a - b; }).map(function (v) { return [v, v + ' puntos']; })),
        sub('Sonido de cada momento', momentos), sub('Paquetes de sonidos', paquetes, paqs.length)
      ]
    };
  }
  function eventos() { return B.slots(cfg()).filter(function (x) { return x.grupo === 'voz' || x.grupo === 'cel'; }).concat([{ slot: 'menu', etiqueta: 'Moverse en el menú' }]); }
  function clip(id) { if (id === '@jugador') return 'Número del jugador'; var c = B.clipBiblioteca(id); return c ? c.nombre : id; }
  function momentos() {
    var esCuenta = function (e) { return /^cuenta_/.test(e.slot); }, fila = function (e) { var A = B.asignacion(cfg(), e.slot); return sub(e.etiqueta, function () { return momento(e); }, mio(e.slot) ? 'Tu voz' : A.length > 1 ? A.length + ' sonidos' : A.length ? clip(A[0]) : 'Automático'); };
    return { titulo: 'Sonido de cada momento', filas: eventos().filter(function (e) { return !esCuenta(e); }).map(fila)
      .concat([sub('Cuenta regresiva del desafío', function () { return { titulo: 'Cuenta regresiva', filas: eventos().filter(esCuenta).map(fila) }; }), hacer('Todo como de fábrica', function () { preguntar('¿Volver a los sonidos de fábrica?', 'Sí, volver', function () { aj().asignacion = {}; guardar(); }); })]) };
  }
  function momento(e) {
    return { titulo: e.etiqueta, filas: [
      hacer('Escuchar', function () { J.probar(e.slot); }, null, 'Escuchar'),
      sub('Elegir de la biblioteca', function () {
        var ops = (e.slot === 'turno' ? [{ id: '@jugador', nombre: 'Número del jugador' }] : []).concat(B.BIBLIOTECA.filter(function (x) { return e.slot !== 'turno' || x.cat !== 'jugadores'; }));
        return { titulo: e.etiqueta, volver: 'Listo', filas: ops.map(function (x) { var A = B.asignacion(cfg(), e.slot), on = A.indexOf(x.id) >= 0; return { t: x.nombre, v: on ? 'Suena' : 'No', ac: on ? 'Quitar' : 'Poner', a: function () { var n = on ? A.filter(function (y) { return y !== x.id; }) : A.concat(x.id), o = {}; Object.keys(aj().asignacion || {}).forEach(function (k) { o[k] = aj().asignacion[k]; }); o[e.slot] = n; aj().asignacion = o; guardar(); if (!on && x.id !== '@jugador') J.probarClip(x.id); } }; }) };
      }),
      e.slot === 'menu' ? null : sub('Grabar mi voz', function () { return grabadora(e.etiqueta, e.slot, true, mio(e.slot)); }, mio(e.slot) ? 'Grabada' : null),
      hacer('Como de fábrica', function () { var o = {}; Object.keys(aj().asignacion || {}).forEach(function (k) { if (k !== e.slot) o[k] = aj().asignacion[k]; }); aj().asignacion = o; guardar(); J.aviso('Quedó como de fábrica'); })
    ] };
  }
  function paquetes() {
    return { titulo: 'Paquetes de sonidos', filas: [hacer('Crear paquete', function () { texto('Nombre del paquete', '', function (n) { if (!n) return 'Falta el nombre'; api.crearPaquete(n).then(traerPaquetes).catch(function () { J.aviso('No se pudo crear'); }); }, 24); }, null, 'Crear')].concat(paqs.map(function (p) { return sub(p.nombre, function () { return paquete(p.id); }, aj().fuenteSonido === 'paquete' && aj().paqueteSonidos === p.id ? 'En uso' : Object.keys(p.sonidos || {}).length + ' sonidos'); })) };
  }
  function paquete(id) {
    var p = paqs.filter(function (x) { return x.id === id; })[0]; if (!p) return null;
    return { titulo: p.nombre, filas: [
      hacer('Usar este paquete', function () { aj().fuenteSonido = 'paquete'; aj().paqueteSonidos = id; guardar(); J.aviso(p.nombre + ' en uso'); }, null, 'Usar'),
      si('Completar con la biblioteca', 'completarConBiblioteca'),
      hacer('Cambiar nombre', function () { texto('Nombre del paquete', p.nombre, function (n) { if (!n) return 'Falta el nombre'; p.nombre = n; api.renombrarPaquete(id, n).then(traerPaquetes).catch(function () { J.aviso('No se pudo cambiar'); }); }, 24); }),
      { t: 'Borrar paquete', peligro: true, a: function () { preguntar('¿Borrar ' + p.nombre + ' y sus grabaciones?', 'Sí, borrar', function () { paqs = paqs.filter(function (x) { return x.id !== id; }); if (aj().paqueteSonidos === id) { aj().paqueteSonidos = ''; if (aj().fuenteSonido === 'paquete') aj().fuenteSonido = 'biblioteca'; } if (aj().paquetePropio === id) aj().paquetePropio = ''; guardar(); api.borrarPaquete(id).then(traerPaquetes).catch(function () { J.aviso('No se pudo borrar'); }); }); } }] };
  }

  // Grabar con el micrófono de la máquina. enPaquete: va a "Mis grabaciones"; si no, es la voz del nombre
  function pararGrabacion() { if (!graba) return; var g = graba; graba = null; clearInterval(g.iv); try { if (g.rec && g.rec.state !== 'inactive') { g.rec.onstop = null; g.rec.stop(); } } catch (e) { } if (g.flujo) g.flujo.getTracks().forEach(function (t) { t.stop(); }); if (g.url) URL.revokeObjectURL(g.url); }
  function grabadora(t, slot, enPaquete, hay) {
    var g = graba && graba.slot === slot ? graba : null, f = g ? g.fase : '';
    var lado = { lb: t, val: (f === 'graba' ? 'Grabando ' + Math.max(0, Math.ceil(10 - (Date.now() - g.t0) / 1000)) : f === 'lista' ? 'Grabado' : f === 'guarda' ? 'Guardando' : hay ? 'Tu voz' : 'Sin grabar') };
    var L = f === 'graba' ? [hacer('Parar', function () { try { g.rec.stop(); } catch (e) { pararGrabacion(); } })]
      : f === 'lista' ? [hacer('Guardar', function () { guardarGrabacion(g, slot, enPaquete); }), hacer('Escuchar', function () { J.sonar(g.url); }), hacer('Grabar otra vez', function () { grabar(slot); })]
        : f === 'pide' || f === 'guarda' ? [] : [hacer('Grabar', function () { grabar(slot); }), hay ? hacer('Borrar la grabación', function () { preguntar('¿Borrar la grabación?', 'Sí, borrar', function () {
          if (enPaquete) api.borrarDePaquete(aj().paquetePropio, slot).then(traerPaquetes).catch(function () { J.aviso('No se pudo borrar'); }); else borrarMedio(slot); }); }) : null];
    return { titulo: t, filas: L, esc: lado };
  }
  function grabar(slot) {
    pararGrabacion();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { J.aviso('Esta máquina no tiene micrófono disponible'); return; }
    var g = graba = { slot: slot, fase: 'pide', partes: [] }; J.silencio();
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
      if (graba !== g) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      g.flujo = s; g.rec = new MediaRecorder(s); g.t0 = Date.now(); g.fase = 'graba';
      g.rec.ondataavailable = function (e) { if (e.data && e.data.size) g.partes.push(e.data); };
      g.rec.onstop = function () {
        clearInterval(g.iv); s.getTracks().forEach(function (t) { t.stop(); }); if (graba !== g) return;
        g.blob = new Blob(g.partes, { type: (g.rec.mimeType || 'audio/webm').split(';')[0] });
        if (!g.blob.size) { graba = null; J.aviso('No se grabó nada'); } else { g.url = URL.createObjectURL(g.blob); g.fase = 'lista'; }
        dibujar();
      };
      g.rec.start(); pila[pila.length - 1].sel = 0;
      g.iv = setInterval(function () { if (graba !== g) { clearInterval(g.iv); return; } if (Date.now() - g.t0 > 10000) { clearInterval(g.iv); try { g.rec.stop(); } catch (e) { } return; } dibujar(); }, 500);
      dibujar();
    }).catch(function () { if (graba === g) graba = null; J.aviso('No se pudo usar el micrófono'); if (sitio) dibujar(); });
  }
  function guardarGrabacion(g, slot, enPaquete) {
    var ext = /mp4|aac/.test(g.blob.type) ? 'm4a' : /ogg/.test(g.blob.type) ? 'ogg' : 'webm', p;
    g.fase = 'guarda';
    if (!enPaquete) p = api.subir(slot, g.blob, ext).then(function () { return J.recargar(); });
    else p = (propio() ? Promise.resolve(propio()) : api.crearPaquete('Mis grabaciones').then(function (x) { aj().paquetePropio = x.id; paqs.push(x); return J.guardarYa().then(function () { return x; }); }))
      .then(function (x) { return api.subirAPaquete(x.id, slot, g.blob, ext); }).then(traerPaquetes);
    p.then(function () { J.aviso('Guardado'); pararGrabacion(); if (sitio) dibujar(); }, function () { g.fase = 'lista'; J.aviso('No se pudo guardar'); if (sitio) dibujar(); });
  }

  // ------------------------------------------------------------ tablero
  function tecla(k) { return k ? String(k).replace(/KEYCODE_/g, '') : 'Sin tecla'; }
  function hueco(id) { return cfg().tablero.filter(function (h) { return h.id === id; })[0]; }
  function tablero() {
    return { titulo: 'Tablero y botones', filas: [
      hacer('Calibrar todo', function () { J.calibrar(); }, null, 'Empezar'),
      sub('Huecos', function () {
        return { titulo: 'Huecos', filas: cfg().tablero.map(function (h) { return sub(h.nombre, function () { return verHueco(h.id); }, fmt(h.valor)); }).concat([hacer('Agregar hueco', function () { var id = 'h' + Date.now().toString(36); cfg().tablero.push({ id: id, nombre: 'Hueco nuevo', valor: 10, tipo: 'hueco', tecla: '' }); guardar(); entrar(function () { return verHueco(id); }); }, null, 'Agregar')]) };
      }, cfg().tablero.length),
      sub('Botones', function () {
        return { titulo: 'Botones', filas: [['A', 'Botón CAMBIAR'], ['B', 'Botón ACEPTAR'], ['FIN', 'Bola perdida']].map(function (x) { return hacer(x[1], function () { J.calibrar([{ tipo: 'accion', act: x[0], nombre: x[1] }]); }, tecla((cfg().teclas[x[0]] || []).join(' · ')), 'Detectar'); }) };
      }),
      opc('Modelo de tablero', 'tablero', [['original', 'Original de la máquina'], ['clasico', 'Clásico'], ['rana', 'Rana']], J.cambiarTablero),
      opc('Modo teclado', 'modoTeclado', [['combos', 'Combos de huecos'], ['estandar', 'Estándar']]),
      hacer('Teclas de fábrica', function () { preguntar('¿Poner huecos y botones de fábrica?', 'Sí, ponerlos', function () { var c = cfg(); c.tablero = B.clonar(B.TABLEROS.original); c.ajustes.tablero = 'original'; c.ajustes.modoTeclado = 'combos'; c.ajustes.ruletaBonus = 'nunca'; c.teclas = B.clonar(B.TECLAS_FABRICA); guardar(); J.aviso('Listo: como de fábrica'); }); })
    ] };
  }
  function verHueco(id) {
    var h = hueco(id); if (!h) return null;
    return { titulo: h.nombre, filas: [
      numero('Puntos', function () { return (hueco(id) || h).valor; }, function (v) { hueco(id).valor = v; guardar(); }, { min: 0, max: 5000, pasos: [5, 50], vive: function () { return !!hueco(id); } }),
      escoger('Tipo', B.TIPOS_HUECO, function () { return (hueco(id) || h).tipo; }, function (v) { hueco(id).tipo = v; guardar(); }),
      hacer('Detectar con una bola', function () { J.calibrar([{ tipo: 'hueco', id: id, nombre: h.nombre + ' (' + h.valor + ')' }]); }, tecla(h.tecla), 'Detectar'),
      hacer('Cambiar nombre', function () { texto('Nombre del hueco', h.nombre, function (n) { if (!n) return 'Falta el nombre'; hueco(id).nombre = n; guardar(); }, 20); }),
      cfg().tablero.length > 1 ? { t: 'Quitar hueco', peligro: true, a: function () { preguntar('¿Quitar ' + h.nombre + '?', 'Sí, quitar', function () { cfg().tablero = cfg().tablero.filter(function (x) { return x.id !== id; }); guardar(); }); } } : null
    ] };
  }

  // ------------------------------------------------------------ récords
  function records() {
    var R = cfg().records || {}, D = { rana3: ['Atina la rana', 3, ' tiros'], alto5: ['El más alto', 5, ' tiros'], reloj60: ['Contra reloj', 60, ' segundos'] };
    var K = Object.keys(R).filter(function (k) { return (R[k] || []).length && D[k.split('_')[0]]; });
    return { titulo: 'Récords de desafíos', filas: K.length ? K.map(function (k) {
      var q = k.split('_'), d = D[q[0]], t = d[0] + ' · ' + (q[1] || d[1]) + d[2];
      return sub(t, function () {
        var X = (cfg().records || {})[k]; if (!X || !X.length) return null;
        return { titulo: t, filas: X.map(function (r, i) { return { t: (i + 1) + '° ' + r.nombre + (r.fecha ? ' · ' + r.fecha : ''), v: fmt(r.valor), ac: 'Ver', a: function () { } }; }).concat([{ t: 'Borrar récords', peligro: true, a: function () { preguntar('¿Borrar estos récords?', 'Sí, borrar', function () { delete cfg().records[k]; J.records(k, []); }); } }]) };
      }, R[k][0].nombre + ' ' + fmt(R[k][0].valor));
    }) : [{ t: 'Todavía no hay récords', ac: 'Ver', a: function () { } }] };
  }

  // ------------------------------------------------------------ máquina
  function maquina() {
    var i = J.info(), e = J.equipo(), op = function (a, d) { return function () { api.cmd(a, d).catch(function () { J.aviso('No se pudo hacer'); }); }; };
    return { titulo: 'Máquina y conexión', filas: [
      con(hacer('Actualizar por internet', J.actualizar, J.textoActu(), 'Buscar o instalar'), { lb: 'Versión instalada', val: e.version, desc: J.textoActu() }),
      con(hacer('Red propia de la máquina', J.red, i.red ? 'Encendida' : 'Apagada'), e.red ? { lb: 'Red propia', val: e.red.ssid, desc: 'Clave: ' + e.red.clave } : { lb: 'Red propia', val: 'Apagada', desc: 'WiFi: ' + e.ip }),
      con(hacer('Bluetooth para el celular', J.bluetooth, i.bt ? 'Hacer visible' : 'Encender', 'Hacer visible'), e.bt ? { lb: 'Bluetooth', val: e.bt } : null),
      J.hayMusica() ? hacer('Permiso para ver la música', op('musica', { op: 'permiso' }), null, 'Abrir') : null,
      J.hayMusica() ? hacer('Permiso para poner canciones', op('musica', { op: 'volver' }), null, 'Abrir') : null,
      hacer('Abrir la bolirana al encender', op('launcher', { activar: true }), null, 'Activar'),
      hacer('No abrirla al encender', op('launcher', { activar: false }), null, 'Quitar'),
      { t: 'Cerrar el juego', peligro: true, a: function () { preguntar('¿Cerrar el juego?', 'Sí, cerrar', op('salir')); } }
    ] };
  }

  // ------------------------------------------------------------ durante la partida o el desafío
  function terminarPartida() {
    var C = J.comps(); if (!C) return null;
    var g = C.slice().sort(function (a, b) { return b.puntos - a.puntos; })[0], emp = C.filter(function (c) { return c.puntos === g.puntos; }).length > 1;
    var va = emp ? { lb: 'Van', val: 'Empatados', desc: fmt(g.puntos) + ' puntos' } : { j: g.miembros[0], lb: 'Va ganando', val: g.nombre, desc: fmt(g.puntos) + ' puntos' };
    return { titulo: 'Terminar', volver: 'Seguir jugando', volverPrimero: true, volverEsc: va, filas: [
      con(hacer('Ver resultados', function () { limpiar(); J.terminar(); }, null, 'Terminar'), Object.assign({}, va, { desc: 'Se acaba la partida' }), 'trofeo'),
      { t: 'Salir sin guardar', peligro: true, ac: 'Salir', a: function () { preguntar('¿Salir sin guardar los puntos?', 'Sí, salir', function () { limpiar(); J.salirPartida(); }); } }] };
  }
  function puntos() {
    var C = J.comps(); if (!C) return null;
    return { titulo: 'Corregir puntos', filas: C.map(function (c) {
      var ver = function () { return (J.comps() || []).filter(function (x) { return x.id === c.id; })[0] || c; };
      var f = numero(c.nombre, function () { return ver().puntos; }, function (v) { J.ajustar(c.id, v - ver().puntos); }, { min: 0, max: 99999, pasos: [5, 20, 100], vive: function () { return !!J.comps(); } });
      f.j = c.miembros[0]; return f;
    }) };
  }
  function agregar() {
    var C = J.comps(); if (!C) return null;
    var usados = {}; C.forEach(function (c) { usados[c.id] = 1; c.miembros.forEach(function (m) { usados[m.id] = 1; }); });
    return { titulo: 'Agregar jugador', filas: [hacer('Jugador nuevo', function () { crearPerfil(function (j) { limpiar(); J.agregar(j); }); }, null, 'Crear')].concat(cfg().jugadores.filter(function (j) { return !usados[j.id]; }).map(function (j) { return { t: j.nombre, j: j, ac: 'Agregar', a: function () { limpiar(); J.agregar(j); } }; })) };
  }
  function desafio() {
    var d = J.desafio(); if (!d) return null;
    var p = d.lista[d.i], ver = function (q, lb, de) { return { j: q.j, lb: lb, val: q.j.nombre, desc: de }; }, un = d.modo === 'rana3' ? ' ranas' : ' puntos', va = function (q) { return d.modo === 'rana3' ? q.ranas : q.total; };
    var sig = d.lista.slice(d.i + 1).filter(function (q) { return !q.fuera; })[0], g = d.lista.slice().sort(function (a, b) { return va(b) - va(a); })[0];
    return { titulo: 'Menú', volver: 'Seguir jugando', volverPrimero: true, volverEsc: ver(p, 'Sigue lanzando', fmt(va(p)) + un), filas: [
      con(hacer(sig ? 'Pasar turno' : 'Terminar turno', function () { limpiar(); J.desafioTurno(); }), sig ? ver(sig, 'Sigue', p.j.nombre + ' termina su turno') : ver(p, 'Es el último', 'Se ven los resultados'), 'pasa'),
      J.hayMusica() ? con(hacer('Música', function () { limpiar(); J.cerrarCapa(); J.musica(); }, null, 'Abrir'), { lb: 'Busca, pon y guarda', val: 'Canciones' }) : null,
      con(hacer('Ver resultados', function () { limpiar(); J.desafioTerminar(); }, null, 'Terminar'), va(g) > 0 ? ver(g, 'Va ganando', fmt(va(g)) + un) : { lb: 'Se acaba', val: 'El desafío' }, 'trofeo'),
      { t: 'Salir sin resultados', peligro: true, ac: 'Salir', a: function () { preguntar('¿Salir del desafío?', 'Sí, salir', function () { limpiar(); J.salirPartida(); }); } }] };
  }

  /** Pedir un número suelto desde otro menú (con su propio volver) */
  function pedirNumero(t, val, poner, o, fin) { limpiar(); sitio = 'capa'; alSalir = fin; numero(t, val, poner, o).a(); }

  window.BLAjustes = {
    pedirNumero: pedirNumero,
    conectar: function (j) { J = j; }, abrir: abrir, dibujar: dibujar, accion: accion, volver: volver, limpiar: limpiar,
    abierto: function () { return pila.length ? sitio : null; },
    terminarPartida: terminarPartida, puntos: puntos, agregar: agregar, desafio: desafio, _pila: function () { return pila; }, _apuntar: function (i) { apuntar(pila[pila.length - 1], i); }
  };
})();
