# The fifth round: how rivers are drawn, high land back with real edges, the open sea (the brief; 1 January 2027)

For the sub-session "Map Studio · land from the real Earth: rivers' drawing, high land, the open sea". Read first:
`CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/map-studio.md` ("Where things stand", the lines from 29 December on;
"What the user asked for"; "Notes"), then D4037 to D4066 in `docs/streams/map-studio-decisions.md` (D4059 to D4066
whole), the `README.md` here, the kits (`kit/step1/`, `kit/step4a/` to `kit/step4c/`), `pictures/step4c/SHEET.pdf`, and
the builder, `src/planet/real-land/`.

Three parts, in this order. Each is seen by the user at once; each is to be finished and shown before the next is begun.

## Part A: how rivers are drawn (the user asked for it; small; do it first)

The user, 1 January: "the rivers are looking really weird, like there might just be too many rivers. Or it might just be
a problem of even the smaller rivers being shown [...] It all just seems so much more natural on the map of earth, this
might be because the rivers vary in terms of thickness, because right now all the ones in these invented maps seem a
similar thickness [...] the rivers really just look like they are dominating the entire map. So in the fully zoomed out
view, I don't really want to see any rivers at all unless it really is massive. The thickness of the river should, at
most times, represent the true thickness in real life. Try to mimic it best from what we have with the earth terrain
map. If the rivers that the invented maps don't have the data to say which one is a 'main' one or anything like that,
then maybe it would be best to figure that out."

What is known (looked up, not measured): a planet's rivers carry their flow in m³/s along their length and a rank of
ten by it, 0 the greatest (`src/terrain/rivers.ts`; every river of 150 m³/s or more is one); the Earth map's rivers
carry Natural Earth's rank; both are drawn by the same routine in three classes by rank, and the Earth's far view keeps
only the greater ranks (`src/render-engine/basemap.ts`). So the data for "which is a main one" is there; the planet's
ranks and counts are not the Earth's.

To do:
1. **Measure first, on the Earth map**: at each zoom of the plain terrain view at 1,916 × 1,118, how many rivers show
   to a million km² of land, the total length shown, and how thick the greatest and the least are drawn. The same on
   planets 11 and 7. These are the marks.
2. **Which rivers show at which zoom, by the water they carry**: from afar none but the truly great (the Earth's far
   view shows the Amazon, the Nile, the Mississippi's kind; a planet with no such river shows none); more come in as
   the view closes, as on the Earth map. The Earth's real rivers give the scale from flow to rank (the Amazon some
   200,000 m³/s, the Danube 6,500, the Thames 65).
3. **Thickness by the flow, along the river's length**: thin at the source, thicker after each great tributary, in the
   Earth map's own range of widths; true widths where the view is close enough to show them (`riverWidth`), never
   thicker than true there.
4. A planet's lakes drawn by the same thought if they too crowd the far view (36's scatter of small lakes).

This is drawing only, so kept planets and maps show it too (as D337's routine and the bends of 5 December did); it
changes no kept data. The Earth map's own rivers must look exactly as they do now: prove it with before and after
pictures of the Earth at three zooms. The routine is shared with the Earth map: change as little as the step needs,
beside the planets' own lines.

## Part B: high land back, with real edges (the main session's judgement of the fourth round, D4066)

The fourth round took the cut-out plateaus away by not laying them; the high land went with them. **The user's own
named place, picture 11, is worse than the round before**: half of it a smooth pale plain with a straight scarp, where
the user asked for "some collosal mountain range [...] on average [...] above 5000m". Planet 11's land above 2,000 /
3,000 m: its own 6.1 / 3.5 %, the third round 4.0 / 1.7, now 3.1 / 1.1. At 58, 78 and 81 a plateau became hills round a
lake basin, which reads as a ring again.

To do (as D4065's own "next"): **whole real highlands laid as the islands are**: a real high land taken whole with its
own rim all round (the Altiplano with its two cordilleras, the Pamir, parts of Tibet between the Kunlun and the
Himalaya, the Iranian plateau between the Zagros and the Elburz, the Colorado Plateau, the Ethiopian highlands, and
what else the Earth has), chosen by the size and shape of the planet's own high land behind a great line and by the
line's cause; never a cut across open high ground, never smooth ground without grain, no ring of hills round a basin
where the planet has a plateau. Planet 5's plateau in picture 97 is the look to reach: keep it.

Marks: picture 11's place a knot of real high mountains again with no smooth half; land above 2,000 and 3,000 m not a
third below the planet's own on planets 11, 5, 3 and 7, never above it; no plateau edge that is a cut; great ranges
still few ("Do not overdo this"); planet 7's massif (114) kept.

Decided by the main session, so do not ask: **no hills along an old join where the planet's own land is a flat
lowland** (19, 20, 23): a range goes where the history built height ("the similar conditions").

## Part C: the open sea (the user asked for it)

The user: "the actual sea. For example: Number 42. It looks so weird. Weird ass curved line doesn't look real at all.
And I'm seeing so many weird looking trenches in the seas and it just look so weird. Like sure there could be a trench
here and there, but look at the real earth."

Today the sea floor far from land is the planet's own: trenches drawn as strokes, straight lines and wedges (D344,
D307, D331; picture 42: "unchanged"). To do, by the ranges' machinery (a cause read from the planet's history along
each plate line at sea, real pieces chosen by likeness of cause and laid along the line):
1. **Measure first**: what share of the Earth's deep sea is trench, ridge, plain, and chains of sea mountains, and how
   these look at the plain terrain view's far and middle zooms; the same for planets 11 and 7. These are the marks.
2. **Spreading lines** from real mid-ocean ridges (fast ones smooth, slow ones with a rift valley, with their fracture
   zones across); **trenches** from real trenches where the history has one, with their outer rise, joined to the
   island arcs and coast ranges already laid; **plains** between from real abyssal plains and hills; **hot spots'
   chains** from real seamount chains where the history has them.
3. A trench only where the history has one today, as deep and long as its cause; never a stroke, a ring or a wedge.
   The planet's own depths stay the guide (the sea's deep and shallow parts do not move), so coasts and shelves
   already built are not changed.
4. The joins of sea floor pieces with the sea floor beside built land (52, 61: "its pale sea floor ends at hard edges").

If the time runs out, stop Part C at a clean point and say what is built: the round after this one takes the rest with
the rivers in their valleys and the lakes.

## What holds

The software's own planets first; maps made by hand must still work. The planet's history is not changed. Known
outlines from afar and single landmarks stay out; a range's inside is free (D4052). The plain terrain view. No limit on
the time to make a planet for now: write the times down, do not tune speed (it is 13 to 14 minutes now: do not let it
grow much further without need). The internet for the closest zooms is fine.

Not this round's: rivers in their valleys and lakes (the round after), cold coasts and island seas, neighbours on land
that agree in kind (D4065's faults 4, 5, 9: kept for later).

## Rules

- A change to how land is built is the next `REAL_LAND_VERSION`: claim it first. Land kept by versions 1 to 4 stays in
  use as it is. No kept planet or map changes by itself (drawing apart, as above). The Earth area's files are used,
  not edited; shared files as little as needed.
- Measure first and set the marks from the Earth; a study has two trials; a thing not kept gets ten lines. Work the
  builder out in Node, then look in the app. **A single place must not be judged from one build** (D4063).
- Decisions from **D4067**, in the area's file; "Where things stand" kept true; pictures under
  `docs/research/map-studio/land-by-example/pictures/step5a/`. Small steps, commit and push to `claude/map-studio`
  every half hour or so with `[skip ci]`; fast checks only; never commit `e2e/_*.e2e.ts`. No helpers to look over your
  own work, no pull request, no Windows build. Nothing about the user or the project to outside services.
- Decide open points yourself, note them, carry on.

## What comes back

1. **A sheet in three parts**, in the app, 1,916 × 1,118, the plain terrain view, the round before beside now and
   beside the real Earth at the same scale and about the same latitude. **Rivers**: planets 11 and 7 whole and at four
   closer zooms on the same places, each beside the Earth map at the same zoom; the Earth before and after (unchanged).
   **High land**: 11 first, then 8, 58, 78, 81, 68, 69, 91 to 97, 101 to 106, 114, the four planets whole. **The sea**:
   42 first, then four planets' oceans whole and six places at sea (a ridge, a trench by a coast, a trench at sea, an
   island chain, a plain, a hot spot's chain) beside real ones. Then the rest of the sheet's places, the same numbers
   (`kit/step4c/`).
2. The marks' tables (the Earth, the planet's own, each round, now) and the times.
3. Every fault you can see yourself; what is not built.
4. The entries, the area's page, the fast checks; joined as `docs/STREAMS.md` says if they pass.
5. **One message to the parent session at the end** (or when truly stuck): the result in a few lines, where the sheet
   lies, the marks, the faults, what you would do next.
