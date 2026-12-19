# The story line: the remaining steps (plan, 19 December 2026)

The idea, its four blocks (lines, stops, sections, ruler) and seven ready-made charts: D377
(`docs/research/storyline/`). Steps 1 and 2: D378, D379; polished since (D505 to D607).

## Built already (checked in the code)

- A tab of its own beside Timeline, Table and Outline: the same events, choice, filter and date.
- **Lines**: one story, or one per group (an event in several groups on each, joined by a bridge; never meeting).
- **Splitting**: events at once go onto side lines and rejoin; what lies inside a longer event sits in its box;
  folding by hand; zoomed out, crowds gathered after the room above and below is used.
- **Ruler**: even (long gaps squeezed and marked) or true to time (nothing squeezed). Across only.
- **Looks**: five themes, 65 settings, each event's and line's own look, cards (picture and text).
- **Placed things**: notes, words, pictures, reference pictures, drawn lines held to events; pinned; several
  chosen at once; guides.
- Several story lines a project, each with its own look and things (the "designs"); saved as a picture or drawing.
- Other versions of events hidden or faint; branches not drawn as forks.

## Choices D377 left open: recommended, carried on unless the user says otherwise

- Default split: one story; default spacing: even (both as now).
- A design is one more story line (Copy), as now; no separate kind of thing.
- Across by default; down a setting of each story line.
- Charts by weight: one line, ages, columns, journeys and metro, lifespans; branches last.
- Nothing made unasked: it draws what the user entered; ready-made charts only set settings.

## The steps, in order of gain

Every step: unit tests (`test/storyline.test.ts`, `test/story.test.ts`), type check, `npm test`, build, a scratch
look in the test browser (`e2e/_story-*.e2e.ts`, never committed) at 1,916 x 1,118 on the Mongols example and an
invented history, pictures before and after. **Old projects load unchanged**: each new setting is missing in kept
story lines and read as "as before"; no step needs a new project format version.

**1. Sections, and true time with gaps squeezed.** Medium. Opus, high.
- The user can: name stretches across all lines (an age, a book), from an event (follows its dates) or from own
  dates; a band behind with a heading; "sections from the calendar's eras" on request. A third spacing: true to
  time with long gaps squeezed (the "Ages" chart).
- Kept: `sections` in the story line's settings; spacing `squeezed`.
- Risky: on the even ruler a section's edge must fall between stops (edges become moments); headings need room.

**2. Who takes part.** Medium. Opus, high.
- The user can: tick who takes part in an event (countries, characters, cities) in its Properties, beside what
  its map changes say; then "A line for: each who takes part" (bridged, as groups are now; lines hidden one by one).
- Kept: a list in the event's presentation settings (as "apart" is); none in old events (map changes alone).
- Risky: many people, many lines; names as at the event's date.

**3. Lines meeting.** Large. Opus, high.
- The user can: "Where lines share a stop: meet / stay apart, bridged": lines come together into one stop and
  part after it (the classic story chart).
- Kept: `meet` (bridged when missing; new "who takes part" lines start meeting).
- Risky: the order of lines (few crossings and bends), steadiness (an added event moves little), names beside
  merged stops, gathering, speed (1,500 events under 100 ms). Crossings and bends counted before and after.

**4. Changing things on the line.** Medium. Opus, medium.
- The user can: drag a stop to another date (its map changes move with it, as on the tracks), onto another
  group's line, or into a longer event's box; "Pull out as a side story" (chosen events, a group of their own).
  One undo step each.
- Kept: nothing new: dates and groups through the existing commands.
- Risky: click, box and drag told apart; a date from a place on the even ruler; other groups dropped into a box.

**5. Designs for publishing.** Medium. Sonnet, medium.
- The user can: start a story line from one of the seven ready-made charts; add a title and a key that update
  themselves; give each event type an icon on its stops; a quote on a card; save at page sizes with margins.
- Kept: placed things `title` and `key`; type icons (`typeLooks`) in the story line's settings.
- Risky: the key's size as lines are added; icons in the saved drawing.

**6. Down, and wrapped onto rows.** Large. Opus, high.
- The user can: run time downwards (names left and right), or across wrapped onto rows (the metro chart).
- Kept: `direction`, `wrap` (across, unwrapped when missing). Placed things keep date and distance, so they turn.
- Risky: every place and pointer sum in the view swapped: laid out once "along and across", turned when drawn;
  a side line split at a row's end.

**7. Columns and bars looks.** Medium. Opus, high.
- The user can: "Columns" (text beside each line) and "Bars" (lasting stops as bars, names inside: lifespans).
- Kept: two more shapes of the look. Risky: text meeting the next line; many overlapping bars.

**8. Countries' own lines from the map's history.** Large. Opus, high.
- The user can: "A line for: each country (from the map)": from its first land to its last, starting from the
  country it broke away from, ending in the one it joined.
- Kept: nothing (read from the history); a line's own dates if the user sets them.
- Risky: speed of reading land through time (kept until the history changes); where a country came from.

**9. Characters' journeys through places.** Large. Opus, high. After 2 and 3.
- The user can: "A line for: each character", meeting where they are at one place at one time, the place named.
- Kept: nothing (read from where characters are placed). Risky: what counts as one place; long gaps.

**10. What-ifs as forks.** Small. Sonnet, medium.
- The user can: "A line for: each branch", forking off dashed at its date. Kept: nothing. Reuses step 8's forks.

## Side by side (git worktrees)

Steps 1, 3, 4, 6 and 7 change the same view and layout: one after another. Beside them, on other files only:

- **Group A**: step 1 ‖ step 2's first half (kept on the event, Properties) ‖ the readings for steps 8 and 9 as
  new files with their own tests.
- **Group B**, once step 1 is merged: step 4 ‖ step 5's ready-made charts and type icons (design panel, new file).
- Then in order: step 2's lines, 3, 6, 7, the lines of 8 and 9, 10.

Side by side, decision numbers are set aside first (one per step from D623), and `DECISIONS.md`,
`DEVELOPMENT.md` and `CLAUDE.md` are written on the main branch only, when merging.

## For the user

Nothing to decide now.
