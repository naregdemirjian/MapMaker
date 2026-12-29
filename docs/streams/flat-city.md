# Flat maps and city maps (area 8)

Branch `claude/flat-city` · decisions in `docs/streams/flat-city-decisions.md`, D8000 to D8999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up. The branch starts from the joined copy at D660.
- **22 December 2026, D8000: the overhaul of flat landscape maps is planned, not built; it awaits the user's go.**
  The plan, six sheets for the user and the study: `docs/research/flat-maps/landscape-quality/` (`PLAN.md` first).
  Five decisions are the user's (the plan's part 5). Next, on the go: the plan's steps 1 to 3 (colours and lines
  tied to real heights; relief that reads; the three views), measuring the drawing's speed before step 2.

- **22 December 2026, the go given** ("start the steps and do them all automatically"; the five decisions as
  recommended). **Built and joined: steps 1 to 8 and 10 to 12 (D8001 to D8012), the brush as paint (D8013), and the
  mends after the parent's look (D8014: small maps calm, the grain fine, a stroke lands in a third of a second).**
- **Next, the user's word ("Build sharp close-ups"): step 9, in a session of its own** (D8009; the notes below).
- **22 December 2026, step 9 under way in its own session.** Part one built (D8015): from near the ground is drawn
  for the screen's pixels (sharp light, smooth height lines); nothing kept changes. Next in the same session: the
  starts' squares (D8016, built), then finer heights where the user works (**part two, built: D8017**: a small
  brush from near makes shapes as small as itself, on cells 8 times finer kept only where worked). **Every part of
  step 9 is built and joined; the user wants to be told so** (the parent tells them).
- **After the parent's looks (22 December)**: zooming from near as quick as it was (D8018); land made now without
  straight crests (D8019); the Island start fits every map shape, sea all round (D8020). The parent looked at the
  whole step at b2049a2 and told the user that every part is done.
- **Open for the user, not started: "way 3"**, made land's own fine shape close in (a start or builder keeps its
  seed and how much detail a cell has; the near pictures work its finer ridges out where looked at). About as much
  work as D8017 again; the maker's detail carried finer, so it touches the rule against made-up detail. Without it
  close-ups are clean but soft except where brushed close in.
- **28 December 2026, D8024: the overhaul is being built to the one-week plan: ten steps**
  (`docs/research/flat-maps/land-and-towns/BUILD-PLAN.md`, part 4, "The plan for one week"; the full list of 40
  steps is the store for later). **The user's priorities: modern and future cities first, old towns second, land
  third.** Good enough is the mark; nothing put back from "Left for later". **Two sessions side by side**, each
  step a fresh session with a brief in `docs/research/flat-maps/land-and-towns/briefs/`: the towns track (T1, T2,
  T6, T5, T4, T7; decisions D8030 to D8049, then D8080 to D8119) and the look and land track (T3, L1, L2, L3; D8050 to D8079). The
  user allowed the most able model for the hardest step (T1) on 28 December; it runs at `xhigh`, not the `max`
  named before, because usage is short and the mark is "good enough". The other track runs on the second model.
  **If usage ends, carry on from the two bullets below.**
- **28 December 2026, D8025: six example cities made and sent** (`trials/examples/`, scripts in `kit/examples/`):
  what a hand draws, what the builder makes, the moves counted, and four real edits of a built city. What they
  taught steps T4 to T6 is the list in D8025: **put it in those steps' briefs.**
- **28 December 2026, 14:23 UTC**: L1 judged from its pictures and accepted; **step L2 (a map of any size) started in
  its own session** (brief `briefs/L2-any-size.md`); T2 (the Town tool) still under way in its own.
- **28 December 2026, 14:43 UTC**: T2 (the Town tool) judged from its pictures and accepted; **step T6 (big cities)
  started in its own session** (brief `briefs/T6-big-cities.md`, with D8025's list in it). The main session ran the type
  check and the whole of `npm test` on what was joined (c8c3c557): 2,982 of 2,982.
- **28 December 2026, 16:43 UTC**: L2 (a map of any size) judged from its pictures and accepted; **step L3 (more land
  and water), the last of the look and land track, started in its own session** (brief `briefs/L3-more-land-and-water.md`).
  An empty map up to 50 km opens on the Town tool since T5 (D8049).
- **28 December 2026, 17:57 UTC**: T6 (big cities) judged from its pictures and accepted; **step T5 (changing a built
  city) started in its own session** (brief `briefs/T5-changing-a-built-city.md`, decisions D8045 to D8049). After L3:
  T4 (the ground made fit), beside T5 (decisions from D8080).

- **28 December 2026, 18:45 UTC**: L3 (more land and water) judged from its pictures and accepted: the land track's three
  steps are done. **Step T4 (the ground under a city) started in its own session** beside T5 (brief
  `briefs/T4-the-ground-under-a-city.md`, decisions D8080 to D8085). Left after these two: T7, a settlement from a template.
- **28 December 2026, 20:09 UTC**: T4 (the ground under a city) judged from its pictures and accepted. **Step T7 (a whole
  city from a template), the plan's last, started in its own session** beside T5 (brief
  `briefs/T7-a-city-from-a-template.md`, decisions D8086 to D8090).
- **28 December 2026, 22:07 UTC: all ten steps of the one-week plan are built, judged and joined** (36f7e6ce is also the
  joined copy). T5 and T7 judged from their pictures and tried in the app by the main session: a city of several centres
  on a south coast 42 km across, 5 actions, 58 s, 1.69 million buildings; a city 10 km across, a port of 7 km, a village. The
  whole suite on T5 and T7 together: 3,071 of 3,071 (before D8090, which T7 checked itself).
- **After the plan, what a user will notice first** (none begun; the user decides): no trees, fields or countryside round
  a city; no quays, rail yards, works or airfields in a harbour or a city; the village template looks like a small
  planned town; a park drawn into a city gets no street along its edge; loops of main roads with gaps round small
  centres; a new range is much sharper than old hills beside it. The rest: `BUILD-PLAN.md`, "Left for later". Next free
  numbers: main session D8027; towns D8085, then D8091; look and land D8076.
- **28 December 2026, 22:41 UTC: the user has a Mac version with all ten steps** (D8026; from the joined copy, `18126648`;
  `main` not moved). What they find in it comes next, as they ask.
- **On Windows 15 of 3,030 tests fail** (a build started by mistake on 06ed8626, 28 December): files still held open when a
  test tidies up, line ends, and two tests of ours that start a shell script (`flat-linked.test.ts`). No fault of the app
  was seen in them, but the installer is not made while they fail. To mend before the next Windows version.
- **Towns track**: step T1 (the builder) built on 28 December (D8030 to D8032). **In the app**: Fill's panel
  has "On the land": the area is built by the town builder on the real ground (main streets found over the
  ground, quarters each from its own seed, five patterns: grid, rings and spokes, closes, tangled, along the
  slope; buildings by Fill's nine recipes), kept as a remembered fill with the builder's numbers, its things
  packed. Code: `src/domain/flat-net.ts`, `flat-town.ts`, `flat-town-map.ts`; the door in `FlatFill.tsx` and
  `flat-tool.ts`; tests `test/flat-net.test.ts`, `test/flat-town.test.ts`. Pictures of four parts of 2 km² on a
  city map with hills and sea: `docs/research/flat-maps/land-and-towns/trials/T1/` (made by `kit/t1.mjs`).
  2 km² are shown in 0.1 s and kept in 0.5 s. **Faults seen, not mended**: the list at the end of D8030 to
  D8032 (much of a net over its kind's steepness on hills, said not avoided; rings broken on steep ground; two
  parts side by side in open land do not meet; no wall, gates or square on the land; no villages).
  **Step T2 (the Town tool) built on 28 December** (D8033 to D8037; next free D8038). **In the app**: "Town", the
  first of the tools "Made for you": the city is painted or outlined, its parts painted and named (the name calls a
  way of building), the streets show as a sketch, Enter builds (one Undo); a list of the parts with their state, four
  plain controls, More, All numbers, a centre, places kept clear, another roll, one part built again alone, a second
  city. A city of five parts takes 16 actions and 24 seconds; a part built again leaves all else identical; 91 km² are
  built in 4 s, 200 km² are the most in one go. Code: `src/ui/flat-town-tool.ts` (the hand, the sketch, building),
  `src/ui/components/FlatTown.tsx` (the panel), small hooks in `flat-tool.ts`; the plan, without the interface, in
  `src/domain/flat-town-ways.ts`, `flat-town-parts.ts`, `flat-town-plan.ts`; tests `test/flat-town-plan.test.ts`; the
  script of the user's actions `kit/t2.mjs`, its pictures `trials/T2/`. **Faults seen, not mended**: the list at the
  end of D8033 to D8037 (steep streets on hills, T-ends across parts, stubs at the open edge, no quay).
  **Step T6 (whole modern cities) built on 28 December** (D8038 to D8043; next free D8045). **In the app**: "Main roads"
  in the Town tool: to the centre, crossing, none, or one of Layout's six with its own numbers, laid over the real ground
  with straight bridges and sketched before Build; they cut the city into quarters, each built from its own seed. With a
  layout, or over 200 km², the quarters are built in the background by side threads, nearest the middle of the view first,
  while the map stays in use (Pause, Stop, "Build the rest"); the whole build is one Undo; the hand "Quarter" builds one
  again alone; what is to come shows from afar as a tint; before a large build it says about how many buildings, how long,
  how large the project; it stops short of a project too large to open. A city 42 km across, 1.3 million buildings: 23
  actions, a minute to build; 88 km across, 5.9 million: 6 min, opened again in 5 s. Code: `src/domain/flat-town-city.ts`
  (roads and quarters), `flat-town-job.ts` (one quarter), `flat-town-line.ts` (the line, what is remembered),
  `flat-town-far.ts` (the tint), `flat-town-worker.ts` (the side thread, built to `dist/ui/town-worker.js`),
  `src/ui/flat-city-tool.ts`, the panel in `FlatTown.tsx`; the step of Undo that grows in `store.ts` and `db.ts` (D8041);
  tests `test/flat-town-city.test.ts`, `test/growing-step.test.ts`, the last step of `e2e/city-maps.e2e.ts`; scripts
  `kit/t6.mjs`, `t6-stops.mjs`, `t6-hand.mjs`, `t6-node.mts`, `t6-same.mts`; pictures `trials/T6/`. **Faults seen, not
  mended**: the list at the end of D8038 to D8043 (streets that do not go straight on across main roads, steep streets on
  hills, single slow frames, at most some 7.5 million buildings a project).
  **Step T5 (changing a built city) built on 28 December** (D8045 to D8049; joined alone, T7 being under way beside it).
  **In the app**: what the user took away by hand stays away when its part, its quarter or the whole city is built again,
  with "3 taken away by hand. Bring them back" in the part's panel; what was moved leaves its old place empty; one such
  change alters no other house. **Refit**: a street drawn, moved or taken away in a built city, a park, a square or a
  building put there marks the blocks beside it (orange); "Refit the blocks beside it" (beside the change on the map, in
  the bar of what is chosen, in the Town panel) builds only those again; an avenue of 4.6 km through a city of 1.1
  million things: 8 actions, 1.7 s, all else the very same. **Keep a part or a quarter as it is, or make it yours**: in
  the part's menu and the quarter's panel. **Streets go straight on across a main road** (cities built from now on): on a
  grid 83 of 100 ends (52 before), between two ways 59 (41). **A built city painted larger**: what stands stays, a street
  runs along the old edge, only the new ground is built. A road drawn along a part no longer swallows it; main roads join
  without hooks. An empty map up to 50 km opens on Town. Code: `src/domain/flat-town-hand.ts` (the memory and the marks),
  `flat-town-refit.ts`, `flat-town-keep.ts`, `flat-town-grow.ts` and `standing` in `flat-town-line.ts` (painted larger),
  `flat-town-lines.ts` (tools for lines), `placesOn` and `latticeStreets` in `flat-town.ts`; `src/ui/flat-refit-tool.ts`,
  `components/FlatRefit.tsx`; tests `test/flat-town-hand`, `-refit`, `-keep`, `-straight`, `-seams`, `-grow`; scripts
  `kit/t5.mjs` (each change by the user's own actions), `t5-great.mjs`, `t5-straight.mts`, `t5-hooks.mts`,
  `t5-larger.mts`; pictures `trials/T5/`. **Faults seen, not mended**: under "Left" in D8045 to D8049 (no street along a
  new park's edge; T-ends between two ways; small stubs of main roads at the outline).
- **Templates of cities (T7)** (28 December, D8086 to D8090), built. **In the app**: "From a template" in the Town
  tool, beside Brush and Pen while no city is in hand: eight templates (modern: round a centre, port, grid, several
  centres, along a river; old: village, port town, hill town). Click a place, or drag from its middle: a whole city is
  proposed there on the user's land, as a plan like any other (named parts, ways, main roads, a centre); its width can be
  typed, "Another one" gives another, Esc takes it away, Enter builds it. A city of several centres, 40 km across:
  5 actions, a minute or so to some 2 million buildings. **"Save this city as a template"** (the city's menu): the user's own, first in
  the same list; laid out again it is turned so that the water lies on the side it did, at any size. Code
  `src/domain/flat-town-template.ts` (the plan, pure), `flat-town-own.ts` (the user's own), `src/ui/flat-template-tool.ts`
  (the hand), `src/ui/components/FlatTownTemplate.tsx` (the panel); tests `flat-town-template.test.ts`,
  `flat-town-own.test.ts`; scripts `kit/t7-node.mts` (many plans on one sheet), `kit/t7.mjs` (in the app). Checked in
  the app, pictures `trials/T7/`. **From afar each part has the quiet tone of its way of building** (D8089, new maps only:
  version 2 of the town drawing; `src/domain/flat-town-tone.ts`). **Faults seen, not mended**: the list at the end of D8086 to D8090.
- **Look and land track**: step T3 (the look) built on 28 December (D8050 to D8057; next free D8058). **In the
  app**: new maps draw their towns by size on screen (close: lit roofs, each a little different, shadows as long as
  the buildings are high; between: outlines; far: how built the town is under its main roads); the View menu's
  "Buildings" picks Lit roofs, Plan or Simple blocks (as before); a kept map keeps the old drawing (`flat.town` 0;
  ten pictures compared, not a point differs) until the user picks another. The sliver and the small bar mended. As
  fast as before on 2.3 million buildings. Code: `src/domain/flat-town-look.ts` and `flat-built.ts` (pure),
  `src/render-engine/flat-town-draw.ts` (drawing); tests `test/flat-town-look.test.ts`, `e2e/city-maps.e2e.ts`; the
  towns it is judged on: `kit/towns.mjs`; pictures before and after: `trials/T3/` (both under
  `docs/research/flat-maps/land-and-towns/`). **Faults seen, not mended**: the list at the end of D8050 to D8057.
  **Step L1 (sea and land brushes that fit the land around) built on 28 December** (D8058 to D8063; next free D8064).
  **In the app**: Sea sinks the land so that the shore is a height line of it, Land raises hills first; the last
  stroke is formed again by Height or Depth, Roughness and Another one, one Undo each; rivers and lakes it crossed
  are fitted in the same step; every ground brush opens at a size that fits the view; under More the plain cut as
  before. Code: `src/domain/flat-fit.ts`, `flat-noise.ts`, `flat-reform.ts` (pure), the strokes in `flat-ground.ts`,
  the panel in `FlatBuild.tsx`; tests `test/flat-fit.test.ts`; pictures before and after `trials/L1/`, made by
  `kit/l1*.mjs`. **Faults seen, not mended**: the list at the end of D8058 to D8063.
  **Step L2 (a map of any size) built on 28 December** (D8064 to D8069; next free D8070). **In the app**: "Change the
  size" in Properties, This map: handles on the frame, any side or corner, one Undo; nothing on the map moves; past the
  first size too; grown ten times the old ground stays as fine as it was; a smaller frame deletes nothing ("N things
  and some land lie outside", Trim); new ground is More of the same land or Sea; one "Flat map" in the gallery with its
  sizes beside it. Code: `src/domain/flat-size.ts`, `flat-grown.ts`, `flat-more-land.ts` (pure),
  `src/ui/flat-size-tool.ts`, `src/ui/components/FlatSize.tsx`; tests `test/flat-size.test.ts`,
  `test/flat-more-land.test.ts`; pictures `trials/L2/`, made by `kit/l2.mjs`. **Faults seen, not mended**: the list at
  the end of D8064 to D8069. **Step L3 (more land and water) built on 28 December** (D8070 to D8075; next free D8076).
  **In the app**: a river that finds its way downhill (no diagonals, joins, ends at sea, lake, river or edge), Mountain range
  and Hills that fit the land around, Valley and Plain as new brushes, each with its last stroke live and one Undo, and
  Lake (the shore a height line, a river out of it, one Undo; its last stroke not live), and "Carry it on" for a river or
  lake cut by a map's old edge. Code: `src/domain/flat-river.ts`, `flat-forms.ts`, `flat-lake.ts`, `flat-carry.ts` (pure);
  tests `test/flat-river.test.ts`, `flat-forms.test.ts`, `flat-lake.test.ts`, `flat-carry.test.ts`; pictures before and
  after `trials/L3/`, made by `kit/l3.mjs` (kept maps compared: `kit/l3-kept.mjs`). **Faults seen, not mended**: the list
  at the end of D8070 to D8075. With L3 this track's steps are all built.
  **Step T4 (the ground under a city) built on 28 December** (D8080 to D8084; next free D8085). **In the app**: "Ground
  under it" in the Town tool: Leave, Ease, Level (a part's own under More; the steepest slope under All numbers). New
  cities start on Ease, those already built stay as they are. The ground is evened before the sketch and the roads and
  kept as a layer with the city (rows `<map>#ground@ease<f>.<city>`), added where heights are read, never written into
  the land: Leave, Undo or the city taken out gives the land back to the last bit. On the city of 42 km the streets too
  steep went from 5,457 km to 60 km. Code: `src/domain/flat-ease.ts` (the evening, pure), `flat-town-ground.ts` (what
  the plan asks of the ground), the layer in `flat-ground.ts`, `components/FlatTownGround.tsx`; tests
  `test/flat-ease.test.ts`, `test/flat-town-ground.test.ts`; pictures side by side `trials/T4/`, made by `kit/t4.mjs`.
  **Left out after two tries**: streets level across and houses on terraces, close in. **Joined alone** (T5's pieces were
  under way and are on this branch only). **Faults seen, not mended**: the list at the end of D8080 to D8084.
- **Measured on 28 December** (`trials/scale/NOTES.md`): the app as it is holds 9.3 million buildings on 100 × 100
  km (671 MB, reopened in 13.5 s, 54 to 61 frames a second); **at 11 million the project is saved without a
  warning and cannot be opened again** (the project is read as one text; the edge is about 10.9 million plain
  houses).
- **Faults found on 28 December, not mended** (each belongs to a step of the plan; sooner if the user says):
  a project of about 11 million buildings cannot be reopened (since T6 a build stops short of that and says so). The
  size change that slid the land and the downhill river's diagonals are mended (L2, L3).
- Open besides: textures of woods, rock and water; valleys carved by water in a built range; city maps' own
  overhaul; the four other colour themes and city maps not yet looked at with the new drawing. The user has not
  yet seen the result in their own app.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Flat maps and city maps."
- 22 December 2026 (D8000): "Creating a flat map, for both city and landscape ones, it's just extremely bad and feels
  very inconvenient. From small tools like a lake only being able to be drawn with a straight tool. And then
  everything feels extremely manual. And whenever I change some parts of the land, the quality of the actual map
  drops down severely. So this needs a good overhaul for the actual quality of the map. The terrain, and also just
  basic flat views of the maps. So plan how we can extremely improve the quality of these flat maps. For now
  especially focus on landscapes. And how we adjust the landscapes themselves. So maybe first focus on the quality of
  just the maps alone, how good they look, and the different views of them (especially a terrain view of the a flat
  map). This is a big improvement I'm hoping you understand. So plan how we will do this, analyse other flat maps,
  and also just overall maps of landscapes and stuff like that, including terrain maps and the lot. And the inbetween
  of a decently looking terrain but also very minimalistic. Everything all the sort. The colours, the mild textures
  and everything like that"

- 22 December 2026 (the go for D8000's steps): "Ok start the steps and do them all automatically including changing
  the model and effort. Go ahead and finish this quickly. And if you need to, use fast mode as well"
- 22 December 2026 (D8013, through the area's parent): "also something to consider as well, just a little idea that
  you could add. Changing how the brush works for stuff like raise land and stuff like that. It should be
  automatically applied alongside the brush, like a paint brush, not so you need to hold down, drag the brush
  around, and then when you let go it applies. It should apply on the fly so you could circle around the same place
  and it goes higher and higher and that sort of stuff. But anyways keep that in mind and continue"

- 22 December 2026 (step 9, asked by the area's parent "Shall the sharp close-ups be built once the mends are
  in?"): "Build sharp close-ups"
- 22 December 2026 (step 9, after the go): "tell me when every part of this is done"
- 22 December 2026 (asked by the area's parent "Shall the building session carry on and save its work?", after the
  session was stopped from its own window): "Yes"; and in the session's own window: "Carry on"

- 28 December 2026 (D8021; paragraphs run together here): "City making needs massive work, that I need you to plan out
  first. Get some ideas and plan and design how it will work and how you will build it, because I'm expecting there to
  be complex systems involved. The problem: It's not only very daunting, but also extremely tedious, and almost
  downright impossible to make a large scaled city from scratch as it is right now, especially along the terrain. Not
  only small villages are extremely hard and need manual creation of almost every building, or road, and even then the
  buildings are all just based on the fucking roads and stuff like that. But even then just on a flat map with no
  landscape at all. It's almost impossible bro. The region maps and the city maps aren't 2 different map types. They
  are the same thing but basically just one is zoomed out more for ease sake, but the user can make the map as large
  as he wants to, and able to extend it further or shrink it further after. And the city needs to be one with the
  region as well, but sometimes also maybe I'd want to make some areas flat just for the city, but that's also too
  manual for me and I don't like it. Think of how the city is made, some parts need to just be a bit flattened out in
  major cities. This is real life we're talking and that is what this should represent. This is also fantasy, remember
  that. The only thing I could think of right now is a lot of different highly editable templates, or procedurally
  generated stuff that we can customise, and choose how it is procedurally generated. Like for instance I make a
  landscape with the sea on the west. And I have a vision of a city in mind, so I kinda draw it, and it generates some
  parts - and to assist with it I could label some different parts of it and the procedural generation uses that as
  help. And it generates. And I want one bit of the city, like up in the north, generated somewhat I different way so
  after the initial generation I could just edit it somehow. Or add onto it. Or even if I don't want to manually draw
  it. Procedurally generated very smartly, based off a template (that could be editable), and then I edit it after the
  generation. And edits aren't just sliders, or just brushes, they can be an array of different things for every
  possibility. And something important for that as well is the actual city, like the buildings, the roads, how they
  look. That needs to be generated, done so it doesn't just look like its repeating, and the different kinds. And we
  can change the look of everything easily. So the look of the actual graphics, the building, the art, the aesthetic
  needs great improvement as well. Especially for procedural generation. And then also ontop of that building the
  actual landscape itself. The sea is on the west and i might want a bit of a harbour going on. The only way to do
  that is manually trying to make it all look perfect and fitting into the rest of the map, which might be the hardest
  part, (making it look like it is part of the original map). Like why can't there just be a tool that looks me use a
  brush (and there could be several types of brushes or modifiers to brushes to make the brush more realistic), that I
  just paint on the land, and it almost makes it look like it was originally the coast was starting from there, how I
  edited it. And this was just an example of my problem I had so you have a think about it. And I don't necessarily
  mean harbours either, I mean every different thing bro. Like if i just wanted to add a realistic small island to the
  side, its very hard right now. And I don't just want a button like "add island", it needs to be something like a
  brush, and more so like that. It needs to be easy making stuff like that, but open for being manual if the user
  wants it to, but also organised and simple UI, and it just expands if the user wants to go more and more indepth
  (like more menus, or toggleable "advanced" menus). And the creation should be improved for stuff like lakes, rivers,
  valleys, plains, mountains, coast lines, etc. For all possibilities, fantasy and real. All this needs to be good for
  flat maps that are maybe just 1km squared, or even 10,000km squared or more. So yeah. Plan out this extremely
  important task. The workflow. And everything like that. Don't work on it yet but plan, create ideas, create
  concepts, do everything to make sure this flat maps overhaul is going to make my flat map making part of the
  software extremely good to the point that it could even be used by professionals. But remember: At the end of the
  day, this is for fantasy, and fantasy world building, and not necessarily just medieval but also future, and modern,
  and everything like that. But it should be treated as a professional software for professionals that is easy to use
  and creates no friction, and could be as manual as the user wants it to be manual. Go ahead"
- 28 December 2026, later (D8022): "Ok how about modern cities and all the likes? And massive cities that are as big
  as the entirety of the tokyo metropolitan area? And of the future? Prove you have planned and designed
  everything by making it into a quick pdf. Don't worry about stylisation or anything like that. Just
  instructions, everything planned out. For everythign I said and more. The exact plan to achieve the dream city
  and landscape map building tool"
- 28 December 2026, later still (D8023): "the plan is looking good so far, but one thing that caught my eye is the
  hills/valleys with the water engine. They look absolutely horrible, they look lumpy and not realistic at all.
  And they look way to harsh. I know it is just a terrain map but if you are going to make something that is so
  pronounced in the map like that, atleast make it look realistic, sharp. If it's something insignificant then
  why is it so pronounced in the map as well. Go ahead and fix that in the plan, and then estimate how long it
  will take to complete this plan."
- 28 December 2026, evening (D8024): "go over every single step. See if all of it is absolutely necessary.
  Because there is no way on earth I'm taking four to six weeks to build this. At most it should take a week, but
  even then that is too much. Since I know this isn't going to be perfect when it's done and I will still want a
  lot of things edited. Try to understand what the priorities are, ask me if you want, and spend more time on the
  priorities instead of spending so much time on things that are pretty much irrelevant … it doesn't need to be
  perfect, it just needs to work according to the plan." Asked, the user answered: "Cities first, I don't know if
  you are thinking I'm prioritising stuff like medieval small towns, but the priority is modern and future
  cities, not medieval towns. But those are a second priority. And then land"; two sessions side by side: yes;
  nothing put back from "later": "keep it lean"; "start today on the second model, and the hardest step with the
  most able model. However I am running out of usage, but I still want you to work on it now. So do what you
  can, save periodically just incase we run out of usage. If we do run out of usage then we will just continue
  where we left off".
- 28 December 2026, afternoon (D8025): "I don't know if you've worked too much already, but I want you to make me some
  example city designs that the tool will make possible to make quickly, and how many clicks it will take for each
  of them, and how editable they are. Just so I know what direction you are going towards for major modern/future
  cities."
- 28 December 2026, night (D8026; asked whether to have a Mac version built now): "Build Mac version"

## What is yours

`src/domain/flat*.ts`, `bring-dxf.ts`, `bring-svg.ts`, `region-maps.ts`; `src/ui/flat-*.ts`, `region-maps.ts`,
`linked.ts`, `packs.ts`; `src/ui/components/Flat*.tsx`; `src/render-engine/flat-*.ts`; `src/presentation/flat-*.ts`;
`src/export/game.ts`; `src/server/gpkg.ts`, `library.ts`, `linked.ts`; `scripts/flat/`; `test/flat-*`, `region-maps`,
`shared-library`; `e2e/city-maps.e2e.ts`; `docs/research/flat-maps/`, `city-maps/`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **Map Studio**: flat and city maps are made in its studio; the gallery of new maps is shared.
- **Looks**: `FlatLooks.tsx` is yours.
- The point of the software holds hardest here: the user invents, the software builds; templates only for the
  makers, of common real parts (D387, D388).

## Read first

`docs/FLAT_MAPS_PLAN.md`, `docs/FLAT_MAPS_LATER_PLAN.md` (three costly steps not wanted, 20 December),
`docs/CITY_MAPS_PLAN.md`; D380 to D431, D631 to D647.

## The area's checks

`test/flat-*.test.ts`; `e2e/city-maps.e2e.ts`.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- **Looking at a flat map in the test browser**: `docs/research/flat-maps/landscape-quality/kit/lib.mjs` opens a
  new Region at 1,916 × 1,118 and gives the user's hands (clicks, strokes, the wheel) at places in kilometres;
  `tour2.mjs` to `tour5.mjs` use it (build first; each needs a free port). Heights can be given whole through
  `__mapmaker.bench.flat.heightsFromPicture` (`tour5.mjs`).
- **Where each fault of D8000 sits in the code**: `landscape-quality/CAUSES.md`.
- A Region of 500 × 350 km has heights every 500 m (about a million cells for any map: `groundCellFor`).
- **Tours of the built steps** (`kit/`): `tour6` views and the quality drop; `tour7` the tools by hand; `tour8`
  starts and waters that fit; `tour9` the live brush; `tour10` the same start at 4, 40 and 500 km (`open(port,
  name, out, start, seed, [width, height])`; a free port each; `T.tool({ ground: { …, sizedFor: '500000x350000' } })`
  sets the brush's size, else it fits the map).

### For step 9, sharp close-ups (the user: "Build sharp close-ups")

- **Measured** (test browser, a region of 700,000 cells): the whole ground picture 60 to 210 ms (its pixel loop
  115 ms in a profile); height lines 8 to 150 ms since D8014 (0.5 to 1.1 s before); from letting a stroke go to the
  picture 0.3 to 0.43 s; a piece of a live stroke about 20 ms. The next finer round cell (200 m for 500 m) is 6
  times the cells: none of memory, saving or kept projects is measured.
- **Letting a stroke go** (the parent's mark: a dab's release under about 0.2 s): on an Island region a dab now
  lands in 0.21 to 0.30 s, a short stroke in 0.23 to 0.30 s (1.0 to 1.4 s before D8014). What is left, by Chrome's
  profile: the whole ground picture made anew about 100 ms, the height lines about 90 ms, spot heights 25 ms. Not
  mended further here (it is the drawing step 9 reworks): to come under 0.2 s, hand the live stroke's picture on to
  the kept ground and draw again only the stroke's box (8 cells wider for the hollows' shade, some 36 for the sea's
  glow), and make the lines anew only there.
- **A cheaper mend than finer ground** (named in `CAUSES.md`, not built): the relief worked out for the screen's
  pixels in view from smoothly interpolated heights, when a cell is wider than some two pixels. A guess of its cost:
  2.1 million pixels at the user's size, each with a 16-point interpolation, some 0.4 to 0.6 s a view if done whole:
  so in tiles kept between drawings (the painter has such a queue for the close-up, `onTiles`, 8 ms a drawing), the
  one-pixel-a-cell picture standing in meanwhile. It sharpens the light and the height lines' fit; it adds no
  shape the heights do not have. It can come before finer ground and needs no change to what is kept.
- **Traps met**: (1) pictures kept of the map go by `flatContentKey`: what changes the drawing without changing a
  table must be in it (`strokeEpoch`). (2) The ground picture's key holds the heights' key, the look, the switches,
  the view and the map's size. (3) A live stroke: `heightsOf` gives the stroke's heights to every caller while it
  is shown (`showStroke`; null before it is kept); the same array changes in place; `repaint(box)` draws the box
  and one cell round it again; hollows' shade and the sea's glow are those of the stroke's start, lines and spot
  heights stay until it is kept. Finer ground must keep this (a stroke draws only what it touched). (4) Three rules
  go by the root of the size and must stay in step: the steepening of slopes (0.6·√cell, 1.5 to 16), the heights
  of made land (`startRelief`, 30·√km) and the colours' scale (`heightScale`, 147·√km). **If cells become finer,
  the steepening must not follow them** (take it from the map's size, or the look changes with the cell).
  (5) Parts sent to other software (`colours`, `shading`) go through the same loop as the Terrain view.
- **The near view (D8015)**: `domain/flat-surface.ts` is the surface; in `flat-draw.ts` `gp.fine` shades a part
  of it, `drawFine` keeps the pictures (`FineSet`, one for a map and look; `lastFine` tells the tours what is
  pending). A picture's key is its fineness and place; what it was painted from is the set's `h`: other heights in
  the same look make only the differing cells dirty (`differing`, and `strokeKept()` for the stroke just kept, whose
  last pieces may not have been drawn). The far picture is handed on the same way (`handed`, `taken`). Whatever
  changes a height's meaning for the drawing must be in the picture's `rest` key. `kit/tour11.mjs` photographs and
  times (a fixed seed: a new map's own is drawn by lot); `kit/tour12.mjs` checks themes, parts sent out, a city.
- **Finer heights (D8017)**: rows of `flat_tile` named `<map>#ground@fine8` (what is added to the cells' surface,
  64 × 64 finer cells a tile); `Heights.fine` holds them, `surfaceField` adds them. A fine stroke (`beginStroke`
  with `near`) runs the unchanged brush routine on a window of finer cells (`GroundStroke.fine`); while shown,
  `heightsOf` gives the map's own cells and `fine.live`; `keepFine` shares it out. All that reads `hs.h` alone
  (the far picture, waters, 3D, game files, spot heights, `hs.min`/`max`) sees the cells' mean only. The steepening
  still goes by the map's cell. `kit/tour13.mjs` photographs before and now and checks Undo and opening again.
- The sheets are remade with `kit/sheets.py <scratch> sheets` from the tours' pictures in a scratch folder (`t2` to
  `t5`, `mock`, `refs`); the sketches with `land.py` then `looks.py`.
