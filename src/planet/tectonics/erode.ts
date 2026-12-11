// The landscape on the moving crust (Stage 14.4, D155): every 5 million years of a history, rivers, creep and
// sediment (surface/erosion.ts) act on the world's surface, and what they do goes back into the plates' crust:
// rock removed thins the crust (sediment first), which then rises isostatically, so mountains wear down slowly
// while their roots come up; sediment laid down rests on the crust where it settled (on a sinking plate it goes
// down at the trench, a share scraped off). Mountains and the valleys cut into them grow together.
import { landscapeStep, zonalRain, EARTH_K } from '../surface/erosion.ts';
import { heights } from './step.ts';
import type { TectonicState } from './state.ts';
import { SHAPE } from './shape.ts';

/** Rivers cut bedrock only where steeper than this (about the regional slope of old cratons). */
export let SLOPE_THRESHOLD = 0.001;
export const setSlopeThreshold = (v: number) => { SLOPE_THRESHOLD = v; };

/**
 * (D295, D298) Where the land is worn towards the sea an amount of water makes over it (`seaDepthKm`: the second
 * calculation's worlds with water), set against the Earth's levels as a foundation would hold them (planets by
 * the eight; docs/research/planet-realism/scripts/stage2/continents.ts):
 *  - `threshold`: the grade of a river that drains 50,000 km² or less (0.75 m a km; greater rivers gentler,
 *    `SHAPE.fall`; 0.9 m a km before D306, whose larger continents stood 60 m too high with it): rivers cut down to
 *    their grade and build plains up to it (surface/erosion.ts). Before D298 one
 *    limit for every river (0.55 m a km, D295), with plains built up towards 1.5 m a km wherever gentler.
 *  - `shelfKm`, `lift`: what rivers bring fills the sea's floor to this depth where it arrives and goes on from there
 *    (surface/erosion.ts), the floor rising 0.3 km for each km laid (as heights take sediment, step.ts). A cell of
 *    the foundation at a continent's edge holds shelf and slope together, so its floor is filled to 500 m under the
 *    sea, not to a shelf's 100 m (D295): filled to 100 m, the edges stood dry whenever the sea fell (it swings by
 *    100 m and more through a history), the coast lay at the ocean's crust and the sea beside land was 1,080 m deep
 *    at the median (the Earth's 616 m); filled to 500 m, 560 to 610 m.
 *  - `topKm` (D350): what rivers lay in a sea in one step raises no floor higher than this above the sea's level;
 *    what is over is carried on to the open sea (surface/erosion.ts). A sea shut in by land, or a mouth with no
 *    room near it, kept all a great river brought: 50 km of sediment on one cell of sea floor, standing 8 to 10 km
 *    high as land (one planet in sixteen had such a cell). Not lower than 2 km: filled no higher than the sea's
 *    level, or 200 m over it, the land stood 40 to 50 m lower at the median and its middle heights were missed
 *    (much low land is built this way). 50 or more: no limit, as before.
 */
export const GRADE = { threshold: 0.00075, shelfKm: 0.5, lift: 0.3, topKm: 2 };

/**
 * (D298) How much of the water that would run off at the coast runs off a place `km` from the sea (over land) and
 * `heightKm` above it: less the further the air has come over land, never under `SHAPE.inlandLeast`; high ground
 * wrings out what the air still holds (mountains far inland are wetter than the plains round them), all of it by
 * `SHAPE.highKm`.
 */
export function inlandWater(km: number, heightKm: number): number {
  const far = Math.max(SHAPE.inlandLeast, Math.exp(-Math.max(0, km) / SHAPE.inlandKm));
  const up = SHAPE.highKm > 0 ? Math.min(1, Math.max(0, heightKm) / SHAPE.highKm) : 0;
  return far + (1 - far) * up;
}

export function erodeCrust(state: TectonicState, dt: number) {
  const { mesh, plates, owner, ref, params } = state;
  const n = mesh.n, R = params.radiusKm;
  // Rain where the moment's climate puts it (D159), or belts by latitude without a climate.
  let rain: Float64Array;
  if (state.paleo) rain = state.paleo.rain;
  else {
    rain = new Float64Array(n);
    let mean = 0;
    for (let c = 0; c < n; c++) {
      rain[c] = zonalRain((mesh.lat[c] * 180) / Math.PI, params.hadleyDeg ?? 30);
      mean += rain[c] * mesh.area[c];
    }
    mean /= 4 * Math.PI;
    for (let c = 0; c < n; c++) rain[c] /= mean;
  }
  const graded = (params.seaDepthKm ?? 0) > 0;
  if (graded && SHAPE.inlandKm > 0) {
    // (D298) Drier inland: less water runs off the further the air has come over land, so the rivers of a
    // continent's middle are small, run steeper and wear it slowly, and those of its edges are great and gentle.
    const cellKm = Math.sqrt((4 * Math.PI) / n) * R, hop = new Int32Array(n).fill(-1);
    let front: number[] = [];
    for (let c = 0; c < n; c++) if (state.height[c] < state.seaLevel) { hop[c] = 0; front.push(c); }
    for (let k = 1; front.length; k++) {
      const next: number[] = [];
      for (const c of front) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const o = mesh.nbr[e]; if (hop[o] < 0) { hop[o] = k; next.push(o); } }
      front = next;
    }
    const dry = new Float64Array(n);
    for (let c = 0; c < n; c++) dry[c] = rain[c] * inlandWater(Math.max(0, hop[c] - 1) * cellKm, state.height[c] - state.seaLevel);
    rain = dry;
  }
  // Creep at the scale of a cell: relief a cell across relaxes in a few hundred million years by creep alone.
  const spacing = Math.sqrt((4 * Math.PI) / n) * R;
  const res = landscapeStep(mesh, state.height, {
    dt, K: EARTH_K * (params.erodibility ?? 1), m: 0.5, kappa: (spacing * spacing) / 400, beta: 0.15, radiusKm: R, threshold: graded ? GRADE.threshold : SLOPE_THRESHOLD, ...(graded && SHAPE.fall > 0 ? { grade: SHAPE.fall } : {}),
    seaLevel: state.seaLevel, rain,
    ...(graded && GRADE.shelfKm > 0 ? { shelf: { depth: GRADE.shelfKm, lift: GRADE.lift, ...(GRADE.topKm < 50 ? { top: GRADE.topKm } : {}) } } : {}),
  });
  for (let c = 0; c < n; c++) {
    const p = plates[owner[c]], r = ref[c];
    if (!p || r < 0 || !p.member[r]) continue;
    const removed = res.incision[c] - res.creep[c];
    if (removed > 0) {
      const s = Math.min(p.sediment[r], removed);
      p.sediment[r] -= s;
      p.thickness[r] = Math.max(3, p.thickness[r] - (removed - s));
    } else p.thickness[r] -= removed;
    p.sediment[r] += res.deposit[c];
  }
  state.totals.eroded += res.eroded;
  state.totals.deposited += res.deposited;
  state.discharge = Float32Array.from(res.discharge);
  heights(state);
}
