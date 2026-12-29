package app.larch.gym;

import android.Manifest;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {
    private static final int REQ_RECORD_AUDIO = 4102;
    private PermissionRequest pendingWebAudioRequest;

    private final class SystemBarBridge {
        @JavascriptInterface
        public void setDarkMode(final boolean isDark) {
            runOnUiThread(() -> applySystemBars(isDark));
        }
    }

    private void applySystemBars(boolean isDark) {
        int statusColor = Color.parseColor(isDark ? "#000000" : "#FCFAF6");
        int navColor = Color.parseColor(isDark ? "#0A0A0A" : "#FFFFFF");
        getWindow().setStatusBarColor(statusColor);
        getWindow().setNavigationBarColor(navColor);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setNavigationBarContrastEnforced(false);
        }
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Seamless warm daylight status & gesture navigation bars matching Golden Larch
        applySystemBars(false);

        // Native WebView bridges scoped strictly to local Capacitor origin
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new SystemBarBridge(), "LarchNativeSystemBars");
            getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    if (request == null || request.getOrigin() == null) {
                        return;
                    }
                    Uri origin = request.getOrigin();
                    String originHost = origin.getHost();
                    boolean isLocalAppOrigin =
                        "https".equalsIgnoreCase(origin.getScheme()) &&
                        "localhost".equalsIgnoreCase(originHost) &&
                        origin.getPort() == -1;
                    if (!isLocalAppOrigin) {
                        request.deny();
                        return;
                    }

                    boolean wantsAudio = false;
                    for (String res : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                            wantsAudio = true;
                            break;
                        }
                    }

                    if (!wantsAudio) {
                        request.deny();
                        return;
                    }

                    runOnUiThread(() -> {
                        if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                            == PackageManager.PERMISSION_GRANTED) {
                            try {
                                request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                            } catch (IllegalStateException ignored) {
                                // Request already canceled by WebView lifecycle
                            }
                        } else {
                            if (pendingWebAudioRequest != null) {
                                try {
                                    pendingWebAudioRequest.deny();
                                } catch (IllegalStateException ignored) {
                                    // Previous request already closed
                                }
                            }
                            pendingWebAudioRequest = request;
                            ActivityCompat.requestPermissions(
                                MainActivity.this,
                                new String[] { Manifest.permission.RECORD_AUDIO },
                                REQ_RECORD_AUDIO
                            );
                        }
                    });
                }

                @Override
                public void onPermissionRequestCanceled(final PermissionRequest request) {
                    runOnUiThread(() -> {
                        if (pendingWebAudioRequest == request) {
                            pendingWebAudioRequest = null;
                        }
                    });
                    super.onPermissionRequestCanceled(request);
                }
            });
        }

        // Hardware back-button bridge: close open modal -> return to You tab -> minimize cleanly
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView == null) {
                    moveTaskToBack(true);
                    return;
                }
                webView.evaluateJavascript(
                    "(function(){window.__larchBackHandled=false;window.dispatchEvent(new CustomEvent('larch:android-back'));return !!window.__larchBackHandled;})()",
                    value -> {
                        if (!"true".equals(value)) {
                            moveTaskToBack(true);
                        }
                    }
                );
            }
        });
    }

    @Override
    public void onDestroy() {
        if (pendingWebAudioRequest != null) {
            try {
                pendingWebAudioRequest.deny();
            } catch (IllegalStateException ignored) {
                // Request already closed by WebView lifecycle
            }
            pendingWebAudioRequest = null;
        }
        super.onDestroy();
    }

    @Override
    public void onRequestPermissionsResult(
        int requestCode,
        @NonNull String[] permissions,
        @NonNull int[] grantResults
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_RECORD_AUDIO && pendingWebAudioRequest != null) {
            PermissionRequest req = pendingWebAudioRequest;
            pendingWebAudioRequest = null;
            try {
                if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                    req.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                } else {
                    req.deny();
                }
            } catch (IllegalStateException ignored) {
                // WebView already canceled this permission request
            }
        }
    }
}
