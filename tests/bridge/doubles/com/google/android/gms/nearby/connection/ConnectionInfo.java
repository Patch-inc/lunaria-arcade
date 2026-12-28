package com.google.android.gms.nearby.connection;
public class ConnectionInfo {
 String name;boolean incoming;
 ConnectionInfo(String name,boolean incoming){this.name=name;this.incoming=incoming;}
 public String getAuthenticationDigits(){return "1234";}
 public String getEndpointName(){return name;}
 public boolean isIncomingConnection(){return incoming;}
}
