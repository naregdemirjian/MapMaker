# The timeline overhaul (planning; started 21 December 2026, D657)

The user (21 December): "Ok now I want you to design and plan a complete overhaul of the timeline. First tell me the
purposes of each timeline menu you have: timeline, storyline, table, and outline. Try to analyse the purpose, how
it will be used, and everything like that for each of them. Truly dive deep into the workflow, how it will all fit
in. How important it is."

**Part 1: what the four views are for. Part 2 (D658): the first design, with the user's periods. Part 3 (at the
end, D659): the second design, which replaces part 2's.** Nothing is built. It builds on the second attempt at the workflow (D656, `WORKFLOW_PLAN.md`: chapters,
one Organiser in every room, a page for every thing, History 70/30, the Timeline's map small in the corner).

Pictures (the Mongols example in the app at the user's size, 1,916 × 1,118; The fall of Kiev chosen; red numbers
mark what the text names): `research/timeline/today-1-timeline.jpg` to `today-7-history.jpg`, made with
`research/timeline/photos.cjs` and `mark.py`.

## The four views in one table

| View | The question it answers | Its job | When it is used | How important |
|---|---|---|---|---|
| **Timeline** (the tracks) | When? What happens at the same time? | placing events in time, seeing them side by side, steering the date | every working session, beside History | the most: the room's spine |
| **Story line** | How does the story run? | the story's shape and threads; a chart to show others | reviews; publishing | high for showing, medium for working |
| **Table** | What exactly? | every event's facts in rows: plan a list, check and change many at once, bring in and write out | the start of a project; tidy-ups | high in big projects, low in small |
| **Outline** | What is part of what? | the story's structure: a war holds campaigns, a campaign holds battles; read in order | structuring; finding the way back | medium (the idea is vital, its form thin) |

## Why the timeline matters so much

- **The map changes only through events.** Every change of land, name, border or place belongs to an event at a
  date: in the example 116 events hold 1,313 changes. Without the timeline the map is one picture; with it, a history.
- **The date drives every room**: History's map, the looks shown, the Presentation's shots (each plays a stretch of
  the timeline).
- **The timeline is the project's memory in time.** A project of "several dozen projects in one" is held together
  by when things happen: chapters are stretches of it, and finding old work starts with "roughly when".
- **History and the Timeline are a pair**: History makes what happens, the Timeline puts it in order. Today
  History's time is one strip under the map (picture 7: 1); in D656 History is the map with the timeline below
  (70/30), and the Timeline room the timeline with the map small in a corner.

## 1. The Timeline (the tracks)

**What it is.** Events as bars (lasting) and pins (one day) along a ruler of time, one track per group, names beside
or inside them; a red line at the date; the map's changes as ticks in a strip at the foot; the small map follows the
date. It zooms from millions of years to a thousandth of a second and plays history. (`components/Timeline.tsx`,
about 1,560 lines.)

**What it is for.**
1. **Placing events in time and changing their dates**: drag to move, drag an end to lengthen, "Move later events
   too", "Snap" to other events' ends.
2. **Seeing what happens at once**: across tracks (China while the west is invaded) and inside one (a battle inside a
   campaign).
3. **Seeing the shape of the story in time**: busy years and quiet ones, gaps, the order.
4. **Steering the date**: click a time, step from event to event, play; the map follows.
5. **Making events where they belong**: double-click on a track, or drag over empty time.
6. **Moving events between groups**: drag onto another track.

**How it is used.** In every working session, beside History: choose the next event, check its dates against its
neighbours, go and draw it, come back. Zoomed to the years in hand (1236 to 1244) while building; zoomed out to check
for gaps and crowding; the first place to look when coming back months later ("roughly when").

**Good today.** True to time at any scale; drag to retime; the date and the map follow; planned events (dashed:
nothing drawn into them yet); find; keys (F, Home); the changes strip.

**Wrong or missing today** (picture 1 and 2).
- One track can take most of the height while the others are squeezed: zoomed out, The western campaigns take 18
  rows, while most of China and the east (30 events) and the Four khanates are marks without names (picture 1: 1, 2).
- The track names are cut: "The wester…", "China and t…", "Four khanat…" (1: 3).
- The map's changes are ticks at the foot, not tied to the events that made them (1: 4).
- Zooming in with + keeps the middle of the view, not the date: from the whole history three clicks showed 1272 to
  1337 while the work was at 1240, only an arrow at the edge saying where it went; empty tracks keep their rows
  (picture 2).
- Every event looks alike: a great war and a death are the same small bar; nothing shows weight or how much land it
  moved.
- A longer event holds others one level deep only. No strip of the whole story while zoomed in.
- The small map takes half the left column (1: 5). No notes, no status; groups stand in for chapters.

**How important.** The most of the four: the room's spine and History's partner. About half or more of the time in
the room is spent here (a guess, not measured).

## 2. The Story line

**What it is.** The same events as stops on a line that splits where things happen at once and joins again. Lines:
one story, or one per group, per who takes part, per country (from its first land to its last, off the one it broke
from), per character (meeting where they are together), per branch (what-ifs, forking). Sections for ages; time even
or true; across, down, or wrapped onto rows; five looks (Night, Paper, Parchment, Metro, Blueprint) and about 65
settings; notes, words, pictures and lines placed on it; several story lines a project; saved as a picture or a
drawing at page sizes. Crowded stops gather into numbered ones when zoomed out. (About 4,600 lines of program, D377,
D378, D379, D623 to D652.)

**What it is for.**
1. **The story's shape and threads**: what runs side by side, where threads meet and part, its ages.
2. **Following one thread**: a country's life, a character's journey.
3. **Showing and publishing**: a handsome chart for a poster, a book, a slide.
4. **What-ifs** as forks.

**How it is used.** At the end of a stretch of work or in a review ("how does the whole read?"); when presenting
(choose a chart, a title, a key, save at a page size). Rarely for everyday editing, although stops can be dragged
(D626).

**Good today.** Handsome and tidy by itself; many kinds of lines read from the history with nothing to enter; placed
notes and pictures; designs; saving. The most worked-on view by far.

**Wrong or missing today** (pictures 3 and 4).
- Gathered stops hide most events: zoomed out, numbered stops ("2", "4", "5") with names cut and "+ 3" (3: 1); three
  steps in, still mostly gathered (4: 1). A view to read, not yet one to work in at size.
- Two jobs in one tab: a working view and a design studio for publishing. The design panel (16 groups of settings)
  takes the right column (3: 2) and its own tools sit on the view (3: 3).
- Even spacing by default: good to read, misleading for lengths (a setting makes it true).

**How important.** High for understanding the whole and for showing it to others; medium for daily work. Its
publishing side is presenting work, its reading side is timeline work.

## 3. The Table

**What it is.** Every event a row: drawn ✓ or planned, starts, ends, name, type, groups, who is involved, how many
changes (or "to draw"), shots (hidden at first); under the groups as chapters with their years and counts; sorted by
a column; name, dates and type changed in place; "Shift dates…"; a list read from a spreadsheet (CSV) and written as
one; a filter by name or who takes part. (About 340 lines, D242.)

**What it is for.**
1. **Planning the story as a list first** (from research, a book, notes), then drawing each event (D242's reason).
2. **Checking and changing many events at once**: types, dates, what is still to draw.
3. **Bringing in and writing out**: to and from a spreadsheet.
4. **Auditing**: sorted by changes (which events moved the most land, which none), by type, by date.

**How it is used.** At a project's start (bring in 100 to 300 events; they arrive planned); in tidy-ups ("every
battle a war", "what is still to draw"); coming back months later for the facts at a glance. In bursts; in a big
project indispensable.

**Good today.** Dense (about 38 events on the screen); the facts side by side; changes in place; spreadsheets in and
out; chapters fold.

**Wrong or missing today** (picture 5).
- Only names, dates and types change in place: not groups, who takes part, texts; no "change many" (D242 left it).
- The Groups column is empty in the example: the group is the heading (5: 2).
- No columns for status, notes, places, length; columns cannot be chosen or moved; no saved sorts or filters; no
  nesting (the Outline has it).

**How important.** Low in a small project, high in a big one: the only place to see and fix many events at once.
It has had little work so far.

## 4. The Outline

**What it is.** The events as a tree, chapter by chapter: each inside the shortest longer event that holds it (a war
holds a campaign holds a battle), in order of start; folds; drawn ✓ or planned; name and dates; the arrow keys move
and fold; a double-click renames; a filter keeps what it finds and what holds it. (About 210 lines, D247.)

**What it is for.**
1. **Seeing the structure**: what is part of what.
2. **Reading the story in order**, like a book's contents.
3. **Moving fast** through the events with the keys.
4. **Thinking in parts**: a war, then its campaigns, then the battles.

**How it is used.** When structuring a part of the story; when finding the way back ("which campaign was that battle
in?"). Occasionally; a view for finding one's way.

**Good today.** The structure at a glance (picture 6: 1); quick keys; folding.

**Wrong or missing today.**
- The nesting follows dates only: an event cannot be put inside another by choice, and a battle whose dates spill
  past its campaign falls out of it.
- Names and dates only: no texts, notes, changes or status, so it is not yet a view to read the story in.
- It is the Table again in another shape (chapters, then events), with fewer abilities (renaming only).
- With D656's chapters (which nest) it would overlap the Organiser's Story tab.

**How important.** Medium. Its idea, the structure, is vital in a big project; its form today is thin.

## How the four fit together

**They share** the same events, the same choice (chosen in one, chosen in all), the same find text and the same date.

**What each can change today** (the same work, done differently or not at all from view to view):

| | Timeline | Story line | Table | Outline |
|---|---|---|---|---|
| Make an event | double-click, drag, + Event | + Event | + Event, a list from a spreadsheet | + Event |
| Change its dates | drag | drag a stop | type in a cell; Shift dates | no |
| Rename | in Properties | in Properties | in its cell | in place |
| Change its type | in Properties | in Properties | in its cell | in Properties |
| Move it to a group | drag to a track | drag to a line | right-click | right-click |
| Put it inside another | by its dates | drag into a box | no | by its dates |

**Over a project's life**:

| Stage | What is done | The view that leads | Beside it |
|---|---|---|---|
| Start | gather the events from research | Table (a list brought in) | Outline (the structure) |
| Building (most of the months) | draw each event's land; place it in time | History and the Timeline | the event's Properties |
| Checking | gaps, order, what is unfinished | Timeline, Table | Story line (the whole) |
| Coming back after months | where was I, what did I do | Timeline, Outline | Find |
| Showing | charts and films | Story line, Presentation | |

**A guess at the share of time in the room**: the Timeline 50 to 60 %, the Table 15 %, the Outline 10 %, the Story
line 15 to 25 % (more near publishing). Not measured.

**Where the work went so far** (lines of program): the Story line about 4,600, the Timeline about 1,560, the Table
about 340, the Outline about 210. The views a big project leans on most have had the least.

## What the overhaul must solve (found here; the design is part 2)

1. **Readable at every zoom**: every event named or summed up, no track eating the height, the place being worked on
   kept in view when zooming.
2. **Weight and effect visible**: a great war unlike a death; how much land an event moved, on the event itself.
3. **The same abilities in every view where they make sense** (make, retime, rename, type, chapter, nest), each view
   keeping its own strength.
4. **The Table and the Outline**: one list with columns and nesting, or two clearly different views.
5. **The Story line's two jobs apart**: reading the story (the Timeline room) and designing a chart to publish (with
   Presentation's shots and export?).
6. **Built on D656**: chapters as the tracks' and lists' backbone, notes and status on the timeline, the corner map,
   an overview strip.
7. **At size**: 1,000 events and more, quick.

## Faults found on the way (left as they are: planning only)

- After the Story line tab, the **Table and the Outline keep the Story line design in the right column** instead of
  the chosen event's Properties (picture 5: 1; going back to the Timeline tab restores Properties).
- On the Table and the Outline the **bottom bar keeps the Story line's hint** ("click an event to choose it,
  double-click a note…"; 5: 3, 6: 2).

## Checked, and a guess

- Checked: what each view shows and does (read in the code and its decisions, seen in the app at the user's size);
  the faults (seen in the pictures, the first also read in the code); the sizes of the program.
- A guess: the share of time in each view and the order of importance (from the jobs, not measured).

# Part 2: the design (21 December 2026, D658; its periods built in D687, the rest replaced by part 3)

The user (21 December): "Ok start the design, but remember do not actually implement it yet. And here are some other
ideas you might want to consider along with any other ideas you have: 1. A way to make time periods, able to set
colours for those time periods. This is just a working organisational thing, and it shows on the actual top of the
timeline (or very lightly shaded in the actual timeline as well), and can even be only applied to groups. For example
I just want to create a period of time from 2030-2040 and label it "world war 3" and just want to colour code it as
red. It doesn't change anything but now we get a small label at the top and the top has a red line, and maybe some
options for this as well like if there will also be red lines dividing this period from periods next to it, and if
the actual background of the timeline is coloured this as well."

Pictures (drawn, not the app; built on D656's drawings; the Mongols example's events, dates, colours and land counts;
the periods, stars, notes, statuses and three events with no date are examples of what a user would add):
`research/timeline/design-1-tracks.jpg` to `design-6-charts.jpg`, made with `research/timeline/mock/make.py`.

## The design in one table

| View | Its one job | The question | What changes most |
|---|---|---|---|
| **Tracks** (today's "Timeline" tab) | place events in time and work on them | When? What at once? | every event named or counted at every zoom; periods; stars and land on events; parts under what holds them; zoom keeps the date |
| **Outline** | write the story and give it its structure | What happens, in order? What is part of what? | type to make events; Tab puts one inside another by choice; texts; events with no date yet |
| **Table** | the facts, and many changed at once | What exactly? Which ones? | every cell changes in place; chosen columns; filters kept as smart lists; change many |
| **Story line** | read the whole and its threads | How does it run? | a view to read in the room; its design studio moves to Presentation › Charts |

Each view keeps one job; what they share (choosing, the right-click, changing many, periods, find) works the same in
all four. This answers part 1's seven points: readable at every zoom (Tracks 1, 2), weight visible (Tracks 3), the same
abilities everywhere (Shared), Table and Outline clearly different (writing against facts), the Story line's two jobs
apart (Charts), built on D656 (the corner map, the Organiser, chapters, notes, status), at size (groups at far zoom).

## Periods (the user's idea; pictures 1 and 2)

**What a period is.** A named stretch of time with a colour: World War 3, 2030 to 2040, red. It changes nothing on the
map; it is for finding one's way. Periods sit in rows the user names (Ages, Reigns, Wars, Working): a row is shown or
hidden as a whole; periods in a row may touch (reigns, one after another) or overlap (then they stack).

**How it looks** (each a choice on the period; picture 2 draws the user's example four ways):
1. Its name, small, at the top of the timeline, over a line in its colour (the start; thin or thick).
2. Lines at its two ends, down through the tracks, parting it from the periods beside it: off, solid or dashed.
3. The background between its ends coloured: off, light or strong.
4. On every track, or only on chosen chapters or themes: the colour and the lines then go on those tracks only, and
   its name at the top carries the chapter's dot.

**How it is made.**
- Drag along the periods at the top of the Tracks: a small box opens (name, from and to, row, colour, where it shows,
  its looks); Enter makes it.
- Choose events, right-click, **Make a period from them**: it can follow their dates (if they move, it moves).
- **+** beside Periods in the Organiser's Story list (D656).
- Right-click a period: rename, colour, looks, zoom to it, play it, make a shot of it, choose its events, delete.

**Its page** (picture 1, right): when (its own dates, or following two events), colour, shown on (every track or some),
looks, also shown (History's timeline, the story line as a section, beside the date, the captions of shots), what is in
it (10 events and 124 regions changing hands for The invasion of Europe, by chapter), notes.

**Where else it shows.** History's timeline (the same rows over the countries); the story line (as sections: today's
sections stay, and a story line can take its sections from a row of periods); beside the date while in it ("6
December 1240 · The invasion of Europe"; the shortest period there); the overview strip (the ages as bands); Find ("in
World War 3"); the Table (a Period column, group by period); the Outline (a divider where it begins and ends);
Presentation (a shot of a period; a caption if wished); the Organiser (Periods, by row).

**In the data.** A new table, `period`: name, colour, start and end (a day and a time, as events have), row, the
chapters and themes it shows on (none: every track), its looks (name, line, ends, background), the two events it
follows (optional), notes, order. An older project opens with no periods; nothing else in it changes. The calendar's
eras stay as they are (they count the years); a row of periods can be made from them.

## Tracks (pictures 1 and 3)

1. **Every event named or counted, at every zoom.** Where events crowd, they gather into a group that says its count,
   its years and its starred events by name ("12 events · 1236–1243 ★ The fall of Kiev ★ Battle of Mohi"); under the
   pointer it lists them; a click zooms in to them, Ctrl+click chooses them. No nameless marks (today 67 of 116 at the
   whole view).
2. **Fair heights.** A track is as tall as its rows need. A track with nothing in the years shown folds to one line
   that says what comes next ("nothing in these years · next: Batu dies, 1255 ›").
3. **Weight.** Events the user stars (★, the user's own choice) are named first, in bold; the regions an event moved
   show on it (a small map and the number); the land-changes chart below names the big ones.
4. **Parts.** An event's parts sit in the rows just under it, joined by a line (Into Poland and Hungary holds Legnica
   and Mohi): parts by choice (from the Outline), else by dates as today.
5. **Zoom keeps the date** (or the chosen event) where it is; the wheel zooms where the pointer is.
6. **The overview strip**: the whole story, chapters as lines, ages as bands, the stretch shown in a frame to drag.
7. **Full track names**, with years, count and how much is drawn (15/20); the years outside a chapter darker.
8. **Tracks by** chapter (first), type, who takes part, place; **colour by** type, chapter, status.
9. **Notes and status** on the timeline (D656): a note pinned to an event or a date; "to check" marked.
10. **Date to set**: events with no date yet (made in the Outline) wait in a tray under the tracks; drag one onto a
    track to give it its dates.
11. **Change many**: choose several (a box, Ctrl+click, a group); the right column changes them all, as in the Table.
12. **Before and after on hover**: the map just before and after an event, under the pointer.
13. The corner map (300 × 170) and the Organiser on the left, the chosen thing's page on the right (D656).

## Outline (picture 4)

1. **Where the story is written.** Type a name; Enter makes the next; Tab puts it inside the one above, Shift+Tab takes
   it out; Alt+arrows move it; Ctrl+D gives it dates.
2. **Parts by choice**: an event can be part of another whatever its dates (a new link, "part of"); without one,
   nesting by dates as today.
3. **Events with no date yet** keep their place in the outline and wait in the Tracks' tray; their page says where
   they must lie ("part of The Rus' of the northeast, so somewhere in 16 Dec 1237 – 4 Mar 1238").
4. **Texts, pictures, periods, status, notes** shown on the rows; a divider where a period begins and ends.
5. **Write and Read**: Read shows a chapter as a page (texts as paragraphs, pictures), to read through or print.

## Table (picture 5)

1. **Every cell changes in place**: name, dates, type, chapter, themes, status, part of, who takes part, text.
2. **Columns chosen and ordered**: status, length, chapter, themes, type, period, land, notes, who, made, changed.
3. **Filters by column** ("Type: conquest, war"), kept as a smart list (D656) in one click.
4. **Group by** chapter, type, period or status, with a total under each group (count, first and last date, land).
5. **Change many**: choose rows; the right column changes them all (chapter, type, status, themes, part of, star,
   move their dates), undone in one step. The Tracks and the Outline use the same page.
6. Rows pasted from a spreadsheet; CSV in and out as today.

## Story line and Charts (picture 6)

1. **In the Timeline room, a view to read**: lines by chapter (or who takes part, country, character, branch), periods
   as sections, crowded stops named as on the Tracks; the right column stays the chosen event's page (mending part
   1's fault).
2. **Its design studio moves to Presentation › Charts**, beside the shots: the five looks, the 16 groups of settings,
   placed notes and pictures, page sizes, saving. Nothing is lost: every setting and every story line kept comes
   along (each is a chart).
3. **Two kinds of chart**: a story line, or the Tracks with their periods (a timeline to print).

## Shared by all four

- The chosen event is the same in all four: choose it in the Table, open the Tracks, it is there and in view.
- One right-click menu (rename, type, chapter, part of, star, status, note, make a period from it, delete).
- Change many, in the right column. Find in each; the chapter chosen at the top (D656) narrows all four.
- Periods in all four and in History.

## More ideas (small; later)

1. Uncertain dates: "about 1240", "before 1243"; bars with faded ends; the Table writes "c. 1240".
2. "Leads to" links between events (Ögedei dies → The Mongols leave Hungary): arrows on hover, listed on the page.
3. Quiet years squeezed: long empty stretches drawn narrow, with a mark.
4. A chapter locked against dragging by mistake.
5. The cast's lifetimes as thin lines (Tracks by who takes part).
6. Keys: J and K step between events, [ and ] between periods.
7. A row of periods made from the calendar's eras.

## Today's parts, and where they go

| Today | In the design |
|---|---|
| The Timeline tab | Tracks (renamed: decision 1) |
| The Story line tab and its design panel | a Story line to read in the room; the design in Presentation › Charts (decision 2) |
| The Table | the Table, every cell and change many |
| The Outline | the Outline, written in, parts by choice (decision 3) |
| The story line's sections | stay; can come from a row of periods |
| The calendar's eras | stay; can make a row of periods |
| History's timeline | gets the rows of periods; later the same drawing as the Tracks |

## The order of building (a guess: 25 to 35 steps)

| Stage | What | The user sees |
|---|---|---|
| 1 | Periods: the table, the rows at the top, the box and the page, the looks, History's timeline, beside the date | the idea asked for |
| 2 | Tracks readable: named groups, fair heights, folded empty tracks, zoom keeps the date, full names | the biggest everyday gain |
| 3 | Weight and parts: stars, land on events, the overview strip, parts drawn under what holds them | |
| 4 | Table: every cell, columns, filters as smart lists, group by, change many | |
| 5 | Outline: type to make, parts by choice, texts, dividers, events with no date | |
| 6 | Story line to read; Charts in Presentation | |
| 7 | Shared: one right-click, the chosen event in all four, box choosing | |
| 8 | With the workflow (D656): chapters, notes, status, the corner map | |

The tidy-up's shared parts (D654) come first where a stage needs them.

## Measures (today → the mark)

| Measure | Today | The mark |
|---|---|---|
| Events named or counted at the whole view (the Mongols) | 49 of 116 | all 116 |
| The tallest track at the whole view | 18 rows | the rows it needs, beside folded empty tracks |
| Zooming keeps the date in view | no | yes |
| Fields changed in place in the Table | 4 | all |
| Changing many at once | Shift dates only | every field, in every view |
| Parts by choice | no | yes |
| Periods | none (the story line's sections, the calendar's eras) | in all four views and History |

## Decisions for the user (recommendation first)

1. **Rename the Timeline tab "Tracks"** (the room is the Timeline; the tab is one of its four views). Recommended.
2. **Move the Story line's design studio to Presentation › Charts**, keeping a Story line to read in the room.
   Recommended.
3. **Parts by choice** in the Outline (a new "part of" link). Recommended.
4. **Events with no date yet** ("date to set"), so a story can be written before it is dated. Recommended.
5. **Start with periods and readable Tracks** (stages 1 and 2). Recommended.

Where this plan says chapters, today's groups serve until the workflow (D656) is built.

## Checked, and a guess (part 2)

- Checked: the counts of part 1 (49 of 116 named, 18 rows, the zoom); the drawings use the example's events, dates,
  colours and land counts; the period's 10 events and 124 regions counted from the example.
- A guess: how it feels in the app; the number of steps; that the gathered groups stay readable with 1,000 events
  (to be measured in stage 2).

# Part 3: the second design (21 December 2026, D659; being built since D685; replaces part 2's design)

The user (21 December): "I want you to improve. Do a second attempt at redesigning the timeline page. Because there's
gotta be a better way at how it all works and stuff and the look of it. Like just analyse how it is when there's a lot
of events, and even without a small amount of events there's gotta be a better design for it"

Part 2 kept today's page (thin tracks, two side columns, four tabs) and added to it. This part changes the page itself.
The user's periods stay as part 2 has them, drawn anew.

Pictures (drawn, not the app; at the user's size): `research/timeline/second-1-few.jpg` to `second-7-list.jpg`, made
with `research/timeline/second/make.py`. Today's page, photographed in the app: `today-8-empty.jpg`, `today-9-few.jpg`,
`today-10-600-arrival.jpg`, `today-11-600-fit.jpg`. The 7 events ("A world war") and the 600 ("A long history", ten
chapters, names made up by lot) were made for the test and not kept; the 116 are the Mongols example.

## What is wrong today (photographed and measured)

| Events | Today |
|---|---|
| None | one line of help in about 1,000 px of black, crossed by the date line |
| 7 (2029 to 2041) | the view shows 200 years (1930 to 2130): the events take 6 % of the width and 85 % of the area is empty until Fit is pressed; the side columns take 640 px and show little (Properties: 4 lines) |
| 600 in 10 chapters | on arrival 190 years around the date, 6 chapters look empty and nothing says where their events are; after Fit about 40 names, the rest tiny marks and number boxes (confetti); each track as tall as its busiest moment, so 8 of 10 fit and the rest scroll; names cut ("The foundin…") |
| 116 (the Mongols) | 49 named; one chapter 18 rows tall; zooming in loses the date (part 1) |

Part 2 would have mended some of this (named groups, folded tracks), but a small story would still look lost and a big
one would still be dense tracks of groups.

## The design in seven ideas

1. **The view fits the story.** On arrival, and after events are added or removed, it shows every event, first to
   last, with a small margin; never 200 empty years. Zooming keeps the point under the pointer still.
2. **Each event shows as much as its room allows, like places on a map**: a card (name, date, two lines of what
   happened, a small picture of the map at that date, or a dashed "Draw it" where nothing is drawn yet), then a name,
   then a dot. Key events (★) and those that change the most land keep their names longest. Events without a name are
   counted: "+8" after a neighbour's name, or "6 more"; a count opens into a list with "Zoom to them". Nothing is
   hidden without a count.
3. **One row per chapter, as tall as it needs.** A chapter's life line runs from its first event to its last, every
   event a mark on it: filled when drawn on the map, hollow when still to draw, a thick stroke for one that lasts.
   The names hang below it.
4. **The page is for the events.** One chapter column on the left, whose names are the rows' headers (today's separate
   Groups list goes; showing, hiding, colour, order and renaming move onto the names); the map small in the corner
   (300 × 170, D656); no right column until something is chosen, then a 360 px page for it: before and after
   pictures, what changed, Draw in History, Play it, what happened, its periods, who takes part, notes.
5. **A head that says where you are**: the toolbar (play, the date, the path, Story | List, find, + Event); a strip of
   the whole story (every event a tick, the part in view framed); the periods; the ruler. The date line is white with
   the date on a flag, so no chapter's or period's colour is mistaken for it; it runs under names and cards.
6. **Zooming in is a path**: "All events › The western campaigns › 1236 to 1244", back with Esc or the arrow. Chapters
   with nothing in view fold to one line saying what comes next ("next: Batu dies, 1255 ›"; a click goes there).
7. **Adding is typing.** An empty project opens with one box: "The war begins, 1 June 2030" and Enter (also
   "1 June 2030 – 1 June 2031", "in The war", "2030"); beside it the three other ways (double-click the time line,
   start on the map in History, read a list). A new event appears as a card in place, its boxes ready (Enter adds
   it, Tab goes to the next box, Esc leaves it); an "Add an event" line waits under the chapters.

**Two arrangements of one view instead of four tabs.** **Story**: the rows above. **List**: a line an event (its name
under the map, then When, Lasts, Drawn and any chosen column, then its bar on the same ruler); chapters fold to their
life lines; parts indented; written like an outline (Enter, Tab); sorted, filtered and changed many at once like the
table. The List keeps every ability of today's Outline and Table, with part 2's parts by choice and events with no date
yet. The Story line chart moves to Presentation › Charts, read and designed there.

**Chapters are rows, periods are columns.** Periods as part 2 (the user's idea): a name, a colour and a stretch of
time, in rows the user names; at the top the name over a line (thin or thick); lines at its ends (none, solid,
dashed); a wash behind the events (none, light, strong); on every chapter or only some (then the chapter's dot beside
the name); also on History's timeline and beside the date. Made by dragging along the top, or from two events (then
it follows their dates).

## The pictures

| Picture | Shows |
|---|---|
| 3, no events | the start box and the other three ways; where periods go |
| 1, 7 events | the view fitted (2028 to 2042): the events spread over 88 % of the width as cards; World War 3 as a red period |
| 2, 7 events, at work | a new event typed in place; the period's box with the user's options |
| 4, 116 events | all in view: 70 named, the other 46 counted; rows of 3 to 5 lines |
| 5, zoomed in | the path; cards with map pictures; a chosen event's page; three chapters folded with what comes next |
| 6, 600 events | all ten chapters on one screen with room to spare: 104 named, the other 496 counted, key events first |
| 7, the List | the same events as lines with columns and bars; parts indented; the other chapters folded |

## The order of building (a guess: 20 to 30 steps)

| Stage | What | The user sees |
|---|---|---|
| 1 | The view fits the story; zoom about the pointer; the path and Esc | a small story fills the page |
| 2 | Events by room: cards, names, dots, counts that open into lists | every story readable, 7 events or 600 |
| 3 | Chapter rows with life lines; one chapter column; the corner map; the right column only when chosen | the page for the events |
| 4 | Typing to add; the start box; changing in place | the fastest way to write a story |
| 5 | Periods (part 2's, drawn here) | the user's idea |
| 6 | The List (the Outline and the Table in one) | |
| 7 | The Story line chart to Presentation | |
| 8 | History's timeline drawn the same way | the same names, marks and counts under the map |

All eight are built (D685 to D692, 22 and 23 December).

## Measures (today → the drawings)

| Measure | Today | The drawings |
|---|---|---|
| 7 events: width they use on arrival | 6 % | 88 % |
| 600 events: chapters on one screen | 8 of 10, after Fit | 10 of 10, on arrival |
| 600 events: named at the whole view | about 40 | 104; all others counted |
| 116 events: named at the whole view | 49 | 70; all others counted |
| Width for the events with nothing chosen | 1,276 px | 1,616 px |

## Decisions for the user (recommendation first; they replace part 2's five)

1. **Cards when there is room**, with a small picture of the map at the event's date. Recommended.
2. **Two arrangements, Story and List, instead of four tabs**: the Outline and the Table become the List, keeping all
   they do. Recommended.
3. **The Story line chart to Presentation › Charts.** Recommended.
4. **One chapter column, and the right column only when something is chosen.** Recommended.
5. **The page first, periods after** (stages 1 to 3, then periods). Recommended; periods first is the other way.

## Faults found on the way (left as they are)

- After the Story line tab, the Table and the Outline keep the Story line's design panel and its hint at the bottom.
- With no events the date line crosses the help text; the view never fits the events on arrival; long chapter names
  are cut at 150 px.

## Checked, and a guess (part 3)

- Checked: today's page photographed in the app with no, 7 and 600 events, and the numbers above measured on those
  photos; the drawings' counts come from their own layout (the rules above run on the events; text widths estimated).
- A guess: how it feels in the app; the steps; that small map pictures can be made fast enough for hundreds of events
  (to measure in stage 2).
