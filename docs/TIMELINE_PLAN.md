# The timeline overhaul (planning; started 21 December 2026, D657)

The user (21 December): "Ok now I want you to design and plan a complete overhaul of the timeline. First tell me the
purposes of each timeline menu you have: timeline, storyline, table, and outline. Try to analyse the purpose, how
it will be used, and everything like that for each of them. Truly dive deep into the workflow, how it will all fit
in. How important it is."

**Part 1 (this file, now): what the four views are for.** Part 2, the design and the plan, follows once the user
has read it. Nothing is built. It builds on the second attempt at the workflow (D656, `WORKFLOW_PLAN.md`: chapters,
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
