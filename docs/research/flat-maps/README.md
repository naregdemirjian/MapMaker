# Flat maps overhaul: concept pictures (D380)

Mock-ups of the plan in `docs/FLAT_MAPS_PLAN.md`, drawn before anything is built. They are not the app: an invented
harbour town and its land (Aldermouth, 4 × 2.5 km: heights, a river, woods, fields, roads found over the hills, about
1,700 buildings, 8,000 trees) are generated and drawn by the scripts in `concept/`, in a browser canvas. Symbols from
Maki (Mapbox, CC0).

`figures/`:

1. `1-today` — flat maps as they are (10 December 2026, screenshots of the app): three empty starts; Map Studio with
   only Select; districts as "countries" in History.
2. `2-workspace` — the planned workspace in Map Studio: the build bar (Ground to Sheet), tool options, Layers grouped
   by kind, Properties, the Library, the look, Send to….
3. `3-step-by-step` — making a map in six steps: what the user does, what the app does (ground, water, land, roads,
   buildings, names and symbols).
4. `4-looks` — the same map in four looks: Topographic, Old map, Blueprint, Film (dark).
5. `5-send-to` — the Send to… window: pictures and design apps, video, web, games, map apps, print.
6. `6-same-layers-everywhere` — the same layer groups and names in Photoshop, Illustrator or Inkscape, After Effects,
   a game engine and QGIS; the round trip (paint over and bring back).
7. `7-your-pictures` — the user's own photos, pictures and animations on the map: on the ground, on the screen, photo
   pins, a scan to trace.
8. `8-the-sheet` — the sheet: frame, grid, title, legend, scale, north arrow, street index, locator.
9. `9-maps-inside-maps` — the planet, a region pinned on it, the town pinned in the region.
10. `10-the-steps` — the five steps of building it (about nine sessions; shortened from twelve at the user's wish)
    and what waits until asked for.

To draw them again (the app's dependencies installed, for Playwright; then this folder's own):

```bash
cd docs/research/flat-maps/concept && npm install
```

```bash
node docs/research/flat-maps/concept/capture.mjs studio,steps,looks,sendto,everywhere,own,sheet,nested,roadmap 1.25
```

Each scene is written as a PNG 1,800 pixels wide to `concept/out/` (or `$CONCEPT_DIR`); the figures are these as JPEG
(quality 84). `1-today` is made by `today.py` from three screenshots of the app (a city from the gallery: the gallery,
Map Studio, History with districts): `python3 today.py <screenshots folder> 1-today.jpg`.

What is where: `gen.js` makes the town from a seed (heights, coast, river and stream, roads by least effort over the
heights, old town, new town's grid, harbour, buildings packed along streets, fields, woods, trees, names);
`draw.js` draws it in a look; `scenes*.js` lay out each picture; `page.html` loads them all.
