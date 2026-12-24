package edu.lakemichigancollege.toddcenter;

import android.animation.ValueAnimator;
import android.graphics.RectF;
import android.os.Bundle;
import android.view.ViewGroup;
import android.view.accessibility.AccessibilityManager;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    // The app-web layer (app.js) defines these; the board and browsers never do.
    private static final String ASK_EMBLEM =
            "(window.appEmblemTarget ? window.appEmblemTarget() : null)";
    private static final String EMBLEM_LANDED =
            "window.appEmblemLanded && window.appEmblemLanded()";
    // After landing, the page shows its own emblem underneath before the
    // overlay (now only the emblem, in the same place) is taken away.
    private static final long HANDOVER_MS = 90;

    private LaunchIntroView intro;
    private boolean previousLightStatus;
    private boolean previousLightNavigation;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        registerPlugin(LmcActionsPlugin.class);   // must come before the bridge starts
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        AccessibilityManager accessibility = getSystemService(AccessibilityManager.class);
        // No replay on Activity restoration or warm resume. Respect disabled
        // system animations (including battery saver) and screen-reader users.
        if (savedInstanceState != null || getBridge() == null || !ValueAnimator.areAnimatorsEnabled()
                || (accessibility != null && accessibility.isTouchExplorationEnabled())) {
            return;
        }

        intro = new LaunchIntroView(this, this::findEmblem, this::removeIntro);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        previousLightStatus = bars.isAppearanceLightStatusBars();
        previousLightNavigation = bars.isAppearanceLightNavigationBars();
        bars.setAppearanceLightStatusBars(true);
        bars.setAppearanceLightNavigationBars(true);

        // Capacitor has already started loading the home page. The overlay
        // animates while it loads and never asks it (or the network) to wait.
        addContentView(intro, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        splash.setOnExitAnimationListener(provider -> {
            provider.remove();
            if (intro != null) intro.start();
        });
    }

    /**
     * Where the title bar's One LMC emblem is, in the intro's coordinates. Asking
     * also hides the page's emblem until the flying one lands on it.
     */
    private void findEmblem(LaunchIntroView.TargetCallback callback) {
        WebView web = getBridge() == null ? null : getBridge().getWebView();
        LaunchIntroView currentIntro = intro;
        if (web == null || currentIntro == null) {
            callback.onTarget(null);
            return;
        }
        web.evaluateJavascript(ASK_EMBLEM, json -> {
            RectF target = null;
            try {
                if (json != null && json.startsWith("{")) {
                    JSONObject box = new JSONObject(json);
                    double viewportWidth = box.getDouble("vw");
                    if (viewportWidth > 0 && web.getWidth() > 0) {
                        // CSS pixels to screen pixels, then from the WebView to the intro.
                        float scale = (float) (web.getWidth() / viewportWidth);
                        int[] webAt = new int[2], introAt = new int[2];
                        web.getLocationInWindow(webAt);
                        currentIntro.getLocationInWindow(introAt);
                        float left = webAt[0] - introAt[0] + (float) box.getDouble("x") * scale;
                        float top = webAt[1] - introAt[1] + (float) box.getDouble("y") * scale;
                        target = new RectF(left, top,
                                left + (float) box.getDouble("w") * scale,
                                top + (float) box.getDouble("h") * scale);
                    }
                }
            } catch (Exception ignored) {
                target = null;   // fall back to fading out
            }
            callback.onTarget(target);
        });
    }

    private void removeIntro() {
        if (intro == null) return;
        LaunchIntroView currentIntro = intro;
        intro = null;
        // Always show the page's emblem again, whether the intro landed, faded or was skipped.
        WebView web = getBridge() == null ? null : getBridge().getWebView();
        if (web != null) web.evaluateJavascript(EMBLEM_LANDED, null);
        Runnable remove = () -> {
            if (currentIntro.getParent() instanceof ViewGroup) {
                ((ViewGroup) currentIntro.getParent()).removeView(currentIntro);
            }
        };
        if (currentIntro.landed() && !isFinishing()) currentIntro.postDelayed(remove, HANDOVER_MS);
        else remove.run();
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(previousLightStatus);
        bars.setAppearanceLightNavigationBars(previousLightNavigation);
    }

    @Override
    public void onPause() {
        // Returning from a permission dialog, another app, or the launcher
        // should go straight to the original screen, not repeat the intro.
        if (intro != null) intro.finish();
        super.onPause();
    }

    @Override
    public void onDestroy() {
        if (intro != null) intro.finish();
        super.onDestroy();
    }
}
