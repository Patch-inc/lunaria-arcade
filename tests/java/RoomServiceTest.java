package it.lunaria.arcade;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.concurrent.atomic.AtomicLong;

import static it.lunaria.arcade.RoomService.json;

/** Deterministic protocol checks with an injectable monotonic clock. No radio or Android runtime. */
public final class RoomServiceTest {
    static void check(boolean ok, String message) {
        if (!ok) throw new AssertionError(message);
    }

    private static void reject(RoomService service, JSONObject request, boolean local, int status, String code)
            throws Exception {
        try {
            service.dispatch(request, local);
            throw new AssertionError("Expected " + code);
        } catch (RoomService.Fault fault) {
            check(fault.status == status && code.equals(fault.getMessage()), "Unexpected " + fault);
        }
    }

    private static void session(int devices, String game) throws Exception {
        AtomicLong clock = new AtomicLong();
        RoomService service = new RoomService(clock::get);
        JSONObject create = json("op", "create", "game", game, "players", devices);
        reject(service, create, false, 403, "host-only");
        JSONObject host = service.dispatch(create, true);
        String room = host.getString("room");
        check(service.capacity(room) == devices - 1 && !host.has("invite"), "Room capacity and transport isolation");
        JSONObject poll = json("op", "poll", "room", room, "hostToken", host.getString("hostToken"));
        reject(service, poll, false, 403, "wrong-seat");
        reject(service, json("op", "poll", "room", room), true, 403, "wrong-seat");
        reject(new RoomService(), poll, true, 404, "room-closed");

        JSONObject joins[] = new JSONObject[devices], seats[] = new JSONObject[devices];
        JSONObject views = new JSONObject();
        for (int i = 1; i < devices; i++) {
            joins[i] = json("op", "join", "room", room, "requestId", "unique_join_nonce_" + i, "name", "Luna " + i);
            seats[i] = service.dispatch(joins[i], false).put("room", room).put("op", "sync");
            check(seats[i].getString("id").equals("p" + i), "Seat allocation");
            check(service.dispatch(seats[i], false).isNull("view"), "Unpublished view");
            views.put("p" + i, json("me", "p" + i, "hand", "private " + i, "rev", 1));
        }
        JSONObject extra = json("op", "join", "room", room, "requestId", "extra_join_nonce", "name", "Extra");
        reject(service, extra, false, 409, "room-full");
        JSONObject publish = json("op", "publish", "room", room, "hostToken", host.getString("hostToken"),
                "locked", true, "views", views);
        reject(service, publish, false, 403, "wrong-seat");
        service.dispatch(publish, true);
        reject(service, extra, false, 409, "already-started");
        JSONObject bad = new JSONObject(seats[1].toString()).put("token", devices == 2 ? "bad" : seats[2].getString("token"));
        reject(service, bad, false, 403, "wrong-seat");
        for (int i = 1; i < devices; i++) {
            JSONObject view = service.dispatch(seats[i], false).getJSONObject("view");
            check(view.length() == 3 && view.getString("hand").equals("private " + i), "Per-seat isolation");
        }

        JSONObject move = new JSONObject(seats[1].toString()).put("op", "move")
                .put("requestId", "unique_move_nonce").put("command", json("rev", 1, "type", "check"));
        check(service.dispatch(move, false).getLong("seq") == 1, "First move");
        check(service.dispatch(move, false).getLong("seq") == 1, "Retry before acknowledgement");
        reject(service, poll.put("ack", 2), true, 400, "bad-request");
        JSONObject result = service.dispatch(poll.put("ack", 0), true);
        check(result.getJSONArray("events").length() == 1, "One event despite lost reply");
        check(!result.toString().contains("token") && !result.toString().contains("join_nonce"), "No guest credentials in poll");
        check(service.dispatch(poll.put("ack", 1), true).getJSONArray("events").length() == 0, "Acknowledged");
        check(service.dispatch(move, false).getLong("seq") == 1, "Retry after acknowledgement");
        check(service.dispatch(poll, true).getJSONArray("events").length() == 0, "No replay");

        clock.set(34_999);
        check(service.dispatch(poll, true).getJSONArray("guests").getJSONObject(0).getBoolean("online"), "Grace period");
        clock.set(35_000);
        check(!service.dispatch(poll, true).getJSONArray("guests").getJSONObject(0).getBoolean("online"), "Marked offline");
        clock.set(180_000);
        publish.put("views", json("p1", json("me", "p1", "rev", 9)));
        service.dispatch(publish, true);
        JSONObject resume = service.dispatch(joins[1], false);
        check(resume.getString("token").equals(seats[1].getString("token")), "Recover locked seat");
        check(service.dispatch(seats[1], false).getJSONObject("view").getInt("rev") == 9, "Full resynchronization");
        JSONArray guests = service.dispatch(poll, true).getJSONArray("guests");
        check(guests.length() == devices - 1 && guests.getJSONObject(0).getBoolean("online"), "Single restored seat");

        service.dispatch(seats[1].put("op", "leave"), false);
        reject(service, seats[1].put("op", "sync"), false, 403, "wrong-seat");
        reject(service, joins[1], false, 409, "already-started");
        service.dispatch(publish.put("locked", false).put("views", new JSONObject()), true);
        check(service.dispatch(poll, true).getJSONArray("guests").length() == 0, "Expired lobby seats");
        service.dispatch(extra, false);
        reject(service, poll.put("op", "close"), false, 403, "wrong-seat");
        service.dispatch(poll, true);
        check(service.size() == 0 && service.capacity(room) == 0, "Room removed");
        reject(service, extra, false, 404, "room-closed");
        System.out.println("RoomService OK · " + devices + " participants · " + game);
    }

    private static void expiredDuel() throws Exception {
        AtomicLong clock = new AtomicLong();
        RoomService service = new RoomService(clock::get, 120_000L);
        JSONObject host = service.dispatch(json("op", "create", "game", "chess"), true);
        String room = host.getString("room");
        JSONObject join = json("op", "join", "name", "Luna", "room", room, "requestId", "unique_join_nonce");
        JSONObject seat = service.dispatch(join, false);
        service.dispatch(host.put("op", "publish").put("locked", true).put("views", new JSONObject()), true);
        clock.set(119_999L);
        check(!service.dispatch(host.put("op", "poll"), true).getJSONArray("guests")
                .getJSONObject(0).getBoolean("left"), "Keep a reconnecting seat");
        clock.incrementAndGet();
        check(service.dispatch(host, true).getJSONArray("guests").getJSONObject(0).getBoolean("left"),
                "Host can now reopen a duel");
        reject(service, seat.put("op", "sync").put("room", room), false, 403, "wrong-seat");
        reject(service, join, false, 409, "already-started");
        service.dispatch(host.put("op", "publish").put("locked", false), true);
        check(!service.dispatch(join, false).getString("id").equals(seat.getString("id")), "Fresh seat");
    }

    public static void main(String[] args) throws Exception {
        expiredDuel();
        session(2, "chess");
        session(4, "burraco");
        session(8, "poker");
        session(8, "cah");
        session(8, "uno");
    }
}
