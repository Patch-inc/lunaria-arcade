package it.lunaria.arcade;

import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;

/** Draws through the cutout and passes its shape to the WebView while resizing for the keyboard. */
public final class MainActivity extends MainGameHost implements View.OnApplyWindowInsetsListener {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window window = getWindow();
        WindowManager.LayoutParams attributes = window.getAttributes();
        attributes.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        window.setAttributes(attributes);
        ViewGroup content = findViewById(android.R.id.content);
        View surface = content.getChildAt(0);
        surface.setOnApplyWindowInsetsListener(this);
        enterFullscreen();
        surface.requestApplyInsets();
    }

    @Override
    protected void onResume() {
        super.onResume();
        enterFullscreen();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) enterFullscreen();
    }

    private void enterFullscreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
                return;
            }
        }
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(decor.getSystemUiVisibility()
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public WindowInsets onApplyWindowInsets(View surface, WindowInsets insets) {
        if (Build.VERSION.SDK_INT >= 30) {
            int ime = WindowInsets.Type.ime();
            surface.setPadding(0, 0, 0, insets.getInsets(ime).bottom);
            return new WindowInsets.Builder(insets).setInsets(ime, Insets.NONE).build();
        }
        int keyboard = insets.getSystemWindowInsetBottom();
        if (keyboard <= insets.getStableInsetBottom()) keyboard = 0;
        surface.setPadding(0, 0, 0, keyboard);
        return insets.replaceSystemWindowInsets(0, 0, 0, 0);
    }
}
