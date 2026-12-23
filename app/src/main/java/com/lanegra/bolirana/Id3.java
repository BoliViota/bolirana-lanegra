package com.lanegra.bolirana;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Etiquetas ID3v2.3 de un MP3 (título, artista, álbum y carátula): las mismas que escribe DMusic en AUREX.
 * Se quita la etiqueta que traiga el archivo y se pone la nueva al inicio; el audio no se toca.
 */
public final class Id3 {
    private Id3() { }

    /** Tamaño de la etiqueta ID3v2 al inicio (0 si no tiene) */
    static int largoEtiqueta(byte[] cab) {
        if (cab.length < 10 || cab[0] != 'I' || cab[1] != 'D' || cab[2] != '3') return 0;
        int s = ((cab[6] & 0x7f) << 21) | ((cab[7] & 0x7f) << 14) | ((cab[8] & 0x7f) << 7) | (cab[9] & 0x7f);
        return 10 + s + ((cab[5] & 0x10) != 0 ? 10 : 0);
    }

    private static void marco(ByteArrayOutputStream o, String id, byte[] cuerpo) {
        o.write(id.getBytes(StandardCharsets.ISO_8859_1), 0, 4);
        int n = cuerpo.length;
        o.write((n >>> 24) & 0xff); o.write((n >>> 16) & 0xff); o.write((n >>> 8) & 0xff); o.write(n & 0xff);
        o.write(0); o.write(0);
        o.write(cuerpo, 0, n);
    }

    private static void texto(ByteArrayOutputStream o, String id, String t) {
        if (t == null || t.trim().isEmpty()) return;
        if (t.length() > 500) t = t.substring(0, 500);
        ByteArrayOutputStream c = new ByteArrayOutputStream();
        c.write(1);                                    // UTF-16 con BOM
        c.write(0xff); c.write(0xfe);
        byte[] u = t.getBytes(StandardCharsets.UTF_16LE);
        c.write(u, 0, u.length);
        c.write(0); c.write(0);
        marco(o, id, c.toByteArray());
    }

    /** La etiqueta completa. cara: JPG (o PNG) o null */
    public static byte[] etiqueta(String titulo, String artista, String album, byte[] cara) {
        ByteArrayOutputStream m = new ByteArrayOutputStream();
        texto(m, "TIT2", titulo);
        texto(m, "TPE1", artista);
        texto(m, "TALB", album);
        if (cara != null && cara.length > 0) {
            boolean png = cara.length > 4 && (cara[0] & 0xff) == 0x89 && cara[1] == 'P';
            ByteArrayOutputStream c = new ByteArrayOutputStream();
            c.write(0);
            byte[] mime = ((png ? "image/png" : "image/jpeg") + "\0").getBytes(StandardCharsets.ISO_8859_1);
            c.write(mime, 0, mime.length);
            c.write(3);                                // portada (frontal)
            c.write(0);                                // descripción vacía
            c.write(cara, 0, cara.length);
            marco(m, "APIC", c.toByteArray());
        }
        byte[] cuerpo = m.toByteArray();
        int n = cuerpo.length;
        ByteArrayOutputStream o = new ByteArrayOutputStream(n + 10);
        o.write('I'); o.write('D'); o.write('3'); o.write(3); o.write(0); o.write(0);
        o.write((n >> 21) & 0x7f); o.write((n >> 14) & 0x7f); o.write((n >> 7) & 0x7f); o.write(n & 0x7f);
        o.write(cuerpo, 0, n);
        return o.toByteArray();
    }

    /** Escribe la etiqueta en el archivo (por un temporal; si algo falla, el archivo queda como estaba) */
    public static void escribir(File mp3, String titulo, String artista, String album, byte[] cara) throws Exception {
        byte[] cab = new byte[10];
        int quitar;
        try (InputStream in = new FileInputStream(mp3)) { int n = in.read(cab); quitar = n == 10 ? largoEtiqueta(cab) : 0; }
        File tmp = new File(mp3.getPath() + ".id3");
        try (InputStream in = new FileInputStream(mp3); OutputStream out = new FileOutputStream(tmp)) {
            out.write(etiqueta(titulo, artista, album, cara));
            long saltar = quitar;
            while (saltar > 0) { long s = in.skip(saltar); if (s <= 0) break; saltar -= s; }
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
        }
        if (!tmp.renameTo(mp3)) {
            //noinspection ResultOfMethodCallIgnored
            mp3.delete();
            if (!tmp.renameTo(mp3)) throw new Exception("No se pudo guardar el archivo");
        }
    }

    /** ¿Parece un MP3? (etiqueta ID3 o un cuadro de audio al inicio) */
    public static boolean pareceMp3(File f) {
        byte[] b = new byte[10];
        try (InputStream in = new FileInputStream(f)) {
            if (in.read(b) < 4) return false;
            if (b[0] == 'I' && b[1] == 'D' && b[2] == '3') return true;
            return (b[0] & 0xff) == 0xff && (b[1] & 0xe0) == 0xe0;
        } catch (Exception e) { return false; }
    }
}
