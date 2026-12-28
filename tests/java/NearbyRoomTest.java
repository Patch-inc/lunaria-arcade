package it.lunaria.arcade;

import org.json.JSONArray;
import org.json.JSONObject;

import static it.lunaria.arcade.RoomService.json;
import static it.lunaria.arcade.RoomServiceTest.check;

/** In-process Nearby request/response simulation. No Play services, Bluetooth or Wi-Fi. */
public final class NearbyRoomTest {
    private static JSONObject exchange(NearbyRoom.Link link, JSONObject request) throws Exception {
        JSONObject decoded = NearbyRoom.decode(NearbyRoom.encode(request), NearbyRoom.CLIENT_MAX);
        return NearbyRoom.decode(NearbyRoom.encode(link.remote(decoded)), NearbyRoom.HOST_MAX);
    }

    private static void run(int devices, String game) throws Exception {
        NearbyRoom relay = new NearbyRoom(json("op", "create", "game", game));
        JSONObject host = relay.opened();
        check(relay.capacity == 7 && host.getString("invite").isEmpty(), "Nearby host capacity");
        check(host.getString("roomCode").matches("[A-Z0-9]{6}"), "Room code");
        JSONObject poll = json("op", "poll", "room", relay.room, "hostToken", host.getString("hostToken"));
        JSONObject publish = new JSONObject(poll.toString()).put("op", "publish").put("locked", true);
        int clients = devices - 1;
        NearbyRoom.Link[] links = new NearbyRoom.Link[clients];
        JSONObject[] join = new JSONObject[clients], sync = new JSONObject[clients];
        for (int i = 0; i < clients; i++) {
            links[i] = relay.new Link();
            join[i] = json("op", "join", "room", relay.room, "requestId", "unique_join_nonce_" + i, "name", "Luna " + i);
            JSONObject joined = exchange(links[i], join[i]);
            check(links[i].joined() && !joined.has("hostToken"), "Guest joined");
            sync[i] = json("op", "sync", "room", relay.room, "id", joined.getString("id"), "token", joined.getString("token"));
            check(exchange(links[i], sync[i]).isNull("view"), "Waiting for first snapshot");
        }
        check(exchange(links[0], poll).has("error"), "Host operations are local only");
        check(exchange(relay.new Link(), sync[0]).has("error"), "Unjoined link cannot access a seat");
        if (clients > 1) {
            check(exchange(links[0], sync[1]).has("error"), "A link cannot read another player's hand");
            check(exchange(links[0], join[1]).has("error"), "A link cannot claim a second seat");
        }
        JSONObject late = json("op", "join", "room", relay.room, "requestId", "late_join_nonce_0", "name", "Late");
        if (clients == 7) check(exchange(relay.new Link(), late).getString("error").equals("room-full"), "Ninth player");

        for (int rev = 1; rev <= 100; rev++) {
            int actor = (rev - 1) % clients;
            JSONObject move = new JSONObject(sync[actor].toString()).put("op", "move")
                    .put("requestId", "unique_move_nonce_" + rev).put("command", json("rev", rev - 1, "type", "check"));
            check(exchange(links[actor], move).getInt("seq") == rev, "Move sequence");
            if (rev % 10 == 0) {
                // Disconnect after sending a move, before receiving its acknowledgement.
                links[actor] = relay.new Link();
                JSONObject resumed = exchange(links[actor], join[actor]);
                check(resumed.getString("token").equals(sync[actor].getString("token")), "Recover locked seat");
                check(exchange(links[actor], move).getInt("seq") == rev, "Recover move acknowledgement");
                sync[actor].remove("since");
                // Even if an old link's version is present, the first reply must be a full snapshot.
                if (rev == 10) sync[actor].put("since", 1);
            }
            JSONObject state = relay.local(poll.put("ack", rev - 1));
            JSONArray events = state.getJSONArray("events");
            check(events.length() == 1 && events.getJSONObject(0).getInt("seq") == rev, "Single delivery");
            check(state.getJSONArray("guests").length() == clients, "No duplicate seats");
            JSONObject views = new JSONObject();
            for (int i = 0; i < clients; i++) {
                views.put(sync[i].getString("id"), json("rev", rev, "hand", "private " + i));
            }
            relay.local(publish.put("views", views));
            for (int i = 0; i < clients; i++) {
                JSONObject result = exchange(links[i], sync[i]);
                if (rev % 9 == 0) result = exchange(links[i], sync[i]); // lost snapshot reply
                JSONObject view = result.getJSONObject("view");
                check(view.getInt("rev") == rev && view.getString("hand").equals("private " + i),
                        "Private view converges on host revision");
                sync[i].put("since", result.getLong("version"));
                check(!exchange(links[i], sync[i]).has("view"), "Unchanged views suppressed");
            }
        }
        check(exchange(relay.new Link(), late).getString("error").equals("already-started"), "Locked room");
        relay.local(poll.put("op", "close"));
        check(exchange(links[0], sync[0]).getString("error").equals("room-closed"), "Closed room");
        System.out.println("NearbyRoom OK · " + game + " · " + devices + " participants · 100 updates · 10 reconnects");
    }

    public static void main(String[] args) throws Exception {
        for (String game : new String[]{"poker", "cah", "uno"}) {
            run(2, game);
            run(4, game);
            run(8, game);
        }
    }
}
