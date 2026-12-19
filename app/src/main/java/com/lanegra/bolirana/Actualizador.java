package com.lanegra.bolirana;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Actualizaciones por internet desde GitHub Releases.
 * Cada versión publicada trae: Bolirana-Maquina.apk, Bolirana-Operador.apk y version.json ({"versionCode":4,"versionName":"3.1","notas":"…"}).
 * Busca la última versión, la compara con la instalada, descarga la APK y la instala con PackageInstaller
 * (Android muestra la confirmación "¿Actualizar esta app?").
 */
public class Actualizador {

    /** Recibe el avance: {fase: buscando|disponible|al_dia|descargando|instalando|permiso|listo|error, …} */
    public interface Aviso { void estado(JSONObject o); }

    private static final String ACCION = "com.lanegra.bolirana.INSTALACION";

    private final Activity act;
    private final String repo;
    private final String archivoApk;
    private final Aviso aviso;
    private volatile boolean ocupado;
    private JSONObject ultima;                 // última versión encontrada
    private BroadcastReceiver receptor;

    public Actualizador(Activity act, String archivoApk, Aviso aviso) {
        this.act = act;
        this.repo = act.getString(R.string.repo_github);
        this.archivoApk = archivoApk;
        this.aviso = aviso;
    }

    public int versionInstalada() {
        try {
            PackageInfo p = act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? (int) p.getLongVersionCode() : p.versionCode;
        } catch (Exception e) { return 0; }
    }

    public String nombreVersion() {
        try { return act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
    }

    private void avisar(String fase, Object... kv) {
        try {
            JSONObject o = new JSONObject();
            o.put("fase", fase);
            o.put("actual", nombreVersion());
            o.put("actualCodigo", versionInstalada());
            for (int i = 0; i + 1 < kv.length; i += 2) o.put(String.valueOf(kv[i]), kv[i + 1]);
            aviso.estado(o);
        } catch (Exception ignored) { }
    }

    // ------------------------------------------------------------------ buscar

    /** Busca en segundo plano si hay una versión más nueva. */
    public void buscar() {
        if (ocupado) return;
        if (repo == null || repo.isEmpty() || repo.startsWith("PENDIENTE")) { avisar("error", "error", "Falta configurar el repositorio de GitHub"); return; }
        ocupado = true;
        new Thread(() -> {
            try {
                avisar("buscando");
                ultima = ultimaVersion();
                int codigo = ultima.optInt("versionCode", 0);
                if (codigo > versionInstalada() && !ultima.optString("url").isEmpty()) {
                    avisar("disponible", "version", ultima.optString("versionName"), "codigo", codigo,
                            "notas", ultima.optString("notas"), "tam", ultima.optLong("tam"));
                } else {
                    avisar("al_dia", "version", ultima.optString("versionName"), "codigo", codigo);
                }
            } catch (Exception e) {
                avisar("error", "error", "No se pudo revisar: " + mensaje(e));
            } finally {
                ocupado = false;
            }
        }, "buscar-actualizacion").start();
    }

    private JSONObject ultimaVersion() throws Exception {
        JSONObject rel = new JSONObject(new String(descargar("https://api.github.com/repos/" + repo + "/releases/latest", null, 0), StandardCharsets.UTF_8));
        JSONArray assets = rel.optJSONArray("assets");
        JSONObject r = new JSONObject();
        String urlVersion = null;
        if (assets != null) for (int i = 0; i < assets.length(); i++) {
            JSONObject a = assets.getJSONObject(i);
            String n = a.optString("name");
            if (n.equals("version.json")) urlVersion = a.optString("browser_download_url");
            if (n.equals(archivoApk)) { r.put("url", a.optString("browser_download_url")); r.put("tam", a.optLong("size")); }
        }
        if (urlVersion != null) {
            JSONObject v = new JSONObject(new String(descargar(urlVersion, null, 0), StandardCharsets.UTF_8));
            r.put("versionCode", v.optInt("versionCode"));
            r.put("versionName", v.optString("versionName"));
            r.put("notas", v.optString("notas", rel.optString("body")));
        } else {
            r.put("versionCode", 0);
            r.put("versionName", rel.optString("tag_name"));
            r.put("notas", rel.optString("body"));
        }
        return r;
    }

    // ------------------------------------------------------------------ instalar

    /** Descarga e instala la última versión (busca primero si hace falta). */
    public void instalar() {
        if (ocupado) return;
        if (Build.VERSION.SDK_INT >= 26 && !act.getPackageManager().canRequestPackageInstalls()) {
            // Android pide permitir "Instalar apps desconocidas" una sola vez
            avisar("permiso", "error", "Permite \"Instalar apps desconocidas\" para Bolirana y vuelve a intentar");
            act.runOnUiThread(() -> {
                try {
                    act.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.getPackageName())));
                } catch (Exception ignored) { }
            });
            return;
        }
        ocupado = true;
        new Thread(() -> {
            try {
                if (ultima == null || ultima.optString("url").isEmpty()) ultima = ultimaVersion();
                if (ultima.optInt("versionCode") <= versionInstalada()) { avisar("al_dia", "version", ultima.optString("versionName")); return; }
                File apk = new File(act.getCacheDir(), "actualizacion.apk");
                avisar("descargando", "pct", 0, "version", ultima.optString("versionName"));
                byte[] ignorado = descargar(ultima.getString("url"), apk, ultima.optLong("tam"));
                avisar("instalando", "version", ultima.optString("versionName"));
                instalarArchivo(apk);
            } catch (Exception e) {
                avisar("error", "error", "No se pudo actualizar: " + mensaje(e));
            } finally {
                ocupado = false;
            }
        }, "instalar-actualizacion").start();
    }

    private void instalarArchivo(File apk) throws Exception {
        registrarReceptor();
        PackageInstaller pi = act.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(act.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = pi.createSession(params);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (OutputStream out = s.openWrite("base.apk", 0, apk.length()); InputStream in = new FileInputStream(apk)) {
                byte[] buf = new byte[65536];
                int r;
                while ((r = in.read(buf)) > 0) out.write(buf, 0, r);
                s.fsync(out);
            }
            Intent i = new Intent(ACCION).setPackage(act.getPackageName());
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent p = PendingIntent.getBroadcast(act, id, i, flags);
            s.commit(p.getIntentSender());
        }
    }

    private synchronized void registrarReceptor() {
        if (receptor != null) return;
        receptor = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent confirmar = i.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (confirmar != null) {
                        confirmar.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        try { act.startActivity(confirmar); } catch (Exception ignored) { }
                    }
                    avisar("confirmar");
                } else if (st == PackageInstaller.STATUS_SUCCESS) {
                    avisar("listo");
                } else {
                    avisar("error", "error", "Android no instaló la actualización: " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
                }
            }
        };
        IntentFilter f = new IntentFilter(ACCION);
        if (Build.VERSION.SDK_INT >= 33) act.registerReceiver(receptor, f, Context.RECEIVER_NOT_EXPORTED);
        else act.registerReceiver(receptor, f);
    }

    public void cerrar() {
        if (receptor != null) { try { act.unregisterReceiver(receptor); } catch (Exception ignored) { } receptor = null; }
    }

    // ------------------------------------------------------------------ red

    /** Descarga una URL (siguiendo redirecciones). Con destino escribe al archivo y avisa el porcentaje. */
    private byte[] descargar(String url, File destino, long total) throws Exception {
        for (int saltos = 0; saltos < 6; saltos++) {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent", "BoliranaLaNegra");
            c.setRequestProperty("Accept", url.contains("api.github.com") ? "application/vnd.github+json" : "application/octet-stream");
            int st = c.getResponseCode();
            if (st >= 300 && st < 400 && c.getHeaderField("Location") != null) {
                url = new URL(new URL(url), c.getHeaderField("Location")).toString();
                c.disconnect();
                continue;
            }
            if (st == 404) throw new Exception("todavía no hay versiones publicadas");
            if (st != 200) throw new Exception("GitHub respondió " + st);
            if (total <= 0) total = c.getContentLengthLong();
            try (InputStream in = c.getInputStream()) {
                if (destino == null) return Servidor.leerTodo(in);
                try (OutputStream out = new FileOutputStream(destino)) {
                    byte[] buf = new byte[65536];
                    long llevo = 0;
                    int r, ultimoPct = -1;
                    while ((r = in.read(buf)) > 0) {
                        out.write(buf, 0, r);
                        llevo += r;
                        int pct = total > 0 ? (int) (llevo * 100 / total) : 0;
                        if (pct != ultimoPct && pct % 5 == 0) { ultimoPct = pct; avisar("descargando", "pct", pct); }
                    }
                }
                return new byte[0];
            } finally {
                c.disconnect();
            }
        }
        throw new Exception("demasiadas redirecciones");
    }

    private static String mensaje(Exception e) {
        String m = e.getMessage();
        if (e instanceof java.net.UnknownHostException) return "sin internet";
        return m == null ? e.getClass().getSimpleName() : m;
    }
}
