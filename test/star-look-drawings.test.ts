// (D6004) The groundwork of the looks' overhaul: a look chooses the drawing of space, stars, territory, routes
// and the frame; the ten classic looks are pinned, value for value, so that no later step changes one unnoticed;
// a map that stores no theme stays Deep Field; a new map stores the theme new maps start in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIELD, DRAWINGS, DRAWING_PARTS, fieldOffered, cleanValue, type LookValues } from '../src/star-look/fields.ts';
import { THEMES, THEME_BY_ID, DEFAULT_THEME, NEW_MAP_THEME, type Theme } from '../src/star-look/themes.ts';
import { mapLook, storedLook, resolveLook, withTheme, withValues, themeList, galleryGroups, newMapLook, themeFileText, readThemeFile, EMPTY_LOOK } from '../src/star-look/look.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';

interface Pinned { name: string; values: LookValues; kinds: Theme['kinds']; routeKinds: Theme['routeKinds']; palette: string | null }
const PIN = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'star-look-classic.json'), 'utf8')) as Record<string, Pinned>;
const CLASSIC = ['deep-field', 'atlas', 'holo-table', 'old-chart', 'command', 'blueprint', 'night-sky', 'ember', 'print', 'flat'];

test('the ten classic looks are as they were on 22 December 2026: every pinned value, kind of star and kind of route', () => {
  // The pin (test/star-look-classic.json) was taken before the overhaul began. A new setting may be added to a
  // classic look; a pinned one may never change, nor be taken away: kept maps are drawn by them.
  assert.deepEqual(Object.keys(PIN), CLASSIC);
  for (const id of CLASSIC) {
    const t = THEME_BY_ID.get(id), pin = PIN[id];
    assert.ok(t && t.builtin, `${id} is still shipped`);
    assert.equal(t.family, 'classic', `${id} is a classic look`);
    // (D6009) But for its name's ending: since the template "Atlas" exists the classic one is shown as "Atlas (classic)".
    assert.equal(t.name.replace(/ \(classic\)$/, ''), pin.name);
    assert.ok(Object.keys(pin.values).length >= 170, `${id}: the pin is whole`);
    for (const [key, v] of Object.entries(pin.values)) assert.equal(t.values[key], v, `${id}: ${key} is as it was`);
    assert.deepEqual(t.kinds, pin.kinds, `${id}: its kinds of star are as they were`);
    assert.deepEqual(t.routeKinds, pin.routeKinds, `${id}: its kinds of route are as they were`);
    assert.equal(t.palette ?? null, pin.palette);
  }
  assert.deepEqual(THEMES.filter((t) => t.family !== 'template').map((t) => t.id), CLASSIC, 'the classic looks are these ten, in this order');
});

test('every classic look draws each part as it always did, and the choosers offer nothing that is not built', () => {
  assert.deepEqual({ ...DRAWINGS }, { space: 'plain', stars: 'dots', territory: 'glow', routes: 'lines', frame: 'none' });
  assert.deepEqual(DRAWING_PARTS, ['space', 'stars', 'territory', 'routes', 'frame']);
  for (const id of CLASSIC) {
    const look = resolveLook(withTheme(EMPTY_LOOK, id));
    for (const part of DRAWING_PARTS) {
      assert.equal(look.kind(part), DRAWINGS[part], `${id}: ${part}`);
      assert.equal(THEME_BY_ID.get(id)!.values[`${part}.kind`], DRAWINGS[part]);
    }
  }
  for (const part of DRAWING_PARTS) {
    const f = FIELD.get(`${part}.kind`)!;
    assert.equal(f.type, 'pick');
    assert.ok(!f.per && !f.itemOnly && !f.when, `${f.key} is an ordinary setting of the whole map`);
    assert.equal(f.options![0][0], DRAWINGS[part], `${f.key}: the classic drawing is the first choice`);
    assert.equal(cleanValue(f, DRAWINGS[part]), DRAWINGS[part]);
    assert.equal(cleanValue(f, 'no-such-drawing'), undefined);
    // A chooser with a single choice is not shown; with a second it is.
    assert.equal(fieldOffered(f), f.options!.length > 1);
    assert.equal(fieldOffered({ ...f, options: [...f.options!, ['other', 'Other']] }), true);
    assert.equal(fieldOffered({ ...f, options: [f.options![0]] }), false);
  }
  assert.equal(fieldOffered(FIELD.get('grid.kind')!), true);
  assert.equal(fieldOffered(FIELD.get('stars.size')!), true);
  // A look that names no drawing (values from before the choosers) draws as the classic looks do.
  const bare = { ...THEME_BY_ID.get('atlas')!, id: 'old', builtin: false, values: Object.fromEntries(Object.entries(THEME_BY_ID.get('atlas')!.values).filter(([k]) => !k.endsWith('.kind') || k === 'grid.kind')) };
  const old = resolveLook(EMPTY_LOOK, { theme: bare });
  for (const part of DRAWING_PARTS) assert.equal(old.kind(part), DRAWINGS[part]);
  assert.throws(() => withValues(EMPTY_LOOK, { level: 'map' }, { 'space.kind': 'no-such-drawing' }));
  assert.equal(withValues(EMPTY_LOOK, { level: 'map' }, { 'space.kind': 'plain' }).set['space.kind'], 'plain');
});

test('a theme file written before the choosers existed reads as the same theme, drawn as ever', () => {
  const atlas = THEME_BY_ID.get('atlas')!;
  const before = JSON.parse(themeFileText({ ...atlas, id: 'mine', name: 'Mine', builtin: false })) as { values: LookValues };
  for (const part of DRAWING_PARTS) delete before.values[`${part}.kind`];
  const read = readThemeFile(JSON.stringify(before));
  for (const [key, v] of Object.entries(PIN.atlas.values)) assert.equal(read.values[key], v, key);
  for (const part of DRAWING_PARTS) assert.equal(read.values[`${part}.kind`], DRAWINGS[part]);
  assert.equal(read.family, undefined, 'a theme of one’s own has no family');
});

test('a map that stores no theme is Deep Field, for ever; a new map stores the theme new maps start in', () => {
  assert.equal(DEFAULT_THEME, 'deep-field', 'what "no theme" means for a kept map never changes');
  assert.equal(mapLook({ settings: '{}' }).theme, 'deep-field');
  assert.equal(mapLook({ settings: JSON.stringify({ projection: 'starPlane', look: { set: { 'stars.size': 1.2 } } }) }).theme, 'deep-field');
  assert.equal(storedLook(EMPTY_LOOK), undefined);
  assert.equal(newMapLook('deep-field'), undefined, 'Deep Field is still written as nothing');
  assert.deepEqual(newMapLook('atlas'), { theme: 'atlas' });
  assert.ok(THEME_BY_ID.has(NEW_MAP_THEME), 'new maps start in a shipped theme');

  const world = new World();
  cmd.seedProject(world, 'New maps');
  const settings = (id: string) => JSON.parse(world.get('map_space', id)!.settings) as { look?: { theme?: string } };
  const plain = cmd.createStarMap(world, 'A').result;
  assert.equal(mapLook(world.get('map_space', plain)).theme, NEW_MAP_THEME);
  if (NEW_MAP_THEME === DEFAULT_THEME) assert.equal('look' in settings(plain), false, 'nothing is written while new maps start in Deep Field');
  else assert.deepEqual(settings(plain).look, { theme: NEW_MAP_THEME });
  const other = cmd.createStarMap(world, 'B', { theme: 'old-chart' }).result;
  assert.deepEqual(settings(other).look, { theme: 'old-chart' });
  assert.equal(mapLook(world.get('map_space', other)).theme, 'old-chart');
  assert.equal(resolveLook(mapLook(world.get('map_space', other))).theme.id, 'old-chart');
});

test('the gallery: one plain list while no template is shipped; templates first, then "Classic looks", then one’s own', () => {
  const mine: Theme = { ...THEME_BY_ID.get('ember')!, id: 'mine', name: 'Mine', builtin: false, family: undefined };
  const now = galleryGroups(themeList([mine]));
  if (!THEMES.some((t) => t.family === 'template')) {
    assert.equal(now.length, 1);
    assert.equal(now[0].title, '');
    assert.deepEqual(now[0].themes.map((t) => t.id), [...CLASSIC, 'mine']);
  }
  const template: Theme = { ...THEME_BY_ID.get('deep-field')!, id: 'a-template', name: 'A template', family: 'template' };
  const later = galleryGroups([...THEMES, template, mine]);
  assert.equal(later[0].id, 'template');
  assert.ok(later[0].themes.some((t) => t.id === 'a-template'));
  const classic = later.find((g) => g.id === 'classic')!;
  assert.equal(classic.title, 'Classic looks');
  assert.deepEqual(classic.themes.map((t) => t.id), CLASSIC);
  assert.deepEqual(later.at(-1)!.themes.map((t) => t.id), ['mine']);
  assert.equal(later.reduce((n, g) => n + g.themes.length, 0), THEMES.length + 2, 'every theme is listed once');
  assert.equal(galleryGroups([...THEMES, template]).some((g) => g.id === 'own'), false, 'no empty heading');
});
