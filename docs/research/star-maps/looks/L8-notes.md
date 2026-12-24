# L8: the template "Command table" (notes of the session that built it)

## Decision entry (D6015)

**D6015 (24 December). The template "Command table".**
**Why.** A tactical display, for a map that is used to give orders: the third template that is another drawing.
**What.** Template `command-table`, after the Antique chart; `command` and `holo-table` untouched. 38 new settings.
- **Display** (`space.kind: screen`): the classic ground, lit towards the middle in `screen.colour`, with fine level
  lines whole pixels apart. Both are the sheet's: still as the map slides. **Glow** (`screen.glow`, 0 = crisp): one
  or two wide faint strokes under each bright stroke, a soft disc under held and ranked blips; no blur filter.
- **Rings with bearings are the grid's** (`grid.kind: bearings`; the map's grid switch shows them). Every tenth
  light-year stronger and labelled; a rim with ticks every 5°, longer every 10°, three-digit figures every 30°. 000
  points where the map's compass points; figures stay level, turn with the map; in 3D all lie in the map's plane.
- **Hatched zones** (`territory.kind: hatch`): each power's own Pattern settings as fine hatching, a short lit band,
  a bright thin line. Ground held of another, or disputed, is hatched across in the other's colour. **Spacing is
  in points of the sheet**; the hatching slides and turns with the map. Moving borders are the classic routines'.
- **Blips** (`stars.kind: blips`): held = solid diamond in the holder's colour; unclaimed = hollow square in the
  stars' colour; capitals and major stars in corner brackets. A star's own colour is its sign's, whoever holds it;
  its size scales the sign; a chosen symbol replaces the brackets; spikes are passed over. Stalks are the classic.
- **Tags**: names in spaced capitals of the fixed-width face; under capitals and major stars (`names.data` says
  which) the star's own class, brightness and height. A power's name is a boxed tag in its colour
  (`territory.nameTag`), level, at the territory's anchor or beside it where that covers fewer named stars.
- Routes (`routes.kind: display`): the classic lines with the glow, each leg's length in ly. Range rings dashed,
  with name and reach. Regions (`regions.style: display`): nebula and rift dotted with a faint fill, hazard
  warning hatching, zone a plain outline; **an unknown kind is drawn as a nebula**.
- **Frame** (`frame.kind: display`): corner marks; a header with title, subtitle and the map's own facts (radius,
  powers holding ground now, stars shown, the date where the map has dates); lit-cornered panels; a ticked scale.
**Measured.** 13 other looks flat and 6 in 3D, in the app at 1,916 × 1,118, before and after (38 pictures): **largest
difference 0**. Layers against the full picture: flat largest 4 of 255 (mean 0.05), 3D 28 (0.06); a shot exported
with 17 layers: largest 9, mean 0.28, none over 12. A border in motion: six days, four pictures or more. Each
setting changes the picture. **One frame** (median of 15, 1,274 × 970, software drawing), Atlas | Command Display |
Command table | glow 0: flat whole 41 | 22 | 56 | 52 ms; closer 60 | 28 | 80 | 76; 3D 131 | 115 | 125 | 127.
`npm test` 2,467 pass, 0 fail (joined); `test/star-command` 10; `e2e/star-command` 9 of 9, `star-map` 20, `-atlas` 8, `-antique` 8.
**Shared files changed:** none. The renderer (the parent's, f8dd2166) gained `starCount` and `dated` for the header.
**Tried and not kept.** The screen's light as a layer of its own, and the classic dark corners (a faint wash loses
colour to rounding: mean 0.6). The blips' glow in the glow layer. Figures inside the rim. Six strokes for the band.
**Falls short.** `screen.colour` tints the screen's light and lines only: grid, frame, names and panels keep their
own colours, so another colour of display takes several settings. The ground is lighter and greener than the
sketch's; names are not tinted by power. Closer in, a power's tag can lie partly outside the picture. A shot that
shows its date has the date in the header too (`display.date` turns it off). The hatching does not grow with the
zoom. The glow layer of an export stays empty. A flat frame costs a third more than the Atlas's.
**Faults found, not this step's.** A leg between two stars of one system is labelled "0.0 ly" (every look). Drawn
alone, the `starGlow` layer is not told who holds a star (`needsBorders`, renderer): so the blips' glow moved.

## For the area's page

- Pictures: `L8-whole` (classic Command Display | sketch | new), `-whole-large`, `-closer` (classic | new; there is
  no closer sketch), `-3d`, `-real-stars`, `-real-closer`, `-real-3d`, `-shot`, `-poster` (`.jpg`).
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
  `places.upper`, `regions.nameUpper`, `regions.style: display`, `routes.kind: display`.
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
- There is no single accent colour for the whole display: `screen.colour` is the screen's light and lines.
- The number of shipped looks is 14 (4 templates, 10 classic).
