# Border shifts and transitions: decisions (D9000 to D9999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D9000. The rules: `docs/STREAMS.md`.

### D9001. The yardstick of border moves; today's score (22 December 2026)

**Why.** The plan's step 0 (D9000): before anything is mended, a measure that says for any version of the software
which of the seven rules a scenario breaks. Every later step is judged by it.

**What.** A kept test of the area, `e2e/border-moves.e2e.ts`, with its scenarios as plain data in
`e2e/border-moves.scenarios.ts`: 76 named ones (every fault of the plan's section 1, also those found by reading; the
user's own example; the cases of section 8 that today's software can express) and 300 drawn by lot from a fixed seed.
Each is built with the app's own commands on land and dates of its own, played standing on dates or as a film, and
drawn small and off screen by the app's renderer at some 120 moments. **The picture is the judge**: a point's owner
is read from its colour, and the rules are worked out from that (the head of the test says how each is measured).
It runs in 3 minutes (the named ones in one project, those by lot fifty to a project: one map with thousands of
parcels took 20 minutes). It fails when a scenario breaks a rule that the kept score (`e2e/border-moves.score.json`)
says it kept; `--keep` keeps a new score. One word added to a shared file: `timeAt` among the test hooks of `main.tsx`.

**Today's score** (`docs/research/borders/score-before.md`, the worst cases in `worst-before.png`): 301 of 376
scenarios break at least one rule.

| Rule | Broken in |
|---|---|
| 1 no jump | 138 |
| 2 starts at the border | 111 |
| 3 arrived before the next | 205 (161 of the 225 judged that have no length by hand) |
| 4 only forward | 53 |
| 5 at rest, the record | 2 (a film that ends inside its last change) |
| 6 one routine | 104 |
| 7 clicked is seen | 179 (of 201 judged) |

**Found by it, beyond the plan's list.**
- *The same frame differs by what was drawn before it* (rule 6): a front's shape is kept from the moment it was
  first drawn, when its neighbour was still moving; the same frame drawn afresh (jumping into a film, dragging
  backward) starts from the border instead. For steps 2 and 3 (a shape made once, from the map as it sets off).
- *A film frame exactly on a change's date shows that change finished*, the next frame shows it starting: the
  film's clock answers a hair below zero there (`screenSecondsSince`, to a ten-thousandth of a frame). Mended for
  films timed in turn in step 1 (D9002).
- A click during any advancing front answers by the older straight-line rule (rule 7): step 7.

**Not covered, said plainly.** The globe and the terrain view (the test draws the flat map off screen); History's
Play (it shows the working view's frames); the export's files (the film frames measured are drawn by the routine
the export uses); vector frames; a change round a pole; stop and go in a run of steps and steps too quick for the
eye (no rule of the seven: step 5). Rule 2 is not judged for a new country, for land given to nobody, for
expansions from a place, dissolves and fades.

**Also measured, for later.** A frame of the Whole-history film of the named scenarios' project (219 changes, 1,920
by 1,080, test browser without a graphics card): 39 ms on average, 101 ms at most.

### D9000. Border transitions: the overhaul planned, nothing built (22 December 2026)

**Why.** The user: transitions are "very clumsy and flimsy", "extremely manual"; turned on, "they all don't even finish
by the time the border transitions next", and one "starts not even where the border first was". They asked for a plan:
defaults that always work, moves timed by themselves to be done before the next, a length told by a click on the border,
and a longer move not overruled by a change that comes sooner; all of it to switch off.

**What was done.** Today's routine read through and photographed in the test browser on seven small histories. The plan
is `docs/research/borders/PLAN.md`, with six pictures and the script that makes them. No code changed; no checks run.

**Found, in pictures.**
- Every change is timed by itself: steps of one advance pile up, and in a fast film all move at once (pictures 1 to 3).
- A front starts at a corner when the land beside it is still being taken: it counts as its old owner's, so no shared
  border is found (1 to 3).
- At a parcel the latest change wins outright from its date: a later change makes land jump, and the earlier front is
  built again over what is left, so land already taken turns back (4, 5).
- A drawn piece gives all the land inside its outline, also what that owner is already taking: an overlap by drawing
  alone does the same (5).
- By reading, not photographed: one front for several gainers; corners overseas; stop and go in chains; a click
  hitting by an older rule than the picture; vector frames without moves.

**The plan in short.** One planner decides for each change when its move sets off, when it arrives and where it
starts, from the changes around it; every setting has an Automatic value. The picture is defined point by point (the
gainer of the latest change whose front has reached the place), changes that overlap are drawn as layers: nothing can
jump. Seven rules say what "working" means; a yardstick checks them on some 360 scenarios, today's software first.
Eight steps, each a sub-session ending in pictures; step 3 (layers, in the two shared core files) is the riskiest.

**Chosen, with the reason.**
- *A change's date stays the day its move begins*: kept projects stay where they are, and it is how the user counts.
- *A plain change's length is for showing (film seconds) and bends; a length set by hand or an event's stage is part
  of the history and is kept*: the first may be shortened to be done before the next, the second never.
- *A front sets off from the border as it stands when it sets off*, not from every border its owner comes to hold on
  the way: two fronts side by side stay two fronts.
- *Fast films (steps too quick to see): built both ways, chosen by the user's eye* in step 5.

**Not chosen.** The date as the day of arrival; a least time for every step with the map falling behind without
limit; History's clock from its timeline's zoom; today's jump as a choice; one front for all changes (plan, section 11).

**Checked, and not.** Today's faults are the software's own drawing. The two "planned" pictures are mocks (steps timed
by hand; two layers composed by hand). The rules are reasoned from the code, not built or tried beyond that.
**Waits for the user.** Whether what was made before takes the new timing by itself (recommended: yes); the go.
