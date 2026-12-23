package com.lanegra.bolirana;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;

/** Descargas por internet para DMusic: el archivo final (con las cookies del navegador oculto) y las carátulas */
public class RedHttp implements DescargasMusica.Red {
    private static final int MAX_AUDIO = 120 * 1024 * 1024;

    private static HttpURLConnection abrir(String url, Map<String, String> cab) throws Exception {
        String u = url;
        for (int saltos = 0; saltos < 6; saltos++) {
            HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
            c.setInstanceFollowRedirects(false);              // se siguen a mano (también de http a https)
            c.setConnectTimeout(20000);
            c.setReadTimeout(60000);
            if (cab != null) for (Map.Entry<String, String> x : cab.entrySet()) c.setRequestProperty(x.getKey(), x.getValue());
            int e = c.getResponseCode();
            if (e >= 300 && e < 400 && c.getHeaderField("Location") != null) {
                u = new URL(new URL(u), c.getHeaderField("Location")).toString();
                c.disconnect();
                // las cookies eran del primer sitio: al cambiar de sitio no se mandan
                if (cab != null && !new URL(u).getHost().equalsIgnoreCase(new URL(url).getHost())) { cab = new java.util.HashMap<>(cab); cab.remove("Cookie"); }
                continue;
            }
            return c;
        }
        throw new Exception("Demasiadas redirecciones");
    }

    @Override
    public void bajar(String url, Map<String, String> cab, File destino, DescargasMusica.Progreso p, DescargasMusica.Cancelable cancel) throws Exception {
        HttpURLConnection c = abrir(url, cab);
        try {
            int e = c.getResponseCode();
            if (e != 200) throw new Exception("El servidor respondió " + e);
            String tipo = c.getContentType() == null ? "" : c.getContentType().toLowerCase(java.util.Locale.ROOT);
            if (tipo.startsWith("text/html") || tipo.contains("json")) throw new Exception("Llegó una página en vez del audio");
            long total = c.getContentLengthLong();
            if (total > MAX_AUDIO) throw new Exception("El archivo es demasiado grande");
            long rec = 0, ultimo = 0;
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(destino)) {
                byte[] b = new byte[65536];
                for (int n; (n = in.read(b)) > 0; ) {
                    if (cancel != null && cancel.cancelado()) throw new Exception("Cancelada");
                    out.write(b, 0, n);
                    rec += n;
                    if (rec > MAX_AUDIO) throw new Exception("El archivo es demasiado grande");
                    long ahora = System.currentTimeMillis();
                    if (p != null && ahora - ultimo > 250) { ultimo = ahora; p.avance(rec, Math.max(total, 0)); }
                }
            }
            if (total > 0 && rec < total) throw new Exception("La descarga se cortó");
            if (p != null) p.avance(rec, total > 0 ? total : rec);
        } catch (Exception x) {
            //noinspection ResultOfMethodCallIgnored
            destino.delete();
            throw x;
        } finally { c.disconnect(); }
    }

    @Override
    public byte[] traer(String url, int max) throws Exception {
        HttpURLConnection c = abrir(url, null);
        try {
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] b = new byte[16384];
                for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > max) throw new Exception("demasiado grande"); }
                return o.toByteArray();
            }
        } finally { c.disconnect(); }
    }
}
