package com.lanegra.bolirana;

import android.content.Context;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/**
 * Servidor de la máquina. La misma API se sirve por WiFi (HTTP, puerto 8080) y por Bluetooth (ServidorBT).
 *   /juego/ /panel/ /comun/ /img/ /fuentes/   archivos de la app
 *   /sonidos/biblioteca/...                    biblioteca de sonidos preestablecida (APK de la máquina)
 *   /media/...                                 fotos y nombres grabados
 *   /media/paquetes/<id>/...                   paquetes de sonidos personalizados
 *   /api/...                                   configuración, comandos, estado, teclas, créditos, liga
 *   /api/musica/...                            rocola, música guardada (sin internet) y descargas de DMusic
 */
public class Servidor {

    public static final int PUERTO = 8080;
    private static final String TAG = "BoliranaServidor";
    private static final int MAX_SUBIDA = 40 * 1024 * 1024;

    public interface Oyente {
        void accionMaquina(String accion, JSONObject datos);
        String nombreBluetooth();
        /** La canción que suena detrás en la máquina, o null si este aparato no la sigue */
        default String musica() { return null; }
        default boolean musicaSuena() { return false; }
    }

    /** Respuesta completa (se usa por Bluetooth y para la API). */
    public static class Respuesta {
        public int estado = 200;
        public String tipo = "application/json; charset=utf-8";
        public byte[] cuerpo = new byte[0];
        Respuesta(int e, String t, byte[] c) { estado = e; tipo = t; cuerpo = c; }
        static Respuesta json(String s) { return new Respuesta(200, "application/json; charset=utf-8", s.getBytes(StandardCharsets.UTF_8)); }
        static Respuesta json(int e, String s) { return new Respuesta(e, "application/json; charset=utf-8", s.getBytes(StandardCharsets.UTF_8)); }
    }

    private final Context ctx;
    private final File dirMedia;
    private final File dirPaquetes;
    private final File archivoConfig;
    private final Oyente oyente;
    /** Cola y playlists de música */
    public final Rocola rocola;
    /** La música guardada en la máquina (suena sin internet) */
    public final Guardada guardada;
    /** DMusic: baja las canciones a la máquina. Solo existe en la máquina (no en el modo demostración del celular) */
    public volatile DescargasMusica descargas;
    private ServerSocket socket;
    private ExecutorService pool;
    private volatile boolean activo;
    /** Modo demostración del celular: solo atiende a este mismo aparato y guarda sus datos aparte */
    private final boolean soloLocal;

    private final Object candado = new Object();
    private final List<String> comandos = new ArrayList<>();
    private int baseComandos = 0;
    private volatile String estado = "{}";
    private int estadoN = 0;
    /** Sube cada vez que cambian los datos (configuración, fotos, sonidos): los celulares conectados los vuelven a leer */
    private int datosN = 0;
    private volatile String ultimaTecla = "{\"tecla\":\"\",\"n\":0}";
    private int contadorTeclas = 0;

    public Servidor(Context ctx, Oyente oyente) { this(ctx, oyente, false); }

    public Servidor(Context ctx, Oyente oyente, boolean soloLocal) {
        this.ctx = ctx.getApplicationContext();
        this.oyente = oyente;
        this.soloLocal = soloLocal;
        File base = this.ctx.getExternalFilesDir(null);
        if (base == null) base = this.ctx.getFilesDir();
        if (soloLocal) base = new File(base, "demostracion");
        //noinspection ResultOfMethodCallIgnored
        base.mkdirs();
        dirMedia = new File(base, "media");
        //noinspection ResultOfMethodCallIgnored
        dirMedia.mkdirs();
        dirPaquetes = new File(dirMedia, "paquetes");
        //noinspection ResultOfMethodCallIgnored
        dirPaquetes.mkdirs();
        archivoConfig = new File(base, "config.json");
        rocola = new Rocola(new File(base, "rocola.json"), this::avisarCambio);
        guardada = Guardada.abrir(base, this::avisarCambio);
    }

    // ------------------------------------------------------------------ ciclo de vida

    public void iniciar() {
        if (activo) return;
        activo = true;
        // Cada celular conectado ocupa uno esperando novedades: con pocos, los sonidos y las fotos hacían fila
        pool = Executors.newFixedThreadPool(40);
        final java.util.concurrent.ExecutorService suyo = pool;
        Thread t = new Thread(() -> {
            // Pase lo que pase con la red, el servidor se vuelve a levantar solo: sin él la pantalla se queda sin datos
            while (activo && !suyo.isShutdown()) {
                ServerSocket oye = null;
                try {
                    oye = new ServerSocket();
                    oye.setReuseAddress(true);
                    oye.bind(soloLocal ? new InetSocketAddress(InetAddress.getLoopbackAddress(), PUERTO) : new InetSocketAddress(PUERTO));
                    socket = oye;
                    if (!activo) { oye.close(); return; }
                    while (activo) {
                        Socket s = oye.accept();
                        try { suyo.execute(() -> atender(s)); }
                        catch (java.util.concurrent.RejectedExecutionException e) { s.close(); }
                    }
                } catch (IOException e) {
                    if (activo) Log.e(TAG, "Servidor: se vuelve a levantar", e);
                }
                try { if (oye != null) oye.close(); } catch (IOException ignored) { }
                if (activo) try { Thread.sleep(500); } catch (InterruptedException e) { return; }
            }
        }, "servidor-http");
        t.setDaemon(true);
        t.start();
    }

    public void detener() {
        activo = false;
        try { if (socket != null) socket.close(); } catch (IOException ignored) { }
        if (pool != null) pool.shutdownNow();
    }

    public void registrarTecla(String nombre) {
        synchronized (candado) {
            contadorTeclas++;
            try {
                JSONObject o = new JSONObject();
                o.put("tecla", nombre);
                o.put("n", contadorTeclas);
                ultimaTecla = o.toString();
            } catch (Exception ignored) { }
        }
    }

    // ------------------------------------------------------------------ HTTP

    private static class Peticion {
        String metodo, ruta;
        Map<String, String> query = new HashMap<>();
        Map<String, String> cabeceras = new HashMap<>();
        byte[] cuerpo = new byte[0];
    }

    private void atender(Socket s) {
        try (Socket sock = s) {
            sock.setSoTimeout(30000);
            InputStream in = new BufferedInputStream(sock.getInputStream());
            OutputStream out = sock.getOutputStream();
            Peticion p = leer(in);
            if (p == null) return;
            if ("OPTIONS".equals(p.metodo)) { escribir(out, new Respuesta(204, "text/plain", new byte[0]), null); return; }
            if (p.ruta.startsWith("/media/")) { mediaConRango(p, out, p.ruta.substring(7)); return; }
            // Lo que pasa en la partida solo lo dice la pantalla de la máquina: si alguien abre el juego en otro aparato, no lo cambia
            if ("POST".equals(p.metodo) && p.ruta.equals("/api/estado") && !sock.getInetAddress().isLoopbackAddress()) { escribir(out, Respuesta.json(403, "{\"ok\":false}"), null); return; }
            Respuesta r = procesar(p.metodo, p.ruta, p.query, p.cuerpo);
            String rango = p.cabeceras.get("range");
            if (rango != null && r.estado == 200 && !p.ruta.startsWith("/api/")) escribirRango(out, r, rango);
            else escribir(out, r, p.ruta.startsWith("/api/") ? null : "Accept-Ranges: bytes\r\n");
        } catch (Exception e) {
            Log.w(TAG, "Error atendiendo: " + e);
        }
    }

    private Peticion leer(InputStream in) throws IOException {
        String linea = leerLinea(in);
        if (linea == null || linea.isEmpty()) return null;
        String[] partes = linea.split(" ");
        if (partes.length < 2) return null;
        Peticion p = new Peticion();
        p.metodo = partes[0].toUpperCase(Locale.ROOT);
        separarRuta(partes[1], p.query, r -> p.ruta = r);
        String h;
        while ((h = leerLinea(in)) != null && !h.isEmpty()) {
            int i = h.indexOf(':');
            if (i > 0) p.cabeceras.put(h.substring(0, i).trim().toLowerCase(Locale.ROOT), h.substring(i + 1).trim());
        }
        String cl = p.cabeceras.get("content-length");
        if (cl != null) p.cuerpo = leerN(in, Integer.parseInt(cl.trim()));
        return p;
    }

    interface Destino { void poner(String r); }

    static void separarRuta(String url, Map<String, String> query, Destino ruta) {
        int q = url.indexOf('?');
        ruta.poner(decodificar(q >= 0 ? url.substring(0, q) : url));
        if (q >= 0) {
            for (String par : url.substring(q + 1).split("&")) {
                int i = par.indexOf('=');
                if (i > 0) query.put(decodificar(par.substring(0, i)), decodificar(par.substring(i + 1)));
                else if (!par.isEmpty()) query.put(decodificar(par), "");
            }
        }
    }

    static byte[] leerN(InputStream in, int n) throws IOException {
        if (n > MAX_SUBIDA) throw new IOException("Archivo muy grande");
        byte[] buf = new byte[n];
        int leidos = 0;
        while (leidos < n) {
            int r = in.read(buf, leidos, n - leidos);
            if (r < 0) throw new IOException("Conexión cortada");
            leidos += r;
        }
        return buf;
    }

    static String leerLinea(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) != -1) {
            if (c == '\n') break;
            if (c != '\r') b.write(c);
            if (b.size() > 65536) throw new IOException("Línea muy larga");
        }
        if (c == -1 && b.size() == 0) return null;
        return b.toString("UTF-8");
    }

    private static String decodificar(String s) {
        try { return URLDecoder.decode(s, "UTF-8"); } catch (Exception e) { return s; }
    }

    // ------------------------------------------------------------------ rutas (WiFi y Bluetooth)

    /** Procesa una petición y devuelve la respuesta completa. */
    public Respuesta procesar(String metodo, String ruta, Map<String, String> query, byte[] cuerpo) {
        try {
            if (ruta.equals("/") || ruta.equals("/panel")) return redirigir("/panel/");
            if (ruta.equals("/juego")) return redirigir("/juego/");
            if (ruta.startsWith("/api/")) return api(metodo, ruta.substring(5), query, cuerpo);
            if (ruta.startsWith("/media/")) return mediaCompleta(ruta.substring(7));
            // Todo lo demás son archivos de la app (assets/web). Sin lista de carpetas: una carpeta nueva no puede quedar por fuera
            return estatico(ruta);
        } catch (Exception e) {
            Log.e(TAG, "Error en " + ruta, e);
            return Respuesta.json(500, "{\"ok\":false,\"error\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}");
        }
    }

    /** Versión para Bluetooth: la ruta viene con su query. */
    public Respuesta procesarUrl(String metodo, String url, byte[] cuerpo) {
        Map<String, String> q = new HashMap<>();
        final String[] r = new String[1];
        separarRuta(url, q, x -> r[0] = x);
        return procesar(metodo, r[0], q, cuerpo);
    }

    private Respuesta redirigir(String a) {
        Respuesta r = new Respuesta(302, "text/plain", new byte[0]);
        r.tipo = "redir:" + a;
        return r;
    }

    private Respuesta api(String metodo, String r, Map<String, String> query, byte[] cuerpo) throws Exception {
        boolean post = "POST".equals(metodo);
        switch (r) {
            case "ping":
                return Respuesta.json("{\"app\":\"bolirana-lanegra\",\"version\":3}");
            case "info": {
                JSONObject o = new JSONObject();
                o.put("ip", Red.ipLocal());
                o.put("puerto", PUERTO);
                o.put("bt", oyente != null ? oyente.nombreBluetooth() : "");
                try {
                    android.content.pm.PackageInfo pk = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
                    o.put("version", pk.versionName);
                    o.put("versionCodigo", android.os.Build.VERSION.SDK_INT >= 28 ? pk.getLongVersionCode() : pk.versionCode);
                } catch (Exception ignored) { }
                return Respuesta.json(o.toString());
            }
            case "config": {
                if (post) {
                    JSONObject nuevo = new JSONObject(new String(cuerpo, StandardCharsets.UTF_8));
                    long rev = nuevo.optLong("_rev", 0);
                    nuevo.remove("_rev");
                    synchronized (candado) {
                        // Alguien más guardó después de que este aparato leyó: vuelve a leer y aplica lo suyo encima
                        if (rev != 0 && rev != revConfig) return Respuesta.json("{\"ok\":false,\"cambio\":true}");
                        JSONObject actual = leerConfig();
                        nuevo.put("media", actual.optJSONObject("media") != null ? actual.getJSONObject("media") : new JSONObject());
                        nuevo.put("contador", actual.optJSONObject("contador") != null ? actual.getJSONObject("contador") : new JSONObject("{\"creditos\":0,\"jugadas\":0}"));
                        if (!nuevo.has("liga") && actual.has("liga")) nuevo.put("liga", actual.get("liga"));
                        conservarDatosDeLaMaquina(actual, nuevo);
                        guardarConfig(nuevo);
                    }
                    encolar("{\"accion\":\"config\"}");
                    return Respuesta.json("{\"ok\":true}");
                }
                synchronized (candado) { return Respuesta.json(leerConfig().put("_rev", revConfig).toString()); }
            }
            case "contador": {
                JSONObject d = cuerpo.length > 0 ? new JSONObject(new String(cuerpo, StandardCharsets.UTF_8)) : new JSONObject();
                JSONObject c;
                synchronized (candado) {
                    JSONObject cfg = leerConfig();
                    c = cfg.optJSONObject("contador");
                    if (c == null) { c = new JSONObject(); c.put("creditos", 0); c.put("jugadas", 0); }
                    c.put("creditos", Math.max(0, c.optInt("creditos", 0) + d.optInt("delta", 0)));
                    if (d.optBoolean("jugada", false)) c.put("jugadas", c.optInt("jugadas", 0) + 1);
                    cfg.put("contador", c);
                    guardarConfig(cfg);
                }
                return Respuesta.json(c.toString());
            }
            case "records": {
                if (!post) return Respuesta.json(leerConfig().optJSONObject("records") != null ? leerConfig().getJSONObject("records").toString() : "{}");
                JSONObject d = new JSONObject(new String(cuerpo, StandardCharsets.UTF_8));
                String modo = d.optString("modo", "");
                if (!modo.matches("[a-z0-9_]{1,30}")) return Respuesta.json("{\"ok\":false}");
                synchronized (candado) {
                    JSONObject cfg = leerConfig();
                    JSONObject rec = cfg.optJSONObject("records");
                    if (rec == null) { rec = new JSONObject(); cfg.put("records", rec); }
                    JSONArray lista = d.optJSONArray("lista");
                    if (lista == null || lista.length() == 0) rec.remove(modo); else rec.put(modo, lista);
                    guardarConfig(cfg);
                }
                encolar("{\"accion\":\"config\"}");
                return Respuesta.json("{\"ok\":true}");
            }
            case "liga/ronda": {
                JSONObject ronda = new JSONObject(new String(cuerpo, StandardCharsets.UTF_8));
                int n;
                synchronized (candado) {
                    JSONObject cfg = leerConfig();
                    JSONObject liga = cfg.optJSONObject("liga");
                    if (liga == null) {
                        liga = new JSONObject("{\"nombre\":\"Liga familiar\",\"puntos\":[1000,800,600,400,400],\"rondas\":["
                                + "{\"n\":1,\"fecha\":\"17 dic\",\"resultados\":[\"Brian\",\"Abuela\",\"Nadya\",\"Juan\",\"Caro\"],\"pagaron\":9,\"aporte\":2000},"
                                + "{\"n\":2,\"fecha\":\"\",\"resultados\":[\"Nadya\",\"Erika\",\"Juan\",\"Brian\",\"Luisfer\"],\"pagaron\":8,\"aporte\":2000}],\"aporte\":2000}");
                        cfg.put("liga", liga);
                    }
                    JSONArray rondas = liga.optJSONArray("rondas");
                    if (rondas == null) { rondas = new JSONArray(); liga.put("rondas", rondas); }
                    String quitar = ronda.optString("quitar", ""), id = ronda.optString("id", "");
                    n = 0;
                    if (quitar.length() > 0) {
                        // Se deshizo la última jugada de una ronda ya guardada
                        JSONArray b = liga.optJSONArray("borradas"), quedan = new JSONArray();
                        if (b == null) { b = new JSONArray(); liga.put("borradas", b); }
                        b.put(quitar);
                        for (int i = 0; i < rondas.length(); i++) {
                            JSONObject ro = rondas.optJSONObject(i);
                            if (ro == null || quitar.equals(ro.optString("id", ""))) continue;
                            quedan.put(ro); ro.put("n", quedan.length());
                        }
                        liga.put("rondas", quedan);
                    } else {
                        // Si llega repetida (se reintentó porque se perdió la respuesta) no se suma dos veces
                        for (int i = 0; i < rondas.length() && id.length() > 0; i++) {
                            JSONObject ro = rondas.optJSONObject(i);
                            if (ro != null && id.equals(ro.optString("id", ""))) n = ro.optInt("n", i + 1);
                        }
                        if (n == 0) { n = rondas.length() + 1; ronda.put("n", n); rondas.put(ronda); }
                    }
                    guardarConfig(cfg);
                }
                encolar("{\"accion\":\"config\"}");
                return Respuesta.json("{\"ok\":true,\"n\":" + n + "}");
            }
            case "subir": {
                String slot = limpiar(query.get("slot"), "[a-z0-9_]{1,60}");
                String ext = limpiar(query.get("ext"), "[a-z0-9]{1,5}");
                String paq = limpiar(query.get("paquete"), "[a-z0-9]{1,24}");
                if (slot == null || ext == null || cuerpo.length == 0) return Respuesta.json(400, "{\"ok\":false,\"error\":\"datos inválidos\"}");
                String nombre = slot + "." + ext;
                synchronized (candado) {
                    if (paq != null) {
                        File dir = new File(dirPaquetes, paq);
                        JSONObject man = leerPaquete(paq);
                        if (man == null) return Respuesta.json(404, "{\"ok\":false,\"error\":\"paquete no existe\"}");
                        borrarSlot(dir, slot);
                        try (FileOutputStream f = new FileOutputStream(new File(dir, nombre))) { f.write(cuerpo); }
                        man.getJSONObject("sonidos").put(slot, nombre + "?v=" + System.currentTimeMillis());
                        guardarPaquete(paq, man);
                    } else {
                        borrarSlot(dirMedia, slot);
                        try (FileOutputStream f = new FileOutputStream(new File(dirMedia, nombre))) { f.write(cuerpo); }
                        JSONObject cfg = leerConfig();
                        JSONObject media = cfg.optJSONObject("media");
                        if (media == null) { media = new JSONObject(); cfg.put("media", media); }
                        media.put(slot, nombre + "?v=" + System.currentTimeMillis());
                        guardarConfig(cfg);
                    }
                }
                encolar("{\"accion\":\"config\"}");
                return Respuesta.json("{\"ok\":true,\"archivo\":\"" + nombre + "\"}");
            }
            case "borrar": {
                String slot = limpiar(query.get("slot"), "[a-z0-9_]{1,60}");
                String paq = limpiar(query.get("paquete"), "[a-z0-9]{1,24}");
                if (slot != null) {
                    synchronized (candado) {
                        if (paq != null) {
                            JSONObject man = leerPaquete(paq);
                            if (man != null) {
                                borrarSlot(new File(dirPaquetes, paq), slot);
                                man.getJSONObject("sonidos").remove(slot);
                                guardarPaquete(paq, man);
                            }
                        } else {
                            borrarSlot(dirMedia, slot);
                            JSONObject cfg = leerConfig();
                            JSONObject media = cfg.optJSONObject("media");
                            if (media != null) media.remove(slot);
                            guardarConfig(cfg);
                        }
                    }
                    encolar("{\"accion\":\"config\"}");
                }
                return Respuesta.json("{\"ok\":true}");
            }
            case "paquetes": {
                JSONArray lista = new JSONArray();
                synchronized (candado) {
                    File[] ds = dirPaquetes.listFiles();
                    if (ds != null) for (File d : ds) {
                        JSONObject man = leerPaquete(d.getName());
                        if (man != null) lista.put(man);
                    }
                }
                return Respuesta.json(lista.toString());
            }
            case "paquetes/crear": {
                JSONObject d = new JSONObject(new String(cuerpo, StandardCharsets.UTF_8));
                String id = "p" + Long.toString(System.currentTimeMillis(), 36);
                JSONObject man = new JSONObject();
                man.put("id", id);
                man.put("nombre", recortar(d.optString("nombre", "Mi paquete"), 40));
                man.put("creado", System.currentTimeMillis());
                man.put("sonidos", new JSONObject());
                synchronized (candado) {
                    //noinspection ResultOfMethodCallIgnored
                    new File(dirPaquetes, id).mkdirs();
                    guardarPaquete(id, man);
                }
                encolar("{\"accion\":\"config\"}");
                return Respuesta.json(man.toString());
            }
            case "paquetes/renombrar": {
                JSONObject d = new JSONObject(new String(cuerpo, StandardCharsets.UTF_8));
                String id = limpiar(d.optString("id"), "[a-z0-9]{1,24}");
                synchronized (candado) {
                    JSONObject man = id == null ? null : leerPaquete(id);
                    if (man == null) return Respuesta.json(404, "{\"ok\":false}");
                    man.put("nombre", recortar(d.optString("nombre", man.optString("nombre")), 40));
                    guardarPaquete(id, man);
                }
                encolar("{\"accion\":\"config\"}");
                return Respuesta.json("{\"ok\":true}");
            }
            case "paquetes/borrar": {
                String id = limpiar(query.get("id"), "[a-z0-9]{1,24}");
                if (id != null) synchronized (candado) { borrarCarpeta(new File(dirPaquetes, id)); }
                encolar("{\"accion\":\"config\"}");
                return Respuesta.json("{\"ok\":true}");
            }
            case "paquetes/exportar": {
                String id = limpiar(query.get("id"), "[a-z0-9]{1,24}");
                File dir = id == null ? null : new File(dirPaquetes, id);
                if (dir == null || !dir.isDirectory()) return Respuesta.json(404, "{\"ok\":false}");
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                synchronized (candado) {
                    try (ZipOutputStream z = new ZipOutputStream(b)) {
                        File[] fs = dir.listFiles();
                        if (fs != null) for (File f : fs) {
                            if (!f.isFile()) continue;
                            z.putNextEntry(new ZipEntry(f.getName()));
                            z.write(leerTodo(new FileInputStream(f)));
                            z.closeEntry();
                        }
                    }
                }
                return new Respuesta(200, "application/zip", b.toByteArray());
            }
            case "paquetes/importar": {
                // Archivo .blsonidos (zip con paquete.json + audios)
                JSONObject man = null;
                Map<String, byte[]> archivos = new HashMap<>();
                try (ZipInputStream z = new ZipInputStream(new java.io.ByteArrayInputStream(cuerpo))) {
                    ZipEntry e;
                    while ((e = z.getNextEntry()) != null) {
                        String n = e.getName();
                        int barra = n.lastIndexOf('/');
                        if (barra >= 0) n = n.substring(barra + 1);
                        if (e.isDirectory() || !n.matches("[A-Za-z0-9_.\\-]{1,80}")) continue;
                        ByteArrayOutputStream b = new ByteArrayOutputStream();
                        byte[] buf = new byte[16384];
                        int leido, total = 0;
                        while ((leido = z.read(buf)) > 0) { total += leido; if (total > MAX_SUBIDA) throw new IOException("archivo muy grande"); b.write(buf, 0, leido); }
                        if (n.equals("paquete.json")) man = new JSONObject(new String(b.toByteArray(), StandardCharsets.UTF_8));
                        else archivos.put(n, b.toByteArray());
                    }
                }
                if (man == null) return Respuesta.json(400, "{\"ok\":false,\"error\":\"No es un paquete de sonidos\"}");
                String id = limpiar(man.optString("id"), "[a-z0-9]{1,24}");
                if (id == null) id = "p" + Long.toString(System.currentTimeMillis(), 36);
                JSONObject sonidos = man.optJSONObject("sonidos");
                JSONObject limpio = new JSONObject();
                if (sonidos != null) {
                    java.util.Iterator<String> it = sonidos.keys();
                    while (it.hasNext()) {
                        String slot = it.next();
                        String arch = sonidos.optString(slot);
                        int q = arch.indexOf('?');
                        String base = q >= 0 ? arch.substring(0, q) : arch;
                        if (slot.matches("[a-z0-9_]{1,60}") && archivos.containsKey(base)) limpio.put(slot, base + "?v=" + System.currentTimeMillis());
                    }
                }
                man.put("id", id);
                man.put("nombre", recortar(man.optString("nombre", "Paquete importado"), 40));
                man.put("sonidos", limpio);
                synchronized (candado) {
                    File dir = new File(dirPaquetes, id);
                    borrarCarpeta(dir);
                    //noinspection ResultOfMethodCallIgnored
                    dir.mkdirs();
                    for (Map.Entry<String, byte[]> a : archivos.entrySet()) {
                        try (FileOutputStream f = new FileOutputStream(new File(dir, a.getKey()))) { f.write(a.getValue()); }
                    }
                    guardarPaquete(id, man);
                }
                encolar("{\"accion\":\"config\"}");
                return Respuesta.json(man.toString());
            }
            case "cmd": {
                JSONObject o = new JSONObject(new String(cuerpo, StandardCharsets.UTF_8));
                String accion = o.optString("accion");
                if (accion.equals("launcher") || accion.equals("salir") || accion.equals("redPropia") || accion.equals("actualizar") || accion.equals("buscarActualizacion") || accion.equals("bluetoothVisible") || accion.equals("musica")) {
                    if (oyente != null) oyente.accionMaquina(accion, o);
                } else {
                    encolar(o.toString());
                }
                return Respuesta.json("{\"ok\":true}");
            }
            case "cmds": {
                // Espera larga: si no hay comandos nuevos, la petición espera hasta que llegue uno (respuesta inmediata)
                int desde = -1;
                try { desde = Integer.parseInt(query.get("desde")); } catch (Exception ignored) { }
                long espera = 0;
                try { espera = Math.min(20000, Long.parseLong(query.get("esperar"))); } catch (Exception ignored) { }
                JSONObject res = new JSONObject();
                JSONArray arr = new JSONArray();
                synchronized (candado) {
                    long hasta = System.currentTimeMillis() + espera;
                    while (desde >= 0 && baseComandos + comandos.size() <= desde && espera > 0) {
                        long resta = hasta - System.currentTimeMillis();
                        if (resta <= 0) break;
                        try { candado.wait(resta); } catch (InterruptedException e) { break; }
                    }
                    int fin = baseComandos + comandos.size();
                    if (desde < 0 || desde > fin) desde = fin;
                    for (int i = Math.max(desde, baseComandos); i < fin; i++) arr.put(new JSONObject(comandos.get(i - baseComandos)));
                    res.put("n", fin);
                }
                res.put("cmds", arr);
                return Respuesta.json(res.toString());
            }
            case "estado": {
                if (post) {
                    synchronized (candado) { estado = new String(cuerpo, StandardCharsets.UTF_8); estadoN++; candado.notifyAll(); }
                    return Respuesta.json("{\"ok\":true}");
                }
                // Espera larga opcional: responde apenas cambia el estado de la partida
                int desde = -1;
                try { desde = Integer.parseInt(query.get("desde")); } catch (Exception ignored) { }
                long espera = 0;
                try { espera = Math.min(15000, Long.parseLong(query.get("esperar"))); } catch (Exception ignored) { }
                String e; int n;
                synchronized (candado) {
                    long hasta = System.currentTimeMillis() + espera;
                    while (desde >= 0 && estadoN <= desde && espera > 0) {
                        long resta = hasta - System.currentTimeMillis();
                        if (resta <= 0) break;
                        try { candado.wait(resta); } catch (InterruptedException ex) { break; }
                    }
                    e = estado; n = estadoN;
                }
                int dn; synchronized (candado) { dn = datosN; }
                try { JSONObject o = new JSONObject(e); o.put("_n", n); o.put("_datos", dn); o.put("_v", version()); String mu = oyente == null ? null : oyente.musica(); if (mu != null) { o.put("musica", new JSONObject(mu)); o.put("rocola", rocola.version()); o.put("guardada", guardada.version()); DescargasMusica dm = descargas; if (dm != null) o.put("descargas", dm.version()); } return Respuesta.json(o.toString()); }
                catch (Exception ex) { return Respuesta.json("{\"_n\":" + n + ",\"_datos\":" + dn + "}"); }
            }
            // La misma búsqueda, revisada en el Spotify de la máquina: cuáles están allá y cuáles no
            case "musica/enspotify": return Respuesta.json(Musica.enSpotify(query.get("q"), rocola.buscar(query.get("q"))).toString());
            case "musica/buscar": return Respuesta.json(CodigoSpotify.marcar(rocola.buscar(query.get("q"))).toString());
            // Música guardada en la máquina: la lista, borrar y las carátulas
            case "musica/guardada":
                if (post) return Respuesta.json(guardada.accion(new JSONObject(new String(cuerpo, StandardCharsets.UTF_8))).toString());
                return Respuesta.json(guardada.datos().toString());
            case "musica/cara": {
                byte[] img = guardada.cara(query.get("id"));
                return img == null ? new Respuesta(404, "text/plain", new byte[0]) : new Respuesta(200, "image/jpeg", img);
            }
            // DMusic: bajar canciones (una o una playlist entera) y ver cómo van
            case "musica/bajar": {
                DescargasMusica dm = descargas;
                if (dm == null) return Respuesta.json("{\"ok\":false,\"error\":\"Esta máquina no puede bajar música\"}");
                if (!post) return Respuesta.json(405, "{\"ok\":false}");
                return Respuesta.json(dm.bajar(new JSONObject(new String(cuerpo, StandardCharsets.UTF_8))).toString());
            }
            case "musica/descargas": {
                DescargasMusica dm = descargas;
                if (dm == null) return Respuesta.json("{\"trabajos\":[],\"version\":0}");
                if (post) return Respuesta.json(dm.accion(new JSONObject(new String(cuerpo, StandardCharsets.UTF_8))).toString());
                return Respuesta.json(dm.datos().toString());
            }
            // Registro de lo que pasó al poner canciones (para revisar cuando una no suena)
            case "musica/diag":
                return Respuesta.json("{\"registro\":" + Musica.registro() + "}");
            case "musica/datos":
                if (post) {
                    JSONObject rs = rocola.accion(new JSONObject(new String(cuerpo, StandardCharsets.UTF_8)), oyente != null && oyente.musicaSuena());
                    if (oyente != null) oyente.accionMaquina("musicaCola", rs);
                    return Respuesta.json(rs.toString());
                }
                return Respuesta.json(rocola.datos().toString());
            case "tecla":
                if (post) {
                    JSONObject t = new JSONObject(new String(cuerpo, StandardCharsets.UTF_8));
                    registrarTecla(t.optString("tecla"));
                }
                return Respuesta.json(ultimaTecla);
            default:
                return Respuesta.json(404, "{\"ok\":false}");
        }
    }

    /** Cambió la canción: los celulares que esperan novedades la reciben ya */
    public void avisarCambio() { synchronized (candado) { estadoN++; candado.notifyAll(); } }

    private String version;
    private String version() {
        if (version == null) try { version = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionName; } catch (Exception e) { version = ""; }
        return version;
    }

    private void encolar(String json) {
        synchronized (candado) {
            comandos.add(json);
            while (comandos.size() > 200) { comandos.remove(0); baseComandos++; }
            candado.notifyAll();
        }
    }

    private static String limpiar(String v, String patron) {
        if (v == null) return null;
        v = v.toLowerCase(Locale.ROOT);
        return v.matches(patron) ? v : null;
    }

    private static void borrarSlot(File dir, String slot) {
        File[] fs = dir.listFiles();
        if (fs == null) return;
        for (File f : fs) {
            if (f.getName().startsWith(slot + ".")) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
            }
        }
    }

    private static void borrarCarpeta(File dir) {
        File[] fs = dir.listFiles();
        if (fs != null) for (File f : fs) {
            if (f.isDirectory()) borrarCarpeta(f);
            //noinspection ResultOfMethodCallIgnored
            f.delete();
        }
        //noinspection ResultOfMethodCallIgnored
        dir.delete();
    }

    private static String recortar(String s, int n) {
        s = s == null ? "" : s.trim();
        return s.length() > n ? s.substring(0, n) : s;
    }

    private JSONObject leerPaquete(String id) {
        try {
            File f = new File(new File(dirPaquetes, id), "paquete.json");
            if (!f.exists()) return null;
            JSONObject o = new JSONObject(new String(leerTodo(new FileInputStream(f)), StandardCharsets.UTF_8));
            if (o.optJSONObject("sonidos") == null) o.put("sonidos", new JSONObject());
            o.put("id", id);
            return o;
        } catch (Exception e) {
            return null;
        }
    }

    private void guardarPaquete(String id, JSONObject man) throws IOException {
        File dir = new File(dirPaquetes, id);
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        try (FileOutputStream f = new FileOutputStream(new File(dir, "paquete.json"))) {
            f.write(man.toString().getBytes(StandardCharsets.UTF_8));
        }
        avisarCambioDatos();
    }

    /**
     * La máquina también escribe en la configuración (rondas de la liga y récords). Si el celular guarda una copia
     * que todavía no las tenía, se conservan: los récords siempre, y las rondas nuevas salvo que el celular las borrara.
     */
    private void conservarDatosDeLaMaquina(JSONObject actual, JSONObject nuevo) throws org.json.JSONException {
        if (!nuevo.has("records") && actual.has("records")) nuevo.put("records", actual.get("records"));
        // La clave y la voz natural las pone el celular: una copia vieja que no las traía no las borra
        JSONObject aa = actual.optJSONObject("ajustes"), an = nuevo.optJSONObject("ajustes");
        if (aa != null && an != null) for (String k : new String[]{"vozClave", "vozId", "vozNombre"}) {
            if (!an.has(k) && aa.has(k)) an.put(k, aa.get(k));
        }
        JSONObject la = actual.optJSONObject("liga"), ln = nuevo.optJSONObject("liga");
        if (la == null || ln == null) return;
        // v sube al terminar, reabrir o borrar una liga: una copia de antes de eso no puede deshacerlo
        if (ln.optInt("v", 0) < la.optInt("v", 0)) { nuevo.put("liga", la); return; }
        JSONArray ra = la.optJSONArray("rondas"), rn = ln.optJSONArray("rondas");
        if (ra == null) return;
        if (rn == null) { rn = new JSONArray(); ln.put("rondas", rn); }
        // Las borradas se recuerdan: un celular con una copia vieja no las devuelve
        java.util.LinkedHashSet<String> quitadas = new java.util.LinkedHashSet<>();
        for (JSONArray b : new JSONArray[]{la.optJSONArray("borradas"), ln.optJSONArray("borradas")}) {
            if (b != null) for (int i = 0; i < b.length(); i++) quitadas.add(b.optString(i));
        }
        if (!quitadas.isEmpty()) ln.put("borradas", new JSONArray(quitadas));
        boolean agrego = false;
        JSONArray limpias = new JSONArray();
        for (int i = 0; i < rn.length(); i++) {
            JSONObject r = rn.optJSONObject(i);
            if (r != null && quitadas.contains(r.optString("id", " "))) { agrego = true; continue; }
            limpias.put(rn.get(i));
        }
        rn = limpias; ln.put("rondas", rn);
        java.util.Set<String> conocidas = new java.util.HashSet<>(quitadas);
        // Las rondas de las ligas ya terminadas no vuelven a la liga en curso
        JSONArray ter = ln.optJSONArray("terminadas");
        for (int t = 0; ter != null && t < ter.length(); t++) {
            JSONArray rt = ter.optJSONObject(t) == null ? null : ter.optJSONObject(t).optJSONArray("rondas");
            for (int i = 0; rt != null && i < rt.length(); i++) if (rt.optJSONObject(i) != null) conocidas.add(rt.optJSONObject(i).optString("id", ""));
        }
        for (int i = 0; i < rn.length(); i++) { JSONObject r = rn.optJSONObject(i); if (r != null && r.optString("id", "").length() > 0) conocidas.add(r.optString("id")); }
        for (int i = 0; i < ra.length(); i++) {
            JSONObject r = ra.optJSONObject(i);
            if (r == null) continue;
            String id = r.optString("id", "");
            if (id.length() > 0 && !conocidas.contains(id)) { rn.put(r); agrego = true; }
        }
        if (agrego) for (int i = 0; i < rn.length(); i++) { JSONObject r = rn.optJSONObject(i); if (r != null) r.put("n", i + 1); }
    }

    private JSONObject leerConfig() {
        JSONObject o = leerArchivo(archivoConfig);
        if (o != null) return o;
        // Se apagó de golpe mientras guardaba: se usa la copia anterior, no se pierden jugadores ni la liga
        o = leerArchivo(new File(archivoConfig.getPath() + ".bak"));
        return o != null ? o : new JSONObject();
    }

    private static JSONObject leerArchivo(File f) {
        if (!f.exists() || f.length() == 0) return null;
        try (FileInputStream in = new FileInputStream(f)) { return new JSONObject(new String(leerTodo(in), StandardCharsets.UTF_8)); }
        catch (Exception e) { Log.w(TAG, "Archivo dañado: " + f.getName(), e); return null; }
    }

    private void avisarCambioDatos() { synchronized (candado) { datosN++; estadoN++; candado.notifyAll(); } }

    /** Sube con cada guardada, para saber si dos aparatos guardan al tiempo */
    private long revConfig = System.currentTimeMillis();

    private void guardarConfig(JSONObject o) throws IOException {
        revConfig++;
        o.remove("_rev");
        File tmp = new File(archivoConfig.getPath() + ".tmp"), copia = new File(archivoConfig.getPath() + ".bak");
        try (FileOutputStream f = new FileOutputStream(tmp)) { f.write(o.toString().getBytes(StandardCharsets.UTF_8)); f.flush(); f.getFD().sync(); }
        // La versión anterior queda de copia. Si está dañada no se copia, para no perder la buena
        if (leerArchivo(archivoConfig) != null && !archivoConfig.renameTo(copia)) Log.w(TAG, "Sin copia de la configuración");
        if (!tmp.renameTo(archivoConfig)) {
            try (FileOutputStream f = new FileOutputStream(archivoConfig)) { f.write(o.toString().getBytes(StandardCharsets.UTF_8)); }
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
        }
        avisarCambioDatos();
    }

    // ------------------------------------------------------------------ archivos

    private File archivoMedia(String nombre) {
        int q = nombre.indexOf('?');
        if (q >= 0) nombre = nombre.substring(0, q);
        if (nombre.matches("paquetes/[a-z0-9]{1,24}/[A-Za-z0-9_.\\-]{1,80}") && !nombre.contains("..")) {
            File f = new File(dirMedia, nombre);
            return f.isFile() ? f : null;
        }
        if (!nombre.matches("[A-Za-z0-9_.\\-]{1,80}")) return null;
        File f = new File(dirMedia, nombre);
        return f.isFile() ? f : null;
    }

    private Respuesta mediaCompleta(String nombre) throws IOException {
        File f = archivoMedia(nombre);
        if (f == null) return new Respuesta(404, "text/plain", new byte[0]);
        return new Respuesta(200, mime(nombre), leerTodo(new FileInputStream(f)));
    }

    /** HTTP con soporte de rangos (para que audio y video se puedan adelantar). */
    private void mediaConRango(Peticion p, OutputStream out, String nombre) throws IOException {
        File f = archivoMedia(nombre);
        if (f == null) { escribir(out, new Respuesta(404, "text/plain", new byte[0]), null); return; }
        long largo = f.length(), ini = 0, fin = largo - 1;
        boolean parcial = false;
        String rango = p.cabeceras.get("range");
        if (rango != null && rango.startsWith("bytes=")) {
            try {
                String[] r = rango.substring(6).split("-", -1);
                if (!r[0].isEmpty()) ini = Long.parseLong(r[0]);
                if (r.length > 1 && !r[1].isEmpty()) fin = Long.parseLong(r[1]);
                if (r[0].isEmpty() && r.length > 1) { ini = largo - Long.parseLong(r[1]); fin = largo - 1; }
                if (fin >= largo) fin = largo - 1;
                if (ini < 0) ini = 0;
                parcial = true;
            } catch (Exception e) { ini = 0; fin = largo - 1; }
        }
        if (parcial && (ini >= largo || ini > fin)) {
            out.write(("HTTP/1.1 416 Range Not Satisfiable\r\nContent-Range: bytes */" + largo + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            out.flush();
            return;
        }
        long n = Math.max(0, fin - ini + 1);
        StringBuilder h = new StringBuilder();
        h.append(parcial ? "HTTP/1.1 206 Partial Content\r\n" : "HTTP/1.1 200 OK\r\n");
        h.append("Content-Type: ").append(mime(nombre)).append("\r\n");
        h.append("Content-Length: ").append(n).append("\r\n");
        h.append("Accept-Ranges: bytes\r\n");
        if (parcial) h.append("Content-Range: bytes ").append(ini).append('-').append(fin).append('/').append(largo).append("\r\n");
        // La foto cambia de dirección (?v=) cuando se reemplaza: se puede guardar sin riesgo de ver la vieja
        boolean fija = p.query.containsKey("v") && mime(nombre).startsWith("image/");
        h.append(fija ? "Cache-Control: max-age=604800\r\n" : "Cache-Control: no-cache\r\n").append("Access-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n");
        out.write(h.toString().getBytes(StandardCharsets.UTF_8));
        if (!"HEAD".equals(p.metodo)) {
            try (RandomAccessFile raf = new RandomAccessFile(f, "r")) {
                raf.seek(ini);
                byte[] buf = new byte[32768];
                long resta = n;
                while (resta > 0) {
                    int r = raf.read(buf, 0, (int) Math.min(buf.length, resta));
                    if (r < 0) break;
                    out.write(buf, 0, r);
                    resta -= r;
                }
            }
        }
        out.flush();
    }

    private Respuesta estatico(String ruta) {
        if (ruta.contains("..")) return new Respuesta(400, "text/plain", new byte[0]);
        if (ruta.endsWith("/")) ruta += "index.html";
        try (InputStream in = ctx.getAssets().open("web" + ruta)) {
            return new Respuesta(200, mime(ruta), leerTodo(in));
        } catch (IOException e) {
            return new Respuesta(404, "text/plain", ("No encontrado: " + ruta).getBytes(StandardCharsets.UTF_8));
        }
    }

    static byte[] leerTodo(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int r;
            while ((r = i.read(buf)) > 0) b.write(buf, 0, r);
            return b.toByteArray();
        }
    }

    static String mime(String n) {
        n = n.toLowerCase(Locale.ROOT);
        int q = n.indexOf('?');
        if (q >= 0) n = n.substring(0, q);
        if (n.endsWith(".html")) return "text/html; charset=utf-8";
        if (n.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (n.endsWith(".css")) return "text/css; charset=utf-8";
        if (n.endsWith(".json")) return "application/json; charset=utf-8";
        if (n.endsWith(".webmanifest")) return "application/manifest+json; charset=utf-8";
        if (n.endsWith(".svg")) return "image/svg+xml";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".webp")) return "image/webp";
        if (n.endsWith(".gif")) return "image/gif";
        if (n.endsWith(".woff2")) return "font/woff2";
        if (n.endsWith(".mp3")) return "audio/mpeg";
        if (n.endsWith(".m4a") || n.endsWith(".aac")) return "audio/mp4";
        if (n.endsWith(".mp4")) return "video/mp4";
        if (n.endsWith(".ogg") || n.endsWith(".oga") || n.endsWith(".opus")) return "audio/ogg";
        if (n.endsWith(".wav")) return "audio/wav";
        if (n.endsWith(".webm")) return "video/webm";
        if (n.endsWith(".3gp")) return "video/3gpp";
        return "application/octet-stream";
    }

    // ------------------------------------------------------------------ respuesta HTTP

    /** Audio y video por partes: el iPhone no los reproduce si no recibe exactamente la parte que pidió (206) */
    private static void escribirRango(OutputStream out, Respuesta r, String rango) throws IOException {
        int largo = r.cuerpo.length, ini = 0, fin = largo - 1;
        try {
            String[] x = rango.trim().substring(6).split(",")[0].split("-", -1);
            if (x[0].isEmpty()) ini = Math.max(0, largo - Integer.parseInt(x[1].trim()));
            else {
                ini = Integer.parseInt(x[0].trim());
                if (x.length > 1 && !x[1].trim().isEmpty()) fin = (int) Math.min(fin, Long.parseLong(x[1].trim()));
            }
        } catch (Exception e) { escribir(out, r, null); return; }
        StringBuilder h = new StringBuilder();
        if (ini >= largo || ini > fin) {
            h.append("HTTP/1.1 416 Range Not Satisfiable\r\nContent-Range: bytes */").append(largo).append("\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
            out.write(h.toString().getBytes(StandardCharsets.UTF_8));
            out.flush();
            return;
        }
        h.append("HTTP/1.1 206 Partial Content\r\nContent-Type: ").append(r.tipo).append("\r\nContent-Length: ").append(fin - ini + 1)
                .append("\r\nContent-Range: bytes ").append(ini).append('-').append(fin).append('/').append(largo)
                .append("\r\nAccept-Ranges: bytes\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n");
        out.write(h.toString().getBytes(StandardCharsets.UTF_8));
        out.write(r.cuerpo, ini, fin - ini + 1);
        out.flush();
    }

    private static void escribir(OutputStream out, Respuesta r, String extra) throws IOException {
        StringBuilder h = new StringBuilder();
        if (r.tipo.startsWith("redir:")) {
            h.append("HTTP/1.1 302 Found\r\nLocation: ").append(r.tipo.substring(6)).append("\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
            out.write(h.toString().getBytes(StandardCharsets.UTF_8));
            out.flush();
            return;
        }
        String txt = r.estado == 200 ? "OK" : r.estado == 204 ? "No Content" : r.estado == 400 ? "Bad Request" : r.estado == 404 ? "Not Found" : "Error";
        h.append("HTTP/1.1 ").append(r.estado).append(' ').append(txt).append("\r\n");
        h.append("Content-Type: ").append(r.tipo).append("\r\n");
        h.append("Content-Length: ").append(r.cuerpo.length).append("\r\n");
        h.append("Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Headers: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\n");
        // Las imágenes y letras de la app se guardan en memoria: no se vuelven a leer cada vez que cambia la pantalla
        boolean fija = extra != null && r.estado == 200 && (r.tipo.startsWith("image/") || r.tipo.startsWith("font/"));
        h.append(fija ? "Cache-Control: max-age=3600\r\n" : "Cache-Control: no-store\r\n");
        if (extra != null) h.append(extra);
        h.append("Connection: close\r\n\r\n");
        out.write(h.toString().getBytes(StandardCharsets.UTF_8));
        out.write(r.cuerpo);
        out.flush();
    }
}
