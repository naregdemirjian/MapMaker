# The next step: mountains as ranges, then coasts, islands and joins (the brief; 31 December 2026)

For the sub-session "Map Studio · land from the real Earth: ranges, coasts, joins". Read first: `CLAUDE.md`,
`docs/STREAMS.md`, `docs/streams/map-studio.md` ("Where things stand", the 29 and 31 December lines; "Notes"), then
D4037 to D4044 in `docs/streams/map-studio-decisions.md`, the `README.md` here and `kit/step1/` (the marks' kit, the
sheet's maker), `pictures/step1/SHEET.pdf` (the pictures and its last pages: every fault seen), and the builder
itself, `src/planet/real-land/`.

## The user's review of step 1 (31 December 2026), which this step answers first

"The mountain ranges are always looking too square. All the [invented] maps are just like that, there is always just a
couple of squarish, blob like mountain ranges and it doesn't look natural. For example: the Chilean mountain range, it
is when a long tectonic plate collides with another, and thus the Andes are a thin stretched mountain range. There can
be many variations. Otherwise it's looking good, and continue"

So: **part A, the mountains, comes first and counts most.** Part B is the main session's own list from the sheet.

## Part A: mountains that are ranges

**What is wrong, as far as known.** A simulated planet's high ground comes from its foundation's cells (some 223 km)
as compact patches (trial C in the README: the heights' proportions are the Earth's, the form is not). The builder
trusts the planet's shape above some 600 km and matches a piece to it by land, height and roughness on rings, so a
patch draws a patch of the real Earth: step 1 found the Pamirs and Tibet again and again (43 % of the land comes from
ground that is used more than once). The plan's own guess, never tried: pieces turned along the planet's plate lines
bring belts with them. The planet knows its plate boundaries as lines, their kind and rate, the tags of its crust's
origin, its volcanoes (the README's "Looked up for the plan").

**The aim.** Where a planet's history gives a reason for a range, the built land has a range of the real Earth's
form there: long, narrow where the real ones are narrow, running along the line that caused it, whole from end to end
across the pieces that make it. And as many kinds as the causes: a thin high chain along a coast where an ocean plate
goes under a continent (the user's Andes), a broad belt with a high land behind it where two continents met, arcs of
islands, old worn ranges along old joins of the crust, rift shoulders, single volcanoes in rows. The place and the
direction come from the planet's history (no shape without a cause, `CLAUDE.md`); the form comes from the real Earth.
The planet's history itself is not changed: no new version of a planet's stages, only the builder's reading.

**Measure first** (`CLAUDE.md`: planning before building when the work is uncertain; a study has a budget of two
trials, here per idea):
1. Draw planet 11's and planet 7's plate lines by kind over their own land and their built land. Does the high ground
   lie along lines? Which lines have none? How long are the lines on land? One picture each, kept.
2. The test on the real Earth, as for coasts: the Earth's own plate lines (the planet-realism kit fetches the mapped
   plates: `docs/research/planet-realism/kit/fetch-earth.sh`) and the Earth's heights smoothed as a planet's are (so
   that the Andes, the Himalaya, the Alps, the Rockies, the Urals are patches). Rebuilt without pieces from near each
   one: does the range come back as a range? Set the mark from it before building: a measure of form that tells a belt
   from a patch (length against width of connected high ground; how far the ridges' direction agrees with the line),
   the Earth's truth, step 1's builder, the new one. Add it to `kit/step1/marks.mts` (or beside it), kept quick.

**Ways to try** (yours to better; say what was tried and not kept):
- A second description of every real place: the direction and strength of its grain at some 100 to 300 km, whether a
  range crosses it, where its axis lies, how wide and how high; and of every place of the planet: the line nearby, its
  kind, direction and distance. Pieces are turned so that the axis runs along the line, and chosen in a row along a
  line so that one hands the range to the next (the axis leaves one piece where it enters the next).
- For such pieces the planet's broad height is no longer followed blindly: the piece keeps its own range (its factor
  from the range's height by the line's kind and rate, not from the patch), and the planet's patch beside the line
  gives way to what the real piece has there (a foreland, a high land behind the belt, a sea).
- High ground of the planet with no line near it: decide by its cause (a high land behind a collision, an old worn
  range, a volcano's swell), not by its outline.
- The real belts must not come back whole and upright: the lists of known shapes hold (D4042), a range's inside is
  not known by sight, its outline with its coast is.
- Maps made by hand, second: a range the user drew is a line to follow in the same way (D4041 found it comes back as
  several massifs).

**What "done" is for part A**: on the whole-planet view and at zooms 2 to 4, planets 11 and 7 (and two more planets
from afar, since one planet says nothing) show ranges that pass for the Earth's beside the Earth, in the main
session's eye and then the user's; the form's mark is near the Earth's; nothing else on the marks' table is worse.
If after honest tries the planet's own history gives too little to hang ranges on, say exactly what it lacks, with
the pictures: that is then a finding for the user, not a thing to hide.

## Part B: coasts, islands, joins (after part A stands; in this order)

From the sheet and D4042, D4043:
1. Coast length and islands a fifth short of the truth (79 and 78 %, the mark 90): smaller real pieces along coasts,
   the planet's own island chains kept where a piece covers the sea.
2. Middling islands (some 900 km) too round and smooth, with a ring round the shelf (picture 39): whole real islands
   of the fitting size, not cut-outs.
3. Shores straight where a cut runs through the sea; ranges that stop at a line or fade into a smooth strip (picture
   41): neighbours that agree in kind, small pieces that close a join.
4. The same real ground more than once on a planet (43 % of the land): no real place twice on one planet, if the
   marks allow.
5. Known places still seen by the main session: picture 4's high land is Tibet turned by 26°; picture 38 reads as
   Patagonia's fjord coast. Anything the user names later is left out for good; keep the lists easy to add to.

## The user's choices that hold (D4039)

The software's own planets first. The outline free to change to be real. Famous outlines and landmarks are a fault.
The internet for the closest zooms is fine. The plain terrain view only; the satellite colours are no part of this.
**No limit on the time to make a planet for now: write the times down, do not tune speed** (but nothing that makes a
single try of yours take many minutes without need). Review rounds: the user judges the same places again.

## Rules

- A change to how land is built is `REAL_LAND_VERSION` 2: claim it first (`docs/streams/CLAIMS.md`). Land built by
  version 1 and kept in a project stays as it is until the user builds it again. No kept planet or map changes by
  itself. The Earth area's files are used, not edited; shared files as little as needed.
- Work the builder out in Node where a try takes seconds (`kit/step1/build.mts`, `marks.mts`), then look in the app.
- Decisions from **D4045**, in the area's file; "Where things stand" kept true; pictures under
  `docs/research/map-studio/land-by-example/pictures/step4a/`. Small steps, commit and push to `claude/map-studio`
  every half hour or so with `[skip ci]`; fast checks only; never commit `e2e/_*.e2e.ts`. No helpers to look over your
  own work, no pull request, no Windows build. Nothing about the user or the project to outside services.
- Decide open points yourself, note them, carry on.

## What comes back

1. **The sheet again, the same places and numbers as step 1's** (`kit/step1/sheet.json`), so before and after lie
   side by side: for each view step 1's picture beside the new one where that fits a page; the whole planets first
   (11, 7, two more), with the Earth; then new pictures of the ranges at zooms 2 to 5 beside real ranges at the same
   scale; where a choice is open, two or three versions of the same place. In the app, 1,916 × 1,118, the plain
   terrain view. Name the real places behind the pictures.
2. The marks' table (the truth, step 1, now) with the new mark of form, and the times.
3. Every fault you can see yourself, and what is not built.
4. The entries, the area's page, the fast checks; joined as `docs/STREAMS.md` says if they pass.
5. **One message to the parent session at the end** (or when truly stuck): the result in a few lines, where the sheet
   lies, the marks, the faults, what you would do next.
