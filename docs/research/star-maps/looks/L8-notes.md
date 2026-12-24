# L8: the template "Command table" (notes of the session that built it)

## Decision entry (D6015)

**D6015 (24 December). The template "Command table"** (round 2, the same day, folded in).
**Why.** A tactical display for giving orders. **What.** Template `command-table`, after the Antique chart;
`command` and `holo-table` untouched; 40 new settings.
- **Display** (`space.kind: screen`): the classic ground (the sketch's blue-black), barely lit towards the middle in
  `screen.colour`, fine level lines whole pixels apart: the sheet's, still as the map slides. **Glow** (`screen.glow`,
  0 = crisp): wide faint strokes under bright strokes, a soft disc under held and ranked blips; no blur filter.
  **One setting recolours the display** (`screen.hue`, degrees): its light and lines, rings and bearings, frame,
  panels' ink, header, date, stars' names, unclaimed blips and brackets turn; powers, routes, warnings never.
- **Rings with bearings are the grid's** (`grid.kind: bearings`; the map's grid switch shows them). Every tenth
  light-year stronger and labelled; a rim with ticks every 5°, longer every 10°, three-digit figures every 30°. 000
  points where the map's compass points; figures stay level, turn with the map; in 3D all lie in the map's plane.
- **Hatched zones** (`territory.kind: hatch`): each power's own Pattern settings as fine hatching, a short lit band,
  a bright thin line. Ground held of another, or disputed, is hatched across in the other's colour. **Spacing is
  in points of the sheet**; the hatching slides and turns with the map. Moving borders are the classic routines'.
- **Blips** (`stars.kind: blips`): held = solid diamond in the holder's colour; unclaimed = hollow square in the
  stars' colour; capitals and major stars in corner brackets. A star's own colour is its sign's, whoever holds it;
  its size scales the sign; a chosen symbol replaces the brackets; spikes are passed over. Stalks are the classic.
- **Tags**: names in spaced capitals of the fixed-width face, **a held star's name tinted by its holder**
  (`names.holderTint`, any look; 0.7 here); under capitals and major stars (`names.data`) the star's own class,
  brightness, height. A power's name is a boxed tag (`territory.nameTag`), level, clear of named stars where it can.
- Routes (`routes.kind: display`): the classic lines with the glow, each leg's length in ly (**in every look a
  leg that rounds to 0.0 now gets none**). Range rings dashed, with name and reach. Regions (`regions.style:
  display`): nebula and rift dotted, hazard warning hatching, zone outlined; **an unknown kind is a nebula**.
- **Frame** (`frame.kind: display`): corner marks; a header with title, subtitle and the map's own facts (radius,
  powers holding ground now, stars shown, the date unless a shot writes it large); lit-cornered panels; a scale.
**Measured.** Empty ground, sketch | new: outside the rings 3, 11, 14 | 3, 10, 14; inside 3, 11, 14 | 4, 13, 16.
13 other looks flat and 6 in 3D at 1,916 × 1,118 before and after, both rounds (38 pictures): **largest difference
0**, 0 labels differ: no other template writes lengths, and the plan's map drew no 0.0 label before (the rule: a unit
test). Layers against the full picture: flat largest 4 of 255 (mean 0.05), 3D 30 (0.07); a shot's 17 layers: 9
(0.28). A border in motion: six days, four pictures or more. Each setting changes the picture. One frame (median
of 15), Atlas | Command Display | Command table: flat 41 | 22 | 56 ms; closer 60 | 28 | 80; 3D 131 | 115 | 125.
`npm test` 2,473 pass, 0 fail (joined); `test/star-command` 11; `e2e/star-command` 9 of 9, `star-map` 20, `-atlas` 8, `-antique` 8.
**Shared files touched** (by the parent's leave, one line each): see "Shared files touched" below; records: none.
**Tried and not kept.** The screen's light as a layer of its own, the classic dark corners (rounding: mean 0.6);
the blips' glow in the glow layer; figures inside the rim; six strokes for the band; a green, well-lit ground.
**Falls short.** The hue setting does not turn the ground itself (near black) nor regions' colours. Closer in, a
power's tag can lie partly outside the picture. The hatching does not grow with the zoom. An export's glow layer
stays empty (alone it is not told who holds a star: `needsBorders`, renderer). A flat frame costs a third more than
the Atlas's. While a shot's date fades in or out the header's date is already gone (the overlay's frames decide).

## For the area's page

- Pictures (all remade in round 2): `L8-whole` (classic Command Display | sketch | new), `-whole-large`, `-closer`
  (classic | new; there is no closer sketch), `-3d`, `-real-stars`, `-real-closer`, `-real-3d`, `-shot`, `-poster`,
  `-colours` (the one hue setting at 40, 230 and 300) (`.jpg`).
- **L8 is built**: template "Command table" (`command-table`); Command Display and Holo Table unchanged.
- New files: `src/render-engine/star-command.ts` (the drawings), `src/render-engine/star-bearings.ts` (rings with
  bearings), `src/star-look/bearings.ts`, `star-data.ts`, `display-marks.ts` (pure), `test/star-command.test.ts`,
  `e2e/star-command.e2e.ts`.
- **The two parts L10 will use are parts of their own, in any look:**
  - rings with bearings: `grid.kind: bearings` with `bearings.strong`, `.tick`, `.long`, `.figures`, `.side`,
    `.size`, `.tickLength`, `.upper` and the grid's own settings; drawn by `drawBearingRings`, reached through
    `drawStarGrid` (flat, and on the 3D sheet). Its glow comes only with a screen ground.
  - a line of a star's data under its name: `names.data` (none, capitals, capitals and major, named, all) with
    `names.dataClass`, `.dataMag`, `.dataHeight`, `.dataSize`, `.dataOpacity`; the words from `star-data.ts`, the
    hook in `drawStarNames` (name and line are placed as one block; the height is then not written after the name).
- New hooks in the templates' table (all optional): a territory drawing's `pattern`, `stripes`, `core`, `bloom`; a
  star drawing's `keyRows` gets a fourth argument (does any power hold ground); a frame's furniture `upper` (the key
  in capitals); `Furniture.starCount` and `.dated`.
- General switches any template may use: `territory.nameTag` (with `territory.tagPanel`), `lanes.upper`,
  `places.upper`, `regions.nameUpper`, `regions.style: display`, `routes.kind: display`, `names.holderTint`.
- **One date in a shot:** `headerFacts` (`src/render-engine/star-command.ts`) reads `f.dateShown` of the
  `Furniture` it is handed (the optional field is declared in `star-routes.ts`); true: the header's date is left out,
  the other facts stay. A shot sets it for each frame its date overlay is on (below); `L8-shot.jpg` shows it.
- **Shared files touched** (each by the parent's leave, each one line and no more):
  - `src/render-engine/star-map-renderer.ts`: `holders: marks.rings` in the options of the `drawStarNames(...)`
    call (who holds each star, for `names.holderTint`); `dateShown: !!opts.dateShown` in the furniture, beside `dated`.
  - `src/render-engine/map-renderer.ts`: `dateShown?: boolean` on `RenderOptions`, with its comment.
  - `src/presentation/export-driver.ts`: in `shotFrame`, `dateShown: shot.overlays.some((o) => o.kind === 'date' &&
    frame >= o.inFrame && frame <= o.outFrame)` (the preview and every export use that one function).
  - The renderer's `starCount` and `dated` are the parent's own (f8dd2166).
- **The app's buttons over the key:** the display frame hands out what the view would need: the renderer's
  `lastPanels` / `keepClear` holds every panel of this frame too (checked in `e2e/star-command.e2e.ts`).
- A display's own colours go through `displayInk` (`star-look/display-marks.ts`); a later part that should turn
  with `screen.hue` passes its colour through it.
- A new kind of region gets its display drawing in `drawDisplayRegion` and its key sample in
  `displayRegionSample` (`star-command.ts`, `DISPLAY_KINDS`); an unknown kind is drawn as a nebula.
- Routes now have a second drawing, so the Routes page shows its chooser.
- Tests that count templates were not touched and still pass: none pins the number.

## Corrections to BUILD.md

- Part "Command table": the rings and bearings are a kind of grid (`grid.kind: bearings`), not part of the frame.
- The header holds the map's title, subtitle and its own facts (radius, powers, stars, date). It does not say
  "where the view stands", and the scale stays a panel of its own (a ticked bar).
- The choosers now offer: space plain | deep | paper | parchment | screen; stars dots | lights | signs | engraved |
  blips; territory glow | light | flat | wash | hatch; routes lines | display; frame none | atlas | chart | display;
  grid rings | squares | hexagons | bearings; regions soft | engraved | display.
- The screen's light and lines are drawn in the `background` layer, the blips' glow in the `stars` layer.
- One setting recolours the whole display: `screen.hue` (a hue turn in degrees); `screen.colour` is the screen's
  light and lines alone.
- `names.holderTint` (a held star's name in its holder's colour) is a setting of the names, for any look.
- The number of shipped looks is 14 (4 templates, 10 classic).
