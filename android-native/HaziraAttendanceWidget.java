package com.hazirakhata.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.PowerManager;
import android.view.View;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

public class HaziraAttendanceWidget extends AppWidgetProvider {

    public static final String PREFS_NAME = "hazira_khata_widget_prefs";
    public static final String ACTION_ENTRY = "com.hazirakhata.app.ACTION_RECORD_ENTRY";
    public static final String ACTION_EXIT = "com.hazirakhata.app.ACTION_RECORD_EXIT";
    public static final String ACTION_MIDNIGHT_RESET = "com.hazirakhata.app.ACTION_MIDNIGHT_RESET";
    public static final String ACTION_ANALOG_TICK = "com.hazirakhata.app.ACTION_ANALOG_TICK";
    private static final String KEY_WIDGET_NONCE = "widget_action_nonce";
    private static final String EXTRA_WIDGET_NONCE = "hazira_nonce";

    // Attendance state keys
    public static final String KEY_DATE = "date";
    public static final String KEY_STATUS = "status";
    public static final String KEY_ARRIVAL_ISO = "arrival_iso";
    public static final String KEY_EXIT_ISO = "exit_iso";
    public static final String KEY_EXIT_SAFETY_MIN = "exit_safety_min";
    public static final String KEY_USE_24H = "use_24h";

    // Shape Clock customization keys (synced from app Settings -> Widget settings)
    public static final String KEY_LAYOUT = "widget_layout";
    public static final String KEY_PRIMARY_SHAPE = "widget_primary_shape";
    public static final String KEY_SECONDARY_SHAPE = "widget_secondary_shape";
    public static final String KEY_SHOW_CARD_BG = "widget_show_card_bg";
    public static final String KEY_SHOW_DATE = "widget_show_date";
    public static final String KEY_SHOW_FOOTER = "widget_show_footer";

    // Resolved active theme hex colors synced from the app palette & color role/fill style
    public static final String KEY_SHAPE_FILL = "color_shape_fill";
    public static final String KEY_SHAPE_TEXT = "color_shape_text";
    public static final String KEY_SECONDARY_FILL = "color_secondary_fill";
    public static final String KEY_SECONDARY_TEXT = "color_secondary_text";
    public static final String KEY_CARD_BG = "color_card_bg";
    public static final String KEY_CARD_STROKE = "color_card_stroke";
    public static final String KEY_SURFACE_TEXT = "color_surface_text";
    public static final String KEY_SURFACE_MUTED = "color_surface_muted";
    public static final String KEY_HAND_COLOR = "color_hand";
    public static final String KEY_TICK_COLOR = "color_tick";
    public static final String KEY_SUCCESS_COLOR = "color_success";
    public static final String KEY_ERROR_COLOR = "color_error";

    private static final int SHIFT_MINUTES = 8 * 60 + 30;
    private static final int FLEX_START_MINUTES = 9 * 60;
    private static final int FLEX_END_MINUTES = 10 * 60;
    private static final int MIN_EXIT_HOUR = 17;
    private static final int MIN_EXIT_MIN = 30;
    private static final int LATE_EXIT_HOUR = 18;
    private static final int LATE_EXIT_MIN = 30;

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        ensureTodayFresh(context);
        scheduleMidnightReset(context);
        scheduleAnalogTickIfNeeded(context);
        for (int widgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, widgetId);
        }
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        ensureTodayFresh(context);
        scheduleMidnightReset(context);
        scheduleAnalogTickIfNeeded(context);
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        cancelAnalogTick(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (action == null) return;

        if (ACTION_MIDNIGHT_RESET.equals(action)) {
            if (!hasValidNonce(context, intent)) return;
            resetForNewDay(context);
            scheduleMidnightReset(context);
            updateAllWidgets(context);
        } else if (ACTION_ANALOG_TICK.equals(action)) {
            if (!hasValidNonce(context, intent)) return;
            ensureTodayFresh(context);
            PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            if (pm == null || pm.isInteractive()) {
                updateAllWidgets(context);
            }
            scheduleAnalogTickIfNeeded(context);
        } else if (ACTION_ENTRY.equals(action)) {
            if (!hasValidNonce(context, intent)) return;
            ensureTodayFresh(context);
            if (!isWeekendToday()) {
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                String currentStatus = prefs.getString(KEY_STATUS, "none");
                String existingArrival = prefs.getString(KEY_ARRIVAL_ISO, "");
                if (!"leave".equals(currentStatus) && (existingArrival == null || existingArrival.isEmpty())) {
                    // Capture rules: before 9:00 AM clamps to sharp 9:00 AM (no extra offset);
                    // sharp 10:00 AM stays 10:00 AM (compliant) with +1m exit (6:31 PM);
                    // otherwise record arrival +1m later.
                    Calendar nowCal = Calendar.getInstance();
                    int nowMins = nowCal.get(Calendar.HOUR_OF_DAY) * 60 + nowCal.get(Calendar.MINUTE);
                    Date arrivalDate;
                    int exitSafetyMin;
                    if (nowMins < FLEX_START_MINUTES) {
                        nowCal.set(Calendar.HOUR_OF_DAY, 9);
                        nowCal.set(Calendar.MINUTE, 0);
                        nowCal.set(Calendar.SECOND, 0);
                        nowCal.set(Calendar.MILLISECOND, 0);
                        arrivalDate = nowCal.getTime();
                        exitSafetyMin = 0;
                    } else if (nowMins == FLEX_END_MINUTES) {
                        arrivalDate = nowCal.getTime();
                        exitSafetyMin = 1;
                    } else {
                        arrivalDate = new Date(nowCal.getTimeInMillis() + 60_000L);
                        exitSafetyMin = 0;
                    }
                    prefs.edit()
                        .putString(KEY_DATE, getTodayKey())
                        .putString(KEY_STATUS, "present")
                        .putString(KEY_ARRIVAL_ISO, toIsoString(arrivalDate))
                        .putString(KEY_EXIT_ISO, "")
                        .putInt(KEY_EXIT_SAFETY_MIN, exitSafetyMin)
                        .apply();
                }
            }
            scheduleMidnightReset(context);
            updateAllWidgets(context);
        } else if (ACTION_EXIT.equals(action)) {
            if (!hasValidNonce(context, intent)) return;
            ensureTodayFresh(context);
            if (!isWeekendToday()) {
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                String currentStatus = prefs.getString(KEY_STATUS, "none");
                String existingArrival = prefs.getString(KEY_ARRIVAL_ISO, "");
                if (!"leave".equals(currentStatus) && existingArrival != null && !existingArrival.isEmpty()) {
                    Date exitDate = new Date();
                    prefs.edit()
                        .putString(KEY_DATE, getTodayKey())
                        .putString(KEY_STATUS, "present")
                        .putString(KEY_EXIT_ISO, toIsoString(exitDate))
                        .apply();
                }
            }
            updateAllWidgets(context);
        }
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName widget = new ComponentName(context, HaziraAttendanceWidget.class);
        int[] ids = manager.getAppWidgetIds(widget);
        for (int id : ids) {
            updateSingleWidget(context, manager, id);
        }
    }

    public static void ensureTodayFresh(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String savedDate = prefs.getString(KEY_DATE, "");
        String today = getTodayKey();
        if (!today.equals(savedDate)) {
            resetForNewDay(context);
        }
    }

    private static String getOrCreateNonce(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String nonce = prefs.getString(KEY_WIDGET_NONCE, "");
        if (nonce == null || nonce.isEmpty()) {
            nonce = UUID.randomUUID().toString();
            prefs.edit().putString(KEY_WIDGET_NONCE, nonce).apply();
        }
        return nonce;
    }

    private static boolean hasValidNonce(Context context, Intent intent) {
        String expected = getOrCreateNonce(context);
        String actual = intent.getStringExtra(EXTRA_WIDGET_NONCE);
        return expected.equals(actual);
    }

    private static Intent newInternalWidgetIntent(Context context, String action) {
        return new Intent(context, HaziraAttendanceWidget.class)
            .setAction(action)
            .putExtra(EXTRA_WIDGET_NONCE, getOrCreateNonce(context));
    }

    private static void resetForNewDay(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_DATE, getTodayKey())
            .putString(KEY_STATUS, "none")
            .putString(KEY_ARRIVAL_ISO, "")
            .putString(KEY_EXIT_ISO, "")
            .putInt(KEY_EXIT_SAFETY_MIN, 0)
            .apply();
    }

    private static int parseColorSafe(SharedPreferences prefs, String key, String fallbackHex) {
        String raw = prefs.getString(key, fallbackHex);
        try {
            return Color.parseColor(raw != null && !raw.isEmpty() ? raw : fallbackHex);
        } catch (Exception ignored) {
            return Color.parseColor(fallbackHex);
        }
    }

    private static Paint newTextPaint(int color, float sizePx, Typeface typeface, Paint.Align align) {
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        paint.setColor(color); // Always 100% solid alpha for maximum crispness
        paint.setTextSize(sizePx);
        paint.setTypeface(typeface);
        paint.setTextAlign(align);
        paint.setFilterBitmap(true);
        return paint;
    }

    private static void updateSingleWidget(Context context, AppWidgetManager manager, int widgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String status = prefs.getString(KEY_STATUS, "none");
        String arrivalIso = prefs.getString(KEY_ARRIVAL_ISO, "");
        String exitIso = prefs.getString(KEY_EXIT_ISO, "");
        boolean use24Hour = prefs.getBoolean(KEY_USE_24H, false);

        String layout = prefs.getString(KEY_LAYOUT, "duo");
        String primaryShape = prefs.getString(KEY_PRIMARY_SHAPE, "cookie9");
        String secondaryShape = prefs.getString(KEY_SECONDARY_SHAPE, "clover4");
        boolean showCardBg = prefs.getBoolean(KEY_SHOW_CARD_BG, true);

        int shapeFill = parseColorSafe(prefs, KEY_SHAPE_FILL, "#145137");
        int shapeText = parseColorSafe(prefs, KEY_SHAPE_TEXT, "#B7E4C7");
        int secondaryFill = parseColorSafe(prefs, KEY_SECONDARY_FILL, "#214C5D");
        int secondaryText = parseColorSafe(prefs, KEY_SECONDARY_TEXT, "#C0E8F8");
        int cardBg = parseColorSafe(prefs, KEY_CARD_BG, "#171E19");
        int cardStroke = parseColorSafe(prefs, KEY_CARD_STROKE, "#3F4A42");
        int surfaceText = parseColorSafe(prefs, KEY_SURFACE_TEXT, "#FFFFFF");
        int handColor = parseColorSafe(prefs, KEY_HAND_COLOR, "#8BD8B0");
        int tickColor = parseColorSafe(prefs, KEY_TICK_COLOR, "#B7E4C7");
        int successColor = parseColorSafe(prefs, KEY_SUCCESS_COLOR, "#80DB9C");
        int errorColor = parseColorSafe(prefs, KEY_ERROR_COLOR, "#FFB4AB");

        int exitSafetyMin = prefs.getInt(KEY_EXIT_SAFETY_MIN, 0);
        boolean isLeave = "leave".equals(status);
        Date arrivalDate = (!isLeave && arrivalIso != null && !arrivalIso.isEmpty()) ? parseIsoString(arrivalIso) : null;
        Date actualExitDate = (!isLeave && exitIso != null && !exitIso.isEmpty()) ? parseIsoString(exitIso) : null;
        Date calcExitDate = (arrivalDate != null) ? calculateExit(arrivalDate, exitSafetyMin) : null;
        Date displayedExitDate = actualExitDate != null ? actualExitDate : calcExitDate;

        boolean isWeekend = !isLeave && arrivalDate == null && isWeekendToday();
        boolean isStatusDay = isLeave || isWeekend;
        String statusWord = isLeave ? "On leave" : "Weekend";

        String entryClock = isStatusDay ? statusWord : (arrivalDate != null ? formatClock(arrivalDate, use24Hour) : "--:--");
        String entryMeridiem = isStatusDay ? "" : (arrivalDate != null ? formatMeridiem(arrivalDate, use24Hour) : "");
        String exitClock = isStatusDay ? "--:--" : (displayedExitDate != null ? formatClock(displayedExitDate, use24Hour) : "--:--");
        String exitMeridiem = isStatusDay ? "" : (displayedExitDate != null ? formatMeridiem(displayedExitDate, use24Hour) : "");
        String entryFull = isStatusDay ? statusWord : (arrivalDate != null ? formatClockFull(arrivalDate, use24Hour) : "--:--");
        String exitFull = isStatusDay ? "--:--" : (displayedExitDate != null ? formatClockFull(displayedExitDate, use24Hour) : "--:--");

        String duoExitLabel = actualExitDate != null ? "Actual Exit" : "Exit";
        String targetOrActualExitLabel = actualExitDate != null ? "Actual Exit" : "Exit Target";
        String stackedTopLabel = actualExitDate != null ? "In · Actual Exit" : "In · Out";

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.hazira_widget);
        List<Bitmap> tempBitmaps = new ArrayList<>(3);

        try {
            if (showCardBg) {
                Bitmap bgBmp = renderCardBackground(cardBg, cardStroke);
                tempBitmaps.add(bgBmp);
                views.setViewVisibility(R.id.widget_card_bg, View.VISIBLE);
                views.setImageViewBitmap(R.id.widget_card_bg, bgBmp);
            } else {
                views.setViewVisibility(R.id.widget_card_bg, View.GONE);
            }

            views.setViewVisibility(R.id.widget_mode_duo, "duo".equals(layout) ? View.VISIBLE : View.GONE);
            views.setViewVisibility(R.id.widget_mode_stacked, "stacked".equals(layout) ? View.VISIBLE : View.GONE);
            views.setViewVisibility(R.id.widget_mode_inline, "inline".equals(layout) ? View.VISIBLE : View.GONE);
            views.setViewVisibility(R.id.widget_mode_analog, "analog".equals(layout) ? View.VISIBLE : View.GONE);

            PendingIntent entryPending = isStatusDay ? null : PendingIntent.getBroadcast(
                context, 1001,
                newInternalWidgetIntent(context, ACTION_ENTRY),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            PendingIntent exitPending = isStatusDay ? null : PendingIntent.getBroadcast(
                context, 1002,
                newInternalWidgetIntent(context, ACTION_EXIT),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            if ("stacked".equals(layout)) {
                Bitmap stackedBmp = renderStackedShape(
                    primaryShape, shapeFill, shapeText, stackedTopLabel, entryClock, exitClock,
                    (!isStatusDay && !entryMeridiem.isEmpty() && !exitMeridiem.isEmpty())
                        ? entryMeridiem + " → " + exitMeridiem : ""
                );
                tempBitmaps.add(stackedBmp);
                views.setImageViewBitmap(R.id.widget_stacked_img, stackedBmp);
                views.setOnClickPendingIntent(R.id.widget_stacked_entry_zone, entryPending);
                views.setOnClickPendingIntent(R.id.widget_stacked_exit_zone, exitPending);
            } else if ("inline".equals(layout)) {
                Bitmap inlineBmp = renderInlineBar(
                    primaryShape, shapeFill, shapeText, secondaryFill, secondaryText,
                    entryFull, exitFull, targetOrActualExitLabel
                );
                tempBitmaps.add(inlineBmp);
                views.setImageViewBitmap(R.id.widget_inline_img, inlineBmp);
                views.setOnClickPendingIntent(R.id.widget_inline_entry_zone, entryPending);
                views.setOnClickPendingIntent(R.id.widget_inline_exit_zone, exitPending);
            } else if ("analog".equals(layout)) {
                Bitmap analogBmp = renderAnalogClock(primaryShape, shapeFill, handColor, tickColor, successColor, errorColor,
                    arrivalDate, displayedExitDate);
                tempBitmaps.add(analogBmp);
                views.setImageViewBitmap(R.id.widget_analog_img, analogBmp);
                views.setTextViewText(R.id.widget_analog_entry_label, "Entry");
                views.setTextColor(R.id.widget_analog_entry_label, surfaceText);
                views.setTextViewText(R.id.widget_analog_entry_time, entryFull);
                views.setTextColor(R.id.widget_analog_entry_time, surfaceText);

                views.setTextViewText(R.id.widget_analog_exit_label, targetOrActualExitLabel);
                views.setTextColor(R.id.widget_analog_exit_label, surfaceText);
                views.setTextViewText(R.id.widget_analog_exit_time, exitFull);
                views.setTextColor(R.id.widget_analog_exit_time, surfaceText);

                views.setOnClickPendingIntent(R.id.widget_analog_entry_box, entryPending);
                views.setOnClickPendingIntent(R.id.widget_analog_exit_box, exitPending);
            } else {
                // Duo layout (two separate crisp expressive shapes)
                Bitmap entryBmp = renderDuoShape(primaryShape, shapeFill, shapeText, "Entry", entryClock, entryMeridiem);
                Bitmap exitBmp = renderDuoShape(secondaryShape, secondaryFill, secondaryText, duoExitLabel, exitClock, exitMeridiem);
                tempBitmaps.add(entryBmp);
                tempBitmaps.add(exitBmp);
                views.setImageViewBitmap(R.id.widget_entry_img, entryBmp);
                views.setImageViewBitmap(R.id.widget_exit_img, exitBmp);
                views.setOnClickPendingIntent(R.id.widget_entry_box, entryPending);
                views.setOnClickPendingIntent(R.id.widget_exit_box, exitPending);
            }

            manager.updateAppWidget(widgetId, views);
        } finally {
            for (Bitmap bmp : tempBitmaps) {
                if (bmp != null && !bmp.isRecycled()) {
                    bmp.recycle();
                }
            }
        }
    }

    private static Bitmap renderCardBackground(int fillColor, int strokeColor) {
        int w = 480;
        int h = 220;
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(fillColor);
        RectF rect = new RectF(2f, 2f, w - 2f, h - 2f);
        canvas.drawRoundRect(rect, 44f, 44f, paint);

        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(2.6f);
        paint.setColor(Color.argb(150, Color.red(strokeColor), Color.green(strokeColor), Color.blue(strokeColor)));
        canvas.drawRoundRect(rect, 44f, 44f, paint);
        return bmp;
    }

    private static Bitmap renderDuoShape(
        String shapeId, int fill, int textColor, String label, String timeText, String meridiem
    ) {
        // High-DPI crisp square bitmap (280x280 => ~313 KB, 2x = ~626 KB safely under Binder cap)
        int size = 280;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        Paint shapePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        shapePaint.setColor(fill);
        canvas.drawPath(HaziraWidgetShapes.buildShapePath(shapeId, size), shapePaint);

        float cx = size / 2f;
        boolean isWord = timeText != null && timeText.length() > 5;
        Paint labelPaint = newTextPaint(textColor, 26f, Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD), Paint.Align.CENTER);
        Paint timePaint = newTextPaint(
            textColor,
            isWord ? 38f : 56f,
            Typeface.create(isWord ? Typeface.SANS_SERIF : Typeface.MONOSPACE, Typeface.BOLD),
            Paint.Align.CENTER
        );
        Paint merPaint = newTextPaint(textColor, 24f, Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD), Paint.Align.CENTER);

        canvas.drawText(label, cx, size * 0.34f, labelPaint);
        canvas.drawText(timeText, cx, size * 0.57f, timePaint);
        if (meridiem != null && !meridiem.isEmpty()) {
            canvas.drawText(meridiem, cx, size * 0.74f, merPaint);
        }
        return bmp;
    }

    private static Bitmap renderStackedShape(
        String shapeId, int fill, int textColor, String topLabel, String entryText, String exitText, String meridiemRow
    ) {
        int size = 380;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        Paint shapePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        shapePaint.setColor(fill);
        canvas.drawPath(HaziraWidgetShapes.buildShapePath(shapeId, size), shapePaint);

        float cx = size / 2f;
        boolean entryIsWord = entryText != null && entryText.length() > 5;
        Paint labelPaint = newTextPaint(textColor, 25f, Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD), Paint.Align.CENTER);
        Paint timePaint = newTextPaint(textColor, 64f, Typeface.create(Typeface.MONOSPACE, Typeface.BOLD), Paint.Align.CENTER);
        Paint entryPaint = entryIsWord
            ? newTextPaint(textColor, 46f, Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD), Paint.Align.CENTER)
            : timePaint;

        Paint divPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        divPaint.setColor(Color.argb(145, Color.red(textColor), Color.green(textColor), Color.blue(textColor)));
        divPaint.setStrokeWidth(3.5f);

        canvas.drawText(topLabel, cx, size * 0.27f, labelPaint);
        canvas.drawText(entryText, cx, size * 0.45f, entryPaint);
        canvas.drawLine(cx - 52f, size * 0.515f, cx + 52f, size * 0.515f, divPaint);
        canvas.drawText(exitText, cx, size * 0.70f, timePaint);

        if (meridiemRow != null && !meridiemRow.isEmpty()) {
            canvas.drawText(meridiemRow, cx, size * 0.82f, labelPaint);
        }
        return bmp;
    }

    private static Bitmap renderInlineBar(
        String shapeId, int fill, int textColor, int badgeFill, int badgeText,
        String entryFull, String exitFull, String exitHeading
    ) {
        int w = 680;
        int h = 168;
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        Paint barPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        barPaint.setColor(fill);
        canvas.drawRoundRect(new RectF(0f, 0f, w, h), 48f, 48f, barPaint);

        float leftCx = w * 0.25f;
        float rightCx = w * 0.75f;
        float midX = w * 0.5f;

        Paint labelPaint = newTextPaint(textColor, 26f, Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD), Paint.Align.CENTER);
        Paint timePaint = newTextPaint(textColor, 46f, Typeface.create(Typeface.MONOSPACE, Typeface.BOLD), Paint.Align.CENTER);

        canvas.drawText("Arrival", leftCx, 62f, labelPaint);
        canvas.drawText(entryFull, leftCx, 120f, timePaint);

        // Crisp centered vertical divider
        Paint divPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        divPaint.setColor(Color.argb(120, Color.red(textColor), Color.green(textColor), Color.blue(textColor)));
        divPaint.setStrokeWidth(3f);
        canvas.drawLine(midX, 34f, midX, h - 34f, divPaint);

        canvas.drawText(exitHeading, rightCx, 62f, labelPaint);
        canvas.drawText(exitFull, rightCx, 120f, timePaint);

        return bmp;
    }

    private static Bitmap renderAnalogClock(
        String shapeId, int fill, int handColor, int tickColor,
        int successColor, int errorColor, Date arrivalDate, Date exitDate
    ) {
        int size = 340;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        float scale = size / 100f;

        Paint dialPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        dialPaint.setColor(fill);
        canvas.drawPath(HaziraWidgetShapes.buildShapePath(shapeId, size), dialPaint);

        Paint tickPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        tickPaint.setStrokeCap(Paint.Cap.ROUND);
        for (int i = 0; i < 12; i++) {
            double rad = Math.toRadians(i * 30 - 90);
            float r1 = (i % 3 == 0 ? 32.5f : 35f) * scale;
            float r2 = 39f * scale;
            tickPaint.setColor(Color.argb(i % 3 == 0 ? 235 : 130, Color.red(tickColor), Color.green(tickColor), Color.blue(tickColor)));
            tickPaint.setStrokeWidth((i % 3 == 0 ? 2.5f : 1.3f) * scale);
            canvas.drawLine(
                50f * scale + (float) (r1 * Math.cos(rad)),
                50f * scale + (float) (r1 * Math.sin(rad)),
                50f * scale + (float) (r2 * Math.cos(rad)),
                50f * scale + (float) (r2 * Math.sin(rad)),
                tickPaint
            );
        }

        if (arrivalDate != null) {
            Calendar ac = Calendar.getInstance();
            ac.setTime(arrivalDate);
            double deg = ((ac.get(Calendar.HOUR) % 12) + ac.get(Calendar.MINUTE) / 60.0) * 30.0 - 90.0;
            double rad = Math.toRadians(deg);
            Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG);
            dot.setColor(successColor);
            canvas.drawCircle(
                50f * scale + (float) (30f * scale * Math.cos(rad)),
                50f * scale + (float) (30f * scale * Math.sin(rad)),
                3.6f * scale, dot
            );
        }

        if (exitDate != null) {
            Calendar ec = Calendar.getInstance();
            ec.setTime(exitDate);
            double deg = ((ec.get(Calendar.HOUR) % 12) + ec.get(Calendar.MINUTE) / 60.0) * 30.0 - 90.0;
            double rad = Math.toRadians(deg);
            Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG);
            dot.setColor(errorColor);
            canvas.drawCircle(
                50f * scale + (float) (30f * scale * Math.cos(rad)),
                50f * scale + (float) (30f * scale * Math.sin(rad)),
                3.6f * scale, dot
            );
        }

        Calendar now = Calendar.getInstance();
        double hourAngle = Math.toRadians(((now.get(Calendar.HOUR) % 12) + now.get(Calendar.MINUTE) / 60.0) * 30.0 - 90.0);
        double minAngle = Math.toRadians(now.get(Calendar.MINUTE) * 6.0 - 90.0);

        Paint handPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        handPaint.setColor(handColor);
        handPaint.setStrokeCap(Paint.Cap.ROUND);
        handPaint.setStrokeWidth(4.6f * scale);
        canvas.drawLine(
            50f * scale, 50f * scale,
            50f * scale + (float) (21f * scale * Math.cos(hourAngle)),
            50f * scale + (float) (21f * scale * Math.sin(hourAngle)),
            handPaint
        );

        handPaint.setStrokeWidth(3.2f * scale);
        canvas.drawLine(
            50f * scale, 50f * scale,
            50f * scale + (float) (30f * scale * Math.cos(minAngle)),
            50f * scale + (float) (30f * scale * Math.sin(minAngle)),
            handPaint
        );

        canvas.drawCircle(50f * scale, 50f * scale, 3.5f * scale, handPaint);
        return bmp;
    }

    public static void scheduleMidnightReset(Context context) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;

        Intent intent = newInternalWidgetIntent(context, ACTION_MIDNIGHT_RESET);
        PendingIntent pending = PendingIntent.getBroadcast(
            context, 1009, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Calendar nextMidnight = Calendar.getInstance();
        nextMidnight.add(Calendar.DAY_OF_YEAR, 1);
        nextMidnight.set(Calendar.HOUR_OF_DAY, 0);
        nextMidnight.set(Calendar.MINUTE, 0);
        nextMidnight.set(Calendar.SECOND, 5);
        nextMidnight.set(Calendar.MILLISECOND, 0);

        alarmManager.setInexactRepeating(
            AlarmManager.RTC,
            nextMidnight.getTimeInMillis(),
            AlarmManager.INTERVAL_DAY,
            pending
        );
    }

    public static void scheduleAnalogTickIfNeeded(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String layout = prefs.getString(KEY_LAYOUT, "duo");
        if (!"analog".equals(layout)) {
            cancelAnalogTick(context);
            return;
        }
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;
        PendingIntent pending = PendingIntent.getBroadcast(
            context, 1010,
            newInternalWidgetIntent(context, ACTION_ANALOG_TICK),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        long nextMin = ((System.currentTimeMillis() / 60_000L) + 1L) * 60_000L + 500L;
        alarmManager.set(AlarmManager.RTC, nextMin, pending);
    }

    private static void cancelAnalogTick(Context context) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;
        PendingIntent pending = PendingIntent.getBroadcast(
            context, 1010,
            newInternalWidgetIntent(context, ACTION_ANALOG_TICK),
            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
        );
        if (pending != null) alarmManager.cancel(pending);
    }

    private static Date calculateExit(Date arrival, int exitSafetyMinutes) {
        Calendar cal = Calendar.getInstance();
        cal.setTime(arrival);
        int mins = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
        if (mins > FLEX_END_MINUTES) {
            cal.set(Calendar.HOUR_OF_DAY, LATE_EXIT_HOUR);
            cal.set(Calendar.MINUTE, LATE_EXIT_MIN);
            cal.set(Calendar.SECOND, 0);
            cal.set(Calendar.MILLISECOND, 0);
            return cal.getTime();
        }
        if (mins < FLEX_START_MINUTES) {
            cal.set(Calendar.HOUR_OF_DAY, MIN_EXIT_HOUR);
            cal.set(Calendar.MINUTE, MIN_EXIT_MIN);
            cal.set(Calendar.SECOND, 0);
            cal.set(Calendar.MILLISECOND, 0);
            return cal.getTime();
        }
        int effectiveExtraMin = (mins == FLEX_END_MINUTES)
            ? Math.max(1, exitSafetyMinutes)
            : Math.max(0, exitSafetyMinutes);
        long extraMs = effectiveExtraMin * 60_000L;
        return new Date(arrival.getTime() + SHIFT_MINUTES * 60_000L + extraMs);
    }

    public static String getTodayKey() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    private static boolean isWeekendToday() {
        int dow = Calendar.getInstance().get(Calendar.DAY_OF_WEEK);
        return dow == Calendar.FRIDAY || dow == Calendar.SATURDAY;
    }

    private static String toIsoString(Date d) {
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        sdf.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
        return sdf.format(d);
    }

    private static Date parseIsoString(String iso) {
        String[] formats = new String[] {
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'"
        };
        for (String fmt : formats) {
            try {
                SimpleDateFormat sdf = new SimpleDateFormat(fmt, Locale.US);
                sdf.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
                return sdf.parse(iso);
            } catch (Exception ignored) {
            }
        }
        return null;
    }

    private static String formatClock(Date date, boolean use24Hour) {
        return new SimpleDateFormat(use24Hour ? "HH:mm" : "h:mm", Locale.US).format(date);
    }

    private static String formatClockFull(Date date, boolean use24Hour) {
        return new SimpleDateFormat(use24Hour ? "HH:mm" : "h:mm a", Locale.US).format(date);
    }

    private static String formatMeridiem(Date date, boolean use24Hour) {
        if (use24Hour) return "";
        return new SimpleDateFormat("a", Locale.US).format(date);
    }
}
