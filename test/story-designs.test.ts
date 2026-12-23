// Designs for publishing (D627): ready-made charts, type icons, a title and a key, the page of a saved picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { run } from '../src/domain/commands.ts';
import * as cmd from '../src/domain/commands.ts';
import { storySettings, saveStory, createStoryWith, newItem, DEFAULT_STORY } from '../src/domain/story.ts';
import { RECIPES, readyRecipes, waitingRecipes } from '../src/domain/story-recipes.ts';
import { THEMES, mergeStyle, DEFAULT_STYLE } from '../src/ui/story-style.ts';
import { layoutKey, keyEntries, type KeyData } from '../src/ui/story-key.ts';
import { PAGES, pageFit, pagePixels, pageShape, pageOf } from '../src/ui/story-pages.ts';
import { TYPE_ICONS, iconPath } from '../src/ui/story-icons.ts';

const project = () => { const w = new World(); cmd.seedProject(w, 'Designs'); return w; };

test('kept story lines load as before: no icons, the page A4', () => {
  const w = project();
  const id = saveStory(w, null, (s) => s, 'x').result;
  const got = storySettings(w, id);
  assert.deepEqual(got.typeLooks, {});
  assert.deepEqual(got.page, DEFAULT_STORY.page);
  const old = w.get('story', id)!;
  run(w, 'old', (tx) => tx.update('story', { ...old, settings: JSON.stringify({ theme: 'paper', typeLooks: { a: { icon: 'star' }, b: 5, c: {} }, page: { size: 'a3', portrait: true, margin: 9 } }) }));
  const s = storySettings(w, id);
  assert.deepEqual(s.typeLooks, { a: { icon: 'star' } });
  assert.deepEqual(s.page, { size: 'a3', portrait: true, margin: 0.25 });
});

test('a title and a key are placed things that survive a save', () => {
  const w = project();
  const id = saveStory(w, null, (s) => ({ ...s, items: [newItem('title', { t: 1, y: 2 }), newItem('key', { t: 1, y: 60 }), ...s.items], looks: { e: { quote: 'Veni, vidi, vici' } } }), 'x').result;
  const got = storySettings(w, id);
  assert.deepEqual(got.items.map((i) => i.kind), ['title', 'key']);
  assert.equal((got.items[0] as { text: string }).text, '');
  assert.equal(got.looks.e.quote, 'Veni, vidi, vici');
});

test('ready-made charts: those that work set real themes and settings; the rest say what they wait for', () => {
  assert.equal(RECIPES.length, 9);
  assert.deepEqual(readyRecipes().map((r) => r.id), ['cards', 'ages', 'timeline', 'metro', 'branches', 'columns', 'journeys', 'lifespans', 'countries']);
  for (const r of waitingRecipes()) assert.ok(r.waits, r.id);
  const ctx = { eras: [{ name: 'Age of Creation', startDay: -1000 }, { name: 'Age of Sorcery', startDay: 5000 }] };
  for (const r of readyRecipes()) {
    const s = r.make!(ctx);
    assert.ok(THEMES.some((t) => t.id === s.theme), r.id);
    // Every change it makes to the look is one the look accepts (a known section and field of the same kind).
    for (const [sec, fields] of Object.entries(s.style)) for (const [k, v] of Object.entries(fields)) assert.equal(typeof (DEFAULT_STYLE as unknown as Record<string, Record<string, unknown>>)[sec]?.[k], typeof v, `${r.id} ${sec}.${k}`);
    const theme = THEMES.find((t) => t.id === s.theme)!.style, merged = mergeStyle(theme, s.style);
    if (Object.keys(s.style).length) assert.notDeepEqual(merged, theme, `${r.id} changes the look`);
  }
  const ages = RECIPES.find((r) => r.id === 'ages')!.make!(ctx);
  assert.equal(ages.ruler, 'squeezed');
  assert.deepEqual(ages.sections.map((x) => x.name), ['Age of Creation', 'Age of Sorcery']);
  assert.equal(RECIPES.find((r) => r.id === 'ages')!.after!({ eras: [] }) !== null, true);
  assert.equal(RECIPES.find((r) => r.id === 'metro')!.make!(ctx).lines, 'groups');
  assert.equal(RECIPES.find((r) => r.id === 'cards')!.make!(ctx).style.cards.show, 'all');
});

test('a story line made from a chart is one undo step with the chart\'s settings', () => {
  const w = project();
  const s = RECIPES[0].make!({ eras: [] });
  const r = createStoryWith(w, 'One line with cards', s);
  assert.equal(storySettings(w, r.result).theme, 'paper');
  assert.equal(r.diffs.length, 1);
  assert.throws(() => createStoryWith(w, '  ', s));
});

test('icons: unique ids, each a path; none known gives nothing', () => {
  assert.equal(new Set(TYPE_ICONS.map((i) => i.id)).size, TYPE_ICONS.length);
  for (const i of TYPE_ICONS) assert.match(i.d, /^M/);
  assert.equal(iconPath('crown')?.startsWith('M'), true);
  assert.equal(iconPath('nope'), null);
  assert.equal(iconPath(undefined), null);
});

const entry = (label: string, kind: 'line' | 'type' = 'line') => ({ kind, label, color: '#fff' });
const measure = (t: string, size: number) => t.length * size * 0.5;
test('the key: lists lines (when more than one) then types; columns grow instead of one very tall box', () => {
  const data: KeyData = { lines: ['A', 'B', 'C'].map((l) => entry(l)), types: [entry('War', 'type'), entry('Treaty', 'type')] };
  assert.equal(keyEntries(data, { lines: true, types: true }).length, 5);
  assert.equal(keyEntries(data, { lines: false, types: true }).length, 2);
  assert.equal(keyEntries({ lines: [entry('A')], types: [] }, { lines: true, types: true }).length, 0);
  const look = { heading: 'Key', lines: true, types: true, size: 12, rows: 8 };
  const small = layoutKey(data, look, measure);
  assert.equal(small.cols.length, 1);
  // Many more lines: the height is held by the rows, the width grows a column at a time.
  const many: KeyData = { lines: Array.from({ length: 30 }, (_, i) => entry(`Line number ${i}`)), types: data.types };
  const big = layoutKey(many, look, measure);
  assert.ok(big.cols.length >= 4);
  assert.ok(big.cols.every((c) => c.entries.length <= 8));
  assert.ok(big.h <= small.h + 3 * big.rowH + 1, `height ${big.h} vs ${small.h}`);
  assert.ok(big.w > small.w);
  assert.equal(big.cols.reduce((n, c) => n + c.entries.length, 0), 32);
  // A box with nothing to list is still a box with its heading.
  const none = layoutKey({ lines: [], types: [] }, look, measure);
  assert.ok(none.w >= 60 && none.h > 0);
});

test('pages: the story line sits inside the margin on a page of the page\'s shape', () => {
  for (const p of PAGES) for (const portrait of [false, true]) for (const [cw, ch] of [[3000, 400], [400, 3000], [900, 900], [10, 10]]) {
    const sh = pageShape(p, portrait), fit = pageFit(cw, ch, sh, 0.06);
    assert.ok(Math.abs(fit.w / fit.h - sh.w / sh.h) < 1e-9, `${p.id} shape`);
    const m = 0.06 * Math.min(fit.w, fit.h);
    assert.ok(cw <= fit.w - 2 * m + 1e-6 && ch <= fit.h - 2 * m + 1e-6, `${p.id} ${portrait} ${cw}x${ch} holds`);
    // The smallest such page: one side is exactly full.
    assert.ok(Math.abs(cw - (fit.w - 2 * m)) < 1e-6 || Math.abs(ch - (fit.h - 2 * m)) < 1e-6, `${p.id} smallest`);
  }
  assert.deepEqual(pageShape(pageOf('a4'), true), { w: 210, h: 297 });
  assert.deepEqual(pageShape(pageOf('square'), true), { w: 2000, h: 2000 });
  assert.deepEqual(pagePixels(pageOf('a4'), false), { w: 1754, h: 1240 });
  assert.deepEqual(pagePixels(pageOf('slide'), false), { w: 1920, h: 1080 });
  // With no margin the story line fills the page along one side.
  const f0 = pageFit(1000, 100, { w: 297, h: 210 }, 0);
  assert.equal(Math.round(f0.w), 1000);
});
