// The Antique chart (D3068): how a galaxy's arms wind, that its lines are cut by; what is written round it is measured and stands
// on the bare vellum alone; its net of wind lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANTIQUE } from '../src/space/galaxy-map-antique.ts';
import { factsOf, round3, windsOf } from '../src/space/galaxy-map-facts.ts';
import { windNet } from '../src/space/galaxy-map-furniture.ts';
import { type MapLayers, measured, toByte } from '../src/space/galaxy-map-layers.ts';
import type { Ctx } from '../src/space/galaxy-map-sheet.ts';
import type { GalaxySettings } from '../src/space/galaxy.ts';

const MILKY = { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true, layout: 2 } as unknown as GalaxySettings;
/** A canvas that only notes what is written, and the ends of each line. */
function noting(words: string[], lines: number[][] = []): Ctx {
  let at: number[] = []; const own: Record<string, unknown> = { measureText: (s: string) => ({ width: 6 * s.length }), fillText: (s: string) => { words.push(s); }, moveTo: (x: number, y: number) => { at = [x, y]; }, lineTo: (x: number, y: number) => { lines.push([...at, x, y]); at = [x, y]; }, createLinearGradient: () => ({ addColorStop() { /* nothing */ } }), createRadialGradient: () => ({ addColorStop() { /* nothing */ } }) };
  return new Proxy(own, { get: (o, k) => o[k as string] ?? (() => undefined) }) as unknown as Ctx;
}

test('how a galaxy\'s arms wind: the Milky Way\'s some twelve degrees, opening to the left round; the same whatever else is measured', () => {
  const w = windsOf(MILKY), pitch = (Math.atan(Math.abs(w)) * 180) / Math.PI; assert.ok(pitch > 9 && pitch < 16, `${pitch.toFixed(1)}°`); assert.equal(windsOf(MILKY), w);
});

test('the net of wind lines: from sixteen places on a circle, each line along one of thirty-two winds, turned with the map; cut at the ring of degrees', () => {
  const lines: number[][] = [], turn = 0.3; windNet(noting([], lines), [900, 500], 480, 459, turn, [1916, 1118], 1, [[0, 0, 0], [0, 0, 0], [0, 0, 0]], 1, 0.1); assert.equal(lines.length, 3 * 56);
  const step = Math.PI / 16, seats = Array.from({ length: 16 }, (_, i) => [900 + 480 * Math.cos(turn + (i * Math.PI) / 8), 500 + 480 * Math.sin(turn + (i * Math.PI) / 8)]), from = (x: number, y: number): number => Math.hypot(x - 900, y - 500); let over = 0;
  for (const [ax, ay, bx, by] of lines) {
    const a = (Math.atan2(by - ay, bx - ax) - turn) / step; assert.ok(Math.abs(a - Math.round(a)) < 1e-6, 'one of the winds'); const d = Math.hypot(bx - ax, by - ay), on = seats.filter(([x, y]) => Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / d < 1e-6); assert.equal(on.length, 2, 'from one place to another');
    const [p, q] = [from(ax, ay), from(bx, by)].sort((x, y) => x - y); if (Math.abs(q - 459) < 1e-6) { over++; assert.ok(Math.abs(p - 459) < 1e-6, 'over the galaxy it ends within the ring'); continue; }
    assert.ok(Math.abs(p - 480) < 1e-6, 'outside it begins at the ring'); assert.ok(Math.min(ax, bx) < 0 || Math.min(ay, by) < 0 || Math.max(ax, bx) > 1916 || Math.max(ay, by) > 1118, 'and goes on to the edge of the sheet');
  }
  assert.equal(over, 56); lines.length = 0; windNet(noting([], lines), [900, 500], 480, 459, turn, [1916, 1118], 1, [[0, 0, 0], [0, 0, 0], [0, 0, 0]], 0, 0.1); assert.equal(lines.length, 56, 'close in, with the ring out of sight, only those over the galaxy');
});

test('what the chart tells of the galaxy is what was measured of it, on bare vellum alone; its powers stand on a plate where there is none', () => {
  const n = 512, half = 65000, radius = 60000, cells = new Uint8Array(4 * n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) cells[4 * (j * n + i)] = toByte('old', 900 * Math.exp(-Math.hypot(((i + 0.5) / n - 0.5) * 2 * half, (0.5 - (j + 0.5) / n) * 2 * half) / 8000));
  const layers: MapLayers = { key: 'a disc', n, half, cells, radius, ...measured(cells, n, half, radius) }, facts = factsOf(layers, MILKY, [])!;
  const said = { title: 'Oruun', under: '', date: '3 May 2210', facts, powers: [{ name: 'Karaz League', colour: [80, 120, 220] as [number, number, number], held: 64 }], lanes: true, counts: { systems: 1601, lanes: 35 }, at: [0, 0] as const, radius, turn: 0 };
  const written = (scale: number, more = {}): string => { const words: string[] = []; ANTIQUE.sheet!(noting(words), ANTIQUE, { ...said, ...more }, { x: 0, y: 0, w: 1916, h: 1118, scale, size: 1, free: { left: 32, right: 116 } })!.draw(); return words.join(' '); };
  const whole = written(0.00857); for (const q of ['ORUUN', '3 May 2210', '1,601 systems, 1 power, 35 lanes', `half of it within ${round3(facts.half)} light-years`, `it measures ${round3(2 * facts.rim)} light-years`, 'The Powers', 'Karaz League', '64', '20,000 light-years']) assert.ok(whole.includes(q), q);
  const close = written(0.0368); assert.ok(close.includes('Karaz League') && close.includes('5,000 light-years') && !close.includes('Its stars'), 'near, the map has the room');
  // (each step of what stands beside it, as its control has them)
  const beside = [0, 1, 2, 3].map((v) => written(0.00857, { look: { beside: v } })); assert.ok(!beside[1].includes('Karaz League') && beside[2].includes('Karaz League') && !beside[2].includes('Its stars') && beside[3].includes('Its stars')); assert.ok(beside[0].includes('ORUUN') && beside[0].includes('20,000 light-years'));
  assert.ok(!written(0.00857, { facts: null }).includes('Its stars'), 'nothing told that was not measured');
});
