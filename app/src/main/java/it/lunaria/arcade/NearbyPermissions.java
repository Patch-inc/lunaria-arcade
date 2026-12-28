package it.lunaria.arcade;

import android.Manifest.permission;
import android.app.Activity;
import android.app.AlertDialog;
import android.bluetooth.BluetoothManager;
import android.content.ActivityNotFoundException;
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
    private static final int REQUEST = 0x4e42;
    private static final String DENIED = "nearby-permission";
    private static final String UNAVAILABLE = "nearby-unavailable";
    private final Activity activity;
    private final List<Consumer<String>> pending = new ArrayList<>();
    private AlertDialog dialog;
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
            if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(activity)
                    != ConnectionResult.SUCCESS) {
                explain(R.string.nearby_access_services, UNAVAILABLE, null, false);
                return;
            }
            String[] names = required(Build.VERSION.SDK_INT);
            if (granted(names)) {
                checkRadios();
            } else if (Build.VERSION.SDK_INT <= 32) {
                dialog = new AlertDialog.Builder(activity)
                        .setTitle(R.string.nearby_access_title)
                        .setMessage(Build.VERSION.SDK_INT >= 31 ?
                                R.string.nearby_access_precise : R.string.nearby_access_legacy)
                        .setPositiveButton(R.string.nearby_access_continue,
                                (d, i) -> activity.requestPermissions(names, REQUEST))
                        .setNegativeButton(android.R.string.cancel, (d, i) -> finish(DENIED))
                        .setOnCancelListener(d -> finish(DENIED)).show();
            } else {
                activity.requestPermissions(names, REQUEST);
            }
        });
    }

    private boolean granted(String[] names) {
        for (String name : names) {
            if (activity.checkSelfPermission(name) != PackageManager.PERMISSION_GRANTED) return false;
        }
        return true;
    }

    void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code != REQUEST || pending.isEmpty() || activity.isFinishing()) return;
        if (results.length == 0) finish(DENIED); // System request interrupted.
        else if (granted(required(Build.VERSION.SDK_INT))) checkRadios();
        else explainDenied();
    }

    private void explainDenied() {
        Intent settings = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", activity.getPackageName(), null));
        explain(R.string.nearby_access_denied, DENIED, settings, false);
    }

    private void checkRadios() {
        try {
            if (Build.VERSION.SDK_INT <= 32) {
                LocationManager location = activity.getSystemService(LocationManager.class);
                if (location != null && !location.isLocationEnabled()) {
                    explain(R.string.nearby_access_location, UNAVAILABLE,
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
            else explain(R.string.nearby_access_radios, UNAVAILABLE,
                    new Intent(btOn ? Settings.ACTION_WIFI_SETTINGS :
                            wifiOn ? Settings.ACTION_BLUETOOTH_SETTINGS : Settings.ACTION_WIRELESS_SETTINGS),
                    btOn || wifiOn);
        } catch (SecurityException revoked) {
            explainDenied();
        }
    }

    private void explain(int message, String failure, Intent settings, boolean canTry) {
        AlertDialog.Builder builder = new AlertDialog.Builder(activity)
                .setTitle(R.string.nearby_access_title)
                .setMessage(message)
                .setOnCancelListener(d -> finish(failure));
        if (settings == null) {
            builder.setPositiveButton(android.R.string.ok, (d, i) -> finish(failure));
        } else {
            builder.setNegativeButton(android.R.string.cancel, (d, i) -> finish(failure))
                    .setPositiveButton(R.string.nearby_access_settings, (d, i) -> {
                        try {
                            activity.startActivity(settings);
                        } catch (ActivityNotFoundException | SecurityException ignored) {
                            // Some device profiles restrict access to individual settings pages.
                        }
                        finish(failure);
                    });
        }
        if (canTry) builder.setNeutralButton(R.string.nearby_access_try, (d, i) -> finish(null));
        dialog = builder.show();
    }

    private void finish(String error) {
        dialog = null;
        List<Consumer<String>> callbacks = new ArrayList<>(pending);
        pending.clear();
        for (Consumer<String> callback : callbacks) callback.accept(error);
    }

    void destroy() {
        destroyed = true;
        cancel();
    }

    void cancel() {
        pending.clear();
        if (dialog != null) dialog.dismiss();
        dialog = null;
    }
}
