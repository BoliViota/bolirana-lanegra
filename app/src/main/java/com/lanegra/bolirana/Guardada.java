package com.lanegra.bolirana;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * La música guardada en la máquina: suena sin internet. La baja DMusic (DescargasMusica) y queda en la carpeta
 * Music_Offline de la app, con su carátula aparte. Canción guardada:
 * {id, t, a, al, d, f: archivo, k: clave (título|artista sin tildes), cara: tiene carátula, en: cuándo, via, kb: bytes}
 */
public class Guardada {
    public static final String CARPETA = "Music_Offline";
    private static final int MAX = 5000;

    private final File dir, dirCaras, indice;
    private volatile Runnable alCambiar;
    private static final java.util.Map<String, Guardada> ABIERTAS = new java.util.HashMap<>();

    /** Una sola por carpeta en todo el proceso: si la pantalla del juego se reinicia, sigue la misma (y sus descargas) */
    public static synchronized Guardada abrir(File base, Runnable alCambiar) {
        Guardada g = ABIERTAS.get(base.getAbsolutePath());
        if (g == null) { g = new Guardada(base, alCambiar); ABIERTAS.put(base.getAbsolutePath(), g); }
        else g.alCambiar = alCambiar;
        return g;
    }
    private JSONArray canciones = new JSONArray();
    private int version = 1, serie;

    public Guardada(File base, Runnable alCambiar) {
        File m = new File(base, "musica");
        dir = new File(m, CARPETA);
        dirCaras = new File(m, "caras");
        indice = new File(m, "guardada.json");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        //noinspection ResultOfMethodCallIgnored
        dirCaras.mkdirs();
        this.alCambiar = alCambiar;
        try (InputStream in = new FileInputStream(indice)) {
            JSONObject o = new JSONObject(new String(todo(in), StandardCharsets.UTF_8));
            if (o.optJSONArray("canciones") != null) canciones = o.getJSONArray("canciones");
        } catch (Exception ignored) { }
        // Si alguien borró archivos a mano, salen de la lista
        JSONArray n = new JSONArray();
        for (int i = 0; i < canciones.length(); i++) { JSONObject c = canciones.optJSONObject(i); if (c != null && new File(dir, c.optString("f")).isFile()) n.put(c); }
        if (n.length() != canciones.length()) { canciones = n; guardar(); }
    }

    public File carpeta() { return dir; }

    public synchronized int version() { return version; }

    public synchronized int cuantas() { return canciones.length(); }

    /** Clave para saber si dos canciones son la misma: título y artista sin tildes, signos ni paréntesis */
    public static String clave(String t, String a) { return Rocola.simple(t) + "|" + Rocola.simple(a); }

    /** La lista para el celular. Las carátulas se piden aparte (/api/musica/cara?id=) */
    public synchronized JSONObject datos() throws JSONException {
        JSONArray l = new JSONArray();
        long usa = 0;
        for (int i = canciones.length() - 1; i >= 0; i--) {   // lo último guardado, primero
            JSONObject c = canciones.getJSONObject(i);
            usa += c.optLong("kb");
            JSONObject x = new JSONObject().put("b", c.optString("id")).put("t", c.optString("t")).put("a", c.optString("a"))
                    .put("al", c.optString("al")).put("d", c.optInt("d"));
            if (c.optBoolean("cara")) x.put("c", "/api/musica/cara?id=" + c.optString("id"));
            l.put(x);
        }
        return new JSONObject().put("canciones", l).put("version", version).put("usa", usa).put("libre", dir.getUsableSpace());
    }

    /** La canción guardada que corresponde a c (por su id "b" o por título y artista), o null */
    public synchronized JSONObject buscar(JSONObject c) {
        if (c == null) return null;
        String id = c.optString("b"), k = clave(c.optString("t"), c.optString("a"));
        for (int i = 0; i < canciones.length(); i++) {
            JSONObject x = canciones.optJSONObject(i);
            if (x == null) continue;
            if (!id.isEmpty() ? id.equals(x.optString("id")) : k.equals(x.optString("k"))) return x;
        }
        // Mismo título y el artista viene vacío en uno de los dos
        if (id.isEmpty()) for (int i = 0; i < canciones.length(); i++) {
            JSONObject x = canciones.optJSONObject(i);
            String[] p = x == null ? null : x.optString("k").split("\\|", -1), q = k.split("\\|", -1);
            if (p != null && p.length == 2 && p[0].equals(q[0]) && (p[1].isEmpty() || q[1].isEmpty())) return x;
        }
        return null;
    }

    public File archivo(JSONObject g) { return new File(dir, g.optString("f")); }

    /** Nombre de archivo libre en la carpeta: "Artista - Título.mp3", "Artista - Título (2).mp3"… */
    public synchronized File nombreLibre(String t, String a) {
        String b = limpio(!a.trim().isEmpty() && !Rocola.simple(t).contains(Rocola.simple(a)) ? a.trim() + " - " + t.trim() : t.trim());
        File f = new File(dir, b + ".mp3");
        for (int n = 2; f.exists() || new File(f.getPath() + ".part").exists(); n++) f = new File(dir, b + " (" + n + ").mp3");
        return f;
    }

    static String limpio(String s) {
        s = (s == null ? "" : s).replaceAll("[<>:\"/\\\\|?*\\x00-\\x1f]", "_").replaceAll("\\s+", " ").trim();
        if (s.length() > 150) s = s.substring(0, 150).trim();
        return s.isEmpty() ? "audio" : s;
    }

    /** Agrega un archivo que ya está en la carpeta. c: {t, a, al, d}. Devuelve la canción guardada */
    public JSONObject agregar(File f, JSONObject c, byte[] cara, String via) throws JSONException {
        JSONObject g;
        synchronized (this) {
            if (canciones.length() >= MAX) throw new JSONException("Ya hay " + MAX + " canciones guardadas");
            String id = "g" + Long.toString(System.currentTimeMillis(), 36) + Integer.toString(++serie, 36);
            g = new JSONObject().put("id", id).put("t", c.optString("t")).put("a", c.optString("a")).put("al", c.optString("al"))
                    .put("d", Math.max(0, c.optInt("d"))).put("f", f.getName()).put("k", clave(c.optString("t"), c.optString("a")))
                    .put("en", System.currentTimeMillis()).put("via", via == null ? "" : via).put("kb", f.length());
            if (cara != null && cara.length > 0 && escribirArchivo(new File(dirCaras, id + ".jpg"), cara)) g.put("cara", true);
            canciones.put(g);
            guardar();
            version++;
        }
        { Runnable a = alCambiar; if (a != null) a.run(); }
        return g;
    }

    public boolean borrar(String id) {
        synchronized (this) {
            int i = indiceDe(id);
            if (i < 0) return false;
            JSONObject g = canciones.optJSONObject(i);
            //noinspection ResultOfMethodCallIgnored
            new File(dir, g.optString("f")).delete();
            //noinspection ResultOfMethodCallIgnored
            new File(dirCaras, id + ".jpg").delete();
            JSONArray n = new JSONArray();
            for (int k = 0; k < canciones.length(); k++) if (k != i) n.put(canciones.opt(k));
            canciones = n;
            guardar();
            version++;
        }
        { Runnable a = alCambiar; if (a != null) a.run(); }
        return true;
    }

    /** La carátula en JPG, o null */
    public byte[] cara(String id) {
        if (id == null || !id.matches("[a-z0-9]{2,40}")) return null;
        File f = new File(dirCaras, id + ".jpg");
        if (!f.isFile()) return null;
        try (InputStream in = new FileInputStream(f)) { return todo(in); } catch (Exception e) { return null; }
    }

    /** Órdenes del celular: {op: "borrar", id} */
    public JSONObject accion(JSONObject o) throws JSONException {
        if ("borrar".equals(o.optString("op"))) {
            if (!borrar(o.optString("id"))) return new JSONObject().put("ok", false).put("error", "Esa canción ya no está");
            return datos().put("ok", true);
        }
        return new JSONObject().put("ok", false).put("error", "No se reconoce la orden");
    }

    private int indiceDe(String id) {
        for (int i = 0; i < canciones.length(); i++) { JSONObject x = canciones.optJSONObject(i); if (x != null && x.optString("id").equals(id)) return i; }
        return -1;
    }

    private boolean guardar() {
        try { return escribirArchivo(indice, new JSONObject().put("canciones", canciones).toString().getBytes(StandardCharsets.UTF_8)); }
        catch (JSONException e) { return false; }
    }

    static boolean escribirArchivo(File f, byte[] b) {
        File tmp = new File(f.getPath() + ".tmp");
        try {
            try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(b); }
            if (!tmp.renameTo(f)) { try (FileOutputStream o = new FileOutputStream(f)) { o.write(b); } //noinspection ResultOfMethodCallIgnored
                tmp.delete(); }
            return true;
        } catch (Exception e) { return false; }
    }

    static byte[] todo(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] t = new byte[8192];
        for (int n; (n = in.read(t)) > 0; ) b.write(t, 0, n);
        return b.toByteArray();
    }
}
