// The studios (S1, D234; the Globe, D444): their pages, the panels each page can hold, each page's first layout, and what is
// kept of the layouts on this computer made valid again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STUDIOS, PAGES, PANELS, ORGANISER, studioOf, presents, drawsOn, isPage, mainPanel, panelOn, defaultDock, homeDock, historyD674, cleanDocks, loadPage, type Page } from '../src/ui/shell/studios.ts';
import type { DockLayout } from '../src/ui/shell/dock.ts';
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

test('five studios (the globe is a view, not a studio, D439); the Timeline has its events and the story line (D10000), Presentation Shots and Export, the others one page each', () => {
  assert.deepEqual(STUDIOS.map((s) => s.name), ['Map Studio', 'History', 'Timeline', 'Looks', 'Presentation']);
  assert.deepEqual(STUDIOS.map((s) => s.pages), [['map'], ['history'], ['timeline', 'charts'], ['looks'], ['shots', 'export']]);
  assert.deepEqual(PAGES.map((p) => [p.id, studioOf(p.id)]), [['map', 'map'], ['history', 'history'], ['timeline', 'timeline'], ['charts', 'timeline'], ['looks', 'looks'], ['shots', 'present'], ['export', 'present']]);
  assert.deepEqual(PAGES.filter((p) => presents(p.id)).map((p) => p.id), ['shots', 'export'], 'the charts are of the world\'s events, not of a shot');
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
  assert.ok(ORGANISER.every((p) => PAGES.every((g) => panelOn(p, g.id))) && !panelOn('shot', 'history'), 'the five lists stand in every room (D674)');
  assert.ok(panelOn('tools', 'map') && panelOn('tools', 'history') && panelOn('tools', 'looks') && !panelOn('tools', 'timeline'), 'the tools only where there is drawing, and designing by hand (D251)');
  assert.ok(!panelOn('nonsense', 'history'));
  assert.ok(['types', 'branches', 'statistics', 'calendar'].every((p) => panelOn(p, 'timeline') && !panelOn(p, 'history')), 'the Timeline studio\'s own panels (D241, D246)');
});

test('each page opens with its own layout, holding only panels it can hold, the map among them, or the timeline on its page', () => {
  const want: Record<Page, string> = {
    // (D674) The same five lists at the left of every room, the one the room is for in front.
    map: '(([tools]@44 | [story,cast,maps*,shots,notes]@300 | [viewer] | [properties]@350) / [timebar]@84)',
    // (D677) History: its timeline under the map, 30 % of the window's height (334 without a window).
    history: '([tools]@44 | [story,cast*,maps,shots,notes]@300 | ([viewer] / [timebar]@334) | [properties*,looks]@310)',
    // (D685) The small map stands in the timeline's own corner; the lists are folded; the page at the right comes with a choice.
    timeline: '([story*,cast,maps,shots,notes]@300 | [timeline] | [properties*,looks]@360)',
    looks: '([tools]@44 | [library*,story,cast,maps,shots,notes]@320 | [viewer] | [looks]@380)', // (D7001) the Looks panel alone at the right.
    // (D527) the shots list and Looks/Effects folded; the strip of clips needs less height; (D536) Looks over Effects.
    shots: '(([story,cast,maps,shots*,notes]@300 | [viewer] | ([shot] / [looks])@330) / [shot-timeline]@96)',
    charts: '([story*,cast,maps,shots,notes]@300 | [story-line] | [story-design*,properties]@330)', // (D691, D10000) as the Timeline, the story line in its middle.
    export: '(([story,cast,maps,shots*,notes]@300 | [viewer] | [export]@380) / [shot-timeline]@96)',
  };
  for (const { id } of PAGES) {
    const l = defaultDock(id);
    assert.equal(sig(l.root), want[id], id);
    assert.deepEqual(l.floats, []);
    const panels = panelsOf(l);
    assert.ok(panels.includes(mainPanel(id)), id);
    for (const p of panels) assert.ok(panelOn(p, id), `${p} in ${id}`);
    assert.equal(new Set(panels).size, panels.length, `${id}: each panel once`);
  }
});

test('History\'s time bar (D244, D530): History\'s and Map Studio\'s; the full Timeline opened there is a tab beside the time bar (D677)', () => {
  assert.ok(panelOn('timebar', 'history') && panelOn('timebar', 'map') && !['timeline', 'looks', 'shots', 'charts', 'export'].some((p) => panelOn('timebar', p as Page)));
  assert.ok(panelOn('timeline', 'history'), 'the full timeline can still be opened in History');
  // Not in History's first layout: placed where homeDock puts it, not floating.
  const first = defaultDock('history');
  const opened = openPanel(first, 'timeline', homeDock('history'));
  assert.equal(sig(opened.root), '([tools]@44 | [story,cast*,maps,shots,notes]@300 | ([viewer] / [timebar,timeline*]@334) | [properties*,looks]@310)');
  assert.deepEqual(opened.floats, []);
  // The time bar closed and opened again: back under the map.
  const closed = removePanel(first, 'timebar');
  assert.equal(sig(openPanel(closed, 'timebar', first).root), sig(first.root));
  // The other pages: their first layouts (the Timeline's home, and the Looks page's, also place the lists they start without, D501, D674).
  for (const p of ['shots', 'export'] as Page[]) assert.ok(sameShape(homeDock(p), defaultDock(p)), p);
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
  // History kept with Shot settings (which belong to Presentation) and the viewer: they go. (Since D674: `organiser`.)
  const kept = { history: { live: { root: split('row', [stack(['shot', 'countries']), stack([VIEWER])]), floats: [] }, saved: null } };
  assert.equal(sig(cleanDocks({ ...kept, organiser: 1 }).history.live.root), '([countries] | [viewer])');
  // A saved layout without the viewer is not one: Reset then returns to the first layout.
  const noViewer = { looks: { live: null, saved: { root: stack(['countries']), floats: [] } } };
  const c = cleanDocks({ ...noViewer, organiser: 1 });
  assert.ok(sameShape(c.looks.saved!, defaultDock('looks')));
  // (D7001) The Looks page as it was at first before (Parts over Looks over Effects), never arranged by hand: the new one; one arranged by hand stays.
  const oldLooks = (parts: number, folded: boolean) => ({ root: split('row', [stack(['tools'], 44), { ...stack(['countries', 'layers', 'places', 'areas', 'events'], 230, 'countries'), ...(folded ? { folded: true } : {}) }, stack([VIEWER]), split('col', [stack(['parts'], parts), stack(['looks']), stack(['effects'])], 380)]), floats: [] });
  for (const folded of [false, true]) assert.ok(sameShape(cleanDocks({ looks: { live: oldLooks(210, folded), saved: null } }).looks.live, defaultDock('looks')));
  const byHand = { root: split('row', [stack([VIEWER]), stack(['looks', 'effects'], 380)]), floats: [] };
  assert.ok(sameShape(cleanDocks({ looks: { live: byHand, saved: null }, organiser: 1 }).looks.live, byHand));
  // (D7004) The Library: D7001's first layout becomes the new one; one arranged by hand gets the tab once, first of its lists, the one in front staying; closed since, it stays closed.
  const before = (folded: boolean) => ({ root: split('row', [stack(['tools'], 44), { ...stack(['countries', 'layers', 'places', 'areas', 'events'], 230, 'countries'), ...(folded ? { folded: true } : {}) }, stack([VIEWER]), stack(['looks'], 380)]), floats: [] });
  for (const folded of [false, true]) assert.ok(sameShape(cleanDocks({ looks: { live: before(folded), saved: null } }).looks.live, defaultDock('looks')));
  const moved = { root: split('row', [stack([VIEWER]), stack(['events', 'countries', 'looks'], 380, 'looks')]), floats: [] };
  assert.equal(sig(cleanDocks({ looks: { live: moved, saved: null }, organiser: 1 }).looks.live.root), '([viewer] | [library,story,countries,looks*]@380)');
  assert.equal(sig(cleanDocks({ looks: { live: moved, saved: null }, library: 1, organiser: 1 }).looks.live.root), '([viewer] | [story,countries,looks*]@380)');
  // (D7009) The Library in front: the first layout just as it was becomes the new one, once; one with another list in front, or another width, stays.
  const cast = (size: number, active: string) => ({ root: split('row', [stack(['tools'], 44), stack(['library', 'story', 'cast', 'maps', 'shots', 'notes'], size, active), stack([VIEWER]), stack(['looks'], 380)]), floats: [] });
  const front = (d: DockLayout, more = {}) => sig(cleanDocks({ looks: { live: d, saved: null }, library: 1, organiser: 1, ...more }).looks.live.root).match(/(\w+)\*/)![1];
  assert.deepEqual([front(cast(320, 'cast')), front(cast(320, 'cast'), { front: 1 }), front(cast(400, 'cast')), front(cast(320, 'story'))], ['library', 'cast', 'cast', 'story']);
  // (D439) A layout kept from the Globe studio, and its panels kept in another page, are let go.
  const g = cleanDocks({ globe: { live: { root: stack(['globe']), floats: [] }, saved: null }, history: { live: { root: split('row', [stack(['globe-look', 'countries']), stack([VIEWER])]), floats: [] }, saved: null }, organiser: 1 });
  assert.ok(!('globe' in g));
  assert.equal(sig(g.history.live.root), '([countries] | [viewer])');
  // The layout worked in, unreadable: the one saved stands in for it.
  const saved = { root: split('col', [stack([VIEWER]), stack(['timeline'], 200)]), floats: [] };
  const d = cleanDocks({ timeline: { live: { root: 42 }, saved }, organiser: 1 });
  assert.equal(sig(d.timeline.live.root), '([viewer] / [timeline]@200)');
  assert.equal(sig(d.timeline.saved!.root), '([viewer] / [timeline]@200)');
  // (D691) The story line and its design, tabs there until they came to Presentation: they go, the rest stays as it was arranged; as it opened at first: the new first one.
  const mine = { root: split('row', [stack([VIEWER]), stack(['story-line', 'types'], 0, 'types'), stack(['timeline', 'story-line']), stack(['looks', 'story-design'], 300, 'story-design')]), floats: [{ id: 'f1', panels: ['story-line'], active: 'story-line', x: 10, y: 10, w: 400, h: 300 }] };
  const clean = cleanDocks({ timeline: { live: mine, saved: null }, organiser: 1 }).timeline.live;
  assert.equal(sig(clean.root), '([viewer] | [types] | [timeline] | [looks]@300)');
  assert.deepEqual(clean.floats, []);
  const then = JSON.parse(JSON.stringify(defaultDock('timeline')).replace('"timeline"', '"timeline","story-line"').replace('"looks"', '"looks","story-design"')) as DockLayout;
  assert.equal(sig(then.root), '([story*,cast,maps,shots,notes]@300 | [timeline*,story-line] | [properties*,looks,story-design]@360)');
  assert.ok(sameShape(cleanDocks({ timeline: { live: then, saved: null }, organiser: 1 }).timeline.live, defaultDock('timeline')));
  // (The chart's page cannot be without the chart.)
  assert.ok(sameShape(cleanDocks({ charts: { live: { root: stack(['story-design']), floats: [] }, saved: null }, organiser: 1 }).charts.live, defaultDock('charts')));
  // ((D688) The Table and the Outline, kept from before the timeline had its list: their tabs go, the rest stays as it was arranged; as it opened at first: the new first one.)
  const table = { root: split('row', [stack([VIEWER]), stack(['event-table', 'types', 'event-outline'], 0, 'event-table'), stack(['timeline'])]), floats: [{ id: 'f1', panels: ['event-outline'], active: 'event-outline', x: 10, y: 10, w: 400, h: 300 }] };
  const left = cleanDocks({ timeline: { live: table, saved: null }, organiser: 1 }).timeline.live;
  assert.equal(sig(left.root), '([viewer] | [types] | [timeline])');
  assert.deepEqual(left.floats, []);
  const first = defaultDock('timeline'), asItWas = JSON.parse(JSON.stringify(first).replace('"timeline"', '"timeline","story-line","event-table","event-outline"')) as typeof first;
  assert.equal(sig(cleanDocks({ timeline: { live: asItWas, saved: null }, organiser: 1 }).timeline.live.root), sig(first.root));
  assert.equal(sig(cleanDocks({ history: { live: { root: split('col', [stack([VIEWER]), stack(['timeline'])]), floats: [] }, saved: null }, organiser: 1 }).history.live.root), '([viewer] / [timeline])');
});

test('the layouts kept from before the five lists (D674): an untouched one becomes the new one; one arranged by hand gets them once, where its lists are', () => {
  // As History, Map Studio, the Timeline and Presentation opened before, sizes changed by hand or not.
  const dock = (root: DockNode) => ({ live: { root, floats: [] }, saved: null });
  const old: Record<string, DockNode> = {
    history: split('col', [split('row', [stack(['tools'], 44), stack(['countries', 'places', 'events', 'areas'], 312), stack([VIEWER]), stack(['properties', 'looks'], 310)]), stack(['timebar'], 84)]),
    map: split('col', [split('row', [stack(['tools'], 44), split('col', [stack(['maps'], 190), stack(['layers'])], 230), stack([VIEWER]), stack(['properties'], 350)]), stack(['timebar'], 84)]),
    timeline: split('row', [split('col', [stack([VIEWER]), stack(['groups', 'types'])], 320), stack(['timeline', 'story-line', 'event-table', 'event-outline']), stack(['properties', 'looks', 'story-design'], 320)]),
  };
  for (const [page, root] of Object.entries(old)) assert.ok(sameShape(cleanDocks({ [page]: dock(root) })[page as Page].live, defaultDock(page as Page)), page);
  // (D677) And History as it opened from D674 to D676, the full Timeline open in it or not.
  for (const timeline of [false, true]) assert.ok(sameShape(cleanDocks({ history: { live: historyD674(timeline), saved: null }, organiser: 1 }).history.live, defaultDock('history')), `the Timeline open: ${timeline}`);
  // By hand: Events and Chapters are the Story list now; the others join them, what was in front stays there.
  const mine = split('row', [stack([VIEWER]), stack(['groups', 'types', 'events'], 0, 'types'), stack(['timeline', 'story-line'])]);
  assert.equal(sig(cleanDocks({ timeline: dock(mine) }).timeline.live.root), '([viewer] | [story,cast,maps,shots,notes,types*] | [timeline])');
  assert.equal(sig(cleanDocks({ timeline: dock(split('row', [stack([VIEWER]), stack(['groups', 'types']), stack(['timeline'])])) }).timeline.live.root), '([viewer] | [story*,cast,maps,shots,notes,types] | [timeline])', 'the one in front, under its new name');
  // (D685) The Timeline page without its timeline (from before it could not be closed there): as it opens at first.
  assert.ok(sameShape(cleanDocks({ timeline: dock(split('row', [stack([VIEWER]), stack(['groups', 'types'])])) }).timeline.live, defaultDock('timeline')));
  // (D685) The map's own panel closed by hand on that page: it stays closed; in the first layout it needs no place of its own.
  assert.ok(!panelsOf(defaultDock('timeline')).includes(VIEWER));
  // Put in once: closed since, they stay closed.
  assert.equal(sig(cleanDocks({ history: dock(split('row', [stack(['countries', 'story']), stack([VIEWER])])), organiser: 1 }).history.live.root), '([countries*,story] | [viewer])');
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
