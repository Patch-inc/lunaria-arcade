package com.google.android.gms.nearby;
import android.app.Activity;
import com.google.android.gms.nearby.connection.ConnectionsClient;
public class Nearby {
 public static ConnectionsClient getConnectionsClient(Activity a){return ConnectionsClient.get(a);}
}
