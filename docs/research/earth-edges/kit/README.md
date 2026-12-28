# The edge lands' data: how it is made

What the app ships for the Earth's far north and south (D2000), from public sources, nothing invented. Everything runs in a scratch
folder (`$S` below), some 12 GB of it, one step at a time (a step takes up to 6 GB of memory), about 40 minutes in all with the
downloads. Python 3 with numpy, scipy, Pillow, shapely, rasterio, pyproj and pyshp; Node for the two `.mts`/`.ts` steps.

## The sources

| What | Source | Licence | Used for |
|---|---|---|---|
| Antarctica's coast and ice shelves | [SCAR Antarctic Digital Database, medium-resolution coastline polygons 7.13](https://data.bas.ac.uk/items/96ffb7ba-69a9-4ec3-aede-07e746f1555a/) (12 November 2026, doi 10.5285/96ffb7ba-69a9-4ec3-aede-07e746f1555a) | CC BY 4.0 | the outline; what is land, shelf, sea |
| Antarctica's bare rock | [SCAR ADD, rock outcrop from Landsat 8, 7.3](https://data.bas.ac.uk/items/178ec50d-1ffb-42a4-a4a3-1145419da2bb/) | CC BY 4.0 | where the ice sheet is bare rock |
| Antarctica's blue ice, the rock's tone | [Landsat Image Mosaic of Antarctica](https://lima.usgs.gov/) (USGS, British Antarctic Survey, NASA) | public domain | the ice's tone |
| Greenland's ice | [PROMICE-2022 ice mask, version 3](https://doi.org/10.22008/FK2/O8CLRE) (GEUS) | CC BY 4.0 | the ice sheet, its rocks left out |
| All other glaciers | [Randolph Glacier Inventory 7.0](https://ihp-wins.unesco.org/en/dataset/randolph-glacier-inventory-rgi-7-0-glacier-product) (doi 10.5067/f6jmovy5navz) | CC BY | glaciers and ice caps, all over the Earth |
| The ice's surface and the sea floor, both poles | [GEBCO_2026](https://www.gebco.net/data-products/gridded-bathymetry-data) (doi 10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa) | public domain, to be named | the heights from afar, the sea floor |
| The last degrees at the South Pole | [Reference Elevation Model of Antarctica, mosaic 2.0](https://www.pgc.umn.edu/data/rema/) at 500 m (doi 10.7910/DVN/EBW8UC; its holes filled by its makers from Copernicus GLO-30) | CC BY 4.0 | heights beyond 85.05 S |
| The Arctic's summer ground | [NASA MODIS (Terra), Worldview Snapshots](https://worldview.earthdata.nasa.gov/), 66 days | public domain | the bare ground's tone |

Looked at and not used: the ready-made blue-ice map of Antarctica (Zenodo 10539933: it states no licence); the raster Circumpolar Arctic
Vegetation Map (not for commercial use).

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
| Ice close in | `python3 -I $K/ice_tiles.py $S/work $S/out/ice .` | **`mapcolour/ice-<x>-<y>.webp`** | 3 min |
| Ice from afar | `python3 -I $K/ice_far.py $S/work . $S/out/earth-ice-4096.webp` | **`earth-ice-4096.webp`** | 10 s |
| The coast | `python3 -I $K/coast.py $S/src $S/out/polar` | **`antarctica-{110m,50m,10m}.json`** | 1 min |
| The heights from afar | `python3 -I $K/far_heights.py $S/work <the grid as int16> $S/work/earth-4096-new.i16` (the grid by Map Studio's `heights.mts`) | the 10 km grid's two ends | 1 min |
| As the app's files | `node $K/mmt1.mts <in.i16> <w> <h> <step> <out.bin>` | **`earth-4096.bin`** (4096 2048 1), **`pole-n-land.bin`**, **`pole-s-land.bin`** (2800 2800 1), **`pole-n-sea.bin`**, **`pole-s-sea.bin`** (2800 2800 2), **`pole-s-inner.bin`** (2500 2500 1) | 1 min |
| Summer days | `sh $K/fetch-arctic-days.sh $S/src/modis` | 66 pictures | 6 min |
| Map Studio's layer 1 | its kit's `step1-fetch.sh`, `step1_layer1.py`, `year_green.py`, `build_world_layer1.py` (see its README) | `$S/l1kit/l1/world8192` | 1 hour |
| The Arctic's ground | `python3 -I $K/arctic_ground.py $S/src/modis $S/l1kit $S/work` | `arctic-ground.rgb`, `.u8` | 1 min |
| Layer 1 with both ends mended | `python3 -I $K/edges_layer1.py $S/l1kit $S/work $S/l1new` | `$S/l1new` | 1 min |
| The colours | `scripts/build-mapcolour-earth.ts` on it, then `$M/pack_tiles.py`, `$M/to_webp.py` | **`mapcolour/<x>-<y>.webp`** (rows 0 and 3 only change), **`earth-mapcolour-8192.webp`** | 3 min |

**Bold**: shipped in `data/terrain/`. After a change of the far picture raise `EARTH_MAPCOLOUR_KEY` (`src/terrain/cover.ts`).

## How the shipped files are laid

- **`pole-<n|s>-land.bin`, `pole-<n|s>-sea.bin`**: 2,800 × 2,800, azimuthal stereographic (some 2.5 km a cell). A place of longitude `l` and
  latitude `b`, seen from its pole, lies at column `(1 + r sin l) N / 2`, row `(1 − r cos l) N / 2`, `r = tan((90° − |b|) / 2) / tan(31° / 2)`
  (so down to 59°). `land`: the mean height of the land in the cell (the ice's surface, the floating shelves too), spread a little
  over the coast, 0 far from land. `sea`: the mean depth of the sea floor, carried on smoothly under the land.
- **`pole-s-inner.bin`**: 2,500 × 2,500 (500 m), the same but with `tan(5.6° / 2)`: from 84.4° S to the pole. All of it is land or shelf.
- **`mapcolour/ice-<x>-<y>.webp`** (45° × 45°, `x` from 180° W, `y` from the north; none where there is no ice): grey, 2,048 wide: 4,096 rows of
  the ice's share of the land (0 to 255); under them, 1,024 × 2,048 at the left, how bare the ice is (0 snow, about 100 a glacier's bare grey
  ice, 255 blue ice). Both carried on some 12 km over the sea. How they are read and drawn: `src/terrain/ice.ts`.
- **`earth-ice-4096.webp`**: laid like the far heights: the ice's tone, its share in the alpha.
- **`antarctica-<scale>.json`**: as `data/natural-earth/ne-<scale>.json` (format `mapmaker-basemap-1`), layers `land` and `coastline`, only south of 60° S:
  the land with its ice shelves, cut at the 180th meridian and closed along the pole.
