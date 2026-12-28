package android.app;
public class Activity {
 public boolean granted=true,accept=true,awake;
 public int comparisons;
 public long decisionMs=1;
 public boolean comparing;
 public boolean isFinishing(){return false;}
 public boolean isDestroyed(){return false;}
 public void runOnUiThread(Runnable r){r.run();}
}
