# Border transitions, made anew (plan, 22 December 2026, D9000)

The user's words are on `docs/streams/borders.md`, "What the user asked for". This page is the plan for them: what was
found, the rules, the ideas, the steps, the notes for building. **All of it is built** (22 and 23 December, D9001 to
D9023): "today" below is the software before it. How it came out, step 0 beside now: `step7b-last-check.png` and D9023.

Pictures (the software's own drawing in the test browser; made again by `photos.e2e.ts` in this folder):

| Picture | Shows |
|---|---|
| `1-steps-today-and-planned.png` | four steps of one advance: today (they pile up, start from corners) beside the planned timing |
| `2-every-change-at-once.png` | today, "Animate every change" in a fast film: all four steps move at once |
| `3-next-starts-too-soon.png` | today, the same in a slow film: each step starts before the one before is done |
| `4-cut-into-today-and-planned.png` | a slow change cut into by a later one: today (land jumps, a front starts again) beside the plan |
| `5-overlapping-step-today.png` | today, the next step drawn overlapping the one before: land jumps, land already taken turns back |
| `6-design-click-the-border.png` | a drawing of the planned way of working: click the border that takes longer, say how much |

The planned halves of pictures 1 and 4 are mocks: today's drawing, timed or arranged by hand. Picture 6 is a drawing
over a frame of the software's. They show the aim, not a built thing.

Words used here: a **change** is land going to an owner from a date. Its **move** is the change shown under way: a
front going through its land, from the day it **sets off** to the day it **arrives**.

## 1. What was found

How it is today:

- A change moves only if it was recorded so (its own kind and length), or if a film says "Animate every change"
  (1.5 seconds each).
- **Every change is timed by itself.** Nothing looks at the changes around it. Two small exceptions: "until the next
  change recorded" (D86) is written down once at recording, inside one event, and counts any next change, also one
  somewhere else; a film shortens a move only when the very same parcels change hands again.
- **At a parcel the latest change wins outright from its date.** What an earlier, unfinished change had not reached
  there counts as taken at once.

Seen in pictures (the user's three complaints, and one more):

| Fault | Cause | Picture |
|---|---|---|
| Moves do not finish before the next one starts; in a fast film all move at once | each lasts until its event ends, or 1.5 s, whatever comes after | 1, 2, 3 |
| A front starts away from the border, at a corner | the land beside it is still being taken, so it counts as its old owner's: no shared border is found | 1, 2, 3 |
| Land jumps to an owner in a day; land already taken turns back | a later change on some of the land ends the earlier move there; the rest of its front is built again | 4, 5 |
| The same, from drawing alone | a drawn piece gives *all* the land inside its outline, also land that owner is already taking | 5 |

Found by reading, not yet photographed (the yardstick of step 0 will show them):

- a change by which several countries gain has one front, from the first one's border;
- land overseas: the front starts at a corner (picked among a few points); far pieces are reached by a front that
  "crosses" the gap at the land's pace;
- when a front cannot be worked out, a circle or a straight wipe is drawn in its place;
- every step eases in and out by itself, so a chain of steps goes stop and go;
- the last change of a film can be cut off by the film's end;
- what a click hits during a move is worked out by an older, straight-line rule: it can differ from the picture;
- a move drawn into an event without an end is dropped without a word; the change's panel gives such a change "a year";
- vector (SVG) frames show no moves at all.

## 2. What "working" means: seven rules

The picture obeys them always, whatever is recorded. A machine can check each one.

1. **No jump.** Land changes hands on the map only as a front passes it (or, in a fade, gradually).
2. **It starts where the border is.** A front sets off from a border its owner holds on the map as shown.
3. **Arrived before the next sets off.** A move has arrived when a move that follows on from it starts to move.
4. **Only forward.** A front never goes back, never starts again, never changes shape on the way.
5. **At rest, the record.** When nothing moves, the map is exactly what is recorded; a film ends on the finished map.
6. **One routine.** History, the film's preview, the export, the globe and the terrain view use the same one.
7. **What is clicked is what is seen.**

## 3. The idea

- **One planner.** Today each change decides alone. From now on one routine reads the changes around a change and
  decides when its move sets off, when it arrives and where it starts. The drawing only follows.
- **Everything has an Automatic value, and Automatic is the default.** What the user sets by hand is kept exactly.
- **The picture is defined point by point**: at a place, the owner shown is the gainer of the latest change whose
  front has reached it. Changes that overlap are drawn as layers, each with its own front. So nothing can jump,
  whatever the settings are (picture 4, right).
- **Proved on over a hundred scenarios** by machine, before and after every step (section 8).

## 4. Automatic timing

*B follows on from A* when B is later and (a) another owner's change takes some of the land A takes, or (b) B gives
the same owner land that touches A's: the next step of the same advance. A change elsewhere does not count.

1. **A move sets off on its change's date.** (The date keeps its meaning of today: the day it begins.)
2. **It arrives**, when the user set nothing:
   - a plain change: after a short time for showing, 1.5 seconds of film (as "Animate every change" today), and
     **never later than the day the next change that follows on from it sets off**;
   - a change in an event that lasts, recorded as moving through it: the event's stages share its time. Each lasts
     until the next step of its advance, the last until the event ends (today all last until the event ends:
     picture 1);
   - never later than the film's last frame.
3. **A run of steps keeps a steady pace**: no stop at every step, and the last step keeps the run's pace. (Since D9031:
   where the next step comes later than soon, a step goes slower to meet it only while its owner takes no other land in
   between; else history's order is turned round: Poland still stood when France had fallen. And the last step is no
   slower than the one before it, or than a change usually is.)
4. **Land an owner is already taking is not taken again.** A later change that gives it to the same owner (a piece
   drawn overlapping, picture 5) restarts nothing there.
5. **A length that is part of the history is kept exactly**: one set by hand, and a stage of a lasting event. Later
   changes do not cut it short. Then:
   - the next step of the same advance sets off from a border its owner holds for certain; where it can only go on
     from the slow move's land, it waits there until the slow front arrives;
   - another owner's change on some of its land is drawn over it as its own front passes (picture 4);
   - the recorded end is always reached. A note says which move holds another up.
6. **Lengths that are part of the history** show in History also while standing on a date or dragging through
   dates, as today. **Lengths for showing** (film seconds) show when playing: a film, or Play in History. Standing on
   a date, a plain change is finished from its date, as today.
7. **Fast films.** When steps come faster than the eye can follow (under about 0.3 s each), there are two honest
   pictures: exactly on the dates (a blink), or one steady flow that ends at most 1.5 s behind the dates. Both are
   built and shown side by side in step 5; the user's eye chooses the default. A switch stays.

No feature is lost: every kind of move, every look and every setting of today stays.

## 5. Where a front starts

1. **On the border with land its owner holds for certain when the move sets off** (no move still under way
   there): "where the border first was". Two moves side by side each keep their own front. Only a move with no such
   border leans on land its owner is still taking: it waits at that border until the front there arrives.
   **Land of its own that its owner still stands on** (an advance against it had not got there) is its from the
   first moment: a counter-attack sets off from where the advance stands, not from the far edge.
2. **Each gaining country has its own front** (three countries dividing a fourth: three fronts).
3. Pieces for the same owner on the same day that touch: **one front**.
4. **No shared border (overseas)**: from the stretch of coast nearest to the owner's land, not a corner. Far pieces
   (colonies, islands beyond a short gap) each start by themselves, at the same time.
5. A new country: from its middle or the place the user gives. Land given to nobody: from its edge inward (as today).
6. A place the user gives always wins.
7. **Never a wrong shape.** If no proper front can be made, the change is shown at once on its date and a note says
   so. The yardstick counts these: none is allowed in its scenarios.
8. **A front's shape is made once and kept for the whole move** (today it is made again when another change takes
   some of its land: the cause of land turning back).

## 6. Working with it

The drawing is picture 6.

- **Click the border that moves** (or, with an event chosen, the land of one of its changes: each has a faint
  outline, "on its way"). A small box opens at the pointer: *Arrives*: Automatic · Later by [2] [months] · After
  [3] [months] · On a date · At once. A tick: *A later change may not cut it short*. *Play this move*. *How it
  moves, where it starts…*
- **"Later by" is kept as said** (two months later than automatic), so it stays right when dates are moved.
- **A strip "Moving on this date"**: every border under way as a bar from setting off to arrival. Two that set off
  together stand under each other; drag the end of one.
- The change's panel and the recording bar offer the same settings, Automatic first.
- **Notes in place of glitches**: "held up two months by …, as you set it"; "starts from the coast: no shared
  border"; "shown at once: …". In the change's panel and in the list of conflicts the software has already.
- Several changes chosen: one length for all of them.

## 7. Switches

Everything can be turned off. The default is first.

| Switch | Where | Choices |
|---|---|---|
| Border changes | a film; History's Play | move (automatic) · only those recorded as moving · jump |
| Lengths | a film | a short time each (1.5 s) · through their events |
| Each arrives before the next sets off | the project | on · off (each takes its full time; the next waits at the border) |
| A length I set is never cut short | the project; each change | on · off (it is sped up to be done in time; still no jump) |
| Fast films | a film | settled in step 5 |
| The faint outline of land on its way | History | on · off |
| One change | its box, its panel | Automatic · by hand · at once (it never moves) |

## 8. The scenarios, and the yardstick

Where transitions can go wrong, by kind:

| Kind | Cases |
|---|---|
| Timing (14) | alone · two far apart · two closer than 1.5 s · a run of quick steps · same day same owner · same day two owners · two at once, one longer by hand · a later step of the same advance before a set arrival · the same from another side · three deep · the last of a run · a stage of a lasting event · an event without an end · a film that starts or ends inside a move |
| Land (13) | strips in a row · a fan · a pincer · a pocket that falls last · a near island · a far colony · several pieces · land with a hole · a sliver, a giant · across the date line · around a pole · drawn overlapping (same owner) · overlapped in part by another owner |
| Owners (10) | the same owner goes on · the loser takes it back · back and forth many times · a third takes from the gainer · three divide a fourth · a new country · a country ends · land to nobody · two swap · two become one |
| How it moves (6) | advancing front · expansion from a place · dissolve · fade · at once · two kinds overlapping |
| Clock and view (12) | standing on a date · dragging backward · Play in History · a steady film · a film that eases or holds · centuries a second · a day a second · jumping into the middle · export against preview · the globe · the terrain view · a click against the picture |
| Editing (6) | a change moved in time · a step put between two · a step deleted · the event's end changed · undo · the next step moved before a set arrival |

Timing × land × owners alone is 1,820 combinations. **The yardstick** (step 0) builds about 60 named ones (every
fault above among them) and some 300 more drawn by lot from a fixed seed, plays each on the planner and the fronts
without a screen, and checks rules 1 to 5 and 7 at many moments and places; rule 6 and the looks are checked in the
test browser on a sheet of small films. It is to run within `npm test`. **Today's software is scored first**; every
step must lower the count of broken rules and may break none that held.

## 9. The steps

Each is one sub-session, small enough to check, and ends with before and after pictures for the user.

| Step | What | What the user sees after it |
|---|---|---|
| 0 | The yardstick; today's score | a sheet: which scenarios fail today |
| 1 | The planner's timing (section 4, points 1 and 2) for films and for stages of an event | steps no longer pile up (pictures 1 to 3 mended) |
| 2 | Where fronts start (section 5) | fronts leave from the border, also overseas and with several gainers |
| 3 | No jumps: layers, shapes kept, land not taken twice, lengths by hand protected (section 4, points 4 and 5) | pictures 4 and 5 mended; the "hard part" |
| 4 | Working with it: the box at the border, "later by", the strip, notes (section 6) | picture 6, working |
| 5 | Steady pace through a run; fast films, both ways side by side (section 4, points 3 and 7) | the user chooses the default for fast films |
| 6 | The switches; the Whole-history film; what was made before (decided: only new work, section 10) | everything on or off as wanted |
| 7 | A click hits what is seen; names during a move; generated border shifts (D195) as one flowing front | the last rough edges |

Step 1 is the cheapest and mends what is seen most. **Step 3 is the riskiest**: it changes how the two shared core
files (who holds what, when; the frame that draws it) treat a parcel with two changes under way. It is pinned first:
a scene with no overlapping moves must be drawn to the pixel as before.

Later, with other areas: a move as a bar under its event (Timeline); the Looks page's "a border change alone,
played again and again" plays this planner's move (Looks); moves in vector frames (their owner); the same rules for
star maps, which have their own routine (Star maps).

## 10. For the user to decide

**Decided, 22 December 2026.** Asked "Should films and changes you already made take the new timing by themselves?",
the user answered: **"Only new work"**. What follows: a film or a change made before is drawn by the routine of
before, to the pixel, in this and in every later step (the old routine stays alive beside the new one; one question
in one place, `inTurn` in `src/domain/border-moves.ts`, says which a film or a change uses: whatever lacks the field
or the marker is old). What is made from now on takes the new routine: a new film, also in an old project, a
Whole-history film made from now on, a change recorded from now on. Each older film has a tick box in its
Transitions to switch it over by hand; for an older change recorded as moving the way to switch it over belongs to
step 4's panel. The question as it was put:

1. **What was made before.** Should changes and films already made take the new timing by themselves? Recommended:
   yes. No date and no owner ever changes, and a length set by hand stays exactly; only how the movement between
   them is shown changes. If no: they keep today's behaviour until switched over, a project at a time; the old
   routine then has to be kept alive beside the new one, which costs.

Taken as the user's wish from their own words, not asked again: in a new film border changes move by default
("what we get as a default should be the one where it all seems to work automatically"), with one switch to turn it
off; a change's date stays the day its move begins.

## 11. Ideas: kept, later, not chosen

**Kept** (the step in brackets): one planner (1) · Automatic for every setting (1, 4) · stages share a lasting
event's time (1) · fronts from the border as it stands when they set off (2) · a counter-attack from where the
advance stands (2) · a front for each gainer (2) · one front for touching pieces of a day (2) · the nearest coast,
far pieces by themselves (2) · never a wrong shape (2) · the picture point by point, in layers (3) · a front's shape kept for its move (3) · land not taken twice (3) ·
lengths by hand protected, the next step waits at the border (3) · click the border (4) · "later by" (4) · the strip
of moves (4) · the outline "on its way" (4) · play this move (4) · notes in place of glitches (4) · one length for
many changes (4) · steady pace (5) · a flow in fast films (5) · every part a switch (6) · click = seen (7) · the
yardstick (0).

**Later, if wanted**: in History, a plain change glides into place in a second when the date is stepped across it ·
bars on the timeline · "on this date the border is here": drag a front to set its pace · a front that keeps to
roads, rivers or passes (today it is slower over mountains and water, D142) · ready-made paces ("siege", "collapse")
beside the looks there are · the same planner for star maps.

**Not chosen**:

- *A change's date as the day its move arrives.* Every recorded date would show the record, but every kept
  project's moves would shift, and the user's own example ("two at the same time, one takes longer") counts from
  the start.
- *A least time for every step, the map falling behind without limit.* Twelve quick steps would end years late.
  The flow of point 7 is bounded: 1.5 s.
- *History's clock from how far its timeline is zoomed.* The map would change when the timeline is zoomed.
- *Today's jump as a choice.* It is a fault, not a look.
- *One front worked out for all changes at once.* Every edit would move every front.
- *A front that picks up every border its owner comes to hold while it moves.* Two fronts side by side would bend
  into each other; the border at the moment of setting off is the plainer rule (section 5, point 1).

## 12. Notes for building

For the sessions that build. Read D136, D137, D139, D140, D142, D145, D86 and D195 first.

- **The planner**: a new file of the area, pure (no screen), tested in Node: `src/domain/border-moves.ts`. In: the
  engine's changes of a layer, a **clock** (the axis the picture is played on: history days for standing on a date;
  screen seconds for a film, from `timeAt` and `screenSecondsSince`; seconds at the play rate for History's Play),
  the switches. Out, for a move: sets off, arrives, the kind of length (by hand, stage, showing), its seeds, what
  holds it up, its notes. When History's Play stops, moves for showing finish in their own time: no jump at the stop.
- **A move** is one gainer of one change, on the parcels whose owner it changes. Parcels already that owner's by
  the record just before are left out (section 4, point 4). Touching moves of a day and an owner are merged.
- **Seeds** (section 5, point 1): the stretches of a move's border beside land its owner holds by the record with
  no move under way there at that moment, at the time it sets off; if there are none, the stretches beside land
  that owner is taking, each point at the time that front arrives; and every place of its own land its owner is
  still shown on, at the time it sets off.
- **Local and lazy**: a move's plan needs its followers (`nextHandover` finds the same parcels changing again;
  beside it, the same owner's later changes on touching parcels) and the plans of the moves it leans on. A move
  depends only on moves before it in the record's order (`orderCmp`): no circles. Kept by the engine's revision and
  the clock.
- **Fronts** (`front-field.ts`, `front-source.ts`, the area's): seeds carry times (fast marching takes starting
  values); the field covers the move's whole land and is kept under the move's name, never under "what is still
  changing"; the pace is solved so the last point is reached on arrival (a few runs of a 160-cell grid, then kept).
- **The picture**: `ownerAt(place, moment)` is the gainer of the top move whose field has reached the place, else
  the owner under the oldest move under way. Fills: paint in order, each move's reached land clipped to its parcels
  (`reachedPath`, `drawTransition`). Lines: `strokeWhere(inside, outside)` made general: a parcel's edge is drawn
  where `ownerAt` differs on its two sides; a front where it is the top layer and the layer under it shows another
  owner. Almost always one move to a parcel: that path stays as fast as today.
- **The engine** (shared; greatest care): `faceState` gives only the latest change of a parcel. A read beside it
  gives all the changes under way there, oldest first; `faceState` stays as it is for every other caller.
  `valueAtPoint` follows `ownerAt` where a renderer is at hand (rule 7).
- **Films**: `shotStates` in the renderer makes "Animate every change" today (and `endingBy` shortens it); it
  becomes a caller of the planner with the film's clock.
- **What is recorded**: no transition = Automatic. `until`, `for` = by hand. `next` (D86) = a stage (decision 1,
  decided "only new work": an old one keeps its written date; one recorded from now on, marked `inTurn`, is timed in turn). New, each an optional field, the file's format unchanged: "later by"
  and "at once, never moves" (an old `instant` is not that: it means nothing was recorded).
- **Checks**: `test/border-moves.test.ts` (the rules of section 4 on small histories), `test/border-scenarios.test.ts`
  (the yardstick), the sheets of `photos.e2e.ts`; the area's tests on its page; `test/temporal-engine`, `engine-*`
  after step 3. Speed: no frame of the Mongols example's Whole-history film slower than today (measured in step 0).
- **Shared files** touched, as little as a step needs: `engine.ts` (3, 7), `map-renderer.ts` (1 to 3, 7),
  `sequence.ts` and `Presentation.tsx` (6), `MapView.tsx` (4), `store.ts` (4, 6), `commands.ts` (4). New lines beside
  the area's own.
