# City maps: concept pictures (D383)

Mock-ups of the design in `docs/CITY_MAPS_PLAN.md`, drawn before anything is built. They are not the app: an invented
modern metropolis, Halvern (24 × 15 km: a coast and a bay, hills, two rivers, an old centre, post-war towns,
motorways, rail and metro, an airport and a port; 155,347 buildings standing in 2026, 2,203 km of roads, 7,194
blocks), is generated from a seed and drawn by the scripts in `concept/`, in a browser canvas. Every building, road
and rail line has a year built and a year gone, so the city can be drawn in any year from 1850 to 2100.

`figures/`:

1. `1-city-workspace` — the city's page of Map Studio: the build bar (Ground and water to Sheet), the Districts level
   with the old rail yards lassoed into a new district and made again ("Try another", version 2 of 3), layers with the
   city's real counts, properties, versions, years and a check; the timeline at 2050.
2. `2-how-a-city-is-made` — the nine levels: ground and water, the plan's paints, main roads and rail, districts,
   streets with blocks and lots, buildings with places and names.
3. `3-every-scale` — the same data at 24 km, 6 km, 1.5 km and 640 m.
4. `4-tools` — paint the plan, street patterns, the road pen, redo an area (three versions, a locked building kept),
   grow over time, stamps, the building pen, check the city.
5. `5-looks` — nine looks of the same place: Atlas, Clean web, Heights, Planning, Figure-ground, Transit, Night,
   Neon future (2080), Blueprint.
6. `6-through-time` — the whole city in 1920, 1970, 2026 and 2080, with its counts of buildings.
7. `7-future-kit` — the city in 2080 (new land, supertall towers, the sea wall, the maglev, a floating quarter, marsh
   where the sea rose) and the twelve parts of the future kit.
8. `8-works-with-everything` — layers for Photoshop, SVG for Illustrator and Inkscape, After Effects, 3D (an
   isometric drawing of the buildings raised to their heights), a GeoPackage table for QGIS, map tiles.
9. `9-the-steps` — the five city steps after the flat maps' five (about eleven sessions).

What the concept measured (in Chromium on a cloud computer, one thread): the city is made in about 7 seconds; a view
is drawn in about a second or less. These are not the app's numbers (see Not known yet in the design).

To draw them again (the app's dependencies installed, for Playwright; then this folder's own):

```bash
cd docs/research/city-maps/concept && npm install
```

```bash
node docs/research/city-maps/concept/capture.mjs f1,f2,f3,f4,f5,f6,f7,f8,f9 2
```

```bash
python3 docs/research/city-maps/concept/tojpg.py
```

Each scene is written as a PNG to `concept/out/` (or `$CONCEPT_DIR`), 2,880 pixels wide; `tojpg.py` makes the
figures from them (1,800 pixels wide, JPEG quality 84). Test views of the city alone: scenes `t1` to `t8`.

What is where: `cgen.js` makes the city from a seed (coast, rivers, heights, the plan's fields of density, age and
curving streets, centres by period, rail, motorways, a field of street directions and streets traced along it,
blocks, buildings along the streets by zone, towers and their years, estates, metro, the airport, the port, the
future: Reach, the maglev); `cdraw.js` draws it in a look and a year; `cfigs.js` lays out the nine pictures (with a
small version of the generator to redo an area, the lots as a Voronoi of the buildings, the isometric 3D);
`cscenes.js` runs the scenes; `page.html` loads them all.
