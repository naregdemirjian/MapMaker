# General interface and planning tools (the main line)

Branch `claude/new-features`, the joined copy itself · decisions in `docs/DECISIONS.md` on the main line (the next
number is in `CLAUDE.md`; after D899 it carries on at D20000) · the rules: `docs/STREAMS.md`

This is the work on the software as a whole: interface faults anywhere, the frame every area sits in, and new
tools for the whole app such as the planning tools (D660, `docs/IDEAS_PLAN.md`). It is the one line of work that
keeps `CLAUDE.md`'s old routine: entries in `docs/DECISIONS.md`, `docs/DEVELOPMENT.md` kept up to date.

## Where things stand

- 22 December 2026: the streams set up. Before them this line planned, and has not built: the tidy-up (D654),
  the workflow (D656), ideas and the plan (D660; a second draft in hand). The timeline overhaul (D657 to D659) is
  area 10's to build.
- 22 December 2026: that second draft is done: **the sketchbook** (D661, `docs/IDEAS_PLAN.md` part 2; to try:
  `docs/research/ideas/second/try-it.html`). Designed, nothing built; 4 decisions wait for the user. It is to be built
  before D660's Plan. When built it touches the frame (a paper in every room's corner, the key J) and the start window.
- 22 December 2026: the user did not want the sketchbook's look nor drawing as its form. **Plan mode** takes its place
  (D662, `docs/IDEAS_PLAN.md` part 3; to try: `docs/research/ideas/third/try-it.html`): every room's second side, turned
  over by `\` or a switch at the top right, in the software's own look. Designed, nothing built; 3 decisions wait for the
  user. When built it touches the frame (top bar, panels, keys), the map view and the start window; its planned events
  touch the Timeline page, which is area 10's: agree with it first.
- 22 December 2026, **being built** ("Ok I want you to implement all of them"): the tidy-up (D654), then Plan mode
  (D662), the workflow (D656), the timeline (D659). **The tidy-up is in** (D663 to D665): sizes, room and colours only from
  the sets at the top of `src/ui/styles.css`, icons only drawn (`src/ui/components/Icon.tsx`), both held by
  `test/ui-style.test.ts`; how a button, a field, a section and a form look: the blocks marked D664 and D665 there. The
  frame changes under every area: take in the joined copy before starting.
- 22 December 2026: **Plan mode, stages 1 and 2 are in** (D666, D667): the two sides and the notes. What every area must
  know: a control that changes the project carries the class `plan-away` (gone in Plan) or stands in a panel at rest there,
  where only what is marked `data-looks` works (`src/ui/plan/rest.ts`); a new kind of map takes its box from `useMapBox`
  (`src/ui/plan/turn.ts`), so that it stands still at the turn.
- 22 December 2026: **stage 3 is in** (D668): words, arrows, borders and countries on a note's own map. It touches the map's
  renderer, the map view, the camera, the parcels and the menus. Next: into the project (5), the other rooms (6).
- 22 December 2026: **stage 4 is in** (D669): planned events in rows of their own under the timeline's tracks (`Timeline.tsx` is
  area 10's: written on its page).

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

Nothing yet.
