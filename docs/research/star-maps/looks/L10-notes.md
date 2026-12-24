# L10: the template "Survey chart" (notes of the session that built it)

## Decision entry (D6019)

**D6019 (24 December). The template "Survey chart".**
**Why.** For the stars themselves: where each stands, how bright it truly is, what class, how high. **What.**
Templates `survey-chart` (white) and `survey-chart-dark` (dark blue), after the Route diagram; 45 new settings.
- **Stars** (`stars.kind: survey`): a disc sized by true brightness on a curve with two ends and a bend
  (`survey.large`, `.small`, `.bright`, `.dim`, `.bend`), coloured by class (eleven settings `survey.O` … `.other`:
  the true colours deepened for white paper, lighter on the dark sheet), a thin darker rim. Standing changes neither.
- **Heights** on the flat map: a mark up (above the plane) or down, with a foot, as long as the height
  (`survey.heightScale`, `.heightMost`), none in the plane (`.heightLeast`). In 3D the true stalks take over and
  the marks fade out with the tilt; the stars singled out carry a stalk (`survey.stalksFor`), the rest none.
- **Names** upright, bold for the brightest; under the name the line of data in plain figures ("G2V · 4.8 · 0 ly";
  `names.dataForm`, `names.data: bright`). **Thinned by zoom alone** (`names.thin`): from afar the brightest and the
  nearest to the middle are named (48 with the whole map in view, a quarter of them by nearness), four times as
  many each time the map is twice as large. A name never covers another star's disc or mark (`names.offStars`);
  only a capital, a major star, the brightest and the nearest are written in a crowd all the same, where they
  cover least. Companions (one `system`) are tied by a short thin line.
- **Rings** are L8's (`grid.kind: bearings`) in thin grey, figures in degrees (`bearings.form`).
- **Powers hidden** (`territory.shown: false`: no fills, lines, names, rings round held stars, rows in the key);
  switched on: thin outlines in the power's colour, a small name. Routes and regions thin and grey; a route's
  lengths are off (`lanes.label: none`).
- **Frame** (`frame.kind: survey`): a title panel with the map's own facts ("978 stars · radius 50 light-years",
  the date where the map has one and no shot writes it large); a key in blocks: the classes on the map, sizes with
  their magnitudes, the height marks; a thin ticked scale bar.
- **Words on each other** (`places.clearNames`; on in this chart and the Command table, off in every classic look):
  a ring's figure moves along its ring away from a star's name and data line, or is left out; a range ring's label
  moves round its ring; a region's name moves inside its region; a route's length moves along its leg or is left out.
**Measured.** The 16 looks before, flat and in 3D, 64 pictures: largest difference **0** in 62; the Command table's
two flat pictures differ (646 points: the moved labels). A shot's 17 layers stacked against the full picture: 3 of
255 flat, 3 dark, 4 in 3D. One frame on the real stars: 32 ms flat (Plain White 27), 68 ms in 3D (70). `npm test`
2,523 pass; own browser test 8 steps; `star-map`, `-atlas`, `-antique`, `-command`, `-diagram` pass.
**Tried and not kept.** Thinning by a fixed magnitude per zoom (cannot suit a map of 120 stars and one of 978); the
key bottom left, the scale bottom right (under the app's buttons); routes' lengths written by default; 36 names.
**Shared files changed, each beside the star maps' own lines**: `star-map-renderer.ts` two lines (below),
`stars.ts`, `star-routes.ts`, `star-borders.ts`, `star-bearings.ts`, `star-backdrop.ts` (a type), `star-templates.ts`,
`star-data.ts`, `fields.ts`, `themes.ts`, `frame-room.ts`; `test/star-command.test.ts` one line (it held that no other
look writes a data line). No file of the whole software outside the star maps.
**Falls short.** In 3D on the real stars it is still crowded (978 discs), though Sun, Sirius and Rigil Kentaurus
read. Labels do not know of each other (Command table: "10 LY" by "25.0 LY"); in 3D they do not give way at all.

## For the area's page

- Ids `survey-chart`, `survey-chart-dark` (one entry in `THEMES` each, values `SURVEY`). Drawings in
  `src/render-engine/star-survey.ts`; the arithmetic (curve, class colours, height mark, thinning) in
  `src/star-look/survey-marks.ts`. Tests `test/star-survey.test.ts`, `e2e/star-survey.e2e.ts`. The recipe of the
  pictures: `trial/survey-chart.e2e.ts.txt` (`L8=1` makes the Command table's map and its two pictures).
- **The renderer hands two things over, one line each** (`star-map-renderer.ts`): `shown: shownStars(...)` in the
  furniture (the key lists the classes on the map); in the call of `drawStarGrid` each star's point carries a third
  number, 1 where the star has a name of its own (the ring figures keep clear of names, not of every dot).
- **Hooks widened in the table**: `StarDrawing.solid` (the boxes of what a drawing puts by its stars: names keep
  off them), `FurnitureStyle.blocks` (blocks at the head of the key, each under its heading), `Furniture.shown`.
- **A star's own look in this chart**: its colour is the disc's colour (in place of its class's), its size scales
  the disc; its sign is drawn in the disc where it is not a dot; glow and spikes pass. With "one colour for all
  stars" the discs take `stars.colour`. `stars.size` and `stars.contrast` scale the curve.
- Parts of their own for any look: `stars.kind: survey`, `frame.kind: survey`, `names.thin`, `names.offStars`,
  `names.brightBold`, `names.data: bright`, `names.dataForm`, `names.dataFont`, `territory.shown`,
  `bearings.form`, `places.clearNames`.
- **Every way of drawing**: flat, 3D, a border in motion (the outlines follow it), shots and posters (their date
  through `dateHand`; the title leaves its own out), export layers (the height marks and the ties stand in the
  `stalks` layer, no `starGlow`), the gallery's small pictures: all through the same drawings, none falls back.
  The projects list's small picture is made by the same routine; not looked at.
- **Regions and `dust` (L3b)**: none of the chart's own drawings decides by a region's kind; they are the classic
  soft regions (`RegionPainter` in `star-routes.ts`), which draw a kind they do not know as a plain patch in
  `regions.zone`'s colour, the chart's grey (proved in `test/star-survey.test.ts`). L3b adds the drawing there, the
  key's sample in `drawFurniture` (the rows of `regionKinds`), and may give the two themes a `regions.dust` in grey.
- **Mended of the words on each other** (Command table, `L8-shot.jpg` and `L8-whole.jpg` remade): "10 LY" off
  Khasia's data line, "CUSTOMS ZONE" off "SHIO", "PATROL REACH" off "KHAFOXAR", "16.4 LY" off the data line. **Left**:
  the labels of rings, routes, ranges and regions keep clear of the stars' names by reckoning where the names will
  stand (the names are placed later), not of each other: "10 LY" now stands by "25.0 LY". To end that, the renderer
  would pass one list of what is written from layer to layer, and each layer drawn alone (an export) would have to
  reckon the others' labels too. The classic looks' placing is untouched (difference 0).
- Pictures: `L10-whole` (classic Plain White | sketch | new), `-whole-large`, `-closer`, `-dark`, `-powers`, `-3d`,
  `-real-stars`, `-real-closer`, `-real-3d`, `-real-others`, `-shot`, `-poster`.

## Corrections to BUILD.md

- §6, "Survey chart", add "As built, D6019": two gallery entries; heights are marks on the flat map and true
  stalks in 3D, the signed number stands in the data line; names are thinned by zoom (`names.thin`), so not every
  star has a name or a data line from afar; the rings are L8's with figures in degrees.
- §6, the choosers now offer: stars … | stops | survey; frame … | diagram | survey. Shipped looks: 8 templates and
  the 10 classic ones. `trial/before-after.e2e.ts.txt`: 18 looks, 72 pictures.
- §6, the templates' table: a star drawing may give `solid`, a frame's furniture `blocks`; the furniture may carry
  `shown`.
- "Parts of their own for any look" gains the list above; `places.clearNames` is on in the Command table too.
