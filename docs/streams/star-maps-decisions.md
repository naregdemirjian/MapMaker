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
  map, no step of Undo. A new map opens flat, as before.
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
- Areas are drawn by hand on the flat map only; every other tool works in 3D (Alt+right-drag turns with any tool).

**Measured** (test browser, no graphics card, so slow all round; 1,916 x 1,118): turning in 3D 190 to 220 ms a frame,
of which some 150 is the three sheets laid by a card that is only imitated there; the flat map moved 136 ms, zoomed 183;
the Sun's 3D map 24 ms. With a real card the laying should cost next to nothing: **not measured, to be asked of the user**.
Its test `e2e/star-map.e2e.ts` 20 of 20 (two steps that failed before this only read old wording: mended), a shot into 3D
exported layer by layer included; 1,645 unit tests.

**Not kept.** The View button of the other maps on this screen as well: two places for one choice, on a bar that has none
of the main bar's buttons.
