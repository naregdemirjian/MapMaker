# L7: the template "Antique chart" (notes of the session that built it)

## Decision entry (D6011)

**D6011 (22 December). The template "Antique chart", and the templates' table.**
**Why.** The second template that is another drawing: a chart from inside the story, drawn by hand. And the next
templates must not have to edit the renderer or the screen.
**What.** A template `antique-chart`, third in the gallery after the Atlas. `old-chart` keeps its id and every value.
- **Parchment** (`space.kind: parchment`): the classic background colour, mottled, darker towards a wandering edge,
  a few stains with a tide mark, fold lines, the paper's tooth. Whole-number hashes; it is the sheet's, so it stays
  still as the map slides and is the same in a window and on a poster.
- **Washes** (`territory.kind: wash`): a thin tint, a band that fades inwards from the border as a loaded brush
  leaves it, pigment pooled at the edge and settled unevenly; the border one thin ink line (an optional second).
  Moving borders, contested space, enclaves and a power's own settings are the classic routines'.
- **Engraved stars** (`stars.kind: engraved`): four points (two sizes; the faintest dots), six for a major star,
  eight in a ring for a capital. A star's own colour, size and symbol mean what they mean for map signs. Stalks in 3D.
- **Chart frame** (`frame.kind: chart`): a heavy and a hair line, a ruler of light-years counted from the map's
  middle (ticks, numbers, alternating blocks) that slides with the map, a neat line. The compass as a rose with
  long lines across the sheet (under the washes); the map's own title and subtitle in a double-lined cartouche; the
  scale as alternating blocks; the key a framed panel. Nothing is written that the user did not write.
- Names: stars italic, capitals upright in capitals (`names.capitalUpright`), powers in spaced capitals under them.
  Routes: the classic lines in ink, dashed. Regions (`regions.style: engraved`): a nebula stippled (dots on a grid of
  light-years, so they stay put), a rift cross-hatched, a hazard hatched, a zone a dashed outline.
- 33 new settings, each with label, hint and `when`.
- **The templates' table** (`src/render-engine/star-templates.ts`, `src/star-look/frame-room.ts`): grounds, frames,
  star drawings and territory drawings by name. `star-map-renderer.ts`, `StarMapView.tsx`, `stars.ts`,
  `star-borders.ts` now ask the table; none names a drawing any more.
**Measured.** The twelve other looks, flat and five in 3D, photographed in the app at 1,916 × 1,118 before and after
(34 pictures): **largest difference 0**. Layers stacked against the full picture: flat largest 4 of 255 (mean
0.24), 3D largest 28 (mean 0.29); the means are rounding where the translucent parchment is laid on as a layer of
its own, no part is missing. A border in motion: six days, at least four pictures. Each of the 33 settings
changes the picture. `npm test`: 2,028 pass, 1 fails (`test/ui-style.test.ts`, spacing in `star.css`, the look
panel's file, not this step's). `test/star-antique.test.ts` 6, `e2e/star-antique.e2e.ts` 8 steps.
**Faults found.** The ruler's numbers had no room in the first build: mended. `e2e/star-atlas.e2e.ts` failed before
this step too (layers largest 4, mark 3; its probe read cover where the frame is solid): mended, 8 of 8.
`e2e/star-map.e2e.ts` 20 of 20.
**Tried and not kept.** One "ink" setting for the whole chart (each part's own colour holds it). The rose bottom
left and the key bottom right (under the app's buttons). A strongly wandering edge (dark clouds in the corners).
**Falls short.** Stars and names are smaller than the sketch's, most of all closer in. A capital's name can lie
across its power's name. The rose stands top left, not bottom left as sketched. In 3D the ruler has no ticks and
the long lines lie over the sky, not on the map's plane. The pigment's pattern slides with the map but does not
grow with the zoom. A shot's date keeps its own grey plate. Washes are evenly pale inside, less cloudy than sketched.

Pictures: `L7-whole`, `-whole-large`, `-closer`, `-3d`, `-real-stars`, `-real-3d`, `-shot`, `-poster` (`.jpg`).

## For the area's page

- **L7 is built**: template "Antique chart" (`antique-chart`); Old Chart unchanged. **Not joined into
  `claude/new-features`**: `npm test` has one failure (`test/ui-style.test.ts`: `star.css` lines 195 to 199,
  `.mood-grid`, `.mood-card`, `.mood-picture` spacing), which is the look panel's.
- New files: `src/render-engine/star-templates.ts` (the table), `src/render-engine/star-antique.ts` (the drawings),
  `src/star-look/frame-room.ts`, `src/star-look/chart-marks.ts` (pure), `test/star-antique.test.ts`,
  `e2e/star-antique.e2e.ts`.
- **How the next template adds a drawing** (no edit in `star-map-renderer.ts` or `StarMapView.tsx`):
  - a ground: one entry in `GROUNDS` (`star-templates.ts`) and the option of `space.kind` (`fields.ts`). It gets
    the classic backdrop to call or leave, and the part asked for (`base` or `nebula`).
  - a frame: one entry in `FRAMES` (`under`, `draw`, `furniture`), its room in `FRAME_ROOMS` (`frame-room.ts`) and
    the option of `frame.kind`. The screen's buttons, the furniture and a shot's date all read the room from there.
  - stars: one entry in `STARS` (a `SignSet` through `drawStarSigns` is the short way); territory: one in
    `TERRITORIES` (what goes inside the border, the line's ink, the key's swatch).
  - its values: one `theme(...)` in `themes.ts` (the eighth argument sets the route kinds' own values).
- Tests that count templates were not touched and still pass: none pins the number.
- `regions.style: engraved` and `names.capitalUpright` are general switches any template may use.

## Corrections to BUILD.md

- Part "Antique chart": the id is `antique-chart`; `old-chart` is not changed or renamed.
- The choosers now offer: space plain | deep | paper | parchment; stars dots | lights | signs | engraved; territory
  glow | light | flat | wash; frame none | atlas | chart. Routes still have one drawing.
- There is no single "ink" setting: the sepia is each part's own colour.
- The ruler's ticks and blocks are drawn in the `legend` layer with the frame; the rose's long lines in `graticule`.
- The rose is the existing compass restyled (`chart.rose`), first in its own corner (`chart.rosePos`).
- Where BUILD.md says the renderer chooses a drawing by `look.kind(...)`: it asks `star-templates.ts` now.
- The number of shipped looks is 13 (3 templates, 10 classic).
