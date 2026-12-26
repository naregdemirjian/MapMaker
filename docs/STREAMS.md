# Many areas at once: the streams

Since 22 December 2026 the user works on many areas of the software at the same time, each in sessions of its
own. This page keeps them out of each other's way. **Every session reads it at its start**, then its own area's
page in `docs/streams/`. It is kept by the control room (the session that set the streams up); where it and an
older line of `CLAUDE.md` differ on branches or records, this page holds.

## The areas

| # | Area | Branch | Its page in `docs/streams/` | Its decision numbers |
|---|---|---|---|---|
| 1 | Globe view | `claude/globe` | `globe.md` | D1000 to D1999 |
| 2 | The Earth map and the Earth's terrain | `claude/earth` | `earth.md` | D2000 to D2999 |
| 3 | Galaxy maps and the Galaxy Studio | `claude/galaxy` | `galaxy.md` | D3000 to D3999 |
| 4 | Map Studio: making maps and their terrain | `claude/map-studio` | `map-studio.md` | D4000 to D4999 |
| 5 | The solar system: its maps and views | `claude/solar-system` | `solar-system.md` | D5000 to D5999 |
| 6 | Star maps | `claude/star-maps` | `star-maps.md` | D6000 to D6999 |
| 7 | Looks | `claude/looks` | `looks.md` | D7000 to D7999 |
| 8 | Flat maps and city maps | `claude/flat-city` | `flat-city.md` | D8000 to D8999 |
| 9 | Border shifts and transitions | `claude/borders` | `borders.md` | D9000 to D9999 |
| 10 | The timeline and the story line | `claude/timeline-story` | `timeline-story.md` | D10000 to D10999 |
| 11 | Side: the user's small things | `claude/new-features` | `side.md` | D11000 to D11999 |
| 12 | Disasters and effects on a map | `claude/disasters` | `disasters.md` | D13000 to D13999 |
| 13 | Objects in space (black holes, pulsars, the user's own things) | `claude/space-objects` | `space-objects.md` | D14000 to D14999 |
| – | General interface and planning tools | `claude/new-features` | `interface.md` | the main line: D661 to D899, then D20000 on |
| – | The control room | `claude/new-features` | this page | D12000 to D12999 |

**Which area am I?** The one whose branch this session works on. A session on `claude/new-features` is the general
interface work unless its first instructions say Side or control room.

## The branches

- `main`: the app as the user has it. Only the control room joins into it, and only when the user asks.
- `claude/new-features`: **the joined copy**: every area's finished steps together. The builds that try everything
  come from it. The general interface work and Side work on it directly, in small checked steps.
- One branch for each area. An area's sessions, the parent and its sub-sessions, commit only there.

This page is the user's standing leave for an area's session to push to its own branch and, at a join, to
`claude/new-features`. Never to `main`, never to another area's branch, never with force.

## A step, from start to end

1. **Once in a session**: `git fetch --depth=100000 origin <your branch>` (a session starts with the last 50
   commits only; a merge needs the whole history, 10 seconds).
2. **Take in the joined copy before each step**:
   `git fetch --depth=100000 origin claude/new-features && git merge -m "[skip ci] <area>: the joined copy taken in" FETCH_HEAD`
3. Do the step, by `CLAUDE.md`'s routine. Every commit's title carries `[skip ci]`, a merge's too (`git merge -m "[skip ci] …"`; `git pull` writes one without): a push without it starts
   Windows and Mac builds of an hour or two on any `claude/` branch.
   **Push to your own branch every half hour or so, finished or not** (not into the joined copy): when the allowance
   runs out everything stops at once, and only what is pushed is sure to be there afterwards. Before each such push
   call `ReadNotifications`: a message from another session otherwise waits until your turn ends, which can be hours.
4. **Join when the step is finished and its fast checks pass** (type check, `npm test`, build, a look in the test
   browser): take in the joined copy again (2); if anything came in, run the type check, `npm test` and the build
   again (10 minutes); `git push -u origin <your branch>`; then `git push origin HEAD:claude/new-features`. Refused,
   because another area joined first: take in again and push again; for this second round the type check and the
   build are enough (1 minute), unless the taking in met a conflict.

Never join a step half built or with a failing check: it stays on your branch. If the user wants a thing held
back from the joined copy, it stays on your branch until they say.

## What keeps the areas apart

- **Stay in your area.** Your page lists what is yours. Another area's files are changed by that area: for a fault
  of theirs that blocks you, make the smallest mend and name it in your entry, or tell the user which area it is for.
- **Shared files** (the list below) are no area's. Change them as little as the step needs; put a new line beside
  your area's own lines, **never at the end of a list or a file** (two additions at the same end always collide);
  no renaming, moving, reordering or reformatting. Reshaping a shared file is the general interface work's alone.
  An area that needs it tells the user, or does it as one small step of its own, joined at once.
- **Numbers only one may hold** (the project file's format, `SCHEMA_VERSION`; a planet stage's or the relief's
  version; another's later): claim it first in `docs/streams/CLAIMS.md`, as that file says. Two areas once took the
  same format number without it (D482).
- **Nothing kept changes by itself**: a change in a shared drawing or history routine changes every area's maps.
  Do it only when it is the step's purpose, and say it in the entry.
- **Each session has its own computer**: tests and test browsers never disturb another session. Usage is shared:
  every session draws on the one weekly allowance (`CLAUDE.md`, "Usage").

**Shared files**: in `src/ui/`: `store.ts`, `components/MapView.tsx`, `styles.css`, `App.tsx`, `main.tsx`,
`index.html`, `commands.ts`, `keys.ts`, `help.ts`, `inputs.tsx`, `tools.ts`, `jobs.ts`, `shell/`,
`components/Dialogs.tsx`, `components/Presentation.tsx`, `components/MapGallery.tsx`, `panels/Properties.tsx`,
`panels/Lists.tsx`; `src/domain/commands.ts`; `src/world-model/` (but the star files); `src/server/db.ts`, `http.ts`;
`src/render-engine/map-renderer.ts`, `camera.ts`, `plane.ts`; `src/presentation/export-driver.ts`, `poster.ts`;
`src/temporal-engine/engine.ts`; `src/geo-kernel/`; `src/core-time/`; `src/export/`; `src/desktop/`;
`scripts/build.mjs`; `package.json`; `e2e/harness.ts`, `vertical-slice.e2e.ts`, `workflows.e2e.ts`; `test/helpers.ts`;
`.github/`; `CLAUDE.md`. A file no page names is shared too.

## Records

- **Decisions**: in your area's own file, `docs/streams/<area>-decisions.md`, newest first, numbered from your
  block (the first is the block's first number). `CLAUDE.md`'s "next number" is the main line's, for the general
  interface work alone. Look an entry up: D1 to D922 in `docs/DECISIONS.md`, D1000 and above in `docs/streams/`.
- **Where things stand, and notes** (what `docs/DEVELOPMENT.md` was for): on your area's page. Keep "Where things
  stand" true at the end of every step: the next session of your area starts from it.
- **Do not edit** `docs/DECISIONS.md` or `docs/DEVELOPMENT.md` from an area's branch, nor `CLAUDE.md`, but for a
  new standing wish of the user's for the whole software (one line, joined at once).
- Pictures and studies: in your area's own folder under `docs/research/`.

## When two areas meet

Taking in the joined copy can bring a conflict. Keep what both sides meant. In your own files it is yours to
settle. In a shared file keep theirs and fit yours in beside it. In another area's file keep theirs exactly. Never
drop another area's change, and never skip or weaken a test, to make a check pass. If a check fails after taking in
and not through your work, find whose change it was (`git log` on the file) and tell the user; mend only a plain
small fault yourself. If both cannot live together, stop that step, do not join, and tell the user in two lines:
which area, which file, what each wants.

## Sub-sessions

A large task goes to a sub-session, made by the area's parent session with `create_session`: `source_url` this
repository, `source_revision` and `outcome_branch` the area's branch, the title "<Area> · <step>", and a prompt
that names the step and tells it to read `CLAUDE.md`, this page and the area's page first. **One session of an
area works at a time**; two at once only on parts that share no files. A session ends by joining (step 4) and by
writing where things stand on the area's page. **Always pass the effort** ("Effort", below).

## Effort

**24 December, 21:10 UTC, until 31 December 08:00 UTC:** the user has 30 % of the most able model's limit left and wants
the running work finished. No new session on it until the user says so; what runs is finished, checked and joined.
The globe's steps 5 to 10 go on with the second model at `max` (the user: "Surely [it] would be fine for globe").

The user, 24 December: no usage wasted "on things that don't need much", and no quality lost either; "max" only
"for the biggest tasks". So a sub-session on the most able model gets its effort by its work (D12005):

| Effort | For |
|---|---|
| `high` | the usual: a step with a plan and a brief, its looks judged by eye |
| `xhigh` | the few hard ones: a new core of the drawing, or many parts that must fit together at full speed |
| `max` | only the biggest, where a look is made that much else will stand on; named on the area's page beforehand |
| `medium` | small, well-described work: a mend whose cause is known, tests, moves, records |

- **Pass it every time** in `create_session`: one started without it ran at low effort, by its own word.
- **The mark never sinks to save usage.** What falls short after a second try goes, that part alone, to a fresh session
  one level higher.
- **The main session plans, briefs and judges**; long building goes to a sub-session. A step gets a fresh session and
  a brief that holds all it needs: the aim, the files, the pictures, what was tried, the mark to pass.
- **A sub-session reports once, at its end**, or when truly stuck: a session woken after an hour's rest pays for its
  whole conversation again.
- **No helpers inside a session to look over its own work**: the main session is the second pair of eyes.
- Tests and checks stay as they are.
- Sub-sessions on the second model stay at `max`, as the user set them (22 December).

## The control room

Joins the joined copy into `main` when the user asks (fast checks on the joined copy first; the builds as
`CLAUDE.md` says); looks over all the areas; settles what two areas cannot; adds an area (a branch from the joined
copy, a page, a row above, a session); keeps this page. Its entries: `docs/streams/control-decisions.md`.
