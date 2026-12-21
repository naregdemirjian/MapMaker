# Map Maker: how to work here

Read at the start of every session: the user's standing wishes and the working routine. Keep it short and true;
change it when the user changes a wish.

## Where things stand

- **`main` holds everything to D653** (20 December, at the user's wish; a Mac build made from it). Work on
  **`claude/new-features`**; join into `main` only when the user asks. The Galaxy Studio's session is not in yet.
- **The interface review** (D485, D493, `docs/research/ui-review/`): 2,017 points; built to D622; none left (planets-44 built in D913, start-92 in D916) (plan:
  `docs/UI_REVIEW_PLAN.md`, D486). Check a screen there first.
- **The tidy-up** (D654, `docs/UI_TIDY_PLAN.md`): 20 app-wide points, planned, **not built**; waits for the user's
  go. Measure with `docs/research/ui-tidy/audit.mjs`.
- **This file is the start. Do not read the long documents whole** (`docs/DEVELOPMENT.md` is 45,000 words,
  `docs/DECISIONS.md` 180,000): search them for the part in hand, and look an entry up by its number before
  trying a thing again. **The next number is D655.**
- No pull requests unless the user asks.
- **Checklist**: not wanted (19 December).

**In the app now**: tectonics stage 15, features 2, relief 10, palette 2, the ground's version 9.

**Speed (D345, D432)**: High takes about 3 minutes on the user's computer. The model's core is WebAssembly:
**change `lem.ts` or `erode.ts`'s routing and you must change `detail/wasm/lem.c` alike and run
`scripts/build-lem-wasm.sh`**. Time things in the app (`kit/speed.e2e.ts`); prove the same land there
(`kit/same.e2e.ts`).

**Stage 3 (colour from causes, `PLANET_REALISM_BLUEPRINT.md`)**: plain faults and mountains done (D346, D347,
D350); grain and deserts measured, not built (D348, D349).

**The Earth's fine pattern is in the app** (D352, D368, D369; `stage3/finer/build.sh` remakes its data).
After a change to the land's colours make its data again (`scripts/build-earth-pattern.ts`).

**Try colour rules with `scripts/stage3/s3.ts`** (a planet's
ground in Node), judge on the Earth (`scripts/measure-ground.ts --variant rivers`: 62 %, error 41; `--dump` for
`stage3/bykind.py`), then look once in the app.

**The planets beside the Earth** (16 planets): land 30 % (the Earth 29); islands about two thirds of the Earth's;
great rivers half; the measures in D338.

**Open, with what each needs** (none has a known cheap mend):

| What is missing | Known cause | Entry |
|---|---|---|
| Small hilly islands by the shore (some 60 a planet) | the land by the sea has no structure at 20 to 100 km | D324 to D326, D336 |
| The ice age's islands, fjords, lakes (a quarter of the Earth's) | no ice that carves; land has no valleys for it | D327, D329 |
| Great rivers half the Earth's | continents climb steadily inland; rain in the wrong belts | D339, D340 |
| Trenches too many at sea, too few at continents' edges | no rule found; costs no islands now | D307, D331, D332 |
| From space: no grain within a kind of land | causes the engine lacks, not the land's shape | D348 |
| Lake shores straight in places | the water's 20 km cells | D338, D342 |
| Close in, the sea floor has straight lines and wedges (atlas colours) | the foundation's cells, trenches as strokes | D344 |
| Seas 2 to 5 °C too cold in the northern subtropics; the ice age hardly grows ice | the temperature model | D340, D327 |

**Tried and not kept** (do not try again without a new idea): ranges squeezed up along trenches (D305); the sea
behind an arc, four forms (D322, D329); rivers filling gulfs (D326, `gulf-final.patch`: a more solid look; the
user left it out); a truer shelf, sharper cells (D324, D326); ice carving, three ways (D327); more
plumes (D334); unclaimed cells as sea floor (D331, `holes-final.patch`: true, no gain); more arc crust on
continents (D332); wetter interiors (D339); nineteen settings and four structures of the rain model (D340,
`rain-trials.patch`); rifts on land (D329: adds little). The patches are in `docs/research/planet-realism/scripts/`.

**Lessons that cost much to learn**: a rule of the plate history that looks right at the cells can break the
plain view (D305); a number can like a wrong look (D312): **the user's eye outranks it**; what is seen in the app
is the judge: looking there found three plain faults in an hour (D337, D338, D341), long studies none.

**The user's choices**: the smoother coasts of D313; **results must be worth their usage (4 December: see "Usage")**; **5 December: the gulf
rule left out; rivers on the map get small bends drawn by lot** (made-up shapes against D194, knowingly; drawn
only, so kept planets show them too).

**Dropped, knowingly**: the ice age's shapes; a new rain model; great river basins; trenches at sea; the seas'
temperature; more hotspot groups; the supercontinent event's mark.

## The rest of the software (the user's wish of 6 December 2026)

- **The point of the software (the user, 10 December): the user invents, the software builds.** Tools for whatever
  the user imagines, fast and frictionless; no ideas of the software's own (no "drone ports"), nothing made unasked,
  never in the user's way. Templates only for the makers, of common real parts (a beach, row houses), as starting
  points (D388). Judge every feature by this (D387).
- Interface, Earth maps, tools, presentation, export. Planet work only as the user asks.
- Find faults by looking, in a test browser (`e2e/_*.mjs`, D353).
- Posters of own maps: the picture alone, any size, zoomable (D354, D360, D375).
- **The terrain view matters most to the user** (the Earth's: D355 to D360; planets' close-ups: D433). Judge
  a change at the user's map size (1,916 × 1,118), first visit, zooming out, in pictures.
- **Story line** (plan D377, `docs/STORYLINE_PLAN.md`): built (D378, D379, D623 to D652). **Little weight on
  alternative timelines** (the user, 9 December).
- **Disasters**: done (D361–D367); pictures: `docs/research/disasters/`.
- **Flat maps** (plan D380, `docs/FLAT_MAPS_PLAN.md`): done (D381 to D386); its "later" list built (D631 to D647;
  three costly steps not wanted, 20 December).
- **City maps** (design D387 to D389, `docs/CITY_MAPS_PLAN.md`): steps C0 to C6 done (D390–D427); since then
  speed, part exports, its test `e2e/city-maps.e2e.ts` (D428–D431). Real cities: `docs/research/city-maps/real/`.
- **The globe** (D443 to D448, `docs/GLOBE_PLAN.md`): done. 60 fps first. A program reads 16 pictures at most
  (D437: Direct3D; the build's `check: globe`, 4 minutes).
- **Views and links (the user, 11 December; plan D438, built D439 to D442, `docs/VIEWS_AND_LINKS_PLAN.md`)**: a view is a way to see a
  map (the View button, top right: map, terrain, globe) and changes nothing of it; the globe is a view, not a studio.
  Maps connect only by links the user makes, **any map to any map** (D450; a right click on a map: rename, copy,
  link, delete); the globe zooms out only as far as they lead. The projects are a popup at the start.
- **Custom solar systems (D451)** start blank: the user adds stars, planets, moons.
- **Galaxy maps (D434, D435, D487)**: 3D photographs. **Galaxy Studio** (D488, `docs/research/galaxy-studio/`):
  another session's (leave it alone); steps 1–5c done (D489–D491, D900–D908).
- **Star maps with borders (D452 to D482, `docs/STAR_MAPS_PLAN.md`)**: flat, in light-years, a screen of their own
  (`src/ui/star/`); beside the 3D star maps (D110). Both kept (19 December).

## The user

- Not a programmer, and reads little. **Short answers in plain words.** The result first; a list or a small table;
  no jargon, no file or function names unless asked. A status update is one sentence.
- For anything that is seen, **send pictures** (before and after, beside the real Earth), not descriptions.
- Say plainly what was checked and what is a guess. Promise nothing that is not checked. Report faults found, also
  ones not asked about.
- Never remove or break a feature. Planets and maps kept in a project never change by themselves.
- Ask only for decisions that are truly the user's; otherwise recommend and carry on. Do not stop early.
- Answer a side question shortly and carry on. No effort on the example projects (18 December).
- Private: the user's name, email and project are never sent to outside services. No secrets in commits.

## What the user wants from planets

- Invented planets that pass for real ones, in the satellite view **and in the plain view** (land, sea, coast,
  rivers, lakes), from physical causes: plates, erosion, climate. The foundation matters most.
- No made-up texture to fake detail (D194). No shape without a cause in the planet's history.
- Only what helps on the test against the real Earth is kept; what was tried and not kept is written down.
- Planning before building when the work is large or uncertain: measure first, say what is known and what is not.

## The routine

- **Small steps; commit and push after each one.** Every step: tests, a decision entry in `docs/DECISIONS.md`
  (why, what, what was measured, what was tried and not kept), `docs/DEVELOPMENT.md` brought up to date.
- **Fast checks only** (the user's wish, 9 December): type check, `npm test`, build, and a look in the test browser
  at what changed. **No Windows builds and no long suites** (`sh scripts/check-all.sh`) unless the user asks; push
  with `[skip ci]` in the commit's title. (By hand, 45 minutes; the installer alone 5 with `-f "inputs[check]=installer"`; the Mac: `mac.yml`. `gh api -X POST
  repos/naregdemirjian/MapMaker/actions/workflows/windows.yml/dispatches -f ref=<branch>`.)
- Only `gh api` works here (no `gh pr`, `gh run`).
- Never commit `e2e/_*.e2e.ts` (scratch tests). Never use git commands that throw away uncommitted work.
- Run long checks on a snapshot (`git archive HEAD | tar -x` into a scratch folder, `node_modules` linked,
  `data/` copied) and commit exactly what was checked.

## Usage (the user's wish of 4 December 2026)

Results must be worth what they cost.

- **Prefer work whose result is seen in the app.** Before any study say in one line what a user could see from
  it. A study gets a budget set beforehand: two trials. If neither moves the mark, stop and record it in a few
  lines.
- **Short records**: ten lines for a thing not kept, under forty for a thing kept.
- **One run before, one after.** Fix the planet, the places and the sizes before photographing or measuring.
- **This file stays under 2,300 words.** The history is in `docs/DECISIONS.md`.
- **One session carries on through the steps** (the user, 10 December).
- A change to looks alone (colours, lines on the map) needs the Earth test and one planet in the app, not 16
  planets through the chain. The bench is rebuilt only when something must be measured.
- Not worth doing: hours for a difference a user would hardly see.

## Working fast

- Long runs go in the background; carry on meanwhile and wait with one `until ...; do sleep 60; done` loop.
- Measure before changing, and set the pass marks from the Earth before trying anything. Then one change at a
  time. No long rounds of tuning: if a few tries do not move the mark, stop, record it, and think again.
- Delete old snapshots and bench outputs from the scratch folder; give `rm -rf` plain paths, not shell variables.
- Heavy test files one at a time (`--test-concurrency=1`) if memory is short.

## Planet work

- **One planet says nothing.** The plate history is chaotic: the same seed with a setting a twentieth different is
  another planet, and Node and the app make different planets from the same settings. Judge every change on 16
  planets, before and after, and on the Earth as test planet. Look at looks in the app; measure in Node.
- A change to the laws is a new version of its stage, so kept planets stay as they were (the tectonics stage is 15,
  the relief's version 10; D269). Colours are not kept: a kept planet's look from space follows the app's (D341). A relief kept by a version before stays in use (D308). New laws of the plate
  history are for the second calculation's worlds with water only (`weldOf`, `graded`): every other world keeps
  the laws before, and a pinned history proves it.
- **A rule of the plate history is judged on the plain view through the whole chain** (16 planets, `chain.sh`,
  `measure.py`), not at the cells alone (D305).
- **Sixteen planets are too few to tell two rules of the plate history apart** (their middles wander by a land
  mass): use 64 at the foundation's cells (`scripts/phase1/p1.sh`, 2 minutes), then 16 through the whole chain.
- Do not edit `src/` while bench runs are queued (each run reads the sources when it starts).
- A plate is what moves as one: the history numbers welded plates apart (D299). Count them by their motion
  (`scripts/phase0/world.ts`).
- The water of a planet at 5 km takes 6 GB of memory: one at a time, and nothing else heavy beside it.
- **Coasts, lands and rivers are judged first on the real Earth's land through our relief, beside the real
  Earth** (D310; the user's wish): numbers and a picture of the same places (`earth1.sh` in D310's notes,
  `scripts/phase4/coastscales.py`, `mouths.py`, `sheet.py` with `REGIONS='110,5;15,42'`); then on the 16 planets.
  Nothing reasoned from the planets' numbers alone is built: D309's plan was, and the Earth test showed it wrong.
- **Looks are judged in the app itself too**: `kit/looks.e2e.ts` makes a planet there and photographs its three
  looks at three sizes beside the app's Earth (8 minutes). The bench's pictures draw the engine's water; the app's
  maps draw a planet's rivers by their own routine (D337) and its lakes from the water at 20 km (D338).
- **The measuring bench** is rebuilt in a scratch folder with
  `sh docs/research/planet-realism/kit/setup.sh <scratch folder>` and the
  Earth's mapped rivers, lakes and plates for the yardstick with
  `kit/fetch-earth.sh <scratch folder>`. The quick interface run of the planet steps: `python3
  docs/research/planet-realism/kit/make-quick.py`, then run `e2e/_quick.e2e.ts`.
