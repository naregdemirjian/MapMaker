# City maps: the design (D383, 10 December 2026)

A design, not built. Concept pictures: `docs/research/city-maps/` (drawn from one invented metropolis, Halvern,
24 × 15 km, generated for the pictures by the scripts there; they are not the app).

## In short

- **A city is a flat map with the city tools** (plan D380; its steps 1 and 2 are built, D381, D382): the same Map
  Studio page, layers, looks and Send to…, plus tools made for **modern and future cities at the size of a real
  metropolis** (aim: up to 50 × 50 km and about 2 million buildings; New York has about 1.1 million).
- **Steer, don't place.** You paint a plan (how dense, how old, which street pattern, how tall, what kind); the app
  makes the city in nine levels: ground and water, plan, main roads, districts, streets, blocks and lots,
  buildings, places, names. You can change any level by hand; the levels after it are made again around what you
  locked or drew.
- **Redo an area, try another.** Draw round any area, choose a kind, and the app makes it again, as often as you
  like; main roads, rail, locked things and hand-made things stay. The same seed always gives the same city.
- **Modern first, the future as a kit**: motorways and junctions, rail and metro, airports and ports, towers,
  estates, post-war towns, suburbs with closes, big stores and car parks; then new land, sea walls, rising seas,
  maglev, floating quarters, supertall towers, megablocks, drones.
- **Time is built in**: everything has a year built and a year gone, so the timeline shows the city growing,
  changing and being rebuilt.
- **Real sizes**: streets, blocks and buildings in metres, checked against real cities.
- **Works with everything**: the flat maps' Photoshop, Illustrator, Inkscape and After Effects, plus 3D (Blender,
  Houdini, Unreal, Unity) and map software (QGIS), with every building's floors, height and years.
- **Five steps, about eleven sessions, after the flat maps' five** (being built now): the city steps take over their
  ground, roads, buildings, names, looks and Send to…, so nothing is built twice. A working city maker after three
  steps, about seven sessions.
- **Nothing else gets slower**: the user's condition for city maps (D38, D44).

## What the user asked (10 December 2026)

> "Design a system for making massive city maps, because what I'm going to be working is not medieval, it is modern
> and sometimes in the future. And a few tools to actually make it work with procedural generation and also manual
> tools and stuff like that. Don't work on it, I just need you to design this perfect system."

## The rules this design keeps

1. **Steer, don't place**: broad wishes from the user, the slow detail from the app.
2. **Everything made is an ordinary map thing**: a road, a block, a building can be selected, changed, moved, deleted.
3. **Your work is never overwritten**: what you lock or draw stays when anything around it is made again.
4. **Same seed, same city; a kept city never changes by itself** (everything made is stored, not only the recipe).
5. **Real sizes and real proportions**, and a check against real cities.
6. **One city, every scale**: the whole metropolis in one map, detail appearing as you zoom in.
7. **Time in everything**: a year built and a year gone on every thing.
8. **Open**: the same layer names in every program it goes to.
9. **Nothing else gets slower** (the user's condition for city maps, D38, D44): the city's tools and data load only on
   a city map, and making runs in the background.

## The workspace

Picture `1-city-workspace`. A city map opens on its Map Studio page (as every flat map, D380) with the city's build
bar: Ground and water, Plan, Main roads, Districts, Streets, Lots, Buildings, Places, Names, Sheet. The picture shows
the Districts level: the old rail yards by Central Station lassoed into a new district, "Station Yards"; its
properties (kind, pattern, heights, ground floors, parking); three versions to choose from; its years (yards until
2031, built 2031 to 2046); a check. The layers show the city's real counts (155,347 buildings, 2,203 km of roads,
7,194 blocks in the concept city). The timeline at the bottom stands at 2050.

## How a city is made: nine levels

Picture `2-how-a-city-is-made`.

| Level | The app makes | You can |
|---|---|---|
| 1 Ground and water | from the flat map: hills, coast, rivers, lakes | sculpt, bring in a height picture |
| 2 Plan | nothing: it is yours | paint density, age, street pattern, height limit, kind |
| 3 Main roads | motorways, main roads, rail and metro between centres, round hills, over water, with junctions | draw, move, change class, lock |
| 4 Districts | areas of one kind from the plan, split by the main roads | lasso, split, merge, change kind |
| 5 Streets | streets in the chosen pattern, joined to the main roads | draw, delete, redo an area |
| 6 Blocks and lots | blocks between streets; lots facing a street | split and merge lots |
| 7 Buildings | buildings on lots by kind, period and height paint (floors, use, years) | draw, change floors and use, lock |
| 8 Places | airport, port, stations, stadium, campus, parks, car parks | stamp, move, change |
| 9 Names | streets, districts, places, water; kept out of each other's way | rename, move, lock |

A change at one level makes the levels after it again in that area only, keeping what is locked or drawn by hand.

## The tools

Picture `4-tools`.

**Making (the app works, you steer)**
- **Paint the plan**: five paints (density, age, street pattern, height limit, kind), soft brushes read as wishes.
- **Street patterns**: brushes with real sizes: long blocks like Manhattan's (about 80 × 270 m), square ones like
  Barcelona's (about 113 m), radial, curving with closes, sheds, towers in a park; mixed where they meet.
- **Make the city / make this level**: the whole city, or one level again.
- **Redo an area, try another**: lasso, choose a kind, see versions (each kept by its number, so any can come back).
- **Grow it over time**: from one year to another by the rules of each period (old grid by the harbour, rail
  suburbs, post-war estates and motorways, towers, renewal).
- **Change a district**: a new kind, height limit or year; the district is rebuilt in its own time.

**By hand (exact things)**
- **Road pen**: classes (motorway to lane), lanes and width; snaps to roads and makes the junction; bridges and
  tunnels by itself; raised or sunk roads; the streets around are made again to meet it.
- **Junction stamps**: cloverleaf, roundabout, diamond, stack.
- **Place stamps**: airport, port, station, stadium, campus, hospital, mall, power station; your own places as stamps.
- **Building pen**: outline (squared to the street), floors or height, use, roof, year built and gone.
- **Height brush**, **lot tool** (split, merge), **district lasso**, **names**, **lock**, **eraser**.

**Checks**
- **Check the city**: blocks, streets and junctions against real sizes; dead ends; streets that end at a rail line
  or river; steep streets; buildings the sea reaches in a chosen year; each with Show and a suggested fix.

## Every scale, and how big

Picture `3-every-scale`. The same data at 24 km, 6 km, 1.5 km and 640 m. Far out, streets are drawn as a fine texture
and buildings as grain; close in, every building with its shadow, trees, car parks, lanes. **Massive**: the aim is
up to 50 × 50 km and about 2 million buildings in one map. The concept city (24 × 15 km, 155,347 buildings) was made
in about 7 seconds in a browser here, on one thread; drawing one view took about a second in a plain canvas. A
real-size city is about ten times more: so it is made in the background, area by area, and drawn in tiles (see
Not known yet).

## Looks

Picture `5-looks`. Every thing has a kind; a look says how each kind is drawn. Nine to start: Atlas, Clean web,
Heights, Planning, Figure-ground, Transit (metro lines), Night, Neon future, Blueprint. Own looks by changing any
colour, width or font; the flat maps' looks (Topographic and the others) work on cities too.

## Time and the future

Pictures `6-through-time` and `7-future-kit`. The concept city in 1920 (24,294 buildings), 1970 (138,203), 2026
(155,347) and 2080 (154,848: towers replace some older buildings). **The future kit** is made of ordinary map
things with years, made by the same tools: new land and islands; sea walls and flood gates; rising seas (marsh,
flooded streets, new shores, by year and by how much); maglev and fast rail; floating quarters; supertall towers
(300 to 800 m) and skybridges; megablocks; car-free streets; air-taxi and drone ports; vertical farms and energy;
levels under ground; your own parts. The concept draws the first six (without skybridges).

## Works with everything

Picture `8-works-with-everything`.

| Program | What it gets | How |
|---|---|---|
| Photoshop, Affinity, Krita | one layer per kind, any size | PSD from the flat maps' Send to… (their step 3) |
| Illustrator, Inkscape, Figma | lines stay lines, names stay text | layered SVG (the same) |
| After Effects (Premiere, Resolve as pictures) | passes by kind; paths to draw on; buildings by year | the flat maps' script and passes |
| Blender, Houdini, Unreal, Unity | buildings raised to their height, roads, ground | glTF; OSM files for their city importers |
| QGIS, ArcGIS | roads, blocks, lots, buildings with kind, floors, height, years | GeoPackage in metres |
| Web maps, games | the same kinds and names | GeoJSON and map tiles; Tiled (later) |

Read about, not tried: Blender's Blosm add-on imports OSM buildings (its free version without textures);
Houdini's SideFX Labs has OSM Import and OSM Buildings nodes; Unreal's old Street Map plugin is not kept up (paid
plugins exist for Unreal 5), so glTF is the safe way in. Buildings without a height in OSM are commonly raised by
their floors (about 3 m a floor).

## With the rest of Map Maker

- **History**: districts and owners (D380's words on flat maps); a district can change hands.
- **The timeline**: built and gone years on everything; growth over time.
- **Disasters** (D361): a flood uses the ground's heights; a fire or a quake removes buildings at a year.
- **Story line** (D377): events placed at streets and buildings.
- **Posters** (D354): the city as a picture of any size; **maps inside maps**: the city pinned to its region and planet.

## Under the hood (for the developer)

- **On the flat maps' store** (built in D381: things in plan metres in `flat_thing`, heights in tiles in `flat_tile`;
  road classes from main road to path, and rail). Added: an index by 1 km tile; a **road network** (shared junctions;
  class, with motorway and metro added; lanes, width, bridge or tunnel, level, years), **areas**
  (districts, blocks, lots: kind, years), **buildings** (footprint, floors, height, roof, use, years built and gone),
  **places**, **names**; the **plan's paints** as rasters (about 25 m). Each thing records whether the app or the user
  made it, the recipe and seed that made it, and a lock.
- **Recipes by level**, seeded: main roads by least effort over the ground between centres; streets traced along
  direction fields (grids, radials, along coasts, rivers and slopes) blended by the pattern paint (the method of
  Chen and others, 2008; the concept does this); blocks as the faces of the road network; lots by splitting blocks
  along their streets (Vanegas and others, 2012); buildings by kind, period and height paint (frontage, setbacks,
  courtyards, towers on podiums); growth by period (Weber and others, 2009).
- **Redo keeps your work**: what is locked or hand-made becomes a fixed part the recipes work round (the idea of
  Lipp and others, 2011, whose edits survive remaking).
- **Big**: 1 km tiles; making in background workers (WebAssembly if needed, as for the planets, D345); detail by
  zoom; WebGL for the buildings if the canvas is too slow (measure first); storage by tile.
- **Kept cities never change**: everything made is stored (not only the recipe); the recipe is stored too, so any
  part can be made again; generator versions as for the planets (D269).
- **Exports**: the flat maps' writers; glTF (buildings extruded, one mesh per tile and kind); OSM XML (ways with
  highway, building, building:levels, height, start and end dates); GeoPackage written with the app's SQLite.

## Not known yet (to measure before building)

- Drawing 2 million buildings smoothly at the user's map size (pass: 30 frames a second when panning, on the user's
  computer). The flat maps drag at 60 frames a second with 30,000 buildings (D381, measured without a graphics card);
  the concept draws a whole view in about a second in a plain canvas: WebGL is likely needed.
- Making a 50 × 50 km city: the concept made 24 × 15 km in about 7 seconds on one thread; ten times more is a guess
  of one to two minutes, in the background.
- The size of a saved city: a guess of 100 to 200 MB for 2 million buildings; to measure.
- How the streets look across many seeds and grounds: the concept was tuned on one city in one day.
- Whether Blender, Houdini and Unreal read our OSM and glTF as expected (read about, not tried).
- Street names that sound like one place (word lists by language and period).

## The steps

Picture `9-the-steps`. The city steps come after the flat maps' five steps (D380), which are being built now at the
user's wish (10 December: all five without stopping; steps 1 and 2 done, D381 and D382). They take over the flat
maps' ground, roads, buildings, names, looks and Send to…, so nothing is built twice. Each step: tests, a decision
entry, the docs, one look in the test browser at the user's map size; kept maps and planets unchanged.

| # | Step | After it, the user can | Sessions |
|---|---|---|---|
| C1 | City-size, the plan, main roads | a flat map of 50 × 50 km with 2 million buildings, measured first (tiles, making in the background, WebGL if needed); switch on the city tools; paint the plan; make motorways, main roads, rail with junctions; the road pen's new classes; lock; same seed, same city; years on everything | about 3 |
| C2 | Districts and streets | districts from the plan; street patterns; blocks; redo an area, try another, keeping what is locked or drawn | about 2 |
| C3 | Lots, buildings, places | lots; buildings with floors, use and years; stamps; the building pen; check the city | about 2 |
| C4 | Names, looks, 3D and GIS | street and district names; the nine looks; glTF, OSM and GeoPackage | about 2 |
| C5 | Time and the future | grow over time; the future kit | about 2 |

About eleven sessions after the flat maps. The shortest way to a city you can make, change and lock: C1 to C3, about
seven. (First written the same day as ten steps woven into the flat maps', about seventeen sessions in all, with the
flat map made city-size in its step 1; changed when flat-map steps 1 and 2 were found built, measured at 30,000
buildings, so the city-size work moved to C1.)

**Not planned unless asked**: starting from a real city's streets (D354 took ready-made places out; OSM's licence
asks for credit, and share-alike for its data); traffic, people or a city simulation; interiors; textured 3D.

## Choices for the user (recommendations first)

1. **Where cities are made**: a flat map with the city tools switched on (recommended: one place to learn, the same
   layers and exports); or a sixth studio.
2. **How big**: build for 50 × 50 km and 2 million buildings in the first city step (recommended: the store and the
   drawing are made city-size once, before the city tools fill them); or start at 10 × 10 km and grow later.
3. **3D first**: Blender first (recommended if the film needs 3D shots: glTF and OSM); or map software first.

(The order is settled: the city steps follow the flat maps' five, which the user asked to be built without
stopping.)

## Learned from others (read, not tried)

- Parish and Müller 2001, *Procedural Modeling of Cities*: roads grown by rules over a map of density; became
  CityEngine (Esri), whose rule-made buildings and street patterns are the industry's reference.
- Chen, Esch, Wonka, Müller, Zhang 2008, *Interactive Procedural Street Modeling*: streets traced along direction
  fields the user edits; the concept's streets follow this idea.
- Weber, Müller, Wonka, Gross 2009, *Interactive Geometric Simulation of 4D Cities* (Computer Graphics Forum 28(2)):
  a city growing over time, streets, lots and buildings.
- Lipp, Scherzer, Wonka, Wimmer 2011, *Interactive Modeling of City Layouts using Layers of Procedural Content*
  (Computer Graphics Forum 30(2)): edits kept when the city is made again.
- Vanegas and others 2012, *Procedural Generation of Parcels in Urban Modeling* (Computer Graphics Forum 31(2)): lots
  along streets.
- ProbableTrain's map generator (streets along direction fields, in TypeScript): licensed GPL-3.0, so ideas only,
  no code taken. Watabou's town generator: a whole town from a seed, then edited (medieval; the idea only).
- City-building games: the road pen with snapping and junctions made for you, and painting zones.
- Sizes: Manhattan's blocks about 80 × 274 m, Barcelona's about 113 m, Portland's about 61 m (commonly cited);
  New York City: about 1.1 million buildings (its Department of Buildings).
