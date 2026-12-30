package com.google.android.gms.nearby.connection;
import android.app.Activity;
import android.os.Handler;
import java.util.*;
import java.util.function.*;
public class ConnectionsClient {
 static final Map<Activity,ConnectionsClient> clients=new HashMap<>();
 static int sequence=0;
 final Activity owner;
 String id="ep"+(++sequence), name, service;
 ConnectionLifecycleCallback adv;
 boolean scanning;
 final Map<String,Side> sides=new HashMap<>();
 public boolean dropNext=false;
 public int failStarts, failureCode, starts;
 private Task failStart(){
   Task task=new Task();
   task.failed=new com.google.android.gms.common.api.ApiException(failureCode);
   return task;
 }
 static class Side {
   ConnectionsClient me; String local;
   Side peer; ConnectionLifecycleCallback callback;
   PayloadCallback payload;boolean up;
   Side(ConnectionsClient me,ConnectionLifecycleCallback cb){this.me=me;local=me.id;callback=cb;}
   void link(Side other){peer=other;me.sides.put(peer.local,this);}
   void cancel(){me.sides.remove(peer.local,this);up=false;}
   void disconnect(){
    cancel();peer.cancel();
    Handler.after(1,()->{callback.onDisconnected(peer.local);peer.callback.onDisconnected(local);});
   }
   void result(int status){
    up=peer.up=(status==0);
    Handler.after(1,()->{
     callback.onConnectionResult(peer.local,new ConnectionResolution(status));
     peer.callback.onConnectionResult(local,new ConnectionResolution(status));
    });
   }
 }
 ConnectionsClient(Activity owner){this.owner=owner;}
 public static ConnectionsClient get(Activity a){return clients.computeIfAbsent(a,ConnectionsClient::new);}
 public static class Task {
  Exception failed;
  Task(){this(false);}
  Task(boolean bad){if(bad)failed=new IllegalStateException("test failure");}
  public Task addOnSuccessListener(Consumer<Void> cb){if(failed==null)Handler.after(1,()->cb.accept(null));return this;}
  public Task addOnFailureListener(Consumer<Exception> cb){if(failed!=null)Handler.after(1,()->cb.accept(failed));return this;}
 }
 public Task startAdvertising(String name,String service,ConnectionLifecycleCallback cb,AdvertisingOptions o){
  if (++starts<=failStarts)return failStart();
  if(adv!=null)return new Task(true);
  this.name=name;this.service=service;adv=cb;return new Task();
 }
 public Task startDiscovery(String service,EndpointDiscoveryCallback cb,DiscoveryOptions o){
  if (++starts<=failStarts)return failStart();
  if(scanning)return new Task(true);
  scanning=true;
  for(ConnectionsClient other:clients.values())if(other.adv!=null&&service.equals(other.service)){
    Handler.after(2,()->{if(scanning)cb.onEndpointFound(other.id,new DiscoveredEndpointInfo(other.service,other.name));});
  }
  return new Task();
 }
 public Task requestConnection(String guestName,String endpoint,ConnectionLifecycleCallback cb){
  if(scanning)throw new AssertionError("client did not stop discovery");
  ConnectionsClient host=clients.values().stream().filter(c->c.id.equals(endpoint)&&c.adv!=null).findFirst().orElse(null);
  if(host==null||sides.containsKey(endpoint))return new Task(true);
  Side self=new Side(this,cb),other=new Side(host,host.adv);
  self.link(other);other.link(self);
  Handler.after(1,()->{
   other.callback.onConnectionInitiated(id,new ConnectionInfo(guestName,true));
   self.callback.onConnectionInitiated(host.id,new ConnectionInfo(host.name,false));
  });
  return new Task();
 }
 public Task acceptConnection(String endpoint,PayloadCallback callback){
  Side self=sides.get(endpoint);
  if(self==null)return new Task(true);
  self.payload=callback;
  if(self.peer.payload!=null)self.result(0);
  return new Task();
 }
 public Task rejectConnection(String endpoint){
  Side self=sides.get(endpoint);
  if(self!=null){self.cancel();self.peer.cancel();self.result(ConnectionsStatusCodes.STATUS_CONNECTION_REJECTED);}
  return new Task();
 }
 public Task sendPayload(String endpoint,Payload p){
  Side s=sides.get(endpoint);
  if(s==null||!s.up)return new Task(true);
  if(dropNext){dropNext=false;return new Task();}
  Handler.after(3,()->{if(s.up)s.peer.payload.onPayloadReceived(s.local,p);});
  return new Task();
 }
 public Task cancelPayload(long id){return new Task();}
 public void disconnectFromEndpoint(String endpoint){
  Side side=sides.get(endpoint);if(side!=null)side.disconnect();
 }
 public void stopAdvertising(){adv=null;}
 public void stopDiscovery(){scanning=false;}
 public void stopAllEndpoints(){for(Side s:new ArrayList<>(sides.values()))s.disconnect();}
 public void rotate(){stopAllEndpoints();id="ep"+(++sequence);}
 public void asymmetricLoss(){
  Side s=sides.values().iterator().next();
  s.cancel();
  Handler.after(1,()->s.callback.onDisconnected(s.peer.local));
  id="ep"+(++sequence);
 }
 public void delayedDisconnect(){
  Side s=sides.values().iterator().next();
  s.disconnect();
  Handler.after(3000,()->s.callback.onDisconnected(s.peer.local));
 }
 public void delayedHostDisconnect(){
  Side s=sides.values().iterator().next();
  s.disconnect();
  Handler.after(3000,()->s.peer.callback.onDisconnected(s.local));
 }
 public int count(){return sides.size();}
}

