/* Bolirana LaNegra — control desde el celular */
(function () {
  'use strict';
  const B = window.BLBase, api = B.api, N = window.Nativo || null;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('es-CO');
  const IC = {
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    izq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    der: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    gira: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 00-14.3-4L4 9M4 4v5h5M4 13a8 8 0 0014.3 4L20 15M20 20v-5h-5"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>',
    skip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M5 5l9 7-9 7z"/><path d="M18 5v14"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>',
    pm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 8h6M8 5v6M13 16h6"/><path d="M19 5L5 19"/></svg>',
    wheel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="6" y="6" width="12" height="12"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>',
    voz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>',
    sol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7"/></svg>',
    nota: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>',
    cel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0116 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/></svg>',
    rana: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M4 14c2 5 14 5 16 0"/></svg>'
  };

  let arrancando = false;
  let cfg = B.fusionar({});
  let estado = {};
  let tab = 'juego';
  let conectado = !N;               // en el navegador de la máquina ya está conectado
  let conexion = { tipo: N ? '' : 'wifi', nombre: '' };
  let vistaConexion = N ? 'wifi' : null;
  let encontradas = [];
  let btBusca = { buscando: false, lista: [], error: '' };
  let seleccion = null;             // ids que juegan la próxima partida
  let actuCel = { fase: '' };       // actualización de la app del celular
  let infoMaq = null;               // versión de la máquina

  // ------------------------------------------------------------ utilidades
  let toastT = null;
  // Aviso corto: una tarjeta de lado a lado sobre la barra de abajo, máximo dos renglones; se quita al tocarlo
  const TO_IC = { mal: '<circle cx="12" cy="12" r="9"/><path d="M12 7.500v5.500M12 16.500v.1"/>', musica: '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M9 18V5l12-2v13"/>', bien: '<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5.500-6.500"/>' };
  function toast(t, ms) { const el = $('toast'), k = /^(No |Sin |Falta|Primero|Spotify no|Esa |Esta |Esas )/.test(t) ? 'mal' : /^(Poniendo|Suena)/.test(t) ? 'musica' : 'bien'; el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + TO_IC[k] + '</svg><span></span>'; el.lastChild.textContent = t; el.dataset.k = k; el.onclick = () => el.classList.add('oculto'); el.classList.remove('oculto'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('oculto'), ms || 2200); }
  let guardarT = null;
  // Respuesta visual al tocar: todo botón se hunde mientras el dedo está encima y destella al soltarlo.
  // (En iPhone :active casi no se ve sin esto.) En Android además vibra un instante.
  const TOCABLE = 'button, [data-a], summary, .tabs button, a.btn, a.btn2';
  let hundido = null;
  document.addEventListener('pointerdown', (e) => { const b = e.target.closest(TOCABLE); if (!b || b.disabled) return; hundido = b; b.classList.add('hundido'); }, { passive: true });
  const soltar = () => { if (!hundido) return; const b = hundido; hundido = null; setTimeout(() => b.classList.remove('hundido'), 90); };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => document.addEventListener(ev, soltar, { passive: true }));
  document.addEventListener('touchstart', () => { }, { passive: true });
  function pulsar(b) {
    b.classList.remove('pulso'); void b.offsetWidth; b.classList.add('pulso');
    setTimeout(() => b.classList.remove('pulso'), 420);
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { }
  }
  function guardar(ya) {
    clearTimeout(guardarT);
    const f = () => api.guardar(cfg).then(() => { toast('Guardado', 900); }).catch(() => toast('No se pudo guardar'));
    if (ya) return f(); guardarT = setTimeout(() => { guardarT = null; f(); }, 650);
  }
  function cmd(a, d) { return api.cmd(a, d).catch(() => toast('Sin conexión con la máquina')); }
  // La máquina también escribe la configuración (rondas de la liga, récords): al terminar algo, el celular la vuelve a leer
  // para no pisar esos datos con una copia vieja. Si hay cambios del celular sin guardar, espera a que se guarden.
  function recargarSeguro(intento) {
    if (guardarT || document.activeElement.matches('input,select,textarea') || !$('modal').classList.contains('oculto')) { if ((intento || 0) < 10) setTimeout(() => recargarSeguro((intento || 0) + 1), 1500); return; }
    recargar();
  }
  let vMaq = '';   // versión de la máquina con la que se abrió esta página
  async function recargar() { try { cfg = await api.config(); cargada = true; migrarClaveVoz(); aplicarTema(); pintar(); } catch (e) { } }
  function aplicarTema() { const t = ['tv', 'neon', 'taberna'].indexOf(cfg.ajustes.tema) >= 0 ? cfg.ajustes.tema : 'taberna'; try { localStorage.setItem('blTema', t); } catch (e) { } ['tv', 'neon', 'taberna'].forEach((x) => document.body.classList.toggle('tema-' + x, x === t)); const mc = document.querySelector('meta[name=theme-color]:last-of-type'); if (mc) mc.content = t === 'taberna' ? '#140A04' : '#07070D'; $('sala').textContent = cfg.nombreSala || 'LaNegra'; }
  function sw(on, a, extra) { return `<button class="sw${on ? ' on' : ''}" data-a="${a}" ${extra || ''} aria-pressed="${!!on}" aria-label="Activar"></button>`; }
  // Fotos ya traídas de la máquina: se pintan de una vez con su dirección guardada (sin quedar en blanco ni "saltar" al repintar)
  const fotosListas = {};
  function img(j) {
    const f = B.fotoJugador(cfg, j, '../', true);
    if (!f.remota) return `<img src="${esc(f.url)}" alt="" decoding="async">`;
    const u = fotosListas[f.url];
    return u ? `<img data-remota="${esc(f.url)}" data-origen="${esc(f.url)}" src="${esc(u)}" alt="">` : `<img data-remota="${esc(f.url)}" alt="" decoding="async">`;
  }
  function cargarImgs() {
    document.querySelectorAll('img[data-remota]').forEach((el) => {
      const r = el.getAttribute('data-remota');
      if (el.dataset.origen === r) return;
      el.dataset.origen = r;
      if (fotosListas[r]) { el.src = fotosListas[r]; return; }
      api.medio(r).then((u) => {
        // Se precarga completa antes de mostrarla: aparece de una vez, sin parpadeo
        const pre = new Image(); pre.onload = pre.onerror = () => { fotosListas[r] = u; document.querySelectorAll('img[data-remota]').forEach((x) => { if (x.getAttribute('data-remota') === r) { x.src = u; x.dataset.origen = r; } }); }; pre.src = u;
      }).catch(() => { el.dataset.origen = ''; });
    });
  }
  function elegirArchivo(accept, cb, capture) {
    const inp = $('archivo'); inp.value = ''; inp.accept = accept;
    if (capture) inp.setAttribute('capture', capture); else inp.removeAttribute('capture');
    inp.onchange = () => { if (inp.files && inp.files[0]) cb(inp.files[0]); };
    inp.click();
  }
  function ext(file) {
    const m = /\.([a-z0-9]{1,5})$/i.exec(file.name || ''); if (m) return m[1].toLowerCase();
    const t = file.type || ''; return t.includes('mpeg') ? 'mp3' : t.includes('mp4') || t.includes('aac') ? 'm4a' : t.includes('ogg') ? 'ogg' : t.includes('webm') ? 'webm' : t.includes('wav') ? 'wav' : t.includes('jpeg') ? 'jpg' : t.includes('png') ? 'png' : 'bin';
  }
  function abrirModal(h) { $('modalCaja').innerHTML = h; $('modal').classList.remove('oculto'); }
  function cerrarModal() { $('modal').classList.add('oculto'); $('modalCaja').innerHTML = ''; }
  /**
   * Pregunta de confirmación con el diseño de la app (en vez del aviso del navegador).
   * Si se abre encima de otra ventana, al elegir "No" vuelve a esa ventana.
   */
  function confirmar(texto, op) {
    op = op || {};
    const antes = $('modal').classList.contains('oculto') ? null : $('modalCaja').innerHTML;
    const partes = String(texto).match(/^(¿[^?]*\?)\s*(.*)$/) || [null, texto, ''];
    return new Promise((ok) => {
      abrirModal(`<div class="conf-ic${op.peligro === false ? '' : ' peligro'}" aria-hidden="true">!</div><h3>${esc(partes[1])}</h3>${partes[2] ? `<div class="sub">${esc(partes[2])}</div>` : ''}
        <button class="btn${op.peligro === false ? '' : ' rojo'}" id="cfSi">${esc(op.si || 'Sí, continuar')}</button>
        <button class="btn2" id="cfNo">${esc(op.no || 'No, volver')}</button>`);
      const salir = (v) => { if (!v && antes && op.volver) op.volver(); else cerrarModal(); ok(v); };
      $('cfSi').onclick = () => salir(true);
      $('cfNo').onclick = () => salir(false);
    });
  }
  /** Pedir un texto o un número con el diseño de la app (nunca la ventanita del navegador) */
  function pedirTexto(titulo, valor, op) {
    op = op || {};
    return new Promise((ok) => {
      abrirModal(`<h3>${esc(titulo)}</h3>${op.sub ? `<div class="sub">${esc(op.sub)}</div>` : ''}
        <input id="ptVal" class="pt-campo" type="${op.numero ? 'number' : 'text'}"${op.numero ? ' inputmode="numeric" min="1" step="1"' : ' maxlength="40"'}${op.pista ? ` placeholder="${esc(op.pista)}"` : ''} value="${esc(valor == null ? '' : String(valor))}">
        ${op.rapidos ? `<div class="pt-rap">${op.rapidos.map((v) => `<button class="btn2" data-v="${v}">${v}</button>`).join('')}</div>` : ''}
        <button class="btn" id="ptSi">${esc(op.si || 'Aceptar')}</button><button class="btn2" id="ptNo">Cancelar</button>`);
      const campo = $('ptVal');
      const listo = () => { const v = campo.value.trim(); if (!v || (op.numero && !(parseInt(v, 10) > 0))) { campo.focus(); return; } cerrarModal(); ok(v); };
      $('ptSi').onclick = listo; $('ptNo').onclick = () => { cerrarModal(); ok(null); };
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') listo(); });
      document.querySelectorAll('#modalCaja .pt-rap button').forEach((b) => { b.onclick = () => { campo.value = b.dataset.v; listo(); }; });
      // Con valores rápidos no se abre el teclado: taparía los botones
      if (!op.rapidos) setTimeout(() => { try { campo.focus(); const n = campo.value.length; if (!op.numero) campo.setSelectionRange(n, n); } catch (e) { } }, 60);
    });
  }
  $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && !aprendiendo) cerrarModal(); });

  // ------------------------------------------------------------ pestañas
  $('tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (!conectado) { toast('Primero conecta con la máquina'); return; }
    tab = b.dataset.tab; if (tab === 'sonidos') { paqs = null; sonVista = null; } if (tab === 'musica') { traerRocola(); traerGuardada(); traerDescargas(); }
    setTimeout(barraEnJuego, 0);
    document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('activa', x === b));
    window.scrollTo(0, 0); pintar();
  });
  $('conex').addEventListener('click', () => { if (N) { vistaConexion = vistaConexion || 'wifi'; conectado = false; pintar(); } else if (B.WEB) { try { localStorage.removeItem('blModoDemo'); } catch (e) { } pintar(); marcarConexion(); } else modalConectar(); });

  // Repintado sin parpadeo: solo cambia lo que de verdad cambió (las fotos, el scroll y los campos se quedan quietos)
  let ultimoHtml = '', ultimaVista = '';
  // Versión web: el celular es el CONTROL. Sin máquina no hay nada que controlar, así que primero se conecta a la bolirana
  // (su control lo sirve la propia máquina por WiFi). El modo demostración (pantalla en este navegador) es opcional.
  function modoDemo() { try { return localStorage.getItem('blModoDemo') === '1'; } catch (e) { return false; } }
  try { localStorage.removeItem('blModoNube'); localStorage.removeItem('blNube'); localStorage.removeItem('blNubeEstado'); } catch (e) { }
  /** Demostración: en la web (pantalla del juego en este navegador) o en la app (bolirana simulada dentro del celular) */
  function enDemo() { return B.WEB ? modoDemo() : !!(N && conexion && conexion.tipo === 'demo' && conectado); }
  /** Los campos de valores separados por coma crecen a lo alto: nunca se corta un número */
  function altoListas() { document.querySelectorAll('.lista-ta').forEach((t) => { if (!t.offsetParent) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }); }
  document.addEventListener('input', (e) => { if (e.target.classList && e.target.classList.contains('lista-ta')) altoListas(); });
  document.addEventListener('toggle', () => altoListas(), true);
  function pintar() {
    const m = $('main');
    const webSinMaquina = B.WEB && !modoDemo();
    document.body.classList.toggle('sin-tabs', webSinMaquina);
    const vista = webSinMaquina ? 'conectarWeb' : conectado ? tab : 'conexion';
    const html = webSinMaquina ? vConectarWeb() : conectado ? { juego: vJuego, jugadores: vJugadores, sonidos: vSonidos, liga: vLiga, mas: vMas, musica: vRocola }[tab]() : vConexion();
    if (html === ultimoHtml && vista === ultimaVista) return;
    if (vista !== ultimaVista || !m.firstChild) m.innerHTML = html;
    else { const t = document.createElement('template'); t.innerHTML = html; parchar(m, t.content); }
    ultimoHtml = html; ultimaVista = vista;
    cargarImgs(); altoListas();
    if ($('vtCuenta')) elCuenta();
  }
  function parchar(viejo, nuevo) {
    const a = Array.from(viejo.childNodes), b = Array.from(nuevo.childNodes);
    for (let i = 0; i < b.length; i++) {
      const o = a[i], n = b[i];
      if (!o) { viejo.appendChild(n); continue; }
      if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || (o.nodeType === 1 && o.getAttribute('data-remota') !== n.getAttribute('data-remota') && n.hasAttribute('data-remota') && o.dataset.origen !== n.getAttribute('data-remota') && !fotosListas[n.getAttribute('data-remota')])) { viejo.replaceChild(n, o); continue; }
      if (o.nodeType === 3 || o.nodeType === 8) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; continue; }
      // foto remota ya cargada: se conserva tal cual
      if (o.nodeName === 'IMG' && n.hasAttribute('data-remota') && o.dataset.origen === n.getAttribute('data-remota')) continue;
      for (const at of Array.from(o.attributes)) if (!n.hasAttribute(at.name) && at.name !== 'data-origen' && !(o.nodeName === 'DETAILS' && at.name === 'open')) o.removeAttribute(at.name);
      for (const at of Array.from(n.attributes)) if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value);
      if ((o.nodeName === 'INPUT' || o.nodeName === 'TEXTAREA' || o.nodeName === 'SELECT') && o !== document.activeElement) {
        if (o.type === 'checkbox' || o.type === 'radio') o.checked = n.checked; else if (o.value !== n.getAttribute('value') && n.hasAttribute('value')) o.value = n.getAttribute('value');
        if (o.nodeName === 'SELECT') { parchar(o, n); const s = n.querySelector('option[selected]'); if (s) o.value = s.value; continue; }
      }
      parchar(o, n);
    }
    for (let i = a.length - 1; i >= b.length; i--) viejo.removeChild(a[i]);
  }

  // ============================================================ CONEXIÓN
  function vConexion() {
    const v = vistaConexion;
    let h = `<h1>Conecta tu máquina</h1>
      <div class="seg"><button data-a="vc" data-v="wifi" class="${v === 'wifi' ? 'on' : ''}">WiFi</button><button data-a="vc" data-v="bt" class="${v === 'bt' ? 'on' : ''}">Bluetooth</button><button data-a="vc" data-v="red" class="${v === 'red' ? 'on' : ''}">Red máquina</button></div>`;
    if (v === 'wifi') {
      h += `${encontradas.map((ip) => `<div class="fila"><span class="t">Bolirana<small>${esc(ip)}</small></span><button class="ic on" data-a="conectar" data-t="wifi" data-d="${esc(ip)}" aria-label="Conectar">${IC.play}</button></div>`).join('')}
        <button class="btn" data-a="buscar">Buscar la máquina</button>
        <div class="fila"><input type="text" id="ipManual" inputmode="decimal" placeholder="IP, ej. 192.168.1.50" style="flex:1;border:0;background:none" value="${esc(localStorage.getItem('ip') || '')}"><button class="ic" data-a="ipManual" aria-label="Conectar">${IC.play}</button></div>`;
    } else if (v === 'bt') {
      let lista = []; try { lista = JSON.parse(N.listarBluetooth() || '[]'); } catch (e) { }
      // La bolirana primero: por nombre, y las que se encontraron cerca y no estaban emparejadas
      const esBol = (x) => /bolirana|lanegra/i.test(x.nombre || '');
      const macs = new Set(lista.map((x) => x.mac));
      const cerca = (btBusca.lista || []).filter((x) => !macs.has(x.mac));
      const todos = lista.map((x) => Object.assign({ par: true }, x)).concat(cerca).sort((a, b) => esBol(b) - esBol(a));
      const fila = (d) => `<div class="fila${esBol(d) ? ' on' : ''}"><span class="t">${esc(d.nombre || 'Sin nombre')}<small>${d.par ? 'Emparejado' : 'Cerca'}${esBol(d) ? ' · Bolirana' : ''}</small></span><button class="ic on" data-a="conectar" data-t="bt" data-d="${esc(d.mac)}" aria-label="Conectar">${IC.play}</button></div>`;
      h += `${todos.map(fila).join('')}
        <button class="btn" data-a="buscarBt"${btBusca.buscando ? ' disabled' : ''}>${btBusca.buscando ? 'Buscando la máquina…' : 'Buscar la máquina'}</button>
        <button class="btn2" data-a="ajBt">Ajustes de Bluetooth</button>`;
    } else {
      h += `<button class="btn" data-a="buscar">Buscar la máquina</button>
        ${encontradas.map((ip) => `<div class="fila"><span class="t">Bolirana<small>${esc(ip)}</small></span><button class="ic on" data-a="conectar" data-t="wifi" data-d="${esc(ip)}" aria-label="Conectar">${IC.play}</button></div>`).join('')}`;
    }
    h += `<button class="btn2" data-a="demoApp" style="margin-top:22px">Probar sin máquina (modo demostración)</button>`;
    return h;
  }
  window.__nativoEvento = function (tipo, json) {
    let d = {}; try { d = JSON.parse(json || '{}'); } catch (e) { }
    if (tipo === 'wifi') { encontradas = d.ips || []; if (!encontradas.length) toast('No se encontró la máquina en esta red'); pintar(); }
    if (tipo === 'btBusqueda') {
      btBusca = { buscando: !!d.buscando, lista: d.lista || btBusca.lista, error: d.error || '' };
      if (d.error) toast(d.error, 3500);
      else if (!d.buscando && !btBusca.lista.length) toast('No apareció la máquina. En la máquina: Menú del operador → Bluetooth para el celular', 5000);
      pintar();
    }
    if (tipo === 'conexion') {
      if (d.ok) { conectado = true; conexion = { tipo: d.tipo, nombre: d.nombre }; if (d.tipo === 'wifi') localStorage.setItem('ip', d.nombre); if (d.tipo === 'demo') { tab = 'juego'; document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('activa', x.dataset.tab === 'juego')); } toast(d.tipo === 'demo' ? 'Modo demostración: bolirana simulada en este celular' : 'Conectado por ' + (d.tipo === 'bt' ? 'Bluetooth' : 'WiFi')); recargar(); }
      else { conectado = false; toast(d.error || 'No se pudo conectar', 3500); pintar(); }
      marcarConexion();
    }
    if (tipo === 'actualizacion') {
      actuCel = d;
      if (d.fase === 'disponible') toast('Actualización disponible para el celular: v' + d.version, 3500);
      else if (d.fase === 'al_dia') toast('La app del celular está al día', 2000);
      else if (d.fase === 'error' || d.fase === 'permiso') toast(d.error || 'No se pudo actualizar', 4000);
      else if (d.fase === 'confirmar') toast('Confirma la instalación', 3000);
      if (tab === 'mas') pintar();
    }
    if (tipo === 'aviso' && d.cmd) { cmd(d.cmd); setTimeout(actualizarAviso, 400); }
    if (tipo === 'perdida') { conectado = false; actualizarAviso(); marcarConexion(); toast('Se perdió la conexión con la máquina', 3500); pintar(); }
  };
  function marcarConexion(mal) {
    const c = $('conex'); c.className = 'conex ' + (conectado && !mal && !(B.WEB && !modoDemo()) ? 'ok' : 'mal');
    c.querySelector('span').textContent = conectado && !mal ? (B.WEB ? (modoDemo() ? 'Demostración' : 'Sin conectar') : conexion.tipo === 'demo' ? 'Demostración' : conexion.tipo === 'bt' ? 'Bluetooth' : 'WiFi') : 'Sin conexión';
  }

  // ------------------------------------------------------------ conectar el celular a la bolirana
  function ipGuardada() { try { return localStorage.getItem('blIpMaquina') || ''; } catch (e) { return ''; } }
  function seccionConexion() {
    if (N && enDemo()) return `<div class="card conecta on"><span class="lb2">Modo demostración</span><span class="t">Una bolirana simulada corre dentro de este celular: su pantalla se ve arriba. Para tirar bolas usa el <b style="color:var(--tx)">tablero de prueba</b> de la pestaña Juego.</span><button class="btn2" data-a="demoPantalla">Pantalla del juego: grande o pequeña</button><button class="btn" data-a="desconectar">Salir y conectar una bolirana de verdad</button></div>`;
    if (N) return `<div class="card conecta"><span class="lb2">Conexión</span><span class="t">${conectado ? 'Conectado por ' + (conexion.tipo === 'bt' ? 'Bluetooth' : 'WiFi') + (conexion.nombre ? ' · ' + esc(conexion.nombre) : '') : 'Sin conexión'}</span><button class="btn2" data-a="desconectar">Cambiar de máquina o de conexión</button></div>`;
    if (B.WEB) return `<div class="card conecta on"><span class="lb2">Modo demostración</span><button class="btn" data-a="salirDemo">Conectar a la bolirana</button></div>`;
    return `<div class="card conecta"><span class="lb2">Conexión</span><span class="t">Conectado a la bolirana en <b>${esc(location.host)}</b></span><button class="btn2" data-a="conectarMaquina">Cómo dejarlo como app en el celular</button></div>`;
  }
  function vConectarWeb() {
    const ip = ipGuardada();
    const icQR = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3M21 14v.01M14 21h.01M17.5 21H21v-3.5"/></svg>';
    return `<div class="cw"><div class="cw-cab"><img src="${B.RAIZ}/img/logo-rana-96.png" alt="" class="cw-logo"><div><h1>Control de la bolirana</h1>
</div></div>
      ${ip ? `<button class="btn" data-a="abrirMaquina" data-ip="${esc(ip)}">Abrir el control · ${esc(ip)}</button>` : ''}
      <div class="card conecta"><span class="lb2">${ip ? 'Otra bolirana' : 'Conectar'}</span>
        <button class="cw-qr" data-a="escanearQR"><span class="cw-qr-ic">${icQR}</span><span class="cw-qr-tx"><b>Escanear el código QR</b><small>Está en la pantalla de inicio de la bolirana</small></span><span class="cw-qr-fl" aria-hidden="true">›</span></button>
        <div class="cw-o"><span>o escribe la dirección</span></div>
        <div class="cw-ip"><span>http://</span><input type="text" id="cwIp" inputmode="decimal" autocomplete="off" placeholder="192.168.1.20" value="${esc(ip)}"><span>:8080</span></div>
        <div class="ayuda" id="cwErr" style="color:var(--ac);min-height:0;margin:0"></div>
        <button class="btn" data-a="abrirMaquinaIp">Conectar</button></div>
      <button class="btn2" data-a="modoDemo">Probar sin máquina (modo demostración)</button></div>`;
  }
  /** Lector de QR con la cámara (la página web es https, así que el iPhone sí deja usar la cámara) */
  function escanearQR() {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return toast('Este navegador no puede usar la cámara: usa la app Cámara del iPhone', 4000);
    abrirModal(`<h3>Escanear el código QR</h3><div class="sub">Apunta al código de la pantalla de inicio de la bolirana</div>
      <div class="qrvisor"><video id="qrVideo" playsinline muted></video><span class="qrmarco"></span></div>
      <div class="ayuda" id="qrMsg" style="text-align:center">Cargando la cámara…</div>
      <button class="btn2" id="qrCancel">Cancelar</button>`);
    let flujo = null, vivo = true, lienzo = document.createElement('canvas'), cx = lienzo.getContext('2d', { willReadFrequently: true });
    const parar = () => { vivo = false; if (flujo) flujo.getTracks().forEach((t) => t.stop()); };
    $('qrCancel').onclick = () => { parar(); cerrarModal(); };
    const cargarLib = () => window.jsQR ? Promise.resolve() : new Promise((ok, mal) => { const sc = document.createElement('script'); sc.src = B.RAIZ + '/comun/jsQR.js'; sc.onload = ok; sc.onerror = mal; document.head.appendChild(sc); });
    Promise.all([cargarLib(), navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })]).then(([, f]) => {
      if (!vivo) { f.getTracks().forEach((t) => t.stop()); return; }
      flujo = f; const v = $('qrVideo'); v.srcObject = f; v.play().catch(() => { });
      $('qrMsg').textContent = 'Buscando el código…';
      const leer = () => {
        if (!vivo) return;
        if (v.readyState >= 2 && v.videoWidth) {
          const w = 480, h = Math.round(v.videoHeight * w / v.videoWidth); lienzo.width = w; lienzo.height = h;
          cx.drawImage(v, 0, 0, w, h);
          const r = window.jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
          if (r && r.data) {
            const m = /^https?:\/\/(\d{1,3}(?:\.\d{1,3}){3})(?::(\d+))?\//.exec(r.data);
            if (m) { parar(); $('qrMsg').textContent = 'Bolirana encontrada: ' + m[1]; try { navigator.vibrate && navigator.vibrate(30); } catch (e) { } setTimeout(() => irAMaquina(m[1] + (m[2] ? ':' + m[2] : '')), 300); return; }
            $('qrMsg').textContent = 'Ese código no es el de la bolirana';
          }
        }
        requestAnimationFrame(leer);
      };
      leer();
    }).catch(() => { $('qrMsg').textContent = 'Permite la cámara para escanear, o escribe la dirección.'; });
  }
  /*
   * Llevar a la máquina las voces hechas en la demostración. La demostración vive en este navegador y la máquina
   * guarda lo suyo: son direcciones distintas y no pueden leerse entre sí. Se abre el panel de la máquina desde aquí
   * y las dos ventanas se pasan los audios directamente (solo entre ellas, sin internet).
   */
  function llevarVoces(url, p) {
    const w = window.open(url + '#recibir', '_blank'), origen = new URL(url).origin;
    let hablo = false;
    abrirModal(`<h3>Llevando tus voces</h3><div class="sub" id="lvMsg">Abriendo la bolirana…</div><button class="btn2" id="lvFin">Cerrar</button>`);
    const msg = (t) => { const m = $('lvMsg'); if (m) m.textContent = t; };
    const oir = async (e) => {
      if (e.origin !== origen || !e.data || e.source !== w) return;
      if (e.data.bl === 'listo' && !hablo) {
        hablo = true; msg('Acepta en la ventana de la bolirana');
        const aj = cfg.ajustes;
        w.postMessage({ bl: 'oferta', n: nSon(p), voz: aj.vozClave ? { vozClave: aj.vozClave, vozId: aj.vozId || '', vozNombre: aj.vozNombre || '' } : null }, origen);
      }
      if (e.data.bl === 'enviar') {
        const L = Object.keys(p.sonidos || {});
        for (let i = 0; i < L.length; i++) {
          msg('Enviando ' + (i + 1) + ' de ' + L.length);
          try { const u = B.urlPaquete(p, L[i]); const datos = await (await fetch(u)).arrayBuffer(); w.postMessage({ bl: 'audio', slot: L[i], ext: (/\.([a-z0-9]+)(\?|$)/i.exec(u) || [])[1] || 'mp3', datos, i: i + 1, de: L.length }, origen, [datos]); } catch (er) { }
        }
        w.postMessage({ bl: 'fin' }, origen);
      }
      if (e.data.bl === 'hecho') { msg('Listo: ' + e.data.n + ' de ' + nSon(p) + ' guardadas en la máquina'); window.removeEventListener('message', oir); }
    };
    window.addEventListener('message', oir);
    $('lvFin').onclick = () => { window.removeEventListener('message', oir); cerrarModal(); };
    // Si el navegador no deja que las dos ventanas hablen, queda el archivo: se exporta aquí y se importa allá
    setTimeout(() => { if (!hablo && $('lvMsg')) { msg('Este navegador no dejó pasarlas directo. Guarda el archivo y, ya en la bolirana, tócalo en Sonidos → Importar'); const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Guardar archivo'; b.onclick = () => exportarPaquete(p.id); $('lvFin').before(b); } }, 12000);
  }
  /** Lado de la máquina: recibe las voces, pregunta y las guarda sin borrar las que ya había */
  function recibirVoces() {
    if (B.WEB || N || location.hash !== '#recibir' || !window.opener) return;
    try { history.replaceState(null, '', location.pathname); } catch (e) { }
    const deDonde = /^https:\/\/[a-z0-9-]+\.github\.io$|^http:\/\/localhost(:\d+)?$/;
    let origen = '', cola = Promise.resolve(), bien = 0, voz = null, acepto = false;
    window.addEventListener('message', (e) => {
      if (e.source !== window.opener || !deDonde.test(e.origin) || !e.data) return;
      const d = e.data; origen = e.origin;
      if (d.bl === 'oferta') {
        const n = Number(d.n) || 0; voz = d.voz && typeof d.voz.vozClave === 'string' ? d.voz : null;
        abrirModal(`<h3>Traer las voces</h3><div class="sub">${n === 1 ? '1 voz' : n + ' voces'} de la demostración</div><button class="btn" id="rvSi">Guardar en la máquina</button><button class="btn2" id="rvNo">Cancelar</button>`);
        $('rvNo').onclick = cerrarModal;
        $('rvSi').onclick = async () => {
          acepto = true; $('rvSi').disabled = true; $('rvSi').textContent = 'Guardando…';
          try {
            cfg = await api.config(); await cargarPaquetes();
            if (voz && !cfg.ajustes.vozClave) { Object.assign(cfg.ajustes, { vozClave: voz.vozClave, vozId: String(voz.vozId || ''), vozNombre: String(voz.vozNombre || '') }); }
            await asegurarPropio(); await guardar(true);
            window.opener.postMessage({ bl: 'enviar' }, origen);
          } catch (er) { cerrarModal(); toast('No se pudo guardar en la máquina'); }
        };
      } else if (acepto && d.bl === 'audio' && /^[a-z0-9_]{1,60}$/.test(d.slot) && /^[a-z0-9]{1,5}$/.test(d.ext)) {
        cola = cola.then(async () => { try { const p = paqPropio() || await asegurarPropio(); await api.subirAPaquete(p.id, d.slot, new Blob([d.datos]), d.ext); bien++; const b = $('rvSi'); if (b) b.textContent = 'Guardando ' + d.i + ' de ' + d.de; } catch (er) { } });
      } else if (acepto && d.bl === 'fin') {
        cola = cola.then(async () => { await cargarPaquetes(); await recargar(); cerrarModal(); toast(bien + (bien === 1 ? ' voz guardada' : ' voces guardadas') + ' en la máquina', 3500); window.opener.postMessage({ bl: 'hecho', n: bien }, origen); });
      }
    });
    window.opener.postMessage({ bl: 'listo' }, '*');
  }
  async function irAMaquina(texto, err) {
    const v = String(texto || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const m = /^(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{2,5}))?$/.exec(v);
    if (!m || m[1].split('.').some((n) => Number(n) > 255)) { if (err) err.textContent = 'Escribe la dirección tal como sale en la pantalla, por ejemplo 192.168.42.20'; return; }
    try { localStorage.setItem('blIpMaquina', m[1]); } catch (e) { }
    const url = B.urlPanelMaquina(m[1], m[2] || 8080);
    if (B.WEB) {
      if (!paqs) await cargarPaquetes();
      const p = paqPropio();
      if (p && nSon(p)) {
        abrirModal(`<h3>Tienes ${nSon(p) === 1 ? '1 voz' : nSon(p) + ' voces'} en la demostración</h3>
          <button class="btn" id="lvSi">Llevarlas a la máquina</button><button class="btn2" id="lvSolo">Solo conectar</button><button class="btn2" id="lvNo">Cancelar</button>`);
        $('lvSi').onclick = () => llevarVoces(url, p);
        $('lvSolo').onclick = () => { cerrarModal(); location.href = url; };
        $('lvNo').onclick = cerrarModal;
        return;
      }
    }
    // Desde el ícono de esta página, el iPhone abre la bolirana en una ventana de navegador (es otra dirección).
    // El control queda como app si se agrega a inicio el de la bolirana misma.
    if (esIOS() && enPantallaCompleta()) {
      abrirModal(`<h3>Abrir la bolirana</h3>
        <button class="btn" id="iraMaq">Abrir la bolirana</button><button class="btn2" id="iraNo">Cancelar</button>`);
      $('iraMaq').onclick = () => { cerrarModal(); location.href = url; };
      $('iraNo').onclick = cerrarModal;
      return;
    }
    location.href = url;
  }
  function esIOS() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function enPantallaCompleta() { return navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
  /** En el control servido por la bolirana, abierto en Safari: invitar a agregarlo a inicio para que sea app */
  function avisoInstalar() {
    return '';
    if (N || B.WEB || !esIOS() || enPantallaCompleta()) return '';
    try { if (localStorage.getItem('blAvisoInstalar') === '0') return ''; } catch (e) { }
    return `<div class="card instalar"><b>Tenlo como app</b><span>Toca <b>Compartir</b> <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M5 11v9h14v-9"/></svg> y luego <b>Agregar a inicio</b>. Ese ícono abre este control directo y sin barras del navegador.</span><button class="x" data-a="cerrarInstalar" aria-label="Cerrar">×</button></div>`;
  }
  function modalConectar() {
    if (!B.WEB) {
      return abrirModal(`<h3>Control de la bolirana</h3><div class="sub">${esc(location.host)}</div>
        <button class="btn2" id="cnxCerrar">Listo</button>`), $('cnxCerrar').onclick = cerrarModal;
    }
    abrirModal(`<h3>Conectar el celular a la bolirana</h3>
      <div style="display:flex;align-items:center;gap:8px;margin:6px 0 4px"><span class="ayuda" style="margin:0">http://</span><input type="text" id="cnxIp" inputmode="decimal" autocomplete="off" placeholder="192.168.1.20" value="${esc(ipGuardada())}" style="flex:1"><span class="ayuda" style="margin:0">:8080</span></div>
      <div class="ayuda" id="cnxErr" style="color:var(--ac);min-height:18px"></div>
      <button class="btn" id="cnxAbrir">Abrir el control de la bolirana</button>
      <button class="btn2" id="cnxCerrar">Cerrar</button>`);
    $('cnxCerrar').onclick = cerrarModal;
    $('cnxIp').oninput = () => { $('cnxErr').textContent = ''; };
    $('cnxAbrir').onclick = () => irAMaquina($('cnxIp').value, $('cnxErr'));
  }

  // ============================================================ JUEGO
  const TIPOS = [['normal', 'Normal'], ['profesional', 'Profesional'], ['campeonato', 'Campeonato'], ['loteria', 'Lotería'], ['liga', 'Liga'], ['torneo', 'Torneo'], ['desafio', 'Desafío']];
  const DESAFIOS = [['rana3', 'Atina la rana', '3 tiros: gana quien atine más ranas', 'ranas'], ['alto5', 'El más alto', '5 tiros: gana quien sume más puntos', 'puntos'], ['reloj60', 'Contra reloj', '60 segundos para sumar todo lo que pueda', 'puntos']];
  /** Modo demostración: no hay tablero de verdad, así que las bolas se tiran desde aquí */
  function tableroDemo(st) {
    if (!enDemo() || !cfg) return '';
    if (B.WEB && !pantallaAbierta()) return '';
    const jugando = (st.pantalla === 'partida' && st.fase === 'jugando' && !st.capa) || (st.pantalla === 'desafio' && !st.capa);
    const huecos = cfg.tablero.slice().sort((a, b) => b.valor - a.valor);
    return `<div class="card demo-tab"><span class="lb2">Tablero de prueba · demostración</span>
      ${jugando ? `<div class="demo-huecos">${huecos.map((h) => `<button class="btn2" data-a="bolaDemo" data-id="${esc(h.id)}">${esc(h.nombre)}<small>${h.tipo === 'ruleta' ? 'Ruleta' : fmt(h.valor)}</small></button>`).join('')}</div>
      <button class="btn2" data-a="botonDemo" data-v="FIN">Bola perdida</button>` : '<span class="t">Los huecos aparecen cuando haya una partida en juego.</span>'}
      <div class="demo-bt"><button class="btn2" data-a="botonDemo" data-v="A">Cambiar</button><button class="btn" data-a="botonDemo" data-v="B">Aceptar</button></div></div>`;
  }
  function vJuego() {
    return avisoInstalar() + vMusica() + vJuego1();
  }
  // ------------------------------------------------------------ música que suena detrás en la máquina (Spotify u otra app)
  const SV = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const NOTA = SV('<circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M9 18V5l12-2v13"/>');
  const musicaDespues = () => { try { return localStorage.getItem('blMusicaNo') === '1'; } catch (e) { return false; } };
  function vMusica() {
    const m = conectado && estado && estado.musica; if (!m) return '';
    // Android exige que el dueño lo permita una vez: hasta entonces el botón está a la vista
    if (!m.permiso && !m.local) return m.sinPantalla || musicaDespues() ? '' : `<div class="card musica"><span class="mu-c">${NOTA}</span><span class="mu-t"><b>Música de Spotify</b><small>Falta activarla</small></span><button class="vt-usar" data-a="musica" data-v="permiso">Activar</button><button class="ic" data-a="musicaDespues" aria-label="Ahora no">${SV('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>`;
    if (!m.titulo) return '';
    return `<div class="card musica${m.local ? ' mz-g' : ''}"${m.local ? ' title="Suena desde la máquina, sin internet"' : ''}><span class="mu-c">${/^data:image\//.test(m.cara || '') ? `<img src="${esc(m.cara)}" alt="">` : NOTA}</span>
      <span class="mu-t"><b>${esc(m.titulo)}</b>${m.artista ? `<small>${esc(m.artista)}</small>` : ''}</span>
      <button class="ic" data-a="musica" data-v="anterior" aria-label="Canción anterior">${SV('<path d="M19 20 9 12l10-8zM5 19V5"/>')}</button>
      <button class="ic on" data-a="musica" data-v="${m.suena ? 'pausa' : 'play'}" aria-label="${m.suena ? 'Pausar' : 'Reproducir'}">${m.suena ? SV('<path d="M8 5v14M16 5v14"/>') : SV('<path d="M7 4l13 8-13 8z"/>')}</button>
      <button class="ic" data-a="musica" data-v="siguiente" aria-label="Canción siguiente">${SV('<path d="m5 4 10 8-10 8zM19 5v14"/>')}</button></div>`;
  }
  // ------------------------------------------------------------ pestaña Música: el celular pide, la máquina busca y se lo ordena a Spotify
  // (o, si la canción está guardada en la máquina, suena el archivo: sin internet). DMusic la baja.
  const IM = { baja: SV('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'), basura: SV('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'), alerta: SV('<path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/>'), lupa: SV('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'), play: SV('<path d="M7 4l13 8-13 8z"/>'), cola: SV('<path d="M4 6h16M4 12h10M4 18h7M17 13v8M13 17h8"/>'), mas: SV('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>'), x: SV('<path d="M6 6l12 12M18 6L6 18"/>'), sube: SV('<path d="M6 15l6-6 6 6"/>'), suma: SV('<path d="M12 5v14M5 12h14"/>'), listo: SV('<path d="M5 13l5 5 9-11"/>'), atras: SV('<path d="M15 5l-7 7 7 7"/>') };
  let mzVista = 'buscar', mzQ = '', mzRes = null, mzBuscando = false, mzError = '', mzT = 0, mzN = 0, roc = null, rocV = -1, mzLista = '', mzDestino = '', mzFallo = '';
  // Música guardada en la máquina y descargas de DMusic
  let gu = null, guV = -1, gq = '', dmus = null, dmV = -1, dmTraeT = 0, dmEspera = 0, mzFirma = '';
  /** La misma clave que usa la máquina: título y artista sin tildes, signos, paréntesis ni lo que va después de " - " */
  const simple = (s) => { s = String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const r = s.replace(/[(\[].*?[)\]]/g, ' ').replace(/ - .*$/, ' ').replace(/[^a-z0-9ñ]+/g, ' ').trim(); return r || s.replace(/[^\p{L}0-9]+/gu, ' ').trim(); };
  const clave = (c) => simple(c.t) + '|' + simple(c.a);
  function guardadaDe(c) {
    if (!gu || !c) return null;
    const k = clave(c), [t, a] = k.split('|');
    return gu.canciones.find((x) => clave(x) === k) || gu.canciones.find((x) => { const [t2, a2] = clave(x).split('|'); return t2 === t && (!a || !a2); }) || null;
  }
  const bajadaDe = (c) => { if (!dmus || !c) return null; const k = clave(c); return dmus.trabajos.find((x) => clave(x) === k) || null; };
  async function traerGuardada() { try { const r = await api.get('/api/musica/guardada'); if (r && r.canciones) { gu = r; guV = r.version; if (tab === 'musica') pintar(); } } catch (e) { } }
  // Solo cambió el avance: se actualizan los anillos y textos en su sitio, sin volver a pintar (un toque a mitad de un repintado se pierde)
  const dmFirma = (d) => d ? d.trabajos.map((x) => x.id + x.estado).join() : '';
  async function traerDescargas() {
    try {
      const r = await api.get('/api/musica/descargas'); if (!r || !r.trabajos) return;
      const igual = dmFirma(r) === dmFirma(dmus); dmus = r; dmV = r.version;
      if (tab !== 'musica') return;
      if (!igual) { if ($('modal').classList.contains('oculto')) pintar(); return; }
      r.trabajos.forEach((x) => document.querySelectorAll(`[data-dm="${x.id}"]`).forEach((e) => {
        if (e.classList.contains('dmb')) { const c = e.querySelector('.dmr:not(.gira) .p'); if (c) { c.setAttribute('stroke-dasharray', anillo(x) + ' 100'); c.parentNode.classList.toggle('quieto', x.estado === 'espera' || !anillo(x)); } const n = e.querySelector('span'); if (n) n.textContent = x.pct; }
        else { const t = e.querySelector('.mz-t small'); if (t) t.textContent = estadoBajada(x); }
      }));
    } catch (e) { }
  }
  /** DMusic: la máquina baja la(s) canción(es) para que suene(n) sin internet */
  async function bajar(cs, dicho) {
    let r = null;
    try { r = await api.post('/api/musica/bajar', cs.length === 1 ? { cancion: cs[0] } : { canciones: cs }); } catch (e) { toast('Sin conexión con la máquina'); return; }
    if (!r || !r.ok) { toast((r && r.error) || 'No se pudo', 3000); return; }
    dmus = r; dmV = r.version;
    toast(r.nuevas ? (dicho || (r.nuevas === 1 ? 'Bajando a la máquina' : 'Bajando ' + cuantas(r.nuevas) + ' a la máquina')) : r.ya ? (cs.length === 1 ? 'Ya está guardada en la máquina' : 'Ya estaban todas guardadas') : 'Ya se está bajando', 2600);
    if (tab === 'musica') pintar();
  }
  async function dmAccion(op, id) {
    let r = null;
    try { r = await api.post('/api/musica/descargas', { op, id }); } catch (e) { toast('Sin conexión con la máquina'); return; }
    if (!r || !r.ok) { toast((r && r.error) || 'No se pudo', 2600); return; }
    dmus = r; dmV = r.version; pintar();
  }
  const pesoMB = (b) => b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(0, Math.round(b / 1e6)) + ' MB';
  const dmActivas = () => (dmus ? dmus.trabajos.filter((x) => !['lista', 'fallo', 'cancelada'].includes(x.estado)) : []);
  const anillo = (x) => x.estado === 'bajando' ? x.pct : x.estado === 'preparando' ? Math.max(4, x.pct) : x.estado === 'guardando' ? 100 : 0;
  // Anillo de avance dibujado en SVG (un círculo completo dentro del botón: nunca se corta). Sin porcentaje todavía: gira
  const centroAnillo = (x) => { const gira = x.estado === 'buscando' || x.estado === 'preparando' && x.pct <= 2, p = gira ? 28 : anillo(x);
    return `<svg class="dmr${gira ? ' gira' : ''}${x.estado === 'espera' || !p ? ' quieto' : ''}" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15"/><circle class="p" cx="18" cy="18" r="15" pathLength="100" stroke-dasharray="${p} 100"/></svg>${x.estado === 'bajando' ? `<span>${x.pct}</span>` : ''}`; };
  /** El botón de bajar una canción: guardada (✓), bajando (anillo con %), falló (!) o para bajar */
  const hayDM = () => !!(estado && estado.guardada != null);   // una máquina sin actualizar no trae DMusic
  function botonBajar(c, l, i) {
    if (!hayDM()) return '';
    if (guardadaDe(c)) return `<button class="ic dmb ok" data-a="mzGuardadaYa" data-l="${l}" data-i="${i}" aria-label="Guardada en la máquina">${IM.listo}</button>`;
    const b = bajadaDe(c);
    if (b && b.estado === 'fallo') return `<button class="ic dmb mal" data-a="mzBajar" data-l="${l}" data-i="${i}" aria-label="No se pudo bajar: tocar para reintentar">${IM.alerta}</button>`;
    if (b && !['lista', 'cancelada'].includes(b.estado)) return `<button class="ic dmb va" data-a="mzVerBajadas" data-dm="${esc(b.id)}" aria-label="${b.estado === 'espera' ? 'En fila para bajar' : 'Bajando'}">${centroAnillo(b)}</button>`;
    return `<button class="ic dmb" data-a="mzBajar" data-l="${l}" data-i="${i}" aria-label="Guardar en la máquina (suena sin internet)">${IM.baja}</button>`;
  }
  const estadoBajada = (x) => x.estado === 'espera' ? 'En fila' : x.estado === 'buscando' ? 'Buscando la mejor versión' : x.estado === 'preparando' ? 'Preparando el audio' + (x.pct > 2 ? ' · ' + x.pct + '%' : '') + (x.via === 'respaldo' ? ' (respaldo' + (x.error ? ', ' + corto(x.error, 60) : '') + ')' : '')
    : x.estado === 'bajando' ? 'Bajando · ' + (x.total ? pesoMB(x.recibido) + ' de ' + pesoMB(x.total) : x.pct + '%') : x.estado === 'guardando' ? 'Guardando' : x.estado === 'lista' ? 'Guardada' + (x.via === 'respaldo' ? ' (respaldo)' : '') : x.estado === 'cancelada' ? 'Cancelada' : 'No se pudo: ' + (x.error || '');
  function vBajadas() {
    if (!dmus || !dmus.trabajos.length) return '';
    const act = dmActivas().length, fin = dmus.trabajos.length - act;
    return `<h2 class="mz-h2">Bajando a la máquina${act ? ' · ' + act : ''}</h2><div class="dm-l">${dmus.trabajos.slice().reverse().map((x) => `<div class="mz-f dm-f" data-e="${x.estado}" data-dm="${esc(x.id)}"><span class="mz-q">${mzCara(x)}<span class="mz-t"><b>${esc(x.t)}</b><small>${esc(estadoBajada(x))}</small></span></span>
      ${x.estado === 'fallo' || x.estado === 'cancelada' ? `<button class="ic" data-a="dmReintentar" data-id="${esc(x.id)}" aria-label="Reintentar">${SV('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>')}</button>` : ''}
      ${x.estado === 'lista' ? `<span class="ic dmb ok" aria-hidden="true">${IM.listo}</span>` : x.estado === 'fallo' || x.estado === 'cancelada' ? '' : `<span class="ic dmb va" data-dm="${esc(x.id)}" aria-hidden="true">${centroAnillo(x)}</span><button class="ic" data-a="dmCancelar" data-id="${esc(x.id)}" aria-label="Cancelar">${IM.x}</button>`}</div>`).join('')}</div>
      ${fin ? `<button class="btn2" data-a="dmLimpiar" style="margin:10px 0 4px">Quitar las terminadas</button>` : ''}`;
  }
  function vGuardada() {
    if (!gu) return mzVacio('Abriendo la música de la máquina');
    const q = simple(gq), l = gu.canciones.filter((c) => !q || simple(c.t + ' ' + c.a + ' ' + (c.al || '')).includes(q));
    return `${vBajadas()}
      <div class="card mz-esp"><span><b>${cuantas(gu.canciones.length)}</b><small>Ocupan ${pesoMB(gu.usa || 0)} · quedan ${pesoMB(gu.libre || 0)}</small></span></div>
      ${gu.canciones.length ? `<div class="mz-b">${IM.lupa}<input id="mzGuCampo" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="100" placeholder="Buscar en la máquina" aria-label="Buscar en la máquina" value="${esc(gq)}">${gq ? `<button data-a="mzGuLimpiar" aria-label="Borrar">${IM.x}</button>` : ''}</div>`
        + (l.length ? `<div class="mz-r">${l.slice(0, 300).map((c, i) => mzFila(c, 'gu', i, mzIc('mzCola', 'gu', i, IM.cola, 'Agregar a la cola') + mzIc('mzBorrarGu', 'gu', i, IM.basura, 'Borrar de la máquina'), 'mzSonar')).join('')}</div>` : mzVacio('No se encontró'))
        : mzVacio('Aún no hay música guardada', `En Buscar, toca ${IM.baja} junto a una canción`)}`;
  }
  const mzL = (id) => ((roc && roc.listas) || []).find((l) => l.id === id);
  /** Los nombres larguísimos (popurrís) se cortan en una palabra completa */
  const corto = (t) => { t = String(t || ''); if (t.length <= 42) return t; const i = t.lastIndexOf(' ', 42); return t.slice(0, i > 20 ? i : 42).replace(/[\s/:,([-]+$/, '') + '…'; };
  const cuantas = (n) => n === 1 ? '1 canción' : n + ' canciones';
  const mzSinCara = new Set();   // carátulas que no cargaron: se queda la nota musical
  const mzCara = (c) => `<span class="mz-c">${NOTA}${c && c.c && !mzSinCara.has(c.c) ? `<img src="${esc(c.c)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`;
  document.addEventListener('error', (e) => { const i = e.target; if (i && i.nodeName === 'IMG' && i.closest('.mz-c')) { mzSinCara.add(i.getAttribute('src')); i.remove(); } }, true);
  async function traerRocola() {
    try { const r = await api.get('/api/musica/datos'); if (r && r.cola) { roc = r; rocV = r.version; if (tab === 'musica') pintar(); } } catch (e) { }
  }
  /** Manda una orden de música; la máquina responde cómo quedaron la cola y las playlists */
  async function mz(op, d, dicho) {
    let r = null;
    try { r = await api.post('/api/musica/datos', Object.assign({ op }, d || {})); } catch (e) { toast('Sin conexión con la máquina'); return false; }
    if (!r || !r.ok) { toast((r && r.error) || 'No se pudo', 2600); traerRocola(); return false; }
    roc = r; rocV = r.version;
    if (dicho) toast(dicho, 2200);
    if (tab === 'musica') pintar();
    return true;
  }
  function buscarMusica(ya) {
    clearTimeout(mzT);
    const q = mzQ.trim();
    if (q.length < 2) { mzN++; mzRes = null; mzBuscando = false; mzError = ''; pintar(); return; }
    mzT = setTimeout(async () => {
      const n = ++mzN; mzBuscando = true; mzError = ''; if (tab === 'musica') pintar();
      let r = null;
      try { r = await api.get('/api/musica/buscar?q=' + encodeURIComponent(q)); } catch (e) { }
      if (n !== mzN) return;   // ya se escribió otra cosa
      mzBuscando = false; mzRes = (r && r.canciones) || []; mzError = r ? r.error || '' : 'Sin conexión con la máquina';
      const m = (estado && estado.musica) || {};
      mzSin = false; mzClave = '';
      mzRevisa = !!(r && !r.error && m.permiso && !m.faltaVolver && !/spotify[.:]/.test(q));
      if (tab === 'musica') pintar();
      if (!mzRevisa) return;
      // Terminó de escribir: la máquina mira esa búsqueda en Spotify y ahí se sabe el color de cada una
      if (!ya) await new Promise((s) => setTimeout(s, 900));
      if (n !== mzN) return;
      let s = null;
      try { s = await api.get('/api/musica/enspotify?q=' + encodeURIComponent(q)); } catch (e) { }
      if (n !== mzN) return;
      if (s && s.canciones && s.canciones.length && !s.sinRevisar) { mzRes = s.canciones; mzClave = s.clave || ''; mzRevisa = mzRes.some((c) => c.e === 2); mzAlDia(); }
      else { mzRevisa = false; mzSin = true; }
      if (tab === 'musica') pintar();
    }, ya ? 0 : 500);
  }
  let mzSin = false, mzClave = '';   // Spotify no contestó; y la búsqueda que la máquina está revisando
  /** La máquina va avisando de cada una si está en Spotify o no */
  function mzAlDia() {
    const m = (estado && estado.musica) || {};
    if (!mzRes) return;
    for (const x of m.vistas || []) for (const c of mzRes) if (c.e === 2 && c.t === x.t && c.a === x.a && x.e) c.e = x.e;
    if (mzClave && mzRevisa && (m.hecha === mzClave || !mzRes.some((c) => c.e === 2))) { mzRevisa = false; mzSin = mzRes.some((c) => c.e === 2); }
  }
  let mzRevisa = false;
  const guLista = () => { const q = simple(gq); return gu ? gu.canciones.filter((c) => !q || simple(c.t + ' ' + c.a + ' ' + (c.al || '')).includes(q)) : []; };
  const mzCancion = (d) => (d.l === 'cola' ? roc && roc.cola : d.l === 'lista' ? (mzL(mzLista) || {}).canciones : d.l === 'gu' ? guLista() : mzRes || [])[d.i];
  const mzFila = (c, l, i, botones, a) => `<div class="mz-f${l !== 'gu' && guardadaDe(c) ? ' mz-g' : ''}"><button class="mz-q" data-a="${a}" data-l="${l}" data-i="${i}">${mzCara(c)}<span class="mz-t"><b>${esc(c.t)}</b><small>${esc(c.a)}</small></span></button>${botones}</div>`;
  // En la búsqueda: verde está en Spotify; rojo, se buscó una por una y no está (no se puede poner). Las guardadas suenan siempre
  const MZ_E = { '1': ['si', 'En Spotify'], '-1': ['no', 'Disponible solo para descargar'] };
  function mzFilaBusca(c, i, botones, a) {
    const e = MZ_E[c.e] || (mzRevisa ? ['nose', 'Revisando'] : null);
    if (guardadaDe(c) || !e) return mzFila(c, 'busca', i, botones, a);
    const no = e[0] === 'no', q = `${mzCara(c)}<span class="mz-t"><b>${esc(c.t)}</b><small>${esc(c.a)}</small><small class="mz-e">${e[1]}</small></span>`;
    return `<div class="mz-f mz-x mz-${e[0]}">${no ? `<div class="mz-q">${q}</div>` : `<button class="mz-q" data-a="${a}" data-l="busca" data-i="${i}">${q}</button>`}${botones}</div>`;
  }
  const mzIc = (a, l, i, ic, nombre, on) => `<button class="ic${on ? ' on' : ''}" data-a="${a}" data-l="${l}" data-i="${i}" aria-label="${nombre}">${ic}</button>`;
  const mzVacio = (t, s) => `<div class="mz-v">${NOTA}<b>${t}</b>${s ? `<br>${s}` : ''}</div>`;
  function vRocola() {
    const m = estado && estado.musica;
    if (!m || estado.rocola == null) return `<h1>Música</h1>${mzVacio(estado && estado.musica ? 'Falta actualizar la máquina' : 'La música suena en la bolirana', estado && estado.musica ? 'En Más, Actualizaciones' : 'Conéctate a ella para manejarla desde aquí')}`;
    const ahora = !m.permiso && !m.sinPantalla
      ? `<div class="card musica"><span class="mu-c">${NOTA}</span><span class="mu-t"><b>Música de Spotify</b><small>Falta activarla</small></span><button class="vt-usar" data-a="musica" data-v="permiso">Activar</button></div>`
      : m.titulo ? vMusica() : `<div class="card musica"><span class="mu-c">${NOTA}</span><span class="mu-t"><b>Nada sonando</b><small>Busca una canción</small></span></div>`;
    const nc = roc ? roc.cola.length : 0, act = dmActivas().length;
    // Se permite una sola vez: sin esto la máquina no puede volver al juego después de abrir la canción en Spotify
    const volver = m.faltaVolver ? `<div class="card musica"><span class="mu-c">${NOTA}</span><span class="mu-t"><b>Poner canciones</b><small>Falta un permiso</small></span><button class="vt-usar" data-a="musica" data-v="volver">Activar</button></div>` : '';
    return `<h1 class="mz-h">Música</h1>${ahora}${volver}${m.fallo && !m.faltaVolver ? `<div class="mz-av">${IM.alerta}<span>${esc(m.fallo)}</span><button class="vt-usar" data-a="mzDetalle">Detalle</button></div>` : ''}
      <div class="seg mz-seg">${[['buscar', 'Buscar'], ['cola', nc ? 'Cola · ' + nc : 'Cola'], ['listas', 'Playlists']].concat(hayDM() ? [['guardada', act ? `Guardada<i class="dm-pt">${act}</i>` : 'Guardada']] : []).map((x) => `<button class="${mzVista === x[0] ? 'on' : ''}" data-a="mzVista" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>
      ${act && mzVista !== 'guardada' ? (() => { const y = dmActivas().find((x) => x.estado !== 'espera') || dmActivas()[0]; return `<button class="dm-aviso" data-a="mzVerBajadas"><span class="ic dmb va" data-dm="${esc(y.id)}" aria-hidden="true">${centroAnillo(y)}</span><span>Bajando ${cuantas(act)} a la máquina<small>${esc(y.t)}</small></span></button>`; })() : ''}
      <div class="mz-p" data-p="${mzVista}">${mzVista === 'cola' ? vCola() : mzVista === 'listas' ? vPlaylists() : mzVista === 'guardada' && hayDM() ? vGuardada() : vBuscar()}</div>`;
  }
  function vBuscar() {
    const de = mzL(mzDestino), ya = de ? new Set(de.canciones.map((c) => c.t + '|' + c.a)) : null;
    return `${de ? `<div class="mz-n"><span>Agregando a <b>${esc(de.nombre)}</b></span><button class="vt-usar" data-a="mzListo">Listo</button></div>` : ''}
      <div class="mz-b">${IM.lupa}<input id="mzCampo" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="300" placeholder="Canción, artista o enlace" aria-label="Canción, artista o enlace" value="${esc(mzQ)}">${mzQ ? `<button data-a="mzLimpiar" aria-label="Borrar">${IM.x}</button>` : ''}</div>
      ${mzBuscando && !(mzRes && mzRes.length) ? mzVacio('Buscando') : mzError ? mzVacio(esc(mzError)) : !mzRes ? '' : !mzRes.length ? mzVacio('No se encontró', 'Prueba con el nombre del artista')
        : `${mzRevisa ? `<div class="mz-rv"><i></i>${mzClave ? 'Revisando ' + cuantas(mzRes.filter((c) => c.e === 2).length) : 'Buscando en Spotify'}</div>` : mzSin ? `<div class="mz-av">${IM.alerta}<span>Spotify no contestó</span><button class="vt-usar" data-a="mzOtraVez">Reintentar</button></div>` : ''}${de ? '' : `<p class="ayuda mz-tip">Toca la canción para ponerla. ${IM.baja} la guarda en la máquina</p>`}<div class="mz-r">${mzRes.map((c, i) => de ? mzFilaBusca(c, i, mzIc('mzALista', 'busca', i, ya.has(c.t + '|' + c.a) ? IM.listo : IM.suma, 'Agregar', !ya.has(c.t + '|' + c.a)), 'mzALista')
          : mzFilaBusca(c, i, botonBajar(c, 'busca', i) + mzIc('mzCola', 'busca', i, IM.cola, 'Agregar a la cola') + mzIc('mzMas', 'busca', i, IM.mas, 'Más opciones'), 'mzSonar')).join('')}</div>`}`;
  }
  function vCola() {
    const c = roc ? roc.cola : [];
    if (!c.length) return mzVacio('La cola está vacía', 'Agrega canciones desde Buscar');
    return `${roc.activa && (estado.musica || {}).suena ? '' : `<button class="btn" data-a="mzEmpezar" style="margin:4px 0 8px">Empezar la cola</button>`}
      ${c.map((x, i) => mzFila(x, 'cola', i, (i ? mzIc('mzSubir', 'cola', i, IM.sube, 'Que suene antes') : '') + mzIc('mzQuitar', 'cola', i, IM.x, 'Quitar'), 'mzMas')).join('')}
      <div class="grid2" style="margin-top:16px"><button class="btn2" data-a="mzGuardarCola">Guardar como playlist</button><button class="btn2 peligro" data-a="mzVaciar">Vaciar la cola</button></div>`;
  }
  function vPlaylists() {
    const li = mzLista && mzL(mzLista);
    if (!li) {
      const ls = roc ? roc.listas : [];
      return `<button class="btn" data-a="mzCrear" style="margin:4px 0">Crear playlist</button>${ls.length ? `<div class="mz-l">${ls.map((l) => `<button data-a="mzAbrir" data-id="${esc(l.id)}">${mzCara(l.canciones[0])}<span class="mz-t"><b>${esc(l.nombre)}</b><small>${cuantas(l.canciones.length)}</small></span></button>`).join('')}</div>` : mzVacio('Aún no hay playlists')}`;
    }
    const n = li.canciones.length, faltan = li.canciones.filter((c) => !guardadaDe(c)).length, bajando = li.canciones.filter((c) => !guardadaDe(c) && bajadaDe(c) && !['fallo', 'cancelada', 'lista'].includes(bajadaDe(c).estado)).length;
    const sinInternet = !n || !hayDM() ? '' : !faltan ? `<p class="ayuda mz-ok">${IM.listo} Toda la playlist está guardada: suena sin internet</p>`
      : bajando ? `<p class="ayuda">Bajando ${cuantas(bajando)} a la máquina · ${n - faltan} de ${n} guardadas</p>`
        : `<button class="btn2 dm-todas" data-a="mzBajarLista">${IM.baja} Guardar sin internet · ${faltan === n ? cuantas(n) : 'faltan ' + faltan}</button>`;
    return `<div class="mz-d"><button class="ic" data-a="mzVolver" aria-label="Volver">${IM.atras}</button><span class="mz-t"><b>${esc(li.nombre)}</b><small>${cuantas(n)}</small></span><button class="ic" data-a="mzOpLista" aria-label="Más opciones">${IM.mas}</button></div>
      ${n ? `<div class="grid2"><button class="btn" data-a="mzToda">Reproducir</button><button class="btn2" data-a="mzAzar">Al azar</button></div>` : ''}
      ${sinInternet}
      <button class="btn2" data-a="mzMasCanciones" style="margin:10px 0 4px">Agregar canciones</button>
      ${li.canciones.map((c, i) => mzFila(c, 'lista', i, mzIc('mzMas', 'lista', i, IM.mas, 'Más opciones') + mzIc('mzFuera', 'lista', i, IM.x, 'Quitar de la playlist'), 'mzDesde')).join('')}`;
  }
  function modalCancion(c) {
    abrirModal(`<div class="mz-d">${mzCara(c)}<span class="mz-t"><b>${esc(c.t)}</b><small>${esc(c.a)}</small></span></div>
      <button class="btn" id="mcYa">Poner ahora</button><button class="btn2" id="mcSig">Que suene después de esta</button><button class="btn2" id="mcCola">Al final de la cola</button><button class="btn2" id="mcLis">Agregar a una playlist</button>${guardadaDe(c) || !hayDM() ? '' : '<button class="btn2" id="mcBaja">Guardar en la máquina (sin internet)</button>'}<button class="btn2" id="mcNo">Cerrar</button>`);
    if ($('mcBaja')) $('mcBaja').onclick = () => { cerrarModal(); bajar([c]); };
    $('mcYa').onclick = () => { cerrarModal(); mz('sonar', { cancion: c }, 'Poniendo ' + corto(c.t)); };
    $('mcSig').onclick = () => { cerrarModal(); mz('primera', { cancion: c }, 'Suena después de esta'); };
    $('mcCola').onclick = () => { cerrarModal(); mz('cola', { cancion: c }, 'Agregada a la cola'); };
    $('mcNo').onclick = cerrarModal;
    $('mcLis').onclick = () => {
      const ls = roc ? roc.listas : [];
      if (!ls.length) { crearLista({ cancion: c }); return; }
      abrirModal(`<h3>Agregar a</h3><div class="mz-o">${ls.map((l, i) => `<button class="btn2" data-n="${i}">${esc(l.nombre)}</button>`).join('')}</div><button class="btn" id="mlNueva">Playlist nueva</button><button class="btn2" id="mlNo">Cerrar</button>`);
      $('modalCaja').querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { const l = ls[b.dataset.n]; cerrarModal(); mz('listaAgregar', { id: l.id, cancion: c }, 'Agregada a ' + l.nombre); }; });
      $('mlNueva').onclick = () => crearLista({ cancion: c });
      $('mlNo').onclick = cerrarModal;
    };
  }
  async function crearLista(d, abrir) {
    const n = await pedirTexto('Nombre de la playlist', '', { si: 'Crear' }); if (!n) return;
    if (await mz('listaCrear', Object.assign({ nombre: n }, d || {}), 'Playlist creada') && abrir) { mzVista = 'listas'; mzLista = roc.listas[roc.listas.length - 1].id; pintar(); }
  }
  async function tocarRocola(a, d) {
    const c = d.i != null ? mzCancion(d) : null, li = mzL(mzLista), p = c ? { i: Number(d.i), t: c.t } : {};
    if (d.i != null && !c) return;
    switch (a) {
      case 'mzVista': mzVista = d.v; mzLista = ''; mzDestino = ''; if (d.v === 'guardada') { traerGuardada(); traerDescargas(); } pintar(); break;
      case 'mzBajar': bajar([c]); break;
      case 'mzGuardadaYa': toast(c.t + ' ya está guardada: suena sin internet', 2600); break;
      case 'mzVerBajadas': mzVista = 'guardada'; mzLista = ''; mzDestino = ''; window.scrollTo(0, 0); traerDescargas(); pintar(); break;
      case 'mzBajarLista': bajar(li.canciones.filter((x) => !guardadaDe(x)), 'Bajando la playlist a la máquina'); break;
      case 'mzBorrarGu': if (await confirmar('¿Borrar ' + c.t + ' de la máquina? Ya no sonará sin internet.', { si: 'Sí, borrar' })) {
        let r = null; try { r = await api.post('/api/musica/guardada', { op: 'borrar', id: c.b }); } catch (e2) { toast('Sin conexión con la máquina'); break; }
        if (r && r.ok) { gu = r; guV = r.version; toast('Borrada de la máquina'); pintar(); } else toast((r && r.error) || 'No se pudo', 2600);
      } break;
      case 'mzGuLimpiar': { gq = ''; const x = $('mzGuCampo'); if (x) { x.value = ''; x.focus(); } pintar(); break; }
      case 'dmCancelar': dmAccion('cancelar', d.id); break;
      case 'dmReintentar': dmAccion('reintentar', d.id); break;
      case 'dmLimpiar': dmAccion('limpiar'); break;
      case 'mzOtraVez': buscarMusica(true); break;
      case 'mzDetalle': {
        let r = null; try { r = await api.get('/api/musica/diag'); } catch (e) { }
        abrirModal(`<h3>Qué pasó</h3><div class="mz-reg">${((r && r.registro) || ['Sin datos']).slice(-16).reverse().map((x) => `<p>${esc(x)}</p>`).join('')}</div><button class="btn2" id="rgNo">Cerrar</button>`);
        $('rgNo').onclick = cerrarModal; break;
      }
      case 'mzLimpiar': { mzQ = ''; const x = $('mzCampo'); if (x) { x.value = ''; x.focus(); } buscarMusica(); break; }
      case 'mzSonar': { const x = $('mzCampo'); if (x) x.blur(); mz('sonar', { cancion: c }, 'Poniendo ' + corto(c.t)); break; }
      case 'mzCola': mz('cola', { cancion: c }, 'Agregada a la cola'); break;
      case 'mzMas': modalCancion(c); break;
      case 'mzSubir': mz('mover', Object.assign(p, { a: p.i - 1 })); break;
      case 'mzQuitar': mz('quitar', p); break;
      case 'mzEmpezar': mz('seguir', null, 'Empezando'); break;
      case 'mzVaciar': if (await confirmar('¿Vaciar la cola?', { si: 'Sí, vaciar' })) mz('vaciar'); break;
      case 'mzGuardarCola': crearLista({ deLaCola: true }, true); break;
      case 'mzCrear': crearLista(null, true); break;
      case 'mzAbrir': mzLista = d.id; window.scrollTo(0, 0); pintar(); break;
      case 'mzVolver': mzLista = ''; pintar(); break;
      case 'mzToda': mz('listaSonar', { id: mzLista, i: 0 }, 'Poniendo ' + li.nombre); break;
      case 'mzAzar': mz('listaSonar', { id: mzLista, i: 0, azar: true }, 'Poniendo ' + li.nombre + ' al azar'); break;
      case 'mzDesde': mz('listaSonar', { id: mzLista, i: p.i }, 'Poniendo ' + corto(c.t)); break;
      case 'mzFuera': mz('listaQuitar', Object.assign(p, { id: mzLista })); break;
      case 'mzMasCanciones': mzDestino = mzLista; mzVista = 'buscar'; pintar(); setTimeout(() => { const x = $('mzCampo'); if (x) x.focus(); }, 60); break;
      case 'mzALista': mz('listaAgregar', { id: mzDestino, cancion: c }, 'Agregada'); break;
      case 'mzListo': mzLista = mzDestino; mzDestino = ''; mzVista = 'listas'; pintar(); break;
      case 'mzOpLista': {
        abrirModal(`<h3>${esc(li.nombre)}</h3><button class="btn2" id="olNom">Cambiar nombre</button><button class="btn2 peligro" id="olBor">Borrar playlist</button><button class="btn2" id="olNo">Cerrar</button>`);
        $('olNo').onclick = cerrarModal;
        $('olNom').onclick = async () => { const n = await pedirTexto('Nombre de la playlist', li.nombre); if (n) mz('listaNombre', { id: li.id, nombre: n }, 'Nombre cambiado'); };
        $('olBor').onclick = async () => { if (await confirmar('¿Borrar ' + li.nombre + '?', { si: 'Sí, borrar' }) && await mz('listaBorrar', { id: li.id }, 'Playlist borrada')) { mzLista = ''; pintar(); } };
      }
    }
  }
  document.addEventListener('input', (e) => { if (e.target.id === 'mzCampo') { mzQ = e.target.value; buscarMusica(); } });
  document.addEventListener('input', (e) => { if (e.target.id === 'mzGuCampo') { gq = e.target.value; pintar(); } });
  document.addEventListener('keydown', (e) => { if (e.target.id === 'mzCampo' && e.key === 'Enter') { e.preventDefault(); e.target.blur(); buscarMusica(true); } });
  /** Llegó el estado de la máquina: la canción cambió, o alguien movió la cola desde otro celular */
  function rocolaAlDia() {
    const m = estado.musica || {};
    if ((m.fallo || '') !== mzFallo) { mzFallo = m.fallo || ''; if (mzFallo && tab !== 'musica') toast(mzFallo, 3500); }
    mzAlDia();
    if (tab !== 'musica') return;
    const fm = JSON.stringify([estado.musica, estado.rocola, estado.guardada]), cambio = fm !== mzFirma; mzFirma = fm;
    if (estado.rocola != null && estado.rocola !== rocV) traerRocola();
    if (estado.guardada != null && estado.guardada !== guV) traerGuardada();
    // el avance de las descargas llega muy seguido: se lee como mucho cada medio segundo
    if (estado.descargas != null && estado.descargas !== dmV && !dmEspera) {
      const falta = 500 - (Date.now() - dmTraeT);   // el último cambio nunca se queda sin leer
      dmEspera = setTimeout(() => { dmEspera = 0; dmTraeT = Date.now(); traerDescargas(); }, Math.max(0, falta));
    }
    if (cambio && $('modal').classList.contains('oculto')) pintar();
  }
  function vMusicaMas() {
    const m = estado && estado.musica; if (!m) return '';
    return FIN + sec('musica', 'Música de fondo', 'Spotify, otras apps y la música guardada en la máquina') + `<div class="fila"><span class="t">Ver y controlar la música<small>${m.permiso ? (m.titulo ? esc(m.titulo) : 'Activado') : m.sinPantalla ? 'Esta máquina no trae ese permiso' : 'Falta el permiso Acceso a notificaciones'}</small></span>${m.permiso ? '' : `<button class="vt-usar" data-a="musica" data-v="permiso">Activar</button>`}</div>`;
  }
  function vJuego1() {
    const st0 = B.WEB && !pantallaAbierta() ? {} : (estado || {});
    const v = vJuego0();
    const enJuego = (st0.pantalla === 'partida' && st0.fase === 'jugando') || st0.pantalla === 'desafio';
    return enJuego ? tableroDemo(st0) + v : v + tableroDemo(st0);
  }
  function vJuego0() {
    const st = B.WEB && !pantallaAbierta() ? {} : (estado || {});
    if (st.capa === 'desafioFin' && st.desafio) return vDesafioFin(st.desafio);
    if (st.pantalla === 'desafio' && st.desafio) return vDesafioVivo(st.desafio);
    if ((st.pantalla === 'torneo' || st.capa === 'torneoFin') && st.torneo) return vTorneo(st.torneo, st.capa === 'torneoFin');
    if (st.pantalla === 'partida' && st.fase === 'jugando') return (st.tipo === 'torneo' && st.torneo ? `<p class="ayuda" style="margin:0 0 -4px">Torneo · partido en juego</p>` : '') + vEnVivo(st);
    if (st.fase === 'fin' && st.capa === 'ganador') return vFin(st);
    if (st.pantalla === 'sorteo' || st.pantalla === 'foto') return `<h1>Preparando partida</h1><div class="card on"><b>${st.pantalla === 'foto' ? 'Tomando las fotos en la máquina' : 'Sorteo de salida en la máquina'}</b><p class="ayuda">${st.pantalla === 'foto' ? 'La máquina toma la foto de cada jugador.' : 'Presiona START en la máquina para empezar.'}</p></div>
      <button class="btn2 peligro" data-a="cancelarPrep">Cancelar y volver a elegir</button>`;
    return vNueva();
  }
  function vEnVivo(st) {
    const t = st.turno || { bolas: 0, puntos: 0 }, lz = st.lanzador || {};
    // Recién ganó alguien: se muestra quién ganó, no a quién le "toca"
    const gano = lz.id ? null : st.comps.filter((c) => c.puesto).sort((a, b) => b.puesto - a.puesto)[0], act = gano || st.comps[st.actual] || {};
    return `<h2>En juego · ronda ${st.ronda}${st.loteria ? ' · lotería ' + st.loteria.numero : ''}</h2>
      <div class="card on lanza"><span class="av" style="width:60px;height:60px">${lz.id ? img(lz) : ''}</span><span><span class="ayuda" style="margin:0">${gano ? gano.puesto + '° puesto' : 'Lanzando'}</span><br><b style="font-size:22px">${esc(act.nombre)}</b><br><span class="ayuda" style="margin:0">Turno +${fmt(t.puntos)} · bolas ${t.bolas}/${st.bolasPorTurno}</span></span><span class="num grande">${fmt(act.puntos)}</span></div>
      ${st.comps.map((c, i) => `<div class="fila junta"><span class="t">${c.puesto ? c.puesto + '° ' : ''}${esc(c.nombre)}${c.invitado ? ' <span class="tag inv">INVITADO</span>' : ''}</span><button class="ic" data-a="ajustar" data-id="${esc(c.id)}" data-s="-1" aria-label="Restar">−</button><b class="num" style="min-width:72px;text-align:center;font-size:20px">${fmt(c.puntos)}</b><button class="ic" data-a="ajustar" data-id="${esc(c.id)}" data-s="1" aria-label="Sumar">+</button></div>`).join('')}
      <div class="grid3" style="margin:8px 0 12px">
        <button class="acc" data-a="c" data-c="finTurno">${IC.skip}Fin de turno</button>
        <button class="acc" data-a="c" data-c="deshacer">${IC.undo}Deshacer</button>
        <button class="acc" data-a="ruleta">${IC.wheel}Ruleta</button>
        ${st.tipo === 'torneo' ? '' : `<button class="acc" data-a="agregarJ">${IC.pm}Agregar</button>`}
        <button class="acc" data-a="c" data-c="callar">${IC.mute}Silenciar</button>
        <button class="acc" data-a="pantallaMenu">${IC.play}Menú en pantalla</button>
      </div>
      <div class="fila"><span class="t">Pasador automático<small>${cfg.ajustes.cambioAutomatico ? 'Pasa solo al lanzar las ' + st.bolasPorTurno + ' bolas' : 'Manual: se pasa con ACEPTAR o «Fin de turno»'}</small></span><button class="sw${cfg.ajustes.cambioAutomatico ? ' on' : ''}" data-a="pasador" role="switch" aria-checked="${!!cfg.ajustes.cambioAutomatico}" aria-label="Pasador automático"></button></div>
      <button class="btn2 peligro" data-a="terminar">${IC.stop} Terminar la partida</button>`;
  }
  function modalTerminar() {
    const liga = estado && estado.tipo === 'liga';
    abrirModal(`<h3>Terminar la partida</h3><div class="sub">¿Cómo quieres terminarla?</div>
      <button class="btn" id="tmRes">Terminar y ver resultados</button>
      <button class="btn2 peligro" id="tmSalir">Cancelar la partida sin resultados</button>
      <p class="ayuda" style="margin:-2px 0 10px">Vuelve al inicio y no se guarda nada${liga ? ' en la liga' : ''}.</p>
      <button class="btn2" id="tmSeguir">Seguir jugando</button>`);
    $('tmRes').onclick = () => { cerrarModal(); cmd('terminar'); toast('Partida terminada'); };
    $('tmSalir').onclick = async () => { if (!(await confirmar('¿Cancelar la partida? Se pierden los puntos de esta partida y no se guarda nada.', { si: 'Sí, cancelar la partida', no: 'No, volver', volver: modalTerminar }))) return; cmd('salirPartida'); toast('Partida cancelada'); };
    $('tmSeguir').onclick = cerrarModal;
  }
  /** El desafío se puede acabar cuando quieran, sin esperar a que lancen todos */
  function modalTerminarDesafio() {
    abrirModal(`<h3>Terminar el desafío</h3><div class="sub">¿Cómo quieres terminarlo?</div>
      <button class="btn" id="tdRes">Terminar y ver resultados</button>
      <button class="btn2 peligro" id="tdSalir">Salir sin resultados</button>
      <button class="btn2" id="tdSeguir">Seguir jugando</button>`);
    $('tdRes').onclick = () => { cerrarModal(); cmd('desafioTerminar'); toast('Desafío terminado'); };
    $('tdSalir').onclick = () => { cerrarModal(); cmd('desafioSalir'); toast('Desafío cancelado'); };
    $('tdSeguir').onclick = cerrarModal;
  }
  /** Barra "Partida en juego" sobre las pestañas cuando estás en otra pestaña */
  function barraEnJuego() {
    let b = $('barraJuego');
    const st = estado || {}, jugando = conectado && ((st.pantalla === 'partida' && st.fase === 'jugando') || st.pantalla === 'desafio' || st.pantalla === 'torneo' || st.pantalla === 'sorteo' || st.pantalla === 'foto');
    if (!b) { b = document.createElement('button'); b.id = 'barraJuego'; b.dataset.a = 'irJuego'; document.body.appendChild(b); }
    const lz = st.lanzador || {};
    b.innerHTML = `<i></i><span>${st.pantalla === 'desafio' ? 'Desafío en juego' : st.pantalla === 'torneo' ? 'Torneo en curso' : 'Partida en juego'}${lz.nombre && st.pantalla === 'partida' ? ' · lanza ' + esc(lz.nombre) : ''}</span><b>Ver</b>`;
    b.classList.toggle('oculto', !(jugando && tab !== 'juego'));
    document.body.classList.toggle('con-barra', jugando && tab !== 'juego');
  }
  function vFin(st) {
    const o = st.comps.slice().sort((a, b) => a.puesto - b.puesto);
    return `<h1>Chico terminado</h1>${o.map((c) => `<div class="fila"><span class="t"><b>${c.puesto}°</b> ${esc(c.nombre)}</span><b class="num">${fmt(c.puntos)}</b></div>`).join('')}
      <h2>¿Revancha?</h2><div class="seg"><button class="on" data-a="revancha" data-v="1">Sí</button><button data-a="revancha" data-v="0">No</button></div>`;
  }
  // ------------------------------------------------------------ torneo y desafíos
  function vTorneo(t, recien) {
    const sig = t.siguiente;
    return `<h1>Torneo</h1>
      ${t.campeon ? `<div class="card on pozo"><span class="lb2">Campeón del torneo</span><b class="num" style="font-size:32px">${esc(t.campeon)}</b></div>` : sig ? `<div class="card on pozo"><span class="lb2">Siguiente · ${esc(sig.ronda)}</span><b style="font-size:22px">${esc(sig.a)} <span style="color:var(--ac)">vs</span> ${esc(sig.b)}</b></div>` : ''}
      ${t.campeon ? `<button class="btn" data-a="c" data-c="torneoTerminar">Terminar torneo</button>` : `<button class="btn" data-a="c" data-c="${recien ? 'torneoVer' : 'torneoJugar'}">${recien ? 'Ver las llaves' : 'Jugar siguiente partido'}</button>`}
      ${t.rondas.map((r) => `<h2>${esc(r.nombre)}</h2>${r.partidos.map((m) => m.bye ? `<div class="fila"><span class="t">${esc(m.a || '')}<small>Pasa directo</small></span></div>` : `<div class="fila llave"><span class="t"><span class="${m.g && m.g === m.a ? 'gana' : m.g ? 'pierde' : ''}">${esc(m.a || 'Por definir')}</span><span class="vs">vs</span><span class="${m.g && m.g === m.b ? 'gana' : m.g ? 'pierde' : ''}">${esc(m.b || 'Por definir')}</span>${m.marcador ? `<small>${m.marcador.map(fmt).join(' – ')}</small>` : ''}</span></div>`).join('')}`).join('')}
      ${t.campeon ? '' : `<button class="btn2" data-a="terminarTorneo" style="margin-top:14px">Abandonar el torneo</button>`}`;
  }
  function vDesafioVivo(d) {
    return `<h1>${esc(d.nombre)}</h1>
      <div class="card on lanza"><span><span class="ayuda" style="margin:0">Turno ${d.turno} de ${d.de}</span><br><b style="font-size:22px">${esc(d.jugador || '')}</b></span></div>
      ${d.espera ? `<button class="btn" data-a="c" data-c="finTurno">${d.sigue ? 'Sigue ' + esc(d.sigue) : 'Ver resultado'}</button>` : ''}
      ${d.posiciones.map((q, i) => `<div class="fila"><span class="t"><b>${i + 1}°</b> ${esc(q.nombre)}<small>${q.tiros} ${q.tiros === 1 ? 'tiro' : 'tiros'}${q.fin ? ' · terminó' : ''}</small></span><b class="num">${fmt(q.valor)}</b></div>`).join('')}
      <div class="grid3" style="margin:8px 0 12px">
        <button class="acc" data-a="c" data-c="finTurno">${IC.skip}${d.espera ? 'Siguiente' : 'Terminar turno'}</button>
        <button class="acc" data-a="c" data-c="callar">${IC.mute}Silenciar</button>
        <button class="acc" data-a="salirDesafio">${IC.stop}Terminar</button>
      </div>`;
  }
  function vDesafioFin(d) {
    return `<h1>${esc(d.nombre)}</h1>${d.posiciones.map((q, i) => `<div class="fila${i === 0 ? ' card on' : ''}"><span class="t"><b>${i + 1}°</b> ${esc(q.nombre)}</span><b class="num">${fmt(q.valor)}</b></div>`).join('')}
      <h2>¿Otra vez?</h2><div class="seg"><button class="on" data-a="c" data-c="desafioOtra">Sí</button><button data-a="c" data-c="desafioSalir">No</button></div>`;
  }
  function vRecords() {
    const D = DESAFIOS.find((x) => x[0] === cfg.ajustes.desafio) || DESAFIOS[1];
    const def = { rana3: 3, alto5: 5, reloj60: 60 }[D[0]], n = Number(D[0] === 'reloj60' ? cfg.ajustes.desafioSeg : cfg.ajustes.desafioTiros) || def;
    const clave = n === def ? D[0] : D[0] + '_' + n, recs = (cfg.records || {})[clave] || [];
    return `<h2>Récords · ${esc(D[1])}</h2>${recs.length ? recs.slice(0, 5).map((r, i) => `<div class="fila"><span class="t"><b>${i + 1}°</b> ${esc(r.nombre)}<small>${esc(r.fecha || '')}</small></span><b class="num">${fmt(r.valor)} <small class="ayuda">${D[3]}</small></b></div>`).join('') : '<p class="ayuda">Aún no hay récords en este desafío.</p>'}
      ${recs.length ? `<button class="btn2" data-a="borrarRecords" data-v="${clave}">Borrar récords de este desafío</button>` : ''}`;
  }
  function pantallaAbierta() { return !!(estado && estado.vivo && Date.now() - estado.vivo < 12000); }
  function deudaDe(n) { const x = B.deudasLiga(cfg.liga).find((d) => d.nombre === n); return x ? x.total : 0; }
  // Selector de modo: íconos compactos en dos grupos (Partida / Competencia) y una línea con lo que hace el modo elegido
  const sv = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const MODOS = {
    normal: [sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'), 'Gana el primero que llega a la meta'],
    profesional: [sv('<path d="M12 3c1 3 5 5 5 10a5 5 0 01-10 0c0-2 1-3.5 2-4.5.3 1.5 1 2.5 2 3 0-3 0-5.5 1-8.5z"/>'), 'Hay que llegar exacto a la meta; si se pasa, pierde lo del turno'],
    loteria: [sv('<path d="M4 7a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2a2 2 0 000-4z"/><path d="M14 5v12" stroke-dasharray="2 2"/>'), 'Se sortea un número: quien lo haga exacto en un turno gana'],
    campeonato: [sv('<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0112 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 015 5.8"/>'), 'Se juega hasta definir todos los puestos'],
    liga: [sv('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0z"/><path d="M17 6h3a3 3 0 01-3 4M7 6H4a3 3 0 003 4"/>'), 'Suma puntos de liga a los 5 primeros. Los invitados no suman'],
    torneo: [sv('<path d="M3 5h5v4H3zM3 15h5v4H3zM16 10h5v4h-5z"/><path d="M8 7h3v10H8M11 12h5"/>'), 'Uno contra uno por llaves hasta la final'],
    desafio: [sv('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'), 'Reto corto con tabla de récords']
  };
  function selectorModo(aj) {
    const tile = (k) => { const t = TIPOS.find((x) => x[0] === k); return `<button class="modo${aj.tipoJuego === k ? ' on' : ''}" data-a="tipo" data-v="${k}" aria-pressed="${aj.tipoJuego === k}">${MODOS[k][0]}<span>${t[1]}</span></button>`; };
    const sel = TIPOS.find((x) => x[0] === aj.tipoJuego) || TIPOS[0];
    return `<h2>Partida</h2><div class="modos m3">${['normal', 'profesional', 'loteria'].map(tile).join('')}</div>
      <h2>Competencia</h2><div class="modos m4">${['campeonato', 'liga', 'torneo', 'desafio'].map(tile).join('')}</div>
      <p class="ayuda modo-desc"><b>${sel[1]}</b> · ${(MODOS[sel[0]] || MODOS.normal)[1]}.</p>`;
  }
  function vNueva() {
    const aj = cfg.ajustes;
    const avisoWeb = B.WEB && !pantallaAbierta() ? `<div class="card on conecta"><span class="lb2">¿Dónde vas a jugar?</span><button class="btn" data-a="salirDemo">En la bolirana</button><button class="btn2" data-a="abrirJuego">En esta pantalla</button></div>` : '';
    if (!seleccion) seleccion = cfg.jugadores.slice(0, aj.nJugadores).map((j) => j.id);
    const paso = (k, v, lb) => `<div class="fila junta"><span class="t">${lb}</span><span class="paso"><button class="ic" data-a="paso" data-k="${k}" data-s="-1" aria-label="Menos">−</button><b>${esc(v)}</b><button class="ic" data-a="paso" data-k="${k}" data-s="1" aria-label="Más">+</button></span></div>`;
    const selk = (k, lb, ops) => `<div class="fila"><span class="t">${lb}</span><select data-a="sel" data-k="${k}">${ops.map((o) => `<option value="${o[0]}"${String(aj[k]) === String(o[0]) ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></div>`;
    const tog = (k, lb) => `<div class="fila"><span class="t">${lb}</span>${sw(aj[k], 'tog', `data-k="${k}"`)}</div>`;
    return `<h1>Nueva partida</h1>${avisoWeb}
      ${selectorModo(aj)}
      <h2>Quién juega (${seleccion.length})</h2><p class="ayuda" style="margin-top:-6px">Tus perfiles guardados. <a href="#" data-a="irPerfiles" style="color:var(--ac2)">Crear o editar perfiles</a></p>
      ${cfg.jugadores.map((j) => { const on = seleccion.includes(j.id); return `<div class="fila"><span class="av" style="width:40px;height:40px">${img(j)}</span><span class="t">${esc(j.nombre)}${aj.tipoJuego !== 'liga' && j.invitado ? ' <span class="tag inv">INVITADO</span>' : ''}${aj.tipoJuego === 'liga' && deudaDe(j.nombre) ? `<small style="color:var(--ac)">Debe ${B.pesos(deudaDe(j.nombre))}</small>` : ''}</span>${aj.tipoJuego === 'liga' ? `<button class="chipliga${j.invitado ? ' inv' : ''}" data-a="ligaInv" data-id="${esc(j.id)}">${j.invitado ? 'Invitado' : 'Liga'}</button>` : ''}${sw(on, 'juega', `data-id="${esc(j.id)}"`)}</div>`; }).join('')}
      <button class="btn2" data-a="nuevoRonda">+ Agregar jugador nuevo${aj.tipoJuego === 'liga' ? ' a la ronda' : ''}</button>
      ${aj.tipoJuego === 'liga' ? (() => { const pagan = seleccion.map((id) => cfg.jugadores.find((j) => j.id === id)).filter((j) => j && !j.invitado).length, ap = Number(cfg.liga.aporte) || 0, pz = B.pozoLiga(cfg.liga).total; return `<div class="card pozo"><span class="lb2">Ronda ${cfg.liga.rondas.length + 1}</span><span>${pagan} de la liga × ${B.pesos(ap)} = <b>${B.pesos(pagan * ap)}</b></span><span class="ayuda" style="margin:0">Pozo al terminar la ronda: <b style="color:var(--tx)">${B.pesos(pz + pagan * ap)}</b> · Suman puntos solo los ${cfg.liga.puntos.length} primeros, pero ponen todos los de la liga.</span></div><p class="ayuda">Toca <b>Liga</b> / <b>Invitado</b> para cambiarlo. El invitado juega la ronda pero no pone dinero ni suma puntos.</p>`; })() : ''}
      ${aj.tipoJuego === 'torneo' ? (estado && estado.torneo && !estado.torneo.campeon ? `<div class="card on pozo"><span class="lb2">Hay un torneo en curso</span><span>${estado.torneo.siguiente ? 'Siguiente: <b>' + esc(estado.torneo.siguiente.a) + '</b> vs <b>' + esc(estado.torneo.siguiente.b) + '</b>' : ''}</span><button class="btn2" data-a="c" data-c="torneoJugar" style="margin:8px 0 0">Seguir el torneo</button></div>` : ``) : ''}
      ${aj.tipoJuego === 'desafio' ? `<h2>Desafío</h2>${DESAFIOS.map((x) => `<div class="fila" data-a="desafioSel" data-v="${x[0]}" style="cursor:pointer"><button class="radio${aj.desafio === x[0] ? ' on' : ''}" aria-label="${x[1]}"></button><span class="t">${x[1]}<small>${x[2]}</small></span></div>`).join('')}
      ${aj.desafio === 'reloj60' ? `<div class="fila"><span class="t">Tiempo por jugador</span><select data-a="sel" data-k="desafioSeg">${[30, 45, 60, 90, 120].map((v) => `<option value="${v}"${(Number(aj.desafioSeg) || 60) === v ? ' selected' : ''}>${v} segundos</option>`).join('')}</select></div>` : `<div class="fila"><span class="t">Tiros por jugador</span><select data-a="sel" data-k="desafioTiros">${[3, 5, 6, 7, 10].map((v) => `<option value="${v}"${(Number(aj.desafioTiros) || (aj.desafio === 'rana3' ? 3 : 5)) === v ? ' selected' : ''}>${v} tiros</option>`).join('')}</select></div>`}${vRecords()}` : ''}
      ${aj.tipoJuego === 'desafio' ? tog('sorteoSalida', 'Sorteo de salida') + '<button class="btn grande" data-a="start" style="margin-top:14px">Start</button>' : `<h2>Reglas</h2>
      ${paso('puntosMeta', fmt(aj.puntosMeta), aj.tipoJuego === 'torneo' ? 'Puntos por partido' : 'Puntos para ganar')}`}
      ${aj.tipoJuego === 'desafio' ? '' : `${aj.tipoJuego === 'torneo' ? '' : `${aj.tipoJuego === 'liga' ? '' : tog('equipos', 'Jugar por equipos')}${aj.equipos && aj.tipoJuego !== 'liga' ? paso('nEquipos', aj.nEquipos, 'N° de equipos') : ''}`}
      ${selk('monona', 'Bonus o moñona', [['sin', 'Sin moñona'], ['1rana', '1 rana y esferas'], ['2ranas', '2 ranas y esferas'], ['2ranas1bot', '2 ranas + 1 botella']])}
      ${selk('descuento', 'Tipo de descuento', [['ninguno', 'Ninguno'], ['ruleta', 'Ruleta'], ['puntos', 'Puntos fijos'], ['cero', 'Volver a cero']])}
      ${tog('sorteoSalida', 'Sorteo de salida')}${tog('foto', 'Foto con la cámara de la máquina<small>Solo a quien aún no tiene foto</small>')}${aj.foto ? tog('fotoSiempre', 'Foto nueva en cada partida<small>Reemplaza la del perfil</small>') : ''}${tog('cambioAutomatico', 'Cambio automático de jugador')}
      <button class="btn grande" data-a="start" style="margin-top:14px">Start</button>`}`;
  }

  // ============================================================ JUGADORES
  function vJugadores() {
    return `<h1>Perfiles</h1>
      ${cfg.jugadores.map((j, i) => `<div class="card" style="padding:10px"><div style="display:flex;align-items:center;gap:10px">
        <button class="av" data-a="foto" data-i="${i}" aria-label="Foto de ${esc(j.nombre)}">${img(j)}</button>
        <input type="text" value="${esc(j.nombre)}" data-a="nombre" data-i="${i}" maxlength="16" style="flex:1;min-width:0">
        <button class="ic" data-a="sube" data-i="${i}" aria-label="Subir">${IC.up}</button><button class="ic" data-a="baja" data-i="${i}" aria-label="Bajar">${IC.down}</button></div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
        <button class="ic${cfg.media['nombre_' + j.id] ? ' on' : ''}" data-a="grabNombre" data-i="${i}" aria-label="Voz del nombre de ${esc(j.nombre)}">${IC.mic}</button>
        <span style="flex:1"></span><span class="ayuda">${j.invitado ? 'Invitado' : 'Liga'}</span>${sw(!j.invitado, 'liga', `data-i="${i}"`)}
        <button class="ic" data-a="borrarJ" data-i="${i}" aria-label="Quitar">${IC.del}</button></div></div>`).join('')}
      <button class="btn2" data-a="nuevoJ">+ Nuevo perfil</button>`;
  }

  // ============================================================ SONIDOS (solo se configuran aquí)
  let paqs = null;            // paquetes guardados en la máquina
  let sonVista = null;        // null = principal · id = editando ese paquete
  async function cargarPaquetes() { try { paqs = await api.paquetes(); } catch (e) { paqs = []; } if (tab === 'sonidos') pintar(); }
  const nSon = (p) => Object.keys(p.sonidos || {}).length;
  function nombreClip(id) { if (id === '@jugador') return 'Número del jugador'; const c = B.clipBiblioteca(id); return c ? c.nombre : id; }
  /** Paquete donde van las grabaciones hechas desde "Qué suena en cada momento" */
  function paqPropio() { return (paqs || []).find((x) => x.id === cfg.ajustes.paquetePropio) || null; }
  function grabacionPropia(slot) { const p = paqPropio(); return p && (p.sonidos || {})[slot] ? p : null; }
  async function grabarPropio(slot, titulo) {
    let p = paqPropio();
    if (!p) {
      try { p = await api.crearPaquete('Mis grabaciones'); cfg.ajustes.paquetePropio = p.id; await guardar(true); await cargarPaquetes(); }
      catch (e) { return toast('No se pudo preparar la grabación: revisa la conexión'); }
    }
    grabar(slot, titulo, p.id, () => guardar(true));
  }
  /** Clip de la biblioteca: el reemplazo propio si existe */
  function urlBib(id) { const p = paqPropio(); return (p && B.urlPaquete(p, 'bib_' + id)) || B.urlBiblioteca(id); }
  async function asegurarPropio() {
    let p = paqPropio(); if (p) return p;
    p = await api.crearPaquete('Mis grabaciones'); cfg.ajustes.paquetePropio = p.id; await guardar(true); await cargarPaquetes(); return paqPropio() || p;
  }
  /** Personalizar un momento o un sonido de la biblioteca: grabar, subir archivo o volver al original */
  function modalPersonalizar(slot, titulo, esBib) {
    const tiene = !!grabacionPropia(slot);
    abrirModal(`<h3>${esc(titulo)}</h3><div class="sub">${tiene ? 'Ahora suena tu versión.' : esBib ? 'Ahora suena el sonido original de la biblioteca.' : 'Ahora suena lo elegido de la biblioteca.'}</div>
      <button class="btn" id="perGrabar">${IC.mic} Grabar mi voz</button>
      <button class="btn2" id="perSubir">${IC.file} Subir un archivo de audio</button>
      ${cfg.ajustes.vozClave ? `<button class="btn2" id="perTexto">${IC.voz} Voz por texto</button>` : ''}
      ${tiene ? '<button class="btn2" id="perOir">' + IC.cel + ' Escuchar mi versión</button><button class="btn2 peligro" id="perBorrar">Volver al original</button>' : ''}
      <button class="btn2" id="perCancel">Cancelar</button>`);
    $('perGrabar').onclick = () => { cerrarModal(); grabarPropio(slot, titulo); };
    $('perSubir').onclick = () => { cerrarModal(); subirPropio(slot); };
    if ($('perTexto')) $('perTexto').onclick = () => { cerrarModal(); vozPorTexto(slot, titulo); };
    if (tiene) {
      $('perOir').onclick = () => { const p = paqPropio(); sonarUrl(B.urlPaquete(p, slot)); };
      $('perBorrar').onclick = async () => { try { await api.borrarDePaquete(cfg.ajustes.paquetePropio, slot); await cargarPaquetes(); guardar(true); toast('Vuelve a sonar el original'); } catch (e) { toast('No se pudo borrar'); } cerrarModal(); pintar(); };
    }
    $('perCancel').onclick = cerrarModal;
  }
  /** El nombre de un perfil: grabarlo, subirlo o generarlo escribiendo (con la misma voz de los demás sonidos) */
  function vozNombre(i) {
    const j = cfg.jugadores[i]; if (!j) return cerrarModal();
    const slot = 'nombre_' + j.id, titulo = 'Nombre de ' + j.nombre, tiene = !!cfg.media[slot];
    const dest = { subir: (b, x) => api.subir(slot, b, x), refrescar: recargar, probar: () => cmd('probar', { slot, origen: 'media' }), };
    abrirModal(`<h3>${esc(titulo)}</h3>
      <button class="btn" id="vnTexto">${IC.voz} Voz por texto</button>
      <button class="btn2" id="vnGrabar">${IC.mic} Grabar mi voz</button>
      <button class="btn2" id="vnSubir">${IC.file} Subir un archivo de audio</button>
      ${tiene ? `<button class="btn2" id="vnOir">${IC.cel} Escuchar</button><button class="btn2 peligro" id="vnBorrar">Quitar el audio</button>` : ''}
      <button class="btn2" id="vnCancel">Cancelar</button>`);
    const escribir = () => vozPorTexto(slot, titulo, j.nombre, 'normal', dest);
    $('vnTexto').onclick = () => { if (elClave()) escribir(); else elConectar(() => { if (elClave()) escribir(); else vozNombre(i); }); };
    $('vnGrabar').onclick = () => { cerrarModal(); grabar(slot, titulo); };
    $('vnSubir').onclick = () => { cerrarModal(); elegirArchivo('audio/*', async (f) => { toast('Subiendo…', 9000); try { await api.subir(slot, f, ext(f)); await recargar(); toast('Guardado'); } catch (e) { toast('No se pudo subir (máx. 30 MB)'); } }); };
    if ($('vnOir')) $('vnOir').onclick = () => sonarUrl(B.urlMedia(cfg, slot));
    if ($('vnBorrar')) $('vnBorrar').onclick = async () => {
      const bq = $('vnBorrar');
      if (!bq.dataset.seguro) { bq.dataset.seguro = '1'; bq.textContent = 'Toca otra vez para quitarlo'; setTimeout(() => { if (bq.isConnected) { delete bq.dataset.seguro; bq.textContent = 'Quitar el audio'; } }, 3500); return; }
      bq.disabled = true;
      try { await api.borrar(slot); await recargar(); cerrarModal(); toast('Audio quitado'); } catch (e) { bq.disabled = false; toast('No se pudo quitar'); }
    };
    $('vnCancel').onclick = cerrarModal;
  }
  // ------------------------------------------------------------ VOZ POR TEXTO (voz colombiana)
  // Se escribe lo que debe decir y el celular genera la voz con el modelo colombiano MMS (Meta MMS afinado
  // por ylacombe, licencia CC BY-NC 4.0: uso no comercial). La primera vez descarga la voz (necesita internet);
  // después queda guardada en el celular. El audio generado se guarda en la máquina como una grabación propia.
  /** Números a palabras (la voz lee letras, no cifras): 1.500 -> "mil quinientos" */
  function numeroEnLetras(n) {
    n = Math.floor(Math.abs(n));
    if (n === 0) return 'cero';
    const U = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
    const D = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
    const C = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
    const cien = (x) => { if (x === 100) return 'cien'; const c = Math.floor(x / 100), r = x % 100; let t = C[c]; if (r) t += (t ? ' ' : '') + (r < 30 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' y ' + U[r % 10] : '')); return t; };
    const mill = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), resto = n % 1000;
    const p = [];
    if (mill) p.push(mill === 1 ? 'un millón' : cien(mill).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un') + ' millones');
    if (mil) p.push(mil === 1 ? 'mil' : cien(mil).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un') + ' mil');
    if (resto) p.push(cien(resto));
    return p.join(' ');
  }
  function textoParaVoz(t) {
    return String(t).replace(/(\d{1,3}(?:[.,]\d{3})+|\d+)/g, (m) => ' ' + numeroEnLetras(parseInt(m.replace(/[.,]/g, ''), 10)) + ' ').replace(/\s+/g, ' ').trim();
  }
  // ---- ElevenLabs (voces naturales; plan gratis: 10.000 caracteres al mes, uso no comercial, con crédito)
  const EL = 'https://api.elevenlabs.io/v1';
  let elGet = (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  let elSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { } };
  // La clave y la voz se guardan en la máquina (ajustes), así todos los celulares del operador las usan.
  const VOZK = { blElClave: 'vozClave', blElVoz: 'vozId', blElVozNombre: 'vozNombre' };
  const elGetL = elGet, elSetL = elSet;
  elGet = (k) => VOZK[k] ? String((cfg && cfg.ajustes && cfg.ajustes[VOZK[k]]) || '') : elGetL(k);
  elSet = (k, v) => { if (!VOZK[k]) return elSetL(k, v); cfg.ajustes[VOZK[k]] = v || ''; guardar(true); };
  const elClave = () => elGet('blElClave');
  /** Si un celular tenía la clave guardada antes en él mismo, se pasa a la máquina una sola vez */
  function migrarClaveVoz() {
    try {
      const k = localStorage.getItem('blElClave'); if (!k || !cfg || !cfg.ajustes) return;
      if (!cfg.ajustes.vozClave) { cfg.ajustes.vozClave = k; cfg.ajustes.vozId = localStorage.getItem('blElVoz') || ''; cfg.ajustes.vozNombre = localStorage.getItem('blElVozNombre') || ''; guardar(true); }
      ['blElClave', 'blElVoz', 'blElVozNombre', 'blVozMotor'].forEach((x) => localStorage.removeItem(x));
    } catch (e) { }
  }
  async function elPedir(ruta, op) {
    op = op || {};
    let r;
    try { r = await fetch(EL + ruta, { method: op.metodo || 'GET', headers: Object.assign({ 'xi-api-key': elClave() }, op.json ? { 'Content-Type': 'application/json' } : {}), body: op.json ? JSON.stringify(op.json) : undefined }); }
    catch (e) { throw new Error('Sin conexión a internet'); }
    if (!r.ok) {
      let d = {}; try { d = await r.json(); } catch (e) { }
      const st = (d.detail && (d.detail.status || d.detail.code)) || '', msg = (d.detail && d.detail.message) || '';
      if (/missing_permissions/i.test(st)) throw new Error('La clave no tiene permisos completos');
      if (/quota|credit/i.test(st + msg)) throw new Error('Sin caracteres este mes');
      if (r.status === 401 || /invalid_api_key|unauthorized/i.test(st)) throw Object.assign(new Error('Clave no válida'), { rechazada: true });
      if (/library voices|upgrade your subscription|paid plan/i.test(msg)) throw new Error('Esa voz no se puede usar con la cuenta gratis. Escoge otra.');
      if (/voice_limit|maximum amount of custom voices|voice slots/i.test(st + msg)) throw new Error('Ya tienes el máximo de voces creadas. Borra una en elevenlabs.io.');
      throw Object.assign(new Error(msg || ('ElevenLabs respondió con un error (' + r.status + ').')), { codigo: r.status });
    }
    return op.binario ? r.blob() : r.json();
  }
  const TONOS = [['normal', 'Normal', ''], ['emocion', 'Emocionado', '[excited]'], ['grito', 'Gritando', '[shouting]'], ['burla', 'Burlón', '[mischievously]']];
  async function elGenerar(texto, tono) {
    const voz = elGet('blElVoz'); if (!voz) throw new Error('Escoge una voz');
    const t = TONOS.find((x) => x[0] === tono) || TONOS[0];
    const ajustes = { stability: 0.4, similarity_boost: 0.8, style: tono === 'normal' ? 0.2 : 0.6, use_speaker_boost: true };
    const ruta = '/text-to-speech/' + encodeURIComponent(voz) + '?output_format=mp3_44100_128';
    if (t[2]) {
      try { return await elPedir(ruta, { metodo: 'POST', binario: true, json: { text: t[2] + ' ' + texto, model_id: 'eleven_v3', language_code: 'es', voice_settings: { stability: 0.5 } } }); }
      catch (e) { if (!e.codigo || e.codigo >= 500) throw e; }   // si el modelo expresivo no está disponible, se usa el normal
    }
    return elPedir(ruta, { metodo: 'POST', binario: true, json: { text: texto, model_id: 'eleven_multilingual_v2', voice_settings: ajustes } });
  }
  let elQuedan = null, elLeido = 0, elRechazada = false;
  /** Caracteres que quedan este mes: se leen solos al ver la sección (máximo una vez por minuto) */
  function elCuenta() {
    if (!elClave() || Date.now() - elLeido < 60000) return;
    elLeido = Date.now();
    elPedir('/user/subscription').then((d) => {
      elQuedan = Math.max(0, (d.character_limit || 0) - (d.character_count || 0));
      const el = $('vtCuenta'); if (el) el.textContent = elQuedan.toLocaleString('es-CO');
    }).catch((e) => { if (e.rechazada) { elRechazada = true; pintar(); } else { elLeido = Date.now() - 50000; const el = $('vtCuenta'); if (el && elQuedan == null) el.textContent = 'Sin internet'; } });
  }
  function elConectar(volver) {
    abrirModal(`<h3>Voz natural</h3>
      <input type="password" id="elClave" class="pt-campo" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Clave">
      <div id="vtEstado" class="vt-estado" aria-live="polite"></div>
      <button class="btn" id="elOk">Guardar</button><button class="btn2" id="elNo">Volver</button>`);
    $('elNo').onclick = volver;
    $('elOk').onclick = async () => {
      const k = $('elClave').value.trim();
      if (!k) { $('elClave').focus(); return; }
      const est = $('vtEstado'); $('elOk').disabled = true; est.innerHTML = '<span>Comprobando…</span>';
      const ant = elClave(); cfg.ajustes.vozClave = k;
      try { await elPedir('/voices'); elRechazada = false; elLeido = 0; guardar(true); toast('Voz natural activada'); elElegirVoz(volver); }
      catch (e) { cfg.ajustes.vozClave = ant; if ($('vtEstado')) { est.innerHTML = '<span class="vt-error">' + esc(e.message) + '</span>'; $('elOk').disabled = false; } }
    };
    setTimeout(() => { try { $('elClave').focus(); } catch (e) { } }, 60);
  }
  let elMuestra = null;
  function elOir(url) { try { if (elMuestra) elMuestra.pause(); elMuestra = new Audio(url); elMuestra.play(); } catch (e) { } }
  function elElegirVoz(volver, pestana) {
    pestana = 'mias';
    abrirModal(`<h3>Escoge la voz</h3>
      <div id="elLista" class="vt-lista"><div class="vt-estado"><span>Buscando voces…</span></div></div>
      <button class="btn2" id="elNo">Volver</button>`);
    document.querySelectorAll('#modalCaja .seg button').forEach((x) => { x.onclick = () => elElegirVoz(volver, x.dataset.p); });
    $('elNo').onclick = volver;
    const pintarLista = (voces, compartidas) => {
      const L = $('elLista'); if (!L) return;
      if (!voces.length) { L.innerHTML = '<div class="vt-estado"><span>' + (compartidas ? 'Sin resultados' : 'Sin voces en la cuenta') + '</span></div>'; return; }
      const actual = elGet('blElVoz');
      L.innerHTML = voces.map((v, i) => {
        const et = [v.genero, v.acento, v.edad].filter(Boolean).join(' · ');
        return `<div class="vt-voz${v.id === actual ? ' on' : ''}"><div class="vt-voz-t"><b>${esc(v.nombre)}</b><small>${esc(et)}</small></div>
          ${v.muestra ? `<button class="ic" data-oir="${i}" aria-label="Escuchar">${IC.play}</button>` : ''}<button class="vt-usar" data-usar="${i}">${v.id === actual ? 'En uso' : 'Usar'}</button></div>`;
      }).join('');
      L.querySelectorAll('[data-oir]').forEach((x) => { x.onclick = () => elOir(voces[+x.dataset.oir].muestra); });
      L.querySelectorAll('[data-usar]').forEach((x) => {
        x.onclick = async () => {
          const v = voces[+x.dataset.usar]; x.disabled = true; x.textContent = '…';
          try {
            let id = v.id;
            if (compartidas) {
              const r = await elPedir('/voices/add/' + encodeURIComponent(v.dueno) + '/' + encodeURIComponent(v.id), { metodo: 'POST', json: { new_name: v.nombre } });
              id = r.voice_id || id;
            }
            Object.assign(cfg.ajustes, { vozId: id, vozNombre: v.nombre }); guardar(true); if (elMuestra) elMuestra.pause(); toast('Voz escogida: ' + v.nombre); volver();
          } catch (e) { toast(e.message, 4500); x.disabled = false; x.textContent = 'Usar'; }
        };
      });
    };
    const generoEs = (g) => ({ male: 'Hombre', female: 'Mujer' })[String(g || '').toLowerCase()] || '';
    const edadEs = (a) => ({ young: 'Joven', middle_aged: 'Adulto', middle: 'Adulto', old: 'Mayor' })[String(a || '').toLowerCase()] || '';
    const esColombiana = (v) => /colomb|paisa|bogot|medell|caleñ|costeñ|barranquill/i.test([v.accent, v.locale, v.name, v.description, v.descriptive].join(' '));
    if (pestana === 'mias') {
      elPedir('/voices').then((d) => {
        const vs = (d.voices || []).filter((v) => v.category === 'generated' || v.category === 'cloned' || v.category === 'premade' || v.is_owner).map((v) => ({ id: v.voice_id, nombre: v.name, genero: generoEs(v.labels && v.labels.gender), acento: (v.labels && v.labels.accent) || '', edad: edadEs(v.labels && v.labels.age), muestra: v.preview_url, col: esColombiana(Object.assign({}, v, v.labels || {})) + (v.category === 'generated' || v.category === 'cloned' ? 2 : 0) }));
        vs.forEach((v) => { v.nombre = v.nombre.replace(/^Bolirana · /, ''); });
        vs.sort((a, b) => (b.col - a.col) || a.nombre.localeCompare(b.nombre));
        pintarLista(vs, false);
      }).catch((e) => { const L = $('elLista'); if (L) L.innerHTML = '<div class="vt-estado"><span class="vt-error">' + esc(e.message) + '</span></div>'; });
    } else {
      Promise.all([
        elPedir('/shared-voices?page_size=100&language=es&search=colombia').catch(() => ({ voices: [] })),
        elPedir('/shared-voices?page_size=100&language=es&accent=colombian').catch(() => ({ voices: [] })),
      ]).then(([a, b]) => {
        const vistos = {}, vs = [];
        (a.voices || []).concat(b.voices || []).forEach((v) => {
          if (vistos[v.voice_id] || !esColombiana(v)) return; vistos[v.voice_id] = 1;
          vs.push({ id: v.voice_id, dueno: v.public_owner_id, nombre: v.name, genero: generoEs(v.gender), acento: 'Colombiana', edad: edadEs(v.age), muestra: v.preview_url, uso: v.cloned_by_count || v.usage_character_count_1y || 0 });
        });
        vs.sort((x, y) => y.uso - x.uso);
        pintarLista(vs.slice(0, 40), true);
      });
    }
  }
  /** dest: a dónde se guarda (el nombre de un perfil). Sin él, va a las grabaciones de los sonidos */
  function vozPorTexto(slot, titulo, textoInicial, tonoInicial, dest) {
    const reabrir = (t) => vozPorTexto(slot, titulo, t !== undefined ? t : ($('vtTexto') ? $('vtTexto').value : textoInicial), tono, dest);
    let tono = tonoInicial || 'normal';
    const nomVoz = elGet('blElVozNombre');
    if (!elClave()) { cerrarModal(); toast('Falta la clave de voz natural en Más'); return; }
    abrirModal(`<h3>${esc(titulo)}</h3>
      <div class="vt-fila"><div class="vt-voz-t"><b>${esc(nomVoz || 'Escoger voz')}</b></div><button class="vt-usar" id="vtVoz">Cambiar</button></div>
      <div class="seg" id="vtTono">${TONOS.map((t) => `<button data-t="${t[0]}" class="${t[0] === tono ? 'on' : ''}">${t[1]}</button>`).join('')}</div>
      <textarea id="vtTexto" class="pt-campo vt-texto" rows="3" maxlength="240" placeholder="Lo que dice la voz">${esc(textoInicial || '')}</textarea>
      <div id="vtEstado" class="vt-estado" aria-live="polite"></div>
      <button class="btn" id="vtGenerar">${IC.voz} Generar</button><button class="btn2" id="vtCancel">Cancelar</button>
      <p class="vt-credito">Voz: ElevenLabs</p>`);
    $('vtCancel').onclick = () => { if (elMuestra) elMuestra.pause(); cerrarModal(); };
    document.querySelectorAll('#vtTono button').forEach((x) => { x.onclick = () => { tono = x.dataset.t; document.querySelectorAll('#vtTono button').forEach((y) => y.classList.toggle('on', y === x)); }; });
    if ($('vtVoz')) $('vtVoz').onclick = () => { const t = $('vtTexto').value; elElegirVoz(() => reabrir(t)); };
    if (!elGet('blElVoz')) { setTimeout(() => elElegirVoz(() => reabrir(textoInicial)), 0); return; }
    if (!$('vtGenerar')) return;
    $('vtGenerar').onclick = async () => {
      const texto = $('vtTexto').value.trim(); if (!texto) { $('vtTexto').focus(); return; }
      const est = $('vtEstado'), bt = $('vtGenerar'); bt.disabled = true;
      try {
        est.innerHTML = '<span>Generando…</span>';
        const blob = await elGenerar(textoParaVoz(texto), tono), ext = 'mp3'; elLeido = 0;
        if (!$('vtEstado')) return;
        vozVistaPrevia(slot, titulo, texto, tono, blob, ext, dest);
      } catch (e) {
        console.warn(e);
        if ($('vtEstado')) {
          est.innerHTML = '<span class="vt-error">' + esc(e.message) + '</span>';
          bt.disabled = false;
        }
      }
    };
    setTimeout(() => { try { $('vtTexto').focus(); } catch (e) { } }, 60);
  }
  function vozVistaPrevia(slot, titulo, texto, tono, blob, ext, dest) {
    const u = URL.createObjectURL(blob);
    abrirModal(`<h3>${esc(titulo)}</h3><div class="sub">«${esc(texto)}»</div>
      <audio controls src="${u}" class="vt-audio"></audio>
      <button class="btn" id="vtOk">Guardar en la máquina</button><button class="btn2" id="vtProbar">Guardar y oír en la máquina</button>
      <button class="btn2" id="vtOtra">Cambiar</button><button class="btn2" id="vtNo">Cancelar</button>`);
    try { new Audio(u).play(); } catch (e) { }
    const guardarVoz = async (probar) => {
      try {
        toast('Guardando…', 6000);
        if (dest) { await dest.subir(blob, ext); await dest.refrescar(); }
        else { const p = await asegurarPropio(); await api.subirAPaquete(p.id, slot, blob, ext); await cargarPaquetes(); await guardar(true); }
        cerrarModal(); toast('Guardado: ya suena en la máquina'); pintar();
        if (probar && enBolirana()) dest ? dest.probar() : cmd('probar', { slot, origen: 'biblioteca' });
      } catch (e) { toast('No se pudo guardar en la máquina'); }
    };
    $('vtOk').onclick = () => guardarVoz(false); $('vtProbar').onclick = () => guardarVoz(true);
    $('vtOtra').onclick = () => vozPorTexto(slot, titulo, texto, tono, dest); $('vtNo').onclick = cerrarModal;
  }
  /** La cuenta regresiva completa (5 a 1) con la voz natural escogida, de una sola vez */
  let creandoCuenta = false;
  async function crearCuenta(btn) {
    if (creandoCuenta) return;
    if (!elGet('blElVoz')) { elElegirVoz(() => { cerrarModal(); if (elGet('blElVoz')) crearCuenta(); }); return; }
    creandoCuenta = true; if (btn) btn.disabled = true;
    try {
      // Primero se crean todas; solo si están las cinco se guardan: nunca queda mitad con una voz y mitad con otra
      const L = [];
      for (let n = 5; n >= 1; n--) { toast('Creando el ' + n + '…', 20000); L.push(['cuenta_' + n, await elGenerar(B.textoVoz('cuenta_' + n, {}, 'es'), 'emocion')]); }
      toast('Guardando…', 9000);
      const p = await asegurarPropio();
      for (const x of L) await api.subirAPaquete(p.id, x[0], x[1], 'mp3');
      await cargarPaquetes(); await guardar(true); elLeido = 0;
      toast('Cuenta regresiva lista');
    } catch (e) { toast(e.message || 'No se pudo crear', 4500); }
    creandoCuenta = false; pintar();
  }
  function subirPropio(slot) {
    elegirArchivo('audio/*', async (f) => {
      toast('Subiendo…', 9000);
      try { const p = await asegurarPropio(); await api.subirAPaquete(p.id, slot, f, ext(f)); await cargarPaquetes(); guardar(true); toast('Guardado: ya suena en la máquina'); pintar(); }
      catch (e) { toast('No se pudo subir (máx. 30 MB)'); }
    });
  }
  const abiertasSon = new Set();
  // Momentos agrupados (cada grupo se abre y se cierra)
  const GRUPOS_MOMENTO = [
    ['puntos', 'Voz de los puntos', (x) => /^voz_v/.test(x)],
    ['celebra', 'Celebraciones de tiros', (x) => /^cel_(rana|botella|ranita|alto|monona)$/.test(x)],
    ['ganar', 'Ganador y meta', (x) => x === 'cel_ganador' || x === 'gano' || x === 'llego'],
    ['turno', 'Turnos, inicio y menú', (x) => x === 'turno' || x === 'inicio' || x === 'menu'],
    ['fallos', 'Fallos y castigos', (x) => x === 'blanqueo' || x === 'perdida' || x === 'se_paso'],
    ['cuenta', 'Cuenta regresiva del desafío', (x) => /^cuenta_/.test(x)],
    ['otros', 'Lotería y desafíos', () => true],
  ];
  function resumenAsig(slot) {
    if (grabacionPropia(slot)) return 'Tu grabación';
    const L = B.asignacion(cfg, slot);
    if (!L.length && (slot === 'cel_botella' || slot === 'cel_alto')) return 'Incluido en el sonido de los puntos';
    if (!L.length) return /^cel_/.test(slot) ? 'Sin sonido' : 'Voz sintética';
    const mv = /^voz_v(\d+)$/.exec(slot);
    if (mv && L.length === 1 && L[0] === 'puntos_' + mv[1]) { const c = B.clipBiblioteca(L[0]); return c && c.dur >= 7 ? 'Voz original con celebración y música' : 'Voz original'; }
    if (slot === 'cel_rana') return L.slice(0, 3).map(nombreClip).join(', ') + ' · al azar, después de la voz del puntaje';
    const t = L.slice(0, 3).map(nombreClip).join(', ') + (L.length > 3 ? ' +' + (L.length - 3) : '');
    return L.length > 1 ? t + ' · al azar' : t;
  }
  function vSonidos() {
    if (paqs === null) { cargarPaquetes(); return '<h1>Sonidos</h1><p class="ayuda">Cargando…</p>'; }
    if (sonVista) { const p = paqs.find((x) => x.id === sonVista); if (p) return vPaquete(p); sonVista = null; }
    const aj = cfg.ajustes, f = aj.fuenteSonido || 'biblioteca';
    const act = paqs.find((x) => x.id === aj.paqueteSonidos);
    const ayudaF = {
      biblioteca: 'Suenan los sonidos de fábrica de la máquina. Abajo eliges qué suena en cada momento.',
      paquete: 'Suenan las grabaciones del paquete elegido.' + (aj.completarConBiblioteca ? ' Lo que no tenga suena con la biblioteca.' : ' Lo que no tenga suena con la voz sintética.'),
      sintetica: 'Voz del Android de la máquina con música generada.'
    }[f];
    const eventos = B.slots(cfg).filter((x) => x.grupo === 'voz' || x.grupo === 'cel').concat([{ slot: 'menu', etiqueta: 'Moverse en el menú' }]);
    return `<h1>Sonidos</h1>
      <div class="seg"><button data-a="fuente" data-v="biblioteca" class="${f === 'biblioteca' ? 'on' : ''}">Biblioteca</button><button data-a="fuente" data-v="paquete" class="${f === 'paquete' ? 'on' : ''}">Mi paquete</button><button data-a="fuente" data-v="sintetica" class="${f === 'sintetica' ? 'on' : ''}">Voz sintética</button></div>
      <p class="ayuda">${ayudaF}</p>
      ${f === 'paquete' ? `<div class="card">
        ${paqs.length ? paqs.map((p) => `<div class="fila" style="border:0;padding-left:0;background:none"><button class="radio${p.id === aj.paqueteSonidos ? ' on' : ''}" data-a="usarPaq" data-id="${esc(p.id)}" aria-label="Usar ${esc(p.nombre)}"></button><span class="t">${esc(p.nombre)}<small>${nSon(p)} ${nSon(p) === 1 ? "sonido" : "sonidos"}${p.id === aj.paqueteSonidos ? ' · en uso' : ''}</small></span><button class="ic" data-a="editarPaq" data-id="${esc(p.id)}" aria-label="Editar">${IC.mic}</button></div>`).join('') : '<p class="ayuda" style="margin:0">Aún no hay paquetes. Crea uno y graba tus voces.</p>'}
        ${!act && paqs.length ? '<p class="ayuda" style="color:var(--ac)">Elige qué paquete usar.</p>' : ''}
        <div class="fila" style="border:0;padding-left:0;background:none"><span class="t">Completar con la biblioteca<small>Lo que el paquete no tenga</small></span>${sw(aj.completarConBiblioteca, 'tog', 'data-k="completarConBiblioteca"')}</div></div>` : ''}
      <div class="grid2"><button class="btn2" data-a="nuevoPaq">+ Crear paquete</button><button class="btn2" data-a="importarPaq">${IC.file} Importar</button></div>
      <h2>General</h2>
      <div class="card"><div class="fila" style="border:0;padding-left:0;background:none"><span class="t">Música en las celebraciones<small>${f === 'biblioteca' ? 'Los sonidos de fábrica ya traen su música' : f === 'paquete' ? 'Usa la música del paquete' : 'Música generada'}</small></span>${sw(aj.musicaCelebracion, 'tog', 'data-k="musicaCelebracion"')}</div>
      <div class="fila" style="border:0;padding-left:0;background:none"><span class="t">Anunciar el turno</span>${sw(aj.decirTurno, 'tog', 'data-k="decirTurno"')}</div>
      ${deslizador('volVoz', 'Volumen de las voces', IC.voz)}
      ${deslizador('volMusica', 'Volumen de la música', IC.nota)}
      <div class="fila" style="border:0;padding-left:0;background:none"><span class="t">Celebrar tiros desde<small>Los tiros de este puntaje o más tienen celebración</small></span><select data-a="sel" data-k="celebrarDesde">${B.valoresUnicos(cfg).slice().sort((a, b) => a - b).map((v) => `<option value="${v}"${Number(aj.celebrarDesde) === v ? ' selected' : ''}>${v} puntos</option>`).join('')}</select></div></div>
      <h2>Qué suena en cada momento</h2>
      <p class="ayuda">${IC.cel.replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-3px"')} suena en el celular · ${IC.play.replace('<svg', '<svg style="width:14px;height:14px;vertical-align:-2px"')} suena en la bolirana.</p>
      ${(() => {
        const usados = new Set();
        return GRUPOS_MOMENTO.map(([gid, gtit, f]) => {
          const L = eventos.filter((e) => !usados.has(e.slot) && f(e.slot)); L.forEach((e) => usados.add(e.slot));
          if (!L.length) return '';
          const propios = L.filter((e) => grabacionPropia(e.slot)).length;
          return `<details class="card"${abiertasSon.has(gid) ? ' open' : ''} data-son="${gid}"><summary><span class="t"><b>${esc(gtit)}</b><small>${L.length} ${L.length === 1 ? 'momento' : 'momentos'}${propios ? ' · <span style="color:#3DDC84">' + propios + ' con tu voz</span>' : ''}</small></span></summary>
            ${L.map((e) => `<div class="fila" style="border:0;padding-left:0;background:none"><span class="t" data-a="asignar" data-s="${e.slot}" data-e="${esc(e.etiqueta)}" style="cursor:pointer">${esc(e.etiqueta)}<small>${grabacionPropia(e.slot) ? '<span style="color:#3DDC84">Tu versión</span>' : esc(resumenAsig(e.slot))}</small></span>
              <button class="ic" data-a="oir" data-s="${e.slot}" data-o="biblioteca" aria-label="Escuchar en el celular">${IC.cel}</button><button class="ic" data-a="probar" data-s="${e.slot}" data-o="biblioteca" aria-label="Escuchar en la bolirana">${IC.play}</button>${e.slot === 'menu' ? '' : `<button class="ic${grabacionPropia(e.slot) ? ' on' : ''}" data-a="personalizar" data-s="${e.slot}" data-e="${esc(e.etiqueta)}" aria-label="Grabar o subir mi versión">${IC.mic}</button>`}</div>`).join('')}${gid === 'cuenta' && elClave() ? `<button class="btn2" data-a="cuentaVoz">${IC.voz} Crear las 5 con voz natural</button>` : ''}</details>`;
        }).join('');
      })()}
      <button class="btn2" data-a="fabrica">Volver a lo de fábrica</button>
      <h2>Biblioteca de sonidos</h2>
      ${Object.keys(B.CATEGORIAS).map((c) => `<details class="card" data-son="bib_${c}"${abiertasSon.has('bib_' + c) ? ' open' : ''}><summary><span class="t"><b>${esc(B.CATEGORIAS[c])}</b><small>${B.BIBLIOTECA.filter((x) => x.cat === c).length} ${B.BIBLIOTECA.filter((x) => x.cat === c).length === 1 ? 'sonido' : 'sonidos'}</small></span></summary>
        ${B.BIBLIOTECA.filter((x) => x.cat === c).map((x) => `<div class="fila" style="border:0;padding-left:0;background:none"><span class="t">${esc(x.nombre)}<small>${grabacionPropia('bib_' + x.id) ? '<span style="color:#3DDC84">Tu versión</span>' : x.dur.toFixed(1) + ' s'}</small></span><button class="ic" data-a="oirAqui" data-c="${x.id}" aria-label="Escuchar en el celular">${IC.cel}</button><button class="ic" data-a="probarClip" data-c="${x.id}" aria-label="Escuchar en la bolirana">${IC.play}</button><button class="ic${grabacionPropia('bib_' + x.id) ? ' on' : ''}" data-a="personalizar" data-s="bib_${x.id}" data-e="${esc(x.nombre)}" data-b="1" aria-label="Grabar o subir mi versión">${IC.mic}</button></div>`).join('')}</details>`).join('')}`;
  }
  /** Deslizador de volumen: barra con relleno, porcentaje visible y botones − / + */
  const RANGOS = { brillo: [0.1, 1.6, 0.1] };
  const rangoDe = (k) => RANGOS[k] || [0, 1, 0.05];
  /** Cuánto de la barra va lleno (el brillo no empieza en 0 ni termina en 100) */
  const lleno = (k, v) => Math.round((v - rangoDe(k)[0]) / (rangoDe(k)[1] - rangoDe(k)[0]) * 100) + '%';
  function deslizador(k, titulo, icono) {
    const v = Math.round((Number(cfg.ajustes[k]) || 0) * 100), [mi, ma, pa] = rangoDe(k);
    return `<div class="vol"><div class="vol-top"><span class="vol-ic">${icono}</span><span class="t">${titulo}</span><b class="vol-v" id="v-${k}">${v}%</b></div>
      <div class="vol-ctl"><button class="ic mini" data-a="volPaso" data-k="${k}" data-s="-1" aria-label="Bajar">−</button>
      <input type="range" class="rango" min="${mi}" max="${ma}" step="${pa}" value="${v / 100}" data-a="rango" data-k="${k}" style="--p:${lleno(k, v / 100)}" aria-label="${titulo}">
      <button class="ic mini" data-a="volPaso" data-k="${k}" data-s="1" aria-label="Subir">+</button></div></div>`;
  }
  function vPaquete(p) {
    const L = B.slots(cfg), aj = cfg.ajustes;
    const grupo = (g, t, ayuda) => `<h2>${t}</h2><p class="ayuda">${ayuda}</p>` + L.filter((x) => x.grupo === g).map((x) => {
      const tiene = !!(p.sonidos || {})[x.slot];
      const sin = x.musica ? 'Música generada' : aj.completarConBiblioteca ? (B.asignacion(cfg, x.slot).length ? 'Usa la biblioteca' : x.grupo === 'voz' ? 'Voz sintética' : 'Sin sonido') : (x.grupo === 'cel' || x.grupo === 'celv' ? 'Sin sonido' : 'Voz sintética');
      return `<div class="fila"><span class="t">${esc(x.etiqueta)}<small>${tiene ? '<span style="color:#3DDC84">Grabado</span>' : esc(sin)}${x.detalle ? ' · ' + esc(x.detalle) : ''}</small></span>
        ${tiene ? `<button class="ic" data-a="oir" data-s="${x.slot}" data-o="paquete" data-p="${esc(p.id)}" aria-label="Escuchar en el celular">${IC.cel}</button><button class="ic" data-a="probar" data-s="${x.slot}" data-o="paquete" data-p="${esc(p.id)}" aria-label="Escuchar en la bolirana">${IC.play}</button>` : ''}
        ${x.musica ? '' : `<button class="ic rojo" data-a="grabar" data-s="${x.slot}" data-e="${esc(x.etiqueta)}" data-p="${esc(p.id)}" aria-label="Grabar">${IC.mic}</button>`}
        <button class="ic" data-a="subirSon" data-s="${x.slot}" data-p="${esc(p.id)}" aria-label="Subir archivo">${IC.file}</button>
        ${tiene ? `<button class="ic" data-a="borrarSon" data-s="${x.slot}" data-p="${esc(p.id)}" aria-label="Borrar">${IC.del}</button>` : ''}</div>`;
    }).join('');
    return `<button class="btn2" data-a="volverSon" style="margin-top:0">← Sonidos</button>
      <h1>Paquete</h1>
      <div class="fila"><span class="t">Nombre</span><input type="text" value="${esc(p.nombre)}" data-a="nombrePaq" data-id="${esc(p.id)}" maxlength="40" style="width:60%"></div>
      <p class="ayuda">${nSon(p) === 1 ? "1 sonido grabado" : nSon(p) + " sonidos grabados"}</p>
      <div class="grid2"><button class="btn" data-a="usarPaq" data-id="${esc(p.id)}">${aj.fuenteSonido === 'paquete' && aj.paqueteSonidos === p.id ? 'En uso' : 'Usar este paquete'}</button><button class="btn2" data-a="exportarPaq" data-id="${esc(p.id)}">${IC.file} Exportar</button></div>
      ${grupo('voz', 'Voz que canta el puntaje', 'Lo que se dice en cada tiro.')}
      ${grupo('cel', 'Celebraciones y avisos', 'Suenan después del puntaje.')}
      ${grupo('celv', 'Celebración por puntaje (opcional)', 'Si grabas una, reemplaza la celebración general de ese puntaje.')}
      ${grupo('mus', 'Música', 'Sube una canción (mp3 o m4a). Sin canción, suena la música generada.')}
      <button class="btn2 peligro" data-a="borrarPaq" data-id="${esc(p.id)}">Borrar este paquete</button>`;
  }
  function modalAsignar(slot, titulo) {
    const sel = new Set(B.asignacion(cfg, slot));
    const opciones = (slot === 'turno' ? [{ id: '@jugador', nombre: 'Número del jugador (Jugador 1–16)', cat: 'jugadores' }] : []).concat(B.BIBLIOTECA.filter((x) => slot !== 'turno' || x.cat !== 'jugadores'));
    abrirModal(`<h3>${esc(titulo)}</h3><div class="sub">Elige uno o varios sonidos. Sin ninguno: ${/^cel_/.test(slot) ? 'no suena nada' : 'habla la voz sintética'}.</div>
      <div style="max-height:52vh;overflow:auto;margin:8px 0">${Object.keys(B.CATEGORIAS).map((c) => { const L = opciones.filter((x) => x.cat === c); return L.length ? `<div class="ayuda" style="margin:10px 0 4px"><b>${esc(B.CATEGORIAS[c])}</b></div>` + L.map((x) => `<label class="fila" style="padding:6px 8px"><input type="checkbox" value="${x.id}"${sel.has(x.id) ? ' checked' : ''} style="width:22px;height:22px;margin-right:10px"><span class="t">${esc(x.nombre)}</span>${x.id[0] === '@' ? '' : `<button type="button" class="ic" data-a="oirAqui" data-c="${x.id}" aria-label="Escuchar en el celular">${IC.cel}</button><button type="button" class="ic" data-a="probarClip" data-c="${x.id}" aria-label="Escuchar en la bolirana">${IC.play}</button>`}</label>`).join('') : ''; }).join('')}</div>
      <button class="btn" id="asigOk">Guardar</button><button class="btn2" id="asigFab">De fábrica</button><button class="btn2" id="asigCancel">Cancelar</button>`);
    $('asigOk').onclick = () => { const L = Array.from(document.querySelectorAll('#modalCaja input[type=checkbox]:checked')).map((x) => x.value); cfg.ajustes.asignacion = Object.assign({}, cfg.ajustes.asignacion, { [slot]: L }); guardar(true); cerrarModal(); pintar(); };
    $('asigFab').onclick = () => { const a = Object.assign({}, cfg.ajustes.asignacion); delete a[slot]; cfg.ajustes.asignacion = a; guardar(true); cerrarModal(); pintar(); };
    $('asigCancel').onclick = cerrarModal;
  }
  let audioAqui = null, marcaT = null;
  /** El botón queda "sonando" (animado) mientras suena. */
  function marcar(btn, ms) {
    document.querySelectorAll('.sonando').forEach((x) => x.classList.remove('sonando'));
    if (!btn) return; btn.classList.add('sonando'); clearTimeout(marcaT);
    marcaT = setTimeout(quitarMarca, ms || 15000);
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { }
  }
  function quitarMarca() { clearTimeout(marcaT); document.querySelectorAll('.sonando').forEach((x) => x.classList.remove('sonando')); }
  /** Suena en este aparato, dentro del mismo toque (iPhone no deja sonar después). */
  function sonarUrl(url) {
    try { if (audioAqui) audioAqui.pause(); if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { }
    const tocar = (u) => { audioAqui = new Audio(u); audioAqui.volume = Number(cfg.ajustes.volVoz) || 1; audioAqui.onended = quitarMarca; audioAqui.onerror = quitarMarca; const p = audioAqui.play(); if (p && p.catch) p.catch(() => { quitarMarca(); toast('Toca otra vez para escuchar'); }); };
    if (N) { toast('Cargando…', 3000); api.medio(url).then((u) => { toast('', 1); tocar(u); }).catch(() => toast('No se pudo traer el sonido de la máquina')); }
    else tocar(url);
  }
  /** ¿Hay una bolirana (o pantalla del juego) que pueda sonar? */
  function enBolirana() {
    if (B.WEB && !(estado && estado.vivo && Date.now() - estado.vivo < 12000)) { toast('La pantalla del juego no está abierta. Usa los audífonos para escuchar en el celular.', 3500); return false; }
    return true;
  }
  function hablarAqui(texto) {
    if (!window.speechSynthesis || !texto) { toast('Este navegador no tiene voz sintética'); return; }
    try { if (audioAqui) audioAqui.pause(); speechSynthesis.cancel(); } catch (e) { }
    const u = new SpeechSynthesisUtterance(texto); u.onend = quitarMarca; u.onerror = quitarMarca; u.lang = ({ es: 'es-CO', en: 'en-US', fr: 'fr-FR' })[cfg.ajustes.idioma] || 'es-CO';
    speechSynthesis.speak(u);
  }
  /** Lo mismo que sonaría en la máquina para ese momento, pero aquí. */
  function sonarAqui(slot, origen, paqId) {
    const aj = cfg.ajustes, vars = { nombre: (cfg.jugadores[0] && cfg.jugadores[0].nombre) || 'Jugador', valor: (/^voz_v(\d+)$/.exec(slot) || [])[1] || '', n: 1 };
    const f = origen || aj.fuenteSonido || 'biblioteca';
    const gp = f !== 'sintetica' && origen !== 'paquete' ? grabacionPropia(slot) : null;
    if (gp && !(f === 'paquete' && B.urlPaquete((paqs || []).find((x) => x.id === (paqId || aj.paqueteSonidos)), slot))) return sonarUrl(B.urlPaquete(gp, slot));
    if (f === 'paquete') {
      const p = (paqs || []).find((x) => x.id === (paqId || aj.paqueteSonidos));
      const u = B.urlPaquete(p, slot); if (u) return sonarUrl(u);
      if (origen === 'paquete') return toast('Sin grabación');
    }
    if (f !== 'sintetica') {
      const ids = B.asignacion(cfg, slot).map((id) => (id === '@jugador' ? 'jugadores_1' : id)).filter((id) => B.clipBiblioteca(id));
      if (ids.length) return sonarUrl(urlBib(ids[Math.floor(Math.random() * ids.length)]));
      if (slot === 'cel_botella' || slot === 'cel_alto') {
        const h = slot === 'cel_botella' ? cfg.tablero.find((x) => x.tipo === 'botella') : cfg.tablero.slice().sort((a, b) => b.valor - a.valor).find((x) => x.tipo === 'hueco');
        if (h) return sonarAqui('voz_v' + h.valor, origen, paqId);
      }
      if (/^cel_/.test(slot)) return toast(resumenAsig(slot));
    }
    if (/^mus_/.test(slot)) return toast('Música generada: suena en la pantalla del juego');
    hablarAqui(B.textoVoz(slot, vars, aj.idioma));
  }
  function oirAqui(id) { sonarUrl(urlBib(id)); }
  async function exportarPaquete(id) {
    const p = paqs.find((x) => x.id === id); if (!p) return;
    try {
      toast('Preparando el paquete…', 20000);
      const bytes = await api.exportarPaquete(id);
      const nombre = (p.nombre || 'paquete').replace(/[^A-Za-z0-9áéíóúñÁÉÍÓÚÑ _-]/g, '').trim().replace(/\s+/g, '-') + '.blsonidos';
      if (N && N.guardarArchivo) { N.guardarArchivo(nombre, B.bytesAb64(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)), 'application/zip'); toast('Elige dónde guardarlo', 2500); }
      else { const u = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' })); const el = document.createElement('a'); el.href = u; el.download = nombre; document.body.appendChild(el); el.click(); el.remove(); toast('Paquete descargado'); }
    } catch (e) { toast('No se pudo exportar'); }
  }
  window.__archivoGuardado = (ok) => toast(ok ? 'Paquete guardado' : 'No se guardó el paquete', 2500);

  // ============================================================ LIGA
  /** Quién puede ocupar un puesto: en las rondas jugadas en la máquina, los que jugaron; en las anotadas a mano, todos */
  function opcionesRonda(r, todos) { return r.jugaron && r.jugaron.length ? Array.from(new Set(r.jugaron.concat(r.resultados))).filter(Boolean) : todos; }
  const MESES_L = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  /** Calendario de la app para la fecha de una ronda: se toca el día y queda guardado */
  function calendario(ri, anio, mes) {
    const r = cfg.liga.rondas[ri]; if (!r) return;
    const hoy = B.fechaISO(), sel = /^\d{4}-\d\d-\d\d$/.test(r.fecha || '') ? r.fecha : '';
    if (anio == null) { const b = (sel || hoy).split('-'); anio = +b[0]; mes = +b[1] - 1; }
    const primero = (new Date(anio, mes, 1).getDay() + 6) % 7, dias = new Date(anio, mes + 1, 0).getDate(), otras = {};
    cfg.liga.rondas.forEach((x, i) => { if (i !== ri && x.fecha) (otras[x.fecha] = otras[x.fecha] || []).push(x.n); });
    const h = hoy.split('-'), ultimo = anio === +h[0] && mes === +h[1] - 1;
    let c = '';
    for (let k = 0; k < 42; k++) {
      const d = k - primero + 1; if (d < 1 || d > dias) { c += '<span></span>'; continue; }
      const f = B.fechaISO(new Date(anio, mes, d)), o = otras[f];
      c += `<button data-f="${f}" class="${f === sel ? 'sel' : ''}${f === hoy ? ' hoy' : ''}"${f > hoy ? ' disabled' : ''} aria-label="${d} de ${MESES_L[mes].toLowerCase()}">${d}${o ? `<i>R${o.length > 1 ? o[0] + '+' : o[0]}</i>` : ''}</button>`;
    }
    abrirModal(`<div class="cal"><h3>Fecha de la ronda ${r.n}</h3>
      <div class="cal-mes"><button class="ic" id="calAnt" aria-label="Mes anterior">${IC.izq}</button><b>${MESES_L[mes]} ${anio}</b><button class="ic" id="calSig" aria-label="Mes siguiente"${ultimo ? ' disabled' : ''}>${IC.der}</button></div>
      <div class="cal-sem">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}</div><div class="cal-dias">${c}</div>
      <div class="grid2"><button class="btn2" id="calNo">Cancelar</button><button class="btn" id="calHoy">Hoy</button></div></div>`);
    const poner = (f) => { r.fecha = f; cerrarModal(); guardar(); pintar(); };
    $('calAnt').onclick = () => { const d = new Date(anio, mes - 1, 1); calendario(ri, d.getFullYear(), d.getMonth()); };
    $('calSig').onclick = () => { const d = new Date(anio, mes + 1, 1); calendario(ri, d.getFullYear(), d.getMonth()); };
    $('calNo').onclick = cerrarModal; $('calHoy').onclick = () => poner(hoy);
    document.querySelectorAll('#modalCaja [data-f]').forEach((b) => { b.onclick = () => poner(b.dataset.f); });
  }
  function vLiga() {
    const lg = cfg.liga, L = B.tablaLiga(lg), nombres = Array.from(new Set(cfg.jugadores.map((j) => j.nombre).concat(...lg.rondas.map((r) => r.resultados))));
    const pz = B.pozoLiga(lg);
    return `<h1>${esc(lg.nombre || 'Liga')}</h1>
      <div class="card on pozo"><span class="lb2">Pozo de la liga</span><b class="num">${B.pesos(pz.total)}</b>
        <span class="ayuda" style="margin:0">${(() => { const rv = pz.rondas.filter((r) => r.valor); return rv.length ? rv.length + (rv.length === 1 ? ' ronda' : ' rondas') + ' · cada ronda suma lo que pagaron los jugadores de la liga' : 'Aún no hay aportes registrados'; })()}</span></div>
      ${(() => { const dd = B.deudasLiga(lg); return dd.length ? `<div class="card deudas"><span class="lb2">Pendiente por cobrar · ${B.pesos(pz.pendiente)}</span>${dd.map((x) => `<div class="fila"><span class="t">${esc(x.nombre)}<small>Debe ${x.rondas.length === 1 ? 'la ronda ' : 'las rondas '}${x.rondas.join(', ')}</small></span><b class="num" style="font-size:18px;margin-right:8px">${B.pesos(x.total)}</b><button class="btn2 mini" data-a="saldarDeuda" data-n="${esc(x.nombre)}">Pagó</button></div>`).join('')}</div>` : ''; })()}
      ${L.map((x, i) => `<div class="fila${i === 0 ? ' card on' : ''}" style="${i === 0 ? 'margin-bottom:8px;padding:6px 8px 6px 14px' : ''}"><b class="num" style="width:34px;font-size:18px">${x.lugar}°</b><span class="t">${esc(x.nombre)}<small>${x.rondas} ${x.rondas === 1 ? 'ronda' : 'rondas'} · ${x.pos[0]} ${x.pos[0] === 1 ? 'primer puesto' : 'primeros puestos'}${x.empate ? ' · empate' : ''}</small></span><b class="num" style="font-size:20px">${fmt(x.puntos)}</b></div>`).join('') || '<p class="ayuda">Aún no hay rondas.</p>'}
      <button class="btn" data-a="jugarLiga">Jugar ronda ${lg.rondas.length + 1}</button>
      <h2>Rondas</h2>
      ${lg.rondas.map((r, ri) => `<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1">Ronda ${r.n}</b><button class="btn-fecha${r.fecha ? '' : ' sin'}" data-a="fecha" data-r="${ri}" aria-label="Fecha de la ronda ${r.n}">${IC.cal}<span>${r.fecha ? esc(B.fechaCorta(r.fecha)) : 'Poner fecha'}</span></button><button class="ic" data-a="borrarRonda" data-r="${ri}" aria-label="Borrar ronda">${IC.del}</button></div>
        ${r.resultados.map((n, pi) => `<div style="display:flex;align-items:center;gap:8px;margin-top:6px"><b style="width:30px" class="num">${pi + 1}°</b><select data-a="resultado" data-r="${ri}" data-p="${pi}" style="flex:1;min-width:0">${opcionesRonda(r, nombres).map((x) => `<option value="${esc(x)}"${x === n ? ' selected' : ''}>${esc(x)}</option>`).join('')}<option value=""${n ? '' : ' selected'}>Nadie</option></select><span class="ayuda" style="width:60px;text-align:right">${n ? '+' + fmt(lg.puntos[pi] || 0) : '—'}</span></div>`).join('')}
        ${r.jugaron ? `<div class="pago" style="flex-wrap:wrap"><span style="width:100%">Pagaron ${B.pagaronRonda(r)} de ${r.jugaron.length} × ${B.pesos(r.aporte != null ? r.aporte : lg.aporte)}</span>${r.jugaron.map((n) => { const debe = (r.deben || []).includes(n); return `<button class="chipliga${debe ? ' debe' : ''}" data-a="pagoDeuda" data-r="${ri}" data-n="${esc(n)}">${esc(n)} · ${debe ? 'Debe' : 'Pagó'}</button>`; }).join('')}<b class="num" style="margin-left:auto">${B.pesos(B.pagaronRonda(r) * (r.aporte != null ? Number(r.aporte) : Number(lg.aporte) || 0))}</b></div>` : `<div class="pago mano"><span>Pagaron</span><span class="paso"><button class="ic" data-a="pagaron" data-r="${ri}" data-s="-1" aria-label="Menos">−</button><b>${Number(r.pagaron) || 0}</b><button class="ic" data-a="pagaron" data-r="${ri}" data-s="1" aria-label="Más">+</button></span><span class="mu">× ${B.pesos(r.aporte != null ? r.aporte : lg.aporte)}</span><b class="num">${B.pesos((Number(r.pagaron) || 0) * (r.aporte != null ? Number(r.aporte) : Number(lg.aporte) || 0))}</b></div>`}</div></div>`).join('')}
      <button class="btn2" data-a="nuevaRonda">+ Anotar una ronda a mano</button>
      ${L.some((x) => x.puntos > 0) ? '<button class="btn2" data-a="terminarLiga">Terminar liga</button>' : ''}
      ${(lg.terminadas || []).length ? `<h2>Ligas terminadas</h2>${lg.terminadas.slice().reverse().map((t) => { const C = B.cierreLiga(t), c = C.campeones; return `<button class="card hl" data-a="verLiga" data-id="${esc(t.id)}"><span class="av">${avNombre(c[0] && c[0].nombre)}</span><span class="t">${esc(t.nombre)}<small>${c.length > 1 ? 'Campeones: ' : 'Campeón: '}${esc(c.map((x) => x.nombre).join(' y '))}</small><small>${rangoLiga(C)}</small></span><b>${B.pesos(C.pozo)}</b></button>`; }).join('')}` : ''}
      <h2>Puntos por puesto</h2>
      <div class="card" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px">${lg.puntos.map((p, i) => `<label style="font-size:12px;color:var(--mu);text-align:center">${i + 1}°<input type="number" value="${p}" data-a="ptsLiga" data-i="${i}" style="width:100%;margin-top:4px;text-align:center;padding:8px 2px"></label>`).join('')}</div>
      <div class="fila"><span class="t">Aporte por jugador<small>Lo pone cada jugador de la liga en cada ronda; el invitado no pone</small></span><input type="number" inputmode="numeric" step="500" min="0" value="${Number(lg.aporte) || 0}" data-a="aporteLiga" style="width:120px"></div>
      <div class="fila"><span class="t">Nombre de la liga</span><input type="text" value="${esc(lg.nombre)}" data-a="nombreLiga" style="width:55%"></div>`;
  }
  function avNombre(n) { return img(cfg.jugadores.find((j) => j.nombre === n) || { id: 'x', av: 1 }); }
  function rangoLiga(C) { const a = B.fechaCorta(C.desde), z = B.fechaCorta(C.hasta); return (a ? (a === z ? a : a + ' al ' + z) + ' · ' : '') + C.rondas + (C.rondas === 1 ? ' ronda' : ' rondas'); }
  function maquinaOcupada() { const st = estado || {}; return (st.pantalla === 'partida' && st.fase === 'jugando') || ['desafio', 'torneo', 'sorteo', 'foto'].includes(st.pantalla); }
  /** Guarda un cambio grande de la liga; si la máquina no lo recibe, todo queda como estaba */
  async function guardarLiga(antes) {
    clearTimeout(guardarT); guardarT = null;
    try { await api.guardar(cfg); return true; } catch (e) { cfg.liga = antes; toast('No se pudo guardar. Revisa la conexión con la máquina', 3000); pintar(); return false; }
  }
  function filasCierre(C) {
    const c = C.campeones, f = (x) => `<div class="tl-c"><span class="av">${avNombre(x.nombre)}</span><div><span class="lb2">Campeón</span><div class="n">${esc(x.nombre)}</div><span class="mu">${fmt(x.puntos)} puntos</span></div></div>`;
    const o = c.length > 1 ? [] : C.tabla.slice(1, 3);
    return c.map(f).join('') + `<div class="tl-p"><span>Pozo${c.length > 1 && C.pozo ? '<small>' + B.pesos(C.cada) + ' cada uno</small>' : ''}</span><b>${B.pesos(C.pozo)}</b></div>` +
      (o.length ? `<div class="tl-o">${o.map((x) => `<div><span class="av">${avNombre(x.nombre)}</span><span><b>${x.lugar}° ${esc(x.nombre)}</b><small>${fmt(x.puntos)} puntos</small></span></div>`).join('')}</div>` : '');
  }
  function modalTerminarLiga() {
    const lg = cfg.liga, C = B.cierreLiga(lg); if (!C.campeones.length) return;
    if (maquinaOcupada()) { toast('Hay una partida en juego. Termínala primero', 2600); return; }
    const dd = B.deudasLiga(lg), nom = lg.nombre || 'Liga', m = /^(.*?)(\d+)\s*$/.exec(nom), sig = m ? m[1] + (Number(m[2]) + 1) : nom + ' 2';
    abrirModal(`<h3>Terminar ${esc(nom)}</h3>${filasCierre(C)}
      ${dd.length ? `<div class="tl-d"><b>Falta cobrar ${B.pesos(C.pendiente)}</b>${dd.map((x) => `<span>${esc(x.nombre)} · ${B.pesos(x.total)}</span>`).join('')}</div>` : ''}
      <label class="tl-lb">Nombre de la liga que empieza<input id="tlNom" class="tl-nm" type="text" maxlength="24" value="${esc(sig)}"></label>
      <button class="btn" id="tlSi">${C.campeones.length > 1 ? 'Anunciar campeones' : 'Anunciar campeón'}</button><button class="btn2" id="tlNo">Volver</button>`);
    cargarImgs();
    $('tlNo').onclick = cerrarModal;
    $('tlSi').onclick = async () => {
      const b = $('tlSi'); if (b.disabled) return;
      if (maquinaOcupada()) { toast('Hay una partida en juego. Termínala primero', 2600); return; }
      b.disabled = true; const antes = B.clonar(cfg.liga), id = 'l' + Date.now().toString(36);
      const t = { id, nombre: nom, fin: B.fechaISO(), puntos: lg.puntos.slice(), aporte: lg.aporte, rondas: lg.rondas };
      lg.terminadas = (lg.terminadas || []).concat(t); lg.rondas = []; lg.nombre = $('tlNom').value.trim() || sig; lg.v = (Number(lg.v) || 0) + 1;
      const ok = await guardarLiga(antes); cerrarModal(); if (!ok) return;
      cmd('campeonLiga', { id }); pintar(); scrollTo(0, 0); toast(C.campeones.length > 1 ? 'Campeones en la pantalla' : 'Campeón en la pantalla', 2200);
    };
  }
  function modalVerLiga(id) {
    const lg = cfg.liga, t = (lg.terminadas || []).find((x) => x.id === id); if (!t) return;
    const C = B.cierreLiga(t), dd = B.deudasLiga(t), L = B.tablaLiga(t), ultima = lg.terminadas[lg.terminadas.length - 1] === t, reabre = ultima && !lg.rondas.length;
    abrirModal(`<div class="tl-ver"><h3>${esc(t.nombre)}</h3><div class="sub">${rangoLiga(C)}</div>${filasCierre(C)}
      ${dd.map((x) => `<div class="tl-p"><span>${esc(x.nombre)}<small>Debe ${B.pesos(x.total)}</small></span><button class="btn2 mini" data-pago="${esc(x.nombre)}">Pagó</button></div>`).join('')}
      <div class="tl-t">${L.map((x) => `<div><b>${x.lugar}°</b><span>${esc(x.nombre)}</span><i>${fmt(x.puntos)}</i></div>`).join('')}</div>
      ${t.rondas.map((r) => `<div class="tl-r"><b>Ronda ${r.n}${r.fecha ? ' · ' + esc(B.fechaCorta(r.fecha)) : ''}</b><span>${r.resultados.map((n, i) => (n ? (i + 1) + '° ' + esc(n) : '')).filter(Boolean).join(' · ')}</span></div>`).join('')}
      <button class="btn" id="tvMos">Mostrar en la máquina</button>${reabre ? '<button class="btn2" id="tvRea">Reabrir esta liga</button>' : ''}<button class="btn2 peligro" id="tvBor">Borrar</button><button class="btn2" id="tvNo">Cerrar</button></div>`);
    cargarImgs();
    $('tvNo').onclick = cerrarModal;
    $('tvMos').onclick = () => { if (maquinaOcupada()) { toast('Hay una partida en juego. Termínala primero', 2600); return; } cerrarModal(); cmd('campeonLiga', { id }); toast('En la pantalla', 1500); };
    document.querySelectorAll('#modalCaja [data-pago]').forEach((b) => { b.onclick = async () => { const antes = B.clonar(lg), n = b.dataset.pago; t.rondas.forEach((r) => { if (r.deben) r.deben = r.deben.filter((x) => x !== n); }); if (await guardarLiga(antes)) { pintar(); modalVerLiga(id); } else cerrarModal(); }; });
    if (reabre) $('tvRea').onclick = async () => {
      if (!(await confirmar('¿Reabrir ' + t.nombre + '? Vuelve a ser la liga en curso, con sus rondas y su pozo.', { peligro: false, si: 'Sí, reabrir', volver: () => modalVerLiga(id) }))) return;
      const antes = B.clonar(lg); lg.terminadas = lg.terminadas.filter((x) => x !== t); lg.nombre = t.nombre; lg.puntos = t.puntos; lg.aporte = t.aporte; lg.rondas = t.rondas; lg.v = (Number(lg.v) || 0) + 1;
      if (await guardarLiga(antes)) { pintar(); scrollTo(0, 0); toast(t.nombre + ' sigue en curso', 2200); }
    };
    $('tvBor').onclick = async () => {
      if (!(await confirmar('¿Borrar ' + t.nombre + '? Se pierden su tabla y sus rondas para siempre.', { si: 'Sí, borrar', volver: () => modalVerLiga(id) }))) return;
      const antes = B.clonar(lg); lg.terminadas = lg.terminadas.filter((x) => x !== t); lg.v = (Number(lg.v) || 0) + 1;
      if (await guardarLiga(antes)) { pintar(); toast('Liga borrada', 1500); }
    };
  }

  // ============================================================ MÁS (operador, tablero, máquina)
  function vMas() {
    const aj = cfg.ajustes, c = cfg.contador || {};
    const selk = (k, lb, ops) => `<div class="fila"><span class="t">${lb}</span><select data-a="sel" data-k="${k}">${ops.map((o) => `<option value="${o[0]}"${String(aj[k]) === String(o[0]) ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></div>`;
    const num = (k, lb) => `<div class="fila"><span class="t">${lb}</span><input type="number" value="${esc(aj[k])}" data-a="numero" data-k="${k}" style="width:110px"></div>`;
    const tog = (k, lb) => `<div class="fila"><span class="t">${lb}</span>${sw(aj[k], 'tog', `data-k="${k}"`)}</div>`;
    const teclas = (act, lb) => `<div class="fila"><span class="t">${lb}<small class="tecla${cfg.teclas[act].length ? '' : ' vacia'}">${cfg.teclas[act].length ? esc(cfg.teclas[act].join(' · ').replace(/KEYCODE_/g, '')) : 'sin asignar'}</small></span>${cfg.teclas[act].length ? `<button class="ic" data-a="limpiarTecla" data-k="${act}" aria-label="Quitar">${IC.del}</button>` : ''}<button class="ic on" data-a="aprenderAct" data-k="${act}" data-e="${esc(lb)}" aria-label="Aprender">${IC.play}</button></div>`;
    return `<h1>Operador</h1>
      ${seccionConexion()}
      <p class="ayuda">Partidas jugadas: ${fmt(c.jugadas)}</p>
      <h2>Mostrar en la pantalla</h2>
      <div class="seg dos"><button data-a="pant" data-v="inicio">Inicio</button><button data-a="pant" data-v="config">Configuración</button><button data-a="pant" data-v="liga">Tabla liga</button><button data-a="pant" data-v="operador">Menú operador</button></div>
${sec('general', 'Brillo y apariencia', 'Brillo, tema, nombre del local e idioma')}
      ${deslizador('brillo', 'Brillo de la máquina', IC.sol)}
      ${N && N.avisoMostrar ? `<div class="fila"><span class="t">Aviso en la pantalla de bloqueo<small>Quién lanza y botón de siguiente turno sin abrir la app</small></span>${sw(avisoActivo(), 'avisoBloqueo', '')}</div>` : ''}
      <div class="seg"><button data-a="tema" data-v="taberna" class="${aj.tema !== 'tv' && aj.tema !== 'neon' ? 'on' : ''}">Taberna</button><button data-a="tema" data-v="neon" class="${aj.tema === 'neon' ? 'on' : ''}">Neón</button><button data-a="tema" data-v="tv" class="${aj.tema === 'tv' ? 'on' : ''}">Transmisión</button></div>
      <div class="fila"><span class="t">Nombre del local</span><input type="text" value="${esc(cfg.nombreSala)}" data-a="sala" style="width:55%"></div>
      ${selk('idioma', 'Idioma', [['es', 'Español'], ['en', 'English'], ['fr', 'Français']])}
      ${num('puntajeMaximo', 'Puntaje máximo')}${num('bolasPorTurno', 'Bolas por turno')}
${FIN}${sec('reglas', 'Reglas del juego', 'Ruletas, descuentos, moñona y lotería')}
      ${selk('ruletaBonus', 'Rana del centro', [['nunca', 'Valor fijo'], ['rana', 'Gira la ruleta de bonus']])}
      ${tog('ruletaRanitas', 'Ruleta de ranas pequeñas')}
      ${num('limiteBlanqueos', 'Blanqueos para descuento')}${num('puntosDescuento', 'Puntos del descuento fijo')}
      ${selk('efectoMonona', 'La moñona…', [['gana', 'Gana el chico'], ['bonus', 'Suma bonus']])}${num('bonusMonona', 'Bonus de moñona')}
      ${tog('exactoProfesional', 'Profesional: llegar exacto')}
      ${selk('premioLoteria', 'Lotería: premio', [['gana', 'Gana el chico'], ['bonus', 'Suma bonus']])}${num('bonusLoteria', 'Bonus de lotería')}
      ${selk('terminar', 'Fin de la partida normal', [['todos', 'Definir todos los puestos'], ['primero', 'Al primer ganador']])}
      ${tog('igualarRonda', 'Igualar la ronda antes de dar el ganador')}
      <div class="fila apila"><span class="t">Ruleta de la rana del fondo<small>separados por coma</small></span><textarea class="lista-ta" rows="1" inputmode="numeric" data-a="lista" data-k="valoresFondo">${esc((aj.valoresFondo || []).join(', '))}</textarea></div>
      <div class="fila apila"><span class="t">Valores de la ruleta de bonus<small>separados por coma</small></span><textarea class="lista-ta" rows="1" inputmode="numeric" data-a="lista" data-k="valoresRuleta">${esc(aj.valoresRuleta.join(', '))}</textarea></div>
      <div class="fila apila"><span class="t">Valores ranas pequeñas</span><textarea class="lista-ta" rows="1" inputmode="numeric" data-a="lista" data-k="valoresRanitas">${esc(aj.valoresRanitas.join(', '))}</textarea></div>
      <div class="fila apila"><span class="t">Valores del descuento</span><textarea class="lista-ta" rows="1" inputmode="numeric" data-a="lista" data-k="valoresDescuento">${esc(aj.valoresDescuento.join(', '))}</textarea></div>
      <div class="fila apila"><span class="t">Números de lotería</span><textarea class="lista-ta" rows="1" inputmode="numeric" data-a="lista" data-k="loteriaValores">${esc(aj.loteriaValores.join(', '))}</textarea></div>
${FIN}${sec('tablero', 'Tablero y botones', 'Huecos, valores y teclas de la máquina')}
      ${vPlano()}
      <button class="btn2" data-a="teclasFabrica">Teclas de fábrica</button>
      ${selk('tablero', 'Tablero de juego', [['original', 'Original de la máquina'], ['clasico', 'Clásico de 10 huecos'], ['rana', 'Rana']])}
      ${cfg.tablero.map((h, i) => `<div class="card" style="padding:10px"><input type="text" value="${esc(h.nombre)}" data-a="hNombre" data-i="${i}" style="width:100%">
        <div style="display:flex;align-items:center;gap:6px;margin-top:8px"><select data-a="hTipo" data-i="${i}" style="flex:1 1 0;min-width:0">${B.TIPOS_HUECO.map((t) => `<option value="${t[0]}"${t[0] === h.tipo ? ' selected' : ''}>${t[1]}</option>`).join('')}</select><input type="number" value="${h.valor}" data-a="hValor" data-i="${i}" style="width:84px;flex:none"></div>
        <div style="display:flex;align-items:center;gap:6px;margin-top:8px">
        <span class="tecla${h.tecla ? '' : ' vacia'}" style="flex:none;white-space:nowrap;margin-right:auto">${h.tecla ? esc(h.tecla.replace(/KEYCODE_/g, '')) : 'sin tecla'}</span>
        <button class="ic on" data-a="aprenderH" data-i="${i}" aria-label="Aprender tecla">${IC.play}</button><button class="ic" data-a="borrarH" data-i="${i}" aria-label="Quitar hueco">${IC.del}</button></div></div>`).join('')}
      <button class="btn2" data-a="nuevoH">+ Agregar hueco</button>
      ${teclas('A', 'Botón CAMBIAR')}${teclas('B', 'Botón ACEPTAR')}${teclas('FIN', 'Bola perdida')}${teclas('START', 'Botón START (opcional)')}
      ${selk('modoTeclado', 'Modo teclado', [['estandar', 'Estándar'], ['combos', 'Combos de huecos']])}
${FIN}${sec('voznat', 'Voz natural', 'Voz por texto con ElevenLabs')}
      ${aj.vozClave && !elRechazada ? `<div class="fila junta"><span class="t">Caracteres disponibles<small>Este mes</small></span><b class="v" id="vtCuenta">${elQuedan == null ? '…' : elQuedan.toLocaleString('es-CO')}</b></div>`
        : `<div class="fila junta"><span class="t">Clave<small>${aj.vozClave ? 'Ya no sirve' : 'Sin clave'}</small></span><button class="vt-usar" data-a="vozClave">Poner</button></div>`}
${vMusicaMas()}${FIN}${sec('actu', 'Actualizaciones', 'Versión de las apps y buscar nuevas')}
      ${vActualizaciones()}${FIN}${sec('maquina', 'Máquina', 'Publicidad, red propia y pantalla de inicio')}
      ${tog('publicidad', 'Publicidad en la pantalla de espera')}
      <button class="btn2" data-a="subirPub">${IC.file} Subir imagen o video de publicidad</button>
      <div class="seg"><button data-a="red" data-v="1">Encender red propia</button><button data-a="red" data-v="0">Apagar red propia</button></div>
      <button class="btn2" data-a="kiosco" data-v="1">Usar el juego como pantalla de inicio</button>
      <button class="btn2" data-a="kiosco" data-v="0">Quitar como pantalla de inicio</button>
      <button class="btn2 peligro" data-a="salirMaq">Cerrar el juego en la máquina</button>
      ${N ? '<button class="btn2" data-a="desconectar">Cambiar de máquina o de conexión</button>' : ''}${FIN}`;
  }
  // ============================================================ PLANO DE LA MÁQUINA
  // Dibujo de la bolirana (como la foto real). Cada hueco físico se asigna a un grupo del tablero
  // tocándolo; empieza sin asignar. Se guarda en ajustes.plano = { hueco: id del grupo }.
  const PLANO_COLORES = ['#FFD23F', '#E24BD0', '#38C7F2', '#FF7A1F', '#5BD66B', '#4C8DFF', '#B27CFF', '#C9B9A6', '#FF5A5A', '#7BE39A', '#F2A65A', '#9AD0FF'];
  const PLANO_HUECOS = [
    ['fondo', 'Rana del fondo', 195, 150, 'rana'], ['rana', 'Rana del centro', 195, 330, 'ranita'],
    ['botI', 'Botella izquierda', 74, 150, 'lata'], ['botD', 'Botella derecha', 316, 150, 'lata'],
    ['i1', 'Izquierda · fila 1', 132, 232], ['i2', 'Izquierda · fila 2', 80, 282], ['i3', 'Izquierda · fila 3', 128, 326], ['i4', 'Izquierda · fila 4', 70, 396], ['i5', 'Izquierda · fila 5', 118, 456],
    ['d1', 'Derecha · fila 1', 258, 232], ['d2', 'Derecha · fila 2', 310, 282], ['d3', 'Derecha · fila 3', 262, 326], ['d4', 'Derecha · fila 4', 320, 396], ['d5', 'Derecha · fila 5', 272, 456],
    ['perdida', 'Canal de bola perdida', 195, 572, 'canal'],
  ];
  let planoSel = null;
  function planoGrupo(spot) {
    const id = (cfg.ajustes.plano || {})[spot]; if (!id) return null;
    const i = cfg.tablero.findIndex((h) => h.id === id); if (i < 0) return null;
    return { h: cfg.tablero[i], color: PLANO_COLORES[i % PLANO_COLORES.length] };
  }
  function planoTexto(h) { return h.tipo === 'ruleta' ? 'RUL' : h.tipo === 'perdida' ? '—' : String(h.valor); }
  function hojaPlano(id) {
    planoSel = id; pintar();
    const info = PLANO_HUECOS.find((x) => x[0] === id), g = planoGrupo(id);
    abrirModal(`<h3>${esc(info[1])}</h3><div class="sub">${g && g.h.tecla ? 'Tecla ' + esc(g.h.tecla.replace(/KEYCODE_/g, '')) : '&nbsp;'}</div>
      <div class="pl-grid">${cfg.tablero.map((h, i) => `<button class="pl-op${g && g.h.id === h.id ? ' on' : ''}" data-pl="${esc(h.id)}" style="--c:${PLANO_COLORES[i % PLANO_COLORES.length]}"><b>${esc(planoTexto(h))}</b><span>${esc(h.nombre)}</span></button>`).join('')}</div>
      ${g ? `<button class="btn2" id="plProbar">${IC.play} Probar con una bola</button>` : ''}
      <div class="grid2"><button class="btn2" id="plQuitar"${g ? '' : ' disabled'}>Quitar</button><button class="btn2" id="plCerrar">Cerrar</button></div>`);
    const fin = () => { planoSel = null; cerrarModal(); pintar(); };
    $('plCerrar').onclick = fin;
    $('plQuitar').onclick = () => { aj0().plano = Object.assign({}, aj0().plano || {}); delete aj0().plano[id]; guardar(); fin(); };
    if ($('plProbar')) $('plProbar').onclick = () => { const h = g.h; fin(); aprender(h.nombre + ' (' + h.valor + ')', (k) => { quitarTecla(k); h.tecla = k; }); };
    document.querySelectorAll('#modalCaja [data-pl]').forEach((x) => {
      x.onclick = () => {
        aj0().plano = Object.assign({}, aj0().plano || {}); aj0().plano[id] = x.dataset.pl; guardar();
        // sigue con el siguiente hueco sin asignar para ir rápido
        const k0 = PLANO_HUECOS.findIndex((y) => y[0] === id);
        const sig = PLANO_HUECOS.slice(k0 + 1).concat(PLANO_HUECOS.slice(0, k0)).find((y) => !planoGrupo(y[0]));
        if (sig) hojaPlano(sig[0]); else fin();
      };
    });
  }
  const aj0 = () => cfg.ajustes;
  /** Plano realista del tablero, como la máquina: placa amarilla, huecos perforados, latas y ranas de bronce */
  function vPlano() {
    const asig = {}, sel = planoSel;
    PLANO_HUECOS.forEach(([id]) => { const g = planoGrupo(id); if (g) asig[id] = { txt: id === 'perdida' ? g.h.nombre : planoTexto(g.h), color: g.color }; });
  const chip = (id, x, y) => {
    const a = asig[id], on = sel === id;
    const t = a ? a.txt : '?', c = a ? a.color : '#8B7A5A', w = Math.max(32, t.length * 7.6 + (a ? 30 : 18));
    return `<g class="chip"><rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="11" fill="${a ? '#1C1208' : '#2A2014'}" stroke="${on ? '#FFF6DA' : c}" stroke-width="${on ? 2.5 : 1.6}"${a ? '' : ' stroke-dasharray="3 3"'}/>
      ${a ? `<circle cx="${x - w / 2 + 11}" cy="${y}" r="4" fill="${c}"/>` : ''}<text x="${x + (a ? 6 : 0)}" y="${y + 4.5}" text-anchor="middle" font-size="12.5" font-weight="800" fill="${a ? '#FFF3D6' : '#B9A57E'}">${esc(t)}</text></g>`;
  };
  const halo = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="#FFF6DA" stroke-width="3" class="halo"/><ellipse cx="${x}" cy="${y}" rx="${rx + 6}" ry="${ry + 5}" fill="none" stroke="#FFD54A" stroke-opacity=".55" stroke-width="2" class="halo2"/>`;
  const hueco = (id, x, y) => `<g data-s="${id}" aria-label="${esc(nombreSpot(id))}" class="pz" data-a="planoHueco" role="button" style="cursor:pointer">${sel === id ? halo(x, y, 21, 17) : ''}
      <ellipse cx="${x}" cy="${y + 1.5}" rx="16.5" ry="13" fill="#7A5A10" opacity=".55"/>
      <ellipse cx="${x}" cy="${y}" rx="15.5" ry="12.2" fill="url(#gHoyo)"/>
      <path d="M${x - 14} ${y + 4} A15.5 12.2 0 0 0 ${x + 14} ${y + 4}" fill="none" stroke="#FFF3B0" stroke-opacity=".75" stroke-width="1.6"/>
      ${chip(id, x, y + 27)}</g>`;
  const lata = (id, x, y, giro) => `<g data-s="${id}" aria-label="${esc(nombreSpot(id))}" class="pz" data-a="planoHueco" role="button" style="cursor:pointer">${sel === id ? halo(x, y + 8, 34, 40) : ''}
      <g transform="rotate(${giro} ${x} ${y + 30})">
        <ellipse cx="${x}" cy="${y + 32}" rx="27" ry="8" fill="#6E4E0C" opacity=".5"/>
        <path d="M${x - 24} ${y + 30} l-5 4 h58 l-5 -4 z" fill="url(#gLaton)" stroke="#5A3E08" stroke-width=".8"/>
        <rect x="${x - 19}" y="${y - 24}" width="38" height="56" rx="5" fill="url(#gLata)" stroke="#6B4A0A" stroke-width="1"/>
        <path d="M${x - 8} ${y + 31} v-11 a8 8 0 0 1 16 0 v11 z" fill="#1A1004"/>
        <ellipse cx="${x}" cy="${y - 24}" rx="19" ry="6" fill="url(#gTapa)" stroke="#6B4A0A" stroke-width="1"/>
        <ellipse cx="${x}" cy="${y - 24}" rx="14" ry="4" fill="none" stroke="#8A6512" stroke-width="1"/>
        <rect x="${x - 4}" y="${y - 28}" width="8" height="6" rx="2" fill="#D9B24A" stroke="#7A5A10" stroke-width=".8"/>
        <rect x="${x - 15}" y="${y - 18}" width="5" height="44" rx="2.5" fill="#FFF6CF" opacity=".45"/>
      </g>${chip(id, x, y + 52)}</g>`;
  const ranaFondo = (id, x, y) => `<g data-s="${id}" aria-label="${esc(nombreSpot(id))}" class="pz" data-a="planoHueco" role="button" style="cursor:pointer">${sel === id ? halo(x, y, 44, 40) : ''}
      <ellipse cx="${x}" cy="${y + 36}" rx="40" ry="9" fill="#6E4E0C" opacity=".5"/>
      <path d="M${x - 36} ${y + 34} C${x - 44} ${y + 6} ${x - 38} ${y - 34} ${x - 22} ${y - 40} L${x + 22} ${y - 40} C${x + 38} ${y - 34} ${x + 44} ${y + 6} ${x + 36} ${y + 34} Z" fill="url(#gLaton)" stroke="#5A3E08" stroke-width="1.2"/>
      <circle cx="${x - 22}" cy="${y - 36}" r="9" fill="url(#gTapa)" stroke="#5A3E08"/><circle cx="${x + 22}" cy="${y - 36}" r="9" fill="url(#gTapa)" stroke="#5A3E08"/>
      <circle cx="${x - 22}" cy="${y - 37}" r="3.2" fill="#2A1A04"/><circle cx="${x + 22}" cy="${y - 37}" r="3.2" fill="#2A1A04"/>
      <ellipse cx="${x}" cy="${y - 6}" rx="22" ry="18" fill="#140C02" stroke="#8A6512" stroke-width="2"/>
      <ellipse cx="${x}" cy="${y - 10}" rx="15" ry="9" fill="#3A2606" opacity=".6"/>
      <path d="M${x - 30} ${y + 14} C${x - 30} ${y + 28} ${x - 12} ${y + 32} ${x} ${y + 32}" fill="none" stroke="#FFF1B8" stroke-opacity=".5" stroke-width="2"/>
      ${chip(id, x, y + 54)}</g>`;
  const ranita = (id, x, y) => `<g data-s="${id}" aria-label="${esc(nombreSpot(id))}" class="pz" data-a="planoHueco" role="button" style="cursor:pointer">${sel === id ? halo(x, y, 40, 30) : ''}
      <ellipse cx="${x}" cy="${y + 20}" rx="36" ry="8" fill="#6E4E0C" opacity=".5"/>
      ${[[-30, 14], [30, 14], [-24, -14], [24, -14]].map(([dx, dy]) => `<ellipse cx="${x + dx}" cy="${y + dy}" rx="10" ry="7" fill="url(#gLaton)" stroke="#5A3E08" stroke-width="1"/><circle cx="${x + dx}" cy="${y + dy}" r="2.2" fill="#5A3E08"/>`).join('')}
      <ellipse cx="${x}" cy="${y + 2}" rx="31" ry="22" fill="url(#gLaton)" stroke="#5A3E08" stroke-width="1.2"/>
      <ellipse cx="${x}" cy="${y}" rx="17" ry="12" fill="url(#gHoyo)" stroke="#8A6512" stroke-width="2"/>
      <path d="M${x - 24} ${y + 10} C${x - 18} ${y + 20} ${x + 18} ${y + 20} ${x + 24} ${y + 10}" fill="none" stroke="#FFF1B8" stroke-opacity=".5" stroke-width="2"/>
      ${chip(id, x, y + 40)}</g>`;
  const canal = (id, x, y) => { const a = asig[id], on = sel === id, c = a ? a.color : '#8B7A5A';
    return `<g data-s="${id}" aria-label="${esc(nombreSpot(id))}" class="pz" data-a="planoHueco" role="button" style="cursor:pointer"><rect x="14" y="${y - 16}" width="362" height="32" rx="9" fill="#1A1004" stroke="${on ? '#FFF6DA' : c}" stroke-width="${on ? 2.5 : 1.6}"${a ? '' : ' stroke-dasharray="5 4"'}/>
      <rect x="22" y="${y - 9}" width="346" height="8" rx="4" fill="#000" opacity=".55"/>
      <text x="${x}" y="${y + 11}" text-anchor="middle" font-size="11" font-weight="800" letter-spacing=".8" fill="${a ? '#FFF3D6' : '#B9A57E'}">BOLA PERDIDA${a ? ' · ' + esc(a.txt) : ' · ?'}</text></g>`; };
    let piezas = '';
    for (const [id, , x, y, f] of PLANO_HUECOS) piezas += f === 'rana' ? ranaFondo(id, x, y) : f === 'ranita' ? ranita(id, x, y) : f === 'lata' ? lata(id, x, y, id === 'botI' ? -8 : 8) : f === 'canal' ? canal(id, x, y) : hueco(id, x, y);
    const asignados = Object.keys(cfg.ajustes.plano || {}).filter((k) => planoGrupo(k)).length;
    return `<div class="plano"><svg viewBox="0 0 390 600" role="img" aria-label="Plano de la máquina">
  <defs>
    <linearGradient id="gPlaca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6DC6A"/><stop offset=".55" stop-color="#EAC54A"/><stop offset="1" stop-color="#D7A92E"/></linearGradient>
    <linearGradient id="gCentro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBE57E"/><stop offset="1" stop-color="#E2B63C"/></linearGradient>
    <linearGradient id="gLaton" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF0B0"/><stop offset=".35" stop-color="#E2B848"/><stop offset=".7" stop-color="#A97A18"/><stop offset="1" stop-color="#6E4E0C"/></linearGradient>
    <linearGradient id="gLata" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8A6212"/><stop offset=".22" stop-color="#F7E39A"/><stop offset=".45" stop-color="#D8AE40"/><stop offset=".8" stop-color="#9C7016"/><stop offset="1" stop-color="#6E4E0C"/></linearGradient>
    <radialGradient id="gTapa" cx=".4" cy=".35"><stop offset="0" stop-color="#FFF4C4"/><stop offset=".6" stop-color="#D9B24A"/><stop offset="1" stop-color="#8A6512"/></radialGradient>
    <radialGradient id="gHoyo" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#000"/><stop offset=".7" stop-color="#0E0802"/><stop offset="1" stop-color="#3A2806"/></radialGradient>
    <linearGradient id="gBrillo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="gPared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120B06"/><stop offset="1" stop-color="#26170A"/></linearGradient>
  </defs>
  <!-- pared del fondo -->
  <rect x="0" y="0" width="390" height="120" rx="14" fill="url(#gPared)"/>
  <g fill="none" stroke="#C99A2E" stroke-opacity=".35" stroke-width="2">
    <path d="M18 92 C40 40 70 30 96 58 S150 96 168 40"/><path d="M222 40 C240 96 294 98 300 58 S352 36 372 92"/>
    <path d="M30 24 l14 10 l14 -10 l14 10 l14 -10"/><path d="M304 24 l14 10 l14 -10 l14 10 l14 -10"/>
  </g>
  <circle cx="58" cy="70" r="5" fill="#C93A2A" opacity=".6"/><circle cx="332" cy="70" r="5" fill="#C93A2A" opacity=".6"/>
  <text x="195" y="72" text-anchor="middle" font-family="'Snell Roundhand','Brush Script MT','Segoe Script',cursive" font-style="italic" font-weight="700" font-size="40" fill="#E9B83C" opacity=".85">Colombia</text>
  <!-- placa amarilla -->
  <path d="M34 112 L356 112 L388 548 L2 548 Z" fill="url(#gPlaca)"/>
  <path d="M34 112 L356 112 L388 548 L2 548 Z" fill="none" stroke="#8A6212" stroke-opacity=".5" stroke-width="1.5"/>
  <!-- franja central -->
  <path d="M170 196 L220 196 L226 420 L164 420 Z" fill="url(#gCentro)" stroke="#B8902C" stroke-opacity=".6"/>
  <!-- brillos del barniz -->
  <path d="M10 404 C90 392 140 412 200 400 S330 392 380 406 L381 414 C320 402 260 414 200 410 S80 400 9 414 Z" fill="url(#gBrillo)" opacity=".7"/>
  <path d="M40 150 C120 142 270 146 350 152 L351 156 C270 150 120 148 39 155 Z" fill="url(#gBrillo)" opacity=".5"/>
  <!-- escalera de la rana del fondo a la del centro -->
  <rect x="181" y="186" width="28" height="122" fill="#3A2606" opacity=".18"/>
  <g stroke="#9A6E14" stroke-width="3" fill="none"><path d="M187 186 L185 306"/><path d="M203 186 L205 306"/></g>
  <g stroke="#7A5410" stroke-width="2">${[222, 236, 250, 264, 278, 292].map((y) => `<path d="M186 ${y} H204"/>`).join('')}</g>
  ${piezas}
    </svg>
    <p class="ayuda" style="margin:6px 0 0;text-align:center">${asignados} de ${PLANO_HUECOS.length} asignados</p></div>`;
  }
  function nombreSpot(id) { const x = PLANO_HUECOS.find((y) => y[0] === id); return x ? x[1] : id; }

  // Secciones plegables del Operador: recuerdan cuáles están abiertas entre repintados
  const abiertas = new Set();
  const FIN = '</div></details>';
  function sec(id, titulo, desc) {
    return `<details class="sec" data-sec="${id}"${abiertas.has(id) ? ' open' : ''}><summary><span><b>${titulo}</b><small>${desc}</small></span><i class="flecha"></i></summary><div class="sec-c">`;
  }
  document.addEventListener('toggle', (e) => { const d = e.target; if (d.matches && d.matches('details[data-sec]')) { if (d.open) { abiertas.add(d.dataset.sec); if (d.dataset.sec === 'actu') revisarActu(); } else abiertas.delete(d.dataset.sec); } if (d.matches && d.matches('details[data-son]')) { if (d.open) abiertasSon.add(d.dataset.son); else abiertasSon.delete(d.dataset.son); } }, true);

  // ------------------------------------------------------------ actualizaciones
  function textoFase(a, propia) {
    switch (a && a.fase) {
      case 'buscando': return 'Buscando…';
      case 'disponible': return 'Disponible v' + a.version;
      case 'al_dia': return 'Al día';
      case 'descargando': return 'Descargando ' + (a.pct || 0) + '%';
      case 'instalando': case 'confirmar': return propia ? 'Confirma la instalación' : 'Instalando en la máquina';
      case 'permiso': return 'Falta permiso para instalar';
      case 'error': return a.error || 'Error';
      default: return '';
    }
  }
  // Al abrir la sección se busca de una vez: lo que se ve es de ahora, no de la última vez que la máquina revisó
  let ultimaActu = 0;
  function revisarActu() {
    if (B.WEB || Date.now() - ultimaActu < 60000) return; ultimaActu = Date.now();
    infoMaq = null; cmd('buscarActualizacion'); if (N && N.actualizacionBuscar) N.actualizacionBuscar();
  }
  function vActualizaciones() {
    if (B.WEB) return '';
    if (!infoMaq) api.get('/api/info').then((i) => { infoMaq = i; if (tab === 'mas') pintar(); }).catch(() => { infoMaq = {}; });
    const am = (estado && estado.actualizacion) || {};
    const filaCel = N && N.actualizacionBuscar ? `<div class="fila"><span class="t">App del celular<small>v${esc(N.versionApp ? N.versionApp() : '')}${textoFase(actuCel, true) ? ' · ' + esc(textoFase(actuCel, true)) : ''}</small></span>
        ${actuCel.fase === 'disponible' ? '<button class="ic on" data-a="actCelInstalar" aria-label="Instalar">' + IC.down + '</button>' : '<button class="ic" data-a="actCelBuscar" aria-label="Buscar actualización">' + IC.gira + '</button>'}</div>` : '';
    return `<h2>Actualizaciones</h2>
      ${filaCel}
      <div class="fila"><span class="t">Máquina<small>${infoMaq && infoMaq.version ? 'v' + esc(infoMaq.version) : 'versión desconocida'}${textoFase(am) ? ' · ' + esc(textoFase(am)) : ''}</small></span>
        ${am.fase === 'disponible' ? '<button class="ic on" data-a="actMaqInstalar" aria-label="Actualizar la máquina">' + IC.down + '</button>' : '<button class="ic" data-a="actMaqBuscar" aria-label="Buscar actualización en la máquina">' + IC.gira + '</button>'}</div>`;
  }

  // ============================================================ EVENTOS
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-a]');
    if (t) pulsar(t); if (!t || t.tagName === 'SELECT' || t.tagName === 'INPUT') return;
    const d = t.dataset, a = d.a, aj = cfg.ajustes;
    if (/^(mz|dm)[A-Z]/.test(a)) { tocarRocola(a, d); return; }
    switch (a) {
      case 'vc': vistaConexion = d.v; encontradas = []; pintar(); break;
      case 'buscar': toast('Buscando…', 15000); N.buscarWifi(); break;
      case 'conectar': toast('Conectando…', 10000); N.conectar(d.t, d.d); break;
      case 'ipManual': { const ip = $('ipManual').value.trim(); if (ip) { toast('Conectando…', 10000); N.conectar('wifi', ip); } break; }
      case 'buscarBt': if (N && N.buscarBluetooth) { btBusca = { buscando: true, lista: [], error: '' }; pintar(); N.buscarBluetooth(); } break;
      case 'ajBt': N.abrirAjustesBluetooth(); break;
      case 'conectarMaquina': modalConectar(); break;
      case 'cancelarPrep': cmd('salirPartida'); toast('Cancelado'); break;
      case 'abrirMaquina': irAMaquina(d.ip); break;
      case 'cerrarInstalar': try { localStorage.setItem('blAvisoInstalar', '0'); } catch (e2) { } pintar(); break;
      case 'escanearQR': escanearQR(); break;
      case 'abrirMaquinaIp': irAMaquina($('cwIp').value, $('cwErr')); break;
      case 'modoDemo': try { localStorage.setItem('blModoDemo', '1'); } catch (e2) { } pintar(); marcarConexion(); break;
      case 'salirDemo': try { localStorage.removeItem('blModoDemo'); } catch (e2) { } window.scrollTo(0, 0); pintar(); marcarConexion(); break;
      case 'demoApp': if (N && N.demoIniciar) { toast('Preparando la demostración…', 6000); N.demoIniciar(); } else toast('Esta versión de la app no tiene demostración'); break;
      case 'demoPantalla': if (N && N.demoPantalla) N.demoPantalla(); break;
      case 'bolaDemo': cmd('bolaDemo', { id: d.id }); break;
      case 'botonDemo': cmd('botonDemo', { b: d.v }); break;
      case 'teclasFabrica': {
        if (!await confirmar('¿Poner los huecos y botones como en la app original de la bolirana? Se reemplazan las teclas detectadas.', { peligro: false, si: 'Sí, poner las de fábrica' })) break;
        cfg.tablero = B.clonar(B.TABLEROS.original); cfg.ajustes.tablero = 'original'; cfg.ajustes.modoTeclado = 'combos'; cfg.ajustes.ruletaBonus = 'nunca';
        cfg.teclas = B.clonar(B.TECLAS_FABRICA);
        guardar(true); pintar(); toast('Teclas de fábrica puestas'); break;
      }
      case 'desconectar': N.desconectar(); conectado = false; marcarConexion(); pintar(); break;
      // juego
      case 'tipo': aj.tipoJuego = d.v; guardar(); pintar(); break;
      case 'ligaInv': { const j = cfg.jugadores.find((x) => x.id === d.id); if (j) { j.invitado = !j.invitado; guardar(); pintar(); } break; }
      case 'nuevoRonda': modalNuevoJugador(); break;
      case 'juega': { const i = seleccion.indexOf(d.id); if (i >= 0) seleccion.splice(i, 1); else seleccion.push(d.id); pintar(); break; }
      case 'paso': {
        const k = d.k, s = Number(d.s);
        if (k === 'puntosMeta') aj.puntosMeta = Math.max(100, Math.min(Number(aj.puntajeMaximo) || 99999, aj.puntosMeta + s * 100));
        else if (k === 'nEquipos') aj.nEquipos = Math.max(2, Math.min(8, aj.nEquipos + s));
        guardar(); pintar(); break;
      }
      case 'tog': aj[d.k] = !aj[d.k]; guardar(); pintar(); break;
      case 'start': {
        if (!seleccion.length) { toast('Elige al menos un jugador'); break; }
        if (arrancando) break;                 // evita doble toque: una sola partida
        arrancando = true; setTimeout(() => { arrancando = false; }, 3000);
        if (B.WEB && !pantallaAbierta()) window.open(B.RAIZ + '/juego/', 'bolirana-juego');
        const sel = seleccion.map((id) => cfg.jugadores.find((j) => j.id === id)).filter(Boolean);
        cfg.jugadores = sel.concat(cfg.jugadores.filter((j) => !seleccion.includes(j.id)));
        aj.nJugadores = sel.length;
        try { await guardar(true); cmd('iniciar'); toast('Partida iniciada'); } catch (e) { arrancando = false; toast('No se pudo iniciar: revisa la conexión'); }
        break;
      }
      case 'c': cmd(d.c); break;
      case 'pasador': cfg.ajustes.cambioAutomatico = !cfg.ajustes.cambioAutomatico; cmd('pasador', { v: cfg.ajustes.cambioAutomatico }); pintar(); break;
      case 'avisoBloqueo': try { localStorage.setItem('avisoBloqueo', avisoActivo() ? '0' : '1'); } catch (e2) { } ultimoAviso = ''; actualizarAviso(); pintar(); break;
      case 'desafioSel': cfg.ajustes.desafio = d.v; guardar(); pintar(); break;
      case 'terminarTorneo': if (await confirmar('¿Abandonar el torneo? Se pierden las llaves.')) cmd('torneoTerminar'); break;
      case 'salirDesafio': modalTerminarDesafio(); break;
      case 'borrarRecords': if (await confirmar('¿Borrar los récords de este desafío?')) { cfg.records = cfg.records || {}; delete cfg.records[d.v]; api.records(d.v, []).catch(() => toast('No se pudo borrar')); pintar(); } break;
      case 'pagoDeuda': { const r = cfg.liga.rondas[d.r]; r.deben = r.deben || []; const k = r.deben.indexOf(d.n); if (k >= 0) r.deben.splice(k, 1); else r.deben.push(d.n); guardar(); pintar(); break; }
      case 'saldarDeuda': if (await confirmar('¿Marcar que ' + d.n + ' ya pagó todo lo que debía?')) { cfg.liga.rondas.forEach((r) => { if (r.deben) r.deben = r.deben.filter((x) => x !== d.n); }); guardar(); pintar(); toast(d.n + ' quedó al día'); } break;
      case 'abrirJuego': window.open(B.RAIZ + '/juego/', 'bolirana-juego'); break;
      case 'ajustar': { const v = parseInt(await pedirTexto(d.s > 0 ? 'Sumar puntos' : 'Restar puntos', '', { numero: true, pista: 'Otro valor', sub: '¿Cuántos puntos ' + (d.s > 0 ? 'sumar' : 'restar') + '?', rapidos: [10, 20, 25, 40, 50, 100, 150, 200], si: d.s > 0 ? 'Sumar' : 'Restar' }), 10); if (v > 0) cmd('ajustar', { id: d.id, delta: v * Number(d.s) }); break; }
      case 'ruleta': abrirModal(`<h3>Ruleta manual</h3><button class="btn" data-a="rul" data-v="bonus">Bonus</button><button class="btn2" data-a="rul" data-v="ranitas">Ranas pequeñas</button><button class="btn2" data-a="rul" data-v="descuento">Descuento</button>`); break;
      case 'rul': cerrarModal(); cmd('ruleta', { tipo: d.v }); break;
      case 'agregarJ': {
        const fuera = cfg.jugadores.filter((j) => !(estado.comps || []).some((c) => c.id === j.id));
        if (!fuera.length) { toast('No hay más jugadores en la lista'); break; }
        abrirModal('<h3>Agregar a la partida</h3>' + fuera.map((j) => `<button class="btn2" data-a="agregarId" data-id="${esc(j.id)}">${esc(j.nombre)}</button>`).join('')); break;
      }
      case 'agregarId': cerrarModal(); cmd('agregar', { id: d.id }); break;
      case 'terminar': modalTerminar(); break;
      case 'pantallaMenu': cmd('menu'); toast('Menú abierto en la bolirana', 1500); break;
      case 'irJuego': tab = 'juego'; document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('activa', b.dataset.tab === 'juego')); window.scrollTo(0, 0); pintar(); barraEnJuego(); break;
      case 'revancha': cmd('revancha', { si: d.v === '1' }); break;
      // jugadores
      case 'foto': menuFoto(Number(d.i)); break;
      case 'irPerfiles': e.preventDefault(); tab = 'jugadores'; document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('activa', x.dataset.tab === 'jugadores')); window.scrollTo(0, 0); pintar(); break;
      case 'grabNombre': vozNombre(Number(d.i)); break;
      case 'rana': { const j = cfg.jugadores[d.i]; j.av = (Number(j.av) % B.N_RANAS) + 1; guardar(); pintar(); break; }
      case 'liga': { const j = cfg.jugadores[d.i]; j.invitado = !j.invitado; guardar(); pintar(); break; }
      case 'sube': case 'baja': { const i = Number(d.i), k = a === 'sube' ? i - 1 : i + 1, L = cfg.jugadores; if (k < 0 || k >= L.length) break; [L[i], L[k]] = [L[k], L[i]]; guardar(); pintar(); break; }
      case 'borrarJ': { const L = cfg.jugadores; if (L.length <= 1) break; if (!await confirmar('¿Quitar a ' + L[d.i].nombre + '?')) break; L.splice(d.i, 1); seleccion = null; guardar(); pintar(); break; }
      case 'nuevoJ': { let n = cfg.jugadores.length + 1; while (cfg.jugadores.some((x) => x.nombre === 'Jugador ' + n)) n++; cfg.jugadores.push({ id: 'j' + Date.now().toString(36), nombre: 'Jugador ' + n, av: (n % B.N_RANAS) + 1 }); seleccion = null; guardar(); pintar(); break; }
      // sonidos
      case 'fuente': aj.fuenteSonido = d.v; if (d.v === 'paquete' && !aj.paqueteSonidos && paqs && paqs[0]) aj.paqueteSonidos = paqs[0].id; guardar(true); pintar(); break;
      case 'usarPaq': aj.fuenteSonido = 'paquete'; aj.paqueteSonidos = d.id; guardar(true); toast('Paquete en uso'); pintar(); break;
      case 'editarPaq': sonVista = d.id; window.scrollTo(0, 0); pintar(); break;
      case 'volverSon': sonVista = null; window.scrollTo(0, 0); pintar(); break;
      case 'nuevoPaq': { const n = await pedirTexto('Nombre del paquete', 'Mi paquete', { si: 'Crear paquete' }); if (!n) break; try { const p = await api.crearPaquete(n); await cargarPaquetes(); sonVista = p.id; pintar(); } catch (er) { toast('No se pudo crear'); } break; }
      case 'importarPaq': elegirArchivo('', async (f) => { toast('Importando…', 20000); try { const p = await api.importarPaquete(f); await cargarPaquetes(); if (!paqPropio()) { cfg.ajustes.paquetePropio = p.id; guardar(true); } toast('Paquete "' + p.nombre + '" importado', 2500); } catch (er) { toast('Ese archivo no es un paquete de sonidos', 3000); } }); break;
      case 'exportarPaq': exportarPaquete(d.id); break;
      case 'vozClave': elConectar(() => { cerrarModal(); pintar(); }); break;
      case 'borrarPaq': if (await confirmar('¿Borrar este paquete y todas sus grabaciones?')) { await api.borrarPaquete(d.id); if (aj.paqueteSonidos === d.id) { aj.paqueteSonidos = ''; if (aj.fuenteSonido === 'paquete') aj.fuenteSonido = 'biblioteca'; guardar(true); } sonVista = null; cargarPaquetes(); } break;
      case 'asignar': modalAsignar(d.s, d.e); break;
      case 'cuentaVoz': crearCuenta(t); break;
      case 'fabrica': if (await confirmar('¿Volver a los sonidos de fábrica en todos los momentos?')) { aj.asignacion = {}; guardar(true); pintar(); } break;
      case 'oirAqui': e.preventDefault(); marcar(t); oirAqui(d.c); break;
      case 'oir': e.preventDefault(); marcar(t); sonarAqui(d.s, d.o, d.p); break;
      case 'probarClip': e.preventDefault(); if (!enBolirana()) break; marcar(t, 3500); cmd('probar', { clip: d.c }); toast('Sonando en la bolirana', 1200); break;
      case 'probar': if (!enBolirana()) break; marcar(t, 3500); cmd('probar', { slot: d.s, origen: d.o, paquete: d.p, nombre: cfg.jugadores[0] && cfg.jugadores[0].nombre }); toast('Sonando en la bolirana', 1200); break;
      case 'grabar': grabar(d.s, d.e, d.p); break;
      case 'grabarPropio': grabarPropio(d.s, d.e); break;
      case 'personalizar': modalPersonalizar(d.s, d.e, d.b === '1'); break;
      case 'borrarPropio': if (await confirmar('¿Borrar tu grabación de "' + d.e + '"? Vuelve a sonar lo de la biblioteca.')) { try { await api.borrarDePaquete(cfg.ajustes.paquetePropio, d.s); await cargarPaquetes(); guardar(true); toast('Grabación borrada'); } catch (e2) { toast('No se pudo borrar'); } } break;
      case 'subirSon': elegirArchivo('audio/*', async (f) => { toast('Subiendo…', 9000); try { await api.subirAPaquete(d.p, d.s, f, ext(f)); toast('Guardado'); cargarPaquetes(); } catch (er) { toast('No se pudo subir (máx. 30 MB)'); } }); break;
      case 'borrarSon': if (await confirmar('¿Borrar esta grabación del paquete?')) { await api.borrarDePaquete(d.p, d.s); cargarPaquetes(); } break;
      // liga
      case 'jugarLiga': aj.tipoJuego = 'liga'; seleccion = cfg.jugadores.map((j) => j.id); toast('Todos marcados: quita a quien no juegue hoy'); guardar(); tab = 'juego'; document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('activa', x.dataset.tab === 'juego')); pintar(); break;
      case 'volPaso': { const [mi, ma, pa] = rangoDe(d.k), v = Math.max(mi, Math.min(ma, Math.round(((Number(aj[d.k]) || 0) + Number(d.s) * pa) * 100) / 100)); aj[d.k] = v; const r = document.querySelector(`input[data-a="rango"][data-k="${d.k}"]`); if (r) { r.value = v; r.style.setProperty('--p', lleno(d.k, v)); } const lb = $('v-' + d.k); if (lb) lb.textContent = Math.round(v * 100) + '%'; guardar(); break; }
      case 'pagaron': { const r = cfg.liga.rondas[d.r]; r.pagaron = Math.max(0, (Number(r.pagaron) || 0) + Number(d.s)); if (r.aporte == null) r.aporte = Number(cfg.liga.aporte) || 0; guardar(); pintar(); break; }
      case 'borrarRonda': if (await confirmar('¿Borrar esta ronda?')) { const br = cfg.liga.rondas[d.r]; if (br && br.id) { cfg.liga.borradas = (cfg.liga.borradas || []).concat(br.id).slice(-50); } cfg.liga.rondas.splice(d.r, 1); cfg.liga.rondas.forEach((r, i) => { r.n = i + 1; }); guardar(); pintar(); } break;
      case 'fecha': calendario(Number(d.r)); break;
      case 'terminarLiga': modalTerminarLiga(); break;
      case 'verLiga': modalVerLiga(d.id); break;
      case 'nuevaRonda': cfg.liga.rondas.push({ id: 'm' + Date.now().toString(36), n: cfg.liga.rondas.length + 1, fecha: B.fechaISO(), resultados: cfg.jugadores.filter((j) => !j.invitado).slice(0, cfg.liga.puntos.length).map((j) => j.nombre), pagaron: cfg.jugadores.filter((j) => !j.invitado).length, aporte: Number(cfg.liga.aporte) || 0 }); guardar(); pintar(); break;
      // más
      case 'cred': api.contador(Number(d.s), false).then((c) => { cfg.contador = c; pintar(); }); break;
      case 'pant': cmd('pantalla', { nombre: d.v }); toast('En la pantalla: ' + t.textContent.trim(), 1200); break;
      case 'tema': aj.tema = d.v; aplicarTema(); guardar(true); pintar(); break;
      case 'limpiarTecla': cfg.teclas[d.k] = []; guardar(); pintar(); break;
      case 'aprenderAct': aprender(d.e, (k) => { quitarTecla(k); cfg.teclas[d.k].push(k); }); break;
      case 'aprenderH': { const h = cfg.tablero[d.i]; aprender(h.nombre + ' (' + h.valor + ')', (k) => { quitarTecla(k); h.tecla = k; }); break; }
      case 'borrarH': if (await confirmar('¿Quitar este hueco?')) { cfg.tablero.splice(d.i, 1); guardar(); pintar(); } break;
      case 'planoHueco': hojaPlano(d.s); break;
      case 'nuevoH': cfg.tablero.push({ id: 'h' + Date.now().toString(36), nombre: 'Hueco nuevo', valor: 10, tipo: 'hueco', tecla: '' }); guardar(); pintar(); break;
      case 'subirPub': elegirArchivo('image/*,video/*', async (f) => { toast('Subiendo…', 20000); try { await api.subir('publicidad', f, ext(f)); aj.publicidad = true; await guardar(true); toast('Publicidad guardada'); recargar(); } catch (er) { toast('No se pudo subir (máx. 30 MB)'); } }); break;
      case 'musica': cmd('musica', { op: d.v }); if (d.v === 'permiso') toast('En la pantalla de la máquina, activa Bolirana LaNegra', 6000); if (d.v === 'volver') toast('En la máquina: Servicios instalados, Bolirana LaNegra, y actívalo', 9000); break;
      case 'musicaDespues': try { localStorage.setItem('blMusicaNo', '1'); } catch (e2) { } pintar(); toast('Queda en Más, Música de fondo', 2600); break;
      case 'kiosco': cmd('launcher', { activar: d.v === '1' }); toast(d.v === '1' ? 'En la máquina elige Bolirana LaNegra como inicio' : 'Listo', 3500); break;
      case 'red': cmd('redPropia', { activar: d.v === '1' }); toast(d.v === '1' ? 'La máquina mostrará el nombre y la clave de su red' : 'Red propia apagada', 3500); break;
      case 'actCelBuscar': N.actualizacionBuscar(); toast('Buscando…', 1500); break;
      case 'actCelInstalar': N.actualizacionInstalar(); toast('Descargando…', 3000); break;
      case 'actMaqBuscar': cmd('buscarActualizacion'); toast('La máquina está buscando…', 2500); break;
      case 'actMaqInstalar': if (await confirmar('¿Actualizar la máquina? Al terminar hay que confirmar en su pantalla.', { peligro: false, si: 'Sí, actualizar' })) { cmd('actualizar'); toast('La máquina está descargando la actualización', 3500); } break;
      case 'salirMaq': if (await confirmar('¿Cerrar el juego en la máquina?')) cmd('salir'); break;
    }
  });
  /** La liga guarda los puntos por nombre: al cambiar el nombre de un perfil, sus rondas, pagos y deudas se van con él */
  const nombreAntes = {};
  document.addEventListener('focusin', (e) => { const d = e.target.dataset; if (d && d.a === 'nombre' && cfg.jugadores[d.i]) nombreAntes[cfg.jugadores[d.i].id] = cfg.jugadores[d.i].nombre; });
  function renombrar(j, campo) {
    if (!j) return;
    const antes = nombreAntes[j.id] != null ? nombreAntes[j.id] : j.nombre, nuevo = campo.value.trim();
    const igual = (x) => x.trim().toLowerCase() === nuevo.toLowerCase();
    if (!nuevo || cfg.jugadores.some((x) => x !== j && igual(x.nombre))) {
      j.nombre = antes; campo.value = antes; guardar(); toast(nuevo ? 'Ya hay un jugador llamado ' + nuevo : 'El nombre no puede quedar vacío', 2600); return;
    }
    j.nombre = nuevo; campo.value = nuevo; nombreAntes[j.id] = nuevo;
    if (antes !== nuevo) {
      const cambia = (L) => (L ? L.map((x) => (x === antes ? nuevo : x)) : L);
      cfg.liga.rondas.concat(...(cfg.liga.terminadas || []).map((t) => t.rondas || [])).forEach((r) => { r.resultados = cambia(r.resultados); if (r.jugaron) r.jugaron = cambia(r.jugaron); if (r.deben) r.deben = cambia(r.deben); });
    }
    guardar();
  }
  document.addEventListener('input', (e) => {
    const t = e.target, d = t.dataset, aj = cfg.ajustes; if (!d.a) return;
    if (d.a === 'nombre') cfg.jugadores[d.i].nombre = t.value;
    else if (d.a === 'numero') aj[d.k] = Number(t.value) || 0;
    else if (d.a === 'texto') aj[d.k] = t.value;
    else if (d.a === 'rango') { aj[d.k] = Number(t.value); const pc = Math.round(aj[d.k] * 100); t.style.setProperty('--p', lleno(d.k, aj[d.k])); const lb = $('v-' + d.k); if (lb) lb.textContent = pc + '%'; }
    else if (d.a === 'lista') aj[d.k] = t.value.split(/[,\s]+/).map(Number).filter((x) => x > 0);
    else if (d.a === 'sala') cfg.nombreSala = t.value;
    else if (d.a === 'ptsLiga') cfg.liga.puntos[d.i] = Number(t.value) || 0;
    else if (d.a === 'nombreLiga') cfg.liga.nombre = t.value;
    else if (d.a === 'aporteLiga') cfg.liga.aporte = Math.max(0, Number(t.value) || 0);
    else if (d.a === 'nombrePaq') { const id = d.id, v = t.value; clearTimeout(window.__renT); window.__renT = setTimeout(() => api.renombrarPaquete(id, v).then(() => { const p = paqs.find((x) => x.id === id); if (p) p.nombre = v; toast('Guardado', 900); }), 700); return; }
    else if (d.a === 'hNombre') cfg.tablero[d.i].nombre = t.value;
    else if (d.a === 'hValor') cfg.tablero[d.i].valor = Number(t.value) || 0;
    else return;
    guardar();
  });
  document.addEventListener('change', (e) => {
    const t = e.target, d = t.dataset, aj = cfg.ajustes; if (!d.a) return;
    if (d.a === 'sel') {
      aj[d.k] = /^desafio(Tiros|Seg)$/.test(d.k) ? Number(t.value) : t.value;
      if (d.k === 'tablero') { const v = {}; cfg.tablero.forEach((h) => { v[h.id] = h.tecla; }); cfg.tablero = B.clonar(B.TABLEROS[t.value]); cfg.tablero.forEach((h) => { h.tecla = v[h.id] || h.tecla || ''; }); }
      guardar(); pintar();
    } else if (d.a === 'resultado') {
      // Nadie puede quedar en dos puestos: si el elegido ya estaba en otro, se intercambian
      const R = cfg.liga.rondas[d.r].resultados, p = Number(d.p), ya = t.value ? R.indexOf(t.value) : -1;
      if (ya >= 0 && ya !== p) R[ya] = R[p];
      R[p] = t.value; guardar(); pintar();
    } else if (d.a === 'nombre') renombrar(cfg.jugadores[d.i], t);
    else if (d.a === 'hTipo') { cfg.tablero[d.i].tipo = t.value; guardar(); }
  });
  const normT = (k) => String(k || '').split('+').filter(Boolean).sort().join('+');
  function quitarTecla(k) { k = normT(k); cfg.tablero.forEach((h) => { if (normT(h.tecla) === k) h.tecla = ''; }); Object.keys(cfg.teclas).forEach((a) => { cfg.teclas[a] = cfg.teclas[a].filter((x) => normT(x) !== k); }); }

  // ------------------------------------------------------------ foto
  function modalNuevoJugador() {
    const liga = cfg.ajustes.tipoJuego === 'liga';
    let invitado = false;
    abrirModal(`<h3>Jugador nuevo</h3><div class="sub">Queda guardado como perfil y entra a esta partida</div>
      <input type="text" id="njNombre" maxlength="16" placeholder="Nombre" style="width:100%;margin:6px 0 12px">
      ${liga ? '<div class="seg"><button id="njLiga" class="on">Jugador de la liga</button><button id="njInv">Invitado</button></div><p class="ayuda" style="margin-top:-4px">El invitado juega pero no suma en la liga.</p>' : ''}
      <button class="btn" id="njOk">Agregar</button><button class="btn2" id="njCancel">Cancelar</button>`);
    const n = $('njNombre'); setTimeout(() => n.focus(), 50);
    if (liga) {
      $('njLiga').onclick = () => { invitado = false; $('njLiga').classList.add('on'); $('njInv').classList.remove('on'); };
      $('njInv').onclick = () => { invitado = true; $('njInv').classList.add('on'); $('njLiga').classList.remove('on'); };
    }
    $('njCancel').onclick = cerrarModal;
    $('njOk').onclick = () => {
      const nombre = n.value.trim(); if (!nombre) { toast('Escribe el nombre'); return; }
      if (cfg.jugadores.some((x) => x.nombre.trim().toLowerCase() === nombre.toLowerCase())) { toast('Ya hay un jugador llamado ' + nombre, 2600); return; }
      const k = cfg.jugadores.length + 1, id = 'j' + Date.now().toString(36);
      cfg.jugadores.push({ id, nombre, av: (k % B.N_RANAS) + 1, invitado });
      if (seleccion) seleccion.push(id);
      cerrarModal(); guardar(true); pintar(); toast(nombre + (invitado ? ' entra como invitado' : ' entra a la ronda'), 2200);
    };
  }
  /**
   * Foto del perfil. La ventana no se cierra mientras se elige: se ve la vista previa, se confirma,
   * se guarda con avance a la vista y solo entonces vuelve al perfil ya actualizado.
   * Si se cancela la cámara o la galería, la ventana sigue abierta.
   */
  function menuFoto(i, msg) {
    const j = cfg.jugadores[i]; if (!j) return cerrarModal();
    const tiene = !!cfg.media['foto_' + j.id];
    abrirModal(`<div class="fp-cab"><span class="av fp-av">${img(j)}</span><div><h3>Foto de ${esc(j.nombre)}</h3><div class="sub">${tiene ? 'Foto propia' : 'Rana ' + (Number(j.av) || 1)}</div></div></div>
      <div class="fp-msg${msg ? ' ver' : ''}" id="fpMsg">${esc(msg || '')}</div>
      <div class="grid2"><button class="btn" id="fpCam">${IC.cam} Tomar foto</button><button class="btn2" id="fpGal">${IC.file} Galería</button></div>
      <div class="lb2" style="margin:14px 0 8px">O usa una rana</div>
      <div class="ranas">${Array.from({ length: B.N_RANAS }, (_, k) => `<button class="av${!tiene && Number(j.av) === k + 1 ? ' on' : ''}" data-rana="${k + 1}" aria-label="Rana ${k + 1}"><img src="../img/ranas/mini/${k + 1}.jpg" alt=""></button>`).join('')}</div>
      ${tiene ? `<button class="btn2 peligro" id="fpQuitar">Quitar la foto</button>` : ''}
      <button class="btn2" id="fpCerrar">Listo</button>`);
    cargarImgs();
    $('fpCerrar').onclick = cerrarModal;
    $('fpCam').onclick = () => elegirFoto(i, 'user');
    $('fpGal').onclick = () => elegirFoto(i, null);
    document.querySelectorAll('#modalCaja [data-rana]').forEach((x) => {
      x.onclick = async () => {
        const v = Number(x.dataset.rana);
        document.querySelectorAll('#modalCaja [data-rana]').forEach((y) => y.classList.toggle('on', y === x));
        try {
          j.av = v; if (cfg.media['foto_' + j.id]) await api.borrar('foto_' + j.id);
          await guardar(true); await recargar();
          cerrarModal(); toast(j.nombre + ' ya tiene su rana');
        } catch (e) { menuFoto(i, 'No se pudo guardar. Revisa la conexión con la máquina.'); }
      };
    });
    if ($('fpQuitar')) $('fpQuitar').onclick = () => {
      // Borrar pide confirmar dentro de la misma ventana
      const bq = $('fpQuitar');
      if (!bq.dataset.seguro) { bq.dataset.seguro = '1'; bq.textContent = 'Toca otra vez para quitar la foto'; setTimeout(() => { if ($('fpQuitar')) { delete bq.dataset.seguro; bq.textContent = 'Quitar la foto'; } }, 3500); return; }
      (async () => { try { bq.disabled = true; await api.borrar('foto_' + j.id); await recargar(); menuFoto(i, 'Foto quitada: ahora usa su rana'); } catch (e) { menuFoto(i, 'No se pudo quitar. Revisa la conexión.'); } })();
    };
  }
  function elegirFoto(i, captura) {
    const j = cfg.jugadores[i];
    elegirArchivo('image/*', async (file) => {
      let blob;
      try { blob = await reducir(file, 1280); } catch (e) { return menuFoto(i, 'Esa imagen no se pudo abrir. Prueba con otra.'); }
      const u = URL.createObjectURL(blob);
      abrirModal(`<h3>Foto de ${esc(j.nombre)}</h3><div class="sub">Así se verá en la máquina</div>
        <div class="fp-prev"><img src="${u}" alt=""></div>
        <div class="fp-msg" id="fpMsg"></div>
        <button class="btn" id="fpUsar">Usar esta foto</button>
        <div class="grid2"><button class="btn2" id="fpOtra">Elegir otra</button><button class="btn2" id="fpVolver">Volver</button></div>`);
      $('fpVolver').onclick = () => menuFoto(i);
      $('fpOtra').onclick = () => elegirFoto(i, captura);
      $('fpUsar').onclick = async () => {
        const bu = $('fpUsar'); bu.disabled = true; bu.textContent = 'Guardando…'; $('fpOtra').disabled = true; $('fpVolver').disabled = true;
        try {
          await api.subir('foto_' + j.id, blob, 'jpg'); await recargar();
          URL.revokeObjectURL(u); cerrarModal(); toast('Foto de ' + j.nombre + ' guardada');
        } catch (e) {
          bu.disabled = false; bu.textContent = 'Intentar de nuevo'; $('fpOtra').disabled = false; $('fpVolver').disabled = false;
          const m = $('fpMsg'); if (m) { m.textContent = 'No se pudo guardar. Revisa la conexión con la máquina.'; m.classList.add('ver'); }
        }
      };
    }, captura);
  }
  function reducir(file, max) {
    return new Promise((ok, mal) => {
      const im = new Image(), u = URL.createObjectURL(file);
      im.onload = () => { const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob((b) => (b ? ok(b) : mal()), 'image/jpeg', 0.86); };
      im.onerror = () => mal(); im.src = u;
    });
  }

  // ------------------------------------------------------------ grabadora
  /**
   * El control abierto desde la máquina (http://IP:8080) no puede usar el micrófono en el iPhone (exige https).
   * Se abre la grabadora segura de la página web; al terminar, manda el audio a esta ventana y aquí se sube a la máquina.
   */
  function grabadoraSegura(slot, titulo, subirA, refrescar, alGuardar) {
    const url = B.GRABADORA + '?slot=' + encodeURIComponent(slot) + '&titulo=' + encodeURIComponent(titulo) + '&origen=' + encodeURIComponent(location.origin);
    abrirModal(`<h3>${esc(titulo)}</h3><div class="sub">Se abre la grabadora en una pestaña nueva (necesita internet). Graba, toca <b>Guardar en la bolirana</b> y vuelve aquí.</div>
      <button class="btn" id="gsAbrir">Abrir la grabadora</button>
      <button class="btn2" id="gsArchivo">Subir un audio que ya tengo</button>
      <button class="btn2" id="gsCancel">Cancelar</button>`);
    let ventana = null;
    const alMensaje = async (e) => {
      if (e.origin !== B.ORIGEN_GRABADORA || !e.data || e.data.tipo !== 'blGrabacion' || e.data.slot !== slot) return;
      const responder = (ok, error) => { try { e.source.postMessage({ tipo: 'blGrabacionOk', ok, error }, B.ORIGEN_GRABADORA); } catch (er) { } };
      const ex = /^(m4a|webm|wav)$/.test(e.data.ext) ? e.data.ext : 'm4a';
      try {
        toast('Guardando…', 6000);
        await subirA(new Blob([e.data.datos], { type: e.data.mime || 'audio/mp4' }), ex);
        await refrescar(); if (alGuardar) await alGuardar();
        responder(true); toast('Grabación guardada en la bolirana'); cerrarModal(); quitar();
      } catch (er) { responder(false, 'sin conexión'); toast('No se pudo guardar en la bolirana'); }
    };
    const quitar = () => window.removeEventListener('message', alMensaje);
    window.addEventListener('message', alMensaje);
    $('gsAbrir').onclick = () => { ventana = window.open(url, 'blgrabadora'); if (!ventana) toast('Permite abrir ventanas para usar la grabadora'); };
    $('gsArchivo').onclick = () => { quitar(); cerrarModal(); elegirArchivo('audio/*', async (f) => { toast('Subiendo…', 6000); try { await subirA(f, ext(f)); toast('Guardado'); await refrescar(); if (alGuardar) await alGuardar(); } catch (er) { toast('No se pudo subir'); } }); };
    $('gsCancel').onclick = () => { quitar(); cerrarModal(); };
  }
  function grabar(slot, titulo, paqId, alGuardar) {
    const subirA = (b, ex2) => paqId ? api.subirAPaquete(paqId, slot, b, ex2) : api.subir(slot, b, ex2);
    const refrescar = () => paqId ? cargarPaquetes() : recargar();
    const puedeWeb = navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && window.isSecureContext;
    if (!(N && N.grabarIniciar) && !puedeWeb && !B.WEB) return grabadoraSegura(slot, titulo, subirA, refrescar, alGuardar);
    if (!(N && N.grabarIniciar) && !puedeWeb) {
      return elegirArchivo('audio/*', async (f) => { toast('Subiendo…', 6000); try { await subirA(f, ext(f)); toast('Guardado'); await refrescar(); if (alGuardar) await alGuardar(); } catch (e) { toast('No se pudo subir'); } }, 'user');
    }
    let rec = null, trozos = [], flujo = null, ini = 0, reloj = null, blob = null, ex = 'm4a';
    const inicial = () => {
      abrirModal(`<h3>${esc(titulo)}</h3><div class="sub">Graba la voz tal como quieres que suene en la máquina</div><button class="rec" id="recBtn">GRABAR</button><div class="reloj" id="recReloj">0:00</div><button class="btn2" id="recCancel">Cancelar</button>`);
      $('recBtn').onclick = empezar; $('recCancel').onclick = cancelar;
    };
    async function empezar() {
      if (N && N.grabarIniciar) {
        const r = N.grabarIniciar();
        if (r === 'permiso') return toast('Permite el micrófono y vuelve a tocar GRABAR', 3500);
        if (r !== 'ok') return toast('No se pudo grabar: ' + r, 3500);
      } else {
        try { flujo = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return toast('Permite el micrófono'); }
        trozos = []; rec = new MediaRecorder(flujo); ex = (rec.mimeType || '').includes('mp4') ? 'm4a' : 'webm';
        rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) trozos.push(ev.data); }; rec.start();
      }
      ini = Date.now(); const b = $('recBtn'); b.textContent = 'DETENER'; b.classList.add('grabando'); b.onclick = detener;
      reloj = setInterval(() => { const s = Math.floor((Date.now() - ini) / 1000); $('recReloj').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (s >= 60) detener(); }, 200);
    }
    async function detener() {
      clearInterval(reloj);
      if (N && N.grabarDetener) {
        const b64 = N.grabarDetener(); if (!b64) { toast('La grabación salió vacía'); return inicial(); }
        blob = new Blob([B.b64aBytes(b64)], { type: 'audio/mp4' }); ex = 'm4a';
      } else {
        await new Promise((ok) => { rec.onstop = ok; rec.stop(); }); flujo.getTracks().forEach((x) => x.stop());
        blob = new Blob(trozos, { type: rec.mimeType || 'audio/webm' });
      }
      const u = URL.createObjectURL(blob);
      abrirModal(`<h3>¿Así está bien?</h3><div class="sub">${esc(titulo)}</div><div id="recEditor"></div><button class="btn" id="recOk">Guardar en la máquina</button><button class="btn2" id="recProbar">Guardar y escuchar en la máquina</button><button class="btn2" id="recOtra">Repetir</button><button class="btn2" id="recCancel">Cancelar</button>`);
      const editor = window.BLRecorte ? BLRecorte.crear($('recEditor'), blob) : null;
      if (!editor) $('recEditor').innerHTML = `<audio controls src="${u}"></audio>`;
      const subir = async (probar) => { try { toast('Guardando…', 6000); const r = editor ? await editor.obtener() : { blob }; if (editor) editor.cerrar(); await subirA(r.blob, r.ext || ex); cerrarModal(); toast('Guardado'); await refrescar(); if (alGuardar) await alGuardar(); if (probar) cmd('probar', paqId ? { slot, origen: 'paquete', paquete: paqId } : { slot, origen: 'media' }); } catch (e) { toast('No se pudo guardar'); } };
      $('recOk').onclick = () => subir(false); $('recProbar').onclick = () => subir(true); $('recOtra').onclick = () => { if (editor) editor.cerrar(); inicial(); }; $('recCancel').onclick = () => { if (editor) editor.cerrar(); cancelar(); };
    }
    function cancelar() { clearInterval(reloj); try { if (N && N.grabarCancelar) N.grabarCancelar(); else if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) { } if (flujo) flujo.getTracks().forEach((x) => x.stop()); cerrarModal(); }
    inicial();
  }

  // ------------------------------------------------------------ aprender teclas
  let aprendiendo = false;
  async function aprender(nombre, asignar) {
    let n0; try { n0 = (await api.get('/api/tecla')).n; } catch (e) { return toast('Sin conexión con la máquina'); }
    aprendiendo = true; await cmd('aprender', { nombre });
    abrirModal(`<h3>Lanza una bola o presiona</h3><div class="reloj" style="color:var(--ac)">${esc(nombre)}</div><div class="sub" style="margin-top:10px">Esperando la tecla de la máquina…</div><button class="btn2" id="aprCancel">Cancelar</button>`);
    $('aprCancel').onclick = () => { aprendiendo = false; cmd('aprendido', {}); cerrarModal(); };
    const t0 = Date.now();
    while (aprendiendo && Date.now() - t0 < 90000) {
      await new Promise((r) => setTimeout(r, 300));
      let r; try { r = await api.get('/api/tecla'); } catch (e) { continue; }
      if (r.n !== n0 && r.tecla) {
        // Un hueco manda varias teclas (L, Z y su letra), a veces en dos tandas: se espera a que dejen de llegar
        const t1 = Date.now(); let n1 = r.n, quieto = Date.now();
        while (Date.now() - t1 < 4000 && Date.now() - quieto < 1100) {
          await new Promise((ok) => setTimeout(ok, 250));
          try { const r2 = await api.get('/api/tecla'); if (r2.n !== n1) { n1 = r2.n; quieto = Date.now(); } r = r2; } catch (e) { }
        }
        aprendiendo = false; asignar(r.tecla); await guardar(true);
        cmd('aprendido', { tecla: r.tecla, nombre }); cerrarModal(); toast(nombre + ' = ' + r.tecla.replace(/KEYCODE_/g, ''), 2500); pintar(); return;
      }
    }
    if (aprendiendo) { aprendiendo = false; cmd('aprendido', {}); cerrarModal(); toast('No llegó ninguna tecla'); }
  }

  // ------------------------------------------------------------ aviso en la pantalla de bloqueo (app Android)
  let ultimoAviso = '';
  function avisoActivo() { try { return localStorage.getItem('avisoBloqueo') !== '0'; } catch (e) { return true; } }
  function actualizarAviso() {
    if (!N || !N.avisoMostrar) return;
    const st = estado || {};
    let a = null;
    if (conectado && avisoActivo()) {
      if (st.pantalla === 'partida' && st.fase === 'jugando' && st.comps && st.comps.length) {
        const c = st.comps[st.actual] || {}, lz = st.lanzador || {}, t = st.turno || {};
        const tipo = (TIPOS.find((x) => x[0] === st.tipo) || [0, 'Partida'])[1];
        a = ['Lanza ' + (lz.nombre || c.nombre || ''), fmt(c.puntos) + ' de ' + fmt(st.meta) + ' · turno +' + fmt(t.puntos || 0) + ' · bola ' + (t.bolas || 0) + ' de ' + (st.bolasPorTurno || 6),
          tipo + ' · ronda ' + st.ronda, 'finTurno|Siguiente turno;deshacer|Deshacer'];
      } else if (st.pantalla === 'desafio' && st.desafio) {
        const d = st.desafio, yo = (d.posiciones || []).find((q) => q.nombre === d.jugador) || {};
        a = ['Desafío · ' + (d.jugador || ''), d.nombre + ' · ' + fmt(yo.valor || 0) + ' · turno ' + d.turno + ' de ' + d.de, 'Desafío', d.espera ? 'finTurno|' + (d.sigue ? 'Siguiente jugador' : 'Ver resultado') : 'finTurno|Terminar turno'];
      } else if (st.capa === 'ganador' && st.fase === 'fin' && st.comps) {
        const g = st.comps.slice().sort((x, y) => x.puesto - y.puesto)[0] || {};
        a = ['Ganó ' + (g.nombre || ''), '¿Revancha? Ábrela desde la app', 'Chico terminado', ''];
      }
    }
    const k = JSON.stringify(a);
    if (k === ultimoAviso) return;
    ultimoAviso = k;
    try { if (a) N.avisoMostrar(a[0], a[1], a[2], a[3]); else N.avisoQuitar(); } catch (e) { }
  }

  // ------------------------------------------------------------ estado en vivo
  let ultimoFin = '', ultimosDatos = null;
  let firmaEstado = '', firmaActu = '', cargada = false;
  // Estado de la partida: espera larga (llega apenas cambia algo en la bolirana); por Bluetooth, consulta periódica
  let estN = -1;
  async function sondear() {
    let espera = 1000;
    if (conectado) {
      const bt = !!(N && conexion.tipo === 'bt');
      const largo = estN >= 0 && !bt;
      try {
        estado = await api.get('/api/estado' + (largo ? '?desde=' + estN + '&esperar=12000' : ''));
        if (estado._n != null) estN = estado._n;
        if (!cargada) { cfg = await api.config(); cargada = true; aplicarTema(); pintar(); }
        marcarConexion();
        actualizarAviso(); barraEnJuego();
        // Otro celular (o la máquina) cambió los datos: este celular los vuelve a leer
        if (estado._datos != null) {
          if (ultimosDatos != null && estado._datos !== ultimosDatos) { setTimeout(recargarSeguro, 700); if (tab === 'sonidos') cargarPaquetes(); }
          ultimosDatos = estado._datos;
        }
        // La máquina se actualizó con esta página abierta: se vuelve a cargar sola, para no quedarse con las opciones de antes
        if (!B.WEB && !N && estado._v) { if (vMaq && vMaq !== estado._v) { location.reload(); return; } vMaq = estado._v; }
        const fin = estado.fase === 'fin' || estado.capa === 'desafioFin' || estado.capa === 'torneoFin' ? [estado.capa, estado.fase, estado.tipo, (estado.comps || []).length].join() : '';
        if (fin && fin !== ultimoFin) { setTimeout(recargarSeguro, 1500); setTimeout(recargarSeguro, 6000); }
        ultimoFin = fin;
        const f = JSON.stringify([estado.pantalla, estado.fase, estado.capa, estado.actual, estado.turno, estado.comps, B.WEB && pantallaAbierta(), estado.torneo, estado.desafio, estado.musica]);
        const fa = JSON.stringify([estado.actualizacion || {}, (estado.musica || {}).permiso, (estado.musica || {}).sinPantalla]);
        if (tab === 'mas' && fa !== firmaActu && $('modal').classList.contains('oculto') && !document.activeElement.matches('input,select')) { firmaActu = fa; pintar(); }
        if (tab === 'juego' && f !== firmaEstado && $('modal').classList.contains('oculto')) { firmaEstado = f; pintar(); }
        rocolaAlDia();
        espera = estado._n == null ? 1000 : bt ? 600 : 30;
      } catch (e) { marcarConexion(true); espera = 1500; }
    }
    setTimeout(sondear, espera);
  }
  window.PANEL = { atras() { if (!$('modal').classList.contains('oculto')) { aprendiendo = false; cerrarModal(); return true; } if (N && conectado) { return false; } return false; } };
  marcarConexion(!conectado); pintar(); sondear(); recibirVoces();
  if (N && N.estado) { try { const s = JSON.parse(N.estado()); if (s.conectado) window.__nativoEvento('conexion', JSON.stringify({ ok: true, tipo: s.tipo, nombre: s.nombre })); } catch (e) { } }
})();
