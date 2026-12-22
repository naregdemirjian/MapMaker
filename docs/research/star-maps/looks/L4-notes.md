# L4: Deep space in 3D: notes for the area's records

## Decision entry (D6013)

**Why.** A star map opens in 3D (D6001), and there a Deep space map showed plain space with dots. Designed in D6010.

**What.** (Pictures `looks/L4-*.jpg`: `design` beside the design's; `plan` and `real`, seven views of both maps beside
the stand-in; `glide`, `turn`, `zoom`, `fly` in motion; `app`. Remade with `trial/capture-l4.e2e.ts.txt`.)
- **The flat map's own dust, standing in space**: a thin layer in waves of some five light-years, a little higher where
  it is thick, ending beyond the map. What the flat map shows at a place is worked out by its own programs for one to
  three squares of ground (fine in the middle of the picture, coarser round it), and every line of sight is followed
  through the layer over them. So both views show the same clouds in the same light.
- **Stars** are lights at their true heights; one behind dust is dimmer and redder, never out: behind the thickest cloud
  a faint red ember. The far sky lies all round. Lines, names and marks lie over the dust.
- **Flown through, the dust is mist**: right before the camera it thins out, so nothing is cut off with an edge.
- **Coarse while the view moves or a value is tried, fine at rest**; ground not yet made comes a square to a frame, the
  finest first. A value tried with the whole map in view remakes only what it touches (closer in: all ground in sight).
- **Nine settings** (page Dust, group "In 3D"): "Rise and fall" and "Thick clouds stand higher" at once, seven behind
  "More settings", the table under the map among them (0: none). Quality: Coarse one slice, Medium five, Fine as
  set (seven); Off, no graphics card or no float buffers: the stand-in. The theme chooser's pictures stand in 3D too.
- **Shots, exports and posters still draw the stand-in** (plain space with dots) until L5.

**Measured** (test browser, software drawing; `trial/measure-l4-*.e2e.ts.txt`). Straight above, 3D against flat: mean
difference 0.88 of 255, close in 1.13. The glide goes in even steps (a frame changes by 1.1, rising to 10.3, down to
4.7). A slow turn changes a frame by 2.6 as the map opens, 2.4 low down, 4.3 close in (without dust 2.2, 2.5, 3.1).
The worst jump of one frame over its neighbours in 40: turn 0.04, tilt 0.10, glide 0.10, zoom 0.43 (once 2.6, ground
made anew late), flying 1.5. Time a frame at 1,274 × 970: the opening 2.9 s at rest and 0.7 s moving, closer 3.9 and
0.9 s (1.9 to 2.6 where ground is made or finer clouds come in), after a zoom two frames of 11 to 12 s; a value tried
by hand 0.6 to 0.7 s, the dust's 1.6; the stand-in 0.1 to 0.2 s, the flat map 1.1 and 0.4 s. **No real graphics card
was measured.** Graphics memory at rest 145 MB, close in 223. Untouched, before and after: 26 pictures of the classic
looks, 20 of the templates and the stand-in, 8 of flat Deep space: **largest difference 0**.

**Tried and not kept.** The design's slices met one by one (stripes where a line of sight grazes a fold); denser dust
where the layer is seen along a fold (dark outlines, as on a contour map; kept as a setting, at 0); the layer's full
thickness close in (a blur); no limit to how much dust dims a star (Sirius was gone behind the dark rift).

**Falls short.** Speed on a real card is unknown. Low down, the foremost veils are softer and bluer than the design's.
The dust is one thin layer: from the side a band, and the nebulae lie flat in it. Far out the map is small in a dark sky.

**Shared file touched**: `map-renderer.ts`, only the type and comment of its option `deepSpace` (`bits`).

## For the area's page

- **State**: L4 built and joined. Not in it: shots, exports, posters (L5).
- **Checks**, all on the joined code: type check, build, `npm test` (numbers in the message to the parent);
  `e2e/star-space-3d.e2e.ts` (new, 14 steps, 9 minutes; `PART=views|motion|rest|settings` runs one part), `star-space`
  5 of 5, `star-space-settings` 8 of 8, `star-space-real`, `star-map` 20 of 20, `star-atlas` 8 of 8, `star-antique` 8 of 8.
- **New files**: `star-look/space-3d-math.ts` (the sums, plainly), `render-engine/star-space-3d.ts` (the ground kept, the
  picture put together), `star-space-3d-shaders.ts`; `test/star-space-3d.test.ts` (12 tests).
- **In 3D in the app, tried by hand**: opening, wheel, turn, move, fly, side view, Territory page, borders by date, picking
  a star, dragging a slider, flat and back.
- **For L5**: ask for `deepSpace: { moving: false }` without `bits`: such a picture is finished in one go (with `bits` it
  may not be: `StarMapRenderer.lastUnfinished`). In a poster drawn in tiles, which ground is fine and which generations
  of clouds show go by the frame's size (`seenOf`), as do the darker corners, "Glow from one side" and the film's own
  exposure: give every tile the whole picture's, or the clouds change at the seams.
- **Fault of its own found and mended**: "automatic" quality could step down for good after one moving frame that also
  made ground.
- **To be asked of the user**, once they have a build: how smoothly the 3D map turns on their own computer; if it does
  not, Looks › Background › "Quality", "Medium" or "Coarse".

## Corrections to BUILD.md

- Part 4, "Slices": a line of sight is followed in steps, long away from the layer and short in it (4 widths of the
  layer over the number of slices), not to each slice exactly; a line that only grazes a fold is then met as smoothly as
  one that passes through. The light and the hiding of a step are the design's (`followRay`, tested).
- Part 4, "The layer": on the picture never thicker than 2.5 points of the design nor thinner than 0.8 of a point.
- New: dust nearer the camera than 0.06 to 0.22 of the way to the place circled thins out (`NEAR_FADE`).
- "The dust ends": from 1.2 to 1.6 of the radius when tilted 30 degrees or more; seen from nearly straight above four
  times further out (`endScale`), or the glide from the flat map, whose dust has no end, would jump.
- "Stars": up to 4 degrees of tilt by the flat map's rule, from 25 by the dust on the camera's line, mixed between
  (`starBlend`); dust counts at most 2.6 against a star (`STAR_DUST_MOST`).
- "For the build": one to three squares of ground of at most 2,304 points a side, not nested pictures of a fixed number;
  the waves are one picture of 1,024 points a side for the whole ground.
- Parts 1 and 2 ("Until L4 …", "Where Deep space is not asked for: 3D, shots, …"): 3D is drawn now; shots, exports and
  posters are what is left.
