# The timeline and the story line (area 10)

Branch `claude/timeline-story` · decisions in `docs/streams/timeline-story-decisions.md`, D10000 to D10999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up, nothing started. The branch starts from the joined copy at D660.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "The timeline and also the storyline."

## What is yours

`src/ui/components/Timeline.tsx`, `TimeBar.tsx`, `StoryLine.tsx`, `StoryDesignItems.tsx`, `EventGroups.tsx`,
`EventTypes.tsx`, `Branches.tsx`, `CompareBar.tsx`, `TakesPart.tsx`; `src/ui/panels/TimelinePanels.tsx`,
`EventTable.tsx`, `EventOutline.tsx`, `StoryDesign.tsx`; `src/ui/timeline-layout.ts`, `storyline-layout.ts`,
`story-*.ts`, `events-here.ts`, `event-places.ts`; `src/domain/story*.ts`, `event-*.ts`, `takes-part.ts`;
`src/temporal-engine/branches.ts`; `test/timeline-layout`, `story*`, `storyline`, `event-*`, `branches`,
`takes-part`; `docs/research/timeline/`, `storyline/`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **Border shifts and transitions**: a change's own panel and how it moves are theirs.
- **Star maps** have a timeline of their own (`src/ui/star/StarTimeline.tsx`): theirs.
- **The general interface work**: the planned workflow (D656) and the ideas page (D660) touch your pages; the
  timeline overhaul's plan (D657 to D659) is yours to build when the user says go.

## Read first

`docs/TIMELINE_PLAN.md` (D657 to D659: planned, not built, 5 open), `docs/STORYLINE_PLAN.md` (D377 to D379, D623
to D652); D201, D241 to D247, D607. Little weight on alternative timelines (the user, 9 December).

## The area's checks

The tests above; a look at the Timeline page and the story line in the test browser.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`). Nothing yet.
