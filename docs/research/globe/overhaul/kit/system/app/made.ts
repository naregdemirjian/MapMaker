// (Step 6b) The kit's project, made in the app by its own commands (bundled by app.mjs, given to the page as window.__kit):
// solar systems of a user's own to fly through. Seeds are held, so that the same worlds come again.
import { createPlanet, createSimPlanet, createSpaceMap } from '../../../../../../../src/domain/commands.ts';
import { addOwnBody, definitionForBody, ownSystemOn, type NewBody } from '../../../../../../../src/domain/own-system.ts';
import { linkMap } from '../../../../../../../src/domain/links.ts';
import { planetParamsOf, type PlanetPreset } from '../../../../../../../src/terrain/planet.ts';
import { AU_KM } from '../../../../../../../src/space/solar.ts';

type Store = { execute: (fn: (w: never, e: never) => unknown) => unknown; world: { get: (t: string, id: string) => never; all: (t: string) => Array<{ id: string; name: string }> }; openMap: (id: string) => void };
interface Made { map: string; bodies: Record<string, number>; maps: Record<string, string> }

export function make(s: Store, which: string): Made {
  const run = <T,>(f: (w: never) => unknown): T => s.execute((w) => f(w)) as T;
  const system = (name: string): string => run((w) => createSpaceMap(w, name, 'solar', undefined, undefined, true));
  const map = system({ asta: 'The Asta system', twins: 'Two suns', empty: 'Nothing yet', dark: 'Without a star', alone: 'Only a star', crowd: 'Many worlds' }[which] ?? which), bodies: Record<string, number> = {}, maps: Record<string, string> = {};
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
  return { map, bodies, maps };
}
