# Planet realism research, 30 November 2026: scripts and pictures

These are the scratch scripts and pictures behind `docs/PLANET_REALISM_BLUEPRINT.md`. Nothing here is part of the
app, and nothing here is built or tested by the project's checks. They are kept so the measurements can be made
again and turned into tests when the blueprint's stages are built.

## What each script measures

The scripts were run in a session's scratch folder, and their file paths still point there (the variable `S`).
To run one again, change `S` to a folder of your own and make the inputs below.

| Script | What it does |
|---|---|
| `dump-earth.ts` | Writes the app's bundled Earth heights (`data/terrain/earth-4096.bin`) as plain numbers, 4096 × 2048, about 10 km. |
| `diag1.py` | Shape, on grids of 20 km: coast length by ruler (20 to 320 km) and its fractal dimension, land masses by size, relief in each octave, land near the sea, shelves, heights. Earth against a planet. |
| `diag2.py` | Colour, on pictures of 10 km a pixel: variety of lightness in each octave, pixels equal to their neighbours, how much change sits in the sharpest pixels, distinct colours in a window; and how much of the Earth photograph's fine contrast is relief shading. |
| `diag3.py` | The planet's picture shaded as the app shades it (slopes multiplied by 6 and by 12): how much of its fine contrast is shading. |
| `diag4.py` | Both worlds smoothed as the foundation reads them (a Gaussian of 147 km on the sphere): what is left of coasts and islands, heights, and the rise of the land where it meets the sea. |
| `whatif1.py` | A what-if, not a build: the planet's smoothed heights re-levelled rank for rank to the Earth's, its own fine detail put back; coasts and islands measured again. |
| `appear1.py` | The colour oracle: a model that looks at one place at a time, fitted to the real Earth at 20 km from the engine's climate (step 10's rasters), with and without the real land's shape, tested on blocks of land it has not seen. |
| `amp_prep.py`, `amp_prep2.py` | The Earth and the planet in Mercator at about 10 km, equally sharp both ways, each with its smoothed heights. |
| `amp_feat.py` | Plate boundaries as four maps (nearness to a trench, a collision belt, a ridge or rift, a transform), for the Earth from Bird's 2003 model (PB2002) and for the planet from its own lines. |
| `dumpfeat.ts` | Writes a test planet's boundary lines, volcano points and foundation cells as JSON. |
| `amp_model.py`, `amp_train.py`, `amp_train2.py` | A small diffusion model (2.9 million parameters) that learns the land's finer shapes from the Earth, given smoothed heights (first form) and also plate boundaries (second form). Trained on a processor only. |
| `amp_sample.py`, `amp_evalreg2.py`, `amp_planet.py` | Asking the trained model for the finer shapes of regions of the Earth kept out of its training, and of the test planet; measured as in `diag1.py`. |

## Stage 1 ("draw it true"): `scripts/stage1/`

| Script | What it does |
|---|---|
| `app-src.ts` | The app's test planet outside the app: reads the foundation and relief files the app kept (a planet made afresh in Node is a different planet, D291) and gives the ground's source. |
| `ground.ts` | Makes that planet's ground and its whole pictures as the app does, in about half a minute, for trying changes. |
| `shading-share.py` | How much of the picture's fine contrast is relief shading, lit as the app lights it (D290). |
| `sea-by-depth.py` | The colour of the sea in the Earth's photograph by its depth: the planets' sea takes these (D292). |
| `cells.ts`, `cell-edges.py` | Each pixel's foundation cell, and whether the picture steps more across cells' edges than inside cells (D291). |

## Stage 2 ("right levels"): `scripts/stage2/`

| Script | What it does |
|---|---|
| `earth-src.ts` | The real Earth as a planet's foundation would hold it, for the relief engine (D294): cell means, rock (GLiM), the engine's own run-off and ice, Bird's plate boundaries as lines. |
| `bench.ts`, `run.sh` | Runs the relief engine on such a source as the app does (level 0, 384 tiles, joins blended), four parts at once, and writes the whole picture of its heights. |
| `shape.py` | The blueprint's measures of shape (section 10.1) for whole pictures of heights; against a true picture, how much lies in the right place. |
| `found-stats.ts`, `grade.ts` | A foundation's levels (its cells' heights, the coast's cells, the land by its distance from the sea) and, for several seeds with the history's settings tried other than as set, against the Earth's (D295). |
| `planet-src.ts`, `picture.ts`, `draw.py` | A planet's sources as Node makes them; a bench relief's ground and whole pictures as the app makes them; and those drawn roughly as the map draws them seen from space. |
| `where.py` | Where the Earth's relief below the foundation's scale sits (by plate boundary near, by height in the interiors) and how much of it a picture has there. |
| `islands.py`, `seazones.py` | Where the Earth's land masses over 1,000 km² lie (by plate boundary near, by latitude, by size) and where a picture's do; and the sea near trenches and collision belts: how rough, how much land (D296). |
| `inland.py` | How much of a picture's coast lies on seas cut off from the ocean, on islands and on the great lands (D296: the first count of the coast was a third fake seas). |
| `continents.ts` | The continents' large shapes (D298): for planets by the eight, with the plate history's settings tried other than as set (`SHAPE=`, `GRADE=`), every mark against the Earth as a foundation would hold it, and one score. |
| `coastcells.ts`, `belts.ts`, `byheight.py` | The sea cells beside land by what their crust is; how much of a source's land lies near its plate boundaries; the land's fine relief by the height of the smoothed surface (D298). |
| `margins.ts` | A foundation's margins (D297): the continents' crust under the sea, how much and how deep, and the sea cells beside land by their crust. |
| `lowlands.py`, `coastrise.py` | The fine bumps of low land near the coast and far from it; and the rise at the coast looked into (D296: the planets' land rises steadily inland). |

Inputs: the bundled Earth heights written out by `dump-earth.ts`; PB2002's steps as GeoJSON (see below); GLiM at 0.5°
as `scripts/measure-ground.ts` caches it.

## Inputs

- The app's bundled Earth: heights (`data/terrain/earth-4096.bin`) and the Sentinel-2 cloudless picture of 2016
  (`data/terrain/earth-photo-4096.webp`).
- The test planet as the app makes it (Earth-like preset, seed 4, Standard relief): its base heights and colours,
  written out by a scratch interface test (`e2e/_look.e2e.ts`: kept as `kit/look.e2e.ts`, never committed under `e2e/`).
- An earlier build of the same seed baked at 20 km (step 12), used where the planet's plate boundaries were needed.
- Step 10's rasters of the engine's climate worked out on the real Earth (20 km).
- Bird's plate boundary model PB2002 as GeoJSON, from `github.com/fraxen/tectonicplates` (Open Data Commons
  Attribution licence), fetched on the day.

## The foundation in the plain view (1 December 2026, `../../FOUNDATION_PLAN.md`)

`scripts/foundation/`: `plain.py` (the plain view drawn from heights at 10 km: the whole world and two regions of
5,000 km; the Earth, the Earth blurred to the foundation's cells and put through the relief, invented planets),
`shape2.py` (land masses by size; the share of land and of sea in places narrower than 100 to 800 km, on the
sphere), `hist.ts` (plates, blocks of continental crust and land masses through a history, every 50 million years).

## The bench rebuilt in a new session

`kit/setup.sh <scratch folder>` (see `kit/README.md`): the scripts, the Earth as a foundation holds it, the Earth's
true heights and a Python with what the scripts need, in half a minute; `kit/look.e2e.ts` and `kit/make-quick.py`
for the scratch interface tests (never committed under `e2e/`).

## Cautions

- These are research scripts: one planet, one seed, one run each. The figures say where the faults are and how
  large; they are not a statistical study.
- The learned model was trained for about two hours on four processor cores. Its results show a direction, not
  what a properly trained model would do.
- Python packages used: numpy, scipy, Pillow, scikit-learn, PyTorch (processor build).
