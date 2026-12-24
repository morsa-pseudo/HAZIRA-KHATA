import type { ExpressiveShapeId } from '../types/attendance';

export interface ShapeDefinition {
  id: ExpressiveShapeId;
  name: string;
  path: string;
}

/**
 * Generate a smooth closed SVG path in a 100x100 viewBox using polar modulation
 * for authentic Material 3 Expressive silhouettes inspired by expressive-widgets.
 */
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

function generateSuperellipsePath(rx: number, ry: number, n: number, rotationRad = 0): string {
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
  let d = '';
  for (let i = 0; i < sides; i++) {
    const prev = vertices[(i - 1 + sides) % sides];
    const curr = vertices[i];
    const next = vertices[(i + 1) % sides];

    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];

    const p1x = curr[0] + v1x * cornerRoundness;
    const p1y = curr[1] + v1y * cornerRoundness;
    const p2x = curr[0] + v2x * cornerRoundness;
    const p2y = curr[1] + v2y * cornerRoundness;

    if (i === 0) {
      d += `M ${p1x.toFixed(2)} ${p1y.toFixed(2)}`;
    } else {
      d += ` L ${p1x.toFixed(2)} ${p1y.toFixed(2)}`;
    }
    d += ` Q ${curr[0].toFixed(2)} ${curr[1].toFixed(2)} ${p2x.toFixed(2)} ${p2y.toFixed(2)}`;
  }
  return d + ' Z';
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

export const EXPRESSIVE_SHAPES: ShapeDefinition[] = [
  {
    id: 'circle',
    name: 'Circle',
    path: 'M 50 4 A 46 46 0 1 0 50 96 A 46 46 0 1 0 50 4 Z',
  },
  {
    id: 'squircle',
    name: 'Squircle',
    path: generateSuperellipsePath(45, 45, 3.6),
  },
  {
    id: 'cookie4',
    name: '4-Sided Cookie',
    path: generateWavyPath(4, 5.2, 41.5, 0.9, -Math.PI / 4),
  },
  {
    id: 'cookie6',
    name: '6-Sided Cookie',
    path: generateWavyPath(6, 4.6, 42, 0.85, -Math.PI / 2),
  },
  {
    id: 'cookie7',
    name: '7-Sided Cookie',
    path: generateWavyPath(7, 4.8, 42, 0.85, -Math.PI / 2),
  },
  {
    id: 'cookie9',
    name: '9-Sided Cookie',
    path: generateWavyPath(9, 4.2, 42.5, 0.85, -Math.PI / 2),
  },
  {
    id: 'cookie12',
    name: '12-Sided Cookie',
    path: generateWavyPath(12, 3.5, 43.2, 0.9, -Math.PI / 2),
  },
  {
    id: 'clover4',
    name: '4-Leaf Clover',
    path: generateWavyPath(4, 9.5, 37.5, 0.72, -Math.PI / 4),
  },
  {
    id: 'softBurst',
    name: 'Soft Burst',
    path: generateWavyPath(10, 6.2, 40.5, 0.68, -Math.PI / 2),
  },
  {
    id: 'sunny',
    name: 'Sunny',
    path: generateWavyPath(8, 7.6, 39.2, 0.62, -Math.PI / 2),
  },
  {
    id: 'flower',
    name: 'Flower',
    path: generateWavyPath(6, 8.2, 38.5, 0.65, -Math.PI / 2),
  },
  {
    id: 'arch',
    name: 'Arch',
    path: 'M 10 52 C 10 22, 26 6, 50 6 C 74 6, 90 22, 90 52 L 90 78 C 90 88, 82 94, 72 94 L 28 94 C 18 94, 10 88, 10 78 Z',
  },
  {
    id: 'gem',
    name: 'Gem',
    path: generateRoundedPolygonPath(6, 46, 0.24, -Math.PI / 2),
  },
  {
    id: 'pentagon',
    name: 'Pentagon',
    path: generateRoundedPolygonPath(5, 46, 0.28, -Math.PI / 2),
  },
  {
    id: 'slanted',
    name: 'Slanted',
    path: 'M 22 14 L 79 14 C 91 14, 95 24, 91 36 L 78 76 C 74 87, 66 90, 56 90 L 21 90 C 9 90, 5 80, 9 68 L 22 28 C 25 18, 22 14, 22 14 Z',
  },
  {
    id: 'bun',
    name: 'Bun',
    path: generateSuperellipsePath(46, 40, 2.7),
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
