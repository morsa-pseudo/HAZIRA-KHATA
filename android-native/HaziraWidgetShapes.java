package com.hazirakhata.app;

import android.graphics.Matrix;
import android.graphics.Path;
import android.graphics.RectF;

/**
 * Pure procedural android.graphics.Path generator implementing ALL 35 official
 * Material 3 Expressive shapes matching src/components/ExpressiveShapes.tsx 1-to-1.
 */
public final class HaziraWidgetShapes {

    private HaziraWidgetShapes() {
    }

    public static Path buildShapePath(String shapeId, float size) {
        if (shapeId == null) shapeId = "cookie9";
        Path path;
        switch (shapeId) {
            case "circle":
                path = new Path();
                path.addCircle(50f, 50f, 46f, Path.Direction.CW);
                break;
            case "square":
            case "squircle":
                path = buildSuperellipse(44f, 44f, 4.2f);
                break;
            case "slanted":
                path = new Path();
                path.moveTo(22f, 12f);
                path.lineTo(80f, 12f);
                path.cubicTo(91f, 12f, 95f, 22f, 91f, 34f);
                path.lineTo(78f, 76f);
                path.cubicTo(74f, 87f, 66f, 90f, 56f, 90f);
                path.lineTo(20f, 90f);
                path.cubicTo(9f, 90f, 5f, 80f, 9f, 68f);
                path.lineTo(22f, 26f);
                path.close();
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
            case "fan":
                path = new Path();
                path.moveTo(50f, 8f);
                path.cubicTo(76f, 8f, 92f, 26f, 92f, 50f);
                path.cubicTo(92f, 60f, 84f, 68f, 74f, 68f);
                path.lineTo(54f, 68f);
                path.cubicTo(46f, 68f, 42f, 74f, 42f, 82f);
                path.cubicTo(42f, 88f, 36f, 92f, 28f, 92f);
                path.cubicTo(16f, 92f, 8f, 76f, 8f, 50f);
                path.cubicTo(8f, 24f, 24f, 8f, 50f, 8f);
                path.close();
                break;
            case "arrow":
                path = new Path();
                path.moveTo(50f, 7f);
                path.cubicTo(56f, 7f, 60f, 11f, 63f, 16f);
                path.lineTo(91f, 74f);
                path.cubicTo(95f, 83f, 88f, 92f, 79f, 90f);
                path.lineTo(55f, 83f);
                path.cubicTo(52f, 82f, 48f, 82f, 45f, 83f);
                path.lineTo(21f, 90f);
                path.cubicTo(12f, 92f, 5f, 83f, 9f, 74f);
                path.lineTo(37f, 16f);
                path.cubicTo(40f, 11f, 44f, 7f, 50f, 7f);
                path.close();
                break;
            case "semiCircle":
                path = new Path();
                path.moveTo(6f, 66f);
                path.cubicTo(6f, 38f, 25f, 22f, 50f, 22f);
                path.cubicTo(75f, 22f, 94f, 38f, 94f, 66f);
                path.cubicTo(94f, 74f, 88f, 78f, 80f, 78f);
                path.lineTo(20f, 78f);
                path.cubicTo(12f, 78f, 6f, 74f, 6f, 66f);
                path.close();
                break;
            case "oval":
                path = new Path();
                path.addOval(new RectF(5f, 18f, 95f, 82f), Path.Direction.CW);
                break;
            case "pill":
                path = new Path();
                path.addRoundRect(new RectF(2f, 24f, 98f, 76f), 26f, 26f, Path.Direction.CW);
                break;
            case "triangle":
                path = buildRoundedPolygon(3, 49f, 0.2f, (float) (-Math.PI / 2.0));
                break;
            case "diamond":
                path = buildRoundedPolygon(4, 48f, 0.22f, (float) (-Math.PI / 2.0));
                break;
            case "clamShell":
                path = new Path();
                path.moveTo(50f, 14f);
                path.cubicTo(76f, 14f, 93f, 29f, 93f, 50f);
                path.cubicTo(93f, 64f, 84f, 74f, 70f, 74f);
                path.lineTo(58f, 74f);
                path.lineTo(50f, 86f);
                path.lineTo(42f, 74f);
                path.lineTo(30f, 74f);
                path.cubicTo(16f, 74f, 7f, 64f, 7f, 50f);
                path.cubicTo(7f, 29f, 24f, 14f, 50f, 14f);
                path.close();
                break;
            case "pentagon":
                path = buildRoundedPolygon(5, 46f, 0.24f, (float) (-Math.PI / 2.0));
                break;
            case "gem":
                path = buildRoundedPolygon(6, 46f, 0.22f, (float) (-Math.PI / 2.0));
                break;
            case "sunny":
                path = buildWavy(8, 7.6f, 39.2f, 0.62f, (float) (-Math.PI / 2.0));
                break;
            case "verySunny":
                path = buildWavy(8, 10.5f, 36.5f, 0.9f, (float) (-Math.PI / 2.0));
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
            case "ghostish":
                path = new Path();
                path.moveTo(50f, 7f);
                path.cubicTo(74f, 7f, 89f, 24f, 89f, 50f);
                path.lineTo(89f, 80f);
                path.cubicTo(89f, 88f, 82f, 92f, 75f, 88f);
                path.lineTo(65f, 82f);
                path.cubicTo(60f, 79f, 55f, 82f, 50f, 87f);
                path.cubicTo(45f, 82f, 40f, 79f, 35f, 82f);
                path.lineTo(25f, 88f);
                path.cubicTo(18f, 92f, 11f, 88f, 11f, 80f);
                path.lineTo(11f, 50f);
                path.cubicTo(11f, 24f, 26f, 7f, 50f, 7f);
                path.close();
                break;
            case "clover4":
                path = buildWavy(4, 9.5f, 37.5f, 0.72f, (float) (-Math.PI / 4.0));
                break;
            case "clover8":
                path = buildWavy(8, 8.2f, 38.4f, 0.52f, (float) (-Math.PI / 2.0));
                break;
            case "burst":
                path = buildStarBurst(12, 47f, 34f, 0.14f, (float) (-Math.PI / 2.0));
                break;
            case "softBurst":
                path = buildWavy(10, 6.2f, 40.5f, 0.68f, (float) (-Math.PI / 2.0));
                break;
            case "boom":
                path = buildStarBurst(15, 48f, 29f, 0.16f, (float) (-Math.PI / 2.0));
                break;
            case "softBoom":
                path = buildWavy(16, 6.8f, 39.2f, 0.65f, (float) (-Math.PI / 2.0));
                break;
            case "flower":
                path = buildWavy(6, 8.2f, 38.5f, 0.65f, (float) (-Math.PI / 2.0));
                break;
            case "puffy":
                path = buildPuffy(false);
                break;
            case "puffyDiamond":
                path = buildPuffy(true);
                break;
            case "pixelCircle":
                path = new Path();
                path.addRect(29f, 8f, 71f, 19f, Path.Direction.CW);
                path.addRect(18f, 19f, 82f, 29f, Path.Direction.CW);
                path.addRect(8f, 29f, 92f, 71f, Path.Direction.CW);
                path.addRect(18f, 71f, 82f, 81f, Path.Direction.CW);
                path.addRect(29f, 81f, 71f, 92f, Path.Direction.CW);
                break;
            case "pixelTriangle":
                path = new Path();
                path.addRect(43f, 8f, 57f, 22f, Path.Direction.CW);
                path.addRect(32f, 22f, 68f, 36f, Path.Direction.CW);
                path.addRect(22f, 36f, 78f, 50f, Path.Direction.CW);
                path.addRect(12f, 50f, 88f, 66f, Path.Direction.CW);
                path.addRect(6f, 66f, 94f, 88f, Path.Direction.CW);
                break;
            case "bun":
                path = buildSuperellipse(46f, 40f, 2.7f);
                break;
            case "heart":
                path = new Path();
                path.moveTo(50f, 88f);
                path.cubicTo(46f, 88f, 10f, 64f, 10f, 36f);
                path.cubicTo(10f, 19f, 23f, 9f, 36f, 9f);
                path.cubicTo(43f, 9f, 48f, 13f, 50f, 18f);
                path.cubicTo(52f, 13f, 57f, 9f, 64f, 9f);
                path.cubicTo(77f, 9f, 90f, 19f, 90f, 36f);
                path.cubicTo(90f, 64f, 54f, 88f, 50f, 88f);
                path.close();
                break;
            case "cookie9":
            default:
                path = buildWavy(9, 4.2f, 42.5f, 0.85f, (float) (-Math.PI / 2.0));
                break;
        }

        Matrix matrix = new Matrix();
        float scale = size / 100f;
        matrix.setScale(scale, scale);
        path.transform(matrix);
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

    private static Path buildPuffy(boolean vertical) {
        int steps = 96;
        float[] xs = new float[steps];
        float[] ys = new float[steps];
        int lobes = 6;
        float rx = vertical ? 38f : 41f;
        float ry = vertical ? 41f : 36f;
        for (int i = 0; i < steps; i++) {
            double theta = (i / (double) steps) * Math.PI * 2.0;
            double puff = 4.6 * Math.abs(Math.sin((lobes * theta) / 2.0));
            xs[i] = (float) (50.0 + (rx + puff) * Math.cos(theta));
            ys[i] = (float) (50.0 + (ry + puff) * Math.sin(theta));
        }
        return catmullRom(xs, ys);
    }

    private static Path buildStarBurst(int points, float outerRadius, float innerRadius, float roundness, float rotationRad) {
        int total = points * 2;
        float[] vx = new float[total];
        float[] vy = new float[total];
        for (int i = 0; i < total; i++) {
            double a = rotationRad + (i / (double) total) * Math.PI * 2.0;
            float r = (i % 2 == 0) ? outerRadius : innerRadius;
            vx[i] = (float) (50.0 + Math.cos(a) * r);
            vy[i] = (float) (50.0 + Math.sin(a) * r);
        }
        return roundedVertices(vx, vy, roundness);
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
        return roundedVertices(vx, vy, cornerRoundness);
    }

    private static Path roundedVertices(float[] vx, float[] vy, float cornerRoundness) {
        int n = vx.length;
        Path path = new Path();
        for (int i = 0; i < n; i++) {
            int prev = (i - 1 + n) % n;
            int next = (i + 1) % n;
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
