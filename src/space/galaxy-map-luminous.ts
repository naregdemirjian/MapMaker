// The Luminous (D3067): the galaxy's 2D map as a projection of light. Each kind of matter shines in a light of its own, as
// observatories lay the pictures of several instruments over one another: old stars, young ones, glowing gas, and dust where
// starlight warms it; how strong each is, is the user's. Over that lie points of light, the more the more stars there are. The
// powers' grounds let the galaxy shine in their own colours. Round it stands a circle of degrees, with how much light lies which
// way (galaxy-map-facts.ts) and which way the capitals lie; beside it its name, what the lights mean, the powers, and, close in,
// what part of the galaxy is in sight.
import { blend, INTER, type MapDesign, type Marked, RAJDHANI, type Rgb, WHITE } from './galaxy-map-design.ts';
import { type GalaxyFacts, round3 } from './galaxy-map-facts.ts';
import { bearingOf, dial, inSmall, onDial } from './galaxy-map-frame.ts';
import { sight } from './galaxy-map-grid.ts';
import type { LayerName } from './galaxy-map-layers.ts';
import { signIn, type SignLook, stroke, ticks } from './galaxy-map-lines.ts';
import { knobsOf, many, strength } from './galaxy-map-look.ts';
import { css, type Ctx, laying, scaleLength, type SheetMaker, SIGNS } from './galaxy-map-sheet.ts';

const DARK: Rgb = [4, 7, 15], PALE: Rgb = [226, 238, 255], SOFT: Rgb = [140, 170, 214], LINE: Rgb = [112, 152, 214], WARN: Rgb = [255, 92, 58];
/** The four lights, as the key shows them. */
const LIGHTS: ReadonlyArray<{ layer: LayerName; knob: string; name: string; of: Rgb }> = [
  { layer: 'old', knob: 'old', name: 'Old stars', of: [255, 214, 158] }, { layer: 'young', knob: 'young', name: 'Young stars', of: [112, 190, 255] },
  { layer: 'glow', knob: 'gas', name: 'Glowing gas', of: [255, 74, 150] }, { layer: 'dust', knob: 'dust', name: 'Warm dust', of: [255, 118, 52] },
];

/** For the card: points of light. The plane is cut into squares, each cut in four again and again; each has one star at most, the smaller the square the fainter it is; so that the nearer the map is brought the more there are, and none ever moves. `want`: how many of the squares have one. Gives how bright it is, and its lot. */
const HELPS = `
vec3 lots(ivec3 c) { uvec3 v = uvec3(c) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v) / 4294967295.0; }
vec2 stars(vec2 at, float px, float want) {
  float l = log2(px * 5.0), i = floor(l), f = l - i; vec2 all = vec2(0.0);
  for (int n = 0; n < 4; n++) {
    int level = int(i) + n; float cell = exp2(float(level)), a = 1.3 * float(level); vec2 q = vec2(cos(a) * at.x - sin(a) * at.y, sin(a) * at.x + cos(a) * at.y) / cell; ivec2 c = ivec2(floor(q)); vec3 r = lots(ivec3(c, level)); float grown = n == 0 ? 1.0 - f : 1.0; vec2 to = (vec2(c) + 0.18 + 0.64 * r.xy - q) * cell / px;
    float bright = (0.34 + 0.26 * float(n)) * grown * step(r.z, want * (n == 0 ? 1.0 : 0.62)), size = 0.42 + 0.10 * float(n), light = bright * exp(-dot(to, to) / (2.0 * size * size)); if (light > all.x) all = vec2(light, fract(r.z * 97.0 + r.x * 31.0));
  }
  return all;
}`;

// ---- the circle round the galaxy

/** How much light the galaxy's disc has which way from its middle, beyond the crowded middle itself: old and young, in slices of so many degrees, the greatest together 1. */
const SLICE = 2;
const rounds = new WeakMap<GalaxyFacts, { old: Float64Array; young: Float64Array }>();
export function lightRound(f: GalaxyFacts, radius: number): { old: Float64Array; young: Float64Array } {
  let q = rounds.get(f); if (q) return q; const n = 360 / SLICE, old = new Float64Array(n), young = new Float64Array(n), steps = 90;
  for (let i = 0; i < n; i++) for (const off of [0.25, 0.75]) { const a = ((i + off) * SLICE * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < steps; j++) { const r = (0.3 + 0.7 * ((j + 0.5) / steps)) * radius, v = f.at(r * c, r * s); old[i] += v[0] * r; young[i] += v[1] * r; } }
  const most = old.reduce((a, v, i) => Math.max(a, v + young[i]), 1e-9); for (let i = 0; i < n; i++) { old[i] /= most; young[i] /= most; } rounds.set(f, q = { old, young }); return q;
}
/** How far outside the galaxy's edge its rows stand (pixels): the degrees, the light's bars, how long the longest is. */
const BARS = 7, LONG = 30;

function marks(o: Marked): void {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], radius, look, facts: f } = o, edge = radius * S, much = look.round, { near, far, from, to } = sight(o); if (!much || edge > far || edge + (LONG + 40) * k < near) return;
  ctx.save(); ctx.lineCap = 'butt'; const ring = (r: number, alpha: number, width: number): void => { ctx.strokeStyle = css(LINE, alpha); ctx.lineWidth = width * k; ctx.beginPath(); ctx.arc(mx, my, r, turn - to - 0.02, turn - from + 0.02); ctx.stroke(); };
  ring(edge, 0.85, 1); ctx.strokeStyle = css(SOFT, 0.8); dial(o, edge, [{ each: 1, from: -3, to: 0, width: 0.6 }, { each: 5, from: -5.5, to: 0, width: 0.8 }, { each: 10, from: -8, to: 0, width: 1.1 }]); if (o.few) { ctx.restore(); return; }
  // how much light lies which way: a bar for every two degrees, its old stars' share, then its young ones'
  if (f && much > 1) {
    const { old, young } = lightRound(f, radius), rad = Math.PI / 180, wide = Math.min(2.2 * k, 0.5 * SLICE * rad * edge); for (const [of, base, colour] of [[old, null, LIGHTS[0].of], [young, old, LIGHTS[1].of]] as const) {
      ctx.strokeStyle = css(colour, 0.74); ctx.lineWidth = wide; ctx.beginPath(); of.forEach((v, i) => { const a = turn - (i + 0.5) * SLICE * rad, c = Math.cos(a), s = Math.sin(a), r0 = edge + (BARS + LONG * (base ? base[i] : 0)) * k + (base ? 0.8 * k : 0), r1 = edge + (BARS + LONG * ((base ? base[i] : 0) + v)) * k; if (r1 - r0 < 0.3 * k) return; ctx.moveTo(mx + r0 * c, my + r0 * s); ctx.lineTo(mx + r1 * c, my + r1 * s); }); ctx.stroke();
    } ring(edge + BARS * k - 2 * k, 0.4, 0.7);
  }
  // which way from the middle the capitals lie
  const seats = (o.seats ?? []).map((q) => ({ colour: q.colour, a: turn - Math.atan2(q.y, q.x) })); for (const { colour, a } of seats) { const c = Math.cos(a), s = Math.sin(a), at = edge - 10 * k; ctx.fillStyle = css(blend(colour, WHITE, 0.25)); ctx.beginPath(); ctx.moveTo(mx + at * c, my + at * s); for (const d of [-1, 1]) ctx.lineTo(mx + (at - 9 * k) * c - d * 3.6 * k * s, my + (at - 9 * k) * s + d * 3.6 * k * c); ctx.closePath(); ctx.fill(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `600 ${(11.5 * k).toFixed(1)}px ${RAJDHANI}`; ctx.fillStyle = css(SOFT, 0.95); for (let d = 0; d < 360; d += 30) { const a = turn - (d * Math.PI) / 180; if (!seats.some((q) => Math.abs(Math.atan2(Math.sin(q.a - a), Math.cos(q.a - a))) * edge < 22 * k)) onDial(o, edge - 18 * k, d, `${d}°`); }
  ctx.restore();
}

/** Darker towards the corners. */
function pane(ctx: Ctx, w: number, h: number): void { const g = ctx.createRadialGradient(w / 2, h / 2, 0.42 * Math.min(w, h), w / 2, h / 2, 0.6 * Math.hypot(w, h)); g.addColorStop(0, 'rgba(1,2,6,0)'); g.addColorStop(1, 'rgba(1,2,6,0.62)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }

// ---- what stands beside it

const number = (v: number): string => Math.round(v).toLocaleString('en-GB');
const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k, scale: S } = box, on = laying(ctx, box, RAJDHANI, 0), { font, spaced, wide, short } = on, room = 30 * k, foot = y + h - room, much = said.look?.beside ?? 2, small = font(600, 12.5), tiny = font(600, 11), facts = said.facts, right = x + w - room;
  /** A pane of dark glass, as large as what stands on it and a little more. */
  const pad = 14 * k, glass = (l: number, t: number, bw: number, bh: number, draw: () => void): void => on.put(l, t, bw, bh, () => { ctx.fillStyle = css(DARK, 0.76); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = css(LINE, 0.26); ctx.lineWidth = 0.9 * k; ctx.strokeRect(l, t, bw, bh); draw(); });
  const rule = (l: number, t: number, bw: number, a = 0.5): void => { ctx.fillStyle = css(LINE, a); ctx.fillRect(l, t, bw, 0.9 * k); };
  const column = 292 * k, left = right - column; let down = y + room;

  // ---- its name, its date, what it holds; what each light is
  if (said.title && w >= 520 * k) {
    const big = font(600, 23), title = short(said.title.toUpperCase(), big, column - 2 * pad, 3.6), held = said.counts ? [`${number(said.counts.systems)} systems`, ...(said.powers.length ? [`${number(said.powers.length)} power${said.powers.length === 1 ? '' : 's'}`] : []), ...(said.counts.lanes ? [`${number(said.counts.lanes)} lane${said.counts.lanes === 1 ? '' : 's'}`] : [])].join(', ') : '';
    const lights = much > 0 && h >= 420 * k && w >= 700 * k && said.has !== null ? LIGHTS.filter((q) => (facts ? facts.has.includes(q.layer) : !said.has || said.has.includes(q.layer)) && (said.look?.[q.knob] ?? 1) > 0) : [], lines = [said.date ?? '', held].filter(Boolean), head = 41 * k + lines.length * 17 * k, bh = head + (lights.length ? 13 * k + lights.length * 18 * k : 0), t = down;
    glass(left, t, column, bh, () => {
      ctx.textAlign = 'left'; ctx.fillStyle = css(WHITE); ctx.font = big; spaced(3.6); ctx.fillText(title, left + pad, t + 21 * k); spaced(0);
      lines.forEach((text, i) => { const first = !i && !!said.date; ctx.font = first ? small : tiny; ctx.fillStyle = css(first ? PALE : SOFT); spaced(0.4); ctx.fillText(text, left + pad, t + 43 * k + i * 17 * k); spaced(0); }); if (!lights.length) return; rule(left + pad, t + head, column - 2 * pad);
      lights.forEach((q, i) => { const at = t + head + 7 * k + (i + 0.5) * 18 * k, from = left + 112 * k, v = Math.min(1, 0.35 + 0.65 * (said.look?.[q.knob] ?? 1)), g = ctx.createLinearGradient(from, 0, right - pad, 0); for (const u of [0, 0.25, 0.5, 0.75, 1]) g.addColorStop(u, css(blend(DARK, blend(q.of, WHITE, 0.42 * u ** 3), Math.min(1, u ** 1.3 * v)))); ctx.fillStyle = g; ctx.fillRect(from, at - 3 * k, right - pad - from, 6 * k); ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = css(PALE, 0.92); ctx.fillText(q.name, left + pad, at + 0.5 * k); });
    }); down += bh + 10 * k;
  }
  // ---- close in: what part of the galaxy is in sight
  if (much > 1 && facts && said.radius && said.at && w >= 900 * k && h >= 560 * k && Math.min(w, h) / S < 1.7 * said.radius) {
    const r = 48 * k, bh = 2 * r + 2 * pad, t = down, far = Math.hypot(...said.at); glass(left, t, column, bh, () => {
      inSmall(ctx, said, [right - pad - r, t + pad + r, r], { width: w, height: h, scale: S }, k, { edge: css(LINE, 0.8), level: (i) => css(LIGHTS[0].of, 0.22 + 0.05 * i), arm: css(LIGHTS[1].of, 0.8), sight: css(WHITE), shade: css(WHITE, 0.12) });
      ctx.textAlign = 'left'; [['In sight', `${round3(w / S)} light-years`], ['From the middle', `${far < 1 ? '0' : round3(far)} light-years`], ...(far < 1 ? [] : [['Bearing', `${Math.round(bearingOf(...said.at!)) % 360}°`]])].forEach(([a, b], i) => { const at = t + pad + 6 * k + i * 33 * k; ctx.font = tiny; ctx.fillStyle = css(SOFT); ctx.fillText(a, left + pad, at); ctx.font = small; ctx.fillStyle = css(PALE); ctx.fillText(b, left + pad, at + 14 * k); });
    }); down += bh + 10 * k;
  }

  // ---- the powers with what each holds, and the signs
  const row = 18 * k, signs = said.signs ?? [], powers = said.powers, fit = Math.max(0, Math.floor((0.46 * h) / row) - 1 - signs.length), shown = powers.length > fit ? powers.slice(0, Math.max(0, fit - 1)) : powers, name = font(600, 14);
  if (much > 0 && (shown.length || signs.length) && w >= 700 * k && h >= 420 * k) {
    const more = powers.length > shown.length ? `and ${powers.length - shown.length} more` : '', texts = shown.map((p) => short(p.name.toUpperCase(), name, 200 * k, 1.1)), figures = shown.some((p) => p.held !== undefined), inner = Math.max(...texts.map((v) => 17 * k + wide(v, name, 1.1) + (figures ? 60 * k : 0)), ...signs.map((q) => 34 * k + wide(SIGNS[q], small)), 120 * k), rows = shown.length + (more ? 1 : 0), top = figures ? 27 * k : 9 * k, bw = inner + 2 * pad, bh = top + rows * row + (signs.length ? signs.length * row + (rows ? 12 * k : 0) : 0) + 8 * k, l = x + room, from = l + pad, to = l + bw - pad, t = foot - (box.free?.left ?? 0) - bh;
    glass(l, t, bw, bh, () => {
      let at = t + top; if (figures) { ctx.font = tiny; ctx.textAlign = 'right'; ctx.fillStyle = css(SOFT); ctx.fillText('systems held', to, t + 13 * k); rule(from, t + 22 * k, inner); }
      shown.forEach((p, i) => { const c = at + 0.5 * row; ctx.fillStyle = css(blend(p.colour, WHITE, 0.15)); ctx.fillRect(from, c - 5 * k, 3 * k, 10 * k); ctx.fillStyle = css(p.colour, 0.34); ctx.fillRect(from + 3 * k, c - 5 * k, 7 * k, 10 * k); ctx.textAlign = 'left'; ctx.font = name; ctx.fillStyle = css(PALE); spaced(1.1); ctx.fillText(texts[i], from + 17 * k, c + 0.5 * k); spaced(0); if (p.held !== undefined) { ctx.textAlign = 'right'; ctx.font = small; ctx.fillStyle = css(PALE, 0.85); ctx.fillText(number(p.held), to, c + 0.5 * k); } at += row; });
      if (more) { ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = css(SOFT); ctx.fillText(more, from + 17 * k, at + 0.5 * row); at += row; }
      if (signs.length && rows) { rule(from, at + 5 * k, inner); at += 12 * k; } for (const q of signs) { const c = at + 0.5 * row; ctx.save(); ctx.translate(from, c - 4.5 * k); signIn(ctx, SIGN_LOOK, LUMINOUS.between, q, 24 * k, 9 * k, k); ctx.restore(); ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = css(PALE, 0.92); ctx.fillText(SIGNS[q], from + 34 * k, c + 0.5 * k); at += row; }
    });
  }

  // ---- the scale
  const ly = scaleLength(S, Math.min(260 * k, 0.2 * w)); if (ly && w >= 520 * k) {
    const len = ly * S, text = `${number(ly)} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, small, 0.4)) + 2 * pad, bh = 40 * k, l = right - (box.free?.right ?? 0) - bw, t = foot - bh, start = l + (bw - len) / 2, at = t + 31 * k;
    glass(l, t, bw, bh, () => { ctx.textAlign = 'center'; ctx.font = small; ctx.fillStyle = css(PALE); ctx.fillText(text, l + bw / 2, t + 14 * k); ctx.fillStyle = css(PALE, 0.95); ctx.fillRect(start, at, len, 1.1 * k); for (let i = 0; i <= 10; i++) { const u = (i % 5 ? 2.6 : 5.5) * k; ctx.fillRect(start + (i * len) / 10 - 0.5 * k, at - u, 1 * k, u); } });
  }
  return on.done();
};

const SIGN_LOOK: SignLook = { own: [96, 158, 236], other: [240, 176, 84], ground: 0.32, rim: { colour: [150, 178, 222], width: 1 }, lines: [4.2, 1, 0.95], stripes: [7, 0.5], dots: [5, 0.85, 1], sphere: 0.16, zone: { colour: [150, 166, 196], alpha: 0.3, mark: [206, 220, 242], as: 'slant' }, allied: { colour: [255, 233, 186], width: 1.3, twice: true }, crossed: true };

export const LUMINOUS: MapDesign = {
  id: 'luminous', name: 'Luminous', hint: 'A projection of light: old and young stars, gas and warm dust, each in its own.', sky: DARK, measured: true,
  knobs: knobsOf({ systems: 0.25, soon: 1.75 }, [
    strength('old', 'Old stars', 'How strongly the old stars shine: the middle, its bar, the disc between the arms'), strength('young', 'Young stars', 'How strongly the young, blue stars shine: the arms'), strength('gas', 'Glowing gas', 'How strongly the clouds shine in which stars are born'), strength('dust', 'Warm dust', 'How strongly the dust shines that starlight warms'),
    strength('points', 'Points of light', 'How many points stand for the stars themselves: the more stars, the more of them'),
    many('round', 'Round it', 'Nothing; a circle of degrees; that, and how much of the galaxy’s light lies which way', 2), many('beside', 'Beside it', 'Its name and scale alone; with what its lights and colours mean; close in also which part of the galaxy is in sight', 2),
  ]),
  ground: {
    reach: { out: 8, in: 34, parts: 34, line: 5 }, helps: HELPS,
    galaxy: `
  vec4 v = fine(at), n = near(at), b = wide(at), o = far(at);
  float by = px / (uHalf / MEANT), close = 1.0 - smoothstep(14.0, 80.0, by);
  // old stars: by powers of how many there are, and a little more than there is of what stands out beside its surroundings (calm: they lie even, and the kept picture has faint squares)
  float many = n.x * uNorm.x, old = pow(clamp(log(1.0 + many / 3.0) / log(1.0 + 640.0 / 3.0), 0.0, 1.2), 2.7) * pow(clamp((n.x + 0.02) / (b.x + 0.02), 0.4, 2.5), 1.1);
  // young stars: the arms' haze, and the bright knots in them
  float y = v.y, haze = n.y / (1.1 + n.y), knots = y * y / (3.2 + y * y), young = 0.50 * haze * haze + 0.95 * knots * (0.4 + 0.6 * haze);
  // dust shines as starlight warms it; most where it lies in threads
  float warm = 0.16 + 0.84 * smoothstep(0.05, 1.8, n.y + 0.22 * min(n.x, 6.0)), thread = max(v.z - 0.62 * b.z, 0.0), dust = (1.0 - exp(-0.95 * thread - 0.16 * v.z)) * warm;
  float gas = 1.0 - exp(-0.75 * v.w);
  // (and it hides a little of what lies behind it)
  float shade = exp(-0.34 * thread * look_dust);
  vec3 l = look_old * old * mix(rgb(116.0, 86.0, 132.0), rgb(255.0, 222.0, 172.0), smoothstep(0.04, 0.50, old)) * 1.6 * shade;
  l += look_young * young * mix(rgb(44.0, 116.0, 226.0), rgb(150.0, 214.0, 255.0), knots) * 1.25 * mix(1.0, shade, 0.6);
  l += look_dust * dust * mix(rgb(206.0, 52.0, 18.0), rgb(255.0, 132.0, 48.0), smoothstep(0.1, 0.8, dust)) * mix(0.66, 0.60, close);
  l += look_gas * gas * mix(rgb(224.0, 40.0, 120.0), rgb(255.0, 150.0, 190.0), smoothstep(0.4, 1.0, gas)) * mix(0.72, 0.5, close);
  // points of light, as many as there are stars
  vec2 s = stars(at, px, clamp(look_points * (0.03 + 0.30 * haze + 0.22 * sqrt(old)) * smoothstep(0.02, 0.5, o.x + o.y), 0.0, 0.9));
  l += s.x * mix(mix(rgb(150.0, 200.0, 255.0), rgb(255.0, 222.0, 180.0), smoothstep(0.1, 0.5, old / (old + 0.6 * young + 0.05))), vec3(1.0), 0.35 + 0.3 * s.y) * min(1.0, 2.0 * look_points);
  // the disc's faint glow out to its edge, so that it is seen where it ends
  l += rgb(14.0, 26.0, 58.0) * (1.0 - exp(-3.0 * (o.x + o.y)));
  return rgb(4.0, 7.0, 15.0) + (1.0 - rgb(4.0, 7.0, 15.0)) * (1.0 - exp(-mix(1.35, 1.14, close) * look_galaxy * l));`,
    // in a power's ground the galaxy shines in the power's colour; its border is a thin line with a short light inside it
    power: [{ times: true, lay: `
  vec3 hue = own / max(max(own.r, own.g), max(own.b, 0.01)); float in_ = within(p), s = clamp(0.56 * look_powers * mix(0.55, 1.0, alone), 0.0, 1.0);
  return vec4(mix(vec3(1.0), 0.18 + 0.82 * hue, s) * in_, in_);` }, { lay: `
  float in_ = within(p), q = max(p, 0.0), near_ = mix(0.35, 1.0, alone), edge = line(p, 0.5, mix(0.8, 1.15, alone)) * near_, a = look_powers;
  vec3 lit = mix(own, vec3(1.0), 0.45), light = own * in_ * (a * 0.09 + near_ * a * (0.20 * exp(-q / 3.5) + 0.15 * exp(-q / 13.0))) + own * 0.30 * near_ * exp(-p * p / 5.0);
  return vec4(light * (1.0 - edge) + lit * edge, max(max(0.04 * in_ * a, 0.8 * max(max(light.r, light.g), light.b)), edge));` }],
    parts: `
  float in_ = within(min(p - 1.4, q)); vec3 lit = mix(other, vec3(1.0), 0.35);
  // occupied: fine rays of the other's light, and the line they hold it up to; disputed: fine rays of both across each other; a sphere: points of light
  if (kind == OCCUPIED) return over(ink(other, in_ * look_powers * 0.13), ink(lit, max(in_ * 0.72 * hatch(SLANT, 7.0, 1.0), 0.95 * line(q, 0.0, 1.1) * within(p))));
  if (kind == DISPUTED) return over(ink(other, in_ * look_powers * 0.10), ink(mix(lit, mix(own, vec3(1.0), 0.35), step(0.5, hatch(SLANT, 9.0, 1.0))), max(in_ * 0.62 * max(hatch(SLANT, 9.0, 1.0), hatch(OTHER_SLANT, 9.0, 1.0)), 0.8 * line(q, 0.0, 1.0) * within(p))));
  if (kind == SPHERE) return over(ink(other, in_ * look_powers * (0.07 + 0.10 * exp(-max(min(p, q), 0.0) / 7.0))), ink(lit, in_ * 0.8 * dots(9.0, 0.95)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(rgb(150.0, 166.0, 196.0), in_ * 0.20), ink(rgb(214.0, 226.0, 244.0), max(in_ * 0.42 * hatch(OTHER_SLANT, 6.0, 0.9), 0.75 * line(q, 0.3, 1.0)))); }
  return over(ink(rgb(255.0, 220.0, 150.0), 0.20 * exp(-(p + 1.6) * (p + 1.6) / 8.0)) * vec4(1.0, 1.0, 1.0, 0.5), ink(rgb(255.0, 236.0, 194.0), line(p, -1.8, 1.3)));`,
  },
  marks, pane, sheet,
  between: {
    // a front: a bright line with short strokes across it; closed: a double line with bars; open: a row of points
    war: (o) => { stroke(o, WARN, 0.22, 6); stroke(o, WARN, 1, 2); ticks(o, 9, [[0, -4.2, 0, 4.2]], blend(WARN, WHITE, 0.45), 0.95, 1.1); },
    closed: (o) => { stroke(o, DARK, 0.5, 4.4); stroke(o, [226, 236, 252], 1, 1.4); ticks(o, 12, [[-1.3, -3.8, -1.3, 3.8], [1.3, -3.8, 1.3, 3.8]], [226, 236, 252], 1, 1); },
    open: (o) => { stroke(o, [226, 236, 252], 0.95, 1.4, [2.2, 5]); }, sphere: (o) => { stroke(o, blend(o.own, WHITE, 0.4), 0.95, 1.2, [5, 3.4]); },
    zone: { family: RAJDHANI, weight: 600, size: 12, track: 0.26, caps: true, colour: [226, 236, 250], alpha: 0.95, halo: { colour: DARK, alpha: 0.7, width: 3 } },
  },
  rings: { colour: [130, 164, 222], faint: 0.12, strong: 0.24, width: 0.8, spokes: 0.1, to: 0.999 },
  // (threads of light, a spark where they meet)
  grid: { strokes: [{ width: 1, alpha: 0.42, colour: [130, 166, 226] }], joint: { form: 'cross', r: 3.4, colour: [206, 224, 255], alpha: 0.8 }, code: { family: RAJDHANI, weight: 600, size: 12, colour: [160, 188, 234], alpha: 0.9, halo: { colour: DARK, alpha: 0.6, width: 3 } } },
  lanes: { colour: (own) => (own ? blend([255, 230, 180], blend(own, WHITE, 0.45), 0.35) : [255, 230, 180]), strokes: [{ width: 4, alpha: 0.45, colour: DARK }, { width: 1.2, alpha: 0.95 }] },
  dots: { r: 1.05, colour: (own) => (own ? blend(own, WHITE, 0.7) : [226, 236, 255]), alpha: 0.95, edge: { colour: DARK, alpha: 0.55 } },
  capital: { form: 'ring', r: 5.8, dot: 1.9, line: 1.2, colour: [246, 250, 255], fill: DARK },
  places: { r: 3.4, colour: [190, 210, 244] }, chosen: [255, 226, 150],
  letters: {
    power: { family: RAJDHANI, weight: 600, size: 22, most: 36, track: 1.1, caps: true, colour: (own) => blend(own, WHITE, 0.6), alpha: 0.95, halo: { colour: DARK, alpha: 0.5, width: 4 } },
    arm: { family: RAJDHANI, weight: 600, size: 12.5, track: 0.4, caps: true, colour: [176, 202, 244], alpha: 0.8, halo: { colour: DARK, alpha: 0.6, width: 3 } },
    ring: { family: RAJDHANI, weight: 600, size: 11, track: 0.04, colour: [150, 180, 230], alpha: 0.85, halo: { colour: DARK, alpha: 0.7, width: 3 } },
    capital: { family: RAJDHANI, weight: 700, size: 16, track: 0.03, colour: [252, 253, 255], alpha: 1, halo: { colour: DARK, alpha: 0.8, width: 3.6 } },
    place: { family: INTER, weight: 400, size: 10.5, colour: [186, 206, 240], alpha: 0.95, halo: { colour: DARK, alpha: 0.78, width: 3 } },
    system: { family: INTER, weight: 400, size: 10.5, colour: [226, 236, 252], alpha: 0.96, halo: { colour: DARK, alpha: 0.78, width: 3 } },
  },
};
