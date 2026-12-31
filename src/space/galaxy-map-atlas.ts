// The Atlas (D3070): the galaxy's 2D map as a plate of a great atlas of the heavens, of about 1890. A round print in night blue
// on ivory paper, drawn on stone with chalk: where stars stand the paper is left bare, the more the more there are; the old
// middle has a tint of buff, the arms one of pale blue, dust is laid over them in brown chalk, gas in rose. Each power's ground is printed in
// an ink of its own in the blue's place, its border a dashed and dotted line with a ribbon of colour. Round it a printed ring of
// degrees; beside it the title, the key, an index with the squares of the sheet, and figures of what the galaxy is made of.
import { lumps } from '../star-look/chart-marks.ts';
import { blend, type MapDesign, type Marked, type Rgb, STANDARD } from './galaxy-map-design.ts';
import { type GalaxyFacts, round3, saysSuns } from './galaxy-map-facts.ts';
import { dial } from './galaxy-map-frame.ts';
import { aged } from './galaxy-map-furniture.ts';
import { sight } from './galaxy-map-grid.ts';
import { signIn, type SignLook, stroke, ticks } from './galaxy-map-lines.ts';
import { knobsOf, many, strength } from './galaxy-map-look.ts';
import { codeOf, sectorOf } from './galaxy-map-sectors.ts';
import { css, type Ctx, laying, scaleLength, type SheetMaker, SIGNS, squares } from './galaxy-map-sheet.ts';
import { LINES, LOTS, POINTS } from './galaxy-map-strokes.ts';

const INK: Rgb = [40, 35, 36], PAPER: Rgb = [243, 236, 219], NIGHT: Rgb = [25, 37, 68], CREAM: Rgb = [250, 245, 232], RED: Rgb = [206, 48, 38];

/** How wide the ring of degrees is, outwards from the galaxy's edge. */
const RING = 20;
function marks(o: Marked): void {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], radius, look } = o, r = radius * S, { near, far, from, to } = sight(o);
  // the borders: a line of dashes and dots, as on maps of states
  ctx.save(); ctx.lineJoin = 'round'; for (const p of o.powers) { const b = o.border(p.id); if (!b) continue; ctx.setLineDash([]); ctx.strokeStyle = css(blend(p.colour, NIGHT, 0.72), 0.75); ctx.lineWidth = 3.4 * k; ctx.stroke(b); ctx.setLineDash([7 * k, 2.4 * k, 1.4 * k, 2.4 * k]); ctx.strokeStyle = css(blend(p.colour, CREAM, 0.78), 0.98); ctx.lineWidth = 1.5 * k; ctx.stroke(b); } ctx.restore();
  if (!look.degrees || r > far || r + RING * k < near) return; const ring = (at: number, width: number): void => { ctx.lineWidth = width * k; ctx.beginPath(); ctx.arc(mx, my, at, turn - to - 0.03, turn - from + 0.03); ctx.stroke(); };
  ctx.save(); ctx.lineCap = 'butt'; ctx.strokeStyle = css(INK, 0.95); ctx.fillStyle = css(INK, 0.95); ring(r, 1.6); ring(r + 3 * k, 0.7); ring(r + RING * k, 0.8); dial(o, r, [{ each: 1, from: 3, to: 5.6, width: 0.6 }, { each: 5, from: 3, to: 7, width: 0.8 }, { each: 10, from: 3, to: 8, width: 1.1 }]);
  if (!o.few) { const each = [90, 30, 10, 5, 2, 1].filter((d) => (d * Math.PI * r) / 180 >= 60 * k).pop() ?? 90; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `400 ${(10.5 * k).toFixed(1)}px ${STANDARD}`; for (let d = 0; d < 360; d += each) { const a = turn - (d * Math.PI) / 180, x = mx + (r + 13.6 * k) * Math.cos(a), y = my + (r + 13.6 * k) * Math.sin(a); if (x < -30 || y < -30 || x > o.width + 30 || y > o.height + 30) continue; ctx.save(); ctx.translate(x, y); ctx.rotate(a + (Math.sin(a) > 0.02 ? -Math.PI / 2 : Math.PI / 2)); ctx.fillText(`${d}°`, 0, 0.5 * k); ctx.restore(); } }
  ctx.restore();
}
const taken: MapDesign['taken'] = ({ scale, size: k, radius }) => {
  const r = radius * scale + 0.5 * RING * k; if (r > 1e5 * k) return []; const n = r < 12000 * k ? Math.ceil((2 * Math.PI * r) / (18 * k)) : 0, e = 0.5 * RING * k; return Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n, x = r * Math.cos(a), y = r * Math.sin(a); return [x - e, y - e, x + e, y + e, 1e9] as const; });
};

// ---- what stands beside it

/** A figure: one of the galaxy's layers alone, printed small in one ink as the plate is; kept for the galaxy and the size. */
const FIGURES: ReadonlyArray<{ of: 0 | 1 | 2 | 3; has: 'old' | 'young' | 'dust' | 'glow'; name: string; ink: Rgb }> = [{ of: 0, has: 'old', name: 'Old stars', ink: [62, 42, 30] }, { of: 1, has: 'young', name: 'Young stars', ink: [28, 58, 98] }, { of: 2, has: 'dust', name: 'Dust', ink: [84, 50, 36] }, { of: 3, has: 'glow', name: 'Glowing gas', ink: [122, 34, 44] }];
const printed = new WeakMap<GalaxyFacts, Map<string, OffscreenCanvas>>();
function print(f: GalaxyFacts, of: 0 | 1 | 2 | 3, ink: Rgb, r: number, turn: number, radius: number): OffscreenCanvas | null {
  if (typeof OffscreenCanvas === 'undefined' || !(r > 2)) return null; let all = printed.get(f); if (!all) printed.set(f, all = new Map()); const key = `${of}|${r.toFixed(1)}|${turn.toFixed(3)}`; const had = all.get(key); if (had) return had;
  const n = 2 * Math.ceil(r), c = new OffscreenCanvas(n, n), g = c.getContext('2d'); if (!g) return null; const img = g.createImageData(n, n), cos = Math.cos(turn), sin = Math.sin(turn), most = Math.max(f.most[of], 1e-9), unit = (v: number): number => Math.min(1, Math.max(0, v)), soft = (v: number): number => { const u = unit(v); return u * u * (3 - 2 * u); };
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) {
    const dx = i + 0.5 - n / 2, dy = j + 0.5 - n / 2, a = unit(r - Math.hypot(dx, dy) + 0.5); if (!a) continue; const v = f.at(((dx * cos + dy * sin) / r) * radius, ((dx * sin - dy * cos) / r) * radius)[of], tone = of === 0 ? unit(Math.log(1 + v / 4) / Math.log(161)) ** 1.35 : of === 1 ? v / (v + 0.16 * most) : 1 - Math.exp((of === 2 ? -2.4 : -5) * (v / most));
    const rough = 0.6 * lumps(i / 1.3, j / 1.3, 71 + of) + 0.4 * lumps(i / 3, j / 3, 81 + of), show = 0.45 * tone + 0.55 * soft((tone + 0.02 - rough + 0.26) / 0.52); for (let q = 0; q < 3; q++) img.data[o + q] = ink[q] + (CREAM[q] - ink[q]) * show; img.data[o + 3] = 255 * a;
  }
  g.putImageData(img, 0, 0); if (all.size > 11) all.clear(); all.set(key, c); return c;
}
/** A printer's swelled rule: fine at its ends, stout in its middle. */
function swelled(ctx: Ctx, m: number, y: number, half: number, thick: number): void { ctx.beginPath(); ctx.moveTo(m - half, y); ctx.quadraticCurveTo(m - 0.3 * half, y - 0.12 * thick, m, y - thick); ctx.quadraticCurveTo(m + 0.3 * half, y - 0.12 * thick, m + half, y); ctx.quadraticCurveTo(m + 0.3 * half, y + 0.12 * thick, m, y + thick); ctx.quadraticCurveTo(m - 0.3 * half, y + 0.12 * thick, m - half, y); ctx.fill(); }

const number = (v: number): string => Math.round(v).toLocaleString('en-GB'), EDGE = 22;
const sheet: SheetMaker = (ctx, d, said, box) => {
  const { x, y, w, h, size: k, scale: S } = box, on = laying(ctx, box, STANDARD, EDGE), { f, font, spaced, wide, short } = on, room = f + 14 * k, foot = y + h - room, right = x + w - room, ink = css(INK), beside = said.look?.beside ?? 3, facts = said.facts, turn = said.turn ?? 0, [mx, my] = said.middle ?? [x + w / 2, y + h / 2], r = (said.radius ?? 0) * S, out = r + (said.look?.degrees === 0 ? 0 : RING * k), plain = font(400, 13.5), slant = font(400, 13.5, true), stout = font(700, 13.5), row = 17 * k, large = w >= 700 * k && h >= 420 * k;
  /** Whether a box stands clear of the print: what stands on the bare paper is there only as long as it does. */
  const clear = (l: number, t: number, bw: number, bh: number): boolean => r > 0 && Math.hypot(Math.max(0, l - mx, mx - l - bw), Math.max(0, t - my, my - t - bh)) > out + 10 * k;
  /** A slip of paper with a double line round it, where it lies over the print. */
  const slip = (l: number, t: number, bw: number, bh: number): void => { ctx.fillStyle = css(CREAM, 0.97); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = ink; ctx.lineWidth = 1.3 * k; ctx.strokeRect(l, t, bw, bh); ctx.lineWidth = 0.6 * k; ctx.strokeRect(l + 3 * k, t + 3 * k, bw - 6 * k, bh - 6 * k); };
  /** A heading between two fine lines; a row with its points between what it is and what is said of it. */
  const heading = (text: string, l: number, bw: number, c: number): void => { const at = font(700, 11), t = text.toUpperCase(), long = wide(t, at, 1.8), m = l + bw / 2; ctx.font = at; ctx.fillStyle = ink; ctx.textAlign = 'left'; spaced(1.8); ctx.fillText(t, m - long / 2 + 0.9 * k, c); spaced(0); const e = long / 2 + 9 * k; ctx.fillRect(l, c - 0.3 * k, Math.max(0, bw / 2 - e), 0.7 * k); ctx.fillRect(m + e, c - 0.3 * k, Math.max(0, bw / 2 - e), 0.7 * k); };
  const leader = (l: number, bw: number, c: number, a: string, b: string, more = ''): void => { ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.font = plain; ctx.fillText(a, l, c); let from = l + wide(a, plain); if (more) { ctx.font = slant; ctx.fillText(more, from, c); from += wide(more, slant); } ctx.font = plain; ctx.textAlign = 'right'; ctx.fillText(b, l + bw, c); const to = l + bw - wide(b, plain) - 5 * k; ctx.beginPath(); for (let q = l + bw - Math.floor(wide(b, plain) / (4.6 * k) + 1.6) * 4.6 * k; q > from + 5 * k; q -= 4.6 * k) if (q < to) { ctx.moveTo(q + 0.6 * k, c + 4 * k); ctx.arc(q, c + 4 * k, 0.6 * k, 0, 2 * Math.PI); } ctx.fill(); };

  // ---- the frame, its squares lettered along the top and foot, numbered down the sides
  const q = squares(w - 2 * f, h - 2 * f, k), across = (w - 2 * f) / q.across, down = (h - 2 * f) / q.down;
  on.parts.push(() => {
    if (out > Math.min(mx - x, x + w - mx, my - y, y + h - my) - f) { ctx.fillStyle = css(PAPER); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.rect(x + f, y + f, w - 2 * f, h - 2 * f); ctx.fill('evenodd'); }
    ctx.strokeStyle = ink; for (const [o, width] of [[4.5, 0.8], [19, 0.6], [22, 2]] as const) { ctx.lineWidth = width * k; ctx.strokeRect(x + o * k, y + o * k, w - 2 * o * k, h - 2 * o * k); }
    // (with a grid of sectors a place is told by its code: letters for squares of the sheet's own beside those would mislead)
    if (said.sectors) return; const o = 4.5 * k, e = 19 * k, mid = (o + e) / 2; ctx.lineWidth = 0.8 * k; ctx.beginPath();
    for (let i = 1; i < q.across; i++) { const at = x + f + i * across; ctx.moveTo(at, y + o); ctx.lineTo(at, y + e); ctx.moveTo(at, y + h - o); ctx.lineTo(at, y + h - e); } for (let i = 1; i < q.down; i++) { const at = y + f + i * down; ctx.moveTo(x + o, at); ctx.lineTo(x + e, at); ctx.moveTo(x + w - o, at); ctx.lineTo(x + w - e, at); } ctx.stroke();
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = font(700, 10.5); for (let i = 0; i < q.across; i++) { const at = x + f + (i + 0.5) * across, c = String.fromCharCode(65 + i); ctx.fillText(c, at, y + mid + 0.5 * k); ctx.fillText(c, at, y + h - mid + 0.5 * k); } for (let i = 0; i < q.down; i++) { const at = y + f + (i + 0.5) * down; ctx.fillText(String(i + 1), x + mid, at); ctx.fillText(String(i + 1), x + w - mid, at); }
  });
  /** Where a place is found: its sector, else its square of the sheet. */
  const found = (px: number, py: number): string => { if (said.sectors) return Math.hypot(px, py) < (said.radius ?? 0) ? codeOf(said.sectors, sectorOf(said.sectors, px, py), said.radius!) : ''; const c = Math.cos(turn), s = Math.sin(turn), i = Math.floor((mx + S * (px * c + py * s) - x - f) / across), j = Math.floor((my + S * (px * s - py * c) - y - f) / down); return i >= 0 && j >= 0 && i < q.across && j < q.down ? `${String.fromCharCode(65 + i)} ${j + 1}` : ''; };

  // ---- the title, in the right upper corner
  let below = y + room; const column = 312 * k;
  if (said.title && w >= 520 * k) {
    const big = font(700, 27), title = short(said.title.toUpperCase(), big, Math.min(0.34 * w, 430 * k), 3), long = wide(title, big, 3), sub = font(400, 15, true), small = font(400, 13), under = short(said.under || said.date || '', sub, Math.min(0.36 * w, 430 * k)), held = said.counts ? [`${number(said.counts.systems)} systems`, ...(said.powers.length ? [`${number(said.powers.length)} power${said.powers.length === 1 ? '' : 's'}`] : []), ...(said.counts.lanes ? [`${number(said.counts.lanes)} lane${said.counts.lanes === 1 ? '' : 's'}`] : [])].join(', ') : '';
    const lines = [[under, sub, 15], [held, small, 13]].filter((v) => v[0]) as Array<[string, string, number]>, pad = 18 * k, bw = Math.max(long, ...lines.map((v) => wide(v[0], v[1])), large ? column - 2 * pad : 0) + 2 * pad, bh = (lines.length ? 60 : 46) * k + lines.length * 19 * k, l = right - bw, t = y + room, m = l + bw / 2;
    on.put(l, t, bw, bh, () => { if (!clear(l, t, bw, bh)) slip(l, t, bw, bh); ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.font = big; spaced(3); ctx.fillText(title, m - long / 2 + 1.5 * k, t + 25 * k); spaced(0); if (lines.length) swelled(ctx, m, t + 46 * k, Math.min(bw / 2 - pad, 108 * k), 1.9 * k); ctx.textAlign = 'center'; lines.forEach((v, i) => { ctx.font = v[1]; ctx.fillText(v[0], m, t + (62 + i * 19) * k); }); }); below = t + bh + 16 * k;
  }

  // ---- the scale, in the right lower corner: blocks of black and white
  const ly = scaleLength(S, Math.min(260 * k, 0.2 * w)); let above = foot - (box.free?.right ?? 0) * 0.5;
  if (ly && w >= 520 * k) {
    const pad = 16 * k, len = ly * S, text = `${number(ly)} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, slant)) + 2 * pad, bh = 44 * k, l = right - (box.free?.right ?? 0) - bw, t = foot - bh, from = l + (bw - len) / 2, at = t + 25 * k; above = t - 14 * k;
    on.put(l, t, bw, bh, () => { if (!clear(l, t, bw, bh)) slip(l, t, bw, bh); ctx.font = slant; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.fillText(text, l + bw / 2, t + 13 * k); ctx.fillStyle = css(CREAM); ctx.fillRect(from, at, len, 6 * k); ctx.fillStyle = ink; for (let i = 0; i < 10; i++) ctx.fillRect(from + (i * len) / 10, at + (i % 2 ? 3 * k : 0), len / 10, 3 * k); ctx.strokeStyle = ink; ctx.lineWidth = 0.9 * k; ctx.strokeRect(from, at, len, 6 * k); ctx.fillRect(from, at + 3 * k - 0.3 * k, len, 0.6 * k); });
  }

  // ---- the key, in the left lower corner: the powers, the signs, what the print means
  let key = foot;
  if (large && beside > 0) {
    const has = said.has === null ? null : (facts?.has ?? said.has), signs = said.signs ?? [], tints: Array<[string, (l: number, c: number) => void]> = [], patch = (l: number, c: number, of: readonly Rgb[]): void => { of.forEach((v, i) => { ctx.fillStyle = css(v); ctx.fillRect(l + (i * box_) / of.length, c - 5 * k, box_ / of.length + 0.4, 10 * k); }); ctx.strokeStyle = ink; ctx.lineWidth = 0.8 * k; ctx.strokeRect(l, c - 5 * k, box_, 10 * k); }, box_ = 28 * k;
    if (has !== null) { tints.push(['Few stars to many', (l, c) => patch(l, c, [NIGHT, [64, 74, 102], [116, 124, 142], [176, 178, 180], CREAM])]); if (!has || has.includes('old')) tints.push(['Old stars of the middle', (l, c) => patch(l, c, [[118, 98, 82], [186, 158, 112], [240, 204, 134]])]); if (!has || has.includes('young')) tints.push(['Young stars of the arms', (l, c) => patch(l, c, [[84, 100, 130], [146, 166, 190], [206, 222, 232]])]); if (!has || has.includes('dust')) tints.push(['Dust', (l, c) => patch(l, c, [[82, 64, 70], [50, 36, 42]])]); if (has?.includes('glow')) tints.push(['Glowing gas', (l, c) => patch(l, c, [[112, 62, 84], [206, 92, 100]])]); }
    const rest = signs.length + (said.powers.length ? 1 : 0) + (said.lanes ? 1 : 0) + tints.length, fit = Math.max(3, Math.floor((0.58 * h) / row) - rest - 3), shown = said.powers.length > fit ? fit - 1 : said.powers.length, rows: Array<{ text: string; f: string; held?: string; draw(l: number, c: number): void }> = said.powers.slice(0, shown).map((p) => ({ text: p.name, f: plain, held: p.held === undefined ? undefined : number(p.held), draw: (l, c) => { ctx.fillStyle = css(pressed(p.colour)); ctx.fillRect(l, c - 5.5 * k, box_, 11 * k); ctx.strokeStyle = css(blend(p.colour, CREAM, 0.3)); ctx.lineWidth = 2.6 * k; ctx.strokeRect(l + 1.3 * k, c - 4.2 * k, box_ - 2.6 * k, 8.4 * k); ctx.strokeStyle = ink; ctx.lineWidth = 0.8 * k; ctx.strokeRect(l, c - 5.5 * k, box_, 11 * k); } }));
    if (shown < said.powers.length) rows.push({ text: `and ${said.powers.length - shown} more`, f: slant, draw: () => undefined }); const powers = rows.length;
    if (said.powers.length) rows.push({ text: 'Capital', f: plain, draw: (l, c) => { const e = 5 * k; ctx.fillStyle = css(CREAM); ctx.fillRect(l + box_ / 2 - e, c - e, 2 * e, 2 * e); ctx.strokeStyle = ink; ctx.lineWidth = 1.4 * k; ctx.strokeRect(l + box_ / 2 - e, c - e, 2 * e, 2 * e); ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(l + box_ / 2, c, 2 * k, 0, 2 * Math.PI); ctx.fill(); } });
    if (said.lanes) rows.push({ text: 'Lane', f: plain, draw: (l, c) => { ctx.fillStyle = ink; ctx.fillRect(l, c - 1.8 * k, box_, 3.6 * k); ctx.fillStyle = css(CREAM); for (let i = 0; i < 3; i++) ctx.fillRect(l + (i * 9.2 + 2.4) * k, c - 1.2 * k, 4.6 * k, 2.4 * k); } });
    for (const s of signs) rows.push({ text: SIGNS[s], f: plain, draw: (l, c) => { ctx.save(); ctx.translate(l, c - 5.5 * k); d.between.sign!(ctx, s, box_, 11 * k, k); ctx.restore(); } }); const marked = rows.length; for (const [text, draw] of tints) rows.push({ text, f: plain, draw });
    const pad = 14 * k, gap = 12 * k, breaks = [powers, marked].filter((v, i, all) => v > 0 && v < rows.length && all.indexOf(v) === i), texts = rows.map((v) => short(v.text, v.f, 0.2 * w)), figures = rows.some((v) => v.held), inner = Math.max(150 * k, ...rows.map((v, i) => box_ + 9 * k + wide(texts[i], v.f) + (figures && i < powers ? 48 * k : 0))), bw = inner + 2 * pad, bh = rows.length * row + breaks.length * gap + 34 * k, l = x + room, t = foot - (box.free?.left ?? 0) - bh, from = l + pad; key = t;
    if (rows.length) on.put(l, t, bw, bh, () => { if (!clear(l, t, bw, bh)) slip(l, t, bw, bh); heading('Key', from, inner, t + 14 * k); let c = t + 27 * k + row / 2; rows.forEach((v, i) => { if (breaks.includes(i)) { ctx.fillStyle = css(INK, 0.55); ctx.fillRect(from, c - row / 2 + gap / 2 - 0.3 * k, inner, 0.6 * k); c += gap; } v.draw(from, c); ctx.font = v.f; ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.fillText(texts[i], from + box_ + 9 * k, c + 0.6 * k); if (v.held) { ctx.textAlign = 'right'; ctx.fillText(v.held, from + inner, c + 0.6 * k); } c += row; }); });
  }

  // ---- the index and the galaxy's measures, under the title, as long as the print leaves them the paper
  const seats = said.powers.filter((p) => p.seat);
  if (large && beside > 1) {
    const groups: Array<{ name: string; rows: Array<[string, string, string?]> }> = [], most = 12; if (seats.length) groups.push({ name: 'Capitals', rows: [...seats.slice(0, seats.length > most ? most - 1 : most).map((p): [string, string, string] => { const more = `, ${p.name}`; return [p.seat!.name, found(p.seat!.x, p.seat!.y), wide(p.seat!.name + more, slant) < column - 60 * k ? more : '']; }), ...(seats.length > most ? [[`and ${seats.length - most + 1} more`, ''] as [string, string]] : [])] });
    if (facts && facts.light > 0) groups.push({ name: 'The galaxy', rows: [['Its light', `${saysSuns(facts.light)} Suns`], ['Half of it within', `${round3(facts.half)} light-years`], ['From edge to edge', `${round3(2 * facts.rim)} light-years`], ...(facts.bar ? [['Its bar', `${round3(2 * facts.bar.half)} light-years`] as [string, string]] : [])] });
    if (facts?.arms.length) groups.push({ name: 'Arms, light-years from the middle', rows: facts.arms.slice(0, 8).map((a) => [a.name, `${round3(a.from)} to ${round3(a.to)}`]) });
    let t = below, whole = true; for (const g of groups) { const bh = 30 * k + g.rows.length * row, l = right - column, at = t; if (at + bh > above || !clear(l, at, column, bh)) { whole = false; break; } on.put(l, at, column, bh, () => { heading(g.name, l, column, at + 10 * k); g.rows.forEach(([a, b, more], i) => { const c = at + 27 * k + (i + 0.5) * row; if (b) leader(l, column, c, a, b, more); else { ctx.font = slant; ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.fillText(a, l, c); } }); }); t += bh + 14 * k; }
    // (an index of what is named on it, in two columns: as many as there is room for, the famous places first)
    const known = (said.places ?? []).map((v) => ({ ...v, at: found(v.x, v.y) })).filter((v) => v.at), step = 14.5 * k, lines = Math.min(Math.ceil(known.length / 2), Math.floor((above - t - 30 * k) / step)), l = right - column, half = (column - 20 * k) / 2, tiny = font(400, 12), brief = (name: string): string => [name, name.replace(/ Remnant$/, ''), name.replace(/ (Nebula|Cluster|Galaxy)$/, (v) => `${v.slice(0, 4)}.`)].find((v) => wide(v, tiny) <= half - 24 * k) ?? short(name, tiny, half - 24 * k);
    if (whole && lines >= 3) { const shown = known.slice(0, 2 * lines).sort((a, b) => a.name.localeCompare(b.name, 'en')), per = Math.ceil(shown.length / 2), bh = 30 * k + per * step, at = t; if (clear(l, at, column, bh)) on.put(l, at, column, bh, () => { heading('Index of places', l, column, at + 10 * k); shown.forEach((v, i) => { const c = at + 26 * k + ((i % per) + 0.5) * step, from = l + (i < per ? 0 : half + 20 * k); ctx.font = tiny; ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.fillText(brief(v.name), from, c); ctx.textAlign = 'right'; ctx.fillText(v.at, from + half, c); }); }); }
  }

  // ---- figures of what it is made of, one layer each
  if (large && beside > 2 && facts) {
    const all = FIGURES.filter((v) => facts.has.includes(v.has)), t0 = y + 84 * k, size = [78, 66, 54].find((v) => t0 + Math.ceil(all.length / 2) * (2 * v + 34) * k < key - 10 * k && clear(x + room + 4 * k, t0, (4 * v + 26) * k, Math.ceil(all.length / 2) * (2 * v + 34) * k)); if (size) all.forEach((v, i) => {
      const e = size * k, l = x + room + 4 * k + (i % 2) * (2 * e + 26 * k), t = t0 + Math.floor(i / 2) * (2 * e + 34 * k), text = `Fig. ${i + 1}. ${v.name}`; on.put(l, t, 2 * e, 2 * e + 24 * k, () => { const c = print(facts, v.of, v.ink, e - 3.5 * k, turn, said.radius ?? 1); if (c) ctx.drawImage(c, Math.round(l + e - c.width / 2), Math.round(t + e - c.height / 2)); ctx.strokeStyle = ink; ctx.lineWidth = 0.9 * k; ctx.beginPath(); ctx.arc(Math.round(l + e), Math.round(t + e), e - 0.5 * k, 0, 2 * Math.PI); ctx.stroke(); ctx.font = slant; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.fillText(text, l + e, t + 2 * e + 13 * k); });
    });
  }
  return on.done();
};

/** The ink a power's ground is printed in. */
const pressed = (own: Rgb): Rgb => own.map((v) => 255 * ((v / 255) ** 2 * 0.42 + (v / 255) * 0.14 + 0.012)) as unknown as Rgb;
const SIGN_LOOK: SignLook = { own: [58, 84, 138], other: [186, 96, 58], ground: 0.9, rim: { colour: INK, width: 0.9 }, lines: [4.4, 1.2, 0.95], stripes: [7.5, 0.8], dots: [5, 0.95, 1], sphere: 0.4, zone: { colour: CREAM, alpha: 1, mark: INK }, allied: { colour: CREAM, width: 1.4, twice: true } };
const dark = (width: number, alpha = 0.7): { colour: Rgb; alpha: number; width: number } => ({ colour: [16, 23, 44], alpha, width });

/** For the card: how much of the paper's light a power's ink gives back of what the night blue took (less than 0: it takes more). */
const PRESS = `
vec3 given(vec3 own) { vec3 night = vec3(0.098, 0.145, 0.267); return (own * own * 0.42 + own * 0.14 + 0.012 - night) / (vec3(0.953, 0.925, 0.859) - night); }`;

export const ATLAS: MapDesign = {
  id: 'atlas', name: 'Atlas', hint: 'A plate of an atlas of about 1890: the galaxy printed from stone in night blue, each power in an ink of its own.', sky: PAPER, measured: true, marks, taken, sheet,
  sheetOf: (ctx, w, h, k, look) => aged(ctx, w, h, k, { paper: PAPER, dark: [146, 112, 66], pale: [255, 250, 238], age: 0.55 * (look.age ?? 1), stains: 0, spots: 70, folds: [] }),
  knobs: knobsOf({ systems: 0, soon: 2 }, [
    strength('tint', 'Second colours', 'How strongly buff, pale blue, brown and rose are printed over the night blue'), strength('grain', 'Grain of the stone', 'How rough the chalk looks'), strength('grains', 'Printed stars', 'How many fine points are left bare for the stars'), strength('age', 'Age of the paper', 'How old the sheet looks: brown at its edges, spotted'),
    many('degrees', 'Ring of degrees', 'Whether a ring of degrees runs round the galaxy', 1), many('beside', 'Beside it', 'Its title and scale alone; with the key; with the index and the galaxy’s measures; with figures of what it is made of', 3),
  ]),
  ground: {
    clear: true, helps: LOTS + POINTS + LINES + PRESS, reach: { in: 34, parts: 24 },
    galaxy: `
  vec4 n = near(at), b = wide(at), o = far(at), v = fine(at); float by = px / (uHalf / MEANT), close = 1.0 - smoothstep(12.0, 60.0, by), in_ = clamp((uRadius - length(at)) / px + 0.5, 0.0, 1.0); vec3 paper = rgb(243.0, 236.0, 219.0); if (in_ <= 0.0) return vec4(0.0);
  // how much light there is: old stars by powers of how many there are, the arms by their young light and by how it stands out from what lies round it
  float old = clamp(log(1.0 + n.x * uNorm.x / 4.0) / log(161.0), 0.0, 1.0), y = mix(0.6 * b.y + 0.4 * n.y, 0.3 * b.y + 0.4 * n.y + 0.3 * v.y, close), arms = 0.96 * y / (0.8 + y) * (0.30 + 0.70 * smoothstep(0.55, 1.6, b.y / (o.y + 0.06))), lane = clamp(mix(n.z, v.z, 0.5 * close) / (o.z + 0.12) - 1.0, 0.0, 1.5) / 1.5;
  float light = clamp((0.98 * pow(old, 2.5) + 0.11 * pow(old, 0.6) + 0.84 * arms) * look_galaxy + 0.02, 0.0, 1.0), rough = 0.62 * lumpy(at, px, 1.5, 11) + 0.38 * lumpy(at, px, 3.6, 12);
  // the stone's grain: the chalk takes on its heights alone
  float show = mix(light, smoothstep(rough - 0.24, rough + 0.24, light), clamp(0.62 * look_grain, 0.0, 1.0)), flat_ = 0.95 + 0.10 * lumpy(at, px, 7.0, 13);
  vec3 bare = mix(paper, rgb(196.0, 216.0, 232.0), clamp(0.62 * look_tint, 0.0, 1.0) * smoothstep(0.1, 0.7, arms / (arms + 1.3 * old * old + 0.12))); bare = mix(bare, rgb(240.0, 198.0, 120.0), clamp(0.66 * look_tint, 0.0, 1.0) * smoothstep(0.34, 0.92, old));
  vec3 c = mix(rgb(25.0, 37.0, 68.0) * flat_, bare, show);
  // brown chalk for the dust, rose for the glowing gas
  float chalk = smoothstep(rough - 0.42, rough + 0.42, 0.86 * lane) * (0.45 + 0.55 * (1.0 - exp(-1.1 * mix(n.z, v.z, 0.5 * close)))) * smoothstep(0.04, 0.3, light); c = mix(c, mix(rgb(30.0, 24.0, 36.0), rgb(92.0, 56.0, 40.0), 0.75 * show), 0.72 * chalk * min(look_tint, 1.3));
  float gas = 1.0 - exp(-0.5 * n.w); c = mix(c, rgb(214.0, 92.0, 98.0), clamp(0.72 * look_tint, 0.0, 1.0) * smoothstep(rough - 0.2, rough + 0.3, 0.72 * gas));
  vec2 s = stars(at, px, clamp(look_grains * (0.05 + 0.34 * arms + 0.26 * old) * smoothstep(0.02, 0.5, o.x + o.y), 0.0, 0.9)); c = mix(c, rgb(252.0, 248.0, 236.0), s.x * min(1.0, 2.0 * look_grains));
  return vec4(c, 1.0) * in_;`,
    // its own ink in the blue's place: what the blue took of the paper's light is given back but for what this ink takes (first dimmed, then added to: that comes to the same as if this ground had been printed so); a ribbon of its colour along its border
    power: [{ times: true, lay: `
  vec3 q = given(own) * min(look_powers, 1.4) * mix(0.6, 1.0, alone); float in_ = within(p); return vec4((1.0 - clamp(q, 0.0, 0.9) + 0.6 * min(q, 0.0)) * in_, in_);` }, { lay: `
  vec3 q = given(own) * min(look_powers, 1.4) * mix(0.6, 1.0, alone); float in_ = within(p), ribbon = in_ * (1.0 - smoothstep(6.6, 7.6, p)) * 0.42 * mix(0.3, 1.0, alone) * min(look_powers, 1.4);
  return vec4(vec3(0.953, 0.925, 0.859) * clamp(q, 0.0, 0.9) * in_ * (1.0 - ribbon) + mix(own, vec3(1.0), 0.10) * ribbon, ribbon);` }],
    parts: `
  float in_ = within(min(p - 2.4, q)); vec3 lit = mix(other, vec3(1.0, 0.97, 0.90), 0.40), cream = vec3(0.98, 0.96, 0.90);
  // occupied: lines in the other's ink; disputed: stripes of both inks; a sphere: points of its colour; a neutral zone: bare paper, dotted; allies: two lines of bare paper round them all
  if (kind == OCCUPIED) return over(ink(other * 0.62, in_ * look_powers * 0.34), ink(lit, max(in_ * 0.86 * hatch(SLANT, 6.4, 1.4), 0.95 * line(q, 0.0, 1.4) * within(p))));
  if (kind == DISPUTED) { float b = bands(OTHER_SLANT, 16.0); return over(ink(other * 0.72, in_ * b * 0.72 * look_powers), ink(cream, 0.8 * line(q, 0.0, 1.0) * within(p))); }
  if (kind == SPHERE) return over(ink(other * 0.62, in_ * look_powers * (0.16 + 0.24 * exp(-max(min(p, q), 0.0) / 9.0))), ink(lit, in_ * dots(8.0, 1.1)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(cream, 0.86 * in_), ink(rgb(40.0, 35.0, 36.0), max(0.9 * in_ * dots(5.0, 0.8), 0.9 * line(q, 0.4, 0.9)))); }
  return over(ink(rgb(16.0, 23.0, 44.0), 0.75 * line(p, -3.6, 7.2)), ink(cream, max(line(p, -2.4, 1.2), line(p, -5.2, 1.2))));`,
  },
  between: {
    // a front: a red line, blocks of both sides at it; closed: a line of bare paper with bars across; open: dots
    war: (o) => { stroke(o, [16, 23, 44], 0.6, 5.6); stroke(o, RED, 1, 2.6); stroke(o, CREAM, 1, 3.2, [8, 26], 4.6); stroke(o, RED, 1, 3.2, [8, 26], -4.6); },
    closed: (o) => { stroke(o, [16, 23, 44], 0.7, 5); stroke(o, CREAM, 1, 2); ticks(o, 9, [[0, -4, 0, 4]], CREAM, 1, 1.4); },
    open: (o) => { stroke(o, [16, 23, 44], 0.6, 4); stroke(o, CREAM, 1, 2, [0.01, 5]); }, sphere: (o) => { stroke(o, blend(o.own, CREAM, 0.5), 1, 1.5, [5, 3.4]); },
    zone: { family: STANDARD, weight: 400, italic: true, size: 14, track: 0.12, colour: INK, alpha: 1, halo: { colour: CREAM, alpha: 0.95, width: 4 } },
    sign: (ctx, kind, w, h, k) => signIn(ctx, SIGN_LOOK, ATLAS.between, kind, w, h, k),
  },
  rings: { colour: [226, 230, 236], faint: 0.14, strong: 0.34, width: 0.8, spokes: 0.26, to: 1 },
  grid: { within: true, strokes: [{ width: 0.9, alpha: 0.6, colour: [232, 228, 214] }], code: { family: STANDARD, weight: 700, size: 11, colour: [240, 234, 216], alpha: 0.95, halo: dark(3.2) } },
  // (as railways are drawn: a white line broken in black)
  lanes: { colour: () => CREAM, strokes: [{ width: 3.8, alpha: 0.95, colour: INK }, { width: 2.2, alpha: 1 }], dash: [4.6, 4.6] },
  dots: { r: 1.5, colour: () => CREAM, alpha: 1, edge: { colour: [16, 23, 44], alpha: 0.6 } },
  capital: { form: 'square', r: 5, dot: 2, line: 1.4, colour: INK, fill: CREAM },
  places: { r: 3.6, colour: CREAM }, chosen: [255, 176, 96],
  letters: {
    power: { family: STANDARD, weight: 700, size: 21, most: 36, track: 1, caps: true, colour: (own) => blend(own, CREAM, 0.82), alpha: 0.98, halo: dark(4.4, 0.5) },
    arm: { family: STANDARD, weight: 400, italic: true, size: 15, track: 0.3, colour: [222, 232, 244], alpha: 0.96, halo: dark(3.4) },
    ring: { family: STANDARD, weight: 400, italic: true, size: 12.5, colour: [230, 226, 212], alpha: 0.95, halo: dark(3) },
    capital: { family: STANDARD, weight: 700, size: 14.5, colour: CREAM, alpha: 1, halo: dark(3.8, 0.85) },
    place: { family: STANDARD, weight: 400, italic: true, size: 13.5, colour: [234, 232, 224], alpha: 1, halo: dark(3.2, 0.8) },
    system: { family: STANDARD, weight: 400, size: 13.5, colour: CREAM, alpha: 1, halo: dark(3.2, 0.8) },
  },
};
