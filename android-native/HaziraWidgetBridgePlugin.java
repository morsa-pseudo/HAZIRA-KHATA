package com.hazirakhata.app;

import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "HaziraWidgetBridge")
public class HaziraWidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void syncTodayState(PluginCall call) {
        Context context = getContext();
        String date = call.getString("date", HaziraAttendanceWidget.getTodayKey());
        String status = call.getString("status", "none");
        String arrivalIso = call.getString("arrivalIso", "");
        String exitIso = call.getString("exitIso", "");
        Boolean use24Hour = call.getBoolean("use24Hour", false);

        SharedPreferences prefs = context.getSharedPreferences(
            HaziraAttendanceWidget.PREFS_NAME, Context.MODE_PRIVATE
        );
        prefs.edit()
            .putString(HaziraAttendanceWidget.KEY_DATE, date)
            .putString(HaziraAttendanceWidget.KEY_STATUS, status)
            .putString(HaziraAttendanceWidget.KEY_ARRIVAL_ISO, arrivalIso)
            .putString(HaziraAttendanceWidget.KEY_EXIT_ISO, exitIso)
            .putBoolean(HaziraAttendanceWidget.KEY_USE_24H, Boolean.TRUE.equals(use24Hour))
            .apply();

        HaziraAttendanceWidget.scheduleMidnightReset(context);
        HaziraAttendanceWidget.updateAllWidgets(context);
        call.resolve();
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
        call.resolve(result);
    }
}
