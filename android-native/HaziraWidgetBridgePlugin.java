package com.hazirakhata.app;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.view.Window;

import androidx.core.content.FileProvider;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(name = "HaziraWidgetBridge")
public class HaziraWidgetBridgePlugin extends Plugin {

    public static volatile String pendingTab = null;
    public static volatile int pendingAppWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID;
    private static volatile boolean updateDownloading = false;
    private static final String UPDATE_DIR_NAME = "updates";
    private static final String UPDATE_APK_NAME = "hazira-update.apk";
    private static final int MAX_REDIRECTS = 6;
    private static final long MAX_APK_BYTES = 150L * 1024L * 1024L;
    private static final Set<String> ALLOWED_UPDATE_HOSTS = new HashSet<>(Arrays.asList(
        "github.com",
        "api.github.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
        "github-releases.githubusercontent.com"
    ));

    private static boolean isTrustedUpdateUrl(String rawUrl) {
        if (rawUrl == null) return false;
        try {
            URL parsed = new URL(rawUrl);
            if (!"https".equalsIgnoreCase(parsed.getProtocol())) return false;
            String host = parsed.getHost();
            return host != null && ALLOWED_UPDATE_HOSTS.contains(host.toLowerCase(Locale.US));
        } catch (Exception ignored) {
            return false;
        }
    }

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

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        Context context = getContext();
        String pkgName = context.getPackageName();
        String versionName = "";
        long versionCode = 0L;
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(pkgName, 0);
            if (info.versionName != null) {
                versionName = info.versionName;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                versionCode = info.getLongVersionCode();
            } else {
                versionCode = info.versionCode;
            }
        } catch (PackageManager.NameNotFoundException ignored) {
            // Keep defaults
        }

        String githubRepo = "";
        int resId = context.getResources().getIdentifier("hazira_github_repo", "string", pkgName);
        if (resId != 0) {
            String value = context.getString(resId);
            if (value != null) {
                githubRepo = value.trim();
            }
        }

        JSObject result = new JSObject();
        result.put("versionName", versionName);
        result.put("versionCode", versionCode);
        result.put("packageName", pkgName);
        result.put("githubRepo", githubRepo);
        call.resolve(result);
    }

    @PluginMethod
    public void installApkUpdate(PluginCall call) {
        String downloadUrl = call.getString("downloadUrl", "");
        if (downloadUrl == null || downloadUrl.trim().isEmpty()) {
            call.reject("Missing update download URL.");
            return;
        }
        final String initialUrl = downloadUrl.trim();
        if (!isTrustedUpdateUrl(initialUrl)) {
            call.reject("Update URL must be an HTTPS GitHub release link.");
            return;
        }
        if (updateDownloading) {
            call.reject("An update download is already in progress.");
            return;
        }

        final Context context = getContext().getApplicationContext();
        updateDownloading = true;
        emitUpdateProgress("downloading", 0);

        new Thread(() -> {
            HttpURLConnection conn = null;
            InputStream in = null;
            FileOutputStream out = null;
            File updatesDir = new File(context.getCacheDir(), UPDATE_DIR_NAME);
            File partFile = new File(updatesDir, UPDATE_APK_NAME + ".part");
            File apkFile = new File(updatesDir, UPDATE_APK_NAME);

            try {
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    throw new IllegalStateException("Could not prepare update folder.");
                }
                if (partFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    partFile.delete();
                }

                String currentUrl = initialUrl;
                int responseCode = -1;
                for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
                    if (!isTrustedUpdateUrl(currentUrl)) {
                        throw new IllegalStateException("Untrusted update redirect blocked.");
                    }
                    URL url = new URL(currentUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(20000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("User-Agent", "HAZIRA-KHATA-Updater");
                    conn.setRequestProperty("Accept", "application/vnd.android.package-archive, application/octet-stream, */*");
                    conn.connect();

                    responseCode = conn.getResponseCode();
                    if (responseCode == HttpURLConnection.HTTP_MOVED_PERM
                        || responseCode == HttpURLConnection.HTTP_MOVED_TEMP
                        || responseCode == HttpURLConnection.HTTP_SEE_OTHER
                        || responseCode == 307
                        || responseCode == 308) {
                        String location = conn.getHeaderField("Location");
                        conn.disconnect();
                        conn = null;
                        if (location == null || location.trim().isEmpty()) {
                            throw new IllegalStateException("Redirect location was empty.");
                        }
                        URL next = new URL(url, location.trim());
                        currentUrl = next.toString();
                        continue;
                    }
                    break;
                }

                if (conn == null || responseCode != HttpURLConnection.HTTP_OK) {
                    throw new IllegalStateException("Download failed with HTTP " + responseCode + ".");
                }

                long totalLength = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                    ? conn.getContentLengthLong()
                    : conn.getContentLength();
                if (totalLength > MAX_APK_BYTES) {
                    throw new IllegalStateException("Update file exceeded the 150 MB safety limit.");
                }

                in = conn.getInputStream();
                out = new FileOutputStream(partFile);
                byte[] buffer = new byte[16 * 1024];
                long downloaded = 0L;
                int lastPercent = -1;
                long lastEmitMs = 0L;
                int read;
                while ((read = in.read(buffer)) != -1) {
                    downloaded += read;
                    if (downloaded > MAX_APK_BYTES) {
                        throw new IllegalStateException("Update file exceeded the 150 MB safety limit.");
                    }
                    out.write(buffer, 0, read);
                    if (totalLength > 0) {
                        int percent = (int) Math.min(100L, (downloaded * 100L) / totalLength);
                        long nowMs = System.currentTimeMillis();
                        if (percent >= lastPercent + 2 || percent == 100 || nowMs - lastEmitMs >= 250L) {
                            lastPercent = percent;
                            lastEmitMs = nowMs;
                            emitUpdateProgress("downloading", percent);
                        }
                    }
                }
                out.flush();
                out.close();
                out = null;
                in.close();
                in = null;

                if (downloaded <= 0L) {
                    throw new IllegalStateException("Downloaded APK file was empty.");
                }

                if (apkFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    apkFile.delete();
                }
                if (!partFile.renameTo(apkFile)) {
                    throw new IllegalStateException("Could not finalize downloaded APK.");
                }

                emitUpdateProgress("ready", 100);
                launchApkInstaller(context, apkFile, call);
            } catch (Exception e) {
                if (partFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    partFile.delete();
                }
                String msg = e.getMessage() != null && !e.getMessage().isEmpty()
                    ? e.getMessage()
                    : "Unable to download update APK.";
                emitUpdateProgress("error", 0);
                call.reject(msg);
            } finally {
                try {
                    if (out != null) out.close();
                } catch (Exception ignored) {}
                try {
                    if (in != null) in.close();
                } catch (Exception ignored) {}
                if (conn != null) conn.disconnect();
                updateDownloading = false;
            }
        }).start();
    }

    @PluginMethod
    public void retryInstallUpdate(PluginCall call) {
        Context context = getContext().getApplicationContext();
        File apkFile = new File(new File(context.getCacheDir(), UPDATE_DIR_NAME), UPDATE_APK_NAME);
        if (!apkFile.exists() || apkFile.length() <= 0L) {
            call.reject("No downloaded update found. Please download the update again.");
            return;
        }
        launchApkInstaller(context, apkFile, call);
    }

    private void emitUpdateProgress(String status, int percent) {
        JSObject payload = new JSObject();
        payload.put("status", status);
        payload.put("percent", percent);
        notifyListeners("updateProgress", payload);
    }

    private void launchApkInstaller(Context context, File apkFile, PluginCall call) {
        Runnable action = () -> {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !context.getPackageManager().canRequestPackageInstalls()) {
                    Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + context.getPackageName())
                    );
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(permIntent);
                    emitUpdateProgress("permission_required", 100);
                    JSObject result = new JSObject();
                    result.put("status", "permission_required");
                    call.resolve(result);
                    return;
                }

                Uri apkUri = FileProvider.getUriForFile(
                    context,
                    context.getPackageName() + ".updateprovider",
                    apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(installIntent);
                emitUpdateProgress("installing", 100);
                JSObject result = new JSObject();
                result.put("status", "installing");
                call.resolve(result);
            } catch (Exception e) {
                emitUpdateProgress("error", 100);
                String msg = e.getMessage() != null && !e.getMessage().isEmpty()
                    ? e.getMessage()
                    : "Unable to open Android package installer.";
                call.reject(msg);
            }
        };

        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(action);
        } else {
            action.run();
        }
    }
}
