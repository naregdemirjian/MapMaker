// The studios (S1, D234; the Globe, D444): their pages, the panels each page can hold, each page's first layout, and what is
// kept of the layouts on this computer made valid again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STUDIOS, PAGES, PANELS, studioOf, presents, drawsOn, isPage, panelOn, defaultDock, homeDock, cleanDocks, loadPage, type Page } from '../src/ui/shell/studios.ts';
import { panelsOf, sameShape, stack, split, openPanel, removePanel, holderOf, VIEWER, type DockNode } from '../src/ui/shell/dock.ts';
import { toolsFor, toolForKey, toolOnPage } from '../src/ui/tools.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';

/** A layout as it reads: rows (a|b), columns (a/b), groups [x,y] with the panel in front starred, sizes after @. */
function sig(n: DockNode): string {
  const size = n.size ? `@${n.size}` : '';
  if (n.kind === 'stack') return `[${n.panels.map((p) => (p === n.active && n.panels.length > 1 ? `${p}*` : p)).join(',')}]${size}`;
  return `(${n.children.map(sig).join(n.dir === 'row' ? ' | ' : ' / ')})${size}`;
}

test('five studios (the globe is a view, not a studio, D439); Presentation has two pages, the others one each', () => {
  assert.deepEqual(STUDIOS.map((s) => s.name), ['Map Studio', 'History', 'Timeline', 'Looks', 'Presentation']);
  assert.deepEqual(STUDIOS.map((s) => s.pages), [['map'], ['history'], ['timeline'], ['looks'], ['shots', 'export']]);
  assert.deepEqual(PAGES.map((p) => [p.id, studioOf(p.id)]), [['map', 'map'], ['history', 'history'], ['timeline', 'timeline'], ['looks', 'looks'], ['shots', 'present'], ['export', 'present']]);
  assert.deepEqual(PAGES.filter((p) => presents(p.id)).map((p) => p.id), ['shots', 'export']);
  assert.deepEqual(PAGES.filter((p) => drawsOn(p.id)).map((p) => p.id), ['map', 'history'], 'the tools to draw with: Map Studio and History');
  assert.ok(isPage('looks') && !isPage('world') && !isPage(null));
});

test('every panel has a name and the pages it opens in; the viewer opens everywhere and cannot be closed', () => {
  assert.equal(new Set(PANELS.map((p) => p.id)).size, PANELS.length);
  const viewer = PANELS.find((p) => p.id === VIEWER)!;
  assert.deepEqual(viewer.pages, PAGES.map((p) => p.id));
  assert.equal(viewer.closable, false);
  // (D439) The globe has no panels of its own in the dock: it stands in the viewer, its options with it.
  assert.ok(PANELS.every((p) => !p.id.startsWith('globe')));
  assert.ok(panelOn('countries', 'history') && panelOn('countries', 'looks') && !panelOn('countries', 'shots'));
  assert.ok(panelOn('shots', 'export') && !panelOn('shots', 'history'));
  assert.ok(panelOn('tools', 'map') && panelOn('tools', 'history') && panelOn('tools', 'looks') && !panelOn('tools', 'timeline'), 'the tools only where there is drawing, and designing by hand (D251)');
  assert.ok(!panelOn('nonsense', 'history'));
  assert.ok(['groups', 'types', 'branches', 'statistics', 'calendar'].every((p) => panelOn(p, 'timeline') && !panelOn(p, 'history')), 'the Timeline studio\'s own panels (D241, D246)');
});

test('each page opens with its own layout, holding only panels it can hold, the viewer among them', () => {
  const want: Record<Page, string> = {
    map: '(([tools]@44 | ([maps]@190 / [layers])@230 | [viewer] | [properties]@350) / [timebar]@84)',
    history: '(([tools]@44 | [countries*,places,events,areas]@270 | [viewer] | [properties*,looks]@310) / [timebar]@84)',
    // (shell-10, D553) the small map a share of the column's height.
    timeline: '(([viewer] / [groups*,types])@320 | [timeline*,story-line,event-table,event-outline] | [properties*,looks,story-design]@320)',
    looks: '([tools]@44 | [library,countries*,layers,places,areas,events]@230 | [viewer] | [looks]@380)', // (D7001) the Looks panel alone at the right.
    // (D527) the shots list and Looks/Effects folded; the strip of clips needs less height; (D536) Looks over Effects.
    shots: '(([shots]@250 | [viewer] | ([shot] / [looks])@330) / [shot-timeline]@96)',
    export: '(([shots]@250 | [viewer] | [export]@380) / [shot-timeline]@96)',
  };
  for (const { id } of PAGES) {
    const l = defaultDock(id);
    assert.equal(sig(l.root), want[id], id);
    assert.deepEqual(l.floats, []);
    const panels = panelsOf(l);
    assert.ok(panels.includes(VIEWER), id);
    for (const p of panels) assert.ok(panelOn(p, id), `${p} in ${id}`);
    assert.equal(new Set(panels).size, panels.length, `${id}: each panel once`);
  }
});

test('History\'s time bar (D244, D530): History\'s and Map Studio\'s; the timeline opened there goes under the map, over the time bar', () => {
  assert.ok(panelOn('timebar', 'history') && panelOn('timebar', 'map') && !['timeline', 'looks', 'shots', 'export'].some((p) => panelOn('timebar', p as Page)));
  assert.ok(panelOn('timeline', 'history'), 'the full timeline can still be opened in History');
  // Not in History's first layout: placed where homeDock puts it, not floating.
  const first = defaultDock('history');
  const opened = openPanel(first, 'timeline', homeDock('history'));
  assert.equal(sig(opened.root), '(([tools]@44 | [countries*,places,events,areas]@270 | [viewer] | [properties*,looks]@310) / [timeline]@190 / [timebar]@84)');
  assert.deepEqual(opened.floats, []);
  // The time bar closed and opened again: back under the map.
  const closed = removePanel(first, 'timebar');
  assert.equal(sig(openPanel(closed, 'timebar', first).root), sig(first.root));
  // The other pages: their first layouts (the Timeline's home also places the three lists it starts without, D501).
  for (const p of ['looks', 'shots', 'export'] as Page[]) assert.ok(sameShape(homeDock(p), defaultDock(p)), p);
  // (D530) Map Studio's home also places the full Timeline over its line of time, and the gallery beside the map.
  assert.ok(holderOf(homeDock('map'), 'timeline') && holderOf(homeDock('map'), 'gallery') && !holderOf(defaultDock('map'), 'gallery'));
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
  // (D7001) The Looks page as it was at first before (Parts over Looks over Effects), never arranged by hand: the new one; one arranged by hand stays.
  const oldLooks = (parts: number, folded: boolean) => ({ root: split('row', [stack(['tools'], 44), { ...stack(['countries', 'layers', 'places', 'areas', 'events'], 230, 'countries'), ...(folded ? { folded: true } : {}) }, stack([VIEWER]), split('col', [stack(['parts'], parts), stack(['looks']), stack(['effects'])], 380)]), floats: [] });
  for (const folded of [false, true]) assert.ok(sameShape(cleanDocks({ looks: { live: oldLooks(210, folded), saved: null } }).looks.live, defaultDock('looks')));
  const byHand = { root: split('row', [stack([VIEWER]), stack(['looks', 'effects'], 380)]), floats: [] };
  assert.ok(sameShape(cleanDocks({ looks: { live: byHand, saved: null } }).looks.live, byHand));
  // (D7004) The Library: D7001's first layout becomes the new one; one arranged by hand gets the tab once, first of its lists, the one in front staying; closed since, it stays closed.
  const before = (folded: boolean) => ({ root: split('row', [stack(['tools'], 44), { ...stack(['countries', 'layers', 'places', 'areas', 'events'], 230, 'countries'), ...(folded ? { folded: true } : {}) }, stack([VIEWER]), stack(['looks'], 380)]), floats: [] });
  for (const folded of [false, true]) assert.ok(sameShape(cleanDocks({ looks: { live: before(folded), saved: null } }).looks.live, defaultDock('looks')));
  const moved = { root: split('row', [stack([VIEWER]), stack(['events', 'countries', 'looks'], 380, 'looks')]), floats: [] };
  assert.equal(sig(cleanDocks({ looks: { live: moved, saved: null } }).looks.live.root), '([viewer] | [library,events,countries,looks*]@380)');
  assert.ok(sameShape(cleanDocks({ looks: { live: moved, saved: null }, library: 1 }).looks.live, moved));
  // (D439) A layout kept from the Globe studio, and its panels kept in another page, are let go.
  const g = cleanDocks({ globe: { live: { root: stack(['globe']), floats: [] }, saved: null }, history: { live: { root: split('row', [stack(['globe-look', 'countries']), stack([VIEWER])]), floats: [] }, saved: null } });
  assert.ok(!('globe' in g));
  assert.equal(sig(g.history.live.root), '([countries] | [viewer])');
  // The layout worked in, unreadable: the one saved stands in for it.
  const saved = { root: split('col', [stack([VIEWER]), stack(['timeline'], 200)]), floats: [] };
  const d = cleanDocks({ timeline: { live: { root: 42 }, saved } });
  // ((D607, timeline-136) Kept from before the story line had a tab of its own: its tab beside Timeline, behind it.)
  assert.equal(sig(d.timeline.live.root), '([viewer] / [timeline*,story-line]@200)');
  assert.equal(sig(d.timeline.saved!.root), '([viewer] / [timeline*,story-line]@200)');
  // (Where it is already, nothing is added; on another page too its tab comes beside an unfolded Timeline, whose switch it was.)
  const mine = { root: split('row', [stack([VIEWER]), stack(['story-line', 'event-table'], 0, 'event-table'), stack(['timeline'])]), floats: [] };
  assert.equal(sig(cleanDocks({ timeline: { live: mine, saved: null } }).timeline.live.root), '([viewer] | [story-line,event-table*] | [timeline])');
  assert.equal(sig(cleanDocks({ history: { live: { root: split('col', [stack([VIEWER]), stack(['timeline'])]), floats: [] }, saved: null } }).history.live.root), '([viewer] / [timeline*,story-line])');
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
