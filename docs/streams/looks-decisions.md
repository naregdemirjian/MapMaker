# Looks: decisions (D7000 to D7999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D7000. The rules: `docs/STREAMS.md`.

## D7010: the Looks page tried with hundreds of things, and what that showed mended (step 6, built, 22 December 2026)

**Why.** The user's wish: "an efficient and organised system especially with a project with hundreds of different things. And ease of access for
changing the looks for a lot of stuff at once." The last step of `docs/research/looks/PLAN.md`: the page used as a user would, by presses alone, in a
project of 1,500 things and 26 groups (`big-project.ts`) and in the Mongols example; what got in the way mended. Pictures: `docs/research/looks/step-6/`.

**Ten everyday jobs in the large project** (no graphics card; the time until the map shows it):

| Job | Presses | Job | Presses |
|---|---|---|---|
| one country's border dotted, on the map | 3, 0.6 s | a look given to six by pressing them | 3 and one each, 0.5 s |
| one border for a group's 21 countries | 3, 0.5 s | a look changed for all 40 that wear it | 3, 0.2 s |
| another look for a group's 40 harbours | 3, 1.2 s | a glow on the names of a group's 22 | 3, 0.5 s |
| another look for all 60 strikes | 3 | a group of the 38 countries in a box on the map | 3 and its name, 1.4 s |
| one city of 500 | 3 and five letters | how every border change looks | 2 |

**Mended.**
- **What a change goes to is marked on the map** (`look-marks.ts`): dashed yellow with a dark edge while choosing, gone while its look is being set; a look in hand
  stays cyan. The rings leave names readable; finer from far out, so ragged coasts do not clump.
- **The Library**: groups stand folded until opened, one just made open. **"+ Group"** beside the orders makes one of what is chosen, or an empty one (before: a
  right click only). **"Choose all"** on every heading. A thing dropped on any row of an open group goes into it; held over a folded one it opens. A group's
  page offers only what works on what is in it.
- "Alone" leaves out strikes and conditions that are not chosen. Messages stand over the stage, not over the panel, in plainer words.
- **A jump to something far paints the map once**, not twice: 6.5 s before, 3.3 s after, without a graphics card.
- **A frame saved as a drawing file (SVG)** left out effects on countries and borders of their own: they come as a picture, the plain shapes hidden in the file. In
  frames exported in parts a point's name no longer stands on a city's.
- **Points stand upright on the map's round Earth**, their names readable, and can be pressed there (open since D7002).

**Checked.** A shot's frames exported as pictures are the preview: a pulsing glow, own borders, strikes. Deleting a group, a look pasted onto a mixed choice, *Make all
alike* and their Undo; closed and opened again the same.

**Left, knowingly.** Shift and a box take one kind. The Library opened wide over the stage. Two plain names (a point's, a person's) can overlap from far. A country's name stays on
land it has lost while the change plays (area 9's). Strikes and people are not drawn in the Globe view. Very large changes and *Realistic* strikes are slow without a graphics card. The presses these
jobs took before D7001 were not counted: nothing a user would see from it.

**Tests.** `npm test`: 2,109 of 2,109. The long test, 27 steps run together: 26 pass, those on border changes each alone too, "SVG frames" with looks. "Working with many"
stops at "1 city" in the Cast's row, as in the joined copy without this work.

**Files of others touched.** `map-renderer.ts` (points on the round Earth; names apart where the parts are drawn alone), `svg-frame.ts`, `stage.ts`, `store.ts` (the marks, a jump), `MapView.tsx`,
`Messages.tsx`, `go-there.ts`, `effects.ts`, `styles.css`.

## D7009: groups for everything, and the Library whole (step 5, built, 22 December 2026)

**Why.** The user's wish: "allow for the user themselves to organise it all", "an efficient and organised system especially with a project with hundreds
of different things", and changing the looks of a lot at once with ease. Step 5 of `docs/research/looks/PLAN.md`; pictures: `docs/research/looks/step-5/`.

**What.**
- **Anything chosen with anything**: a sea, a road or a base with Ctrl beside a city, a country or a person (`choose-things.ts`, `store.also`), on the Looks
  page alone; one change goes to all in one undo step; leaving the page or choosing anew drops those beside.
- **The Cast's groups are the folders**, for countries, cities, people, areas, lines, points, strikes and looks, and a group can be in a group. Put in
  by a drag, or by a right click on the map and in the lists. File format 18 (`feature.group_id`, `entity_group.parent_id` and `notes`; a strike's and a look's in what they keep).
- **The Library** in three orders: *Groups* (offered once there is one, then first), *Kinds*, *Looks* (who wears each, *Set by hand*, *As the whole map*). Each
  thing with a small picture, its name, the look it wears or a dot. A search over names, former names and notes, the same in every order; *Choose all*.
- **A group's page**: name, colour, note, what is in it (a press chooses it), everything lit on the map; the look laid over its countries stays (D237) and goes down
  to the groups in it, the nearer winning. **A look dropped on a group** asks: *Put it in here* or *Give it to the 5 countries in it*. **Looks have notes.**
- A group taken away leaves what was in it, the groups in it one up. The Library stands in front in the first layout; one arranged by hand stays.

**Measured** (no graphics card; 801 countries, cities and people, 1,020 shapes, 200 looks, 60 groups). The Library opens in 0.02 s, another order 0.09 to 0.13 s, scrolls at 60
frames a second, is not drawn anew while the map moves. The lists' own work for 300 chosen: 0.14 s; 300 moved: 0.06 s. The map's painting comes on top: 9 s without a graphics
card where the view flies to them. Framing 1,037 things took 8 s more, each one's land worked out anew: once for all now. Two kept projects of format 17, two views each: the same to the pixel.

**Chosen, the plainer way.** Shift and a box take one kind, as before. Strikes are no part of a choice of several kinds, so *All* leaves them out and its tip says so. A thing is in one
group. A group stands in the Cast under the headings of what it holds; an empty one under Countries. More than 30 things or looks in a group stand under headings, folded.
The one pressed last is the one whose settings show. A group's colour is in its head and, where it holds countries, cities or people, in *Fill* as before.

**Left out.** The Library opened wide over the stage (point 11 of the task), as the task allows where the rest takes long. Strikes chosen together with other things.
A group of cities alone still offers a flag, a picture and a video, which do nothing for cities (so before this).

**Tests.** `groups-all`, `choose-things`, `library-rows`, `studios`; the long test's new step "Groups for everything" and the Looks steps before it pass. "Working with many", "The Looks panel (D236)" and "The
lists, each a panel" stop at the same places as in the build before this.

**Files of others touched.** `schema.ts`, `db.ts` (format 18); `commands.ts`, `groups.ts` (groups hold more; one taken away); `map-renderer.ts` (a group's look through the groups over it); `store.ts`
(the choice, the Library's order); `MapView.tsx`, `ContextMenu.tsx`, `Features.tsx`, `list-drag.ts` (choosing, menus, drags); `CastRows.tsx` (a group in another under it, moved in); `Properties.tsx` (a
group's list: those just in it); `App.tsx`, `ui/commands.ts` (deleting a mixed choice); `studios.ts` (the first layout); `styles.css`.

## D7008: names in a style of their own (step 4c, built, 22 December 2026)

**Why.** The user's wish: press the thing itself on the map and customise it, one or many at once. A country's name had a whole page; a city's only a
size, an area's, a line's and a point's only whether it shows, a person's nothing. Step 4c of `docs/research/looks/PLAN.md`; pictures:
`docs/research/looks/step-4c/`.

**What.**
- **Any name pressed** opens *Name*, its dot, marker or shape its own part. One page for every kind (`NamePart`, `look/CountryParts.tsx`): shown or
  not, its text, the eight ready-made letters, *Yours*, font, size, colour, capitals, italic, spacing, *More*, effects.
- **For many**: several chosen, also of different kinds (they share *Name*); a layer's areas, lines or points; **all cities** (*Dot, Effects, Name*) and
  **all people** (new: *Marker, Name*) in the Library. A row of more than six parts (the whole map's, now eight)
  stands in two lines of four, each word whole at 380 px and at 290.
- **Looks with names** take names in for every kind; neither the text nor the place is part of a look.
- **Sizes say what is seen**: 200 % is the same for all cities and for one, for the name and the dot. A size set before this stays as it was seen
  until it is moved (`nameSize`, `dotSize` are still read; new ones are `label.sizeScale`, `dotScale`).
- **Kept** in `label` of the thing's or layer's style, all cities' in the city style, all people's in the row `people_style`. No new file format.
- **Drawn** by `writeLabel` (`src/render-engine/own-name.ts` says from which letters each kind starts) and placed by the size it is written in: on the
  map, the round Earth, the Globe view, shots, films, SVG.

**Measured** (no graphics card). Nine views of the Mongols example without such names: the same to the pixel before and after. 500 cities, 234 names in
view, a picture: dragged 40 ms before, 39 after; zoomed 56 and 45; all 500 in letters of their own 51 and 61. 300 names changed at once: 0.15 to 0.2 s.
Names crowded at three zooms (189, 172 and 42 names): none in letters of its own over another, none over its own dot.

**Found on the way and mended.** A city's dot pressed on the Looks page chose the city without opening *Dot*: what is marked under the pointer opens now.

**Chosen, the plainer way.** A look belongs to its kind, as D7006 has it: an area's look dropped on a city is refused in words. A city's old size that a
look held is read as it was seen.

**Left out.** A road or a sea chosen together with a city: the app's choice holds things of one kind of table, and changing that touches some forty files,
other areas' among them (countries, cities and people do go together). Dragging and turning other names than countries' by hand; smallest and largest size
for them. People's, areas', lines' and points' names are part of the picture in the Globe view, so they lie on the ground there (people are not drawn in it at all), as before.

**Tried in the app by the parent session** on a large project (200 countries, 500 cities, 300 roads, seas and bases, 40 looks: `docs/research/looks/big-project.ts`
makes it in half a minute): it holds. The North Sea's name blue, spaced and larger in five settings; kept as a look, given to all 30 seas in 0.34 s; a country, a
city and a person pressed by their names and coloured together; a whole layer's names. What is missing shows there: a sea pressed with Ctrl beside a city does
nothing and says nothing (step 5 takes it). Moving the map is smooth; zooming takes 1.5 to 2 s a picture without a graphics card, in the version before this
page too (D660): nine tenths of it is the relief's picture read back.

**Not mended, as before**: the plain name of a point and of a person can lie over one another ("Iron Gate", "Genghis Khan", zoomed out).

**Tests.** `test/own-name.test.ts`, `test/name-looks.test.ts`, more in `test/part-looks.test.ts` and `test/look-carry.test.ts`, one step of the long test.
Seventeen steps of the long test run one by one: fourteen pass. *Groups' looks*, *The Effects panel* and *What is shown* do not, and stop at the same place
without this work (the first two wait for a group that a step before them makes). A group's name was tried in the app by hand instead.

## D7007: a nuclear detonation on the stage (step 3, built, 22 December 2026)

**Why.** The user's wish: customise what a detonation looks like, seen all the while, looped, "or even just the symbol animation". Step 3 of
`docs/research/looks/PLAN.md`; pictures: `docs/research/looks/step-3/`.

**What.**
- **Nuclear strikes** in the Library, under *The whole map*, also where a map has none: one detonation alone on dark ground, again and again.
  *Symbol*, *Realistic*, *Rings* as pictures (pointed at: tried on), then one part at a time: sign, coming, waves; play, fireball, shock wave, cloud,
  ground; rings, line, coming; *What stays* runs through the days after, the day written on the bar.
- **Examples**: one, several one after another, many; 15 kt to 10 Mt; large or as on the map; dark grey for Realistic.
- **Pressed on the stage**, a sign, wave, cloud, ground or ring lights up and opens its part (`src/ui/strike-under.ts`).
- **A strike pressed on the map** plays alone in its look and size, or at its place; a brushed attack over its span. *Change*: this one, its attack,
  all with the look, all on the map, the look itself. Several by Ctrl or a box.
- **Looks with names**: one more kind of the store of D7004 (`src/domain/strike-look-commands.ts`), given in all the ways of D7006.
- **What new strikes get** is kept in the project; the Disasters tool places with it. *Give it to all 12 on this map* beside it.
- A strike from before the looks says so; one press gives it one. Nothing changes by itself.
- Another kind of disaster pressed on this page has its look there, the same rows as in its Properties.
- **No second drawing**: the stage is a small world with real strikes, drawn by the map's own renderer. Area 12's files untouched.

**Measured** (no graphics card). Symbol 23 to 25 pictures/s, Rings 24, Realistic 30 to 32, Many 21 to 30; the drawing takes 10 to 18 ms, the rest is
the test browser's own. So **30/s is not reached here for Symbol and Rings**; not measured on a graphics card. A look worn by 300 strikes changed on
all: 135 ms. The film's frame 7 s after the strike and the map held at 7 s show the same cloud (looked at side by side).

**Chosen, the plainer way.** A look chosen in the Disasters tool becomes the project's look for new strikes: one place, not two. The loop holds still
1.2 s at the end of Symbol and Rings. Slow soft pictures are drawn in fewer points while playing, whole when held. On this page a strike is
not dragged: a press plays it. The yield and size of a strike stay in Properties.

**Tried in the app by the parent session** (the Mongols example, terrain and globe view): it holds. Mended: the strikes of an attack could not be
pressed while it plays (the date viewed was asked, not the moment played); from the globe view neither stage appeared (the globe now gives way to a
stage and is back after it); an earthquake's, a flood's or any other disaster's sign pressed on this page opens its look (Properties' own rows; before,
nothing); "Realistic, changed" was said of what another look had kept; the sign stands larger; the cards' pictures fill them; the bar fits narrower
windows. One look worn by 1,001 strikes dragged larger: no hold over 60 ms. Strikes are not drawn on the globe view (area 12's or the globe's to say).

**Left out.** A stage and looks with names for the other kinds of disaster: a `LookKind` beside this one when wanted. Looks of flat maps' strikes. A
shot's own look for a strike.

**Tests.** `test/strike-looks.test.ts`, `test/strike-stage.test.ts`, one step of the long test.

**For area 12.** A Symbol with its name switched on says the yield twice ("1 Mt", under it "1 Mt · 1 January 2000"). Realistic on the full map without a
graphics card is slow: the card's picture is read back. *Its look taken off* (D13004) leaves the old look on two
conditions of a strike placed since D13001 (thin smoke, fallout on the ground: not in the plan without a look), so it still counts as having one, here and
in Properties. Five steps of the long test expect what was before D13001 to D13004 and fail without
this work too: the meteor, *A disaster as one thing*, the strike in stages, Radiation, *Many disasters*. So do, elsewhere: *Event groups*, *Working with
many*, *Event types*, *A shot framed*, *Current events*. (This area's *The Effects panel (D238)* passes when the steps it builds on are named with it.)

## D7006: looks with names for everything (step 4b, built, 22 December 2026)

**Why.** The user keeps a look once and changes it in one place. Until now only border changes had looks that stay linked (D7004); a
country's were copies. Step 4b of `docs/research/looks/PLAN.md`; pictures: `docs/research/looks/step-4b/`.

**What.**
- **A look holds parts** (`src/domain/part-looks.ts`, pure): a country's border, a city's dot and effects, a line... What wears it is marked
  part by part (`wears` in its style) and keeps a full copy, so the map draws as ever and old builds read it. One store with
  D7004's (`looks-store.ts`). Held by a table of every kind and part (`test/part-looks.test.ts`).
- **The same on every part**: *Yours*, one row of pictures, *All 41* for the rest; *+ New look*, named in place, worn at once by all
  chosen; the list in the head. **Change**: only this one first, *The look itself: all 6 that wear it* on the same page.
- **Given** by its picture, the list, a drag onto the map or a list's row, or *Give it to...*: press, press again to take off (as it was before),
  Shift and a drag for many, Escape.
- **By hand stays**: "changed", *As the look again*, *Change the look to this*. A look changed leaves such settings alone.
- **The Library**: every kind under its heading; a look's own page (parts added, taken out), its wearers lit until it is changed,
  *Where it is used*; rename, copy, delete (what wore it looks the same). Border changes as in D7004.
- **Whole layers, all names, all cities** wear looks too. **The saved looks of before** are listed as looks from the start and
  become one when first used; no map changes by itself. A design saved from the Effects window is such a look now.

**Chosen, the plainer way each time.** What a look does not say stays as each thing has it (a flag stays under a 40 % look). Pictures, the
letters of a country's name and lists of effects are replaced whole. Whether a name shows is each one's own. A colour is not
ticked beforehand for countries and people. In "This shot only" a look can be given or made, not changed itself; making one there is
two undo steps. A look changed everywhere does not reach a shot's own copy. No looks for one pair's border, drawings or mixed kinds.
A part added to a look goes to those that wore all of it.

**Measured** (1,916 x 1,118, no graphics card). A look worn by 300 changed until seen: countries 0.20 to 0.25 s, cities 0.27, areas 0.05; a slider on it
0.14 s a move for countries and for cities, 0.05 for areas (with 300 chosen, D7005: countries 0.12, areas 0.04). The Mongols
example without looks: nine views, the same to the pixel as the build before.

**Found by looking, mended.** In *Change* the look's name pushed "all 6 that wear it" out of sight: the name now stands in the row below only.
The outline of the lit wearers hid the border being judged: a wash alone. "Changed" was said of a look just made from all cities. With the wider
lists of D674 the stage's *Near* lay under the map's hidden tab at 1,600: that corner is kept free, date and slider give way.
By the parent session, trying it: the ring round one city or person chosen on this page was too faint to be seen (now drawn whole, a
little farther off the dot); *It holds* said "Colour" beside "Border" (now "The country's colour", "The city's colour"); the undo step of a look
taken off by pressing again had its quotation marks twice; the number beside *Border changes* counted battles, roads and strikes too (the
Mongols example: 80, now the 48 that change land). A person's and a line's look, one shot only, and the project closed
and opened again were tried there too: they hold.

**The long test.** A step of its own (D7006). "Looks of countries", "A design saved as an effect" and one line of "The Effects panel" follow the
new page. Three out-of-date checks of D7001 and D7002 brought up to date in the first, "The Looks panel" and "The Effects panel" (found by the
parent session: no fault of the app). All steps of the Looks pass, with the steps before that they need ("Working with many" makes the group).

## D7005: many at once (step 4, built, 22 December 2026)

**Why.** "Ease of access for changing the looks for a lot of stuff at once." Until now only countries could be designed together, and a
change gave them the first one's whole part. Step 4 of `docs/research/looks/PLAN.md`; pictures: `docs/research/looks/step-4/`.

**What.**
- **One place** (`src/ui/look-carry.ts`, pure; `look-edit.ts`): every part changes the first one chosen as it always did; what that
  changed, and nothing else, is carried on to the others, each taking only what its kind has. A ready-made look, an effect and a look
  pasted are given whole. One undo step, named by it: *36 cities: Dot size*. Held by a table of every kind and part (`test/look-carry.test.ts`).
- **Change** (`look-sets.ts`): this one, those chosen, those with the same look in the open part, its group, the cities of its country, all on the
  map at the date, all of its kind (an area's: on its layer), each with how many. A set taken is what is chosen. A set of one, or the
  same as another, is not listed. The looks laid over many (a group's, a layer's, all cities') stand last and say what they are.
- **They differ**: a line says which setting it is (`set` on `Row`, `Line`, `Check`); from it come the words, the press that makes all
  alike and the undo step's name. *Make all alike* at the foot does the whole part.
- **Choosing**: Ctrl and a press, on the map and in every list; Shift and a press for a run; Shift and a drag takes the kind chosen (places, or
  areas, lines, points; else countries, D189); Ctrl+A or *Choose all 5* beside a filter. Rings on places, outlines on shapes. Escape or the
  cross: back to the one.
- **Different kinds**: the parts they share. **Events**: through `change-stage.ts`, each change made on each event by itself; those that change no
  border are left out, and it is said how many.
- Copy and paste, the Effects window, *Alone*, framing, the right click, Delete and "This shot only" go to all chosen. Delete now also takes out
  areas, lines and points (before, the key did nothing on them).

**Measured** (1,916 × 1,118, no graphics card; 300 countries, 300 cities, 300 areas). One change until it is seen, all 300 against one alone:
countries 0.19 to 0.30 s against 0.12 to 0.17; cities 0.21 to 0.31 against 0.12 to 0.17; areas 0.05 to 0.06 against 0.03. A dragged slider: 0.12 s a
move against 0.08 for countries, 0.04 against 0.02 for areas. Nearly all of it is the map being drawn, so no second way for slow cases was built.

**Found by looking, mended**: rings hid the first letter of names; a run chosen with Shift coloured the list's words blue; "Back to
everywhere's" in a shot went to the first alone; `lookCopy()` shared kept lists with the real world.

**Choices made without asking**: Ctrl adds to what is chosen by its sort (with a city chosen a press beside a dot does nothing, rather than add the
country); areas, lines and points are not mixed with countries and cities; a key in a shot stays one thing's.

**Left out**: strikes chosen together are area 12's (D13001). **For step 4b**: give a name to `sharedTabs`/`partPaths` values, not to rows; "worn by all chosen" is
`giveLook(name, fn)` for things and `giveNamed` for events.

## D7004: looks of border changes of one's own, with names; the Library's first form (step 2b, built, 22 December 2026)

**Why.** The user wants many things changed at once and their own order in a project of hundreds of things. Until now a look
made on one event had to be made again on the next. Step 2b of `docs/research/looks/PLAN.md`; pictures: `docs/research/looks/step-2b/`.

**What.**
- **A look with a name** (`src/domain/looks-store.ts`): a row `look:<id>` of `meta`. What wears one keeps the look's full values
  and its name's id (`wears`), so the map is drawn from the thing alone, and a deleted look leaves all as it was. A look changed
  is written to every wearer in one undo step; what one has set by hand stays its own. No new file format. Steps 3 to 5
  give another kind by a `LookKind` (how its wearers are read and written), as `CHANGE_LOOK` in `change-look-commands.ts`.
- **On the page**: *+ New look* names in place; one's own stand under *Yours* and play under the pointer. *Change*: only this
  event, or all with the look. *As the look again*, *Change the look to this*. A look's own page: where it is used, press to go there.
- **Given** by its picture, by the list in the head, by a drag onto an event's row (held over a tab, or the group's », the list
  opens), and in the Timeline's and a shot's lists. An event that changes no border refuses it and says so.
- **The Library** (`LooksLibrary.tsx`), first tab at the left of the Looks page: the whole map's parts, then one's own looks and who
  wears them; a search. A layout kept before gets the tab once.
- **On the map with nothing chosen** a real change plays, the next from the date viewed, named; the arrows go to the ones beside it.
- **The country's border along the front line** can be left out (*Its border*): a clean line. Absent in old projects: drawn as before.
- For area 9: its list (`TransitionLook.tsx`) takes one optional property `own`; the one function behind it is `shotLooks` in
  `src/ui/change-stage.ts`. The front line's border is one small condition in `map-renderer.ts`.

**Measured** (1,916 × 1,118, no graphics card). 40 looks and 116 rows of events: the panel does not scroll in any part (ten of one's own
shown, *All 41* for the rest); a change to a look that 25 events wear is on all of them in 0.14 s. Kept projects: 39 pictures of the
Mongols example in the midst of its changes, half of them with looks given the old way: the build before beside this one, the same.

**Found by looking, mended**: a drag ended when the Library gave way to the events under it; names cut in the Library; at a
laptop's width *On the map* fell out of sight; an event's own seconds were lost when a look that says none was given.

**Thought of and not taken**: the wearer keeping only the look's id: every reader of an event's look, area 9's too, would have had to ask
the store, and a deleted look would have changed the map.

**Not done**: no number beside *Borders* in the Library; several events chosen together still get a look one at a time (step 4);
no folders or order of one's own (step 5).

## D7003: border changes alone on a stage, played again and again (step 2, built, 22 December 2026)

**Why.** The user: "it shows is just an example of a border shift like there is a black/grey background, and we see a straight
line ... and then the ability to loop an example border shift. While we have all the effect controls and looks". Step 2 of
`docs/research/looks/PLAN.md`; pictures: `docs/research/looks/step-2/`.

**What.**
- **The stage** (`SampleStage.tsx`): one press on the whole map's part *Border changes*: four examples (`look-samples.ts`, small
  lands made with the app's own commands), five backgrounds, two colours, kept on the computer. Drawn by the map's own renderer.
  Escape or *On the map* goes back. It plays any `Example`: step 3 gives it a detonation.
- **The bar** (`LoopBar.tsx`, `stage-clock.ts`): play, loop, slider, time, speed; a short rest, the first picture fades back.
- **Four parts** (`ChangeParts.tsx`), each with the ten looks as pictures of themselves (`ChangePicture.tsx`); a press on the
  front, the land behind or ahead opens its part. New: dashes and dots, colours for the glow and the land behind, how long.
- **Whose look** (`change-look.ts`): the project's (row `change_look` of `meta`), an event's (`look`, `lookSet`), a shot's. A shot
  still in the plain look nobody chose follows the project's; one chosen there (`lookOwn`), Clean too, stays. A look given from
  now on also moves changes recorded with a movement; the project's only those of the plain front. No new file format.
- **One event**: its change between its own countries, alone or on the map. One that changes no border says so in one line, in
  the Effects window too. An event's *Alone* is now this stage (it was the map, muted).
- **A slow event** (over 24 ms a picture) is played from pictures kept (`kept-frames.ts`), every eighth first.
- **Mended**: far out, the chosen country's outline was drawn again beside the map (`withFaces` keeps to the planet's edge).

**Measured** (1,916 × 1,118, no graphics card). A picture of the straight line: 2 (Clean) to 13 ms (Dissolve); at twice the pixels
3 to 46. Gaps between frames: 16.7 ms, 95 % within 16.7 to 33. *Bukhara and Samarkand* 67 ms a picture, *The empire divides* 812:
from kept pictures both 16.7 ms throughout, whole after 7 and 46 s (it says so meanwhile). On the map (measured anew after the
mend below): half the frames 16.7, 95 % within 67 (*Bukhara and Samarkand*), 50 (*The fall of the Jin*), 300 (*The empire
divides*). Projects without the new settings: 150 pictures (5 events, 7 looks and the working view, events with looks of before),
the build before beside this one: the same to the pixel.

**Found by looking**: rings the wrong way round (land inside out); an event whose land a later border cut was told it changes
nothing (the parcels are asked of the day's map now); a look pointed at on an event's stage stopped the page.

**Mended by the parent session, who used it in the app**: on the map an event's change stood still while its time ran, then
jumped to its end: the renderer keeps a picture by its date and its seconds on screen, and the map gave it none
(`playedOnMap` does now; the long test's step asks for it). A front that runs across could hardly be pressed: still the one
meant 0.35 s after it has passed (six presses of six). The part's name was cut to "Border ..." beside "Borders": names on the
strip take two lines.

**Left out**: *Direction* (nothing draws it any more); a double front line; the event's length in the head. **To know**: under a
whole front line runs the country's own dark border, as in every film (not under dashes or dots). Where a country is split, each
piece of land opens from its own middle: spots (area 9's movement). A look dragged onto an event's row in the lists is taken
though the event changes no border.

## D7002: effects on everything, plainly seen (step 1b, built, 22 December 2026)

**Why.** The user: "most effects don't work with what I've got selected so what's the point." And the parent session, in the
app: an effect as first given was hardly seen. Step 1b of `docs/research/looks/PLAN.md`; pictures: `docs/research/looks/step-1b/`.

**What.**
- **An effect given from now on carries `strong: true`** (`firstEffect`, `country-look.ts`): what a country casts is laid on the
  map at the effect's own strength, not thinned by the layer's, and cut out where it lies itself. Glow and outline take the
  thing's own colour, made strong (white was lost on a light map); a line's or a name's outline is white. Effects without the
  mark are drawn as before. No new file format.
- **Areas take all that countries have; cities, people, points, lines and names** shadow, glow and outline
  (`thing-effects.ts`: what surrounds a small thing is drawn once and kept, so alike cities share one picture). Kept where
  D7000's plan says; `[]` of its own means none though its layer has some (`src/domain/thing-looks.ts`).
- **One list** (`ThingEffects.tsx`, `EffectsPart`) in the Looks panel and in the Effects window. Nothing chosen: every card
  in its group, to drag onto the map or the lists. One press gives (it was a double-click). Copy and paste carry effects.
- **A fault from D484 mended**: after pointing at a card the countries kept its effect on the map until something else changed
  (`fillsWorldKey` did not tell a world shown with other looks from its own).
- Leaving Drawings puts Select back; people stand upright on the map's round Earth; the small things of the plan's list.

**Measured** (Jin dynasty, 1,916 × 1,118, middle distance; middle change in the first 4 pixels outside the edge, ΔE, before and
after; mark 15).

| | terrain | from space | plain, dark | plain, light |
|---|---|---|---|---|
| shadow | 2.1, 18.1 | 2.1, 20.2 | 1.8, 15.0 | 2.8, 31.1 |
| glow | 10.3, 61.8 | 10.1, 56.7 | 11.0, 66.6 | 6.9, 59.5 |
| outline | 0.0, 65.0 | 0.0, 60.0 | 0.0, 70.0 | 0.0, 62.4 |

At twice the pixels the casts were first half as wide as they should be; mended. A black shadow on the dark map only just reaches the mark (27.4 on the side away from the light). 300 cities with a glow (247 in
view), the map moving: 2.6 ms more a frame (three pairs: 2.6, 4.0, 1.2), without a graphics card. Five countries with effects
from before, three views: at most 3 of 255 apart from the build before, as that build is from itself.

**Left out, to tell**: effects on a city's or a person's own name; "all people" (step 4); no preview on pointing for all cities
and all names; points are still squeezed on the round Earth; the Globe view shows no people (it never did).

## D7001: the Looks page, step 1: one part at a time; the thing itself pressed; own borders and coasts; the effects in order (built, 22 December 2026)

**Why.** D7000 and the user's words there. Step 1 of `docs/research/looks/PLAN.md`; pictures: `docs/research/looks/step-1/`.

**What.**
- **One panel** at the right: a head that never scrolls (name, kind, colour; "Change"; "Look"; the strip of parts), and
  under it the part that is open: ready-made pictures, its main settings, the rare ones behind "More". Every change goes
  through `editLook` (`src/ui/look-edit.ts`). The parts of each kind: `src/ui/looks-parts.ts`. The part open is kept from one
  thing to the next. In History a short panel: colour, fill, name, and the way to the Looks page.
- **Pressed on the map**: the part under the pointer lights up with a tag; a press opens it; Alt and a press takes the next
  one below; a right click lists all that is there (`look-press.ts`, `LookHover.tsx`).
- **A country's and a group's own border and coast** (`own-borders.ts`). At a border the strongest wins: the special border
  of the two; the country's own (of two neighbours, the one set last); the group's; the layer's. A special border set or
  changed from now on is drawn instead of the plain line, so its dashes have true gaps; one kept from before stays as it was.
- **The effects**: only those that work on what is chosen, in three groups (Shadow and glow, Edge, Surface), added in the
  thing's own Effects part. "Stroke" is now "Outline", "Bevel" "Raised edge". Parts and Effects left the first layouts and
  open from the Window menu; a layout arranged by hand stays.

**Measured** (the Mongols example, 1,916 × 1,118). Every part photographed fits without a scroll with "More" closed. Of 45
places on real borders 38 lit the right pair or edge, none a wrong one; 7 had a name, person or road on top. A move of the
pointer: 1.8 ms in the middle, 12.4 at most. Four views of the map, three of them with nothing new set and one with a layer's and
a special border kept from before: no more different from the build before than that build is from itself (5 of 255 at most).

**Plainer choices.** "Coast" is every edge against nobody, open land too, and is called so. A person has no Name part, an
event no pictures yet (step 3). The yellow line round the country chosen is not drawn while its Border or Effects part is
open: it hid what was being designed. The Glow border has a thin pale line under it, or it did not show on the terrain. A
shadow, glow or raised block lifts its country by one level: at the same level its neighbours were drawn over the effect.

**Checked** on the joined copy (with the tidy-up, D665): type check, 1,623 unit tests, build, the Looks steps of the long test.

**Faults found, not mended.** Two steps of the long test broken by the tidy-up (D665), not by this: the shot's sound expects a typed ♪;
the calendar's button in a map's Properties is covered by its name field. A shadow or glow also tints the country's own lakes; both are faint as first given in the
terrain view (step 1b).

## D7000: the Looks page, made anew: one part at a time, pressed on the thing itself; examples that play; looks with names; the user's own folders (planned, 22 December 2026)

**Why.** The user: "it just has a massive scroll down thing with absolutely all its properties"; they want to press on a
border and get the border, to see an example of a border change or a nuclear detonation played again and again on a plain
background with every setting beside it, to change many things at once, and to order it all their own way in a project of
hundreds. Looked at in the app at 1,916 × 1,118: three panels under one another at the right, Parts cut off at its fourth
row, Looks running below the window, Effects 120 px high; the lists' tabs on three ragged rows; an empty band over the map.

**What.** The plan is `docs/research/looks/PLAN.md`, with four pictures of the page to come. In short: one panel, one part;
the part under the pointer lights up and a press opens it; *Alone*, the stage shows an example that loops; a look is made
once, named, worn by many, and changes them all; a Library of the user's own folders. Six steps.

**Chosen, with the reason.**
- *Parts as a strip of buttons, not folding groups*: a fold still scrolls, and what is open differs from thing to thing.
- *Who is changed is said in one row at the top* (this one, all that wear the look, the ones chosen), "this one" by
  default: nothing changes elsewhere unasked.
- *A thing keeps its own values beside the name of the look it wears*, rewritten when the look changes: the drawing, the
  exports and kept projects need nothing new, and the file format stays 16.
- *The detonation plays in seconds on screen, not of history*: its flash and fireball last seconds, a film passes years a
  second. Nothing of the history kept is touched.
- *Folders are the project's own data, not the page's*, so the planned Organiser (D656) can show the same ones.

- *An effect is shown only where it works* (the user, the same day: "most effects don't work with what I've got selected so
  what's the point"). Counted: 49 effects; a country takes 34, a layer 23, an event 10, a city, a person, an area, a line, a
  point none, and the panel listed all of them undimmed. Hiding is half the cure: shadow, glow and outline are made to work
  on everything (step 1b); the routines take any shape already and were only ever joined to countries.

**Found on the way.** A dashed border between two countries shows the map's plain dark line in its gaps (the pair is drawn
over the plain border, D183); seen in the app. Mended in step 1, for borders set or changed from then on.

**Not chosen.** The settings beside the thing on the map (a small floating box at the border pressed): it hides what is
being designed. An example for each look on its card, moving: hundreds of small animations cost the map its speed.
