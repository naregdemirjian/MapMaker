// A city of the user's own kept as a template (D8088): its parts, their ways and numbers and its main roads, as they
// lie round its centre and towards the water. Kept with the project, as a way of building is; laid out again on other
// land and at another size it is turned so that the water lies on the same side of it, its shore is put on the new
// shore, and where the new land is water or too steep the city stops. A plan like any other comes out of it.
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { noise } from './flat-noise.ts';
import { layoutKind, type LayoutNumbers } from './flat-layout.ts';
import { inRings, partTown, REST, ringsArea, ringsBox, traced, type Rings } from './flat-town-parts.ts';
import { townById, type CityLayout, type Town, type TownPart, type TownWish } from './flat-town-plan.ts';
import { DIRECTIONS, Lay, propose, shoreNear, templateLand, TEMPLATES, type Proposal, type Refused, type TemplateLand, type TownTemplate } from './flat-town-template.ts';

type Pt = readonly [number, number];
/** What is kept: metres from the centre, as the city lay where it was made. */
interface Kept {
  v: 1; across: number; rings: Rings; rest: TownWish; parts: TownPart[]; clear: Rings; centre: boolean;
  mains: Town['mains']; layout?: CityLayout; every: number; edge: boolean;
  /** The steepest ground it stood on (per cent). */
  steep: number;
  /** How far each place round it was from the wide water it lies by (thousandths of its width; less than 0: in the water), `n` by `n` places over `half` to each side; null: it lies by none. */
  water: { n: number; half: number; d: number[] } | null;
}
export interface OwnTemplate extends TownTemplate { plan: Kept }

const BLOCK = 'town-template', MOST = 120000;
let kept: { world: World; rev: number; list: OwnTemplate[] } | null = null;
/** The user's own templates of a project, the first kept first. */
export function ownTemplates(world: World | null | undefined): readonly OwnTemplate[] {
  if (!world) return [];
  const rev = world.tableRevision('flat_kind');
  if (kept?.world === world && kept.rev === rev) return kept.list;
  const list: OwnTemplate[] = [];
  for (const r of [...world.rows('flat_kind')].filter((x) => x.block === BLOCK && !x.gone).sort((a, b) => a.created_seq - b.created_seq)) {
    try {
      const plan = JSON.parse(r.props) as Kept;
      if (plan.v !== 1 || !(plan.across > 0) || !Array.isArray(plan.rings) || !plan.rings.length || !Array.isArray(plan.parts)) continue;
      list.push({ id: `own:${r.kind_id}`, name: r.name, hint: plan.parts.length ? `${plan.parts.length} part${plan.parts.length === 1 ? '' : 's'}` : 'One way of building', usual: plan.across, least: Math.max(250, Math.round(plan.across / 10)), most: Math.min(MOST, Math.max(plan.across, Math.round(plan.across * 10))), plan });
    } catch { /* (a row that cannot be read is no template) */ }
  }
  kept = { world, rev, list };
  return list;
}
/** All of them: the user's own first, then the app's. */
export const templatesIn = (world: World | null | undefined): readonly TownTemplate[] => [...ownTemplates(world), ...TEMPLATES];
export const templateIn = (world: World | null | undefined, id: string): TownTemplate | null => templatesIn(world).find((t) => t.id === id) ?? null;
export const isOwn = (t: TownTemplate): t is OwnTemplate => 'plan' in t;
/** A plan by a template, the app's or the user's own. */
export const proposeBy = (land: TemplateLand, t: TownTemplate, at: Pt, across: number, roll: number): Proposal | Refused => (isOwn(t) ? layOwn(land, t, at, across, roll) : propose(land, t, at, across, roll));

/** How wide some ground is: the widest of eight directions. */
function widest(rings: Rings): number {
  let w = 0;
  for (let k = 0; k < 8; k++) { const c = Math.cos((k * Math.PI) / 8), s = Math.sin((k * Math.PI) / 8); let lo = Infinity, hi = -Infinity; for (const g of rings) for (let i = 0; i < g.length; i += 2) { const v = g[i] * c + g[i + 1] * s; lo = Math.min(lo, v); hi = Math.max(hi, v); } w = Math.max(w, hi - lo); }
  return w;
}
/** The middle a city is laid round: its own, else that of its part of towers, else that of its ground. */
function middleOf(t: Town): [number, number] {
  if (t.centre) return [t.centre[0], t.centre[1]];
  const parted = partTown(t.rings, t.parts), core = t.parts.filter((p) => p.way === 'towers' || p.way === 'old' || p.way === 'walled').map((p) => parted.parts.get(p.id)).sort((a, b) => (b?.area ?? 0) - (a?.area ?? 0))[0], b = ringsBox(t.rings), m = core?.middle ?? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  return [m[0], m[1]];
}
const moved = (rings: Rings, f: (x: number, y: number) => readonly [number, number]): Rings => rings.map((g) => { const o: number[] = []; for (let i = 0; i < g.length; i += 2) { const p = f(g[i], g[i + 1]); o.push(Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10); } return o; });
/** The wide water of some land read on a grid, and how far each cell is from it (less than 0: in it). */
function waters(L: Lay, across: number): Float32Array | null {
  const pools = L.patches((i) => L.wet[i] === 1), least = Math.min(200, 0.006 * (across / L.cell) ** 2), wide = (i: number) => pools.of[i] >= 0 && pools.size[pools.of[i]] >= least;
  let any = false; for (let i = 0; i < L.N && !any; i++) any = wide(i);
  if (!any) return null;
  const out = L.from(wide), into = L.from((i) => !wide(i));
  for (let i = 0; i < L.N; i++) if (into[i] > 0) out[i] = -into[i];
  return out;
}

/** The city `id` kept as a template under a name (one of the same name takes its place). */
export function saveTemplate(world: World, spaceId: string, townId: string, name: string): CommandResult<string> {
  const t = townById(world, spaceId, townId), n = name.trim().replace(/\s+/g, ' ').slice(0, 60), land = templateLand(world, spaceId, townId);
  if (!t || !land) throw new Error('That city is no longer there.');
  if (!n) throw new Error('A template needs a name.');
  const c = middleOf(t), across = widest(t.rings), half = 0.8 * across, L = new Lay({ ...land, taken: [] }, c, half, across / 100), D = waters(L, across), here = (x: number, y: number) => inRings(t.rings, x, y);
  // (By the water: some of it lies at the shore. The steepest ground: all but the last fiftieth.)
  let by = 0, all = 0; const slopes: number[] = [];
  for (let i = 0; i < L.N; i++) if (!L.wet[i] && here(L.x(i), L.y(i))) { all++; slopes.push(L.slope[i]); if (D && D[i] < 0.04 * across) by++; }
  slopes.sort((a, b) => a - b);
  const m = 48, d: number[] = [];
  if (D && by > 0.01 * all) for (let r = 0; r < m; r++) for (let q = 0; q < m; q++) { const i = L.at(c[0] + ((q + 0.5) / m - 0.5) * 2 * half * 0.999, c[1] + ((r + 0.5) / m - 0.5) * 2 * half * 0.999); d.push(Math.round((1000 * Math.max(-across, Math.min(2 * across, i < 0 ? 0 : D[i]))) / across)); }
  const at = (rings: Rings) => moved(rings, (x, y) => [x - c[0], y - c[1]]), { keep: _k, ...restWish } = t.rest as TownWish & { keep?: unknown };
  void _k;
  // (Steep hills left clear by a proposal are the land's, not the city's: the new land has its own.)
  const steepAt = (g: number[]) => { let s = 0, k = 0; L.fill(g, (i) => { s += L.slope[i]; k++; }); return k ? s / k : 0; };
  const plan: Kept = {
    v: 1, across: Math.round(across), rings: at(t.rings), rest: restWish, parts: t.parts.map((q) => { const { keep: _p, ...p } = q as TownPart & { keep?: unknown }; void _p; return { ...p, rings: at(p.rings) }; }), clear: at(t.clear.filter((g) => steepAt(g) < 25)), centre: !!t.centre,
    mains: t.mains, ...(t.layout ? { layout: { id: t.layout.id, numbers: t.layout.numbers, seed: t.layout.seed } } : {}), every: t.every, edge: t.edge, steep: Math.round(slopes[Math.floor(0.98 * slopes.length)] ?? 0), water: d.length ? { n: m, half: Math.round(half), d } : null,
  };
  return run(world, `Save ${n} as a template`, (tx) => {
    const rows = tx.world.rows('flat_kind'), was = rows.find((x) => x.block === BLOCK && !x.gone && x.name.toLowerCase() === n.toLowerCase()), props = JSON.stringify(plan);
    if (was) { tx.update('flat_kind', { ...was, name: n, props }); return `own:${was.kind_id}`; }
    const base = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'city';
    let id = base;
    for (let k = 2; tx.world.get('flat_kind', `${BLOCK}:${id}`); k++) id = `${base}-${k}`;
    tx.insert('flat_kind', { id: `${BLOCK}:${id}`, block: BLOCK, kind_id: id, name: n, props, gone: 0, into_id: '', created_seq: rows.reduce((a, x) => Math.max(a, x.created_seq), 0) + 1 });
    return `own:${id}`;
  });
}
export function deleteTemplate(world: World, id: string): CommandResult<void> {
  const row = world.get('flat_kind', `${BLOCK}:${id.replace(/^own:/, '')}`);
  if (!row) throw new Error('That template is no longer there.');
  return run(world, `Delete the template ${row.name}`, (tx) => { tx.remove('flat_kind', row.id); });
}

/** Which way the water lies from a place (the middle of what of it is near), or null. */
function waterWay(D: (x: number, y: number) => number, near: number, reach: number): number | null {
  let x = 0, y = 0;
  const R = near + reach;
  for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) { const a = (i / 20) * R, b = (j / 20) * R, r = Math.hypot(a, b); if (r > R || r === 0 || !(D(a, b) < 0)) continue; x += a / r; y += b / r; }
  return x || y ? Math.atan2(y, x) : null;
}
/** The names a proposal gives by where a part lies ("North estate"): said anew where the city is turned. */
const POINTED = new RegExp(`^(${DIRECTIONS.join('|')}) (centre|blocks|row houses|estate|closes|lanes|old quarter|old town|gardens)( \\d+)?$`);

/** One of the user's own laid out at a place, so many metres across. Roll 1: as it was kept; others: turned another way (by the water: its edges moved a little), other streets. */
function layOwn(land: TemplateLand, t: OwnTemplate, at: Pt, across: number, roll: number): Proposal | Refused {
  const K = t.plan, k = across / K.across, W = K.water, notes: string[] = [];
  /** How far from the water a place of the kept city was, metres. */
  const was = (x: number, y: number): number => { const n = W!.n, a = Math.max(0, Math.min(n - 1.001, ((x / W!.half + 1) / 2) * n - 0.5)), b = Math.max(0, Math.min(n - 1.001, ((y / W!.half + 1) / 2) * n - 0.5)), c = Math.floor(a), r = Math.floor(b), u = a - c, v = b - r, D = W!.d; return ((D[r * n + c] * (1 - u) + D[r * n + c + 1] * u) * (1 - v) + (D[(r + 1) * n + c] * (1 - u) + D[(r + 1) * n + c + 1] * u) * v) * K.across / 1000; };
  const quay = W ? shoreNear(land, at, (0.12 * across) ** 2) : null, far = (p: Pt, what: string) => { const d = Math.hypot(p[0] - at[0], p[1] - at[1]); if (d > 0.35 * across) notes.push(`${what}, ${d >= 1000 ? `${d >= 10000 ? Math.round(d / 1000) : (d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`} from where you clicked.`); };
  if (W && !quay) notes.push('It lay by the water; there is none on this map.');
  if (quay) far(quay, 'It lies on the nearest water, as it did');
  const cell = across / 170, L = new Lay(land, quay ?? at, 0.95 * across, cell), { n, N } = L, D = quay ? waters(L, across) : null, most = Math.max(30, Math.min(70, 1.2 * K.steep));
  const open = (i: number) => !L.wet[i] && !L.off[i] && L.slope[i] <= most, rough = L.mean(L.slope, 3), shores = L.mean(Float32Array.from({ length: N }, (_, i) => (open(i) ? 1 : 0)), Math.round((0.12 * across) / cell));
  // The centre: as far from the water as it was, on level ground near the place clicked.
  const inland = W && D ? Math.max(1.5 * cell, was(0, 0) * k) : 0;
  let c = -1, best = Infinity;
  for (let i = 0; i < N; i++) {
    if (!open(i)) continue;
    const s = Math.hypot(L.x(i) - (quay ?? at)[0], L.y(i) - (quay ?? at)[1]) / (0.1 * across) + rough[i] / 6 - 1.5 * shores[i] + (D ? Math.abs(D[i] - inland) / (0.02 * across) : 0);
    if (s < best) { best = s; c = i; }
  }
  if (c < 0) return { no: 'There is no land here for it: click on land, or drag it smaller.' };
  const cx = L.x(c), cy = L.y(c), again = roll - 1;
  if (!quay) far([cx, cy], 'It lies on the nearest land');
  // Turned so that the water lies on the side it did.
  const before = W && D ? waterWay(was, was(0, 0), 0.25 * K.across) : null, now = before !== null ? waterWay((x, y) => { const i = L.at(cx + x, cy + y); return i < 0 ? 1 : D![i]; }, D![c], 0.25 * across) : null;
  const turn = before !== null && now !== null ? now - before : again * 2.399963, co = Math.cos(turn), si = Math.sin(turn), parted = partTown(K.rings, K.parts), ids = K.parts.map((p) => p.id), bend = again ? 0.045 * K.across : 0, size = 0.22 * K.across;
  // Each place of the new land in the kept city: near the water as far from it as there.
  const label = new Int16Array(N).fill(-1);
  for (let i = 0; i < N; i++) {
    if (!open(i)) continue;
    const dx = (L.x(i) - cx) / k, dy = (L.y(i) - cy) / k;
    let x = dx * co + dy * si, y = dy * co - dx * si;
    if (bend) { const a = 2 * noise(x, y, size, 31 * roll) - 1, b = 2 * noise(x, y, size, 31 * roll + 7) - 1; x += bend * a; y += bend * b; }
    if (D) {
      const to = D[i] / k, w = Math.max(0, Math.min(1, (0.5 * K.across - to) / (0.3 * K.across))), x0 = x, y0 = y, e = K.across / 60;
      for (let s = 0; s < 5; s++) { const gx = (was(x + e, y) - was(x - e, y)) / (2 * e), gy = (was(x, y + e) - was(x, y - e)) / (2 * e), g2 = Math.max(0.3, gx * gx + gy * gy), off = (w * (to - was(x, y))) / g2; x += off * gx; y += off * gy; }
      if (Math.hypot(x - x0, y - y0) > 0.3 * K.across) continue;
    }
    if (!inRings(K.rings, x, y)) continue;
    const p = parted.at(x, y);
    if (p) label[i] = p === REST ? 0 : ids.indexOf(p) + 1;
  }
  // (Bent to another shore a part can end in a thin wedge, that no street would close: such an end is its neighbour's.)
  for (let v = 1; v <= K.parts.length; v++) {
    const d = L.from((i) => label[i] !== v); let deep = 0; for (let i = 0; i < N; i++) deep = Math.max(deep, d[i]);
    if (!deep) continue;
    const r = Math.min(2.6 * cell, 0.6 * deep), heart = L.from((i) => d[i] > r), off: number[] = [];
    for (let i = 0; i < N; i++) if (label[i] === v && heart[i] > r + 1.2 * cell) off.push(i);
    for (let left = off, s = 0; left.length && s < 40; s++) { const take = left.map((i) => { const q = i % n; for (const j of [q > 0 ? i - 1 : -1, q < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < N && label[j] >= 0 && label[j] !== v) return label[j]; return -1; }); left.forEach((i, m) => { if (take[m] >= 0) label[i] = take[m]; }); left = left.filter((_, m) => take[m] < 0); }
  }
  // What hangs on the centre, and other pieces of some size; ground it runs round is its own, steep hills in it are kept clear.
  const inner = L.from((i) => label[i] < 0), core = L.from((i) => inner[i] > 1.6 * cell);
  for (let i = 0; i < N; i++) if (label[i] >= 0 && core[i] > 1.8 * cell) label[i] = -1;
  const pieces = L.patches((i) => label[i] >= 0);
  let total = 0; for (const s of pieces.size) total += s;
  if (total * cell * cell < 0.004 * across * across) return { no: 'There is no land here for it: click on land, or drag it smaller.' };
  for (let i = 0; i < N; i++) if (pieces.of[i] >= 0 && pieces.size[pieces.of[i]] < 0.03 * total) label[i] = -1;
  const gaps = L.patches((i) => label[i] < 0), side = new Set<number>(), clear = new Uint8Array(N), next = (v: ArrayLike<number>, i: number): number => { const q = i % n; for (const j of [q > 0 ? i - 1 : -1, q < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < N && v[j] >= 0) return v[j]; return -1; };
  for (let j = 0; j < n; j++) for (const i of [j, (n - 1) * n + j, j * n, j * n + n - 1]) if (label[i] < 0) side.add(gaps.of[i]);
  for (let i = 0; i < N; i++) if (label[i] < 0 && !side.has(gaps.of[i]) && !L.wet[i] && !L.off[i]) { if (gaps.size[gaps.of[i]] > 0.004 * total) clear[i] = 1; label[i] = 0; }
  // The outlines: the city's to just past the shore, each part's a little past the city's edge.
  const grid = cell >= 20 ? 1 : cell >= 2 ? 10 : 100, outlines = (on: Uint8Array): Rings => { const g = traced(on, n, n, L.x0, L.y0, cell), m = g.reduce((a, r) => Math.max(a, ringsArea([r])), 0); return g.filter((r) => ringsArea([r]) >= 0.02 * m).map((r) => r.map((v) => Math.round(v * grid) / grid)); };
  const city = Uint8Array.from(label, (v) => (v >= 0 ? 1 : 0)), on = city.slice();
  for (let i = 0; i < N; i++) if (!city[i] && L.wet[i] && next(label, i) >= 0) on[i] = 1;
  const wide = label.slice();
  for (let s = 0; s < 3; s++) { const w = wide.slice(); for (let i = 0; i < N; i++) if (w[i] < 0) wide[i] = next(w, i); }
  const back = (x: number, y: number): [number, number] => [cx + k * (x * co - y * si), cy + k * (x * si + y * co)], parts: TownPart[] = [], used = new Set(K.parts.map((p) => p.name)), lost: string[] = [];
  K.parts.forEach((p, q) => {
    const g = outlines(Uint8Array.from(wide, (v) => (v === q + 1 ? 1 : 0)));
    let x = 0, y = 0, m = 0; for (let i = 0; i < N; i++) if (label[i] === q + 1) { x += L.x(i); y += L.y(i); m++; }
    if (!g.length || m < 3) { if (parted.parts.get(p.id)) lost.push(p.name || `Part ${q + 1}`); return; }
    let name = p.name;
    const said = POINTED.exec(p.name);
    if (said && Math.abs(Math.sin(turn / 2)) > 0.15) { const base = `${DIRECTIONS[((Math.round(Math.atan2(y / m - cy, x / m - cx) / (Math.PI / 4)) % 8) + 8) % 8]} ${said[2]}`; used.delete(p.name); name = base; for (let j = 2; used.has(name); j++) name = `${base} ${j}`; used.add(name); }
    parts.push({ ...p, name, rings: g, seed: p.seed + again });
  });
  if (lost.length) notes.push(`There is no room here for ${lost.slice(0, 3).join(', ')}${lost.length > 3 ? ` and ${lost.length - 3} more` : ''}.`);
  const rings = outlines(on);
  return {
    name: t.name, rings, parts, rest: { ...K.rest, seed: K.rest.seed + again }, centre: K.centre ? [Math.round(cx), Math.round(cy)] : null,
    clear: [...outlines(clear), ...moved(K.clear, back).filter((g) => g.some((_, i) => i % 2 === 0 && inRings(rings, g[i], g[i + 1])))],
    mains: K.mains, ...(K.layout ? { layout: { id: K.layout.id, numbers: sized(K.layout, k, turn), seed: K.layout.seed + again } } : {}), every: Math.max(200, Math.min(5000, Math.round(roadsApart(K.every, k)))), edge: K.edge, across: widest(rings), said: notes.join(' '),
  };
}
/** How far apart roads are in a city `k` times as wide: nearer in a smaller one (no nearer than a town's), in a larger one by the root of it. */
const roadsApart = (v: number, k: number): number => (k < 1 ? Math.max(Math.min(v, 500), v * k) : v * Math.sqrt(k));
/** A layout's numbers in a city `k` times as wide, turned: its distances, and as many roads along the water and rings as then fill the city as before. */
function sized(l: CityLayout, k: number, turn: number): LayoutNumbers {
  const out: LayoutNumbers = { ...l.numbers };
  for (const f of layoutKind(l.id).fields) {
    const v = out[f.key];
    if (typeof v !== 'number') continue;
    if (f.key === 'turn') { const a = v + (turn * 180) / Math.PI; out.turn = Math.max(f.min, Math.min(f.max, Math.round(((((a + 180) % 360) + 360) % 360) - 180))); }
    else if ((f.key === 'follow' || f.key === 'rings') && v > 0 && l.numbers.apart > 0) out[f.key] = Math.max(1, Math.min(f.max, Math.round((v * k * l.numbers.apart) / roadsApart(l.numbers.apart, k))));
    else if (f.unit === 'm' && v > 0) { const s = roadsApart(v, k), p = s >= 1000 ? 100 : 10; out[f.key] = Math.max(f.min, Math.min(f.max, Math.round(s / p) * p)); }
  }
  return out;
}
