package it.lunaria.arcade;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.LongSupplier;

/**
 * In-memory rooms shared by the LAN and Nearby implementations. Each transport
 * owns its own instance. Only the local, packaged game may control a room.
 * Timings use a monotonic clock so a clock correction cannot expire a seat.
 */
final class RoomService {
    private static final long OFFLINE_MS = 35_000;
    private static final long LOBBY_SEAT_TTL_MS = 120_000;
    private static final long ROOM_TTL_MS = 1_200_000;
    private static final SecureRandom RANDOM = new SecureRandom();
    private final Map<String, Room> rooms = new HashMap<>();
    private final LongSupplier millis;
    private final long lockedSeatTimeout;

    RoomService() { this(() -> System.nanoTime() / 1_000_000L); }
    RoomService(LongSupplier millis) { this(millis, Long.MAX_VALUE); }
    RoomService(LongSupplier millis, long lockedSeatTimeout) {
        this.millis = millis;
        this.lockedSeatTimeout = lockedSeatTimeout;
    }

    synchronized void clear() { rooms.clear(); }
    synchronized int size() { return rooms.size(); }
    synchronized int capacity(String id) {
        Room room = rooms.get(id);
        return room == null ? 0 : room.capacity;
    }

    private static final class Seat {
        final String id, name, request, token = secret(24);
        final Map<String, Long> history = new LinkedHashMap<>();
        long seen;
        boolean left;
        Object view = JSONObject.NULL;
        Seat(String id, String name, String request, long now) {
            this.id = id; this.name = name; this.request = request; this.seen = now;
        }
    }
    private static final class Room {
        final String key = secret(24);
        final Map<String, Seat> seats = new LinkedHashMap<>();
        final List<JSONObject> events = new ArrayList<>();
        long seen, seq, nextSeat;
        final int capacity;
        boolean locked;
        Room(long now, String game, int players) {
            seen = now;
            capacity = game.equals("scopone") ? 3
                    : game.matches("burraco|canasta|briscola|scopa|tressette|sette") ? (players == 4 ? 3 : 1)
                    : game.equals("italianpoker") ? 5
                    : game.matches("ramino|scala40|machiavelli|mahjong") ? 3
                    : game.equals("blackjack") || game.equals("poker") || game.equals("cah") || game.equals("uno") || game.equals("lounge") ? 7 : 1;
        }
    }
    static final class Fault extends Exception {
        final int status;
        Fault(int status, String code) { super(code); this.status = status; }
    }
    static void require(boolean ok, int status, String error) throws Fault {
        if (!ok) throw new Fault(status, error);
    }
    static JSONObject json(Object... kv) throws JSONException {
        JSONObject o = new JSONObject();
        for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i+1]);
        return o;
    }
    private static String secret(int bytes) {
        byte[] data = new byte[bytes]; RANDOM.nextBytes(data);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(data);
    }
    private static boolean validId(String s) { return s.matches("[A-Za-z0-9_-]{16,96}"); }
    static String str(JSONObject data, String key) {
        Object value = data.opt(key);
        return value instanceof String ? (String) value : "";
    }

    synchronized JSONObject dispatch(JSONObject q, boolean local) throws Fault, JSONException {
        long now = millis.getAsLong();
        String op = str(q, "op"), id = str(q, "room");
        if ("create".equals(op)) {
            require(local, 403, "host-only");
            String game = str(q, "game");
            require(game.matches("pool|poker|blackjack|backgammon|briscola|scopa|scopone|tressette|sette|"
                    + "battleship|chess|burraco|giri|canasta|mahjong|italianpoker|ramino|scala40|machiavelli|four|tris|megatris|cah|uno|lounge"),
                    400, "bad-request");
            rooms.values().removeIf(r -> now - r.seen >= ROOM_TTL_MS);
            require(rooms.size() < 24, 503, "too-many-rooms");
            id = secret(18);
            Room room = new Room(now, game, q.optInt("players", 2));
            rooms.put(id, room);
            return json("room", id, "hostToken", room.key);
        }

        Room room = rooms.get(id);
        require(room != null, 404, "room-closed");
        if (!room.locked) {
            room.seats.values().removeIf(s -> s.left || now - s.seen >= LOBBY_SEAT_TTL_MS);
        } else if (lockedSeatTimeout != Long.MAX_VALUE) {
            // A transport with a finite retry window must eventually let the
            // host reopen a stalled duel. Keep LAN browser seats indefinitely.
            for (Seat seat : room.seats.values()) {
                if (!seat.left && now - seat.seen >= lockedSeatTimeout) {
                    seat.left = true;
                    seat.view = JSONObject.NULL;
                }
            }
        }
        if ("join".equals(op)) return join(room, q, now);
        if ("close".equals(op) || "poll".equals(op) || "publish".equals(op)) {
            require(local && room.key.equals(str(q, "hostToken")), 403, "wrong-seat");
            room.seen = now;
            if ("poll".equals(op)) return poll(room, q, now);
            if ("publish".equals(op)) return publish(room, q);
            rooms.remove(id);
            return json("ok", true);
        }

        Seat seat = room.seats.get(str(q, "id"));
        require(seat != null && !seat.left && seat.token.equals(str(q, "token")), 403, "wrong-seat");
        seat.seen = now;
        if ("leave".equals(op)) {
            seat.left = true;
            seat.view = JSONObject.NULL;
            return json("ok", true);
        }
        if ("sync".equals(op)) return json("view", seat.view);
        require("move".equals(op), 400, "bad-request");
        return move(room, seat, q);
    }

    private static JSONObject join(Room room, JSONObject q, long now) throws Fault, JSONException {
        String request = str(q, "requestId"), name = str(q, "name").trim();
        require(validId(request) && !name.isEmpty() && name.codePointCount(0, name.length()) <= 40,
                400, "bad-request");
        // A retry can recover a lost join reply even when the game has started.
        for (Seat seat : room.seats.values()) {
            if (!seat.left && seat.request.equals(request)) {
                seat.seen = now;
                return json("id", seat.id, "token", seat.token);
            }
        }
        require(!room.locked, 409, "already-started");
        require(room.seats.size() < room.capacity, 409, "room-full");
        Seat seat = new Seat("p" + (++room.nextSeat), name, request, now);
        room.seats.put(seat.id, seat);
        return json("id", seat.id, "token", seat.token);
    }

    private static JSONObject poll(Room room, JSONObject q, long now) throws Fault, JSONException {
        Object value = q.has("ack") ? q.opt("ack") : 0;
        require(value instanceof Integer || value instanceof Long, 400, "bad-request");
        long ack = ((Number) value).longValue();
        require(ack >= 0 && ack <= room.seq, 400, "bad-request");
        room.events.removeIf(e -> e.optLong("seq") <= ack);

        JSONArray guests = new JSONArray();
        for (Seat seat : room.seats.values()) {
            guests.put(json("id", seat.id, "name", seat.name, "left", seat.left,
                    "online", !seat.left && now - seat.seen < OFFLINE_MS));
        }
        return json("guests", guests, "events", new JSONArray(room.events), "locked", room.locked);
    }

    private static JSONObject publish(Room room, JSONObject q) throws Fault, JSONException {
        JSONObject views = q.optJSONObject("views");
        require(views != null && views.length() <= 8 && q.opt("locked") instanceof Boolean,
                400, "bad-request");
        for (java.util.Iterator<String> keys = views.keys(); keys.hasNext();) {
            Object value = views.opt(keys.next());
            require(value instanceof JSONObject || value == JSONObject.NULL, 400, "bad-request");
        }
        room.locked = q.getBoolean("locked");
        if (!room.locked) room.seats.values().removeIf(s -> s.left);
        for (Seat seat : room.seats.values()) {
            if (views.has(seat.id)) seat.view = views.get(seat.id);
        }
        return json("ok", true);
    }

    private static JSONObject move(Room room, Seat seat, JSONObject q) throws Fault, JSONException {
        String request = str(q, "requestId");
        JSONObject command = q.optJSONObject("command");
        require(validId(request) && command != null, 400, "bad-request");
        require(command.toString().getBytes(StandardCharsets.UTF_8).length <= 2048, 413, "command-large");
        // Retrying a move after losing its reply must not apply it twice.
        if (seat.history.containsKey(request)) return json("ok", true, "seq", seat.history.get(request));
        int pending = 0;
        for (JSONObject event : room.events) if (seat.id.equals(event.optString("id"))) pending++;
        require(room.events.size() < 112 && pending < 16, 429, "queue-full");
        long seq = ++room.seq;
        room.events.add(json("seq", seq, "id", seat.id, "command", command));
        seat.history.put(request, seq);
        if (seat.history.size() > 128) seat.history.remove(seat.history.keySet().iterator().next());
        return json("ok", true, "seq", seq);
    }
}
