#!/usr/bin/env python3
"""
Copy native HAZIRA KHATA home screen widget (with full Shape Clock customization),
Capacitor bridge plugin, official clean Clock Check adaptive launcher icon,
and seamless edge-to-edge Android status bar blending into the generated Capacitor project.
"""
from pathlib import Path
import shutil

ROOT = Path(".")
NATIVE_SRC = ROOT / "android-native"
IMAGES_DIR = ROOT / "src" / "assets" / "images"
APP_ICON_FILE = "icon_clock_check_clean_1798107032090.jpg"
ANDROID_MAIN = ROOT / "android" / "app" / "src" / "main"
JAVA_PKG_DIR = ANDROID_MAIN / "java" / "com" / "hazirakhata" / "app"
RES_DIR = ANDROID_MAIN / "res"


def install_official_app_icon() -> None:
    src_img = IMAGES_DIR / APP_ICON_FILE
    if not src_img.exists():
        print(f"Warning: official icon source missing: {src_img}")
        return

    mipmap_xxx = RES_DIR / "mipmap-xxxhdpi"
    mipmap_any = RES_DIR / "mipmap-anydpi-v26"
    drawable_nodpi = RES_DIR / "drawable-nodpi"
    values_dir = RES_DIR / "values"

    for d in (mipmap_xxx, mipmap_any, drawable_nodpi, values_dir):
        d.mkdir(parents=True, exist_ok=True)

    # Dark navy fallback background behind adaptive foreground
    colors_path = values_dir / "colors.xml"
    color_entry = '    <color name="hazira_icon_bg">#071124</color>\n'
    if colors_path.exists():
        colors_xml = colors_path.read_text(encoding="utf-8")
        if "hazira_icon_bg" not in colors_xml:
            colors_xml = colors_xml.replace("</resources>", f"{color_entry}</resources>")
            colors_path.write_text(colors_xml, encoding="utf-8")
    else:
        colors_path.write_text(
            f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n{color_entry}</resources>\n',
            encoding="utf-8",
        )

    # Remove Capacitor's placeholder mipmap PNGs across older density buckets
    for old_dir in RES_DIR.glob("mipmap-*"):
        if old_dir.name == "mipmap-anydpi-v26":
            continue
        for old_name in ("ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"):
            old_file = old_dir / old_name
            if old_file.exists():
                old_file.unlink()

    shutil.copy2(src_img, drawable_nodpi / "hazira_icon_raw.jpg")
    shutil.copy2(src_img, mipmap_xxx / "ic_launcher.jpg")
    shutil.copy2(src_img, mipmap_xxx / "ic_launcher_round.jpg")

    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/hazira_icon_bg" />
    <foreground android:drawable="@drawable/hazira_icon_raw" />
</adaptive-icon>
"""
    (mipmap_any / "ic_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
    (mipmap_any / "ic_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")


def write_edge_to_edge_styles() -> None:
    edge_styles_xml = """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
        <item name="android:windowDrawsSystemBarBackgrounds">true</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
    </style>
</resources>
"""
    styles_v35_dir = RES_DIR / "values-v35"
    styles_v35_dir.mkdir(parents=True, exist_ok=True)
    (styles_v35_dir / "styles.xml").write_text(edge_styles_xml, encoding="utf-8")

    styles_v28_dir = RES_DIR / "values-v28"
    styles_v28_dir.mkdir(parents=True, exist_ok=True)
    (styles_v28_dir / "styles.xml").write_text(edge_styles_xml, encoding="utf-8")


def main() -> None:
    JAVA_PKG_DIR.mkdir(parents=True, exist_ok=True)
    for java_name in (
        "HaziraWidgetShapes.java",
        "HaziraAttendanceWidget.java",
        "HaziraWidgetBridgePlugin.java",
    ):
        shutil.copy2(NATIVE_SRC / java_name, JAVA_PKG_DIR / java_name)

    # Copy widget layout, xml, and drawables
    for sub in ("layout", "xml", "drawable"):
        dest = RES_DIR / sub
        dest.mkdir(parents=True, exist_ok=True)
        for src_file in (NATIVE_SRC / "res" / sub).glob("*.xml"):
            shutil.copy2(src_file, dest / src_file.name)

    install_official_app_icon()
    write_edge_to_edge_styles()

    # MainActivity: true seamless edge-to-edge blending behind status & nav bars,
    # forwarding exact status/cutout insets into CSS variables (--native-safe-top/bottom),
    # plus handling home screen widget reconfigure/Settings launch intent.
    main_activity = """package com.hazirakhata.app;

import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private int lastTopDp = 0;
    private int lastBottomDp = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HaziraWidgetBridgePlugin.class);
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }

        handleWidgetIntent(getIntent());

        View rootView = findViewById(android.R.id.content);
        if (rootView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, insets) -> {
                Insets bars = insets.getInsets(
                    WindowInsetsCompat.Type.statusBars()
                        | WindowInsetsCompat.Type.displayCutout()
                        | WindowInsetsCompat.Type.navigationBars()
                );
                float density = getResources().getDisplayMetrics().density;
                lastTopDp = Math.round(bars.top / density);
                lastBottomDp = Math.round(bars.bottom / density);
                pushInsetsToWebView();
                return insets;
            });
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleWidgetIntent(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        pushInsetsToWebView();
    }

    private void pushInsetsToWebView() {
        if (bridge == null) return;
        WebView webView = bridge.getWebView();
        if (webView == null) return;
        final String js = String.format(
            java.util.Locale.US,
            "document.documentElement.style.setProperty('--native-safe-top','%dpx');document.documentElement.style.setProperty('--native-safe-bottom','%dpx');",
            lastTopDp, lastBottomDp
        );
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private void handleWidgetIntent(Intent intent) {
        if (intent == null) return;
        int widgetId = intent.getIntExtra(
            AppWidgetManager.EXTRA_APPWIDGET_ID,
            AppWidgetManager.INVALID_APPWIDGET_ID
        );
        if (widgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
            // Confirm widget placement right away so backing out still keeps the widget on Home screen
            Intent resultValue = new Intent();
            resultValue.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
            setResult(RESULT_OK, resultValue);
            HaziraWidgetBridgePlugin.pendingTab = "widget";
            return;
        }
        String openTab = intent.getStringExtra("open_tab");
        if (openTab != null && !openTab.isEmpty()) {
            HaziraWidgetBridgePlugin.pendingTab = openTab;
        }
    }
}
"""
    (JAVA_PKG_DIR / "MainActivity.java").write_text(main_activity, encoding="utf-8")

    # Add widget description string
    strings_path = RES_DIR / "values" / "strings.xml"
    if strings_path.exists():
        strings_xml = strings_path.read_text(encoding="utf-8")
        if "hazira_widget_description" not in strings_xml:
            strings_xml = strings_xml.replace(
                "</resources>",
                '    <string name="hazira_widget_description">Customizable Shape Clock Entry &amp; Exit widget with daily midnight reset.</string>\n</resources>',
            )
            strings_path.write_text(strings_xml, encoding="utf-8")

    # Register AppWidget receiver and APPWIDGET_CONFIGURE filter inside AndroidManifest.xml
    manifest_path = ANDROID_MAIN / "AndroidManifest.xml"
    manifest_xml = manifest_path.read_text(encoding="utf-8")

    if "android.appwidget.action.APPWIDGET_CONFIGURE" not in manifest_xml:
        configure_filter = """            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_CONFIGURE" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
        </activity>"""
        manifest_xml = manifest_xml.replace("</activity>", configure_filter, 1)

    if "HaziraAttendanceWidget" not in manifest_xml:
        receiver_block = """
        <receiver
            android:name=".HaziraAttendanceWidget"
            android:exported="true"
            android:label="@string/app_name">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.hazirakhata.app.ACTION_RECORD_ENTRY" />
                <action android:name="com.hazirakhata.app.ACTION_RECORD_EXIT" />
                <action android:name="com.hazirakhata.app.ACTION_MIDNIGHT_RESET" />
                <action android:name="com.hazirakhata.app.ACTION_ANALOG_TICK" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/hazira_widget_info" />
        </receiver>
    </application>"""
        manifest_xml = manifest_xml.replace("</application>", receiver_block)

    manifest_path.write_text(manifest_xml, encoding="utf-8")

    print("Registered customizable Shape Clock widget, official Clock Check icon, and edge-to-edge status bar successfully.")


if __name__ == "__main__":
    main()
