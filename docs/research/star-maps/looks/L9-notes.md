# L9: the template "Route diagram" (notes of the session that built it)

## Decision entry (D6018)

**D6018 (24 December). The template "Route diagram".**
**Why.** For travel, trade and supply: the routes are the picture's subject. **What.** Templates `route-diagram`
(pale) and `route-diagram-dark`, after the Command table; every other look untouched; 33 new settings.
- **Lines** (`routes.kind: diagram`): thick, round, a thin edge in the ground's colour. Each route in its own
  colour where the user gave one, else from a list of eight (`diagram.c1`…`c8`) **by the order the routes were
  made**, hidden and closed ones counted: a route keeps its colour (or by kind: `diagram.colours`).
- **Shared legs side by side**: routes with the same two stops and way of travelling run each whole, in the routes'
  own order, the bundle centred on the true path; a route keeps its side round bends; where one leaves, it eases
  back over `diagram.part`. Free paths are never bundled.
- **Stops**: a disc (`diagram.fill`, ring `diagram.ink`); one capsule across a bundle; larger where routes meet,
  stronger at a route's ends, smaller in open space (each a setting).
- **Lengths**: each leg's true length (`legDistances`, `legLengthText`) in a pill on the line, once for a shared
  leg; left out where the leg is too short, rounds to 0.0, or within `diagram.pillRoom` of a stop (where its name
  will stand). Time or the route's name instead: the classic `lanes.label`.
- **`hops`, `free`, `jump`** stay true: a jump is round dots (or dashes); a route shows only while open; a traveller
  is a ringed marker with a tag, the way ahead faint (`diagram.ahead`); arrows are chevrons inside the line or one
  head at the end. **Every route setting still acts, but `lanes.glow`** (a diagram has none).
- **Stars** (`stars.kind: stops`): a star on a route is its stop's disc (ring = the star's own colour, its own size
  scales it; a capital has a centre dot; a chosen symbol is drawn round it); a star on no route is a small faint
  dot (`stops.off`, `stops.offSize`). Glow, spikes and brightness mean nothing here.
- **Names** (`names.routes`: rule | stops first | stops only; `names.meetWeight`, `names.offLines`): stops named
  in the upright face, heavier where routes meet and for capitals; a name looks for the place that covers least of
  the lines and **never stands on a pill or another stop** (with no such place it is left out until closer in).
- **Powers**: flat tints at 0.11, faint level names in spaced capitals; moving borders are the classic's. **Frame**
  (`frame.kind: diagram`): rounded panels (`diagram.panelRound`), the scale a thin bar; no rings or grid.
- **The key lists the routes** (`legend.routeList`, any look; `legend.routeTime`, `legend.routeMost`): a piece of
  the line, the name (the kind's where it has none), the whole length, the time where the route has a speed.
- **Steady in films**: a route a shot draws on has its place in the network from the first frame: no line, stop,
  pill or name moves as it grows (checked in the browser test).
**Measured.** 14 other looks flat and 7 in 3D at 1,916 × 1,118, before and after (42 pictures): **largest
difference 0**. Layers against the full picture: flat largest 4 of 255 (mean 0.014), 3D 3 (0.005); a shot's 17
layers: 3 (0.001), dark 2, 3D 3. Each of the 33 settings changes the picture. One frame (median of 15), Plain White
| Atlas | Route diagram: flat 26 | 40 | 53 ms; closer 32 | 77 | 53; 3D 118 | 125 | 134. `npm test` 2,511 pass, 0
fail (joined); `test/star-diagram` 10; `e2e/star-diagram` 8 of 8, `star-map` 20, `-atlas` 8, `-antique` 8, `-command` 9.
**Tried and not kept.** Stops' shapes by the lines that have reached them (names jumped in a film); room of 26
for names (half the pills lost; 12 let a name on a pill; 18 kept); lines 5 wide (thin); curved power names.
**Falls short.** A traveller's tag can cover a name, the traveller a pill (both move on). In a crowd a stop can
lose its name or a leg its length until closer in; in 3D far stops pile up. The plan is worked out three times a
frame, not kept. Jumps have no portal rings. More than eight routes without own colours repeat the list.

## For the area's page

- Pictures: `L9-whole` (classic Plain White | sketch | new), `-whole-large`, `-closer` (classic | new), `-dark`,
  `-real-stars` (the real stars round the Sun, eight routes; whole and closer), `-real-others` (the same in Plain
  White and dark), `-3d`, `-shot` (with its date, flat and 3D), `-poster`, `-on-atlas` (the diagram's routes and
  key on the Atlas's plate) (`.jpg`).
- **L9 is built**: template "Route diagram" (`route-diagram`) and "Route diagram (dark)" (`route-diagram-dark`,
  one entry in `THEMES`; drop that entry if one gallery card is wanted: the dark sheet is then eight colours, two
  disc colours and the ground by hand).
- New files: `src/render-engine/star-diagram.ts` (the drawings), `src/star-look/route-diagram.ts` (pure: colours
  by order, bundles, offsets, stops, pills, the key's words), `test/star-diagram.test.ts`,
  `e2e/star-diagram.e2e.ts`; the recipe `trial/route-diagram.e2e.ts.txt` (the trial map with five more routes; the
  real stars with eight; pictures, a shot's layers in numbers, frame times).
- **Parts usable in any look**: `routes.kind: diagram`; `stars.kind: stops`; `frame.kind: diagram`;
  `legend.routeList` (the key's list of routes; the classic "Routes" part is then headed "Kinds of route");
  `names.routes`, `names.offLines`, `names.meetWeight`.
- **Hooks in older files**: `star-routes.ts` (exports of `legsOf`, `legUpTo`, `alongLegs`, `strokePts`,
  `arrowHead`, `chevrons`, `marker`, `dashes`, `Leg` with `from`/`to`; the `diagram` case; the key's route rows and
  a value column; `Furniture.byId`), `stars.ts` (`StarMarks.travel`, `NameOptions.travel`; the names' guide),
  `star-templates.ts` (`FRAMES.diagram`, `STARS.stops`), `frame-room.ts`, `fields.ts` (`lanes.width` now reaches 14),
  `themes.ts`.
- **The renderer hands three things over, one line each** (`src/render-engine/star-map-renderer.ts`):
  `marks.travel = { routes, t, reveal }` after the marks are built (the stars need the routes to be stops);
  `travel: marks.travel` in the options of `drawStarNames`; `byId: scene?.byId` in the furniture (the key's
  lengths). No other shared file of the whole software was touched; records: none.
- A star's own look in a diagram: colour = the disc's ring (or its dot off a route), size = the disc's or dot's
  size; glow and spikes pass. Settings of the discs stand on the Routes page and show with `routes.kind: diagram`.
- Regions: none of this template's drawings decides by a region's kind. They are the classic soft regions, which
  draw a kind they do not know as a soft filled patch (never nothing); `dust` was not there yet when this was built.
- Tests that count templates were not touched and still pass: none pins the number.

## Corrections to BUILD.md

- Part "Route diagram": there are two gallery entries, pale and dark. The colours come by the routes' order of
  making (eight settings), not by kind, unless `diagram.colours` says kind.
- The choosers now offer: routes lines | display | diagram; stars dots | lights | signs | engraved | blips | stops;
  frame none | atlas | chart | display | diagram.
- "Stars off every route … unnamed (a setting)": the setting is `names.routes` (stops only), on the Names page.
- The key's list of routes is `legend.routeList`, a part of the key for any look.
- The number of shipped looks is 16 (6 templates, 10 classic).
