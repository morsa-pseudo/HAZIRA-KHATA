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
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.view.View;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

public class HaziraAttendanceWidget extends AppWidgetProvider {

    public static final String PREFS_NAME = "hazira_khata_widget_prefs";
    public static final String ACTION_ENTRY = "com.hazirakhata.app.ACTION_RECORD_ENTRY";
    public static final String ACTION_EXIT = "com.hazirakhata.app.ACTION_RECORD_EXIT";
    public static final String ACTION_MIDNIGHT_RESET = "com.hazirakhata.app.ACTION_MIDNIGHT_RESET";
    public static final String ACTION_ANALOG_TICK = "com.hazirakhata.app.ACTION_ANALOG_TICK";

    // Attendance state keys
    public static final String KEY_DATE = "date";
    public static final String KEY_STATUS = "status";
    public static final String KEY_ARRIVAL_ISO = "arrival_iso";
    public static final String KEY_EXIT_ISO = "exit_iso";
    public static final String KEY_USE_24H = "use_24h";

    // Full Shape Clock customization keys (synced from app Settings -> Widget settings)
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
    private static final int FLEX_END_MINUTES = 10 * 60;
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
            resetForNewDay(context);
            scheduleMidnightReset(context);
            updateAllWidgets(context);
        } else if (ACTION_ANALOG_TICK.equals(action)) {
            ensureTodayFresh(context);
            updateAllWidgets(context);
            scheduleAnalogTickIfNeeded(context);
        } else if (ACTION_ENTRY.equals(action)) {
            ensureTodayFresh(context);
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String existingArrival = prefs.getString(KEY_ARRIVAL_ISO, "");
            if (existingArrival == null || existingArrival.isEmpty()) {
                // Safety rule: record arrival 1 minute later than actual tap
                long arrivalMillis = System.currentTimeMillis() + 60_000L;
                Date arrivalDate = new Date(arrivalMillis);
                prefs.edit()
                    .putString(KEY_DATE, getTodayKey())
                    .putString(KEY_STATUS, "present")
                    .putString(KEY_ARRIVAL_ISO, toIsoString(arrivalDate))
                    .putString(KEY_EXIT_ISO, "")
                    .apply();
            }
            scheduleMidnightReset(context);
            updateAllWidgets(context);
        } else if (ACTION_EXIT.equals(action)) {
            ensureTodayFresh(context);
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String existingArrival = prefs.getString(KEY_ARRIVAL_ISO, "");
            if (existingArrival != null && !existingArrival.isEmpty()) {
                Date exitDate = new Date();
                prefs.edit()
                    .putString(KEY_DATE, getTodayKey())
                    .putString(KEY_STATUS, "present")
                    .putString(KEY_EXIT_ISO, toIsoString(exitDate))
                    .apply();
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

    private static void resetForNewDay(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_DATE, getTodayKey())
            .putString(KEY_STATUS, "none")
            .putString(KEY_ARRIVAL_ISO, "")
            .putString(KEY_EXIT_ISO, "")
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
        boolean showDate = prefs.getBoolean(KEY_SHOW_DATE, true);
        boolean showFooter = prefs.getBoolean(KEY_SHOW_FOOTER, true);

        int shapeFill = parseColorSafe(prefs, KEY_SHAPE_FILL, "#145137");
        int shapeText = parseColorSafe(prefs, KEY_SHAPE_TEXT, "#B7E4C7");
        int secondaryFill = parseColorSafe(prefs, KEY_SECONDARY_FILL, "#214C5D");
        int secondaryText = parseColorSafe(prefs, KEY_SECONDARY_TEXT, "#C0E8F8");
        int cardBg = parseColorSafe(prefs, KEY_CARD_BG, "#171E19");
        int cardStroke = parseColorSafe(prefs, KEY_CARD_STROKE, "#3F4A42");
        int surfaceText = parseColorSafe(prefs, KEY_SURFACE_TEXT, "#E1E8E2");
        int surfaceMuted = parseColorSafe(prefs, KEY_SURFACE_MUTED, "#BFC9C0");
        int handColor = parseColorSafe(prefs, KEY_HAND_COLOR, "#8BD8B0");
        int tickColor = parseColorSafe(prefs, KEY_TICK_COLOR, "#B7E4C7");
        int successColor = parseColorSafe(prefs, KEY_SUCCESS_COLOR, "#80DB9C");
        int errorColor = parseColorSafe(prefs, KEY_ERROR_COLOR, "#FFB4AB");

        boolean isLeave = "leave".equals(status);
        Date arrivalDate = (!isLeave && arrivalIso != null && !arrivalIso.isEmpty()) ? parseIsoString(arrivalIso) : null;
        Date actualExitDate = (!isLeave && exitIso != null && !exitIso.isEmpty()) ? parseIsoString(exitIso) : null;
        Date calcExitDate = (arrivalDate != null) ? calculateExit(arrivalDate) : null;
        Date displayedExitDate = actualExitDate != null ? actualExitDate : calcExitDate;

        boolean isLate = false;
        boolean isEarlyExit = false;
        if (arrivalDate != null) {
            Calendar cal = Calendar.getInstance();
            cal.setTime(arrivalDate);
            int mins = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
            isLate = mins > FLEX_END_MINUTES;
        }
        if (actualExitDate != null) {
            Calendar cal = Calendar.getInstance();
            cal.setTime(actualExitDate);
            int mins = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
            isEarlyExit = mins < (17 * 60 + 30);
        }

        String entryClock = isLeave ? "OOO" : (arrivalDate != null ? formatClock(arrivalDate, use24Hour) : "--:--");
        String entryMeridiem = isLeave ? "Leave" : (arrivalDate != null ? formatMeridiem(arrivalDate, use24Hour) : "");
        String exitClock = isLeave ? "Leave" : (displayedExitDate != null ? formatClock(displayedExitDate, use24Hour) : "--:--");
        String exitMeridiem = isLeave ? "" : (displayedExitDate != null ? formatMeridiem(displayedExitDate, use24Hour) : "");
        String entryFull = isLeave ? "OOO" : (arrivalDate != null ? formatClockFull(arrivalDate, use24Hour) : "--:--");
        String exitFull = isLeave ? "Leave" : (displayedExitDate != null ? formatClockFull(displayedExitDate, use24Hour) : "--:--");

        String footerText;
        if (isLeave) {
            footerText = "Out of Office";
        } else if (isLate) {
            footerText = actualExitDate != null ? "Late entry · Exit recorded" : "Late entry · Exit by 6:30 PM";
        } else if (actualExitDate != null) {
            footerText = isEarlyExit ? "Early exit logged" : "Shift complete";
        } else if (arrivalDate != null) {
            footerText = "8h 30m calculated";
        } else {
            footerText = "Tap Entry to start";
        }

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.hazira_widget);

        // Card background (On / Off just like memehammad/expressive-widgets)
        if (showCardBg) {
            views.setViewVisibility(R.id.widget_card_bg, View.VISIBLE);
            views.setImageViewBitmap(R.id.widget_card_bg, renderCardBackground(cardBg, cardStroke));
        } else {
            views.setViewVisibility(R.id.widget_card_bg, View.GONE);
        }

        // Header date label + settings gear button
        String dateHeader = new SimpleDateFormat("d MMMM, yyyy", Locale.US).format(new Date());
        views.setTextViewText(R.id.widget_date, dateHeader);
        views.setTextColor(R.id.widget_date, surfaceMuted);
        views.setTextColor(R.id.widget_settings_btn, surfaceMuted);
        views.setViewVisibility(R.id.widget_date, showDate ? View.VISIBLE : View.INVISIBLE);

        // Show only the selected layout container
        views.setViewVisibility(R.id.widget_mode_duo, "duo".equals(layout) ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.widget_mode_stacked, "stacked".equals(layout) ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.widget_mode_inline, "inline".equals(layout) ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.widget_mode_analog, "analog".equals(layout) ? View.VISIBLE : View.GONE);

        // Clickable PendingIntents
        PendingIntent entryPending = PendingIntent.getBroadcast(
            context, 1001,
            new Intent(context, HaziraAttendanceWidget.class).setAction(ACTION_ENTRY),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        PendingIntent exitPending = PendingIntent.getBroadcast(
            context, 1002,
            new Intent(context, HaziraAttendanceWidget.class).setAction(ACTION_EXIT),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Intent configIntent = new Intent(context, MainActivity.class);
        configIntent.putExtra("open_tab", "widget");
        configIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openSettingsPending = PendingIntent.getActivity(
            context, 1003, configIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Intent openHomeIntent = new Intent(context, MainActivity.class);
        openHomeIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openHomePending = PendingIntent.getActivity(
            context, 1004, openHomeIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        views.setOnClickPendingIntent(R.id.widget_date, openHomePending);
        views.setOnClickPendingIntent(R.id.widget_settings_btn, openSettingsPending);

        if ("stacked".equals(layout)) {
            views.setImageViewBitmap(
                R.id.widget_stacked_img,
                renderStackedShape(primaryShape, shapeFill, shapeText, entryClock, exitClock,
                    (!isLeave && !entryMeridiem.isEmpty() && !exitMeridiem.isEmpty())
                        ? entryMeridiem + " → " + exitMeridiem : "")
            );
            views.setOnClickPendingIntent(R.id.widget_stacked_entry_zone, entryPending);
            views.setOnClickPendingIntent(R.id.widget_stacked_exit_zone, exitPending);
        } else if ("inline".equals(layout)) {
            views.setImageViewBitmap(
                R.id.widget_inline_img,
                renderInlineBar(primaryShape, shapeFill, shapeText, secondaryFill, secondaryText, entryFull, exitFull)
            );
            views.setOnClickPendingIntent(R.id.widget_inline_entry_zone, entryPending);
            views.setOnClickPendingIntent(R.id.widget_inline_exit_zone, exitPending);
        } else if ("analog".equals(layout)) {
            views.setImageViewBitmap(
                R.id.widget_analog_img,
                renderAnalogClock(primaryShape, shapeFill, handColor, tickColor, successColor, errorColor,
                    arrivalDate, displayedExitDate)
            );
            views.setTextViewText(R.id.widget_analog_entry_label, "Entry");
            views.setTextColor(R.id.widget_analog_entry_label, surfaceMuted);
            views.setTextViewText(R.id.widget_analog_entry_time, entryFull);
            views.setTextColor(R.id.widget_analog_entry_time, surfaceText);

            views.setTextViewText(R.id.widget_analog_exit_label, actualExitDate != null ? "Actual Exit" : "Calc. Exit");
            views.setTextColor(R.id.widget_analog_exit_label, surfaceMuted);
            views.setTextViewText(R.id.widget_analog_exit_time, exitFull);
            views.setTextColor(R.id.widget_analog_exit_time, surfaceText);

            views.setOnClickPendingIntent(R.id.widget_analog_entry_box, entryPending);
            views.setOnClickPendingIntent(R.id.widget_analog_exit_box, exitPending);
        } else {
            // Default: Duo layout (two separate expressive shapes)
            views.setImageViewBitmap(
                R.id.widget_entry_img,
                renderDuoShape(primaryShape, shapeFill, shapeText, "Entry", entryClock,
                    entryMeridiem.isEmpty() ? "" : entryMeridiem)
            );
            views.setImageViewBitmap(
                R.id.widget_exit_img,
                renderDuoShape(secondaryShape, secondaryFill, secondaryText,
                    actualExitDate != null ? "Exit · In" : "Exit", exitClock,
                    exitMeridiem.isEmpty() ? "" : exitMeridiem)
            );
            views.setOnClickPendingIntent(R.id.widget_entry_box, entryPending);
            views.setOnClickPendingIntent(R.id.widget_exit_box, exitPending);
        }

        // Compliance footer
        views.setViewVisibility(R.id.widget_footer, showFooter ? View.VISIBLE : View.GONE);
        views.setTextViewText(R.id.widget_footer_text, footerText);
        views.setTextColor(R.id.widget_footer_text, surfaceMuted);
        if (!isLeave && isLate && showFooter) {
            views.setViewVisibility(R.id.widget_footer_badge, View.VISIBLE);
            views.setTextColor(R.id.widget_footer_badge, errorColor);
        } else {
            views.setViewVisibility(R.id.widget_footer_badge, View.GONE);
        }

        manager.updateAppWidget(widgetId, views);
    }

    private static Bitmap renderCardBackground(int fillColor, int strokeColor) {
        int w = 360;
        int h = 180;
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(fillColor);
        RectF rect = new RectF(1.5f, 1.5f, w - 1.5f, h - 1.5f);
        canvas.drawRoundRect(rect, 34f, 34f, paint);

        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(2.2f);
        paint.setColor(Color.argb(120, Color.red(strokeColor), Color.green(strokeColor), Color.blue(strokeColor)));
        canvas.drawRoundRect(rect, 34f, 34f, paint);
        return bmp;
    }

    private static Bitmap renderDuoShape(
        String shapeId, int fill, int textColor, String label, String timeText, String meridiem
    ) {
        int size = 220;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        Paint shapePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        shapePaint.setColor(fill);
        Path path = HaziraWidgetShapes.buildShapePath(shapeId, size);
        canvas.drawPath(path, shapePaint);

        Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        labelPaint.setColor(withAlpha(textColor, 205));
        labelPaint.setTextAlign(Paint.Align.CENTER);
        labelPaint.setTextSize(20f);
        labelPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL));

        Paint timePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        timePaint.setColor(textColor);
        timePaint.setTextAlign(Paint.Align.CENTER);
        timePaint.setTextSize(42f);
        timePaint.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));

        Paint merPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        merPaint.setColor(withAlpha(textColor, 190));
        merPaint.setTextAlign(Paint.Align.CENTER);
        merPaint.setTextSize(19f);
        merPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));

        float cx = size / 2f;
        canvas.drawText(label, cx, size * 0.34f, labelPaint);
        canvas.drawText(timeText, cx, size * 0.56f, timePaint);
        if (meridiem != null && !meridiem.isEmpty()) {
            canvas.drawText(meridiem, cx, size * 0.72f, merPaint);
        }
        return bmp;
    }

    private static Bitmap renderStackedShape(
        String shapeId, int fill, int textColor, String entryText, String exitText, String meridiemRow
    ) {
        int size = 260;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        Paint shapePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        shapePaint.setColor(fill);
        canvas.drawPath(HaziraWidgetShapes.buildShapePath(shapeId, size), shapePaint);

        float cx = size / 2f;
        Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        labelPaint.setColor(withAlpha(textColor, 195));
        labelPaint.setTextAlign(Paint.Align.CENTER);
        labelPaint.setTextSize(18f);

        Paint timePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        timePaint.setColor(textColor);
        timePaint.setTextAlign(Paint.Align.CENTER);
        timePaint.setTextSize(42f);
        timePaint.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));

        Paint divPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        divPaint.setColor(withAlpha(textColor, 90));
        divPaint.setStrokeWidth(2.4f);

        canvas.drawText("In · Out", cx, size * 0.27f, labelPaint);
        canvas.drawText(entryText, cx, size * 0.45f, timePaint);
        canvas.drawLine(cx - 34f, size * 0.515f, cx + 34f, size * 0.515f, divPaint);
        timePaint.setAlpha(232);
        canvas.drawText(exitText, cx, size * 0.69f, timePaint);

        if (meridiemRow != null && !meridiemRow.isEmpty()) {
            canvas.drawText(meridiemRow, cx, size * 0.81f, labelPaint);
        }
        return bmp;
    }

    private static Bitmap renderInlineBar(
        String shapeId, int fill, int textColor, int badgeFill, int badgeText,
        String entryFull, String exitFull
    ) {
        int w = 460;
        int h = 112;
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        Paint barPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        barPaint.setColor(fill);
        canvas.drawRoundRect(new RectF(0f, 0f, w, h), 34f, 34f, barPaint);

        // Mini expressive clock badge on left
        int badgeSize = 68;
        canvas.save();
        canvas.translate(22f, (h - badgeSize) / 2f);
        Paint badgePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        badgePaint.setColor(badgeFill);
        canvas.drawPath(HaziraWidgetShapes.buildShapePath(shapeId, badgeSize), badgePaint);

        Calendar now = Calendar.getInstance();
        int hr12 = now.get(Calendar.HOUR) == 0 ? 12 : now.get(Calendar.HOUR);
        Paint hrPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        hrPaint.setColor(badgeText);
        hrPaint.setTextAlign(Paint.Align.CENTER);
        hrPaint.setTextSize(24f);
        hrPaint.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));
        canvas.drawText(String.format(Locale.US, "%02d", hr12), badgeSize / 2f, badgeSize / 2f + 8.5f, hrPaint);
        canvas.restore();

        Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        labelPaint.setColor(withAlpha(textColor, 200));
        labelPaint.setTextSize(17f);

        Paint timePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        timePaint.setColor(textColor);
        timePaint.setTextSize(28f);
        timePaint.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));

        // Left: Arrival
        labelPaint.setTextAlign(Paint.Align.LEFT);
        timePaint.setTextAlign(Paint.Align.LEFT);
        canvas.drawText("Arrival", 104f, 43f, labelPaint);
        canvas.drawText(entryFull, 104f, 78f, timePaint);

        // Center divider
        Paint divPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        divPaint.setColor(withAlpha(textColor, 70));
        divPaint.setStrokeWidth(2f);
        canvas.drawLine(272f, 26f, 272f, h - 26f, divPaint);

        // Right: Exit Target
        labelPaint.setTextAlign(Paint.Align.RIGHT);
        timePaint.setTextAlign(Paint.Align.RIGHT);
        canvas.drawText("Exit Target", w - 26f, 43f, labelPaint);
        canvas.drawText(exitFull, w - 26f, 78f, timePaint);

        return bmp;
    }

    private static Bitmap renderAnalogClock(
        String shapeId, int fill, int handColor, int tickColor,
        int successColor, int errorColor, Date arrivalDate, Date exitDate
    ) {
        int size = 240;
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
            float r1 = (i % 3 == 0 ? 33f : 35.5f) * scale;
            float r2 = 39f * scale;
            tickPaint.setColor(withAlpha(tickColor, i % 3 == 0 ? 170 : 80));
            tickPaint.setStrokeWidth((i % 3 == 0 ? 2.2f : 1.2f) * scale);
            canvas.drawLine(
                50f * scale + (float) (r1 * Math.cos(rad)),
                50f * scale + (float) (r1 * Math.sin(rad)),
                50f * scale + (float) (r2 * Math.cos(rad)),
                50f * scale + (float) (r2 * Math.sin(rad)),
                tickPaint
            );
        }

        // Arrival green marker dot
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
                3.4f * scale, dot
            );
        }

        // Exit red marker dot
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
                3.4f * scale, dot
            );
        }

        Calendar now = Calendar.getInstance();
        double hourAngle = Math.toRadians(((now.get(Calendar.HOUR) % 12) + now.get(Calendar.MINUTE) / 60.0) * 30.0 - 90.0);
        double minAngle = Math.toRadians(now.get(Calendar.MINUTE) * 6.0 - 90.0);

        Paint handPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        handPaint.setColor(handColor);
        handPaint.setStrokeCap(Paint.Cap.ROUND);
        handPaint.setStrokeWidth(4.4f * scale);
        canvas.drawLine(
            50f * scale, 50f * scale,
            50f * scale + (float) (21f * scale * Math.cos(hourAngle)),
            50f * scale + (float) (21f * scale * Math.sin(hourAngle)),
            handPaint
        );

        handPaint.setStrokeWidth(3.0f * scale);
        canvas.drawLine(
            50f * scale, 50f * scale,
            50f * scale + (float) (30f * scale * Math.cos(minAngle)),
            50f * scale + (float) (30f * scale * Math.sin(minAngle)),
            handPaint
        );

        canvas.drawCircle(50f * scale, 50f * scale, 3.3f * scale, handPaint);
        return bmp;
    }

    private static int withAlpha(int color, int alpha) {
        return Color.argb(alpha, Color.red(color), Color.green(color), Color.blue(color));
    }

    public static void scheduleMidnightReset(Context context) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;

        Intent intent = new Intent(context, HaziraAttendanceWidget.class);
        intent.setAction(ACTION_MIDNIGHT_RESET);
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
            new Intent(context, HaziraAttendanceWidget.class).setAction(ACTION_ANALOG_TICK),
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
            new Intent(context, HaziraAttendanceWidget.class).setAction(ACTION_ANALOG_TICK),
            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
        );
        if (pending != null) alarmManager.cancel(pending);
    }

    private static Date calculateExit(Date arrival) {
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
        return new Date(arrival.getTime() + SHIFT_MINUTES * 60_000L);
    }

    public static String getTodayKey() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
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
