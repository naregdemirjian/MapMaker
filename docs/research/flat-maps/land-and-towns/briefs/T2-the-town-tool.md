# Brief for step T2: the Town tool (28 December 2026)

**Read first**: `CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/flat-city.md` (the "Towns track" bullet says what
step T1 built and where its code is). Then, beside this brief: `BUILD-PLAN.md` (part 2.4, 2.5, 2.7, 3.6, 3.8, 3.15
and step T2 in part 4), `DESIGN.md` (sections 0, 4, 6, 7, 11), the entries D8030 and after in
`docs/streams/flat-city-decisions.md` (the builder, with its list of faults), `trials/T1/` (its pictures),
sheet 3.

**The user's words that rule this step** (28 December): "I kinda draw it, and it generates some parts - and to
assist with it I could label some different parts of it and the procedural generation uses that as help … I
want one bit of the city, like up in the north, generated somewhat a different way so after the initial
generation I could just edit it"; "organised and simple UI, and it just expands if the user wants to go more and
more indepth"; "the priority is modern and future cities, not medieval towns. But those are a second priority";
"it doesn't need to be perfect, it just needs to work according to the plan"; "I am running out of usage … save
periodically".

## Build exactly this

**Town**, a tool of its own in the Tools panel, in the software's plain look, on the builder of step T1:

1. **Paint or outline where the city is** (a brush and a pen), at any zoom.
2. **Parts**: paint or outline a part inside it and type a name. **A name calls a way of building**: each way
   lists the words that call it (modern first: centre, downtown, towers; blocks, courtyards; row houses,
   terraces; houses, gardens, suburb; closes; lanes; estates, slabs; then old town, old centre). A word the user
   gives is remembered with the way they pick for it. An unnamed part takes the town's way.
3. **Marks**, as far as time allows: the centre (main streets aim at it), a place to keep clear.
4. **Each way at three depths**: four plain controls (Density, Order to Tangle, Plot size, Height); **More**;
   **Advanced** with every number of its recipe and **the pattern by numbers** (a grid at any angle and
   spacing; rings and spokes: how many spokes, how far apart the rings; none), and the user's own building kinds
   in the mix. A changed way can be saved as the user's own.
5. **Preview, then Build**: the streets show as a sketch first; nothing is made before Build. One Undo.
6. **The list of the town's parts**: name, way, built or changed by hand, Build, and "Another one".
7. **One part built again alone** (another way, other numbers, another roll): the other parts stay identical;
   hand-changed things stay (the builder and the remembered fill give this; open the door to it).
8. **Parts side by side must meet**: T1 left their streets not meeting across the seam (its fault list). Mend
   it as far as the join rule allows; say what remains.
9. No panel taller than the window (936 pixels of height at the user's size).

## Not in this step

The drawing (another session's); ground works (T4); the background queue and main-road layouts for whole cities
(T6); templates with no drawing (T7); walls, gates, quays, villages unless time is left.

## Another session works beside you

The look and land track works on the same branch and owns the ground, its brushes and the drawing. Do not edit
those. Shared files: the least change. Both sessions append to `docs/streams/flat-city-decisions.md`: when a push
is refused, fetch and merge, keeping both sides. **Your decision numbers: from the next free after T1's, up to
D8049.** Your line on the area's page is the bullet "**Towns track**": keep only that one true.

## Good enough when

- A city of five named parts on hilly ground by the sea (a centre of towers, blocks round courtyards, row
  houses, houses on plots across a slope, one part in rings and spokes) from the first click to built, by a
  script of the user's actions in the test browser: say how many actions and how long.
- One part built again another way: everything outside it identical (compared).
- The panel fits the window at 1,916 × 1,118; every control has a plain name.
- Type check, `npm test`, build, `e2e/city-maps.e2e.ts`.
- **Pictures** saved under `trials/T2/` (JPEG, under 400 KB each): the tool at each move, and the built city at
  three zooms. Not perfect is fine: list the faults you see instead of chasing them.

## Saving and ending

Commit and push to `claude/flat-city` after each working piece and at least every half hour (`[skip ci]` in every
title), with the "Towns track" bullet saying what works, what is half done and what comes next. At the end:
decision entries (short), join as `docs/STREAMS.md` step 4 says, and one message to the parent: what works, what
does not, the pictures' paths, the faults seen.
