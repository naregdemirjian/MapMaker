// (Step 5b) The solar systems of the sheet, as a user makes them on a "Custom solar system" map: its stars, and a planet
// with "Make its map too" ticked. `seed`: the lot its planet is made by (the app draws one; here it is held, so that
// the same planet comes again). `relief`: its land made in detail (at 5 km) once, for the close views.
const star = (name, cls, orbit) => ({ kind: 'star', name, cls, orbit }), planet = (name, au, radius, orbit) => ({ kind: 'planet', name, au, radius, orbit });
export default {
  // A white star, a red giant beyond the planet's orbit: as bright as each other from there. A world with seas and clouds.
  home: { stars: [star('Vesh', 'F'), star('Ember', 'giant', { dist: 15, start: 0 })], planet: planet('Home', 2.7, 6371, { start: 120 }), seed: 0.37, relief: true },
  // The same with a third, a blue-white one nearer in.
  three: { stars: [star('Vesh', 'F'), star('Ember', 'giant', { dist: 15, start: 0 }), star('Lune', 'A', { dist: 7, start: 30 })], planet: planet('Trine', 2.7, 6371, { start: 120 }), seed: 0.61 },
  // A red giant in the middle, a white star round it, a planet close outside: a fifth of the picture and more is star.
  giant: { stars: [star('Ember', 'giant'), star('Lune', 'A', { dist: 0.45, start: 0 })], planet: planet('Cinder', 1.15, 6371, { start: 200 }), seed: 0.22 },
  // A planet right beside an orange dwarf, a white star close beyond it: hot ground between two suns.
  forge: { stars: [star('Amber', 'K'), star('Lune', 'A', { dist: 0.25, start: 0 })], planet: planet('Forge', 0.022, 6371, { start: 90 }), seed: 0.83 },
};
