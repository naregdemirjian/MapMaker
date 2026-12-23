# The workflow: the second attempt (21 December 2026, D656)

**Built** (D673 to D684, 22 December 2026; the Timeline room, stage 9, by `TIMELINE_PLAN.md`). This replaces the first attempt (D655, one window with the studios as focus tabs), which
the user called "an alright first attempt" and set aside. It is kept in `research/workflow/first-attempt.md`.

The user (21 December): "I feel like this will start to get more chaotic and takes longer to find stuff. Especially
when doing more complex work or when projects become very big. As the same menu for something would have hundreds
of things in it. So try to create a new way. Don't worry about simplicity of UI too much. All that matters is
organisation. Because a major priority is the user actually being able to remember stuff. For example: after
hundreds of events are made over a period of months, the user would forget a lot of stuff. But when the time comes
to actually go back to the earlier stuff the user has made, it must be in a way so it is good, and easily
rememberable to find old stuff, to edit the old stuff … one major project in Map Maker isn't like just one Premiere
Pro video or something like that, it's almost like several dozen projects in one. The 5 windows should definitely
stay. Think of the philosophy of it. If I want to change the map, I would enter the window that is specifically
designed for map making so I can focus on that. And also importantly: the timeline window. The preview map should
remain as a very small map in the corner. But the timeline thing in the actual history window/page should also be
changed. It should be much more important because the history window/page is pretty much us making the political
map whilst also working on the timeline. It is almost a split in 2, but 70% priority towards the actual map.
However the timeline is just as important. Do a second attempt, with these to consider, and also some other things
if you can think of them that I haven't mentioned."

## In one paragraph

A big project is several dozen projects in one, so it is cut into **chapters** (parts of the story, like the
chapters of a book), and everything is arranged by what a person still remembers months later: roughly **when**,
roughly **where**, **who** was in it, and **which part of the story**. The five rooms stay, each for one kind of
work. Every room has the same **Organiser** on its left (Story, Cast, Maps, Shots, Notes), which narrows to the
chapter you are in and follows the date. Every country, person, event and chapter has a **page** that tells its
whole history. The app **remembers for you**: a diary of the work by day, notes pinned on places and dates,
to-dos, a status on each thing, the loose ends it finds, saved views, and "continue where you left off". **Find
anything** searches by when, where, who, chapter and status, with pictures; **What happened here?** answers for any
place on the map. **History** becomes a 70/30 split: the map above, and below it a real timeline of the countries'
land and the events that changed it. **Timeline** keeps a very small map in its corner and shows the story as
chapter tracks.

Pictures (drawn over the app's own map at the user's size, 1,916 × 1,118; the numbers are the example's real ones;
notes, statuses, the diary and dates of work are examples, since the app keeps none of them today):

- `research/workflow/second-1-history.jpg`: History, 70/30, recording into The fall of Kiev.
- `research/workflow/second-2-timeline.jpg`: Timeline, the small map in the corner, the chapters as tracks.
- `research/workflow/second-3-project.jpg`: the project's home: chapters, continue, to-dos, loose ends, the diary.
- `research/workflow/second-4-find.jpg`: Find anything, with filters and pictures.
- `research/workflow/second-5-what-happened-here.jpg`: a click on Kiev: who held it, when, and why.

They are made by `research/workflow/mock2/` (`photos.cjs` photographs the app's map at the dates and writes the
example's tables; `prep.py` replays the drawn changes into the numbers and crops; `make.py` draws the screens;
`mock/shoot.cjs` photographs them).

## What changed from the first attempt

| The first attempt (D655) | The second attempt | Why |
|---|---|---|
| One window; the studios as focus tabs over it | the five rooms stay, each for one kind of work | the user: "the window that is specifically designed for map making so I can focus on that" |
| One list per kind, with a filter | chapters; every list narrows to a chapter and to the date | "the same menu … would have hundreds of things in it" |
| One search by words | Find anything: when, where, who, chapter, status, changed; pictures; saved searches | finding old work months later |
| One Inspector for the chosen thing | a page for every thing: its whole history, not only its settings | remembering what a thing was and did |
| History's time as a strip (84 px today) | History 70/30: the map, and a timeline of countries and events below | "split in 2, but 70% priority towards the actual map" |
| Timeline's small map about half its column | a very small map in the corner (300 × 170) | "a very small map in the corner" |
| (none) | the diary, notes on places and dates, to-dos, status, loose ends, saved views, What happened here? | "the user would forget a lot of stuff" |

Kept from the first attempt: one key one meaning, the right click = the thing's ☰, forms beside the map and not
over it, a map's settings in one place, one Export window and one Bring in window, one name for each thing, ● Record
in place, and the tidy-up (D654) as the skin. The first attempt's two inventories (every window and screen; every
way in to 25 everyday actions) stay the building's work lists.

## What a big project needs (read in the code and the example, 21 December)

- **The example** (the Mongols): 116 events in 6 groups, 41 countries, 36 cities, 9 people, 1,313 changes to the
  land, 9 shots, one map, 1206 to 1405. The user's own projects will be larger ("hundreds of events … over months").
- **Lists show everything at once**: 116 events in one list, 41 countries in another. The only ways to narrow are a
  name filter and, for events, a groups filter. Nothing narrows to the date or to what is in view.
- **Groups are flat**: a group has a name, a colour and an order; an event can be in several groups; a group has no
  years, cover, summary or status, and groups cannot hold groups.
- **Search** reads names, former names, notes and texts (event texts too) and shows up to 30 results. It has no
  filters (by date, place, kind, group, status) and no pictures.
- **No times are kept**: the app knows the order things were made, not when; "what did I do last week?" cannot be
  answered.
- **Notes**: countries, cities and people have a notes field; events have a text. There are no notes on a place or a
  date, no to-dos and no status.
- **A country's history** can be seen only by moving the date. Earth maps have nothing like the star maps' "Who held
  this star" ribbon.
- **Still to draw**: 34 events have no land drawn, all in one list; 28 of them (deaths, foundings, journeys, general
  events, collapses) may need none, 6 (2 wars, 2 treaties, a revolution, a disaster) may need land.
- **History's time** is a strip 84 px high (a date slider with event ticks) under the map.
- **Timeline's small map** takes about half the height of the left column, over the Groups and Types lists.

What the example's drawn changes tell when replayed (the kind of thing a page shows by itself, nothing typed):

- The Mongol Empire's land: 22 regions in 1206, 111 in 1221, 263 on 6 December 1240, 307 in April 1241, 392 in 1259,
  431 at its widest in 1260. In 1260 it became the Ilkhanate (238), the Golden Horde (90), the Great Khanate (54) and
  the Chagatai Khanate (46).
- It took land from 14 countries, among them the Jin (1211 to 1233, 25 regions), the Khwarazmian Empire (1220 to
  1231, 107), the Rus' principalities (1237 to 1240, 31), Hungary (1241, 44, given back in 1242) and Georgia (1243,
  108). 24 events changed its land: 11 in the western campaigns, 10 under Genghis Khan, 2 in China, 1 later.
- Kiev's 16 regions: the Rus' principalities, then the Mongol Empire (November 1240, The fall of Kiev), the Golden
  Horde (May 1260, The empire divides), the Grand Duchy of Lithuania (September 1362, Battle of Blue Waters).

## The organisation

### 1. Chapters: the project's table of contents

- A **chapter** is a part of the story: a name, its years, a colour, a cover picture (the map at its end, or one
  chosen), a short summary and a status (planned, working on, to check, done).
- **Chapters can hold chapters** (a campaign inside a reign, a war inside a century), as deep as wanted.
- Every event has **one home chapter**; it can also be shown in other chapters (an event in two groups today keeps
  its first as home and shows in the other).
- **Themes** are labels across chapters (travellers, trade, faith): a theme is a way to look, not a home.
- **Unsorted**: a new event made outside any chapter waits there; the project's home shows the count until it is
  empty. A new event made inside a chapter goes into it.
- **Today's groups become chapters** (decision 1): each group is read as a chapter with its events, colour and
  order; new fields start empty. Nothing in a kept project changes.
- **Enter a chapter**: the lists, the timeline, Find and the span of time narrow to it; the crumb at the top says
  where you are (The Mongol Empire › The western campaigns); one click leaves it. Each room remembers the chapter it
  was in.

### 2. The Organiser: one panel, the same in every room

- On the left of all five rooms, with the same tabs in the same order: **Story** (chapters, their events, themes,
  smart lists, Unsorted), **Cast** (countries, cities, people, and today's groups of countries), **Maps**, **Shots**,
  **Notes**. Learnt once.
- It follows the chapter you are in and, in History and Timeline, the date: **on the map now**, **gone before this
  date**, **coming later in this chapter**; in Map Studio and Presentation, **in view**.
- **Pinned** things at the top, **recent** things at the foot.
- A row tells its story at a glance: the colour, a small graph of the land over the chapter (countries), the years,
  the status, a mark when it has notes.
- Drag a row onto the map, the timeline or a form to use it there.

### 3. Pages: every thing tells its own history

- Every country, city, person, event, chapter, map, shot and style has a **page**. It opens beside the map, never
  over it, and is the same in every room. (The first attempt's Inspector, grown into a history.)
- **A country's page**: its land over time (small maps at the key dates and a graph of its size), where its land came
  from and what it became (computed from the drawn changes), its events by chapter, its people, its notes, where it
  is used (shots, story lines, looks), and its own settings.
- **An event's page**: before and after, what changed (regions gained and lost), who takes part, its chapter and
  themes, status, text, notes, and its history (made, last changed, in which shots).
- **A chapter's page**: its summary, cover, events, cast, the land it changed, its shots and notes; "read this
  chapter".
- **What happened here?** (a click anywhere on the map): who held the place, when, which events changed it, its
  notes and cities, as a ribbon like the star maps' "Who held this star".

### 4. Notes, to-dos and status

- A **note** can be pinned to a thing, a place on the map, a date or a stretch of time. It shows where it is pinned
  (a small mark on the map or the timeline) and in the Notes tab.
- A note with a box is a **to-do**; the project's home lists the open ones.
- Every thing has a **status**: draft, to check, done; an event can also be "nothing to draw" (so deaths and
  journeys stop showing as unfinished).
- **@mentions**: typing @Kiev in a note or a text links it; a page lists where it is mentioned.

### 5. What the app remembers for you

- **The diary**: what was made and changed, by day, grouped into plain lines ("Drew land into The fall of Kiev: 16
  regions for the Mongol Empire"); a click goes there. Kept inside the project (decision 4); it begins on the day it
  is built.
- **Made and changed times** on everything ("changed 3 weeks ago"), on pages, in Find and on chapter cards. Things
  made before are shown as made before the diary began.
- **Continue where you left off**: the room, chapter, date, place, layers and the event being recorded into.
- **Saved views**: a place, a date, a room and its layers, named and with a picture ("Kiev falls, 6 Dec 1240").
- **Loose ends**, found by the app, each can be dismissed: events with no land (split into "may need none" and "may
  need land"), two countries with one colour (in the example the Mongol Empire and the Great Khanate share one,
  perhaps on purpose: the app asks, the user answers once), events in no chapter, people with no places, notes left
  open.
- **Read the story so far**: the chapters and their events as plain text with small maps, to reread a part before
  working on it again.
- **Back and forward** through what you opened, as in a web browser.

### 6. Finding

- **Find anything** (Ctrl K, the box at the top of every room): the words it reads today (names, former names,
  notes, texts) and also who takes part, with filters: **when** (a year or a stretch), **kind**, **chapter**,
  **who**, **where** (a place on the map, or what is in view), **status**, **changed** (this week …).
- Results grouped by kind, each with a picture (the map at its date), its chapter and years, the words found in their
  sentence; every result, not 30. "Show on the map" goes to the place and date without leaving the room.
- **Smart lists**: a saved search that stays up to date (Still to draw, To check, Changed this week, Wars).

### You remember … → you find it by

| What you remember months later | You find it by |
|---|---|
| Roughly when | the Timeline's tracks; Find's "when"; History's date |
| Roughly where | What happened here?; Find's "where"; notes pinned on the map |
| Which part of the story | the chapters on the project's home; entering a chapter |
| Who was in it | the country's or person's page: its events by chapter |
| A word in a text or a note | Find (it reads texts and notes, as today) |
| That you were working on it | Continue; the diary; recent things |
| That something was left unfinished | to-dos; loose ends; the status "to check" |
| What it looked like | the pictures in Find, on chapter covers and saved views |

## The five rooms and the home

**The project's home** (new; decision 2; picture 3). A project opens here (from the projects popup): its
chapters as cards with a cover, years, progress (drawn, with no land yet) and status; **Continue** with a picture of
where you were; to-dos; loose ends; saved views; recent things; the diary; the maps. "Read the story so far" and
the project's settings are at its top.

**Map Studio** (making the map itself). The Organiser's Maps tab shows the maps with pictures, linked maps under the
map they open from, each with the chapters it serves. The rest stays as it is, in the tidy-up's skin.

**History** (making the political map while working on the timeline; picture 1).

- **70/30**: the map about 720 px high, the timeline below it about 334 px (84 today). The timeline folds to a strip
  when wanted.
- The timeline is a **dope sheet**: on top the chapters' strip; then the chapter's events in lanes, in their colour;
  then **one row per country** with a band of its land growing and shrinking, ▲ gains and ▽ losses at the events that
  changed it. Which rows: the countries on the map in view at the date, pinned ones first (decision 3).
- **Hover a mark**: the map shows the change (the land taken lit, ringed) and a card says "The fall of Kiev, Nov 1240:
  +16 regions from the Rus' principalities". **Drag a mark or an event** to change its date; the map follows.
- **● Record** on the timeline's head: what is drawn goes into the chosen event, in the chosen chapter; the bottom
  bar says so. **Onion skin**: the land a moment before shown faintly (a switch on the tool's bar).
- **Span**: the stretch of time shown (1236 to 1244), set by dragging or typing; "fit to the chapter".
- Left: the Organiser in the chapter, with "on the map now", "gone before", "coming later". Right: the page of what
  is chosen (the country while you draw its land). Notes pinned on the map show as marks.

**Timeline** (the story's room; picture 2).

- The map is **very small, in the corner** (300 × 170), following the date; a button enlarges it for a moment.
- **Tracks by chapter**: the open chapter wide with all its events, the others narrower, a far chapter folded to one
  row (Timur). **Drag an event to another track** to move it to that chapter.
- **An overview strip** of the whole story (1200 to 1410) with the stretch in view; drag to move, drag its edges to
  zoom.
- **Labels never overlap**: lanes are added where needed; a label is cut with … only when there is no room.
- **Notes on the timeline**, joined to their event by a line; a **land changes** strip shows when the land changed
  and by how much. Colour by type or by chapter.
- **The event's card**: before and after pictures, when, where it belongs (chapter, themes, status), what changes,
  who takes part with **people suggested** from those on the map near the place then ("Batu Khan, Subutai: add
  both"), its text, notes and history.
- Story line, Table and Outline stay as the room's other views of the same events.

**Looks**. Styles show where they are used ("3 countries, 2 shots"); the Organiser's Cast picks what to style.

**Presentation** (shots and export). Shots by chapter, each with a picture and the chapter it tells; a shot can be
made from a saved view; one Export window.

**Star maps and city maps**: the same Organiser later, with tabs that fit them.

## The ideas (70)

**A. Organising a big project**

1. Chapters: name, years, colour, cover, summary, status.
2. Chapters inside chapters, as deep as wanted; folded in lists.
3. One home chapter per event; shown in others too.
4. Themes: labels across chapters, a way to look, not a home.
5. Unsorted: where events made outside a chapter wait; its count on the home until empty.
6. Today's groups read as chapters; nothing in a kept project changes.
7. Enter a chapter: everything narrows to it; the crumb shows where you are; one click leaves.
8. Each room remembers its chapter, date and place.
9. The Organiser: the same left panel in all five rooms.
10. Its tabs in one fixed order: Story, Cast, Maps, Shots, Notes.
11. Lists that follow the date: on the map now, gone before, coming later.
12. "In view" in Map Studio and Presentation.
13. Pins at the top, recent things at the foot.
14. Rows that tell their story: colour, a small graph of land, years, status, a note mark.
15. Drag a row onto the map, the timeline or a form.
16. A status on everything: draft, to check, done; "nothing to draw" for events.
17. Progress that adds up: a chapter's drawn, with no land yet, to check.
18. The project's home.
19. A page for every thing, beside the map, the same in every room.
20. A country's page: land over time, where from, what into, events by chapter, people, notes, where used.
21. An event's page: before and after, what changed, who, chapter, status, text, notes, its history.
22. A chapter's page: summary, cover, events, cast, land changed, shots, notes.

**B. Finding and remembering**

23. Find anything (Ctrl K), one box in every room.
24. Its filters: when, kind, chapter, who, where, status, changed.
25. Results with pictures, the chapter, the years, the words in their sentence; all results.
26. Show on the map from a result, without leaving the room.
27. Smart lists: saved searches that stay up to date.
28. What happened here?: who held a place, when, which events changed it.
29. Notes pinned to a thing, a place, a date or a stretch of time.
30. To-dos: notes with a box; the open ones on the home.
31. @mentions that link, and a page lists where it is mentioned.
32. The diary: the work by day in plain lines; a click goes there.
33. Made and changed times on everything.
34. Continue where you left off.
35. Saved views with a picture.
36. Back and forward through what you opened.
37. Loose ends found by the app, each can be dismissed.
38. Read the story so far.
39. Two kinds of "still to draw": may need none, may need land.

**C. History**

40. 70/30: the map above, the timeline below (about 334 px; 84 today).
41. A dope sheet: a row per country with a band of its land.
42. ▲ gains and ▽ losses at the events that changed the land.
43. The chapter's events in lanes above, the chapters' strip on top.
44. Rows: the countries in view at the date, pinned first; "and 6 more in view".
45. Hover a mark: the change lit on the map and its numbers in a card.
46. Drag a mark or an event to change its date.
47. ● Record on the timeline's head, into the chosen event and chapter.
48. Onion skin: the land a moment before, faintly.
49. Span: the stretch shown; "fit to the chapter".
50. The page of what is chosen on the right; notes as marks on the map.

**D. Timeline**

51. A very small map in the corner (300 × 170); enlarge for a moment.
52. Tracks by chapter: the open one wide, others narrow, far ones folded.
53. An overview strip of the whole story; drag to move and zoom.
54. Labels that never overlap.
55. Drag an event to another track to move it to that chapter.
56. Notes on the timeline, joined to their event.
57. The land changes strip.
58. Colour by type or by chapter.
59. The event's card: before and after, what changes, who, text, notes, history.
60. People suggested from those near the place then.
61. Story line, Table and Outline stay as views.

**E. The other rooms**

62. Map Studio: maps with pictures and the chapters they serve; linked maps under their map.
63. Looks: styles show where they are used.
64. Presentation: shots by chapter; a shot from a saved view.
65. Star maps and city maps: the same Organiser later.

**F. Kept from the first attempt**

66. One key, one meaning, in every room.
67. The right click = the thing's ☰.
68. Forms beside the map, never over it.
69. A map's settings in one place; one Export and one Bring in window.
70. One name for each thing; the tidy-up (D654) as the skin.

## Where today's parts go

| Today | In the second attempt |
|---|---|
| History's lists (countries, places, events, areas); Map Studio's lists; the shots list | the Organiser (Story, Cast, Maps, Shots, Notes) |
| Event groups | chapters (and themes) |
| Groups of countries | stay, inside Cast |
| Properties of the chosen thing, its effects | its page, beside the map |
| History's time bar (84 px) | History's timeline (about 334 px) |
| Timeline's left column (the small map, Groups, Types) | the corner map (300 × 170) and the Organiser |
| Timeline, Story line, Table, Outline | stay, as the Timeline room's views (Tracks first) |
| The search box | Find anything |
| "Still to draw" | a smart list and the loose ends |
| The projects popup | stays; a project opens on its home |
| The star maps' "Who held this star" | the model for What happened here? on every map |
| Docking of panels | stays as it is |

## The order of building (each stage leaves a whole app)

0. **The tidy-up's rules and parts** (D654, its stages 1 and 2): every new part is built from them.
1. **Chapters and themes** (1 to 8): the data (a new version of the project file; older files open as before),
   groups read as chapters, Unsorted, entering a chapter, the crumb.
2. **The Organiser** (9 to 15): in all five rooms, following the chapter and the date; pins and recent things.
3. **History 70/30** (40 to 50): the dope-sheet timeline, hover shows the change, drag to retime, ● Record on its
   head, the onion skin.
4. **Pages and What happened here?** (19 to 22, 28).
5. **Notes, to-dos, status, loose ends** (16, 17, 29 to 31, 37, 39).
6. **Find, smart lists, saved views, back and forward** (23 to 27, 35, 36).
7. **The diary and made and changed times** (32, 33).
8. **The project's home, Continue, Read the story so far** (18, 34, 38).
9. **The Timeline room** (51 to 61).
10. **The other rooms** (62 to 65); then the kept rules (66 to 70) where not already done.

A guess at the size: 35 to 55 steps. Each stage is measured before and after (the table below), with pictures of the
same screens.

## The measures (today → mark)

| Measure | Today | Mark |
|---|---|---|
| The longest list to scroll in the example | 116 events; 41 countries | a chapter's 20 events; 11 countries on the map now |
| A country's land over time | only by moving the date | its page: pictures, a graph, where from, what into |
| A place's history (Earth maps) | none | What happened here? |
| Notes on a place or a date; to-dos; status | none | yes |
| When a thing was made or changed | not kept | shown everywhere; the diary |
| Find | words only, up to 30, no filters or pictures | filters, pictures, all results, saved searches |
| History's timeline | 84 px | about 334 px (30 %) |
| Timeline's small map | about half the left column | 300 × 170 in the corner |
| Still to draw | 34 in one list | 28 "may need none", 6 "may need land" |
| Three memory jobs on the real app (where did Hungary lose land; what happened to Kiev; back to where I was) | to measure at stage 1 | 2 or 3 clicks each |

## Rules of the work

- **Nothing removed**: every feature, setting, key and test id stays; an old way in leads to the new place. Kept
  projects never change by themselves: groups are read as chapters, new fields start empty, the diary begins when it
  is built.
- **The five rooms stay**, each for one kind of work.
- Each step: pictures before and after at 1,916 × 1,118, on the example and on a generated large test project
  (about 1,000 events, 200 countries, 30 chapters; test data, not an example for users), then the type check,
  `npm test`, the build and the browser tests that touch what changed.
- **Speed at size**: lists of thousands scroll at once (only what is seen is drawn); History's rows draw only those
  in view; the land bands are worked out once per change, not per frame.
- The interface sizes 90 to 150 % (D503) and the small window (1,000 × 640) still fit: the timeline folds to its
  strip and the Organiser folds before anything is cut.
- Judged by the pictures first: the user's eye outranks the numbers.
- The Galaxy Studio is another session's work: left alone. Little weight on alternative timelines.

## Small faults found on the way (left as they are: planning only)

- The map's name, in a project of one map, says "File › New map… adds another": New map is in the Map menu.
- After a new Earth map, the message says "Map › Add today's countries…": it is in the Events menu.
- A window name nothing opens (border shifts), and the star maps' unused tool bar (code only, nothing seen).

## The user's decisions (recommendation first)

1. **Today's groups become chapters** (recommended: nothing to sort by hand), or chapters as a new layer above the
   groups.
2. **A project opens on its home** (recommended), or the home is a window opened from the project's name.
3. **History's rows: the countries on the map in view at the date** (recommended), or the chapter's cast, or only the
   ones you choose.
4. **The diary kept inside the project** (recommended: it travels with the project and its copies), or on this
   computer only.
5. **Start with the tidy-up's rules and parts (D654, stages 1 and 2), then chapters and the Organiser**
   (recommended), or chapters first.

## Checked, and a guess

- Checked: the example's numbers (replayed from its 1,313 drawn changes: land per country and date, where the
  empire's land came from and went, Kiev's 16 regions, the 34 events with no land by kind); what the app keeps and
  what its search reads (in the code); History's 84 px and Timeline's column; the maps in the pictures are the app's
  own map at those dates, photographed from the app.
- Examples, not real (the app keeps none of them today): the notes, to-dos, statuses, the diary and the dates of
  work, saved views, "To check 2" and "Changed this week 9". In the pictures Travellers is shown as a theme, as the
  user might mark it; read from today's groups it would start as a chapter.
- A guess: the size of the work; the drawn screens are pictures, not the app; the three memory jobs are not yet
  measured.
