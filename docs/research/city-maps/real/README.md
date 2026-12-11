# Real city layouts, measured (D388)

How real cities are built, measured from the map, so that the templates of the city design
(`docs/CITY_MAPS_PLAN.md`) start from true numbers and can be tested beside the real thing.

**Map data © OpenStreetMap contributors**, Open Database Licence (openstreetmap.org/copyright). Only the scripts, the
numbers and the pictures (with that credit on them) are kept here; the downloaded map data is not (`data/` is
ignored).

## What is here

| File | What it does |
|---|---|
| `samples.py` | the places: 31 neighbourhoods (squares of 600 m to 1.4 km) in ten families, and 14 seafronts |
| `fetch.py` | downloads each square's buildings, streets, water, sand and open ground (an Overpass server) into `data/` |
| `osmload.py` | reads a square into shapes in metres |
| `measure.py` | measures every square: writes `numbers.json` |
| `draw.py` | draws the squares at one scale with their numbers: figures 11, 12 and 13 |
| `numbers.json` | every number, for each place |

Run (Python 3 with numpy, shapely and Pillow; about three minutes of downloads):

    python3 fetch.py && python3 measure.py && python3 draw.py data numbers.json ../figures

## What is measured

Of a neighbourhood: buildings a hectare; the share of ground built on; footprints (the small, the usual, the big, the
biggest: 10th, 50th, 90th percentile and maximum; under 30 m² left out as sheds and garages); the big against the
small; the share of built ground in the largest tenth; how many share a wall; width and depth; the distance from the
street; how many stand square to their street (within 10°); the street space from front to front, by rays to both
sides; blocks (the faces of the street network, so from centre line to centre line); crossings, four-way crossings
and dead ends. Of a seafront, across the shore every 20 m: the sand's width, the first walk, the first road, the
first buildings, and the first row against the rows behind.

## How far to trust it

- **The tool was checked on sizes known from books**: Manhattan's 60 ft streets and 100 ft avenues read 18.6 and
  30.5 m (18.3 and 30.5), its 25 ft lots 7.7 m (7.6), Barcelona's blocks 132 × 136 m from centre to centre (133.3).
- **Each place was checked by its picture.** Nine first picks were dropped because the map there was half empty or
  showed another kind of place (Nezahualcóyotl, Buenos Aires, London's semi-detached streets, Milton Keynes,
  Rocinha, Antony, Almere Haven, Seoul's Jamsil, Rotterdam's Spaanse Polder); six were moved (Kibera, Brasília,
  Stuyvesant Town, Lakewood Center, Havana, Mumbai).
- Two to five places a family (one for sheds): starting numbers for the templates, not statistics.
- Wide avenues are drawn on the map as several lines, so the usual street width reads too wide there: use the narrow
  and the wide end (`front_p10`, `front_p90`) or the commonest (`front_common`).
- Floors are mapped for under a tenth of the buildings in half the places.
- Not measured: quays, marinas, riversides, parks, squares, sports grounds; the lanes, pavements and trees of a
  street; lots.
