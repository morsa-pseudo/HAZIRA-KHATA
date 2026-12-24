package com.hazirakhata.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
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

    public static final String KEY_DATE = "date";
    public static final String KEY_STATUS = "status";
    public static final String KEY_ARRIVAL_ISO = "arrival_iso";
    public static final String KEY_EXIT_ISO = "exit_iso";
    public static final String KEY_USE_24H = "use_24h";

    private static final int SHIFT_MINUTES = 8 * 60 + 30;
    private static final int FLEX_END_MINUTES = 10 * 60;
    private static final int LATE_EXIT_HOUR = 18;
    private static final int LATE_EXIT_MIN = 30;

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        ensureTodayFresh(context);
        scheduleMidnightReset(context);
        for (int widgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, widgetId);
        }
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        ensureTodayFresh(context);
        scheduleMidnightReset(context);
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

    private static void updateSingleWidget(Context context, AppWidgetManager manager, int widgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String status = prefs.getString(KEY_STATUS, "none");
        String arrivalIso = prefs.getString(KEY_ARRIVAL_ISO, "");
        String exitIso = prefs.getString(KEY_EXIT_ISO, "");
        boolean use24Hour = prefs.getBoolean(KEY_USE_24H, false);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.hazira_widget);

        String dateHeader = new SimpleDateFormat("d MMMM, yyyy", Locale.US).format(new Date());
        views.setTextViewText(R.id.widget_date, dateHeader);

        String entryTimeText = "--:--";
        String entrySubText = "Tap to record";
        String exitTimeText = "--:--";
        String exitSubText = "Calculated";

        if ("leave".equals(status)) {
            entryTimeText = "OOO";
            entrySubText = "Leave";
            exitTimeText = "OOO";
            exitSubText = "Out of Office";
        } else if (arrivalIso != null && !arrivalIso.isEmpty()) {
            Date arrival = parseIsoString(arrivalIso);
            if (arrival != null) {
                entryTimeText = formatClock(arrival, use24Hour);
                entrySubText = formatMeridiem(arrival, use24Hour);

                if (exitIso != null && !exitIso.isEmpty()) {
                    Date actualExit = parseIsoString(exitIso);
                    if (actualExit != null) {
                        exitTimeText = formatClock(actualExit, use24Hour);
                        exitSubText = "Actual · " + formatMeridiem(actualExit, use24Hour);
                    }
                } else {
                    Date calcExit = calculateExit(arrival);
                    exitTimeText = formatClock(calcExit, use24Hour);
                    exitSubText = "Tap Exit · " + formatMeridiem(calcExit, use24Hour);
                }
            }
        }

        views.setTextViewText(R.id.widget_entry_time, entryTimeText);
        views.setTextViewText(R.id.widget_entry_sub, entrySubText);
        views.setTextViewText(R.id.widget_exit_time, exitTimeText);
        views.setTextViewText(R.id.widget_exit_sub, exitSubText);

        // Tap Entry box -> record Entry (+1m safety offset)
        Intent entryIntent = new Intent(context, HaziraAttendanceWidget.class);
        entryIntent.setAction(ACTION_ENTRY);
        PendingIntent entryPending = PendingIntent.getBroadcast(
            context, 1001, entryIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_entry_box, entryPending);

        // Tap Exit box -> record actual Exit
        Intent exitIntent = new Intent(context, HaziraAttendanceWidget.class);
        exitIntent.setAction(ACTION_EXIT);
        PendingIntent exitPending = PendingIntent.getBroadcast(
            context, 1002, exitIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_exit_box, exitPending);

        // Tap date header -> open main app
        Intent openAppIntent = new Intent(context, MainActivity.class);
        PendingIntent openPending = PendingIntent.getActivity(
            context, 1003, openAppIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_date, openPending);

        manager.updateAppWidget(widgetId, views);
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
        SimpleDateFormat sdf = new SimpleDateFormat(use24Hour ? "HH:mm" : "h:mm", Locale.US);
        return sdf.format(date);
    }

    private static String formatMeridiem(Date date, boolean use24Hour) {
        if (use24Hour) return "24h";
        return new SimpleDateFormat("a", Locale.US).format(date);
    }
}
