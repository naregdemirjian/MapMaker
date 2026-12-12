# City maps: the design (D383, rethought in D387, templates in D388, the whole city in D389; 11 December 2026)

A design, not built. It replaces the first design of the same day (D383), in which the app invented parts of the
city; the user corrected that (below). Concept pictures: `docs/research/city-maps/` (one invented city, Halvern,
24 × 15 km, drawn by the scripts there; they are not the app, and every name and thing in them is an example of what
a city's maker defined).

## In short

- **You invent; the app builds.** The app has abilities, not ideas. It brings no future, no periods of history, no
  names. What exists in your world is yours to say; the app's part is to build it fast, as widely as you ask, and
  to stay out of the way.
- **The app knows how real cities are built** (D388). For its makers only, it brings templates of common, real
  parts of a city (row houses, blocks round courtyards, a beach, a coast walk), measured from real cities. Outline
  a place, choose from what fits there, then change it any way you like.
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
- **The building tools stand on the left** (D389), in one column, each with its name; a tool's choices are in the
  panel beside it, and the map has the rest of the window.
- **A whole city in broad strokes** (D389): its main roads from one of six layouts that real cities have, its
  skyline from a few peaks, its fine detail from each kind's "close up". Each is set once for a district or a whole
  city, and changed anywhere by hand.
- **Any era** (D389): a walled town, a city of today, a plan no one has built, with the same tools.
- **Hyper detail that stays light** (D389): the map keeps every street, lot and building; trees, pavements and roofs
  are drawn from the kind as you come near, and become things of yours where you touch them.
- **Seven steps, about twenty sessions** (a guess), on the finished flat maps (D381 to D386). A city you can lay
  out, draw, fill and lock after four steps, about eleven sessions.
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

After the second design (D387), which brought nothing ready-made at all:

> "Maybe some things will be like defaulty set templates just for the procedural generators. But mostly just common
> things in cities, like actually proper parts of a city. Like for instance, maybe I want the coastline at one point
> to be a bit different, so I select the area in pen, and there is a assortment of things we can generate it through
> and one maybe being a coastline walk or path or even a beach area. And then after we generate that part we can
> customize it in other ways. Plus, look through actual city layouts in real life and see how buildings are
> positioned the size disparity and stuff in the buildings and roads and everything like that."

The fuller brief (11 December 2026; D389):

> "Design a system for making massive city maps. And a few tools to actually make it work with procedural generation
> and also manual tools and stuff like that. This needs to be really good so study how modern cities are built and
> the different layouts of them. And also make it so the building tools are on the left side, not the top. Because
> these maps of large cities will be massive and hyper detailed there will be a lot of procedural generation, but it
> needs to be completely in the users control. Design how we will do this first, as it is very important. Design the
> magnificent system and tools and processes you will design so a user isn't limited by anything, he could make from
> medieval designs to futuristic designs and stuff like that. Including the fact that modern and future cities will
> have a lot of elevation because of skyscrapers so design and think about how we will incorporate that as well. But
> that's just a side thing which isn't too much of a priority. Also think of anything else you reckon is important
> and you reckon will help make this feature a truly impressive thing."

## The rule, and its seven tests

Picture `0-you-invent-the-app-builds`. Every tool here, and every step when it is built, is judged by these:

| | Question | It passes when |
|---|---|---|
| 1 | Whose idea is it? | the app brings tools, and for its makers templates of common real city parts: nothing invented, no future, no names |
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
| Close up (D389) | what is drawn when you come near: pavements, lanes, trees, lamps, gardens, roofs, each a number |

A kind is made in three ways: draw a thing, set it as you like, "Save as a kind…" (the short way: three actions);
copy a kind and change it; or from nothing. Change a kind and everything of that kind follows. One thing may differ
from its kind (its own settings win). Kinds are renamed, joined and deleted freely (the things keep their settings).

## Your library

Everything you save, kept in the project: **kinds**; **stamps** (any selection, from a bench to a whole quarter);
**recipes** (for Fill, below); **looks**; **lists of names**. A library goes out as a pack (one file) and into another
map or project, so a world's parts are made once. It starts with plain present-day basics and the templates below
(the user, D388); "Mine only" hides whatever came with the app.

## The makers: the app does the slow part of what you decided

Picture `4-tools`. No maker runs unasked; each works inside the area or along the line you gave, and nowhere else.

| Maker | You give | The app does |
|---|---|---|
| **Layout** (D389) | an outline, a centre or a direction, and a layout | the main roads of a whole city or a part, fitted to the ground; nothing else |
| **Fill** | an area, and one of your recipes or a place to be "like" | streets, lots, buildings and open ground inside the area |
| **Connect** | two or more places and a kind of line | finds the way: round hills, over or under what the kind says, joined at both ends |
| **Repeat** | a thing or a stamp, and where: along a line, in an area, a grid, a ring, on everything found | places it as often and as varied as you say, fitted to the ground |
| **Divide** | an area and sizes | lots along its streets; or any area cut along lines you draw |
| **Names** | a list or samples of yours, and what to name | names from them, kept out of each other's way |
| **Years** | outlines at dates, a brush, or a number | a year for everything inside, spread in between |
| **Skyline** (D389) | peaks: where, how high, how far the heights fall away | a height for every building inside |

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

## Templates: common parts of real cities (D388)

Pictures `10-what-can-go-here`, `11-real-cities-1`, `12-real-cities-2`, `13-real-seafronts`. The rule now reads:
**the app knows how real cities are built; what is new in your world is yours.**

**What a template is.** A recipe that comes with the app, in the same list as the recipes you save and made of the
same numbers. It is named by what it is ("Row houses"), never after a place, a style or a time to come. It is a
starting point: every number shows and changes; it can be copied, changed, hidden or deleted; yours come first in
every list. Nothing of it is on the map until you choose it for a place you gave.

| Form | It fills | Starter templates (✓: measured from real cities) |
|---|---|---|
| **Layout** (D389) | a whole city or a part: its main roads only | Grid of main roads ✓ · Rings and spokes ✓ · Grown along old roads ✓ · Along the shore ✓ · Mesh of motorways, many centres ✓ · Sectors ✓ |
| **Fabric** | an area, with streets, lots and buildings | Row houses ✓ · Houses on lots, on a grid ✓ and in closes ✓ · Blocks round courtyards ✓ · Towers on a grid ✓ · Slabs and towers in open ground ✓ · Old centre ✓ · Small houses on narrow lanes ✓ · Sheds and yards ✓ · Big stores and car parks ✓ · Old town inside a wall ✓ (D389) |
| **Strip** | bands along a shore, a river, a road or a railway | Beach ✓ · Coast walk ✓ · Beach and coast walk ✓ · Beach and park ✓ · Quay ✓ · Marina ✓ · Riverside walk ✓ · Boulevard ✓ · Avenue with a middle walk ✓ · Main street ✓ · Town wall with gates ✓ · Tram line with stops ✓ · Metro line with stations ✓ (✓: measured; D389, D409, D415) |
| **Site** | one bounded thing | Park · Square · Sports ground · School · Cemetery · Car park · Market · Market square ✓ (D389) |

Big single places (a stadium, a motorway junction) stay stamps you draw. An airport, a port and a railway station
could be site templates if the user wishes (airports are measured: below); they are not in the steps.

**Pick, choose, make it yours** (picture `10`, the user's coast example):

1. **You outline the place**, with any selection tool: the pen round an area, a click in a block, a line.
2. **The app reads the place**, facts only: how long and deep, its slope, what it touches (sea, river, road,
   railway), what is inside and beside it. It offers what fits, best fit first, **each drawn for that very place**;
   yours first; "All" shows every template. Pointing at one shows it on the map.
3. **You choose one.** It is built inside the outline and joined to the streets around. Nothing outside changes;
   what you drew or locked inside stays. One undo.
4. **You make it yours**: change a number (the result follows), Try another, swap the template and keep the place,
   give one part another template, pull an edge, draw over it. **Save as my template** keeps the lot under your
   name.

**What real cities do.** Measured from the map (below); every fabric template follows these until you change its
numbers.

| Real cities | Measured |
|---|---|
| Sizes are unequal, by the kind of place | the big footprints against the small (9 in 10 are smaller; 9 in 10 are bigger): 2× in row houses, 2 to 5× in house suburbs, 2 to 8× in blocks round courtyards, 7 to 12× in centres and among towers, 13 to 47× among slabs, 88× among sheds. The biggest building of a place is 7 to 150 times the usual one (a school, a church, a store) |
| Buildings follow their street | 85 to 100 % stand square to it on grids and in blocks; 68 to 81 % in old centres and closes; 39 % in Kibera |
| Walls are shared or not, by the kind | 94 to 99 % share a wall in rows, courtyard blocks and old centres; 1 to 8 % in house suburbs (48 % in the one near Paris) |
| Streets come in a few widths | front to front: 7 to 15 m in Rome, Paris and Madrid; 12 to 22 m in row-house streets; 19 to 21 m in New York and Barcelona; 25 to 35 m in house suburbs; main streets 16 to 65 m |
| Much ground is not built on | built on: 46 to 60 % in most centres and city blocks (29 to 37 % in three), 20 to 49 % in rows, 22 to 30 % in house suburbs, 12 to 22 % among slabs |
| Blocks are long where houses stand in rows, square round a court | 49 × 136 m (Philadelphia), 81 × 155 (New York), 80 × 325 (Lakewood); 132 × 136 (Barcelona), 110 × 140 (Madrid) |
| By the sea | sand 35 to 204 m wide; then 39 to 128 m of walk and road to the first fronts (47 and 58 m where a sea wall stands for the sand); the first row bigger than the rows behind at 11 of 14 and, where floors are mapped (9), never lower |

**The measurements**: 31 neighbourhoods (squares of 600 m to 1.4 km) in ten families and 14 seafronts, from
OpenStreetMap (© OpenStreetMap contributors), with a tool of ours: `docs/research/city-maps/real/` (scripts and
every number; the map data itself is not kept). The tool was checked on sizes known from books: Manhattan's 60 ft
streets and 100 ft avenues read 18.6 and 30.5 m, its 25 ft lots 7.7 m, Barcelona's blocks 132 × 136 m from centre
to centre (133.3). Each place was checked by its picture; nine first picks were dropped and six moved.

**The test of a template when it is built** (as the Earth is the test of the planets): what it makes, measured by
the same tool, must fall inside the range of its real examples (buildings a hectare, ground built on, the usual
footprint, the big against the small, walls shared, fronts apart, the size of blocks), and it is looked at beside
the real squares at one scale.

## A whole city: its layout (D389)

Pictures `17-a-layout-for-the-whole-city` (the tool) and `14-real-city-layouts` (24 real cities, measured). A city
of 50 km cannot be drawn road by road. So the main roads come the way everything else does: **outline, choose,
make it yours.**

**What a layout is.** A template for the main roads of a whole city, and nothing more. It lays ordinary lines of
your kinds inside the outline you drew, fitted to your ground: it stops at the sea, bridges rivers and thins out on
hills, as its numbers say. It lays **no district, no centre and no name**: a centre is where you click. The cells
between its roads are places to fill.

| Layout | You give | Its numbers | Measured in |
|---|---|---|---|
| **Grid of main roads** | an outline, a direction | how far apart; which roads are wider; roads that cut across | Chicago, Phoenix, Toronto |
| **Rings and spokes** | an outline, a centre | how many roads out of the centre; how many rings and where; a half ring | Moscow, Paris, Beijing, Houston |
| **Grown along old roads** | an outline, a centre, the ways out of the city | how many old roads; how often they join; a bypass | London, Tokyo, São Paulo, Rome |
| **Along the shore** | an outline, a shore or a river | how many roads follow it and how far inland; cross streets | Rio de Janeiro, Hong Kong, Dubai |
| **Mesh of motorways, many centres** | an outline, the centres | how far apart the motorways; main roads between them | Los Angeles, Houston |
| **Sectors** | an outline, a direction | the size of a sector; its green middle | Islamabad |

**Made yours** (picture `17`, below the six): drag the centre, a ring, a spoke; bend or delete any road; draw your
own (a layout keeps what is there and joins to it); **give one part another layout** (no real city is one layout
alone); Try another; "Save as my layout…". The numbers are open as everywhere.

**What real cities do, as a whole.** Measured in 24 cities, each a square of 50 km round its centre:

| Real cities | Measured |
|---|---|
| Few are one layout | a clear grid in three (72 to 88 % of the main roads' length runs in two directions; 23 % by chance), a weaker one in six more (46 to 64 %); the rest 25 to 35 % |
| A grid's main roads repeat | every 1.6 km in Chicago and Phoenix (the mile), 2.0 km in Toronto, 1.8 to 1.9 km in Islamabad |
| Ring roads | whole rings in ten of 24, half rings in three, none in eleven; 2.6 to 21 km out; rings of streets where old walls stood, 2.4 to 5.5 km out (Moscow, Tokyo) |
| Main roads | one every 0.7 to 1.3 km where the city is dense; every 1.5 to 2.8 km in planned and thin cities |
| Roads out of the centre | 5 to 24 main roads cross a circle 6 km out (usually 14) |
| The form is in a few great roads | of all main roads' length 33 to 51 % runs outward and 24 to 37 % round (a third each by chance) |
| Motorways | one every 3.1 to 16.7 km (usually 6.3) |
| Railways and metro | 0 to 19 railways leave the city; metro stops 0.4 to 1.1 km apart |
| The first airport | 2.9 to 38 km² (usually 10.8), 4.9 to 28 km out (usually 20); its longest runway 1.5 to 4.3 km |
| Industry | 0.5 to 12 % of the land within 20 km (usually 5 %) |

How far to trust it: one tool of ours on OpenStreetMap (© OpenStreetMap contributors); checked on known sizes
(the mile grid of Chicago and Phoenix reads 1,600 to 1,640 m for 1,609; Toronto's 2,020 to 2,060 for 2,012; four
runways within 1 %; the ring roads of Moscow, Paris, Beijing, Rome and Washington are found where they are). Rings
are named by a rule, and two false ones were left out by hand (London, Melbourne). 24 cities give starting numbers,
not statistics.

## Any era, with the same tools (D389)

Pictures `20-any-era` and `15-real-old-towns`. Nothing in the tools belongs to a time. A maker knows lines, areas
and numbers; what a thing is, how it looks and when it stood is yours.

- **Old towns**: measured in 15 real walled towns, for three templates (Old town inside a wall; Town wall with
  gates; Market square). You draw the wall and click the gates; the app fills the inside.
- **Today**: the layouts and the fabric, strip and site templates above.
- **A time to come, or a place that never was**: no template, on purpose. Your kinds, any height and level, and
  the shape helpers below make plans no real city has. Picture `20`, right: one slice drawn and filled, repeated
  eight times round a centre.
- **Guides and symmetry** (new, by hand): a guide is a line, a circle, a grid or a number of ways round a centre
  that pens and makers snap to. With symmetry on, what you draw or fill in one part appears in the others as you
  work; "Make separate" ends it, and each part is then its own.
- **One map, all its years**: the walled town and the towers that replaced it can be one map (Years, below).

| Real walled towns (15) | Measured |
|---|---|
| Inside the wall | 2.4 to 220 hectares (usually 53); the wall 0.57 to 6.3 km round; a gate each 170 to 1,300 m of wall |
| Streets | 3 to 7 m from front to front at the narrow end, 6 to 15 m usually |
| Blocks | about 60 × 100 m (48 to 87 by 82 to 149) |
| Ground built on | 34 to 57 % in most (20 to 57 % in all) |
| Buildings | the usual footprint 77 to 470 m²; 31 to 52 % of crossings are four-way |
| The largest open place | 30 × 60 m to 96 × 151 m |

Checked on known sizes: Nördlingen's wall reads 2.8 km with 5 gates (2.7; 5), Aigues-Mortes's 1.7 km with 10 gates
(1.64; 10), Siena's Campo 96 × 151 m. Buildings a hectare read too low where a whole block is mapped as one.

## Heights (D389; a side matter, so it stays light)

Pictures `18-heights` and `16-real-skylines`. Every building has a height already. Three things are added:

- **Skyline**: click where the city peaks, drag how high and how far the heights fall away; or brush; or type a
  height on one building. The app gives each building inside its height, with three numbers of yours: how many stay
  low, how much the larger buildings rise above the smaller, and whether heights set by hand are kept (they are, at
  first).
- **Three ways to see them**, the plan staying where you work: heights by colour with shadows at an hour you pick;
  **the side view** along a line you draw (drag a top and the building is that high; on many levels the same view
  is a cut through decks and tunnels); the map tilted.
- **3D programs** get the true heights (Send to…).

| Real skylines | Measured (Manhattan below Central Park: 21,482 buildings, heights known for 99 %) |
|---|---|
| Most buildings are low | half under 18 m, nine in ten under 50 m; the tallest 541 m |
| A few hold most | the tallest tenth of the buildings holds 72 % of the building volume |
| Towers stand together | 79 m from one tower of 150 m to the next; a tower of 150 m stands in 27 % of the 250 m squares, and there 56 % of the buildings are still under 30 m |
| Heights fall away fast | round a tower of 200 m, nine in ten buildings are under 136 m within 150 m, under 50 m at 300 to 600 m, under 26 m at 1 to 2 km |
| The taller, the larger on the ground | the usual footprint 168 m² under 30 m, 699 at 30 to 100 m, 1,646 at 100 to 200 m, 2,800 m² over 200 m |

Central Chicago agrees in kind (3,753 buildings; heights known for 59 %, mostly from floors). Both tallest read
right: 541 m and 527 m.

## Hyper detail on a massive map, in your hands (D389)

Picture `19-detail-close-in`. A city of a million buildings cannot keep every tree and kerb one by one, and nobody
could tend them. So detail has two depths:

| Depth | What | Where it lives |
|---|---|---|
| **The structure** | every street, lot and building, with its outline, height, kind and years | kept on the map, made once when you keep a fill; it never changes by itself, and a print or an export gives exactly it |
| **The close-up** | pavements, kerbs, lanes, trees, lamps, hedges, paths, roofs | in the kind, as numbers; drawn when you come near, the same every time; kept nowhere |

Change a kind's close-up once and every street of that kind in the whole city shows it; nothing is made again.
**Make real** turns the close-up of a street, a block or a district into ordinary things of the map, kept and
yours: move a tree, take one out, give them years. Everything else goes on following the kind. A close-up is as
open as the rest: your kinds have their own, and "none" is a choice.

**Made by the app, held by you.** Every part of the making has its holder:

| Part | Held by you so |
|---|---|
| Where | only inside the outline you drew, or along the line you drew |
| What | the kind, template or recipe you chose; never one the app picked |
| How much | all of it, or one part: only the streets, the lots, the buildings or the heights |
| The numbers | open, with their units; each may follow a field you paint (denser here, lower there) |
| Chance | Try another gives a new draw; each draw has a number, so any comes back |
| What is there | kept and joined to; what you locked or changed by hand is never touched |
| Afterwards | ordinary things: move, change, delete; or make it again with one number changed |
| Never by itself | nothing is made, moved or refitted unasked; a kept city never changes |
| How deep | the close-up follows the kind until you make it real |

## From empty ground to a city: one way through (any order works)

Picture `2-how-a-city-is-made`. No step is required and any can be done again, anywhere, at any time.

1. **Ground and water** (the flat maps' tools; or the place pinned from a planet's region).
2. **The outline and the main roads**: pick a layout, or draw them, or both.
3. **Block it out**: brush "how dense" and "how high" in broad strokes; outline the parts.
4. **Fill** each part: a template, a recipe of yours, or "like there". Try another; keep.
5. **Shores, parks, sites; landmarks by hand; lock** what must stay.
6. **The skyline**; levels above and below ground.
7. **Close up**: set each kind's; make real where a shot goes close.
8. **Years, names, looks**; then Send to…, a poster, the film.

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
- **Rulers**: a tape, a scale bar, and outlines of real sizes to lay beside your work; for reference only. The
  measured places are among them (D389): a block of Manhattan, a ring road of 10 km, a runway of 3 km, a walled
  town of 50 hectares.
- **Guides and symmetry** (D389; above, under "Any era").
- **A picture underneath**: a sketch or a photograph of yours laid under the map to draw over (the flat maps'
  Pictures, D386).
- **The city in numbers**, when you ask: buildings, kilometres of each kind of line, the area of each kind, the
  tallest. Counts only; the app judges nothing.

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

Picture `1-city-workspace`. A city is a flat map on its Map Studio page. **The building tools stand in one column
on the left** (the user, 11 December; D389), each with its picture and its name, in three groups: **Build** (Ground,
Water, Land, Roads, Buildings, Symbols, Names, Pictures, Sheet: the flat maps' tools), **Make** (Layout, Fill,
Connect, Repeat, Divide, Skyline) and, below, Guides and Find. A shelf, not an order; a dot marks a tool the map
has something of.

- **Beside the column, the chosen tool's panel**: its choices and numbers, your kinds with "+ New kind…", your
  library. What was a second bar along the top is here.
- **On the right**: the chosen thing's properties, and the layers.
- **Along the top only**: the pages, the map's name, the look, search, undo, Send to…. **Below**: the timeline.
- The map has the rest. Before step C0 flat maps had two bars along the top, the building steps and the chosen step's
  choices (`docs/research/flat-maps/step1/3-town.jpg`): together about 70 of the 1,118 pixels of height at the
  user's size (read off that picture).

Moving the two bars was step C0 (**done**, D390, 12 December; pictures `docs/research/city-maps/c0/`): the same
tools, the same keys, nothing removed. Measured in the app: the map's room went from 1,280 × 812 to 1,044 × 880
pixels in the first arrangement of panels (68 taller, 236 narrower: the column and the choices beside it are 280
wide, the old strip 44); with the Tools panel floating over the map, 1,328 × 880.

The picture shows Fill at work on the old rail yards: the area outlined, one of the maker's recipes chosen, version
2 of 3, the main roads, the rail and a locked building kept; on the right the area's years and the maker's own two
questions under Find; the timeline at 2050.

## What the app decides by itself, and what was left out

The app decides three things, each within your numbers and each overruled by hand: exactly where each street, lot
and building of a fill lies (by lot; Try another draws again); the way a connected line runs between your points;
how things are drawn when they are small.

| Left out on purpose (the first design had it) | Instead |
|---|---|
| A "future kit" (maglev, sea walls, drone ports…) | kinds of your own; any height, level and place; ground and sea by year |
| A catalogue of places and junctions (airport, stadium, cloverleaf…) | stamps saved from what you drew; common real parts came back as templates for the makers (D388) |
| Periods of history with rules of growth | the years you give |
| Street patterns named after real cities; kinds of district | patterns as numbers; "like there"; templates named by what they are (D388) |
| The app laying out main roads, centres and districts | you draw or connect them; or you pick a layout for the main roads of the place you outlined (D389), which lays no centre, district or name |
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
- **Kept cities never change**: the structure made is stored, not only its recipe; makers carry versions (D269).
  The close-up is not stored: it is drawn from the kind's numbers and the thing's own place by a routine with a
  version, and a kept map keeps the version it was made with, so it too looks the same after an update.
- **Layout** (D389): each layout is geometry from its few numbers (rings, spokes, a grid, lines along a shore),
  cut to the outline and the water, then each road eased over the ground as Connect does. **Skyline**: a height
  from the nearest peaks, the footprint and a draw by lot. **The side view**: the buildings within a band along
  the line, drawn by distance; **the tilted map**: the buildings' drawing with a slanted camera (WebGL if needed).
  **Symmetry**: one part is kept, the others are drawn from it until "Make separate".
- **Exports**: the flat maps' writers with the kinds' names as layer names; glTF (one mesh per tile and kind); OSM
  XML; GeoPackage written with the app's SQLite.

## Not known yet (to measure or try before building on it)

- Drawing 2 million buildings smoothly at the user's map size (pass: 30 frames a second when panning): **measured
  (D391)**, 41 to 61 frames a second with 2.38 million things, in a test browser without a graphics card; not yet
  on the user's computer.
- Fill at size: the concept filled 0.58 km² in 0.3 to 0.4 seconds and made its whole 24 × 15 km in about 7 seconds
  (one thread, a browser here); 50 × 50 km at once is a guess of one to two minutes, in the background.
- How close "like there" comes to the eye; and how odd an example it can follow.
- Whether making a kind is truly three actions, and whether the list of settings is short enough to be read at a
  glance (to try with the user on the first kinds).
- How a flat picture reads with many levels over each other.
- The size of a saved city: **measured (D391)**, 165 MB for 2.38 million things (plain houses and streets).
- Whether Blender, Houdini and Unreal read our OSM and glTF as expected.
- Whether a template's result passes for the real thing: none is built; the test above will say.
- Templates not measured yet: the lanes and pavements of a street (the close-up's first numbers are therefore
  guesses); lots; heights outside two centres of towers. (Measured since: sites, D414; quays, marinas,
  riversides, boulevards, main streets, stops, D415.) Two to five places a family (one for sheds) give
  starting numbers, not statistics.
- Whether a layout fitted to rough ground still reads as its form; the layouts are drawn in the concept, not built.
- The close-up's speed near in, and how it comes and goes between far and near without a jump.
- The tilted map's speed with many buildings; how the side view reads on many levels.

## The steps

Picture `9-the-steps`. The flat maps' five steps are built (D381, D382, D384 to D386, 10 December). The city steps
take over their ground, roads, buildings, names, looks and Send to…, so nothing is built twice. Each step: tests, a
decision entry, the docs, one look in the test browser at the user's map size, the seven tests above; kept maps and
planets unchanged.

| # | Step | After it, the user can | Sessions |
|---|---|---|---|
| C0 | The tools to the left (**done**, D390) | today's flat maps with the building tools in a column on the left and each tool's choices beside it; nothing removed | about 1 |
| C1 | City-size, kinds of your own (**done**: D391, D392, D393) | a flat map of 50 × 50 km with 2 million buildings, measured first (done: kept by the square kilometre, kept pictures far out; no WebGL needed); make, copy and change kinds of lines, areas, buildings and names (the fixed lists become starter kinds); any height and level; a year built and gone on everything; the library and packs | about 3 |
| C2 | Draw, connect, repeat; layouts (**done**: the layout of main roads, D394; the pens and the lock, D395; many at once and stamps, D396; Repeat, D397; Connect, D398; guides and symmetry, D399. Repeat "on what was found" comes with Find, C4) | pens that join by kind, bridges and tunnels by themselves; Connect; stamps; Repeat along a line, in an area, on what was found; lock; guides and symmetry; **a layout of main roads** for a whole city or a part, made yours | about 4 |
| C3 | Fill, with the first templates (**done**: the Fill tool with three templates, row houses, houses on lots, blocks round courtyards, each passing its test, D400; towers on a grid, old centre, small houses on narrow lanes, with bent streets and off square, D401; buildings free in open ground, slabs and towers, D402: seven of the ten; sheds and big stores tried as templates and not kept; templates of your own, each shown in place on pointing, the last fill taken back and changed, D403; Divide: a block or an area into lots, any area cut along a line, D404; "how dense" painted over the map, which every fill follows, D405; streets that end, with the eighth template, houses in closes, D406: the makeable templates are done; the old town inside a wall comes with C4; every fill remembered, changed afterwards in one step round what was locked or changed by hand, D407: **C3 done**) | recipes; fill an area with streets, lots and buildings, or one part only; **pick, choose, make it yours** with the ten fabric templates, each passing its test beside the real places; try another; made again round what is locked or drawn; numbers painted over the map; Divide | about 3 |
| C4 | Shores, sites, old towns; like there; find and change (**done so far**: fill "like there", D408; the Strip maker with four measured seafronts, D409; the old town inside a wall, with gates and a square, D410; Find with kept questions, and many things changed together, D411; names from your lists, D412; looks of your own, D413; the sites, measured, D414; the other strips, measured, D415: **C4 is done**) | the strip templates (measured first where they are not) and the sites; the old town inside a wall; fill "like there"; Find and change, with kept questions; names from your lists; looks of your own | about 3 |
| C5 | Massive, and close in (**done**: the close-up of streets, and the speed measured again, D416; of buildings and land, D417; Make real, and the speed with the close-up, D418) | the map drawn piece by piece as you move; each kind's close-up, and Make real; speed measured again at 2 million buildings | about 3 |
| C6 | Heights, time, 3D | Skyline, the side view, the tilted map; years spread between outlines; ground and sea by year; working in a year; glTF, OSM and GeoPackage under your kinds' names (**begun**: Skyline, and heights seen by colour with shadows, D419; the side view, D420; the map tilted, D421; working in a year, D422; years spread between outlines, D423; the sea by year, D424; glTF and OSM files, D425; **left**: the ground's heights by year, GeoPackage) | about 3 |

About twenty sessions (a guess from the flat maps' pace: the templates added two, D389's parts seven). A city you
can lay out, draw, fill and lock: C0 to C3, about eleven.

**Not planned unless asked**: starting from a real city's streets (D354 took ready-made places out; OSM's licence
asks for credit, and share-alike for its data); traffic, people or a city simulation; interiors; textured 3D.

## Choices for the user (recommendations first)

1. **Where cities are made**: on a flat map, with the city tools (recommended: one place to learn, the same layers
   and exports); or a sixth studio.
2. **How big**: built for 50 × 50 km and 2 million buildings from the first city step (recommended: made city-size
   once, before the tools fill it); or 10 × 10 km first and larger later.
3. **3D first**: Blender first (recommended if the film needs 3D shots); or map software first.
4. **Which templates first** (D388; the user settled that the library starts with templates of real parts): the ten
   fabrics, then the shore (recommended: they fill most of any city); or the parts the film's cities need most,
   named by the user.
5. **The tools to the left, first** (D389): move today's bar of building steps into a column on the left as the
   first step (recommended: the user asked for it, it is one session, and every later step is then built in its
   place); or together with the first city step.
6. **Big places as templates** (D389): an airport, a port, a railway station stay things you draw (recommended
   until a city of the film needs one); or measured and made site templates in step C4.

Until the user says otherwise, the recommendations stand.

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

**D388** brought one thing back, on the user's word and inside the rule: templates of common real city parts, for
the makers only, each a starting point, with numbers measured from real cities.

**D389** (the fuller brief of 11 December) added the whole city, inside the same rule: the building tools on the
left; a fourth form of template, the layout of a city's main roads, from 24 real cities measured; the old town
inside a wall, from 15; heights set in broad strokes and seen from the side, from two real centres of towers; detail
in two depths, with a table of who holds what; guides and symmetry, so that a plan no real city has is as quick as
one every city has.
