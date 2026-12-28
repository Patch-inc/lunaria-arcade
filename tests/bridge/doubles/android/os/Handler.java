package android.os;

import java.util.*;
import java.util.function.BooleanSupplier;
public class Handler {
 public static long time=1000, order=0;
 static class Event {
  Handler owner; Runnable task; long at,seq;
  Event(Handler o,Runnable r,long when){owner=o;task=r;at=when;seq=order++;}
 }
 static PriorityQueue<Event> events = new PriorityQueue<>(Comparator.<Event>comparingLong(e->e.at).thenComparingLong(e->e.seq));
 public Handler(Looper loop){}
 public boolean postDelayed(Runnable r,long ms){events.add(new Event(this,r,time+ms));return true;}
 public boolean post(Runnable r){return postDelayed(r,0);}
 public static void after(long ms,Runnable r){events.add(new Event(null,r,time+ms));}
 public void removeCallbacksAndMessages(Object x){events.removeIf(e->e.owner==this);}
 public static void runUntil(long wait,BooleanSupplier condition) {
   long end=time+wait;
   int remaining=100000;
   while(!condition.getAsBoolean()){
     if(--remaining <= 0)throw new AssertionError("event runaway");
     if(events.isEmpty()||events.peek().at>end){time=end;return;}
     Event e=events.poll(); time=e.at;e.task.run();
   }
 }
 public static void advance(long ms){runUntil(ms,()->false);}
}
