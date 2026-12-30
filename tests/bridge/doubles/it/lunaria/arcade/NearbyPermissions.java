package it.lunaria.arcade;
import android.app.Activity;
import java.util.function.Consumer;
class NearbyPermissions {
 Activity a; NearbyPermissions(Activity a){this.a=a;}
 void ensure(Consumer<String> done){done.accept(a.granted?null:"nearby-permission");}
 void onRequestPermissionsResult(int code,String[] names,int[] results){}
 void onResume(){}
 void cancel(){}
 void destroy(){}
}
