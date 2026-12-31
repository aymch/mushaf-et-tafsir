package com.mushaftafsir.app;

import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private boolean pageShown = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The opening screen stays until the page, which starts with the same drawing, is there: no white in between.
        SplashScreen.installSplashScreen(this).setKeepOnScreenCondition(() -> !pageShown);
        registerPlugin(PlaybackPlugin.class);
        registerPlugin(PlacePlugin.class);
        registerPlugin(AdhanPlugin.class);
        registerPlugin(CompassPlugin.class);
        super.onCreate(savedInstanceState);
        if (bridge == null) {
            pageShown = true; // no WebView on this phone: its message must be seen
        } else {
            bridge.setWebViewClient(new PackedFiles(bridge, getAssets())); // before the page asks for its first file
            bridge.addWebViewListener(new WebViewListener() {
                @Override
                public void onPageCommitVisible(WebView view, String url) {
                    pageShown = true;
                }

                @Override
                public void onPageLoaded(WebView webView) {
                    pageShown = true;
                }
            });
            new Handler(Looper.getMainLooper()).postDelayed(() -> pageShown = true, 3000); // never stuck on it
        }
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
        }
    }
}
