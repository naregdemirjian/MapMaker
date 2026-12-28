# The Earth map and the Earth's terrain: decisions (D2000 to D2999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D2000. The rules: `docs/STREAMS.md`.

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
