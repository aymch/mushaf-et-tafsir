package com.mushaftafsir.app;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import org.brotli.dec.BrotliInputStream;

/**
 * Some files of the page are packed tighter in the app, to make it smaller (scripts/pack.mjs): each one is unpacked here
 * as the page reads it. Everything else is answered by Capacitor, as before.
 */
public class PackedFiles extends BridgeWebViewClient {

    private final AssetManager assets;

    public PackedFiles(Bridge bridge, AssetManager assets) {
        super(bridge);
        this.assets = assets;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        WebResourceResponse unpacked = open(request.getUrl());
        return unpacked != null ? unpacked : super.shouldInterceptRequest(view, request);
    }

    private WebResourceResponse open(Uri url) {
        String path = url.getPath(), type = path == null || !"localhost".equals(url.getHost()) ? null : typeOf(path);
        if (type == null) return null;
        InputStream file = null;
        try {
            file = assets.open("public" + path + ".br");
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache"); // as Capacitor does for the files of the app
            return new WebResourceResponse(type, null, 200, "OK", headers, new BrotliInputStream(file, 16384));
        } catch (IOException e) { // not one of the packed files
            if (file != null) {
                try {
                    file.close();
                } catch (IOException ignored) {}
            }
            return null;
        }
    }

    private static String typeOf(String path) {
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".js")) return "application/javascript";
        return path.endsWith(".wasm") ? "application/wasm" : null;
    }
}
