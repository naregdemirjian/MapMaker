# L6: the template "Atlas" (notes of the session that built it)

## Decision entry (D6009)

**D6009 (22 December). The template "Atlas": the first that is another drawing, not other colours.**
**Why.** Templates are to be other drawings for a set purpose. The Atlas's: who holds what, read at a glance.
**What.** A template `atlas-plate`, shown as "Atlas", second in the gallery after Deep space. The classic `atlas` keeps
its id and every value and is shown as "Atlas (classic)". Four new drawings, each offered in its part's chooser and
mixable with the others:
- **Paper** (`space.kind: paper`): the classic background colour with a faint tooth (whole-number hashes; it stays
  still when the map slides, as paper does).
- **Flat tints** (`territory.kind: flat`): the classic fill at a light strength, a deeper band inside the border
  (strength, width, softness; each settable for one power), the classic line thin and dark. Moving borders, contested
  space, enclaves and a power's own settings are the classic routines', so they all work.
- **Map signs** (`stars.kind: signs`): a capital a boxed square, a major star a dot in a ring, others a dot in three
  sizes by brightness. No glow. A star's own colour is the sign's ink, its own size scales the sign, a symbol other
  than "Plain" is drawn as before round a dot; glow and spikes mean nothing here. Rings for held stars are off (the
  tint says who holds). Stalks and heights in 3D are drawn.
- **Atlas frame** (`frame.kind: atlas`): two fine lines, letters across and numbers down. The index squares belong to
  the map: their size follows the map's radius (about ten across), never the zoom, so a place keeps its square. Hair
  lines of the squares lie under the tints. Turned, tilted or in 3D the letters stand on the map's edge instead.
  Title, key and scale stand inside the frame, as paper panels with a hairline; the key lists the powers (swatch with
  its band) and the signs in use. Nothing is written that the user did not write.
- Names: powers in spaced capitals **under** the star names (see round 2); capitals in
  capitals, major stars bolder. Regions: dashed outline, faintest tint, italic name, no ragged cloud edge.
- 26 new settings, each with label, hint and `when`; five are general switches, off in every other look.
**Measured.** The ten classic looks and Deep space, flat and 3D, photographed before and after in the app at
1,916 × 1,118 (30 pictures; "before" is this branch with only L6's files put back): **largest difference 0, no point
differs**. Pinned classic test green. Layers stacked against the full picture: flat largest 3 of 255 (mean 0.02), 3D
largest 23 (mean 0.08; sheets sampled anew). A border in motion: six days, at least four different pictures. Each of the 26
settings changes the picture. Tests: `test/star-atlas.test.ts` 7, `e2e/star-atlas.e2e.ts` 8 steps,
`e2e/star-map.e2e.ts` 20 of 20. A poster (A3, 150 a inch) and a shot were made in the app.
**A fault found and mended.** The key drawn alone as an export layer did not list the powers (any look): it does now.
**Tried and not kept.** A coarser paper tile (wallpaper); ragged region edges (fought the dashed line); the key
bottom left (under the app's buttons); large names for capitals.
**Round 2 (the parent's three points, the same day).**
- *A power's name reads whole on a crowded map.* Lesser star names keep clear of it, as in the classic looks. The
  names of capitals and major stars look for a place clear of it too (four sides, four corners, a line further
  off) and stand across it only when there is none, where they cover least; the power's letters then give way to
  the star name's letters alone, not to a box. The name's tone is stronger (opacity 0.5 to 0.72, tone -0.3 to -0.45).
  Seen on the real stars, whole and twice as close: all four names whole (`L6-real-stars.jpg`, before | after).
- *A shot's date keeps clear of the frame and its panels* (`clearOf`, `StarMapRenderer.keepClear`): only where the
  look has a frame, so no other look moves. The same in the preview, a still, a film's frame, flat and 3D
  (`L6-shot.jpg`, `L6-shot-3d-film.jpg`). The date's own style is the shot's and was left.
- *A film*: first and middle frame looked at (trial size): right. *The projects list's small picture*: for a star
  map it is the map as on screen, taken as the window closes (the timed picture is not made for star maps in any
  look: `thumbnail.ts`, not this area's); nothing of the Atlas is wrong in it.
- Measured again: the eleven other looks, 30 pictures, largest difference 0; unit tests all green.

**Falls short.** In 3D on a crowded map the stalks crowd the plate. On screen the app's own buttons cover the frame's
bottom corners (not in shots or posters). A major star that stands on a power's name may have its own name a line
away from its sign.

Pictures: `L6-whole`, `-closer`, `-3d`, `-real-stars`, `-real-closer-3d`, `-shot`, `-shot-3d-film`,
`-sparse-round2`, `-poster` (`.jpg`).

## For the area's page

- **L6 is built and joined**: template "Atlas" (`atlas-plate`); the classic one is "Atlas (classic)" (`atlas`, unchanged).
- New files: `src/render-engine/star-atlas.ts` (the drawings), `src/star-look/atlas-index.ts` (pure: index squares,
  frame room, sign sizes), `test/star-atlas.test.ts`, `e2e/star-atlas.e2e.ts`.
- What the next templates' builders must know:
  - A new template makes the gallery's template count one more. Tests that count them: `test/star-look.test.ts` (now
    counts the ten classic looks instead), `test/star-space.test.ts` and `e2e/star-space.e2e.ts` (the Deep-space session has loosened both),
    `e2e/star-map.e2e.ts` (12 gallery pictures) and `e2e/star-atlas.e2e.ts` (2 template cards).
  - The pinned test compares a classic look's name without a trailing " (classic)".
  - `frame.kind` is in use now: furniture is set in by `frameRoom(look)`; the app's view buttons and hud lift by
    `frameInset` (`StarMapView.tsx`). A new frame must give its room the same way.
  - The furniture gets `radiusLy` and `ranks`; the key shows a "Stars" block when the stars are signs.
  - The general switches (`names.capitalUpper`, `names.majorWeight`, `territory.nameUnder`, `regions.ragged`,
    `legend.panelLine`) can be used by any template; `territory.nameUnder` puts power names under the names of
    capitals and major stars while staying in the `labels` layer (`NameOptions.lesser`, `NamePlace.ink`).
  - A look with a frame moves a shot's date clear of it: `keepClear` lays the key out alone on a scratch canvas, so a
    new frame or panel needs nothing more than to draw its panels through `drawFurniture`'s `box`.
  - The harness serves the built app: run `npm run build` before a browser test after changing `src/`.

## Corrections to BUILD.md

- Part "Atlas": the id is `atlas-plate`, not a change to `atlas`; `atlas` is shown as "Atlas (classic)".
- The choosers now offer: space plain | deep | paper; stars dots | lights | signs; territory glow | light | flat;
  frame none | atlas. Routes still have one drawing (`lines`): the Atlas's routes are the classic lines at thin dark
  values, no new drawing was needed.
- The paper's colour is the classic `background.colour` (no new colour setting); the tooth is `paper.tooth`,
  `paper.toothSize`.
- The index letters are drawn in the `legend` layer (with the frame), the squares' hairlines in `graticule`.
- Where BUILD.md says the key drawn alone equals the key in the full picture: true only since D6009 (see the fault
  mended above).
- The number of shipped looks is 12 (2 templates, 10 classic).
