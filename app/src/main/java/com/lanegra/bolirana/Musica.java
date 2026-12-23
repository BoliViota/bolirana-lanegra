package com.lanegra.bolirana;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Base64;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.List;

/**
 * La música que suena detrás en la máquina (Spotify u otra app): qué canción es, y pausar, seguir, adelantar o devolver.
 * Usa los controles de música de Android, los mismos del bloqueo de pantalla: no pide cuentas ni claves.
 */
public class Musica {
    public interface Oyente { void cambio(String json); }

    private final Context ctx;
    private final Oyente oyente;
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

    public Musica(Context c, Oyente o) {
        ctx = c;
        oyente = o;
        servicio = new ComponentName(c, OyeMusica.class);
        OyeMusica.alConectar = () -> ui.post(this::revisar);
        ui.post(this::revisar);
    }

    public String estado() { return ultimo; }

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
        }
        avisar();
    }

    private final MediaController.Callback oye = new MediaController.Callback() {
        @Override public void onMetadataChanged(MediaMetadata m) { avisar(); }
        @Override public void onSessionDestroyed() { soltar(); buscarOtra(); }

        @Override
        public void onPlaybackStateChanged(PlaybackState s) {
            long ahora = SystemClock.elapsedRealtime();
            int e = s == null ? PlaybackState.STATE_NONE : s.getState();
            if ((e == PlaybackState.STATE_PAUSED || e == PlaybackState.STATE_STOPPED) && sonabaAlPedir && ahora - pedidoT < 1500 && ahora - ordenT > 2500) {
                // Se detuvo justo cuando habló la bolirana (no la pausó nadie): sigue sonando
                paradas++;
                sonabaAlPedir = false;
                ui.postDelayed(() -> { try { if (actual != null) actual.getTransportControls().play(); } catch (Exception ignored) { } }, 200);
            }
            if (!suena(actual)) buscarOtra();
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
        ordenT = SystemClock.elapsedRealtime();
        if (actual == null) buscarOtra();
        if (actual == null) return;
        try {
            MediaController.TransportControls t = actual.getTransportControls();
            switch (op) {
                case "play": t.play(); break;
                case "pausa": t.pause(); break;
                case "siguiente": t.skipToNext(); break;
                case "anterior": t.skipToPrevious(); break;
            }
        } catch (Exception ignored) { }
    }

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

    public void cerrar() { OyeMusica.alConectar = null; ui.removeCallbacks(avisa); ui.removeCallbacks(esperaPermiso); dejar(); }
}
