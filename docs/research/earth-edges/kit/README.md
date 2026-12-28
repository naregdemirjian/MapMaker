# The edge lands' data: how it is made

What the app ships for the Earth's far north and south and its small islands (D2000), from public sources, nothing invented. Everything
runs in a scratch folder (`$S` below), some 20 GB of it, one step at a time (a step takes up to 6 GB of memory), about an hour in all
with the downloads (Map Studio's layer 1 is another). Python 3 with numpy, scipy, Pillow, shapely, rasterio, pyproj and pyshp; Node for
the two `.mts`/`.ts` steps.

## The sources

| What | Source | Licence | Used for |
|---|---|---|---|
| Antarctica's coast and ice shelves | [SCAR Antarctic Digital Database, medium-resolution coastline polygons 7.13](https://data.bas.ac.uk/items/96ffb7ba-69a9-4ec3-aede-07e746f1555a/) (12 November 2026, doi 10.5285/96ffb7ba-69a9-4ec3-aede-07e746f1555a) | CC BY 4.0 | the outline; what is land, shelf, sea |
| Antarctica's bare rock | [SCAR ADD, rock outcrop from Landsat 8, 7.3](https://data.bas.ac.uk/items/178ec50d-1ffb-42a4-a4a3-1145419da2bb/) | CC BY 4.0 | where the ice sheet is bare rock |
| Antarctica's blue ice, the rock's tone | [Landsat Image Mosaic of Antarctica](https://lima.usgs.gov/) (USGS, British Antarctic Survey, NASA) | public domain | the ice's tone |
| Greenland's ice | [PROMICE-2022 ice mask, version 3](https://doi.org/10.22008/FK2/O8CLRE) (GEUS) | CC BY 4.0 | the ice sheet, its rocks left out |
| All other glaciers | [Randolph Glacier Inventory 7.0](https://ihp-wins.unesco.org/en/dataset/randolph-glacier-inventory-rgi-7-0-glacier-product) (doi 10.5067/f6jmovy5navz) | CC BY | glaciers and ice caps, all over the Earth |
| The ice's surface and the sea floor, both poles | [GEBCO_2026](https://www.gebco.net/data-products/gridded-bathymetry-data) (doi 10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa) | public domain, to be named | the heights from afar, the sea floor; the sea floor by all other coasts where the app's tiles lack it |
| The last degrees at the South Pole | [Reference Elevation Model of Antarctica, mosaic 2.0](https://www.pgc.umn.edu/data/rema/) at 500 m (doi 10.7910/DVN/EBW8UC; its holes filled by its makers from Copernicus GLO-30) | CC BY 4.0 | heights beyond 85.05 S |
| Coasts and islands by their true outline; the fine heights close in (streamed by the app) | [Mapterhorn](https://mapterhorn.com/) (terrain tiles joined from [open national surveys, Copernicus GLO-30 and others](https://mapterhorn.com/attribution)) | open, each source named by its makers | the coast north of 60 N and south of 40 S, every island under 3,000 km² between, and coasts whose fjords, lagoons or gulfs the app's older tiles fill with land |
| Alaska's border | [U.S. Census Bureau, states 1:500,000, 2024](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_500k.zip) | public domain | where to look for the wall between two countries' heights |
| The rest of the coast | [Natural Earth 5.1.2](https://www.naturalearthdata.com/) | public domain | all other coasts, lakes, borders |
| The Arctic's summer ground | [NASA MODIS (Terra), Worldview Snapshots](https://worldview.earthdata.nasa.gov/), 66 days | public domain | the bare ground's tone |

Looked at and not used: the ready-made blue-ice map of Antarctica (Zenodo 10539933: it states no licence); the raster Circumpolar Arctic
Vegetation Map (not for commercial use); OpenStreetMap's coastline (its licence asks that what is made from it be shared alike).

## The order

`K=docs/research/earth-edges/kit`, `M=docs/research/map-studio/satellite-colours/kit` (Map Studio's own kit for the satellite colours).

| Step | Command | Makes | Time |
|---|---|---|---|
| Downloads | `sh $K/fetch.sh $S/src` | the vector sources, the mosaic, REMA (2 GB) | 5 min |
| Outlines as pictures | `python3 -I $K/polar_masks.py $S/src $S/work` | `south.u8`, `rock.u8`, `green.u8` | 1 min |
| Glaciers | `python3 -I $K/world_ice.py $S/src $S/work` | `rgi65.u8` | 3 min |
| Heights of both caps | `python3 -I $K/gebco.py $S/work` | `gebco-n.i16`, `gebco-s.i16`, `gebco-sub.i16` (3 GB) | 3 min |
| On even cells | `python3 -I $K/poles.py $S/work` | `pole-{n,s}-{land,sea}.i16` | 3 min |
| The pole itself | `python3 -I $K/inner.py $S/src/rema/x/rema_mosaic_500m_v2.0_filled_cop30_dem.tif $S/work` | `pole-s-inner.i16` | 10 s |
| Blue ice | `python3 -I $K/blue.py <the mosaic's .tif> $S/work` | `blue.u8` | 1 min |
| The sea floor of the middle | `python3 -I $K/gebco.py $S/mid middle` | `gebco-mid.i16` (5 GB) | 4 min |
| Antarctica's outline | `python3 -I $K/coast.py $S/src $S/out/antarctica` | `antarctica-{110m,50m,10m}.json` | 1 min |
| Fine heights for the coasts | `python3 $K/fetch_heights.py $S/tiles 7 0 37`, then `8 156 181`, then `6 18 40` | some 5,000 tiles, 440 MB | 3 min |
| Natural Earth as it comes | a folder `$P` with the committed files' forerunners in `$P/data/natural-earth/` (written by `scripts/fetch-natural-earth.mjs`, or from git before D2000): the steps below refuse files that hold the new coast already | | |
| The far coasts | `python3 -I $K/shores.py trace $S/tiles $P $S/shore north $S/work/gebco-n.i16 $S/work/rgi65.u8`, then `… south $S/mid/gebco-mid.i16 $S/work/rgi65.u8` (up to 8 GB) | `shore-{north,south}.pkl`; `fjords-{north,south}.json`: the fjords it leaves open that Natural Earth lacks | 4 min |
| Islands Natural Earth lacks | `python3 -I $K/missing.py $S/tiles $P $S/shore` | `missing.json` | 1 min |
| The islands | `python3 -I $K/isles.py list $P $S/shore`; `python3 $K/fetch_heights.py $S/tiles list $S/shore/isles-tiles.txt`; `python3 -I $K/isles.py check $S/tiles $P $S/shore` | `isles-checked.pkl` | 7 min |
| The coast put together | `python3 -I $K/compose.py $P $S/shore $S/out/antarctica`, then the three files into the repository | **`data/natural-earth/ne-{110m,50m,10m}.json`** | 20 s |
| Land it still lacks | `python3 -I $K/bodies.py seeds $S/mid/mh7 . $P $S/shore`; `python3 $K/fetch_heights.py $S/tiles9 list $S/shore/bodies-tiles.txt`; `python3 -I $K/bodies.py shape $S/tiles9 . $S/mid/gebco-mid.i16 $S/shore` (after the rows "The sea floor of the middle" and "The app's tiles by the coasts"); then the row above once more, on Natural Earth's files again: it takes `bodies.pkl` in | `bodies.pkl` | 15 min |
| What that still lacks | `python3 -I $K/bodies.py lacks $S/tiles9 . $S/mid/gebco-mid.i16 $S/shore` on the coast so put together (it names the tiles it wants the first time: `fetch_heights.py $S/tiles9 list $S/shore/lacks-tiles.txt`, and again); then the coast put together a last time, from Natural Earth's files | `bodies.pkl`, 830 islands more: closed in themselves in the heights, though Natural Earth's shore half touches them | 2 min |
| Ice close in | `python3 -I $K/ice_tiles.py $S/work $S/out/ice .` | **`mapcolour/ice-<x>-<y>.webp`** | 3 min |
| Ice from afar | `python3 -I $K/ice_far.py $S/work . $S/out/earth-ice-4096.webp` | **`earth-ice-4096.webp`** | 10 s |
| The country Antarctica | `python3 -I $K/country.py . $S/out/antarctica` | **`countries-50m.json`**, **`regions-10m.json`** (its outline only) | 5 s |
| The heights from afar | `python3 -I $K/far_heights.py $S/work <the grid as int16> $S/work/earth-4096-new.i16` (the grid by Map Studio's `heights.mts`) | the 10 km grid's two ends | 1 min |
| The app's tiles by the coasts | `python3 -I $K/sea_tiles.py . $S/mid` | `z7/`, `z8/`, `mh7/`, `z8.json` (1 GB) | 2 min |
| False land in the tiles' finer zooms only | `python3 -I $K/finer.py . $S/mid` | `finer.json` | 13 min |
| The wall between two surveys along Alaska's border | `python3 -I $K/alaska.py <the zip> $S/mid` | `seam.json` (107 pieces, 437 km) | 1 min |
| Where the tiles' sea is wrong, which tiles take Mapterhorn's land | `python3 -I $K/sea_mends.py . $S/mid $S/mid/sea-mends.i16` (alone: 5 GB) | `sea-mends.i16`, `.npz` | 4 min |
| The few false flats from afar | `python3 -I $K/far_seas.py $S/work/earth-4096-new.i16 $S/mid/sea-mends.i16.npz $S/work/earth-4096-last.i16` | the 10 km grid but for the next step | 10 s |
| The sea floor by the North Pole | `python3 -I $K/pole_rows.py $S/work/earth-4096-last.i16 $S/work/earth-4096-smooth.i16` | the 10 km grid but for the next step | 5 s |
| GEBCO's false holes in shallow seas | `python3 -I $K/pits.py $S/mid/gebco-mid.i16 $S/work/gebco-n.i16 $S/mid/sea-mends.i16.npz <the heights before D2000> $S/work/earth-4096-smooth.i16 $S/work/pole-n-sea.i16 <folder>` (`sea_mends.py` leaves the same ones out by itself) | the 10 km grid and the far north's sea as shipped | 3 min |
| As the app's files | `node $K/mmt1.mts <in.i16> <w> <h> <step> <out.bin>` | **`earth-4096.bin`** (4096 2048 1), **`pole-s-land.bin`** (2800 2800 1), **`pole-n-sea.bin`**, **`pole-s-sea.bin`** (2800 2800 2), **`pole-s-inner.bin`** (2500 2500 1), **`sea-mends.bin`** (2000, the height `sea_mends.py` names, 1) | 1 min |
| The globe's water | `docs/research/globe/land-rings.ts`, then `docs/research/globe/pack.py` (the Globe area's own steps) | **`data/globe/earth-water-4k.png`** (changes south of 60° S only) | 10 s |
| Summer days | `sh $K/fetch-arctic-days.sh $S/src/modis` | 66 pictures | 6 min |
| Map Studio's layer 1 | its kit's `step1-fetch.sh`, `step1_layer1.py`, `year_green.py`, `build_world_layer1.py` (see its README) | `$S/l1kit/l1/world8192` | 1 hour |
| The Arctic's ground | `python3 -I $K/arctic_ground.py $S/src/modis $S/l1kit $S/work` | `arctic-ground.rgb`, `.u8` | 1 min |
| Layer 1 with both ends mended | `python3 -I $K/edges_layer1.py $S/l1kit $S/work $S/l1new` | `$S/l1new` | 1 min |
| The colours | `scripts/build-mapcolour-earth.ts` on it, then `$M/pack_tiles.py`, `$M/to_webp.py` | **`mapcolour/<x>-<y>.webp`** (rows 0 and 3 only change), **`earth-mapcolour-8192.webp`** | 3 min |

**Bold**: shipped, in `data/terrain/` where no folder is named. After a change of the far picture raise `EARTH_MAPCOLOUR_KEY` (`src/terrain/cover.ts`).

## How the shipped files are laid

- **`pole-n-sea.bin`, `pole-s-sea.bin`, `pole-s-land.bin`** (the north's land close in is Mapterhorn's: no `pole-n-land` is shipped): 2,800 × 2,800, azimuthal stereographic (some 2.5 km a cell). A place of longitude `l` and
  latitude `b`, seen from its pole, lies at column `(1 + r sin l) N / 2`, row `(1 − r cos l) N / 2`, `r = tan((90° − |b|) / 2) / tan(31° / 2)`
  (so down to 59°). `land`: the mean height of the land in the cell (the ice's surface, the floating shelves too), spread a little
  over the coast, 0 far from land. `sea`: the mean depth of the sea floor, carried on smoothly under the land.
- **`pole-s-inner.bin`**: 2,500 × 2,500 (500 m), the same but with `tan(5.6° / 2)`: from 84.4° S to the pole. All of it is land or shelf.
- **`sea-mends.bin`**: 2,000 wide, whole metres. Its first numbers, read along the rows: `n mod 32768`, `n div 32768`, `t`, `r`; then `n` pairs (column, row): the
  blocks of ten by ten cells of one minute of arc that are kept, counted in blocks from 180° W and 90° N; then `t` pairs (x, y): the tiles of zoom 8 whose
  land comes from Mapterhorn (small islands; 924 where the old tiles have a bay, a fjord or a lagoon of 3 km² and more filled with land; 146 where they have false land in
  their finer zooms only, and 22 more looked at one by one; five where the old land is broken; the app adds all south of 39.9° S by itself); then a number and as many pairs more: the tiles of zoom 8 by dry basins (the Dead Sea, Qattara, the Caspian's
  shores: their depths are land, no sea floor), and again a number and as many pairs: those of them that no sea comes near, where all that lies at 0 m is ground too; then the
  number of islands Mapterhorn has a hole for (Visokoi), and for each its first column from 180° W and row from 90° N in cells of a quarter of a minute (whole degrees, then
  what is over), how many across and down, and its heights by GEBCO, the sea round it too; then the number of tiles of zoom 8 where
  water stands over the sea in Mapterhorn itself amid low land (14: the Saint Lawrence's mouth at 3 m, the Columbia's), and for each x, y and a bit for each whole metre at which level ground is water; then the number of
  narrow strips that are gone straight over (the wall along Alaska's border), nine numbers each: both ends (degrees from 180° W, what is over in ten-thousandths, degrees from 90° N,
  what is over) and how far to either side, in metres; and last the number of places where a survey has its sea too high (43: see below), nine numbers each: west, north, east, south,
  laid like the strips' ends, and how many metres: land is only what lies higher. From row `r` on `⌈n / 200⌉ × 10` rows of the blocks' depths, 200 blocks to a row of blocks; then as many
  rows of their weights: 0 (as the tile has it) to 15 (all from here), and 16 more where there is no land, whatever the tile says.
- **`mapcolour/ice-<x>-<y>.webp`** (45° × 45°, `x` from 180° W, `y` from the north; none where there is no ice): grey, 2,048 wide: 4,096 rows of
  the ice's share of the land (0 to 255); under them, 1,024 × 2,048 at the left, how bare the ice is (0 snow, about 100 a glacier's bare grey
  ice, 255 blue ice). Both carried on some 12 km over the sea. How they are read and drawn: `src/terrain/ice.ts`.
- **`earth-ice-4096.webp`**: laid like the far heights: the ice's tone, its share in the alpha.
- **`data/natural-earth/ne-<scale>.json`**: Natural Earth's file as before (format `mapmaker-basemap-1`) with other land and coast, and a line `coast`
  that says so. At all three scales Antarctica is the ADD's, with its ice shelves, cut at the 180th meridian and closed along the pole. At
  1:10m also: north of 60° N and south of 40° S the coast as the fine heights have it (land: higher than half a metre; water more than 4 km
  inside Natural Earth's land is a lake or river, not sea, unless GEBCO has it deep or ice reaches it: north Greenland's fjords, the bays of its
  glaciers drawn back since Natural Earth was made, San Rafael; `fjords()` in `shores.py`, D2002); between them 4,031 islands by their true outline (Natural Earth has them 0.2 to 2 km
  to the side; 1,013 stay as they were: no land there in the heights, or low land that lies under half a metre), and 2,486 real islands of a
  square kilometre and more that Natural Earth lacks; and (`bodies.py`) 3,720 more, close by shores, and 601 pieces of land that reach more than 1.2 km beyond Natural
  Earth's shore, with the strait beside them. Where the two coasts meet, the true one goes on to where they next cross. The coastline
  of the 1:10m file is not written: it is the land's own edge (`edgesOf`, `src/render-engine/basemap.ts`).

## Surveys whose sea stands too high (`SEAS` in `shores.py`, D2002)

Some national surveys joined in Mapterhorn have their sea not at 0 m but level at 1 or 2 m (4 at most), in rectangular sheets kilometres wide, here and there with waves on it: round all the
Canaries, the San Juan Islands, Haida Gwaii, Lewis, Oléron, the Solent, by Santa Barbara. Taken as land they stand round the islands as boxes. `SEAS` names 43 such places (west, south, east, north, metres): there land is only what lies
higher, or is shut in by such land (a marsh behind its dykes). One list for all: the coast's steps (`shores.py`, `isles.py`, `bodies.py`), the sea's (`sea_mends.py`, which hands it on to the
app in `sea-mends.bin`) and the reference. (Four of them hold the false hills, 4 to 7 m high, that stand in the Saint Lawrence off Kamouraska.) Boxes are for steep coasts; amid low land only level ground at the height named is water (`PLATES`, beside them). **After a new download of the
tiles look for such sheets again**, with `python3 -I $K/false_seas.py search . <folder> $S/mid/gebco-mid.i16 $S/work/gebco-n.i16 <out.json>` (all of the Earth 30 minutes; most of what it finds is
true: skerries, tidal flats), then the largest with `… look . <folder> <out.jpg> <columns> <lon,lat,half> …`: both sources beside each other, each metre in its own colour, the app's shore on them. At zoom
10 or finer: zoom 8 says whole pairs of metres. Such a sheet also makes islands one with their neighbours, and then they are not found as lost: `bodies.py` looks again in all these places (`glued`; Blakely in the San Juans, 17 km²).

## Close in: the reference for the app's tiles

`python3 -I $K/compose_tiles.py . <a folder for tiles> $K/views.json <folder> <place> ...` puts the close-in heights together tile by tile by the rules the app
follows (`src/terrain/edge-tiles.ts`; `PLAN.md`), and draws each place twice: today's tiles, the new ones (`SCALE=1`: as large as the app draws it). It says how
much land each place has before and after: on ordinary coasts (`coasts.json`: Croatia, the Netherlands, Venice, the Nile, Louisiana, Bangladesh ...) the same
to a few cells in a million. `seas.json` holds 14 more places, all at sea.

`python3 -I $K/check_tiles.py . <a folder for tiles>` holds the app's composer (`src/terrain/edge-tiles.ts`, D2001) against that reference, 97 tiles of zooms 6 to 12:
the same to the metre in 99.999 % of their cells, the rest one step of rounding (Antarctica's outline taken by each cell's middle in both; Pillow cuts its corners down to whole cells).

## The real lands to hold it against

`pictures/real-antarctica.jpg` (six places of the Landsat mosaic, 240 m a pixel: snow, bare rock, blue ice), `pictures/real-arctic.jpg` (NASA MODIS, summer).

## The sketch

`python3 -I $K/sketch.py . <a folder for tiles> $K/views.json <place> <out.png>` draws one of the 65 places of `views.json` from the shipped files,
with the app's light: the mark the app's own pictures are held against (`PLAN.md`), and the rules of the ice in a few lines.
