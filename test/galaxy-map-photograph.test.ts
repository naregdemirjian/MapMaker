// The Photograph (D3071): how the 3D view's picture is developed before anything is laid over it; its crosses stand at round
// distances; its title and its scale stand in the lower corners, what it lists follows its control.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookOf } from '../src/space/galaxy-map-look.ts';
import { crossStep, PHOTOGRAPH } from '../src/space/galaxy-map-photograph.ts';
import type { Ctx } from '../src/space/galaxy-map-sheet.ts';

/** A canvas that notes how each thing is laid on it, and what is written where. */
function noting(): { ctx: Ctx; laid: Array<{ what: string; how: string; alpha: number; colour: string; filter: string }>; words: Array<[string, number, number]> } {
  const laid: Array<{ what: string; how: string; alpha: number; colour: string; filter: string }> = [], words: Array<[string, number, number]> = [], kept: Array<Record<string, unknown>> = [], stops = () => ({ addColorStop() { /* nothing */ } });
  const state: Record<string, unknown> = { globalCompositeOperation: 'source-over', globalAlpha: 1, fillStyle: '#000', filter: 'none' }, note = (what: string) => () => { laid.push({ what, how: state.globalCompositeOperation as string, alpha: state.globalAlpha as number, colour: String(state.fillStyle), filter: state.filter as string }); };
  const own: Record<string, unknown> = { save: () => { kept.push({ ...state }); }, restore: () => { Object.assign(state, kept.pop()); }, fillRect: note('rect'), fill: note('fill'), drawImage: note('image'), measureText: (s: string) => ({ width: 6 * s.length }), fillText: (s: string, x: number, y: number) => { words.push([s, x, y]); }, createRadialGradient: stops, createLinearGradient: stops };
  return { laid, words, ctx: new Proxy(own, { get: (o, k) => (k in state ? state[k as string] : o[k as string] ?? (() => undefined)), set: (_, k, v) => { state[k as string] = v; return true; } }) as unknown as Ctx };
}
const looks = (set: Record<string, number>) => lookOf(PHOTOGRAPH, { photograph: set }), way = {} as Path2D, own = [{ colour: [80, 120, 220] as [number, number, number], way }];
const developed = (set: Record<string, number>, grounds = own) => { const c = noting(); PHOTOGRAPH.develop!(c.ctx, 1916, 1118, looks(set), grounds); return c.laid; };

test('the picture is developed as it is set to be: as it is, nothing is laid over it; shorter or longer exposed, paler or stronger in colour', () => {
  assert.deepEqual(developed({}, []), []); const one = (set: Record<string, number>) => { const all = developed(set, []); assert.equal(all.length, 1); return all[0]; };
  const dark = one({ galaxy: 0.4 }); assert.equal(dark.how, 'source-over'); assert.ok(Math.abs(dark.alpha - 0.6) < 1e-9 && dark.colour.startsWith('rgba(0,0,0'));
  // (longer: divided by what is left of it, so twice as light is a half)
  const light = one({ galaxy: 2 }); assert.equal(light.how, 'color-dodge'); assert.match(light.colour, /^rgba\(12[78],/); const grey = one({ colour: 0.25 }); assert.equal(grey.how, 'saturation'); assert.ok(Math.abs(grey.alpha - 0.75) < 1e-9); assert.match(one({ colour: 1.5 }).filter, /saturate\(1\.5/);
});

test('a power\'s ground is a filter of its colour over the light: its strongest part goes through whole, the others the less the stronger it is; not at all at 0', () => {
  const through = (powers: number): number[] => { const all = developed({ powers }); assert.equal(all.length, 1); assert.equal(all[0].how, 'multiply'); return all[0].colour.match(/\d+/g)!.slice(0, 3).map(Number); };
  const [r, g, b] = through(1), more = through(1.6); assert.equal(b, 255); assert.ok(r < g && g < b && r > 130, `${r}, ${g}, ${b}`); assert.ok(more[0] < r && more[2] === 255); assert.deepEqual(through(0), [255, 255, 255]);
});

test('its crosses stand at round distances, no nearer than they can be told apart, at any nearness', () => {
  assert.equal(crossStep(0.00857, 1), 10000); for (let s = 0.001; s < 40; s *= 1.17) { const v = crossStep(s, 1); assert.ok(v * s >= 80 && v * s < 205, `${v} at ${s}`); assert.match(String(v), /^[125]0*$/); }
});

test('its title stands in the left lower corner, clear of the app\'s own buttons, its scale in the right; what it lists follows its control', () => {
  const said = { title: 'Oruun', under: 'Powers and their borders, 3 May 2210', date: '3 May 2210', powers: [{ name: 'Karaz League', colour: [80, 120, 220] as [number, number, number], held: 64 }], signs: ['war'] as const, lanes: true, counts: { systems: 1601, lanes: 35 }, radius: 60000 };
  const laid = (beside: number, c = noting()) => PHOTOGRAPH.sheet!(c.ctx, PHOTOGRAPH, { ...said, look: looks({ beside }) }, { x: 0, y: 0, w: 1916, h: 1118, scale: 0.00857, size: 1, free: { left: 32, right: 116 } })!, drawn = (beside: number) => { const c = noting(); laid(beside, c).draw(); return c.words; };
  const all = drawn(1), at = (q: string) => all.find((w) => w[0] === q)!; for (const q of ['ORUUN', 'Powers and their borders, 3 May 2210', '1,601 systems, 1 power, 35 lanes', 'Karaz League', '64', 'Front', '20,000 light-years']) assert.ok(at(q), q);
  assert.ok(at('ORUUN')[1] < 400 && at('ORUUN')[2] > 700); assert.ok(at('20,000 light-years')[1] > 1500 && at('20,000 light-years')[2] > 1000); for (const [q, x, y] of all) if (x < 500) assert.ok(y < 1118 - 60, `${q} stands clear of the buttons`);
  // (what lies under the words is not drawn: they have no ground of their own)
  assert.ok(laid(1).hides(120, 1000, 3) && laid(1).hides(20, 1100, 3)); for (const [x, y] of [[958, 559], [500, 700], [100, 300]]) assert.ok(!laid(1).hides(x, y, 3));
  const alone = drawn(0).map((w) => w[0]); assert.ok(alone.includes('ORUUN') && !alone.includes('Karaz League') && !alone.includes('Front'));
});
