# The fourth round: the mountains' last faults, then coasts, islands and joins (the brief; 1 January 2027)

For the sub-session "Map Studio · land from the real Earth: coasts, islands, joins". Read first: `CLAUDE.md`,
`docs/STREAMS.md`, `docs/streams/map-studio.md` ("Where things stand", the lines from 29 December on; "Notes"), then
D4037 to D4059 in `docs/streams/map-studio-decisions.md` (D4049 and D4053 to D4059 whole), the `README.md` here, the
kits (`kit/step1/`, `kit/step4a/`, `kit/step4b/`), `pictures/step4b/SHEET.pdf`, and the builder,
`src/planet/real-land/`.

## The user's third review (1 January 2027)

On how many great ranges a planet may have: "It really depends on the world itself. If it is highly tectonic then it may
have several great ranges, or if its just the regular default then it's all up to the random chances of the simulated
history, if it suffered many tectonic collisions or anything else that creates mountain ranges, if it didn't suffer from
any then tough luck there isn't any great mountain range." On weak coasts above a trench: "A range like the andes should
be done when the similar conditions are met." On the rest of the mountains: "otherwise, everything looks good". The
user also named the rivers (too many, all of one thickness, dominating the map from afar) and the open sea (picture 42's
curved trench line, "so many weird looking trenches"): **both belong to the next step, the water (D4059), not to this
round: do not work on them.** And pictures 91 to 94 looked "stretched horizontally": that range lies at 60° S, where the
flat map stretches east to west by two (as it does the Earth's own far south); nothing of the builder's. On the sheet,
set a planet's place beside a real place of about the same latitude, or say it under the picture.

## Part A: the mountains' last faults (short: the user accepted the mountains; do not start them over)

The main session's own list from the sheet (D4058's numbers):
1. **A great range's high land has a real edge all round** (fault 1, the plainest: 58, 77, 78, 81, 91, 68, 101 to 103):
   no cut through a plateau. The belt and the high land behind it come from one real place across their whole breadth,
   to the real far edge, or the cut runs along a real edge of the piece (a rim range, a front), never across open high
   ground.
2. **No hard bar for "great"** (faults 4 and 6; the user's answer above): the count comes from the history alone. A
   line's range is as great as its cause, on a sliding scale, so that a nearly great cause gets a nearly great range
   (planet 7's massif, a system of 856 against the bar of 1,000, now gets none). The Earth by the same rule still has
   its two far above the rest. Still: "Do not overdo this".
3. **A weak coast above a trench gets the modest real range of a weak coast**, not an Andes and not bare hills (fault
   2: fourteen places on planet 11's weakest lines get nothing, "nearly every low range that fits is refused as a
   known outline": the Appalachians 34 times, the Dinarides 20). An outline is only known where it would be seen: a
   strip of a range's inside laid along the planet's own coast or inland shows none. Mend the refusal, not the list.
4. **One real range along a line's length** where it is still mixed (fault 3), and no range lifted until it is steeper
   than any real one of its height (fault 4): other stretches of the fitting range before a lesser range lifted.
5. The mark left open: land above 2,000 and 3,000 m not a third below the planet's own (D4057), never above it.

Keep what stands: the form's marks, the few great ranges, picture 11's place, no ring at 58.

## Part B: coasts, islands, joins (the round's main work; D4049, D4058)

The marks on the eight regions of the Earth rebuilt: coast 83 % and islands 73 % of the truth (the mark 90 for both);
pools by the sea no more than the real land; no join to be found at five zooms.
1. **The outline read finer along coasts** (smaller pieces there; today no finer than some 200 km, so Italy, Sardinia
   and the Adriatic come back as an open bay): bays, capes, inlets and small islands of the real Earth's number; the
   planet's own island chains kept where a piece covers the sea.
2. **Middling islands** as whole real islands of the fitting size; no ring round a shelf, no hills in a ring round a
   lake (39), no lagoon shut inside an island.
3. **Straight shores where a cut runs through the sea** (38); **ranges that stop at a line**, a range's strip showing
   beside other ground (34, 61), **smooth ground without grain** between ranges (59, 60): neighbours that agree in
   kind, small pieces that close a join.
4. The fjord coast that 15 and 16 lost when the ranges changed: a coast's kind should not hang on the order of choices.

## What holds

The software's own planets first; maps made by hand must still work. The planet's history is not changed. Known
outlines from afar and single landmarks stay out; a range's inside is free (D4052). The plain terrain view. No limit on
the time to make a planet for now: write the times down, do not tune speed. The internet for the closest zooms is fine.

## Rules

- A change to how land is built is the next `REAL_LAND_VERSION`: claim it first. Land kept by versions 1 to 3 stays in
  use as it is. No kept planet or map changes by itself. The Earth area's files are used, not edited; shared files as
  little as needed.
- Measure first and set the marks from the Earth; a study has two trials; a thing not kept gets ten lines. Work the
  builder out in Node, then look in the app.
- Decisions from **D4060**, in the area's file; "Where things stand" kept true; pictures under
  `docs/research/map-studio/land-by-example/pictures/step4c/`. Small steps, commit and push to `claude/map-studio`
  every half hour or so with `[skip ci]`; fast checks only; never commit `e2e/_*.e2e.ts`. No helpers to look over your
  own work, no pull request, no Windows build. Nothing about the user or the project to outside services.
- Decide open points yourself, note them, carry on.

## What comes back

1. **The sheet again, the same places and numbers** (`kit/step4b/views.json`, `sheet.json`), the round before beside
   now: first the great ranges whose edges were cuts (58, 77, 78, 81, 91, 68, 101 to 103), planet 7 whole and its
   massif, the weak coast (49 to 55); then the coasts and islands (4, 5, 12 to 17, 34, 38, 39, 61 and new ones beside
   real coasts at the same scale and about the same latitude: a ragged coast, an island sea, a smooth coast); the four
   planets whole with the Earth; the rest. In the app, 1,916 × 1,118, the plain terrain view. Name the real places.
2. The marks' table (the Earth, the planet's own, each round, now) and the times.
3. Every fault you can see yourself; what is not built.
4. The entries, the area's page, the fast checks; joined as `docs/STREAMS.md` says if they pass.
5. **One message to the parent session at the end** (or when truly stuck): the result in a few lines, where the sheet
   lies, the marks, the faults, what you would do next.
