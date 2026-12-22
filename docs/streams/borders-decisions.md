# Border shifts and transitions: decisions (D9000 to D9999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D9000. The rules: `docs/STREAMS.md`.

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
