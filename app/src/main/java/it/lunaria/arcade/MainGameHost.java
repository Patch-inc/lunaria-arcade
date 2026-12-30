package it.lunaria.arcade;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.util.Collections;

public class MainGameHost extends Activity {
    private static final int PICK_CARD_TEXT = 7820;
    private ValueCallback<Uri[]> chooseText;
    private FrameLayout frame;
    private WebView web;
    private boolean backPending;
    private long lastHaptic;
    private CardLanServer cardRooms;
    private NearbyBridge nearby;
    private boolean wifiActive, nearbyActive;
    private java.util.Locale gameLanguage;

    // Apply the language chosen in Lunaria to our own dialogs without
    // changing Android's locale or restarting a running table.
    static android.content.Context dialogContext(Activity owner) {
        if (!(owner instanceof MainGameHost)) return owner;
        java.util.Locale language = ((MainGameHost) owner).gameLanguage;
        if (language == null) return owner;
        android.content.res.Configuration config = new android.content.res.Configuration();
        config.setLocale(language);
        android.view.ContextThemeWrapper themed =
                new android.view.ContextThemeWrapper(owner, R.style.ArcadeTheme);
        themed.applyOverrideConfiguration(config);
        return themed;
    }

    private void updateWakeLock() {
        if (wifiActive || nearbyActive) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        frame = new FrameLayout(this);
        web = new WebView(this);
        frame.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(frame);
        fitSystemBars();
        colorBars(false);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebViewClient(new GameAssets(getAssets()));
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> reply,
                                              FileChooserParams params) {
                String url = view.getUrl();
                if (url == null || !url.startsWith(GameAssets.ENTRY)
                        || params.getMode() != FileChooserParams.MODE_OPEN || chooseText != null)
                    return false;
                boolean plain = false;
                for (String type : params.getAcceptTypes())
                    plain |= type.equals("text/plain") || type.equals(".txt");
                if (!plain) return false;
                chooseText = reply;
                try {
                    Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("text/plain")
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivityForResult(pick, PICK_CARD_TEXT);
                } catch (android.content.ActivityNotFoundException e) {
                    chooseText = null;
                    reply.onReceiveValue(null);
                }
                return true;
            }
        });
        cardRooms = new CardLanServer(getAssets(), hosting -> runOnUiThread(() -> {
            wifiActive = hosting;
            updateWakeLock();
        }));
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public boolean open(String text) {
                Uri target = GuestActivity.invite(text);
                if (target == null) return false;
                runOnUiThread(() -> startActivity(new Intent(MainGameHost.this, GuestActivity.class)
                    .putExtra("invite", target.toString())));
                return true;
            }
            @JavascriptInterface public void share(String text) {
                if (GuestActivity.invite(text) == null) return;
                runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND)
                    .setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)));
            }
        }, "LunariaInvites");
        web.addJavascriptInterface(cardRooms, "LunariaCards");

        // One private slot for the offline board, never exposed in GuestActivity.
        // WebView runs these calls on its bridge thread. Complete the short write
        // before reporting the move, even if Android stops the process immediately.
        SharedPreferences board = getSharedPreferences("backgammon-v1", MODE_PRIVATE);
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public String load() {
                return board.getString("offline", null);
            }

            @JavascriptInterface public boolean store(String text) {
                if (text == null || text.length() > 8192) return false;
                if (!text.isEmpty()) {
                    try {
                        org.json.JSONObject data = new org.json.JSONObject(text);
                        String mode = data.optString("mode");
                        if (!"backgammon".equals(data.optString("game"))
                                || !("local".equals(mode) || "solo".equals(mode))
                                || data.has("room") || data.has("token") || data.has("hostToken"))
                            return false;
                    } catch (org.json.JSONException invalid) {
                        return false;
                    }
                }
                return board.edit().putString("offline", text).commit();
            }
        }, "LunariaBoardSave");

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            nearby = new NearbyBridge(this, active -> {
                nearbyActive = active;
                updateWakeLock();
            });
            WebViewCompat.addWebMessageListener(web, "LunariaNearby",
                    Collections.singleton(GameAssets.ORIGIN), (view, message, origin, mainFrame, reply) -> {
                        if (mainFrame) nearby.request(message.getData(), reply::postMessage);
                    });
            WebViewCompat.addWebMessageListener(web, "LunariaHaptics",
                    Collections.singleton(GameAssets.ORIGIN), (view, message, origin, mainFrame, reply) -> {
                        if (mainFrame && view.hasWindowFocus() && view.isShown()) {
                            haptic(view, message.getData());
                        }
                    });
            WebViewCompat.addWebMessageListener(web, "LunariaLanguage",
                    Collections.singleton(GameAssets.ORIGIN), (view, message, origin, mainFrame, reply) -> {
                        String code = message.getData();
                        if (mainFrame && code != null && code.matches("[a-z]{2}"))
                            gameLanguage = java.util.Locale.forLanguageTag(code);
                    });
            WebViewCompat.addWebMessageListener(web, "LunariaBars",
                    Collections.singleton(GameAssets.ORIGIN), (view, message, origin, mainFrame, reply) -> {
                        if (!mainFrame) return;
                        String mode = message.getData();
                        if ("day".equals(mode) || "night".equals(mode)) colorBars("day".equals(mode));
                    });
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::backInGame);
        }
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null)
            web.loadUrl(GameAssets.ENTRY);
    }

    // The local page can request a semantic action, never an arbitrary
    // vibration pattern. View respects the system's touch feedback setting.
    private void haptic(View view, String kind) {
        long now = android.os.SystemClock.elapsedRealtime();
        if (kind == null || now - lastHaptic < 70) return;
        int feedback;
        switch (kind) {
            case "tick": feedback = HapticFeedbackConstants.CLOCK_TICK; break;
            case "key": feedback = HapticFeedbackConstants.KEYBOARD_TAP; break;
            case "place": feedback = HapticFeedbackConstants.CONTEXT_CLICK; break;
            case "confirm": feedback = Build.VERSION.SDK_INT >= 30
                    ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.CONTEXT_CLICK; break;
            case "reject": feedback = Build.VERSION.SDK_INT >= 30
                    ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.VIRTUAL_KEY; break;
            default: return;
        }
        lastHaptic = now;
        view.performHapticFeedback(feedback);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_CARD_TEXT || chooseText == null) return;
        ValueCallback<Uri[]> callback = chooseText;
        chooseText = null;
        Uri uri = resultCode == RESULT_OK && data != null ? data.getData() : null;
        boolean allowed = uri != null && "content".equals(uri.getScheme())
                && web.getUrl() != null && web.getUrl().startsWith(GameAssets.ENTRY);
        callback.onReceiveValue(allowed ? new Uri[]{uri} : null);
    }

    private void fitSystemBars() {
        Window window = getWindow();
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false);
        } else {
            window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        if (Build.VERSION.SDK_INT >= 29) {
            window.setNavigationBarContrastEnforced(false);
            window.setStatusBarContrastEnforced(false);
        }
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
    }

    private void colorBars(boolean day) {
        int color = getColor(day ? R.color.lunaria_day : R.color.lunaria_night);
        frame.setBackgroundColor(color);
        web.setBackgroundColor(color);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                bars.setSystemBarsAppearance(day ? mask : 0, mask);
            }
        } else {
            View decor = getWindow().getDecorView();
            int mask = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            int flags = decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(day ? flags | mask : flags & ~mask);
        }
    }

    // Legacy fallback through Android 12L. API 33+ registers the native
    // OnBackInvokedDispatcher above, including the predictive back gesture.
    @android.annotation.SuppressLint("GestureBackNavigation")
    @Override
    public void onBackPressed() {
        backInGame();
    }

    private void backInGame() {
        if (backPending || isFinishing()) return;
        backPending = true;
        web.evaluateJavascript("window.lunariaBack ? window.lunariaBack() : 'exit'", result -> {
            backPending = false;
            if (isFinishing() || isDestroyed() || "\"handled\"".equals(result)) return;
            if ("\"navigate\"".equals(result)) {
                if (web.canGoBack()) web.goBack();
                else web.loadUrl(GameAssets.ENTRY + "#home");
                return;
            }
            finish();
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        if (nearby != null) nearby.onResume();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        if (nearby != null) nearby.onRequestPermissionsResult(code, names, results);
    }

    @Override
    protected void onDestroy() {
        if (nearby != null) {
            nearby.destroy();
            if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
                WebViewCompat.removeWebMessageListener(web, "LunariaNearby");
                WebViewCompat.removeWebMessageListener(web, "LunariaLanguage");
                WebViewCompat.removeWebMessageListener(web, "LunariaBars");
                WebViewCompat.removeWebMessageListener(web, "LunariaHaptics");
            }
        }
        if (chooseText != null) {
            chooseText.onReceiveValue(null);
            chooseText = null;
        }
        cardRooms.shutdown();
        web.removeJavascriptInterface("LunariaInvites");
        web.removeJavascriptInterface("LunariaCards");
        frame.removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
