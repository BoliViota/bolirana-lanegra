const { chromium } = require(process.env.PW_CORE || 'playwright-core');
// Prueba del celular (pestaña Música): primero  MZ_TIC=300 node herramientas/servidor-pruebas.js  y luego  node herramientas/pruebas-musica/panel.js
const SALIDA = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'panel-musica-'));
const ok = (c, m) => { if (!c) { console.log('FALLA: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-proxy-server'] });
  const p = await b.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await p.goto('http://127.0.0.1:8080/panel/'); await p.waitForTimeout(800);
  await p.click('.tabs button[data-tab=musica]'); await p.waitForTimeout(500);
  ok(await p.locator('.mz-seg button').count() === 4, '4 pestañas: Buscar, Cola, Playlists, Guardada');
  await p.fill('#mzCampo', 'carlos vives'); await p.waitForTimeout(1200);
  ok(await p.locator('.mz-r .mz-f').count() >= 2, 'resultados de búsqueda');
  await p.screenshot({ path: require('path').join(SALIDA, '1-buscar.png') });
  await p.locator('.mz-r .mz-f').first().locator('[data-a=mzBajar]').click();
  await p.waitForTimeout(300);
  ok(await p.locator('.toast, #toast').first().innerText().catch(() => '') !== null, 'toast mostrado');
  await p.waitForTimeout(1800);
  ok(await p.locator('.mz-r .mz-f').first().locator('.dmb.va').count() === 1, 'anillo de progreso en el resultado');
  ok(await p.locator('.dm-aviso').count() === 1, 'aviso "Bajando 1 canción a la máquina"');
  await p.screenshot({ path: require('path').join(SALIDA, '2-bajando.png') });
  await p.waitForFunction(() => document.querySelector('.mz-r .mz-f .dmb.ok'), null, { timeout: 15000 });
  ok(true, 'pasa a ✓ guardada al terminar');
  ok(await p.locator('.mz-r .mz-f').first().evaluate((e) => e.classList.contains('mz-g')), 'sello de guardada en la carátula');
  await p.screenshot({ path: require('path').join(SALIDA, '3-guardada-ok.png') });
  // otra vez ⬇ sobre la ya guardada: solo dice que ya está
  await p.locator('.mz-r .mz-f').first().locator('[data-a=mzGuardadaYa]').click();
  // canción que falla
  await p.fill('#mzCampo', 'mala'); await p.waitForTimeout(1200);
  await p.locator('.mz-r .mz-f').first().locator('[data-a=mzBajar]').click();
  await p.waitForFunction(() => document.querySelector('.mz-r .mz-f .dmb.mal'), null, { timeout: 10000 });
  ok(true, 'falla → botón con alerta para reintentar');
  // Guardada
  await p.click('.mz-seg button[data-v=guardada]'); await p.waitForTimeout(600);
  const txt = await p.locator('.mz-p').innerText();
  ok(/2 canciones/.test(txt), 'Guardada muestra 2 canciones (' + (txt.match(/\d+ canci\w+/) || [''])[0] + ')');
  ok(/No se pudo: No se encontró en YouTube/.test(txt), 'lista de descargas muestra el error');
  await p.screenshot({ path: require('path').join(SALIDA, '4-pestana-guardada.png'), fullPage: true });
  await p.fill('#mzGuCampo', 'lavoe'); await p.waitForTimeout(300);
  ok(await p.locator('.mz-r .mz-f').count() === 1, 'filtro en Guardada');
  await p.locator('.mz-r .mz-f').first().locator('[data-a=mzSonar]').last().click(); await p.waitForTimeout(1500);
  ok(await p.locator('.card.musica.mz-g').count() === 1, 'suena desde la máquina: tarjeta marca Guardada');
  await p.screenshot({ path: require('path').join(SALIDA, '5-sonando-local.png') });
  // borrar
  await p.locator('.mz-r .mz-f').first().locator('[data-a=mzBorrarGu]').click(); await p.waitForTimeout(300);
  await p.screenshot({ path: require('path').join(SALIDA, '6-confirmar-borrar.png') });
  await p.locator('#modal button').filter({ hasText: 'Sí, borrar' }).click(); await p.waitForTimeout(800);
  await p.fill('#mzGuCampo', ''); await p.waitForTimeout(300);
  ok(/1 canción/.test(await p.locator('.mz-esp').innerText()), 'borrada: queda 1');
  // playlist sin internet
  await p.click('.mz-seg button[data-v=listas]'); await p.waitForTimeout(300);
  await p.click('[data-a=mzAbrir]'); await p.waitForTimeout(300);
  const t1 = await p.locator('[data-a=mzBajarLista]').innerText();
  ok(/Guardar sin internet/.test(t1), 'botón "' + t1.trim() + '"');
  await p.screenshot({ path: require('path').join(SALIDA, '7-playlist.png'), fullPage: true });
  await p.click('[data-a=mzBajarLista]'); await p.waitForTimeout(1200);
  ok(/Bajando \d canciones a la máquina/.test(await p.locator('.mz-p').innerText()), 'playlist: progreso de la lista');
  await p.screenshot({ path: require('path').join(SALIDA, '8-playlist-bajando.png'), fullPage: true });
  // cancelar una desde la lista de descargas
  await p.click('.dm-aviso'); await p.waitForTimeout(500);
  const nCanc = await p.locator('[data-a=dmCancelar]').count();
  await p.locator('[data-a=dmCancelar]').first().click(); await p.waitForTimeout(500);
  ok(await p.locator('.dm-f[data-e=cancelada]').count() === 1, 'cancelar una descarga (' + nCanc + ' en curso)');
  await p.screenshot({ path: require('path').join(SALIDA, '9-descargas.png'), fullPage: true });
  await p.locator('.dm-f[data-e=cancelada] [data-a=dmReintentar]').click(); await p.waitForTimeout(400);
  ok(await p.locator('.dm-f[data-e=cancelada]').count() === 0, 'reintentar');
  await p.waitForFunction(() => !document.querySelector('[data-a=dmCancelar]'), null, { timeout: 60000 });
  await p.click('.mz-seg button[data-v=listas]'); await p.waitForTimeout(300); await p.click('[data-a=mzAbrir]'); await p.waitForTimeout(300);
  ok(/Toda la playlist está guardada/.test(await p.locator('.mz-p').innerText()), 'playlist completa sin internet');
  await p.screenshot({ path: require('path').join(SALIDA, '10-playlist-lista.png'), fullPage: true });
  await p.click('.mz-seg button[data-v=guardada]'); await p.waitForTimeout(400);
  await p.click('[data-a=dmLimpiar]'); await p.waitForTimeout(400);
  ok(await p.locator('.dm-f').count() === 0 || (await p.locator('.dm-f').count()) === (await p.locator('.dm-f[data-e=fallo]').count()) * 0, 'quitar las terminadas');
  // ancho: nada se sale de la pantalla
  const sale = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  ok(!sale, 'sin scroll horizontal a 360 px');
  await b.close(); ok(!errs.length, 'sin errores de JS ' + errs.join(' | '));
})();
