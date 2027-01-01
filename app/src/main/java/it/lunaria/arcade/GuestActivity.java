package it.lunaria.arcade;

import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;

/** Guest browser for a single local invitation. No Android bridge or file access. */
public final class GuestActivity extends Activity {
    private WebView guest;
    private boolean groupInvite, backPending;
    static Uri invite(String text) {
        if (text == null || text.length() > 350) return null;
        Uri u = Uri.parse(text.trim());
        String host = u.getHost(), fragment = u.getFragment();
        if (!"http".equals(u.getScheme()) || host == null || u.getUserInfo() != null ||
            u.getPort() < 1 || u.getPort() > 65535 || !"/".equals(u.getPath()) || u.getQuery() != null ||
            fragment == null || !fragment.matches("(pool|poker|blackjack|backgammon|briscola|scopa|scopone|tressette|sette|battleship|chess|burraco|giri|canasta|mahjong|italianpoker|ramino|scala40|machiavelli|four|tris|megatris|cah|uno|lounge)/join/[A-Za-z0-9_-]{16,96}")) return null;
        String[] parts = host.split("\\.", -1);
        if (parts.length != 4) return null;
        int[] ip = new int[4];
        for (int i=0; i<4; i++) {
            if (!parts[i].matches("0|[1-9][0-9]{0,2}")) return null;
            ip[i] = Integer.parseInt(parts[i]); if (ip[i]>255) return null;
        }
        boolean local = ip[0]==10 || ip[0]==192 && ip[1]==168 ||
            ip[0]==172 && ip[1]>=16 && ip[1]<=31 || ip[0]==169 && ip[1]==254;
        return local ? u : null;
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        final Uri target = invite(getIntent().getStringExtra("invite"));
        if (target == null) { finish(); return; }
        groupInvite = target.getFragment().startsWith("lounge/join/");
        if (groupInvite && android.os.Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::backInGroup);
        }
        guest = new WebView(this);
        guest.getSettings().setJavaScriptEnabled(true);
        guest.getSettings().setDomStorageEnabled(true);
        guest.getSettings().setAllowFileAccess(false);
        guest.getSettings().setAllowContentAccess(false);
        guest.getSettings().setGeolocationEnabled(false);
        guest.getSettings().setSupportMultipleWindows(false);
        guest.setWebViewClient(new WebViewClient() {
            private boolean same(Uri u) {
                return target.getScheme().equals(u.getScheme()) && target.getAuthority().equals(u.getAuthority());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
                return !same(request.getUrl()) || !"/".equals(request.getUrl().getPath());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest request) {
                Uri u=request.getUrl();
                if (same(u) && ("/".equals(u.getPath()) || "/cards-api".equals(u.getPath()))) return null;
                if ("blob".equals(u.getScheme())) return null;
                return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
            }
        });
        setContentView(guest);
        if (state==null || guest.restoreState(state)==null) guest.loadUrl(target.toString());
    }
    // The guest page controls only its own navigation. No native object is exposed.
    // Legacy devices through Android 12L dispatch KEYCODE_BACK here. For 13+
    // group invites register the platform gesture callback in onCreate above.
    @android.annotation.SuppressLint("GestureBackNavigation")
    @Override @SuppressWarnings("deprecation") public void onBackPressed() {
        if (groupInvite) backInGroup();
        else super.onBackPressed();
    }
    private void backInGroup() {
        if (backPending || isFinishing() || guest == null) return;
        backPending = true;
        guest.evaluateJavascript("window.lunariaGroupBack?.() === true", result -> {
            backPending = false;
            if (!isFinishing() && !isDestroyed() && !"true".equals(result)) finish();
        });
    }
    @Override public void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); guest.saveState(out); }
    @Override public void onDestroy() { if (guest!=null) guest.destroy(); super.onDestroy(); }
}
