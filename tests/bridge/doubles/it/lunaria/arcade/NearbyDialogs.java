package it.lunaria.arcade;
import android.app.Activity;
import java.util.function.Consumer;
class NearbyDialogs {
 Activity a; Consumer<String> choose;
 NearbyDialogs(Activity a){this.a=a;}
 void scan(Consumer<String> choice,Runnable cancel){choose=choice;}
 void found(String endpoint,String room){if(room!=null&&choose!=null)choose.accept(endpoint);}
 void waitForHost(String room,Runnable cancel){choose=null;}
 void hidePicker(){choose=null;}
 void clear(){choose=null;dismiss();}
 void dismiss(){a.comparing=false;}
 void confirm(String room,String digits,Consumer<Boolean> decide){
  if(a.comparing)throw new AssertionError("overlapping pairing prompts");
  a.comparing=true; a.comparisons++;
  if(!"1234".equals(digits))throw new AssertionError("bad digits");
  android.os.Handler.after(a.decisionMs,()->decide.accept(a.accept));
 }
}
