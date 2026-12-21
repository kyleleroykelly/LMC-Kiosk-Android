package edu.lakemichigancollege.toddcenter;

import android.animation.ValueAnimator;
import android.os.Bundle;
import android.view.ViewGroup;
import android.view.accessibility.AccessibilityManager;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private LaunchIntroView intro;
    private boolean previousLightStatus;
    private boolean previousLightNavigation;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        AccessibilityManager accessibility = getSystemService(AccessibilityManager.class);
        // No replay on Activity restoration or warm resume. Respect disabled
        // system animations (including battery saver) and screen-reader users.
        if (savedInstanceState != null || getBridge() == null || !ValueAnimator.areAnimatorsEnabled()
                || (accessibility != null && accessibility.isTouchExplorationEnabled())) {
            return;
        }

        intro = new LaunchIntroView(this, this::removeIntro);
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

    private void removeIntro() {
        if (intro == null) return;
        LaunchIntroView currentIntro = intro;
        intro = null;
        if (currentIntro.getParent() instanceof ViewGroup) {
            ((ViewGroup) currentIntro.getParent()).removeView(currentIntro);
        }
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(previousLightStatus);
        bars.setAppearanceLightNavigationBars(previousLightNavigation);
    }

    @Override
    protected void onPause() {
        // Returning from a permission dialog, another app, or the launcher
        // should go straight to the original screen, not repeat the intro.
        if (intro != null) intro.finish();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (intro != null) intro.finish();
        super.onDestroy();
    }
}
