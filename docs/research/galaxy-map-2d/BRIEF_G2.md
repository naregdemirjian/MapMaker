# Step G2: the other five designs of the galaxy's 2D map (brief by the area's parent session, 29 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the
finished, checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md` (its first lines); `docs/research/galaxy-map-2d/PLAN.md`;
D3041 to D3044 in `docs/streams/galaxy-decisions.md`; `src/space/galaxy-map-*.ts` whole (the table of designs is
`galaxy-map-designs.ts`); the sheets `galaxy-2d-designs-1.jpg`, `galaxy-2d-designs-2.jpg` and G1's `g1-*.jpg` at full size;
`trial/designs.py` (`relief`, `antique`, `command`, `diagram`, `schematic`: each sketch's recipe).

**The user**, shown eight sketched designs: **"Build all eight"** (29 December). Three stand (G1: Luminous, Atlas, Photograph).
Their taste, said to the star maps: "views that are extremely good looking ... not just being basic tweaks ... complete new
potentials and almost completely different looks for the set purpose." And of all looks: the user's eye is the judge.

## The five

Each is its own drawing for its own purpose: its ground, its borders, its lanes, its signs, its letters, its frame. Build them
one after another in this order, each committed and pushed when it passes by your eye. The app's drawing is to be **better**
than the sketch; the sketches' known faults are named.

1. **Relief.** Star density as terrain: light from the upper left, a scale of colours from low land to high, the emptiness
   around as sea with a shore line, dust as valleys. The powers as a ribbon of colour inside each border with a firm line, as a
   political map lies over relief: a fill would hide the land. Serif letters (Cormorant Garamond); lanes red with a pale casing.
   *The sketch's fault*: lumpy like a nugget. It must read as land: ridges along the arms, calm lowlands, a clear middle.
2. **Antique chart.** Parchment with stains and darker edges. The stars engraved as fine dots, denser where stars are dense; the
   dots belong to the galaxy, so they neither swim nor flicker when the map is dragged or brought nearer, and nearer in there
   are more of them. The middle lighter, not a black blot. Watercolour along the borders, a broken border line. A ring of degrees
   round the galaxy, a compass rose, a title in a frame. Cinzel and Cormorant Garamond. Lanes dotted red-brown; capitals as stars.
3. **Command table.** A dark lit display. The galaxy as glowing level lines of star density, fine scan lines, rings and wedges
   as sectors with codes. Powers hatched, with a bright border. Systems as small squares, a capital as a diamond with cross
   hairs. Lanes amber with a glow. Rajdhani and JetBrains Mono. Corner marks and read-outs: only true ones (the map's date, its
   counts, its scale), nothing made up.
4. **Route diagram.** Nearly white. The galaxy a pale shape in two or three flat tints; the powers very pale with thin lines.
   **The lanes are the subject**: thick, each line its own strong colour, a white casing, stops as white rings, ends larger,
   names bold at the ends, a key of the lines. Lanes that join end to end read as one line. Other systems tiny grey dots.
5. **Schematic.** Dark and flat. The disc as flat rings; the arms as clean ribbons from the arms' own lines (main arms strong,
   spurs fainter, tapering, ending with the disc); the bar and the middle as flat shapes from the galaxy's own build, not
   measured off a picture. Powers as flat see-through fills with firm lines; arm names in the ribbons. A galaxy without arms
   shows its true shape in flat level shapes, so it is never empty. *The sketch's faults*: an arm that ran round the whole
   rim; crumbs at the edge.

## Also, from G1 (the parent's eye and G1's own list)

- **Choosing among eight**: the picker shows each design by a small picture of this very galaxy and its name, in the software's
  plain look (D662). One click chooses.
- **Luminous**: a border beside a very bright middle glows nearly white (the round galaxy, `g1-studio.jpg`): mend.
- **Photograph without a graphics card moves at 6 pictures a second**: find why. A flat map's ground can be kept as a picture
  and moved, made anew only when the size of view changes. If the cure is cheap, for every design.
- **The home view** shows the whole galaxy and all that is held (in `g1-full-*.jpg` the topmost power is cut by the edge):
  check, and mend if it is so in the app and not only in the test's picture.

## The mark

1. Each of the five on the default Milky Way at 1,916 x 1,118: whole, at 52,000 and at 15,000 light-years across, with the
   test's five powers and four lanes, beside its sketch: at least as good by eye at full size; say plainly where it is not.
2. Each on the two Studio galaxies of G1 (a barred spiral, a round one without arms).
3. One sheet of all eight side by side: eight plainly different drawings, none a recolouring of another.
4. Names never on one another in any design; every design readable at all three nearnesses.
5. Speed dragged, each design, and where it was measured. 3D, Picture and G1's three designs as they were unless a mend above
   changes them (then say what changed, with pictures).
6. All Node tests, types, build, the map's browser test with the new designs in it.

## Not in this step

Sectors, brush, standings, moving borders (G3). Routes with stops (G4). Places, regions, text, other grids (G5). Settings of
each design, pictures and posters out (G6).

## Records and the end

Decisions from D3045 at the top of `docs/streams/galaxy-decisions.md`, short. Pictures in `docs/research/galaxy-map-2d/` as
`g2-*.jpg`. Bring `docs/streams/galaxy.md` and the plan's part 6 up to date. Small commits, every title with `[skip ci]`. At the
end: join as `docs/STREAMS.md` says, then one short message to the parent (`send_message`, session "@parent"): the result first,
what was checked, what falls short. Report once, at the end, or when truly stuck.
