# The Earth map and the Earth's terrain (area 2)

Branch `claude/earth` · decisions in `docs/streams/earth-decisions.md`, D2000 to D2999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up. The branch starts from the joined copy at D660.
- 28 December 2026: **the edge lands done** (D2000 the data, D2001 the drawing close in, D2002 the last faults): Greenland, Antarctica with its shelves, the Arctic, the small islands and the
  date line, from the best public sources, in Satellite, Natural and Atlas, on the plain map, on the globe, in exports; and with them the lost islands and the worst false land of all other coasts. What stayed below
  the mark: the last lines of D2001 and D2002. Nothing is begun or waiting.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "The Earth map, and the Earth terrain map."
- 28 December 2026: "For the earth map. Greenland and Antarctica and all other lands especially on outer edges need to be fixed and made proper. Scour all over the
  internet and try to find the best sources you could find to take reference to build these lands and terrains. And make it consistent with the rest of the finished
  earth terrain map. Choose what effort and model you need for this. Do it all and don't stop unless you need to"

## What is yours

`src/render-engine/basemap.ts`, `terrain-gl.ts`; in `src/terrain/`: `photo*.ts`, `detail*.ts`, `cover.ts`,
`look.ts`, `biomes.ts`, `grid.ts`, `prepared.ts`, `missing.ts`, `paleo.ts`; `src/server/terrain-prepare.ts`;
`src/domain/countries.ts`, `regions.ts`; `data/natural-earth/`, `data/terrain/`, `data/paleo/`; the `scripts/fetch-*`
of the Earth's data; `test/basemap`, `terrain*`, `photo`, `detail*`, `biomes`, `land-mask`, `paleo`, `countries`,
`regions`;
`docs/research/zoom/`.

New files of the area are yours too: name them so that it shows. Since D2000: `src/terrain/ice.ts`, `edge-tiles.ts`, `sea-mends.ts`, `test/edge-*`, `docs/research/earth-edges/`.

## Neighbours

- **Map Studio** shares `src/terrain/` (its part: sculpting, rivers, invented planets) and the terrain's
  drawing (`terrain-gl.ts`, `look.ts`): a change there changes invented planets too.
- **Globe**: shows your pictures on the sphere.
- **Disasters** (area 12) draw over your ground and change nothing of it. They use `PROJ`, `INVERT_PLANE` and
  `TerrainFrame` of `terrain-gl.ts` and read the heights: keep those as they are, or say in your entry what changed.
- **Borders** and **Looks**: countries are drawn over your ground by the shared `map-renderer.ts`.

## Read first

D355 to D360 (the terrain view), D138 (the Earth as photographed), D95 to D101, D358, D548. **The terrain view
matters most to the user**: judge at their map size (1,916 × 1,118), first visit, zooming out, in pictures, beside
the real Earth (`CLAUDE.md`).

## The area's checks

The tests above; a look in the test browser at three zooms.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- **How the edge lands' data is made and laid**: `docs/research/earth-edges/kit/README.md` (an hour from the downloads to the files). The far picture's key (`EARTH_MAPCOLOUR_KEY`) goes up when it changes.
- **The coast is one**: `data/natural-earth/ne-*.json`, for the plain map, the terrain and the globe. The 1:10m coastline is the land's own edge (`edgesOf`, `basemap.ts`). `scripts/fetch-natural-earth.mjs`
  writes Natural Earth's own again: after it the kit's steps from "Natural Earth as it comes" on must follow.

- **The finer heights are put together tile by tile** (`edge-tiles.ts`) by the rules of `docs/research/earth-edges/kit/compose_tiles.py`: change both alike, then `python3 -I docs/research/earth-edges/kit/check_tiles.py
  <this folder> <a scratch folder>` (97 tiles, seconds once they are fetched), and `FIXTURES=<folder>` before it to make the test's tiles again. **Below 0 a height says what it is: odd is water for certain, even is for the coastline to say** (land below the sea, as in
  Holland). Whatever writes heights into a finer grid keeps that.
- **Whose land a tile has** (`trueLand`): Mapterhorn's north of 60.5° N, south of 39.9° S, by the date line, and in the 1,869 tiles of zoom 8 that `data/terrain/sea-mends.bin` names; the old tiles' elsewhere
  (they are no worse inland, and Mapterhorn has whole polders and old lake beds as water). A coast that looks wrong close in: draw both sources beside each other first, coloured by the metre; most often one of them is right.
- **In several surveys the sea stands a metre or more too high**, in rectangular sheets: the table `SEAS` (kit `shores.py`) names the 43 places, for the coast, the sea floor and the app alike. After new
  tiles look for such sheets again (the kit's README says how); a new row means: the coast's steps, `sea_mends.py`, `mmt1.mts`, the counts in `test/edge-tiles.test.ts`.
- **The sea by a shore is lit as level with it** (`calm` in `terrain-gl.ts`): its depth is known to some 500 m only, the shore to a cell. Its colour shows the depth. How near a shore is stands in the
  texture's finest heights, as what they lie above the whole number (`markShores`, `edge-tiles.ts`): read a depth there with `floor`.
- **The mapped ice is one set of rules** (`ice.ts`) for the far picture, the close one (`mapcolour-close.ts`) and, alone, for Natural and Atlas (`earth-ice-4096.webp`, `closeIce`).
  The older Satellite takes it south of 60° S only (`withShelves`, `cover.ts`): its land cover and its photographs have sea where the shelves lie.
- **Before a photograph** wait till "Loading finer heights" is gone and the picture stands still: with three test browsers at once a grid may come late.
- (Answered by D2000 and D2001; the note as it was:) **A plain fault to begin with: close in, the sea breaks off in straight-edged blocks** (found by the disasters, measured by the
  control room, 23 December; `docs/research/control-room/sea-blocks.jpg`: Croatia at 300 km, southern Italy at 230). Cause: the
  finer Terrain Tiles (zooms 9 and up) hold 0 m for the sea wherever their land data covers a square of a degree; those of
  zoom 8 have the depth (off Cilento 0 against −600 m). `sea-tiles.py` beside the picture tries 43 coasts: Split (98 % of the sea
  deeper than 20 m), Oslo and Bergen (zoom 10: all of it), Bangkok 22 %, Cilento 8 %, the others none. The way out is in the
  code already, for the Caspian (`flatWater` in `detailBuilder`, `src/terrain/detail.ts`): where a tile has exactly 0 and the
  heights kept (or zoom 8) lie well under the sea, take theirs. To watch: no step along the shore, no lowland taken for
  sea (the Netherlands), what reads the heights (floods, fires, sculpting).
