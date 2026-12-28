# Brief for step T5: changing a built city (28 December 2026)

**Read first**: `CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/flat-city.md` (the "Towns track" bullet: what the Town
tool and the great cities do and where their code is). Then, beside this brief: `BUILD-PLAN.md` (parts 2.8, 3.10 and step
T5 in part 4), and in `docs/streams/flat-city-decisions.md` the entries D8033 to D8037 (the Town tool) and **D8038 to
D8043** (great cities), each with its list of faults. Pictures of how it looks now: `trials/T2/`, `trials/T6/`.

**The user's words that rule this step** (28 December): "I want one bit of the city … generated somewhat a different way so
after the initial generation I could just edit it"; "different highly editable templates"; and of the example cities: "how
editable they are". Of the pace: "it doesn't need to be perfect, it just needs to work according to the plan"; "I am
running out of usage … save periodically".

What is there already: a part, a quarter or the whole city built again; another roll; what was changed by hand or locked
stays; a main road dragged or deleted stays so; painting more makes the city larger.

## Build exactly this, in this order

1. **The user's hand is never lost.** Today a building or street *taken away* by hand comes back when its part is built
   again: remember it as gone, and leave its place empty (a line in the part's own list says how many, with "Bring them
   back"). What the user drew, moved or changed stays, and what is built again keeps clear of it.
2. **Refit.** After a street is drawn, dragged or deleted by hand in a built city, the blocks beside it are marked, and one
   click, "Refit the blocks beside it", builds only those again by their part's way: plots and houses, and side streets
   only where a block has become too large for its way. Never by itself. So an avenue drawn through a built city, a park, a
   square or a building of the user's own makes room for itself. In small and great cities alike.
3. **Keep this part** (a lock on a part or a quarter: no Build touches it) and **Make it yours** (its things become plain
   things, the part leaves the plan). Both in the part's menu.
4. **Streets that go straight on across a main road.** Today two quarters seldom agree (46 straight on, 172 in a T, in the
   Town tool's own count). Where side streets may meet a main road is worked out from the road alone, so that neighbours
   match without knowing each other (`DESIGN.md` section 11). With a grid on both sides most should run through; tangled
   ways may differ. **Two tries at most.** Cities already built stay as they are until built again.
5. **Faults to mend on the way**: a small city with a main road drawn by hand where a part cannot be built again
   ("Nothing would be built there"); hooks and stubs where a part's border road gives way to another road.
6. **An empty map up to 50 km opens on the Town tool** (today on Layout, which stays where it is in the list).

If time or usage runs short: 1, 2 and 4 are the step.

## Not in this step

The ground under the city and its steep streets (T4, which may start beside you when L3 is done: it owns how the ground is
shaped under towns); settlements from a template (T7); town brushes (denser, higher, greener); plots that re-form while
dragging; new ways of building; new drawing styles.

## Another session works beside you

Step L3 (land and water brushes) works on the same branch and owns the ground, its brushes and the waters. **You own the
town code and its panels.** Shared files: the least change. Both sessions append to
`docs/streams/flat-city-decisions.md`: when a push is refused, fetch and merge, keeping both sides. **Your decision
numbers: D8045 to D8049.** Your line on the area's page is the bullet "**Towns track**": keep only that one true.

## Good enough when

- In a built city, one house changed, one moved, one taken away, one street taken away, one locked: all five still so
  after ten builds of their quarter, of their part and of the whole city (compared by program).
- **An avenue drawn through the city of 1.3 million buildings** (`kit/t6.mjs`) and refitted: how many actions, how long,
  how many blocks; every other thing identical.
- The city painted larger: nothing old moves.
- The count of streets straight on, in a T and staggered, before and after, on a grid and on two different ways.
- What T2 and T6 did still works: `kit/t2.mjs`, `kit/t6-stops.mjs`, `kit/t6-hand.mjs`.
- Type check, `npm test`, build, `e2e/city-maps.e2e.ts`, all on what is joined.
- **Pictures** at 1,916 × 1,118 under `trials/T5/` (JPEG, under 400 KB each), before and after side by side: an avenue, a
  park, a house of the user's own, streets across a main road. Not perfect is fine: list the faults you see instead of
  chasing them.

## Saving and ending

**The week's allowance is nearly used up: everything may stop at any moment.** Commit and push to `claude/flat-city`
after each working piece and at least every half hour (`[skip ci]` in every title), with the "Towns track" bullet
saying what works, what is half done and what comes next. At the end: decision entries (short), join as
`docs/STREAMS.md` step 4 says (your step alone, if another is still under way), and one message to the parent: what
works, what does not, the pictures' paths, the faults seen.
