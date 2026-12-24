// (D6015) Rings with bearings: distance rings round the map's centre and a rim ring with bearing ticks and
// figures. Plain arithmetic, so that the drawing (render-engine/star-bearings.ts) and its tests agree. A part of
// its own (`grid.kind`: bearings), not tied to one template: any look can choose it.

/** A bearing as a display writes it: three digits, 000 to 359. */
export function bearingText(deg: number): string {
  const d = ((Math.round(deg) % 360) + 360) % 360;
  return String(d).padStart(3, '0');
}

/**
 * The way a bearing points on the map ([right, up], a unit vector). Bearings are counted clockwise, as on a
 * compass, from `zero`: the way the map's own compass points ([right, up]).
 */
export function bearingOnMap(deg: number, zero: [number, number] = [0, 1]): [number, number] {
  const l = Math.hypot(zero[0], zero[1]) || 1, zx = zero[0] / l, zy = zero[1] / l;
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [zx * c + zy * s, -zx * s + zy * c];
}

/** The bearing of a place on the map ([right, up] from the centre), counted as `bearingOnMap` counts. */
export function bearingOf(x: number, y: number, zero: [number, number] = [0, 1]): number {
  const a = Math.atan2(zero[0], zero[1]), b = Math.atan2(x, y);
  return ((((b - a) * 180) / Math.PI) % 360 + 360) % 360;
}

export interface BearingTick { deg: number; long: boolean; figure: boolean }

/**
 * The ticks round the rim: one every `step` degrees, a longer one every `long`, a figure every `figures`
 * (0: no figures). A step that does not divide the circle is brought to the nearest one that does.
 */
export function bearingTicks(step: number, long: number, figures: number): BearingTick[] {
  const fit = (v: number): number => {
    const want = Math.max(1, Math.min(90, Math.round(v)));
    return [1, 2, 3, 5, 6, 10, 15, 20, 30, 45, 60, 90].reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
  };
  const s = fit(step), l = long > 0 ? fit(long) : 0, f = figures > 0 ? fit(figures) : 0;
  const out: BearingTick[] = [];
  for (let d = 0; d < 360; d += s) out.push({ deg: d, long: (l > 0 && d % l === 0) || (f > 0 && d % f === 0), figure: f > 0 && d % f === 0 });
  // (A figure always has its tick, even where the fine step would pass it over.)
  if (f > 0) for (let d = 0; d < 360; d += f) if (d % s) out.push({ deg: d, long: true, figure: true });
  return out.sort((a, b) => a.deg - b.deg);
}

export interface RingPlan {
  /** The distance between two rings, and between two of the stronger, labelled ones (light-years). */
  fine: number; strong: number;
  /** Every ring inside the rim, from the centre outwards. */
  rings: Array<{ ly: number; strong: boolean }>;
}

const THIN = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

/**
 * Which rings are drawn. The stronger rings stand every `strongLy` light-years (thinned to every 2nd, 5th, 10th…
 * where they would stand closer than `leastStrong` design pixels); between them finer rings every `fineLy`
 * (0: chosen so that they stand at least `leastFine` design pixels apart: a tenth, a fifth or a half of the
 * stronger step, or none). The rim itself (at `radiusLy`) is not among them.
 */
export function ringPlan(radiusLy: number, pxPerLy: number, strongLy: number, fineLy = 0, leastStrong = 64, leastFine = 26): RingPlan {
  const base = strongLy > 0 ? strongLy : 10;
  const strong = base * (THIN.find((m) => base * m * pxPerLy >= leastStrong) ?? THIN[THIN.length - 1]);
  let fine: number;
  if (fineLy > 0) fine = fineLy * (THIN.find((m) => fineLy * m * pxPerLy >= 9) ?? THIN[THIN.length - 1]);
  else fine = [strong / 10, strong / 5, strong / 2].find((s) => s * pxPerLy >= leastFine) ?? strong;
  // (A fine step that does not divide the strong one would leave strong rings out: then the strong step alone.)
  const whole = (v: number): boolean => Math.abs(v - Math.round(v)) < 1e-6;
  if (fine > strong || !whole(strong / fine)) fine = strong;
  const rings: RingPlan['rings'] = [];
  if (!(radiusLy > 0) || !(fine > 0)) return { fine, strong, rings };
  const n = Math.min(4000, Math.floor(radiusLy / fine - 1e-6));
  for (let i = 1; i <= n; i++) {
    const ly = Number((i * fine).toFixed(6));
    rings.push({ ly, strong: whole(ly / strong) });
  }
  return { fine, strong, rings };
}

/** A distance as written on a ring: "20 ly". */
export function ringText(ly: number, upper = false): string {
  return `${Number(ly.toFixed(1))} ${upper ? 'LY' : 'ly'}`;
}
