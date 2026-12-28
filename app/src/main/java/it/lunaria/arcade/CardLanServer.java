package it.lunaria.arcade;

import android.content.res.AssetManager;
import android.webkit.JavascriptInterface;

import it.lunaria.arcade.RoomService.Fault;
import static it.lunaria.arcade.RoomService.json;
import static it.lunaria.arcade.RoomService.require;
import static it.lunaria.arcade.RoomService.str;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/** A Wi-Fi relay for guests. Only the trusted, packaged WebView can host a room. */
public final class CardLanServer {
    private static final int MAX_BODY = 196608;
    private final RoomService rooms = new RoomService();
    private final Source<InputStream> page;
    private final Source<InetAddress> address;
    private ServerSocket listener;
    private ThreadPoolExecutor pool;
    private String authority;
    private byte[] html;
    private boolean disposed;
    private final java.util.function.Consumer<Boolean> hosting;

    interface Source<T> { T open() throws IOException; }

    CardLanServer(AssetManager assets, java.util.function.Consumer<Boolean> hosting) {
        this(() -> assets.open("cards-guest.html"), CardLanServer::lanAddress, hosting);
    }

    CardLanServer(Source<InputStream> page, Source<InetAddress> address, java.util.function.Consumer<Boolean> hosting) {
        this.page = page;
        this.address = address;
        this.hosting = hosting;
    }

    private static InetAddress lanAddress() throws IOException {
        InetAddress fallback = null;
        for (NetworkInterface nic : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            String name = nic.getName().toLowerCase(Locale.ROOT);
            if (!nic.isUp() || nic.isLoopback() || name.startsWith("rmnet") ||
                    name.startsWith("ccmni") || name.startsWith("tun") || name.startsWith("wg")) continue;
            for (InetAddress a : Collections.list(nic.getInetAddresses())) {
                if (!(a instanceof Inet4Address) || !(a.isSiteLocalAddress() || a.isLinkLocalAddress())) continue;
                if (name.startsWith("wlan") || name.startsWith("wifi") || name.startsWith("ap") || name.startsWith("swlan")) return a;
                if (name.startsWith("eth") || name.startsWith("en") || name.startsWith("bridge")) fallback = a;
            }
        }
        if (fallback == null) throw new IOException("no-wifi");
        return fallback;
    }
    private synchronized void start() throws IOException {
        if (disposed) throw new IOException("closed");
        InetAddress ip = address.open();
        if (listener != null && !listener.isClosed() && ip.equals(listener.getInetAddress())) return;
        if (listener != null) listener.close();
        if (pool != null) pool.shutdownNow();
        rooms.clear(); hosting.accept(false);
        listen(ip);
    }

    private void listen(InetAddress ip) throws IOException {
        try (InputStream in = page.open()) {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int read;
            while ((read = in.read(buf)) != -1) bytes.write(buf, 0, read);
            html = bytes.toByteArray();
        }
        ServerSocket server = new ServerSocket();
        try { server.bind(new InetSocketAddress(ip, 0), 24); }
        catch (IOException e) { server.close(); throw e; }
        listener = server;
        authority = ip.getHostAddress() + ":" + server.getLocalPort();
        ThreadPoolExecutor workers = new ThreadPoolExecutor(8, 16, 12, TimeUnit.SECONDS, new ArrayBlockingQueue<>(24));
        pool = workers;
        Thread acceptor = new Thread(() -> {
            while (!server.isClosed()) {
                try {
                    Socket socket = server.accept();
                    try { workers.execute(() -> serve(socket)); }
                    catch (RejectedExecutionException ex) { socket.close(); }
                } catch (IOException e) { break; }
            }
        }, "Lunaria-card-room");
        acceptor.setDaemon(true); acceptor.start();
    }

    @JavascriptInterface
    public synchronized String request(String raw) {
        try {
            require(raw != null && raw.length() <= MAX_BODY, 413, "size");
            JSONObject body = new JSONObject(raw);
            String op = str(body, "op");
            if ("create".equals(op)) {
                try { start(); } catch (IOException ex) { throw new Fault(503, "wifi-unavailable"); }
            }
            JSONObject reply = rooms.dispatch(body, true);
            if ("create".equals(op)) {
                reply.put("invite", "http://" + authority + "/#" + str(body, "game") + "/join/" + reply.getString("room"));
                hosting.accept(true);
            } else if ("close".equals(op)) {
                hosting.accept(rooms.size() > 0);
            }
            return reply.toString();
        } catch (Fault e) { return "{\"error\":\"" + e.getMessage() + "\"}"; }
        catch (Exception e) { return "{\"error\":\"bad-request\"}"; }
    }

    private static String line(InputStream in) throws IOException {
        ByteArrayOutputStream result = new ByteArrayOutputStream();
        for (int c; (c=in.read()) != -1 && result.size() < 4096;) {
            if (c=='\n') return result.toString("US-ASCII").replaceFirst("\\r$","");
            result.write(c);
        }
        throw new IOException("bad-header");
    }
    private void serve(Socket sock) {
        try (Socket socket = sock; InputStream in = new BufferedInputStream(socket.getInputStream())) {
            socket.setSoTimeout(5500);
            int status = 200;
            String mime = "application/json";
            byte[] bytes;
            try {
                String[] request = line(in).split(" ");
                require(request.length==3,400,"bad-request");
                Map<String,String> headers = new HashMap<>();
                for (int i=0;i<48;i++) {
                    String h=line(in); if(h.isEmpty())break;
                    int colon=h.indexOf(':'); require(colon>0 && i<47,400,"bad-request");
                    String key=h.substring(0,colon).toLowerCase(Locale.ROOT);
                    require(headers.put(key,h.substring(colon+1).trim())==null,400,"bad-header");
                }
                require(authority.equals(headers.get("host")) && (!headers.containsKey("origin") ||
                        ("http://"+authority).equals(headers.get("origin"))),403,"wrong-origin");
                if (request[0].equals("GET") && (request[1].equals("/") || request[1].equals("/Lunaria-Arcade.html"))) {
                    mime="text/html; charset=utf-8"; bytes=html;
                } else {
                    require(request[1].equals("/cards-api"),404,"not-found");
                    if (request[0].equals("GET")) bytes=json("service","lunaria-cards","version",1,"hosting",false).toString().getBytes(StandardCharsets.UTF_8);
                    else {
                        require(request[0].equals("POST"),405,"method");
                        require(headers.getOrDefault("content-type","").split(";",2)[0].trim().equalsIgnoreCase("application/json"),415,"json-required");
                        int size=Integer.parseInt(headers.getOrDefault("content-length","0"));
                        require(!headers.containsKey("transfer-encoding") && size>0 && size<=MAX_BODY,413,"size");
                        byte[] body=new byte[size]; int ix=0;
                        while(ix<size) { int n=in.read(body,ix,size-ix);if(n<0)throw new IOException("truncated");ix+=n; }
                        bytes=rooms.dispatch(new JSONObject(new String(body,StandardCharsets.UTF_8)),false).toString().getBytes(StandardCharsets.UTF_8);
                    }
                }
            } catch(Fault e) {
                status=e.status; bytes=("{\"error\":\""+e.getMessage()+"\"}").getBytes(StandardCharsets.UTF_8);
            } catch(JSONException | NumberFormatException e) { status=400; bytes="{\"error\":\"bad-request\"}".getBytes(StandardCharsets.UTF_8); }
            OutputStream out=socket.getOutputStream();
            out.write(("HTTP/1.1 "+status+(status==200?" OK":" Error")+"\r\nContent-Type: "+mime+
                    "\r\nContent-Length: "+bytes.length+"\r\nConnection: close\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            out.write(bytes);out.flush();
        } catch(IOException ignored) { /* A player may close or background the browser. */ }
    }

    synchronized void shutdown() {
        disposed=true; rooms.clear();
        if(listener!=null)try { listener.close(); } catch(IOException ignored) {}
        if(pool!=null)pool.shutdownNow();
    }
}
