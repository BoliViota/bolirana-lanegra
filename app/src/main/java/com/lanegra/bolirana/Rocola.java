package com.lanegra.bolirana;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * La rocola de la bolirana: buscar canciones, la cola y las playlists. Todo se guarda en la máquina.
 * No usa ninguna cuenta: la búsqueda sale de un catálogo público y quien pone la canción es la app de música (Spotify) de la máquina.
 * Canción: {t: título, a: artista, al: álbum, c: carátula (dirección), d: segundos}
 */
public class Rocola {
    /** Quien hace sonar una canción en la máquina */
    public interface Reproductor { void tocar(JSONObject cancion); }

    private static final int MAX_COLA = 300, MAX_LISTAS = 60, MAX_LISTA = 500;

    private final File archivo;
    private final Runnable alCambiar;
    private volatile Reproductor reproductor;
    private JSONArray cola = new JSONArray(), listas = new JSONArray();
    /** Se puso algo desde aquí: al terminar una canción sigue la cola. Al encender está apagada, para que nada suene solo */
    private boolean activa;
    private int version;

    public Rocola(File archivo, Runnable alCambiar) {
        this.archivo = archivo;
        this.alCambiar = alCambiar;
        try (InputStream in = new FileInputStream(archivo)) {
            JSONObject o = new JSONObject(new String(todo(in), StandardCharsets.UTF_8));
            if (o.optJSONArray("cola") != null) cola = o.getJSONArray("cola");
            if (o.optJSONArray("listas") != null) listas = o.getJSONArray("listas");
        } catch (Exception ignored) { }
    }

    public void ponerReproductor(Reproductor r) { reproductor = r; }

    public synchronized int version() { return version; }

    /** La que sigue en la cola, sin sacarla */
    public synchronized JSONObject primera() { return cola.optJSONObject(0); }

    public synchronized boolean pendiente() { return activa && cola.length() > 0; }

    public synchronized JSONObject datos() throws JSONException {
        return new JSONObject().put("cola", new JSONArray(cola.toString())).put("listas", new JSONArray(listas.toString())).put("activa", activa).put("version", version);
    }

    // ------------------------------------------------------------------ órdenes

    /** Suena la que sigue en la cola. false si no hay */
    public boolean siguiente() {
        JSONObject c;
        synchronized (this) {
            if (cola.length() == 0) return false;
            c = cola.optJSONObject(0);
            cola = sin(cola, 0);
            activa = true;
            guardar();
        }
        avisar();
        if (c != null) tocar(c);
        return true;
    }

    private void tocar(JSONObject c) { Reproductor r = reproductor; if (r != null) r.tocar(c); }

    /** sonando: si en este momento hay música (para saber si lo que se agrega a la cola empieza ya) */
    public JSONObject accion(JSONObject o, boolean sonando) throws JSONException {
        String op = o.optString("op");
        JSONObject suena = null;
        boolean sigue = false;
        synchronized (this) {
            JSONObject c = limpia(o.optJSONObject("cancion"));
            JSONObject li = lista(o.optString("id"));
            int i = o.optInt("i", -1);
            switch (op) {
                case "sonar": if (c == null) return error("Falta la canción"); suena = c; activa = true; break;
                case "cola":
                    if (c == null) return error("Falta la canción");
                    if (cola.length() >= MAX_COLA) return error("La cola está llena");
                    cola.put(c); activa = true; sigue = !sonando; break;
                case "primera":
                    if (c == null) return error("Falta la canción");
                    cola = con(cola, 0, c); activa = true; sigue = !sonando; break;
                case "saltar": case "seguir": sigue = true; break;
                case "quitar": if (!es(cola, i, o)) return error("La cola cambió"); cola = sin(cola, i); break;
                case "mover": {
                    int a = o.optInt("a", -1);
                    if (!es(cola, i, o) || a < 0 || a >= cola.length()) return error("La cola cambió");
                    JSONObject x = cola.getJSONObject(i); cola = con(sin(cola, i), a, x); break;
                }
                case "vaciar": cola = new JSONArray(); break;
                case "listaCrear": {
                    if (listas.length() >= MAX_LISTAS) return error("Ya hay muchas playlists");
                    JSONArray cs = new JSONArray(), v = o.optJSONArray("canciones");
                    if (v != null) for (int k = 0; k < v.length() && cs.length() < MAX_LISTA; k++) { JSONObject x = limpia(v.optJSONObject(k)); if (x != null) cs.put(x); }
                    if (c != null) cs.put(c);
                    if (o.optBoolean("deLaCola")) for (int k = 0; k < cola.length(); k++) cs.put(cola.get(k));
                    listas.put(new JSONObject().put("id", "l" + Long.toString(System.currentTimeMillis(), 36) + listas.length()).put("nombre", nombre(o)).put("canciones", cs));
                    break;
                }
                case "listaNombre": if (li == null) return error("Esa playlist ya no está"); li.put("nombre", nombre(o)); break;
                case "listaBorrar": if (li == null) return error("Esa playlist ya no está"); listas = sin(listas, indice(li)); break;
                case "listaAgregar": {
                    if (li == null || c == null) return error("Esa playlist ya no está");
                    JSONArray cs = li.getJSONArray("canciones");
                    if (cs.length() >= MAX_LISTA) return error("Esa playlist está llena");
                    for (int k = 0; k < cs.length(); k++) if (clave(cs.getJSONObject(k)).equals(clave(c))) return error("Ya está en " + li.optString("nombre"));
                    cs.put(c); break;
                }
                case "listaQuitar": if (li == null || !es(li.getJSONArray("canciones"), i, o)) return error("La playlist cambió"); li.put("canciones", sin(li.getJSONArray("canciones"), i)); break;
                case "listaSonar": {
                    if (li == null || li.getJSONArray("canciones").length() == 0) return error("Esa playlist está vacía");
                    JSONArray cs = li.getJSONArray("canciones"), n = new JSONArray();
                    List<Object> l = new ArrayList<>();
                    for (int k = Math.max(0, i); k < cs.length(); k++) l.add(cs.get(k));
                    if (o.optBoolean("azar")) Collections.shuffle(l);
                    for (Object x : l) if (n.length() < MAX_COLA) n.put(new JSONObject(x.toString()));
                    cola = n; sigue = true; break;
                }
                default: return error("No se reconoce la orden");
            }
            if (!guardar()) return error("No se pudo guardar en la máquina");
        }
        avisar();
        if (suena != null) tocar(suena);
        else if (sigue) siguiente();
        return datos().put("ok", true);
    }

    private void avisar() { synchronized (this) { version++; } if (alCambiar != null) alCambiar.run(); }

    private static JSONObject error(String m) throws JSONException { return new JSONObject().put("ok", false).put("error", m); }

    private static String nombre(JSONObject o) {
        String n = o.optString("nombre").trim();
        return n.isEmpty() ? "Mi playlist" : n.length() > 40 ? n.substring(0, 40) : n;
    }

    private JSONObject lista(String id) {
        for (int i = 0; i < listas.length(); i++) { JSONObject l = listas.optJSONObject(i); if (l != null && !id.isEmpty() && id.equals(l.optString("id"))) return l; }
        return null;
    }

    private int indice(JSONObject l) { for (int i = 0; i < listas.length(); i++) if (listas.opt(i) == l) return i; return -1; }

    /** Otro celular pudo cambiar la lista: se comprueba que en ese puesto siga la canción que vio quien tocó */
    private static boolean es(JSONArray l, int i, JSONObject o) {
        JSONObject c = l.optJSONObject(i);
        return c != null && (!o.has("t") || c.optString("t").equals(o.optString("t")));
    }

    private static JSONObject limpia(JSONObject c) throws JSONException {
        if (c == null) return null;
        String t = corta(c.optString("t")), a = corta(c.optString("a")), u = c.optString("c");
        if (t.isEmpty()) return null;
        JSONObject r = new JSONObject().put("t", t).put("a", a).put("al", corta(c.optString("al"))).put("c", u.startsWith("https://") && u.length() < 400 ? u : "").put("d", Math.max(0, c.optInt("d")));
        if (CodigoSpotify.valido(c.optString("u"))) r.put("u", c.optString("u"));   // vino de un enlace de Spotify
        return r;
    }

    private static String corta(String s) { s = s.trim(); return s.length() > 160 ? s.substring(0, 160) : s; }

    private static JSONArray sin(JSONArray l, int i) { JSONArray n = new JSONArray(); for (int k = 0; k < l.length(); k++) if (k != i) n.put(l.opt(k)); return n; }

    private static JSONArray con(JSONArray l, int i, Object x) { JSONArray n = new JSONArray(); for (int k = 0; k <= l.length(); k++) { if (k == i) n.put(x); if (k < l.length()) n.put(l.opt(k)); } return n; }

    private boolean guardar() {
        File tmp = new File(archivo.getPath() + ".tmp");
        try {
            byte[] b = new JSONObject().put("cola", cola).put("listas", listas).toString().getBytes(StandardCharsets.UTF_8);
            try (FileOutputStream f = new FileOutputStream(tmp)) { f.write(b); }
            if (!tmp.renameTo(archivo)) try (FileOutputStream f = new FileOutputStream(archivo)) { f.write(b); }
            return true;
        } catch (Exception e) { return false; }
    }

    // ------------------------------------------------------------------ comparar títulos

    /** Sin tildes, paréntesis ni signos: "La Colegiala (Remasterizado)" y "La Colegiala" son la misma */
    public static String simple(String s) {
        s = Normalizer.normalize(s == null ? "" : s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT);
        String sinParentesis = s.replaceAll("[(\\[].*?[)\\]]", " ").replaceAll(" - .*$", " ");
        String r = sinParentesis.replaceAll("[^a-z0-9ñ]+", " ").trim();
        return r.isEmpty() ? s.replaceAll("[^\\p{L}0-9]+", " ").trim() : r;
    }

    private static String clave(JSONObject c) { return simple(c.optString("t")) + "|" + simple(c.optString("a")); }

    public static boolean mismoTitulo(String x, String y) {
        String a = simple(x), b = simple(y);
        return !a.isEmpty() && !b.isEmpty() && (a.equals(b) || a.startsWith(b + " ") || b.startsWith(a + " "));
    }

    // ------------------------------------------------------------------ buscar

    private final Map<String, String> buscadas = Collections.synchronizedMap(new LinkedHashMap<String, String>(16, .75f, true) {
        @Override protected boolean removeEldestEntry(Map.Entry<String, String> e) { return size() > 40; }
    });

    /** Direcciones de búsqueda; en las pruebas se cambian */
    static String[] CATALOGOS = {
            "https://api.deezer.com/search?limit=30&q=%s",
            "https://itunes.apple.com/search?media=music&entity=song&limit=30&country=CO&term=%s"
    };

    public JSONObject buscar(String q) throws JSONException {
        q = q == null ? "" : q.trim();
        if (q.length() < 2) return new JSONObject().put("canciones", new JSONArray());
        JSONObject pegada = CodigoSpotify.deEnlace(q);
        if (pegada != null) return new JSONObject().put("canciones", new JSONArray().put(pegada));
        if (q.length() > 120) q = q.substring(0, 120);
        String k = simple(q), ya = buscadas.get(k);
        if (ya != null) return new JSONObject(ya);
        boolean respondio = false;
        for (String dir : CATALOGOS) {
            try {
                JSONArray l = leer(new JSONObject(bajar(String.format(dir, URLEncoder.encode(q, "UTF-8")))));
                respondio = true;
                if (l.length() == 0) continue;
                JSONObject r = new JSONObject().put("canciones", l);
                buscadas.put(k, r.toString());
                return r;
            } catch (Exception ignored) { }
        }
        return respondio ? new JSONObject().put("canciones", new JSONArray()) : new JSONObject().put("canciones", new JSONArray()).put("error", "La máquina no tiene internet");
    }

    static JSONArray leer(JSONObject r) throws JSONException {
        if (r.has("error")) throw new JSONException("catálogo");
        boolean dz = r.has("data");
        JSONArray v = dz ? r.getJSONArray("data") : r.getJSONArray("results"), l = new JSONArray();
        Set<String> vistas = new HashSet<>();
        for (int i = 0; i < v.length(); i++) {
            JSONObject x = v.optJSONObject(i);
            if (x == null) continue;
            JSONObject al = x.optJSONObject("album"), ar = x.optJSONObject("artist");
            JSONObject c = limpia(dz
                    ? new JSONObject().put("t", x.optString("title")).put("a", ar == null ? "" : ar.optString("name")).put("al", al == null ? "" : al.optString("title")).put("c", al == null ? "" : al.optString("cover_medium")).put("d", x.optInt("duration"))
                    : new JSONObject().put("t", x.optString("trackName")).put("a", x.optString("artistName")).put("al", x.optString("collectionName")).put("c", x.optString("artworkUrl100").replace("100x100", "200x200")).put("d", x.optInt("trackTimeMillis") / 1000));
            if (c != null && vistas.add(clave(c))) l.put(c);   // la misma canción en varios discos sale una sola vez
        }
        return l;
    }

    private static String bajar(String dir) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(dir).openConnection();
        try {
            c.setConnectTimeout(5000);
            c.setReadTimeout(7000);
            c.setRequestProperty("Accept", "application/json");
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) { return new String(todo(in), StandardCharsets.UTF_8); }
        } finally { c.disconnect(); }
    }

    private static byte[] todo(InputStream in) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] t = new byte[8192];
        for (int n; (n = in.read(t)) > 0; ) b.write(t, 0, n);
        return b.toByteArray();
    }
}
