package it.lunaria.arcade;

import org.json.JSONException;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

import static it.lunaria.arcade.RoomService.*;

/** Protocol v1. One host relay per advertised room, one authenticated link per guest. */
final class NearbyRoom {
    static final String SERVICE = "it.lunaria.arcade.rooms.v1";
    static final int CLIENT_MAX = 8192, HOST_MAX = 256 * 1024;
    // Leave enough time for loss detection, the 90-second reconnect window and a final sync.
    private final RoomService rooms = new RoomService(() -> System.nanoTime() / 1_000_000L, 120_000L);
    private final JSONObject credentials;
    final String room;
    final int capacity;

    NearbyRoom(JSONObject request) throws JSONException, Fault {
        require("create".equals(str(request, "op")), 400, "bad-request");
        credentials = rooms.dispatch(request, true);
        room = credentials.getString("room");
        capacity = rooms.capacity(room);
    }

    static String code(String room) {
        return room.replaceAll("[^a-zA-Z0-9]", "").concat("000000").substring(0, 6).toUpperCase(Locale.ROOT);
    }

    static JSONObject error(String code) {
        try { return json("error", code); }
        catch (JSONException impossible) { throw new IllegalStateException(impossible); }
    }

    static byte[] encode(JSONObject obj) {
        return obj.toString().getBytes(StandardCharsets.UTF_8);
    }

    static JSONObject decode(byte[] bytes, int limit) throws JSONException {
        if (bytes == null || bytes.length == 0 || bytes.length > limit) throw new JSONException("size");
        String text = new String(bytes, StandardCharsets.UTF_8);
        // Keep deeply nested, untrusted packets away from Android's recursive JSON parser.
        int depth = 0;
        boolean quoted = false;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (quoted && c == '\\') i++;
            else if (c == '"') quoted = !quoted;
            else if (!quoted) {
                if (c == '{' || c == '[') {
                    if (++depth > 48) throw new JSONException("depth");
                } else if (c == '}' || c == ']') {
                    if (--depth < 0) throw new JSONException("depth");
                }
                else if (c == '/' || c == 39 || c == '#') throw new JSONException("non-json");
            }
        }
        if (depth != 0 || quoted) throw new JSONException("bad-request");
        return new JSONObject(text);
    }

    JSONObject opened() throws JSONException {
        return credentials.put("roomCode", code(room)).put("invite", "");
    }

    JSONObject local(JSONObject q) throws Fault, JSONException {
        require(room.equals(str(q,"room")), 404, "room-closed");
        require(str(q,"op").matches("poll|publish|close"), 403, "host-only");
        return rooms.dispatch(q, true);
    }

    final class Link {
        private String seat, joinId, lastView;
        private long version;
        boolean joined() { return seat != null; }

        JSONObject remote(JSONObject q) throws JSONException {
            try {
                String op = str(q,"op");
                require(room.equals(str(q,"room")), 404, "room-closed");
                if ("join".equals(op)) {
                    String nonce = str(q,"requestId");
                    require(!joined() || joinId.equals(nonce), 403, "wrong-seat");
                    JSONObject reply = rooms.dispatch(q,false);
                    joinId = nonce;
                    seat = reply.getString("id");
                    return reply.put("room", room).put("roomCode", code(room));
                }
                require(joined() && seat.equals(str(q,"id")) && op.matches("sync|move|leave"),
                        403, "wrong-seat");
                JSONObject result = rooms.dispatch(q, false);
                if ("sync".equals(op)) {
                    // Heartbeats still update presence. A lost snapshot is sent again until
                    // the client echoes its version. A fresh link always gets a full copy.
                    String view = result.get("view").toString();
                    boolean first = lastView == null;
                    if (!view.equals(lastView)) { lastView = view; version++; }
                    if (!first && q.optLong("since", -1) == version) result.remove("view");
                    result.put("version",version);
                }
                return result;
            } catch (Fault f) { return error(f.getMessage()); }
        }
    }
}
