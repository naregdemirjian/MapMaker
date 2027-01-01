# The sixth round: the water finished: the sea's last faults, lakes by climate, rivers in their valleys (the brief; 1 January 2027)

For the sub-session "Map Studio · land from the real Earth: the water finished". Read first: `CLAUDE.md`,
`docs/STREAMS.md`, `docs/streams/map-studio.md` ("Where things stand", the lines from 29 December on; "What the user
asked for"; "Notes"), then D4037 to D4070 in `docs/streams/map-studio-decisions.md` (D4059 and D4066 to D4070 whole),
the `README.md` here and `PLAN.pdf`'s water step, the kits (`kit/step1/`, `kit/step4a/` to `kit/step5a/`),
`pictures/step5a/SHEET.pdf`, and the builder, `src/planet/real-land/`.

Three parts, in this order. Each is to be finished and shown before the next is begun.

## Part A: the sea's last faults (the user's own complaint first)

The user, 1 January, before the sea was built: "I'm seeing so many weird looking trenches in the seas and it just look
so weird. Like sure there could be a trench here and there, but look at the real earth." The fifth round made the
floor real (D4069), but **from afar a planet's ocean still shows a score of short dark arcs scattered through it**
(73 to 76; planet 7 whole, 74, beside the Earth, 224): the history's own many short trenches at sea, each now laid as
a real trench. The Earth has few, long ones, nearly all at the oceans' edges. The history is not to be changed; what
the builder lays is the builder's.

1. **Trenches at sea by the size of their cause, as the ranges are** (D4053, D4054): measure first, on the Earth and
   on planets 11 and 7, how many trenches read from afar (the whole-planet view and 10,400 km across), how long they
   are and where they lie (at an ocean's edge, in the open). Then: a real trench only for a line that is long and
   strong today (its length, how fast it closes, the depth the planet's own floor has there); a short or weak one gets
   the floor of a fracture zone or a low rise, or plain floor, the planet's own gash eased away. The mark: from afar
   a planet shows no more trenches in the open sea than the Earth does, and those it shows are long.
2. **A trench along a coast where the history has a strong one** (231: none reads today in sea shallower than
   1,500 m), joined to the coast range above it so the two read as one thing (the user's wish of D4052), coasts and
   shelves otherwise as they are.
3. **Ridges that read as a line** (226, 227): the real ridge's broad swell with its fine relief, so that a spreading
   line shows from afar as the Mid-Atlantic Ridge does on the Earth map; no straight-sided steps.
4. **No patch or step where pieces of floor meet** (4: a patch of strong grain 900 km across; 38: a straight step
   400 km long; 228: a trench offset at a join; 52, 61: pale floor ending at hard edges).
5. **Hot spots' chains** only if the planet's history can hand the builder its hot spots' places without being
   changed; otherwise say so in one line and leave it.

## Part B: lakes by climate (cheap)

Scatters of small lakes in warm lowlands (56, 63, 64, 88; 19, 32): the Canadian Shield's lake country laid near a
planet's equator, because the choice of plain ground does not look at the climate (D4068). To do: the choice of
ground away from ranges counts the climate the planet has there (its latitude and cold, its rain: what the planet's
climate already knows), so that lake country from the ice lies only where the planet is cold enough, desert ground
where it is dry, and so on; a real lake a planet shows must be one its own water could fill. Measure first: lakes to a
million km² of land by belt of latitude, the Earth against planets 11 and 7. Do not let it reshuffle more of the
plain ground than it must (D4063: one change moves every later choice; say how much moved).

## Part C: rivers in their valleys (the water step's main rest; the hard part)

Close in, a planet's rivers are still the coarse calculation's: in the mountains at 330 and 80 km across no river
shows in the real valleys (9, 10; the Alps beside them show theirs), and where relief is strong a river's line can
cross a real ridge. `PLAN.pdf`'s water step and step 1's river check say what was meant: after the land is laid, the
water is run over the built land itself.

1. **Measure first**: on the Earth map at the sheet's close zooms, how far the drawn rivers lie from the valley floor
   of the ground under them; the same for planets 11 and 7 today (on mountain ground, hill ground, plain). How many
   valleys of a view carry a river, the Earth against the planet.
2. **Rivers that run in the built land's own valleys**, at every zoom the land is shown: the great rivers keep their
   course from afar (the far view of D4067 must not change its look), and closer in each follows the real valley
   floor of the pieces it crosses; side valleys carry their streams where the flow is enough; no river over a ridge,
   none ending in the middle of a slope; across a join between two pieces the river finds a way that reads as one
   valley (a gap, a lake, a plain), never a cut.
3. **Lakes in real basins**: a lake where the built land has a closed hollow the planet's water would fill, drawn to
   the hollow's own shore; no pool on a slope; the pools by the sea and valleys with no way out of D4064 (7.3 % of
   the land against the Earth's 4.9) brought to the Earth's share.
4. **River mouths**: a great river ends in an estuary or a delta of the real ground there, not in a plain shore.
5. D4067's drawing by the flow holds for the new courses; a planet whose water is not known keeps the old drawing.

If the time runs out in Part C, stop at a clean point (the great rivers first, then side valleys, then lakes, then
mouths) and say what is built.

## What holds

The software's own planets first; maps made by hand must still work. The planet's history is not changed. Known
outlines from afar and single landmarks stay out; a range's inside is free (D4052). The plain terrain view. No limit on
the time to make a planet for now: write the times down (a planet alone, in the app), do not tune speed, and do not let
it grow much without need (17 to 21 minutes now). The internet for the closest zooms is fine. The Earth map itself
must not change (prove it as D4067 did).

Not this round's (the round after, with the user's reviews of the fourth and fifth sheets): the high lands' straight
edges and pale lobes (D4068), more high land (the user is asked), cold coasts, island seas, joins on land (D4065).

## Rules

- A change to how land is built is the next `REAL_LAND_VERSION`: claim it first. Land kept by versions 1 to 5 stays in
  use as it is. No kept planet or map changes by itself (drawing apart). The Earth area's files are used, not edited;
  shared files as little as needed.
- Measure first and set the marks from the Earth; a study has two trials; a thing not kept gets ten lines; an entry
  kept under forty lines. Work the builder out in Node, then look in the app. A single place must not be judged from
  one build (D4063).
- Decisions from **D4071**, in the area's file; "Where things stand" kept true; pictures under
  `docs/research/map-studio/land-by-example/pictures/step5b/`. Small steps, commit and push to `claude/map-studio`
  every half hour or so with `[skip ci]`; fast checks only; never commit `e2e/_*.e2e.ts`. No helpers to look over your
  own work, no pull request, no Windows build. Nothing about the user or the project to outside services.
- Decide open points yourself, note them, carry on.

## What comes back

1. **A sheet in three parts**, in the app, 1,916 × 1,118, the plain terrain view, the round before beside now and
   beside the real Earth at the same scale and about the same latitude. **The sea**: the four planets whole beside the
   Earth whole (73 to 76, 224) first, then 42, 223, 225 to 231, 4, 38, 52, 61. **Lakes**: 56, 63, 64, 88, 19, 32, 36.
   **Rivers**: the same two planets and places as D4067's part (201 to 219), and for three rivers of planet 11 and two
   of planet 7 a run from the whole river down to 80 km across in the mountains, the hills and the plain, each beside
   an Earth river at the same zoom; 9, 10, 21, 22; two lakes and two mouths close in. Then the rest of the sheet's
   places under their old numbers (`kit/step5a/`), so that nothing gets worse unseen.
2. The marks' tables (the Earth, the planet's own, each round, now) and the times.
3. Every fault you can see yourself; what is not built.
4. The entries, the area's page, the fast checks; joined as `docs/STREAMS.md` says if they pass.
5. **One message to the parent session at the end** (or when truly stuck): the result in a few lines, where the sheet
   lies, the marks, the faults, what you would do next.
