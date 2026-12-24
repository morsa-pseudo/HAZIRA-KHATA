import type { ExpressiveShapeId } from '../types/attendance';

export interface ShapeDefinition {
  id: ExpressiveShapeId;
  name: string;
  path: string;
}

function catmullRomToPath(pts: Array<[number, number]>): string {
  const n = pts.length;
  let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];

    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d + ' Z';
}

function generateWavyPath(
  lobes: number,
  amplitude: number,
  baseRadius: number,
  exponent = 1,
  rotationRad = -Math.PI / 2
): string {
  const steps = Math.max(72, lobes * 18);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const wave = Math.cos(lobes * theta);
    const shaped =
      exponent === 1
        ? wave
        : Math.sign(wave) * Math.pow(Math.abs(wave), exponent);
    const r = baseRadius + amplitude * shaped;
    const angle = theta + rotationRad;
    pts.push([50 + r * Math.cos(angle), 50 + r * Math.sin(angle)]);
  }
  return catmullRomToPath(pts);
}

function generateStarBurstPath(
  points: number,
  outerRadius: number,
  innerRadius: number,
  sharpness = 0.08,
  rotationRad = -Math.PI / 2
): string {
  const total = points * 2;
  const vertices: Array<[number, number]> = [];
  for (let i = 0; i < total; i++) {
    const a = rotationRad + (i / total) * Math.PI * 2;
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    vertices.push([50 + Math.cos(a) * r, 50 + Math.sin(a) * r]);
  }
  return roundedVerticesPath(vertices, sharpness);
}

function generateSuperellipsePath(
  rx: number,
  ry: number,
  n: number,
  rotationRad = 0
): string {
  const steps = 64;
  const pts: Array<[number, number]> = [];
  const cosR = Math.cos(rotationRad);
  const sinR = Math.sin(rotationRad);
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const x0 = Math.sign(ct) * Math.pow(Math.abs(ct), 2 / n) * rx;
    const y0 = Math.sign(st) * Math.pow(Math.abs(st), 2 / n) * ry;
    pts.push([50 + x0 * cosR - y0 * sinR, 50 + x0 * sinR + y0 * cosR]);
  }
  return catmullRomToPath(pts);
}

function roundedVerticesPath(
  vertices: Array<[number, number]>,
  cornerRoundness: number
): string {
  const n = vertices.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const prev = vertices[(i - 1 + n) % n];
    const curr = vertices[i];
    const next = vertices[(i + 1) % n];
    const p1x = curr[0] + (prev[0] - curr[0]) * cornerRoundness;
    const p1y = curr[1] + (prev[1] - curr[1]) * cornerRoundness;
    const p2x = curr[0] + (next[0] - curr[0]) * cornerRoundness;
    const p2y = curr[1] + (next[1] - curr[1]) * cornerRoundness;
    d += i === 0 ? `M ${p1x.toFixed(2)} ${p1y.toFixed(2)}` : ` L ${p1x.toFixed(2)} ${p1y.toFixed(2)}`;
    d += ` Q ${curr[0].toFixed(2)} ${curr[1].toFixed(2)} ${p2x.toFixed(2)} ${p2y.toFixed(2)}`;
  }
  return d + ' Z';
}

function generateRoundedPolygonPath(
  sides: number,
  radius: number,
  cornerRoundness: number,
  rotationRad = -Math.PI / 2
): string {
  const vertices: Array<[number, number]> = [];
  for (let i = 0; i < sides; i++) {
    const a = rotationRad + (i / sides) * Math.PI * 2;
    vertices.push([50 + Math.cos(a) * radius, 50 + Math.sin(a) * radius]);
  }
  return roundedVerticesPath(vertices, cornerRoundness);
}

function rectPath(x: number, y: number, w: number, h: number): string {
  return `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`;
}

// Stepped pixel circle (compound path on 8x8 grid inside 8..92)
const PIXEL_CIRCLE_PATH = [
  rectPath(29, 8, 42, 11),
  rectPath(18, 19, 64, 10),
  rectPath(8, 29, 84, 42),
  rectPath(18, 71, 64, 10),
  rectPath(29, 81, 42, 11),
].join(' ');

// Stepped pixel triangle (compound path pointing up)
const PIXEL_TRIANGLE_PATH = [
  rectPath(43, 8, 14, 14),
  rectPath(32, 22, 36, 14),
  rectPath(22, 36, 56, 14),
  rectPath(12, 50, 76, 16),
  rectPath(6, 66, 88, 22),
].join(' ');

// Puffy cloud-like 8-lobe squircle-ish silhouette
function generatePuffyPath(vertical = false): string {
  const steps = 96;
  const pts: Array<[number, number]> = [];
  const lobes = 6;
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const rx = vertical ? 38 : 41;
    const ry = vertical ? 41 : 36;
    const puff = 4.6 * Math.abs(Math.sin((lobes * theta) / 2));
    pts.push([
      50 + (rx + puff) * Math.cos(theta),
      50 + (ry + puff) * Math.sin(theta),
    ]);
  }
  return catmullRomToPath(pts);
}

/**
 * All 35 official Material 3 Expressive shapes matching memehammad/expressive-widgets
 * and androidx.compose.material3.MaterialShapes.
 */
export const EXPRESSIVE_SHAPES: ShapeDefinition[] = [
  { id: 'circle', name: 'Circle', path: 'M 50 4 A 46 46 0 1 0 50 96 A 46 46 0 1 0 50 4 Z' },
  { id: 'square', name: 'Square', path: generateSuperellipsePath(44, 44, 4.2) },
  {
    id: 'slanted',
    name: 'Slanted',
    path: 'M 22 12 L 80 12 C 91 12, 95 22, 91 34 L 78 76 C 74 87, 66 90, 56 90 L 20 90 C 9 90, 5 80, 9 68 L 22 26 Z',
  },
  {
    id: 'arch',
    name: 'Arch',
    path: 'M 10 52 C 10 22, 26 6, 50 6 C 74 6, 90 22, 90 52 L 90 78 C 90 88, 82 94, 72 94 L 28 94 C 18 94, 10 88, 10 78 Z',
  },
  {
    id: 'fan',
    name: 'Fan',
    path: 'M 50 8 C 76 8, 92 26, 92 50 C 92 60, 84 68, 74 68 L 54 68 C 46 68, 42 74, 42 82 C 42 88, 36 92, 28 92 C 16 92, 8 76, 8 50 C 8 24, 24 8, 50 8 Z',
  },
  {
    id: 'arrow',
    name: 'Arrow',
    path: 'M 50 7 C 56 7, 60 11, 63 16 L 91 74 C 95 83, 88 92, 79 90 L 55 83 C 52 82, 48 82, 45 83 L 21 90 C 12 92, 5 83, 9 74 L 37 16 C 40 11, 44 7, 50 7 Z',
  },
  {
    id: 'semiCircle',
    name: 'Semicircle',
    path: 'M 6 66 C 6 38, 25 22, 50 22 C 75 22, 94 38, 94 66 C 94 74, 88 78, 80 78 L 20 78 C 12 78, 6 74, 6 66 Z',
  },
  { id: 'oval', name: 'Oval', path: 'M 50 18 A 45 32 0 1 0 50 82 A 45 32 0 1 0 50 18 Z' },
  {
    id: 'pill',
    name: 'Pill',
    path: 'M 26 24 L 74 24 A 26 26 0 0 1 74 76 L 26 76 A 26 26 0 0 1 26 24 Z',
  },
  { id: 'triangle', name: 'Triangle', path: generateRoundedPolygonPath(3, 49, 0.2, -Math.PI / 2) },
  { id: 'diamond', name: 'Diamond', path: generateRoundedPolygonPath(4, 48, 0.22, -Math.PI / 2) },
  {
    id: 'clamShell',
    name: 'Clamshell',
    path: 'M 50 14 C 76 14, 93 29, 93 50 C 93 64, 84 74, 70 74 L 58 74 L 50 86 L 42 74 L 30 74 C 16 74, 7 64, 7 50 C 7 29, 24 14, 50 14 Z',
  },
  { id: 'pentagon', name: 'Pentagon', path: generateRoundedPolygonPath(5, 46, 0.24, -Math.PI / 2) },
  { id: 'gem', name: 'Gem', path: generateRoundedPolygonPath(6, 46, 0.22, -Math.PI / 2) },
  { id: 'sunny', name: 'Sunny', path: generateWavyPath(8, 7.6, 39.2, 0.62, -Math.PI / 2) },
  { id: 'verySunny', name: 'Very Sunny', path: generateWavyPath(8, 10.5, 36.5, 0.9, -Math.PI / 2) },
  { id: 'cookie4', name: '4-Sided Cookie', path: generateWavyPath(4, 5.2, 41.5, 0.9, -Math.PI / 4) },
  { id: 'cookie6', name: '6-Sided Cookie', path: generateWavyPath(6, 4.6, 42, 0.85, -Math.PI / 2) },
  { id: 'cookie7', name: '7-Sided Cookie', path: generateWavyPath(7, 4.8, 42, 0.85, -Math.PI / 2) },
  { id: 'cookie9', name: '9-Sided Cookie', path: generateWavyPath(9, 4.2, 42.5, 0.85, -Math.PI / 2) },
  { id: 'cookie12', name: '12-Sided Cookie', path: generateWavyPath(12, 3.5, 43.2, 0.9, -Math.PI / 2) },
  {
    id: 'ghostish',
    name: 'Ghostish',
    path: 'M 50 7 C 74 7, 89 24, 89 50 L 89 80 C 89 88, 82 92, 75 88 L 65 82 C 60 79, 55 82, 50 87 C 45 82, 40 79, 35 82 L 25 88 C 18 92, 11 88, 11 80 L 11 50 C 11 24, 26 7, 50 7 Z',
  },
  { id: 'clover4', name: '4-Leaf Clover', path: generateWavyPath(4, 9.5, 37.5, 0.72, -Math.PI / 4) },
  { id: 'clover8', name: '8-Leaf Clover', path: generateWavyPath(8, 8.2, 38.4, 0.52, -Math.PI / 2) },
  { id: 'burst', name: 'Burst', path: generateStarBurstPath(12, 47, 34, 0.14) },
  { id: 'softBurst', name: 'Soft Burst', path: generateWavyPath(10, 6.2, 40.5, 0.68, -Math.PI / 2) },
  { id: 'boom', name: 'Boom', path: generateStarBurstPath(15, 48, 29, 0.16) },
  { id: 'softBoom', name: 'Soft Boom', path: generateWavyPath(16, 6.8, 39.2, 0.65, -Math.PI / 2) },
  { id: 'flower', name: 'Flower', path: generateWavyPath(6, 8.2, 38.5, 0.65, -Math.PI / 2) },
  { id: 'puffy', name: 'Puffy', path: generatePuffyPath(false) },
  { id: 'puffyDiamond', name: 'Puffy Diamond', path: generatePuffyPath(true) },
  { id: 'pixelCircle', name: 'Pixel Circle', path: PIXEL_CIRCLE_PATH },
  { id: 'pixelTriangle', name: 'Pixel Triangle', path: PIXEL_TRIANGLE_PATH },
  { id: 'bun', name: 'Bun', path: generateSuperellipsePath(46, 40, 2.7) },
  {
    id: 'heart',
    name: 'Heart',
    path: 'M 50 88 C 46 88, 10 64, 10 36 C 10 19, 23 9, 36 9 C 43 9, 48 13, 50 18 C 52 13, 57 9, 64 9 C 77 9, 90 19, 90 36 C 90 64, 54 88, 50 88 Z',
  },
];

const SHAPE_MAP = new Map<ExpressiveShapeId, ShapeDefinition>(
  EXPRESSIVE_SHAPES.map((s) => [s.id, s])
);

export function getShapePath(id: ExpressiveShapeId): string {
  return SHAPE_MAP.get(id)?.path ?? EXPRESSIVE_SHAPES[0].path;
}

interface ExpressiveShapeBadgeProps {
  shape: ExpressiveShapeId;
  fill: string;
  size?: number;
  className?: string;
  stroke?: string;
  strokeWidth?: number;
  children?: React.ReactNode;
}

export function ExpressiveShapeContainer({
  shape,
  fill,
  size = 112,
  className = '',
  stroke,
  strokeWidth = 0,
  children,
}: ExpressiveShapeBadgeProps) {
  const d = getShapePath(shape);
  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full transition-all duration-300"
        aria-hidden="true"
      >
        <path
          d={d}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          className="transition-[d] duration-300"
        />
      </svg>
      <div className="relative z-10 flex flex-col items-center justify-center text-center w-full h-full px-2">
        {children}
      </div>
    </div>
  );
}
