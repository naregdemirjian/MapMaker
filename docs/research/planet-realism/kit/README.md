# The measuring bench, rebuilt in one command

A session's scratch folder is lost when the session ends. This kit rebuilds the tools that planet work is measured
with (D294 to D298, `../../../FOUNDATION_PLAN.md`):

```
sh docs/research/planet-realism/kit/setup.sh <scratch folder>
```

About half a minute. Below, `$S` is that scratch folder. Call the shell scripts by their full path.

For the yardstick of the foundation plan's phase 0 (the plain-view sheet, the numbers of shapes, rivers and lakes),
the Earth's mapped rivers, lakes and plates are fetched besides (620 MB downloaded, 31 MB kept, about two minutes):

```
sh docs/research/planet-realism/kit/fetch-earth.sh <scratch folder>
```

## What it makes

| Where | What |
|---|---|
| `$S/s2/` | The bench's scripts (copies of `../scripts/stage2/`) and `earth-src.bin`: the real Earth as a foundation would hold it (heights as means of the 240 km cells, rock, crust, run-off, ice, plate boundaries) |
| `$S/f1/` | The plain view's scripts (copies of `../scripts/foundation/`) |
| `$S/p0/`, `$S/p1/` | The yardstick's scripts and phase 1's bench (copies of `../scripts/phase0/` and `phase1/`; they may as well be run from the repository) |
| `$S/ref/` | (`fetch-earth.sh`) The Earth's rivers of 10 m³/s or more and every river's end (HydroRIVERS), its lakes of 10 km² or more (HydroLAKES), Bird's plates |
| `<folder>/wc/x/` | (`fetch-climate.sh`) The Earth's measured climate: rain and snow and the mean temperature of each month, 10 minutes of arc (WorldClim 2.1; for D339's tools) |
| `<folder>/sst/` | (`fetch-climate.sh`) The sea's measured surface temperature by month at 1 degree (NOAA OISST v2, 1991 to 2020; for `sea-warmth.py`, D340) |
| `$S/out/` | What the yardstick writes: `measure-<name>.json`, `world.json`, `earth-plates.json`, sheets |
| `$S/bp/earth-4096.f32` | The Earth's true heights at 10 km (from the app's own data) |
| `$S/venv/` | Python with numpy, scipy, Pillow: run the `.py` scripts with `$S/venv/bin/python` |
| `e2e/_look.e2e.ts` | Pictures of a new planet in the app (ignored by git) |
| `e2e/_looks.e2e.ts` | A planet made in the app, photographed in three looks at three sizes, and the Earth's map at the same sizes, also from space as photographed (ignored by git; D337, D341). `ONLY=space`, `PLACES='[[lon, lat]]'`, `PORT`: one look at given places, for two versions of the app side by side |

## The tools most used

| Command | What it does | Time |
|---|---|---|
| `SEEDS=1,2,...,16 sh $S/s2/cscore.sh "SHAPE|GRADE" ...` | The foundation of several planets scored against the Earth's, for each setting given (`"|"` for the settings as they are; settings as `key=value,...` of `tectonics/shape.ts` and `GRADE` in `tectonics/erode.ts`). One `SCORE` line each | 1 to 2 min for 8 planets |
| `node ... $S/s2/continents.ts $S/s2/earth-src.bin 1,2,3,4` | The same in full: every mark, each planet and the Earth | |
| `node ... $S/f1/hist.ts $S/s2/earth-src.bin 1,2,3,4` | Plates, blocks of continental crust and land masses through each history | 15 s a planet |
| `sh $S/s2/chain.sh <name> <seed> "<SHAPE>" "<GRADE>"` | One planet through the whole chain: its foundation, its relief at 5 km on the bench, and the blueprint's marks of shape against the true Earth, in `$S/s2/<name>/marks.txt` (ends with `END`); its heights in `$S/s2/<name>/heights.i16` (4,096 × 2,048) | 5 min, four cores |
| `sh $S/s2/run.sh $S/s2/earth-src.bin $S/s2/e-1` | The Earth as test planet through the relief (then `shape.py --truth $S/bp/earth-4096.f32 now=$S/s2/e-1/heights.i16`) | 4 min |
| `$S/venv/bin/python $S/f1/plain.py $S earth <name> ...` | The plain view drawn from heights (`<name>` as made by `chain.sh` or `run.sh`; `e-j1` is read as the Earth's regions), into `$S/f1/plain-*.png` | |
| `$S/venv/bin/python $S/f1/shape2.py $S earth <name> ...` | Land masses by size; land and sea in narrow places, by scale | 1 min each |
| `LOOK_OUT=<folder> node ... e2e/_look.e2e.ts` (after `npm run build`) | A new planet made in the app, pictured at several zooms; its heights and colours written out | 6 min |
| `SEED=3 node ... e2e/_looks.e2e.ts` (after `npm run build`) | A planet made in the app as a user makes one (history, land in detail), photographed from space, in the atlas' colours and as the plain map, at the whole world, 5,000 km and 1,000 km (its two busiest coasts and its greatest lake, D338), every close-up finished; then the Earth's map alike, the Great Lakes among its places. Pictures in `e2e/output/looks<seed>` | 10 min |
| `python3 docs/research/planet-realism/kit/make-quick.py`, then `MAPMAKER_E2E_KEEP_GOING=1 node ... e2e/_quick.e2e.ts` | The interface suite's planet steps only | 15 min |

| `node ... scripts/stage3/s3.ts <cache> <seed> <out folder> "lon,lat,km;..."` (from the repository; `MM_ROOT=<snapshot>` for the sources before a change) | (D346) A planet's ground in Node as the app makes it (its relief at 5 km kept in the cache folder: two minutes once, then half a minute): the whole picture of its colours and heights, and windows at the relief's own cells with their kinds of land (`kinds.ts`). `where.py <before> <after>`: where two runs differ. `appear.py <bench> <dump folder>`: the blueprint's marks of appearance beside the Earth's photograph (also on the app's picture: `DUMP=<folder>` of `looks.e2e.ts`) | 30 s |
| `sh scripts/stage3/finer/build.sh <scratch> <bench> [file]` (after `scripts/measure-ground.ts --level 3 --variant rivers --dump <scratch>/dump`) | (D369) Makes `data/terrain/earth-finer.bin` again (the same file): the Blue Marble and the Earth's heights at 2.44 km downloaded, the clean land, the band, the rule (`rule.py` prints its held-out check), the pieces, their specks and lines, the library, the file. `laytest.py`: the Earth test (each region laid from pieces over 1,500 km away; pictures and strengths). `try.ts <s3 cache> <seed> <out> "lon,lat,km;..."` (`MODES=fine,rule,rest,finer`): a planet's region pictures in Node without and with it | 1 h once |
| `node ... scripts/measure-ground.ts --variant rivers --cache <folder> --dump <folder>`, then `python3 scripts/stage3/bykind.py <bench> <dump> [kinds]` | (D347) The Earth test of the ground, kept at each pixel of the photograph (colour, kind of land, what its colours read, steepness); and its colours against the photograph by kind of land, warmest month and steepness. `rules.py`: rules for steep ground tried on such a dump; `high.ts`: the foundation's highest cells and the relief over them |
| `python3 scripts/stage3/shape.py <bench> <dump> <out folder>`, `fine.py <bench> <dump>`, `fine2.py <bench> <dump> <picture>` | (D348) How much of the photograph's colour within a kind of land the land's shape explains on land not seen: of the whole difference (and a picture with it laid on, for `appear.py`), of the fine pattern under 90 km, and by a free fit (needs scikit-learn) with a picture of two places |
| `node ... scripts/measure-ground.ts --variant water --cache <folder> --dump <folder>`, then `python3 scripts/stage3/sand.py <bench> <dump>` | (D349) The dump with the relief's water at each pixel (kind, flow, surface), Natural Earth's playas and the engine's winds; and whether the Earth's flat dry desert is coloured by where those winds would gather sand |
| `python3 scripts/stage3/hyps.py name=heights.i16 ...`, `spikes.py <heights.i16>`, `node ... scripts/stage3/topprobe.ts <source.bin> - peakMost=0 ...`, `highfig.py out.jpg "title=folder@lon,lat,km;..." ...` | (D350) How much land stands above 2 to 8 km (the Earth's true heights too: `earth=<bench>/bp/earth-4096.f32`); land above the mean of the 240 km round it and the highest peaks; the relief's coarsest level alone with settings tried (7 s each: how high the land ends and how far from its start); pictures of worlds and places side by side. `ROOT=fromKm=0` and `GRADE=topKm=99` before the bench's `planet-src.ts` or `phase1/p1score.ts`: the plate history's laws before D350 |
| `python3 scripts/stage3/quilt.py <bench> <earth dump> <planet folder of s3.ts> <out folder> [seed]`, `quiltfig.py` | (D351) The proof of the learned fine pattern: the Earth's pattern under 90 km laid on a planet by example (15 s), for `appear.py`; and its figure |
| `node ... scripts/measure-ground.ts --variant rivers --cache <folder> --dump <dump>`, then `node ... scripts/build-earth-pattern.ts <dump>` (from the repository); `node ... scripts/stage3/pattern-try.ts <planet folder of s3.ts or DUMP of the app> data/terrain/earth-pattern.bin <out folder> [seed] [setting=value,...]` | (D352) Makes the app's `data/terrain/earth-pattern.bin` again (after a change to the land's colours or to `detail/pattern.ts`; 40 s and 10 s); and the app's own pattern laid on a planet's picture with settings tried (`PATTERN`), for `appear.py` and a look (10 s) |
| `node ... kit/speed.e2e.ts` copied to `e2e/_speed.e2e.ts` (after `npm run build`) | The app itself timed making a planet's Standard relief, then High, each until the map shows it, with what the app notes of its own making (D345). Run nothing else meanwhile | 15 min |
| `node ... scripts/speed/tiles.ts <cache> <seed> 3 16`; `speed.ts <seed> <workers> high`; `ground.ts <cache> <seed>` | A sample of tiles one by one with a fingerprint (the proof a faster way gives the same tiles; with `--cpu-prof`, where the time goes: `prof.py`, `lines.py`); the whole relief through a pool of Node workers; what follows a relief, part by part | |
| `node ... kit/same.e2e.ts` copied to `e2e/_same.e2e.ts` (after `npm run build`, in a copy of the tree before a change and one after, run one at a time), then `python3 kit/same.py <before.json> <after.json>` | (D389) The proof in the app itself that a faster way gives the same land: every array of the test planet's Standard and High fingerprinted, the map photographed (Standard, a close-up of 500 km, High) and compared pixel by pixel, and the times side by side. `scripts/speed/bake.ts`: Standard's joins on one thread, two copies of the tree in turn, byte for byte | 15 min a run |
| `node ... kit/zoomout.e2e.ts` copied to `e2e/_zoomout.e2e.ts` (after `npm run build`) | (D390) Zooming out of a planet's close-up in the app, in pictures: a turn of the wheel at a time (`ZO_STEPS`) or several at once (`ZO_FAST`), each photographed at once, after 1.5 s and finished, with the grids the map drew; `ZO_PROFILE=<turn>` a CPU profile of the window's thread | 25 to 40 min (High) |

(`node ...` is `node --disable-warning=ExperimentalWarning`.)

## The yardstick (the foundation plan's phase 0, D299)

A world's name is its folder in `$S/s2/` as `chain.sh` or `run.sh` made it (`p01`…), or `earth`.

| Command | What it does | Time |
|---|---|---|
| `node ... $S/p0/water-lines.ts $S/s2/<name>-ground.bin $S/s2/<name> 3` | A planet's rivers and lakes from its relief at 5 km, by the engine's own water (`water-L3.bin`; 6 GB of memory: one at a time). With `1`: at 20 km, as the app lays lakes today | 2 min |
| `$S/venv/bin/python $S/p0/sheet.py $S <out.png> <name> ... earth` | The plain-view sheet: each world at three sizes (whole, 5,000 km, 1,000 km) with its rivers and lakes, drawn alike. `REGIONS='lon,lat;lon,lat;lon,lat;lon,lat'` gives a planet's two regions of 5,000 km and two of 1,000 km by hand | 20 s a world |
| `$S/venv/bin/python $S/p0/measure.py $S <name> ...` | The numbers of one world at the regional size and of its rivers and lakes, into `$S/out/measure-<name>.json` | 20 s |
| `node ... $S/p0/world.ts $S/out/world.json 1,2,...,16` | Plates, blocks of continental crust and land masses of each planet through its history | 7 s a planet |
| `$S/venv/bin/python $S/p0/table.py $S p01,p02,... [<name>=<title> ...]` | The table: the Earth, other worlds, the planets' middle and range | |
| `node ... $S/p0/earth-fine.ts $S/s2/earth-src.bin $S/s2/earth-m6.bin 6 $S/cache`, then `sh $S/s2/run.sh $S/s2/earth-m6.bin $S/s2/e-m6 ""` | The Earth as a foundation of finer cells (6: 120 km, 7: 60 km) through the relief (the last word: the relief's settings tried, as `grain=0,shelfGrain=0,blockRate=0,seaRidge=0`) | 3 min |
| `$S/venv/bin/python $S/p0/survive.py $S <out.png> "earth=The Earth" "e-m6=120 km" ...` | Six of the Earth's places in each world beside the map, and the share of each where land and sea are as on the map | |
| `$S/venv/bin/python $S/p0/worlds.py $S <out.png> 3 earth p01 p02 ...` | Many worlds' whole views on one sheet | |
| `node ... $S/p0/blocks.ts <seed>` | One planet's plates and continental blocks every 5 million years, with what happened (plates made, welds broken, plates joined) | 10 s |
| `node ... $S/p0/world.ts <out.json> <seed> 6` | The same history at finer cells (6: 120 km, 40 s; 7: 60 km, 5 min) | |

## The plate history's rules (the foundation plan's phase 1, D301)

| Command | What it does | Time |
|---|---|---|
| `sh $S/p1/p1.sh $S "" "chance=0.25" ...` | For each setting of `tectonics/shape.ts` WELD given (`""`: the laws as set), 16 planets at the foundation's cells: one line of their middles (least to most) beside the Earth's, each with its mark and how many planets are within it. `SEEDS="1,...,16;17,...;...;..."` (four lists) for more planets: **64 are needed to tell two rules apart**. `SHAPE='inlandKm=400'` in the environment tries the erosion's settings with it | 30 s for 16, 2 min for 64 |
| `[WELD=...] node ... $S/p1/film.ts <seed> <film.bin>`, then `$S/venv/bin/python $S/p1/film.py <film.bin> <out.png> "<title>"` | A planet's history as a strip of small maps every 50 million years: land, drowned continental crust, the plates that move apart from one another | 10 s |
| `[WELD=...] node ... $S/p0/blocks.ts <seed>` | The same history in numbers every 5 million years | 10 s |
| `WELD=... sh $S/s2/chain.sh <name> <seed> "<SHAPE>" "<GRADE>"` | The whole chain with a setting tried (the bench's `planet-src.ts` and `continents.ts` read `WELD` too) | |

Phase 2's and phase 3's tools (D302 to D306) are in `../scripts/phase2/` and `phase3/`: `causes.py` (what the Earth's
regional shapes sit beside), `near.py` (land by distance from each kind of boundary: the Earth and worlds through
the relief), `lines.ts` (a world's boundaries by kind), `arcs.ts` (the crust above the slabs), `trenches.ts` (trenches under continents and out at sea),
`bands.py` (land by height from the chain's heights), `plates.ts` and `plates.py` (a planet's plates by how they move, drawn with their boundaries: D306); `trench-kinds.ts` (what the trenches lie between) and `speeds.ts` (the plates' speeds and the sea floor made: D307); and four trials kept as patches (`git apply` them to try again):
`fabric-trial.patch`, `arc-gap.patch`, `squeeze.patch`, `ahead.patch`. The cells' bench reads `SUBD` and `CAPT` too (old floor going down; plates captured).

For islands and narrow seas (D314) in `../scripts/phase5/`: `behind-trench.ts <source.bin> <bench folder> [truth]`
(the relief's height and land by distance across every trench; `truth` reads the Earth's true heights) and
`trench-life.ts <seeds>` (how long closing boundaries stay in place, against chance; reads `WELD`, `SUBD`, `CAPT`). `shreds.ts <seeds>` (how far plates are in pieces: D315). Trials kept as patches: `sector.patch`, `jump.patch`, and
`sector-with-trace.patch` (the one-stretch rule with a counter of what each kind of event puts apart; `SHREDS` in `reorganise.ts`).
`wide-final.patch` (D317): the first mend with its test, as it went in with D319. D316's tools need `trials-d316.patch` applied (both patches are against the code before D319, commit `566acea`: in a copy of that tree, `git archive 566acea | tar -x`; for trials on the code as it is, the hooks `__mmStep` and `__mmMargin` and the switches wanted are to be put in again from the patch by hand) (it adds the hooks they listen at and the trial switches in `WELD`: `sector`, `keep`, `wide`, `polar`, `arcs`, `pull`, `speed`; `MM_ROOT=<a copy of the tree>` runs them in a copy):
`follow-trench.ts` and `follow-coast.ts` (every trench begun at a margin followed through time: the plate cut off, and the stretch of coast), `floor-budget.ts` (where the cut-off floor goes), `slide.ts` (floor consumed where plates slide or part), `trench-marks.ts` (the share of real trench cells a step marks), `polarity.ts` (whether one plate of a pair stays on top), `floor-eaten.ts` (the age of the floor going down beside the floor there is), `arc-rise.ts` (what stands on the plate above a trench, at the cells), `giant.ts` and `weld-log.ts` (what the greatest plate is made of; continents welding and parting), `reroll.ts` (what a reconsideration does to ridges and trenches), `old-floor.ts` (where the sea floor over 150 Myr old lies), `young.ts` (on what plates the floor goes down, by their size: D320). `arcs-trial.patch` and `arcs-final.patch` (D321's trial and its clean form as it went in). `bylat.py` (islands and the coast's raggedness by latitude, from a world's heights), `pair.py` (two sets of planets from the same foundations, pair by pair), `plain.py` (a plain picture of a world's heights: land by height, sea by depth). D322's trials: `backarc-trial.patch` with `backarc.ts` (the sea behind an arc), `shelf-crust.ts` and `drowned.ts` (the continents' crust under the sea), `ice-trial.patch` with `earth-ice.ts` (ice-cut valleys on the Earth test). D323's measures: `blur-test.py` (what a cell size alone keeps of the Earth's islands and coast), `island-kinds.py` (islands on a great land's shelf, by a trench, out at sea), `earth-rifts.py` (the Earth's boundaries by Bird's classes). D324's: `coast-land.py` (coast by coast: wrinkle and islands against how hilly the land by the sea is), `cell-islands.ts` (what the relief shows of the foundation's own small lands and gulfs), `coast-trials.patch` (the relief's trial switches `apart`, `sharp`, `shelfTrue`, `iceRate`).

For the land by the sea and the lands' outline (D325) in `../scripts/phase5/`: `shore-profile.py` and
`shore-kinds.py <steps.json> name=heights ...` (the land's height by distance from the shore; by kind of coast),
`cell-shore.ts`, `ring-kinds.ts <earth-4096.f32> <steps.json> <seeds>` and `ring-crust.ts` (the same at the
foundation's cells: heights and the crust 1 to 4 cells in from the sea), `outline.ts <earth-4096.f32> <seeds>`
(how ragged the lands' outline is at the cells: the table of D325), `outline-time.ts <seeds>` (through a history),
`outline-map.ts <earth-4096.f32> <out folder> <seeds>` (pictures of the cells as raw 720 x 360 RGB),
`outline-where.ts`, `crust-under-sea.ts <out folder> <seeds>` and `stretchings.ts` (what the ragged zones are).
All read `MM_ROOT`, `WELD` and `GRADE`; the last three and `ring-crust.ts` need the hook `__mmStep` (one line at the
end of `step()`), `stretchings.ts` the hook `__mmStretch`: both, and the trial switches (`WELD` `stretchAt`,
`stretchMin`, `stretchShare`, `shoulderKm`; `GRADE` `gulf`), are in `outline-trials.patch` (against the code of D321 to
D325; apply it in a copy of the tree and point `MM_ROOT` at the copy). D326's (rivers filling a sheltered gulf to land, tried and not kept): `gulf-final.patch` (the rule as it would go in, with its test), `outline-grid.ts name=<heights> ...` (the outline at the cells' size of finished reliefs or the Earth's grid), `island-sizes.py name=<heights,heights,...> ...` (islands by three sizes), `worlds.py <out.jpg> <columns> "title=heights" ...` (plain pictures of several worlds on one sheet), `sets.py <bench folder> a g` (two measured sets of planets side by side, with how many of the second are nearer the Earth). `island-causes.py <earth-4096.f32> <steps.json> <PB2002_orogens.json> [name=heights ...]` (the Earth's islands and its coast's wrinkle by cause: ice, closing belts, other boundaries, none; Bird's wide zones from `https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_orogens.json`), `regions.py <out.jpg> "lat,lon,half;..." name=heights ...` (the same regions of several worlds side by side). D327's (the ice age's ice; nothing built): `ice-earth.ts [level]` (the engine's ice sheets over the real Earth's land in a colder climate, by region), `ice-carve.py`, `ice-flow.py` and `ice-engine.ts` with `ice-apply.py` (three proofs of ice carving on the Earth test: flow shared over a fixed surface; the sheet stepped forward on a square grid, left unfinished with its fastest flow held back; the engine's own ice.ts at level 7); `ice-carve.py` and `ice-flow.py` need `numba` in the bench's Python. D328's (island arcs): `trench-lines.mjs <source.bin> <out.json>` (a relief source's trenches with their upper side, and arc volcanoes), `arc-rows.py name=heights:trenches.json ...` (what stands behind a world's trenches: the crest, the share of the length with land, the islands), `arc-earth.py <earth trenches.json> name=heights ...` (the same for the Earth's trenches in three kinds and arc by arc; real, or through the relief), `arc-cells-earth.py` and `behind-cells-earth.py <earth-4096.f32> <earth trenches.json>` (what a 240 km cell holds at the Earth's arcs and behind its trenches), `arc-where.py` (where land newly stands behind trenches, for close-ups). In the plate history: `arc-budget.ts` (where the arcs' crust goes: fed, gone down again, joined, standing; how long each piece is fed), `arc-life.ts` (each piece above a trench followed 5 to 40 Myr on), `trench-ahead.ts` (how much sea floor lies ahead of each trench at sea); they need `arc-trials.patch` (the counters and the hooks `__mmStep`, `__mmSeeds`; the trial settings `arcRow`, `marginTop`, tried and not kept; against the code of D327: apply it in a copy of the tree and point `MM_ROOT` at the copy; `arc-rise.ts` and `trench-life.ts` need its hook too). `relief-trials.patch`: the relief's trial settings as a patch against the code of D327 (D324's and D326's `apart`, `sharp`, `shelfTrue` and the ice's, with D328's `trenchApart`: heights not read across a trench, in metres from it; not kept).

D329's: `shape-causes.py <scratch> <name>=<lines.json> ...` (each world's islands, narrow seas, seas nearly shut
in and narrow lands by what stands at them: a rift, the ice age's ice, plates closing, another boundary, none;
the lines are `trench-lines.mjs`'s, which now writes every boundary line with its kind; with `MAP=<folder>` it
draws each world's map in the causes' colours). **The measure's map of the real Earth was mended in D329**
(`measure.py`, `earth_land3`: walls of land one dot wide along the app's data tiles are taken away): delete
`<scratch>/ref/earth-land3.npy` in a bench made before it, and measure the Earth again.

D330's: `inner-blocks.py <scratch> <PB2002_plates.json> <PB2002_poles.dat.txt> <steps.json> <PB2002_orogens.json>`
(the Earth's plates by size, the speeds across their boundaries, and the shapes that stand on small, middle and
great plates; the poles are `original/PB2002_poles.dat.txt` of the same public source as the plates);
`small-plates.ts <out folder> <seeds>` (the same reading of a planet's plates today);
`small-plate-motion.py <poles> <steps.json> <scratch>/out/earth-plate-areas.json` (how the Earth's small plates
above trenches move against the plate behind); `strip-life.ts <seeds>` (with `backarc-trial.patch` applied in
a copy: what becomes of each strip that comes away).

D332's (where floor is laid before a continent's edge; the lands above trenches; islands by place):
`edge-floor.ts` (new crust beside a continent's edge that stood above a trench, by what the plates do; in a copy
with `trench-trials.patch` and `edge-floor-hook.patch`), `edge-map.ts` and `edge-map.py` (maps of the cells
through time with trenches and new crust), `edge-thick.ts` (heights and crust behind trenches with continent
above), `behind-cells-earth3.py <earth-4096.f32> <earth trenches.json>` (the Earth's heights at a cell's size
behind its trenches, in three kinds), `arc-land-trials.patch` (on today's tree: `WELD.arcEdge`, `WELD.arcCap`;
not kept), `cells-dump.ts <source.bin> <out.json>` (a relief source's cells for the next tool),
`ribbon-rows.py name=heights:trenches.json:cells.json ...` (crest, land and islands behind trenches in three
kinds told apart by the foundation's own crust), `island-places.py name=heights:trenches.json ...` (islands on
a great land's shelf, by a trench, out at sea, by size; names beginning with "Earth" are shown singly and split
by the last ice age's ice; `LIST=1` lists those out at sea).

D333's (hotspot islands): `hot-earth.py <earth-4096.f32>` (a table of the Earth's 47 hotspots at sea written by
hand; the islands on each by size, by how far from the plume, their heights), `points-dump.ts <source.bin>
<out.json>` (a relief source's volcanoes for the tools that follow), `hot-chains.py name=heights.i16:points.json
...` (a world's chains followed one by one: the plate's speed over the plume, islands by distance, areas and
heights), `hot-islands.py` and `hot-heights.py` (the same by the volcanoes' age), `hot-model.py <rule> [chains]`
(a quick model of chains without the relief, to set a rule's numbers before trying it), `hot-crops.py` and
`hot-figure.py` (pictures of the sea round plumes, reliefs one above the other, the real Earth's groups at the
same scale). A planet with another number of plumes: `HOT=<n>` before the bench's `planet-src.ts`.

D334's (more plumes): `HOT=<n>` also before `scripts/phase1/p1.sh` (64 planets at the cells with another number
of plumes); `super-seeds.ts` (the supercontinent event's measure over twelve seeds with 10 and 24 plumes).

D335's (lesser plumes): `KIND=3` before `hot-chains.py` and `hot-figure.py` follows and draws the lesser
plumes' chains (`hot-figure.py` then shows places that were open sea before); `src-compare.ts <a.bin> <b.bin>`
(two relief sources of one planet: are the foundation's parts the same, what volcanoes does each hold);
`land-diff.py name=before.i16:after.i16 ...` (land lost and made between two reliefs, land masses new and
gone, how many of the land's dots differ); `lesser-compare.sh <bench> <set before> <set after>` (the whole
comparison of two sets of reliefs of the same 16 foundations: the yardstick, islands by place, the plumes' own
chains and the lesser plumes', the land lost and made).

D336's (the shelves' islands): `shelf-islands.py name=heights:trenches.json ...` (each island on a great land's
shelf: its size, highest ground, distance from the great land's coast, the depth of the sea that parts them, the
height of the great land beside it, a trench near or not; names beginning with "Earth" singly and split by the
last ice age's ice, `LIST=1` lists them; other worlds as the mean of all; and the great lands' coast by the
height of the land behind it with the islands off each kind).

D331's (the trenches again; the step's fourth fault): `trench-trials.patch` holds every counter and trial switch
of the study (it applies to the tree of commit e421f78: `git archive e421f78 | tar -x` into a
scratch folder, `git apply` there, link `node_modules`, point `MM_ROOT` at it): the arcs' counters, the rule that
made each plate (`__bk`), what the plates round each unclaimed cell do (`__gapWhy`), and the switches
`arcScrape`, `arcRow`, `marginTop`, `holes` (1: the plate going down fills a hole where plates close; 2: the less
buoyant side everywhere: the mend's first form, not kept, which draws continents twice). **The mend's final form
(a hole shows sea floor only; not put in) is `holes-final.patch`, on today's tree**: apply it in a copy and set
nothing (`WELD.holes` is 1 there; `WELD=holes=0` is today's law). `land-where.ts` (where the land stands by the
crust under it), `true-crust.ts` (the plates' own crust against what the world's cells show) and `sliver.ts`
(cells whose crust no claim holds) need no patch: `[WELD=...] [MM_ROOT=<copy>] node <tool> <seeds>`. With
`trench-trials.patch`: `arc-why.ts` (why arc crust goes down again),
`trench-why.ts` (what stands above each stretch of trench, the rule that made the two plates, the floor's age,
how far the plate above's continent is), `trench-reset.ts` (whether trenches outlive the moments when the
plates' motions are set anew), `CONT=1 node arc-life.ts` (what becomes of a continent's edge above a trench).
The 64 planets at the cells with other settings of `SUBDUCTION` and `CAPTURE`: `SUBD=... CAPT=... sh
../scripts/phase1/p1.sh ...` (about five minutes a setting; not beside a chain: the memory runs out).

Phase 4's tools (D308) are in `../scripts/phase4/`: `sinks.py` (the land by how wet its basin is, and whether it
drains to the sea), `rain.ts` (rain and run-off on the real Earth and on planets by distance from the sea, at the
foundation's cells), `pits.ts` (hollows in a foundation's cells), `hollows.py` (lakes by size and depth),
`earth-ground.ts` (the Earth's ground source, for `water-lines.ts` on the Earth as test planet), `divide.ts` (how far a
continent's high ground lies from its middle), `mouths.py` (the land by the size of the basin it drains through) and
`inland.ts` (the land's height by distance from the sea: D309). The relief's low sea tried shorter: `"lowstand=0.4"`. `coastscales.py` (how wrinkled a coast is at the
small and the larger size, stretch by stretch: D310). **The Earth's land through today's relief, beside the real
Earth** (D310's test for every change to coasts and rivers): `node ... ../scripts/phase4/earth-ground.ts
$S/s2/earth-ground.bin` once, then `sh $S/s2/run.sh $S/s2/earth-src.bin $S/s2/<name> "<TRIAL>"`,
`water-lines.ts $S/s2/earth-ground.bin $S/s2/<name> 3` and `1`, `measure.py $S <name>`, and
`REGIONS='110,5;15,42' python sheet.py $S <out.png> earth <name>`. A relief with a
setting tried from a foundation already made: `sh $S/s2/run.sh $S/s2/<name>.bin $S/s2/<out> "mend=0"`.

**Great rivers, the rain and the water balance against the Earth's measures (D339)**, in `../scripts/phase4/`
(the Earth test's folder is a bench relief of the Earth with its water at 5 km, `$S/s2/e-h`; the measured climate
first: `sh kit/fetch-climate.sh $L`, which leaves WorldClim's months in `$L/wc/x`):
- the rivers: `great-rivers.py $S <folder>` (rivers by the water they carry, by region and river by river, beside
  HydroRIVERS), `runoff-where.py $S <folder>` (where the water is made: by region, distance from the sea and
  latitude; leaves `runoff-grid.npz` in the folder, which the tools below read), `route-real.py $S <folder>` (the
  real Earth's runoff sent down the world's own network), `network-form.py $S <folder> ...` (channels by the land
  they drain: the network apart from the rain), `basins.py $S <folder> ...` (land by the size of its basin, water
  by the size of its river), `planet-water.py <runoff-grid.npz> <folder> ...` (runoff by distance from the sea on
  planets), `rivers-by-latitude.py $S <the Earth test> <folder> ...` (runoff, great rivers and channels by belt
  of latitude), `great-rivers-map.py $S out.jpg "title=<folder>" ...` (the picture: figure 21 of phase 5);
- the climate at the cells: `node ... cells-climate.ts <ground source.bin> climate.f32` (a ground source's months of
  temperature, rain and sunlight), `python -I climate-vs-earth.py climate.f32 $L/wc/x <runoff-grid.npz>` (the
  engine's rain and temperature beside the measured, the engine's balance run on each; leaves
  `climate-measured.npz`, which the next read), `belts.py climate.f32` (by belt of latitude, the subtropics by
  side), `spread.py climate.f32 [planets' climate.f32 ...]` (how evenly rain and runoff are spread),
  `balance-laws.py climate.f32 <runoff-grid.npz>` (the engine's balance beside month-by-month laws with snow and
  soil water), `rain-map.py climate.f32 out.png` (figure 22), `inland-water.py climate.f32 <runoff-grid.npz>
  [paleo-rain.f32]` (how the Earth's runoff falls off inland beside the plate history's rule; `node ...
  paleo-rain.ts out.f32` gives the rain the history reads over the Earth);
- trials of the rain: `[MM_ROOT=<sources>] [SET='{"HYDRO":{"recycle":0.4}}'] node ... rain-trial.ts rain.f32` (the
  engine's rain over the Earth's land with settings changed; a second a run) and `rain-score.py $S <the Earth
  test> climate.f32 name=rain.f32 ...` (each trial's rain by region, distance and latitude against the measured,
  and the rivers its runoff gives on the Earth test's network);
- soft edges between kinds of land (D341): `node ... soft-edges-earth.ts` (the Earth's held-out places with the
  kinds' colours mixed over spans of rain and warmth, against the photograph);
- the rain model looked into (D340): `python -I rain-quick.py climate.f32 name=rain.f32 ...` (trials by part of the
  land, the error over all cells, runoff by belt: the quick score), `MM_ROOT=<sources with the hook> node ...
  rain-debug.ts <month> "name,lon,lat" ...` (the convergence zone, wind, vapour and rain at places),
  `python -I sea-warmth.py climate.f32 $L/sst` (the engine's sea temperatures beside the measured),
  `GIVEN=<months.f32> node ... rain-given.ts rain.f32` (the rain with some temperatures given),
  `[SET=...] node ... planet-rain.ts <seed> $S/s2/aNN-ground.bin rain.f32` (a bench planet's rain worked out
  again on its own land with settings changed: no plate history is run) and `planet-rain-score.py $S <folder of
  climate-aNN.f32> "name=<folder>/pr-%s.f32"` (the 16 planets' rain, runoff and rivers by belt, today's beside a
  trial's; 2 minutes), `rain-map.py climate.f32 out.png [trial rain.f32]` (figure 23); `rain-trials.patch`: the
  four switches tried (`pullLevel`, `barrier`, `slope`, `zoneEast` in `HYDRO`) and the hook, for a copy of the
  sources (`git archive HEAD src package.json tsconfig.json | tar -x -C <copy>`, `node_modules` and `data` linked);
- `../scripts/phase1/p1side.py <p1.sh outputs> ...`: the 64 planets' lines side by side (`SHAPE='inlandKm=4500'
  GRADE='threshold=0.001' sh p1.sh $S ""` tries settings of the continents' shape and the rivers' grade).

**A planet's lakes as the app lays them (D338)**, in `../scripts/phase4/`: `lakes-app.ts` (the lakes of a bench
relief by the app's rule, from the water at 20 km: `node ... lakes-app.ts $S/s2/<foundation>-ground.bin $S/s2/<name>
mask.u8`) and `lake-sizes.py $S/s2/<name> mask.u8` (their share of the land and how many over 100, 1,000 and
10,000 km², beside the bench's own water at 5 km: the app has about a third of the bench's lakes).

**A planet's rivers as its map draws them (D337)**, in `../scripts/phase4/`: `rivers-app.ts` (the app's own routine
on a bench relief: `[LAID=1] node ... rivers-app.ts $S/s2/<name>/heights.i16 $S/s2/<foundation>-ground.bin out.json`),
`river-shape.py name=lines.json ... earth=$S/ref/rivers10.npz` (how much of the rivers' length runs along the map's
eight directions and in dead-straight runs, turns, winding; the real Earth's rivers from 150 m³/s beside them),
`river-scales.py` (winding after bends under 2 to 40 km are smoothed away), `river-view.py` (the lines drawn at
1,000 km beside the Earth's: `BENCH=$S [KM=300] python river-view.py out.png "title=heights.i16:lines.json:auto"
"title=earth:14,46"`), `river-ground.py` and `straight-where.py` (how much of the rivers and of their straight runs
lies on level ground, in hollows, on slopes), `floor-grid.py` (the relief's valley floors on the map's grid),
`engine-lines.py` (the engine's water at 5 km as lines), `river-ways-trial.patch` (other ways over level ground:
tried, not kept).

The laws before D306 on today's code: `WELD='replate=0,chance=0.12' GRADE='threshold=0.0009'`. The laws before D301:
`WELD='replate=0,fresh=0,chance=0.5,margins=0,front=0.003,stretch=24' SHAPE='highKm=2,inlandKm=400' GRADE='threshold=0.0009'`.

## Things to know

- One planet's marks scatter by a third from seed to seed and from any change of a setting: use `cscore.sh` on 16
  planets to judge a change, `chain.sh` on three or more to confirm it through the whole chain.
- Do not edit `src/` while runs are queued: each reads the sources when it starts.
- `earth-src.ts` makes the Earth's source at the foundation's cells (mesh level 5, `MESH` at its top). The plan's
  phase 0 needs it at finer cells too; the bench (`bench.ts`) has only been run at level 5.
- The scripts were written with the repository at `/home/user/MapMaker`; `setup.sh` rewrites the copies if it is
  elsewhere.

## Data in `data/`

- `pb2002-steps-slim.json.gz`: Bird's plate boundary model PB2002 (Bird 2003, "An updated digital model of plate
  boundaries", G³ 4), its steps with their class, plates and sea floor's age and each step's two ends only. From
  `github.com/fraxen/tectonicplates`, Open Data Commons Attribution License 1.0.
- `glim-0point5deg.zip`: the Global Lithological Map at 0.5° (Hartmann and Moosdorf 2012, G³ 13;
  doi:10.1594/PANGAEA.788537, CC BY 3.0).
