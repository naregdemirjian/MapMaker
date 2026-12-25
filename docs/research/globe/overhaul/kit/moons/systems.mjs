// (Step 5c) The solar systems of the sheet, as a user makes them on a "Custom solar system" map. `map`: with "Make its map
// too" ticked; `seed`: the lot its land is made by (the app draws one; here it is held, so that the same comes again).
const star = (name, cls, orbit) => ({ kind: 'star', name, cls, orbit }), planet = (name, au, radius, o = {}) => ({ kind: 'planet', name, au, radius, ...o });
const moon = (name, around, km, radius, o = {}) => ({ kind: 'moon', name, around, radius, ...o, orbit: { dist: km, ...(o.orbit ?? {}) } });
export default {
  // A sun like ours. Home, with a big moon and a small near one; a giant farther out with four moons, one of them (Fern) as large as the Earth.
  vesh: { home: 'Home', stars: [star('Vesh', 'G')], bodies: [
    planet('Home', 1, 6371, { map: true, seed: 0.37, orbit: { start: 0 } }),
    moon('Ashen', 'Home', 100000, 2250, { color: '#d8d4cc', orbit: { tilt: 4, start: 40 } }),
    planet('Pale', 0.72, 6050, { color: '#f4ecdc', orbit: { start: 282, tilt: 2 } }),
    planet('Goram', 1.15, 66000, { color: '#e8c9a0', orbit: { start: 150 } }),
    moon('Fern', 'Goram', 330000, 6371, { map: true, seed: 0.61, color: '#6fa8ff' }),
    moon('Sulfa', 'Goram', 190000, 1900, { color: '#e8dcb0', orbit: { start: 100 } }),
    moon('Grey', 'Goram', 560000, 2500, { color: '#cfc8be', orbit: { start: 160 } }),
    moon('Coal', 'Goram', 900000, 2300, { color: '#a89c8e', orbit: { start: 20 } }),
  ] },
  // As the app offers them: a sun, a planet like the Earth, a moon like ours.
  luna: { home: 'Home', stars: [star('Vesh', 'G')], bodies: [
    planet('Home', 1, 6371, { map: true, seed: 0.37, orbit: { start: 0 } }),
    { kind: 'moon', name: 'Luna', around: 'Home', radius: 1737 },
  ] },
  // The real planets with their own moons.
  solar: { solar: true, home: 'jupiter', stars: [], bodies: [] },
  // Two suns close to each other, a planet round them both, and a near moon that throws two shadows on it.
  pair: { home: 'Duo', stars: [star('Lume', 'G'), star('Ember', 'G', { dist: 0.12, start: 0 })], bodies: [
    planet('Duo', 1.4, 6371, { map: true, seed: 0.37, orbit: { start: 0 } }),
    moon('Pebble', 'Duo', 60000, 1300, { color: '#d8d4cc' }),
  ] },
  // A white sun and a red giant beyond the planet's orbit, and a near moon: one sharp shadow, one soft.
  twins: { home: 'Duo', stars: [star('Lume', 'F'), star('Ember', 'giant', { dist: 11, start: 0 })], bodies: [
    planet('Duo', 2.2, 6371, { map: true, seed: 0.22, orbit: { start: 120 } }),
    moon('Pebble', 'Duo', 70000, 1400, { color: '#d8d4cc' }),
  ] },
};
