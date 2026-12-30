package it.lunaria.arcade;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.AdvertisingOptions;
import com.google.android.gms.nearby.connection.ConnectionInfo;
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback;
import com.google.android.gms.nearby.connection.ConnectionResolution;
import com.google.android.gms.nearby.connection.ConnectionsClient;
import com.google.android.gms.nearby.connection.ConnectionsStatusCodes;
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo;
import com.google.android.gms.nearby.connection.DiscoveryOptions;
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback;
import com.google.android.gms.nearby.connection.Payload;
import com.google.android.gms.nearby.connection.PayloadCallback;
import com.google.android.gms.nearby.connection.PayloadTransferUpdate;
import com.google.android.gms.nearby.connection.Strategy;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Consumer;

import static it.lunaria.arcade.NearbyRoom.*;
import static it.lunaria.arcade.RoomService.json;
import static it.lunaria.arcade.RoomService.str;

/** One foreground star, owned by the packaged WebView. All transitions run on the main looper. */
final class NearbyBridge {
    private static final String OFFLINE = "nearby-offline", CLOSED = "room-closed";
    private static final String TIMEOUT = "nearby-timeout", CANCEL = "nearby-cancelled";
    private static final String REJECTED = "nearby-rejected", UNAVAILABLE = "nearby-unavailable";
    // The WebView waits 165 s for an opening. Discovery, pairing and the
    // first authenticated join together stay under that limit.
    private static final long OPEN_MS = 150_000, RECOVER_MS = 90_000, CONFIRM_MS = 60_000;
    private static final long DISCONNECT_GRACE_MS = 2_500;
    private final Activity activity;
    private final NearbyPermissions access;
    private final NearbyDialogs dialogs;
    private final Consumer<Boolean> keepAwake;
    private final Handler timer = new Handler(Looper.getMainLooper());
    private Session current;
    private boolean destroyed;

    NearbyBridge(Activity activity, Consumer<Boolean> awake) {
        this.activity = activity;
        keepAwake = awake;
        access = new NearbyPermissions(activity);
        dialogs = new NearbyDialogs(activity);
    }

    void onResume() { if (!destroyed) access.onResume(); }

    void onRequestPermissionsResult(int code, String[] names, int[] results) {
        access.onRequestPermissionsResult(code, names, results);
    }

    void destroy() {
        destroyed = true;
        access.destroy();
        if (current != null) current.end(CLOSED);
    }

    void request(String raw, Consumer<String> respond) {
        if (destroyed || raw == null || raw.length() > HOST_MAX + 1024) return;
        try {
            JSONObject envelope = new JSONObject(raw);
            long id = envelope.getLong("id");
            Consumer<JSONObject> reply = data -> {
                if (destroyed) return;
                try { respond.accept(json("id",id,"reply",data).toString()); }
                catch (JSONException | IllegalStateException ignored) { /* Page was detached. */ }
            };
            JSONObject body = envelope.getJSONObject("body");
            String op = str(body, "op");
            if ("create".equals(op) || "join".equals(op)) {
                if (current != null) { reply.accept(error("nearby-busy")); return; }
                Session session = new Session(body, reply);
                current = session;
                timer.postDelayed(session::watch, 1000);
                access.ensure(problem -> {
                    if (!session.live()) return;
                    if (now()-session.started > OPEN_MS) { session.end(TIMEOUT); return; }
                    if (problem != null) session.end(problem);
                    else session.begin();
                });
            } else if (current == null || current.closing || !str(body,"room").equals(current.room)) {
                reply.accept(error(CLOSED));
            } else {
                current.request(body,reply);
            }
        } catch (JSONException ignored) { /* Only packaged code constructs bridge envelopes. */ }
    }

    // A user can revoke permissions or switch radios off between any two callbacks.
    private static void cleanup(Runnable action) {
        try { action.run(); }
        catch (SecurityException | IllegalStateException ignored) { /* Already unavailable. */ }
    }

    private static long now() { return SystemClock.elapsedRealtime(); }

    private final class Session {
        final JSONObject initial;
        final boolean hosting;
        final String prefix;
        // Preserve arrival order. Only the peer at the head of the queue
        // has a visible host prompt and a running confirmation timer.
        final Map<String, Peer> peers = new LinkedHashMap<>();
        // The advertiser only gets a remote ID on disconnect. Remember a
        // small number of retired IDs to protect rapidly reused endpoints.
        final Map<String,Long> retired = new LinkedHashMap<>();
        Peer comparing;
        final Map<String, String> visible = new HashMap<>();
        final long started = now();
        long lastLocal = started, reconnectAt, nextScan, scanStarted;
        int attempts, scanGeneration, openingRetries;
        ConnectionsClient client;
        NearbyRoom relay;
        String room = "", target, guestId, guestToken;
        boolean scanning, closing, ready;
        Consumer<JSONObject> opening;
        // The game session serializes each player's commands. Never issue concurrent
        // requests for that seat, and never retry a move under a different requestId.
        Consumer<JSONObject> inflight;
        long wireId, sentAt, version;
        long moveStarted, awaitingAck;
        String moveId;
        int syncSamples;
        String sentOp;
        Object snapshot;

        Session(JSONObject body, Consumer<JSONObject> reply) {
            initial = body;
            hosting = "create".equals(str(body, "op"));
            prefix = "L1." + str(body,"game") + ".";
            opening = reply;
        }

        boolean live() { return current == this && !destroyed && !closing; }

        void radio(Runnable action) {
            try { action.run(); }
            catch (SecurityException denied) { end("nearby-permission"); }
            catch (RuntimeException unavailable) {
                if (!hosting && room.isEmpty() && scanning) openFailed(unavailable);
                else end(UNAVAILABLE);
            }
        }

        // Never show raw exception messages, device names, or pairing data.
        // Preserve the numeric Google status for reporting and localization.
        String failure(Exception e) {
            int code = e instanceof ApiException ? ((ApiException) e).getStatusCode() : -1;
            return failure(code, e instanceof SecurityException);
        }

        String failure(int code, boolean denied) {
            String cause;
            if (denied || (code >= 8029 && code <= 8039)) cause = "nearby-permission";
            else if (code == ConnectionsStatusCodes.MISSING_SETTING_LOCATION_MUST_BE_ON) cause = "nearby-location";
            else if (code == ConnectionsStatusCodes.STATUS_RADIO_ERROR) cause = "nearby-radio";
            else if (code == ConnectionsStatusCodes.STATUS_ALREADY_ADVERTISING ||
                    code == ConnectionsStatusCodes.STATUS_ALREADY_DISCOVERING ||
                    code == ConnectionsStatusCodes.STATUS_ALREADY_HAVE_ACTIVE_STRATEGY ||
                    code == ConnectionsStatusCodes.API_CONNECTION_FAILED_ALREADY_IN_USE) cause = "nearby-busy";
            else if (code == ConnectionsStatusCodes.STATUS_CONNECTION_REJECTED) cause = REJECTED;
            else cause = hosting ? "nearby-advertise" : "nearby-scan";
            return code < 0 ? cause : cause + ":" + code;
        }

        void openFailed(Exception e) {
            if (!live() || ready) return;
            String cause = failure(e);
            if (BuildConfig.DEBUG) Log.w("LunariaNearby", "open " + cause + " " + e.getClass().getSimpleName());
            if (cause.startsWith("nearby-permission") || cause.startsWith("nearby-location")
                    || cause.startsWith(REJECTED) || openingRetries++ >= 1 || !peers.isEmpty()) {
                end(cause);
                return;
            }
            // A previous radio session can take time to close in Play services.
            // Restart only an unopened table, preserving its room and credentials.
            if (client != null) {
                cleanup(client::stopAdvertising);
                cleanup(client::stopDiscovery);
                cleanup(client::stopAllEndpoints);
            }
            scanning = false;
            visible.clear();
            ++scanGeneration;
            nextScan = Long.MAX_VALUE;
            timer.postDelayed(() -> {
                if (!live() || ready) return;
                nextScan = 0;
                begin();
            }, 1200);
        }

        void begin() {
            if (!live() || now()-started > OPEN_MS) { end(TIMEOUT); return; }
            try {
                client = Nearby.getConnectionsClient(activity);
                if (hosting) {
                    if (relay == null) relay = new NearbyRoom(initial);
                    room = relay.room;
                    client.startAdvertising(prefix + room, SERVICE, new Lifecycle(null),
                            new AdvertisingOptions.Builder().setStrategy(Strategy.P2P_STAR).build())
                            .addOnSuccessListener(v -> {
                                if (!live()) return;
                                try { opened(relay.opened()); }
                                catch (JSONException e) { end("nearby-advertise"); }
                            })
                            .addOnFailureListener(this::openFailed);
                } else {
                    dialogs.scan(this::connect, () -> end(CANCEL));
                    scan();
                }
            } catch (RoomService.Fault e) { end(e.getMessage()); }
            catch (JSONException e) { end("nearby-advertise"); }
            catch (RuntimeException e) { openFailed(e); }
        }
        void opened(JSONObject result) {
            if (BuildConfig.DEBUG && reconnectAt != 0 && opening == null) {
                Log.d("LunariaNearby", "reconnected ms=" + (now() - reconnectAt));
            }
            ready = true;
            attempts = 0;
            reconnectAt = 0;
            lastLocal = now();
            dialogs.hidePicker();
            keepAwake.accept(true);
            if (opening != null) {
                Consumer<JSONObject> done = opening;
                opening = null;
                done.accept(result);
            }
        }

        void request(JSONObject body, Consumer<JSONObject> reply) {
            lastLocal = now();
            String op = str(body,"op");
            if (hosting) {
                try {
                    JSONObject result = relay.local(body);
                    if ("close".equals(op)) {
                        closing = true;
                        cleanup(client::stopAdvertising);
                        for (Peer peer : new ArrayList<>(peers.values())) {
                            if (peer.connected) peer.send(json("id",0,"reply",error(CLOSED)));
                        }
                        // Let the close notice enter the transport before disconnecting.
                        timer.postDelayed(() -> end(CLOSED), 350);
                    }
                    reply.accept(result);
                } catch (RoomService.Fault e) { reply.accept(error(e.getMessage())); }
                catch (JSONException e) { reply.accept(error("bad-request")); }
                return;
            }
            if (!op.matches("sync|move|leave")) { reply.accept(error("host-only")); return; }
            if (!ready || inflight != null) {
                reply.accept(error(OFFLINE));
                if ("leave".equals(op)) end(CLOSED);
                return;
            }
            rpc(body,reply);
        }

        void scan() {
            if (!live() || scanning || target != null || ready) return;
            scanning = true;
            scanStarted = now();
            int generation = ++scanGeneration;
            EndpointDiscoveryCallback discovery = new EndpointDiscoveryCallback() {
                @Override public void onEndpointFound(String endpoint, DiscoveredEndpointInfo info) {
                    if (!live() || !scanning || generation != scanGeneration) return;
                    String name = info.getEndpointName();
                    if (!SERVICE.equals(info.getServiceId()) || name == null || !name.startsWith(prefix)) return;
                    String id = name.substring(prefix.length());
                    if (!id.matches("[A-Za-z0-9_-]{24}") || (!room.isEmpty() && !room.equals(id))) return;
                    if (visible.size() >= 48 && !visible.containsKey(endpoint)) return;
                    visible.put(endpoint, id);
                    if (room.isEmpty()) dialogs.found(endpoint, id);
                    else connect(endpoint); // Rediscover the same room even after endpoint rotation.
                }
                @Override public void onEndpointLost(String endpoint) {
                    if (live() && scanning && generation == scanGeneration) {
                        visible.remove(endpoint);
                        dialogs.found(endpoint,null);
                    }
                }
            };
            radio(() -> client.startDiscovery(SERVICE, discovery,
                    new DiscoveryOptions.Builder().setStrategy(Strategy.P2P_STAR).build())
                    .addOnFailureListener(e -> {
                        if (!live() || !scanning || generation != scanGeneration) return;
                        if (room.isEmpty()) openFailed(e);
                        else retry();
                    }));
        }

        void stopScan() {
            if (scanning) {
                scanning = false;
                cleanup(client::stopDiscovery);
                visible.clear();
            }
        }

        void connect(String endpoint) {
            if (!live() || target != null || !visible.containsKey(endpoint)) return;
            room = visible.get(endpoint);
            stopScan();
            target = endpoint;
            Peer peer = new Peer(endpoint);
            peers.put(endpoint, peer);
            if (opening != null) dialogs.waitForHost(room, () -> end(CANCEL));
            // No nickname, seat, or token is advertised before mutual verification.
            radio(() -> client.requestConnection("L1.guest", endpoint, new Lifecycle(peer))
                    .addOnFailureListener(e -> {
                        if (!peer.active()) return;
                        String cause = failure(e);
                        if (cause.startsWith("nearby-permission") || cause.startsWith("nearby-location")
                                || cause.startsWith(REJECTED)) end(cause);
                        else retry();
                    }));
        }

        void retry() {
            if (!live() || hosting) return;
            ready = false;
            if ("leave".equals(sentOp) && inflight != null) { end(CLOSED); return; }
            complete(error(OFFLINE));
            stopScan();
            if (target != null) remove(target, true);
            target = null;
            if (reconnectAt == 0) reconnectAt = now();
            nextScan = now() + Math.min(5000, 750L << Math.min(3,attempts++));
        }

        void remove(String endpoint, boolean disconnect) {
            Peer peer = peers.remove(endpoint);
            if (peer == null) return;
            if (hosting && peer.connected) {
                retired.remove(endpoint);
                retired.put(endpoint,now());
                if (retired.size() > 16) retired.remove(retired.keySet().iterator().next());
            }
            dismissComparison(peer);
            if (disconnect) cleanup(() -> client.disconnectFromEndpoint(endpoint));
        }

        void dismissComparison(Peer peer) {
            peer.digits = null;
            if (comparing != peer) return;
            comparing = null;
            dialogs.dismiss();
            showNextComparison();
        }

        void showNextComparison() {
            if (!live() || comparing != null) return;
            for (Peer peer : peers.values()) {
                if (peer.digits == null) continue;
                comparing = peer;
                peer.lastSeen = now();
                String endpoint = peer.endpoint;
                dialogs.confirm(room,peer.digits,accepted -> {
                    if (!peer.active() || comparing != peer) return;
                    dismissComparison(peer);
                    if (!accepted) {
                        cleanup(() -> client.rejectConnection(endpoint));
                        if (hosting) remove(endpoint,false);
                        else end(REJECTED);
                        return;
                    }
                    peer.verified = true;
                    peer.lastSeen = now();
                    radio(() -> client.acceptConnection(endpoint,peer)
                            .addOnFailureListener(e -> { if (peer.active()) peer.lost(); }));
                });
                return;
            }
        }

        // A delayed callback from an old request must not affect a newer attempt
        // to the same endpoint. The advertiser handles all incoming peers.
        final class Lifecycle extends ConnectionLifecycleCallback {
            final Peer attempt;
            Lifecycle(Peer attempt) { this.attempt = attempt; }
            boolean relevant() { return live() && (attempt == null || attempt.active()); }

            @Override public void onConnectionInitiated(String endpoint, ConnectionInfo info) {
                if (!relevant()) return;
                String digits = info.getAuthenticationDigits();
                boolean incoming = hosting && info.isIncomingConnection()
                        && "L1.guest".equals(info.getEndpointName());
                Peer previous = peers.get(endpoint);
                if (incoming && previous != null && previous.disconnectPending) {
                    // A fresh initiation with the same ID supersedes the
                    // disconnected link. Never close the replacement radio.
                    remove(endpoint,false);
                }
                boolean permitted = hosting
                        ? incoming && peers.size() < relay.capacity && !peers.containsKey(endpoint)
                        : !info.isIncomingConnection() && endpoint.equals(target)
                          && (prefix + room).equals(info.getEndpointName());
                if (!permitted || digits == null || digits.isEmpty()) {
                    cleanup(() -> client.rejectConnection(endpoint));
                    return;
                }
                Peer peer = peers.computeIfAbsent(endpoint, Peer::new);
                if (peer.initiated) return;
                peer.initiated = true;
                peer.pairingStarted = now();
                peer.digits = digits;
                showNextComparison();
            }

            @Override public void onConnectionResult(String endpoint, ConnectionResolution result) {
                Peer peer = peers.get(endpoint);
                if (!relevant() || peer == null || peer.connected) return;
                dismissComparison(peer);
                int status = result.getStatus().getStatusCode();
                if (status != ConnectionsStatusCodes.STATUS_OK || !peer.verified) {
                    // A full host can still be waiting for our previous endpoint to
                    // time out. Only retry early rejections for an established seat.
                    boolean grace = guestId != null && reconnectAt != 0 && now()-reconnectAt < 14000;
                    if (!hosting && status == ConnectionsStatusCodes.STATUS_CONNECTION_REJECTED && !grace) end(REJECTED);
                    else peer.lost();
                    return;
                }
                peer.connected = true;
                peer.lastSeen = now();
                if (!hosting) handshake();
            }

            @Override public void onDisconnected(String endpoint) {
                if (!relevant()) return;
                Peer peer = peers.get(endpoint);
                if (peer == null) return;
                Long retiredAt = retired.get(endpoint);
                if (hosting && peer.connected && retiredAt != null && now()-retiredAt < RECOVER_MS) {
                    // Advertising supplies only the endpoint ID. A late
                    // notification from a prior generation can arrive after
                    // re-pairing. New traffic proves this live link survived.
                    if (peer.disconnectPending) return;
                    peer.disconnectPending = true;
                    int generation = ++peer.disconnectGeneration;
                    timer.postDelayed(() -> {
                        if (peer.active() && peer.disconnectPending
                                && peer.disconnectGeneration == generation) remove(endpoint,false);
                    }, DISCONNECT_GRACE_MS);
                    return;
                }
                remove(endpoint,false);
                if (!hosting) retry();
            }
        }

        void handshake() {
            version = 0;
            snapshot = null;
            try {
                initial.put("room",room);
                rpc(initial, result -> {
                    if (!live()) return;
                    String problem = str(result,"error");
                    if (OFFLINE.equals(problem)) return; // retry() is already running.
                    if (!problem.isEmpty()) { end(problem); return; }
                    String id = str(result,"id"), token = str(result,"token");
                    if (!room.equals(str(result,"room")) || !id.matches("p[0-9]+") || token.isEmpty()
                            || (guestId != null && (!id.equals(guestId) || !token.equals(guestToken)))) {
                        end(CLOSED);
                        return;
                    }
                    guestId = id;
                    guestToken = token;
                    opened(result);
                });
            } catch (JSONException e) { end(UNAVAILABLE); }
        }

        void rpc(JSONObject body, Consumer<JSONObject> reply) {
            try {
                sentOp = str(body,"op");
                if ("sync".equals(sentOp)) body.put("since",version);
                inflight = reply;
                sentAt = now();
                if (BuildConfig.DEBUG && "move".equals(sentOp) && !str(body,"requestId").equals(moveId)) {
                    moveId = str(body,"requestId");
                    moveStarted = sentAt;
                    awaitingAck = 0;
                }
                peers.get(target).send(json("id",++wireId,"body",body));
            } catch (JSONException e) { complete(error("bad-request")); }
        }

        void complete(JSONObject result) {
            Consumer<JSONObject> done = inflight;
            inflight = null;
            if (done != null) done.accept(result);
        }

        void response(JSONObject packet) throws JSONException {
            long id = packet.getLong("id");
            JSONObject result = packet.getJSONObject("reply");
            if (id == 0 && CLOSED.equals(str(result,"error"))) { end(CLOSED); return; }
            if (id != wireId || inflight == null) return;
            if (BuildConfig.DEBUG && !"leave".equals(sentOp) && !result.has("error")
                    && (!"sync".equals(sentOp) || syncSamples++ % 10 == 0)) {
                Log.d("LunariaNearby", "rpc=" + sentOp + " rtt_ms=" + (now()-sentAt));
            }
            if ("sync".equals(sentOp) && !result.has("error")) {
                long n = result.getLong("version");
                if (result.has("view")) {
                    snapshot = result.get("view");
                    version = n;
                } else if (n == version && snapshot != null) result.put("view",snapshot);
                else throw new JSONException("missing snapshot");
            }
            if (BuildConfig.DEBUG) {
                if ("move".equals(sentOp)) awaitingAck = result.optLong("seq",0);
                JSONObject view = result.optJSONObject("view");
                if (awaitingAck > 0 && view != null && view.optLong("ack",0) >= awaitingAck) {
                    Log.d("LunariaNearby", "move_ack ms=" + (now() - moveStarted));
                    awaitingAck = 0;
                }
            }
            boolean leave = "leave".equals(sentOp);
            String problem = str(result,"error");
            complete(result);
            if (leave || CLOSED.equals(problem) || "wrong-seat".equals(problem)) end(CLOSED);
        }

        final class Peer extends PayloadCallback {
            final String endpoint;
            final NearbyRoom.Link link;
            long lastSeen = now(), pairingStarted;
            String digits;
            boolean initiated, verified, connected, disconnectPending;
            int disconnectGeneration;

            Peer(String endpoint) {
                this.endpoint = endpoint;
                link = hosting ? relay.new Link() : null;
            }
            boolean active() { return live() && peers.get(endpoint) == this; }
            void lost() {
                if (!active()) return;
                if (hosting) remove(endpoint, true);
                else retry();
            }
            void send(JSONObject packet) {
                byte[] bytes = encode(packet);
                if (bytes.length > (hosting ? HOST_MAX : CLIENT_MAX)) { lost(); return; }
                radio(() -> client.sendPayload(endpoint, Payload.fromBytes(bytes)).addOnFailureListener(e -> lost()));
            }
            @Override public void onPayloadReceived(String from, Payload payload) {
                if (!active() || !connected || !endpoint.equals(from)) return;
                if (payload.getType() != Payload.Type.BYTES) {
                    cleanup(() -> client.cancelPayload(payload.getId()));
                    lost();
                    return;
                }
                try {
                    JSONObject packet = decode(payload.asBytes(), hosting ? CLIENT_MAX : HOST_MAX);
                    lastSeen = now();
                    disconnectPending = false;
                    if (hosting) {
                        JSONObject body = packet.getJSONObject("body");
                        long id = packet.getLong("id");
                        if (id <= 0) throw new JSONException("id");
                        JSONObject reply = link.remote(body);
                        send(json("id",id,"reply",reply));
                        if ("leave".equals(str(body,"op")) || !link.joined()) {
                            timer.postDelayed(this::lost, 800);
                        }
                    } else response(packet);
                } catch (JSONException | RuntimeException invalid) { lost(); }
            }
            @Override public void onPayloadTransferUpdate(String from, PayloadTransferUpdate update) {
                if (update.getStatus() == PayloadTransferUpdate.Status.FAILURE
                        || update.getStatus() == PayloadTransferUpdate.Status.CANCELED) lost();
            }
        }

        void watch() {
            if (!live()) return;
            long time = now();
            if (opening != null && time-started > OPEN_MS) { end(TIMEOUT); return; }
            if (opening == null && time-lastLocal > 120000) { end(CLOSED); return; }
            if (opening == null && reconnectAt != 0 && time-reconnectAt > RECOVER_MS) { end(CLOSED); return; }
            for (Peer p : new ArrayList<>(peers.values())) {
                // Releasing an idle radio endpoint preserves its authenticated seat
                // in RoomService. This matters when all seven links are in use.
                if (!p.initiated) {
                    if (time-p.lastSeen > 12_000) p.lost();
                } else if (p.connected) {
                    if (time-p.lastSeen > (hosting ? 12_000 : 40_000)) p.lost();
                } else if (hosting) {
                    // Guests wait for the host to compare up to seven codes.
                    // Their overall opening/recovery deadline above applies
                    // even if the host has not reached their prompt yet.
                    boolean waiting = p.digits != null && comparing != p;
                    if (time-p.pairingStarted > OPEN_MS ||
                            (!waiting && time-p.lastSeen > CONFIRM_MS)) p.lost();
                }
            }
            if (!hosting && client != null) {
                if (inflight != null && time-sentAt > 6000) retry();
                if (scanning && !room.isEmpty() && time-scanStarted > 15000) retry();
                if (!ready && target == null && !scanning && time >= nextScan) scan();
            }
            if (live()) timer.postDelayed(this::watch, 1000);
        }

        void end(String reason) {
            if (current != this) return;
            current = null;
            timer.removeCallbacksAndMessages(null);
            if (client == null) access.cancel();
            dialogs.clear();
            if (client != null) {
                stopScan();
                if (hosting) cleanup(client::stopAdvertising);
                cleanup(client::stopAllEndpoints);
            }
            peers.clear();
            comparing = null;
            keepAwake.accept(false);
            if (opening != null) opening.accept(error(reason));
            opening = null;
            complete(error(CLOSED));
        }
    }
}
