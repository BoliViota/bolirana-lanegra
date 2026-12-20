/* Bolirana LaNegra — editor para recortar el inicio y el final de una grabación.
 * Muestra la onda del audio con dos manijas (inicio y fin). Si no se mueve nada, se guarda el archivo original;
 * si se recorta, se guarda como WAV (22.050 Hz, mono), que cualquier Android reproduce.
 *
 *   var ed = BLRecorte.crear(contenedor, blob);   // dibuja el editor dentro del contenedor
 *   ed.listo.then(...)                            // cuando terminó de leer el audio
 *   ed.obtener() -> Promise<{ blob, ext, recortado }>
 *   ed.cerrar()
 */
(function () {
  'use strict';
  var TASA = 22050;

  function ctxAudio() { var C = window.AudioContext || window.webkitAudioContext; return C ? new C() : null; }
  function leerBlob(blob) {
    return new Promise(function (ok, mal) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = mal; f.readAsArrayBuffer(blob); });
  }
  function decodificar(ctx, datos) {
    return new Promise(function (ok, mal) {
      try { var p = ctx.decodeAudioData(datos, ok, mal); if (p && p.then) p.then(ok, mal); } catch (e) { mal(e); }
    });
  }
  function fmt(s) { return s.toFixed(1).replace('.', ',') + ' s'; }

  /** Pasa un trozo del audio a WAV mono de 16 bits */
  function aWav(buf, ini, fin) {
    var n0 = Math.floor(ini * buf.sampleRate), n1 = Math.floor(fin * buf.sampleRate);
    var largo = Math.max(1, n1 - n0), canales = buf.numberOfChannels;
    var mono = new Float32Array(largo);
    for (var c = 0; c < canales; c++) { var d = buf.getChannelData(c); for (var i = 0; i < largo; i++) mono[i] += d[n0 + i] / canales; }
    // cambio de frecuencia simple (lineal) a 22.050 Hz para que el archivo pese poco
    var paso = buf.sampleRate / TASA, sal = Math.floor(largo / paso), pcm = new Int16Array(sal);
    for (var j = 0; j < sal; j++) {
      var x = j * paso, k = Math.floor(x), f = x - k, v = mono[k] * (1 - f) + (mono[Math.min(k + 1, largo - 1)] || 0) * f;
      // fundido de 8 ms al inicio y al final para que no suene un "clic"
      var borde = Math.min(j, sal - 1 - j), fade = Math.min(1, borde / (TASA * 0.008));
      v = Math.max(-1, Math.min(1, v * fade));
      pcm[j] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
    var bytes = new ArrayBuffer(44 + pcm.length * 2), dv = new DataView(bytes);
    function txt(o, s) { for (var i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }
    txt(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); txt(8, 'WAVE'); txt(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, TASA, true);
    dv.setUint32(28, TASA * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); txt(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
    new Int16Array(bytes, 44).set(pcm);
    return new Blob([bytes], { type: 'audio/wav' });
  }

  function crear(cont, blob) {
    var ctx = ctxAudio(), buf = null, ini = 0, fin = 0, dur = 0, fuente = null, arrastre = null, raf = 0, t0 = 0;
    cont.innerHTML =
      '<div class="rc">' +
      '<div class="rc-onda"><canvas></canvas><div class="rc-fuera rc-izq"></div><div class="rc-fuera rc-der"></div>' +
      '<div class="rc-man rc-mi" aria-label="Inicio"><i></i></div><div class="rc-man rc-md" aria-label="Fin"><i></i></div><div class="rc-cursor"></div></div>' +
      '<div class="rc-datos"><span class="rc-ti">Inicio 0,0 s</span><b class="rc-du">—</b><span class="rc-tf">Fin —</span></div>' +
      '<div class="rc-botones"><button type="button" class="rc-b rc-oir">Escuchar el recorte</button><button type="button" class="rc-b rc-rest">Deshacer recorte</button></div>' +
      '<p class="rc-ayuda">Arrastra las manijas para quitar el silencio o el ruido del inicio y del final.</p></div>';
    var onda = cont.querySelector('.rc-onda'), cv = cont.querySelector('canvas'), g = cv.getContext('2d');
    var mi = cont.querySelector('.rc-mi'), md = cont.querySelector('.rc-md'), fi = cont.querySelector('.rc-izq'), fd = cont.querySelector('.rc-der'), cur = cont.querySelector('.rc-cursor');

    function dibujar() {
      var w = onda.clientWidth || 300, h = onda.clientHeight || 96, r = window.devicePixelRatio || 1;
      cv.width = w * r; cv.height = h * r; cv.style.width = w + 'px'; cv.style.height = h + 'px';
      g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
      if (!buf) return;
      var d = buf.getChannelData(0), por = Math.max(1, Math.floor(d.length / w)), color = getComputedStyle(cont).getPropertyValue('--ac').trim() || '#FF3D8B';
      g.fillStyle = color;
      for (var x = 0; x < w; x++) {
        var mx = 0; for (var i = x * por, e = Math.min(d.length, i + por); i < e; i += 4) { var a = Math.abs(d[i]); if (a > mx) mx = a; }
        var alto = Math.max(1.5, mx * h * 0.92); g.fillRect(x, (h - alto) / 2, 1, alto);
      }
      marcar();
    }
    function marcar() {
      var w = onda.clientWidth || 300, a = dur ? ini / dur * w : 0, b = dur ? fin / dur * w : w;
      mi.style.left = a + 'px'; md.style.left = b + 'px'; fi.style.width = a + 'px'; fd.style.left = b + 'px';
      cont.querySelector('.rc-ti').textContent = 'Inicio ' + fmt(ini);
      cont.querySelector('.rc-tf').textContent = 'Fin ' + fmt(fin);
      cont.querySelector('.rc-du').textContent = fmt(Math.max(0, fin - ini));
    }
    function tiempoDe(ev) {
      var r = onda.getBoundingClientRect(), x = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
      return Math.max(0, Math.min(dur, x / r.width * dur));
    }
    function mover(ev) {
      if (!arrastre) return; ev.preventDefault();
      var t = tiempoDe(ev), min = Math.min(0.15, dur / 4);
      if (arrastre === 'i') ini = Math.min(t, fin - min); else fin = Math.max(t, ini + min);
      marcar();
    }
    function soltar() { arrastre = null; }
    function agarrar(cual) { return function (ev) { ev.preventDefault(); ev.stopPropagation(); parar(); arrastre = cual; }; }
    ['mousedown', 'touchstart'].forEach(function (e) { mi.addEventListener(e, agarrar('i'), { passive: false }); md.addEventListener(e, agarrar('f'), { passive: false }); });
    // tocar la onda mueve la manija más cercana
    onda.addEventListener('mousedown', function (ev) { if (!buf) return; var t = tiempoDe(ev); arrastre = Math.abs(t - ini) < Math.abs(t - fin) ? 'i' : 'f'; mover(ev); });
    onda.addEventListener('touchstart', function (ev) { if (!buf) return; var t = tiempoDe(ev); arrastre = Math.abs(t - ini) < Math.abs(t - fin) ? 'i' : 'f'; mover(ev); }, { passive: false });
    window.addEventListener('mousemove', mover); window.addEventListener('touchmove', mover, { passive: false });
    window.addEventListener('mouseup', soltar); window.addEventListener('touchend', soltar);
    window.addEventListener('resize', dibujar);

    function parar() { cancelAnimationFrame(raf); cur.style.display = 'none'; if (fuente) { try { fuente.stop(); } catch (e) { } fuente = null; } }
    cont.querySelector('.rc-oir').onclick = function () {
      if (!buf || !ctx) return; parar();
      if (ctx.state === 'suspended') ctx.resume();
      fuente = ctx.createBufferSource(); fuente.buffer = buf; fuente.connect(ctx.destination);
      fuente.start(0, ini, Math.max(0.05, fin - ini)); t0 = ctx.currentTime;
      cur.style.display = 'block';
      var w = onda.clientWidth;
      (function paso() { var t = ini + (ctx.currentTime - t0); if (t >= fin) { parar(); return; } cur.style.left = (t / dur * w) + 'px'; raf = requestAnimationFrame(paso); })();
    };
    cont.querySelector('.rc-rest').onclick = function () { ini = 0; fin = dur; marcar(); };

    var listo = !ctx ? Promise.reject(new Error('sin audio')) : leerBlob(blob).then(function (d) { return decodificar(ctx, d); }).then(function (b) {
      buf = b; dur = b.duration; ini = 0; fin = dur;
      // sugerencia: quitar el silencio del inicio y del final (lo que esté por debajo del 3 % del volumen máximo)
      var d = b.getChannelData(0), pico = 0, i; for (i = 0; i < d.length; i += 8) pico = Math.max(pico, Math.abs(d[i]));
      var umbral = pico * 0.03, a = 0, z = d.length - 1;
      while (a < d.length && Math.abs(d[a]) < umbral) a += 64;
      while (z > a && Math.abs(d[z]) < umbral) z -= 64;
      var margen = 0.08;
      if (pico > 0.01) { ini = Math.max(0, a / b.sampleRate - margen); fin = Math.min(dur, z / b.sampleRate + margen); }
      dibujar();
    });
    listo.catch(function () { cont.querySelector('.rc-ayuda').textContent = 'No se pudo leer el audio para recortarlo; se guardará completo.'; });

    return {
      listo: listo,
      obtener: function () {
        parar();
        return listo.then(function () {
          var recorta = ini > 0.05 || fin < dur - 0.05;
          if (!recorta) return { blob: blob, ext: null, recortado: false };
          return { blob: aWav(buf, ini, fin), ext: 'wav', recortado: true };
        }, function () { return { blob: blob, ext: null, recortado: false }; });
      },
      cerrar: function () {
        parar();
        window.removeEventListener('mousemove', mover); window.removeEventListener('touchmove', mover);
        window.removeEventListener('mouseup', soltar); window.removeEventListener('touchend', soltar); window.removeEventListener('resize', dibujar);
        try { if (ctx && ctx.close) ctx.close(); } catch (e) { }
      }
    };
  }
  window.BLRecorte = { crear: crear };
})();
