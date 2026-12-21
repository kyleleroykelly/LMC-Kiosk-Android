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
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.graphics.RectF;
import android.view.View;
import android.view.animation.LinearInterpolator;

/**
 * The Android-only launch introduction. The full, unmodified LMC horizontal logo
 * is the hero; the separate route graphic hints at the app's wayfinding purpose.
 * Nothing here depends on the WebView, its upstream files, or a network call.
 */
final class LaunchIntroView extends View {
    private static final int RED = 0xffde1c24;
    private static final int GRAY = 0xff5f6369;
    private static final int LIGHT_GRAY = 0xffc8c9c7;
    private static final long DURATION_MS = 1350;

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final Bitmap logo;
    private final RectF logoBounds = new RectF();
    private final Path route = new Path();
    private final Path routeProgress = new Path();
    private final PathMeasure measure = new PathMeasure();
    private final Path pin = new Path();
    private final Runnable onFinish;
    private final String subtitle;
    private final float density;
    private final float preferredTextSize;
    private final ValueAnimator clock = ValueAnimator.ofFloat(0f, DURATION_MS);
    private float time;
    private boolean started;
    private boolean finished;

    LaunchIntroView(Context context, Runnable onFinish) {
        super(context);
        this.onFinish = onFinish;
        density = getResources().getDisplayMetrics().density;
        preferredTextSize = 17 * getResources().getDisplayMetrics().scaledDensity;
        logo = BitmapFactory.decodeResource(getResources(), R.drawable.lmc_launch_logo);
        subtitle = context.getString(R.string.launch_intro_subtitle);
        paint.setTypeface(getResources().getFont(R.font.open_sans_semibold));
        paint.setTextAlign(Paint.Align.CENTER);

        // Decorative, not a new screen for assistive technology to navigate.
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        setOnClickListener(v -> finish()); // a tap can skip the intro.
        setAlpha(1f);

        clock.setDuration(DURATION_MS);
        clock.setInterpolator(new LinearInterpolator());
        clock.addUpdateListener(animation -> {
            time = (float) animation.getAnimatedValue();
            setAlpha(1f - ease(1110, DURATION_MS, time));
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

    // Defensive fallback: if a device doesn't dispatch the system splash exit,
    // the branded overlay must never remain over the app indefinitely.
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

    private void fill(int color, float opacity) {
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(color);
        paint.setAlpha(Math.round(255 * opacity));
    }

    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        canvas.drawColor(Color.WHITE);

        // Size the complete (unmodified) logo proportionally, with generous
        // clear space around it at both phone and tablet sizes.
        float width = getWidth(), height = getHeight();
        float logoWidth = Math.min(width * .82f, 480 * density);
        if (logoWidth <= 0 || height <= 0) return;
        float logoHeight = logoWidth * logo.getHeight() / logo.getWidth();
        float gap = Math.max(28 * density, logoHeight * .52f);

        paint.setTextSize(preferredTextSize);
        float textWidth = paint.measureText(subtitle);
        if (textWidth > width * .86f) {
            paint.setTextSize(preferredTextSize * width * .86f / textWidth);
        }
        Paint.FontMetrics metrics = paint.getFontMetrics();
        float textHeight = metrics.descent - metrics.ascent;
        float routeGap = 26 * density;
        float routeHeight = 66 * density;
        float groupHeight = logoHeight + gap + textHeight + routeGap + routeHeight;

        // Extremely short multi-window/landscape layouts still fit completely.
        float scale = Math.min(1f, height * .82f / groupHeight);
        canvas.save();
        canvas.translate(width / 2f, height / 2f);
        canvas.scale(scale, scale);
        float top = -groupHeight / 2;

        logoBounds.set(-logoWidth / 2, top, logoWidth / 2, top + logoHeight);
        fill(Color.WHITE, ease(0, 220, time));
        canvas.drawBitmap(logo, null, logoBounds, paint);

        float textTop = top + logoHeight + gap;
        fill(GRAY, ease(100, 360, time));
        canvas.drawText(subtitle, 0, textTop - metrics.ascent, paint);

        float routeTop = textTop + textHeight + routeGap;
        canvas.translate(0, routeTop + routeHeight * .68f);
        canvas.scale(density, density);
        drawWayfinding(canvas);
        canvas.restore();
    }

    private void drawWayfinding(Canvas canvas) {
        // A small, rounded campus-route motif separate from the LMC logo.
        route.reset();
        route.moveTo(-70, 14);
        route.lineTo(-29, 14);
        route.quadTo(-19, 14, -19, 4);
        route.lineTo(-19, -3);
        route.quadTo(-19, -13, -9, -13);
        route.lineTo(62, -13);
        measure.setPath(route, false);

        float visible = ease(185, 390, time);
        fill(LIGHT_GRAY, visible);
        paint.setStrokeWidth(2.5f);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeJoin(Paint.Join.ROUND);
        paint.setStyle(Paint.Style.STROKE);
        canvas.drawPath(route, paint);

        float progress = ease(255, 875, time);
        routeProgress.reset();
        if (progress > 0 && measure.getSegment(0, measure.getLength() * progress, routeProgress, true)) {
            fill(RED, visible);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(3.5f);
            canvas.drawPath(routeProgress, paint);
        }

        fill(Color.WHITE, visible);
        canvas.drawCircle(-70, 14, 5, paint);
        fill(progress > 0 ? RED : LIGHT_GRAY, visible);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(2.5f);
        canvas.drawCircle(-70, 14, 5, paint);

        // A classic destination pin "lands" exactly where the route ends.
        float arrive = ease(750, 970, time);
        if (arrive > 0) {
            canvas.save();
            canvas.translate(62, -13 - (1f - arrive) * 5);
            pin.reset();
            pin.moveTo(0, 0);
            pin.cubicTo(-3, -5, -12, -13, -12, -21);
            pin.cubicTo(-12, -37, 12, -37, 12, -21);
            pin.cubicTo(12, -13, 3, -5, 0, 0);
            pin.close();
            fill(RED, arrive);
            canvas.drawPath(pin, paint);
            fill(Color.WHITE, arrive);
            canvas.drawCircle(0, -21, 4, paint);
            canvas.restore();
        }
    }
}
