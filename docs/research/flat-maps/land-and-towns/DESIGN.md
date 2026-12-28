# Making land and towns on flat maps: how it will be built (D8021)

For the sessions that build `PLAN.md`'s steps. The plan says what the user gets; this says how the systems work,
what is kept, and what each step must not break. Facts about today's code are from `STUDY-what-exists.md` and were
looked up at a3f55a07; what is marked **(trial)** was tried in `trials/`, everything else is design, not yet run.

## 0. Rules for every step

- **Kept maps never change by themselves.** New laws take a version; a kept map keeps its drawing, its ground and
  its things until the user acts. The references of 22 December (`island0`, `small0`) and a kept city must open
  with the same hashes and pictures after every step.
- **The makers are pure functions on plain data** (ground window, lines, areas, a seed in; new things out), so they
  run in a worker and in Node tests. Every draw of chance comes from the seed and a stable key.
- **One Undo** for one act of the user, however much it made.
- **Speed marks**: a brush piece 30 ms; a stroke's last fitting 0.3 s; a square kilometre of town previewed in 2 s
  and built in 4 s (**trial**: 0.7 km², 2,900 buildings: streets in 1.2 s, all in 2.1 s, one thread); drawing 41
  frames a second or better on the largest city on record (2.3 million buildings).
- D387's seven tests, and the software's plain look (D662), for every new control.

## 1. The ground

Today: `Heights` (about a million cells from the map's size), tiles of 64 × 64 cells counted from the frame's
north-west corner, one finer level (`fine8`) that only the picture reads. Things are measured from the frame's
middle. Nothing records how the land was made.

1. **The frame and the lattice part.** `FlatSettings` gains the frame's middle (`at`, absent = 0, 0); `FlatGround`
   gains the lattice's `origin` (absent = the first frame's corner, as today). A size change moves the frame only:
   no thing, tile or chunk is rewritten, tiles may lie at negative places. Every reader that takes the frame as
   centred goes through one helper (`frameOf`): tiles, chunks, guides, remembered fills, the sheet, exports,
   linked maps' places, the drawing's caches. What a smaller frame leaves outside stays (it does today) and is
   said so; "Trim" removes it.
2. **Past the first size.** The hidden sphere is fixed when a map is made (5° either side). `setFlat` grows it
   when the longer side passes its square, and rescales in the same command the rows kept in degrees (districts,
   borders and their history).
3. **Levels.** Base, `fine8`, `fine64`, `fine512`: the same tiles and the same naming as today's `fine8`, each
   only where something wrote it. Two readers serve everything: `groundAt(x, y, want)` and
   `groundWindow(box, cell)`: the finest heights present, plus the small shapes (5) and the ground works (8) when
   switched on. `heightAt`, the waters, Connect, Layout, the town builder, 3D and the exports change over to
   them; the far view keeps the coarse means. A brush writes the level whose cell is about a twenty-fourth of its
   radius and the means above it, as D8017 does. When a grown map's base would pass 4 million cells, the base
   cell becomes eight times larger and the old base becomes `fine8`.
4. **The maker's record.** A start or "Make the ground" keeps its recipe, seed, relief and version in
   `FlatGround.maker`. The fitting brushes (2) and extending (more of the same land beyond the old frame)
   continue it. Without a record (older maps, land from a picture): the brush takes a piece of the map's own
   land from elsewhere, turned and mirrored. Not tried.
5. **The land's small shapes** (the user's decision 2). **The user judged the trial's picture "absolutely
   horrible … lumpy … way too harsh" (28 December, D8023): step C2 is built to the six rules of `BUILD-PLAN.md`
   3.4** (cut on ground eight times finer than a valley is wide; a tree of valleys by stream order; depth by
   discharge and local relief, "How worn" mild by default; hillshade from ground generalised to the screen's
   scale; calm plains; judged beside real DEM at the same cell size). What follows is the trial as it was. Two ways, settled in step C2 with a budget of two trials:
   water-cut, by the planets' engine on a window (**trial**: 256 × 256 cells in 0.6 s; valleys good on hills,
   faults on plains), or fine relief that follows the slope. Either is written as a finer level when the user
   asks (a whole map with a progress note; under a town or a close brush as needed), never by itself.

## 2. Land brushes that fit

One engine: stroke → cover → the kind's rule → fitted to the land around → waters fitted.

- **Cover.** Each cell is first moved by a wander `W` (noise of wavelength 2.2 R, strength roughness × 0.75 R),
  then measured against the stroke: so roughness is in metres on the ground, and bends the whole shape, not its
  rim. `c` is 1 in the core and falls to 0 across a wide band.
- **Sea: "the sea rises here"** (**trial**, rounds 3 and 4). The land sinks by an even amount times the cover:
  all of it in the core, a share (`arms`) in a wide weak band. The shore is then a height line of the old land:
  low ground floods far out, ridges stay as headlands, hilltops as islets. Depths are tamed to a shelf; a sea
  cell never gets shallower; pools not joined to the sea are filled.
- **Land: "the land rises here"** (**trial**, rounds 3 and 4: the outline right, the hills not yet). The hills
  are added before the shore is found: `T = r × a(c) − m × b(c)`, joined to the old ground by a smooth maximum,
  so the shore lies further out on ridges and further in at valleys. Two fields `r` were tried: hills of the
  brush's own size (lumpy) and the maker's own field (seamless at a peninsula's root at low roughness, but bare
  where the map's hills are longer than the brush is wide, and a steep shore). To build, with a budget of two
  tries in step A1: half of each; near old land the map's own seed, far out the stroke's ("Another one"); the
  wander by its two longest waves only; a gentler rise from the shore; the height by the brush's width; pools
  filled after land strokes too.
- **A bay's side arms need valleys that run to the coast.** On land without them (today's starts have closed
  hollows) a wider sink only widens the bay. Arms come from "Worn by water" first, or are painted.
- Land left between a sea stroke and the map's edge stays: the brush gets "and all beyond it" under More.
- **In pieces.** What the rules need from the land around (its heights' broad maximum and median) is blurred
  once when the pointer goes down; a piece of the stroke then changes only cells within its band. If a piece
  cannot be fitted in 30 ms, the plain form is shown while painting and the fitting is done on letting go.
- **The last stroke stays live.** Kept in memory: kind, points, size, numbers, seed, the tiles as they were. A
  changed number or "Another one" re-forms it from those tiles. The next stroke or another tool settles it.
- **Kinds are rules of the same engine**: Range (today's ridge along the stroke, its feet fitted; "Worn by
  water" runs the engine of 1.5 on the stroke's window), Hills, Valley (a floor falling along the stroke, sides
  taken from the land), Plain (relief lowered toward the land's broad level, not to one height), later Cliff,
  Plateau, Canyon, Crater, Dunes, and the user's own piece of land as the field `r`.
- **Waters** the stroke touched are fitted again with today's routine, in the stroke's Undo.
- Today's ten brushes stay as they are; Land and Sea get the switch "Fit to the land around" (on for new work).

## 3. The street net

Roads stay ordinary lines. The net is **read from them, not kept**: `netOf(lines in a box)` splits lines where
they cross or touch (ends within reach are joined: `joinEnds` does it for fills today) and gives junctions,
stretches between them (thing, from, to, kind, width) and the blocks they enclose. Cached by the chunks' content.

Used by: the builder (joining on, blocks), the drawing (clean junctions), hand edits (a dragged junction moves
every line that ends there, in one command; a line drawn across others is joined), Fill's "block between
streets", exports. The pen snaps a line's end onto a line within 8 pixels.

## 4. What a town is, in the data

- **A part is a remembered fill, widened.** Today a fill keeps its outline, template, numbers and seed in a row
  beside the ground (`Filled`, D407); its things carry `props.fill` until changed by hand. A part adds: its town,
  its way of building, the name typed, its state (sketched, built, yours), the builder's version, and the places
  cleared by hand. A fill made before is a part of the first version and keeps its own engine.
- **A town** is a row of its own: name, the usual way, seed, ground works on or off.
- **Marks** (a road out, the market, a wall's line, a landmark, keep clear, the water front) are things on a
  layer of their own that belong to a town.
- **Built things** carry their part and a **stable key**: a street's from its part, stage and place in the order
  of making; a plot's from its street, side and number; a building's from its plot. A thing changed by hand
  becomes the user's own as today, and remembers which part it came from, so it can be given back.

## 5. The builder

| Stage | Method | Builds on |
|---|---|---|
| 1 Site | on a window of 4 to 8 m cells: slope, water, the shore, where building is allowed | `groundWindow` |
| 2 Main streets | cheapest ways between the marks, the gates (where roads come in), the market and the water front; the most important first; each way laid makes its cells cheaper, so ways share | `connectWay` (reads slope and water today) |
| 3 Side streets | by the way's pattern. **Tangled**: blocks cut again and again, each cut about square to the longest side, moved and bent by lot, ending on other streets; along the height lines where the slope passes a limit. **Grid**: a lattice turned to the nearest main street, bent with the ground, streets over the limit dropped or made steps. **Along the slope**: streets on the height lines a plot row apart, joined by short steep lanes. **Ribbon**: none. **Closes**: loops and dead ends from one street | the net; `cutRing` |
| 4 Plots | stepped along each street as it bends; width by the way's spread; depth to the block's middle; corners first; leftovers joined to neighbours; a back lane where a block is deeper than two plots | `lotsOf` |
| 5 Buildings | a type by the way's mix and the place (corner, main street, market, edge); the footprint by the type's rule; landmarks get a plot of their own first, by their rule (by the market, by the water, on the height) | Fill's numbers; stamps |
| 5b Houses first | villages and farms: places by a score (gentle ground, near water but above it, near the others, near the way in), a yard each; then paths by cheapest ways from each door, sharing; fields after | `connectWay` |
| 6 Edges | wall along the eased outline, towers at corners and at a spacing, gates where main streets pass; quay where a harbour part meets water, piers square to it; bridges; gardens and fields | `flat-walled.ts`, Strip, Site |
| 7 Ground works | section 8 | |

A preview is stages 1 to 3 only. The market, the gates and the water front the builder chose are shown in the
preview as marks the user can move before building.

**What the trial taught** (`trials/town/NOTES.md`; a throwaway builder, 2,900 buildings on the app's heights):

- **Plots must be cut from the blocks' true shapes**, not by walking along streets: walking left long empty
  strips inside blocks and cannot tell where another lane is needed. So stage 4 works on the net's blocks (3).
- **The net needs rules of its own**: no thin triangles, a least block size, no tiny loops; main streets smoothed
  against the land (the path search's 15 m grid showed as wiggles).
- **The wall's line comes before the streets**, with a lane inside it for lanes to end on; a gate for each road
  that comes in.
- **Each part keeps its own seed and its joins on its edge**: this is what let one part be built again with
  everything else identical. Keep it.
- **Where the land is too steep for what is asked, say so and offer to ease the land**; the trial let 660 m of
  27 km of street pass its limit in silence.
- A harbour needs land that comes down to the water: the coast brush's weak wide band (2) is that.

## 6. Rebuilding, with hand work kept

- **Scope**: one part, or a lasso inside it. **Fixed**: locked things (D395), the user's own things inside, the
  neighbours' streets at the seam, the cleared places.
- **Flow**, one command: the part's own things out; build with the fixed as given (streets seeded into stage 3,
  buildings and cleared places cut out of stage 4); seams joined; plots under the least size joined to
  neighbours.
- **The same wishes give the same town**: tested by hash. A changed number moves as little as its key allows.
- **Re-flow after a hand edit** (step D1): only the blocks that touch the changed street are plotted again.
- "Another one" is the seed plus one. "Make it yours" takes the part's mark off its things.

## 7. Ways of building

A way is Fill's `Recipe` (kept: its numbers were measured in real cities, D388) plus: the pattern, the slope
rules, the plots' spread, the mix of building types with their footprint rules, storeys and roofs, landmarks,
edges, the strength of ground works, the style, and the words that call it. Kept where recipes are kept today,
so they travel in packs.

- **Three depths**: the list; four plain controls (Density, Order to Tangle, Plot size, Height) that each move
  several numbers; "More", the full sheet in folded groups.
- **Words**: each way lists the names that call it; a name the user gives a part is remembered with its way.
- **A settlement template** is a rule that lays parts out by the land (harbour at the water, market where roads
  meet, castle on the height, outskirts along the roads) and gives them as a proposal.
- **A template's test is D388's**: its result measured inside its real examples' ranges, and looked at beside
  them at one scale.

## 8. Ground works

Targets are worked out from a part's streets and buildings: a street's long profile smoothed under the limit of
its kind, level across its width, shoulders easing into the land; a building's pad level with its street front;
squares and quays level; a wall line where a step is higher than the room for a bank. They are blended into a
window of the part's level and **kept as differences** in the part's own tiles. (**Trial**: one pad a house on
5 m cells came out dimpled. So: a level of about 1 m under a town, pads joined by the row into terraces, and only
streets, squares and quays written into ground of 5 m and coarser.) `groundWindow` adds them. They
are made again when the part's streets or buildings change, removed with the part, and left out when switched
off: the land under them is never written.

## 9. Drawing

| Size on screen | Buildings | Streets |
|---|---|---|
| under 0.4 m a pixel | roofs with ridges and hips by the footprint's shape, lit and shaded by the ground's one light, shadows by height, yards, trees | casing, pavements, lanes (today's) |
| 0.4 to 2 | lit roofs made simple, short shadows | casing |
| 2 to 6 | footprints; rows kept; the smallest enlarged, not dropped | by rank |
| 6 to 25 | blocks tinted by how built they are | main streets |
| over 25 | the built-up area; then a town's sign and name | roads between towns |

- The built-up area must be drawn without opening the buildings: a small picture of "how built" is kept with
  each chunk when it is packed.
- **Style**: a kind names roles (roof of tile, slate, thatch, flat; wall; yard); a look gives each role its
  colours and manner; a part may overrule. Each building's tone and roof are drawn by lot from its key, inside
  its part's range.
- Caches are keyed by the content, the band and the look (`flatContentKey`).
- A kept map draws as today until the user picks a new look: the drawing's version is kept with the map.

## 10. Neighbours and shared files

- The planets' water engine (`src/planet/detail`) is Map Studio's: it is **called, never changed**, and its use
  is agreed with that area before step C2.
- `MapGallery.tsx`, `map-renderer.ts`, `store.ts`, `MapView.tsx` and the schema are shared: changed as little as
  needed; numbers only one may hold are claimed in `docs/streams/CLAIMS.md`.

## 11. Modern cities, the metropolis, the future (D8022; rounds F, G, H of `BUILD-PLAN.md`)

Design, not run, except where a measurement is named.

- **Quarters.** `netOf` (3) gives the faces of the main-road net inside a part: the quarters (0.5 to 2 km² where
  main roads lie 0.7 to 1.3 km apart, as measured in 24 real cities). The builder of section 5 runs **per
  quarter from step B2 on**: seed = the part's seed and the quarter's stable key (its place in the main-road
  plan); where side streets may join a main road is worked out **from the road alone** (points along it by the
  larger of its two sides' block lengths, drawn from the road's key), so two neighbours match without reading
  each other. This is what makes background building, any order, and one quarter rebuilt alone possible.
- **The main-road plan is remembered.** Layout's result (`flat-layout.ts`, six layouts) forgets itself today
  (D407). It becomes a row like a remembered fill: outline, layout, numbers, seed, what was dragged or deleted.
  Roads are routed by `connectWay` with each kind's slope limit; a `RoadClass` gains `slope` (steepest), `cut`
  (the most cutting or bank before a bridge or tunnel) and, per pair of ranks, `meets: join | over | ramps`.
  A moved main road marks its quarters `stale`; nothing is refitted until the user says.
- **Ways for the ten families** take Fill's recipes (`FILL_TEMPLATES`: rows, lots, closes, courts, towers, lanes,
  slabs; old, walled) as their numbers; plots come from stage 4, not Fill's one grid. Sheds and big stores
  (D402, not kept: one number for the big against the small): footprints from two groups, tested as D388 asks.
- **Paints.** D405's density grid (96 cells along the longer side) and Skyline's peaks become two fields a way
  reads through `fieldAt(x, y)`: plot size, storeys and the type mix are functions of them, per way.
- **The store for great cities.** **Measured** (28 December, `trials/scale/NOTES.md`): 9.27 million buildings
  on 100 × 100 km: `project.db` 671 MB, the page 3.5 GiB, reopened in 13.5 s, 54 to 61 frames a second; 11.0
  million is saved and cannot be reopened (`snapshotJson` joins the project into one JSON text: 538.6 million
  characters against the engine's 536.9). Today every packed square is a row of `flat_chunk`, all are sent in
  that one text and all stay in memory as packed text (`chunksOf`). Step G1: a map over a set number of packed things leaves its squares out of the opening text and reads
  them by key from `project.db` (a call of its own on the server), loaded for the
  view plus a margin, dropped by least recent use under a memory budget; the summaries (how many, which sorts,
  the small "how built" picture) stay in memory for the far view. Maps below the limit are written exactly as
  today (byte for byte).
- **Background building.** A queue of quarters ordered by distance from the view's middle; `cores − 1` workers;
  each job is pure (ground window, the quarter's border, the part's way and seed in; things and ground-work
  differences out) and is committed as one packed write. The whole "Build" is one Undo (it drops the quarters it
  built). A quarter edited or re-queued while it waits is cancelled. The queue is kept with the town, so it
  carries on after reopening.
- **Far drawing.** Built squares from their kept small pictures (D391); unbuilt quarters as a tint from the plan
  (way and density), so the far view is whole from the first moment and changes little as quarters fill.
- **Levels in the builder.** A part may name a level (D393's levels): its things carry `lvl`; a deck is a ground
  work of its own kind (a platform at a set height, drawn with its edge and shadow), so `groundWindow` for that
  part answers the deck's height and the land below is untouched.
- **Ways from nothing, and "like there" for ways.** A pattern is numbers (family: lattice, radial, hexagonal,
  line, tree, none; angle, spacing, bend, jitter); a building shape is a rule (box, L, ring, round, six-sided,
  stepped, a drawn outline) with its sizes. "Like there" (D408 measures a fill's numbers from a place) is widened
  to measure the street pattern (block sizes, angles, share of four-way crossings, dead ends) with the tool of
  `docs/research/city-maps/real/measure.py`'s kind, and fills a way's sheet with what it found.
- **Symmetry in the Town tool**: D399's guides give the copies; parts painted in one slice are kept once and
  shown in the others until "Make separate".
