# Real city layouts, measured (D388, D389)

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
- Not measured: the lanes and pavements of a street; lots. (Parks, squares, schools, cemeteries, car parks,
  markets and pitches: below, D414; quays, marinas, riversides, boulevards, main streets, stops: D415.)

## Whole cities, old walled towns, skylines (D389)

Three more studies, for the frame of a whole city, the medieval end and the heights of the design.

| File | What it does |
|---|---|
| `cities.py` | 24 cities in six families, each a square of 50 km round its centre (the centre set by hand) |
| `cityfetch.py` | downloads each city's roads, railways, water, airports, industry and parks into `cdata/` (800 MB) |
| `cityload.py`, `citymeasure.py` | read a city into metres; measure it: writes `citynumbers.json` |
| `citydraw.py` | the 24 cities at one scale with their numbers: figure 14 |
| `oldtowns.py` | 15 old walled towns (`fetch`, `measure`, `draw`): `oldtowns.json`, figure 15 (12 of them) |
| `skyline.py` | the heights of Manhattan below Central Park and of central Chicago: `skylines.json`, figure 16 |

    python3 cityfetch.py && python3 citymeasure.py && python3 citydraw.py cdata citynumbers.json ../figures
    python3 oldtowns.py fetch && python3 oldtowns.py measure && python3 oldtowns.py draw data oldtowns.json ../figures
    python3 skyline.py fetch && python3 skyline.py measure && python3 skyline.py draw data skylines.json ../figures

**Measured of a city** (motorways, trunk, primary and secondary roads cut into 50 m pieces, a dual carriageway
counted once): the share of their length on one grid (within 10° of its two directions; 23 % by chance) and the
distance at which the grid repeats; the share running outward and round the centre (a third each by chance); ring
roads (roads going round at one distance over three quarters of the land there); spokes crossing a circle; a main
road every so many metres (twice the land over the road length, 2 to 12 km out); railways out of the city, metro
stops; airports (size, distance, runways put together along their line); industry; the largest park.

**What it shows.** Main roads lie 0.7 to 1.3 km apart in the dense cities and 1.5 to 2.8 km in the planned and thin
ones. A true grid city has 72 to 88 % of its main roads on one grid, repeating every 1.6 km (Chicago, Phoenix: the
mile) or 2.0 km (Toronto). Ring roads lie 4 to 9 km out (the inner) and 10 to 21 km out (the outer), rings of streets
on old walls 2.4 to 5.5 km out. No city is purely one form: even Moscow and Paris have only 39 to 46 % of their main
roads running outward (33 by chance): the form is in a few great roads, the rest is a web between them. The first
airport: 3 to 38 km², 5 to 28 km out, its longest runway 2.2 to 4.3 km. Railways out of the city: 0 to 19.
Old walled towns: 2 to 220 ha inside the wall, the wall 0.6 to 6.3 km round, a gate each 170 to 1,300 m of wall;
inside, 34 to 57 % of the ground built on, streets 3 to 7 m from front to front (the usual 6 to 15), blocks about
60 × 100 m, a third to a half of the crossings four-way, the largest open place 30 × 60 to 96 × 151 m.
Skylines: in Manhattan below Central Park half the buildings are under 18 m and nine in ten under 50 m; the tallest
tenth holds 72 % of the building volume; towers of 150 m stand in a quarter of the 250 m squares, and even there
over half the buildings are under 30 m; 600 m from a 200 m tower nine in ten are under 40 m; the taller a building,
the larger its footprint (168 m² under 30 m, 2,800 m² over 200 m).

**How far to trust it.**

- **Checked on known sizes**: Chicago's and Phoenix's mile grid reads 1,600 to 1,640 m (1,609); Toronto's 2,020 to
  2,060 m (its concessions: 2,012); Moscow's rings 2.4, 5.5 and 16 km out; Paris's 5.1 and 10.5; Beijing's four;
  Rome's 10.4; Washington's 15.2; runways within 1 % (Melbourne 3,638 m for 3,657, Ezeiza 3,298 for 3,300);
  Nördlingen's wall 2.8 km with 5 gates (2.7 and 5), Dubrovnik's 1.85 km with 5 (1.94), Aigues-Mortes's 1.7 km with
  10 (1.64 and 10), Ávila's 2.6 km (2.5), Jerusalem's 3.9 km with 11 (4.0); One World Trade Center 541 m, Willis Tower
  527 m; 291 buildings of 150 m in Manhattan below the park and 134 in central Chicago (about what is listed).
- **Each city and town was checked by its picture.** The families are set by hand. Buenos Aires and Melbourne were
  first picked as grids and are not (46 and 64 %, with spokes): they stand under "several forms at once".
- **Rings are the weakest measure.** Among the many main streets every distance holds a chain of roads that go
  round, so only motorway and trunk rings are named, and rings of streets only close in, unbroken, and where the
  middle is no grid. Two found by the rule are left out by hand as chains of separate roads (London at 6 km,
  Melbourne at 2.5 km); São Paulo's and Milan's rings are real but read only 76 and 79 % whole.
- Airports at the edge of the square are cut: their runways are not given. Industry and parks depend on how
  thoroughly a city is mapped. Gates are counted as mapped: Ávila has nine, the map shows four.
- In the old towns the walking lanes count as streets. Where a block is mapped as one building (Siena, Khiva) the
  buildings a hectare read too low. Pingyao has no buildings mapped; Khiva's wall reads together with an outer one.
- Heights: Manhattan's are mapped for 99 % of the buildings; central Chicago's for 59 %, mostly as floors (3.5 m a
  floor here), so its low buildings are under-counted. A tower mapped in parts takes its tallest part.
- One to four places of each sort: starting numbers for templates, not statistics.

## Sites (D414)

`sites.py` (`fetch`, `measure`): a 3 km square in each of eight cities (Paris, London, Berlin, Vienna,
Barcelona, New York, Buenos Aires, Melbourne), downloaded into `sdata/` (95 MB, not kept here); `sites.json`
holds the summary, the pitches and every site. For each park, cemetery, school, car park, square and
marketplace: its size, the metres of path or aisle inside it, the share built on, its buildings, pitches,
trees. The results are in D414. Tennis courts measure 23.8 × 10.9 m against the true 23.77 × 10.97. Buenos
Aires is thinly mapped; stalls of markets and the ground under trees are not mapped anywhere.

    python3 sites.py fetch && python3 sites.py measure

## Strips (D415)

`strips.py` (`fetch`, `measure`): 57 named streets (28 boulevards, 29 main streets), 41 banks (22 city rivers,
19 old port quays), 15 marinas and the stops of 8 cities, each a small square downloaded into `tdata/` (80 MB,
not kept here); `strips.json` holds every place and a summary.
- A street: every 2 m along it, across to the first building at either side: the width from front to front,
  the fronts' lengths (stretches of one building), the buildings' depths, the roads across the section, a walk
  in its middle third, and the trees between the fronts (how far from the middle, how far apart in their row).
- A bank: every 5 m along the water's edge, inland to the first building (not across water): how far the
  fronts, a road and a walk are from the water; the front buildings' length and depth; the trees between.
- A marina: its piers' lengths, the distance between neighbours side by side, the side piers.
- Stops: tram stops, metro and railway stations (one for all points of a name within 150 m): the distance to
  the nearest other one; platforms' lengths and widths.
The results are in D415. Checks against known widths: Boulevard Haussmann 29.8 m (30), Champs-Élysées 70.4
(70), Unter den Linden 60.8 (60), Park Avenue 42.7 (42.7). Two streets read too wide (Madrid's Gran Vía,
Mariahilfer Straße: squares along them); the middles of 26 and 29 streets carry them.

    python3 strips.py fetch && python3 strips.py measure
