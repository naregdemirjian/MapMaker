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
  // Two suns, a planet, and a near moon that throws two shadows on it.
  twins: { home: 'Duo', stars: [star('Lume', 'F'), star('Ember', 'giant', { dist: 11, start: 0 })], bodies: [
    planet('Duo', 2.2, 6371, { map: true, seed: 0.22, orbit: { start: 120 } }),
    moon('Pebble', 'Duo', 70000, 1400, { color: '#d8d4cc' }),
  ] },
};
