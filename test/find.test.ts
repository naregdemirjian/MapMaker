// Finding anything (D681): what each filter keeps, the order, lists of the user's own, and loose ends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, NEG_INF, NO_DATE, type Instant } from '../src/core-time/index.ts';
import { askSays, asks, askTypes, find, plainAsk, readAsk, removeList, savedLists, saveList, typesAsked, wordsIn, type Ask, type FindOn } from '../src/domain/find.ts';
import { asideNow, leaveAsIs, looseEnds, openEnds } from '../src/domain/loose.ts';
import { landLedger } from '../src/domain/land-ledger.ts';
import { setStatus } from '../src/domain/status.ts';
import { setTakesPart } from '../src/domain/takes-part.ts';
import { UNSORTED } from '../src/domain/chapters.ts';
import { invertDiffs, isBaseEvent } from '../src/world-model/schema.ts';
import { ring, square } from './helpers.ts';

const Y = (year: number): Instant => gregorian.fromCivil({ year, month: 1, day: 1 });

function project() {
  const w = new World(), space = cmd.seedProject(w, 'Find').result.spaceId, layer = w.all('layer')[0].id, engine = new Engine(w);
  const land = (name: string, color: string, pts: Array<[number, number]>) => {
    const id = cmd.createEntity(w, { type_id: 'polity', name, color }).result;
    cmd.paintTerritory(w, engine, { spaceId: space, layerId: layer, ring: ring(pts), value: id, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } });
    return id;
  };
  const north = land('Northmark', '#aa3322', square(0, 50, 5)), south = land('Southmark', '#a93421', square(0, 40, 5)), far = land('Farland', '#aa3322', square(60, 40, 5));
  const city = cmd.createEntity(w, { type_id: 'settlement', name: 'Quillport' }).result, person = cmd.createEntity(w, { type_id: 'character', name: 'Ada Quill', notes: 'She wrote the treaty.' }).result;
  cmd.placeCharacter(w, { spaceId: space, entity: city, lon: 1, lat: 49, mode: { kind: 'change', t: Y(1200) } });
  const event = (name: string, y: number, more: { type_id?: string; description?: string } = {}) => { const id = cmd.createEvent(w, { name, type_id: 'general', start: Y(y), ...more }).result; return id; };
  const war = event('The war of the marks', 1240, { type_id: 'war', description: 'The army of Northmark crossed the river by night. Quillport burned.' }), dies = event('Ada Quill dies', 1250), peace = event('Peace is made', 1242, { type_id: 'treaty' });
  cmd.annex(w, engine, { spaceId: space, layerId: layer, eventId: war, from: south, to: north });
  setTakesPart(w, peace, [{ entity: person }, { name: 'The bishop of Lund' }]);
  const chapter = cmd.createEventGroup(w, 'The marks').result, inner = cmd.createEventGroup(w, 'After the war', undefined, { parent: chapter }).result;
  cmd.addEventsToGroup(w, [war], chapter); cmd.addEventsToGroup(w, [peace], inner);
  const events = () => w.all('event').filter((e) => !isBaseEvent(e.id)).sort((a, b) => a.start_day - b.start_day);
  const on = (more: Partial<FindOn> = {}): FindOn => ({ world: w, engine, events: events(), land: landLedger(w, engine, space, layer), ...more });
  const got = (ask: Ask, more?: Partial<FindOn>) => find(on(more), ask).map((f) => f.name);
  return { w, space, layer, engine, north, south, far, city, person, war, dies, peace, chapter, inner, on, got, events };
}

test('words: names before texts, several words in any order, and the events one is in', () => {
  const p = project();
  assert.deepEqual(p.got({}), []);
  assert.deepEqual(p.got({ words: 'quillport' }), ['Quillport', 'The war of the marks']);
  assert.deepEqual(p.got({ words: 'marks war' }), ['The war of the marks'], 'in any order');
  // The person, an event of that name, the city, then what the person takes part in.
  const all = find(p.on(), { words: 'quill' });
  assert.deepEqual(all.map((f) => [f.name, f.by ?? 'name']), [['Quillport', 'name'], ['Ada Quill', 'name'], ['Ada Quill dies', 'name'], ['The war of the marks', 'text'], ['Peace is made', 'who']]);
  assert.equal(all[4].also, 'Ada Quill');
  assert.deepEqual(p.got({ words: 'lund' }), ['Peace is made'], 'a name typed in as taking part');
  // Whose land an event took is in it too.
  assert.ok(p.got({ words: 'southmark' }).includes('The war of the marks'));
  assert.deepEqual(p.got({ words: 'crossed night' }), ['The war of the marks'], 'words apart in a text');
});

test('filters: kind, type, when, chapter, who, status, changed, where; together', () => {
  const p = project(), when = (a: number, b: number) => ({ when: { from: Y(a), to: Y(b) } });
  assert.deepEqual(p.got({ kind: 'event' }), ['The war of the marks', 'Peace is made', 'Ada Quill dies'], 'by date');
  assert.deepEqual(p.got({ type: 'war' }), ['The war of the marks']);
  assert.deepEqual(p.got({ kind: 'country' }), ['Farland', 'Northmark', 'Southmark']);
  assert.deepEqual(p.got({ kind: 'event', when: '1241 – 1249' }, when(1241, 1250)), ['Peace is made']);
  assert.deepEqual(p.got({ kind: 'country', when: '1245' }, when(1245, 1246)), ['Farland', 'Northmark'], 'Southmark holds nothing any more');
  assert.deepEqual(p.got({ kind: 'city', when: '1100' }, when(1100, 1101)), [], 'not founded yet');
  assert.deepEqual(p.got({ when: 'nonsense' }), [], 'what cannot be read finds nothing');
  assert.deepEqual(p.got({ chapter: p.chapter, kind: 'event' }), ['The war of the marks', 'Peace is made'], 'those of the chapters inside it with it');
  assert.deepEqual(p.got({ chapter: p.inner }).sort(), ['Ada Quill', 'After the war', 'Peace is made']);
  assert.deepEqual(p.got({ chapter: UNSORTED, kind: 'event' }), ['Ada Quill dies']);
  assert.deepEqual(p.got({ who: [p.north, p.south], kind: 'event' }), ['The war of the marks']);
  assert.deepEqual(p.got({ who: [p.north, p.person], kind: 'event' }), []);
  assert.deepEqual(p.got({ status: 'undrawn' }), ['Peace is made', 'Ada Quill dies']);
  setStatus(p.w, 'event', [p.dies], 'none'); setStatus(p.w, 'entity', [p.city], 'check');
  assert.deepEqual(p.got({ status: 'undrawn' }), ['Peace is made']);
  assert.deepEqual(p.got({ status: 'check' }), ['Quillport']);
  const now = Date.UTC(2026, 11, 22, 12), changed = (_k: string, id: string) => (id === p.war ? now - 3 * 864e5 : id === p.city ? now - 60e3 : id === p.north ? now - 90 * 864e5 : null);
  assert.deepEqual(p.got({ changed: 'day' }, { changed, now }), ['Quillport']);
  assert.deepEqual(p.got({ changed: 'week', sort: 'changed' }, { changed, now }), ['Quillport', 'The war of the marks']);
  assert.deepEqual(p.got({ changed: 'longer' }, { changed, now }), ['Northmark'], 'what the diary does not know is not said to be old');
  assert.deepEqual(p.got({ where: 'view' }, { where: (_k, id) => id === p.city }), ['Quillport']);
  assert.deepEqual(p.got({ words: 'mark', kind: 'country', sort: 'name' }), ['Northmark', 'Southmark']);
});

test('several types at once (D690): events of any of them; one alone is kept as it always was', () => {
  const p = project(), kinds = ['war', 'treaty'];
  assert.deepEqual(p.got({ type: kinds }), ['The war of the marks', 'Peace is made']);
  assert.deepEqual(p.got({ type: [...kinds, 'general'], who: [p.north] }), ['The war of the marks']);
  assert.deepEqual([askTypes([]), askTypes(['war']), askTypes(['war', 'treaty']), askTypes(['treaty', 'war'])], [undefined, 'war', ['treaty', 'war'], ['treaty', 'war']]);
  assert.deepEqual([typesAsked({}), typesAsked({ type: 'war' }), typesAsked({ type: kinds })], [[], ['war'], kinds]);
  // (None of them left is nothing asked.)
  assert.deepEqual([asks({ type: [] }), plainAsk({ type: [] }), asks({ type: kinds })], [false, {}, true]);
  assert.equal(askSays({ type: kinds }, p.w, (t) => p.w.get('event_type', t)!.name), 'War, Treaty');
  saveList(p.w, { id: 'l1', name: 'Wars and treaties', ask: { type: kinds } });
  assert.deepEqual(savedLists(p.w)[0].ask, { type: ['treaty', 'war'] });
  assert.deepEqual([readAsk({ type: ['war', 3, ''] }), readAsk({ type: [] }), readAsk({ type: 'war' })], [{ type: 'war' }, {}, { type: 'war' }]);
});

test('the words found are lit where they are written, accents or not', () => {
  const t = 'The Kağan of Đại Việt; ﬁne Zürich, Zu\u0308rich again';
  for (const [typed, there] of [['kagan', 'Kağan'], ['zurich', 'Zürich'], ['viet', 'Việt'], ['fine', 'ﬁne'], ['xyz zurich', 'Zürich']]) { const m = wordsIn(t, typed)!; assert.equal(t.slice(m.at, m.at + m.length), there, typed); }
  assert.equal(wordsIn(t, 'xyz'), null);
});

test('a list of the user’s own is kept with what it asks, and only that; undone', () => {
  const p = project();
  assert.equal(asks({ sort: 'date' }), false);
  assert.deepEqual(plainAsk({ words: ' ', who: [], kind: 'event', when: ' 1240 ' }), { kind: 'event', when: '1240' });
  const made = saveList(p.w, { id: 'l1', name: ' Wars ', ask: { type: 'war', words: '' } });
  assert.deepEqual(savedLists(p.w), [{ id: 'l1', name: 'Wars', ask: { type: 'war' } }]);
  assert.match(saveList(p.w, { id: 'l1', name: 'All wars', ask: { type: 'war' } }).label, /Rename the list “Wars” to “All wars”/);
  removeList(p.w, 'l1');
  assert.deepEqual(savedLists(p.w), []);
  assert.equal(p.w.get('meta', 'lists'), undefined);
  assert.throws(() => saveList(p.w, { id: 'l2', name: '  ', ask: {} }), /needs a name/);
  assert.equal(made.label, 'Keep the list “Wars”');
  assert.deepEqual(readAsk({ words: 'x', kind: 'dragon', status: 'undrawn', where: { near: p.city }, sort: 'colour', changed: 4 }), { words: 'x', status: 'undrawn', where: { near: p.city } });
  assert.equal(askSays({ words: 'mark', type: 'war', who: [p.north], where: { near: p.city }, when: '1240' }, p.w, () => 'War'), '“mark” · War · With Northmark · Near Quillport · 1240');
});

test('loose ends: what may want land and what may not, no chapter, no place, one colour; left as they are, and back', () => {
  const p = project(), ends = () => looseEnds(p.w, p.events(), landLedger(p.w, p.engine, p.space, p.layer), p.w.arrangement(p.space)), names = (l: Array<{ id: string }>) => l.map((x) => (p.w.get('event', x.id) ?? p.w.get('entity', x.id))!.name);
  const e = ends();
  assert.deepEqual(names(e.land), ['Peace is made']);
  assert.deepEqual(names(e.noland), ['Ada Quill dies']);
  assert.deepEqual(names(e.nochapter), ['Ada Quill dies']);
  assert.deepEqual(names(e.noplace), ['Ada Quill'], 'the city is on the map');
  // Northmark and Southmark border on each other in two reds nobody can tell apart; Farland has the same red far away.
  assert.deepEqual(names(e.colour).sort(), ['Northmark', 'Southmark']);
  const left = leaveAsIs(p.w, [e.colour[0].key], true, 'the colour of Northmark');
  assert.deepEqual(openEnds(p.w, ends().colour), [], 'both of the pair');
  p.w.applyDiffs(invertDiffs(left.diffs));
  assert.equal(openEnds(p.w, ends().colour).length, 2);
  leaveAsIs(p.w, ['nochapter'], true, 'events in no chapter');
  assert.deepEqual(openEnds(p.w, ends().nochapter), []); assert.equal(openEnds(p.w, ends().noland).length, 1);
  leaveAsIs(p.w, ['nochapter'], false, 'events in no chapter');
  assert.equal(asideNow(p.w).size, 0); assert.equal(p.w.get('meta', 'aside'), undefined);
});

test('loose ends: events with no date yet are under that alone until they have one; found by name all the same (D689)', () => {
  const p = project(), ends = () => looseEnds(p.w, p.events(), landLedger(p.w, p.engine, p.space, p.layer), p.w.arrangement(p.space)), names = (l: Array<{ id: string }>) => l.map((x) => p.w.get('event', x.id)!.name);
  assert.deepEqual(names(ends().nodate), []);
  const id = cmd.createEvent(p.w, { name: 'The bridge falls', type_id: 'war', start: NO_DATE, groups: [p.chapter] }).result, e = ends();
  assert.deepEqual([names(e.nodate), names(e.land), names(e.noland), names(e.nochapter)], [['The bridge falls'], ['Peace is made'], ['Ada Quill dies'], ['Ada Quill dies']]);
  assert.deepEqual(p.got({ words: 'bridge' }), ['The bridge falls']);
  cmd.updateEvent(p.w, id, { start: Y(1241) });
  const now = ends();
  assert.deepEqual([names(now.nodate), names(now.land)], [[], ['The bridge falls', 'Peace is made']]);
});
