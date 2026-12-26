// (Step 6b) The kit's project, made in the app by its own commands (bundled by app.mjs, given to the page as window.__kit):
// solar systems of a user's own to fly through. Seeds are held, so that the same worlds come again.
import { createPlanet, createSimPlanet, createSpaceMap, createStarMap, createWorld, holdStars, insertEntity, run as command, setLane } from '../../../../../../../src/domain/commands.ts';
import { addOwnBody, definitionForBody, ownSystemOn, type NewBody } from '../../../../../../../src/domain/own-system.ts';
import { linkMap } from '../../../../../../../src/domain/links.ts';
import { planetParamsOf, type PlanetPreset } from '../../../../../../../src/terrain/planet.ts';
import { AU_KM } from '../../../../../../../src/space/solar.ts';
import { spaceScene } from '../../../../../../../src/space/scene.ts';
import { galaxyCached } from '../../../../../../../src/space/galaxy.ts';
import { armPoint } from '../../../../../../../src/space/legacy/galaxy-v1.ts';
import { spaceSettingsOf } from '../../../../../../../src/world-model/world-settings.ts';
import { newMilkyWay } from '../../../../../../../src/space/galaxy6-view-on.ts';
import { instant, NEG_INF } from '../../../../../../../src/core-time/index.ts';

/** (Step 7) The star the system `real` is at: Tau Ceti, by its number on the map of the stars around the Sun. */
const REAL_STAR = 8087;

type Store = { execute: (fn: (w: never, e: never) => unknown) => unknown; world: { get: (t: string, id: string) => never; all: (t: string) => Array<{ id: string; name: string }> }; openMap: (id: string) => void };
interface Made { map: string; bodies: Record<string, number>; maps: Record<string, string> }

export function make(s: Store, which: string): Made {
  const run = <T,>(f: (w: never) => unknown): T => s.execute((w) => f(w)) as T;
  const system = (name: string): string => run((w) => createSpaceMap(w, name, 'solar', undefined, undefined, true));
  const map = system({ asta: 'The Asta system', twins: 'Two suns', empty: 'Nothing yet', dark: 'Without a star', alone: 'Only a star', crowd: 'Many worlds', chain: 'The Asta system', real: 'At a real star', earths: 'My own system', home: 'A spare system' }[which] ?? which), bodies: Record<string, number> = {}, maps: Record<string, string> = {};
  const body = (b: NewBody): number => (bodies[b.name] = run<{ id: number }>((w) => addOwnBody(w, map, b)).id);
  const link = (id: number, name: string, m: string) => { maps[name] = m; run((w) => linkMap(w, { spaceId: m, on: map, link: { kind: 'body', body: id, name } })); };
  /** A quick planet (the generator's) as a body's map. */
  const quick = (id: number, name: string, km: number, preset: PlanetPreset, seed: number) => link(id, name, run((w) => createPlanet(w, name, km, planetParamsOf({ preset, seed })!)));
  /** A simulated planet, as "Make its map too" makes one, but for its seed. */
  const simulated = (id: number, name: string, seed: number, change: (d: ReturnType<typeof definitionForBody>) => ReturnType<typeof definitionForBody> = (d) => d) => {
    const sys = ownSystemOn(s.world.get('map_space', map))!;
    link(id, name, run((w) => createSimPlanet(w, name, change(definitionForBody(sys, sys.bodies.find((b) => b.id === id)!, seed)))));
  };
  if (which === 'asta') {
    // (Step 6a's system: a star, two planets and a moon with quick planets as their maps, a gas giant and a small moon without; and a simulated planet, and one so near its star that its ground glows.)
    body({ kind: 'star', name: 'Asta', star: 'G' });
    const a = body({ kind: 'planet', name: 'Tirra', orbit: { au: 1, start: 100 }, radiusKm: 6371, color: '#4f86c6' }); quick(a, 'Tirra', 6371, 'earthlike', 7);
    body({ kind: 'moon', name: 'Pim', around: a, orbit: { au: 260000 / AU_KM, start: 60, tilt: 4 }, radiusKm: 1100, color: '#b9b2a6' });
    const b = body({ kind: 'planet', name: 'Kesh', orbit: { au: 1.55, start: 168, tilt: 1.5, e: 0.05 }, radiusKm: 5200, color: '#c98a4b' }); quick(b, 'Kesh', 5200, 'desert', 11);
    const g = body({ kind: 'planet', name: 'Oro', orbit: { au: 3.4, start: 290, tilt: 1, e: 0.03 }, radiusKm: 64000, color: '#d9b27c' });
    const m = body({ kind: 'moon', name: 'Nive', around: g, orbit: { au: 900000 / AU_KM, start: 210, tilt: 3 }, radiusKm: 2600, color: '#cfe0ea' }); quick(m, 'Nive', 2600, 'ice', 5);
    const c = body({ kind: 'planet', name: 'Cinder', orbit: { au: 0.02, start: 20 }, radiusKm: 5800, color: '#8a5a4a' }); simulated(c, 'Cinder', 3);
    const d = body({ kind: 'planet', name: 'Vael', orbit: { au: 1.15, start: 250, tilt: 2 }, radiusKm: 6900, color: '#5f9a8a' }); simulated(d, 'Vael', 21);
  } else if (which === 'twins') {
    body({ kind: 'star', name: 'Lume', star: 'G' });
    body({ kind: 'star', name: 'Ember', star: 'K', orbit: { au: 0.18, start: 0 } });
    const d = body({ kind: 'planet', name: 'Duo', orbit: { au: 1.3, start: 60 }, radiusKm: 6100, color: '#5a8fc0' }); quick(d, 'Duo', 6100, 'earthlike', 9);
    body({ kind: 'moon', name: 'Pebble', around: d, orbit: { au: 90000 / AU_KM, start: 200 }, radiusKm: 1300, color: '#d8d4cc' });
    const e = body({ kind: 'planet', name: 'Rust', orbit: { au: 2.1, start: 130 }, radiusKm: 4300, color: '#b5643c' }); quick(e, 'Rust', 4300, 'desert', 4);
  } else if (which === 'dark') {
    const a = body({ kind: 'planet', name: 'Lone', orbit: { au: 1, start: 10 }, radiusKm: 6000, color: '#7fa0c0' });
    body({ kind: 'moon', name: 'Mote', around: a, orbit: { au: 200000 / AU_KM, start: 100 }, radiusKm: 900, color: '#c0b8a8' });
    body({ kind: 'planet', name: 'Far', orbit: { au: 2, start: 100 }, radiusKm: 30000, color: '#b0a078' });
  } else if (which === 'alone') body({ kind: 'star', name: 'Solo', star: 'M' });
  else if (which === 'crowd') {
    // (Ten quick worlds, for the card's memory.)
    body({ kind: 'star', name: 'Hub', star: 'F' });
    const kinds: PlanetPreset[] = ['earthlike', 'desert', 'ice', 'volcanic'];
    for (let i = 0; i < 10; i++) { const id = body({ kind: 'planet', name: `World ${i + 1}`, orbit: { au: 0.6 + 0.35 * i, start: (77 * i) % 360 }, radiusKm: 4000 + 350 * i, color: ['#4f86c6', '#c98a4b', '#cfe0ea', '#5a8fc0'][i % 4] }); quick(id, `World ${i + 1}`, 4000 + 350 * i, kinds[i % 4], 30 + i); }
  }
  else if (which === 'chain') {
    // (Step 7) Step 6b's system without its slow planets, linked on as a user would: its star is one of a star map of one's
    // own, with two countries and their lanes; that star map is a star system in the arm of a galaxy of one's own. And three
    // small systems linked straight to star systems of the same galaxy: by its middle, in an arm, at its edge.
    body({ kind: 'star', name: 'Asta', star: 'G' });
    const a = body({ kind: 'planet', name: 'Tirra', orbit: { au: 1, start: 100 }, radiusKm: 6371, color: '#4f86c6' }); quick(a, 'Tirra', 6371, 'earthlike', 7);
    body({ kind: 'moon', name: 'Pim', around: a, orbit: { au: 260000 / AU_KM, start: 60, tilt: 4 }, radiusKm: 1100, color: '#b9b2a6' });
    const b = body({ kind: 'planet', name: 'Kesh', orbit: { au: 1.55, start: 168, tilt: 1.5, e: 0.05 }, radiusKm: 5200, color: '#c98a4b' }); quick(b, 'Kesh', 5200, 'desert', 11);
    const g = body({ kind: 'planet', name: 'Oro', orbit: { au: 3.4, start: 290, tilt: 1, e: 0.03 }, radiusKm: 64000, color: '#d9b27c' });
    const m = body({ kind: 'moon', name: 'Nive', around: g, orbit: { au: 900000 / AU_KM, start: 210, tilt: 3 }, radiusKm: 2600, color: '#cfe0ea' }); quick(m, 'Nive', 2600, 'ice', 5);
    const T = instant(0, 0), sceneOf = (id: string) => spaceScene(spaceSettingsOf(s.world.get('map_space', id)), T), nearest = (stars: ReadonlyArray<{ id: number; name: string; x: number; y: number; z: number }>, p: number[]) => [...stars].sort((q, r) => Math.hypot(q.x - p[0], q.y - p[1], q.z - p[2]) - Math.hypot(r.x - p[0], r.y - p[1], r.z - p[2]))[0];
    const near = maps['The Near Stars'] = run<string>((w) => createSpaceMap(w, 'The Near Stars', 'invented', { seed: 3, count: 300, radiusLy: 50, shape: 'sphere' }));
    const far = maps.Vesper = run<string>((w) => createSpaceMap(w, 'Vesper', 'galaxy', undefined, { seed: 7, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true, kind: 'invented' }));
    const stars = sceneOf(near).cat!.stars, home = nearest(stars.filter((x) => /^[GK]/.test(x.spect)), [13, -9, 5]);
    run((w) => linkMap(w, { spaceId: map, on: near, link: { kind: 'star', body: home.id, name: home.name } }));
    const country = (name: string, color: string, at: number[], n: number) => {
      const e = run<string>((w) => command(w, `Add ${name}`, (tx) => insertEntity(tx, { type_id: 'polity', name, color })));
      const mine = [...stars].sort((q, r) => Math.hypot(q.x - at[0], q.y - at[1], q.z - at[2]) - Math.hypot(r.x - at[0], r.y - at[1], r.z - at[2])).slice(0, n);
      run((w) => holdStars(w, { spaceId: near, stars: mine.map((x) => x.id), entity: e, mode: { kind: 'correct', t: NEG_INF } }));
      for (const x of mine.slice(1, 6)) run((w) => setLane(w, { spaceId: near, a: mine[0].id, b: x.id, on: true, entity: e, mode: { kind: 'correct', t: NEG_INF } }));
    };
    country('Astan League', '#5aa7d6', [home.x, home.y, home.z], 26); country('Orrin Crown', '#d2744a', [home.x - 26, home.y + 16, home.z - 4], 22);
    const gal = galaxyCached(spaceSettingsOf(s.world.get('map_space', far))!.galaxy!), systems = gal.cat.stars.filter((x) => x.minor), r = (x: { x: number; y: number }) => Math.hypot(x.x, x.y), R = 50000;
    const line = gal.model.arms.flatMap((arm) => Array.from({ length: 400 }, (_, i) => armPoint(arm, arm.from + ((arm.to - arm.from) * i) / 399)));
    const off = (x: { x: number; y: number }) => Math.min(...line.map((p) => Math.hypot(p[0] - x.x, p[1] - x.y)));
    const by = (from: number, to: number) => systems.filter((x) => r(x) > from * R && r(x) < to * R).sort((p, q) => off(p) - off(q));
    const arm = by(0.42, 0.6), mid = [...systems].sort((p, q) => r(p) - r(q))[0], edge = [...systems].sort((p, q) => r(q) - r(p))[0];
    run((w) => linkMap(w, { spaceId: near, on: far, link: { kind: 'system', body: arm[0].id, name: arm[0].name } }));
    for (const [name, world, at] of [['By the middle', 'Mida', mid], ['In an arm', 'Arma', arm[1]], ['At the edge', 'Edda', edge]] as const) {
      const sys = maps[name] = system(name), star = run<{ id: number }>((w) => addOwnBody(w, sys, { kind: 'star', name: `${world}s Sun`, star: 'G' })).id, id = run<{ id: number }>((w) => addOwnBody(w, sys, { kind: 'planet', name: world, orbit: { au: 1, start: 100 }, radiusKm: 6371, color: '#4f86c6' })).id;
      bodies[world] = id; bodies[`${world}s Sun`] = star;
      const p = maps[world] = run<string>((w) => createPlanet(w, world, 6371, planetParamsOf({ preset: 'earthlike', seed: 7 })!));
      run((w) => linkMap(w, { spaceId: p, on: sys, link: { kind: 'body', body: id, name: world } }));
      run((w) => linkMap(w, { spaceId: sys, on: far, link: { kind: 'system', body: at.id, name: at.name } }));
    }
  }
  else if (which === 'real') {
    // (Step 7) A system at a real star, 12 light-years from the Sun, on the map of the stars around the Sun, which is linked to
    // the Milky Way; one on a flat star map with borders, and one that stands in a galaxy at a place of its own.
    const one = (name: string, world: string): string => {
      const sys = name === 'At a real star' ? map : (maps[name] = system(name));
      run((w) => addOwnBody(w, sys, { kind: 'star', name: `${world}s Sun`, star: 'G' }));
      const id = run<{ id: number }>((w) => addOwnBody(w, sys, { kind: 'planet', name: world, orbit: { au: 0.8, start: 40 }, radiusKm: 6371, color: '#4f86c6' })).id, p = maps[world] = run<string>((w) => createPlanet(w, world, 6371, planetParamsOf({ preset: 'earthlike', seed: 12 })!));
      bodies[world] = id; run((w) => linkMap(w, { spaceId: p, on: sys, link: { kind: 'body', body: id, name: world } }));
      return sys;
    };
    const around = maps['The stars around the Sun'] = run<string>((w) => createSpaceMap(w, 'The stars around the Sun', 'nearby')), milky = maps['The Milky Way'] = run<string>((w) => createSpaceMap(w, 'The Milky Way', 'galaxy', undefined, { seed: 1, systems: 600, kind: 'milkyway', ...newMilkyWay() } as never));
    run((w) => linkMap(w, { spaceId: one('At a real star', 'Ceta'), on: around, link: { kind: 'star', body: REAL_STAR, name: 'τ Cet' } }));
    run((w) => linkMap(w, { spaceId: around, on: milky, link: { kind: 'system', body: 0, name: 'Sun' } }));
    const chart = maps['The chart'] = run<string>((w) => createStarMap(w, 'The chart', { radiusLy: 60, stars: Array.from({ length: 40 }, (_, i) => ({ name: `S${i + 1}`, x: 45 * Math.cos(i * 2.4) * Math.sqrt(i / 40), y: 45 * Math.sin(i * 2.4) * Math.sqrt(i / 40), spect: 'G2V', mag: 5 }) as never) }));
    run((w) => linkMap(w, { spaceId: one('On a chart', 'Carta'), on: chart, link: { kind: 'part' } as never }));
    run((w) => linkMap(w, { spaceId: one('Somewhere', 'Sola'), on: milky, link: { kind: 'part' } as never }));
  }
  else if (which === 'earths') {
    // (Step 7, D1187) A map of the real Earth as a planet of a system of one's own, with a moon and a neighbour that have maps too; and as a planet of two suns.
    const earth = (sys: string, id: number, name: string) => { const m = maps[name] = run<string>((w) => createWorld(w, name, 6371.0088, 'natural-earth')); run((w) => linkMap(w, { spaceId: m, on: sys, link: { kind: 'body', body: id, name } })); };
    body({ kind: 'star', name: 'Sunna', star: 'G' });
    const a = body({ kind: 'planet', name: 'Earth', orbit: { au: 1, start: 100 }, radiusKm: 6371, color: '#4f86c6' }); earth(map, a, 'My Earth');
    const m = body({ kind: 'moon', name: 'Luna', around: a, orbit: { au: 384400 / AU_KM, start: 60, tilt: 5 }, radiusKm: 1737, color: '#b9b2a6' }); quick(m, 'Luna', 1737, 'moon', 3);
    const b = body({ kind: 'planet', name: 'Kesh', orbit: { au: 1.55, start: 168, tilt: 1.5, e: 0.05 }, radiusKm: 5200, color: '#c98a4b' }); quick(b, 'Kesh', 5200, 'desert', 11);
    const two = maps['Two suns'] = system('Two suns'), of = (x: NewBody): number => (bodies[x.name] = run<{ id: number }>((w) => addOwnBody(w, two, x)).id);
    of({ kind: 'star', name: 'Lume', star: 'G' }); of({ kind: 'star', name: 'Ember', star: 'K', orbit: { au: 0.18, start: 0 } });
    earth(two, of({ kind: 'planet', name: 'Gaia', orbit: { au: 1.3, start: 60 }, radiusKm: 6371, color: '#5a8fc0' }), 'An Earth of two suns');
  }
  else if (which === 'home') {
    // (Step 7, D1188) The real Earth's own way out: its map linked to the planets', that to the stars around the Sun, that to the Milky Way.
    const earth = maps['The Earth'] = run<string>((w) => createWorld(w, 'The Earth', 6371.0088, 'natural-earth')), planets = maps['The planets'] = run<string>((w) => createSpaceMap(w, 'The planets', 'solar'));
    const around = maps['The stars around the Sun'] = run<string>((w) => createSpaceMap(w, 'The stars around the Sun', 'nearby')), milky = maps['The Milky Way'] = run<string>((w) => createSpaceMap(w, 'The Milky Way', 'galaxy', undefined, { seed: 1, systems: 600, kind: 'milkyway', ...newMilkyWay() } as never));
    run((w) => linkMap(w, { spaceId: earth, on: planets, link: { kind: 'body', body: 3, name: 'Earth' } }));
    run((w) => linkMap(w, { spaceId: planets, on: around, link: { kind: 'star', body: 0, name: 'Sun' } }));
    run((w) => linkMap(w, { spaceId: around, on: milky, link: { kind: 'system', body: 0, name: 'Sun' } }));
  }
  return { map, bodies, maps };
}
