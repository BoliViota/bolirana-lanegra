package com.lanegra.bolirana;

import android.accessibilityservice.AccessibilityService;
import android.app.Activity;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.PixelCopy;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;

/**
 * Mientras Spotify trabaja, el juego sigue vivo encima: la pantalla del juego (el mismo WebView, sin recargar) se pasa a una
 * ventana por encima de todo y al terminar vuelve a su sitio. Una foto tapa solo el instante de cada pase.
 * Todo corre en el hilo de la pantalla.
 */
class JuegoEncima {
    private final Activity a;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private FrameLayout capa;
    private ImageView foto;
    private WindowManager wm;
    private WindowManager.LayoutParams lp;
    private View juego;
    private ViewGroup casa;            // donde vive el juego normalmente
    private ViewGroup.LayoutParams casaLp;
    private boolean poniendo, quitando;

    JuegoEncima(Activity a) { this.a = a; }

    boolean puesto() { return capa != null; }

    /** listo(true) si el juego quedó encima; false si no se pudo (entonces es mejor no abrir nada que lo tape) */
    void poner(View web, java.util.function.Consumer<Boolean> listo) {
        if (poniendo || quitando) { ui.postDelayed(() -> poner(web, listo), 60); return; }
        if (capa != null) { listo.accept(true); return; }
        AyudaSpotify ay = AyudaSpotify.vivo;
        View raiz = a.getWindow().getDecorView();
        if (Build.VERSION.SDK_INT < 26 || ay == null || web == null || !(web.getParent() instanceof ViewGroup) || web.getWidth() <= 0 || a.isFinishing()) { listo.accept(false); return; }
        poniendo = true;
        final boolean[] ya = {false};
        java.util.function.Consumer<Bitmap> sigue = b -> {
            if (ya[0]) return;
            ya[0] = true;
            Runnable no = () -> { soltar(); poniendo = false; listo.accept(false); };
            try {
                if (!montar(raiz, b)) { no.run(); return; }
                // Hasta que la capa no se vea de verdad no se mueve el juego, y hasta que el juego no se vea en ella no se abre Spotify
                alVerse(capa, () -> {
                    if (capa == null) { no.run(); return; }
                    try { pasarJuego(web); } catch (Exception e) { Musica.reg("el juego no pudo quedar encima: " + e); no.run(); return; }
                    final FrameLayout v = capa;
                    alVerse(v, () -> {
                        if (capa != v) { no.run(); return; }
                        foto.setVisibility(View.GONE);
                        poniendo = false;
                        listo.accept(true);
                    });
                });
            } catch (Exception e) { Musica.reg("el juego no pudo quedar encima: " + e); no.run(); }
        };
        ui.postDelayed(() -> sigue.accept(null), 500);
        try {
            Bitmap b = Bitmap.createBitmap(raiz.getWidth(), raiz.getHeight(), Bitmap.Config.RGB_565);
            PixelCopy.request(a.getWindow(), b, r -> sigue.accept(r == PixelCopy.SUCCESS ? b : null), ui);
        } catch (Exception e) { sigue.accept(null); }
    }

    /** Corre algo cuando esa vista ya se pintó en la pantalla (dos cuadros y un respiro, para que el sistema la muestre) */
    private void alVerse(View v, Runnable r) {
        final boolean[] ya = {false};
        Runnable una = () -> { if (!ya[0]) { ya[0] = true; r.run(); } };
        ui.postDelayed(una, 500);
        v.getViewTreeObserver().addOnPreDrawListener(new android.view.ViewTreeObserver.OnPreDrawListener() {
            @Override public boolean onPreDraw() { try { v.getViewTreeObserver().removeOnPreDrawListener(this); } catch (Exception ignored) { } ui.postDelayed(una, 110); return true; }
        });
        v.invalidate();
    }

    private boolean montar(View raiz, Bitmap b) {
        AyudaSpotify ay = AyudaSpotify.vivo;
        if (ay == null) return false;
        FrameLayout v = new FrameLayout(a) { @Override public boolean dispatchKeyEvent(KeyEvent e) { return a.dispatchKeyEvent(e); } };
        foto = new ImageView(a);
        foto.setScaleType(ImageView.ScaleType.FIT_XY);
        if (b != null) foto.setImageBitmap(b);
        v.setFocusable(true);
        v.setFocusableInTouchMode(true);
        v.setSystemUiVisibility(raiz.getSystemUiVisibility() | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        // TRANSLUCENT: así Android no da a Spotify por tapado y lo sigue pintando
        lp = new WindowManager.LayoutParams(-1, -1, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT);
        if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        lp.screenBrightness = a.getWindow().getAttributes().screenBrightness;   // el mismo brillo del juego: no parpadea al buscar música
        wm = (WindowManager) ay.getSystemService(Context.WINDOW_SERVICE);
        v.addView(foto, new FrameLayout.LayoutParams(-1, -1));
        wm.addView(v, lp);
        capa = v;
        return true;
    }

    private void pasarJuego(View web) {
        FrameLayout v = capa;
        // El mismo tamaño y sitio: el juego ni se entera del cambio
        int[] en = new int[2];
        web.getLocationInWindow(en);
        int w = web.getWidth(), h = web.getHeight();
        juego = web;
        casa = (ViewGroup) web.getParent();
        casaLp = web.getLayoutParams();
        casa.removeView(web);
        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(w, h);
        p.leftMargin = en[0];
        p.topMargin = en[1];
        v.addView(web, 0, p);
        v.requestFocus();
    }

    /** Un toque que tiene que llegarle a Spotify, sin destaparlo */
    void dejarPasarToque() {
        if (capa == null) return;
        final FrameLayout v = capa;
        try {
            lp.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
            wm.updateViewLayout(v, lp);
            ui.postDelayed(() -> { if (capa != v) return; lp.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; try { wm.updateViewLayout(v, lp); } catch (Exception ignored) { } }, 700);
        } catch (Exception ignored) { }
    }

    /** El juego vuelve a su sitio. seguir: si entre tanto pidieron otra canción, se queda encima */
    void quitar(java.util.function.BooleanSupplier seguir) {
        if (capa == null || quitando) return;
        quitando = true;
        final boolean[] ya = {false};
        java.util.function.Consumer<Bitmap> sigue = b -> {
            if (ya[0]) return;
            ya[0] = true;
            if (capa == null) { quitando = false; return; }
            if (seguir.getAsBoolean()) { quitando = false; return; }
            if (b != null) { foto.setImageBitmap(b); foto.setVisibility(View.VISIBLE); }
            final FrameLayout v = capa;
            // Primero se pinta la foto, después se pasa el juego
            ui.postDelayed(() -> {
                aCasa();
                ui.postDelayed(() -> { capa = null; quitando = false; try { wm.removeViewImmediate(v); } catch (Exception ignored) { } }, 260);
            }, b == null ? 0 : 50);
        };
        ui.postDelayed(() -> sigue.accept(null), 450);
        AyudaSpotify ay = AyudaSpotify.vivo;
        if (Build.VERSION.SDK_INT < 30 || ay == null) { sigue.accept(null); return; }
        try {
            ay.takeScreenshot(android.view.Display.DEFAULT_DISPLAY, a.getMainExecutor(), new AccessibilityService.TakeScreenshotCallback() {
                @Override public void onSuccess(AccessibilityService.ScreenshotResult r) {
                    Bitmap b = null;
                    try { b = Bitmap.wrapHardwareBuffer(r.getHardwareBuffer(), r.getColorSpace()); } catch (Exception ignored) { }
                    sigue.accept(b);
                }
                @Override public void onFailure(int e) { sigue.accept(null); }
            });
        } catch (Exception e) { sigue.accept(null); }
    }

    private void aCasa() {
        View w = juego;
        juego = null;
        if (w == null || casa == null) return;
        try { if (w.getParent() instanceof ViewGroup) ((ViewGroup) w.getParent()).removeView(w); casa.addView(w, 0, casaLp); w.requestLayout(); w.invalidate(); } catch (Exception e) { Musica.reg("el juego no volvió a su sitio: " + e); }
    }

    /** De una vez: se apagó el permiso o se cierra la app */
    void soltar() {
        FrameLayout v = capa;
        aCasa();
        capa = null;
        quitando = false;
        if (v != null) try { wm.removeViewImmediate(v); } catch (Exception ignored) { }
    }
}
