# L9: the template "Route diagram" (notes of the session that built it)

## Decision entry (D6018)

**D6018 (24 December). The template "Route diagram".**
**Why.** For travel, trade and supply: the routes are the picture's subject. **What.** Templates `route-diagram`
(pale) and `route-diagram-dark`, after the Command table; every other look untouched; 35 new settings.
- **Lines** (`routes.kind: diagram`): thick, round, a thin edge in the ground's colour. Each route in its own
  colour where the user gave one, else from a list of eight (`diagram.c1`…`c8`) **by the order the routes were
  made**, hidden and closed ones counted: a route keeps its colour (or by kind: `diagram.colours`).
- **Shared legs side by side**: routes with the same two stops and way of travelling run each whole, the bundle
  centred on the true path; a route keeps its side round bends and eases back where one leaves (`diagram.part`).
- **Stops**: a disc (`diagram.fill`, ring `diagram.ink`); one capsule across a bundle; larger where routes meet,
  stronger at a route's ends, smaller in open space. **Lengths**: each leg's true length in a pill on the line,
  once for a shared leg; left out where the leg is too short or within `diagram.pillRoom` of a stop.
- **`hops`, `free`, `jump`** stay true: a jump is round dots (or dashes); a route shows only while open; a traveller
  is a ringed marker with a tag, the way ahead faint. Every route setting still acts, but `lanes.glow`.
- **Stars** (`stars.kind: stops`): a star on a route is its stop's disc (ring = its own colour); one on no route
  a small faint dot. **Names** (`names.routes`, `.meetWeight`, `.offLines`): stops named upright, heavier where
  routes meet, at the place that covers least of the lines, **never on a pill or another stop**.
- **Powers**: flat tints, faint level names. **Frame** (`frame.kind: diagram`): rounded panels, a thin scale bar.
  **The key lists the routes** (`legend.routeList`). **Steady in films**: a route drawn on moves nothing else.
- **In 3D** (second round; `diagram.depth`: plane | stars). **Kept as the template's value: on the map's plane.**
  Every stop stands at its star's foot, and lines, capsules, pills, arrows and traveller lie there: the flat map's
  diagram, tilted. Each star is a small dot at its true height, on a plain stalk from its stop (`diagram.stalks`);
  names stay with the stops; a pill is the leg's true length. **Why**: on the real stars the heights are as large
  as the map: between the stars the lines stand as a sheaf of steep strokes and no route can be followed; on the
  plane each reads as on the flat map (`L9-3d-both`). From the side the lines rise to the stars, smoothly.
- **The plan is kept** (second round): the network while the look, the routes, the stars and the date stand; its
  layout while the view, the stars shown, a shot's cues and the surface's measure of words stand (the screen
  measures words 7 % wider than an export: each keeps its own plan); what names keep off is a grid kept with it.
**Measured.** All 16 looks flat and in 3D, before and after (64 pictures): the 14 others and the diagram's flat
map **0**; only the diagram in 3D differs. A whole frame, the looks turn about (medians of 25, two runs), Plain
White | Atlas | diagram, before → after: plan's map, view standing 16–20 | 37–45 | 36–46 → 18–19 | 39–43 | **34–35**
ms; view moving 27–38 | 45–57 | 49–54 → 29–30 | 46–50 | 48–51; real stars, 8 routes 18–22 | 21–30 | 19–26 → 19–22 |
22–24 | 17–21; 54 routes 33–44 | 27–38 | **84–101 → 34–43**. `npm test` 2,513 pass, 0 fail; `e2e/star-diagram` 9 of 9.
**Tried and not kept.** Stops' shapes by the lines that have reached them (names jumped in a film); room of 26
for names (half the pills lost; 12 let a name on a pill); lines 5 wide; curved power names; one kept plan for
every surface (a pill of the screen's measure came into an export's picture); a shot's date in word spaces.
**Falls short.** While the view moves on the plan's map the diagram costs what the Atlas does, not less. In 3D on
the plane a click finds a star where it stands, not at its stop; on the real stars the stops' stalks stand close
and few lengths have room. A traveller's tag can cover a name; in a crowd a stop can lose its name until closer
in. Jumps have no portal rings. More than eight routes without own colours repeat the list.

## For the area's page

- Pictures: `L9-whole` (classic Plain White | sketch | new), `-whole-large`, `-closer` (classic | new), `-dark`,
  `-real-stars` (the real stars round the Sun, eight routes; whole and closer), `-real-others` (the same in Plain
  White and dark), `-3d` (on the plane: the plan's map, the real stars), `-3d-both` (both ways, both maps), `-shot`
  (with its date, flat and 3D), `-poster`, `-on-atlas` (the diagram's routes and key on the Atlas's plate) (`.jpg`).
- **L9 is built**: template "Route diagram" (`route-diagram`) and "Route diagram (dark)" (`route-diagram-dark`,
  one entry in `THEMES`; drop that entry if one gallery card is wanted: the dark sheet is then eight colours, two
  disc colours and the ground by hand).
- New files: `src/render-engine/star-diagram.ts` (the drawings), `src/star-look/route-diagram.ts` (pure: colours
  by order, bundles, offsets, stops, pills, the key's words), `test/star-diagram.test.ts`,
  `e2e/star-diagram.e2e.ts`; the recipe `trial/route-diagram.e2e.ts.txt` (the trial map with five more routes; the
  real stars with eight, and 40 more for the times; pictures, a shot's layers in numbers, frame times).
- **Parts usable in any look**: `routes.kind: diagram`; `stars.kind: stops`; `frame.kind: diagram`;
  `legend.routeList` (the key's list of routes; the classic "Routes" part is then headed "Kinds of route");
  `names.routes`, `names.offLines`, `names.meetWeight`.
- **Hooks in older files**: `star-routes.ts` (exports of `legsOf`, `legUpTo`, `alongLegs`, `strokePts`,
  `arrowHead`, `chevrons`, `marker`, `dashes`, `Leg` with `from`/`to`; the `diagram` case; the key's route rows and
  a value column; `Furniture.byId`; second round: `legsOf` takes a `lift`, 1 for every caller before), `stars.ts`
  (`StarMarks.travel`, `NameOptions.travel`; the names' guide; second round: a stop's name stands at `guide.at`),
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
- **Where the later step gives `dust` its drawing and key sample in this template**: nowhere in the diagram's own
  files. Both are the classic's, in `src/render-engine/star-routes.ts`: the body in `RegionPainter` (`body` and
  `draw`, the lines that decide by `region.kind`), the key's sample in `drawFurniture` (the rows of `regionKinds`,
  the plain branch after the engraved and display samples); its colour is a `regions.dust` in `fields.ts` and `BASE`.
- **The comparison script is mended** (`trial/before-after.e2e.ts.txt`): it reads the looks from `THEMES`, so it
  photographs every shipped look flat and in 3D with no hand edit: now 16 looks, 64 pictures, 4 minutes (`LOOKS=`
  for a few). `trial/compare.py` compares the looks both runs have and names those only one has.
- **In 3D on the plane a click finds a star where it stands** (`starAt` in `StarMapView.tsx`, not this step's file):
  to let a stop's disc be clicked, that routine would ask the diagram where the stop is (`nameGuide(...).at`).
- Tests that count templates were not touched and still pass: none pins the number.

## Corrections to BUILD.md

- Part "Route diagram": there are two gallery entries, pale and dark. The colours come by the routes' order of
  making (eight settings), not by kind, unless `diagram.colours` says kind.
- The choosers now offer: routes lines | display | diagram; stars dots | lights | signs | engraved | blips | stops;
  frame none | atlas | chart | display | diagram.
- "Stars off every route … unnamed (a setting)": the setting is `names.routes` (stops only), on the Names page.
- The key's list of routes is `legend.routeList`, a part of the key for any look.
- The number of shipped looks is 16 (6 templates, 10 classic).
- Part "Route diagram", 3D: "the lines follow the true paths between the stars" is now the other value of a
  setting (`diagram.depth: stars`); the template's value is the map's plane (second round, the parent's word).
