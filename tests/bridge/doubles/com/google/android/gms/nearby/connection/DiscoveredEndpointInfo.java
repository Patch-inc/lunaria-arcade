package com.google.android.gms.nearby.connection;
public class DiscoveredEndpointInfo {
 String service,name;
 DiscoveredEndpointInfo(String s,String n){service=s;name=n;}
 public String getServiceId(){return service;}
 public String getEndpointName(){return name;}
}
