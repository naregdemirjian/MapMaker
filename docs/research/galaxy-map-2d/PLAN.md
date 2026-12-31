# 2D galaxy maps: the plan (29 December 2026, D3040)

The user's wish (29 December): "Ok now it's time for us to work on 2d galaxy maps ... By 2d I don't mean just a standard top down
view, but more of just a 2d real 'map' like kind of view to it, instead of directly looking at a 3d object. So first, lets plan
this out, how it will work, how borders and everything like that would work on this and routes. Check out the star maps one ...
But most importantly: is how the actual galaxy would look. Come up with several different possible designs. Since there will also
be several templates to choose from".

**Built so far (part 6): G1 and G2, all eight designs; G3, the borders; L1, the designs made over.** The rest is the plan. Its sketches are drawn by hand-written scripts (`trial/`) to show the
direction: they are not the app's drawing. They use the app's own default Milky Way: its picture from above, its arms' lines and
names, its 600 systems. The five powers and four lanes are invented examples.

## 1. What it is

A third choice under the **View** button of a galaxy map: 3D, Picture, **Map**. It is the same galaxy map: the same powers, held
systems, lanes and dates. A view changes nothing of a map (D438). What the user sets in one view shows in the others.

Not a new kind of map, and not a star map made huge. Why (read from the code, 29 December):

| Fact | What follows |
|---|---|
| Star maps with borders end at 200 light-years; their flat plane is a piece of a sphere at 1,000 light-years a unit | a galaxy of 120,000 light-years does not fit their screen without rescaling all of it |
| Their tools hang on star rows the user adds; a galaxy's systems are made from its settings and numbered | two different stores; a copy would split a galaxy's history in two |
| Their border engine is one pure routine with no star limit; only its limits are in light-years | **it can draw a galaxy's borders**, fed with the galaxy's held systems and a scale |
| Its speed, measured by a made-up run: 2,000 systems 0.6 s, 5,000 systems 1.6 s, uncached | kept results and work in the background are needed, as star maps do |
| The galaxy map has a flat chart today, three steps down in Looks; View offers only 3D and Picture | today's chart becomes the template "Photograph" and is found at last |

So: the Map view is the galaxy area's own screen part, which **borrows** the star maps' border engine, their way of moving borders
through time, and their idea of templates. The one change in the star maps' own file (an optional scale for the engine's limits) is
settled by the control room (D12016): this area may add it when building starts, with nothing passed giving the same borders as
today, held by a test, and noted on the star maps' page.

## 2. How the galaxy looks: eight designs

Made over in L1 (31 December, D3063 to D3071) after the user's judgement of the first ones ("they just feel and seem too
simple"; `BRIEF_L1.md`). `l1-eight.jpg`, bare `l1-eight-bare.jpg`, near by `l1-eight-close.jpg`; each at full size `l1-full-*.jpg`.
What each is for, what that use needs to see and where it stands on the map: **`DESIGNS.md`**. Each is drawn from what the galaxy
itself knows (its stars, dust, young stars and gas, its arms' lines), so a galaxy from the Galaxy Studio shows rightly in each,
also one without arms; every number on a map is that galaxy's own.

| | Design | Kind | The galaxy is drawn as |
|---|---|---|---|
| 1 | Luminous | instrument, dark | light: old stars gold, young ones blue, gas rose, warm dust ember, each a projection of its own |
| 2 | Atlas | old | a round print from stone in night blue on ivory paper, with an index and figures (about 1890) |
| 3 | Photograph | beauty | its own picture from straight above, tinted by hand where a power holds ground |
| 4 | Celestial plate (was: Relief) | fantasy | gold and silver wire inlaid in blued steel, the powers in enamel |
| 5 | Antique chart | old, fantasy | a line engraving on vellum, the lines winding as its arms wind (about 1690) |
| 6 | Command table | instrument, dark | measured starlight, dust and gas under sectors, rulers and read-outs |
| 7 | Route diagram | instrument, light | a pilot's chart: lanes with distances and bearings on a quiet, true galaxy |
| 8 | Schematic | instrument, light | a scientific plate: measured light with its lines of equal light, arms, bar, tables |

**Every rule a design follows has a control** (D3063): the button "Look" beside the designs; kept with the map, for each design by
itself; "As the design has it" brings back what it was. How many single systems show and from where they come in, names, how
strong the galaxy and the powers' grounds are in all eight; the rest is each design's own.

## 3. Borders (`galaxy-2d-borders.jpg`)

The star maps' rule holds: **the user says what a power holds; the software draws the border.**

- **By reach** (A): every held system spreads a soft ground to its reach; grounds of one power merge; a gap between neighbours.
  The controls of star maps (built, G3a): reach, roundness, bridging, strength, gap, tiny islands and holes.
- **By sectors** (C; built, G3b): the galaxy is cut into sectors (rings and wedges, squares, hexagons); a power holds whole sectors.
- **By hand** (built, G3b): a brush and drawn areas for stretches of space with no named system; treaty lines; areas kept clear.
- **Following the arms** (B): a dial that lets a power reach farther along dense arms than across the gaps. **In the sketch it
  changes little**, because the systems already lie along the arms. Not worth building unless the user wants it.
- **Standing** (built, G3a): held, occupied, disputed, sphere of influence, neutral zone, alliance, as on star maps, and fronts,
  closed and open borders. Kept on what holdings are kept on; relations where the relationships are.
- **Through time** (built, G3a): borders change at dates and move smoothly, as they do now in 3D and on star maps.

## 4. Lanes and routes

Today a lane is a straight dashed line between two systems. On the Map view a route has many stops, a kind (trade lane, jump
route, patrol line, frontier road, journey, own), a name written along it, dates when it opens and closes, and a traveller for a
journey. A route may be laid **through the systems on the way**, so that it runs along the arms (the sketches' lanes are found
this way). Old lanes stay as they are and show as routes of two stops. In 3D the same routes show as lines.

## 5. What else stands on the map

- **Names by size of view** (`galaxy-2d-zoom.jpg`): far out the powers, arms, capitals and great lanes; closer every system; at
  the end a link opens the star map or solar system of a place (links exist: D450).
- **Places and regions**: the galaxy's own (the middle, the bar, the arms, clusters, clouds) and the user's (a nebula, a rift, a
  hazard zone, unknown space), drawn or wrapped round systems; free text.
- **Grids**: rings and degrees, squares, hexagons; sector names.
- **Furniture**: title, key, scale, date, a compass to the galaxy's middle.

## 6. Building it: the steps

Each step a sub-session on `claude/galaxy`, with pictures from the app at the end. Sizes are guesses.

| Step | What | Size |
|---|---|---|
| G1, **done** (29 December, D3041 to D3044) | The Map view under View, with the first designs (Luminous, Atlas, Photograph) drawn by the app from the galaxy's own layers; today's powers, systems and lanes on it; borders by the star maps' engine; names by size of view | large |
| G2, **done** (29 December, D3045 to D3052) | The other five: Relief, Antique chart, Command table, Route diagram, Schematic; the eight chosen by small pictures of the very galaxy; G1's faults; a kept picture moved where the card is slow | large |
| G3a, **done** (29 December, D3053 to D3057) | Borders shaped for the map and for each power; systems occupied, disputed, in a sphere of influence; fronts, allies, neutral zones, closed and open borders; each in all eight designs; borders that move with the date | large |
| G3b, **done** (30 December, D3058 to D3062) | Ground drawn by hand with a brush and a shape, places kept clear, treaty lines, dated as borders are; a grid of sectors in each design's own hand, and borders that run along it; speeds on a real graphics card | large |
| L1, **done** (31 December, D3063 to D3075; `BRIEF_L1.md`) | The eight designs made over after the user's judgement: four instruments, three old charts, the Photograph; the Relief became the Celestial plate; no single systems in the whole view of six; the panel *Look* with a control for every rule a design follows | large |
| Borders less round (proposed in L1, D3072) | An outline that is not circles round systems: straight surveyed stretches with corners, a line along the disc's own edge, a slight waver for the old maps; a control from soft to angular | middling |
| G4 | Routes: many stops, kinds, names, dates, through the systems on the way, journeys | middling |
| G5 | Places, regions, text, grids, furniture | middling |
| G6 | Pictures and posters out, speed with 5,000 systems, every starting galaxy looked at in every design (the settings of each design came in L1) | middling |

## 7. Known, guessed, found

- **Checked**: the facts in part 1 (two readings of the code; the speeds by a made-up run of the border engine). In the app (G1)
  the borders of 535 held systems take 330 to 550 ms, beside the page.
- **Checked in G1 and G2**: all eight suit a round galaxy without arms too (the Schematic draws it by lines of equal light) and a
  barred spiral of the Studio. **Not looked at yet**: the other starting galaxies in every design (G6). **Guess**: the sizes of the steps.
- **Found**: close in, under some 10,000 light-years across, the galaxy's own layers have no finer detail (the dark dust goes
  soft in the last sketch). Lines and names stay sharp. That is where a star map takes over.
- **Found, a fault of today**: the flat chart of a galaxy is hidden three steps down in Looks, and pictures sent out follow that
  setting, not the View button.

## 8. Decided by the user

29 December: "Build all eight". First Luminous and Atlas, with Photograph, in G1 (`BRIEF_G1.md`); the other five in G2.
31 December: they are "too simple"; the electronic ones must be what travellers of a galaxy would work from, the old ones old,
fantasy, vintage and without thousands of stars; borders are too round; a slider for every such thing; the looks come first
(the whole of it: `BRIEF_L1.md`). Built in L1.

## The scripts

`trial/`: `dump.ts` writes the Milky Way's arm lines, names and systems (`node dump.ts model.json`); `fields.py` the layers from
the picture; `scene.py` the example powers and lanes; `designs.py <name>` one design; `extras.py` the border and zoom sketches;
`sheet.py` the sheets. They read and write the folder named by `G2D`. Needs numpy, scipy, Pillow and a built app for the fonts.
