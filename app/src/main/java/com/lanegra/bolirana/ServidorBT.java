package com.lanegra.bolirana;

import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.util.Base64;
import android.util.Log;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/**
 * Control por Bluetooth (sin WiFi). Es la misma API del servidor, enviada por un canal RFCOMM.
 *
 * Protocolo (una petición a la vez por conexión):
 *   celular → máquina:  {"m":"GET","u":"/api/estado","t":"application/json","n":LARGO}\n  + LARGO bytes
 *   máquina → celular:  {"s":200,"t":"application/json","n":LARGO}\n                    + LARGO bytes
 */
public class ServidorBT {

    public static final UUID UUID_BOLIRANA = UUID.fromString("6b1e3a52-4c1d-4e8a-9b51-1a2f0c9d7e33");
    private static final String TAG = "BoliranaBT";

    private final Servidor servidor;
    private volatile boolean activo;
    private BluetoothServerSocket servidorSocket;
    /** Cada arranque tiene su número: si se apaga y se vuelve a prender, el hilo viejo se retira solo */
    private volatile int generacion = 0;

    public ServidorBT(Servidor servidor) { this.servidor = servidor; }

    @SuppressLint("MissingPermission")
    public void iniciar() {
        if (activo) return;
        BluetoothAdapter bt = BluetoothAdapter.getDefaultAdapter();
        if (bt == null || !bt.isEnabled()) { Log.i(TAG, "Bluetooth apagado o no disponible"); return; }
        activo = true;
        final int gen = ++generacion;
        Thread t = new Thread(() -> {
            while (activo && gen == generacion) {
                BluetoothServerSocket propio = null;
                try {
                    propio = bt.listenUsingInsecureRfcommWithServiceRecord("Bolirana LaNegra", UUID_BOLIRANA);
                    servidorSocket = propio;
                    while (activo && gen == generacion) {
                        BluetoothSocket s = propio.accept();
                        Thread c = new Thread(() -> atender(s), "bt-cliente");
                        c.setDaemon(true);
                        c.start();
                    }
                } catch (Exception e) {
                    Log.w(TAG, "Servidor Bluetooth: " + e);
                    try { if (propio != null) propio.close(); } catch (IOException ignored) { }
                    if (gen != generacion) return;
                    try { Thread.sleep(3000); } catch (InterruptedException ignored) { return; }
                }
            }
        }, "bt-servidor");
        t.setDaemon(true);
        t.start();
    }

    public void detener() {
        activo = false;
        generacion++;
        cerrarServidor();
    }

    private void cerrarServidor() {
        try { if (servidorSocket != null) servidorSocket.close(); } catch (IOException ignored) { }
        servidorSocket = null;
    }

    private void atender(BluetoothSocket s) {
        try (BluetoothSocket sock = s) {
            InputStream in = new BufferedInputStream(sock.getInputStream());
            OutputStream out = sock.getOutputStream();
            while (activo) {
                String cab = Servidor.leerLinea(in);
                if (cab == null) break;
                if (cab.isEmpty()) continue;
                JSONObject p = new JSONObject(cab);
                byte[] cuerpo = Servidor.leerN(in, p.optInt("n", 0));
                Servidor.Respuesta r = servidor.procesarUrl(p.optString("m", "GET"), p.optString("u", "/"), cuerpo);
                JSONObject h = new JSONObject();
                h.put("s", r.estado);
                h.put("t", r.tipo);
                h.put("n", r.cuerpo.length);
                out.write((h.toString() + "\n").getBytes(StandardCharsets.UTF_8));
                out.write(r.cuerpo);
                out.flush();
            }
        } catch (Exception e) {
            Log.i(TAG, "Cliente Bluetooth desconectado: " + e);
        }
    }

    /** Cliente usado por el celular. */
    public static class Cliente {
        private final BluetoothSocket sock;
        private InputStream in;
        private OutputStream out;

        @SuppressLint("MissingPermission")
        public Cliente(String mac) throws IOException {
            BluetoothAdapter bt = BluetoothAdapter.getDefaultAdapter();
            if (bt == null) throw new IOException("Este celular no tiene Bluetooth");
            if (!bt.isEnabled()) throw new IOException("Enciende el Bluetooth del celular");
            // Android 12+ exige otro permiso para esto: si no está, no impide conectarse
            try { bt.cancelDiscovery(); } catch (SecurityException ignored) { }
            sock = bt.getRemoteDevice(mac).createInsecureRfcommSocketToServiceRecord(UUID_BOLIRANA);
            try {
                sock.connect();
                in = new BufferedInputStream(sock.getInputStream());
                out = sock.getOutputStream();
            } catch (IOException e) {
                cerrar();
                throw new IOException("No se pudo conectar por Bluetooth. Acércate a la máquina e intenta de nuevo");
            }
        }

        /** Devuelve {estado, tipo, cuerpoBase64}. */
        public synchronized String[] pedir(String metodo, String url, byte[] cuerpo, String tipo) throws Exception {
            JSONObject h = new JSONObject();
            h.put("m", metodo);
            h.put("u", url);
            h.put("t", tipo == null ? "" : tipo);
            h.put("n", cuerpo == null ? 0 : cuerpo.length);
            out.write((h.toString() + "\n").getBytes(StandardCharsets.UTF_8));
            if (cuerpo != null) out.write(cuerpo);
            out.flush();
            String cab = Servidor.leerLinea(in);
            if (cab == null) throw new IOException("La máquina cerró la conexión");
            JSONObject r = new JSONObject(cab);
            byte[] datos = Servidor.leerN(in, r.optInt("n", 0));
            return new String[]{String.valueOf(r.optInt("s", 500)), r.optString("t", ""), Base64.encodeToString(datos, Base64.NO_WRAP)};
        }

        public void cerrar() {
            try { sock.close(); } catch (IOException ignored) { }
        }
    }
}
