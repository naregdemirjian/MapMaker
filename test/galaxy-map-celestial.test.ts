// The Celestial plate (D3069), which took the Relief's place and id: a map kept with the Relief opens with it; its key names the
// metals of what the galaxy has and nothing else; what stands beside it follows its control; no name lies on its ring.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { designOf } from '../src/space/galaxy-map-designs.ts';
import type { GalaxyFacts } from '../src/space/galaxy-map-facts.ts';
import { RELIEF } from '../src/space/galaxy-map-relief.ts';
import type { Ctx } from '../src/space/galaxy-map-sheet.ts';

/** A canvas that only notes what is written. */
function noting(words: string[]): Ctx {
  const stops = () => ({ addColorStop() { /* nothing */ } }), own: Record<string, unknown> = { measureText: (s: string) => ({ width: 6 * s.length }), fillText: (s: string) => { words.push(s); }, createLinearGradient: stops, createRadialGradient: stops };
  return new Proxy(own, { get: (o, k) => o[k as string] ?? (() => undefined) }) as unknown as Ctx;
}
const said = { title: 'Oruun', under: '', date: '3 May 2210', powers: [{ name: 'Karaz League', colour: [80, 120, 220] as [number, number, number], held: 64 }], lanes: true, counts: { systems: 1601, lanes: 35 }, at: [0, 0] as const, radius: 60000, turn: 0 };
const written = (more = {}): string => { const words: string[] = []; RELIEF.sheet!(noting(words), RELIEF, { ...said, ...more }, { x: 0, y: 0, w: 1916, h: 1118, scale: 0.00857, size: 1, free: { left: 32, right: 116 } })!.draw(); return words.join(' | '); };

test('a map kept with the Relief opens with the Celestial plate', () => { assert.equal(designOf('relief'), RELIEF); assert.equal(RELIEF.name, 'Celestial plate'); });

test('its key names the metals of what the galaxy has: as measured, else as its picture tells it; and what stands beside it follows its control', () => {
  const has = (v: string[]) => ({ facts: { has: v } as unknown as GalaxyFacts, has: ['old'] as const }), whole = written(has(['old', 'young', 'dust']));
  for (const q of ['ORUUN', '3 May 2210', '1,601 systems, 1 power, 35 lanes', 'Old stars', 'Young stars', 'Dust', 'Karaz League', '64', '20,000 light-years']) assert.ok(whole.includes(q), q);
  const old = written(has(['old'])); assert.ok(old.includes('Old stars') && !old.includes('Young stars') && !old.includes('Dust')); assert.ok(!written({ has: ['old'] }).includes('Dust')); assert.ok(!written({ has: null }).includes('Old stars'), 'nothing told of what is not known');
  const beside = [0, 1, 2].map((v) => written({ ...has(['old']), look: { beside: v } })); assert.ok(!beside[0].includes('Karaz League') && beside[0].includes('ORUUN') && beside[0].includes('20,000 light-years')); assert.ok(beside[1].includes('Karaz League') && !beside[1].includes('Old stars') && beside[2].includes('Old stars'));
});

test('no name lies on its ring of degrees, wherever on it', () => {
  const boxes = RELIEF.taken!({ scale: 0.00857, size: 1, radius: 60000, turn: 0 }); assert.ok(boxes.length > 100); const r = 60000 * 0.00857 + 13;
  for (let d = 0; d < 360; d += 0.5) { const a = (d * Math.PI) / 180, x = r * Math.cos(a), y = r * Math.sin(a); assert.ok(boxes.some(([l, t, e, b]) => x > l && x < e && y > t && y < b), `${d}°`); } assert.ok(!boxes.some(([l, t, e, b]) => l < 0 && e > 0 && t < 0 && b > 0), 'nor is its middle taken');
});
