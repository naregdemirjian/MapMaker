# Brief for step L1: sea and land brushes that fit (28 December 2026)

**Read first**: `CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/flat-city.md`. Then, beside this brief:
`BUILD-PLAN.md` (part 2.2, 3.3 and step L1 in part 4), `DESIGN.md` (sections 0 and 2: the rules as the trial left
them), `trials/coast/NOTES.md` with its programs (four rounds: what worked, what did not), sheet 2,
`STUDY-what-exists.md` (part 2, the ground and its brushes), and the entries D8005 to D8013 of
`docs/streams/flat-city-decisions.md` (today's Land and Sea brushes; brushes that work as paint).

**The user's words that rule this step** (28 December): "why can't there just be a tool that lets me use a brush
… that I just paint on the land, and it almost makes it look like it was originally the coast was starting from
there … if i just wanted to add a realistic small island to the side, its very hard right now. And I don't just
want a button like 'add island', it needs to be something like a brush"; "it doesn't need to be perfect, it just
needs to work according to the plan"; "I am running out of usage … save periodically".

## Build exactly this

1. **Sea: "the sea rises here".** Under the stroke the land sinks by an even amount times a soft cover (all of it
   in the core, a small share in a wide band), so the shore is a height line of the old land: low ground floods,
   ridges stay as headlands. Depths tamed to a shelf; a sea cell never made shallower; pools not joined to the
   sea filled. (Trial: this passed for the map's own coast.)
2. **Land: "the land rises here".** Hills are added before the shore is found, joined to the old ground by a
   smooth maximum. **The trial got the outline right and the hills not**: brush-sized hills were lumpy, the
   map's own field bare with a steep shore. Budget: two tries (half of each; a gentler rise from the shore; the
   height by the brush's width; pools filled). If neither is right, keep the better one and say so.
3. **Roughness in kilometres**, bending the whole shape, not its rim.
4. **While painting**: the stroke must still feel like paint (D8013). If a piece cannot be fitted in about a
   thirtieth of a second, show the plain form while the button is down and fit on letting go (0.3 s).
5. **The last stroke stays live**: Roughness, Height or Depth and "Another one" re-form it until the next stroke
   or another tool. One Undo each.
6. **Every ground brush opens at a size that fits the view**, not the map (today Flatten opens 1,000 m wide on a
   view of 1.3 km).
7. Rivers and lakes a stroke touched are fitted again with today's routine, in the stroke's Undo, where that
   routine exists.
8. Today's plain cut stays: a switch "Fit to the land around" (on for new work). Two to four controls show;
   the rest under More.

## Not in this step

The map's size (L2); Range, Hills, Valley, Plain, the lake brush, the river (L3); valleys cut by water (left for
later); anything of towns.

## Another session works beside you

The towns track (the builder, then the Town tool) works on the same branch and owns the making of streets and
buildings and Fill's and the Town tool's panels. **You own the ground and its brushes.** Shared files (`store.ts`,
`MapView.tsx`, the schema): the least change. Both sessions append to `docs/streams/flat-city-decisions.md`: when
a push is refused, fetch and merge, keeping both sides. **Your decision numbers: D8058 to D8069.** Your line on
the area's page is the bullet "**Look and land track**": keep only that one true.

## Good enough when

- A bay, an island, a peninsula and one broad stroke of sea, each beside the map's own coast at two zooms, on a
  500 km and on a 6 km map: no wall at the shore, no dome, the outline does not show the brush.
- Nothing changes outside the stroke's band (compared height by height). A kept map is unchanged until painted.
- Type check, `npm test`, build.
- **Pictures** from the test browser at 1,916 × 1,118, before and after, saved under `trials/L1/` (JPEG, under
  400 KB each), named in your report. Not perfect is fine: list the faults you see instead of chasing them.

## Saving and ending

Commit and push to `claude/flat-city` after each working piece and at least every half hour (`[skip ci]` in every
title), with the "Look and land track" bullet saying what works, what is half done and what comes next. At the
end: decision entries (short), join as `docs/STREAMS.md` step 4 says, and one message to the parent: what works,
what does not, the pictures' paths, the faults seen.
