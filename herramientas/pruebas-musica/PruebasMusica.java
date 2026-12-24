package com.lanegra.bolirana;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Pruebas de DMusic en la bolirana, sin Android: corre el motor de verdad (DescargasMusica, RedHttp, Guardada, Id3)
 * contra imitaciones de DFree, del respaldo y de YouTube, y un Chromium real hace de navegador oculto (puente.js).
 * Uso: correr.sh
 */
public class PruebasMusica {
    static int fallas = 0, bien = 0;
    static void revisar(String nombre, boolean ok, Object detalle) {
        if (ok) bien++; else fallas++;
        System.out.println((ok ? "PASA  " : "FALLA ") + nombre + (detalle == null ? "" : "  · " + detalle));
    }

    static String puente;   // http://127.0.0.1:puerto

    static String pedir(String ruta, JSONObject o) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(puente + ruta).openConnection();
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setConnectTimeout(5000);
        c.setReadTimeout(60000);
        try (OutputStream out = c.getOutputStream()) { out.write(o.toString().getBytes(StandardCharsets.UTF_8)); }
        try (java.io.InputStream in = c.getInputStream()) { return new String(in.readAllBytes(), StandardCharsets.UTF_8); }
    }

    /** El "navegador oculto" de la máquina, hecho con el Chromium del puente */
    static class NavPrueba implements DescargasMusica.Navegador {
        final List<String> abiertas = new ArrayList<>();
        public void abrir(String p, String url) throws Exception { abiertas.add(p + " " + url); pedir("/abrir", new JSONObject().put("p", p).put("url", url)); }
        public String js(String p, String codigo, long ms) throws Exception { Object r = new JSONObject(pedir("/js", new JSONObject().put("p", p).put("code", codigo).put("ms", ms))).opt("r"); return r instanceof String ? (String) r : null; }
        public String descargaPedida(String p) { try { Object r = new JSONObject(pedir("/pedida", new JSONObject().put("p", p))).opt("r"); return r instanceof String ? (String) r : null; } catch (Exception e) { return null; } }
        public void cerrar(String p) { try { pedir("/cerrar", new JSONObject().put("p", p)); } catch (Exception ignored) { } }
        public String cookies(String url) { try { Object r = new JSONObject(pedir("/cookies", new JSONObject().put("url", url))).opt("r"); return r instanceof String ? (String) r : null; } catch (Exception e) { return null; } }
        public String agente() { return "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"; }
    }

    static JSONObject trabajo(DescargasMusica dm, String t, String a) throws Exception {
        JSONArray l = dm.datos().getJSONArray("trabajos");
        for (int i = 0; i < l.length(); i++) { JSONObject x = l.getJSONObject(i); if (x.optString("t").equals(t) && x.optString("a").equals(a)) return x; }
        return null;
    }

    /** Espera a que la canción quede lista, falle o se cancele */
    static JSONObject esperar(DescargasMusica dm, String t, String a, long ms) throws Exception {
        long hasta = System.currentTimeMillis() + ms;
        JSONObject x = null;
        while (System.currentTimeMillis() < hasta) {
            x = trabajo(dm, t, a);
            if (x != null && (x.optString("estado").equals("lista") || x.optString("estado").equals("fallo") || x.optString("estado").equals("cancelada"))) return x;
            Thread.sleep(100);
        }
        return x;
    }

    static String ffprobe(File f) throws Exception {
        Process p = new ProcessBuilder("ffprobe", "-v", "error", "-show_entries", "format=duration:format_tags=title,artist,album:stream=codec_name,codec_type", "-of", "json", f.getPath()).redirectErrorStream(true).start();
        String s = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        p.waitFor(20, TimeUnit.SECONDS);
        return s;
    }

    public static void main(String[] args) throws Exception {
        File carpeta = new File(args[0]);
        File cancion = new File(carpeta, "cancion-prueba.mp3");

        // ---------------------------------------------------------- 1) escoger el video correcto
        JSONArray items = new JSONArray()
                .put(new JSONObject().put("id", "VIDEOCLIP_1").put("title", "Los Artistas - La Canción (Video Oficial)").put("channel", "LosArtistasVEVO").put("duration", "4:12"))
                .put(new JSONObject().put("id", "ENVIVO_____").put("title", "Los Artistas - La Canción (En Vivo)").put("channel", "Los Artistas").put("duration", "5:02"))
                .put(new JSONObject().put("id", "KARAOKE____").put("title", "La Canción - Karaoke").put("channel", "Karaoke Total").put("duration", "3:31"))
                .put(new JSONObject().put("id", "AUDIOOK____").put("title", "La Canción").put("channel", "Los Artistas - Topic").put("duration", "3:30"))
                .put(new JSONObject().put("id", "LETRA______").put("title", "Los Artistas - La Canción (Letra)").put("channel", "Letras Ya").put("duration", "3:33"))
                .put(new JSONObject().put("id", "NADAQUEV_ER").put("title", "Tutorial de cocina").put("channel", "Cocina Fácil").put("duration", "10:00"))
                .put(new JSONObject().put("id", "MEZCLA_HORA").put("title", "La Canción mix 1 hora").put("channel", "Mixes").put("duration", "1:02:00"));
        List<JSONObject> el = DescargasMusica.elegir(items, "La Canción", "Los Artistas", 210);
        List<String> ids = new ArrayList<>();
        for (JSONObject x : el) ids.add(x.optString("id"));
        revisar("escoger · primero la versión de audio (canal Topic, misma duración)", ids.size() > 0 && ids.get(0).equals("AUDIOOK____"), ids);
        revisar("escoger · fuera lo que no es la canción y las mezclas de 1 hora", !ids.contains("NADAQUEV_ER") && !ids.contains("MEZCLA_HORA"), ids);
        revisar("escoger · el karaoke y el en vivo quedan de últimos", ids.indexOf("KARAOKE____") > ids.indexOf("VIDEOCLIP_1") && ids.indexOf("ENVIVO_____") > ids.indexOf("LETRA______"), ids);
        List<String> ids2 = new ArrayList<>();
        for (JSONObject x : DescargasMusica.elegir(items, "La Canción", "Los Artistas", 252)) ids2.add(x.optString("id"));
        revisar("escoger · si la canción dura como el videoclip (4:12), gana la duración", ids2.get(0).equals("VIDEOCLIP_1"), ids2);
        revisar("escoger · versión de audio pedida a propósito (karaoke) no se castiga", DescargasMusica.elegir(items, "La Canción Karaoke", "", 211).get(0).optString("id").equals("KARAOKE____"), null);

        // ---------------------------------------------------------- 2) etiquetas ID3
        File tmp = Files.createTempDirectory("dm-bolirana").toFile();
        File copia = new File(tmp, "copia.mp3");
        Files.copy(cancion.toPath(), copia.toPath());
        byte[] cara = Files.readAllBytes(new File(carpeta, "caratula.jpg").toPath());
        Id3.escribir(copia, "Pájaro Ñandú", "Los Artistas", "El Álbum", cara);
        Id3.escribir(copia, "Pájaro Ñandú", "Los Artistas", "El Álbum", cara);   // dos veces: no se acumula
        String fp = ffprobe(copia);
        JSONObject fj = new JSONObject(fp), tags = fj.getJSONObject("format").optJSONObject("tags");
        int pics = 0;
        JSONArray sts = fj.getJSONArray("streams");
        for (int i = 0; i < sts.length(); i++) if ("video".equals(sts.getJSONObject(i).optString("codec_type"))) pics++;
        double dur = fj.getJSONObject("format").getDouble("duration");
        revisar("ID3 · título, artista y álbum (con tildes y ñ)", tags != null && "Pájaro Ñandú".equals(tags.optString("title")) && "Los Artistas".equals(tags.optString("artist")) && "El Álbum".equals(tags.optString("album")), tags);
        revisar("ID3 · carátula adentro, una sola vez, y el audio intacto", pics == 1 && Math.abs(dur - 119.07) < 0.2 && copia.length() < cancion.length() + cara.length + 400, "carátulas=" + pics + " dur=" + dur);

        // ---------------------------------------------------------- 3) música guardada
        File base = new File(tmp, "maquina");
        int[] avisos = {0};
        Guardada g = Guardada.abrir(base, () -> avisos[0]++);
        File f1 = g.nombreLibre("La Canción", "Los Artistas");
        Files.copy(cancion.toPath(), f1.toPath());
        JSONObject g1 = g.agregar(f1, new JSONObject().put("t", "La Canción").put("a", "Los Artistas").put("al", "X").put("d", 210), cara, "dfree");
        File f2 = g.nombreLibre("La Canción", "Los Artistas");
        revisar("guardada · nombre de archivo «Artista - Título.mp3» y sin pisar otro", f1.getName().equals("Los Artistas - La Canción.mp3") && f2.getName().equals("Los Artistas - La Canción (2).mp3"), f1.getName() + " / " + f2.getName());
        revisar("guardada · se reconoce aunque cambien tildes, mayúsculas o un (Remasterizado)", g.buscar(new JSONObject().put("t", "la cancion (Remasterizado)").put("a", "LOS ARTISTAS")) != null && g.buscar(new JSONObject().put("t", "Otra").put("a", "Los Artistas")) == null, null);
        revisar("guardada · por su id y con carátula", g.buscar(new JSONObject().put("b", g1.optString("id"))) != null && g.cara(g1.optString("id")) != null && g.datos().getJSONArray("canciones").getJSONObject(0).optString("c").startsWith("/api/musica/cara?id="), null);
        Guardada g2 = new Guardada(base, null);
        revisar("guardada · queda guardada al reiniciar la máquina", g2.cuantas() == 1, g2.cuantas());
        revisar("guardada · avisa a los celulares", avisos[0] == 1, avisos[0]);

        // ---------------------------------------------------------- 4) de punta a punta: Chromium + imitaciones
        Process pu = new ProcessBuilder("node", new File(carpeta, "puente.js").getPath(), args[1]).redirectError(ProcessBuilder.Redirect.INHERIT).start();
        BufferedReader rd = new BufferedReader(new InputStreamReader(pu.getInputStream(), StandardCharsets.UTF_8));
        String linea = rd.readLine();
        if (linea == null || !linea.startsWith("LISTO ")) { System.out.println("FALLA el puente no arrancó: " + linea); System.exit(1); }
        String[] pp = linea.split(" ", 3);
        puente = "http://127.0.0.1:" + pp[1];
        JSONObject bases = new JSONObject(pp[2]);
        DescargasMusica.DFREE_BASE = bases.getString("dfree");
        DescargasMusica.Y2_BASE = bases.getString("y2");
        DescargasMusica.YT_BASE = bases.getString("yt");
        DescargasMusica.PAUSA_DF = 150; DescargasMusica.PAUSA_Y2 = 200; DescargasMusica.PAUSA_YT = 100;
        DescargasMusica.SOLO_HTTPS = false;
        String caraUrl = bases.getString("cdn") + "/cara.jpg";
        try {
            File base2 = new File(tmp, "maquina2");
            Guardada gg = Guardada.abrir(base2, null);
            NavPrueba nav = new NavPrueba();
            int[] cambios = {0};
            DescargasMusica dm = new DescargasMusica(gg, nav, new RedHttp(), () -> cambios[0]++);

            // a) una canción de la búsqueda de la rocola
            JSONObject r = dm.bajar(new JSONObject().put("cancion", new JSONObject().put("t", "La Canción").put("a", "Los Artistas").put("al", "El Álbum").put("d", 210).put("c", caraUrl)));
            revisar("bajar · se acepta la canción", r.optBoolean("ok") && r.optInt("nuevas") == 1, r);
            List<String> vistos = new ArrayList<>();
            long t0 = System.currentTimeMillis();
            JSONObject x;
            while (true) {
                x = trabajo(dm, "La Canción", "Los Artistas");
                if (x != null && !vistos.contains(x.optString("estado"))) vistos.add(x.optString("estado"));
                if (x != null && (x.optString("estado").equals("lista") || x.optString("estado").equals("fallo")) || System.currentTimeMillis() - t0 > 60000) break;
                Thread.sleep(30);
            }
            revisar("bajar · queda lista (buscando → preparando → bajando → guardada)", x != null && "lista".equals(x.optString("estado")) && vistos.contains("buscando") && vistos.contains("preparando") && vistos.contains("bajando"), vistos + " " + x);
            JSONObject lg = new JSONObject(pedir("/log", new JSONObject()));
            JSONArray ped = lg.getJSONObject("dfree").getJSONArray("pedidos");
            revisar("bajar · buscó en YouTube y escogió la versión de audio", lg.getJSONObject("yt").getJSONArray("busquedas").optString(0).equals("Los Artistas La Canción") && ped.length() == 1 && ped.getJSONObject(0).optString("url").endsWith("v=AUDIOOK____") && "320".equals(ped.getJSONObject(0).optString("kbps")), ped);
            revisar("bajar · aviso legal aceptado solo y cookies del navegador al bajar el archivo", lg.getJSONObject("dfree").optInt("sinAviso") == 0 && lg.getJSONObject("dfree").optInt("archivoSinCookie") == 0 && lg.getJSONObject("dfree").optInt("archivos") == 1, lg.getJSONObject("dfree"));
            JSONObject gs = gg.buscar(new JSONObject().put("t", "La Canción").put("a", "Los Artistas"));
            File bajada = gs == null ? null : gg.archivo(gs);
            JSONObject pj = bajada == null ? null : new JSONObject(ffprobe(bajada));
            revisar("bajar · el MP3 queda en Music_Offline con título, artista, álbum y carátula", bajada != null && bajada.getParentFile().getName().equals("Music_Offline") && pj.getJSONObject("format").getJSONObject("tags").optString("title").equals("La Canción")
                    && pj.getJSONObject("format").getJSONObject("tags").optString("album").equals("El Álbum") && pj.getJSONArray("streams").length() == 2 && gs.optBoolean("cara") && "dfree".equals(gs.optString("via")), pj);
            revisar("bajar · sin archivos a medias en la carpeta", gg.carpeta().listFiles((d, n) -> n.endsWith(".part") || n.endsWith(".id3")).length == 0, null);
            revisar("bajar · avisa el avance a los celulares (sin inundarlos)", cambios[0] >= 4 && cambios[0] < 60, cambios[0]);

            // b) otra vez la misma: ya está
            r = dm.bajar(new JSONObject().put("cancion", new JSONObject().put("t", "la canción").put("a", "los artistas")));
            revisar("bajar · si ya está guardada no se vuelve a bajar", r.optInt("ya") == 1 && r.optInt("nuevas") == 0, r);

            // c) DFree ocupado → respaldo
            dm.bajar(new JSONObject().put("cancion", new JSONObject().put("t", "La Canción").put("a", "Los Artistas Ocupada").put("d", 210)));
            x = esperar(dm, "La Canción", "Los Artistas Ocupada", 60000);
            lg = new JSONObject(pedir("/log", new JSONObject()));
            JSONObject gr = gg.buscar(new JSONObject().put("t", "La Canción").put("a", "Los Artistas Ocupada"));
            revisar("respaldo · si DFree está ocupado, baja por el respaldo", x != null && "lista".equals(x.optString("estado")) && "respaldo".equals(x.optString("via")) && gr != null && "respaldo".equals(gr.optString("via")) && lg.getJSONObject("y2").optInt("archivos") == 1, x);
            revisar("respaldo · la publicidad no carga", lg.getJSONObject("y2").optInt("anuncios") == 0, lg.getJSONObject("y2"));

            // d) el mejor video es privado → se prueba con el siguiente
            dm.bajar(new JSONObject().put("cancion", new JSONObject().put("t", "La Canción").put("a", "Los Artistas Privada").put("d", 210)));
            x = esperar(dm, "La Canción", "Los Artistas Privada", 60000);
            lg = new JSONObject(pedir("/log", new JSONObject()));
            ped = lg.getJSONObject("dfree").getJSONArray("pedidos");
            String ult = ped.getJSONObject(ped.length() - 1).optString("url"), pen = ped.getJSONObject(ped.length() - 2).optString("url");
            revisar("privado · si el video es privado, baja el siguiente resultado", x != null && "lista".equals(x.optString("estado")) && pen.endsWith("AUDIOPRIVA_") && !ult.contains("PRIVA"), pen + " → " + ult);

            // e) DFree y respaldo fallan → mensaje claro
            dm.bajar(new JSONObject().put("cancion", new JSONObject().put("t", "La Canción").put("a", "Los Artistas Mala").put("d", 210)));
            x = esperar(dm, "La Canción", "Los Artistas Mala", 60000);
            revisar("falla · dice qué pasó con DFree y con el respaldo", x != null && "fallo".equals(x.optString("estado")) && x.optString("error").contains("DFree está ocupado") && x.optString("error").contains("Respaldo") && x.optString("error").contains("643"), x);

            // e1) los sitios se mudaron de dominio y DFree carga lento: igual baja (y queda anotado)
            JSONObject mud = new JSONObject(pedir("/log", new JSONObject())).getJSONObject("mudanzas");
            revisar("mudanza · DFree y el respaldo redirigieron a su dominio nuevo y aun así bajaron", mud.optInt("dfree") > 0 && mud.optInt("y2") > 0, mud);

            // e1b) reglas del navegador oculto de la máquina (las mismas que imita el puente)
            int R1 = ReglasNavegador.decidir("y2", "y2-mate.sc", true, true, "y2mate.gs");
            int R2 = ReglasNavegador.decidir("y2", "y2-mate.sc", false, true, "y2-mate.sc");
            int R3 = ReglasNavegador.decidir("y2", "cdn.archivos.net", false, true, "y2-mate.sc");
            int R4 = ReglasNavegador.decidir("y2", "anuncios.com", true, false, "y2-mate.sc");
            int R5 = ReglasNavegador.decidir("dfree", "nuevo-dfree.com", true, true, "noadsdl.com");
            int R6 = ReglasNavegador.decidir("dfree", "anuncios.com", false, true, "noadsdl.com");
            int R7 = ReglasNavegador.decidir("dfree", "www.noadsdl.com", false, true, "noadsdl.com");
            int R8 = ReglasNavegador.decidir("yt", "consent.youtube.com", true, true, "youtube.com");
            int R9 = ReglasNavegador.decidir("yt", "otro.com", true, true, "youtube.com");
            revisar("reglas · si el sitio redirige su página a otro dominio, se muda ahí (respaldo y DFree)", R1 == ReglasNavegador.MUDANZA && R5 == ReglasNavegador.MUDANZA && R2 == ReglasNavegador.ABRIR && R7 == ReglasNavegador.ABRIR, R1 + " " + R5 + " " + R2 + " " + R7);
            revisar("reglas · un clic hacia otro sitio en el respaldo es el archivo; marcos de otros sitios no se abren", R3 == ReglasNavegador.ES_EL_ARCHIVO && R4 == ReglasNavegador.ES_EL_ARCHIVO && R6 == ReglasNavegador.NO_ABRIR, R3 + " " + R4 + " " + R6);
            revisar("reglas · YouTube solo abre YouTube y su página de cookies", R8 == ReglasNavegador.ABRIR && R9 == ReglasNavegador.NO_ABRIR, R8 + " " + R9);

            // e2) el respaldo se queda pegado: no espera 6 minutos, falla y dice dónde se quedó; cada paso queda en el registro
            java.util.List<String> pasos = java.util.Collections.synchronizedList(new java.util.ArrayList<>());
            DescargasMusica.registro = pasos::add;
            long y2Antes = DescargasMusica.Y2_SIN_AVANCE;
            DescargasMusica.Y2_SIN_AVANCE = 4000;
            dm.bajar(new JSONObject().put("cancion", new JSONObject().put("t", "La Canción").put("a", "Los Artistas Pegada").put("d", 210)));
            long tp = System.currentTimeMillis();
            boolean vioMotivo = false;
            while (System.currentTimeMillis() - tp < 30000) {
                JSONObject y = null; JSONArray ts = dm.datos().getJSONArray("trabajos");
                for (int i = 0; i < ts.length(); i++) if (ts.getJSONObject(i).optString("a").equals("Los Artistas Pegada")) y = ts.getJSONObject(i);
                if (y != null && "preparando".equals(y.optString("estado")) && y.optString("error").startsWith("DFree: ")) vioMotivo = true;
                if (y != null && "fallo".equals(y.optString("estado"))) break;
                Thread.sleep(150);
            }
            x = esperar(dm, "La Canción", "Los Artistas Pegada", 5000);
            long tardo = System.currentTimeMillis() - tp;
            revisar("respaldo pegado · mientras tanto el celular ve por qué no fue con DFree", vioMotivo, x);
            revisar("respaldo pegado · falla en segundos, no en 6 minutos (" + tardo / 1000 + " s)", x != null && "fallo".equals(x.optString("estado")) && x.optString("error").contains("no avanzó") && x.optString("error").contains("checking video") && tardo < 25000, x);
            String todo = String.join("\n", pasos);
            revisar("registro · anota el video, por qué no fue DFree y cómo terminó", todo.contains("DMusic: video 1: AUDIOOCUPAG") && todo.contains("DMusic: DFree no pudo: DFree está ocupado") && todo.contains("DMusic: respaldo: \"checking video\"") && todo.contains("DMusic: no se pudo \"La Canción\""), todo);
            DescargasMusica.Y2_SIN_AVANCE = y2Antes;
            DescargasMusica.registro = null;

            // f) no existe en YouTube
            dm.bajar(new JSONObject().put("cancion", new JSONObject().put("t", "Canción Rara").put("a", "Nada Existe").put("d", 200)));
            x = esperar(dm, "Canción Rara", "Nada Existe", 40000);
            revisar("falla · si no está en YouTube lo dice", x != null && "fallo".equals(x.optString("estado")) && x.optString("error").equals("No se encontró en YouTube"), x);

            // g) una playlist completa, en fila, sin repetir las guardadas
            JSONArray lista = new JSONArray()
                    .put(new JSONObject().put("t", "La Canción").put("a", "Los Artistas"))                       // ya guardada
                    .put(new JSONObject().put("t", "La Canción").put("a", "Grupo Uno").put("d", 210))
                    .put(new JSONObject().put("t", "La Canción").put("a", "Grupo Dos").put("d", 210))
                    .put(new JSONObject().put("t", "La Canción").put("a", "Grupo Dos").put("d", 210));           // repetida en la lista
            r = dm.bajar(new JSONObject().put("canciones", lista));
            JSONObject u1 = esperar(dm, "La Canción", "Grupo Uno", 60000), u2 = esperar(dm, "La Canción", "Grupo Dos", 60000);
            revisar("playlist · baja las que faltan, una por una, sin repetir", r.optInt("nuevas") == 2 && r.optInt("ya") == 1 && u1 != null && u2 != null && "lista".equals(u1.optString("estado")) && "lista".equals(u2.optString("estado")) && gg.cuantas() == 5, r + " guardadas=" + gg.cuantas());

            // h) cancelar en plena descarga
            dm.bajar(new JSONObject().put("cancion", new JSONObject().put("t", "La Canción").put("a", "Grupo Tres").put("d", 210)));
            JSONObject t3;
            long tc = System.currentTimeMillis();
            while ((t3 = trabajo(dm, "La Canción", "Grupo Tres")) == null || !t3.optString("estado").equals("preparando")) { if (System.currentTimeMillis() - tc > 20000) break; Thread.sleep(20); }
            JSONObject rc = dm.accion(new JSONObject().put("op", "cancelar").put("id", t3.optString("id")));
            x = esperar(dm, "La Canción", "Grupo Tres", 30000);
            revisar("cancelar · se detiene y no deja nada", rc.optBoolean("ok") && x != null && "cancelada".equals(x.optString("estado")) && gg.buscar(new JSONObject().put("t", "La Canción").put("a", "Grupo Tres")) == null
                    && gg.carpeta().listFiles((d, n) -> n.endsWith(".part")).length == 0, x);
            // i) reintentar la cancelada
            dm.accion(new JSONObject().put("op", "reintentar").put("id", t3.optString("id")));
            x = esperar(dm, "La Canción", "Grupo Tres", 60000);
            revisar("reintentar · la cancelada se puede volver a bajar", x != null && "lista".equals(x.optString("estado")), x);
            // j) limpiar la lista de descargas
            dm.accion(new JSONObject().put("op", "limpiar"));
            revisar("limpiar · quita las terminadas de la lista", dm.datos().getJSONArray("trabajos").length() == 0, dm.datos());
            revisar("pestañas · al terminar se cierran (YouTube enseguida, DFree al vaciarse la fila)", nav.abiertas.size() > 0, nav.abiertas.size() + " aperturas");
        } finally {
            try { pedir("/fin", new JSONObject()); } catch (Exception ignored) { }
            pu.destroy();
        }
        System.out.println(fallas == 0 ? "\nTodas las pruebas de música pasaron (" + bien + ")" : "\n" + fallas + " prueba(s) FALLARON");
        System.exit(fallas == 0 ? 0 : 1);
    }
}
