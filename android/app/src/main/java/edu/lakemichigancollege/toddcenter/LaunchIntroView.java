package edu.lakemichigancollege.toddcenter;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.view.View;
import android.view.animation.LinearInterpolator;

/**
 * The Android-only One LMC launch introduction. A single revolution of the
 * blue swirls surrounds the stationary red-and-white wave mark, followed by the
 * original One LMC wordmark. At rest the supplied brand artwork is unchanged.
 */
final class LaunchIntroView extends View {
    private static final long DURATION_MS = 2000;
    private static final float REVOLUTION_END_MS = 1120;
    private static final float WORDMARK_END_MS = 1470;
    private static final float FADE_OUT_START_MS = 1750;

    // Coordinates in the supplied 280 x 444 transparent WebP. Retain the
    // original proportions/placement of the emblem and the stacked wordmark.
    private static final int EMBLEM_BOTTOM = 274;
    private static final float PIVOT_X = 140f;
    private static final float PIVOT_Y = 146f;
    private static final Rect WAVE = new Rect(115, 116, 165, 176);
    private static final float ART_CENTER_X = 141f;
    private static final float ART_CENTER_Y = 215.5f;
    private static final float ART_WIDTH = 242f;
    private static final float ART_HEIGHT = 383f;

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final Bitmap original;
    private final Bitmap emblem;
    private final Bitmap orbit;
    private final Bitmap wave;
    private final Bitmap wordmark;
    private final Runnable onFinish;
    private final float density;
    private final ValueAnimator clock = ValueAnimator.ofFloat(0f, DURATION_MS);
    private float time;
    private boolean started;
    private boolean finished;

    LaunchIntroView(Context context, Runnable onFinish) {
        super(context);
        this.onFinish = onFinish;
        density = getResources().getDisplayMetrics().density;

        // drawable-nodpi preserves pixel coordinates for the layer crops.
        original = BitmapFactory.decodeResource(getResources(), R.drawable.one_lmc_launch);
        original.setDensity(Bitmap.DENSITY_NONE);
        emblem = Bitmap.createBitmap(original, 0, 0, original.getWidth(), EMBLEM_BOTTOM);
        wave = Bitmap.createBitmap(original, WAVE.left, WAVE.top, WAVE.width(), WAVE.height());
        wordmark = Bitmap.createBitmap(original, 0, EMBLEM_BOTTOM,
                original.getWidth(), original.getHeight() - EMBLEM_BOTTOM);

        // Make an animation-only layer by replacing the wave with cream sampled
        // from the emblem's surrounding field. The exact wave crop is drawn
        // upright over this layer throughout the revolution. Once settled,
        // the original artwork (not this temporary composite) is displayed.
        orbit = emblem.copy(Bitmap.Config.ARGB_8888, true);
        emblem.setDensity(Bitmap.DENSITY_NONE);
        orbit.setDensity(Bitmap.DENSITY_NONE);
        wave.setDensity(Bitmap.DENSITY_NONE);
        wordmark.setDensity(Bitmap.DENSITY_NONE);
        Canvas orbitCanvas = new Canvas(orbit);
        Paint patch = new Paint();
        patch.setColor(original.getPixel(139, 112));
        orbitCanvas.drawRect(WAVE, patch);

        // Decorative, not a new screen for assistive technology to navigate.
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        setOnClickListener(v -> finish()); // a tap can skip the intro.
        setAlpha(1f);

        clock.setDuration(DURATION_MS);
        clock.setInterpolator(new LinearInterpolator());
        clock.addUpdateListener(animation -> {
            time = (float) animation.getAnimatedValue();
            setAlpha(1f - ease(FADE_OUT_START_MS, DURATION_MS, time));
            invalidate();
        });
        clock.addListener(new AnimatorListenerAdapter() {
            @Override public void onAnimationEnd(Animator animation) {
                finish();
            }
        });
    }

    void start() {
        if (started || finished) return;
        started = true;
        removeCallbacks(fallbackStart);
        if (!ValueAnimator.areAnimatorsEnabled()) {
            finish();
            return;
        }
        clock.start();
    }

    void finish() {
        if (finished) return;
        finished = true;
        removeCallbacks(fallbackStart);
        if (clock.isStarted()) clock.cancel();
        onFinish.run();
    }

    // Defensive fallback: an absent system splash-exit callback must never
    // leave the branded overlay over the app indefinitely.
    private final Runnable fallbackStart = this::start;

    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        postDelayed(fallbackStart, 500);
    }

    @Override protected void onDetachedFromWindow() {
        removeCallbacks(fallbackStart);
        super.onDetachedFromWindow();
    }

    private static float ease(float start, float end, float time) {
        float t = Math.max(0f, Math.min(1f, (time - start) / (end - start)));
        return t * t * (3f - 2f * t);
    }

    private void draw(Canvas canvas, Bitmap bitmap, float left, float top, float opacity) {
        paint.setAlpha(Math.round(255 * opacity));
        // All layers have source density 0, and the canvas handles uniform
        // scaling, avoiding drawable-density scaling or stretched logo art.
        canvas.drawBitmap(bitmap, left, top, paint);
    }

    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        canvas.drawColor(Color.WHITE);

        float width = getWidth(), height = getHeight();
        if (width <= 0 || height <= 0) return;
        // Center the visible artwork rather than its unequal transparent margins;
        // keep ample breathing room on phones, tablets, and short landscapes.
        float scale = Math.min(Math.min(width * .70f / ART_WIDTH,
                height * .76f / ART_HEIGHT), 280 * density / ART_WIDTH);

        canvas.save();
        canvas.translate(width / 2f, height / 2f);
        canvas.scale(scale, scale);
        canvas.translate(-ART_CENTER_X, -ART_CENTER_Y);

        if (time < REVOLUTION_END_MS) {
            canvas.save();
            canvas.rotate(360 * ease(80, REVOLUTION_END_MS, time), PIVOT_X, PIVOT_Y);
            draw(canvas, orbit, 0, 0, ease(0, 210, time));
            canvas.restore();
            draw(canvas, wave, WAVE.left, WAVE.top, ease(0, 100, time));
        } else if (time < WORDMARK_END_MS) {
            draw(canvas, emblem, 0, 0, 1f);
            draw(canvas, wordmark, 0, EMBLEM_BOTTOM,
                    ease(REVOLUTION_END_MS, WORDMARK_END_MS, time));
        } else {
            // Exact supplied brand lockup, with no redrawing or recoloring.
            draw(canvas, original, 0, 0, 1f);
        }
        canvas.restore();
    }
}
