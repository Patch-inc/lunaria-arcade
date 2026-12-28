package it.lunaria.arcade;
import java.util.Arrays;
import java.util.Set;
import java.util.HashSet;
public final class PermissionMatrix {
 public static void main(String[] args) {
    for (int sdk=28; sdk<=36; sdk++) {
      Set<String> all=new HashSet<>(Arrays.asList(NearbyPermissions.required(sdk)));
      System.out.println("API "+sdk+" "+all);
      assert all.remove("android.permission.ACCESS_COARSE_LOCATION")==(sdk<33);
      assert all.remove("android.permission.ACCESS_FINE_LOCATION")==(sdk>=29 && sdk<33);
      assert all.remove("android.permission.BLUETOOTH_SCAN")==(sdk>=31);
      assert all.remove("android.permission.BLUETOOTH_CONNECT")==(sdk>=31);
      assert all.remove("android.permission.BLUETOOTH_ADVERTISE")==(sdk>=31);
      assert all.remove("android.permission.NEARBY_WIFI_DEVICES")==(sdk>=33);
      assert all.isEmpty();
    }
 }
}
