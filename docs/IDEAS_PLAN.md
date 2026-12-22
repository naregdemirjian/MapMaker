# Ideas and the plan (D660): a design, nothing built

The user's request (22 December 2026): "Also I need you to plan out and design a method for planning in the software.
Maybe a new page or just page in the timeline studio. Because now if I get ideas and stuff while working j don't have
anywhere quick to put them other than just locking them into place and needing to fill out all the details in the
timeline. Design first don't implement. And think how the user would think and design and think of every use case,
every scenario the user would have for using the planning tool/page."

Pictures: `docs/research/ideas/` (made by its `make.py`; the 2× copies are not kept). Nothing in the app changes.

## Today (checked in the code)

| To keep a thought today you must… | What that costs |
|---|---|
| Make an event | It needs a name and a date at once; it shows on the timeline, counts as "to draw", and goes into presentations. A half thought becomes a fixed fact. |
| Write in a country's, city's or person's notes | Only those things have notes; nothing for a time, a place on the map, a chapter, or the story as a whole. |
| Keep it outside the app | Lost from the work: not where the map, the time and the story are. |

There is no place for a loose thought: one that has no date yet, or only "after the war", or only "here, somewhere".

## The idea in one line

**An idea is pencil; an event is ink.** An idea needs only its words and changes nothing. Everything else (a time, a
place, a chapter, what it is about) is optional and may be loose: "about 1259", "after the ceasefire", "here". Ideas
are noted from any room in two seconds, set out on the **Plan** (the story as columns, one per chapter, its events and
ideas in order), shown in pencil on the timeline and the map, and **made into events when the user is ready**.

## 1. What an idea is

- **The words** (one line) and, if wanted, **notes** (any length).
- **A kind**: an idea (the default), a **to-do** (a tick box), or a **question** (ticked when answered, with the
  answer kept). Chosen in the box; never guessed from the words.
- **Optional parts**, each removable, each as loose as the user likes:
  - **When**: no time; around a date; a year or a stretch ("the 2030s"); after, before or between events; during an
    event or a period. Tied to an event, it moves when that event moves.
  - **Where**: a pin, a country or city (it follows that thing's land over time), or a sketch.
  - **Chapter**; **about** (@ a country, a person, an event; linked both ways); **#tags**; a **star** for the key ones.
  - **For a room**: an idea noted in Looks or Presentation says so ("for Looks").
- **Its state**: new (not looked at yet) → in the plan → in the story (made into an event, linked) or done (a ticked
  to-do or an answered question), or set aside (hidden, kept, can return).
- **Where it came from**: the room, the date and the place it was noted at, and its history (moved, timed, made real).

## 2. Noting an idea, from anywhere (picture 1)

- **Ctrl+I** in any room, or the **💡 Idea** button in the top bar (beside Find anything; it shows how many are new).
- A box opens at the top of the page. The user types; the work underneath stays as it was (the brush stays in hand;
  a playing timeline pauses, so the date is the one seen).
- **Chips filled from where the user is**, each with ✕: the date being looked at, or a time read from the words
  ("about 1259", "in the 2030s", "after the ceasefire"); the country under the pointer; the chapter being worked in;
  the kind. What was read from the words is shown, never applied silently.
- **Sketch**: a few pencil lines, arrows or areas on the map, kept with the idea.
- **"Close to something already in the story"**: if the words are near an event or an earlier idea, it says so; a
  click opens that one instead, or "Add to that one".
- **Enter** keeps it ("Kept in Ideas · Undo · Open"); **Shift+Enter** a line of notes; **Tab** the chips; **Esc**
  closes, and the words wait there next time. **Pasting several lines** offers to keep them as several ideas; a
  pasted picture is attached.
- In a text box, Ctrl+I still opens the box; what was being typed stays. The plain I key (picking a country while
  giving land) is unchanged.

## 3. The Plan: a page of the Timeline room (pictures 2, 4, 5)

- The Timeline room gets a third way to look: **Story · List · Plan**.
- **One column per chapter**, plus **Unsorted** (ideas with no chapter yet) and **+ Chapter**. In each column the
  chapter's **events in ink** (slim solid rows: name, date, drawn or not) and its **ideas in pencil** (dashed cards,
  italic, a folded corner), **in time order**. Ideas with no time sit at the end ("no time yet"), in the user's order.
- **Drag** an idea to another column (its chapter), or up and down. Dropped between two events it gets the time
  "after X, before Y"; it can be dragged back out.
- At the top: **About this story** (one line the user writes: the premise); the **write line** ("Write an idea, a
  to-do or a question…"; Enter after each; a pasted list makes many); **filters**: In the plan · New · To do ·
  Questions | Done · In the story · Set aside; tags; and **Events in the columns: all · key only · none** for big
  stories.
- **Choosing an idea** opens its page on the right: the kind, the star, the words and notes, where it was noted, When
  (a menu with every loose kind of time), Chapter, About, Tags, Where (a small map with its pin or sketch, Pin and
  Sketch buttons), **Make it an event** (the main button), **Draw it in History**, **Set it aside**, and its history.
- Several chosen: Move to a chapter · Make events · Make a chapter · Combine · Set aside · Tag.
- A new project opens on the Plan with a short "Plan first, draw later" note in four steps; it goes once ideas exist.

## 4. Ideas where the user works (picture 3)

- **Story view**: under each chapter a **pencil lane**: each idea with a time is a small dashed note at its time
  (a stretch as a soft bar; "after X" drawn from X). No room: counted ("+2 ideas"). Ideas with a time and no chapter
  get a thin lane at the top. A switch: **Ideas: in pencil · as dots · hidden**.
- **History**: an idea's pin or sketch shows on the map while the date is within its time; a click opens it. The
  Organiser's last tab is **Ideas** (ideas of this chapter and this view).
- **A thing's page** (a country, a person, an event): "Ideas about this".
- **The project's home**: "18 ideas in the plan · 3 to do · 3 questions · 4 new".
- **Find** reads ideas' words, notes and tags.
- **List**: ideas as pencil rows, by a switch (off at first).

## 5. Making an idea real

- **Make it an event**: the Story view opens with a card typed in place, filled from the idea: the words become the
  name, the notes its text; the chapter, places and links come along. The date: exact if known; a rough time uses the
  dates the app already has (about 1259 = "c. 1259"; the 2030s = a decade); "after the ceasefire" opens the date box
  just after it. **Enter** adds the event; **Esc** keeps it an idea. The idea is kept, linked ("From your idea").
- **Make events** from several at once (in their order); **Make a chapter** from chosen ideas; **Make it a period**
  from an idea with a stretch (D658's periods).
- **Draw it in History**: goes to the idea's time and place; its sketch shows under the brush as a guide.
- If the event made from an idea is deleted, the idea goes back to the plan.

## 6. Sketches on the map

Pencil lines, arrows and areas in the chapter's colour, dashed. A guide only: **never land, never exported**, shown
only with their idea (and hidden with the ideas switch).

## 7. Safe by design

- Ideas never change the map, the story or the timeline's events by themselves.
- Never in exports, posters, presentations or the globe.
- Every action can be undone; setting aside is the soft way to drop one; deleting only from Set aside.
- Kept in the project file as a new list; older projects open as before; kept maps and planets never change.

## 8. Every use: how the user would think

"You think" is the moment; "You do" the fewest steps; "You get" the result.

### A. Catching a thought while working

| You think | You do | You get |
|---|---|---|
| "A raid into Poland later, maybe 1259" (drawing land in History) | Ctrl+I, type, Enter | Kept with about 1259, Poland, the chapter; the brush still in hand |
| "Something should happen right here" | Ctrl+I; the pin is the pointer's place | An idea pinned there; it shows on the map at its time |
| "…after the ceasefire" | Type it in the words | The time is read: after The ceasefire (shown, can be removed) |
| "This is about Batu" | Type @Batu, or have him chosen | Linked; shows on Batu's page |
| "I must fix the coast near Riga" | Ctrl+I, kind: To do | A to-do; the home counts it |
| "Who wins the siege?" | Ctrl+I, kind: Question | A question; answered when ticked |
| "Names for the new capital: Nordhavn, Varberg" | Ctrl+I, #names | Found again by the tag or by Find |
| A route or a border to try | Ctrl+I, Sketch: draw an arrow | The idea with its pencil arrow |
| A picture from an atlas | Paste it into the box | Attached to the idea |
| Many thoughts at once | In the Plan's write line, Enter after each; or paste a list | One idea per line ("Keep as 7 ideas?") |
| An idea for the colours, or the film | Ctrl+I in Looks or Presentation | "For Looks" / "for Presentation"; no time needed |
| Interrupted mid-sentence | Esc | The words wait in the box next time |
| The timeline is playing | Ctrl+I | It pauses; the idea gets the date seen |
| Recording into an event (D656) | Ctrl+I | The idea is not recorded into the event; it gets its chapter |
| "Didn't I already…?" | Look at the hint under the box | "Close to: Into Poland and Hungary (an event)"; open it or add to it |
| The same idea twice | The hint shows the earlier idea | Keep both, or add to the earlier one |

### B. A loose time and place

| You think | You do | You get |
|---|---|---|
| "No idea when" | Nothing | At the end of its column, "no time yet" |
| "Sometime in the 2030s" | Type it, or When › A year or a stretch | A soft bar on the timeline |
| "After the ceasefire" | When › After an event, or drop it below the event | Moves when the ceasefire moves |
| "Between the siege and the ceasefire" | Drop it between them in the column | "After X, before Y" |
| "During the war (my period)" | When › During | Shows inside the period |
| "Before the story starts" (a backstory) | Any time before the first event | Allowed; ordered first |
| "In Poland, whatever its borders then" | Where: Poland | Follows Poland's land over time |
| "The steppe north of the Black Sea" | Sketch an area | A pencil area |
| A place but no time, or a time but no place | Fill only one | Both are optional |

### C. Thinking it through

| You think | You do | You get |
|---|---|---|
| "Sort the new ones" | Filter New; drag each to a chapter | New ones become "in the plan" |
| "In what order?" | Drag up and down | The column is the outline |
| "These two are one" | Choose both › Combine | One idea; words, places and links kept |
| "This is two things" | Split at a line of its notes | Two ideas |
| "Maybe A, maybe B" | A question with both in its notes; or two ideas with one tag | Decide later; set the other aside |
| "Not sure any more" | Set aside | Hidden, kept; Set aside filter brings it back |
| "Really gone" | Delete from Set aside | Gone (undo still works) |
| "Answered" | Tick the question, write the answer | Done; the answer kept |
| "Which matter most?" | ★ | Stars stand out; filter by key |
| "That idea from weeks ago" | Find (Ctrl+F on the page, Ctrl+K anywhere) | Found by words, notes or tag |
| "Group by theme, not chapter" | #tags | The tag filter |
| "The idea grew into a scene" | Write it in the notes | Any length, plain text |
| "Reword it" | Click the words | Changed in place |

### D. Making it real

| You think | You do | You get |
|---|---|---|
| "Ready: make it happen" | Make it an event | A card typed in place, filled from the idea; Enter adds it |
| "Not sure of the day" | Keep the rough time | "c. 1259" or a decade: dates the app has already |
| "These five, all at once" | Choose › Make events | Five cards in order |
| "These are a whole strand" | Choose › Make a chapter | A chapter with them in it |
| "This stretch is an age" | Make it a period | A period (D658) with its name and colour |
| "Draw it now" | Draw it in History | At its time and place; the sketch as a guide |
| "Where did this event come from?" | Look at the event's page | "From your idea, noted 19 Dec in History" |
| "Oops" | Ctrl+Z, or delete the event | The idea is back in the plan |

### E. Seeing ideas while working

| You think | You do | You get |
|---|---|---|
| "What did I plan around here?" | Look at the Story view | Pencil notes under each chapter |
| "Too busy" | Ideas: as dots, or hidden | A clean timeline |
| "What was planned for this place?" | Move the date in History | Pins and sketches while their time lasts |
| "What ideas about Poland?" | Open Poland's page | "Ideas about this" |
| "What is left?" | Open the project | Counts of ideas, to-dos, questions, new |
| "Show it to someone" | Present or export | No ideas in it, ever |

### F. The whole story

| You think | You do | You get |
|---|---|---|
| "A new story from nothing" | A new project opens on the Plan | Write ideas one per line; four-step note |
| "What is it about?" | Write the About line | Shown on the Plan and the home |
| "Beginning, middle, end" | Chapters as columns, ideas in order | The outline, before any event |
| "First all ideas, then sort, then dates, then events" | Work in passes with the filters | New → in the plan → in the story |
| "Plan the film" | Ideas for Presentation | Kept apart from the story's ideas |

### G. Big stories

| You think | You do | You get |
|---|---|---|
| "Hundreds of events" | Events in the columns: key only (or none) | The columns stay short |
| "Many chapters" | Narrower columns; scroll sideways; fold a column | All reachable |
| "Hundreds of ideas" | Filters, tags, Find | Only what is asked |
| "My linked maps" (D450) | Pin an idea on any map of the project | The pin knows its map |

### H. Edge cases

| What happens | Then |
|---|---|
| The event an idea is tied to moves | The idea moves with it |
| That event is deleted | The idea keeps the date it had, as "around"; a note says why |
| The event made from an idea is deleted | The idea goes back to the plan |
| A chapter is deleted | Its ideas go to Unsorted |
| A project with its own calendar | Ideas use its dates, as events do |
| Ctrl+I while typing a name | The box opens; the name being typed stays |
| An old project | Opens as before, with no ideas |

## 9. The pictures

1. `ideas-1-capture`: noting an idea while drawing in History (the Mongols, 6 December 1240).
2. `ideas-2-plan`: the Plan of a war story (7 events, 18 ideas), one idea open, its When menu.
3. `ideas-3-story`: the Story view with pencil lanes; an idea being made into an event.
4. `ideas-4-start`: a new story planned before anything is drawn.
5. `ideas-5-many`: a big story (116 events, 25 ideas), the key events only.

## 10. For building: what is kept

A new list in the project file, one row per idea: id; kind (idea, to-do, question); words; notes; when (none, around,
stretch, after, before, between, during; with the events or period it is tied to); where (a pin with its map, a thing,
or a sketch of lines and areas); chapter; about (links); tags; star; state (new, plan, story, done, aside); the event
made from it; where and when it was noted; order in its column; its history. Older files open with an empty list.

## 11. The order of building (a guess: 15 to 25 steps)

1. Ideas kept in the project; Ctrl+I and the box (words, kind, chips from where the user is); undo; set aside.
2. The Plan page: columns, ink and pencil in order, dragging, the idea's page, filters.
3. Make it an event (and events, a chapter, a period); the link back.
4. Pencil lanes on the Story view; the switch.
5. Places and pins on the History map; the Organiser's Ideas tab; things' pages; the home's counts; Find.
6. Sketches.
7. Reading a time from the words; pasting lists and pictures; tags; combine and split.

It does not wait for the timeline overhaul (D657 to D659): the Plan can sit beside today's timeline tabs, and joins
Story and List when those are built.

## 12. Five decisions for the user (recommendation first)

1. **Where**: a page of the Timeline room (Story · List · Plan) and noting from every room; not a sixth room.
2. **One kind of thing, the idea**, with to-dos and questions as kinds; it replaces D656's "notes pinned to things".
3. **Ideas shown in pencil** on the timeline and the map, with a switch; never exported.
4. **Sketching on the map** with an idea: yes, as a later step.
5. **Build this first**, before the timeline overhaul: noting and the Plan, then the rest.

## 13. Checked and guessed

Checked in the code: events always have a date, which can already be rough (circa, decade, century); only things
(countries, cities, people), drawn map features and relations between things have a notes field; Ctrl+I is used only on the projects page, the
plain I key only while giving land and in the flat tool. Projects can have their own calendars. Guessed: the number
of steps; that reading times from words ("about 1259", "after the ceasefire") works well enough in practice (it is
always shown, never applied silently); how many ideas a big project gathers.
