# Border shifts and transitions (area 9)

Branch `claude/borders` · decisions in `docs/streams/borders-decisions.md`, D9000 to D9999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up. The branch starts from the joined copy at D660.
- 22 December 2026, **the overhaul of border transitions is planned (D9000), nothing is built**: the plan with its
  pictures is `docs/research/borders/PLAN.md`. **Waits for the user**: the go, and whether what was made before takes
  the new timing by itself. **Next**: step 0 (the yardstick) and step 1 (the planner's timing), one sub-session.
- 22 December 2026, **the user's go: "Start building"**. Steps 0 and 1 are being built in a sub-session ("Border
  shifts and transitions · steps 0 and 1"). **Still waits for the user**: whether films and changes made before take
  the new timing by themselves. Until they say: what is made from now on takes it, what was made before stays as it
  was, with a switch to turn it on (the safe side of "kept things never change by themselves").
- 22 December 2026, **steps 0 and 1 are built** (D9001, D9002): the yardstick (376 scenarios, 3 minutes) and the
  planner's timing. A change made now, and a film made now, arrive before the next one sets off; what was made
  before is drawn as it was, with a checkbox in the film's Transitions. **The user decided: "Only new work"** (settled;
  plan section 10). Nothing waits for the user. **Next**: step 2 of the plan; every step leaves old work exactly as
  it is (ask `inTurn` in `src/domain/border-moves.ts`). An older change's own switch: step 4's panel.
- 22 December 2026, **steps 0 and 1 checked by the parent session** on the joined result: type check, build, all
  1,684 tests; old work drawn by the software without the steps and with them is the same (the note "Old work,
  two builds" below). **Waits for the user**: the go for step 2. **First thing of step 2**: a kept test that holds
  old work to what it draws today (the yardstick keeps rule marks only).
- 22 December 2026, **the user's go for all the rest**: asked "Shall I start step 2: where a border move starts?",
  the user answered **"Yes, and also do all the other steps automatically"**. Steps 2 to 7 follow one another with
  no go asked between them ("The run through steps 2 to 7" in the notes below). **Nothing waits for the user.**
  **Now**: step 2, in the sub-session "Border shifts and transitions · step 2". One choice stays the user's and does
  not stop the work: the default for fast films (step 5, built both ways).
- 22 December 2026, **step 2 is built** (D9003): a move made now leaves from where its owner stands when it sets
  off (the border it holds, the front of a move it leans on, the nearest coast overseas; a counter-attack from where
  the advance stands). Rule 2 of the yardstick: 113 scenarios broken to 6; rule 6: 39 to 0; none worse. Old work is
  held by a kept test (`--old`). Pictures: `docs/research/borders/step2-*.png`. **Nothing waits for the user.**
  **Next**: step 3 (what happens when a later change takes some of a move's land; the 7 moves that "set off by
  themselves" should wait there; picture 5's jump).
- 22 December 2026, **step 2 checked by the parent session** on the joined result (`c08a2b93`): type check, build,
  all 1,789 tests, the yardstick (the recorded numbers; one mark of rule 7 wavers, 182 or 183), the kept test of
  old work. Seen in the pictures and passed on to step 3 as small leftovers: a landing across water takes a little
  round the corner, so its front is stepped or dented on plain shapes (`step2-1`, `step2-2`); the hairline and the
  kink of a counter-attack (`step2-4`). **Now**: step 3, in the sub-session "Border shifts and transitions · step 3".
- 22 December 2026, **step 3 is built** (D9004): two changes under way on the same land are drawn in layers, the
  later over the earlier as its own front passes, so nothing jumps and nothing turns back; a length set by hand is
  kept to its end; the next step of an advance waits for the slow one. A switch turns the keeping off for a change
  or the project (no interface yet: steps 4 and 6). Jumps: 40 scenarios to 9; turning back: 8 to 1. Old work and
  new work without overlaps are held by kept tests (`--old`, `--new`). Pictures: `docs/research/borders/step3-*.png`.
  **Nothing waits for the user. Next**: step 4.
- 22 December 2026, **step 3 checked by the parent session** on the joined result (`d9c88e83`): type check, build,
  all 1,884 tests, the yardstick (rule 1: 9, rule 2: 1, rule 3: 5, rule 4: 1, rules 5 and 6: 0, rule 7: 182; any
  rule: 185 of 385), `--old` and `--new`. All six picture sheets looked at: plainly better, the user's own example
  among them. **Now**: step 4, in the sub-session "Border shifts and transitions · step 4". **Left for step 7**
  (the last rough edges), gathered from D9003 and D9004: the stepped or dented front of a landing across water; the
  hairline and kink of a counter-attack; the slanted front of a step that waited (`step3-4`); the small notch
  (`step3-3`, 29 April); the two moves that still set off by themselves (lots 127, 295); a change recorded twice for
  one owner at one instant shown at once (lot 23); a fade beneath another move (lot 135); the small slivers where
  fronts meet.
- 22 December 2026, **step 4 is built** (D9005): in History a click on a border that moves, or that a change made
  on the day shown, opens a box at the pointer: Automatic · Later by · After · On a date · At once; the tick "A later
  change may not cut it short"; Play this move; the way to the change's panel. "Later by" is kept as said. The same
  choices in the change's panel and the recording bar; notes in place of glitches (panel, box, History health); the
  strip "Moving on <date>"; one arrival for several changes; an older change's switch "Moves the new way". The kept
  test: `e2e/border-moves-ui.e2e.ts`. Pictures: `docs/research/borders/step4-*.png`. **Nothing waits for the user.
  Next**: step 5. **Left open**, for step 6 or 7: the project's switch for the keeping has no interface yet (step 6);
  "Play this move" for a change with no length in the history (it should play as a film does: step 5's clock);
  border clicks on the globe and in the terrain view are not looked at.
- 22 December 2026, **step 4 checked by the parent session** on the joined result (`25f86e47`): type check, build,
  all 1,956 tests, the interface test (14 of 14), the yardstick (the recorded numbers), `--old`, `--new`. Looked at
  by the parent in the real window: the user's example with a move under way shows the same picture in the plain
  map, the terrain view and on the globe (one moment, one look; no test holds it). Clicks on a border in the terrain
  view and on the globe: still not looked at. **Now**: step 5, in the sub-session "Border shifts and transitions ·
  step 5". **Added to the list for step 7**: the line of words above a lit border can cover a country's name; border
  clicks in the terrain view and on the globe; a test that holds the three views to one picture.

- 22 December 2026, **step 5 is built** (D9006): a run of steps keeps one pace (no stop at each step); fast films
  both ways behind a setting in the film's Transitions ("Changes too quick to see": one steady flow at most 1.5 s
  behind the dates, the default, or each exactly on its date); History's Play moves plain changes on maps made from
  now on, and they finish by themselves when Play stops; "Play this move" plays any change. Stands still in a run:
  2.1 s to 0; fast film, moves never seen: 3 of 4 to 0. The kept measure: `e2e/border-pace.e2e.ts`. Moving
  pictures: `docs/research/borders/step5-*.gif`. **Waits for the user** (stops nothing): which way fast films go by
  default, seen in `step5-b`. **Next**: step 6 (the switches: Play for an older map, the project's keeping).
  **Left open**: in the flow labels and wars keep the film's date while borders run behind; globe and terrain view
  not looked at while playing; the play-rate chooser with Play's clock not tested.

- 22 December 2026, **step 5 mended** (D9007): as first joined, History's real Play button and Space moved
  nothing (Play's clock listened to the store's other play routine; the kept test called that routine). Now on
  History's own player: the button, Space, Esc, the end, the loop, the speed changed, a date by hand; the kept test
  presses the real button and key (27 steps). `step5-c` is made anew from the real window. **Found**: Play at ten
  years a second or faster draws half as many pictures a second as before, because most pictures now have a move
  and a moving picture takes 55 to 90 ms (19 at rest; the same before step 5): for step 7. On the globe in the
  test browser the map never follows the date at all, older maps too: not judged, not of this area's making as far
  as seen. **For step 6**: a flat map made from now on carries no marker (`domain/flat.ts` is another area's).

- 22 December 2026, **step 5 and its mend checked by the parent session** on the joined result (`b03915fc`): type
  check, build, all 2,059 tests, the interface test (27 of 27), the pace measure, the yardstick (the recorded
  numbers; one mark wavers), `--old`, `--new`, `--new --no-pace`. By the parent in the real window: the real Play
  button and Space move the borders (54 and 60 pictures with a border on its way; none before the mend).
  **Found by the parent.** (1) Films the software makes give their last change no time: the whole history in 10
  seconds 0.1 s, a film of several events none (it jumps on the last frame), a film of one event shows its change
  as done from the first frame: for step 6. (2) The globe draws the Earth's map only when it is opened and never
  follows the date, in the software before this area's work too (`storeWatch` in `ui/globe-state.ts` draws anew for
  an invented planet only): the globe area's; told to the user. **Now**: step 6, in the sub-session "Border shifts
  and transitions · step 6". **Waits for the user** (stops nothing): the default for fast films; the steady flow
  until then. **Added to the list for step 7, first**: what a picture with a move under way costs (55 to 90 ms
  against 19: Play at ten years a second draws half as many pictures); in a film "on the dates" the last of a run of
  quick steps takes its full 1.5 s, a crawl after a rush.

- 22 December 2026, **step 6 is built** (D9008, D9009): films made from now on move every change by themselves, stand a
  second before the first, give the last its whole time and rest a second on the finished map. Every part has a switch:
  a map's in the group "Border moves" (History's Properties, nothing chosen; the Map menu, Find), a film's in its
  Transitions and Timing. An older map is switched over as a whole with one button, one Undo. New flat and city maps
  move in Play too. In a fast film cities, people and names go with the borders. The kept measure:
  `e2e/border-films.e2e.ts`. Pictures: `docs/research/borders/step6-*`. **Waits for the user** (stops nothing): the
  default for fast films, as before. **Next**: step 7. **Left for step 7**, beside its list: a film of a great history
  plays in the preview at 16 pictures a second where it had 21 (test browser), because twice as many moves are under way
  at once (D9008, "What it costs"); with "arrives before the next" off, two steps by lot start a degree or two from
  their land (lots 64, 96); the separate window of "Border shifts", which nothing opens since its settings stand in
  the change's panel (D684 names it); in Play the borders still jump on the globe, which follows the date since D1012
  (the globe's area). **Left out on purpose**: star maps (their own routine), the example projects.

- 23 December 2026, **step 6 checked by the parent session** on the joined result (`ce070c9a`): type check, build, all
  2,199 tests, the interface test (40 of 40), the film and pace measures, the yardstick (no scenario breaks a rule it
  kept; any rule: 186 of 385, rule 7 wavers by one), `--old`, `--new`, `--new --no-pace`. Tried by hand besides: 16
  real countries with five events and the real "+ Whole history" (292 pictures, no jump), Play in History, an older
  example switched over with one button and back with one Undo. **Found there, and seen more than anything on step 7's
  list**: (1) the next step behind a longer move runs round it in hooks and leaves it as islands and specks
  (`step7-0-before-two.png`, `-bands.png`; whole real countries: one small fleck, `-real.png`); no rule of the
  yardstick asks for one line; (2) names stay on land already taken (`step7-0-before-names.png`). **Now**: step 7, in
  two sub-sessions one after the other: **7a the look**, then **7b speed and clicks**, with the last check of the
  whole ("Step 7's list" in the notes). **Nothing waits for the user** but the default for fast films, as before.

- 23 December 2026, **step 7a, the look, is built** (D9010 to D9013). Behind a longer move the next step holds one line,
  with no hooks and no islands (the yardstick's new rule 8: broken in 11 scenarios before, in none now; with "arrives
  before the next" off 19, now none). A country's name stands on the land it still has, or has by now (off its land in
  108 scenarios before, in none now). Generated border shifts move as one flowing front. The leftovers are mended.
  **Found on the way and mended**: a country annexed whole could not be clicked at its border, nor be switched over. Old
  work is drawn as before (`--old`); of the pin of new work only the 89 landings are kept anew. Pictures:
  `docs/research/borders/step7-1*` to `step7-4*` (`step7-1-two.gif` moves). **Waits for the user** (stops nothing): the
  default for fast films, as before. **Next**: 7b, speed and clicks. **Left on purpose**: what D9013 lists; evening out a
  run of steps drawn by hand on uneven land (D9012), which would change the look of step 5's runs.
- 23 December 2026, **step 7a checked by the parent session** on the joined result (`e3d20c37`): type check, build, all
  2,274 tests, the interface test (41 of 41), the film and pace measures, the yardstick (no scenario breaks a rule it
  kept; rule 8 in none), `--old`, `--new`, `--new --no-pace`, `--full`. The pictures looked at: the next step holds one
  line, names stay on their land, generated shifts flow. **Found by the parent with everyday stories of real countries,
  told with the real pointer** (`docs/research/borders/real-stories.e2e.ts`): Play stops on the last event's date, so a
  longer move recorded last is never seen (`step7b-before-last-event-play.png`, `-five-play.png`; films are right);
  another country taken on the same day waits for the longer one, five weeks past its own date
  (`step7b-before-same-day-film.png`); a wrong note; Enter on the number already shown chooses nothing. **Decided**: runs
  of steps drawn by hand flow like generated ones. **Now**: step 7b, the last, in the sub-session "Border shifts and
  transitions · step 7b": its list in the notes, those faults first. **Nothing waits for the user** but the default for
  fast films, as before.
- 23 December 2026, **step 7b, its first five points are built and joined** (D9014 to D9017): Play goes on until the last
  border has arrived; another country taken on the same day keeps its own date; notes speak for the place clicked; Enter
  chooses the number shown; a tick lets a change that waits go on its own date. Old work, and new work where nothing of
  this comes up, is drawn as before (nothing kept anew). Pictures: `docs/research/borders/step7b-before-*` and
  `-after-*`. **Now**: the rest of 7b's list, from clicks (6) on.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Border shifts and transitions."
- 22 December 2026: "How border transitions work right now is very clumsy and flimsy. It feels extremely manual and
  feels very bad automatically. Like when I try to turn on border transitions, they all don't even finish by the time
  the border transitions next. And sometimes the border transitions starts not even where the border first was. They
  all look very ugly, and improper. So you need to plan this great overhaul of the border transitions as border
  transitions are extremely important for it. You need to make plenty of ideas and plan how you will do this."
  - "The defaults should always work well. The defaults you give should never fail and should always appear smooth.
    Since it works from the start, it's easier for the user to actually build and customise ontop of that. So some
    systems need to be built to actually make border transitions always work."
  - "Border transitions should automatically be timed so they finish by the time the next border transition starts."
  - "It should be very easy and convenient to be able to label and tell the software how long one specific transition
    takes, like for example a country might be taking over another country, and there are 2 border transitions
    happening at the same time but one takes longer than the other, there should be an easy workflow that allows me to
    for example just click on the border that takes a bit longer, and then tell it how much longer it takes."
  - "And then this might be the hard part, but preventing that longer transition being overruled by a transition that
    actually comes sooner than when that initial transition was to be completed. These should also be toggleable just
    incase the user doens't want it."
  - "there may be over 100 scenarios where border transitions start to malfunction and glitch and cut over each other
    all over the place. But what we get as a default should be the one where it all seems to work automatically."
  - "So yeah plan this out, truly analyse and design and think about this as this is extremely important."
- 22 December 2026, on the plan (D9000): "Start building".
- 22 December 2026, asked "Should films and changes you already made take the new timing by themselves?": **"Only new
  work"**.
- 22 December 2026, after the report on steps 0 and 1, asked "Shall I start step 2: where a border move starts?":
  **"Yes, and also do all the other steps automatically"**.

## What is yours

`src/domain/border-shifts.ts`, `border-points.ts`, `spread.ts`, `reach.ts`; `src/ui/components/BorderShifts.tsx`,
`TransitionLook.tsx`, `ChangePanel.tsx`, `RecordLength.tsx`, `Reach.tsx`; `src/ui/record-length.ts`;
`src/render-engine/front-*.ts`; `test/border-shifts`, `front-*`, `spread`, `pincers`, `reach`,
`record-lengths`.

New files of the area are yours too: name them so that it shows.
Since the overhaul: `src/domain/border-moves.ts`, `border-arrival.ts`; `src/render-engine/front-moves.ts`,
`front-layers.ts`; `src/ui/border-move-ui.ts`; `src/ui/components/ArrivalChoice.tsx`, `BorderMoveBox.tsx`;
`src/ui/border-play.ts`; `src/domain/border-settings.ts`, `border-switches.ts`; `src/presentation/film-moves.ts`,
`film-standing.ts`; `src/ui/components/BorderMovesGroup.tsx`, `FilmMoves.tsx`; `test/border-moves`, `border-layers`,
`border-arrival`, `border-pace`, `border-films`, `border-switches`; `e2e/border-moves.e2e.ts`, `border-moves-ui.e2e.ts`,
`border-pace.e2e.ts`, `border-films.e2e.ts` (their kept marks: the `.score.json` files beside them).
Since step 7a: `src/render-engine/front-names.ts`, `src/ui/border-words.ts`; `test/border-line`, `border-names`,
`border-words`.

## Neighbours

- **Looks**: how a border looks is theirs; how it moves is yours.
- **The timeline and the story line**: a change belongs to an event; the events' pages are theirs, a change's own
  panel (`ChangePanel.tsx`) is yours.
- **Disasters** (area 12): a condition spreading (fire, fallout, floods; `fields-gl.ts`) is theirs; a front moving
  through land is yours.
- **The Earth**: fronts follow its ground (`front-terrain.ts` reads the heights).
- The frame that draws a moving border is in the shared `map-renderer.ts`; who holds what, when, in the shared
  `temporal-engine/engine.ts`: take the greatest care there, every map's history runs through it.

## Read first

D136, D137, D142 (transitions), D195 (generated border shifts), D86, D210, D222, D223.

## The area's checks

The tests above; `test/temporal-engine`, `engine-*` after any change to history.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- **The plan is `docs/research/borders/PLAN.md`**; its section 12 is written for the sessions that build. Build one
  step at a time, in its order; show before and after pictures at the end of each.
- **The pictures are made by `docs/research/borders/photos.e2e.ts`** (its head says how): small histories built with
  the app's own commands, each on its own land, drawn off screen by the app's renderer. Give every scene land of its
  own: all scenes share the dates, and a scene drawn over another's land shows the other's changes too.
- A drawn piece of land gives **all** parcels inside its outline to the owner, also those already that owner's
  (`paintInside`): an overlap ends the earlier move on them today (picture 5).
- Fills are drawn see-through: two layers of countries stacked mix their colours (the mock of picture 4 cuts the
  lower one out by hand).
- History's Play runs at 5 years of story a second on Earth maps (`playRate`; only the star maps' timeline offers a
  choice). Star maps have their own routine and a map-wide setting for how changes move (`star-borders/`, area 6).
- **The yardstick** (D9001): `node --disable-warning=ExperimentalWarning e2e/border-moves.e2e.ts` after a build, 3
  minutes; `--before` plays everything with the old timing, `--only=<part of a name>` one scenario, `--keep` keeps
  the score. Run it before and after every step. Dissolves are drawn by lot anew every run: a mark beside one wavers.
- **The timing is in `src/domain/border-moves.ts`** (D9002): who follows on from whom, a film's lengths, a stage's
  arrival. The engine's `followerOf` answers for any change; `planStages` sets the stages' ends. A stage in an event
  without an end still happens at once.
- **Step 1's pictures**: `docs/research/borders/photos-step1.e2e.ts` (before beside after in one run: a change or a
  film with `inTurn: false` beside one with `true`).
- **The run through steps 2 to 7** (the user, 22 December: "do all the other steps automatically"). The parent
  session starts each step in a new sub-session ("Border shifts and transitions · step N") when the one before has
  reported and been checked; one session works at a time. After each report the parent: fetches the branch; runs the
  type check, the build, the yardstick both ways and the whole suite; sees that old work is held (the kept test of
  step 2); looks at the step's pictures; sends them to the user with a short report (the result first, the
  yardstick's table, every fault); then starts the next step. A brief names the step and its part of the plan, "Only
  new work", what the step before left open, and asks for: the yardstick before and after, before and after
  pictures, the decision entry, this page brought up to date, the join, one short message to the parent. A question
  only the user can answer goes to the user without stopping what does not depend on it. Step 5's choice (fast
  films: moves on their dates, or a steady flow a little behind) is built both ways behind a switch; the user sees
  both and chooses.
- **Step 7's list** (the parent session, 23 December; what weighs most stands first). Everything only for new work.
  - **7a, the look: done** (D9010 to D9013; what was left, and why, is in D9013). On the globe looked at standing on
    dates only: in Play, where borders move there too since D1016, the test browser draws a picture in 3 to 4 seconds.
  - **7b, the last step, in this order** (what the user would meet first stands first):
    1. **Play goes on until the last border has arrived.** It ends on the last event's date (`historyYears` in
       `store.ts`, asked by `useHistoryPlayer` in `Timeline.tsx`; `storySpeed` there too, so the speed that fits the story
       leaves a longer move out): a conquest told to take two months longer, recorded last, is never seen; in the story
       `five` France stays half taken for good. Also the loop, and the years the timeline shows. Films do it right.
    2. **Another country taken on the same day keeps its own date.** Told that France takes two months longer, Italy
       (untouched: "Automatic, on its date") is held for five weeks in a film, and in Play for as long as France takes,
       while the map standing on a date shows it taken. The user: two moves at the same time, one takes longer. So a
       change of the same day on **another country's** land waits only as long as fits in its own time; else it sets off by
       itself: from its free border, else its coast, else the border it shares with the land under way. As D9010 has it
       stays: the same country's land (else islands), and a step of a **later** day (Germany a month after: the wait looks
       right, story `later`). Rule 8 must know that another country's land taken by itself is no island.
    3. **The note "Starts from the coast: no shared border"** stands under Spain taking France, and under Germany taking
       France: true of Corsica alone. It speaks for the place clicked, or for the most of the land, or not at all.
    4. **Enter on the number already shown** ("Later by 2 months", typed as 2 or left as it is) chooses nothing; only
       another number, the unit or the words do. The same in "After", the change's panel and the recording bar.
    5. **A way out of waiting**, if cheap: where the box says "Waits behind ..., so this one arrives later", a tick "On its
       own date instead" (off by itself). The user: "These should also be toggleable."
    6. **A click hits what is seen** (rule 7: 193 of 219 judged; lot 132 new with 7a): by whose land shows
       (`front-names.ts`' `sharesAt`, or the fronts as drawn), for choosing a country, its menu, boxes and strokes. Border
       clicks on the globe: none today (`users-words.e2e.ts`; in the terrain view they work).
    7. **Runs of steps drawn by hand flow** as generated ones do (D9012's `until`), new work only: now the front comes to
       rest at every step where the land is wide here and narrow there (`runs-by-hand.e2e.ts`: 0 to 1,637 points an eighth
       of a second). The dates stay exact. The pace measure's marks that change by it are kept anew by name.
    8. **What a picture with moves under way costs** (test browser, no graphics card): 62 ms with 360 moves at once, so 14
       pictures a second when the Mongol example plays at ten years a second; 16 in the preview of a film of a great
       history (21 before step 6); 60 with 16 real countries. 7a made a great history's first Play dearer: 73 moves at
       once 110 ms, then 72 to 78 (90 and 72 before), of it names 9 and 4, the moves that wait 4 to 5.
    9. A kept test that the plain map, the terrain view and the globe show the same moves at the same moments.
    10. Small limits: a date less than half a second of Play away; the play-rate chooser with Play's clock; the loop's
        turn; the window "Border shifts" that nothing opens; generated shifts for a country annexed whole.
    11. **The last check of the whole**: the pictures of step 0 beside today's, the yardstick of step 0 beside today's,
        and the user's own words tried with the real buttons on new maps of real countries (`real-stories.e2e.ts`,
        `users-words.e2e.ts`, and stories of your own: faults like 1 to 4 were found by such trials, not by the yardstick).
- **Old work, two builds** (22 December): the scenes of `photos.e2e.ts`, all made the old way (four stages of one
  event, a film animating every change fast and slow, lengths by hand cut into, the overlapping step, two changes on
  one day), were drawn by a scratch copy of `cd15c621` (everything of the other areas, none of this area's steps)
  and by the joined result. Every moving front is the same in every pixel. What differs is a line one pixel wide on
  a border at rest between two countries, a shade apart; it differs as much between two runs of the same build
  (probably the order the two are drawn in, which follows their ids: a guess). A test of old work to the pixel must
  leave that line out, or read owners at points as the yardstick does.
- **The kept test of old work** (D9003): `node --disable-warning=ExperimentalWarning e2e/border-moves.e2e.ts --old`
  after a build, 3 minutes; it fails when anything made before the overhaul is drawn otherwise. `--old --keep` keeps
  anew: only when old work is meant to change, which the user has ruled out.
- **Where a move starts is in `src/render-engine/front-moves.ts`** (D9003): the moves of a history (`Moves`), which
  moves share a front (`partyOf`), and the ways a front may leave, in order (`movesFront`). The renderer's
  `moveFront` draws new work with it; `lastMoveNotes` says after a picture which moves were shown 'at once' (never
  allowed) or 'held' (set off by themselves: step 3). A clock (`MoveClock`) answers how far a move is, on dates or on
  a film's frames. A field is kept by the history's revision, the move, its length and the clock.
- **Layers are in `src/render-engine/front-layers.ts`** (D9004): which moves are under way on a parcel, beneath the
  top one. The renderer's flag `layering` (off) draws as step 2 did. The engine tells the kept lengths
  (`handMoves`) and a parcel's later records (`laterOn`); `faceState` is as it was. The pin of new work:
  `e2e/border-moves.e2e.ts --new` (a scenario may differ only with one of the notes named in its head).
- **The switch "A length I set is never cut short"** (D9004): `TransitionSpec.keep` on a change, the map settings'
  `borderMoves.keepLengths` for the map, `keepsLength` decides. The engine reads it at compile, so flipping the map's
  switch makes the history compile anew (D9009).
- **Working with moves by hand is in `src/ui/border-move-ui.ts`** (D9005): `moveAt` finds the change whose border
  is under the pointer (the renderer's `lastMoves` for a front; the land's outline; with an event chosen the land),
  `setArrival`, `setKeep`, `setRoutine` write the change (pure rules: `domain/border-arrival.ts`), `notesOf` gives a
  change's notes. The engine tells a change's setting off, arrival and Automatic arrival (`arrivalOf`). MapView calls
  in with one line each; the box's state is the store's `borderMove`. The kept test: `e2e/border-moves-ui.e2e.ts`
  (after a build, two minutes; `--part=hand` makes step 4's pictures anew in `e2e/output/border-moves-ui-hand/`).
- **"Later by" (`later`) and "never" are read by the engine only**: a film timed "through their events" follows the
  engine's end for `later` as for any length by hand. A new kind of arrival goes into `border-arrival.ts` first.
- **Pace is in `src/domain/border-moves.ts`** (D9006): `nextStep` (a run), `pacedEase`, `lastStepSeconds`, the
  fast film's `flowLag`/`lagAt`. The renderer's `pacedStates` evens stages in History; `shotStates` a film's and
  Play's. The flag `pacing` (off) draws as step 4 did. A film's or Play's options may carry `earlier(seconds)`: the
  flow draws a layer's borders as of that earlier moment; `flowBehindAt` tells how far behind.
- **The pace measure** (D9006): `node --disable-warning=ExperimentalWarning e2e/border-pace.e2e.ts` after a build,
  2 minutes; it fails when a mark gets worse than `border-pace.score.json` (`--keep` keeps anew); `--pictures`
  makes the moving pictures and stills (needs ffmpeg) in `e2e/output/border-pace/`. The yardstick's `--no-pace`
  measures with pacing off.
- **History's Play** (D9006, D9007) is `src/ui/border-play.ts`: it follows `store.historyPlay` (History's own
  player in `Timeline.tsx`; not `timePlaying`, the star maps' routine, which it serves too) and gives the renderer
  a clock as a film's options, kept in stretches of one speed each (`playClock`); only on a map whose settings hold
  `borderMoves.play` (written when a map is made, or by the switch-over of an older one; `mapPlaysMoves`).
- **Step 5's pictures from the real window**: `docs/research/borders/photos-step5.e2e.ts` (the harness empties its
  output folder at every run: copy before the next).
- **Step 3's pictures**: `docs/research/borders/photos-step3.e2e.ts`.
- **Step 2's pictures**: `docs/research/borders/photos-step2.e2e.ts`; draw without the Earth's coast (no `basemap`
  in the render call), or land painted at sea is cut away.
- **A map's own word on its border moves** (D9009) is `borderMoves` in its settings: read with `borderMovesOf`
  (`domain/border-settings.ts`), written with `setBorderMoves` (`border-switches.ts`). `keepLengths` and `full` change
  what the history itself works out, so writing them makes it do so again (`movesWorkedOutAnew`, asked in
  `world-model/world.ts`). A new switch: a field there, a line in `BorderMovesGroup.tsx`, a step in the interface test.
- **"Arrives before the next" switched off** is `full` on a clock (`MoveClock.full`): `Layers.fullAt`
  (`front-layers.ts`) goes through the history's moves from the first and says when each sets off and arrives, waiting
  for the front it leans on. It must go on from picture to picture (one `Layers` kept for a clock): begun anew it takes
  a second or more with 1,500 changes.
- **A film is read through `filmNow`** (D9008; `presentation/film-moves.ts`; in the interface `filmOf` in
  `shot-actions.ts`), never straight from its settings, wherever a picture of it is drawn: how long it stands is worked
  out there. **What draws the map asks `timeAt`, what tells a date `dateAt`** (`sequence.ts`): while a film stands its
  moment is up to a second before its first date, which nobody should read as the day before. `movingFilm` makes a film
  move (every new maker of films calls it); `filmOver` and `filmBack` switch one made before over and back. The
  renderer's `movesAt` tells which changes are on their way in a picture without drawing it.
- **What stands on the land in a film** is drawn at `shownAt` (the borders' clock), not at the picture's date: a new
  kind of thing drawn on the land must be too, or it runs ahead of the borders in a fast film.
- **The film measure** (D9008): `node --disable-warning=ExperimentalWarning e2e/border-films.e2e.ts` after a build, half
  a minute; `--table` on an older build for the numbers before. **Step 6's pictures**:
  `docs/research/borders/photos-step6.e2e.ts` (its head says how; the moving ones need the frames of an older build).
- **The line that holds** (D9010): kind 'line' in `front-field.ts`; which longer moves a step waits for is `holding` in
  `front-moves.ts`, which of a day's moves goes first `ranksOf`. A place that waits has the move's own easing stretched
  (`fallsAt`), never a clock of its own. Any change here: the yardstick's rule 8 and the three cases day by day,
  `docs/research/borders/long-move.e2e.ts --case=bands|two|real` (`--moving=<dir>`: frames for a moving picture).
- **Names on the move** (D9011) are placed by `front-names.ts`, asked by the renderer's `layerLabels` only where land moves
  near a name; at rest `label-place.ts` places them as ever. They go by the land fallen, not by the clock, so a new clock
  must tell a move's length too (`MoveClock.lengthOf`), or names fall behind longer moves.
- **A change of land is `assign` or `annex`**: ask `givesLand` (`border-switches.ts`), never for `assign` alone. Four places
  did, and countries annexed whole were left out of all of them (D9013).
- **Step 7a's pictures**: `docs/research/borders/photos-step7.e2e.ts` (its head says how).
- **Everyday stories with real countries**: `docs/research/borders/real-stories.e2e.ts --story=same|later|five|last` (a
  minute; the four side by side): a border clicked, "Later by", Play with the real button, the film; two sheets, and when
  each country is shown taken beside when it was recorded. `users-words.e2e.ts`: the box, dates, Play, the same border in
  the terrain view and on the globe. `runs-by-hand.e2e.ts`: how evenly a run of hand-drawn steps flows.
- **Checks side by side** (D9015): `node e2e/border-all.mjs` runs every kept check of the area in parts, three at a time
  (25 minutes; `--only=yard,ui`, `--at=4`), and the timed one last and alone; logs in `e2e/output/border-all/`. By hand:
  the yardstick `--part=k/7`, its first part (the named scenarios) again in shares `--share=j/3`; the interface test
  `--part=hand|map|films`. `MAPMAKER_E2E_PORT_ADD=200` moves every port, so a snapshot can be tested beside the
  working folder.
- **Where Play ends** (D9014): `historyYears` (`store.ts`) by `bordersOver` (`presentation/film-moves.ts`); the player asks
  `arrivesAfter` and `playAtEnd` (`border-play.ts`) at its last date.
- **What waits for a longer move, and what does not** (D9015, D9017): `byLands`, `ownerBefore`, `oneLand` in
  `front-moves.ts`, `mayWait` in `front-layers.ts`; `alone` on a change's transition lets it go by itself.
- **A note's parts** (D9016): `faces` on the renderer's notes; `notesOf(s, id, picture, face)` in `border-move-ui.ts`
  says what is true of a part, or of more than half of the land.
- **The shared browser tests that make films** (22 December): `vertical-slice.e2e.ts` passes whole (25 steps, 3
  minutes). `workflows.e2e.ts` is behind the names and buttons of today: of its first 40 steps some twenty fail on the joined
  copy with this area's work or without it ("+ Character", a list's filter; one that fails trips later ones). A step of
  it alone: `MAPMAKER_E2E_FROM=<its name begins so>`, with `MAPMAKER_E2E_ALSO=<a|b>` for the few before it that it needs.
- "Until the next change recorded" (D86) is written into the change before at the moment of recording
  (`chainRecorded`), inside one event, whatever land the next change is on; it is not worked out again later.
