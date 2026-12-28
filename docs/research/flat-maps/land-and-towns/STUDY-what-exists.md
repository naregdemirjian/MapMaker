# What exists today: flat maps, landscapes, cities

Read at a3f55a07. FG = `src/domain/flat-ground.ts`, F = `src/domain/flat.ts`, FT = `src/ui/flat-tool.ts`, FB = `src/ui/components/FlatBuild.tsx`, FD = `src/render-engine/flat-draw.ts`, MG = `src/ui/components/MapGallery.tsx`. "Tested" = I ran it in Node on scratch data. The app was not opened. Speeds are the records', unless marked tested.

## 1. Kinds of flat map

**One data model.** Every flat map is a `map_space` row, `kind:'plane'`, with `settings.flat` = `FlatSettings` (F:206). No field says region or city. `MapKind` 'flat' | 'region' | 'city' lives only in the new-map gallery (MG:32).

| | Flat | Region | City |
|---|---|---|---|
| Default size (MG:111) | 6×4 km | 500×350 km | 20×14 km |
| Starts offered (MG:413) | yes | yes | no |
| Opens on (MG:240) | Ground | Ground | Layout |

After creation only **size** counts:
- Longer side ≥ 50 km: city makers (`CITY_MAKERS`, FB:122, 185) fold under "More makers".
- `groundCellFor` (F:189): always about 1 million cells. 4×3 km: 5 m; 500×350 km: 500 m.
- `brushFor` (F:195), `heightScale` (FG:822), `startRelief` (`flat-starts.ts`) scale by √size.
- Largest: 5,000 km across.

**Size can be changed** in Properties › This map (`flat-width`, `flat-height`; `setFlat`, F:425). Tested:
- **It cannot outgrow its original longer side** (4,000 m map → 5,000: "at most 4,010 m across"). The limit is the hidden sphere's radius, fixed at creation (`flatRadiusKm`, `camera.ts:102`). Only the shorter side can grow, up to a square.
- **The ground slides off the things.** Height 3,000 → 4,000 m moved a hill 500 m north of the building on it. Cause: things are in metres from the map's **middle**; height tiles are numbered from its **north-west corner** (FG:95, 161).

No crop, "extend this side" or anchor: not found. No test of ground on resize: not found.

What holds position or size:
- `flat_tile` i,j (also `#ground@<year>`, `#ground@fine8`); `ground.cell`
- `flat_thing.geom`; `flat_chunk` (1 km squares from the middle)
- guides; a fill's remembered outline and density paint
- the sphere's `radius_m`, and all in degrees (districts, borders and their history)
- linked maps' place and turn (`map-place.ts`, D643)
- drawing caches (`flatContentKey`, FD:220).

## 2. The ground

**Kept.** `Heights` (FG:12): cols, rows, cell, x0, y0, `h` Float32Array, year, `fine?`. Table `flat_tile` {id, space_id, i, j, data}: 64×64 cells, changed tiles only. `FlatGround` (F:172): cell, base 20, sea 0, interval, shading, contours, light, `seas[]` by year.

**Finer heights (D8017).** One level, 8× finer (region: 62.5 m), only where a small brush worked close in.
- A tile: 22 KB kept. 1,000 tiles (125×125 km): a 52 MB file, against 8.
- Refused: a whole region 8× finer (45 M cells, 180 MB of heights, about 540 MB while drawing).
- `heightAt`, waters, 3D, game export and the far view read only the coarse means.

**Ground step, "Whole land"**: `GROUND_RECIPES` (FG:601): Rolling hills, Hills and ridges, A river valley, Sea to the south/north/east/west, An island, Even ground; with Relief, Variant, "Another one", "Make the ground" (**replaces the whole map's ground**), "Height picture…".

**"Brushes"** (`GROUND_BRUSHES` FG:292; `strokeHeights` :449), with Size and Height/Depth/Strength:

| Brush | Does |
|---|---|
| Land / Sea | lifts to at least sea + rise / lowers to at most sea − rise; Roughness for the shore |
| Mountain range | ridged noise along the stroke; Detail, "Another shape" |
| Hills | rounded noise |
| Raise, Lower, Smooth, Roughen | as named |
| Flatten | to the height where the stroke began |
| Terrace | steps at the contour interval |

Live while painting; one Undo a stroke; letting go 0.12–0.3 s. All is noise: **no water-cut valleys**. No area or lasso for ground, no strokes that can be re-edited, no harbour, cliff, dune or delta tools: not found.

**Starts** (`FLAT_STARTS`): Empty, Landscape, Island, Coast, Valley, Open ground; the user's own (D646).

**Waters** are drawn things (`kind` river | lake), not ground.
- River: "Finds its way downhill" (`downhill` FG:896; 90–170 ms) or "Follows my line"; width at source and mouth; Valley depth carves (`carveAlong` :1065). Stream.
- Fill a hollow (Rises m). Draw a lake (drag or clicks).
- After ground changes misfits are ringed; "Fit the ground" (:1133, :1160).
- No tributaries, networks or deltas made: not found.

**D8001–D8012**: colours and lines by real height; steeper relief drawing; three views; shoreline and tapering rivers; brushes scaled to the map; free-hand rivers, lakes, areas; Land/Sea; range/hills; finer heights measured (built in D8017); paper grain; fit to ground; starts remade.

## 3. City making

**Kinds** (`flat-kinds.ts`): 10 lines (main 12 m, road 8, street 6, lane 4, track, path, rail, wall, hedge, trees), 16 covers, 12 buildings (house, barn, hall, warehouse, church, temple, castle, tower, mill, lighthouse, townhall, ruin), 7 names. User kinds, stamps, recipes, looks: table `flat_kind`; packs share them.

| Tool | Does | By |
|---|---|---|
| Roads › Draw | clicked points, smoothed; bridges automatic | hand |
| Street grid | a dragged rectangle | filled |
| Layout (`LAYOUTS`) | main roads in an outline: Grid, Rings and spokes, Grown along old roads, Along the shore, Mesh of motorways, Sectors | filled |
| Connect | cheapest way between points | filled |
| Buildings › Draw one / Along a road | one / rows | hand / filled |
| Fill (`FILL_TEMPLATES`, `flat-fill.ts:57`) | streets, lots, buildings in a block or area; 9 templates | filled |
| Divide, Skyline | lots; building heights by peaks | filled |
| Land, Strip, Site | areas; 12 strips (beach, quay, marina, boulevard, tram…); park, square, sports ground, school, cemetery, car park, market | hand / filled |
| Copies, Years, Guides, Choose by rule | stamps and repeats; growth between outlines; aids; edit many at once | mixed |

- **Fill's templates**: row houses; houses on lots, or in closes; blocks round courtyards; towers; old centre; walled old town; small houses on lanes; slabs. Density is painted; "like there" measures a place; "Change it" refills later, keeping hand-changed things (D407). Most: 200,000 buildings.
- **Fill's method**: one grid turned one way and bent by lot. It follows neither shapes nor contours.
- **Layout does not remember itself** (D407).
- **Along a road** (`housesAlong`, `flat-things.ts:269`): four-cornered rectangles along each piece, frontage ×0.75–1.25, depth ×0.8–1.2, uneven gaps, set back 1.5 m; skipped on water, roads, buildings.
- Roads are independent lines, **not a network**. Trees in areas are scattered when drawn, not kept. Walls are a line kind; gates only in a walled fill. Squares are the cover "yard".

**Reads the land?** Layout: sea, lakes, and slope for main roads (`steep`, `flat-layout.ts:154`). Connect: slope and water. Fill, Strip, Along a road: water only. Choose by rule can ask height and steepness. **Fill, Strip, Site, Divide, Skyline, Along a road ignore slope, and no city maker changes the ground.**

**Kept**: `flat_thing` {id, space_id, layer, kind, name, props, geom, created_seq}. Great numbers of buildings, roads, areas are packed in `flat_chunk` {id, space_id, i, j, head, data}, 1 km squares.

**Speeds**: 2.3 million buildings on 50×50 km: 165 MB file, made in 13 s, reopened in 6.6 s, dragging 41–61 fps (D391, D428); Choose by rule 175–940 ms (D429). Part exports (D430): "Only the part of the map in view" to 3D (glTF), .osm, GeoPackage; 85,276 things in 1.7–4.4 s; most 250,000 to 600,000. Kept test: `e2e/city-maps.e2e.ts` (D431).

## 4. How it is drawn

- **Views** `flat | light | terrain` change the **ground only** (FD:610–651, 1136). Close-up, Building heights and Tilted are separate ticks.
- **Looks**: topographic, old, blueprint, film, plain, and the user's own. `LOOK_PARTS` (`flat-looks.ts:17`): 24 colours and the shading's strength. Drawn marks (hachures, rose, grid, glow, grain…) are ticks. **No look changes shape or style**: roofs, lanes, pavements come from the kind.

| Zoom | Buildings (FD:1731) | Roads |
|---|---|---|
| over 6 m a pixel | packed: specks; single: boxes | least widths; small kinds vanish (`hideBelow`) |
| 1.5–6 | boxes, a little enlarged | |
| under 1.5 | true outlines; edges under 1.2 | |
| from 1.2 pixels a metre, full at 2.4 | roofs, lit from the north-west (D417) | pavements, trees, lamps, lanes (D416) |

- Large cities from afar are kept 256-pixel pictures (`drawFar`, FD:444). **No generalisation**: no merged built-up area or town sign from afar. Building textures: not found.
- **Names** (FD:1846): kind's least and greatest size; largest first; moved aside, else left out. Names run along roads once 6 px wide.

## 5. The interface

- Left "Tools" panel: Select, Choose by rule; **By hand**: Ground, Water, Land, Roads, Buildings, Symbols, Names, Pictures, Sheet; **Made for you**: Copies, Years; **Aids**: Guides; More. Makers sit inside steps (`STEP_MAKERS`, `flat-tool-state.ts:110`): Layout, Connect in Roads; Fill, Divide, Skyline in Buildings; Strip, Site in Land. Options open beside it.
- Also Properties › This map, Layers, Library, View button (top right).
- State `FlatToolState` (`flat-tool-state.ts:15`); logic FT (2,463 lines); FB (997).
- Test ids: `build-<step>`, `new-map-region|city|flat`, `new-map-width|height|create`, `ground-mode-make|brush`, `ground-brush|size|strength|recipe|relief|make`, `water-river|stream|lake|draw-lake|fit`, `land-cover`, `road-class|width`, `building-class`, `flat-options`, `flat-layers`, `map-canvas`.

`kit/lib.mjs` (build the app first; a free port each):
```
const T = await open(port, name, out, start='Landscape', seed, size, kind='region')
T.page, T.out        Playwright page (1,916×1,118); picture folder
T.shot(n), T.map(n)  picture of the window / the map
T.at(x,y)            plan metres → page pixels
T.step(id)           open a step
T.tool(patch)        set tool settings (store.flatTool)
T.clicks(pts, finish) click points, km from the middle
T.stroke(pts)        drag along points, km
T.zoom(x,y,n)        n wheel notches there
T.off(), T.close()   tool off; end.   Also exported: wait
```

## 6. Ideas not built, tried, or not wanted

- **Not wanted** (20 December, `FLAT_MAPS_LATER_PLAN.md`): drawn (vector) PDF; the shot flying down into a map; ProRes movies.
- **D383**: a whole city from painted age, density, pattern, one button. Dropped by **D387** ("the user invents, the software builds"); **D388** allows templates of common real parts. The new brief reopens this.
- **Known gaps**: a fill's lots follow one direction (D404); no fill along bent shapes (D400); roads not eased over ground (D394); density is the only painted number (D405); a fill is not refitted when a road moves (D407); no main streets from gate to gate, wall towers (D410); no city looks: heights by colour, figure-ground, night (D413); no marina berths, station buildings (D415); no lasso (D396).
- **Not kept**: templates for sheds and yards, big stores (D402).
- **Landscape plan**: strokes kept as shapes and remade; valleys cut by water; textures of woods, rock, water. Not built.
- Resizing: only D381's "up to that square". Levelling under a city: not found.

## 7. The erosion engine

`src/planet/detail/lem.ts`, routing in `detail/erode.ts`, same core as WebAssembly `detail/wasm/lem.c`.
- **Computes** over years in steps: water routing through hollows, rivers cutting and settling, slopes falling at a limit, creep, isostasy, sea as base level.
- **In** (`LemInput`): any cell graph with distances; `h` in metres, areas, runoff, uplift `U`, erodibility `K`, `held` cells, groups. `LemParams`: dt, m, G, Sc, channelCells, D, iso, iters, seaLevel…
- **Out**: `h` changed in place, water through each cell `Q`, each cell's `receiver`: a river network for free.
- **Record**: a 5 km tile 1.25 s on a core (D345); High about 3 minutes.
- **Tested: it runs unchanged on a flat map's grid.** 1,024×1,024 cells at 5, 50 and 500 m, edges held, "Hills and ridges" ground: about **0.55 s a step** (WebAssembly), plus 0.5 s once for the graph; finite everywhere. A 256×256 window should take about a sixteenth (reckoned).
- **In the way**: no grid builder in `src/` (only in `test/planet-relief.test.ts:25`); numbers are tuned for kilometres, so K, dt, Sc, creep need tuning per cell size; without uplift it only wears down; held edges need blending; it must run in a worker; the steps needed for a good look are unknown. **I did not judge its look.** `lem.ts` and `lem.c` must change alike.

## 8. Neighbours

- **Map Studio** (`docs/streams/map-studio.md:222`): flat and city maps are flat-city's, `flat-ground.ts` too. Theirs: `SmartBrush.tsx`, `BrushTip.tsx`, `sculpt*.ts`, `smart-*.ts`, `src/planet/`: using or changing the erosion engine needs agreement.
- **Looks** (`docs/streams/looks.md:98`): flat maps have looks of their own; `FlatLooks.tsx` is flat-city's.
- Shared: `MapGallery.tsx`, `map-renderer.ts`, `store.ts`, `MapView.tsx`, schema (claim in `docs/streams/CLAIMS.md`).

## Surprises and traps

1. "Region" and "city" are only presets: joining them is mostly interface work. **Size and fineness are the real barrier.**
2. Resizing exists but breaks a map (section 1): a fault today, worth mending whatever is planned.
3. A city on a region map stands on 500 m cells (62.5 m at best), and city tools read only the coarse means: levelling or slopes under streets need finer ground **and** tools that read it.
4. "Make the ground" replaces everything; nothing makes ground within an area.
5. Three √size rules (brush, height scale, start relief) must stay in step.
6. Fill remembers itself; Layout does not. Editing a generated city later needs one memory for all parts.
7. Anything new that changes the drawing must be in `flatContentKey`, or old pictures stay.
8. Kept maps must never change by themselves: new laws need a version.
9. `region-maps.ts` is about ready-made Earth maps, not these.
10. Ground, sea and things can each differ by year; a generator must say which year it writes.
