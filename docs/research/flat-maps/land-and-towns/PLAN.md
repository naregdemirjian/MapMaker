# Making land and towns on flat maps: the plan (D8021)

28 December 2026. A plan with pictures. **Nothing is built yet; it waits for your go.**

## In short

TO BE WRITTEN LAST (after the trials).

The sheets in `sheets/` show it at a glance:

TO BE WRITTEN LAST.

The trial pictures come from small throwaway programs (`trials/`), not from the app. They show that the idea
works and the direction of the look, not the final pixels.

## 1. What you asked for

The marks this plan must pass, from your message of 28 December (your words in the area's page).

| # | The mark | Your words |
|---|---|---|
| 1 | **One kind of flat map, at any size**, 1 km² to 10,000 km² and more; its size can be changed later | "The region maps and the city maps aren't 2 different map types … able to extend it further or shrink it" |
| 2 | **A town is one with the land**: it follows the terrain, and the ground under it is eased as real towns do it, without handwork | "the city needs to be one with the region … some parts need to just be a bit flattened out" |
| 3 | **You draw and name; the software builds; then you change anything**: a part built another way, more added, or a whole town from a template with no drawing | "I kinda draw it, and it generates … label some different parts … edit it after the generation" |
| 4 | **The look** of buildings and streets far better, never repeating, changed easily; every era | "the art, the aesthetic needs great improvement" |
| 5 | **Land made with brushes that fit**: a coast, a harbour bay, an island, lakes, rivers, valleys, plains, mountains look as if they had always been there | "it almost makes it look like it was originally the coast was starting from there" |
| 6 | **Simple first, deep when wanted** | "organised and simple UI, and it just expands if the user wants to go more and more indepth" |
| 7 | Professional work without friction, as manual as you want; fantasy, modern, future alike | "treated as a professional software for professionals that is easy to use" |

## 2. What exists today, and where it falls short

Checked on 28 December: the code and records read (`STUDY-what-exists.md`), and a village, a filled town, waters
and a coast made by hand in the test browser at your window's size (`trials/tour/NOTES.md`; sheet 1).

| You said | Today | The cause |
|---|---|---|
| "manual creation of almost every building, or road … all just based on the roads" | A village by hand took **69 actions**: six streets clicked point by point, one click a street for houses, then a square, a wall, single buildings. The result is strings of like boxes along white roads. | "Along a road" sets one row of rectangles a side, all of one kind and colour. Nothing places houses by an area. |
| "almost downright impossible to make a large scaled city" | The software can fill: "Old town inside a wall" made 815 buildings in **12 clicks**. But they are long slabs in one direction, with no plots, straight town edges and no road out; its panel is 1,711 pixels of numbers in a 936-pixel window; and seven makers sit in three different steps. | Fill is one grid turned one way and bent by chance. Roads are separate lines, not a net. Layout forgets how it was made. |
| "especially along the terrain" | Streets ran straight up a 12.5 % slope; houses stood as on level ground, 1.9 m of height under one house; the ground stayed as it was. | Only Layout and Connect read the slope. No maker changes the ground. |
| "make some areas flat just for the city … too manual" | Flatten stood at 1,000 m on a view 1.3 km wide: one stroke levelled everything and turned the sea beside the village into land. With a small brush, four strokes left a round shelf with a steep rim. | The brush fits the map, not the view. It levels to the height where the stroke began; nothing levels "under these things". |
| "aren't 2 different map types" | True in the data already: one kind of map with three presets. But a city starts with no land offered, the town makers fold away on maps over 50 km, and a town on a 500 km map stands on heights 500 m apart. | The gallery's presets; one million heights a map whatever its size. |
| "extend it further or shrink it" | The size can be typed in Properties, but **the ground slides off the things** (a hill moved 500 m against the house on it) and a map cannot outgrow its first longer side. Tested by a helper outside the app; not yet seen in the app. | Things are measured from the map's middle, heights from its corner; the map's hidden globe is fixed when it is made. |
| "the look … needs great improvement" | Boxes with a two-tone roof, all alike; roofs show only from 1.2 pixels a metre; from afar specks. Terrain, Light and Flat are the same picture of a town. A look changes 24 colours, never a shape. | The roof comes from the kind; no style, no drawing by size on screen. |
| "a bit of a harbour … a realistic small island" | "Paint sea" bit a round-ended finger into the coast with a dark stepped wall along it; "Paint land" made a round blob 50 m high with steep sides whatever its size. | The sea brush cuts to a depth, the land brush lifts a dome; neither looks at the land around; depth and height do not follow the brush's size. |
| "lakes, rivers, valleys" | Lakes and rivers can be drawn free-hand (since D8001 to D8012). The river that "finds its way downhill" ran in long straight diagonals, through a lake and off the north edge instead of to the sea. No valleys cut by water anywhere. | Water runs cell to cell in eight directions over smooth land; all land is noise. |

**Faults met on the way** (to be mended in the steps they belong to, or sooner if you say):

- A single house drawn near a slanting street comes out as a sliver (12 × 10 m drawn, 2 × 15.6 m made).
- The small bar that appears after each building covers the map: the next drag on it makes nothing, and the wheel
  does nothing while the pointer is on it.
- The size change of a map (above).
- The downhill river's straight diagonals (above).
- A wall drawn by hand crosses streets and houses with no gate.

## 3. Ideas taken from others

The study with its sources: `STUDY-others.md` (what was read on the page and what is from memory is marked there).

| The idea | Seen in | Used here for |
|---|---|---|
| Hand changes are kept apart from what was generated, tied to a street, and find their place again after a rebuild | research on city layouts (Lipp 2011; Vanegas 2012 for plots) | changing a built town (4.5) |
| Preview, adjust, then build, for an area or along streets | MapCity (September 2026), the nearest rival: 2D, no terrain, no fantasy | the Town tool (4.4) |
| The levelling under a city is a separate layer that can be switched off; a road eases the land with a soft shoulder on each side | CityEngine; Unreal's roads. A warning from Cities: Skylines II: slight slopes warp plots | ground works (4.6) |
| The hand gives the big form; the same process as the rest of the land makes the detail; a wide band round the stroke is reworked; water is worked out again | Gaea, World Creator, Mapgen4, terrain research of 2023 | brushes that fit (4.2) |
| Roughness in kilometres, not pixels | Wonderdraft's users (too many inlets on large maps) | every brush's roughness |
| Changing land under an inhabited map: towns, names and roads carry over | Azgaar | land strokes near a town (4.2) |
| What is drawn changes with its size on screen: roof detail, plain roof, footprint, block, built-up area; small houses are enlarged, not dropped; rows along streets are kept | the Swiss and British national maps | drawing by size (4.7) |
| One light for the whole map; plain houses, rich landmarks; vary house by house but hold the part's rules | fantasy cartographers, ProFantasy | the look (4.7) |
| Villages: houses and paths in turn, houses draw paths | research (Emilien 2012) | villages (4.4) |

Not taken: tools that make a picture from a sentence (the result cannot be edited); a model trained on real terrain
(it needs a graphics card and its results cannot be explained).

## 4. The design

### 4.1 The one idea

**A thing on the map has two sides: what you meant and what the software built from it.** What you meant is a shape,
a name, a way of building and a roll of the dice. What was built is ordinary things: heights, water, streets,
houses. The first side is kept, so the second can be made again: another way, in part, or with your hand changes
kept. Every tool below is this idea once more.

It stays inside the rule of 10 December (D387): whose idea, was it asked, can it be anything, is the result yours,
is your work safe, does the software judge, is it the shortest way. Nothing is built until you say so; every
template is a starting point with open numbers; the names are yours.

### 4.2 Land with brushes that fit

Today's brushes cut and pile: "Paint sea" digs a basin and leaves a wall at the shore, "Paint land" lifts a smooth
dome. The new rule for every land brush: **you paint what the land should be; the software makes it the way the
rest of the map was made, and reworks a band around the stroke so that nothing gives the edit away.**

- **Sea into land** lowers the land instead of cutting it: low ground gives way first, high ground holds, so bays
  open in the valleys and headlands stay on the ridges. The sea floor falls away from the new shore.
- **Land into sea** rises with the map's own relief, continued from the same maker and seed, so hills run on across
  the old shore: an island, a peninsula, a filled bay.
- **The stroke just made stays live**: its roughness, height and "Another one" re-form it until the next stroke.
  After that it is ordinary land. One Undo each, as now.
- **Kinds**: Sea, Land, Range, Hills, Valley, Plain first; then Cliff, Plateau, Canyon, Crater, Dunes; and **your
  own**: any piece of land copied and painted elsewhere, fitted in the same way.
- **Controls**: Size, Height or Depth, Roughness (in kilometres), Another one. Under "More": the size of the
  detail, the width of the reworked band, old or young (worn or sharp), the kind of shore, and "keep towns dry".
- **Water follows**: rivers and lakes are fitted again after a stroke without a button. "Rivers of this land":
  paint an area and the streams the ground implies appear, joining into rivers; a river brush follows the lowest
  way near the stroke; lakes fill hollows; deltas at mouths.
- **Weather** (water-cut valleys in a painted area) with the planets' own water engine: only if its trial holds.
- The plain brushes (Raise, Lower, Smooth, Flatten, Roughen, Terrace) stay, and "Fit to the land around" can be
  switched off for a plain cut.

### 4.3 One map at any size

In the data a Region, a flat map and a city map are already one kind; they differ in their first size and in which
tools show. So:

- **One "Flat map"** in the gallery, with sizes as presets (village, town, city, region, your own). Every tool at
  every size; the town tools no longer fold away on maps over 50 km.
- **Changing the size mended and widened**: today the ground slides off the things, and a map cannot outgrow its
  first longer side. New: pick the side that moves; the ground stays under the things; grow past the first size;
  what a smaller frame leaves outside is kept until you trim it.
- **The ground finer where it is needed.** Every map has about a million heights (500 m apart on a 500 km map), and
  one finer level where a small brush worked. New: as many finer levels as the work needs, kept only where
  something was made, and **read by everything**: waters, the town builder, 3D and game files (today only the
  picture reads the fine level).
- **The land's own small shapes.** Below its cells a map is smooth, so close in every slope is a plain ramp. The
  maker that shaped the hills can go on to smaller shapes (little valleys, knolls) from the same seed, as real
  ground that waters and towns see. This is the open choice of 22 December ("small ridges and gullies"), now with a
  stronger reason: a town needs real ground to stand on. New maps would have it; a kept map only when you switch
  it on.
- **Extending fills with more of the same land** (the maker goes on beyond the old frame), or sea, or even ground.

### 4.4 A town in six moves

The Town tool is one place for what seven makers do apart today (Layout, Connect, Fill, Divide, Strip, Site,
Along a road). They stay, as the route by hand.

1. **Paint where the town is** (a brush or a pen), on any flat map, at any zoom.
2. **Name its parts, if you like**: paint or outline a part and type a name. A name can call a **way of building**:
   each way answers to words ("harbour", "old town", "market", "farms"), and you teach it your own ("the
   Warrens"). An unnamed part takes the town's way.
3. **Mark what you care about, if you like**: roads that leave, the market, a wall's line, a landmark, a place
   to keep clear. Nothing is required.
4. **Preview, then Build.** Streets appear first as a sketch you can still push; Build makes ordinary things.
5. **Change any part**: another way, other numbers, "Another one", a pushed edge. Only that part is rebuilt; the
   streets join up again at its seams; what you changed by hand stays.
6. **Work by hand as far as you want**: every street, house and wall is an ordinary thing. "Make it yours"
   freezes a part for good.

And with no drawing at all: **click a place and pick a settlement template** (a village, a port town, one of your
own saved towns). The software proposes the outline and the parts as the same editable areas, on the land as it
is: the harbour at the water, the market where the roads meet. You adjust or accept; then Build.

**What the builder does** (each stage seeded and repeatable; one part can be built alone):

| Stage | What | How |
|---|---|---|
| The site | slope, water, heights, roads coming in, your marks | read from the fine ground |
| Main streets | from your marks to the market, the water, the gates | cheapest ways over the terrain: a street climbs slanting, follows valleys, shares its way with others |
| Side streets | by the part's way: tangled, along the contours, a grid lined up with its main street, a ribbon | grown from the main streets, joined into one net |
| Plots | along the streets as they bend; never deeper than half a block | by the way's numbers (measured from real towns, D388) |
| Buildings | types of the way, varied by rule; landmarks richer | square to their street, as real ones are (85 to 100 %) |
| **Houses first** | villages and farmsteads: houses and yards placed by the land, paths follow | for parts whose way is not led by streets: your complaint that today every house hangs on a road |
| Edges | walls with towers and gates, bridges, quays and piers, gardens and fields at the town's edge | today's Strip and Site become ways of building |
| Ground works | see 4.6 | |

**The street net.** Today each road is a line of its own. The builder, and every later change, needs roads that
know where they meet: junctions and the blocks between them, read from the lines as drawn, yours and built alike.

### 4.5 Changing a built town

"Edits are not just sliders or brushes": the kinds of change, each for its own case.

| Change | For |
|---|---|
| A pen: draw a street, a wall, an outline | adding by hand; it joins the net, the plots beside it re-form |
| Drag a junction, a street, a building, a landmark | the plots along it re-form; a landmark makes room for itself |
| Push or paint a part's edge; split or join parts | the town grows or a quarter shrinks |
| Town brushes: denser, bigger plots, higher, greener, older, clear, fill | change by feel over any area |
| "Another one" on a part, one block, one street's sides, one house | the same wishes, another chance |
| Another way of building on a part or a lassoed piece | "generate the north another way" |
| The way's numbers; under "More" its full rules | exactness |
| Stamps: a landmark or a group you saved | plots make room |
| Choose by rule (exists) | change many at once |
| "Like there" (exists) | build this part as that one of yours is |
| Keep this (a lock); Make it yours | protect one thing; freeze a part |
| Years (exists) | growth over time |

**How hand work is kept.** A fill already remembers how it was made and keeps hand-changed things when refilled
(D407). That memory becomes the part's. A thing you changed or placed is yours: a rebuild leaves it, treats your
streets as fixed, your buildings as places to build round, your cleared places as empty. Built things carry a
stable key, so the same wishes give the same town. Slivers left at seams are joined to their neighbours' yards.

### 4.6 Ground works: the town shapes the land, and can let go of it

- A street is eased along its length (a limit of steepness by its kind) with a soft shoulder each side; a house
  stands on a pad level with its street's front, so plots step down a slope as terraces; squares and quays are
  level; a wall where a step is high.
- **The land you shaped is never overwritten.** The works are a layer on top, worked out from the streets and
  buildings themselves, so they move with them and go when a part goes. Switched off per map; strength per part
  ("leave the land", "ease", "terrace", "level").
- Shown in the relief, the height lines, 3D and game files.

### 4.7 The look

Today a look changes colours only; roofs show only very close; from afar a town is specks.

- **Drawn by size on screen**: close, roofs with ridges, lit and shaded by the map's one light, shadows as long
  as the building is high, yards, garden trees; nearer the middle, plain roofs and footprints; further, blocks;
  from afar, the built-up area and its main streets; on a region, a town's sign and name.
- **Styles are part of a kind**: roof forms, materials, tones, details, and how far each may vary from house to
  house. A part holds its own rules (its material, its density, its angle to the street), so quarters differ and
  no two houses are the same.
- **Looks restyle towns too**: Plan, Lit roofs, Figure-ground, Heights by colour, Night; and your own. A part can
  overrule (the rich quarter's red tiles).
- Trees, hedges, gardens and fields become kept things with a drawn pattern, not scattered anew at each drawing.
- A kept map keeps its present drawing until you pick a new look for it.

### 4.8 The interface

- The Tools panel gains **Town** (with Village and, later, Countryside) above the steps by hand. Ground's brushes
  gain the kinds of 4.2.
- Every tool shows two to four controls; **More** opens the rest; "Another one" wherever chance has a part.
- A **list of the town's parts**: name, way, built or changed, Keep, Build.
- Click any built thing: its handles and the few things that can be done with it.
- In the software's own plain look (D662).

## 5. The trials

TO BE WRITTEN after the trials (sheets 2 to 6).

## 6. The steps

Five rounds. Each step ends with something you can use; each is a fresh session with a brief of its own (the aim,
the files, the pictures, what was tried, the mark to pass), judged by the area's main session in the app at your
window's size. Kept maps must open the same after every step. The effort is `docs/STREAMS.md`'s.

**Round A: first proofs in the app (about 3 sessions)**

| Step | You will see | The mark to pass | Effort |
|---|---|---|---|
| A1 | Sea and Land brushes that fit (4.2): a bay, an island, a peninsula | beside the map's own coast at three zooms; no wall, no dome; nothing changes outside the band; live while painting as now (a piece in 30 ms, the picture 0.3 s after letting go) | xhigh |
| A2 | The stroke just made stays live: roughness (in kilometres), height, Another one. A brush opens at a size that fits the view, not the map | a change re-forms the stroke within 0.3 s; one Undo | high |
| A3 | One "Flat map" in the gallery; a city may start with land; the town tools at every size; **the size change mended**: any side, past the first size, the ground stays under the things, what is outside is kept | a house on a hilltop stays on it through every change of size and back | xhigh |
| A4 | Towns drawn by their size on screen: lit roofs sooner, shadows, footprints, blocks, the built-up area, a town's sign on a region. The sliver houses and the bar over the map mended | the same town at six sizes beside real town plans; 41 frames a second or better on the largest town on record | **max** |

**Round B: the town builds itself (about 5 sessions)**

| Step | You will see | The mark to pass | Effort |
|---|---|---|---|
| B1 | Streets that meet are joined; blocks are known | a street dragged at a junction stays joined; no round end shows past a join | xhigh |
| B2 | A painted part built on real ground: main streets, side streets, plots, houses, landmarks; preview, then Build. First ways: old town, rows on a lined-up grid, houses with gardens, village (houses first) | measured inside its real examples' ranges and looked at beside real places at one scale (D388's test); on a slope no street over its limit, no house on water or in a street; a square kilometre previewed in 1 s, built in 3 s | **max** |
| B3 | The Town tool: parts with names that call ways of building; marks; the list of parts; walls with towers and gates; today's Strip and Site as ways for edges and sites | a town of five named parts from first click to built in under a minute | high |
| B4 | Ground works (4.6) | seen in the relief and the height lines; no step over the way's limit between a street and its houses; switched off, the land is as before to the millimetre; 3D and game files carry it | xhigh |
| B5 | Changing a built town: one part rebuilt alone, seams joined, hand work kept, Keep, Make it yours | the same wishes give the same town twice; a hand-changed house survives ten rebuilds; no sliver left at a seam | xhigh |

**Round C: the ground at every scale; water (about 4 sessions)**

| Step | You will see | The mark to pass | Effort |
|---|---|---|---|
| C1 | Finer ground where needed, read by waters, the town builder, 3D and files | a town on a 500 km map stands on ground as fine as on a 5 km map; the file grows only where work was done | xhigh |
| C2 | The land's own small shapes (decision 2) | beside the same land without them at three zooms; the far view unchanged; a kept map unchanged until switched on | xhigh |
| C3 | Extending fills with more of the same land; starts whose coasts come from their land (new maps only) | the join cannot be found from afar | high |
| C4 | Range, Hills, Valley, Plain as brushes that fit | as A1 | high |
| C5 | Waters that make themselves: rivers of this land, the river brush, lakes in hollows, deltas; water fitted again after a land stroke; the downhill river's diagonals mended | a river reaches the sea or a lake, never runs straight for long, never crosses a lake | xhigh |

**Round D: depth (about 5 sessions)**

| Step | You will see | Effort |
|---|---|---|
| D1 | Edits that re-flow: drag or draw a street and its plots re-form; a landmark makes room; town brushes (denser, bigger plots, higher, greener, older, clear, fill) | xhigh |
| D2 | Growing: paint more and the town grows from its streets; by years | high |
| D3 | A whole settlement from a template with no drawing: the proposal as editable parts; "Save this town as a template" | xhigh |
| D4 | Ways of building opened up at three depths; your own building types; kept in the library and packs | high |
| D5 | Looks that restyle towns (Plan, Lit roofs, Figure-ground, Heights by colour, Night, your own); a part's own materials; trees, hedges, gardens and fields kept and drawn | xhigh |
| D6 | Edges and pieces: bridges, quays and piers, harbour basins, moats, the town's edge of gardens and fields | high |

**Round E: more worlds (about 4 sessions)**

| Step | You will see | Effort |
|---|---|---|
| E1 | Eras as packs: present-day (lots, blocks, motorways, rail yards), then future. Shapes and patterns only: what they are for is yours (D387) | high |
| E2 | Weather: water-cut valleys in a painted area, if its trial holds; with the Map Studio's area, whose engine it is | xhigh |
| E3 | More kinds of land (cliff, plateau, canyon, crater, dunes) and your own pieces of land as brushes | high |
| E4 | The countryside: paint where people live; villages, farms, fields and the roads between them | xhigh |

About twenty sessions in all, **a guess**: the two sessions of 22 December made twenty decisions (D8001 to D8020).
The two steps marked **max** make the looks that the rest stands on.

## 7. The decisions that are yours

| # | The choice | My advice |
|---|---|---|
| 1 | **The order.** Round A first (land that fits, any size, the town's look: quick, seen at once), then B (the town builds itself). Or B first. | A first: three sessions, and B's towns then stand on a mended map and a look to be judged by. |
| 2 | **The land's own small shapes** (4.3): the open choice of 22 December, now as real ground. | Yes. New maps have them; a kept map only when you switch them on. |
| 3 | **The first ways of building**: old town, village, rows, houses with gardens and a harbour first; then present-day; then future. | That order; say if modern or future should come sooner. |
| 4 | **The first looks for towns**: Lit roofs and Plan first; Figure-ground, Night and Heights by colour after. | That order (sheet 5). |
| 5 | **When to start, and with which model.** The week's limit of the first model resets on 31 December, 08:00 UTC; until then no new session on it unless you say so. | Start A1 to A3 now on the second model at full effort; keep the two look-making steps (A4, B2) for the first model after the reset. |

Recorded, not asked: a whole town from a template with no drawing was not wanted on 10 December (D387) and is
wanted now, in your words of 28 December. It stays inside D387's rule: the proposal is shown first, and nothing
is built until you say so.

## 8. What is not known

- **Whether built towns pass for real.** The trial is a first rough one. The test that counts is D388's: measured
  inside real towns' ranges and looked at beside them.
- **The fitting brushes' speed while painting.** The trial works a whole stroke at once (TRIAL TIMES); the app must
  do it piece by piece.
- **Finer levels through every reader**: memory and file size (one level costs 22 KB a tile today).
- **The small shapes**: about twice the work of a near picture (a guess of 22 December).
- **Weather**: WEATHER LINE.
- **The size mend** reaches the map's hidden globe: how a kept map's things follow is not worked out.
- **Hand work through rebuilds**: the hard cases (a kept street cut by a new outline) are not designed.
- **The rounds' sizes** are guesses.
