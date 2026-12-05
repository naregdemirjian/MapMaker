# Map Maker: how to work here

This file is read at the start of every session. It holds the user's standing wishes and the working routine, so
the user never has to repeat them. Keep it short and true; change it when the user changes a wish.

## Where things stand

- **The work is on the branch `claude/youthful-ride-mvbzzt`** (`claude/gallant-thompson-8dh80i` is behind it since
  D345; `main` is old). Base your work on it, or start the branch you were given from it and name it here.
- **This file is the start. Do not read the long documents whole** (`docs/DEVELOPMENT.md` is 45,000 words,
  `docs/DECISIONS.md` 180,000): search them for the part in hand, and look an entry up by its number before
  trying a thing again. **The next number is D346.**
- No pull requests unless the user asks.

**In the app now**: tectonics stage 14, features 2, relief 9, palette 2, the ground's version 6.

**Speed of the land in detail (D345)**: the same land to the last bit, 1.6 times faster on three workers; **on the
user's computer (Ryzen 7 3700X, 12 workers) about 3 minutes where it took half an hour**. The model's core is
WebAssembly: **change `lem.ts` or `erode.ts`'s routing and you must change `detail/wasm/lem.c` alike and run
`scripts/build-lem-wasm.sh`**. Time things in the app (`kit/speed.e2e.ts`), nothing else running. **To mend with
the next build**: the note "Today's land in detail" ignores the mouse (`.map-hud`), so its pop-up never shows.

**The user's choice of 5 December (evening): stage 3 (colour from causes, `PLANET_REALISM_BLUEPRINT.md`) next, then
one pass of optimising at the end.** First find what of stage 3 is left (D341 and others did parts).

**The planets beside the Earth** (16 planets; the Earth in brackets): land 30 % (29); islands for each 100 million
km² of land 214 (332; 248 without the shapes its ice age made); the two greatest lands 72 % of the land (54);
coasts smoother; rivers of 1,000 m³/s 736 km for each million km² of land (1,314); large lakes in the app about
the Earth's away from its ice (count lakes the app's way, D338: the bench shows three times as many).

**Open, with what each needs** (none has a known cheap mend):

| What is missing | Known cause | Entry |
|---|---|---|
| Small hilly islands by the shore (some 60 a planet) | the land by the sea has no structure at 20 to 100 km | D324 to D326, D336 |
| The ice age's islands, fjords, lakes (a quarter of the Earth's) | no ice that carves; land has no valleys for it | D327, D329 |
| Great rivers half the Earth's | continents climb steadily inland; rain in the wrong belts | D339, D340 |
| Trenches too many at sea, too few at continents' edges | no rule found; costs no islands now | D307, D331, D332 |
| From space: no grain within a kind of land, little shading by relief | the land is smooth | D341 |
| Lake shores straight in places | the water's 20 km cells | D338, D342 |
| Close in, the sea floor has straight lines and wedges (atlas colours) | the foundation's cells, trenches as strokes | D344 |
| Seas 2 to 5 °C too cold in the northern subtropics; the ice age hardly grows ice | the temperature model | D340, D327 |

**Tried and not kept** (do not try again without a new idea): ranges squeezed up along trenches (D305); the sea
behind an arc, four forms (D322, D329); rivers filling gulfs (D326, `gulf-final.patch`: a more solid look, offered
to the user, no answer yet); a truer shelf, sharper cells (D324, D326); ice carving, three ways (D327); more
plumes (D334); unclaimed cells as sea floor (D331, `holes-final.patch`: true, no gain); more arc crust on
continents (D332); wetter interiors (D339); nineteen settings and four structures of the rain model (D340,
`rain-trials.patch`); rifts on land (D329: adds little). The patches are in `docs/research/planet-realism/scripts/`.

**Lessons that cost much to learn**: a rule of the plate history that looks right at the cells can break the
plain view (D305); a number can like a wrong look (D312): **the user's eye outranks it**; islands and rivers fall
steeply as the land's share rises (D331); what is seen in the app is the judge, and looking there found three
plain faults in an hour (D337, D338, D341) where long studies of the foundation found none to mend.

**The user's choices**: phase 3 before phase 2 (1 December 2026); the smoother coasts of D313 (2 December);
islands and coasts next (3 December); **results must be worth their usage (4 December: see "Usage")**; **5 December: the gulf
rule left out; rivers on the map get small bends drawn by lot** (the user's choice, knowing they are made-up
shapes against D194: a change to how rivers are drawn only, so kept planets show them too).

**The plan to the end of the planet work (proposed 4 December 2026, after the user asked for the fifth of the
work that gives most of the result; three steps, then stop):**

1. **(Done, D342: lake shores rounder, no dotted islands.) Plain faults seen in the app, mended together** (one step, one run of the checks, one Windows build): look
   through a planet's views beside the Earth's; lake shores straight along cells; whatever else is plainly wrong
   and cheap. Nothing that needs a study.
2. **(Done, D343: valleys from 200 km² at 5 km; a fifth fewer lakes in the app.) The land's small relief, one bounded try**: hills and valleys of 20 to 100 km from causes. It is the one
   thing most of what is missing waits on (grain and shading from space, wrinkled coasts, small islands). A proof
   on the Earth test first, two trials at most. If the proof fails it is dropped for good, in ten lines.
3. **(Done, D344: rivers' small bends drawn by lot; four planets photographed beside the Earth.) Close.** The
   work on the planets' shapes is done: start nothing more on it unless the user asks.

**Dropped, knowingly**: the ice age's shapes; a new rain model; great river basins; trenches at sea; the seas'
temperature; more hotspot groups; the supercontinent event's mark.

## The user

- Not a programmer, and reads little. **Short answers in plain words.** The result first; a list or a small table;
  no jargon, no file names or function names unless asked. A status update is one sentence.
- For anything that is seen, **send pictures** (before and after, beside the real Earth), not descriptions.
- Say plainly what was checked and what is a guess. Promise nothing that is not checked. Report faults found, also
  ones not asked about.
- Never remove or break a feature. Planets and maps kept in a project never change by themselves.
- Ask only for decisions that are truly the user's; otherwise recommend and carry on. Do not stop early.
- When asked a side question, answer it shortly and carry on with the work.
- Private: the user's name, email and project are never sent to outside services. No secrets in commits.

## What the user wants from planets

- Invented planets that pass for real ones, in the satellite view **and in the plain view** (land, sea, coast,
  rivers, lakes), from physical causes: plates, erosion, climate. The foundation matters most.
- No made-up texture to fake detail (D194). No shape without a cause in the planet's history.
- Only what helps on the test against the real Earth is kept; what was tried and not kept is written down.
- Planning before building when the work is large or uncertain: measure first, say what is known and what is not.

## The routine

- **Small steps; commit and push after each one.** Every step: tests, a decision entry in `docs/DECISIONS.md`
  (why, what, what was measured, what was tried and not kept), `docs/DEVELOPMENT.md` brought up to date.
- **Fast checks on every part**: type check, `npm test`, build. **The long suites** (`sh scripts/check-all.sh`, about
  an hour) only when a part changes the interface, and at the end of each step.
- **One Windows build per step**, on its last part, and it must end green. Earlier parts are pushed with
  `[skip ci]` in the commit's title. The build starts by itself on a push that touches code, or by hand:
  `gh api -X POST repos/naregdemirjian/MapMaker/actions/workflows/windows.yml/dispatches -f ref=<branch>`.
  A new push cancels a build that is running: **do not push code while one runs** (documents alone start none).
  Watch it with `gh api "repos/naregdemirjian/MapMaker/actions/runs?branch=<branch>&per_page=3"`.
- Only `gh api` works here (no `gh pr`, `gh run` and the like).
- Never commit `e2e/_*.e2e.ts` (scratch interface tests; ignored by git). Never use git commands that throw away
  work that is not committed.
- When the working tree is in flux, run checks on a snapshot (`git archive HEAD | tar -x` into a scratch folder,
  the changed files copied over, `node_modules` linked, `data/` copied) and commit exactly what was checked.

## Usage (the user's wish of 4 December 2026)

Results must be worth what they cost. Of nine steps before that day, four were long studies that changed nothing.

- **Prefer work whose result is seen in the app.** Before any study say in one line what a user could see from
  it. A study gets a budget set beforehand: two trials. If neither moves the mark, stop and record it in a few
  lines.
- **Short records.** A thing not kept: ten lines (what, the numbers, why not). A thing kept: under forty.
- **One run before, one after.** Fix the planet, the places and the sizes before photographing or measuring.
- **Several small changes, one step**: one run of the long suites and one Windows build for them together.
- **This file stays under 2,300 words.** The history is in `docs/DECISIONS.md`; here only what the next session
  must know.
- Wait for long runs in the background with one long wait, not many short checks.
- **A new session for each step.** A long session reads its whole past again and again; this file holds what
  a new one needs.
- A change to looks alone (colours, lines on the map) needs the Earth test and one planet in the app, not 16
  planets through the chain. The bench is rebuilt only when something must be measured.
- Not worth doing: anything that takes hours for a difference a user would hardly see.

## Working fast

- Long runs (suites, benches, Windows builds) go in the background; carry on with other work meanwhile and wait
  with an `until ...; do sleep 60; done` loop, not by polling by hand.
- Measure before changing, and set the pass marks from the Earth before trying anything. Then one change at a
  time. No long rounds of tuning: if a few tries do not move the mark, stop, record it, and think again.
- Do not work out again what `docs/DECISIONS.md` already records.
- The scratch folder fills the disk's allowance (it stopped a suite once): delete old snapshots and bench outputs
  that are done with. Give `rm -rf` plain paths, not shell variables.
- Heavy test files one at a time (`--test-concurrency=1`) if memory runs short.

## Planet work

- **One planet says nothing.** The plate history is chaotic: the same seed with a setting a twentieth different is
  another planet, and Node and the app make different planets from the same settings. Judge every change on 16
  planets, before and after, and on the Earth as test planet. Look at looks in the app; measure in Node.
- A change to the laws is a new version of its stage, so kept planets stay as they were (the tectonics stage is 14,
  the relief's version 8; D269). Colours are not kept: a kept planet's look from space follows the app's (D341). A relief kept by a version before stays in use (D308). New laws of the plate
  history are for the second calculation's worlds with water only (`weldOf`, `graded`): every other world keeps
  the laws before, and a pinned history proves it.
- **A rule of the plate history is judged on the plain view through the whole chain** (16 planets, `chain.sh`,
  `measure.py`), not at the cells alone: D305 looked right at the cells and broke the continents up again.
- **Sixteen planets are too few to tell two rules of the plate history apart** (their middles wander by a land
  mass): use 64 at the foundation's cells (`scripts/phase1/p1.sh`, 2 minutes), then 16 through the whole chain.
- Do not edit `src/` while bench runs are queued (each run reads the sources when it starts).
- A plate is what moves as one: the history numbers welded plates apart (D299). Count them by their motion
  (`scripts/phase0/world.ts`).
- The water of a planet at 5 km takes 6 GB of memory: one at a time, and nothing else heavy beside it.
- **Coasts, lands and rivers are judged first on the real Earth's land through our relief, beside the real
  Earth** (D310; the user's wish): numbers and a picture of the same places (`earth1.sh` in D310's notes,
  `scripts/phase4/coastscales.py`, `mouths.py`, `sheet.py` with `REGIONS='110,5;15,42'`); then on the 16 planets.
  Nothing reasoned from the planets' numbers alone is built: D309's plan was, and the Earth test showed it wrong.
  (The Earth test overstates lakes: its cells' means hide the true gorges, D308.)
- **Looks are judged in the app itself too**: `kit/looks.e2e.ts` makes a planet there and photographs its three
  looks at three sizes beside the app's Earth (8 minutes). The bench's pictures draw the engine's water; the app's
  maps draw a planet's rivers by their own routine (D337) and its lakes from the water at 20 km (D338: a third
  of the bench's).
- **The measuring bench** is rebuilt in a scratch folder with
  `sh docs/research/planet-realism/kit/setup.sh <scratch folder>` (about half a minute; see the kit's README for
  what each tool does), and the Earth's mapped rivers, lakes and plates for the yardstick with
  `kit/fetch-earth.sh <scratch folder>`. The quick interface run of the planet steps: `python3
  docs/research/planet-realism/kit/make-quick.py`, then run `e2e/_quick.e2e.ts`.
