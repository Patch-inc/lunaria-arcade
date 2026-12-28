package com.google.android.gms.nearby.connection;
public abstract class ConnectionLifecycleCallback {
 public abstract void onConnectionInitiated(String endpoint,ConnectionInfo info);
 public abstract void onConnectionResult(String endpoint,ConnectionResolution result);
 public abstract void onDisconnected(String endpoint);
}
