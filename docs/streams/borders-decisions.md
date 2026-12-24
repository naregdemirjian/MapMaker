# Border shifts and transitions: decisions (D9000 to D9999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D9000. The rules: `docs/STREAMS.md`.

### D9033. Names go with the borders as they are shown, also where events wait; no name leaps when Play stops (24 December 2026)

**Why.** Found by the parent session in its check of D9030.

1. A picture of a film or of Play failed where one change waited at its border before an earlier one had set off (two events with
   seconds of their own, then one told nothing).
2. Names went through a country's changes in the order recorded, while events that wait are shown in another: a name stood on land
   already lost, and leapt when the waiting event set off.
3. Old: in Play a name's place was looked for a twelfth as finely (D65, made for dragging along the timeline). In six real histories
   one name in eight stood more than 20 points off, and leapt when Play stopped.

**What.** `front-names.ts` takes a country's changes in the order they are shown to set off (`setsOff`, from the clock). One that waits
comes after what goes on meanwhile, also after others of its own date. In new work, Play and the preview of a film look for a name's
place as finely as at rest.

| | before | now |
|---|---|---|
| 60 histories by lot, films and Play, events with seconds of their own: failed | 22 of 120 | 0 |
| the same, lengths told in dates: failed | 1 of 120 | 0 |
| the same, events with seconds of their own: names that leapt over 200 points | 4 | 0 |
| A name when Play stops (a step of the interface test) | leapt 206 points | stands |

With nothing told every name stands where it stood. Names cost 0.9 ms a picture in Play (0.7).

**Left**: where two places are as good a name may slide quickly (156 points a picture at most); right under a slow front a name's middle
is a few points over the line for some pictures.

**Checked**: every kept check of the area, on D9031 and this together; by lot 480 films and playings, none fails.

**Held by** `border-names` (three stories, each failed before for a reason of its own), `border-waits` (three histories by lot) and a
step of `border-moves-ui`. **Shared file**: `map-renderer.ts` (`namesNow`, one line of `render`).

### D9032. The local service names its own address alone (24 December 2026)

**Why.** Found while checking D9031, not of this area: with two copies of the software from the command line, the second asked for an
address the first had, went to the next one, and named both, the first one's first (and opened the browser there). So one saw the
other's projects, and lost the service when the other was closed. (Two browser checks run side by side had ended together so.)

**What.** An address found taken is no longer named or opened (`src/server/main.ts`, shared, three lines). The Mac and Windows app has
a start of its own without this fault. **Held by** `server-port` (new; it fails on the software before).

### D9031. A step goes slower to meet the next one only while its country does nothing else (24 December 2026)

**Why.** Seen by the parent session in the war of 1939 to 1945 as a film made now: Poland (September 1939) was on its way for three
seconds, until the next step in the east (June 1941), so a strip of it still stood when France had fallen: history's order turned
round. And the last step of a run crept where the one before it was small or cut short (Georgia after little Armenia).

**What** (new work only, films and Play):

1. A step goes on until the next step of its advance sets off, as before, where that comes within 1.4 times a change's time (2.1 s).
   Where it comes later (to 2.5 times, as before), only while its country takes no other land in between, in the same event or another;
   else it takes a change's time and rests. The shifts generated for a change stay one advance.
2. The last step of a run takes no longer than the one before it did by the dates, or than a change does, whichever is more; 2.1 s at
   most where its country takes other land meanwhile.
3. Found on the way: as a fast film catches up with the dates after a rush, a step with little more time than the eye needs was shown
   for half of it, a flash. It catches up more slowly there now: no step that has 0.3 s by its dates is shown for less.

| Made now, nothing told: seconds on its way | before | now |
|---|---|---|
| The war: Poland (the west is half taken at 3.0 s; `step8-order.png`) | 1.1 to 4.1 | 1.1 to 2.6 |
| The same war recorded as one event | the same fault | as in several |
| Napoleon: Italy; Spain. The Ottomans: Greece; Egypt | 3.9; 2.2; 2.3; 2.9 | 1.5 each |
| The Soviet Union: Georgia; the Baltic states. Alexander: Egypt | 2.1; 0.5; 2.3 | 1.5 each |
| 240 histories by lot (11,973 changes): a slow step overtaken by a later one of its country | 103 | 52 |
| the same: shown for less than a quarter of a second | 47 | 0 |

The films are as long as before; nothing else sets off more than a fifth of a second away from where it did. The 52 left: the 2.1 s
allowed (2.3 in an even run), passed by a quick step that has to be there soon; and a rush, when the whole map goes slower (D9006).

**Looked at**: the everyday stories with the real buttons (of their films only Rome's changed: "Asia" 3.0 s, now 1.8); two fronts in
turn, three seconds apart: each step is over before the next but one sets off, where two half-done fronts crept side by side.

**Tried and not kept**: every step longer than a change's own time cut to it: two fronts in turn, two seconds apart, stopped for half a
second at every step (hence the 1.4; an even run goes on to 1.55, as months differ by a tenth). A step with little time given all of
it as the film catches up: the next lone change came half a second late.
**Left**: Napoleon's Poland is there in half a second: the last of a quick run, at the run's pace (D9006).

**Checked**: all the kept checks (the yard's marks as before; one scene of dissolving patches wavers by itself, with the software before
too). By lot: an event's own seconds never shown for less (0 of 882); 4,964 changes of speed and pauses of Play, none with a jump.
**Held by** `border-fronts` (new, 5 tests), `border-pace`. **Shared file**: `map-renderer.ts` (`shotStates`).

### D9030. An event's own seconds are shown whole, and a border told longer is never there sooner (24 December 2026)

**Why.** Three faults the parent session found in its check of step 8, all of times told by the user: events with seconds of their
own in a row were shortened (D9026's sharing); the same land changing hands again cut such an event off; and a border told to take
longer could be shown for less time than with nothing told, or be there before others that set off with it.

**What** (new work only, in films and in Play; lengths told in dates, and the map with "A length I set is never cut short" off, as before):

1. An event's own seconds are neither shared nor cut. Two things wait until it has arrived, whole, and then take their own seconds or
   their usual time: a later change of the land it is still taking (a third country's, the loser's, a country set free), and the next
   event with seconds of its own of the same taker beside it. What hangs on those waits in turn, nothing elsewhere. Any other next step
   waits at its border (D9010). What is told "on its own date" does not wait.
2. The film stands, and Play is on, until the last has arrived. The change's panel says for whom it waits, after Play too, with the way out.
3. A length told longer is never pressed below what its step takes with nothing told, nor below what those take that set off with it.
4. A row with an event's own seconds in it shares its time in two parts, before that event and from its arrival on.

| | before | now |
|---|---|---|
| Three events of 4 s, two months apart, in a film of 21 years (`step8-rows.png`) | all over in 2.5 s | 12 s, one after the other |
| An event of 5 s, its land set free 4 months later; 2.75 years later | 1.7 s; 3.7 s | 5 s, then the freeing |
| The same taken by a third country; taken back by the loser | 1.7 s; 0.9 s | 5 s |
| 60 histories by lot, films and Play: an event's own seconds shown for less | 106 of 882 | 0 |
| Told longer, shown for less than with nothing told | 31 of 357 | 1 |
| Told longer, there before one that set off with it | 108 of 768 | 8 |

The nine left: a film that ends before the told length does (one); a later change of the same land goes over it, told in dates, so as
before (seven); one told nothing waits in part behind another's front (one).

**Found on the way and mended**: another speed chosen, or a pause, made what waits jump, and could hurry told seconds or turn a border
back; on the globe it went on from the wrong place; while events were still on their way after the last date, Play's button began the
history anew; as a quick run of steps began, another change of those days could be there for one picture before it set off (old).

**Tried and not kept**: the wait counted into a step's least length (it came on top once more: ten told steps ended ten seconds later).

**Left**: a film made too short by hand for its events' own seconds presses them together evenly; so does a row of more than eight
minutes of them. With "Arrives before the next" switched off, land that changes hands again does not wait, as before. With 720 changes,
20 of them such events, a film is found in 1.1 s (0.8), a picture's borders in 10 ms (7); with none as before.

**Checked** on the joined result: every kept check of the area, all 2,433 tests; the yardstick (421 scenes, 13 break a rule, the same as
before; one older scene's film is two seconds longer: it ended before its last step had come). 1,020 histories by lot with 17,600 changes
of speed and pauses, what is left: one jump, where Play was paused twice on one date with no picture between, which nobody can do by
hand; four smaller than two pictures' way; three pauses on a change's very date, from which it sets off again (by design).

**Held by** `border-waits` (new, 13 tests), `border-speed`, three new scenes, a step of the interface test. **Shared files**:
`map-renderer.ts` (`shotStates`), `film-moves.ts`, `Timeline.tsx`, `Properties.tsx` (a tooltip), `engine.ts` (`untoldEnd`).

### D9029. Glows, raised edges and slabs on the move cost about what they did before D9027, or less (23 December 2026)

**Why.** Since D9027 inner glows and raised edges cost about twice as much in Play while borders move. Found on the way, and
not said there: 3D slabs too, which were dear already.

**What.** The blur is not what costs (15 to 20 ms a picture). Every glow and slab of every country was painted on one spare canvas
as large as the picture, and the browser copies such a canvas whole each time it is used again before the picture is painted
(some 3 ms, 20 to 40 times a picture). While land is on the move each is now painted on a canvas no larger than the part of the
country that is drawn again, and a country outside that part is not painted at all (`apart` in `map-renderer.ts`). The drawing
itself is the same.

**Measured** (the pictures of Play in which borders move, 1,916 by 1,118, ms, the middle one; the test computer has no graphics
card):

| | inner glow | raised edges | 3D slabs | inner shadow | flags | plain |
|---|---|---|---|---|---|---|
| before step 8 | 81 | 122 | 319 | 83 | 164 | 50 |
| D9027 | 154 | 201 | 516 | 149 | 173 | 49 |
| now | 98 | 88 | 254 | 93 | 166 | 49 |

Compared with the software before, the lots of the names made alike. On the move, eight pictures of each look point by point: at
most 1,240 of 2.1 million points differ (slabs; raised edges 301, glows 85), none by more than 2 steps of 255. At rest, and in
work made the old way on the move, in Play and as a film is made: every picture the same to the pixel.

**Not taken**: the walls of a slab swept by doubling (each step lays twice as many copies), 163 ms, but it draws their edges
otherwise. A blur at half the size: there is little to win.

### D9028. The last look of step 8; an event's own time on the screen is kept too (23 December 2026)

**Why.** Step 8, part C: the everyday stories told again with the real buttons, and four that nobody had told yet, chosen where
the default is most likely to fail.

**Found and mended: an event told to take its own time on the screen** (D92: "In presentations", in its panel) **lost it to the
steps of other events** (left over by D9026). Told anything from half a second to 8, it was shown for 0.75 s when its taker
took the next land a month or half a year later, and for 2.7 of 8 s when a step came just before it. Now it is shown for what was
told, in films and in Play: it is kept as a told length is, what follows on waits at its border and goes straight on from there,
and two such events close together share their time (D9026). Nothing elsewhere is held up by it. The steps of one event still go
as a run, each until the next; where "A length I set is never cut short" is off, it is cut as before. New work only; films "as
recorded" and films timed by the length of history are as they were.

**The new stories** (`last-check.e2e.ts`; real buttons, every picture of Play asked at 3,036 places, their films looked at):

| Story | Seen |
|---|---|
| Poland moved west on one day, all with flags: three countries take its east, it takes the east of Germany | nothing jumps or turns back, on the map, in the terrain view and on the globe |
| Poland divided by three with the Split tool, one told two months longer; Denmark taken three weeks later | the longer one keeps its time, Denmark does not wait for it |
| Rome in four centuries: 14 events, much of it overseas, France told seven years longer | smooth; landings from the nearest coast |
| The west taken in an event of six seconds of its own, Spain and Portugal soon after | 6.00 s for all five countries; before the mend France had 2.13 |

They found the two faults of part B's drawing too (the dark line across gliding flags, the gold specks: D9027).

**Told again, as they were**: the stories of `real-stories`, `last-check` (four of them with flags as well), `users-words`,
`runs-by-hand` and `long-move`; and, not looked at before, looks on their way on flat maps: right.

**Left, and why**: in the notes of `borders.md` ("What is left"); new there: what inner glows, raised edges and a map full of
flags cost in Play, and the straight step where two moves of unlike length meet. None is in the way of the defaults.

**Checks.** The yardstick: 418 scenes, 13 break a rule, each by little, as before (rules 1 to 8: 8, 1, 3, 1, 0, 0, 0, 0); none of the
kept marks differs. `--full`: 13 as well (its marks are kept now for part A's scenes too). Old work and new work are drawn as kept
(`--old`, `--new`, `--new --no-pace`). Type check, build, all 2,405 tests, the interface test, the three views, films, looks, pace.

**Held by** `border-told` and four scenes of the yardstick (418 now; the software before breaks its third rule in all four).
**Shared files**: `map-renderer.ts` (`shotStates`), `engine.ts` (`timeKept`), `film-moves.ts`. **Pictures**: `step8-flags.gif` (before
beside now, moving), `step8-stories.png` (the four new stories).

### D9027. Land on its way wears its new owner's whole look (23 December 2026)

**Why.** Step 8, part B, an old fault. With flags as fills the front was a thin line only: the land behind it kept its old
flag until the move was over, then all flipped at once; gradients, textures, patterns, stripes, shadows and glows the same.
A picture was placed by the land held before the move, and a country's effects were painted on the land it held.

**What.** New work only, and only where someone who gains or loses land wears more than a plain colour: plain colours never
come there.
- **The land a front has reached wears the whole look of its new owner at once**, and what lay there is gone, beneath
  see-through fills too; no seam to the owner's own land.
- **Flags, pictures and gradients glide** from where they lie before the move to where they lie after it, by how far each
  move is: they grow and shrink with the land, and nothing jumps when moves begin, end or overlap. A country taken whole
  keeps its flag still; one that held nothing has its flag in its place from the first.
- **Shadows, glows, lines, raised edges and slabs go by the land as it stands** in each picture.
- **A soft front no longer begins with its whole soft edge there at once** (found on the way; with plain colours too): it
  grows in as the front sets off.
- **Two old faults found on the way, mended in all work.** A date stepped to: a country with a gradient that had gained land
  showed a box of another shade round it, and glows ended there (only the land gained was drawn anew; now as much as the
  looks reach). Along the coast: the narrow strip between a country's shape and the finer coastline took its flag's colours
  from the wrong place, gold specks along Germany's black coast.

**Measured** (`looks-on-the-way.e2e.ts`: Germany takes Poland, Denmark, then the west; the worst jump, a picture's change
beside that of the pictures round it; the mark: under 3):

| | flags | gradient | texture | stripes | pattern | inner glow | plain |
|---|---|---|---|---|---|---|---|
| before | 23.5 | 38.2 | 19.5 | 8.4 | 5.0 | 3.0 | 1.8 |
| now | 1.5 | 1.8 | 1.9 | 1.9 | 1.8 | 1.6 | 1.7 |

What a picture costs at 1,916 by 1,118 (the middle one of 61, ms; as a film is made / in Play): plain 285/47, now 281/46; flags
361/181, now 363/184; on many islands 482/244, now 472/253; gradient 279/52, now 286/74; shadow 502/111, now 510/140;
inner glow 326/88, now 402/170; raised edges 397/127, now 513/250 (the test computer has no graphics card; it is the blur
along the edge, on twice as much land as before).

**Tried and not kept.** Land taken off again within its own shape: a cut on these canvases is not softened, so the faint
points of its edge stayed, a thin line round land long lost. The parts of one change followed each by itself: France's flag
slid half way to Corsica while France was taken; moves in step now count as one. A gliding flag carried on past its edge,
mirrored, edge to edge: a dark line across Poland's white; each copy now keeps to its own points.

**Left.** With plain colours the same faint line, a point wide, stays round land let go to nobody until the move is over (an
old one; plain colours are drawn as before, to the pixel). An old-style shadow of a country set higher than its taker is
missing on the land just taken. Pictures as SVG show no moves, as before.

**Held by** `e2e/border-looks.e2e.ts` (nine small worlds in 21 looks: no jump, nobody's land in another's look, pictures kept
from one to the next, and a date stepped to, the same as drawn from nothing) and `test/front-looks`; `--old`, `--new`, `--new --no-pace`, `--full`
and the yardstick are as before. **Shared file.** `map-renderer.ts` (`paintOwner`, `takeOver`, `standing`, `underWay`,
`changesSince`, `mediaPattern`); the rest is in the new `src/render-engine/front-looks.ts`. **Pictures**: `step8-before-looks.png`, `step8-after-looks.png`.

### D9026. A length told by hand is kept in every film and at every speed of Play (23 December 2026)

**Why.** Step 8, part A, the user's "hard part": told "Later by", a country was shown for less time than with nothing told
when the same taker also took land beside it shortly before or after. A film gave each step of a run only the time until
the next one; and the one clock of a fast film, held still by a crowd elsewhere, hurried every move after it.

**What.** New work only; films and Play alike, by the seconds of the screen (`front-flow.ts`).
- **A told length lasts what was told, at the film's pace, and half a change's time more**, never less than a change with
  nothing told. The step after it no longer cuts it, nor does the run it stands in pace it.
- **Every move goes evenly from when its own date is shown**: what happens elsewhere no longer holds or hurries it.
- **Where the next step already waits at its far border, the front goes straight on**, without braking.
- **Told lengths that follow each other closely share**: where the last would come later than a change's time, each is
  shown for the same part of its length, never less than by the dates.
- An old fault of fast films (D9006): a crowd in the last pictures took the steady flow from every crowd before it.
- After a rush of quick steps the last one goes on at their pace on the screen (in the war of `border-films`: 0.46 s; the old
  clock hurried it, 0.71 s), and a town founded there stands 0.21 s on land not yet taken (0.33).

**Measured** (`told-longer.e2e.ts`: eight changes of one day, told nothing to four years later; alone, with a step a year
before, a month after, both; films to 1946, 1960 and 2010: 96 changes):

| | before | now |
|---|---|---|
| Shown for less than with nothing told | 50 | 0 |
| Under way for less than one told less that set off with it | 39 | 0 |
| The film to 1960, a step a month after: told nothing, 1 month, 1, 2, 4 years later (s) | 1.54, 0.79, 1.00, 1.25, 1.96 | 1.54, 1.58, 1.79, 2.04, 2.50 |

All eight set off in one picture. **Play** at 1, 2 and 5 years a second, 96 more: none under by the clock; by the pictures
(0.1 s each here) 3 were 0.1 s under.

**Tried and not kept.** The first told lengths of a crowded row whole and the rest dropped (they rushed past in a tenth of
a second); a gentle stop at every border of a row (stop and go, and a front that leans a little more at each).

**Left.** An event's own time on the screen (D92) can still be cut by the step after it. Films "as recorded" are as they
were. By the dates, a row of told lengths still brakes at each border.

**Held by** ten new scenes of the yardstick, for films and Play (414 now; none of the 404 marks differs), and `border-told`.
`--old`, `--new`, `--new --no-pace` and `--full` pass. A scene with patches drawn by lot is measured six times more before it
counts as broken: one failed 1 time in 6 with any software. **Shared files.** `map-renderer.ts` (`shotStates`, `moveField`),
`border-moves.ts`, `border-play.ts`. **Pictures**: `step8-before-told.png`, `step8-after-told.png`.

### D9025. A border that opens bit by bit is worked out three times as fast (23 December 2026)

Made after the last check of step 7b; checked by the parent session and joined with the notes for step 8.

**Why.** D9024 made the first picture of some days 90 ms dearer. A front that starts at different moments along its border has
its pace found by halving: about fifteen times the whole front worked out.

**What.** The fronts already worked out say where to look next (`seededField` in `front-field.ts`): four to six do, and the
pace is the same to the bit, so nothing is drawn otherwise.

**Measured.** 5,300 fronts by lot, worked out both ways (borders late all alike, from one end to the other, up and down,
never in time; land held, islands, mountains): every one the same to the bit; 24 ms to 7. The longest picture in the app
where a longer move lies beside a country taken on the same day (ms, no graphics card, one run each):

| | before D9024 | D9024 | now |
|---|---|---|---|
| the first time, at a week / a month a second | 206 / 109 | 284 / 229 | 206 / 150 |
| played on after a pause | 47 / 30 | 209 / 132 | 99 / 85 |

The Mongols' Play is no dearer. The yardstick (the same table), `--old`, `--new`, `--new --no-pace` and the pace measure run
on it by the parent: all pass; `--full` was not run again. Test: `front-field` (the last place at 1).

### D9024. Pausing Play changes no border (23 December 2026)

**Why.** The parent session told more tales with the real buttons and found two faults: a country set free began at the coast
facing its own island (mended in D9023), and pausing Play made a border jump, where a longer move lies beside another
country taken on the same day. In Play the quick country is itself on its way for a second and a half, so the longer move
came from the old border alone; standing on the date the quick one is held at once, and the longer comes from it too.

**What.** New work only.
- **Paused, the map stays as Play left it**, on the globe too: what goes by the seconds finishes, then the picture rests
  until the date or the history is changed; played on, it goes on from there (`border-play.ts`).
- **A longer move also comes from land taken at once beside it on the same day, from when that front has been there**
  (`front-moves.ts`): Play, films and the date stood on show one front. Not where one of the day waits for this move; so
  that none waits for itself, who waits for whom is asked first without this rule.
- **A length too short to be seen at Play's speed** (six weeks at a month a second) stood still half a second after the
  pause and jumped six seconds later. It rests where the date has it.

**Measured** with the real button: places that turn after the pause / that differ when the date is then set by hand:

| | before | now |
|---|---|---|
| The kept story, a week a second, 14 March, 28 March, 14 April (of 1,440 places) | 60, 149, 101 / 0 | 0, 0, 0 / 12, 17, 6 |
| Spain takes France and Italy, France two months longer, 1 April (of 18,700) | 228 / 0 | 0 / 6 |
| Germany takes four in the west, France six weeks longer, 25 May (of 18,700) | 103 / 0 | 0 / 36 |

The differences lie right at the front. 150 pauses of 0.1 to 3 s at three speeds: nothing jumps at playing on. 140 wars by
lot, their fronts worked out in four orders: always the same pictures.

**Tried and not kept.** The new border as part of the one line that holds (D9010): at a month a second it held the front back
beside it (68 of 3,150 places other than on the date; now 16).

**Left.** Where land of the same country waits behind a longer move (D9010), Play shows it waiting and the date stood on has
it taken, as recorded; paused it stays as Play shows it (a picture saved then shows the date). **For the general interface**:
the countries list counts land taken at once as leaving evenly until the event's longest border arrives (`land-ledger.ts`: a
change ends with the event's last one); in the kept story Right, taken on 1 March, still has 860,000 km² on 28 March.
**Cost**: the first picture of such a day, the first time it is played, some 90 ms longer (172 to 237 ms, no graphics card).

**Held by** `border-views` (the real button, on the three views) and `border-speed`; both fail on the code before. A new scene
of the yardstick asks its eight rules of the second border (it breaks none, nor did it before: it does not catch this
fault). No mark was kept anew. **Shared files.** `map-renderer.ts` (`moveField`), `globe-map.ts` (the globe's; one line).
**Picture**: `step7b-paused.png`.

### D9023. The last check of the whole; a country set free starts from its middle (23 December 2026)

**Why.** Step 7b's last point: step 0 beside today, and everyday stories of real countries told with the real windows and
buttons, since the faults of D9014 to D9017 were found that way.

**Found and mended.** A country set free with an island of its own (France with Corsica) started at the coast nearest to
that island, in its far corner: the island, given to it that very day, counted as land to come from. Now the largest
piece of what a country without land is given on a day starts from its middle, the others from their coast nearest to it.
New work only; a kept test; two new scenarios; rule 2 no longer asks such a country for a border.

**The stories** (`docs/research/borders/last-check.e2e.ts`; every picture of Play asked at 3,036 places):

| Story | Seen |
|---|---|
| Germany annexes Poland, with border shifts by the week | at most 17 places in one picture at a month a second, 3 at the speed offered; one Undo takes all 53 steps back |
| A war: 17 countries taken in five campaigns, set free in four; France told 42 days longer | at most 55 places in one picture; nothing turns back |
| The east of France taken, most of it won back a month later | smooth, also where the first is still on its way |
| Four countries on one day, France three months longer, Play pressed at once | the others in their own time; Play goes on until France arrives |
| Germany split in two and united again; two countries joined, and set apart | each new country from its middle; nothing turns back |

The user's own words (`users-words.e2e.ts`) and the stories of D9015 were told again with the final software: as there, and
the border answers in the terrain view and on the globe too.

**Step 0 beside today**: the same 376 scenes (76 by hand, 300 by lot), scenes that break a rule, of those it is asked of:

| Rule | Step 0 | Today |
|---|---|---|
| 1 no jump | 137 of 367 | 8 of 358 |
| 2 starts at the border | 113 of 323 | 1 of 326 |
| 3 arrived before the next | 182 of 271 | 3 of 276 |
| 4 only forward | 52 of 367 | 1 of 358 |
| 5 at rest, the record | 2 of 376 | 0 of 376 |
| 6 one routine | 104 of 376 | 0 of 376 |
| 7 clicked is what is seen | 178 of 201 | 0 of 376 |
| 8 one line, no islands (asked since step 7; the old way) | 85 of 248 | 0 of 248 |
| **any of them** | **299 of 376** | **13 of 376** |

Played the old way and asked by today's yardstick (some rules are asked more strictly now), 275 of the 376 break a rule.
The 27 scenes added since keep every rule. The 13: rule 1's eight are slivers (0.4 to 0.8 square degrees where two fronts
meet, or land given to nobody); rule 2's one starts 0.7° from its land; rule 3's three have lengths set by hand, which
are kept; rule 4's one is a fade beneath another move.

**Old work** is drawn as at step 0: step 0's own pictures, made again, have every front the same to the pixel (`--old` too).

**Left.** On a date where something changes, Play begins with the map as it was before that date, though the map standing on
it shows the change begun: by design, so that the change is seen to move.

**Pictures**: `step7b-last-check.png` (step 0's scenes, then and now), `step7b-country-set-free.png`.

### D9022. The small limits (23 December 2026)

**Why.** Step 7b's list, point 10.

**What.**
- **Another speed chosen while History plays, or a pause.** What was under way jumped, by up to a whole step, or turned
  back: its whole way was reckoned anew at the new speed. Now it goes on from where it is, at the pace it set off with
  (faster only where the next one comes sooner now); what sets off after a pause starts from its beginning; what waits
  behind a longer move goes on by its own count (`playedThrough` in `domain/border-moves.ts`).
- **A date chosen by hand less than half a second of Play away** was taken for Play going on. The player tells its own
  dates now; any other is a date by hand, shown as recorded. So also at a loop's turn.
- **Border shifts for a country annexed whole** ("+ Annexation"), as for drawn land; taken away, all is as it was.
- **The window "Border shifts"**, which nothing opened, is taken out; the same settings stand in the change's panel.

**Measured** (histories by lot, Play driven picture by picture; places where land jumped / turned back):

| | before (40 histories, some 390 speeds and pauses) | now (120 histories, three times as many) |
|---|---|---|
| plain changes | 92 / 46 | 0 / 0 |
| lengths of their own | 130 / 75 | in 2 histories |
| every change its full time | 9 / 4 | 0 / 0 |

In the app, a step waiting behind a longer one, most points changing in one picture: paused and played on 248, now 40; sped
up 111, now 74; nothing turns back.

**Tried and not kept.** Keeping the share of the way a move had made: what waits behind a longer move went back.

**Left.** Those two: Play stopped where the picture falls back on the record (lot 39), and two steps behind a much longer
one at a week a second (lot 95). Rare.

**Shared files.** `map-renderer.ts` (`shotStates`), `domain/commands.ts` (`generateBorderShifts`), `store.ts` and `App.tsx`
(the window). Tests: `border-speed`, `border-shifts`.

### D9021. A picture with moves under way costs less (23 December 2026)

**Why.** Step 7b's list, point 8: Play at ten years a second draws fewer pictures the more borders move. Two tries.

**What**, where the picture stays the same:
- What only the coast calls for (territories cut at it, its line over them) is drawn only where a coastline lies in what is
  being drawn (`blocks.ts` knows in squares of 32). Mostly a front moves inland.
- Eight helper sheets instead of a few: one used again while the picture still holds it was copied whole.

**Measured** (60 pictures of the Mongols' Play at ten years a second from 1206, 1,250 x 822, no graphics card, alone; ms):

| | a picture | with 40 moves or more | the longest |
|---|---|---|---|
| before | 46.9 | 73.6 | 98.6 |
| the sheets | 41.8 | 62.7 | 85.7 |
| the coast | 42.3 | 67.3 | 83.8 |
| both | 39.8 | 67.7 | 90.2 |

The same picture: 40 pictures in four views, at most 5 points in one a shade apart.

**Left.** The first time a front is seen it is worked out: 66 to 80 ms a picture then, the longest 230 to 350. After that the
dear ones are the borders' clips (15 ms), names (12) and the fills that change (5).

**Shared files.** `map-renderer.ts`, `blocks.ts`. Test: `block-near`.

### D9020. Runs of steps drawn by hand flow (23 December 2026)

**Why.** Step 7b's list, point 7 (the parent's decision): in a run of steps drawn by hand the front came to rest at every step
where the land is wide here and narrow there.

**What.** Where a step sets off from a border and flows into the next, or comes out of one, its front goes from its border to
the next in the whole of its time at every place, as generated shifts do (D9012), **if the land then falls more evenly**.
Both ways are tried on a small grid, the same for every size it is drawn at, and the steadier is drawn. New work only; the
dates stay exact. Found on the way: of land shared out so, the first row of cells came all at once (generated shifts too).

**Measured** (six monthly steps, wide at one end and narrow at the other by turns; a film; land taken in an eighth of a second,
points of the picture): **0 to 1,637, now 164 to 806**. How uneven a step is by itself: wide at one end 0.52, now 0.16; narrow
in the middle 0.55, now 0.19; drawn inside a country 0.52, now 0.18; a fan's second wedge 0.49, now 0.19. A square, a
tongue, a ring, an L and land behind a neck stay as they were (the other way would be worse there). The pace measure's
new scene: unevenness 0.52, now 0.28; at rest for 0.54 s, now 0. Its three rows are added to the marks, no other changes.

**Tried and not kept.** To choose by which way a step faces: rules 1 and 6 broke in fans and pockets.

**Shared files.** `map-renderer.ts` (a word). **Picture**: `step7b-runs-by-hand.gif`.

### D9019. A kept test: the three views show the same moves at the same moments (23 December 2026)

**What.** `e2e/border-views.e2e.ts` (`border-all.mjs`, group `views`, two minutes), at the user's size, with the real pointer
and Play button, on the plain map, in the terrain view and on the globe: a border on its way is clicked and told to take
longer; a click chooses the country seen (not on the globe); on a date, and in the middle of Play, the land each view
shows as taken is what a drawing of that very moment by itself has.

**Found by it and mended.** Where pictures come more than half a second apart (the globe on a slow computer), the borders' clock
began anew at each and they jumped. The player now moves that clock on itself, however long a picture takes (`playGoes`).

**Not judged.** How smooth Play is on the globe: the test browser takes 3 to 4 seconds a picture there.

**Shared files.** `Timeline.tsx`: one line in the player.

### D9018. A click hits the land that is seen; borders can be clicked on the globe (23 December 2026)

**Why.** Step 7b's list, point 6. While borders move, a click asked the record of the date and chose another country than the
one seen. On the globe no border could be clicked.

**What.**
- **Whose land shows at a place is asked of the picture last drawn** (the renderer's `ownerShown`, the store's `ownerSeen`):
  for choosing one country or many, its menu, a look or a map dropped on it, a press in Looks, Presentation's preview. A
  place's page says when its new owner's border is still on its way. In old maps too: a click is neither drawn nor played.
- Where a fast film or Play runs a little behind the dates, all of the picture answers so, not only the land on its way.
- **On the globe** a border lights up under the pointer, a click opens its box, an event's changes are outlined. A click on
  a country does nothing there, as before (not asked for).
- Another way of moving chosen in the change's panel lost "Later by", the keeping and D9017's tick: they stay now.
- **On the record on purpose**: what reads or writes history by its dates (split and merge, erasing borders, lists,
  characters, saved views, the library, journeys), and star maps.

**Measured.** Rule 7 is asked of every second picture now, in films too (before: standing on dates, of the record), but not
of land that fades, which shows two colours at once: **broken in 199 scenarios, now in none**. Its marks are kept anew for
all scenarios because the question is another; the marks of rules 1 to 6 and 8 are as they were.

**Shared files**, a few lines each: `map-renderer.ts`, `store.ts`, `MapView.tsx`, `map-select.ts`, `choose-many.ts`,
`look-press.ts`, `own-maps.ts`, `PlacePage.tsx`; the globe's `view.ts`, `globe-state.ts`, `Globe.tsx`.
**Picture**: `step7b-after-globe-click.png`.

### D9017. A way out of waiting: "On its own date instead" (23 December 2026)

**Why.** Where a change waits behind a longer one, the box said so and offered nothing. The user: "These should also be
toggleable just incase".

**What.** In the box at the border and in the change's panel, under the note that says it waits, a tick "On its own date
instead, without waiting" (off by itself; not shown where nothing waits). Ticked, the change goes by itself as another
country's does (D9015). It stays ticked whatever arrival is chosen after (`alone` in its record; old work never has it).

**Shared files.** `engine.ts`: `TransitionSpec.alone`, `goesAlone`.

### D9016. A note speaks for the place clicked, or for most of the land (23 December 2026)

**Why.** "Starts from the coast: no shared border" stood under Spain taking France; it was true of Corsica alone.

**What.** Every note knows the parts of the land it is about. The box at a border says what is true of the part clicked
(Corsica's own box still says it); the change's panel what is true of more than half of the land. What the record and
the picture both say is said once, in the closer words. In the four stories below no box speaks of a coast now.

**Shared files.** `map-renderer.ts`, `store.ts`: a note's parts, the box's part (a word each).

### D9015. Another country taken on the same day keeps its own date (23 December 2026)

**Why.** The user's own example: two moves at the same time, one takes longer. Told that France takes two months longer,
Italy, taken on the same day and left on "Automatic", was held for five weeks: since D9010 whatever is taken beside a
longer move waited for it.

**What.** For new work:
- A move of the same day on **another country's land** waits only as long as fits in its own time. Else it sets off by
  itself, from its owner's free border, else a coast, else the border with the land under way, and arrives on its date.
- As D9010 has it stay: the same country's land (or nobody's), else islands; and a step of a **later** day.
- Lands count as one where they share a border with the same former owner on both sides (`oneLand`).
- Rule 8 knows that another country's land, taken by itself, is no island. Six new scenarios.

**Measured** (real countries, Play at a week a second; when the middle of a country is shown taken):

| Story | before | now |
|---|---|---|
| `same`: France and Italy on 1 March, France told 2 months longer | neither ever | Italy 9 to 12 March, France 2 to 6 April |
| `later`: the same, Germany taken on 1 April | neither ever | France 5 April, Germany 28 April |

The yardstick: no mark of the 395 scenarios changes; the six new ones keep rules 1 to 6 and 8. `--old`, `--new`,
`--new --no-pace` and `--full` pass with nothing kept anew.

**Shared files.** `e2e/harness.ts`: a number added to every test's port (`MAPMAKER_E2E_PORT_ADD`), so that two
copies can be tested side by side. **Pictures**: `step7b-before-same-day-film.png`, `step7b-after-same-day-*.png`.

### D9014. Play goes on until the last border has arrived; Enter chooses the number shown (23 December 2026)

**Why.** Play stopped on the last event's date. A conquest told to take two months longer and recorded last was never
seen: it stood at its first day for good (story `last`), or half taken (`five`).

**What.** On maps whose borders move by themselves, and for every change that carries the marker of new work:
- **The history ends when its last border has arrived**: for Play, for the years the timeline shows, for the speed that
  fits the story and for a film of the whole. A move that waits behind a longer one arrives after its own date: Play
  sees that in the picture and goes on, a film works it out.
- What moves by the seconds finishes at its own pace after the last date. Begun again, Play starts the borders' clock on
  the very first date, so what changes on that day is seen to move.
- **A loop** turned at the very moment the last change set off. Now it turns when all has arrived and has stood a second.
- **Stopped by hand**, a move with long to wait is hurried to its end within six seconds; it jumped. On the globe every
  move jumped at the stop.
- Events with no date yet (D689) are left out of the end, the years, films and moves (a kept test).
- **Enter on the number already shown** chooses it: "Later by", "After", in the box, the panel and the recording bar.

**Measured** (as above): `last`: France never taken, now on 4 to 7 April, all of it when Play stops on 1 May. `five`: Spain
never taken, now on 9 November; Play stops on 10 November with a last corner on its way, which arrives.

**Shared files.** `Timeline.tsx` (where the player ends), `store.ts` (`historyYears`), `map-renderer.ts` (`lastMoves` tells
until when). **Pictures**: `step7b-before-last-event-play.png`, `-five-play.png`, and the same with `after`.

### D9013. The leftovers of steps 2 to 5; annexed countries (23 December 2026)

**Why.** Step 7a's list, the cheap ones; two trials each at most. All for new work.

| What was seen | Now |
|---|---|
| A landing's front stepped or dented, bulging from a corner (`step2-1`, `step2-2`) | One straight front: each place of the coast comes in as much later as the crossing to it is longer (`FrontSource` 'seeds' with `late`) |
| A dark stroke at the old border for days where the next step takes over (`step3-3`) | It goes on from the border itself: the cells just beyond it count as as far before their time as those within come after |
| What is taken back sets off in a staircase (`step2-4`) | From the line where the advance stands, read between the cells (`Held` may be a number) |
| The last of a run of quick steps crawls up to 1.5 s in a film "on the dates" | It keeps the run's pace: eight steps take 1.1 s where it was 1.9, twelve 3.1 where it was 3.8 |
| The words above a lit border cover a country's name | They stand at the nearest place round the land that is clear of names (`ui/border-words.ts`) |
| The hairline of a counter-attack; the slanted front of a waiting step (`step3-4`); lots 295 and 23 | Gone already, by D9004's layers, D9008 and D9010's line |
| **Found on the way**: a country annexed whole ("+ Annexation") did not light up under the pointer, had no new way's tick, was left out by "switch over" and by the length of an event's film | A change of land like a drawn one, in all four (`givesLand` in `border-switches.ts`; a step in the interface test) |

**Measured.** Rule 2 (starts at the border) broken in 1 scenario (2 before this step), islands in none; rule 7 (a click hits
what is seen) in 193 (192: lot 132), for step 7b. `--new` differs in 89 of 318 pinned scenarios, every one a landing: with
that mend alone taken out it passes everywhere. Their marks are kept anew by name; the other 229 as they were.

**Tried and not kept.** The first trial for the landing measured the crossing on the globe: of two places straight across
the sea the one nearer to the pole is nearer, so the front came in slanting, and rule 2 broke in 7. Now it is measured as
the map shows it. The first for the takeover only let the next step wait for the front's own line: no change to be seen.

**Left, and why.**
- Where two fronts meet, the last strip between them goes at once (rule 1: lots 117, 118, 138, 172, 177, 294, and land
  given to nobody, twice): one cell of the grid, about 5 pixels at the user's size.
- Lot 135: a fade goes on under the front that takes its land back, until that front is there. As it should be.
- Lot 127, new in rule 2: a step behind land that fades in takes over 0.7 degrees off its owner's land. Before, it set off
  alone in the middle of foreign land, which no rule counted. With "arrives before the next" off, lots 64, 94 and 96 start
  0.4 to 2 degrees off, as they did.
- Generated border shifts are offered for land drawn or filled, not for a country annexed whole.

**Shared files.** `map-renderer.ts`: the condition for the last step's pace. New: `ui/border-words.ts`,
`test/border-words.test.ts`. **Pictures**: `step7-4-leftovers.png`.

### D9012. Generated border shifts move as one flowing front (23 December 2026)

**Why.** Step 7a's list: the shifts generated for a change (D195) as one front; see first whether the run at one pace
(D9006) does it. It did not: in a film of twelve monthly steps the front came nearly to rest at every one and surged
between.

**What.** Only for the steps generated for a change and the change they lead up to (`engine.oneOfShifts`), only in new
films and in Play; standing on a date shows what it did.
- **A run goes on over land the very same change gives back.** Every generated step gives the other side a little back,
  and `nextStep` took any land lost at that moment for the end of the run.
- **Each step goes from its border to the next one's in the whole of its time**, at every place of the line
  (`FrontSource` 'seeds' with `until`: the way from the one border as a share of the way between the two; no place falls
  before the land beside it that is nearer, so no land beyond a narrow neck falls first). A front of one speed crossed
  the thin places of a step at once and stood there until the next.

**Measured** (Poland taken by Germany in twelve monthly steps made with the real window, "+ Whole history", 12 seconds;
land taken from one eighth of a second to the next while the front is on its way, in points of the picture):

| | least | most | nearly at rest |
|---|---|---|---|
| before | 19 | 2,269 | at every step |
| now | 498 | 1,533, mostly 600 to 1,100 | never |

**Not done.** The same would even out a run of steps drawn by hand whose land is wide here and narrow there; it would
change the look of D9006's runs, so it is only named here.

**Shared files.** `engine.ts`: `oneOfShifts`. **Pictures**: `step7-3-generated-shifts.png`.

### D9011. A country's name stands on the land it still has, or has by now (23 December 2026)

**Why.** Step 7a's list. While borders moved, a name glided in a straight line from its place before to its place after:
over the sea, over land already taken, ahead of its own front (`step7-0-before-names.png`).

**What.** For new work; names put by hand and older work as before. At rest names stand exactly where they stood.
- **Its way** goes through the places at rest after each change still being shown, each counted by **how much of its land
  has fallen** (not by the clock: behind a longer move, or through land wide at one end, the two are far apart). So
  nothing jumps where a move sets off or arrives, however many overlap.
- **It keeps to its land as shown**: at the nearest place to that way with room for it, pushed on before a front that
  takes its land, held back behind one that wins it land, as large as fits there. With nothing left it is gone.
- **Where it would cross land or sea that is not its country's** it fades out in the one place and in at the other.
- The same picture played, scrubbed and in a film; plain map, terrain view, posters. Worked out on a coarse grid of the
  land, for at most thirteen moments from one setting off or arrival to the next, only where land moves near the name.

**Measured** over the 395 scenarios of the yardstick, 28,835 pictures:

| | before | now |
|---|---|---|
| Scenarios in which a name's middle stands off its country's land | 108 | 0 |
| ... a loser's name is left on land it has lost | 89 | 0 |
| ... a name jumps | 119 | 0 |
| Of all names' area, off their land | 5.6 % | 0.1 % |

**What it costs**, milliseconds a picture in Play, the first time and again (test browser, no graphics card; wavers by
some 5): 16 real countries 28 and 23 before, now 29 and 25, the names 1.4 and 0.6 of it (0.2 before). The Mongol example at
ten years a second, 73 moves at once: 90 and 72 before, now 110 and 72 to 78, the names 9 and 4: for step 7b.

**Tried and not kept.** Fewer cells (1,000 or 1,400 instead of 2,000: hardly quicker; in Play half are used); whole
blocks of cells asked for at once where no border comes near (slower: the outlines are looked through each time).

**Limits.** With "arrives before the next" off: in lots 97, 266 and 288 a name stands half-way through a fade on land half
its own; where a change without a move gives land at once the name goes at once (lots 34, 219), as at rest.

**Shared files.** `map-renderer.ts`: `layerLabels` asks the new `front-names.ts` for names on the move, `namesNow`,
`staysMoving`, `insideArcs`; both clocks tell a move's length; the fronts worked out for moves that go together are kept,
the longest unused going first (all were thrown away at 400; 408 of them, 8 MB, in the Mongol example). `label-place.ts`:
`planeOf`, the plane names are placed in.
New: `front-names.ts`, `test/border-names.test.ts`. **Pictures**: `step7-2-names.png`.

### D9010. The next step holds the line behind a longer move (23 December 2026)

**Why.** The user's "hard part": a longer move must not be "overruled by a transition that actually comes sooner than when
that initial transition was to be completed". Since D9004 the timing held, but day by day it looked wrong: the next step ran
round the longer one in hooks and left it as shrinking islands and specks (`step7-0-before-*.png`). Its front started from
the free part of the border alone and spread round the rest.

**What.** One front, from all of the border at once. Behind the longer move each place waits until that move has arrived
there; the longer one keeps its length and its look; far from it the next step keeps its own date. The parent session's
idea (`hold-the-line.py`), with these answers to what it left open:
- **Length and easing.** A place that waits has the move's own easing over again from when its wait ends, stretched
  (`fallsAt`); it never falls earlier for a longer wait or a longer way, so no land falls before the land behind it. The
  free part's times are the move's own, whatever the whole takes. The line slopes from the free to the held part as gently
  as the longer one leaves it: felt no further than twice the move's depth, nor than the held stretch is long.
- **Several longer moves**, each with its own end: every place waits for the one before it. **A chain**: a step that waits
  is itself a longer move to the one after it. **Water**: over a gap as before.
- **A longer move of the same day** (lengths by themselves too, and expansions) is waited for alike. Which of a day's moves
  goes first is told by how near they lie to land already held, not by which was recorded first.
- **Beside** a longer move is not behind it: whether its front comes at the border or runs along it decides (`comesAt`).
- The box and the panel say it: "Waits behind West's change of 1 March …, so this one arrives later."

**Measured** by a new rule 8 of the yardstick, *one line, no islands*, over 395 scenarios (ten new ones: these cases): broken
in 11 of 267 judged before, now in none; with "arrives before the next" off 19, now none. No other rule worse by it; `--old`
and `--new` unchanged by it. One line on every day looked at in the three cases of `long-move.e2e.ts` at 1,916 x 1,118, with
crooked borders and real countries, plain map and terrain view; the second on the globe, standing on dates.

**Seen besides.** A film of one event whose change takes four months is 1.5 s longer (9.5 s): the step waiting behind it now
goes at its own pace (2.2 s), where it rushed through in 0.9. That one mark of the film measure is kept anew.

**Tried and not kept.** A slope as steep as the longest wait allows: what is held then catches up as a wall.

**Files.** `front-field.ts` (kind 'line'), `front-moves.ts` (`holding`, `ranksOf`, `partsOf`), `test/border-line.test.ts`.
Shared: `map-renderer.ts` (the moves that wait long, asked for once a picture). **Pictures**: `step7-1-two.gif` (moving,
before beside now), `step7-1-before-now.png`; the twelve days of each case `step7-1-two.png`, `-bands.png`, `-real.png`.

### D9009. Every part of border moves has a switch; an older map switched over as a whole (22 December 2026)

**Why.** The plan's step 6 (D9000, sections 7 and 10). The user, of the timing and of a length kept to its end: "These
should also be toggleable just incase the user doens't want it." The code's comments name all of step 6 D9008.

**What.** The default is first; each is one step for Undo.
- **A map**: "Border moves" in History's Properties, nothing chosen. Ways there: the box at a border, the strip
  "Moving on…", the Map menu, Find.
  - *While History plays, borders*: move by themselves · only those recorded as moving · jump (also in the menu beside
    Play). Standing on a date, the map is as on that date whatever is chosen.
  - *Each change arrives before the next one sets off*. Off: each takes its full time and the next waits for it at the
    border; nothing is cut short, so the next switch has nothing to say and is not shown.
  - *A length I set is never cut short*. Off: sped up to be done in time. A change's own tick wins.
  - *Outline the land of the event chosen*: step 4's dashed line round the land each of its changes takes. In History
    only, never in a film. (The lit border under the pointer is not this; it stays.)
  Kept in the map's settings as `borderMoves` {`play`, `full`, `keepLengths`, `outline`}; absent: the default, but
  without `play` the map was made before and plays as it did.
- **A film** has its own word, in the same words, in its Transitions; one made on a map with "arrives" off takes that
  along.
- **An older map**: the group says what of it still goes the old way ("3 changes recorded as moving, 1 film and
  History's Play"); one button switches all of it, one Undo brings all of it back exactly. Left as they are: what was
  told by hand ("at once", a film that jumps or was told to keep the old way, a Play told how). A film alone: its tick
  "Moves the new way"; taken off, it is the film it was.
- **New flat and city maps** move in Play as well: `borderMoves: { play: true }` is written by `createFlatPlan`
  (`domain/flat.ts`, area 8's; that one field). Star maps have a routine of their own (area 6) and the example
  projects are as they were made: both left on purpose.

**Checked** with the real pointer on the real control at 1,916 x 1,118, the effect read from the picture
(`e2e/border-moves-ui.e2e.ts`, 12 new steps, 39 in all), also after saving, closing and opening again; Play on a new
flat map and a new city map (a scratch test). The yardstick has a new way, `--full` ("arrives" off for the map and every
film), with kept marks of its own: rules 4 to 6 are broken nowhere, rule 1 in 8 scenarios, rule 2 in 3 (3 is not asked).

**Limits.** With "arrives" off: land lost again while the next step waits on it can set off one or two degrees from
its land (lots 64 and 96, at 120 days and 4 years a second). The outline follows what was painted, also out at sea.

**Pictures**: `step6-1` to `step6-5`, `step6-7`.

### D9008. Films made from now on move, stand before and rest after (22 December 2026)

**Why.** The plan's step 6 (D9000, section 9). The user: "The defaults should always work well. The defaults you give
should never fail and should always appear smooth. Since it works from the start, it's easier for the user to actually
build and customise ontop of that." After step 5 a film from the software's own buttons still showed plain changes as
jumps (all but "+ Whole history"), gave its last change no time, and a film of one event showed it done from the
first picture. **Only new work**: `--old` passes, its marks not made anew.

**What.** Every film the software makes, star maps' apart (+ Shot, + Whole history, a shot of an event, of several, of
a chapter, of a saved view, a region map's), moves every change by itself, **stands a second before the first, gives
the last its whole time and rests a second on the finished map**; it is so much longer than its dates take (a half to
three and a half seconds). A film in which nothing changes is as long as before.
- `ShotSettings.standing` {`before`, `after`, `auto`}: seconds of film outside the dates, so From, To and Pacing mean
  what they did. With `auto` it is worked out whenever the film is shown or exported (`filmNow`), so a change recorded
  later gets its time as well, within the film's length. By hand: Timing, "Stands at its start / at its end", each with
  a tick "as needed": off, it stays as it stands now, or at a number of the user's own, none included.
- `defaultShot` stays plain: it also draws posters, small pictures and the globe's map, which show a date as it is.
- What set off before a film begins is done in it. An event's film lasts until its last arrival. A shot made after
  another begins just after that one's last date, so nothing is shown twice.
- Where all changes move (such a film; Play), one recorded as moving whose own time would pass too quickly to follow
  takes the film's 1.5 s and half its own, so the longer of two still arrives later. "Only those recorded as moving"
  keeps the dates exactly.

**Mended on the way.** In a fast film the borders run up to 1.5 s behind the dates, but whoever stood on the land kept
the dates: cities, people, names and marks now go by the borders' clock (`shownAt`), the date, the texts and
disasters by the film's. A step of a day among steps of a year got no picture in the flow: the quickest get their time
first. "+ Whole history" pressed again threw away a length, a pacing and a frame rate set by hand and left the camera
and the texts behind. Land recorded twice on one day jumped (lot 23 of D9004's list). A menu at the right edge was cut
off. Plan's small picture of a film reads it as every other part does. While a film stands its moment is a hair before
its first date or after its last: whatever tells a date (Find, the events table, a chapter's films, the box of current
events, the story list's line, a saved view, a Plan note, a frame's file) says the film's own dates (`dateAt`), not the
day before; only what draws the map asks `timeAt`.

**Files of other areas touched**: `domain/flat.ts` and `region-maps.ts` (area 8's: a field each), `Timeline.tsx` (two
lines: the choice in the menu beside Play); for a film's dates a word or two each in `find.ts`, `event-table.ts`,
`saved-views.ts`, `Story.tsx`, `plan/plan.ts` and `plan/small.ts`. The shared browser tests: `vertical-slice` passes
whole again (25 steps; it had stopped at a click on a chosen event's land since step 4, whose box takes that click); in
`workflows` every step that makes a film passes, the one that looks at single frames with a film told not to stand.

**Measured** (kept: `e2e/border-films.e2e.ts`; all twelve films: `step6-films-before-and-after.md`). Seconds, before
→ now:

| A new film | Stands | Last change | Rests | Changes never seen moving |
|---|---|---|---|---|
| The whole history, six changes | 0.5 → 1.3 | 0.1 → 1.3 | 0.0 → 1.4 | 0 → 0 of 6 |
| One event | – → 1.2 | 0.0 → 1.0 | 6.0 → 4.7 | 1 → 0 of 1 |
| Several events, six changes | 1.2 → 1.2 | 0.0 → 0.8 | 0.0 → 1.3 | 6 → 0 of 6 |

In a fast war a general stood 15 degrees inside enemy land, now 1.5 (a step is 2); a town 1.8 s on land not taken, now
0.3. The yardstick: rule 1: 8 (9 before), rule 2: 1, rule 3: 5, rule 4: 1, rules 5 and 6: 0, rule 7: 182; `--new` and
`--new --no-pace` pass.

**What it costs.** The Mongols example (1,313 changes), its whole history as a film, played in the test browser
(no graphics card): 21 pictures a second before, 16 now. In a picture with a move 19 are under way at once, 9 before
(what flashed by is now shown), 360 at most. With up to twenty at once a picture costs what it did, with more a quarter
to 40 % more: each change shown has its front worked out once, about 3 ms. An export has every picture either way.
**For step 7.** Working out where the borders stand: 22 ms a picture with 1,500 changes, now 4
(`filmClock` keeps where each change falls). Making such a film: 0.1 s; with "arrives" off 1.3 s, once after each edit.

**Limits.** Where all changes move, a short recorded move arrives after its date (three months, at a year in four
seconds: after about six). Of a film whose ends are set by hand, a change that waits past the last picture is not seen
to its end. A frame saved as a drawing and the data exports show the borders as on the date.

**Pictures**: `step6-a` and `step6-b` (moving, before beside now), `step6-c` (the fast war), `step6-d` (one film on the
plain map, in the terrain view and as a globe: the same moves at the same moments), `step6-6` (a film's switches).

### D9007. Play in History: on History's real player (22 December 2026)

**Why.** D9006 as first joined (`77c26911`) moved nothing for the user: Play's clock listened to the store's other
play routine (`timePlaying`: the star maps' timeline, previews), which no button of History's time bar starts, and
the kept test called that routine itself. Found by the parent session in the real window: the real Play button and
the Space key, 0 pictures with a move under way.

**What.** `src/ui/border-play.ts` follows History's own player (`historyPlay`: the Play button, Space, the
command, the globe's "Play history"), however it is started and stopped; the other routine is still served (nothing
of History's uses it; `store.togglePlay` remains for star maps and tests).
- **Pause, Esc, the end of the history**: the date stands, moves under way finish in their own time, then rest.
  Play pressed again while they finish: they carry on, no jump.
- **The speed changed while playing**: a move under way carries on from where it is (the clock is kept in
  stretches, each at its speed). "The speed that fits the story" is simply the speed of the first stretch.
- **A date chosen by hand** (the time bar, a date typed; more than half a second of playing away, or backwards),
  **the loop back to the beginning, another map, leaving History**: nothing runs on; that date as recorded.
- **An older map** (no marker): the real button plays exactly as before.
Nothing shared was touched for this.

**Checked.** `e2e/border-moves-ui.e2e.ts` presses the real button and the real Space key at 1,916 x 1,118 (27
steps; new: Space, pause and play again, Esc, the speed changed, a date by hand, the end, the loop, the fitting
speed, leaving History, an older map with no move ever under way). `test/border-pace.test.ts`: the clock across a
change of speed and while running on. The Play rows of `e2e/border-pace.e2e.ts` give the renderer Play's clock off
screen at one speed: they measure the picture's pace under that clock, not the player (its head says so).

**Speed** (`step5-play-speed.md`; the Mongols example, 1,313 changes, the real window in the test browser, the
real button, 12 s from 1206): at a year a second 44 pictures a second before, 40 now; at ten years a second 43
before, 21 now; at fifty 28 before, 13 now. **Why**: a picture with a move under way takes 55 to 90 ms, one at rest
about 19, the same before and now; before, 7 to 25 % of the pictures had a move (those recorded as moving), now
35 to 100 %.
The cost is drawing a moving border, not Play's clock (a picture at rest: 18 to 19 ms before, 18 to 22 now, up to ten years a second). Not mended:
it is the drawing of steps 2 and 3 (a film pays the same); for step 7.

**The other views.** The terrain view: the moves play as on the plain map (`step5-played-in-the-terrain-view.png`).
The globe: in the test browser its map stayed at the date the globe was opened on, during Play, 30 s after, and
with a date set by hand, the same on a map without the marker (`step5-played-in-the-globe-view.png`): nothing of
Play can be judged there, and it is not of this step. Whether the user's computer shows the same: not known.

**Limits.** At the loop's turn the last change snaps to finished. A date chosen less than half a second of
playing ahead counts as playing on. In `step5-c` the date under a picture is read just after it (up to two months
late on the moving side); its pictures come 0.2 to 0.3 s apart while a move is drawn. The fronts there slant: the
front goes by distance on the ground (step 2), and the box is far north.

**Pictures**: `step5-c-play-in-history.gif` and its stills, made anew from the real window with the real button
(`docs/research/borders/photos-step5.e2e.ts`; `--views`, `--speed` for the others).

### D9006. How moves look while playing: a run at one pace, fast films both ways, Play in History (22 December 2026)

**Why.** The plan's step 5 (D9000, section 4 points 3, 6 and 7; section 12's clock); the user: "The defaults should
always work well… and should always appear smooth." After steps 1 to 4 a run of steps still stopped at every step,
a fast film showed most of its moves as jumps, and History's Play moved nothing of a plain change. **Only new work**:
everything below asks `inTurn`; what was made before plays as it did (`--old` passes, its marks not made anew).

**What.**
- **A run keeps its pace.** A run: the next step is the same owner gaining land beside, with nothing else following
  on sooner (`nextStep`). A step eases only at its run's ends (first sets off, last arrives, the middle ones go
  evenly; `pacedEase`); in a film a step lasts until the next sets off when that is within 2.5 film lengths
  (3.75 s), and the last step goes at the pace of the one before (`lastStepSeconds`, between a third and twice the
  film's length). Dates and arrivals that are part of the history stay. The same easing for stages in History.
- **Fast films, both ways**, a setting in the film's Transitions, "Changes too quick to see": *In one steady flow,
  a little behind the dates* (the default until the user chooses) or *Each exactly on its date*
  (`ShotTransitions.fast`). In the flow all borders of a layer are drawn as of a moment a little earlier: where
  moves crowd (cut to under 0.3 s) the borders' clock falls behind evenly, at most 1.5 s, and catches up where the
  film is calm and by its last frame (`flowLag`, `lagAt`). One clock for the whole layer, so every rule that holds
  on the dates holds in the flow.
- **Play in History** (as first joined it listened to the wrong play routine and the real button moved nothing:
  mended in D9007). While Play runs, a plain change made the new way moves over its showing length at the play
  rate, by the film's rules (`src/ui/border-play.ts`). When Play stops the date stands and the moves under way
  finish in their own time, no jump; standing on a date nothing moves. **The marker**: a map made from now on has
  `borderMoves.play` in its settings, written once when the map is made; a map without it plays as before, until
  step 6's switch. (The smallest honest rule found: a map kept in a project never starts to move by itself; no
  change's record is touched.)
- **"Play this move"** now plays a change that arrives on its date too (alone, the date standing); greyed only for
  "At once, it never moves".

**Files.** New, the area's: `src/ui/border-play.ts`, `test/border-pace.test.ts`, `e2e/border-pace.e2e.ts` and its
kept table `border-pace.score.json`. **Shared, exactly**: `engine.ts`: two easings in a type; reads `stepAfter`,
`stepBefore`, `changesOf` beside `landOf` (`faceState` untouched). `map-renderer.ts`: the options `fast`, `only`,
`earlier`; per layer the flow's earlier moment; `pacedStates`; the notes 'pace' and 'behind'; `lastBehind`,
`flowBehindAt`; the flag `pacing` (off: step 4's drawing exactly). `sequence.ts`: one field. `export-driver.ts`:
`earlier` in the options. `Presentation.tsx`: one select. `MapView.tsx`: 3 lines. `main.tsx`: two entries of the
test bench. `world-settings.ts`: one field. `commands.ts`: one line where a map is made.

**Measured** (`e2e/border-pace.e2e.ts`, from the picture; before → after; all rows in `step5-pace-before-and-after.md`):

| | Uneven | Stands still | Never seen under way |
|---|---|---|---|
| Film, four steps 2 s apart | 0.75 → 0.18 | 2.1 s → 0 | 0 |
| Film, four stages 1.5 s each | 0.49 → 0.17 | 0.6 s → 0 | 0 |
| Fast film, four steps in one frame | 2.46 → 0.19 (on the dates 2.44) | 0.1 s → 0 | 3 of 4 → 0 (on the dates 3) |
| Fast film, twelve steps 0.25 s apart | 0.73 → 0.33 (on the dates 0.54) | 0.3 s → 0 | 0 |
| Play in History, steps a year apart | 0.90 → 0.14 | 0.3 s → 0 | 4 of 4 → 0 |
| Play in History, steps ten years apart | 3.86 → 0.18 | 5.7 s → 0 | 4 of 4 → 0 |

The flow is at most 1.50 s behind a date and level with the dates at the film's end. The yardstick: rule 1: 9,
rule 2: 1, rule 3: 5, rule 4: 1, rules 5 and 6: 0, rule 7: 183 (wavers 182/183); any rule 186 of 385; no scenario
breaks a rule it kept before. `--old` passes. `--new` passes with 168 scenarios excused by a note (42 before: the
others carry 'pace' or 'behind', pictures this step rightly changes); `--new --no-pace` passes with 42: pacing off
is step 4's drawing exactly.

**The measure amended.** The yardstick reads a film's dates through the borders' clock (`flowBehindAt`); rule 5's
"at rest" waits 2.5 film lengths for new work (a step may last that long now); the pixel pin of step 1 draws with
`pacing` off (it pins D9002's timing); 'pace' and 'behind' join the notes `--new` allows; `--no-pace` is new.

**Limits and faults, known.** In the flow only borders run behind: labels, wars and other layers keep the film's
date (up to 1.5 s apart; not looked at). The lag is per layer. After a crowd the last step goes at 0.5 to 0.8 of
the crowd's pace. Uneven steps stay uneven (0.49): the dates are fixed. A step may last up to 3.75 s to reach the
next: 2.5 is a guess for the eye. The lag's table reads every change of the layer once per state of the history:
not timed on a large history. Play: an older map has no switch yet (step 6); "Play this move" on an older map
plays the new way (asked for by hand); after Play stops the clock ends when nothing is under way or after 6 s;
the speed changed while playing: see D9007. Globe, terrain view, star maps: not
looked at.

**Tried and not kept.** Holding single changes back in a fast film (each with its own delay): changes whose turn
had not come showed as taken, rules 1 and 4 broke ("Back and forth five times"); one clock for the layer replaced it.

**Pictures** (`docs/research/borders/`): `step5-a-a-run-of-steps.gif`, `step5-b-fast-film-both-ways.gif`,
`step5-c-play-in-history.gif`, each with `-stills.png`; `step5-play-stopped-inside-a-move.png`,
`step5-play-this-move.png`; `step5-pace-before-and-after.md`, `step5-score-after.md`.

### D9005. Working with border moves: click the border, say when it arrives (22 December 2026)

**Why.** The plan's step 4 (D9000, section 6); the user: "just click on the border that takes a bit longer, and then
tell it how much longer it takes", and of the kept length "These should also be toggleable". Steps 1 to 3 worked in
the record and the picture, but nothing of them could be reached by hand.

**What.**
- **Click the border** (History, the Select tool). A border that is moving (its front, as drawn), or the outline of
  land a change gave on the day shown, lights up under the pointer, the hand points, a line says what it is. A click
  opens a box there: *Arrives*: Automatic · Later by [2] [months] · After · On a date · At once (it never moves), each
  with the day it gives; the tick *A later change may not cut it short* (D9004's `keep`); *Play this move*; *How it
  moves, where it starts…* (the change's panel). One click on "Later by" is the user's example done. Every setting is
  one step for Undo. With an event chosen, the land of each of its changes has a faint dashed outline and can be
  clicked anywhere.
- **What a click did before stays**: beyond 6 pixels of such a border nothing changed (the place is chosen); the box
  itself offers "Choose the place clicked instead"; what is chosen stays chosen while the box is open.
- **"Later by" is kept as said**: `TransitionSpec.later` (so much later than Automatic). The engine works it out with
  the stages' arrivals, from history as it stands, so it stays right when dates or neighbours move. **"At once, it
  never moves"**: `never` beside the style 'instant'; a film that animates every change leaves it alone. Both
  optional fields: the file's format is unchanged. A plain change told to take longer becomes an advancing front
  from the border, as new work; an older moving change keeps its way of moving and its routine.
- **The same choices** in the change's panel (one list in place of "Takes"; its old values kept) and in the recording
  bar ("arrives by itself (Automatic)" first; new: "arrives later by…", "happens at once (it never moves)").
- **Notes in place of glitches**, in the change's panel and the box: those of the picture shown (the renderer's
  `lastMoveNotes`, in words), and one that holds on any date: a length set by hand still under way when a change
  that follows on from it sets off. The latter also in History health, under "Border moves: notes (nothing to mend)".
- **The strip "Moving on <date>"** at the foot of History's map, only while something is under way: a bar for each
  move from setting off to arrival, the date shown as a line; the end of a bar dragged sets the day it arrives.
- **Several changes chosen**: one arrival for all, in "N chosen" (one step for Undo).
- **An older change recorded as moving**: a tick "Moves the new way" in its panel switches the marker on, and off
  again exactly. Nothing made before changes by itself.

**Files.** The area's own, new: `domain/border-arrival.ts` (the choices, pure), `ui/border-move-ui.ts` (what is under
the pointer, the notes, what is drawn over the map), `ui/components/ArrivalChoice.tsx`, `BorderMoveBox.tsx`.
**Shared, exactly**: `engine.ts`: the two fields; `addAssign` and `planStages` for `later`; reads `arrivalOf`,
`landsOf`, `neverMoves`; `transitionEnd` knows `later`. `map-renderer.ts`: `lastMoves` (the fronts of the last
picture, 4 lines); one line in `shotStates` for `never`. `commands.ts`: `setEffectTransitions`. `store.ts`: one field,
`borderMove`. `MapView.tsx`: 6 lines (hover, click, the drawing over the map, the notes, the box and the strip).
`Dialogs.tsx`, `Properties.tsx`: one line each. `styles.css`: a block beside `.change-length`.

**Checked.** `e2e/border-moves-ui.e2e.ts` (kept; the real window at 1,916 x 1,118, the real pointer, 14 steps): the
user's example by the record and by the picture, the other change untouched, the keeping, Undo, the moving front
clicked, the strip dragged, the panel, the older change's switch, several at once, the recording bar, a note.
`test/border-arrival.test.ts` (9 tests, the engine's own cross-check on). On the result joined
(the joined copy taken in, `dab8bb80`): type check, build, all 1,954 tests, the yardstick (rule 1: 9, rule 2: 1,
rule 3: 5, rule 4: 1, rules 5 and 6: 0, rule 7: 182; any rule: 185 of 385: the recorded numbers), `--old` and
`--new` (both pass: no picture of what was recorded changed).

**Limits and faults, known.** "Play this move" needs a length in the history: for a change that arrives on its date
it is greyed, with the reason. A bar's end dragged turns "later by" into "on a date". The notes of the picture show
only while that move is on screen; the list holds only the note of kept lengths. The line above a lit border can
cover a country's name. Not looked at on the globe or in the terrain view (on the globe a moving front cannot be
clicked, its outline should: a guess). Not timed on a large history. The Timeline's small map takes no such clicks.

**Not as planned.** The plan's box had no "After" default of a year (it is what the panel had); "Later by" for a
plain change in an event without an end counts from its date, since by itself it arrives on its date in History.

**Pictures** (the real window): `docs/research/borders/step4-workflow.png` (four frames), `step4-1-the-box-at-the-border.png`,
`step4-1-the-box-close.png`, `step4-2-the-strip.png`, `step4-3-a-note.png`, `step4-4-the-change-panel.png`,
`step4-5-an-older-change.png`, `step4-6-event-chosen.png`, `step4-7-notes-in-the-list.png`, `step4-8-several-changes.png`,
`step4-9-the-recording-bar.png`.

### D9004. No jumps: moves on the same land in layers; a length set is kept; the next step waits (22 December 2026)

**Why.** The plan's step 3 (D9000, section 4 points 4 and 5); the user: "preventing that longer transition being
overruled by a transition that actually comes sooner than when that initial transition was to be completed. These
should also be toggleable". New work only (`inTurn`). **First, a pin of new work** (its own commit, `f80ce6ad`):
`e2e/border-moves.e2e.ts --new` draws every scenario the new way and compares each point's owner with what step 2
drew (`border-moves.new-work.json.gz`). A scenario may differ only when one of its pictures carries a note of this
step (below). It passed on step 2's code and passes now (42 scenarios differ by a note, 276 are the same).

**What.**
- **Layers** (`src/render-engine/front-layers.ts`, new). A parcel can have several moves under way: the latest on
  top, the earlier ones beneath, each drawn by its own front and clock. A later owner's change is drawn over the
  slow move as its own front passes; the slow move goes on beneath until its recorded end (pictures 1, 2, three
  deep in picture 5). The same owner recording land it is already taking adds nothing: the move under way goes on
  (picture 3). A change overruled at the same instant by another never shows.
- **The next step waits.** A move that can only go on from a slow move's land waits for that front however long
  (before: beyond three quarters of its own time it set off by itself). Having waited, it takes its own time again,
  at most twice it, and is under way past its recorded end (note 'waits long'; picture 4).
- **The switch** "A length I set is never cut short": `TransitionSpec.keep` on the change (step 4's box), the
  project's `borderMoves.keepLengths` in the map's settings (step 6's switch); `keepsLength` in
  `domain/border-moves.ts` decides, on by default. Off: the length is cut where the next sets off (the planner's
  own rule for stages), so the move is sped up and done in time; no jump either way (picture 6). No interface yet.
- **Notes for step 4** in the renderer's `lastMoveNotes`: 'over' (drawn over, with `by`), 'again', 'waits long',
  'overrules', 'once', 'last land', beside step 2's.
- **Two faults mended on the way** (both seen in pictures, both noted so the pin can tell): a film that animates
  every change moved a change recorded as moving a second time after its own move ('once': land turned back and was
  taken again); a country that gains land while a move takes all it has set off from a dot in the middle (lot 96:
  now from the coast nearest to the land it still shows, 'last land').

**Shared files, exactly.** `temporal-engine/engine.ts`: `TransitionSpec.keep`; in `addAssign` the cut (`cutEnds`,
reusing the stages' planning); reads beside `faceState`, which is untouched: `handMoves(layerId)`,
`laterOn(...)`; `landOf` gives land recorded twice for one owner at one instant to the first record.
`world-model/world-settings.ts`: one field, `borderMoves?: { keepLengths?: boolean }`.
`render-engine/map-renderer.ts`: the call to the layers after the film clock; groups per layer in `snapWhole` and
`transitionGroups`; border lines and the lit front clipped by the moves above; the clocks no longer stop at 1 for
a move that waits; the flag `layering` (off: step 2's drawing, for pictures and tests).

**Measured** (385 scenarios; "before" is step 2's code by the same amended measure).

| Rule | Before | After |
|---|---|---|
| 1 no jump | 40 | 9 |
| 2 starts at the border | 6 | 1 or 2 |
| 3 arrived | 5 | 5 |
| 4 only forward | 8 | 1 |
| 5, 6 | 0, 0 | 0, 0 |
| 7 clicked is seen (step 7) | 183 | 183 |
| set off by themselves | 7 | 2 |

Old work: `--old` passes (the same points). Speed at 1,916 x 1,118: a move under way 12 to 13 ms a picture, layers
off and on alike; the first picture of a scene with layers 150 ms against 50 (one field more per layer, once). The
yardstick's whole-history film: 27 ms a frame (42 on step 2's code in the same hour). Unit tests: `test/border-layers.test.ts`.

**The measure amended** (and "before" scored by it). Rule 3: a length by hand that is still under way when the next
sets off is kept by the plan, so it is judged at its own recorded end (arrived on the land the record still gives
it); that the next does not jump is rules 1, 2 and 4. By the old measure step 2 broke rule 3 in 40 scenarios and
this step would in as many: it counted the kept length itself. Not judged: a waiting move its owner records again.
Rule 5: a picture with a move that waits long is not at rest; standing on dates "after everything" waits for it.
Rule 1: **a stage of an event without an end, standing on dates, jumping is the measure's fault, not the
picture's**: it has no length in the history, and a length for showing shows when playing (plan 4.6).

**What is left, known.**
- Rule 1's nine: seven are small (0.4 to 0.8 square degrees: land given to nobody, slivers at a meeting of fronts);
  lot 23 is a change recorded twice for one owner at one instant, which shows at once (so in step 2).
- Rule 4's one (lot 135): a fade going on beneath another move shows until the upper front passes.
- Two moves still set off by themselves (lots 127, 295): behind a slow move of their own day, without a length by
  hand. The layers are found from kept lengths alone, so a long wait there could not be ended rightly.
- Rule 2 wavers between 1 and 2: lot 300 is drawn the same by both builds; a dissolve's patches are by lot.
- A move wholly covered at its own instant by its owner's other record is not found. Labels and clicks follow the
  top move only (step 7). More than six moves on one parcel's edge: the lines of the lowest are not clipped.
- **For step 6**: the project's switch is read when the history is compiled; flipping it must make the history
  compile anew (not built, not checked). A move that waits long can run past a film's last frame (not checked).
- In picture 4 the waiting front is slanted: it sets off where the slow front arrives first. Real, not pretty.

**Not done.** Step 2's leftovers (the stepped front of a landing, the hairline of a counter-attack): not cheap.

**Pictures.** `docs/research/borders/step3-1-your-example.png` (the user's own case), `step3-2-cut-into.png`,
`step3-3-overlapping-step.png`, `step3-4-next-step-waits.png`, `step3-5-three-deep.png`, `step3-6-switch-off.png`;
`step3-score-before.md`, `step3-score-after.md`, `step3-worst-before.png`, `step3-worst-after.png`. Made by
`photos-step3.e2e.ts` ("before" is the same build with `layering` off).

### D9003. Where a border move starts (22 December 2026)

**Why.** The plan's step 2 (D9000, section 5); the user: "sometimes the border transitions starts not even where the
border first was". New work only (`inTurn`). **First, a kept test of old work**: `e2e/border-moves.e2e.ts --old`
draws every scenario made the old way, frame after frame, and compares each point's owner with the kept ones
(`border-moves.old-work.json.gz`, 318 scenarios, 12,469 pictures). It passes on this step; fed new work it fails.

**What.** `src/render-engine/front-moves.ts` (new, the area's). A *move* is what one change gives one owner in one
piece; touching moves of one owner on one day with one length share one front. Where the front leaves from is asked
of the map as it stands when the move sets off, in this order: (1) the border with land its owner holds for certain
then; land of the move its owner still stands on is its from the first moment (a counter-attack leaves from where
the advance stands); (2) else the border with land its owner is still taking, each stretch when the front beside it
arrives: it waits there; (3) else the stretch of coast nearest to its owner's land, far pieces each by themselves at
the same time; (4) the heart. A place the user gave wins; a new country and land to nobody as before. A piece across
a gap is landed on all along the facing coast. A move's shape is made once and kept (by the history's revision, the
move, its length, the clock): the same frame is the same whatever was drawn before it. `front-field.ts`: a new
source kind `seeds` (with times, with held land), three tests; the old kinds untouched.

**The shared files, exactly.** `engine.ts`: `CompiledTransition.inTurn` (set in `addAssign`), a read-only `landOf`
beside `planStages`. `map-renderer.ts`: `ShotTransitionOptions.clockKey`, `TransitionGroup.move`, `lastMoveNotes`;
`snapFor`/`snapWhole` group new work by move; `shotStates` hands back the film's clock; `transitionGroups` calls the
new `moveFront` for new work before the lines of before; `withOwnLand` leaves out, for new work, parcels of another
move under way; `movedStates` keeps the marker. `export-driver.ts`: `clockKey` handed on.

**Measured** (385 scenarios; before = the software before the step by the same measure; `step2-score-*.md`,
`step2-worst-*.png`), broken before to after: rule 1: 51 to 50 · **rule 2: 113 to 6** · rule 3: 40 to 40 (0 of 199
with no length by hand) · rule 4: 17 to 8 · rule 5: 0 · **rule 6: 39 to 0** · rule 7: 182 to 182. At least one: 262 to
200; 156 marks better, none worse. Moves shown at once for want of a front: 0 (the test now fails on one). Pinned
scenes the same to the pixel; all 1,780 tests of the joined result. A picture with a move under way at 1,916 × 1,118: 11 to 23 ms before,
13 to 17 after (four scenes; noise). Before beside after: `step2-1-several-divide-one.png`, `step2-2-overseas.png`,
`step2-3-next-step-during-a-move.png`, `step2-4-counter-attack.png` (`photos-step2.e2e.ts`).

**The yardstick, amended**: 9 scenarios added; rule 2 judges against the land the owner shows just before the
move's first land is taken, needs more than a corner's touch, judges overseas by the nearest stretch of coast.

**Not as planned.** A move whose neighbour front would come after three quarters of its own time does not wait (it
would flip at its end): it sets off by itself from the nearest side (7 moves in 6 scenarios, counted; 5 of the 6
rule-2 breaks left; the sixth, lot 96, gains land while losing all it has). Waiting needs its length moved: step 3.

**Seen, not mended.** An overlapping step still jumps (picture 5: step 3). On an island the front leaves from the
nearest side and a little round its corner: stepped for a while (`step2-2`). A hairline a shade darker between land
a counter-attack leaves and land it takes back, and a small kink in its front (`step2-4`). A new move leaning on a
move of old work reads that move's front from the new routine (close, not the same). Rule 7 is unchanged.

**Tried and not kept.** A front that waits however late its neighbour comes: 9 scenarios flipped at the end.

### D9002. The planner's timing: each change arrives before the next one sets off (22 December 2026)

**Why.** The plan's step 1 (D9000, section 4, points 1 and 2); the user: "they all don't even finish by the time the
border transitions next".

**What.** A new pure file, `src/domain/border-moves.ts` (11 tests in Node, `test/border-moves.test.ts`):
- *B follows on from A* when a later change takes or records again some of the land A gave, or gives A's owner land
  along A's land that it did not hold (the next step of an advance). Changes of one day do not follow on from one another.
- *A film that animates every change*: a change takes the film's seconds (1.5), never longer than until its follower
  sets off, never past the film's last frame, on the film's clock. A frame exactly on a change's date now shows it
  starting (it showed it finished, D9001).
- *A stage* (recorded as moving, no length of its own, in an event that lasts): until its follower sets off, the last
  until the event ends; films timed "through their events" follow the same ends. A length by hand is left exactly.
- *One place decides what was made before*: `inTurn`. **The user decided (22 December): "Only new work"**; settled. A film
  made now carries `transitions.inTurn: true`, a change recorded now `inTurn: true` in its animation; without the
  field, as before. A plain checkbox in the film's Transitions: "Each change arrives before the next one sets off".

**The shared files, exactly.** `engine.ts`: `TransitionSpec.inTurn`, `CompiledTransition.byHand`; `addAssign` compiles
a stage timed in turn with its end at its start; new `followerOf` and `planStages` (beside `latest`) set the ends
from history as it stands, after `compile()` and `follow()`, kept by revision, nothing compiled anew on later edits
(`Engine.verify` agrees). `map-renderer.ts`: `ShotTransitionOptions.inTurn` and `secondsToEnd`; `shotStates` asks the
planner when `inTurn`, else runs the lines of before. `export-driver.ts`: `secondsToEnd` handed on. `sequence.ts`:
the field; `defaultShot` sets it. `Presentation.tsx`: the checkbox. `Dialogs.tsx`: the marker on a change recorded
with an animation. `main.tsx`: `timeAt` among the test hooks (D9001). `test/sequence.test.ts`: a new shot's settings now hold the field.

**Measured** (the yardstick; before = the same build with the old timing; `score-before.md`, `score-after.md`,
`worst-after.png`), scenarios of 376 that break each rule, before to after: rule 1: 137 to 49 · rule 2: 113 to 24 ·
**rule 3: 182 to 37; with no length by hand 139 of 199 to 0 of 199** · rule 4: 52 to 15 · rule 5: 2 to 0 · rule 6:
104 to 36 · rule 7: 178 to 175. At least one rule: 299 to 205. 434 marks better, 2 worse: lot 52 (rule 2 beside a
dissolve: the measure wavers from run to run; lengths by hand, nothing changed there) and **lot 127** (rule 6: the
same frame differs by what was drawn before it, D9001's fault; three changes that moved in step hid it before). The
11 pinned scenes (no follower) are the same to the pixel over 61 frames each. A Whole-history film frame: 36 ms (34
before). The new score is the kept one. Pictures 1 to 3 before beside after: `step1-*.png` (`photos-step1.e2e.ts`).

**The yardstick, corrected on the way** (D9001's numbers moved a little): a move is what one change gives one owner
in one piece (it lumped a day's gains); a corner is not a border; two set-offs within one film frame are not judged;
a doubtful slip is measured twice more before the test fails (dissolves are drawn by lot anew every run).

**Seen, not mended here.** A film faster than its steps (40 years in 10 seconds): the first three steps arrive within
one frame, only the last is seen moving (step 5). Picture 3 is unchanged: lengths by hand still let the next change
cut in and jump (steps 2 and 3).

**Tried and not kept.** Stages moving in an event without an end, until their follower: such a scene then broke
rules 5 and 7, which it kept before. They happen at once, as before.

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
