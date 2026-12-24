# General interface and planning tools (the main line)

Branch `claude/new-features`, the joined copy itself · decisions in `docs/DECISIONS.md` on the main line (the next
number is in `CLAUDE.md`; after D899 it carries on at D20000) · the rules: `docs/STREAMS.md`

This is the work on the software as a whole: interface faults anywhere, the frame every area sits in, and new
tools for the whole app such as the planning tools (D660, `docs/IDEAS_PLAN.md`). It is the one line of work that
keeps `CLAUDE.md`'s old routine: entries in `docs/DECISIONS.md`, `docs/DEVELOPMENT.md` kept up to date.

## Where things stand

- 23 December 2026: **all four are in** ("Ok I want you to implement all of them", 22 December): the tidy-up (D654), Plan mode
  (D662), the workflow (D656), the timeline (D659). The frame changed under every area: take in the joined copy before
  starting, and join often. **The long browser test (`e2e/workflows.e2e.ts`) is green, whole** (23 December; D693: also how to run only
  the steps a change touches; a step that fails is settled, test or app, never left out). **Now:** nothing in hand.
- **The tidy-up is in** (D663 to D665): sizes, room and colours only from the sets at the top of `src/ui/styles.css`, icons
  only drawn (`src/ui/components/Icon.tsx`), both held by `test/ui-style.test.ts`; how a button, a field, a section and a
  form look: the blocks marked D664 and D665 there.
- **Plan mode is in** (D666 to D672; the design: `docs/IDEAS_PLAN.md` part 3; `src/ui/plan/`): the two sides
  and the turn, the notes, drawing on a note's own map, planned events in rows of their own under the timeline's tracks,
  a plan put into the project and as a guide while working, writing and arrows on every kind of map and on shots, borders on
  star maps too. What every area must know: a control
  that changes the project carries the class `plan-away` (gone in Plan) or stands in a panel at rest there, where only what
  is marked `data-looks` works (`src/ui/plan/rest.ts`); a new kind of map takes its box from `useMapBox`
  (`src/ui/plan/turn.ts`), so that it stands still at the turn.
- **The workflow is in** (D673 to D684): chapters (D673: the groups of events are chapters now, one inside another, gone into with the
  crumb at the top; read them with `src/domain/chapters.ts`, narrow to them with `src/ui/chapter.ts`). The same
  five lists stand at the left of every room (D674: Story, Cast, Maps, Shots, Notes; `ORGANISER` in `src/ui/shell/studios.ts`): a list of
  your area belongs in one of them, or opens beside them. The Cast goes by the date viewed, with every country's land over time (D675:
  `src/domain/land-ledger.ts`, `src/ui/land.ts`). Maps and shots stand there with small pictures (D676: `MapPicture` in
  `src/ui/map-pictures.tsx`, for any map, date and view), the Cast and the Story can show only what is in view, and rows are dragged onto the map. History's timeline
  stands under the map (D677: `HistoryTime.tsx`, its parts in `src/ui/time/`, for the Timeline page's overhaul too). Every thing has its page, with the way back
  (D678: `PageParts.tsx`, `trail.ts`; a link from a page uses `store.follow`). Status marks and names that link
  (D679: `status.ts`, `mentions.ts`). When each thing was made
  and changed, and the diary (D680: `diary.ts`). Find, with filters, saved
  lists and loose ends (D681: `src/ui/find/`; what your kind of map has to find goes in `extras.ts`). Saved views (D682:
  `src/domain/views.ts`, `src/ui/saved-views.ts`). The project's home, over the room left
  (D683: `src/ui/home/`). One Export window and one Import window, each way a tab
  (D684: `src/ui/in-out.ts`); people are People everywhere.
- **The timeline is in** (`docs/TIMELINE_PLAN.md`, part 3): the page for the events (D685: `src/ui/timeline/`), and typing to add
  (D686), and periods (D687), and the List, in place of the tabs Table and Outline (D688), written like an outline, with events that have no date yet
  (D689: a list of events for a timeline or a sum asks `eventsHere()`, which leaves them out; one to choose from, `allHere()`);
  grouped, narrowed and changed many at once (D690: an `Ask` of Find's may hold several types, `typesAsked()`).
  The Story line's chart stands in Presentation › Charts, with a second kind, a timeline (D691: `src/ui/charts/`). History's
  timeline is drawn by the page's own parts (D692). The date viewed is `--now`, white, on everything that shows time.
- 24 December 2026: **the top bar in one row** (from 1,880 wide): the project's name gives way, after Find, to the map's chooser, the branches and
  the buttons, which lay over one another with several maps or branches (mended by the control room, D12004).
- The drafts before it, the plan (D660) and the sketchbook (D661), are not built: the user wanted neither.

## What the user asked for

- 22 December 2026: "general UI fixes and stuff like that for the overall software ... some new tools I'm doing
  like planning tools".
- 22 December 2026, on D660: "planning starts to become more like a whole second thing ... there should also be a system
  for me to just write stuff down, and not only write stuff down but borders as well ... almost like doodling but with
  words and even borders and maps ... that doesn't create any friction or barrier between me and my thoughts."
- 22 December 2026, on D661: "being able to shift from plan mode to the actual real mode in just a button, maybe like
  backwards slash ... no new window ... a button maybe in the top right that is an on and off switch ... do not make the
  planning tool like drawing ... it needs to match the aesthetic of the software where it works for functionality ... If
  I'm looking at something with an aesthetic of one emotion, then all other emotions will be interrupted."

## What is yours

The shared files (`docs/STREAMS.md` lists them) and every file no area's page names: the frame (`src/ui/shell/`),
the app's state, the map view, the style sheet, commands, keys and help, the projects page, links and views,
History's lists and panels, Presentation and export.

## Working on the joined copy

- **Small steps, each checked and pushed at once.** The ten areas take the joined copy in before every step: what
  is pushed here reaches them all within hours. Never push a half-built step.
- **The areas join under you.** A refused push means one joined: `git fetch --depth=100000 origin
  claude/new-features`, merge with a `[skip ci]` title, check again as `docs/STREAMS.md` step 4 says, push.
- **Reshaping a shared file** (moving, renaming, splitting, reordering) is yours alone, and it is what costs the
  areas most: do it in one small step that changes nothing else, say it in the entry's first line, and tell the
  user which areas will meet it. The workflow (D656) and the tidy-up (D654) reshape the whole frame: before
  building either, tell the user that every area's sessions should join first.
- An area's own files are that area's: a fault there goes to its session (tell the user), but for a plain small mend.

## Notes

**Seen and not mended** (23 December 2026; all small):

- A chart deleted, the deletion undone: it is back in the list, but the other chart stays open.
- Windows about 1,000 pixels wide: a chart's bar loses its date box when narrowed to a chapter; the time bar's date box cuts
  the year with the globe on; the map's name shrinks to its icon while one steps through what was found.
- While a border is moving the map shows the former holder, and the page of a place there the new one (Borders).
- "Undid: ..." stays on the screen after "Unlock and apply". The Shots page without any shot shows the working view.
- A planet's events at its present are dated 2000 in lists, where the date box says "Today".
- `FlatSendDialog` (`src/ui/components/FlatSend.tsx`) calls a hook after an early return (flat maps).
