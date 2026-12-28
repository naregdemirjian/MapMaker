# The Earth map and the Earth's terrain (area 2)

Branch `claude/earth` · decisions in `docs/streams/earth-decisions.md`, D2000 to D2999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up. The branch starts from the joined copy at D660.
- 28 December 2026: **the edge lands (D2000): the data done** (coasts, heights, ice, colours of both poles, the date line and the small islands, from the best
  sources): seen already on the plain map, on the globe and from afar in the terrain view. **Close in not yet drawn: next, by the plan** (`docs/research/earth-edges/PLAN.md`), in one
  sub-session, "Earth · the edge lands", on the second model at `max` (named here beforehand: every later view of the Earth stands on it). It works alone on the branch, reports once at its end and
  **does not join**; the area's parent judges its pictures, joins and tells the user.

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

New files of the area are yours too: name them so that it shows. Since D2000: `src/terrain/ice.ts`, `edge-tiles.ts`, `sea-mends.ts`, `docs/research/earth-edges/`.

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

- (Answered by D2000's `sea-mends.bin` and the composer of the plan's part A; the note as it was:) **A plain fault to begin with: close in, the sea breaks off in straight-edged blocks** (found by the disasters, measured by the
  control room, 23 December; `docs/research/control-room/sea-blocks.jpg`: Croatia at 300 km, southern Italy at 230). Cause: the
  finer Terrain Tiles (zooms 9 and up) hold 0 m for the sea wherever their land data covers a square of a degree; those of
  zoom 8 have the depth (off Cilento 0 against −600 m). `sea-tiles.py` beside the picture tries 43 coasts: Split (98 % of the sea
  deeper than 20 m), Oslo and Bergen (zoom 10: all of it), Bangkok 22 %, Cilento 8 %, the others none. The way out is in the
  code already, for the Caspian (`flatWater` in `detailBuilder`, `src/terrain/detail.ts`): where a tile has exactly 0 and the
  heights kept (or zoom 8) lie well under the sea, take theirs. To watch: no step along the shore, no lowland taken for
  sea (the Netherlands), what reads the heights (floods, fires, sculpting).
