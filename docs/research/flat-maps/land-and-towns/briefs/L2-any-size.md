# Brief for step L2: a map of any size (28 December 2026)

**Read first**: `CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/flat-city.md`. Then, beside this brief:
`BUILD-PLAN.md` (part 2.10, 3.2 and step L2 in part 4), `DESIGN.md` (section 1, points 1, 2 and 4),
`STUDY-what-exists.md` (part 1: what holds a map's position or size), and the entry D8058 to D8063 of
`docs/streams/flat-city-decisions.md` (the land's own field, which the new ground can go on with).

**The user's words that rule this step** (28 December): "The region maps and the city maps aren't 2 different map
types. They are the same thing but basically just one is zoomed out more for ease sake, but the user can make the map
as large as he wants to, and able to extend it further or shrink it further after. And the city needs to be one with
the region as well"; "it doesn't need to be perfect, it just needs to work according to the plan"; "I am running out
of usage … save periodically".

## Build exactly this, in this order

1. **The ground stays under the things.** Today things are measured from the frame's middle and heights from its
   corner, so a size change slides the land from under the houses. The frame and the ground part (`DESIGN.md` 1.1): a
   size change moves the frame only; no height, tile or thing is rewritten. Every reader that takes the frame as
   centred goes through one helper: tiles, packed things, guides, remembered fills, **the Town tool's plan of a city
   (step T2)**, the sheet, exports, linked maps' places, the drawing's kept pictures.
2. **Any side.** On the map: "Change the size" in Properties › This map shows the frame with handles; a side or a
   corner is dragged, the size is shown while dragging, one Undo. The two number fields stay; beside them, which side
   stays put. No panel of its own.
3. **Past the first size.** The hidden globe grows with the map (`DESIGN.md` 1.2), in the same step.
4. **New ground**: a choice of two, "More of the same land" (first) and "Sea". New maps remember how their land was
   made (recipe, roll, relief, version), and the new ground goes on with it; the join must not be found from afar. For a
   map without that record: a piece of its own land, turned or mirrored. **Budget: two tries**; if neither hides the
   join, keep the better one and say so. Rivers cut by the old edge are not carried on: say so.
5. **A smaller frame deletes nothing.** What lies outside stays, is said in one line ("214 things and some land lie
   outside"), and comes back when the frame grows again. "Trim" takes it out, with one Undo.
6. **One "Flat map" in the gallery.** Region, city and quarter become sizes of one kind; any of them may start with
   land; the town tools are there at every size. The gallery is a shared file and Map Studio's: the least change.

If time or usage runs short, 1, 2, 3 and 5 are the step; 4 and 6 may be left half and said so.

## Not in this step

Finer ground for a town on a 500 km map (left for later); a warning before a project grows too large (T6); Range,
Hills, Valley, Plain, the lake brush, the river (L3); anything of towns.

## Another session works beside you

The towns track (step T2, the Town tool, nearly finished; then T6) works on the same branch and owns the making of
streets and buildings and the Fill and Town panels. **You own the ground, its brushes and the map's frame.** The Town
tool's plan must go through your helper: make that change in its files yourself, as small as it can be, and name it in
your entry. Shared files (`store.ts`, `MapView.tsx`, `Properties.tsx`, `MapGallery.tsx`, the schema): the least change;
a change of the project file's format is claimed first in `docs/streams/CLAIMS.md`. Both sessions append to
`docs/streams/flat-city-decisions.md`: when a push is refused, fetch and merge, keeping both sides. **Your decision
numbers: D8064 to D8069.** Your line on the area's page is the bullet "**Look and land track**": keep only that one true.

## Good enough when

- **A house on a hilltop stays on it** through every change of size and back: grown by each side, made smaller, grown
  past the first size, brought back. Compared by program: the height under every thing, and every thing, the same. One
  Undo each.
- A 6 km map with a town grown to 60 km, and a 500 km region grown to 900: pictures at three zooms, the join looked
  for from afar and from near.
- On a grown map: links to other maps, the sheet, a picture export and a vector export, guides, a remembered fill
  changed, a brush across the old edge.
- Kept maps look the same until their size is changed (pictures compared point by point, five maps).
- Type check, `npm test`, build, `e2e/city-maps.e2e.ts`.
- **Pictures** from the test browser at 1,916 × 1,118 under `trials/L2/` (JPEG, under 400 KB each), named in your
  report. Not perfect is fine: list the faults you see instead of chasing them.

## Saving and ending

**The week's allowance is nearly used up: everything may stop at any moment.** Commit and push to `claude/flat-city`
after each working piece and at least every half hour (`[skip ci]` in every title), with the "Look and land track"
bullet saying what works, what is half done and what comes next. At the end: decision entries (short), join as
`docs/STREAMS.md` step 4 says (your step alone, if the towns track is still under way), and one message to the parent:
what works, what does not, the pictures' paths, the faults seen.
