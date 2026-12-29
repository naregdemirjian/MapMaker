# The control room: decisions (D12000 to D12999)

Entries about the streams themselves: how the areas are kept apart, joins into `main`, areas added or closed.
Newest first. The rules: `docs/STREAMS.md`.

### D12005. Effort by the work, not the highest for everything (24 December 2026)

**Why.** The user, 24 December, 07:28 UTC, in answer to my question whether Globe, Star maps, Disasters and Map Studio start again when
the most able model's allowance is back (08:00 UTC): "also can you make sure all the sessions that are waiting for [it] actually
efficiently use [its] effort well since I don't want to be wasting too much usage on things that don't need much. But also don't worry
about being too sleezy, I don't want any quality to reduce at all, but at the same time I don't think just spamming [it at] max effort on
everything is actually going to make it any better. Some obviously might need max for the biggest tasks, but yeah." Taken as a yes to
the start, and told so, half an hour before it.

**Measured** (each session's own record; its tokens at list price, in dollars, as a yardstick only: the user pays by allowance):

| Step | Effort | Yardstick |
|---|---|---|
| Disasters 1, 2, 3 | `high` | 32, 32, 33 |
| Disasters 4 | `high` | 45 |
| Disasters 5, a larger step | `max` | 164 |
| Globe 1, light | `max` | 117 |
| Globe 2, heat, and what followed | `max` | 178 |
| Star maps L2, L3, L6 | none given: low | 29, 18, 22; a second or third round for L2 and L6 |

Different steps, so no fair race. The four at `high` came out good for about a quarter of the usage of the one at `max`, but each left small
faults that the next step mended (a drought's look among them, D12003), and the one at `max` is the best of the area, after a round
sent back too. What ran low came back for more rounds. The makers' own guidance for this model: start at `high`, where most of the gain has
arrived; above it the gains are uneven; the highest is for the rare task where usage does not matter. So `high` is the usual, **and the
judging must be strict**: what falls short goes one level higher, that part alone.

**The rule**: `docs/STREAMS.md`, "Effort"; what is left of each area has its effort on the area's page: one session at `max` (the
clouds' look on the globe), a few at `xhigh` (all the globe's), the rest at `high`. My guess, not a promise: less than half of what `max` for
everything would use.

**Only the user can set** the effort of a session that exists: the main sessions of Globe and Star maps stand at `max`, Map Studio's at
`high`, Disasters' has none (low). Asked for `high` in the first two and the last.

**Not touched**: tests and checks; the second model's sub-sessions, at `max` as the user set them (22 December).

### D12004. Everything finished joined into `main`; a Mac test build (24 December 2026)

**Why.** The user, 24 December: "ok update my app today, don't use fable since i don't have any usage left though. This is just a
test build so don't worry if anything goes wrong."

**What.** `main` went forward from `6714f7f9` (D660) to the joined copy as it stood, `e45f4da9`, 957 commits: D661 to D693 and all the
areas' finished steps, the galaxies' new look for new Milky Way maps with them (D3017). Then the mend below. Nothing half built is in it.

**Mended on the way** (seen in the pictures below; `src/ui/styles.css`, one word each in `Bars.tsx`, `StarPanels.tsx`, `Branches.tsx`): in the one
row at the top of a wide window (from 1,880, the user's 1,916) the project's long name kept all its width, and with several maps or
with branches the map's chooser and "Branches" lay over Find and Undo: 13 of 48 cases measured, now none of 81 (three
projects; the whole story, a chapter, Plan; 1,000 to 2,560 wide). The name gives way first (…; whole on hover), as it already did
while Find steps. Under 1,060 "Branches" is left to the Events menu. Left for Star maps: that screen's bar still runs over itself
under 1,200 wide, as before (1,280 and 1,440 are mended).

**Checked.** At `e45f4da9`: build, type check, all 2,446 tests. **Projects made by the app before (the six examples and an empty one, some
896,000 rows) opened in the new**: not a row lost or changed; the file's format goes from 16 to 18, a backup is made first and is
whole; the app before then says that a newer one is needed. Every map of theirs photographed in both apps on the same date: the
same but for the panels round it, and the Solar System side by side, laid out anew (D5000).
**The Mac build**: run 51534793787, of `3591af10` (the mend in it; all 2,446 tests pass there too), green: the desktop app's own test and the globe
through the Mac's graphics; its pictures looked at; the installer 199 MB. (A first run of `e45f4da9` stood in GitHub's queue for a quarter of an
hour and was stopped.)
**Not checked**: the user's own Mac, above all the new galaxies' speed and Play with borders on the globe; saving online on real computers.

**The most able model** was not used, by the user's word. Its four main sessions sleep on (Star maps, Map Studio, Globe, Disasters); their own reminders of
24 December (08:20 to 08:32 UTC) are paused and mine wakes nobody: they start again when the user says so. What they were to
judge before an update they judge for the next one.

**Found besides.** Some areas' merges without `[skip ci]` ran the long Windows tests on GitHub (ten since 22 December, all red or
stopped). Red by four tests, not by the app: `flat-linked` starts a `.sh` (two), `ui-style`'s list of files is written with `/`,
`view-fields` deletes a folder whose database is open. To be mended before a full Windows run is wanted (the installer alone is not
touched by it). `docs/STREAMS.md` now says it of merges too.

### D12003. Four main sessions out until Thursday (22 December 2026)

**Why.** The allowance the main sessions ran on was used up at 18:51 UTC, until Thursday 24 December 08:00 UTC. The
user had every sub-session go on with another model at max effort and wants no loss of quality. The main sessions
of Star maps, Map Studio, the globe and disasters stay as they are: when they are back they judge the work made
meanwhile and start the next hard steps (the globe's clouds and air, deep space).

**What.** Their reminders moved from tonight to Thursday, 08:20 to 08:32 UTC. Until then the control room stands
in: their sub-sessions report to it too, it looks at their pictures (noted below), and nobody starts a next step.
A rule in `docs/STREAMS.md`: always pass the effort when starting a sub-session.
Another (23:25 UTC): push every half hour, and call `ReadNotifications` before it. Three messages of the control room to Map
Studio's sub-session (19:37 to 21:55) were read at 23:04, when its turn ended; Star maps' worked three and a half hours without a push.

**Checked.** A report that reaches a session while it cannot answer is kept, and read when it is back (Galaxy's, at
19:24 UTC). The joined copy at `cb13cac4`: type check, build, `npm test` 2,095 of 2,095.
At `f7bd1a5f` (20:30 UTC; all six steps of Looks and disasters' step 4 in it): type check, build, 2,112 of 2,112. One step of the
long test, "Working with many", fails there: D675 moved the number of a country's cities into the hint of its fold and
the test still reads the row. The app is right; with that one line read from the hint the whole step passes. Given to
the general interface, whose list it is.
At `9d3f6fe1` (23:05 UTC; the globe to D1014, Map Studio to D4018 in it): type check, build, 2,156 of 2,156.
At `d0fc9367` (23:29 UTC; Star maps' L4 in it): the very code its session tested, by its own count 2,168 of 2,168; not run again.
At `ddf2d87c` (23 December, 00:15 UTC; Borders' step 6 in it): 2,199 of 2,199 by the count of that area's main session.
At `86e9872c` (00:37 UTC; Star maps' L4, Borders' step 6 and the globe to D1016 together): type check, build, 2,202 of 2,202.
At `0eaaa95b` (02:08 UTC; the globe's D1017 and the new Timeline page, D685 and D686): type check, build, 2,215 of 2,215.
At `8d41a0c1` (23 December, 07:27 UTC; all of the globe's step 2, Map Studio to D4020, Borders' step 7a, Disasters' step 5, the
timeline's List): type check, build, 2,316 of 2,316 (in four shares side by side: 9 minutes, the planets' tests the longest).
The Timeline page looked at, full and empty: very good; sent back, small: the cursor is not in the empty page's box when it
is opened by its tab.
**The long test lags behind**: of the first 40 steps of `workflows.e2e.ts` some twenty fail with any area's work (Borders'
finding): old names of buttons, most of them. Given whole to the general interface (00:20 UTC), step by step: the test
changed where the app is right, the app mended where it lost something. To be green before the next join into `main`.
**Green, whole** (23 December, 14:40 UTC, its word and its page: 154 of 154 steps; the galaxy step in the run before; also the basic test, the
desktop app's, the star maps' and the towns'; D693). Not run since two of its lines were changed: `e2e/galaxy-studio.e2e.ts` (told to Galaxy).

**The other allowance runs low too** (23 December, 07:40 UTC): the records of the sessions show a warning on the weekly allowance
(how much is left is not said); it is new on Thursday, 08:00 UTC, as well. At that moment three sessions run: Borders' step
7b and Galaxy's round 7, whose main sessions know it (their reminders say so), and the general interface, told: push every
quarter hour, finish the part in hand first, keep the page true. All the other branches are pushed and at rest.

**13:40 UTC the same day**: nobody was stopped, everything is pushed. The joined copy at `da14d0a8` (Borders finished, the timeline
whole, steps 1 and 2 of the galaxies' new look, which no screen uses yet): build and type check fine, **2,371 of 2,371 tests**. Borders' overhaul is
through step 7b (D9014 to D9024); its main session's last check found two old faults more, so there is a step 8 (since 14:15 UTC: a length told by
hand lost in films beside other land; flags and patterns that do not move with the border). The general interface runs its long browser test through once more. Galaxy builds in the
app: steps 3a and 4a of eight under way. The user, asked whether Galaxy should pause to leave more for the other two: "Nah it's fine".

**20:20 UTC the same day**: nobody was stopped, everything is pushed. The joined copy at `7a526ba4` (Borders' step 8, parts A and B, D9026 and
D9027; Galaxy's steps 3a and 4a behind its switch): build and type check fine, **2,404 of 2,404 tests**. Still running: Borders' last look at the
whole (its main session judges), Galaxy's step 3b. The user has been asked twice whether the globe gets the stronger colours, and once whether
their app is to be updated on Thursday (the join into `main` and a Mac build): no answer yet, so neither is done.

**24 December, 04:20 UTC**: Borders is finished by its main session's word and its page (D9000 to D9033, joined at `6bcdb075`; all 2,443 tests by
its count). Galaxy: steps 1 to 4 of eight done, step 5 under way; **new Milky Way maps have the new look in the joined copy since 00:44 UTC**
(D3015), and nobody has yet seen it on a real graphics card. Before a join into `main`: ask Galaxy's main session whether it is fit to go
out as it is, or whether the switch goes back for that build; and test the joined copy whole.

**What came after the switch** (19:16 UTC; for the main sessions to judge): Star maps `110509a9` and what L4 made
since; the globe `746885f8` (mostly made before the switch, saved after it), `0968c0ca` and on; Map Studio all after
`bd6fd7f8`; disasters `c6a133f3` and on. Nothing was taken back: a step back to the last save would also lose the
globe's own work since 16:42 UTC. A single piece can be taken back by itself if a main session judges it so.

**Looked at in their place** (for the main sessions to look at again):

- **Globe, step 2, heat** (D1007 to D1011; 22 December, 21:55 UTC; its sheets, and a lava world made in the app, the joined copy at
  `1995fc79`). Good, nothing goes back. Its open points since then, D1012 to D1014 (23:20 UTC; the Mongol
  example played on the globe, two planets opened): good. The map on the globe follows the date and history as it plays; an own
  planet with nothing drawn on it opens in "Photo" (the session's rule, wider than mine; agreed to, taken back below); never another planet's
  picture meanwhile (the Earth did show on own planets, on a slow card). Asked for next, if it stays small: borders on their way
  (D9006) also on the globe. **Step 3, clouds and
  air, waits for the main session**: the session read "Continue on max effort" as the user's go at 21:44, but it was typed at
  19:25:39, with the change of model, and had waited behind the running turn. It prepares step 3, builds nothing of it.
- **Map Studio, satellite colours of planets** (D4014, D4015; 22 December, 22:00 UTC; its sheets and full-size pictures). Good, the best
  beside the Earth so far. Asked for and done (D4017): a pole that never thaws is white on a world with seas. D4016 (a world of
  bare rock keeps its own colours) and D4018 (no green tints on a dead or frozen world as it opens): good. For the main session,
  four points on the area's page (the frozen sea's straight end, smooth tubes on high dry land, a dry world's land in steps
  and flat greys in detail, a lava world's wavy edge), and the app's own look has the same brown pole (D261, a planet's stage).
- **Globe, D1015 and D1016** (22 December, 23:55 UTC): airless worlds grey, borders moving on the globe as on the flat map:
  both good. **Sent back: which own planets open in "Photo"** (D1013). The control room had agreed to all bare ones (22:14)
  without having seen them large; seen large, wrong for now. Seven worlds in both looks beside the Earth by day
  (`docs/research/control-room/globe-opens.jpg`, `.mjs` beside it): with air and no glow, "Photo" loses rivers, shallows and
  relief, a third is dark, the frozen world opens brown and green, the gas giant's brown bands purple. The air is right (the
  real Earth's sea is as pale); the Earth is rich by its clouds and its ground. Asked for: "Photo" only where the ground may
  glow or there is no air, "Your map" for the rest as before, until step 3's clouds are in; then judged again on that sheet.
  For step 3: a quick planet's air is the Earth's, whatever its kind (the gas giant's purple).
  **Mended** (`0581b56b`, joined 00:20 UTC; looked at again at `86e9872c`): six kinds opened, each as the rule says; a lava world
  at full size, smooth. The script opens each kind in a browser of its own now (one planet's look had carried over to the next).
- **Globe, D1015's second part, D1017 and step 3's brief** (23 December, 02:00 UTC): bare rock in its own hue, and a dry world's air as
  deep as it is (8 km for 48, no violet): both good. The brief can be started from: by my eye too its trial's clouds make
  "Photo" the richer look. Its patch for ozone by oxygen: asked for now (a Mars-like world loses its violet rim; nothing worse).
- **The whole globe is paler than photographs, the real Earth too** (found holding step 3's NASA pictures beside the app's Earth;
  `docs/research/control-room/globe-contrast.jpg`). My "the air is right" above only compared the app with itself. Clear sea
  89 108 141 in the app, 34 48 65 in NASA's (EPIC); a plain display of the app's very light would give 64 78 104, so a good part is
  the film curve (AgX with a contrast of 1.12; it is made to be followed by more). Tried in a copy: contrast 1.35 with colour
  1.4 (the sea too blue); **1.6 with 1.1: clearly deeper**, sea 51 69 104. It dims the city lights and hides the Milky Way: their
  light must rise with it. What is left is the light itself: the desert as bright as thick cloud (0.92; NASA's 0.33), a blue veil
  over land. Not built: a prepared trial asked for, for the main session to judge **before** step 3, whose pictures go
  through the same curve.
  **The trial** (D1019; 03:45 UTC; its sheet, `docs/research/globe/overhaul/step3/light.jpg`, looked at row by row): clearly better by day,
  beside NASA's picture of the same minute nearly the same; "Your map" much nearer the map; the night as today. It found
  three plain faults beside the curve; the first (the ground counts its own light as the sky's) read in the code here: so it
  is. To be better before it goes in: the day's edge (the photographs have orange under the blue, the trial hardly any, and
  the Sun a larger white blob than today), a dry world's lemon sand. Shown to the user, whose choice it is; nothing built before.
  **The user's answer** (24 December, 07:47 UTC, to today's Earth beside the trial's): **"Stronger colours"**. It goes in first, before step 3.
- **For Map Studio, on Thursday, seen on the way** (old faults, nothing built): a quick barren moon and a quick gas giant have
  blue rivers on their flat maps (`climateOf` knows both as `barren`); a quick frozen world is white by its palette but, by its
  climate, bare land within 30 degrees of its equator ("Photo", the satellite colours).
- **For Map Studio, a fault of D4015 and D4018** (found by the globe, checked here): `ownRock` and `tintsMeanwhile` read the
  heat of a planet with its seas still in place. An Earth-like planet at 0.6 to 0.9 of the Earth's distance, dry and at 61 to
  0 degrees, counts as rock baked dry (1,729 to 1,362 degrees): no satellite colours, lava's tints as it opens. The way
  out: `asItIsNow` (D1017). Asked of the session that made them.
  **Mended** (D4019, joined at `29b78184`, 04:00 UTC; 2,233 of 2,233 by its count; its sheet looked at): deserts now, grey as they
  open. **Found by it, on every planet**: once the land in detail is made, "Colouring the land in detail… 85 %" stays under the
  map until the project is opened again (`endColouring` compares the settings' object, made anew each time). **Mended** (D4020,
  joined at `d2b14b51`, 04:50 UTC; 2,237 of 2,237 by its count; its picture and its code looked at): good. It is in `main` too, since D502.
- **Star maps, L4, Deep space in 3D** (D6013; 22 December, 23:30 UTC; its pictures beside the design, both maps' views, the
  flight). Very good, nothing goes back. By its own word: speed on a real card not measured; low down the foremost veils
  softer and bluer than the design's; shots, exports and posters still draw plain space with dots (L5, for the main session).
- **Disasters, step 5, part B** (22 December, 22:20 UTC; `claude/disasters` at `c7372d68`, not joined yet; the drought at 3,000 and
  500 km, days 30 to year 55, and six other kinds in Realistic). Good, the best of this area so far; the drought sent back
  after step 4 is one area with one outline. Sent back, small: a loose loop beside the outline now and then; Realistic shows
  nothing of a drought on day 30; a volcano's smoke does not widen downwind.
  **Step 5 whole** (D13006, D13007, joined at `8d41a0c1`; 23 December, 07:30 UTC; its ten sheets, and last evening's 45 pictures
  taken again at the same places and days): very good, nothing goes back. All three things sent back are mended. For the
  main session, by the step's own word: 1,000 at once 104 to 291 ms in software drawing (mark 60); a volcano at sea has no
  glow; flat plates on a great cloud's shaded side from very near; a set spread over days shows nothing in the first
  moments of its play. Of the two faults it saw in the map itself, Portugal's straight edge is the land (a real fault valley at
  8.4° W: in the raw heights too); the light rectangle off southern Italy is a fault of the Earth's heights: next line.
- **For the Earth area: the sea breaks off in straight-edged blocks close in** (in `main` too, since the finer heights came in; seen in the
  app off Croatia and southern Italy, `docs/research/control-room/sea-blocks.jpg`). The finer height tiles give the sea 0 m
  where their land data covers whole squares of a degree; the coarser ones have its depth. On 5 of 43 coasts tried
  (`sea-tiles.py` beside it): Croatia and Norway nearly the whole sea, Bangkok a fifth. Cause and way out on `earth.md`.
- **General interface, the timeline's List** (D688, D689; 23 December, 07:36 UTC; the Mongol example, and an outline written by hand at
  1,916 and 1,280 wide): very good, clear and calm; the Story beside it too. Two small wishes sent: the years shown in the
  bar over it are cut off ("26 Feb 2032 – 9 Apr 203"); while an outline is written, the years beside it show some six
  weeks round the last line only, so of seven events one is seen.
  **The timeline whole** (D690 to D692, the last three stages, joined at `da14d0a8`; 23 December, 14:05 UTC; the Mongol example and
  an outline of seven events, at 1,916 and 1,280 wide): very good, nothing goes back. Both wishes are in. History's timeline
  under the map reads like the page; the List under its types; the charts, as a line and as a timeline. One small wish passed on: a chart
  writes an event of 1 June 2034 as "Jun 2034" beside "26 February 2032".
- **Disasters, step 4** (D13005; 22 December, 20:00 UTC; in the app at 1,916 by 1,118, `claude/disasters` at `4685de6a`).
  Good: nothing on the sea, a drought at its full, the coasts, the brushed hundreds. **Sent back, to step 5** (it has
  the files in hand): a drought's first year and last ones. It comes as loose patches far from its sign, and as a
  Symbol every patch and hole has its own outline; the approved picture `design-6-drought-coast.jpg` shows one area
  from the middle with a soft edge. Passed on, small: by Athens a fire still gets over to the island, by the narrow
  water at Chalkis (water under 1.2 km is crossed; to be seen only with the detailed heights). Open, by the step's own
  report: a large crater is a lake from the moment it strikes; a new moment of 300 droughts takes 1.0 s in software
  drawing (0.5 to 0.7 before). Its 2,101 passing tests are its own count; not run again here.

### D12002. A twelfth area: disasters and effects on a map (22 December 2026)

The user asked for one more area: "disasters and that sort of stuff, like nuclear bombs and those kind of
effects", to add onto an Earth map, and not the effects of the Looks page (first heard so, then corrected by the
user). Branch `claude/disasters`, page `docs/streams/disasters.md`, numbers D13000 to D13999, a parent session.
Until now disasters were no area's. **Whether it gets in the Earth area's way** (the user's question; read in the
code): little. Disasters have files of their own and draw over the ground without changing it; they meet the
Earth's files in two places only (the terrain's maths that `fields-gl.ts` takes from `terrain-gl.ts`, and the
heights that spreading conditions read), named on both pages. **Where it does meet another area**: Looks, whose
plan's step 3 (the nuclear detonation's looks) was agreed before; it stands, and the new area keeps clear of the
strike's drawing while that step runs. Corrected on the way: `fields-gl.ts` draws conditions, not fronts, and was
wrongly on the Borders page (that area had not started).

### D12001. The user's answers on the areas; the old branches stay until the user deletes them (22 December 2026)

Asked after D12000, the user said: "maps of the solar system and solar system map are the same thing" (area 5
stays one area); the map making studio is "the map studio, and also just map making in terms of actual terrain and
stuff in general" (area 4's page says so now, with where it meets the Earth area); and to delete the eight older
`claude/` branches (blissful-ride, epic-hawking, gallant-thompson, nifty-pascal, side-17968754092507,
upbeat-ptolemy, youthful-lovelace, youthful-ride), each 0 commits ahead of `main` by GitHub's count. Deleting was
refused from a session, both by `git push --delete` and by GitHub's interface for programs (403: writes of that
kind are not let through): the user deletes them on GitHub's branches page. Not tried again. The main line's
session took the joined copy in by the new rules on its own (D661), the first join made under them.

### D12000. Many areas at once: a branch, a page and a session for each, the joined copy between them (22 December 2026)

**Why.** The user is about to work on ten areas of the software at the same time, each a major task of many
sessions, with general interface work and small things of their own beside them, and wants none of it to get in
the way of the rest. Until now every session worked on the one branch `claude/new-features` and wrote into the
same three records.

**What was found (read in the repository, 22 December).** Of the 960 files in `src/`, `test/` and `e2e/`, about 620
belong plainly to one of the ten areas by their names and folders; the rest are the frame every area sits in.
The eight older `claude/` branches hold nothing `main` lacks (GitHub: 0 commits ahead each).
Three things would have collided for certain: every entry of `docs/DECISIONS.md` is put in at the same place
(newest first); every session takes "the next number" from `CLAUDE.md`; and two branches that each raise the
project file's format number pass their checks apart and break kept projects together, which happened once
(D482). A push without `[skip ci]` to any `claude/` branch starts the Windows and Mac builds.

**What.** `docs/STREAMS.md` (the rules), a page and a decisions file for each area in `docs/streams/`, and
`docs/streams/CLAIMS.md`. Ten new branches from this commit, named after their areas; `claude/new-features` stays
the joined copy, and the general interface work and the user's small things work on it directly. Each area has
its own block of a thousand decision numbers and keeps its records in its own files, so no two areas write into
the same record. An area takes the joined copy in before each step and joins each finished, checked step into it
by itself: the areas stay close, and each meets a conflict while it is small and with its own work fresh.
`CLAUDE.md`: the pointer to the rules; its planet paragraph "Tried and not kept" moved word for word to
`docs/research/planet-realism/NOT_KEPT.md` to keep the file under its 2,300 words. A parent session for each
area, made idle: the user gives the tasks.

**What was measured.** The starting point of every branch passes the fast checks: the type check (53 seconds),
the build (3 seconds), `npm test` (1,612 tests, none failing, 8 minutes 48 seconds). The whole history fetches in
10 seconds (971 commits, 292 MB): a session's first copy holds 50 commits, too few to merge by.

**Considered and not chosen.** All areas on the one branch (every push refused by another's, every check run on
ground that has moved). The areas apart until the user asks for a join (weeks of drift in the app's state, the
map view and the style sheet, met all at once). A control room that makes every join (it would settle conflicts
without knowing either side's work). One decisions file merged line by line (entries of two areas interleave).

**Not checked.** No two sessions have yet run the join at the same moment; the rule for a refused push is the
standard one, untried here. What is whose was read from names and first lines, not from every file: an area's
page is corrected by its own sessions as they find otherwise.

### D12006. Map Studio's small faults: what is left, and where it belongs (24 December 2026)

The round (D4021 to D4024) looked at here in its pictures: accepted. Left for Map Studio's next task, not started (the user has been told):
- The brown pole in the app's own look: a step of its own in the planet's stages (the plan is in D4024; kept planets must not change).
- A quick moon's plain map is one green sheet; a planet of the first calculation given no water is one white sheet.
- A quick Ice and a quick Volcanic planet's land is dark rock in the satellite colours, where their map has ice and red ground
  (found by the globe, `docs/research/globe/overhaul/step3/3-seven.jpg`): they open as "Your map" there until it is mended (`PHOTO_LATER`).
- The Planet Studio has no control for methane, oxygen or argon (reported by the globe, D1065 to D1074), so a world with
  Titan's orange haze, which the globe can draw, cannot be made by the user.
- A dry world opens in grey, then turns to sand: needs a palette in the Earth area's `look.ts`; that area has not begun.
A planet's snow (smooth land under it) and the frozen sea's straight edge (the temperature model) stay with the open things of `CLAUDE.md`.

### D12007. Faults the globe found outside its area (25 December 2026)

**Done** the same day: the Solar system's (D5002 to D5004) and Map Studio's (D4025 to D4031), the General interface's small pictures with them.

**Given out** (the user, 25 December: "Fix the mistakes"), to two sessions on the second model: "Solar system · small faults" and
"Map Studio · small faults of the Planet Studio" (with what D12006 left: methane, the quick Ice and Volcanic planets' colours, and the
small pictures that give up). The stars' list waits: only before the app is sold.

Found by the Globe's main session (24 and 25 December); seen here in its records only, nothing measured again. Each waits for its
area's next task.
- **Solar system**: Jupiter's moons stand at wrong places on its map: Io 88 degrees off, Europa 37, Ganymede 99, Callisto 5 (the
  starting angles in `src/space/solar.ts` belong to 10 August 1976; the right working-out: D1110).
- **Solar system or Map Studio**: a star or body changed in a solar system does not change the linked planet's own description
  (its light, its year).
- **Map Studio**: a moon made in the Planet Studio cannot be set to keep one face to its planet.
- **Map Studio**: while a quick planet is made its map is bare sea and says nothing. An export or small picture of a planet's map
  not yet shown since the app opened is shaded a touch differently near the poles (D621).
- **General interface**: small pictures of simulated planets and of the Earth's past give up after 3 s (read in the code, not tried).
- The Globe mends two of Map Studio's holds of the page itself (quick planets, D1165; `mapRivers`), with the control room's leave,
  as Map Studio's main session is at rest: results byte for byte the same.
- **Map Studio**: the Planet Studio has no control for a second star, though a planet's description can hold one and the globe
  shows it (D1120); only an own solar system reaches it.
- **Solar system**: in an own solar system's map "+ Star" is half covered by the ≡ button (reported by the Globe's step 5b, not tried).
- **The flat map's drawing (Map Studio), not given out yet**: "Your map" on a planet's globe holds the page some 4.5 s in one piece
  (software browser; D1167): the flat map drawn as one picture.
- **Star maps**: a star as bright as a real quasar seen close (magnitude -26.7) breaks Deep space's dust, a black square round it;
  the star's own field stops at -10, so no user meets it today (found by area 13, `docs/research/space-objects/fault-too-bright-star.jpg`).
- **General interface**: the Export page of a project without shots tells of a "+ Shot" button that stands only on the Shots page
  (`Presentation.tsx`; found by Galaxy, 26 December).
- **Earth maps**: the finest coasts are got ready in one piece soon after a start (0.1 to 1.1 s; `readySteps` in
  `src/render-engine/basemap.ts`), which holds the page up (found by Galaxy, 27 December).
- **Globe**: the shore of Lake Hazen (Ellesmere Island, 81.8 N, 71 W) shows as a row of white dots on the 3D globe (D2002).
- **Before the app is sold (Star maps)**: the list of nearby stars (`data/stars/nearby-50ly.json`) is HYG's, CC BY-SA 4.0: share
  alike. The Globe proposes Wikidata's stars (public domain), as its sky uses now.
  26 December: the globe's own lists are all free now (D1188, `near-free-50ly.json`); left are the star maps' three: `nearby-50ly.json`,
  `hyg-50ly.json`, `hyg-100ly.json` (choices in D1188; kept maps hold their star numbers).

### D12008. A second Mac test build (25 December 2026)

**Why.** The user, 25 December: "Make the Mac app now". **What.** Run 51735215662, of `26e37310` (the joined copy as it stood; `main` not
moved: not asked for), green: the desktop app's own test and the globe through the Mac's graphics; its pictures looked at. Type check and
all 2,614 tests pass on the same state. The installer 202 MB, kept 30 days. **In it since `3591af10`**: the star maps' looks and dust by
hand, the disasters' overhaul, the globe's light, air, clouds from afar and own sky, galaxies from the side. **Switched off in it**: clouds with
height (D1084), the studio's new galaxies. **Not checked**: the user's own Mac: speed of the star maps in 3D and of big attacks on the globe.

### D12009. A third Mac test build (25 December 2026)

**Why.** The user, 25 December: "Make the Mac app". **What.** Run 51772731523, of `6b763958` (the joined copy as it stood; `main` not moved),
green: the desktop app's own test and the globe through the Mac's graphics; its pictures looked at. Type check and all 2,688 tests pass
on the same state. The installer 202 MB, kept 30 days. **In it since `26e37310`**: two and three suns, clouds with height (ready 1.3 s after
the eye comes close, on GitHub's Mac), the pauses at quick planets and rivers gone, the small faults of D12007. **Looked into**: Earth's
small picture was empty in one of its photographs: taken too early (it comes 1.3 s after the map is made, as before). **Not checked**: the user's
own Mac. **Not in it**: moons and rings on the globe, the Galaxy Studio's new galaxies (switched off).

### D12010. A Windows installer (25 December 2026)

**Why.** The user, 25 December: "Ok make the windows build". **What.** Run 51854305462 (the installer with the short checks), of `d6f4652a` (the
joined copy as it stood; `main` not moved), green: city maps, the desktop app, the globe through Direct3D; its pictures looked at. Type check
and all 2,746 tests pass on the same state (Linux). The installer 202 MB, kept 30 days. **In it since the Mac's `6b763958`**: moons,
rings' light and eclipses (5c), own solar systems on the globe with flights (6b), the small pictures of new Milky Way maps.
**Not run**: the long Windows suites. **Not checked**: a real Windows computer with a graphics card.

### D12011. A thirteenth area: objects in space (26 December 2026)

**Why.** The user, 26 December: things placed in space that are no star system (black holes, pulsars, quasars, wormholes, own stations
and great structures), across several areas, "help me plan it out"; then "Start the planning". **What.** Area 13, `claude/space-objects`,
its page (the user's words and the first sketch on it) and D14000 to D14999. A main session on the second model at `max`, planning
only: a plan with pictures for the user; nothing built before the user's yes. Building later goes map side first (the Solar system's
and Star maps' areas are at rest), the globe's part after the Globe's own steps.

### D12012. The globe's overhaul is done; `CLAUDE.md`'s line (27 December 2026)

The Globe's main session reports all ten steps joined (`a884a4fb`, D1000 to D1254; its Windows check 52035659134 seen to have passed by the
control room; 2,850 tests by its report). `CLAUDE.md`'s line on the globe says so, and that clouds stay still (the user, 25 December, by
the Globe's page). `main` is not moved: the Globe asks the user; the join is the control room's, on the user's word.

### D12013. A Mac app with everything, and a fault its check found (27 December 2026)

**Why.** The user, 27 December: "ok everything is done, make the mac app with everything". **What.** Run 52059741480 of `c8b8186a` (the
joined copy: the globe's overhaul to D1254, the galaxies to D3030, area 13's plan). The installer was made (artifact 17956127861). **The
run is red**: of the globe's check through Metal two parts failed, each after waiting 240 s: close in under a moon's shadow, and under one
of the two shadows of a moon of two suns, the clouds with height were "not drawn by its own programs" (`inventedBallsDeep`,
`inventedSunsBallsDeep`); Metal makes those programs in 0.5 s, the renderer never drew by them. The same parts pass on Windows. Given to
the Globe's main session. Everything else passed; all 56 pictures looked at on two sheets (the flight, the way out to the star map and
the galaxy and home, rings, two suns, eclipses from afar, the real Earth in an own system: as they should be). **Checked here** on the
same code: type check clean, 2,868 tests pass. Not tried: the user's Mac, a real card, the new galaxies' speed through Metal
(`mac.yml`'s `galaxy` run, started by nobody).

### D12014. The Windows app with the solid galaxies and the globe's new camera (28 December 2026)

The user, 27 December: "yeah, just the windows app for now". The same had been asked of Galaxy, whose run 52190079301 of the same commit
(`af93e2b3`: globe to D1257, galaxies to D3032) was green first: its installer is the one given (artifact 18008596439, kept to 26 January).
The control room's own run 52190174858 was a double and was stopped. **Checked**: that run's steps (city maps, desktop app, globe through
Direct3D) all passed, its 82 pictures looked at on one sheet; here type check clean, 2,897 tests pass. Not run: the long Windows suites.
Not tried: a real graphics card. Galaxy carries its step 9 on until 28 December, 06:57 UTC: not in this installer.

**After (28 December).** This installer has two faults in galaxies on a real graphics card, mended since (D3035: close in, false dark cracks
and dust in the wrong places; D3036: now and then a galaxy that stays coarse). GitHub's Windows machine has no card, so its green checks could not
show them. The Mac app of D12013 has not got D3035's. The next installer comes on the user's word.

### D12015. The Mac app with the city lights and the mended galaxies (28 December 2026)

Asked of Galaxy by the user ("build the mac") and made there: run 52287802328 of `66e0087c` (galaxies to D3039, globe with the city lights to
D4035), green (seen here), installer artifact 18047502360, kept to 27 January. By Galaxy's report its 60 pictures were looked at and
2,930 tests pass on that code. Not tried: the user's own Mac. No Windows app was asked for: D12014's still has the fault of D3035.

### D12016. 2D galaxy maps: whose files (29 December 2026)

Galaxy's plan (D3040, `docs/research/galaxy-map-2d/`, on `claude/galaxy`) waits for the user's choice of designs. When it is built it borrows
the star maps' border engine (`generateBorders`), whose limits are in light-years: area 6's file. Galaxy may add an optional scale there, with
nothing passed giving the same borders as today (a test), and says so on the star maps' page; no session of area 6 is at work.
