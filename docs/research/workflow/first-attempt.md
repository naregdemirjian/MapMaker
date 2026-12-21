# The workflow: the first attempt (21 December 2026, D655; replaced by the second attempt, D656, in `docs/WORKFLOW_PLAN.md`)

**Planned, nothing built.** The user (21 December): "analyse the entire software and see how we can improve the
entire workflow of it. Because there are so many bits and pieces all over the place, and like there's always
several ways to do the exact same thing … I want you to plan, design, and create ideas, several dozen ideas … So
it's much more basic but doesn't lose any of its customisation capabilities … I don't think you should remove any
of them, but there has to be a better way to do all of this so I don't need to flick and click all over the place
just to get somewhere I want to be … I don't want you to build anything now, just plan." Then: "do the planning
without me". The decisions that are the user's are at the end, with a recommendation each.

Pictures: `docs/research/workflow/` (today's six pages; the same job's path today and in the design; four drawn
screens of the design). The drawn screens are made with `mock/make.py` over crops of the app's own map and
timeline; `journey.mjs` measures the job on the real app, `path.py` draws a path. The two inventories list, with
their places in the code, every window, screen, place of settings, time control and search box
(`inventory-screens.txt`) and every way in for 25 everyday actions (`inventory-routes.txt`): the building's work lists.

## In one paragraph

The app is built by job: five studios on six pages, each "its own piece of software" (D234, `docs/STUDIOS_PLAN.md`),
each with its own arrangement of the same 27 panels. But a person works on a thing: one country's land is drawn in
History, its border set on the Looks page, its events made on the Timeline page and its shots on the Presentation
pages. So the person travels, and each gap between pages was patched with another way across: 27 "↗" jumps to
another page, half copies (History's Looks tab: three settings and a link away), windows that are also panels or
also inline, and new kinds of map with screens of their own. **The plan: one window whose parts never move; choose a
thing and everything about it is in one place (the Inspector); one Time area; one search; one visible home for each
action. The studios stay, as focus tabs that change the tools and what opens first, not the window. Nothing is
removed: the depth stays, folded under "More", in place.**

## What was found (read in the code, 21 December; the job measured on the real app)

| What | Today |
|---|---|
| The everyday job: record a new event in 1240 into a group, draw land for the Mongol Empire, stop, thicken its border, see the event on the Timeline | **18 steps, 4 page changes, 1 window over the map, the pointer 5.1 screen widths** (`journey.mjs`) |
| Ways in for 25 everyday actions (make an event, open a look, change the date, delete, rename, export…) | **667**: 200 visible buttons, 80 menu items, 84 right-click items, 74 keys, 75 gestures, 23 in the search. A thing's look 42 (17 visible), the map's settings 45 (22 visible), the date 50 (16 visible), undo 20 (11 visible buttons) |
| Pages, and arrangements of the window | 6 pages in 5 studios; 7 arrangements (flat maps have one more) of 27 panels |
| Named windows | 45, and about 15 more prompts and popups |
| Screens with their own top bar, menus and timeline | 4: the projects, the star maps' screen, the Planet Studio, the Galaxy Studio |
| Finders (type to find) | 6: the search box, the star maps' palette, Find an event, Find an effect, Find a setting, Find a key; 21 search and filter boxes in all |
| Date and time strips | 7: the time bar, the date in panel heads, the date chip, the Looks page's stage bar, the star maps' date bar and timeline, the globe's sun clock, the Planet Studio's deep time |
| "↗" jumps to another page | 27 (about 22 different labels), plus "Back to it" notes and "← Back" |
| Right-click menus; button menus; kinds of ☰ and ≡ | about 37; about 25; 10 |
| Ways into the New event window | 17 (about 8 of them visible buttons), and 3 buttons to finish it |
| One map setting (what it shows, calendar, sea level, statistics) | each a window and inline in Properties (⧉); calendar and statistics a panel too |
| How a change appears on the map | set in 4 places (the change, the event's look, a shot's transitions, the record length) |
| The look of labels | 3 ways in (a window, the Parts panel, a country's Label) |
| Keys with more than one meaning | F, B, P, T, A (a tool on one page, something else on another), Ctrl+F, ← →, Ctrl+Z; the star maps their own letters |
| Actions in no menu, or in another thing's menu | copy and paste look, Alone, Frame, ] and [ in none; today's countries and cities and Names and labels under Events, Data sources under Help, the Earth's heights under File |
| App settings in two or three places | interface size, help texts, guides |
| Two of the same | two shot systems (Presentation and the star maps' Shots); two finders; flat maps' tools as a column or a bar |
| Dead | a window name nothing opens (border shifts); the star maps' unused tool bar |

## Why it became so

1. **Studios split a thing by job.** Each studio was planned as its own program (`docs/STUDIOS_PLAN.md`), the
   Looks panel "the only place looks are set". So a thing has no single home, and each page arranges the same
   panels its own way: a list or a button is in a different place on every page.
2. **Each gap got a patch, never a merge**: a jump link, a half copy, the same settings as a window and as a
   section, a panel on one page and a window on the others.
3. **New kinds of map brought their own screens**: the star maps a whole second app (top bar, three menus, modes,
   tools, lists, three inspectors, timeline, search, right-click menus, shots); the flat maps two forms of tools.
4. **Every new feature added a way in where it was asked for**: routes were added, never gathered.

## The new core ideas (eight rules for every screen)

1. **One window that stays still.** Top bar; tools on the map's edge; Contents and Library on the left; the map;
   the Inspector on the right; Time at the bottom. The same on every focus and every kind of map.
2. **Choose a thing, and all of it is in one place**: the Inspector, its sections in the same order for every kind.
3. **Studios are focuses, not places**: a focus tab changes the tools in hand, which sections open first and how
   tall Time is; never the window.
4. **One visible home for each action**; the menus, the keys, a right-click and the search lead to the same place.
   A thing's right-click is the same list as its ☰ in the Inspector.
5. **Simple first, all of it in place**: each section shows the everyday settings; "More" unfolds the rest there,
   never in another place. Nothing is taken away.
6. **Work in place, not in windows**: forms open in the Inspector or on the bar over the map; windows only for
   what truly stands apart (files, projects, the app's settings, the two studios).
7. **Every kind of map in the same window**: Earth, planets, flat and city maps, star maps, solar systems,
   galaxies; their own tools in the strip, their own things in Contents.
8. **Make once, use again**: styles, effects, kinds, types and templates in one Library beside Contents; dragged
   onto a thing or given with "Give to…".

## The design: one window

![one window](design-1-one-window.jpg)

- **Top bar, one row**: menus | the map path (Project › The Earth ▾) | the focus tabs (Map Studio, History,
  Timeline, Looks, Presentation) | Search everything (Ctrl+K) | undo, redo | Export.
- **Left edge of the map**: the tool strip of the focus (Select and Hand first). Over the map's top left: the
  options of the tool in hand. Over its top right: the views (Map, Terrain, Globe…).
- **Left side**: Contents (every thing in the map, in sections, one filter) | Library (everything to use again).
- **Right side**: the Inspector of the chosen thing; with nothing chosen, of the map.
- **Bottom**: Time, a strip that pulls up into the full timeline (`design-2-time-pulled-up.jpg`), then the
  status line (the tool's hint once, saved, messages, problems).
- Looks in one place: `design-3-looks-and-library.jpg`. One search for things, actions, settings and help:
  `design-4-search.jpg`.

## The same job, today and in the design

| | Today (measured) | The design (drawn, not built) |
|---|---|---|
| Steps | 18 | 10 |
| Page changes | 4 | 0 |
| Windows over the map | 1 | 0 |
| The pointer's travel | 5.1 screen widths | 3.0 |

Today (`today-path.jpg`): History tab, date, + Event, then a window (name, type, group, Create), the country in the
list, the brush, draw, Stop, Looks…, "Open in the Looks studio ↗", Effects and borders, the border, back to History,
the Timeline page to see the event, back. The design (`after-path.jpg`): History, the Mongol Empire on the map, the
date, ● Record, its name and group on the bar, draw (the brush is in hand: the country is chosen), Stop, the border
in the Inspector's Look, pull up Time.

## The ideas (80)

**The window**
1. **One window that stays still** (rule 1); today 7 arrangements of 27 panels, things changing place by page.
2. **Studios become focus tabs**: same names, same tools; a tab changes the tools, the sections open first and
   the height of Time.
3. **One top bar in one row**: menus | map path | focus tabs | search | undo, redo | Export (today a menu bar, a
   studio bar and a hint row).
4. **The views on the map's corner**: Map | Terrain | Globe (3D, Chart, Orbits on space maps), a small switch.
5. **Fixed by default, docking kept**: Window › "Customise layout" turns on today's docking, floating and saved
   arrangements; without it nothing is dragged off by mistake.
6. **Fold the sides**: one click folds a side to its edge; Tab hides both sides and Time for a clear map.
7. **One status line**: the tool's hint once (today twice), saved, jobs, messages, problems.
8. **Forms beside the map, not over it**: a new event, layer, link, body; merge, give regions, divide: in the
   Inspector or on the bar over the map, never a window over it.
9. **About a dozen windows remain** (of 45): projects, settings, keys, versions, data sources, getting started,
   the new-map gallery, Export, Bring in, the heights download, the computer test, the Planet Studio, the Galaxy
   Studio.
10. **The tidy-up's 20 points (D654) as the skin**: one font, five sizes, one spacing ruler, one look of button,
    section, list row and icon.

**Contents (the left side)**
11. **One Contents list** for six list tabs (countries, characters and cities, events, areas, maps, layers):
    sections that fold, each with its count and a +.
12. **One filter** at its top, for every section (today one per list, and more in the Timeline, Table, Outline).
13. **Sections follow the kind of map**: stars, groups, routes on star maps; bodies on solar systems; a city's
    layers on flat and city maps.
14. **Groups are folders**: event groups and groups of countries; drag a row in.
15. **Every row alike**: colour, name, count; eye and lock on hover; right-click = the thing's ☰.
16. **Choosing takes you there**: a click chooses (as on the map); a double-click frames it.
17. **"+" makes it in place**: a new row, its name ready to type; the Inspector names its first step ("Draw its
    land").
18. **The Library beside Contents**: styles (saved looks), effects, kinds and stamps, event types, label styles,
    name lists, ready-made story-line charts, character icons, star themes; drag onto a thing or "Give to…"
    (today in the Effects panel, the flat library, the Event types and Names and labels windows, Themes, Story
    line design).

**The Inspector (the right side)**
19. **One Inspector** for Properties, Looks, Parts, the effects of a thing, Shot settings and the star maps' three
    inspectors.
20. **The same sections in the same order** for every kind of thing: name and kind / When / Where (land, shape,
    place) / Look / Story (events, relationships, names over time) / Notes and pictures / Used in (shots, maps of
    its own, links).
21. **Its main actions under its name**: two or three for its kind (a country: Draw land, New event; an event:
    Record, Make a shot; a shot: Play, Export) and ☰ for all of them.
22. **Nothing chosen = the map**: name, kind, calendar, sea level, what it shows, terrain, statistics, links, all
    labels and cities (today 7 windows, some also inline or a panel); ⧉ still pops a section out.
23. **The project in the Inspector**: its name in the map path opens it there (picture, versions, sources and
    credits).
24. **Several chosen, edited together**: their shared sections; "Make a group of these".
25. **Simple first, More in place** (rule 5).
26. **Open sections remembered** for each kind of thing.
27. **Its changes over time in Where**: "23 changes ›" shows them in Time.
28. **How a change appears: one place**, the change's Look (today 4); a shot may still set its own.
29. **Problems where they are**: a thing's at the top of its Inspector; all of them from the status line (today
    the History health window).
30. **Settings found by search**: a setting found opens its section with it lit (today only two panels can).

**Time (the bottom)**
31. **One Time area**: a strip everywhere; pulled up, the full timeline in place. The Timeline focus is Time tall.
32. **Four views of Time**: Tracks, Story line, Table, Outline, switched at its corner (today four panels).
33. **● Record makes the event in place**: type its name and pick its group on the bar, draw, Stop on the same
    button; the rest of the event in the Inspector (today a window with 17 ways in and 3 ways out).
34. **One date box** (today 7 strips); the globe's sun and the planet's deep time stay their own clocks, drawn
    alike.
35. **Groups and types, one place each**: types in the Library, groups as folders in Contents; Time filters by the
    same groups (today two panels, a window and a popover besides).
36. **Clips are a view of Time** in Presentation: one timeline for history and shots.
37. **Branches folded away** in the map path, shown when there are any (little weight on them: the user).
38. **Compare from the date box**: one Compare beside the date (today also in the View menu and the map's ☰).
39. **Play, speed and loop once**, at Time's left, the same in every view.
40. **The same keys for time everywhere**: ← → a day, PgUp/PgDn a year, Space plays (the star maps too).

**Maps and links**
41. **The map path**: Project › The Earth ▾; the ▾ lists linked maps, all maps, "+ New map…".
42. **One gallery for new maps** (today a window or a panel).
43. **Links in the Inspector**: a map's links in Used in; drag a map from the path onto a thing; "Link to…" in ☰.
44. **Back and forward**: Alt+← / Alt+→ and two arrows by the path, through maps and focuses.
45. **Views never change a map** (D438): Globe, 3D, Orbits, Chart, Picture on the corner switch; the space maps'
    view buttons move there.

**Tools**
46. **One tool strip, one pattern** on every map: Select and Hand first, then the focus's tools in stacks.
47. **The tool's options on a bar over the map**: size, who gets the land ("Gives land to ▾"), what a stroke makes.
48. **One key, one meaning** (today F, B, P, T, A, Ctrl+F, ← → and Ctrl+Z each mean different things on different
    pages; the star maps use their own letters).
49. **One way to finish drawing**: Enter finishes, Esc cancels, everywhere.
50. **A question asked once**: "What does this drawing mean?" remembers; its answer shows on the bar to change.
51. **Choices on the bar, not in windows**: split, merge, give regions, divide among cities.
52. **Flat and city maps' tools in the same strip**: steps (ground, water, land, roads, buildings…) as tool groups,
    makers as tools with their settings on the bar (today a column or a bar, by whether a panel is shown).

**Looks**
53. **A thing's look in its Look section**, the same in every focus: style, colour, border, label; More: fill and
    pictures, effects, special borders, label design.
54. **No half copies**: History's Looks tab goes into the one Look section.
55. **The Looks tab opens the looks first**: the Look sections and the Library's styles and effects; nothing is
    only there.
56. **Styles: save a look, use it again**: "Save as a style"; drag a style onto things; change it and its things
    follow (until one changes alone).
57. **"Give this look to…", copy look, paste look** in every ☰ (today paste look is in keys and search only).
58. **The map's look in the map's Inspector**: labels, cities, terrain, a space map's sky, a flat map's colours.
59. **See a thing alone while styling it**: the Looks page's "It alone / On the map", "Frame it" as a switch on the
    Look section's head.

**Presentation and export**
60. **Shots in the same window**: a Shots section in Contents, the shot in the Inspector (timing, camera, map look,
    transitions, text, sound, output), its clips in Time.
61. **"Make a shot of it"** in every ☰: a country, an event, a span of time.
62. **One Export window** for all that leaves the app: pictures, posters, films, data, layers for video editing,
    "send to" (today the Export page, three windows and the star maps' own).
63. **Export in the top bar**, always, set to what is in view or chosen.
64. **One shot system**: the star maps' shots become the same shots.
65. **One Bring in window**: borders from files, star lists, drawings and data, pictures (today four windows).

**Search, help and words**
66. **One Search everything (Ctrl+K)**: things, actions, settings, help, keys (today 6 finders); the filters at the
    tops of lists stay.
67. **The menus are the full index**: every action there, with its key, in the menu of what it changes (today copy
    and paste look, Alone and Frame are in none; today's countries and Names and labels sit under Events).
68. **One right-click rule**: a thing's right-click = its ☰ (today about 62 menus built many ways, 10 kinds of ☰).
69. **No "↗" jumps**: with everything in place, each of the 27 retires once its target is in the window.
70. **One name for each thing**: Properties or Inspector, Characters and cities or Places, Areas or Layers: one
    word, the same in menus, buttons, help and search.
71. **Help in one pattern**: a line under a section's title the first time, then folded; ? opens help in the
    Inspector.
72. **App settings in one place each**: interface size, help texts, guides.

**Other kinds of maps**
73. **Star maps in the same window**: their modes are the focuses; their lists Contents, their inspectors the
    Inspector, their timeline Time, their palette the search, their three menus the main menus.
74. **Solar systems and galaxy maps in the window too**: their map buttons (+ Star, look, sizes and moons, the
    finder) into the Inspector, Contents and the view switch.
75. **The Planet Studio from the map's Inspector** ("Shape this planet…"); still full screen with its steps (kept,
    the user's choice), drawn with the same parts.
76. **The Galaxy Studio left to its own session**; later the same parts.

**Starting and making it yours**
77. **The start: continue, new, open, examples** (the projects popup, as now).
78. **A new map opens ready**: the right focus, its first step named in the Inspector, one button.
79. **Make a default in place**: "Use this for new ones" in a setting's ☰ (new countries get this look).
80. **Hide what you never use**: right-click a section's head, "Hide this section"; Window › "Show all sections".

## Where today's parts go

| Today | In the design |
|---|---|
| Properties, Looks, Parts, a thing's effects, Shot settings; the star maps' inspectors | the Inspector |
| The list tabs (countries, characters and cities, events, areas, maps, layers); star lists; flat layers | Contents |
| Effects, saved looks, event types, label styles, the flat library, kinds, stamps, themes, ready-made charts | the Library |
| The time bar, Timeline, Story line, Table, Outline, Clips; the date chip; the stage bar; the star timeline | Time |
| What the map shows, Calendar, Sea level, Statistics, How it looks, The look's colours, Names and labels | the map's Inspector (⧉ pops out) |
| New event, New layer, Link a map, Add a body, Merge, Give regions, Divide among cities | in place: Time, Contents' +, the bar |
| The Export page, poster, data, Send to; the star maps' export | one Export window |
| Bring in, Import borders, Import a star list, Add stars | one Bring in window |
| The search box, the star palette, Find an event, an effect, a setting, a key | Search everything |
| The star maps' screen | the one window |

## The order of building (each stage leaves a whole app)

0. **The tidy-up's rules and parts** (D654, its stages 1 and 2): the font, sizes, spacing, colours; one button,
   field, chip, icon, tabs, section, list row. Every new part below is built from them.
1. **The Inspector** (19 to 30, 53 to 59): one panel for the chosen thing and the map, the fixed sections;
   Properties, Looks and Parts merged; History's Looks tab goes; the map's windows become sections (⧉ kept). The
   pages keep their arrangements for now.
2. **Contents and the Library** (11 to 18).
3. **The window and the focus tabs** (1 to 7, 41 to 45): one arrangement; the top bar; the views on the corner;
   "Customise layout". The "↗" jumps retire as their targets arrive.
4. **Time** (31 to 40): one area, four views, ● Record in place, one date box.
5. **Actions** (8, 46 to 51, 66 to 72): forms in place, the right-click rule, one search, one letter per tool, the
   menus as the index, one name each.
6. **Presentation and export** (60 to 65).
7. **Other kinds of maps** (52, 73 to 76): flat and city tools; the star maps into the window (the largest move);
   solar systems and galaxy maps.
8. **Starting and help** (77 to 80, 71).

A guess at the size: 40 to 60 steps. Each stage is measured before and after (the table below), with pictures of
the same screens.

## The measures (today → mark)

| Measure | Today | Mark |
|---|---|---|
| The everyday job (`journey.mjs`): steps / page changes / windows / pointer | 18 / 4 / 1 / 5.1 widths | 10 / 0 / 0 / 3 |
| Arrangements of the window | 7 | 1 (and the user's own) |
| Named windows | 45 | about 12 |
| Screens with a top bar of their own | 4 | 3 (projects, the two studios) |
| Finders | 6 | 1 |
| Date strips | 7 | 1 (and two clocks of their own) |
| "↗" jumps to another page | 27 | 0 |
| Places for one map setting | 2 or 3 | 1 (⧉ pops it out) |
| Places for how a change appears | 4 | 1 (and a shot's own) |
| Visible buttons that make an event | about 8 | 2 (● Record, + in Events) |
| Kinds of ☰ and ≡ | 10 | 1 |
| Visible buttons for the 25 everyday actions | 200 | about 50 (keys, menus, right-clicks stay) |
| Keys with two or more meanings | 8 | 0 |

## Rules of the work

- **Nothing removed**: every feature, setting, key and test id stays; an old way in (a menu item, a key) leads to
  the new place. Kept projects never change. The docking stays, behind "Customise layout".
- Each step: the job and the counts before and after, pictures of the same screens at 1,916 × 1,118, then the type
  check, `npm test`, the build and the browser tests that touch what changed (tests that open panels by page change
  with stages 1 to 3; their test ids stay).
- The interface sizes 90 to 150 % (D503) and the small window (1,000 × 640) still fit: sides fold before anything
  is cut.
- Judged by the pictures first: the user's eye outranks the numbers.
- The Galaxy Studio is another session's work: left alone. Little weight on alternative timelines.

## Small faults found on the way (left as they are: planning only)

- The map's name, in a project of one map, says "File › New map… adds another": New map is in the Map menu.
- After a new Earth map, the message says "Map › Add today's countries…": it is in the Events menu.
- A window name nothing opens (border shifts), and the star maps' unused tool bar (code only, nothing seen).

## The user's decisions (recommendation first)

1. **The studios become focus tabs over one window** (recommended), or stay separate pages as now.
2. **The window fixed, with "Customise layout" for docking** (recommended; the docking the user asked for on 27
   November stays behind it), or docking always on as now.
3. **Star maps in the same window as other maps** (recommended), or their own screen.
4. **● Record makes the event in place** (recommended), or the New event window stays the way in.
5. **Start with the tidy-up (D654) and then the Inspector** (recommended), or with the Inspector.

## Checked, and a guess

- Checked: the counts, read in the code (windows, panels, commands, tools and jump links counted twice; the 667
  ways in listed one by one with their places in the code); the job measured on the real app (twice, the same
  numbers); the two wrong menu names.
- A guess: the design's 10 steps (drawn, not built; measured when stage 4 is built); the drawn screens are
  pictures, not the app; the size of the work.
