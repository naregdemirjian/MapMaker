# Step 6d: rings, brushes, tint (brief by the area's parent session, 25 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the finished,
checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first, in this order**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md`; `THE_WISH.md` (the user's own words: they rule);
`PLAN.md` whole; in `docs/streams/galaxy-decisions.md` D3020 to D3022; in `docs/DECISIONS.md` only D917 (rings) and D921 (brushes); `b6/README.md`, `b4/README.md`.
Look at `b6-16-beside-their-twins.jpg` and `b6-18-arms-one-can-count.jpg` at full size: the quality to hold.

## The aim

What the user puts in by hand is there in look 6, where they put it, and looks as if the galaxy had grown it: gas, dust, births and stars, not
a stripe laid on top. Today look 6 draws no ring, no stroke and no tint. Everything stays behind `setLook6`; `AS_SHIPPED` stays.

## Part A: rings

Up to four a galaxy, three places (round the heart, round the bar, far out), eight dials: the numbers and what they mean are `galaxy-rings.ts`
(`RING_OPTIONS`, `ringsOfDesign`); they keep them. A ring is gas gathered: it goes into the foundation before the flows, so that its dust is torn, its clusters
are born in it and its pink lies about them. *Its star birth* low: a smooth ring of old yellow stars (lens-shaped galaxies). *Clumps*: from even to a string of
unequal knots with gaps, never beads of one size. *Its dust*: a lane on the inner side, broken. A nuclear ring is small, crowded and bright.
Works for every kind: spirals, barred, lens-shaped (little gas of their own: the ring brings its own), round, ragged. Tidy arms now leave little gas
between them (`tidy`, `shapedBy`): a ring must not fade there.
Twins: NGC 1512 and NGC 1433 and the others of `docs/research/galaxy-studio/kit/fetch11a.sh`; its `step11a.json` has seven galaxies with rings to compare with the look before.

## Part B: brushes

`galaxy-touches.ts`: star birth, stars, dust, clear dust, old light; size 10 to 20,000 light-years, strength, softness; up to 400 strokes.

- **A stroke stays exactly where it was painted**, whatever dial is turned after; the flows may fray its edge, not carry it away. Same stroke, same look, at every size of picture.
- Dust becomes torn dust with threads and feathers, no ribbon; star birth becomes complexes of unequal size with pink about the youngest; stars, blue-white light that breaks up into
  stars; old light, more of the disc's own; *Clear dust* takes dust away, painted dust too, and leaves the light that was behind it.
- Hard and soft, faint and strong as plainly told apart as before. A stroke outside the disc or across the middle behaves as the look before had it.
- While painting: the picture answers as quickly as a dial does (soft picture), then draft, then finished, the stroke in one place through all three. Undo takes it away without a trace.
- Strokes finer than the foundation's cells (some 130 light-years in the Milky Way) must still show, close in: find the fitting way (into the finer pieces, or into births and dust directly).

## Part C: tint

A colour laid over the light where painted, not over single stars (`TINTS`, the plan's "tint" picture, made only where there is any). It changes light alone: put on the finished galaxy without making anything anew,
and stays out of `groundKey`. No painted flat patch: dust and stars show through it.

## Marks

- Each of the eight ring dials at two values, each brush at two strengths, two softnesses and three sizes (small, usual, large): plainly seen, at least what it did in the look before, in the same place (a test: gas, births and light against `ringsOfDesign` and the strokes' courses).
- Four ringed galaxies beside real twins at their angle. One galaxy painted by hand: two arms of star birth with lanes of dust on a lens-shaped disc, as D921's own test paints it.
- The same in renders, posters in tiles, films, small pictures, see-through stills; aslant, from the side, close in.
- A galaxy without rings, strokes or tint: the same to the last byte. Kept galaxies: identical (`stills`).
- A dial's step or a stroke answered within 1 s here; memory and times no worse; a small table; 400 strokes tried once.
- At most 16 pictures read by one program (D437).

## Show, and rules

- Pictures `b6-21-*.jpg` onward here: rings beside twins, every ring dial, every brush, the painted galaxy from three sides and close in, before and now. **Judge finished pictures, not drafts alone** (four faults of 6c showed in no draft).
  I look for: a stripe, a bead chain, a sticker, a hard edge nobody asked for, a stroke that moved, anything painted that reads as painted.
- `git`: small steps, each committed and pushed with `[skip ci]` in the title (merges too); no pull request; never force; never throw away uncommitted work; `e2e/_*` never committed.
- Checks: types, `npm test` (ten minutes, in the background, nothing heavy beside it), build, a look in the test browser; of `e2e/galaxy-studio.e2e.ts` the parts `rings`, `brush` with `GALAXY_LOOK6=tiny`, `stills` with it off. No Windows or Mac builds, no long suites.
- Kept galaxies and maps never change (shape, star systems, names, renders, and until step 7 their look). One rule for every kind. No new dials, no new words, nothing playful.
- Photographs only for study, none of their pixels in the app; on a sheet only with a free licence and its credit. The user's name, address and project go to no outside service.
- Records: one entry (next free: D3023) under forty lines; "Where things stand"; the plan's row 6. `CLAUDE.md`, `docs/DECISIONS.md`, `docs/DEVELOPMENT.md` are not yours.
- No helpers to look over your work. **Report once, at the end** (send_message to "@parent"), or when truly stuck: done, seen, not known, what 6e must know. A number met with a wrong look is a fault. Two tries for a part that does not come right, then say so with pictures; never lower the mark.
