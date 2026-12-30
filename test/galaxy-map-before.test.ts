// A project of before ground by hand, treaty lines and sectors (D3058 to D3060): the version before them made it, as a user does
// (five powers with hundreds of systems, lanes, what is occupied, disputed and leaning, a war, an alliance, borders shaped by
// hand, a system that changes hands), and `fixtures/galaxy-map-before.json` is what that version's 2D map made of it, by `seen`
// below run on its own sources (5f1a0ab2). Opened now, every border and every word of all eight designs is where it was.
// (Where a later step changes a design knowingly it is written anew, with a decision entry: GALAXY_MAP_BEFORE=<that file>.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { ProjectRegistry } from '../src/server/projects.ts';
import { DESIGNS } from '../src/space/galaxy-map-designs.ts';
import { GalaxyMapPainter } from '../src/space/galaxy-map-draw.ts';
import { groundsDue, groundsNow, moreOf } from '../src/space/galaxy-map-states.ts';
import { workGalaxies6With } from '../src/space/galaxy6-view-work.ts';
import { holdingsAt } from '../src/space/realms.ts';
import { spaceScene } from '../src/space/scene.ts';
import { makeSpaceView, spaceCamera } from '../src/space/space-view.ts';
import { standsAt } from '../src/space/system-standing.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { World } from '../src/world-model/world.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';

const FILE = 'test/fixtures/galaxy-map-before', W = 1916, H = 1118, DAYS = { 'nothing said yet': 10957, 'all that was said': 11109, 'a system in other hands': 14761 };
const mark = (o: unknown): string => createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16);
/** A canvas that takes down each word written on it: what it says, where (whole pixels), in which letters. */
function taking(words: string[]): CanvasRenderingContext2D {
  let m = [1, 0, 0, 1, 0, 0]; const kept: Array<[number[], unknown, unknown, unknown]> = [], none = (): unknown => new Proxy({}, { get: () => () => undefined });
  const by = (a: number, b: number, c: number, d: number, e: number, f: number): void => { const [p, q, r, s, t, u] = m; m = [p * a + r * b, q * a + s * b, p * c + r * d, q * c + s * d, p * e + r * f + t, q * e + s * f + u]; };
  const own: Record<string, unknown> = {
    globalAlpha: 1, font: '', textAlign: 'left', save: () => kept.push([m, own.globalAlpha, own.font, own.textAlign]), restore: () => { const k = kept.pop(); if (k) [m, own.globalAlpha, own.font, own.textAlign] = k; }, translate: (x: number, y: number) => by(1, 0, 0, 1, x, y), scale: (x: number, y: number) => by(x, 0, 0, y, 0, 0),
    rotate: (a: number) => by(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0), transform: by, setTransform: (...t: number[]) => { m = t.length === 6 ? t : [1, 0, 0, 1, 0, 0]; }, measureText: (s: string) => ({ width: 6 * s.length }), createLinearGradient: none, createRadialGradient: none,
    fillText: (s: string, x: number, y: number) => { words.push([s, Math.round(m[0] * x + m[2] * y + m[4]), Math.round(m[1] * x + m[3] * y + m[5]), own.textAlign, own.font].join(' ')); },
  };
  return new Proxy(own, { get: (o, k) => o[k as string] ?? (() => undefined), set: (o, k, v) => { o[k as string] = v; return true; } }) as unknown as CanvasRenderingContext2D;
}
/** What the 2D map makes of the project at a date: its borders, and in each design, whole and 52,000 light-years across, its words. */
async function seen(w: World, day: number): Promise<Record<string, unknown>> {
  const none = function (): unknown { return new Proxy({}, { get: () => () => undefined }); }; Object.assign(globalThis, { Path2D: none, DOMMatrix: none }); workGalaxies6With(null as never);
  const t = { day, ms: 0 }, engine = new Engine(w), space = w.all('map_space').find((s) => s.name === 'The Milky Way')!, settings = spaceSettingsOf(space)!, scene = spaceScene(settings, t, () => {}), cat = scene.cat!, R = scene.radius, stands = standsAt(w, engine, space.id, t, holdingsAt(w, engine, space.id, t));
  const more = moreOf(settings.look, stands, R), ask = () => groundsNow(cat, scene.realmReach!, stands.holdings, more); let grounds = ask(); for (let i = 0; (!grounds || groundsDue(cat)) && i < 1500; i++) { await new Promise((r) => setTimeout(r, 10)); grounds = ask(); } assert.ok(grounds && !groundsDue(cat), 'the date\'s own borders are made');
  const name = (id: string | undefined): string => (id && w.get('entity', id)?.name) || '', years = (rings: ReadonlyArray<ArrayLike<number>>): number[][] => rings.map((r) => Array.from(r, (v) => Math.round(v * grounds!.unit)));
  const out: Record<string, unknown> = { powers: Object.fromEntries(grounds.grounds.map((g) => [name(g.id), `${g.rings.length} pieces, ${g.rings.reduce((n, r) => n + r.length / 2, 0)} points, ${mark(years(g.rings))}`])), between: [...(grounds.parts ?? []).map((p) => [p.kind, name(p.own), name(p.other), mark(years(p.rings))].join(' ')), ...(grounds.lines ?? []).map((l) => `${l.kind} ${mark(l)}`)].sort() };
  const lanes = engine.lanesAt(space.id, t).map((l) => ({ a: l.a, b: l.b, colour: (l.entity && w.get('entity', l.entity)?.color) || null, progress: l.progress })), content = { radius: R, stars: cat.stars, arms: scene.armNames ?? [], holdings: stands.holdings, stands: stands.stands, named: stands.named, hand: stands.hand, sectors: settings.look?.galaxyMap?.sectors, lanes, grounds, title: space.name, date: 'The date', flat: null };
  for (const d of DESIGNS) out[d.name] = [0, 52000].map((across) => { const words: string[] = [], painter = new GalaxyMapPainter(); painter.draw(taking(words), makeSpaceView({ ...spaceCamera(across ? Math.log2(((W / across) * R) / (0.46 * H)) : 0), target: [0, 0, 0] }, W, H, R, true), d, content, { selected: null, free: { left: 32, right: 116 } }); return `${words.length} words, ${mark(words)}`; });
  return out;
}

test('a project of before: its 2D maps are what they were, at three dates, in every design, whole and close', async () => {
  const root = mkdtempSync(join(tmpdir(), 'mapmaker-before-'));
  try {
    const dir = join(root, 'Bench.mapmaker'); mkdirSync(dir); writeFileSync(join(dir, 'project.db'), gunzipSync(readFileSync(`${FILE}.db.gz`)));
    const w = World.fromSnapshot(new ProjectRegistry(root).get('Bench').snapshot()), now: Record<string, unknown> = {}; for (const [k, day] of Object.entries(DAYS)) now[k] = await seen(w, day);
    if (process.env.GALAXY_MAP_BEFORE) { writeFileSync(process.env.GALAXY_MAP_BEFORE, JSON.stringify(now, null, 1) + '\n'); return; }
    assert.deepEqual(now, JSON.parse(readFileSync(`${FILE}.json`, 'utf8')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
