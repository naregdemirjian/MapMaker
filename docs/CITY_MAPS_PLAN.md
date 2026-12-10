# City maps: the design (D383, rethought in D387, 10 December 2026)

A design, not built. It replaces the first design of the same day (D383), in which the app invented parts of the
city; the user corrected that (below). Concept pictures: `docs/research/city-maps/` (one invented city, Halvern,
24 × 15 km, drawn by the scripts there; they are not the app, and every name and thing in them is an example of what
a city's maker defined).

## In short

- **You invent; the app builds.** The app has abilities, not ideas. It brings no future, no catalogue of places, no
  periods of history, no kinds of district, no names. What exists in your world is yours to say; the app's part is
  to build it fast, as widely as you ask, and to stay out of the way.
- **Three moves make a city of any size: draw it, save it, repeat it.** Draw a thing once, in any shape, size and
  height. Save it under a name of your own. Let the app repeat it: along a line, across an area, on everything a
  question finds, or "like there".
- **Four building blocks, every setting open**: lines, areas, buildings, marks and names. A *kind* is a named set of
  settings, and the kinds are yours.
- **The app works only where and when you ask.** What it makes is ordinary things you can change, lock or have made
  again. What you drew or locked is never touched.
- **No fixed order, no refused shapes, no forced realism, no warnings unless you ask.** Real sizes are a ruler,
  never a limit.
- **Fast**: every tool shows its result while you drag (the concept filled the 0.58 km² rail yards in 0.3 to 0.4
  seconds); large areas are made in the background while you carry on.
- **Massive**: one map up to 50 × 50 km with about 2 million buildings (New York has about 1.1 million); measured
  first.
- **Any height, any level, any year**: things above and below ground and on water, on levels you name; ground and
  sea that change by year; a year built and a year gone on everything, all set by you.
- **Works with everything**: the flat maps' Photoshop, Illustrator, Inkscape and After Effects, plus 3D and map
  software; every layer carries the name of one of your kinds.
- **Five steps, about eleven sessions**, on the finished flat maps (D381 to D386). A city you can draw, fill and
  lock after three steps, about seven sessions.
- **Nothing else gets slower** (the user's condition for city maps, D38, D44).

## What the user asked (10 December 2026)

> "Design a system for making massive city maps, because what I'm going to be working is not medieval, it is modern
> and sometimes in the future. And a few tools to actually make it work with procedural generation and also manual
> tools and stuff like that. Don't work on it, I just need you to design this perfect system."

After the first design (which had a "future kit" with drone ports and car-free streets):

> "I don't want there to be things like "drone ports" or "car-free streets" The entire purpose of this thing is to
> let the user to come up with that sort of stuff on their own, and the software just is capable of building it for
> them- or having the right tools for the vision to come true without the software just coming up with / interfeering
> with the users creativity. This is the entire point of the software. The process as frictionless and fast and
> efficient as possible, while allowing the user to make it however they want, while also never getting in the way
> of their creative freedom. So every aspect should coincide with this belief."

## The rule, and its seven tests

Picture `0-you-invent-the-app-builds`. Every tool here, and every step when it is built, is judged by these:

| | Question | It passes when |
|---|---|---|
| 1 | Whose idea is it? | the app brings tools and at most plain basics: nothing with an idea of its own in it |
| 2 | Did the user ask? | nothing appears on the map unasked, and only where it was asked |
| 3 | Can it be anything? | no tool refuses a shape, a size, a height or a place |
| 4 | Is the result the user's? | it is ordinary things; every number is shown and can be changed |
| 5 | Is the user's work safe? | what was drawn or locked stays; everything undoes; a kept map never changes |
| 6 | Does it judge? | no warnings, fixes or realism checks unless asked |
| 7 | Is it the shortest way? | few actions, no fixed order, the result seen while dragging, no waiting |

## What a city is made of

Four building blocks; there is nothing else.

| Block | It is | It can be |
|---|---|---|
| **Lines** | anything that runs | a road, a rail, a wall, a canal, a pipe, a route in the air: whatever you name |
| **Areas** | anything that covers | a district, a park, water, made land, a zone of your own |
| **Buildings** | anything that stands: an outline and a height | a shed, a tower 2 km high, a deck, a dome, a whole quarter in one piece |
| **Marks and names** | anything at a point; any text | a symbol or a picture of yours; a name along a line, across an area, at a place |

**Kinds.** Each block has kinds, and a kind is a named set of settings, nothing more:

| A kind holds | Meaning |
|---|---|
| Name | yours; it is the layer's name in every program the map is sent to |
| Look | colours, widths, patterns, lettering (each look may draw it differently) |
| Sizes | width, outline, height, floors: a number or a range |
| Level | on the ground, raised, under ground, on water; or on a level you named |
| How it meets others | for each other kind: join, pass over, pass under, stop, ignore; at water and hills: bridge, tunnel, follow, nothing |
| For the makers | whether buildings face it, whether a fill stops at it, what repeats along it or inside it |

A kind is made in three ways: draw a thing, set it as you like, "Save as a kind…" (the short way: three actions);
copy a kind and change it; or from nothing. Change a kind and everything of that kind follows. One thing may differ
from its kind (its own settings win). Kinds are renamed, joined and deleted freely (the things keep their settings).

## Your library

Everything you save, kept in the project: **kinds**; **stamps** (any selection, from a bench to a whole quarter);
**recipes** (for Fill, below); **looks**; **lists of names**. A library goes out as a pack (one file) and into another
map or project, so a world's parts are made once. It starts with plain present-day basics or empty (choice 4).

## The makers: the app does the slow part of what you decided

Picture `4-tools`. No maker runs unasked; each works inside the area or along the line you gave, and nowhere else.

| Maker | You give | The app does |
|---|---|---|
| **Fill** | an area, and one of your recipes or a place to be "like" | streets, lots, buildings and open ground inside the area |
| **Connect** | two or more places and a kind of line | finds the way: round hills, over or under what the kind says, joined at both ends |
| **Repeat** | a thing or a stamp, and where: along a line, in an area, a grid, a ring, on everything found | places it as often and as varied as you say, fitted to the ground |
| **Divide** | an area and sizes | lots along its streets; or any area cut along lines you draw |
| **Names** | a list or samples of yours, and what to name | names from them, kept out of each other's way |
| **Years** | outlines at dates, a brush, or a number | a year for everything inside, spread in between |

Every maker alike: the result shows while you drag or change a number; **Try another** draws the lot again (each
version keeps its number, so any comes back); Keep, or Cancel with nothing changed; one undo for the whole result.
What it made is ordinary things, and remembers how it was made, so it can be made again with one number changed. A
maker can do one part only (streets only, lots only, buildings only) and works on anybody's streets, yours or its
own. Whether a fill refits itself when its edge or a line through it moves is a switch on the fill, off at first.

**A recipe** is what Fill follows, and every part of it is a number or a choice among your own kinds: the streets
(how far apart; which way they run: along a line, along the slope, round a point, at an angle; how regular; how many
dead ends; which of your kinds of line), the lots (sizes, or none), the buildings (which of your kinds, in what
shares; how they stand: at the street, set back, round a court, free; how high), the open ground (what covers the
rest and what is scattered in it). A number may follow something you painted: brush "how dense", "how high" or any
number of your own over the map in broad strokes, and the recipes read it (picture `2-how-a-city-is-made`: you block
the city out, the app fills it in).

**"Like there"** is the heart of the design. Point at a place you made by hand: the app measures it (how far apart
the streets and which way, the lots, which buildings in what shares, how they stand, how high, what lies between),
shows every number, and that is a recipe. So the app's filling follows your invention and not its own. Research has
done this from real cities' maps (Aliaga and others 2008; Nishida and others 2016: read, not tried); how close the
eye finds it here is not known yet.

## By hand

- **Pens**, one for each block. The line pen joins what it meets as its kind says and makes the bridge or tunnel by
  itself; a key held down draws free of all help. The building pen: any outline, any height, parts on top of each
  other. The pen keeps the last kind used; a key picks up the kind of the thing under the mouse.
- **Select, move, turn, scale, copy, split, join, reshape**: one thing or a hundred thousand.
- **Stamps**: place anything saved; fitted to the ground and joined to the lines it meets, if you wish.
- **Find and change**: ask by rule and see the count and the places: steeper than, taller than, wider than, built
  before, on ground lower than, inside an area, within so many metres of a kind, made by a certain fill, drawn by
  hand. Then do one thing to all that was found: change the kind or any setting, set years, lock, name, place a
  stamp on each, delete. A question can be kept and stays up to date (a counter of your own: "streets that end at
  the rail: 6"). The app asks no such question by itself.
- **Lock**: a thing, a layer, an area. What is locked is fixed for every maker.
- **Rulers**: a tape, a scale bar, and outlines of real sizes to lay beside your work; for reference only.

## Any height, any level; time; looks

Pictures `7-your-own-kinds`, `6-through-time`, `5-looks`, `3-every-scale`.

- **Levels are yours**: name them (as many as you like); everything lies on a level or runs between levels (a line
  climbs, a building spans). The map shows one level in front and the others faint or hidden; 3D gets true heights.
- **Ground and sea by year**: land you raise or dig, and the sea's height, can each have a year (your numbers). The
  app redraws the shore and changes nothing else.
- **Years on everything**: a year built and a year gone, typed, brushed on, spread between outlines you draw, or set
  through Find. **Working in a year**: with the timeline at a year and "from this year" on, what you draw is built
  that year, what you delete is gone that year (not erased), and a fill replaces what stood. So history is made by
  working, not by typing dates. The app has no periods of its own.
- **Looks**: a look says how each kind is drawn and changes nothing on the map. A few plain ones to start (the flat
  maps' five, and for cities such as heights by colour, figure-ground and night); change a colour once and the whole
  city follows; keep looks of your own.
- **Every scale**: the same things from 50 km to one street; far out, streets become a fine texture and buildings a
  grain.

## The workspace

Picture `1-city-workspace`. A city is a flat map on its Map Studio page, with the flat maps' build bar (Ground,
Water, Land, Roads, Buildings, Symbols, Names, Pictures, Sheet): a shelf of tools, not an order. Under each group
stand your kinds, with "+ New kind…". The picture shows Fill at work on the old rail yards: the area outlined, one of
the maker's recipes chosen, version 2 of 3, the main roads, the rail and a locked building kept; on the right the
recipe's numbers and the maker's own two questions under Find; the timeline at 2050.

## What the app decides by itself, and what was left out

The app decides three things, each within your numbers and each overruled by hand: exactly where each street, lot
and building of a fill lies (by lot; Try another draws again); the way a connected line runs between your points;
how things are drawn when they are small.

| Left out on purpose (the first design had it) | Instead |
|---|---|
| A "future kit" (maglev, sea walls, drone ports…) | kinds of your own; any height, level and place; ground and sea by year |
| A catalogue of places and junctions (airport, stadium, cloverleaf…) | stamps saved from what you drew |
| Periods of history with rules of growth | the years you give |
| Street patterns named after real cities; kinds of district | patterns as numbers; "like there" |
| The app laying out main roads, centres and districts | you draw or connect them |
| Nine levels in a fixed order | any tool at any time |
| "Check the city" with suggested fixes | Find and change, asked by you |
| A button that makes a whole city | Fill, on the area you give (a whole city, if you outline one) |

**The user's two examples, made with these tools.** *Drone ports* (yours, not the app's): draw one, say a raised
deck (a building), pads (marks) and a kind of line for the routes on a level in the air; save it as a stamp; Find
"buildings taller than 150 m" and place the stamp on each; Connect the routes. The app never learns what a drone
port is. *Car-free streets*: copy your kind "Street", name the copy, give it a look; Find "streets narrower than 8 m
in this area" and change their kind.

## Works with everything, and with the rest of Map Maker

Picture `8-works-with-everything`.

| Program | What it gets | How |
|---|---|---|
| Photoshop, Affinity, Krita | one layer for each of your kinds, any size | PSD from the flat maps' Send to… (D384) |
| Illustrator, Inkscape, Figma | lines stay lines, names stay text | layered SVG (the same) |
| After Effects (Premiere, Resolve as pictures) | passes by kind; paths to draw on; buildings by year | the flat maps' script and passes |
| Blender, Houdini, Unreal, Unity | buildings raised to their height, on their levels; lines; ground | glTF; OSM files for their city importers |
| QGIS, ArcGIS | every thing with its kind, floors, height, level, years | GeoPackage in metres |
| Web maps, games | your kinds' names | GeoJSON and map tiles; Tiled (later) |

Read about, not tried: Blender's Blosm add-on and Houdini's SideFX Labs read OSM files; Unreal's old Street Map
plugin is not kept up, so glTF is the safe way in. For those importers a kind says what it counts as (a road, a
building, water).

In Map Maker: districts and owners in the history (D380); the timeline; disasters (D361: a flood uses the ground's
heights, a fire or quake sets "gone" years); the story line (D377: events at streets and buildings); posters (D354);
the city pinned into its region and planet.

## Under the hood (for the developer)

- **On the flat maps' store as built** (D381: things in plan metres in `flat_thing`, heights in `flat_tile`). A
  thing's properties are open, so its kind, height, level, years, lock and "made by" need no new place. The fixed
  lists in `src/domain/flat-things.ts` (9 kinds of line from main road to hedge, 13 land covers, 12 building classes,
  7 kinds of name) become **starter kinds** in a table of kinds kept in the project: a kept flat map looks as before.
- **A network of lines** (shared junctions) for joining, Connect and Fill; an index by 1 km tile for Find.
- **What a maker made records** the maker, the recipe and its numbers, the lot and the area, so it can be made again
  and measured; a thing changed by hand is marked so and counts as locked for that maker.
- **Fill**: streets traced along direction fields (Chen and others 2008; the concept does this), blocks as the faces
  of the network, lots by splitting blocks along their streets (Vanegas and others 2012), buildings placed by the
  recipe. **"Like there"**: first the example's measures as a recipe; copying whole patches of the example (Aliaga
  2008) only if the measures alone do not look like it.
- **Connect**: the cheapest way over the ground's heights, by the kind's own costs (slope, water, built ground).
- **Big**: 1 km tiles; making in background workers (WebAssembly if needed, as for the planets, D345); detail by
  zoom; WebGL for the buildings if the canvas is too slow (measure first).
- **Kept cities never change**: everything made is stored, not only its recipe; makers carry versions (D269).
- **Exports**: the flat maps' writers with the kinds' names as layer names; glTF (one mesh per tile and kind); OSM
  XML; GeoPackage written with the app's SQLite.

## Not known yet (to measure or try before building on it)

- Drawing 2 million buildings smoothly at the user's map size (pass: 30 frames a second when panning, on the user's
  computer). The flat maps drag at 60 frames a second with 30,000 buildings (D381, measured without a graphics card).
- Fill at size: the concept filled 0.58 km² in 0.3 to 0.4 seconds and made its whole 24 × 15 km in about 7 seconds
  (one thread, a browser here); 50 × 50 km at once is a guess of one to two minutes, in the background.
- How close "like there" comes to the eye; and how odd an example it can follow.
- Whether making a kind is truly three actions, and whether the list of settings is short enough to be read at a
  glance (to try with the user on the first kinds).
- How a flat picture reads with many levels over each other.
- The size of a saved city: a guess of 100 to 200 MB for 2 million buildings.
- Whether Blender, Houdini and Unreal read our OSM and glTF as expected.

## The steps

Picture `9-the-steps`. The flat maps' five steps are built (D381, D382, D384 to D386, 10 December). The city steps
take over their ground, roads, buildings, names, looks and Send to…, so nothing is built twice. Each step: tests, a
decision entry, the docs, one look in the test browser at the user's map size, the seven tests above; kept maps and
planets unchanged.

| # | Step | After it, the user can | Sessions |
|---|---|---|---|
| C1 | City-size, kinds of your own | a flat map of 50 × 50 km with 2 million buildings, measured first (tiles, WebGL if needed); make, copy and change kinds of lines, areas, buildings and names (the fixed lists become starter kinds); any height and level; a year built and gone on everything; the library and packs | about 3 |
| C2 | Draw, connect, repeat | pens that join by kind, bridges and tunnels by themselves; Connect; stamps; Repeat along a line, in an area, on what was found; lock | about 2 |
| C3 | Fill | recipes; fill an area with streets, lots and buildings, or one part only; try another; made again round what is locked or drawn; numbers painted over the map; Divide | about 2 |
| C4 | Like there, find and change | fill "like there"; Find and change, with kept questions; names from your lists; looks of your own | about 2 |
| C5 | 3D, map software, time | glTF, OSM and GeoPackage under your kinds' names; years spread between outlines; ground and sea by year; working in a year | about 2 |

About eleven sessions (a guess from the flat maps' pace). A city you can draw, fill and lock: C1 to C3, about seven.

**Not planned unless asked**: starting from a real city's streets (D354 took ready-made places out; OSM's licence
asks for credit, and share-alike for its data); traffic, people or a city simulation; interiors; textured 3D.

## Choices for the user (recommendations first)

1. **Where cities are made**: on a flat map, with the city tools (recommended: one place to learn, the same layers
   and exports); or a sixth studio.
2. **How big**: built for 50 × 50 km and 2 million buildings from the first city step (recommended: made city-size
   once, before the tools fill it); or 10 × 10 km first and larger later.
3. **3D first**: Blender first (recommended if the film needs 3D shots); or map software first.
4. **What the library starts with**: plain present-day basics, all yours to change or delete (recommended: a road,
   a street, a railway, a house, a tower, a park, water, so the first line can be drawn at once); or quite empty.

## Learned from others (read, not tried)

- Aliaga, Vanegas, Beneš 2008, *Interactive Example-Based Urban Layout Synthesis* (ACM Transactions on Graphics
  27(5), article 160): a new layout made in the manner of an example. Nishida, Garcia-Dorado, Aliaga 2016,
  *Example-Driven Procedural Urban Roads* (Computer Graphics Forum 35(6)): roads grown from examples, up to 200 km².
  The source of "like there".
- Chen, Esch, Wonka, Müller, Zhang 2008, *Interactive Procedural Street Modeling*: streets traced along direction
  fields the user edits; the concept's streets follow this idea.
- Lipp, Scherzer, Wonka, Wimmer 2011, *Interactive Modeling of City Layouts using Layers of Procedural Content*
  (Computer Graphics Forum 30(2)): edits kept when the city is made again.
- Vanegas and others 2012, *Procedural Generation of Parcels in Urban Modeling* (Computer Graphics Forum 31(2)): lots
  along streets.
- Parish and Müller 2001, *Procedural Modeling of Cities* (it became CityEngine); Weber and others 2009, a city
  growing over time by rules: the whole-city makers this design steps away from, kept as methods inside Fill.
- ProbableTrain's map generator (TypeScript): GPL-3.0, so ideas only, no code taken.
- City-building games: the pen that snaps and makes the junction for you.

## What changed from the first design (D383)

The first design had the app make the city in nine levels from a painted plan, with a future kit of twelve parts,
stamps of ready-made places, street patterns named after real cities, growth by the rules of periods, and a check
that judged the city. The user's correction turned it round: the abilities stayed (filling an area, trying another,
keeping what is locked, years, looks, exports, the size), every ready-made idea went, and three things were added so
that nothing is lost by it: kinds of your own, "like there", and Find and change.
