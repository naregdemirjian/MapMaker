# Step G3b: ground by hand and by sectors on the galaxy's 2D map (brief by the area's parent session, 29 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the
finished, checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md` (its first lines); `docs/research/galaxy-map-2d/PLAN.md`
(part 3); D3053 to D3057 in `docs/streams/galaxy-decisions.md` (and D3041 to D3052 for what lies where);
`src/space/galaxy-map-*.ts`; of the star maps, to borrow and never to change: `src/star-borders/generate.ts` (its `areas` and
`lines`), `settings.ts`, and in `docs/STAR_MAPS_PLAN.md` the parts on drawn areas, treaty lines, areas kept clear and sector
grids; `galaxy-2d-borders.jpg` (panel C: borders by sectors, as sketched).

**The user, 29 December**: "how borders and everything like that would work on this ... Check out the star maps one, how they
did it ... Because its very similar to that." The principle: the user invents, the software builds; nothing made unasked.

G1 to G3a stand: the view *Map* in eight designs; borders from the systems each power holds, shaped by controls; standings;
relations; borders that move. What is missing: **a power can only have ground where it holds named systems.**

## What G3b builds

1. **Ground by hand.** A **brush** that paints ground for the chosen power, and takes it away; a **shape** set corner by
   corner. Such ground is that power's whatever systems lie in it or none, from the map's date on, until it is ended; it shows
   in every design as that power's ground, moves in and out as borders do (G3a), and can be picked, changed and deleted.
2. **Kept clear**: a painted or drawn area that is no one's, where no border reaches in.
3. **A treaty line**: a line drawn between two powers that their border follows.
4. **Sectors.** A grid laid over the galaxy: rings and wedges (how wide a ring, how many wedges, turned by how much), squares,
   or hexagons (how large). Each sector has a code. Each design draws the grid in its own hand (the Command table's rings and
   codes become this grid when one is set; with none set, every design looks as it does now).
5. **Borders by sectors**, a switch of the map: a sector is the ground of the power that holds most of the systems in it (none
   held: no one's; a tie: no one's), and the brush gives and takes whole sectors. Borders then run along the sectors' edges,
   with the gap, the standings and the relations as ever.
6. **The 3D and the Picture stay as they are.**

## How (decided; the rest is yours)

- The star maps' engine takes drawn areas and lines already: feed it, in the galaxy's other units, as G1 does for systems.
- Ground by hand is dated as holdings are and is undone in one step. Where it is stored is yours: with the least change to
  shared files; a new number of the project's format only if it must be, and then every older project opens as before (a test).
- Painting must feel direct: the stroke shows under the pointer at once, the border follows when the engine has it.
- Tools and controls where a galaxy map's are, in the software's plain look (D662); no new mode, no new screen.
- With nothing of this step set, every map is G3a's to the pixel (a test).

## Also

- **A power's panel on a galaxy map** says "On [date]: no territory" and offers "Draw territory for ..." (`g3a-panels.jpg`),
  though the power holds a hundred systems there: that part is for maps of lands. On a galaxy map it tells what the power holds
  on this map (systems, and ground by hand), or is left out. Change as little of the shared file as that needs.
- **Speed on a real graphics card has never been measured for the 2D map** (three steps now). Measure it early in this step on
  GitHub's Mac, as step 9 did for the 3D galaxy (D3031: the run `galaxy` of `mac.yml`; the user's leave for GitHub's machines
  of 27 December covers measuring galaxies there): a run of its own for the map that does nothing else. Dragged, brought
  nearer, borders on their way, the date played, in the eight designs, whole and at 52,000 light-years across, at 1,916 x 1,118
  and on a Retina screen. Write the table down. Where a design falls well short of 60 and the cause is ours, mend what is cheap
  and name the rest with its cause; do not start a long hunt. One run before, one after.

## The mark

1. On the default Milky Way, pictures at 1,916 x 1,118: ground painted where no system is, before and after; a shape; an area
   kept clear with a border stopping at it; a treaty line with the border before and after; in two designs each.
2. The three grids, and borders by sectors on rings and wedges, **in all eight designs**, whole and at 52,000 light-years.
3. Painted ground coming in at a date: six pictures in a row from one movement.
4. Set, kept, opened again: the same. A project of before the step opens the same (a test).
5. The real card's table of speeds.
6. All Node tests, types, build, the map's browser test with the new parts in it.

## Not in this step

Routes with stops (G4). Places, regions, text, names of sectors (G5). Settings of each design, pictures and posters out (G6).

## Records and the end

Decisions from D3058 at the top of `docs/streams/galaxy-decisions.md`, short. Pictures in `docs/research/galaxy-map-2d/` as
`g3b-*.jpg`. Bring `docs/streams/galaxy.md` and the plan's part 6 up to date. Small commits, every title with `[skip ci]` (but
the one that must start the Mac run, if it starts by a push; by hand is better: `gh api ... dispatches`). At the end: join as
`docs/STREAMS.md` says, then one short message to the parent (`send_message`, session "@parent"): the result first, what was
checked, what falls short. Report once, at the end, or when truly stuck.
