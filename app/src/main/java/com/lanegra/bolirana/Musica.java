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
        r.ponerReproductor(x -> ui.post(() -> tocar(x)));
        oyente = o;
        servicio = new ComponentName(c, OyeMusica.class);
        OyeMusica.alConectar = () -> ui.post(this::revisar);
        ui.post(this::revisar);
    }

    public String estado() { return ultimo; }

    // ------------------------------------------------------------------ registro de lo que pasó al poner canciones (/api/musica/diag)
    private static final java.util.ArrayDeque<String> REG = new java.util.ArrayDeque<>();

    static void reg(String s) {
        String h = new java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.ROOT).format(new java.util.Date());
        synchronized (REG) { REG.addLast(h + "  " + s); while (REG.size() > 120) REG.removeFirst(); }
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
        }
        avisar();
    }

    private final MediaController.Callback oye = new MediaController.Callback() {
        @Override public void onMetadataChanged(MediaMetadata m) { reg("cambió canción: " + describir(actual)); cambioCancion(); avisar(); }
        @Override public void onSessionDestroyed() { soltar(); buscarOtra(); }

        @Override
        public void onPlaybackStateChanged(PlaybackState s) {
            long ahora = SystemClock.elapsedRealtime();
            int e = s == null ? PlaybackState.STATE_NONE : s.getState();
            reg("estado reproducción: " + e);
            if ((e == PlaybackState.STATE_PAUSED || e == PlaybackState.STATE_STOPPED) && sonabaAlPedir && ahora - pedidoT < 1500 && ahora - ordenT > 2500) {
                // Se detuvo justo cuando habló la bolirana (no la pausó nadie): sigue sonando
                paradas++;
                sonabaAlPedir = false;
                ui.postDelayed(() -> { try { if (actual != null) actual.getTransportControls().play(); } catch (Exception ignored) { } }, 200);
            }
            if (!suena(actual)) buscarOtra();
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
    private JSONObject pedida;         // la última canción que se mandó a poner
    private long pedidaT;
    private String antesDe = "", conTitulo = "";   // título que sonaba al pedirla, y el que quedó sonando por ella
    private boolean intentoApp;
    private volatile String fallo = "";

    public boolean sonando() { return suenaAhora || localSuena(); }
    private volatile boolean suenaAhora;

    private String tituloActual() { MediaMetadata m = actual == null ? null : actual.getMetadata(); return m == null ? "" : texto(m, MediaMetadata.METADATA_KEY_TITLE, MediaMetadata.METADATA_KEY_DISPLAY_TITLE); }

    private MediaController deSpotify() {
        if (escuchando) try { for (MediaController m : sesiones.getActiveSessions(servicio)) if (SPOTIFY.equals(m.getPackageName())) return m; } catch (Exception ignored) { }
        return null;
    }

    private static Bundle datosDe(JSONObject c) {
        Bundle b = new Bundle();
        b.putString(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/audio");
        b.putString(MediaStore.EXTRA_MEDIA_TITLE, c.optString("t"));
        if (c.optString("a").length() > 0) b.putString(MediaStore.EXTRA_MEDIA_ARTIST, c.optString("a"));
        if (c.optString("al").length() > 0) b.putString(MediaStore.EXTRA_MEDIA_ALBUM, c.optString("al"));
        return b;
    }

    /** Le pide a Spotify esa canción, igual que cuando se le dice por voz al teléfono */
    private void tocar(JSONObject c) {
        JSONObject g = guardada == null ? null : guardada.buscar(c);
        reg("poner \"" + c.optString("t") + "\" de " + c.optString("a") + (g == null ? " · no está guardada" : " · guardada: " + g.optString("f") + (guardada.archivo(g).isFile() ? "" : " (falta el archivo)")));
        if (g != null && guardada.archivo(g).isFile()) { tocarGuardada(g); return; }
        soltarLocal();
        pedida = c;
        pedidaT = ordenT = SystemClock.elapsedRealtime();
        antesDe = tituloActual();
        conTitulo = "";
        intentoApp = false;
        fallo = "";
        MediaController m = deSpotify();
        reg("permiso=" + permiso() + " escuchando=" + escuchando + " Spotify: " + describir(m));
        if (m == null) { porLaApp(c); return; }
        if (actual == null || !m.getSessionToken().equals(actual.getSessionToken())) { soltar(); actual = m; actual.registerCallback(oye, ui); }
        try { m.getTransportControls().playFromSearch((c.optString("t") + " " + c.optString("a")).trim(), datosDe(c)); reg("pedida a Spotify (playFromSearch)"); } catch (Exception e) { reg("playFromSearch falló: " + e); porLaApp(c); return; }
        ui.removeCallbacks(comprueba);
        ui.postDelayed(comprueba, 6000);
    }

    /** Spotify estaba cerrado o no atendió: se le abre con la canción y enseguida se vuelve al juego */
    private void porLaApp(JSONObject c) {
        intentoApp = true;
        Intent i = new Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH).setPackage(SPOTIFY).putExtras(datosDe(c)).putExtra(SearchManager.QUERY, (c.optString("t") + " " + c.optString("a")).trim()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { ctx.startActivity(i); reg("abierta la app de Spotify con la búsqueda"); } catch (Exception e) { reg("no se pudo abrir Spotify: " + e); fallo = "Spotify no está instalado en la máquina"; avisar(); return; }
        ui.postDelayed(this::volverAlJuego, 3500);
        ui.removeCallbacks(comprueba);
        ui.postDelayed(comprueba, 9000);
    }

    private void volverAlJuego() {
        try { ctx.startActivity(new Intent(ctx, MaquinaActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { }
    }

    private final Runnable comprueba = this::comprobar;

    private void comprobar() {
        if (mp != null || pedida == null || conTitulo.length() > 0) return;
        String t = tituloActual();
        reg("comprobar: " + describir(actual) + " antes=\"" + antesDe + "\"");
        if (suena(actual) && (Rocola.mismoTitulo(t, pedida.optString("t")) || (t.length() > 0 && !t.equals(antesDe)))) { conTitulo = t; vigilarFin(); return; }
        if (!intentoApp) { porLaApp(pedida); return; }
        fallo = "Spotify no puso \"" + pedida.optString("t") + "\"";
        avisar();
    }

    /** Cambió la canción. Si terminó (o la saltaron en Spotify) la que estaba y hay cola, sigue la cola */
    private void cambioCancion() {
        if (mp != null) return;
        String t = tituloActual();
        if (t.isEmpty()) return;
        long desde = SystemClock.elapsedRealtime() - pedidaT;
        if (pedida != null && conTitulo.isEmpty()) {
            if (!t.equals(antesDe) || Rocola.mismoTitulo(t, pedida.optString("t"))) { conTitulo = t; fallo = ""; }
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

    /** Un instante antes de que se acabe la canción se pide la que sigue, para que no alcance a empezar otra */
    private void vigilarFin() {
        ui.removeCallbacks(fin);
        if (mp != null) return;
        if (!rocola.pendiente() || !suena(actual)) return;
        long falta = faltaMs();
        if (falta > 0) ui.postDelayed(fin, Math.max(200, Math.min(falta - 900, 20000)));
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
        if (falta > 0 && falta <= 1300 && SystemClock.elapsedRealtime() - pedidaT > 8000) { rocola.siguiente(); return; }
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
            if (fallo.length() > 0) o.put("fallo", fallo);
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

    public void cerrar() { soltarLocal(); OyeMusica.alConectar = null; ui.removeCallbacks(avisa); ui.removeCallbacks(comprueba); ui.removeCallbacks(fin); ui.removeCallbacks(esperaPermiso); dejar(); }
}
