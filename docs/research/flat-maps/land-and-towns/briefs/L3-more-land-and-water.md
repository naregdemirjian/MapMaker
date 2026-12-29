# Brief for step L3: more land and water (28 December 2026)

**Read first**: `CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/flat-city.md` (the "Look and land track" bullet). Then,
beside this brief: `BUILD-PLAN.md` (parts 3.3 and 3.4 and step L3 in part 4), `DESIGN.md` (section 2), and in
`docs/streams/flat-city-decisions.md` the entries **D8058 to D8063** (the Sea and Land brushes and their engine, with the
faults seen) and D8064 to D8069 (a map of any size). Pictures of what the Sea and Land brushes do now: `trials/L1/`.

**The user's words that rule this step.** Of land made by a trial (28 December): "They look absolutely horrible, they
look lumpy and not realistic at all. And they look way to harsh … if you are going to make something that is so
pronounced in the map like that, atleast make it look realistic, sharp. If it's something insignificant then why is it so
pronounced in the map as well." Of brushes: "just paint on the land, and it almost makes it look like it was originally
[there]". Of the whole: "it doesn't need to be perfect, it just needs to work according to the plan"; "I am running out
of usage … save periodically".

## Build exactly this, in this order

1. **The river that finds its way downhill**: no straight diagonals; it bends with the ground, more on level land; it
   ends in the sea, a lake or at the map's edge, never crosses a lake, and joins a river it meets. (Today it walks from
   cell to cell; on a grown map from larger cells: read the finest ground there is.)
2. **Range and Hills as brushes that fit**, on the engine of step L1 (`flat-fit.ts`, `flat-reform.ts`): the feet run out
   into the land around, no edge of the brush to be seen, the last stroke live (Height, Roughness, "Another one"), one
   Undo each. Off under More: as they were.
3. **Valley and Plain**, two new brushes of the same engine. *Valley*: a floor that falls along the stroke, its sides
   taken from the land beside it, deeper where the land is higher; clean slopes, no beads, no even trench. *Plain*:
   relief lowered towards the land's broad level, not to one height; it runs out softly.
4. **A lake brush**: paint a lake; its shore is a height line of the land, its bed sinks, and its outflow runs downhill
   as a river to the sea, a lake or the edge.
5. A river or lake cut by a map's old edge: one click "Carry it on" where it ends at that edge, if time is left.

If time or usage runs short: 1, 2 and 3 are the step.

## Not in this step

Valleys cut by water ("Worn by water"); rivers of a whole land; deltas; Cliff, Plateau, Canyon, Crater, Dunes; covers;
finer ground as a system of its own; anything of towns.

## Another session works beside you

Step T6 (big cities) works on the same branch and owns the town code (`flat-town*.ts`, `flat-net.ts`, `flat-layout.ts`,
the Fill and Town panels). **You own the ground, its brushes and the waters.** Shared files: the least change. Both sessions
append to `docs/streams/flat-city-decisions.md`: when a push is refused, fetch and merge, keeping both sides. **Your
decision numbers: D8070 to D8075.** Your line on the area's page is the bullet "**Look and land track**": keep only that
one true.

## Good enough when

- Each brush once on a 500 km map and once on a 6 km map, beside the map's own land: the stroke is not told from the land
  round it, from afar and close in; nothing lumpy, no wall, no brush outline.
- Twenty rivers from twenty springs on three maps (Landscape, Coast, one grown): every one reaches the sea, a lake, a
  river or the edge; none crosses a lake; no straight piece longer than ten cells of the ground.
- As fast as the Sea and Land brushes (0.05 s a piece while painting, under half a second on letting go).
- Kept maps the same until painted on (pictures compared point by point).
- Type check, `npm test`, build, `e2e/city-maps.e2e.ts`, all on what is joined.
- **Budget: two tries at the look of each brush.** What still looks bad after two is left out of the panel and said so.
- **Pictures** at 1,916 × 1,118 under `trials/L3/` (JPEG, under 400 KB each), before and after side by side. Not perfect
  is fine: list the faults you see instead of chasing them.

## Saving and ending

**The week's allowance is nearly used up: everything may stop at any moment.** Commit and push to `claude/flat-city`
after each working piece and at least every half hour (`[skip ci]` in every title), with the "Look and land track"
bullet saying what works, what is half done and what comes next. At the end: decision entries (short), join as
`docs/STREAMS.md` step 4 says (your step alone, if T6 is still under way), and one message to the parent: what works,
what does not, the pictures' paths, the faults seen.
