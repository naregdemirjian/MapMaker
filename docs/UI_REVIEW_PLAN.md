# Building the interface review: the plan (D486, 17 December 2026)

**Built (17 to 19 December, D494 to D622):** 1,999 points done, 15 not kept (each recorded), 3 open: starmap-89 (needs a look on the user's computer), planets-44 and start-92 (the Galaxy Studio, done in another session). All browser suites green (D620).

The plan covered every point of the interface review (D485, `docs/research/ui-review/`): 2,017 points
and 1,701 texts, the Galaxy Studio's 31 points and 28 texts included (added on 17 December, D493).

## What the user asked (17 December 2026)

> "Ok I want to implement everything. Now I want you to plan out the workflow of how we are going to implement all of
> the things on the pdf. If it needs multiple stages and stuff like that. And alongside that the effort and model for
> each one. Do not start yet"

## In short

- **Six stages, about 80 steps.** Each step is committed on its own and leaves the app working.
- **The shared parts come first.** Ten things recur on every page: the quiet small map, keeping work, where the keys
  go, Undo, messages, the "?" tips, room for the work, long jobs, the interface size, and the gestures. Each is built
  once, so the screens later use the same one.
- **Then the worst faults, then screen by screen.** The order is by gain, so stopping at any point leaves the biggest
  gains done.
- **Nothing is taken away.** What the review hides or moves stays one click away, where the review says.

## The stages

| Stage | What | Points | Steps | Model, effort |
|---|---|---|---|---|
| 0. Prepare | One work list of every point by screen and by shared part. Where two points disagree, choose and record it. A checklist of what is done. One script photographs every screen. | all | 1 | Opus 5.5, high |
| 1. Shared parts | The ten parts above (top ideas 1, 2, 4, 5, 8, 9, 11, 12, 17, 19, 21, 23, 25) and the eight "across the whole app" parts. Undo, keys and keeping work start from the Galaxy Studio's own (below). | about 255 | 10 | Opus 5.5, high. Undo, keys and keeping work: Fable 5.2, high |
| 2. Worst faults | The 68 faults rated a big gain that stage 1 has not mended and that are not done already (dead buttons, lost work, a city's Fill that finds no block, notes that pile up on the story line, the Galaxy Studio's 'Make one now' that only closes) | about 55 | 7 | Opus 5.5, high |
| 3. Screen by screen | Each screen's points (hidden, moved, changed, added) and then its texts from `texts.md`. Three large big gains go here, in their screens: land for a blank planet, what 'Look…' holds shown in the Looks panel, the city block a click would take outlined. | about 1,600, and the texts | about 50 | Layout: Opus 5.5, medium. Texts: Sonnet 5.5, medium |
| 4. Big additions | The ten other large points (drag a planet along its orbit, export several shots at once, drag a country's label, a small bar beside the chosen thing…). Each gets a short plan first. | 10 | 10 | Opus 5.5, high |
| 5. Same words everywhere | The "words" part: one name for each thing on every page. Every screen at laptop size. The checklist closed: every point done, or recorded as not kept and why. | 84 | 3 | Check: Opus 5.5, high. Renames: Sonnet 5.5, medium |

**Stage 3's order** (the user's own complaint first, then where the user works most):

| | Screen | Points in all | Steps |
|---|---|---|---|
| 3a | Timeline and story line | 210 | 6 |
| 3b | History | 119 | 4 |
| 3c | Map Studio | 117 | 4 |
| 3d | Looks | 135 | 4 |
| 3e | Shots and Export | 109 | 3 |
| 3f | Space maps, planets and the Galaxy Studio | 224 | 7 |
| 3g | Star maps | 148 | 5 |
| 3h | Flat maps, city maps, building a city | 161 | 5 |
| 3i | Views, the globe, Properties | 162 | 5 |
| 3j | Menus and bars, the start and projects, windows | 304 | 8 |

Within a screen: the big gains first, then the clear gains, then polish.

## The Galaxy Studio's Undo, keys and kept work (D490) become the app's

The Galaxy Studio, built on another line and joined on 17 December (D492), already has three of the shared parts for
itself: its own Undo (each change a named step, a dragged dial one step, 200 kept), a guard that keeps every key from
the map behind (the Planet Studio uses it too), and its work kept as a draft on closing, with a note after. Stage 1
does not build these a second time beside them. It makes them the app's one way, for every window and the map:

- **Undo**: the studio's named steps and its merging of a drag become the app's Undo (with D483's one step per
  drag); the studio's Undo and Redo move to where the app's are; the Planet Studio gets it too.
- **Keys**: the studio's guard becomes the rule for every window: keys go to the open window, never behind it.
- **Keeping work**: its drafts become how every window with typed or drawn work keeps it on × or a click beside it;
  its note after closing becomes one of the app's messages. **Done (step 1.2, D496)**: `src/ui/drafts.ts`,
  `src/ui/components/Kept.tsx`; the note is `KeptNote`, for step 1.5 to fold into the messages.

The studio then uses the shared ones, and its stage-3 points (its screen) follow. Three points of the review that its
step 1b already answered for the Planet Studio are marked done (planets-4, planets-5, planets-11; planets-6 in part).
The rest of the Galaxy Studio's own plan (steps 2b to 17) waits until the overhaul is done (D492).

## Stage 0, done (D494)

- **The work list**: `docs/research/ui-review/worklist.json`, made by `worklist.py`, gives every point its step; the
  checklist `CHECKLIST.md` shows each step and each point: to do, done, or not kept and why. A helper gets its points
  with `python3 docs/research/ui-review/worklist.py step 1.4`; after a step, `… done 1.4 <pids>` marks them.
  Stage 1: 251 points in ten steps; stage 2: 39 (four steps; the other worst faults are in stage 1); stage 3: about
  1,630 in 52 steps of about 32 (big gains first); stage 4: 10; stage 5: 89.
- **Pictures**: `scripts/ui-shots/shoot.mjs <folder> [scenes]` photographs the standard scenes (the Mongols on every
  page, our and an own solar system, a galaxy and the Galaxy Studio, a star map, a city, a new planet, the start) at
  1,916 × 1,118 and 1,440 × 900; `scripts/ui-shots/sheet.py` sets before and after side by side. The starting set is
  taken once and reused until a step changes those screens.
- **Points that disagree** are settled in the step that builds them and written in its entry. Settled now: Escape
  closes the Galaxy Studio after its inner things (galaxystudio-8), since its work is kept; the review's rule wins over
  D490's "never the studio".

## Stage 1, done (D495 to D504)

The ten shared parts are built: quiet maps (D495), work never dropped (D496), keys (D497), one Undo (D498),
messages (D499), help that folds (D500), room for the work (D501), long jobs (D502), interface size (D503),
gestures (D504). The whole browser test passes, 134 of 134. Left for later steps: see `CHECKLIST.md`; input-33
(pen or touch) waits for the user.

**Cheaper routine from 1.9 on (the user, 17 December)**: helpers at medium effort, high only for Undo, kept work
and the worst faults; no picture sheets per step, one photo run per stage; simpler work to the cheaper model.

## How each step runs

1. I lead and give the step to a helper on the model and effort in the table, with its points from `review.json`, its
   texts from `texts.json` and the shared parts it must use.
2. The helper changes the code and adds tests where the step mends a fault.
3. Fast checks: type check, `npm test`, build. Photos of the changed screen before and after, at the user's map size
   (1,916 × 1,118) and at laptop size.
4. I look at the photos, check that nothing is lost, and commit with a decision entry and `DEVELOPMENT.md` updated.
5. At the end of each stage, one independent check (Opus 5.5, medium) compares the points, the change and the photos,
   and looks for anything broken or lost. A script checks that every text change landed (free). The user gets a sheet
   of before and after pictures.

## Why these models

Relative cost per word, from the price list: Fable 5.2 about twice Opus 5.5; Sonnet 5.5 about half of Opus; Haiku 5.5
about a fortieth.

- **Opus 5.5** for nearly all of it. High effort where a mistake would spread (shared parts, faults, big additions);
  medium for the screen work, which follows a clear list.
- **Fable 5.2** only for Undo, the keys and keeping work. They touch every page and can break features anywhere. They
  are 3 steps of about 80, so the extra cost is small.
- **Sonnet 5.5** for the texts: `texts.md` gives the new words, so the work is plain. About half the cost.
- **Haiku 5.5** not used. A script does the counting for free, and Haiku is not trusted to judge pictures or to edit
  this code.

## Usage (a guess, not measured)

This is the biggest job so far: far more than the review. Stage 3 is about two thirds of it. Sonnet for the texts
saves perhaps a tenth. Because the order is by gain, a pause at the month's limit leaves the most useful work done.

## For the user to decide

1. Fable 5.2 for the three riskiest shared parts (recommended), or Opus 5.5 at extra-high effort (about half the
   cost).
2. At the end of each screen stage, run that screen's own interface test (a few minutes; recommended). The routine
   allows only fast checks unless the user says so.
3. One step at a time (recommended), or two screens side by side ("use a workflow"): faster, about the same usage,
   and the two need joining.
4. Where two points disagree I choose and list it; the user can overrule from the pictures.
