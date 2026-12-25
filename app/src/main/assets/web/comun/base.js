/* Bolirana LaNegra — base compartida por la máquina (juego) y el control (panel) */
(function () {
  'use strict';

  // Tablero de la máquina: la rana del centro vale fijo, las dos botellas comparten tecla, cada hueco de la izquierda
  // comparte tecla con su par de la derecha y la rana del fondo gira una ruleta de premios grandes.
  // Teclas de fábrica, sacadas de la app original de la bolirana: cada hueco manda tres teclas juntas (L+Z+otra),
  // los botones mandan L+Y (CAMBIAR) y L+U (ACEPTAR) o 1 y 2 del teclado numérico, y el sensor de la bola
  // que cae sin atinar a nada manda L+Z+X.
  function k3() { return Array.prototype.slice.call(arguments).map(function (x) { return 'KEYCODE_' + x; }).sort().join('+'); }
  var TECLAS_FABRICA = {
    A: [k3('L', 'Y'), 'KEYCODE_NUMPAD_1'], B: [k3('L', 'U'), 'KEYCODE_NUMPAD_2'], START: [], CREDITO: [], FIN: [k3('L', 'Z', 'X')]
  };
  var TABLEROS = {
    // Los huecos de la máquina tal como los cuenta la app original
    original: [
      { id: 'rana', nombre: 'Rana del centro', valor: 200, tipo: 'rana', tecla: k3('L', 'Z', 'D') },
      { id: 'botella', nombre: 'Botellas', valor: 150, tipo: 'botella', tecla: k3('L', 'Z', 'K') },
      { id: 'h100', nombre: 'Huecos 100', valor: 100, tipo: 'hueco', tecla: k3('L', 'Z', 'T') },
      { id: 'h50', nombre: 'Huecos 50', valor: 50, tipo: 'hueco', tecla: k3('L', 'Z', 'G') },
      { id: 'h40', nombre: 'Huecos 40', valor: 40, tipo: 'hueco', tecla: k3('L', 'Z', 'S') },
      { id: 'h25', nombre: 'Huecos 25', valor: 25, tipo: 'hueco', tecla: k3('L', 'Z', 'J') },
      { id: 'h20', nombre: 'Huecos 20', valor: 20, tipo: 'hueco', tecla: k3('L', 'Z', 'H') },
      { id: 'fondo', nombre: 'Rana del fondo (ruleta)', valor: 0, tipo: 'ruleta', tecla: k3('L', 'Z', 'F') }
    ],
    clasico: [
      { id: 'rana', nombre: 'Rana', valor: 200, tipo: 'rana', tecla: '' },
      { id: 'botella', nombre: 'Botella', valor: 150, tipo: 'botella', tecla: '' },
      { id: 'ranita1', nombre: 'Ranita izquierda', valor: 100, tipo: 'ranita', tecla: '' },
      { id: 'ranita2', nombre: 'Ranita derecha', valor: 100, tipo: 'ranita', tecla: '' },
      { id: 'h50', nombre: 'Hueco 50', valor: 50, tipo: 'hueco', tecla: '' },
      { id: 'h40', nombre: 'Hueco 40', valor: 40, tipo: 'hueco', tecla: '' },
      { id: 'h25', nombre: 'Hueco 25', valor: 25, tipo: 'hueco', tecla: '' },
      { id: 'h20', nombre: 'Hueco 20', valor: 20, tipo: 'hueco', tecla: '' },
      { id: 'h10', nombre: 'Hueco 10', valor: 10, tipo: 'hueco', tecla: '' },
      { id: 'h5', nombre: 'Hueco 5', valor: 5, tipo: 'hueco', tecla: '' }
    ],
    rana: [
      { id: 'rana', nombre: 'Rana', valor: 200, tipo: 'rana', tecla: '' },
      { id: 'botella', nombre: 'Botella', valor: 100, tipo: 'botella', tecla: '' },
      { id: 'h50', nombre: 'Hueco 50', valor: 50, tipo: 'hueco', tecla: '' },
      { id: 'h40', nombre: 'Hueco 40', valor: 40, tipo: 'hueco', tecla: '' },
      { id: 'h20', nombre: 'Hueco 20', valor: 20, tipo: 'hueco', tecla: '' },
      { id: 'h10', nombre: 'Hueco 10', valor: 10, tipo: 'hueco', tecla: '' }
    ]
  };

  var DEF = {
    nombreSala: 'LaNegra',
    jugadores: [
      { id: 'j1', nombre: 'Brian', av: 1 }, { id: 'j2', nombre: 'Abuela', av: 2 }, { id: 'j3', nombre: 'Nadya', av: 3 },
      { id: 'j4', nombre: 'Juan', av: 4 }, { id: 'j5', nombre: 'Caro', av: 5 }, { id: 'j6', nombre: 'Erika', av: 6 },
      { id: 'j7', nombre: 'Luisfer', av: 7 }
    ],
    ajustes: {
      tema: 'taberna', idioma: 'es', videoIntro: true, bolasInicio: false,
      tipoJuego: 'normal',            // normal | profesional | campeonato | loteria | liga | torneo | desafio
      desafio: 'alto5',               // rana3 | alto5 | reloj60 (desafíos rápidos)
      desafioTiros: 0,                // 0 = lo del desafío (3 o 5)
      desafioSeg: 60,
      nJugadores: 2, equipos: false, nEquipos: 2, porEquipo: 2,
      puntosMeta: 1500, fotoSiempre: false, foto: false, sorteoSalida: true, cambioAutomatico: true, bolasPorTurno: 6,
      monona: 'sin',                  // sin | 1rana | 2ranas | 2ranas1bot
      efectoMonona: 'gana', bonusMonona: 500,
      descuento: 'ruleta',            // ninguno | ruleta | puntos | cero
      puntosDescuento: 200, limiteBlanqueos: 3,
      ruletaBonus: 'nunca',           // rana | nunca (en la máquina original la rana del centro vale fijo)
      valoresFondo: [250, 300, 350, 400, 450, 500, 550, 600],   // ruleta de la rana del fondo
      ruletaRanitas: true,
      valoresRuleta: [50, 100, 200, 180, 250, 80, 150, 120],
      valoresRanitas: [200, 220, 240, 260, 280, 300, 320, 340],
      valoresDescuento: [50, 100, 150, 200, 250, 300],
      exactoProfesional: true,
      loteriaValores: [150, 200, 250, 300, 350, 400], premioLoteria: 'gana', bonusLoteria: 500,
      igualarRonda: true,             // si alguien gana, los que faltan en esa ronda lanzan antes de dar el ganador
      terminar: 'todos',            // primero | todos (Normal / Profesional / Lotería)
      cobro: 'gratis', valorJuego: '', creditosPorPartida: 1,
      maxJugadores: 16, puntajeMaximo: 3000, tablero: 'original', publicidad: false,
      // Sonidos (se configuran solo desde el celular)
      fuenteSonido: 'biblioteca',     // biblioteca | paquete | sintetica
      paqueteSonidos: '',             // id del paquete personalizado activo
      paquetePropio: '',             // paquete con las grabaciones propias por momento (se crea al grabar la primera)
      completarConBiblioteca: true,   // lo que el paquete no tenga suena con la biblioteca
      asignacion: {},                 // evento -> clips de la biblioteca (vacío = lo de fábrica)
      musicaCelebracion: true, celebrarDesde: 100, decirTurno: true, volVoz: 1, volMusica: 0.6,
      brillo: 1,                       // pantalla de la máquina: 0.1 a 1 es el brillo de la tablet; de 1 a 1.6 además aclara el dibujo (sitios con mucha luz)
      modoTeclado: 'combos'            // estandar | combos
    },
    tablero: JSON.parse(JSON.stringify(TABLEROS.original)),
    teclas: JSON.parse(JSON.stringify(TECLAS_FABRICA)),
    records: {},                      // récords de los desafíos rápidos: { rana3: [{nombre, valor, fecha}], ... }
    liga: {
      nombre: 'Liga familiar',
      puntos: [1000, 800, 600, 400, 400],
      invitados: [],
      aporte: 2000,                 // lo que pone cada jugador de la liga por ronda (el invitado no pone)
      rondas: [
        { n: 1, fecha: '17 dic', resultados: ['Brian', 'Abuela', 'Nadya', 'Juan', 'Caro'], pagaron: 9, aporte: 2000 },
        { n: 2, fecha: '', resultados: ['Nadya', 'Erika', 'Juan', 'Brian', 'Luisfer'], pagaron: 8, aporte: 2000 }
      ]
    },
    contador: { creditos: 0, jugadas: 0 },
    media: {}
  };

  var TIPOS_HUECO = [['hueco', 'Hueco'], ['rana', 'Rana'], ['ranita', 'Ranita'], ['botella', 'Botella'], ['ruleta', 'Ruleta del fondo']];
  var N_RANAS = 19;

  /** El brillo guardado, siempre dentro de lo permitido: la pantalla nunca queda apagada */
  function brillo(v) { v = v == null || v === '' ? NaN : Number(v); return isFinite(v) ? Math.max(0.1, Math.min(1.6, Math.round(v * 100) / 100)) : 1; }
  function clonar(o) { return JSON.parse(JSON.stringify(o)); }

  var VALIDOS = {
    tipoJuego: ['normal', 'profesional', 'campeonato', 'loteria', 'liga', 'torneo', 'desafio'], desafio: ['rana3', 'alto5', 'reloj60'],
    monona: ['sin', '1rana', '2ranas', '2ranas1bot'], descuento: ['ninguno', 'ruleta', 'puntos', 'cero'], terminar: ['todos', 'primero'], tema: ['taberna', 'neon', 'tv'], idioma: ['es', 'en', 'fr']
  };
  function fusionar(c) {
    c = c || {};
    var r = clonar(DEF);
    if (typeof c.nombreSala === 'string') r.nombreSala = c.nombreSala;
    if (Array.isArray(c.jugadores)) r.jugadores = c.jugadores.filter(function (j) { return j && j.id; });
    if (c.ajustes) Object.keys(c.ajustes).forEach(function (k) { r.ajustes[k] = c.ajustes[k]; });
    if (Array.isArray(c.tablero) && c.tablero.length) r.tablero = c.tablero.filter(function (h) { return h && h.id; });
    if (c.teclas) Object.keys(r.teclas).forEach(function (k) { if (Array.isArray(c.teclas[k])) r.teclas[k] = c.teclas[k]; });
    // Configuraciones de antes (tablero clásico de 10 huecos, sin teclas de fábrica): pasan al tablero de la máquina original,
    // conservando las teclas de 3 que ya se hayan detectado en cada hueco.
    var IDS_VIEJOS = 'rana,botella,ranita1,ranita2,h50,h40,h25,h20,h10,h5';
    if (r.tablero.map(function (h) { return h.id; }).join(',') === IDS_VIEJOS) {
      var antes = {}; r.tablero.forEach(function (h) { if (String(h.tecla || '').split('+').length >= 3) antes[h.id === 'ranita1' ? 'ranita' : h.id] = h.tecla; });
      r.tablero = clonar(TABLEROS.original);
      r.tablero.forEach(function (h) { if (antes[h.id]) h.tecla = antes[h.id]; });
      r.ajustes.tablero = 'original'; r.ajustes.modoTeclado = 'combos'; r.ajustes.ruletaBonus = 'nunca';
    }
    // Tablero de fábrica de la versión 3.12 (con "Ranita" y "Ruleta"): se pasa al tablero real de la máquina, con sus mismas teclas
    if (r.tablero.map(function (h) { return h.id; }).join(',') === 'rana,botella,ranita,h50,h40,h25,h20,ruleta') {
      var tk = {}; r.tablero.forEach(function (h) { tk[h.id === 'ranita' ? 'h100' : h.id === 'ruleta' ? 'fondo' : h.id] = h.tecla; });
      r.tablero = clonar(TABLEROS.original);
      r.tablero.forEach(function (h) { if (tk[h.id]) h.tecla = tk[h.id]; });
      r.ajustes.ruletaBonus = 'nunca';
    }
    // Un ajuste vacío o que no existe (quedó mal guardado) vuelve al de fábrica: el juego nunca se queda sin modo
    Object.keys(DEF.ajustes).forEach(function (k) { if (r.ajustes[k] == null && DEF.ajustes[k] != null) r.ajustes[k] = clonar(DEF.ajustes[k]); });
    r.ajustes.brillo = brillo(r.ajustes.brillo);
    Object.keys(VALIDOS).forEach(function (k) { if (VALIDOS[k].indexOf(r.ajustes[k]) < 0) r.ajustes[k] = DEF.ajustes[k]; });
    // La rana del centro vale fijo (solo la rana del fondo tiene ruleta): se aplica una vez a las configuraciones de antes
    // Cuando alguien gana, los demás siguen jugando hasta la meta para definir todos los puestos (se aplica una vez)
    // El tema Taberna (como la portada) queda puesto una vez; después se puede cambiar
    // Ruleta pequeña de la ranita con los valores de la máquina original (solo si tenía los de antes, sin cambiar)
    if (r.ajustes.ranitasV !== 1) { if (JSON.stringify(r.ajustes.valoresRanitas) === '[10,20,30,40,50,60]') r.ajustes.valoresRanitas = [200, 220, 240, 260, 280, 300, 320, 340]; r.ajustes.ranitasV = 1; }
    // La gente prefiere completar el puntaje: la moñona arranca apagada, y el sorteo de salida prendido (una vez; después manda lo que se escoja)
    if (r.ajustes.mononaV !== 1) { r.ajustes.monona = 'sin'; r.ajustes.mononaV = 1; }
    if (r.ajustes.sorteoV !== 1) { r.ajustes.sorteoSalida = true; r.ajustes.sorteoV = 1; }
    if (r.ajustes.temaV !== 1) { r.ajustes.tema = 'taberna'; r.ajustes.temaV = 1; }
    if (r.ajustes.todosV !== 1) { r.ajustes.terminar = 'todos'; r.ajustes.todosV = 1; }
    // Juegan todos los que se escojan, hasta 16 (antes el tope venía en 8). Una vez; después manda lo que se ponga en ajustes
    if (r.ajustes.maxJugV !== 1) { if ((Number(r.ajustes.maxJugadores) || 0) < 16) r.ajustes.maxJugadores = 16; r.ajustes.maxJugV = 1; }
    if (r.ajustes.ranaFijaV !== 1) { r.ajustes.ruletaBonus = 'nunca'; r.ajustes.ranaFijaV = 1; }
    if (!Array.isArray(r.ajustes.valoresFondo) || !r.ajustes.valoresFondo.length) r.ajustes.valoresFondo = DEF.ajustes.valoresFondo.slice();
    ['A', 'B', 'FIN'].forEach(function (k) { if (!r.teclas[k] || !r.teclas[k].length) r.teclas[k] = TECLAS_FABRICA[k].slice(); });
    if (c.liga) Object.keys(c.liga).forEach(function (k) { r.liga[k] = c.liga[k]; });
    if (c.records && typeof c.records === 'object') r.records = c.records;
    // Rondas guardadas antes de existir el pozo: las dos primeras de la liga familiar fueron 9 y 8 jugadores
    (r.liga.rondas || []).forEach(function (ro) {
      if (ro.pagaron == null) {
        if (ro.n === 1 && ro.resultados && ro.resultados[0] === 'Brian') ro.pagaron = 9;
        else if (ro.n === 2 && ro.resultados && ro.resultados[0] === 'Nadya') ro.pagaron = 8;
      }
    });
    if (r.liga.aporte == null) r.liga.aporte = 2000;
    // Fechas antiguas ("17 dic") pasan al formato con año; si una ronda no tiene fecha pero sí su hora de guardado, sale de ahí
    (r.liga.rondas || []).forEach(function (ro) {
      if (!ro.id) ro.id = 'f' + ro.n;   // las primeras no tenían identificación
      if (ro.fecha && !/^\d{4}-\d\d-\d\d$/.test(ro.fecha)) ro.fecha = fechaVieja(ro.fecha) || ro.fecha;
      if (!ro.fecha && /^r[a-z0-9]{8}$/.test(ro.id || '')) { var q = new Date(parseInt(ro.id.slice(1), 36)); if (q.getFullYear() >= 2025 && q <= new Date()) ro.fecha = fechaISO(q); }
    });
    if (c.contador) r.contador = c.contador;
    if (c.media) r.media = c.media;
    r.tablero.forEach(function (h) { h.valor = Number(h.valor) || 0; });
    r.jugadores.forEach(function (j, i) { if (!j.av) j.av = (i % N_RANAS) + 1; });
    return r;
  }

  // ------------------------------------------------------------------ idiomas
  var TX = {
    es: {
      presiona: 'Presiona ACEPTAR para jugar', credito: 'o inserta un crédito', insertaCredito: 'Inserta un crédito para jugar',
      config: 'Configuración del juego', empezar: 'Empezar', resumen: 'Resumen de la partida',
      tipoJuego: 'Tipo de juego', nJugadores: 'N° de jugadores', jugEq: 'Jugadores / Equipos', nEquipos: 'N° de equipos', porEquipo: 'Jugadores por equipo',
      puntosGanar: 'Puntos para ganar', foto: 'Foto para jugador', monona: 'Bonus o moñona', descuento: 'Tipo de descuento',
      sorteo: 'Sorteo de salida', cambioAuto: 'Cambio automático de jugador',
      normal: 'Normal', profesional: 'Profesional', campeonato: 'Campeonato', loteria: 'Lotería', liga: 'Liga por rondas', torneo: 'Torneo por llaves', desafio: 'Desafío rápido',
      jugadores: 'Jugadores', equipos: 'Equipos', si: 'Sí', no: 'No',
      sin: 'Sin moñona', r1: '1 rana y esferas adentro', r2: '2 ranas y esferas adentro', r2b: '2 ranas + 1 botella y esferas',
      ninguno: 'Ninguno', ruleta: 'Ruleta', puntos: 'Puntos fijos', cero: 'Volver a cero',
      siguiente: 'Siguiente opción', cambiar: 'Cambiar valor', moverse: 'Moverse', elegir: 'Elegir', confirmar: 'Confirmar', atras: 'Atrás',
      lanzando: 'Lanzando', faltan: 'Faltan', turno: 'Turno', ronda: 'Ronda', meta: 'Meta', esferas: 'Esferas', blanqueos: 'Blanqueos',
      fotoJugador: 'Foto del jugador', tomarFoto: 'Tomar foto', aceptar: 'Aceptar', repetir: 'Repetir', omitir: 'Omitir',
      sorteoSalida: 'Sorteo de salida', sorteador: 'Sorteador', salePuesto: 'Sale en el puesto', sorteoEquipos: 'Sorteo de equipos',
      equipo: 'Equipo', menu: 'Menú', continuar: 'Continuar', agregar: 'Agregar jugador', pasarTurno: 'Pasar turno', deshacer: 'Deshacer última bola',
      terminarJuego: 'Terminar juego', chicoTerminado: '¡Chico terminado!', revancha: '¿Revancha?', ganador: '¡Ganador!', perdiste: 'Perdiste',
      rana: '¡Rana!', botella: '¡Botella!', ranita: '¡Ranita!', queTiro: '¡Qué tiro!', mononaT: '¡Moñona!', sePaso: '¡Se pasó!', blanqueo: 'Blanqueo',
      ruletaBonus: 'Ruleta de bonus', ruletaFondo: 'Ruleta de la rana del fondo', ruletaRanitas: 'Ruleta de ranas pequeñas', ruletaDescuento: 'Ruleta de descuento', resultado: 'Resultado',
      operador: 'Menú del operador', creditos: 'Créditos', modo: 'Modo', gratis: 'Gratis', cobrando: 'Cobrando',
      ligaT: 'Tabla de la liga', invitado: 'Invitado', noSuma: 'No suma', lugar: 'Lugar', rondas: 'Rondas', primeros: '1° lugar',
      puesto: 'Puesto', controlCel: 'Control desde el celular', tambienCel: 'También desde el celular', loteriaNum: 'Número de lotería',
      ganaLoteria: '¡Ganó la lotería!', sinCreditos: 'Sin créditos', esperando: 'Esperando…'
    },
    en: {
      presiona: 'Press START to play', credito: 'or insert a credit', insertaCredito: 'Insert a credit to play',
      config: 'Game setup', empezar: 'Start', resumen: 'Game summary',
      tipoJuego: 'Game type', nJugadores: 'Players', jugEq: 'Players / Teams', nEquipos: 'Teams', porEquipo: 'Players per team',
      puntosGanar: 'Points to win', foto: 'Player photo', monona: 'Bonus or moñona', descuento: 'Penalty type',
      sorteo: 'Starting draw', cambioAuto: 'Automatic player change',
      normal: 'Normal', profesional: 'Professional', campeonato: 'Championship', loteria: 'Lottery', liga: 'Round league', torneo: 'Knockout bracket', desafio: 'Quick challenge',
      jugadores: 'Players', equipos: 'Teams', si: 'Yes', no: 'No',
      sin: 'No moñona', r1: '1 frog, all balls in', r2: '2 frogs, all balls in', r2b: '2 frogs + 1 bottle, all in',
      ninguno: 'None', ruleta: 'Wheel', puntos: 'Fixed points', cero: 'Back to zero',
      siguiente: 'Next option', cambiar: 'Change value', moverse: 'Move', elegir: 'Select', confirmar: 'Confirm', atras: 'Back',
      lanzando: 'Throwing', faltan: 'To go', turno: 'Turn', ronda: 'Round', meta: 'Goal', esferas: 'Balls', blanqueos: 'Blanks',
      fotoJugador: 'Player photo', tomarFoto: 'Take photo', aceptar: 'Accept', repetir: 'Retake', omitir: 'Skip',
      sorteoSalida: 'Starting draw', sorteador: 'Draw', salePuesto: 'Starts in position', sorteoEquipos: 'Team draw',
      equipo: 'Team', menu: 'Menu', continuar: 'Continue', agregar: 'Add player', pasarTurno: 'Next turn', deshacer: 'Undo last ball',
      terminarJuego: 'End game', chicoTerminado: 'Game over!', revancha: 'Rematch?', ganador: 'Winner!', perdiste: 'You lost',
      rana: 'Frog!', botella: 'Bottle!', ranita: 'Little frog!', queTiro: 'Great shot!', mononaT: 'Moñona!', sePaso: 'Over the goal!', blanqueo: 'Blank',
      ruletaBonus: 'Bonus wheel', ruletaFondo: 'Back frog wheel', ruletaRanitas: 'Little frogs wheel', ruletaDescuento: 'Penalty wheel', resultado: 'Result',
      operador: 'Operator menu', creditos: 'Credits', modo: 'Mode', gratis: 'Free', cobrando: 'Paid',
      ligaT: 'League table', invitado: 'Guest', noSuma: 'No points', lugar: 'Place', rondas: 'Rounds', primeros: '1st places',
      puesto: 'Place', controlCel: 'Phone control', tambienCel: 'Also from your phone', loteriaNum: 'Lottery number',
      ganaLoteria: 'Lottery won!', sinCreditos: 'No credits', esperando: 'Waiting…'
    },
    fr: {
      presiona: 'Appuyez sur START pour jouer', credito: 'ou insérez un crédit', insertaCredito: 'Insérez un crédit pour jouer',
      config: 'Configuration du jeu', empezar: 'Commencer', resumen: 'Résumé de la partie',
      tipoJuego: 'Type de jeu', nJugadores: 'Joueurs', jugEq: 'Joueurs / Équipes', nEquipos: 'Équipes', porEquipo: 'Joueurs par équipe',
      puntosGanar: 'Points pour gagner', foto: 'Photo du joueur', monona: 'Bonus ou moñona', descuento: 'Type de pénalité',
      sorteo: 'Tirage de départ', cambioAuto: 'Changement automatique',
      normal: 'Normal', profesional: 'Professionnel', campeonato: 'Championnat', loteria: 'Loterie', liga: 'Ligue par manches', torneo: 'Tournoi à élimination', desafio: 'Défi rapide',
      jugadores: 'Joueurs', equipos: 'Équipes', si: 'Oui', no: 'Non',
      sin: 'Sans moñona', r1: '1 grenouille, boules dedans', r2: '2 grenouilles, boules dedans', r2b: '2 grenouilles + 1 bouteille',
      ninguno: 'Aucun', ruleta: 'Roue', puntos: 'Points fixes', cero: 'Retour à zéro',
      siguiente: 'Option suivante', cambiar: 'Changer', moverse: 'Déplacer', elegir: 'Choisir', confirmar: 'Confirmer', atras: 'Retour',
      lanzando: 'Au lancer', faltan: 'Reste', turno: 'Tour', ronda: 'Manche', meta: 'Objectif', esferas: 'Boules', blanqueos: 'Blancs',
      fotoJugador: 'Photo du joueur', tomarFoto: 'Prendre la photo', aceptar: 'Accepter', repetir: 'Reprendre', omitir: 'Passer',
      sorteoSalida: 'Tirage de départ', sorteador: 'Tirage', salePuesto: 'Part en position', sorteoEquipos: 'Tirage des équipes',
      equipo: 'Équipe', menu: 'Menu', continuar: 'Continuer', agregar: 'Ajouter un joueur', pasarTurno: 'Tour suivant', deshacer: 'Annuler la dernière boule',
      terminarJuego: 'Terminer', chicoTerminado: 'Partie terminée !', revancha: 'Revanche ?', ganador: 'Gagnant !', perdiste: 'Perdu',
      rana: 'Grenouille !', botella: 'Bouteille !', ranita: 'Petite grenouille !', queTiro: 'Beau tir !', mononaT: 'Moñona !', sePaso: 'Dépassé !', blanqueo: 'Blanc',
      ruletaBonus: 'Roue bonus', ruletaFondo: 'Roue de la grenouille du fond', ruletaRanitas: 'Roue petites grenouilles', ruletaDescuento: 'Roue de pénalité', resultado: 'Résultat',
      operador: 'Menu opérateur', creditos: 'Crédits', modo: 'Mode', gratis: 'Gratuit', cobrando: 'Payant',
      ligaT: 'Classement de la ligue', invitado: 'Invité', noSuma: 'Sans points', lugar: 'Place', rondas: 'Manches', primeros: '1res places',
      puesto: 'Place', controlCel: 'Contrôle depuis le téléphone', tambienCel: 'Aussi depuis le téléphone', loteriaNum: 'Numéro de loterie',
      ganaLoteria: 'Loterie gagnée !', sinCreditos: 'Pas de crédits', esperando: 'En attente…'
    }
  };
  function textos(idioma) { return TX[idioma] || TX.es; }

  // Textos de la voz por defecto
  var VOZ = {
    es: { cel_rana: '¡Rana! ¡Qué tiro tan bonito!', cel_botella: '¡Botella! ¡Eso es puntería!', cel_ranita: '¡Ranita!', cel_alto: '¡Uy, qué tiro!',
          cel_monona: '¡Moñona! ¡Moñona!', cel_ganador: '¡Tenemos ganador! ¡Felicitaciones, {nombre}!', turno: 'Turno de {nombre}',
          blanqueo: 'Blanqueo', se_paso: '¡Se pasó!', loteria: '¡Ganó la lotería!', credito: 'Crédito', inicio: '¿Preparados? ¡A jugar!', perdida: '¡Uy! Casi', gano: '¡Es el ganador!', llego: '¡Llegó a la meta!', empate: '¡Empate! Vamos al desempate', cero: 'Nadie sumó, otra ronda',
          cuenta_5: '¡Cinco!', cuenta_4: '¡Cuatro!', cuenta_3: '¡Tres!', cuenta_2: '¡Dos!', cuenta_1: '¡Uno!' },
    en: { cel_rana: 'Frog! What a shot!', cel_botella: 'Bottle! Nice aim!', cel_ranita: 'Little frog!', cel_alto: 'Great shot!',
          cel_monona: 'Moñona! Moñona!', cel_ganador: 'We have a winner! Congratulations, {nombre}!', turno: '{nombre}, your turn',
          blanqueo: 'Blank', se_paso: 'Over the goal!', loteria: 'Lottery won!', credito: 'Credit', inicio: 'Ready? Let\'s play!', perdida: 'Oops! So close', gano: 'The winner!', llego: 'Reached the goal!', empate: 'It\'s a tie! Tiebreaker', cero: 'Nobody scored, one more round',
          cuenta_5: 'Five!', cuenta_4: 'Four!', cuenta_3: 'Three!', cuenta_2: 'Two!', cuenta_1: 'One!' },
    fr: { cel_rana: 'Grenouille ! Quel tir !', cel_botella: 'Bouteille ! Bien visé !', cel_ranita: 'Petite grenouille !', cel_alto: 'Beau tir !',
          cel_monona: 'Moñona ! Moñona !', cel_ganador: 'Nous avons un gagnant ! Bravo, {nombre} !', turno: 'Au tour de {nombre}',
          blanqueo: 'Blanc', se_paso: 'Dépassé !', loteria: 'Loterie gagnée !', credito: 'Crédit', inicio: 'Prêts ? On joue !', perdida: 'Oh ! Presque', gano: 'Le gagnant !', llego: 'Objectif atteint !', empate: 'Égalité ! Départage', cero: 'Personne n\'a marqué, encore un tour',
          cuenta_5: 'Cinq !', cuenta_4: 'Quatre !', cuenta_3: 'Trois !', cuenta_2: 'Deux !', cuenta_1: 'Un !' }
  };

  // ------------------------------------------------------------------ biblioteca preestablecida
  // Sonidos de fábrica. Vienen dentro de la APK de la máquina (sonidos/biblioteca/<id>.m4a).
  var BIBLIOTECA = [
    { id: 'puntos_20', cat: 'puntos', nombre: '20 puntos', dur: 12.0 },
    { id: 'puntos_25', cat: 'puntos', nombre: '25 puntos', dur: 1.2 },
    { id: 'puntos_40', cat: 'puntos', nombre: '40 puntos', dur: 12.0 },
    { id: 'puntos_50', cat: 'puntos', nombre: '50 puntos', dur: 1.1 },
    { id: 'puntos_100', cat: 'puntos', nombre: '100 puntos', dur: 1.8 },
    { id: 'puntos_150', cat: 'puntos', nombre: '150 puntos', dur: 14.0 },
    { id: 'puntos_200', cat: 'puntos', nombre: '200 puntos', dur: 14.0 },
    { id: 'rana_1', cat: 'rana', nombre: 'Rana 1', dur: 4.7 },
    { id: 'rana_2', cat: 'rana', nombre: 'Rana 2', dur: 7.3 },
    { id: 'rana_3', cat: 'rana', nombre: 'Rana 3', dur: 4.2 },
    { id: 'ranita_1', cat: 'ranita', nombre: 'Ranita 1', dur: 4.4 },
    { id: 'ranita_2', cat: 'ranita', nombre: 'Ranita 2', dur: 3.7 },
    { id: 'ganador_1', cat: 'ganador', nombre: 'Ganador 1', dur: 7.6 },
    { id: 'ganador_2', cat: 'ganador', nombre: 'Ganador 2', dur: 5.0 },
    { id: 'ganador_3', cat: 'ganador', nombre: 'Ganador 3', dur: 5.4 },
    { id: 'ganador_4', cat: 'ganador', nombre: 'Ganador 4', dur: 5.5 },
    { id: 'ganador_5', cat: 'ganador', nombre: 'Ganador 5', dur: 5.5 },
    { id: 'blanqueo_1', cat: 'blanqueo', nombre: 'Blanqueo 1', dur: 7.7 },
    { id: 'blanqueo_2', cat: 'blanqueo', nombre: 'Blanqueo 2', dur: 6.4 },
    { id: 'blanqueo_3', cat: 'blanqueo', nombre: 'Blanqueo 3', dur: 5.4 },
    { id: 'blanqueo_4', cat: 'blanqueo', nombre: 'Blanqueo 4', dur: 5.1 },
    { id: 'jugadores_1', cat: 'jugadores', nombre: 'Jugador 1', dur: 5.4 },
    { id: 'jugadores_2', cat: 'jugadores', nombre: 'Jugador 2', dur: 4.4 },
    { id: 'jugadores_3', cat: 'jugadores', nombre: 'Jugador 3', dur: 5.7 },
    { id: 'jugadores_4', cat: 'jugadores', nombre: 'Jugador 4', dur: 5.1 },
    { id: 'jugadores_5', cat: 'jugadores', nombre: 'Jugador 5', dur: 6.4 },
    { id: 'jugadores_6', cat: 'jugadores', nombre: 'Jugador 6', dur: 5.7 },
    { id: 'jugadores_7', cat: 'jugadores', nombre: 'Jugador 7', dur: 5.8 },
    { id: 'jugadores_8', cat: 'jugadores', nombre: 'Jugador 8', dur: 5.6 },
    { id: 'jugadores_9', cat: 'jugadores', nombre: 'Jugador 9', dur: 5.4 },
    { id: 'jugadores_10', cat: 'jugadores', nombre: 'Jugador 10', dur: 5.9 },
    { id: 'jugadores_11', cat: 'jugadores', nombre: 'Jugador 11', dur: 4.4 },
    { id: 'jugadores_12', cat: 'jugadores', nombre: 'Jugador 12', dur: 5.6 },
    { id: 'jugadores_13', cat: 'jugadores', nombre: 'Jugador 13', dur: 6.7 },
    { id: 'jugadores_14', cat: 'jugadores', nombre: 'Jugador 14', dur: 6.3 },
    { id: 'jugadores_15', cat: 'jugadores', nombre: 'Jugador 15', dur: 6.2 },
    { id: 'jugadores_16', cat: 'jugadores', nombre: 'Jugador 16', dur: 5.8 },
    { id: 'preparados_1', cat: 'preparados', nombre: '¿Preparados?', dur: 7.9 },
    { id: 'creditos_credito', cat: 'creditos', nombre: 'Crédito', dur: 0.9 },
    { id: 'menu_efectomenu', cat: 'menu', nombre: 'Efecto de menú', dur: 0.9 }
  ];
  var CATEGORIAS = { puntos: 'Puntos', rana: 'Rana', ranita: 'Ranita', ganador: 'Ganador', blanqueo: 'Blanqueo', jugadores: 'Turno de jugador', preparados: 'Inicio de partida', creditos: 'Crédito', menu: 'Menú' };
  function clipBiblioteca(id) { for (var i = 0; i < BIBLIOTECA.length; i++) if (BIBLIOTECA[i].id === id) return BIBLIOTECA[i]; return null; }
  function urlBiblioteca(id) { return RAIZ + '/sonidos/biblioteca/' + id + '.m4a'; }
  function deCategoria(c) { return BIBLIOTECA.filter(function (x) { return x.cat === c; }).map(function (x) { return x.id; }); }
  /** Clips de fábrica para cada evento. '@jugador' = el aviso del número del jugador que lanza. */
  function asignacionFabrica(slot) {
    var m = /^voz_v(\d+)$/.exec(slot);
    if (m) return clipBiblioteca('puntos_' + m[1]) ? ['puntos_' + m[1]] : [];
    switch (slot) {
      case 'cel_rana': return deCategoria('rana');
      case 'cel_ranita': return deCategoria('ranita');
      case 'cel_monona': return deCategoria('rana');
      case 'cel_ganador': return deCategoria('ganador');
      case 'blanqueo': return deCategoria('blanqueo');
      case 'turno': return ['@jugador'];
      case 'inicio': return ['preparados_1'];
      case 'credito': return ['creditos_credito'];
      case 'menu': return ['menu_efectomenu'];
      default: return [];
    }
  }
  function asignacion(cfg, slot) {
    var a = cfg.ajustes.asignacion && cfg.ajustes.asignacion[slot];
    return Array.isArray(a) ? a : asignacionFabrica(slot);
  }

  function rellenar(t, v) { return String(t).replace(/\{(\w+)\}/g, function (_, k) { return v && v[k] != null ? v[k] : ''; }); }

  function textoVoz(slot, vars, idioma) {
    var V = VOZ[idioma] || VOZ.es;
    var m = /^voz_v(\d+)$/.exec(slot); if (m) return m[1];
    if (/^cel_v\d+$/.test(slot)) return V.cel_alto;
    if (/^nombre_/.test(slot)) return vars && vars.nombre || '';
    return rellenar(V[slot] || '', vars);
  }

  function valoresUnicos(cfg) {
    var s = {}; cfg.tablero.forEach(function (h) { s[h.valor] = 1; });
    return Object.keys(s).map(Number).sort(function (a, b) { return b - a; });
  }

  /** Espacios de sonido que se pueden grabar */
  function slots(cfg) {
    var L = [];
    valoresUnicos(cfg).forEach(function (v) {
      L.push({ slot: 'voz_v' + v, grupo: 'voz', etiqueta: v + ' puntos', detalle: cfg.tablero.filter(function (h) { return h.valor === v; }).map(function (h) { return h.nombre; }).join(', ') });
    });
    [['cel_rana', 'Rana'], ['cel_botella', 'Botella'], ['cel_ranita', 'Ranita'], ['cel_alto', 'Tiro alto'], ['cel_monona', 'Moñona'], ['cel_ganador', 'Ganador (celebración)'], ['gano', 'Ganó (antes del nombre)'], ['llego', 'Llegó a la meta (después del nombre)'],
     ['turno', 'Cambio de turno'], ['inicio', 'Inicio de partida'], ['blanqueo', 'Blanqueo'], ['perdida', 'Bola perdida (no le atinó a nada)'], ['se_paso', 'Se pasó (Profesional)'], ['loteria', 'Ganó la lotería'], ['empate', 'Empate en el desafío'], ['cero', 'Desafío: nadie sumó'],
     ['cuenta_5', 'Faltan 5 segundos'], ['cuenta_4', 'Faltan 4'], ['cuenta_3', 'Faltan 3'], ['cuenta_2', 'Faltan 2'], ['cuenta_1', 'Falta 1']]
      .forEach(function (x) { L.push({ slot: x[0], grupo: 'cel', etiqueta: x[1] }); });
    valoresUnicos(cfg).forEach(function (v) { L.push({ slot: 'cel_v' + v, grupo: 'celv', etiqueta: 'Celebración de ' + v, opcional: true }); });
    L.push({ slot: 'mus_cel', grupo: 'mus', etiqueta: 'Música de celebración', musica: true });
    L.push({ slot: 'mus_ganador', grupo: 'mus', etiqueta: 'Música del ganador', musica: true });
    return L;
  }

  // ------------------------------------------------------------------ liga
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  /** Fecha del aparato (no la de Londres): 2026-12-22 */
  function fechaISO(d) { d = d || new Date(); return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); }
  function fechaVieja(t) {
    var m = /^\s*(\d{1,2})\s+(?:de\s+)?([a-zé]{3})/i.exec(t); if (!m) return '';
    var k = MESES.indexOf(m[2].toLowerCase()); if (k < 0 || +m[1] < 1 || +m[1] > 31) return '';
    var h = new Date(), d = new Date(h.getFullYear(), k, +m[1]); if (d > h) d.setFullYear(d.getFullYear() - 1);
    return fechaISO(d);
  }
  /** "mar 22 dic" (con año si no es el actual) */
  function fechaCorta(f) {
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(f || ''); if (!m) return f || '';
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return DIAS[d.getDay()] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
  }
  /** Tabla general: suma puntos por puesto, desempata por más 1°, luego más 2°… */
  function tablaLiga(liga) {
    var P = liga.puntos || [1000, 800, 600, 400, 400];
    var t = {};
    (liga.rondas || []).forEach(function (r) {
      var jugo = {};
      var de = function (n) {
        if (!t[n]) t[n] = { nombre: n, puntos: 0, pos: P.map(function () { return 0; }), rondas: 0 };
        if (!jugo[n]) { jugo[n] = 1; t[n].rondas++; }
        return t[n];
      };
      (r.resultados || []).forEach(function (n, i) {
        if (!n || i >= P.length) return;
        var x = de(n); x.puntos += Number(P[i]) || 0; x.pos[i]++;
      });
      // Quien jugó y no quedó entre los que suman también aparece, con sus rondas jugadas
      (r.jugaron || []).forEach(function (n) { if (n) de(n); });
    });
    function cmp(a, b) {
      if (b.puntos !== a.puntos) return b.puntos - a.puntos;
      for (var i = 0; i < a.pos.length; i++) if (b.pos[i] !== a.pos[i]) return b.pos[i] - a.pos[i];
      return 0;
    }
    var L = Object.keys(t).map(function (k) { return t[k]; }).sort(cmp);
    var lugar = 0;
    L.forEach(function (x, i) { if (i === 0 || cmp(L[i - 1], x) !== 0) lugar = i + 1; x.lugar = lugar; });
    L.forEach(function (x) { x.empate = L.filter(function (y) { return y.lugar === x.lugar; }).length > 1; });
    return L;
  }

  /** Pozo de la liga: suma de lo que pagaron los jugadores de la liga en cada ronda (el invitado no paga).
   *  Rondas nuevas guardan quién jugó (jugaron) y quién quedó debiendo (deben); las antiguas solo el número (pagaron). */
  function aporteRonda(liga, ro) { return ro.aporte != null ? Number(ro.aporte) || 0 : Number(liga.aporte) || 0; }
  function pagaronRonda(ro) { return ro.jugaron ? ro.jugaron.length - (ro.deben || []).filter(function (n) { return ro.jugaron.indexOf(n) >= 0; }).length : Number(ro.pagaron) || 0; }
  function pozoLiga(liga) {
    var total = 0, pendiente = 0;
    var rondas = (liga.rondas || []).map(function (ro) {
      var aporte = aporteRonda(liga, ro), pagaron = pagaronRonda(ro), debe = ro.jugaron ? (ro.deben || []).length : 0;
      total += pagaron * aporte; pendiente += debe * aporte;
      return { n: ro.n, pagaron: pagaron, aporte: aporte, valor: pagaron * aporte, deben: debe };
    });
    return { total: total, pendiente: pendiente, rondas: rondas };
  }
  /** Deudas de la liga: por persona, cuánto debe y de qué rondas */
  function deudasLiga(liga) {
    var m = {};
    (liga.rondas || []).forEach(function (ro) {
      (ro.deben || []).forEach(function (n) {
        if (ro.jugaron && ro.jugaron.indexOf(n) < 0) return;
        if (!m[n]) m[n] = { nombre: n, total: 0, rondas: [] };
        m[n].total += aporteRonda(liga, ro); m[n].rondas.push(ro.n);
      });
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.total - a.total; });
  }
  /** Resumen para cerrar una liga (o ver una terminada): campeón o campeones empatados, pozo y fechas */
  function cierreLiga(liga) {
    var L = tablaLiga(liga).filter(function (x) { return x.puntos > 0; }), pz = pozoLiga(liga), camp = L.filter(function (x) { return x.lugar === 1; });
    var f = (liga.rondas || []).map(function (r) { return r.fecha; }).filter(function (x) { return /^\d{4}-/.test(x || ''); }).sort();
    return { tabla: L, campeones: camp, pozo: pz.total, pendiente: pz.pendiente, cada: camp.length ? Math.floor(pz.total / camp.length) : 0, rondas: (liga.rondas || []).length, desde: f[0] || '', hasta: f[f.length - 1] || '' };
  }
  /** Código QR como SVG (usa comun/qrcode.js). Fondo blanco con margen, para que la cámara lo lea siempre. */
  function qrSvg(texto, px) {
    if (typeof qrcode !== 'function') return '';
    try {
      var q = qrcode(0, 'M'); q.addData(texto); q.make();
      var n = q.getModuleCount(), m = 2, t = n + m * 2, d = '';
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + (x + m) + ' ' + (y + m) + 'h1v1h-1z';
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" role="img" aria-label="Código QR"><rect width="' + t + '" height="' + t + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
    } catch (e) { return ''; }
  }
  /** Dirección del control del celular servido por la máquina (WiFi) */
  function urlPanelMaquina(ip, puerto) { return 'http://' + ip + ':' + (puerto || 8080) + '/panel/'; }
  function pesos(n) { return '$' + Math.round(Number(n) || 0).toLocaleString('es-CO'); }

  // ------------------------------------------------------------------ comunicación
  // En el celular (app de control) las peticiones pasan por el puente nativo (WiFi o Bluetooth).
  var pendientes = {}, nPet = 0;
  window.__nativoRespuesta = function (id, estado, tipo, b64) {
    var p = pendientes[id]; if (!p) return; delete pendientes[id];
    p({ estado: estado, tipo: tipo || '', b64: b64 || '' });
  };
  function b64aBytes(b64) { var s = atob(b64 || ''); var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function bytesAb64(buf) {
    var u = new Uint8Array(buf), s = '', CH = 0x8000;
    for (var i = 0; i < u.length; i += CH) s += String.fromCharCode.apply(null, u.subarray(i, i + CH));
    return btoa(s);
  }
  function nativo() { return window.Nativo && window.Nativo.pedir ? window.Nativo : null; }

  // Raíz del sitio: '' en la máquina; '/repositorio' en la versión web de GitHub Pages
  var RAIZ = (function () {
    if (window.Nativo || !/^https?:/.test(location.protocol)) return '';
    var m = /^(.*?)\/(juego|panel)\//.exec(location.pathname);
    return m ? m[1] : '';
  })();
  // Versión web (GitHub Pages): un service worker hace de máquina dentro del navegador
  var WEB = false, swListo = null;
  try { WEB = !window.Nativo && (/github\.io$/.test(location.hostname) || /[?&]web\b/.test(location.search) || localStorage.getItem('blweb') === '1'); if (WEB) localStorage.setItem('blweb', '1'); } catch (e) { }
  if (WEB && 'serviceWorker' in navigator) {
    var recargado = false, sw = navigator.serviceWorker;
    swListo = new Promise(function (ok) { if (sw.controller) return ok(); sw.addEventListener('controllerchange', ok); setTimeout(ok, 6000); });
    // La app queda guardada en el celular y abre desde ahí. Con la app ya abierta se busca, sin estorbar, si hay versión nueva
    var ultimaRev = 0, tocado = false, nueva = false;
    var revisar = function () { if (Date.now() - ultimaRev < 60000 || !sw.controller) return; ultimaRev = Date.now(); sw.controller.postMessage({ tipo: 'revisar' }); };
    var ocupado = function () { var m = document.getElementById('modal'); return !/\/panel\//.test(location.pathname) || (m && !m.classList.contains('oculto')); };
    ['pointerdown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, function () { tocado = true; }, true); });
    sw.addEventListener('message', function (e) { if (e.data && e.data.tipo === 'version') { nueva = true; if (!tocado && !ocupado()) location.reload(); } });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { if (nueva && !ocupado()) location.reload(); } else revisar(); });
    swListo.then(function () { setTimeout(revisar, 1500); });
    navigator.serviceWorker.register(RAIZ + '/sw.js', { scope: RAIZ + '/' }).then(function () { return navigator.serviceWorker.ready; }).then(function () {
      // Primera vez: el service worker toma el control solo (clients.claim); recargar únicamente si no lo hizo
      if (!navigator.serviceWorker.controller && !recargado) {
        var listo = false;
        navigator.serviceWorker.addEventListener('controllerchange', function () { listo = true; });
        setTimeout(function () { if (!listo && !navigator.serviceWorker.controller && !recargado) { recargado = true; location.reload(); } }, 1500);
      }
    }).catch(function (e) { console.warn('Sin service worker', e); });
  }
  // ------------------------------------------------------------------ guardar solo lo que cambió
  // Cada configuración leída recuerda cómo venía de la máquina, para saber qué se le cambió aquí
  var leidas = new WeakMap(), sinEnviar = [], filaCfg = Promise.resolve();
  /** Leer y guardar la configuración van uno detrás del otro, nunca cruzados */
  function enFila(f) {
    var p = filaCfg.then(f, f), fin = p.then(function () { }, function () { });
    // Si una petición se queda colgada (se cayó la red), las demás no esperan para siempre
    filaCfg = Promise.race([fin, new Promise(function (ok) { var t = setTimeout(ok, 20000); fin.then(function () { clearTimeout(t); }); })]);
    return p;
  }
  function paraGuardar(cfg) { var c = clonar(cfg); delete c.media; delete c.contador; delete c.records; return c; }
  function esObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  /** Lista de cosas con identificación propia (jugadores, huecos, rondas): se compara una por una */
  function conIds(L) { var v = {}; return Array.isArray(L) && L.every(function (x) { if (!esObj(x) || !x.id || v[x.id]) return false; v[x.id] = 1; return true; }); }
  function idsDe(L) { return L.map(function (x) { return x.id; }); }
  /** Lo que cambió de a hacia b (undefined = nada) */
  function cambios(a, b) {
    if (JSON.stringify(a) === JSON.stringify(b)) return undefined;
    if (esObj(a) && esObj(b)) {
      var d = { _obj: {}, _sin: [] };
      Object.keys(b).forEach(function (k) { var x = cambios(a[k], b[k]); if (x !== undefined) d._obj[k] = x; });
      Object.keys(a).forEach(function (k) { if (!(k in b)) d._sin.push(k); });
      return d;
    }
    if (Array.isArray(a) && (a.length || (b && b.length)) && conIds(a) && conIds(b)) {
      var ma = {}, mb = {}; a.forEach(function (x) { ma[x.id] = x; }); b.forEach(function (x) { mb[x.id] = x; });
      var l = { _lista: {}, _nuevos: [], _quita: [], _orden: null };
      b.forEach(function (x) { if (!ma[x.id]) l._nuevos.push(x); else { var y = cambios(ma[x.id], x); if (y !== undefined) l._lista[x.id] = y; } });
      a.forEach(function (x) { if (!mb[x.id]) l._quita.push(x.id); });
      var oa = idsDe(a).filter(function (i) { return mb[i]; }), ob = idsDe(b).filter(function (i) { return ma[i]; });
      if (oa.join('|') !== ob.join('|')) l._orden = idsDe(b);
      return l;
    }
    return { _pone: b };
  }
  function aplicarCambios(v, d) {
    if ('_pone' in d) return clonar(d._pone);
    if (d._obj) {
      var o = esObj(v) ? v : {};
      Object.keys(d._obj).forEach(function (k) { o[k] = aplicarCambios(o[k], d._obj[k]); });
      d._sin.forEach(function (k) { delete o[k]; });
      return o;
    }
    var L = (Array.isArray(v) ? v : []).filter(function (x) { return !(x && d._quita.indexOf(x.id) >= 0); });
    L = L.map(function (x) { return x && d._lista[x.id] ? aplicarCambios(x, d._lista[x.id]) : x; });
    d._nuevos.forEach(function (x) { if (idsDe(L).indexOf(x.id) < 0) L.push(clonar(x)); });
    if (d._orden) L = L.map(function (x, i) { var k = d._orden.indexOf(x.id); return { x: x, k: k < 0 ? 1e6 + i : k }; }).sort(function (p, q) { return p.k - q.k; }).map(function (z) { return z.x; });
    return L;
  }
  var api = {
    base: RAIZ,
    pedir: function (metodo, ruta, cuerpo, tipo) {
      // Web, primera visita: espera a que esté lista la "máquina" del navegador en vez de fallar y reintentar
      if (WEB && swListo && !navigator.serviceWorker.controller) { var yo = this; return swListo.then(function () { return yo.pedirYa(metodo, ruta, cuerpo, tipo); }); }
      return this.pedirYa(metodo, ruta, cuerpo, tipo);
    },
    pedirYa: function (metodo, ruta, cuerpo, tipo) {
      var N = nativo();
      if (N) {
        var prep = cuerpo == null ? Promise.resolve('') :
          (cuerpo instanceof Blob ? cuerpo.arrayBuffer().then(bytesAb64) :
            Promise.resolve(btoa(unescape(encodeURIComponent(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo))))));
        return prep.then(function (b64) {
          return new Promise(function (ok, mal) {
            var id = 'p' + (++nPet);
            var t = setTimeout(function () { delete pendientes[id]; mal(new Error('tiempo agotado')); }, 30000);
            pendientes[id] = function (r) { clearTimeout(t); if (r.estado >= 200 && r.estado < 300) ok(r); else mal(new Error('HTTP ' + r.estado)); };
            N.pedir(id, metodo, ruta, b64, tipo || (cuerpo instanceof Blob ? (cuerpo.type || 'application/octet-stream') : 'application/json'));
          });
        });
      }
      var op = { method: metodo, cache: 'no-store' };
      if (cuerpo != null) { op.body = (typeof cuerpo === 'string' || cuerpo instanceof Blob) ? cuerpo : JSON.stringify(cuerpo); op.headers = { 'Content-Type': tipo || 'application/json' }; }
      return fetch(this.base + ruta, op).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer().then(function (ab) { return { estado: r.status, tipo: r.headers.get('Content-Type') || '', ab: ab }; });
      });
    },
    json: function (r) {
      var txt = r.ab ? new TextDecoder('utf-8').decode(r.ab) : decodeURIComponent(escape(atob(r.b64 || '')));
      return txt ? JSON.parse(txt) : {};
    },
    get: function (ruta) { var s = this; return this.pedir('GET', ruta).then(function (r) { return s.json(r); }); },
    post: function (ruta, cuerpo, tipo) { var s = this; return this.pedir('POST', ruta, cuerpo == null ? '{}' : cuerpo, tipo).then(function (r) { return s.json(r); }); },
    config: function () { var s = this; return enFila(function () { return s.get('/api/config').then(fusionar).then(function (c) { leidas.set(c, paraGuardar(c)); return c; }); }); },
    // Los récords los escribe la máquina (api.records): no se mandan con la configuración para no pisarlos
    // Solo se aplican los cambios hechos en este aparato sobre lo último que tenga la máquina: así el celular y la máquina
    // (o dos celulares) pueden cambiar cosas distintas al tiempo sin borrarse nada entre ellos
    guardar: function (cfg) {
      var s = this, c = paraGuardar(cfg), antes = leidas.get(cfg) || paraGuardar(fusionar({})), d = cambios(antes, c);
      leidas.set(cfg, c);
      if (d === undefined && !sinEnviar.length) return enFila(function () { return Promise.resolve({ ok: true }); });
      return enFila(function () {
        var ds = sinEnviar.concat(d === undefined ? [] : [d]);
        var intentos = 0, enviar = function () {
          return s.get('/api/config').then(function (x) {
            var n = paraGuardar(fusionar(x)); ds.forEach(function (y) { n = aplicarCambios(n, y); });
            if (x._rev && ++intentos < 25) n._rev = x._rev;
            return s.post('/api/config', n);
          }).then(function (r) { return r && r.cambio ? new Promise(function (ok) { setTimeout(ok, 10 + Math.random() * 60); }).then(enviar) : r; });
        };
        return enviar().then(function (r) { sinEnviar = sinEnviar.filter(function (y) { return ds.indexOf(y) < 0; }); return r; }, function (e) {
          if (leidas.get(cfg) === c) leidas.set(cfg, antes); else if (d !== undefined && sinEnviar.indexOf(d) < 0) sinEnviar.push(d);
          throw e;
        });
      });
    },
    records: function (modo, lista) { return this.post('/api/records', { modo: modo, lista: lista || [] }); },
    cmd: function (accion, datos) { var o = { accion: accion }; if (datos) Object.keys(datos).forEach(function (k) { o[k] = datos[k]; }); return this.post('/api/cmd', o); },
    subir: function (slot, blob, ext) { return this.post('/api/subir?slot=' + encodeURIComponent(slot) + '&ext=' + encodeURIComponent(ext), blob, blob.type || 'application/octet-stream'); },
    borrar: function (slot) { return this.post('/api/borrar?slot=' + encodeURIComponent(slot), '{}'); },
    // Paquetes de sonidos personalizados
    paquetes: function () { return this.get('/api/paquetes'); },
    crearPaquete: function (nombre) { return this.post('/api/paquetes/crear', { nombre: nombre }); },
    renombrarPaquete: function (id, nombre) { return this.post('/api/paquetes/renombrar', { id: id, nombre: nombre }); },
    borrarPaquete: function (id) { return this.post('/api/paquetes/borrar?id=' + encodeURIComponent(id), '{}'); },
    subirAPaquete: function (id, slot, blob, ext) { return this.post('/api/subir?paquete=' + encodeURIComponent(id) + '&slot=' + encodeURIComponent(slot) + '&ext=' + encodeURIComponent(ext), blob, blob.type || 'application/octet-stream'); },
    borrarDePaquete: function (id, slot) { return this.post('/api/borrar?paquete=' + encodeURIComponent(id) + '&slot=' + encodeURIComponent(slot), '{}'); },
    exportarPaquete: function (id) {
      return this.pedir('GET', '/api/paquetes/exportar?id=' + encodeURIComponent(id)).then(function (r) {
        return r.ab ? new Uint8Array(r.ab) : b64aBytes(r.b64);
      });
    },
    importarPaquete: function (blob) { return this.post('/api/paquetes/importar', blob, 'application/zip'); },
    contador: function (delta, jugada) { return this.post('/api/contador', { delta: delta || 0, jugada: !!jugada }); },
    ronda: function (r) { return this.post('/api/liga/ronda', r); },
    quitarRonda: function (id) { return this.post('/api/liga/ronda', { quitar: id }); },
    /** URL lista para <img>/<audio>. En el celular nativo descarga por el puente y devuelve una URL blob. */
    _cache: {},
    medio: function (ruta) {
      if (!nativo()) return Promise.resolve(ruta.indexOf(RAIZ + '/') === 0 && RAIZ ? ruta : this.base + ruta);
      var s = this; if (s._cache[ruta]) return Promise.resolve(s._cache[ruta]);
      return this.pedir('GET', ruta).then(function (r) {
        var u = URL.createObjectURL(new Blob([b64aBytes(r.b64)], { type: r.tipo }));
        s._cache[ruta] = u; return u;
      });
    }
  };

  function urlMedia(cfg, slot) { var f = cfg.media && cfg.media[slot]; return f ? RAIZ + '/media/' + f : null; }
  function urlPaquete(paq, slot) { var f = paq && paq.sonidos && paq.sonidos[slot]; return f ? RAIZ + '/media/paquetes/' + paq.id + '/' + f : null; }
  /** Foto del jugador: la suya o la rana por defecto */
  function fotoJugador(cfg, j, raiz, mini) {
    var u = urlMedia(cfg, 'foto_' + j.id);
    if (u) return { url: u, remota: true };
    return { url: (raiz == null ? RAIZ + '/' : raiz) + 'img/ranas/' + (mini ? 'mini/' : '') + (((Number(j.av) || 1) - 1) % N_RANAS + 1) + '.jpg', remota: false };
  }

  window.BLBase = {
    DEF: DEF, TABLEROS: TABLEROS, TECLAS_FABRICA: TECLAS_FABRICA, TIPOS_HUECO: TIPOS_HUECO, N_RANAS: N_RANAS, TX: TX,
    clonar: clonar, brillo: brillo, fusionar: fusionar, textos: textos, textoVoz: textoVoz, rellenar: rellenar,
    valoresUnicos: valoresUnicos, slots: slots, tablaLiga: tablaLiga, api: api, urlMedia: urlMedia, fotoJugador: fotoJugador,
    RAIZ: RAIZ, WEB: WEB,
    qrSvg: qrSvg, urlPanelMaquina: urlPanelMaquina,
    // Grabadora segura (HTTPS) en GitHub Pages: el iPhone no deja usar el micrófono en http://IP-de-la-máquina
    GRABADORA: 'https://boliviota.github.io/bolirana-lanegra/grabar.html', ORIGEN_GRABADORA: 'https://boliviota.github.io',
    cierreLiga: cierreLiga, fechaISO: fechaISO, fechaCorta: fechaCorta, pozoLiga: pozoLiga, deudasLiga: deudasLiga, pagaronRonda: pagaronRonda, pesos: pesos,
    BIBLIOTECA: BIBLIOTECA, CATEGORIAS: CATEGORIAS, clipBiblioteca: clipBiblioteca, urlBiblioteca: urlBiblioteca,
    asignacion: asignacion, asignacionFabrica: asignacionFabrica, urlPaquete: urlPaquete,
    b64aBytes: b64aBytes, bytesAb64: bytesAb64
  };
})();
