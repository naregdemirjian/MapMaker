# Step 6a's kit: a solar system of one's own, flown through

The drawing of a whole system on the globe, tried: the patch (`trial.patch`) for a scratch copy, the photographer, the
jobs. What it showed and how to build it in the app: `../../step6/BRIEF.md`. Nothing here is in the app; the numbers it
stands on are (`src/globe3d/system-view.ts`, `src/ui/globe-system.ts`, `test/globe3d-system.test.ts`).

**A copy with the trial** (on `1cfed5b0`, with step 5a's patch first, `../bodies/`; step 5b's suns are not in it), from the
repository's folder:

    mkdir <copy> && git archive 1cfed5b0 | tar -x -C <copy> && ln -s "$PWD/node_modules" <copy>/node_modules && cp -rn data <copy>/
    cp src/globe3d/system-view.ts <copy>/src/globe3d/ && cp src/ui/globe-system.ts <copy>/src/ui/
    (cd <copy> && for k in bodies system; do patch -p1 < "$OLDPWD/docs/research/globe/overhaul/kit/$k/trial.patch"; done && node scripts/build.mjs)

(If step 6b has changed those two files since: take them as they were in the commit that brought this folder.)

**The photographer** makes a project once and keeps it (`KEEP`): the star Asta (body 1001), the planet Tirra (1002, the map
open) and its moon Pim (1003, no map), the desert planet Kesh (1004), the gas giant Oro (1005, no map) and its icy moon Nive
(1006); quick planets as maps. It then makes every world's pictures, timed piece by piece (`<out>/made.json`; `PROFILE=1`: what
holds the page still, in the log), and waits for jobs in a folder:

    KEEP=<projects> PROFILE=1 node system.mjs <copy> <out> 5123 <box> &
    sh job.sh <box> <name> '{"run": "<this folder>/flight.mjs", "args": {"from": 1002, "to": 1004, "name": "a"}}' 200
    sh chain.sh <box> 200 <name> <json> <name> <json> …      (one job after another)
    sh job.sh <box> <name> '{"reload": true}'  after a new build;  '{"quit": true}'  at the end

| Job | What it makes |
|---|---|
| `flight.mjs` | a flight's pictures: `frames` (moments from 0 to 1) or `film` (frames a second, for `ffmpeg`); `outside`: it starts from the system seen from outside; `to` 0: it ends there |
| `change.mjs` | the change of the world in full at one moment, drawn both ways, and what differs, in the sky and on the world |
| `outside.mjs`, `near.mjs` | the whole system; its bodies close up through a long lens |
| `cost.mjs` | what a frame costs along a flight, against the dearer of the two worlds |
| `memory.mjs` | how much of the card's memory a world's pictures take, and in how large pieces they are sent |
| `light.py` | from a film: how a world's light goes from point to ball to world, frame by frame |

On such a page `window.__system` is the trial's hand (`src/ui/globe-system-trial.ts`): what step 6b does in the app, done by a
script. Sheets: `../bodies/sheet.py`. Port 5061 is refused by browsers.
