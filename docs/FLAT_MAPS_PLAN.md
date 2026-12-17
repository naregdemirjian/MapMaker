# Flat maps: the plan (D380, 10 December 2026)

A plan, not built yet; the user took all six recommendations (10 December, at the end). Concept pictures:
`docs/research/flat-maps/` (drawn from one invented harbour town, Aldermouth, generated for the pictures; they are
not the app).

## In short

- **Flat maps get a workspace of their own** inside Map Studio, for landscape, town and city maps seen from above and
  drawn like a topographic map: contours, colours by height, hill shading, roads, buildings, symbols and names. Not
  3D, not a satellite photo.
- **You build in steps, in making order**: ground, water, land, roads, buildings, symbols, names, your pictures, the
  sheet. Each step is a set of tools. The app does the slow part (contours, river valleys, trees, rows of houses,
  names along roads, bridges) and you keep the final say over everything.
- **Open both ways.** Everything is in layers grouped by kind, and the same layers, by the same names, go out to
  Photoshop, Illustrator, Inkscape, After Effects, Premiere, DaVinci Resolve, web pages, game engines and map (GIS)
  apps, and come back: **Send to…**, **Keep in sync**, **Paint over and bring back**, **Edit in…**.
- **Your own things are welcome but not the point**: photos, pictures, videos, animations, symbols, fonts, scans to
  trace. They sit on the map; the map stays a drawn, bird's-eye map.
- **It is part of the whole app**: history (districts and owners), the timeline (built and pulled down), conditions
  and disasters (a fire, a flood), looks, shots, posters; a town map can sit inside a region map inside the planet.
- **Five steps, about nine sessions** (shortened at the user's wish, 10 December; it was twelve), each ending in
  something used in the app. Maps already made keep their look. Everything else described here waits until the user
  asks for it (listed under The steps).

## What the user asked (10 December 2026)

> "Flat maps also need a big overhaul, so far you can't really do anything with it. This is a full plugin sized thing
> that should be worked on. But it shouldn't be limited to the software, it should allow heavily the users to
> [incorporate] this thing to other things, because on flat maps there will be a lot of graphic design and stuff that
> users might want to push to other softwares and applications … make a big plan for flat maps with very good ideas on
> how we can make it work with everything else, making sure the workflow is very great and easy to understand and
> efficient."
>
> "I don't expect you … to actually make the graphics ourselves, because I want this to actually be the central
> workspace for someone to make these smaller landscape or city style maps, without the software being the
> limitation for what they could add. So allowing for the user to add their own photos and animations and stuff.
> However that shouldn't be the emphasis. At the end of the day it isn't a 3d map but a topographic/birds eye view
> map, and not a satellite map of landscapes and regions and cities."

## Seen in the app today

Picture: `1-today`. A City made from the gallery (Map Studio's Flat family, D354), on 10 December 2026:

- **An empty dark square.** Blank, Region (500 km) and City (20 km) all start empty. A flat map is a square patch of
  a hidden sphere, shown flat (D44): always square, at most 5,000 km, true to scale within about 1 %.
- **Map Studio offers one tool on a flat map: Select.** Sculpting needs a planet's ground (`terrainSourceOf` gives
  none for a flat map) and the terrain is never drawn on one. Conditions and disasters need a planet.
- **Only History draws on it**, and only as countries: districts are "Countries and factions", areas are "Country or
  territory". No ground, water, roads, buildings or symbols of their own.
- **Lines and points exist (features, file format 5)** but are few and simple: widths in screen pixels (not
  metres), seven point symbols, names straight at one point (never along a line), and their shapes are history
  changes, which suits a few hundred, not thirty thousand houses.
- **Drawings by hand (D251) belong to a country** (at most 40 for each), not to the map.
- **Pictures and videos are kept in the project** (PNG, JPEG, WebP, GIF, SVG, MP4, WebM, MOV) but only as a country's
  fill, a character's icon, a shot's text box, a note: never placed freely on a map.
- **No map knows another**: no insets, no map inside a map (the project file has a place for it, `parent_space_id`,
  unused).
- **Exports**: picture sequences with passes (background, land, fills, borders, features, cities, labels…; a pass for
  each layer, D124), video (D121), SVG frames with named groups (D115), posters to any size (D360, D375), GeoJSON and
  CSV. No PSD, no layered PDF, no After Effects or Premiere project, no game or GIS export made for them.
- **GeoJSON of a flat map is wrong for other apps**: it writes degrees on the hidden sphere (a 20 km city on a
  sphere of 114 km radius), so QGIS shows it at the wrong place and size.

## What a flat map should be (the rules this plan keeps)

1. **A map, not a picture.** Everything on it is a thing with a kind (a road, a house, a wood), a size in metres
   and a name. Looks come from a style, so the same map can be drawn many ways and exported in layers.
2. **You decide; the app does the work.** Every generator (hills, rivers, trees, houses, names) gives a start you
   can change piece by piece, from a seed you can change. Nothing is locked.
3. **Open both ways.** What leaves the app arrives sorted the way it was built, and can come back in place.
4. **Your own things are welcome**, but the app does not become a photo editor, an animation app or a 3D tool.
5. **Same words and layers everywhere**: in the Layers panel, in every export, in every other app.
6. **Fast**: tens of thousands of buildings, smooth to pan at the user's map size (1,916 × 1,118).
7. **Nothing kept changes by itself**: flat maps made before keep their look; the new ground is off until switched
   on.

## The workspace

Picture: `2-workspace`. The user's choice: a page of Map Studio that appears when a flat map is viewed (the five studios
stay five). Its parts:

- **The build bar**, the steps in making order: Ground, Water, Land, Roads, Buildings, Symbols, Names, Pictures,
  Sheet. A tick when a step has something; click any step at any time; nothing is locked. It replaces the empty
  tool-options row and stays a single row.
- **Tool options for the step**: for Roads, the kinds (road, street, lane, path, rail, wall) and their options
  (class, width in metres, follows the ground, bridges over water, joins roads it meets, straight).
- **Layers, grouped by kind** (Names, Symbols, Buildings, Roads, Land, Water, Ground, Your pictures, Sheet), each with
  its own layers inside (Main roads, Streets, Lanes…; Old Town, New Town, Landmarks…). Shown, hidden, locked,
  reordered within the group; the groups' order is fixed so a map always reads right (names on top). **These names
  are what every export uses.**
- **Properties** of what is chosen: what it is (name, class, width, surface), in time (built, gone), where it goes in
  exports.
- **The Library panel**: symbols, patterns, textures, pictures, animations, fonts, looks; the project's own plus a
  shared library folder on the computer that any project can use and that the user can fill from anywhere.
- **The look** (a choice on the build bar): Topographic, Old map, Blueprint, Film (dark), or the user's own.
- **Send to…** (top right), and **Check the map** (as in `docs/CHECKLIST_PLAN.md`: two names overlap, a road stops
  3 m short of another, a building over water, a symbol with no picture).

## Starting a flat map

- **Size and shape**: any rectangle (6 × 3 km, not only squares), in metres, kilometres, miles, feet, or a unit of
  the user's own ("a league is 4.8 km", "a day's march") shown on the scale bar and in measurements.
- **Starts** in the gallery's Flat family (all empty or generated; all editable): Blank; Landscape (hills and a
  river); Island; Coast town; Market town; City; Battlefield (open ground, woods, a river crossing); Estate or park;
  From a height picture; From a scan or sketch (to trace). Not From a real place: invented places only (the user's
  choice 4).
- A generated start is a **recipe** (a seed and a few settings shown in Properties). Changing the seed or a setting
  makes it again; once the user changes a thing by hand, that thing stays as it is.

## Step by step

Picture: `3-step-by-step`.

### 1. Ground

- **Heights** on a grid of the map's own (2 to 5 m cells for a town, coarser for a region), saved in the project.
- **Tools**: the sculpt brushes the planets have (raise, lower, smooth, flatten, terrace, noise…), plus generators
  (hills, a ridge, a valley, a plateau, a coast) and **bring in a height picture** (8- or 16-bit PNG, later GeoTIFF).
- **Drawn for you**: contours (every 1, 2, 5, 10 or 25 m; a thicker index contour; height labels set along the line,
  reading uphill), colours by height, hill shading, spot heights on tops.
- **Sea level**: a slider; the coast follows the heights. Cliffs and beaches can be painted.

### 2. Water

- **Rivers** drawn from the source: they run downhill (the app finds the way, or follows the user's line), widen
  towards the mouth, and can cut their valley into the ground (a choice).
- **Lakes and ponds** fill to a level; **streams** join rivers; **the sea** gets depth lines and, in old looks,
  water lining. Fords and falls as symbols.

### 3. Land

- **Areas with a kind**: woods, fields, meadows, marsh, orchards, parks, gardens, sand, rock, built land.
- **Filled for you**: patterns (rows in fields, hedges at edges), and **scattered symbols** (trees, reeds, rocks)
  from a seed and a spacing (the app's scatter already does this for planets), kept off roads and water.
- **Fields from a road network**: split open land into fields along roads and hedges, in a few clicks.

### 4. Roads and streets

- **A real network**: classes (main road, road, street, lane, track, path, rail, wall, fence), widths in metres,
  edges, surfaces. Junctions are shared points, so roads join and move together.
- **Drawn for you**: roads that follow the ground (they go round hills, like the concept's roads), bridges where a
  road crosses water, tunnels if asked, round ends and joins, casings under fills, names along the line, repeated.
- **Tools**: road, street grid (a rectangle or a curve filled with streets at a spacing), ring road, square
  (a market place), straighten, split, join.

### 5. Buildings

- **Blocks** come from the streets around them.
- **Tools**: draw a building (squared to the street), **fill a block** (lots along its edges, rows of houses, yards
  behind), **grow along a road** (houses at a spacing), landmarks (church, castle, mill, lighthouse) as real shapes
  with their symbol, walls with towers and gates, harbours (quays, jetties, a breakwater).
- **Zoomed out**, houses merge into blocks so the map stays readable (as printed maps do).

### 6. Symbols

- From the Library: churches, castles, mills, harbours, viewpoints, battles, camps… **By meaning**, not by picture:
  a symbol is "a church"; each look decides how a church is drawn, and the user can give their own picture for it.
- A starter set (the user's choice): about 200 free symbols (Maki, CC0; Temaki, public domain), recorded with
  their licences.

### 7. Names

- Place names, district names spaced out over their area, **names along roads and rivers** (curving with them),
  water names in italics, heights. They keep out of each other's way and out of symbols; each can be moved by hand
  and stays where put.

### 8. Your pictures and animations

Picture: `7-your-pictures`.

- **On the ground** (moves and scales with the map) or **on the screen** (stays put, like a caption).
- **Photos pinned to places**: a pin opens the photo or a note; shots can show it; the web export turns it into a
  pop-up.
- **Trace a scan or a sketch**: pin three points on both; the scan sits under the map, faded, to trace, or stays as
  a look of its own.
- **Animations**: GIF, WebP, WebM or MOV with see-through, Lottie, picture sequences. They loop or start with an
  event or a shot, and are frame-exact in exports.
- **Masks and blends**: a picture can be cut to an area (a texture inside a wood) and blended (multiply, screen…).
- **Edit in…**: opens any of these in the user's own app; the map updates when the file is saved.

### 9. The sheet

Picture: `8-the-sheet`. A print layout that fills itself in: frame, grid letters and numbers, title, legend (made
from what the map shows), scale bar (any unit), north arrow, street and place index with grid references, a locator
from the map it is pinned to. Every part can be switched off for the picture alone (the user's wish for posters,
D375). Out as a vector PDF (print shop: bleed and crop marks) or a poster picture.

## Looks

Picture: `4-looks`.

- **A look is a style**: for each kind of thing, how it is drawn (colours, widths in metres with a smallest size on
  the screen, patterns, symbols, fonts). Changing the look changes nothing on the map.
- **Four to start**: Topographic (contours, colours by height, hill shading), Old map (hachures, water lining, red
  buildings, a compass rose), Blueprint (a grid, measured lines, a plain type), Film (dark ground, bright roads, made
  for shots).
- **Make your own** in the Looks studio; **share looks as packs** (a look with its symbols, patterns and fonts).
- In Presentation a shot can cross-fade from one look to another (a modern map dissolving into the old one).

## Working with other software

Pictures: `5-send-to`, `6-same-layers-everywhere`.

**The rules**: the same layer groups and names in every app; a small **where-file** beside every export (which
metres each pixel shows, the map, the date, the layers) so anything can come back exactly in place; **Keep in sync**
(the file is written again when the map changes, never while it is open elsewhere); **Send again** in one click.

### Send to…

| To | What is written | Notes |
|---|---|---|
| Photoshop, Affinity Photo, Krita | Layered picture: PSD (PSB above 30,000 px a side); a folder per group, a layer per kind; blends kept (hill shading on Multiply) | Writer: `ag-psd` (MIT); its PSB and the memory for very large pictures to be checked |
| Illustrator, Inkscape, Affinity Designer, Figma | Layered drawing: SVG with real paths and live text, the ground as an embedded picture; PDF | Inkscape reads the layers; Illustrator opens top groups as sub-layers of one layer, so a small Illustrator script ships beside it ("make layers") |
| After Effects | A pass for each layer (PNG sequences, as today), and a script (`.jsx`) that builds the composition: passes in order, blends set, a marker for each shot | Scripts of this kind run in current After Effects |
| Premiere Pro, DaVinci Resolve | Passes as movies with see-through (ProRes 4444), ready to stack | Premiere reads no WebM with see-through; its XML treats picture sequences as stills (to check) |
| Any video app | MP4, WebM, picture sequences | As today |
| A web page | A zoomable map (as the posters' Deep Zoom, D375) with pins and pop-ups, one folder that opens in any browser | |
| Tiled, Godot, Unity, Unreal | A Tiled map (JSON), objects with their kinds and names, a 16-bit height picture, masks for painting terrain | Godot and Unity read Tiled maps with free importers; Unreal takes the height picture and masks |
| QGIS and other map apps | GeoPackage or GeoJSON in metres; real coordinates once the map is pinned to a real place | Mends today's GeoJSON |
| Print | Vector PDF with bleed and crop marks | |
| Colours | The look's palette (ASE for Adobe, GPL for GIMP and Inkscape) | |

### Bring in

| From | Becomes |
|---|---|
| Pictures, photos, scans (PNG, JPEG, WebP, TIFF) | A picture on the ground or the screen, or a scan to trace |
| Animations (GIF, WebP, APNG, WebM, MOV, Lottie, sequences) | An animation on the map |
| SVG, PDF, PSD layers | Pictures, or real map things when their layer names match (a layer "Roads" becomes roads) |
| GeoJSON, GeoPackage, DXF | Real map things (roads, buildings, areas) |
| Height pictures | The ground |
| Fonts, palettes | The Library |
| Packs (symbols, patterns, looks, starts) | The Library; packs are data only, never programs |
| A real place (not planned: invented places only, the user's choice 4) | Heights and streets from public data, with their credit |

### The round trip

**Paint over it and bring it back**: send to Photoshop; paint new layers (light, grime, a hand-drawn coast); save;
the new layers appear on the map under Your pictures, exactly in place, and move, export and show in shots like
everything else. **Edit in…** does the same for one picture. A **Linked files** list shows what is linked, where it
is and whether it is up to date.

### Not planned

Plug-ins inside other apps (the round trip goes through files); live links to Adobe apps; photo editing; 3D.

## With the rest of Map Maker

- **History**: districts and owners over time on a flat map, as countries are on a planet (the user's choice of
  words). Sieges, control of streets, a front line through a town.
- **Timeline**: every road, building and area can have a lifespan (built, pulled down, burnt); the town grows when
  the playhead moves. Events can build and pull down (a fire takes a street).
- **Conditions and disasters** on flat maps: a fire spreading through blocks, a flood rising to a height (it knows
  the ground), a bombardment.
- **Looks and Effects**: every new kind has its Looks; effects apply as they do to countries.
- **Presentation**: shots on flat maps as on planets; a look cross-fade; a shot that flies from the planet down to
  a street (maps inside maps); a growth shot (the town through the centuries).
- **Posters** (D360, D375): any size, the picture alone or with the sheet.
- **Maps inside maps** (picture `9-maps-inside-maps`): pin a flat map to its planet or to a bigger flat map (where
  it sits and how it is turned). It then has its locator inset, real coordinates for GIS exports, shots that travel,
  and the same events and countries.
- **Search, undo, versions** cover everything new.

## Under the hood (for the developer)

- **Storage**: keep D44 (the map as a patch of a sphere, stored as degrees) so history, borders and the temporal
  engine keep working; the map's **plan metres** are the gnomonic projection times the radius, exact, and all new
  tools, measurements and exports work in plan metres. A rectangle is the square patch with an extent. Large regions
  (above about ±5°) keep D44's limits.
- **A new store for map things** (roads, buildings, areas, symbols, names, pictures): kind, class, style key, name,
  lifespan (from, to), geometry in plan metres, created in batches, a spatial index; a road network table (shared
  junctions). Undo by row diffs as now. Features (file format 5) stay for planets; history changes stay for owners.
- **Heights**: a grid for each flat map, kept in tiles (only changed tiles saved and undone); contours by marching
  squares (the app has it for fields); shading per cell. A flat map's ground is drawn in plan metres, so the
  planet's terrain shader is not needed.
- **Drawing**: a tiled picture cache per zoom so panning stays smooth; detail by zoom (houses merge into blocks,
  lanes hide); WebGL for very many things if the canvas is too slow (measure first).
- **Generators**: seeded recipes (least-effort roads over the heights, rivers carving valleys, lots along streets),
  each result plain map things the user can edit.
- **Exports**: `ag-psd` (MIT) for PSD; SVG with Inkscape layer attributes plus an Illustrator script; an After
  Effects `.jsx`; FFmpeg's ProRes 4444 (the FFmpeg planned in the architecture); Tiled JSON; GeoPackage written with
  the app's SQLite; ASE and GPL palettes; 16-bit PNG heights. Every export has its where-file.
- **Watching files** for Keep in sync, the round trip and Edit in…; layers matched by name and placed by the
  where-file.
- **The file format** moves to 10 with upgrade tests; old projects open unchanged.

## Not known yet (to measure before building)

- How fast the canvas draws 30,000 buildings with a tile cache at the user's map size (pass mark: panning at 30
  frames a second on the user's computer).
- Memory to write a large layered PSD (8,000 × 5,000 px, 24 layers): it may have to be written layer by layer.
- Premiere (later): whether its XML can place picture sequences (a 2017 report says they come in as stills); hence
  ProRes.
- Illustrator: how its SVG import treats layers, and whether the small script is enough; a layered PDF needs a PDF
  writer of our own.
- APNG frames (other animations decode in the browser); Lottie frame-exact in exports.
- Fonts in exports: some fonts' licences forbid embedding.
- How good generated roads, houses and names look on real use; hachures and old looks may look mechanical at first.

## The user's choices (10 December 2026: "go with the recommendations")

1. **Where flat maps are made**: a page of Map Studio when a flat map is viewed; the five studios stay five (step 1).
2. **What comes first**: landscape first, ground and water under roads and towns (the order of the steps below).
3. **Which other apps first** in Send to…: Photoshop, After Effects, Illustrator and Inkscape (step 3); Premiere and
   Resolve, web, games and GIS later (the shortened plan).
4. **Invented places only** at first: no start from a real place (D354 took ready-made places out).
5. **A starter set of symbols**: about 200 free ones (Maki, CC0; Temaki, public domain), replaceable, each recorded
   with its licence (step 4).
6. **Words on flat maps**: "Districts and owners" instead of "Countries and factions", on flat maps only (step 1).

## The steps (shortened at the user's wish, 10 December)

Picture: `10-the-steps`. The user asked for fewer steps, so the plan is cut to what makes a flat map useful: make a
landscape or town map, get it out in layers to Photoshop, Illustrator and Inkscape, After Effects, and put one's own
pictures on it. Each step: tests, a decision entry, the docs, one look in the test browser at the user's map size;
maps already made unchanged. About nine sessions (it was twelve steps, about nineteen).

| # | Step | After it, the user can | Sessions |
|---|---|---|---|
| 1 | A real flat map | Make a 6 × 3 km map in their own units; the Map Studio page with the build bar; layers by kind; "Districts and owners"; GeoJSON in metres; measured: speed with 30,000 things | about 2 |
| 2 | Ground and water | Sculpt hills or bring in a height picture; see contours, colours by height, hill shading; set the sea; draw rivers that run downhill and widen; lakes | about 2 |
| 3 | Send to… | Send to Photoshop (PSD), Illustrator and Inkscape (layered SVG), After Effects (passes and a script that builds the composition); a where-file beside each | about 1 |
| 4 | Land, roads, buildings, names | Paint woods and fields (trees from a seed); draw roads and streets (bridges by themselves, names along them); draw buildings or fill a block; the starter symbols and their own; names that keep out of each other's way | about 3 |
| 5 | Your pictures, and the sheet | Place photos, videos and animations on the ground or the screen; photo pins; trace a scan; a frame, title, legend, scale bar and north arrow on posters | about 1 |

**Later, only if the user asks** (each could be a step of its own): more looks (Old map, Blueprint, Film; Topographic
first); Premiere and Resolve as movies with see-through (they can take the app's picture sequences by hand); Keep in
sync, paint over and bring back, Edit in…; bringing in SVG, PSD, GeoJSON or DXF as map things; the full sheet (grid,
street index, locator, print PDF); maps inside maps; lifespans and disasters on flat maps; web, game and GIS exports;
ready-made starts and roads that find their own way over the hills; packs.

## Learned from others (general knowledge, not tested here)

- Wonderdraft and Inkarnate: fantasy maps from brushes and stamped symbols; quick to start, but pictures, not maps
  (no heights, no scale, no layers for other apps).
- Dungeondraft: packs of symbols made by users, shared freely: the idea of packs.
- Campaign Cartographer: symbol catalogues and printed sheets; powerful, hard to learn: the build bar answers that.
- Watabou's town generator: a whole town from a seed: the idea of a start that is then edited.
- QGIS print layouts: legends from layers, scale bars, grids: the sheet.
- Tiled: an open format for tile and object layers that game engines read: the game export.
- Swiss and British topographic maps: hill shading, contours and symbols that stay readable.
