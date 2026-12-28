# Brief for step T6: big cities (28 December 2026)

**Read first**: `CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/flat-city.md` (the "Towns track" bullet: what the Town
tool does and where its code is). Then, beside this brief: `BUILD-PLAN.md` (parts 2.5, 2.6, 3.11, 3.12 and step T6 in
part 4), `DESIGN.md` (section 11), and in `docs/streams/flat-city-decisions.md` the entries **D8033 to D8037** (the
Town tool, with its faults) and **D8025** (six example cities made in Node: its list "What they taught" is part of
this brief). Pictures of what the user has been shown and expects: `trials/examples/`.

**The user's words that rule this step** (28 December): "the priority is modern and future cities, not medieval
towns"; "massive cities that are as big as the entirety of the tokyo metropolitan area"; "I want one bit of the
city … generated somewhat a different way so after the initial generation I could just edit it"; "it doesn't need to be
perfect, it just needs to work according to the plan"; "I am running out of usage … save periodically".

## Build exactly this, in this order

1. **Main roads for the whole city, in the Town tool.** A choice "Main roads": to the centre (as today), none, or one of
   Layout's six (`flat-layout.ts`), each with its own few numbers, the rest under More. Laid on the real ground by the
   cheapest way over it, with bridges over water; sketched before Build like the other streets. **Remembered with the
   city's plan**: another layout, a changed number or another roll lays them again. A main road dragged or taken away
   by hand stays as the user left it.
2. **Quarters.** The main roads cut every part into quarters, each built from its own seed, so that any order gives the
   same city and one quarter can be built again alone. From D8025: a quarter that runs to the water is closed by the
   shore; a layout's loose ends meet a road along the water; outlines out of `netOf` hold doubled points and spikes
   (`inset` in `kit/examples/lib.mts` cleans them); `pointAt` walks its line from the start each time (36 % of the
   builder's time): keep the lengths along the line.
3. **Building in the background.** Quarters wait in a line, nearest the middle of the view first, built by helpers on
   side threads that also pack what they make. The map stays in use. One line says how far it is, with Pause and Stop;
   the whole Build is one Undo; a quarter changed while it waits is taken out of the line; closing the project
   half way keeps what is built, and "Build the rest" goes on. The 200 km² limit goes. Before a large build the tool
   says how many buildings, how long and how large the project will be (from its own measures, marked "about").
4. **From afar an unbuilt part shows its way's tint and its main roads**, so the city is whole from the first moment.
5. **A warning before a project grows too large to open.** 9.3 million buildings were opened again, 11 million could
   not be (`trials/scale/NOTES.md`): the tool says so before Build and stops short of it. Nothing is lost.

If time or usage runs short: 1, 2 and 3 are the step.

## Not in this step

Ground works and the steep streets (T4); refitting quarters after a street is moved (T5: only mark them); templates
(T7); ramps, cuttings, railways with stops; the store for more than 9 million buildings; new drawing styles.

## Another session works beside you

Step L2 (a map of any size) works on the same branch and owns the ground, its brushes and **the map's frame**. It
makes one small change in the Town tool's plan (places counted through its helper): expect it when you merge, keep it,
and read places the same way in what you add. Shared files: the least change. Both sessions append to
`docs/streams/flat-city-decisions.md`: when a push is refused, fetch and merge, keeping both sides. **Your decision
numbers: D8038 to D8044.** Your line on the area's page is the bullet "**Towns track**": keep only that one true.

## Good enough when

- **A city 40 km across**, with hills, a river and the sea, eight named parts and a layout, is laid out and built in the
  test browser by a script of the user's actions while the map is moved about: how many actions, how long, how many
  buildings, the slowest frame while it builds.
- The same city built in two orders is the same (compared). One quarter and one part again: all else identical.
- A layout changed on a built city: what is asked for is laid again, the user's own hand work stays.
- **One run at 100 km across** to see what breaks: said, not chased.
- What T2 did still works: its script `kit/t2.mjs` passes, small cities look the same.
- Type check, `npm test`, build, `e2e/city-maps.e2e.ts`, all on what is joined.
- **Pictures** at 1,916 × 1,118 under `trials/T6/` (JPEG, under 400 KB each): the choice of layouts with a sketch, the
  city half built, the whole city, one part and a few streets close in, tilted once. Not perfect is fine: list the faults
  you see instead of chasing them.

## Saving and ending

**The week's allowance is nearly used up: everything may stop at any moment.** Commit and push to `claude/flat-city`
after each working piece and at least every half hour (`[skip ci]` in every title), with the "Towns track" bullet
saying what works, what is half done and what comes next. At the end: decision entries (short), join as
`docs/STREAMS.md` step 4 says (your step alone, if L2 is still under way), and one message to the parent: what works,
what does not, the pictures' paths, the faults seen.
