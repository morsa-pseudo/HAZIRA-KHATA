#!/usr/bin/env python3
"""
Copy native HAZIRA KHATA home screen widget, Capacitor bridge plugin,
and Android status-bar safe-area configuration into the generated Capacitor project.
"""
from pathlib import Path
import shutil

ROOT = Path(".")
NATIVE_SRC = ROOT / "android-native"
ANDROID_MAIN = ROOT / "android" / "app" / "src" / "main"
JAVA_PKG_DIR = ANDROID_MAIN / "java" / "com" / "hazirakhata" / "app"
RES_DIR = ANDROID_MAIN / "res"

def main() -> None:
    JAVA_PKG_DIR.mkdir(parents=True, exist_ok=True)
    for java_name in ("HaziraAttendanceWidget.java", "HaziraWidgetBridgePlugin.java"):
        shutil.copy2(NATIVE_SRC / java_name, JAVA_PKG_DIR / java_name)

    # Copy widget layout, xml, and drawables
    for sub in ("layout", "xml", "drawable"):
        dest = RES_DIR / sub
        dest.mkdir(parents=True, exist_ok=True)
        for src_file in (NATIVE_SRC / "res" / sub).glob("*.xml"):
            shutil.copy2(src_file, dest / src_file.name)

    # Write clean MainActivity.java that registers the widget bridge plugin
    # and keeps the WebView cleanly below the Android status bar
    main_activity = """package com.hazirakhata.app;

import android.os.Bundle;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HaziraWidgetBridgePlugin.class);
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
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
                '    <string name="hazira_widget_description">Quick Entry and Exit attendance widget with daily midnight reset.</string>\n</resources>',
            )
            strings_path.write_text(strings_xml, encoding="utf-8")

    # Register AppWidget receiver inside AndroidManifest.xml
    manifest_path = ANDROID_MAIN / "AndroidManifest.xml"
    manifest_xml = manifest_path.read_text(encoding="utf-8")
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
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/hazira_widget_info" />
        </receiver>
    </application>"""
        manifest_xml = manifest_xml.replace("</application>", receiver_block)
        manifest_path.write_text(manifest_xml, encoding="utf-8")

    # Prevent Android 15+ forced edge-to-edge collision with the status bar
    styles_v35_dir = RES_DIR / "values-v35"
    styles_v35_dir.mkdir(parents=True, exist_ok=True)
    styles_v35_xml = """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:windowOptOutEdgeToEdgeEnforcement">true</item>
        <item name="android:background">@null</item>
    </style>
</resources>
"""
    (styles_v35_dir / "styles.xml").write_text(styles_v35_xml, encoding="utf-8")

    print("Registered HaziraAttendanceWidget, HaziraWidgetBridgePlugin, and status bar insets successfully.")

if __name__ == "__main__":
    main()
