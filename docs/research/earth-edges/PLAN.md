# The edge lands: the plan (data D2000, drawing D2001)

**All of it is built** (28 December 2026). What was made, measured and left below the marks: D2001 (`docs/streams/earth-decisions.md`); the sheets:
`pictures/close-1-north.jpg` to `close-6-natural-atlas.jpg`.

**The user, 28 December 2026:** "For the earth map. Greenland and Antarctica and all other lands especially on outer edges need to
be fixed and made proper. Scour all over the internet and try to find the best sources you could find to take reference to build
these lands and terrains. And make it consistent with the rest of the finished earth terrain map. … Do it all and don't stop unless
you need to".

"The finished earth terrain map" is above all the terrain view in **Satellite colours** (Map Studio, D4000 to D4018). **Natural** and
**Atlas** show the same lands and must be right too. "Outer edges": the map's top and bottom (both poles), its left and right (the
date line), and the small islands. The plain map and the globe show the same coast.

## What is done, what this plan builds

| Done, committed (the data; `kit/README.md` says how each file was made and how it is laid) | To build (the drawing) |
|---|---|
| The coast everywhere (`data/natural-earth/`): Antarctica with its ice shelves; the true coast north of 60° N and south of 40° S; 4,031 islands in their true shape, 2,491 more | **A.** close in, true heights, coasts and sea floor from the same sources, right to both poles |
| The heights from afar (`earth-4096.bin`): the ice's surface, both poles' sea floor | **B.** close in, the mapped ice in Satellite colours |
| Satellite colours from afar (`earth-mapcolour-8192.webp`), the close-in parts' ground at both ends (`mapcolour/<x>-0`, `<x>-3`) | **C.** the mapped ice in Natural and Atlas, from afar and close in |
| The mapped ice (`mapcolour/ice-<x>-<y>.webp`, `earth-ice-4096.webp`), its rules (`src/terrain/ice.ts`) | **D.** the service, preparing ahead, credits |
| Close in: `pole-n-sea`, `pole-s-sea`, `pole-s-land`, `pole-s-inner`, `sea-mends` (`data/terrain/*.bin`); the globe's water map | **E.** all looked at beside the marks |

## The marks

1. **Heights, coasts, seas close in**: `kit/compose_tiles.py`, the reference: the app must put its tiles together by the same rules, to the
   metre. `pictures/heights-1.jpg`, `-2`, `-3` (left today's, right the reference's).
2. **The ice and its colours**: `kit/sketch.py` (`paint`), drawn from the shipped files with the app's light. `pictures/mark-1.jpg` to `-4`
   (left the app before, right the sketch). In the sketch the sea between 56° S and 59° N is the 10 km one: for seas mark 1 holds. Its sea in
   Natural is not the app's.
3. **The real Earth**: `pictures/real-antarctica.jpg` (240 m a pixel), `pictures/real-arctic.jpg`.
4. **What is good stays as it is**, picture for picture: New Zealand, Patagonia, Tierra del Fuego, the Bering Sea, the Aleutians, the Alps, and the 17
   ordinary coasts of `kit/coasts.json` (there the sea alone may gain its depth). They are the level the edge lands must reach.

Places: `kit/views.json` (65), `kit/seas.json` (14), `kit/coasts.json` (17). Photographs of the app: `docs/research/map-studio/satellite-colours/kit/now.e2e.ts`
copied to `e2e/_now.e2e.ts` (never committed), after `npm run build`:
`NOW_OUT=<folder> NOW_LOOKS=mapcolour,natural,atlas NOW_VIEWS="$(cat <json of the places wanted>)" MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1 node --disable-warning=ExperimentalWarning e2e/_now.e2e.ts`
(30 to 45 seconds a place; one run at a time; the looks by their names, `terrain` alone shows none).

## The faults to be gone (seen in the app, today)

- **Satellite colours close in**: the ice one flat white, no glacier's grey, no blue ice; Antarctica's rock as blurred brown blobs, an olive fringe
  round it; its shelves sea; a spike near 87.5° S; Greenland in 10 km blocks (Scoresby Sund, Ilulissat, the south); Peary Land and Ellesmere too white with a
  straight edge at 74° W; Iceland soft; Kerguelen's ice cap grey; South Georgia nearly without ice; five lines through Fiji; the sea floor smeared beyond 85°.
- **Natural and Atlas**: Greenland, Antarctica, Iceland and the Arctic islands without any ice (green shelves, tan ice sheet; so also the globe's "Your map").
- **Islands**: Marquesas square; Heard, Macquarie, Bouvet, Bear Island, Jan Mayen, South Orkney, South Sandwich wrong or missing; a line at 180°.
- **Seas**: straight-edged blocks where the finer tiles have 0 m for the sea (`docs/streams/earth.md`, the control room's note), cracks at 90° W and E.
- **To watch for** (seen in the trials, cured in the references): a line at 85.05°, 60° or 180°; olive rock in Antarctica; a hard diagonal on Greenland; a lighter
  patch at Larsen; dark rims or pale halos round islands; stepped shores in deltas; facets in the polar sea.

## A. The heights close in

### A1. The composer: `src/terrain/edge-tiles.ts`, `src/terrain/sea-mends.ts` (new, pure: no fetch, no browser)

The rules are those of `kit/compose_tiles.py`, `tile()` and what it calls; read them there, this only names them. A composed tile is an `Int16Array` of 256 × 256:

- **Land is 1 m or more. Below 0 the number says what it is: odd is water for certain, even is what the old tile has below the sea (water, or low land as in the
  Netherlands): there the coastline decides, as it always has.** (`v & 1` holds for negative numbers.)
- *Sea floor*: from zoom 9 on it is zoom 8's, smoothly (`smooth`), but where the finer zoom's own depth is worth keeping (`near`); zoom 7's in the columns by the date
  line, going over in 48 cells; the mends (`sea-mends.bin`); the pole files from 60° on.
- *Land*: today's tiles as they are; [Mapterhorn](https://mapterhorn.com/)'s north of 59.2° to 60.5° N, south of 39.9° S (56° S until D2002), in the columns by the date line and in the
  listed island tiles; south of 60° S land is what the shipped 1:10m outline says (`ne-10m.json`, read only there), its height Mapterhorn's, else `pole-s-land`'s, going over
  into `pole-s-inner`'s from 84.6° to 85° S.
- *Beyond 85.05°*, where the tiles end: `beyond()`.
- A tile that touches no mended block and no edge rule and holds no cell of 0.5 m or less passes as it is (most tiles of the land): it must cost nothing.
- Quick enough: work out the sines, tangents and weights once a row and column, not once a cell; the pole files, the mends and the outline are loaded when first
  needed. Marks: 12 ms a tile at most on a tile with sea, 25 by the poles, on this machine; under 1 ms where nothing is to do.

**Check**: a script in the kit (`check_tiles.mts` or so) that composes some 30 tiles both ways, among them every rule, at zooms 6 to 12, and counts cells more than 1 m apart or
of another kind (land, water, unsure): 99.9 % the same in each tile, the rest explained. In `npm test`: each rule on made-up small data, and two real tiles as fixtures
(under 300 KB together). Node decodes the PNG tiles (`decodeTerrarium`), not WebP: give the tests heights.

### A2. The service: `src/server/http.ts` (shared: few lines), D

- A route beside `terrain-tiles`: `api/edge-tiles/{z}?t=x.y,…` passes Mapterhorn's tiles on as they come (`https://tiles.mapterhorn.com/{z}/{x}/{y}.webp`, 512 px, zooms 0 to 11 are
  wanted: the tile `z−1/(x>>1)/(y>>1)` holds the app's tile `z/x/y` as a quarter). Lengths first as today; 0: cannot be had; 0xFFFFFFFF: **nothing there** (404 or 204: all sea).
- Kept as today's are, under `<the tiles' folder>/mapterhorn/{z}/{x}/{y}.webp`, an empty file for "nothing there".
- An option for the source, as `tileSource`; **`none` where `tileSource` is `none`: tests never reach the network.** No user agent that names the user or the app.
- "Prepare ahead" (`terrain-prepare.ts`, `PrepareHeights.tsx`): the whole-Earth job also fetches Mapterhorn's zoom 6 and coarser north of 59.2° N and south of 41° S (56° S until D2002)
  (some 2,500 at zoom 6); an area's job the parents of those of its tiles that use them. The estimate counts them. What was prepared before stays good.

### A3. The maker: `src/terrain/detail-maker.ts`, `detail-worker.ts`, `detail.ts`, `detail-cache.ts` (this area's)

- A tile asked for is a composed one. Its parts are asked for together, not one after another: today's tile, zoom 8's (and 7's) under it, Mapterhorn's parent.
  **Beyond 60.5° N and 61° S today's tile is not asked for** (nothing of it is used): the poles then cost less than now.
- Composed tiles are kept (as many as today) in place of the raw ones; the coarse raw ones and Mapterhorn's last few besides, under keys of their own. Our own zooms (6 and coarser)
  pass the same composer.
- **When Mapterhorn's tile cannot be had** (offline): today's land as today, asked again after a minute; under the ice sheets (`underIce`: there today's tiles have the
  rock beneath) the tile is missing, as today. "Nothing there" is not missing.
- `detailBuilder` reads between a tile's pixels by `cells()` of the reference (water counts as 0 m beside land; the kinds kept), then, on the finished grid, `shoal()` (only
  cells of 155 m and less; a two-pass distance). `underIce` goes out of it (but for the case above). Sculpting laid over it (`carved`) and the Caspian rule stay as they are.
- **Rows to the poles**: a region that touches the tiles' first or last row runs on to 90° (`beyond`); so do the clamps at 85° in `detailNeed`, `roomy`, `PrepareHeights`. `detailCells` takes each axis
  by itself: `dLon = max(360 / (n · 256), (E − W) / maxCells)`, `dLat = max(dLon₀ · cosMid, (N − S) / maxCells)` with `dLon₀` the tiles' own. Beyond 70° or so a view needs more tiles than 400: allow 640
  there if the time says so (at 80° a view at zoom 4 needs some 540).
- The worker loads the shipped files by the same relative addresses as its tiles; exports and posters (`detailNow`) get the same tiles.

### A4. The coast close in: `terrain-gl.ts` (this area's), `closeCoastOf` in `map-renderer.ts` (shared: one line)

- Close coast (land by the heights) from tile zoom 10 as today, **or where a cell is 155 m high or less** (`dLat · 111,195 ≤ 155`): zoom 9 from about 60°, zoom 8 from 75°. Nothing changes in the middle latitudes.
- In `main()`: a raw cell is land if it is 0.5 m or more, or if the coastline has land there and the cell lies **under −0.75 m, is even, and not under −500 m** (no land lies lower; and half floats lose the
  parity in the deep). The height by the line: `onLand && e < −0.75 && land > 0.0 ? max(e, 0.5) : e − 0.5`, worked out after `land`.
- The program takes 16 pictures at most (12 used). Keep `PROJ`, `INVERT_PLANE` and `TerrainFrame` as they are (Disasters use them).
- What else reads these heights and must still be right: `fineLand` and `landTest` (`map-renderer.ts`), the sea's level moved, floods and fires, sculpting, plans drawn on the ground (`src/ui/plan/ground.ts`).
  Nothing may show or say an odd number as a height by mistake (a depth is a depth to the metre, that is all).

## B. Satellite colours close in: `mapcolour-close.ts`, `mapcolour-tiles.ts`, the worker (Map Studio's files: the Earth's branch alone; planets untouched)

- **The ice parts**: `ice-<x>-<y>.webp`, 26 of the 32 (the others have no ice: a list in the code): the share of ice on 2,048 × 4,096 cells a part, how bare it is on 1,024 × 2,048. They go with a patch as the finer
  woods do (`fine`): loaded with the tiles, cut to the region, to the bands (`patchRows`), handed to the workers (**every buffer listed in `inWorker`**). A cell is twice as wide as it is high.
- **The rule** (`paint` in the sketch): the ground's colour as today **without its snow**; `old` = the snow-line rule as finished (`ss(h, sl − 150 + 160·sun, sl + 170 + 160·sun) · (1 − 0.9·ss(slope, 30, 44))`) `· (1 − iceAlone(lat))`;
  `a = max(iceOn(share, slope), old)`; colour = `mix(ground, iceTone(bare), a)`. The term of D4012 (ice under the snow line from the 4.9 km data) goes: the mapped ice takes its place.
- Slopes take known water (odd) beside a cell as 0 m, else every shore reads as a cliff.
- Ice also on the cells just under the sea by a shore (today's early way out under −20 m is for deeper ones), so that no brown rim shows at an ice cliff.
- **South of 60° S** no woods, no tree line, no meadow: rock and ground are the parts' own open colour, rock `#6f6557`.
- The early way out for flat low land asks the finer share, not the coarse one.
- The far picture and the close one must agree in tone where one goes over into the other (photograph one place at five zooms from 2 to 6).

## C. Natural and Atlas: `cover.ts`, `look.ts`, `terrain-gl.ts` (this area's); `store.ts`, `MapView.tsx`, the exports (shared: few lines)

- **From afar**: `earth-ice-4096.webp` in the cover's place (unused in these looks), laid over the height colours by its alpha (`mix(ramp, ice.rgb, ice.a)`): a property of the cover
  and one new switch in the shader; not `u_coverIce`, which is a planet's frozen sea. Decoded as the covers are (no premultiplying).
- **Close in**: the finer grids' own-colour pictures, made in the same workers by a job for the ice alone: `iceTone(bare)`, alpha `iceOn(share, slope)`; laid over the ramp alike, nested and faded in alike.
- **The Earth of today only**: not the Earth through time (`paleo`), no planet, none of the other palettes. A sculpted cell keeps the ice of its place.
- White on white: Greenland's and Antarctica's relief must still read (the light does it, as in the sketch).
- The globe's "Your map" and the "Prepare" and gallery pictures draw through the same code: look at them.

## D. Credits: `export-driver.ts`, `poster.ts` (shared: few lines)

The records are in `data/datasets.json` already: `earth-coast` wherever the Earth's coast is drawn; `earth-ice`, `pole-heights` with the Earth's terrain; `sea-mends` and `mapterhorn` with its finer heights.

## E. Then look at everything

Both looks of the globe at both poles; Equal Earth and Natural Earth projections; the older **Satellite** and its photographs over the shelves (no sea colour on a shelf); the sea 120 m lower near Bergen and the
Bahamas, 70 m higher; a sculpted hill on Greenland and by a shore; a flood in the Netherlands; countries' colours and names over the shelves; a poster of Antarctica; an exported picture at Scoresby Sund;
an Earth map kept from before (its Antarctica as a country keeps its old outline until it is added again: say so, change nothing). Offline (`tileSource` none): as today. A first visit's time to the
finished picture at five places, before and after: the ordinary ones no slower than a tenth more.

## The order

Each step ends with a commit (`[skip ci]`) and a push to `claude/earth`; the fast checks when it touches code.

1. **Before anything**: build, and photograph what must stay (mark 4) and some 20 edge places in Satellite colours, 8 of them in Natural.
2. A1 with its check and tests. 3. A2. 4. A3 and A4; look at the seas, coasts and islands. 5. B. 6. C. 7. D, preparing ahead. 8. E, speed, the whole `npm test`, type check, build.
9. Sheets for the user in `pictures/` (before | now | the mark or the real Earth), each under 500 KB; the notes and "Where things stand" on `docs/streams/earth.md`; what was built, measured, tried and not kept
   as D2001 in `docs/streams/earth-decisions.md`, under forty lines.

## What not to do

- **Not again** (tried on the reference): fractions of a metre above 0 as low land (breaks Louisiana and Florida); cutting false land that touches true land (steps along the Nile, Bangladesh, Louisiana);
  a shore's fade wider than two cells (halos round islands); reading the pole files evenly between four cells (facets); keeping the finer zoom's sea floor by islands (squares).
- No made-up texture, no invented shape (D194). No new law of the colours for the ordinary lands: they are finished.
- Holland's, Venice's and the Nile's blue specks come from heights under half a metre in today's tiles: known, not this task.
- No pull request, no build on Windows or Mac, no long suites.
