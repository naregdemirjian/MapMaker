# Brief for step T7: a whole city from a template, with no drawing (28 December 2026)

**Read first**: `CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/flat-city.md` (the bullets of both tracks). Then, beside
this brief: `BUILD-PLAN.md` (parts 2.4, 3.8 and step T7 in part 4), and in `docs/streams/flat-city-decisions.md` the entries
D8033 to D8037 (the Town tool: a city's plan, its parts, the words that call a way), **D8038 to D8043** (main roads by a
layout, quarters, building in the background), D8080 to D8084 (the ground under a city) and **D8025** (six example cities and
their moves). Pictures: `trials/examples/`, `trials/T6/`, `trials/T4/`.

**The user's words that rule this step** (28 December): "The only thing I could think of right now is a lot of different
highly editable templates, or procedurally generated stuff that we can customise, and choose how it is procedurally
generated. Like for instance I make a landscape with the sea on the west"; "the priority is modern and future cities, not
medieval towns. But those are a second priority"; "organised and simple UI, and it just expands if the user wants to go more
and more indepth"; "I am running out of usage … save periodically". And D387, D388: the user invents, the software
builds; templates only of common real kinds, as starting points; nothing made unasked.

## Build exactly this, in this order

1. **"From a template"** in the Town tool, beside Brush and Pen while no city is in hand: a short list, each a name and one
   plain line. **Click a place: a city of its usual size is proposed there; drag from the middle: as large as you
   drag** (its width is shown; a number field beside it).
   **Modern first**: *City round a centre* (towers, then blocks round courtyards, row houses, houses with gardens, an
   estate or two), *Port city* (its harbour part along the water, the centre behind it, main roads along the shore), *City on
   a grid*, *City of several centres* (one great one and four to six small ones, a mesh of motorways; from 25 km across),
   *City along a river*. **Then the old ones**: *Village*, *Port town*, *Hill town*.
2. **The proposal reads the land.** The outline keeps to land and to ground that a city can even (D8080); the
   harbour lies on the water nearest the place clicked; the centre on the most level ground near it; a river may run
   through; a hill town takes the height. Sizes and places vary by the roll, as real cities do: never a target of circles.
3. **It is a plan like any other**: named parts, their ways, main roads by a layout with its numbers, a centre, all as if
   painted by hand and all open to change, before and after Build. The streets show as a sketch; **nothing is built before
   the user says Build**. "Another one" gives another proposal; Esc takes it away. The proposal is one Undo, Build another.
4. **"Save this city as a template"**: the user's own, in the same list: its parts, ways, numbers and main roads, kept as
   they lie round its centre and towards the water, laid out again on other land and at another size.
5. **If time is left: from afar the parts of a city are told apart.** Today a great city is one even brown
   (`trials/T4/city-2-whole.jpg`). Each way its own quiet tone from afar (towers grey, courtyard blocks brown, row houses
   redder, gardens greener), as a real city shows from high up. New maps only: a kept map's look does not change. Two
   tries; keep it only if it is plainly better.

If time or usage runs short: 1 to 3 are the step.

## Not in this step

New ways of building; walls, gates, quays; works, airfields, rail yards; templates of made-up cities (the user makes
those: 4); changing how streets and houses are built.

## Another session works beside you

Step T5 (changing a built city) works on the same branch, nearly finished, and owns the town code (`flat-town*.ts`,
`flat-city-tool.ts`, `flat-town-tool.ts`, `FlatTown.tsx`). Put yours in files of your own (what lays a proposal out; its
panel as a component) and make in T5's files only what must be there; name those places in your entry. Shared files: the
least change. Both sessions append to `docs/streams/flat-city-decisions.md`: when a push is refused, fetch and merge,
keeping both sides (`git merge -m "[skip ci] …"`: a merge without it starts an hour of Windows builds). **Your decision
numbers: D8086 to D8090.** Your line on the area's page: a new bullet "**Templates of cities (T7)**" after "Towns track";
keep only that one true.

## Good enough when

- **A modern city 40 km across** from the first click to built, by a script of the user's actions in the test browser: how
  many actions (the aim: five), how long.
- *Port city* and *Port town* proposed on three different coasts each, one of them with the sea in the east, one on an
  island: the harbour at the water each time, no part in the sea. Three rolls of one template side by side: three cities.
- A proposal changed before Build (a part renamed, one taken away, one painted) and after it (one part another way): all
  else stays.
- A city of the user's own saved on one map and proposed on another with another coast and at half its size.
- What T2, T4 and T6 did still works: `kit/t2.mjs`, `kit/t6-hand.mjs`; kept maps and built cities the same.
- Type check, `npm test`, build, `e2e/city-maps.e2e.ts`, all on what is joined.
- **Pictures** at 1,916 × 1,118 under `trials/T7/` (JPEG, under 400 KB each): the list, each proposal, each modern one
  built, from afar and at one place close in. Not perfect is fine: list the faults you see instead of chasing them.

## Saving and ending

**The week's allowance is nearly used up: everything may stop at any moment.** Commit and push to `claude/flat-city`
after each working piece and at least every half hour (`[skip ci]` in every title), with your bullet saying what works,
what is half done and what comes next. At the end: decision entries (short), join as `docs/STREAMS.md` step 4 says (your
step alone, if T5 is still under way), and one message to the parent: what works, what does not, the pictures' paths, the
faults seen.
