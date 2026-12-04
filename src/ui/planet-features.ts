// A planet's plate boundaries and volcanoes drawn over its picture in the Planet Studio (D274): the lines and points
// of the pipeline's features stage (planet/tectonics/features.ts) on the Studio's longitude-latitude picture, in the
// usual colours of plate maps: spreading ridges red, rifts orange and dashed, trenches blue with teeth on the plate
// above, collision belts yellow, transform faults white; arc volcanoes as red triangles, the hotspots' volcanoes
// orange, fainter and smaller the older they are along their chains.
import { LINE, POINT } from '../planet/tectonics/features.ts';

/** Each kind of line's look and its name in words. */
export const LINE_LOOK: Record<number, { colour: string; width: number; dash?: number[]; name: string }> = {
  [LINE.ridge]: { colour: '#ff4d2e', width: 2, name: 'spreading ridges' },
  [LINE.rift]: { colour: '#ffa040', width: 2, dash: [5, 3], name: 'rifts' },
  [LINE.trench]: { colour: '#6fd3ff', width: 2, name: 'trenches' },
  [LINE.collision]: { colour: '#ffd21f', width: 2.5, name: 'collision belts' },
  [LINE.transform]: { colour: '#e8e8e8', width: 1, name: 'transform faults' },
};

/** How far apart on the picture (pixels) the arcs' volcanoes drawn are, at least. */
const ARC_PIXELS = 8;

/** What is drawn: the features stage's product. */
export interface FeaturesData {
  lineStart: ArrayLike<number>;
  lineXyz: ArrayLike<number>;
  lineKind: ArrayLike<number>;
  lineSide: ArrayLike<number>;
  pointXyz: ArrayLike<number>;
  pointKind: ArrayLike<number>;
  pointAge: ArrayLike<number>;
  lengthKm: ArrayLike<number>;
  plumes: number;
  activePlumes: number;
  /** (D335) How many lesser plumes the history has (none: a history made before them). */
  lesserPlumes?: number;
}

/** Where a unit vector falls on a longitude-latitude picture w × h (longitude −180° at the left, north up). */
function toPicture(v: ArrayLike<number>, k: number, w: number, h: number): [number, number] {
  const x = v[3 * k], y = v[3 * k + 1], z = v[3 * k + 2];
  const lon = Math.atan2(y, x), lat = Math.asin(Math.max(-1, Math.min(1, z / (Math.hypot(x, y, z) || 1))));
  return [((lon + Math.PI) / (2 * Math.PI)) * w, ((Math.PI / 2 - lat) / Math.PI) * h];
}

/** Draws the features onto a picture's canvas; how many lines and points were drawn. */
export function drawFeatures(g: CanvasRenderingContext2D, f: FeaturesData, w: number, h: number): { lines: number; points: number } {
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  let lines = 0, points = 0;
  // Transform faults first (thin, underneath), trenches last (their teeth on top).
  for (const kind of [LINE.transform, LINE.ridge, LINE.rift, LINE.collision, LINE.trench]) {
    const look = LINE_LOOK[kind];
    g.strokeStyle = look.colour;
    g.fillStyle = look.colour;
    g.lineWidth = look.width;
    g.setLineDash(look.dash ?? []);
    for (let i = 0; i < f.lineKind.length; i++) {
      if (f.lineKind[i] !== kind) continue;
      const s = f.lineStart[i], e = f.lineStart[i + 1];
      if (e - s < 2) continue;
      lines++;
      const pts = Array.from({ length: e - s }, (_, k) => toPicture(f.lineXyz, s + k, w, h));
      g.beginPath();
      pts.forEach(([x, y], k) => {
        // (A line crossing the picture's edge is broken there, not drawn across the whole picture.)
        if (k === 0 || Math.abs(x - pts[k - 1][0]) > w / 2) g.moveTo(x, y); else g.lineTo(x, y);
      });
      g.stroke();
      if (kind !== LINE.trench || !f.lineSide[i]) continue;
      // Teeth on the side of the plate above, every 14 pixels.
      g.setLineDash([]);
      let carried = 7;
      for (let k = 0; k + 1 < pts.length; k++) {
        const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
        if (len === 0 || Math.abs(dx) > w / 2) continue;
        // (On the picture, north up: the left of the way along is (dy, −dx).)
        const nx = (f.lineSide[i] * dy) / len, ny = (-f.lineSide[i] * dx) / len, ux = dx / len, uy = dy / len;
        for (; carried < len; carried += 14) {
          const cx = x0 + ux * carried, cy = y0 + uy * carried;
          g.beginPath();
          g.moveTo(cx - ux * 3, cy - uy * 3);
          g.lineTo(cx + ux * 3, cy + uy * 3);
          g.lineTo(cx + nx * 5, cy + ny * 5);
          g.closePath();
          g.fill();
        }
        carried -= len;
      }
    }
  }
  g.setLineDash([]);
  // (D335) The lesser plumes' seamounts and small islands: small faint dots under everything else.
  g.fillStyle = '#ff9a3c';
  for (let i = 0; i < f.pointKind.length; i++) {
    if (f.pointKind[i] !== POINT.lesser) continue;
    const [x, y] = toPicture(f.pointXyz, i, w, h), young = f.pointAge[i] < 2;
    g.globalAlpha = young ? 0.75 : 0.3;
    g.beginPath();
    g.arc(x, y, young ? 2 : 1, 0, 2 * Math.PI);
    g.fill();
    points++;
  }
  // The hotspots' volcanoes, the oldest first (fainter, smaller), the active ones on top.
  const order = Array.from({ length: f.pointKind.length }, (_, i) => i).filter((i) => f.pointKind[i] === POINT.hotspot).sort((a, b) => f.pointAge[b] - f.pointAge[a]);
  for (const i of order) {
    const [x, y] = toPicture(f.pointXyz, i, w, h), age = f.pointAge[i], young = age < 2;
    g.globalAlpha = young ? 1 : Math.max(0.3, 1 - age / 200);
    g.fillStyle = '#ff9a3c';
    g.beginPath();
    g.arc(x, y, young ? 3.5 : 1.6, 0, 2 * Math.PI);
    g.fill();
    if (young) { g.strokeStyle = '#3a1500'; g.lineWidth = 1; g.stroke(); }
    points++;
  }
  g.globalAlpha = 1;
  // The arcs' volcanoes: at the picture's scale some tens of kilometres apart would pile up, so those at least
  // ARC_PIXELS apart on the picture.
  g.fillStyle = '#ff2b2b';
  g.strokeStyle = '#2a0000';
  g.lineWidth = 0.8;
  const taken = new Set<number>(), cellOf = (x: number, y: number) => Math.floor(y / ARC_PIXELS) * 100_000 + Math.floor(x / ARC_PIXELS);
  for (let i = 0; i < f.pointKind.length; i++) {
    if (f.pointKind[i] !== POINT.arc) continue;
    const [x, y] = toPicture(f.pointXyz, i, w, h);
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) {
      const k = cellOf(x + dx * ARC_PIXELS, y + dy * ARC_PIXELS);
      if (taken.has(k)) near = true;
    }
    if (near) continue;
    taken.add(cellOf(x, y));
    g.beginPath();
    g.moveTo(x, y - 3.2);
    g.lineTo(x + 2.8, y + 2);
    g.lineTo(x - 2.8, y + 2);
    g.closePath();
    g.fill();
    g.stroke();
    points++;
  }
  g.restore();
  return { lines, points };
}

/** The features in words: how long each kind of line is, the volcanoes and the plumes. */
export function featuresInWords(f: FeaturesData, fmt: (v: number) => string): string {
  const parts: string[] = [];
  for (const kind of [LINE.ridge, LINE.trench, LINE.transform, LINE.collision, LINE.rift]) {
    const km = f.lengthKm[kind];
    if (km >= 50) parts.push(`${fmt(Math.round(km / 100) * 100)} km of ${LINE_LOOK[kind].name}`);
  }
  let arcs = 0, hot = 0, less = 0;
  for (let i = 0; i < f.pointKind.length; i++) if (f.pointKind[i] === POINT.arc) arcs++; else if (f.pointKind[i] === POINT.lesser) less++; else hot++;
  const lines = parts.length ? parts.join(', ') : 'no plate boundaries (the plates do not move)';
  const volcanoes = [arcs ? `${fmt(arcs)} volcanoes along the arcs` : '', f.plumes ? `${fmt(f.plumes)} hotspot${f.plumes === 1 ? '' : 's'} (${fmt(f.activePlumes)} active) and the ${fmt(hot)} volcanoes they built, carried with their plates` : '', f.lesserPlumes ? `${fmt(f.lesserPlumes)} lesser hotspots and the ${fmt(less)} seamounts and small islands they built on the sea floor` : ''].filter(Boolean).join('; ');
  return `Today's plates: ${lines}${volcanoes ? `; ${volcanoes}` : ''}.`;
}
