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
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * El código de cada canción en Spotify (spotify:track:…). Spotify no atiende "busca y pon esta" si se lo pide otra app,
 * pero sí pone la canción cuando se le abre por su código. No usa cuentas ni claves: el código sale de la base abierta
 * de ListenBrainz, de un enlace pegado, o de lo que ya sonó. Los que se encuentran quedan guardados en la máquina.
 */
public class CodigoSpotify {
    static String BASE = "https://labs.api.listenbrainz.org/spotify-id-from-metadata/json", OEMBED = "https://open.spotify.com/oembed?url=";
    private static final Pattern ID = Pattern.compile("[A-Za-z0-9]{22}");
    private static final Pattern ENLACE = Pattern.compile("(?:open\\.spotify\\.com/(?:[a-z-]+/)?track/|spotify:track:)([A-Za-z0-9]{22})");

    private final File archivo;
    private JSONObject mapa = new JSONObject();   // título|artista → [códigos]

    public CodigoSpotify(File archivo) {
        this.archivo = archivo;
        try (InputStream in = new FileInputStream(archivo)) { mapa = new JSONObject(texto(in)); } catch (Exception ignored) { }
        archivoV = new File(archivo.getPath() + ".vistas");
        try (InputStream in = new FileInputStream(archivoV)) { vistas = new JSONObject(texto(in)); } catch (Exception ignored) { }
        uno = this;
    }

    // ---- cuáles están en Spotify: 1 está (ya sonó o se sabe su código), -1 se buscó y no salió, 0 no se ha probado
    private static volatile CodigoSpotify uno;
    private static final long OLVIDA = 7L * 86400000;   // Spotify agrega canciones: a la semana, la que no estaba se puede volver a probar
    private final File archivoV;
    private JSONObject vistas = new JSONObject();   // título|artista → 1, o menos la fecha en que se buscó y no estaba

    synchronized int estado(JSONObject c) {
        if (valido(c.optString("u")) || mapa.has(clave(c))) return 1;
        long v = vistas.optLong(clave(c), 0);
        return v > 0 ? 1 : v < 0 && System.currentTimeMillis() + v < OLVIDA ? -1 : 0;
    }

    synchronized void anotar(JSONObject c, boolean esta) {
        try {
            String k = clave(c);
            if (esta && vistas.optLong(k, 0) > 0) return;
            if (!esta && estado(c) > 0) return;   // ya había sonado: que hoy no saliera no la quita
            vistas.put(k, esta ? 1L : -System.currentTimeMillis());
            escribir(archivoV, vistas);
        } catch (Exception ignored) { }
    }

    /** Le pone a cada resultado si está en Spotify, para el color de la lista */
    static JSONObject marcar(JSONObject r) {
        CodigoSpotify s = uno;
        JSONArray l = r.optJSONArray("canciones");
        if (s != null && l != null) try { for (int i = 0; i < l.length(); i++) { JSONObject c = l.optJSONObject(i); if (c != null) c.put("e", s.estado(c)); } } catch (JSONException ignored) { }
        return r;
    }

    private static void escribir(File f, JSONObject o) throws Exception {
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream s = new FileOutputStream(tmp)) { s.write(o.toString().getBytes(StandardCharsets.UTF_8)); }
        //noinspection ResultOfMethodCallIgnored
        tmp.renameTo(f);
    }

    public static boolean valido(String u) { return u != null && u.startsWith("spotify:track:") && ID.matcher(u.substring(14)).matches(); }

    private static String clave(JSONObject c) { return Rocola.simple(c.optString("t")) + "|" + Rocola.simple(c.optString("a")); }

    /** Los que ya están guardados en la máquina, sin internet: al instante */
    public synchronized List<String> guardados(JSONObject c) {
        List<String> l = new ArrayList<>();
        if (valido(c.optString("u"))) l.add(c.optString("u")); else leer(mapa.optJSONArray(clave(c)), l);
        return l;
    }

    /** Los códigos de esa canción, el mejor primero. Puede tardar unos segundos: no se llama desde la pantalla */
    public List<String> de(JSONObject c) {
        List<String> l = new ArrayList<>();
        if (valido(c.optString("u"))) { l.add(c.optString("u")); return l; }
        String k = clave(c);
        synchronized (this) { leer(mapa.optJSONArray(k), l); }
        if (!l.isEmpty()) return l;
        // Con el disco; si no aparece, como sencillo (el disco se llama igual que la canción). Y con el nombre sin "(Remasterizado)" ni " - En vivo"
        String t = c.optString("t"), a = c.optString("a").split(" (?:feat\\.?|ft\\.?|&|,) ")[0], limpio = t.replaceAll("\\s*[(\\[].*?[)\\]]", "").replaceAll("\\s+-\\s+.*$", "").trim();
        Set<String> vistos = new LinkedHashSet<>();
        for (String[] x : new String[][]{{t, c.optString("al")}, {limpio, c.optString("al")}, {limpio, limpio}}) {
            if (x[0].isEmpty() || x[1].isEmpty() || !vistos.add(x[0] + "|" + x[1])) continue;
            try {
                JSONArray r = new JSONArray(bajar(BASE + "?artist_name=" + url(a) + "&release_name=" + url(x[1]) + "&track_name=" + url(x[0])));
                for (int i = 0; i < r.length(); i++) if (r.optJSONObject(i) != null) leer(r.getJSONObject(i).optJSONArray("spotify_track_ids"), l);
            } catch (Exception ignored) { }
            if (!l.isEmpty()) { guardar(k, l); break; }
        }
        return l;
    }

    private static void leer(JSONArray v, List<String> l) {
        if (v != null) for (int i = 0; i < v.length() && l.size() < 5; i++) { String s = v.optString(i), u = s.startsWith("spotify:") ? s : "spotify:track:" + s; if (valido(u) && !l.contains(u)) l.add(u); }
    }

    /** Sonó y Spotify dijo cuál era: la próxima vez va directo */
    public void aprender(JSONObject c, String u) {
        if (!valido(u)) return;
        List<String> l = new ArrayList<>();
        l.add(u);
        synchronized (this) { JSONArray v = mapa.optJSONArray(clave(c)); if (v != null && u.equals(v.optString(0))) return; leer(v, l); }
        guardar(clave(c), l);
    }

    private synchronized void guardar(String k, List<String> l) {
        try {
            mapa.put(k, new JSONArray(l));
            escribir(archivo, mapa);
        } catch (Exception ignored) { }
    }

    /** Si lo que escribieron es el enlace de una canción de Spotify, la canción; si no, null */
    public static JSONObject deEnlace(String q) throws JSONException {
        Matcher m = ENLACE.matcher(q == null ? "" : q);
        if (!m.find()) return null;
        String id = m.group(1), t = "Canción de Spotify", c = "";
        try { JSONObject o = new JSONObject(bajar(OEMBED + url("https://open.spotify.com/track/" + id))); if (!o.optString("title").isEmpty()) t = o.optString("title"); c = o.optString("thumbnail_url"); } catch (Exception ignored) { }
        return new JSONObject().put("t", t).put("a", "").put("al", "").put("c", c).put("d", 0).put("u", "spotify:track:" + id);
    }

    private static String url(String s) throws Exception { return URLEncoder.encode(s, "UTF-8"); }

    private static String bajar(String dir) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(dir).openConnection();
        try {
            c.setConnectTimeout(4000);
            c.setReadTimeout(6000);
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("User-Agent", "BoliranaLaNegra/3 (+https://github.com/BoliViota/bolirana-lanegra)");
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) { return texto(in); }
        } finally { c.disconnect(); }
    }

    private static String texto(InputStream in) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] t = new byte[8192];
        for (int n; (n = in.read(t)) > 0; ) b.write(t, 0, n);
        return new String(b.toByteArray(), StandardCharsets.UTF_8);
    }
}
