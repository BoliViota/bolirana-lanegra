package com.lanegra.bolirana;

import android.annotation.SuppressLint;
import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONTokener;

import java.io.ByteArrayInputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Navegador oculto de la máquina para DMusic: pestañas WebView que nadie ve (buscar en YouTube, DFree y el respaldo).
 * Nunca suena ni muestra nada: las ventanas emergentes se niegan y, en el respaldo, la publicidad se bloquea.
 * Todo lo de WebView pasa en el hilo de la pantalla; DescargasMusica lo llama desde su propio hilo y espera.
 */
public class NavegadorOculto implements DescargasMusica.Navegador {
    /** Como un Chrome de escritorio: las páginas responden igual que en el PC (lo mismo que DMusic en AUREX) */
    static final String AGENTE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

    private final Context ctx;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Map<String, WebView> pestanas = new HashMap<>();
    private final Map<String, String> pedidas = new HashMap<>();
    private int serie;

    public NavegadorOculto(Context c) {
        ctx = c.getApplicationContext();
        try { CookieManager.getInstance().setAcceptCookie(true); } catch (Exception ignored) { }
    }

    private interface Tarea<T> { T hacer() throws Exception; }

    /** Corre en el hilo de la pantalla y espera el resultado */
    private <T> T enPantalla(Tarea<T> t, long ms) throws Exception {
        if (Looper.myLooper() == Looper.getMainLooper()) return t.hacer();
        AtomicReference<T> r = new AtomicReference<>();
        AtomicReference<Exception> e = new AtomicReference<>();
        CountDownLatch fin = new CountDownLatch(1);
        ui.post(() -> { try { r.set(t.hacer()); } catch (Exception x) { e.set(x); } finally { fin.countDown(); } });
        if (!fin.await(ms, TimeUnit.MILLISECONDS)) throw new Exception("El navegador de la máquina no respondió");
        if (e.get() != null) throw e.get();
        return r.get();
    }

    private static String host(String url) { try { String h = Uri.parse(url).getHost(); return h == null ? "" : h.toLowerCase(Locale.ROOT); } catch (Exception e) { return ""; } }

    private static boolean deSitio(String h, String sitio) { return ReglasNavegador.deSitio(h, sitio); }

    /** Sitio actual de cada pestaña: empieza en el de siempre y cambia si el sitio se muda (redirige a otro dominio) */
    private final Map<String, String> sitios = new java.util.concurrent.ConcurrentHashMap<>();

    private String sitio(String p) {
        String s = sitios.get(p);
        if (s != null) return s;
        return sitioDe("y2".equals(p) ? DescargasMusica.Y2_BASE : "dfree".equals(p) ? DescargasMusica.DFREE_BASE : DescargasMusica.YT_BASE);
    }

    private static String sitioDe(String base) { String h = host(base); return h.startsWith("www.") ? h.substring(4) : h; }

    @SuppressLint("SetJavaScriptEnabled")
    private WebView crear(String p) {
        WebView w = new WebView(ctx);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUserAgentString(AGENTE);
        s.setMediaPlaybackRequiresUserGesture(true);   // nada suena solo
        s.setSupportMultipleWindows(true);             // así las ventanas nuevas pasan por onCreateWindow y se niegan
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setBlockNetworkImage(!"y2".equals(p));       // las imágenes no hacen falta (menos datos)
        try { CookieManager.getInstance().setAcceptThirdPartyCookies(w, true); } catch (Exception ignored) { }
        // Sin ventana visible igual hay que darle tamaño, como una pantalla de PC
        w.measure(android.view.View.MeasureSpec.makeMeasureSpec(1280, android.view.View.MeasureSpec.EXACTLY), android.view.View.MeasureSpec.makeMeasureSpec(900, android.view.View.MeasureSpec.EXACTLY));
        w.layout(0, 0, 1280, 900);
        final String sitioDf = sitioDe(DescargasMusica.DFREE_BASE);
        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return irA(p, r.getUrl().toString(), android.os.Build.VERSION.SDK_INT >= 24 && r.isRedirect(), r.isForMainFrame());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) { return irA(p, url, false, true); }

            /** Si el motor de las páginas se cae (poca memoria), se cierra esta pestaña y la descarga se reintenta: la app sigue */
            @android.annotation.TargetApi(26)
            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                synchronized (pestanas) { if (pestanas.get(p) == v) pestanas.remove(p); }
                try { v.destroy(); } catch (Exception ignored) { }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!"y2".equals(p)) return null;
                // En el respaldo: los scripts y marcos de otros sitios (publicidad) no cargan
                String h = host(r.getUrl().toString()), path = r.getUrl().getPath() == null ? "" : r.getUrl().getPath().toLowerCase(Locale.ROOT);
                if (deSitio(h, sitio(p))) return null;
                String accept = "";
                Map<String, String> cab = r.getRequestHeaders();
                if (cab != null) for (Map.Entry<String, String> x : cab.entrySet()) if ("accept".equalsIgnoreCase(x.getKey())) accept = x.getValue();
                boolean script = path.endsWith(".js") || path.endsWith(".mjs");
                boolean marco = !r.isForMainFrame() && accept.contains("text/html");
                return script || marco ? new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0])) : null;
            }
        });
        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView v, boolean dialogo, boolean gesto, Message m) {
                // Ventana nueva: si es el archivo del respaldo se toma la dirección; si no (publicidad), se niega
                WebView.HitTestResult hr = v.getHitTestResult();
                String u = hr == null ? null : hr.getExtra();
                if ("y2".equals(p) && u != null && u.startsWith("http") && !deSitio(host(u), sitio(p))) synchronized (pedidas) { pedidas.put(p, u); }
                return false;
            }
        });
        w.setDownloadListener((url, agente, disposicion, tipo, largo) -> { synchronized (pedidas) { pedidas.put(p, url); } });
        // La pantalla del juego tiene prioridad: estas pestañas ceden memoria primero
        if (android.os.Build.VERSION.SDK_INT >= 26) w.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_WAIVED, true);
        w.setTag(sitioDf);
        return w;
    }

    /** Navegación dentro de una pestaña: lo de otros sitios no se abre (en el respaldo es el archivo: se toma la dirección) */
    private boolean irA(String p, String url, boolean redireccion, boolean principal) {
        if (!url.startsWith("http")) return true;
        String h = host(url);
        switch (ReglasNavegador.decidir(p, h, redireccion, principal, sitio(p))) {
            case ReglasNavegador.ABRIR: return false;
            case ReglasNavegador.MUDANZA:
                sitios.put(p, ReglasNavegador.sitioDeHost(h));
                DescargasMusica.reg(("y2".equals(p) ? "el respaldo" : "DFree") + " se mudó a " + h);
                return false;
            case ReglasNavegador.ES_EL_ARCHIVO:
                synchronized (pedidas) { pedidas.put(p, url); }
                return true;
            default: return true;
        }
    }

    @Override
    public void abrir(String p, String url) throws Exception {
        enPantalla(() -> {
            WebView w = pestanas.get(p);
            if (w == null) { w = crear(p); pestanas.put(p, w); }
            if (!ReglasNavegador.deSitio(host(url), sitio(p))) sitios.remove(p);   // dirección nueva: se empieza por su sitio
            w.loadUrl(url);
            return null;
        }, 10000);
    }

    @Override
    public String js(String p, String codigo, long ms) throws Exception {
        final String id = "r" + (++serie);
        // El resultado (aunque sea una promesa) queda en window.__dmR y se lee después: no hace falta ningún puente con la página
        String envuelto = "(function(){window.__dmR=window.__dmR||{};try{Promise.resolve(" + codigo + ").then(function(r){window.__dmR['" + id + "']=JSON.stringify(r===undefined?null:r);},function(e){window.__dmR['" + id + "']=JSON.stringify({jsError:String(e)});});}catch(e){window.__dmR['" + id + "']=JSON.stringify({jsError:String(e)});}return 1;})()";
        String leer = "(function(){var m=window.__dmR;if(!m||m['" + id + "']===undefined)return '__espera';var r=m['" + id + "'];delete m['" + id + "'];return r;})()";
        if (!evaluar(p, envuelto)) return null;
        long hasta = System.currentTimeMillis() + ms;
        while (System.currentTimeMillis() < hasta) {
            String r = evaluarConResultado(p, leer);
            if (r == null) return null;                                  // la pestaña se cerró
            if (!"__espera".equals(r)) return r;
            Thread.sleep(150);
        }
        throw new Exception("La página tardó demasiado en responder");
    }

    private boolean evaluar(String p, String code) throws Exception {
        return enPantalla(() -> { WebView w = pestanas.get(p); if (w == null) return false; w.evaluateJavascript(code, null); return true; }, 10000);
    }

    /** evaluateJavascript entrega el resultado en JSON (un texto viene entre comillas): se devuelve el texto */
    private String evaluarConResultado(String p, String code) throws Exception {
        AtomicReference<String> r = new AtomicReference<>();
        CountDownLatch fin = new CountDownLatch(1);
        boolean hay = enPantalla(() -> {
            WebView w = pestanas.get(p);
            if (w == null) return false;
            w.evaluateJavascript(code, v -> { r.set(v); fin.countDown(); });
            return true;
        }, 10000);
        if (!hay) return null;
        if (!fin.await(10, TimeUnit.SECONDS)) return "__espera";
        String v = r.get();
        if (v == null || v.equals("null")) return "__espera";             // la página estaba cambiando
        try { Object o = new JSONTokener(v).nextValue(); return o instanceof String ? (String) o : "__espera"; } catch (Exception e) { return "__espera"; }
    }

    @Override
    public String descargaPedida(String p) { synchronized (pedidas) { return pedidas.remove(p); } }

    @Override
    public void cerrar(String p) {
        try {
            enPantalla(() -> {
                WebView w = pestanas.remove(p);
                if (w != null) { try { w.stopLoading(); w.loadUrl("about:blank"); } catch (Exception ignored) { } w.destroy(); }
                return null;
            }, 10000);
        } catch (Exception ignored) { }
    }

    public void cerrarTodo() { for (String p : new String[]{"yt", "dfree", "y2"}) cerrar(p); }

    @Override
    public String cookies(String url) { try { return CookieManager.getInstance().getCookie(url); } catch (Exception e) { return null; } }

    @Override
    public String agente() { return AGENTE; }
}
