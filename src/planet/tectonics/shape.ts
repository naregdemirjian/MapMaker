// The continents' large shapes (D298): settings of the plate history set against the Earth's levels as a foundation
// would hold them (docs/research/planet-realism/scripts/stage2/continents.ts, whose bench tries others:
// SHAPE='name=value,…'). For the second calculation's worlds with water; with `GRADE` (erode.ts).
export const SHAPE = {
  /** Rivers' grade: how fast the slope a river neither cuts nor fills at falls with the water it carries. */
  fall: 0.45,
  /**
   * Drier inland: how far from the sea the water that runs off falls to about a third (km), and the least it falls
   * to. (The rain falls off about half as fast on the Earth; what runs off falls faster than the rain, since a place
   * with half the rain sends far less than half as much to its rivers.) High ground wrings out what the air still
   * holds: by `highKm` (km above the sea) it gets as much as the coast.
   */
  inlandKm: 400, inlandLeast: 0.02, highKm: 2,
  /**
   * Thick crust spreads: a continent's crust thicker than `flowKm` (it then stands 2 km high) flows sideways into
   * the thinner crust beside it, most of what it can in `flowMyr` million years (step.ts `flowCrust`).
   */
  flowKm: 45, flowMyr: 5,
};

/**
 * How welded continents break (the foundation plan's phase 1; reorganise.ts, step.ts). `area` (of the sphere), `age` (Myr) and `chance`: a
 * welded group that has grown so large or held so long breaks with this chance at a reconsideration. `inTwo`: it
 * breaks along one line into two parts, each still welded within (as Pangaea parted into Laurasia and Gondwana, and
 * those again later), in place of every weld at once; the line is the most even of `tries` drawn through its middle.
 * `restart`: the two parts' welds count as made anew, so a part breaks again only once it is large or old in turn.
 * `least`: the smaller part's share of the group's continents below which no line is taken; then, with `rift`, the
 * plate that carries most of them rifts across them if they are large, and otherwise the group stays whole.
 * `cascade`: a group larger than this share of the sphere parts at every reconsideration, and its parts again while
 * they are larger (0: not). `forget`: how much of a collision that has not yet made a weld is remembered from one
 * reconsideration to the next (1: all). `arcs`: whether an island arc run into a continent counts towards a weld
 * as a continent does (step.ts). `most`: two groups weld only if together they cover no more than this share of
 * the sphere. `front`: the area a collision must consume before it welds (of the sphere; India's front, D154).
 * `inTwo` 2: the line is a fresh one that cuts through the group's plates (the old welds have healed). `margins`:
 * subduction may begin at the passive margin of a plate welded to others too, not only of one that leads its group
 * (times this, the chance of it at a reconsideration).
 * `even` 0: the fresh line is moved off the middle so that the parts are uneven (the smaller between `least` and half).
 * `andes`: how much faster a continent's crust thickens over a slab than an ocean's does (step.ts growArcs).
 * `stretch`: a continent parting stretches into the gap while its edge is thicker than this (km; step.ts newCrust).
 */
export const WELD = { area: 0.25, age: 200, chance: 0.5, inTwo: 0, tries: 8, restart: 1, least: 0.08, rift: 1, cascade: 0, forget: 1, arcs: 1, most: 1, front: 0.003, stretch: 24, margins: 0, even: 1, andes: 1 };
