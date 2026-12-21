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
import android.graphics.RectF;
import android.view.View;
import android.view.animation.LinearInterpolator;

/**
 * The Android-only One LMC launch introduction. A single revolution of the
 * blue swirls surrounds the stationary red-and-white wave mark, followed by the
 * original One LMC wordmark. At rest the supplied brand artwork is unchanged.
 *
 * Then the emblem flies to the left of the app's title bar while the white
 * background dissolves into the app, and lands exactly on the page's own copy
 * of the emblem (app-web/one-lmc-emblem.webp, the same crop as EMBLEM_BOX).
 * The page says where that is through {@link TargetSource}. If it can't say
 * in time (the page is still loading), the intro fades out as it used to.
 */
final class LaunchIntroView extends View {
    /** Finds where the title-bar emblem is, in this view's coordinates. */
    interface TargetSource {
        /** Calls back on the main thread with the emblem's box, or null if it isn't there yet. */
        void request(TargetCallback callback);
    }

    interface TargetCallback {
        void onTarget(RectF target);
    }

    private static final float REVOLUTION_END_MS = 1120;
    private static final float WORDMARK_END_MS = 1470;
    private static final float ASK_TARGET_MS = 1150;    // while the wordmark appears
    private static final float FLY_EARLIEST_MS = 1750;  // after a short hold on the full lockup
    private static final float FLY_LATEST_MS = 2600;    // no target by now: fade out instead
    private static final float FLY_MS = 720;
    private static final float FADE_MS = 250;
    private static final long CLOCK_MS = (long) (FLY_LATEST_MS + FLY_MS + 200);
    private static final long RETRY_MS = 120;

    // Coordinates in the supplied 280 x 444 transparent WebP. Retain the
    // original proportions/placement of the emblem and the stacked wordmark.
    private static final int EMBLEM_BOTTOM = 274;
    private static final float PIVOT_X = 140f;
    private static final float PIVOT_Y = 146f;
    private static final Rect WAVE = new Rect(115, 116, 165, 176);
    // The emblem's visible circle: the exact crop the app's title bar shows.
    private static final Rect EMBLEM_BOX = new Rect(20, 24, 262, 267);
    private static final float ART_CENTER_X = 141f;
    private static final float ART_CENTER_Y = 215.5f;
    private static final float ART_WIDTH = 242f;
    private static final float ART_HEIGHT = 383f;

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final Bitmap original;
    private final Bitmap emblem;
    private final Bitmap emblemBox;
    private final Bitmap orbit;
    private final Bitmap wave;
    private final Bitmap wordmark;
    private final Runnable onFinish;
    private final TargetSource targetSource;
    private final float density;
    private final ValueAnimator clock = ValueAnimator.ofFloat(0f, CLOCK_MS);
    private final RectF flying = new RectF();
    private float time;
    private boolean started;
    private boolean finished;
    private boolean asked;
    private boolean landed;
    private RectF target;
    private float flyStart = -1;
    private float fadeStart = -1;

    LaunchIntroView(Context context, TargetSource targetSource, Runnable onFinish) {
        super(context);
        this.targetSource = targetSource;
        this.onFinish = onFinish;
        density = getResources().getDisplayMetrics().density;

        // drawable-nodpi preserves pixel coordinates for the layer crops.
        original = BitmapFactory.decodeResource(getResources(), R.drawable.one_lmc_launch);
        original.setDensity(Bitmap.DENSITY_NONE);
        emblem = Bitmap.createBitmap(original, 0, 0, original.getWidth(), EMBLEM_BOTTOM);
        emblemBox = Bitmap.createBitmap(original, EMBLEM_BOX.left, EMBLEM_BOX.top,
                EMBLEM_BOX.width(), EMBLEM_BOX.height());
        wave = Bitmap.createBitmap(original, WAVE.left, WAVE.top, WAVE.width(), WAVE.height());
        wordmark = Bitmap.createBitmap(original, 0, EMBLEM_BOTTOM,
                original.getWidth(), original.getHeight() - EMBLEM_BOTTOM);

        // Make an animation-only layer by replacing the wave with cream sampled
        // from the emblem's surrounding field. The exact wave crop is drawn
        // upright over this layer throughout the revolution. Once settled,
        // the original artwork (not this temporary composite) is displayed.
        orbit = emblem.copy(Bitmap.Config.ARGB_8888, true);
        emblem.setDensity(Bitmap.DENSITY_NONE);
        emblemBox.setDensity(Bitmap.DENSITY_NONE);
        emblemBox.setHasMipMap(true);   // stays smooth as it shrinks into the title bar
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

        clock.setDuration(CLOCK_MS);
        clock.setInterpolator(new LinearInterpolator());
        clock.addUpdateListener(animation -> tick((float) animation.getAnimatedValue()));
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
        removeCallbacks(askTarget);
        if (clock.isStarted()) clock.cancel();
        onFinish.run();
    }

    /** True when the emblem flew all the way and now sits exactly on the page's copy. */
    boolean landed() {
        return landed;
    }

    private void tick(float now) {
        time = now;
        if (!asked && time >= ASK_TARGET_MS) {
            asked = true;
            askTarget.run();
        }
        if (flyStart < 0 && fadeStart < 0 && time >= FLY_EARLIEST_MS) {
            if (target != null) flyStart = time;
            else if (time >= FLY_LATEST_MS) fadeStart = time;
        }
        if (fadeStart >= 0) {
            setAlpha(1f - ease(fadeStart, fadeStart + FADE_MS, time));
            if (time >= fadeStart + FADE_MS) {
                finish();
                return;
            }
        }
        if (flyStart >= 0 && time >= flyStart + FLY_MS) {
            landed = true;
            invalidate();
            finish();
            return;
        }
        invalidate();
    }

    // Ask the page where the title-bar emblem is; it may still be loading, so retry.
    private final Runnable askTarget = new Runnable() {
        @Override public void run() {
            if (finished || flyStart >= 0 || fadeStart >= 0) return;
            targetSource.request(rect -> {
                if (finished || flyStart >= 0 || fadeStart >= 0) return;
                if (rect != null && rect.width() > 1 && rect.height() > 1) target = rect;
                else postDelayed(askTarget, RETRY_MS);
            });
        }
    };

    // Defensive fallback: an absent system splash-exit callback must never
    // leave the branded overlay over the app indefinitely.
    private final Runnable fallbackStart = this::start;

    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        postDelayed(fallbackStart, 500);
    }

    @Override protected void onDetachedFromWindow() {
        removeCallbacks(fallbackStart);
        removeCallbacks(askTarget);
        super.onDetachedFromWindow();
    }

    private static float ease(float start, float end, float time) {
        float t = Math.max(0f, Math.min(1f, (time - start) / (end - start)));
        return t * t * (3f - 2f * t);
    }

    // Slow start, long gentle arrival: the emblem glides into place.
    private static float glide(float start, float end, float time) {
        float t = Math.max(0f, Math.min(1f, (time - start) / (end - start)));
        return t < .5f ? 4f * t * t * t : 1f - (float) Math.pow(-2f * t + 2f, 3) / 2f;
    }

    private static float lerp(float a, float b, float t) {
        return a + (b - a) * t;
    }

    private void draw(Canvas canvas, Bitmap bitmap, float left, float top, float opacity) {
        paint.setAlpha(Math.round(255 * opacity));
        // All layers have source density 0, and the canvas handles uniform
        // scaling, avoiding drawable-density scaling or stretched logo art.
        canvas.drawBitmap(bitmap, left, top, paint);
    }

    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float width = getWidth(), height = getHeight();
        boolean flyingNow = flyStart >= 0;
        if (!flyingNow) {
            canvas.drawColor(Color.WHITE);
        } else {
            float white = 1f - ease(flyStart + 80, flyStart + FLY_MS * .8f, time);
            canvas.drawColor(Color.argb(Math.round(255 * white), 255, 255, 255));
        }
        if (width <= 0 || height <= 0) return;
        // Center the visible artwork rather than its unequal transparent margins;
        // keep ample breathing room on phones, tablets, and short landscapes.
        float scale = Math.min(Math.min(width * .70f / ART_WIDTH,
                height * .76f / ART_HEIGHT), 280 * density / ART_WIDTH);
        float originX = width / 2f - ART_CENTER_X * scale;
        float originY = height / 2f - ART_CENTER_Y * scale;

        if (flyingNow) {
            // The wordmark fades where it stands; the emblem leaves for the title bar.
            float wordmarkOpacity = 1f - ease(flyStart, flyStart + 220, time);
            if (wordmarkOpacity > 0f) {
                canvas.save();
                canvas.translate(originX, originY);
                canvas.scale(scale, scale);
                draw(canvas, wordmark, 0, EMBLEM_BOTTOM, wordmarkOpacity);
                canvas.restore();
            }
            float p = glide(flyStart, flyStart + FLY_MS, time);
            flying.set(
                    lerp(originX + EMBLEM_BOX.left * scale, target.left, p),
                    lerp(originY + EMBLEM_BOX.top * scale, target.top, p),
                    lerp(originX + EMBLEM_BOX.right * scale, target.right, p),
                    lerp(originY + EMBLEM_BOX.bottom * scale, target.bottom, p));
            paint.setAlpha(255);
            canvas.drawBitmap(emblemBox, null, flying, paint);
            return;
        }

        canvas.save();
        canvas.translate(originX, originY);
        canvas.scale(scale, scale);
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
