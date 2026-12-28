package com.google.android.gms.nearby.connection;
public abstract class EndpointDiscoveryCallback {
 public abstract void onEndpointFound(String endpoint,DiscoveredEndpointInfo info);
 public abstract void onEndpointLost(String endpoint);
}
