package it.lunaria.arcade;
import android.app.Activity;
import android.os.Handler;
import com.google.android.gms.nearby.connection.ConnectionsClient;
import org.json.JSONObject;
import static it.lunaria.arcade.RoomService.json;

public class StarTest {
 static void check(boolean cond,String reason){if(!cond)throw new AssertionError(reason);}
 static class Device {
   Activity a=new Activity();
   NearbyBridge bridge=new NearbyBridge(a,val->a.awake=val);
   ConnectionsClient radio=ConnectionsClient.get(a);
   int packet=0,device;
   String room,id,token;
   Device(int i){device=i;}
   JSONObject[] submit(JSONObject q){
     int num=++packet;
     JSONObject[] response={null};
     bridge.request(json("id",num,"body",q).toString(),txt->{
        JSONObject res=new JSONObject(txt);
        check(res.getInt("id")==num&&response[0]==null,"bad correlation");
        response[0]=res.getJSONObject("reply");
     });
     return response;
   }
   JSONObject req(JSONObject q){
     JSONObject[] response=submit(q);
     Handler.runUntil(160000,()->response[0]!=null);
     check(response[0]!=null,"WebView request timed out "+q);
     return response[0];
   }
   JSONObject hello(){
    return device==0?json("op","create","game",System.getProperty("lunaria.game", "poker")):
      json("op","join","game",System.getProperty("lunaria.game", "poker"),"name","Guest "+device,"requestId","unique_join_nonce_"+device);
   }
   JSONObject open(){return opened(req(hello()));}
   JSONObject opened(JSONObject r){
    if(!r.has("error")){
      room=r.getString("room");
      id=r.optString("id","p0");
      token=r.getString(device==0?"hostToken":"token");
      check(a.awake,"not awake");
      check(!r.optString("roomCode").isEmpty(),"roomCode missing");
    }
    return r;
   }
   JSONObject auth(String op){
      JSONObject q=json("op",op,"room",room);
      if(device==0)q.put("hostToken",token);
      else q.put("id",id).put("token",token);
      return q;
   }
   JSONObject sync(){return req(auth("sync"));}
   void verify(int n){
     JSONObject r=sync();
     check(r.has("view")&&!r.has("error"),"sync failed "+r);
     JSONObject v=r.getJSONObject("view");
     check(v.getInt("rev")==n&&v.getString("hand").equals("mine "+device),"privacy or revision mismatch "+v);
   }
   void publish(int count,int rev){
      JSONObject views=new JSONObject();
      for(int i=1;i<count;i++)views.put("p"+i,json("rev",rev,"ack",rev-1,"hand","mine "+i));
      check(req(auth("publish").put("views",views).put("locked",true)).getBoolean("ok"),"publish");
   }
   void shutdown(){bridge.destroy();}
 }
 static void run(int n,boolean stale){
   Device host=new Device(0);
   host.a.granted=false;
   check(host.open().getString("error").equals("nearby-permission"),"permission error");
   host.a.granted=true;
   check(!host.open().has("error"),"create failed");
   check(host.open().getString("error").equals("nearby-busy"),"one service per device");
   Device refused=new Device(100);
   refused.a.accept=false;
   check(refused.open().getString("error").equals("nearby-rejected"),"pairing refusal");
   refused.shutdown();
   Handler.advance(20);
   Device[] guests=new Device[n];
   for(int i=1;i<n;i++){
     Device d=guests[i]=new Device(i);
     JSONObject result=d.open();
     check(!result.has("error")&&d.id.equals("p"+i)&&host.room.equals(d.room),"join failed "+result);
     check(d.a.comparisons==1,"missing comparison");
     check(d.sync().isNull("view"),"waiting");
   }
   if(n==8){
     Device extra=new Device(9);
     JSONObject failed=extra.open();
     check(failed.has("error"),"ninth player admitted "+failed);
     extra.shutdown();
     Handler.advance(20);
   }
   check(host.radio.count()==n-1,"connection count");
   check(host.req(host.auth("poll")).getJSONArray("guests").length()==n-1,"seats");
   host.publish(n,1);
   for(int i=1;i<n;i++){
     guests[i].verify(1); guests[i].verify(1);
   }
   // Simulate each client losing the transport and changing endpoint ID.
   for(int i=1;i<n;i++){
     Device g=guests[i];g.radio.rotate();
     Handler.advance(20);
     check(g.sync().optString("error").equals("nearby-offline"),"not offline");
     Handler.advance(2500);
     g.verify(1);
     check(g.a.comparisons==2,"reconnect requires comparison");
     for(int k=1;k<n;k++)guests[k].verify(1);
   }
   // A silent lost response after delivery triggers timeout and exactly-once replay.
   Device g=guests[1];
   JSONObject move=g.auth("move").put("command",json("rev",1,"move",json("type","check"))).put("requestId","stable_move_nonce_012345");
   host.radio.dropNext=true;
   check("nearby-offline".equals(g.req(move).optString("error")),"missing timeout on dropped ACK");
   Handler.advance(3000);
   check(g.req(move).getInt("seq")==1,"duplicate ACK");
   check(host.req(host.auth("poll")).getJSONArray("events").length()==1,"move applied twice");
   host.publish(n,2);
   for(int i=1;i<n;i++)guests[i].verify(2);
   if(stale){
     int comparisons=g.a.comparisons;
     g.radio.delayedDisconnect();
     Handler.advance(4500);
     g.verify(2);
     check(g.a.comparisons==comparisons+1,"stale disconnect forced another handshake");
     g.radio.delayedHostDisconnect();
     // A delayed callback from the previous radio connection reaches
     // the host with the same ID as the now authenticated replacement.
     for(int k=0;k<8;k++){
       Handler.advance(1000);
       g.sync();
       for(int i=2;i<n;i++)guests[i].verify(2);
     }
     g.verify(2);
     check(g.a.comparisons==comparisons+2,"late host disconnect dropped live replacement");
   }
   if(n==8){
     g.radio.asymmetricLoss();
     for(int t=0;t<25;t++){
       Handler.advance(1000);
       for(int i=2;i<n;i++)guests[i].verify(2);
       JSONObject snap=g.sync();
       if(snap.has("view"))break;
       check("nearby-offline".equals(snap.optString("error")),"unexpected errors following asymmetric loss "+snap);
     }
     g.verify(2);
     check(host.radio.count()==n-1,"asymmetric loss leaked slot");
     System.out.println("Asymmetric stale host endpoint also recovered at full capacity");
   }
   check(host.req(host.auth("close")).getBoolean("ok"),"close");
   Handler.advance(450);
   for(int i=1;i<n;i++){
     check("room-closed".equals(guests[i].sync().optString("error")),"did not receive close");
     check(!guests[i].a.awake,"guest still awake");
     guests[i].shutdown();
   }
   check(host.radio.count()==0&&!host.a.awake,"host did not stop");
   host.shutdown();
   System.out.println("NearbyBridge OK: "+n+" devices, permission/denial/busy, private sync, rotated endpoints, lost ACK, replay, close"+(stale?", stale callback":""));
 }
 static void simultaneous(){
   Device host=new Device(0);
   host.a.decisionMs=11000;
   host.open();
   Device[] guests=new Device[8];
   JSONObject[][] openings=new JSONObject[8][];
   for(int i=1;i<8;i++){
     Device guest=guests[i]=new Device(i);
     guest.a.decisionMs=11000;
     openings[i]=guest.submit(guest.hello());
   }
   Handler.advance(100);
   check(host.a.comparisons==1 && host.a.comparing,"host prompts must be serial");
   // Seven comparisons take 77 s. The last one cannot even be shown
   // before the old 60 s timeout. Preserve heartbeats from earlier seats.
   for(int second=1;second<=80;second++){
     Handler.advance(1000);
     JSONObject poll=host.req(host.auth("poll"));
     if(second==10)check(poll.getJSONArray("guests").length()==0,"seat before acceptance");
     for(int i=1;i<8;i++){
       Device g=guests[i];
       if(openings[i][0]==null)continue;
       if(g.id==null)check(!g.opened(openings[i][0]).has("error"),"concurrent join failed");
       check(g.sync().isNull("view"),"waiting for table");
     }
   }
   check(host.a.comparisons==7 && !host.a.comparing,"missing final host confirmation");
   check(host.radio.count()==7,"lost a queued seat");
   host.publish(8,1);
   for(int i=1;i<8;i++){
     Device g=guests[i];
     check(g.a.comparisons==1 && g.id.equals("p"+i),"unexpected retry or seat order");
     g.verify(1);
   }
   // Reconnect all clients to a locked table, again with a long queue.
   for(int i=1;i<8;i++)guests[i].radio.rotate();
   for(int second=1;second<=83;second++){
     Handler.advance(1000);
     host.req(host.auth("poll"));
     for(int i=1;i<8;i++){
       JSONObject snap=guests[i].sync();
       check(snap.has("view") || "nearby-offline".equals(snap.optString("error")),"unexpected retry error");
     }
   }
   check(host.a.comparisons==14 && !host.a.comparing,"raced re-pairing queue");
   check(host.radio.count()==7,"incomplete reconnected table");
   host.publish(8,2);
   for(int i=1;i<8;i++){
     check(guests[i].a.comparisons==2,"every reconnect must be confirmed");
     guests[i].verify(2);
   }
   host.req(host.auth("close"));Handler.advance(450);
   for(int i=1;i<8;i++)guests[i].shutdown();
   host.shutdown();
   System.out.println("7 simultaneous joins and rejoin after radio rotation; 11 s per confirmation, 77 s total passed");
 }
 static void cancelQueued(){
   Device host=new Device(0),a=new Device(1),b=new Device(2),c=new Device(3);
   host.open();host.a.decisionMs=3500;
   a.submit(a.hello());b.submit(b.hello());JSONObject[] last=c.submit(c.hello());
   Handler.advance(500);
   b.shutdown();Handler.advance(500);
   check(host.a.comparisons==1,"removing waiting guest interrupted active prompt");
   a.shutdown();Handler.advance(2900);
   check(host.a.comparing&&host.a.comparisons==2&&last[0]==null,"stale decision accepted a different guest");
   Handler.advance(1000);
   check(last[0]!=null&&!last[0].has("error")&&host.radio.count()==1,"queue stalled");
   c.shutdown();host.shutdown();
   System.out.println("Dropped queued and visible visitors without approving their replacement");
 }
 static void expirationAndLeave(){
   Device orphan=new Device(1);
   check("nearby-timeout".equals(orphan.open().optString("error")),"unexpected discovery timeout");
   orphan.shutdown();
   Device h=new Device(0),g=new Device(1);
   h.open();g.open();
   check(g.req(g.auth("leave")).getBoolean("ok"),"leave request");
   Handler.advance(1000);
   check(!g.a.awake&&h.radio.count()==0&&h.req(h.auth("poll")).getJSONArray("guests").length()==0,"leave cleanup");
   g.open();
   h.shutdown();Handler.advance(100);
   for(int i=0;i<9;i++){
     check("nearby-offline".equals(g.sync().optString("error")),"reconnect before deadline");
     Handler.advance(10000);
   }
   Handler.advance(2000);
   check("room-closed".equals(g.sync().optString("error")),"reconnect deadline");
   g.shutdown();
   System.out.println("Discovery timeout, explicit leave, host crash and bounded reconnect passed");
 }
 static void radioStartup(){
   Device h=new Device(0);h.radio.failStarts=1;h.radio.failureCode=8001;
   check(!h.open().has("error")&&h.radio.starts==2,"host retry");
   Device g=new Device(1);g.radio.failStarts=1;g.radio.failureCode=8002;
   check(!g.open().has("error")&&g.radio.starts==2,"guest retry");
   g.shutdown();h.shutdown();
   for(int code:new int[]{8033,8025,8007,13}){
     Device d=new Device(0);d.radio.failStarts=5;d.radio.failureCode=code;
     String expected=code==8033?"nearby-permission":code==8025?"nearby-location":code==8007?"nearby-radio":"nearby-advertise";
     check((expected+":"+code).equals(d.open().optString("error")),"bad status "+code);
     check(d.radio.starts==(code==8025||code==8033?1:2),"bad retry count "+code);
     d.shutdown();
   }
   Device guest=new Device(1);guest.radio.failStarts=3;guest.radio.failureCode=13;
   check("nearby-scan:13".equals(guest.open().optString("error"))&&guest.radio.starts==2,"scan limit");
   guest.shutdown();
   System.out.println("Startup retries, permanent failures and status codes passed");
 }
 public static void main(String[] args){
  radioStartup();
  for(int n:new int[]{2,4,8})run(n,true);
  simultaneous();
  cancelQueued();
  expirationAndLeave();
 }
}
