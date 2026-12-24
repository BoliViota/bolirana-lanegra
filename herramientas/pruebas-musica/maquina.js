// Prueba de la música en la máquina (musica.js) con los dos botones, en Chromium.
// Uso: MZ_TIC=400 node herramientas/servidor-pruebas.js   y luego   node herramientas/pruebas-musica/maquina.js
const { chromium } = require(process.env.PW_CORE || 'playwright-core');
const ok = (c, m) => { console.log((c ? 'ok  ' : 'FALLA: ') + m); if (!c) process.exitCode = 1; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-proxy-server'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://127.0.0.1:8080/juego/'); await espera(3500);
  // botones físicos de la máquina: A = CAMBIAR (NUMPAD_1), B = ACEPTAR (NUMPAD_2)
  const tecla = async (k, ms = 90) => { await p.evaluate((k) => window.BL.tecla(k), k); await espera(ms); await p.evaluate((k) => window.BL.teclaArriba(k), k); await espera(260); };
  const A = () => tecla('KEYCODE_NUMPAD_1'), Bt = () => tecla('KEYCODE_NUMPAD_2');
  const losDos = async () => { await p.evaluate(() => { window.BL.tecla('KEYCODE_NUMPAD_1'); window.BL.tecla('KEYCODE_NUMPAD_2'); }); await espera(250); await p.evaluate(() => { window.BL.teclaArriba('KEYCODE_NUMPAD_1'); window.BL.teclaArriba('KEYCODE_NUMPAD_2'); }); await espera(500); };
  const S = () => p.evaluate(() => { const s = window.BLMusicaMaquina._estado; return { abierta: s.abierta, vista: s.vista, sel: s.sel, q: s.q, fila: s.fila, enFila: s.enFila, col: s.col, res: s.res && s.res.length }; });
  const txt = () => p.evaluate(() => (document.getElementById('mzm') || {}).innerText || '');
  // salta el video de bienvenida si sale
  // el video de bienvenida se quita con un botón (como en la máquina)
  await Bt(); await espera(1500);
  await losDos();
  let s = await S(); ok(s.abierta && s.vista === 'menu', 'los dos botones juntos (un toque) abren la música');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'maq-0-menu.png') });
  // Buscar: "vives" → fila de letras: V está en PQRSTUVW (fila 3, posición 6), I fila 2 pos 0, E fila 1 pos 4, S fila 3 pos 3
  await Bt(); s = await S(); ok(s.vista === 'teclado' && s.fila === 1 && !s.enFila, 'ACEPTAR en "Buscar canción" abre el teclado');
  const escribir = async (letra) => {
    const filas = ['ABCDEFGH', 'IJKLMNÑO', 'PQRSTUVW', 'XYZ'];
    const f = filas.findIndex((x) => x.includes(letra)) + 1, c = filas[f - 1].indexOf(letra);
    let st = await S(); while (st.fila !== f) { await A(); st = await S(); }
    await Bt();                       // entra a la fila
    for (let i = 0; i < c; i++) await A();
    await Bt();                       // escribe
  };
  for (const l of 'VIVES') await escribir(l);
  s = await S(); ok(s.q === 'Vives', 'con CAMBIAR y ACEPTAR se escribe "' + s.q + '"');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'maq-1-teclado.png') });
  await espera(2600);
  s = await S(); ok(s.res >= 1, 'busca sola mientras se escribe (' + s.res + ' resultados)');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'maq-2-teclado-res.png') });
  // ir a "Ver resultados" (fila 0)
  while ((await S()).fila !== 0) await A();
  await Bt(); s = await S(); ok(s.vista === 'resultados', 'ACEPTAR en "Ver resultados" muestra las canciones');
  const t1 = await txt(); ok(/En Spotify/.test(t1) && /solo para descargar/.test(t1), 'colores de Spotify como en el celular');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'maq-3-resultados.png') });
  // la segunda (roja): guardarla en la máquina
  await A(); await Bt(); s = await S(); ok(s.vista === 'cancion', 'ACEPTAR en una canción muestra qué hacer con ella');
  const t2 = await txt(); ok(!/Poner ahora/.test(t2) && /Guardar en la máquina/.test(t2), 'la roja no se puede poner, sí guardar');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'maq-4-cancion-roja.png') });
  await Bt();   // Guardar en la máquina
  await espera(400); ok(/Bajando a la máquina/.test(await txt()), 'aviso "Bajando a la máquina"');
  await p.waitForFunction(() => /Guardada|Poner ahora/.test(document.getElementById('mzm').innerText), null, { timeout: 25000 });
  const t3 = await txt(); ok(/Poner ahora/.test(t3) && /sin internet/.test(t3), 'ya guardada: ahora se puede poner desde la máquina');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'maq-5-cancion-guardada.png') });
  await Bt();   // Poner ahora
  await espera(800);
  const m = await p.evaluate(() => fetch('/api/estado').then((r) => r.json()).then((e) => e.musica));
  ok(m && m.local && /Mayte|Gota|Vives|Pa/.test(m.titulo + m.artista), 'suena desde la máquina: ' + (m && m.titulo));
  // volver al menú y abrir Música guardada
  for (let i = 0; i < 6 && (await S()).vista !== 'menu'; i++) { await p.evaluate(() => window.BLMusicaMaquina.accion('ATRAS')); await espera(150); }
  s = await S(); ok(s.vista === 'menu', 'se vuelve al menú');
  while ((await S()).sel !== 1) await A();
  await Bt(); await espera(500); ok((await S()).vista === 'guardada' && /Mayte/.test(await txt()), 'Música guardada con la lista de la máquina');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'maq-6-guardada.png') });
  await losDos(); s = await S(); ok(!s.abierta, 'los dos botones otra vez: se cierra');
  // en plena partida: abrir desde el menú del juego
  ok(!errs.length, 'sin errores de JS ' + errs.join(' | '));
  await b.close();
  await enPartida();
})();

// En plena partida: ACEPTAR dentro de la música no pasa el turno, el menú tiene Música y una bola la cierra
async function enPartida() {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-proxy-server'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://127.0.0.1:8080/juego/'); await espera(3500);
  const tecla = async (k, ms = 90) => { await p.evaluate((k) => window.BL.tecla(k), k); await espera(ms); await p.evaluate((k) => window.BL.teclaArriba(k), k); await espera(300); };
  const A = () => tecla('KEYCODE_NUMPAD_1'), Bt = () => tecla('KEYCODE_NUMPAD_2');
  const losDos = async () => { await p.evaluate(() => { window.BL.tecla('KEYCODE_NUMPAD_1'); window.BL.tecla('KEYCODE_NUMPAD_2'); }); await espera(250); await p.evaluate(() => { window.BL.teclaArriba('KEYCODE_NUMPAD_1'); window.BL.teclaArriba('KEYCODE_NUMPAD_2'); }); await espera(500); };
  const abierta = () => p.evaluate(() => window.BLMusicaMaquina._estado.abierta);
  await Bt(); await espera(1500);
  await p.evaluate(() => window.BL.remoto({ accion: 'iniciar', sinFoto: true })); await espera(5000);
  // espera a que la partida esté jugando
  const turno = () => p.evaluate(() => (document.querySelector('#pant') || {}).innerText || '');
  ok(/turno|bolas|ronda/i.test(await turno()), 'empezó una partida');
  await Bt(); await espera(800);   // termina de armar la partida si hacía falta
  const antes = await turno();
  await losDos(); ok(await abierta(), 'en plena partida, los dos botones abren la música');
  await Bt(); await Bt(); await espera(500);   // ACEPTAR dentro de la música (abre teclado, entra a fila)
  ok(await abierta(), 'ACEPTAR en la música no la cierra');
  await losDos(); ok(!(await abierta()), 'se cierra con los dos botones');
  const despues = await turno();
  ok(antes.split('\n')[0] === despues.split('\n')[0], 'ACEPTAR dentro de la música no pasó el turno');
  // desde el menú de la partida (CAMBIAR): la opción Música
  await A(); await espera(600);
  const menu = await p.evaluate(() => document.getElementById('capa').innerText);
  ok(/Música/.test(menu), 'el menú de la partida tiene "Música"');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'maqp-menu.png') });
  for (let i = 0; i < 10; i++) { const t = await p.evaluate(() => (document.querySelector('#capa .on, #capa [aria-selected=true], #capa .sel') || {}).innerText || ''); if (/Música/.test(t)) break; await A(); await espera(250); }
  await espera(500); await Bt(); await espera(600);
  ok(await abierta(), 'elegir "Música" en el menú la abre');
  // una bola que cae sin atinar (sensor: L+Z+X) en plena partida cierra la música y cuenta
  await p.evaluate(() => { ['KEYCODE_L', 'KEYCODE_Z', 'KEYCODE_X'].forEach((k) => window.BL.tecla(k)); });
  await espera(120); await p.evaluate(() => { ['KEYCODE_L', 'KEYCODE_Z', 'KEYCODE_X'].forEach((k) => window.BL.teclaArriba(k)); });
  await espera(1500);
  ok(!(await abierta()), 'una bola en plena partida cierra la música (y cuenta)');
  ok(!errs.length, 'sin errores de JS ' + errs.join(' | '));
  await b.close();
}

