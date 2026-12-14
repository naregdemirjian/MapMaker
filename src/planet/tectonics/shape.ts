// The continents' large shapes (D298): settings of the plate history set against the Earth's levels as a foundation
// would hold them (docs/research/planet-realism/scripts/stage2/continents.ts, whose bench tries others:
// SHAPE='name=value,…'). For the second calculation's worlds with water; with `GRADE` (erode.ts).
export const SHAPE = {
  /** Rivers' grade: how fast the slope a river neither cuts nor fills at falls with the water it carries. */
  fall: 0.45,
  /**
   * Drier inland: how far from the sea the water that runs off falls to about a third (km), and the least it falls
   * to. (D301: 800 km, not 400: set when continents were small; on the larger continents of D301 the land far from
   * the sea was a desert that no river left and no rain wore down, two fifths of the land draining to no sea.) (The rain falls off about half as fast on the Earth; what runs off falls faster than the rain, since a place
   * with half the rain sends far less than half as much to its rivers.) High ground wrings out what the air still
   * holds: by `highKm` (km above the sea) it would get as much as the coast. (D301: 16, not 2. At 2 every range
   * far inland was as wet as a coast and was worn away within a few tens of million years, so a planet kept its
   * high ground only by crushing a fifth of its surface in collisions, which is what broke its continents up; high
   * ground far from the sea is dry on the Earth: Tibet, the Altiplano.)
   */
  inlandKm: 800, inlandLeast: 0.02, highKm: 16,
  /**
   * Thick crust spreads: a continent's crust thicker than `flowKm` (it then stands 2 km high) flows sideways into
   * the thinner crust beside it, most of what it can in `flowMyr` million years (step.ts `flowCrust`).
   */
  flowKm: 45, flowMyr: 5,
};

/**
 * (D301) How welded continents part, and what goes with it, for the second calculation's worlds with water (`weldOf`).
 * Set on 64 planets against the Earth's land masses, plates, sea floor and levels
 * (docs/research/planet-realism/scripts/phase1, whose bench tries others: WELD='name=value,…').
 *  - `area` (of the sphere), `age` (Myr), `chance`: a welded group that has grown so large or held so long parts with
 *    this chance at a reconsideration.
 *  - `fresh`: it parts as one plate would, in two, along one fresh line that cuts through whichever of its plates it
 *    crosses (old welds have healed), the two parts still welded within; 0: every weld opens at once and each old
 *    part moves off alone (the law before). The line: of `tries` drawn through the middle of the group's continents
 *    the most even, then moved off the middle until the smaller part holds a share of the continents drawn between
 *    `least` and a half (parts are seldom even: Laurasia and Gondwana were not).
 *  - `margins`: subduction may begin at the passive margin of a plate welded to others too, at this share of the
 *    chance a plate that leads its group has (0: only there). Without it the oceans of a world whose continents
 *    stay together grow twice as old as the Earth's.
 *  - `front`: the area a collision consumes before the continents weld (of the sphere).
 *  - `stretch`: a continent parting stretches into the gap while its edge is thicker than this (km; step.ts newCrust).
 *  - `replate` (phase 3, D306): a welded group covering more than this share of the sphere that holds two or more
 *    separate continents (each over `blockLeast` of the sphere) parts into one plate for each continent, with the
 *    ocean floor nearest it (reorganise.ts partByContinents). Before, all the continents and most of the ocean floor
 *    came to move as one plate, three quarters of the planet (the Earth's greatest is a fifth). 0: never.
 *  - `wide` (D317): whether two plates close or part at a cell is judged by the boundary's direction over this many
 *    rings of cells around it (0: from the cell's own neighbours, as before). On the mesh a plate's edge is jagged,
 *    and its teeth point every way: plates sliding past each other seemed to close at one tooth and part at the
 *    next, making and consuming floor all along every sliding boundary.
 *  - `polar` (D319): a trench at sea is one-sided: of two plates of sea floor, the one already going down goes on
 *    going down, until no floor has gone down between them for this many million years (0: the more buoyant floor
 *    on top cell by cell, as before, both plates going down by turns). With it `chance` is 0.6 (0.3 since D301):
 *    plates no longer eaten from both sides live longer and carry their continents together more often.
 *  - `slab`, `marginChance` (D320): where subduction begins at a continent's old margin (`reorganise.ts
 *    beginAtMargin`), with `slab` the floor going down is one great plate with the plates of sea floor welded behind
 *    it, moving at its continent and keeping that motion; and it begins with this chance at each reconsideration for
 *    a plate with an old margin (1; 0.5 before). The sea floor is then as old as the Earth's (64 Myr; 94 with
 *    D319's one-sided trenches and the rule before).
 *  - `arcSea`, `arcLand`, `arcSink` (D321): an arc is fed at every cell where sea floor really goes down under its
 *    plate, every step (0: only in the steps that consume a cell there, as before: an eighth of the time), at this
 *    share of the law's 4 m of crust for each km closed: the whole of it on sea floor and arcs, 0.15 on continents
 *    (what they got before). Arc crust thinner than `arcSink` km goes down with its plate like the floor around it
 *    (before, any arc stayed up and was scraped onto a margin: fed at the law's rate the crust then grew from 35 to
 *    42 % of the planet and thick floor choked the trenches).
 */
export interface Weld { area: number; age: number; chance: number; fresh: number; tries: number; least: number; margins: number; front: number; stretch: number; replate: number; blockLeast: number; wide: number; polar: number; slab: number; marginChance: number; arcLand: number; arcSea: number; arcSink: number }
export const WELD: Weld = { area: 0.25, age: 200, chance: 0.6, fresh: 1, tries: 8, least: 0.15, margins: 0.8, front: 0.005, stretch: 30, replate: 0.3, blockLeast: 0.002, wide: 3, polar: 30, slab: 1, marginChance: 1, arcLand: 0.15, arcSea: 1, arcSink: 20 };
/** The laws before (D153, D154, D170): the first calculation's worlds and worlds with no water keep them. */
const WELD_BEFORE: Weld = { area: 0.25, age: 200, chance: 0.5, fresh: 0, tries: 8, least: 0.15, margins: 0, front: 0.003, stretch: 24, replate: 0, blockLeast: 0.002, wide: 0, polar: 0, slab: 0, marginChance: 0.5, arcLand: 0, arcSea: 0, arcSink: 0 };
/** The laws of welding and parting a history runs by. */
export const weldOf = (params: { seaDepthKm?: number }): Weld => ((params.seaDepthKm ?? 0) > 0 ? WELD : WELD_BEFORE);
