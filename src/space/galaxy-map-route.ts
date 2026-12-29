// The Route diagram (D3048): the galaxy's 2D map as a transit map. The lanes are what it is about: lanes that go on end to end
// are one thick line in a strong colour of its own, their stops white rings, their ends larger and named in bold, with a key of
// the lines. The galaxy and the powers lie under them in the palest tints.
import { blend, glsl, INTER, type MapDesign, type Rgb } from './galaxy-map-design.ts';
import { LAND } from './galaxy-map-relief.ts';
import { css, laying, scaleLength, type SheetMaker, WITHIN } from './galaxy-map-sheet.ts';

const INK: Rgb = [30, 36, 46], GREY: Rgb = [112, 120, 130], PAPER: Rgb = [250, 250, 248], EDGE: Rgb = [212, 217, 222];
/** The lines' colours: strong, and each as unlike those before it as may be. */
const TINTS: readonly Rgb[] = [[0, 114, 198], [220, 48, 44], [0, 146, 84], [240, 140, 0], [128, 66, 170], [0, 163, 180], [214, 48, 130], [146, 92, 52], [122, 168, 20], [44, 62, 146], [228, 178, 0], [96, 108, 122]];

/** Its title, the key of its lines, the scale. */
const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k } = box, on = laying(ctx, box, INTER, 3), { f, font, wide, short } = on, room = f + (WITHIN + 17) * k, foot = y + h - room, pad = 15 * k;
  const card = (l: number, t: number, bw: number, bh: number): void => { ctx.beginPath(); ctx.roundRect(l, t, bw, bh, 5 * k); ctx.fillStyle = css([255, 255, 255], 0.95); ctx.fill(); ctx.strokeStyle = css(EDGE); ctx.lineWidth = 1 * k; ctx.stroke(); };
  if (said.title && w >= 520 * k) {
    const big = font(700, 21), small = font(400, 12.5), most = 0.4 * w - 2 * pad, title = short(said.title, big, most), under = said.under ? short(said.under, small, most) : '', bw = Math.max(wide(title, big), under ? wide(under, small) : 0) + 2 * pad, bh = (under ? 60 : 42) * k, l = x + w - room - bw, t = y + room;
    on.put(l, t, bw, bh, () => { card(l, t, bw, bh); ctx.textAlign = 'left'; ctx.fillStyle = css(INK); ctx.font = big; ctx.fillText(title, l + pad, t + 22 * k); ctx.fillStyle = css(GREY); ctx.font = small; ctx.fillText(under, l + pad, t + 43 * k); });
  }
  const lines = [...(said.lines ?? [])].sort((a, b) => b.stops - a.stops);
  if (lines.length && w >= 700 * k && h >= 420 * k) {
    const row = 21 * k, name = font(600, 12.5), small = font(400, 11.5), fit = Math.max(1, Math.floor((0.5 * h) / row) - 2), shown = lines.length > fit ? lines.slice(0, Math.max(1, fit - 1)) : lines, more = lines.length > shown.length ? `and ${lines.length - shown.length} more` : '';
    const text = shown.map((l) => short(l.round ? `${l.from}, round` : `${l.from} – ${l.to}`, name, 230 * k)), count = shown.map((l) => `${l.stops} stops`), swatch = 34 * k, bw = 2 * pad + swatch + 12 * k + Math.max(...text.map((v) => wide(v, name))) + 20 * k + Math.max(...count.map((v) => wide(v, small))), bh = 38 * k + (shown.length + (more ? 1 : 0)) * row + 6 * k, l = x + room, t = foot - (box.free?.left ?? 0) - bh;
    on.put(l, t, bw, bh, () => {
      card(l, t, bw, bh); ctx.textAlign = 'left'; ctx.fillStyle = css(INK); ctx.font = font(700, 13); ctx.fillText('Lanes', l + pad, t + 20 * k);
      shown.forEach((q, i) => {
        const at = t + 38 * k + (i + 0.5) * row; ctx.lineCap = 'round'; ctx.strokeStyle = css(q.colour); ctx.lineWidth = 5.4 * k; ctx.beginPath(); ctx.moveTo(l + pad + 3 * k, at); ctx.lineTo(l + pad + swatch - 3 * k, at); ctx.stroke();
        ctx.fillStyle = css([255, 255, 255]); ctx.strokeStyle = css(INK); ctx.lineWidth = 1.7 * k; for (const u of [4, 30]) { ctx.beginPath(); ctx.arc(l + pad + u * k, at, 3.6 * k, 0, 2 * Math.PI); ctx.fill(); ctx.stroke(); }
        ctx.fillStyle = css(INK); ctx.font = name; ctx.textAlign = 'left'; ctx.fillText(text[i], l + pad + swatch + 12 * k, at + 0.5 * k); ctx.fillStyle = css(GREY); ctx.font = small; ctx.textAlign = 'right'; ctx.fillText(count[i], l + bw - pad, at + 0.5 * k);
      });
      if (more) { ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = css(GREY); ctx.fillText(more, l + pad + swatch + 12 * k, t + 38 * k + (shown.length + 0.5) * row); }
    });
  }
  const ly = scaleLength(box.scale, Math.min(260 * k, 0.2 * w)), small = font(400, 12);
  if (ly && w >= 520 * k) {
    const len = ly * box.scale, text = `${ly.toLocaleString('en-GB')} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, small)) + 2 * pad, bh = 42 * k, l = x + w - room - (box.free?.right ?? 0) - bw, t = foot - bh, from = l + (bw - len) / 2, at = t + 30 * k;
    on.put(l, t, bw, bh, () => { card(l, t, bw, bh); ctx.textAlign = 'center'; ctx.fillStyle = css(INK); ctx.font = small; ctx.fillText(text, l + bw / 2, t + 15 * k); ctx.strokeStyle = css(INK); ctx.lineWidth = 1.6 * k; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(from, at); ctx.lineTo(from + len, at); for (const u of [from, from + len]) { ctx.moveTo(u, at - 4 * k); ctx.lineTo(u, at + 4 * k); } ctx.stroke(); });
  }
  return on.done();
};

const HALO: Rgb = [255, 255, 255];
export const ROUTE: MapDesign = {
  id: 'route', name: 'Route diagram', hint: 'The lanes as the lines of a transit map, all else pale beneath them.', paper: true, sky: PAPER, sheet,
  ground: {
    made: LAND,
    galaxy: `
  // three flat tints for the galaxy, one for its old middle
  float h = smooth4(uMade, spot(at), 3.0).x, g = slope(h), m = log(1.0 + wide(at).x), gm = slope(m); vec3 l = ${glsl(PAPER)};
  l = mix(l, rgb(241.0, 243.0, 245.0), past(h, 0.20, g)); l = mix(l, rgb(232.0, 236.0, 240.0), past(h, 0.62, g)); l = mix(l, rgb(222.0, 228.0, 234.0), past(h, 1.02, g));
  return mix(l, rgb(245.0, 235.0, 211.0), past(m, 1.5, gm));`,
    power: [{ lay: `
  float in_ = within(p), edge = line(p, 0.6, 1.2); vec3 thin = mix(own, vec3(1.0), 0.22), pale = mix(own, vec3(1.0), 0.18); return vec4(pale * 0.13 * in_ * (1.0 - edge) + thin * 0.9 * edge, 0.13 * in_ * (1.0 - edge) + 0.9 * edge);` }],
  },
  rings: { colour: [96, 108, 122], faint: 0.10, strong: 0.17, width: 0.8, bare: true },
  lanes: { colour: () => TINTS[0], strokes: [{ width: 9.4, alpha: 1, colour: [255, 255, 255] }, { width: 5.4, alpha: 1 }], room: { half: 5, cost: 0.7, stops: 24, over: true }, lines: { tints: TINTS, stop: 4, end: 7, ink: INK } },
  dots: { r: 1.15, colour: () => [150, 157, 166], alpha: 0.9 },
  capital: { form: 'ring', r: 7.6, dot: 2.7, line: 2.8, colour: INK, fill: [255, 255, 255] },
  places: { r: 3.4, colour: [132, 140, 150] }, chosen: [222, 40, 60],
  letters: {
    power: { family: INTER, weight: 700, size: 23, most: 36, track: 0.8, caps: true, colour: (own) => blend(own, INK, Math.max(0.12, (0.3 * own[0] + 0.59 * own[1] + 0.11 * own[2] - 112) / 130)), alpha: 0.54, halo: { colour: HALO, alpha: 0, width: 0 } },
    arm: { family: INTER, weight: 400, size: 12.5, track: 0.3, colour: [140, 148, 158], alpha: 0.9, halo: { colour: HALO, alpha: 0, width: 0 } },
    ring: { family: INTER, weight: 400, size: 11, colour: GREY, alpha: 0.9, halo: { colour: HALO, alpha: 0.8, width: 3 } },
    capital: { family: INTER, weight: 700, size: 16.5, colour: INK, alpha: 1, halo: { colour: HALO, alpha: 0.94, width: 4.6 } },
    end: { family: INTER, weight: 700, size: 13.5, colour: INK, alpha: 1, halo: { colour: HALO, alpha: 0.94, width: 4.2 } },
    stop: { family: INTER, weight: 600, size: 12.5, colour: [44, 51, 62], alpha: 1, halo: { colour: HALO, alpha: 0.92, width: 4 } },
    place: { family: INTER, weight: 400, size: 11.5, colour: GREY, alpha: 1, halo: { colour: HALO, alpha: 0.85, width: 3.2 } },
    system: { family: INTER, weight: 400, size: 11.5, colour: [120, 128, 138], alpha: 1, halo: { colour: HALO, alpha: 0.85, width: 3.2 } },
  },
};
