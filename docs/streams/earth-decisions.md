# The Earth map and the Earth's terrain: decisions (D2000 to D2999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D2000. The rules: `docs/STREAMS.md`.

### D2002. The edge lands, the last faults: lost islands, land that was none, hair-thin lines, coarse coasts (28 December 2026)

**Why.** The new lands looked at in the app, some hundred places in the terrain view, the plain map and the globe, and every close-in tile by the coasts measured against the true
land. These faults were left; most are older than D2000, in every Earth map.

| Seen | Cause | Now |
|---|---|---|
| Thousands of small islands missing or lying as shallow sea (Indonesia, Quebec and Labrador, the Amazon's mouth); land by shores missing (the Andamans' west, river mouths) | Natural Earth lacks them; D2000 passed over what lies within 2 km of land it knows | 3,720 islands of 1 km² and more (22,057 km²; the Norwegian fjords' and the Meghna's among them) and 601 stretches of shore reaching more than 1.2 km farther out (13,203 km²), each with its true strait; 223 small ones given back in the far north and south (kit `bodies.py`). Visokoi (South Sandwich Islands), where the fine heights have a hole, by GEBCO |
| Fjords, lagoons, the Amazon's arms filled with land close in; Kamchatka's, Maine's and California's shores in square blocks; half the Gulf of Saint Lawrence as land from zoom 9 on | the old tiles' land | 1,094 tiles of zoom 8 more take Mapterhorn's: 924 with such a bay of 3 km² or more, 146 with false land in the finer zooms only (44,444 km²), 22 looked at one by one |
| Water as low land: the Saint Lawrence 3 m high, false hills in it; **the Canaries, the San Juans, Haida Gwaii, Lewis, Oléron with square skirts of land, on the plain map too (D2000's own fault, never in the joined copy)** | in several surveys the sea is not at 0 m but a level sheet at 1 to 4 m, here and there with waves | level ground at the height named is water in 14 tiles (`PLATES`); in 43 boxes land is only what lies higher (`SEAS`), in the coast, the sea floor and the app alike. Found by searching all Mapterhorn's tiles for low land out at sea (`false_seas.py`). Such a sheet had also hidden islands from the search for lost ones (Blakely, 17 km²): looked for again |
| Holes in the shallow sea floor (Kuskokwim Bay, James Bay, off Rotterdam) | GEBCO's own | 153 left out (`pits.py`) |
| A coarse coast close in, in some views only | the last row or column of a finer grid stayed empty when its middle lay past the picture's edge, and then the whole view fell back (in `main` since D176): 6.6 % of views at 1,916 × 1,118 at zoom 7 to 8.5, 15.5 % at 2,560 × 1,400 | it takes the last pixels (`detailBuilder`) |
| Fjords of north Greenland as brown land (Victoria Fjord, Petermann's, Ilulissat's), San Rafael's lagoon | the coast's own rule: water far inside Natural Earth's land is a lake | sea where GEBCO has it deep or ice reaches it: 206 fjords and bays, 7,036 km² (`fjords()`, `shores.py`) |
| Now and then a pale, smooth square close in and the coarse coast all round it, until the map was moved | one tile whose connection broke; and a page that is no picture (a hotel's sign-in) was kept as a tile for good | asked for once more, from both sources; only pictures are kept (`askTile`, `edge-tiles.ts`); such a view asks anew by itself after a minute, three times at most (`askAgain`, `detail-cache.ts`) |
| Offline, closer in than what is kept: the computer worked without end | the coarser heights shown instead were made anew at every drawing, 43 times in 3 s (in `main` since D356) | once a minute (`instead`) |
| False islets, straight walls, closed channels in the Strait of Magellan and Chile's fjords | the old tiles' land | all land south of 39.9° S is Mapterhorn's; what lies below the sea there stays a question for the coastline (Patagonia's dry basins) |
| A wall of 13,824 m by Yemen, a ditch across north-west Arabia, a groove along Alaska's border (437 km), cracks in the sea | both sources, where two surveys meet | gone straight over |
| Dotted blue lines round dry basins (Turpan, Lake Eyre), blue specks over the steppe north of the Caspian | ground within half a metre of 0 m was water | by the 526 tiles with land lower than the sea it is ground, in the 350 far from any sea all of it (`rims`) |
| Hair-thin lines of sea over Antarctica; rays round the North Pole on the globe | the land's pieces thinned each for itself; cells far finer round the pole than towards it | the points on the cuts stay (`rankPiece`, `basemap.ts`: invented maps too); the rows from 82° N on are meaned along the ring (`pole_rows.py`) |

**Every Earth map shows it, kept ones too**, as D2000's.

**Checked.** With the reference: 97 tiles, 99.9993 % of 6.4 million cells the same to the metre, none more than 2 m off. The open sea within two tiles of all coasts (10,506 tiles), 1,314 coast tiles
at zoom 11, the borders of the Nordic surveys: clean. `npm test` with the joined copy taken in: 3,112 of 3,112. Before and after,
and beside NASA's pictures of the same views (`last-4-real.jpg`): `docs/research/earth-edges/pictures/last-*.jpg`.

**Tried and not kept.** The planets' rule for slopes by the poles (D621): it blurred the Transantarctic Mountains and left the rays. Mapterhorn's land for the whole Earth: inland it is the wrong
one as often as the old (39 patches held against GEBCO: the old right in 11, the new in 8, 20 open), and it has polders and old lake beds as water (Flanders, Martin Mere). For the false
sheets: a median filter, closing and opening (they ate true islets), right angles in the outline as a sign of them (the map's own cuts swamp it), zoom 8 alone (it says pairs of metres).
Natural Earth's border for Alaska's groove: up to 1.5 km off; the Census Bureau's fits. The Rann of Kutch among the flats without water: the specks ended on a straight line.

**Left.** Blue specks on low coasts (the Danube, Weser, Vistula, Flanders). The Columbia's mouth has a few square blocks of false land (both sources have them). Dents in the sea floor west of the South Sandwich chain.
A faint lavender tone of the ice shelves from afar. A coloured Antarctica added to a map before keeps its old outline until it is added again.

**Found, not this area's**: on the 3D globe the shore of Lake Hazen (Ellesmere, 81.8° N) shows as a row of white dots.

### D2001. The edge lands drawn close in: their own heights, coasts and sea floor, their ice as mapped (28 December 2026)

**Why.** D2000 made the data; zoomed in, the app still drew the old heights (Greenland in blocks, no shelves, the sea in squares) and no mapped ice.

**What** (the plan: `docs/research/earth-edges/PLAN.md`; the sheets: `docs/research/earth-edges/pictures/close-*.jpg`).

- **Heights** (`src/terrain/edge-tiles.ts`, `sea-mends.ts`; `detail-maker.ts`): each finer tile is put together from the old one, Mapterhorn's land (the service
  fetches and keeps it: `api/edge-tiles`), the mends of the sea floor and the poles' own files. The grids reach both poles and go over the date line without a seam.
- **What a number below 0 means**: odd is water for certain, even is water or low land (the coastline says which). A depth is right to the metre all the same.
- **The coast** is the heights' own wherever their cells are 155 m or finer: from zoom 10 as before, far north and south already from zooms 9 and 8.
- **Two rules new in the reference too**: by 60° N the land is Mapterhorn's from the first row (the old tiles have fjords filled there and false land along many shores); and a
  cell the old tiles have a few metres below the sea is water where the floor lies deeper than 25 m (their dip beside steep shores: black specks).
- **The ice** (Satellite colours: `mapcolour-close.ts`, the Earth's branch alone; Natural and Atlas: `cover.ts`, `look.ts`, the shader): the mapped share and tone, less on
  walls too steep for it. South of 60° S nothing grows, rock is bare; in Natural and Atlas too. The older Satellite look has sea in its pictures where the shelves lie
  (brown streaks on them, or dark blue in its photographs): south of 60° S it takes the mapped ice and bare rock as well, and only the sea is the photograph's.
- **The light by a shore** (`terrain-gl.ts`): beside land the water is lit as level with it, and the land's edge as though the water were level; farther out the floor takes its
  shape. (Depths are known to some 500 m, the shore to a cell: together they stood as a black comb along every fjord.) How near a shore is travels in the texture's finest heights
  as a fraction above the whole depth, fading over 12 cells from a coast and 7 from an islet (`markShores`). The colour shows the depth all the same. Very close in the
  floor's slope is taken over 76 m or more (its steps of two metres stood as contour lines); past 85° over as much ground eastward as northward (D621's rule for planets).
- **Credits** of the new sources in exports and posters. **An old fault mended on the way**: after zooming out a strip along the picture's side stayed blurred (`detail-cache.ts`).

**Rules replaced on purpose** (their tests changed with them): the bundled heights under the ice (`detail.test.ts`); D4012's ice under the snow line (`mapcolour-close.test.ts`).

**Measured.** With the reference: 52 tiles, 99.9993 % of 3.4 million cells the same to the metre, none more than 2 m off (its own raster of Antarctica's outline cuts corners: there up to
1.1 % of a tile). Invented planets' close colours: the same to the byte. First visits to the finished picture (tiles from the network; the drawing left out, as the test browser draws
on the processor; the middle of three rounds each): the Alps 4.2 s before, 4.1 now; Split 3.9, 4.1; New Zealand 4.2, 4.5; Tokyo 3.4, 3.5; Scoresby Sund 3.7, 5.2 and South Georgia 3.8, 4.6
(twice the parts to fetch). (At first the coasts took a second more: what looks for shores goes by blocks of cells now, and open sea is read straight through; the same to the
bit.) `npm test`: 2,963 of 2,963.

**Tried and not kept.** A steepest slope for the sea floor beside a shore (31 degrees): cones along every coast. The shore's mark in the depth itself: steps of four metres, seen as
contour lines; in three steps only: a dark band with an edge; its distance counted in squares: dark squares round islets. The polar rows evened in the heights: dots from afar.

**Below the mark, or left.** The sea is a little smoother than the mark's, and very close in by Split a trace of its steps shows. By McMurdo at zoom 10 thin dark dashes stand where the
mapped front and the heights' front differ. From the data: a dotted bank by the Caicos, a weak seam south of Kamchatka's cape, a false block of land in Monterey Bay (as before), and
some false holes in the shallow sea floor (Kuskokwim Bay, James Bay, the Yellow River's mouth, the Jiangsu shoals, Bahía San Blas, off Rotterdam). An Earth map kept from before: Antarctica
as a country keeps its old outline until it is added again.

### D2000. The edge lands from the best sources: one true coast, the ice as mapped, true heights and sea floor (28 December 2026)

**Why.** The user: "Greenland and Antarctica and all other lands especially on outer edges need to be fixed and made proper. Scour all over
the internet and try to find the best sources [...] And make it consistent with the rest of the finished earth terrain map." Seen in the app:
Antarctica without its ice shelves, its rock as brown blobs, a green fringe round it; Greenland in 10 km blocks; Iceland, South Georgia and
Kerguelen nearly without ice; Heard, Bouvet, Macquarie, the Marquesas square or missing; five lines through Fiji at the date line; the sea
floor smeared beyond 85° and in straight-edged blocks by the coasts. (The list and the plan: `docs/research/earth-edges/PLAN.md`.)

**The sources** (exact versions and licences: `data/datasets.json`; what was looked at and left: the kit's `README.md`).

| What | From |
|---|---|
| Antarctica's coast with its shelves; its bare rock; its blue ice | SCAR Antarctic Digital Database 7.13 and 7.3; the Landsat Image Mosaic of Antarctica |
| Greenland's ice; every other glacier of the Earth | PROMICE-2022; Randolph Glacier Inventory 7.0 |
| The ice's surface, the sea floor | GEBCO_2026; the last degrees at the South Pole: the Reference Elevation Model of Antarctica |
| Far coasts, small islands, the fine heights close in | Mapterhorn (national surveys, Copernicus GLO-30) |
| The Arctic's summer ground | NASA MODIS, 66 days |

**What** (this entry: the data; the drawing close in: D2001). The coast files hold one coast for the plain map, the terrain and the globe:
the shelves are land; north of 60° N, south of 40° S and round 4,031 smaller islands the outline is the true heights'; 2,491 islands more. The
heights from afar, the colours from afar and the parts at both ends are made anew; the ice is mapped, not guessed from a height, with its tone
from fresh snow to blue ice (`src/terrain/ice.ts`); `sea-mends.bin` has the depth where the finer tiles have none.

**Every Earth map shows it, kept ones too**: coast, heights and colours are the app's, not the project's. Nothing the user made changes: Antarctica
added to a map as a country before keeps its old outline until it is added again.

**In other areas' files**: Map Studio's `earth-mapcolour-8192.webp` and `mapcolour/` (its own rule on mended ground; rows 1 and 2 as they were);
the Globe's water map (`earth-water-4k.png`: only south of 60° S differs); `test/river-pieces.test.ts`: three sums of the real Earth made anew with the same
old code (its ground changed, not the rivers' code).

**Measured.** Where the true coast meets Natural Earth's: 15 km of straight joins in all the world, none at the date line. The close-in heights by the
reference (`kit/compose_tiles.py`): on 17 ordinary coasts the land is what it was to a cell in a thousand; false land gone and the sea's depth there at Bergen,
the Marquesas, Kamchatka, the Philippines. `npm test`: 2,924 of 2,924.

**Tried and not kept.** Low land under half a metre as land (mended Holland, broke Louisiana); cutting false land that touches true land (steps along
deltas); a 500 m fade at shores (halos round islands); OpenStreetMap's coast, a ready blue-ice map and a vegetation map (their licences).

**Found, not this task**: the blue specks in Holland, Venice and the Nile's delta: true land under half a metre, water in the tiles.
