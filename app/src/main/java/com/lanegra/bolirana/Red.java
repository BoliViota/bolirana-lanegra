package com.lanegra.bolirana;

import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.URL;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Utilidades de red: IP local y búsqueda de la máquina en la WiFi. */
public final class Red {

    private Red() { }

    /** Devuelve la IP IPv4 de la red local (WiFi o cable), o "" si no hay. */
    public static String ipLocal() {
        String respaldo = "";
        try {
            List<NetworkInterface> ifs = Collections.list(NetworkInterface.getNetworkInterfaces());
            for (NetworkInterface ni : ifs) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String nombre = ni.getName().toLowerCase();
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress()) continue;
                    String ip = a.getHostAddress();
                    if (a.isSiteLocalAddress()) {
                        // Preferir WiFi / Ethernet
                        if (nombre.startsWith("wlan") || nombre.startsWith("eth")) return ip;
                        if (respaldo.isEmpty()) respaldo = ip;
                    }
                }
            }
        } catch (Exception ignored) { }
        return respaldo;
    }

    /** ¿Responde una máquina Bolirana en esa IP? */
    public static boolean esMaquina(String ip, int timeoutMs) {
        HttpURLConnection c = null;
        try {
            URL u = new URL("http://" + ip + ":" + Servidor.PUERTO + "/api/ping");
            c = (HttpURLConnection) u.openConnection();
            c.setConnectTimeout(timeoutMs);
            c.setReadTimeout(timeoutMs);
            if (c.getResponseCode() != 200) return false;
            byte[] b = new byte[200];
            int n = c.getInputStream().read(b);
            return n > 0 && new String(b, 0, n, "UTF-8").contains("bolirana-lanegra");
        } catch (Exception e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Recorre la subred /24 del celular buscando la máquina. Devuelve la IP o null. */
    public static String buscarMaquina() {
        String mia = ipLocal();
        if (mia.isEmpty()) return null;
        String base = mia.substring(0, mia.lastIndexOf('.') + 1);
        AtomicReference<String> hallada = new AtomicReference<>(null);
        ExecutorService pool = Executors.newFixedThreadPool(48);
        for (int i = 1; i < 255; i++) {
            final String ip = base + i;
            if (ip.equals(mia)) continue;
            pool.execute(() -> {
                if (hallada.get() != null) return;
                if (esMaquina(ip, 700)) hallada.compareAndSet(null, ip);
            });
        }
        pool.shutdown();
        try { pool.awaitTermination(15, TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
        pool.shutdownNow();
        return hallada.get();
    }
}
