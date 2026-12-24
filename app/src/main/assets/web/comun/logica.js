/* Bolirana LaNegra — motor de reglas (sin pantalla). Lo usa el juego de la máquina.
 *
 * Tipos de juego:
 *   normal       gana quien llega a la meta (o se juegan todos los puestos, según "terminar")
 *   profesional  hay que llegar EXACTO a la meta: si se pasa, pierde lo del turno y pasa el turno
 *   campeonato   se juega hasta definir todos los puestos
 *   loteria      al empezar se sortea un número; quien haga ese puntaje exacto en un turno gana la lotería
 *   liga         partida normal que termina cuando 5 jugadores de la liga llegan a la meta;
 *                los invitados juegan pero no ocupan puesto de liga
 */
(function (root) {
  'use strict';

  function Motor(cfg, emitir) {
    this.cfg = cfg;
    this.emitir = emitir || function () { };
    this.st = null;
    this.historial = [];
  }

  /**
   * Las reglas son las que había al empezar: si alguien mueve la meta o las opciones en el celular con la partida en curso,
   * valen desde la siguiente. Solo el pasador automático se puede cambiar jugando.
   */
  Motor.prototype.aj = function () {
    if (!this.reglas) return this.cfg.ajustes;
    this.reglas.cambioAutomatico = this.cfg.ajustes.cambioAutomatico;
    return this.reglas;
  };
  /** En la liga solo se gana completando la meta: la moñona y la lotería suman su bono, pero no dan el puesto */
  Motor.prototype.ganaDirecto = function (k) { return this.aj()[k] === 'gana' && !(this.st && this.st.tipo === 'liga'); };
  Motor.prototype.meta = function () { return Math.max(1, Number(this.aj().puntosMeta) || 1500); };
  Motor.prototype.bolasTurno = function () { return Math.max(1, Number(this.aj().bolasPorTurno) || 6); };
  Motor.prototype.actual = function () { return this.st ? this.st.comps[this.st.actual] : null; };
  Motor.prototype.lanzador = function () { var c = this.actual(); return c ? c.miembros[c.mi % c.miembros.length] : null; };
  Motor.prototype.guardar = function () { this.historial.push(JSON.stringify(this.st)); if (this.historial.length > 80) this.historial.shift(); };

  /** comps: [{id, nombre, miembros:[{id,nombre,av}], invitado}] ya en orden de salida */
  /** reglas: las que cambian solo para esta partida (un partido del torneo) */
  Motor.prototype.nueva = function (comps, reglas) {
    this.reglas = JSON.parse(JSON.stringify(this.cfg.ajustes));
    if (reglas) for (var q in reglas) this.reglas[q] = reglas[q];
    this.puestosLiga = ((this.cfg.liga && this.cfg.liga.puntos) || [1, 1, 1, 1, 1]).length;
    var aj = this.aj();
    this.historial = [];
    this.st = {
      fase: 'jugando', tipo: aj.tipoJuego, ronda: 1, actual: 0, puestos: 0,
      comps: comps.map(function (c) {
        return { id: c.id, nombre: c.nombre, miembros: c.miembros, mi: 0, invitado: !!c.invitado, puntos: 0, ranas: 0, blanqueos: 0, puesto: null, perdio: false };
      }),
      turno: { bolas: 0, puntos: 0, ranas: 0, botellas: 0, ini: 0 },
      pendiente: null, esperaContinuar: false, ultimo: null, loteria: null, ligaRes: null
    };
    if (aj.tipoJuego === 'loteria') {
      var v = (aj.loteriaValores && aj.loteriaValores.length) ? aj.loteriaValores : [200, 250, 300];
      // Un número mayor que la meta no se podría alcanzar: la partida acabaría antes
      var meta = this.meta(), caben = v.filter(function (x) { return Number(x) > 0 && Number(x) < meta; }); if (caben.length) v = caben;
      this.st.loteria = { numero: Number(v[Math.floor(Math.random() * v.length)]) };
      this.emitir('loteria', { numero: this.st.loteria.numero });
    }
    this.emitir('turno', { comp: this.actual(), jugador: this.lanzador() });
  };

  /** Una bola cayó en un hueco. Devuelve {finTurno, ganador} para que la pantalla sepa qué sigue. */
  Motor.prototype.bola = function (h) {
    var st = this.st, aj = this.aj();
    if (!st || st.fase !== 'jugando' || st.pendiente || st.esperaContinuar) return null;
    var c = this.actual(); if (!c || c.puesto != null) return null;
    this.guardar();
    var t = st.turno, valor = Number(h.valor) || 0, meta = this.meta();
    t.bolas++;
    // La bola cayó sin atinar a nada (sensor del hueco de perder): cuenta como tiro, sin puntos
    if (h.tipo === 'perdida') {
      t.perdidas = (t.perdidas || 0) + 1;
      st.ultimo = { hueco: h.nombre || 'Bola perdida', valor: 0, jugador: this.lanzador().nombre, perdida: true };
      this.emitir('perdida', { comp: c, jugador: this.lanzador() });
      return this.despues(c);
    }
    // Hueco de la ruleta: no da puntos por sí mismo, gira la ruleta de bonus
    if (h.tipo === 'ruleta') {
      st.ultimo = { hueco: h.nombre || 'Ruleta', valor: 0, jugador: this.lanzador().nombre };
      return this.pedirRuleta('fondo', c);
    }
    if (h.tipo === 'rana') { t.ranas++; c.ranas++; }
    if (h.tipo === 'botella') t.botellas++;

    var exacto = st.tipo === 'profesional' && aj.exactoProfesional;
    // Si lo que le falta no se puede hacer exacto con los huecos del tablero (ej. faltan 10 y el menor vale 20),
    // pasarse cuenta como llegar: si no, la partida no terminaría nunca
    if (exacto && c.puntos + valor > meta && this.alcanzable(meta - c.puntos)) {
      c.puntos = t.ini; t.puntos = 0; t.sePaso = true;
      st.ultimo = { hueco: h.nombre, valor: valor, jugador: this.lanzador().nombre, sePaso: true };
      this.emitir('sepaso', { comp: c, hueco: h });
      return { finTurno: true, forzado: true };
    }
    c.puntos += valor; t.puntos += valor;
    st.ultimo = { hueco: h.nombre, valor: valor, jugador: this.lanzador().nombre };
    this.emitir('tiro', { comp: c, jugador: this.lanzador(), hueco: h, valor: valor });

    if (h.tipo === 'rana' && aj.ruletaBonus === 'rana') return this.pedirRuleta('bonus', c);
    if (h.tipo === 'ranita' && aj.ruletaRanitas) return this.pedirRuleta('ranitas', c);
    return this.despues(c);
  };

  /** ¿Se puede sumar exactamente "falta" con los huecos del tablero (cualquier número de bolas)? */
  Motor.prototype.alcanzable = function (falta) {
    if (falta <= 0) return true;
    var vals = {};
    (this.cfg.tablero || []).forEach(function (h) { var v = Number(h.valor) || 0; if (v > 0 && h.tipo !== 'ruleta' && h.tipo !== 'perdida') vals[v] = 1; });
    var L = Object.keys(vals).map(Number); if (!L.length) return true;
    var ok = [true];
    for (var x = 1; x <= falta; x++) { ok[x] = false; for (var i = 0; i < L.length; i++) if (L[i] <= x && ok[x - L[i]]) { ok[x] = true; break; } }
    return ok[falta];
  };

  /** ¿Completó la meta? En un desempate ya la tienen todos: decide quien sume más en la ronda */
  Motor.prototype.llego = function (c) { return !this.st.desempate && c.puntos >= this.meta(); };

  /** Lotería: apenas el turno suma exacto el número, la ganó (no hay que terminar las bolas) */
  Motor.prototype.loteria = function (c) {
    var st = this.st, t = st.turno;
    if (st.tipo !== 'loteria' || !st.loteria || t.loto || t.puntos !== st.loteria.numero) return null;
    t.loto = true;
    var lg = this.ganaDirecto('premioLoteria');
    this.emitir('loteriaGanada', { comp: c, numero: st.loteria.numero, gana: lg });
    if (lg) return this.gana(c, 'loteria');
    c.puntos += Number(this.aj().bonusLoteria) || 0;
    return null;
  };

  Motor.prototype.despues = function (c) {
    var lo = this.loteria(c); if (lo) return lo;
    if (this.llego(c)) return this.gana(c, 'meta');
    if (this.st.turno.bolas >= this.bolasTurno() && this.aj().cambioAutomatico) return { finTurno: true };
    return {};
  };

  Motor.prototype.pedirRuleta = function (tipo, c) {
    var aj = this.aj();
    var valores = tipo === 'bonus' ? aj.valoresRuleta : tipo === 'fondo' ? aj.valoresFondo : tipo === 'ranitas' ? aj.valoresRanitas : aj.valoresDescuento;
    this.st.pendiente = { tipo: tipo, compId: c.id, valores: (valores && valores.length ? valores : [50, 100, 150]).slice() };
    this.emitir('ruleta', { tipo: tipo, comp: c, valores: this.st.pendiente.valores });
    return { ruleta: tipo };
  };

  /** La pantalla terminó de girar la ruleta y cayó en "valor". */
  Motor.prototype.resolverRuleta = function (valor) {
    var st = this.st; var p = st && st.pendiente; if (!p) return null;
    this.guardar();
    st.pendiente = null;
    var c = st.comps.filter(function (x) { return x.id === p.compId; })[0];
    valor = Number(valor) || 0;
    if (p.tipo === 'descuento') {
      c.puntos = Math.max(0, c.puntos - valor);
      this.emitir('descuento', { comp: c, valor: valor });
      return this.pasar();
    }
    var meta = this.meta();
    if (st.tipo === 'profesional' && this.aj().exactoProfesional && c.puntos + valor > meta && this.alcanzable(meta - c.puntos)) {
      this.emitir('bonusPerdido', { comp: c, valor: valor });
      return this.despues(c);
    }
    c.puntos += valor; st.turno.puntos += valor;
    this.emitir('bonus', { comp: c, valor: valor, tipo: p.tipo });
    return this.despues(c);
  };

  /** Cierra el turno: moñona, blanqueo, descuento, lotería y pasa al siguiente. */
  Motor.prototype.finTurno = function () {
    var st = this.st, aj = this.aj();
    if (!st || st.fase !== 'jugando' || st.pendiente || st.esperaContinuar) return null;
    var c = this.actual(), t = st.turno;
    this.guardar();
    var completo = t.bolas >= this.bolasTurno();
    var m = aj.monona, hay = false;
    // Moñona: las esferas del turno TODAS adentro (ninguna bola perdida) y las ranas que pida la regla
    var todasAdentro = (t.bolas - (t.perdidas || 0)) >= this.bolasTurno();
    if (completo && !t.sePaso && todasAdentro) {
      if (m === '1rana') hay = t.ranas >= 1;
      else if (m === '2ranas') hay = t.ranas >= 2;
      else if (m === '2ranas1bot') hay = t.ranas >= 2 && t.botellas >= 1;
    }
    if (hay) {
      var mg = this.ganaDirecto('efectoMonona');
      this.emitir('monona', { comp: c, gana: mg });
      if (mg) return this.gana(c, 'monona');
      c.puntos += Number(aj.bonusMonona) || 0;
      if (this.llego(c)) return this.gana(c, 'meta');
    }
    // Completó la meta sin lanzar (le sumaron puntos desde el celular): también llegó
    if (this.llego(c)) return this.gana(c, 'meta');
    // Blanqueo: lanzó y no sumó nada (pasar el turno sin lanzar ninguna bola no cuenta como blanqueo)
    if (t.puntos === 0 && !t.sePaso && t.bolas > 0) {
      c.blanqueos++;
      this.emitir('blanqueo', { comp: c, n: c.blanqueos });
      var lim = Math.max(1, Number(aj.limiteBlanqueos) || 3);
      if (c.blanqueos >= lim && aj.descuento !== 'ninguno') {
        c.blanqueos = 0;
        if (aj.descuento === 'ruleta') return this.pedirRuleta('descuento', c);
        var antes = c.puntos;
        c.puntos = aj.descuento === 'cero' ? 0 : Math.max(0, c.puntos - (Number(aj.puntosDescuento) || 0));
        this.emitir('descuento', { comp: c, valor: antes - c.puntos });
      }
    }
    return this.pasar();
  };

  Motor.prototype.pasar = function () {
    var st = this.st;
    var vivos = st.comps.filter(function (x) { return x.puesto == null; });
    if (!vivos.length) return this.terminar();
    var c0 = this.actual(); if (c0) c0.mi = (c0.mi + 1) % c0.miembros.length;
    var n = st.comps.length, i = st.actual;
    for (var k = 0; k <= 2 * n; k++) {
      i = (i + 1) % n;
      if (i === 0) {
        // Terminó la ronda: si alguien esperaba para ganar, ahora sí gana
        var cierre = this.cerrarRonda();
        if (cierre) return cierre;
        st.ronda++;
      }
      var x = st.comps[i];
      if (x.puesto != null || x.esperaGanar) continue;
      if (!this.llego(x)) break;
      // Ya tiene la meta completa (puntos ajustados desde el celular): no vuelve a lanzar, toma su puesto
      if (!this.igualaRonda()) { st.actual = i; return { ganador: this.ganar(x, 'meta') }; }
      x.esperaGanar = 'meta';
      this.emitir('igualar', { comp: x, motivo: 'meta' });   // se celebra ya: nunca después de nombrar al siguiente
    }
    st.actual = i;
    var c = this.actual();
    st.turno = { bolas: 0, puntos: 0, ranas: 0, botellas: 0, ini: c.puntos };
    this.emitir('turno', { comp: c, jugador: this.lanzador() });
    return { turno: c };
  };

  /**
   * Alguien ganó (meta, moñona o lotería). Si en esta ronda todavía faltan jugadores por lanzar, ellos lanzan primero
   * (todos con el mismo número de turnos) y al cerrar la ronda se decide quién gana.
   */
  Motor.prototype.gana = function (c, motivo) {
    var st = this.st;
    if (this.igualaRonda()) {
      // Todos lanzan el mismo número de turnos: quien llega espera a que cierre la ronda
      c.esperaGanar = motivo;
      var faltan = st.comps.some(function (x, i) { return i > st.actual && x.puesto == null && !x.esperaGanar; });
      if (faltan) {
        this.emitir('igualar', { comp: c, motivo: motivo });
        return this.pasar();
      }
      // Era el último de la ronda: se decide entre todos los que llegaron en esta ronda
      var cierre = this.cerrarRonda(); if (cierre) return cierre;
      return st.desempate ? this.pasar() : { ganador: this.ganar(c, motivo) };
    }
    return { ganador: this.ganar(c, motivo) };
  };
  /**
   * Ronda pareja: en todos los tipos de partida (normal, profesional, lotería, campeonato, liga, torneo),
   * quien llega a la meta espera a que los que faltan en la ronda lancen. Se puede apagar en los ajustes.
   */
  Motor.prototype.igualaRonda = function () {
    return this.aj().igualarRonda !== false;
  };
  /**
   * Al cerrar la ronda: los que llegaron en esta ronda toman puesto, en este orden:
   * moñona/lotería primero, luego más puntos. Si la partida termina con el primero, solo cuenta el primero.
   */
  Motor.prototype.cerrarRonda = function () {
    var st = this.st;
    var esperan = st.comps.filter(function (x) { return x.esperaGanar && x.puesto == null; });
    if (!esperan.length) {
      if (!st.desempate || st.desempate === st.ronda) return null;
      // Terminó una ronda de desempate: gana quien va arriba; si siguen iguales, otra ronda
      var vivos = st.comps.filter(function (x) { return x.puesto == null; }).sort(function (a, b) { return b.puntos - a.puntos; });
      if (vivos.length > 1 && vivos[0].puntos === vivos[1].puntos) { st.desempate = st.ronda; this.emitir('desempate', { puntos: vivos[0].puntos }); return null; }
      return { ganador: this.ganar(vivos[0], 'meta') };
    }
    var peso = function (x) { return x.esperaGanar === 'monona' || x.esperaGanar === 'loteria' ? 1 : 0; };
    esperan.sort(function (a, b) { return (peso(b) - peso(a)) || (b.puntos - a.puntos); });
    // Torneo: uno queda eliminado, así que un empate exacto no se decide por quién lanzó primero
    if (st.tipo === 'torneo' && esperan.length > 1 && peso(esperan[0]) === peso(esperan[1]) && esperan[0].puntos === esperan[1].puntos) {
      st.comps.forEach(function (x) { delete x.esperaGanar; });
      st.desempate = st.ronda; this.emitir('desempate', { puntos: esperan[0].puntos });
      return null;
    }
    var g = esperan[0], motivo = g.esperaGanar;
    st.comps.forEach(function (x) { delete x.esperaGanar; });
    if (esperan.length === 1) return { ganador: this.ganar(g, motivo) };
    // Varios llegaron en la misma ronda: el primero y, si la partida sigue, los demás en los puestos siguientes
    var otros = [];
    st.puestos++; g.puesto = st.puestos;
    for (var k = 1; k < esperan.length && !this.debeTerminar(); k++) { st.puestos++; esperan[k].puesto = st.puestos; otros.push(esperan[k]); }
    var fin = this.debeTerminar();
    this.emitir('ganador', { comp: g, puesto: g.puesto, motivo: motivo, fin: fin, otros: otros.map(function (x) { return { nombre: x.nombre, puesto: x.puesto }; }) });
    if (fin) this.terminar(); else st.esperaContinuar = true;
    return { ganador: g };
  };

  Motor.prototype.ganar = function (c, motivo) {
    var st = this.st;
    if (c.puesto != null) return c;
    st.puestos++; c.puesto = st.puestos;
    var fin = this.debeTerminar();
    this.emitir('ganador', { comp: c, puesto: c.puesto, motivo: motivo, fin: fin });
    if (fin) this.terminar();
    else st.esperaContinuar = true;
    return c;
  };

  /** Después de mostrar al ganador (cuando la partida sigue). */
  Motor.prototype.continuar = function () {
    if (!this.st || !this.st.esperaContinuar) return null;
    this.st.esperaContinuar = false;
    // Ganó alguien que no estaba lanzando (le sumaron puntos): quien lanzaba sigue con sus bolas
    var c = this.actual();
    if (this.st.mismoTurno && c && c.puesto == null) { delete this.st.mismoTurno; this.emitir('turno', { comp: c, jugador: this.lanzador() }); return { turno: c }; }
    delete this.st.mismoTurno;
    return this.pasar();
  };

  Motor.prototype.debeTerminar = function () {
    var st = this.st, aj = this.aj();
    var vivos = st.comps.filter(function (x) { return x.puesto == null; });
    if (vivos.length === 0) return true;
    if (st.tipo === 'campeonato') return vivos.length <= 1;
    if (st.tipo === 'liga') {
      var deLiga = st.comps.filter(function (x) { return !x.invitado; });
      var ganados = deLiga.filter(function (x) { return x.puesto != null; }).length;
      var objetivo = Math.min(this.puestosLiga || 5, deLiga.length);
      var vivosLiga = vivos.filter(function (x) { return !x.invitado; }).length;
      // Con un solo jugador de la liga sin puesto ya se sabe en cuál queda: no tiene que seguir lanzando solo
      return ganados >= objetivo || vivosLiga === 0 || (vivosLiga === 1 && deLiga.length > 1);
    }
    return aj.terminar !== 'todos' || vivos.length <= 1;
  };

  Motor.prototype.terminar = function () {
    var st = this.st;
    var resto = st.comps.filter(function (x) { return x.puesto == null; }).sort(function (a, b) { return b.puntos - a.puntos; });
    resto.forEach(function (x) { st.puestos++; x.puesto = st.puestos; });
    var orden = st.comps.slice().sort(function (a, b) { return a.puesto - b.puesto; });
    if (orden.length > 1) orden[orden.length - 1].perdio = true;
    st.fase = 'fin'; st.esperaContinuar = false; st.pendiente = null;
    if (st.tipo === 'liga') {
      var n = (this.cfg.liga.puntos || []).length || 5;
      st.ligaRes = orden.filter(function (x) { return !x.invitado; }).slice(0, n).map(function (x) { return x.nombre; });
    }
    this.emitir('fin', { orden: orden, liga: st.ligaRes });
    return { fin: true };
  };

  Motor.prototype.deshacer = function () {
    var s = this.historial.pop(); if (!s) return false;
    this.st = JSON.parse(s); return true;
  };

  Motor.prototype.ajustar = function (id, delta) {
    if (!this.st) return;
    this.guardar();
    var meta = this.meta();
    this.st.comps.forEach(function (c) {
      if (c.id !== id) return;
      c.puntos = Math.max(0, c.puntos + (Number(delta) || 0));
      // Se le corrigió el puntaje y ya no alcanza la meta: sigue jugando
      if (c.puesto == null && c.puntos < meta) { if (c.esperaGanar === 'meta') delete c.esperaGanar; if (!c.esperaGanar) delete c.festejado; }
    });
  };
  /**
   * Después de corregir puntos: quien completó la meta se celebra en ese momento, sea o no su turno.
   * null = nadie llegó; false = ahora no se puede (hay una ruleta o una celebración), se mira después.
   */
  Motor.prototype.revisarMeta = function () {
    var st = this.st, yo = this;
    if (!st || st.fase !== 'jugando') return null;
    var L = st.comps.filter(function (x) { return x.puesto == null && !x.esperaGanar && yo.llego(x); });
    if (!L.length) return null;
    if (st.pendiente || st.esperaContinuar) return false;
    var act = this.actual(), otros = L.filter(function (x) { return x !== act; });
    if (!this.igualaRonda()) {
      if (L.indexOf(act) >= 0) return this.gana(act, 'meta');
      st.mismoTurno = true; return { ganador: this.ganar(otros[0], 'meta') };
    }
    otros.forEach(function (x) { x.esperaGanar = 'meta'; yo.emitir('igualar', { comp: x, motivo: 'meta' }); });
    return L.indexOf(act) >= 0 ? this.gana(act, 'meta') : {};
  };

  Motor.prototype.agregar = function (comp) {
    if (!this.st || this.st.fase !== 'jugando' || this.st.tipo === 'torneo') return;   // en el torneo es uno contra uno
    this.guardar();
    this.st.comps.push({ id: comp.id, nombre: comp.nombre, miembros: comp.miembros, mi: 0, invitado: !!comp.invitado, puntos: 0, ranas: 0, blanqueos: 0, puesto: null, perdio: false });
  };

  /** Arma los competidores (jugadores o equipos) a partir de la configuración. */
  Motor.armar = function (cfg, orden) {
    var aj = cfg.ajustes;
    var n = Math.max(1, Number(aj.nJugadores) || 2);   // los que se escogieron, sin dejar a nadie por fuera
    var roster;
    if (orden && orden.length) {
      // Jugadores elegidos (de todos los creados), en el orden de salida
      roster = orden.map(function (id) { return cfg.jugadores.filter(function (j) { return j.id === id; })[0]; }).filter(Boolean);
    }
    if (!roster || !roster.length) {
      roster = cfg.jugadores.slice(0, n);
      for (var i = roster.length; i < n; i++) roster.push({ id: 'auto' + (i + 1), nombre: 'Jugador ' + (i + 1), av: (i % 19) + 1 });
    }
    // En la liga los puntos son de cada persona: nunca se arma por equipos
    if (!aj.equipos || aj.tipoJuego === 'liga') {
      return roster.map(function (j) { return { id: j.id, nombre: j.nombre, miembros: [j], invitado: !!j.invitado }; });
    }
    var ne = Math.max(2, Number(aj.nEquipos) || 2), eqs = [];
    for (var e = 0; e < ne; e++) eqs.push({ id: 'eq' + (e + 1), nombre: 'Equipo ' + (e + 1), miembros: [], invitado: false });
    roster.forEach(function (j, k) { eqs[k % ne].miembros.push(j); });
    return eqs.filter(function (q) { return q.miembros.length; });
  };

  root.Motor = Motor;
  if (typeof module !== 'undefined') module.exports = Motor;
})(typeof window !== 'undefined' ? window : this);
