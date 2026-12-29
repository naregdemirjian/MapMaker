# Flat maps and city maps: decisions (D8000 to D8999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D8000. The rules: `docs/STREAMS.md`.

### D8000. Flat landscape maps: the overhaul planned, with pictures (22 December 2026; nothing built)

**Why.** The user (22 December): flat maps, city and landscape, are "extremely bad" and inconvenient: a lake only with
a straight tool, everything manual, and "whenever I change some parts of the land, the quality of the actual map drops
down severely". Wanted: a plan for a big improvement, landscapes first: how good the maps look, their views
("especially a terrain view"), the in between (decent terrain yet very minimal), colours and mild textures, and how
land is adjusted. The words in full: the area's page.

**What.** A plan and six sheets in `docs/research/flat-maps/landscape-quality/` (`PLAN.md`, `sheets/`, `CAUSES.md`,
`RESEARCH.md`, `kit/`). Nothing in `src/` changed.

**Seen in the app** (a Region of 500 × 350 km at 1,916 × 1,118; `kit/tour2.mjs` to `tour5.mjs`; pictures in `app/`):
- No terrain view: the View button gives a flat map "Plain map" alone; the five themes change colours only.
- **The quality drop, reproduced**: one raised peak far away turns a whole island flat green. The land's colours are
  stretched from the map's lowest to its highest height; the Auto height lines (25 m → 100 m) and the spot heights
  follow the same range. A stroke also replaces the land's fine shape with its own smooth tube.
- Relief hardly shows before any change: shading is true to scale (no exaggeration at 500 m cells); one pixel a cell,
  enlarged soft.
- Lakes, woods, areas: clicked corners, straight sides; no free hand anywhere. Rivers: straight pieces, under a
  pixel wide at this scale, run on into the sea.
- The brush starts 150 m wide, 10 m strong on any map (nothing shows on a region); a stroke leaves a chain of rings
  (the largest of round dabs).
- Rivers and lakes do not follow a change of the ground. A river found downhill can run along the map's edge.

**Planned** (`PLAN.md`): three views of one flat map (Flat, Light terrain, Terrain); colours, lines and spot heights
tied to real heights; relief drawn for the zoom, light from the upper left, warm and cool; water lighter at the
shore, rivers that widen and end at the shore; free-hand and curved drawing; a land and sea brush with a roughness;
a ridge line that builds a range; brushes without rings at sizes that fit the map; finer ground where worked; mild
textures; a mark where water and ground disagree. Twelve steps, about 11 sessions; the first three (2½) end the
quality drop and give the terrain view. All in the area's own files but the view list (shared).

**The aim, sketched** (`kit/land.py`, `looks.py`; two tries each, as budgeted): a test land built from six strokes,
drawn in the three looks, beside the app today with the same land and beside real maps (US National Park Service,
Natural Earth: public domain; `refs/SOURCES.md`). Sketches, not the app.

**For the user to decide** (recommended: yes to each): the three views and their names; a ridge line may build ridges
and valleys not drawn one by one (near D387; a detail setting, 0 = plain); mild textures on flat maps (D194 was
written for planets); kept flat maps take the new drawing at once (the land itself unchanged); a little coast
roughness by default.

**Checked.** The faults and their causes, in the app and in the code. **Guesses.** The costs; that the new relief
draws fast enough while brushing (to measure before step 2); that finer ground fits memory and kept projects
(before step 9); the colours of the sketches.

## D8001 to D8004: the overhaul's first four steps, built (22 December 2026)

The user: "start the steps and do them all automatically". The five decisions of D8000 taken as recommended.

- **D8001, colours, lines and spot heights tied to real heights.** Land colours run by the height above the sea on a
  scale the map's size alone sets (`heightScale`: 3,000 m for a region, 150 m for a town; even steps a doubling),
  the sea's by real depth. The Auto height lines follow the relief most of the map has (2nd to 98th hundredth,
  `reliefOf`), not lowest to highest; spot heights likewise, up to 120. Checked in the app: the far mountain of
  D8000 no longer recolours the island nor changes its lines (`built/steps1-3-c1.jpg`).
- **D8002, relief that reads.** Slopes steepened for the cell (4 to 16 times, 0.6·√cell), the steepest held back;
  lit sides a little warm, shaded darker and cool; hollows darker, tops lighter (a box mean of 15 cells). Drawn in
  one pass without per-pixel lists. Still one pixel a cell (finer ground is step 9).
- **D8003, three views**: Flat, Light terrain, Terrain at the View button (keys 1 to 3), kept with the map, no step
  of Undo (`view-fields.ts`). A kept map opens in Terrain. Flat has no heights; Light has the colours at 0.3, the
  relief at 0.45, lines faint without numbers. Shared files touched: `ui/map-views.ts` (the list), `ui/store.ts`
  (the choice), `ui/commands.ts` and `Shell.tsx` (names, icons), `world-model/view-fields.ts` (one line).
- **D8004, water and woods.** A river is drawn to the shore only (the river kept whole); far out it is a line that
  widens from 0.7 to 2.4 px. The sea is lighter at the shore. A wood too far out for trees is a tint of its trees.
- Tests: 1,638 pass (one changed: a flat map's views). Not kept: nothing tried.

## D8005 to D8008: brushes mended, free hand, land and sea, ranges (22 December 2026)

- **D8005, brushes.** A cell has of the brush what its distance to the stroke's line gives (no chain of rings).
  Size and strength fit the map until the user sets them (`brushFor`: a 25th of the map wide; 20 km and 200 m on a
  region, where 150 m and 10 m showed nothing). Smooth takes the mean of a box that grows with the brush.
- **D8006, free hand.** In Water (river along my line, Draw a lake) and Land a drag draws the thing along the hand
  (thinned to 1.5 px, a ring rounded); a click is a point as before. A tick Curved rounds a clicked lake (on) or
  area (off at first: fields have straight sides).
- **D8007, Land and Sea brushes.** They paint to and from the sea level by the highest (lowest) of ground and
  stroke, so strokes join without tubes; the edge moved by Roughness (0.3 at first; 0: as drawn).
- **D8008, Mountain range and Hills brushes** (the user's decision 2, taken as recommended). A line becomes a range:
  the brush's body times ridged noise, bent; Detail 0.7 at first (0: plain), "Another shape" for other ridges; the
  same stroke gives the same land. Instant (no flow worked out: valleys are the noise's, not carved by water).
- Checked in the app on an Empty region, by hand (`kit/tour7.mjs`, `built/steps5-8.jpg`). Not kept: nothing tried.

## D8009 to D8012: the last steps; finer ground measured, not built (22 December 2026)

- **D8009, finer ground: not built.** Measured in the test browser on a region (700,000 cells): the whole ground
  picture is drawn again in 60 to 210 ms after a change. The next finer round cell (200 m for 500 m) is 6 times the
  cells: about 0.4 to 1.3 s a stroke, and what it does to memory, saving and kept projects is not measured. It needs
  a session of its own (finer cells only where worked, or the picture made in parts). Near in, relief stays soft.
- **D8010, paper grain** (decision 3 as recommended): a mild grain over the ground in the screen's pixels, up to 5
  in 100, a tick in the look's drawn parts ("Paper grain", on unless turned off; kept through a change of look).
  Woods, rock and water textures of their own: not built.
- **D8011, waters that fit.** In the Water step a ring marks a lake with ground above its water or a river that
  would climb (more than a 150th of the map's height scale); "Fit the ground" levels under the lake and gives the
  river a bed that never climbs, one Undo. The waters stay as drawn; nothing is done unasked.
- **D8012, the starts remade.** Rolling hills, Hills and ridges and An island are built with ridged noise, with
  plains between the heights (before: soft lumps). Kept maps are untouched (a start is only made when asked).
- Checked in the app (`kit/tour8.mjs`, `built/steps10-12.jpg`); 1,638 tests pass, type check and build pass.

## D8013: the ground brushes work as paint (22 December 2026)

The user: "It should apply on the fly so you could circle around the same place and it goes higher and higher".

- A stroke is applied while it is drawn and seen at once; let go, it is kept as one step of Undo. Each cell gathers
  of the brush by the way the brush travels past it (the fall-off summed along the line: one straight pass gives
  the Strength under its middle), so one pass is even, a second pass adds as much again, and the amount does not
  depend on the hand's speed or the computer's. Flatten, Terrace and Smooth go no further than fully done; Land and
  Sea go by the distance to the line (painting twice does not raise twice). A press without a drag: one dab.
- While held, only the cells the last move changed are drawn again; height lines and spot heights stay as they
  were until the stroke is kept. `sculptGround` runs the same routine.
- **Checked** in the test browser on a region (`kit/tour9.mjs`, `built/live-brush.jpg`): one pass 200 m; the same
  place circled three times in one stroke 610 m, seen growing while held; a slow and a fast hand both 200 m; one
  Undo takes the whole stroke back. About 20 ms more a move for the drawing (700,000 cells, the test browser).
  **A guess**: that it keeps up as well on the user's computer and with the widest brushes; not measured there.

## D8014: mends after the parent's look: small maps, the grain, a stroke's landing (22 December 2026)

Faults against the plan's own marks, found by the area's parent at 8397f92 and seen again here (`kit/tour10.mjs`).

- **Small maps were dark and rough in Terrain** (4 × 3 km, start Landscape: crumpled brown badlands; 40 × 30 km
  nearly even ground). Causes: slopes steepened 4 times at least; made land 60 m high on every map up to 60 km; the
  colours' scale 150 m with 20 m of base already a third up. Now three rules by the root of the size: steepening
  0.6·√cell from 1.5; made land 30·√km high (60, 190, 670 m at 4, 40, 500 km); colours to 147·√km (270, 870,
  3,000 m), less bent. The darkest shade half the colour (was 0.4); made land with four ridge octaves (was six).
  **Checked**: the same start at 4, 40 and 500 km, whole map, Terrain, Light terrain and Flat, alike and calm
  (`built/three-sizes.jpg`; before: `three-sizes-before.jpg`).
- **The paper grain was blotchy**: specks a pixel or two fine at up to 3.5 in 100, no blots (`grain-before-after.png`).
- **A stroke took 0.6 to 1.2 s to land**: the height lines went over the whole ground once for every level. One pass
  now, each square asked for the levels that cross it; ends found by number. The same lines (3,560 compared with
  the routine before, to 5e-14 of a cell), 4 to 12 times faster; letting go to picture 0.3 to 0.43 s.
- A kept map's ground is unchanged; its look follows (hills on a kept town are fainter than at D8002).
- **Guesses**: the looks on the user's own maps and screen; the four other colour themes and city maps not looked at.

## D8015: sharp close-ups, part one: the ground drawn for the screen from near (22 December 2026)

The user: "Build sharp close-ups". Close in, a flat map's land was a blur with straight-sided height lines over it:
the picture is painted a pixel a cell and enlarged, and a region's cell is 500 m (four wheel notches in a cell is
some 12 pixels wide, eight notches in some 60).

- **What it is.** Where a cell is wider than two and a half of the screen's pixels, the view is laid with pictures
  made for the screen: one smooth surface over the cells' heights (`render-engine/flat-fine.ts`) gives the height
  and the slope at every pixel, for the colours, the shading and the sea alike. The height lines and the coast are
  taken from the same surface every two pixels, so they are smooth and sit where the shading bends; the numbers on
  them are moved onto them. From afar (and for every kept thing) nothing changes: no height is touched.
- **What it gives and what it cannot.** It sharpens the light and the lines. It adds no shape: a cell is still
  500 m on a region, and a brush smaller than a cell still cannot make a form (part two, finer heights).
- **How.** Pictures of 256 pixels, kept between drawings; one missing is made in the drawing if 6 ms are left, else
  in turns of 12 ms between drawings, the middle of the view first; the far picture and the near pictures of other
  zooms stand in meanwhile (no flicker). Nothing is made while the wheel turns. Those just outside the view are
  made when the view rests. Nearer than four pixels a cell they are made at half the screen's fineness and enlarged
  smoothly (the surface bends too slowly for it to show; a view is made four times sooner). Where heights change (a
  stroke under way, kept, undone) only the pixels round the change are made again. A picture made of the map
  (poster, parts sent out) gets them all at once: **`colours` and `shading` come out sharp too**.
- **Besides, a stroke lands sooner**: the far picture of the stroke under way is handed on to the kept ground and
  only the stroke's cells are painted again (the whole picture before, at both ends of every stroke); from near
  only every fifth of the cells' lines is worked out (for the numbers). The colours by height come from a table.
- **Measured** in the test browser at 1,916 × 1,118 (`kit/tour11.mjs`, the same land by a fixed seed; before → after):
  moving the map 4 notches in, frames 17 ms, nine in ten under 20 → 23; 8 notches in 17 → 18; zooming in four
  notches, nine in ten under 25 to 46 → 30 to 58; a piece of a live stroke 11 → 14 ms, nine in ten under 38 → 39;
  **letting a stroke go 262 → 153 ms**; sharp 0.16 to 0.27 s after the wheel rests. A near picture takes 4.4 ms.
  The whole map from afar: 99.5 in 100 pixels the same, the rest one step of 255 off (the table).
- **Checked in the app, in pictures** (`built/sharp-near-*.jpg`): Island and Landscape at 500 × 350 km, Landscape at
  40 × 30 and 4 × 3 km, at 4 and 8 notches in, Terrain and Light terrain; the whole maps from afar; the four other
  colour themes, the two parts sent out and a city map with ground (`kit/tour12.mjs`). 1,730 tests pass.
- **Tried and not kept**: a surface through every cell's height (it showed each cell-to-cell jag of a slope as a
  row of teeth; the one kept evens them, and rounds a single cell that stands out by up to a third); near pictures
  at the screen's full fineness everywhere (four times the work for no visible gain); making within a drawing while
  zooming (zooming a third slower).
- **A fault it uncovers, not mended here**: the starts' land (Island, Landscape) has straight north-south and
  east-west edges and squares from far to near: they are in the heights (the making's noise goes by a square grid),
  and seen sharply they show. Mended next for land made from then on (D8016).
- **Guesses**: speeds on the user's computers (their screens draw pictures by the graphics card; the test browser
  does not); a screen of twice the fineness makes four times the pictures (still under half a second by the numbers).

## D8016: land made without the grid's squares (22 December 2026)

Found while building D8015: the starts' land (Island, Landscape and the others) and what the builders and rough
brushes add had straight north-south and east-west edges, squares and level lines, at every size. Drawn sharply
from near they were plain to see; from afar they showed as blocky ranges.

- **Cause**: the noise the land is made of drew a height by lot at each corner of a square grid and joined them: it is
  level across every grid line, so every form lay along the grid.
- **Mend**: the same noise now draws a slope at each corner (the usual way for made land); nothing lies along the
  grid. One routine (`noise` in `flat-ground.ts`); its users and their settings are unchanged.
- **What changes**: only land made from now on (a start, a builder's stroke, a rough brush, Land and Sea edges).
  **Kept maps are untouched**: their heights are kept, not made again. The same variant number gives another land
  than before.
- **Checked** in the app with the same seed, before and after (`built/land-without-squares-far.jpg`, `-near.jpg`):
  Island and Landscape at 500 × 350 km, Landscape at 40 × 30 and 4 × 3 km; whole maps as calm and as coloured as
  before; no straight edges from near. Heights by number (1,000 × 700 cells, two seeds, five starts): highest, lowest
  and the share of land the same to a few in 100; "Open ground" spreads a third less (52 for 78 m). 208 tests pass.
- **Not done**: land kept before keeps its squares (to lose them a start is made anew). The cell-to-cell jags
  along steep crests remain in the heights (the near drawing evens them).

## D8017: finer heights where you work from near (22 December 2026)

Step 9, part two. A flat map's ground is a million cells whatever its size (500 m a cell on a region of 500 × 350
km). A brush smaller than a few cells could only make blobs of the cells' size, however near the view.

- **Numbers first.** Finer cells for the whole map: 8 times finer is 45 million cells (180 MB of heights, some
  540 MB while a stroke is drawn, 240 MB saved): no. 2.5 times finer is 6 times the cells, everything on the whole
  map 6 times slower, for little gain: no. **Finer only where worked, in tiles: yes.** A tile is 22 KB kept (44 KB
  in the project's file); tried in the app with 1,000 tiles laid in (all of 125 × 125 km of a region worked finely):
  the project's file 52 MB for 8, memory the same, the heights made again in 25 ms as before.
- **Built**: seen from near (a cell 6 pixels wide and more, about 4 wheel notches in on a region) with a brush
  under 4 cells in radius, a stroke works on cells **8 times finer** over the part in view. Kept, it is shared out:
  each cell of the map takes the mean of what was added over it (so from afar, and for waters, the 3D view and
  what is sent out, the change is there as far as cells hold it); the finer cells keep the rest. The surface drawn
  from near (D8015) is the cells' surface and the finer cells' laid over it, as smooth. Every brush works so.
  A wide brush, a view from afar, or a stroke "from a year" work on the map's cells, as they always did.
- **Kept how**: rows of the ground's own table under the map's name with an ending of their own (as the ground by
  year is): **no change of the project's format**, older projects open as they are, a map never worked finely holds
  nothing new and its land is the same to the metre. They are copied and deleted with the map and go into a
  start saved of it. A fine stroke is one step of Undo.
- **Checked in the app** (`kit/tour13.mjs`; `built/finer-near-*.jpg`): the same three strokes (a ring, a zigzag
  cut, a row of hills) before and now, at 8 notches, on Island 500 × 350 km, Landscape 40 × 30 and 4 × 3 km and a
  city map; from 4 notches, from afar, in Light terrain; after Undo and Redo and after the project is closed and
  opened: the same heights to the thousandth of a metre. Speeds (Island region, test browser): drawing a fine
  stroke 17 ms a frame (33 at most); letting go 0.12 to 0.21 s; the press that begins one about 50 ms; moving,
  zooming, a wide live stroke and its letting go as before D8017 (`kit/tour11.mjs`: 17, 17 and 13 ms a frame,
  0.16 s). 1,734 tests pass (`test/flat-finer.test.ts`).
- **Limits, plainly**: one finer level (a shape under some 3 finer cells, 190 m on a region, cannot be made;
  nearer than about 11 notches a finer cell is itself wide, drawn smooth, not sharp-edged). The picture from afar,
  lakes and rivers, spot heights, the 3D view and game files go by the map's cells: they see a fine shape's mean,
  not its form (a narrow cut below the sea shows as water from near only). A wide brush that levels, smooths,
  terraces or paints land or sea takes the finer heights under it away; a new start or a height picture takes
  all. Level from near leaves up to a quarter of a one-cell spike after one pass. A map whose ground's cell size
  is changed keeps its finer rows untouched (as its cells are: not looked into here).
- **Guesses**: speeds on the user's computers; a very large screen (over 6 million finer cells in view at the
  least nearness) falls back to the map's cells without saying so.
- **Not kept**: none tried and dropped beyond the two ways above, on paper.

## D8018: zooming from near as quick as it was (22 December 2026)

After the parent's own look at D8015: turning the wheel close in had frames of 167 to 200 ms (50 to 67 before the
near view), and a piece of a small live stroke close in took twice as long.

- **Cause** (a profile): drawing pictures, not making them. Under the near pictures lay the picture of a pixel a
  cell, enlarged at the best quality, and the near pictures of every other fineness met on the way: the view drawn
  three to five times over.
- **Mend**: the picture of a pixel a cell is drawn under the near ones only while some are not made and nothing
  else covers the view (then quickly, not at the best quality: it is a stand-in); stand-ins of one other fineness
  only, the nearest; near pictures are made 170 ms after the wheel rests (110 before: a notch every 120 ms set the
  making off between notches).
- **Measured** (test browser, the parent's way: 4 notches out and 4 in, one every 120 ms, from 8 notches; Island
  500 × 350 and Landscape 4 × 3 km): worst frame 71 to 90 ms (107 to 152 before the mend by the same script), 9 in
  10 under 21 to 28 ms, 121 to 126 frames. A move of a small live stroke 8 notches in: 33 to 52 ms by the test's
  clock (50 to 54 before the mend; the parent's 52 to 63 before the near view). Sharp 0.2 s after the wheel rests.
  Looked at mid-zoom (eight pictures): no holes, no flicker. 1,786 tests pass.
- **Not mended, and why**: the worst frame is still some 20 ms over what it was before the near view (pictures
  are drawn in software in the test browser; a guess that the user's graphics card makes it nothing). The faint
  scallops along the edge of a shade at 4 notches (the parent's fault 1) are in the heights: a sharp crest of made
  land sampled on cells wanders by a cell, and the smooth surface shows it truly. Less on land made since D8016.
  Only finer shape of the land itself would end it.

## D8019: land made without straight crests (22 December 2026)

The parent's look after D8016: in land made now a crest could run dead straight north-south for 45 cells, and from
8 notches the shade was a plaid of soft north-south and east-west bands. In the heights, not the drawing.

- **Cause** (the parent's reading, right): the noise by slopes (D8016) is exactly 0.5 at every corner of its grid
  and near it along the grid's lines; ridged land has its crests where the noise is 0.5, so crests ran along the
  grid, which lay along the cells.
- **Mend**, in the noise and the ridges only (`noise`, `ridged` in `flat-ground.ts`): each noise grid is turned by
  an angle of its seed's own (never near the cells' directions) and shifted, so no two octaves' grids lie alike; a
  ridge is folded from two such noises together, so the 0.5 leaves the grid's lines; a crest is rounded over about
  a cell (a knife edge sampled on cells wanders from cell to cell: the scallops of the parent's first look).
- **What changes**: only land made from now on (starts, builders, rough brushes, Land and Sea edges); the same
  variant number gives another land than before. **Kept maps are untouched.**
- **Checked**: a plain shade a cell of the heights, before and after: no line along rows or columns. In the app
  (`built/land-without-straight-crests.jpg`): Landscape 4 × 3 km at the parent's place, 4 notches, and Landscape
  500 × 350 km, 8 notches; the Island; all three from afar as calm and coloured. By number (1,000 × 700 cells, two
  seeds, three starts): lowest, highest, land's share the same to a few in 100; the spread up to a seventh wider.
  1,789 tests pass.
- **Met besides**: the 3D file's test asks that no face of the ground turns more than 60° from its corner's
  direction on a town of 1 m cells; it holds for the test's land and for 6 of 7 other variants tried (all 5 before):
  crests fold a little sharper in places now that they no longer lie along the grid. Shading of a 3D file only.

## D8020: the Island start fits the map (22 December 2026)

Met by the parent: the Island start ("Land in the middle, sea all round") measured its island by the map's width
alone, so on a map wider than about 4 to 3 (the app's own Region of 500 × 350 km, 6 × 4, 20 × 14 km) the land ran
off the top and bottom edges: land on 11.6 in 100 of the border cells.

- **Mend** (the island's rule in `recipeHeights`): the island goes by the map's own shape (an oval on a map that is
  not square, also on a tall one), a little larger (four tenths of the way across, for 0.36 of the width), and the
  ground is drawn down towards the map's very edge, so the sea is all round whatever the coast's wandering does.
- **Checked**: land on the border cells 0 in 100 on seven shapes (from 1,400 × 500 to 600 × 1,000 cells), three
  seeds each; land half the map on all. In the app, whole maps (`built/island-fits-the-map.jpg`): 500 × 350 km,
  6 × 4 km and a tall 300 × 450 km, the app's own seed and seed 7: sea all round, the coast wanders, the island
  fills the map. Tests pass.
- **What changes**: only an Island made from now on; kept maps are untouched.
- **Mended once more after the parent's look**: the ground was first drawn down by the distance to the map's
  edge, which showed in the sea as a frame (depth lines straight along each side). Now it falls by the island's
  own oval and the coast's wandering: the depth lines follow the coast (`built/island-sea-without-frame.jpg`:
  500 × 350 and 6 × 4 km, the app's seed and seed 7). Land on the border cells still 0 on the seven shapes.

## D8021: making land and towns on flat maps, planned with trials and pictures (28 December 2026; nothing built)

**Why.** The user (28 December): city making "needs massive work, that I need you to plan out first": it is "almost
downright impossible to make a large scaled city from scratch… especially along the terrain"; region and city maps
"aren't 2 different map types"; the city "one with the region", parts "a bit flattened out"; draw it, label parts,
let it generate, then edit, or from an editable template; the look "needs great improvement"; land by a brush so that
"it almost makes it look like it was originally the coast"; a simple interface that opens up; 1 km² to 10,000 km² and
more. "Don't work on it yet but plan, create ideas, create concepts". The words in full: the area's page.

**What.** In `docs/research/flat-maps/land-and-towns/`: `PLAN.md` (first), `DESIGN.md` (how the systems are built),
seven sheets, `STUDY-what-exists.md`, `STUDY-others.md`, `trials/`, `kit/sheets.py`. Nothing in `src/` changed.

**Seen in the app** (test browser, 1,916 × 1,118; `trials/tour/NOTES.md`; sheet 1): a village by hand takes 69
actions and is strings of like houses on roads; streets run up a 12.5 % slope, nothing reads or changes the ground;
Fill's walled old town: 12 clicks, 815 slabs in one direction; Flatten's brush is fitted to the map, not the view
(one stroke levelled the land and the sea beside the village); Paint sea leaves a wall, Paint land a dome 50 m high
whatever its size; the downhill river runs straight diagonals through a lake and off the map.
**Faults found, not mended**: a size change slides the ground under the things by half the change (a 4 × 3 km map
made 1 km taller: 500 m; Undo mends it), and a map cannot outgrow its first longer side (silently capped); a house
drawn near a slanting street becomes a sliver (12 × 10 m drawn, 2 × 15.6 m made); the bar that appears after each
building swallows the next drag and the wheel; a wall drawn by hand has no gates.

**The design's one idea.** What the user meant (a shape, a name, a way of building, a roll) is kept beside what the
software built from it, so it can be built again: another way, in part, with hand work kept. A town's part is today's
remembered fill (D407) widened. The systems: ground at every scale (the frame apart from the lattice, levels of
eight, the maker's record); land brushes that fit; the street net read from the lines; the builder in stages;
rebuilding with hand work kept; ways of building; ground works as a layer of differences; drawing by size on screen.

**Trials** (throwaway programs on the app's heights, by helpers on the second model; one land each):
- **Land that fits**, four rounds. **Not kept** (rounds 1, 2): the land scaled down toward the stroke, relief times a
  ramp: the shore stays the brush's outline. **Kept**: the land sinks by an even amount times the cover, so the shore
  is a height line of the old land: one stroke makes a coast that passes for the map's own; nothing outside the band
  moves (cell by cell). New land: the outline right, the hills not (brush-sized noise lumpy; the map's own field bare
  with a steep shore). No side arms on land without valleys. 0.1 to 0.9 s a stroke.
- **A town** from five named parts, a market and three roads: 2,900 buildings, 29 km of streets, wall, quay, farms in
  2.1 s; the same input the same town; one part rebuilt as a grid, all else identical. Faults: empty strips in blocks
  (plots walked along streets), 660 m of street over its limit, the eased ground dimpled on 5 m cells.
- **The planets' water engine**, unchanged, on flat grids: branching valleys on hills at 500 m and 5 m cells, mean
  heights held, a 256 × 256 window in 0.6 s; straight grooves on level ground, gullies too even, the coast unmoved.

**Planned** (`PLAN.md` part 6): five rounds, 24 steps. A: land brushes that fit, the last stroke live, one flat map at
any size with the size change mended, towns drawn by size. B: the net, the builder, the Town tool, ground works,
rebuilding. C: finer ground, small shapes, extending, more land brushes, waters. D: depth. E: eras, worn by water,
the countryside. Named for `max`: A4 (the town's look) and B2 (the builder's core).

**The user's decisions** (part 7): the order; the land's small shapes ("way 3" of 22 December, folded in); the first
ways of building; the first looks; when to start and on which model. Recorded: a whole town from a template, dropped
on 10 December (D387), is asked for on 28 December; it stays inside D387's tests (shown first, built on the user's word).

## D8022: modern cities, the metropolis and the future added; the whole plan as one paper and a PDF (28 December 2026; nothing built)

**Why.** The user (28 December, on D8021's plan): "how about modern cities and all the likes? And massive cities
that are as big as the entirety of the tokyo metropolitan area? And of the future? Prove you have planned and
designed everything by making it into a quick pdf … Just instructions, everything planned out. For everythign I
said and more."

**What.** `docs/research/flat-maps/land-and-towns/BUILD-PLAN.md` and `BUILD-PLAN.pdf` (28 pages, made by
`kit/pdf.mjs`): every wish of the two messages against its answer (31 rows); how the user will work; sixteen
systems; **40 steps in 8 rounds**, each with what to build, what it builds on and its mark; what is proven; seven
decisions. `DESIGN.md` section 11 for the building sessions. Sheet 8; `trials/scale/`. Nothing in `src/` changed.

**Read first, and kept to**: the user's rulings of 10 to 13 December (D383, D387 to D389): abilities, not ideas; no
future kit, no catalogue of places, no districts or centres laid out by the app; templates only of common real
parts. And what C0 to C6 built (six main-road layouts, seven modern fill templates tested beside real places,
Skyline, levels, guides and symmetry, "like there", own kinds): the new rounds join and extend these.

**Measured: a city of Tokyo's count in the app as it is** (`trials/scale/NOTES.md`; the bench's pattern of plain
houses on 100 × 100 km, test browser, 4 cores, one run each): 2.3 million buildings 175 MB, reopened in 4.9 s; 5.1
million 371 MB, 8.6 s; 9.3 million 671 MB, 3.5 GiB for the page, 13.5 s, dragging 54 to 61 frames a second at
three zooms. **11.0 million is made and saved without a warning and cannot be opened** ("Invalid string length":
the project is joined into one JSON text, 538.6 million characters against the engine's 536.9). All squares stay
in memory. Not measured: editing, heights, exports. (Greater Tokyo: 8,550 km² built-up; 10 million buildings is an estimate.)

**The design added.**
- **Modern (round F)**: the ten real families as ways of the new builder on terrain (sheds and big stores anew,
  with two size groups: D402's cause); main roads remembered, laid by each kind's slope limit, with how kinds
  meet; railways with stops; the density paint and Skyline as the town's two paints; large sites as D388
  templates, measured first; the big city's look.
- **The metropolis (round G)**: the builder works quarter by quarter (the ground between main roads) from step B2
  on, joins settled by the road alone, so any order gives the same city; built in the background nearest the view
  first; squares read by view instead of in the one text; the far view from kept small pictures and, for unbuilt
  quarters, from the plan. **What is built is stored as built**: no remaking of kept things from a seed (Node and
  the app already differ on planets).
- **The future (round H)**: ways from nothing (patterns by numbers, shapes by rule), "like there" for whole ways,
  parts on levels (a deck is a ground work), very large structures, symmetry in the Town tool. No kit.

**The user's decisions** (part 6): the order after A and B; small shapes; the future without a kit; large sites as
templates; a whole city proposed from a template (beyond D387, asked on 28 December); the first looks; the start.

## D8023: valleys by water must be sharp, graded and mild; the plan's length guessed (28 December 2026; nothing built)

**Why.** The user on sheet 7: "absolutely horrible … lumpy and not realistic at all … way to harsh … atleast make
it look realistic, sharp. If it's something insignificant then why is it so pronounced". And: estimate the time.

**What.** `BUILD-PLAN.md` 3.4 and step C2: the trial is recorded as not good enough, with its causes (valleys one
or two cells wide; one depth everywhere; shading at full strength), and six rules: cut on ground eight times
finer; a tree of large and small valleys; depth by the water and the land's height, "How worn" mild; shading by
the size on screen; calm level ground; judged beside real hills at the same cell size, and measured. Two tries,
else left out. **The length**: 28 to 42 days of sessions for the 40 steps (a guess from the city maps' pace).

## D8024: the plan cut to one week: ten steps; modern and future cities first; building started (28 December 2026)

**Why.** The user: "there is no way on earth I'm taking four to six weeks … At most it should take a week … it
doesn't need to be perfect, it just needs to work according to the plan"; asked: "the priority is modern and
future cities, not medieval towns. But those are a second priority. And then land"; two sessions side by side;
"keep it lean"; start now, the hardest step on the most able model; usage is short: save often.

**What.** All 40 steps gone over (`BUILD-PLAN.md` part 4). **Ten remain**: T1 the builder (B1, B2, F1, F4), T2 the
Town tool (B3, D4, H1, D6), T3 the look (A4, D5, F6), T4 ground works (B4), T5 changing a built town (B5, D1, D2),
T6 big cities (F2, G2, G4, G5), T7 a settlement from a template (D3); L1 sea and land brushes (A1, A2), L2 any
size (A3, C3), L3 more land and water (C4, C5). About 5 days of sessions side by side: a guess.
**How the time is saved**: good enough is the mark, one look in the app a step, faults listed not chased; no
measuring campaigns (the seven modern patterns keep their numbers of 12 December); what exists is used; finer
ground as a system dropped (land is smooth between its heights; ground works are kept fine with the part).
**Left for later**: valleys by water, river makers, re-flow while dragging, more looks, sheds and big stores,
how road kinds meet, railways with stops, large sites, the store over 9 million, decks, large structures,
symmetry in the Town tool, covers that fit, the countryside. **Not relaxed**: kept maps never change by themselves.
**Started**: T1 on the most able model at `xhigh`, T3 on the second model; briefs in `briefs/`.

## D8050 to D8057: the look of towns and cities, step T3 (28 December 2026)

**Why.** The user: "the actual city, like the buildings, the roads, how they look … so it doesn't just look like its
repeating … the art, the aesthetic needs great improvement"; modern cities first, old towns second. The brief:
`briefs/T3-the-look.md`. Pictures before and after, two towns at five sizes: `trials/T3/`; the towns:
`kit/towns.mjs`. Code: `flat-town-look.ts`, `flat-built.ts` (pure), `flat-town-draw.ts` (drawing).

- **D8050, a town drawn by its size on screen; the drawing has a version kept with the map.** Up to 2 m a pixel:
  roofs in the map's one light, ridged on houses and rows, flat on towers, slabs and sheds (parapets, plant rooms,
  towers that step in), each building's tone, roof and small parts by lot from its id. 2 to 5 m: outlines, the
  smallest enlarged. A map keeps `flat.town`: 0 for maps made before (the old drawing, untouched: ten pictures
  compared point by point, none differs), 1 for new ones. The View menu's "Buildings": Lit roofs, Plan (plain
  outlines), Simple blocks (as before). A height nobody has said is guessed for the shadow only.
- **D8051, shadows as long as the building is high**, on the ground and on lower roofs, by how much the one stands
  above the other: 0.62 of the height (at the full height a centre lay all in shade), laid on once so that none is
  darker where two cross. With the heights seen: by their hour, as before.
- **D8052, how built a square kilometre is, kept with it**: 64 × 64 cells of 16 steps, by ground covered and height,
  and its main lines (some 4 % more on disk). Squares written before get it worked out when first seen from far.
- **D8053, from far.** 5 to 8 m a pixel: every building still, as a box of its size in its tone, and the streets
  (the kept cells looked blurred there). From 8 m: how built it is, as a tint under the main roads, no building
  read. From 16 m the gaps close and it is an area, darker towards the centre.
- **D8054, Skyline no longer switches the heights' colours on** where roofs are lit: the longer shadows show the
  heights. On the plan and the old drawing it does, as before.
- **D8055, speed.** The browser's `closePath` goes through the whole path at each call: over half of a drawing. Not
  used any more in the new drawing (the start point is given again). Buildings and shadows are looked for 4 pixels
  round a strip and not 60 (54 → 60 frames a second at 3 m a pixel); the shadows' sheet is as large as the strip.
- **D8056, the sliver mended**: a building dragged beside a slanting street turns with it and keeps the size drawn
  (120 × 80 m stays so; before, 12 × 10 m became 2 × 15.6).
- **D8057, the small bar mended**: a drag begun on it draws the next building, the wheel over it zooms, a click is
  still the bar's.

**Not kept**: shadows of the full height; a dark brown tint for the centre from far (a brown shade, not a city).
**Speed** (`docs/research/city-maps/kit/big-city.cjs`, 2,317,775 buildings, dragged at its six sizes, frames a
second): before 56, 56, 61, 61, 61, 61; now 56, 55, 60, 61, 61, 61. The far pictures of the first look take 0.7 s in
place of 2.6; to zoom in to 3 m a pixel takes 2.9 s in place of 1.6 (each building is read only then); the project
is 195 MB in place of 184.
**Faults seen, not mended**: a dense centre's streets lie mostly in shade; Fill's tower template leaves slices 3 to
6 m wide between towers and lays every block alike (the builder's part, step T1); walls and trees are drawn as
before; the tilted view takes the new tones but no roofs; from 8 m a pixel a town's colours are the tint's, not its
roofs'.

## D8030 to D8032: the town builder, step T1 (28 December 2026)

**Why.** The one-week plan's first step (`docs/research/flat-maps/land-and-towns/BUILD-PLAN.md`, the brief
`briefs/T1-the-builder.md`): a part of a town painted on the real ground becomes ordinary streets and buildings.
Modern cities first, old towns second; good enough is the mark. Pictures from the app, a city map of 20 × 14 km
with hills and the sea to the west, four parts of about 2 km²: `trials/T1/` (each part: the preview, the whole, a
quarter, a few blocks; `all-four.jpg`); how they were made: `kit/t1.mjs`.

- **D8030, the street net and the builder** (pure; `flat-net.ts`, `flat-town.ts`; tests `flat-net.test.ts`,
  `flat-town.test.ts`). `netOf` reads junctions, stretches and blocks from any lines (ends carried on to the line
  they nearly reach; dead ends flagged). `buildTown` takes a ground window, the lines and buildings that stand, an
  outline, Fill's recipe, a few numbers of its own and a seed. Main streets where the part has none: a lattice
  every 800 m, each line the cheapest way over the ground (`connectWay`). They and the outline cut the part into
  quarters; each quarter has its own seed (from its place), so one alone builds the same as within the whole
  (tested). **Where side streets meet a main street is settled from that street alone**: points every so far
  along it, counted from its western end; two parts on its two sides meet at the same points (tested), also when
  the outline is only drawn along the street. Patterns: grid (turned to the quarter's longest main street, bent
  with the ground), rings and spokes by numbers, closes, tangled, along the slope. A street steeper than its kind
  likes (main and road 8 %, street 12, lane 15) stays up to half as much again and is counted; beyond that it
  becomes steps or is left out; all three are said in the result line. Loose ends are taken away, closes made by
  design kept. Buildings stand along the blocks' true sides by Fill's own rules and numbers (rows, lots, courts,
  free); their sizes match Fill's (measured on six recipes, medians within a metre) but for one mend: wall to
  wall, a slice under half the usual width goes to its neighbour (Fill's towers leave slices 3 to 6 m wide; the
  narrowest tenth of towers is 12 m now, was 5). Density paint is read. A last look per quarter leaves out a
  building that would stand in another.
- **D8031, on the map: a part is a remembered fill** (`flat-town-map.ts`, `flat-fill.ts`). `Filled` gains `town`
  (the builder's version and numbers); a fill without it is Fill's own and unchanged (tested: its record has no
  `town`, its things are kept as before). A part's things are kept packed by the square kilometre, in one step,
  one Undo. Streets carry their place in the build (`pk`), buildings their quarter (`q`) and storeys (`floors`,
  `sky: 1`, so Skyline may overrule them); a thing changed by hand loses the fill's mark as always. No key of its
  own for each building: it would make every building's settings unique and undo the packing.
- **D8032, the door**: Fill's panel has "On the land" with the pattern, main streets every so far (or spokes), how
  far streets bend with the ground, and storeys. The preview shows the whole part up to 4 km², the streets alone
  above that; Keep, Try another, Change it and Take it out work as for any fill.

**Measured.** Node: 2 km² in 70 to 115 ms. In the app (the test browser, 1,916 × 1,118): a part of 2 km² shown
0.07 to 0.13 s after its outline, kept in 0.5 s (the plan's mark: a square kilometre in about 4 s). All four parts:
no building on water, in a street or in another, no loose street end (the same checks in the tests, on seven
ways and patterns). One Undo took the last part back whole (7,288 → 6,971 things) and Redo brought it again. The
towers part built again with another try: the other 6,133 things identical (compared by sum). On the joined code: type
check and build clean, `npm test` 2,958 of 2,958, `e2e/city-maps.e2e.ts` 12 of 12 steps.

**Faults seen, not mended.**
- On this hilly ground much of the net is over its kind's limit (towers: 16 of 34 km, the steepest 12 %; rings:
  17 of 28 km, 17 %): counted and said, not avoided. The grid bends too little to go round a hill; grading the
  ground is step T4.
- Rings and spokes on steep ground lose pieces (3 km left out, 1 km made steps): some rings are broken.
- Streets of two parts side by side in open land do not meet across the gap between their outlines; they meet
  only along a shared main street. Join points use the part's own block lengths: a neighbour with another way has
  other points.
- A part's side streets stop at its outline in open land, as stubs for the next part.
- Own main streets wander a little (the ground's 20 m cells) and meet the outline at any angle; where one
  wanders, a side street can run beside it for a stretch, a few metres apart (seen in `slabs-grid-1-whole.jpg`).
- Steps (paths) appear inside a towers grid where a block's street is too steep: odd there.
- Rows wall to wall leave a small gap at a sharp bend (a house that would overlap is left out).
- Not built: the wall, gates and square of the old-town recipes on the land; villages (houses first); landmarks
  and edges; a door to rebuild one quarter alone (the builder can: `only`); parts over 4 km² were not tried in
  the app. The storeys by way are round figures of mine, not measured.

## D8025: Six example cities, their moves counted, and four edits of a built one (28 December 2026)

**Why.** The user: "make me some example city designs that the tool will make possible to make quickly, and how many
clicks it will take for each of them, and how editable they are … what direction you are going towards for major
modern/future cities".

**What.** Made with the app's own makers (main-road layouts, the builder of T1, sites, Skyline, the look of T3) by a
script of the moves, photographed in the app. They are examples: the app offers none of them (D387). Moves: clicks,
strokes, typed names and changed numbers, counted from T2's brief (T2 measures the real tool).

| City | Moves | Buildings | Streets | Built in (Node) |
|---|---|---|---|---|
| Harbour city, 12 km | 48 | 92,028 | 788 km | 10 s |
| City on a grid, 18 km | 52 | 292,219 | 2,712 km | 20 s |
| Metropolis, 45 km, 949 km² | 80 | 2,048,279 | 17,792 km | 68 s, four helpers at once |
| Ring capital, 10 km | 57 | 179,070 | 1,116 km | 20 s |
| Line city, 25 km long | 61 | 37,524 | 715 km | 14 s |
| City of giants, 7 km | 68 | 77,088 | 585 km | 4 s |

**Edits of the built harbour city** (every other thing compared, none changed): a part into another kind, 5 quarters
in 1.4 s, 76,014 others the same; an avenue through built quarters, 10 quarters in 1.5 s, 88,702 the same; an arena,
1 quarter in 0.4 s; the skyline, 4,037 heights in 0.2 s. On the metropolis one centre into courtyard blocks: 2.0 s,
2,062,284 others the same.

**What they taught (for the briefs).**
- T6: a quarter that runs to the water has no outline unless a road closes it, and stays empty: close it by the shore.
  A layout's loose ends should meet the road along the water (12 links here were the script's).
- T6: quarters' outlines out of `netOf` hold doubled points and spikes that `insetBy` refuses (some ten of 85 stayed empty, by eye):
  `inset` in `kit/examples/lib.mts` cleans them. Helpers work (`buildWide` there): of 68 s, 31 were the main
  thread keeping what they made: let the helpers pack.
- T6: `pointAt` walks its line from the start each time: 36 % of the builder's time. Lengths kept along the line
  would save most of it.
- T6: main roads bound the quarters, so a painted part takes whole quarters: its edge jumps to the nearest main road.
- T4, or the look: a building standing on another is drawn behind it when tilted, and at some zooms under it from
  above. Tower streets are mostly in shade from above (T3's list); tilted they look best.
- A park over 1 km² with a small park's paths is a scribble: fewer paths by its size.

## D8058 to D8063: sea and land brushes that fit the land around, step L1 (28 December 2026)

**Why.** The user: "why can't there just be a tool that lets me use a brush … that I just paint on the land, and it
almost makes it look like it was originally the coast was starting from there"; the brief is
`docs/research/flat-maps/land-and-towns/briefs/L1-sea-and-land-brushes.md`. Pictures from the app, before and after:
`trials/L1/`; how they were made: `kit/l1.mjs`, `l1-panel.mjs`, `l1-more.mjs`, `l1-sheets.py`.

- **D8058, the fitting** (`flat-fit.ts`, pure; its noise in `flat-noise.ts`, moved out unchanged). *Sea*: the land
  sinks, under the stroke by what floods its highest ground, in a band of 3.5 brushes by 0.4 of the land's mean height;
  so the shore is a height line of the old land. High land under a small brush sinks over a band up to twice as wide.
  The depth runs flat towards the one asked; old sea never gets shallower. *Land*: hills (half the map's own field,
  half the brush's size) push the shore out and hollows pull it in; a gentle rise from the shore; joined to the old
  ground by a smooth maximum; old land higher than asked stays as it is. *Roughness* bends the whole shape by two
  long waves sized to the brush, and is shown in kilometres. Each cell is worked out from the ground before and its
  nearness to the way, so the pieces of a stroke add up to what forming it again gives, to the last bit (tested), and
  the map's cells and the finer ones (D8017) get the same land.
- **D8059, hollows** the sea does not reach are filled when a stroke ends; a lagoon ringed on purpose stays.
- **D8060, waters**: a lake or river that a stroke made misfit is fitted again in its step, by D8011's routine (now in
  parts; on five maps the same as before to the last bit). What did not fit before is left alone.
- **D8061, the last stroke stays live** (`flat-reform.ts`): Height or Depth, Roughness (shown while the slider moves)
  and Another one form it again from the ground before it, one Undo each; after Undo and Redo the panel shows the
  numbers of the form that stands. Settled by the next stroke, another tool or any other change of the ground; left
  alone while out of view. Nothing of it is kept in the project: no new format.
- **D8062, the panel**: Size, Height or Depth, Roughness, Another one; under More "Fit to the land around" (on). Off:
  the plain cut as it was, which everything else that builds ground still uses.
- **D8063, every ground brush opens at a size that fits the view**, and lower with it. A typed size holds while its
  ring is between 3 pixels and half the view. Land and Sea open at the nearest round height: on 6 km 20 m, where the
  50 m of the other brushes made dykes.

**Two tries at the hills** (the budget): 0.4 to 1.3 of the height asked, then 0.15 to 1.5 (deeper hollows): kept.
**Measured** (the test browser, 1,916 × 1,118, no graphics card; in brackets the plain cut). A piece of a stroke with its
drawing: 44 to 50 ms on 500 km (48 to 56), 56 to 61 on 6 km (61 to 69), 44 with a brush of 45 km (120); letting go 0.23
to 0.39 s (0.21 to 0.33). The fitting is 1 to 3 ms of it, 20 with a brush of 150 km: so no plain stand-in while
painting. A step of the slider 0.1 s, kept in 0.3; Another one 0.4 to 0.5.
The rise just inland of the shore, metres a metre: on 500 km the map's own coast 0.002 to 0.004, the island and the
peninsula 0.002 to 0.008, the bay 0.03 to 0.04 (the plain cut 0.27); on 6 km its own 0.02 to 0.03, island and peninsula 0.02
to 0.06, the bay 0.30 to 0.36 (the plain cut 2.98). A project closed and opened again has the same ground.

**Faults seen, not mended.**
- A bay through high land has one steep bank on the 6 km map; a small sea brush through high land makes a fjord.
- A bay has no arms where the land has no valleys (valleys cut by water come later).
- A whole coast painted leaves strips of land beyond the band, at the map's edge.
- Where new coast meets a start's smooth one, the corner is sharp and the new bends are finer than the old.
- Depth lines crowd at an island's foot; a peninsula's hills end faintly on the old plain; at roughness 0 the hills
  still move Land's shore a little; a river's bed may be cut beyond the stroke's band.
- While the slider is held the land moves, but the height lines and the shore's line are left out until it is let go, as
  while painting (D8013). The first touch of a very large Land brush takes 0.1 to 0.4 s.
- Zoomed to another size, Height shows the last stroke's while that is in view; the next stroke opens at its own.

## D8033 to D8037: the Town tool, step T2 (28 December 2026)

**Why.** The user: "I kinda draw it, and it generates some parts - and to assist with it I could label some different
parts of it and the procedural generation uses that as help … I want one bit of the city, like up in the north,
generated somewhat a different way so after the initial generation I could just edit it"; "organised and simple UI, and
it just expands if the user wants to go more and more indepth". The brief: `briefs/T2-the-town-tool.md`. Pictures from
the app, each move and the built city at three zooms: `trials/T2/`, made by `kit/t2.mjs` (both under
`docs/research/flat-maps/land-and-towns/`).

- **D8033, ways, words, controls** (`flat-town-ways.ts`). Nine ways of building, modern first: towers, blocks round
  courtyards, row houses, houses with gardens, closes, lanes, slabs; then two old towns. Each lists the words that call
  it; the longest phrase in a name wins ("Old town" is no centre of towers). A name that calls nothing takes the way
  the user picks and that word is remembered for it; a known word is never taught anew by picking another way for one
  part. Density, Tangle, Plot size and Height move the numbers of a way; in the middle it is as it was made. A way
  changed by its numbers can be kept as the user's own, under a name that then calls it.
- **D8034, the builder** (`flat-town.ts`) takes more, all optional, so Fill's "On the land" is as before: a mix of
  kinds (the user's own among them), one distance between the ends of side streets for both sides of a street, the
  neighbours' ends as they stand, a street along the part's edge, a main street through a given place.
- **D8035, painting and parts** (`flat-town-parts.ts`). A stroke becomes an outline; thin gaps between two passes of the
  brush are filled. The parts are laid out on a fine grid, the later over the earlier: slivers go to a neighbour, what
  no part covers is "The rest", and every two neighbours share one line.
- **D8036, the plan and building it** (`flat-town-plan.ts`; `test/flat-town-plan.test.ts`). The plan is kept with the map
  (beside its things; copied and deleted with it, and kept in the user's own starts). First the town's own streets: one on every line between two
  parts, and main streets to the centre (or a lattice, or none), each the cheapest way over the ground; then every part
  within them from its own seed. Things carry the mark of their town and part, so one part is taken out and built again
  and nothing else is touched; what the user changed by hand loses the mark and stays. A part is new, built or changed
  (its wish otherwise than built); a centre moved or main streets asked for otherwise asks for the whole city.
- **D8037, the tool in the app** (`flat-town-tool.ts`, `FlatTown.tsx`, small hooks in `flat-tool.ts`). "Town", the first of
  "Made for you": City, Part, Centre, Keep clear, with a brush or a pen. A stroke that begins in the part in hand adds to
  it, elsewhere it makes a new one; a click takes a part in hand; Shift takes away. The name is typed on the map and says
  at once what it will build. The sketch of the streets is worked out between frames; Build or Enter builds, one Undo.
  The list of parts says new, built, changed and how much is by hand. More, All numbers and a menu for rare acts stay
  shut until opened. One go builds at most 200 km²; beyond that the tool says to build part by part.

**Measured** (the test browser, 1,916 × 1,118, no graphics card). Five named parts on hills by the sea (towers, blocks,
row houses, houses on plots, rings and spokes): **16 actions, 22 to 25 s from the first click to built** (typing
included), the building itself 0.8 to 1.2 s: 11,600 buildings, 160 km of street. So 4 actions a city, 2 a part, 2 for a
pattern by its numbers. One part again as slabs: 8,699 things outside it before and after, identical (every one
compared); one Undo back. The tallest panel 856 of 936 pixels. A city of 91 km² with three parts: sketch in 1 to 2 s, built
in 4.3 s, 107,344 buildings. In Node 143 km² took 10 s and 1.1 GB. Eight rolls of the trial town, 72,000 buildings: none in
water, in a street or in another, all streets one net (a ninth roll had one hall that cuts the corner of a bent street);
across the lines between parts some 46 streets go straight over, 172 end in a T, none staggered by under 15 m. No
rebuild of one part (four tried) changed anything outside it. Type check and build clean; `npm test`, 2,982 tests in
two halves: one failed (three distances off the interface's ruler of room), mended, its file run again clean;
`e2e/city-maps.e2e.ts` 13 of 13 steps, the last one new: the Town tool.

**Mended after looking**: houses in a street where a part's main street bent out into its neighbour (18 in eight rolls,
now 0); two main streets side by side; ways that ran along the city's edge in their last metres; notches from two passes
of the brush.

**Faults seen, not mended.**
- On hills much of the net is steeper than its kind likes (48 of 160 km here, the steepest 18 %): said, not avoided
  (step T4). There main streets wind, some streets are steps or left out, a slope here and there stays open, rings are broken
  in places.
- Most streets across a line between two parts end in a T: two ways have two lengths of block.
- Side streets end as stubs at the city's open edge; main streets towards the sea end at the shore, without a quay.
- A part painted over built ground gets its own ring of streets, however small: two towers in a loop of main road.
- After the rest of a city is built again another way, a few crossings are staggered (4 to 6 of 300). Now and then a long
  hall cuts the corner of a bent street.
- A building taken away by hand comes back when its part is built again (one changed or locked stays).
- The sketch shows streets only: another roll of a plain grid looks alike in it until it is built.
- The outline is some 3 % smaller than the brush went. The window stands still while a very large city is built (step T6).
- Words are English only. Not built: walls, gates, quays, squares and landmarks, villages, main-road layouts (T6).

## D8064 to D8069: a flat map of any size, step L2 (28 December 2026)

**Why.** The user: "The region maps and the city maps aren't 2 different map types … the user can make the map as large
as he wants to, and able to extend it further or shrink it further after". The brief: `briefs/L2-any-size.md`. Pictures
from the app: `trials/L2/`, made and compared by program with `kit/l2.mjs` (both under
`docs/research/flat-maps/land-and-towns/`).

- **D8064, a change of size moves the frame, nothing else** (`flat-size.ts`). Before, the ground slid under the things.
  Where the frame lies is one new value of a map's settings (`at`), the corner its ground is counted from another
  (`ground.origin`); both only on a map whose size was changed, so every other map reads as it did. Ground, sheet,
  exports, guides, fills, links' places and the drawing's kept pictures ask one helper (`frameOf`, `groundGrid`).
  "Change the size" in Properties, This map, puts handles on the frame: any side or corner, the size said while it is
  dragged. The two numbers stay, with the part that stays put beside them; two typed one after the other are one change;
  after Enter Ctrl+Z is the map's. One Undo each. The Town tool's plan is kept in plan metres and needed nothing.
- **D8065, past the first size**: the hidden globe grows in the same step and never shrinks; what is kept in degrees
  (districts, borders, names, cameras of views and shots) is carried so that it stands on the same spot.
- **D8066, larger cells, the old ground kept fine** (`flat-grown.ts`). Past 2.5 million cells the cells become 2, 4,
  8 … times larger; the ground made before stays as finer layers over them, a band round it is made as finely and
  evens out. The heights under all things stay within a thousandth of a millimetre at any size, and what works on cells
  (towns, waters, summits, 3D models, saved starts) finds the old ground as fine as it was (`fineWindow`). **In the
  town builder's files** this is one line and an import each: `townAsk` in `flat-town-map.ts`, `windowOf` in
  `flat-town-city.ts` (the latter joins with step T6). The hill shading near goes by what is seen, so the ground round
  a town looks as before its map became a region.
- **D8067, a smaller frame deletes nothing**: "471 things and some land lie outside", back when it grows. Trim takes
  them out, one Undo; locked things stay.
- **D8068, new ground** (`flat-more-land.ts`): "More of the same land" or "Sea". A new map remembers how its land was
  made (`ground.maker`), and the same rule asked beyond the edge gives the land it would have had; what was changed by
  hand at the edge dies away over an eighth of the map. A map without the record (all made before today, pictures' heights)
  goes on with pieces of its own land, turned and mirrored, each chosen to suit its place.
  *Two tries at these*: the first had a dark line at the join, ridges on the sea floor round an island, a valley that
  stopped and a box-shaped shore under Sea; the second mended all four but for a faint rim on that sea floor: kept.
- **D8069, one "Flat map" in the gallery**: Village, Town, City and Region are sizes beside its card, each may start
  with land, every maker is offered at every size. An empty map up to 50 km opens on Layout as a city did, others on Ground.

**Measured.** *Kept maps*: five made in the version before, three zooms each: not one point differs. *A town of 950 things
and a house on a hilltop*, 6 × 4 km: right side dragged, corner dragged in, grown left, top, bottom, right, smaller, 25 ×
18, 60 × 40, brought back: everything the same, the ground under it within 0.000001 m, one Undo each, Redo the same. *Grown one side
after the other* the land is the one grown at once, within 1 m. *On the grown map*: a remembered fill made row houses, a brush over the old
edge (even, no step), a guide, the sheet, a layered drawing and picture, a linked map's place. A city built in quarters
stays "All built". *Time*, 6 × 4 km to 9 × 6: 4 s, to 15 × 10: 5.4, to 60 × 40: 6.8 ("Making the new land…"
stands on the map; the app is still for 3 to 5 of them); Undo under 1 s. 500 × 350 to 900 × 630 km: the app is still for 3 s.

**Faults seen, not mended.**
- Rivers and lakes cut by the old edge are not carried on; the user draws them on.
- Grown tenfold, a small map is an even carpet of its own small hills from afar, and its old ground is finer in the
  grain than the new at the middle zooms (no line between them). Shaping the new land is for step L3's tools.
- Without the record: a faint rim on the sea floor round an island, bits of land off a coast, and from near forms that
  mirror those just inside the edge. With Sea the strip beyond the edge is the old land mirrored, sinking.
- On a map grown past its cells the river and lake tools work on the larger cells; ground of years is kept on them too.
- Plan mode's notes on a map do not move with it when the hidden globe grows. A saved start does not carry the paint of
  density. A map's copy does not carry that paint or kept finds (so before this step).
- An empty small map opens on Layout, not on the new Town tool: for the towns track to choose.
- The long browser suite `workflows` was not run; its one line about the gallery's cards was changed to the new cards.

## D8070 to D8075: more land and water, step L3 (28 December 2026)

**Why.** The user, of trial land: "They look absolutely horrible, they look lumpy … if you are going to make something
that is so pronounced in the map like that, atleast make it look realistic"; of brushes: "just paint on the land, and it
almost makes it look like it was originally [there]". The brief: `briefs/L3-more-land-and-water.md`; pictures from the app
`trials/L3/`, made with `kit/l3.mjs` (all under `docs/research/flat-maps/land-and-towns/`).

- **D8070, a river that finds its way downhill** (`flat-river.ts`). Before, it stepped from cell to cell in eight
  directions and drew long diagonals. Now the ground is filled from every end (sea, lake, river, the map's edge), the way
  follows the true fall between the cells, bends more the more level the land is, joins the river it meets, never crosses a
  lake, and is found once more on the finest ground there is under it. A click in a lake makes the river out of it.
- **D8071, its bed**: where such a river would have to climb (a hollow with no way out) its bed is cut just there, in the
  same Undo; also at Valley depth 0. Rivers drawn by hand are as they were.
- **D8072, Mountain range and Hills on L1's engine** (`flat-forms.ts`): added to the land there was, so the land stays under
  them. A range has a crest that rises and dips and sways off the drawn line, spurs with gullies that run down the way the
  slope falls, valleys between them, and feet that run out at different lengths. Hills are the land's own kind under a wide
  soft cover. Height, Roughness, Another one on the last stroke, one Undo; each has a height of its own (a range four times
  Land's, hills 1.6 times). "Fit to the land around" off: as before, to the millimetre.
- **D8073, Valley and Plain**, two new brushes; they always fit. *Valley*: the floor is worked out along the whole way: it
  never rises towards the lower end, lies under the lowest ground it crosses, and the deeper under the land the higher that
  stands over the end; the sides are the land beside it drawn down to the floor, with ravines; nothing is raised. *Plain*:
  the relief about the land's broad level is made as small as asked; that level stays, the sea and the shore too.
- **D8074, Lake**, a brush beside Sea (`flat-lake.ts`). The land sinks under the stroke to a level of the lake's own, a
  little under the lowest place of its rim, found from the sunk ground itself: so the shore is a height line of the land,
  and the water stands nowhere over the land beside it. A river runs out of it as D8070 finds it, unless one does. A
  river that lay there ends at the shore and runs on from it, both parts with its name, width and layer; one that is
  locked is left. Painted on, a lake grows and stays that lake; where the new land is lower, its water and the land about
  its old shore go down with it. Where the water would only run into the sea, nothing is made and the software says so.
  Ground, lake and rivers are one Undo. Its last stroke is not formed again by the numbers ("Another one" is off).
- **D8075, "Carry it on"** (`flat-carry.ts`), a button in a river's or a lake's own panel, only where there is something to
  carry on once the map has grown. *A river* that ends on the land finds its way on from there: one line, its old part
  exactly as it was and as wide; never back over its own course, nor into water that feeds it. *A lake* whose shore runs
  dead straight where the edge was gets an end in the land beyond by a stroke of the Lake brush along that line: it stays
  that lake and its water stands as high as it did; land beyond that lies lower rises a little round it.
  Its test drew the lake by lot and failed one draw in nine (28 December): now always the same lake, its marks taken from 60
  draws (at worst 22 % of the shore off its height line, by 2.6 tolerances at most; a hand-painted lake: 17 %).

**Measured** (the test browser, four processor cores, no graphics card, 1,916 × 1,118; made with `kit/l3.mjs`).

| | 500 km map | 6 km map |
|---|---|---|
| A piece while painting: Range, Hills (before this step), ms | 46, 34 (51, 35) | 90, 46 (89, 48) |
| Valley, Plain, Lake; beside them Land of step L1, ms | 48, 33, 37; 35 | 66, 47, 52; 46 |
| On letting go: Range, Hills, Valley, Plain, Lake, s | 0.33, 0.24, 0.23, 0.24, 0.29 | 0.42, 0.28, 0.31, 0.27, 0.33 |
| A river, from the click to its picture (before), s | 0.07 to 0.53 (0.06 to 0.23) | 0.20 to 0.63 (0.15 to 0.35) |

Twenty springs on each of four maps (Landscape, Coast, one grown ten times, 6 km): all 80 rivers reach the sea, a lake, a
river or the edge, none crosses a lake, the longest straight piece 8.3, 9.2, 9.0 and 10.5 cells. Five maps made by the
build before (old ranges, hills, rivers, one grown), opened in both builds at three sizes: 0 of 847,500 points differ in
each of the 15 pictures. The whole of `npm test` (3,027) and `e2e/city-maps.e2e.ts` pass on what was pushed.

**Faults seen, not mended.** One straight piece of 10.5 cells on the 6 km map (the mark was ten). A river takes about twice
as long to find as before, now and then over half a second. On a grown map nearly every river has to cut its bed somewhere.
A river that runs into another is as wide at its mouth as the one it joins. A piece of Range on a 6 km map takes 0.09 s (as
before), not 0.05. Painted over old hills, a range and the hills lie over each other; its spurs shift a little on letting
go. A valley's floor is an even band. A lake's last stroke cannot be formed again by the numbers. "Carry it on": a lake's
new end can look a little square, the ground raised round it smooth; it stands still up to a second; on level land a river
may turn back beside its old course.

## D8038 to D8043: whole modern cities, step T6 (28 December 2026)

**Why.** The user: "massive cities that are as big as the entirety of the tokyo metropolitan area"; "the priority is
modern and future cities, not medieval towns". Till now one build held at most 200 km², the window stood still
meanwhile, and all main streets led to one centre. The brief: `briefs/T6-big-cities.md`. Pictures from the app:
`trials/T6/`, made by `kit/t6.mjs` (both under `docs/research/flat-maps/land-and-towns/`).

- **D8038, main roads by a layout** (`flat-town-city.ts`). "Main roads" in the Town tool: the four choices there were, and
  Layout's six with their own numbers (the most telling first, the rest under More; a city longer than 16 km starts with
  more rings and old roads, so that they reach its edge); "Other main roads" is another roll.
  Every line is carried over the real ground: where it would climb steeply, the cheapest way round; none lies along in the
  water; bridges go straight from bank to bank, never two on one spot; a road follows wide water, and the others end on it;
  a street runs where two parts meet; what is left larger than 9 km² gets main roads of its own; every ring of roads is
  tied to the rest. **From afar the layout is what is seen**: its wide roads in the main roads' yellow where it has them
  every so often (mesh, grid, along the shore), else all of its roads (rings, old roads, sectors); what the tool adds, and
  a quarter's own streets, are plain roads. The plan remembers what was laid: one dragged or taken away by hand stays so, and only another layout,
  number or roll lays them again (the tool's own are taken up, the user's stay).
- **D8039, quarters.** The ground between main roads is a quarter, with its own seed from the city's roll and its place, and
  a key of all it is built from (its outline, its roads, its part's way). So the order never matters, what still has to be
  built is known at any time, also after opening again, and it is marked on the map. The hand "Quarter" builds one again,
  rolls it again, or makes it a part with a name and a way.
- **D8040, building in the background** (`flat-town-line.ts`, `flat-town-job.ts`, the side thread `flat-town-worker.ts`,
  `flat-city-tool.ts`). For cities with a layout or over 200 km²; every other city is built as before, the very same
  (compared). Up to eight helpers build and pack whole squares; the window only puts them on the map. Nearest the middle
  of the view first; Pause, Stop, "Build the rest"; a quarter asked for otherwise while it waits is taken out of the line.
- **D8041, a step of Undo that grows** (`store.ts`, `db.ts`, a table beside the journal). A build of hundreds of pieces, each
  kept as soon as it stands, is one step for Undo and Redo, also after opening the project again.
- **D8042, from afar** a quarter still to come shows its way's tint under the main roads (`flat-town-far.ts`).
- **D8043, said before Build**: how many buildings, how long, how large the project, from three quarters of each part built
  aside. The browser reads a project as one text of at most 537 million letters: a build stops at 480 million, says so and
  keeps what stands; a full project takes no new ground, but what stands in it may be built another way.

**Measured** (the test browser, four processor cores, no graphics card, 1,916 × 1,118; the map moved and zoomed all the while).

| | 42 km across | 88 km across |
|---|---|---|
| The city | 929 km², 747 quarters, eight named parts | 4,053 km², 3,374 quarters, eight named parts |
| The user's actions | 23 | 23 |
| Main roads sketched | 5 s | 4 s |
| Said before Build | 1,300,000 buildings, a minute, 170 MB | 5,900,000, 6 min, 560 MB (660 as it is said now) |
| Built | **1,299,294 buildings, 61 s**, 152 MB | **5,861,243 buildings, 6 min 16 s**, 711 MB |
| A frame while it builds: mean, slowest | 31 ms, 505 ms | 60 ms, 1,051 ms |

(The 88 km were run once, before the last mends of the roads.) The other five layouts at 42 km: 51 to 69 s, "Along the
shore" 126 s. The first quarters stand after 1 s. One Undo: 1.4 s. The large project opened again in 5 s. Compared thing by thing: the
same city in another order **the same**; one quarter again and one part another way, all else **identical**; another
layout on the built city: a house of the user's own stays, nothing of the city before is left. Held, stopped, closed half
way, taken back in the middle, changed while it builds: all as it should be (`kit/t6-stops.mjs`). A main road dragged and
one deleted stay so after Build (`kit/t6-hand.mjs`). Small cities: the same as before this step (`kit/t6-same.mts`).

**Mended after looking**: the chosen layout drowned from afar in the quarters' own streets, laid in the same yellow (rings
were not to be made out); streets and ring roads that ran out over the sea or lengthwise in the river; bridges that bent
or ended in mid-stream, or met in a V; the tint that did not show, and with it old buildings that would have stayed after another layout.

**Faults seen, not mended.**
- Streets of two quarters seldom go straight on across the main road between them: each quarter is built by itself.
- On hills 5,753 of the 16,162 km of street are steeper than such streets like, the steepest 28 %, and 465 km are left out:
  said, not avoided (step T4). There main roads turn sharply here and there, and wide rings are a little angular.
- Small hooks and stubs where a road on the line between two parts gives way to another; a bridge may still cross at a slant.
- "Along the shore" follows the shore for some 5 km inland, then it is an ordinary net; with many more roads it gets untidy.
  The green wedges of "Sectors" are laid by the Layout tool alone.
- While a great city is built, single frames take half a second, at 88 km one second, in a browser without a graphics card.
  The time goes with the number of quarters put on the map one after another, more than with the houses.
- One project holds, by reckoning, some 7.5 million buildings of this mix, a little over 5,000 km²; greater Tokyo (8,500
  km², 10 million) needs the store that `BUILD-PLAN.md` keeps for later. The step of Undo doubles the file. Redo of the 88 km city was not tried.
- Closed half way, a quarter of which only some squares were kept shows its tint and some houses until it is built. A way
  of the user's own has a middling tint. A part taken out of such a city keeps its houses until Build.
- Older, not of this step: in a small city with a main road drawn by hand a part sometimes cannot be built again alone
  ("Nothing would be built there").
- D8044 was not needed.

## D8045 to D8049: changing a built city, step T5 (28 December 2026)

**D8045: the user's hand is never lost.** A house or street of a built city that the user took away came back with the
next Build, and the old place of one moved was built upon. Now both are remembered as gone, by the square kilometre,
beside the squares themselves and in the same step of Undo as the change; the builders leave the place empty. The panel
of a part says "3 taken away by hand. Bring them back": one click, one step, and they stand where they stood. A street
that is gone counts while the others are laid and goes last, so that no other street changes for it; a house's place that
is taken still draws its lot, so that no house beside it changes. For that each block is rolled from its own ground alone
(its outline without the points where a street of the other side ends), which changes the roll of cities built from now
on; those that stand stay as they are. Measured on a city in two parts and on one in quarters: a house changed, one
moved, one taken away, one locked, a street changed and one taken away, all so still after ten builds of the quarter, the
part and the whole city; every thing farther than 75 m from the street taken away is the very same.

**D8046: the blocks beside a change by hand, refitted with one click.** An avenue, a park, a square or a building drawn
into a built city stood on top of the houses. Now what the user draws, drags or takes away there marks the blocks beside
it, and "Refit the blocks beside it" (under the thing's outline, and in the Town panel) builds only those again, by
their part's way: plots and houses, and side streets only where a block has become too large. Never by itself; "Leave
them" lets go. The blocks come from the net the streets make as they stand, whatever version laid them; each is given to
the town builder alone, with its quarter's own roll. So a block that did not change comes out as it stood, and is not
touched at all (to 3.5 cm). Small and great cities alike; the button shows the blocks in orange first.

| Drawn or taken away, in the app (`kit/t5.mjs`, `kit/t5-great.mjs`) | time | blocks | houses gone, new | the very same |
|---|---|---|---|---|
| Avenue of 1.6 km, city of 4,900 things | 0.3 s | 37 | 328, 294 | 4,581 |
| Park of 5 ha | 0.2 s | 1 | 167, 80 | 4,705 |
| A building of the user's own | 0.1 s | (only room made) | 5, 0 | 4,794 |
| A street taken away | 0.2 s | 10 | 299, 263 | 4,494 |
| **Avenue of 4.6 km, city of 1.1 million things** | **1.7 s** | 118 | 1,295, 1,194 | 1,108,636 |

The last takes 8 actions with the drawing; one Undo brings back exactly what stood. Pictures: `trials/T5/`. **Faults
seen, left**: a new park gets no street along its edge, streets end at it as stubs and the ground round it becomes one
or two large blocks; a main street under a park stays; now and then a gap between two houses at the avenue's sharp
corners; a very long line shows a band instead of the blocks. The ground under it is the city's eased ground (D8080).

**D8047: side streets go straight on across a main road.** Each quarter divided its own ground evenly, so its long
streets met the neighbour's by chance only. Now a main road says where streets may meet it: each stretch from one
junction to the next is divided evenly by the blocks that go along it (the road carries their two numbers in its mark,
for the ways of both its sides), and a street runs straight from its place on the one side to its place on the other. So
two quarters agree without knowing each other, in any order, by any side thread; a road that ends on another goes on as
a street behind it. Streets turned one way by the user are one lattice through the whole part. One try was enough.

| Ends of side streets at main roads that go straight on, per cent (`kit/t5-straight.mts`) | before | now |
|---|---|---|
| Small city, one way; two ways | 90; 56 | 99; 67 |
| In quarters, a grid: blocks round courtyards; row houses | 52; 42 | 83; 61 |
| In quarters, two ways, main roads on a grid; as a mesh | 41; 37 | 59; 53 |
| In quarters, the old centre on both sides (tangled) | 0 | 37 |

None is staggered by 3 to 18 m, but for a few; the rest end in a T (cross streets come at every second or third long
street) or meet and turn there (slanting quarters). **Found on the way**: streets of the tangled ways had stopped 30 m
short of every main road since T2, each being drawn on to a second place when it stood on one already: mended. A long
hall could stand across a bend of a street (6 buildings in 48 hilly towns): the block now looks at its own corners too.
Cities that stand stay as they are; a quarter built again in one keeps the old roads' marks and meets its old
neighbours' streets less often than theirs met each other.

**D8048: a part or a quarter can be kept as it is, or made the user's own.** In the part's menu "Keep <part> as it is":
no Build touches it, whatever is built round it; its panel says so, with "Let it go". "Make <part> yours": its things
become ordinary streets and buildings, the part leaves the list, and the city builds nothing on that ground until it is
painted over again. A quarter of a great city has the same buttons in its panel. All of it is one Undo each.

What is kept is known in two ways: by its things' marks (they never go) and by its exact outline, as it was when it was
kept (nothing is laid or built in it). Main roads along it stay as they are; new ones end on them. The first try went by
outlines read again from each new net of main roads: under rings and spokes 18 of 3,757 things were lost, because a new
quarter took in ground of an old one. Now none: in the app a part of 2,359 streets and houses and a quarter came through
five builds of the city (another way, crossing roads, rings, a grid, blocks round courtyards) to the last house; tests
do the same for six layouts in a row. In a great city keeping and letting go is known at once, its roads are not laid
again. Kept ground is not painted over; let it go first. Keep and Make it yours are off while a city is being built.

**Found by looking at the pictures, mended**: (1) a part that lies wholly inside another, with one road leading to it,
was built over by the other's way (7 to 45 houses among its own), because the net of streets swapped the two sides of a
road it walked along twice: also without keeping; (2) old houses left just outside a kept quarter, where a new main road
ran 40 m along its border road. **Left**: "The rest" as a whole has no Keep (its quarters have); a main road that ran
through a kept quarter's edge ends there with a T; a kept part's streets keep their old places, so new streets meet its
border road where they can, not always opposite. Pictures: `trials/T5/` (`kept`, `keep-menu`, `yours`).

**D8049: a road drawn along a part no longer swallows it; main roads without hooks; an empty map opens on Town; a built
city painted larger keeps what stands.**
"Nothing would be built there": the border of a part gives way to a road that runs beside it, and where that road stopped
a few metres short of the border's corners, or had a gap, the part ran out into its neighbour and was built as that
(found by 180 cities by lot: 34 parts of 601 could not be built, the largest 21 hectares; now 10, slivers under a
hectare). Short streets now close such a border, only where a part would run out. In the app: row houses with a main road
drawn round them, 0 houses before, 2,259 now, and built again alone.

Hooks: a main road or a border that came near another one broke off and went over to it by a right angle; now it goes
straight on where it only crosses, keeps its own course where that soon meets the other, and else joins at a slant; it
sees the road beside it also where a third one crosses there. In 90 cities by lot (`kit/t5-hooks.mts`): 1,078 hooked
ends of some 10,300 before, 101 now; the parts' ground stays theirs (99.7 %); the roads of a city 42 km across take a
tenth longer to lay. One try. Cities that stand stay as they are. Test: `test/flat-town-seams.test.ts`; pictures:
`trials/T5/` (`road-round-a-part`, `main-roads-without-hooks`). **Left**: some 125 main roads under 200 m in those 90 cities.

An empty map up to 50 km opens with the Town tool in hand (Layout stays in its place); larger ones on Ground as before;
"Getting started" names Town first. "Crossing each other" in the list of main roads did nothing since T6 (it shared its
name with a layout): mended.

**Painted larger, nothing old moves.** The main roads and the blocks were laid out over the whole ground anew: in the app
3 of 10 old streets and houses changed, at the desk up to 6 of 10. Now a built city that is painted larger gets a street
just outside its old edge (4.5 m), as real cities have where their walls stood; its old streets run on to it, main
streets go straight on over the new ground (small cities), and only the ground beyond is built. A strip of less than
14 m gets no such street. A small city remembers with its plan how it was painted when its parts were built; a city in
quarters knows its old quarters again by their ground, though their outlines are a few metres wider. The panel says
"larger", and the sketch leaves what stands unveiled. "Build it" for one part, and a part whose way was changed as
well, are built again as a whole, as before.

| Painted larger by lot, one to three strokes each (`kit/t5-larger.mts`) | enlargements | all the very same | old things |
|---|---|---|---|
| Small cities | 53 | 51 | 99.99 % of 589,000 |
| Cities in quarters (grid, rings, grown, mesh) | 67 | 65 | 99.98 % of 930,000 |

In the four others one corner of 13 to 99 things at the old edge was built again; none is left bare (one was, on the
way: a strip of 100 things where the new outline ran into the old one in a notch; mended). In the app (`kit/t5.mjs`,
case `larger`): 4,934 of 4,934 and 5,833 of 5,833 the very same, 0.3 and 0.4 s; before 3,443 of 4,916 and 5,435 of 5,841.
Tests: `test/flat-town-grow.test.ts`; code: `src/domain/flat-town-grow.ts`; picture: `trials/T5/painted-larger.jpg`.
A part painted larger in a small city keeps its houses too; what stood on its new ground goes, and beside its new border
some 30 houses of the neighbour. **Left**: the street along the old edge follows every wave of the brush; main roads of a
layout (great cities) are laid new over the new ground and do not always go on from an old one's end; a part painted
larger in a city in quarters: its quarters and those beside it are built again.

**The step's checks**, on what is joined (this step alone on the joined copy, the templates of T7 not in it): type check
and build clean, 3,062 tests pass, `e2e/city-maps.e2e.ts` 14 of 14; T2's script (16 actions, 24 s; one part again leaves
8,818 things outside it identical), T6's two (stopped, opened again in the middle, taken back; a main road dragged and one
taken away stay so) as before.

## D8080 to D8084: the ground under a city, step T4 (28 December 2026)

The user: "sometimes also maybe I'd want to make some areas flat just for the city, but that's also too manual for me
... some parts need to just be a bit flattened out in major cities." A city built on hills had 40 % of its streets too
steep, main roads that wound like mountain passes, and holes where nothing fitted.

**D8080: a city evens its own ground.** Inside the outline every slope steeper than its streets can climb is made
gentler, and the land nearest to those slopes is worked out as one whole, so a long slope still climbs and a hill stays
a hill, only softer. Sea, lakes and rivers hold their level and their banks; outside the city the change runs out over a
band as wide as the change needs. Two tries. The first (sheets between the lowest and the highest ground allowed) gave
facets, lost the land's forms and left a wall along the river: not kept. The second is kept: ground steeper than 8 %
under the great city 53 % before, 6.5 % after; steeper than 15 %, 16 % and 0.1 %; at most 106 m up or down.

**D8081: kept as a layer, never written into the land.** The differences are kept with the city and added at the one
place where heights are read, so shading, height lines, streets and houses all read the same ground. Leave, Undo, or the
city taken out: the land is as it was to the last bit. A ground brush over it changes the land under it.

**D8082: before the roads.** The sketch and the build of main roads, quarters and side streets read the evened ground; a
great city's is worked out on the side threads (0.7 s). All is in the one Undo of Build.

**D8083: one control, "Ground under it": Leave, Ease, Level.** New cities start on Ease (8 %; Level 2 %); a part may
have its own, under More; the steepest slope is under All numbers. Cities already built stay on Leave and are not marked
as changed.

| In the app, 1,916 x 1,118 (`kit/t4.mjs`) | City of 42 km: Leave | Ease | Town: Leave | Ease |
|---|---|---|---|---|
| Streets too steep for their kind | 5,457 km (40 %) | **60 km (0.5 %)** | 48 km (30 %) | **none** |
| Made steps; left out | 103; 563 km | 2.4; 1.1 km | 2.5; 3.4 km | none |
| Steepest street | 30 % | 22 % | 18 % | in its limit |
| Sharp turns of the main roads | 329 | 75 | 4 | 2 |
| Buildings; km of street | 1,081,148; 13,576 | 1,121,102; 12,701 | 11,644; 160 | 11,710; 165 |
| Built in (the app before this step) | 87 s (84) | 70 s | 0.8 s (0.7) | 0.8 s |
| Project file | 143 MB | 139 MB | 16 MB | 16 MB |

Checked in the app, on the town and on the great city: after Undo, after Leave built over Ease, and with the city taken
out the land is the same to the last bit. Of the great city's 105,381 cells of sea and 968 of river none moved or
changed height; no house or street in water. Cities built by the app before open the same in every point of the picture; cities on Leave come out the same,
thing by thing (`kit/t6-same.mts`). Tests: `flat-ease`, `flat-town-ground`. Pictures side by side: `trials/T4/`.

**D8084: streets level across and houses on terraces, close in: tried twice, left out.** Banks round street ends and
lumps in the gardens, softer the second time but still seen, for 20 MB more in a town of 1,900 houses. "If it's something
insignificant then why is it so pronounced in the map": without it the close view is clean
(`trials/T4/close-in-terraces-not-kept.jpg`). A new try would need the houses drawn on their own floor, not the land cut.

**Where it stands.** Its own files: `flat-ease.ts`, `flat-town-ground.ts`, `FlatTownGround.tsx`; the layer in
`flat-ground.ts` (with `flat-grown`, `flat-size`, `flat-pack`). Changed in the town's files: `flat-town-plan.ts` (the wish
and `eased` in the plan, their part in a part's key, `newTown` on Ease, `layingTown` and `buildTownOnMap` read and lay the
ground, `takeOutTown` lets it go); `flat-town-map.ts` (`townAsk` takes heights); `flat-town-city.ts` (`cityAsk`,
`layingCity`); `flat-town-line.ts` (`beginCity`); `flat-city-tool.ts` (the evened ground taken from the side thread);
`FlatTown.tsx` (the control). `flat-town-plan.test.ts` asks for 200 streets, not 300: a town on Ease has fewer, longer ones.

**Faults seen, left**: beside the river and the shore, where the ground is held, some streets stay too steep (the 0.5 %).
A small bright or dark spot where a river drawn over a hill crosses it. The sketch lies on the evened ground, but the map
shows that ground only once it is built. Land brushed, or a river moved, under a built city: its layer follows at the next
Build. The land made anew lets the layers go until the city is built again, and nothing says so. A "flatten" brush over the
layer leaves its difference in the land when the city is taken out. One layer for all years. The quarters' own main streets
still wiggle where the map's cells are 50 m.

## D8086 to D8090: a whole city from a template, step T7 (28 December 2026)

The user: "a lot of different highly editable templates, or procedurally generated stuff that we can customise ... the
priority is modern and future cities." Until now a city began with painting it.

**D8086: a city proposed by the land.** Eight templates, modern first: City round a centre, Port city, City on a grid,
City of several centres, City along a river; Village, Port town, Hill town. The ground is read on 170 cells across the
city. It grows from its centre by what the ground costs (steep is dear, too steep and water closed, a river crossed by
bridges), some directions faster by the roll. Districts are small in the middle and larger outside, and get their way by
how far out they lie. A harbour takes the nearest shore, in a bay with level ground behind; the centre lies behind it. Of
several centres each small one grows a city of its own. What comes out is a plan like any other: named parts, ways, main
roads by a layout, a centre. The same roll gives the same plan. 0.3 to 0.7 s.

**D8087: the hand.** "From a template" beside Brush and Pen while no city is in hand: the list, a width, and a click (its
usual size) or a drag (as wide as you drag). The proposal is one Undo; Width, "Another one" and Esc while it is as it was
proposed; changed by the user it is simply their plan. Nothing is built before Build.

**D8088: "Save this city as a template"** (the city's menu): the user's own, first in the same list. Kept as it lies round
its centre, with how far each place was from the water. Laid out again it is turned so that the water lies on the side it
did, its shore put on the new shore, at any size; "East row houses" is called by where it then lies. Roads stand nearer in
a smaller city. Tried and not kept: distances by the root of the size there too (more small parts without a quarter).

**D8089: from afar the parts of a city are told apart.** A great city was one even brown. Each way of building has a quiet
tone of its own, laid on the tint that says how built up a place is: towers greyer, courtyard blocks brown, row houses
warmer, gardens greener; a way of the user's own has that of the way it is most like; quarters not built yet have it too.
It says what the plan says. New maps only (version 2 of the town drawing, `TOWN_VERSION`); a kept map gets it when another
look of buildings is picked and picked back. Two tries: the first, three times as strong, was loud. Mended with it, new
maps only: at 16 to 32 m a pixel a city was drawn half see-through (of two halves only the stronger was laid). Looks of
one colour (old map, blueprint, film, plain) and "Plan" get no tones. Kept maps: eight pictures of three cities, not one
point differs from the build before. Cost: 0.03 to 0.3 s once for a city, some 5 ms a view. `flat-town-tone.ts`, its test;
`flat-draw.ts`, `flat-town-draw.ts`, `flat-town-far.ts`, `flat-town-look.ts`. `trials/T7/tones-before-and-after.jpg`.

**D8090: in a small city no part is lost.** The main roads of a layout stand 600 m to 1 km apart. A part smaller than
the ground between two of them got no quarter of its own: it was built as its neighbour, and the list called it built
(3 of 340 parts in 36 cities of 6 km, 5 small centres of 162 parts, once the Downtown of a city 14 km wide; of a kept
port at half its size the docks in 4 of 18). Such a city, up to the 200 km² the town's code builds at once, now gets
its main streets as a town does, found over the land, and each part is built on its very own ground. Counted again in
156 cities of 5 to 28 km: none lost; 34 are built that way. It costs a proposal 0.3 to 0.8 s; 14 km wide is built in 7
s (241,195 buildings), 6.5 km in 2 s. `eachStands` in `flat-town-template.ts`, its test.
`trials/T7/small-city-built.jpg`, `small-city-close.jpg` (14 km), `small-port-built.jpg`.

| In the app, 1,916 x 1,118 (`kit/t7.mjs`) | Wide | Actions | Proposed in | Built in | Buildings |
|---|---|---|---|---|---|
| **City of several centres**, a coast | 40 km | **5** | 1.7 s | **67 s** | 1,691,556 |
| City on a grid, a river through it | 24 km | 5 | 1.5 s | 28 s | 986,209 |
| City round a centre, a river through it | 24 km | 4 | 1.5 s | 21 s | 642,303 |
| City along a river | 20 km | 5 | 2.2 s | 11 s | 304,901 |
| Port city, the sea in the east | 20 km | 5 | 2.1 s | 5 s | 255,665 |
| Port town; Hill town; Village | 1.8; 1; 0.7 km | 5; 5; 4 | 1 s | 0.7 s | 2,914; 1,570; 542 |

(Actions from the closed Town tool to Enter; on an empty map up to 50 km the tool is open and it is one fewer.) All six
side by side: `trials/T7/all-built.jpg`. Checked in the app: Port city and Port town with the sea in the east, the
south, the west and round an island: the harbour at the water each time, no part in the sea; what lies at the shore
reaches one step past it, for the road along the water (1.3 to 2.3 % of the city). Three rolls, three cities. Before
Build a part renamed, one taken away, one painted: every other part the same. After it one part built another way: in
two cities 298 of 69,240 and 655 of 51,317 things changed; outside the part 22 and 116, at most 26 and 99 m from its
edge. A port of the user's own from a west coast on an east coast at half its size: 11 parts of 11, their names and
ways, its docks at the water. `kit/t2.mjs` and `kit/t6-hand.mjs` pass. Pictures: `trials/T7/`.

**Where it stands.** Its own files: `flat-town-template.ts`, `flat-town-own.ts`, `flat-template-tool.ts`,
`FlatTownTemplate.tsx`; tests `flat-town-template`, `flat-town-own`; `kit/t7-node.mts` (many plans on one sheet). Changed in
the town's files: `flat-town-parts.ts` (`traced` exported); `flat-tool-state.ts` (`from`, `across`); `flat-town-tool.ts` (the
hand asked first in `townDown`, `townMove`, `townUp`, `townEscape`, `drawTown`; of parts' names that lie over each other the
largest is written); `FlatTown.tsx` (the third button, the list, the proposal's line, a line in the menu); `styles.css`.

**Faults seen, left.** Main roads run round a centre and a harbour by the town's own rule: loops from afar, with gaps
where another road runs close, and on a grid a stray short piece. A template of a city on a river is not turned to the
new river. A city near the map's edge is cut straight by it. The centre's mark lies over "Downtown". Several centres
make 17 to 24 parts, a long list. A project holds some 7.5 million buildings. Templates stay in their project.

## D8026: A Mac version with all ten steps (28 December 2026)

**Why.** The user, asked whether to have a Mac version built so that they can try the city tools: "Build Mac version".

**What.** Run 52399351473 of `18126648` (the joined copy as it stood: this area's ten steps, and the Earth area's coasts and
heights to D2002; `main` not moved), green in 12 minutes. Installer: artifact 18092783622, "Map Maker 0.2.0 arm64.dmg",
217 MB, kept to 27 January 2027, and sent to the user in the conversation. Apple chips, macOS 13 or later, not signed with
Apple. The project file's format is 18, as in the last Mac version (D12015).

**Checked.** On the same code here: type check, build, 3,113 of 3,113 tests; two cities made in the app by `kit/t7.mjs`:
a port of 20 km (5 actions, 9 s, 344,008 buildings) and a city of several centres of 40 km (5 actions, 66 s, 1,961,808
buildings). In the disk image itself: the new tools' words are there ("From a template", "Save this city as a template",
"Ground under it", "Carry it on"). The run's 60 pictures looked at on one small sheet (the desktop window, the globe
through Metal).

**Not checked.** Flat maps and cities on a Mac: the Mac's own checks open the desktop app and fly the globe, they make no
city, so its times there are not known. The user's own Mac. `e2e/city-maps.e2e.ts` was not run again on this commit.

**Told wrongly, put right.** The main session had said "right-click, Open" for the first opening: from macOS 15 that no
longer lets an unsigned app through; it is System Settings, Privacy & Security, "Open Anyway".
