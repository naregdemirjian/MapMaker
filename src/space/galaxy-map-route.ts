// The Route diagram (D3066): the galaxy's 2D map as a pilot's chart of its lanes. The galaxy lies under it in white light on a cool
// grey sheet, its dust and arms in it, as the ground lies under any chart; over it a square grid that tells how far a place is from
// the galaxy's middle, across and up. What is read first are the lines: each in a colour and with a number of its own, from stop
// to stop how far it is, at each stop which way the lane leaves it, round each capital a rose of degrees. Beside the galaxy:
// every line at its true length with its stops and whose ground it runs through, and how far the capitals are from one another
// along the lanes. Where a line leaves the sheet, its end and how far that still is.
import { BARLOW, blend, glsl, type MapDesign, type Marked, type Rgb, WHITE } from './galaxy-map-design.ts';
import { round3 } from './galaxy-map-facts.ts';
import { bearingOf, squaresOn } from './galaxy-map-frame.ts';
import { signIn, type SignLook, stroke, ticks } from './galaxy-map-lines.ts';
import { knobsOf, many, strength } from './galaxy-map-look.ts';
import { type NetLeg, type NetLine, onLeg } from './galaxy-map-network.ts';
import { css, type Ctx, laying, scaleLength, type SheetMaker, type SheetSaid, SIGNS } from './galaxy-map-sheet.ts';
import { LOTS, POINTS } from './galaxy-map-strokes.ts';

const INK: Rgb = [24, 32, 46], GREY: Rgb = [92, 104, 120], PAPER: Rgb = [160, 174, 192], DEEP: Rgb = [128, 144, 168], CARD: Rgb = [247, 249, 251], GRID: Rgb = [104, 122, 144], DUST: Rgb = [86, 100, 124], GAS: Rgb = [206, 96, 122], FRONT: Rgb = [200, 24, 40], SLATE: Rgb = [58, 72, 92];
/** How wide its frame is (pixels): the grid's distances stand on it. */
const FRAME = 19;
/** The lines' colours: strong, and each as unlike those before it as may be. */
const TINTS: readonly Rgb[] = [[0, 92, 180], [222, 104, 0], [0, 124, 78], [118, 48, 160], [0, 134, 156], [190, 28, 118], [126, 74, 38], [88, 132, 0], [34, 46, 130], [190, 138, 0], [80, 92, 108], [178, 44, 40]];
/** A power's colour as this chart prints it: deep enough for white ground. */
const deep = (c: Rgb): Rgb => blend(c, INK, Math.max(0.18, (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2] - 96) / 190));
const number = (v: number): string => Math.round(v).toLocaleString('en-GB');
const degrees = (d: number): string => `${String(Math.round(d) % 360).padStart(3, '0')}°`;

/** How far apart the lines of the square grid are (light-years): round, no closer than reads well; and how strong the finer ones between them are. */
function squares(S: number, k: number): { each: number; finer: number; much: number } {
  const steps = Array.from({ length: 8 }, (_, e) => [1, 2, 5].map((m) => m * 10 ** e)).flat(), i = Math.max(0, steps.findIndex((v) => v * S >= 78 * k)), finer = steps[Math.max(0, i - 1)], t = Math.max(0, Math.min(1, (finer * S - 42 * k) / (34 * k))); return { each: steps[i], finer, much: i ? t : 0 };
}
/** The square grid, turned with the galaxy; and a rose of degrees round each capital. */
function marks(o: Marked): void {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], width: W, height: H, look } = o, c = Math.cos(turn), s = Math.sin(turn); ctx.save(); ctx.lineCap = 'butt';
  if (!o.sectors && look.net) {
    const q = squares(S, k), far = Math.hypot(W, H), corners = [[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => [(x - mx) * c + (y - my) * s, (y - my) * c - (x - mx) * s]);
    ctx.save(); ctx.translate(mx, my); ctx.rotate(turn);
    for (const [each, alpha] of [[q.finer, 0.2 * q.much], [q.each, 0.36]] as const) {
      if (alpha <= 0.005) continue; const step = each * S; ctx.strokeStyle = css(GRID, Math.min(1, alpha * look.net)); ctx.lineWidth = 0.7 * k; ctx.beginPath();
      for (const n of [0, 1]) { const all = corners.map((p) => p[n]), from = Math.min(...all), to = Math.max(...all), other = corners.map((p) => p[1 - n]), mid = (Math.min(...other) + Math.max(...other)) / 2; for (let i = Math.ceil(from / step); i * step <= to; i++) { if (each === q.finer && Math.abs((i * each) / q.each - Math.round((i * each) / q.each)) < 1e-6) continue; if (n) { ctx.moveTo(mid - far, i * step); ctx.lineTo(mid + far, i * step); } else { ctx.moveTo(i * step, mid - far); ctx.lineTo(i * step, mid + far); } } } ctx.stroke();
    }
    // (the galaxy's own middle lines a little stronger)
    ctx.strokeStyle = css(GRID, Math.min(1, 0.5 * look.net)); ctx.lineWidth = 0.9 * k; ctx.beginPath(); ctx.moveTo(-1e5, 0); ctx.lineTo(1e5, 0); ctx.moveTo(0, -1e5); ctx.lineTo(0, 1e5); ctx.stroke(); ctx.restore();
  }
  if (!o.few && look.roses) for (const p of o.seats ?? []) {
    const x = mx + S * (p.x * c + p.y * s), y = my + S * (p.x * s - p.y * c), near = Math.max(0, Math.min(1, Math.log2((S * o.radius) / (0.46 * 1118 * k)) / 2)), r = (25 + 21 * near) * k; if (x < -r - 20 * k || y < -r - 20 * k || x > W + r + 20 * k || y > H + r + 20 * k) continue;
    const seen = Math.min(1, look.roses); ctx.strokeStyle = css(CARD, 0.5 * seen); ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.stroke(); ctx.strokeStyle = css(INK, 0.6 * seen); ctx.lineWidth = 0.8 * k; ctx.stroke();
    for (const [each, long, width] of [[10, 3, 0.7], [30, 5.5, 1]] as const) { ctx.lineWidth = width * k; ctx.beginPath(); for (let d = 0; d < 360; d += each) { if (each === 10 && d % 30 === 0) continue; const a = turn - (d * Math.PI) / 180; ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a)); ctx.lineTo(x + (r - long * k) * Math.cos(a), y + (r - long * k) * Math.sin(a)); } ctx.stroke(); }
    // (0 degrees: a small arrow)
    ctx.fillStyle = css(INK, 0.75 * seen); ctx.beginPath(); for (const [u, v] of [[7, 0], [0.5, 3], [0.5, -3]]) { const a = turn; ctx.lineTo(x + (r + u * k) * Math.cos(a) - v * k * Math.sin(a), y + (r + u * k) * Math.sin(a) + v * k * Math.cos(a)); } ctx.closePath(); ctx.fill();
    if (near > 0.6) { ctx.font = `600 ${(8.5 * k).toFixed(1)}px ${BARLOW}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (let d = 30; d < 360; d += 30) { const a = turn - (d * Math.PI) / 180; ctx.save(); ctx.translate(x + (r + 7 * k) * Math.cos(a), y + (r + 7 * k) * Math.sin(a)); ctx.rotate(a + (Math.sin(a) > 0.02 ? -Math.PI / 2 : Math.PI / 2)); ctx.strokeStyle = css(CARD, 0.7 * seen); ctx.lineWidth = 2.4 * k; ctx.lineJoin = 'round'; ctx.strokeText(String(d), 0, 0); ctx.fillStyle = css(INK, 0.8 * seen); ctx.fillText(String(d), 0, 0); ctx.restore(); } }
  }
  ctx.restore();
}

/** A line's number on its colour. */
function shield(ctx: Ctx, no: number, colour: Rgb, x: number, y: number, k: number): void {
  ctx.font = `700 ${(10.5 * k).toFixed(1)}px ${BARLOW}`; const text = String(no), w = Math.max(15 * k, ctx.measureText(text).width + 8 * k), h = 14 * k; ctx.fillStyle = css(WHITE); ctx.beginPath(); ctx.roundRect(x - w / 2 - 1.4 * k, y - h / 2 - 1.4 * k, w + 2.8 * k, h + 2.8 * k, 3.4 * k); ctx.fill(); ctx.fillStyle = css(colour); ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 2.4 * k); ctx.fill(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = css(WHITE); ctx.fillText(text, x, y + 0.7 * k);
}
/** On the lanes: each line's number, once to so much of it; from stop to stop how far it is; and which way a lane leaves a stop. Each where nothing else stands. */
const small: NonNullable<MapDesign['small']> = (o, free) => {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], width: W, height: H, look, net } = o; if (!net || !look.told) return; const c = Math.cos(turn), s = Math.sin(turn), px = (x: number, y: number): [number, number] => [mx + S * (x * c + y * s), my + S * (x * s - y * c)];
  const taken: Array<[number, number, number, number]> = [], put = (x: number, y: number, w: number, h: number, lane: number): boolean => { if (x < 0 || y < 0 || x > W || y > H || !free(x - w, y - h, x + w, y + h, lane) || taken.some((q) => q[0] < x + w && q[2] > x - w && q[1] < y + h && q[3] > y - h)) return false; taken.push([x - w, y - h, x + w, y + h]); return true; };
  const at = (l: NetLeg, share: number): { x: number; y: number; lean: number } => { const [x, y, dx, dy] = onLeg(l, share), [a, b] = px(x, y); return { x: a, y: b, lean: Math.atan2(dx * s - dy * c, dx * c + dy * s) }; }, upright = (lean: number): number => (Math.cos(lean) < 0 ? lean + Math.PI : lean), sight = (l: NetLeg): boolean => { const a = at(l, 0), b = at(l, 1); return Math.max(a.x, b.x) > -40 && Math.min(a.x, b.x) < W + 40 && Math.max(a.y, b.y) > -40 && Math.min(a.y, b.y) < H + 40; };
  ctx.save(); ctx.lineJoin = 'round'; ctx.textBaseline = 'middle';
  for (const l of net.lines) {
    // (its number stands in the longest leg of each piece of it, pieces no shorter than so many pixels: so it stays where it is as the map is moved)
    const n = 2 ** Math.max(0, Math.floor(Math.log2((l.long * S) / (560 * k)))), long: Array<{ leg: NetLeg; of: number }> = []; let far = 0; for (const leg of l.legs) { const i = Math.min(n - 1, Math.floor(((far + leg.long / 2) / l.long) * n)); far += leg.long; if (!long[i] || leg.long > long[i].leg.long) long[i] = { leg, of: i }; }
    for (const q of long) if (q && q.leg.long * S > 30 * k && sight(q.leg)) for (const share of [0.5, 0.4, 0.6, 0.32, 0.68]) { const p = at(q.leg, share); if (put(p.x, p.y, 10 * k, 9 * k, q.leg.lane)) { shield(ctx, l.no, TINTS[l.tint], p.x, p.y, k); break; } }
  }
  if (look.told > 1) { ctx.font = `600 ${(9.5 * k).toFixed(1)}px ${BARLOW}`; ctx.textAlign = 'center'; for (const l of net.lines) for (const leg of l.legs) {
    const text = number(leg.long), wide = ctx.measureText(text).width / 2 + 3 * k; if (leg.long * S < 2 * wide + 20 * k || !sight(leg)) continue;
    for (const share of [0.5, 0.36, 0.64, 0.26, 0.74]) { const p = at(leg, share), cos = Math.abs(Math.cos(p.lean)), sin = Math.abs(Math.sin(p.lean)), h = 6 * k; if (!put(p.x, p.y, wide * cos + h * sin, wide * sin + h * cos, leg.lane)) continue; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(upright(p.lean)); ctx.fillStyle = css(CARD); ctx.beginPath(); ctx.roundRect(-wide, -h, 2 * wide, 2 * h, 2 * k); ctx.fill(); ctx.strokeStyle = css(TINTS[l.tint], 0.9); ctx.lineWidth = 0.8 * k; ctx.stroke(); ctx.fillStyle = css(INK); ctx.fillText(text, 0, 0.6 * k); ctx.restore(); break; }
  } }
  if (look.told > 2) { ctx.font = `600 ${(9 * k).toFixed(1)}px ${BARLOW}`; for (const l of net.lines) l.legs.forEach((leg, i) => {
    if (leg.long * S < 150 * k || !sight(leg)) return; const a = l.stops[i], b = l.stops[i + 1]; for (const [share, d] of [[(24 * k) / (leg.long * S), bearingOf(b.x - a.x, b.y - a.y)], [1 - (24 * k) / (leg.long * S), bearingOf(a.x - b.x, a.y - b.y)]] as const) {
      const p = at(leg, share), lean = upright(p.lean), text = degrees(d); for (const off of [-9, 9]) { const x = p.x - off * k * Math.sin(lean) * -1, y = p.y + off * k * Math.cos(lean); if (!put(x, y, 10 * k, 5 * k, leg.lane)) continue; ctx.save(); ctx.translate(x, y); ctx.rotate(lean); ctx.textAlign = 'center'; ctx.strokeStyle = css(CARD, 0.75); ctx.lineWidth = 2.6 * k; ctx.strokeText(text, 0, 0); ctx.fillStyle = css(SLATE); ctx.fillText(text, 0, 0); ctx.restore(); break; }
    }
  }); }
  ctx.restore();
};

/** A line drawn straight at its true length: its stops where they are along it, and under it whose ground it runs through. */
function strip(ctx: Ctx, said: SheetSaid, q: NetLine, l: number, y: number, long: number, k: number): void {
  const at = (far: number): number => l + (far / (q.long || 1)) * long, n = Math.max(8, Math.round(long / (3 * k))); let i = 0; ctx.lineCap = 'butt';
  // (whose: asked at even steps along it, by its curves on the map)
  if (said.whose) { let far = 0; const own: Array<string | null> = []; for (let j = 0, leg = 0; j < n; j++) { const want = ((j + 0.5) / n) * q.long; while (leg < q.legs.length - 1 && far + q.legs[leg].long < want) far += q.legs[leg++].long; const [x, y_] = onLeg(q.legs[leg], (want - far) / (q.legs[leg].long || 1)), c = said.whose(x, y_); own.push(c && css(c)); } while (i < n) { let j = i; while (j + 1 < n && own[j + 1] === own[i]) j++; if (own[i]) { ctx.fillStyle = own[i]!; ctx.fillRect(l + (i * long) / n, y + 6.5 * k, ((j - i + 1) * long) / n, 3 * k); } i = j + 1; } }
  ctx.strokeStyle = css(TINTS[q.tint]); ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(l + long, y); ctx.stroke(); q.stops.forEach((s, j) => { const end = j === 0 || j === q.stops.length - 1; ctx.beginPath(); ctx.arc(at(s.far), y, (end ? 3.6 : 2.4) * k, 0, 2 * Math.PI); ctx.fillStyle = css(WHITE); ctx.fill(); ctx.strokeStyle = css(INK); ctx.lineWidth = (end ? 1.3 : 0.9) * k; ctx.stroke(); });
}

/** Its frame with the grid's distances, its title, the lines, the ways between the capitals, the signs, the scale; and where a line leaves the sheet, where to. */
const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k, scale: S } = box, on = laying(ctx, box, BARLOW, FRAME), { f, font, spaced, wide, short } = on, room = f + 12 * k, foot = y + h - room, pad = 12 * k, net = said.net, look = said.look, figures = look?.figures ?? 3, [mx, my] = said.middle ?? [x + w / 2, y + h / 2], turn = said.turn ?? 0, r = 0.92 * (said.radius ?? 0) * S;
  const clear = (l: number, t: number, bw: number, bh: number): boolean => r > 0 && Math.hypot(Math.max(0, l - mx, mx - l - bw), Math.max(0, t - my, my - t - bh)) > r;
  const small = font(400, 12), name = font(600, 13), head = font(700, 11), bar = 19 * k;
  const card = (l: number, t: number, bw: number, bh: number, title?: string, right?: string): void => { ctx.fillStyle = css(CARD, 0.95); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = css(INK, 0.9); ctx.lineWidth = 0.9 * k; ctx.strokeRect(l, t, bw, bh); if (title === undefined) return; ctx.fillStyle = css(INK); ctx.fillRect(l, t, bw, bar); ctx.fillStyle = css(WHITE); ctx.font = head; ctx.textAlign = 'left'; spaced(0.7); ctx.fillText(title, l + pad, t + bar / 2 + 0.6 * k); if (right) { ctx.textAlign = 'right'; ctx.fillText(right, l + bw - pad, t + bar / 2 + 0.6 * k); } spaced(0); };

  // ---- the frame: how far the grid's lines are from the galaxy's middle, across and up
  on.parts.push(() => {
    ctx.fillStyle = css(CARD, 0.97); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.rect(x + f, y + f, w - 2 * f, h - 2 * f); ctx.fill('evenodd'); ctx.strokeStyle = css(INK); ctx.lineWidth = 1.2 * k; ctx.strokeRect(x + f, y + f, w - 2 * f, h - 2 * f); if (!said.radius) return;
    const edge = [x + f, y + f, x + w - f, y + h - f] as const, lies = { middle: [mx, my] as const, turn }, q = squares(S, k), out = (c: { side: number; x: number; y: number }, long: number): void => { ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + [0, 1, 0, -1][c.side] * long, c.y + [-1, 0, 1, 0][c.side] * long); };
    ctx.lineWidth = 0.9 * k; ctx.beginPath(); for (const c of squaresOn(lies, edge, q.each * S)) out(c, 4.5 * k); ctx.stroke(); ctx.font = font(600, 10); ctx.fillStyle = css(INK); ctx.textAlign = 'center';
    for (const c of squaresOn(lies, edge, q.each * S)) { const along = c.side % 2 ? c.y - y : c.x - x, end = c.side % 2 ? h : w, v = c.at * q.each, text = v === 0 ? '0 light-years' : `${v < 0 ? '−' : ''}${number(Math.abs(v))}`; if (along < 48 * k || along > end - 48 * k) continue; ctx.save(); ctx.translate(c.x + [0, 1, 0, -1][c.side] * 11.5 * k, c.y + [-1, 0, 1, 0][c.side] * 11.5 * k); if (c.side % 2) ctx.rotate(c.side === 1 ? Math.PI / 2 : -Math.PI / 2); ctx.fillText(text, 0, 0.5 * k); ctx.restore(); }
  });

  // ---- the title; under it how far the capitals are from one another along the lanes
  const right = x + w - room; let down = y + room;
  const seats = net?.seats ?? [], cell = 54 * k, shown = seats.slice(0, 9), sideways = shown.length > 1 ? (shown.length - 1) * cell + Math.max(...shown.map((q) => wide(q.name, name))) + 2 * pad + 4 * k : 0;
  if (said.title && w >= 520 * k) {
    const big = font(700, 21), most = 0.4 * w - 2 * pad, title = short(said.title, big, most), lanes = net?.lines.length ? `${net.lines.length} ${net.lines.length === 1 ? 'line' : 'lines'}, ${round3(net.lines.reduce((a, l) => a + l.long, 0))} light-years of lanes` : '', rows = [said.under || said.date || '', lanes].filter(Boolean).map((v) => short(v, small, most)), bw = Math.max(figures > 1 && w >= 1200 * k ? sideways : 0, wide(title, big), ...rows.map((v) => wide(v, small))) + 2 * pad, bh = 36 * k + rows.length * 17 * k + 4 * k, l = right - bw, t = down;
    on.put(l, t, bw, bh, () => { card(l, t, bw, bh); ctx.fillStyle = css(INK); ctx.fillRect(l, t, bw, 5 * k); ctx.textAlign = 'left'; ctx.font = big; ctx.fillText(title, l + pad, t + 23 * k); ctx.font = small; ctx.fillStyle = css(GREY); rows.forEach((v, i) => ctx.fillText(v, l + pad, t + (43 + 17 * i) * k)); }); down += bh + 11 * k;
  }
  if (figures > 1 && shown.length > 1 && w >= 1200 * k) {
    const row = 20 * k, bw = sideways, bh = bar + shown.length * row + 8 * k, l = right - bw, t = down; if (clear(l, t, bw, bh)) { on.put(l, t, bw, bh, () => {
      card(l, t, bw, bh, 'ALONG THE LANES, LIGHT-YEARS'); ctx.lineWidth = 0.7 * k; shown.forEach((q, i) => {
        const at = t + bar + 4 * k + (i + 0.5) * row; if (i) { ctx.strokeStyle = css(INK, 0.22); ctx.beginPath(); ctx.moveTo(l + pad, at - row / 2); ctx.lineTo(l + pad + i * cell, at - row / 2); ctx.stroke(); }
        ctx.font = small; ctx.textAlign = 'right'; ctx.fillStyle = css(INK); for (let j = 0; j < i; j++) { const v = net!.between[i][j]; ctx.fillText(v === null ? '–' : round3(v), l + pad + (j + 1) * cell - 9 * k, at); } ctx.font = name; ctx.textAlign = 'left'; ctx.fillText(q.name, l + pad + i * cell + 2 * k, at);
      });
    }); down += bh + 11 * k; }
  }

  // ---- the lines at their true lengths, beside the galaxy; where they have no room there, their names in the key
  const lines = [...(net?.lines ?? [])], fitted = Math.max(1, Math.min(9, Math.floor((0.42 * h) / (39 * k)))), column = 344 * k, top = y + Math.max(room, 78 * k), some = lines.slice(0, lines.length > fitted ? fitted - 1 : fitted), high = bar + some.length * 39 * k + (lines.length > some.length ? 18 * k : 0) + 6 * k, strips = figures > 0 && lines.length > 0 && w >= 1200 * k && clear(x + room, top, column, high);
  if (strips) on.put(x + room, top, column, high, () => {
    const l = x + room, most = Math.max(...some.map((q) => q.long), 1); card(l, top, column, high, 'LINES', 'STOPS     LIGHT-YEARS');
    some.forEach((q, i) => { const t = top + bar + 4 * k + i * 39 * k, from = l + pad; shield(ctx, q.no, TINTS[q.tint], from + 7.5 * k, t + 11 * k, k); ctx.textAlign = 'left'; ctx.font = name; ctx.fillStyle = css(INK); ctx.fillText(short(titleOf(q), name, 170 * k), from + 23 * k, t + 11 * k); ctx.textAlign = 'right'; ctx.font = small; ctx.fillStyle = css(GREY); ctx.fillText(String(q.stops.length), l + column - pad - 74 * k, t + 11 * k); ctx.font = name; ctx.fillStyle = css(INK); ctx.fillText(round3(q.long), l + column - pad, t + 11 * k); strip(ctx, said, q, from + 4 * k, t + 25 * k, (q.long / most) * (column - 2 * pad - 8 * k), k); });
    if (lines.length > some.length) { ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = css(GREY); ctx.fillText(`and ${lines.length - some.length} more`, l + pad + 23 * k, top + bar + some.length * 39 * k + 12 * k); }
  });

  // ---- the key: the lines (where they are not told above), then the signs
  const listed = strips ? [] : lines.length ? lines.map((q) => ({ no: q.no as number | null, colour: TINTS[q.tint], text: titleOf(q), stops: q.stops.length })) : [...(said.lines ?? [])].sort((a, b) => b.stops - a.stops).map((q) => ({ no: null as number | null, colour: q.colour, text: q.round ? `${q.from}, round` : `${q.from} – ${q.to}`, stops: q.stops }));
  const signs = said.signs ?? [], any = lines.length > 0 || (said.lines?.length ?? 0) > 0;
  if ((listed.length || signs.length || any) && w >= 700 * k && h >= 420 * k) {
    const row = 19 * k, swatch = 30 * k, own: Array<{ text: string; draw(l: number, m: number): void }> = any ? [
      { text: 'Capital, with its rose of degrees', draw: (l, m) => { ctx.strokeStyle = css(INK, 0.6); ctx.lineWidth = 0.8 * k; ctx.beginPath(); ctx.arc(l + swatch / 2, m, 7.6 * k, 0, 2 * Math.PI); ctx.stroke(); ring(ctx, l + swatch / 2, m, 4.4 * k, 1.5 * k, INK); ctx.fillStyle = css(INK); ctx.beginPath(); ctx.arc(l + swatch / 2, m, 1.5 * k, 0, 2 * Math.PI); ctx.fill(); } },
      { text: 'Stop; end of a line, or where lines meet', draw: (l, m) => { ring(ctx, l + 8 * k, m, 2.9 * k, 1.1 * k, INK); ring(ctx, l + 22 * k, m, 4.4 * k, 1.5 * k, INK); } },
      ...(net && (look?.told ?? 3) > 1 ? [{ text: 'Light-years from stop to stop', draw: (l: number, m: number) => { ctx.strokeStyle = css(TINTS[0]); ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.moveTo(l, m); ctx.lineTo(l + swatch, m); ctx.stroke(); ctx.fillStyle = css(CARD); ctx.strokeStyle = css(TINTS[0]); ctx.lineWidth = 0.8 * k; ctx.beginPath(); ctx.roundRect(l + 4 * k, m - 5.5 * k, swatch - 8 * k, 11 * k, 2 * k); ctx.fill(); ctx.stroke(); ctx.font = font(600, 8.5); ctx.textAlign = 'center'; ctx.fillStyle = css(INK); ctx.fillText('4,200', l + swatch / 2, m + 0.5 * k); } }] : []),
    ] : [];
    const under = own.length + signs.length, fit = Math.max(1, Math.floor((0.52 * h) / row) - 1 - under), list = listed.length > fit ? listed.slice(0, Math.max(1, fit - 1)) : listed, more = listed.length > list.length ? `and ${listed.length - list.length} more` : '', text = list.map((q) => short(q.text, name, 220 * k)), count = list.map((q) => `${q.stops} stops`), from = 11 * k + swatch;
    const bw = 2 * pad + Math.max(...own.map((q) => from + wide(q.text, small)), ...signs.map((q) => from + wide(SIGNS[q], small)), ...text.map((v, i) => from + wide(v, name) + 18 * k + wide(count[i], small)), 60 * k), top_ = listed.length ? bar : 5 * k, first = (list.length + (more ? 1 : 0)) * row, gap = first && under ? 8 * k : 0, bh = top_ + first + gap + under * row + 8 * k, l = x + room, t = foot - (box.free?.left ?? 0) - bh;
    on.put(l, t, bw, bh, () => {
      card(l, t, bw, bh, listed.length ? 'LINES' : undefined); let at = t + top_ + 4 * k + row / 2;
      list.forEach((q, i) => { ctx.strokeStyle = css(q.colour); ctx.lineCap = 'butt'; ctx.lineWidth = 3.2 * k; ctx.beginPath(); ctx.moveTo(l + pad, at); ctx.lineTo(l + pad + swatch, at); ctx.stroke(); if (q.no !== null) shield(ctx, q.no, q.colour, l + pad + swatch / 2, at, 0.9 * k); ctx.textAlign = 'left'; ctx.font = name; ctx.fillStyle = css(INK); ctx.fillText(text[i], l + pad + from, at + 0.5 * k); ctx.textAlign = 'right'; ctx.font = small; ctx.fillStyle = css(GREY); ctx.fillText(count[i], l + bw - pad, at + 0.5 * k); at += row; });
      if (more) { ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = css(GREY); ctx.fillText(more, l + pad + from, at); at += row; } if (gap) { ctx.fillStyle = css(INK, 0.3); ctx.fillRect(l + pad, at - row / 2 + 3.5 * k, bw - 2 * pad, 0.8 * k); at += gap; }
      for (const q of own) { q.draw(l + pad, at); ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = css(INK); ctx.fillText(q.text, l + pad + from, at + 0.5 * k); at += row; }
      for (const q of signs) { ctx.save(); ctx.translate(l + pad, at - 5 * k); signIn(ctx, SIGN_LOOK, ROUTE.between, q, swatch, 10 * k, k); ctx.restore(); ctx.font = small; ctx.textAlign = 'left'; ctx.fillStyle = css(INK); ctx.fillText(SIGNS[q], l + pad + from, at + 0.5 * k); at += row; }
    });
  }

  // ---- the scale
  const ly = scaleLength(S, Math.min(260 * k, 0.2 * w));
  if (ly && w >= 520 * k) {
    const len = ly * S, text = `${number(ly)} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, small)) + 2 * pad, bh = 38 * k, l = x + w - room - (box.free?.right ?? 0) - bw, t = foot - bh, from = l + (bw - len) / 2;
    on.put(l, t, bw, bh, () => { card(l, t, bw, bh); ctx.textAlign = 'center'; ctx.fillStyle = css(INK); ctx.font = small; ctx.fillText(text, l + bw / 2, t + 13.5 * k); for (let i = 0; i < 5; i++) { ctx.fillStyle = css(i % 2 ? WHITE : INK); ctx.fillRect(from + (i * len) / 5, t + 24 * k, len / 5, 4.5 * k); } ctx.strokeStyle = css(INK); ctx.lineWidth = 0.9 * k; ctx.strokeRect(from, t + 24 * k, len, 4.5 * k); });
  }

  // ---- where a line leaves the sheet: its number, its end that way, and how far that still is from the last stop in sight
  if (figures > 2 && w >= 700 * k && h >= 420 * k) {
    const c = Math.cos(turn), s = Math.sin(turn), at = (a: number, b: number): [number, number] => [mx + S * (a * c + b * s), my + S * (a * s - b * c)], edge = [x + f, y + f, x + w - f, y + h - f] as const, inside = ([a, b]: readonly [number, number]): boolean => a >= edge[0] && a <= edge[2] && b >= edge[1] && b <= edge[3], tag = font(600, 12);
    for (const q of lines) q.legs.forEach((leg, i) => {
      const a = q.stops[i], b = q.stops[i + 1], ia = inside(at(a.x, a.y)), ib = inside(at(b.x, b.y)); if (ia === ib) return; const ahead = ia, end = ahead ? q.stops[q.stops.length - 1] : q.stops[0], left = ahead ? q.long - a.far : b.far; let lo = 0, hi = 1; for (let n = 0; n < 14; n++) { const m = (lo + hi) / 2, [u, v] = onLeg(leg, ahead ? m : 1 - m); if (inside(at(u, v))) lo = m; else hi = m; }
      const [u, v] = onLeg(leg, ahead ? lo : 1 - lo), [cx, cy] = at(u, v), text = `${end.name}  ${round3(left)}`, bw = wide(text, tag) + 30 * k, bh = 18 * k; let l = Math.max(edge[0] + 5 * k, Math.min(edge[2] - bw - 5 * k, cx - bw / 2)), t = Math.max(edge[1] + 5 * k, Math.min(edge[3] - bh - 5 * k, cy - bh / 2));
      // (moved along the edge until it lies on none of the sheet's boxes, nor under the software's own buttons)
      const ok = (l_: number, t_: number): boolean => on.done().clear(l_, t_, l_ + bw, t_ + bh) >= 3 * k && !(l_ < x + 500 * k && t_ < y + 74 * k) && !(t_ + bh > y + h - 70 * k && (l_ + bw > x + w - 150 * k || l_ < x + 360 * k)); if (!ok(l, t)) { const flat = cy - edge[1] < 2 || edge[3] - cy < 2, near = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].map((n) => (flat ? [l + n * 16 * k, t] : [l, t + n * 16 * k])).find(([l_, t_]) => ok(l_, t_)); if (!near) return; [l, t] = near; }
      on.put(l, t, bw, bh, () => { ctx.fillStyle = css(CARD, 0.97); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = css(TINTS[q.tint]); ctx.lineWidth = 1.4 * k; ctx.strokeRect(l, t, bw, bh); shield(ctx, q.no, TINTS[q.tint], l + 12 * k, t + bh / 2, 0.88 * k); ctx.textAlign = 'left'; ctx.font = tag; ctx.fillStyle = css(INK); ctx.fillText(text, l + 24 * k, t + bh / 2 + 0.6 * k); });
    });
  }
  return on.done();
};
const titleOf = (q: NetLine): string => (q.round ? `${q.stops[0].name}, round` : `${q.stops[0].name} – ${q.stops[q.stops.length - 1].name}`);
/** A stop's sign. */
function ring(ctx: Ctx, x: number, y: number, r: number, line: number, colour: Rgb): void { ctx.beginPath(); ctx.arc(x, y, r - line / 2, 0, 2 * Math.PI); ctx.fillStyle = css(WHITE); ctx.fill(); ctx.strokeStyle = css(colour); ctx.lineWidth = line; ctx.stroke(); }

const SIGN_LOOK: SignLook = { own: [118, 142, 176], other: [70, 90, 122], ground: 0.35, rim: { colour: [70, 88, 114], width: 1 }, lines: [4.4, 1, 0.9], stripes: [8, 0.5], dots: [5, 0.8, 0.95], sphere: 0.16, zone: { colour: CARD, alpha: 0.9, mark: SLATE, as: 'slant' }, allied: { colour: SLATE, width: 1.6 }, crossed: true };
export const ROUTE: MapDesign = {
  id: 'route', name: 'Route diagram', hint: 'A pilot’s chart of the lanes: each line numbered, distances from stop to stop, bearings, and how far the capitals are along them; the galaxy lies under it.', paper: true, sky: PAPER, sheet, marks, small,
  knobs: knobsOf({ systems: 0, soon: 1.75 }, [
    strength('hidden', 'Dust and gas', 'How strongly the dust that hides and the glowing gas are marked'),
    strength('points', 'Points of light', 'How many points stand for the stars themselves: the more stars, the more of them'),
    many('told', 'Told along the lanes', 'How much: the lines’ numbers; how far it is from stop to stop; which way a lane leaves a stop', 3),
    strength('net', 'Square grid', 'How strong the grid is that tells how far a place is from the galaxy’s middle, across and up; none leaves it out'),
    strength('roses', 'Roses of degrees', 'How strong the circle of degrees round each capital is; none leaves them out', 1, 1),
    many('figures', 'Tables beside it', 'How many: every line with its stops; how far the capitals are from one another along the lanes; where the lines lead that leave the sheet', 3),
  ]),
  ground: {
    galaxy: `
  vec4 v = fine(at), n = near(at), o = far(at); float by = px / (uHalf / MEANT), g = look_galaxy, close = 1.0 - smoothstep(4.0, 70.0, by);
  // the galaxy heightened in white on toned paper, a little deeper where the disc lies: the old stars a warm glow, the young ones clear and sharp, so that the arms are read
  float old = clamp(log(1.0 + v.x * uNorm.x / 2.0) / 6.0, 0.0, 1.0), disc = smoothstep(0.0, 0.40, log(1.0 + dot(o.xy, uNorm.xy) / 2.0) / 6.2), arms = (1.0 - exp(-1.05 * v.y)) * (0.45 + 0.55 * smoothstep(0.6, 1.5, n.y / (o.y + 0.08)));
  vec3 c = mix(${glsl(PAPER)}, ${glsl(DEEP)}, 0.85 * disc * min(g, 1.3)); c = mix(c, rgb(253.0, 246.0, 232.0), min(1.0, 1.25 * pow(old, 2.3) * g)); c = mix(c, rgb(248.0, 252.0, 255.0), min(0.97, mix(1.05, 0.72, close) * arms * g));
  // (dust: threads of a deeper slate where it lies in lanes, a breath of it elsewhere, paler near by; points of light for the stars; glowing gas: a pale tint and, nearer, its outline)
  float lane = smoothstep(0.0, 1.5, v.z / (o.z + 0.16) - 0.8), hides = (1.0 - exp(-0.8 * max(v.z - 0.12, 0.0))) * (0.22 + 0.78 * lane) * min(1.0, look_hidden * min(g, 1.0)); c = mix(c, ${glsl(DUST)}, min(0.86, mix(0.72, 0.34, close) * hides * max(1.0, look_hidden)));
  vec2 s = stars(at, px, clamp(look_points * (0.05 + 0.50 * arms + 0.22 * old) * (1.0 - 0.7 * hides) * smoothstep(0.02, 0.5, o.x + o.y), 0.0, 0.9)); c = mix(c, vec3(1.0), s.x * mix(0.55, 0.85, close) * min(1.0, 2.0 * look_points));
  return mix(c, ${glsl(GAS)}, min(0.9, look_hidden * min(g, 1.0) * (mix(0.26, 0.34, close) * smoothstep(0.6, 4.0, v.w) + 0.34 * close * line(v.w, 0.8, slope(v.w), 0.9))));`,
    reach: { in: 34, parts: 5 }, helps: LOTS + POINTS,
    power: [{ lay: `
  // a pale tint that deepens towards the border, as on printed charts, and a fine line
  float in_ = within(p), near_ = mix(0.45, 1.0, alone), q = max(p, 0.0), edge = line(p, 0.5, mix(0.8, 1.15, alone)) * near_, fill = min(0.9, look_powers * (0.13 + near_ * (0.30 * exp(-q / 4.0) + 0.12 * exp(-q / 14.0)))) * in_; vec3 dark = own * 0.66; return vec4(own * fill * (1.0 - edge) + dark * edge, fill * (1.0 - edge) + edge);` }],
    parts: `
  float in_ = within(min(p - 1.2, q)); vec3 rim = other * 0.66, card = rgb(247.0, 249.0, 251.0);
  if (kind == OCCUPIED) return over(ink(other, 0.12 * in_ * look_powers), ink(rim, max(0.62 * in_ * hatch(SLANT, 6.5, 1.0), 0.95 * line(q, 0.0, 1.1) * within(p))));
  if (kind == DISPUTED) return over(ink(own * 0.66, 0.55 * in_ * hatch(OTHER_SLANT, 6.5, 1.0)), ink(rim, max(0.6 * in_ * hatch(SLANT, 6.5, 1.0), 0.9 * line(q, 0.0, 1.1) * within(p))));
  if (kind == SPHERE) return over(ink(other, 0.08 * in_ * look_powers), ink(rim, 0.8 * in_ * dots(8.5, 1.0)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(card, 0.78 * in_), ink(${glsl(SLATE)}, max(0.42 * in_ * hatch(OTHER_SLANT, 5.0, 0.8), 0.9 * line(q, 0.4, 1.0)))); }
  return over(ink(card, 0.8 * line(p, -1.4, 1.4)), ink(${glsl(SLATE)}, line(p, -2.8, 1.6)));`,
  },
  between: {
    // a red line with teeth to both sides; two slate lines barred; one of dashes
    war: (o) => { stroke(o, CARD, 0.75, 5); stroke(o, FRONT, 1, 1.9); ticks(o, 13, [[0, -4, 0, 4]], FRONT, 1, 1.5); },
    closed: (o) => { stroke(o, CARD, 0.85, 5); stroke(o, SLATE, 1, 1, [], 1.5); stroke(o, SLATE, 1, 1, [], -1.5); ticks(o, 9, [[0, -3.4, 0, 3.4]], SLATE, 1, 1.2); },
    open: (o) => { stroke(o, CARD, 0.8, 4); stroke(o, SLATE, 1, 1.4, [7, 5]); }, sphere: (o) => { stroke(o, deep(o.own), 0.95, 1.1, [6, 3.6]); },
    zone: { family: BARLOW, weight: 600, size: 11, track: 0.12, caps: true, colour: SLATE, alpha: 1, halo: { colour: CARD, alpha: 0.95, width: 3.6 } },
    sign: (ctx, kind, w, h, k) => signIn(ctx, SIGN_LOOK, ROUTE.between, kind, w, h, k),
  },
  rings: { colour: GRID, faint: 0, strong: 0, width: 0.8, bare: true, squares: true, step: (scale, size) => squares(scale, size).each },
  grid: { strokes: [{ width: 2.4, alpha: 0.55, colour: CARD }, { width: 0.9, alpha: 0.7, colour: GRID }], code: { family: BARLOW, weight: 700, size: 12, colour: [84, 100, 122], alpha: 0.95, halo: { colour: CARD, alpha: 0.7, width: 3 } } },
  lanes: { colour: () => TINTS[0], strokes: [{ width: 6, alpha: 0.95, colour: WHITE }, { width: 3.1, alpha: 1 }], room: { half: 4, cost: 0.7, stops: 24, over: true }, lines: { tints: TINTS, stop: 3.3, end: 5, line: [1.2, 1.6], ink: INK } },
  dots: { r: 1.05, colour: (own) => (own ? blend(deep(own), INK, 0.25) : [96, 108, 124]), alpha: 0.9 },
  capital: { form: 'ring', r: 6.4, dot: 2.2, line: 1.9, colour: INK, fill: WHITE },
  places: { r: 3.3, colour: SLATE }, chosen: [222, 40, 60],
  letters: {
    power: { family: BARLOW, weight: 700, size: 23, most: 38, track: 0.95, caps: true, colour: (own) => deep(own), alpha: 0.62, halo: { colour: CARD, alpha: 0.28, width: 3.4 } },
    arm: { family: BARLOW, weight: 600, size: 12, track: 0.34, caps: true, colour: [54, 76, 110], alpha: 0.95, halo: { colour: CARD, alpha: 0.55, width: 3 } },
    ring: { family: BARLOW, weight: 400, size: 11, colour: GREY, alpha: 0.9, halo: { colour: CARD, alpha: 0.8, width: 3 } },
    capital: { family: BARLOW, weight: 700, size: 17, colour: INK, alpha: 1, halo: { colour: CARD, alpha: 0.92, width: 3.8 } },
    end: { family: BARLOW, weight: 700, size: 14, colour: INK, alpha: 1, halo: { colour: CARD, alpha: 0.92, width: 3.4 } },
    stop: { family: BARLOW, weight: 600, size: 13, colour: [34, 44, 60], alpha: 1, halo: { colour: CARD, alpha: 0.9, width: 3.2 } },
    place: { family: BARLOW, weight: 400, size: 12, colour: [66, 80, 100], alpha: 1, halo: { colour: CARD, alpha: 0.75, width: 2.8 } },
    system: { family: BARLOW, weight: 400, size: 12, colour: [58, 68, 84], alpha: 1, halo: { colour: CARD, alpha: 0.75, width: 2.8 } },
  },
};
