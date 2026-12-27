# The overhaul's kit (D1000)

The globe as it is, photographed, and the first trial of the aim. All in the test browser, which draws in
software: nothing here says anything about speed. Each planet takes about 90 seconds.

**Today** (from the repository's root, after `node scripts/build.mjs`). Each run makes a planet in the Planet
Studio (seed 7, 200 million years of plate history), uses it for a map and photographs the studio, the map, the
View menu, the globe as a map and as a photograph, the views of "Go to", the camera's menu and the Look sheet.

    node docs/research/globe/overhaul/kit/planet.mjs <out> 4861 earthlike - '{}'
    node docs/research/globe/overhaul/kit/planet.mjs <out> 4862 giantstar - '{"starMass":1000,"distance":0}'
    node docs/research/globe/overhaul/kit/planet.mjs <out> 4863 lava lava '{}'
    node docs/research/globe/overhaul/kit/planet.mjs <out> 4864 scorched scorched '{}'
    node docs/research/globe/overhaul/kit/own.mjs <out> 4865

(The fourth argument is a preset of the Planet Studio or `-`; the fifth, slider positions from 0 to 1000.
`own.mjs`: a solar system of one's own with a red giant, two planets and a moon.)

**The trial** (`trial.diff`: the star as it is, the heat's glow, stand-in clouds; some 50 lines in six files of the
globe). In a scratch copy, never in the repository:

    mkdir <scratch> && git archive HEAD | tar -x -C <scratch> && ln -s "$PWD/node_modules" <scratch>/node_modules
    (cd <scratch> && patch -p1 < "$OLDPWD/docs/research/globe/overhaul/kit/trial.diff" && node scripts/build.mjs)
    ROOT=<scratch> node docs/research/globe/overhaul/kit/planet-aim.mjs <out> 4871 earthlike - '{}' '{"clouds":1,"adapt":1}'
    ROOT=<scratch> node docs/research/globe/overhaul/kit/planet-aim.mjs <out> 4872 giantstar - '{"starMass":1000,"distance":0}' '{"clouds":0,"adapt":1,"subK":8500,"nightK":790,"even":0}'
    ROOT=<scratch> node docs/research/globe/overhaul/kit/planet-aim.mjs <out> 4873 lava lava '{}' '{"clouds":0,"adapt":1}'

The last argument is the trial's own settings (the page's `window.__proto`): `clouds` 1 lays the Earth's cloud
picture over the planet; `adapt` 1 lets the eye adapt wholly to the star's light, 0 is a camera set for the
Earth's daylight; `glow` multiplies the heat's light; `subK`, `nightK`, `meanK` (kelvin) and `even` (0: the
ground's own day and night, 1: evened out by thick air) give the heat by hand, here from the Planet Studio's own
readouts. In the environment: `AIR=0` (no air), `EXPO=<stops>`, `WIDE=1` (a wide view with the sky).

**The sky**: `python3 docs/research/globe/overhaul/kit/make_sky.py <folder> 7` (two minutes; needs numpy and
Pillow). It writes `stars-glow-2k.webp` and `stars-points.bin` in the form the globe reads, and `preview.jpg`.
To see it on the globe put the two files into `<scratch>/data/globe/` before building there (the build copies
`data/` into `dist/ui/data/`: a file changed after the build is not seen).

**The sheets**: `python3 docs/research/globe/overhaul/kit/sheets.py <today's shots> <the trial's shots> <the
overhaul's folder>` (the trial's shots named as the script names them).

**What the trial is not**: nothing of it is in the app. Its clouds are the Earth's; its heat is given by hand; it
has no settings; the star's face is the Sun's photograph in another colour.

**A step's pictures, before and after** (from step 1 on; each run starts a server and a test browser of its own,
at 1,916 × 1,118, 21 June 2026 at noon; the last argument is the camera: `eye`, `true` or `visible`):

    node docs/research/globe/overhaul/kit/earth-views.mjs <out> 4801 eye
    node docs/research/globe/overhaul/kit/solar-views.mjs <out> 4811 eye
    node docs/research/globe/overhaul/kit/planet-views.mjs <out> 4814 giantstar - '{"starMass":1000,"distance":0}' visible,eye,true
    python3 docs/research/globe/overhaul/kit/step1-sheets.py <shots before> <shots now> docs/research/globe/overhaul/step1 [<shots as joined before D1006>]

`earth-views.mjs`: the Earth's six views of "Go to", city lights at night, an eclipse of the Sun (from space, from
the ground, before totality) and of the Moon. `solar-views.mjs`: six real planets and five views far out.
`planet-views.mjs`: a planet made in the Planet Studio as `planet.mjs` makes it, whole, from low orbit, looking down
and at sunrise, under each camera named, at 12:00 of its own clock (an invented planet's clock has no date: two runs
on one day give the same pictures dot for dot, on another day another sky; all but a run's first shot, `look-` of
its first camera, which is of the view as the globe opened and goes by the minute of the run). Since D1006, where its star is large in
its sky: the planet before its star's face (`before-star`) and the star's edge beside the whole planet
(`star-edge`); and the star's face where the camera is set for it (`star-face`: a small star through a long lens
under the eye; any star under True brightness at the setting it works out, which it logs). With `SIZES=1` it also
saves `before-star` as stills 320, 640, 1,280 and 2,560 dots wide (`size-<width>`): a look must be the same at
each (a star's spill is, measured; one that went by the copies' share of the picture's width was not).
They wait for the eye to settle (`window.__globe.settled()`). Two runs at once went well here; a run takes three
to five minutes. `step1-sheets.py` cuts the globe's own picture out of each shot and lays before and now side by
side with captions (sheets 2,000 dots wide, single pictures 1,000); with a fourth folder (the same shots from the
app as joined before D1006: `git archive <commit>` into a scratch folder, built there, this kit's `planet-views.mjs`
copied in) sheets 1 to 3 get a middle column; `ONLY=1,2,3` makes those sheets alone. A later step copies it and
names its own shots. **The far views' thin orbit line** (the app's own, over the picture) came out half a dot
differently in runs after 14:00 world time than in the morning's, in the app as joined just the same (the cause was
not looked for): compare far views with shots of the same hours. **The window's layout changed on 22 December**
(the interface's wider left panel, taken in after D1006): the globe's picture now lies at 352 to 1,562 dots across
the window (it was 282 to 1,562), so the sheets' `BOX` fits step 1's shots only. A later step sets its copy's
`BOX` anew and photographs its "before" in the app as it then stands; shots from before and after that day cannot
be laid dot on dot, the globe's own stills can (`SIZES=1`: the same in the joined app, measured).

**Hot planets** (step 2, D1008): `heat-views.mjs <out> <port> <name> <preset or -> '<sliders>' [cameras] [glows]` makes
a planet as `planet-views.mjs` does and photographs it where its heat shows: whole, the middle of its day, dusk,
evening, dawn, midnight, straight down and low over each (`down-noon`, `low-night` …), before its star's face. With
`SHOTS='eye:1:whole,noon;eye:8:whole;visible:1:noon'` only those (camera:strength:views; the strength of "Heat glow":
0 off, 1 true, to 64); `LOCKED=true|false` sets "Always one face to the star"; `PANELS=0,1,8` photographs the Look panel
at those strengths; it runs in a build from before the step too (no setting there). The step's planets:

    SHOTS='eye:1:whole,noon,dusk,low-noon' node docs/research/globe/overhaul/kit/heat-views.mjs <out> 4771 lava lava '{}'
    LOCKED=false SHOTS='eye:1:whole,dusk,dawn' node docs/research/globe/overhaul/kit/heat-views.mjs <out> 4772 turning lava '{}'
    SHOTS='eye:1:whole,dusk,low-night' node docs/research/globe/overhaul/kit/heat-views.mjs <out> 4773 giant - '{"starMass":1000,"distance":0}'
    SHOTS='eye:1:whole,midnight,sunrise' node docs/research/globe/overhaul/kit/heat-views.mjs <out> 4774 thick hothouse '{"radius":1000,"distance":250}'

(And the lava world farther out: `mild170`, `mild310`, `mild560` with `{"distance":216}`, `168`, `120`: times the Earth's
light.) Four at once went well here (three to six minutes). `step2-sheets.py` lays them out; its first lines say which
folders it takes, the head of each sheet which shots.

**Step 3's preparation** (clouds and air; `../step3/BRIEF.md` says what came of it; the clouds as built are at this page's end). In `clouds/`,
run from the repository's root; what is fetched (NASA, ISCCP) goes to the folder named, never into the repository:

- `measured.py`: what the Earth's clouds measure; `fields.ts` and `cover.py`: the app's own climate of the Earth and the rule
  for how much cloud where, against the satellites; `shapes.py`: widths, stretch and share of a cloud picture; `weather.py`:
  the made-up weather, beside NASA's. Each file's first lines say how to run it.
- **The trial on own planets**: `trial.diff` (clouds on them through the Earth's drawing; the heavier drawing for timing), made
  against the app of 23 December. In a scratch copy, as "The trial" above, then

      ROOT=<scratch> node docs/research/globe/overhaul/kit/clouds/trial-planet.mjs <out> 5086 desert
      ROOT=<scratch> FULL=1 REUSE=1 node docs/research/globe/overhaul/kit/clouds/trial-planet.mjs <out> 5086 desert time

  (three and a half minutes; the second times it. Port 5061 is refused by browsers.) It calls `planet.py`: a planet's own climate
  made into its weather.
- `step3-before.py <shots> <out.jpg>`: the sheet of the eight worlds as they were before the step.

**The light as built** (D1020 to D1026; pictures in `../light/`). A scratch copy of the app as it is, built, with
`node kit/light/readout.mjs <copy>` run on it first (it lets a still's light be read as numbers; it replaces `readout.diff`, which
fitted the app of 23 December only). Then, each with a port of its own:

    node kit/light/light-dump.mjs <copy> <out> 5130 kit/light/shots-epic.json      (also shots-more, shots-looks; shots-earth, shots-solar with the word solar last)
    python3 kit/light/table.py <folder holding epic/20151022100451.jpg> <out before> <out now>      (the table beside NASA's)
    node kit/light/looks-shots.mjs <copy> <out> 4981                 (every look on a map with borders, the example "The End of Empires")
    GO=photo node kit/light/own-shots.mjs <copy> <out> 5141 'dry=desert;earth4=earthlike'      (own planets, their lit side)
    MAPLOOK=1 TOD=1200 node kit/light/own-shots.mjs <copy> <out> 5142 'earth4=earthlike'       (the flat map, "Your map", "Photo")
    LON=-83 python3 kit/light/map-colours.py <flat.png> <map.png>    (LON: the longitude the globe's picture says it is over)
    node kit/light/earth-map.mjs <copy> <out> 5301; python3 kit/light/earth-map.py <out>/flat-map.png <out>/map.png     (a new Earth map, flat and on the globe)
    node kit/light/light-time.mjs 5201 <copy before> <copy now>      (speed, alone on the computer; five minutes)
    python3 kit/light/light-sheet.py kit/light/sheets/2.json         (a sheet from its list; `<scratch>` in the lists is the folder of the stills)

The other views (the Earth's, the trial stars, the hot worlds) are `earth-views.mjs`, `planet-views.mjs`, `heat-views.mjs` as above,
once in a copy of the app before and once in a copy now. NASA's pictures are named in the sheets' captions.

**The light's trial** (why the globe is paler than photographs; `../step3/BRIEF.md`, section 0; nothing of it is in the app). In
`light/`: `trial.diff`, made against the app of 23 December, for a scratch copy as "The trial" above; its switches are in the
copy's `src/globe3d/try.ts` (`globalThis.__try = { film: 0 }` in the page shows today's curve, and so on for each part). Then:

    node docs/research/globe/overhaul/kit/light/light-dump.mjs <scratch copy> <out> 5130 docs/research/globe/overhaul/kit/light/shots-epic.json
    TOD=1200 MAPLOOK=1 LAMP=1 node docs/research/globe/overhaul/kit/light/own-shots.mjs <scratch copy> <out> 5131 'earth4=earthlike'

The first keeps each still with its light before the curve, as numbers (`shots-earth.json`, `shots-solar.json` with the word
`solar` last: the other views). `after.py` lays them beside NASA's, `film.py` holds the curves, `map-colours.py` says how true
"Your map" is, `sheet.py` makes the sheet. For the same stills of the app as it is, a second copy with `readout.diff` in place of
the trial (it only reads the light). Two at once went well here; a minute or two each. `light-time.mjs <port> <copy> <copy>` runs the
app's own speed test in both, turn about (alone on the computer; three minutes).

**Step 3a, the clouds as built** (D1060 to D1064; pictures in `../step3/`, sheets 1 to 8). From the repository's root (`kit/` below stands for
`docs/research/globe/overhaul/kit/`), the app built (`node scripts/build.mjs`); each run a port of its own. The test browser draws in software: a cloud picture 8,192 dots
wide takes it a minute and a half, so `CLOUD_WIDTH=4096` where the widest is not the point. `OWN_CLOUDS=0` switches own
planets' clouds and the fine shapes close in off for a page (a "before" without a second copy of the app).

    node kit/clouds/earth-spec.ts <weather.json>                     (the app's own climate on the real Earth's land, for the trial)
    CLOUD_WIDTH=8192 node kit/clouds/earth-trial.mjs <out> 5321 kit/clouds/shots-quick.json <weather.json>     (made-up weather over the Earth's ground)
    node kit/clouds/earth-trial.mjs <out> 5322 kit/clouds/shots-quick.json                                     (the app's Earth, the same views)
    python3 -I kit/clouds/nasa-view.py <mosaic.jpg> <lat0,lon0,lat1,lon1> <lon> <lat> <km up> 58 1200 700 <out.png>     (NASA's mosaic through the same lens, straight down)
    python3 -I kit/clouds/beside.py <out.jpg> <a cell's width> "caption=path|caption=path" ...                  (a sheet, a row an argument; "@disc" after a path fits its planet to the row's first)
    CLOUD_WIDTH=4096 node kit/planet-views.mjs <out> 5330 <name> <preset or -> '<sliders json>' eye            (an own planet by kind: whole, lit-face, down, low-orbit, sunrise, look)
    node kit/clouds/cloud-time.mjs 5411                              (what clouds cost, the Earth's and an own planet's; alone on the computer, six minutes)
    node docs/research/control-room/globe-opens.mjs <root> <out> 5341 earthlike,volcanic,desert,ice,gas,moon,sim7     (the control room's seven, as they open; its script, read only)

NASA's mosaics are Worldview's snapshots (`wvs.earthdata.nasa.gov/api/v1/snapshot`, the layers
`MODIS_Aqua_CorrectedReflectance_TrueColor` and `VIIRS_SNPP_CorrectedReflectance_TrueColor`, a box of latitudes and longitudes, a
day); the whole Earth's are EPIC's. Fetched into a scratch folder, never into the repository; the sheets' captions name them.

**Step 3c, the air of every kind of world and the day's edge** (D1065 to D1073; sheets in `../step3/air/`). As above: from the
repository's root, the app built, a port a run. `air/air-views.mjs <copy of the app> <out> <port> <world> <shots.json>` takes stills
(`<name>.png`, and `<name>.json` with the air's numbers) of the Earth (`earth`), the solar system's map (`solar`), a quick planet
(`quick:gas`) or a Planet Studio planet (`sim:hothouse`, `sim:-|{"pressure":833}` for sliders); a shot's view is given against the
star (`sun`: degrees from the place under it, distance in radii, lens; `low`: the same from low orbit, with km up, pitch and a turn
from the star), so the same list serves every planet. `trial` in a shot hands the page's `__globe.trialAir` other gases, pressure or
gravity than the planet's settings hold (a methane world: the Planet Studio has no control for methane yet). `ONLY=lit,half`
takes only those shots; `SEED`, `OWN_CLOUDS`, `CLOUD_WIDTH` as for the clouds' scripts.

    node kit/air/air-views.mjs . <out>/hothouse 4921 sim:hothouse kit/air/shots-kinds.json          (a kind of world: lit, half, crescent, the ring of air, low orbit by day and at the edge, "Your map")
    node kit/air/air-views.mjs . <out>/titan 4914 sim:inactive kit/air/shots-kinds-titan.json       (Titan's air on a planet; shots-kinds-early-earth.json: the early Earth's)
    node kit/air/air-views.mjs . <out>/blue 4924 'sim:-|{"starMass":946,"distance":966}' kit/air/shots-kinds.json     (a hot blue star's world; sim:tidally-locked: a red dwarf's)
    node kit/air/air-views.mjs . <out>/earth 4884 earth kit/air/shots-day-edge.json                 (the Earth's day's edge: with, against and across the light, from afar, the ring)
    node kit/air/air-views.mjs . <out>/own 4917 sim:- kit/air/shots-own-edge.json                   (an own planet's)

    node kit/air/air-views.mjs . <out>/eclipse 4942 earth kit/air/shots-eclipse.json                (a total eclipse from the ground: toward the corona, wide, straight up, and the same sky a day before)
    node kit/air/air-views.mjs . <out>/solar 4942 solar kit/air/shots-solar-same.json               (the real planets and the Earth: lit, half, low orbit at the edge)

Before and now: the same in a copy of the app before (`git archive <commit> | tar -x` into a scratch folder, `node_modules`
linked, `data/` copied, built; the script copied in, since it finds the app by its first argument). **Dot for dot**: `python3 -I
kit/air/same.py <stills before> <stills now> [<folder for the differences>]` says of each still "the same, dot for dot" or how many
dots differ, by how much and where. Compare stills (`shots-solar-same.json`: the eye starts from the day's setting for each), not
the screenshots of `solar-views.mjs` and `earth-views.mjs`: there the eye's opening hangs on the view before and on the moment
(Jupiter and Venus came out a tenth brighter or dimmer from one run to the next with nothing changed).

The sheets: `kit/air/tiles.py <step3 folder> <out>` cuts the credited photographs out of step 3's photo sheets onto tiles;
`kit/clouds/beside.py` lays the rows. Speed: `node kit/air/air-time.mjs <port> <copy before> <copy now>` (the app's speed test on
the Earth and a quick own planet in both copies, turn about, four rounds; alone on the computer, ten minutes; ratios only).

**Step 3d (clouds with height, D1080 to D1083).** The switch: `CLOUD_HEIGHT=0` before `air/air-views.mjs`, `clouds/own.mjs` or
`clouds/earth-trial.mjs` gives an invented planet's clouds as before the step (left out: as the app comes, with height);
`CLOUD_WIDTH=2048` its picture as on a lesser card, 8192 as on an able one (the scripts take 4096; the picture with height,
since D1087 a second one beside it, is half as wide, 2048 at least: judge the height at 8192). `clouds/shots-own-close.json`: an
invented planet's nine close views (a `low` shot's sixth number is the place's latitude; every shot at a fixed moment, as in
`air/shots-own-edge.json`, so that two copies of the app show the same place). `MOVING=1` before `air/air-views.mjs` adds two screenshots a view: at rest and as drawn on the move.
`NO_TWIN=1` before it gives each view as it is shown while the card still prepares the clouds' height (D1083: that part is in
programs of its own, given to the card when the eye first comes close).
`DEEP=1 LAYER=0|1 [REGION=w,n,e,s] node clouds/bake.mjs <weather.json> <out.rgba> 4096 9 <hours>` writes the weather's picture
with height as numbers (to read a fault dot by dot). `python3 -I clouds/nasa-fetch.py <out.jpg> <lat0,lon0,lat1,lon1> <day>`
fetches NASA Worldview's photograph of a box of the Earth on a day (credit: NASA Worldview, EOSDIS; VIIRS on Suomi NPP), to be
laid beside through `clouds/nasa-view.py`. The step's sheets: `../step3/height/`.

**Step 3e (the clouds with height right on Windows, D1085 to D1091).** `clouds/check-planet.ts <out> <port> [<root of a built copy>]`
(run with `node --disable-warning=ExperimentalWarning`): the Windows check's planet with its weather drawn here in a minute, by the
globe alone, its four pictures named as the run's artifact has them. `e2e/globe-weather-card.ts <out>` makes the check's weather's
pictures here as the card keeps them, layer by layer and copy by copy; `python3 -I clouds/card.py <a run's folder> <that out>` lays
them beside those a run read back from its card (the check reads them back by itself when the two planets part).
How the pace was measured: at the size asked about, nothing else running, one page, the same frame turn about with and without
`cloudsDeep` (`renderer.render(frame, quality, 8)`, then one dot read back so that the card has finished), the middle of five
rounds; and by which kind (`renderer.drawnBy`: in a smaller window the height begins closer in, and a view may miss it).

**What holds the page (D1165, D1166).** `node docs/research/globe/overhaul/kit/held.mjs 4841 '{"preset":"earthlike","seed":7}'`: a quick
planet's map opened for the first time (`"view":"globe"`: the globe; `"look":"map"` too: "Your map" on it), every task of the page's
own thread by function, and how the frames came meanwhile, while its rivers were made as well; `ROOT=<another built copy>` before
it for the app before a change. Its times hold for this machine and moment only: run the two copies one after the other, then the
other way round.

**Step 8 (use, D1200 to D1209).** Jobs for step 6b's photographer (`system/app/app.mjs`, `job.sh`: `{"run": "<script>", "out": "<folder>", "args": {…}}`;
each script's first line says its `args`), in `use/`: `looks.mjs` gives looks to worlds by the panel, as a user does, and photographs them from places and at
moments given, Undo and Redo between; `panel.mjs` the look's panel at its full length in one picture, for any world and any "Shown as"; `menus.mjs` what
"Go to" and "Camera" offer at every world, further out and standing on the ground; `settings.mjs` changes the settings of a look one by one and says which
change a dot of the picture under which "Shown as"; `films.mjs` makes short films by "Make the film" at the places given and lays their frames out;
`ringtick.mjs` ticks Rings from views where they cannot be seen and says where the camera goes; `historyclick.mjs` clicks the globe in History, on a border
under a change and beside it. The Windows check's part on rings, here in the desktop shell: `GLOBE_ASKED=rings GLOBE_ANGLE=swiftshader
GLOBE_READY_LIMIT=600 xvfb-run -a node e2e/globe-direct3d.e2e.ts` (two minutes; if nothing is said in the first 15 seconds the test driver has
missed the window: start it again). By itself:
`node docs/research/globe/overhaul/kit/use/walk.mjs <root of a built copy> <out> <port>`: from an empty project to a planet with rings, each click counted,
a picture at every step. (Alone, a world's look set by `window.__globe.set` lasts until the project next changes; in a system it does nothing: go by the
panel, or `setLooks`.)

**Step 9 (the ground in the light, D1220 to D1230).** `ground/README.md`: a photographer that keeps one world of the app open and takes shots, times and a new build as
jobs, so that a second look costs no second opening. The step's sheets (`../step9/`) are laid out by `bodies/sheet.py`.

**Step 10 (the last look, D1240 to D1254).** `use/hand.mjs`: a browser with the app that stays open and does what it is told, one line of script at a time:
`node docs/research/globe/overhaul/kit/use/hand.mjs <root of a built copy> <out> <port> <hand port> &`, then
`sh use/hand.sh <hand port> "$(cat use/hand-parts.js) await row('My map'); await fly('My planet'); await shot('there');"`. What the page says (errors, warnings) comes
back with every line. `hand-parts.js` has the ways about (a map's row, a flight to a world, standing on a place, the globe from so many degrees beside its star) and
the globe's own stills. Two of them on two ports show the state before and the state now side by side. `use/asked.mjs <root> <out> <port>`: the Windows check's way out here in two
minutes, with who had the globe drawn again how often while nothing moved: whatever asks for a drawing at rest sends the sharp picture to the soft one for half a second. `system/app/holds.mjs` (a job of `app.mjs`): what holds the page on
the way to the ground and up, in the panel of films, on the way outside, with other sizes, and at a new system's first star and planet. The pages of pictures (`../overview.jpg`, `../step10/`) are laid
out by `bodies/sheet.py`, its `W` set to 1916.
