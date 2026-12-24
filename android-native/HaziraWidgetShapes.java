package com.hazirakhata.app;

import android.graphics.Path;
import android.graphics.RectF;

/**
 * Pure procedural android.graphics.Path generator matching
 * src/components/ExpressiveShapes.tsx 1-to-1 in a 100x100 coordinate space.
 */
public final class HaziraWidgetShapes {

    private HaziraWidgetShapes() {
    }

    public static Path buildShapePath(String shapeId, float size) {
        Path path;
        if (shapeId == null) shapeId = "cookie9";
        switch (shapeId) {
            case "circle":
                path = new Path();
                path.addCircle(50f, 50f, 46f, Path.Direction.CW);
                break;
            case "squircle":
                path = buildSuperellipse(45f, 45f, 3.6f);
                break;
            case "cookie4":
                path = buildWavy(4, 5.2f, 41.5f, 0.9f, (float) (-Math.PI / 4.0));
                break;
            case "cookie6":
                path = buildWavy(6, 4.6f, 42f, 0.85f, (float) (-Math.PI / 2.0));
                break;
            case "cookie7":
                path = buildWavy(7, 4.8f, 42f, 0.85f, (float) (-Math.PI / 2.0));
                break;
            case "cookie12":
                path = buildWavy(12, 3.5f, 43.2f, 0.9f, (float) (-Math.PI / 2.0));
                break;
            case "clover4":
                path = buildWavy(4, 9.5f, 37.5f, 0.72f, (float) (-Math.PI / 4.0));
                break;
            case "softBurst":
                path = buildWavy(10, 6.2f, 40.5f, 0.68f, (float) (-Math.PI / 2.0));
                break;
            case "sunny":
                path = buildWavy(8, 7.6f, 39.2f, 0.62f, (float) (-Math.PI / 2.0));
                break;
            case "flower":
                path = buildWavy(6, 8.2f, 38.5f, 0.65f, (float) (-Math.PI / 2.0));
                break;
            case "arch":
                path = new Path();
                path.moveTo(10f, 52f);
                path.cubicTo(10f, 22f, 26f, 6f, 50f, 6f);
                path.cubicTo(74f, 6f, 90f, 22f, 90f, 52f);
                path.lineTo(90f, 78f);
                path.cubicTo(90f, 88f, 82f, 94f, 72f, 94f);
                path.lineTo(28f, 94f);
                path.cubicTo(18f, 94f, 10f, 88f, 10f, 78f);
                path.close();
                break;
            case "gem":
                path = buildRoundedPolygon(6, 46f, 0.24f, (float) (-Math.PI / 2.0));
                break;
            case "pentagon":
                path = buildRoundedPolygon(5, 46f, 0.28f, (float) (-Math.PI / 2.0));
                break;
            case "slanted":
                path = new Path();
                path.moveTo(22f, 14f);
                path.lineTo(79f, 14f);
                path.cubicTo(91f, 14f, 95f, 24f, 91f, 36f);
                path.lineTo(78f, 76f);
                path.cubicTo(74f, 87f, 66f, 90f, 56f, 90f);
                path.lineTo(21f, 90f);
                path.cubicTo(9f, 90f, 5f, 80f, 9f, 68f);
                path.lineTo(22f, 28f);
                path.cubicTo(25f, 18f, 22f, 14f, 22f, 14f);
                path.close();
                break;
            case "bun":
                path = buildSuperellipse(46f, 40f, 2.7f);
                break;
            case "cookie9":
            default:
                path = buildWavy(9, 4.2f, 42.5f, 0.85f, (float) (-Math.PI / 2.0));
                break;
        }

        android.graphics.Matrix matrix = new android.graphics.Matrix();
        float scale = size / 100f;
        matrix.setScale(scale, scale);
        path.transform(matrix);
        return path;
    }

    public static Path buildRoundedRect(float width, float height, float radius) {
        Path path = new Path();
        path.addRoundRect(new RectF(0f, 0f, width, height), radius, radius, Path.Direction.CW);
        return path;
    }

    private static Path buildWavy(int lobes, float amplitude, float baseRadius, float exponent, float rotationRad) {
        int steps = Math.max(72, lobes * 18);
        float[] xs = new float[steps];
        float[] ys = new float[steps];
        for (int i = 0; i < steps; i++) {
            double theta = (i / (double) steps) * Math.PI * 2.0;
            double wave = Math.cos(lobes * theta);
            double shaped = exponent == 1f
                ? wave
                : Math.signum(wave) * Math.pow(Math.abs(wave), exponent);
            double r = baseRadius + amplitude * shaped;
            double angle = theta + rotationRad;
            xs[i] = (float) (50.0 + r * Math.cos(angle));
            ys[i] = (float) (50.0 + r * Math.sin(angle));
        }
        return catmullRom(xs, ys);
    }

    private static Path buildSuperellipse(float rx, float ry, float n) {
        int steps = 64;
        float[] xs = new float[steps];
        float[] ys = new float[steps];
        for (int i = 0; i < steps; i++) {
            double theta = (i / (double) steps) * Math.PI * 2.0;
            double ct = Math.cos(theta);
            double st = Math.sin(theta);
            xs[i] = (float) (50.0 + Math.signum(ct) * Math.pow(Math.abs(ct), 2.0 / n) * rx);
            ys[i] = (float) (50.0 + Math.signum(st) * Math.pow(Math.abs(st), 2.0 / n) * ry);
        }
        return catmullRom(xs, ys);
    }

    private static Path buildRoundedPolygon(int sides, float radius, float cornerRoundness, float rotationRad) {
        float[] vx = new float[sides];
        float[] vy = new float[sides];
        for (int i = 0; i < sides; i++) {
            double a = rotationRad + (i / (double) sides) * Math.PI * 2.0;
            vx[i] = (float) (50.0 + Math.cos(a) * radius);
            vy[i] = (float) (50.0 + Math.sin(a) * radius);
        }
        Path path = new Path();
        for (int i = 0; i < sides; i++) {
            int prev = (i - 1 + sides) % sides;
            int next = (i + 1) % sides;
            float p1x = vx[i] + (vx[prev] - vx[i]) * cornerRoundness;
            float p1y = vy[i] + (vy[prev] - vy[i]) * cornerRoundness;
            float p2x = vx[i] + (vx[next] - vx[i]) * cornerRoundness;
            float p2y = vy[i] + (vy[next] - vy[i]) * cornerRoundness;
            if (i == 0) {
                path.moveTo(p1x, p1y);
            } else {
                path.lineTo(p1x, p1y);
            }
            path.quadTo(vx[i], vy[i], p2x, p2y);
        }
        path.close();
        return path;
    }

    private static Path catmullRom(float[] xs, float[] ys) {
        int n = xs.length;
        Path path = new Path();
        path.moveTo(xs[0], ys[0]);
        for (int i = 0; i < n; i++) {
            int p0 = (i - 1 + n) % n;
            int p1 = i;
            int p2 = (i + 1) % n;
            int p3 = (i + 2) % n;
            float cp1x = xs[p1] + (xs[p2] - xs[p0]) / 6f;
            float cp1y = ys[p1] + (ys[p2] - ys[p0]) / 6f;
            float cp2x = xs[p2] - (xs[p3] - xs[p1]) / 6f;
            float cp2y = ys[p2] - (ys[p3] - ys[p1]) / 6f;
            path.cubicTo(cp1x, cp1y, cp2x, cp2y, xs[p2], ys[p2]);
        }
        path.close();
        return path;
    }
}
