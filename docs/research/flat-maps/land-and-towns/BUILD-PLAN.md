# Flat maps: land and cities at every size and in every era. The whole plan (D8022)

28 December 2026. **Nothing in this plan was built when it was written; building began that evening.** It gathers this morning's plan (D8021) into one paper
and adds what you asked next: modern cities, cities as large as greater Tokyo, and cities of the future.

## In short

- **One kind of flat map**, from 1 km² to far more than 10,000 km², its size changed at any time.
- **Land is made with brushes that fit.** You paint sea, land, a range, a valley, a lake; the software forms it
  from the land's own shapes, so nothing gives the edit away.
- **Every settlement is made the same way**: paint where it is, name its parts, mark what matters, preview,
  build, then change anything. A hamlet, a walled town, a modern city, a metropolis, a city that never was.
- **What you meant is kept beside what was built.** So any part can be built again another way, and your hand
  work stays.
- **The town is one with the land**: streets find their way over slopes, the ground under them is eased, and the
  easing is a layer you can switch off.
- **Modern cities**: the app already holds the raw pieces (main-road layouts measured in 24 real cities,
  building patterns tested beside 31 real neighbourhoods, heights, levels, bridges and tunnels). They are
  separate tools that ignore the terrain. The plan joins them into the Town tool on real ground and adds
  railways with stations, the large sites and the look.
- **A metropolis**: greater Tokyo is 8,500 km² of built-up land and about 10 million buildings. Measured today: the app as it is
  holds and draws 9.3 million buildings on 100 × 100 km at 54 to 61 frames a second, but at 11 million the
  project is saved and cannot be opened again (sheet 8). The plan: built in the background, nearest your view first; kept by the square kilometre and read only where
  you look; drawn from afar without opening the buildings.
- **The future**: the software brings no ideas of its own (your rule of 10 December). It gives patterns by
  numbers, any height and level, very large structures, symmetry, and "like there": draw one piece your way and
  the software builds the rest in its manner.
- **Ten steps in about a week come first** (part 4); the full list of 40 stays as the store for later.
  Your four decisions are in part 6; building started on 28 December.
- **Checked**: today's tools in the app, three trials with pictures, and the app's size limit measured today.
  **Guesses**: how long the steps take, and whether built towns will pass for real ones (part 5).

How to read this paper: part 1 is the proof that nothing you said was left out. Part 2 is how you will work.
Part 3 is how each system works. Part 4 is the week's ten steps, then the full list. The pictures are at the end.

## 1. Everything you asked, and where it is answered

| # | Your words | The answer | Part | Steps |
|---|---|---|---|---|
| 1 | "almost downright impossible to make a large scaled city from scratch … especially along the terrain" | The Town tool builds from painted areas on the real ground | 2.4, 3.7 | B1 to B5 |
| 2 | "small villages … manual creation of almost every building, or road" | Village: houses placed by the land first, paths follow | 2.3, 3.7 | B2 |
| 3 | "the buildings are all just based on the roads" | Plots are cut from the true shapes of blocks; houses first where streets do not lead | 3.7 | B2 |
| 4 | "even on a flat map with no landscape at all" | The same builder on level ground; the land only adds to it | 3.7 | B2 |
| 5 | "region maps and city maps aren't 2 different map types" | One "Flat map"; every tool at every size | 2.1, 3.2 | A3 |
| 6 | "as large as he wants … extend it further or shrink it" | Any side moved, past the first size; more of the same land is made | 3.2 | A3, C3 |
| 7 | "the city needs to be one with the region" | Streets routed over slopes; a town can stand on a 500 km map on fine ground of its own | 3.2, 3.7 | B2, C1 |
| 8 | "make some areas flat just for the city … too manual" | Ground works: eased streets, terraces, level squares and quays, made by the software | 3.9 | B4 |
| 9 | "This is also fantasy" | Nothing in the tools belongs to a time or a world; kinds, names and ways are yours | 3.8, 3.13 | D4, H1 to H5 |
| 10 | "highly editable templates, or procedurally generated stuff that we can customise" | Ways of building at three depths; every number open; saved as yours | 3.8 | B2, D4 |
| 11 | "choose how it is procedurally generated" | Pattern, plots, building types, edges and chance are separate choices | 3.8 | B2, D4 |
| 12 | "I kinda draw it, and it generates some parts" | Paint the town; preview; Build | 2.4 | B2, B3 |
| 13 | "label some different parts … uses that as help" | A part's name calls a way of building; your own words are learnt | 3.6, 3.8 | B3 |
| 14 | "one bit, up in the north, generated a different way … or add onto it" | One part rebuilt alone; seams join; paint more and the town grows | 3.10 | B5, D2 |
| 15 | "even if I don't want to manually draw it … based off a template" | Click a place, pick a settlement template: its parts are proposed on your land, then built on your word | 2.4, 3.8 | D3 |
| 16 | "edits aren't just sliders, or just brushes" | Fourteen kinds of change (2.8) | 2.8, 3.10 | B5, D1 |
| 17 | "doesn't just look like its repeating" | Each building varies by rule inside its part's range; plots unequal as real ones | 3.7, 3.14 | B2, A4 |
| 18 | "change the look of everything easily" | Looks restyle whole towns; a part can overrule | 3.14 | D5 |
| 19 | "the graphics, the building, the art, the aesthetic needs great improvement" | Drawn by size on screen: lit roofs, shadows, footprints, blocks, built-up area | 3.14 | A4, D5, F6 |
| 20 | "a harbour … looks like it was originally the coast" | The Sea brush lets the land sink: the shore is the land's own | 2.2, 3.3 | A1 |
| 21 | "a realistic small island … not a button … like a brush" | The Land brush raises land with hills of its own before the shore is found | 2.2, 3.3 | A1 |
| 22 | "several types of brushes or modifiers" | Eleven kinds of land brush and your own; roughness, age, shore, band, worn by water | 3.3 | A1, A2, C4, E2, E3 |
| 23 | "organised and simple UI … expands … toggleable advanced menus" | Two to four controls; More; Advanced | 3.15 | every step |
| 24 | "lakes, rivers, valleys, plains, mountains, coast lines" | A brush for each, and waters that make themselves | 2.2, 3.3, 3.4 | A1, C4, C5 |
| 25 | "1km squared, or even 10,000km squared or more" | Ground in levels, finer only where work is done | 3.2 | C1 |
| 26 | "used by professionals … no friction … as manual as the user wants" | Every built thing is an ordinary thing; the tools by hand stay and are mended | 2.9, 3.16 | A4, B1 |
| 27 | "not necessarily just medieval but also future, and modern" | Old towns, the ten families of real modern fabric, your own for the rest | 3.8 | B2, F1, H1 |
| 28 | "modern cities and all the likes" (today) | Round F | 2.5, 3.11 | F1 to F6 |
| 29 | "as big as the entirety of the tokyo metropolitan area" (today) | Round G, with the size measured first | 2.6, 3.12 | G1 to G5 |
| 30 | "And of the future?" (today) | Round H | 2.7, 3.13 | H1 to H5 |
| 31 | "and more" (today) | Countryside, covers that fit, eras as packs, worn by water (round E); the list "Later, if wanted" (part 4) | 4 | E1 to E4 |

## 2. How you will work

### 2.1 The screen

- One **Flat map** in the gallery. Sizes are presets (village, town, city, region, your own), not kinds.
- Tools on the left in four groups: **Land, Water, Town, By hand.**
- Every tool opens with two to four controls. **More** opens the rest. **Advanced** opens every number.
- **Another one** wherever chance plays a part. Everything is previewed before it is made. One Undo takes back
  one act, however much it made.
- A brush opens at a size that fits what you see, not the whole map.

### 2.2 Land. Example: the sea in the west, and a harbour bay

1. Make a flat map. Pick a size. Pick a start ("Sea to the west"), or even ground.
2. Take the **Sea** brush and paint the bay.
3. Let go. The shore forms from the land's own ridges and hollows. A band around the stroke is reworked. Rivers
   and lakes it touched are fitted again.
4. While it is the last stroke, **Roughness**, **Depth** and **Another one** re-form it.
5. Under More: the kind of shore (beach, rock, cliff, marsh), the width of the band, old or young, keep towns dry.

The same way for everything else:

| You want | You take | What the software does |
|---|---|---|
| An island, a peninsula, a filled bay | Land brush, in the sea | raises land with hills of its own, then finds the shore: capes on ridges, coves at valleys |
| Mountains | Range brush | a ridge along your stroke, its feet fitted to the land; "Worn by water" cuts its valleys |
| Hills, a plain | Hills, Plain | more or less relief, toward the land's own broad level |
| A valley | Valley: paint its line | a floor falling along the stroke; the sides are the land's |
| A lake | Lake brush | a hollow that fits, filled to its rim, with its outflow |
| A river | River brush | follows the lowest way near your stroke, to the sea or a lake |
| All the streams of an area | "Rivers of this land": paint the area | the streams the ground implies appear and join |
| A cliff, a plateau, a canyon, a crater, dunes | their brushes | the same fitting |
| A piece of land you like, elsewhere | "Copy this land" as a brush | painted in, fitted the same way |
| A plain cut, as today | Raise, Lower, Smooth, Flatten, Roughen, Terrace | stay; "Fit to the land around" can be off |

### 2.3 A village

1. Paint where it is.
2. Pick **Village**.
3. Preview: houses stand where the land suits (gentle ground, near water but above it, near the way in), each
   with a yard; paths join the doors.
4. Build.
5. Change: push the edge, Another one, drag a house (its yard and path follow), add a house by hand.

### 2.4 A town, in six moves

1. **Paint where the town is.**
2. **Name its parts, if you like.** A name calls a way of building ("harbour", "old town", "market", "farms").
   Your own words are learnt ("the Warrens"). An unnamed part takes the town's way.
3. **Mark what you care about, if you like**: roads that leave, the market, a wall's line, a landmark, a place
   to keep clear.
4. **Preview, then Build.** Streets show first as a sketch. Build makes ordinary things.
5. **Change any part**: another way, other numbers, Another one, a pushed edge. Only that part is rebuilt.
6. **Work by hand as far as you want.** "Make it yours" freezes a part for good.

With no drawing at all: **click a place and pick a settlement template** (a village, a port town, one of your
saved towns). Its outline and parts are proposed as the same editable areas, laid by the land: the harbour at the
water, the market where the roads meet. You adjust or accept; then Build.

### 2.5 A modern city (say 40 km across)

1. **Outline the city.**
2. **Main roads.** Draw them, connect points, or pick a layout for the whole outline or for one part: a grid,
   rings and spokes, grown along old roads, along the shore, a mesh of motorways, sectors. They are laid on your
   ground: slanting up slopes, bridges over water, tunnels and cuttings where you allow. The layout stays
   changeable: its numbers, a dragged ring, a deleted road.
3. **Railways.** Draw or connect a line; "a stop every … m"; its level (on the ground, raised, under ground).
4. **Parts.** Paint and name: "centre", "old town", "row houses", "blocks", "towers", "houses with gardens",
   "estates", "works", "port". Each name calls one of the ways measured from real cities, or one of yours.
5. **How dense, how high.** Paint it, or click where the city peaks.
6. **Sites.** Outline a place and pick what fits: park, square, sports ground, school, cemetery, car park,
   market; new: rail yard, quay with sheds, works, big store with car park, campus, airfield.
7. **Preview, then Build.** What you look at is built first; the rest follows in the background.
8. **Change anything** (2.8).

### 2.6 A metropolis the size of greater Tokyo

The same eight moves. Only the software's work differs:

- The plan (outline, parts, main roads, railways, paints) is always whole and shown at once, at any size.
- Building runs in the background, one quarter between main roads at a time, nearest your view first. You go on
  working meanwhile. A note says how far it is. "Build all now" tells the time and the file's size first.
- From afar the city is drawn without opening its buildings; unbuilt quarters are drawn from their plan.
- Only the squares you look at are held in memory.
- The ground becomes finer under each quarter as it is built, and only there.

### 2.7 A city of the future, or a place that never was

1. **Make your kinds**: a line, a building, a ground cover (name, look, sizes, level). Or copy one and change it.
2. **Either draw one piece your way** (a block, a ring, a cluster) and say **"Build this part like there"**: the
   software measures your piece (street pattern, plot sizes, building shapes, heights, spacing), shows every
   number, and builds the part in its manner.
3. **Or make a way of building from nothing**: a pattern by numbers (grid at any angle, rings and spokes,
   hexagons, one line, a tree of branches, none), plots, building shapes (box, L, ring, round, six-sided, stepped,
   an outline you draw), heights, a mix of your kinds.
4. **Guides and symmetry**: paint one slice and it repeats round the centre; a pattern follows a circle, a
   spiral, a line you drew.
5. **Levels**: put a part on a deck above ground or water, or under ground. Streets and buildings follow; the
   side view shows the cut.
6. **Very large structures**: a part built as one building, with courts and ways through it.
7. **Save it** as your template; share it as a pack.

The software never names or invents these. A "sky dock" is a kind you made; the software only repeats it.

### 2.8 Changing a built town: fourteen kinds of change

| Change | For |
|---|---|
| A pen: draw a street, a wall, an outline | adding by hand; it joins the net, the plots beside it re-form |
| Drag a junction, a street, a building, a landmark | the plots along it re-form; a landmark makes room for itself |
| Push or paint a part's edge; split or join parts | the town grows or a part shrinks |
| Town brushes: denser, bigger plots, higher, greener, older, clear, fill | change by feel over any area |
| Another one, on a part, a block, a street's sides, one house | the same wishes, another chance |
| Another way of building on a part or a lassoed piece | "generate the north another way" |
| The way's numbers; under Advanced its full rules | exactness |
| Stamps: a landmark or a group you saved | the plots make room |
| Choose by rule (exists) | change many at once: "streets narrower than 8 m here" |
| Like there (exists for fills) | build this part as that one of yours is |
| Keep this (a lock); Make it yours | protect one thing; freeze a part |
| Years (exists) | growth and change over time |
| Symmetry and guides | planned and made-up forms |
| Move a mark (the market, a station, a gate) | the main streets are sketched again for your yes |

### 2.9 By hand, all the way

Every street, house, wall and tree the software builds is an ordinary thing: selected, moved, reshaped, deleted,
locked. The pens, stamps and the single-building tool stay. Their faults found on 28 December are mended in the
first rounds: the sliver houses, the bar that swallows the next drag, the wall with no gates.

### 2.10 Any size

- Grow or shrink a map by any side. The ground stays under the things. New ground is more of the same land.
- A town on a 500 km map is painted like any other. From afar it is a sign and a built-up area; close in, its
  streets and roofs. The ground under it becomes as fine as on a small map, and only there.
- A region can hold many towns. Each is built when you ask, or as you come near.

## 3. The systems

What exists in the app today is named as it is on screen. How each is programmed, for the building sessions:
`DESIGN.md` beside this paper.

### 3.1 The one idea

**A thing on the map has two sides: what you meant, and what the software built from it.** What you meant is a
shape, a name, a way of building and a roll of the dice. What was built is ordinary things: heights, water,
streets, houses. The first side is kept, so the second can be made again: another way, in part, with your hand
changes kept. The app does this today for one tool only (a fill remembers how it was made). The plan makes it
the rule for land strokes, main roads, parts, towns and ground works.

Three laws follow, and every step is tested on them:

- **A kept map never changes by itself.** What is built is stored as built. A new version of a builder is used
  only when you build again.
- **The same wishes give the same result**, tested by comparing every thing.
- **Yours wins.** A thing you changed or placed is yours; a rebuild leaves it and builds round it.

### 3.2 The ground at every scale

Today: every map has about a million heights whatever its size (5 m apart on a 5 km map, 500 m on a 500 km map),
and one finer level that only the picture reads. Things are measured from the map's middle, heights from its
corner: that is why a size change slides the land from under the houses.

- **The frame and the ground part.** A size change moves the frame only. No height and no thing is rewritten.
- **Past the first size.** The map's hidden globe grows with it.
- **Levels.** Each level is eight times finer than the one above, kept only where something was made. A 120 km
  map: 120 m, 15 m, 2 m, 0.25 m. **Everything reads the finest ground there is**: waters, routing, the builder,
  3D, exports. (Today only the picture does.)
- **The land's record.** A map remembers how its land was made (start, roll, relief), so brushes and extending
  can continue it.
- **The land's own small shapes** (your decision 2): valleys cut by water, made to the rules of 3.4. Made when
  you ask.
- **Ground works** are a layer on top (3.9).

### 3.3 Land brushes that fit

One engine for all: your stroke, a soft cover round it, the kind's rule, a fitting to the land around, the waters
fitted again.

- **Sea: "the sea rises here."** The land sinks by an even amount under the stroke and by a little in a wide band.
  So the shore is a height line of the old land: low ground floods, ridges stay as headlands, hilltops as islets.
  Tried: one broad stroke made a coast that passes for the map's own (sheet 2).
- **Land: "the land rises here."** Hills are added before the shore is found, so the outline follows them. Near
  old land the map's own hills run on across the old shore. Tried: the outline is right, the hills are not yet.
- **Roughness is in kilometres**, and bends the whole shape, not its rim.
- **The last stroke stays live** until the next one.
- **In pieces while painting**: each piece of a stroke changes only its own band. If a piece cannot be fitted in
  a thirtieth of a second, the plain form shows while painting and the fitting comes on letting go.
- **Kinds**: Sea, Land, Range, Hills, Valley, Plain; then Cliff, Plateau, Canyon, Crater, Dunes; then your own
  piece of land.
- **Modifiers** (More): size of the detail, width of the band, old or young, kind of shore, worn by water, keep
  towns dry, and all beyond the stroke to the map's edge.
- **Covers that fit**: wood, marsh, sand, rock and snow painted by rule (by height, slope, water), with your
  numbers.

### 3.4 Water

- **Fitted again** after every land stroke, in the same Undo.
- **Rivers of this land**: the streams the ground implies, joined into rivers; never straight for long, never
  through a lake, always to the sea, a lake or the map's edge.
- **River brush, Lake brush, deltas at mouths.**
- **Worn by water**: the planets' own water engine cuts valleys into painted land. It belongs to the Map
  Studio's area: it is called, never changed.
- **The first trial of it (sheet 7) is not good enough: your judgement of 28 December, and it stands.** The
  valleys are lumpy, like rows of beads; they are far too strong for what they are; they are all one size.
  The causes: the engine ran with the planets' settings on cells as wide as the valleys themselves, so a valley
  is one or two cells and a ridge a rounded sausage; every slope got a gully of the same depth; and the relief
  shading draws every small dent at full strength.
- **The rules it must now be built to:**
  1. **Sharp.** Valleys are cut on ground at least eight times finer than the valleys are wide. A valley has a
     V with a stream line at its bottom; a ridge has a crest; slopes are even between them. No beads, no steps.
  2. **A few large, many small.** Valleys form a tree: a main valley, side valleys, small gullies, each smaller
     and shallower than the one it joins. Never a comb of equal gullies.
  3. **As strong as it matters.** A valley's depth follows the water that runs in it and the height of the land.
     One control, "How worn", starts mild. Small gullies are shallow.
  4. **Drawn by its size on screen.** The shading is made from the ground as it reads at that zoom. From afar
     only the main valleys show; small ones appear as you come near. A small shape never shouts from afar.
  5. **Level ground stays calm**: a river with bends in a wide floor, no grooves.
  6. **Judged beside real land.** Real hills from real height data, at the same cell size, drawn by the app's
     own terrain view, side by side with ours at three zooms. Measured too: how many valleys a square kilometre,
     how steep the slopes, inside the real range. Your eye decides.
- If it does not pass after two tries, it is left out, and hills stay smooth and plain.

### 3.5 The street net: classes, levels, rail

Today each road is a line of its own. Lines have kinds: main road (12 m), road (8), street (6), lane (4), track,
path, railway, wall, hedge, and your own. A kind has a width, a rank, a look, a level, and what it does at water
(bridge, tunnel, nothing).

- **The net is read from the lines as drawn**, yours and built alike: junctions, the stretches between them, and
  the blocks they enclose. It is not kept apart, so it can never disagree with the map.
- **How two kinds meet** is a setting of the kinds: they join (a junction), one passes over or under (no
  junction), or they join by ramps (a motorway and a road).
- **Each kind has a steepest slope** (a motorway about 5 %, a main road 8, a street 12, a lane 15, steps 50, a
  railway 2.5). Routing obeys it. Where the land is steeper, the way takes a cutting or a bank up to a height you
  set, then a bridge or a tunnel.
- **Stops along a line**: stations every so many metres, as things of your kind.
- **Levels**: ground, raised, under ground, and your own (they exist today for things drawn by hand). Built
  streets and buildings can lie on any.

### 3.6 What a settlement is, in the data

| Level | What | Kept or worked out |
|---|---|---|
| Town | name, usual way of building, roll, ground works on or off | kept |
| Main-road plan | the layout picked, its numbers, what you dragged | kept (today a layout forgets itself) |
| Part | outline, name, way, roll, state (sketched, built, yours), places you cleared | kept (today's remembered fill, widened) |
| Marks | market, gate, road out, station, landmark, keep clear, water front | kept, as things |
| Quarter | the ground between main roads inside a part, 0.5 to 2 km² | worked out; the unit of building, storing and loading |
| Block, plot | between streets; along streets | worked out when built |
| Streets, buildings, walls | ordinary things, each with a stable key and its part | kept as built |
| Paints | how dense, how high | kept (density exists) |

### 3.7 The builder

Each stage is seeded and repeatable. A part can be built alone. A quarter can be built alone.

| Stage | What | How |
|---|---|---|
| 1 Site | slope, water, shore, where building is allowed | read from ground of 4 to 15 m |
| 2 Main streets | from your marks to the market, the water, the gates | cheapest ways over the terrain; a street climbs slanting, follows valleys; ways share their course; smoothed against the land |
| 3 Side streets | by the way's pattern | **tangled**: blocks cut again and again, about square to their long side, bent by lot; **grid**: a lattice turned to the nearest main street, bent with the ground; **along the slope**: streets on height lines, joined by short steep lanes; **closes**: loops and dead ends; **ribbon**: none. Rules against thin triangles, tiny loops, blocks too small |
| 4 Plots | from each block's true shape | widths by the way's spread; depth to the block's middle; corners first; a back lane where a block is too deep; leftovers joined to neighbours |
| 5 Buildings | a type by the way's mix and the place (corner, main street, market, edge) | the footprint by the type's rule; square to the street as real ones are (85 to 100 %); landmarks get their plot first |
| 5b Houses first | villages, farms, and any way not led by streets | places by a score with your numbers (gentle ground, near water, near the others, near the way in); a yard each; then paths by cheapest ways; fields after |
| 6 Edges | wall, towers, gates; quay and piers; bridges; gardens and fields | the wall's line is laid before the streets, with a lane inside it; a gate for each road that comes in |
| 7 Ground works | 3.9 | |

- **Quarter by quarter.** Main roads split a part into quarters. Where side streets may join a main road is
  settled by the road itself, so two neighbours match without knowing each other. This is what lets a metropolis
  be built in any order, in the background, and one quarter be changed alone.
- **Where the land is too steep for what you asked, the software says so** and offers to ease the land. The
  trial let 660 m of street pass its limit in silence.
- The trial (sheets 3 to 6): five named parts, a market and three roads became 2,900 buildings, 29 km of
  streets, a wall with towers and gates, a quay with piers and 53 farms in 2.1 seconds.

### 3.8 Ways of building

A way of building is a sheet of numbers and rules: the street pattern, the slope rules, the plots' spread, the
mix of building types with their footprints, storeys and roofs, the landmarks, the edges, the strength of the
ground works, the style, and the words that call it. It builds on today's Fill recipes, whose numbers were
measured in real cities.

| Family | Ways | State today |
|---|---|---|
| Old | old town inside a wall, old centre, village, hamlet and farms, harbour, castle and its town | walled old town and old centre exist as fills (measured in 15 real walled towns); the rest new |
| Modern, the ten real families | row houses; row houses and flats in long blocks; blocks round courtyards; towers on a grid; houses on plots on a grid; houses on plots in closes; small houses on narrow lanes; slabs and towers in open ground; sheds and yards; big stores and car parks | seven exist as fills, each tested beside real places; long blocks have none yet; sheds and big stores were tried and not kept (a few giants among many small need two size groups: the new idea) |
| Edges and sites | quay, marina, beach, boulevard, tram street; park, square, sports ground, school, cemetery, car park, market | exist (Strip, Site); become ways for a part's edge or a site |
| Large sites (new) | rail yard, quay with sheds and stacks, works, campus, airfield | to be measured on real ones first |
| Yours | made from nothing, from a copy, or "like there" from a piece you drew | "like there" exists for fills |

- **Three depths**: the list with pictures; four plain controls (Density, Order to Tangle, Plot size, Height);
  Advanced, the full sheet in folded groups.
- **Words**: each way lists the names that call it. A name you give a part is remembered with its way.
- **Settlement templates** lay parts out by the land and show them as a proposal: a village, a port town, a hill
  town, a river town; for cities, a main-road layout with parts round a centre you click.
- **A way's test** before it ships: its result is measured with the same tool as the real places and must lie
  inside their range, on level ground and on a slope; then it is looked at beside them at one scale.
- **Nothing is invented for you.** The software's own ways are common real parts, named by what they are. The
  rest is yours.

### 3.9 Ground works

- A street is eased along its length under its kind's limit, level across, with a soft shoulder each side.
- Houses in a row stand on one terrace, level with their street front; rows step down a slope.
- Squares and quays are level. A retaining wall where a step is high.
- Railways and motorways get cuttings and banks.
- **Made land**: an area painted in the sea with the way "made land" becomes level ground with straight quays.
- **Decks**: a part on a level above the ground or the water stands on a platform; the land below is untouched.
- **Your land is never overwritten.** The works are differences kept with the part. They move with it, go with
  it, and can be switched off: per map, and by strength per part (leave the land, ease, terrace, level).
- Under a town the ground is about 1 m fine, so pads do not dimple it (the trial's fault, sheet 5).

### 3.10 Rebuilding, with hand work kept

- **Scope**: a town, a part, a quarter, a lassoed piece, a block, one street's sides, one house.
- **Fixed**: what you locked, what you changed or placed by hand, the neighbours' streets at the seam, the places
  you cleared.
- **One act**: the piece's own things go out; it is built with the fixed as given; seams are joined; plots too
  small are joined to their neighbours.
- **After a hand edit** only the blocks that touch the changed street are plotted again.
- **What cannot be fitted** (a kept street cut by a new outline) stays where it is and is listed for you.

### 3.11 The big city

- **Main roads for a whole city** exist as six layouts measured in 24 real cities (main roads every 0.7 to 1.3 km
  where a city is dense; motorways every 3 to 17 km). New: they follow the terrain by their kind's slope limit,
  are remembered so they can be changed later, and may differ from part to part.
- **When a main road moves**, the built quarters beside it are marked "to refit". They are refitted on your word,
  never by themselves.
- **Railways** as 3.5. A way of building may be told to build denser near stops (a number of yours; off unless
  you set it).
- **How dense, how high**: the density paint and the Skyline tool exist. They become the town's two paints, read
  by every way: plot sizes, storeys and the mix of types follow them. Heights fall away from a peak as measured
  (in Manhattan below Central Park half the buildings are under 18 m and nine in ten under 50 m).
- **Large sites** are offered when an outline fits them, and never appear by themselves.

### 3.12 The metropolis

The numbers the mark is set by:

| | Greater Tokyo | The app's record today |
|---|---|---|
| Area | 13,450 km² in all; 8,550 km² built-up | 2,500 km² (50 × 50 km) |
| People | about 37 million | |
| Buildings | about 10 million (my estimate; a count was not found) | 2.3 million |
| Railways | 158 lines, 4,700 km of track, 2,200 stations | |

Tokyo's figures: Wikipedia's pages "Greater Tokyo Area" and "Transport in Greater Tokyo", read through a web
search today. The building count is my own estimate from the people and the housing.

**Measured today in the app as it is**: a 100 × 100 km map filled with the app's own test pattern of plain
houses, in the test browser, one run each (sheet 8).

| Buildings | Made and saved | File | Memory of the page | Reopened, city drawn | Frames a second: whole map / 10 km / 500 m |
|---|---|---|---|---|---|
| 2.3 million | 15 s | 175 MB | 2.0 GB | 4.9 s | 61 / 61 / 61 |
| 5.1 million | 37 s | 371 MB | 2.7 GB | 8.6 s | 61 / 61 / 61 |
| 9.3 million | 68 s | 671 MB | 3.5 GB | 13.5 s | 54 / 61 / 61 |
| 11.0 million | 79 s | 790 MB | 3.3 GB | **cannot be opened** | 54 / 61 / 61 |

- **The drawing and the packing already carry a city of Tokyo's count.** That was not known this morning.
- **A fault found.** At 11 million the project is made and saved with no warning, and then cannot be opened
  ("Invalid string length"). The file itself is sound: the app reads a whole project as one text, and a text has
  a longest length. The edge lies near 10.9 million plain houses, and lower for richer buildings. Step G1 mends
  it; a warning well before the edge comes sooner, with step A3.
- All squares are held in memory at once: 3.5 GB for 9.3 million.
- From afar the city is only a brown shade under a grid of roads.
- Not measured at this size: editing, heights, exports. Made cities have richer buildings than the test
  pattern, so each costs more.

The design:

1. **The plan is always whole.** Outline, parts, main roads, railways and paints are a few thousand numbers. They
   are shown at once at any size.
2. **Built in the background.** Quarters queue by their distance from your view. Each is built on a side thread:
   site, streets, plots, buildings, ground works, then stored. The map stays in use. A quarter you edit while it
   waits is taken out of the queue.
3. **Speed.** The trial builds a square kilometre in about 3 seconds on one thread. At that speed all of Tokyo's
   built-up land is 7 hours on one thread and about 1 to 2 hours on a usual computer's threads. The quarter under
   your eye comes first, in seconds. The aim for the built tool is twice the trial's speed.
4. **Kept by the square kilometre, read only in view.** Buildings are already kept one row a square kilometre
   in the project's file. But the whole project is read as one text at opening, and every square stays in
   memory. New: a great city's squares are read as you come near and let go when you leave; only their
   summaries and small far pictures are always held. Small maps are read and written exactly as today.
5. **Drawn from afar without opening the buildings.** Each square keeps a small picture of how built it is (this
   exists). An unbuilt quarter is drawn from its plan. Main roads, railways and names show by their size.
6. **Fine ground only under built quarters** (15 m for streets, 2 m for house pads), made as each is built.
7. **Exports and prints** of a part use what is built there; "Build all" comes first for a whole print.

### 3.13 The future, and places that never were

Your rule of 10 December stands: the software has abilities, not ideas. It ships no future things. What it
gives:

| Ability | State | What it is for |
|---|---|---|
| Kinds of your own: lines, buildings, covers, names | exists | anything you invent, with its look, sizes and level |
| Any height, any level, the side view | exists for things drawn by hand | decks, tunnels, cities in layers |
| Guides and symmetry | exists for pens and fills | planned and made-up forms |
| Stamps, Repeat, Choose by rule | exist | one thing you made, placed a thousand times by a rule |
| **Ways of building from nothing** | new (H1) | patterns by numbers, building shapes by rule |
| **Like there, for whole ways** | new (H2); exists for fills | draw one piece; the rest is built in its manner |
| **Parts on levels** | new (H3) | a part on a deck, under ground, over water |
| **Very large structures** | new (H4) | one building as large as a district; buildings over streets; covers and shells |
| **Symmetry in the Town tool** | new (H5) | paint one slice of a city |
| **Place by the land, with your numbers** | new (in B2's "houses first") | settlements that seek what you say: heights, woods, cliffs, water |

Every era can stand on one map, and Years (exists) lets a walled town and the towers that replaced it share it.

### 3.14 The look

| Size on screen | Buildings | Streets |
|---|---|---|
| closer than 0.4 m a pixel | roofs with ridges and hips, lit and shaded by the map's one light; shadows as long as the building is high; yards; trees | casing, pavements, lanes (exist) |
| 0.4 to 2 m | simple lit roofs, short shadows | casing |
| 2 to 6 m | footprints; rows kept; the smallest enlarged, not dropped | by rank |
| 6 to 25 m | blocks tinted by how built they are | main streets, railways |
| over 25 m | the built-up area; then a town's sign and name | roads between towns |

- **Styles belong to kinds**: roof forms (tile, slate, thatch, flat), materials, tones, details, and how far each
  may vary. A part holds its own range, so parts differ and no two houses are the same.
- **Looks restyle towns**: Plan, Lit roofs, Figure-ground, Heights by colour, Night, and your own. A part can
  overrule.
- **The modern city's own signs**: flat roofs, towers that read as towers by their shadows, sheds, car parks,
  rail yards; in the Night look, light by how dense a place is.
- Trees, hedges, gardens and fields become kept things with a drawn pattern.
- **A kept map keeps its present drawing** until you pick a new look for it.

### 3.15 The interface

- Two to four controls a tool; More; Advanced. No panel taller than the window (today Fill's is 1,711 pixels in a
  936-pixel window).
- A list of the town's parts: name, way, built or changed, Keep, Build.
- Click any built thing: its handles and the few things that can be done with it.
- Preview before every build. A note, never a window, when the software has something to say.
- In the software's own plain look.

### 3.16 Rules for every step

- Kept maps and kept cities open the same after every step (compared by picture and by content).
- The makers are plain functions (ground, lines, areas and a roll in; things out), so they run on side threads
  and in tests.
- Speed marks: a piece of a brush stroke in a thirtieth of a second; a stroke's fitting in 0.3 s; a square
  kilometre of town previewed in 2 s and built in 4 s; dragging the map at 30 frames a second or better at every
  zoom on the largest city.
- Your seven tests of 10 December for every tool: whose idea; was it asked; can it be anything; is the result
  yours; is your work safe; does the software judge; is it the shortest way.
- Each step: a fresh session with a brief (the aim, the files, the pictures, what was tried, the mark), judged
  by the main session in the app at your window's size, with pictures sent to you.

## 4. The steps

### The plan for one week: ten steps

Decided on 28 December, on your word: "At most it should take a week … it doesn't need to be perfect, it just
needs to work according to the plan." All 40 steps of the full list (further down) were gone over. Ten remain,
some of them several old steps made lean and joined. The rest waits (the table "Left for later").

**Your priorities (28 December): modern and future cities first; old towns second; land third.** So the builder
starts with the modern patterns and with patterns by numbers; the look starts with the modern city; the land
steps come last. Two sessions work side by side. Started on 28 December.

**How the time is saved without losing what matters:**

- **The time goes to two things**: the builder (T1) and the look (T3). Everything else is kept plain.
- **Good enough is the mark.** Each step is looked at once in the app, with pictures to you. Faults are listed
  and mended on your word, not chased beforehand.
- **No measuring campaigns.** The modern patterns were tested beside real places on 12 December; their numbers
  are carried over as they are.
- **What exists is used, not rebuilt**: the main-road layouts, the density paint, Skyline, levels, symmetry,
  "like there", your own kinds.
- **One costly system is dropped**: finer ground everywhere. Land is smooth between its heights, so a town can
  read it at any size; the eased ground is kept fine with the town itself.
- **Not relaxed**: kept maps never change by themselves; your hand work is never lost; the quick checks.

**Towns** (the long track):

| Step | Build | From the full list | Good enough when | Days |
|---|---|---|---|---|
| T1 | **The builder.** Streets that meet are joined. A painted part is built on the real ground: main streets by cheapest ways, side streets (tangled, grid, along the slope, closes), plots from the blocks' true shapes, buildings by type mix, houses first for villages; a wall, gates, a quay. Preview, then Build, in the background, one quarter at a time. Reads the density paint. Ways, in this order: the seven modern patterns the app has; patterns by numbers (a grid at any angle, rings and spokes) for cities that never were; then old town, village, harbour | B1, B2, F1, F4 | a city part of each modern pattern on hilly ground by the sea: no house on water or in a street, streets under their limit or said so, the same wishes twice give the same town, a square kilometre built in about 4 s | 1.5 |
| T2 | **The Town tool.** Paint the town; name parts (a name calls a way); marks; the list of parts. Each way: four controls, More, Advanced with every number, the pattern by numbers (a grid at any angle, rings and spokes, none) and your own building kinds in the mix. No panel taller than the window | B3, D4, H1, D6 | a town of five named parts from first click to built in under a minute | 0.5 |
| T3 | **The look.** Roofs lit by the map's light and varied house by house; shadows by height, so towers read as towers; footprints, blocks and the built-up area by size on screen; two looks (Lit roofs, Plan). Sliver houses and the bar over the map mended | A4, D5, F6 | one old town and one modern city at five sizes on screen, sent to you; as fast as today on the largest city | 1 |
| T4 | **Ground works.** Streets eased, houses on terraces by the row, squares and quays level; kept as a layer with the part; a switch | B4 (in place of C1, G3) | seen in the relief; switched off, the land is exactly as before | 0.5 |
| T5 | **Changing a built town.** One part rebuilt alone, another way or another roll; hand work kept; Keep; Make it yours. Paint more and the town grows. After you change a street by hand, one click refits the blocks beside it | B5, D1, D2 | a hand-changed house survives ten rebuilds; nothing outside the part moves | 1 |
| T6 | **Big cities.** A main-road layout picked in the Town tool, laid on the terrain, remembered and changeable. Building in the background, nearest your view first, with a note of progress. Unbuilt quarters drawn from their plan. A warning before a project grows too large to open | F2, G2, G4, G5 | a city 40 km across laid out and built while you work; one run at 100 km to see what breaks | 1 |
| T7 | **A settlement from a template, with no drawing.** Click a place; a village, a port town, a hill town or a city round a centre is proposed as editable parts; Build on your word. Save your own town as a template | D3 | a port town proposed on three different coasts, the harbour at the water each time | 0.5 |

**Land** (the short track):

| Step | Build | From the full list | Good enough when | Days |
|---|---|---|---|---|
| L1 | **Sea and Land brushes that fit.** The shore comes from the land's own shapes; a band is reworked. The last stroke stays live (Roughness, Height, Another one). Every brush opens at a size that fits the view | A1, A2 | a bay, an island and a peninsula beside the map's own coast: no wall, no dome | 1 |
| L2 | **Any size.** One "Flat map"; the size change mended (the ground stays under the things; any side; past the first size); new ground is more of the same land, or sea | A3, C3 | a house on a hilltop stays on it through every change of size and back | 0.5 |
| L3 | **More land and water.** Range, Hills, Valley and Plain as brushes that fit; a lake brush that fits, with its outflow; the "downhill" river's straight diagonals mended | C4, C5 | each beside the map's own land; a river reaches the sea or a lake | 0.5 |

**The order:** one session T1, T2, T6, T5, T4, T7; beside it the other T3, L1, L2, L3.

**How long:** about 5 days of sessions with two running side by side (the look and the land in one, the builder's
track in the other), about 7 one after the other. A guess, as before. The models' limits can stretch it.

**Left for later** (each can be asked for when you miss it):

| Left out of the week | From | Meanwhile |
|---|---|---|
| Valleys cut by water; "Worn by water" | C2, E2 | hills stay smooth; the trial looked bad and the mend is uncertain |
| Finer ground as a system of its own | C1, G3 | not needed for the ten steps |
| Rivers of this land, the River brush, deltas | C5 | rivers drawn free-hand, as today |
| Plots that re-form while you drag; town brushes (higher, greener, older) | D1 | one click refits (T5); the density paint |
| More looks: Figure-ground, Night, Heights by colour; kept trees and fields | D5 | Lit roofs and Plan; today's colour looks |
| Sheds, big stores, long blocks; each way measured again beside real places | F1 | the seven modern patterns as tested on 12 December |
| How road kinds meet, ramps, cuttings; railways with stops | F2, F3 | a railway drawn by hand or with Connect, as today |
| Large sites: rail yard, quay with sheds, works, campus, airfield | F5 | park, square, school and the others that exist; your stamps |
| The store for cities over 9 million buildings | G1 | the app holds 9.3 million today; the warning of T6 |
| "Like there" for whole ways; parts on decks; very large structures; symmetry in the Town tool | H2 to H5 | they exist for things made by hand and for fills |
| Packs of eras; cliff, canyon, crater, dunes; covers that fit; the countryside | E1, E3, E4 | packs exist; the Village way for single villages |

### The full list of 40 steps (the store the ten come from)

Each ends with something you can use. "Builds on" names what exists. "Done when" is the stricter mark of the
full plan. Effort is the session's setting.

### Round A: first proofs in the app (4 steps)

| Step | Build exactly this | Builds on | Done when | Effort |
|---|---|---|---|---|
| A1 | Sea and Land brushes that fit: the land sinks or rises under the stroke; a band is reworked; pools filled; waters fitted again. Two tries for new land's hills (mix the map's own hills with brush-sized ones; gentler shore; height by the brush's width) | Paint sea, Paint land; the coast trial's programs | beside the map's own coast at three zooms on a 500 km and a 6 km map: no wall, no dome, no seam at a peninsula's root; nothing changes outside the band; fitted 0.3 s after letting go | xhigh |
| A2 | The last stroke stays live (Roughness in kilometres, Height, Another one). Every brush opens at a size that fits the view | the paint brushes of 22 December | a change re-forms the stroke in 0.3 s; one Undo; Flatten no longer levels the whole view | high |
| A3 | One "Flat map" in the gallery; a city may start with land; the town tools at every size. **The size change mended**: any side, past the first size, the ground stays under the things, what is outside is kept until trimmed. A warning well before a project grows too large to open again | Properties, This map | a house on a hilltop stays on it through every change of size and back; a 4 km map grown to 40 km | xhigh |
| A4 | Towns drawn by their size on screen (3.14's table); the built-up picture per square; styles by role. Mended: sliver houses, the bar over the map, a hand-drawn wall's gates | the close-up, the far pictures | the same town at six sizes beside real town plans; 41 frames a second or better on the city of 2.3 million buildings | **max** |

### Round B: the town builds itself (5 steps)

| Step | Build exactly this | Builds on | Done when | Effort |
|---|---|---|---|---|
| B1 | The street net read from the lines: junctions, stretches, blocks. Pens snap ends onto lines. A dragged junction moves every line that ends there | the joining of ends that fills do today | a street dragged at a junction stays joined; no round end shows past a join | xhigh |
| B2 | The builder (3.7), quarter by quarter from the start: site, main streets, side streets (tangled, grid, along the slope, closes, ribbon), plots from true block shapes, buildings by type mix, houses first. Preview, then Build. First ways: old town, village, row houses, houses with gardens | Connect's routing, Fill's recipes, Divide's plots | each way inside its real examples' ranges and looked at beside them; on a slope no street over its limit unless told; no house on water or in a street; a square kilometre previewed in 2 s, built in 4 s | **max** |
| B3 | The Town tool: parts with names that call ways; marks; the list of parts; walls with towers and gates; Strip and Site as ways for edges and sites | Fill's memory of how it was made; the walled fill | a town of five named parts from first click to built in under a minute | high |
| B4 | Ground works (3.9): eased streets, terraces by the row, level squares and quays, retaining walls; kept as differences per part | the finer level of heights | seen in the relief and the height lines; switched off, the land is as before to the millimetre; 3D and game files carry it | xhigh |
| B5 | Rebuilding (3.10): one part alone, seams joined, hand work kept, Keep, Make it yours | the lock; a fill's "Change it" | the same wishes give the same town twice; a hand-changed house survives ten rebuilds; no sliver at a seam | xhigh |

### Round C: the ground at every scale; water (5 steps)

| Step | Build exactly this | Builds on | Done when | Effort |
|---|---|---|---|---|
| C1 | Levels of ground, each eight times finer, kept only where made, read by waters, routing, the builder, 3D and files | the one finer level of 22 December | a town on a 500 km map stands on ground as fine as on a 5 km map; the file grows only where work was done | xhigh |
| C2 | Valleys cut by water, to the six rules of 3.4: sharp (cut on ground eight times finer), a tree of large and small, depth by the water and the land's height with "How worn" starting mild, shading by the size on screen, calm level ground. Two tries | the planets' water engine, called not changed; real height data for the comparison | beside real hills at the same cell size at three zooms, in the app's terrain view: no beads, no combs, no grooves; valleys a square kilometre and slopes inside the real range; nothing small shows from afar; your eye passes it; a kept map unchanged until asked | xhigh |
| C3 | Extending makes more of the same land; starts whose coasts come from their land (new maps only) | the land's record (A1) | the join cannot be found from afar | high |
| C4 | Range, Hills, Valley, Plain as brushes that fit | A1's engine | as A1 | high |
| C5 | Waters that make themselves: rivers of this land, River brush, Lake brush, deltas; the downhill river's diagonals mended | today's rivers and lakes | a river reaches the sea or a lake, never runs straight for long, never crosses a lake | xhigh |

### Round D: depth for towns (6 steps)

| Step | Build exactly this | Builds on | Done when | Effort |
|---|---|---|---|---|
| D1 | Edits that re-flow: drag or draw a street and its plots re-form; a landmark makes room; town brushes (denser, bigger plots, higher, greener, older, clear, fill) | B1, B5 | only the blocks that touch the change are rebuilt, in under a second | xhigh |
| D2 | Growing: paint more and the town grows from its streets; by Years | Years | new streets continue old ones; nothing old moves | high |
| D3 | A whole settlement from a template with no drawing: the proposal as editable parts; "Save this town as a template" | B3 | a port town proposed on three different coasts sits right on each (harbour at the water); nothing built before your yes | xhigh |
| D4 | Ways of building opened up at three depths; your own building types; kept in the library and in packs | the library, packs | a new way made from a copy in under ten actions | high |
| D5 | Looks that restyle towns (Plan, Lit roofs, Figure-ground, Heights by colour, Night lit by how dense a place is, your own); a part's own materials; trees, hedges, gardens and fields kept and drawn | looks of your own | one town in five looks; a kept map unchanged until you pick one | xhigh |
| D6 | Edges and pieces: bridges, quays and piers, harbour basins, moats, the town's edge of gardens and fields | Strip, Site | each beside a real one at one scale | high |

### Round F: the modern city (6 steps)

| Step | Build exactly this | Builds on | Done when | Effort |
|---|---|---|---|---|
| F1 | The ten real families as ways of the new builder, on terrain. Long blocks of row houses and flats added. Sheds and big stores anew, with sizes drawn from two groups (a few giants, many small) | Fill's seven tested modern templates; the real cities' numbers | each family on level ground and on a slope inside its real range, and looked at beside its real places at one scale | xhigh |
| F2 | Main roads for a whole city: the six layouts laid on terrain by each kind's slope limit, remembered and changeable, different from part to part; how kinds meet (join, pass over, ramps); cuttings, banks, bridges, tunnels | Layout, Connect, the kinds' levels | a 40 km city's main roads in under 5 s on hilly land with a river; no road over its limit without a cutting, bridge or tunnel that shows; a changed number re-lays them in 2 s; quarters beside a moved road marked, not refitted | xhigh |
| F3 | Railways: lines by their slope limit; stops every so many metres; tram on a street, metro on a level below; "denser near stops" as a number of a way | the railway kind, Repeat, levels | a line from the centre to the map's edge stays under 2.5 %; streets pass over or under by their kinds; drawn right at every size | high |
| F4 | The town's two paints, how dense and how high, read by every way: plot sizes, storeys, the mix of types | the density paint, Skyline | a centre painted high and dense comes out with towers on large plots, the edge with houses; heights fall away as in the measured skylines | high |
| F5 | Large sites of common real parts: rail yard, quay with sheds and stacks, works, campus, airfield, big store with car park. Each measured on five real ones first | Site; the measuring tool for real cities | each inside its real range; offered only where the outline fits; none appears unasked | high |
| F6 | The big city's look in the drawing by size: flat roofs, towers with shadows, sheds, car parks, rail yards | A4 | one city at six sizes beside real city maps; towers read as towers, sheds as sheds | xhigh |

### Round G: the metropolis (5 steps)

| Step | Build exactly this | Builds on | Done when | Effort |
|---|---|---|---|---|
| G1 | The store for great cities: a large map's squares read from the project's file as they come into view and let go when far; summaries and far pictures always held | one row a square kilometre in the project's file | 12 million buildings kept and reopened to the far view in under 15 s, with under 1.5 GB of memory; a map without a great city read and written exactly as before | xhigh |
| G2 | Building in the background: quarters queued nearest the view first, built on side threads, with a note of progress, pause, and "Build all now" that tells time and size first | B2's quarters | the quarters in view built within 10 s; the map used meanwhile at 30 frames a second; any order gives the same city; carries on after reopening | xhigh |
| G3 | Fine ground under each quarter as it is built (15 m, and 2 m for pads), nowhere else | C1 | the far ground unchanged; the file grows only by built quarters | high |
| G4 | The far drawing of a great city: built squares from their small pictures, unbuilt quarters from their plan, roads, railways and names by size | A4, the far pictures | from the whole metropolis down to one street no size shows an empty or wrong picture; 30 frames a second | xhigh |
| G5 | The Tokyo test: 120 × 110 km, 8,500 km² of parts, about 10 million buildings, 4,700 km of railway, 2,200 stops | all of the above | the plan laid out in under an hour of actions; all built in the background in under 2 hours; reopened in 15 s; 30 frames a second at every zoom; one quarter changed in 4 s | high |

### Round H: the future, and places that never were (5 steps)

| Step | Build exactly this | Builds on | Done when | Effort |
|---|---|---|---|---|
| H1 | Ways of building from nothing: patterns by numbers (grid at any angle, rings and spokes, hexagons, one line, a tree, none); building shapes by rule (box, L, ring, round, six-sided, stepped, a drawn outline); your kinds in the mix | D4 | three made-up cities (hexagons with round towers; one line 20 km long; rings on a hill), each in under 20 actions, none from a template of the software | high |
| H2 | "Like there" for whole ways: a piece you drew, or any built part, is measured (pattern, plots, shapes, heights, spacing) and another part is built in its manner | Fill's "like there" | a block drawn by hand, then 2 km² like it: measured within a tenth of the drawn piece's numbers; every number shown and open | xhigh |
| H3 | Parts on levels: a part on a deck over ground or water, or under ground; ramps as lines of your kind; the level switch and the side view work with built parts | levels, the side view | a part on a deck 30 m over water: streets and buildings on the level, joined to the ground streets, the land below untouched | xhigh |
| H4 | Very large structures: a part built as one building (ring, slab, stepped, with courts and ways through); buildings over streets; covers and shells as areas on a level above | building kinds | a ring 1 km across with a court; a slab 2 km long; drawn right at every size | high |
| H5 | Symmetry and guides in the Town tool: one painted slice repeats round a centre; a pattern follows a circle, a spiral, a line | Guides and symmetry | a city of eight equal slices from one; "Make separate" frees them | high |

### Round E: more worlds (4 steps)

| Step | Build exactly this | Builds on | Done when | Effort |
|---|---|---|---|---|
| E1 | Eras as packs: bundles of ways, kinds and looks that travel between projects | packs | a pack made in one project builds the same town in another | high |
| E2 | Worn by water as a brush and as a switch on Range and Hills | C2 | as C2 | high |
| E3 | Cliff, Plateau, Canyon, Crater, Dunes; your own piece of land as a brush; covers that fit (wood, marsh, sand, rock, snow by rule) | A1's engine; covers | as A1 | high |
| E4 | The countryside: paint where people live; villages, farms, fields and the roads between them | B2's houses first; D3 | a region of 100 × 100 km settled in under ten actions; each village built when asked or come near | xhigh |

### The order and the time of the full list

Not planned now. All 40 steps to their full marks would take about four to six weeks of sessions (a guess). Its
order would be: A, B, C1, F, G, D, C2 to C5, H, E.

### Later, if wanted (not in the 40 steps)

- A built town copied with its ground into another flat map at true size, its edges fitted.
- Street and district names proposed from your lists for a whole town (names from lists exist).
- Ruined and abandoned as a state of a part (a share of buildings gone, by a number).
- Not planned, as before: traffic, people, a city simulation, interiors, textured 3D, real cities' streets.

## 5. What is proven, what is not

| What | How it was checked | Result |
|---|---|---|
| Today's tools | a village, a town, waters and a coast made by hand in the test browser at your window's size | the faults listed below; sheet 1 |
| The size fault | in the app | the land slides 500 m when a 4 × 3 km map is made 1 km taller; Undo mends it |
| Sea brush that fits | a trial program on the app's heights, four rounds, one land | passes for the map's own coast; nothing outside the band changes (compared height by height) |
| Land brush that fits | the same | the outline right; **the hills not yet** |
| A town from painted parts | a trial program, one land | 2,900 buildings in 2.1 s; the same wishes twice give the same town; one part rebuilt, all else identical. Faults: empty strips in blocks, 660 m of street too steep, dimpled ground |
| Valleys by water | the planets' engine on flat heights, one land | **not good enough** (your judgement): lumpy, too strong, all one size; straight grooves on level ground. It proves only that the engine runs on flat maps and how fast (a brush's area in 0.6 s) |
| The modern families | built and tested in the app on 12 December | seven of ten exist and lie inside their real ranges; on level ground only, with no plots |
| A great city's size | the app as it is: a 100 × 100 km map filled with its own test pattern, four sizes, one run each | 9.3 million buildings held, drawn at 54 to 61 frames a second, reopened in 13.5 s; **11 million cannot be reopened** (sheet 8) |

**Faults found in today's app** (not mended; each has its step):

| Fault | Mended in |
|---|---|
| Changing a map's size slides the land from under the things; a map cannot grow past its first longer side | A3 |
| A project of about 11 million buildings is saved without a warning and cannot be opened again | A3 (a warning), G1 (the mend) |
| A house drawn near a slanting street becomes a sliver (12 × 10 m drawn, 2 × 15.6 m made) | A4 |
| The small bar that appears after each building swallows the next drag and the wheel | A4 |
| A wall drawn by hand has no gates | A4 |
| Flatten opens 1,000 m wide on a view of 1.3 km: one stroke levels the land and the sea | A2 |
| The "downhill" river runs straight diagonals through lakes and off the map | C5 |
| Fill's panel is 1,711 pixels tall in a 936-pixel window | B3 |

**Not known:**

- Whether built towns pass for real. The test that counts: measured inside real ranges and looked at beside real
  places.
- The builder's speed when written properly; the trial's is the only number.
- New land's hills (two ways tried, neither right).
- Valleys by water that pass for real (3.4's six rules; two tries planned; left out if they fail).
- The store for great cities: designed, not tried. Editing, heights and exports at 9 million: not measured.
- Hand work through rebuilds in the hard cases.
- "Like there" for a whole way of building: it exists for fills; how close it comes to the eye for streets is
  not known.
- How long the steps take: the week is a guess.

**If a part fails:**

| Part | Then |
|---|---|
| New land's hills | the outline stays (it is right); plain hills, and "Worn by water" later |
| Small shapes, worn by water | left out and said so; towns stand on smooth fine ground |
| A way of building misses its real range | it is not shipped until it passes |
| The store for great cities | a map holds as many built quarters as fit; the rest stay drawn from their plan, and the limit is told |
| Fitting while painting is too slow | the plain form while painting, the fitting on letting go |

## 6. The decisions, as you made them

| # | The choice | My advice |
|---|---|---|
| 1 | **What comes first** | **You, 28 December: modern and future cities; then old towns; then land.** |
| 2 | **Two sessions side by side** | **You: yes.** |
| 3 | **Anything from "Left for later" in the week** | **You: nothing; keep it lean.** |
| 4 | **When to start, and on which model** | **You: today, on the second model; the hardest step (the builder) on the most able model. Usage is short: save often, carry on later where it stopped.** |

Kept without asking, from your earlier words: the software brings no future things of its own (10 December);
a settlement from a template is only a proposal until you say Build.

## 7. The pictures

Sheet 1 is the app itself. Sheets 2 to 7 are trials: throwaway programs working on the app's own heights. They
show that an idea works and where the look is heading, not the final picture. Sheet 8 is the app itself again,
holding a test pattern of 9.3 million buildings.

PICTURES
