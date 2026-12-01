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
