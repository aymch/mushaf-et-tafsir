package com.mushaftafsir.app;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private boolean pageShown = false;
    private GeolocationPermissions.Callback placeAsked = null;
    private String placeOrigin = null;
    private final ActivityResultLauncher<String> askPlace = registerForActivityResult(
        new ActivityResultContracts.RequestPermission(),
        granted -> {
            if (placeAsked != null) placeAsked.invoke(placeOrigin, granted, false);
            placeAsked = null;
        }
    );

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The opening screen stays until the page, which starts with the same drawing, is there: no white in between.
        SplashScreen.installSplashScreen(this).setKeepOnScreenCondition(() -> !pageShown);
        registerPlugin(PlaybackPlugin.class);
        super.onCreate(savedInstanceState);
        if (bridge == null) {
            pageShown = true; // no WebView on this phone: its message must be seen
        } else {
            // Capacitor asks for the precise position too, and before Android 12 it takes its absence for a refusal:
            // only the approximate one is asked for here.
            bridge.getWebView().setWebChromeClient(new BridgeWebChromeClient(bridge) {
                @Override
                public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                    String approximate = Manifest.permission.ACCESS_COARSE_LOCATION;
                    if (ContextCompat.checkSelfPermission(MainActivity.this, approximate) == PackageManager.PERMISSION_GRANTED) {
                        callback.invoke(origin, true, false);
                        return;
                    }
                    placeAsked = callback;
                    placeOrigin = origin;
                    askPlace.launch(approximate);
                }
            });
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
