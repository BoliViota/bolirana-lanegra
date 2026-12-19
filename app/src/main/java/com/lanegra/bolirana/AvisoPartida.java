package com.lanegra.bolirana;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.drawable.Icon;
import android.os.Build;

/**
 * Aviso de la partida en curso (celular): se ve en la pantalla de bloqueo y en la barra de
 * notificaciones con quién lanza y sus puntos, y trae botones para pasar el turno o deshacer
 * sin abrir la app. Al tocar un botón se avisa al panel, que manda el comando a la máquina.
 */
public class AvisoPartida {

    public interface Oyente { void accion(String comando); }

    private static final String CANAL = "partida";
    private static final String ACCION = "com.lanegra.bolirana.AVISO_PARTIDA";
    private static final int ID = 7;
    private static final int REQ_PERMISO = 21;

    private final Activity act;
    private final NotificationManager nm;
    private final BroadcastReceiver receptor;
    private boolean registrado = false;
    private boolean pidioPermiso = false;
    private String ultimo = "";

    public AvisoPartida(Activity act, Oyente oyente) {
        this.act = act;
        this.nm = (NotificationManager) act.getSystemService(Context.NOTIFICATION_SERVICE);
        this.receptor = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                String cmd = i.getStringExtra("cmd");
                if (cmd != null) oyente.accion(cmd);
            }
        };
        try {
            IntentFilter f = new IntentFilter(ACCION);
            if (Build.VERSION.SDK_INT >= 33) act.registerReceiver(receptor, f, Context.RECEIVER_NOT_EXPORTED);
            else act.registerReceiver(receptor, f);
            registrado = true;
        } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT >= 26 && nm != null) {
            NotificationChannel ch = new NotificationChannel(CANAL, "Partida en curso", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Quién lanza y botones para pasar el turno, también en la pantalla de bloqueo");
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
    }

    /** Muestra o actualiza el aviso. botones: "finTurno|Siguiente turno;deshacer|Deshacer" */
    public void mostrar(String titulo, String texto, String sub, String botones) {
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 33 && act.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            if (!pidioPermiso) { pidioPermiso = true; act.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_PERMISO); }
            return;
        }
        String clave = titulo + "|" + texto + "|" + sub + "|" + botones;
        if (clave.equals(ultimo)) return;
        ultimo = clave;

        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(act, CANAL) : new Notification.Builder(act);
        Intent abrir = new Intent(act, act.getClass());
        abrir.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        b.setSmallIcon(R.drawable.ic_aviso)
                .setContentTitle(titulo)
                .setContentText(texto)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setCategory(Notification.CATEGORY_STATUS)
                .setColor(0xFFFF2D78)
                .setContentIntent(PendingIntent.getActivity(act, 0, abrir, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        if (sub != null && !sub.isEmpty()) b.setSubText(sub);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_LOW);

        if (botones != null && !botones.isEmpty()) {
            String[] lista = botones.split(";");
            for (int k = 0; k < lista.length && k < 3; k++) {
                String[] par = lista[k].split("\\|", 2);
                if (par.length < 2) continue;
                Intent i = new Intent(ACCION).setPackage(act.getPackageName()).putExtra("cmd", par[0]);
                PendingIntent pi = PendingIntent.getBroadcast(act, 100 + k, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                b.addAction(new Notification.Action.Builder(Icon.createWithResource(act, R.drawable.ic_aviso), par[1], pi).build());
            }
        }
        try { nm.notify(ID, b.build()); } catch (Exception ignored) { }
    }

    public void quitar() {
        ultimo = "";
        if (nm != null) try { nm.cancel(ID); } catch (Exception ignored) { }
    }

    public void cerrar() {
        quitar();
        if (registrado) { try { act.unregisterReceiver(receptor); } catch (Exception ignored) { } registrado = false; }
    }
}
