# Ideas: Plan mode (D662, part 3: being built, all but borders on star maps is in, D666 to D671), the sketchbook (D661) and the plan (D660), neither built

**Read part 3 first (at the end, D662): Plan mode, the other side of the same window. It is the one to build.** Part 2
(D661, a sketchbook) is replaced by it: the user did not want its look (paper, pencils, handwriting) nor drawing as its
form; its research (section 6) stays the ground of part 3. Part 1 (D660, an organised Plan) turned planning into a second
job and waits. What stays of both: part 3, section 10.

# Part 1: the first draft, an organised Plan (D660)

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
| Write in the notes of a country, a city, a person or an event | Only things that exist already have notes; nothing for a time, a place on the map, a chapter, or the story as a whole. |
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

Checked in the code: events always have a date, which can already be rough (circa, decade, century); things
(countries, cities, people), events, drawn map features and relations between things have a notes field (events were
missing here until D661); Ctrl+I is used only on the projects page, the
plain I key only while giving land and in the flat tool. Projects can have their own calendars. Guessed: the number
of steps; that reading times from words ("about 1259", "after the ceasefire") works well enough in practice (it is
always shown, never applied silently); how many ideas a big project gathers.

# Part 2: the second draft, a sketchbook (D661; replaced by part 3)

The user (22 December 2026): "Make another draft, truly analyse everything, because planning starts to become more like
a whole second thing when you start organising the plans and it's almost like the plans are it's own sort of mission or
thing to accomplish. Sure it is good that we can have an organised plan … but there should also be a system for me to
just write stuff down, and not only write stuff down but borders as well, and I can save those ideas that I have without
affecting the actual project. A system, a tool, even a page, where whenever I have ideas, and I don't even want to think
about the rest of my project, I can just do stuff, almost like doodling but with words and even borders and maps … find
other sources and see how other people do it, and if no one does it try to find several dozen different things, merge
them all into one really good and simple system that doesn't create any friction or barrier between me and my thoughts.
A tool and place in the software that isn't it's own thing, but it can be accessed anywhere at anytime."

**To try it**: `docs/research/ideas/second/try-it.html`, one page, opened in any browser: a photo of the software with a
working sketchbook on it. Pictures: `docs/research/ideas/second-1-page.jpg` to `second-7-only-when-wanted.jpg`.

## 1. The design in short

**A sketchbook lies at the bottom-right corner of every room. Press J, and paper slides over the work with the cursor
already in it. Esc puts it away.** Four things to know:

| | |
|---|---|
| **Type** | words, wherever you point |
| **Drag** | the pencil |
| **Drag with the right button** | rubs out |
| **Esc** | back to the work |

On a map a line is a border: rub one out and two countries are one, draw one and a country is two. A coloured pencil's
click colours a land up to its borders; typing then names it. Nothing is ever asked: no title, no kind, no date, no
folder, no saving. Nothing on the paper touches the project.

## 2. Why the first draft became a job

It copied how work is managed (tickets, columns, states) onto thoughts. A study of 533 scraps of information kept by 27
people says what happens then: "Starting in Outlook forces me to make a type assignment, assign a category, set a
deadline, and more; that takes too much work!"; "I would like to have time to organize what I've captured, but this
never happens."

| Barrier between a thought and the page | The first draft | The sketchbook |
|---|---|---|
| Getting there | Ctrl+I, a box | J, or a click on the paper in the corner; the cursor waits |
| Demands before the first mark | kind, time, place, chapter, about, tags, star (all optional, all shown) | none, and none shown |
| Choosing a tool | a sketch was a mode of its own | typing writes, dragging draws, the right button rubs: nothing to choose |
| Fear of a mess, or of spoiling the project | rows and columns ask for tidy sentences | pencil on paper; it cannot touch the project |
| Filing, and guilt about what is not filed | five states, "new" counted, columns to sort into | pages in the order they were made; no counts, no badges |
| Getting back to work | Enter, close | Esc |
| Finding it again | filters | the pages as pictures; the software's own Find reads their words |

## 3. How it works

**Opening.** J (Ctrl+J also while typing in a box), or the paper peeping out at the bottom right of every room, of the
start window (before any project is open) and, by key, of a running presentation, which waits. It slides over the right
part of the window; its left edge sets how wide; the work beside it stays usable and is not resized. It stays until put
away: Esc, J's own Ctrl+J, or its folded corner, which is where the paper lay. Within half an hour it opens as it was
left, the cursor under the last words; later on an empty page, last time's one page back.

**This map (Shift+J, or the small paper beside the corner).** The map in view turns into a pencil drawing at the same
place and size: coasts, the borders of the date shown, mountains shaded in pencil, rivers, faint names. Ready for
borders at once (picture 2).

**Writing.** Anywhere: where the cursor is, or where the pointer is. Words move, grow and take a colour like anything else.

**Drawing.** Graphite, six colours, a rubber, lying at the foot of the page; they sink while the hand is at work. No
widths, no settings. Resting at the end of a line gives it an arrowhead. What is drawn touching is one drawing: it moves
in one piece, with the words and colours inside it.

**Borders and colours** (picture 3). All lines are walls: coasts, borders, the user's own. A coloured pencil's click fills
what is closed in, on a map or on the bare page (a flag, a ship, a bubble round some words). Rub out a border and the
colour flows into both; draw one and it stops there. The old country's name goes when the user writes a name in the land.

**What happens next** (picture 4). "+" beside a map puts the same map again beside it, or, for the map that fills the
window, on the next page, to change a little. ‹ › turn between them; a play button runs them like a flip-book.

**Other maps.** The Map button: this map, its coasts only, the whole Earth, an empty sea (where a closed line becomes
land). Every kind of map the software has can be put on a page, a planet's or a city's too.

**Pages.** There is always an empty one at the end; no button for a new one. Each bears, faintly, when and where it was
made ("19 December, 22:10 · History · 4 March 2031"); a click there takes the software back to that room and date. The
page number shows all pages as pictures. Pictures and text can be pasted. A page can be saved as a picture.

**One book for everything**, kept beside the projects, in none of them: sharing a project never shares the doodles, and
an idea need not know yet which project it belongs to.

**Look** (picture 6). A sheet of paper in the software's dark frame; a neat pencil hand (Klee One, a free typeface, the
best read of 11 tried); lines with a pencil's grain; lands in slanting strokes of coloured pencil. Light paper, or night
paper. Rough on purpose: in a study, 54 architects preferred sketchy drawings for early drafts.

## 4. Small rules, found by using it

Most were faults in the try-out page first.

- Rubbing out a border leaves its neighbours whole where they meet. (At first the colour ran out over half of Europe.)
- A line drawn a little past a coast ends on it; one that stops just short reaches it.
- Resting at the end of a border does not make it an arrow: on a map a line from edge to edge is a border.
- The handles to move things come only when the pointer rests on a thing, and the right button rubs even on a handle.
- The same colour clicked again takes nothing away; the right button does ("Take the colour off").
- "+" on a map that fills the window does not shrink it: it goes on to the next page.
- Hints are written in pencil on the paper, one line, each shown twice at most.
- A letter typed is never lost, wherever the pointer is.

## 5. Forty moments

| The moment | What the hand does |
|---|---|
| **While working** | |
| A line for the narrator, in the middle of drawing a border | J, type, Esc |
| "Too slow here", on the timeline | J, type, Esc; the page says Timeline, 2033 |
| Two thoughts at once | type, click further down, type |
| One word that means nothing yet | the same; nothing complains |
| An idea while the story plays | J: it waits; Esc: it goes on |
| An idea before any project is open, or for another film | the paper is on the start window too |
| The thought grows | pull the paper's edge |
| The telephone rings half-way | leave it: it is kept |
| **Borders** | |
| What if these two join? | Shift+J, rub out the border |
| What if it breaks in two? | draw a line |
| Who holds what? | a colour, click, click, click |
| A new country on this coast | a line from coast to coast, a click, its name |
| The army's way | a line, rest: an arrow |
| And then? | + |
| Three ways the war could end | the map three times on a page |
| No, not that | Ctrl+Z, or rub |
| The borders of 1259 | go to 1259, Shift+J: the map shown is the map drawn on |
| On a planet of my own; a city's walls; spheres among the stars | the same: the map in view |
| **A world that is not there yet** | |
| A continent from nothing | Map, An empty sea; a closed line is land |
| Its countries | lines, colours, names |
| An island chain in the margin | draw it there |
| It is good: now for real | "Trace this map" (section 8) |
| **Thinking** | |
| This leads to that | an arrow between the words |
| These belong together | a loop round them; colour it |
| Roughly in this order | a line with ticks, years under it |
| Their flag | draw it, colour its fields |
| A picture from the web | paste it, draw on it |
| The big thought | pull its corner: bigger |
| This over there | rest the pointer, drag the dots; several: a loop with Shift |
| Just scribbling | an ugly page costs nothing |
| **Coming back** | |
| The next morning | an empty page; last night's is one back |
| Where was that about the ice? | the pages as pictures, or Find |
| What was I looking at then? | click the page's date |
| Building from a sketch | leave it open at the side |
| Three hundred pages later | pictures by month; Find |
| **Making it real (never needed)** | |
| This belongs on Greece | drag the words off the paper onto Greece: a note there |
| This is an event | right click, Make it an event |
| This land, exactly | right click, Make this land in History |
| Show it to a friend | save the page as a picture |
| Give the project to a friend | the book stays home |

## 6. Where it comes from: 47 things looked at

Read in the original: 10 (marked •, the first named in its row). The others only through search summaries, so their
details are less certain. **None found does all of it**: Felt draws on maps but fills nothing up to a drawn border;
MapChart colours only whole countries; Paint has the line and the bucket, but no words to move, and lies outside the
software; OneNote and Scapple have no maps.

| Looked at | Taken | Left |
|---|---|---|
| • [Information Scraps](https://people.csail.mit.edu/msbernst/papers/TOIS-final-with-refs.pdf), a study (2008) | nothing asked first; one stream in order; words and drawings together | sorting later: it "never happens" |
| • [Muse](https://www.inkandswitch.com/muse/), Ink & Switch | "No chrome"; ink everywhere; no modes ("users forgot what mode they were in") | no typing at first ("a huge missing capability") |
| • [Capstone](https://www.inkandswitch.com/capstone/), Ink & Switch | "collect raw material, then think about it" | the tool palette ("clumsy and error-prone") |
| • [Formality on demand](https://www.inkandswitch.com/ink/notes/formality-on-demand/); [Shipman and Marshall](https://researchr.org/publication/ShipmanM99) (1999) | structure only when wanted | "premature formality" |
| • [Daily notes](https://maggieappleton.com/daily-notes), Maggie Appleton | "an open text input as fast as possible"; pages not named | |
| • [mymind](https://mymind.com/the-folder-is-dead-a-letter-from-our-founders) | no folders | sorting by machine |
| • [Stevenson](https://en.wikisource.org/wiki/Essays_in_the_Art_of_Writing/My_First_Book:_'Treasure_Island') on Treasure Island | the map drawn first, the story out of it ("the map was the most of the plot") | |
| • [Storyboarder](https://wonderunit.com/storyboarder/) | few tools, on purpose | |
| • [RimWorld's plans](https://www.rimworldwiki.com/wiki/Plan); [Factorio's ghosts](https://wiki.factorio.com/Ghost); [Prison Architect](https://www.gamepressure.com/prisonarchitect/planning/z251ff) | drawing that does nothing, over the real map | |
| • [Felt](https://help.felt.com/annotations/annotations) | pencil, words and arrows on a map | some 14 tools |
| [Quick Note](https://support.apple.com/guide/notes/apdf028f7034), Apple | a corner of the screen; the way back to the place | |
| [SideNotes](https://apptorium.com/sidenotes) | slides in from the side | |
| [Tot](https://apps.apple.com/gb/app/tot/id1491071483?mt=12) | no tags, no folders | only seven pages |
| [Drafts](https://docs.getdrafts.com/docs/editor/new-drafts-and-pinning) | after a while away, an empty page | the inbox |
| [Heynote](https://github.com/heyman/heynote) | one place, always there | |
| [Scrivener's Scratch Pad](https://www.literatureandlatte.com/blog/5-ways-to-record-notes-in-your-scrivener-project) | belongs to no project, open without one | a plain list |
| [Scapple](https://www.literatureandlatte.com/scapple/overview); [OneNote](https://support.microsoft.com/en-us/OneNote/take-and-format-notes) | click anywhere and type | |
| [Obsidian Canvas](https://obsidian.md/canvas); [Milanote](https://milanote.com/product/note-taking); [Freeform](https://thesweetsetup.com/infinite-canvas-app-roundup-comparing-miro-freeform-obsidian-canvas/) | words, pictures, arrows side by side | cards and boxes; a canvas without end to get lost on |
| [Kinopio](https://about.kinopio.club/about) | click and write; friendly | |
| [Excalidraw](https://github.com/excalidraw/excalidraw/); [Paper](https://www.engadget.com/2015/09/21/the-making-of-fiftythrees-beloved-paper-app-for-the-iphone/) by FiftyThree | a hand-drawn look; no widths, no settings | |
| [Flipnote Studio](https://en.wikipedia.org/wiki/Flipnote_Studio) | the flip-book | |
| [Procreate's QuickShape](https://help.procreate.com/procreate/handbook/guides/quickshape) | rest at a line's end | shapes made neat |
| [Clip Studio](https://tips.clip-studio.com/en-us/articles/591) | filling in spite of small gaps | |
| [PureRef](https://www.pureref.com/handbook/features/) | nothing on it but one's own things; paste | |
| [Ableton's Session View](https://ableton.com/en/classroom/support/first-steps-ableton-live/lesson-session-view) | ideas beside the piece, not in it | |
| [InDesign's pasteboard](https://creativepro.com/pasteboard-primer); [Blender's Annotate](https://docs.blender.org/manual/en/2.93/interface/annotate_tool.html) | scraps where the work is; one pencil in every editor | |
| [Architects' yellow trace](https://archinect.com/forum/thread/97348/yellow-trace-paper-whats-the-dealio); [Morpholio Trace](https://apps.apple.com/app/id547274918) | thin paper laid over the real drawing; it "always looks like a work in progress" | layers to manage |
| MapChart; [blank maps for alternate history](https://www.alternatehistory.com/forum/threads/a-blank-map-thread.25312/), in Paint | click a country, it is coloured; the line and the bucket | whole countries only |
| [Phantom Hourglass](https://www.nintendolife.com/news/2021/04/feature_zelda_phantom_hourglass_is_secretly_one_of_the_best_zeldas); [Etrian Odyssey](https://retronauts.com/article/611/etrian-odyssey-v-a-diy-tribute-to-the-art-of-game-mapping) | writing on the map itself is a pleasure | drawing everything by hand |
| [Civilization's map tacks](https://forums.civfanatics.com/threads/map-tacks.621873) | | a real map "perpetually covered in pins" |
| [Buxton](https://cspages.ucalgary.ca/~saul/wiki/uploads/SketchingLectures/sketching-whatisasketch.pdf) on sketches; [54 architects](https://www.chi1996.chistatic.hosting.acm.org/proceedings/papers/Schumann/chi96fi.html) (1996) | quick, cheap, plentiful, thrown away; rough looks for early drafts | |
| Two studies: [doodling](https://bps.org.uk/research-digest/what-does-doodle-do-it-boosts-your-memory-and-concentration) (29 % more recalled, only 40 people); [unfinished goals](https://pubmed.ncbi.nlm.nih.gov/21688924/) | writing it down frees the head | |
| [Tesler](https://en.wikipedia.org/wiki/Larry_Tesler) on modes; the [collector's fallacy](https://zettelkasten.de/posts/collectors-fallacy/) | no modes; it shows one's own marks, not a collection | |

## 7. New in it, not asked for

1. The map in view turns into a pencil drawing at its place, mountains and all.
2. Borders as pencil lines: rub one out, two lands are one.
3. A land's old name makes way for the one written in it.
4. "+" and the flip-book: history sketched as "and then?".
5. An empty sea where a closed line is land.
6. Colour in anything closed: flags, ships, bubbles.
7. What touches moves together.
8. Pages know the room and the date, and lead back there.
9. The paper is there before a project is open, and while a presentation runs.
10. Words dragged off the paper stick to the map as a note.
11. The sketch as tracing paper under the real tools.

## 8. Only when wanted: the way into the project, and what stays of the first draft

On a right click, never offered by itself (picture 7): **Make it an event** (the event window opens with the words in
it, at the page's date), **Stick it on something** (or drag the words onto it: a note there), **Make this land in
History** (the land drawn, along its own borders, waiting for a name and a date), **Trace this map** (the drawing lies
faintly under History or Map Studio while the real borders are drawn). The page keeps its sketch.

The first draft's **organised Plan waits**: use the sketchbook for some weeks, then see whether it is missed. If it is, it
comes back smaller: the story's chapters with their events and, in pencil, events not decided yet, filled by dragging from
the pages. Without kinds, states, filters and counts. Notes stuck on things come with the sketchbook already.

## 9. Left out on purpose

Titles, folders, tags, kinds, states, reminders, badges, search filters; pencil widths and settings; layers; an endless
canvas; neat shapes; anything the software writes, sorts or suggests by itself; the pages in exports or in a shared
project; a mode for drawing and one for writing.

## 10. For building (a guess: 8 to 12 steps)

1. The paper in every room: corner, J, Esc, width, pages, words; kept beside the projects, saved as one types.
2. Pencils, rubber, colours in closed shapes; moving and sizing; undo of its own.
3. Maps on the page: This map in place, coasts, the Earth, an empty sea; borders rubbed out and drawn; names.
4. "+" and the flip-book; all pages; Find; pasted pictures; saving a page as a picture.
5. The way into the project: note, event, land, tracing.

To be checked when it is built: the software's status line and the timeline's right end must make room for the corner;
maps without borders (a globe, a galaxy) as a faded picture to draw on; two windows open at once must not overwrite each
other's pages; the right button moves the map elsewhere in the software and rubs here.

## 11. Decisions for the user (recommendation first)

1. **Build the sketchbook first**, and let the organised Plan wait? (Yes.)
2. **One book for everything**, or one for each project? (One: a page remembers the project it was made in.)
3. **Light paper or night paper** to begin with? (Light; the other is one click away. Try both.)
4. **Does the right button feel right** as a rubber? (Try it; else the rubber in the tray only.)

## 12. Checked and guessed

Checked by using the try-out page with a mouse and a keyboard driven in the test browser (41 checks, all as promised):
words typed straight after J arrive whole; drawing, arrows, rubbing out, filling, naming, undo, moving in one piece,
loops, pasting, pages, the flip-book, a note on the right country; the drawn map lies exactly on the real one. Without a
graphics card the big map is drawn in 0.4 s, a click colours a land in 0.2 s, rubbing takes 0.04 s a step. In the
try-out page the software behind the paper is a photo, and "Make it an event", "Make this land" and "Trace this map" only
say what they would do. Not checked: how it feels to the user; a book of hundreds of pages; planets', cities' and star
maps as drawings. Guessed: the number of steps; that half an hour is the right pause; that a small paper in the corner is
noticed and does not disturb.

# Part 3: the third draft, Plan mode (D662): the one to build

The user (22 December 2026), on part 2: "being able to shift from plan mode to the actual real mode in just a button,
maybe like backwards slash or something like that changes it instantly, no new window or anything like that. But also
just a button maybe in the top right that is an on and off switch from planning mode to work mode. Also do not make the
planning tool like drawing, do not make it look like a creative little … thing, it needs to match the aesthetic of the
software where it works for functionality. Like if I am planning on something that looks like a children's app, while I am
thinking and my creativity is going towards a direction of something for adults, it's really going to hinder and create
friction … If I'm looking at something with an aesthetic of one emotion, then all other emotions will be interrupted."

**To try it**: `docs/research/ideas/third/try-it.html`, one page, opened in any browser: its Work side is a photo of the
software, its Plan side works. Pictures: `docs/research/ideas/third-1-work.jpg` to `third-4-timeline.jpg`.

## 1. In short

**Every room has two sides, Work and Plan. `\`, or the switch at the top right, turns the window over at once, and back.**
The map, the date and the place stay exactly where they are. What changes the project goes out of sight; a column of notes
comes at the right, the cursor already in it. Nothing done in Plan touches the project.

| In Plan | |
|---|---|
| Type | a note |
| Click the map, type | words at that place |
| Drag on the map | a border, a country (a ring) or an arrow |
| Click a border | it goes, the two countries are one |
| Click a name | another name |
| Drag a name onto another country | it takes it |
| On the Timeline: click a time and type, or drag a stretch | a planned event |
| Right click | the rest, "Put into the project" with it |

## 2. Why the second draft was wrong

Paper, pencil lines and handwriting say "play", whatever is being thought: a massacre, a betrayal, a treaty at two in the
morning. A tool with a mood of its own cuts across the user's. That what a tool shows acts on the work is also measured: in
a [study](https://research.adobe.com/publication/affective-computational-priming-and-creativity) (Lewis, Dontcheva and
Gerber, 2011) a picture placed inside a sketching program changed how good the sketches were. (Known from search summaries
only. There a cheerful picture helped; it says that a tool's look is not without effect, not that a neutral one is best. No
study of that was found; the user's own experience decides.)

Three rules, for Plan and for any tool to come:

1. **No look of its own.** The software's panels, letters, colours and wording. The only colours are the map's; the only
   voice is the user's.
2. **No character.** No cheerful hints, no examples to inspire, no pictures in empty places, no praise, no movement.
3. **Planned looks planned by the sign the software has already**, a dashed line, and by nothing else.

## 3. The switch

- **`\` at any time**, also while writing. **Work | Plan** at the far right of the top bar, in every room at the same
  place; the lit half says where one is, a click anywhere on it turns it over.
- **At once**: no movement, no loading, no question.
- **Held, it is a look across**: longer than a third of a second, and `\` shows the other side only while it is held.
- **Each side is left as it was**: the half-written word, the cursor, the tool in hand, what was chosen, an open window.
  The place on the map and the date are shared: zoom in Plan, and Work stands there too.
- **Where one is stands in three places**: the switch, the line above the map ("Plan · Nothing here changes the project")
  and the line at the bottom, which also says what the hand would do ("Let go: a border here").

Others have it: [Ableton Live](https://www.ableton.com/en/live-manual/12/live-concepts/) turns one window between loose
ideas and the finished piece with the Tab key or a control at the top right;
[Figma](https://help.figma.com/hc/en-us/articles/15023124644247) between designing and building with Shift+D or a switch.
What goes wrong there: people get in by accident and ask how to get out
([Figma](https://forum.figma.com/t/how-can-i-turn-the-dev-mode-off/47784),
[Photoshop's Quick Mask](https://community.adobe.com/questions-712/quick-mask-how-to-i-get-rid-of-it-1107395)). Hence the
same key and the same place in both directions, and that a wrong press costs nothing.

## 4. What is on the screen

**What only looks stays; what changes the project goes. Nothing that stays moves.**

| Room | Goes | Stays | Comes |
|---|---|---|---|
| History | tool strip, lists, Properties, "Record into…", "+ Event" | map, date, Play, Compare, the view, zoom | Notes; more of the same map where the lists were |
| Timeline | the right column, making and changing events | tracks, small map, groups, Find, zoom | Notes; planned events |
| Looks, Presentation | their controls | the picture | Notes; words on the picture |
| Map Studio, the globe, star and city maps | their tools | the map | Notes; words and arrows (borders where the map has countries) |
| The start window | nothing | the projects | Notes that belong to no project |

## 5. Notes

One column, the oldest above, an empty line always waiting at the end. **A note is its words and, if something was done to
them, its own version of the map (a small picture) and its planned events (a line each).** Click it: its map shows. Small
and grey above it: when it was written, and the story's date where it is another than the note's before.

- Never asked: title, kind, folder, state, colour, saving. Never shown: counts, reminders.
- **Ctrl+Enter**: the next note, on the project's own map. **Ctrl+Shift+Enter**: the next note on this one's map ("and
  then?"). After half an hour away, or on a new day, the cursor waits in a fresh line, the last note right above it.
- **Ctrl+Z takes back the last thing, whatever it was**: words, a border, an event, a removed note.
- Find reads the words, the names on the notes' maps and the planned events. The software's own Find reads them too.
- The column pulls wider; a double click on its tab fills the window, for writing at length.

## 6. The map

- A note's map begins as the project's at the date shown and is its own once changed; what changes in the project later
  does not alter it. "As in the project again" starts it afresh.
- **A line is judged while it is drawn, and the bottom line says as what.** From edge to edge of a country: a border; the
  smaller part becomes a country, in the palette's colour that stands out best there, its name waiting to be typed. A
  closed ring: a country, also on no one's land. Anything else: an arrow. Guessed wrong: right click, "Make it a border" or
  "Make it an arrow".
- Planned borders are dashed; all else looks as in the project. Names keep their places as long as they fit.
- **Coasts only**: the same map without countries, for a world begun afresh.
- **Show the plan while working** (the ≡ of the notes): the planned lines, faint, over the real map while the real borders
  are drawn.
- Another date (the date bar works in Plan): the project's map at that date; what is planned there is another note. A click
  on a note leads back to its date and place.

## 7. The timeline

Click a time and type: an event, dashed, with nothing but its words. Drag: a stretch of time. Drag it: another time; click:
other words. The events of every note stay in sight, those of the other notes greyer; a click on one leads to its note.

## 8. Into the project, only when told

Right click → **Put into the project**. A note's map: its borders, names and countries as one new event at its date, the
note's words as the event's text; the window turns to Work with it chosen, and one Ctrl+Z takes all of it back. A planned
event: an ordinary event at its time. The note stays as it is. Nothing is ever offered, counted or marked as done.

## 9. Small rules, found by using it

- Lakes belong to the country round them, or a line that crosses one ends there. A line begun or ended a little past an
  edge ends on the edge; one that goes far beyond is an arrow.
- Water counts for nothing in a border, or an arrow over a sea would divide the coasts.
- Dragging begins on a name: the name is carried. An arrow begins beside it. (The bottom line says which.)
- A click that leaves no words leaves nothing. Clicking away only closes what is open; the next click writes.
- A new country's colour must differ from all neighbours', not only from the one it was cut from.
- The small picture shows only the place where something is planned; when all is taken back it goes.
- The turn is made on the key's way down, or it feels slow.

## 10. From parts 1 and 2

| Stays | Goes |
|---|---|
| Nothing asked before the first mark; one stream by time; no folders, states, counts | Paper, pencils, handwriting, the rubber, the flip-book, any look of its own |
| The map in view at its own place; borders removed and drawn; an empty earth | Freehand doodles, flags, bubbles, blank pages |
| There in every room and before a project is open | The paper in the corner, J and Esc |
| "What happens next" (now Ctrl+Shift+Enter) | The same map drawn over again as a sketch |
| Into the project on a right click only; never in exports nor in a shared project | One book for everything: a plan is now its project's other side |
| Loose times and chapters as columns (part 1): wait until missed | Kinds, states, filters |

## 11. For building (a guess: 6 to 9 steps)

1. The two sides of the window, the switch, the key; each side kept as left.
2. The notes: writing, keeping, undo, Find, the start window.
3. The map: words, arrows, borders, rings, joining, names, colours, small pictures.
4. The timeline's planned events (that page is area 10's, and D659 redesigns it: agree on it first).
5. Into the project; the plan as a guide.
6. The other rooms.

**There already** (`src/domain/commands.ts`): dividing a land along a line (`splitTerritory`), joining (`mergeTerritory`),
giving a ring of land (`giveLand`). The plan runs them on a copy; "Put into the project" runs the same ones on the project,
so what comes is what was seen. Notes are kept like the border pen's drafts (D27): in the project's folder, outside its
history.

**To be checked then**: the turn within a frame or two at the user's window size, also in the terrain view (both sides must
be kept ready, the map not made anew); a line's result in under 0.2 s on a map of 200 countries; two windows open at once;
a border over the date line. `\` stays a letter in a field for a path. A keyboard without a `\` key of its own (German,
French) writes it with two or three keys, and today's shortcut refuses a key pressed with Alt or Option: there the key at
the same place should do it.

## 12. Decisions for the user (recommendation first)

1. **`\` for Plan**: today it shows the map alone, without panels. Move that to Shift+`\`? (Yes; nothing else uses it.)
2. **A new note begins with the project's own map**, or carries on with the one in view? (The project's; Ctrl+Shift+Enter
   carries on.)
3. **One plan for each project**, and loose notes on the start window? (Yes.)

## 13. Checked and guessed

Checked on the page to try, with a mouse and a keyboard driven in the test browser (`third/checks.cjs`): 60 promises, all
kept, among them: the map does not move by a pixel at the turn; a letter typed right after it lands in the notes; the
project does not change by a pixel until told; everything can be taken back and put forward again. The turn takes 5
thousandths of a second there (33 with five browsers running at once). The page's map beside a photo of the real software:
1.5 % of the pixels differ (names, roads, cities, buttons). It also works in five window sizes and inside a strict frame.
Not checked: how it feels to the user; the turn in the real software; hundreds of notes; other kinds of map. Guessed: the
number of steps; the third of a second; the half hour; how often a line is judged rightly (the examples tried all are, but
they are the maker's own).
