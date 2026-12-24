# L3b: dust placed by hand, and five small mends (the sub-session's notes)

## Decision entry (D6020)

**D6020 (24 December 2026). Dust placed by hand: a region of the kind "Dust cloud"; five small mends.**

- **What.** A fifth kind of region, **Dust cloud** (`dust`), made with the Region tool as a nebula is (drawn or
  wrapped round stars; name, dates, hidden, copied). No new tool, panel or format number.
- **In Deep space** it is the look's own dust: its outline becomes a soft mask (its softness follows the cloud's
  width, not its length, so a thin ribbon stays one), broken up by the dust's noise and added to the dust before
  the light is reckoned: lit, hiding and reddening as all dust, flat and in 3D, on screen and in large pictures.
  Its own settings: amount, **softness** (new, `region.soft`), raggedness, arrangement, a colour of its own as a
  tint. The look's dust at nothing leaves only the drawn clouds; the amount's hint says so; a button on the Deep
  space page ("Only my own clouds" / "The look's dust too") gets there and back in one click.
- **In the other 17 looks** a region in a duller colour (`regions.dust`, every theme), with its name and a key row:
  classic looks a soft cloud; Atlas plate fine dots; Antique chart ink dots thinning outwards; Command table a dot
  screen; Survey chart a grey of its own. Its name keeps off star names in every look and may reach past its outline.
- **The mends.** (1) The zoom buttons move clear of the map's panels and a look's frame after each drawing: 72 views
  (18 looks, flat and 3D, two window sizes), none on a panel; before, on the Command table's key and the Atlas
  plate's frame. (2) `needsBorders` has `starGlow`; the Command table's blips put their glow in the glow layer
  (layers stack as before: 4 flat, 30 in 3D). (3) Three hints said "Style" for "Looks". (4) Route diagram in 3D:
  a click or a rest on a stop's disc finds its star. (5) Where `places.clearNames` is on, labels have an order
  (route length, range ring label, region name, last a ring's figure, which moves along its ring or is left out),
  reckoned once a picture apart from the drawing, so a layer alone places them as the full picture; all count only
  the names the look writes at this zoom and their data lines (`likelyNamed`; the parent's addition).
- **Measured.** No dust cloud, 18 looks flat and 3D, 72 pictures before and after: the 36 of the map alone are the
  same point for point but three: Command table flat (143 points: "10 LY" off "25.0 LY"), both Survey charts flat
  (146 points: a ring figure back at its first place). Screen pictures differ only at the moved buttons (largest
  222) and by 1 or 2 of 255 at 23 points of their corners (Route diagram). A cloud alone changes 7,122 points
  inside its outline, 0 outside; layers stack with a cloud (largest 5, mean 0.05); no seam across tiles (10.9
  across, up to 27.8 inside). Speed (software drawing, noisy): resting 91 to 93 ms without clouds, 104 to 130 with
  five (their names 5 ms); moving 494 to 608 without, 536 to 605 with. `npm test` 2,577 pass.
- **Shared files.** `src/domain/commands.ts`: one word (`dust: 'dust cloud'`). `src/world-model/routes.ts`: the
  kind and its row.
- **Tried and not kept.** A stronger tint (too vivid). A mask softened by the cloud's whole size (a thin ribbon fell
  apart). The first Antique dots (too faint). A finer reckoning of each name's room from its length, with more
  places for a region's name (on the real stars the name moved under Altair's data line, no better).
- **Not done.** In 3D and on a turned map the order is not applied (each label counts the names alone, as before):
  the floor is drawn on kept sheets under upright names. Names along a route and places' names are not in the
  order. **The parent's case is not mended**: "Lantern Nebula" still lies under Altair's name. The count is right
  now, but the names' own placing writes Altair left of its star, and it runs after the regions; a true mend needs
  the names placed before the regions are drawn (territories and powers' names first): a reshaping, left.

## For the area's page

- **Dust cloud** is a kind of region (`RegionKind` `dust`, `REGION_KINDS`, `REGION_CLOUD.dust`, `regions.dust` in
  every theme and in `derivedValues`). In Deep space: `FS_CLOUD` in `star-space-shaders.ts` draws each cloud's mask
  into the raw dust (and a tinted one into `dustTint`; `tinted()` makes the compose and ground programs with
  `#define TINT`, so maps without a coloured cloud run the programs as they were); helpers in `space-math.ts`
  (`regionMask(ring, most, slim)`, `slimSize`, `cloudSizeOf`, `cloudEdge`, `cloudTint`, `CLOUD_AMOUNT`).
  Classic and template drawings: `RegionPainter` in `star-routes.ts`, `drawDustDots` (`star-atlas.ts`),
  `INK_KINDS` (`star-antique.ts`), `DISPLAY_KINDS` (`star-command.ts`).
- A cloud's amount does not follow the look's dust amount (so "only my own clouds" works); its tint comes only from
  a colour the user gave the region.
- Labels' order: `labelRoom()` in `star-map-renderer.ts` (flat, unturned, not on a sheet), `labelsUnder`,
  `likelyNamed` (`stars.ts`), `taken`/`wrote` in the routes', ranges' and regions' drawings, `taken` in
  `drawBearingRings`. `RegionDrawing.measure` places names without drawing.
- Zoom buttons: `clearOfPanels`, `clearPlace` (`StarMapView.tsx`), `lastFurniture` on the renderer.
  Stops in 3D: `StarMarks.stops`, `lastStops`.
- Tests: `test/star-space-clouds.test.ts` (5), `e2e/star-space-clouds.e2e.ts` (7 steps, its own window of
  1,100 × 680), new steps in `e2e/star-diagram.e2e.ts`; `test/star-survey.test.ts`'s unknown kind is now `storm`.
- Pictures (`docs/research/star-maps/looks/`): `L3b-own-whole`, `L3b-own-close-star`, `L3b-own-close-between`,
  `L3b-own-close-long`, `L3b-own-3d`, `L3b-own-3d-close` (the look's dust at nothing, three clouds);
  `L3b-dust-whole`, `L3b-dust-close-star`, `L3b-dust-close-long`, `L3b-dust-3d` (the look's dust on);
  `L3b-side-by-side` (nebula, rift, dust cloud); `L3b-looks` (a dust cloud beside a nebula in 18 looks);
  `L3b-buttons` (the zoom buttons before and after); `L8-shot`, `L8-whole` remade (the third panel of the latter).
- **Where the look falls short** (by eye): a cloud round a bright star burns near white at its heart, close in
  (`L3b-own-close-star`); a long thin cloud's edge is rather crisp at the softness it starts with (softness 2
  mends it); with the look's dust on, a drawn cloud is hard to tell from the look's own (it joins it without a
  seam, as asked, but it is then found only by its name); in 3D a cloud's name lies on the floor and star names
  stand over it; the Antique chart's dust is faint from afar.
- Fault found and mended: `e2e/star-space.e2e.ts` had failed at its first step since D6016 (it still expected a new
  map in the classic look); its first check now says Deep space and puts the classic look on (5 of 5 steps).
- Faults found, not mended: the "Lantern Nebula" case above; Route diagram screen pictures differ by 1 or 2 of 255
  at the buttons' corners from run to run (the buttons stand at a broken point's height).

## Corrections to BUILD.md

- "Regions" (the L2 paragraph, "So a rift is also dust placed by hand"): the kinds are now five. A **dust cloud**
  is lit dust placed by hand; a rift stays dark dust that takes no light.
- "Added before the build", **Dust placed by hand**: built (D6020). "In the other looks it is drawn as today's
  regions are" is now: as a nebula in a duller colour (`regions.dust`), each template in its own hand.
- The list of parts of their own for any look (by `places.clearNames`): add `regions.dust` and `region.soft`; and
  `places.clearNames` now also gives the labels their order (flat, unturned map) and counts only the names the
  look writes at the zoom.
- Layers: the Command table's blips put their glow in `starGlow` (before: all in `stars`); `needsBorders` covers
  `starGlow`.
- Tab names in hints: "Looks", not "Style".
