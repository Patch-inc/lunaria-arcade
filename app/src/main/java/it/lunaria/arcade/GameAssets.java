package it.lunaria.arcade;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.Locale;
import java.util.Map;

/** A local HTTPS origin keeps modules, workers, WebRTC and DOM storage available offline. */
final class GameAssets extends WebViewClient {
    static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    static final String ORIGIN = "https://" + HOST;
    private static final String PREFIX = "/assets/www/";
    static final String ENTRY = ORIGIN + PREFIX + "index.html";
    private static final Map<String, String> HEADERS =
            Collections.singletonMap("Cache-Control", "no-store");
    private final WebViewAssetLoader loader;

    GameAssets(AssetManager assets) {
        loader = new WebViewAssetLoader.Builder()
                .addPathHandler(PREFIX, path -> open(assets, path))
                .build();
    }

    private static boolean local(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost())
                && uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443);
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        Uri url = request.getUrl();
        return !local(url) || !(PREFIX + "index.html").equals(url.getPath());
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        if (!local(request.getUrl())) return empty(403, "Forbidden");
        if (!"GET".equals(request.getMethod()) && !"HEAD".equals(request.getMethod()))
            return empty(405, "Method Not Allowed");

        WebResourceResponse response = loader.shouldInterceptRequest(request.getUrl());
        if (response == null) return empty(404, "Not Found");
        if ("HEAD".equals(request.getMethod())) {
            try { response.getData().close(); } catch (IOException ignored) { }
            response.setData(new ByteArrayInputStream(new byte[0]));
        }
        return response;
    }

    private static WebResourceResponse open(AssetManager assets, String path) {
        for (String part : path.split("/", -1)) {
            if (part.isEmpty() || part.equals(".") || part.equals("..")
                    || part.indexOf('\\') >= 0 || part.indexOf(0) >= 0)
                return empty(404, "Not Found");
        }
        try {
            InputStream stream = assets.open("www/" + path, AssetManager.ACCESS_STREAMING);
            String mime = mimeType(path);
            String encoding = mime.startsWith("text/") || mime.endsWith("json")
                    || mime.equals("image/svg+xml") ? "UTF-8" : null;
            return new WebResourceResponse(mime, encoding, 200, "OK", HEADERS, stream);
        } catch (IOException missing) {
            return empty(404, "Not Found");
        }
    }

    // In particular, Android's default MIME map varies across releases for .mjs workers.
    static String mimeType(String path) {
        String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "html": return "text/html";
            case "mjs":
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "webp": return "image/webp";
            case "png": return "image/png";
            case "jpg":
            case "jpeg": return "image/jpeg";
            case "svg": return "image/svg+xml";
            case "woff2": return "font/woff2";
            case "wav": return "audio/wav";
            case "mp3": return "audio/mpeg";
            case "wasm": return "application/wasm";
            case "txt": return "text/plain";
            default: return "application/octet-stream";
        }
    }

    private static WebResourceResponse empty(int status, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", status, reason, HEADERS,
                new ByteArrayInputStream(new byte[0]));
    }
}
