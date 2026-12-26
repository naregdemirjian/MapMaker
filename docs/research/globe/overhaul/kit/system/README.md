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

## Step 6b: the same in the app (`app/`, `flights.ts`)

`node flights.ts [<root>] [<systems>] [<width over height>]` works out some 250 flights between the worlds of random systems and says
what is in the picture on them (seconds; how long nothing, how long only points; how fast it turns; how fast what it goes by crosses
the picture; what the planning costs).
`LIST=1`: every flight of the kit's own system; `TRACE="asta 1008 1001"`: one of them step by step; `SIZES=enlarged`: with the worlds
enlarged, as the app has them where the whole system is seen.

`app/app.mjs` opens the app itself, as a user has it, on a project it makes once (`app/made.ts`: a system of eight bodies, one of two suns,
one without a star, an empty one, one of ten planets to open in a row; step 7's: `chain`, a system linked on to a star map and a galaxy, and three
at three places of that galaxy; `real`, at a real star; `earths`, maps of the real Earth as planets; `home`, the real Earth's own way out), goes to the Globe view and waits for jobs in a folder:

    KEEP=<projects> USER_DIR=<browser's folder> node app/app.mjs <root of a built copy> <out> 5131 <box> asta,twins,empty,dark &
    sh app/job.sh <box> <name> '{"run": "<this folder>/app/tour.mjs", "args": {"steps": [{"map": "The Asta system"}, {"fly": "Kesh", "shot": "kesh"}]}}' 200
    sh app/job.sh <box> <name> '{"reload": true}'  after a new build;  '{"quit": true}'  at the end

| Job | What it makes |
|---|---|
| `app/tour.mjs` | one step after another: `map` (a map opened), `fly` (a name in the list clicked; null: the whole system), `sizes`, `click`, `wait`, `shot` (a picture of the page); how long each took |
| `app/frames.mjs` | a flight picture by picture, the page's clock moved on by hand: what a fast card shows, on a slow browser, and as sharp (`sharp: false`: as sharp as this browser would; keep `fps` at 60: at 30 the view takes it for a slow card); `click2`: a second click on the way |
| `app/jumps.py` | in such a flight's pictures: every frame that differs from the one before by far more than its neighbours do |
| `app/film.py` | one film (mp4) of such flights, one after the other |
| `app/beside.mjs` | the world the camera is at with another one behind it (Nive before Oro; a planet and its two suns) |
| `app/sheet.json`, `app/more.json` | the two sheets of `step6/app/`: which pictures, with their captions (made by `../bodies/sheet.py`) |
| `app/held.mjs` | what holds the page on flights, live: every task over 50 ms by the app's own work in it (the browser's trace; `../tasks.mjs`), the longest by name |
| `app/memory.mjs` | every picture on the card, by its size, while one world after the other is flown to, or one map after the other opened (`then`) |
| `app/same.mjs` | (step 7) views taken alike on two builds, each on its own copy of one project, for the dot-by-dot comparison (`../air/same.py`) |
| `app/turns.mjs` | (step 7) the same turn and the same wheel by hand, on the globe at each level of the way out and in the maps' own views: pictures a second, the app's own work a picture, its longest pieces |
| `app/skies.mjs` | (step 7) the sky towards directions told on the galaxy's axes, the picture alone, once the place's sky is there; or today's in its place |

A flight along the links: `app/frames.mjs` with `"to": {"out": 2}` (the second map outward) and `"to": "Tirra"` home again; the list of worlds must be open.

`VIEW`, `DPR`: the page's size; `CLOUD_WIDTH`: a smaller picture of the clouds (4 of them at 8,192 do not fit a software browser's
patience); `LOOK=<port>`: a second program may look into the page while a job runs. In a software browser a flight lasts longer than on a
card (its clock moves on a tenth of a second a frame at most).
