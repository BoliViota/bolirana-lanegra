package com.lanegra.bolirana;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.wifi.SoftApConfiguration;
import android.net.wifi.WifiConfiguration;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * El juego que corre en la máquina:
 *  - servidor WiFi (puerto 8080) y Bluetooth para el control desde el celular
 *  - juego a pantalla completa (HTML) con las teclas del hardware
 *  - voz sintetizada en español, inglés o francés
 *  - cámara para la foto del jugador y red WiFi propia cuando no hay router
 */
public class MaquinaActivity extends Activity implements Servidor.Oyente {

    private static final int REQ_PERMISOS = 20;
    private static final int REQ_RED = 21;

    private WebView web;
    private Servidor servidor;
    private ServidorBT servidorBT;
    private TextToSpeech tts;
    private boolean ttsListo;
    private String idiomaVoz = "es";
    private final Handler ui = new Handler(Looper.getMainLooper());
    private WifiManager.LocalOnlyHotspotReservation reservaRed;
    private String redSsid, redClave;
    private PermissionRequest permisoCamaraPendiente;

    private Actualizador actualizador;
    private android.content.BroadcastReceiver receptorBt;
    private static final int REQ_VISIBLE = 22;
    private int toquesSalida = 0;
    private long primerToque = 0;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        actualizador = new Actualizador(this, "Bolirana-Maquina.apk",
                o -> js("window.BL&&BL.actualizacion&&BL.actualizacion(" + o.toString() + ")"));
        servidor = new Servidor(this, this);
        servidor.iniciar();
        servidorBT = new ServidorBT(servidor);
        musica = new Musica(this, servidor.rocola, servidor.guardada, j -> { servidor.avisarCambio(); js("window.BL&&BL.musica&&BL.musica(" + j + ")"); });
        // DMusic: la máquina baja las canciones de la rocola para que suenen sin internet
        // Una sola en todo el proceso: si la pantalla se reinicia, la descarga en curso sigue
        if (dmusic == null) dmusic = new DescargasMusica(servidor.guardada, new NavegadorOculto(getApplicationContext()), new RedHttp(), null);
        dmusic.oyente(servidor::avisarCambio);
        DescargasMusica.registro = Musica::reg;   // los pasos de DMusic salen en el "Detalle" de la pestaña Música
        // Toda canción que se pone se guarda sola en la máquina. Se espera un momento para que primero arranque en
        // Spotify (la descarga no le quita velocidad) y no se baja si queda poco espacio
        Musica.alPonerSinGuardar = c -> new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
            DescargasMusica d = dmusic; if (d == null) return;
            new Thread(() -> {
                try {
                    if (servidor.guardada.datos().optLong("libre", Long.MAX_VALUE) < 500L * 1024 * 1024) { Musica.reg("DMusic: no se guarda sola \"" + c.optString("t") + "\": queda poco espacio"); return; }
                    JSONObject r = d.bajar(new JSONObject().put("cancion", c));
                    if (r.optInt("nuevas") > 0) Musica.reg("DMusic: se guarda sola \"" + c.optString("t") + "\"");
                } catch (Exception e) { Musica.reg("DMusic: no se pudo guardar sola: " + e.getMessage()); }
            }, "guardar-sola").start();
        }, ESPERA_GUARDAR_SOLA_MS);
        servidor.descargas = dmusic;
        // El control por Bluetooth se levanta solo cuando se prende el Bluetooth (aunque se prenda después)
        receptorBt = new android.content.BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                int e = i.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR);
                if (e == BluetoothAdapter.STATE_ON) servidorBT.iniciar();
                else if (e == BluetoothAdapter.STATE_TURNING_OFF || e == BluetoothAdapter.STATE_OFF) servidorBT.detener();
                js("window.BL&&BL.redCambio()");
            }
        };
        registerReceiver(receptorBt, new android.content.IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED));
        pedirPermisos();

        tts = new TextToSpeech(this, estado -> {
            if (estado == TextToSpeech.SUCCESS) {
                ponerIdiomaVoz(idiomaVoz);
                ttsListo = true;
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { }
                    @Override public void onDone(String id) { avisarFinVoz(id); }
                    @Override public void onError(String id) { avisarFinVoz(id); }
                    @Override public void onStop(String id, boolean interrumpido) { avisarFinVoz(id); }
                });
            }
        });

        WebView.setWebContentsDebuggingEnabled(false);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // Fotos y fondos quedan en memoria (cada archivo dice si se puede guardar). Al instalar otra versión se empieza limpio
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        String version = actualizador.nombreVersion();
        if (!version.equals(Prefs.de(this).getString("cacheDe", ""))) { web.clearCache(true); Prefs.de(this).edit().putString("cacheDe", version).apply(); }
        // La pantalla y el sonido del juego tienen prioridad sobre lo demás que corra en la cajita
        if (android.os.Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.setWebViewClient(new WebViewClient() {
            // Si el motor de la pantalla (WebView) se cae, la app se reinicia sola en vez de cerrarse
            @android.annotation.TargetApi(26)
            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                if (web == v) web = null;
                try { v.destroy(); } catch (Exception ignored) { }
                ui.post(() -> recreate());
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /** Sin el recuadro gris que Android pone en los videos mientras cargan */
            @Override
            public android.graphics.Bitmap getDefaultVideoPoster() { return android.graphics.Bitmap.createBitmap(1, 1, android.graphics.Bitmap.Config.ARGB_8888); }

            @Override
            public void onPermissionRequest(PermissionRequest req) {
                // Solo la página propia (servidor local) puede usar la cámara y el micrófono (grabar voces)
                String origen = req.getOrigin() != null ? req.getOrigin().getHost() : "";
                if (!"127.0.0.1".equals(origen)) { req.deny(); return; }
                String falta = permisoDe(req);
                if (falta == null) {
                    req.grant(req.getResources());
                } else {
                    if (permisoCamaraPendiente != null) try { permisoCamaraPendiente.deny(); } catch (Exception ignored) { }
                    permisoCamaraPendiente = req;
                    if (Build.VERSION.SDK_INT >= 23) requestPermissions(new String[]{falta}, REQ_PERMISOS);
                }
            }
        });
        web.addJavascriptInterface(new Puente(), "AndroidBL");
        web.setFocusable(false);
        web.setFocusableInTouchMode(false);
        setContentView(web);
        ui.postDelayed(() -> { if (web != null) web.loadUrl("http://127.0.0.1:" + Servidor.PUERTO + "/juego/"); }, 400);
        pantallaCompleta();
    }

    // ------------------------------------------------------------------ permisos

    private boolean tienePermiso(String p) {
        return Build.VERSION.SDK_INT < 23 || checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED;
    }

    private void pedirPermisos() {
        List<String> faltan = new ArrayList<>();
        if (!tienePermiso(Manifest.permission.CAMERA)) faltan.add(Manifest.permission.CAMERA);
        if (Build.VERSION.SDK_INT >= 31 && !tienePermiso(Manifest.permission.BLUETOOTH_CONNECT)) faltan.add(Manifest.permission.BLUETOOTH_CONNECT);
        if (Build.VERSION.SDK_INT >= 23 && !faltan.isEmpty()) requestPermissions(faltan.toArray(new String[0]), REQ_PERMISOS);
        else { encenderBluetooth(); servidorBT.iniciar(); }
    }

    /** El permiso de Android que le falta a lo que pide la pantalla (cámara o micrófono), o null si ya está */
    private String permisoDe(PermissionRequest req) {
        for (String r : req.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && !tienePermiso(Manifest.permission.CAMERA)) return Manifest.permission.CAMERA;
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && !tienePermiso(Manifest.permission.RECORD_AUDIO)) return Manifest.permission.RECORD_AUDIO;
        }
        return null;
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] permisos, int[] resultados) {
        super.onRequestPermissionsResult(req, permisos, resultados);
        if (req == REQ_PERMISOS) {
            encenderBluetooth();
            servidorBT.iniciar();
            if (permisoCamaraPendiente != null) {
                if (permisoDe(permisoCamaraPendiente) == null) permisoCamaraPendiente.grant(permisoCamaraPendiente.getResources());
                else permisoCamaraPendiente.deny();
                permisoCamaraPendiente = null;
            }
            js("window.BL&&BL.redCambio()");
        } else if (req == REQ_RED) {
            // Solo si lo aceptaron: si no, volvería a pedir el permiso sin parar
            if (resultados.length > 0 && resultados[0] == PackageManager.PERMISSION_GRANTED) encenderRed();
            else aviso("Sin permiso no se puede crear la red propia");
        } else if (req == REQ_VISIBLE) {
            if (tienePermiso(Manifest.permission.BLUETOOTH_CONNECT) && tienePermiso(Manifest.permission.BLUETOOTH_ADVERTISE)) bluetoothVisible();
            else aviso("Sin permiso de Bluetooth: no se puede hacer visible");
        }
    }

    @Override
    public void onWindowFocusChanged(boolean foco) {
        super.onWindowFocusChanged(foco);
        if (foco) pantallaCompleta();
    }

    @SuppressWarnings("deprecation")
    private void pantallaCompleta() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    // ------------------------------------------------------------------ teclas del hardware

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int c = e.getKeyCode();
        if (c == KeyEvent.KEYCODE_VOLUME_UP || c == KeyEvent.KEYCODE_VOLUME_DOWN || c == KeyEvent.KEYCODE_VOLUME_MUTE) {
            return super.dispatchKeyEvent(e);
        }
        if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) {
            if (c == KeyEvent.KEYCODE_BACK || c == KeyEvent.KEYCODE_ESCAPE) revisarSalida();
            String nombre = KeyEvent.keyCodeToString(c);
            servidor.registrarTecla(nombre);
            js("window.BL&&BL.tecla(" + JSONObject.quote(nombre) + ")");
        } else if (e.getAction() == KeyEvent.ACTION_UP) {
            // Al soltar: permite detectar los dos botones mantenidos (volver al inicio / menú del operador)
            js("window.BL&&BL.teclaArriba&&BL.teclaArriba(" + JSONObject.quote(KeyEvent.keyCodeToString(c)) + ")");
        }
        return true;
    }

    private void revisarSalida() {
        long ahora = System.currentTimeMillis();
        if (ahora - primerToque > 3000) { primerToque = ahora; toquesSalida = 0; }
        if (++toquesSalida >= 5) {
            toquesSalida = 0;
            // Salida de emergencia: deja de ser pantalla de inicio y cierra el juego
            usarComoInicio(false);
            finish();
        }
    }

    // ------------------------------------------------------------------ acciones desde el celular

    @Override
    public void accionMaquina(String accion, JSONObject datos) {
        ui.post(() -> {
            switch (accion) {
                case "launcher": usarComoInicio(datos.optBoolean("activar", false)); break;
                case "redPropia": if (datos.optBoolean("activar", false)) encenderRed(); else apagarRed(); break;
                case "salir": usarComoInicio(false); finish(); break;
                case "actualizar": actualizador.instalar(); break;
                case "buscarActualizacion": actualizador.buscar(); break;
                case "bluetoothVisible": bluetoothVisible(); break;
                case "musicaCola": if (musica != null) musica.colaCambio(); break;
                case "musica": if (musica != null) musica.orden(datos.optString("op")); break;
            }
        });
    }

    @SuppressLint("MissingPermission")
    @Override
    public String nombreBluetooth() {
        try {
            BluetoothAdapter bt = BluetoothAdapter.getDefaultAdapter();
            if (bt == null || !bt.isEnabled()) return "";
            if (Build.VERSION.SDK_INT >= 31 && !tienePermiso(Manifest.permission.BLUETOOTH_CONNECT)) return "";
            String n = bt.getName();
            return n == null ? "" : n;
        } catch (Exception e) {
            return "";
        }
    }

    private void usarComoInicio(boolean activar) {
        getPackageManager().setComponentEnabledSetting(
                new ComponentName(this, getPackageName() + ".Lanzador"),
                activar ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                PackageManager.DONT_KILL_APP);
        if (activar) {
            Intent i = new Intent(Intent.ACTION_MAIN);
            i.addCategory(Intent.CATEGORY_HOME);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { startActivity(Intent.createChooser(i, "Pantalla de inicio")); } catch (Exception ignored) { }
        }
    }

    // ------------------------------------------------------------------ Bluetooth
    /**
     * Prende el Bluetooth al arrancar, solo donde se puede hacer en silencio (hasta Android 12). En Android 13+
     * el sistema abriría una ventana encima del juego en cada arranque: ahí se prende desde el Menú del operador.
     */
    @SuppressWarnings("deprecation")
    @SuppressLint("MissingPermission")
    private void encenderBluetooth() {
        try {
            BluetoothAdapter bt = BluetoothAdapter.getDefaultAdapter();
            if (bt == null || bt.isEnabled()) return;
            if (Build.VERSION.SDK_INT >= 31 && !tienePermiso(Manifest.permission.BLUETOOTH_CONNECT)) return;
            if (Build.VERSION.SDK_INT < 33) bt.enable();
        } catch (Exception ignored) { }
    }

    /** Hace visible la máquina 5 minutos para que el celular la encuentre por Bluetooth (con nombre reconocible) */
    @SuppressLint("MissingPermission")
    private void bluetoothVisible() {
        BluetoothAdapter bt = BluetoothAdapter.getDefaultAdapter();
        if (bt == null) { aviso("Esta máquina no tiene Bluetooth"); return; }
        if (Build.VERSION.SDK_INT >= 31 && (!tienePermiso(Manifest.permission.BLUETOOTH_CONNECT) || !tienePermiso(Manifest.permission.BLUETOOTH_ADVERTISE))) {
            requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_ADVERTISE}, REQ_VISIBLE);
            return;
        }
        try {
            String n = bt.getName();
            if (n == null || !n.toLowerCase(Locale.ROOT).contains("bolirana")) bt.setName("Bolirana LaNegra");
        } catch (Exception ignored) { }
        try {
            Intent i = new Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE);
            i.putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 300);
            startActivityForResult(i, REQ_VISIBLE);
            if (bt.isEnabled()) servidorBT.iniciar();
        } catch (Exception e) {
            aviso("No se pudo hacer visible el Bluetooth");
        }
        ui.postDelayed(() -> js("window.BL&&BL.redCambio()"), 1500);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_VISIBLE) return;
        if (res == RESULT_CANCELED) aviso("No se aceptó: la máquina no quedó visible");
        else { servidorBT.iniciar(); aviso("Bluetooth visible 5 minutos: en el celular busca la máquina"); }
        js("window.BL&&BL.redCambio()");
    }

    // ------------------------------------------------------------------ red WiFi propia (sin router)

    private void encenderRed() {
        if (Build.VERSION.SDK_INT < 26) { aviso("Tu Android no permite crear la red propia. Usa Bluetooth."); return; }
        String permiso = Build.VERSION.SDK_INT >= 33 ? Manifest.permission.NEARBY_WIFI_DEVICES : Manifest.permission.ACCESS_FINE_LOCATION;
        if (!tienePermiso(permiso)) { requestPermissions(new String[]{permiso}, REQ_RED); return; }
        if (reservaRed != null) return;
        WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        try {
            wm.startLocalOnlyHotspot(new WifiManager.LocalOnlyHotspotCallback() {
                @Override
                public void onStarted(WifiManager.LocalOnlyHotspotReservation reserva) {
                    reservaRed = reserva;
                    if (Build.VERSION.SDK_INT >= 30) {
                        SoftApConfiguration c = reserva.getSoftApConfiguration();
                        redSsid = c.getSsid();
                        redClave = c.getPassphrase();
                    } else {
                        @SuppressWarnings("deprecation") WifiConfiguration c = reserva.getWifiConfiguration();
                        redSsid = c != null ? c.SSID : "";
                        redClave = c != null ? c.preSharedKey : "";
                    }
                    js("window.BL&&BL.redCambio()");
                }
                @Override public void onStopped() { reservaRed = null; redSsid = null; js("window.BL&&BL.redCambio()"); }
                @Override public void onFailed(int razon) { aviso("No se pudo crear la red (" + razon + "). Apaga el WiFi compartido o usa Bluetooth."); }
            }, ui);
        } catch (Exception e) {
            aviso("No se pudo crear la red. Enciende la ubicación en los ajustes de la máquina");
        }
    }

    private void apagarRed() {
        if (reservaRed != null) { reservaRed.close(); reservaRed = null; redSsid = null; js("window.BL&&BL.redCambio()"); }
    }

    private void aviso(String t) {
        js("window.BL&&BL.remoto({accion:'aviso',texto:" + JSONObject.quote(t) + "})");
    }

    // ------------------------------------------------------------------ voz

    private void ponerIdiomaVoz(String id) {
        Locale[] op = "en".equals(id) ? new Locale[]{Locale.US, Locale.ENGLISH}
                : "fr".equals(id) ? new Locale[]{Locale.FRANCE, Locale.FRENCH}
                : new Locale[]{new Locale("es", "CO"), new Locale("es", "US"), new Locale("es", "ES"), new Locale("es")};
        for (Locale l : op) {
            int r = tts.setLanguage(l);
            if (r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED) return;
        }
    }

    private void avisarFinVoz(String id) { js("window.BL&&BL.vozFin(" + JSONObject.quote(id) + ")"); }

    private void js(String codigo) {
        ui.post(() -> { if (web != null) web.evaluateJavascript(codigo, null); });
    }

    // ------------------------------------------------------------------ música de otra app detrás (Spotify)
    private Musica musica;
    private static DescargasMusica dmusic;
    private static final long ESPERA_GUARDAR_SOLA_MS = 8000;
    @Override public String musica() { return musica == null ? null : musica.estado(); }
    @Override public boolean musicaSuena() { return musica != null && musica.sonando(); }

    @Override
    protected void onPause() { alFrente = false; super.onPause(); }

    /** La actividad del juego es la de adelante (no Spotify) */
    boolean alFrente;
    /** La pantalla del juego: se pasa por encima de Spotify mientras se busca o se pone una canción */
    android.view.View pantallaJuego() { return web; }

    @Override
    protected void onResume() { super.onResume(); alFrente = true; if (musica != null) musica.revisar(); }

    private Object pedidoAudio;
    private final android.media.AudioManager.OnAudioFocusChangeListener oyeAudio = f -> { };
    private final Runnable subirMusica = () -> bajarMusica(false);

    /** Baja el volumen de la otra app mientras habla la bolirana (sin pausarla) y lo devuelve al terminar */
    @SuppressWarnings("deprecation")
    private void bajarMusica(boolean baja) {
        ui.removeCallbacks(subirMusica);
        if (musica != null) musica.volumen(baja);   // la música guardada (archivo propio) se baja a mano
        if (baja && musica != null) { if (!musica.sePuedeBajar()) return; musica.alPedirBajar(); }
        try {
            android.media.AudioManager am = (android.media.AudioManager) getSystemService(AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= 26) {
                if (pedidoAudio == null) pedidoAudio = new android.media.AudioFocusRequest.Builder(android.media.AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                        .setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_GAME)
                                .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                        .setOnAudioFocusChangeListener(oyeAudio).build();
                android.media.AudioFocusRequest r = (android.media.AudioFocusRequest) pedidoAudio;
                if (baja) am.requestAudioFocus(r); else am.abandonAudioFocusRequest(r);
            } else if (baja) am.requestAudioFocus(oyeAudio, android.media.AudioManager.STREAM_MUSIC, android.media.AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
            else am.abandonAudioFocus(oyeAudio);
        } catch (Exception ignored) { }
        // Por si la pantalla se reinicia en plena voz: la música nunca queda baja para siempre
        if (baja) ui.postDelayed(subirMusica, 60000);
    }

    /** Métodos que el juego (JavaScript) puede llamar. */
    public class Puente {
        @JavascriptInterface public boolean vozLista() { return ttsListo; }

        @JavascriptInterface
        public void hablar(String texto, String id, float tono, float velocidad, float volumen) {
            if (!ttsListo) { avisarFinVoz(id); return; }
            tts.setPitch(tono <= 0 ? 1f : tono);
            tts.setSpeechRate(velocidad <= 0 ? 1f : velocidad);
            Bundle p = new Bundle();
            p.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, volumen)));
            tts.speak(texto, TextToSpeech.QUEUE_ADD, p, id);
        }

        @JavascriptInterface public String musica() { String m = MaquinaActivity.this.musica(); return m == null ? "" : m; }
        @JavascriptInterface public void bajarMusica(boolean baja) { ui.post(() -> MaquinaActivity.this.bajarMusica(baja)); }

        /** Brillo de la pantalla mientras se ve la bolirana (0.05 a 1). No cambia el del resto de la tablet ni pide permisos */
        @JavascriptInterface
        public void brillo(float v) {
            final float b = v >= 0.05f && v <= 1f ? v : 1f;
            ui.post(() -> {
                WindowManager.LayoutParams p = getWindow().getAttributes();
                if (p.screenBrightness == b) return;
                p.screenBrightness = b;
                getWindow().setAttributes(p);
            });
        }

        @JavascriptInterface public void callar() { if (ttsListo) tts.stop(); }

        @JavascriptInterface
        public void idioma(String id) {
            if (id == null || id.equals(idiomaVoz)) return;
            idiomaVoz = id;
            if (ttsListo) ponerIdiomaVoz(id);
        }

        @JavascriptInterface public String ip() { return Red.ipLocal(); }
        @JavascriptInterface public String nombreBluetooth() { return MaquinaActivity.this.nombreBluetooth(); }

        @JavascriptInterface
        public String redPropiaInfo() {
            if (redSsid == null) return "";
            try {
                JSONObject o = new JSONObject();
                o.put("ssid", redSsid.replace("\"", ""));
                o.put("clave", redClave == null ? "" : redClave);
                return o.toString();
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface public void bluetoothVisible() { ui.post(MaquinaActivity.this::bluetoothVisible); }

        @JavascriptInterface
        public void redPropia(boolean activar) { ui.post(() -> { if (activar) encenderRed(); else apagarRed(); }); }

        @JavascriptInterface public int version() { return Build.VERSION.SDK_INT; }

        // ---- actualizaciones por internet (GitHub)
        @JavascriptInterface public void actualizacionBuscar() { actualizador.buscar(); }
        @JavascriptInterface public void actualizacionInstalar() { actualizador.instalar(); }
        @JavascriptInterface public String versionApp() { return actualizador.nombreVersion(); }
    }

    @Override
    protected void onDestroy() {
        bajarMusica(false);
        if (musica != null) { musica.cerrar(); musica = null; }
        if (dmusic != null) dmusic.oyente(null);
        apagarRed();
        if (receptorBt != null) { try { unregisterReceiver(receptorBt); } catch (Exception ignored) { } receptorBt = null; }
        if (actualizador != null) actualizador.cerrar();
        if (servidorBT != null) servidorBT.detener();
        if (servidor != null) servidor.detener();
        if (tts != null) tts.shutdown();
        ui.removeCallbacksAndMessages(null);
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
