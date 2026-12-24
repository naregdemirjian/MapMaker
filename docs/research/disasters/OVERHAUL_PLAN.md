# Disasters and placeable effects, made anew (plan, 22 December 2026, D13000)

The user's wish (22 December, whole on `docs/streams/disasters.md`): disasters and placeable effects "need a massive
overhaul"; editing them is "shitty and inconvenient"; each needs "easily editable looks", "default looks for each one"
(a nuclear bomb: "a symbol view", "a realistic one which actually plays a birds eye view animation"); the radiation
smoke "shouldn't be a default"; "see how it would look if there were thousands going off at the same time"; many at once
"looks extremely repetitive"; a massive drought "spreads over the coast and into the sea"; the animation "looks really
horrible"; "appearance of these, especially when a lot of them is happening, is a top priority."

This is the plan and the design. Nothing in `src/` is changed by it. Pictures are in `overhaul/`: those named `today-`
are photographs of the app (test browser, an Earth map, the user's size 1,916 × 1,118); those named `design-` are
**designs drawn over the app's own photographs, not the app**, and each says so in its corner. The scripts that made
them lie beside them (`overhaul/README.md`).

| Look at first | What it shows |
|---|---|
| `overhaul/design-1-strike-looks.jpg` | One nuclear strike in each ready-made look, and what can be switched on |
| `overhaul/design-2-war-symbol-world.jpg`, `-europe`, `-close` | 5,000 strikes in the Symbol look, far to near |
| `overhaul/design-3-war-real-world.jpg`, `-europe`, `-close` | The same war in the Realistic look, while it happens |
| `overhaul/design-4-after.jpg`, `design-4-after-smoke.jpg` | A week after: the ground alone; and with smoke switched on |
| `overhaul/design-5-no-repeat-strikes.jpg`, `design-7-no-repeat-droughts.jpg` | Many of one kind, no two alike |
| `overhaul/design-6-drought-coast.jpg` | A drought that grows in patches and keeps to the land |
| `overhaul/design-8-kinds.jpg` | Every other kind in Symbol and Realistic |
| `overhaul/design-9-editing.jpg` | The one place where a look is changed |
| `overhaul/today-1` to `today-8` | The app today: every kind (1, 2), the radiation smoke (3), the sea (4), spreading (5), side by side (6), 1,000 and 5,000 strikes (7, four sheets), the editing (8) |

## 1. Today, as seen in the app

Checked by placing and photographing; software drawing, so times are slower than on the user's computer.

- **Every kind once** (`today-1-each-kind.jpg`, `today-2-strike-stages.jpg`). A strike is true to size, so beyond a
  close-up its flash, fireball and cloud are a dot; what a viewer does see, a day later, is an orange blob with a
  yellow-green smear downwind. Nothing says "a nuclear bomb fell here". An earthquake is a rainbow blob, a wildfire a
  fat orange shape that leaves a flat brown stamp with a hard edge, a flood an electric blue shape, a drought a flat
  orange tint.
- **The radiation smoke** (`today-3-radiation-smoke.jpg`): the yellow-green fallout and the grey smoke are on for every
  new strike. With a thousand strikes they join into one yellow-green band over the continent.
- **Drought and the sea** (`today-4-drought-coast.jpg`). A drought placed today with its usual settings **is kept to
  the land**, at 500, 2,000 and 5,000 km, in the terrain view, the map view and on the globe: a spill could not be made
  with it. **A drought kept from before the "land only" word existed (D362) does lie over the sea**, grey-brown on the
  water: that is the fault the user sees, on maps made earlier. Also on the water today, for new ones: a strike's
  ruins on a coast town, an impact's blast, a nuclear accident's contamination (the cause: §5).
- **Spreading** (`today-5-spreading.jpg`, strips of frames): a drought, a fire, a flood grow as a balloon blown up from
  the middle, the same tint everywhere, with one soft edge; they leave by fading as a whole.
- **Several of one kind** (`today-6-side-by-side.jpg`): droughts and wildfires do get shapes of their own, but one colour and one
  texture; six strikes are six of the same orange dot with the same smear at the same angle; earthquakes, eruptions and
  accidents are six copies.
- **A thousand and five thousand strikes** (`today-7-*.jpg`): while it happens almost nothing is seen far out (white specks
  the size of a screen point); a day after, one continuous yellow-green band over each continent, orange dots inside
  it, the same in the terrain view, the map view and on the globe. It says "a stain", not "a war". Close in, a thousand
  alike blobs under a haze. Placing is quick (1,000 by the brush 8 ms; one by one 3 seconds).
- **Editing** (`today-8-editing.jpg`): a strike is chosen with one click; its panel then has 33 controls in four groups,
  taller than the screen. The only choice of look is one small list, "realistic / map rings". To be rid of the fallout
  and smoke: two ticks among ten, **for each strike by itself**. There is no "all of this kind", colours cannot be
  changed at all, the tool offers no look before placing, the Looks page shows nothing for a disaster, and a thousand
  drawn with the brush cannot be chosen: only undone, deleted or hidden as a whole.

## 2. What the user will see

**Every disaster has a few ready-made looks, shown as small pictures of that very thing. One click changes it, and the
map shows it at once.**

```
 Nuclear strike · 1 Mt · one of 27 on this map                     (the top of its panel; `design-9-editing.jpg`)
 Change [ This one ] [ All 27 strikes ] [ Chosen ]
 Look   [ Symbol ]  [ Realistic ]  [ Rings ]  [ My look ]          <- small pictures of this very thing; pointing
        Save as a look…                                               at one shows it on the map, a click keeps it
 Sign ▪ ▪ ▪   Size ──●──   Colour ▪   Stays: for good ▾            <- the few settings of the look in use
 Also   ( ) Smoke   ( ) Fallout   ( ) Danger zone   ( ) Name       <- all off unless chosen
 More ▸                                                            <- the long lists of today, closed
```

Two clicks change one (press it, press a picture); three change every strike on the map. Today: two ticks a strike.

- **Symbol** (what a new one gets): a plain sign that tells any viewer what happened here, in one colour, with its size
  in words if there is room (`1 Mt`). Where the thing covers land (a drought, a flood, a fire) a thin outline of it too.
- **Realistic**: the thing from straight above. What happens in seconds (flash, fireball, shock wave, cloud) **plays on
  the screen's clock**, as long as a viewer needs to see it, whatever the dates say; what stays (burnt ground, fires,
  a crater) stays by the dates.
- **Rings** (strikes, impacts, earthquakes, eruptions): the map of what it did, as plain named rings.
- **Also**: smoke, fallout, the danger zone, the name. Off unless chosen, in every look. Today's yellow-green smear is
  in no ready-made look; fallout, when chosen, is a thin streak on the ground downwind (`design-1`, bottom).
- The same row is in the disaster tool **before** placing ("places as: Symbol"), and on the Looks page when a disaster
  is pressed there (§7).
- **Many at once are one thing.** A thousand strikes drawn with the brush are "an attack of 1,000": pressed as one,
  given a look as one. Any single one can be taken out and changed alone.
- **Far out, many gather into one picture** instead of piling up (§4): points of light for a war while it happens,
  one burnt ground afterwards, signs only where there is room for them.

## 3. The rules

1. **A look is a ready-made whole.** The user picks a picture; the settings below it are few (colour, size, what stays)
   and all have a usual value. The long lists of today (ten parts of a strike, each with a tick) stay, closed, under
   "More settings": nothing is removed.
2. **Symbol is the usual look of every kind.** It is the one that always reads: at any distance, on any ground, in
   any number, on a printed map. Realistic is one click away. (The user's choice, 22 December.)
3. **Smoke and fallout are never on by themselves.**
4. **True size, but never unseen.** A thing keeps its true size on the map. When that is under a few screen points, the
   Symbol stays a sign of fixed size and the Realistic look a point of light or a dark dot: far out a strike is still
   seen. "Size on the map: true" switches that off for who wants it.
5. **No two alike.** Each thing draws its shape, turn, tone, stretch and pace by lot **from its own number**, kept with
   it: the same on every screen, in every frame of a film, after every reopening (§4).
6. **What lies on the ground keeps to the land; what is in the air crosses the coast; waves keep to the sea** (§5).
7. **Seconds are the screen's, days are history's.** A flash lasts half a second of film wherever the film's dates run;
   a drought lasts its three years of history. In a film a frame is the same whenever it is made.
8. **Nothing kept changes by itself** (§6).
9. The plain, neutral, working look of the app (D662): signs are simple pictograms in a disc, no cartoon, no mood.

## 4. The looks of each kind

`design-1-strike-looks.jpg` (the strike), `design-8-kinds.jpg` (the others). Usual look: **Symbol**, for all.

| Kind | Symbol | Realistic (from above) | Rings | Also (off unless chosen) |
|---|---|---|---|---|
| Nuclear strike | trefoil in a disc, a soft glow, yield in words | flash ½ s, fireball 3 s, shock ring once, cloud top from above rising and thinning, then burnt ground with fires that die down over days | heavy damage, houses fall, burns, light damage; named | smoke (thin, grey, drifting), fallout (streak on the ground downwind), danger zone, name |
| Missiles | a line that draws itself, an arrowhead, a small ring where it lands | a bright head with a fading trail | – | what it carries (then the strike's look where it lands) |
| Impact | a falling body in a disc | flash, a dark crater, rays of thrown ground, a ring once | crater, blast, burns | dust veil, wave at sea |
| Earthquake | wave lines in a disc, magnitude | the fault as a cracked line, shaking rings going out once, damaged ground faintly darker | strength of shaking in bands (today's map, with plain colours) | aftershocks as dots, wave at sea |
| Eruption | a cone in a disc | glow at the vent, lava tongues, an ash cloud from above drifting with the wind, grey ash on the land | danger zones | ash fall area, lava reach |
| Flood | water lines in a disc, a thin outline of the water | the low ground under water, in the map's own water colour, a shade muddier | – | depth in words |
| Wildfire | a flame in a disc, a thin outline of the burnt land | a thin bright front that moves, dark burnt land behind it, embers | – | smoke |
| Drought | a dry sun in a disc, a thin outline with faint hatching | the land itself turned dry (the ground's own colours shifted to straw and dust), stronger at its heart | – | strength in words |
| Nuclear accident | a warning triangle in a disc | a small dark site, ground contamination in streaks downwind | zones kept out of | name, plume |
| A condition from the Conditions tool | a thin outline and its name | its field, as today, kept to its ground | – | – |

What each look is made of in the build: §8.

**Many at once** (the top priority; `design-2` to `design-5`):

| Distance | Symbol | Realistic |
|---|---|---|
| Near (a sign has room) | every sign, with its yield | every strike plays whole; no two clouds alike |
| Middle (signs would touch) | signs for the largest, small dots for the rest; no words | flashes and fireballs as glows that add where they meet; burnt ground as dark dots that never get darker than one |
| Far (a continent, the world) | points of light, each smaller and fainter the more crowd around it, so a thousand read as a glittering belt and not as a white bar | the same points of light while it happens; afterwards **one** picture of burnt ground for all, and, if chosen, **one** streaked pall of smoke |

- Seen in the designs and judged: the first drafts did pile up (white sausages far out, a black pox of burns, a flat
  grey band of smoke). They were changed to the rules above, and the pictures show the changed ones.
- **Not repetitive**: eight cloud shapes, each turned, stretched and toned by lot, at a pace by lot of a fifth either
  way; signs do not differ (a sign is a sign), their glow flickers at its own moment. Droughts, fires and floods get
  their outline from their own number and from the land under them.
- **The mark for speed** (the user's computer, 1,916 × 1,118): with 1,000 on the map the disasters add **under 4 ms** a
  frame, with 5,000 **under 8 ms**, moving the map and playing; in the test browser's software drawing under 60 and
  120 ms. Today, in the test browser (a frame of the empty
  map: 33 ms): 1,000 strikes add 50 ms close in to 220 ms far out; 5,000 add 70 to 500 ms
  (`overhaul/today-thousands.json`): the map stutters. The designs' own drawing, in a browser's plain canvas: 5,000 Symbol far out in about
  100 ms the first time and 12 ms after; Realistic 150 to 210 ms the first time. A guess from that, not a measure: the
  marks are within reach with stamps on the graphics card.

## 5. Land and sea, and how things spread

| Keeps to the land | Keeps to the sea | Crosses the coast |
|---|---|---|
| drought; wildfire and burnt land; flood; an earthquake's damage; a strike's burnt ground, fires and fallout on the ground; an impact's blast mark; ash and lava on the ground; an accident's contamination; the outline and hatching of a Symbol | waves (tsunami); a wave from an impact at sea | flash, fireball, cloud, shock ring; smoke, ash cloud, plume in the air; shaking rings; Rings looks (their lines; their tint only on land); signs, names, missiles |

- **Why things lie on the sea today** (found in the code): only drought, earthquake, wildfire and bombardment are told
  to keep to the land when placed; every other kind is told "land and sea" (a strike's ruins, an impact's blast, ash, an
  accident's contamination). A drought kept from before D362, and any condition made with the Conditions tool, has no
  such word at all and lies on everything. And where a map has neither an Earth coast nor heights, there is no picture
  of the land to cut by.
- **Design**: the table above becomes each part's own nature, not a setting to remember ("Over: land and sea" stays
  under More settings). The cut follows the coast **as the map draws it** at that size, with a soft edge of a screen
  point, so no tint hangs over the water and no gap shows at the shore (`design-6-drought-coast.jpg`).
- **Spreading.** Today: a balloon from the middle. Designed, by kind:
  - *Drought*: does not travel. It comes on everywhere in its area at once, faint, in patches, and deepens from its
    heart; it leaves the same way backwards, the edges first. Its edge is ragged by lot and by the land (drier on
    plains, held by mountains where heights are known).
  - *Wildfire*: starts at a point; a thin bright front moves out unevenly, faster with the wind and uphill; behind it
    burnt land, which stays and greens again over seasons.
  - *Flood*: rises from the rivers and the lowest ground outward (by heights where known), and drains back the same
    way; never a disc.
  - *Fallout, ash, smoke*: lengthen downwind as a streak that wavers, thin out, and fade from the far end.
  - *Shock and shaking*: a ring going out once, on the screen's clock.
  - All of them reach their size by an "arrival time" kept in one small picture a thing, made once from its number:
    the same in every frame.

## 6. Maps kept before

- A disaster kept before has no look named. **It is drawn exactly as today**, by today's drawing, which stays whole
  ("As before" is a fourth picture in its row). A pinned test proves it: a kept strike, drought and brushed thousand
  give the same picture before and after every step.
- New disasters get the look named when placed (Symbol), so only new ones differ.
- **One click for a kept one**: its row shows "This map's disasters have the earlier look" with one button, *Give them
  the new look* (this one, or all on the map); one undo takes it back.
- Flat maps and city maps have disasters of their own (another area's): not touched.

## 7. The neighbour: the Looks page

Looks' plan (its step 3, not started; steps 1b and 2 come first) holds "the nuclear detonation: Animation, Symbol,
Rings", with a `StrikeLook` and the strike's drawing in files of its own. That is the same work as this plan's step 1.

**Recommended split** (for the user to say yes to; none of their files is changed here):

- **This area builds what a disaster's looks are and how they are drawn**, for every kind, in files of its own
  (`src/domain/disaster-looks.ts`, `src/render-engine/disaster-draw.ts`, `src/ui/components/DisasterLooks.tsx`), and
  the row of pictures that picks them. The row works in the disaster's panel and tool without the Looks page.
- **The Looks page shows that same row** when a disaster is pressed there, through one small seam: `lookKindOf` says
  `'disaster'`, and its panel puts our `DisasterLooks` in. That, and no drawing, is what its step 3 still holds: an
  hour's work, done by the Looks area when it gets there.
- "For all of this kind" uses their `editLook` where it serves; "My looks" are kept by their `looks-store.ts` once it
  exists (their step 4), until then in a row of our own, moved over then.
- The film's clock (`screenSecondsSince`, in the presentation's files) is used as it is.
- Their plan's richer Symbol settings (how it comes, shake, waves going out) are not lost: they are the "More settings"
  of our Symbol, built in our step 6 if the user still wants them.

## 8. The steps

Each step is one sub-session, ends in something seen, and is committed with its entry (D13001 on). Every step keeps:
kept maps the same (the pinned test), type check, `npm test`, build, a look in the test browser at the user's size.

| Step | What is built | What the user sees | Pass marks | Files (ours) | Shared files touched |
|---|---|---|---|---|---|
| 1 | The strike's looks: Symbol, Realistic (on the screen's clock), Rings; smoke and fallout off; the row of pictures in the panel and the tool; "this one / all on the map"; the earlier look kept for kept ones, with the one button | Place a bomb: a clear sign. Click Realistic: it plays from above. No yellow-green smear | a new strike has no smoke or fallout; the look changes in one click and one undo; a kept strike's picture is the same; a film frame is the same made twice | new `disaster-looks.ts`, `disaster-draw.ts`, `DisasterLooks.tsx`; `disasters.ts`, `disaster-things.ts`, `Disasters.tsx`; tests | `map-renderer.ts` (one call where conditions are drawn), `commands.ts` (one command) |
| 2 | Many at once: a brushed set is one thing with a look; stamps on the graphics card; detail by distance; glow that adds; one burnt ground and one pall far out; each by its own lot; "all of this attack / the chosen" | A nuclear war of thousands that reads far and near, in both looks, and moves smoothly | 1,000 under 4 ms and 5,000 under 8 ms a frame on the user's computer (60 and 120 ms in the test browser); far, middle and near photographs as the designs; no two neighbours alike; a kept brushed set the same | `disaster-draw.ts`, new `disaster-stamps.ts`; `scatter.ts`, `fields-gl.ts` | `map-renderer.ts`, `globe-map.ts` (so the globe shows them) |
| 3 | The Symbol look of every other kind (sign, outline kept to land, words), as each kind's usual for new ones | Every disaster says plainly what it is | each kind: sign seen at world size; outline never on the sea; kept ones the same | `disaster-looks.ts`, `disaster-draw.ts`, `disasters.ts` | – |
| 4 | Land and sea as each part's nature; the cut along the map's own coast; spreading by arrival time, the drought first, then fire, flood, fallout | A huge drought that stops at the coast, comes in patches and leaves the same way; a fire with a front | no tint on the sea at 500, 2,000, 5,000 km in three views; strips of frames as the design; kept ones the same | `fields-gl.ts`, `fields.ts`, `disaster-draw.ts` | `map-renderer.ts` (`fieldLand`: land for maps without an Earth coast) |
| 5 | The Realistic look of every other kind | Each from above: cracked fault, ash cloud, water on low ground, burnt land | photographs beside the designs; many of one kind not alike; the speed marks hold with 1,000 of any kind | `disaster-draw.ts`, `disaster-stamps.ts` | – |
| 6 | Missiles' looks; the Conditions tool's things given the row; "My looks"; the seam on the Looks page (with that area); the globe's other looks; films and exports; a test through all of it | The same row everywhere; own looks kept; a film of a war exports as seen | a look saved and given to another map; an exported frame equals the screen; the long test passes | `DisasterLooks.tsx`, `Fields.tsx`, new `e2e/disaster-looks.e2e.ts` | Looks' `looks-parts.ts`, `LookPanel.tsx` (theirs to change), `export-driver.ts` if a frame differs |

Most visible first: after step 1 the user's own example works; after step 2 the top priority does.

## 9. Notes for building

- **Where a look lives**: in the thing's `disaster` tag (`DisasterTag.look`, today `DisasterLook`): add
  `appearance?: 'symbol' | 'realistic' | 'rings' | <a saved look's id>` and `extras?: { smoke, fallout, zone, name }`.
  Absent = as before (today's drawing, untouched). `cmd.updateDisaster` already rewrites a thing's parts in one step.
- **Drawing**: today each part of a disaster is a field source summed into a layer's picture and coloured by a ramp
  (`fields-gl.ts`). That suits what lies on the ground (burnt land, drought, fallout) and stays for it. Signs,
  flashes, fireballs, clouds and rings are **stamps**: one small picture each, drawn by the thousand in one call
  (`drawArraysInstanced`, already used there), with place, size, number (the lot) and moment for each. Glows add;
  ground marks take the darkest, never the sum. Pictures of clouds and signs are made once into one sheet.
- **Detail by distance** is decided per stamp from its size on screen and from the count in its screen cell (a coarse
  grid counted once a frame, or once per change of view).
- **The lot**: `hash(seed, n)` as `scatterItems` has it; nothing drawn may use the frame's number or the clock for
  shape. Pace by lot is a factor on the screen's seconds.
- **The screen's clock**: in films `screenSecondsSince`; on the working map from when the date passes the moment going
  forward, and a "play" control in the row replays it. Standing still shows what stays.
- **Brushed sets as one thing**: `addDisasterScatter` makes three conditions for the whole set today; give the set a
  `disaster` tag of its own (kind, count, look), so `disasterAt` finds it and the row shows. Taking one out makes a
  single strike at its place and removes it from the set's count by a list of left-out numbers.
- **The globe** lays the map's picture over the sphere and shows conditions only in its "Map" look: the stamps go into
  that picture; for the photo looks they are drawn over the globe from the same list (step 6).
- **Land's picture** (`fieldLand`, at most 4,096 points wide) is coarse for a close coast: cut by the map's own coast
  line where it has one (step 4).
- `src/world-model/view-fields.ts`, named as this area's on its page, is about how maps are seen, not about
  conditions: probably another area's; left alone.

**Known, guessed, costly**

- *Known* (seen or read): everything in §1; that stamps by the thousand are in reach of the drawing already there;
  that a kept thing can be told from a new one by the absent look.
- *Guessed*: the speed marks (from the designs' canvas drawing, not from the app); that the film's clock can drive a
  strike in an export without changes to the export; that one burnt-ground picture far out can be kept fresh cheaply
  while the date runs; how good the Realistic cloud looks when it moves (the designs are stills).
- *Costly*: step 2 (a new way of drawing beside the old) and step 4 (the coast cut and arrival times, in the shader);
  each may need two sub-sessions. The Realistic looks of step 5 need the user's eye most: pictures to the user before
  the step is called done.
- *Not planned*: anything on flat or city maps; new kinds of disaster (the user invents; D387).

**For the user to decide**

1. The usual look of a new disaster: **decided, 22 December: "Symbol as usual look"**, for every kind.
2. The split with the Looks page (§7): taken as recommended (the user's go of 22 December; `docs/streams/disasters.md`).
3. A strike on a coast town: its burnt ground kept to the land, taken as recommended likewise.

## 10. Progress

| Step | Done | Entry |
|---|---|---|
| Plan and design | 22 December 2026 | D13000 |
| 1 | 22 December 2026 | D13001 |
| 2 | 22 December 2026 | D13002 |
| 3 | 22 December 2026 | D13003 (how a strike plays), D13004 |
| 4 | 22 December 2026 | D13005 |
| 5 | 23 December 2026 (part A, faults mended first: 22 December) | D13006, D13007 |
| 6, first half | 24 December 2026 (what was sent back after step 5 first) | D13008, D13009 |
| 6, second half (the globe, films and exports, the test through everything) | 24 December 2026 | D13010 |
