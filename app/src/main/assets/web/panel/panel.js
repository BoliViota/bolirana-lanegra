/* Bolirana LaNegra — control desde el celular */
(function () {
  'use strict';
  const B = window.BLBase, api = B.api, N = window.Nativo || null;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('es-CO');
  const IC = {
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
  let seleccion = null;             // ids que juegan la próxima partida
  let actuCel = { fase: '' };       // actualización de la app del celular
  let infoMaq = null;               // versión de la máquina

  // ------------------------------------------------------------ utilidades
  let toastT = null;
  function toast(t, ms) { const el = $('toast'); el.textContent = t; el.classList.remove('oculto'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('oculto'), ms || 2200); }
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
  async function recargar() { try { cfg = await api.config(); cargada = true; migrarClaveVoz(); aplicarTema(); pintar(); } catch (e) { } }
  function aplicarTema() { const t = ['tv', 'neon', 'taberna'].indexOf(cfg.ajustes.tema) >= 0 ? cfg.ajustes.tema : 'taberna'; ['tv', 'neon', 'taberna'].forEach((x) => document.body.classList.toggle('tema-' + x, x === t)); const mc = document.querySelector('meta[name=theme-color]:last-of-type'); if (mc) mc.content = t === 'taberna' ? '#140A04' : '#07070D'; $('sala').textContent = cfg.nombreSala || 'LaNegra'; }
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
        <input id="ptVal" class="pt-campo" type="${op.numero ? 'number' : 'text'}"${op.numero ? ' inputmode="numeric" min="1" step="1"' : ' maxlength="40"'} value="${esc(valor == null ? '' : String(valor))}">
        ${op.rapidos ? `<div class="pt-rap">${op.rapidos.map((v) => `<button class="btn2" data-v="${v}">${v}</button>`).join('')}</div>` : ''}
        <button class="btn" id="ptSi">${esc(op.si || 'Aceptar')}</button><button class="btn2" id="ptNo">Cancelar</button>`);
      const campo = $('ptVal');
      const listo = () => { const v = campo.value.trim(); cerrarModal(); ok(v || null); };
      $('ptSi').onclick = listo; $('ptNo').onclick = () => { cerrarModal(); ok(null); };
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') listo(); });
      document.querySelectorAll('#modalCaja .pt-rap button').forEach((b) => { b.onclick = () => { campo.value = b.dataset.v; listo(); }; });
      setTimeout(() => { try { campo.focus(); campo.select(); } catch (e) { } }, 60);
    });
  }
  $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && !aprendiendo) cerrarModal(); });

  // ------------------------------------------------------------ pestañas
  $('tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (!conectado) { toast('Primero conecta con la máquina'); return; }
    tab = b.dataset.tab; if (tab === 'sonidos') { paqs = null; sonVista = null; }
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
  function pintar() {
    const m = $('main');
    const webSinMaquina = B.WEB && !modoDemo();
    document.body.classList.toggle('sin-tabs', webSinMaquina);
    const vista = webSinMaquina ? 'conectarWeb' : conectado ? tab : 'conexion';
    const html = webSinMaquina ? vConectarWeb() : conectado ? { juego: vJuego, jugadores: vJugadores, sonidos: vSonidos, liga: vLiga, mas: vMas }[tab]() : vConexion();
    if (html === ultimoHtml && vista === ultimaVista) return;
    if (vista !== ultimaVista || !m.firstChild) m.innerHTML = html;
    else { const t = document.createElement('template'); t.innerHTML = html; parchar(m, t.content); }
    ultimoHtml = html; ultimaVista = vista;
    cargarImgs();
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
      h += `<p class="ayuda">El celular y la máquina en la misma red WiFi.</p>
        ${encontradas.map((ip) => `<div class="fila"><span class="t">Bolirana<small>${esc(ip)}</small></span><button class="ic on" data-a="conectar" data-t="wifi" data-d="${esc(ip)}" aria-label="Conectar">${IC.play}</button></div>`).join('')}
        <button class="btn" data-a="buscar">Buscar la máquina</button>
        <div class="fila"><input type="text" id="ipManual" inputmode="decimal" placeholder="IP, ej. 192.168.1.50" style="flex:1;border:0;background:none" value="${esc(localStorage.getItem('ip') || '')}"><button class="ic" data-a="ipManual" aria-label="Conectar">${IC.play}</button></div>`;
    } else if (v === 'bt') {
      let lista = []; try { lista = JSON.parse(N.listarBluetooth() || '[]'); } catch (e) { }
      h += `
        ${lista.length ? lista.map((d) => `<div class="fila"><span class="t">${esc(d.nombre || 'Sin nombre')}<small>${esc(d.mac)}</small></span><button class="ic on" data-a="conectar" data-t="bt" data-d="${esc(d.mac)}" aria-label="Conectar">${IC.play}</button></div>`).join('') : '<div class="card ayuda">No hay aparatos emparejados.</div>'}
        <button class="btn2" data-a="ajBt">Abrir ajustes de Bluetooth</button><button class="btn2" data-a="vc" data-v="bt">Actualizar lista</button>`;
    } else {
      h += `<div class="card"><p class="ayuda" style="margin:0">Si no hay WiFi en el local, la máquina crea su propia red:</p>
        <ol class="ayuda" style="padding-left:18px;margin:8px 0 0"><li>En la máquina: Menú del operador → Red propia de la máquina → Encendida.</li><li>En el celular: conéctate a la red que aparece en la pantalla de la máquina.</li><li>Vuelve aquí y toca Buscar.</li></ol></div>
        <button class="btn" data-a="buscar">Buscar la máquina</button>
        ${encontradas.map((ip) => `<div class="fila"><span class="t">Bolirana<small>${esc(ip)}</small></span><button class="ic on" data-a="conectar" data-t="wifi" data-d="${esc(ip)}" aria-label="Conectar">${IC.play}</button></div>`).join('')}`;
    }
    h += `<button class="btn2" data-a="demoApp" style="margin-top:22px">Probar sin máquina (modo demostración)</button>`;
    return h;
  }
  window.__nativoEvento = function (tipo, json) {
    let d = {}; try { d = JSON.parse(json || '{}'); } catch (e) { }
    if (tipo === 'wifi') { encontradas = d.ips || []; if (!encontradas.length) toast('No se encontró la máquina en esta red'); pintar(); }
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
    if (B.WEB) return `<div class="card conecta on"><span class="lb2">Modo demostración</span><span class="t">Estás probando sin máquina: este control maneja una pantalla abierta en este mismo navegador. Para manejar la bolirana de verdad, conecta el celular a la máquina.</span><button class="btn" data-a="salirDemo">Conectar el celular a la bolirana</button></div>`;
    return `<div class="card conecta"><span class="lb2">Conexión</span><span class="t">Conectado a la bolirana en <b>${esc(location.host)}</b></span><button class="btn2" data-a="conectarMaquina">Cómo dejarlo como app en el celular</button></div>`;
  }
  function vConectarWeb() {
    const ip = ipGuardada();
    const icQR = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3M21 14v.01M14 21h.01M17.5 21H21v-3.5"/></svg>';
    return `<div class="cw"><div class="cw-cab"><img src="${B.RAIZ}/img/logo-rana-512.png" alt="" class="cw-logo"><div><h1>Control de la bolirana</h1>
      <p>Este celular es el control; la bolirana tiene su propia pantalla.</p></div></div>
      ${ip ? `<button class="btn" data-a="abrirMaquina" data-ip="${esc(ip)}">Abrir el control · ${esc(ip)}</button>` : ''}
      <div class="card conecta"><span class="lb2">${ip ? 'Otra bolirana' : 'Conectar'}</span>
        <button class="cw-qr" data-a="escanearQR"><span class="cw-qr-ic">${icQR}</span><span class="cw-qr-tx"><b>Escanear el código QR</b><small>Está en la pantalla de inicio de la bolirana</small></span><span class="cw-qr-fl" aria-hidden="true">›</span></button>
        <div class="cw-o"><span>o escribe la dirección</span></div>
        <div class="cw-ip"><span>http://</span><input type="text" id="cwIp" inputmode="decimal" autocomplete="off" placeholder="192.168.1.20" value="${esc(ip)}"><span>:8080</span></div>
        <div class="ayuda" id="cwErr" style="color:var(--ac);min-height:0;margin:0"></div>
        <button class="btn" data-a="abrirMaquinaIp">Conectar</button>
        <p class="ayuda" style="margin:0">El celular debe estar en el <b>mismo WiFi</b> que la bolirana, o en su red propia (el nombre y la clave salen en su pantalla).</p></div>
      <p class="ayuda">Ya conectado, en el iPhone toca <b>Compartir → Agregar a inicio</b> para tener el control como app. En Android también puedes instalar <b>Bolirana Operador</b>.</p>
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
  function irAMaquina(texto, err) {
    const v = String(texto || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const m = /^(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{2,5}))?$/.exec(v);
    if (!m || m[1].split('.').some((n) => Number(n) > 255)) { if (err) err.textContent = 'Escribe la dirección tal como sale en la pantalla, por ejemplo 192.168.42.20'; return; }
    try { localStorage.setItem('blIpMaquina', m[1]); } catch (e) { }
    const url = B.urlPanelMaquina(m[1], m[2] || 8080);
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
      ${jugando ? `<div class="demo-huecos">${huecos.map((h) => `<button class="btn2" data-a="bolaDemo" data-id="${esc(h.id)}">${esc(h.nombre)}<small>${fmt(h.valor)}</small></button>`).join('')}</div>
      <button class="btn2" data-a="botonDemo" data-v="FIN">Bola perdida (cayó sin atinar)</button>` : '<span class="t">Los huecos aparecen cuando haya una partida en juego.</span>'}
      <div class="demo-bt"><button class="btn2" data-a="botonDemo" data-v="A">Botón CAMBIAR</button><button class="btn" data-a="botonDemo" data-v="B">Botón ACEPTAR</button></div></div>`;
  }
  function vJuego() {
    return avisoInstalar() + vJuego1();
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
    const act = st.comps[st.actual] || {}, t = st.turno || { bolas: 0, puntos: 0 }, lz = st.lanzador || {};
    return `<h2>En juego · ronda ${st.ronda}${st.loteria ? ' · lotería ' + st.loteria.numero : ''}</h2>
      <div class="card on lanza"><span class="av" style="width:60px;height:60px">${lz.id ? img(lz) : ''}</span><span><span class="ayuda" style="margin:0">Lanzando</span><br><b style="font-size:22px">${esc(act.nombre)}</b><br><span class="ayuda" style="margin:0">Turno +${fmt(t.puntos)} · bolas ${t.bolas}/${st.bolasPorTurno}</span></span><span class="num grande">${fmt(act.puntos)}</span></div>
      ${st.comps.map((c, i) => `<div class="fila"><span class="t">${c.puesto ? c.puesto + '° ' : ''}${esc(c.nombre)}${c.invitado ? ' <span class="tag inv">INVITADO</span>' : ''}</span><button class="ic" data-a="ajustar" data-id="${esc(c.id)}" data-s="-1" aria-label="Restar">−</button><b class="num" style="min-width:64px;text-align:right;font-size:20px">${fmt(c.puntos)}</b><button class="ic" data-a="ajustar" data-id="${esc(c.id)}" data-s="1" aria-label="Sumar">+</button></div>`).join('')}
      <div class="grid3" style="margin:8px 0 12px">
        <button class="acc" data-a="c" data-c="finTurno">${IC.skip}Fin de turno</button>
        <button class="acc" data-a="c" data-c="deshacer">${IC.undo}Deshacer</button>
        <button class="acc" data-a="ruleta">${IC.wheel}Ruleta</button>
        <button class="acc" data-a="agregarJ">${IC.pm}Agregar</button>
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
  /** Barra "Partida en juego" sobre las pestañas cuando estás en otra pestaña */
  function barraEnJuego() {
    let b = $('barraJuego');
    const st = estado || {}, jugando = conectado && ((st.pantalla === 'partida' && st.fase === 'jugando') || st.pantalla === 'desafio' || st.pantalla === 'torneo' || st.pantalla === 'sorteo' || st.pantalla === 'foto');
    if (!b) { b = document.createElement('button'); b.id = 'barraJuego'; b.dataset.a = 'irJuego'; document.body.appendChild(b); }
    const lz = st.lanzador || (st.comps || [])[st.actual] || {};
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
      ${d.posiciones.map((q, i) => `<div class="fila"><span class="t"><b>${i + 1}°</b> ${esc(q.nombre)}<small>${q.tiros} ${q.tiros === 1 ? 'tiro' : 'tiros'}${q.fin ? ' · terminó' : ''}</small></span><b class="num">${fmt(q.valor)}</b></div>`).join('')}
      <div class="grid3" style="margin:8px 0 12px">
        <button class="acc" data-a="c" data-c="finTurno">${IC.skip}Terminar turno</button>
        <button class="acc" data-a="c" data-c="callar">${IC.mute}Silenciar</button>
        <button class="acc" data-a="salirDesafio">${IC.stop}Salir</button>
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
    const avisoWeb = B.WEB && !pantallaAbierta() ? `<div class="card on conecta"><span class="lb2">¿Dónde vas a jugar?</span><span class="t"><b style="color:var(--tx)">En la bolirana:</b> conecta este celular a la máquina para manejarla.</span><button class="btn" data-a="salirDemo">Conectar el celular a la bolirana</button><span class="t" style="margin-top:6px"><b style="color:var(--tx)">En un televisor o computador:</b> abre la pantalla del juego en este mismo navegador. Al tocar Start se abre sola.</span><button class="btn2" data-a="abrirJuego">Abrir la pantalla del juego aquí</button></div>` : '';
    if (!seleccion) seleccion = cfg.jugadores.slice(0, aj.nJugadores).map((j) => j.id);
    const paso = (k, v, lb) => `<div class="fila"><span class="t">${lb}</span><span class="paso"><button class="ic" data-a="paso" data-k="${k}" data-s="-1" aria-label="Menos">−</button><b>${esc(v)}</b><button class="ic" data-a="paso" data-k="${k}" data-s="1" aria-label="Más">+</button></span></div>`;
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
      ${aj.tipoJuego === 'desafio' ? '<button class="btn grande" data-a="start" style="margin-top:14px">Start</button>' : `<h2>Reglas</h2>
      ${paso('puntosMeta', fmt(aj.puntosMeta), aj.tipoJuego === 'torneo' ? 'Puntos por partido' : 'Puntos para ganar')}`}
      ${aj.tipoJuego === 'desafio' ? '' : `${aj.tipoJuego === 'torneo' ? '' : `${tog('equipos', 'Jugar por equipos')}${aj.equipos ? paso('nEquipos', aj.nEquipos, 'N° de equipos') : ''}`}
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
        <button class="ic${cfg.media['nombre_' + j.id] ? ' on' : ''}" data-a="grabNombre" data-i="${i}" aria-label="Grabar nombre">${IC.mic}</button>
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
      if (r.status === 401 || /invalid_api_key|unauthorized/i.test(st)) throw new Error('Clave no válida');
      if (/quota|credit/i.test(st + msg)) throw new Error('Sin caracteres este mes');
      if (/library voices|upgrade your subscription/i.test(msg)) throw new Error('Esa voz no se puede usar con la cuenta gratis. Crea una en Cambiar → Crear colombiana.');
      if (/voice_limit|maximum amount of custom voices|voice slots/i.test(st + msg)) throw new Error('Ya tienes el máximo de voces creadas. Borra una en elevenlabs.io.');
      if (/missing_permissions/i.test(st)) throw new Error('La clave no tiene permisos completos');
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
  function elCuenta() {
    elPedir('/user/subscription').then((d) => {
      const el = $('vtCuenta'); if (!el || !d) return;
      const q = Math.max(0, (d.character_limit || 0) - (d.character_count || 0));
      el.textContent = q.toLocaleString('es-CO') + ' caracteres disponibles este mes';
    }).catch(() => { });
  }
  function elConectar(volver) {
    abrirModal(`<h3>Voz natural</h3>
      <input type="password" id="elClave" class="pt-campo" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Clave" value="${esc(elClave())}">
      <div id="vtEstado" class="vt-estado" aria-live="polite"><span id="vtCuenta"></span></div>
      <button class="btn" id="elOk">Guardar</button><button class="btn2" id="elNo">Volver</button>`);
    if (elClave()) elCuenta();
    $('elNo').onclick = volver;
    $('elOk').onclick = async () => {
      const k = $('elClave').value.trim();
      if (!k) { Object.assign(cfg.ajustes, { vozClave: '', vozId: '', vozNombre: '' }); guardar(true); toast('Voz natural desactivada'); volver(); return; }
      const est = $('vtEstado'); $('elOk').disabled = true; est.innerHTML = '<span>Comprobando…</span>';
      const ant = elClave(); cfg.ajustes.vozClave = k;
      try { await elPedir('/voices'); guardar(true); toast('Voz natural activada'); elElegirVoz(volver); }
      catch (e) { cfg.ajustes.vozClave = ant; if ($('vtEstado')) { est.innerHTML = '<span class="vt-error">' + esc(e.message) + '</span>'; $('elOk').disabled = false; } }
    };
    setTimeout(() => { try { $('elClave').focus(); } catch (e) { } }, 60);
  }
  let elMuestra = null;
  function elOir(url) { try { if (elMuestra) elMuestra.pause(); elMuestra = new Audio(url); elMuestra.play(); } catch (e) { } }
  function elElegirVoz(volver, pestana) {
    pestana = pestana || (elGet('blElVoz') ? 'mias' : 'crear');
    abrirModal(`<h3>Escoge la voz</h3>
      <div class="seg dos"><button data-p="crear" class="${pestana === 'crear' ? 'on' : ''}">Crear colombiana</button><button data-p="mias" class="${pestana === 'mias' ? 'on' : ''}">Mis voces</button></div>
      <div id="elLista" class="vt-lista"><div class="vt-estado"><span>Buscando voces…</span></div></div>
      <button class="btn2" id="elNo">Volver</button>`);
    document.querySelectorAll('#modalCaja .seg button').forEach((x) => { x.onclick = () => elElegirVoz(volver, x.dataset.p); });
    $('elNo').onclick = volver;
    const pintarLista = (voces, compartidas) => {
      const L = $('elLista'); if (!L) return;
      if (!voces.length) { L.innerHTML = '<div class="vt-estado"><span>' + (compartidas ? 'Sin resultados' : 'Sin voces') + '</span></div>'; return; }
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
    if (pestana === 'crear') {
      const L = $('elLista');
      L.innerHTML = VOCES_COL.map((v, i) => `<button class="vt-voz vt-crear" data-crear="${i}"><div class="vt-voz-t"><b>${esc(v[0])}</b></div><span class="vt-usar">Crear</span></button>`).join('');
      L.querySelectorAll('[data-crear]').forEach((x) => { x.onclick = () => elDisenar(VOCES_COL[+x.dataset.crear], volver); });
      return;
    }
    if (pestana === 'mias') {
      elPedir('/voices').then((d) => {
        const vs = (d.voices || []).filter((v) => v.category !== 'professional' || v.is_owner).map((v) => ({ id: v.voice_id, nombre: v.name, genero: generoEs(v.labels && v.labels.gender), acento: (v.labels && v.labels.accent) || '', edad: edadEs(v.labels && v.labels.age), muestra: v.preview_url, col: esColombiana(Object.assign({}, v, v.labels || {})) + (v.category === 'generated' || v.category === 'cloned' ? 2 : 0) }));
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
  // Voces diseñadas: el plan gratis no deja usar la biblioteca por la app, pero sí voces creadas por uno mismo.
  const VOCES_COL = [
    ['Hombre paisa animador', 'Energetic Colombian man in his thirties from Medellín with a strong paisa accent, speaking Colombian Spanish like a lively bar game announcer: warm, loud, fast and fun.'],
    ['Mujer paisa alegre', 'Cheerful Colombian woman in her twenties from Medellín with a sweet paisa accent, speaking Colombian Spanish with lots of energy, like a fun game show host.'],
    ['Hombre costeño', 'Colombian man from Barranquilla with a Caribbean costeño accent, speaking Colombian Spanish fast and joyful, playful and loud like a party announcer.'],
    ['Mujer costeña', 'Colombian woman from Cartagena with a Caribbean costeño accent, speaking Colombian Spanish with joy, rhythm and a confident playful tone.'],
    ['Hombre bogotano', 'Colombian man from Bogotá with a clear rolo accent, speaking Colombian Spanish with a friendly, confident and enthusiastic sports narrator voice.'],
    ['Señor de tienda', 'Older Colombian man in his sixties from the Antioquia countryside, raspy warm voice, speaking Colombian Spanish like a friendly neighborhood shop owner cheering at a bolirana game.'],
  ];
  const TEXTO_MUESTRA = '¡Quiubo, parceros! Bienvenidos a la bolirana. ¡Doscientos puntos, qué puntería tan berraca! Vamos que la rana está esperando. ¡Moñona, moñona!';
  async function elDisenar(v, volver) {
    abrirModal(`<h3>${esc(v[0])}</h3><div id="elLista" class="vt-lista"><div class="vt-estado"><span>Creando voces…</span></div></div><button class="btn2" id="elOtra">Crear otras</button><button class="btn2" id="elNo">Volver</button>`);
    $('elNo').onclick = () => elElegirVoz(volver, 'crear'); $('elOtra').onclick = () => elDisenar(v, volver);
    $('elOtra').disabled = true;
    let d;
    try {
      const cuerpo = (m) => ({ voice_description: v[1], model_id: m, text: TEXTO_MUESTRA });
      try { d = await elPedir('/text-to-voice/design?output_format=mp3_44100_128', { metodo: 'POST', json: cuerpo('eleven_ttv_v3') }); }
      catch (e) { if (!e.codigo || e.codigo >= 500) throw e; d = await elPedir('/text-to-voice/design?output_format=mp3_44100_128', { metodo: 'POST', json: cuerpo('eleven_multilingual_ttv_v2') }); }
    } catch (e) { const L = $('elLista'); if (L) L.innerHTML = '<div class="vt-estado"><span class="vt-error">' + esc(e.message) + '</span></div>'; if ($('elOtra')) $('elOtra').disabled = false; return; }
    const L = $('elLista'); if (!L) return; $('elOtra').disabled = false;
    const pv = (d.previews || []).filter((x) => x.generated_voice_id);
    if (!pv.length) { L.innerHTML = '<div class="vt-estado"><span class="vt-error">No salió ninguna voz. Toca Crear otras.</span></div>'; return; }
    L.innerHTML = pv.map((x, i) => `<div class="vt-voz"><div class="vt-voz-t"><b>Opción ${i + 1}</b></div><button class="ic" data-oir="${i}" aria-label="Escuchar">${IC.play}</button><button class="vt-usar" data-usar="${i}">Usar</button></div>`).join('');
    const url = (x) => 'data:' + (x.media_type || 'audio/mpeg') + ';base64,' + x.audio_base_64;
    L.querySelectorAll('[data-oir]').forEach((b) => { b.onclick = () => elOir(url(pv[+b.dataset.oir])); });
    elOir(url(pv[0]));
    L.querySelectorAll('[data-usar]').forEach((b) => {
      b.onclick = async () => {
        const x = pv[+b.dataset.usar]; b.disabled = true; b.textContent = '…';
        try {
          const nombre = v[0] + ' ' + (b.dataset.usar * 1 + 1);
          const r = await elPedir('/text-to-voice', { metodo: 'POST', json: { voice_name: 'Bolirana · ' + nombre, voice_description: v[1], generated_voice_id: x.generated_voice_id } });
          Object.assign(cfg.ajustes, { vozId: r.voice_id, vozNombre: nombre }); guardar(true);
          if (elMuestra) elMuestra.pause(); toast('Voz creada: ' + nombre); volver();
        } catch (e) { toast(e.message, 5000); b.disabled = false; b.textContent = 'Usar'; }
      };
    });
  }
  function vozPorTexto(slot, titulo, textoInicial, tonoInicial) {
    const reabrir = (t) => vozPorTexto(slot, titulo, t !== undefined ? t : ($('vtTexto') ? $('vtTexto').value : textoInicial), tono);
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
        const blob = await elGenerar(textoParaVoz(texto), tono), ext = 'mp3';
        if (!$('vtEstado')) return;
        vozVistaPrevia(slot, titulo, texto, tono, blob, ext);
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
  function vozVistaPrevia(slot, titulo, texto, tono, blob, ext) {
    const u = URL.createObjectURL(blob);
    abrirModal(`<h3>${esc(titulo)}</h3><div class="sub">«${esc(texto)}»</div>
      <audio controls src="${u}" class="vt-audio"></audio>
      <button class="btn" id="vtOk">Guardar en la máquina</button><button class="btn2" id="vtProbar">Guardar y oír en la máquina</button>
      <button class="btn2" id="vtOtra">Cambiar</button><button class="btn2" id="vtNo">Cancelar</button>`);
    try { new Audio(u).play(); } catch (e) { }
    const guardarVoz = async (probar) => {
      try {
        toast('Guardando…', 6000);
        const p = await asegurarPropio(); await api.subirAPaquete(p.id, slot, blob, ext); await cargarPaquetes(); await guardar(true);
        cerrarModal(); toast('Guardado: ya suena en la máquina'); pintar();
        if (probar && enBolirana()) cmd('probar', { slot, origen: 'biblioteca' });
      } catch (e) { toast('No se pudo guardar en la máquina'); }
    };
    $('vtOk').onclick = () => guardarVoz(false); $('vtProbar').onclick = () => guardarVoz(true);
    $('vtOtra').onclick = () => vozPorTexto(slot, titulo, texto, tono); $('vtNo').onclick = cerrarModal;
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
      <div class="grid2"><button class="btn2" data-a="nuevoPaq">+ Crear paquete</button><button class="btn2" data-a="importarPaq">${IC.file} Importar paquete</button></div>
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
              <button class="ic" data-a="oir" data-s="${e.slot}" data-o="biblioteca" aria-label="Escuchar en el celular">${IC.cel}</button><button class="ic" data-a="probar" data-s="${e.slot}" data-o="biblioteca" aria-label="Escuchar en la bolirana">${IC.play}</button>${e.slot === 'menu' ? '' : `<button class="ic${grabacionPropia(e.slot) ? ' on' : ''}" data-a="personalizar" data-s="${e.slot}" data-e="${esc(e.etiqueta)}" aria-label="Grabar o subir mi versión">${IC.mic}</button>`}</div>`).join('')}</details>`;
        }).join('');
      })()}
      <button class="btn2" data-a="fabrica">Volver a lo de fábrica</button>
      <h2>Biblioteca de sonidos</h2>
      <p class="ayuda">Escucha cada sonido de fábrica. Con ${IC.mic.replace('<svg', '<svg style="width:15px;height:15px;vertical-align:-2px;color:var(--ac)"')} lo reemplazas por tu voz o por un archivo; se cambia en todos los momentos donde suena.</p>
      ${Object.keys(B.CATEGORIAS).map((c) => `<details class="card" data-son="bib_${c}"${abiertasSon.has('bib_' + c) ? ' open' : ''}><summary><span class="t"><b>${esc(B.CATEGORIAS[c])}</b><small>${B.BIBLIOTECA.filter((x) => x.cat === c).length} ${B.BIBLIOTECA.filter((x) => x.cat === c).length === 1 ? 'sonido' : 'sonidos'}</small></span></summary>
        ${B.BIBLIOTECA.filter((x) => x.cat === c).map((x) => `<div class="fila" style="border:0;padding-left:0;background:none"><span class="t">${esc(x.nombre)}<small>${grabacionPropia('bib_' + x.id) ? '<span style="color:#3DDC84">Tu versión</span>' : x.dur.toFixed(1) + ' s'}</small></span><button class="ic" data-a="oirAqui" data-c="${x.id}" aria-label="Escuchar en el celular">${IC.cel}</button><button class="ic" data-a="probarClip" data-c="${x.id}" aria-label="Escuchar en la bolirana">${IC.play}</button><button class="ic${grabacionPropia('bib_' + x.id) ? ' on' : ''}" data-a="personalizar" data-s="bib_${x.id}" data-e="${esc(x.nombre)}" data-b="1" aria-label="Grabar o subir mi versión">${IC.mic}</button></div>`).join('')}</details>`).join('')}`;
  }
  /** Deslizador de volumen: barra con relleno, porcentaje visible y botones − / + */
  function deslizador(k, titulo, icono) {
    const v = Math.round((Number(cfg.ajustes[k]) || 0) * 100);
    return `<div class="vol"><div class="vol-top"><span class="vol-ic">${icono}</span><span class="t">${titulo}</span><b class="vol-v" id="v-${k}">${v}%</b></div>
      <div class="vol-ctl"><button class="ic mini" data-a="volPaso" data-k="${k}" data-s="-1" aria-label="Bajar">−</button>
      <input type="range" class="rango" min="0" max="1" step="0.05" value="${v / 100}" data-a="rango" data-k="${k}" style="--p:${v}%" aria-label="${titulo}">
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
      ${lg.rondas.map((r, ri) => `<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1">Ronda ${r.n}</b><input type="text" value="${esc(r.fecha || '')}" placeholder="Fecha" data-a="fecha" data-r="${ri}" style="width:120px"><button class="ic" data-a="borrarRonda" data-r="${ri}" aria-label="Borrar ronda">${IC.del}</button></div>
        ${r.resultados.map((n, pi) => `<div style="display:flex;align-items:center;gap:8px;margin-top:6px"><b style="width:30px" class="num">${pi + 1}°</b><select data-a="resultado" data-r="${ri}" data-p="${pi}" style="flex:1">${nombres.map((x) => `<option${x === n ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select><span class="ayuda" style="width:60px;text-align:right">+${fmt(lg.puntos[pi])}</span></div>`).join('')}
        ${r.jugaron ? `<div class="pago" style="flex-wrap:wrap"><span style="width:100%">Pagaron ${B.pagaronRonda(r)} de ${r.jugaron.length} × ${B.pesos(r.aporte != null ? r.aporte : lg.aporte)} · toca a quien quedó debiendo</span>${r.jugaron.map((n) => { const debe = (r.deben || []).includes(n); return `<button class="chipliga${debe ? ' debe' : ''}" data-a="pagoDeuda" data-r="${ri}" data-n="${esc(n)}">${esc(n)} · ${debe ? 'Debe' : 'Pagó'}</button>`; }).join('')}<b class="num" style="margin-left:auto">${B.pesos(B.pagaronRonda(r) * (r.aporte != null ? Number(r.aporte) : Number(lg.aporte) || 0))}</b></div>` : `<div class="pago"><span>Pagaron</span><span class="paso"><button class="ic" data-a="pagaron" data-r="${ri}" data-s="-1" aria-label="Menos">−</button><b>${Number(r.pagaron) || 0}</b><button class="ic" data-a="pagaron" data-r="${ri}" data-s="1" aria-label="Más">+</button></span><span class="mu">× ${B.pesos(r.aporte != null ? r.aporte : lg.aporte)}</span><b class="num">${B.pesos((Number(r.pagaron) || 0) * (r.aporte != null ? Number(r.aporte) : Number(lg.aporte) || 0))}</b></div>`}</div></div>`).join('')}
      <button class="btn2" data-a="nuevaRonda">+ Anotar una ronda a mano</button>
      <h2>Puntos por puesto</h2>
      <div class="card" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px">${lg.puntos.map((p, i) => `<label style="font-size:12px;color:var(--mu);text-align:center">${i + 1}°<input type="number" value="${p}" data-a="ptsLiga" data-i="${i}" style="width:100%;margin-top:4px;text-align:center;padding:8px 2px"></label>`).join('')}</div>
      <div class="fila"><span class="t">Aporte por jugador<small>Lo pone cada jugador de la liga en cada ronda; el invitado no pone</small></span><input type="number" inputmode="numeric" step="500" min="0" value="${Number(lg.aporte) || 0}" data-a="aporteLiga" style="width:120px"></div>
      <div class="fila"><span class="t">Nombre de la liga</span><input type="text" value="${esc(lg.nombre)}" data-a="nombreLiga" style="width:55%"></div>`;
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
${sec('general', 'Apariencia y local', 'Tema, nombre, idioma y límites')}
      ${N && N.avisoMostrar ? `<div class="fila"><span class="t">Aviso en la pantalla de bloqueo<small>Quién lanza y botón de siguiente turno sin abrir la app</small></span>${sw(avisoActivo(), 'avisoBloqueo', '')}</div>` : ''}
      <div class="seg"><button data-a="tema" data-v="taberna" class="${aj.tema !== 'tv' && aj.tema !== 'neon' ? 'on' : ''}">Taberna</button><button data-a="tema" data-v="neon" class="${aj.tema === 'neon' ? 'on' : ''}">Neón</button><button data-a="tema" data-v="tv" class="${aj.tema === 'tv' ? 'on' : ''}">Transmisión</button></div>
      <div class="fila"><span class="t">Nombre del local</span><input type="text" value="${esc(cfg.nombreSala)}" data-a="sala" style="width:55%"></div>
      ${selk('idioma', 'Idioma', [['es', 'Español'], ['en', 'English'], ['fr', 'Français']])}
      ${num('maxJugadores', 'Máximo de jugadores')}${num('puntajeMaximo', 'Puntaje máximo')}${num('bolasPorTurno', 'Bolas por turno')}
${FIN}${sec('reglas', 'Reglas del juego', 'Ruletas, descuentos, moñona y lotería')}
      ${selk('ruletaBonus', 'Rana del centro', [['nunca', 'Valor fijo'], ['rana', 'Gira la ruleta de bonus']])}
      ${tog('ruletaRanitas', 'Ruleta de ranas pequeñas')}
      ${num('limiteBlanqueos', 'Blanqueos para descuento')}${num('puntosDescuento', 'Puntos del descuento fijo')}
      ${selk('efectoMonona', 'La moñona…', [['gana', 'Gana el chico'], ['bonus', 'Suma bonus']])}${num('bonusMonona', 'Bonus de moñona')}
      ${tog('exactoProfesional', 'Profesional: llegar exacto')}
      ${selk('premioLoteria', 'Lotería: premio', [['gana', 'Gana el chico'], ['bonus', 'Suma bonus']])}${num('bonusLoteria', 'Bonus de lotería')}
      ${selk('terminar', 'Normal: fin de la partida', [['todos', 'Seguir hasta definir todos los puestos'], ['primero', 'Termina cuando gana el primero']])}
      ${tog('igualarRonda', 'Igualar la ronda antes de dar el ganador')}
      <div class="fila"><span class="t">Ruleta de la rana del fondo<small>separados por coma</small></span><input type="text" value="${esc((aj.valoresFondo || []).join(','))}" data-a="lista" data-k="valoresFondo" style="width:45%"></div>
      <div class="fila"><span class="t">Valores de la ruleta de bonus<small>separados por coma</small></span><input type="text" value="${esc(aj.valoresRuleta.join(','))}" data-a="lista" data-k="valoresRuleta" style="width:45%"></div>
      <div class="fila"><span class="t">Valores ranas pequeñas</span><input type="text" value="${esc(aj.valoresRanitas.join(','))}" data-a="lista" data-k="valoresRanitas" style="width:45%"></div>
      <div class="fila"><span class="t">Valores del descuento</span><input type="text" value="${esc(aj.valoresDescuento.join(','))}" data-a="lista" data-k="valoresDescuento" style="width:45%"></div>
      <div class="fila"><span class="t">Números de lotería</span><input type="text" value="${esc(aj.loteriaValores.join(','))}" data-a="lista" data-k="loteriaValores" style="width:45%"></div>
${FIN}${sec('tablero', 'Tablero y botones', 'Huecos, valores y teclas de la máquina')}
      ${vPlano()}
      <button class="btn2" data-a="teclasFabrica">Volver a las teclas de fábrica (app original)</button>
      ${selk('tablero', 'Tablero de juego', [['original', 'Original de la máquina'], ['clasico', 'Clásico de 10 huecos'], ['rana', 'Rana']])}
      ${cfg.tablero.map((h, i) => `<div class="card" style="padding:10px"><div style="display:flex;gap:6px"><input type="text" value="${esc(h.nombre)}" data-a="hNombre" data-i="${i}" style="flex:1;min-width:0"><input type="number" value="${h.valor}" data-a="hValor" data-i="${i}" style="width:84px"></div>
        <div style="display:flex;align-items:center;gap:6px;margin-top:8px"><select data-a="hTipo" data-i="${i}" style="flex:1 1 0;min-width:0">${B.TIPOS_HUECO.map((t) => `<option value="${t[0]}"${t[0] === h.tipo ? ' selected' : ''}>${t[1]}</option>`).join('')}</select>
        <span class="tecla${h.tecla ? '' : ' vacia'}" style="flex:none;white-space:nowrap">${h.tecla ? esc(h.tecla.replace(/KEYCODE_/g, '')) : 'sin tecla'}</span>
        <button class="ic on" data-a="aprenderH" data-i="${i}" aria-label="Aprender tecla">${IC.play}</button><button class="ic" data-a="borrarH" data-i="${i}" aria-label="Quitar hueco">${IC.del}</button></div></div>`).join('')}
      <button class="btn2" data-a="nuevoH">+ Agregar hueco</button>
      ${teclas('A', 'Botón CAMBIAR')}${teclas('B', 'Botón ACEPTAR')}${teclas('FIN', 'Bola perdida (cayó sin atinar: cuenta como tiro sin puntos)')}${teclas('START', 'Botón START (opcional, si la máquina tiene uno)')}
      ${selk('modoTeclado', 'Modo teclado', [['estandar', 'Estándar'], ['combos', 'Combos de huecos']])}
${FIN}${sec('voznat', 'Voz natural', 'Voz por texto con ElevenLabs')}
      <div class="fila"><span class="t">Clave<small>${aj.vozClave ? 'Guardada en la máquina' : 'Sin clave'}</small></span><button class="vt-usar" data-a="vozClave">${aj.vozClave ? 'Cambiar' : 'Poner'}</button></div>
      ${aj.vozClave ? `<div class="fila"><span class="t">Voz<small>${esc(aj.vozNombre || 'Sin escoger')}</small></span><button class="vt-usar" data-a="vozElegir">Cambiar</button></div>` : ''}
${FIN}${sec('actu', 'Actualizaciones', 'Versión de las apps y buscar nuevas')}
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
    ['fondo', 'Rana del fondo', 195, 120, 'rana'], ['rana', 'Rana del centro', 195, 318, 'rana'],
    ['botI', 'Botella izquierda', 70, 140, 'botella'], ['botD', 'Botella derecha', 320, 140, 'botella'],
    ['i1', 'Izquierda · fila 1', 130, 248], ['i2', 'Izquierda · fila 2', 82, 292], ['i3', 'Izquierda · fila 3', 124, 334], ['i4', 'Izquierda · fila 4', 70, 392], ['i5', 'Izquierda · fila 5', 118, 452],
    ['d1', 'Derecha · fila 1', 260, 248], ['d2', 'Derecha · fila 2', 308, 292], ['d3', 'Derecha · fila 3', 266, 334], ['d4', 'Derecha · fila 4', 320, 392], ['d5', 'Derecha · fila 5', 272, 452],
    ['perdida', 'Canal de bola perdida', 195, 580, 'canal'],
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
  function vPlano() {
    const pieza = ([id, nombre, x, y, forma]) => {
      const g = planoGrupo(id), on = planoSel === id, c = g ? g.color : '#8a7a66', tx = g ? planoTexto(g.h) : '?';
      const sel = on ? `<circle cx="${x}" cy="${y}" r="${forma === 'canal' ? 0 : 30}" fill="none" stroke="#fff4e0" stroke-width="3" stroke-dasharray="5 4"/>` : '';
      let fig = '';
      if (forma === 'rana') fig = `<path d="M${x - 29} ${y - 18} Q${x} ${y - 42} ${x + 29} ${y - 18} L${x + 34} ${y + 22} Q${x} ${y + 38} ${x - 34} ${y + 22} Z" fill="url(#pOro)" stroke="${c}" stroke-width="3"/><ellipse cx="${x}" cy="${y}" rx="18" ry="14" fill="url(#pHoyo)"/>`;
      else if (forma === 'botella') fig = `<rect x="${x - 20}" y="${y - 40}" width="40" height="66" rx="8" fill="url(#pOro)" stroke="${c}" stroke-width="3"/><ellipse cx="${x}" cy="${y - 40}" rx="20" ry="7" fill="#FFF1B8" stroke="${c}" stroke-width="3"/><rect x="${x - 9}" y="${y + 6}" width="18" height="20" rx="4" fill="url(#pHoyo)"/>`;
      else if (forma === 'canal') fig = `<rect x="6" y="${y - 18}" width="378" height="36" rx="10" fill="#2b1606" stroke="${on ? '#fff4e0' : c}" stroke-width="${on ? 3 : 2}" stroke-dasharray="6 5"/>`;
      else fig = `<circle cx="${x}" cy="${y}" r="18" fill="url(#pHoyo)" stroke="${c}" stroke-width="4"${g ? '' : ' stroke-dasharray="4 3"'}/>`;
      const ty = forma === 'botella' ? y + 48 : forma === 'rana' ? y + 46 : forma === 'canal' ? y + 5 : y + 5;
      const etiqueta = forma === 'canal' ? (g ? 'BOLA PERDIDA · ' + esc(g.h.nombre) : 'CANAL DE BOLA PERDIDA · ?') : tx;
      const txt = forma === 'canal' || forma === 'hueco' || !forma ? `<text x="${x}" y="${ty}" text-anchor="middle" font-size="${forma === 'canal' ? 12 : 13}" font-weight="800" fill="${c}">${etiqueta}</text>`
        : `<g><rect x="${x - 24}" y="${ty - 14}" width="48" height="20" rx="10" fill="#1d0f05" stroke="${c}" stroke-width="2"/><text x="${x}" y="${ty + 1}" text-anchor="middle" font-size="12" font-weight="800" fill="${c}">${tx}</text></g>`;
      return `<g data-a="planoHueco" data-s="${id}" role="button" aria-label="${esc(nombre)}${g ? ': ' + esc(g.h.nombre) : ': sin asignar'}" style="cursor:pointer">${sel}${fig}${txt}</g>`;
    };
    const asignados = Object.keys(cfg.ajustes.plano || {}).filter((k) => planoGrupo(k)).length;
    return `<div class="plano"><svg viewBox="0 0 390 600" role="img" aria-label="Plano de la máquina: toca un hueco para asignarle su valor">
      <defs><linearGradient id="pTab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3E3A8"/><stop offset="1" stop-color="#C9A24A"/></linearGradient>
      <linearGradient id="pOro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1B8"/><stop offset=".5" stop-color="#D9A72E"/><stop offset="1" stop-color="#8A5F0E"/></linearGradient>
      <radialGradient id="pHoyo"><stop offset="0" stop-color="#1a0d04"/><stop offset=".8" stop-color="#2b1606"/><stop offset="1" stop-color="#6b4a14"/></radialGradient></defs>
      <rect x="0" y="0" width="390" height="120" rx="14" fill="#1b0e05"/>
      <path d="M40 100 L350 100 L390 556 L0 556 Z" fill="url(#pTab)"/>
      <rect x="184" y="166" width="22" height="118" rx="6" fill="none" stroke="#7a5418" stroke-width="3" stroke-dasharray="4 5"/>
      ${PLANO_HUECOS.map(pieza).join('')}
    </svg>
    <p class="ayuda" style="margin:6px 0 0;text-align:center">${asignados} de ${PLANO_HUECOS.length} asignados</p></div>`;
  }

  // Secciones plegables del Operador: recuerdan cuáles están abiertas entre repintados
  const abiertas = new Set();
  const FIN = '</div></details>';
  function sec(id, titulo, desc) {
    return `<details class="sec" data-sec="${id}"${abiertas.has(id) ? ' open' : ''}><summary><span><b>${titulo}</b><small>${desc}</small></span><i class="flecha"></i></summary><div class="sec-c">`;
  }
  document.addEventListener('toggle', (e) => { const d = e.target; if (d.matches && d.matches('details[data-sec]')) { if (d.open) abiertas.add(d.dataset.sec); else abiertas.delete(d.dataset.sec); } if (d.matches && d.matches('details[data-son]')) { if (d.open) abiertasSon.add(d.dataset.son); else abiertasSon.delete(d.dataset.son); } }, true);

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
  function vActualizaciones() {
    if (B.WEB) return '';
    if (!infoMaq) api.get('/api/info').then((i) => { infoMaq = i; if (tab === 'mas') pintar(); }).catch(() => { infoMaq = {}; });
    const am = (estado && estado.actualizacion) || {};
    const filaCel = N && N.actualizacionBuscar ? `<div class="fila"><span class="t">App del celular<small>v${esc(N.versionApp ? N.versionApp() : '')}${textoFase(actuCel, true) ? ' · ' + esc(textoFase(actuCel, true)) : ''}</small></span>
        ${actuCel.fase === 'disponible' ? '<button class="ic on" data-a="actCelInstalar" aria-label="Instalar">' + IC.down + '</button>' : '<button class="ic" data-a="actCelBuscar" aria-label="Buscar actualización">' + IC.undo + '</button>'}</div>` : '';
    return `<h2>Actualizaciones</h2>
      ${filaCel}
      <div class="fila"><span class="t">Máquina<small>${infoMaq && infoMaq.version ? 'v' + esc(infoMaq.version) : 'versión desconocida'}${textoFase(am) ? ' · ' + esc(textoFase(am)) : ''}</small></span>
        ${am.fase === 'disponible' ? '<button class="ic on" data-a="actMaqInstalar" aria-label="Actualizar la máquina">' + IC.down + '</button>' : '<button class="ic" data-a="actMaqBuscar" aria-label="Buscar actualización en la máquina">' + IC.undo + '</button>'}</div>`;
  }

  // ============================================================ EVENTOS
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-a]');
    if (t) pulsar(t); if (!t || t.tagName === 'SELECT' || t.tagName === 'INPUT') return;
    const d = t.dataset, a = d.a, aj = cfg.ajustes;
    switch (a) {
      case 'vc': vistaConexion = d.v; encontradas = []; pintar(); break;
      case 'buscar': toast('Buscando…', 15000); N.buscarWifi(); break;
      case 'conectar': toast('Conectando…', 10000); N.conectar(d.t, d.d); break;
      case 'ipManual': { const ip = $('ipManual').value.trim(); if (ip) { toast('Conectando…', 10000); N.conectar('wifi', ip); } break; }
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
      case 'salirDesafio': if (await confirmar('¿Salir del desafío?')) cmd('desafioSalir'); break;
      case 'borrarRecords': if (await confirmar('¿Borrar los récords de este desafío?')) { cfg.records = cfg.records || {}; delete cfg.records[d.v]; api.records(d.v, []).catch(() => toast('No se pudo borrar')); pintar(); } break;
      case 'pagoDeuda': { const r = cfg.liga.rondas[d.r]; r.deben = r.deben || []; const k = r.deben.indexOf(d.n); if (k >= 0) r.deben.splice(k, 1); else r.deben.push(d.n); guardar(); pintar(); break; }
      case 'saldarDeuda': if (await confirmar('¿Marcar que ' + d.n + ' ya pagó todo lo que debía?')) { cfg.liga.rondas.forEach((r) => { if (r.deben) r.deben = r.deben.filter((x) => x !== d.n); }); guardar(); pintar(); toast(d.n + ' quedó al día'); } break;
      case 'abrirJuego': window.open(B.RAIZ + '/juego/', 'bolirana-juego'); break;
      case 'ajustar': { const v = parseInt(await pedirTexto(d.s > 0 ? 'Sumar puntos' : 'Restar puntos', 10, { numero: true, sub: '¿Cuántos puntos ' + (d.s > 0 ? 'sumar' : 'restar') + '?', rapidos: [20, 25, 40, 50, 100, 150, 200], si: d.s > 0 ? 'Sumar' : 'Restar' }), 10); if (v > 0) cmd('ajustar', { id: d.id, delta: v * Number(d.s) }); break; }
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
      case 'fotoCam': { const j = cfg.jugadores[d.i]; cerrarModal(); fotoJugador(j, 'user'); break; }
      case 'fotoGal': { const j = cfg.jugadores[d.i]; cerrarModal(); fotoJugador(j, null); break; }
      case 'fotoRana': { const j = cfg.jugadores[d.i]; j.av = Number(d.v); cerrarModal(); if (cfg.media['foto_' + j.id]) { await api.borrar('foto_' + j.id); } guardar(true); await recargar(); toast('Rana elegida'); break; }
      case 'fotoQuitar': { const j = cfg.jugadores[d.i]; cerrarModal(); await api.borrar('foto_' + j.id); await recargar(); toast('Foto quitada'); break; }
      case 'irPerfiles': e.preventDefault(); tab = 'jugadores'; document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('activa', x.dataset.tab === 'jugadores')); window.scrollTo(0, 0); pintar(); break;
      case 'grabNombre': { const j = cfg.jugadores[d.i]; grabar('nombre_' + j.id, 'Nombre de ' + j.nombre); break; }
      case 'rana': { const j = cfg.jugadores[d.i]; j.av = (Number(j.av) % B.N_RANAS) + 1; guardar(); pintar(); break; }
      case 'liga': { const j = cfg.jugadores[d.i]; j.invitado = !j.invitado; guardar(); pintar(); break; }
      case 'sube': case 'baja': { const i = Number(d.i), k = a === 'sube' ? i - 1 : i + 1, L = cfg.jugadores; if (k < 0 || k >= L.length) break; [L[i], L[k]] = [L[k], L[i]]; guardar(); pintar(); break; }
      case 'borrarJ': { const L = cfg.jugadores; if (L.length <= 1) break; if (!await confirmar('¿Quitar a ' + L[d.i].nombre + '?')) break; L.splice(d.i, 1); seleccion = null; guardar(); pintar(); break; }
      case 'nuevoJ': { const n = cfg.jugadores.length + 1; cfg.jugadores.push({ id: 'j' + Date.now().toString(36), nombre: 'Jugador ' + n, av: (n % B.N_RANAS) + 1 }); seleccion = null; guardar(); pintar(); break; }
      // sonidos
      case 'fuente': aj.fuenteSonido = d.v; if (d.v === 'paquete' && !aj.paqueteSonidos && paqs && paqs[0]) aj.paqueteSonidos = paqs[0].id; guardar(true); pintar(); break;
      case 'usarPaq': aj.fuenteSonido = 'paquete'; aj.paqueteSonidos = d.id; guardar(true); toast('Paquete en uso'); pintar(); break;
      case 'editarPaq': sonVista = d.id; window.scrollTo(0, 0); pintar(); break;
      case 'volverSon': sonVista = null; window.scrollTo(0, 0); pintar(); break;
      case 'nuevoPaq': { const n = await pedirTexto('Nombre del paquete', 'Mi paquete', { si: 'Crear paquete' }); if (!n) break; try { const p = await api.crearPaquete(n); await cargarPaquetes(); sonVista = p.id; pintar(); } catch (er) { toast('No se pudo crear'); } break; }
      case 'importarPaq': elegirArchivo('', async (f) => { toast('Importando…', 20000); try { const p = await api.importarPaquete(f); await cargarPaquetes(); toast('Paquete "' + p.nombre + '" importado', 2500); } catch (er) { toast('Ese archivo no es un paquete de sonidos', 3000); } }); break;
      case 'exportarPaq': exportarPaquete(d.id); break;
      case 'vozClave': elConectar(() => { cerrarModal(); pintar(); }); break;
      case 'vozElegir': elElegirVoz(() => { cerrarModal(); pintar(); }); break;
      case 'borrarPaq': if (await confirmar('¿Borrar este paquete y todas sus grabaciones?')) { await api.borrarPaquete(d.id); if (aj.paqueteSonidos === d.id) { aj.paqueteSonidos = ''; if (aj.fuenteSonido === 'paquete') aj.fuenteSonido = 'biblioteca'; guardar(true); } sonVista = null; cargarPaquetes(); } break;
      case 'asignar': modalAsignar(d.s, d.e); break;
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
      case 'jugarLiga': aj.tipoJuego = 'liga'; seleccion = cfg.jugadores.slice(0, Number(aj.maxJugadores) || 99).map((j) => j.id); toast('Todos marcados: quita a quien no juegue hoy'); guardar(); tab = 'juego'; document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('activa', x.dataset.tab === 'juego')); pintar(); break;
      case 'volPaso': { const v = Math.max(0, Math.min(1, Math.round(((Number(aj[d.k]) || 0) + Number(d.s) * 0.05) * 100) / 100)); aj[d.k] = v; const r = document.querySelector(`input[data-a="rango"][data-k="${d.k}"]`); if (r) { r.value = v; r.style.setProperty('--p', Math.round(v * 100) + '%'); } const lb = $('v-' + d.k); if (lb) lb.textContent = Math.round(v * 100) + '%'; guardar(); break; }
      case 'pagaron': { const r = cfg.liga.rondas[d.r]; r.pagaron = Math.max(0, (Number(r.pagaron) || 0) + Number(d.s)); if (r.aporte == null) r.aporte = Number(cfg.liga.aporte) || 0; guardar(); pintar(); break; }
      case 'borrarRonda': if (await confirmar('¿Borrar esta ronda?')) { const br = cfg.liga.rondas[d.r]; if (br && br.id) { cfg.liga.borradas = (cfg.liga.borradas || []).concat(br.id).slice(-50); } cfg.liga.rondas.splice(d.r, 1); cfg.liga.rondas.forEach((r, i) => { r.n = i + 1; }); guardar(); pintar(); } break;
      case 'nuevaRonda': cfg.liga.rondas.push({ n: cfg.liga.rondas.length + 1, fecha: '', resultados: cfg.jugadores.slice(0, cfg.liga.puntos.length).map((j) => j.nombre), pagaron: cfg.jugadores.filter((j) => !j.invitado).length, aporte: Number(cfg.liga.aporte) || 0 }); guardar(); pintar(); break;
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
      case 'kiosco': cmd('launcher', { activar: d.v === '1' }); toast(d.v === '1' ? 'En la máquina elige Bolirana LaNegra como inicio' : 'Listo', 3500); break;
      case 'red': cmd('redPropia', { activar: d.v === '1' }); toast(d.v === '1' ? 'La máquina mostrará el nombre y la clave de su red' : 'Red propia apagada', 3500); break;
      case 'actCelBuscar': N.actualizacionBuscar(); toast('Buscando…', 1500); break;
      case 'actCelInstalar': N.actualizacionInstalar(); toast('Descargando…', 3000); break;
      case 'actMaqBuscar': cmd('buscarActualizacion'); toast('La máquina está buscando…', 2500); break;
      case 'actMaqInstalar': if (await confirmar('¿Actualizar la máquina? Al terminar hay que confirmar en su pantalla.', { peligro: false, si: 'Sí, actualizar' })) { cmd('actualizar'); toast('La máquina está descargando la actualización', 3500); } break;
      case 'salirMaq': if (await confirmar('¿Cerrar el juego en la máquina?')) cmd('salir'); break;
    }
  });
  document.addEventListener('input', (e) => {
    const t = e.target, d = t.dataset, aj = cfg.ajustes; if (!d.a) return;
    if (d.a === 'nombre') cfg.jugadores[d.i].nombre = t.value;
    else if (d.a === 'numero') aj[d.k] = Number(t.value) || 0;
    else if (d.a === 'texto') aj[d.k] = t.value;
    else if (d.a === 'rango') { aj[d.k] = Number(t.value); const pc = Math.round(aj[d.k] * 100); t.style.setProperty('--p', pc + '%'); const lb = $('v-' + d.k); if (lb) lb.textContent = pc + '%'; }
    else if (d.a === 'lista') aj[d.k] = t.value.split(/[,\s]+/).map(Number).filter((x) => x > 0);
    else if (d.a === 'sala') cfg.nombreSala = t.value;
    else if (d.a === 'fecha') cfg.liga.rondas[d.r].fecha = t.value;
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
    } else if (d.a === 'resultado') { cfg.liga.rondas[d.r].resultados[d.p] = t.value; guardar(); pintar(); }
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
      const k = cfg.jugadores.length + 1, id = 'j' + Date.now().toString(36);
      cfg.jugadores.push({ id, nombre, av: (k % B.N_RANAS) + 1, invitado });
      if (seleccion) seleccion.push(id);
      cerrarModal(); guardar(true); pintar(); toast(nombre + (invitado ? ' entra como invitado' : ' entra a la ronda'), 2200);
    };
  }
  function menuFoto(i) {
    const j = cfg.jugadores[i], tiene = !!cfg.media['foto_' + j.id];
    abrirModal(`<h3>Foto de ${esc(j.nombre)}</h3><div class="sub">Queda guardada en el perfil para todas las partidas</div>
      <button class="btn" data-a="fotoCam" data-i="${i}">${IC.cam} Tomar foto</button>
      <button class="btn2" data-a="fotoGal" data-i="${i}">${IC.file} Subir desde la galería</button>
      <div class="ayuda" style="margin:8px 0 6px">O usa una rana:</div>
      <div class="ranas">${Array.from({ length: B.N_RANAS }, (_, k) => `<button class="av${!tiene && Number(j.av) === k + 1 ? ' on' : ''}" data-a="fotoRana" data-i="${i}" data-v="${k + 1}" aria-label="Rana ${k + 1}"><img src="../img/ranas/mini/${k + 1}.jpg" alt="" decoding="async"></button>`).join('')}</div>
      ${tiene ? `<button class="btn2 peligro" data-a="fotoQuitar" data-i="${i}">Quitar la foto</button>` : ''}
      <button class="btn2" id="fotoCancel">Cancelar</button>`);
    $('fotoCancel').onclick = cerrarModal;
  }
  function fotoJugador(j, captura) {
    elegirArchivo('image/*', async (file) => {
      try {
        toast('Procesando foto…', 5000);
        const blob = await reducir(file, 1280);
        await api.subir('foto_' + j.id, blob, 'jpg'); toast('Foto guardada en el perfil'); recargar();
      } catch (e) { toast('No se pudo subir la foto'); }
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
        a = ['Desafío · ' + (d.jugador || ''), d.nombre + ' · ' + fmt(yo.valor || 0) + ' · turno ' + d.turno + ' de ' + d.de, 'Desafío', 'finTurno|Terminar turno'];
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
        const fin = estado.fase === 'fin' || estado.capa === 'desafioFin' || estado.capa === 'torneoFin' ? [estado.capa, estado.fase, estado.tipo, (estado.comps || []).length].join() : '';
        if (fin && fin !== ultimoFin) { setTimeout(recargarSeguro, 1500); setTimeout(recargarSeguro, 6000); }
        ultimoFin = fin;
        const f = JSON.stringify([estado.pantalla, estado.fase, estado.capa, estado.actual, estado.turno, estado.comps, B.WEB && pantallaAbierta(), estado.torneo, estado.desafio]);
        const fa = JSON.stringify(estado.actualizacion || {});
        if (tab === 'mas' && fa !== firmaActu && $('modal').classList.contains('oculto') && !document.activeElement.matches('input,select')) { firmaActu = fa; pintar(); }
        if (tab === 'juego' && f !== firmaEstado && $('modal').classList.contains('oculto')) { firmaEstado = f; pintar(); }
        espera = estado._n == null ? 1000 : bt ? 600 : 30;
      } catch (e) { marcarConexion(true); espera = 1500; }
    }
    setTimeout(sondear, espera);
  }
  window.PANEL = { atras() { if (!$('modal').classList.contains('oculto')) { aprendiendo = false; cerrarModal(); return true; } if (N && conectado) { return false; } return false; } };
  marcarConexion(!conectado); pintar(); sondear();
  if (N && N.estado) { try { const s = JSON.parse(N.estado()); if (s.conectado) window.__nativoEvento('conexion', JSON.stringify({ ok: true, tipo: s.tipo, nombre: s.nombre })); } catch (e) { } }
})();
