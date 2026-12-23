# Map Maker: development record

The running record of where the software stands. Read this first at the start of every development session.
Companion files: [REQUIREMENTS.md](REQUIREMENTS.md) (checklist against the master specification) and
[DECISIONS.md](DECISIONS.md) (architectural decisions and every deviation from the approved architecture).

The approved architecture is the Claude Doc "Map Maker — Technical Architecture & Development Plan"
(https://claude.ai/artifact/2JShAV3AWt6iECtNgBTsJN). All twelve of its decisions were approved on 15 November 2026. A full copy is in `docs/ARCHITECTURE.md`: read it before building any new stage. The user's original specification will be added as `docs/SPECIFICATION.md`.

## Status at a glance (28 November 2026, Stages 2, 3, 4, 6, 8 to 14 done; Stage 7 mostly done)

- **D693** (23 December): the long browser test (`e2e/workflows.e2e.ts`, some 155 steps) goes with the app of today; how to run it in parts stands in the entry. **An invented planet's age: `planetAgeOf(t)` (`src/terrain/paleo.ts`), not `ageOf(t)`**: a story's years are all its today, one land. `picturesShown(set, shot)` (`export-driver.ts`): the moments of a planet's history a shot needs. `lengthNow`, `lengthIn` (`src/domain/event-types.ts`): how long an event lasts, in words' units. A message that goes when what it says no longer holds: `store.toast(…, { brief: true, while })`. A press on a canvas, a chart or a timeline marks no words (`WORKS` in `src/ui/gestures.ts`).
- **D692** (23 December): History's timeline drawn by the Timeline page's own parts: `allInOne` (`src/ui/timeline/story.ts`) makes one row of all events, `layRows` lays it (`Frame.lanes`: just so many lanes; `tallOf` their height), `paintRows`/`paintYears` draw it, `whatAt` finds what is under the pointer; `src/ui/time/shape.ts` shares the height (its order from the top: periods, years, chapters, events, countries), `paint-history.ts` puts it together, a still and a live canvas. Shared by both timelines: `DateFlag.tsx` (the date's plate), `timeline/counted.ts` (a count's card and list). `--now` is the date viewed (white), `--red` recording, loss and a film's hand. `timeline-layout.ts` holds only the planned events' rows and `snap`.
- **D691** (23 December): charts. The page `'charts'` of Presentation (`store.atEvents()`: the Timeline or Charts); `src/ui/charts/`: `ChartHead.tsx` (its bar), `ChartList.tsx` (the list under the shots, `ChartSketch`), `charts.ts` (new, turned, saved, menus), and the second kind: `rows-layout.ts` (pure; `test/rows-layout.test.ts`: where rows, bars and names lie, what fits) and `RowsParts.tsx` (its ground, years and names). The kind is `kind: 'timeline'` in a chart's settings; `StoryLine.tsx` draws both (`rows` = the timeline). A section may name a row of periods (`StorySection.row`, `sectionSpans` in `src/domain/story.ts`). **A setting that means nothing for a kind: `fieldCounts` in `story-style.ts`.** The right button: over a canvas or a chart the menu's event is held until the button is let go (`src/ui/gestures.ts`); a view that moves with the right button but is neither goes into `MOVES` there.
- **D690** (23 December): the List grouped, narrowed, and changed many at once. What a heading is goes by its id (`type:war`, `status:done`, `period:<id>`, a chapter's own id): `groups.ts` (what a line made or dropped under it gets), `groupsFor` in `list.ts` (pure). What is asked: `store.timelineAsk`, an `Ask` of Find's without its kind (`ofEvents()` adds it); `narrow.ts` (`useNarrowed`: those that answered when it was asked stay), `Narrow.tsx`. **`Ask.type` may be one id or several: read it with `typesAsked()`, set it with `askTypes()`.** Several events chosen: `panels/ManyEvents.tsx` (commands of one step for a list of ids: `setEventTypes`, `moveToChapter`, `setStatus`, `setKeyEvents`…). Cells with a list or a text: `CellBoxes.tsx`; the periods beside the lines: `periodMarks` in `columns.ts`.
- **D689** (23 December): the List written like an outline, and events with no date yet. "No date yet" is the instant `NO_DATE` (`src/core-time/instant.ts`; `isNoDate`; `undated(e)`, `hasDate(e)` in `schema.ts`): **whoever reads `start_day` of all events must leave the undated out**: `eventsHere()` and `listedHere()` do, `allHere()` gives both (counts and lists want that one; `chapterProgress` always). `store.setTime(NO_DATE)` does nothing. The order and the parts: `src/domain/event-outline.ts` (pure), `event-place.ts` (the commands: `putInList`, `takeOut`, `moveInList`, `updateEvent` with `NO_DATE`). What is typed: `event-line.ts` (`none`), `pasted-lines.ts`. On screen: `src/ui/timeline/outline-acts.ts`, `WriteLine.tsx`, `Tray.tsx` (the strip), `panels/PartOf.tsx`. A component that shows an event must have no hook after `if (!e) return null`.
- **D688** (23 December): the timeline as a list. Which lines there are, how deep and where, `src/ui/timeline/list.ts` (pure; `test/timeline-list.test.ts`); what the columns are and which are shown, `columns.ts`; the words, choosing and changing in place, `ListLines.tsx`; the bars are the Story's own drawing given one line a row (`listRows`, `paint-rows.ts`). `store.timelineAs` says which arrangement. "Move by…" `src/ui/components/MoveEvents.tsx`. The panels `event-table` and `event-outline` are gone (`shell/studios.ts`: an unknown panel in a kept arrangement is dropped); `src/domain/event-table.ts` and `event-outline.ts` stay. A command that gives nothing back: ask `store.did`, not `store.execute(…) !== undefined`.
- **D687** (23 December): the user's periods. What they are and what is done with them, `src/domain/periods.ts` (kept as `meta` rows; `test/periods.test.ts`); how they lie and are drawn, `src/ui/time/period-bands.ts`; the hand on them, the same on the Timeline page and in History, `period-hand.ts` and `period-dates.ts` (rounding, catching; `test/period-dates.test.ts`); the one held or in its box, `src/ui/period-draft.ts` (a store of its own, so that a drag draws only the band anew); what is done from menus, `period-acts.ts`; the band and the colours behind the events, `src/ui/timeline/PeriodBand.tsx`; its box and page, `components/PeriodBox.tsx`, `PeriodFields.tsx`, `panels/PeriodPage.tsx`. A bar that leaves out what has no room: `useRoom` (`src/ui/shell/room.ts`) with the steps in the style sheet (`[data-less~="3"]`).
- **D686** (23 December): an event written in one line is read by `src/domain/event-line.ts` (`readEventLine`, and `readWhen` for a box of dates; no screen: `test/event-line.test.ts`); what a typed line makes, `src/ui/timeline/adding.ts`; the line and
  the start box, `AddLine.tsx`; the card with an event's boxes, `EventBoxes.tsx` (also in `HistoryTime.tsx`). An event is renamed through `renameEvent` (`timeline/acts.ts`): on the Timeline page where it stands, elsewhere on its page.
- **D685** (23 December): the Timeline page is `src/ui/timeline/StoryTime.tsx`. **Which events, in which rows: `story.ts`; how much of each is drawn and where: `rows.ts` (no DOM: tested in `test/timeline-rows.test.ts`)**; drawn by `paint-rows.ts`, the cards by
  `Cards.tsx`; what is under the pointer: `at.ts`; what a hand does with an event: `acts.ts`. A panel that comes only for a choice: `src/ui/shell/aside.ts` (`panelSeen(id)` says whether a panel is on the screen, `panelOpen` whether it is in the layout).
- **D684** (22 December): `src/ui/in-out.ts` (**a new way out of the app, or in, is a line of `WAYS`**, its window has `<InOutTabs>` on top, `components/InOut.tsx`); `entityTypeName()` in `commands.ts` says a kind's name.
- **D683** (22 December): the project's home. `src/ui/home/Home.tsx`, `Read.tsx` (the story to read), `left.ts` (where one was: what a room must have back is told to `whereLeft` and `putBack` there). `store.home`,
  `openHome(chapter?)`, `leaveReading()`; `atHome()` and `runCommand()` in `commands.ts` (**a new command that works on the project as a whole goes into `AT_HOME`**; menus run commands by `runCommand`, never `c.run`).
- **D682** (22 December): saved views. `src/domain/views.ts`: `SavedView`, `savedViews(w)`, `keepView`, `removeView` (one `meta` row each, `view:<id>`); `src/ui/saved-views.ts`: `viewNow()` (**what a room
  or a kind of map must remember of how it is seen goes in here**), `openView(id)`, `shotOfView`, `viewItems`, `pictureOfView`; `panels/SavedViews.tsx`: the rows. `store.visit(step, there)` goes to a place kept as one step of the
  trail.
- **D681** (22 December): Find. `src/domain/find.ts`: `find(on, ask)`, an `Ask` being all that can be asked (also what a saved list keeps: **a new filter is a new optional field there, read by
  `readAsk`, said by `askSays`**); `src/domain/loose.ts`: the loose ends. `src/ui/find/`: `find.ts` (what is open and asked, `openFind(ask)` from anywhere, going there, stepping), `Find.tsx` (the window, the
  bar's box), `Filters.tsx`, `rows.tsx` (a line and its picture), `extras.ts` (**what a kind of map has to find beside the project's own things goes in here**). `shell/WayBack.tsx`: the two arrows.
- **D680** (22 December): the diary. `src/domain/diary.ts`: `touchedBy(diffs, get)` says what a step touched (**a new table or a new kind of change: say there what it is a change of**; a change
  of the rule itself: raise `WORK_RULE`, and it is worked out again), `WorkLog`, `diaryDays`, the words for days and times. The file keeps it in `touched` (`db.ts` `diary()`), the app reads it after
  opening (`src/ui/diary.ts`: `timesOf(kind, id)`, `workLog()`); `src/ui/panels/Diary.tsx`: **a new kind of page ends with `ItsDiary`**, a menu has `diaryItem`.
- **D679** (22 December): status and names. `src/domain/status.ts`: `statusOf`, `setStatus`, **`drawnTest(w)` is the one test for "drawn, or nothing to draw"** (never `eventFacts(...).has` for that),
  `chapterProgress`, `landLikely`; `src/ui/status.tsx`: `StatusMark` on a row, `StatusButton` on a page's kind line, `statusItem(kind, ids)` in a menu. `src/domain/mentions.ts`: what a text names
  (`namedIn`), where a thing is named (`mentionsOf`), names for an @ (`namesLike`); `src/ui/panels/NamedParts.tsx`: **a new text of a thing uses `OwnText`** (not `GrowText`), its page `NamedIn`.
- **D678** (22 December): the pages of things. What each says is worked out in `src/domain/thing-history.ts` (flows of land, key moments, holders of a place, who is in which events, places of
  events) and `src/ui/page-facts.ts` (frames for the small maps); drawn by `src/ui/panels/PageParts.tsx`, `PlacePage.tsx`, `ChapterPage.tsx`, `Properties.tsx`. The way back is `src/ui/trail.ts`:
  **a link from a page uses `store.follow(selection, time?)`** (or `openThing` of `things.ts`, which opens Properties too), not `store.set({ selection })`; `store.walk(-1 | 1)`, `canWalk`. Small maps drawn as
  diagrams: `plain` of `MapPicture` (`map-pictures.tsx`). `button.link` is a plain blue word by a base rule; give it no box of its own.
- **D677** (22 December): History's timeline (`src/ui/components/HistoryTime.tsx`, inside the time bar from 150 px of height on; `store.foldTime`; its events: D692). Its
  parts, `src/ui/time/`: (`axis` the ruler, `bands` the land, `moves` the dragging, `shape` what stands where, `span` the years typed,
  `ChangeCard`, `RowNames`). What became of a country's land: `turnsOf`, `LandMark` (`src/domain/land-ledger.ts`), which rows: `src/domain/land-rows.ts`. A change lit on the
  map: `lightChange` (`src/ui/lit-change.ts`), drawn by `ChangeOnMap.tsx`; the onion skin there too. A change moved apart from its event: `cmd.redateChanges`.
- **D676** (22 December): small pictures of any map, date and view (`src/ui/map-pictures.tsx`: `MapPicture`, `ShotPicture`, `MapAsSeen`; one at a time, kept in the browser's
  store `mapmaker-pictures`); the Shots list by chapter (`src/ui/panels/Shots.tsx`; `ShotSettings.chapter`, `shotChapter` in `src/ui/shot-actions.ts`); what is on the map in view
  (`src/ui/in-view.ts`: `useInView`); rows of the Cast dragged out (`src/ui/list-drag.ts`; a new place to drop them asks `carriedOver(e)`).
- **D675** (22 December): every country's land over time (`src/domain/land-ledger.ts`: `readLand` a piece at a time, `landAt`, `standAt`, `spellsOf`; kept for the
  map viewed by `src/ui/land.ts`, `useLand()`), the Cast by the date viewed with small graphs (`src/ui/panels/CastRows.tsx`, moved out of `Lists.tsx`), pins
  (`src/domain/pins.ts`, the `meta` row `pins`). Test: `test/land-ledger.test.ts`.
- **D674** (22 December): the same five lists at the left of every room (`ORGANISER`, `organiser()` in `src/ui/shell/studios.ts`; `cleanDocks` puts them
  once into layouts kept from before; `nowCalled` in `dock.ts` renames old panels): Story (`src/ui/panels/Story.tsx`, its rows `src/ui/story-rows.ts`), Cast and Maps
  (`Lists.tsx`, `MADE_OF`), Shots (`Presentation.tsx`), Notes (`NotesList.tsx`); a chapter's page `ChapterPage.tsx`; a list opened from anywhere: `store.openList`.
- **D673** (22 December): chapters (format 17): `src/domain/chapters.ts` reads the tree, an event's own chapter, counts and years; the
  commands in `commands.ts` under "chapters"; the one gone into is `src/ui/chapter.ts` (`chapterNow`, `enterChapter`, `eventFilterSet`,
  `filterKey` for whatever is kept until the events shown change); `chapter-acts.ts` the menu; `ChapterCrumb.tsx`. Every new event goes
  where `World.newEventsIn` says unless its `groups` are given.
- **D672** (22 December): Plan mode's borders on star maps (`src/domain/plan-stars.ts`: a note's powers by their stars; the renderer's
  `lastPowerNames`: where each power's name stands), and a note's borders on the globe (`globePlanned`).
- **D671** (22 December): Plan mode in every room: words, arrows and a small picture on every kind of map and on the picture of a shot
  (`src/ui/plan/picture.ts`: where a place is on a map's picture, and back; `small.ts`: the notes' pictures). A new kind of map gives
  `planFrame` its `Picture`.
- **D670** (22 December): Plan mode's stage 5, a plan put into the project as one event (`src/domain/plan-into.ts`, `src/ui/plan/into.ts`)
  and shown faintly while working (`src/ui/plan/guide.ts`, `PlanGuide.tsx`). "Unlock and apply" makes the change again now, everywhere.
- **D669** (22 December): Plan mode's stage 4, planned events on the timeline, in rows of their own under the tracks: the rules in
  `src/domain/plan-time.ts` (what time a place means at a zoom, how it is said), the rows in `timeline-layout.ts` (`layoutPlanned`),
  the hand in `src/ui/plan/time-hand.ts`, the picture in `PlanOnTimeline.tsx`; `beforeNotes` and `leadingTo` take several hands now.
- **D668** (22 December): Plan mode's stage 3, drawing on the map: words, arrows, borders, countries, names and colours on a note's
  own map, on a copy of the project's parcels (`src/domain/plan-map.ts`: `PlanGround`, `PlanView`; `plan-line.ts` what a drawn line
  is; `plan-land.ts` land of no one; the hand and the picture: `src/ui/plan/{map-hand,PlanOnMap,ground,small}`). Names on maps with
  many countries are placed some ten times quicker, in Work too.
- **D667** (22 December): Plan mode's stage 2, the notes: `src/domain/plan.ts` (the rules), `src/ui/plan/{plan.ts,PlanNotes.tsx}`,
  `/api/plan` and `/api/projects/:id/plan` (a file beside the project's, `plan.json`; never in the project, its undo or an export).
- **D666** (22 December): Plan mode's stage 1: every room has a Work and a Plan side, turned over by `\` or the switch at the top
  right. `src/ui/plan/turn.ts` (the turn, the key, `useMapBox`), `rest.ts` (what stays is looked at only: `data-looks`), CSS words
  `plan-only`, `plan-away`, `plan-hide`, `at-rest`. **A new control that changes the project must be away or at rest in Plan; a
  new kind of map takes its size from `useMapBox`.**
- **D665** (22 December): the tidy-up's stages 3 to 5. The window's frame (one-row top bar, tabs on one row, the Time bar's
  own handle, zoom buttons joined), every panel, window, the start, the star maps, flat maps and Planet Studio on one set of
  rules (`--edge`, sections, forms, rows); a project opens with its map filling its room. The rules stand in
  `src/ui/styles.css` in the blocks marked D664 and D665.
- **D664** (22 December): the tidy-up's stage 2. One set of parts (four kinds of buttons, fields, chips, sliders) and drawn icons
  (`src/ui/components/Icon.tsx`: `<Icon name>`, `Fold`, `signed`); list rows are real controls (`src/ui/rows.ts`).
- **D663** (22 December): the tidy-up's stage 1. One shipped font, five text sizes, one spacing ruler, one small set of
  named colours, in both style sheets and in what the interface draws; held by `test/ui-style.test.ts`.
- **D662** (22 December): Plan mode, nothing built, with a page to try (`docs/research/ideas/third/try-it.html`), in place of D661's sketchbook, whose look the user did not want: every room has a Work and a Plan side, turned over at once by `\` or a switch at the top right (held: only a look across); wholly in the software's own look; what changes the project goes out of sight, notes come at the right, the map stays where it is; type = a note, on the map = words there, drag = a border, a country or an arrow, judged while drawn; planned events on the timeline; into the project only on a right click (`docs/IDEAS_PLAN.md` part 3; pictures `docs/research/ideas/third-*.jpg`; its parts and 60 checks `docs/research/ideas/third/`).
- **D661** (22 December): the sketchbook, nothing built, with a page to try (`docs/research/ideas/second/try-it.html`): paper in every room (J, Esc) for words, doodles and borders, beside the projects and never in them; type, drag, right button rubs; the map in view as a pencil drawing; lines are walls, a click colours and typing names a land; "+" = what happens next, flipped through; into the project only on a right click; 47 things looked at; built before D660's Plan, which waits (`docs/IDEAS_PLAN.md` part 2; pictures `docs/research/ideas/second-*.jpg`; its parts `docs/research/ideas/second/`).
- **D660** (22 December): ideas and the plan, nothing built: an idea is pencil (only its words needed; a loose time, a place, a chapter optional), an event ink; Ctrl+I notes one from any room with chips from where the user is; a Plan page in the Timeline room (Story · List · Plan), a column per chapter with its events and ideas in order; ideas in pencil on the Story view and the History map; Make it an event; never exported; 68 uses in eight groups; seven stages, five decisions (`docs/IDEAS_PLAN.md`; drawings `docs/research/ideas/ideas-*.jpg`).
- **D659** (21 December): the timeline page, second design, nothing built (replaces D658's design, keeps its periods): the view fits the story; events as cards, names or dots by their room, the rest counted; one row per chapter with a life line; one chapter column, the map in the corner, the right column only when chosen; zooming in as a path; adding by typing; Story and List instead of four tabs (the List = Outline and Table); the Story line chart to Presentation; eight stages, five decisions (`docs/TIMELINE_PLAN.md` part 3; drawings `docs/research/timeline/second-*.jpg`).
- **D658** (21 December): the timeline overhaul, part 2, designed, nothing built: four views with one job each (Tracks, Outline, Table, Story line; the story line's design to Presentation › Charts); the user's periods (named, coloured stretches in rows; a name and line at the top, lines at the ends, a background, on every track or some chapters; also in History, the story line, Find, the Table and the Outline); Tracks readable at every zoom (named groups, fair heights, stars, land on events, parts, zoom keeping the date); a written Outline (parts by choice, events with no date); the Table with every cell and change many; eight stages, five decisions (`docs/TIMELINE_PLAN.md`; six drawings in `docs/research/timeline/design-*.jpg`).
- **D657** (21 December): the timeline overhaul, part 1 (nothing built): what the Timeline, Story line, Table and Outline are for, how each is used, what is wrong in each, how they fit a project's life and how much each matters (`docs/TIMELINE_PLAN.md`; pictures marked in red in `docs/research/timeline/`); two small faults found and left.
- **D656** (21 December): the workflow, second attempt, planned, nothing built: the five rooms kept; chapters (nested, themes across, today's groups read as chapters), one Organiser in every room following the chapter and the date, a page with the history of every thing, What happened here?, notes on places and dates, to-dos, status, a diary, loose ends, Find with filters and pictures, a project's home; History 70/30 with a timeline of the countries' land; Timeline's map small in the corner; 70 ideas, eleven stages, five decisions (`docs/WORKFLOW_PLAN.md`, pictures in `docs/research/workflow/second-*.jpg`; the first attempt in `research/workflow/first-attempt.md`).
- **D655** (21 December): the workflow planned, nothing built: one window whose parts stay still, the studios as focus tabs, one Inspector for all of a thing, one Time area, one search, one visible home per action; 80 ideas, nine stages, five decisions for the user (`docs/WORKFLOW_PLAN.md`; the job measured at 18 steps and 4 page changes, the design drawn at 10 and 0, `docs/research/workflow/`).
- **D654** (21 December): the tidy-up planned, nothing built: twenty app-wide points against untidiness (text, space, controls, panels, the window, colour), measured on 15 screens (14 text sizes, 76 looks of button, text touching lines on every screen); five stages (`docs/UI_TIDY_PLAN.md`; pictures and the measure in `docs/research/ui-tidy/`).
- **D653** (20 December): everything joined into `main`; the Mac build from it; the desktop test opens the lists' folded strip first (`openTab`).
- **D652** (20 December): story line names where meetings crowd: a name nearer the line slides off the stem of one farther out (`nudge`), a name prefers no place over another's stem (`coversStem`); stems through place names 10 → 0 over 20 views of the Mongols example; the example's Zhongdu leaves the map in 1267 (Dadu named).
- **D651** (20 December): the four browser suites green after D623–D650 (134, 25, 11, 20, nothing to mend); on the Journeys view meetings close together name their places above and below the bundle (`SLEvent.under`), the lines running on under the band past a name below before they bend (`meetAt`); an event dropped onto a character's line checked (ticked, one undo).
- **D650** (20 December): story line step 10: "A line for: Each branch (what-ifs)" (`lines: 'branches'`): the main timeline and each branch as a line, a branch dashed, forking off its parent's line at its date and not rejoining (step 8's `spans`); the Branches chart is ready.
- **D649** (20 December): story line step 9, the drawing: "A line for: Each character" (`lines: 'characters'`), each character's line from where it is placed on the maps (`characterJourneys`, `Journey.away` dashed), lines meeting where characters are at one place at one time: a stop that holds nothing (`SLEvent.hollow`, ids `place:`), named after the place, the line going back to its level for its own stops meanwhile and after the last meeting; `orderLines(…, free)`; the Journeys chart uses them where characters are placed (`RecipeContext.travellers`); Fit sees a story line smaller (`story.scale`) where that keeps names readable, "Fit all, smaller" in the ☰.
- **D648** (20 December): story line step 8, the drawing: "A line for: Each country" (`lines: 'countries'`, `allCountries`), each country's line from its first land to its last, bending off the one it broke away from and into the one it joined, dashed without land (`SLOptions.spans`, `countryOrder` in `domain/story-countries.ts`); drops onto a country's line; chart "Lifespans of countries"; a moment in Bars sits only on its own people's bar (`SLEvent.who`).
- **D642** (20 December): story line step 7: the look's shape (`layout.form`: Lines, Columns, Bars; design panel and ☰ menu), Columns and Lifespans charts ready, wrapped rows as tall as their contents (`rowBands`).
- **D636** (20 December): story line step 6: time running down the page (`direction: 'down'`) and a long line wrapped onto rows or columns (`wrap`), settings of each story line (☰ menu, design panel); laid out across, turned when drawn (`ui/story-turn.ts`); pages fill upright; Metro wraps, Journeys ready.
- **D633** (19 December): flat maps, later step 2, second part: the Bring in window (`ui/components/FlatBringIn.tsx`, `ui/flat-bring-files.ts`): files dropped on a flat map, File › Bring in…, or beside Send to…; a row per layer and type, what it becomes and its layer; in place or fitted, sized, true size; what was sent left out, folded; one undo, what came in chosen.
- **D632** (19 December): flat maps, later step 2, first part: GeoJSON, DXF (text), SVG and PSD read as layers of shapes by our own readers (`domain/flat-bring.ts`, `bring-svg.ts`, `bring-dxf.ts`; PSD by `ag-psd`); first guesses by kind names, OSM tags and words; the app's own files back in place (GeoJSON by metres, SVG and PSD by the where-file), what came from the map left out at first; one undo step (`bringIn`).
- **D647** (20 December): flat maps step 6, disasters on flat maps: the Disasters tool on flat maps (History), sized in metres (`DisasterTemplate.flat`, `DisasterLook.flat`, `planFlat` in `domain/disasters.ts`): Fire, Flood to a height on the map's own ground (`levelRaster`, `FieldSource.level`), Bombardment (`spots`), Nuclear strike, Earthquake; fields drawn on the flat map's hidden sphere over its roads and buildings (`PROJ.flat`, `flatFieldGround`, `flatLand`); "What it took" marks buildings gone from its year on request (`domain/flat-disasters.ts`); our GeoJSON at its real place comes back in place (`readGeoJSON`). `test/flat-disasters.test.ts`.
- **D643** (20 December): flat maps step 4a, maps inside maps: a linked flat map's place and turn on the wider map (`MapLink.at`, `domain/map-place.ts`; missing: at its city), its frame and name drawn there (`MapFrames.tsx`, dragged and turned with Select), Properties' place line, a sheet Locator tick (`presentation/locator.ts`), Export data at the real place (GeoJSON, GeoPackage EPSG:4326, OSM). `test/map-place.test.ts`.
- **D639** (20 December): flat maps step 1b: hachures, a tick under the look's "Drawn parts" (`domain/flat-hachures.ts`, painter `drawHachures`): wedges down the fall line in rows hung from contours, heavier and closer where steeper, none on flat ground or under the sea; on for a map newly set to Old map, off for kept maps (identical pixels); made by tiles as seen. `test/flat-hachures.test.ts`.
- **D646** (20 December): flat maps step 9, packs more: "Save this map as a start" (`domain/flat-pack.ts`; the gallery's Start with › Yours), pictures kept in the library, a land kind's pattern from a picture (`pattern: 'picture'`, `tile`), packs of version 2 carrying their files (`ui/packs.ts`), the shared library folder `Library` beside the projects (`server/library.ts`, `/api/library`); copying a map now copies its things kept by the square kilometre (`map-ops.ts`). Tests `test/flat-pack.test.ts`, `test/shared-library.test.ts`.
- **D645** (20 December): flat maps step 10a: picture-sequence exports also write `READ ME - Premiere and Resolve.txt` (`sequenceReadMe`, `export/writer.ts`; test `test/sequence-names.test.ts`); the Send to… window is shorter and keeps its buttons in view (`FlatSend.tsx`).
- **D640** (20 December): flat maps step 5, the round trip (`server/linked.ts`, `domain/flat-linked.ts`, `ui/linked.ts`, `ui/flat-send-run.ts`, `components/FlatLinked.tsx`): Edit in… on a picture, Keep linked and Keep in sync in Send to…, File › Linked files… (open, show, bring in what's new, send again, stop linking); links in the project's `linked.json`, asked every 2 s.
- **D638** (20 December): flat maps step 7b: Send to… "Game engine" (`presentation/flat-game.ts`, writers in `export/game.ts`): a Tiled map (TMX and JSON; the picture as an image layer, things as objects by kind with their numbers, masks as hidden layers), heights as a 16-bit PNG and raw, a mask per kind of land, READ ME.txt with each engine's numbers.
- **D634** (19 December): flat maps step 7a: Send to… "Web page" (`flat-send.ts` `webPins`/`webTiles`, pins in `export/zoom-viewer.ts`): the map as tiles plus photo pins, one folder, opens offline from disk.
- **D626** (19 December): story line step 4: stops dragged to another date (their map changes along), onto another group's line or into a longer event's box; "Pull out as a side story"; each one undo step through the existing commands (`ui/story-move.ts`).
- **D627** (19 December): story line step 5, designs for publishing: ready-made charts (three work now, four wait), icons for types on the stops, a title and a key that follow the story line, a quote on a card, page sizes for the saved picture (`domain/story-recipes.ts`, `ui/story-key.ts`, `ui/story-pages.ts`, `ui/story-icons.ts`).
- **D629** (19 December): story line step 3: "Where lines share a stop: they meet / stay apart, bridged" (`meet`; missing: bridged); lines ordered so that those meeting lie side by side, one stop across them, bends over and back; lines named as at their first event, renames along them; gathered stops joined; "Kublai" matches Kublai Khan; double-click by one's line ticks them in New event.
- **D628** (19 December): story line step 2, second half: "A line for: each who takes part" (`lines: 'takesPart'`; a line per one ticked in events' Properties, an event with several bridged across their lines, nobody: Other events); a stop dropped on another one's line changes who takes part; the design panel's colour opacity no longer squeezed.
- **D625** (19 December): the story line's readings for steps 8 and 9, no interface yet: countries' lines from the map's history (`domain/story-countries.ts`: lifespans, breakaways, unions, splits) and characters' journeys and meetings (`domain/story-journeys.ts`).
- **The workflows test after stages 4 and 5 (D598)**: the smart brush's pins work beside its question again (`Modal through`); a renaming names the country as it was just before; the test brought up to the new words and flows.
- **D624** (19 December): who takes part in an event, kept on it and chosen in its Properties (its changes only suggest; `domain/takes-part.ts`); the story line's lines for them come later.
- **D623** (19 December): story line: sections (ages, books: bands across all lines, from an event, own dates or the calendar's eras; `StorySettings.sections`, `sectionSpans`) and a third spacing, true to time with long gaps squeezed (`ruler: 'squeezed'`).
- **D609** (19 December): the star map's top bar arranged as the main screen's (menus at the left, the project at the right).
- **D608** (19 December): actions in Properties, the lists and the star map's inspector are buttons; blue links only for jumps.
- **D607** (19 December): Timeline, Story line, Table and Outline as one row of tabs; the story line can sit beside the tracks.
- **D606** (19 December): adding every country at once no longer fails (the changes of one step overflowed); the busy cover's count tried in pieces and not kept (2.5 to 3 times slower).
- **D605** (19 December): kept main roads seen whole are drawn bold with their edges, not as pale hairlines.
- **D604** (19 December): a group's events can be kept from sitting inside one another (right click on its track), on the tracks, in the Outline and on the story line.
- **D603** (19 December): story line: several things chosen at once (Ctrl+click, a box), moved, locked, deleted together; stems and bends kept off names.
- **The Timeline's small map (D601)**: folds to its tab there (`canFoldGroup`, Window › Small map), fills its panel (`fillingCamera`), no Globe; **the choice kept across maps (D602)**: `ui/kept-choice.ts`.
- **Room for names (D600)**: small countries' names only on their own country (`staysOnOwn`), gaps between names (`spacedName`), people's dots and names kept clear, + − ⌂ kept clear (`ui/corner-keep-out.ts`), solar names off the discs (`bodyDiscs`).
- **Desktop window (D610)**: opens on its last screen, a project brings back its size and place (`desktop/window-place.ts`); the Mac has its app, Edit and Window menus.
- **Settings beside the address (D611)**: the desktop app keeps the interface's settings in a file too (`server/kept-settings.ts`, `ui/kept-settings.ts`, imported first).
- **Picture on leaving (D612)**: the closing or reloading window sends the map's picture by beacon (`thumbnailOnLeave`).
- **Two windows (D613)**: the service counts windows with a project open (`server/presence.ts`); the second is asked, Only look (`lookingOnly`), lines at the top (`ElsewhereNotice`).
- **Save a copy elsewhere (D614)**: Versions and backups copies the whole project into a chosen folder (`ProjectRegistry.copyTo`).
- **A project's folder dropped (D616)**: on the Projects window, read through the folder entries and sent file by file (`ui/project-drop.ts`, the service's `incoming`).
- **A picture before Restore (D615)**: the project's picture kept beside each version and backup (`pictureBeside`), shown in the Restore question.
- **A new star map's start (D617)**: four small cards in one row, the preview as wide as the form (`PreviewSize`).
- **Places with maps (D618)**: a sign on each (`OwnMapSigns`, off in What the map shows), a double-click opens the map; a map dropped from the Maps list on a place links it (`ui/own-maps.ts`).
- **The full sheet (D637)**: a tick "Index of streets and places" on the sheet (`domain/flat-index.ts`: names with grid references; CSV button; `SHEET_INDEX` widens `sheetBox`); the poster's PDF with "Bleed and crop marks" (`export/bleed.ts`, TrimBox and BleedBox); the chosen-thing hint no longer lies on the Copy/turn/Delete bar.
- **Flat maps' starts of plain land, and Connect on the road pen (D635)**: gallery row "Start with" (Landscape, Island, Coast, Valley, Open ground; `domain/flat-starts.ts`); road pen's tick "Find the way round hills" hands the points to Connect (`roads.findWay`, `flatConnect.from`).
- **One sea-level table, Copies, the map's unit in every tool, Planet Studio's picture at its size (D619)**: flat maps' sea levels in one table as on the Earth; Stamp and Repeat one tool; boxes in feet, yards or an own unit; the studio picture fills the middle. planets-82 left (reproduced, cause not found).
- **Suites green after D600–D619 (D620)**: lists keep 64 px for their rows; the view kept half a second after the first change and as the page goes (`saveViewNow`); Alt+letters on the star map's menus; flat maps' contours in the map's unit (`contourIntervalOf`); the chosen star card under the pointer; Planet Studio's picture sized before its first drawing.
- **Final interface check, six small faults (D622)**: a click on a Beta badge picks the card; no second date on the Looks page; the Timeline's small solar map from above; the Shots | Export switch off the title at a laptop's size; the no-shot words say where the shots are; the star map's speed box and the shot tabs fit at a laptop's size.
- **No dots along a planet's polar coasts (D621)**: on planets' grids (`evenCells`) the terrain shader measures the slope eastward near the poles across as much ground as northward (`terrain-gl.ts`); the Earth's unchanged.
- **Stage 5, same words (D597)**: variants, the starting map, ⑂ Branches named alike; maps and today's places in Find; File › Show the exports folder; long menus scroll; a map's copy opens at its view.
- **Stage 5, same words (D596)**: the Timeline's words (deep-time ruler in years ago, speeds in words, + Group asks); `createShot(from)` and + Shot ▾; "New map…", "Plain map", "Theme", "Photo-like picture…" everywhere; ↗ on every jump.
- **Stage 5, same words (D595)**: the land tools' names and keys alike on star maps; keys in the tool column's corners, names behind its "Aa" (`shortToolName`); Give to by 1–9, 0 and I (`ui/give-keys.ts`); "Each stroke" on the land tools' bar (`setAlways` in `answers.ts`); one word per thing in lists and menus.
- **Leftovers L3 (D589, D590)**: the smart brush's line chosen in the drawing question (`PendingEdit.smart`), keep drawing into an event, Restore lists what it takes back, a change hovered outlined (`hoverLand`); a city's own symbol, space maps' Looks without countries (`panelFits` with powers), Looks fitting its content (`autoLooksAt`), colour swatches (`ColourSwatches`); (D591) a flat map's years among the changes (`changeTimes`), a new Earth in History, `SimWait`, star map sources as cards; (D592) faults: no Earth menus on flat maps, a missing star, Timeline Changes open while empty, Export summary stop.
- **Stage 4, big additions**: own solar system bodies dragged on the map (D572: `ui/own-drag.ts`, `orbitWithPlace`, `orbitWithDistance`, `bodyDrawer`); city makers inside their steps (D573: `STEP_MAKERS`, `homeStep`, `StepWays`); a bar beside what is chosen on a flat map (D574: `FlatChosenBar`, `chosenOnScreen`, `ui/chosen-bar.ts`).
- **Leftovers (L2)**: maps of space (D583: `panelFits` folds Effects, Layers, Areas; Parts' `skyParts`; `OwnBodyLooks`); flat and city maps (D584: colours at once, `WorkYear` in the time bar and `WorkYearBadge`, `sideAlong`/`startSideLine`, `SendPreview`, `FlatThingKindLooks`, `nameNow` of commands); Planet Studio (D585: pins, `MonthsChart`, plain readouts, `TerrainLook.lightFrom`); names level side by side (D586); the Events list by year and its Groups ▾ (D587); New map's "It is on" (D588).
- **Leftovers, list L1**: the Timeline's bar on one row with a ☰, a small map with its own view and the chosen event's land outlined (D575: `ui/map-outline.ts`, `timelineBarsBy`); tracks, Types tab and Table (D576); the story line's pinned names, side handles, scroll bars, guides and sizes of saving, files saved into the exports before "Saved" (D577: `ui/save-export.ts`); History's tools: stacks by a corner button, the pen's drafts folded, recent owners in Give to, conditions' layer settings in Looks and the layer menu (D578: `recentOwners`); words and small panels: Delete, no parcels, one Brush ▾ (D579); History Health's when, who and mends, problems marked on events, locked land outlined (D580: `liveConflicts`, `problemEvents`); backups after the first minutes and on quitting, a damaged project named on its tile and in the question (D581: `backupIfEdited`, `recoverPreview`).
- **Texts, list A (D561)**: the flat and city map screens' 252 texts shortened to the review's words; longer ones behind a `<Help>` ?.
- **The plan to build the whole interface review (17 December 2026, D486, `docs/UI_REVIEW_PLAN.md`)**: six stages,
  about 80 steps, a model and an effort for each. Stage 0 done (D494): the work list
  `docs/research/ui-review/worklist.py`, its `CHECKLIST.md`, photographs by `scripts/ui-shots/`. The Galaxy Studio added to both (D493): its Undo,
  keys and kept work become the shared ones.
- **Quiet maps (step 1.1, D495)**: `src/ui/components/QuietMenu.tsx` (`mapCalm`, `QuietMenu`, `QuietViews`). The
  Timeline's small map (every kind, the globe too) and maps of space on History, Looks and Presentation with no shot
  show the picture alone, their choices behind one faint ☰; remaking a map of space is Map Studio's; the Timeline's
  map only moves and zooms. Tests reach a hidden control with `h.quiet(testId)` (`e2e/harness.ts`).
- **Closing never loses work (step 1.2, D496)**: `src/ui/drafts.ts` (drafts by project, window and map; kept kinds
  and their note's words) and `src/ui/components/Kept.tsx` (`useDraft`, `useForm`, `useField`, `LeftOff`, `KeptNote`).
  A window with typed work closes with `store.closeKept(kind, target, changed)`; its own button calls `form.done()`;
  Cancel throws away. A drawing's question is put aside with `store.putAside()`. Boxes marked `data-keep` are kept
  when typing pauses (`src/ui/keep-typed.ts`); a closing window sends waiting saves on (`windowClosing`, `api.ts`).
  Both studios use the shared drafts (`studio-drafts.ts` holds only what is theirs). `store.checkService()` notices a
  stopped service.
- **Messages (step 1.5, D499)**: `src/ui/messages.ts` (the rules: reading time, plain words for failures, one message
  for the same said again, quick undos one note, a failure never pushed out, the last twenty) and
  `src/ui/components/Messages.tsx` (`Messages`, `MessagesButton` on the bottom line, `BusyCover`). Say something with
  `store.toast(text, kind, action, o)`: `info` grey, `refusal` grey and marked, `done` blue (`store.result`), `error`
  red and kept until closed; at most one `action`; `o.stay`, `o.while` (a waiting step), `o.group`. A refusal said while
  a window is open is shown inside it. `KeptNote` is one of the messages. When saving stops: `store.unsaved`,
  `retrySaving()` (Try again), `reloadFromDisk()` names what was lost; `/api/app` says `desktop`.
- **Help that steps aside (step 1.6, D500)**: `src/ui/help.ts` (the rules, kept on this computer: a note in full for
  its first three sessions, first-day help one, then one line; a fold by hand kept; the switch) and
  `src/ui/components/Help.tsx`: `<Help>words</Help>` (or `text=`) is the faint ? (hover, focus, or a click holds it);
  `<HelpNote id="…" times={n}>…</HelpNote>` wraps a long explanation; `DialogFrame` takes `help` for a ? by the title.
  Settings and Help › Show help texts (a star map: Ctrl+K) fold all, quiet the status line's hints, or bring all back.
- **Room for the work (step 1.7, D501)**: `\` (command `map-alone`, `store.bare`, not kept) shows the page's main
  work alone and back (`DockArea` keeps one tree, the viewer's portal stays; the star map's own branch in `App.tsx`).
  `dock.ts`: a stack or split beside the viewer in a row can be `folded` (`foldNode`, `store.foldColumn`), kept with the
  layout; `activate`/`openPanel` unfold (`unfoldFor`). The star map's folds: `store.starFold`, `starFoldClass`. Shots play
  from `ShotPlayer` in `App.tsx`, not from the Shot timeline panel. History starts with four list tabs, the Timeline
  with two (`studios.ts`; an untouched old first layout is replaced, `BEFORE_D501`); the others in the group's ≡ menu
  (`dock-menu-open-<panel>`). Table and outline chapters fold (`chapterKey`).
- **Interface size (step 1.9, D503)**: `src/ui/ui-size.ts` (sizes offered by the screen's room, kept on this computer;
  Ctrl+Plus/Minus/0 heard first in `keys.ts`), applied by the desktop window through `src/desktop/preload.ts`
  (`mapMakerDesktop.setUiSize`, IPC `ui-size`: zoom factor and the title bar buttons' height). Letters on a coloured bar:
  `inkOn(colour)` in `src/ui/ink.ts`.
- **Gestures (step 1.10, D504)**: `src/ui/gestures.ts`: `wheelOf(e)` says what a wheel event asks (`pinch`, `ctrl`,
  `alt`, `shift`, `move`, `zoom`; a pinch is Ctrl without the Ctrl key down); `zoomFactor`, `turnBy` by distance;
  `touchpadOn()` (Settings); `spaceHeld()`/`spaceUsed()` for the hand (Space's play on key-up in `App.tsx`); a moved
  right press swallows the `contextmenu` event for every view.
- **The Looks screen (stage 3d)**: step 3d.1 (D533): `src/ui/looks-stage.ts` (framing any thing with a date search,
  `withinMap`, copy and paste of looks, `previewWorld`, `litWorld`, `looksMenu`, kept drawing settings); `keptBy` of
  every kind (`stage.ts`); `store.fxPreview`, `designAll`, `partLit`; `EntityStyle.cityLook` drawn by `cityItems`.
  Step 3d.2 (D534): `LookEditor` lists effects top first, folded to one line, dragged in order; `neighboursOf` and
  `OwnOutline` in `BorderEditor.tsx`; the label's text taken on Enter.
  Step 3d.3 (D535): `body.effect-dragging` while an effect is dragged; a press on the chosen label calls `focusPart`.
  Step 3d.4 (D536): `.look-more` folds elevation; `fill-picture-open`; `LookChips` and `viewerBox` in `FlatLooks.tsx`.
- **Star maps' screen (stage 3g)**: step 3g.1 (D509): `starKeys` in `App.tsx`; `store.starSizes` (columns dragged, `Grip` in
  `StarWorkspace.tsx`); `newPowerNow`, `WhenSwitch` (Territory), `deleteNow` (StarPanels); `NameBox` on the map.
  Step 3g.2 (D510): `starTimelineSlim`; `LastChange` (UndoButtons, both screens); `store.pointerNote` for refusals by the pointer.
  Step 3g.3 (D511): free text may stand up to `TEXT_MARGIN` (1.25) of the map's reach (`addPlace`, `updatePlace`).
  Step 3g.4 (D512): `drawStarGrid(…, avoid)` places ring labels clear of stars; the rail's area stack (`AREA_TOOLS`).
- **History page (stage 3b)**: step 3b.1 (D537): `TimeBar.tsx` (record chooser, strip with years and a country's own
  ticks, `country-changes.ts`), `FoldOut.tsx`, `HistoryPlayControls({folded})`, lists' ▾ menus (`Lists.tsx`), Looks a
  tab behind Properties (`studios.ts`, `historyD501`). Step 3b.2 (D538): `answers.ts` (kept answers in the drawing
  boxes), `go-there.ts` (`showOnMap`), deletes with Undo (`deletedNote`). Step 3b.3 (D539): right-click menus on the
  map in History (`historyMenu`), `strokeNote`, PageUp/PageDown a year.
- **Worst faults (stage 2)**: step 2.1 (D505): a project opens inside its story (`store.timeInStory`); a story line's
  placed things carry the zoom they were placed at (`z`, `itemScale`, `itemBox(…, step)`), and a double-click or
  right-click on them is routed by `itemUnder`; `changeOwners(s, f)` sums a change's land per country.
  Step 2.2 (D506): settings opened in Properties read `useContext(InlineDialog)` for their narrow form (CSS under
  `.inline-dialog`); a hidden terrain's look is `terrainHidden`; `toolIfHere(tool, page, now)` decides whether a
  click puts a tool in hand; `overlaysAt(…, full)` draws texts fully while paused on the Shots page.
  Step 2.3 (D507): `store.regionAdding` lets star clicks add or take a region's stars; `powerKeys(w)` gives the
  powers their number keys; `BLOCK_REACHES` in `flat-tool.ts` widens a fill's search; `cornersShown` hides a small
  shape's corner handles; an own system's next planet goes outside the last (`bodyFrom`).
  Step 2.4 (D508): Properties shows `ManyChosen` over the last one clicked (the right-click menu's actions);
  `store.takeTool(patch)` opens History when the page lacks the tool; `selectHint(w, space, page)` fits the Select
  tool's line; `QuickStart` has steps per kind of map (own system, space, flat, round; the star screen its own).
- **Shots and Export (stage 3e)**: step 3e.1 (D527): `src/ui/shot-actions.ts` (make, copy, delete, move, rename,
  pictures, last shot, exported); `runFramePicture` (export-driver); `PreviewExtras`, `TypeInPlace` (Presentation).
  Step 3e.2 (D528): `cmd.orderSequences`, `cmd.duplicateSequence`; `store.shotFocus`, `playAll`, `playLoop`; the Shot menu.
  Step 3e.3 (D529): `dateShows` (room for the date); `plainName`, `localStamp` (writer.ts); `textarea.name-box`.
- **Flat and city maps (stage 3h)**: step 3h.1 (D513): `components/MakerFoot.tsx` (every maker's Keep, ◀, Try another,
  Cancel; `useKeptFold` for "More numbers"); `flat-tool-state.ts` `rememberStep` (the tool per map; `store.mapChanged`).
  Step 3h.2 (D514): `STEP_HOW` (the status line), `flatEditKey` (Ctrl+C, Ctrl+V, arrows; from `App.tsx`), `CornerMenu`.
  Step 3h.3 (D515): the grid's kind `roads.gridCls`; `CITY_MAKERS` fold on regions; command `flat-send` in File.
  Step 3h.4 (D516): `ground.reliefSet`; Properties `map:more` fold on flat maps; layer rows `.row-hover`.
  Step 3h.5 (D517): makers `.idle` (Stamp, Repeat); Send to… choice in local storage; menus keep the tick room.
  Step 3h.6 (D525): `flat-tool.ts` `hoverNow` (lit before a click), `tell` (messages by the pointer), `takeStep` and `STEP_KEYS`, `selectDown` (Ctrl, side middles, turn and size handles, `flatThingsAt`), `chooseMade`.
  Step 3h.7 (D526): the building panels: template pictures and peeks, folds (Find's rules, Years, rare tools, Strip's bands), the kind window, the Library at the side, Search finds a flat map's names.
- **Views, globe and Properties (stage 3i)**: step 3i.1 (D547): `panels/PropParts.tsx` (`NameInPlace`, `ColourSquare`,
  `MoreSettings` ☰, `GrowText`); `store.propBack`; F2 names; `aboutKm2`, `momentText`, `nearCity` in `ChangePanel.tsx`.
  Step 3i.2 (D548): the View button (keys 1–9 and `, hints, `menu-why` for disabled menu items); `Dock.tsx` pairs
  Properties over Looks; `terrain/missing.ts` says once that tiles cannot be fetched. Step 3i.3 (D549): event panel
  (`EventGroupTags`, "+ Renaming", "+ Annexation"), group members' ×, pictures dropped, disasters' `Compass`.
  Step 3i.4 (D550): solar views gain `chart`; `galaxyRenderAsk`; star panel in folding groups. Step 3i.5 (D551): the
  globe's "Go to ▾" and "Camera ▾"; `link-actions.ts` `linkPlaceText`; `store.linkBack` and `goLinkBack` (Alt+←).
- **Space maps and planets (stage 3f)**: step 3f.1 (D540): `SpaceView.tsx` (`StarFinder`, `SolarScale`, `RenderChip`, the map's
  right-click menu, `.hud-corner`); a solar system's Distances kept on this computer (`KeptSpaceView.scale`,
  `store.chooseSolarScale`); `catalogue.solarKind`; `cmd.setPlanetLand` (Properties `PlanetLand`); globe `GlobeTimePanel`.
  Step 3f.2 (D541): the Planet Studio's `Slider` (value typed, `scale`, `hint`), `explainedHere`, `LAYER_GROUPS`, the
  head's name and Use, `.studio-working`; `OwnSystem` names and distance at once; `SkyLook` Planets first.
  Step 3f.3 (D542): `tools.toolSaid`/`solarMap` (tools in a solar system's words); `bringSpaceViewTo`; `Stars.tsx` facts in words and Give to.
  Step 3f.4 (D543): `StudioKeys.other`; the studio's `lastPlace`; `BlankPlanetLine` (MapView); `.gallery-more`.
  Texts pass, list C (D563): 181 texts of the studio, globe, stars, galaxy look, disasters and presentation in the review's words; legends of squares drawn in colour (`legendMarks`).
  Step 3f.5 (D544): the studio's `shortStatus`, `fromKind`, `landNotedOnce`; looks' amounts all `pct`.
  Step 3f.6 (D545): `SkyLook` `changedFromPreset`, `sky-seen` fold; Tools' `newOwner`; `SolarRow` words.
  Step 3f.7 (D546): `ownMenuItems` (an Add heading), `OwnBodyFacts` Distance; Settings' `land` (space maps: Sharpness only).
- **Big additions (stage 4)**: storyline-35 (D569): `SLMetrics.reach`, the story line's names stacked in the view's room before gathering.
  storyline-20 (D568): `story-pin.ts`, `StoryItem.pin`: a note, picture or words pinned to an event moves with its stop.
  present-41 (D570): `SeveralShots` (Export page), `startSeveralExport`, `runJoinedExport`/`shotData`, `joinProblem`: several shots in one go, or joined as one film.
  dialogs-28 (D571): `country-pick.ts`, `CountryMap.tsx`: today's countries ticked by clicking them on a small world map beside the list.
- **Menus, start screen, windows (stage 3j, second half)**: step 3j.6 (D557): `dock.resetSizesAt`, `store.dialogBack`, `store.keepVersionNow`, Statistics `pastedValues`.
  Step 3j.7 (D558): `MenuBar.menuKeys`/`openBarMenu` (Alt+letter), `shell/arrangements.ts`, menu headings (`#`) and `note`, `Search` recent and Show all.
  Step 3j.8 (D559): `Bars.mapSign`, `UndoButtons icons`, `Shell.useAltHeld`, the tool's name tip, the View menu in `viewsNow` order.
  Step 3j.9 (D560): `ProjectsPage` (few tiles, `Back to the project`, filter only for long lists), `MapGallery` (`nameFor`, last kind, dropped picture).
  Texts pass, flat star maps (D562): 215 texts in `src/ui/star/` shortened, moved into `Help` ?s or removed.
  Texts pass, list D (D564): about 370 words shortened or moved behind a faint ? (`Help`); `KindNote` takes a `tip`; `globeTip` (Links); the tool hints in `tools.ts` and the View hints in `map-views.ts` are the short ones.
  After the texts pass: with a side window open at the right, the messages stand beside it, no longer over its Done (styles.css, `.toasts`).
  Stage 4, big additions: a sculpted stroke chosen with Select, moved, resized by its handle, deleted (D565: `terrain/stroke-edit.ts`, `StrokePanel`, selection `stroke`).
  A country's label dragged and turned on the Looks page, kept as its label's `at` and `angle`, drawn `pinned` (D566).
  Drawings on a layer, over the whole map, cut by no border (D567: `drawingsOfOwner`, `drawTarget`, the layer's `drawings`).
- **Menus, bars, the start and windows (stage 3j)**: step 3j.1 (D552): `window-drag.ts` (every `.modal` moves by its
  title row, kept by name); `DialogFrame side`; `store.autoNamed`, `renameOpenProject`, `vertexAnswer`, `showPart`;
  `firstMapOnly` (Dock.tsx); `lastChoices`/`keepChoices` (AddCountries.tsx) keep a window's last choices.
  Step 3j.2 (D553): `useOneRow` (Bars.tsx); `store.bigPanel`, `shutGroups`/`groupShut`, `putBack`; `whyNot`
  (commands.ts) and `MenuItem.why`; `closeWithNote` (Dock.tsx); `defaultDock` narrower below 1,600 points.
  Step 3j.3 (D554): `SavedMark`, the Undo list (UndoButtons.tsx); `save-now`, `new-project` commands; `KindNote`
  (MapGallery.tsx); `globeShown` false on the Timeline page.
  Step 3j.4 (D555): versions renamed and deleted (`renameVersion`, `deleteVersion`: PATCH and DELETE on
  `versions/:id`); `stamp()` (Dialogs.tsx) writes moments as "Today, 10:32"; Settings' `settings-fine` fold; `Go`
  links in Getting started (Properties.tsx); a project's places are its settlements and features (projects.ts).
  Step 3j.5 (D556): `.check-why` (a setting's few words under it); `find-box` (a typed box with suggestions, no ▼);
  Getting started in `DialogFrame`; the drawing's question fixed at its top (`paint-prompt`).
- **Timeline (stage 3a)**: step 3a.1 (D518): the preview's camera is `${spaceId}#preview` (`store.cameraKey`);
  `event-places.ts` (`eventsBox`, `cameraOn`, `boxInView`) frames events; `store.frameEvents`, `openInHistory`,
  `timelineLit`, `chooseShot`; `PreviewChoices`/`usePreviewFollow` in `QuietMenu.tsx`; an event's `apart` flag
  (`cmd.setEventApart`); `layoutTracks(…, room)`; `useKeptScroll` (`kept-scroll.ts`).
  Step 3a.2 (D519): `store.timelineViews` (per page), `storySteps` (per story line), `widenTimeline`/`autoTimeline`,
  `placeFromStart`; the story line's `nudge`/`copyPaste` keys, `startLink`, `StoryItemPanel` in Properties; `EventLook.apart`.
  Step 3a.3 (D520): the Timeline's `found`/`foundAt`, `headsW` (kept in `mapmaker.timeline.heads`), `chooseInBox`
  returns how many it caught; `BUILTIN_TYPE_COLORS`; `EntityEvents` in Properties; DateField's placeholder wins
  over `suggest` when the field may be empty.
  Step 3a.4 (D521): `store.zoomTimelineTo`, `historyYears`; the player runs to `historyYears().end`; `groupItems`
  (ContextMenu) for ticked groups; `endAfter` (event-types) and `LastsField`; an event has a TLEvent per shown group.
  Step 3a.5 (D522): `store.shotOfWholeHistory` (Presentation and the History menu); `orderItem`, `duplicateItem`,
  `lockItem` (story-state) for the item menu and the Edit menu; a picture item keeps its file's `name`.
  Step 3a.6 (D523): `.sl-item.locked:not(.chosen)` lets clicks through; words resize by the `resize` drag (`h` holds
  the size); Ctrl+F on the Timeline page is caught in `find/Find.tsx`; the small map (`lookOnly`) draws no city names.
  Step 3a.7 (D524): `closableOn(id, page)` (studios.ts); the view record's `zoom` ({space, start, end}) restored
  after `fitTimeline` on opening; the Table's Shots column in localStorage `mapmaker.table.shots`.
- **Map Studio (stage 3c)**: step 3c.1 (D530): `studios.ts` `mapDock` (Maps over Layers, History's time bar, folded on small windows), `DockKey` `map-flat` (a flat map's own Map Studio layout), `panelFits` (a panel only on maps that can hold its things; `Dock.tsx` leaves the others out of sight); the gallery a window (`openGallery`); `DialogFrame` `beside`; Properties `MapPanel` by the page's work, `StudioSummary`, `GroundHere`, `GiveLand`; Lists `MapRows`, `LayerRow`; `map-ops.ts` `deleteWorldLayer`, `moveWorldLayer`, `orderMaps`, `showLayers`.
  Step 3c.2 (D531): `sculpt-brush.ts` (brush buttons and keys 1 to 8, [ ] and Shift+[ ], each brush's own size and strength; Alt reverses Raise and Lower in `MapView`); `Tools.tsx` `SculptToolOptions` (sliders, More… in groups, ⋯ to remove strokes); Cities' rule in one line, Add today's cities opened with the shown rules (`citiesStart`); the gallery's start year (`storyYear`) and short texts after the first visit; the solar Distances switch.
  Step 3c.3 (D532): `Dock.tsx` leaves the tool strip out where Select is the only tool; layer Properties' `layer-back-to-map`, no Design… in Map Studio; River panel help in its title; "Variation" with ⟳ (`Dialogs.tsx`, `MapGallery.tsx`); wider gallery cards; one scale bar chip; a flat map's ground in plain words.
- **Long jobs (step 1.8, D502)**: `src/ui/jobs.ts` (the rules and the jobs under way) and `components/Jobs.tsx`
  (`JobsPlace` at the right of the status bar and the star map's hint bar, `JobBar`/`JobLine` the one progress bar,
  `JobQuestionWindow`). A long job calls `startJob({ kind, key, name, share, guess, stop, losesWork, open, here,
  projectId })` and then `update`, `done(text, action, result)`, `failed`, `stopped`, `gone`; its panel reads
  `jobFor(kind, key)` and `endOf(kind, key)`. Stop through `stopJob(id)` (asks past a minute); `leaveProjectOk` before a
  project closes; `guardWindow` asks before the window closes (the desktop app: `will-prevent-unload`, icon progress).
  Shot exports: `components/ExportJob.tsx` (a stopped export's folder taken away: `POST …/exports/<job>/cancel`);
  "Open it": `POST …/open-file`. Paces remembered by kind (`learnPace`, `guessSeconds`).
- **The interface reviewed for focus and creative flow (17 December 2026, D485).** `docs/research/ui-review/`: a PDF
  with pictures, and the same as text (`review.md`, `review.json`; the texts in `texts.md`, `texts.json`). 1,986
  points in 25 parts (405 faults), the 25 ideas that matter most, 12 rules for everywhere, and every text of six words
  or more judged (keep, shorten, behind a small ?, first time only). Nothing in the app changed; the user chooses what
  to build. Before changing a screen, search `review.md` for its place or a pid.
- **Number boxes and sliders as they move (16 December 2026, D483).** Every number box steps at once with its arrows
  and the arrow keys, and is dragged up or down also while being typed in (the star screen's own copy, which waited
  for Enter, is gone); the sliders that waited to be let go follow as they move. A drag or a held key is one step to
  undo (`AppStore.beginGesture`, `endGesture`; `composeDiffs` in `world-model/schema.ts`).
- **A border's width dragged, about twice as fast (16 December 2026, D484).** While only a layer's border settings
  change, the countries' colours and the mask of the coast's border are laid back from the picture before
  (`keptFills`, `keptWhere` in `map-renderer.ts`), and the coast's border is drawn only near the layer's land
  (`nearSets`): each picture the same, pixel for pixel. A step 141 → 54 ms on the Mongols example (in software).
- **Views, links between maps, the projects popup (11 December 2026, plan D438).** `docs/VIEWS_AND_LINKS_PLAN.md`:
  the View button (map, terrain, globe; a way to see a map that changes nothing of it), the globe as a view and no
  longer a studio, links between maps made by the user alone, the projects page as a popup. Four steps, D439 to D442.
  **Step 1 done** (D439): the View button at the right of the studios' bar (`src/ui/map-views.ts`: which views a map
  has; kept per map on this computer, never in undo; in Presentation it sets what shots and exports show, as a
  step); the Globe studio gone, the globe drawn in the Map panel's place of the map open (`store.globeShown`), its
  Look and films a sheet at its side, no zoom past the Moon on a planet map (`GlobeView.setFar`).
  **Step 2 done** (D440): the projects as a popup (`ProjectsPage`, `.pp-back`): a window in the middle at the start
  (the desktop app's window that small, made full once a project is open: `POST /api/window`, `windowFull` in
  `src/desktop/main.ts`), and over the open project by File › Projects… (`store.showProjects`, `switchProject`);
  File › Close project is what Projects… did before.
  **Step 3 done** (D441): links between maps (`src/domain/links.ts`: kept on the closer map, `parent_space_id` and
  `settings.link`; `ui/components/Links.tsx`: the link window, "Links to other maps" in a map's Properties, "Its map"
  in a country's, city's or area's, the crumb beside the map's name; `ui/link-actions.ts`: open the wider map at the
  thing, take it in hand to place it); the Maps list a tree.
  **Step 4 done** (D442): the same links outward (a planet map as a body of a solar system, that as a star of a star
  map, that as a star system of a galaxy: `link.body`, `link.name`; "Its map" in a star's Properties), and the globe
  going out as far as they lead (`globeReach` in `links.ts`; `Reach`, `REACH_KM` in `globe3d/far.ts`;
  `GlobeView.setReach`, which replaced `setFar`; the path out carries its end, `PathStart.topKm`).
  **Freed (D450)**: any map linked to any map (a fourth kind, "a place of its own", `link.kind: 'part'`;
  `linkKindsFor` by the wider map alone); a map's menu by a right click in the Maps list and in the Map menu
  (`mapMenuItems` in `ui/link-actions.ts`): rename, copy, link, delete (`renameMap` in `links.ts`; `copyMap`,
  `deleteMap` in the new `domain/map-ops.ts`; undo brings a deleted map back whole).
- **A solar system of the user's own (11 December 2026, D451).** The gallery's "Custom solar system" starts blank
  (`createSpaceMap(…, own)`; `settings.space.own`). `space/own-system.ts` (bodies, Kepler, catalogue, orbits),
  `domain/own-system.ts` (add, change, remove; a planet's map by the planet maker from its orbit; a map linked as a
  new planet), `ui/components/OwnSystem.tsx` (the buttons, the window, the panel, the menu). `SpaceScene.own` marks
  it; body numbers start at 1001, clear of the real system's (whose photographs and Sun are drawn by number).
- **A Mac build (11 December 2026, D449).** `.github/workflows/mac.yml` (by hand): the desktop test, the globe
  through Metal, two disk images (Apple's chips, Intel), unsigned. `windows.yml` has a choice `installer` (5 minutes).
- **The globe on Windows graphics cards (11 December 2026, D437).** It never appeared there: its main program read
  17 pictures and Direct3D allows 16. Now 16 (the air's two as layers of one); a failure is said, not retried without
  end; a unit test counts the pictures and the Windows build opens the globe through Direct3D
  (`e2e/globe-direct3d.e2e.ts`).
- **All the work in one branch (10 December 2026, D436).** `claude/nifty-pascal-tkzcet` holds the main line, the
  globe (D443 to D448), the planets' close-ups (D432, D433) and the galaxy (D434, D435); two branches' numbers were
  changed to fit (D370, D371 → D432, D433; D380, D381 → D434, D435). Its Windows build passes; it takes about 95
  minutes now, the galaxy's interface test being slow on a machine without a graphics card (D436).
- **The rest of the software (from 6 December 2026; the planet work paused by the user).** Faults seen in the app,
  mended (D353): long names in the lists wrap beside their colour square; the examples' captions no longer cover their
  shots' titles; an event cut short in a fixed events box ends with "…"; the names of areas and points keep off the
  countries' and cities' names.
  The New map page in the user's layout (D354): Planets (Earth, Create a new planet in beta, Earth through time),
  Flat (blank, region, city), Space (our and a custom solar system, star maps, galaxies); no ready-made places.
  The Earth's relief as sharp at every size of view (D355): the finer heights' zoom is chosen by the screen's pixels
  (cells 0.6 to 1.25 pixels wide, up to 400 tiles, 900 for an export), built 12 times faster and a part at a time,
  the last grid kept until the next is ready, coarser heights first in a new place; the bundled grid from 2,800 m a
  pixel; the Caspian's squares in the water mended. (`src/terrain/detail.ts`, `detail-cache.ts`.)
  Its faults mended and its downloads faster (D356): many tiles to a request, the most wanted first, what is no longer
  wanted dropped; the finest kept grid that covers the view drawn, never a coarser one after it; a loading note.
  Drawn nested and made in a worker (D357): up to three grids at once (what was sharp stays, over what covers the
  view), soft edges, a grid fading in over 0.3 s; tiles decoded and grids built off the interface's thread
  (`detail-maker.ts`, `detail-worker.ts` → `dist/ui/detail-worker.js`); planets and exports draw as before.
  Prepared ahead on asking (D358): View → Prepare the Earth's heights: the whole Earth (zoom 7; about 1 GB with our
  own zooms 6 to 2 averaged from it, drawn in their place) or the area in view down to a chosen width, its size shown
  first; run by the local data service (`src/server/terrain-prepare.ts`), stoppable; offline after.
  The Earth's richer relief (D359): `rich` in a map's terrain look, on when an Earth map's terrain is turned on, a
  tick box in the terrain's settings (maps kept before as they were; never a planet's): the bold shapes' slopes
  across 8 pixels added to the fine ones' with the exaggeration of their own distance, a soft shadow in hollows,
  shadows eased towards their deepest (`RICH_RELIEF` in `src/terrain/look.ts`; `boldAt`, `toned` in the shader).
  Posters (D360): File → Export a poster (A4 to A0 and the American sizes, 150 or 300 dpi, PDF or PNG, title,
  credits in the corner): the working view drawn in pieces of about 2,000 pixels with map around each, each its own
  heights (`src/presentation/poster.ts`), written band by band by the data service (`src/export/poster-file.ts`);
  the relief lit as on the screen (`lookPx` in the shader). Terrain pictures over 33 million pixels drawn in parts
  (the browser gives no more at once).
  More faults seen in the app, mended (D370): the start page shows all six examples; an arrow where a group's tabs are
  cut off; Escape closes the dialog on top (a date picker in one first); the Groups panel's "+ Group" and ✕ in place;
  the New event dialog's groups closer together (`useEscapeCloses` in `shell/DialogFrame.tsx`).
  The whole app plain grey with square corners (D371; the user's wish): the colours in `:root` of `styles.css`, blue only
  for what is chosen (`--accent`) and for blue text (`--accent-text`); the timeline's canvases and the desktop window alike.
  The projects page (D372, `components/ProjectsPage.tsx`): tiles with pictures (`ui/thumbnail.ts`, kept in the project's
  folder), a right-click menu (open, rename, duplicate, show in folder, copy location, information, delete), Recently
  deleted for 30 days (`ProjectRegistry.remove`, `restore`, `purge`, `deleted`), information (`details`).
  Set thumbnail… (any picture, `pictureForTile`, kept as `thumbnail-own.jpg`) (D373). Each project a card, four in a
  row: its first map's kind and name, its years (`details().span`), picture, name, counts, a ⋯ menu (D374).
  (D375) A paper at any sharpness, typed or worked out from the pixels across typed (`dpiForAcross`, `mostDpi`).
  The picture alone: no title or credits on it (the credits in the file's information and a text file beside
  it). Or a size in pixels, the screen's shape, 1,000 pixels across to 10,000 million pixels (`PIXEL_SIZES`,
  `widthFor` in `poster.ts`; limits and the rough file size in `src/export/poster-size.ts`; the disk checked first), as
  a PNG (wide ones in lower bands, `bandRows`) or a zoomable picture: pieces on whole tiles (`alignedPieces`), each cut
  into WebP tiles with its halves to an eighth, its sixteenths gathered and cut down to one pixel at the end; written
  by `TileSetFile` as a Deep Zoom folder with a page of its own that shows it (`src/export/zoom-viewer.ts`).
  (D376) The timeline: a plain drag over empty time draws the box (Ctrl adds); Ctrl+click adds one; the middle
  button drags along; Delete asks nothing (`deleteChanges`, `cmd.deleteEffects`); a strip of **All changes** under
  the events, each named after its event ("No event", "Starting map"), clicked, boxed and deleted like events.
  (D378) The story line: **Tracks | Story line** in the timeline's head; events as stops on a line that splits where
  things overlap and joins again, longer events as grounds that fold, an even ruler with quiet gaps marked (or by
  time), one story or a line a group (`src/ui/storyline-layout.ts`, pure; `components/StoryLine.tsx`). Plan: D377.
  (D379) Story lines kept in the project (table `story`; `src/domain/story.ts`), several each; the panel **Story
  line design** (Look: 5 themes and 65 settings in 8 sections, `src/ui/story-style.ts`; Chosen; Added); each event's
  and line's own look; cards with picture and description; placed pictures (or faint references), notes, words and
  drawn lines held to events; crowds gathered into one stop zoomed out; saved as PNG or SVG (`storyExport`).
  (D380) Flat maps overhauled: a plan, not built (`docs/FLAT_MAPS_PLAN.md`; pictures in `docs/research/flat-maps/`):
  a page of Map Studio with a build bar (Ground to Sheet), layers grouped by kind, a Library, looks as styles; Send
  to… other software and back by the same layer names; the user took the six recommendations and asked for fewer
  steps: five, about nine sessions.
  (D381) **Flat maps, step 1: a real flat map.** Any rectangle in its own unit (metres, miles, feet, yards or one of
  the user's own), made in the gallery (width, height, unit, ground); settings under `settings.flat` of the map
  (`src/domain/flat.ts`: `flatOf`, `createFlatPlan`, `setFlat`; old flat maps keep their square, their plain look and
  no ground). Its things in plan metres (gnomonic × radius, `planOf`/`lonLatOfPlan`) in the new table `flat_thing`,
  its heights in 64-cell tiles in `flat_tile` (file format 10). Map Studio's **build bar** (Ground … Sheet, a tick
  where a step has something; the look) and the **Build** tool (B) with each step's options (`ui/components/
  FlatBuild.tsx`, `ui/flat-tool.ts`); **Layers grouped by kind** (Names, Symbols, Buildings, Roads and streets,
  Your pictures, Land cover, Rivers and lakes, Ground, Sheet), then "Districts and owners"; Properties of the map
  (size, unit) and of the thing chosen. Drawn by `render-engine/flat-draw.ts`: the paper, ground and water, land
  inside the kept base picture; roads, buildings and symbols a kept picture of their own that slides while the map
  is dragged; names placed every frame, readable at every zoom. GeoJSON of a flat map in plan metres, its things
  included. Speed with 30,000 buildings at 1,916 × 1,118 (headless, no graphics card): dragging 60 frames a second at
  every zoom; a whole new picture 48 ms (houses a few pixels across drawn as blocks; one stroked path of them took
  3.7 s), at most 126 ms.
  (D382) **Flat maps, step 2: ground and water** (`src/domain/flat-ground.ts`), checked through the interface. A
  lake fills its hollow from the bottom (`spillLevel`: the water runs to the hollow's bottom, rises, and runs away
  only at the map's edge or into the sea); a river's way is the whole ground flooded inwards from the edge and the
  sea, the lowest first (`downhill`: each cell's way out is the neighbour the water came from, 90 to 170 ms); one
  spot height for each summit; height pictures smoothed once (no steps from 256 grey levels) and stretched back to
  the heights asked; the options bar no taller with the picture button.
  (D383) City maps for modern and future cities: a design, not built (`docs/CITY_MAPS_PLAN.md`; pictures in
  `docs/research/city-maps/`): a flat map with the city tools; a painted plan and nine levels made by the app and
  changed by hand; redo an area with Try another, keeping what is locked; years on everything and a future kit;
  glTF, OSM and GeoPackage besides the flat maps' exports; five steps after the flat maps' five, about eleven
  sessions, the first making a flat map city-size (2 million buildings); three choices left to the user.
  Rethought in D387 (below): the plan and its pictures now describe that design, not this one.
  (D384) **Flat maps, step 3: Send to…** (`src/presentation/flat-send.ts`, `ui/components/FlatSend.tsx`): the layers
  of the Layers panel (`sendLayers`, bottom first, the ground in parts) drawn one at a time by the painter
  (`FlatPainter.only`: a layer, or a part of the ground or the sheet; names of other layers placed unseen) at 2,000
  to 8,000 pixels (`sendCamera`), packed as a PSD (`psdOf`, `ag-psd`), a layered SVG (`svgOf`, the SVG pen of D115)
  with `make-layers.jsx` for Illustrator, or a PNG for each layer with `build-composition.jsx` for After Effects; a
  where-file beside (`whereFile`). Written by the service into a new folder of the exports (`POST …/send`, then each
  file in pieces of 32 MB, `?file=…&at=…`).
  (D385) **Flat maps, step 4**: the land, roads, buildings, symbols and names tools tried with the mouse and mended.
  A click inside a block of streets fills it (`blockAt`, `domain/flat-things.ts`: roads, rivers and lakes drawn into
  a grid round the click, the block flooded from it, its outline by `lakeOutline`, a pavement's width from the
  roads); no two houses closer than half a metre (`ringsOverlap`, a true test of two outlines, in `housesAlong`);
  point names try more places before they are left out (centred ones up and down); Maki and Temaki in Data sources.
  (D386) **Flat maps, step 5**: pictures and the sheet tried with the mouse and mended. GIF and WebP animations
  read frame by frame (`animationEntry`, `render-engine/assets.ts`, WebCodecs' `ImageDecoder`) and played with videos
  in shots and exports (`FlatPainter.mediaChannel`; `flatMoves` keys the base picture by time only when something
  moves; the working view stays on frame 0); a turned picture chosen by its true outline; screen pictures at their own
  size, drawn last; a placed picture waits for its own shape; **Line up by two points** (`lineUp`, a move, scale and
  turn from two pairs of points; `store.flatLineup`); the sheet's box (`sheetBox`, `flatFit`, `domain/flat.ts`) used
  by Whole map, the first view, posters of the whole map (`flatWholeCamera`) and Send to… (the where-file's corner is
  the paper's).
  (D631) **Flat maps, later step 1a: drawn parts of looks** (`FlatSettings.marks`, `flat-marks.ts`, `seaDistance`): shore lines and compass rose (Old map), grid and measuring lines (Blueprint), glow on bright roads (Film); ticks in the look's window, on for a map newly set to the look, off for kept maps (identical pixels). `test/flat-marks.test.ts`.
  (D639) **Hachures** (`marks.hachures`, `flat-hachures.ts`): strokes down the slope by tiles of 128 spacings, the ground smoothed to the strokes' size; see the status line above.
  (D387) **City maps rethought: the user invents, the app builds** (a design, not built; a standing wish in
  `CLAUDE.md`): no ready-made parts, periods or places of the app's own; four building blocks (lines, areas,
  buildings, marks and names) with kinds made by the user; a library (kinds, stamps, recipes, looks, name lists);
  makers only where asked (Fill by a recipe or "like there", Connect, Repeat, Divide, Names, Years); Find and change;
  any height and level; years, ground and sea set by the user; seven tests for every tool; steps C1 to C5 (about
  eleven sessions), the first turning the flat maps' fixed lists of kinds (`src/domain/flat-things.ts`) into starter
  kinds the user can change; four choices left to the user.
  (D388) **City maps: templates of real city parts** (a design, not built): for the makers only, templates of
  common real parts in three forms (fabric, strip, site), picked for an outlined place from what fits there, then
  changed freely; their starting numbers measured from 31 real neighbourhoods and 14 seafronts
  (`docs/research/city-maps/real/`, OpenStreetMap), which also give each template its test; steps C3 and C4 grow
  (about thirteen sessions in all).
  (D443) **The globe**: planned, then built in five steps (`docs/GLOBE_PLAN.md`;
  pictures and a concept renderer in `docs/research/globe/`). A Globe tab with five views (Map, Photo, Sun, Moon,
  Station); the Sun and the Moon placed by the date, eclipses both ways (checked: within 19 to 46 km of NASA's 2024
  path); your map on the sphere in six looks; any planet; a zoom out handing over to the Space maps; 18 ideas for
  beauty and 12 for speed. Estimated on the user's card: 1.7 to 9.8 ms a frame at 1,920 × 1,080 with the air at
  half size (the air is 58 to 74 % of a frame); first step measures it on the user's PC. Kept apart: own folder,
  bundle and drawing surface; reads maps and planets, never writes them. Five steps, all in one session (the user).
  **Step 1 done** (D444): a sixth studio, Globe (since D439 a view of the map open, not a studio): the Earth from NASA's pictures shipped with the app
  (`data/globe`, 16 MB), the real Sun for any date and hour, the time played, four views glided between, a free
  camera, quick while moving and sharp when still, a frame meter, a speed test, pictures to 3,840 × 2,160; the stars
  as 333,292 points over the Milky Way's glow (Gaia's terms: not for use that is sold).
  **Step 2 done** (D445): an Earth map on the globe in six looks (Photo, Map, Atlas, Tint, Night lines, Glass), with a
  strength and its names upright over the globe, at History's date; drawn by the app's own map drawing as a flat
  picture of the whole world and, at rest close in, a sharper one of the view; Map, Atlas and Glass under a lamp.
  **Step 3 done** (D446): two views more (Earth and Moon; Sunrise from the station's height); eclipses of the Sun and
  of the Moon found before or after the moment shown (NASA's moments within 1.5 minutes), named, and seen from space or
  from the ground: the Moon's shadow on the Earth, the corona at totality, the ring through a Sun filter, the Moon dark
  red in the Earth's shadow (shown as the eye adapts).
  **Step 4 done** (D447): any world: the seven planets where they are for the date, turning as the IAU says (their
  seasons right), Saturn's rings; and your invented planet (the map open: its relief and its ground's colours mapped to
  the globe's light, its sea by depth; its size, day, year, tilt and air from its settings); a look editor for it (the
  sea's, the land's and the sky's colours, rings, looks kept by name).
  **Step 5 done** (D448): camera paths (round the world; the station's orbit, its look kept; over the Moon's shadow; out
  to the galaxy); films of any of them (MP4 or WebM, to 3,840 × 2,160, each frame at full quality); past the Moon the
  wheel goes on out, the Space maps laid over the globe (the solar system, the nearby stars, the Milky Way, each faded
  into the next; the sky never black between), the camera still among the stars there as the clock runs. **The five
  steps are done.**
  (D389) **City maps: the whole city** (a design, not built): the building tools in a column on the left (step C0
  moves today's two bars; `BuildBar` in `src/ui/components/FlatBuild.tsx`); a fourth form of template, the layout of
  a city's main roads (six, from 24 real cities measured); old-town templates (15 walled towns); Skyline, the side
  view and the tilted map (two real centres of towers); detail in two depths (the structure kept, the close-up drawn
  from the kind, "Make real"); guides and symmetry; steps C0 to C6, about twenty sessions.
  (D390) **Step C0, the tools to the left**: on a flat map in Map Studio the Tools panel draws `BuildTools`
  (`FlatBuild.tsx`: the column of tools, and `FlatToolOptions` beside it) in place of the strip, and is 280 pixels
  wide meanwhile (`buildToolsLeft`, `BUILD_TOOLS_W`; `Dock.tsx` widens the panel without changing the kept
  layout); `FlatTop` puts the look and Send to… in the studios' bar; with the Tools panel out of view `App.tsx`
  shows the bars along the top as before (`BuildBar`, the options bar). Pictures: `docs/research/city-maps/c0/`.
  (D391) **City size**: things made in great numbers are kept by the square kilometre (`flat_chunk`,
  `src/domain/flat-chunks.ts`; ids `<square>#<n>`; `addThings(…, { packed: true })`), things drawn by hand stay
  rows. Read a map's things with `thingsIn` (a box), `eachThing`, `thingCount`, `packedCounts` (`flat.ts`):
  `thingsOf` gives the rows only. `FlatPainter.scene()` chooses near, far (kept pictures from `chunkFar`,
  `drawFar`) or exact (exports). Measured at 2.38 million things: `test/flat-city.test.ts`, D391.
  (D428) While a map is dragged the kept pictures slide and only the strips they lack are drawn (the renderer's paint
  region): `drawnBoxes` gives the painter each strip's plan box, `eachBox` cuts the drawing at it, and `scene()` takes
  far or near from the whole view. `test/flat-strips.test.ts`.
  (D429) Ask a city's squares without unpacking them: `chunkAsk(row)` (columns: kind, layer, details, order) and
  `eachShape(row, fn)`; `findThings` does. `chunkYears(row)`, `mapYears`, `yearBand`: pictures are kept within a
  band of years (`viewKey`; each far picture by its own squares' years; `test/flat-year-bands.test.ts`). A small
  picture of the working view sets the painter's `sketch` (far pictures in steps, wait for `lastCity.pending`).
  (D430) The three files of a flat map (`flatGltf`, `flatOsm`, `flatLayers`) take a plan box last: only the part
  (`eachThingIn`); Export data gives the view's (`viewBox`). Limits: `GLTF_MOST`, `OSM_MOST`, `GPKG_MOST`.
  (D431) **The city tools' kept interface test: `e2e/city-maps.e2e.ts`** (20 seconds; in `check-all.sh`). Add a step
  there with a new city tool. The speed trial at city size: `docs/research/city-maps/kit/big-city.cjs`.
  (D392) **Kinds of your own**: `src/domain/flat-kinds.ts` holds the starter kinds (the lists that were in
  `flat-things.ts`), the project's own (`flat_kind`; a row with a starter's id is that starter changed; `gone`,
  `into_id`), `kindsOf(world)`, `useKinds(world)` and the commands (`addKind`, `changeKind`, `deleteKind`,
  `joinKind`, `resetKind`). `roadClass(id)`, `coverOf`, `buildingClass`, `nameKind` read the kinds in use: call
  `useKinds(world)` first where a world is worked on outside the painter and the store. The interface:
  `src/ui/components/FlatKinds.tsx` (`KindChooser` in the tools' panel, `SaveAsKind` in a thing's settings).
  (D393) **Heights, levels, years, packs**: a thing's `props.height`, `floors`, `lvl` (its level), `built`, `gone`;
  a map's `levels`, `front`, `others` in its flat settings. The painter draws what `seen` says (the timeline's year,
  hidden levels) level by level (`eachLevel`); `MapRenderer.render` sets `flatPainter.year`. The interface:
  `FlatLevels.tsx` (levels in Layers, a thing's height, level and years), `FlatLibrary.tsx` (the library and packs).
  (D394) **Layouts**: `src/domain/flat-layout.ts` holds the six layouts (`LAYOUTS` with their fields,
  `layoutDefaults`, `layoutLines`: pure geometry cut to the outline, the water and steep ground; `layOut`: the
  command; `myLayouts`, `saveLayout`: rows of `flat_kind` with the block `layout`). The tool: the step `layout`
  (`MAKE_STEPS` in `flat.ts`), `store.flatLayout` (the outline and centre while tried), `layoutTried` and
  `keepLayout` in `flat-tool.ts`, the panel `FlatLayout.tsx`. A new maker goes the same way.
  (D395) **Pens and lock**: a line kind's `water` (`overWater(k)`: bridge, tunnel, none) and `meets`
  (`meetsOf(k)`: join, over, under) in `flat-kinds.ts`; `drawRoads` draws under, joining, over in that order and
  a tunnel from `dryRuns`. A thing's `props.locked`: `updateThing` refuses new points, `removeThings` leaves it;
  a maker must skip locked things. The pen's keys (Alt, I) are in `flat-tool.ts` (`pickUp`).
  (D396) **Many at once, and stamps**: `src/domain/flat-stamps.ts` (`thingsInBox`, `thingsByIds`,
  `transformThings`: move, turn, scale in one step, packed things re-homed, so ids change and are returned;
  `lockThings`, `copyThings`, `addMany`; `stampOf`, `stampThings`, `placeStamp`, `saveStamp`: rows of `flat_kind`
  with the block `stamp`). `store.flatMany` holds the ids chosen together (`chooseFlat`, `flatManyThings` in
  `flat-tool.ts`; the drags `pick` and `move-many`); the step `stamp`; the panels in `FlatStamps.tsx`. A pack's
  `saved` carries the rows of the blocks `stamp` and `layout` (`SAVED_BLOCKS` in `flat-kinds.ts`).
  (D397) **Repeat**: `src/domain/flat-repeat.ts` (`repeatPlacements`: pure, from a place, the numbers and a
  seed; `repeatGround`: water and what is built, indexed by 64 m cells; `repeatOnMap`). The step `repeat`;
  `store.flatRepeat` (what was chosen when the tool was taken, as a stamp and as places, and the place tried);
  `enterRepeat`, `repeatTried`, `keepRepeat` in `flat-tool.ts`; the panel `FlatRepeat.tsx`.
  (D398) **Connect**: `src/domain/flat-connect.ts` (`connectGround`: heights, water, buildings; `connectWay`:
  pure, a grid of some 50,000 cells over `connectBox`, A* with costs for water by the kind, buildings, room
  beside both and slope, then straightened; `connectOnMap`: one line). The step `connect`; `store.flatConnect`
  (the places); `connectTried`, `keepConnect` in `flat-tool.ts`; the panel `FlatConnect.tsx`.
  (D399) **Guides and symmetry**: `src/domain/flat-guides.ts` (pure: `snapToGuides`; `symmetryOf`, the parts as
  `SymOp`s (mirrored or not, then turned), `expandSymmetry`, `siblingsOf`, `followed`). A map's settings hold
  `guides`, `guidesShown`, `snap` and `symmetry` (`{ guide, run }`). `addThings` puts a thing in every part
  (`{ symmetry: false }`: as given); `updateThing`, `removeThings` and `transformThings` carry the other parts,
  found where they must lie by the mark `props.twin` (`<run>:<n>`) and `props.twinAt`. In `flat-tool.ts`:
  `guided` (every pen's place), the drag `guide`, the guides and the other parts' pointers on the overlay. The
  step `guides` (`HELP_STEPS`); the panel `FlatGuides.tsx` (`SymmetryNote` in every tool's panel).
  (D400) **Fill** (step C3, first part): `src/domain/flat-fill.ts` (`Recipe`; `FILL_TEMPLATES`, each naming
  its real `family` in `numbers.json`; `fillArea`: pure, in the area's own frame: a grid of streets fitted to
  the outline's box, cut to the outline and where `streetFree` says no; the blocks; buildings along each
  block's edges by the recipe's `stand`; `joinEnds`: a street's ends carried on to the road they stop short of;
  `plainRing`; `fillOnMap`: one step through `addMany`). The step `fill`; `store.flatFill` (the outline, and
  `inset` for a clicked block, whose outline lies at the roads' edges); `fillPick`, `fillTried`, `keepFill` in
  `flat-tool.ts`; the panel `FlatFill.tsx`. **The templates' test**: `docs/research/city-maps/real/made.ts`
  (what each makes, written as a real sample) and `made.py` (measured by `measure.fabric`, beside the real
  range; exit 1 if any is outside): run both after any change to a template or to `fillArea`.
  (D401) Six templates. `Recipe.bent` (the grid's inner crossings moved by lot: streets are lines through
  them, blocks the four-sided cells cut to the outline, a side `inner` where it lies on a street made here)
  and `Recipe.askew` (each on its lot: the house turned, set back until its foremost corner is on the front
  line; wall to wall: one lean a block, the back corners moved along the street). Both optional in a recipe
  (absent: 0). `joinEnds` carries on the ends of lines of any number of points.
  (D402) Seven templates. The stand `free`: per block, sizes drawn until `Recipe.cover` per cent of its ground
  is reached, the biggest placed first, up to 160 tries each (by lot inside the block; `joined`: against one
  placed before; `onFront`: on a side's front line). `made.ts` fills a whole number of blocks each way.
  (D403) Templates of the user's own: rows of `flat_kind` with the block `recipe` (`myRecipes`, `saveRecipe`,
  `deleteRecipe`; `recipeFrom` makes one read from a file whole; `sameRecipe`; `templateOf`: the app's by its
  id, the user's as `my:` and its id), carried by packs (`SAVED_BLOCKS`). `store.flatFillPeek`: the template
  pointed at; `fillShown` gives the recipe on the map. `fillLast`, `changeLastFill`: the last fill, while the
  tables' revisions are as it left them, undone with its area put back.
  (D406) Eight templates. `Recipe.closes` (per cent; optional, absent: 0): in `fillArea` the long streets are
  laid in runs; a stretch between two crossings is by lot left shut at one end (`endAt`: how far from the
  crossing it stops, and the quad of the house across its end, added after the blocks' buildings where
  `Recipe.ends` and the stand allow). The blocks' faces are found from the streets as laid, so two blocks
  join round a shut end. A house on its lot much narrower than the recipe's width (under six tenths) is held
  to a depth of two and a half times its width, before and after the turn off square.
  (D407) Fills remembered: `fillOnMap` with `remember` marks each thing (`props.fill`, the fill's id) and
  writes a record (`Filled`: name, template, outline, inset, recipe, seed) in one row of `flat_tile` whose
  `space_id` is the map's id and `#fill` (`i`: its number among the map's fills). `fillsOf` (latest first),
  `fillThings`, `fillAt` (the latest whose outline holds the point and that still has things), `fillGoes`,
  `takeOutFill`, `changeFillOnMap` (out and in, one step). A thing loses the mark when it is changed by hand:
  in `updateThing` (anything but locking; `ownProps`), in `transformed` (moves, copies), in `stampOf`.
  `store.flatFillOld` (the fill offered), `store.flatFill.again` (the fill being changed: `fillTried` gives
  `repeatGround` and `joinEnds` a `not`, so its things count as not there; the overlay lays a veil of the
  look's paper over the area and draws what stays, `filled.stays`); `fillOld`, `changeOldFill`,
  `takeOutOldFill`, `fillOldBlock`, `cancelFill` in `flat-tool.ts`.
- **"Like there"** (D408, `src/domain/flat-like.ts`): `likePlace(lines, buildings, outline, base)` (pure) and
  `likeThere(world, spaceId, outline, base, ok)`. The streets' parts in or near the outline (pieces of 25 m);
  the two ways they run (the length-weighted bearing, period 90°); each way's lines gathered by their offset,
  the usual step a block's side; bent from the turn of the parts off their way (the straighter way); dead ends
  from line ends well inside that meet no other line. Each building against the nearer of its two streets (a
  corner to the long streets): width, depth, turn, front; walls shared by a grid of neighbours; the stand from
  the share of shared walls, of houses on the cross streets, the spread of the fronts and long buildings lying
  both ways; gaps and open lots along each side of each street between the streets across. `fillLike` in
  `flat-tool.ts`; `flatTool.fill.like`; the template id `like` in the panel.
- **Sites** (D414, `src/domain/flat-site.ts`): `SiteRecipe` (ground, edge, paths, trees, pitches, buildings,
  aisles, stalls: kinds and numbers), `SITE_TEMPLATES` (seven, their hints quoting the measurements),
  `siteFrom` (cleaned), `PITCH_SIZES`, `siteIn(outline, recipe, seed)` → `SiteMade` (areas, lines, buildings
  and what to tell: hectares, metres of path, pitches, share built, stalls): a frame along the outline's long
  side; buildings from one corner, pitches from the other; stalls in double rows; aisles as many as the width
  holds; a path round inside the edge, then a grid or winding paths until the metres asked; lines cut where
  they would cross a building or a pitch; tree clumps off everything. `siteOnMap` (one step, `Site: <name>`).
  The step `site` in `MAKE_STEPS`; `flatTool.site` (`template`, `r`, `seed`, `pick`); the store's `flatSite`
  (`space`, `outline`, `on`: the area clicked, which keeps its ground); `sitePlace`, `siteTried` (kept per
  settings), `sitePick`, `keepSite` in `flat-tool.ts`; the panel `FlatSite.tsx`. Three starter kinds of land
  (`pitch`, `parking`, `cemetery`). The measurements: `docs/research/city-maps/real/sites.py`, `sites.json`.
- **Looks of your own** (D413, `src/domain/flat-looks.ts`): a row of `flat_kind` of the block `look`
  (`SAVED_BLOCKS`), props `{ base, colours }`: `myLooks`, `myLook`, `addLook`, `changeLook` (a part given as
  null goes back), `deleteLook`, `makeLookFor` (made and set on a map in one step), `coloursFrom` (cleaned),
  `LOOK_PARTS` (what the panel shows). A map's settings carry `own` (the look's id; `look` is then its base).
  The painter: `paletteOf(world, f)` (the base's palette with the colours changed, kept per revision of
  `flat_kind`; `base` set on it) and `lookKey(world, f)` in the keys of the kept ground and far pictures.
  The panel `FlatLooks.tsx` (`FlatLookDialog`, the dialog `flat-look`, at the side; `LookChooser` in the top
  bar).
- **Names from lists** (D412, `src/domain/flat-names.ts`): a list is a row of `flat_kind` of the block `names`
  (`SAVED_BLOCKS`, so packs carry it): `nameLists`, `saveNameList`, `deleteNameList`, `namesFromText` (one to a
  line, each once). `nameThings(world, spaceId, ids, list, { lot, more, again, show, seed })` names many in one
  step: the biggest first, `namesInUse` (counted once per change of the tables) kept out; `show` (a name kind)
  adds a text inside each closed outline (`insideOf`). `namesFor`, `moreLike` (names of several words joined
  anew; one word: a chain of letters). The panel `FlatNames.tsx` (`NamesFromList` in the step Names;
  `ManyNames` in the panel for many chosen); `flatTool.names.list/lot/again/more/show/seed`. Opening Names
  keeps the things chosen (every other step lets them go).
- **Find** (D411, `src/domain/flat-find.ts`): `Question` (the rules), `questionFrom` (checked), `findThings(world,
  spaceId, q)` (ids; one walk through `eachThing`, kept by the tables' revisions and the question; `near` by
  an index of the near things' pieces in squares, and the rings of areas and lakes), `keptQuestions`,
  `keepQuestion`, `dropQuestion` (rows of `flat_tile` with `space_id = <map>#find`). `changeThings(world, ids,
  patch)` in `flat-stamps.ts`: a setting given to many or taken away (null), packed or not, the locked left,
  the fill's mark dropped. The panel `FlatFind.tsx` (`FindOptions`; `ManyChange`, shown in the panel for many
  chosen); `flatTool.find.q`; the step `find` in `HELP_STEPS`.
- **A wall, gates, a square** (D410, `src/domain/flat-walled.ts`): a recipe's `wall` (a line kind), `gates`
  (a number) or `gateAt` (each so far round the outline, 0 to 1: the user's clicks), `square`. `fillArea` hands
  such a recipe to `walledFill(fill, outline, r, seed, o)`: the plain fill inside `insetRing(outline,
  wallRoom(r))`, then the square (the block nearest the middle: its buildings out, an area), the wall (the
  outline in pieces between the gates, `FillMade.walls`), a street through each gate to the nearest street
  (`FillMade.gates`: where they stand). `toggleGate` (a click on the wall), `ringDistance`. `fillOnMap` puts
  areas and walls on the map with the rest; `saveRecipe` leaves `gateAt` out. In `flat-tool.ts`: the click on
  the wall (the Fill press), `noGates` (a new place), the overlay's wall and gates.
- **Strip** (D409, `src/domain/flat-strip.ts`): `Band` (land, line, row, gap), `STRIP_TEMPLATES`,
  `stripAlong(line, bands, side, seed, {keepBuilding})` (pure: the line smoothed and made dense, each band's
  edges the line moved sideways, folds left out, evened over half the distance; a row's houses set along its
  front line), `drySide`, `toShore(line, wet, reach)` (each point to the water's edge across the line, the
  offsets evened), `stripOnMap` (one step). `store.flatStrip` (the line), `flatTool.strip` (template, bands,
  side, seed, shore); `stripPlace`, `stripTried` (cached), `stripSideNow`, `stripMoved`, `keepStrip` in
  `flat-tool.ts`; the panel `FlatStrip.tsx`.
  **D415**: bands `piers` (land out at the other side of the line, one every so far; far ends kept apart) and
  `stops` (platforms beside the line); `both` in `stripAlong`'s options and on a template (band 1 on the line
  itself, the rest at both sides; `flatTool.strip.side` 2); `stripRoom(bands, both)` (the whole width); the
  starter line kind `trees` (style dots); eight more templates from `docs/research/city-maps/real/strips.json`.
- **The close-up** (D416, `src/domain/flat-close.ts`): a line kind's `pave`, `lanes`, `treesEvery`, `lampsEvery`
  (`RoadClass`; 0 or absent: none; a stored row is merged over its starter, so "none" is 0). `closeUpOf(kind)`,
  `laneLines`, `closePlaces`, `closeSpots` (pure). Drawn in `drawRoads` of `flat-draw.ts` when the map's
  `FlatSettings.close` is above 0 (`CLOSE_VERSION`; new maps have it, kept maps 0) and a metre is more than
  1.2 pixels (whole from 2.4): per group pavements, then trees and lamps, under the carriageways; lane lines
  after each road's fill. Spots are cached by thing. Not when `only` is set (Send to…); a thing with
  `props.close === false` has none (kept for Make real). The tick: `flat-close` in `FlatTop`; the fields in
  `FlatKinds.tsx`. A tick box in focus lets Ctrl shortcuts through (`App.tsx`).
  **D417** (version 2): a building kind's `roof` (`front`, `ridge`, `across`, `hip`, `flat`; `roofOf(outline,
  roof)` gives the lit and the shaded slopes and the lines; ridges and hips for four corners only, the front
  being the outline's first side, where Fill and Strip start a house) drawn at the end of `drawBuildings`; a
  land kind's `hedge` and `edgeTrees` (`edgeSpots`) drawn in `drawLand` inside the area's clip. `nearOf(x,
  version)`: a map whose `close` is 1 shows the streets' part only.
  **Make real** (D418, `src/domain/flat-real.ts`): `canMakeReal(thing, version)`, `closeAsThings` (pure: trees and
  lamps as symbols with `plan` `crown` or `post` and a true `size`; a street's pavement an area `yard`; an area's
  hedge a line `hedge` along `insetRing`; level and years carried; spots on other roads left out by a grid of the
  roads near), `makeReal` (one step: the chosen marked `real: true`, the things added as rows; at most
  `REAL_MOST`). The painter draws no pavement, trees or lamps for a road marked `real`, no hedge or edge trees
  for an area; `drawSymbols` and `symbolPx` draw a symbol with `plan` true to size. The button: `FlatReal.tsx`
  (in the chosen thing's and the many things' panels). Domain code that needs the map's kinds calls `useKinds`.
  **Skyline and heights seen** (D419, `src/domain/flat-skyline.ts`): `skylineOf(world, space, peaks, ask)` is pure
  (the buildings within the peaks' reach; `skyAt` the most a peak allows at a place, by the table `FALL` of real
  skylines; each building's place by footprint and by a lot drawn from where it stands, ranked, so exactly the share
  asked stays; `SPREAD` shapes the heights under the highest) and returns those that rise and those that go back;
  `skylineOnMap` writes them in one step (`height` in whole metres and `sky: 1`; packed buildings through
  `changePacked`, the fill's mark kept). The tool: step `skyline`, `store.flatSkyline` (the peaks), drags `reach` and
  `peak` in `flat-tool.ts`, `skylineTried` (kept by a key with the tables' revisions; not worked out while dragging),
  `keepSkyline` (joined with `setFlat({ heights: true })`), the panel `FlatSkyline.tsx`. The view: map settings
  `heights` and `hour`; the painter's `buildingFill` (`heightStep`, `heightColour`), also for the far pictures'
  specks (their `sig` carries it); `drawShadows` at the start of `drawBuildings` (each shadow filled by itself on a
  sheet of its own, laid on once; `shadowOf(hour)` gives the throw for a height of 1). Ticks `flat-heights`,
  `flat-hour` in `FlatTop`.
  **The side view** (D420, `src/domain/flat-side.ts`): `sideView(world, space, line, band, ok)` is pure (the ground
  under the line every `step`; each building within the band as an item `a`, `b` along the line, `base`, `top`,
  `depth`; roads and areas on a level with a height as decks, their sides cut to the band; listed far to near; at
  most `SIDE_MOST`), `sideItemAt`. The strip: `FlatSide.tsx` in `MapView`'s `.map-wrap` (a canvas; one scale across
  and up times `tall`; a click `chooseFlat`, a top dragged `updateThing` with `height` and no `sky`). The line:
  `store.flatSide` (transient), drawn by the drag `side` in the Skyline step when `store.flatSideDraw`; shown on
  the map by `drawFlatOverlay` with any tool.
  **The map tilted** (D421): the map setting `tilt`; `TILT` (where a height of 1 is drawn from its foot, on the
  plan) and `lightOf(hour)` in `flat-skyline.ts`; the painter's `drawRaised` at the end of `drawBuildings` (both the
  near and the middle branch): buildings with a height, sorted far to near along `TILT`, each its walls whose
  outward side faces the viewer (`wallColour`: darker the less it faces the light) and its roof; not in the far
  pictures, not in Send to…. The tick: `flat-tilt` in `FlatTop`.
  **Working in a year** (D422): `src/domain/flat-years.ts`: `builtIn` (new things get `built`), `goneFrom` (things get
  `gone`; those built that year or later are removed; locked stay; twins go along), `stoodIn` (what a fill replaces).
  The tick `flat-from-year` (`WorkYear` in `FlatTop`) sets `store.flatFromYear` (transient); `workYear()` in
  `flat-tool.ts` is the painter's year when ticked. `onLevel` (every way the interface adds things) applies `builtIn`;
  `deleteFlat` (the Delete key and buttons) uses `goneFrom`; `fillTried` counts what stood as not there and `keepFill`
  joins `goneFrom` with `fillOnMap` in one step. `flatKey` no longer ignores keys while a tick box has the focus.
  **Years** (D423): `src/domain/flat-spread.ts`: `yearAt` (the earliest date whose outline holds a place; between it
  and the date before by the distances to the two edges), `spreadOf` (buildings by their middle, lines by their first
  part, areas wholly inside by their last corner; hand years, locked things and things gone before stay; `by`: how
  many stand by each date), `spreadOnMap` (sets `built` and the mark `spr: 1`; packed things by `changePacked`). The
  step `years`: `store.flatYears` (the outlines), `flatTool.years`; in `flat-tool.ts` `yearsPlace`, `nextYear`,
  `yearsTried` (cached by key), `keepYears`, and the overlay (`yearShapes`: the trial's shapes gathered once in plan
  metres and laid on the view by a transform; boxes when far). The panel: `FlatYears.tsx`. A thing's Built box clears
  `spr`.
  **The sea by year** (D424): `FlatGround.seas` (optional, sorted `{year, sea}`; cleaned by `flatOf`, left out when
  empty), `seaIn(g, year)`, `flatIn(f, year)` (the settings with that year's sea; the same object when it is the map's
  own), `seaFrom` (a year's level set or taken away, through `setFlat`). `flatOf` stays the map as stored (`setFlat`
  writes it back whole). The painter's `under`, `overShapes`, `overTop` take `flatIn(flatOf(sp), this.year)`. The year
  shown is also kept by `useYear` (set by the renderer each frame and by `flatHere`), read by `seaNow` in
  `waterIndex`, `layoutGround` and `sideView`. The panel: `SeaLevels` in `FlatBuild.tsx`.
  **3D and OSM files** (D425): `src/domain/flat-3d.ts`: `flatGltf(world, spaceId, year)` (a `Mesh` for each kind's
  name: `prism` for buildings and lines with a height, ribbons for lines, `sheet` with `earClip` for areas and water,
  the ground thinned to 400 heights a side, the sea; one buffer as base64 in the file; glTF's y up, north -z);
  `src/domain/flat-osm.ts`: `flatOsm` (nodes and ways at latitude 0, longitude 0; `COVER_TAGS`, `ROAD_TAGS`,
  `roadTags`). Both in `DataExportDialog` (`DataExport.tsx`: `data-gltf`, `data-osm`), written through the server's
  `data-export` (which now takes `.gltf` and `.osm`). The validator and the viewer used for the check are not in the
  repository (`gltf-validator`, `three`, in a scratch folder).
  **The ground by year** (D426): in `flat-ground.ts`. Rows of `flat_tile` under the map's name with `#ground@<year>`
  (`datedOf`, kept by the table's revision): each a tile whole, as it stands from that year on. `heightsOf(world,
  spaceId, year = yearShown())` lays the map's own tiles, then each year's up to the year asked; its key ends with the
  years in force (`|y1900,2000`), and `Heights.year` is the year asked. `writeTiles(…, from)`: the keeping seen takes
  the new tile as it is, the others to be changed move by the difference (`from` null on a map with years: all of
  them; a year: that year's, made from the one before it if new, and the later ones). `groundYears`, `groundYearGone`,
  `groundIn` (the key of the years in force), `hasGroundTiles`. `sculptGround` (`from` in its options), `applyRecipe`,
  `heightsFromPicture` take the year; the app gives `workYear()`. `FlatPainter.viewKey` names the year's sea and
  `groundIn`, so the kept layers are drawn again when either changes (it named only the things' years: the fault of
  D424); `groundKept` holds the last three ground pictures. The panel: `GroundYears` in `FlatBuild.tsx`. `findThings`
  keeps its answers by the heights' key when the question is of the ground.
  **GeoPackage** (D427): `src/domain/flat-gpkg.ts`: `flatLayers(world, spaceId, year)` (a layer for each kind's name
  with its columns; `Ground: Contours` from `contourLines` of the year's heights; `GPKG_MOST`); `src/server/gpkg.ts`:
  `writeGeoPackage(file, layers)` with `node:sqlite` (application id `GPKG`, version 10300; `gpkg_spatial_ref_sys`
  with the file's own metric system `GPKG_SRS` 100000, `gpkg_contents`, `gpkg_geometry_columns`, `gpkg_extensions`; a
  table a layer, `fid` and `geom`; `gpkgBlob`: the header with the envelope, then little-endian WKB, a polygon's ring
  closed and counter-clockwise; an R-tree a layer filled as the rows go in, the standard's six triggers made
  afterwards, since they call functions only a GIS tool has; `tableName` keeps layer names safe and apart). The
  server's `data-export` takes `gpkg: { name, layers }` beside the text files; `Api.exportData(…, gpkg)`; the box
  `data-gpkg` in `DataExportDialog`. Checked with GDAL (`pyogrio`) and GDAL's `validate_gpkg.py`, in a scratch folder,
  not in the repository.
- **Divide** (D404, `src/domain/flat-divide.ts`): `lotsOf` (an outline in its own frame: a row along each long
  side cut across by widths drawn by lot, rows across the short ends, the inside; every lot cut to the outline;
  the lines between are the dividers' parts inside the outline), `cutRing` (a ring cut along a line where it
  passes from side to side, each part cut by the rest of the line), `divideOnMap`, `cutOnMap` (each several
  commands, their diffs joined into one step). The step `divide`; `store.flatDivide`; `dividePick`,
  `divideTried`, `keepDivide`, `cutAlong` in `flat-tool.ts`; the panel `FlatDivide.tsx`.
- **A number painted over the map** (D405, `src/domain/flat-paint.ts`): "how dense", a grid of bytes (0 to 100;
  `PAINT_CELLS` along the longer side) in one row of `flat_tile` whose id and `space_id` are the map's id and
  `#dense` (so `heightsOf` never reads it). `paintOf`, `denseAt` (between the cells' middles), `builtAt` (by
  lot from the place and the try), `painted` (a stroke, pure: also the picture of the stroke in hand),
  `paintDense`, `clearPaint`. Fill reads it in `fillTried`'s `keepBuilding`; the brush is a `stroke` drag in
  the step `fill` (`flatTool.fill.paint`, `dense`, `brush`).
- **The Planet Studio's overhaul** (docs/PLANET_STUDIO_PLAN.md, approved 28 November 2026: a foundation that reacts,
  then a full-detail map, in 14 steps). **Step 1, a planet always on screen** (D257): the Studio opens on the planet
  **seen from space** (the land lit by its relief, the sea by its depth), **made by itself** on opening and after any
  change to what the land is made from, **never out of date in silence** (the land there is with the other settings as
  they are, and a line saying what it waits for); the layers chosen at every step. **Step 2, the same land unless the
  geology changes** (D258): planets made from now on are of a **second calculation** (`engine: 2`; older maps keep the
  first, untouched): the history is made from the geology alone, so the star, the orbit, the tilt, the day, the air,
  the water and the life never move the land; **water is an amount** and the sea stands where it fills the land's
  hollows (a dry world keeps its relief; a deluge leaves no land); every climate, water and life layer at any moment
  of the history; the settings that make **new land** marked. **Step 3, hot worlds** (D259): what becomes of the
  water is decided from the planet's state: with too much sunlight, or too strong a greenhouse, the **seas boil
  away** and the planet is dry rock on the same land, said under the picture with the numbers that decided, with a
  switch to **keep the seas anyway** for fiction; heat makes the land bare (from 50 °C), **scorched** (100 °C) and
  **molten** (1,100 °C), coloured by its temperature and its crust; a dry world has no snow and its temperatures are
  those of its mean surface; the temperature colours cover every temperature. **Step 4, cold and airless worlds,
  first part** (D260): the sea frozen for most of the year is **sea ice** (still sea, drawn as ice: the polar seas of
  an Earth, the whole of a planet too far from its star, said under the picture with why); the Studio's temperature
  and frozen share are **the model's own**, the one its pictures are made with. **Second part** (D261): **a planet
  too small to hold its air has none** (the line that parts the worlds with air from those without across the Solar
  System), and **under too little air water is never liquid**: the seas gone into vapour with ice caps where it is
  coldest, or frozen where they stand far from the star; each said under the picture with its numbers and a switch
  to keep by hand what the physics removed. **Last part** (D262): **the day and night of a world with little or no
  air**, from the ground's own balance through the day (checked against the Moon, Mercury and Mars): its days'
  high and nights' low at every place, its lower mean, ground scorched by its days. **Step 5, first part** (D263):
  **"Why it looks like this"**, the chain of causes from the star to the surface (the light, the air, the water, the
  warmth, the rain, the surface), each link with the numbers that decided it, read from the products the picture is
  made of. **Second part** (D264): **"What changed"**: after a change of the settings, which settings moved with
  their values before and after, the planet's figures that moved (temperature, open sea, ice, forest, grass, desert,
  bare rock, rain), and a switch that marks on the picture where the surface is of another kind. **Last part**
  (D265): **tipping points marked on the sliders**: where the planet loses its air, where its seas boil away, where
  there is too little air for liquid water (from the rules, at once) and where its seas freeze over (found from the
  climate in the background), as coloured bands under the sliders and in words; the range of open seas in the
  read-outs. **Step 5 is done.** **A fault of step 3 mended** (D266, found by the slider test): just short of the
  boiling limit the rule said "seas" while the year's model had the planet at 1,300 °C; both now share one ceiling
  on the heat a planet with seas can shed, and the planet warms steadily up to the limit and loses its seas there.
  **Step 6, every slider earns its place, first part** (D267): clouds hold heat in as well as turning light away
  (a clear sky makes an Earth a hothouse with its seas, not a planet boiled dry); snow needs water to fall (a planet
  with little water is a cold, dry world with small seas, not a ball of ice); no plants leaves bare ground and
  desert as the kinds of land; bare ground under no air is dark (the Moon's and Mercury's days as measured); the
  water's and the cloud cover's sliders say where the planet tips. **Second part** (D268): **a preset for each kind
  of world**, offered in order by what each gives (Earth-like, ice age, snowball, hot desert, ocean world, locked
  to its star, Venus-like, scorched, lava, Mars-like, airless); bare rock under no air dark grey; **the test of
  every slider** (each from its lowest to its highest changes a fifth of the planet or more, on the same land
  unless the land is made from it, and is named in "What changed" with what moved). **Step 6 is done.**
  **Step 7** (D269): **a planet's foundation**, everything worked out for it at every point (its land through its
  history, its sea, temperatures and rain by month, winds, ice, rivers and lakes, kinds of surface), **kept in the
  project's folder** in one file named by the planet's settings: the planet opens as it was made with nothing
  worked out again, and stays so whatever the engine becomes. **A fault of step 6 mended** (D270): the "Ice age"
  preset froze the planet over at the Studio's own detail; it now lowers the carbon dioxide alone, and is tested at
  that detail. **Step 8** (D271): **the map uses the foundation**. A new planet's map starts seen as from space
  (land by what covers it, the sea by its depth); a frozen sea is drawn as ice and stays sea; rivers follow the
  water that runs off the land (none on a frozen, scorched or airless world); land and sea on the map are the
  planet's water's (straits narrower than a cell are water), and a world with no sea has none on its map; the same
  in exports. **Stage 1 (the foundation) is built and the user confirmed it.** **Stage 2, step 9** (D272): **the
  detailed map's first build**: the planet on the six faces of a cube, level 0 (39 km) to level 8 (150 m), each
  level the one above worn by its own water (stream power, creep, no slope steeper than the Earth's at that scale,
  each level averaging back to the one above exactly), tiles made apart meeting without seams; and **a test of the
  user's computer** (Help menu): the heavy calculations timed with the app's workers, the whole planet at 5 km and a
  screen of close-up estimated, and three regions of a test planet drawn at four zooms to judge the look. **A fault
  of the foundation it found, mended** for new planets: sediment piled up without limit where continents met (cells
  18 km high on average). **The user judged the look (29 November): not realistic** (rough everywhere, where real land is rough only where it
  rises steeply; colours in blobs; the foundation too coarse to say what a place is). Measured afterwards: at 2 km
  detail 25 % of its land is smooth where the Earth's is 76 %; at 300 m, 9 % against 52 %. **Stage 2 is being planned
  again** from research (`docs/PLANET_DETAIL_RESEARCH.md`: how smooth real land is; real detail borrowed for
  close-ups, tried; a simulation with sediment settling, tried; what is published; which data may be used; and a
  second round after the user's answers: what makes the reference places look real, colours measured from the real
  Earth tried, coasts measured, the full list of what can be done). Step 9's
  pieces stay (the cube's layout, tiles, workers, the test's window); how detail is made will be replaced. **The
  new plan for Stage 2 was agreed with the user (29 November)**: steps 10 to 17 (`docs/PLANET_STUDIO_PLAN.md`), each
  judged against real places. **Step 10** (D273): **colours measured from the real Earth**. Each kind of land a
  planet's climate makes (forests, grass, scrub, desert, tundra, ice) takes the colour the Earth has from space where
  its climate makes that kind of land and the land truly is of that kind, varied with the climate as on the Earth
  and kept within the colours such places have: measured from the Earth map's own photograph and NASA's land cover,
  against the engine's own climate over the Earth's land. On places the fit never saw they explain 93 % of the
  photographed colours' variety (the biomes' colours before: 78 %). Planets with life get them in the Studio and on
  the map; worlds with no life or water, the planet's own biomes and the first calculation keep theirs. **Step 11,
  first part** (D274): **features from the plate history**: today's plate boundaries as smooth lines, each stretch
  named by how its plates move (spreading ridges, rifts, trenches, collision belts, transform faults) with its rate;
  the arcs' volcanoes on the plate above each trench; the hotspots' volcanoes carried with their plates along their
  chains (and, since D335, those of a world's lesser plumes on its sea floor: seamounts and small islands, drawn
  from its seed, no part of its plate history). Shown in the Studio as "Plates and volcanoes". **Step 11, second part** (D275): **the rock at the
  surface**, from what each place's crust has been through (followed back with its plate over 200 million years:
  warm shallow seas leave limestone, cold seas shale, deep piles of the land's waste sandstone; old bare raised
  continent is a shield's granite and gneiss; welded continents' worn roots metamorphic rock; volcanic rock by today's
  arcs and hotspot tracks). An Earth-like planet's land comes out 66 to 76 % sedimentary, 9 to 13 % metamorphic, 5 to
  11 % plutonic, 3 to 5 % volcanic (the Earth's: 71, 14, 8 and 7 %). A layer of the Studio, "Rock at the surface".
  **Step 12, first part** (D276): **the planet's relief at about 5 km**, from what each place is: the foundation's
  heights read smoothly, shelves where the sea lies over continental crust, the crust's grain by its rock, the
  volcanoes' cones, uplift along today's collision belts and behind trenches (rifts sinking between raised
  shoulders), worn by a landscape model in which rivers cut and what they carry settles again, isostasy, and the
  sea 120 m lower for the last quarter of the span (drowned valleys as bays); each foundation cell's land held to its
  mean height. Level 0 (39 km) the whole planet at once, level 3 (4.9 km) in 384 tiles in the background workers,
  blended where they join. The test planet's ice-free land comes out 67, 86 and 98 % under 1, 2 and 5 % slope (the
  Earth's 71, 83 and 95; step 9's 25 % under 2 %), its highest place 8.1 km; coasts and islands gained but stay short
  of the Earth's (82 land masses over 1,000 km² against 223). About 1.5 minutes estimated for the whole planet on the
  user's computer. Used by the computer's test (Help menu). **Step 12, second part** (D277): **the relief on the
  planet's map**. A planet map's note offers "Make the land in detail (about 5 km, a few minutes)": made in the
  background workers with how far along it is (Stop to stop), then kept with the project (a `reliefs` folder beside
  the foundations, about 30 MB for an Earth). From then on today's map is drawn from it: its whole picture at
  4,096 × 2,048 cells as the Earth's, and close in the relief itself (about 5 km), as the Earth's close-ups are;
  exports too. Earlier moments are drawn from the history as before. **Step 13, first part** (D278): **the planet's
  ground at 5 km**, as an engine: the foundation's climate read smoothly, cooler with height above its ground at the
  planet's lapse rate, each cell's kind of land by the engine's own rules (now one function, `life/kind.ts`, with the
  biomes and palette stages) and its colour measured from the Earth; snow lines, tree lines and alpine belts follow
  the relief. Measured on the real Earth's land (`scripts/measure-ground.ts`): 59 % of the photograph's colours
  explained against 58 % for the map's colours today, Siberia's error 18 to 12, the central Andes' 57 to 63. Rain
  moved by mountains (Smith and Barstad's linear model) was tried and left off: with the climate's monthly winds it
  made the colours worse. **Step 13, second part** (D279): **the map in the ground's colours**. Once a planet's
  relief is made or read back, its ground is made by itself in the background workers (a few seconds; "colouring
  it… N%" on the map's note; not kept, made again next time): today's map is coloured by it, its whole picture at
  4,096 × 2,048 and close in at about 5 km (the close-ups carry the ground's colours for their own cells), in exports
  too; earlier moments keep the foundation's colours. **Step 13, third part** (D280): **bare ground by its slope and
  its rock**, measured from the Earth's photograph where NASA's land cover says the land is bare: steep ground darker
  (rock), flat ground paler where the land is very dry (sand and gravel), and the planet's own rock (step 11's map)
  with each rock's colour beyond its slope's (basalt about a sixth darker than the mean, limestone a little paler;
  the Global Lithological Map for the Earth's rock). On the real Earth's land: 60 % of the photograph's colours
  explained against 59 %, Armenia's error 57 to 47, the Himalaya's 69 to 62; ranges now dark bands with pale basins
  between them. **Step 13, fourth part** (D281): **lakes at 5 km, as an engine**: the relief's own hollows filled by the
  engine's own water (each hollow fills from its catchment until it spills, or until its surface evaporates what comes
  in: a salt lake), worked out at about 20 km and laid by the ground at 5 km where it lies under the water's surface;
  coloured as the Earth's open inland water is photographed, open in summer unless frozen all year. On the test planet
  lakes cover 1.2 % of the land and salt lakes 0.2 % (the Earth's lakes about 1 to 2 %), in its hollows, the salt
  lakes in its dry interiors. On the real Earth, with its rivers carved into its heights for the test: the colours
  unchanged in 11 of 14 places, the whole Earth 59 % against 60 % (the engine's climate floods the Chad basin).
  **Step 13, fifth part** (D282): **lakes on the map**, flat at their water's level: the ground made with the relief's
  water, and the map's heights taking each lake's surface in place of its bed (the relief kept with the project keeps
  the beds; the lakes are laid again when it is read back). On the test planet its lakes lie flat and dark in their
  basins; its ground now takes about 31 s here. **Step 13 closed** (D282's last note): salt flats and wetlands were
  measured on the real Earth and left off the map (the relief's salt flats lay 2 % on the Earth's dry lake beds, its
  wetlands 6 % on NASA's wetlands: in the wrong places, not just the wrong colours); sand seas not done. **Step 14,
  first part** (D283): **the High quality's relief at about 2.5 km**, refined from the relief at 5 km as that is from
  the coarsest level (each finer level adds only what the level above cannot hold): 1,536 tiles in the background
  workers, 20 steps of 200,000 years, valleys of their own from 400 km² of drainage, chosen by how much steeper the
  Earth's ground gets from 5 to 2.5 km (its Terrain Tiles). The test planet's ice-free land 60, 79 and 95 % under 1,
  2 and 5 % slope (the Earth's about 63, 77 and 91 at 2.45 km); land and sea as at 5 km on 99.91 % of the cells,
  heights 16 m apart on average; coasts a little longer (2.96 thousand km for each million km² of land against 2.79).
  About 6 minutes estimated on the user's computer, a 43 MB file. Made by `makeRelief(def, { quality: 'high' })`, kept
  under its own key; not offered in the interface until its ground is made at 2.5 km too. **Step 14, second part**
  (D284): **High's ground at 2.5 km**, by the same rules at the map's own level (1,536 tiles), its lakes those of the
  relief at 5 km (the heights its water is worked out from kept with High's relief and its file, 1.4 MB): the ground
  at 2.5 km within 1 of 255 of the ground at 5 km on average; the largest lakes kept, small shallow ones partly filled
  by the finer relief's rivers (0.17 % of the land under lakes against 0.31 %); about a minute when read back.
  **Step 14, third part** (D285): **the choice of quality on the map**: "Make the land in detail: Standard (about 5
  km, about 2 minutes) · High (about 2.5 km, about 6 minutes)", the times worked out for the computer's workers;
  "Make it finer (High…)" once Standard's is made; while one is made, how far along and about how long is left. The
  map and exports use the finest made (High's looked for first). A finer whole picture is left for posters (step 17):
  closer than 6 km a pixel the map draws from the relief itself. **Step 15, first part** (D286): **the close-ups'
  engine**: the relief made finer where it is viewed, a level at a time from the relief at 5 km to about 1.2 km, 610 m,
  305 m and 153 m (levels 5 to 8), each tile from the level above's as High's are, the level above smoothed once first
  (no dotted valleys, no straight steps), valleys of their own from about ten cells, at 610 m and finer twice the steps
  and soil creep twice as strong; each level's slopes against the Earth's Terrain Tiles at the same cell sizes on four
  regions (mountains as the Andes and the Zagros, a high plateau as Ethiopia's and the Colorado Plateau, a coast range
  as the Andes; a plain a little rougher than the Great Plains); no seam at the joins. `closeUpPlan` / `makeCloseUp`
  (`detail/closeup.ts`): the tiles a close-up needs at each level, made in the workers unless in hand (a view from
  nothing 100 tiles at 1.2 km, 148 at 150 m, about 1 to 2.8 s each here). Known limit: great rivers laid along the
  coarsest level's grid stay straight for over 100 km. **Step 15, second part** (D287): **close-ups kept on this
  computer**: the local service keeps their tiles for every project in `.planet-closeups` in the projects folder, by
  the planet's key, at most 2 GB (those used longest ago let go first; `GET`/`DELETE /api/closeups`); a tile's file
  about 200 to 300 KB (heights in whole metres, water and ways, deflated); the interface's store
  (`ui/planet-closeups.ts`) writes tiles as they are made and reads them back before any is made again. **Step 15,
  third part** (D288): **close-ups on the map and in exports**: closer in than the planet's relief (below about 1.2 km
  a pixel with High, 2.5 km with Standard), the map makes a close-up of the region in view once it rests, at the
  coarsest level no more than twice as coarse as a pixel (to about 150 m), coloured by its own ground (its climate,
  slope and rock; lakes filling its valleys to their level), the relief meanwhile, with "Making a close-up (about 600
  m)… 40%" under the map (", Extreme" at 1.2 km); an export's frame close in waits for its own. A close-up at 600 m of
  a 980 × 620 view in 27 s from nothing in the interface test (few steps), the next zoom in 16 s. **The user judged
  the planets again (30 November): still far from a real satellite map** (coasts blobby, the foundation's six-sided
  cells showing, wrinkled and too mountainous everywhere); no new kind of world until Earth-like worlds reach that
  quality, the whole-world view first. **A research blueprint was written before anything more is built**
  (`docs/PLANET_REALISM_BLUEPRINT.md`, D289; its scripts and pictures in `docs/research/planet-realism/`): the
  planet as the app makes it measured against the real Earth (its land stands more than twice as high and meets the
  sea six times more steeply, so coasts cannot wander; a third of its land is flat colour; the map draws slopes 6 to
  12 times steeper than they are), what is published, and the work in five stages, each with pass marks measured on
  the Earth: draw it true, right levels, colour from causes, learned parts behind proofs of concept, closer in.
  Nothing in the app was changed by it. **Read it before continuing the planets.**
- **The blueprint's stage 1, "draw it true"** (in progress). First part (D290): **the planet's ground is lit by its
  true slopes**. Where a planet's map shows its relief in its ground's colours, the land is lit by a sun 45° up in
  the north-west with a share of blue sky light, on its slopes as they are (they were drawn 6 to 12 times steeper);
  level ground keeps its colour. Shading is now 0.7 % of the picture's fine contrast (it was 36 to 63 %; the Earth's
  photograph 0.3 %). The sea floor keeps the map's shading for now. Second part (D291): **nothing drawn in the
  foundation's six-sided cells**: the frozen sea ends along a smooth line (it followed the cells' sides), coasts take
  the land's own colours (they took in the foundation's picture), and caps of ice and kinds of crust end along smooth
  lines. The coast's own shape still leans on the cells (it crosses their edges 1.28 times more often): that is the
  relief, which stage 2 changes. Found on the way: the same definition makes a different planet in Node than in the
  app; scripts that measure the app's planet read its kept foundation (`docs/research/planet-realism/scripts/stage1/`).
  Third part (D292): **the sea by its depth as the Earth's photograph has it**, and no shading of its floor: the
  bright halo round the coasts was the palette's ramp (three times the contrast of the photograph's sea), the lumps
  the floor's relief drawn too steep. The rim is still of one width (the sea floor falls away alike off every coast:
  stage 2's shelves). Fourth part (D293): **rivers as they are seen from space**: their water as wide as it is by
  the water they carry (a faint thread on a map of the whole planet, a band close in), and the land they water green
  where the land is dry (measured on the Earth: the ground's error in deserts' river belts 74 → 56, in steppes'
  56 → 48). **Stage 1 is done.** What it did not change, by design: the land's and the sea floor's shapes (blobby
  coasts, too much high ground, one width of shallows), which are stage 2, and the land's flat patches of colour,
  stage 3.
- **The blueprint's stage 2, "right levels"** (in progress). First (D294): **the Earth as the test planet**. The real
  Earth is given to the relief engine as a planet's foundation would hold it (cell means of about 240 km, its real
  rock and plate boundaries), and what the engine makes is measured against the true Earth
  (`docs/research/planet-realism/scripts/stage2/`: `earth-src.ts`, `run.sh`, `shape.py`, `where.py`). Today's engine:
  levels kept, seven tenths of the Earth's coast, a fifth of its islands, and 55 to 60 % of its relief below the
  foundation's scale, everywhere alike. So the relief's detail has to be brought to the Earth's strength, and the
  planet's levels come from the foundation. Second (D295): **right levels**. The history wore the land towards one
  sea and the planet was then given water that stands 270 to 640 m lower; and its rivers cut nothing gentler than
  1 m a km. Now the land is worn towards the sea the Earth's amount of water makes over it (still whatever the
  water's slider says afterwards), rivers cut where steeper than 0.55 m a km, and what rivers bring builds shelves.
  Sixteen planets against the Earth: land under 200 m 22 to 23 % (the Earth 25 %; before 3.5 %), median height 437
  to 448 m (415; 932). Planets already in a project keep their kept foundation; new ones get the new levels. Third
  (D296): **coasts and islands**. The relief was half as rough as the Earth's because a grain given once is worn
  flat. Now the crust's blocks rise and sink slowly all through the run (rivers cut the rising ones into hills; the
  sinking ones become plains of what is laid down in them, never pits or seas far from the sea), and where plates
  make mountains under the sea a ridge stands whose crests are islands. On the Earth as the test planet: coast 592
  thousand km (the Earth 574; before 406), its dimension 1.26 (1.27; 1.18), land masses over 1,000 km² 158 (223;
  49), the land's relief below the foundation's scale 352 m (347; 203); nine of the blueprint's ten marks of shape
  pass. The relief's version is 2: every planet's relief is made anew. Still failing on the engine's own planets:
  the rise at the coast (1.5 m a km; the mark is 0.4 to 1.0), because their land climbs steadily inland where the
  Earth's interiors are flat, and their continents have little shallow, flooded edge (D297: making great rivers
  run gentler was tried and did not bring it; the cause is in the plate history: where mountains stand and what a
  continent's edge is). Fourth (D298): **the continents' large shapes**, in the plate history itself. Its rivers
  built every plain up until it sloped 1.5 m a km (the land climbed inland like a dome), its shelves stood dry
  whenever the sea fell, its interiors were as wet as its coasts and its mountains were single spikes. Now rivers
  cut and fill to their own grade (gentler the greater the river), less water runs off inland (mountains make
  their own), the continents' edges are filled to 500 m under the sea, and thick crust spreads into plateaus. On
  sixteen planets: the sea beside land 670 to 685 m deep (the Earth 616; before 1,030 to 1,090), the ground near
  the sea's level a third less steep, low land far inland doubled, the levels the Earth's. Through the whole chain
  (three planets) the rise at the coast is 0.9 to 1.3 m a km (before 1.5; the mark up to 1.0), the land's levels,
  relief and islands about the Earth's on average; planets differ from one another by more than the marks are
  wide. Still unlike the Earth: too little ground between 500 and 1,500 m (no wide plateaus but those collisions
  make) and nine or ten continents where the Earth has five. The tectonics stage is version 9: new planets get the
  new continents, kept ones stay.
  **Next (the user's choice, 1 December 2026): the foundation, judged in the plain view** of coast, rivers and
  lakes, before stage 3 (colour, not started) and before any rented graphics card. **Read `FOUNDATION_PLAN.md`
  first**: the diagnosis (measured: the plates double to about 50 through a history and the continents break into
  ten or twelve blocks where the Earth has three; and nothing makes shapes between 50 and 1,000 km, where Italy,
  Japan and the Red Sea are) and the plan in phases. The user agreed to it on 1 December 2026. **Its phase 0, the yardstick, is done** (D299, D300; nothing in the
  app changed): the plain-view sheet (a planet beside the Earth at three sizes with rivers and lakes), the numbers of
  shapes, rivers, lakes and plates on 16 planets against the Earth, and the pass marks (the plan's section 9).
  Found: the planets do **not** have too many plates (welded ones had been counted apart: 15 that move, as the
  Earth); their continents are in too many pieces because a welded continent breaks all its welds at once; a
  foundation of 120 km cells would hold shapes like Italy, Japan and the Red Sea, but the relief as it is destroys
  them at any cell size; far too many lakes, and rivers that run like combs. **Its phase 1, plates and continents,
  is done** (D301; the plan's section 10): on new planets a joined continent parts in two along one fresh line (it
  opened every weld at once before), with four companions (subduction beginning at welded margins too, more
  collision before a weld, narrower stretched margins, high ground far inland dry and the land drying half as
  fast from the sea). On the same 16 planets through the whole chain: great land masses 10.5 to 7.5 (the Earth 5),
  the two greatest 62 to 78 % of the land (81 %), blocks of continental crust 10 to 4.5 (3), the levels, the
  plates and the sea floor's age kept. At two costs, said plainly: half the Earth's high ground (4.7 % of the land
  over 1,500 m; it was 8 % by crushing a fifth of the planet in collisions), and more land whose rivers reach no
  sea (38 %; the Earth 22 %). The tectonics stage was version 10 with it (11 since D306): new planets get the new continents, kept ones
  stay; every other kind of world keeps the laws before. **Its phase 2, the regional size, is begun and not built**
  (D302 to D304; nothing in the app changed): a probe showed that finer cells bring none of the Earth's regional
  shapes (they are narrower than any cell that can be afforded, and nine tenths of the Earth's long narrow lands
  lie along plate boundaries), so they are the relief's to make; two rules were tried on the Earth as test planet
  (a grain along the boundaries: nothing; the arc at the Earth's distance behind its trench: long narrow lands 8
  to 16 on the Earth test, nothing on the planets; kept as patches, not put in). The planets' boundaries are not
  the Earth's (twice its trenches, almost no rifts on land, a quarter of its collision belts): that is what holds
  back both the regional shapes and the mountains. **The user chose (1 December 2026) phase 3 before the rest of
  phase 2.** Its first part was tried and **not kept** (D305; nothing in the app changed): a continent squeezed
  into a range along a trench, built of its own edge, gives the Earth's levels and nearly twice the highest
  ground at the cells, but through the whole chain it breaks the continents up again (great land masses 7.5 to
  9.5): the edge it draws on is drowned. Found with it: the planets' trenches lie out at sea (68 to 88 thousand km
  between plates of the ocean floor, the Earth 17; 8 to 19 along continents, the Earth 34), because old sea floor
  founders in mid-ocean. **Its second part is kept (D306; the tectonics stage is version 11, new planets only)**:
  one welded plate held three quarters of the planet (every continent and most of the ocean floor moving as one);
  now a welded group over 0.3 of the sphere that holds several continents parts into a plate for each, with the
  ocean floor nearest it. On 64 planets at the cells: land masses 8 to 6 (the Earth 5), land over 1,500 m 4.7 to
  7.4 % (9.3), collision belts doubled, the greatest plate 76 to 56 % of the planet (20). Through the whole chain
  on the 16 planets: land masses 7.5 to 6.5, solid lands 9 to 6.5; the continents larger and more solid in the
  plain view. Costs: the trenches out at sea are not mended (107 thousand km; the Earth 51), rivers a seventh
  shorter, 41 % of the land draining to no sea (the Earth 22 %), the sea floor a little young (54.6 Myr). The trenches out at sea were then measured and
  parked (D307: between middle-sized plates of sea floor; no setting mends them). **Next**: the squeeze again along coasts, leaving the edge a shelf;
  rifts on land that last; young sutures counted as mountain belts. **Phase 4 (rivers and lakes) is begun
  (D308; the relief's version is 3)**: the lakes came from the relief's last step, which makes each foundation
  cell's land its mean height again and so shut river valleys; a hollow so shut is now a plain. On the 16
  planets: lakes on 1.7 % of the land (4.5 before; the Earth 1.2), 26.5 % of the land draining to no sea (40.6;
  22), great rivers a sixth longer (still half the Earth's). A relief kept with a project by the version before
  stays in use as it was made. Left: the rivers' length and their stripes on plains close up, lakes in the wrong
  latitudes. The user reported wrinkled, lobed coasts (D309; nothing in the app changed): the relief's long
  low sea drowns every small stream's mouth, and a shorter one does not mend it; under it, rivers do not gather
  (a third of the Earth's share of land in giant basins) because the continents rise steadily inland (2 % of the
  land far inland is low; the Earth 22 %). That plan was then checked on the real Earth's land through our relief (D310,
  asked by the user) and found wrong for the coasts: the Earth's land, with its low interiors, comes out with the
  same coasts, so their faults are the relief's; and the greatest difference from the real Earth is that shapes
  of a few hundred km are lost and rounded (phase 2). Rule from here: every change to coasts, lands or rivers
  is judged first on the Earth's land through our relief beside the real Earth. Measured part by part (D311): the relief's moving blocks make the coasts' lumps,
  its low sea their lobes. A candidate mend is on the bench, not in the app (blocks quiet on low ground, a shorter
  low sea): better coasts, lakes and rivers on the Earth's land and on the 16 planets, at the cost of half the
  islands and narrow seas; put to the user. The user then pointed at the scalloped coasts that candidate still had
  (D312): every small stream's mouth flooded by the low sea. With only rivers over 1,000 m³/s flooding theirs the
  scallops are gone, and lakes, basins and land draining to no sea stand at the Earth's figures on the 16
  planets; coasts are smoother than the Earth's. **Put in by the user's choice of 2 December (D313; the relief's
  version is 4, kept reliefs staying as they were made)**: the crust's blocks quiet on low ground, and only rivers
  over 1,000 m³/s flooding their mouths. Known cost: coasts smoother than the Earth's and half the islands, until
  those are made from real causes (next). Measured for those (D314; nothing built): nothing stands behind the
  planets' trenches, no arc and no coast range, because closing plate boundaries lie over nearly half of a planet
  and do not stay in place; the rule that begins subduction at old margins is what spreads them. Six single rules tried changed nothing, because the plates are in shreds (the
  greatest in 16 to 33 pieces). The plan is written (`FOUNDATION_PLAN.md`, section 11): measure which rule shreds
  them, make plates whole, then the trenches, then arcs and coast ranges. Its first step is done (D315): subduction begun
  at a margin is what shreds them; one joined stretch mends that. Why a trench begun at a margin does not last is
  answered (D316: its floor is small and used up in 20 to 45 million years), and three faults were found in the step
  that moves the plates, below all the rules: jagged edges read as closing, both plates going down by turns at a
  trench at sea, and trench cells marked an eighth of the time (so arcs get an eighth of their crust). Trials for
  each are kept as a patch (`scripts/phase5/trials-d316.patch`); nothing of them is in the app yet. The first mend
  alone went through the whole chain (D317): the plain view the same, the foundation better; it is ready
  (`scripts/phase5/wide-final.patch`) and goes in with the second as one new version. The second and third together
  went through the chain once (D318) and are not kept in that form: the lands came out fewer and more gathered
  and no more islands showed; the order of the next tries is in D318. **In the app since D319 (the tectonics
  stage's version 12)**: the first two mends at today's plate speeds, with welded continents parting more often:
  lands nearer the Earth's, a calm sea floor with clear ridges; the sea floor is older than the Earth's (94 Myr),
  a known cost, mended by D320 (version 13): old floor goes down at the continents' margins as great plates, and
  the floor's age, the continents' crust and their shelf seas are the Earth's. **Island arcs (D321; the tectonics
  stage's version 14, the relief's 5)**: fed wherever sea floor goes down, thin arcs going down with their plate,
  and standing in the relief where the Earth's do: three quarters more islands, more narrow lands and seas, less
  smooth coasts, a third more rivers. **An island arc's ridge under the sea stands twice as high (D328; the
  relief's version 6)**: on the Earth an arc's crest stands some 2,000 m above the mean height of the 240 km
  round it, and the relief's stood 800 m above; with it new detailed land has a quarter more islands (193 for
  each 100 million km² of land; the Earth 334) and twice the islands in rows, the land's share the same. Studies
  between that changed nothing in the app (D322 to D327: the sea behind an arc, shelf seas, the lands' frayed
  outline and rivers filling gulfs, the ice age's carving) are in `docs/DECISIONS.md`. **The yardstick's map of the
  real Earth was mended (D329)**: it had false walls of land across some seas; the Earth's figures were read
  again (in D329 and the plan's section 10), and the Earth's shapes were sorted by cause (the ice age made a
  quarter of its islands and narrow seas; the planets have no such cause). **A fourth fault found in the step
  that moves the plates (D331; nothing in the app changed)**: a sixth of all new crust is made in cells that no
  plate claims though nothing parts there. A mend was tried in three forms; the last (such a cell shows the sea
  floor beside it) is true and betters the foundation's boundaries, but through the chain the plain view is no
  better and the rivers a tenth fewer: not put in, ready as `scripts/phase5/holes-final.patch` (it would be the
  tectonics stage's version 15). **The islands sorted by place (D332; nothing in the app changed)**: by trenches
  the planets now have the Earth's islands (141 a planet against 125); the Earth has 257 on the shelves of
  great lands (the planets 102) and 132 out at sea (25), 149 of all where the last ice age's ice lay. Three
  rules giving continents' edges more arc crust were tried at the cells and not kept. **A hotspot's volcano at
  sea (D333; the relief's version 7)**: the islands on the planets' hotspot chains stood four times as high as
  the Earth's (to 7,200 m) and twice as large, one round island at the plume; now what stands above the water
  has a shield's gentle slopes, is cut back with age and sinks as its plate carries it off the plume's swell:
  heights and areas are the Earth's, a chain shows two islands (the Earth 2.65), and every other measure is
  where it was. The planets still have a seventh of the Earth's hotspots at sea. **More plumes (24 for the
  preset's 10) were tried through the chain and not kept (D334; nothing in the app changed)**: more hotspot
  islands, but as many fewer by the trenches, lower land and fewer rivers, because each of the engine's plumes
  lays a strong plume's crust all the time. **Lesser plumes (D335; the relief's version 8, the features stage's
  version 2)**: a world with seas has 5.6 weak hotspots for each plume (56 for the Earth-like preset: the Earth's
  66 hotspots in all), a quarter of them island builders, the others building seamounts. The plate history does
  not read them (no crust; every foundation the same to the bit); the features stage follows their volcanoes on
  the sea floor over 60 Myr and the relief builds them as it builds a plume's. On the same 16 foundations:
  hotspots at sea 7 → 41 (the Earth 47), of them with an island 5.4 → 14 (17), islands out at sea 27 → 38,
  islands for each 100 million km² of land 197.5 → 214 (332), and every measure of the lands, coasts, rivers
  and lakes where it was. In the Studio's "Plates and volcanoes" they are small faint dots, counted apart in
  the words. **The shelves' islands measured one by one (D336; nothing in the app changed)**: the planets have
  the Earth's low shelf islands and its large hilly ones; they lack the small hilly island (12 against 73), which
  the relief loses from the Earth's own land too. Islands for each 100 million km² of land: the Earth 332,
  without the shapes of its last ice age 248, the planets 214. **A planet looked at in the app's own views
  (D337)**: made in the app as a user makes one and photographed from space, in the atlas' colours and as the
  plain map at three sizes (`kit/looks.e2e.ts`). Two faults mended. **A planet's rivers on its map** were
  straight lines with corners in the map's eight directions (59 % of their length along those, 19 % in
  dead-straight runs of 50 km and more; the Earth's rivers 14 % and 0.5 %): now each river's line is laid evenly
  through its cells and drawn as a curve (23.5 % and 12 %), the same rivers in the same cells, on every planet's
  map (`riversOf(..., laid)`; what is reckoned cell by cell, the land rivers water, keeps the cells' middles).
  **A close-up in the atlas' colours** (any look coloured by height) showed the land in the dark ground of the
  space look: now its own colours. Left: the lines are smoother than the Earth's rivers (bends under 5 km are
  below the map's cells; from 5 km up they wind as the Earth's do) and do not lie in the close-ups' valleys.
  **(D342)** The lakes' shores are smoothed 40 times (`SMOOTHINGS`) and an island ring under 600 km² is left out
  (`ISLAND_MIN_KM2`): no dotted rows, rounder shores.
  **A planet's lakes on its plain map (D338)**: the plain map and the looks coloured by height drew none (only
  the look from space did). Now `detail/lakes.ts` outlines the cells the ground lays as lakes (`lakeCells`,
  `lakeShapes`: worked out once for a relief with its water, in a worker, `makeLakes`), and the map draws the
  shapes in every look (`drawPlanetLakes`), cuts them out of territory that ends at the coast, and leaves out
  lakes too small for the view (`leastLakeKm2`) or hidden in "What is shown" (its Lakes row, slider and count
  now offered for these planets; the Rivers row for every simulated planet). No law changed. **A planet made
  in the app has a third of the lakes the bench counts** (the app's water at 20 km, the bench's at 5 km): 0.35 %
  of the land (the Earth 1.15), 66 lakes over 1,000 km² (the Earth 115, some 69 away from its ice age's ice):
  lakes are counted the app's way from now on (`scripts/phase4/lakes-app.ts`, `lake-sizes.py`).
  **Great rivers measured (D339; nothing in the app changed)**: the planets have 56 % of the Earth's length of
  rivers of 1,000 m³/s and 25 % of those of 10,000. Two causes: no great basins (land in basins over a million
  km²: 14 % against 30; the continents climb steadily inland), and the rain's place: the tropics make half
  again too much runoff, the belt of 15 to 35° (a third of the land) half the Earth's, so great rivers run
  almost only in the tropics. Judged against the Earth's measured climate (WorldClim, new on the bench:
  `kit/fetch-climate.sh`): the engine's monsoons and the wet east sides of the subtropics are too weak (India
  gets 40 % of its rain), the tropics' east coasts and the Sahel too wet. Tried, not kept: a month-by-month
  water balance with snow and soil water; the plate history's inland drying set to the Earth's measure (it is
  4 to 9 times too dry, but wetter interiors lower the whole land, not the interiors alone). Tools:
  `scripts/phase4/` (`great-rivers.py`, `network-form.py`, `basins.py`, `rivers-by-latitude.py`,
  `climate-vs-earth.py`, `belts.py`, `balance-laws.py`, `rain-trial.ts`, `rain-score.py`, `inland-water.py`).
  **The rain's place looked into (D340; nothing in the app changed)**: nineteen settings of the rain model one at
  a time and four changes to its structure (the monsoon's pull by temperatures at one level, high ground as a
  barrier to vapour, a gentler slope term, easterlies kept at the rain belt), on the Earth against the measured
  rain and the best on the 16 planets' own land. The best is a little nearer the measured map (India 39 → 55 %
  of its rain) and gives a tenth more great rivers, half of it by more rain where there is too much already; to
  the eye the map of errors is the same: not kept (`scripts/phase4/rain-trials.patch`). The errors are of the
  model's kind (rates and winds laid down by belts; the sea's vapour falls on the first land it meets). Found
  besides: the engine's seas are 2 to 5 °C too cold in the northern subtropics (measured against NOAA OISST,
  new on the bench), which is not what dries the monsoon lands. Tools: `rain-quick.py`, `rain-debug.ts`,
  `sea-warmth.py`, `rain-given.ts`, `planet-rain.ts`, `planet-rain-score.py`.
  **No painted edges from space (D341; palette version 2, the ground's version 6)**: a planet's kinds of land
  met at hard lines of colour; near a limit of rain or warmth a place is now coloured by both kinds, by their
  shares (`life/kind.ts` `kindsNear`). The Earth's photograph is matched a little better on all the wild land
  (75.6 → 77.8 %); steps between neighbouring cells of two kinds 79 → 3.7 of 255. Kinds, land and water are
  unchanged; kept planets get the softer colours. `kit/looks.e2e.ts` now photographs the Earth from space too.
  **Stage 3 begun (D346; the ground's version 7)**: what is left of it was looked at in the app beside the Earth
  and measured (land pixels equal to their neighbours 40 % against the Earth's 3 %; six faults listed in D346).
  First mends: a river's green belt follows the river's own line (`riverCorridor`: each cell's true share of the
  belt, twice as fine as the heights), where it was drawn in steps; the map's notes take the mouse, so their pop-up
  texts show. Tools for trying colour rules in seconds: `scripts/stage3/` (`s3.ts`).
  **Mountains from space (D347; the ground's version 8)**: steep ground now takes the colour steep ground of its
  kind of land has on the Earth (`life/earth-colours.ts` `steepGroundColour`; measured with the colours by
  `scripts/fit-planet-colours.ts`: desert 139, 127, 96, steppe 106, 102, 79, forests darker and greyer), evenly with
  its slope up to 0.04, in place of D280's darkening by a share of the colour, which made dark red rings round the
  planets' desert mountains. The Earth test 61 → 62 % (error 42 → 41; Tibet 61 → 56). The snow in sheets is land
  that stands too high (arc crust piled to 6 km as means, peaks of 8 to 19 km): a fault of the relief, not of the
  colours.
  **Grain from the land's shape: measured, not built (D348)**: on the Earth the fine pattern of colour within a kind
  of land does not follow the land's shape (3 % of it by plain rules, 10 % by the freest fit), so no rule was added.
  **Deserts' sand and salt: measured, not built (D349)**: the Earth's salt flats are 0.1 % of its land and look as
  our flat desert does already; no rule finds them (1 to 4 % right); the engine's winds do not say where sand lies.
  **The fine pattern tied to rivers and valleys: measured (D368)**: at the photograph's 10 km the Earth's grain
  follows valleys, slopes and lake shores by 1 to 3 of 255 a standard step: too faint, not built. At 2.44 km it
  follows the fine height (r -0.32 to +0.36 by land) and in flat land is mostly rivers, lakes and coasts; a rule
  learned from the Earth predicts held-out regions (r 0.12 to 0.29), choosing pieces by their heights does not.
  Built into the finer pattern (D369). Tools: `scripts/stage3/fine/`.
  **The land's fine pattern from space, in the app (D352; the ground's version 9)**: once a planet's ground is
  made, the Earth's own grain under 90 km is laid on its land by example (`detail/pattern.ts`,
  `data/terrain/earth-pattern.bin`): land pixels equal to their neighbours 38 → 2.5 % (the Earth 3.1), no coarser
  mean changed, none on sea and lakes, the same planet the same pattern. "What is shown" switches it off. Made
  again after a change to the land's colours: `scripts/measure-ground.ts --variant rivers --dump`, then
  `scripts/build-earth-pattern.ts`. Faults left: specks of the photograph (the blur closer in: D369).
  **The finer pattern, in the app (D369)**: closer in, what the Earth's photograph (the Blue Marble Next Generation
  at 2.44 km) has between the whole picture's 10 km pixels and 2.44 km is laid on a planet's land (`detail/finer.ts`,
  `data/terrain/earth-finer.bin`, 3.5 MB): the tie, a rule learned from the Earth by which that grain follows the
  land's fine height, slope and curvature (on land it was not learned on r 0.23 to 0.29, 0.36 to 0.44 on rough
  land), laid on the planet's own relief; and the rest by example, 1,079 pieces of 156 km of the Earth's wild land
  (no rivers, lakes, coasts, fields, towns; the speckled twentieth and the most linear fifth left out), one by lot
  of the twelve most like each place of a fixed lattice at 10 km, at the strength the Earth's have there. On the
  land of close-ups and of region pictures down to 7.3 km cells (from the pieces at half their fineness at about
  4.9 km), not on sea or lakes, with the fine pattern ("What is shown"); the same place the same pattern in every
  picture. A region picture of 2,048 × 1,195 cells takes about 0.3 s more. Remade with
  `docs/research/planet-realism/scripts/stage3/finer/build.sh` (exactly the same file).
  **The fine pattern learned from the Earth: proved, not yet in the app (D351)**: the Earth's own grain under
  90 km, laid on a planet's picture by example (`scripts/stage3/quilt.py`), brings land pixels equal to their
  neighbours from 35 % to 2.6 % (the Earth 3.1) and changes no coarser mean; faults close in (repeats, faint
  squares) and the plan for building it are in the entry.
  **The land that stood too high (D350; the tectonics stage's version 15, the relief's 10)**: the snow in sheets
  was land of 8 to 24 km. The relief's blocks no longer sink or rise without limit (3 km from the foundation's
  height; no cell of the foundation's land sunk more than 600 m in the mean), crust thicker than 50 km has a dense
  root (70 km stands 5.2 km, not 5.8), and what rivers lay in a sea raises no floor over 2 km above it. On 16
  planets, within 60°: land above 6 km 0.75 → 0.13 % (the Earth 0.003; its land through the relief 0.018), the
  highest peak 15 to 24 km → 5.7 to 9.2; the plain view as before. Tools: `scripts/stage3/hyps.py`, `spikes.py`,
  `topprobe.ts`, `highfig.py`.
  **The land's small relief (D343; the relief's version 9)**: at 5 km a stream now cuts a valley of its own from
  200 km² of drainage (800 before), so the land between rivers is cut into hills, not left as round lumps. On the
  Earth's land through the relief, ups and downs under 20 km 35 → 46 m (the Earth 61); larger sizes unchanged. On
  16 planets islands, coasts and land as before, rivers a little longer; lakes as the app lays them a fifth fewer.
  Tools: `scripts/phase5/small-relief.py`, `small-relief-sheet.py`, `slope-shares.py`, `looks-sheet.py`.
  **Small bends in a planet's rivers (D344; the user's choice of 5 December: shapes drawn by lot)**: the lines a
  map draws, exports and follows are bent by one smooth field over the planet (`terrain/river-bends.ts`,
  `withBends`: bends of 4, 8 and 16 km, a place moved 5 km at most), cut into pieces of 0.6 km. Joins and mouths
  kept, the same every time, the same rivers and water; kept planets show them too. Dead-straight runs of 50 km
  12 to 14 % → 0 (the Earth 0.5 %); along the map's eight directions 21 to 26 % → 14 (the Earth 14). Step 3 of the
  plan to the end: four planets photographed in the app beside the Earth; the planet work is closed.
  **A planet's land in detail made faster (D345)**: the same land to the last bit. The landscape model's core runs
  as WebAssembly (`detail/wasm/lem.c`, built into `lem-wasm.ts` by `scripts/build-lem-wasm.sh`; `lem.ts` and
  `erode.ts` are the reference and fallback, and a change to one side is a change to both); High is refined from the
  relief at 5 km made this session (`detail/whole.ts`); whole pictures are made by all workers from shared memory
  (`detail/pictures.ts`; the service's pages are cross-origin isolated); the desktop window is never throttled; up to
  twelve workers; the estimate learns the computer's pace and the note says how the last making went. In the app on
  three workers: Standard 299 → 215 s, High after it 1,016 → 612 s. Measured with `scripts/speed/` and
  `kit/speed.e2e.ts` (time nothing while anything else runs: a type check beside a timing spoiled one).
  **Made faster again (D432)**: the same land to the last bit, twelve changes and no law: Standard's tiles joined as
  they come; cells along a face looked up; the coarsest level as WebAssembly in a memory of its own; the first
  close-up after a making starts from its coarsest level; High's lakes take Standard's water; a relief and its
  ground in memory shared with the workers from the start (`relief-map.ts reliefArray`: Blob, TextDecoder,
  crypto.subtle and storage want a copy); the heights picture made again only where the lakes reach; the ground's sea
  cells and kinds cheaper; the fine pattern's box means in blocks. In the app on three workers: Standard 180 → 168 s,
  High after it 455 → 424 s, their grounds an eighth and a fifth faster. Proved in the app with `kit/same.e2e.ts` and
  `same.py` (every array fingerprinted, the map photographed and compared pixel by pixel).
  **Zooming out of a planet's close-up keeps the detail (D433)**: drawn nested as the Earth's terrain (D357): the
  finest picture that covers the view, the finer ones kept over it while it is not as fine as wanted, a new one fading
  in over 0.3 s (`closeUpStack`); with each close-up three pictures of more around it (a level coarser over 1.6 times
  the view, two over 2.6, three over 4.2: `CLOSEUP_ROOM`), made from the tiles the close-up is made from anyway; a
  making for a view left given up softly, its tiles kept; pictures laid out a little at a time (`closeUpDetailGently`).
  Zooming out 14 turns of the wheel from 150 km on a High planet: the relief's blobs at 7 turns before, none now.
  The user's standing wishes and
  the routine are in `CLAUDE.md` at the root; the measuring bench is rebuilt with `docs/research/planet-realism/kit/setup.sh`.
- **The five studios, S6 (first part): the Timeline studio's own panels** (D241): **Groups** (each group a track:
  shown or not, its colour, name and place, a new one), **Types**, **Branches** and **Statistics** as tabs under a
  **small map that follows the date**, the timeline taking the middle of the studio; the ways to types, branches and
  statistics bring their panels to the front there and open their dialogs elsewhere.
- **The five studios, S6 (second part): the table of events** (D242): a **Table** tab beside the timeline: the events
  under their groups as chapters, drawn or **planned**, their dates, names and types changed in place, who they
  involve, their changes in words, the shots over them; **Shift dates** for several at once; **a list of events read
  from a CSV file** (planned, nothing drawn yet) and the table written as one.
- **The five studios, S6 (third part): planned events** (D243): events with nothing drawn into them **dashed on the
  timeline**; on an event, **Draw in History ↗** (recording into it) and **Make a shot ↗**; a **double-click on empty
  time** for a new event there.
- **The five studios, S6 (fourth part): History's time bar** (D244): **one line of time under the map** in place of
  the timeline: the event drawn into chosen there, **+ Event**, the date with its steps, play, **Open Timeline ↗**; a
  strip of the changes near the date, the event as a bar, the date moved by a click or a drag. History plays with no
  timeline open.
- **The five studios, S6 (fifth part): several events at once** (D245): on the timeline, **Ctrl+click and a Ctrl box**
  choose several; dragged together, **stretched by their span on the ruler**; **Move everything after**; a **shot of
  these events** from their menu.
- **The five studios, S6 (sixth part): the map's calendar** (D246), a **Calendar** tab among the Timeline studio's
  own panels, a calendar used there without closing anything.
- **The five studios, S6 (seventh part): the outline of events** (D247), a third view beside the timeline and the
  table: each event under the longer one holding it, folded and opened, gone through with the arrow keys, renamed in
  place, filtered. **S6 is done.**
- **The five studios, S7 (first part): the Looks studio as drawn** (D248): the **Parts** panel (the thing designed and
  its parts top to bottom; a part brings its settings forward in the Looks panel; something else to design), the
  stage, the Looks panel over the Effects panel.
- **The five studios, S7 (second part): the stage** (D249): over the map in the Looks studio, the thing designed
  **alone** (the other countries muted) or **on the map**, framed **far**, **middle** or **near**. **Next: a stack of
  effects saved as an effect.**
- **The five studios, S7 (third part): a design saved as an effect** (D250): **Save as an effect…** in the Parts panel,
  under Saved by you in the Effects panel, renamed and forgotten there by right-click. **S7 is done.**
- **The five studios, S8 (first part): drawings by hand** (D251): drawings as **parts of a country's design**, each
  with its stroke, fill, opacity and blend, fixed to the land and cut by the country's borders; the Looks studio's own
  **tools** (Select, **Shapes**: rectangles and ellipses dragged out on the map); a drawing chosen in Parts or on the map
  shows its looks in the Looks panel.
- **The five studios, S8 (second part): the pen** (D252): **Pen** (P) in the Looks studio draws paths of curves into a
  drawing, closed on their first point or left open as lines (Enter, a double-click); with Select, the points and
  handles of the drawing chosen are moved.
- **The five studios, S8 (third part): text** (D253): **Text** (T) writes words on a country's design, in a font, size,
  weight and slant, in the drawing's colours; changed in the Looks panel, moved and written again with Select.
- **The five studios, S8 (fourth part): patterns** (D254): a drawing **fixed to the land** or **a pattern that follows
  the country**, its tile repeated over all of the country's land wherever it lies.
- **The five studios, S8 (fifth part): effects on drawings** (D255): **drop shadows and outer glows** cast from a
  drawing, in its Looks, from the Effects panel by a double-click or a drag.
- **The five studios, S8 (sixth and last part): the brush** (D256): **Brush** (B) paints strokes by hand into a
  drawing, smoothed into curves. **S8 is done, and the plan of the five studios with it.**
- **The five studios, S5: looks in Presentation** (D239, D240): the **Looks and Effects panels beside the shot**; a
  country chosen by a click in the shot's preview; a change of looks goes **everywhere, or to this shot only** (kept
  with the shot, drawn in it alone: preview, exports, SVG frames), with the way back to everywhere's; **keys**: in this
  shot only, every number and colour of the Looks panel has a diamond beside it that keys it at the frame shown, and a
  change in a keyed field puts a key there; each keyed setting is **a track of the shot's timeline**, its keys diamonds
  that are clicked, dragged, eased and removed; drawn between its keys in the preview, every exported frame and SVG
  frames.
- **The five studios, S4: the Effects panel and groups' looks** (D238, D237): **the Effects panel** holds every effect
  in folders (Countries, Borders, Labels, Graphics, Transitions, Saved by you), found by name; an effect is **dragged
  onto a country on the map, into the Looks panel or onto a row of the lists**, or double-clicked for what is chosen.
  A group of countries has **looks of its own, laid over its members' as an adjustment layer**: its colour (its members
  drawn in it or not), a fill, a look with effects and label settings; its effects drawn with each member's own, and
  each member's own settings winning, part by part. A group is chosen by its row in the lists (its arrow folds it).
- **The five studios, S3: the Looks panel** (D236): how the thing chosen is drawn (a country's colour, fill, look,
  borders and label; a person's marker; a layer's, an area's, a line's, an event's looks) is set in **the Looks panel**
  only; Properties says what it is. **Design** (a button, Ctrl+D) brings it to the front.
- **The five studios, S2: Map Studio** (D235): a **gallery of every kind of map** (planets, ready-made places, flat
  plans, space) where maps are made; **a new project starts with no map** and opens on it; the terrain tool and the
  map's setting-up are Map Studio's, History draws history.
- **The five studios, S1: the frame** (D234; the plan in [STUDIOS_PLAN.md](STUDIOS_PLAN.md)): Map Studio, History,
  Timeline, Looks and Presentation (Shots, Export) in a bar under the menus, each page with a layout of its own of
  **panels that dock as Premiere's** (dragged by their tabs into groups, onto edges, out floating; resized by their
  edges; closed and opened again from the Window menu), **Save workspace** and **Reset workspace** per page. The lists
  are panels of their own.
- **Many disasters with a brush** (D233): thousands at once (70,000 strikes), of sizes and moments of their own,
  kept as one recipe.
- **Curves as Photoshop's pen** (D232): the precise shape and the border pen click corners, drag curves, add points
  on the line, move points and handles.
- **Fly through space** (D231): in three dimensions the middle button carries the camera forward and back.
- **Events box of a fixed size** (D230): by default, in presets or one's own; size and position in sections of their own.
- **Cities as maps online** (D229): names smaller than countries'; none seen far out, unless a city is set to be
  always shown.
- **Number boxes** (D228, D483): a step of the arrows takes effect at once; press in a box and drag up or down to
  change it, also while typing in it; sliders follow as they move; a drag or a held key is one step to undo.
- **Coast borders on a sculpted Earth** (D227): the coastline stays the border along the coast after terrain strokes;
  no lines over low ground inside a country.
- **A river is its water alone** (D226): drawing one changes nothing of the ground, the relief or the coasts, at any
  zoom; the valley settings are gone.
- **Sculpting and rivers close in** (D225): sculpted ground keeps the finer heights' detail (no square patches); a
  river's valley never goes below the sea, and a river always has its water.
- **Tool options never cover the lists** (D224): options that need a second line push what the side panels hold
  down below them; explanations keep to one line, whole on hovering.
- **Zones of control** (D223): a click on a country divides its land among its cities, each taking the land nearest
  it by travel through the land, the zones drawn while a dialog chooses the cities and the one the country keeps.
- **Advance and buffer zone** (D222): a country advances a distance into a neighbour, or a zone a distance either
  side of a border goes to nobody or an owner: measured by travel through the land (slower over mountains and water),
  shown on the map, then applied as a correction or in an event like any drawing.
- **Borders at the coast** (D221): where a layer ends at the coast, each country's border runs along its coastline
  (its outline whole, in the layer's look for coasts), or as drawn out over the sea, or not at all; one country's land
  can carry on over the sea where drawn (*Wraps round the coast* in the drawing tools); in SVG frames too.
- **Rivers as guidance** (D220): drawn with the pen or the brush and kept as their points; worked out through them or
  along the valleys, winding, with tributaries where the heights gather water; their water shown at any height; their
  points moved and settings changed later.
- **Cities as maps online show them** (D219): dots and names by importance, only the most important zoomed out, more
  as the map is closed in on; their look (dots, sizes, font, colours, edge, how many) in Label style; a city's importance
  rated in its panel.
- **Terrain brushes** (D218): tips of any shape (how far they fade, oval, turned, ragged, textured); the mountain
  range brush raises a crest and carves branching valleys down its sides.
- **Maps of space** (D215–D217): the view in three dimensions always level, the middle button moving it, ⌂ back to the
  start; a star found by name; the solar row's sizes and spacing on sliders with Fit screen; the star looks in three
  kinds (Basic, Charts, Photographic) with new charts and photographic looks, the Sun seen as a star.
- **No system title bar in the desktop app** (D214): Map Maker's top bar is the window's title bar, the window's
  buttons drawn over its right end.
- **Tidy** (D213): `Panels.tsx` broken up into the shared inputs, the bars, the tools, the lists and Properties; the
  windows' names typed; the colours used in several places named in one place in `styles.css`.
- **Present and Export** (D212): the shot's settings in tabs (All, Shot, Camera and timing, Look, Graphics and text,
  Sound, Output); the shots as clips one after another under the preview, chosen and scrubbed there.
- **Events within events on the timeline** (D211): a battle inside its war is drawn within the war's bar, not on a
  lane of its own.
- **A change selected** (D210): one change of an event, chosen from the event's list or its tick in the timeline,
  has its own Properties (animation, length, starting points, border shifts in place); the event's list is short.
- **Timeline menus and drags, settings in place** (D209): right-click menus on the timeline and its track heads;
  events dragged onto another group's track; tracks reordered by dragging their heads; the map's settings windows
  also as folded groups in its Properties.
- **The solar system true to scale and as photographed by default** (D208): the Sun and planets at their true
  sizes, growing as they are closed in on; side by side as a poster (the Sun's edge at the left, the dwarf planets
  below).
- **More from first use, 22 November** (D204 to D207): the split's spurious refusals fixed (a country split
  before is split again; a line a little short reaches the edge); an event can rename a country; the territory
  brush, precise shape and border pen stacked on the tool strip; guides of today's borders and of states and
  provinces in the View menu; a reset-to-default button beside adjustable values.
- **Corrections from first use, 22 November** (D203): a thin top bar, history playing a day a second (down to
  real time), Space applying the drawing prompt, no Alt+wheel turning, the date's year in place, layer rows chosen
  and let go by the whole row.
- **Interface overhaul under way, 22 November** (D196, the plan of eight stages is in that record): stage 1
  done, the frame. Five **workspaces** in a bar under the top bar (Map, History, World, Present, Export:
  arrangements of the same panels; Present and Export are the presentation mode), panels that **resize** by their
  edges and **fold away** (kept per workspace on this computer; Reset), a **status bar** (the tool's hint,
  History Health), and "This map" (the map's setting-up) at the right in the World workspace. Stage 2 done
  (D197): a **menu bar** (File, Edit, View, Map, History, Window, Help) drawn from **one list of commands**
  that the keyboard runs too, with Help › Keyboard shortcuts read from it; the top bar's buttons are in the
  menus. Stage 3 done (D198): the tools are an **icon strip down the left edge** with a key each, their options in a
  **bar of their own** above the map. Stage 4 done (D199): the lists at the left are **tabs** (Maps, Layers, Countries,
  Places, Areas, Events, All), each workspace with its own, and a **filter by name**. Stage 5, first part, done (D200): the
  right panel is **Properties in groups that fold** (remembered per kind of thing), and **a layer is selected**
  by its name and has its options there, no longer in the list. Stage 6 done (D201): **the timeline is
  events first**: a track for each group of events with a head that folds it, events run together into counted
  blocks when zoomed far out, a strip below for changes and branches, and a head with play, the date, Find,
  Snap and zoom; events are dragged to move and retime them. With nothing selected, Properties shows **the map itself**
  and its setting-up, which left the list of maps (D202). **Next: the settings dialogs as groups in Properties
  and a change of an event selected (the rest of stage 5), the timeline's follow-ups listed in D201, then
  stage 7 (Present and Export).**
- **Generated border shifts, 21 November** (D195): for a change drawn in an event (land one country gains),
  "Generate border shifts…" writes the shifts in between as real dated changes, a step every so many days to
  years: the gainer holds more at every step from its own border, the other side retakes land here and there,
  all of it at the end; made again, another version, removed, undone in one step.
- **Relief from the heights alone, 21 November** (D194): nothing is made up below the heights' own detail any
  more (D141 and D146 withdrawn); close in the ground is the smooth surface through the heights with its exact
  slope, drawn as it is; relief fades where one cell of the heights fills the view; a generated planet's land cover
  changes by degrees with its warmth and moisture instead of in flat patches.
- **The Galaxy Studio, step 17b, 21 December** (D922): simple films, the studio's last planned part.
  `presentation/galaxy-film.ts`: `filmCamera(move, start, t, radius)`: `round` turns the view's longitude once (constant
  speed, the last frame one step short of the first, `filmTimes`: the film loops) keeping its tilt, zoom and target;
  `through` heads as the view does, the eye (`THROUGH`) 0.2 radii over the plane and 0.18 aside, from 2.4 radii before
  the middle to 0.15 past it, looking at the middle while far off and 18° down once within 0.62 radii of it, eased in and out (the target carried CAMERA_DISTANCE radii ahead of the
  eye). `makeGalaxyFilm`: one `finalBegin` (the maps at full detail painted once), then `finalAim` a frame, tiles of
  `FILM_TILE` (256) on the frame's grid into one OffscreenCanvas, each frame to `VideoFileEncoder` (D121) into a
  `MemoryFile` (D448); held (Stop) the pass is let go and begun again on Resume, the frame under way keeping its tiles;
  the card lost, `cardBack`. `galaxy-volume.ts`: `finalBegin` and `finalAim` take `exposure` (held for every frame:
  `heldExposure`, used by `finalSmall` in place of metering) and `finalBegin` `grainSeed` (the first frame's
  `grainSeedOf(shotKey)`, passed to `display` for look 4's camera grain): absent, every picture as before.
  `ui/galaxy-film-job.ts`: `makeFilmOf` plans the video (the other format where the one asked cannot be made), a job
  (`film`, key `galaxy-film`, `hold`, `losesWork`), `saveToExports('Galaxy film', …)`, its pace learned as a render's
  (units: million pixels × samples × frames); `filmBlocked` (one film, render or poster at a time); `watchGalaxyFilm`
  for the tests (frames kept as PNGs, each frame's mean level, the exposure). `components/GalaxyFilm.tsx`: the header's
  Film… sheet (Camera, Length 5/10/20 s, Size 640 × 360 to 1,920 × 1,080, Quality as Render…'s, File; the frames and the
  time here once timed; choices kept on this computer, `mapmaker.galaxyFilm`); 24 frames a second. The header's
  `BigPictureLabel` shows the film's job too. `setTinyFilms` for the tests.
- **The Galaxy Studio, step 16a, 21 December** (D921): the brushes. `space/galaxy-touches.ts`: a design's `touches`
  (shape 1 alone, kept only where there are any; `touchesOf` checks them: at most 400 strokes, 4,000 points in one,
  40,000 in all), each `{ id, what, size, strength, soft, tint?, pts }`, its points whole light-years in the galaxy's
  frame; `addTouch`, `clearTouches`, `strokeWith` (a point kept a quarter of the brush's size from the last). The shape's
  key holds `touchesKey` (made once a list, a `WeakMap`), the model `touches`; `galaxyLookOf` draws a galaxy with strokes
  by look 5. `strokePieces` makes each stroke's pieces in the clouds' numbers (CLOUD_FLOATS) from its own number alone,
  so nothing of the galaxy moves them: Stars (`band` of kind 0, uneven, and `groups`: groups of many sizes in loose clumps,
  clusters in the larger, `group`), Star birth (`knots`: complexes of many sizes at uneven gaps, young groups, pink
  regions on the stroke's left, now and then a ring, lone groups between, on a faint band), Dust (`lane`: kind-3 pieces
  wandering and broken, a soft band with softness, kind-4 dark clouds, kind-5 feathers), Clear dust (a band of negative
  kind-4 depth), Old light (kind 6, `TOUCH_KIND.old`, into the maps' grain), Tint (kind 7 dabs, the colour packed in the
  turn, `packTint`, into Tint's map). `band`: one row of soft pieces for a soft brush, up to four for a hard one, its
  middle at the level asked (`LEVEL`), at most 24,000 pieces a stroke. `touchPieces` joins them (a stroke's kept by its
  key: a stroke more makes only its own). `galaxy-volume.ts`: `makePrepared` makes the galaxy's own clouds, dust and
  single stars under its key without strokes (`untouched`, `starsMadeOf`), the strokes' pieces in `touch` (laid after the
  clouds by `paintParts`, a slice at a time, the whole maps and the close ones alike: `layTouch`, program `TOUCH5_FS` =
  CLOUD5_FS with kinds 6 and 7) and Tint's map in `tint` (`paintTint`, RGBA16F, at most 1,024² over the maps' square);
  `galaxy()` binds it on unit 3 (a blank one else) with `u_tintAt`. `tinted()` (galaxy-glsl.ts) gives VOLUME4_FS and
  QUICK4_FS (and the smooth and side programs made from them) `tintAt`: the light times the tint there (the colour over
  its own brightness, at most 4 ×, by its weight, fading out from 2 to 6 thin-disc heights above and below the plane); `u_tintAt.w` 0 returns 1 (look 4's fingerprints renewed: the pictures
  of every galaxy without Tint the same). `meterBase` meters a galaxy without its strokes. The studio: Extras' Add picture
  "Your own touches" opens its card and painting (a mode with Done, and Escape): What it paints (six), Tint's eight
  swatches (`TINTS`), Brush size (`BRUSH_OPTIONS`, 10–20,000 ly, log); More settings: Strength, Softness; × takes every
  stroke away. The picture (`Picture`'s `brush`): a drag paints, the pointer's place on the galaxy's plane from
  `rayAt(shotOf(view))`, the brush's outline and the stroke's course drawn over it (SVG), the stroke shown on the galaxy
  as it grows (every 150 ms, `wet`), one step of Undo when lifted ("Painted star birth, 3,000 light-years across"); About this names the strokes.
  `galaxyDifferences` lists strokes painted and taken away, and (a fault of 14a) the little galaxies.
  `test/galaxy-touches.test.ts`; the browser check's `brush` step.
- **The Galaxy Studio, step 14a, 21 December** (D920): round the galaxy. `space/galaxy-around.ts`: four dials kept in
  the design's `dials` only where not their defaults (`AROUND_DEFAULTS`; `aroundOf` gives the model's `around` then):
  `halo` (Faint glow round it, 0–10, default 1: the old halo's light) and `haloSize` (Its size, 1–20 radii, default 1.2),
  `clusters` (Star clusters round it, 0–20,000, its track by the square root: the option's `sqrt`) and `faint` (How
  faint, 20–28 magnitudes per square arcsecond, default 21.7). Shown in Shape's More settings (How faint after star
  birth; "Around it" for the other three; 15 settings now). The kind works out `halo` and `haloSize` below the spirals
  (`KIND_LINKS`: E 2 ×, 3 radii; S0 1.4 ×, 2 radii; the spirals' as before, `followKind` skips them at their defaults).
  `volumeParams` from look 5: the wide halo (`haloNumbers`: a power law (1 + (m / core)²)^−1.75, core 0.1 of its
  reach, flattened 0.7, its light the old halo's × `halo` × (size / 1.2)²) replaces the old one (`thick[2]` 0); `faint`
  gives `faintGains` (the disc's gains × 10^(−0.4 (μ − 21.7)), the middle's × that to the power of 1 − the kind's disc
  fade: a smooth galaxy dimmed whole, a spiral's middle kept), applied in `body()` and on the single stars' `u_flux`.
  `meterBase` meters a galaxy without its glow's dials, How faint and little galaxies, so How faint acts after the meter.
  The side programs (`sideOf`) gain `AROUND_HEAD`: `aroundAlong` after the march, before the far galaxies: the wide halo
  summed at 24 points crowded where the ray passes nearest the middle (past the space the rays cross), the little
  galaxies as soft glows in closed form (`glowAlong`; a ragged one three glows drawn out and six knots, blue or pink),
  what lies past the plane seen through the ray's T; nothing where `u_halo.x` and `u_litN` are 0 (a galaxy as before
  drawn as before). Clusters (`clusterData`, `CLUSTER_LIGHT` 6,000, about the light of 200,000 Suns in the model's
  units) appended to the single stars in `makePrepared`, as bright whatever How faint. `galaxyLookOf` draws a galaxy with
  something round it by look 5. **The Little galaxies card** (Extras, a part `little`, one a galaxy; `LITTLE_OPTIONS`:
  How many, Their size, Which kind; More settings: How far out, Where they lie): `addLittle` works out the count by
  size (`littleCountFor`: 6 at the Milky Way's), `littleOfDesign` places each by its own numbers (`unit`: `ringHash`
  twice; once put the clusters on curves) between 1.2 radii and How far out, pressed to a plane of their own where
  asked; `littleUniforms` (u_lit, `MOST_LITTLE` 60). Its Add picture and preview seen from further off (the thumbnail's
  `far`). Starts (group "Faint", `FAINT_STARTS`): Faint dwarf (twin the Fornax dwarf, ESO), Faint and wide (NGC
  1052-DF2), Ghostly giant (Malin 1: a twin without a photograph, `file` empty); the Sombrero start with How faint 23
  and a glow 4 ×, 2.5 radii. What it is counts How faint, the glow and its size past nature; a twin's `by` (a
  photograph from the ground). `test/galaxy-around.test.ts`; the browser check's `around` step; `kit/step14a.py`.
- **The Galaxy Studio, step 13a, 21 December** (D919): the side view. `space/galaxy-side.ts`: five dials kept in the
  design's `dials` only where not their defaults (`SIDE_DEFAULTS`; `sideOf` gives the model's `side` then, else none):
  `boxy` (Boxy from the side, 0–1), `thick` (the thick disc's share of the old light, default 0.14 as before, plus 0.2 ×
  `early` below the spirals), `flare` (1–6 ×, from `FLARE_FROM` 0.4 of the model's radius to 1.05), `warp` (Bent edges,
  degrees: `warpZ` rises as the square of the way past `WARP_FROM` 0.5 to tan(angle) × R at the edge, up along
  `WARP_WAY` and down the other side) and `lifted` (Dust above the plane, default 0.35: `LIFT_PER` 0.5 of it the share of
  the lane's dust drawn as threads). Shown in Shape's More settings under "From the side" (11 settings now).
  `volumeParams` from look 5 gives every galaxy `side` (`sideNumbers`: u_side, u_side2; the space the rays cross grown by
  the edges and the flare); `galaxyLookOf` draws a galaxy with a side dial set by look 5 (a lens-shaped one too).
  `galaxy-glsl.ts` `sideOf(src)` makes `VOLUME5W_FS`, `QUICK5W_FS` (and `…WS_FS` from the smooth middle's) and
  `STARS5W_VS` from look 4's by exact edits: the disc's layers read in its own frame (`q = (x, y, (z − warpAt) /
  flareAt)`, their light over the flare so the face-on light is kept), the sheet met where the ray crosses the bent plane
  (a few steps toward it; none where they do not settle), `threadsAt` (the noise's ridges about 900 ly across and three
  times as tall at the Milky Way's size, leaning up to 40° by patch, gated to few, their column 1 on average:
  `THREADS_MEAN` measured once on `noiseVolume(64, 5)`), the lane's dust less by the threads' share; the bar's light
  `peanut` (lobes above and below within 0.42 of its length, `lobeZ`) and, as boxy, `PEANUT_SHARE` 0.6 of the round
  middle's light moved into them (`peanutLight`, u_barI.w); today's middle a rounded box as boxy. Look 4's programs
  untouched. Star systems ride the edges: `rideCatalogue` lifts each by `warpZ` where it is drawn, `homeAt` takes a
  place back to the flat disc, `heldMoves` counts the lift; without edges none moves. Starts (group "From the side",
  `SIDE_STARTS`): Dusty, from the side (twin NGC 891), Peanut middle, bent edges (NGC 4013), their photographs in
  `data/galaxies/` (turned level); a start's `sideLat` (the Sombrero's 6°) for its pictures. S0's dust 1.3 × (its lane
  as dark as NGC 5866's; `kindFades`). `test/galaxy-side.test.ts`; the browser check's `side` step; `kit/step13a.py`.
- **The Galaxy Studio, step 12a, 20 December** (D918): ragged galaxies and starbursts. The Kind dial runs on past Sd
  to Sdm (8), Sm (9) and Im (10) (`KIND_MAX` 10, `RAGGED_FROM` 7): `space/galaxy-ragged.ts` `raggedFades` fades the arms but the
  first by Sm and that one by Im (L9: one main arm), thickens the disc (to 4 × at Im, L13) and thins the dust (to half);
  the kind's links (`KIND_LINKS`) now set Lopsided (`lop`, 0 up to Sd, Im 0.35) and Where stars are born (`where`, 0.5
  up to Sd, Im 0.9), and past Sd the middle (`RAGGED_SHARE`) and star birth (L4) too. Both new dials are kept in the
  design's `dials` only where set (`lop` 0–0.9, `where` 0 the middle, 0.5 the arms, 1 everywhere) and shown in Shape's
  More settings; a spiral as before keeps neither (`followKind` skips them at their defaults). `studioShape` adds
  `ragged` (`raggedOf`: the kind past Sd, or Lopsided above 0, or where not 0.5; its ways and clumps from the disc's
  random details; `armsLeft`, how much of the arms the kind leaves) only then; `galaxyLookOf` draws it by look 5 with or
  without arms. `raggedShares` splits the young light between the middle, the arms (their own light times their share)
  and the disc scattered (the arms' share where the kind faded them); `raggedNumbers`, `raggedLight` give the maps'
  numbers (the old disc's centre off the middle by 0.4 × Lopsided × the model's radius, drawn out past Sd; the young
  light's centre off it to another side; the burst's radius `burstRadius`; the young light a spiral's arms hold,
  `YOUNG_PER_MID` measured once). `MAP5G_FS` (`MAP5GR_FS` with rings), used only for a ragged galaxy: the arms' young
  light and glowing gas times their share, the scattered light in clumps of light-years, the burst at the middle, the
  dust that comes with them (L20), the old disc's light moved off the middle by Lopsided (`oldMod` times exp((r − r′)/h),
  the bar and the middle where they were), past Sd lumpy and its grain no longer along spiral lines. `starClouds` adds
  complexes scattered by the young light's fall, or crowded in the burst, each with groups, clusters and glowing regions;
  every other cloud times the arms' share (1 without a ragged part: as before). `volumeParams`: past Sd the dust thinner,
  with a burst more dust lifted out of the plane (L23). The painter draws the ragged light without its clumps. The
  Lively starts (`LIVELY_STARTS`: Ragged dwarf, Starburst from the side, Blue compact dwarf) and their twins NGC 4449,
  M82, I Zwicky 18 (`GALAXY_TWINS`, `data/galaxies/`, `data/datasets.json`); What it is says IBm, "a ragged galaxy",
  "with a starburst", "a blue compact dwarf"; variations move Where stars are born and Lopsided in a ragged galaxy.
  *D917's fault mended*: `designExposure` meters a galaxy with rings or with its new stars crowded in the middle from
  `meterBase` (without rings, its new stars on the arms), its brightest pixels' limit (`METER.white`) from the galaxy as
  it is (`caps`); the studio's small pictures alike (`thumbExposure`); every other galaxy metered as before (`meterOne`). `test/galaxy-ragged.test.ts`; the browser check's
  `lively` step; `kit/step12a.py` the sheet.
- **The Galaxy Studio, step 11a, 20 December** (D917): rings. `space/galaxy-rings.ts`: a ring is a part of the design
  (`type: 'ring'`, its own number; values only where set: `where` 0 nuclear, 1 inner, 2 outer, `light`, `size`,
  `birth`, `width`, `clumps`, `oval`, `dust`; at most four; shape 1 alone), its settings `RING_OPTIONS` (the Ring
  card's, apart from `GALAXY_OPTIONS`); `ringsOfDesign` places each by the bar's half-length (or the one it would have,
  17 % of the size): nuclear 0.2 ×, inner 1.02 × along the bar, outer 2.2 × across it (L25), faded with the disc, its
  young light keeping a share of its own where the galaxy's star birth is low. `studioShape` adds `rings` to the model
  only where the design keeps any; `galaxyLookOf` draws a galaxy with rings by look 5 (a lens-shaped one too).
  `space/galaxy-ring-light.ts` draws them: `ringPieces` (closed loops of the arms' pieces, young and old passes into a
  field of their own, `paintRingField`), read by `MAP5R_FS` (look 5's maps and the rings' field: young light not faded
  inside the bar, old light added to the disc's, a dimmer zone just inside an inner ring, `u_ringA`, `u_ringGap`);
  `ringClouds` (complexes, groups and glowing regions round each ring at uneven gaps, its dust lane broken in places)
  appended to look 5's clouds; `ringLightAt` for the painter. A galaxy without rings draws as before (MAP5_FS, its
  clouds, keys and pictures unchanged). The studio's Extras step (between Arms and Map): one Add picture, the Ring (a
  thumbnail of the galaxy with the ring it would get: round the bar first, then far out, then round the heart), its
  cards (only the one being edited open; Where, Its light, More settings: 6; × takes it away); the kind's letters
  with rings ((R)SB(r)bc). `galaxyDifferences` names ring steps. Rings carry no star systems (adding one moves none).
  start-92's check: the arms' names written on a frame (`spaceArmNames`). `test/galaxy-rings.test.ts`; the browser
  check's `rings` step; `kit/step11a.py` the sheet.
- **The Galaxy Studio, step 9c, 20 December** (D916): older galaxies' new look (decision 1 (b)). `galaxyLookOf` draws
  every galaxy with arms as look 5 and those without (smooth, lens-shaped) as look 4: today's galaxies (the Milky Way,
  those of one's own made before the studio, older ones brought into it) and the studio's made at steps 4b and 5a
  (looks 2 and 3) take look 5 on their own shapes; `lookOf` still keys the look made with, so kept renders stay. The 3D
  reads `drawnModel` (`space/galaxy.ts`): a studio galaxy's own model; an older one's with its painted arms (the Milky
  Way's far side) among its arms, so they carry strands and clouds, and `ride.noise` set so the clouds' push is the
  3D's (the step-5c kit's `older/` preview, brought into the app); its model, star systems and names untouched.
  `FACE_LOOK` 3. 9a's small faults: What it is shows no real twin for a galaxy past nature ("No real galaxy is like
  yours: … goes past nature"; before, the Square spiral beside M51); the painter (no 3D, no face-on picture) draws a
  fleecy, branching or angular pattern's strands (`paintedArms`, corners by `cornerFactor`; a tidy pattern's pictures
  identical, byte for byte), its pictures keyed apart (`pictureKey` `|strands`); a fleecy pattern's dust deeper
  (`DUST5.fleecy` 1.6 at Tidy or fleecy 1) and the Fleecy start's star birth 0.5 (was 0.8). start-92 (the interface
  review's last point): `armTitle` slides an arm's name along its arm clear of the places' symbols and the home's name
  (`placeBoxes`), or leaves it out, and returns its letters' boxes, which the names keep clear of; the home's name is
  written first even where places crowd on it. `test/galaxy-older.test.ts`; the browser check's stills of today's
  galaxies and looks 2 and 3 renewed; `step9c.py` the sheets.
- **The Galaxy Studio, step 9a, 20 December** (D915): the new way of drawing arms (look 5). `space/galaxy-arms.ts`: a
  galaxy's arms become strands (`strandsOf`: its own arms first, as they were; a fleecy pattern's fragments about where
  they ran, the long arms fading, the light in all about as before; branches leaving an arm's outer side, more open);
  `cornerFactor` makes a strand angular (straight between corner points on its spiral, every 360/corners degrees from the
  pattern's angle); `armPieces` lays each strand as pieces (a tent along it from the piece before to the next, corrected
  for its curve; across it look 4's ridge, broad band, glowing band and lane), `bendOf` moves what a strand lays onto an
  angular course. `GalaxyVolume.paintArmField` adds the pieces into the arms' field (RGBA16F, up to `ARM_FIELD` 1,024
  texels, painted once in `makePrepared`) and `MAP5_FS` (look 3's maps by exact edits) reads it where the push takes the
  texel instead of the formula; `ARMS5_VS/FS`; `CLOUD5_VS/FS` bend the dust's filaments by the galaxy's own noise
  (`u_warp`, from 450 ly down) and make them lumpier at a few widths. `galaxy-clouds.ts` `starClouds(…, v5)`:
  laid along the strands, complexes and groups about round and turned any way, uneven gaps (a complex's light by its size), spurs bending, the knots
  between the arms in tight patches (0.6 as many), `cloudShare` (less where few stars are born) and `fine` (a fleecy
  pattern's smaller complexes); `galaxy-dust.ts` `cloudsAndDust5`, `dustPieces(…, v5)`: feathers fewer and fainter,
  the web shorter, more and wandering, thin filaments' courses meandering (`meander`). The arms' old light
  (`armsOldLight`) stronger where few stars are born, weaker in a fleecy pattern. New dials (`arms.fleece`,
  `arms.branch`, `arms.angular`, `arms.corners`, kept in the arm pattern's values only where set; `patternOfDesign`,
  `StudioModel.pattern`): Tidy or fleecy among the Arms step's first dials, Branching, and under "Odd shapes" Arm shape
  and Corners per turn in More settings. Star systems ride angular arms (`galaxy-ride.ts` `armBend`; curved ones as
  before). `DESIGN_GEN.look` 5; `galaxyLookOf` draws look 4's and 5's galaxies with arms as look 5 (decision 1) and
  those without (smooth, lens-shaped) as look 4; the shape's key keeps the look made with (`lookOf`), so kept renders
  stay; `FACE_LOOK` 2 (faces made again at Apply). Starts `FLEECY_START` (NGC 4414), `BEYOND_STARTS` (Square spiral, the
  group "Beyond real galaxies"); Surprise me makes fleecy (a third, fewer with a bar) and branching spirals, angular ones
  only beyond; a variation "fleecier arms" or "tidier arms". The kit: `render.ts` draws `set:<start>;<key>=<value>…`;
  `step9a.py` the sheets. `test/galaxy-arms.test.ts`; the browser check's `arms` step; look 4's three stills renewed.
- **The Galaxy Studio, step 8a, 20 December** (D914): round and lens-shaped galaxies. `space/galaxy-smooth.ts`: the
  smooth middle, Sérsic's law in three dimensions (exp(−β (r/r½)^(1/ν)), ν from the index seen from outside by a
  measured table, β the gamma median), as much light in all and the same r½ as the old middle at its size, drawn out by
  Roundness, flattened by the kind; `kindFades` (arms gone by S0, disc and dust by E); `smoothPoint` for the single
  stars. New dials **Roundness** (`dials.round`) and **Middle's light** (`dials.sersic`, linked to the kind below Sa) in
  Shape › More settings; the Kind dial from −5 (E) to 7 (`KIND_MIN`, stops E, S0, S0/a). `studioShape` adds
  `smooth` (and fades the arms) only where the design keeps a kind below 1 or a reshaped middle (`smoothDials`, also in
  the shape key); `volumeParams` gives `smooth` (look 4 only) and look 4's smooth programs draw it
  (`VOLUME4S_FS`, `QUICK4S_FS`, made from look 4's by exact edits; `GalaxyVolume.fourSmooth`); `body` sets `u_mid`,
  `u_mid2` and the disc's share in `u_gain`, `galaxy` the dust's. Starts: `SOMBRERO_START`, `SMOOTH_STARTS`,
  `START_GROUPS` (the Start step shows them in two groups); twins IC 2006, NGC 5866, NGC 1132, M104. The kit's
  `render.ts` draws a start (`start:<id>[:<Sérsic>]`); `shoot.mjs` runs on the browser here with `KIT_CHROME=0`.
- **The Galaxy Studio, step 7b, 20 December** (D913): choosing. *Start* is step 1 (a new galaxy opens there): six
  spiral starts (`space/galaxy-starts.ts`: like the Milky Way, M51, M101, NGC 1300, M81, NGC 5907), each a small picture
  (`GalaxyThumb.tsx`, drawn by `GalaxyVolume.thumb`, the card's small lane: 256² maps of their own, one picture a frame,
  kept while the app runs); pointing at one shows it big with "Preview: …" over the picture; a start sets the Shape and
  Arms steps (locked dials stay; the Map step, name and view never), and "Bring back your own changes" undoes what it
  replaced. My galaxies (`ui/my-galaxies.ts`, kept on this computer under `mapmaker.myGalaxies`, shape only) and this
  project's galaxies are starts too (`fromDesign`). Under the picture: Surprise me (L39's spreads; its ▾ "Beyond real
  galaxies too"; keeps locked dials and says how many) and, after the first change, six variations with their words, How
  different (a tenth, a fifth or four tenths of the kind's pale band; a lot moves a second dial) and Six others. Before
  (held, or B held; its ▾: before your last change, as opened, as the map is) in the view bar. Star birth: a dial the
  kind sets (L4, `birthAt`; Shape › More settings), a factor on the young stars' and glowing gas's light (`u_gain`), 1 at
  the default kind and then kept out of the key; a galaxy given a kind at 7a counts it as set by hand. The steps are
  numbered tabs in one row. The test hook `galaxySheet` draws a sheet of galaxies by the small lane. The Planet Studio
  (planets-44): its fifteen kinds in one "Start from ▾" menu, each with a small picture (`data/planet-kinds/`) and note.
- **The Galaxy Studio, step 7a, 20 December** (D912): the dials. A dial (`GalaxyDial.tsx`) is a row of 62 px: name and
  value, its sentence behind a ?, a track with a word at each end, a pale band where real spirals of this kind lie, a tick
  where the studio would put it, hatched past nature, a grey line "worked out from the kind" or "set by hand · worked out
  it would be 13° ↺" (↺ hands it back), and a padlock on the row under the pointer (always once locked). New dials:
  **Kind of galaxy** (Sa to Sd, stage 1 to 7; it only sets the dials it drives: the winding, the middle and where the
  arms begin, `space/galaxy-links.ts`, the plan's links L1 and L3) and **The middle** (a factor on its light; its size
  grows as the square root, `galaxy-shape.ts`). Kept in the design (`dials.kind`, `dials.middle`, `hand`, `locked`); a
  design without them is drawn and keyed as before, and the kind changes no key. Below the dials: More settings (the
  arms' course, New random details, the arms' names; the Map step's Where they lie, Clear of the middle, Other star
  systems, Other names), Lock this step, Back to worked out. What it is: a real galaxy like yours (five Hubble
  photographs in `data/galaxies/`, credited there and in `data/datasets.json`), how common (from the bands), stars and
  new suns a year (estimates). The slice timer's floor (D900) now eases down while slices stay within their time
  (`FLOOR_EASE`; never so far that the costliest level ever seen would make a slice last over a second; a render's
  floor kept whole).
- **The Galaxy Studio, step 6d, 20 December** (D911): Stop and Resume for a galaxy's long pictures. On a galaxy's
  render and its posters and zoomable pictures, Stop holds the work (a job's `hold` in `ui/jobs.ts`, `JobStops` in
  `Jobs.tsx`): the card let go at its next slice, the tiles made kept while Map Maker runs, Resume carrying on from them
  (the same picture as one made whole), a × throwing it away; a poster's file stays open meanwhile. Shown in the status
  bar, at the map's foot, in the poster window, and in the Galaxy Studio's header ("a progress label during big
  pictures"). Shots' exports keep the galaxy tiles drawn before a stop for the next export of the same shot. "Also give
  the map this photograph" in the poster window: a copy of at most 12,000 px gathered as the pieces are drawn
  (`photoGatherer`), made the map's render (one step of Undo). Presentation on a map of space: the Shots | Export tabs
  over the preview, and the export's Realms, Lanes and Names layers (`SPACE_PASS_DEFS`). Browser check:
  `GALAXY_STUDIO_ONLY=resume` (several steps at once: `GALAXY_STUDIO_ONLY=face,ride`; `GALAXY_PORT` for a second run).
- **The Galaxy Studio, step 6b, 20 December** (D910): a galaxy map's shots through the one final path
  (`presentation/galaxy-frames.ts`): every export of a shot (pictures in PNG or TIFF, MP4 and WebM films, shots joined,
  "Save this frame as a picture…") draws its galaxy at full detail with the samples the shot asks for (Export page ›
  Output quality › The galaxy: Draft (as today), Quick, Good, Best; absent, Good, but Draft for an older shot whose
  camera moves, every frame a picture of its own; told once in a first-day note); one
  picture a frame, laid in every layer that shows the galaxy (the whole, the background), and a frame whose camera and
  galaxy are the last one's takes it as it is: a still camera draws the galaxy once for the whole shot, one exposure.
  The maps at full detail are painted once an export (`GalaxyVolume.finalAim` aims a begun final picture at the next
  frame's shot). "Draft (as today)" keeps each frame's quick picture (`still`). An SVG frame of a galaxy map has the
  galaxy as a picture layer of its own on its sky ("The galaxy (a picture)"), its marks above in shapes and text (before,
  the galaxy was left out over a dark sky: a drawing program cannot add light). Browser check:
  `GALAXY_STUDIO_ONLY=shots`.
- **The Galaxy Studio, step 6a, 20 December** (D909; the first part run with no question to the user): one final path
  for every finished picture (`GalaxyVolume.finalBegin`, `finalTile`, `finalEnd`): Render… goes through it, and galaxy
  maps drawn in 3D now have posters and zoomable pictures (File › Export a poster…, `presentation/galaxy-poster.ts`;
  Quality Quick, Good, Best; the galaxy alone). Tiles in the whole picture's coordinates, a guard of 8 pixels round each,
  close maps on one grid of texels for the whole picture: pieces match the whole close in (was up to 19 levels apart). A
  final picture's maps are its own; while one is made the 3D waits: the studio's quick picture follows the dials within
  a tenth of the time, a galaxy map keeps its picture and says so. The map's posters and the galaxy's reach the data
  service's writers by one way (`writePicture`). Browser check: `GALAXY_STUDIO_ONLY=final`.
- **The Galaxy Studio: the look confirmed, 19 December** (D908): the user confirmed look 4 and chose decision 1 (b),
  looks follow the app; older galaxies take the new look at step 9c, on their own shapes; nothing in the app changed.
- **The Galaxy Studio, step 5c, 19 December** (D907; beside the interface overhaul): the look check prepared; nothing
  in the app changes (no look, setting or record; the fingerprints and the 18 stills identical). The judging kit's new
  scripts: `blind.py` with `blind.json` and `fetch-blind.sh` (the blind sheet: six look-4 renders and six Hubble
  photographs the user had not seen, in one 4:3 frame at the screen's height, shuffled from a seed, whole and one pixel
  to one; the key written apart), `look.py` (the new default spiral beside the four twins), `onetoone.py` with
  `onetoone.json` (the 1:1 kit: arm, inter-arm and middle pieces drawn at Hubble's own light-years a pixel beside its full
  M51 and M101), `older.py` (older galaxies now and in look 4), `starts.py` (every start measured in one table against
  the last run's bands and controls); `render.ts` knows more designs (`studio-barred-two`, `studio-three-open`,
  `studio-six-arms`, today's six kinds `own-…`, any design as `studio:pattern,arms,winding,bar,size,names`), a job's
  `target` and `older4`. `older/galaxy.ts` and `older/galaxy-look.ts` stand between the renderer and the app's
  galaxy modules in the kit's bundle only (`shoot.mjs`'s plugin): a marked older galaxy is drawn as look 4 on its own
  shape (its painted arms among its arms, the push's seed as `ride.noise`, its shape key apart); unmarked galaxies go
  through unchanged (`KIT_NO_OLDER=1` leaves it out: the same pictures byte for byte). The jobs: `kit/jobs-5c.json`.
- **The Galaxy Studio, step 5b, 19 December** (D906; beside the interface overhaul): galaxies made in the studio from
  now on are drawn with look 4 (`gen.look` 4; `lookOf` and `galaxyLookOf` give 1 to 4, typed `GalaxyLook`; one made at step
  5a keeps look 3, its programs and stills unchanged). Look 4 is look 3's maps, clouds, dust and colours through a
  Hubble-like camera. `galaxy-camera.ts`: `CAMERA4` (the sky's level, photon noise and floor; a point's core, halo and
  spikes), `FRONT_STARS` and `frontStars` (96,000 stars in front from the galaxy's seed, kept in the order of the sky's
  cells: `frontCellOf`, `frontCellStarts`, `frontCellCones`), `frontReach`, `grainSeedOf`, `DUST4` (the flat clouds' and
  birth clouds' depths) with `dustLawAt` and `bornIn` (the programs' laws, for the tests). Look 4's programs
  (`galaxy-glsl.ts`, from look 2's by `lookTwo` and `flatClouds`): `VOLUME4_FS`, `QUICK4_FS`, `STARS4_VS` (the dust's clumps
  by `dustNoise`: two lookups turned and scaled apart, bent by the lifted dust's slow noise; every use of the dust's law
  through `kappaAt(rz)`, the young stars' and gas's gains through `bornIn(rz)`), `FRONT_VS`/`FRONT_FS` (the stars in front
  as quads, their light as the picture's size squared), `DISPLAY4_FS` (look 1's developing with `u_front`, `u_sky`:
  the stars in front, the sky's level and the grain added before the stretch, `grainAt` from the whole picture's pixels).
  `GalaxyVolume.four()` makes them when first wanted (warmed on a tiny look 4 galaxy; look 2's programs are not made for
  look 4; `three()` now warms on a look 3 galaxy). `display(…, cam)` takes the galaxy and whether its picture has the
  camera's sky (not `alpha`, not the face-on picture, a render's `background`); `frontTarget` draws the stars in front of a
  shot's tile once into a target of their own (four kept), the sky's cells in view only (`frontStarsOf`: one buffer for
  the seed). `designExposure(g, look, when)`: the one exposure of a design, metered from the quick picture of its own 512²
  maps (`meterMaps`) from straight above without the core (`drawQuick(…, core = false)`), kept by shape and the light's
  amounts (`exposureKey`); `now` (`quick`, `still`, `face`, `render`) meters at once; `slice` (the working view; the studio
  once its picture at full size is drawn) paints the maps, draws the picture's rows and reads it back (`meterRead`, a
  buffer and a fence) a slice at a time, `ahead` begins it while the working view's maps are painted, `last` (a dial
  moving) never; meanwhile the same galaxy's last one (`lastExposureSeed`; for another galaxy, at once); a view is not
  done before (`metered`). The studio begins a new shape's full maps once it has rested `DESIGN_SETTLE_MS` (200 ms) past
  a dial's pause: making them held the page 0.2 s, and a drag's next step with it (all looks). The kit: `edge.py` (an edge-on lane's depth, summed depth, edge,
  floor and shoulder colours, saturation, width), `sky.py` (the sky's level, grain, how much neighbours share, point
  sources), the edge-on photographs in `refs/edge/` with `twins-edge.json`; `render.ts` knows `studio-default-look3`.
  Look 4's fingerprints: `test/fixtures/galaxy-look4-fingerprints.json` (`test/galaxy-camera.test.ts`), and three stills
  (`studio-5b`, kept with `GALAXY_FINGERPRINTS=add`; `studio-5a` now pinned to look 3).
- **The Galaxy Studio, step 5a, 19 December** (D905; beside the interface overhaul): galaxies made in the studio from
  now on are drawn with look 3 (`gen.look` 3; `lookOf` and `galaxyLookOf` give 1, 2 or 3; a galaxy made at step 4b keeps
  look 2, its programs, clouds and stills unchanged). Look 3 is look 2's clouds with the dust they place and colours from
  star ages. `galaxy-dust.ts` `dustPieces`: from look 2's complexes as laid (`starClouds`' new `seen`, which records each
  without drawing a random number, so the clouds stay byte for byte), the dust as pieces in the clouds' numbers (kinds 3
  sharp-edged, 4 a dark cloud, 5 soft; `Pieces.line` lays a filament as pieces overlapping half their length): each arm's
  lane on its inner edge hugging the complexes (with a soft shoulder inside it), a second fainter lane within the arm,
  feathers about 50° to the circle, dark clouds and short filaments among the clusters, a filament inside each spur, the
  web over the inner disc and into the middle (a share as open as feathers), a bar's lanes on its leading side (soft) and the
  middle's spiral; sizes in light-years, none wider than an eightieth of the radius; random numbers of its own.
  `cloudsAndDust`, `cloudsAndDustOf` (the last few kept): the clouds, then the dust, one list laid alike. The maps of
  look 3 (`MAP3_FS`, from `MAP2_FS` by `lookTwo`: the dust's statement alone) paint only the disc's faint dust and haze;
  `CLOUD3_VS`, `CLOUD3_FS` (from look 2's) lay the dust into the maps' dust, its edges ragged and its depth lumpy from
  where it lies (`v_w`), so a lane's pieces share them. Look 3's 3D and quick picture are look 2's programs; its colours and
  the dust's dimming by band come in their numbers: `volumeParams(m, look, 3)` takes each part's colour from
  `galaxy-ages.ts` (`PART_POPULATIONS`, `mixColour`; each part as bright as before) and `CAMERA.kappa` (0.60, 1.00, 1.34:
  near-infrared, visual, blue). `GalaxyVolume.three()` makes look 3's two programs when first wanted (warmed on a tiny
  galaxy, as look 2's). The judging kit has the dust gate (`dust_red`: dark places on the arms redder than the light round
  them, knots left out) and the dust features' width and length; `render.ts` draws two more studio galaxies
  (`studio-two-arms`, `studio-eight-arms`). Look 3's fingerprints: `test/fixtures/galaxy-look3-fingerprints.json`
  (`test/galaxy-dust.test.ts`), and three stills (`studio-5a`, kept with `GALAXY_FINGERPRINTS=add`).
- **The Galaxy Studio, step 4b, 18 December** (D904; beside the interface overhaul): galaxies made in the studio from
  now on are drawn with look 2 (`gen.look` 2; `galaxy-design.ts` `lookOf`, `galaxy.ts` `galaxyLookOf`; the shape's key
  holds the look from look 2 on, look 1's keys as they were); today's galaxies and every one made before keep look 1,
  their drawing programs unchanged to the letter (`galaxy-glsl.ts` builds `MAP_FS` from `MAP_HEAD`, `MAP_LIGHT_1`,
  `MAP_TAIL`; `test/galaxy-clouds.test.ts` checks their texts). `galaxy-clouds.ts` `starClouds`: the young light as a
  list of clouds whose sizes are in light-years (complexes along the arms as beads, their groups and clusters; glowing
  regions in chains on the arms' inner side with white-blue hearts, the larger as knots or rings; spurs; strings of
  patches between the arms; lone knots outside; a complex at each end of a bar), each placed in the arms' frame and drawn
  where the 3D's push takes it (`galaxy-ride.ts` `pushAt`); `starCloudsOf` keeps the last few; `armsYoungLight` for the
  tests. The maps of look 2 (`MAP2_FS`, `LOOK2`): the arms keep 30 % of their young light smooth; the clouds
  (`CLOUD2_VS`, `CLOUD2_FS`, 8 numbers each) are laid on in slices of their own (`galaxy-volume.ts` `layClouds2`,
  `cloudSlice`; slice kind `clouds` in `galaxy-slices.ts`, taken from the maps' cost where an older computer test kept
  none); the studio's draft maps leave out the smallest clusters (their light in their groups); look 2's programs are
  made when first wanted (`two`). Look 2's 3D and quick picture (`VOLUME2_FS`, `QUICK2_FS`, made from look 1's texts
  by `lookTwo`, each edit found exactly once) keep all the young light and glowing gas in the plane's thin sheet
  (`sheetL`; the dust's share as look 1's): read along a slanted ray from the layers, a compact cloud streaked, and the
  quick picture and the 3D parted by 7 levels close in. The sheet is dimmed by the dust truly in front of it
  (`DUST_COLUMN`'s `dustColumn`: the dust's profile summed from the step's start to the plane; the quick picture's half
  of each layer, `dustBefore(0.0, …)`), the same at the working view's steps and a render's (look 1's, by the step
  that crosses the plane, differ: the face-on picture came 3.5 levels off a render). `quickSmall` meters its small copy without the close map, as
  the 3D's small copies are metered. The browser check draws, compares and times a look-2 galaxy beside today's
  (`LOOK2` in `e2e/galaxy-studio.e2e.ts`). The computer test times a studio galaxy (`CARD_TEST_GALAXY`). The judging kit's gap
  sheet shows the spiral before and now (`sheet.py <out> <before.png> <label>`). Look 2's fingerprints:
  `test/fixtures/galaxy-look2-fingerprints.json`, and three stills (`studio-new`, kept with `GALAXY_FINGERPRINTS=add`).
- **The Galaxy Studio, step 4a, 18 December** (D903; beside the interface overhaul): the judging kit,
  `docs/research/galaxy-studio/kit/` (nothing in the app changed). `render.ts` and `shoot.mjs` draw today's galaxies
  face on by `GalaxyVolume.render` in the test browser (`jobs.json`); `measure.py` brings any picture to the judging
  scale (half-light radius 220 px, one JPEG at 85, crop recorded) and measures it (the planning's measures, knots from
  3 px, and the new ones); `controls.py` the plain-noise discs; `run.py` the twins (`twins.json`, `refs/`, `fetch.sh`),
  today's renders and the controls, each measure's band and standing (gates when every control at the twins' texture
  misses it clearly), `results/`; `sheet.py`, `sheet.mjs` the gap sheet. Four measures gate: the middle's colour,
  small-scale colour variety, the knot sizes' slope and their biggest over the typical. Run it after any change to the
  look (about 50 minutes without a graphics card); the plan's section 6 holds the bands.
- **The Galaxy Studio, step 3b, 18 December** (D902; beside the interface overhaul): galaxies made from now on have the
  studio's shape, star systems and names (shape 1, systems 1, names 2; today's, step 3a's and older ones brought in keep
  theirs). `galaxy-shape.ts` `studioShape`: arms from the bar's ends, the rest between them (`armStarts`), all from one
  radius out to "How far they reach" whatever the winding, holding their angles half way out (the bar turns to meet
  them); every part's random details its own (`partRandom`, `newRandomDetails`: the arms, the disc); a galaxy without
  arms drawn (`samplePointOf`, `galaxyDust`). `galaxy-ride.ts`: each star system from its own number on a carrier
  chosen by rendezvous (`carriersOf`, `placeSystem`), drawn where the 3D's push takes it onto its arm (`noise2`,
  `pushAt`, `unpush`: keep them like `galaxy-glsl.ts`), named by number (`systemName`); held realms kept whole as one
  piece each (`pinHeld`, called from `commands.ts` `setGalaxy` with `heldStarsOf`; `map.realms`, `map.pins`),
  `otherSystems`, `homeAt`. `galaxy.ts` `keepRealms`, `heldMoves` (Apply's line, `galaxy-studio-model.ts` `rideLine`);
  the studio opens arms, winding and pattern on a kept map whose systems ride (`ridesGalaxy`). Settings "Where they
  start", "How far they reach", "Where they lie", "Clear of the middle" in the list, with no controls yet. The 3D's
  arms go round six turns (today's identical). Measures: `docs/research/galaxy-studio/tools/ride-measure.ts`. Browser
  test `GALAXY_STUDIO_ONLY=ride`.
- **The Galaxy Studio, step 3a, 18 December** (D901; beside the interface overhaul): studio galaxies have their own
  record, `v` 2 and a `design` beside the six fields (kept for older readers, worked out from the design when read):
  the generators' versions, the dials, parts numbered once, three seeds, set by hand, the face-on picture
  (`galaxy-design.ts`: `designOf`, `designProblems`, `newDesign`, `designWith`, `summaryOf`, `galaxyKeys` one key per
  tier). Every command that rewrites a galaxy keeps it (`commands.ts` `galaxyRecord`; `world-settings.ts`). The settings
  list (`galaxy-options.ts`, `GALAXY_OPTIONS`): track, default, band and what lies past nature, tiers, step; the shape's
  and picture's keys, the commands' checks, the look's parts and the six's clamping derive from it. Arm names from the
  names seed and the arm pattern's number (`armNames`; an older galaxy brought in keeps today's, names 0). Use and
  Apply keep a face-on picture (`GalaxyVolume.face`, `studio-drafts.ts` `galaxyFace`, `finishGalaxy`), which a computer
  without 3D lays on the plane (`galaxy-pictures.ts` `currentFace`). Browser test `GALAXY_STUDIO_ONLY=face`.
- **The Galaxy Studio, step 2b, 18 December** (D900; beside the interface overhaul, entries from D900): the galaxy is
  drawn in slices of about 40 ms (at most 100), each sent once the card has done the last (`galaxy-slices.ts`: the
  slices' sizes from the costs measured; `galaxy-volume.ts`: `allow`, `sent`, `landed`, `sampleSlice`, `sampleAll`,
  `paintSlice`, `paintAll`, `quickSlice`), so a dial taken while the 3D sharpens answers in about 0.1 s (was 2.7 s
  without a graphics card) and Windows never stops the card. After a card's reset the 3D is made again (`galaxyVolume`,
  `whenCardBack`; a render goes on from its tiles made). Help's computer test has a galaxy part (`galaxy-card-test.ts`,
  `cardTest`), whose costs are kept for the card. Browser test `GALAXY_STUDIO_ONLY=slices`.
- **The galaxy line joined with the interface line, 17 December** (D492): `claude/new-features` (the flat, city and
  star maps, the globe, views and links, the interface review) merged into `claude/epic-hawking-sii9jx`; the galaxy
  line's entries renumbered D487 to D491. The Galaxy Studio is paused after step 2a until the interface overhaul is
  done; then its screens are made to match.
- **The Galaxy Studio, step 2a, 16 December** (D491): its picture follows a dial or the view as it moves: without a
  graphics card the quick picture (the galaxy's face-on maps, its layers summed through their height behind the dust,
  the middle along each ray: within 1.4 levels in 255 of the 3D from four views), on a card the 3D at low detail; a new
  shape from small draft maps; then the 3D, after one cross-fade. Brightness and glow no longer start a 3D view again
  (the map's Look… too). The studio's star systems say when the map has others until applied.
- **Keys go to the open window (step 1.3, D497)**: `src/ui/keys.ts` is the app's one routing. A guard on the document
  gives a key to the innermost thing open and stops it there; with nothing open it goes on to the map's listeners
  (which ask `controlsKey(e)` whether the control in hand uses it). A window asks for keys with `useWindowKeys`,
  `useEscapeCloses` or `useAnswerKeys`; a studio with `useStudioKeys` (Escape: inner things, then the studio, work
  kept). The page's part (`setPageKeys` in `App.tsx`): Escape's steps, the globe's keys, a window's own undo. After a
  click the keyboard is given back (`clicked`, `picked`; a control that must keep it carries `data-keys`, as a shot's
  key does for Delete). `keyWords` writes a Mac's signs. `store.jumpTo(page)` keeps the way back (`goBack`;
  from thing to thing: `src/ui/trail.ts`, D678).
- **One Undo (step 1.4, D498)**: `src/ui/undo.ts` (was `studio-undo.ts`: the list of steps a studio keeps, `UndoScope`,
  `undoWords`) and `src/ui/components/UndoButtons.tsx` (`UndoButtons`, `useUndoScope`). `store.undo()`, `redo()` and
  `undoNow()` serve every button, the Edit menu and the keys: a studio open makes its list the app's Undo; else the
  project's journal. How a map is seen is no step: a flat map's Close-up, Heights and Tilted are view fields
  (`src/world-model/view-fields.ts`; the service carries them across every step, `db.ts` `applyRow`, `commitDone`;
  set with `setFlatView`, ticks in the View button, `flat-views.ts`); a space map's layout and chart are kept on this
  computer (`map-views.ts` `KeptSpaceView`, `store.seenSpace`). Where a step was made: `store.placeOf`, `showPlace`.
  A message may carry one button (`toast(text, kind, action)`; D499). Several commands as one named step:
  `beginGesture()` … `endGesture(false, label)`.
- **The Galaxy Studio, step 1 finished, 16 December** (D490, step 1b): its own undo and redo (each change a step in
  words, a dial dragged one step; since D498 the shared list of `undo.ts`, the app's Undo while it is open); while either studio is open no key reaches the map behind (Ctrl+Z in the Planet
  Studio had removed a map; Delete removed chosen countries); Escape closes the innermost thing, never the studio (since D497: then the studio, work kept);
  both studios keep their work as a draft on ×, go on where they left off, and leave a note on the map (Apply now ·
  Back to the studio); Use and Apply, one step each, never below a kept map's highest held star system, saying why.
- **The Galaxy Studio begun, 16 December** (D489, step 1a): today's galaxies fingerprinted (8 in Node, 9 pictures by
  the graphics card) and their code moved unchanged to `src/space/legacy/` with frozen random numbers and names; all
  identical after. The studio's layout: full screen at the user's size, today's six settings in Shape, Arms and Map,
  the galaxy in three dimensions in the middle with five views and a whole screen, what it is on the right; "Beta ?"
  on the Custom galaxy card; opened by Design a galaxy… (the six fields stay under Make one now), Edit the galaxy…
  on a custom galaxy map and in its properties. Use, Apply, its undo and work kept on closing: step 1b.
- **The Galaxy Studio planned, 16 December** (D488): a full-screen studio like the Planet Studio, where a galaxy
  of one's own is designed in seven steps (Start, Shape, Arms, Stars and dust, Extras, Photograph, Map): 30
  starting points, Surprise me and variations, dials that show where real galaxies lie and go past them, extras as
  cards, cameras, posters of any size. Not built: 17 steps in about 42 sessions, the look judged beside Hubble's
  first. The plan, its review, mock-ups and a road map: `docs/research/galaxy-studio/`.
- **The galaxy seen from the side, 16 December** (D487): edge on and nearly so, the galaxy was a slab with straight
  edges; now a disc tapering to its ends round its bulge, with a dark lane along it. The rays no longer stop short
  above the disc; the faint halo is a fiftieth of the disc's light (was over a third) and, with the bulge and thick
  disc, fades out instead of being cut off; the discs are as thick as the Milky Way's (twice as before); the dust
  reaches as far out as the young stars, which no longer shine along the middle as a bright line. From above as
  before, the outer arms a little dustier.
- **The galaxy close in, 10 December** (D435): close in, a finer map of the part of the disc in view is painted
  besides the whole galaxy's (in the working view while it rests, for each tile of a render), with detail only it
  holds (dark clouds in the dust, knots in the glowing gas); most of the young stars, gas and dust lie in a thin sheet
  met where each ray crosses the plane, so a view at a slant is as sharp as one from above (no streaks); single stars
  too faint for the points come in class by class as the view closes in, the glow giving up their light. From afar
  the galaxy looks as before. A fault of D434 mended: on a card too slow for the view (frames seconds apart, as
  without a graphics card) the working view now takes fewer pixels, as it was meant to, so the map still answers.
- **Galaxies in three dimensions, rendered as photographs, 10 December** (D434): the galaxy is now a volume of light
  and dust drawn by the graphics card (WebGL2): old and young stars, glowing gas, dust that dims and reddens, the
  bulge and bar, single stars; a sample more each frame while the view rests. **Render…** works one view at full
  detail (size and quality chosen) until it looks like a photograph, keeps it with the project, and the map becomes
  that picture, flat, dragged, zoomed and turned; **3D view** and **The render** switch between them. The map drawn
  over it is an atlas of the galaxy: rings, lines of longitude from the Sun, places by their kinds' symbols, the arms'
  names along them; **Look…** opens the galaxy's own look (its light and dust as photographed, the map's lines,
  symbols, names, realms). Exports draw the render or the galaxy in three dimensions; without the card, the painted
  picture of D193.
- **Galaxies as painted pictures, 21 November** (D193): the Milky Way and galaxies of one's own painted by the program
  (bar, arms, dust lanes, pink star-forming clouds, single stars) instead of a haze of points; a quick draft while
  working, "Bake the galaxy" for full detail kept as one picture on this computer; exports always baked; drawn by the
  graphics card as one plane (in pieces without it), about twice as fast to move as before even with no card.
- **The solar system side by side as chosen, 21 November** (D192): sizes true, compressed, equal or as before; spacing
  even, true or compressed; all, no or chosen moons ("Sizes and moons…" over the row).
- **The planets as photographed, 21 November** (D191): a Photographic look for solar system maps, the Sun, planets
  and Moon wrapped in Solar System Scope's pictures (CC BY 4.0, credited), lit from the Sun, Saturn in its rings.
- **A still events box and even pacing, 21 November** (D190): "Keep its size and place" holds the events box still
  however many events it lists; new shots pace history evenly (the camera still eases).
- **Several countries chosen on the map, 21 November** (D189): Ctrl+click adds or removes one, Shift+drag a box
  round them, Ctrl+Shift+drag over them.
- **Today's cities fixed, 21 November** (D188): cities of the same name (two Portlands) no longer moved onto each
  other when added again, nor a city of one's own taken for today's; "What is shown" offers the cities its rules ask for.
- **"Colour countries by closeness" taken out, 21 November** (D187), as asked: dialog, renderer, legend and data.
- **Looks of countries, VI, 21 November** (D186): one light for the map shared by shadows and bevels; countries as
  raised 3D slabs, as tall as a statistic if wanted ("Population of {country}"); shadows and glows of coasts no longer
  cut away with the sea. The last of the six steps (colour grading left out, as asked).
- **Looks of countries, V, 21 November** (D185): effects' settings that change between two dates of history (eased)
  or pulse and flicker on screen, a light sweep, motion blur in exports (4 to 16 pictures a frame), and looks kept
  under names, given to many countries at once and shared between projects in a file.
- **Looks of countries, IV, 21 November** (D184): a style for a shot's events box, text boxes, date and title (panel
  shapes, gradients, frosted glass, grain, shadows, glows, accent bars; text shadows, gradients, spacing, capitals),
  new ways of coming in and going, lines one after another, and five templates.
- **Looks of countries, III, 21 November** (D183): border styles for a layer (between countries, and against
  nobody): dashes, double lines, casings, ticks, hand-drawn, soft, glowing and marching borders; and special borders
  between two named countries, from either one's panel.
- **Looks of countries, II, 21 November** (D182): inner shadows, outer and inner glows, bevels, gradients, patterns
  (stripes, dots, grids, waves…) and textures (paper, parchment, canvas, metal…) in a country's stack of effects.
- **Looks of countries, I, 21 November** (D181): each country (or a whole layer) has a look: an elevation, a fill
  strength and a stack of effects, as a photo editor's layer styles; drop shadows that fall from higher countries
  onto lower ones, strokes inside, on or outside the edge, and blend modes for the layer. The first of six steps.
- **Five large example projects, V: the Galactic Ages, 20 November** (D180): twelve million years on four maps (the
  Earth, the Solar System, the near stars, the Milky Way), 116 events, eleven shots; the galaxy's settlement worked out
  as a race of colony ships along the arms. Building it fixed space shots losing their camera's point, crowded star
  names and a squared galaxy glow, made giving thousands of stars and adding today's countries to an empty map fast
  (forty seconds to four), and added quintillions to statistics.
- **Five large example projects, IV: Orrun, a world of one's own, 20 November** (D179): a generated planet cut into
  provinces of its own, its own calendar of three ages, 122 events, a branch where the decisive battle is lost, nine
  shots. Building it added provinces for generated planets (borders shared point for point), names that stand on a
  planet's land, a blank map that becomes a planet, fantasy icons, and fixed the example kit's recording into a branch.
- **Five large example projects, III: the End of Empires, 1945 to 1999, 20 November** (D178): the whole world in
  half a century, 244 events, ten shots: every colony to independence with the names countries had then, the wars
  that moved borders, leaders on their journeys. Building it improved how names are placed: an empire is named on its
  piece in view (the British Empire over India), names keep clear of a shot's texts and stay inside the frame, and
  fixed titles are no longer spaced out like a changing date.
- **Five large example projects, II: the Mongol Empire, 1206 to 1405, 20 November** (D177): a continent conquered and
  divided, 117 events, nine shots. Building it found and fixed two faults in how land is given from outlines: land
  carved out of a country by provinces running onto its frontier lost the country's history, and where two
  datasets' outlines run along each other a province could take land far beyond its outline.
- **Five large example projects, I: the Fall of Constantinople, 1453, 20 November** (D176): a medieval city close
  up, 136 events (every day of the siege's cannon fire, the fall hour by hour), ten shots, in the Julian calendar;
  under Examples in the Projects dialog. Building it fixed and added: coasts drawn by the finer heights close in
  (the Golden Horn as water), finer heights and photographs loading after choosing a shot, shapes and missiles
  appearing over spans of their own, trails that can start with the shot, names that keep clear of each other, of the water and
  of other territories, an events box that hides while empty, five-digit years grouped.
- **Two ready-made maps, 20 November** (D175): "New map" makes the Middle East today or Armenia and its neighbours
  as photographed from space at the finest detail, with today's borders, the built-up areas of cities, today's
  cities and capitals (Armenia's provinces too) and a 4K shot of each, ready to export.
- **Countries coloured by closeness, 20 November** (D174): taken out again on 21 November (D187).
- **Today's cities and capitals, 20 November** (D173): 7,289 places from Natural Earth, added under Cities
  ("Add today's cities…") or with today's countries; "What is shown" chooses which a map shows, by share of the
  country's people, size, capitals and economic centres, or only the cities ticked.
- **Steadier dates and keyboard stepping, 20 November** (D172): the date at the top no longer jumps while history
  plays; the calendar's arrows fit inside it; left and right arrows step the date viewed by a day (Ctrl: a week,
  Ctrl+Shift: a month, Ctrl+Shift+Alt: a year).
- **A project from an outline: the "Greater Armenia" example, 20 November** (D171): a future history from the user's
  outline, 2039 to 2178, built by a script through the app's own commands into a finished project (82 events, the
  Week War province by province, salvos of missiles, the exchange, the aftermath, nine shots); in the Projects
  dialog under Examples, "Build and open". For it the software gained statistics that count in shots' texts
  ("{GDP}", "Statistics…" in a map's options), a missile look for lines with salvos flown along great circles, and
  regions given only from the owners named (no slivers at coasts and borders).
- **Stage 15.8, the sea's level through a history, 20 November** (D170): a history now begins from plates already
  moving as they will (they run 200 Myr first; before, its first 200 Myr's seas stood 300 to 750 m below the
  present's while made-up plates settled); plates fuse as well as split (small ones captured by a neighbour for good
  beyond twice the planet's plates; twelve became up to fifty before); collisions keep their crust (orogens widen; 2.5
  km³ a year was thrown away and continents thinned); old sea floor founders at every reconsideration. Over five
  Earth-like planets the sea's level spans 290 to 425 m (650 to 850; the Earth's about 370); the deep sea's peak at 4
  to 4.5 km (3 to 3.5; the Earth's 4 to 5). A history at preview 6.9 s (4.8), at the standard level 31 s (25).
- **Stage 15.7, the quick generator's drawing tools, 20 November** (D169): with the Terrain tool, an outline drawn
  becomes land (rising inland, a shelf round it) or sea (deepening, low shores round it), its coast ragged at the
  brush's size; a river drawn from its source falls all the way to its mouth, cut into the land so the map's water
  follows it, and is shown as a river; biomes painted over the satellite look of generated and simulated planets.
  Each a stroke like the others: in the base world or from a date, undone one at a time, in exports too. A generated
  planet's land can also take its colours from the simulated planets' climate, water and biome models, worked out on
  its own heights.
- **Stage 15.6, climate changes quicker and the climate settled, 20 November** (D168): the energy balance starts from
  the year's balance worked out directly and extrapolates its slow settling, so it ends within 0.2 K of sixty years in
  3 to 7 years whatever the change (it stopped by luck after 4 years on the Earth-like planet, 1 to 3 K off, and ran
  15 to 40 years after most changes); the rain's months are shared among the workers. A change of the air: 0.5 s for
  its climate at the preview level once the workers are warm (1.05 to 1.4 s before); the real Earth's stations as
  before (3.4 K), the simulated Earth-like planet's tropics 1.6 K warmer (nearer the Earth's).
- **Stage 15.5, earlier moments in their own colours, 20 November** (D167): a simulated planet's earlier moments
  show their own biomes on its map (in the satellite look, blended between its pictures, in exports too) and in the
  Planet Studio's biome, temperature, rain and seen-from-space layers: each picture's climate is worked out from the
  climate the history had then, when it is first wanted (0.2 to 0.5 s a picture in a worker); a picture of today
  matches the full climate, water and life stages on 80 to 86 % of the land (no lakes or wetlands at earlier moments).
- **Stage 15.4, the deep sea floor, mountains and lakes, 20 November** (D166): old sea floor founders as on the
  Earth (its mean age 47 to 67 Myr; 118 before), so the deep sea is no longer too deep and more subduction raises more
  ranges (0.35 to 1 % of the surface above 2 km at preview; about 1 % of rock on the Earth); straits narrower than a
  cell join deep basins to the sea (the Black and Red Seas); hollows' outlets are cut as rivers cut them, so river
  basins no longer become huge lakes (the real Earth's fresh lakes 51,800 km³; 294,700 before; 91,000 measured).
- **Stage 15.3, the climate's accuracy, 19 November** (D165): the energy balance carries the sea's heat (and none
  across the Southern Ocean's channel), the winds carry the air's heat along the parallels, each cell's land has its
  own temperature, ice sheets keep their snow, the sea is cloudier than the land; rain recalibrated (evaporation by the
  air's dryness, storms' and the tropics' rates apart, the rain belt drawn by moist coasts and high ground). On the
  real Earth's heights: stations within 3.4 K (5.4 before), Antarctica's plateau as cold as measured, the land's rain
  at 30-55° N 540 mm (275; measured about 550), dry climates 30 % of the land (42; measured 30), runoff as measured.
- **Stage 15.2, edits' consequences in numbers and values set by hand, 19 November** (D164): each waiting edit
  shows estimates from the engine's own rules (a crater's size under the planet's gravity, a hotspot's chain from
  its plate's speed, the land a higher sea floods); after the re-run, what each edit made is measured against the
  history before it; edits are made on the crust clicked, followed back with its plate to when they begin; the
  star's light and temperature, the year and the mass can be set by hand beside the values the physics gives.
- **Stage 15.1, edits gathered and re-run together, 19 November** (D163): in the Planet Studio's Edit step any
  number of edits wait in a list with what follows from each, until one "Re-run the history" works them all out; the
  history goes on from its checkpoint before the earliest edit (an edit 30 Ma in 0.4 s instead of 3.8 s at preview),
  arriving at exactly what a run from the beginning makes.
- **Stage 14.11, validation and performance, 19 November** (D162): the Earth-like validation report
  (`docs/PLANET_VALIDATION.md`), benchmarks of every stage with the plan's budgets, the climate a third faster, and the
  model card below. Stage 14, the planetary evolution engine, is complete.
- **Stage 14.10, Planet Studio II and editing, 19 November** (D161): click a place to learn why it is as it is;
  edits placed as geological events with what follows; the history keeps its climate so air and orbit changes update
  today at once; the edited crust shown apart; before and after side by side.
- **Stage 14.9, biomes, 19 November** (D160): Köppen-Geiger climates and biomes from the simulated climate and
  water, the planet's own biomes, plants coloured after the star's light; simulated maps' satellite look.
- **Stage 14.8, water and ice, 19 November** (D159): runoff, lakes filling to their balance (closed salt lakes where
  evaporation takes all), rivers, floodplains, wetlands and deltas; ice sheets grown in the climate; the sea's level
  in every picture of a history from the ocean's conserved water, with past climates every 50 Myr setting erosion's
  rain and the ice on land; the climate revisited (warm dry continents, plateaus, the subtropical highs' moist flanks,
  monsoon winds, storms carrying vapour poleward).
- **Stage 14.7, the climate II, 19 November** (D158): winds from each planet's own circulation cells, monsoons,
  rain carried by the winds and raised by mountains (rain shadows), the sea's warm and cold currents; on the real
  Earth the deserts, rainforests, monsoon and rain shadows come out where they are.
- **Stage 14.6, the climate I, 19 November** (D157): a seasonal energy-balance model gives every simulated planet
  its temperatures through the year (any orbit, tilt, tidal locking, air and water), calibrated on the real Earth
  (288.9 K, warm tropics, cold poles, wide continental seasons), shown in the Planet Studio.
- **Stage 14.5, the Planet Studio, 19 November** (D156): New map › "A simulated planet" opens a workspace over the
  window: presets, plain sliders step by step (star and orbit, planet, interior and plates, air and water, history
  and its events), what follows from them worked out and explained as they move (with the orbit over the habitable
  zone), the history simulated in workers and explored layer by layer through time; "Use this planet" makes a map
  whose land and sea follow the simulated history on its timeline. Session 1 of the planetary engine is complete.
- **Stage 14.4, landscape evolution, 19 November** (D155): rivers cut into rising land (the stream-power law,
  solved implicitly), hillslopes creep, sediment fills basins, settles on plains and builds deltas and shelves,
  every cubic kilometre accounted for; the crust rebounds as it is worn down. Coupled into the history every 5
  million years: mountains and the valleys in them grow together and wear down slowly.
- **Stage 14.3, continents over time, 19 November** (D154): continents collide and weld along sutures, keeping
  their crust's volume as mountains; continents rift, thin and open new oceans; plates split and new subduction
  zones start, so the sea floor is renewed as on Earth; plumes leave chains of islands (and, on a stagnant lid,
  shields as tall as gravity allows); timeline events gather and break up supercontinents, open rifts, lay flood
  basalts, strike impact basins; any moment of a history is rebuilt exactly from the checkpoint before it.
- **Stage 14.2, plate tectonics, 19 November** (D153): plates carrying their crust in their own frames; ridges
  where plates part (sea floor ageing and deepening away from them), trenches where ocean goes down, arcs above
  the slabs growing continents, collisions thickening crust up to what gravity allows; heights by isostasy; plate
  motions from slab pull and ridge push. A 500-million-year history of an Earth-like planet runs in 1.7 s at the
  preview level, with Earth-like depths and heights; pictures of heights, plates and crust through it.
- **Stage 14.1, the planetary engine's foundations, 19 November** (D152): `src/planet/`, the engine's own layer,
  running in workers, in the interface and in Node. A planet's definition with eleven presets and what follows
  from it (gravity, year, days, sunlight, temperature with a calibrated greenhouse, habitable zone, tidal locking,
  circulation cells, interior heat and regime: Earth, Mars and Venus come out right from their settings); the
  nested icosahedral mesh with its operators, transfer between levels and pictures; sunlight over the year at every
  cell; stages keyed by what they read, cached, run in parts in a pool of workers (the same bytes from any number);
  the MMS1 file format. Nothing new is visible yet: the Planet Studio comes with 14.5.
- **Stage 14 planned, 19 November**: a planetary evolution engine (simulated planets: plates, crust, erosion,
  climate, oceans, water, ice and biomes over geological time, in a Planet Studio). The assessment of what exists
  and the plan, with its models, architecture, interface, performance, validation and stages, are in
  `docs/PLANETARY_ENGINE_PLAN.md`.
- **Stage 13, refinements, 19 November** (D151): History Health › Upkeep tidies a map's unused borders (those no
  change tells apart, left by deleted or drawn-over changes), history unchanged; a shot can have a sound track to
  time it to, heard while it plays (its clock moving the frames), its waveform under the frames, copied beside
  every export. The GPU projection method was not built (measured: not where the time goes); the reference
  renderer is the one the render tests compare with.
- **Stage 13, branches, 19 November**: alternative timelines (D150). A branch splits from the main timeline (or
  another branch) at the date viewed: everything before it is shared, live, and it has its own events after it.
  Switched from the title bar; everything listed follows the timeline viewed; Compare can set another timeline
  beside the one viewed, side by side or across a line; a shot shows the timeline chosen in its settings.
- **Stage 13, calendars, 19 November**: each map can count its time in a calendar of its own (D149): its months
  and leap years, the day its year 1 began, the hours in its day, its week and its eras, started from the Julian,
  the French Republican, a thirteen-month calendar or an invented world's, and changed in every part. On that map
  every date is written, typed, stepped and chosen in it: the timeline, the date fields and their calendar, the
  panels, and the date, events box and SVG frames of its shots. Nothing stored changes; one step undoes it.
- **Stage 12, smart brushes, 19 November**: the geography-aware brush and the strategic brush of the approved plan
  (D148). With "Adjust the lines I draw" on, a line drawn with the brush, the border pen, the Split tool or the
  features tool is shown adjusted beside the stroke: pulled to rivers, coasts and lakes, ridges and valleys, the
  map's borders, today's borders and the lines on its layers, as strongly as each weight says, through any points
  pinned; the strategic brush keeps rivers on your side, follows crests, and pulls towns, your points and mountain
  passes onto your side. Weights move the line live; "Use this line" goes on as the tool always does.
- **Improvement pass, 19 November**: transitions overhauled: fronts travel through the land from the border they
  start at, round bays and across to islands (D136), in looks chosen from a list with a live preview, each part
  adjustable, any event with a look of its own (D137). The satellite look of the Earth is the planet as
  photographed, sharp to the scale of a city: the whole planet bundled, close in downloaded as needed and kept on
  the computer (D138); below the heights' own detail the ground is the smooth surface through the heights, shaded by
  its own slope and nothing else (D194, which withdrew the ground and coasts made up by the graphics card, D141
  and D146). Fronts can mind the land: slower over mountains and water, round a range and up a
  valley (the Overland look, or a slider in any look; D142). The speed readout in Settings also tells the frames
  a second the screen is getting, and the longest wait between two (D143). A fault found by eye and fixed: under
  a long straight border (which bows on the map) a strip of the old owner's colour stayed behind a front (D144);
  and on planets a front's line and glow ran on over the sea (D145). A Windows run then caught a third: a
  dissolve's pace depended on the luck of its pattern, and now it is even (D147).
  Large-scale runs with the new transitions: a frame with a hundred changes under way
  five times faster, only the strip a front has crossed drawn again, two faults of partly drawn frames found and
  fixed (D139, D140); the measurements are under "Performance, 19 November".

- **Stage 9 done** (environment and fields): Conditions, a new kind of layer: radiation, fire, smoke and ash,
  floods, destruction or heat, from sources placed with a click that rise, last and fade by themselves, round or
  carried downwind as plumes, drawn by the graphics card (D102); wildfires, lava and floods spreading over the
  real terrain (D103); disasters placed with one click from templates (D104); heatmaps worked out from points,
  and three thousand strikes drawn at 4K in about half a second (D105).
  **Disasters overhaul planned (D361)**: six steps, from uneven shapes kept to the land and a natural wind, to
  disasters as things of their own, nuclear strikes in stages, radiation, earthquakes and waves; concept pictures in
  `docs/research/disasters/`.
  **Step 1 done (D362)**: each disaster an uneven shape of its own (a button for another); over land and sea, land
  only or sea only (the frame's land sent to the graphics card); wind none, steady or changing (a path that bends);
  plumes no longer cut off by their boxes. Stored with each source, so what was placed before keeps its look.
  **Step 2 done (D363)**: a disaster is one thing: chosen by a click (or as placed), its panel in Properties (size,
  wind, ground, moment, what is shown, its stages in time), dragged by its mark, removed as one; disasters kept
  from before are gathered into things too.
  **Step 3 done (D364)**: a nuclear strike in stages (flash, fireball, shock wave, mushroom cloud and its shadow,
  fires, smoke, ruins, fallout), burst in the air or on the ground (a crater, heavy fallout), sizes from 15 kt to
  50 Mt at a click, or drawn as map rings with a legend.
  **Step 4 done (D365)**: a nuclear accident (released over days; fallout, and contamination in three tongues for
  decades), patchy fallout, danger zones with the warning sign, and radiation in the air drifting over a continent
  (off unless chosen).
  **Step 5 done (D366)**: an earthquake's fault, shaking along it, seismic waves and aftershocks; a tsunami crossing
  the sea when chosen; an impact's shock wave, and the air's wave round the world for great impacts and eruptions.
  **Step 6 done (D367)**: an eruption's drifting cloud and its ash on the ground, a wildfire's burnt land, a flood
  stopping along the lie of the land; 18 famous disasters placed where and when they happened. The overhaul is done.

- **Stage 8 done** (terrain and fictional worlds): Earth's heights and depths ship with the app, the ice of
  Greenland and Antarctica included (D94); maps of the Earth can show terrain, drawn by the graphics card: the land
  coloured by height and the sea by depth, relief shading, the relief of the sea floor and relief over the countries,
  in two palettes, while working and in exports (D95); the sea can stand higher or lower than today's at chosen
  dates, the coasts, the land and territory that ends at the coast following it (D96); new maps can be generated
  planets, from a preset, a seed and a few sliders, with their own coasts (D97); the terrain can be sculpted with
  twelve brushes, in the base world or from a date on (D98); rivers are drawn, Natural Earth's on the Earth and worked
  out from the heights on planets (D99); a satellite look colours the land by its cover, Natural Earth's on the
  Earth and biomes worked out from climate on planets (D100); close in on the Earth, finer heights are downloaded
  as needed and kept on the computer (D101). Stage 8 is done; next, Stage 9.
- **Stages 6 and 7 mostly done**: events can take their own time on screen in presentations, out of sync with the
  clock (D92); an expansion can spread from several starting points at once, for pincers and encirclement (D91);
  each change in an event can have its own length, and recording can chain changes into a moving front (D86).
  Stage 7 (military and movement): a territory layer of occupation or control can be drawn with
  stripes, crossed stripes or dots in each owner's colour, the political map showing through (D88); countries at
  war get a front line with teeth along their shared border while the war lasts (D89); characters can be units of
  a country, in its colour, with a trail or an arrow of advance (D90); an area can be contested between two
  countries, striped in both colours (D93).
- **Fifth feedback round done** (REQUIREMENTS.md, "The user's fifth feedback round"; D80–D87). Done: the brush
  gives land to the country selected; an event's end starts at its start, and dates are chosen on a calendar or
  stepped with the arrow keys (D80); border points only where borders are (D81); flags fit every country, with pieces
  far apart given their own copy and a choice of rule for one's own countries, and today's territories (Greenland
  among them) can be added (D82); territory reaches the detailed coastline (D83); **Show…** in the top bar chooses
  what the map shows while working and in exports, and the smallest lake shown (D84); characters can be shown by
  one of 46 icons (ships, aircraft, land forces, military signs, people and places) or a picture of one's own,
  facing the way they travel (D85); each change in an event can take its own time, and while recording each change
  happens at once, spreads until the next one recorded, until the event ends, or over a set time (D86); countries
  and groups can be locked so their land and borders stay as they are (D87).
- **Animated areas, lines and points** (Stage 6, D79): in an event with a length, a line draws itself (its arrowhead
  travelling), an area grows from its middle, a shape fades in; a new shape fades the old one out.
- **Stage 2 (parcel map and territory editing) done**: the **Regions** tool (D78) picks today's states and provinces
  (4,596, Natural Earth admin-1) or today's countries on the map, by clicks or a box, and gives them to an existing or
  new country, from the date viewed, as a correction or in an event.
- **Stage 3 (time and events) done**: dated border-point moves (D77): a border point dragged can be moved from the
  date viewed on (the sliver between changes hands then) instead of for all time.
- **Split and merge** (Stage 2, D76): the **Split** tool draws a line across a country and gives the part clicked to a
  new or existing country; "Merge into one…" on the menu of chosen countries joins their land into one of them or a
  new country. Both from the date viewed, as a correction, or in an event; one undo step.
- **Event types** (Stage 3, D75): "Event types…" makes, copies, renames, recolours and deletes types; a type gives
  its events a colour on the timeline and in the lists, a usual way for their territory to spread and a usual length.
- **Comparing two dates** (Stage 3, D74): "Compare" in the date bar shows another date to the right of a line
  across the map, dragged sideways; it starts as the day before the last change, "⇄" swaps the dates.

- **Stage 4 (layers, entities and lore) done** (D71–D73). Areas, lines and points (D71): "+ Layer" makes a layer of
  territory, areas, lines or points; the **Areas, lines & points** tool draws claims and zones, front lines (with
  teeth), roads and arrows, battles and other sites, freehand or click by click; each exists from a date (or always,
  or with an event), can take a new shape from a later date and can end; they overlap freely and never change who
  holds the land; they have their own look, list, panel and export pass. **Relationships** (D72): at war, allied,
  part of, vassal of, member of, leads, successor of, travels with; each holds over periods begun and ended at dates
  or by events, shown from either side in the panel of every country, character and city. **Search** in the top bar
  (Ctrl+F): names, former names, notes; a result is chosen and the date and view brought to it. **Export data**:
  the map at a date as GeoJSON (for QGIS and the like) and events, countries, relationships and features as CSV.
  **Pictures** kept with the notes of anything. Project file format 6.

- **Second optimisation stage done** (the user's request to keep optimising the whole workflow and to stress test it
  for massive projects on a slower computer; D55–D70; REQUIREMENTS.md, "The user's second optimisation request").
  Against the build before it, on the same benchmark projects: moving the map 14–34 ms a frame to 5–9 ms (18 ms
  where a thousand names are on screen; 170–240 ms to 5–11 ms in Equal Earth); zooming about half; a brush stroke 72–85 ms to 29–37 ms (188 to 120 ms on
  the 24,500-parcel map); dragging the timeline a year a frame 33 to 13 ms on the heavy project; exported frames of
  the heavy project in half the time (1080p 264 to 127 ms, 4K 545 to 269 ms); opening 2.9–5.9 s to 1.9–3.5 s;
  memory level in long sessions. On a computer made four times slower, a session of 150 random steps on the heavy
  project takes 62 s instead of 113 s: a stroke 344 to 159 ms, moving the map 148 to 56 ms a frame, dragging the
  timeline 150 to 77 ms a frame. How: history, snapshots, borders and names are brought up to date from what was
  there before instead of worked out again (D55, D56, D60); kept pictures have room around the frame, hold the
  repeating map and are shown as one picture while zooming (D62, D63, D70); a picture changes from one frame to the
  next only where land changed hands or a change is under way, in the working view and in exports alike (D58, D68);
  the browser's hidden costs with canvases and paths are avoided (D61, D64); the database writes the snapshot when a
  project opens (D66); Equal Earth and Natural Earth keep their middle meridian while the map is moved (D67). A
  verify mode and a random stress run check all of it (D57). **Six defects found and fixed on the way**: borders
  between countries could vanish after drawing inside a country (D56); moving east or west with the planet's ends
  in view showed a wrong picture (D62); the sharp redraw could fall in the middle of a slow movement and draw
  everything twice (D65); problems in History Health could be listed in a different order after an edit than after
  reopening (D55); memory grew in long sessions on large maps (D59); the estimated size of a 4K export was half too
  high and that of a preview less than half of the truth (D69). Three failures of the Windows run were the tests'
  own (a window's size, a limit missed by a hair, a screenshot the browser could not give at once).

- **Optimisation stage done** (the user's request to optimise everything before adding more detail; D48–D54, and the
  table in REQUIREMENTS.md, "The user's optimisation request"). On the map of today's 242 countries with detailed
  coasts: a frame that changes nothing went from 249 ms to 11 ms, moving the map from 325–3,100 ms to about 20 ms,
  scrubbing time from 224 ms to 8 ms, a brush stroke from 0.7 s to about 40 ms, an exported 1080p frame from 730 ms
  to about 90 ms. How: faces rebuilt only around an edit; history states shared between changes; shapes projected once onto
  "sheets" and drawn by one transform; shapes cut into blocks so only the part being drawn is walked; the picture
  carried along while the view moves; after an edit only the changed area drawn again; panels that follow the view
  only when it pauses; frames encoded by the browser and unchanged frames copied. A **Settings** button (top right) holds the working view's speed options; exports
  never depend on them (D48–D54). Four defects found on the way are fixed: a quick drag of a city or border point could be
  ignored (it counted mouse movements, not distance); a video fill could miss its first exported frame; the map was
  drawn a frame late; a change made in the instant an undo was arriving could spoil the map in memory.

- **Fourth round done** (D45–D47): the events box shows an event again at each of its dated changes; Ctrl+Z/Ctrl+Y with
  the border pen touch the draft only; city and character markers and names scale with the zoom (sizes adjustable);
  names over time for countries, cities and characters. Commercial sale was considered and dropped by the user.

- **Third feedback round done** (REQUIREMENTS.md, "The user's third feedback round"; D41–D44): deleted countries no
  longer leave grey land and borders; "+ Layer" works in the desktop app; Ctrl/Shift to choose several, right-click
  menus, groups of countries that fold away, many events or countries deleted at once (one undo); cities listed under
  their country; labels and city names move apart or the less important is hidden; a border eraser; flat maps (a city,
  a region) at no performance cost. Project file format 4.
- **Also done since the second round:** firm-snapping defects in the kernel fixed (D39); cities (D40); characters'
  routes in shots.

- **The user's second feedback round is done** (fourth session, 17 November; every item with its evidence is in
  REQUIREMENTS.md, "The user's second feedback round"; decisions D31–D38): labels placed where each country has room,
  every large country labelled (one label per country, long names on two or three lines); today's countries can be
  added into a country of your own; **characters** are points that travel between dated places (their own tool, panel and
  export layer); **"Correct this period"** applies from the date drawn without an event; **"Changes over time"** shows a
  country's gains and losses in a day, month, year or several years; shots have a **still camera** with "Reset camera";
  the **advancing front** grows out of the existing border (the old one is now "Expansion"; the wipe is gone); texts and
  the events box are **dragged** on the preview; a graphic can **be** the events box; export chooses only **"All"** at
  first and shows an **estimated size**. Maps of cities are dropped (D38).
- **Checks run in their own checkout.** `checkwt` style: each commit is checked in a separate git worktree, so editing
  can carry on while the interface tests run (a test script edited mid-run once made a check meaningless).

- **The user's first feedback round is done** (third session, 16 November; every item with its evidence is in
  REQUIREMENTS.md, "The user's first feedback round"): zoom-proof brush strokes; 1:10m coasts; "maps", not "worlds";
  today's 242 countries added in one step; label styles for all countries and per country; picture, flag and video
  fills; outlines that cross themselves painted as drawn; the border pen with drafts kept across sessions; the
  'left_face' crash fixed; correction preselected and Enter to apply; right-click deselects; several border changes
  in one event; a current-events box for shots; shot transitions (as recorded, every change, or none; style, timing,
  easing, front line); the shot panel in groups with a chosen export folder, 'Export' and 'All'.
- **Engine redesign (approved by the user) done in three steps** (D26): strokes on the 24,500-parcel benchmark map
  went from 1.75 s to about 0.4 s. Two kernel defects were found along the way and fixed: nearly overlapping borders
  (real data) could recurse without end, and with firm snapping two separated regions could carry one face label
  (now guarded; the face assembly itself should still be examined, see Known bugs).

- **Earth basemap done (second session, 16 November).** Natural Earth land, lakes and coastlines are drawn under the
  territories, with present-day borders as an optional drawing guide; a "Data sources and credits" dialog; exports carry
  the credit lines. Package installs and downloads now work in development sessions, and the code is on GitHub
  (`naregdemirjian/MapMaker`), so D1–D4 can now be reversed.
- **Testing and refinement stage done.** 84 automated tests and two interface tests (24 steps in Chrome) pass. The stage
  found and fixed 11 defects, including two that could damage history or geometry (an outline enclosing no area could
  repaint the whole world; territory commands accepted a layer from another world) and one that made separate export
  passes disagree with the full picture.
- **Performance.** Project files are about 30 times smaller and saves 30 times faster than in 0.1.0; recompiling history
  after an edit is 16 times faster. On very large maps (tens of thousands of parcels) drawing and rendering are still
  slow: see "Performance" below.
- **Roadmap position.** Stages 1 and 3 mostly done; 0 and 2 partly done; parts of 4, 5 and 6 built early. Stages 7–13
  (military, terrain, environment, heatmaps, space maps…) not started. `REQUIREMENTS.md` classifies every requirement.
- **Desktop app and Windows installer (D2 reversed).** Electron shell hosting the same service; NSIS installer built
  and every test run on Windows by GitHub Actions ("Windows build and tests"). The first Windows run found one real
  Windows bug (a damaged file left open, blocking recovery), now fixed; since then everything passes on Windows.
- **Event groups (D8).** Groups made on the timeline; an event can be in several; the timeline and events list show
  the chosen groups. First project-file upgrade (format 1 to 2), with a backup before upgrading.
- **Coastline clipping done.** Territory painted loosely over the sea ends at the coast (per-layer switch), lakes stay
  water, labels stay on land.
- **Biggest open issues.** (1) D1 (Canvas renderer instead of deck.gl) still to reverse; D2 and D4 are reversed.
  (2) Space maps are still to build (D38). The firm-snapping defects are fixed (D39).

## Star maps with borders (the star-maps overhaul, D452 to D481; folded into the joined line by D482)

Made on the branch `claude/youthful-lovelace-81yw8i` from 13 to 14 December 2026, then folded into the joined line
(D482). A star map with borders (a flat map in light-years: `kind` plane, unit `ly`) has a screen of its own
(`src/ui/star/`, its style sheet `src/ui/star/star.css` kept inside that screen) and is drawn by its own renderer
(`src/render-engine/star-map-renderer.ts`); the studios and their map view are for every other map. It sits in the
gallery under Star map, beside the three-dimensional star maps of D110 to D118, which are unchanged.

- **Star maps overhaul: all eight stages built (stage 8 on 14 December).** The plan is `docs/STAR_MAPS_PLAN.md` (the same text as the user's document at
  https://claude.ai/artifact/LZn4wEEEXzyGDT4E2sbQZD); the user answered its seven questions and approved the build
  order, and the answers are recorded at the end of the plan. What stage 8 (more stars) delivered:
  - **The real stars to 100 light-years, round any star (D479).** A second catalogue file of the 4,049 HYG stars
    within 100 light-years of the Sun (the 978 within 50 are exactly the earlier ones). A new real map asks for its
    centre (any named star) and reach (5 to 100). Each star map now has a frame (where its centre is in real space and
    which way it faces), so the real stars added later land in place on a re-centred or turned map and the compass
    follows the turn.
  - **Star lists (D480).** "Import a star list…" reads CSV, Excel .xlsx or pasted cells; a preview table shows what
    each column was taken to hold, and any guess can be changed. Positions on the map, galactic, by right ascension
    and declination with distance or parallax, or by galactic angles; types, brightness, rank, visibility, groups,
    notes and systems. Rows that cannot be read are listed. A new map can start from a spreadsheet. "Save the star
    list" writes the map's stars as CSV that reads back unchanged.
  - **Re-centring and turning (D481).** "Centre and direction…" (also on a star's right-click menu and in Ctrl+K)
    puts any star at the centre and lays the map flat along the galaxy, flat through selected stars, or turns and
    tips it freely, with a preview from above and edge-on. Distances never change; routes, places, regions, borders,
    drawn areas, war fronts and shot cameras move with the stars; stars beyond the edge grow the map or are deleted;
    one step of Undo.
  What stage 7 (shots and export) delivered:
  - **Shots that move (D476).** Any number of camera and history keys; each moves on by Glide (one smooth curve
    through all its keys that never overshoots), Ease in/out, Even or Hold; holds, speed in words, quick moves
    (push in, pull out, turn, lay back, stand up). Changing a shot's length keeps everything at its place in it.
    Shots made earlier play exactly as before.
  - **Cues and a look for one shot (D477).** Focus (a spotlight on powers and stars: the rest fades and loses its
    colour), routes that draw themselves on, names that arrive, callouts with a leader line; Focus and Callout tools
    on the preview; a cue track on the timeline. Any setting of the look changed for one shot, and switches for
    every kind of element. The map itself is never changed.
  - **Export (D478).** Seventeen layers for a star map (nebula, grid, border glow, stalks, star glow and callouts are
    new) that stack exactly to the beauty pass, focus included; one matte per power for grading a territory; poster
    stills (A3 to A0 at a print resolution, 4K to 16K) drawn in strips and written to disk as they are drawn.
  What stage 6 (depth) delivered:
  - **The tilt view (D473).** A star map can be laid back like a table top, up to 75 degrees, and turned; each star
    stands above or below its place on the map at its real height, on a stalk. No perspective, so distances stay
    true. Territory, grid and regions lie on the table with every style they have in the top view; stars, names,
    routes and places stand upright and are never squashed. Drawn the same on screen and in every export pass.
  - **The map's layer, the slice and the tint (D474).** A layer of space round a chosen height: the stars outside
    it can be dimmed or left out (slab), and the borders can be made to count only the held stars in it (slice),
    with every star still held and ringed. A depth tint draws stars above the map larger and brighter and stars
    below smaller and dimmer. Stalks can be limited to major stars and capitals, capitals, named stars or a group.
    All of it off by default. 182 look settings now (six new, in Depth).
  - **Working with depth (D475).** "Tilt view" and "Side view" buttons beside the zoom buttons, with Tilt and Turn
    sliders; middle-button drag turns and tilts. Selecting, claiming, routes, places and measuring work in the
    tilt view; drawing areas by hand stays in the top view. The side strip under the map shows every star in view
    from the side and is linked to the map both ways. A shot's start and end views carry tilt.
  What stage 5 (routes, places, regions) delivered:
  - **Routes, places and regions in the project (D470).** Routes of any number of stops in six shipped kinds and the
    map's own, travelling stop to stop (arcing with depth), on a free path or by jumps; dates for opening and
    closing; a speed and travel time; a traveller moving between two dates. Networks in one step (within a distance,
    nearest few, shortest web). Places (station, battle, fleet, anomaly, marker with eight symbols, free text that can
    be turned and curved, range rings) at a star or in open space, with dates. Regions (nebula, hazard, rift, zone)
    drawn by hand or wrapped round stars. **Project file format 6**: the old two-star lanes become routes of the kind
    "Lane" on opening, after a backup.
  - **Their look (D471).** Ten style categories (Routes, Places and regions, Legend and titles join), 176 settings; a
    level for each kind of route; a look for one route, place or region. Title block, a legend that builds itself,
    scale bar, compass to the galactic centre, date stamp; sector names on the grid; the regions, routes, places and
    legend as export passes of their own.
  - **Working with them (D472).** Route (L), Place (P), Text (T) and Region (E) tools; Routes and Places lists; panels
    for a route, a place and a region; "Start a route here" and "Put a place here" from a star; "Join stars…" for
    networks; Ctrl+K finds them.
  What stage 4 (the look) delivered:
  - **One list of settings, four levels (D467).** 102 settings in eight categories (Background, Grid and guides,
    Stars, Star names, Territory, Lanes, Depth, Motion), each settable for the whole map, for a kind of star (major,
    capital), for a group, for one star, or for one power. Every control shows where its value comes from and hands
    it back with a click; every change is one undo step. Copy and paste of a look between stars and between powers.
  - **Themes (D468).** Ten shipped themes (Deep Field, Atlas, Holo Table, Old Chart, Command Display, Blueprint, Night
    Sky, Ember, Plain White, Bare) chosen from a gallery drawn from the user's own map; themes of one's own, theme
    files, a theme for one shot; six palettes for the powers and a warning when two colours look alike.
  - **Drawing (D469).** Backgrounds with clouds, dust, darkened corners, paper grain and scan lines; three kinds of
    grid; star glow, light spikes and eight symbols; territory fills, glows, patterns and six line styles; territory
    names that curve along their territory; five shipped typefaces. Screen and export draw the same.
  - Style mode is rebuilt round this (`src/ui/star/Style.tsx`). The old "Colour" and "Borders" sliders of a star-map
    layer are no longer read.
  What stage 3 (changing borders) delivered:
  - **Tools that write history (D464).** Expansion wave, retreat, war front, cession across a treaty line, break-away,
    merger and change of reach. Each shows its plan on the map and can be played before it is accepted; accepting
    writes one event; every star's date stays editable in that event, and the tool can be run again from it.
  - **Borders that move (D465).** Between two dates the border is on its way: five styles (flow, bloom, front line,
    fade, cut), set for the map and for any event, with a length and a pace. Screen and exports show the same.
  - **Seeing change while working (D466).** Play on the timeline, the ghost of another date, gains and losses, a star
    count graph, and a ribbon of who held the selected star.
  What stage 2 (borders from stars) delivered:
  - **Who holds a star is history (D461).** Each star has a holder, an occupier, a rival claimant and a sphere it lies
    in, each dated like any other change. Stars are given with the Claim tool (a click, a sweep, number keys for the
    power, Alt to release), from the right-click menu, or in a star's panel; either as how things stand (set up or
    correct) or as a change on the map's date, kept on the timeline as "Border changes, <date>".
  - **Borders work themselves out (D462).** Every power's border is generated from the stars it holds, on every date,
    from five numbers (reach, roundness, bridging, strength, tidying) set for the map, for a power or for one star.
    All eight statuses are drawn: held, occupied, disputed, sphere of influence, neutral zone, alliance, sectors,
    known space. Borders are shaped by hand with handles, treaty lines and drawn areas. Nothing about a border's
    shape is stored: it is worked out from the claims and the settings each time.
  - **Territory mode rebuilt round claiming (D463)**: eight tools, lists of powers, neutral zones, alliances, treaty
    lines and handles, sliders that try on the map before they save, and an inspector for whatever is selected.
  - **Project file format 5** with automatic upgrade from 4 (backup first; the undo history is kept).
  What stage 1 (foundations) delivered:
  - **Stars belong to the project (D457).** Each star of a star map is a row the user can rename (the name it came with
    is kept and can be given back), rank (ordinary, major, capital), show, dim or hide, retype, move, lock, annotate
    and delete, one or many at a time, every change one undo step with a plain label. Stars sit in any number of
    user-made groups (a name, a colour, a ring on the map), which replace "featured stars".
  - **Invented stars first, the real ones as a template (D458).** A new star map starts from a generated field (count,
    reach, flat to thick, even to clustered, kinds of star, naming; previewed and re-rolled before it is made), from
    nothing, or from the 978 real stars exactly as catalogued (locked in place until unlocked). Stars are added by hand
    with the Add star tool, or many at once (generated or real) into a map that exists.
  - **The star-map workspace (D459).** Star maps have their own screen: mode tabs Stars, Territory, Style and Shots; a
    tool rail with one-letter keys; searchable, filterable lists; tool options above the map; a hint bar with the last
    change and Undo; inspectors for one star, many stars, a group and the map; Shift+drag box or lasso selection;
    a right-click menu; a Ctrl+K finder. Planet maps keep their earlier screen.
  - **Project file format 4** with automatic upgrade from 3 (backup first; the undo history is closed at the upgrade).
  - **The refused-stroke fault is fixed (D460).**
- **Star maps as they stand.** History, shots and export work on a star map as on a planet, with regions, routes,
  stars, places, star names and the legend as their own export passes; territory comes from held stars (stage 2) and can still be drawn by hand. Depth aids (D456): lanes that arc with depth
  and show the real distance, height stalks (for all stars or one group), and the real neighbours of a star. The overhaul
  was for nearby stars only (D452); the solar system and galaxy maps are the other line's (D113 to D116). The plane reuses the sphere kernel
  through the gnomonic projection (D453). A map reaches 5 to 200 light-years from its centre, and can be re-centred on
  any star and turned (D481).


Code:

| Folder | What it is | Notes |
| --- | --- | --- |
| `src/star-look/` | The look of a star map | `fields.ts`: the one list of every setting (category, label, control, limits, levels). `themes.ts`: the ten shipped themes. `look.ts`: the stored look, the levels and which wins, themes of one's own, theme files, and the settled look the renderer reads. `colour.ts`: colour arithmetic, palettes, the look-alike check. `name-path.ts`: the line a territory's name follows. No drawing and no interface in here. |
| `src/star-borders/` | Borders from held stars | `settings.ts`: the border settings kept with a layer (the five shaping numbers, gaps, handles, treaty lines, alliances) and their limits. `generate.ts`: the generator, a pure function from held stars and settings to the shape of every territory, in light-years. `grid.ts`: the lattice work under it (distance fields, tracing outlines, areas). `plan.ts`: the tools that write history (a recipe and the project make a plan: which star goes to whom on which date; distances straight or along lanes). `motion.ts`: the border at a moment with the change under way (`borderFrame`: the stretch before a change, the eased progress, the blended shape of a Flow). `scene.ts`: the borders of a project at a moment (`borderScene`), kept while nothing changes. |

Tests:

| File | Tests | What they prove |
| --- | --- | --- |
| `test/star-map.test.ts` | 11 | The plane and the kernel's sphere convert exactly and match the gnomonic projection; straight borders are single parcel edges; a map started from the real stars holds them exactly as catalogued (978 stars, known stars at published distances and directions, companions); which stars are shown and the nearest star; a star map as a map space of its own with undo; interstellar territory with history and area; the star-map camera (round trips, zoom about the cursor, exact panning, the whole map fitted to any panel); saving, reopening and undo with stars; lane arcs (flat at equal height, drawn length equal to the real distance); real neighbours; lanes and depth options with undo |
| `test/stars.test.ts` | 8 | Stars added by hand (defaults, kept inside the map, undo); renaming, ranking, dimming, hiding, retyping and notes for one star or many, each one labelled step; moving and locking; groups, and tidy deletion of stars and groups; the generator (same choices and seed give the same field, inside the map, names never repeat); the format 3 to 4 upgrade as a pure function; the data service finding the bundled catalogue; a format 3 file upgraded on opening (backup first, undo history closed, older backups still restore, a missing catalogue refuses and leaves the file untouched) |
| `test/strokes.test.ts` | 5 | Freehand strokes across existing borders are accepted and paint exactly what was drawn (planet and star map, hundreds of random strokes); a new outline along a finely drawn border follows it; a figure of eight is refused and changes nothing; a self-crossing stroke with one tiny loop still paints |
| `test/star-borders.test.ts` | 14 | The border generator on its own: the lattice tools against plain geometry; a lone star's circle of exactly its reach; bridging and roundness; neighbours sharing one border midway between equal stars; strength, and no star ever swallowed; a gap exactly as wide as asked and a named neutral zone; tidying; a treaty line never crossed; handles; drawn areas and keep-clear areas; occupied and disputed ground and sectors; the same input always giving exactly the same shapes, and the coarse pass staying close; spheres, known space and alliance outlines; settings (defaults, limits, damaged values put right) |
| `test/star-claims.test.ts` | 12 | Claims as history (set up, dated changes in an event made for the date, undo, plain labels); who may hold stars and the refusals; occupied, disputed and sphere beside ownership; simultaneous changes flagged and locked powers left alone; every border setting through its command and within limits; a layer's look; handles, treaty lines and alliances with dates; the borders of a project following its claims through time and reworked only when something changes; all eight statuses from a project; saving, reopening and undo; a format 4 file upgraded to 5 after a backup |
| `test/star-changes.test.ts` | 12 | The tools that write history, each on a hand-made map: a wave nearest first at a speed, by a date or along lanes; a retreat; a war front with and without occupation; a cession; a break-away founding a power; a merger; a change of reach. Accepting writes one event and undoes as one step; running a tool again rewrites the same event; one star's date moved inside an event. How a change looks (map default, an event's own, nonsense in a file ignored). The border on its way between two dates: nothing before its stretch, complete on the date, area growing steadily through a flow, the other styles, a plan watched before it is written, a hand-drawn area flowing in, the star count through time. All of it after saving and reopening |
| `test/star-look.test.ts` | 10 | The look on its own: the list of settings is sound (every key once, defaults inside their limits); the ten themes are complete, valid and different, and their typefaces are shipped; a stored look is made whole and bad values dropped; which level wins (theme, map, kind, groups in order, one star; theme, map, one power); what a control shows and where it comes from, and handing a value back; theme files out and in, damaged and newer files refused; the look commands with undo, and looks tidied away when a star, group or power is deleted; choosing, saving, importing, renaming and deleting themes, a theme in use not deleted, a shot's theme; palettes giving distinct colours for many powers and the look-alike warning for full and colour-blind sight; the line a territory's name follows |
| `test/star-routes.test.ts` | 10 | Routes, places and regions: every command with undo and plain labels, limits and refusals; deleting stars tidies routes, places, regions and their looks; networks (within a distance, nearest few, shortest web, pairs already joined skipped, one undo step); kinds of route of the map's own; places of every kind, free text and range rings; regions drawn and wrapped; travel time and the traveller's position; the format 5 to 6 upgrade of lanes; the looks of kinds, routes, places and regions through themes and levels; the new passes, and saving, reopening and undo through the data service |
| `test/star-shots.test.ts` | 8 | Shots: Glide passes through every key, never runs backwards or swings past a key, starts and ends at rest and keeps its speed through a middle key; a hold stands still; camera keys with zoom, turn and tilt, a full turn, the short way across the date line; adding, taking out and holding keys, quick moves, speed in words, a longer shot keeping its timing; cue timing (focus fading in and out, routes drawn on and staying, names, a callout's line before its text); a look for one shot over the map's own and switches; the export layers cover every part of a star map once in drawing order, matte names; still sizes; a still written in strips is the same picture as one written whole, with its print resolution and credits |
| `test/star-depth.test.ts` | 10 | Depth: the tilt view's arithmetic (the map laid back by the cosine of the tilt, a star standing by the sine of it, the same at the far edge as the near one: no perspective); exact round trips, zooming and dragging on a tilted and turned map; tilt for star maps alone, its limits, and a shot moving through it; the layer's defaults, limits, damaged values and undo; which stars the layer shows; a slice for borders (only held stars in the layer claim space, every star still held and counted, undo gives the old borders back exactly); the depth tint; crowded stalks; the six new look settings in every theme; where the side strip puts each star |
| `test/star-list.test.ts` | 10 | Star lists: CSV with commas, semicolons or tabs, quotes, a byte-order mark and blank rows; numbers with a decimal comma and any minus sign; angles in hours or degrees, plain or in parts; a star's class from a letter, spectral type or words; what each column holds guessed from headings or values, each role once; stars read with heights, types, brightness, rank, a "Hidden" column, groups, notes and systems, bad rows listed; right ascension and declination with a distance or parallax landing within 0.002 light-years of the bundled catalogue's Sirius, Proxima, Vega and Altair, through a map's frame too; galactic angles and coordinates; Excel workbooks packed and unpacked; a map saved as CSV and read back into a new map with the same stars, groups and systems; importing into a map (groups by name, growing the map or refusing, one undo step) |
| `test/star-reframe.test.ts` | 8 | More stars: frames (the default places stars as before; into a frame and out again is exact; the compass on a turned map; a stored frame read back, a damaged one ignored); free turns, laying flat and the plane through chosen stars; a reframe moves stars and the frame together so real positions never change, and reframes compose; the 100 light-year catalogue (4,049 stars, the first 978 identical to the 50 light-year file); real maps centred on another star with every distance exact; re-centring and turning a map with routes, places, text, a region, a handle, a treaty line, an area drawn by hand, a war front and a shot with callouts, all moving together and coming back with Undo; growing or trimming at the edge, refusals, tilting; a re-centred real map still matching the catalogue through its new frame |
| `e2e/star-map.e2e.ts` | 20 steps | The star-map workspace in Chrome: an invented field (choices, preview, re-roll); one star (hover card, rename, rank, hide, bring back, undo); many stars (filter, select all, bulk change, group, box selection, Group brush); own stars (add, name, height, move, refusal outside the map, delete, undo); a route that arcs with depth, its look and undo, and measuring; the Ctrl+K finder; routes of many stops and kinds, a traveller between two dates (a later departure carrying the arrival along), a kind of the map's own, a network from the dialog, places, free text, a range ring, regions drawn and wrapped, the title block and legend; the real stars as a template (exact, locked, renamed); Territory mode in three steps: claiming (a click, a sweep, Alt to release, undo, the map's reach and a power's own, a slider, the colour of the ground), shaping (a handle placed, dragged, resized, turned and deleted, a treaty line, a neutral zone, an area drawn by hand) and change (a claim on a date, a conquest, "only unclaimed", occupied and disputed stars, a star's history, a sphere, an alliance, the finder); Style mode in three steps: the categories with their switches in place, a setting changed, tried live, handed back and undone; the theme gallery drawn from this map, a theme chosen, a theme of one's own saved, a theme file added, renamed and deleted; a look for one star, copied to another, for one power, for capitals, and a palette for the powers; a shot exported with star passes (regions, routes, places and legend among them), the fills changing hands between frames, the passes stacking to the full picture and a theme for the shot alone, then the same shot ending in the tilt view (a star drawn at its raised place in the stars pass, the passes still stacking exactly); depth (the Tilt view button, pointing at and selecting a star where it stands, turning and straightening, the refusal to draw areas by hand on a tilted map, the side strip linked to the map both ways, stalks for chosen stars, the tint, the layer leaving stars out, a slice changing the borders and its undo); reopening with claims, settings, the look, the handle, the treaty line, routes, places, regions, the traveller, the title and the map's own kind of route intact and Earth untouched; history written by tools (a wave planned, played and accepted with Enter, its look and one star's date changed, the tool run again on the same event; ghost, gains and losses, star count, play and stop; a war front dragged as an arrow with occupation until the peace; Esc puts a tool down; a break-away looped with Shift+drag founds a power); more stars (a real map centred on Vega with a 30 light-year reach, a star list pasted with its columns guessed, a bad row listed and a star beyond the edge left out, the star list saved and read, the map re-centred on a star from the right-click menu and turned with every distance kept and the compass turned, Undo, and the map laid flat through three selected stars) |

Star maps at their largest (measured 14 December 2026, headless Chrome in the development container, a scratch script
driving the interface): a real map of all 4,049 stars within 100 light-years is made in about 0.9 s; each redraw takes
about 50 ms in the top view and about 75 ms laid back 50° (about 20 and 13 frames a second while the view moves);
re-centring it on Altair with a 30° turn takes about 0.4 s (the preview in the window follows each change in under
50 ms); saving its star list takes about 0.2 s. The overhaul's aim was hundreds of stars, with three to ten in most
scenes, so this is a margin rather than the everyday case.

Known limitations of star maps with borders:

- **Areas on large star maps read slightly low far from the centre.** The area read-out is exact near the centre of
    a star map and up to about 1.5% low at 100 light-years out, 6% at 200 (the plane sits on the kernel's sphere, D453).
    Distances between stars are always exact: they come from the stars' own coordinates. The area of a territory
    generated from held stars is measured on the plane itself and does not have this error.
- **Star maps: what the overhaul does not do.** Real stars beyond 100 light-years from the Sun; older spreadsheet
    files (.xls, Numbers, OpenDocument: save as CSV or .xlsx); importing routes, places or territory. The stops of a route and the points of a region cannot be dragged once made (the panels reorder and
    remove stops); a traveller does not wait at stops; text is not yet dragged with the mouse (its panel moves it).
    Place names keep clear of each other but not of star names or of the distances written on routes.
    Planet maps have not been given the new workspace.
- **Star-map shortcuts wait for the pointer to leave a text box.** One-letter tool keys do nothing while the cursor is
    in a name or number box (so typing a name never changes tool); click the map or press Enter first.
- **Fine points of moving borders (D465).** During a Flow only the outline and fill of each territory slide; the
    things drawn on top of them (occupied and disputed hatching, sector lines, neutral strips, spheres of influence,
    alliance outlines, the edge of known space, neutral zones drawn by hand) switch from old to new at the half-way
    point. A change that only alters a reach has no stars to bloom from or sweep across, so Bloom and Front line show
    it as a Flow. A change on the very first day of an event that takes time shows no lead-in when another change
    comes just before it. On a star map, a hand-drawn area's own "advancing front" or "fade" setting is not used: it
    moves the border with the map's (or its event's) change style instead. While the map's date sits in the stretch
    before a change, the map shows the border on its way, which can surprise when editing: step to the change's date
    (the arrows beside the date) to see it complete.
- **Fine points of the history tools (D464).** A wave "at a speed" measures from the furthest star the power already
    holds nearer than the first star it takes. A war front's arrow takes every star whose place along the arrow lies
    between its tail and its head, however far to the side, unless a width is given. Running a tool again rewrites
    only its own event: later events that changed the same stars are left as they are, and History Health does not
    flag the overlap. The preview on the map shows a plan's stars and borders; the star count graph and the history
    ribbon show only what is written.
- **Fine points of generated borders (D462).** Strength only moves a border where two reaches overlap. A border
    can round the very end of a treaty line: extend the line past the place it should hold. The occupied or disputed
    part of a territory is the ground nearest the occupied or disputed stars, so among many close stars it is small
    and angular. On a window under about 1,350 pixels wide the Claim tool's settings run past the edge of their
    strip (scroll the strip sideways).
- **Fine points of the tilt view (D473–D475).** Territory names and free labels lie on the table with the map, so at
    a steep tilt they are squashed and hard to read (star names and place names stand upright and are not). The
    background's clouds turn with the map but are not laid back. Areas cannot be drawn by hand on a tilted map, and
    new stars and places are put on the map's own plane, whatever is under the pointer. The sliders of the map's
    layer redraw the map when let go, not while they are dragged. The marks of a selected border point and a few
    other editing aids of Territory mode lie on the table. The side strip is for the screen only and is never part
    of an export. On a planet map that is turned, the outline round the selected owner is not turned with it (as
    before this stage).

Found on 13 December and fixed in overhaul stage 1 (D460):

| Defect | Severity | Fix |
| --- | --- | --- |
| A freehand stroke crossing existing borders was sometimes refused with "This outline crosses or folds back on itself" although it did not (about 8% of random overlapping strokes, planets and star maps alike) | Editing | New outlines follow an existing border they run along instead of weaving through its points; knots made by snapping are untied; "inside" is decided by winding numbers; a too-small loop of a self-crossing stroke is skipped instead of refusing the stroke. Hundreds of random strokes are now part of the tests |

Session log of the star maps:

| Date | What | Where |
| --- | --- | --- |
| 13 Dec 2026 | Nearby-stars maps (D452–D455): HYG catalogue conversion, plane maps on the sphere kernel, star drawing, names, heights, star details, star map options, star export passes and credits, file format 3, tests. Then depth aids (D456): lanes that arc with depth, stalks, featured stars, real neighbours | branch `claude/youthful-lovelace-81yw8i` |
| 13 Dec 2026 (2nd) | Design and plan for the star maps overhaul: online references read, border generation tried on the real catalogue in a throwaway prototype, mock-up pictures, the plan document `docs/STAR_MAPS_PLAN.md`. No product code changed | branch `claude/youthful-lovelace-81yw8i` |
| 13 Dec 2026 (3rd) | Star maps overhaul stage 1 (D457–D460): the refused-stroke fault fixed in the kernel; stars and groups as project rows with their commands; the star generator; file format 4 with upgrade; renderer and export drawing from the project's stars; the star-map workspace; tests | branch `claude/youthful-lovelace-81yw8i`, `0a66b99` → latest |
| 13 Dec 2026 (5th) | Star maps overhaul stage 3 (D464–D466): dated reach and change moments in the engine; plans from recipes (wave, retreat, front, cession, split, merge, reach) with accept, re-run and per-star dates; borders in motion (flow by blended distance fields, bloom, front line, fade, cut) in the renderer and exports; plan preview and play; Wave and War front tools, tool panels, power and treaty-line entry points; timeline play, ghost, gains and losses, star count and history ribbon; tests | branch `claude/youthful-lovelace-81yw8i` |
| 14 Dec 2026 (2nd) | Star maps overhaul stage 5 (D470–D472): routes, places and regions as project rows with file format 6 and the lanes moved into routes; their commands (networks, kinds of route, travellers, dates); the look of routes, places, regions and the map's furniture (three new categories, the kind-of-route level); drawing of routes, travellers, places, text, range rings, regions, sector names, title block, legend, scale bar, compass and date stamp, with four new export passes; the Route, Place, Text and Region tools, lists, panels, network dialog, right-click and Ctrl+K entries; tests | branch `claude/youthful-lovelace-81yw8i` |
| 14 Dec 2026 (3rd) | Star maps overhaul stage 6 (D473–D475): tilt in the camera and the renderer split into what lies on the map and what stands upright; stalks, feet and the table in the tilt view; the map's layer (slab and slice) in the settings, the commands, the star filter and the border scene; depth tint and six new look settings; Tilt view and Side view buttons, the tilt panel, mouse turning, picking and selecting stars where they stand; the side strip; tilt in shots; `test/star-depth.test.ts` and a depth step in the star-map interface test | branch `claude/youthful-lovelace-81yw8i`, `e29302a` |
| 14 Dec 2026 (4th) | Star maps overhaul stage 7 (D476–D478): shot keys with Glide, Ease, Even and Hold, holds, quick moves and rescaling; cues (focus, draw on, names, callouts) and a look for one shot over the map's own with switches; the renderer split into seventeen layers (nebula, grid, border glow, stalks, star glow, callouts new), the focus, routes drawing on, names fading in, callouts and mattes; mattes and poster stills in the export (stills drawn in strips and streamed to disk); the shot panel rebuilt in sections with Focus and Callout tools and timeline tracks; `test/star-shots.test.ts` and a shots step in the star-map interface test | branch `claude/youthful-lovelace-81yw8i` |
| 14 Dec 2026 (5th) | Star maps overhaul stage 8 (D479–D481): the HYG catalogue converted to 100 light-years; real maps centred on any star; a frame for every star map (centre and orientation in real space) used by the catalogue, the compass and the grid; star lists read from CSV, Excel and pasted cells with a column preview, four ways of giving positions and groups by name, and saved as CSV; re-centring and turning a map with everything on it moving together; the Import, Centre and direction and Save dialogs and menu entries; `test/star-list.test.ts`, `test/star-reframe.test.ts` and a "More stars" step in the star-map interface test | branch `claude/youthful-lovelace-81yw8i` |
| 14 Dec 2026 | Star maps overhaul stage 4 (D467–D469): the list of settings, levels, themes and theme files (`src/star-look/`); the renderer drawing everything on a star map from its look (background, grid, stars, names, territory, lanes, stalks, fronts), curved territory names, five shipped typefaces; the look commands; Style mode rebuilt (theme card and gallery, categories, item panels, copy and paste, palettes); a theme for a shot; tests | branch `claude/youthful-lovelace-81yw8i` |
| 13 Dec 2026 (4th) | Star maps overhaul stage 2 (D461–D463): claims as dated history in the engine with their commands; file format 5; the border generator and the borders of a project at a moment; drawing of fills, stripes, glowing lines, spheres, alliances, known space and names; Territory mode rebuilt (Claim, Border handle and Treaty line tools, lists, sliders with live preview, panels, right-click menu); Style settings for territory; tests | branch `claude/youthful-lovelace-81yw8i` |
| 14 Dec 2026 (6th) | The fold (D482): every line in one; a screen of its own for star maps with borders; the joined export, file format 16 with the star builds' files read and upgraded; the Mac build for Apple chips only. Faults the fold showed, mended: freehand strokes with an empty loop refused on the joined kernel (about 1 in 15 on a planet), the star map not following the wheel, a theme a shot used deletable, the gallery's cards over the star screen | branch `claude/youthful-lovelace-81yw8i` |


## How to run it

On the user's Windows PC: install `Map Maker Setup <version>.exe`, downloaded from the latest "Windows build and tests"
run on GitHub (Actions tab, Artifacts). Or, without installing: install Node.js LTS (22.13 or newer) once, then
double-click `Start Map Maker.bat`; the browser opens on the app. Either way projects are stored in
`Documents\Map Maker Projects\<name>.mapmaker\`.

For development (Linux or Windows, Node 22.18 or newer):

| Command | What it does |
| --- | --- |
| `node scripts/build.mjs` | Builds `dist/server.mjs` (the data service), `dist/desktop/main.mjs` (the desktop app) and `dist/ui/` (the interface) |
| `npx electron .` (Linux without a screen: `xvfb-run -a npx electron --no-sandbox .`) | Runs the desktop app (build first) |
| `npm run dist:win` | Builds the Windows installer into `release/` (on Windows; on Linux it needs Wine) |
| `xvfb-run -a node --disable-warning=ExperimentalWarning e2e/desktop.e2e.ts` | The 5-step desktop app test (build first) |
| `node --disable-warning=ExperimentalWarning dist/server.mjs --port 4317 --projects <folder> [--open]` | Runs the app |
| `sh scripts/check-all.sh` | Every check: type check, unit tests, build, the four interface tests |
| `npm test` | 820 unit, randomised and scenario tests (about 6 minutes) |
| `node --disable-warning=ExperimentalWarning e2e/render-compare.e2e.ts` | The renderer against the old one kept in `e2e/reference/` (35 scenes); carried, patched and animated pictures against fresh ones (build first; `VERBOSE=1` lists every case) |
| `node --disable-warning=ExperimentalWarning bench/make-fixtures.ts <folder> [massive]` | Makes the benchmark projects: "Bench Earth 242", "Bench Heavy", "Bench Random 1000" (minutes); with `massive`, one with 3,000 border changes as well. The benchmarks and tools below work on throwaway copies of them |
| `node --disable-warning=ExperimentalWarning bench/render.bench.ts <folder> ["<project>"...] [--only a,b] [--label x] [--out file]` | Frame times in Chrome for each scenario (idle, pans at five zooms, zoom, scrub, stroke, play, exports); build first |
| `node --disable-warning=ExperimentalWarning bench/edit.bench.ts <folder>` | Kernel and engine times for edits, without a browser |
| `node --disable-warning=ExperimentalWarning bench/import.bench.ts [maps] [km]` | Importing borders (D120): today's 242 countries, then maps of later years with the same borders drawn again up to `km` apart and countries joined; times, parcels and who holds a few capitals |
| `node --disable-warning=ExperimentalWarning bench/profile.ts <folder> "<project>" <scenario> out.cpuprofile`, then `node bench/top.mjs out.cpuprofile` | Where the script's time goes in one scenario (idle, select, panWorld, panRegion, panDeep, zoomIn, zoomOut, scrub, scrubSmall, stroke, play, playMoving) |
| the same with an output name ending in `.trace.json`, then `node bench/trace.mjs out.trace.json 25` | What the browser does around the script (painting canvases, layers, presenting), per thread: what a script profile does not show (D61) |
| `node --disable-warning=ExperimentalWarning bench/open.ts <folder> "<project>" out.cpuprofile` | How long opening a project takes, and a profile of it |
| `node --disable-warning=ExperimentalWarning bench/stress.ts <folder> "<project>" [--steps 400] [--seed 1] [--throttle 4] [--scale 2] [--preset fastest\|best] [--no-verify]` | A long random session in the real interface with every result checked against one worked out afresh and the map compared with a fresh drawing (D57); `--throttle` makes the computer that many times slower, `--scale` the screen that many times denser. Reports frame times, time per kind of action and memory |
| `MAPMAKER_E2E_VIEWPORT=1500x900 node ... e2e/vertical-slice.e2e.ts` (or `workflows`) | The interface tests in a window of another size (no step may depend on where things fall on screen) |
| `node --disable-warning=ExperimentalWarning test/geo-kernel.stress.ts <seeds> <rings>` | Long randomised kernel run |
| `node --disable-warning=ExperimentalWarning e2e/vertical-slice.e2e.ts` | The 25-step interface test in Chrome (build first); screenshots in `e2e/output/` |
| `node --disable-warning=ExperimentalWarning e2e/workflows.e2e.ts` | The workflow and export-inspection test; screenshots in `e2e/output/workflows/` |
| `node --disable-warning=ExperimentalWarning test/perf.bench.ts 100 300 1000 [--keep <folder>]` | Performance benchmark (minutes at 1000) |
| `node node_modules/typescript/bin/tsc -p tsconfig.json` | Type check (must report nothing) |

Run `npm install` once per fresh checkout. (Offline sessions without package installs could use
`scripts/link-local-packages.sh` to link preinstalled packages; no longer needed.)

Map data: `data/natural-earth/ne-110m.json` and `ne-50m.json` are committed, so nothing is downloaded at run time.
`node scripts/fetch-natural-earth.mjs` re-downloads Natural Earth and regenerates them and `data/datasets.json`.
The Earth through geological time (D134): `data/paleo/paleodem-1deg.bin` is made from the PALEOMAP PaleoDEMs'
one-degree NetCDF files (https://doi.org/10.5281/zenodo.5460860) by `python3 scripts/paleodem-extract.py <folder>
<cells.i16>` (needs h5py and numpy), the crust's motion between them (D135) by `python3 scripts/paleo-motion.py
<rotation file> <plate polygons> <cells.i16>.json <motion.i8>` (needs pygplates; the PALEOMAP plate model v19o_r1c from
https://doi.org/10.5281/zenodo.7994000), and then `node scripts/pack-paleodem.ts <cells.i16> data/paleo/paleodem-1deg.bin <motion.i8>`.

TypeScript runs directly under Node's type stripping: imports carry `.ts` extensions, type-only imports use
`import type`, and enums or constructor parameter properties are not allowed.

Terminology: the interface calls them **maps** (DECISIONS D24); the code and older notes say map space or world.

## Code map

| Folder | Role | Key facts |
| --- | --- | --- |
| `src/core-time/` | Instants and calendars | An instant is (whole days since 1970, milliseconds in the day): exact to the millisecond across ±24 trillion years. Proleptic Gregorian calendar with astronomical years (year 0 = 1 BCE); calendars of one's own from a definition (`custom-calendar.ts`, D149). |
| `src/geo-kernel/` | The parcel map on a sphere | One planar subdivision per world: fixed-point vertices (1e-7 degree), exact orientation predicates, snapping and noding, parcel lineage (a split parcel becomes the parent of its pieces, which inherit its history), point location, validated vertex moves. Poles and the 180° line need no special cases. |
| `src/world-model/` | Tables and the in-memory world | Every row type, the diff format (`before`/`after` per row) used for saving and undo, and transactions. |
| `src/temporal-engine/` | Reconstructs history | Compiles events into per-parcel timelines; answers "who holds this place at time t" exactly, including mid-transition; detects simultaneous, overlapping, stale and broken changes. Caches are rebuilt from the tables and never saved. |
| `src/domain/commands.ts` | Every user action | Each command returns its row diffs, which become one undo step. |
| `src/desktop/` | Desktop app | Electron main process: hosts the data service in-process and opens the interface in its own window. |
| `src/server/` | Local data service | SQLite project file (WAL, full sync, integrity check on open), journal for undo and redo, versions, rolling backups, export writer, HTTP bound to this computer only. |
| `src/render-engine/` | Drawing the map | Camera and projections (d3-geo), the map renderer (fills, borders, labels, transitions), the Earth basemap (`basemap.ts`: decoding, choice of detail), stroke processing for the freehand brush. |
| `src/render-engine/plane.ts` | Sheets (D49) | The projections' own formulas; rings with ranked points; a `Sheet` holds shapes projected once for a window around the view and places them on any view inside it by one transform. |
| `src/render-engine/parcel-geometry.ts` | Parcel outlines | Each boundary cycle as longitude/latitude with point importance shared between neighbours; `dissolve` joins an owner's parcels into one outline. |
| `src/render-engine/blocks.ts` | Blocks (D50) | `BlockPath`: shapes held in a tree of square blocks, so drawing part of the view only walks the points there. No path is closed with `closePath` (D64). `boxes`: each shape's box (D484). |
| `src/render-engine/country-look.ts`, `textures.ts`, `border-look.ts`, `presentation/graphic-style.ts`, `ui/components/LookEditor.tsx`, `BorderEditor.tsx`, `GraphicStyleEditor.tsx` | Looks of countries, borders and a shot's graphics (D181 to D186, D221) | A country's or layer's look: elevation, fill strength, blend mode and a stack of effects, each kind described once (`EFFECTS`: name, settings, defaults), checked and merged; changes through history and pulses on screen (`effectAt`), kept looks (`lookPresetsOf`); the map's light (`litBy`) and slabs' heights (`slabHeight`); motion blur of exports in `presentation/motion-blur.ts`; pattern and texture tiles; drawn by `map-renderer.ts` (`castShadow`, `insideEffect`, `innerShadow`, `strokeCountry`); edited in the country's panel and under the layer. How a layer's borders meet the coast (`coastBorderOf`: along it, as drawn, none) and a country whose land carries on over the sea (`overSeaOf`), drawn by `map-renderer.ts` (`coastLine`, `terrainCoastLine` with the terrain shader's `coastband`, `overSeaPart`, `strokeOpen`) and `presentation/svg-frame.ts`. |
| `src/render-engine/map-renderer.ts` | The frame | `render` draws a frame; `layered` keeps the base map and the territories as pictures: kept, patched after an edit (D54), renewed where a change animates (D58), moved with the view with room around the frame (`slide`, D62), shown at another size while zooming (`zoomTogether`, D63). `verify` works snapshots out both ways (D57). While only borders' settings change, the countries' colours and the coast border's mask are laid back (`keptFills`, `keptWhere`, D484). |
| `src/render-engine/smart-brush.ts`, `follow-land.ts`, `follow-targets.ts`, `ui/smart-input.ts`, `ui/smart-settings.ts`, `ui/components/SmartBrush.tsx` | Smart brushes (D148) | The corridor, its cost map and the cheapest path through pins; the exact course along line features; the lines near a stroke (rivers, coasts, today's borders, the map's own borders and layer lines at the date), the heights, towns and points gathered for it; the settings, the adjust panel. |
| `src/ui/guides.ts`, `shell/Reset.tsx` | Guides and reset buttons (D206, D207) | `drawStateGuides` (states and provinces over the working map, simplified by zoom, culled to the view); `ResetButton`, `RangeReset` (back to the default). |
| `src/ui/tools.ts`, `shell/ToolIcon.tsx` | The tools (D198) | `TOOLS` (name, hint, key, group), `toolsFor` (the tools a map has), `toolForKey`; the icons. The strip and the options bar themselves are `ToolStrip` and `ToolOptions` in `shell/Tools.tsx`. |
| `src/ui/commands.ts`, `shell/MenuBar.tsx`, `shell/shortcuts.ts` | Commands and the menu bar (D197) | `COMMANDS` (id, name, shortcut, enabled, checked, run), `MENUS` (which command in which menu), `menuItems`, `commandForKey`; the menu bar and the list of shortcuts drawn from them; `matches` (a key press against a written shortcut). A new command is one entry in `COMMANDS` and its id in a menu. |
| `src/ui/timeline-layout.ts` | The timeline's tracks (D201) | `layoutTrack` (a track's events in lanes: named, bare, or run together into blocks), `layoutTracks` (tracks one under another, folded ones as marks), `barAt`, `snap`. Pure; drawn and driven by `components/Timeline.tsx` (head, track heads, canvas, dragging; several events chosen by Ctrl+click and a box dragged over empty time (D376), moved together, stretched by their span on the ruler, Move everything after: D245). |
| `src/ui/inputs.tsx` | Inputs shared by every panel (D213) | `fmt` (a date as the map viewed writes it), `DateField` (typed, chosen on a calendar, stepped with the arrow keys; steady while history plays), `yearSizer`, `NumberField` (saved on Enter or leaving it; a button back to its default). |
| `src/ui/shell/Bars.tsx`, `shell/Tools.tsx` | The bars and the tools (D213, from `Panels.tsx`) | `TopBar` (menu bar, project name), `MapChooser`, `DateBar` (the date viewed with its steps and comparing; the messages are `components/Messages.tsx` since D499); `ToolStrip`, `ToolOptions` and the options of each tool (pen, sculpting, biomes). |
| `src/ui/panels/Lists.tsx`, `panels/Properties.tsx` | The lists and Properties (D213, from `Panels.tsx`) | `ListPanel` (one list as a panel of its own, D234: Maps, Layers, Countries, Places, Areas or Events, its filter in `store.listFilters`, rows kept fast with thousands); `Inspector` (Properties: `MapPanel` with nothing selected, `EntityPanel`, `EventPanel`, `LayerPanel`, `PointPanel`, the change's `ChangePanel`, the star's `StarPanel`), `QuickStart`. |
| `src/terrain/river-course.ts`, `ui/components/RiverPanel.tsx` | Rivers (D220) | A river's settings (`RiverSpec`); its course through its points or along the valleys, winding, tributaries from where the water gathers, its widths and valley (`applyRiverStamp`); a brush stroke as its points (`simplifyStroke`); the river settings and a chosen river's panel. |
| `src/terrain/sculpt.ts`, `ui/components/BrushTip.tsx` | Sculpting (D98, D169, D218) | Strokes kept as stamps and replayed; `BrushTip` (fade, roundness, turn, ragged edge, texture) and `strokeMeasure` (a tip swept along a stroke); the mountain range and `carve` (valleys cut by running water); the tip panel in the options bar. |
| `src/ui/components/ChangePanel.tsx` | A change selected (D210) | `ChangePanel`: one change of an event in Properties (Change, Animation, Border shifts groups); `describeEffect`, `setChangeAnimation`, `changesOf`, `changeTime`, `changesAt` (the timeline's strip of changes clicked). |
| `src/ui/shell/Group.tsx` | Properties' groups (D200) | `PropGroup`: a group that folds, remembered by `prop:<id>` in `store.collapsed`. The panels using it (`EntityPanel`, `EventPanel`, `LayerPanel`) are in `panels/Properties.tsx`. |
| `src/ui/shell/studios.ts`, `Shell.tsx` | The studios (D234) | The six studios (the Globe's, D444) and their pages, which pages draw on the map (`drawsOn`) or work on shots (`presents`), every panel (`PANELS`: name, pages, least size, closable), each page's first layout (`defaultDock`) and where a panel not in it goes when opened (`homeDock`, D244), what is kept on this computer (`mapmaker.docks`, `mapmaker.page`) made valid (`cleanDocks`); the studios bar (studios, Presentation's pages, map chooser, search, undo, Save and Reset workspace) and the status bar. In the store: `pageNow`, `setPage`, `setStudio`, `dockNow`, `setDock`, `saveWorkspace`, `resetWorkspace`, `openPanel`, `closePanel`, `panelOpen`. |
| `src/ui/panels/Looks.tsx` | The Looks panel (D236) | `LooksPanel`: the looks of the thing chosen by kind (`EntityLooks`, `GroupLooks`, `LayerLooks`, `FeatureLooks`, `EventLooks`), from the sections that were in Properties (`CountryFillSection`, `CountryLookSection`, `CountryBordersSection`, `CountryLabelSection`, `CharacterIconSection`, `CityAlwaysShown`, `FeatureLookSection`) and their groups' twins (`GroupFillSection`, `GroupLookSection`, `GroupLabelSection`, D237); a member's colour (`EntityColour`) and its group's note (`GroupNote`); `DesignButton` in Properties' headings; `store.design()`. |
| `src/render-engine/effects-catalogue.ts`, `src/ui/effects.ts`, `src/ui/effect-drag.ts`, `src/ui/panels/Effects.tsx` | The Effects panel (D238) | `catalogue` (every effect in its folder: `FOLDERS`; looks kept under names in Saved by you), `givesTo` / `receiversText`, `withEffect`, `borderWith`, `labelWith`, `filterItems`; `give` (an effect given to things, one undo step, with what it did or why not; borders to the layer drawn on), `chosenTargets`, `giveToChosen`; `startEffectDrag` / `dropTargetAt` (the name following the pointer; `data-drop` on the map, the Looks panel and the lists' rows; the country under it lit by `MapView` `countryAtPage` and the store's `effectHover`); `EffectsPanel` (folders, find by name, double-click or Enter). Commands `setCountriesOwnLooks`, `setLabelsWith`. |
| `src/presentation/shot-looks.ts` | A shot's looks of its own (D239) and its keyed settings (D240) | `Restyle` (ShotSettings.restyle: rows of countries, groups, layers and areas, colour and style whole), `restyleOf` (checked); `LookTrack` (ShotSettings.keys: a row, the way to a setting, its keys), `tracksOf` (checked), `keyedValue` (eased, mixed, held), `readRow` / `writeRow`; `shotWorld` / `shotLooksAt` (the world as the shot shows it at a frame: drawn by the preview, `export-driver.ts` `renderFrame`, `svg-frame.ts`; a revision of its own), `restyleDiffs` / `looksAfter` (a change made for one shot at a frame: `store.executeLooks`, with `store.keyEditing`; `store.lookWorld` for the Looks panel), `withKey` / `withoutKey` / `movedKey` / `easedKey` / `withoutTrack` / `withoutRowKeys`, `withoutRestyle`; the scope switch `ScopeSwitch` in `panels/Looks.tsx`; `MapView` `shotCountryAt` (a click in the preview). |
| `src/ui/components/Keyed.tsx` | The key beside a setting of looks (D240) | `KeyThing` (the row the fields inside set), `KeyPart` (a part of its looks: the way to it, its name, whether a missing object is made), `Keyed` (a field with its diamond: keys it at the frame shown, a key added or removed, `store.setShotKeys`; marks the field being edited, `store.keyEditing`); used by `LookEditor`, `LabelStyleEditor`, `BorderStyleEditor`, `panels/Looks.tsx`, `Features.tsx`, `CharacterIcons.tsx`. |
| `src/ui/panels/TimelinePanels.tsx` | The Timeline studio's own panels (D241) | `GroupsPanel` (event groups: shown or not through `store.eventFilter`, colour, name, order, delete, new), `TypesPanel` (`EventTypesBody` of `EventTypes.tsx`, compact), `BranchesPanel` (`BranchesBody` of `Branches.tsx`), `StatisticsPanel` (`StatisticsBody` of `StatisticsDialog.tsx`); `store.panelOrDialog` (the panel in front where the page has it, else the dialog). |
| `src/domain/event-table.ts` | What each event holds, and the list as a CSV file (D242) | `eventFacts` (per event: changes by kind, who they involve; kept per revision), `changesText`, `involvesText`, `shotsOver`, `eventsCsv`, `parseEventsCsv`; with `cmd.shiftEvents` and `cmd.importEvents` in `commands.ts`; `cmd.retimeEvents`, `cmd.shiftBy`, `cmd.stretchAbout` (D245: several events moved or stretched at once, those after them along). |
| `src/ui/stage.ts`, `src/ui/components/StageBar.tsx` | The Looks studio's stage (D249) | `aloneWorld` (the other countries muted, through `shotWorld`), `keptBy`, `boxOf`, `middleOf`, `FILL`; `StageBar` (Alone, On the map, Far, Middle, Near) and `frameThing`. |
| `src/domain/drawings.ts`, `src/render-engine/drawings.ts`, `src/ui/panels/DrawingLooks.tsx` | Drawings by hand (D251) | A drawing and its shapes (paths of curves in degrees) kept and checked, `boxShape` (a rectangle or an ellipse from a box on the screen), `withoutRepeats` (the pen's path, D252), `textBox`/`textFont` (texts, D253), `toPattern`/`toLand` (patterns, D254), `simplifyLine`/`brushPath` (the brush, D256), `screenPath`/`traceSegs` (as drawn), `drawingAt` (under the pointer); `paintDrawings` (over a country's fill, cut by its edge, at its opacity and blend); `DrawingLooks` (a drawing in the Looks panel), `DrawToolOptions` (the Shapes tool's options); the commands `addDrawing`, `addDrawingShape`, `updateDrawing`, `removeDrawing`, `moveDrawing`, `updateDrawingShape`, `removeDrawingShape` in `commands.ts`; in `MapView.tsx`, the Shapes tool's box, the pen's path (`finishDrawPath`) and a drawing's points moved with Select (`draw-edit`); `store.drawShape`, `drawingId`. |
| `src/ui/panels/LookParts.tsx` | The Looks studio's Parts panel (D248) | `partsOf` (a thing's parts top to bottom, with what each holds), `focusPart` (its Looks group opened, scrolled to, lit), `LookPartsPanel` (with Design something else). |
| `src/domain/event-outline.ts`, `src/ui/panels/EventOutline.tsx` | The outline of events (D247) | `outline` (each event under the shortest longer one holding it, levels in order of start), `heldCount`, `visibleRows` (folded, filtered), `parentOf`; `EventOutlinePanel`: chapters by group, rows indented, twisties, the arrow keys, renamed in place, a filter. |
| `src/ui/panels/EventTable.tsx` | The table of events (D242) | `EventTablePanel`: chapters by group, cells changed in place, choosing as in the lists, Shift dates…, Import a list, Export the list, a filter. |
| `src/ui/components/ShotKeys.tsx` | The shot's keyed settings as tracks (D240) | `ShotKeys` in the shot timeline (`Presentation.tsx` `ShotTimeline`): a track per keyed setting, its name choosing the thing and ✕ stopping it; the lane going through the frames; diamonds chosen, dragged (`movedKey`), eased by right-click (`easedKey`), removed by Delete (`withoutKey`). |
| `src/domain/group-looks.ts` | Groups' looks (D237) | `GroupStyle` (entity_group.style: members in the group's colour, fill, look, label settings), `groupStyle` (checked), `withGroupLooks` / `lookedEntity` (an entity as drawn: colour, fill and label with its group's under its own, kept per row), `groupLookOf` (merged with the member's look in `country-look.ts` `lookFor`), `labelWithGroup`, `groupMembers`; commands `setGroupStyle`, `setEntityGroupColor`, `setEntityColor` in `commands.ts`; the group's Properties in `panels/Properties.tsx` (`GroupPanel`). |
| `src/ui/components/MapGallery.tsx` | The gallery of maps (D235) | Every kind of map as cards by family (`GALLERY`), the chosen kind's settings and Create (the New map dialog's, which it replaced); a panel of Map Studio. `store.openGallery()`, `createProject(name)` (no map). |
| `src/ui/shell/dock.ts`, `Dock.tsx`, `panels.tsx` | Panels that dock (D234) | The layout tree, pure: groups of tabs in rows and columns and floating windows; a panel docked into a group or onto a side, floated, closed, opened again in its place, an edge dragged, a kept layout cleaned (`dockPanel`, `floatPanel`, `removePanel`, `openPanel`, `resizeAt`, `cleanLayout`, `normalize`). Drawn by `DockArea`: tabs dragged with the drop marked, edges, floating windows; each panel's contents (`PanelContent`) drawn once into an element moved to its group (portals). `name-match.ts`: a list's filter. |
| `src/domain/reach.ts`, `ui/components/Reach.tsx` (and `commands.ts` giveLand, divideLand) | Advance and buffer zone (D222), zones of control (D223) | The land within a distance of a border by travel through it (a front field from the border, cut to a box round it, minding the land; outlines with their holes); the border two owners share, the land they hold, the border nearest a click; zones of land nearest each of several places by travel, and which zone a place lies in; the tool's options, what a click does, the zones dialog; the commands giving land outlined only from the owners named, and dividing an owner's land among zones parcel by parcel. |
| `src/ui/number-scrub.ts` (and `inputs.tsx` NumberField) | Number boxes (D228, D483) | A press and drag up or down in any number box steps its number (on its grid, Shift and Alt farther and finer), told to its panel as typing would be, also in a box being typed in (sideways there chooses text); a press without moving to type; a number box saving each step of the arrows at once, typing on Enter or leaving; a held arrow key a step per repeat, shown once a frame; each drag, held key or slider moved one gesture of the store (one step to undo). |
| `src/ui/bezier-path.ts` (and `MapView.tsx` bzDown, drawAnchors; `store.ts` penCurve) | Paths of curves (D232) | Anchors and handles in degrees: a path laid out as points, an anchor added on the path without changing its shape (de Casteljau), handles kept in line or broken, what lies under the pointer; the precise shape and the border pen's curves, kept in the pen's draft. |
| `src/domain/scatter.ts` (and `commands.ts` addDisasterScatter; `fields.ts` activeSources, plumeBounds) | Many disasters at once (D233) | A scatter's recipe checked and laid out the same every time (places along the stroke and within the brush, sizes in 24 steps, moments over the span); the command placing one source per condition holding it; sources in force expanded from it, as some of them standing for the rest when there are many; a plume's box fitted to it. |
| `src/domain/border-shifts.ts`, `ui/components/BorderShifts.tsx` (and `commands.ts` generateBorderShifts, removeBorderShifts, borderShiftsOf, generatedShifts) | Generated border shifts (D195) | The land the gainer holds at each step of a change's shifts (its front field moved by chance that changes step by step; more land at every step; specks removed); the command that cuts each step's border into the parcels and writes the steps as dated changes, following the change's pieces by where they lie; the dialog on a change in the event's panel. |
| `src/render-engine/front-field.ts`, `front-source.ts`, `front-terrain.ts`, `ui/components/TransitionLook.tsx` | Transitions (D136, D137, D142) | A change's field of arrival times through its land and where its front starts; the land reached and the front's own lines at a moment. Looks (`presentation/sequence.ts` TRANSITION_LOOKS) drawn by `map-renderer.ts` (softEdge, drawWake, the front line); the Look list, live preview and Adjust controls of the shot editor. |
| `src/terrain/photo.ts`, `photo-cache.ts`, `scripts/fetch-earth-photo.mjs` | The Earth as photographed (D138) | Which picture tiles a view needs and where their picture lies; the bundled picture of the whole planet, tiles fetched through the data service (`http.ts` photoTile) and laid into a region's picture; drawn by `terrain-gl.ts` (u_world, u_photo). |
| `src/render-engine/kept.ts` | Caches by weight (D59) | A cache limited by how much its entries hold, not by how many there are. |
| `src/temporal-engine/engine.ts` | History, kept up to date (D55) | `follow` applies the changes made since the last question instead of compiling everything; states of all parcels are derived from the state before; `Engine.verify` compares with a fresh compile. |
| `src/ui/view-settings.ts`, `components/Settings.tsx` | Working-view settings (D53) | Presets and single options, kept in the browser, applied by `store.setViewSettings` and `MapView`; never read by exports. |
| `bench/` | Measuring | Benchmark projects, frame-time and edit benchmarks, script profiles and browser traces, opening, and the stress run (see the commands above). |
| `data/` | Shipped map data | Natural Earth basemap files and `datasets.json` (source, version, licence, credit of every dataset); copied to `dist/ui/data/` by the build. |
| `ui/components/Presentation.tsx` | Present and Export workspaces (D212) | `ShotsPanel` (the list of shots), `ShotEditor` (the shot's settings in groups; tabs `SHOT_TABS` in Present, the export groups alone in Export), `ShotTimeline` (transport, frame slider, `ShotClips`: every shot as a clip, chosen and scrubbed there; the sound's waveform). |
| `src/presentation/` | Shots and export | Shot settings (time remap, camera keys, overlays) and the export driver that renders frames off screen at the exact output size. Posters (`poster.ts`, D360, D375): `writePicture` the one way a picture's pieces reach its file (a PNG or PDF band by band, a zoomable picture's tiles at every scale, D909), whatever draws them; `galaxy-poster.ts` a galaxy map's posters and zoomable pictures through the final path (D909: the view as seen all on the sheet, the whole picture's tiles in its pieces, a card's reset survived, the small picture the studio's quick picture); `galaxy-frames.ts` a galaxy map's shots through it (D910: `GalaxyFrames`, one picture a frame for every layer, a still camera's once for the shot; `galaxyDrawingOf`, Draft as before); `galaxy-tiles.ts` the final path's tiles and the tests' tiny pictures. |
| `src/export/` | Files on disk | PNG encoder, export folders, `manifest.json`, `COMPOSITING_GUIDE.txt`. |
| `src/ui/` | The interface | React. `store.ts` holds the session state and saves every command; components for the map, timeline, panels, dialogs and presentation mode. |
| `src/examples/`, `server/http.ts` (examples) | Example projects (D171, D176 to D180) | Each built by a script through the commands into the projects folder when chosen in the Projects dialog; `kit.ts` the builder and its helpers (events, changes, features, characters, statistics, shots, branches); `provinces.ts` provinces for a generated planet; `settle.ts` a galaxy's settlement as a race of colony ships; `greater-armenia*.ts`, `constantinople.ts`, `mongols.ts`, `empires.ts`, `fantasy.ts`, `galactic.ts` the projects. |
| `src/presentation/statistics.ts`, `ui/components/StatisticsDialog.tsx` | Statistics (D171) | Numbers kept with a map over time, filled into shots' texts as "{name}" by `overlaysAt`. |
| `src/domain/geojson-import.ts`, `ui/components/ImportBorders.tsx` | Importing borders (D120) | GeoJSON maps read into countries by a name property (colours too), years from file names; `commands.ts` importTerritories puts a map's countries on a layer at its date, one undo step a file. |
| `src/ui/components/Timeline.tsx` | The timeline | Dates, events and the playhead; `useHistoryPlayer` plays history in the working view (D119): years a second, looping, Space; mounted once by the app as `HistoryPlayer` (D244), so it plays with no timeline open. |
| `src/ui/components/TimeBar.tsx` | History's time bar (D244) | `TimeBar`: the event drawn into (`store.recordInto`), + Event, the date with its steps and Compare, play, Open Timeline; a strip of the changes near the date, the event as a bar, the date moved by a click or a drag, zoomed by the wheel. |
| `src/domain/countries.ts` | Today's countries | Decoding `countries-50m.json`; colour groups. The command is `addCountries` in commands.ts. |
| `src/export/svg-pen.ts` | The SVG pen (D115) | Drawn on as a 2D canvas is, writes SVG: paths, styles, gradients, patterns, clips, text where the canvas puts it, pictures; `withSvgPaths` lets the map's own drawing code run into it. |
| `src/presentation/svg-frame.ts` | SVG frames (D115) | One frame of a shot as an SVG file: pictures of the sea, land and conditions from the renderer; territories and borders from the parcels' outlines, masked at the coast by `MapRenderer.svgMasks`; features, cities, names, characters, stars and texts through the pen. |
| `src/export/mp4-mux.ts`, `webm-mux.ts`, `video-codecs.ts`; `presentation/video-encoder.ts` | Videos (D121) | The MP4 and WebM writers (frames in, bytes out at their places), codec levels and bit rates; the browser's encoder (WebCodecs) and the upload of the file as it is made. `export-driver.ts` exportVideo draws the frames; `writer.ts` writeVideoBytes fills the file. |
| `src/export/tiff.ts` | TIFF files (D109) | 8-bit RGBA with straight alpha in strips, uncompressed or Deflate; encoded in the browser during exports (`export-driver.ts` runExport), written by `writer.ts` writeEncodedTiff. |
| `src/space/` | Space maps (D110–D114, D116–D118, D191 to D193, D434; the camera carried forward and back, `dollySpaceCamera` in `space-view.ts`, D231) | The galaxy in three dimensions (D434): `galaxy-volume.ts` the renderer on the graphics card (face-on maps, close maps of the part in view and `closeWanted`, D435, the volume marched with jittered samples added up, single stars, the exposure from the light, the working view, stills for exports, renders in tiles; the one final path of renders, posters, zoomable pictures and shots' frames, D909, D910: `finalBegin`, `finalAim` (the next frame's shot, the maps kept), `finalTile`, `finalEnd`, its own maps, one exposure and glow, tiles in the whole picture's coordinates with a guard round each, close maps on one grid of texels `finalCloseTexel`, `closeNeed`, `latticeRect`, the working view and the studio's 3D waiting meanwhile; the Galaxy Studio's picture `design`, its draft maps, the quick picture and `quick` for the tests, the cross-fade, `lightKey`: brightness and glow kept out of the samples' key, D491; every long piece of work in slices
paced by sync objects, the programs used once when made, a lost card's 3D made again and `whenCardBack`, `cardTest`
for the computer test, D900), `galaxy-slices.ts` the slices' sizes and the costs learned and kept for a card (D900),
`galaxy-card-test.ts` the computer test's galaxy part and its words (D900), `galaxy-glsl.ts` its shaders (the thin sheet in the plane and its single stars, D435; the side view, D487; the quick picture `QUICK_FS`, D491), `galaxy-content.ts` what it is made from (arms, clouds, stars, the volume's parts, the noise, `meterLight`), `galaxy-look.ts` a galaxy's look and its render as kept, `galaxy-options.ts` the settings list (D901: every setting's track, default, band, tiers and step), `galaxy-design.ts` a studio galaxy's own record (D901: its design checked and filled, its keys by tier, its arm names; D902: the studio's changes of it, `designSet`, `newRandomDetails`, `otherNames`), `galaxy-shape.ts` the studio's shape (D902: arms from the bar's ends, their reach apart from the winding), `galaxy-clouds.ts` look 2's star clouds (D904: complexes, groups and clusters in light-years, glowing regions in chains, laid on the maps by `CLOUD2_FS`), `galaxy-dust.ts` look 3's dust placed by them (D905: lanes, feathers, dark clouds, the web into the middle, a bar's lanes, the middle's spiral; laid by `CLOUD3_FS`), `galaxy-ages.ts` colours from star ages (D905: the table by age, the four populations, the camera's bands and the dust's dimming of each), `galaxy-ride.ts` star systems riding the galaxy (D902: carriers, places, names by number, realms kept whole, the 3D's push ported), the face-on picture kept for computers without 3D (`GalaxyVolume.face`, laid on the plane by `galaxy-pictures.ts`), `galaxy-picture-view.ts` the render seen flat (`pictureView`, moved, zoomed, turned), `galaxy-marks.ts` the map as an atlas (lines of longitude, symbols, arm names along the arms); `ui/galaxy-render-job.ts` a render's progress and keeping it, `ui/components/GalaxyLook.tsx` the galaxy's Look…; `galaxy-picture.ts` the painter of a galaxy's picture from its model (D193: bulge, bar, arms, dust, glowing gas, clouds, stars; in bands, the same bytes anywhere); `galaxy-pictures.ts` the pictures made and kept: the rough one, the draft, the bake in workers with its progress, kept in IndexedDB, what a picture depends on; `galaxy-gl.ts` the picture laid on the galactic plane by the graphics card; `ui/galaxy-workers.ts` the pool the rows are painted in (the task `galaxyRows` of `planet/worker/tasks.ts`); `planet-photos.ts` the Sun, planets and Moon as photographed (D191, pictures in `data/solar-textures`); `solar.ts` `SolarRow` the side-by-side row as chosen (D192); `catalogue.ts` the nearby stars (`data/stars/nearby-50ly.json`, made by `scripts/fetch-stars.mjs` from HYG v4.1), their colours and kinds; `space-view.ts` the camera circling a point; `space-renderer.ts` the drawing (far stars, rings, stars, drop lines, realms, lanes, names); `realms.ts` who holds which star and which lanes are open at a moment; `solar.ts` the planets' orbits and where they are on a date, and their large moons; `invented.ts` invented stars from a seed; `galaxy.ts` the Milky Way and galaxies of one's own: arms, places, star systems and their glow (D116); `exoplanets.ts` the known planets of the nearby stars (`data/stars/exoplanets-50ly.json`, made by `scripts/fetch-exoplanets.mjs`, D118); `scene.ts` what a space map shows at a moment. Shown by `ui/components/SpaceView.tsx`, a star's panel `Stars.tsx`; held stars are changes of kind `system` (`commands.ts` holdStars, compiled by the engine's `systemsAt`). |
| `src/presentation/looks.ts` | Looks for shots (D108) | The presets and their colours, the grade, darker edges and paper laid over a finished frame (`finishLook`), and what the renderer is given (`export-driver.ts` lookStyles). |
| `src/presentation/events-box.ts` | Current events box | Which events show at a frame (with fades) and how the box is drawn. |
| `src/render-engine/label-style.ts`, `assets.ts` | Looks | Label styles (general, per country); how cities are drawn and which show at a scale (`CityStyle`, `cityImportance`, `cityThreshold`, D219); none seen far out and the size of their names (`citiesShown`, `cityNameSize`, D229); pictures and videos (loaded once; exports preload pictures and seek videos per frame on their own elements). |
| `src/server/assets.ts` | Project files | Uploaded pictures and videos in the project's `assets` folder, named by content, served with byte ranges. Border drafts are `drafts.json` in the project folder. |
| `data/flags/` | Flags | 237 SVG flags (flag-icons, MIT): 197 nations and 40 territories, and `index.json`. |
| `src/render-engine/label-place.ts` | Label places | Where a country's label has the most room (stretched pole of inaccessibility in the projection's plane), line breaking for long names (D31). |
| `src/domain/history-view.ts` | Changes over time | Periods (day, month, year, several years) and a country's gains, losses and changes in one (D36); shown by `ui/components/CountryHistory.tsx`. |
| `src/domain/find.ts`, `data-export.ts`, `ui/find/`, `ui/components/DataExport.tsx`, `Pictures.tsx` | Find (D681), data export, pictures (D73) | Find over names, former names, notes and who takes part; the map at a date as GeoJSON and the record as CSV (written by the data service's `data-export` route); pictures with notes (`commands.ts` setPictures). |
| `src/domain/regions.ts`, `ui/components/Regions.tsx`, `scripts/fetch-regions.mjs` | Region picker (D78) | Regions of today by level, found by a point or a box; the Regions tool's bar and its "Give" question; the converter of Natural Earth's states and provinces. |
| `ui/components/SplitMerge.tsx` (and `commands.ts` splitTerritory, mergeTerritory) | Split and merge (D76) | The Split tool's question, the "Merge into one" dialog, and the choice of when a change holds that both use. |
| `src/world-model/world-settings.ts` (`show`, `shown`, `minLakeKm2`), `ui/components/ShowDialog.tsx` | What is shown (D84) | Each map's list of what it shows while working and in exports and its smallest lake; the "What is shown" dialog. Lakes are judged whole in `basemap.ts` (`lakeSizes`). (D338) A simulated planet's own lakes (`src/planet/detail/lakes.ts`, `ui/planet-relief.ts` `makeLakes`, `store.lakesOf`, `basemap.ts` `drawPlanetLakes`, `leastLakeKm2`) obey the same settings. |
| `commands.ts` (isLocked, setLocked, withoutLocked) | Locked countries (D87) | A lock in the country's style; territory edits leave out what locked countries hold at the edit's moment and refuse to change them otherwise; the store names what was left out. |
| `ui/record-length.ts`, `ui/components/RecordLength.tsx` (and `commands.ts` setEffectLength, chainRecorded) | How long changes take (D86) | The recording bar's choice (kept on this computer) and the transition it gives; the length of each change in an event's panel. The engine's `transitionEnd` gives a change's end. |
| `src/render-engine/icons.ts`, `ui/components/CharacterIcons.tsx` | Character icons (D85) | The icon set (shapes on a 64 by 64 grid, how each turns), drawing an icon; a character's icon setting (`CharacterIcon` in its style) and its section of the panel. Drawn by `MapRenderer.drawCharacterIcon`, facing `CharacterAt.ahead`. |
| `ui/components/DatePicker.tsx`, `src/core-time/steps.ts` | Dates (D80) | The calendar of a date field; stepping a date by days, months and years. |
| `src/geo-kernel/arrangement.ts` mergeUnreferenced, `ui/audio-track.ts` | Upkeep and sound (D151) | Parcels made whole where nothing tells their pieces apart; a shot's sound track played in step with the frames, its waveform. |
| `src/temporal-engine/branches.ts`, `ui/components/Branches.tsx`, `ui/components/CompareBar.tsx`, `ui/events-here.ts` | Branches (D150) | What a branch includes of each timeline above it (the cuts), which timeline an edit at a date belongs to, the tree of branches. The engine compiles one timeline (`new Engine(world, branch)`, the store keeping one per timeline looked at: `engineFor`); commands put new events and changes where their date belongs. The title-bar switcher and the Branches dialog; the comparison bar; the events of the timeline viewed. |
| `src/core-time/custom-calendar.ts`, `ui/calendar-now.ts`, `ui/components/CalendarDialog.tsx` | A map's calendar (D149) | Calendars from a definition (months, leap rule, epoch, day length, week, eras) and their templates; the calendar of the map being viewed, used by every date written, typed and chosen; the editor that makes one (`CalendarBody`), in its dialog and in the Timeline studio's Calendar panel (`CalendarPanel`, D246). |
| `src/render-engine/fill-clusters.ts` | Pictures over countries in pieces (D82) | Which pieces share a copy of a picture; how a picture is fitted. |
| `src/domain/event-types.ts`, `ui/components/EventTypes.tsx` | Event types (D75) | A type's colour, usual way of spreading and usual length, kept in the `fields` of its row; the "Event types" dialog, the type chooser and its colour square. |
| `src/domain/relations.ts`, `ui/components/Relations.tsx` | Relationships (D72) | Kinds and how each reads from either side; periods are changes of kind `relate` (`commands.ts` relate, endRelation, resumeRelation), compiled by the engine (`relationHolds`, `relationPeriods`). |
| `src/render-engine/globe-gl.ts` | The globe (D127) | The flat picture of the part in view laid onto a lit sphere by a fragment shader (mipmaps, anisotropic filtering, the air's glow); `globeInView` finds the longitudes and latitudes a globe shows. `MapRenderer.renderGlobe` draws the flat picture with a renderer of its own and the names upright over the sphere. |
| `src/globe3d/`, `src/ui/globe-state.ts`, `src/ui/components/Globe.tsx` | The Globe view (D443, D444; a view of the map open since D439) | Its own bundle (`globe3d.js`, loaded on first opening): `renderer.ts` (WebGL2: the spheres by maths, the air from Hillaire's tables at half size, the stars as points into a layer of their own, the glow and the film curve), `shaders.ts`, `scene.ts` (a frame from the camera and the date), `astro.ts` (the Sun and the Moon by the date), `camera.ts` (grab, look, zoom, fly, glide, the views), `assets.ts` (the pictures in `data/globe`, the stars' and the Moon's own files), `view.ts` (the canvas, drawing on change, quick or sharp, the meter, the speed test, pictures); `settings.ts` alone in the main bundle. `globe-state.ts` keeps the settings in the browser (`mapmaker.globe`, never the time) and starts the view; `Globe.tsx` the four panels. The pictures are made by `docs/research/globe/pack.py`. Your map on it (D445): `globe-map.ts` draws an Earth map flat (equirectangular) through the export's helpers, names placed and not drawn (`textsApart`); `globe-state.ts` keeps the whole world's picture and the sharper one of the view at rest (`refreshMap`, `refreshDetail`) and draws the names over the globe after each frame (`MapRenderer.drawTextsOnSphere`); `globe-boxes.ts` the pictures' sizes and boxes; `camera.ts` `projector` (a place's point on the picture; `on`, the globe or the sky) and `footprint` (what a view shows, how sharp); the looks are the shader's `u_ovMode`. The Moon and the shadows (D446): `eclipses.ts` finds eclipses (`findEclipse`: the new or full Moon by `syzygy`, then the greatest moment and the kind); `camera.ts` `moonView`, `sunriseView`, `eclipseView`; `scene.ts` `makeFrame` turns the corona on when the Moon hides the Sun and the Sun filter on for a close look at it; the shader's `planetEclipse` shows the shadowed Moon as the eye adapts. Any world (D447): `worlds.ts` (the planets: orbits, the IAU's turning, the air, rings; `inventedWorld`, `inventedAir`); `globe-paint.ts` (an invented planet's colours mapped from Sentinel-2's light to the Blue Marble's, its sea by depth, frozen sea) and `globe-planet.ts` (its pictures made from the map open, a few rows at a time); the look editor in `Globe.tsx` (`Colour`, `KeptLooks`), its settings in `settings.ts` (`PLANET_LOOK_KEYS`, `cleanLooks`, `presetsFor`) and `globe-state.ts` (`keepLook`, `showLook`, `forgetLook`); the shader's `colourOver` (a colour laid over, light and shade kept) and `ringAt` (rings laid over the air in front of a planet). Films and far out (D448): `paths.ts` (the camera's paths, each a pure function of where it began: `orbitView`, `stationOrbit` and `lookOn`, `shadowView`, `outView` and `outDone`; `carry` and `amongStars`, a view kept among the stars as the world turns); `far.ts` (no imports, in both bundles: `farWeights` and `ownSky`, how much of each map and of the globe's own sky shows by distance; `FarCamera`; the galactic axes); `view.ts` `farCamera`, `goesFar`, `beginFilm`, `filmFrame`, `endFilm`; `globe-space.ts` (`drawSpaceOn`: the Space maps' own renderer through views that see as the globe's camera, `solarLayer`, `galacticView`; `spaceReady`, the stars and the baked galaxy before a film); `globe-state.ts` `makeFilm` (frames through the shots' encoder into `export/memory-file.ts`, then saved), `setGlobePath`; `Globe.tsx` the Camera row and `FilmSection`. |
| `src/render-engine/routes.ts` | Routes (D106) | A line as a campaign arrow (smoothed, tapered body, head at its end) and marks flowing along a line; drawn by `MapRenderer.drawFeatureShape` and `drawFlow` with the shot's clock. |
| `src/render-engine/feature-style.ts` | Features (D71) | Areas, lines and points: their looks (kind defaults, layer, own). Shapes are changes of kind `shape` (`commands.ts` createFeature, reshapeFeature, endFeature), compiled by the engine (`featuresAt`, `featureHistory`), drawn in the `features` pass (`MapRenderer.drawFeatures`, `featureAt` for the pointer). |
| Characters | Points over time | Placements are effects of kind `place` (`commands.ts` placeCharacter, characterLeaves); the engine compiles them into tracks (`charactersAt`, `characterTrack`); drawn in the `characters` pass; panel in `ui/components/Characters.tsx` (D35). |
| `src/planet/` | The planetary engine (D152) | No DOM: runs in workers, the interface and Node. `model/` the definition, presets and derived physics; `mesh/` the nested icosahedral mesh, its operators, transfer between levels and pictures; `climate/insolation.ts` sunlight, `climate/ebm.ts` the seasonal energy balance (D157), `climate/hydroclimate.ts` winds, rain and currents (D158), `climate/paleo.ts` a moment's climate in a history (D159), `climate/currents.ts` the sea's currents and the heat they carry (D165); `water/` runoff, lakes and rivers (`hydrology.ts`), ice sheets (`ice.ts`), the sea's level from its volume (`sealevel.ts`) (D159); `life/biomes.ts` Köppen-Geiger, biomes, plants under other stars (D160); `life/earth-colours.ts` the land's colours measured from the real Earth, the numbers written by `scripts/fit-planet-colours.ts` into `earth-colours.data.ts` (D273); `tectonics/features.ts` today's plate boundaries as lines and the arcs' and hotspots' volcanoes (D274; drawn in the Studio by `ui/planet-features.ts`); `tectonics/rocks.ts` the rock at the surface, from each place's crust followed back with its plate (D275); `detail/` the planet's detailed map on the faces of a cube (D272: `cube.ts` the layout, `levels.ts` the levels and tiles, `erode.ts` step 9's erosion, `views.ts` a view's tiles and close-up grid), its relief at 5 km (D276: `lem.ts` the landscape model, rivers that cut and settle over uplift; `relief.ts` what each place gives it, level 0 and the relief's tiles, their joins blended; `source.ts` what the relief reads of a planet) and the High quality's at 2.5 km (D283: `relief.ts` its tiles from the relief's, `refine.ts` all of them through the workers, each blended once the tiles round it are made; its ground at 2.5 km, D284: makeGround at the map's level, its water from the relief at 5 km's heights kept as `waterBase`), the relief as the map has it (D277: `relief-map.ts`, read anywhere, the map's whole picture and close-ups, its file; made, kept and read back by `ui/planet-relief.ts`, kept by the service's `server/foundations.ts`), its ground at 5 km (D278: `ground.ts` the foundation's climate brought down to the relief, each cell's kind of land and colour, by the rules of `life/kind.ts` that the biomes and palette stages use too; `source.ts` what it reads of a planet; rain over mountains tried in `mountain-rain.ts` with `fft.ts`, not used yet; measured on the real Earth by `scripts/measure-ground.ts`; on the map, D279: made by `ui/planet-relief.ts` makeGround, read by `relief-map.ts` groundAt, its whole picture groundBase and the close-ups' colours, drawn by `render-engine/terrain-gl.ts`; bare ground by its slope and its rock, D280: `life/rock-colours.ts` with the colours measured from the real Earth by `scripts/fit-rock-colours.ts` into `rock-colours.data.ts`; lakes, D281: `water.ts` the relief's water at about 20 km by `water/hydrology.ts` on the cube's cells (`relief.ts` cubeGraph), laid by `ground.ts` at 5 km; measured on the Earth by `scripts/measure-ground.ts --variant water`; on the map, D282: makeGround gives each tile its water and lays the lakes' surfaces into the relief's heights, key `:lakes`); `explain.ts` why a place is as it is (D161); `consequences.ts` edits' consequences estimated and measured, `reconstruct.ts` crust followed with its plate (D164); `tectonics/` plates and their crust (`plates.ts`, `state.ts`), a step (`step.ts`), heights (`isostasy.ts`), the history and checkpoints (`history.ts`, D153), packed checkpoints to go on from after edits (`resume.ts`, D163), motions, splits and the Wilson cycle (`reorganise.ts`), timeline events (`events.ts`, D154), erosion on the crust (`erode.ts`, D155); `surface/` drainage and the landscape step (D155); `state/` the MMS1 format, content keys, the fields; `pipeline/` stages keyed by what they read and the scheduler with its cache; `worker/` the pool, protocol and the worker's entry (built to `dist/ui/planet-worker.js`). `ui/planet-engine.ts` is the interface's pipeline and a simulated planet's terrain through its history; `ui/components/PlanetStudio.tsx` and `ui/planet-colors.ts` the Planet Studio (D156). The plan: `docs/PLANETARY_ENGINE_PLAN.md`. |
| `test/`, `e2e/` | Tests | See "Tests" below. |

How an edit flows: a command changes the in-memory world and returns diffs → the interface redraws at once → the diffs
are sent to the data service, which checks them against the stored rows and writes them in one transaction (or refuses
if the project changed underneath) → the journal entry is the undo step.

## Roadmap position

The approved roadmap has 14 stages (0–13). Where each stands (brought up to date 18 November 2026):

| Stage | Status | Done | Still to do |
| --- | --- | --- | --- |
| 0 Groundwork | Mostly done | Sphere-safe kernel, two-part time, SQLite storage, transparent PNG export, pannable/zoomable/rotatable map, Natural Earth basemap, Electron shell, Windows installer built automatically, reference-image render tests (`e2e/render-compare`) | Installer test on the user's PC |
| 1 Project, storage, world model | Done | Projects, schema with upgrades (format 7; every upgrade tested), undo journal, autosave, versions, backups with restore, crash safety, multiple maps, entities with names, colours, notes; event groups (D8); groups of countries; outliner and inspector | Automatic groups (by world, by country) if wanted |
| 2 Parcel map and territory editing | Done | Production kernel (faces rebuilt around an edit), territory brush, precise shape tool, border pen with drafts, border points (move, add, remove), border eraser, split along a line and merge (D76), region picker of today's countries and states (D78), snapping, smoothing, irregularity, political fills, derived borders, labels, coastline clipping, today's countries in one step, flat maps | Sub-national boundaries as permanent parcel edges if wanted (the region picker puts them in where used, D78) |
| 3 Time and event engine | Done | Instants, Gregorian calendar and calendars of one's own (D149), events, effects with intention, compiler followed change by change, any-date reconstruction, zoomable timeline, edit prompt, record mode, History Health, precedence and overlap rules, alternative versions, names over time, changes over time, comparing two dates, event types as templates, dated border-point moves (D77) | |
| 4 Layers, entities, lore | Done | Territory layers; area, line and point layers with lifespans and dated shapes, their tool, list and panel (D71); dated relationships (D72); search, GeoJSON and CSV export, notes with pictures (D73); cities with lifespans, characters, alternative versions of events | Layer families across maps |
| 5 First shots and export | Mostly done | Shots, time remap, still camera, date, title and current-events overlays, PNG sequences with passes and transparency up to 8K at every listed frame rate, preview, manifest, compositing guide, deterministic output | Multi-key camera, styles, version-pinned shots, the Premiere checklist on the user's PC |
| 6 Transitions | Done | Advancing front, expansion and fade; borders and labels follow the animation; shot-level transition settings; animated areas, lines and points (D79); lengths of each change (D86); expansions from several starting points, for pincers and encirclement (D91); events taking their own time on screen, out of sync with the clock (D92). Keyframed fronts: a front placed at dates is recorded as changes that each spread "until the next one" as an advancing front (D86). Fronts as fields of arrival times through the land (D136), in looks (D137), slowed by mountains and water where a look says so (D142) | Rivers, roads and passes for fronts that mind the land |
| 7 Military and movement | Mostly done | Occupied territory drawn with stripes, crossed stripes or dots over the political map (D88); front lines between countries at war (D89); units of a country with trails or arrows of advance (D90); contested areas in both claimants' stripes (D93); characters with icons that face the way they travel (D85) | Bases and supply lines as their own kinds, if wanted (units that stay put and lines with arrows cover them today) |
| 8 Terrain and fictional worlds | Done | Earth's elevation with the sea floor and the ice sheets (D94); terrain colours and relief drawn by the graphics card, over the countries too, in the working view and exports (D95); sea level over time, with coasts, land and territory following it (D96); generated planets (D97); sculpting with twelve brushes, in the base world or dated (D98); rivers on the Earth and on planets (D99); the satellite look, with Earth's land cover and planets' biomes (D100); finer heights close in, downloaded as needed (D101) | Land cover finer than 10 km; terrain-aware drawing (Stage 12) |
| 9 Environment and fields | Done | Conditions: field layers of radiation, fire, smoke, floods, destruction and heat, their sources rising, lasting and fading, circles and plumes, drawn by the graphics card (D102); fires, lava and floods spreading over the terrain (D103); disasters from templates in one click (D104); heatmaps from points, three thousand strikes at 4K (D105) | Raster and numerical layers from files; arrival-time fronts slowed by terrain |
| 10 Presentation polish | Done | Routes: campaign arrows and lines that flow (D106); text boxes and callouts (D107); looks for shots (D108); TIFF sequences (D109); SVG frames (D115) | Camera paths dropped (the camera stays still, D34) |
| 11 Space maps | Done | The 982 stars within 50 light-years in three dimensions, with their names, kinds and systems (D110); stars held by countries and factions over time, drawn as realms (D111); lanes between stars, expeditions and fleets (D112); the solar system on any date (D113); invented star maps, stars found by search (D114); the Milky Way and galaxies of one's own (D116); the large moons on the solar system map (D117); planets of other stars (D118) | Asteroids and comets; planets of stars too faint for the star catalogues |
| Improvement pass | In progress | History played in the working view (D119); borders imported from GeoJSON maps of their years, following the borders already there (D120), or from a dataset dating each shape (D123); videos, MP4 and WebM (D121); a shot of the whole history in one click (D122); layers' opacity and border width; each layer as its own export pass (D124); names placed quickly while a shot plays (D125); borders while fronts move and where two changes meet (D126); a globe that turns, for shots (D127); a change over before its land changes hands again (D128); a date that stays still as it changes (D129); how the stars look (D130); star maps as flat charts (D131); realms across the stars as territories with fronts (D132); the solar system side by side (D133); the Earth through geological time (D134), its continents sliding between its maps (D135); fronts that follow the land (D136), and looks for them: soft, glowing, ragged, in patches, an event's own (D137); the Earth as photographed, sharp to city scale (D138); fronts at scale, a hundred changes under way at once (D139); only the strip a front has crossed drawn again, and two faults of partial redraws fixed (D140); fine ground close in, made up below the heights' own detail (D141) | Faster shot playback through many changes |
| 12 Smart brushes | Done | The geography-aware brush and the strategic brush, with feature weights and live preview, in the brush, the border pen, the Split tool and the features tool (D148) | Forest edges, roads and railways from data |
| 14 Planetary evolution engine | Done | The technical assessment and plan: `docs/PLANETARY_ENGINE_PLAN.md` (19 November 2026); 14.1 foundations (D152); 14.2 plate tectonics (D153); 14.3 continents over time (D154); 14.4 landscape evolution (D155); 14.5 the Planet Studio (D156); 14.6 the climate I (D157); 14.7 the climate II (D158); 14.8 water and ice (D159); 14.9 biomes (D160); 14.10 Studio II and editing (D161); 14.11 validation and performance (D162) | Done |
| 15 Planetary engine refinements | In progress | 15.1 edits gathered and re-run together, from the checkpoint before the earliest (D163); 15.2 consequences in numbers, edits on the crust clicked, values set by hand (D164); 15.3 the climate's accuracy (D165); 15.4 the deep sea floor, mountains and lakes (D166); 15.5 earlier moments by their own biomes (D167); 15.6 climate changes quicker, the climate settled (D168); 15.7 the quick generator's drawing tools and colours from the climate models (D169); 15.8 the sea's level through a history within the Earth's range (D170) | The standard level's excess new sea floor; old floor in welded groups |
| 13 Branches, calendars and refinement | Done | Each map in a calendar of its own (D149); branches, alternative timelines, compared side by side, in shots (D150); tidying unused borders, a shot's sound track (D151) | Sound mixed into exported videos; projection on the graphics card (D151) |

## Tests

All pass as of 20 November 2026 (526 unit and randomised tests in 104 files, 26 + 71 + 14 + 8 interface steps). The
interface tests run with the verify mode on (D57): everything the app works out from what was there before is also
worked out afresh, and any difference stops the test.
`sh scripts/check-all.sh` runs everything and prints ALL CHECKS PASSED only when every check passed.

| Suite | Count | What it proves |
| --- | --- | --- |
| `test/planet-physics.test.ts` | 6 | The planetary engine's definitions and physics (D152): every preset valid and what it says; Earth, Mars and Venus from their settings (gravity, years, days, sunlight, albedo, temperatures); Kepler, the Moon's and Mars's masses from their sizes, the Sun and red dwarfs, the faint young Sun, the habitable zone, early heat, tidal locking; each setting moving the results the right way; overrides and notes; stored definitions read back |
| `test/planet-mesh.test.ts` | 5 | The icosahedral mesh (D152): cells, faces, Euler's formula, areas summing to 4π, neighbours mutual and counter-clockwise, levels nesting; point location against brute force; the Laplacian and gradient against spherical harmonics level by level; conservative transport and diffusion; prolongation and restriction; pictures of fields and their round trip |
| `test/planet-insolation.test.ts` | 3 | Sunlight (D152): Earth's against Berger's values, solstices and polar night; perihelion and the equinox; global means for five presets; a tidally locked planet's dark side; more tilt, sunnier poles |
| `test/shortcuts.test.ts` | 1 | A key press matched with a shortcut as menus write it (D197): Ctrl or Command, Shift only where written, Alt, named keys, signs |
| `test/timeline-layout.test.ts` | 5 | The timeline's tracks (D201): lanes with names and no overlaps; names dropped, then events run together into counted blocks; tracks one under another with folded ones as marks, bars found by place; snapping to the nearest value within reach; an event inside a longer one of its track drawn within it, found by a click, counted in a block (D211) |
| `test/dock.test.ts` | 10 | Panels that dock (D234): a page's panels and those in front; dropped into a group's tabs, onto a side (beside the map in its column), on its own group; closed, an emptied group and its split closing up; floating, moved, joined, docked again, the first window docked when nothing else is; resized within limits, two flexible groups; opened again in front, in its place in its group, beside the part it lay beside (under the map, under the Looks panel, D236), floating; a kept layout cleaned; put in order, the groups along the top, two layouts of the same shape |
| `test/map-ops.test.ts` | 4 | A map's own commands (D450): a copy with its ground, layers, things and history, apart from the original afterwards; a map deleted with all of it, undone and redone row for row, maps linked to it unlinked; a flat map copied, the last map deleted; renamed with its body |
| `test/own-system.test.ts` | 6 | A solar system of the user's own (D451): blank; a star, a planet, a moon by the usual (the Earth's place, the Moon's month); an own orbit and a heavier star; changed, refused; a planet's map made with it from its star, orbit and size, undone as one step; a map linked as a new planet, removed (its map stays), undone; a broken stored system read without guessing |
| `test/links.test.ts` | 9 | Links between maps (D441): what a map can be on another; linked to a new city in one step and read from both ends; a new flat map made already linked; the Maps list as a tree; unlinked with all else staying; a country, a city, an area drawn on that map; a deleted thing said; itself, a ring, the wrong way round and a map of space refused. Outward (D442): planet map, solar system, star map, galaxy, one step each; a body kept by its number and name; how far the globe may go along the links, and only to the real sky. Freed (D450): any map on any map as a place of its own, steps skipped |
| `test/window-hook.test.ts` | 1 | The desktop app's window (D440): made full when the interface says a project is open; without a window the call does nothing |
| `test/map-views.test.ts` | 5 | The views of a map (D439): which a planet map, a flat map, a solar system, a star map and a galaxy offer, and in Presentation; Map or Terrain kept per map until the map's own setting changes; what presentation and exports show set as one step, also for a map with no look yet; kept choices read back valid; a space map seen another way on this computer, dropped when the map's own changes (D498) |
| `test/undo.test.ts` | 7 | The app's one Undo (D498, was the studios', D490): a step a change, a dial dragged one step, 200 kept; a name typed one step a stay; old drafts' steps read; the words on Undo and Redo; steps named for what they did; the studios' keys; the Galaxy Studio's words and limits |
| `test/view-fields.test.ts` | 3 | How a map is seen is no step (D498): the view fields told apart; a commit split into view and step; in a real project a tick makes no step, Undo and Redo leave the view, the app and the file agree |
| `test/studios.test.ts` | 12 | The studios (D234): five (the Globe is a view since D439: no page or panels of its own, a kept Globe layout and globe panels dropped), Presentation with two pages, which draw on the map; every panel and the pages it opens in, the map everywhere and not closable; each page's first layout with only its own panels; kept layouts made valid page by page (panels of another page dropped, a saved layout without the map refused, the saved one standing in); the page a session opens on. Map Studio (D235): its tools and History's, a key taken in one and not the other; a project seeded with no map, its first made after. The Effects panel (D238) a tab of the lists in History and Timeline, under the Looks panel in the Looks studio beside its Parts panel (D248); the Looks and Effects panels beside the shot in Shots (D239); History's time bar (D244): History's alone, in its first layout, the timeline opened there under the map over it and not floating, the time bar closed and opened again in its place; the Calendar panel the Timeline studio's alone, a tab among its own panels (D246) |
| `test/globe3d-camera.test.ts` | 9 | The Globe's camera (D444): a place reached along a bearing and the bearing back; a view over a place read back; a drag keeping the ground grabbed under the pointer; zoom and flight; the glide between two views looking down all the way; a camera made sound; settings made valid (the time and the speed never kept); every view lit, the station's Sun 3 to 9° up at the upper left; the Moon's heights and the stars' files read |
| `test/globe3d-map.test.ts` | 4 | Your map on the globe (D445): the looks kept and made valid, each with the picture it needs, the lamp's and the pale names' looks; places on the picture as the rays' inverse, the way the ground faces, the globe told from the sky at its rim; what a view shows (a box, across the date line, all the way round with a pole in view, the pixels a radian); the flat pictures' places, sizes within the card's and the budget, and the views they hold across the date line |
| `test/globe3d-eclipse.test.ts` | 6 | The Moon and the shadows (D446): the eclipses of 2024 to 2026 against NASA's (moments, kinds, places, the shadow axis's distance, the umbral magnitude), back as well as on, new and full Moons; the Earth and Moon view (both in the picture and lit, the Moon the smaller), the sunrise (the Sun just over the rim), the eclipse views (the Sun hidden and the corona on, the Sun filter before and at a ring, the Moon framed) |
| `test/globe3d-astro.test.ts` | 3 | The Sun and the Moon by the date (D443): a total eclipse's shadow where NASA puts its greatest eclipse (within 60 km); the Sun over the tropics at the solstices and the equator at the equinoxes; the sidereal time at J2000 and the Moon at its distance |
| `test/globe3d-worlds.test.ts` | 7 | Any world (D447): a world's axes by the IAU, the Earth turned as before; the planets' oppositions within a day; their equinoxes; each planet's views lit, Saturn's rings whole; a frame of another world (kind, size, rings, no Moon, no air where none); the worlds listed and kept |
| `test/globe3d-paths.test.ts` | 4 | The camera's paths (D448): round the world, a quarter turn west in a quarter of its time; the station's orbit 420 km up, round in 93 minutes, never past 51.6°, going east, its look kept (back along the track too); over the Moon's shadow on 8 April 2024 over NASA's point; out ten times further every few seconds, turned to the world, no further than the galaxy |
| `test/globe3d-far.test.ts` | 6 | Far out (D448): the maps' shares smooth by distance and the sky never black; the wheel past the Moon, flying and gliding in from far; the camera still among the stars far out as the clock runs, turning with the world near it; out to the galaxy, 60° over its plane behind the Sun at the end, no jumps; the maps over the globe where the sky has the Sun, Alpha Centauri and the galaxy's middle; the way out no further than the links lead (D442): the solar system whole, the nearby stars whole |
| `test/globe3d-shaders.test.ts` | 1 | The globe's shaders (D437): no program reads more than 16 pictures, the most Direct3D allows; the scene's reads exactly 16 |
| `test/globe3d-invented.test.ts` | 10 | Your planet on the globe (D447): which maps are of an invented planet; its size, day, year, tilt and air from its settings; the sea's colours by depth; the map's colours as the globe's photograph has them (land, snow, deep sea); the pictures' colours, water and heights; its seasons, day and locked star; its air; its views; the look's colours, rings and sky made valid; looks kept by name |
| `test/reach.test.ts` | 7 | Advance and buffer zone (D222): as far as the distance by travel through the land and no farther (at several distances, near the corners of the cut round the border too), half as far for half the distance, stopped short in rough ground, all of a small country within reach, none without a border; an arm of a U reached along itself, not across the gap; outlines, holes and islands from rings; a ring cut to a box; the border of two countries found whole, none with a country across the water; an advance taking the neighbour's land within the distance and no more, from its date, undone in one step; a buffer zone to nobody either side; land outlined that belongs to another left alone; refusals (nothing to give, nobody to take from, a country from itself); zones of control (D223): split where two cities are equally near, the line moved by slow ground, each arm of a U to the city at its end; a country divided among three zones, one kept, two new countries, every place to one of them, nothing of a neighbour's taken, undone in one step with its new countries, refusals (one zone, a locked country) |
| `test/number-scrub.test.ts` | 4 | Number boxes dragged (D228): a step for every so many pixels within the box's limits, ones without a step; Shift and Alt farther and finer without float dust; a number between two steps going first to the next one, as the box's arrows do; when a press becomes a drag, waits, or chooses text in a box being typed in (D483) |
| `test/compose-diffs.test.ts` | 4 | A gesture saved as one step (D483): the steps of a drag made one change; a row back where it began left out, rows in the order first changed; rows made or taken away kept as they came; the one change applied and undone as the steps were |
| `test/bezier-path.test.ts` | 4 | Paths of curves (D232): corners straight, a handle bulging the curve through its anchors, where each anchor's points lie; a point added on a curve or a straight piece (or the closing one) keeping the shape; handles in line or broken, an anchor moved with its handles; handles, anchors and the path under the pointer |
| `test/disasters.test.ts` (D233 part) | 2 | Many at once: 20,000 strikes as three small sources, laid out the same every time along the stroke and within its reach, none before, half after a day of two, all after; sizes from the least's reach to the most's; refusals; one undo. Some standing for the rest: each for ten, the field's total the same within a tenth |
| `test/border-shifts.test.ts` | 3 | Generated border shifts (D195): the steps (more land at every step from the gainer's border; land given back only with push-back; the same number the same shifts; the steps' dates; at most 60); in history (a step a month as real changes, more every month, land retaken, nobody else's touched, all at the end, the change at the end date and the event lasting until then, followed change by change, undone in one step); made again, without push-back, by weeks and days, removed, and refused (an end not after the change, too many steps, a generated step, land to nobody, a locked country) |
| `test/terrain-look.test.ts`, `test/biomes.test.ts` (D194) | 2, 1 | Relief from the heights alone: the smooth ground between cells (a cell's own height at its centre, a plane exactly, no crease from cell to cell, closer to the land than straight lines, no rim at a cliff, round the 180th meridian); relief as drawn (the ground's own slopes close in, more from afar, fading from 32 to 160 pixels a cell; the made-up ground's option gone); the colour of a climate (each biome's own inside it, half way at a border, no step anywhere) |
| `test/region-maps.test.ts` | 2 | Ready-made maps (D175): the Middle East and Armenia's, their countries where they are, their cities, urban areas, provinces, satellite look and 4K shot |
| `test/galaxy-frames.test.ts` | 5 | A galaxy map's shots through the final path (D910): the choices (Draft as today; Quick, Good, Best with Render…'s samples), a shot's choice read safely (absent: Good), a frame's picture known by its galaxy, look, camera, size and how it is laid (a still camera one picture for the shot; the Milky Way's other star systems the same light), the frames' tiles each pixel once, no galaxy frames without a graphics card |
| `test/galaxy-resume.test.ts` | 4 | Stop and Resume (D911): a job that can be held keeps its work and asks nothing, says "stopped at 37 %", leaves the time held out of its pace, is thrown away by its × (asked first past a minute, in its own words) and asked about when its project closes; a map of space offers its realms, lanes and names as layers |
| `test/galaxy-final.test.ts` | 7 | The one final path (D909): a final picture's close maps one texel for the whole picture, a halving of the whole map's, none far out; a tile's close map on the grid of 128 texels, its part of the disc inside the fade, every ray of the tile in it, none too large (quarters instead); two tiles' close maps a whole number of texels apart; nothing wanted where a pixel spans 1.45 texels; the whole picture's tiles within any pieces, each pixel once; a galaxy poster's framing (the view all on the sheet) and plan (the paper's pixels, light-years a pixel) |
| `test/galaxy-render.test.ts` | 8 | The galaxy in three dimensions and its render (D434): its look within bounds; a render as kept, checked, shown only while the galaxy keeps its shape; kept with the map, undone, kept for other star systems, dropped for another galaxy; the render seen flat (contained, zoomed about the pointer, dragged, turned, the galaxy where the render saw it); the exposure from the light; the atlas look's choices, the arms' lines, its marks fading edge on; close maps (D435): wanted close in round the part in view, finer than the whole map, not for the whole galaxy, edge on or looking away; each pixel's ray as the view projects it; the side view (D487): the discs' thicknesses in order and as the Milky Way's, room above for the disc and bulge, the halo's share, single stars as high as the layers |
| `test/galaxy-design.test.ts` | 6 | A studio galaxy's own record (D901): the settings list (every setting on its track, a band or a reason past nature, tiers; today's clamping, shape key, picture key and the commands' words from it); each setting changes exactly its tiers' keys; the record kept by every command that rewrites a galaxy, undone, the face kept while it shows the shape, the six worked out from the design; a design checked and filled, a newer version's kept and drawn from its six; arm names from the names seed and the pattern's number, unchanged by anything else, renames kept, none without arms; an older galaxy brought in the same as today's |
| `test/galaxy-ride.test.ts` | 6 | The studio's shape and riding star systems (D902): arms from the bar's ends at one radius, reaching as far whatever the winding, within the 3D's turns; a galaxy without arms drawn; each system its own number (a new count moves none), named by number, drawn on the 3D's arms, 80 % of neighbours kept for 1° of winding; realms whole through twelve changes in a project, never on an added arm, kept past the count, Apply's line as Apply does; New random details for one part alone, Other star systems, home put anywhere; step 3a's galaxies as made; a legacy map never left with fewer systems than its held ones |
| `test/galaxy-film.test.ts` | 3 | Simple films (D922): round the galaxy once at the view's tilt, zoom and middle, in even steps, looping; through it at its height, never nearer the middle than its aside, from beyond the edge to over the disc, easing in and out, heading as the view; 24 frames a second, tiny for the tests |
| `test/galaxy-touches.test.ts` | 6 | The brushes (D921): a galaxy without strokes as before (no strokes kept, key, model and metering unchanged; today's shape takes none); strokes checked when read (kinds, numbers, tracks, whole light-years, the limits); strokes staying where painted when the galaxy changes (winding, size, kind, arms, pattern, a start, Surprise me: the same pieces), a stroke more making only its own; each kind's pieces (finite, the same each time, light growing with strength, Tint's colour packed); the key; a smooth galaxy with strokes drawn by look 5, metered without them; Tint in the programs; Apply's list |
| `test/galaxy-around.test.ts` | 6 | Round the galaxy (D920): nothing kept as before (key, model, numbers, metering unchanged; at their defaults the same), each dial keyed, kept and checked when read; the wide halo's light (the old one's at 1 and its old size, as bright per area when wider), the old halo off; How faint's factors after the meter (a smooth galaxy dimmed whole, a spiral's middle kept); clusters within reach, about a cluster's light, the same every time; the Little galaxies card (one a galaxy, worked out by size, each by its own numbers, more keeping the others, not metered); the faint starts and their twins |
| `test/galaxy-side.test.ts` | 6 | The side view (D919): no side dial kept as before (keys and model unchanged, at their defaults the same), each set keyed and kept, checked when read; the bent edges an S (flat inside half the radius, the angle's height at the edge), the flare; star systems riding the edges, none moving without them, home put on them; every look 5 galaxy drawn with the side view's numbers (the thick disc as before), the space the rays cross grown, the peanut's light kept, the side programs by edits, look 4's untouched; the two starts and their twins, the Sombrero at 6°; Apply counting the lift |
| `test/galaxy-ragged.test.ts` | 6 | Ragged galaxies and starbursts (D918): every kind up to Sd as before (no ragged part, keys and model unchanged, the kind moved past Sd and back); past Sd the arms fade but one, then all, the disc thicker, the kind's links; Lopsided and where stars are born kept and checked, the old light apart from the young, the shares; the clouds scattered or crowded in the middle, a spiral's as before; the lively starts and their twins; the exposure metered without rings or a burst |
| `test/galaxy-rings.test.ts` | 5 | Rings (D917): parts of the design, added, set, taken away, checked when read (at most four, none on today's shape); a galaxy without rings drawn and keyed as before, its clouds as before with the rings' after; placed by the bar (nuclear within a quarter, inner at its ends along it, outer about 2.2 times across it); a closed field, clouds, glowing regions and a dust lane; adding one moves no star system; the studio's words |
| `test/galaxy-older.test.ts` | 5 | Older galaxies' new look (D916): every galaxy with arms drawn as look 5, smooth and lens-shaped ones look 4, the look made with still keyed; an older galaxy's drawn model (its painted arms among its arms, the 3D's push seed) with its model, star systems and names untouched; look 5's clouds and dust along its own arms (the Milky Way's far side too); the painter's strands for fleecy and angular arms, tidy ones as before; start-92: an arm's name sliding clear of the places or left out |
| `test/galaxy-arms.test.ts` | 7 | The new way of drawing arms (D915): a tidy, curved pattern's strands are its arms and their pieces give look 4's arms (within 0.12 of the formula); angular arms straight between corners, star systems riding them and back; fleecy arms many pieces with about the same light, branches leaving their arm; clouds about round, fewer and fainter where few stars are born; a look 4 spiral drawn as look 5 with its key and systems as before, smooth ones as look 4; the four dials and two starts kept and read back; look 5's programs by exact edits |
| `test/galaxy-smooth.test.ts` | 8 | Round and lens-shaped galaxies (D914): every spiral as before (no smooth middle kept, drawn or keyed, over the kinds and the spiral starts); the smooth middle at the old one's values is the old middle, its light in all kept at Sérsic 0.5 to 8; E and S0 on the Kind dial, the arms, disc and dust fading; the four new starts and their twins; a smooth galaxy's single stars in its round body; the smooth programs made from look 4's; a smooth galaxy's huge middle within nature's band; no own changes offered of the Sombrero's own middle |
| `test/galaxy-starts.test.ts` | 6 | The Galaxy Studio's starts, Surprise me and variations (D913): star birth follows the kind and leaves today's galaxy exactly as it was; a 7a galaxy keeps its look; a start gives what its picture shows, keeps locked dials and the Map step, and your own changes come back; Surprise me follows real spirals; six variations with words, "a little" to "a lot", still six after 1,000 random runs; My galaxies as starts |
| `test/galaxy-links.test.ts` | 4 | The Galaxy Studio's links (D912): the kind's worked-out values follow real spirals and give today's galaxy at the default kind; the kind moves only dials neither set by hand nor locked, ↺ hands one back, a galaxy made before the links keeps its own; kept galaxies keyed and drawn as before; how common, the real galaxy like it (each photograph present and credited), stars and new suns a year |
| `test/galaxy-slices.test.ts` | 5 | The galaxy drawn in slices (D900): a slice's rows by their measured costs or the costliest pixel lately, the stars a share at a time; a slice's time shared by its parts; the costs learned (the first guess a floor until a costly slice, a slowly fading peak; D912: the floor eases down while slices stay within their time, a render's kept); the computer test's costs kept for its card alone; its times turned into the studio's and every slice checked |
| `test/galaxy-camera.test.ts` | 7 | Look 4 (D906): for studio galaxies made from step 5b on, look 3's kept, their keys apart; its programs from look 2's, each change found once, the older untouched, its developing look 1's but for the camera's sky; the dust's law through its flat clouds (look 3's straight down, grey edge on, the visual kept) and the young light out of its birth clouds; the clumps never repeating (look 1's block of noise read as look 4 reads it, correlated under 0.35 at 1 to 3 clump sizes); the stars in front (the same from a seed, each galaxy its own, evenly over the sky, as many brighter as the counts say, a few with spikes a frame, kept by the sky's cells); the camera's numbers (spikes growing with the picture, the core not, the sky's level and grain as the twins'); fingerprinted |
| `test/galaxy-dust.test.ts` | 6 | Look 3 (D905): for studio galaxies made at step 5a (look 4's from 5b), look 2's kept; its maps and clouds' programs look 2's but for the dust; colours from star ages (the table, older redder, the middle-aged white, each part's mix as bright as before, the dust dimming blue most); the dust placed by look 2's clouds (the clouds untouched, lanes inside the complexes, filaments as wound as the arms and as open as feathers, a bar's lanes on its leading side, the middle's spiral); widths in light-years whatever the size; every size made; laid in slices; fingerprinted |
| `test/galaxy-picture.test.ts` | 5 | Galaxies as pictures (D193): the Milky Way painted (white-hot middle, yellow round it, bluer arms, dark beyond the disc); the same picture every time, in any bands, from the workers' task, small and large; galaxies of one's own by seed and shape, with a bar or none; what a picture depends on (shape, not star systems or baking; painted-only arms place no systems; nothing begun where nothing can be drawn); the map's baked setting kept, undone, refused on other maps |
| `test/planet-photos.test.ts` | 3 | The planets as photographed (D191): a picture wrapped on a sphere (middle, west, north, clear outside, turned); rings from their strip; picture sizes a fifth apart; every picture shipped with its licence and credited; the look kept |
| `test/places.test.ts` | 4 | Today's cities (D173): capitals, shares, ranks and world cities from the data; which cities each filter keeps; added as cities that remember them, the map's filter stored; cities of the same name told apart by region or by where they stand (D188) |
| `test/arrow-step.test.ts` | 1 | The arrow keys' steps of the date viewed (D172): a day, a week, a month, a year; Cmd as Ctrl |
| `test/statistics.test.ts` | 3 | Statistics (D171): values between dates by a steady share, amount or at once; written as money, people, numbers and shares (up to quintillions and sextillions, D180), and read back from words; a map's statistics filling "{name}" in a shot's texts as history goes |
| `test/missiles.test.ts` | 3 | Missile salvos (D171): flights along great circles over one event, in flight half way, gone on arrival; strikes where they land and none where one was shot down; each missile arriving at its own moment and a point fading in over its own span (D176) |
| `test/look-light.test.ts` | 3 | The map's light and slabs (D186): effects set to the map's light take its angle and the others keep theirs (stored ones keep their own); a slab as tall as a statistic's share of the highest of its kind, each country its own, flat without one; the light kept with the map and undone |
| `test/look-motion.test.ts` | 6 | Looks that move (D185): a setting between two dates (linear, smooth, two in a row), pulses and flickers kept in range, changes as stored checked, the light sweep's crossing and pause, motion blur's moments and its average with transparency, kept looks replaced by name, renamed (a name in use refused, one no longer kept refused; D250), given to two countries in one undo step, read from files |
| `test/graphic-style.test.ts` | 3 | The look of a shot's graphics (D184): styles checked and kept in range, every template whole; lines coming in one after another; every way of coming in and going in place when done and away when not begun; text boxes keeping the new ways |
| `test/border-look.test.ts` | 6 | Border styles (D183): checked and kept in range; a layer's pairs of two different countries kept once either way round; dash patterns growing with the line; plain styles changing nothing; marching borders found; kept and undone in one step, special borders only between countries that exist; how borders meet the coast (along it unless set otherwise) and a country over the sea (only when set), each kept and undone in one step (D221) |
| `test/drawings.test.ts` | 11 | Drawings by hand (D251): kept and checked; a rectangle and an ellipse from a box on the screen, a square, none too small or off the map; a path as drawn; what lies under the pointer, the uppermost drawing; a shape into a new drawing and into it again, its looks and name, moved, taken away, only a country drawn on. The pen (D252): a point on the one before dropped, a curve's kept; a shape reshaped and taken away. Texts (D253): kept and checked, their box turned with them, a drawing of a text shown and found under the pointer. Patterns (D254): made from the drawing as seen and laid back as it was, kept and checked, not chosen by a click. Effects (D255): drop shadows and outer glows kept, others left out. The brush (D256): a stroke made light and smoothed, a straight one to its ends |
| `test/stage.test.ts` | 3 | The Looks studio's stage (D249): alone, the other countries muted without looks or names, the kept one and a city as they are, the world untouched; what a thing keeps; the box of an outline across 180° and its middle |
| `test/event-outline.test.ts` | 3 | The outline of events (D247): the tree three levels deep, siblings in order of start, events of the same span side by side, a moment at an end held, events crossing not; how many an event holds, what holds it; the rows shown, folded and filtered |
| `test/event-table.test.ts` | 7 | The table of events (D242): what an event holds and the planned; the shots over an event; the list as a CSV file written and read back, columns by name or in order, the lines that cannot be read; events moved together with their dated changes; events added from a list with their types and groups. Several events retimed at once (D245): new dates with their dated changes carried or left, an end before a start refused; dates moved exactly and stretched in proportion about a date, whole days staying whole |
| `test/shot-looks.test.ts` | 8 | A shot's looks of its own (D239): checked as stored; the shot's view of the world (its rows with the shot's colour and style, the rest the world's, the world unchanged, the same view while nothing changes, a change of the world showing through); a change for one shot kept as its rows over what it kept, the world as it was, a group's looks for the shot reaching its members in the shot alone, making things refused, back to everywhere's. Its keyed settings (D240): checked as stored; values between keys (eased, mixed, held, before the first and after the last); the shot's view at frames (an effect found by its kind, a label setting made, a look not made, its own revision, laid on the world and taken away); a change at a frame keying the setting edited and no other; keys added, replaced, moved, eased and removed |
| `test/effects-catalogue.test.ts` | 4 | The Effects panel's catalogue (D238): every effect in its folder and the kept looks in Saved by you; what each folder's effects are given to and in words; an effect added to a look at its defaults (in the map's light where it takes one, a layer's blend kept, at most sixteen), laid on a border and on a label; effects found by a word of their names |
| `test/group-looks.test.ts` | 4 | Groups' looks (D237): a group's look with a member's own as an adjustment layer (effects of both in order, the member's own elevation and fill strength winning, the layer's last); colour, fill and label settings part by part, a colour chosen for one member alone and given back, the same row while nothing changes; the commands checked and undone in one step each; a version 7 file's groups gaining looks when opened, its old undo history undoing and redoing |
| `test/country-look.test.ts` | 6 | Looks of countries (D181, D182): effects checked and kept in range, unknown ones dropped, every kind's defaults kept as they are; a country's own look over its layer's, plain looks changing nothing; shadows cast away from the light, outer glows cast as shadows; looks of countries and layers kept and undone in one step; textures greys about the middle, the same every time |
| `test/example-galactic.test.ts` | 1 | The Galactic Ages example (D180): four maps (the Earth, the Solar System, the near stars, the Milky Way); no conflicts; over a hundred events; planets, stars and systems held by the realms the story gives them (Mars, Rhea, Alpha Centauri, Vega, Sirius, the Orion Nebula, Sagittarius A*, Betelgeuse, the Large Magellanic Cloud); how much of the galaxy is held and by how many; lanes open and closed at the Severing; wars of the Core and of the Tide; the Earth's countries, the Charter and the sea in the rift; statistics in quintillions; shots on every map |
| `test/settle.test.ts` | 4 | A galaxy's settlement as a race (D180): the heap's order; arrivals after the wait and the voyage; the first to arrive keeps a system; systems not allowed, taken, or reached after the end left alone; on the Milky Way the same every time, each system settled from one of its own lineage |
| `test/example-orrun.test.ts` | 1 | The Orrun example (D179): one map, a generated planet with the Reckoning of Orrun (its eras); no conflicts in either timeline; over a hundred events; realms where the story puts them in the main history and in the branch where the Ashfields are lost; the neck sunk from 600; nine shots, one of the branch; statistics |
| `test/provinces.test.ts` | 1 | Provinces of a generated planet (D179): the same every time; every piece of border walked once each way by the two provinces beside it; land points each in one province (only the smallest islands in none); smoothed, hardly a right-angled corner left |
| `test/example-empires.test.ts` | 1 | The End of Empires example (D178): no conflicts, over two hundred events; some seventy places checked at their dates across Asia, the Middle East, Africa, Europe and the Americas (colonies under their empires and then their own states with the names of the time; Korea at the 38th parallel and at the armistice line; Goa, Aden, the Golan, Sinai, Gaza, Crimea, the Saar, Zanzibar, West New Guinea, the Sahara and its wall, Biafra, Katanga, the Ogaden, Kuwait, the Falklands, Hong Kong and Macau); ten shots; statistics (UN members, new states) |
| `test/example-mongols.test.ts` | 1 | The Mongol example (D177): no conflicts, over a hundred events; Samarkand Khwarazm's, the Mongols', Chagatai's at the split (nothing spilled to another khanate), Timur's; Kiev, Hungary occupied and given up, Baghdad, Syria before and after Ain Jalut and under Ghazan, the Song, the Yuan, the Ming; nine shots; statistics |
| `test/example-constantinople.test.ts` | 1 | The Constantinople example (D176): no conflicts, over a hundred events, the Julian calendar; the city held until dawn on 29 May, taken quarter by quarter, the Cretans' towers last; Galata, Selymbria, the Morea and Trebizond when the sources say; the chain; shots in flight a few hours each; ten shots; statistics |
| `test/example-greater-armenia.test.ts` | 1 | The Greater Armenia example (D171) built into a projects folder: no conflicts; Turkey and Azerbaijan gone without a sliver; the empire of 2175, the governments gone after the exchange, the fragments and the faction after; nine shots, statistics, the salvos |
| `test/planet-consequences.test.ts` | 3 | Edits' consequences (D164): estimates by the history's own rules (a crater under two gravities, a flood basalt's volume, a hotspot's chain from its plate's speed, a higher sea's flooding); a re-run measured around each edit and over the planet (an ice age colder while it lasted); crust followed back with its plate and a crater made there landing where it was clicked |
| `test/planet-resume.test.ts` | 2 | A history going on from a checkpoint (D163): edits added late, taken away, starting on a checkpoint, an ice age changing past climates: the same bytes as a run from the beginning (the pictures' rotations and climates too), faster; another setting changed starts again |
| `test/planet-past.test.ts` | 4 | Earlier moments' own climate and life (D167): a picture of today against the full climate, water and life stages (the same biome on most land besides lakes and wetlands, temperatures and rain close); an ice age colder with more ice and tundra in its pictures; an earlier picture's land seen from space with the planet's own biomes; a map's cover blended between pictures, the nearer standing in |
| `test/planet-explain.test.ts` | 3 | Why is this here, and edits (D161): a placed hotspot's crust marked as edited and explained; the circulation named; the history keeping its climate |
| `test/planet-biomes.test.ts` | 3 | Biomes (D160): Köppen-Geiger for fifteen reference stations; biomes by warmth and dryness, refined; the planet's own; plants under other stars; the Earth-like validation |
| `test/planet-water.test.ts` | 6 | Water on the land (D159): Fill-Spill-Merge conserving water through filling, spilling, merging and overflowing; steady lakes, closed and open; every drop drains downhill to the sea, a closed lake or a basin; sea level exact, flooding monotonic; the real Earth's water budget; a deep basin behind a low sill joins the sea, a shallow one stays land, a hollow's outlet cut (D166) |
| `test/planet-ice.test.ts` | 4 | Ice and the sea's level (D159): degree days and the year's balance; a dome against Vialov's profile, ice conserved; snow outlasting the summer on Greenland and East Antarctica, not on Siberia or Canada; a history's sea level and an ice age |
| `test/planet-hydroclimate.test.ts` | 3 | Winds, rain and currents (D158): on the real Earth deserts dry, rainforests wet, the monsoon, rain shadows, dry subtropics, cold and warm currents; a ridge across the westerlies, the belts' winds, a tidally locked planet, no rain without water; the sea's heat summing to zero, Europe milder than eastern Canada, Antarctica's plateau cold, dry climates and mid-latitude rain near the Earth's (D165) |
| `test/planet-climate.test.ts` | 4 | The climate (D157): the real Earth's mean, balance, zones, seasons and ice; each setting moving it the right way; a tidally locked planet, Venus, a frozen world; settled (D168): a doubled carbon dioxide, a tidally locked world and a hothouse within 0.2 K of sixty years in a few |
| `test/planet-picture.test.ts` | 4 | A planet always on screen (D257): the cover of the land alone (no sea in a shore's colours, the land's share in the alpha, the plain cover as it was); seen from space (lit slopes, the sea by depth, the coast at half land); the land of one definition with the settings of another; a product wanted by two requests when the first is cancelled |
| `test/planet-detail.test.ts` | 7 | The detailed map's first build (D272): the cube it is laid on (every place on one face and back, cells near square, none squeezed at the poles, a face's coordinates carried past its edge); erosion on a slope (all water to an outlet, every group kept at its height, the edge held, the same every time, rivers cut in); the steepest slopes at seven scales against the Earth's (Himalaya, Alps, Andes from the Terrain Tiles); a planet's detail (a level averaged back is the level above to under a metre; the same tile whoever makes it, in any order, through a worker's way; tiles meet where they join); an airless world (nothing cut or made up); a view's tiles and its close-up grid; the foundation's fault mended (no new planet's land above the thickest crust's height; the first calculation unchanged) |
| `test/planet-relief.test.ts` | 19 | The planet's relief at 5 km (D276): the landscape model (an uplifted block cut into ridges and valleys, its rock carried to the sea and never cut below it, the same every time; the lowland below smoother with settling than without; a hollow a lake filled from what comes in, no higher than its brim); the planet at level 0 (each foundation cell's land at its mean height to under 60 m, the land's share kept, great rivers); a relief tile (the same whoever makes it, here or through a worker's way; as made away from its edges and blended within a band of each join; neighbours meet); an airless world (nothing worn or lifted); the rocks' erodibility and grain; High's relief at 2.5 km (D283: a tile made from four of the relief's at a place with coast and hills, the same through a worker's way, its 2 × 2 means the relief's cells, steeper from cell to cell; two made through an executor and blended as they come, none left in hand, no step at their join); the rules since (D296, D308, D313, D321, D328, D333, D350: each with its own test); the lesser plumes' volcanoes (D335: only the sea near them starts otherwise, nothing lower, no land touched, lower with a weaker plume) |
| `test/planet-ground.test.ts` | 12 | The planet's ground at 5 km (D278): the Fourier transform (back to what it was; a wave its one wavenumber); the ground at the foundation's own heights (most land the kind of its nearest foundation cell, every land cell coloured, the sea left to the map); 3 km higher, three lapse rates colder and land above the trees, the rain as it was; no plants, none of the kinds plants make; the rain over a ridge in a west wind (tried: twice as much facing the wind, a fifth in its lee, as before far from it, the rain round about kept); bare ground's colours (D280: flat ground paler than the mean, steep darker, step by step; basalt much darker than limestone, a shield darker than sandstone, no rock the mean); a desert's ground over ridges (steep cells much darker than flat ones, flat ones paler than the desert's own colour; crests and valley floors as steep as the slopes between them; the same place on a slope darker than on level ground, a forest's as far towards the Earth's steep forest as its slope takes it, D347); the ground at 2.5 km (D284: on the same heights the ground at 5 km made finer, the same kinds and colours); (D341) no painted edges: neighbouring cells of two kinds differ by a small part of what the kinds' colours do; (D432) the sea's cells left out where the map's ground asks for no kinds: the same colours and lakes to the last bit |
| `test/planet-relief-water.test.ts` | 5 | The relief's water (D281): the cube at any level as a graph (level 0 as the relief's, up to eight neighbours a cell, the areas summing to the sphere's; the water's heights as the means of the finer cells); a hollow by its climate (an open lake to its brim where it is wet, a closed salt lake below it where it is drier, a salt flat where it hardly rains; the sea and the plain as they are); the ground lays the lake at 5 km only where a cell lies under its surface, the land round it as before, and gives the water's surface there for the map (D282); a lake as it lies in summer (open water though frozen half the year, ice only where it never thaws; the Earth's inland water's colour); finer heights than the relief's read by their 2 × 2 means first (D284); (D432) High's water that of the relief at 5 km it is refined from, to the last bit, its lakes made with it given |
| `test/planet-finer.test.ts` | 8 | The land's finer pattern (D369): the Earth's file shipped and read back (its pieces, their features and strengths, the half-fine pieces the full ones' means, its rules; another or a damaged file refused); a file as the build writes it read back exactly; a planet's pattern the same at a place however it is asked for (alone, along a row, in two pictures, round the world), another with another seed, only where wanted; none on the sea or near the poles, lakes where the ground lays them, as strong as the Earth's; the tie nothing on flat land or sea, the same in any grid, read smoothly; pictures take it by their fineness; region pictures with it on the land only, not without the fine pattern, not when coarse; exports of a planet with it credit both photographs, in the poster's corner too, not when hidden |
| `test/planet-pattern.test.ts` | 5 | The land's fine pattern learned from the Earth's photograph (D352): the box mean round the world; the Earth's pattern on wild land only, specks held, kept and read back; a planet's on its land only, none on lakes, the same every time, as strong as the Earth's, no coarse mean changed; read between the picture's pixels; (D432) the box mean down 64 columns at once the same bytes as one column at a time (values of very different sizes, so that another order of the sums would show) |
| `test/planet-relief-map.test.ts` | 7 | The relief on the map (D277): read anywhere with no step where tiles or the cube's faces meet; the map's whole picture (each cell the relief's mean within it) and its close-ups (the relief's heights in the map's layout, as fine as the relief, no more cells than asked for); its file read back as kept, another layout read as none kept, a damaged one refused; the project's store (by key, only relief files, the last four used); the ground on the map (D279: at coasts the land's colours alone, the whole picture's land in the ground's colours and elsewhere the cover's, its alpha the cover's; close-ups with the ground's colours given the cover, without as before); High's relief kept and read back with the heights its water is worked out from (D284); (D432) a relief laid in memory shared with the workers: the same heights, the same file |
| `test/planet-closeup.test.ts` | 5 | A planet's close-ups (D286, D287): the level above smoothed once; each level's settings; a close-up's plan; a close-up at 1.2 km made level by level, kept and read back, the same whoever makes it; (D433) the levels above handed over as they are blended, each tile as its own close-up has it, from tiles in hand too, stopped and continued |
| `test/planet-closeup-map.test.ts` | 3 | Close-ups on the map (D288): the level for a view; the tiles over a region; a close-up read as the map's heights and colours, the relief elsewhere; (D433) laid out a little at a time, the same to the bit, given up when asked |
| `test/planet-speed.test.ts` | 13 | A planet's land in detail made faster, each faster way against the slow way it stands for, bit for bit (D345): a tile's graph worked out once; a tile wholly under deep sea; pictures in bands by three workers; the model as WebAssembly against JavaScript step by step; (D432) a finer window's start worked out alone; Standard's joins blended as its tiles come, in any order; a relief and its ground in shared memory (the workers sent them as they are, the same pictures, nothing changed); High's water heights, shared or not; the heights picture made again where the lakes reach alone (every place it reads checked); the coarsest level handed from a making to the close-ups, kept for the same planet and steps only; the coarsest level as WebAssembly in a kernel of its own; cells along a face looked up (the same numbers) |
| `test/planet-rocks.test.ts` | 4 | The rock at the surface (D275): an Earth-like planet at the Studio's detail made of what the Earth's land is (sedimentary, metamorphic, plutonic and volcanic within ranges of the Earth's lithological map; limestone a good part); each place's crust followed back with its plate (old crust through the whole look back, young crust as far as it is old); each kind where its rule puts it (the arc's rock under every arc volcano, oceanic crust as ocean floor or volcanic, limestone once under a warm shallow sea, shields on bare old continent; the same worked out again); the stage, its layer of the Studio (each pixel a kind, never blended; its words) and none for heights given with no history |
| `test/planet-features.test.ts` | 6 | Features from the plate history (D274): an Earth-like planet's plate boundaries (lines on the sphere, smooth, young crust beside the ridges, the plate above a trench floating better, ridges' and trenches' lengths within a factor of the Earth's, rates as plates move, the same worked out again); the arcs' volcanoes (64 to 190 km from their trench, about 50 km apart); the hotspots' (one over each active plume now, older away from it, none on crust younger than itself); plates that do not move (no lines, one volcano for each plume) and heights given with no history (no features); a line made smooth (the mesh's steps out, its ends kept, a closed line closed); the lesser plumes (D335: 56 for the Earth-like preset, none for a dry world, the first calculation or a history made before them; a quarter builders; their volcanoes on the sea floor only, of the last 60 Myr, each with its plume's strength; every other feature and the history itself the same with them and without; an older history still taken up again) |
| `test/planet-colours.test.ts` | 11 | Colours measured from the real Earth (D273): on 1,500 of the Earth's places the fit never saw, the colours given by the app's own code explain at least 90 % of the photographed colours' variety where NASA's land cover agrees with the engine's kind of land and 70 % on all the wild land, ten and eight points more than the biomes' colours; each kind of land in its colours (forests dark green, ice white, the desert sand, the drier paler), the kinds not measured left to their biomes; any climate kept within each kind's colours, what cannot be read its own; what is read of a place; the palette on an Earth-like planet (measured), under a red dwarf (plants recoloured as much as they cover) and with the planet's own biomes (theirs kept); the biomes' colours on a world with no life, no water, seas frozen in place and on the first calculation; the land drawn in the palette's colours; (D341) near a limit of rain or of warmth a place's kinds and their shares, and the Earth's held-out places with the mix; steep ground (D347): each kind goes towards its own steep ground on the Earth evenly with its slope, level ground keeps its colour, ice and alpine land have none, and a dark red desert's slope is rock's grey brown, no darker red; (D432) the kinds near a place those kindOf gives, to the last bit, on either side of a limit |
| `test/planet-map.test.ts` | 7 | The map uses the foundation (D271): a new planet's map starts seen as from space where the sea follows from the water, by its heights for the first calculation; the map's cover (the land's colours alone; in its alpha where water would lie frozen: none over open sea or land by it, all over a frozen sea; a planet frozen over with no open water anywhere and no sea-coloured pixel; a scorched one with no ice; the plain and the land-alone covers as they were); whether water standing somewhere would be frozen (the sea by its kind, the land as the sea nearest it, nothing on a world with no sea); rivers that follow the rain on a made terrain (none where nothing runs off, none below a river's flow, only out of the wet half, kept apart by the rain followed, as they were without it); a planet's run-off for its rivers (none on a scorched, airless or frozen world, less on a desert world, an Earth's less only by its ice and frozen ground); a map's heights (every cell the water has as sea below the sea's level and nothing else changed, without the water's word only what the water would say, a planet with no sea said to have none and only for a map); a world with no sea (land while the map has raised no sea over it, kept through sculpting and between a history's pictures) (D346) A river's belt follows its line: along a slanting line every row of cells holds the same share, and a picture twice as fine holds the same land. |
| `test/planet-foundation.test.ts` | 5 | A planet's foundation (D269): the stages and versions it is made of (named, so that one is not changed without looking at what kept foundations hold); what names it (the planet's definition and what it is simulated with; not its name, not the engine's version); gathered, written and read back bit for bit (every array of the same kind and bytes), within a few megabytes, damaged or foreign files refused, none for the first calculation, the data kept at a point; given to a pipeline (its products asked for are those read with nothing run, a map's pictures made from them without the history and the same as a fresh pipeline's, kept whatever the cache drops, the same planet under another name, another planet's refused, a changed planet's climate made anew on the land read, the last few sets kept); kept with a project (by key, planet files only, written over, bad keys refused, the last dozen used) |
| `test/planet-presets.test.ts` | 3 | D270: at the Studio's own detail, for two seeds, the Earth an Earth and the ice age an ice age, not a ball of ice. A preset for each kind of world (D268): every preset offered once, in order, the new kinds for the second calculation only, each without problems and the same stored and read back, the first calculation's desert world as it was; each of the eleven kinds gives its kind (an Earth, an ice age, a snowball, a hot desert, an ocean world, a locked world, Venus's and Mars's like, scorched, lava, airless: the seas' fate, the air, the temperature, the surface's families), bare rock brown under air and dark grey under none, no two kinds alike |
| `test/planet-every-slider.test.ts` | 3 | The slider test (D268): each of the 14 settings that keep the land, from its lowest to its highest, makes the planet another over a fifth of its surface or more, on the same land cell for cell; each of the 9 the land is made from gives other land or another world; each named in "What changed" with what moved. What a change did in full: scorched and molten rock among the figures, the plants' colour said where nothing else moved, the settings under "More" and set by hand by their names |
| `test/planet-sliders.test.ts` | 6 | Every slider earns its place (D267): the clouds' hold on heat (counted from half cover, less in the cold, none without water or in the first calculation; an Earth warmer under a clear sky and not boiled; the cloud cover's mark nearer the star); bare ground dark under no air; ground heated only by its days scorched from 200 °C; no plants and cold deserts by the rules; an Earth under a clear and a covered sky on the same land; the amount of water (small seas on a cold dry world that does not freeze over, mostly desert; an ocean world; how much sea each amount gives and the amount that drowns the last land; the slider's marks, small seas standing where wide ones boil); a planet given no plants (no forest or grass, bare rock and desert in their place, its chain and a place's card) |
| `test/planet-tipping.test.ts` | 4 | Tipping points (D265): finding where something changes along a range (by halving, in equal ratios, awaited with a fixed number of tries, stopped from outside); an Earth's tipping points along the distance, the star's mass, the air's pressure, the carbon dioxide and the radius (their order, sides and words; each where the rule itself changes; within the slider's range); other planets (no water: the air's marks alone; no air: none; kept by hand: none; like Mars; small seas boiling closer in); where the seas freeze over (guessed from the planet's balance, found from the climate: frozen just beyond, open just inside) |
| `test/planet-why.test.ts` | 4 | Why a planet looks as it does (D263): the surface in a few words (every kind of surface in exactly one family, the families' shares, the words from the largest, one family everywhere); the chain of causes for an Earth link by link (the light, the air, the water, the warmth, the rain, the surface), with its seas boiled away (the numbers, no rain, bare rock), frozen over, with no air (the ground following the sun), too small for its air, scorched, with no life given, and before its climate is worked out (the first three links); what a change did (each figure that moved, before and after; nothing when nothing did); D264: the settings that differ between two planets, each by its name with its value before and after |
| `test/planet-day.test.ts` | 4 | The day and night of a world with little or no air (D262): the ground's day (the Moon's equator within 95 to 125 °C by day, −190 to −165 °C by night and 205 to 228 K on average; Mercury's; Mars's; the mean never above that of ground lit evenly; longer days, colder nights and means; solid rock evening the day out; less towards the pole; nothing where the sun does not rise; the ground and the day's share by the air's pressure); the table by latitude and month (within what a day can do, the polar night, between rows); planets (the Moon's like and the same with a short day, Mercury's like scorched by its days, Mars's like, a place explained, none under the Earth's air, half at 0.055 bar, none locked to the star); the first calculation as it was |
| `test/planet-cold.test.ts` | 7 | Cold and airless worlds. D261: whether a planet holds its air (the line across the Solar System: Venus, the Earth, Mars, Titan and Pluto with air, Mercury, the Moon and Ceres without; a planet as given held, lost, kept by hand, close to its star, like Mars; the switch stored for the second calculation only); water under too little air (where ice lasts, gone into vapour, frozen, kept, none); planets with thin air or none (the same history; no air at 1 AU bare with no rain and no caps; ice caps at 3.6 AU exactly where the year is colder than ice needs, none near the equator; seas frozen where they stand at 5.2 AU with the same heights and every temperature a number; a planet too small for its air and its air kept; like Mars dry, and with caps at its poles alone); a frozen planet with air (the currents carry no heat under the ice, the land bare where nothing falls and under ice where snow does, an Earth as it was). D260: sea ice (the new kind after the old; the polar seas of an Earth, all beyond 50° of latitude, the rest open; the surface's mean as the pictures have it; at 1.25 AU the same history, sea share and heights, all of the sea under ice and none open, the land under ice, the ice's colour and its place in the land's cover, a place on it explained as still sea); seen from space (ice over the sea flat whatever the sea floor, level land beside a deep sea neither lit nor shaded); the first calculation as it was (no sea ice, no new figures) |
| `test/planet-hot.test.ts` | 7 | D266: never seas over a furnace (by small steps across the limit along the distance, the carbon dioxide and the cloud cover: where the seas are said to stand the year's model settles below 110 °C, where they are gone the planet is dry; the limit near 282 W/m², lower under carbon dioxide, far higher with small seas). Hot worlds (D259): the water's fate (seas where they can stand; boiled away under too much sunlight or too strong a greenhouse; small seas holding out closer in; none given; kept by hand; the switch stored for the second calculation only); what heat makes of the land (bare from 50 °C, scorched from 100 °C, molten from 1,100 °C; the new kinds after the old) and the colour of hot rock; temperatures in colour over all a planet can have (as before in the Earth's range, no colour twice, the legend); a planet moved towards its star (the same history, the land the same cell by cell, a hothouse with bare interiors, the seas boiled away with no rain, water, ice or snow, at a dry planet's temperature, scorched then molten, coloured by heat and crust, a place explained without rain); too strong a greenhouse, the seas kept by hand, a planet like Venus (near 464 °C), a dry planet (its mean, no snow, lowlands warmer than highlands); the first calculation as it was |
| `test/planet-engine2.test.ts` | 6 | The second calculation (D258): the definition (water as an amount, the guess of its share, read back, the first calculation as it was); what the land is made from (the geology alone: which settings leave the history and which change it); the sea from the water (more water more sea on the same land, the volume asked for, a deluge, a past picture's own sea and biomes, the sea's rise); a world with no water (all land with its relief, bare rock, no water of any kind, no rain); pictures by moment and by month; a map keeping the planet as given |
| `test/planet-sim-map.test.ts` | 1 | Maps of simulated planets (D156): the planet's radius, its definition kept, geological time; changed and undone; refusals with reasons |
| `test/planet-landscape.test.ts` | 9 | Landscape evolution (D155): drainage reaching the sea, never uphill on the filled surface; the exact steady state of the stream-power law (slope ∝ area^-½); rock removed equal to sediment laid down, creep conserving, pits filling, rain and the threshold; a history with erosion (high ground lower, Earth-like rates, sediment beside the land); the rules since, each with its own test (D350: no sea floor heaped far above the sea, nothing lost) |
| `test/planet-continents.test.ts` | 7 | Continents over time (D154): colliding continents thicken to gravity's limit, keep their volume and weld; a continent rifts, thins and opens an ocean; a plume's chain ages away from it at the plate's speed; a Mars-like shield; flood basalts, impact basins, volcanic periods; a supercontinent gathered and broken up by events; any moment rebuilt from a checkpoint exactly |
| `test/planet-tectonics.test.ts` | 8 | Plate tectonics (D153): the relations (age-depth, Airy, gravity's limit, sea level, quaternions); two plates parting make a ridge (rate, both sides, age with distance, depth with age); ocean under a continent makes a trench and an arc, the continent kept; old ocean under young makes an island arc; a transform makes nothing; continents colliding keep their crust and sediment, the orogen widening (D170); small plates captured for good beyond twice the planet's plates, never broken off, an episodic planet's rhythm at negative times (D170); a 500-million-year Earth-like history (every cell held, crust balanced, continents kept, Earth-like heights, young sea floor at its first moment, the sea's level within 450 m, the same bytes); a stagnant lid; the stage and its layers; thick crust's dense root (D350) |
| `test/planet-pipeline.test.ts` | 6 | The engine's machinery (D152): SHA-256 against Node's, canonical keys; MMS1 files of every type, quantised, damaged; stage keys following what each stage reads; the cache; real worker threads: one and four workers and this thread giving the same bytes, progress, errors, cancelling; the climate's months shared among one, three or seven workers, the same bytes (D168); a generated planet's own heights given to the climate, water and life stages, no history made (D169) |
| `test/core-time.test.ts` | 8 | Known Gregorian dates; calendar round trips across trillions of years; exact arithmetic; parsing and formatting |
| `test/custom-calendar.test.ts` | 7 | Calendars of one's own (D149): the Julian, French Republican and thirteen-month calendars against known dates; one made like the Gregorian agreeing with it over trillions of years; eras, years before them, a day of 30 hours, a six-day week; definitions refused with reasons; a map given a calendar and undone |
| `test/tidy.test.ts` | 2 | Tidying unused borders (D151): history the same in the main timeline and a branch at a grid of places and dates, parcels referred to by a branch or an inactive version kept, undo, random histories followed against a fresh compile |
| `test/branches.test.ts` | 5 | Branches (D150): what each timeline holds before and after its split, early history fixed once for both, edits put where their date belongs, recordings refused with the reason, the moment of the split, branches of branches, alternative versions, deleting and undoing, saving, and random edits followed change by change against a fresh compile |
| `test/river-course.test.ts` | 7 | Rivers (D220): settings checked and kept with their strokes, a changed river worked out again; through its points or along the valleys (lower), to its mouth at the coast, its water whatever the height, wider downstream, winding; tributaries ending on the river or a greater tributary, more when asked, none from beyond an inland end; its valley cut; a river from before as drawn; a stroke kept as the points where it turns; a valley cut near the coast stays land, a river across another's valley runs on, a river drawn over water is drawn (D225) |
| `test/smart-brush.test.ts` | 7 | Smart brushes (D148) on synthetic terrains with known best paths: a river followed, a meander by weight, a crest and a valley, pins, a lake shore all round, far banks, towns and passes onto your side, fast enough for live sliders |
| `test/follow-land.test.ts` | 4 | The exact course taken along line features: a river's stretch within the tolerance, its bends, out and back along it, a shore that is a loop all the way round, the nearer of two lines |
| `test/geo-kernel.test.ts` | 13 | Predicates; parcels across the poles and the 180° line; nested islands; snapping; randomised point location against d3; rollback; vertex edits never break validity; a parcel's area summed on plain numbers against the earlier formula and d3 |
| `test/geo-kernel.stress.ts` | CLI | 12 seeds × 50 random rings with full validation after each (0 refusals) |
| `test/temporal-engine.test.ts` | 18 | Editing events never changes earlier history; compiled timelines equal a naive replay; simultaneous and overlapping events; stale intentions; broken references; corrections; variants; undo; when the last change began (comparing dates) |
| `test/event-types.test.ts` | 3 | Event types made, copied, renamed, recoloured, given a way of spreading and a usual length (days, months to the end of a shorter month, years, before the year 1); deleted (their events become plain events), undone, reloaded |
| `test/fill-clusters.test.ts` | 4 | Pictures over countries in several pieces (D82): boxes and gaps across the 180th meridian; today's France (6 copies), Spain (2), Russia (1, placed by its mainland), the USA (3), archipelagos as one; the rules to choose from; the fits (cover, fill, contain, stretch) |
| `test/split-merge.test.ts` | 7 | A line across a country: the part clicked to a new country from a date (verify mode), to an existing one in a new event (moved with it), as a correction of the starting map; refused when the line stops inside (and taken back), on the sea, or to its own country; merging into one of them or a new country in an event; one undo step each; a border point moved from a date (either way, in an event, verify mode), junctions and moves across a third country refused; border points shown only on borders at the date (D81); a line a little short carried on to the edge, and a country split twice at two dates (D204) |
| `test/regions.test.ts` | 4 | Today's 4,596 states and provinces found by a point (Berlin, an enclave of Brandenburg; New York; Fiji by the 180th meridian; the sea); anchors inside their regions; today's countries the same way; Brandenburg and Berlin given to two owners meet exactly (areas within 0.2%, no unowned sample along their border); provinces running onto a country's frontier keep its history, and none takes land beyond its outline (D177) |
| `test/scenarios.test.ts` | 9 | A region's history (secession, partition, insertion, deletion, moving events); order independence; simultaneous and overlapping events with durations; seconds and millennia apart; advancing fronts from minutes to years; occupation on its own layer; edits never corrupt unrelated data; formation, fragmentation, collapse |
| `test/geometry-worlds.test.ts` | 7 | Degenerate and self-crossing outlines refused cleanly; poles, the 180° line, more than a hemisphere, 20-metre shapes; splitting and merging; 1 cm precision after reopening; independent worlds of different sizes; undo per world |
| `test/storage.test.ts` | 9 | Reopening; the snapshot the database writes as text against the row-by-row one; undo and redo across reopening; atomic saves; process killed mid-save; versions and backups; PNG round trip; a shot's sound track copied beside its export (D151); export folders |
| `test/recovery.test.ts` | 7 | Three kinds of file damage refused then recovered; damaged backups skipped; no usable backup; malformed rows; 120-step undo/redo compared state by state; old uncompressed history |
| `test/split-identity.test.ts` | 7 | The split-identity optimisation leaves history identical (6 random histories, with and without) and stops coastline relabelling |
| `test/stroke.test.ts` | 7 | Freehand outlines: closed, open, figure-eight, tiny, orientation, reproducible irregularity |
| `test/camera.test.ts` | 8 | Screen/map round trips in every projection, rotation and zoom 0–14; zoom keeps the cursor point fixed; city-level precision; panning across 180°; a view that holds its middle meridian (Equal Earth, Natural Earth): the camera stays in the middle, every place moves by exactly the pixels dragged |
| `test/kernel-incremental.test.ts` | 8 | The kept half-edge structure equals a full rebuild after every kind of edit, undo and redo (4 seeds x 70 steps); nearly overlapping borders; outlines kept under firm snapping, valid with no crossing borders after each (3 seeds x 60) |
| `test/countries.test.ts` | 4 | Today's countries: holes, overseas parts, across 180°, all 242 at once as an event (about 5 s), one undo; land added into the user's own country |
| `test/label-style.test.ts` | 6 | Label styles: layering, clamping, text, commands with undo; the city style, cities' importance (from their people or rated, one undo) and which show at a scale (D219); none seen far out, fading in closer, names 13/12/11 and smaller far out (D229) |
| `test/fills.test.ts` | 3 | Video timing; fill commands with undo; the 197 flags and their credit |
| `test/events-box.test.ts` | 5 | Current events: started and not ended, lingering, alternatives, groups, fades, limits; hidden while empty when asked (D176); kept still (D190): the same box with none, one or many events; of a fixed size by default (D230): the medium size whatever the events, as many listed as fit and the most recent, one's own size, the ways of sizing it |
| `test/photo.test.ts` | 5 | The Earth as photographed (D138): the tiles' layout; which tiles a view needs at each zoom, never more than allowed, across the 180th meridian and at the poles; where their picture lies and when it covers a view; the bundled picture and its record |
| `test/front-source.test.ts` | 3 | Where a front starts (D136): the border shared with the new owner's land, found from the change's own edges exactly as from every edge of the map; the side facing its nearest land; the middle; the outer edges of land given up; an expansion's points; a dissolve |
| `test/front-field.test.ts` | 12 | Fronts that follow the land (D136): a U taken from the tip of one arm, a straight border, the land reached as closed lines, islands, pincers, the middle, across the sea, across the 180th meridian, speed; the front's own lines across the land only, never along a narrow gap or round an island not yet reached; where the land reached between two moments lies (D137); a coarser field of the same change gives the same ragged front (D139); the strip of blocks a front crosses between two moments (D140) |
| `test/paleo.test.ts` | 7 | The Earth through geological time (D134): maps packed and read back, blended between moments; the real PALEOMAP maps (today about 30% land; 250 million years ago one land, Pangaea); the glacial sea; deep-time dates written and read; the map made and undone. Continents sliding (D135): a block half way along its motion and whole; India moving steadily north between 50 and 45 million years ago |
| `test/sky-look.test.ts` | 11 | Looks of star maps (D130): made whole and within bounds, every preset its own, looks by chance, colourings, kept and undone; the flat chart (D131): straight down, turned and moved; territories (D132): a lone star's disc, merging, borders half way and pushed back, changing hands, painting, speed; every look of a kind, several of each, the Sun as a star (D217) |
| `test/sequence.test.ts` | 15 | Screen seconds through even and eased pacing; transition settings and styles; transition looks and an event's own look (D137); the still camera and its reset; moving texts and the events box; export choices and sizes; each layer on its own; an event's own time on screen, out of sync with the clock; a turning globe; a steady date; a shot's first moment, where its trails can start (D176); a space shot's camera keeping the point it turns round between keys (D180); a new shot paces history evenly, its camera eases (D190) |
| `test/workflow.test.ts` | 4 | Groups of countries (made, renamed, moved in and out, deleted keeping members); labels and pictures of many at once; many events and countries deleted at once; one undo each |
| `test/names.test.ts` | 1 | Names over time: before and after, renamed again at the same moment, in an event, from the beginning, reload, deleted with the thing, undo |
| `test/flat-maps.test.ts` | 3 | Flat maps: plan view, the width on screen, exact screen conversions, straight borders, panning stops at the edge; true to scale within 1%; labels |
| `test/flat-plan.test.ts` | 11 | Flat maps as real maps (D381, D382, D385, D386): plan metres to degrees and back; lengths in the map's unit (round steps, own units); a rectangle with its unit, look and ground, an old flat map unchanged, a size it cannot outgrow; things added, changed, removed in one undo step each, layers by kind; ground made, sculpted, from a picture, contours, water running downhill, a hollow holding a lake (from a click off its bottom, to its brim at most); a river from a hillside to the valley floor; one spot height on a flat hilltop; roads, houses along them, a block filled, woods kept off roads and water; a block found by a click among streets, its houses on all four sides and none touching; GeoJSON in plan metres; the starter symbols; the sheet's box and the view that holds it; a picture lined up by two points |
| `test/flat-send.test.ts` | 5 | Send to… (D384, D386): the layers sent (groups bottom first, the ground in parts, hidden ones hidden, empty ones left out); the size and the camera that shows the map edge to edge; the where-file; the PSD read back (folders, trims, blends, hidden); the SVG's layers and sublayers; the two scripts; with the sheet on, the whole paper sent; a poster of the whole map holding the sheet |
| `test/label-place.test.ts` | 8 | Labels: every large country of today's 242 gets a place inside it in four projections; 24 countries labelled near their middle; across 180° and around the pole; lines for long names; all 242 placed quickly; the part on screen when zoomed in; the gridded distance to an outline; searches cut short (no place acceptable, too small) find the same place |
| `test/land-mask.test.ts` | 1 | "Any land in this box?" against looking at every cell, for 6,000 random boxes (across the 180° line too) |
| `test/kept.test.ts` | 2 | Things kept up to a total weight: what was used longest ago goes first, the newest always stays, the total stays within its limit over 20,000 random steps |
| `test/search-export.test.ts` | 4 | Search (D73): ranking, former names, notes, accents. Data export: the GeoJSON of a map with an enclave and two pieces (areas measured from the file alone equal the owners' land within 1%; holes; features; cities named as at the date); nesting and winding of rings; every CSV (quoting, line breaks, sortable dates, formula text defused) |
| `test/relations.test.ts` | 4 | Relationships (D72): a war begun, ended and begun again (one relationship either way round, read from both sides); kinds that are not mutual; in events (moved with them, undone, reloaded, alternative versions); deleting a party or a relationship; broken references; 150 random edits followed one by one in verify mode |
| `test/features.test.ts` | 10 | Areas, lines and points (D71): each kind checks its shape and cuts no border; dated shapes and lifespans with the three edit choices; in an event (moved with it, undone, reloaded, alternative versions); deleting and broken references; shapes across 180°; looks; 120 random edits followed one by one in verify mode; animated shapes (D79): progress, the shape before, at once without an event or a length, a line cut part way; contested areas (D93) |
| `test/engine-follow.test.ts` | 6 | History followed edit by edit equals a fresh compile after every step of random histories (20 kinds of edit, among them lengths of their own and changes recorded until the next; undo and redo; 5 seeds of 90 steps); checked to catch six planted mistakes |
| `test/characters.test.ts` | 7 | Characters: travelling between places along the shortest path, appearing, leaving the map, moving a placement, in events and from the start, undo, reload, deleted characters reported, across 180°; cities founded, moved at once, abandoned, from the beginning; which way a character faces; its icon setting checked and undone |
| `test/pincers.test.ts` | 1 | An expansion from two ends: the ends change hands first, the middle last, all of it at the end; undone; only an expansion has starting points |
| `test/units.test.ts` | 1 | Units: a character belongs to a country or faction and shows a trail or an arrow; checked, cleared, undone |
| `test/locks.test.ts` | 2 | Locked countries: a stroke across one changes only the land around it and names it; no land given to one; split, merge and annexation refused; unlocked and undone |
| `test/record-lengths.test.ts` | 2 | How long a change takes: its event's length, a date of its own, a time from its own date, at once; recorded until the next change (out of order too), undone together, a length chosen afterwards |
| `test/icons.test.ts` | 2 | The icon set: every shape well formed and on its 64 by 64 grid; unique ids and names, groups, how each turns |
| `test/history-view.test.ts` | 2 | Periods (day, month, year, several years, before year 1), stepping; a country's gains and losses in a period and the changes that made them; lost and won back within a period |
| `test/basemap.test.ts` | 19 | Natural Earth files decode correctly at both scales (land about 29% of the planet, no inside-out polygons, known places on land and at sea across 180° and the poles); dataset record; per-world setting and per-layer clipping setting with undo; culling never drops anything on screen (160 random views); lakes judged whole (less their islands, pieces cut at tile edges together, Lake Victoria the same at both scales); what is shown, while working and in exports apart, with undo |
| `test/kernel-faces.test.ts` | 2 | Faces rebuilt only around an edit equal a full rebuild after every step, on twin random maps (painting, erasing, moving points, undo); `test/kernel-faces.stress.ts` runs it for longer |
| `test/engine-stretch.test.ts` | 2 | States shared between change instants equal states worked out afresh; edits to history are seen at once; edits that do not touch history do not recompile |
| `test/plane.test.ts` | 8 | The projection formulas against d3-geo; a sheet covers exactly what the kernel says each parcel covers, across 180°, at the poles and on flat maps; neighbours simplified alike; dissolved outlines |
| `test/blocks.test.ts` | 3 | A block keeps what matters inside it: the same fill (winding) and the same lines as the whole shape, on random shapes; stored working-view settings are made valid, presets recognised |
| `e2e/render-compare.e2e.ts` | 14 steps | 35 scenes drawn by the renderer and by the old one (`e2e/reference/`) are the same picture (fills strictly, borders by position); a picture carried along as the view moves equals one drawn afresh (eight views, the planet's ends in view and two Equal Earth views holding their meridian among them; whole-pixel moves, then 170 small ones with the room around the frame drawn first; judged by how many pixels differ, how strongly and how densely); after brush strokes inside countries and an undo, the patched picture equals one drawn afresh; every frame of an animated change, renewed only in its own area (the strip its front has crossed, D140; in the plain look and an intense one), equals one drawn afresh, and so does stepping into a change, out of it and from one to another (24 steps, each drawn in part); an 80-frame shot through forty years drawn as an export draws it, each frame from the one before in three passes, equals frames drawn afresh; borders while fronts move (D126): inside the land a front from a zigzag border has reached, only the front itself, none of the old border and no seam; two changes meeting share a border only where a front has come; the globe (D127): places where the flat map has them, lit, nothing beyond its edge or from its far side, a pole and 180° without a seam, the flat picture kept while it turns and the whole frame between changes; in a shot animating every change, one whose land changes hands again soon after is over by then (D128); looks (D137): a soft edge running ahead of the front, a glow just behind it, the line in the owner's colour across the land only, a dissolve in patches, an event's own look; relief from the heights alone (D194): a plain flat to the pixel close in, a hill shaded with no crease along the cells, a straight coast straight and an island's on its circle, the same every time, relief gone where one cell fills the view |
| `e2e/vertical-slice.e2e.ts` | 25 steps | The vertical slice in Chrome: projects (a new one with no map, on the gallery of maps, its empty map in Map Studio and History, the Earth chosen, D235), drawing, Earth's geography and data sources, border points, versions, events, dates, version restore and undo, full restart, animation, export with data credits, identical re-export, 1080p, coastline clipping |
| `e2e/desktop.e2e.ts` | 8 steps | The Electron app: own window, own data service on this computer only, project written to disk, videos encoded by the app itself (MP4 and WebM) and played back, the globe drawn on the graphics card, the planetary engine's workers, one copy at a time, close and reopen with contents intact |
| `test/event-groups.test.ts` | 6 | Event group commands with undo (several groups per event, filter rules, deletion keeps events, alternatives keep groups); a new group after the last even with groups deleted, groups reordered and an event moved between groups (D209); a version 1 project file upgraded on opening (backup first, content and undo history intact, old backups restorable without rolling the format back); a file from a newer version refused untouched |
| `e2e/workflows.e2e.ts` | 125 steps | Precise shapes; occupation layer (drawn with stripes: both countries' colours in the pixels); hiding layers; alternative versions; annexation; deleting and undoing events; fades; a second world; a camera move at 2.39:1 and 25 fps with frame timing (an event out of sync with the clock animated in its own 0.4 s), history in the pixels and pass stacking checked; layers of lines, points and areas made with "+ Layer", drawn freehand, by a click and click by click, chosen by clicking, restyled (a claim contested with another country), given a new shape from a date, ended and undone; a war added from a country's panel, read from both sides, resumed and ended, drawn as a front line on their border during the war and not in peace; two dates compared across a dragged line and swapped; an event's end shown from its start, chosen on a calendar, the date viewed stepped with arrow keys; an event type made with a colour, a way of spreading and a length, used by a new event and a drawing, renamed, deleted and undone; a country split along a dragged line (the part clicked named by its side), a point of the new border moved from a date, today's states chosen by clicks and a box and given to a new country, a line in an event drawing itself (half drawn half way through, then set to appear at once), and the two merged into a new country in a new event, undone and redone; search (a country, an event, a point), a picture kept with a country's notes, the data exported as GeoJSON and CSV and read back; square size, Natural Earth projection, 23.976 fps, transparency; the preview of that shot dragged with the mouse (carried while its meridian is held, laid out afresh at rest); names, lakes and rivers hidden while working but kept in the presentation, lakes from about 1,000 km², undone; a character's icon (a ship facing the way it sails and flipped on the way back, an airliner turned, on a disc, three times the size); the character as a unit of a country, in its colour, with an arrow of advance while it travels; changes recorded into an event each spreading until the next (half faded in half way), the last given two years of its own and made an expansion from two points, the second clicked on the map, all in the change's Properties, and another change chosen by its tick in the timeline (D210); a country locked, drawn over and kept, unlocked, all the others locked at once; a radiation layer of conditions, a source placed with a click and a plume carried east, there while they last, hidden while working, undone; a fire spreading over the West Siberian Plain day by day; a meteor impact placed with one click, its crater and blast, undone in one step; a heatmap from the battles, and three thousand strikes drawn in a 4K export frame and the working view; routes with campaign arrows and flowing lines; text boxes and callouts; looks; a shot played; TIFF sequences; SVG frames; a star map with a realm, a lane and planets; the solar system and its moons, side by side with a planet's holder over it; an invented star map; the Milky Way in three dimensions, rendered, kept and seen flat as the map, back to three dimensions and to the render, its own look (the atlas's symbols explained, the lines as rings, a dustier galaxy the render does not show until rendered again, undone), drawn flat without the graphics card (D434), and a galaxy of one's own; border shifts generated for a change in its Properties (D210), checked in history and on the map, another version, removed, undone (D195); history played in the working view; borders imported from GeoJSON maps of two years, and from a dataset dating each shape; a shot as MP4 and WebM videos, played back by the browser against the PNG frames; each layer exported on its own; a shot on the globe, turned by dragging its preview, set turning on its own, exported as frames and an SVG frame; a star map's looks: a preset from its picture, any part changed, a look by chance undone, the map as a flat chart moved and turned, two realms' border and a front when they go to war, stars twinkling in a still shot, an SVG frame of it; the Earth through geological time: Pangaea 250 million years ago drawn and named, dates as how long ago, more land in the last ice age, frames of three moments each its own; transition looks (D137): Blitz chosen with its preview playing, a slider making the look the shot's own, the glow in the owner's colour, an event's own look; smart brushes (D148): a stroke beside the Rhine drawn onto a river's own course, a weight moved live, a pin, the land held up to the river; the pen on the Pyrenees' crest; a town pulled onto your side, the sides swapped; a map's own calendar (D149): a template and an era of its own, dates written, typed, stepped and chosen in it, a shot's preview written in it, the Gregorian again; branches (D150): a branch from the date viewed keeping what the main timeline loses, its own event listed in it alone, switched from the title bar, compared side by side, a shot of it, deleted and undone; upkeep and sound (D151): a deleted event's borders tidied away with history unchanged, undone; a shot's sound track, its waveform, a preview exported with the track beside it; the planetary engine (D152): a picture of a planet's sunlight made in workers from the interface, the same bytes from one worker and three, reused for a change it does not read; plate tectonics (D153): a planet's history in a worker, its heights now and 100 million years ago, its plates and crust; the Planet Studio (D156): a simulated planet from New map, worked out by itself on opening with nothing to press and seen from space (D257: a setting the climate reads redrawn on the same land, one the land is made from making other land by itself, said over the picture; the earlier land back at hand; D258: the sea's share from the water, the settings that make new land marked, more water drowning land with no history made, no water at all a dry world with its relief, a past picture's own Köppen classes; a planet of the first calculation opened with its own controls; D259: a planet moved towards its star with no history made, its seas boiled away and said why, kept by hand and given back, scorched then molten and explained, too strong a greenhouse, the temperatures' colours beyond 50 °C; D260: a planet moved away from its star with no history made, frozen over from pole to pole and said why, the temperature read from the model; D261: no air, the seas gone into vapour and said why, kept by hand and given back, frozen where they stand far out, ice caps between, a planet too small to hold its air, the air kept by hand; D263 to D265: the chain of causes, what a change did with where on the picture, the tipping points banded under the sliders and the open seas' range), a preset, a slider and what follows, its history simulated and explored, a place explained, a year set by hand beside Kepler's (D164), two edits gathered with their estimated consequences and worked out by one re-run that goes on from the history's checkpoint before them (D163), what they made measured (D164), the edited crust and the history before them side by side, used for a map whose land and sea follow it through time; the Looks panel (D236: a country's looks there and none in Properties, its colour changed and undone; Design and Ctrl+D bringing it to the front from behind Properties; a person's marker, a layer's fill, an event's look; Design from Map Studio opening the Looks studio); groups' looks (D237: a group chosen by its row and its members listed, its colour on both members in the pixels, one given a colour of its own and the group's again, the group's stroke drawn with one member's own shadow, capitals for every member's label with one member's own setting winning, undone); the Effects panel (D238: its folders, found by name; Drop shadow dragged onto a country on the map with the country lit and named on the way, given to it alone; Stroke dragged into the Looks panel of a group and drawn on both members; Dashed onto a layer's row; Blitz onto an event's row; Italic double-clicked for a chosen country; a graphic refused for a country; let go over no country, nothing given; undone; the Looks studio with the panel from the first); looks in Presentation (D239: the Looks and Effects panels beside a new shot, a country chosen by a click in its preview, a colour for this shot only kept with it and drawn in the preview but not on the map worked on, back to everywhere's, a colour everywhere reaching the project, undone); keys in a shot (D240: no keys for changes that go everywhere; a colour keyed at the first frame and changed there, then at the last frame chosen along its track; red and green at the two ends in the preview's pixels, mixed halfway; the last key dragged to the middle, the first held until it, a key removed with Delete; a drop shadow's distance keyed, a second track; a track removed; undone); the Timeline studio's own panels (D241: Event types… in History opening its dialog; in Timeline a group made, renamed, hidden, shown and deleted, a type made in the Types panel and Event types… bringing it to the front, a branch made and viewed and the main timeline viewed again, a statistic saved with the map; undone); the table of events (D242: a list of two read from a CSV file, planned, one under a group made for it; a name and a start changed in place; the two moved ten years later together; the table written as a file; undone); planned events (D243: a new event by a double-click on empty time, planned, Draw in History in place of Record; a shot made of it in Presentation; Draw in History recording into it; undone); History's time bar (D244: under the map in place of the timeline; a new event from it, recorded into; the strip showing it and the changes, the whole history by a double-click; recording into none and into it again, to its start; zoomed by the wheel; the date moved by clicks half the strip apart, its line there; history played with no timeline open; Open Timeline; the timeline from the Window menu over the time bar; undone); several events at once (D245: one clicked and another Ctrl+clicked, dragged together by as much in one undo step; a Ctrl box over three, their span on the ruler, its end dragged to stretch them twice as long about the first start; Move everything after carrying the others along; a shot of the three from their menu; undone); the map's calendar in the Timeline studio (D246: its tab; a template used there, the date written in it, the panel still open; a change discarded; the Gregorian again; Map Studio's link opening the dialog; undone); the outline of events (D247: a war holding a campaign holding a battle, a siege and a treaty; folded, "3 within"; a row chosen, the date at its start; the arrow keys along, in and out; Ctrl+click; renamed in place; filtered; Fold all, Open all; undone); the Looks studio as drawn (D248: parts at the left, Looks over Effects, no timeline; a country's parts in order; a part opening and lighting its group, the fold of its borders; the layer from Design something else); the Looks studio's stage (D249: framed far, middle and near, each closer; alone, the neighbour muted in the pixels and the country as it was; on the map again); a design saved as an effect (D250: nothing to save without effects; a country's shadow saved under a name, under Saved by you; given to another country; renamed and forgotten by right-click; undone); drawings by hand (D251: the Looks studio's own tools; a country designed by a click; a green rectangle across its border, on it and cut there, the neighbour as it was; among its parts; renamed, at 40% less green; an ellipse into it; chosen by a click on it; + Drawing, Delete taking it away and not the country; undone); the pen on a country's design (D252: P; corners and a curve left open, a shape closed on its first point, a point taken back, a double-click, one undo step each; a point dragged with Select; a corner again with Alt; undone); text on a country's design (D253: T; white words in Georgia written by a click, in the pixels; one undo step; words, size and turn changed in the Looks panel; dragged with Select; written again by a double-click; undone); a pattern that follows the country (D254: a yellow square made a pattern, repeated over the country's land and not its neighbour's, "follows it" in its parts; not drawn into; laid on the land again; undone); effects on a drawing (D255: a drop shadow on a white square, the land below it darker; an outer glow double-clicked in the Effects panel; the shadow taken away; a border's effect refused; undone); the brush on a country's design (D256: B; a wavy white stroke painted, one open path of a few curved points, in the pixels; undone); Map Studio (D235: New map from the menu opens the gallery, its families of cards, a card's own settings, a blank world made and viewed, its setting-up in Map Studio and a link from History, undone; History without the terrain tool, Map Studio with Select and the terrain only); the studios (D196, D234: History as at first with the time bar under the map (D244), one list at a time by its tab; Timeline with the timeline in the middle, a small map over its own panels and no tools (D241); Map Studio with the map's setting-up; the Looks studio's own tools (D251) and History's taken up again there; Presentation's two pages, opening on the last used; a tab dropped on another group's tabs with the drop marked, under the map, out floating with Ctrl, the window moved and resized, a country shown in it; closed by its × and opened again from the Window menu on its side of the map, a list brought to the front, closed and back among its group; the map not closable; an edge dragged; Save workspace, Reset workspace back to it, Original layout, what is kept; the status bar gives the tool's hint); the menu bar (D197: each menu under its name, opening as the pointer passes; no command in two menus; shortcuts and greyed commands shown; a ticked command closes the timeline and opens it again; Alt+number for studios, comma and full stop from change to change, Ctrl+E; the shortcuts list); the tool strip (D198: a narrow column of named icons with a grip, a key for each tool, the options bar naming the tool and holding its options, the map keeping its size whichever tool, no tool keys while typing; options on two lines in a narrow window, the lists' tabs below them, the map where it was, D224); the lists as panels (D199, D234: every list at once, then tabs of one group, one at a time; a filter by name for each, emptied by Esc, kept behind another tab; the events dragged under the others); Properties (D200: a country's and an event's groups, a group folded stays folded for the next country, a layer shown in Properties by its name with the options that lay in the list, its being shown changed there and undone, a layer of points with its name alone); the timeline (D201: its head's controls; a group's track with its two events, folded to marks and opened; the strip of changes and branches; zoom by the buttons and Fit; Find and Snap; a bar clicked chooses its event, dragged moves it by the time dragged over, undone); the tool stack (D205), guides (D206), a reset button (D207), Space applying the drawing prompt and the layer rows (D203); an event renaming a country (D204); the shot's settings in tabs in Present (only the export's in Export) and the shots as clips, chosen and scrubbed there (D212); space views level, the middle button moving them, ⌂ home, a star found (D215); the solar row's sliders and Fit screen (D216); looks by kind, the Sun as a star (D217); a hard tip's plateau, the tip kept with its stroke, a range's crest and valleys (D218); today's cities of Turkey, seen whole only Ankara and Istanbul and many more closer in, the capital larger and bolder, all shown with fewer cities off, a square dot, back to the look of maps online, undone (D219); a river drawn with the pen to the Mediterranean, its water in the pixels above the sea and its tributaries, another with the brush kept as the points where it turns, a point dragged, more tributaries and not along the valleys in Properties, one chosen by its water and deleted, undone (D220); the map before and after a river at three zooms: only its water differs (D226); a country drawn round Portugal out over the Atlantic on a layer ending at the coast: its border along the coastline and none at sea, the same in an SVG frame (drawn by the browser it is the frame), none at the coast, as drawn over the sea, its land carrying on over the sea from the drawing tools (its colour there, the switch in its panel too), undone (D221); two countries on the plain north of the Black Sea: a buffer zone 100 km either side of their border to nobody from a click beside it, undone; an advance of 200 km from a click on the neighbour's land, shown on the map while the prompt asks, in a new event named for it, the land within the distance taken and the land beyond it not, undone (D222); a country with three cities divided by a click: the dialog with its cities, the zones on the map, one city left out, the two others' zones taking all of its land, undone (D223); every slider earns its place (D267: the water's mark where the last land goes under, a clear sky a hothouse with its seas, no plants in the picture, the chain and what changed, little water a cold dry world with small seas); a preset for each kind of world (D268: offered in order by what each gives; a scorched world, an airless one of dark grey rock, a lava world with one face molten; the first calculation's presets as they were); a planet's data kept with the project (D269: worked out once and its file kept; the app closed and opened again, the planet read back with no stage of it run and the same checksums; said in the Studio; a place's card by month); the map uses the foundation (D271: a new planet's map seen as from space, green land and blue sea, with rivers, on screen and in an exported frame; a frozen planet's map all ice, no open water, no rivers; a scorched one's with no sea or rivers; an airless one's with nothing bluish on it); the test of this computer for detailed planet maps (D272: from the Help menu in its quick form, what it timed, two pictures not blank, the results to copy, the project untouched); plates and volcanoes in the Studio (D274: drawn over the picture in their colours, most of it clear, said in words, not offered at an earlier moment); the rock at the surface in the Studio (D275: its layer in a geological map's colours, its words, today's alone at an earlier moment); today's land in detail (D277: a planet map's button, its progress, the map drawn from the relief at 4,096 × 2,048, its close-ups at about 5 km over its highest ground, kept with the project, an earlier moment from the history, undone; D279: its ground made by itself, today's colours its ground's at 4,096 × 2,048 and the close-ups in them, the earlier moment the foundation's; D282: its lakes laid flat into today's heights; D285: High offered beside Standard, made finer from Standard's with the time left, the map then drawn from it at 2.5 km in its ground's colours, its close-ups finer, kept apart) |

Checked by hand: 4K and 8K exports; the unzipped package starts and works; requests from other hosts are refused.

## The planetary engine's model card (Stage 14.11, D162)

What each model of the planetary engine is, what it rests on, what it was calibrated on, and where it is wrong (the
Earth-like validation in numbers: `docs/PLANET_VALIDATION.md`, made by `bench/planet.bench.ts --validate`). Physically
based: from conservation laws and physical relations, with measured constants; empirical: relations fitted to
observations; diagnostic: worked out from other fields, not evolved.

| Model (code; record) | Kind | Calibrated on | Holds for | Known errors |
| --- | --- | --- | --- | --- |
| Star, orbit and planet (`model/physics.ts`; D152) | Physically based: main-sequence relations, Kepler, a grey greenhouse | The Sun, the Earth, Mars and Venus | Main-sequence stars 0.08 to 20 suns; rocky planets | One grey atmosphere; the habitable zone's edges approximate |
| Sunlight (`climate/insolation.ts`; D152) | Physically based (Berger) | Exact | Any orbit, tilt, tidal locking, two stars | None known |
| Plate tectonics (`tectonics/`; D153, D154, D166, D170) | Kinematic with physically motivated driving (slab pull, ridge push); GDH1 age-depth; Airy isostasy; plates run 200 Myr before a history begins | The Earth's plate speeds, crust, age-depth relation, sea floor ages and its sea's level over 500 Myr | Moving plates, a stagnant lid, plates in bursts, qualitatively | No mantle convection; at preview 2.3 % of the surface above 2 km on the validation's planet (about 1 % of rock on the Earth); the standard level makes two to four times the Earth's new sea floor; 4 to 8 % of the floor older than 180 Myr; continents thin slowly; volcanic islands narrower than a cell; histories sensitive to small changes (D164) |
| Landscape (`surface/`; D155) | Physically based laws, calibrated constants: stream power solved implicitly, creep, conserved sediment | An Earth-like rate of wearing down | Steps of millions of years on cells of 100 km and more | No glaciers carving; local rather than flexural rebound |
| Temperature (`climate/ebm.ts`, `climate/currents.ts`; D157, D159, D165, D168) | A seasonal energy balance (physically based) with the sea's heat transport, the winds' along the parallels, each cell's land on its own, kept snow on ice sheets; two calibrated corrections for the surface's own balance; started from the year's balance and run until settled (D168) | The Earth's zonal means, 22 stations, Antarctica's plateau; sixty-year runs | Planets with air, any orbit and rotation | 3.4 K root-mean-square error at stations (5.4 before D165); within 0.2 K of its own settled state; winds only along the parallels, so east coasts' winters too mild (Chicago's January +5 °C against −5) and western Europe's summers too cool (Paris's July 16 °C against 21) |
| Winds, rain, currents (`climate/hydroclimate.ts`; D158, D159, D165) | Diagnosed winds, physically motivated moisture transport with empirical rates, evaporation by the air's humidity deficit | The Earth's deserts, rainforests, monsoons, rain shadows, currents; 22 stations, the land's rain at 30-55° N, the share of dry climates | Earth-like circulations, slow and fast rotators, tidal locking qualitatively | The deep tropics too wet (Singapore 4,250 mm against 2,300) and the planet's mean high (1,300 mm against 1,000); northern India's monsoon too dry (Delhi 80 mm against 800); a city in a mostly-sea climate cell takes the sea's rain (Cairo 290 mm against 25); narrow ranges' rain shadows weak |
| Water (`water/hydrology.ts`; D159, D166) | Physically based routing (Priority-Flood, Fill-Spill-Merge) with empirical evaporation (Hargreaves, Budyko-Fu); straits and outlets narrower than a cell | The Earth's water budget and lakes | Any land, with or without sea | Runoff as measured (38,600 km³ a year against 40,000); on the Earth's land fresh lakes 51,800 km³ and salt 7,700 against 91,000 and 85,000: the deep lakes narrower than a cell, the Caspian joining the sea, plateau basins keeping shallow lakes |
| Ice (`water/ice.ts`; D159) | Physically based flow (shallow ice, Glen's law) with empirical melt (degree days) | Vialov's profile; Greenland and Antarctica's balance | Ice sheets on land on coarse cells | Domes 18 % thick against the analytical profile at 480 km cells; ice ages grow less ice at coasts than before D165 (land's own, warmer summers) |
| The sea's level (`water/sealevel.ts`; D159) | Physically based: conserved water over the heights | Exact | Every picture of a history | The history's own steps keep the set share of sea (only the pictures follow the volume) |
| Past climates (`climate/paleo.ts`; D159, D167) | The same models, coarse and quick | As above; a picture of today against the full stages | Erosion's rain and the ice on land over a history; each picture's biomes, temperatures and rain | Every 50 Myr for the history; a picture's own on demand, the same biome as the full stages on 80 to 86 % of the land (no lakes or wetlands); ice from a volume-area scaling, not the flow |
| Biomes (`life/biomes.ts`; D160) | Empirical classifications (Köppen-Geiger by Peel et al.; Whittaker by aridity) | Fifteen reference stations; the Earth's belts | Any climate the engine makes | Inherit the climate's errors: on the Earth's land A 20, B 30, C 14, D 18, E 18 % against 19, 30, 13, 25, 12 (B 42 % before D165) |
| The land's colours (`life/earth-colours.ts`, the `palette` stage; D273) | Empirical: measured from the Earth as photographed (Sentinel-2 cloudless) where NASA's land cover agrees with the engine's kind of land, against the engine's own climate over the Earth's land; per kind of land a mean colour and a straight-line fit on seven figures of the climate (ridge regression), held to the kind's own range | On blocks of the Earth left out: 93 % of the colours' variety where the kind of land is right, 76 % on all wild land (the biomes' colours before: 78 % and 62 %) | Planets of the second calculation with life; any climate is held to the colours each kind of land has on the Earth | Inherit the climate's errors (the Caucasus steppe brown, the Congo pale); one colour over a foundation cell; Mediterranean woodland not measured (too few cells) |
| Bare ground's colours (`life/rock-colours.ts`, used by `detail/ground.ts`; D280) | Empirical: measured from the Earth as photographed where NASA's land cover says the land is bare, by steepness (the mean slope to the eight neighbours about 10 km away) and by rock (the Global Lithological Map), each rock's part beyond its slope's; applied as factors over the kind of land's own colour | On the Earth's wild land with the Earth's own rock: 60 % of the colours' variety explained against 59 % without, mountains nearer (Armenia's error 57 to 47, the Himalaya's 69 to 62), western North America a point further | Planets of the second calculation coloured by the Earth's measures (D273), as much as plants leave the ground bare; flat ground's paleness only where the land is very dry | One scale of steepness; the rock read smoothly over the foundation's cells; no sand seas, salt pans or dark desert pavement yet; the rock's part small on the Earth |
| Plate boundaries and volcanoes (`tectonics/features.ts`; D274) | Diagnostic from the history: boundaries named by the engine's own rules from the plates' rotations, on a plate map cleaned of what is smaller than a cell; arcs' volcanoes at the engine's own arc distance; hotspots' volcanoes carried with their plates | Ridges and trenches' lengths (the test planet's 76,600 and 68,300 km against the Earth's about 65,000 and 61,900); arc volcanoes 64 to 167 km from their trench; chains older away from their plume | Planets whose plates move; a stagnant lid's plumes one volcano each | As fine as the history's cells (220 km): the lines are smoothed, not resolved finer; old boundaries are not lines |
| The rock at the surface (`tectonics/rocks.ts`; D275) | Rules from what each place's crust has been through (followed back with its plate over 200 Myr), calibrated on the Earth's lithological map (GLiM) | Earth-like planets 66 to 76 % sedimentary, 9 to 13 % metamorphic, 5 to 11 % plutonic, 3 to 5 % volcanic (the Earth's 71, 14, 8, 7) | Any history | Flood basalts only from timeline events; loose ground is the ground cover's (step 13); on the foundation's cells |
| The relief at 5 km (`detail/lem.ts`, `detail/relief.ts`; D276) | Physically based landscape evolution (stream power with deposition: Yuan 2019; implicit: Braun and Willett 2013; Priority-Flood; isostasy) over uplift from today's plate boundaries, held to the foundation's means; the crust's grain by rock and the volcanoes' sizes are rules | The test planet's ice-free land at 5 km: 67, 86, 98 % under 1, 2, 5 % slope (the Earth's 71, 83, 95); a belt and an interior against the Himalaya and the Siberian plateau | Planets with a history; worlds with no water keep the start | Coasts and islands short of the Earth's (82 land masses over 1,000 km² against 223); the deep sea floor smooth; plateaus' edges dry where the climate is coarse |
| Explanations (`explain.ts`; D161) | Diagnostic: words from the fields | — | Today's planet | The circulation named by rules of thumb (latitude, upwind ground) |

## The planetary engine's performance (Stage 14.11, `bench/planet.bench.ts`)

One thread, the development container, the Earth-like preset over 500 Myr (D162):

| Level | History | Sunlight | Climate (temperatures + rain) | Water and ice | Biomes | Cover (1024 × 512) | An edit of the air | An earlier moment (D167) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5 (preview, 240 km cells) | 6.9 to 7 s (4.8 to 5.5 before D170's 200 Myr spin-up) | 0.01 s | 0.6 to 1.1 s (0.3 to 0.7 + 0.35 to 0.4) | 0.13 to 0.28 s | 0.02 s | 0.15 to 0.18 s | 1.1 s (2.35 before D168) | 0.3 s |
| 6 (standard, 110 km) | 31 s (23 to 25 before D170) | 0.01 s | 0.6 s (0.3 + 0.3) | 0.29 s | 0.04 s | 0.16 s | 0.84 s (2.2 before D168) | 0.25 s |

Budgets (plan 8.4): history settings at preview in a few seconds (met); simulating at standard under a minute (met);
climate settings within 0.5 s: in the interface the climate's months are shared among the workers (D168), so a change
of the air reaches its temperature and rain pictures in 0.5 to 0.55 s at the preview level with three workers in this
container once they are warm (0.8 to 1 s for the first changes; 1.05 to 1.4 s before D168), and its land seen from
space 0.2 to 0.3 s later (its water and biomes after it). Where the time goes:
the history's tectonic steps 60 % of it at preview and 80 % at the standard level (two-sevenths of them the 200 Myr
the plates run before its first moment, D170), its past climates a quarter at preview. An earlier moment's biomes and picture
(its climate worked out, then drawn at 1024 × 512) are made in a worker when first shown, the pictures of a history
shared among the workers.

## Performance, 19 November 2026 (`bench/render.bench.ts`; large-scale runs with the new transitions)

The benchmark projects rebuilt (`bench/make-fixtures.ts`: Earth 242 with 1,623 parcels, Heavy with 500 border changes
and 10,845 parcels, Random 1000 with 24,504 parcels), Chrome in software (no graphics card, four shared processors),
1920 by 1080. Milliseconds a frame (median; the slowest tenth in brackets). 60 frames a second is 16.7 ms.

| Step | Earth 242 | Heavy | Random 1000 |
| --- | --- | --- | --- |
| A click that changes nothing | 17 (23) | 17 (26) | 14 (15) |
| Choosing a country | 17 (22) | 22 (29) | 21 (25) |
| Moving the whole world | 10 (13) | 11 (14) | 20 (23) |
| Zooming | 17 (97) | 22 (99) | 18 (96) |
| Moving a region | 9.2 (16) | 8.4 (12) | 6.5 (8) |
| Moving close in | 7.2 (9) | 6.6 (9) | 6.7 (14) |
| Moving very close in | 6.6 (8) | 6.7 (11) | 6.4 (9) |
| Dragging the timeline, 25 years a frame | 10 (12) | 109 (137) | 193 (229) |
| Dragging the timeline, a year a frame | 9.0 (10) | 16 (51) | 39 (99) |
| Dragging the timeline, a month a frame, close in | 8.3 (10) | 8.4 (19) | 16 (20) |
| A brush stroke | 31 (70) | 45 (55) | 126 (143) |
| Playing a shot, still camera | 10 (15) | 93 (119) | 157 (250) |
| Playing a shot, moving camera | 62 (91) | 246 (318) | 252 (345) |
| Export, 1080p, PNG | 116 | 159 | 225 |
| Export, 1080p, MP4 (H.264) | 42 | 91 | 115 |

Moving the map, zooming and stepping the date a year at a time are within a frame or two on every project; a zoom
step in ten redraws the picture at the new size (about 100 ms). What is slow is what redraws the whole map of a heavy
project at once: dragging the timeline 25 years a frame, playing through its changes, the moving camera.

**Branches and tidying (D150, D151), on the heavy project** (500 events, 10,845 parcels, 127,282 border sections;
Node in the development container). Making a branch at its middle year: 3 ms; compiling the branch's history: 22 ms
(the main timeline's: 29 ms); an event of the shared history moved: each timeline follows it change by change in
about 1 ms. With a tenth of the events (50) deleted, tidying took 135 ms and made 474 parcels whole, taking away
597 border sections and 353 points; the parcel map stays valid.

**Every change animated (D136, D137), measured for the first time.** The heavy project's thousand years played in
ten seconds has about a hundred changes under way in every frame, covering the whole view:

| Shot | Before | After (D139) |
| --- | --- | --- |
| Heavy, every change animated, clean look | 2,855 (3,826) | 585 (721) |
| Heavy, every change animated, Blitz look | 3,420 (4,896) | 815 (1,166) |
| Random 1000, every change animated, clean look | 386 (573) | 314 (434) |
| Random 1000, every change animated, Blitz look | 451 (918) | 328 (532) |

At the pace of a film (the heavy project's thousand years in 100 seconds: eleven changes under way at once, five
starting each second) a frame takes 62 ms in the clean look and 84 ms in Blitz; in 30 seconds (36 under way) 299 ms.
Where the rest goes (a profile at the film's pace): the changes themselves are now a few milliseconds; two thirds
is the browser painting again every country and border that reaches into the rectangles round the changes, which
on this project is half the frame. On a computer with a graphics card the browser paints several times faster than
here. Since then only the strip each front has crossed since the frame before is drawn again (D140): 7% of the
frame instead of half at the film's pace, 56 ms a frame in software (the time left is in handing whole pictures to the
canvas, which a graphics card does not pay).

**Stress sessions on the build with D136 to D144** (`bench/stress.ts`: random work in the real interface with the
app's verify mode on, so everything worked out from what was there before is also worked out afresh, and every
tenth step the picture on screen is compared with one drawn afresh). None failed; no picture differed.

| Session | Steps | Pictures compared | Frame, median (slowest tenth) | Memory, start to end |
| --- | --- | --- | --- | --- |
| Earth 242 | 300 | 30, none differ | 16.7 (51) ms | 232 to 222 MB |
| Heavy (11,028 parcels, 507 events) | 300 | 30, none differ | 23.7 (177) ms | 288 to 339 MB |
| Random 1000 (25,098 parcels, 1,009 events) | 300 | 30, none differ | 25.8 (276) ms | 365 to 404 MB |
| Earth 242, a computer four times slower | 250 | 25, none differ | 47 (314) ms | 139 to 222 MB |
| Earth 242, twice the pixels, Equal Earth | 250 | 25, none differ | 22.7 (142) ms | 211 to 245 MB |

(The sessions draw, undo, move events and step through time: memory on the two large projects grows with the
strokes made, about 0.15 MB a step; on Earth 242 it does not grow.) The animated shots measured again
on this build: Heavy 625 ms (clean) and 826 ms (Blitz), Random 1000 330 and 320 ms: as after D139, within the
machine's noise, so minding the land (D142) and the bowed borders (D144) cost nothing where they are not used.
The frames a second on a real computer can be read in Settings (D143).

The slowest single frames of those sessions are zoom steps (on the computer four times slower, one of five seconds).
A profile of eighty zoom steps alone: 30% is the browser drawing kept pictures at their new size, 22% its other own
work, 6% collecting memory, 4% finding where names sit (`signedDistance`); nothing else of the app's own is above
1%. Nothing there to make faster in the app's code: a zoom step's cost is the browser's painting, done by the
graphics card where there is one.

## Performance in the improvement pass (measured 18 November 2026, `bench/render.bench.ts`)

The benchmark projects rebuilt with `bench/make-fixtures.ts` (Earth 242 and Heavy), Chrome in software, as below.
Milliseconds a frame (median; the slowest tenth in brackets). "Before": the build with Stages 8–11 and the import
work (commit ac7bfd8); "after": names placed quickly while a shot plays (D125).

| Step | Earth 242 before | after | Heavy before | after |
| --- | --- | --- | --- | --- |
| Playing a shot, still camera | 9.9 (12.6) | 10.1 (13.9) | 85.5 (162) | 81.9 (125) |
| Playing a shot, moving camera | 56 (84) | 62 (93) | 259 (324) | 268 (339) |
| Dragging the timeline, 25 years a frame | 14.5 | 13.9 | 119 (240) | 107 (197) |
| Dragging the timeline, a year a frame | 8.9 | 9.0 | 13.6 | 15.0 |
| Export, 1080p, PNG | 90 | 89 | 141 | 139 |
| Export, 1080p, MP4 (H.264) | 38 | 38 | 74 | 73 |
| Export, 1080p, WebM (VP9) | 39 | 53 | 90 | 77 |
| Export, 4K, MP4 (H.264) | 101 | 158 | 192 | 163 |

Exports are drawn the same way in both builds: their two columns show how much the encoders' speed varies from run to
run in this container (software encoders sharing four processors). A video frame costs about half a PNG frame at
1080p (no PNG to encode; the encoder works beside the drawing). Against the
second optimisation stage the moving camera on the heavy project is slower (94 then, 259 now): the projects were
rebuilt and Stages 8–11 draw more (terrain and land masks), and a moving camera redraws everything each frame; the
user's shots keep the camera still (D34). Where the time goes in the heavy project's still shot (a profile): a
quarter in laying whole pictures on each other (each territory layer painted in a buffer, trimmed to the land, laid
on at its opacity; the coast's band and the borders the same), a third in the browser's own drawing, a sixth in
placing names. The next step for frames that cross many changes at once.

## Performance after the second optimisation stage (measured 17 November 2026, `bench/render.bench.ts`)

Chrome in the development container, **drawing in software (no graphics card)**, map area 1360 x 843. Times are
milliseconds per frame, the whole cost of a step until the page is idle again (median of 40 steps). "Before" is the
build before this stage (commit 4db4bb8, Windows run 37), measured with the same tool on the same projects straight
before "now" (the container's speed drifts by a tenth or two over a day, so the two columns belong together). A
real computer with a graphics card should be faster, a screen with more pixels slower; Settings shows the time on
the user's machine.

Benchmark projects (`bench/make-fixtures.ts`): **Earth 242**: today's 242 countries with 1:10m coasts, 30 events;
**Heavy**: 128,000 border segments, 11,000 parcels, 500 events, about 12 events crossed per step of 25 years;
**Random 1000**: 1,000 overlapping random territories, 24,500 parcels, 1,000 events, changes animating at almost
every date.

| Step | Earth 242 before | now | Heavy before | now | Random 1000 before | now |
| --- | --- | --- | --- | --- | --- | --- |
| A click that changes nothing on the map | 17 | 14 | 26 | 15 | 26 | 12 |
| Choosing a country | 16 | 14 | 23 | 21 | 32 | 17 |
| Moving the map, whole world | 20 | 8.5 | 26 | 8.8 | 26 | 18 |
| Moving the map, a region (zoom 3.5) | 22 | 7.3 | 34 | 7.3 | 29 | 5.1 |
| Moving the map, close in (zoom 7) | 16 | 4.9 | 15 | 5.2 | 20 | 5.1 |
| Moving the map, closer (zoom 13) | 32 | 5.1 | 14 | 5.2 | 22 | 5 |
| Moving the map, very close in (zoom 19) | 24 | 4.8 | 15 | 5.7 | 22 | 4.9 |
| Zooming (each step) | 38 | 20 | 55 | 25 | 32 | 22 |
| Moving the map in Equal Earth, whole world | 168 | 11 | 209 | 10 | 244 | 5.8 |
| Moving the map in Equal Earth, a region | 190 | 7.2 | 183 | 6.3 | 219 | 5.1 |
| Dragging the timeline, a year a frame | 9.2 | 7.1 | 33 | 13 | 42 | 27 |
| Dragging the timeline, a month a frame, close in on a region | 7.4 | 7.3 | 10 | 7.6 | 38 | 14 |
| Dragging the timeline, 25 years a frame (a dozen events crossed in each) | 8.9 | 8.3 | 196 | 89 | 244 | 151 |
| Stepping day by day | 8.8 | 7.9 | 12 | 9.5 | 42 | 37 |
| A brush stroke (the kernel, history and the redraw) | 72 | 29 | 85 | 37 | 188 | 120 |
| Playing a shot, still camera | 8.9 | 8.8 | 102 | 84 | 136 | 117 |
| Playing a shot, moving camera | 61 | 33 | 136 | 94 | 112 | 110 |
| Export, 1080p, per frame | 100 | 87 | 264 | 127 | 252 | 171 |
| Export, 4K, per frame | 241 | 206 | 545 | 269 | 483 | 305 |
| Export, 1080p, eight layers of each frame | 215 | 182 | 502 | 300 | 458 | 298 |
| Opening the project | 2.9 s | 1.9 s | 5.1 s | 2.7 s | 5.9 s | 3.5 s |

**A computer four times slower** (`bench/stress.ts --throttle 4`, 150 random steps, the heavy project; milliseconds
for the whole action, before and now, measured one after the other):

| Action | Balanced before | now | Fastest before | now |
| --- | --- | --- | --- | --- |
| A frame, median over the session | 132 | 56 | 92 | 46 |
| A brush stroke | 344 | 159 | 352 | 146 |
| Undo | 312 | 182 | 299 | 172 |
| A border point moved | 229 | 90 | 256 | 96 |
| Moving the map (ten frames) | 1,484 | 562 | 844 | 345 |
| Zooming (eight frames) | 769 | 448 | 544 | 381 |
| Dragging the timeline (twelve frames) | 1,794 | 922 | 1,993 | 904 |
| A jump in time | 498 | 339 | 455 | 355 |
| The whole session of 150 steps | 113 s | 62 s | 96 s | 56 s |

**Stress runs** (`bench/stress.ts`, verify mode on, the map compared with a fresh drawing every ten steps): thirteen
sessions of 160 to 300 random steps on the three projects, among them three on a screen twice as dense, one that
starts in Equal Earth, one of timeline drags and jumps only and one of zooming and moving only; and 150 steps on a
computer four times slower in both presets. No difference found, no error, and memory level after the first hundred
steps (about 200 MB on Earth 242, 270–310 MB on Heavy, 400 MB on Random 1000). One session did report a difference
(0.17% of pixels along every coast, on the dense screen): the check was comparing two levels of coast detail, both
within the tolerance (D69); with the fresh picture's geometry prepared for the same zoom the pictures are the same.

What still takes time, in order of what it would give:

1. **Changes of territory over large parts of the map in one frame**: dragging the timeline across a dozen events a
   frame, and playing a shot that does (Heavy and Random 1000: 85–150 ms a frame). Half of what is left is filling
   the changed territory again (a graphics card takes most of that); the rest is joining each changed owner's
   parcels into one outline, and finding the place for the name of every country whose land changed (a quarter of
   a frame of such a shot).
2. **Shots in Equal Earth or Natural Earth whose camera moves east or west, while they play**: every shape changes
   with the middle meridian, so each frame prepares the map again (130–210 ms a frame on these projects), as their
   export does by design. Framing such a shot by hand no longer costs this (D67: 5–11 ms a frame, with the map
   straightening a little when it comes to rest).
3. **Zooming without a graphics card**: showing the kept picture at another size is the browser's dearest copy
   (about 15 ms a frame at this size), and every three quarters of a level the picture is drawn whole (50–130 ms on
   the heavy project). Geometry is no longer prepared again in the middle of zooming in (D70).
4. **A world view with a thousand names on screen** (Random 1000: 18 ms a frame while moving): the names are placed
   and drawn again in every frame.
5. **Opening**: about half is now the kernel preparing its map (the order of borders around every point, areas),
   the rest the first picture.
6. Exports with a moving camera draw every frame afresh by design; encoding a frame (about 110 ms of processor time
   at 1080p) is what an export of a simple map waits for, on as many processors as the computer has.

### The first optimisation stage, for the record (measured earlier on 17 November)

Before that stage the map of today's 242 countries took 249 ms for a frame that changed nothing, 325–3,100 ms a
frame to move, 224 ms to step through time, 0.7 s for a brush stroke and 730 ms for an exported 1080p frame. The
table as measured then (the benchmark projects were rebuilt since, so its last three columns are not to be compared
with the table above):

| Step | Earth 242 before | Earth 242 now | Heavy now | Random 1000 now |
| --- | --- | --- | --- | --- |
| A click that changes nothing on the map | 249 | 17 (the map itself 3) | 18 | 18 |
| Moving the map, whole world | 325 | 20 | 22 | 22 |
| Moving the map, a region (zoom 3.5) | 517 | 20 | 36 | 24 |
| Moving the map, close in (zoom 13) | 522 | 31 | 16 | 14 |
| Moving the map, very close in (zoom 19) | 3,107 | 32 | 14 | 15 |
| Zooming (each wheel step) | not measured | 35 | 53 | 31 |
| Scrubbing through time | 224 | 7 | 166 | 218 |
| Scrubbing between events (nothing changes hands) | not measured | 8 | 9 | 38 |
| A brush stroke (the kernel, history and the redraw) | 693 | 40 | 71 | 151 |
| Playing a shot, still camera | 212 | 7 | 78 | 97 |
| Playing a shot, moving camera | 1,120 | 52 | 127 | 103 |
| Export, 1080p, per frame | 730 | 92 | 248 | 216 |
| Export, 4K, per frame | 2,288 | 203 | 493 | 438 |
| Export, 1080p, eight layers of each frame | 3,935 | 192 | 426 | 409 |
| Opening the project | 3.2 s | 3.1 s | 5.0 s | 6.3 s |

The earlier figures below are from before this stage (16 November, `test/perf.bench.ts`: kernel, saving, file size).

## Performance (measured 16 November 2026, development container, `test/perf.bench.ts`)

Random overlapping territories, each with its own dated event; 40 countries.

| Territories | Parcels | Border segments | Stroke | Save | Recompile after an edit | File |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | 263 | 8,223 | 23 ms | 2 ms | 1 ms | 1.9 MB |
| 300 | 2,160 | 28,322 | 86 ms | 4 ms | 7 ms | 6.7 MB |
| 1,000 | 24,504 | 130,367 | about 0.4 s (1.75 s before the engine redesign); the first edit after opening about 1.3 s | 11 ms | about 50 ms | 35 MB |

Adding all 242 of today's countries (98,000 points) takes about 5 s.

Before this stage the same 300-territory project took 135 ms per stroke and 124 ms per save, and its file was 232 MB;
recompiling the 1,000-territory history took about 800 ms after every edit.

(Since then: face assembly works only around an edit, D48, and rendering is covered by the table above.)

## Known bugs and limitations

1. **Not yet run on the user's PC.** The tests run on a Windows machine in GitHub Actions; the installer and the
   launcher have not yet been tried by the user.
2. **Coastline detail.** The finest basemap detail is 1:10m (about 200 m); street-level coasts (OpenStreetMap) are not
   included. With the terrain on and its finer heights, close in (a city) the heights draw the coast to about 30 m
   (D176); offline, or where a height tile is missing, Natural Earth's coastline is used. Areas in the inspector
   include parts clipped away at the coast.
3. **Large maps** (done in the optimisation stage, see Performance): what still takes time is listed there.
4. **(Fixed 18 November 2026) Two animations meeting.** Where two simultaneous animated changes touch, their
   shared border is now shown only where the fronts make the owners on its two sides differ (D126); it was drawn
   throughout. In the same fix, borders inside an advancing front from a border are no longer a mesh of lines.
5. **Animation taking over another animation.** When a change starts while an earlier one is still animating the
   same area, the earlier one is shown at its end. (In shots that animate every change, such as "+ Whole history",
   a change now ends before its land changes hands again, D128; this remains for changes recorded with animations
   of their own that overlap.)
6. **Event groups are made by hand** (D8). Automatic groups, such as "every event that changes this world", are not
   built; tell me if they would help.
7. **(Fixed) A control or occupation layer can be drawn hatched** (stripes, crosses or dots in its owners' colours,
   D88) instead of as a second fill over the political layer.
8. **(Fixed) New layers and alternative versions are named in the app's own dialog** (the desktop app has no browser
   prompt); deleting still asks with the system's own small confirmation box.
9. **View memory is per browser** and is lost if the app's port changes.
10. **(Fixed 17 November 2026) Outlines under firm snapping.** Thought to be a face-assembly fault; it was two others
   (D39): `netPath` kept cancelled back-and-forth steps (the far side of a border could count as inside), and firm
   snapping could leave new borders crossing old ones (silently). Both fixed; an outline that cannot be joined
   cleanly is retried with gentler snapping, and only refused if even the finest fails.
11. **Backups hold the project file.** Uploaded pictures and videos are kept in the project folder's `assets`,
   named by their content and never deleted, so a backup restored in its folder has every picture it used; a
   backup file copied elsewhere on its own does not carry them (copy the whole project folder). Border drafts
   (unfinished border-pen lines, `drafts.json`) are working notes and are not in backups.
12. **(Mostly fixed) Characters' looks**: icons (a ship, an airliner and others, turned the way they travel) or
   pictures, units in their country's colour with arrows of advance, and trails in shots. Placements made inside an
   event are removed from the character's panel.
13. **"Changes over time" reads one layer** (the one being drawn on) and compares the start and the end of the period.
14. **The export size is an estimate** from one frame of each chosen layer, drawn small and worked up (D69; checked
   to be within a factor of 2.5 of a real export; usually much closer).
15. **A shot in Equal Earth or Natural Earth, while its camera is framed by hand**, keeps the middle meridian it had
   and straightens a little when the pointer rests or lets go (D67): what is shown at rest is what is exported.
16. **(Fixed 18 November 2026) Flat maps after reopening a project.** A project opened again rebuilt the parcel
   maps of round maps only, so working on a flat (city) map after restarting the app failed with "No parcel map for
   map space…". Every map's parcel map is now rebuilt (`flat-maps` test: a flat map and what was drawn on it, after
   reopening).

## Defects found and fixed in the testing stage (0.2.0)

| Defect | Severity | Fix |
| --- | --- | --- |
| An outline enclosing no area, folding back or crossing itself could repaint the whole world | Data | Out-and-back segments no longer seed the fill; every paint is checked against the area its outline encloses and refused cleanly otherwise |
| Territory commands accepted a layer from another world, or a missing event or owner | Data | Validated before anything is written |
| History Health's problem list could be read out of date | History | Always recompiled before it is read |
| Opening a damaged project showed nothing; no way back from inside the app | Recovery | Plain message and recovery from the newest healthy backup; damaged files kept |
| Separate export passes did not stack back into the full picture with several layers | Export | One drawing order everywhere: all fills, all borders, labels |
| Wheel zoom jumped away from the cursor (up to half the planet at world scale) | Navigation | Correction pan direction fixed, iterated to 0.01 px |
| Project files grew by about 1 MB per stroke on large maps (every coastline relabelled) | Storage | Split-identity optimisation (history proved identical), compressed undo history |
| Saves slowed to over 100 ms | Storage | As above |
| Recompiling history took about 0.8 s after every edit on large projects | Performance | Cached parcel family tree; overlap checks indexed by land |
| Background and grid passes reconstructed territory they never draw | Export speed | Skipped |
| Kernel face changes did not advance its revision counter | Latent | Fixed (caches rely on it) |

## Session log

| Date | Work | Commits |
| --- | --- | --- |
| 15–16 Nov 2026 | Stage work from an empty folder: time system and kernel; world model, engine and commands; data service; interface; end-to-end fixes; documentation (0.1.0) | `2a564fc` → `0966b07` |
| 16 Nov 2026 | Testing and refinement: scenario, geometry, world, recovery, camera and A/B tests; second interface test; benchmark; 11 defects fixed; performance work (0.2.0) | `6a3c64a` → `343d84c` |
| 16 Nov 2026 (3rd) | The user's first feedback round (14 items) and the engine redesign; two kernel defects fixed | `aca87e0` → `db6423b` |
| 17 Nov 2026 | The user's second feedback round (12 items): labels, add into a country, characters, corrections from the date drawn, changes over time, still camera, advancing front, draggable texts, graphic as the box, export choices and size | `6525557` → `83c103a` |
| 17 Nov 2026 (4th) | Second optimisation stage: history, snapshots, borders and names brought up to date from what was there; animated changes redrawn only in their own area, and stepping into, out of and between them too; exports drawn frame from frame; kept pictures with room around the frame, holding the repeating map, one picture while zooming; Equal Earth and Natural Earth keep their meridian while moved; Chrome's canvas copies and closePath avoided; the database writes the snapshot; weight-limited caches; a verify mode and a random stress run; six defects fixed (D55–D70) | `ef62f20` → `ea7df4a` and the commit after it |
| 17 Nov 2026 (3rd) | Optimisation stage: kernel faces rebuilt around an edit, engine states per stretch, the renderer rewritten on sheets and blocks, carried pictures, live and full interface updates, browser-encoded exports, patched redraws after edits, the Settings button; benchmark projects and tools; four defects fixed (D48–D54) | after `c9bdc89` |
| 17 Nov 2026 (2nd) | Firm-snapping kernel defects (D39), cities (D40), trails; the third feedback round: grey borders and "+ Layer" fixed, choosing several, right-click menus, groups, bulk delete, cities under countries, labels apart, border eraser, flat maps (D41–D44) | `ed163e3` → latest |
| 16 Nov 2026 (2nd) | Package installs work; Natural Earth basemap (land, lakes, coastlines, present-day borders guide), land export pass, data sources dialog and export credits; coastline clipping with land-aware labels; real React types (D4 reversed); desktop app, Windows installer and Windows test run (D2 reversed); Windows fix; event groups and the first file-format upgrade | `071deac` → `9004a90` |

## Next priorities (18 November 2026, Stages 10 and 11 done; improvement pass)

1. The user tries the latest installer: Stages 8 to 11 and the improvement pass (history played in the working view,
   videos, borders imported from files, a shot of the whole history, layers' opacity and border width, each layer as
   its own pass, the globe that turns, the advancing front and two changes meeting drawn right) and reports back;
   Stage 12 waits for the go-ahead.
2. The improvement pass goes on: playing shots and dragging the timeline through many changes on large projects
   (the slowest steps measured; GPU compositing is the next big step, D125); two recorded animations overlapping on
   the same land (known limitation 5).
3. The globe in the working view, if wanted (the drawing tools work in a flat map's terms), and a choice of light
   and air for it.

## Next priorities (18 November 2026, Stages 8 and 9 done)

1. The user tries the latest installer (Stages 8 and 9: terrain, rivers, the satellite look, close-up heights,
   conditions, disasters, heatmaps) and reports back; the next stages wait for the go-ahead.
2. Arrival-time fields for fronts (slowed by mountains and water), now that terrain is there.
3. Space maps (still wanted, D38).

(D1, reversing to the deck.gl renderer, is moved to when terrain and fields arrive (Stages 8 and 9), which need the
graphics card: for territories, features and names the Canvas renderer is now fast enough (D48–D70).)

## Next priorities (after the second feedback round)

1. The user tries the second round (installer from the latest "Windows build and tests" run) and reports back. Space
   maps are still wanted (D38); maps of cities are not.
2. Characters: icons or pictures for markers, characters following events automatically.
3. Make face assembly incremental too (the first edit after opening a large map; Known bug 10 is fixed, D39). (Done in the optimisation stage.)
4. Reverse D1 (deck.gl renderer).
5. Space maps (still wanted, D38).

## Earlier priorities (first feedback round)

1. The user installs the desktop app from the GitHub Actions artifact (or runs `Start Map Maker.bat`) and reports
   what happens.
2. Examine face assembly under firm snapping (Known bugs 10); then make face assembly incremental too.
3. Reverse D1 (deck.gl renderer).
4. Finish Stage 2: split and merge tools, region picker, sub-national boundaries.
5. Finish Stage 3: custom event types, date comparison, dated border-point moves.
6. Stage 4: line, point and area layers, layer styles (hatching, outlines), relationships, lifespans.
