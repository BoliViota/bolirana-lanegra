package com.lanegra.bolirana;

import android.service.notification.NotificationListenerService;

/**
 * Android solo deja ver y controlar la música de otra app (Spotify) a quien tenga "Acceso a notificaciones".
 * Este servicio existe para tener ese permiso: no lee ni guarda ninguna notificación.
 */
public class OyeMusica extends NotificationListenerService {
    static volatile Runnable alConectar;

    @Override
    public void onListenerConnected() { Runnable r = alConectar; if (r != null) r.run(); }
}
