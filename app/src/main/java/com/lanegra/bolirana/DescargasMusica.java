package com.lanegra.bolirana;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.net.URI;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * DMusic en la bolirana: baja en la máquina el MP3 de una canción de la rocola para que suene sin internet.
 *  1. Busca la canción en YouTube y escoge la versión de audio (no el videoclip), con la duración más parecida.
 *  2. La baja con DFree; si DFree no puede (ocupado, límite…), con el respaldo de YouTube.
 *  3. Le pone título, artista, álbum y carátula, y la deja en Music_Offline (Guardada).
 * Las páginas se manejan en un navegador oculto (Navegador): sus direcciones nunca salen de este archivo.
 * Se baja de a una; el celular ve el avance de cada canción.
 */
public class DescargasMusica {
    /** Pestañas ocultas del navegador: "yt" (buscar), "dfree" y "y2" (respaldo) */
    public interface Navegador {
        void abrir(String pestana, String url) throws Exception;
        /** Corre el código (puede ser una promesa) en esa pestaña y devuelve el resultado en JSON, o null */
        String js(String pestana, String codigo, long ms) throws Exception;
        /** Lo que la pestaña quiso descargar desde la última vez (y se olvida), o null */
        String descargaPedida(String pestana);
        void cerrar(String pestana);
        String cookies(String url);
        String agente();
    }

    public interface Progreso { void avance(long recibido, long total); }

    public interface Red {
        void bajar(String url, Map<String, String> cabeceras, File destino, Progreso p, Cancelable c) throws Exception;
        byte[] traer(String url, int max) throws Exception;
    }

    public interface Cancelable { boolean cancelado(); }

    // Direcciones (en las pruebas apuntan a imitaciones locales)
    static String DFREE_BASE = "https://noadsdl.com";
    static String DFREE_PAGE = "/download-video-from-link-online";
    static String Y2_BASE = "https://y2mate.gs";
    static String YT_BASE = "https://www.youtube.com";
    /** Esperas (en las pruebas son más cortas) */
    static long PAUSA_DF = 1200, PAUSA_Y2 = 1000, PAUSA_YT = 300;

    private static final int MAX_TRABAJOS = 300, MAX_INTENTOS_VIDEO = 3;

    private final Guardada guardada;
    private final Navegador nav;
    private final Red red;
    private volatile Runnable alCambiar;
    private final List<Trabajo> trabajos = new ArrayList<>();
    private int version = 1, serie;
    private Thread hilo;
    private boolean dfAbierta;
    private long ultimoAviso;

    static class Trabajo {
        String id, estado = "espera", error = "", via = "", gid = "";
        JSONObject c;
        int pct;
        long recibido, total;
        volatile boolean cancelado;
    }

    public DescargasMusica(Guardada g, Navegador n, Red r, Runnable alCambiar) {
        guardada = g;
        nav = n;
        red = r;
        this.alCambiar = alCambiar;
    }

    /** Quién recibe los avisos (la pantalla del juego puede reiniciarse: el nuevo servidor se pone aquí) */
    public void oyente(Runnable r) { alCambiar = r; }

    // ------------------------------------------------------------------ lo que pide el celular

    public synchronized int version() { return version; }

    /** {cancion} o {canciones: [...]} → se agregan las que no estén guardadas ni bajando */
    public JSONObject bajar(JSONObject o) throws JSONException {
        JSONArray l = o.optJSONArray("canciones");
        if (l == null) { l = new JSONArray(); if (o.optJSONObject("cancion") != null) l.put(o.getJSONObject("cancion")); }
        int nuevas = 0, ya = 0, cola = 0;
        synchronized (this) {
            for (int i = 0; i < l.length(); i++) {
                JSONObject c = limpia(l.optJSONObject(i));
                if (c == null) continue;
                if (guardada.buscar(c) != null) { ya++; continue; }
                String k = Guardada.clave(c.optString("t"), c.optString("a"));
                Trabajo igual = null;
                for (Trabajo t : trabajos) if (Guardada.clave(t.c.optString("t"), t.c.optString("a")).equals(k)) { igual = t; break; }
                if (igual != null) {
                    if (igual.estado.equals("fallo") || igual.estado.equals("cancelada")) { reiniciar(igual); nuevas++; } else cola++;
                    continue;
                }
                if (activos() >= MAX_TRABAJOS) break;
                Trabajo t = new Trabajo();
                t.id = "d" + Long.toString(System.currentTimeMillis(), 36) + Integer.toString(++serie, 36);
                t.c = c;
                trabajos.add(t);
                nuevas++;
            }
            if (nuevas > 0) arrancar();
            version++;
        }
        avisar(true);
        return datos().put("ok", true).put("nuevas", nuevas).put("ya", ya).put("enCola", cola);
    }

    public synchronized JSONObject datos() throws JSONException {
        JSONArray l = new JSONArray();
        for (Trabajo t : trabajos) {
            JSONObject x = new JSONObject().put("id", t.id).put("t", t.c.optString("t")).put("a", t.c.optString("a")).put("c", t.c.optString("c"))
                    .put("estado", t.estado).put("pct", t.pct);
            if (t.total > 0) x.put("recibido", t.recibido).put("total", t.total);
            if (!t.error.isEmpty()) x.put("error", t.error);
            if (!t.via.isEmpty()) x.put("via", t.via);
            if (!t.gid.isEmpty()) x.put("b", t.gid);
            l.put(x);
        }
        return new JSONObject().put("trabajos", l).put("version", version);
    }

    /** {op: cancelar|reintentar, id} · {op: limpiar} quita las terminadas */
    public JSONObject accion(JSONObject o) throws JSONException {
        String op = o.optString("op"), id = o.optString("id");
        synchronized (this) {
            Trabajo t = null;
            for (Trabajo x : trabajos) if (x.id.equals(id)) t = x;
            switch (op) {
                case "cancelar":
                    if (t == null) return error("Esa descarga ya no está");
                    if (t.estado.equals("lista")) return error("Ya está guardada");
                    t.cancelado = true;
                    if (t.estado.equals("espera") || t.estado.equals("fallo")) t.estado = "cancelada";
                    break;
                case "reintentar":
                    if (t == null) return error("Esa descarga ya no está");
                    if (!t.estado.equals("fallo") && !t.estado.equals("cancelada")) return error("Ya se está bajando");
                    reiniciar(t);
                    arrancar();
                    break;
                case "limpiar": {
                    List<Trabajo> n = new ArrayList<>();
                    for (Trabajo x : trabajos) if (!x.estado.equals("lista") && !x.estado.equals("cancelada") && !x.estado.equals("fallo")) n.add(x);
                    trabajos.clear();
                    trabajos.addAll(n);
                    break;
                }
                default: return error("No se reconoce la orden");
            }
            version++;
        }
        avisar(true);
        return datos().put("ok", true);
    }

    private static JSONObject error(String m) throws JSONException { return new JSONObject().put("ok", false).put("error", m); }

    private void reiniciar(Trabajo t) { t.estado = "espera"; t.error = ""; t.via = ""; t.pct = 0; t.recibido = t.total = 0; t.cancelado = false; }

    private int activos() { int n = 0; for (Trabajo t : trabajos) if (!t.estado.equals("lista")) n++; return n; }

    /** Solo carátulas por https (en las pruebas se permite http local) */
    static boolean SOLO_HTTPS = true;

    private static JSONObject limpia(JSONObject c) throws JSONException {
        if (c == null) return null;
        String t = corta(c.optString("t")), a = corta(c.optString("a")), u = c.optString("c");
        if (t.isEmpty()) return null;
        boolean ok = u.length() < 400 && (u.startsWith("https://") || (!SOLO_HTTPS && u.startsWith("http://")));
        return new JSONObject().put("t", t).put("a", a).put("al", corta(c.optString("al"))).put("c", ok ? u : "").put("d", Math.max(0, c.optInt("d")));
    }

    private static String corta(String s) { s = s.trim(); return s.length() > 160 ? s.substring(0, 160) : s; }

    // ------------------------------------------------------------------ el trabajo, de a uno

    private void arrancar() {
        if (hilo != null && hilo.isAlive()) return;
        hilo = new Thread(this::trabajar, "dmusic");
        hilo.setDaemon(true);
        hilo.start();
    }

    private void trabajar() {
        while (true) {
            Trabajo t = null;
            synchronized (this) { for (Trabajo x : trabajos) if (x.estado.equals("espera")) { t = x; break; } if (t == null) { hilo = null; } }
            if (t == null) { nav.cerrar("dfree"); dfAbierta = false; return; }      // no queda nada: se libera la memoria
            try { reg("bajar \"" + t.c.optString("t") + "\" de " + t.c.optString("a")); procesar(t); reg("guardada \"" + t.c.optString("t") + "\" (" + t.via + ")"); }
            catch (Exception e) {
                reg((t.cancelado ? "cancelada \"" : "no se pudo \"") + t.c.optString("t") + "\": " + mensaje(e));
                synchronized (this) {
                    if (t.cancelado) { t.estado = "cancelada"; t.error = ""; }
                    else { t.estado = "fallo"; t.error = mensaje(e); }
                    version++;
                }
                avisar(true);
            }
        }
    }

    /** Registro de cada paso (la máquina lo conecta al "Detalle" de la pestaña Música) */
    public static volatile java.util.function.Consumer<String> registro;
    static void reg(String s) { java.util.function.Consumer<String> r = registro; if (r != null) try { r.accept("DMusic: " + s); } catch (Exception ignored) { } }

    private static String mensaje(Exception e) { String m = e.getMessage(); return m == null || m.isEmpty() ? "No se pudo bajar" : m; }

    private void estado(Trabajo t, String e, int pct) {
        synchronized (this) { t.estado = e; t.pct = pct; version++; }
        avisar(false);
    }

    private void mirarCancelado(Trabajo t) throws Exception { if (t.cancelado) throw new Exception("Cancelada"); }

    void procesar(Trabajo t) throws Exception {
        JSONObject c = t.c;
        if (guardada.buscar(c) != null) { synchronized (this) { t.estado = "lista"; t.gid = guardada.buscar(c).optString("id"); version++; } avisar(true); return; }
        estado(t, "buscando", 0);
        List<JSONObject> videos = buscarEnYoutube(c.optString("t"), c.optString("a"), c.optInt("d"));
        mirarCancelado(t);
        if (videos.isEmpty()) throw new Exception("No se encontró en YouTube");
        Exception ultimo = null;
        for (int i = 0; i < Math.min(MAX_INTENTOS_VIDEO, videos.size()); i++) {
            String vid = videos.get(i).optString("id");
            reg("video " + (i + 1) + ": " + vid + " \"" + videos.get(i).optString("t") + "\"");
            File f = guardada.nombreLibre(c.optString("t"), c.optString("a"));
            File part = new File(f.getPath() + ".part");
            try {
                String via = bajarVideo(t, vid, part);
                mirarCancelado(t);
                if (!Id3.pareceMp3(part) || part.length() < 50 * 1024) throw new Exception("Llegó un archivo que no es audio");
                if (!part.renameTo(f)) throw new Exception("No se pudo guardar el archivo");
                estado(t, "guardando", 100);
                byte[] cara = null;
                String u = c.optString("c");
                if (!u.isEmpty()) try { cara = red.traer(u, 2 * 1024 * 1024); if (!esImagen(cara)) cara = null; } catch (Exception ignored) { }
                try { Id3.escribir(f, c.optString("t"), c.optString("a"), c.optString("al"), cara); } catch (Exception ignored) { }
                JSONObject g = guardada.agregar(f, c, cara, via);
                synchronized (this) { t.estado = "lista"; t.via = via; t.gid = g.optString("id"); t.error = ""; version++; }
                avisar(true);
                return;
            } catch (Exception e) {
                //noinspection ResultOfMethodCallIgnored
                part.delete();
                mirarCancelado(t);
                ultimo = e;
                // Ese video no se puede (privado, de otra región…): se prueba con el siguiente resultado
                if (!definitivo(mensaje(e))) break;
            }
        }
        throw ultimo != null ? ultimo : new Exception("No se pudo bajar");
    }

    static boolean esImagen(byte[] b) {
        return b != null && b.length > 100 && (((b[0] & 0xff) == 0xff && (b[1] & 0xff) == 0xd8) || ((b[0] & 0xff) == 0x89 && b[1] == 'P'));
    }

    /** Errores que ningún respaldo arregla: el video mismo no se puede bajar */
    static boolean definitivo(String m) {
        return Pattern.compile("privado|ya no existe|no está disponible en esta región|iniciar sesión|en vivo|no reconoce", Pattern.CASE_INSENSITIVE).matcher(m == null ? "" : m).find();
    }

    /** DFree y, si no puede, el respaldo. Devuelve "dfree" o "respaldo" */
    private String bajarVideo(Trabajo t, String vid, File part) throws Exception {
        String url = YT_BASE + "/watch?v=" + vid;
        try {
            dfree(t, url, part);
            return "dfree";
        } catch (Exception e) {
            mirarCancelado(t);
            String m = mensaje(e);
            reg("DFree no pudo: " + m);
            if (definitivo(m)) throw e;
            try {
                // Mientras trabaja el respaldo, el celular muestra por qué no fue con DFree
                synchronized (this) { t.via = "respaldo"; t.error = "DFree: " + m; }
                respaldo(t, vid, part);
                return "respaldo";
            } catch (Exception e2) {
                mirarCancelado(t);
                throw new Exception(m + " · Respaldo: " + mensaje(e2));
            }
        }
    }

    // ------------------------------------------------------------------ YouTube: buscar y escoger

    static final String YT_EXTRACT = "(() => {\n"
            + "  const d = window.ytInitialData;\n"
            + "  if (!d) return { wait: true, consent: /consent\\./.test(location.hostname) };\n"
            + "  const out = [];\n"
            + "  const txt = (t) => (t && (t.simpleText || (t.runs || []).map((r) => r.text).join(''))) || '';\n"
            + "  const walk = (o) => {\n"
            + "    if (!o || typeof o !== 'object' || out.length >= 20) return;\n"
            + "    if (o.videoRenderer) {\n"
            + "      const v = o.videoRenderer;\n"
            + "      const live = !v.lengthText || JSON.stringify(v.badges || []).indexOf('LIVE') !== -1;\n"
            + "      if (v.videoId && !live) out.push({ id: v.videoId, title: txt(v.title), channel: txt(v.ownerText), duration: txt(v.lengthText) });\n"
            + "      return;\n"
            + "    }\n"
            + "    if (Array.isArray(o)) { for (const x of o) walk(x); return; }\n"
            + "    for (const k of Object.keys(o)) walk(o[k]);\n"
            + "  };\n"
            + "  walk(d.contents);\n"
            + "  return { items: out };\n"
            + "})()";

    List<JSONObject> buscarEnYoutube(String titulo, String artista, int dur) throws Exception {
        String q = (artista + " " + titulo).trim();
        String url = YT_BASE + "/results?search_query=" + URLEncoder.encode(q, "UTF-8") + "&sp=EgIQAQ%253D%253D";   // solo videos
        JSONArray items = null;
        for (int intento = 0; intento < 2 && items == null; intento++) {
            if (intento > 0) nav.cerrar("yt");
            nav.abrir("yt", url);
            long t0 = System.currentTimeMillis();
            while (System.currentTimeMillis() - t0 < 25000) {
                Thread.sleep(PAUSA_YT);
                String r = nav.js("yt", YT_EXTRACT, 8000);
                if (r == null || r.equals("null")) continue;
                JSONObject o = new JSONObject(r);
                if (o.optBoolean("consent")) throw new Exception("YouTube pide aceptar cookies en la máquina");
                if (o.optJSONArray("items") != null) { items = o.getJSONArray("items"); break; }
            }
        }
        nav.cerrar("yt");                                             // YouTube pesa: se cierra apenas se lee
        if (items == null) throw new Exception("YouTube no respondió. Revisa el internet de la máquina");
        return elegir(items, titulo, artista, dur);
    }

    /** Más alto = más probable que sea la canción limpia (sin intro de video ni diálogos). Igual que en DMusic */
    static int puntajeAudio(String titulo, String canal) {
        String t = titulo == null ? "" : titulo, c = canal == null ? "" : canal;
        int s = 0;
        if (Pattern.compile("\\s-\\s*topic$", Pattern.CASE_INSENSITIVE).matcher(c).find()) s += 3;
        if (Pattern.compile("\\b(official audio|audio oficial|audio official)\\b|[(\\[]\\s*audio\\s*[)\\]]", Pattern.CASE_INSENSITIVE).matcher(t).find()) s += 3;
        if (Pattern.compile("\\b(lyrics?|letra|visuali[sz]er)\\b", Pattern.CASE_INSENSITIVE).matcher(t).find()) s += 1;
        if (Pattern.compile("\\b(official (music )?video|video ?oficial|videoclip|en vivo|live|concierto|en directo|reaction|cover|karaoke)\\b", Pattern.CASE_INSENSITIVE).matcher(t).find()) s -= 1;
        return s;
    }

    static int segundos(String d) {
        if (d == null || d.isEmpty()) return 0;
        int s = 0;
        for (String p : d.trim().split(":")) { try { s = s * 60 + Integer.parseInt(p.trim()); } catch (Exception e) { return 0; } }
        return s;
    }

    /**
     * Ordena los resultados: primero los que sí son la canción (el título coincide) y duran casi lo mismo,
     * y entre ellos la versión de audio. Los que no tienen nada que ver quedan por fuera.
     */
    static List<JSONObject> elegir(JSONArray items, String titulo, String artista, int dur) {
        String st = Rocola.simple(titulo), sa = Rocola.simple(artista);
        List<JSONObject> l = new ArrayList<>();
        Map<JSONObject, Integer> pts = new HashMap<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject v = items.optJSONObject(i);
            if (v == null || v.optString("id").isEmpty()) continue;
            String vt = v.optString("title"), vc = v.optString("channel"), sv = llano(vt), sc = llano(vc);
            int d = segundos(v.optString("duration"));
            if (d > 15 * 60) continue;                                   // mezclas y conciertos completos
            boolean esTitulo = !st.isEmpty() && (sv.contains(st) || palabras(st, sv) >= 0.8);
            if (!esTitulo) continue;
            boolean esArtista = sa.isEmpty() || sv.contains(sa) || sc.contains(sa) || palabras(sa, sv + " " + sc) >= 0.6;
            int p = puntajeAudio(vt, vc) * 2 + (esArtista ? 4 : -4);
            if (dur > 0 && d > 0) {
                int dif = Math.abs(d - dur);
                p += dif <= 5 ? 6 : dif <= 15 ? 4 : dif <= 30 ? 1 : dif <= 60 ? -3 : -10;
            }
            // lo que el usuario no buscó: karaoke, en vivo, remix, sped up…
            String pedido = st + " " + sa;
            for (String x : new String[]{"karaoke", "en vivo", "live", "remix", "sped up", "slowed", "8d", "cover", "instrumental", "nightcore"})
                if (sv.contains(x) && !pedido.contains(x)) p -= 5;
            pts.put(v, p - i / 4);                                        // a igualdad, el orden de YouTube
            l.add(v);
        }
        l.sort((x, y) -> pts.get(y) - pts.get(x));
        return l;
    }

    /** Sin tildes ni signos, en minúscula; a diferencia de Rocola.simple, no corta lo que va después de " - " */
    static String llano(String s) {
        s = java.text.Normalizer.normalize(s == null ? "" : s, java.text.Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT);
        return s.replaceAll("[^a-z0-9ñ]+", " ").trim();
    }

    /** Qué parte de las palabras de a están en b */
    private static double palabras(String a, String b) {
        String[] p = a.split(" ");
        int n = 0, ok = 0;
        for (String w : p) { if (w.length() < 2) continue; n++; if ((" " + b + " ").contains(" " + w + " ")) ok++; }
        return n == 0 ? 0 : (double) ok / n;
    }

    // ------------------------------------------------------------------ DFree

    /** Aviso de uso legal de la página: aceptado por el dueño al integrar DFree; se renueva por 24 h en cada uso */
    static final String DF_ACK = "(() => { const until = Date.now() + 24 * 3600 * 1000;\n"
            + "  try { localStorage.setItem('noadsdl_lawful_ack_until', String(until)); } catch (e) {}\n"
            + "  try { document.cookie = 'noadsdl_lawful_ack=' + until + '; Max-Age=86400; Path=/; SameSite=Lax'; } catch (e) {}\n"
            + "  return true; })()";

    /** Pedido JSON hecho por la propia página (mismas cookies y origen que un visitante) */
    static String dfJsonScript(String ruta) {
        return "(async () => {\n"
                + "  const ac = new AbortController();\n"
                + "  try {\n"
                + "    const r = await fetch(" + JSONObject.quote(ruta) + ", { credentials: 'same-origin', cache: 'no-store', signal: ac.signal, headers: { Accept: 'application/json', 'X-NoAdsDL-Lawful-Ack': '1' } });\n"
                + "    const ct = r.headers.get('content-type') || '';\n"
                + "    if (ct.indexOf('json') !== -1) return { status: r.status, ok: r.ok, json: await r.json() };\n"
                + "    ac.abort();\n"
                + "    return { status: r.status, ok: r.ok, nonJson: true };\n"
                + "  } catch (e) { return { netError: String((e && e.message) || e) }; }\n"
                + "})()";
    }

    /** Dirección real de la página de DFree (si el sitio se mudó, la nueva) */
    private volatile String dfPagina = null;

    static long ESPERA_PAGINA = 30000;

    /**
     * Espera a que la pestaña tenga cargada una página de verdad (no la hoja en blanco del principio) y devuelve su
     * dirección. Antes se esperaba un tiempo fijo: con internet lento el pedido salía desde la hoja en blanco y fallaba.
     */
    String esperarPagina(String p, long ms) throws Exception {
        long hasta = System.currentTimeMillis() + ms;
        while (System.currentTimeMillis() < hasta) {
            String s = null;
            try { s = nav.js(p, "(() => ({ h: location.href, r: document.readyState }))()", 5000); } catch (Exception ignored) { }
            if (s != null && !s.equals("null")) {
                JSONObject o = new JSONObject(s);
                String h = o.optString("h");
                if (h.startsWith("http") && !"loading".equals(o.optString("r"))) return h;
            }
            Thread.sleep(300);
        }
        throw new Exception("la página no cargó");
    }

    static String origen(String u) { URI x = URI.create(u); return x.getScheme() + "://" + x.getRawAuthority(); }

    private JSONObject dfJson(String ruta, long ms) throws Exception {
        JSONObject r = null;
        String causa = "";
        for (int intento = 0; intento < 2; intento++) {
            try {
                if (!dfAbierta || intento > 0) {
                    nav.cerrar("dfree"); dfAbierta = false;
                    nav.abrir("dfree", DFREE_BASE + DFREE_PAGE);
                    dfPagina = esperarPagina("dfree", ESPERA_PAGINA);
                    dfAbierta = true;
                    reg("DFree abrió " + dfPagina);
                }
                nav.js("dfree", DF_ACK, 10000);
                String s = nav.js("dfree", dfJsonScript(ruta), ms);
                r = s == null || s.equals("null") ? null : new JSONObject(s);
                causa = r == null ? "la página no contestó" : r.optString("netError");
            } catch (Exception e) { r = null; causa = mensaje(e); }
            if (r != null && !r.has("netError")) return r;
            reg("DFree, intento " + (intento + 1) + ": " + causa);
            dfAbierta = false;
        }
        throw new Exception("Sin conexión con DFree (" + causa + ")");
    }

    /** Mensaje claro (en español) para los errores de la página. Igual que en DMusic */
    static String dfError(JSONObject d, int status) {
        if (d == null) d = new JSONObject();
        Object e = d.opt("error");
        String raw = (d.optString("detail", "").isEmpty() ? (d.optString("message", "").isEmpty() ? (e instanceof String ? (String) e : "") : d.optString("message")) : d.optString("detail")).trim();
        String t = raw.toLowerCase(Locale.ROOT);
        if (d.optBoolean("mp3_free_limit") || d.optString("limit_kind").contains("limit") || tiene(t, "too large|file size|size limit|exceeds")) return "El audio es demasiado largo para DFree";
        if (status == 429 || tiene(t, "rate|too many|slow down")) return "DFree está recibiendo muchos pedidos. Intenta en un minuto";
        if (tiene(t, "private|privad")) return "Ese video es privado";
        if (tiene(t, "age|login|sign in|members")) return "Ese video pide iniciar sesión";
        if (tiene(t, "live|stream")) return "Es una transmisión en vivo";
        if (tiene(t, "unsupported|not supported|invalid url|no se reconoce")) return "DFree no reconoce ese enlace";
        if (tiene(t, "region|country|geo")) return "Ese video no está disponible en esta región";
        if (tiene(t, "not found|unavailable|removed|deleted|404") || status == 404) return "Ese video ya no existe";
        if (tiene(t, "overload|busy|capacity") || status == 503) return "DFree está ocupado en este momento";
        return raw.isEmpty() ? "DFree no pudo" + (status > 0 ? " (código " + status + ")" : "") : "DFree no pudo: " + (raw.length() > 120 ? raw.substring(0, 120) : raw);
    }

    private static boolean tiene(String t, String re) { return Pattern.compile(re).matcher(t).find(); }

    private void dfree(Trabajo t, String url, File part) throws Exception {
        estado(t, "preparando", 2);
        String inicio = "/download?url=" + URLEncoder.encode(url, "UTF-8") + "&format=mp3&audio_bitrate=320&async=1";
        JSONObject r = dfJson(inicio, 120000);
        String directo = null;
        if (r.optBoolean("nonJson")) {
            if (!r.optBoolean("ok")) throw new Exception(dfError(null, r.optInt("status")));
            directo = inicio;                                   // la página entregó el archivo directo
        } else {
            JSONObject j = r.optJSONObject("json");
            if (j == null) j = new JSONObject();
            if (!r.optBoolean("ok") || "error".equals(j.optString("status"))) throw new Exception(dfError(j, r.optInt("status")));
            if (!j.optString("direct_url").isEmpty()) directo = j.optString("direct_url");
            else if (!j.optString("status_url").isEmpty()) {
                long t0 = System.currentTimeMillis();
                while (directo == null) {
                    mirarCancelado(t);
                    if (System.currentTimeMillis() - t0 > 15 * 60 * 1000) throw new Exception("DFree tardó demasiado preparando el audio");
                    Thread.sleep(System.currentTimeMillis() - t0 < 15000 ? PAUSA_DF : PAUSA_DF * 2);
                    JSONObject s = dfJson(j.optString("status_url"), 60000);
                    JSONObject d = s.optJSONObject("json");
                    if (d == null || !s.optBoolean("ok") || "error".equals(d.optString("status"))) throw new Exception(dfError(d, s.optInt("status")));
                    if ("ready".equals(d.optString("status")) && !d.optString("direct_url").isEmpty()) { directo = d.optString("direct_url"); break; }
                    int pct = (int) Math.min(99, d.optDouble("progress", 0) > 0 ? d.optDouble("progress") : Math.min(95, 8 + (System.currentTimeMillis() - t0) / 1000.0));
                    estado(t, "preparando", Math.max(2, pct));
                }
            } else throw new Exception("DFree respondió algo inesperado");
        }
        String pagina = dfPagina != null ? dfPagina : DFREE_BASE + DFREE_PAGE;
        String abs = URI.create(pagina).resolve(directo).toString();
        if (!abs.startsWith("http://") && !abs.startsWith("https://")) throw new Exception("DFree entregó una dirección no válida");
        archivo(t, abs, pagina, part);
    }

    private void archivo(Trabajo t, String url, String referer, File part) throws Exception {
        estado(t, "bajando", 0);
        Map<String, String> h = new HashMap<>();
        String ck = nav.cookies(url);
        if (ck != null && !ck.isEmpty()) h.put("Cookie", ck);
        String ag = nav.agente();
        if (ag != null && !ag.isEmpty()) h.put("User-Agent", ag);
        h.put("Referer", referer);
        red.bajar(url, h, part, (rec, tot) -> {
            synchronized (this) { t.recibido = rec; t.total = tot; t.pct = tot > 0 ? (int) Math.min(100, rec * 100 / tot) : 0; version++; }
            avisar(false);
        }, () -> t.cancelado);
    }

    // ------------------------------------------------------------------ respaldo (YouTube, MP3 192 kbps)

    static final String Y2_ESTADO = "(() => {\n"
            + "  const e = document.querySelector('.form__error--message'); if (e) return { error: e.textContent.trim() };\n"
            + "  const b = document.querySelector('.form__actions--download button.download');\n"
            + "  const p = document.querySelector('.form__input--progress');\n"
            + "  return { ready: !!(b && !b.disabled), text: p ? p.textContent.trim().toLowerCase() : '' };\n"
            + "})()";
    /** Si el respaldo no cambia lo que muestra en este tiempo, se da por perdido (no se queda pegado 6 minutos) */
    static long Y2_SIN_AVANCE = 90_000;
    static final String Y2_CLIC = "(() => { const b = document.querySelector('.form__actions--download button.download'); if (b) b.click(); return !!b; })()";

    static String y2Error(String t) {
        Matcher m = Pattern.compile("(\\d+)\\s*\\.?\\s*$").matcher(t == null ? "" : t);
        if (t != null && t.contains("429")) return "el respaldo está ocupado";
        return "no pudo convertir este video" + (m.find() ? " (código " + m.group(1) + ")" : "");
    }

    private void respaldo(Trabajo t, String vid, File part) throws Exception {
        estado(t, "preparando", 1);
        try {
            nav.descargaPedida("y2");
            nav.abrir("y2", Y2_BASE + "/#" + vid + "/mp3");
            String pag = esperarPagina("y2", ESPERA_PAGINA);
            reg("respaldo abrió " + pag);
            if (!pag.contains(vid)) {
                // El sitio se mudó y la redirección perdió el video: se abre otra vez, ya en la dirección nueva
                nav.descargaPedida("y2");
                nav.abrir("y2", origen(pag) + "/#" + vid + "/mp3");
                pag = esperarPagina("y2", ESPERA_PAGINA);
                reg("respaldo abrió " + pag);
            }
            final String y2Ref = origen(pag) + "/";
            long t0 = System.currentTimeMillis(), avanzo = t0;
            String antes = "";
            while (true) {
                mirarCancelado(t);
                if (System.currentTimeMillis() - t0 > 6 * 60 * 1000) throw new Exception("tardó demasiado");
                if (System.currentTimeMillis() - avanzo > Y2_SIN_AVANCE) throw new Exception("no avanzó (se quedó en " + (antes.isEmpty() ? "blanco" : "\"" + antes + "\"") + ")");
                Thread.sleep(PAUSA_Y2);
                String s = nav.js("y2", Y2_ESTADO, 8000);
                if (s == null || s.equals("null")) continue;
                JSONObject st = new JSONObject(s);
                if (!st.optString("error").isEmpty()) throw new Exception(y2Error(st.optString("error")));
                if (st.optBoolean("ready")) break;
                String x = st.optString("text");
                if (!x.equals(antes)) { reg("respaldo: \"" + x + "\""); antes = x; avanzo = System.currentTimeMillis(); }
                estado(t, "preparando", x.contains("complet") ? 95 : x.contains("convert") ? 60 : x.contains("extract") ? 35 : x.contains("check") ? 15 : 5);
            }
            nav.js("y2", Y2_CLIC, 8000);
            String dir = null;
            long t1 = System.currentTimeMillis();
            while (dir == null && System.currentTimeMillis() - t1 < 60000) { mirarCancelado(t); Thread.sleep(250); dir = nav.descargaPedida("y2"); }
            if (dir == null) throw new Exception("no entregó el archivo");
            archivo(t, dir, y2Ref, part);
        } finally { nav.cerrar("y2"); }
    }

    // ------------------------------------------------------------------ aviso

    /** El avance cambia muchas veces por segundo: a los celulares se les avisa como mucho 3 veces por segundo */
    private void avisar(boolean ya) {
        long ahora = System.currentTimeMillis();
        if (!ya && ahora - ultimoAviso < 330) return;
        ultimoAviso = ahora;
        Runnable a = alCambiar;
        if (a != null) a.run();
    }
}
