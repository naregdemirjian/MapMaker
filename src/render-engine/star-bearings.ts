// (D6015) Rings with bearings (`grid.kind`: bearings): distance rings round the map's centre, the stronger ones
// labelled with their distance, and a rim ring where the map ends with bearing ticks and figures in three digits.
// Bearing 000 points where the map's own compass points (towards the galactic centre; on a map of invented stars
// towards its top), so the figures turn with the map. It is the map's grid: it lies on the map (in 3D in the map's
// plane), slides and turns with it, and the map's own "grid" switch shows or hides it. A part of its own, not tied
// to one template: its arithmetic is in star-look/bearings.ts, its settings are `grid.*` and `bearings.*`.
import type { View } from './camera.ts';
import { lightYearsPerPixel, floorReach } from './camera.ts';
import type { Written } from './star-depth.ts';
import { planeToLonLat } from '../world-model/star-map.ts';
import type { Look } from '../star-look/look.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba } from '../star-look/colour.ts';
import { bearingText, bearingTicks, ringPlan, ringText } from '../star-look/bearings.ts';
import { screenGlow, displayInk } from '../star-look/display-marks.ts';

function dashOf(kind: string, u: number): number[] {
  return kind === 'dashed' ? [7 * u, 5 * u] : kind === 'dotted' ? [1.2 * u, 4.5 * u] : [];
}

/**
 * The rings and the rim, drawn on the flat picture of the map (the canvas set with applyFloor; on a sheet of a map
 * seen in 3D what is written goes to `written`, to stand upright there). `towards`: where bearing 000 points on the
 * map ([right, up]; null: the top). `avoid`: stars a ring's label keeps clear of (points of the flat picture; a third
 * number says whether the star has a name of its own: 1, or only a catalogue number: 0, which is written closer in).
 */
export function drawBearingRings(ctx: CanvasRenderingContext2D, view: View, radiusLy: number, look: Look, towards: [number, number] | null, avoid: Array<[number, number, number?]> = [], written: Written[] | null = null, /** (D6020) The labels a ring's figure gives way to (lengths along routes, range rings' labels, regions' names): it moves along its ring past them, or is left out. */ taken: ReadonlyArray<[number, number, number, number]> | null = null): void {
  const u = view.unit, pxPerLy = 1 / lightYearsPerPixel(view);
  const o = view.projection([0, 0]);
  if (!o || !(radiusLy > 0)) return;
  const cx = view.cx, cy = view.cy, half = floorReach(view), d = Math.hypot(o[0] - cx, o[1] - cy);
  const edge = radiusLy * pxPerLy;
  // (On a display the grid's colours turn with the whole display, `screen.hue`.)
  const colour = displayInk((k) => look.get(k), look.str('grid.colour')), strength = look.num('grid.opacity'), wide = look.num('grid.width');
  const glow = screenGlow((k) => look.get(k)), labels = look.on('grid.labels'), upper = look.on('bearings.upper');
  const size = 12 * u * look.num('bearings.size'), family = fontCss(look.get('grid.font'));
  const textColour = rgba(displayInk((k) => look.get(k), look.str('grid.textColour')), Math.min(1, strength * 3.2 + 0.12));
  // Where bearing 000 points on the picture: the map's own compass, found as the grid's arrow finds it.
  const zero = towards ?? [0, 1];
  const far = view.projection(planeToLonLat(zero[0] * radiusLy, zero[1] * radiusLy));
  const a0 = far && Number.isFinite(far[0]) ? Math.atan2(far[1] - o[1], far[0] - o[0]) : -Math.PI / 2;
  const turn = written ? 0 : (-view.rotation * Math.PI) / 180;
  const inSight = (x: number, y: number, room: number): boolean => Math.hypot(x - cx, y - cy) <= half + room;
  /** Writing that stands level on the picture however the map is turned (in 3D it is kept back, to stand upright on the map). */
  const write = (t: string, x: number, y: number, font: string, align: CanvasTextAlign, baseline: CanvasTextBaseline): void => {
    if (written) { written.push({ x, y, draw: (g) => { g.font = font; g.fillStyle = textColour; g.textAlign = align; g.textBaseline = baseline; g.fillText(t, 0, 0); } }); return; }
    ctx.save();
    ctx.translate(x, y);
    if (turn) ctx.rotate(turn);
    ctx.font = font; ctx.fillStyle = textColour; ctx.textAlign = align; ctx.textBaseline = baseline;
    ctx.fillText(t, 0, 0);
    ctx.restore();
  };
  const ring = (r: number): void => { ctx.moveTo(o[0] + r, o[1]); ctx.arc(o[0], o[1], r, 0, Math.PI * 2); };
  const crosses = (r: number): boolean => Math.abs(d - r) <= half;

  const plan = ringPlan(radiusLy, pxPerLy / u, Number(look.str('bearings.strong')) || 10, Number(look.str('grid.step')) || 0);
  ctx.save();
  ctx.lineCap = 'butt';
  // ---- The finer rings, all in one stroke.
  ctx.setLineDash(dashOf(look.str('grid.dash'), u));
  ctx.strokeStyle = rgba(colour, strength * 0.5);
  ctx.lineWidth = Math.max(0.5, 0.75 * wide * u);
  ctx.beginPath();
  for (const g of plan.rings) if (!g.strong && crosses(g.ly * pxPerLy)) ring(g.ly * pxPerLy);
  ctx.stroke();
  // ---- The stronger rings, with the soft glow of a lit screen under them.
  const strong = plan.rings.filter((g) => g.strong && crosses(g.ly * pxPerLy));
  if (glow > 0 && strong.length) {
    ctx.setLineDash([]);
    ctx.strokeStyle = rgba(colour, Math.min(1, strength * 0.4 * glow));
    ctx.lineWidth = (1.3 * wide + 4.5) * u;
    ctx.beginPath(); for (const g of strong) ring(g.ly * pxPerLy); ctx.stroke();
    ctx.setLineDash(dashOf(look.str('grid.dash'), u));
  }
  ctx.strokeStyle = rgba(colour, Math.min(1, strength * 1.7));
  ctx.lineWidth = Math.max(0.6, 1.4 * wide * u);
  ctx.beginPath(); for (const g of strong) ring(g.ly * pxPerLy); ctx.stroke();
  ctx.setLineDash([]);

  // ---- Spokes at the figures' bearings (every 30° where there are none), and a small cross at the centre.
  const figures = Number(look.str('bearings.figures')) || 0;
  const inner = (plan.rings[0]?.ly ?? radiusLy * 0.1) * pxPerLy;
  if (look.on('grid.spokes') && edge > inner) {
    ctx.strokeStyle = rgba(colour, strength * 0.55);
    ctx.lineWidth = Math.max(0.5, 0.7 * wide * u);
    ctx.beginPath();
    for (let deg = 0; deg < 360; deg += figures > 0 ? figures : 30) {
      const a = a0 + (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      ctx.moveTo(o[0] + c * inner, o[1] + s * inner); ctx.lineTo(o[0] + c * edge, o[1] + s * edge);
    }
    ctx.stroke();
  }
  if (inSight(o[0], o[1], 12 * u)) {
    const c = Math.cos(a0), s = Math.sin(a0), arm = 6 * u;
    ctx.strokeStyle = rgba(colour, Math.min(1, strength * 1.6));
    ctx.lineWidth = Math.max(0.6, 1 * wide * u);
    ctx.beginPath();
    ctx.moveTo(o[0] - c * arm, o[1] - s * arm); ctx.lineTo(o[0] + c * arm, o[1] + s * arm);
    ctx.moveTo(o[0] + s * arm, o[1] - c * arm); ctx.lineTo(o[0] - s * arm, o[1] + c * arm);
    ctx.stroke();
  }

  // ---- The distances, on the stronger rings: round each ring to where no star (and its name, to its right) is under the label.
  if (labels) {
    const font = `${size.toFixed(1)}px ${family}`;
    ctx.font = font;
    // (D6019) A figure gives way to a star's name and its line of data: it is moved along its ring to where neither is
    // likely to stand (a name stands to the right of its star as a rule, the data under it), and left out where every
    // place on the ring lies right by a named star.
    // (D6020: a third number under 0 says the look will not write the star's name at this zoom, however far in.)
    const numbered = pxPerLy / u >= 24, named = avoid.filter((q) => q[2] === undefined || q[2] > 0 || (numbered && q[2] === 0));
    for (const g of strong) {
      const r = g.ly * pxPerLy, t = ringText(g.ly, upper), tw = ctx.measureText(t).width;
      const onStar = (x: number, y: number): boolean => avoid.some(([sx, sy]) => sx > x - 6 * u && sx < x + tw + 6 * u && sy > y - size - 6 * u && sy < y + 6 * u);
      const close = (x: number, y: number): boolean => named.some(([sx, sy]) => sx > x - 70 * u && sx < x + tw + 6 * u && sy > y - size - 8 * u && sy < y + 8 * u);
      // (A name that finds no room on the right of its star is written on its left: a star close by on the right counts half.)
      const near = (x: number, y: number): number => {
        let n = 0;
        for (const [sx, sy] of named) {
          if (sx > x - 170 * u && sx < x + tw + 14 * u && sy > y - size - 30 * u && sy < y + 14 * u) n++;
          else if (sx >= x + tw + 14 * u && sx < x + tw + 90 * u && sy > y - size - 14 * u && sy < y + 14 * u) n += 0.5;
        }
        return n;
      };
      let at: [number, number] | null = null, best = Infinity;
      // (Just beside a spoke, so that the label never sits on one; then between the spokes.)
      for (const deg of [4, 94, 184, 274, 49, 139, 229, 319, 26, 71, 116, 161, 206, 251, 296, 341]) {
        const a = a0 + (deg * Math.PI) / 180, x = o[0] + r * Math.cos(a) + 4 * u, y = o[1] + r * Math.sin(a) - 2 * u;
        if (!inSight(x, y, 0) || close(x, y)) continue;
        if (taken?.some((b) => x - 3 * u < b[2] && x + tw + 3 * u > b[0] && y - size - 3 * u < b[3] && y + 3 * u > b[1])) continue;
        const n = near(x, y) + (onStar(x, y) ? 0.5 : 0);
        if (n < best) { best = n; at = [x, y]; }
        if (n === 0) break;
      }
      if (at) write(t, at[0], at[1], font, 'left', 'bottom');
    }
  }

  // ---- The rim: the ring where the map ends, its ticks and its figures.
  if (crosses(edge) || Math.abs(d - edge) <= half + 60 * u) {
    const out = look.str('bearings.side') !== 'in' ? 1 : -1, tl = look.num('bearings.tickLength');
    if (look.on('grid.edge')) {
      if (glow > 0) { ctx.strokeStyle = rgba(colour, Math.min(1, strength * 0.45 * glow)); ctx.lineWidth = (1.6 * wide + 5) * u; ctx.beginPath(); ring(edge); ctx.stroke(); }
      ctx.strokeStyle = rgba(colour, Math.min(1, strength * 1.9));
      ctx.lineWidth = Math.max(0.7, 1.6 * wide * u);
      ctx.beginPath(); ring(edge); ctx.stroke();
    }
    const ticks = bearingTicks(Number(look.str('bearings.tick')) || 5, Number(look.str('bearings.long')) || 10, figures);
    // (Ticks that would stand closer than three pixels are thinned to the longer ones.)
    const crowded = (edge * Math.PI * 2) / Math.max(1, ticks.length) < 3 * u;
    ctx.strokeStyle = rgba(colour, Math.min(1, strength * 1.9));
    ctx.lineWidth = Math.max(0.6, 1 * wide * u);
    ctx.beginPath();
    const font = `600 ${size.toFixed(1)}px ${family}`;
    // The figures always stand outside the rim, clear of the map: beyond the ticks where the ticks point outwards.
    const figureAt = edge + (out > 0 ? (12 * tl + 5) * u : 6 * u) + size * 0.85;
    const placed: Array<[string, number, number]> = [];
    const degrees = look.str('bearings.form') === 'degrees';
    for (const t of ticks) {
      if (crowded && !t.long) continue;
      const a = a0 + (t.deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      const x = o[0] + c * edge, y = o[1] + s * edge;
      if (!inSight(x, y, 40 * u + size * 2)) continue;
      const len = (t.figure ? 12 : t.long ? 8.5 : 4.5) * tl * u * out;
      ctx.moveTo(x, y); ctx.lineTo(o[0] + c * (edge + len), o[1] + s * (edge + len));
      // (D6019) `bearings.form`: in degrees (30°); in three digits (030) in every look before the Survey chart.
      if (t.figure) placed.push([degrees ? `${t.deg}°` : bearingText(t.deg), o[0] + c * figureAt, o[1] + s * figureAt]);
    }
    ctx.stroke();
    for (const [t, x, y] of placed) write(t, x, y, font, 'center', 'middle');
  }
  ctx.restore();
}
