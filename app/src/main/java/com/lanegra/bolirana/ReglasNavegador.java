package com.lanegra.bolirana;

import java.util.Locale;

/**
 * Qué hace el navegador oculto de DMusic con cada página que una pestaña quiere abrir. Sin Android: se prueba en el PC.
 * Los sitios de conversión cambian de dominio sin aviso (y2mate.gs → y2-mate.sc): si el propio sitio redirige la
 * página principal, se sigue y ese dominio pasa a ser "el sitio" de la pestaña.
 */
final class ReglasNavegador {
    private ReglasNavegador() { }

    static final int ABRIR = 0, NO_ABRIR = 1, ES_EL_ARCHIVO = 2, MUDANZA = 3;

    static boolean deSitio(String h, String sitio) {
        h = h == null ? "" : h.toLowerCase(Locale.ROOT);
        return !sitio.isEmpty() && (h.equals(sitio) || h.endsWith("." + sitio));
    }

    static String sitioDeHost(String h) { h = h == null ? "" : h.toLowerCase(Locale.ROOT); return h.startsWith("www.") ? h.substring(4) : h; }

    /**
     * @param pestana     "yt", "dfree" o "y2"
     * @param host        host de la dirección pedida
     * @param redireccion el servidor contestó "está en otra dirección" (no fue un clic ni un script)
     * @param principal   es la página de la pestaña (no un marco interno)
     * @param sitio       el sitio actual de la pestaña
     */
    static int decidir(String pestana, String host, boolean redireccion, boolean principal, String sitio) {
        switch (pestana) {
            case "y2":
                if (deSitio(host, sitio)) return ABRIR;
                if (redireccion && principal) return MUDANZA;
                return ES_EL_ARCHIVO;            // otro sitio sin redirección: es el botón de descarga
            case "dfree":
                if (deSitio(host, sitio)) return ABRIR;
                return redireccion && principal ? MUDANZA : NO_ABRIR;
            default:   // yt: YouTube y su página de cookies
                return deSitio(host, "youtube.com") || deSitio(host, "google.com") || deSitio(host, sitio) ? ABRIR : NO_ABRIR;
        }
    }
}
