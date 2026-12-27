#!/usr/bin/env python3
"""
Copy native HAZIRA KHATA home screen widget (with full Shape Clock customization),
Capacitor bridge plugin, official clean Clock Check adaptive launcher icon,
and seamless edge-to-edge Android status bar blending into the generated Capacitor project.
"""
from pathlib import Path
import os
import re
import shutil
from xml.sax.saxutils import escape as xml_escape

ROOT = Path(".")
NATIVE_SRC = ROOT / "android-native"
ANDROID_MAIN = ROOT / "android" / "app" / "src" / "main"
JAVA_PKG_DIR = ANDROID_MAIN / "java" / "com" / "hazirakhata" / "app"
RES_DIR = ANDROID_MAIN / "res"


CAPACITOR_LOGO_PATH = (
    "M24,3.7L18.234,9.466L23.959,15.202L20.246,18.914L5.073,3.742L8.786,0.03"
    "L14.522,5.756L20.284,0L24,3.7Z"
    "M0.029,8.785L3.742,5.072L18.915,20.245L15.202,23.959L9.47,18.233L3.7,24"
    "L0,20.285L5.754,14.521L0.029,8.785Z"
)

# Exact 8-vertex polygons of the two opposing T-like shapes (0..24 coordinate box)
CAPACITOR_POLYGONS = [
    [
        (24.0, 3.7),
        (18.234, 9.466),
        (23.959, 15.202),
        (20.246, 18.914),
        (5.073, 3.742),
        (8.786, 0.03),
        (14.522, 5.756),
        (20.284, 0.0),
    ],
    [
        (0.029, 8.785),
        (3.742, 5.072),
        (18.915, 20.245),
        (15.202, 23.959),
        (9.47, 18.233),
        (3.7, 24.0),
        (0.0, 20.285),
        (5.754, 14.521),
    ],
]


def _point_in_poly(x: float, y: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y):
            x_int = (xj - xi) * (y - yi) / (yj - yi) + xi
            if x < x_int:
                inside = not inside
        j = i
    return inside


def _dist_to_poly_edges(x: float, y: float, poly: list[tuple[float, float]]) -> float:
    best_sq = 1e9
    n = len(poly)
    for i in range(n):
        ax, ay = poly[i]
        bx, by = poly[(i + 1) % n]
        abx = bx - ax
        aby = by - ay
        ab_len_sq = abx * abx + aby * aby
        t = ((x - ax) * abx + (y - ay) * aby) / ab_len_sq if ab_len_sq > 0 else 0.0
        if t < 0.0:
            t = 0.0
        elif t > 1.0:
            t = 1.0
        dx = x - (ax + t * abx)
        dy = y - (ay + t * aby)
        d_sq = dx * dx + dy * dy
        if d_sq < best_sq:
            best_sq = d_sq
    return best_sq ** 0.5


def _write_png_rgba(path: Path, width: int, height: int, raw_rows: bytes) -> None:
    import struct
    import zlib

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(raw_rows, level=6)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")
    path.write_bytes(png)


def _render_icon_png(path: Path, size: int, logo_scale_frac: float, round_mask: bool = False, transparent_bg: bool = False) -> None:
    import math

    scale = (size * logo_scale_frac) / 24.0
    offset = (size - 24.0 * scale) * 0.5
    inv_scale = 1.0 / scale
    half = size * 0.5
    max_r = size * 0.5 - 1.0

    # Precompute gradient and glow constants
    bg_r0, bg_g0, bg_b0 = 6.0, 16.0, 36.0     # #061024
    bg_r1, bg_g1, bg_b1 = 13.0, 34.0, 70.0    # #0D2246
    fg_r, fg_g, fg_b = 89.0, 196.0, 255.0     # #59C4FF
    gl_r, gl_g, gl_b = 42.0, 174.0, 255.0     # #2AAEFF

    aa_width = 0.75 * inv_scale
    glow_sigma1 = 1.65
    glow_sigma2 = 4.2
    rows = bytearray()

    for py in range(size):
        rows.append(0)  # PNG filter type 0
        ly = (py + 0.5 - offset) * inv_scale
        vy = (py + 0.5) / size
        for px in range(size):
            if round_mask:
                r_dist = math.hypot(px + 0.5 - half, py + 0.5 - half)
                mask_a = max(0.0, min(1.0, (max_r + 0.5 - r_dist)))
                if mask_a <= 0.0:
                    rows.extend((0, 0, 0, 0))
                    continue
            else:
                mask_a = 1.0

            lx = (px + 0.5 - offset) * inv_scale
            vx = (px + 0.5) / size

            # Minimum signed distance to either T-like shape
            min_edge = 1e9
            inside = False
            for poly in CAPACITOR_POLYGONS:
                d = _dist_to_poly_edges(lx, ly, poly)
                if d < min_edge:
                    min_edge = d
                if not inside and _point_in_poly(lx, ly, poly):
                    inside = True

            sdf = -min_edge if inside else min_edge

            # Soft glowing halo directly around the T-like shapes
            pos_d = 0.0 if inside else min_edge
            g1 = math.exp(-(pos_d * pos_d) / (2.0 * glow_sigma1 * glow_sigma1)) * 0.42
            g2 = math.exp(-(pos_d * pos_d) / (2.0 * glow_sigma2 * glow_sigma2)) * 0.24
            glow_a = min(1.0, g1 + g2)

            # Ambient soft center glow behind logo
            cd = math.hypot((px + 0.5 - half) / half, (py + 0.5 - half) / half)
            amb = max(0.0, 1.0 - cd / 0.85)
            amb_a = (amb * amb) * 0.16

            # Crisp anti-aliased T-shape coverage
            fg_a = max(0.0, min(1.0, 0.5 - sdf / (aa_width * 2.0)))

            if transparent_bg:
                # Composite glow + crisp foreground onto transparent canvas
                out_a = min(1.0, glow_a + amb_a)
                if out_a > 1e-4:
                    cr, cg, cb = gl_r, gl_g, gl_b
                else:
                    cr = cg = cb = 0.0
                if fg_a > 0.0:
                    new_a = fg_a + out_a * (1.0 - fg_a)
                    cr = (fg_r * fg_a + cr * out_a * (1.0 - fg_a)) / new_a
                    cg = (fg_g * fg_a + cg * out_a * (1.0 - fg_a)) / new_a
                    cb = (fg_b * fg_a + cb * out_a * (1.0 - fg_a)) / new_a
                    out_a = new_a
                rows.extend((int(round(cr)), int(round(cg)), int(round(cb)), int(round(out_a * 255.0))))
            else:
                t = 0.5 * (vx + vy)
                br = bg_r0 + (bg_r1 - bg_r0) * t
                bg = bg_g0 + (bg_g1 - bg_g0) * t
                bb = bg_b0 + (bg_b1 - bg_b0) * t
                # Blend ambient + shape glow
                ga = min(1.0, amb_a + glow_a)
                br = br * (1.0 - ga) + gl_r * ga
                bg = bg * (1.0 - ga) + gl_g * ga
                bb = bb * (1.0 - ga) + gl_b * ga
                # Blend crisp T-shapes on top
                br = br * (1.0 - fg_a) + fg_r * fg_a
                bg = bg * (1.0 - fg_a) + fg_g * fg_a
                bb = bb * (1.0 - fg_a) + fg_b * fg_a
                rows.extend((
                    int(max(0, min(255, round(br)))),
                    int(max(0, min(255, round(bg)))),
                    int(max(0, min(255, round(bb)))),
                    int(max(0, min(255, round(mask_a * 255.0)))),
                ))

    _write_png_rgba(path, size, size, bytes(rows))


def install_official_app_icon() -> None:
    """
    Install the EXACT Capacitor T-like logo on a dark navy blue gradient background
    with a subtle blue/cyan glow around the T-like shapes.
    Replaces both adaptive XML layers (fixing Capacitor's opaque white foreground PNG)
    and all legacy mipmap PNGs so every Android launcher renders it identically.
    """
    mipmap_any = RES_DIR / "mipmap-anydpi-v26"
    drawable_dir = RES_DIR / "drawable"
    values_dir = RES_DIR / "values"

    for d in (mipmap_any, drawable_dir, values_dir):
        d.mkdir(parents=True, exist_ok=True)

    # Dark navy blue gradient background drawable
    bg_drawable_xml = """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <gradient
        android:angle="315"
        android:startColor="#061024"
        android:endColor="#0D2246"
        android:type="linear" />
</shape>
"""
    (drawable_dir / "hazira_icon_bg.xml").write_text(bg_drawable_xml, encoding="utf-8")

    # Pure transparent foreground vector drawable with exact T-like shapes + soft layered glow
    fg_drawable_xml = f"""<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">

    <!-- Subtle ambient circular glow behind the center -->
    <path
        android:fillColor="#0E2AAEFF"
        android:pathData="M54,18 A36,36 0 1,0 54,90 A36,36 0 1,0 54,18 Z" />
    <path
        android:fillColor="#142AAEFF"
        android:pathData="M54,28 A26,26 0 1,0 54,80 A26,26 0 1,0 54,28 Z" />
    <path
        android:fillColor="#183CC0FF"
        android:pathData="M54,37 A17,17 0 1,0 54,71 A17,17 0 1,0 54,37 Z" />

    <group
        android:translateX="30"
        android:translateY="30"
        android:scaleX="2.0"
        android:scaleY="2.0">
        <!-- Layered soft glow halo around the exact T-like shapes -->
        <path
            android:pathData="{CAPACITOR_LOGO_PATH}"
            android:strokeColor="#22A8FF"
            android:strokeAlpha="0.12"
            android:strokeWidth="3.8"
            android:strokeLineCap="round"
            android:strokeLineJoin="round" />
        <path
            android:pathData="{CAPACITOR_LOGO_PATH}"
            android:strokeColor="#2FB8FF"
            android:strokeAlpha="0.22"
            android:strokeWidth="2.2"
            android:strokeLineCap="round"
            android:strokeLineJoin="round" />
        <path
            android:pathData="{CAPACITOR_LOGO_PATH}"
            android:strokeColor="#56C8FF"
            android:strokeAlpha="0.34"
            android:strokeWidth="1.0"
            android:strokeLineCap="round"
            android:strokeLineJoin="round" />
        <!-- Exact crisp T-like shapes -->
        <path
            android:fillColor="#59C4FF"
            android:pathData="{CAPACITOR_LOGO_PATH}" />
    </group>
</vector>
"""
    (drawable_dir / "hazira_icon_fg.xml").write_text(fg_drawable_xml, encoding="utf-8")

    # Override ic_launcher_background color/drawable in case any template references it
    (values_dir / "ic_launcher_background.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#061024</color>\n</resources>\n',
        encoding="utf-8",
    )
    ic_bg_drawable = drawable_dir / "ic_launcher_background.xml"
    if ic_bg_drawable.exists():
        ic_bg_drawable.write_text(bg_drawable_xml, encoding="utf-8")

    # Explicitly point adaptive icons to our navy background AND transparent glowing foreground
    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/hazira_icon_bg" />
    <foreground android:drawable="@drawable/hazira_icon_fg" />
</adaptive-icon>
"""
    for xml_name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        (mipmap_any / xml_name).write_text(adaptive_xml, encoding="utf-8")

    # Also regenerate all mipmap density PNGs so no launcher can ever fall back to Capacitor's white icon
    legacy_sizes = {
        "mipmap-mdpi": (48, 108),
        "mipmap-hdpi": (72, 162),
        "mipmap-xhdpi": (96, 216),
        "mipmap-xxhdpi": (144, 324),
        "mipmap-xxxhdpi": (192, 432),
    }
    for folder, (legacy_px, fg_px) in legacy_sizes.items():
        d = RES_DIR / folder
        d.mkdir(parents=True, exist_ok=True)
        _render_icon_png(d / "ic_launcher.png", legacy_px, logo_scale_frac=0.56, round_mask=False, transparent_bg=False)
        _render_icon_png(d / "ic_launcher_round.png", legacy_px, logo_scale_frac=0.56, round_mask=True, transparent_bg=False)
        _render_icon_png(d / "ic_launcher_foreground.png", fg_px, logo_scale_frac=48.0 / 108.0, round_mask=False, transparent_bg=True)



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


def write_update_provider_paths() -> None:
    xml_dir = RES_DIR / "xml"
    xml_dir.mkdir(parents=True, exist_ok=True)
    paths_xml = """<?xml version="1.0" encoding="utf-8"?>
<paths>
    <cache-path name="updates" path="updates/" />
</paths>
"""
    (xml_dir / "hazira_update_paths.xml").write_text(paths_xml, encoding="utf-8")


def upsert_string_resource(strings_path: Path, name: str, value: str) -> None:
    if not strings_path.exists():
        return
    escaped = xml_escape(value)
    content = strings_path.read_text(encoding="utf-8")
    pattern = re.compile(rf'(<string\s+name="{re.escape(name)}"[^>]*>)(.*?)(</string>)', re.DOTALL)
    if pattern.search(content):
        updated = pattern.sub(lambda m: f"{m.group(1)}{escaped}{m.group(3)}", content, count=1)
    else:
        updated = content.replace(
            "</resources>",
            f'    <string name="{name}">{escaped}</string>\n</resources>',
        )
    strings_path.write_text(updated, encoding="utf-8")


def patch_app_build_gradle() -> None:
    gradle_path = ROOT / "android" / "app" / "build.gradle"
    if not gradle_path.exists():
        return
    text = gradle_path.read_text(encoding="utf-8")

    version_code_raw = os.environ.get("APP_VERSION_CODE", "").strip()
    if version_code_raw.isdigit() and int(version_code_raw) > 0:
        text = re.sub(
            r"(\bversionCode\s+)\d+",
            rf"\g<1>{int(version_code_raw)}",
            text,
            count=1,
        )

    version_name = os.environ.get("APP_VERSION_NAME", "").strip()
    if version_name:
        safe_name = version_name.replace('"', "")
        text = re.sub(
            r'(\bversionName\s+)"[^"]*"',
            rf'\g<1>"{safe_name}"',
            text,
            count=1,
        )

    # Wire optional persistent release signing when CI supplies keystore env vars
    if os.environ.get("ANDROID_KEYSTORE_PATH", "").strip():
        if "haziraRelease" not in text:
            signing_block = """    signingConfigs {
        haziraRelease {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
    }

    buildTypes {"""
            text = re.sub(r"\bbuildTypes\s*\{", signing_block, text, count=1)

        if "signingConfig signingConfigs.haziraRelease" not in text:
            text = re.sub(
                r"(\brelease\s*\{)",
                r"\1\n            signingConfig signingConfigs.haziraRelease",
                text,
                count=1,
            )

    gradle_path.write_text(text, encoding="utf-8")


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
    write_update_provider_paths()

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
            // Track pending widget ID so Save Widget commits RESULT_OK and finishes back to Home screen
            HaziraWidgetBridgePlugin.pendingAppWidgetId = widgetId;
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

    # Add widget description and GitHub repo strings
    strings_path = RES_DIR / "values" / "strings.xml"
    if strings_path.exists():
        upsert_string_resource(
            strings_path,
            "hazira_widget_description",
            "Customizable Shape Clock Entry & Exit widget with daily midnight reset.",
        )
        upsert_string_resource(
            strings_path,
            "hazira_github_repo",
            os.environ.get("APP_GITHUB_REPO", "").strip(),
        )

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
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/hazira_widget_info" />
        </receiver>
    </application>"""
        manifest_xml = manifest_xml.replace("</application>", receiver_block)

    for perm_name in (
        "android.permission.INTERNET",
        "android.permission.REQUEST_INSTALL_PACKAGES",
    ):
        if perm_name not in manifest_xml:
            manifest_xml = manifest_xml.replace(
                "<application",
                f'    <uses-permission android:name="{perm_name}" />\n\n    <application',
                1,
            )

    if "updateprovider" not in manifest_xml:
        provider_block = """
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="${applicationId}.updateprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/hazira_update_paths" />
        </provider>
    </application>"""
        manifest_xml = manifest_xml.replace("</application>", provider_block, 1)

    manifest_path.write_text(manifest_xml, encoding="utf-8")
    patch_app_build_gradle()

    print("Registered customizable Shape Clock widget, official Clock Check icon, edge-to-edge status bar, and in-app updater successfully.")


if __name__ == "__main__":
    main()
