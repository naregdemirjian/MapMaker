# Brief for step T4: the ground under a city (28 December 2026)

**Read first**: `CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/flat-city.md` (the bullets of both tracks). Then, beside
this brief: `BUILD-PLAN.md` (part 3.9 and step T4 in part 4), `DESIGN.md` (sections 1 and 8), and in
`docs/streams/flat-city-decisions.md` the entries **D8038 to D8043** (great cities, with their numbers on hills), D8033 to
D8037 (the Town tool) and D8064 to D8069 (the finer ground of a grown map). Pictures of how it looks now:
`trials/T6/` (4, 5, 10, 12) and `trials/T2/`.

**The user's words that rule this step** (28 December): "the city needs to be one with the region as well, but sometimes
also maybe I'd want to make some areas flat just for the city, but that's also too manual for me and I don't like it.
Think of how the city is made, some parts need to just be a bit flattened out in major cities. This is real life we're
talking and that is what this should represent." And of relief: "If it's something insignificant then why is it so
pronounced in the map". Of the pace: "it doesn't need to be perfect"; "I am running out of usage … save periodically".

**The fault it mends.** On hills a third of a great city's streets are steeper than such streets like (5,753 of 16,162 km,
the steepest 28 %), 465 km are left out, main roads turn sharply here and there to get round small slopes, and holes stay
in the city where nothing fits.

## Build exactly this, in this order

1. **The city eases its own ground.** Inside the city's outline the land is evened until its slopes bear streets; the
   broad lie of the land stays (a city on a long slope still climbs, a real hill stays a hill, only gentler); outside it
   runs out into the land over a band as wide as the change needs, so that no wall and no rim is seen. Shores stay where
   they are: the sea, lakes and rivers keep their level and their banks.
   *A way to try first (not tried)*: with `s` the steepest slope wanted, take at each cell the lowest of `height + s ×
   distance` and the highest of `height − s × distance` over its surroundings (two sweeps each); the mean of the two is
   nowhere steeper than `s` and keeps the broad level; then a soft blur against creases. **Two tries at most.**
2. **Kept as a layer, never written into the land.** The differences are kept with the city and added where heights are
   read (one door, `heightsOf` and its finer windows), so that everything reads the same ground: streets, houses, height
   lines, hill shading, Tilt, 3D, exports, waters. Switched off or the city taken out: the land exactly as before, to the
   last bit. A ground brush over it changes the land under it; the layer stays on top.
3. **Before the roads.** The sketch and the build of main roads, quarters and side streets read the eased ground. All in
   the one Undo of Build.
4. **One control in the Town tool**: "Ground under it": Leave, Ease, Level. New cities start on Ease; for a part of its own
   under More; the steepest slope in per cent under All numbers. **Cities already built stay on Leave** and are not marked as
   changed.
5. **Close in, only where the map's ground is 10 m or finer** (towns and villages): streets level across, rows of houses on
   one terrace with their street, squares level. Never one pad a house (the trial came out dimpled). Two tries; if it does
   not look right it is left out and said so.

If time or usage runs short: 1 to 4 are the step.

## Not in this step

Made land in the sea, quays and harbours; cuttings, tunnels, retaining walls; decks; valleys cut by water; how streets of
two quarters meet (T5).

## Another session works beside you

Step T5 (changing a built city) works on the same branch and owns the town code (`flat-town*.ts`, `flat-net.ts`,
`flat-city-tool.ts`, `flat-town-tool.ts`, `FlatTown.tsx`). **You own the ground** and put your work in a file of its own;
in T5's files you make only what must be there: where a city reads its heights, where Build calls you, the one control.
Name those places in your entry. Shared files: the least change; a change of the project file's format is claimed first in
`docs/streams/CLAIMS.md`. Both sessions append to `docs/streams/flat-city-decisions.md`: when a push is refused, fetch and
merge, keeping both sides (`git merge -m "[skip ci] …"`: a merge without it starts an hour of Windows builds). **Your
decision numbers: D8080 to D8085.** Your line on the area's page is the bullet "**Look and land track**": keep only that
one true.

## Good enough when

- **The city of `kit/t6.mjs`** (42 km across, on hills, a river, the sea) built with Leave and with Ease: kilometres of
  street too steep (36 % now; the aim is under 10 %), left out, the steepest; sharp turns of main roads; time to build (at
  most a tenth longer) and the project's size. The town of `kit/t2.mjs` the same.
- Pictures of both, side by side, from the whole city down to a few streets, one tilted, one at the city's edge: the
  city's edge is not told from the land by a rim; nothing lumpy.
- Leave after Ease, Undo, and the city taken out: the ground under every place as before, to the last bit.
- The river and the sea where they were; no house or street under water that was not before.
- Kept maps and built cities the same (pictures compared point by point).
- Type check, `npm test`, build, `e2e/city-maps.e2e.ts`, all on what is joined.
- **Pictures** at 1,916 × 1,118 under `trials/T4/` (JPEG, under 400 KB each). Not perfect is fine: list the faults you see
  instead of chasing them.

## Saving and ending

**The week's allowance is nearly used up: everything may stop at any moment.** Commit and push to `claude/flat-city`
after each working piece and at least every half hour (`[skip ci]` in every title), with the "Look and land track"
bullet saying what works, what is half done and what comes next. At the end: decision entries (short), join as
`docs/STREAMS.md` step 4 says (your step alone, if T5 is still under way), and one message to the parent: what works,
what does not, the pictures' paths, the faults seen.
