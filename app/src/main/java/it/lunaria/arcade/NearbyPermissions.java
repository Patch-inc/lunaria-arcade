package it.lunaria.arcade;

import android.Manifest.permission;
import android.app.Activity;
import android.app.AlertDialog;
import android.bluetooth.BluetoothManager;
import android.content.ActivityNotFoundException;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.provider.Settings;

import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/** Requested only when a player chooses Nearby. All callbacks run on the UI thread. */
final class NearbyPermissions {
    private static final String DENIED = "nearby-permission";
    private static final String SERVICES = "nearby-services";
    private static final String RADIO = "nearby-radio";
    private static final String LOCATION = "nearby-location";
    private final Activity activity;
    private final List<Consumer<String>> pending = new ArrayList<>();
    private AlertDialog dialog;
    private String waitingForSettings;
    private int requestSerial, activeRequest = -1;
    private boolean destroyed;

    NearbyPermissions(Activity activity) {
        this.activity = activity;
    }

    static String[] required(int sdk) {
        List<String> names = new ArrayList<>();
        if (sdk <= 32) {
            names.add(permission.ACCESS_COARSE_LOCATION);
            // Android 12 requires both in the same request for precise access.
            if (sdk >= 29) names.add(permission.ACCESS_FINE_LOCATION);
        }
        if (sdk >= 31) {
            names.add(permission.BLUETOOTH_SCAN);
            names.add(permission.BLUETOOTH_CONNECT);
            names.add(permission.BLUETOOTH_ADVERTISE);
        }
        if (sdk >= 33) names.add(permission.NEARBY_WIFI_DEVICES);
        return names.toArray(new String[0]);
    }

    void ensure(Consumer<String> done) {
        activity.runOnUiThread(() -> {
            if (destroyed || activity.isFinishing()) return;
            pending.add(done);
            if (pending.size() > 1) return; // A system prompt may already be visible.
            check(true);
        });
    }

    private boolean active() {
        return !pending.isEmpty() && !destroyed && !activity.isFinishing() && !activity.isDestroyed();
    }

    // Settings screens don't report whether the player changed anything. Resume
    // only a trip we started and recheck all prerequisites exactly once per trip.
    void onResume() {
        if (waitingForSettings == null || !active()) return;
        boolean firstPermissionRequest = SERVICES.equals(waitingForSettings);
        waitingForSettings = null;
        check(firstPermissionRequest);
    }

    private static Intent appSettings(String name) {
        return new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", name, null));
    }

    private void check(boolean mayRequest) {
        int services = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(activity);
        if (services != ConnectionResult.SUCCESS) {
            explain(R.string.nearby_access_services, SERVICES,
                    services == ConnectionResult.SERVICE_DISABLED
                            ? appSettings(GoogleApiAvailability.GOOGLE_PLAY_SERVICES_PACKAGE) : null,
                    false);
            return;
        }
        String[] names = required(Build.VERSION.SDK_INT);
        if (granted(names)) {
            checkRadios();
        } else if (!mayRequest) {
            explainDenied();
        } else if (Build.VERSION.SDK_INT <= 32) {
            dialog = new AlertDialog.Builder(MainGameHost.dialogContext(activity))
                    .setTitle(R.string.nearby_access_title)
                    .setMessage(Build.VERSION.SDK_INT >= 31 ?
                            R.string.nearby_access_precise : R.string.nearby_access_legacy)
                    .setPositiveButton(R.string.nearby_access_continue, (d, i) -> {
                        if (takeDialog(d)) request(names);
                    })
                    .setNegativeButton(android.R.string.cancel, (d, i) -> answer(d, DENIED))
                    .setOnCancelListener(d -> answer(d, DENIED)).show();
        } else {
            request(names);
        }
    }

    private void request(String[] names) {
        // A system permission result can outlive a timed-out room opening.
        activeRequest = 0x4e00 | (requestSerial++ & 0xff);
        try {
            activity.requestPermissions(names, activeRequest);
        } catch (SecurityException | IllegalStateException blocked) {
            activeRequest = -1;
            explainDenied();
        }
    }

    private boolean granted(String[] names) {
        for (String name : names) {
            if (activity.checkSelfPermission(name) != PackageManager.PERMISSION_GRANTED) return false;
        }
        return true;
    }

    void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (activeRequest < 0 || code != activeRequest || !active()) return;
        activeRequest = -1;
        if (results.length == 0) finish(DENIED); // System request interrupted.
        else check(false);
    }

    private void explainDenied() {
        explain(R.string.nearby_access_denied, DENIED, appSettings(activity.getPackageName()), false);
    }

    private void checkRadios() {
        try {
            if (Build.VERSION.SDK_INT <= 32) {
                LocationManager location = activity.getSystemService(LocationManager.class);
                if (location != null && !location.isLocationEnabled()) {
                    explain(R.string.nearby_access_location, LOCATION,
                            new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS), false);
                    return;
                }
            }
            BluetoothManager bluetooth = activity.getSystemService(BluetoothManager.class);
            WifiManager wifi = activity.getApplicationContext().getSystemService(WifiManager.class);
            boolean btOn = bluetooth != null && bluetooth.getAdapter() != null
                    && bluetooth.getAdapter().isEnabled();
            boolean wifiOn = wifi != null && wifi.isWifiEnabled();
            // Never require an associated access point. Nearby chooses the available medium.
            if (btOn && wifiOn) finish(null);
            else explain(R.string.nearby_access_radios, RADIO,
                    new Intent(btOn ? Settings.ACTION_WIFI_SETTINGS :
                            wifiOn ? Settings.ACTION_BLUETOOTH_SETTINGS : Settings.ACTION_WIRELESS_SETTINGS),
                    btOn || wifiOn);
        } catch (SecurityException revoked) {
            explainDenied();
        }
    }

    // A queued click on a dismissed prompt must never affect a later room.
    private boolean takeDialog(DialogInterface source) {
        if (source != dialog || !active()) return false;
        dialog = null;
        return true;
    }

    private void answer(DialogInterface source, String result) {
        if (takeDialog(source)) finish(result);
    }

    private void explain(int message, String failure, Intent settings, boolean canTry) {
        AlertDialog.Builder builder = new AlertDialog.Builder(MainGameHost.dialogContext(activity))
                .setTitle(R.string.nearby_access_title)
                .setMessage(message)
                .setOnCancelListener(d -> answer(d, failure));
        if (settings == null) {
            builder.setPositiveButton(android.R.string.ok, (d, i) -> answer(d, failure));
        } else {
            builder.setNegativeButton(android.R.string.cancel, (d, i) -> answer(d, failure))
                    .setPositiveButton(R.string.nearby_access_settings, (d, i) -> {
                        if (!takeDialog(d)) return;
                        waitingForSettings = failure;
                        try {
                            activity.startActivity(settings);
                        } catch (ActivityNotFoundException | SecurityException ignored) {
                            // Some device profiles restrict access to individual settings pages.
                            finish(failure);
                        }
                    });
        }
        if (canTry) builder.setNeutralButton(R.string.nearby_access_try, (d, i) -> answer(d, null));
        dialog = builder.show();
    }

    private void finish(String error) {
        List<Consumer<String>> callbacks = new ArrayList<>(pending);
        cancel();
        for (Consumer<String> callback : callbacks) callback.accept(error);
    }

    void destroy() {
        destroyed = true;
        cancel();
    }

    void cancel() {
        // The bridge owns the opening timeout, including time spent in Settings.
        waitingForSettings = null;
        activeRequest = -1;
        pending.clear();
        if (dialog != null) dialog.dismiss();
        dialog = null;
    }
}
