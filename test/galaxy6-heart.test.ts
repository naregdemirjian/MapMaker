// The heart of a barred galaxy from the side (D3037): the thin bar and the round body about it each at their own depth. By one
// depth for both, the mean, the round body was gone where the bar outshines it: seen along the bar, a dark notch over the heart.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIGHT_FS } from '../src/space/galaxy6-glsl.ts';
import type { Made6 } from '../src/space/galaxy6-making.ts';
import { heldOf } from '../src/space/galaxy6-photo.ts';
import { COUNT_FIELD_FS, FIELD_VS, RAYS_FS } from '../src/space/galaxy6-photo-glsl.ts';
import { milkyWayPlan, studioPlan } from '../src/space/galaxy6-plan.ts';
import type { Make6 } from '../src/space/galaxy6-settings.ts';
import { newDesign } from '../src/space/galaxy-design.ts';
import { applyStart, startById } from '../src/space/galaxy-starts.ts';

const layersOf = (s: Make6): readonly [number, number, number] => heldOf({ unit: 1, near: null } as unknown as Made6, s).facts.layers as readonly [number, number, number];
/** The middle's light over a place (`x` along the bar, `y` across; without its turned ends), as the card works it out: how much, how deep in the mean, and how deep its round body. */
function middle(s: Make6, x: number, y: number): { all: number; deep: number; round: number } {
  const l = s.light, on = s.bar.on ? 1 : 0, B = l.barLong * s.bar.half, R = Math.hypot(x, y) + 1e-3, of = (k: number): number => 1 + (k - 1) * on, [ax, ay] = [Math.abs(x), Math.abs(y)];
  const bar = l.bar * on * Math.exp(-((ax / (l.barSoft[0] * B)) ** l.barSoft[1]) - (ay / (l.barW * B * (1 - l.taper * Math.min((ax / B) ** 2, 1)))) ** l.barSoft[2]), e = Math.hypot(...(on ? [ax / (l.boxA * B), ay / (l.boxB * B)] : [ax / (1.6 * l.bulgeR), ay / (1.6 * l.bulgeR)]));
  const box = l.box * l.bulge * of(l.boxBar) * Math.exp(-e), hb = l.boxH * (1 + l.boxWaist * on * (Math.exp(-(((ax - l.boxAt * B) / (0.13 * B)) ** 2)) - 0.5)), wing = l.wing * l.bulge * of(l.wingBar) * Math.exp(-R / l.wingR), all = bar + box + wing;
  return { all, deep: Math.max((bar * l.barH + box * hb + wing * l.wingH) / all, 0.1), round: (box * hb + wing * l.wingH) / (box + wing) };
}
const law = (z: number, h: number): number => 0.5 / h / Math.cosh(z / h) ** 2;
/** The light over the plane (at height z) that a ray along the bar meets, so far beside its line: by the two layers, and by their mean depth alone. */
function along(s: Make6, beside: number, z: number): { now: number; before: number } {
  const [thin, round] = layersOf(s); let now = 0, before = 0;
  for (let x = -12; x <= 12; x += 0.05) { const m = middle(s, x, beside), share = Math.min(Math.max((m.deep - thin) / (round - thin), 0), 1); now += m.all * ((1 - share) * law(z, Math.min(m.deep, thin)) + share * law(z, Math.max(m.deep, round))); before += m.all * law(z, m.deep); }
  return { now, before };
}

test('seen along its bar, a galaxy is brightest over its heart: no dark notch between two lobes (D3037)', () => {
  const barred = applyStart(newDesign({ seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }, 1), startById('ngc1300')!);
  for (const [name, s] of [['the Milky Way', milkyWayPlan().s], ['Barred', studioPlan(barred).s]] as const) {
    assert.ok(s.bar.on, name);
    // (over the disc, from where the bar's own thin light ends)
    for (const z of [0.8, 1.2, 1.6]) {
      const at = [0, 0.25, 0.5, 0.75, 1, 1.5, 2].map((x) => along(s, x, z)); for (let i = 1; i < at.length; i++) assert.ok(at[i].now <= 1.02 * at[i - 1].now, `${name}, ${z} up: ${at.map((a) => a.now.toFixed(1))}`);
    }
  }
  const before = [0, 1].map((x) => along(milkyWayPlan().s, x, 1.2).before); assert.ok(before[0] < before[1], `by the mean depth there was a notch: ${before.map((v) => v.toFixed(1))}`);
});

test('the two layers hold all of the middle\'s light, as deep in the mean as its map says', () => {
  const s = milkyWayPlan().s, [thin, round, heart] = layersOf(s); assert.deepEqual([thin, +round.toFixed(3), heart], [0.18, 0.884, 0.1]);
  for (const [x, y] of [[0, 0], [0.5, 0], [2, 0], [4, 0.2], [0, 1], [1, 1], [0, 3]]) {
    const m = middle(s, x, y), share = Math.min(Math.max((m.deep - thin) / (round - thin), 0), 1), mean = (1 - share) * Math.min(m.deep, thin) + share * Math.max(m.deep, round); assert.ok(Math.abs(mean - m.deep) < 1e-9 || m.deep > round, `${x}, ${y}`);
  }
  // (the rays, the stars drawn one by one and the cells they are counted in all go by them; and the map holds the bar's depth where the heart's own light is thinner)
  assert.ok(RAYS_FS.split('layersOf(m.xy, ').length === 3 && FIELD_VS('').split('layered(p.xy, h, u)').length === 3 && COUNT_FIELD_FS.includes('layersOf(p.xy, ') && LIGHT_FS.includes('ball * max(hq, u_barH)'));
});
