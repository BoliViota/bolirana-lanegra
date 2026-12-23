package com.lanegra.bolirana;

import android.accessibilityservice.AccessibilityService;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;

import java.util.List;

/**
 * Da el toque que falta: Spotify abre su buscador con la canción, pero espera a que alguien la toque.
 * El dueño lo activa una vez en Ajustes de la máquina (Accesibilidad). Solo mira la pantalla de Spotify y solo
 * cuando se acaba de pedir una canción; el resto del tiempo no hace nada.
 */
public class AyudaSpotify extends AccessibilityService {
    /** El servicio encendido, o null si todavía no lo activan */
    public static volatile AyudaSpotify vivo;
    /** Avisa a la música apenas lo activan o lo apagan */
    static volatile Runnable alCambiar;

    interface Fin { void listo(boolean toco, String que); }

    private static final String SPOTIFY = "com.spotify.music";
    private final Handler ui = new Handler(Looper.getMainLooper());
    private Runnable tarea;

    private static void avisar() { Runnable r = alCambiar; if (r != null) r.run(); }

    @Override protected void onServiceConnected() { vivo = this; avisar(); }
    @Override public boolean onUnbind(android.content.Intent i) { vivo = null; parar(); avisar(); return super.onUnbind(i); }
    @Override public void onDestroy() { if (vivo == this) vivo = null; parar(); avisar(); super.onDestroy(); }
    @Override public void onAccessibilityEvent(AccessibilityEvent e) { }
    @Override public void onInterrupt() { }

    void parar() { if (tarea != null) ui.removeCallbacks(tarea); tarea = null; }

    private AccessibilityNodeInfo mejor;
    private int mejorP;
    private String mejorT;

    /** Busca en la pantalla de Spotify la fila de esa canción y la toca. sinVer: no se ve la ventana de Spotify (algo la tapa) */
    void tocar(String titulo, String artista, long maximo, Runnable sinVer, Fin fin) {
        parar();
        final long desde = SystemClock.elapsedRealtime();
        final String[] antes = {null};
        final boolean[] aviso = {false};
        tarea = new Runnable() {
            @Override public void run() {
                long van = SystemClock.elapsedRealtime() - desde;
                mejor = null; mejorP = 0; mejorT = "";
                AccessibilityNodeInfo raiz = raiz();
                if (raiz != null) try { recorrer(raiz, titulo, artista, 0); } catch (Exception ignored) { }
                else if (van > 3000 && !aviso[0]) { aviso[0] = true; sinVer.run(); }
                // La misma fila en dos miradas seguidas: la lista ya no se está moviendo
                if (mejor != null && mejorT.equals(antes[0]) && (mejorP >= 6 || van > 3500 && mejorP >= 4)) {
                    tarea = null;
                    boolean ok = false;
                    try { ok = mejor.performAction(AccessibilityNodeInfo.ACTION_CLICK); } catch (Exception ignored) { }
                    fin.listo(ok, mejorT + " (" + mejorP + ")");
                    return;
                }
                antes[0] = mejor == null ? null : mejorT;
                if (van > maximo) { tarea = null; fin.listo(false, raiz == null ? "no se ve Spotify" : "no aparece en la lista"); return; }
                ui.postDelayed(this, 300);
            }
        };
        ui.postDelayed(tarea, 500);
    }

    /** Si Android no dejó volver al juego, el botón Atrás de siempre */
    void atras() { if (raiz() != null) performGlobalAction(GLOBAL_ACTION_BACK); }

    private AccessibilityNodeInfo raiz() {
        try {
            AccessibilityNodeInfo a = getRootInActiveWindow();
            if (a != null && SPOTIFY.contentEquals(a.getPackageName() == null ? "" : a.getPackageName())) return a;
            List<AccessibilityWindowInfo> l = getWindows();
            if (l != null) for (AccessibilityWindowInfo w : l) { AccessibilityNodeInfo r = w.getRoot(); if (r != null && r.getPackageName() != null && SPOTIFY.contentEquals(r.getPackageName())) return r; }
        } catch (Exception ignored) { }
        return null;
    }

    private void recorrer(AccessibilityNodeInfo n, String t, String a, int hondo) {
        if (n == null || hondo > 60) return;
        if (n.isClickable() && n.isVisibleToUser() && !n.isEditable()) {
            StringBuilder b = new StringBuilder();
            texto(n, b, 0);
            int p = puntos(b.toString(), t, a);
            if (p > mejorP) { mejorP = p; mejor = n; mejorT = b.toString(); }
        }
        for (int i = 0; i < n.getChildCount(); i++) recorrer(n.getChild(i), t, a, hondo + 1);
    }

    private static void texto(AccessibilityNodeInfo n, StringBuilder b, int hondo) {
        if (n == null || hondo > 12 || b.length() > 500 || n.isEditable()) return;
        CharSequence x = n.getText() != null && n.getText().length() > 0 ? n.getText() : n.getContentDescription();
        if (x != null && x.length() > 0) b.append(x).append(" · ");
        for (int i = 0; i < n.getChildCount(); i++) texto(n.getChild(i), b, hondo + 1);
    }

    static String llano(String s) {
        return java.text.Normalizer.normalize(s == null ? "" : s, java.text.Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(java.util.Locale.ROOT).replaceAll("[^\\p{L}0-9]+", " ").trim();
    }

    private static final String OTRA_COSA = " (album|albums|playlist|lista|podcast|episodio|episode|artista|artist|perfil|profile|video|audiolibro|audiobook|sencillo|single|ep|genero|genre) ";
    private static final String BOTON = "^(mas opciones|more options|opciones|agregar|anadir|add|quitar|remove|me gusta|like|guardar|save|vista previa|preview|compartir|share|descargar|download|seguir|follow|borrar|clear) .*";

    /** Qué tanto se parece una fila de la lista a la canción pedida. 0: no es; 6 o más: es, sin duda */
    static int puntos(String fila, String titulo, String artista) {
        String f = llano(fila), t = Rocola.simple(Musica.corto(titulo, 45)), a = llano((artista == null ? "" : artista).split("(?i) (?:feat\\.?|ft\\.?|&|,|y) |, ")[0]);
        if (t.isEmpty() || f.isEmpty() || f.matches(BOTON) || !(" " + f + " ").contains(" " + t + " ")) return 0;
        int sobra = f.length() - t.length() - a.length();
        if (sobra > 140) return 0;   // no es una fila: es un pedazo grande de la pantalla
        String resto = (" " + f + " ").replaceFirst(java.util.regex.Pattern.quote(" " + t + " "), " ");
        int p = 2;
        if (f.startsWith(t)) p += 2;
        boolean suyo = a.isEmpty();
        if (!a.isEmpty() && resto.contains(" " + a + " ")) { p += 4; suyo = true; }
        // El nombre del artista puede venir un poco distinto en Spotify: basta una palabra propia
        else for (String x : a.split(" ")) if (x.length() >= 4 && resto.contains(" " + x + " ")) { p += 3; suyo = true; break; }
        if ((" " + resto + " ").matches(".* (cancion|song|canciones) .*")) p += 2;
        if ((" " + resto + " ").matches(".*" + OTRA_COSA + ".*")) p -= 5;
        // Versiones que no se pidieron
        for (String v : new String[]{"karaoke", "en vivo", "live", "remix", "instrumental", "cover", "tributo"}) if ((" " + resto + " ").contains(" " + v + " ") && !llano(titulo).contains(v)) p -= 1;
        return Math.max(0, suyo ? p : Math.min(p, 3));   // de otro artista: no es
    }
}
