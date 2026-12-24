package com.hazirakhata.app;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.Window;

import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "HaziraWidgetBridge")
public class HaziraWidgetBridgePlugin extends Plugin {

    public static volatile String pendingTab = null;
    public static volatile int pendingAppWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID;

    @PluginMethod
    public void syncTodayState(PluginCall call) {
        Context context = getContext();
        String date = call.getString("date", HaziraAttendanceWidget.getTodayKey());
        String status = call.getString("status", "none");
        String arrivalIso = call.getString("arrivalIso", "");
        String exitIso = call.getString("exitIso", "");
        int exitSafetyOffsetMinutes = call.getInt("exitSafetyOffsetMinutes", 0);
        Boolean use24Hour = call.getBoolean("use24Hour", false);

        SharedPreferences prefs = context.getSharedPreferences(
            HaziraAttendanceWidget.PREFS_NAME, Context.MODE_PRIVATE
        );
        SharedPreferences.Editor editor = prefs.edit()
            .putString(HaziraAttendanceWidget.KEY_DATE, date)
            .putString(HaziraAttendanceWidget.KEY_STATUS, status)
            .putString(HaziraAttendanceWidget.KEY_ARRIVAL_ISO, arrivalIso)
            .putString(HaziraAttendanceWidget.KEY_EXIT_ISO, exitIso)
            .putInt(HaziraAttendanceWidget.KEY_EXIT_SAFETY_MIN, exitSafetyOffsetMinutes)
            .putBoolean(HaziraAttendanceWidget.KEY_USE_24H, Boolean.TRUE.equals(use24Hour));

        // Optional Shape Clock customization fields
        JSObject wc = call.getObject("widgetConfig");
        if (wc != null) {
            if (wc.has("layout")) editor.putString(HaziraAttendanceWidget.KEY_LAYOUT, wc.getString("layout", "duo"));
            if (wc.has("primaryShape")) editor.putString(HaziraAttendanceWidget.KEY_PRIMARY_SHAPE, wc.getString("primaryShape", "cookie9"));
            if (wc.has("secondaryShape")) editor.putString(HaziraAttendanceWidget.KEY_SECONDARY_SHAPE, wc.getString("secondaryShape", "clover4"));
            if (wc.has("showCardBackground")) editor.putBoolean(HaziraAttendanceWidget.KEY_SHOW_CARD_BG, wc.getBoolean("showCardBackground", true));
            if (wc.has("showDateLabel")) editor.putBoolean(HaziraAttendanceWidget.KEY_SHOW_DATE, wc.getBoolean("showDateLabel", true));
            if (wc.has("showComplianceNote")) editor.putBoolean(HaziraAttendanceWidget.KEY_SHOW_FOOTER, wc.getBoolean("showComplianceNote", true));
        }

        // Optional resolved palette colors for exact 1-to-1 theme matching
        JSObject colors = call.getObject("colors");
        if (colors != null) {
            putIfPresent(editor, colors, "shapeFill", HaziraAttendanceWidget.KEY_SHAPE_FILL);
            putIfPresent(editor, colors, "shapeText", HaziraAttendanceWidget.KEY_SHAPE_TEXT);
            putIfPresent(editor, colors, "secondaryFill", HaziraAttendanceWidget.KEY_SECONDARY_FILL);
            putIfPresent(editor, colors, "secondaryText", HaziraAttendanceWidget.KEY_SECONDARY_TEXT);
            putIfPresent(editor, colors, "cardBg", HaziraAttendanceWidget.KEY_CARD_BG);
            putIfPresent(editor, colors, "cardStroke", HaziraAttendanceWidget.KEY_CARD_STROKE);
            putIfPresent(editor, colors, "surfaceText", HaziraAttendanceWidget.KEY_SURFACE_TEXT);
            putIfPresent(editor, colors, "surfaceMuted", HaziraAttendanceWidget.KEY_SURFACE_MUTED);
            putIfPresent(editor, colors, "handColor", HaziraAttendanceWidget.KEY_HAND_COLOR);
            putIfPresent(editor, colors, "tickColor", HaziraAttendanceWidget.KEY_TICK_COLOR);
            putIfPresent(editor, colors, "successColor", HaziraAttendanceWidget.KEY_SUCCESS_COLOR);
            putIfPresent(editor, colors, "errorColor", HaziraAttendanceWidget.KEY_ERROR_COLOR);
        }

        editor.apply();

        HaziraAttendanceWidget.scheduleMidnightReset(context);
        HaziraAttendanceWidget.scheduleAnalogTickIfNeeded(context);
        HaziraAttendanceWidget.updateAllWidgets(context);
        call.resolve();
    }

    private static void putIfPresent(SharedPreferences.Editor editor, JSObject obj, String jsKey, String prefKey) {
        if (obj.has(jsKey)) {
            String value = obj.getString(jsKey, "");
            if (value != null && !value.isEmpty()) {
                editor.putString(prefKey, value);
            }
        }
    }

    @PluginMethod
    public void getWidgetState(PluginCall call) {
        Context context = getContext();
        HaziraAttendanceWidget.ensureTodayFresh(context);
        SharedPreferences prefs = context.getSharedPreferences(
            HaziraAttendanceWidget.PREFS_NAME, Context.MODE_PRIVATE
        );
        JSObject result = new JSObject();
        result.put("date", prefs.getString(HaziraAttendanceWidget.KEY_DATE, HaziraAttendanceWidget.getTodayKey()));
        result.put("status", prefs.getString(HaziraAttendanceWidget.KEY_STATUS, "none"));
        result.put("arrivalIso", prefs.getString(HaziraAttendanceWidget.KEY_ARRIVAL_ISO, ""));
        result.put("exitIso", prefs.getString(HaziraAttendanceWidget.KEY_EXIT_ISO, ""));
        result.put("exitSafetyOffsetMinutes", prefs.getInt(HaziraAttendanceWidget.KEY_EXIT_SAFETY_MIN, 0));
        call.resolve(result);
    }

    @PluginMethod
    public void consumePendingRoute(PluginCall call) {
        String tab = pendingTab;
        pendingTab = null;
        JSObject result = new JSObject();
        result.put("tab", tab != null ? tab : "");
        result.put("configuringWidget", pendingAppWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID);
        call.resolve(result);
    }

    @PluginMethod
    public void confirmWidgetConfigure(PluginCall call) {
        Context context = getContext();
        HaziraAttendanceWidget.scheduleMidnightReset(context);
        HaziraAttendanceWidget.scheduleAnalogTickIfNeeded(context);
        HaziraAttendanceWidget.updateAllWidgets(context);

        final int widgetId = pendingAppWidgetId;
        Activity activity = getActivity();
        JSObject result = new JSObject();
        if (activity != null && widgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
            pendingAppWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID;
            activity.runOnUiThread(() -> {
                Intent resultValue = new Intent();
                resultValue.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
                activity.setResult(Activity.RESULT_OK, resultValue);
                activity.finish();
            });
            result.put("finished", true);
        } else {
            result.put("finished", false);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void setSystemBarsAppearance(PluginCall call) {
        Boolean isDark = call.getBoolean("isDark", false);
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> {
                Window window = activity.getWindow();
                WindowInsetsControllerCompat controller = new WindowInsetsControllerCompat(
                    window, window.getDecorView()
                );
                boolean lightIcons = !Boolean.TRUE.equals(isDark);
                controller.setAppearanceLightStatusBars(lightIcons);
                controller.setAppearanceLightNavigationBars(lightIcons);
            });
        }
        call.resolve();
    }
}
