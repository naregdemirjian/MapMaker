# Step 5a's kit: many bodies, tried

The drawing of further suns, balls, their shadows, neighbours' light and the rings' light, as a patch (`trial.patch`) for a
scratch copy; the photographer; the scenes; the table of costs; the sheets. What it showed and how to build it in the app:
`../../step5/BRIEF.md`. Nothing here is in the app.

**A copy with the trial** (the patch was made on `1cfed5b0`; its new file, `src/globe3d/bodies-frame.ts`, takes the numbers of
`src/globe3d/bodies.ts` to the drawing; the other four are `shaders.ts`, `renderer.ts`, `scene.ts`, `view.ts`), from the
repository's folder:

    mkdir <copy> && git archive 1cfed5b0 | tar -x -C <copy> && ln -s "$PWD/node_modules" <copy>/node_modules && cp -rn data <copy>/
    (cd <copy> && patch -p1 < "$OLDPWD/docs/research/globe/overhaul/kit/bodies/trial.patch" && node scripts/build.mjs)

On such a page `window.__globe.trialBodies({ own, home } | { pair } | { real: 'jupiter' } | null)` puts bodies round the world
in view (`own`: a solar system as the app keeps it, `home`: which body the world is; `pair`: two suns by the planet's lot;
`real`: a planet's own moons; `without: ['balls', 'lamps', 'shades', 'rings', 'points', 'air']` leaves parts out).

**The pictures** (`photographer.mjs`; the head of the file says all it can do). A planet is made once and kept in the folder
`KEEP` names; `RELIEF=1` makes its land in detail first (three minutes more, once):

    KEEP=<folder> RELIEF=1 node photographer.mjs <copy> <out> 5073 "sim:-" scenes.mjs
    KEEP=<other folder> node photographer.mjs <copy> <out> 5081 solar real.mjs

`STAY=<folder>` keeps it open for more: put `{"shots": "<file>", "only": "2,3a", "size": "958x559", "out": "<out>"}` as a `.json`
into that folder. A scene is `{ name, bodies, time, when, cam }`: `when` finds the moment (the finder, `meet`, or an angle passed),
`cam` the camera, both in the globe's own axes. Settings stay from one scene to the next. The first picture with rings has
plain stripes (the rings' own picture comes late): take it twice. Port 5061 is refused by browsers. `midway.mjs` finds the
moment when a moon throws both its shadows on the disc.

**The costs**: `{"time": "<times.mjs>", "size": "640x373", "rounds": 8, "n": 2}` in the same way, nothing else running; then
`python3 -I costs.py <out>/costs.json` (the least of each half's samples: other work on the computer only ever adds time).

**The programs**: `node --disable-warning=ExperimentalWarning programs.mjs <repository> <copy>`: is a world without neighbours
drawn by today's programs letter for letter, and how many pictures does each read. **The same to the last dot**: `same.mjs`
(scenes without neighbours) on the copy and on an untouched one, each with a fresh start and a copy of the same project;
then `../air/same.py <before> <now>`.

**The sheets**: `python3 -I sheet.py <layout.json> <out.jpg>` (the photographs are NASA's and others', by the numbers in the
captions, from images-api.nasa.gov; not kept here).
