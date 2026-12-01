# The measuring bench, rebuilt in one command

A session's scratch folder is lost when the session ends. This kit rebuilds the tools that planet work is measured
with (D294 to D298, `../../../FOUNDATION_PLAN.md`):

```
sh docs/research/planet-realism/kit/setup.sh <scratch folder>
```

About half a minute. Below, `$S` is that scratch folder. Call the shell scripts by their full path.

## What it makes

| Where | What |
|---|---|
| `$S/s2/` | The bench's scripts (copies of `../scripts/stage2/`) and `earth-src.bin`: the real Earth as a foundation would hold it (heights as means of the 240 km cells, rock, crust, run-off, ice, plate boundaries) |
| `$S/f1/` | The plain view's scripts (copies of `../scripts/foundation/`) |
| `$S/bp/earth-4096.f32` | The Earth's true heights at 10 km (from the app's own data) |
| `$S/venv/` | Python with numpy, scipy, Pillow: run the `.py` scripts with `$S/venv/bin/python` |
| `e2e/_look.e2e.ts` | Pictures of a new planet in the app (ignored by git) |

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
| `python3 docs/research/planet-realism/kit/make-quick.py`, then `MAPMAKER_E2E_KEEP_GOING=1 node ... e2e/_quick.e2e.ts` | The interface suite's planet steps only | 15 min |

(`node ...` is `node --disable-warning=ExperimentalWarning`.)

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
