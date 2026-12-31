# Step 1: the proof in the app, and the marks (the brief; 31 December 2026)

For the sub-session "Map Studio · land from the real Earth, step 1". Read first: `CLAUDE.md`, `docs/STREAMS.md`,
`docs/streams/map-studio.md` ("Where things stand", the 29 and 31 December lines; "What is yours"; "Notes"), then
`README.md` here (the design, every trial, what was looked up in the code, the kit), D4037 to D4039 in
`docs/streams/map-studio-decisions.md`, and `PLAN.pdf` here (pages 4, 5, 12, 13; D4039 comes before it).

## The aim

The user's goal: an invented planet's terrain map that looks as good as the Earth's terrain map in the app, at the
user's map size (1,916 × 1,118), from the whole world down to a valley. The way: the planet's land is built out of
real pieces of the Earth (the README's "design in short").

**Step 1 proves it in the app itself**: one planet the software made, whole, dressed in real pieces, looked at in the
app's own terrain view from the whole world down to the closest zoom; one map made by hand, second. At its end the
user gets a sheet of pictures and says: go on, or stop, and what is wrong (the review rounds, D4039). So what counts
is the look in the app's pictures, beside the Earth at the same scale. Rough edges that later steps mend are fine if
they are named; a look that only works in a trial picture is not.

## What to build

1. **The builder's core, in the app's own language** (the trial code is the model: `kit/dress2.py`, `kit/trialD.py`,
   `kit/trialE.py`): the choice of large real pieces (about 1,300 km; the planet's own shape trusted only above some
   600 km), each with its recipe (which real place, turned and mirrored how, cut where, the height factor), and the
   laying of any place at any cell size from that recipe. Rule `scale` (a piece keeps its own sea level); the stretch
   kept small (seen: 2.4 times looks false close in), pieces of about the right height preferred; no real place used
   twice near itself.
2. **On a whole sphere.** The trials were flat squares of 4,960 km. A planet is a ball and both ends are: the place a
   piece comes from and the place it is laid. A way that should work (yours to better): a piece lives in a flat plane of
   its own, in kilometres around its centre; a place on the planet is brought into that plane, turned and mirrored,
   and carried back out of the same plane around the real place's centre; the weights along a join are worked out once,
   coarsely, and kept with the recipe, so every finer level cuts along the same line. Poles and the date line must be
   whole. The open sea floor far from any land stays the planet's own for now (step 5).
3. **Where the heights come from, with no new data**: for the choice and the far view, the app's shipped Earth (cells
   of 10 km); finer, the Terrain Tiles through the Earth map's own local data service (to zoom 12), which keeps what it
   fetched. The Earth map itself is drawn from exactly these two, so "as sharp as the Earth map at the same zoom" is
   the mark. (Step 2's packed library later takes the place of the tiles down to 1 km.)
4. **In the app**: the dressed planet shown in the terrain view at every zoom. The README's "Looked up for the plan"
   says where: the relief (`makeRelief`; a relief of another maker is shown and everything else follows its heights),
   and the close-ups, which today never read the relief and run the erosion model again (a provider of the new land
   there, with a key of its own). Find the least way; the closest zooms may be worked out only where looked at.
   **A choice that is off unless turned on** (for this proof a plain switch where a planet's relief is made is enough;
   say where it is): no kept planet or map changes by itself, not one height. If a version number must be new, claim
   it first (`docs/streams/CLAIMS.md`).
5. **The richer shading** (D359) for the dressed planet, as the Earth map has it: it is kept from planets by one line
   (`src/domain/commands.ts`, near "D359"). Turn it on for the dressed land only, or say why not.
6. **A map made by hand**, second: a quick planet (cells of 20 km) or a sculpted one, dressed the same way with the
   outline followed more closely. If time is short, this is the part to cut down, not the software's own planet.
7. **The marks' kit** (the PDF's page 13): one command that rebuilds test regions of the real Earth without any piece
   from near them and measures coast length and islands, the slopes (middle, steepest tenth), pools by the sea,
   valleys with no way out, against the truth of the same regions; and the same measures for a dressed planet. In the
   kit folder here or under `scripts/`, quick (minutes). The trial code has every measure (`dress2.py`).
   For this step the marks are measured and written down; passing all of them is the later steps' work.

## The user's choices (D4039)

- The software's own planets first. The outline may change freely below some 600 km to be real.
- **Famous shapes are a fault**, from afar most of all; a famous single landmark at any zoom. For this step: turn and
  mirror, no place twice nearby, and a first short list of places left out (your judgement: the most known outlines
  and mountains). Say which real places the sheet's pictures came from.
- The internet for the closest zooms is fine.
- **The plain terrain view only**; the satellite colours are not part of this work (they follow the heights by rule;
  do not tune them).
- **No limit on the time to make a planet for now; write the times down** (the choice, the relief, a close screen
  first seen and seen again). Keep what makes it fast by design; do not spend effort on tuning speed.
- The download is not a matter of this step (nothing new is shipped).

## What is not in this step

The packed library and the labels (step 2), the reader of a planet's "why" (step 3: here a piece is matched by the
broad shape and by how rough the planet's land is there, as in the trials), smaller pieces and closed joins (step 4),
water made to fit and the sea floor (step 5), the user's tools (step 7). Where their lack shows in a picture, name it
on the sheet. Belts along plate lines are not tried yet: if turning the first pieces along the planet's plate lines
is cheap to try, try it once and show both; otherwise leave it.

## Hard parts already seen (the PDF's page 12)

A straight join where sharp mountains met soft hills (neighbours should agree in kind); valleys cut off along the
joins of large pieces; a piece stretched too far; thin straight edges between surveys in the real data (seen at zoom
12 in Alaska); zoom 6 and coarser of the tiles are smoothed by their maker (D355); beyond 59.2° N and 41° S the app
lays other tiles (D2001): the Earth area's tile service knows, use it as it is.

## Rules

- **The Earth area's files are used, not edited** (`src/terrain/detail.ts`, the tile service, `terrain-gl.ts`,
  `look.ts`). If the proof cannot be had without a change there, make the smallest one, name it in the entry, and say
  so in your report. Shared files (`MapView.tsx`, `src/domain/commands.ts`, others in `docs/STREAMS.md`): as little
  as the step needs, beside the area's own lines.
- New files are the area's: name them so it shows, and list them on the area's page ("What is yours").
- Work the builder out where one try takes seconds (Node, on kept heights), then look in the app. Planet 11 at High
  is the planet of the trials (the README says how its kept land is made); use it, and one more planet for the sheet
  if time allows.
- Decisions from **D4040**, in `docs/streams/map-studio-decisions.md`; "Where things stand" kept true; pictures under
  `docs/research/map-studio/land-by-example/pictures/step1/`. The routine of `CLAUDE.md` and `docs/STREAMS.md`: small
  steps, commit and push to `claude/map-studio` every half hour or so with `[skip ci]`, fast checks only (type check,
  `npm test`, build, a look in the test browser). Never commit `e2e/_*.e2e.ts`.
- Nothing about the user or the project goes to an outside service; the Terrain Tiles are fetched as the app does.
- No helpers to look over your own work, no pull request, no Windows build.

## What comes back (the end of the step)

1. **The sheet for the user**, as pictures taken in the app at 1,916 × 1,118, the plain terrain view, each numbered:
   the whole planet beside the whole Earth; the same planet as it is today (before and after, the same views); then
   five zooms down into at least three places of different kinds (a mountain land, a coast with islands, a lowland
   with rivers), each beside a real place of the Earth at the same scale; where a choice is open (how closely the
   outline is followed; pieces turned along plate lines or not), two or three versions of the same place side by
   side. The map made by hand, far and close. A few larger single pictures of the best and of the worst.
2. **The marks' table** (truth, today's planet, the dressed planet) and **the times**.
3. **A plain list of every fault you can see yourself**, with the step that mends it, and what is not built yet.
4. The entry or entries, the area's page brought up to date, the fast checks' results, joined as `docs/STREAMS.md`
   says (step 4) if the checks pass and no kept map changes; otherwise left on the branch, with the reason.
5. **One message to the parent session at the end** (or when truly stuck): the result in a few lines, where the
   sheet lies, the faults, what you would do next. Do not wait for an answer in between; decide and note it.
