# The Earth map and the Earth's terrain: decisions (D2000 to D2999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D2000. The rules: `docs/STREAMS.md`.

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
