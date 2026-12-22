# Star maps: decisions (D6000 to D6999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D6000. The rules: `docs/STREAMS.md`.

## D6000 (22 December 2026): the star map with borders is seen as the flat map or in 3D, nothing between

**Why.** The user: "Star systems need to act as 3d. It should either be a 3d view where I can wonder and rotate and move
around it like proper 3d. Or the 2d map like style. The default map for stars around the sun does this right, but not
generated star maps." Looked at in the app, all four kinds: the stars around the Sun and the custom 3D star map already
behave alike. The fault was the "Star map with borders": its "Tilt view" laid the map back like a table top without
perspective, at most 75 degrees, a left drag slid it, and zoomed in there was nothing but table.

**What.**
- **Map | 3D** at the bottom left (in place of "Tilt view"; also the ` key and Ctrl+K). Kept on the computer, map by
  map, no step of Undo. A new map opens flat, as before (in 3D since D6001).
- **3D is the 3D of the stars around the Sun**: perspective from three times the map's reach; left drag turns
  (0.35 degrees a pixel), right or Shift drag moves, middle drag flies, the wheel zooms about the middle, a double-click
  on a star circles it (in Stars it still opens the name), from straight above through level to straight below.
- **A camera** has two more optional numbers: `eye` (how far it stands from what it circles) and `height` (of that
  point over the map). Without them everything is drawn as before: flat maps and kept shots do not change.
- **What lies on the map** (grid, regions, land, borders) is drawn as ever from straight above on three sheets, and
  each sheet is laid in space by the graphics card (`star-depth.ts`; without a card, row by row). Sheets are kept while
  nothing on them changes. **What stands in space** (stars, stalks, routes, places, names) is placed point by point.
  Names of powers and regions stand upright letter by letter along their line, readable from below too. The far stars
  and clouds are a sky all round.
- **Shots**: Map | 3D beside the camera's numbers; keys glide between the two; exported layers still stack to the whole
  picture. "Lay back" and "Stand up" go into and out of 3D. A shot kept with the old tilt plays as it did.
- Areas are drawn by hand on the flat map only (until D6001); every other tool works in 3D (Alt+right-drag turns with any tool).

**Measured** (test browser, no graphics card, so slow all round; 1,916 x 1,118): turning in 3D 190 to 220 ms a frame,
of which some 150 is the three sheets laid by a card that is only imitated there; the flat map moved 136 ms, zoomed 183;
the Sun's 3D map 24 ms. With a real card the laying should cost next to nothing: **not measured, to be asked of the user**.
Its test `e2e/star-map.e2e.ts` 20 of 20 (two steps that failed before this only read old wording: mended), a shot into 3D
exported layer by layer included; 1,645 unit tests.

**Not kept.** The View button of the other maps on this screen as well: two places for one choice, on a bar that has none
of the main bar's buttons.

## D6001 (22 December 2026): a star map opens in 3D; the camera is moved by hand alone

**Why.** The user, asked whether a new map should open flat or in 3D: "the default should be 3d, but it remains as how they
chose it last"; and: "remove the whole tilt and turn thing, the camera should be hand controlled".

**What.**
- **A star map with borders opens in 3D** until Map is chosen for it; then as it was last seen, map by map, on this computer.
  Maps made before open in 3D once too, since nothing was chosen for them. A new shot begins with the view on the screen, as ever.
- **The Tilt and Turn sliders and "Straighten" are gone** from the bottom left: the map is turned by dragging, and Home puts
  it straight. "Heights and stalks for", which stood with them, is in Looks (Depth), where it was already.
- **Areas are drawn by hand in 3D too** (lasso, corner by corner, moving and adding border points), from above and from below:
  with 3D the default, the old "draw it on the flat map" would have met everyone. With such a tool in hand Alt+right-drag
  turns the map, and the line at the bottom says so.

**Checked** in the test browser: `e2e/star-map.e2e.ts` 20 of 20 (opens in 3D, reopens as left, one map flat and one in 3D; areas
drawn from above and from below, only what is inside the line); by hand a shape corner by corner, a border point dragged
(lands where it is dropped) and one added.

**Kept, knowingly** (until D6002): a shot's camera still has its two numbers, Turn and Tilt.

## D6002 (22 December 2026): a star map's shot has no Turn and Tilt boxes either

**Why.** The user, asked whether the two boxes in Shots should go as well: "yep do what you must".

**What.** The Turn and Tilt boxes are gone from a star map's shot: its view is set by hand on the picture (drag turns, right-drag
moves, the wheel zooms, the middle button flies), then stored at a key. Map puts a turned view straight again. The quick moves
(Turn left, Lay back, ...) stay, and the keys' words still say how each view is turned. A shot of the Earth or of another planet
opened on this screen keeps its Turn box: there it is the only way to turn. Shots kept with their numbers play as they did.
