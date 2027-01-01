package it.lunaria.arcade;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicBoolean;

import static it.lunaria.arcade.RoomService.json;
import static it.lunaria.arcade.RoomServiceTest.check;

/** Exercises the real Java HTTP relay over IPv4 loopback. Timings exclude game logic and radio. */
public final class LanLoopbackTest {
    private static final HttpClient CLIENT = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(4)).build();
    private static final int ROUNDS = 40;

    private static HttpRequest post(URI api, JSONObject request, String origin) {
        return HttpRequest.newBuilder(api).timeout(Duration.ofSeconds(8))
                .header("Content-Type", "application/json").header("Origin", origin)
                .POST(HttpRequest.BodyPublishers.ofString(request.toString())).build();
    }

    private static JSONObject send(URI api, JSONObject request, int status) throws Exception {
        HttpResponse<String> reply = CLIENT.send(post(api, request, "http://" + api.getAuthority()),
                HttpResponse.BodyHandlers.ofString());
        check(reply.statusCode() == status, "Unexpected HTTP response " + reply.statusCode());
        return new JSONObject(reply.body());
    }

    // Simulate an embedded offline soundtrack, including a partial final chunk.
    // A small heap must be enough for the server as well as its HTTP client.
    private static void largePage() throws Exception {
        int length = 20 * 1024 * 1024 + 19;
        CardLanServer server = new CardLanServer(() -> new InputStream() {
            int position;
            @Override public int read() {
                return position == length ? -1 : (position++ & 255);
            }
        }, () -> InetAddress.getByName("127.0.0.1"), active -> {});
        try {
            JSONObject host = new JSONObject(server.request(json("op", "create", "game", "poker").toString()));
            URI invite = URI.create(host.getString("invite"));
            for (String path : new String[]{"/", "/Lunaria-Arcade.html"}) {
                HttpResponse<InputStream> response = CLIENT.send(HttpRequest.newBuilder(invite.resolve(path))
                        .timeout(Duration.ofSeconds(12)).GET().build(), HttpResponse.BodyHandlers.ofInputStream());
                try (InputStream input = response.body()) {
                    check(response.statusCode() == 200, "Guest response");
                    check(response.headers().firstValueAsLong("Content-Length").orElse(-1) == length, "Page length");
                    check(response.headers().firstValue("Content-Type").orElse("").equals("text/html; charset=utf-8"), "Page type");
                    byte[] data = new byte[16384];
                    int count = 0, read;
                    while ((read = input.read(data)) != -1) {
                        for (int i = 0; i < read; i++) check(data[i] == (byte) count++, "Page stream mismatch");
                    }
                    check(count == length, "Truncated page");
                }
            }
        } finally {
            server.shutdown();
        }
    }

    private static void run(int devices) throws Exception {
        int clients = devices - 1;
        AtomicBoolean hosting = new AtomicBoolean();
        CardLanServer server = new CardLanServer(
                () -> new ByteArrayInputStream("Lunaria".getBytes(StandardCharsets.UTF_8)),
                () -> InetAddress.getByName("127.0.0.1"), hosting::set);
        try {
            JSONObject host = new JSONObject(server.request(json("op", "create", "game", "poker").toString()));
            String room = host.getString("room");
            URI invite = URI.create(host.getString("invite"));
            check(hosting.get() && invite.getFragment().equals("poker/join/" + room), "Invite path");
            URI api = invite.resolve("/cards-api");
            String origin = "http://" + api.getAuthority();
            check(CLIENT.send(HttpRequest.newBuilder(invite.resolve("/")).GET().build(),
                    HttpResponse.BodyHandlers.ofString()).body().equals("Lunaria"), "Guest page");
            check(!new JSONObject(CLIENT.send(HttpRequest.newBuilder(api).GET().build(),
                    HttpResponse.BodyHandlers.ofString()).body()).getBoolean("hosting"), "Guest-only endpoint");
            check(CLIENT.send(post(api, new JSONObject(), "http://localhost"),
                    HttpResponse.BodyHandlers.ofString()).statusCode() == 403, "Cross-origin protection");
            send(api, json("op", "create", "game", "poker"), 403);
            JSONObject auth = json("room", room, "hostToken", host.getString("hostToken"));
            send(api, auth.put("op", "poll"), 403);

            JSONObject[] seats = new JSONObject[clients];
            for (int i = 0; i < clients; i++) {
                seats[i] = send(api, json("op", "join", "room", room, "name", "Luna " + i,
                        "requestId", "loopback_join_nonce_" + i), 200).put("room", room).put("op", "sync");
            }
            long[] times = new long[ROUNDS * clients];
            for (int rev = 1; rev <= ROUNDS; rev++) {
                JSONObject move = new JSONObject(seats[(rev - 1) % clients].toString()).put("op", "move")
                        .put("requestId", "loopback_move_nonce_" + rev).put("command", json("rev", rev - 1));
                check(send(api, move, 200).getInt("seq") == rev, "Move sequence");
                if (rev % 5 == 0) check(send(api, move, 200).getInt("seq") == rev, "Retried move");
                String poll = new JSONObject(auth.toString()).put("ack", rev - 1).toString();
                JSONArray events = new JSONObject(server.request(poll)).getJSONArray("events");
                check(events.length() == 1 && events.getJSONObject(0).getInt("seq") == rev, "Exactly one move");
                JSONObject views = new JSONObject();
                for (int i = 0; i < clients; i++) {
                    views.put(seats[i].getString("id"), json("rev", rev, "hand", "private " + i));
                }
                JSONObject publish = new JSONObject(auth.toString()).put("op", "publish")
                        .put("locked", true).put("views", views);
                check(new JSONObject(server.request(publish.toString())).getBoolean("ok"), "Publish");
                List<CompletableFuture<Void>> batch = new ArrayList<>();
                for (int i = 0; i < clients; i++) {
                    final int index = i, expected = rev;
                    HttpRequest request = post(api, seats[i], origin);
                    long start = System.nanoTime();
                    batch.add(CLIENT.sendAsync(request, HttpResponse.BodyHandlers.ofString()).thenAccept(response -> {
                        times[(expected - 1) * clients + index] = System.nanoTime() - start;
                        check(response.statusCode() == 200, "Sync failed");
                        JSONObject view = new JSONObject(response.body()).getJSONObject("view");
                        check(view.getInt("rev") == expected && view.getString("hand").equals("private " + index),
                                "Stale or misdirected snapshot");
                    }));
                }
                for (CompletableFuture<Void> request : batch) request.get();
            }
            check(new JSONObject(server.request(auth.put("op", "close").toString())).getBoolean("ok")
                    && !hosting.get(), "Stopped hosting");
            send(api, seats[0], 404);
            Arrays.sort(times);
            System.out.printf(Locale.ROOT, "HTTP loopback OK · %d participants · %d sync requests · p50 %.2f ms · p95 %.2f ms%n",
                    devices, times.length, times[(times.length - 1) / 2] / 1e6,
                    times[(int) Math.ceil(times.length * 0.95) - 1] / 1e6);
        } finally {
            server.shutdown();
        }
    }

    public static void main(String[] args) throws Exception {
        largePage();
        run(2);
        run(4);
        run(8);
    }
}
