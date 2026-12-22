// The Looks page's stage for nuclear strikes (D7007): the examples it plays, their seconds and days, and what a press on
// each part of a strike opens, for each of the three looks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strikeScene, type StrikeWish } from '../src/ui/strike-samples.ts';
import { strikeHit } from '../src/ui/strike-under.ts';
import { strikeByHand } from '../src/ui/strike-stage.ts';
import { partTabs } from '../src/ui/looks-parts.ts';
import { disasterThings, strikeCount } from '../src/domain/disaster-things.ts';
import type { StrikeLook } from '../src/domain/strike-look-commands.ts';
import type { Appearance } from '../src/domain/disaster-looks.ts';

const W = 1796, H = 1172, look = (appearance: Appearance, more: Partial<StrikeLook> = {}): StrikeLook => ({ appearance, extras: {}, style: {}, ...more });
const wish = (l: StrikeLook, more: Partial<StrikeWish> = {}): StrikeWish => ({ look: l, sample: 'one', kt: 1000, large: true, mapPpk: 1, days: false, ...more });
/** The parts met from the strike outwards, at a moment. */
function met(o: StrikeWish, at: number, dir: [number, number] = [1, 0]): string[] {
  const sc = strikeScene(o, W, H), out: string[] = [];
  for (let r = 0; r < 560; r += 3) { const h = strikeHit(sc, o.look, o.days, W / 2 + dir[0] * r, H / 2 + dir[1] * r, at, 7); if (h && out[out.length - 1] !== h.part) out.push(h.part); }
  return out;
}

test('a symbol: its sign, the wave that runs out, and what is written under it', () => {
  assert.deepEqual(met(wish(look('symbol')), 0.4), ['sign', 'waves']);
  const l = look('symbol', { extras: { name: true } }), end = strikeScene(wish(l), W, H).times.length;
  assert.deepEqual(met(wish(l), end), ['sign'], 'the wave is gone by the end');
  assert.deepEqual(met(wish(l), end, [0, 1]), ['sign', 'stays'], 'its yield is the sign\'s, its name is among what is shown with it');
});
test('from above: the fireball, the shock wave, the cloud, then the ground', () => {
  const l = look('realistic');
  assert.deepEqual(met(wish(l), 0.4), ['ball', 'shock']);
  assert.equal(met(wish(l), 8)[0], 'cloud');
  assert.equal(met(wish(l), 20)[0], 'ground');
  assert.ok(!met(wish(look('realistic', { style: { parts: { cloud: 0 } } })), 8).includes('cloud'), 'a part left out is not there to press');
});
test('rings: each by its name, one left out not', () => {
  const words = (l: StrikeLook) => { const sc = strikeScene(wish(l), W, H), out = new Set<string>(); for (let r = 0; r < 560; r += 3) { const h = strikeHit(sc, l, false, W / 2 + r, H / 2, sc.times.length, 7); if (h) out.add(h.words); } return out.size; };
  assert.equal(words(look('rings')), 5);
  assert.equal(words(look('rings', { style: { ringsShown: { burns: false } } })), 4);
});
test('every part a press opens is one of the look\'s own', () => {
  for (const a of ['symbol', 'realistic', 'rings'] as const) {
    const tabs = partTabs(`strike-${a}`).map((t) => t.id), l = look(a, { extras: { smoke: true, fallout: true, zone: true, name: true } });
    for (const days of [false, true]) { const o = wish(l, { days }), sc = strikeScene(o, W, H); for (let i = 0; i <= 6; i++) for (let x = 40; x < W; x += 60) for (let y = 40; y < H; y += 60) { const h = strikeHit(sc, l, days, x, y, (i / 6) * sc.times.length, 7); if (h) assert.ok(tabs.includes(h.part), `${a}: ${h.part}`); } }
  }
});
test('the examples: one, several one after another, many; a longer play is a longer loop; the days after are said', () => {
  const count = (o: StrikeWish) => strikeCount([...disasterThings(strikeScene(o, W, H).world).values()]);
  assert.equal(count(wish(look('symbol'))), 1);
  assert.equal(count(wish(look('symbol'), { sample: 'several' })), 5);
  assert.ok(count(wish(look('symbol'), { sample: 'many' })) >= 40);
  const len = (l: StrikeLook) => strikeScene(wish(l), W, H).times.length;
  assert.ok(Math.abs(len(look('realistic', { style: { playSeconds: 40 } })) - 40) < 1);
  assert.ok(len(look('symbol', { style: { arriveSeconds: 4 } })) > len(look('symbol')) + 3);
  const { times } = strikeScene(wish(look('realistic'), { days: true }), W, H);
  assert.equal(times.says!(0), '1 hour later');
  assert.match(times.says!(times.length), /later$/);
  // (The seconds are those since it struck, as a film counts them.)
  const s = strikeScene(wish(look('realistic')), W, H).times.at(3.5);
  assert.equal(s.transitions.secondsSince(s.t), 3.5);
});
test('"changed" is said of what the look shown has set, not of what is kept from another', () => {
  const sign = { sign: 'burst', waves: 3 } as const;
  assert.equal(strikeByHand(look('symbol', { style: sign })), true);
  assert.equal(strikeByHand(look('realistic', { style: sign })), false, 'its sign is kept for when it is a Symbol again');
  assert.equal(strikeByHand(look('realistic', { style: { ...sign, playSeconds: 30 } })), true);
  assert.equal(strikeByHand(look('rings', { style: { arrive: 'drop', glow: 2 } })), false);
  assert.equal(strikeByHand(look('rings', { style: { ringSeconds: 3 } })), true);
  assert.equal(strikeByHand(look('rings', { extras: { smoke: true } })), true);
});
