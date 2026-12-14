# City maps: concept pictures (D383, redrawn for D387; more for D389), and real cities measured (D388, D389)

Mock-ups of the design in `docs/CITY_MAPS_PLAN.md`, drawn before anything is built. They are not the app: an invented
modern metropolis, Halvern (24 × 15 km: a coast and a bay, hills, two rivers, an old centre, motorways, rail and
metro, an airport and a port; 155,347 buildings standing in 2026, 2,203 km of roads, 7,194 blocks), is generated
from a seed and drawn by the scripts in `concept/`, in a browser canvas. Every building, road and rail line has a
year built and a year gone, so the city can be drawn in any year from 1850 to 2100.

**How to read them (D387: the user invents, the app builds).** The city stands in for what a city's maker made;
every name, kind, recipe, stamp and year in the pictures is an example of the maker's own. The app in the design
brings none of them. (The scripts make the whole city by themselves only so that there is something to draw.)

`figures/`:

0. `0-you-invent-the-app-builds` — the rule in three moves on the old rail yards: a few streets and buildings drawn
   by hand; the app measures them and shows the numbers; the area outlined is filled in the same manner, round a
   locked building. Below: what the app never does.
1. `1-city-workspace` — the city on its Map Studio page, **the building tools in a column on the left** (D389):
   Fill at work on the rail yards (one of the maker's recipes, version 2 of 3, roads, rail and a locked building
   kept), its choices in the panel beside the column, the maker's kinds in the layers with "+ New kind…", the
   maker's own questions under Find; the timeline at 2050.
2. `2-how-a-city-is-made` — you block it out, the app fills it in: ground and water, your recipes painted, the big
   lines, areas, then streets and lots, then buildings. No fixed order.
3. `3-every-scale` — the same data at 24 km, 6 km, 1.5 km and 640 m.
4. `4-tools` — paint where things go, a street pattern of your own (as numbers), a line of any kind, fill an area
   (three versions, a locked building kept), years on everything, save anything as a stamp, draw a building, find
   and change.
5. `5-looks` — nine looks of the same place, one of them the maker's own.
6. `6-through-time` — the whole city in 1920, 1970, 2026 and 2080, with its counts of buildings.
7. `7-your-own-kinds` — the city in 2080 as an example of what the general tools make (made land, a tower 505 m
   high, a wall, a raised line, buildings on water, a higher sea), and the eight abilities behind it. No ready-made
   parts.
8. `8-works-with-everything` — layers for Photoshop, SVG for Illustrator and Inkscape, After Effects, 3D (an
   isometric drawing of the buildings raised to their heights), a GeoPackage table for QGIS, map tiles.
9. `9-the-steps` — the flat maps' five steps (built) and the seven city steps, C0 to C6 (about twenty sessions).
10. `10-what-can-go-here` — the user's coast example (D388) in four steps: a stretch of shore outlined with the pen;
    what fits there, each drawn for that very stretch (beach, beach and coast walk, coast walk, beach and park,
    quay, marina); the chosen one built inside the outline; the same after its maker changed it (a number, an edge
    pulled, a square and a pier drawn by hand, one part given another template).
11. `11-real-cities-1`, 12. `12-real-cities-2` — 31 real neighbourhoods at one scale (squares of 600 m, buildings
    black) with their numbers. 13. `13-real-seafronts` — 14 real seafronts with their cross-sections. These three
    are not concept art: `real/draw.py` draws them from OpenStreetMap (© OpenStreetMap contributors); see
    `real/README.md`.
14. `14-real-city-layouts` — 24 real cities, each a square of 50 km, in six families, with their main roads, ring
    roads, railways and airports and their numbers. 15. `15-real-old-towns` — 12 real walled towns at one scale.
    16. `16-real-skylines` — Manhattan below Central Park and central Chicago from the side, at true heights. Not
    concept art either: `real/citydraw.py`, `real/oldtowns.py` and `real/skyline.py` draw them (D389).
17. `17-a-layout-for-the-whole-city` — six layouts of main roads, each drawn for the same outlined place, and the
    chosen one made the maker's own: handles, a road bent, a road drawn by hand kept, one part given the grid.
18. `18-heights` — the skyline set by two peaks (the plan by height, with shadows), the side view along a line,
    the same map tilted, and what real skylines do.
19. `19-detail-close-in` — one street four times: what is kept on the map; with its kind's close-up; after one
    change to the kind; a stretch made real, one tree moved and one taken out. Below: who holds each part of the
    making.
20. `20-any-era` — a walled town (wall, gates, market and church by hand; the rest filled), a city of today, and a
    plan of the maker's own (one slice drawn, repeated eight times by the symmetry guide).

What the concept measured (in Chromium on a cloud computer, one thread): the city is made in about 7 seconds; the
rail yards (0.58 km²) are filled in 0.3 to 0.4 seconds; a view is drawn in about a second or less. These are not the
app's numbers (see Not known yet in the design).

To draw them again (the app's dependencies installed, for Playwright; then this folder's own):

```bash
cd docs/research/city-maps/concept && npm install
```

```bash
node docs/research/city-maps/concept/capture.mjs f0,f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13,f14 2
```

```bash
python3 docs/research/city-maps/concept/tojpg.py
```

Each scene is written as a PNG to `concept/out/` (or `$CONCEPT_DIR`), 2,880 pixels wide; `tojpg.py` makes the
figures from them (1,800 pixels wide, JPEG quality 84). Test views of the city alone: scenes `t1` to `t8`.

What is where: `cgen.js` makes the city from a seed (coast, rivers, heights, the plan's fields of density, age and
curving streets, centres by period, rail, motorways, a field of street directions and streets traced along it,
blocks, buildings along the streets by zone, towers and their years, estates, metro, the airport, the port, the
future: Reach, the raised line); `cdraw.js` draws it in a look and a year; `cfigs.js` lays out the eleven pictures (with
a small version of the generator to fill an area, the lots as a Voronoi of the buildings, the isometric 3D, the
bands along a shore for picture 10);
`cscenes.js` runs the scenes; `page.html` loads them all.

## Step C0 (D390): the tools to the left

`c0/`: the app itself at 1,916 × 1,118, a new 20 × 14 km flat map. `1-before` (the two bars along the top),
`2-after` (the column of tools at the left, the chosen tool's choices beside it, the look and Send to… along the
top), `3-every-tool` (the choices of each of the nine tools), `4-tools-floating` (the Tools panel over the map).

## Step C1, first part (D391): a city's size

`c1/`: the app at 1,916 × 1,118 with a test pattern of 2,318,336 buildings and 62,500 streets on 50 × 50 km (a
pattern to measure with, not a maker: nothing in the app makes it). `1-whole-city`, `2-a-quarter`, `3-streets`,
`4-houses`, `5-one-house-chosen` (one of the two million, chosen with Select).

## Step C1, second part (D392): kinds of your own

`c1b/`: the app at 1,916 × 1,118. `1-a-kind-of-your-own` (a line kind "Maglev" made and widened: its line
follows), `2-an-app-kind-changed` (the app's Road made wide and blue: the roads drawn before follow),
`3-land-building-name` (kinds of land, building and name of one's own, in another look), `4-deleted-and-joined`
(Maglev deleted: its line stays; "Avenue" joined into Main road).

## Step C1, third part (D393): heights, levels, years, the library

`c1c/`: the app at 1,916 × 1,118. `1-height-and-floors` (a building 2,000 m high with 400 floors, typed),
`2-a-level-in-front` (a level "Underground" in front with two lines on it, the ground faint), `3-ground-in-front`
(the same with the ground in front), `4-year-2000-gone` and `5-year-1920-stands` (a building built 1900 and gone
1950, at two years of the timeline), `6-library` (the library, "Mine only").

## Step C2, first part (D394): a layout of main roads

`c2a/`: the app at 1,916 × 1,118, a coast of 24 × 15 km. `1-the-tool` (Layout in the new group Make: the six
layouts, Rings and spokes tried in an outline), `2-the-six-layouts` (each of the six tried in the same outline),
`3-a-part-given-another` (rings kept; then the east given Sectors in place of the roads there),
`4-whole-map-and-saved` (the whole map as the outline, Grown along old roads; a layout saved as "Old capital"),
`5-tools-along-the-top` (the same tool with the Tools panel closed).

## Step C2, second part (D395): the pens and the lock

`c2b/`: the app at 1,916 × 1,118, a quarter of 4 × 3 km. `1-tunnel-flyover-bridge` (close in: a kind that tunnels
under the lake and passes under the streets; a kind that bridges it and passes over them; an ordinary road that
bridges and joins), `2-the-whole-map` (the same, whole), `3-a-locked-road` (a road locked: its outline dashed, no
points to drag, Delete off).

## Step C2, third part (D396): many things at once, and stamps

`c2c/`: the app at 1,916 × 1,118, a quarter of 4 × 3 km. `1-a-box-round-things` (Shift and a drag),
`2-many-chosen` (29 things chosen, their panel at the right), `3-a-copy-moved-turned-smaller` (a copy of them
moved, turned 30°, made 70 %), `4-the-stamp-held` (the Stamp tool: the stamp shown at the pointer),
`5-three-placed` (placed three times: one joined to the road beside it, one turned a quarter at half size),
`6-the-library` (the library lists the stamp).

## Step C2, fourth part (D397): Repeat

`c2d/`: the app at 1,916 × 1,118. `1-trees-along-a-road-tried` (a tree chosen, repeated along a road on the map,
both sides, before Keep), `2-rows-in-a-park` (in rows in an area on the map), `3-strayed-off-the-street` (strayed
by lot, sizes by lot, kept off the street and the houses), `4-a-ring-round-a-lake` (houses round a ring, facing
out), `5-all-kept` (all kept, and trees placed on eight houses chosen), `6-a-great-many-tried` (6,250 houses
tried: a dot each).

## Step C2, fifth part (D398): Connect

`c2e/`: the app at 1,916 × 1,118, a hilly map of 12 × 8 km. `1-a-way-found` (three places clicked: the way
through them, before Keep), `2-another-way` (Another way), `3-anywhere-straight-over-the-hills` (shunning no
slope), `4-all-kept` (the road kept; a line of a kind that runs on over water across the lake; a street past
the houses), `5-close-at-the-houses` (close in: the street goes round the houses).

## Step C2, sixth part (D399): guides and symmetry

`c2f/`: the app at 1,916 × 1,118, a map of 4 × 3 km. `1-guides` (eight ways round a centre, two circles, a
grid, a line; their list at the left), `2-drawing-in-one-part` (symmetry of eight on: a road being drawn, shown
in the other seven parts), `3-eight-parts` (three roads, an area, a building and a symbol, each drawn once),
`4-one-moved-all-moved` (one building moved: all eight moved), `5-a-mirror` (symmetry across a line: an area
drawn at the right of it), `6-guides-hidden` (the map alone).

## Step C3, first part (D400): Fill, with three templates

`c3a/`: the app at 1,916 × 1,118, a map of 2 × 1.2 km. `1-a-block-tried` (a block between roads clicked: row
houses tried, before Keep), `2-round-what-is-there` (three blocks kept; row houses tried round a lake and a
great building), `3-an-area-drawn` (an area drawn in open land: blocks round courtyards, a street round the
edge, turned to 30°), `4-all-kept`, `5-close-in` (the three kinds close in), `6-beside-the-real-places` (each
template's square drawn as the real places are in figures 11 and 12, its numbers beside the real range).

The test: `node --experimental-strip-types real/made.ts <folder>`, then `python3 real/made.py <folder>
[sheet.jpg]` from `real/`.

## Step C3, second part (D401): three more templates; bent streets, off square

`c3b/`: the same map. `1-an-old-centre-tried` (the six templates at the left; an old centre tried in a
block), `2-bent-streets-turned-houses` (houses on lots, off square 10°, streets bent 40 %, in a drawn area),
`3-all-kept` (towers, old centre, lanes, row houses on bent streets, the drawn area), `4-close-in`,
`5-beside-the-real-places` (the six templates' squares and numbers beside the real ranges).

## Step C3, third part (D402): buildings free in open ground

`c3c/`: the same map. `1-slabs-tried` (slabs and towers tried in a block; the numbers of the free stand at
the left), `2-slabs-joined-sheds` (slabs; slabs with more built on and most against another; sheds by own
numbers), `3-beside-the-real-places` (the seven templates beside the real ranges).

## Step C3, fourth part (D403): templates of your own

`c3d/`: the same map. `1-my-template-saved` (a recipe of my own tried in a block and saved as "My village"),
`2-pointing-at-another` ("My village" first in the list; the pointer on courtyards shows them in the same
block), `3-kept-twice` (kept in two blocks; the button that takes the last fill back).

## Step C3, fifth part (D404): Divide

`c3e/`: the same map with a wood, a field and a park. `1-a-block-into-lots` (a block clicked, as the tool
opens: lots all round, the inside whole), `2-a-field-into-fields` (the field tried as 14 unequal fields with
hedges; two blocks kept: lots with hedges, back-to-back rows with walls), `3-all-kept` (the fields kept; the
park and the wood cut along a bent line).

## Step C3, sixth part (D405): "how dense", painted

`c3f/`: the same map. `1-a-stroke-in-hand` (two strokes painted, a third while the button is down; the block
tried with houses on lots, thin where 40 % is painted, empty where 0 %), `2-the-fill-follows` (the same with
the brush put down), `3-kept` (that block and row houses over the third stroke, kept).

## Step C3, seventh part (D406): streets that end

`c3g/`: `1-closes-tried` (the eighth template, houses on lots in closes, tried in a drawn area), `2-kept`
(kept, beside row houses with 60 dead ends in a hundred), `3-close-in` (a street that stops, a house across
its end), `4-beside-the-real` (all eight templates beside their real places, nine numbers each).

## Step C3, eighth part (D407): a fill remembers how it was made

`c3h/`: two blocks filled, one row house made a hall by hand. `1-an-earlier-fill-offered` (a click inside the
row houses: its outline, Change it, Take it out), `2-being-changed` (courtyards tried over it: the old under
a veil, the hall showing through), `3-changed` (kept: the hall still there, the courtyards round it).

## Step C4, first part (D408): "like there"

`c4a/`: a village as if made by hand (left) measured, and an area filled like it. `1-like-there-tried` (the
panel's numbers are the village's; the area tried), `2-the-village-and-the-fill` (kept), `3-close-in` (the
village's edge on the left, the fill on the right).

## Step C4, second part (D409): strips along a shore

`c4b/`: a 4 × 2.4 km map with a sea, the shore clicked roughly. `1-beach-and-coast-walk-tried` (the panel:
templates, side, each band), `2-beach-and-park-tried`, `3-bands-of-your-own` (the sand narrower, a park out, a
second row of buildings), `4-kept`, `5-close-in`, `6-as-drawn-and-following-the-shore` (above: the line as
clicked, 30 m off either way; below: moved onto the water's edge).

## Step C4, third part (D410): the old town inside a wall

`c4c/`: a wall of twelve corners clicked on an empty map, a main road passing. `1-walled-town-tried`,
`2-a-gate-clicked` (a sixth gate where the wall was clicked, on its south side), `3-kept`,
`4-close-in-at-a-gate` (the wall, a gate with its lane, the lane inside the wall, the square).

## Step C4, fourth part (D411): Find, and change together

`c4d/`: a district of row houses filled north of a railway, a park in it. `1-found-and-chosen` (buildings
within 60 m of the railway: 136, chosen; at the right what can be done to them, "Change them all" among it),
`2-changed-together` (made halls), `3-kept-questions` (two kept, with their counts).

## Step C4, fifth part (D412): names from your lists

`c4e/`: a district of row houses, three parks and a lake by hand. `1-list-and-streets-chosen` (a list of twelve
street names typed and kept; the 21 streets found and chosen), `2-streets-named` (close in: the names along
the streets, the list's and more like them), `3-parks-named-by-lot` (three parks named from a second list,
the names written on the map), `4-library` (the lists in the library).

## Step C4, sixth part (D413): looks of your own

`c4f/`: a small town on ground with a sea. `1-before-topographic`, `2-my-look-and-its-colours` (a look made
from Topographic and its colours changed to a night; the panel at the side), `3-close-in`, `4-a-copy-changed`
(a copy of it with other buildings).

## Step C4, seventh part (D414): the sites

`c4g/`: a grid of streets on ground with a sea. `1-park-tried` (a park tried in a drawn outline; the panel
with its parts), `2-block-clicked` (a cemetery tried in a block between streets, clicked), `3-all-kept` (a
park, a cemetery, a school, a square, a car park, a market, a sports ground kept), `4-close-in` (the cemetery,
the market, a school).

## Step C4, eighth part (D415): the other strips

`c4h/`: a coast of 4 × 2.4 km. `1-boulevard-tried` (a boulevard tried along a drawn line; the panel with its
bands, "Both"), `2-all-kept` (a quay, a marina and a riverside walk along the shore; a boulevard, a main
street, an avenue; a tram and a metro line), `3-boulevard-and-main-street`, `4-marina`,
`5-avenue-tram-metro`, `6-riverside-walk`, `7-quay-tried`.

## Step C5, first part (D416): the close-up of streets

`c5a/`: a quarter of 1.6 × 1 km. `1-from-far` (the whole map: no close-up), `2-boulevard-near` (pavements,
lane lines, the middle one solid), `3-road-and-boulevard` (a road of two lanes), `4-trees-and-lamps-from-the-kind`
(the kind Street given trees every 9 m, lamps every 30 m and a pavement of 3 m: every street follows),
`5-close-up-off` (the tick off: as maps were), `6-three-looks` (topographic, film, old).

## Step C5, second part (D417): the close-up of buildings and land

`c5b/`: six blocks of 400 × 300 m. `1-row-houses` (one ridge along each row), `2-houses-on-lots`,
`3-courtyard-blocks`, `4-the-roofs-to-choose` (the kind House with a ridge along its length, across, hipped,
flat, none; and a park's corner), `5-park-hedge-and-trees` (the kind Park given a hedge and trees round its
edge), `6-flat-roofs` (warehouses drawn by hand, one of six corners), `7-off-film-old` (the tick off; the
film and old looks).

## Step C5, third part (D418): Make real

`c5c/`: two streets, a road across, a park. `1-before` (the close-up, drawn from the kinds),
`2-all-made-real` (the same place, every tree, lamp, pavement and hedge now a thing), `3-a-tree-chosen` (its
settings at the right: drawn as a crown, 3.6 m), `4-a-tree-moved`, `5-park-corner`, `6-from-far`.

## Step C6, first part (D419): Skyline, and heights seen

`c6a/`: a city of 28,439 buildings, 6 by 3.5 km. `1-the-city-before`, `2-two-peaks-tried` (a peak of 220 m
falling away over 1,400 m and one of 90 m over 600 m; the panel at the left), `3-kept-the-whole-city` (4,311
buildings given a height, coloured by it), `4-the-middle`, `5-nearer`, `6-near` (the shadows at 13:00),
`7-at-nine`, `8-at-five-in-the-evening`, `9-the-film-look`.

## Step C6, second part (D420): the side view

`c6b/`: the same city with one peak of 220 m. `1-across-the-city` (a line of 3,200 m from A to B on the map; the
strip over the map shows what stands along it, in true proportion), `2-heights-drawn-twice-as-tall`,
`3-a-building-chosen` (a line of 660 m; a building clicked in the strip, its settings at the right),
`4-its-top-dragged` (from 31 to 101 m), `5-the-film-look`.

## Step C6, third part (D421): the map tilted

`c6c/`: the same city with two peaks. `1-flat-the-whole-city`, then tilted: `2-tilted-one-step-nearer`,
`3-the-middle`, `4-nearer`, `5-near`, `6-without-the-heights-colours`, `7-the-film-look`, `8-the-old-look`.

## Step C6, fourth part (D422): working in a year

`c6d/`: a town of 508 houses. `1-the-old-town` (no years: it was always there), `2-a-fill-tried-in-1850` (with "Work
in 1850" ticked: a street and a hall drawn, a block of courtyards tried over standing houses), `3-in-1850` (kept: the
12 houses are gone from 1850), `4-in-1900` (the hall and two blocks deleted in 1900, a works built), `5-back-in-1840`
(the old town stands whole), `6-in-1870`.

## Step C6, fifth part (D423): years spread between outlines

`c6e/`: the city of 28,439 buildings. `1-one-outline` (the old town's edge in 1700), `2-four-outlines-tried` (1700,
1800, 1900, 2000: every thing in the colour of its year), `3-nearer`, then kept and the timeline moved: `4-in-1700`,
`5-in-1800`, `6-in-1850`, `7-in-1900`, `8-in-1850-nearer`, `9-the-town-grows-1700-to-1950` (six years side by side).

## Step C6, sixth part (D424): the sea by year

`c6f/`: a coast with a town of 13,936 houses; the sea at 8 m from 1900, 20 m from 2000, 35 m from 2100.
`1-in-1850-the-sea-at-0`, `2-in-1950-the-sea-at-8`, `3-in-2000-the-sea-at-20` (the list of years in the Ground panel
at the left), `4-in-2100-the-sea-at-35`, `5-nearer-in-1850`, `6-nearer-in-2000`, `7-the-sea-rises-1850-to-2100` (four
years side by side).

## Step C6, seventh part (D425): a flat map as a 3D file and as an OpenStreetMap file

`c6g/`: the city of 28,439 buildings with a skyline. `1-the-export-window` (Export data, with the two new files ticked
and written), then the 3D file opened in a viewer (three.js): `2-the-3d-file-in-a-viewer`, `3-its-centre` (the wall of
9 m round it), `4-low-from-the-west`.

## Step C6, eighth part (D426): the ground by year

`c6h/`: a coast town of 13,936 houses. `1-in-1850-as-made`; working in 1900, `2-in-1900-a-harbour-dug-a-mole-raised`
(the brushes; the panel lists "Ground from 1900"); `3-in-1950-the-harbour-only`; working in 2000,
`4-in-2000-land-won-from-the-sea`; `5-back-in-1850-nothing-changed`; `6-in-2050-with-1900-taken-away` (2000 keeps its
own); `7-in-2100-the-ground-made-anew` ("Make it from 2100"); `8-nearer-the-harbour-in-1950` and
`9-nearer-the-same-place-in-1850`; `10-the-same-shore-in-three-years` (1850, 1950, 2000 side by side).

`c6f/` (D424) was photographed again: its pictures 2 and 3 had been one picture (the fault D426 mended).

## Step C6, ninth and last part (D427): a flat map as a GeoPackage for QGIS

`c6i/`: the city of 28,439 buildings with a skyline. `1-the-export-window` (Export data, the GeoPackage ticked),
`2-exported` (10 layers, 28,549 things), `3-the-file-read-back-by-gdal` (the file drawn from what GDAL, the library
QGIS reads with, reads back out of it: every layer, the buildings coloured by their height column; its middle nearer).

## After the plan (D428): a dragged map lost its buildings at the edge

`c7a/`: a town of 31,040 houses dragged down and to the right, the button still held.
`1-before-dragged-a-band-without-its-houses` (the band at the left and the top stayed until the next zoom),
`2-after-dragged-every-house-there`.

## After the plan (D429): Find, the years and the small picture at city size

No change to what is seen. `c7b/the-projects-small-picture-of-the-city`: the project's small picture of the city of
2.3 million buildings, now made from far pictures a few at a time (drawing it held the app up for 5 seconds).

## After the plan (D430): a great city sent on a part at a time

`c7c/`: the city of 2.3 million buildings in Export data. `1-the-whole-city-is-too-much-said-plainly` (the three
files' limits, each saying what to do), `2-the-part-in-view-written` (the choice ticked: 83,600 buildings as a 3D
file).

## The speed trial at city size

`kit/big-city.cjs` makes the city of 2.3 million buildings in the built app and times its tools (its head says how
to run it). Its numbers are in D428 to D430.

## After the plan (D431): the kept test of the city tools

`c7d/`, from `e2e/city-maps.e2e.ts`: `1-the-side-view-on-a-narrow-map` (its number box readable again),
`2-the-test-city-tilted`, `3-sixty-thousand-buildings-dragged`.
