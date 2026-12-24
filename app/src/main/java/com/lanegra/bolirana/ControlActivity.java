package com.lanegra.bolirana;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.MediaRecorder;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.view.ViewGroup;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Modo CONTROL (celular). Muestra el panel (incluido en la app) y lo conecta con la máquina
 * por WiFi (HTTP) o por Bluetooth (RFCOMM). El panel pide todo con Nativo.pedir(...).
 */
public class ControlActivity extends Activity {

    private static final int REQ_ARCHIVO = 10;
    private static final int REQ_PERMISOS = 11;
    private static final int REQ_GUARDAR = 12;
    private static final int REQ_BUSCAR = 13;
    private android.content.BroadcastReceiver receptorBusqueda;
    private final java.util.LinkedHashMap<String, String> hallados = new java.util.LinkedHashMap<>();
    private final Object candadoBt = new Object();
    private final Runnable finBusqueda = () -> terminarBusqueda(true);

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService hilos = Executors.newFixedThreadPool(4);
    private WebView web;

    // conexión actual
    private volatile String tipo = "";      // "wifi" | "bt"
    private volatile String destino = "";   // IP o MAC
    private volatile ServidorBT.Cliente bt;

    private ValueCallback<Uri[]> callbackArchivo;
    private Uri uriCamara;
    private byte[] porGuardar;
    private Actualizador actualizador;
    private MediaRecorder grabadora;
    private File archivoGrabacion;
    private AvisoPartida aviso;

    // Modo demostración: una bolirana simulada dentro del celular (su servidor + su pantalla)
    private LinearLayout raiz;
    private Servidor servidorDemo;
    private WebView juegoDemo;
    private boolean demoGrande;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        List<String> p = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) p.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) p.add(Manifest.permission.BLUETOOTH_CONNECT);
        if (!p.isEmpty() && Build.VERSION.SDK_INT >= 23) requestPermissions(p.toArray(new String[0]), REQ_PERMISOS);

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#07070D"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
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
            @Override
            public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams params) {
                return elegirArchivo(cb, params);
            }
        });
        actualizador = new Actualizador(this, "Bolirana-Operador.apk", o -> evento("actualizacion", o));
        aviso = new AvisoPartida(this, cmd -> {
            JSONObject o = new JSONObject();
            try { o.put("cmd", cmd); } catch (Exception ignored) { }
            evento("aviso", o);
        });
        web.addJavascriptInterface(new Nativo(), "Nativo");
        raiz = new LinearLayout(this);
        raiz.setOrientation(LinearLayout.VERTICAL);
        raiz.setBackgroundColor(Color.parseColor("#07070D"));
        raiz.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(raiz);
        web.loadUrl("file:///android_asset/web/panel/index.html");

        // Reconexión automática a la última máquina
        String ult = Prefs.de(this).getString("ultimo", "");
        int i = ult.indexOf('|');
        if (i > 0) { String t = ult.substring(0, i), d = ult.substring(i + 1); ui.postDelayed(() -> conectar(t, d), 900); }
    }

    // ------------------------------------------------------------------ conexión

    private void evento(String tipoEv, JSONObject datos) {
        String js = "window.__nativoEvento&&window.__nativoEvento(" + JSONObject.quote(tipoEv) + "," + JSONObject.quote(datos.toString()) + ")";
        ui.post(() -> { if (web != null) web.evaluateJavascript(js, null); });
    }

    private void conectar(String t, String d) {
        ui.post(this::demoDetener);
        hilos.execute(() -> {
            JSONObject r = new JSONObject();
            try {
                cerrarBt();
                if ("bt".equals(t)) {
                    ServidorBT.Cliente c = new ServidorBT.Cliente(d);
                    String[] resp;
                    try { resp = c.pedir("GET", "/api/ping", null, null); } catch (Exception e) { c.cerrar(); throw e; }
                    if (!new String(Base64.decode(resp[2], Base64.NO_WRAP), "UTF-8").contains("bolirana-lanegra")) { c.cerrar(); throw new Exception("Ese aparato no es una Bolirana LaNegra"); }
                    bt = c;
                } else {
                    if (!Red.esMaquina(d, 2500)) throw new Exception("No se encontró la máquina en " + d);
                }
                tipo = t; destino = d;
                Prefs.de(this).edit().putString("ultimo", t + "|" + d).apply();
                r.put("ok", true); r.put("tipo", t); r.put("nombre", d);
            } catch (Exception e) {
                try { r.put("ok", false); r.put("error", e.getMessage() == null ? "No se pudo conectar" : e.getMessage()); } catch (Exception ignored) { }
            }
            evento("conexion", r);
        });
    }

    /**
     * Reconecta una sola vez. Lo que se puede repetir sin daño (leer, guardar ajustes o archivos) se reenvía;
     * una orden de juego no, porque si alcanzó a llegar se aplicaría dos veces.
     */
    private String[] reintentarBt(ServidorBT.Cliente fallo, String metodo, String ruta, String b64, String tipoCont) {
        synchronized (candadoBt) {
            try {
                if (!"bt".equals(tipo) || destino.isEmpty()) return null;
                ServidorBT.Cliente c = bt;
                if (c == null || c == fallo) {   // si otra petición ya reconectó, se usa esa conexión
                    cerrarBt();
                    c = new ServidorBT.Cliente(destino);
                    bt = c;
                }
                boolean repetible = "GET".equals(metodo) || ruta.startsWith("/api/config") || ruta.startsWith("/api/subir") || ruta.startsWith("/api/borrar");
                if (!repetible) return null;
                byte[] cuerpo = b64 == null || b64.isEmpty() ? null : Base64.decode(b64, Base64.NO_WRAP);
                return c.pedir(metodo, ruta, cuerpo, tipoCont);
            } catch (Exception e2) {
                cerrarBt(); tipo = ""; evento("perdida", new JSONObject());
                return null;
            }
        }
    }

    // ------------------------------------------------------------------ buscar la máquina por Bluetooth (aunque no esté emparejada)
    @SuppressLint("MissingPermission")
    private void buscarBluetooth() {
        JSONObject r = new JSONObject();
        try {
            BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
            if (ad == null) { r.put("error", "Este celular no tiene Bluetooth"); evento("btBusqueda", r); return; }
            List<String> faltan = new ArrayList<>();
            if (Build.VERSION.SDK_INT >= 31) {
                if (checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) != PackageManager.PERMISSION_GRANTED) faltan.add(Manifest.permission.BLUETOOTH_SCAN);
                if (checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) faltan.add(Manifest.permission.BLUETOOTH_CONNECT);
            } else if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                faltan.add(Manifest.permission.ACCESS_FINE_LOCATION);
            }
            if (!faltan.isEmpty()) { requestPermissions(faltan.toArray(new String[0]), REQ_BUSCAR); return; }
            if (!ad.isEnabled()) {
                try { startActivity(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE)); } catch (Exception ignored) { }
                r.put("error", "Enciende el Bluetooth y vuelve a buscar"); evento("btBusqueda", r); return;
            }
            terminarBusqueda(false);
            hallados.clear();
            receptorBusqueda = new android.content.BroadcastReceiver() {
                @Override
                public void onReceive(android.content.Context c, Intent i) {
                    if (BluetoothDevice.ACTION_FOUND.equals(i.getAction())) {
                        BluetoothDevice d = i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                        String n = i.getStringExtra(BluetoothDevice.EXTRA_NAME);
                        try { if (n == null && d != null) n = d.getName(); } catch (Exception ignored) { }
                        if (d != null && n != null && !n.trim().isEmpty()) { hallados.put(d.getAddress(), n); avisarBusqueda(true); }
                    } else if (BluetoothAdapter.ACTION_DISCOVERY_FINISHED.equals(i.getAction())) {
                        terminarBusqueda(true);
                    }
                }
            };
            android.content.IntentFilter f = new android.content.IntentFilter(BluetoothDevice.ACTION_FOUND);
            f.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
            registerReceiver(receptorBusqueda, f);
            ad.cancelDiscovery();
            if (!ad.startDiscovery()) { terminarBusqueda(false); r.put("error", "No se pudo buscar. Revisa que la ubicación del celular esté encendida"); evento("btBusqueda", r); return; }
            avisarBusqueda(true);
            ui.postDelayed(finBusqueda, 15000);
        } catch (Exception e) {
            try { r.put("error", "No se pudo buscar por Bluetooth"); } catch (Exception ignored) { }
            evento("btBusqueda", r);
        }
    }

    private void avisarBusqueda(boolean buscando) {
        try {
            JSONObject r = new JSONObject();
            JSONArray a = new JSONArray();
            for (java.util.Map.Entry<String, String> e : hallados.entrySet()) { JSONObject o = new JSONObject(); o.put("mac", e.getKey()); o.put("nombre", e.getValue()); a.put(o); }
            r.put("lista", a); r.put("buscando", buscando);
            evento("btBusqueda", r);
        } catch (Exception ignored) { }
    }

    @SuppressLint("MissingPermission")
    private void terminarBusqueda(boolean avisar) {
        ui.removeCallbacks(finBusqueda);
        if (receptorBusqueda == null) return;
        try { unregisterReceiver(receptorBusqueda); } catch (Exception ignored) { }
        receptorBusqueda = null;
        try { BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter(); if (ad != null) ad.cancelDiscovery(); } catch (Exception ignored) { }
        if (avisar) avisarBusqueda(false);
    }

    private void cerrarBt() {
        if (bt != null) { bt.cerrar(); bt = null; }
    }

    // ------------------------------------------------------------------ modo demostración

    @SuppressLint("SetJavaScriptEnabled")
    private void demoIniciar() {
        cerrarBt();
        tipo = ""; destino = "";
        if (servidorDemo == null) {
            servidorDemo = new Servidor(this, null, true);
            servidorDemo.iniciar();
        }
        if (juegoDemo == null) {
            juegoDemo = new WebView(this);
            juegoDemo.setBackgroundColor(Color.BLACK);
            WebSettings s = juegoDemo.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setMediaPlaybackRequiresUserGesture(false);
            juegoDemo.setWebViewClient(new WebViewClient() {
                @android.annotation.TargetApi(26)
                @Override
                public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                    if (juegoDemo == v) juegoDemo = null;
                    try { v.destroy(); } catch (Exception ignored) { }
                    ui.post(() -> recreate());
                    return true;
                }
            });
            juegoDemo.setWebChromeClient(new WebChromeClient() {
            /** Sin el recuadro gris que Android pone en los videos mientras cargan */
            @Override
            public android.graphics.Bitmap getDefaultVideoPoster() { return android.graphics.Bitmap.createBitmap(1, 1, android.graphics.Bitmap.Config.ARGB_8888); }
            });
            raiz.addView(juegoDemo, 0, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));
        }
        demoGrande = false;
        demoAcomodar();
        hilos.execute(() -> {
            JSONObject r = new JSONObject();
            boolean listo = false;
            for (int i = 0; i < 20 && !listo; i++) {
                listo = Red.esMaquina("127.0.0.1", 800);
                if (!listo) try { Thread.sleep(250); } catch (InterruptedException e) { break; }
            }
            try {
                if (!listo) throw new Exception("No se pudo arrancar la demostración");
                tipo = "demo"; destino = "127.0.0.1";
                ui.post(() -> { if (juegoDemo != null) juegoDemo.loadUrl("http://127.0.0.1:" + Servidor.PUERTO + "/juego/"); });
                r.put("ok", true); r.put("tipo", "demo"); r.put("nombre", "Demostración");
            } catch (Exception e) {
                try { r.put("ok", false); r.put("error", e.getMessage()); } catch (Exception ignored) { }
                ui.post(this::demoDetener);
            }
            evento("conexion", r);
        });
    }

    /** Pantalla del juego arriba en 16:9, o grande (ocupa casi todo y deja ver el control abajo) */
    private void demoAcomodar() {
        if (juegoDemo == null) return;
        int ancho = getResources().getDisplayMetrics().widthPixels;
        int alto = getResources().getDisplayMetrics().heightPixels;
        LinearLayout.LayoutParams lp = (LinearLayout.LayoutParams) juegoDemo.getLayoutParams();
        lp.height = demoGrande ? Math.max(ancho * 9 / 16, (int) (alto * 0.62f)) : ancho * 9 / 16;
        juegoDemo.setLayoutParams(lp);
    }

    private void demoDetener() {
        if (juegoDemo != null) {
            raiz.removeView(juegoDemo);
            juegoDemo.destroy();
            juegoDemo = null;
        }
        if (servidorDemo != null) { servidorDemo.detener(); servidorDemo = null; }
        if ("demo".equals(tipo)) { tipo = ""; destino = ""; }
    }

    /** Ejecuta una petición del panel por la conexión activa y devuelve el resultado al JavaScript. */
    private void pedir(String id, String metodo, String ruta, String b64, String tipoCont) {
        hilos.execute(() -> {
            String[] r;
            final ServidorBT.Cliente cli = bt;
            try {
                byte[] cuerpo = b64 == null || b64.isEmpty() ? null : Base64.decode(b64, Base64.NO_WRAP);
                if ("bt".equals(tipo)) {
                    if (cli == null) throw new Exception("sin conexión");
                    r = cli.pedir(metodo, ruta, cuerpo, tipoCont);
                }
                else if ("wifi".equals(tipo) || "demo".equals(tipo)) r = pedirHttp(metodo, ruta, cuerpo, tipoCont);
                else r = new String[]{"503", "", ""};
            } catch (Exception e) {
                r = null;
                // Si el Bluetooth se cortó un momento, se reconecta solo una vez antes de avisar
                if ("bt".equals(tipo)) r = reintentarBt(cli, metodo, ruta, b64, tipoCont);
                if (r == null) r = new String[]{"599", "", ""};
            }
            String js = "window.__nativoRespuesta(" + JSONObject.quote(id) + "," + r[0] + "," + JSONObject.quote(r[1]) + "," + JSONObject.quote(r[2]) + ")";
            ui.post(() -> { if (web != null) web.evaluateJavascript(js, null); });
        });
    }

    private String[] pedirHttp(String metodo, String ruta, byte[] cuerpo, String tipoCont) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL("http://" + destino + ":" + Servidor.PUERTO + ruta).openConnection();
        try {
            c.setConnectTimeout(5000);
            c.setReadTimeout(30000);
            c.setRequestMethod(metodo);
            if (cuerpo != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", tipoCont == null || tipoCont.isEmpty() ? "application/octet-stream" : tipoCont);
                c.setFixedLengthStreamingMode(cuerpo.length);
                try (OutputStream o = c.getOutputStream()) { o.write(cuerpo); }
            }
            int estado = c.getResponseCode();
            InputStream in = estado >= 400 ? c.getErrorStream() : c.getInputStream();
            byte[] datos = in == null ? new byte[0] : Servidor.leerTodo(in);
            String t = c.getContentType();
            return new String[]{String.valueOf(estado), t == null ? "" : t, Base64.encodeToString(datos, Base64.NO_WRAP)};
        } finally {
            c.disconnect();
        }
    }

    /** Métodos que el panel puede llamar. */
    public class Nativo {
        @JavascriptInterface
        public void pedir(String id, String metodo, String ruta, String b64, String tipoCont) { ControlActivity.this.pedir(id, metodo, ruta, b64, tipoCont); }

        @JavascriptInterface
        public String estado() {
            try {
                JSONObject o = new JSONObject();
                o.put("conectado", !tipo.isEmpty());
                o.put("tipo", tipo);
                o.put("nombre", destino);
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface
        public void buscarWifi() {
            hilos.execute(() -> {
                JSONObject r = new JSONObject();
                try {
                    JSONArray ips = new JSONArray();
                    String ip = Red.buscarMaquina();
                    if (ip != null) ips.put(ip);
                    r.put("ips", ips);
                } catch (Exception ignored) { }
                evento("wifi", r);
            });
        }

        @SuppressLint("MissingPermission")
        @JavascriptInterface
        public String listarBluetooth() {
            JSONArray a = new JSONArray();
            try {
                BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
                if (ad == null) return "[]";
                if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                    ui.post(() -> requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, REQ_PERMISOS));
                    return "[]";
                }
                Set<BluetoothDevice> ds = ad.getBondedDevices();
                if (ds != null) for (BluetoothDevice d : ds) {
                    JSONObject o = new JSONObject();
                    o.put("nombre", d.getName());
                    o.put("mac", d.getAddress());
                    a.put(o);
                }
            } catch (Exception ignored) { }
            return a.toString();
        }

        @JavascriptInterface public void conectar(String t, String d) { ui.post(() -> terminarBusqueda(false)); ControlActivity.this.conectar(t, d); }

        @JavascriptInterface public void buscarBluetooth() { ui.post(ControlActivity.this::buscarBluetooth); }

        /** Modo demostración: arranca una bolirana simulada dentro del celular y se conecta a ella */
        @JavascriptInterface public void demoIniciar() { ui.post(ControlActivity.this::demoIniciar); }
        /** Cambia la pantalla del juego simulado entre pequeña (arriba) y grande */
        @JavascriptInterface public void demoPantalla() { ui.post(() -> { demoGrande = !demoGrande; demoAcomodar(); }); }

        @JavascriptInterface
        public void desconectar() {
            ui.post(ControlActivity.this::demoDetener);
            cerrarBt(); tipo = ""; destino = "";
            Prefs.de(ControlActivity.this).edit().remove("ultimo").apply();
        }

        @JavascriptInterface
        public void abrirAjustesBluetooth() {
            ui.post(() -> { try { startActivity(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS)); } catch (Exception ignored) { } });
        }

        /** Guarda un archivo (paquete de sonidos exportado) donde el usuario elija: teléfono, Drive, etc. */
        @JavascriptInterface
        public void guardarArchivo(String nombre, String b64, String mime) {
            porGuardar = Base64.decode(b64, Base64.NO_WRAP);
            ui.post(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                    i.putExtra(Intent.EXTRA_TITLE, nombre);
                    startActivityForResult(i, REQ_GUARDAR);
                } catch (Exception e) {
                    porGuardar = null;
                    if (web != null) web.evaluateJavascript("window.__archivoGuardado&&__archivoGuardado(false)", null);
                }
            });
        }

        // ---- actualizaciones por internet (GitHub)
        @JavascriptInterface public void avisoMostrar(String titulo, String texto, String sub, String botones) { ui.post(() -> { if (aviso != null) aviso.mostrar(titulo, texto, sub, botones); }); }
        @JavascriptInterface public void avisoQuitar() { ui.post(() -> { if (aviso != null) aviso.quitar(); }); }
        @JavascriptInterface public void actualizacionBuscar() { actualizador.buscar(); }
        @JavascriptInterface public void actualizacionInstalar() { actualizador.instalar(); }
        @JavascriptInterface public String versionApp() { return actualizador.nombreVersion(); }

        // ---- grabadora
        @JavascriptInterface
        public String grabarIniciar() {
            if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                ui.post(() -> requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_PERMISOS));
                return "permiso";
            }
            try {
                liberar();
                archivoGrabacion = new File(getCacheDir(), "grabacion.m4a");
                MediaRecorder m = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(ControlActivity.this) : new MediaRecorder();
                m.setAudioSource(MediaRecorder.AudioSource.MIC);
                m.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
                m.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
                m.setAudioSamplingRate(44100);
                m.setAudioEncodingBitRate(128000);
                m.setAudioChannels(1);
                m.setOutputFile(archivoGrabacion.getAbsolutePath());
                m.prepare();
                m.start();
                grabadora = m;
                return "ok";
            } catch (Exception e) {
                liberar();
                return "error:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String grabarDetener() {
            if (grabadora == null) return "";
            try { grabadora.stop(); } catch (Exception e) { liberar(); return ""; }
            liberar();
            try (FileInputStream in = new FileInputStream(archivoGrabacion)) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int r;
                while ((r = in.read(buf)) > 0) b.write(buf, 0, r);
                return Base64.encodeToString(b.toByteArray(), Base64.NO_WRAP);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void grabarCancelar() {
            try { if (grabadora != null) grabadora.stop(); } catch (Exception ignored) { }
            liberar();
        }
    }

    private void liberar() {
        if (grabadora != null) { try { grabadora.release(); } catch (Exception ignored) { } grabadora = null; }
    }

    // ------------------------------------------------------------------ fotos y archivos

    private boolean elegirArchivo(ValueCallback<Uri[]> cb, WebChromeClient.FileChooserParams p) {
        if (callbackArchivo != null) callbackArchivo.onReceiveValue(null);
        callbackArchivo = cb;
        boolean imagen = false;
        for (String a : p.getAcceptTypes()) if (a != null && a.startsWith("image")) imagen = true;
        Intent elegir = Intent.createChooser(p.createIntent(), imagen ? "Foto del jugador" : "Elegir archivo");
        uriCamara = null;
        if (imagen) {
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, "bolirana_" + System.currentTimeMillis() + ".jpg");
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                uriCamara = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (uriCamara != null) {
                    Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                    cam.putExtra(MediaStore.EXTRA_OUTPUT, uriCamara);
                    cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    elegir.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
                }
            } catch (Exception ignored) { uriCamara = null; }
        }
        try {
            // "Tomar foto": abre la cámara directo; "Subir desde la galería": el selector normal
            if (imagen && p.isCaptureEnabled() && uriCamara != null) {
                Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                cam.putExtra(MediaStore.EXTRA_OUTPUT, uriCamara);
                cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                startActivityForResult(cam, REQ_ARCHIVO);
                return true;
            }
            startActivityForResult(elegir, REQ_ARCHIVO);
        } catch (Exception e) {
            callbackArchivo = null;
            return false;
        }
        return true;
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_GUARDAR) {
            boolean ok = false;
            if (res == RESULT_OK && data != null && data.getData() != null && porGuardar != null) {
                try (OutputStream o = getContentResolver().openOutputStream(data.getData())) {
                    if (o != null) { o.write(porGuardar); ok = true; }
                } catch (Exception ignored) { }
            }
            porGuardar = null;
            if (web != null) web.evaluateJavascript("window.__archivoGuardado&&__archivoGuardado(" + ok + ")", null);
            return;
        }
        if (req != REQ_ARCHIVO || callbackArchivo == null) return;
        Uri[] r = null;
        if (res == RESULT_OK) {
            if (data != null && data.getData() != null) {
                r = new Uri[]{data.getData()};
                // Se eligió de la galería: se borra el espacio que se había apartado para la cámara
                if (uriCamara != null && !uriCamara.equals(data.getData())) try { getContentResolver().delete(uriCamara, null, null); } catch (Exception ignored) { }
            }
            else if (uriCamara != null) r = new Uri[]{uriCamara};
        } else if (uriCamara != null) {
            try { getContentResolver().delete(uriCamara, null, null); } catch (Exception ignored) { }
        }
        callbackArchivo.onReceiveValue(r);
        callbackArchivo = null;
    }

    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("window.PANEL&&PANEL.atras()", r -> { if (!"true".equals(r)) super.onBackPressed(); });
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] permisos, int[] resultados) {
        super.onRequestPermissionsResult(req, permisos, resultados);
        if (req != REQ_BUSCAR) return;
        boolean todos = resultados.length > 0;
        for (int x : resultados) if (x != PackageManager.PERMISSION_GRANTED) todos = false;
        if (todos) buscarBluetooth();
        else { try { JSONObject r = new JSONObject(); r.put("error", "Sin permiso de Bluetooth no se puede buscar la máquina"); evento("btBusqueda", r); } catch (Exception ignored) { } }
    }

    @Override
    protected void onDestroy() {
        terminarBusqueda(false);
        if (aviso != null) aviso.cerrar();
        demoDetener();
        liberar();
        cerrarBt();
        if (actualizador != null) actualizador.cerrar();
        ui.removeCallbacksAndMessages(null);
        hilos.shutdownNow();
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
