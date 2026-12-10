// The studios (S1, D234; the Globe, D401): their pages, the panels each page can hold, each page's first layout, and what is
// kept of the layouts on this computer made valid again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STUDIOS, PAGES, PANELS, studioOf, presents, drawsOn, isPage, panelOn, defaultDock, homeDock, cleanDocks, loadPage, type Page } from '../src/ui/shell/studios.ts';
import { panelsOf, sameShape, stack, split, openPanel, removePanel, VIEWER, type DockNode } from '../src/ui/shell/dock.ts';
import { toolsFor, toolForKey, toolOnPage } from '../src/ui/tools.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';

/** A layout as it reads: rows (a|b), columns (a/b), groups [x,y] with the panel in front starred, sizes after @. */
function sig(n: DockNode): string {
  const size = n.size ? `@${n.size}` : '';
  if (n.kind === 'stack') return `[${n.panels.map((p) => (p === n.active && n.panels.length > 1 ? `${p}*` : p)).join(',')}]${size}`;
  return `(${n.children.map(sig).join(n.dir === 'row' ? ' | ' : ' / ')})${size}`;
}

test('six studios (the Globe last, D401); Presentation has two pages, the others one each', () => {
  assert.deepEqual(STUDIOS.map((s) => s.name), ['Map Studio', 'History', 'Timeline', 'Looks', 'Presentation', 'Globe']);
  assert.deepEqual(STUDIOS.map((s) => s.pages), [['map'], ['history'], ['timeline'], ['looks'], ['shots', 'export'], ['globe']]);
  assert.deepEqual(PAGES.map((p) => [p.id, studioOf(p.id)]), [['map', 'map'], ['history', 'history'], ['timeline', 'timeline'], ['looks', 'looks'], ['shots', 'present'], ['export', 'present'], ['globe', 'globe']]);
  assert.deepEqual(PAGES.filter((p) => presents(p.id)).map((p) => p.id), ['shots', 'export']);
  assert.deepEqual(PAGES.filter((p) => drawsOn(p.id)).map((p) => p.id), ['map', 'history'], 'the tools to draw with: Map Studio and History');
  assert.ok(isPage('looks') && !isPage('world') && !isPage(null));
});

test('every panel has a name and the pages it opens in; the viewer opens everywhere but the Globe and cannot be closed', () => {
  assert.equal(new Set(PANELS.map((p) => p.id)).size, PANELS.length);
  const viewer = PANELS.find((p) => p.id === VIEWER)!;
  assert.deepEqual(viewer.pages, PAGES.map((p) => p.id).filter((p) => p !== 'globe'));
  assert.equal(viewer.closable, false);
  // The Globe studio's panels are its own (D401): none opens elsewhere, nor any other there.
  const globe = PANELS.filter((p) => panelOn(p.id, 'globe')).map((p) => p.id);
  assert.deepEqual(globe, ['globe', 'globe-look', 'globe-speed', 'globe-time']);
  assert.ok(globe.every((p) => PAGES.every((pg) => pg.id === 'globe' || !panelOn(p, pg.id))));
  assert.equal(PANELS.find((p) => p.id === 'globe')!.closable, false);
  assert.ok(panelOn('countries', 'history') && panelOn('countries', 'looks') && !panelOn('countries', 'shots'));
  assert.ok(panelOn('shots', 'export') && !panelOn('shots', 'history'));
  assert.ok(panelOn('tools', 'map') && panelOn('tools', 'history') && panelOn('tools', 'looks') && !panelOn('tools', 'timeline'), 'the tools only where there is drawing, and designing by hand (D251)');
  assert.ok(!panelOn('nonsense', 'history'));
  assert.ok(['groups', 'types', 'branches', 'statistics', 'calendar'].every((p) => panelOn(p, 'timeline') && !panelOn(p, 'history')), 'the Timeline studio\'s own panels (D241, D246)');
});

test('each page opens with its own layout, holding only panels it can hold, the viewer among them (the globe in the Globe)', () => {
  const want: Record<Page, string> = {
    map: '(([tools]@44 | [maps*,layers]@230 | [viewer*,gallery] | [properties]@350) / [timeline]@130)',
    history: '(([tools]@44 | [layers,countries*,places,areas,events,maps,effects]@250 | [viewer] | ([properties] / [looks])@310) / [timebar]@84)',
    timeline: '(([viewer]@200 / [groups*,types,branches,statistics,calendar])@290 | [timeline*,event-table,event-outline] | ([properties] / [looks*,story-design])@320)',
    looks: '([tools]@44 | [parts*,countries,layers,places,areas]@250 | [viewer] | ([looks] / [effects]@300)@380)',
    shots: '(([shots]@250 | [viewer] | ([shot] / [looks*,effects])@330) / [shot-timeline]@150)',
    export: '(([shots]@230 | [viewer] | [export]@380) / [shot-timeline]@110)',
    globe: '(([globe] | [globe-look*,globe-speed]@320) / [globe-time]@46)',
  };
  for (const { id } of PAGES) {
    const l = defaultDock(id);
    assert.equal(sig(l.root), want[id], id);
    assert.deepEqual(l.floats, []);
    const panels = panelsOf(l);
    assert.ok(panels.includes(id === 'globe' ? 'globe' : VIEWER), id);
    for (const p of panels) assert.ok(panelOn(p, id), `${p} in ${id}`);
    assert.equal(new Set(panels).size, panels.length, `${id}: each panel once`);
  }
});

test('History\'s time bar (D244): History\'s alone; the timeline opened there goes under the map, over the time bar', () => {
  assert.ok(panelOn('timebar', 'history') && !['map', 'timeline', 'looks', 'shots', 'export'].some((p) => panelOn('timebar', p as Page)));
  assert.ok(panelOn('timeline', 'history'), 'the full timeline can still be opened in History');
  // Not in History's first layout: placed where homeDock puts it, not floating.
  const first = defaultDock('history');
  const opened = openPanel(first, 'timeline', homeDock('history'));
  assert.equal(sig(opened.root), '(([tools]@44 | [layers,countries*,places,areas,events,maps,effects]@250 | [viewer] | ([properties] / [looks])@310) / [timeline]@190 / [timebar]@84)');
  assert.deepEqual(opened.floats, []);
  // The time bar closed and opened again: back under the map.
  const closed = removePanel(first, 'timebar');
  assert.equal(sig(openPanel(closed, 'timebar', first).root), sig(first.root));
  // The other pages: their first layouts.
  for (const p of ['map', 'timeline', 'looks', 'shots', 'export'] as Page[]) assert.ok(sameShape(homeDock(p), defaultDock(p)), p);
});

test('the layouts kept, made valid page by page: nothing kept, the first layouts; a panel of another page dropped', () => {
  const none = cleanDocks(null);
  for (const { id } of PAGES) {
    assert.ok(sameShape(none[id].live, defaultDock(id)), id);
    assert.equal(none[id].saved, null);
  }
  const junk = cleanDocks('nonsense');
  for (const { id } of PAGES) assert.ok(sameShape(junk[id].live, defaultDock(id)) && junk[id].saved === null, `not a layout at all: the first ones (${id})`);
  // History kept with the Shots panel (which belongs to Presentation) and the viewer: the Shots panel goes.
  const kept = { history: { live: { root: split('row', [stack(['shots', 'countries']), stack([VIEWER])]), floats: [] }, saved: null } };
  assert.equal(sig(cleanDocks(kept).history.live.root), '([countries] | [viewer])');
  // A saved layout without the viewer is not one: Reset then returns to the first layout.
  const noViewer = { looks: { live: null, saved: { root: stack(['countries']), floats: [] } } };
  const c = cleanDocks(noViewer);
  assert.ok(sameShape(c.looks.saved!, defaultDock('looks')));
  // The Globe's layout must hold the globe (not the map).
  const g = cleanDocks({ globe: { live: { root: split('row', [stack(['globe-look']), stack(['globe'])]), floats: [] }, saved: { root: stack(['globe-look']), floats: [] } } });
  assert.equal(sig(g.globe.live.root), '([globe-look] | [globe])');
  assert.ok(sameShape(g.globe.saved!, defaultDock('globe')), 'a saved Globe layout without the globe is not one');
  // The layout worked in, unreadable: the one saved stands in for it.
  const saved = { root: split('col', [stack([VIEWER]), stack(['timeline'], 200)]), floats: [] };
  const d = cleanDocks({ timeline: { live: { root: 42 }, saved } });
  assert.equal(sig(d.timeline.live.root), '([viewer] / [timeline]@200)');
  assert.ok(sameShape(d.timeline.saved!, saved));
});

test('a session opens on the page last worked in, never in Presentation; with nothing kept, History', () => {
  // (Here there is no storage at all: the default.)
  assert.equal(loadPage(), 'history');
});

test('Map Studio has the ground\'s tools, History the history\'s; Select both (D235)', () => {
  const world = new World();
  const earth = cmd.seedProject(world, 'Tools').result.spaceId;
  assert.deepEqual(toolsFor(world, earth, 'map').map((t) => t.id), ['select', 'sculpt']);
  const history = toolsFor(world, earth, 'history').map((t) => t.id);
  assert.ok(!history.includes('sculpt') && history.includes('select') && history.includes('lasso') && history.includes('disaster') && history.includes('field'));
  assert.equal(toolForKey('t', world, earth, 'map')?.id, 'sculpt');
  assert.equal(toolForKey('t', world, earth, 'history'), null, 'no terrain in History');
  assert.equal(toolForKey('b', world, earth, 'map'), null, 'no territory brush in Map Studio');
  assert.equal(toolForKey('v', world, earth, 'map')?.id, 'select');
  assert.ok(toolOnPage('select', 'map') && toolOnPage('select', 'history') && toolOnPage('pen', 'history') && !toolOnPage('pen', 'map'));
});

test('a project with no map yet: its first is chosen in Map Studio (D235)', () => {
  const world = new World();
  const seeded = cmd.seedProject(world, 'Empty', null);
  assert.equal(seeded.result.spaceId, '');
  assert.equal(world.all('map_space').length, 0);
  assert.equal(world.all('layer').length, 0);
  assert.ok(world.all('event').length >= 1, 'the base world is there');
  // Its first map made afterwards, as the gallery does.
  const id = cmd.createWorld(world, 'Earth', 6371.0088, 'natural-earth').result;
  assert.equal(world.get('map_space', id)?.name, 'Earth');
  assert.equal(world.all('layer').filter((l) => l.space_id === id && l.kind === 'partition').length, 1);
});
