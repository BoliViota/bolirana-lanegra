/* Bolirana LaNegra — sincronización por internet usando GitHub (rama "datos" del repositorio).
 *
 * Qué viaja: perfiles, ajustes, liga (rondas, pozo, deudas), récords, fotos/voces de los jugadores y las
 * grabaciones propias ("Mis grabaciones"). Qué NO viaja: teclas de la máquina, qué paquete está en uso y la clave.
 * La partida en vivo sigue por WiFi o Bluetooth: GitHub tarda segundos en cada cambio.
 *
 * La clave (token de GitHub) se guarda solo en el aparato (localStorage) y nunca se sube.
 * Se escribe en la rama "datos" para no disparar la publicación de las APK ni de la web.
 */
(function () {
  'use strict';
  var B = window.BLBase, api = B.api;
  var REPO = 'BoliViota/bolirana-lanegra', RAMA = 'datos', DIR = 'nube';
  var GH = 'https://api.github.com/repos/' + REPO;

  // ------------------------------------------------------------ ajustes del aparato (no se sincronizan)
  function ajustes() { try { return JSON.parse(localStorage.getItem('blNube') || '{}'); } catch (e) { return {}; } }
  function guardarAjustes(a) { try { localStorage.setItem('blNube', JSON.stringify(a)); } catch (e) { } }
  function estadoSync() { try { return JSON.parse(localStorage.getItem('blNubeEstado') || '{}'); } catch (e) { return {}; } }
  function guardarEstado(s) { try { localStorage.setItem('blNubeEstado', JSON.stringify(s)); } catch (e) { } }

  // ------------------------------------------------------------ GitHub
  function gh(metodo, ruta, cuerpo) {
    var a = ajustes(), h = { Accept: 'application/vnd.github+json' };
    if (a.clave) h.Authorization = 'Bearer ' + a.clave;
    if (cuerpo) h['Content-Type'] = 'application/json';
    return fetch(GH + ruta, { method: metodo, headers: h, body: cuerpo ? JSON.stringify(cuerpo) : undefined, cache: 'no-store' }).then(function (r) {
      if (r.status === 404) return null;
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(mensajeError(r.status, j)); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function mensajeError(st, j) {
    if (st === 401) return 'La clave de GitHub no es válida o venció';
    if (st === 403 && /rate limit/i.test(j.message || '')) return 'GitHub pidió esperar (límite de consultas). Se reintenta solo';
    if (st === 403) return 'La clave no tiene permiso para escribir en el repositorio';
    if (st === 409) return 'conflicto';
    if (st === 422) return 'GitHub rechazó el cambio';
    return 'GitHub respondió ' + st;
  }
  var ramaLista = false;
  function asegurarRama() {
    if (ramaLista) return Promise.resolve();
    return gh('GET', '/git/ref/heads/' + RAMA).then(function (r) {
      if (r) { ramaLista = true; return; }
      return gh('GET', '/git/ref/heads/main').then(function (m) {
        if (!m) throw new Error('No se encontró el repositorio');
        return gh('POST', '/git/refs', { ref: 'refs/heads/' + RAMA, sha: m.object.sha }).then(function () { ramaLista = true; });
      });
    });
  }
  function leer(ruta) {
    return gh('GET', '/contents/' + DIR + '/' + ruta + '?ref=' + RAMA).then(function (r) {
      if (!r || Array.isArray(r)) return null;
      var texto = r.content ? decodeURIComponent(escape(atob(r.content.replace(/\n/g, '')))) : null;
      return { sha: r.sha, texto: texto, url: r.download_url };
    });
  }
  function escribir(ruta, base64, sha, msj) {
    return asegurarRama().then(function () {
      var c = { message: msj || 'Bolirana: datos', content: base64, branch: RAMA };
      if (sha) c.sha = sha;
      return gh('PUT', '/contents/' + DIR + '/' + ruta, c);
    });
  }
  function borrarRemoto(ruta, sha) {
    if (!sha) return Promise.resolve();
    return gh('DELETE', '/contents/' + DIR + '/' + ruta, { message: 'Bolirana: borrar', sha: sha, branch: RAMA }).catch(function () { });
  }
  function texto64(t) { return btoa(unescape(encodeURIComponent(t))); }
  function blob64(b) {
    return new Promise(function (ok, mal) { var f = new FileReader(); f.onload = function () { ok(String(f.result).split(',')[1] || ''); }; f.onerror = mal; f.readAsDataURL(b); });
  }
  function bajar(ruta) {
    // raw.githubusercontent.com: sin límite de consultas de la API; la ruta lleva la versión, así no hay caché vieja
    return fetch('https://raw.githubusercontent.com/' + REPO + '/' + RAMA + '/' + DIR + '/' + ruta, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('No se pudo bajar ' + ruta); return r.blob();
    });
  }

  // ------------------------------------------------------------ qué se sincroniza
  function estable(o) {
    if (Array.isArray(o)) return '[' + o.map(estable).join(',') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map(function (k) { return JSON.stringify(k) + ':' + estable(o[k]); }).join(',') + '}';
    return JSON.stringify(o);
  }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h >>> 0); }
  /** Configuración sin lo que es propio de cada aparato */
  function limpio(cfg) {
    var c = JSON.parse(JSON.stringify(cfg));
    delete c.media; delete c.contador; delete c.teclas; delete c.records;
    if (c.ajustes) { delete c.ajustes.paquetePropio; delete c.ajustes.paqueteSonidos; }
    (c.tablero || []).forEach(function (h) { delete h.tecla; });
    return c;
  }
  function sinVersion(f) { return String(f || '').split('?')[0]; }
  function version(f) { var m = /[?&]v=([^&]+)/.exec(String(f || '')); return m ? m[1] : ''; }
  function ext(f) { var m = /\.([a-z0-9]+)$/i.exec(sinVersion(f)); return m ? m[1].toLowerCase() : 'bin'; }
  /** Fotos y voces de los jugadores (cfg.media) y grabaciones propias, como { slot: archivoConVersion } */
  function mediosLocales(cfg, paqs) {
    var m = {}, p = {};
    Object.keys(cfg.media || {}).forEach(function (k) { m[k] = cfg.media[k]; });
    var propio = (paqs || []).filter(function (x) { return x.id === cfg.ajustes.paquetePropio; })[0];
    if (propio) Object.keys(propio.sonidos || {}).forEach(function (k) { p[k] = propio.sonidos[k]; });
    return { media: m, propias: p, propio: propio };
  }
  function unirRecords(a, b) {
    var r = {};
    [a || {}, b || {}].forEach(function (x) {
      Object.keys(x).forEach(function (modo) {
        var vistos = {}, L = (r[modo] || []).concat(x[modo] || []).filter(function (e) { var k = e.nombre + '|' + e.valor + '|' + e.fecha; if (vistos[k]) return false; vistos[k] = 1; return true; });
        r[modo] = L.sort(function (p, q) { return q.valor - p.valor; }).slice(0, 10);
      });
    });
    return r;
  }
  /** La configuración que llega de la nube, conservando lo propio del aparato y las rondas que aún no subió */
  function aplicarRemoto(local, rem) {
    var n = JSON.parse(JSON.stringify(rem));
    n.media = local.media; n.contador = local.contador; n.teclas = local.teclas;
    n.ajustes = n.ajustes || {};
    n.ajustes.paquetePropio = local.ajustes.paquetePropio; n.ajustes.paqueteSonidos = local.ajustes.paqueteSonidos;
    var teclas = {}; (local.tablero || []).forEach(function (h) { teclas[h.id] = h.tecla; });
    (n.tablero || []).forEach(function (h) { if (teclas[h.id] != null) h.tecla = teclas[h.id]; });
    n.liga = n.liga || {}; n.liga.rondas = n.liga.rondas || [];
    var borradas = (n.liga.borradas || []).concat((local.liga && local.liga.borradas) || []);
    n.liga.borradas = borradas.filter(function (x, i) { return borradas.indexOf(x) === i; }).slice(-50);
    var ids = {}; n.liga.rondas.forEach(function (r) { if (r.id) ids[r.id] = 1; });
    var agrego = false;
    ((local.liga && local.liga.rondas) || []).forEach(function (r) { if (r.id && !ids[r.id] && n.liga.borradas.indexOf(r.id) < 0) { n.liga.rondas.push(r); agrego = true; } });
    if (agrego) n.liga.rondas.forEach(function (r, i) { r.n = i + 1; });
    return n;
  }

  // ------------------------------------------------------------ sincronizar
  var corriendo = null, ultimo = { t: 0, ok: null, error: '', accion: '' };
  function avisar(o) { ultimo = Object.assign(ultimo, o); try { window.dispatchEvent(new CustomEvent('blnube', { detail: ultimo })); } catch (e) { } }

  /**
   * opc.soloBajar: el aparato no crea la nube ni sube sus datos la primera vez (el panel web, que no es la máquina).
   * Devuelve { cambioLocal, subio, bajo }.
   */
  function sincronizar(opc) {
    opc = opc || {};
    if (corriendo) return corriendo;
    var a = ajustes();
    if (!a.activo) return Promise.resolve({ inactivo: true });
    corriendo = paso(opc, 0).then(function (r) {
      avisar({ t: Date.now(), ok: true, error: '', accion: r.subio ? 'Subido' : r.bajo ? 'Recibido' : 'Al día' });
      return r;
    }, function (e) {
      avisar({ t: Date.now(), ok: false, error: e.message || String(e) });
      throw e;
    }).then(function (r) { corriendo = null; return r; }, function (e) { corriendo = null; throw e; });
    return corriendo;
  }
  function paso(opc, intento) {
    var est = estadoSync(), a = ajustes(), res = { bajo: false, subio: false };
    est.media = est.media || {}; est.propias = est.propias || {};
    var local, paqs, rem, doc;
    return Promise.all([api.config(), api.paquetes().catch(function () { return []; }), leer('config.json')]).then(function (x) {
      local = x[0]; paqs = x[1]; rem = x[2];
      doc = rem && rem.texto ? JSON.parse(rem.texto) : null;
      if (!doc && opc.soloBajar) { var e = new Error('La nube está vacía: actívala primero en la bolirana (Más → Nube, con el celular conectado por WiFi)'); throw e; }
      var primeraVez = !est.ultimoT && !est.huella;
      var remotoNuevo = !!doc && doc.t > (est.ultimoT || 0);
      var ml = mediosLocales(local, paqs);
      var huellaLocal = hash(estable(limpio(local)) + estable(local.records || {}) + estable(ml.media) + estable(ml.propias));
      // La primera vez, el celular (panel web) recibe todo de la nube y no sube su copia de demostración
      var cambioLocal = opc.soloBajar && primeraVez ? false : huellaLocal !== est.huella;
      var cadena = Promise.resolve();
      if (remotoNuevo) cadena = cadena.then(function () { return aplicar(local, paqs, doc, est, opc).then(function () { res.bajo = true; }); });
      return cadena.then(function () {
        if (!remotoNuevo && !cambioLocal) return;
        if (!cambioLocal && remotoNuevo) {
          // solo bajó: la huella nueva es la de lo recién aplicado
          return Promise.all([api.config(), api.paquetes().catch(function () { return []; })]).then(function (y) {
            var m2 = mediosLocales(y[0], y[1]);
            est.huella = hash(estable(limpio(y[0])) + estable(y[0].records || {}) + estable(m2.media) + estable(m2.propias));
            est.ultimoT = doc.t;
          });
        }
        if (!a.clave) { est.pendiente = true; return; }
        return subir(est, doc, rem).then(function (h) { res.subio = true; est.huella = h; est.pendiente = false; });
      });
    }).then(function () { guardarEstado(est); return res; }).catch(function (e) {
      if (e.message === 'conflicto' && intento < 2) return paso(opc, intento + 1);
      guardarEstado(est); throw e;
    });
  }
  /** Trae a este aparato lo que hay en la nube */
  function aplicar(local, paqs, doc, est, opc) {
    var n = aplicarRemoto(local, doc.cfg || {});
    var trabajos = api.guardar(n).then(function () {
      var recs = unirRecords(local.records, doc.records), q = Promise.resolve();
      Object.keys(recs).forEach(function (modo) {
        if (estable(recs[modo]) !== estable((local.records || {})[modo] || [])) q = q.then(function () { return api.records(modo, recs[modo]); });
      });
      return q;
    });
    // fotos y voces de jugadores
    var rm = doc.media || {};
    Object.keys(rm).forEach(function (slot) {
      var e = rm[slot], ya = est.media[slot];
      if (ya && ya.vRemoto === e.v && local.media && local.media[slot]) return;
      trabajos = trabajos.then(function () {
        return bajar(e.ruta).then(function (b) { return api.subir(slot, b, ext(e.ruta)); }).then(function () { est.media[slot] = { vRemoto: e.v, vLocal: null }; });
      }).catch(function () { });
    });
    // grabaciones propias
    var rp = doc.propias || {};
    var propioId = local.ajustes.paquetePropio && (paqs || []).some(function (p) { return p.id === local.ajustes.paquetePropio; }) ? local.ajustes.paquetePropio : null;
    var necesitaPaq = Object.keys(rp).length && !propioId;
    if (necesitaPaq) trabajos = trabajos.then(function () {
      return api.crearPaquete('Mis grabaciones').then(function (p) {
        propioId = p.id;
        return api.config().then(function (c) { c.ajustes.paquetePropio = p.id; return api.guardar(c); });
      });
    });
    Object.keys(rp).forEach(function (slot) {
      var e = rp[slot], ya = est.propias[slot];
      if (ya && ya.vRemoto === e.v) return;
      trabajos = trabajos.then(function () {
        return bajar(e.ruta).then(function (b) { return api.subirAPaquete(propioId, slot, b, ext(e.ruta)); }).then(function () { est.propias[slot] = { vRemoto: e.v, vLocal: null }; });
      }).catch(function () { });
    });
    // grabaciones borradas en otro aparato
    Object.keys(est.propias).forEach(function (slot) {
      if (!rp[slot] && est.propias[slot].vRemoto) trabajos = trabajos.then(function () {
        return propioId ? api.borrarDePaquete(propioId, slot).catch(function () { }) : null;
      }).then(function () { delete est.propias[slot]; });
    });
    return trabajos.then(function () {
      // versiones locales que quedaron después de bajar (para no volver a subirlas)
      return Promise.all([api.config(), api.paquetes().catch(function () { return []; })]).then(function (y) {
        var ml = mediosLocales(y[0], y[1]);
        Object.keys(est.media).forEach(function (s) { if (ml.media[s]) est.media[s].vLocal = version(ml.media[s]) || sinVersion(ml.media[s]); });
        Object.keys(est.propias).forEach(function (s) { if (ml.propias[s]) est.propias[s].vLocal = version(ml.propias[s]) || sinVersion(ml.propias[s]); });
        est.ultimoT = doc.t;
      });
    });
  }
  /** Sube lo de este aparato. Devuelve la huella de lo subido. */
  function subir(est, docRemoto, rem) {
    var a = ajustes(), local, paqs, ml, idxM = JSON.parse(JSON.stringify((docRemoto && docRemoto.media) || {})), idxP = JSON.parse(JSON.stringify((docRemoto && docRemoto.propias) || {}));
    return Promise.all([api.config(), api.paquetes().catch(function () { return []; })]).then(function (x) {
      local = x[0]; paqs = x[1]; ml = mediosLocales(local, paqs);
      var q = Promise.resolve();
      function subirUno(grupo, idx, estG, slot, archivo, url) {
        var vLocal = version(archivo) || sinVersion(archivo);
        if (estG[slot] && estG[slot].vLocal === vLocal && idx[slot]) return;
        q = q.then(function () {
          var v = String(Date.now()), ruta = grupo + '/' + slot + '-' + v + '.' + ext(archivo), viejo = idx[slot];
          return fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('archivo'); return r.blob(); }).then(function (b) {
            if (b.size > 900 * 1024) throw new Error('grande');
            return blob64(b);
          }).then(function (b64) { return escribir(ruta, b64, null, 'Bolirana: ' + slot); }).then(function (r) {
            idx[slot] = { v: v, ruta: ruta, sha: r && r.content ? r.content.sha : '' };
            estG[slot] = { vRemoto: v, vLocal: vLocal };
            if (viejo && viejo.ruta !== ruta) return borrarRemoto(viejo.ruta, viejo.sha);
          }).catch(function () { /* un archivo que no se pudo subir no frena el resto */ });
        });
      }
      Object.keys(ml.media).forEach(function (slot) { subirUno('media', idxM, est.media, slot, ml.media[slot], B.RAIZ + '/media/' + sinVersion(ml.media[slot]) + '?v=' + version(ml.media[slot])); });
      Object.keys(ml.propias).forEach(function (slot) { subirUno('propias', idxP, est.propias, slot, ml.propias[slot], B.urlPaquete(ml.propio, slot)); });
      // grabaciones propias que se borraron aquí
      Object.keys(idxP).forEach(function (slot) {
        if (!ml.propias[slot] && est.propias[slot]) { var viejo = idxP[slot]; delete idxP[slot]; delete est.propias[slot]; q = q.then(function () { return borrarRemoto(viejo.ruta, viejo.sha); }); }
      });
      return q;
    }).then(function () {
      var t = Date.now();
      var doc = { version: 1, t: t, por: a.nombre || (B.WEB ? 'Celular' : 'Bolirana'), cfg: limpio(local), records: unirRecords(local.records, docRemoto && docRemoto.records), media: idxM, propias: idxP };
      return escribir('config.json', texto64(JSON.stringify(doc, null, 1)), rem && rem.sha, 'Bolirana: configuración').then(function () {
        est.ultimoT = t;
        return hash(estable(limpio(local)) + estable(local.records || {}) + estable(ml.media) + estable(ml.propias));
      });
    });
  }

  /** Comprueba la clave: que exista el repositorio y que se pueda escribir */
  function probarClave(clave) {
    return fetch(GH, { headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + clave }, cache: 'no-store' }).then(function (r) {
      if (r.status === 401) throw new Error('La clave no es válida');
      if (!r.ok) throw new Error('No se pudo abrir el repositorio (' + r.status + ')');
      return r.json();
    }).then(function (j) {
      if (j.permissions && !j.permissions.push) throw new Error('La clave no tiene permiso de escritura (Contents: Read and write)');
      return true;
    });
  }

  window.BLNube = {
    REPO: REPO, RAMA: RAMA,
    ajustes: ajustes, guardarAjustes: guardarAjustes, estado: estadoSync,
    sincronizar: sincronizar, probarClave: probarClave,
    ultimo: function () { return ultimo; },
    reiniciar: function () { try { localStorage.removeItem('blNubeEstado'); } catch (e) { } },
    // para pruebas
    _aplicarRemoto: aplicarRemoto, _limpio: limpio, _unirRecords: unirRecords
  };
})();
