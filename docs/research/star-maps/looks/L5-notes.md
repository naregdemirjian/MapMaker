# L5: Deep space in every picture that leaves the screen: notes for the area's records

## Decision entry (D6016)

**Why.** Shots, exports, posters and small pictures of a Deep space map showed plain space with dots (D6013; D6010).

**What.** (Pictures `looks/L5-*.jpg`: `plan-flat`, `plan-3d`, `real-flat`, `real-3d`; `poster-detail-plan`, `-real`; `film`; `small`; `new-map`.)
- **Every picture that leaves the screen is drawn in Deep space**: a shot's frame and film, each layer of an export,
  a still of any size, the small pictures of maps, shots, Plan's notes and the projects' list. They share one Deep
  space of their own, apart from the screen's: the screen's picture, quality steps and meter stay as they are.
- **Up to 4.2 million points: in one go**, by the screen's own programs at their finest, whatever "Quality" says
  (but "Off"). It is the screen's fine picture, point for point.
- **Larger: in tiles** of at most 2,048 by 1,024. One coarse pass over the whole picture gives what must be one for
  the whole poster: the lens (bloom, exposure, corners, glow from one side), the stars' light on the dust and their
  shadows, the broad relief, a nebula's soft glow. Each tile makes its own fine dust on one common net of points, with
  room round it, and its own fine stars: a poster twice as wide is the same picture twice as fine. A still's strips
  ask only for the tiles they show; tiles are let go 30 s after the last.
- **An export's layers** share one Deep space, kept from layer to layer; a layer that holds none of it (borders
  alone) takes the same decision. **A film**: every frame fine; **the grain stands** (the same at a point in every
  frame, across tiles and strips). The shot on screen: coarse while it plays or the camera moves, fine at rest.
- **The card lost**: tried once more with a new card. **Never two looks in one picture or film**: if the card gives
  up for good part of the way, the export or still stops and says so. **New star maps start in Deep space**
  (`NEW_MAP_THEME`); kept maps are as they were (`DEFAULT_THEME` unchanged).

**Measured** (test browser, software drawing, 1,274 by 970, grain off; the plan's map flat and in 3D, the real stars
flat and in 3D). A shot's frame against the screen's fine picture: **0** in all four. Layers stacked against the
full picture, in one go: mean **0.020, 0.012, 0.009, 0.060** (largest 4, 4, 2, 3); in tiles 0.015, 0.007, 0.004,
0.032 (largest 4). A poster 4 times as wide (12 tiles) made small against the screen, space alone: mean 0.41, 0.37,
0.48, 0.49 (largest 65 to 73, a star's sharpest point); with names and lines 1.05, 0.80, 1.19, 1.44. Across its
seams, space alone: 0.21 to 0.67 of 255, beside 0.31 to 1.06 between rows inside the tiles; 3 of 20 seams lie a
little over the ten rows sampled near them (0.66 against 0.54 at most), none over the rows right beside it. Strips
against whole: Deep space's layers 0. The card lost after a poster's second strip, and before a frame: the same
pictures (0). A film's frame changes by 4.03, 4.05, 4.06 from the one before (3D 3.35, 3.36, 3.36): even steps.
**Untouched**: 52 pictures of the 13 other looks (screen, shot, stack, poster), before and after: **largest 0**.
**Times** (**no real graphics card was measured**), the stand-in before, Deep space now: a frame of 1,920 by 1,080
flat 0.09 and 6.2 s, in 3D 0.6 and 10 to 17 s; of 3,840 by 2,160 now 30 and 40 s. An export's 18 pictures of one
frame 0.23 and 0.89 s, now the frame once and then 0.19 and 0.80 s. A poster 8,000 by 4,500: 3.3 and 5.9 s, now 94
and 71 s. A small picture 320 wide 0.2 s. The still's progress bar works as before.

**Tried and not kept.** Nothing built was dropped; one measure was: a seam on the full picture (the map's grid line
and names cross the seams). **Falls short.** Speed on a real card is unknown. In 3D a poster's dust is as fine as the
screen's, not finer; in a flat poster the stars' light on the dust, their shadows and the broad relief are the coarse pass's.

**Shared files touched**: `export-driver.ts`: in `shotFrame` the option `deepSpace: { moving: false, out: true }`, and
`renderer.stars.oneLook = true` in an export, a joined export and a still (three lines). `map-renderer.ts`: the type
and comment of `deepSpace` (`out`). `ui/main.tsx`: the test hook `starSpaceOut()`. For the last change: `themes.ts`
(`NEW_MAP_THEME`) and its pins in `test/star-atlas`, `star-space`, `star-look` (its set-up) and `e2e/star-map.e2e.ts`.

## For the area's page

- **State**: L5 built. Deep space is drawn on screen (flat, 3D), in shots and films, exports, stills of any size and
  every small picture; new star maps start in it.
- **What falls back, and where**: plain space with dots (the stand-in) in every layer alike, on purpose, where the
  look's Quality is "Off", where there is no graphics card or it has no float buffers, where a tile is larger than
  the card's largest picture, and where a lost card does not come back at the first new try. The theme chooser's and
  the panel's pictures were Deep space already (L3, L4).
- **Checks**, on the joined code: type check, build, `npm test` (numbers in the message to the parent);
  `e2e/star-space-out.e2e.ts` (new, 9 steps, 6 minutes, at any window size); `test/star-space-out.test.ts` (new, 7
  tests); `star-map` 20 of 20, `star-space` 5 of 5, `star-space-settings` 8 of 8, `star-space-real` 1 of 1,
  `star-space-3d` 14 of 14, `star-atlas` 8 of 8, `star-antique` 8 of 8, `star-command` 9 of 9.
- **New files**: `render-engine/star-space-out.ts` (the pictures that leave the screen: one go or tiles), its two tests.
- **How it is asked for**: `deepSpace: { moving: false, out: true }` (every caller of `shotFrame` has it). `oneLook`
  on `StarMapRenderer` makes many drawings of one picture agree or fail. `__mapmaker.starSpaceOut()` tells of the last one.
- **Faults found**:
  - Mended (Deep space's own): the stars' lights were kept from the picture before when only the shown stars changed
    (a star hidden or moved stayed as it was until the view or the look changed).
  - **Not mended, not this step's files**: a still drawn in strips is not quite the picture drawn whole in the map's
    own lines: grid, fills, border glow, borders, routes (flat: 76 to 8,926 values of a 2,548 by 1,940 layer differ by
    more than 3 of 255; in 3D up to 117,659, stalks too). Older than L5: the look "Deep field" has it as well, and
    there in the classic dust and the stars' glow too (3,913 and 946 values). Not looked into further; measured with a
    scratch script (each layer drawn whole and in strips of 500 rows, compared), numbers in the message to the parent.
  - `e2e/star-space.e2e.ts` asked the stack to round to 3 of 255; in a window of 1,916 by 1,118 it rounds to 4. Now 4.
  - `e2e/star-space-3d.e2e.ts` failed when run whole (its step "at rest" found a square of ground left by the steps
    before; alone it passed), on the code before L5 too. The step now rests far off first: 14 of 14.
- **To be asked of the user**, once they have a build: how long a film and a large still of a Deep space map take on
  their own computer.

## Corrections to BUILD.md

- Part 1, "As built (L2)": "Where Deep space is not asked for (`opts.deepSpace` missing: shots, exports, posters,
  small pictures) the stand-in draws": since L5 they all ask for it (`out: true`); the stand-in is drawn only where
  the area's page says.
- Part 4, "For L5": done otherwise than advised. A tile is not given the whole picture's frame size; one coarse pass
  over the whole picture is made first, and the tiles read its lens, light and broad dust (`star-space-out.ts`). In 3D
  the tiles put the whole pass's ground together again for their part; no ground is made for a tile.
- Part 5: "Where the graphics card cannot be used (a worker, a size beyond the card's limit), draw in tiles or fall
  back": a size beyond one go is drawn in tiles; the fall back is as the area's page says. No star map's picture is
  drawn in a worker today.
- Part 5, "the small pictures of the projects' list and of the gallery": the projects' list picture and the maps',
  shots' and notes' small pictures go through `shotFrame` and are Deep space now (the list's own picture by the code;
  it was not looked at); the gallery's were since L3.
- Rules: "L5 switches it by changing that one constant": done; `newMapLook()` now writes `{ theme: 'deep-space' }`.
