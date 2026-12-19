// (D625) Characters' journeys read from where they are placed (story line step 9, the reading): their stays (waiting
// at a place, or the moment they arrive where they travel on), the place named (a city near, else the land's country,
// else degrees), and where two or more are at one place at one time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, NEG_INF, type Instant } from '../src/core-time/index.ts';
import { characterJourneys, journeyMeetings, degrees } from '../src/domain/story-journeys.ts';
import { ring } from './helpers.ts';

const Y = (y: number, m = 1) => gregorian.fromCivil({ year: y, month: m });

function world() {
  const w = new World();
  const space = cmd.seedProject(w, 'Journeys').result.spaceId;
  const layer = w.all('layer').find((l) => l.kind === 'partition')!.id;
  const engine = new Engine(w);
  const make = (type_id: string, name: string) => cmd.createEntity(w, { type_id, name }).result;
  const place = (entity: string, lon: number, lat: number, t: Instant, arrive: 'travel' | 'jump' = 'travel') =>
    cmd.placeCharacter(w, { spaceId: space, entity, lon, lat, mode: t.day === -Infinity ? { kind: 'correct', t } : { kind: 'change', t }, arrive });
  const land = make('polity', 'Ardenne');
  cmd.paintTerritory(w, engine, { spaceId: space, layerId: layer, ring: ring([[15, 0], [25, 0], [25, 10], [15, 10]]), value: land, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } });
  const city = make('settlement', 'Brann');
  place(city, 10, 10, NEG_INF);
  cmd.renameFrom(w, { entity: city, name: 'New Brann', mode: { kind: 'change', t: Y(1950) } });
  const [ada, bo, cy] = ['Ada', 'Bo', 'Cy'].map((n) => make('character', n));
  return { w, space, engine, place, ids: { land, city, ada, bo, cy } };
}

test('a character\'s stays: waiting at a place, the moment it arrives where it travels on, leaving the map', () => {
  const s = world();
  const { ada, city, land } = s.ids;
  s.place(ada, 10.1, 10, Y(1900), 'jump'); // by the city (11 km)
  s.place(ada, 10.2, 10.1, Y(1902)); // still there
  s.place(ada, 20, 5, Y(1910), 'jump'); // appears in Ardenne, waits
  s.place(ada, 40, -5, Y(1920)); // travels on to open land...
  s.place(ada, 41, -5, Y(1930)); // ...and on (more than 50 km)
  cmd.characterLeaves(s.w, { spaceId: s.space, entity: ada, mode: { kind: 'change', t: Y(1935) } });
  const [j] = characterJourneys(s.w, s.engine);
  assert.equal(j.entity, ada);
  assert.deepEqual(j.stays.map((x) => [x.from, x.to, x.place.kind, x.place.id, x.place.name]), [
    [Y(1900), Y(1910), 'city', city, 'Brann'], // two placements by the city, then it waits until it appears elsewhere
    [Y(1910), Y(1910), 'land', land, 'Ardenne'], // the moment it appears: it travels on toward its next place at once
    [Y(1920), Y(1920), 'point', null, degrees(40, -5)], // the moment it arrives, travelling on at once
    [Y(1930), Y(1935), 'point', null, degrees(41, -5)], // its last place, until it leaves
  ]);
  assert.equal(degrees(-5.8, 35.77), '5.8° W, 35.8° N');
});

test('places are named as at the date; characters at one place at one time meet; three at once gather', () => {
  const s = world();
  const { ada, bo, cy, city } = s.ids;
  s.place(ada, 10, 10.2, Y(1960), 'jump'); // waits at New Brann from 1960...
  s.place(ada, 30, 30, Y(1970), 'jump'); // ...until 1970
  s.place(bo, 0, 0, Y(1950));
  s.place(bo, 10.1, 9.9, Y(1965)); // arrives at New Brann in 1965 and travels on
  s.place(bo, 0, 0, Y(1966));
  s.place(cy, 10, 10, Y(1965), 'jump'); // there in 1965 too, for a year
  s.place(cy, 50, 50, Y(1966), 'jump');
  const js = characterJourneys(s.w, s.engine);
  assert.deepEqual(js.map((j) => j.entity), [ada, bo, cy], 'in the order they were made');
  assert.equal(js[0].stays[0].place.name, 'New Brann', 'the city as it was called then');
  const m = journeyMeetings(s.w, js);
  assert.deepEqual(m.map((x) => [x.place.id, x.place.name, x.from, x.to, x.who]), [
    [city, 'New Brann', Y(1965), Y(1966), [ada, bo, cy]],
  ]);
  // Apart in time, no meeting; a nearness of their own.
  s.place(cy, 10, 10, Y(1971), 'jump');
  s.place(cy, 30.3, 30, Y(1980), 'jump'); // 29 km from where Ada waits for good
  const later = journeyMeetings(s.w, characterJourneys(s.w, s.engine));
  assert.deepEqual(later.map((x) => [x.place.kind, x.from, x.to, x.who]), [
    ['city', Y(1965), Y(1966), [ada, bo, cy]], // Cy back at New Brann from 1971 meets nobody: Ada left in 1970
    ['point', Y(1980), null, [ada, cy]], // no city near: two places 29 km apart are one place
  ]);
  assert.deepEqual(journeyMeetings(s.w, characterJourneys(s.w, s.engine, { nearKm: 10 }), { nearKm: 10 }).filter((x) => x.place.kind === 'point'), [], 'nearer than 29 km asked');
});
