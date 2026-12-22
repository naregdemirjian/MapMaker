# The Looks page, made anew (plan, 22 December 2026, D7000)

The user's words are on `docs/streams/looks.md`, "What the user asked for". This page is the plan for them: what is
seen, the rules, the steps, the notes for building. Pictures of the page as designed (drawn over a photograph of the app;
made again by `node docs/research/looks/design/make.mjs <a photograph of the app>`):

| Picture | Shows |
|---|---|
| `before.jpg` | the page today: three panels under one another, everything of a country in one long scroll |
| `design-1-press-a-border.jpg` | a border pressed on the map: only the border's settings at the right |
| `design-2-border-change.jpg` | a border change alone on a dark background, played again and again |
| `design-3-detonation.jpg` | a nuclear detonation on the same stage: its symbol, animated |
| `design-4-many-at-once.jpg` | six countries that wear one look, changed together |
| `design-5-effects.jpg` | the effects of a country, a city and a line: only what works on it, shown on itself |

The pictures show the arrangement and the tone, not the last word on each setting.

## 1. What the user will see

**One panel at the right, one part at a time.** Its head never scrolls: the thing's name, kind and colour; **Change**
(who is changed: this one, all that wear its look, the ones chosen); **Look** (the look it wears; Save as a look…); a
strip of its **parts** as buttons. Under it only the part that is open: a row of ready-made pictures, its five to eight
main settings, the rare ones behind *More*. Nothing scrolls at 1,916 × 1,118 while *More* is closed.

**Press the thing itself.** On the map, the part under the pointer lights up with a small tag ("Border with Jin dynasty");
a press opens that part. No list needed.

**Effects that make sense.** Today the Effects menu lists 49 effects whatever is chosen. A country can take 34 (12 of them
restyle every border of the layer), a layer 23, an event 10; **a city, a person, an area, a line, a point: none**, and the
whole list still stands there. From now on an effect is shown only where it works, in the part of the thing it belongs to,
in three plain families (*Shadow and glow · Edge · Surface*), drawn on the thing's own shape and colour. And the ones that
matter most, a shadow, a glow and an outline, work on everything that can be chosen.

**The stage**: *On the map* or *Alone* (a plain background: near-black, black, grey, white, pale map). A border change
or a detonation alone is an example that plays again and again, with pause, loop, a slider through it and its speed.

**Looks with names.** A look is made once, named, and worn by as many things as wanted. Change the look, and all that
wear it change. Change one thing, and only it changes ("its own border").

**The Library at the left**: the user's own folders, with their names, colours and notes, holding looks and things, as
they want to remember their project; one search; everything else a click away by kind, group or look.

## 2. The rules

- **Plain and neutral**, in the software's own style (D662, D663; `test/ui-style.test.ts`). Simple words. No ideas of the
  software's own: ready-made looks are only the effects the software has already.
- **What does not work on the thing chosen is not shown.** Nothing dimmed, no "this takes no effects". With several
  things chosen: what works on all of them.
- **One place for a thing.** An effect is added in the part it belongs to and nowhere else.
- **No feature is lost.** Drag and drop, drawings, "This shot only", keys, copy and paste, saved looks, `A` `F` `]` `[`
  all stay. The Effects and Parts panels leave the first layouts (Effects also Presentation's); opened from the Window
  menu, Effects shows the same short list for what is chosen.
- **Kept maps do not change by themselves**: a project without the new settings is drawn to the pixel as before.
- **A press on the map opens the part pressed. A choice in a list, `]` and `[` keep the part open**: border after
  border, name after name, without finding the part again. (The land pressed: Fill, or Effects or Drawings where one of
  those is open.)
- **On the map first**: every change is seen at once on the stage; pointing at a ready-made picture shows it there.
- **Every change goes through one function of ours** (`editLook`, section 5), so "who is changed" is decided in one place.
- Other pages (History, Timeline, Presentation) keep their short version of the panel.

## 3. The parts of each thing

| Chosen | Parts |
|---|---|
| A country, a faction | Fill · Border · Effects · Name · Drawings |
| Several countries, a group | the same (a group: its own look for its members, as today) |
| A layer | Fill · Borders · Coasts · Effects · Drawings (a layer of conditions: Strength; of areas and lines: its own) |
| A city | Dot · Name · Symbol · Effects (from step 1b) |
| A character | Marker · Name · Route · Effects (from step 1b) |
| An area, line or point | Line · Fill · Name (what it has) · Effects (from step 1b) |
| An event | Change (its border changes) |
| A border-change look | Movement · Front line · Edge · Land behind |
| A strike, a detonation look | Symbol · Realistic · Rings · What stays |
| The whole map | Names · Cities · Borders · Border changes · Detonations · the map's own colours |
| A sun, planet, moon; star and galaxy maps | what the panel shows today, cut into parts where it is long |

**Which border** (inside Border): *With X* (the pair) · *All its borders* · *Its coasts* · *All on this layer*. The
second and third are new: a country's or a group's own border. Strongest first: the pair, the country's own, its group's,
the layer's. Two neighbours with borders of their own: the one set last.

**Which effects** (one table in the code, read by the panel, by a drop and by "many at once"):

| Family | A country, group, layer, area | A city, person, point, line | A name (inside its Name part) |
|---|---|---|---|
| Shadow and glow | Drop shadow · Inner shadow · Outer glow · Inner glow | Drop shadow · Outer glow | Drop shadow · Outer glow |
| Edge | Outline (today "Stroke") · Raised edge ("Bevel") · 3D slab | Outline | its outline, as today |
| Surface | Gradient · Pattern · Texture · Light sweep | – | – |

The part has two halves (`design-5-effects.jpg`): **On it** (what it wears, in order: a small picture, the name, the eye,
✕, drag to order; the one pressed opens its settings right there, one at a time) and **Add an effect** (the cards; pointing
shows it on the thing on the map, a press adds it and opens its settings). Where the 49 go: 11 of countries here; 12 of
borders into *Border* (for the border chosen there, no longer the whole layer's unasked); 11 of names into *Name*; 10 of
changes into *Change*; 5 for a shot's events box stay in the shot's own settings, where they are too; saved ones in the
*Look* row.

## 4. The steps

One sub-session after another ("Looks · step N"), each joined and seen before the next. No question to the user on the
way: where a choice comes up, take the plainer one and write it down.

| Step | What is built | Seen by the user |
|---|---|---|
| **1** | One part at a time; press the thing itself; the effects in order, only those that work; a country's own border and coast | press a border, a name, a city: its settings, nothing else, no scroll |
| **1b** | Effects that work on whatever is chosen: all of them on areas; shadow, glow, outline on cities, people, points, lines, names | press a city or a road: its effects, and each one works |
| **2** | The stage alone, with the loop: an example of a border change on a plain background, played again and again, every setting beside it; for the whole project and for one event | the first wish: a straight line on a dark background, played again and again, every setting beside it |
| **2b** | Border-change looks of one's own, with names, worn by many events and shots; the Library's first, plain form (the whole map's looks, the looks by kind) as the way to them | a look made once, named, and given to as many changes as wanted |
| **3** | The nuclear detonation alone on the stage, played again and again, in the looks area 12 draws: its symbol, its animation, its rings, each part's settings beside it; looks of one's own | the second wish |
| **4** | Many at once: every kind of thing chosen together, in a list, on the map or by a set ("All 36 cities"); a change goes to all of them, only the setting changed | change 6 or 300 things in one go |
| **4b** | Looks with names for everything (a country's border, a city's dot, an area…), that stay linked; given by pressing things | one look, worn by many, changed in one place |
| **4c** | The names of cities, people, areas, lines and points in a style of their own (font, colour, letters, outline, shadow and glow), as countries' names have | press any name on the map: its settings |
| **5** | The project's groups become the folders of everything (areas, lines, points, looks too; one in another, with notes); the Library in full: by groups, kinds, looks; one search; opened wide | the user's own order |
| **6** | A project with hundreds of things tried through; the long test's Looks steps brought up to date and run; faults mended | all of it, quick with hundreds |

**Each step**: take in the joined copy; build in small commits; the fast checks (type check, `npm test`, build, a look in
the test browser at 1,916 × 1,118 with the Mongols example); pictures before and after in `docs/research/looks/step-N/`
(three or four, JPEG); a decision entry (D7001 for step 1, and so on; under forty lines); "Where things stand" on
`docs/streams/looks.md` and section 6 here; join as `docs/STREAMS.md` step 4 says. Tests for what is worked out (which
part, which border, how a change is carried over to many), not for how it looks.

**Pass marks**

1. For every kind of thing in section 3, each part fits its panel with *More* closed. Over 40 places on the example's
   borders the pair named is the pair the map holds. Moving the pointer costs under 4 ms a move. Maps without the new
   settings: the same pixels as before.
   Step 1b: every kind of thing has effects, and each one shown is seen on the map when given. 300 cities with a glow
   cost a frame under 3 ms more. Maps without them: the same pixels.
2. The example plays without a stutter to the eye at the user's size, and the slider follows the hand. The ten built-in
   looks draw a shot's frames as before.
3. A film's frame is the same whenever it is made. A strike without a look is drawn as before.
4. 300 countries, 300 cities, 300 areas: one setting changed in one undo step, under half a second. Undo brings back exactly
   what was; what was not touched is as it was on each.
   Step 4b: a look worn by 300 things changed: on all of them in under half a second. A project without such looks: the
   same pixels as before.
5. 1,000 rows open in under 0.2 s and scroll smoothly.

## 5. Notes for building

Line numbers as of `e14fafbd`; they move.

**Step 1: the panel**
- `src/ui/panels/Looks.tsx`: `LooksPanel` picks a stack of groups by kind (`EntityLooks`, `MultiLooks`, `GroupLooks`,
  `LayerLooks`, `FeatureLooks`, `EventLooks`, `OwnBodyLooks`, the whole-map ones by `store.designAll`). It becomes: head,
  strip, one part. What the parts hold is there already: `CountryFillSection`, `CountryBordersSection` and
  `BorderStyleEditor` (`BorderEditor.tsx`), `CountryLookSection` (`LookEditor.tsx`), `CountryLabelSection`
  (`LabelStyles.tsx`), `DrawingLooks.tsx`, `CharacterIconSection`; cut each into main settings and *More*.
- `LookParts.tsx` `partsOf(w, sel)` lists a thing's parts already and `focusPart` opens one: keep both, let them drive the
  strip; the buttons keep the test ids `part-fill`, `part-effects`, `part-border`, `part-label`. Fields keep theirs.
- New: `src/ui/looks-parts.ts` (pure: the parts of what is chosen, which one opens), `src/ui/look-press.ts` (what is under
  the pointer, the nearest first), `src/ui/look-edit.ts` (`editLook(fn)`: today `store.executeLooks(fn)`; step 4 makes it
  carry a change to many). In the store beside the Looks page's lines: `lookPart`, `lookBorder`.
- Ready-made rows take their pictures and what they give from `effects-catalogue.ts` and `src/ui/effects.ts` (`give`);
  pointing at one shows it through `store.fxPreview` as the Effects panel does.
- **Effects** (the user: "so disorganised", "most effects don't work with what I've got selected so what's the point"):
  section 3's table as `effectsFor(kind)` beside `EFFECTS` in `country-look.ts`; the part (On it, Add an effect) as one
  component that `Looks.tsx` and `Effects.tsx` both show. The *Add an effect* list box in `LookEditor.tsx` goes. In step 1
  a city, a person, an area, a line, a point have no Effects part yet (nothing would work); 1b brings it. Why the old panel
  showed all: `receiverOf` gives nothing for them, and nothing meant "show every folder, undimmed".
- Shots: `ScopeSwitch` ("This shot only") in the head; `Keyed`, `KeyThing`, `KeyPart` round the values as now.
- The first layout: `src/ui/shell/studios.ts` `looksDock()`: tools 44 | lists | map | Looks alone, 380 wide. Put today's
  first layout into `BEFORE_D501.looks`, so a layout never touched is brought up. The panel's `minW` is 200: it must still
  work narrow (the strip with names under the signs, wrapping).
- `StageBar.tsx`: no empty band over the map (the tidy-up's rule 17): the bar lies over the map's top edge and takes no
  room, so the map does not jump when something is chosen. Keep the date, Far / Middle / Near, Alone.

**Step 1: pressing**
- `MapView.tsx` (shared: few lines, the work in `look-press.ts`): the press with Select on this page (~1729 to 1763, a
  label or the drawing picked up), the click (~2228 to 2250, a drawing, else the country), the pointer's move, the right
  click (~1849 `looksMenu`: add "What is here"). The mark is drawn in `drawEditingOverlay` (~823), never by changing the
  world, so the map is not drawn again.
- Order: the chosen drawing's points; a label (`renderer.lastLabels`); a city or character (`lastCities`,
  `lastCharacters`); an area, line, point (`renderer.featureAt`); a drawing (`drawingAt`); a border within 6 px
  (`world.arrangement(spaceId).nearestSegment(vec, 6 * radiansPerPixel(view), ok)`, then who holds `left_face` and
  `right_face` in `engine.partitionState(spaceId, layerId, time)`; two holders: the pair; one: its coast; none: not a
  border); the land (`engine.valueAtPoint`). Alt + press: the next one below.
- The pair is seen from the chosen country, else from the side the pointer is on.
- Labels are found in the turned picture (`rotatePoint`), as D535 does. On the globe and flat maps too.

**Step 1: a country's own border**
- `EntityStyle` (`src/domain/commands.ts` 1969) and `GroupStyle` (`group-looks.ts` 15) get `border?` and `coast?`:
  a `BorderStyle` with `set`, a number that grows, for "the one set last". Commands in a new file of ours,
  `src/domain/look-commands.ts` (`cmd.run`). No new file format: these are JSON.
- `map-renderer.ts` `drawBorders` (5350): the layer's line for `bp.plain` and `bp.open`, then each pair **over** it. So a
  dashed pair shows the plain line in its gaps: **a fault, seen in the app on 22 December** (red dashes on the map's dark
  line). Lines with a style of their own must be taken out of the plain ones (`borderPaths` 1329, `bordersOf` 1301), one
  path for each different style. A pair kept from before keeps its old drawing until it is changed (a mark on the pair).
  `bordersMove` must know them (marching dashes). Where nobody has an own style: the code path of today.

**Step 1b: effects on everything**
- Kept as countries' are (`Effect[]`): `entity.style.look` for cities and people, `effects` in a feature's style (its `look`
  is taken: line, arrow, missile), `effects` in a name's settings. No new file format.
- Areas: the routines that draw a country's effects take any shape already (`map-renderer.ts` `castShadow` 888,
  `insideEffect` 945, `strokeCountry` 1037, `drawSlab`; used ~2774 to 2895): give them the area's path (`drawFeatures`
  3516, `drawFeatureShape`).
- The others: a new `src/render-engine/thing-effects.ts`: the thing drawn once into a small canvas (its box and the
  effect's reach), shadow and glow from its silhouette, the outline by widening it; the picture kept by look, colour, size
  and symbol, so hundreds of alike cities cost one. Called where a dot, a symbol (`drawSymbol`), a marker
  (`drawCharacterIcon`), a line and a name are drawn. Pulses, changes through history and shots' keys as for countries
  (`lookAt`).
- The globe, films, posters: the same code path; look at each once.
- **Seen when step 1 was checked in the app (22 December); mended here, first of all:**
  - **An effect as first given is hardly seen.** A glow on the Mongol Empire changes the picture by 3.3 (ΔE, the middle of
    the pixels it touches; an eye notices about 2.3), a glow and a shadow together by the same. Three causes: the whole
    layer, effects too, is laid on the map at the layer's strength (`fillOpacity`, 0.5 in the examples), so an effect is
    thinned twice; half of a blurred edge lies under the country itself; the glow's first colour is pale sand on sand. A
    way that is right: what a country casts (shadow, glow) goes into a picture of its own, laid on the map at the effect's
    own strength, with the shapes of its own height and higher cut out of it (so it never tints the country's own fill or
    its lakes, nor a higher country). The glow's first colour from the thing's own colour, made lighter or stronger until
    it stands out. **The mark: in the first 4 pixels outside the edge a middle change of 15 or more**, for the shadow, the
    glow and the outline, as first given, in the terrain view, from space and on the plain map, light and dark; and every
    other card (inner shadow, raised edge, slab, gradient, pattern, texture, light sweep) plainly seen in a photograph at
    the middle distance. Effects kept in projects before stay as they were (a mark on those given from now on, as D7001
    did for borders).
  - **The separate Effects window** (Window menu) still lists all 49, for a city too, undimmed: the very thing the user
    wrote about. It becomes the same list as the Effects part (one piece of code): what is on the thing, and the cards
    that work on it, in the three groups; for a name, a border, an event, a shot: theirs. With nothing chosen: every card
    in its group, to drag onto something, one line above saying so. Nothing that can be done with it today is lost
    (dragging onto the map and the lists, finding by name, saved looks).
  - After "+ Drawing" the drawing tool stays in hand when another part is opened: a press on the map then draws instead of
    choosing. Leaving Drawings puts Select back.
  - On the round Earth people and their names are squeezed sideways (`step-1/3-border-lit-under-the-pointer.jpg`): they are
    painted on the flat picture that is wrapped on the sphere. Drawn upright over it, as names and cities are.
  - Small: the eye before a drawing's name is cut off at the panel's edge; "With Jin dynasty ·" (the dot means it has a
    look of its own: say it in words); the card "Cased" shows a red casing and gives a white one (a card shows what it
    gives); "On it: as its layer's" in plainer words; at 1,366 wide "On the map" breaks into two lines above the stage.

**Step 2: the stage**
- **How it is (photographed on 22 December, after step 1b)**: an event chosen shows a list of ten names, an example 356
  pixels wide and "Play it on the map". *Alone* shows the terrain with its neighbours pale: no change is seen at all. In
  the Effects window the ten looks are ten cards with the same arrow. An event that changes no border shows all that too.
  "Like the rest of the shot" says nothing to someone who has no shot.
- **The way there, one press each**: nothing chosen, *The whole map* gets the part *Border changes*: the look of every change
  without its own. An event chosen: its parts *Movement · Front line · Edge · Land behind*. Opening either puts the stage
  on *Alone* and the example plays at once; *On the map* and Escape bring the map back. The map is not drawn meanwhile.
- The model is `TransitionPreview` (`TransitionLook.tsx`, area 9's; do not reshape it): a private `World`, its own
  `MapRenderer`, the change drawn by `transitions: { ...look, mode: 'recorded', restyleRecorded: true, timing: 'event',
  secondsSince: () => 0 }`. **Always through the map's own renderer, never a drawing of the stage's own**: area 9 plans to
  make the moves anew (D9000), and the stage must then show the new ones by itself. Ours is
  `src/ui/components/SampleStage.tsx` and `LoopBar.tsx`, `src/ui/look-samples.ts`: the examples *A straight line* (first),
  *A ragged border*, *A bay and an island*, *Over mountains*, and for an event *Its own change* (its land, its countries'
  colours). The two countries' colours can be chosen. One renderer kept for the stage (a program holds few graphics
  contexts). Lines in the size a film draws them (`unit` = the stage's width over 1,920).
- **The bar under it**: play and pause, loop, a slider through the change that follows the hand, the time ("0.7 s of 1.5"),
  the speed. Backgrounds: near-black (first), black, grey, white, a pale map. Step 3 puts a detonation on the same stage
  with the same bar: build both for any kind of example.
- **Pressing works there too**: the front line, the land behind, the land ahead open their part, lit under the pointer.
- An event chosen, *On the map*: its real change played again and again **in its look** (extends `playEvent`).
- Settings: Movement (how, direction, easing, minds the ground, how long), Front line (shown, colour, width, glow), Edge
  (rough, soft), Land behind (the wake). They are `ShotTransitions`' own. More only where the drawing takes it cheaply and
  a person would look for it: the front line dashed, dotted or double as a border is; its glow, and the land behind, in a
  colour of their own; how long the land behind keeps its glow.
- Each part opens with ready-made pictures: the ten looks as small pictures of themselves, moving under the pointer. The
  same pictures replace the ten arrows in the Effects window.
- *The whole project's look*: one row in the `meta` table; a project without it is drawn as today, to the pixel. A shot
  that sets a look of its own keeps it. One event's own values lie in its `presentation`, beside `look`.
- Small, seen in the same look round: with the map far out, the yellow line round the country chosen is drawn a second time
  beside the map, over nothing (`drawEditingOverlay`, the world's copies).

**Step 2b: looks of one's own, the first Library** (written anew after step 2, 22 December)
- **One way for every kind of look, now and in steps 3 to 5**: a row `look:<id>` in the `meta` table (name, kind, value), read
  and written by a new `src/domain/looks-store.ts`. **What wears a look keeps its whole values and a mark of whose they are**
  (`wears: <id>`): an event in its `presentation` beside `look` and `lookSet`, the project in `change_look`, a shot in its
  `transitions`. So the drawing, films and older versions see nothing new, and nothing that looks a look up in
  `TRANSITION_LOOKS` has to change.
- **A look changed**: all that wear it follow in the same undo step, **setting by setting**: what was set by hand on one of
  them stays there, everything else follows the look (its own = where its whole values differ from the look's old ones; new =
  the look's new values and its own over them). Such a one says "Slow advance, changed", with *As the look again*. A look
  deleted: what wore it keeps what it had, as its own; the message says how many. Every place that gives a ready-made look or
  sets a value by hand on an event, the project or a shot keeps or takes off the mark rightly (`setEventLook` in
  `commands.ts`, `Properties.tsx` 1028, `shotOwnLook`, `giveLook`).
- **Made where one is**: under the ten pictures a row *Yours*, the same small pictures of themselves, moving under the pointer
  (two rows at most, the last used first; the rest in the Library), and *+ New look*: what is set now, named in place, no
  window. The new look is worn at once by what was being designed.
- **Changed from two places, always clear which**: an event chosen that wears a look: the head's row *Change*: *Only this
  event* (first) · *All 7 with the look Slow advance*. The look itself pressed in the Library: the stage plays it on the
  examples, the same four parts beside it, every change goes to all that wear it.
- *Where it is used*: under the settings of a look, the events, shots and the project that wear it; a press goes there, ✕
  takes it off. *Copy as a new look*, *Rename*, *Delete* behind its dots and by a right click.
- **The Library's first form**: a tab *Library*, the first of the lists at the left on this page (the countries stay in front
  until step 5; an arrangement the user has changed gets the tab too and is else left alone, as step 1 did). *The whole map*:
  Names, Cities, Borders, Border changes, each with a small sign and how many it holds; a press opens it at the right. *Border
  changes*: the looks of one's own, picture, name, "7 changes". One search over them. Step 5 makes it whole (folders, notes):
  build it so that rows of other kinds only need adding, and only the rows seen are drawn.
- **On the map with nothing chosen** the stage's *On the map* shows a still map today (seen on 22 December). It plays a real
  change of the project in the look designed: the next one after the date viewed, named in the bar; the arrows beside the date
  go to the one before and after.
- Small, seen on 22 December: the country's own dark border runs inside a whole front line, over its colour, and nothing takes
  it away. In *Front line* a check *The country's border along it*, on as today; off, the line is clean (as dashes are
  already).
- A look dragged onto an event that changes no border of the map is taken today, though it does nothing: refuse it, in the
  head's words ("This event changes no border of this map.").
- The shot's list of looks (`TransitionLook.tsx`, area 9's) offers one's own looks too: the smallest change, from one function
  of ours, named in the entry.

**Step 3: the detonation on the stage** (written anew on 22 December, when the Disasters area, 12, had joined the settings of how
a strike plays: D13003. What a strike's look is, what can be set and how it is drawn are theirs, `src/domain/disaster-looks.ts`,
`src/render-engine/disaster-draw.ts`; none of their files is changed here. This step builds the place where it is seen and set,
and its looks with names. Tried first: `step-3/trial.jpg`)
- **Where it is found**: *Nuclear strikes* in the Library under *The whole map*, with how many there are (also where there is none yet:
  its look can be made first); a strike or a brushed attack pressed on the map on this page; one chosen in History, Ctrl+D. Flat
  maps have no such looks: not offered there.
- **The stage**: one detonation alone on a plain ground, again and again, in the look as it is set, with the bar of the border
  changes (play, loop, a slider through its seconds, the speed) and their backgrounds. *One strike* · *Several, one after another* · *Many*;
  *Its size*, 15 kt to 10 Mt, a strike's own where one is chosen; *Large* (first) or *As on the map* (a sign is 28 points wide there).
  *Alone* · *On the map*: there it plays at its own place, again and again, an attack over its span.
- **No second drawing**: a small world of its own with a strike placed by the app's own command (`addDisaster`; `look-samples.ts` does it
  so for border changes), drawn by the map's own `MapRenderer` (`passes: fields`, whole `transitions` with `secondsSince`, a `mediaSeconds` that
  changes, no ground under it), its `view` with a larger `unit` where the sign is shown large. So the stage, the map and a film show
  the same. The trial: 5 ms a picture without a graphics card. Burnt ground is black: dark grey is Realistic's first background,
  near-black the others'. Smoke and fallout go far downwind: with them the strike stands at the side and farther off.
- **At the right**, laid out as the border changes are: the strip; on top of every part the three ready-made looks as pictures (*Symbol ·
  Realistic · Rings*; pointed at, played on the stage; pressed, given), *Yours* and *+ New look*; under them the part that is open.
  *Symbol*: Sign (which one, own picture, size, colour, disc, larger for a larger yield, the yield under it) · Coming (how, in how many
  seconds, shake, flash) · Waves (how many, how far, colour) · What stays.
  *Realistic*: Play (its length, larger than life) · Fireball (flash and fireball, colour) · Shock wave · Cloud (colour) · Ground (burnt
  ground, fires) · What stays.
  *Rings*: Rings (each shown or not, its colour, the names) · Line and tint · Coming (in how long they run out) · What stays.
  *What stays*: for how long, glow, fainter; smoke, fallout, danger zone, name and date. While it is open the stage runs through the
  days after ("3 days later") instead of the seconds.
- **Pressed on the stage**: the sign, a wave, the fireball, the cloud, the ground, a ring lights up under the pointer and opens its part.
- **Change**: *Only this one* · *All 1,000 of this attack* · *All 5 with this look* · *All 12 on this map* · the look itself. *Nuclear strikes* (the whole
  map): what every new strike gets, kept in the project and handed to their tool (`setPlaceLook`); *Give it to all 12 on this map* beside it.
- **Looks with names**: the kind `strike` of the store, worn whole as a border change's (their `wears`, D13003, holds the mark: one id,
  not one a part): *Yours*, the list in the head, *Give it to…*, a drag onto a strike, *As the look again*, *Change the look to this*, the look's own
  page, *Where it is used*, its heading in the Library.
- A strike kept from before any look: shown so, with one press to give it a look; never changed by itself.
- Its facts (yield, in the air or on the ground, wind, date) stay in Properties. The other disasters get looks from that area
  later: write the parts and the stage by the kind of disaster, so that each comes with a line or two.

**Step 4: many at once** (written anew after step 2b, 22 December)
- **Today** (seen in the app): several countries chosen: every part goes to all of them. Several cities, people or events
  (the lists take Ctrl and Shift): only the first is shown and changed, **and nothing says so**. Areas, lines and points
  cannot be chosen together at all (`store.multi` knows entities, events, changes).
- **Choosing many, alike for every kind.** On the map: Ctrl and a press adds a thing or takes it out; Shift and a drag draws
  the box (D189, countries): it takes what lies in it of the kind in hand (a city chosen: cities; an area: areas; nothing:
  countries). In every list: Ctrl and a press, Shift and a press (the run between), Ctrl+A (all the rows shown, so a word
  typed in the filter and Ctrl+A chooses what was found; a small *Choose all 5* beside the filter says it). All that are chosen
  are lit on the map and in the lists.
- **Change** (the head's row) takes a whole set at one press; the set is then what is chosen, so it is seen. Each says how many:
  *Only this one* · *The 6 chosen* · *All 12 with this border* (the same settings in the part open; fill, effects, name, dot…
  likewise) · its own company (*Its group: Khanates (4)* · *The 10 cities of Khwarazm* · *Its group of events (12)*) · *All 23 on
  the map in 1206* · *All 41 countries* (36 cities, 9 people, 80 changes, 85 areas on its layer). **All means all**: those with a
  setting of their own too; and where there is a usual look for new ones (all cities, all names, all changes) it is set
  with them. The rows of today that lay a look over many (*Its group*, *The layer itself*) stay, last, saying what they are.
- **A change goes to each of them, and only the setting changed.** No part gets code for many: `editLook(fn)` runs on the first
  one on a copy (as `wouldBe` does), takes the settings changed (the difference of the two JSONs; effects matched by kind and
  place among their kind; a look that changes through history: at the date viewed), puts those on all the others in the same undo
  step, named by it: "36 cities: Size". A look given whole is given whole. In a shot ("This shot only") likewise.
- **Where they differ**: the row of that setting shows the first one's value and *they differ*; a press on that gives all of them
  the first one's; *Make all alike* at the part's foot does it for the whole part. A row says which setting it is by one property
  on `Line` (`LookFields.tsx`): from it come the mark, the press and the undo step's name.
- The head of several says what they are: "6 cities", their names in the tooltip; ✕ or Escape: back to the one. Of different
  kinds ("2 cities, 1 person"): the parts they share, and *Change* takes one kind of them. *Alone* on the stage shows all that
  are chosen.
- **Nothing acts on the first alone unsaid**: Delete, copy and paste of looks, the right click's menu, the Effects window and
  Properties with several chosen do it to all, or say whom they mean.
- Dragging a slider with 300 chosen stays smooth, measured; if it cannot, the first follows the hand and the rest when let go.
- Strikes chosen together are area 12's (`disaster-looks-ui.ts`, `ctrlClickStrike`): the same ways of choosing, not one built anew.

**Step 4b: looks with names for everything; given by pressing** (written anew after step 4, 22 December)
- **Seen when step 4 was tried, mended first of all**: one city or person chosen alone has no mark on the map (among forty
  dots nobody sees which one the panel means): a faint ring on this page, as a country has its faint outline; none on the
  stage's *Alone*. Escape in a list's empty filter does nothing: it leaves the field, so that the next one lets go of what is
  chosen. "7 things in the look …" (the undo step): "7 events in the look …".
- **What a look is**: settings with a name for one kind of thing: countries (groups and layers with them), cities, people, areas,
  lines, points. It **holds one or more of that kind's parts**, by their names on the strip. **The colour is a part by itself**:
  on most maps every country has its own, so a look for fills must not paint ten countries alike unless it says so.
- **Made where one is**, as for border changes: in every part, under the ready-made pictures, the row *Yours* with *+ New look*;
  the name typed in place and under it one line, *It holds*: a tick for each part (the part open is ticked; the others are
  offered where the thing has something of its own there). All that are chosen wear it at once; nothing on the map changes by
  making one. In the head's dots: *New look from all its parts*.
- **Worn part by part** (`wears: { border: <id>, … }` in the thing's style, the whole values kept beside it as in 2b): a country can wear
  *Khanates* in its fill and its name and *Contested frontier* in its border. A look is given with all it holds; *Only its border*
  stands in its right-click menu. A look changed reaches a thing only in the parts where that thing wears it.
- **The head's Look row speaks of the part open** and says so: *Border look: Contested frontier, changed*. One list for every kind:
  none of its own · *Yours* · its own, without a name. In its dots, for every kind: copy, paste, *New look from all its parts*, and
  where one is worn *Change the look itself*, *As the look again*, *Change the look to this*. (Cities, areas and the rest have two
  buttons there today, *Copy* and *Paste*, and no list.)
- **Change** gains, last of the things and before the looks laid over many: *The look Contested frontier itself: all 9 that wear it*.
- **The look's own page** (from there, from the dots, from the Library): its name in the head, with rename, copy, delete; on the strip
  the parts it holds and a *+* for the others (a part can be taken out again); its settings, every change to all that wear it;
  *Where it is used*, as for border changes. On the map all that wear it are lit; *Alone* shows them alone, or a made-up one
  where none wears it.
- **Given** by its picture in the part, by the list in the head, by a drag of its picture (from the row or the Library) onto a thing on
  the map or onto its row in a list (onto one of several chosen: all of them), and by **Give it to…** (its right click, its page):
  the look is in hand, the bar over the map shows it and says "Press what is to wear it; press again to take it off"; those that
  wear it are lit; a box takes many, a row in a list is pressed as a thing on the map; Escape or *Done* ends it. One undo step a press.
- **The Library** lists the kinds that have looks (*Countries*, *Cities*, … *Border changes*), each row a picture of the look, its name
  and how many wear it. A look the whole map wears says so in its row (today "3 changes" beside "all 4 that wear it").
- **The saved looks of today** (`look_presets`: effects, elevation, strength; D185, D250) are such looks for countries, holding *Effects*: shown
  in the row, the list and the Library from the start, moved over when one is first given, changed or renamed; no map changes by it.
- **The usual looks can wear one too**: a layer's borders, coasts and effects, all names, all cities (the parts of *The whole map* and of a
  layer). Last in the order: left out if it costs far more than the rest.
- "This shot only": the things have the values in that shot; the look and every other wearer stay as they are.
- Ground: `look-carry.ts` (`partPaths`: what each part holds; `giveLook(name, fn)`: a look given whole), `looks-store.ts` (`LookKind`; its marks
  are one to a wearer today, and become one to a part), `OwnLooks.tsx`, `library-rows.ts`, `effect-drag.ts` (a drag onto the map and the lists).

**Step 4c: names in a style of their own** (written anew on 22 December, while step 3 was built)
- **Today** (seen in the app): a country's name has a whole page: eight ready-made letters as pictures, looks with names, font, size, colour,
  capitals, italic, spacing, weight, outline, strength, effects, its text, shown or not, dragged and turned on the map. A city's name has a
  size alone, an area's, line's and point's only whether it shows, a person's has nothing. No sea in blue italics, no capital in bold.
- **One page for all of them** (`LabelStyleEditor`, `CountryLabelSection`, taken apart so that every kind uses it): for a city, a person
  (*Name* is new on their strip), an area, line and point; several chosen, also of different kinds (*Name* joins `sharedTabs`: letters are
  letters); a layer of areas, lines or points (what all in it have: *Name* is new on its strip); all cities (their page is longer than the
  panel: it gets the strip of one city, *Dot · Effects · Name*, *which are shown* stays at the foot of *Dot*); all people (new beside it in
  *The whole map*: *Marker · Name*, with the size that stands on the Cities page today).
- **Kept** as a country's: `label` (`CountryLabel`) in the thing's or the layer's style; all cities' in the city style, all people's in a row of
  `meta`. What is not set is drawn as today, by today's own letters of each kind (cities: the city style's font, its weight by importance;
  people: 600, white on dark; areas, lines, points: italic 600 Georgia): **a project without them is the same to the pixel**.
- **Written by one routine** (`writeLabel` with its effects), and measured in the letters in which it is written (`placeTexts`, `nameFree`,
  `pointNameFree`, the places tried for people): a larger name takes more room, no two overlap. On the map, on the round Earth, in films,
  pictures, SVG and "This shot only".
- **A size says what is seen.** Today one city's size is a share of that of all cities: a look of 200 % worn by all cities and by one of them
  makes that one four times as large. In a look with a name a size is what the thing shows, whoever wears it; the same for the dot. A size
  set by hand before this step stays as it is seen until it is changed.
- Many at once, sets, *Make all alike* and looks with names take it in through `PARTS` (`open`), `TAKES` and `partPaths`. A name's text and
  place are each one's own and never part of a look.
- Pressed on the map, a name opens *Name*, a dot, marker or symbol its own part. An area's name can be dragged and turned as a country's
  (D566) if that comes with little; the others stand where the map puts them.

**Step 5: the user's own order: groups for everything, the Library whole** (written anew on 22 December, after the five lists of D674)
- **One system.** The project has folders of the user's own already: the *groups* of the Cast (a name, a colour; countries, cities and people;
  a look laid over the countries in it, D237). They become the folders of everything on this page; no second kind of folder is made beside
  them. (The plan of D7000 had one: two would be hard to remember.) Events have their chapters (D673); a border change is found by its chapter.
- **New of a group**: areas, lines, points and disasters can be in one; looks with names too; a group stands in another where wished; it has a
  note. A look has a note as well ("claimed, not held"). In the file: `feature.group_id`, `entity_group.parent_id`, `entity_group.notes` (the
  project file's next format: claimed first, `docs/streams/CLAIMS.md`); in a look's row `group` and `note`. The look of a group goes down to the
  groups in it, the nearer one winning.
- **The Library** lists what each thing looks like, the Cast who is there and when. On top *The whole map* (as now) and one search; then,
  by three words the user presses (kept per project): **Groups** (each a folder that opens: its note, the looks in it, the things in it by kind;
  last *In no group*, by kind, closed), **Kinds** (Countries 41, Cities 36, Lines 14 …: the looks with names first, then the things),
  **Looks** (each look with who wears it; *Set by hand*; *As the whole map*). A thing's row: a small picture of how it is drawn, its name, and
  at the right the look it wears, or a dot where something is set by hand. A small project shows no more than today: *Groups* is chosen by
  itself only once there is a group.
- **Search** goes over names, looks, groups and notes, in all three orders alike, and offers *Choose all 14*: then one change goes to all.
- **Pressed**: a thing is chosen (and flown to by a double press, as in the lists); a look opens its page; a group chooses everything in it: lit on
  the map, and at the right the group's own page: name, colour, note, what is in it by kind (*Countries 4 · Cities 1 · Lines 3*: a press
  goes to those), under it the parts of the kind open, *Change* saying *All 4 countries in it* or *laid over each in it*.
- **Anything chosen with anything** on this page (left over from step 4c, needed here): a road or a sea with a city or a country, by Ctrl on the map, by
  *Choose all 14*, by *All 9 in it* of a group. What they share is changed at once, *Colour · Effects · Name*, in one undo step. The rest of the app
  goes on with a choice of one kind of table.
- **Put in order** by dragging rows, one or many chosen (Ctrl, Shift), onto a group; by a right click on a row or on the map (*Move to …*, *New group
  from these 5 …*), which today serves countries, cities and people and then every kind; from the panel's head. A look dropped on a group asks
  with two words what is meant: *Put it in here · Give it to the 14 in it*. Everything one undo step.
- **Opened wide** (last; left out if it costs too much): the Library over the stage, the groups at the left, large pictures at the right with name,
  note and who wears it: a look over the whole project. A press opens its page, Esc goes back to the map.
- Rows drawn only where seen; the marks: a project of 1,500 things, 200 looks and 60 groups opens it in under 0.1 s, a group of 300 is
  chosen in 0.2 s, 300 things moved in 0.3 s.

**Step 6: tried with hundreds of things**
- A project made by a script (`big-project.ts`, there since step 4c) as a user's would be: 200 countries, 500 cities, 100 people, 300 areas, lines and points, 60 strikes, 150 events, 40 looks,
  25 groups. Ten tasks done by real presses, with their clicks and seconds, before (the build of D660) and now. What is slow or hard is mended.
- The long test's steps on Looks run one after another and each alone; the open points gathered on the way (this section's entries and the
  decisions' last lines) are done or put down as not wanted.

**Checks in the test browser**: the app from `node scripts/build.mjs`, `node dist/server.mjs --port … --projects …`,
Playwright's Chromium. A single step of the long test: `MAPMAKER_E2E_FROM=none MAPMAKER_E2E_ALSO="<how its name begins>"
node e2e/workflows.e2e.ts` (after the first step only those run). Its steps on Looks: `workflows.e2e.ts` ~4091, 4261,
7399, 7475, 7577, 7696, 7778, 8446, 8490, 8549, 8603, 8834, 9004, 9742; `vertical-slice.e2e.ts` ~741 to 781. A step that a
change of ours breaks is brought up to the new page in the same step, never weakened.

**Neighbours**: area 9 (border shifts) owns `TransitionLook.tsx`, `front-*.ts`, `fields-gl.ts`: how a border moves is
theirs. The tidy-up's stage 4 (general interface) comes to every panel: this page's panels are done here, by its rules.

## 6. Progress

| Step | State | Notes |
|---|---|---|
| Plan | done, 22 December (D7000) | the page looked at in the app, the code read, the pictures drawn |
| 1 | done, 22 December (D7001) | `step-1/`; `effectsFor` is beside `EFFECTS`, ready for 1b; the rows "Change" and "Look" stand in `panels/look/Head.tsx`, every change goes through `look-edit.ts` |
| 1b | done, 22 December (D7002) | `step-1b/`; new effects carry `strong: true`; what wears effects: `src/domain/thing-looks.ts`; the list for all: `ThingEffects.tsx`. Left: a city's own name, points squeezed on the round Earth |
| 2 | done, 22 December (D7003), checked in the app | `step-2/`; the stage for any `Example`: `SampleStage.tsx`, `LoopBar.tsx`, `stage-clock.ts`, slow ones `kept-frames.ts`; looks of changes: `change-look.ts`. Left out: direction, a double front line |
| 2b | done, 22 December (D7004), checked in the app | `step-2b/`; the ground for named looks of any kind: `src/domain/looks-store.ts` (a `LookKind` each); the Library: `LooksLibrary.tsx`, `library-rows.ts`. Left: a number beside Borders, several events at once (step 4), folders (step 5) |
| 3 | done, 22 December (D7007), checked in the app | `step-3/`; the stage: `StrikeStage.tsx`, `strike-stage.ts`, its examples `strike-samples.ts`, what lies under the pointer `strike-under.ts`; the looks: `strike-look-commands.ts`; the row of pictures and the foot shared with border changes: `look/LookCards.tsx`. Left: other kinds of disaster, a shot's own look |
| 4 | done, 22 December (D7005), checked in the app | `step-4/`; one change carried on to all chosen: `look-carry.ts` behind `look-edit.ts` (`editLook` the difference, `giveLook` a thing given whole); the sets: `look-sets.ts`; a line's setting is its `set`. 300 at once: under a third of a second |
| 4b | done, 22 December (D7006), checked in the app | `step-4b/`; looks by parts: `src/domain/part-looks.ts`; the look itself or this one: `look-itself.ts` behind `look-edit.ts`; the look in hand: `look-hand.ts`; the row *Yours*: `look/Yours.tsx`; pictures: `LookPicture.tsx`. A look worn by 300 changed: under 0.3 s |
| 4c | done, 22 December (D7008), checked in the app | `step-4c/`; the page for every kind: `NamePart` in `look/CountryParts.tsx`; what each has and starts from: `src/domain/name-looks.ts`, `src/render-engine/own-name.ts`; names pressed: `lastNames` in `look-press.ts` |
| 5 | done, 22 December (D7009), checked in the app | `step-5/`; anything chosen with anything: `choose-things.ts` (`store.also`); groups: `group-tree.ts`, `groups.ts`, `group-commands.ts`, in the interface `group-things.ts`; the Library: `library-rows.ts` (the rows), `library-source.ts` (what there is), `LooksLibrary.tsx`, `library-drag.ts`. Left out: the Library opened wide over the stage; strikes chosen with other things |
| 6 | done, 22 December (D7010), checked in the app | `step-6/`; ten everyday jobs in a project of 1,500 things, each two or three presses; what is marked on the map: `look-marks.ts`; "+ Group", *Choose all*; drawing files with looks; points upright on the round Earth. **All six steps are done** |
