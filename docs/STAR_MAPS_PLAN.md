# Map Maker — Star maps overhaul: design and plan

**Status: approved by the user on 13 December 2026, with the answers recorded under "Your answers" at the end.
All eight stages (foundations, borders from stars, changing borders, the look, routes and places, depth, shots and export, more stars) are built.** Written 13 December 2026.

This is the design and plan for the next version of star maps. The star maps that exist today are described in
`DEVELOPMENT.md` and decisions D452 to D456 in `DECISIONS.md`. The mock-up pictures were made by the throwaway
prototype in `star-maps-plan/prototype/`, which is not part of the product.

## Summary

The overhaul turns star maps from a hand-drawn layer into a purpose-built tool: you say who holds each star and when, and the software draws and animates the borders.

- **Borders** come from the stars a power holds. Hand drawing stays, for lines that must be exact.
- **Changing borders** becomes a small set of tools: claim brush, expansion wave, war front, treaty line, split and merge. Every change is dated and plays back smoothly.
- **Looks** come from themes: six ready-made looks, every setting adjustable, saved as your own.
- **The workspace** gets four modes (Stars, Territory, Style, Shots), searchable lists, one inspector and a search box that reaches everything.
- **Depth** gains a tilt view where stars stand at their true height.
- **Stars** become things you can add, rename, hide, group and generate.

The border method was tried on the 978 real stars for this plan, and the pictures in this document come from that trial. The build is split into eight stages, borders first. The seven questions that closed the plan have been answered; the answers, and what they changed, close the document. All eight stages are built.

![Mock-up of a finished star map: five coloured territories with glowing borders on the real nearby stars](star-maps-plan/hero.jpg)

Mock-up from the trial: five invented powers on the real stars, in the Deep Field theme. The names and borders are examples only.

## Where star maps stand today

This section describes star maps as they were when the plan was written, before stage 1. Stage 1 has since dealt with the Stars, Drawing reliability and Workspace rows. Stage 2 has since replaced hand-drawn borders with borders worked out from the stars each power holds. Stage 3 has since added the tools that change borders over time, and borders that move between dates. Stages 4, 5 and 6 have since added the look and its themes, routes, places and regions, and the tilt view with the other depth aids.

Star maps work today as a first version: real stars, hand-drawn territory, dated changes and film export. The weak points are territory, looks and the workspace.

| Area | What exists today | What holds it back |
| --- | --- | --- |
| Stars | 978 real stars within 50 light-years of the Sun, placed correctly | A fixed list. No adding, renaming, hiding, grouping or re-centring |
| Territory | Drawn by hand as outlines, the same way as on a planet | Slow, and the shapes have no link to the stars inside them |
| Border changes | Each change is redrawn by hand and given a date | A war over 40 stars means 40 careful redraws |
| Drawing reliability | Works for simple shapes | A stroke that crosses an existing border is wrongly refused about 1 time in 12 |
| Looks | One fixed dark style | No themes, plain border lines, no glow, one font taken from the computer |
| Depth | Lanes that arc with real distance, height stalks, height numbers | Top-down view only |
| Workspace | Star options sit in one list inside the planet panels | No star search, no multi-select, no organised style controls |
| Routes | Plain lanes between two stars | One style, no dates, no multi-stop routes |
| Export | Separate picture layers for lanes, stars and names | Few star-specific choices per shot |

The refusal rate comes from a trial of 600 random strokes: 45 were refused on a star map and 54 on a planet. It is an old fault in the shared drawing code, not a star-map fault.

## What good star maps do

The best star maps share five habits: borders that follow star ownership, several looks for one map, the same map shown through time, layers you can switch, and honest handling of depth.

| Reference | What it does well | What this plan takes from it |
| --- | --- | --- |
| [StellarMaps](https://github.com/MichaelMakesGames/StellarMaps), a fan tool that draws stylised maps from a strategy game | Settings sorted into clear groups: country borders, sector borders, occupation, names, icons, lanes, unknown space, background. Saved setting profiles. Picture and vector export | Organised categories, saved looks, occupation and sector borders, vector export |
| [One year of StellarMaps](https://oatmeal-gg.pages.dev/blog/one-year-of-stellarmaps), its author's review of 28 Aug 2024 | Time-lapses were the most requested feature. Writers asked to use it for their own worlds | Change over time is the feature people want most. It is already this software's core |
| [Sarna's BattleTech atlas](https://www.sarna.net/wiki/Category:Inner_Sphere_maps_made_using_SUCKit), a fan cartography project | 30 maps of one region, one per chosen year from 2571 to 3151 | One map with continuous time replaces a stack of yearly maps |
| [Traveller Map](https://travellermap.com/doc/api), an interactive atlas for a role-playing game | Eight named styles for the same data, from colour poster to retro terminal. Grids, names, borders and routes switch separately. Detail changes with zoom | Themes, layer switches, and detail that follows zoom |
| [Deep space and the art of the map](https://www.centauri-dreams.org/2025/03/18/deep-space-and-the-art-of-the-map/), an essay by Kevin Wall, 18 Mar 2025 | Compares ways to show depth. A flat map with printed heights fits the most stars but hides depth. A tilted view without perspective gives a good sense of depth. Perspective makes distances inconsistent. Long stalks crowd | Flat map as the working view, a tilt view without perspective, stalks only for chosen stars |
| [Fifth Catalogue of Nearby Stars](https://dc.g-vo.org/CNS5) | Every known star within 25 parsecs (about 81.5 light-years), down to faint brown dwarfs. Free to use with credit (CC BY 4.0). No proper names | A fuller real star list as a later option, merged with the names already in the software |

One well-known example could not be opened for checking. The strategy game Stellaris is widely described as drawing each empire's border from the star systems it owns, and it is the look most viewers now expect.

## Design principles

Eight rules decide every choice in this plan.

1. **You state facts, the software draws.** You record who holds which star and when. Shapes, glows and labels are produced from that.
2. **Nothing is locked.** Every generated shape can be adjusted, and overridden by hand where you want an exact line.
3. **Every change has a date, and the date is always in view.** A chip on screen shows the date your edits apply from.
4. **Fast path first, full control one click behind.** Common jobs take one tool. Every setting stays reachable under "More".
5. **One home for each thing.** Lists on the left, settings on the right, time along the bottom.
6. **Looks are separate from facts.** Restyling never touches history, and one map can wear any theme.
7. **Screen and export match.** The same map and date always give the same picture, on any computer.
8. **Everything can be undone.** Generators show a preview before they change anything.

Planet maps keep working exactly as they do now. The star tools appear only on star maps.

## Borders and territory

A power's territory becomes the space around the stars it holds, and the software draws that shape for you.

### How a border is made

1. You give stars to powers. Click a star, brush over a cluster, or pick from a list.
2. Every held star has a reach, measured in light-years.
3. The reaches of one power merge into a single smooth shape. Where two powers meet, the border falls between them.

Space has no coastlines to trace, so a border here is a picture of ownership. Change who holds a star and the border redraws itself.

![Three panels: claimed stars as coloured rings, a reach circle round each star, and the finished merged borders](star-maps-plan/concept.jpg)

The three steps on the real stars round the Sun and Vega.

### Controls for the shape

| Control | What it does | Set for |
| --- | --- | --- |
| Reach | How far control extends round a star, in light-years | Each power, with a different value for any single star |
| Roundness | From bumpy, hugging each star, to smooth and calm | Each power |
| Bridging | How readily two nearby clusters join into one shape | Each power |
| Strength | Which side wins where two reaches overlap | Each power and each star |
| Gap to neighbours | An empty strip left between two powers | Each pair of powers |
| Tiny islands and holes | Keep them, or tidy away anything below a size you choose | Each power |

A capital can reach further than an outpost. A strong power pushes its border towards a weak neighbour.

### Three ways to shape a border

| Way | Speed | Use it when |
| --- | --- | --- |
| Claim stars | Fastest | Almost always. The border follows the stars |
| Handles | Fast | The shape needs a nudge. A handle is an invisible point in empty space that pulls a border out or pushes it in |
| Drawn areas and lines | Exact | A line must sit exactly where you say. The generated border gives way to anything drawn by hand |

Drawn pieces come in three kinds. An **area** always belongs to one power. A **treaty line** is a line a power may not cross. A **keep-clear area** can belong to nobody.

### Ways to hold space

| Status | Meaning | How it shows |
| --- | --- | --- |
| Held | Full ownership | Colour inside a glowing edge |
| Occupied | One power's star under another's control | Owner's colour with the occupier's hatching |
| Disputed | Claimed by two powers | Stripes of both colours |
| Sphere of influence | Soft control beyond the border | A faint outer line that may overlap neighbours |
| Neutral zone | An agreed gap nobody holds | Empty strip with its own label |
| Alliance | Several powers shown as one bloc | One outline round all members |
| Sectors | Provinces inside one power | Thin inner lines |
| Known space | The edge of what a power has charted | Dimmed stars beyond it |

![Six panels showing held, occupied, disputed, sphere of influence, neutral zone, and alliance with sectors](star-maps-plan/status.jpg)

Six of the eight statuses, drawn by the trial.

### The line between two neighbours

The stretch of border between two particular powers can carry its own meaning. Each pair gets a relation: at war, allied, closed, open or neutral zone. Each relation has its own line style, and a relation can change on a date like anything else.

### Borders and depth

The map is flat, so a border is the footprint of a power's stars on the map. Two stars can sit side by side on the map and be 30 light-years apart in height.

- **Footprint** is the default. Every held star counts, whatever its height.
- **Slice** counts only stars near a height you choose. A slider moves the slice up and down through space.
- Every held star carries a ring in its owner's colour, so ownership stays readable even inside another power's colour.

### Tried on the real stars

The method was tried with five invented powers holding 338 of the 978 real stars. Shapes came out smooth and stable. A full picture at 2016 by 1134 pixels took under one second without any tuning.

## Changing borders over time

A border change becomes a dated event that hands stars from one power to another, and the border flows to its new shape by itself.

![Four frames of the same region in 2140, 2165, 2176 and 2190: a power expands, then loses its western stars to a neighbour](star-maps-plan/change.jpg)

Four moments from one invented history. An expansion wave fills the first two frames, and a war front the last two. No border here was drawn by hand.

### Recording a change

Every edit in Territory mode is stamped with the date shown on the timeline. A chip above the map always says which date that is, for example "Changes from 2184". A switch next to it applies edits from the very beginning instead, for setting up the starting state.

### Tools that write history for you

| Tool | Use it for | You give it | It produces |
| --- | --- | --- | --- |
| Claim brush | Everyday edits | A power and a brush size | One event at the current date |
| Expansion wave | Peaceful growth and colonisation | A power, a starting star, and either an end date or a speed in light-years per year | One dated claim per star, nearest first, grouped as a single event |
| War front | Conquest | Attacker, defender, arrows for the direction of advance, start and end dates | Stars fall in the order the front reaches them. They can show as occupied first and change owner at the peace |
| Treaty line | Cessions and partitions | A line drawn across a territory, and a date | Everything on one side changes hands |
| Split | Secession and civil war | A lasso or a sector, and the new power's name | A new power from that date |
| Merge | Unions and annexations | Two powers and a date | One power, with the name and colour you choose |
| Retreat | Decline and collapse | A power, dates, and the star it falls back towards | The wave in reverse, with stars released |
| Reach change | Growing or fading strength | A new reach and a date | The border swells or shrinks with no star changing hands |

The wave and the front can follow straight-line distance or travel along routes. Every generator plays a preview before you accept it. Afterwards each star's date stays editable, and the tool can be run again.

### How a change looks on screen

| Style | What the viewer sees |
| --- | --- |
| Flow | The border slides from the old shape to the new one. This is the default |
| Bloom | New territory swells outward from the newly held star |
| Front line | A bright line sweeps across, with occupation hatching behind it |
| Fade | The old colour dissolves into the new |
| Cut | An instant switch |

Each event has its own style, duration and easing. The map sets the defaults.

### Seeing change while you work

- **Ghost.** The border of another date drawn as a faint outline over today's.
- **Gains and losses.** Space won since a chosen date tinted one colour, space lost tinted another.
- **History ribbon.** A coloured strip along the timeline shows who held the selected star through time.
- **Star count.** A small graph of how many stars each power holds, year by year.

Events, event groups and alternative versions of history work as they do today. A war with forty star changes sits in the timeline as one bar.

## Stars as things you own and edit

Stars stop being a fixed backdrop and become objects in your project.

### What you can do with a star

| Action | Detail |
| --- | --- |
| Rename | Give a star your world's name. The real name stays underneath and remains searchable |
| Hide or dim | Remove a star from the map, or keep it as an unlabelled background dot |
| Add, move, delete | Place your own stars by clicking the map and typing a height |
| Rank | Capital, major or minor. Rank sets the symbol and decides whose name wins when labels collide |
| Group | Put stars in named groups such as "Core worlds". Groups can be selected, styled and shown as one. This replaces today's single "featured" list |
| Annotate | Notes and facts that appear on the star's hover card |
| Restyle | Its own symbol, colour or size when one star must stand out |
| Share | Two powers at one star, shown as a split ring |

### Where stars come from

| Source | What you get |
| --- | --- |
| Real neighbourhood | Today's 978 real stars within 50 light-years of the Sun |
| Fuller real list | The Fifth Catalogue of Nearby Stars out to about 81.5 light-years, including faint brown dwarfs, merged with the names already in the software |
| Generated | A star field made from a few choices: number, size, flat or thick, clustered or even, mix of star types, naming style. The same seed number always gives the same field |
| Imported | A spreadsheet file of names, positions and types |
| Mixed | Real stars with your own added among them |

### Setting up the map

- **Centre.** Any star can sit at the middle, not only the Sun.
- **Orientation.** The flat of the galaxy as today, a plane fitted through stars you pick, or a free rotation.
- **Size.** Out to about 300 light-years from the centre with the present method.

### Finding and selecting

A search box finds any star by either name. Stars can be selected by box, lasso, group, holder, type, or distance, for example "every star within 12 light-years of Vega". A selection can grow to its neighbours, and any action applies to the whole selection at once.

## Routes, places and regions

Today's two-star lanes grow into routes, and the map gains places and named regions.

### Routes

| Feature | Detail |
| --- | --- |
| Many stops | Click star after star to lay a route. Double-click ends it |
| Types | Trade lane, jump route, patrol line, frontier road, journey, or your own. Each type has its own look |
| Dates | A route can open and close on dates, like a border |
| Depth | Arcs that rise with real distance stay, as an option for each type |
| Labels | Distance, travel time, or a name written along the line |
| Networks | Build many at once: link every pair of stars within a set distance, or the shortest web joining a group |
| Range rings | A circle round a star showing everything within one jump |
| Journeys | A route with a traveller. A marker moves along it between two dates, and the line draws itself on in shots |

### Places

A place is a marker at a star or in open space: a station, a battle with its date, a fleet, an anomaly, or your own symbol. Free text can be written anywhere, straight or curved. Places can appear and vanish on dates.

### Regions

A region is a named area nobody owns: a nebula with a soft cloud texture, a hazard zone, a great rift. Regions are drawn by hand or wrapped round chosen stars. A sector grid in squares, hexagons or rings can lie over the whole map with its own labels.

### Map furniture

Title block, legend, scale bar, compass arrow to the galactic centre, and date stamp. The legend builds itself from the powers and route types on the map.

## The look

Looks come from themes, complete sets of styling you can switch, so one map can be a glowing star field, an atlas plate or an old chart.

### Six starting themes

| Theme | Character | Suits |
| --- | --- | --- |
| Deep Field | Dark space, real star colours, glowing borders | The default, and the most cinematic |
| Atlas | Pale paper, flat colours, crisp lines | Reference maps and print |
| Holo Table | One glowing colour with scan lines, a second colour for the enemy | Screens inside the film's world |
| Old Chart | Parchment, ink lines, classical lettering | Prologues and storybook passages |
| Command Display | Black ground, hard colours, square grid, hatching | War rooms and briefings |
| Blueprint | White line on blue | Technical inserts |

![The same map drawn in six themes: Deep Field, Atlas, Holo Table, Old Chart, Command Display and Blueprint](star-maps-plan/themes.jpg)

One map and one date in all six themes.

Two plain themes follow later: a white one for print and storyboards, and a bare one with flat colours for the compositor.

### What lifts the quality

| Element | Improvement |
| --- | --- |
| Borders | Inner glow, outer glow, double, dashed and ink lines, patterned fills |
| Territory names | Curved, letter-spaced, sized to the territory, and steered clear of capitals and star names |
| Stars | Soft glow, size by true brightness, calmer faint stars, capital symbols, optional light spikes |
| Background | Colour gradient, soft nebula clouds, fine dust, darkened corners, paper grain |
| Lettering | Five typefaces shipped inside the software, so an export looks identical on any computer |
| Zoom | Names and faint stars appear as you move closer, and never pile up |
| Colour | Suggested palettes that stay distinct for colour-blind viewers, and a warning when two neighbours look alike |

The five typefaces are Inter, Rajdhani, JetBrains Mono, Cormorant Garamond and Cinzel. All are free to ship under the SIL Open Font Licence. Your own typefaces can be added.

### Working with themes

1. Pick a theme from a gallery of thumbnails drawn from your own map.
2. Change anything. The theme is a starting point.
3. Save the result as your own theme.
4. Carry a theme to another project as a small file.
5. Give one shot a different theme without touching the map.

## Depth: tilt view and other aids

The flat map stays the working view, and a new tilt view makes depth readable when it matters.

### Tilt view

The map lies down like a table top, with territory drawn on it. Each star stands above or below the table at its true height, joined to its place on the map by a thin stalk.

![Tilt view mock-up: territories lying on a tilted floor with named stars standing on stalks above and below it](star-maps-plan/tilt.jpg)

Tilt view mock-up. Solid stalks rise above the map and dashed stalks hang below it. The numbers are heights in light-years.

- **No perspective.** Far things are drawn the same size as near things, so distances stay honest. The reference essay recommends this over perspective for maps.
- **Tilt and turn freely.** In a shot, a slow turn reveals depth through motion, the strongest depth cue film has.
- **Stalks for chosen stars only.** Capitals, named stars or any group. The essay warns that stalks on every star crowd the picture, and the trial confirmed it.
- **Slab.** Show only stars within a set height of the table.
- **Editing.** Selecting and claiming work in tilt view. Drawing by hand stays in the top view.

### All depth aids together

| Aid | What it shows | State |
| --- | --- | --- |
| Arcing lanes | True distance between two stars | Exists, moves into routes |
| Height stalks and numbers | Height above or below the map | Exists, becomes selectable for each group |
| Tilt view | The whole neighbourhood in depth | New |
| Slab | Only the layer of space near the map | New |
| Depth tint | Stars above drawn brighter, stars below dimmer | New |
| Side strip | A narrow side-on view beside the map, linked to it | New |
| Slice | Borders at one chosen height | New, described under borders |

Every aid is optional and off by default, as depth aids are today.

## The workspace

A star map gets its own workspace: four modes across the top, tools on the left, lists beside them, one inspector on the right and time along the bottom.

### The seven parts of the screen

![Mock-up of the workspace in Territory mode, with seven numbered parts](star-maps-plan/workspace.jpg)

Mock-up of Territory mode with the claim brush active. The yellow numbers match the table below.

| No. | Part | What it does |
| --- | --- | --- |
| 1 | Modes | Stars, Territory, Style, Shots. Each mode shows only the tools for that kind of work |
| 2 | Tools | The tools of the current mode, each with a one-letter shortcut |
| 3 | Tool options | Settings of the active tool, and the chip showing the date your changes apply from |
| 4 | Lists | Powers, Stars, Routes, Places. Each list has search, counts, show and hide, and lock |
| 5 | Map | Hover cards, right-click menus, and a live preview of what a tool is about to do |
| 6 | Inspector | Everything about whatever is selected, in tabs, with sliders that update the map as you drag |
| 7 | Timeline | Events as bars, play controls, the ghost of another date, gains and losses |

### Tools in each mode

| Mode | Tools |
| --- | --- |
| Stars | Select, Add star, Move, Group brush, Route, Place, Region, Measure |
| Territory | Select, Claim, Handle, Area, Treaty line, Wave, Front, Measure |
| Style | No tools. Click anything on the map to style it, or open the theme gallery |
| Shots | Camera, Focus, Callout, and today's shot and export controls |

### Everyday speed

- **Find anything.** One search box, opened with Ctrl K, finds every star, power, route, tool and setting.
- **Hover cards.** Rest the pointer on a star to see its name, type, distance, height, holder and nearest neighbours.
- **Right-click menus.** On any star: give to a power, add to a group, start a route here, centre the map here.
- **Number keys.** Keys 1 to 9 switch the power you are painting with.
- **Bulk edits.** Select many stars and change them together, or drag them onto a power in the list.
- **Undo in reach.** Each change shows a short note with an Undo button.
- **Plain hints.** The bar at the bottom says what the current tool expects next.
- **A guided start.** A new star map asks four things in turn: which stars, centre and size, which look, which powers.

### Protection against mistakes

The date chip is always in view. Lists can lock a power or a group against changes. The claim brush can be told to leave other powers' stars alone. Generators preview before they act.

Planet maps keep their present screen. They could adopt this layout later if you like it.

## Customisation, organised

Every setting lives in one of ten categories, and each can be set at four levels, so there is no limit on control and no hunting for it.

### Ten categories

| Category | Examples of what it holds |
| --- | --- |
| Background | Colours, nebula clouds, dust, darkened corners, paper grain |
| Grid and guides | Distance rings, square or hexagon sectors, grid labels, compass |
| Stars | Size rule, colour rule, glow, symbols, which stars show |
| Star names | Typeface, size, outline, which names show, hand-placed positions |
| Territory | Fill, pattern, glows, line style, the look of each status, the look of each relation, name lettering |
| Routes | For each route type: line, dashes, arrows, glow, arcs, labels |
| Places and regions | Symbols, cloud textures, label lettering |
| Depth | Stalks, tint, slab, tilt defaults |
| Legend and titles | Title block, legend, scale bar, date stamp |
| Motion | Default change style, duration and easing |

Each category opens on its three to six most-used controls. A "More" button reveals the rest.

### Four levels

1. **Theme.** The defaults for the whole map.
2. **Kind.** Everything of one sort, such as all trade routes or all capitals.
3. **Group.** A named group, such as "Core worlds".
4. **Single item.** One star, one route, one power's border.

The most specific level wins. Each setting shows which level its value comes from and has a button to return to the inherited value. A shot can lay its own overrides on top without changing the map.

### Reuse

- **Copy and paste a style** from one item to another.
- **Save a preset** from any item, and apply it anywhere.
- **Rules.** For example "stars in the Capitals group use the ring symbol" or "routes of type Patrol are dashed red".
- **Theme files** carry a whole look between projects.

## Shots and export

Shots gain star-specific camera moves, a look of their own, timed reveals and more separate layers for the compositor.

| Area | What is added |
| --- | --- |
| Camera | Tilt and turn join pan and zoom as moves that animate across a shot |
| Time | History plays inside a shot at a speed you set, with holds and speed ramps |
| Focus | Spotlight chosen powers or stars. Everything else dims and loses colour |
| Reveals | Routes draw themselves on. Names and callouts arrive on cue. Borders change in the style their event sets |
| Look for one shot | Its own theme, and switches for every kind of element |
| Layers | Background, nebula, grid, territory fill, border lines, border glow, stars, star glow, names, routes, places, stalks, legend |
| Mattes | One flat matte for each power, for grading a single territory |
| Stills | Poster-size pictures. Vector export for print comes later |

Today's star layers are lanes, stars and star names. Data credits stay in the export credits list, as they are now for the star catalogue.

## How it fits the existing software

The overhaul adds to the present engine and replaces none of it, so planet maps and existing projects keep working.

| Part | What happens to it |
| --- | --- |
| Hand-drawn territory | Kept as it is. On star maps, drawn areas feed the border generator as fixed pieces |
| History: events, groups, alternative versions, transitions | Kept. Gains one new kind of change: "this star is held by this power from this date" |
| Border generator | New. Works out every shape from the claims at any date. The same input always gives the same picture, which film export needs |
| Drawing on screen | Extended with themes, glows, curved names and the tilt view |
| Project files | Move to format 4. A format 3 file upgrades by itself after an automatic backup. Lanes become routes and featured stars become a group |
| Refused strokes | The fault that refuses about 1 stroke in 12 is fixed in stage 1, because hand drawing stays in use |
| Tests | Every stage adds automatic checks, including picture comparisons for each theme |

### Risks and how each is handled

| Risk | Handling |
| --- | --- |
| Borders shimmer while the camera moves | The shape is worked out on the map itself, never on the screen, and a moving-camera check guards it |
| Slow export at very large sizes | The untuned trial took under one second a picture at 2016 by 1134. Editing uses a quicker preview and export takes the time it needs |
| Too many settings to find | The ten categories, four levels and the search box |
| An upgrade harms an old project | Automatic backup first, and upgrade tests on saved sample projects |
| Borders from stars feel out of your control | Handles, drawn areas and treaty lines override the generator anywhere |

## Build plan

The work is split into eight stages, borders first, and each stage ends with something you can open and try.

```
1 Foundations -> 2 Star borders -> 3 Border changes -> 4 The look
      -> 5 Routes, places -> 6 Depth -> 7 Shots and export -> 8 More stars
```

Stages 2 and 3 are the core of the overhaul.

You try the result on your own project before the next stage starts.

| Stage | What you get at the end | Size |
| --- | --- | --- |
| 1. Foundations (**built**) | Stars you can rename, hide, rank and group. Your own stars: added by hand, moved, deleted, and generated as whole fields. The real stars as an exact starting template. Search and multi-select. The new workspace with its four modes. Format 4 with automatic upgrade. The refused-stroke fault fixed | Large |
| 2. Borders from stars (**built**) | Claiming stars. Generated borders with reach, roundness, bridging, strength and gaps. All eight statuses. Handles, drawn areas, treaty lines. The choice between setting up and a change on a date (brought forward from stage 3) | Large |
| 3. Changing borders (**built**) | Wave, front, split, merge, retreat, reach change. The five change styles. Ghost, gains and losses, history ribbon | Large |
| 4. The look (**built**) | The ten style categories and four levels. Six themes. Glows, curved names, shipped typefaces, theme files | Large |
| 5. Routes, places, regions (**built**) | Multi-stop routes with types and dates, networks, journeys. Places, regions, sector grids, legend and title block | Medium |
| 6. Depth (**built**) | Tilt view, slab, depth tint, side strip, slice | Medium |
| 7. Shots and export (**built**) | Tilt and turn camera moves, focus, timed reveals, a look for each shot, new layers and mattes, stills | Medium |
| 8. More stars (**built**) | The real catalogue out to 100 light-years, kept exact. Spreadsheet import of your own star lists. Re-centring and re-orienting | Medium |

Size is my estimate of each stage against the others, not a number of days.

### Why this order

- Stage 1 comes first because borders need stars that can be selected, listed and grouped.
- Stages 2 and 3 follow at once because borders and their changes matter most.
- Stage 4 can swap with stage 3 if the look is needed sooner.
- Invented stars turned out to be the main case, so making and generating stars moved from stage 8 into stage 1.

### After every stage

You try the result on your own project. All automatic tests pass on Linux and on the Windows build. The development record and decision list in the project are brought up to date.

## Decisions and questions for you

Seven design decisions were taken in this plan, and seven questions were put to you. Your answers follow the decisions.

### Decisions taken

Any of these can be reversed. Say which.

| Decision | Reason |
| --- | --- |
| Borders are generated from held stars. Hand drawing becomes the override | Fast, consistent, and it makes change over time almost free |
| The flat map stays the main view. Tilt is a view, and no full 3D editor is planned | Flat maps hold the most stars and are quickest to work on |
| The tilt view has no perspective | Distances stay honest and measurable |
| Looks are kept apart from facts | One map can take any theme, and restyling can never damage history |
| The workspace has four modes | Each kind of work sees only its own tools |
| Invented stars are the main case; the real stars are an exact starting template. Both arrive in stage 1 (changed by your answer to question 1) | Your stories are set among invented stars, and a real map must still be right |
| Project files move to format 4 with automatic upgrade and backup | New kinds of data need a place to live |

### Your answers

The plan closed with seven questions. Your answers (13 December 2026), in your words, and what each changes:

| Question | Your answer | What it changes |
| --- | --- | --- |
| 1. Real or invented stars? | "There should be an option for real (as a template) but the main priority is fake. However the real one should be 100% accurate" | Making, moving, deleting and generating stars moved from stage 8 into stage 1. A new star map offers generated stars first. The real stars are copied in exactly as catalogued and start locked in place |
| 2. How large is the story's space? | "The real one should go up to 100 light years" | Stage 8 extends the real catalogue from 50 to 100 light-years. A map of your own can already reach 200 |
| 3. How do ships travel? | "The ships could do however the user decides, they can make it between fixed stars, or freely, they can do anything even teleportation (like wormholes)." | Stage 5 gives routes three kinds: along lanes between stars, free paths in any direction, and jumps that join two places with nothing between. Waves and fronts in stage 3 can follow lanes or spread freely, as you choose each time |
| 4. Which look? | "Forget about my film in specific. All of those looks good and they could be better, and there could be even more if there are any other ideas you have." | Stage 4 keeps all six themes, raises their quality, and adds more looks. The software is built for any story, not one film |
| 5. Tilt view in the film? | "Yes the user can have a tilted view" | The tilt view in stage 6 is built to export quality, and stage 7 gives shots tilt and turn moves |
| 6. How many powers and changes? | "It should have the capability of hundreds, however priorities 3-10" | Lists, colours and the engine are sized for hundreds of powers; the screen is tuned for three to ten (number keys 1 to 9 pick a power) |
| 7. Is the stage order right? | "Yes the build order is right." | Stages 1, 2, 3 first, as planned |

### Stage 1 as built

Built on 13 December 2026. What you can try:

- **New star map**: "+ World", then Star map. Choose generated stars (with a preview you can re-roll), an empty map, or the real stars.
- **Stars mode**: click a star to rename it, rank it (ordinary, major, capital), show, dim or hide it, change its type, brightness, position and height, lock it, and write notes. Shift+drag selects many; the list has search and filters. Right-click a star for the quick menu. Ctrl+K finds any star, group, power or tool by name.
- **Tools** (one-letter keys): Select (V), Add star (A), Move (M), Group brush (G), Lane (L), Measure (R).
- **Groups**: any set of stars under a name and a colour, ringed on the map.
- **Territory mode**: the present hand-drawing tools, with number keys 1 to 9 choosing who you draw for. Stage 2 replaces hand drawing with borders made from held stars.
- **Style mode**: the present display options in one place. Themes arrive in stage 4.
- **Shots mode**: shots and export as before.
- **Old projects** are brought up to date automatically when opened, after a backup. Undo steps from before the upgrade are closed; versions and backups still restore.

Not in stage 1: borders from stars, the border tools, themes, label placement, travel, the tilt view, and the wider real catalogue. Planet maps keep their earlier screen.

### Stage 2 as built

Built on 13 December 2026. Open a star map and choose **Territory**. What you can try:

- **Powers**: "+ Power" in the list on the left makes one (a country, an empire, a company, a fleet). Each power in the list shows how many stars it holds on the map's date and the number key that chooses it.
- **Claim stars (C)**: click a star to give it to the chosen power, or drag across several. Keys 1 to 9 choose the power, 0 nobody; hold Alt to release. "Only unclaimed" stops a sweep taking stars from anyone. A right-click on any star gives it away without changing tool.
- **Set up, or a change on a date**: the two buttons at the top of the left-hand list. *Set up / correct* says how things stand and adds nothing to the timeline. *Change on <date>* makes what you do happen on the map's date; the changes of one date are kept together on the timeline as "Border changes, <date>". Move the date, claim, and history is written.
- **The border draws itself** round what each power holds, on every date. With nothing selected the panel on the right shapes every border at once: reach, roundness, bridging, tidying, the gap between neighbours, how much further major stars and capitals reach. Select a power to give it values of its own (and strength); select a star for that one star's reach and strength. Sliders show the result while they move; every number can be typed.
- **Statuses**: beside *Held*, the Claim tool has *Occupied*, *Disputed* and *Sphere* (also in the right-click menu and in a star's panel). A power's panel has its sphere of influence, how far it has charted (known space), and for each neighbour a gap and a "Neutral zone" tick with a name. "+ Zone" makes a neutral zone drawn by hand; "+ Alliance" draws one outline round several powers. A group of stars marked "sector" in Stars mode divides its holder's territory.
- **Shaping by hand**: Border handle (H) pulls a power's border out to an empty place or pushes borders away; drag it to move it. Treaty line (T) draws a line borders may not cross: click its points, Enter to finish. Area brush (B) and Precise area (P) give a power an area whatever stars lie in it. Handles, treaty lines and alliances can be given a from and an until date.
- **Looking things up**: click a star for who holds it and its whole history; click a territory for its power; Ctrl+K finds powers, zones, alliances and treaty lines by name.
- **Style mode** has a Territory section: how strongly territory is coloured, how heavy the border lines are, names on territories, rings round held stars.
- **Shots and export** carry the generated borders: fills, border lines and names stay in their own passes.
- **Old projects** are brought to format 5 automatically when opened, after a backup. Territory drawn by hand in stage 1 is kept and shown.

Not in stage 2: a star changing hands moves the border in one step, without animation (the change styles are stage 3, with the tools that write whole campaigns for you); themes and finer control of the look are stage 4. Planet maps keep their earlier screen.

### Stage 3 as built

Built on 13 December 2026. Open a star map, choose **Territory**, and give some stars to two or three powers first (stage 2). What you can try:

- **Expansion wave (W)**: choose the power above the map (or press its number), then click the star it spreads from. The panel on the right asks how far it spreads and either a speed in light-years a year or a date to finish by; whether it travels freely or only along lanes; and whether it only takes stars nobody holds. The map shows the plan at once: each star that would be taken is ringed and numbered in the order it falls.
- **War front (F)**: choose the attacker, then drag an arrow the way the attack goes (Shift+drag adds another arrow). The stars the arrow passes fall in the order it reaches them, between the start date and the date the war ends. "Occupied first" shows them as occupied while the war lasts and changes their owner on the day it ends. A width limits the front to stars near the arrow.
- **From a power's panel** ("Change it over time"): **Expand…**, **Fall back…** (it lets go of its furthest stars first and keeps those near a star you click), **Attack…**, **Split off stars…** (click its stars, Shift+drag to loop many, or take a whole sector; they found a new power with the name and colour you give, or join one that exists), **Merge with…** (two powers become one of them, or a new one), **Change its reach…** (its border swells or shrinks from a date, and no star changes hands).
- **From a treaty line's panel**: **Hand over the stars across this line…**: everything one power holds on one side passes to another on a date.
- **Before you accept**: every tool says in a sentence what it would do, and **Play it** runs the date through the plan on the map and brings it back. Nothing is written until **Accept** (or Enter). **Cancel** (or Esc) puts the tool down.
- **After you accept**: the whole thing is one event on the timeline and one step of Undo, however many stars it moved. Select the event: its panel lists every star with its date, and each date can be changed; **Run the tool again…** opens the tool with the same settings to change them and write the event afresh.
- **Borders move.** Between two dates the border is on its way and arrives exactly on the date. With nothing selected, "How changes of border look" sets the style for the whole map: **Flow** (the border slides to its new shape), **Bloom** (new territory swells out from the stars taken), **Front line** (a bright line sweeps across with hatching behind it), **Fade** (old colours dissolve into new) or **Cut** (at once); how long a change takes; and its pace. Any event can have its own, in its panel. Shots and exports show exactly the same movement.
- **Beside the timeline**: **Play** runs the date forward at the speed you choose (click the timeline or press Esc to stop). **Ghost** marks today's date and then shows its border as a broken outline while you move to another date. **Gains** stripes the space won since the marked date green and the space lost red; select a power to see only its own. **Count** draws how many stars each power holds, year by year. The marked date is the small flag on the timeline; drag it, or use "Mark the map's date instead".
- **History ribbon**: click a star with Select and a strip along the top of the timeline shows who held it through time.

Different from the plan as written: a break-away picks its stars by clicking, by a Shift+drag loop or by sector, from the power's panel, and a cession starts from an existing treaty line, so no separate tools were needed for them. The clock of a wave "at a speed" starts at the edge of what the power already holds, so the first star falls soon after the start date and not after the wave has crossed its own territory.

Not in stage 3: during a Flow, the things drawn on top of territory (hatching of occupied and disputed ground, sector lines, neutral strips, spheres, alliance outlines) switch from old to new half-way through; only the outlines and fills slide. Themes and finer control of the look are stage 4. Planet maps keep their earlier screen.

### Stage 4 as built

Built on 14 December 2026. Open a star map and choose **Style**. What you can try:

- **Themes.** The card at the top left names the map's theme. **Change theme…** opens a gallery of ten themes, each drawn from your own map as it stands on its present date: Deep Field, Atlas, Holo Table, Old Chart, Command Display, Blueprint, and four new ones, Night Sky (the stars lead, with large glows and light spikes, and territory as a faint veil), Ember (warm darkness, gold lines and Roman capitals, for empires and sagas), Plain White (for print and storyboards) and Bare (flat colours for the compositor). Click one to use it. It is one step of Undo.
- **Eight categories** down the left: Background, Grid and guides, Stars, Star names, Territory, Lanes, Depth, Motion. Each opens on its most-used settings; **More settings** shows the rest. There are 102 settings in all: clouds, dust, darkened corners, paper grain and scan lines; rings, squares or hexagons for the grid; star glow, light spikes and eight symbols; five typefaces; fills, glows, patterns and six kinds of border line; and so on.
- **Every slider tries itself on the map as you drag** and saves when you let go. A dot beside a setting means you changed it on this map; the small arrow gives it back to the theme. **Back to the theme** on the card takes back everything at once.
- **Major stars and capitals.** In Stars and in Star names, the row "All stars / Major stars / Capitals" sets a look for every star of that rank: a ring symbol for all capitals, say.
- **One star, one group, one power.** Still in Style, click a star on the map (or several, or a group in the list, or a territory). The panel on the right shows only what that one thing may change for itself: its symbol, size, colour, glow, whether and where its name is written; for a power, its fill, pattern, glow, border line, name, and a colour for this map only. **Copy look** and **Paste look** carry a look from one star to another, or one power to another. "Looks of their own" on the left lists everything that has one.
- **The most particular setting wins**: one star over its groups, groups over its rank, rank over the map, the map over the theme.
- **Colours of the powers** (in Territory): six palettes to hand out among the powers in one step, two of them safe for colour-blind viewers, and a warning that names any two powers whose colours look alike.
- **Names along territories.** A power's name now lies along its territory, curved where the territory bends, sized and spread to fit, and kept off capitals where it can be.
- **A theme of your own.** **Save as my theme…** keeps the look as it stands under a name. Every star map of the project can then use it. In the gallery your themes can be renamed, deleted (not while a map or a shot uses one) and **saved to a file**; **Add a theme from a file…** brings one in from another project.
- **A theme for one shot.** In Shots, a shot's panel has **Theme**: "The map's own look" or any theme. The shot is exported in that theme and the map is not changed.
- **Typefaces travel with the software.** Inter, Rajdhani, JetBrains Mono, Cormorant Garamond and Cinzel are inside Map Maker, so an export looks the same on any computer.

Different from the plan as written:

- **Ten themes, not six.** You asked for more and better, so the two plain themes came forward from "later" and Night Sky and Ember were added.
- **Eight of the ten categories.** "Places and regions" and "Legend and titles" arrive with the things they style, in stage 5. "Routes" is called Lanes until stage 5 gives lanes types and dates.
- **The kind level** covers major stars and capitals. Kinds of route come with stage 5.
- **The old "Colour" and "Borders" sliders are gone.** The look decides how territory is drawn. A star map made before this stage is drawn in Deep Field, so its fills are lighter than they were; "Colour inside" in Territory brings them up.

Not in stage 4:

- **Dragging a name with the mouse.** A star's name can be put on a chosen side and nudged by numbers ("Moved across", "Moved down") but not yet dragged.
- **Typefaces of your own.** Only the five shipped ones.
- **Saved presets and rules** ("stars in the group Capitals use the ring"). Copy and paste, and the looks of ranks and groups, do that work for now.
- **Overrides for a shot beyond its theme.** A shot chooses a whole theme; single settings for one shot come with stage 7.
- A shot's theme replaces what you changed for the whole map and for ranks; looks of single stars, groups and powers stay.
- Planet maps keep their earlier screen.

### Stage 5 as built

Built on 14 December 2026. Open a star map; in **Stars** mode the tool rail on the left now has Route, Place, Text and Region. What you can try:

- **Lay a route (L).** Click star after star; you can also click empty places, for a route that leaves the stars. Double-click or press Enter to finish. Backspace takes back the last stop and Esc lets the route go. Above the map, choose its **kind** and **how it travels**:
  - **From stop to stop**: between stars the line can arc to show how far apart they really are in depth.
  - **A free path**: a smooth curve through the stops.
  - **Jumps**: stop to stop with nothing drawn between, for wormholes and gates.
- **Kinds of route.** Six come with Map Maker: Lane, Trade lane, Jump route, Patrol line, Frontier road and Journey. Add your own with "+ New kind" above the map, or under **Kinds** in the Routes list, where they can also be renamed and deleted.
- **A route's panel** (click the route) holds:
  - its name, and its stops in order, with each leg in light-years; stops can be moved up and down or taken out, and "Reverse its direction" turns the whole route round;
  - the dates it opens and closes;
  - a speed, from which the travel time is worked out;
  - **A traveller moves along it**: give who or what, the date it sets off and the date it arrives. Between those dates its marker moves from the first stop to the last. Moving one date past the other carries the other along.
- **Join many stars at once.** Select some stars, then "Join stars…" in the Routes list (or right-click: "Join these stars with routes…"). The dialog says how many routes it will make, and the whole network is one step of Undo. Three ways:
  - every pair within a distance;
  - each star to its nearest few;
  - the shortest web that joins them all.
- **Places (P).** Click a star or an empty place to put down a station, battle, fleet, anomaly, marker (with eight symbols to choose from) or range ring. A battle has the date it was fought, and any place can appear and vanish on dates. A range ring shows how far something reaches and can mark the stars inside it.
- **Free text (T).** Click anywhere, then type the words in the panel. It can be sized, turned and bent into a curve.
- **Regions (E).** Click round a nebula, hazard, rift or other zone and double-click to close it. Or choose "Wrap round stars" and click the stars it should hold, with a margin round them. Regions have dates too.
- **From a star.** A star's panel lists the routes through it and the places at it, with "Start a route here" and "Put a place here". The right-click menu has the same.
- **Lists.** The **Routes** tab has search, a kind filter and the Kinds list. The **Places** tab lists places, free text and regions. Ctrl+K finds any of them by name.
- **Style mode** has three new categories, ten in all, with 176 settings:
  - **Routes**: colour, width, line, glow, arrows, stops, arcs, what is written on the line (distance, travel time or name), the traveller's marker, and how the line draws itself on behind the traveller. The chooser at the top sets these for one kind of route ("every trade lane"); "Style this route" in a route's panel gives one route a look of its own.
  - **Places and regions**: the look of places, battles, free text, range rings and each kind of region, including a soft cloud texture for nebulae.
  - **Legend and titles**: the title block (the title and subtitle are typed here or in the map's panel), the legend, the scale bar, the compass and the date stamp, each in a corner of your choice. The legend builds itself from the powers, kinds of route and kinds of place on the map at its present date. The compass points to the galactic centre on a map of the real stars, and to "Coreward" (the top of the map) on an invented one.
  - **Sector names** are in Grid and guides: a name in every square or hexagon, or in every piece between rings and spokes.
- **Shots and export.** Regions, routes, places and the legend are export passes of their own, and they stack to exactly the full picture.
- **Old projects.** A project is brought to format 6 when opened, after a backup. Lanes you made become routes of the kind "Lane". If the project had lanes, its Undo history from before the upgrade is closed; versions and backups still restore.

Different from the plan as written:

- **Where networks live.** Networks are made from "Join stars…" in the Routes list or the right-click menu, not with a tool of their own.
- **Range rings are places.** A range ring is a kind of place, so it can sit at a star or in open space and have dates.
- **The title block.** It is drawn only when the map has a title, so maps made before this stage look as they did.
- **Texture of regions.** The texture of a nebula is soft clouds; hazards are striped with a broken edge; rifts are dark with a ragged edge.

Not in stage 5:

- **Dragging after it is made.** The stops of a route and the points of a region cannot be dragged once made. The panels reorder and remove stops, and Undo covers mistakes. Free text is moved by numbers in its panel, not yet dragged.
- **Waiting at stops.** A traveller moves at an even pace from first stop to last and does not wait.
- **Shortest paths.** Routes do not find the shortest path through a network by themselves.
- **Crowded names.** Place names keep clear of each other, but not yet of star names or of the distances written on routes.
- **Depth.** The tilt view and the other depth aids are stage 6.
- **Planet maps** keep their earlier screen.

### Stage 6 as built

Built on 14 December 2026. Open a star map. Two new buttons sit beside the zoom buttons at the bottom left of the map: **Tilt view** and **Side view**. Every depth aid is off until you turn it on. What you can try:

- **Tilt view.** Press the button and the map lies back like a table top. Each star stands above or below its place on the map at its real height, joined to it by a thin stalk: solid above the map, broken below, with a small mark where it stands. Territory, the grid and regions lie on the table; stars, their names, routes and places stand upright and keep their size. There is no perspective, so far things are as large as near things and distances stay true.
- **Tilt and turn.** While the map is tilted a small panel shows a **Tilt** slider (up to 75 degrees), a **Turn** slider and **Straighten**. With the mouse: drag with the middle button (or hold Alt and drag with the right button) to turn and tilt together; Alt, Shift and the wheel tilts. **Top view** lays the map flat again.
- **Fewer stalks.** The **Stalks** chooser in the same panel says which stars get one: all stars, major stars and capitals, capitals only, stars with a name of their own, or one of your groups. When very many stars have a stalk, the stalks of ordinary stars are drawn finer and fainter so they do not hide the map.
- **Working in the tilt view.** Pointing at stars, selecting (one, a box, a lasso), claiming, moving, laying routes, putting down places and measuring all work on the stars where they stand. Drawing areas by hand stays in the top view; the tools say so if you try.
- **Side view.** A narrow strip opens under the map and shows every star in view from the side: straight under its place on the map, at its height, with the scale in light-years at the left. Point at a star in the strip and it is ringed on the map, and the other way round; a click in the strip selects the star.
- **Style > Depth** holds the rest:
  - **Heights and stalks for**: the same chooser as in the tilt panel. It also decides which stars have their height written after their name and which have a stalk in the top view.
  - **The map's layer**: a slice of space round a height you choose, with one slider for its height and one for how far it reaches above and below. A line underneath says how many stars lie in it.
    - **Stars outside the layer** (the slab): shown as ever, dimmed, or left out.
    - **Borders count only the stars in the layer** (the slice): the borders are worked out from the held stars in the layer alone. Nobody loses a star: every held star is still held, still counted and still ringed in its owner's colour.
    - In the tilt view the top and the bottom of the layer are drawn as two outlines, so you can see the piece of space you have chosen; in the side view it shows as a band.
  - **Stalks**: colour, strength, width, the mark where each star stands, and a fainter stalk for the stars not chosen.
  - **Depth tint**: stars above the map are drawn larger and brighter, stars below smaller and dimmer. Strength, and the height at which the whole effect is reached.
  - **Tilt view**: how far the Tilt view button lays the map back, and how strongly the table shows.
- **Shots.** A shot's start and end views remember tilt and turn, and the shot panel has a **Tilt (degrees)** box. A shot from a flat view to a tilted one lays the map back steadily; add a turn and the depth shows through the motion. Every export pass is tilted the same way, and the passes still stack to exactly the full picture.

Different from the plan as written:

- **One layer for slab and slice.** The plan described a slab and a slice separately. They share one height and one thickness, so what the map shows and what its borders count are always the same piece of space.
- **The side strip is under the map**, not beside it, so each star sits straight under its place on the map.
- **Names stay level when the map is turned.** Star names and symbols no longer turn with a turned map; they stay upright and readable. A map that is neither turned nor tilted is drawn exactly as before.
- **Crowded stalks fade.** The plan asked for stalks on chosen stars only. That choice is there; in addition a crowd of stalks is drawn finer, so "all stars" is still usable on a map of hundreds.

Not in stage 6:

- **Names on the table.** Territory names and free labels lie on the table with the map, so at a steep tilt they are squashed. Star and place names are not.
- **The background** turns with the map but is not laid back.
- **Drawing in the tilt view.** Areas are not drawn by hand on a tilted map, and new stars and places go on the map's own plane; a star's height is set in its panel.
- **Layer sliders** redraw the map when let go, not while dragged.
- **The side strip** is for the screen only; it is never part of an export.
- **Camera moves with more than a start and an end**, focus and timed reveals are stage 7.
- **Planet maps** keep their earlier screen.

### Stage 7 as built

Built on 14 December 2026. Open a star map and go to **Shots** mode. The shot panel on the right is now in sections that fold away; the timeline at the bottom has a track for camera keys, one for history keys and one for cues. What you can try:

- **Keys.** Under **History**, every key is a row with its date and how history moves on from it. **Add a key here** puts a key at the frame shown; change its date and history speeds up or slows down around it. **Hold here for 1 s** stops history for a second. Each row says how fast history runs ("2.5 years a second", "standing still"). Under **Camera**, **Use this view at the start**, **at the end** and **Add a key here** store the view shown, with its tilt and turn, so a camera move can have as many keys as you like.
- **How it moves.** Each key has a choice: **Glide** (new keys start with it), **Ease in/out**, **Even** and **Hold**. Glide runs one smooth curve through all its keys: it sets off and arrives gently, keeps going through the keys in between instead of stopping at each, and never swings past a key. **Pacing**, above the history keys, sets them all at once.
- **Quick moves**: Push in, Pull out, Turn left, Turn right, Lay back and Stand up, each in one click.
- **Cues.** Four kinds, each with a start, an end and a fade, and each a bar on the timeline:
  - **Focus**: pick the **Focus** tool and click a territory or a star on the preview. Everything else fades and loses its colour; what you chose stays lit right to its edge. How much the rest fades, how much colour it loses, the circle round lit stars and the softness of the edge are yours to set.
  - **Draw routes on**: routes draw themselves on between the start and the end, with a glowing tip, and stay.
  - **Names arrive**: star names (all, or the ones you choose) or the territory names fade in on cue.
  - **Callout**: pick the **Callout** tool and click a star or the map. A line grows from it and the text appears in a box. Change the text, where it sits, its size and colour.
- **Look for this shot.** A theme of its own, switches for every kind of element (colour of space, nebula, grid, regions, territory fill, border glow, border lines, routes, stalks, star glow, stars, places, star names, territory names, legend, callouts) and **Change a setting…** for any setting of the look, for this shot only. The map itself is never changed.
- **Export for Premiere.** Seventeen layers for a star map now, from the background to the shot's text, and they still stack to the full picture, focus and all. Tick **One matte for each power** for a white matte of every power's territory, moving as its border moves, to grade one territory in Premiere or Resolve; the compositing guide says how.
- **Still picture.** A3 to A0 at the print resolution you choose, 4K, 8K, 16K or the shot's size, lying or standing. It is drawn in strips and written straight to disk, so very large pictures work; the file records its print size and the data credits.

Different from the plan as written:

- **Four more layers than listed**: border glow and star glow as the plan asked, and in addition callouts and territory names have layers of their own.
- **Callouts and the legend are never dimmed** by a focus: they sit above it.
- **Speed ramps** are made with keys rather than a separate speed curve: a key's date sets the speed on either side, and Glide smooths the change.

Not in stage 7:

- **Vector export for print** (later, as planned).
- **Mattes for regions or routes**: mattes are for powers only.
- **Cues, focus, callouts and the new layers are for star maps.** Shots of planet maps keep their screen and their layers, and gain the keys, Glide, holds, quick moves (except Lay back and Stand up), mattes and stills, because those belong to every shot.

### Stage 8 as built

Built on 14 December 2026. This is the last stage of the plan. What you can try:

- **The real stars out to 100 light-years.** Make a new star map and choose **The real stars**. Two new boxes: **Centre** (any named star, or a catalogue name such as Gl 559A; the Sun to begin with) and **Reach** (5 to 100 light-years). The line under them says how many stars that gives and how far the centre is from the Sun, and the picture beside them shows the field. The catalogue now holds the 4,049 stars within 100 light-years of the Sun, every one where it is measured to be; the 978 within 50 are exactly the stars of the earlier maps.
- **Import a star list.** In Stars mode, with nothing selected, the map panel has **Import a star list…** (also in Ctrl+K). Open a CSV or Excel (.xlsx) file, or copy cells from any spreadsheet and paste them. A table shows the first rows with what each column was taken to hold; change any of them. Positions can be x and y on the map (with a height), galactic x, y and z, right ascension and declination with a distance or parallax as in star catalogues, or galactic longitude and latitude with a distance; light-years or parsecs. Types, spectral types, brightness, rank, shown or hidden, groups, notes and systems come in too. Rows that cannot be read are listed, not guessed at. Stars beyond the edge make the map larger or are left out, as you choose. A new star map can also start **From a spreadsheet**.
- **Save the star list** (beside it) writes every star of the map as a CSV spreadsheet that Excel, Numbers and Google Sheets open, and that the importer reads back unchanged.
- **Centre and direction…** (map panel, Ctrl+K, or right-click a star and **Make this the centre of the map…**). Put any star at the middle; then keep the way the map faces, lay it flat along the galaxy again, lay it flat through the stars you have selected (right-click one of several selected stars: **Lay the map flat through these stars…**), or turn and tip it freely. Two pictures show the result from above and edge-on before you apply it. Distances between stars never change. Routes, places, regions, borders, areas drawn by hand, war fronts and the cameras of your shots move with the stars. Stars that would end up beyond the edge make the map larger or are deleted, as you choose; Undo puts everything back in one step.
- **On a turned map** the compass and the "galactic centre" label on the grid point the way the galactic centre really lies, and the map panel says the map is turned. "Add the real stars" still puts every catalogued star exactly where it belongs round the new centre.

Different from the plan as written:

- **Re-orienting has three forms**, as planned, and the free turn is given as a turn and two tips rather than as a full rotation; any orientation can be reached that way. The plane is never tilted more than 80 degrees in one change, past which what is drawn on the map would be squashed.
- **Things drawn on the map stay on the map's plane** when it is tilted: they move with the plane, not with the stars' heights, so a border handle or a region keeps its place among the stars as seen from above.
- **The Sun stays a major star** on every real map, as a landmark, even when another star is at the centre.

Not in stage 8:

- **Maps of real stars beyond 100 light-years.** A map of your own can reach 200 light-years, but the catalogue stops at 100 from the Sun. The plan's "about 300 light-years with the present method" is not attempted.
- **Older spreadsheet files** (Excel .xls, Numbers, OpenDocument) are not read: save them as CSV or .xlsx.
- **Importing routes, places or territory** from spreadsheets: lists are for stars.
