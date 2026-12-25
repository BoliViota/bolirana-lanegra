package com.lanegra.bolirana;

import android.app.SearchManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.media.AudioAttributes;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Map;

/**
 * La música que suena detrás en la máquina (Spotify u otra app): qué canción es, y pausar, seguir, adelantar o devolver.
 * Usa los controles de música de Android, los mismos del bloqueo de pantalla: no pide cuentas ni claves.
 * Si la canción está guardada en la máquina (la bajó DMusic), suena el archivo, sin internet ni Spotify.
 */
public class Musica {
    public interface Oyente { void cambio(String json); }

    private final Context ctx;
    private final Oyente oyente;
    private final Rocola rocola;
    private final Guardada guardada;
    private final CodigoSpotify codigos;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ComponentName servicio;
    private MediaSessionManager sesiones;
    private MediaController actual;
    private boolean escuchando, sinPantalla;
    private volatile String ultimo = "{}";
    private String caraDe = "", cara = "";
    // Si al bajar la música Android la detuvo, se le vuelve a dar play
    private boolean sonabaAlPedir;
    private long pedidoT = -100000, ordenT = -100000;
    private int paradas;

    public Musica(Context c, Rocola r, Guardada g, Oyente o) {
        ctx = c;
        rocola = r;
        guardada = g;
        codigos = new CodigoSpotify(new java.io.File(c.getExternalFilesDir(null) == null ? c.getFilesDir() : c.getExternalFilesDir(null), "codigos.json"));
        r.ponerReproductor(x -> ui.post(() -> tocar(x)));
        oyente = o;
        servicio = new ComponentName(c, OyeMusica.class);
        AyudaSpotify.alCambiar = () -> ui.post(() -> { if (AyudaSpotify.vivo == null && encima != null) encima.soltar(); avisar(); });
        OyeMusica.alConectar = () -> ui.post(this::revisar);
        ui.post(this::revisar);
        una = this;
    }

    // ------------------------------------------------------------------ buscar en Spotify de verdad
    private static volatile Musica una;
    private final java.util.Map<String, List<String[]>> leidas = new java.util.LinkedHashMap<String, List<String[]>>() { @Override protected boolean removeEldestEntry(Map.Entry<String, List<String[]>> e) { return size() > 40; } };
    private final Object turnoLeer = new Object();
    private volatile String quiere = "";
    private volatile List<String[]> aLaVista;   // la última lista que quedó abierta en Spotify

    private static boolean esta(List<String[]> l, JSONObject c) { if (l != null) for (String[] x : l) if (misma(x, c)) return true; return false; }
    private boolean leida(JSONObject c) { synchronized (leidas) { for (List<String[]> l : leidas.values()) if (esta(l, c)) return true; } return false; }

    /** Los resultados del catálogo, comparados con lo que Spotify muestra para esa misma búsqueda. Espera unos segundos: no llamar desde la pantalla.
     *  Las que Spotify no mostró de una vez quedan en 2 (revisando): la máquina las busca una por una y avisa por el estado */
    static JSONObject enSpotify(String q, JSONObject catalogo) {
        Musica m = una;
        JSONObject r = CodigoSpotify.marcar(catalogo);
        try {
            q = q == null ? "" : q.trim();
            if (m == null || q.length() < 2 || q.contains("spotify")) return r;
            if (q.length() > 80) q = q.substring(0, 80);
            if (m.esTv()) return m.marcarTv(r);
            String k = AyudaSpotify.llano(q);
            m.quiere = k;
            List<String[]> s = null;
            for (int i = 0; i < 2 && s == null && m.quiere.equals(k); i++) s = m.leerSpotify(q, k);
            if (s == null) { m.ui.post(() -> m.volverYa(0)); return r.put("sinRevisar", true); }
            r = juntar(s, r.optJSONArray("canciones"));
            List<JSONObject> faltan = new java.util.ArrayList<>(), estan = new java.util.ArrayList<>();
            org.json.JSONArray l = r.getJSONArray("canciones");
            for (int i = 0; i < l.length(); i++) { JSONObject c = l.getJSONObject(i); if (c.optInt("e") == 2) faltan.add(new JSONObject(c.toString())); else if (c.optInt("e") == 1) estan.add(c); }
            for (JSONObject c : estan) m.codigos.anotar(c, true);
            String clave = k + "#" + SystemClock.elapsedRealtime(), fq = q;
            List<String[]> fs = s;
            m.ui.post(() -> { if (m.quiere.equals(k)) { m.faltan = faltan; m.claveRevisa = clave; m.qRevisa = fq; m.sRevisa = fs; m.revisarUna(); } else m.volverYa(0); });
            return r.put("clave", clave);
        } catch (org.json.JSONException e) { return r; }
    }

    /** Con el Spotify de televisor: de las primeras se averigua el código. Las que lo tienen quedan en verde y se ponen de una vez */
    private JSONObject marcarTv(JSONObject r) {
        org.json.JSONArray l = r.optJSONArray("canciones");
        if (l == null) return r;
        java.util.concurrent.ExecutorService x = java.util.concurrent.Executors.newFixedThreadPool(4);
        for (int i = 0; i < l.length() && i < 10; i++) {
            JSONObject c = l.optJSONObject(i);
            if (c == null || c.optInt("e") > 0) continue;
            try { JSONObject copia = new JSONObject(c.toString()); x.execute(() -> codigos.de(copia)); } catch (org.json.JSONException ignored) { }
        }
        x.shutdown();
        try { x.awaitTermination(7, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
        return CodigoSpotify.marcar(r);
    }

    /** Primero las de Spotify (con la carátula del catálogo si es la misma); después las del catálogo: 1 y -1 ya se sabe, 2 falta revisarla */
    static JSONObject juntar(List<String[]> s, org.json.JSONArray cat) throws org.json.JSONException {
        org.json.JSONArray l = new org.json.JSONArray();
        java.util.Set<Integer> usadas = new java.util.HashSet<>();
        for (String[] x : s) {
            JSONObject c = new JSONObject().put("t", x[0]).put("a", x[1]).put("al", "").put("c", "").put("d", 0).put("e", 1);
            for (int i = 0; cat != null && i < cat.length(); i++) {
                JSONObject y = cat.optJSONObject(i);
                if (y == null || !misma(x, y)) continue;
                if (c.optString("c").isEmpty()) c.put("c", y.optString("c")).put("d", y.optInt("d"));
                usadas.add(i);
            }
            l.put(c);
        }
        for (int vuelta : new int[]{1, 2, -1}) for (int i = 0; cat != null && i < cat.length(); i++) {
            JSONObject y = cat.optJSONObject(i);
            if (y == null || usadas.contains(i)) continue;
            int e = y.optInt("e");
            if ((e == 0 ? 2 : e) == vuelta) { usadas.add(i); l.put(y.put("e", vuelta)); }
        }
        return new JSONObject().put("canciones", l);
    }

    // Las que faltan por revisar de la última búsqueda. Si piden una canción, se para y después sigue donde iba
    private List<JSONObject> faltan = new java.util.ArrayList<>();
    private String claveRevisa = "", hecha = "", qRevisa = "";
    private List<String[]> sRevisa;
    private final java.util.Map<String, Integer> sinContestar = new java.util.HashMap<>();

    private boolean poniendo() { return pedida != null && conTitulo.isEmpty(); }

    private void revisarUna() {
        if (poniendo()) return;   // al terminar de ponerla sigue
        if (faltan.isEmpty()) { acaboRevisar(); return; }
        if (!abierta) { abrirBuscador(qRevisa, va -> { if (va) revisarUna(); else acaboRevisar(); }); return; }
        AyudaSpotify ay = AyudaSpotify.vivo;
        if (ay == null) { acaboRevisar(); return; }
        aLaVista = null;
        JSONObject c = faltan.get(0);
        String clave = claveRevisa, t = corto(c.optString("t").replaceAll("\\s*[(\\[].*?[)\\]]", "").trim(), 60), a = c.optString("a").split(" (?:feat\\.?|ft\\.?|&|y|,) |, ")[0];
        ui.removeCallbacks(volver);
        ui.postDelayed(volver, 14000);
        ay.comprobar(t.isEmpty() ? c.optString("t") : t, a, ((t.isEmpty() ? c.optString("t") : t) + " " + a).trim(), 6000, e -> {
            if (e == AyudaSpotify.PARADO || !clave.equals(claveRevisa)) return;
            faltan.remove(c);
            if (e == 0) { int n = sinContestar.merge(clave + c.optString("t") + "|" + c.optString("a"), 1, Integer::sum); if (n < 3) faltan.add(c); }
            else marcar(c, e > 0);
            avisar();
            ui.post(this::revisarUna);
        });
    }

    private void acaboRevisar() {
        hecha = claveRevisa;
        sinContestar.clear();
        avisar();
        if (abierta && aLaVista == null && AyudaSpotify.vivo != null && sRevisa != null) {
            // Spotify queda otra vez con la búsqueda completa: al tocar una verde, ya está ahí
            AyudaSpotify.vivo.escribir(qRevisa);
            List<String[]> l = sRevisa;
            ui.postDelayed(() -> { if (!poniendo() && abierta) { aLaVista = l; volverYa(0); } }, 900);
        } else volverYa(0);
    }

    /** Terminó de poner la canción: si quedaron por revisar, se sigue */
    private final Runnable seguirRevisando = () -> { if (!poniendo() && !faltan.isEmpty() && !hecha.equals(claveRevisa)) revisarUna(); };

    private void abrirBuscador(String q, java.util.function.Consumer<Boolean> luego) {
        telon(va -> {
            // Sin el juego encima no se abre nada: la partida nunca se tapa por una búsqueda
            if (!va || AyudaSpotify.vivo == null || poniendo()) { luego.accept(false); return; }
            try { ctx.startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse("spotify:search:" + android.net.Uri.encode(q))).setPackage(spotify()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION)); }
            catch (Exception e) { reg("no se pudo abrir: " + e); quitarTelon(); luego.accept(false); return; }
            abierta = true;
            ui.removeCallbacks(volver);
            ui.postDelayed(volver, 16000);
            luego.accept(true);
        });
    }

    private static boolean misma(String[] x, JSONObject y) {
        if (!Rocola.simple(x[0]).equals(Rocola.simple(y.optString("t")))) return false;
        String a = " " + AyudaSpotify.llano(x[1]) + " ", b = AyudaSpotify.llano(y.optString("a"));
        if (a.contains(" " + b + " ") || (" " + b + " ").contains(a)) return true;
        for (String w : b.split(" ")) if (w.length() >= 4 && a.contains(" " + w + " ")) return true;
        return false;
    }

    private List<String[]> leerSpotify(String q, String k) {
        synchronized (turnoLeer) {
            synchronized (leidas) { if (leidas.containsKey(k)) return leidas.get(k); }
            // Primero la música: si se está poniendo una canción, se espera
            for (int i = 0; i < 60 && poniendo(); i++) SystemClock.sleep(200);
            if (!quiere.equals(k)) return null;   // mientras esperaba el turno escribieron otra cosa
            java.util.concurrent.CountDownLatch espera = new java.util.concurrent.CountDownLatch(1);
            List<String[]>[] r = new List[1];
            ui.post(() -> {
                claveRevisa = "";
                if (AyudaSpotify.vivo != null && !poniendo()) AyudaSpotify.vivo.parar();
                abrirBuscador(q, va -> {
                    if (!va) { espera.countDown(); return; }
                    reg("buscando en Spotify: " + q);
                    AyudaSpotify.vivo.leer(q, 9000, l -> { r[0] = l; if (l != null) aLaVista = l; espera.countDown(); });
                });
            });
            try { espera.await(14, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
            if (r[0] != null) synchronized (leidas) { leidas.put(k, r[0]); }
            return r[0];
        }
    }

    public String estado() { return ultimo; }

    // ------------------------------------------------------------------ registro de lo que pasó al poner canciones (/api/musica/diag)
    private static final java.util.ArrayDeque<String> REG = new java.util.ArrayDeque<>();
    private String regTitulo = "";
    private int regEstado = -1;

    static void reg(String s) {
        String h = new java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.ROOT).format(new java.util.Date());
        synchronized (REG) {
            // Spotify repite el mismo aviso muchas veces seguidas: se cuenta en vez de llenar el registro
            String u = REG.peekLast();
            if (u != null && u.substring(10).replaceFirst(" ×\\d+$", "").equals(s)) { java.util.regex.Matcher m = java.util.regex.Pattern.compile(" ×(\\d+)$").matcher(u); int n = m.find() ? Integer.parseInt(m.group(1)) + 1 : 2; REG.removeLast(); REG.addLast(h + "  " + s + " ×" + n); return; }
            REG.addLast(h + "  " + s); while (REG.size() > 150) REG.removeFirst();
        }
    }

    /** Lo último que pasó, para revisar desde el navegador cuando una canción no suena */
    public static String registro() {
        org.json.JSONArray a = new org.json.JSONArray();
        synchronized (REG) { for (String x : REG) a.put(x); }
        return a.toString();
    }

    private static String describir(MediaController m) {
        if (m == null) return "ninguna";
        PlaybackState st = m.getPlaybackState();
        MediaMetadata md = m.getMetadata();
        String t = md == null ? "" : md.getString(MediaMetadata.METADATA_KEY_TITLE);
        return m.getPackageName() + " estado=" + (st == null ? "?" : st.getState()) + " acciones=" + (st == null ? "?" : Long.toHexString(st.getActions())) + " título=\"" + (t == null ? "" : t) + "\"";
    }

    private boolean permiso() {
        String s = Settings.Secure.getString(ctx.getContentResolver(), "enabled_notification_listeners");
        if (s == null) return false;
        for (String x : s.split(":")) if (servicio.equals(ComponentName.unflattenFromString(x))) return true;
        return false;
    }

    private final MediaSessionManager.OnActiveSessionsChangedListener alCambiarSesiones = this::escoger;

    /** Mira si ya hay permiso y empieza a escuchar. Se llama al abrir, al volver de Ajustes y cuando Android lo concede */
    public void revisar() {
        boolean p = permiso();
        if (p && !escuchando) {
            try {
                sesiones = (MediaSessionManager) ctx.getSystemService(Context.MEDIA_SESSION_SERVICE);
                sesiones.addOnActiveSessionsChangedListener(alCambiarSesiones, servicio, ui);
                escuchando = true;
                sinPantalla = false;
                escoger(sesiones.getActiveSessions(servicio));
            } catch (Exception e) { escuchando = false; }
        } else if (!p && escuchando) {
            dejar();
        }
        avisar();
    }

    private void dejar() {
        escuchando = false;
        soltar();
        try { if (sesiones != null) sesiones.removeOnActiveSessionsChangedListener(alCambiarSesiones); } catch (Exception ignored) { }
    }

    private void soltar() {
        if (actual != null) { try { actual.unregisterCallback(oye); } catch (Exception ignored) { } }
        actual = null;
    }

    private static boolean suena(MediaController m) {
        PlaybackState s = m == null ? null : m.getPlaybackState();
        return s != null && (s.getState() == PlaybackState.STATE_PLAYING || s.getState() == PlaybackState.STATE_BUFFERING
                || s.getState() == PlaybackState.STATE_SKIPPING_TO_NEXT || s.getState() == PlaybackState.STATE_SKIPPING_TO_PREVIOUS);
    }

    /** La que está sonando; si ninguna, la misma de antes; si no, la primera */
    private void escoger(List<MediaController> lista) {
        MediaController mejor = null;
        if (lista != null) for (MediaController m : lista) {
            if (ctx.getPackageName().equals(m.getPackageName())) continue;
            boolean misma = actual != null && m.getSessionToken().equals(actual.getSessionToken());
            if (mejor == null || (suena(m) && !suena(mejor)) || (misma && suena(m) == suena(mejor))) mejor = m;
        }
        if (mejor == null || actual == null || !mejor.getSessionToken().equals(actual.getSessionToken())) {
            soltar();
            actual = mejor;
            if (actual != null) actual.registerCallback(oye, ui);
            reg("sesión elegida: " + describir(actual));
            if (mp == null && pedida != null && conTitulo.isEmpty()) cambioCancion();
        }
        avisar();
    }

    private final MediaController.Callback oye = new MediaController.Callback() {
        @Override public void onMetadataChanged(MediaMetadata m) { String t = tituloActual(); if (!t.equals(regTitulo)) { regTitulo = t; reg("suena: " + describir(actual)); if (pedida == null && suena(actual)) fallo = "";   /* ya suena otra: el aviso de antes sobra */ vigilarParaGuardar(); } cambioCancion(); avisar(); }
        @Override public void onSessionDestroyed() { soltar(); buscarOtra(); }

        @Override
        public void onPlaybackStateChanged(PlaybackState s) {
            long ahora = SystemClock.elapsedRealtime();
            int e = s == null ? PlaybackState.STATE_NONE : s.getState();
            if (e != regEstado) { regEstado = e; reg("estado reproducción: " + e + (e == 3 ? " (sonando)" : e == 2 ? " (pausa)" : e == 6 ? " (cargando)" : "")); }
            if ((e == PlaybackState.STATE_PAUSED || e == PlaybackState.STATE_STOPPED) && sonabaAlPedir && ahora - pedidoT < 1500 && ahora - ordenT > 2500) {
                // Se detuvo justo cuando habló la bolirana (no la pausó nadie): sigue sonando
                paradas++;
                sonabaAlPedir = false;
                ui.postDelayed(() -> { try { if (actual != null) actual.getTransportControls().play(); } catch (Exception ignored) { } }, 200);
            }
            if (!suena(actual)) buscarOtra();
            if (mp == null && pedida != null && conTitulo.isEmpty() && suena(actual)) cambioCancion();
            vigilarFin();
            avisar();
        }
    };

    /** Si la de ahora se calló y hay otra app sonando, se muestra esa */
    private void buscarOtra() {
        if (!escuchando) return;
        try { escoger(sesiones.getActiveSessions(servicio)); } catch (Exception e) { revisar(); }
    }

    // ------------------------------------------------------------------ voz de la bolirana encima

    /** false si en este aparato pedir que la música baje la detiene (ya pasó dos veces): entonces no se vuelve a pedir */
    public boolean sePuedeBajar() { return paradas < 2; }

    public void alPedirBajar() { sonabaAlPedir = suena(actual); pedidoT = SystemClock.elapsedRealtime(); }

    // ------------------------------------------------------------------ órdenes desde el celular

    public void orden(String op) {
        if ("permiso".equals(op)) { abrirPermiso(); return; }
        if ("volver".equals(op)) { abrirPermisoVolver(); return; }
        if (mp != null && ordenLocal(op)) return;
        ordenT = SystemClock.elapsedRealtime();
        if (actual == null) buscarOtra();
        if (actual == null) return;
        try {
            MediaController.TransportControls t = actual.getTransportControls();
            switch (op) {
                case "play": t.play(); break;
                case "pausa": t.pause(); break;
                case "siguiente": if (!rocola.pendiente() || !rocola.siguiente()) t.skipToNext(); break;
                case "anterior": t.skipToPrevious(); break;
            }
        } catch (Exception ignored) { }
    }

    // ------------------------------------------------------------------ rocola: poner una canción y seguir la cola

    private static final String SPOTIFY = "com.spotify.music";
    /** El Spotify de televisor (cajitas de Android TV). No deja leer su pantalla ni buscar por voz, pero pone una canción por su código */
    static final String SPOTIFY_TV = "com.spotify.tv.android";

    private boolean instalada(String p) { try { ctx.getPackageManager().getPackageInfo(p, 0); return true; } catch (Exception e) { return false; } }
    /** En esta máquina solo está el Spotify de televisor */
    private boolean esTv() { return !instalada(SPOTIFY) && instalada(SPOTIFY_TV); }
    private String spotify() { return esTv() ? SPOTIFY_TV : SPOTIFY; }
    private String porQueNoAbre() { return instalada(spotify()) ? "Spotify no dejó abrir la canción" : "Spotify no está instalado en la máquina"; }
    private volatile JSONObject pedida;         // la última canción que se mandó a poner
    private long pedidaT;
    private String antesDe = "";
    private volatile String conTitulo = "";   // título que sonaba al pedirla, y el que quedó sonando por ella
    private volatile String fallo = "";

    public boolean sonando() { return suenaAhora || localSuena(); }
    private volatile boolean suenaAhora;

    private String tituloActual() { MediaMetadata m = actual == null ? null : actual.getMetadata(); return m == null ? "" : texto(m, MediaMetadata.METADATA_KEY_TITLE, MediaMetadata.METADATA_KEY_DISPLAY_TITLE); }

    private MediaController deSpotify() {
        if (escuchando) try { String p = spotify(); for (MediaController m : sesiones.getActiveSessions(servicio)) if (p.equals(m.getPackageName())) return m; } catch (Exception ignored) { }
        return null;
    }

    /** Título, artista y álbum, tal como iban en la 3.41, que sí ponía las canciones */
    private static Bundle datosDe(JSONObject c) {
        Bundle b = new Bundle();
        b.putString(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/audio");
        b.putString(MediaStore.EXTRA_MEDIA_TITLE, c.optString("t"));
        if (c.optString("a").length() > 0) b.putString(MediaStore.EXTRA_MEDIA_ARTIST, c.optString("a"));
        if (c.optString("al").length() > 0) b.putString(MediaStore.EXTRA_MEDIA_ALBUM, c.optString("al"));
        return b;
    }

    private static String consulta(JSONObject c) { return (corto(c.optString("t"), 60) + " " + c.optString("a")).trim(); }

    private boolean pedirASpotify(JSONObject c, boolean libre) {
        MediaController m = deSpotify();
        reg("búsqueda" + (libre ? " libre" : "") + " · Spotify: " + describir(m));
        if (m == null) return false;
        if (actual == null || !m.getSessionToken().equals(actual.getSessionToken())) { soltar(); actual = m; actual.registerCallback(oye, ui); }
        try { m.getTransportControls().playFromSearch(consulta(c), libre ? new Bundle() : datosDe(c)); reg("pedida a Spotify: \"" + consulta(c) + "\""); return true; }
        catch (Exception e) { reg("playFromSearch falló: " + e); return false; }
    }

    /** Le pide a Spotify esa canción, igual que cuando se le dice por voz al teléfono */
    /** Cada canción que se pone y no está guardada se manda a bajar con DMusic (la máquina lo conecta) */
    static volatile java.util.function.Consumer<JSONObject> alPonerSinGuardar;

    // ------------------------------------------------------------ lo que suena en Spotify se va guardando solo
    /** Una canción que lleva este tiempo sonando en Spotify se guarda (las que se saltan rápido no) */
    private static final long SONANDO_PARA_GUARDAR_MS = 25000;
    private final Runnable guardarLaQueSuena = this::guardarLaQueSuena;

    /** Cambió la canción en Spotify, la haya puesto la bolirana o alguien directo en Spotify */
    private void vigilarParaGuardar() { ui.removeCallbacks(guardarLaQueSuena); ui.postDelayed(guardarLaQueSuena, SONANDO_PARA_GUARDAR_MS); }

    private void guardarLaQueSuena() {
        java.util.function.Consumer<JSONObject> bajar = alPonerSinGuardar;
        MediaController m = actual;
        if (bajar == null || m == null || !suena(m) || !SPOTIFY.equals(m.getPackageName())) return;
        MediaMetadata md = m.getMetadata();
        if (md == null) return;
        String t = texto(md, MediaMetadata.METADATA_KEY_TITLE, MediaMetadata.METADATA_KEY_DISPLAY_TITLE);
        String a = texto(md, MediaMetadata.METADATA_KEY_ARTIST, MediaMetadata.METADATA_KEY_ALBUM_ARTIST, MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE);
        if (t.isEmpty()) return;
        try {
            JSONObject c = new JSONObject().put("t", t).put("a", a).put("al", texto(md, MediaMetadata.METADATA_KEY_ALBUM));
            long d = md.getLong(MediaMetadata.METADATA_KEY_DURATION);
            if (d > 0) c.put("d", d / 1000);
            if (guardada != null && guardada.buscar(c) != null) return;   // ya está en la máquina
            reg("sonó en Spotify: \"" + t + "\" de " + a + " · se guarda");
            bajar.accept(c);
        } catch (Exception ignored) { }
    }

    private void tocar(JSONObject c) {
        JSONObject g = guardada == null ? null : guardada.buscar(c);
        reg("poner \"" + c.optString("t") + "\" de " + c.optString("a") + (g == null ? " · no está guardada" : " · guardada: " + g.optString("f") + (guardada.archivo(g).isFile() ? "" : " (falta el archivo)")));
        if (g != null && guardada.archivo(g).isFile()) { tocarGuardada(g); return; }
        java.util.function.Consumer<JSONObject> bajar = alPonerSinGuardar;
        if (bajar != null && c.optString("t").length() > 0) try { bajar.accept(c); } catch (Exception ignored) { }
        soltarLocal();
        pedida = c;
        pedidaT = ordenT = SystemClock.elapsedRealtime();
        antesDe = tituloActual();
        conTitulo = "";
        fallo = "";
        if (!escuchando) { pedida = null; fallo = "Primero activa la música de Spotify"; avisar(); return; }
        porCodigo = false;
        reintento = false;
        buscada = tocada = enLista = probadaUri = porUri = false;
        toques = 0;
        if (AyudaSpotify.vivo != null) AyudaSpotify.vivo.malas.clear();
        lista = null;
        turno = 0;
        if (AyudaSpotify.vivo != null) AyudaSpotify.vivo.parar();
        ui.removeCallbacks(comprueba);
        if (esTv()) { tocarEnTv(c); return; }
        reg("permiso=" + permiso() + " escuchando=" + escuchando + " búsqueda directa: " + (noAtiende() ? "no ha respondido" : "se prueba"));
        // Las que ya sonaron alguna vez van directo, sin buscar nada
        List<String> ya = codigos.guardados(c);
        if (!ya.isEmpty() && !esta(aLaVista, c)) { lista = ya; porCodigo = true; reg("código ya conocido"); abrirCodigo(); return; }
        // Ya se vio en Spotify al buscarla: directo a tocarla, sin averiguar nada más
        if (AyudaSpotify.vivo != null && (leida(c) || codigos.estado(c) > 0)) { lista = new java.util.ArrayList<>(); porCodigo = true; enLista = esta(aLaVista, c); reg(enLista ? "está en la lista abierta en Spotify" : "ya se vio en Spotify"); buscarYTocar(!enLista); return; }
        // El código se busca de una vez, mientras tanto se prueba la orden directa (si este Spotify la atiende, no hay que abrirlo)
        new Thread(() -> { List<String> l = codigos.de(c); ui.post(() -> { if (pedida != c || lista != null) return; lista = l; reg("códigos: " + l); if (porCodigo) abrirCodigo(); }); }, "codigo").start();
        // La orden directa va siempre. Las dos primeras veces se le da tiempo; si este Spotify nunca responde, no se espera más
        if (pedirASpotify(c, false) && !noAtiende()) { ui.postDelayed(comprueba, 4000); return; }
        porCodigo = true;
        sinDemora(c);
    }

    /** Spotify de televisor: la canción se pide por su código, sin abrir nada. Si no se consigue el código, se le pide por el nombre */
    private void tocarEnTv(JSONObject c) {
        porCodigo = true;
        formaTv = 0;
        reg("Bolirana " + version(ctx.getPackageName()) + " · Spotify de televisor " + version(SPOTIFY_TV) + " · ayuda=" + !faltaVolver() + " · " + describir(deSpotify()));
        List<String> ya = codigos.guardados(c);
        if (!ya.isEmpty()) { lista = ya; abrirCodigo(); return; }
        new Thread(() -> { List<String> l = codigos.de(c); ui.post(() -> { if (pedida != c || lista != null) return; lista = l; reg("códigos: " + l); abrirCodigo(); }); }, "codigo").start();
        ui.postDelayed(() -> { if (pedida == c && lista == null) { lista = new java.util.ArrayList<>(); reg("el código no llegó"); abrirCodigo(); } }, 12000);
    }

    private int formaTv;   // 0: no se ha abierto; 1: se abrió con ":play"; 2: por el enlace
    /** En esta máquina no la pone sin abrirse, y abriéndolo sí: se va directo a eso */
    private boolean tvAbre() { return ctx.getSharedPreferences("musica", Context.MODE_PRIVATE).getInt("tvAbre", 0) == 1; }
    private String version(String p) { try { return ctx.getPackageManager().getPackageInfo(p, 0).versionName; } catch (Exception e) { return "?"; } }

    private void porNombreEnTv() {
        if (!buscada) {
            buscada = true;
            if (pedirASpotify(pedida, false)) { ui.removeCallbacks(comprueba); ui.postDelayed(comprueba, 4000); return; }
        }
        noSono("No pude poner " + corto(pedida.optString("t"), 40));
    }

    /** El código es más rápido, pero no todas las canciones lo tienen a la mano: si demora, se va por el buscador de Spotify */
    private void sinDemora(JSONObject c) {
        ui.postDelayed(() -> { if (pedida == c && lista == null && porCodigo) { lista = new java.util.ArrayList<>(); reg("el código demora: por el buscador"); abrirCodigo(); } }, 700);
    }

    // Tras dos veces sin respuesta se espera menos antes de abrir Spotify, pero la orden directa se manda siempre
    private boolean noAtiende() { return ctx.getSharedPreferences("musica", Context.MODE_PRIVATE).getInt("sinRespuesta", 0) >= 2; }
    private void anotar(boolean atendio) { android.content.SharedPreferences p = ctx.getSharedPreferences("musica", Context.MODE_PRIVATE); p.edit().putInt("sinRespuesta", atendio ? 0 : Math.min(9, p.getInt("sinRespuesta", 0) + 1)).apply(); }

    private boolean porCodigo, reintento, abierta, buscada, tocada, probadaUri, porUri;
    private boolean enLista;   // Spotify quedó con la lista abierta: no hay que volver a buscar
    private int toques;   // filas tocadas en Spotify para esta canción
    private JSONObject sinPermiso;   // la que se pidió antes de activar el permiso: suena apenas lo activen
    private List<String> lista;    // códigos de la canción pedida; null mientras se buscan
    private int turno;

    /** Sin la ayuda activada no se puede tocar la canción en Spotify ni volver solo al juego */
    private boolean faltaVolver() { return AyudaSpotify.vivo == null; }

    /** Abre la canción en Spotify por su código. El juego queda a la vista (una foto de la pantalla) y se vuelve apenas suena */
    private void abrirCodigo() {
        if (lista == null || pedida == null) return;
        final boolean tv = esTv();
        if (tv && formaTv == 1) turno--;   // la misma canción, ahora como enlace
        if (tv && turno >= Math.min(2, lista.size())) { porNombreEnTv(); return; }
        // Al de televisor se le pide sin abrirlo: para eso no hace falta la ayuda
        if (faltaVolver() && !(tv && !probadaUri && deSpotify() != null)) { sinPermiso = pedida; fallo = "Falta un permiso en la máquina para poner canciones"; reg("falta activar la ayuda de Spotify (Accesibilidad)"); pedida = null; volverYa(0); avisar(); return; }
        if (turno >= lista.size()) {
            if (!buscada) buscarYTocar(true); else noSono("No pude poner " + corto(pedida.optString("t"), 40));
            return;
        }
        String u = lista.get(turno++);
        final JSONObject esta = pedida;
        // Lo mejor es que Spotify la ponga sin abrirse. Si en esta máquina no hace caso dos veces, no se le vuelve a pedir así
        MediaController mc = deSpotify();
        if (!probadaUri && mc != null && (tv ? !tvAbre() || faltaVolver() : ctx.getSharedPreferences("musica", Context.MODE_PRIVATE).getInt("uriSorda", 0) < 2)) try {
            probadaUri = porUri = true;
            if (tv && (actual == null || !mc.getSessionToken().equals(actual.getSessionToken()))) { soltar(); actual = mc; actual.registerCallback(oye, ui); }
            mc.getTransportControls().playFromUri(android.net.Uri.parse(u), new Bundle());
            reg("pedida sin abrir Spotify: " + u);
            ui.removeCallbacks(comprueba);
            ui.postDelayed(comprueba, tv ? 3500 : 1500);
            return;
        } catch (Exception e) { reg("playFromUri falló: " + e); }
        porUri = false;
        // El de televisor, con el código solo, abre la canción y no la pone: necesita ":play". Si no, por el enlace
        if (tv) formaTv = formaTv == 0 ? 1 : 2;
        final String dir = !tv ? u : formaTv == 2 && turno == 1 ? "https://open.spotify.com/track/" + u.substring(14) : u + ":play";
        telon(va -> {
            if (pedida != esta) { if (pedida == null) quitarTelon(); return; }
            try {
                ctx.startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(dir)).setPackage(spotify()).putExtra(Intent.EXTRA_REFERRER, android.net.Uri.parse("android-app://" + ctx.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION));
                abierta = true;
                reg("abierta por código: " + dir);
                ui.removeCallbacks(comprueba);
                ui.postDelayed(comprueba, tv ? 8000 : 4500);   // el de televisor demora más en abrir
                aLaVista = null;
                if (AyudaSpotify.vivo != null) AyudaSpotify.vivo.darPlay(() -> pedida != esta || conTitulo.length() > 0);
                ui.removeCallbacks(volver);
                ui.postDelayed(volver, 15000);   // pase lo que pase, la máquina no se queda en Spotify
            } catch (Exception e) { reg("no se pudo abrir: " + e); quitarTelon(); noSono(porQueNoAbre()); }
        });
    }

    /** Abre el buscador de Spotify con la canción y la toca, como lo haría una persona. Sirve para cualquiera que esté en Spotify */
    private void buscarYTocar(boolean otraForma) {
        buscada = true;
        final JSONObject esta = pedida;
        ui.removeCallbacks(comprueba);
        telon(va -> {
            if (pedida != esta) { if (pedida == null) quitarTelon(); return; }
            AyudaSpotify ay = AyudaSpotify.vivo;
            if (ay == null) { abrirCodigo(); return; }
            if (!va) reg("OJO: el juego no quedó encima, Spotify se va a ver");
            Intent abrir = enLista ? ctx.getPackageManager().getLaunchIntentForPackage(spotify()) : null;
            ay.enLista = enLista = abrir != null;
            if (!enLista) aLaVista = null;
            Intent i = enLista ? abrir : otraForma ? new Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH).putExtras(datosDe(esta)).putExtra(SearchManager.QUERY, consulta(esta)) : new Intent(Intent.ACTION_VIEW, android.net.Uri.parse("spotify:search:" + android.net.Uri.encode(consulta(esta))));
            try { ctx.startActivity(i.setPackage(spotify()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION)); }
            catch (Exception e) { reg("no se pudo abrir: " + e); if (!otraForma) noSono(porQueNoAbre()); else buscarYTocar(false); return; }
            abierta = true;
            reg(enLista ? "Spotify abierto en la lista" : "buscador de Spotify abierto" + (otraForma ? " (pon esta canción)" : " (solo buscar)"));
            ui.removeCallbacks(volver);
            ui.postDelayed(volver, 28000);
            ay.tocar(esta.optString("t"), esta.optString("a"), consulta(esta), 20000, this::dejarPasar, (toco, que) -> {
                if (pedida != esta || conTitulo.length() > 0) return;
                reg((toco ? "tocada: " : "sin tocar: ") + que);
                if (toco) { tocada = true; toques++; ui.removeCallbacks(comprueba); ui.postDelayed(comprueba, 3000); }
                else if (enLista) { enLista = false; buscarYTocar(true); }   // la lista ya no estaba: se busca
                else { if (ay.noEsta) marcar(esta, false); noSono((ay.noEsta ? "No está en Spotify: " : "No pude poner ") + corto(esta.optString("t"), 40)); }
            });
        });
    }

    // Las últimas que se supo si están o no en Spotify: el celular les cambia el color al momento
    private final org.json.JSONArray vistas = new org.json.JSONArray();

    private void marcar(JSONObject c, boolean esta) {
        codigos.anotar(c, esta);
        try {
            while (vistas.length() >= 40) vistas.remove(0);
            vistas.put(new JSONObject().put("t", c.optString("t")).put("a", c.optString("a")).put("e", codigos.estado(c)));
        } catch (org.json.JSONException ignored) { }
    }

    private void noSono(String por) {
        reg("no sonó: " + por);
        ui.removeCallbacks(seguirRevisando);
        ui.postDelayed(seguirRevisando, 3000);
        fallo = por;
        pedida = null;
        volverYa(0);
        avisar();
        if (rocola.pendiente() && !suena(actual)) ui.postDelayed(rocola::siguiente, 1500);
    }

    private boolean esLaPedida(String t) {
        if (Rocola.mismoTitulo(t, pedida.optString("t"))) return true;
        MediaMetadata m = actual == null ? null : actual.getMetadata();
        String u = m == null ? null : m.getString(MediaMetadata.METADATA_KEY_MEDIA_ID);
        return u != null && porCodigo && !buscada && lista != null && turno > 0 && u.equals(lista.get(turno - 1));
    }

    /** Ya suena la que se pidió */
    private void llego(String t) {
        if (porUri) ctx.getSharedPreferences("musica", Context.MODE_PRIVATE).edit().putInt("uriSorda", 0).apply();
        if (esTv() && (porUri || formaTv > 0)) ctx.getSharedPreferences("musica", Context.MODE_PRIVATE).edit().putInt("tvAbre", porUri ? 0 : 1).apply();
        porUri = false;
        conTitulo = t;
        fallo = "";
        reg("tardó " + (SystemClock.elapsedRealtime() - pedidaT) / 100 / 10.0 + " s");
        pedidaT = SystemClock.elapsedRealtime();
        ui.removeCallbacks(comprueba);
        if (AyudaSpotify.vivo != null) AyudaSpotify.vivo.parar();
        if (pedida != null && Rocola.mismoTitulo(t, pedida.optString("t"))) {
            if (!porCodigo) anotar(true);
            marcar(pedida, true);
            MediaMetadata m = actual == null ? null : actual.getMetadata();
            String u = m == null ? null : m.getString(MediaMetadata.METADATA_KEY_MEDIA_ID);
            codigos.aprender(pedida, CodigoSpotify.valido(u) ? u : porCodigo && !buscada && lista != null && turno > 0 ? lista.get(turno - 1) : null);
        }
        reg("listo: suena \"" + t + "\"");
        volverYa(150);
        ui.removeCallbacks(seguirRevisando);
        ui.postDelayed(seguirRevisando, 3000);
    }

    private final Runnable volver = () -> {
        abierta = false;
        volverAlJuego();
        long desde = SystemClock.elapsedRealtime();
        ui.postDelayed(() -> esperarJuego(desde, 0, false), 60);
    };

    /** El juego deja de estar encima solo cuando Spotify ya no está adelante: nunca se alcanza a ver */
    private void esperarJuego(long desde, long llegoJuego, boolean atras) {
        if (abierta || encima == null || !encima.puesto()) return;
        long van = SystemClock.elapsedRealtime() - desde;
        long ahora = SystemClock.elapsedRealtime(), l = !((MaquinaActivity) ctx).alFrente ? 0 : llegoJuego == 0 ? ahora : llegoJuego;
        // Adelante no quiere decir que Spotify ya se fue de la pantalla: Android tarda en hacer el cambio. El juego sigue vivo encima mientras tanto
        if (l > 0 && ahora - l > 900 || van > 7000) { quitarTelon(); return; }
        // Si Android no dejó pasar al juego adelante, con el botón Atrás
        if (l == 0 && van > 1500 && !atras) { atras = true; reg("volver con Atrás"); if (AyudaSpotify.vivo != null) AyudaSpotify.vivo.atras(); volverAlJuego(); }
        final boolean x = atras;
        ui.postDelayed(() -> esperarJuego(desde, l, x), 80);
    }

    /** Los nombres larguísimos (popurrís) se cortan en una palabra completa */
    static String corto(String t, int n) {
        t = t.trim();
        if (t.length() <= n) return t;
        int i = t.lastIndexOf(' ', n);
        return t.substring(0, i > n / 2 ? i : n).replaceAll("[\\s/:,(\\[-]+$", "");
    }
    private void volverYa(long ms) { ui.removeCallbacks(volver); if (abierta) ui.postDelayed(volver, ms); else quitarTelon(); }

    // El juego sigue vivo por encima de Spotify: ver JuegoEncima
    private JuegoEncima encima;

    /** Pone el juego encima y sigue. puesto=false: no se pudo */
    private void telon(java.util.function.Consumer<Boolean> luego) {
        if (!(ctx instanceof MaquinaActivity)) { luego.accept(false); return; }
        if (encima == null) encima = new JuegoEncima((MaquinaActivity) ctx);
        encima.poner(((MaquinaActivity) ctx).pantallaJuego(), luego);
    }

    private void quitarTelon() { if (encima != null) encima.quitar(() -> abierta); }
    private void dejarPasar() { if (encima != null) encima.dejarPasarToque(); }

    /** El dueño lo activa una vez: Ajustes, Accesibilidad. Apenas lo activa, se vuelve solo al juego */
    private void abrirPermisoVolver() {
        if (!faltaVolver()) { fallo = ""; avisar(); return; }
        if (!abrir(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))) return;
        volverT = SystemClock.elapsedRealtime() + 150000;
        ui.removeCallbacks(esperaVolver);
        ui.postDelayed(esperaVolver, 1000);
    }

    private final Runnable esperaVolver = this::mirarVolver;

    private void mirarVolver() {
        if (faltaVolver() && SystemClock.elapsedRealtime() < volverT) { ui.postDelayed(esperaVolver, 700); return; }
        fallo = "";
        avisar();
        volverAlJuego();
        JSONObject c = sinPermiso;
        sinPermiso = null;
        if (c != null && !faltaVolver()) ui.postDelayed(() -> tocar(c), 2500);   // la que habían pedido
    }

    private void volverAlJuego() {
        try { ctx.startActivity(new Intent(ctx, MaquinaActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { }
    }

    private final Runnable comprueba = this::comprobar;

    private void comprobar() {
        if (mp != null || pedida == null || conTitulo.length() > 0) return;
        String t = tituloActual();
        reg("comprobar: " + describir(actual) + " antes=\"" + antesDe + "\"");
        boolean esa = esLaPedida(t);
        if (porUri) {
            boolean va = esa && suena(actual);
            android.content.SharedPreferences pr = ctx.getSharedPreferences("musica", Context.MODE_PRIVATE);
            pr.edit().putInt("uriSorda", va ? 0 : pr.getInt("uriSorda", 0) + 1).apply();
            if (!va) { porUri = false; turno--; reg("Spotify no la puso sin abrirse"); abrirCodigo(); return; }
        }
        if (suena(actual) && (esa || ((!porCodigo || abierta) && t.length() > 0 && !t.equals(antesDe)))) {   // cambió por la orden, aunque en Spotify se llame un poco distinto
            llego(t); vigilarFin(); return; }
        if (!porCodigo) { anotar(false); porCodigo = true; if (lista == null) sinDemora(pedida); else abrirCodigo(); return; }   // no la atendió: se abre por su código
        if (esa && !reintento) { reintento = true; try { actual.getTransportControls().play(); } catch (Exception ignored) { } ui.postDelayed(comprueba, 1800); return; }   // quedó puesta pero en pausa
        reintento = false;
        // Se tocó algo que no era la canción: se vuelve al buscador y se toca la siguiente
        if (tocada && toques < 3 && AyudaSpotify.vivo != null) {
            reg("eso no era la canción: se prueba con otra");
            AyudaSpotify.vivo.malas.add(AyudaSpotify.vivo.ultimaTocada);
            tocada = enLista = false;
            buscarYTocar(false);
            return;
        }
        abrirCodigo();
    }

    /** Cambió la canción. Si terminó (o la saltaron en Spotify) la que estaba y hay cola, sigue la cola */
    private void cambioCancion() {
        if (mp != null) return;
        String t = tituloActual();
        if (t.isEmpty()) return;
        long desde = SystemClock.elapsedRealtime() - pedidaT;
        if (pedida != null && conTitulo.isEmpty()) {
            if (!t.equals(antesDe) || Rocola.mismoTitulo(t, pedida.optString("t"))) { if (suena(actual) && (esLaPedida(t) || tocada)) llego(t); }   // otra distinta puede ser la que Spotify pone por su cuenta: eso lo decide comprobar()
            vigilarFin();
            return;
        }
        if (!t.equals(conTitulo)) {
            // Al ponerla, Spotify a veces manda primero otro dato y enseguida el bueno: esos primeros segundos no cuentan como cambio
            if (conTitulo.isEmpty() || desde < 4000 || !rocola.pendiente()) conTitulo = t; else { rocola.siguiente(); return; }
        }
        vigilarFin();
    }

    private final Runnable fin = this::llegoAlFin;
    private JSONObject adelantada;

    /** Un instante antes de que se acabe la canción se pide la que sigue, para que no alcance a empezar otra */
    private void vigilarFin() {
        ui.removeCallbacks(fin);
        if (mp != null) return;
        if (!rocola.pendiente() || !suena(actual)) return;
        long falta = faltaMs();
        JSONObject sig = rocola.primera();
        if (sig != null && sig != adelantada) { adelantada = sig; new Thread(() -> codigos.de(sig), "codigo").start(); }   // el código de la que sigue, listo de una vez
        if (falta > 0) ui.postDelayed(fin, Math.max(200, Math.min(falta - 1500, 20000)));
    }

    private long faltaMs() {
        MediaMetadata m = actual == null ? null : actual.getMetadata();
        PlaybackState s = actual == null ? null : actual.getPlaybackState();
        long dur = m == null ? 0 : m.getLong(MediaMetadata.METADATA_KEY_DURATION);
        if (dur <= 0 || s == null || s.getPosition() < 0) return -1;
        long pos = s.getPosition();
        if (s.getState() == PlaybackState.STATE_PLAYING && s.getLastPositionUpdateTime() > 0) pos += (long) ((SystemClock.elapsedRealtime() - s.getLastPositionUpdateTime()) * (s.getPlaybackSpeed() > 0 ? s.getPlaybackSpeed() : 1f));
        return Math.max(1, dur - pos);
    }

    private void llegoAlFin() {
        if (!rocola.pendiente() || !suena(actual)) return;
        long falta = faltaMs();
        if (falta > 0 && falta <= 1900 && SystemClock.elapsedRealtime() - pedidaT > 8000) { rocola.siguiente(); return; }
        vigilarFin();
    }

    /** La cola cambió desde el celular */
    public void colaCambio() { ui.post(() -> { if (conTitulo.isEmpty() && (pedida == null)) conTitulo = tituloActual(); vigilarFin(); }); }

    private void abrirPermiso() {
        if (permiso()) { revisar(); return; }
        boolean abrio = false;
        // Android 11 en adelante: directo al interruptor de esta app. Antes: la lista de apps
        if (android.os.Build.VERSION.SDK_INT >= 30) abrio = abrir(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, servicio.flattenToString()));
        if (!abrio) abrio = abrir(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
        if (!abrio) { sinPantalla = true; avisar(); return; }
        // Apenas lo activen se vuelve solo al juego; si nadie lo activa, también, para que la máquina no se quede en Ajustes
        volverT = SystemClock.elapsedRealtime() + 90000;
        ui.removeCallbacks(esperaPermiso);
        ui.postDelayed(esperaPermiso, 1000);
    }

    private long volverT;
    private final Runnable esperaPermiso = this::mirarPermiso;

    private void mirarPermiso() {
        boolean p = permiso();
        if (!p && SystemClock.elapsedRealtime() < volverT) { ui.postDelayed(esperaPermiso, 700); return; }
        revisar();
        try { ctx.startActivity(new Intent(ctx, MaquinaActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP | (ctx instanceof android.app.Activity ? 0 : Intent.FLAG_ACTIVITY_NEW_TASK))); } catch (Exception ignored) { }
    }

    private boolean abrir(Intent i) {
        try { if (!(ctx instanceof android.app.Activity)) i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); ctx.startActivity(i); return true; }
        catch (Exception e) { return false; }
    }

    // ------------------------------------------------------------------ música guardada en la máquina (sin internet)

    private MediaPlayer mp;
    private JSONObject local;                // la canción guardada que suena (o que quedó en pausa)
    private boolean bajo, localPausa;
    private String caraLocalDe = "", caraLocalV = "";

    private boolean localSuena() { try { return mp != null && mp.isPlaying(); } catch (Exception e) { return false; } }

    private void tocarGuardada(JSONObject g) {
        soltarLocal();
        // Si Spotify estaba sonando, se pausa: no pueden sonar las dos
        try { MediaController m = actual != null ? actual : deSpotify(); if (m != null && suena(m)) m.getTransportControls().pause(); } catch (Exception ignored) { }
        ui.removeCallbacks(comprueba);
        ui.removeCallbacks(fin);
        pedida = null;
        fallo = "";
        local = g;
        localPausa = false;
        MediaPlayer p = new MediaPlayer();
        mp = p;
        try {
            p.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            p.setDataSource(guardada.archivo(g).getPath());
            p.setOnPreparedListener(x -> { reg("archivo listo, suena"); if (mp != x) return; volumenLocal(); if (!localPausa) x.start(); avisar(); });
            p.setOnCompletionListener(x -> { if (mp != x) return; if (rocola.pendiente()) rocola.siguiente(); else { soltarLocal(); avisar(); } });
            p.setOnErrorListener((x, a, b) -> {
                reg("error al tocar el archivo: " + a + "/" + b);
                if (mp != x) return true;
                fallo = "No se pudo poner \"" + g.optString("t") + "\"";
                soltarLocal();
                if (rocola.pendiente()) ui.postDelayed(rocola::siguiente, 800);
                avisar();
                return true;
            });
            p.prepareAsync();
        } catch (Exception e) {
            reg("no se pudo abrir el archivo: " + e);
            fallo = "No se pudo poner \"" + g.optString("t") + "\"";
            soltarLocal();
        }
        avisar();
    }

    private void soltarLocal() {
        MediaPlayer p = mp;
        mp = null;
        local = null;
        if (p != null) { try { p.stop(); } catch (Exception ignored) { } try { p.release(); } catch (Exception ignored) { } }
    }

    /** Pausar, seguir, siguiente o anterior cuando suena un archivo guardado. false si la orden no es para él */
    private boolean ordenLocal(String op) {
        try {
            switch (op) {
                case "play": localPausa = false; mp.start(); break;
                case "pausa": localPausa = true; mp.pause(); break;
                case "siguiente": if (rocola.pendiente()) rocola.siguiente(); else soltarLocal(); break;
                case "anterior": mp.seekTo(0); if (!localPausa) mp.start(); break;
                default: return false;
            }
        } catch (Exception e) { soltarLocal(); }
        avisar();
        return true;
    }

    /** Mientras habla la bolirana, la música guardada baja (Android solo baja la de otras apps) */
    public void volumen(boolean baja) { bajo = baja; volumenLocal(); }

    private void volumenLocal() { try { if (mp != null) { float v = bajo ? .25f : 1f; mp.setVolume(v, v); } } catch (Exception ignored) { } }

    /** La carátula de la canción guardada, en pequeño */
    private String caraLocal() {
        String id = local.optString("id");
        if (id.equals(caraLocalDe)) return caraLocalV;
        caraLocalDe = id;
        caraLocalV = "";
        byte[] b = guardada.cara(id);
        if (b == null) return "";
        try {
            Bitmap g = BitmapFactory.decodeByteArray(b, 0, b.length);
            if (g == null) return "";
            int n = 112;
            Bitmap p = Bitmap.createScaledBitmap(g, n, n, true);
            ByteArrayOutputStream s = new ByteArrayOutputStream();
            p.compress(Bitmap.CompressFormat.JPEG, 74, s);
            caraLocalV = "data:image/jpeg;base64," + Base64.encodeToString(s.toByteArray(), Base64.NO_WRAP);
        } catch (Throwable e) { caraLocalV = ""; }
        return caraLocalV;
    }

    // ------------------------------------------------------------------ aviso a la pantalla y a los celulares

    private final Runnable avisa = this::emitir;

    private void emitir() {
        String j = armar();
        if (j.equals(ultimo)) return;
        ultimo = j;
        oyente.cambio(j);
    }

    /** Al cambiar de canción Android manda varios avisos seguidos: se juntan en uno */
    private void avisar() { ui.removeCallbacks(avisa); ui.postDelayed(avisa, 250); }

    private static String texto(MediaMetadata m, String... claves) {
        for (String k : claves) {
            CharSequence v = m.getText(k);
            if (v != null && v.toString().trim().length() > 0) return v.toString().replace('\u2028', ' ').replace('\u2029', ' ').trim();
        }
        return "";
    }

    private String armar() {
        try {
            JSONObject o = new JSONObject();
            o.put("permiso", escuchando);
            if (sinPantalla) o.put("sinPantalla", true);
            if (escuchando && faltaVolver()) o.put("faltaVolver", true);
            if (fallo.length() > 0) o.put("fallo", fallo);
            if (vistas.length() > 0) o.put("vistas", vistas);
            if (hecha.length() > 0) o.put("hecha", hecha);
            if (local != null) {
                // Suena un archivo guardado en la máquina
                suenaAhora = false;
                o.put("local", true).put("titulo", local.optString("t")).put("artista", local.optString("a")).put("suena", localSuena());
                String c = caraLocal();
                if (c.length() > 0) o.put("cara", c);
                return o.toString();
            }
            suenaAhora = suena(actual);
            MediaMetadata m = actual == null ? null : actual.getMetadata();
            String t = m == null ? "" : texto(m, MediaMetadata.METADATA_KEY_TITLE, MediaMetadata.METADATA_KEY_DISPLAY_TITLE);
            if (t.length() > 0) {
                String a = texto(m, MediaMetadata.METADATA_KEY_ARTIST, MediaMetadata.METADATA_KEY_ALBUM_ARTIST, MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE);
                o.put("titulo", t);
                o.put("artista", a);
                o.put("suena", suena(actual));
                String c = caratula(m, t + "|" + a);
                if (c.length() > 0) o.put("cara", c);
            }
            return o.toString();
        } catch (Exception e) { return "{\"permiso\":" + escuchando + "}"; }
    }

    /** La carátula en pequeño (unos 4 KB), lista para mostrarse */
    private String caratula(MediaMetadata m, String cancion) {
        Bitmap b = null;
        for (String k : new String[]{MediaMetadata.METADATA_KEY_ALBUM_ART, MediaMetadata.METADATA_KEY_ART, MediaMetadata.METADATA_KEY_DISPLAY_ICON}) {
            b = m.getBitmap(k);
            if (b != null) break;
        }
        if (b == null || b.getWidth() < 8) return "";
        String de = cancion + "|" + b.getWidth() + "|" + b.getGenerationId();
        if (de.equals(caraDe)) return cara;
        try {
            int n = 112, l = Math.min(b.getWidth(), b.getHeight()), x = (b.getWidth() - l) / 2, y = (b.getHeight() - l) / 2;
            Bitmap p = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(p);
            cv.drawColor(Color.BLACK);
            cv.drawBitmap(b, new Rect(x, y, x + l, y + l), new Rect(0, 0, n, n), new Paint(Paint.FILTER_BITMAP_FLAG));
            ByteArrayOutputStream s = new ByteArrayOutputStream();
            p.compress(Bitmap.CompressFormat.JPEG, 74, s);
            p.recycle();
            cara = "data:image/jpeg;base64," + Base64.encodeToString(s.toByteArray(), Base64.NO_WRAP);
            caraDe = de;
        } catch (Throwable e) { cara = ""; }
        return cara;
    }

    public void cerrar() { ui.removeCallbacks(guardarLaQueSuena); AyudaSpotify.alCambiar = null; soltarLocal(); OyeMusica.alConectar = null; ui.removeCallbacks(avisa); ui.removeCallbacks(comprueba); ui.removeCallbacks(fin); ui.removeCallbacks(esperaPermiso); ui.removeCallbacks(esperaVolver); ui.removeCallbacks(volver); ui.removeCallbacks(seguirRevisando); if (encima != null) encima.soltar(); dejar(); }
}
