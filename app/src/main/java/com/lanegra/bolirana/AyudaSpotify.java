package com.lanegra.bolirana;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.accessibilityservice.GestureDescription;
import android.graphics.Path;
import android.graphics.Rect;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.KeyEvent;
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

    interface Teclas { boolean tecla(KeyEvent e); }
    private Teclas teclas;

    /** Mientras Spotify se ve sin la foto encima, los botones y las bolas se le siguen dando al juego. null: todo como siempre */
    void teclasAlJuego(Teclas t) { if (teclas == t) return; teclas = t; alDia(); }

    @Override protected boolean onKeyEvent(KeyEvent e) {
        int c = e.getKeyCode();
        if (teclas == null || c == KeyEvent.KEYCODE_VOLUME_UP || c == KeyEvent.KEYCODE_VOLUME_DOWN || c == KeyEvent.KEYCODE_VOLUME_MUTE || c == KeyEvent.KEYCODE_HOME || c == KeyEvent.KEYCODE_BACK || c == KeyEvent.KEYCODE_POWER) return false;
        return teclas.tecla(e);
    }

    /** Android guarda una copia de la pantalla y a veces no la renueva: así la próxima mirada es la de verdad */
    private void alDia() {
        try {
            AccessibilityServiceInfo i = getServiceInfo();
            if (i == null) return;
            if (teclas != null) i.flags |= AccessibilityServiceInfo.FLAG_REQUEST_FILTER_KEY_EVENTS; else i.flags &= ~AccessibilityServiceInfo.FLAG_REQUEST_FILTER_KEY_EVENTS;
            setServiceInfo(i);
            if (android.os.Build.VERSION.SDK_INT >= 33) clearCache();
        } catch (Exception ignored) { }
    }

    void parar() { if (tarea != null) ui.removeCallbacks(tarea); tarea = null; }

    private AccessibilityNodeInfo mejor;
    private int mejorP;
    private String mejorT;
    private final Rect caja = new Rect();
    /** Filas que ya se tocaron para esta canción y no sonaron (una sugerencia, una playlist con ese nombre): no se repiten */
    final java.util.Set<String> malas = new java.util.HashSet<>();
    String ultimaTocada = "";
    /** Spotify mostró sus resultados y la canción no estaba (distinto a que fallara el internet) */
    boolean noEsta;

    /** Busca en la pantalla de Spotify la fila de esa canción y la toca. Si el buscador salió vacío o sin escribir, escribe la búsqueda */
    void tocar(String titulo, String artista, String consulta, long maximo, Runnable quitarFoto, Fin fin) {
        parar();
        final long desde = SystemClock.elapsedRealtime();
        final String[] antes = {null};
        final long[] conLista = {0};    // desde cuándo se ven resultados sin que esté la canción
        noEsta = false;
        final boolean[] sinFoto = {false};
        final int[] pasos = {0, 0};     // cuántas veces se insistió en el buscador, cuántos toques para llegar a él
        final long[] ultima = {desde};  // cuándo se hizo lo último: buscar toma su tiempo, y volver a escribir lo hace empezar de cero
        tarea = new Runnable() {
            @Override public void run() {
                long ahora = SystemClock.elapsedRealtime(), van = ahora - desde;
                mejor = null; mejorP = 0; mejorT = "";
                alDia();
                AccessibilityNodeInfo raiz = raiz();
                if (raiz != null) try { recorrer(raiz, titulo, artista, 0); } catch (Exception ignored) { }
                
                // Tapado del todo, Spotify puede quedarse sin pintar los resultados: si demora, se destapa
                if (mejorP < 4 && van > (raiz == null ? 2500 : 4500) && !sinFoto[0]) { sinFoto[0] = true; Musica.reg("todavía sin resultados: se destapa Spotify"); quitarFoto.run(); }
                // La misma fila en dos miradas seguidas: la lista ya no se está moviendo
                if (mejor != null && mejorT.equals(antes[0]) && (mejorP >= 6 || van > 4000 && mejorP >= 4)) { dar(quitarFoto, fin); return; }
                antes[0] = mejor == null ? null : mejorT;
                conLista[0] = raiz == null || mejorP >= 4 || !hayResultados(raiz) ? 0 : conLista[0] == 0 ? ahora : conLista[0];
                // Los resultados llevan rato a la vista, ya se buscó de más de una forma, y no está
                if (conLista[0] > 0 && malas.isEmpty() && pasos[0] >= 2 && ahora - conLista[0] > 3000) { tarea = null; noEsta = true; fin.listo(false, "no está en los resultados · en pantalla: " + loQueSeVe(raiz)); return; }
                if (van > maximo) { tarea = null; fin.listo(false, raiz == null ? "no se ve Spotify · ventanas: " + ventanas() : "no reconocí la canción · en pantalla: " + loQueSeVe(raiz)); return; }
                if (raiz != null && mejorP < 4 && ahora - ultima[0] > (hayCampo(raiz) ? pasos[0] == 0 ? 6000 : 4500 : 1500)) try { if (destrabar(raiz, titulo, artista, consulta, pasos)) ultima[0] = ahora; } catch (Exception ignored) { }
                ui.postDelayed(this, 250);
            }
        };
        ui.postDelayed(tarea, 300);
    }

    private void dar(Runnable quitarFoto, Fin fin) {
        tarea = null;
        final AccessibilityNodeInfo n = mejor;
        ultimaTocada = llano(mejorT);
        final String que = mejorT + " (" + mejorP + ")";
        AccessibilityNodeInfo x = n;
        for (int k = 0; x != null && k < 7; k++, x = x.getParent()) if (sirveTocar(x)) try { if (x.performAction(AccessibilityNodeInfo.ACTION_CLICK)) { fin.listo(true, que); return; } } catch (Exception ignored) { }
        // Esa fila no acepta la orden: se toca con el dedo, en su sitio
        n.getBoundsInScreen(caja);
        if (caja.isEmpty()) { fin.listo(false, "sin dónde tocar: " + que); return; }
        final float px = caja.left + caja.width() * .35f, py = caja.exactCenterY();
        quitarFoto.run();
        ui.postDelayed(() -> {
            Path p = new Path();
            p.moveTo(px, py);
            boolean va = false;
            try { va = dispatchGesture(new GestureDescription.Builder().addStroke(new GestureDescription.StrokeDescription(p, 0, 60)).build(), null, null); } catch (Exception ignored) { }
            fin.listo(va, "con el dedo: " + que);
        }, 250);
    }

    private static boolean sirveTocar(AccessibilityNodeInfo n) { return n.isClickable() || n.getActionList().contains(AccessibilityNodeInfo.AccessibilityAction.ACTION_CLICK); }

    /** Pasó un rato y la canción no aparece: escribir la búsqueda, llegar al buscador o dejar solo canciones */
    private boolean destrabar(AccessibilityNodeInfo raiz, String titulo, String artista, String consulta, int[] pasos) {
        AccessibilityNodeInfo campo = buscarNodo(raiz, 0, n -> n.isEditable());
        if (campo != null) {
            if (pasos[0] >= 3) return false;
            // Si ya está escrita, primero el botón "buscar" del teclado; después se escribe un poco distinta, para que Spotify vuelva a preguntar
            if (pasos[0] == 0 && android.os.Build.VERSION.SDK_INT >= 30 && llano(propio(campo)).equals(llano(consulta)) && campo.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_IME_ENTER.getId())) { pasos[0]++; Musica.reg("ya estaba escrita: buscar"); return true; }
            String q = pasos[0] == 0 ? consulta : pasos[0] == 1 ? (artista + " " + Musica.corto(titulo, 60)).trim() : Musica.corto(titulo, 60);
            pasos[0]++;
            Bundle b = new Bundle();
            b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, q);
            campo.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
            boolean va = campo.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b);
            Musica.reg("escrita la búsqueda: " + q + (va ? "" : " (no la recibió)"));
            return true;
        }
        if (pasos[1] >= 4) return false;
        pasos[1]++;
        // El renglón de buscar primero; si no está, la pestaña Buscar de abajo
        AccessibilityNodeInfo b = buscarNodo(raiz, 0, n -> { String id = String.valueOf(n.getViewIdResourceName()), t = llano(propio(n)); return id.contains("search_field") || id.contains("find_search") || t.startsWith("que quieres") || t.startsWith("what do you want"); });
        if (b == null) b = buscarNodo(raiz, 0, n -> { String t = llano(propio(n)); return t.equals("buscar") || t.equals("search") || t.startsWith("buscar pestana") || t.startsWith("search tab"); });
        for (int k = 0; b != null && k < 6; k++, b = b.getParent()) if (sirveTocar(b)) { Musica.reg("al buscador: " + propio(b)); return b.performAction(AccessibilityNodeInfo.ACTION_CLICK); }
        return false;
    }

    private static boolean hayResultados(AccessibilityNodeInfo raiz) {
        int[] n = {0};
        try { buscarNodo(raiz, 0, x -> { if (!x.isEditable() && llano(propio(x)).matches("(.* )?(cancion|song|album|artista|artist|playlist|sencillo|single|podcast|episodio)( .*)?")) n[0]++; return n[0] >= 3; }); } catch (Exception ignored) { }
        return n[0] >= 3;
    }

    private static boolean hayCampo(AccessibilityNodeInfo raiz) { try { return buscarNodo(raiz, 0, n -> n.isEditable()) != null; } catch (Exception e) { return false; } }

    private interface Es { boolean este(AccessibilityNodeInfo n); }

    private static AccessibilityNodeInfo buscarNodo(AccessibilityNodeInfo n, int hondo, Es e) {
        if (n == null || hondo > 60) return null;
        if (e.este(n)) return n;
        for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo r = buscarNodo(n.getChild(i), hondo + 1, e); if (r != null) return r; }
        return null;
    }

    private static String propio(AccessibilityNodeInfo n) { CharSequence x = n.getText() != null && n.getText().length() > 0 ? n.getText() : n.getContentDescription(); return x == null ? "" : x.toString(); }

    /** Para el registro: los textos de la pantalla de Spotify, y así saber por qué no la reconoció */
    private static String loQueSeVe(AccessibilityNodeInfo raiz) {
        StringBuilder b = new StringBuilder();
        int[] c = {0};
        buscarNodo(raiz, 0, n -> { c[0]++; String t = propio(n).trim(); if (!t.isEmpty()) b.append(t.length() > 45 ? t.substring(0, 45) : t).append(n.isEditable() ? " [campo]" : "").append(" | "); return b.length() > 900; });
        return (b.length() == 0 ? "nada con texto" : b.toString()) + " (" + c[0] + " piezas)";
    }

    private String ventanas() {
        StringBuilder b = new StringBuilder();
        try { for (AccessibilityWindowInfo w : getWindows()) { AccessibilityNodeInfo r = w.getRoot(); b.append(r == null ? "?" + w.getType() : String.valueOf(r.getPackageName())).append(' '); } } catch (Exception ignored) { }
        return b.toString().trim();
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
        // Las filas que se pueden tocar, y también el renglón que tiene el nombre aunque Spotify no la marque como tocable
        boolean nombre = !n.isEditable() && llano(propio(n)).startsWith(Rocola.simple(Musica.corto(t, 45)));
        if (!n.isEditable() && (sirveTocar(n) || nombre)) {
            medir(n, n, t, a);
            if (nombre && !sirveTocar(n)) { AccessibilityNodeInfo p = n.getParent(); for (int k = 0; p != null && k < 3; k++, p = p.getParent()) medir(n, p, t, a); }
        }
        for (int i = 0; i < n.getChildCount(); i++) recorrer(n.getChild(i), t, a, hondo + 1);
    }

    /** donde: lo que se tocaría; fila: de dónde se lee el texto */
    private void medir(AccessibilityNodeInfo donde, AccessibilityNodeInfo fila, String t, String a) {
        StringBuilder b = new StringBuilder();
        texto(fila, b, 0);
        int p = puntos(b.toString(), t, a);
        if (p > mejorP && !malas.contains(llano(b.toString()))) { mejorP = p; mejor = donde; mejorT = b.toString(); }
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
        // Spotify escribe aparte "Canción • Artista". La palabra metida en un nombre largo ("… canción famosa viral") no vale
        boolean rotulo = false;
        for (String x : fila.split(" [·•|] |, ")) if (llano(x).matches("(cancion|song|e cancion|explicito cancion)( .*)?") && llano(x).split(" ").length <= 2 + a.split(" ").length + 6) rotulo = true;
        if (rotulo) p += 2;
        if ((" " + resto + " ").matches(".*" + OTRA_COSA + ".*")) p -= 5;
        // Versiones que no se pidieron
        for (String v : new String[]{"karaoke", "en vivo", "live", "remix", "instrumental", "cover", "tributo"}) if ((" " + resto + " ").contains(" " + v + " ") && !llano(titulo).contains(v)) p -= 1;
        // Sin ese rótulo y con muchas palabras de más: es una sugerencia o una playlist, no la canción
        int mas = 0;
        for (String x : resto.trim().split(" ")) if (x.length() > 2 && !(" " + a + " ").contains(" " + x + " ") && !llano(titulo).contains(x)) mas++;
        if (!rotulo && mas >= 3) return Math.min(Math.max(0, p), 3);
        return Math.max(0, suyo ? p : Math.min(p, 3));   // de otro artista: no es
    }
}
