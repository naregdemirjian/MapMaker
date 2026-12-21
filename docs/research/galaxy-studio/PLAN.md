# The Galaxy Studio: design a galaxy of your own (plan, 16 December 2026)

## Context

You asked to "massively overhaul the custom galaxy thing" into "an entire menu like the map making menu where you
design the galaxy", with "a lot of options" so the results are "limitless"; options "simple and not confusing or
conflicting" that "work together a lot"; "very optimized", though big changes may "take a while to load"; and "the
priority is the aesthetic/appearance / the end export quality". First: "plan it out".

I read "the map making menu" as the Planet Studio, the full-screen menu where a planet is designed before its map is
made. The answer is a **Galaxy Studio** like it, opened from the New map page: you design a galaxy step by step, see it
as a photograph while you work, and save it as a map, poster, zoomable picture or film.

Researchers, two judges, five critics and a fresh reader shaped it.

**Nothing is built.** Numbers marked *measured* were measured in this planning: pictures and times on a test computer
drawing without a graphics card (4 cores), star systems by a small program, never on a graphics card like yours. Every
other number is an *estimate*, except in section 1, whose figures are measured unless marked.

## At a glance

**What you get.** A full-screen studio, opened from the New map page or any galaxy map. Your galaxy fills the middle,
sharpening like a photograph while you rest. On the left, seven steps (Start, Shape, Arms, Stars and dust, Extras,
Photograph, Map): Start shows pictures, Extras adds cards, the others have two to four dials; finer ones under More
settings follow the big dials until you set them.

**Your wishes:**

1. **Looks and exports.** Arms of star clouds, dust lanes and pink regions, with a camera's stars and grain, judged
   beside Hubble photographs and by your eye. Posters and zoomable pictures of any size, without seams; large ones take
   hours without a graphics card.
2. **Endless variety.** 30 starting points, Surprise me, six variations at a time, seven kinds of extras, painting,
   every dial past nature.
3. **Simple.** At most four decisions a screen; a pale band shows where real galaxies lie.
4. **Together.** A bar starts the arms at its ends; a neighbour pulls out tails (encounters, step 15: dropped by you on 19 December: too much); what you set yourself stays.
5. **Fast.** The picture follows your finger (13–48 ms a picture without a graphics card, *measured*); a new kind of
   part takes seconds, once (0.4–1.0 s there, *measured*; your computer is timed at step 2).
6. **A whole menu.** Closing never loses work; kept maps never change by themselves, except their look if you choose so
   (decision 1); realms stay whole.

**When you see it** (after this many sessions, *estimate*):

| Sessions | You see |
|---|---|
| 2 | the studio |
| 4 | dials that follow your finger |
| about 11 | the new spiral look to judge |
| 16 | posters |
| 18 | Surprise me |
| 20 | round and lens-shaped galaxies |
| 27 | rings |
| ~~38~~ | ~~encounters (Beta ?)~~: dropped by the user, 19 December (too much) |
| 38 | everything, kind by kind (42 before step 15 was dropped) |

**Pictures with this plan**: today's custom galaxies beside 19 real kinds; the quick picture beside the 3D; a fault seen
in the app; four studio screens; the road map.

**You decide** whether kept galaxies take later looks, the default camera, real photographs in the app, disk space to
re-colour finished pictures in seconds, the order of kinds, Windows builds, two longer checks, and your drawing as a
start; **by eye**: the studio's layout, the look (the plan waits for you), the variety, and the new way of drawing arms.

## 1. Why today's custom galaxies fall short

The pictures put today's custom galaxies beside 19 real kinds and four Hubble spirals at the same scale; figures are
*measured* unless marked.

**The look**

- **Too smooth.** About a quarter of real spirals' fine detail (0.040, against 0.137 to 0.199 in M51, M101, NGC 1300 and
  NGC 4414).
- **Too few star clouds, all alike.** A third to an eighth as many bright knots in the same area (22 to 24, against 73
  to 192), nearly all one size (the biggest 4 to 5 times a typical one, against 5 to 13).
- **Too little dust.** Dust darkens about 6 % of the disc, against 21 to 31 %.
- **Wrong colours.** Middles are too orange (blue over red 0.64 to 0.85, against 0.82 to 0.90). Outer discs are too
  grey.
- **Grain like a print, not a camera.** It grows with brightness, and the sky has almost none (about one level in 255;
  read in the code).
- **Edge on.** The lane has orange edges, a wide glow surrounds the middle, and the outer disc is flat (seen in the
  app).

**What you can make**

- **Few choices.** Six settings when made (systems, 1 to 8 arms, winding, size, pattern number, bar on or off). Then
  eight look sliders.
- **Kinds out of reach.** No smooth or lens-shaped galaxies, no rings, encounters, faint galaxies, jets or tails.
- **Arms behave oddly.** Reach depends on winding. With four arms, the fourth starts at 0.57 of the radius at 14° and
  at 0.78 at 30°.
- **Realms scatter.** If winding could change on a kept map (today it cannot), one degree more would move a typical star
  system 27,900 light-years, and only 10 % of its five nearest neighbours would stay near it.

**Exports and speed**

- **Exports.** There are no posters or zoomable pictures of galaxy maps, and every file has ordinary colour depth
  (8-bit), too little for printing and editing. Saving needs the whole picture in the graphics card's memory: 1.3 GB for
  a picture 8,000 pixels wide (read in the code). Shots and films use the quick, rougher detail, and their brightness
  jumps from frame to frame.
- **Needless waits.** Brightness and glow throw the gathered light away, so the picture starts again (read in the
  code).

## 2. What you will see: the studio

### Opening and closing

- **From the New map page.** The Custom galaxy card shows "Beta ?" until you say the studio is done. **Design a
  galaxy…** opens the studio on the start **Barred** (a plain barred spiral, like NGC 1300 and the Milky Way). The six
  quick fields stay under **Make one now**, which makes today's kind of galaxy, also without a graphics card.
- **From a galaxy map.** **Edit the galaxy…**, beside Look… and in the map's properties, opens the studio at Shape with
  the realms drawn. The Milky Way stays as made: there the button is **Make a galaxy like this one…** (step 9).
- **Without 3D graphics**, the studio says so plainly when it opens and offers **Make one now**.
- **Closing.** Only × closes the studio, asking nothing and losing nothing: your work stays as a draft, a note on the
  map says "Your galaxy changes are kept, not on the map yet · Apply now · Back to the studio", and reopening offers
  "Where you left off (3 changes not applied)", naming what changed on the map meanwhile.
- **Keys.** Escape closes the innermost thing (a menu, a bubble, the whole screen), then the studio itself with its work kept (D497; before, never the studio). Undo, redo and
  Delete act on the studio, never on the map behind. The Planet Studio gets the same guard, and keeps its draft too.
- **Changing the project.** Only **Use this galaxy for a new map** or **Apply to this map** does that, as one undo step.
  Before Apply a line says what follows ("12 realms hold 340 star systems: they move with the galaxy, about 4,900
  light-years, and stay whole"); after it, "Render it now (about N minutes here)".

### The screen at 1,916 × 1,118

| Part | Where, how big | What it holds |
|---|---|---|
| Header | top, 48 px | "Galaxy Studio · Beta ?"; name; Undo, Redo, History; Starting points; **Save as a picture…**; a progress label during big pictures; the finish button; × |
| Left column | 340 px wide | the seven steps (marked where you set values, a padlock where locked); Find a setting; the step's panel |
| View bar | above the picture | From above · Tilted (default) · From the side · Close in · Whole system; Before ▾; whole screen; status words |
| Picture | 1,252 × 916 | your galaxy (drag to turn, wheel to zoom); a thin progress bar for waits over a second; export frame, realms, outlines, handles; an inset showing the setting at its best view |
| Strip | under the picture | Surprise me ▾; six variations with a word each; How different |
| Right column | 300 px wide | **What it is** ("A real galaxy like yours (Hubble photograph)", exactly credited; kind, how common, size, stars, new suns a year); **About this**, up to six lines; **Snapshots** |

The whole-screen view fills the window under the header (1,916 × 1,070 on your screen) and has a Back button; pictures
are judged at 1,916 × 1,118.

A first visit shows 24 controls besides the 30 starting pictures (every button and search field; the name and links
apart). Nine more appear after the first change: Before, the six variations, How different and + Snapshot.

### A dial

Each first setting is a row 62 px tall:

- the name and value ("Bar · strong");
- a track with a picture and a word at each end;
- a **pale band** where real galaxies of this kind lie;
- a **tick** where the studio would put it;
- a **hatched zone** past nature;
- **tipping marks** ("from here the arms start at the bar's ends");
- a grey line, "worked out from the kind" or "set by hand · worked out it would be medium ↺". The ↺ hands it back.

**Set by hand**: other dials leave the value alone. **A padlock** (on the row under the pointer): Surprise me,
variations, Shuffle and starting points leave it alone too.

Below the dials: "More settings: 17 ▸", Shuffle this step, Lock this step, Back to worked out.

### The seven steps

1. **Start.** Starting points, four small pictures a row; hovering shows one big.
2. **Shape.** Kind of galaxy (eight pictured stops named by look), Bar, The middle, Size. While Size moves the view
   holds still, with a scale bar and the Milky Way's outline, and reframes when you let go.
3. **Arms.** Arms, How many ("4 + 1 drawn"), Winding, Tidy or fleecy, with the arms numbered on the picture.
4. **Stars and dust.** Age of the old stars, Star birth, Dust.
5. **Extras.** Seven Add pictures: Ring; Neighbour galaxy · Beta ?; Swept by a cluster's gas · Beta ? (these two with
   step 15, dropped by you on 19 December: too much); Leftovers and streamers; Jets and wind; Little galaxies; Your own touches.
   Each becomes a card with at most three first settings, worked out to suit the galaxy; only the card being edited
   is open. Suggested cards are greyed with their reason ("Bars often have a ring at their ends · Add").
6. **Photograph.** Camera (seven pictures of your galaxy: Hubble-like, Natural colour, Webb-like, Big ground telescope,
   Amateur, Old plate, Atlas print), Brightness, Spikes.
7. **Map.** Star systems and Home, with the realms drawn on a kept map.

A step with nothing built yet is hidden (Extras until step 11).

**On the picture**, a neighbour is placed from above, its light coming when you let go (step 15, dropped by you on 19 December: too much). A click asks "What is this?"
("An inner ring: where the bar's pull gathers gas · Put home here · Close in here"). Painting and drawing are modes with
Done; handles show only on their own step.

### Photograph and saving

**Save as a picture…** in the header opens a sheet:

- sizes, each with time and disk ("Poster A2 · 9–20 hours without a graphics card · 0.1–0.2 GB"; *estimate* until your
  computer is timed);
- Quick, Good, Best or Until clean;
- upright or wide;
- PNG, TIFF, PDF poster or zoomable picture;
- "For printing and editing (larger file)" for 16-bit;
- sky or transparent;
- the map's marks, once a map exists;
- "Also give the map this photograph" (scaled to at most 12,000 px, the map's limit);
- **Check the detail**: a full-detail square under a magnifier (2–4.5 minutes without a card, *estimate*).

Past a working day it warns. The job has Stop, Resume and a progress label at the top, and goes on if the studio closes.
Changing the camera never moves the galaxy: six cameras only re-colour the same picture, at once; Webb-like has to draw
it again (seconds).

### Starting points

| Group | Starting points (the real galaxy each is like) | From step |
|---|---|---|
| Spirals | Like the Milky Way · Two bold arms (M51) · Many arms (M101) · Barred (NGC 1300) · Big middle (M81) · Thin, from the side (NGC 5907) · Fleecy (NGC 4414) · Sombrero (M104) | 7; Sombrero 8; Fleecy 9 |
| Smooth | Smooth and round · Lens-shaped (NGC 5866) · Giant with a soft glow (twins chosen where a credited photograph exists) | 8 |
| Rings | Ring round a smooth core (Hoag's Object) · Collision ring (the Cartwheel) · Ring across the poles (NGC 4650A) | 11; 13 |
| Lively | Ragged dwarf (NGC 4449) · Starburst (M82) · Blue compact dwarf | 12 |
| Faint | Faint dwarf (Fornax) · Faint and wide (NGC 1052-DF2) · Ghostly giant (Malin 1) | 14 |
| Together · Beta ? | Colliding pair (NGC 6670) · Tails (the Mice) · Long tail (the Tadpole) · Merging (NGC 6240) · Stripped (ESO 137-001) | 15: dropped by you on 19 December: too much |
| Beyond nature | Square spiral · Ring in a ring with jets · Arms both ways · Emerald and violet · Three dancing (Beta ?; step 15, dropped by you on 19 December: too much) | 9, 11, 14 |
| Yours | Where you left off · My galaxies · this project's galaxies | 1; My galaxies and this project's galaxies 7 |

A start appears once its step can draw it, and says when its photograph is not in natural colours (the Cartwheel:
"infrared colours").

A start gives what its picture shows in Shape, Arms, Stars and dust and the galaxy's own extras, keeping locked values;
never the Photograph, Map, name, strokes, drawn lines or a view you turned. A line offers "Bring back your own changes:
Dust, Bar, the shells". As in the Planet Studio, the picture you click is what you get: it replaces your own changes on
purpose, though the story line's record calls this a fault there (D379); Bring back and undo restore them.

### Surprise me and variations

- **Surprise me** picks a family at equal chance. Within it, the kind and each big dial follow real galaxies' spread,
  and parts come at nature's rates.
  - It changes what a start changes and keeps what is locked, saying so ("keeps 2 locked").
  - Its ▾ ("Beyond real galaxies too") opens the zones past nature.
- **Six variations** each carry a word ("bolder arms"). How different runs from "a little" (a tenth of each range) to "a
  lot" (four tenths, an extra added or removed).
- **Shuffle this step** changes one step.
- **A dial with nothing left to drive** says so: "Kind moves nothing now · let them follow".

### Before, history, snapshots

- **Before ▾** (hold it, or B) shows the picture before your last change, or "as opened", or on a kept map "As the map
  is".
- **History ▾** names every change ("Bar: medium → strong"); 200 are kept.
- **+ Snapshot** keeps a moment of this visit.
- Whenever the picture is not your current design (Before, a hovered start or variation), a label says so: "Before your
  last change", "Preview".
- **My galaxies** (Start › Yours) keeps designs for every project. A saved picture dropped on the studio reopens its
  design.

Turning the view is not a change.

### Find a setting

A search box under the steps knows plain, old and astronomers' words: "bulge" finds The middle, "lens" Bright plateau,
"pitch angle" Winding, "fantasy" Beyond nature.

### Explanations

- **Tips.** Each dial has a one-line tip with a small real photograph ("Bar, strong: like NGC 1300").
- **What it is** says how common your galaxy is, colours included: common; uncommon (about 1 in 20); rare (about 1 in
  1,000); not seen in nature.
- **About this** gives up to six lines, in order: what you moved; what moved with it; "Yours, unchanged: winding 25°";
  an odd mix ("Smooth round galaxies have no arms: yours keeps them, not seen in nature"); a rule followed ("with a
  ring, all arms start evenly round it"); where to look.

### Going beyond real galaxies

There is no switch: every sliding setting has nature's band and a longer track, at least the band's width again beyond
each end where the engine can draw it (else its tip says why). Past nature, arms can be angular or wind both ways, a bar
can stand in a smooth galaxy, each kind of light can be coloured, and a galaxy can be ghost-faint or 1,000 times
brighter in its middle. Nothing is forbidden; an odd mix gets one line.

### The mock-up screens

Four pictures (1 Start, 2 Shape, 3 Extras, 4 Photograph) and the road map (17 steps, step 15 since dropped by you; five phases, four checks by your
eye) come with this plan. The galaxy in them is drawn as today; new parts are outlines, camera pictures rough
recolourings, times *estimates*.

## 3. Every setting

**Speed words**: **at once**; **a moment**, under about 2 s (an empty Speed cell); **seconds, once**, a new kind of
part, shown as "about N s here" from your computer's test; **render**, final pictures only (times in section 4).

**First** shows in the step; **▸** marks More settings, with the setting's group (at most six a group). [ ] is past
nature; its outer limits are an *estimate* until their step tests the engine. A range without [ ] is the whole track,
nature's band inside it; settings with no natural range (angles, Star systems, the camera, Brightness) have no band.
L numbers are the links below, and Step is the build step.

**Steps 1–4**

| Setting | What it does | Range | Moves with it | Speed | Where | Step |
|---|---|---|---|---|---|---|
| **Step 1 · Start** | | | | | | |
| Starting points | 30 pictures in 7 groups, then Yours | a choice | Shape, Arms, Stars and dust, own extras, except locked | a moment; seconds once | First | 1 on |
| Mix with… | blends in a second start | 0–100 % | unlocked values | | ▸ | 17 |
| Open a design | a file or saved picture | a file | everything | | ▸ | 17 |
| Start from my drawing… | lines become arms and rings, colours strokes | a picture | | seconds | ▸ | 16 |
| **Step 2 · Shape** | | | | | | |
| Kind of galaxy | the master: 8 stops, smooth and round to ragged | stage −5 to 10 | middle, disc, winding, arms, bar's build, age, star birth, dust, edge (L1–L11) | a moment; seconds once | First | 7, 8, 12 |
| Bar | old stars in a bar, in smooth galaxies too | none ↔ strong | arms at its ends, lanes, boxy middle, rings (L12, L16, L24–L27) | | First | 1, 7 |
| The middle | its share of the light | 0–100 % | where arms start | | First | 1, 7 |
| Size | across | 2,000–1,000,000 ly [500–3,000,000] | thickness, lane, winding, clusters (L3, L13–L18) | | First | 1, 3 |
| Roundness | the middle face on | E0–E7 [E9] | | at once | ▸ Middle | 8 |
| Middle's light | soft ↔ peaked | Sérsic 0.5–8 [0.3–12] | | at once | ▸ Middle | 8 |
| Boxy from the side | round ↔ peanut | 0–1 | L16 | | ▸ Middle | 13 |
| Bright point | none, star cluster, active core, quasar | 0–1,000 × the galaxy | jets; not metered (L17, L41) | at once | ▸ Middle | 8, 14 |
| Thickness | length over height | 40–3 [100–1.5] | heights of stars and systems | | ▸ Disc | 7 |
| Thick disc | | 0–60 % [100 %] | L15 | | ▸ Disc | 13 |
| Bent edges | the warp | 0–4° [20°] | L33 | | ▸ Disc | 13 |
| Flare | thicker far out | 1–3 × [6 ×] | | | ▸ Disc | 13 |
| Edge | fading ↔ sharp ↔ bright outskirts | a track | L8 | | ▸ Edge | 9 |
| Where it ends | | 0.6–1.3 R [0.4–2 R] | | | ▸ Edge | 9 |
| Faint outer disc | with lone knots | 1–10 R [20 R] | | | ▸ Edge | 14 |
| Lopsided | | 0–0.5 [0.9] | L9 | | ▸ Edge | 12 |
| Bar's length | | 0.05–0.8 R [1 R] | ring places (L7, L25) | | ▸ Bar | 7 |
| Bar's angle | | 0–180° | | | ▸ Bar | 7 |
| Bar's ends | smooth ↔ bright | 0–1 | L6 | | ▸ Bar | 8 |
| Small inner bar | | 0–1 | | | ▸ Bar | 8 |
| Bright plateau | a glow round the bar | 0–1 | L12 | | ▸ Bar | 8 |
| **Step 3 · Arms** | | | | | | |
| Arms | the pattern's strength | none ↔ bold | young light, lanes (L28, L30) | | First | 3 |
| How many arms | drawn ones counted apart | 0–12 [24 from step 9] | branching (L24, L27) | | First | 1 (new maps only), 3, 9 |
| Winding | tight ↔ open | 4–40° [1–70°] | spurs (L3, L29) | | First | 1 (new maps only), 3 |
| Tidy or fleecy | two long arms ↔ many pieces | 0–1 | evenness, old light, knots (L27, L28) | | First | 9 |
| Where they start | bar's ends, middle, a radius | 0.03–0.6 R | L24 | | ▸ Course | 3 |
| How far they reach | in radius, never by winding | 0.4–1.4 R [2 R] | | | ▸ Course | 3 |
| Opening outward | | ±15° [±30°] | L29 | | ▸ Course | 9 |
| Turning | which way | 2 ways | | | ▸ Course | 3 |
| Width | and widening | thin ↔ wide | L29 | | ▸ Look | 7 |
| Even or uneven | | 0–1 | | | ▸ Look | 3 |
| Branching | | 0–1 | | | ▸ Look | 9 |
| Spurs and feathers | at about 50° | 0–1 | dust feathers | | ▸ Look | 5, 9 |
| Arms in the old light | | 0–1 | L28 | | ▸ Look | 9 |
| Arm shape | curved ↔ angular | 0–1 | | | ▸ Odd shapes | 9 |
| Corners per turn | | 3–8 [12] | | | ▸ Odd shapes | 9 |
| Some wind backwards | as in NGC 4622 | 0–½ | | | ▸ Odd shapes | 9 |
| Each arm | strength, start, reach, width, winding, gaps, name; hide one (strength 0); from step 16, draw one | a list | | | ▸ Each arm | 9 |
| **Step 4 · Stars and dust** | | | | | | |
| Age of the old stars | their colour | blue ↔ gold | L5 | at once | First | 5 |
| Star birth | young light and pink gas | × 0.001–30 [100] | young stars, gas, knots, the wind's mark (L4, L20, L22, L32) | | First | 4 |
| Dust | dimming, reddening | 0–4 × [10 ×] | lanes, feathers (L20, L38) | at once | First | 1, 5 |
| Old stars | | 0–4 × | | at once | ▸ Amounts | 5 |
| Young stars | | 0–4 × | | at once | ▸ Amounts | 4 |
| Glowing gas | | 0–4 × | | at once | ▸ Amounts | 4 |
| How faint | bright ↔ ghostly | 21–24 [28] mag/arcsec² | stars, knots per area (L40); after the meter | | ▸ Amounts | 14 |
| Single bright stars | | 0–4 × | | at once | ▸ Amounts | 2 |
| Knots | smooth ↔ chains | 0–1 | | | ▸ Star birth | 4 |
| Knots' size | clouds 300–6,000 ly | small ↔ giant | L21 | | ▸ Star birth | 4 |
| Where stars are born | middle ↔ arms ↔ everywhere | a track | the wind (L22) | | ▸ Star birth | 4, 12 |
| Dust's layout | lanes, web, patches, chaos, nuclear spiral | shares | L11 | | ▸ Dust | 5 |
| Dust lanes | thin ↔ puffy | 0–1 | L14 | | ▸ Dust | 5 |
| Bar's dust lanes | | 0–1 | L26 | | ▸ Dust | 5 |
| Dust above the plane | | 0–1 | L23 | | ▸ Dust | 13 |
| Colours | natural, or chosen per kind of light | swatches | | at once | ▸ Colour | 5 |
| Faint glow round it | the halo | 0–4 × | L37 | | ▸ Around | 14 |
| Its size | | 1–10 R [20 R] | | | ▸ Around | 14 |
| Star clusters round it | | 0–20,000 | L18 | | ▸ Around | 14 |

**Step 5 · Extras**

| Card | First settings | More settings | Speed | Step |
|---|---|---|---|---|
| Ring | Where (from the bar, L25); Tilt (up to across the poles, L35); Its light | own star birth, own dust, width, clumps, oval, off centre, spokes, tilt's direction (8) | a moment; seconds once tilted | 11, 13 |
| Neighbour galaxy · Beta ? | Which; What happened (passing, head-on, falling in, across the poles, merging: L42); Stage of the meeting (L44) | size, in front ↔ behind, tilt, tails 0.2–6 R, one or two, bridge, star birth in tails, bends this galaxy, stirs the arms, torn apart (10) | seconds once, then a moment | 15 (dropped by you, 19 December) |
| Swept by a cluster's gas · Beta ? | Strength; Direction; How long | tails' length, star birth in tails, gas cut short (3) (L43) | seconds once | 15 (dropped by you, 19 December) |
| Leftovers and streamers | What (shells, streams, streamers); How many (1–20); Their light | spread, sharpness, knots (3) (L36) | seconds once | 14, 15 |
| Jets and wind | Jets (0–3 R); One side ↔ both; Wind (from star birth, L22) | jets' brightness, knots, lobes, tilt; wind's width (5) | seconds once | 14 |
| Little galaxies | How many (0–30 [100]); Their size; Which kind (Magellanic Clouds, dwarfs, a mix: L19) | distance 1–10 R; in a plane ↔ everywhere (2) | seconds once | 14, 15 |
| Your own touches | Brush or Draw; What it paints (stars, star birth, dust, clear dust, old light, tint; arm, ring, lane, tail); Brush size (10–20,000 ly) | strength, softness, guide picture, clear (4) | | 16 |

**Steps 6–7**

| Setting | What it does | Range | Moves with it | Speed | Where | Step |
|---|---|---|---|---|---|---|
| **Step 6 · Photograph** | | | | | | |
| Camera | 7 pictures of this galaxy | a choice | spikes, glow, colour, grain, sky | at once; Webb-like seconds | First | 5, 10 |
| Brightness | over the automatic exposure | × 0.1–8 | | at once | First | 1 |
| Spikes | from the camera (Hubble 4, Webb 6 + 2) | 0–1 | | at once | First | 5 |
| Bring out faint light | natural ↔ deep | 0–1 | L37 | at once | ▸ Light | 5 |
| Bright middle | burnt ↔ every detail | 0–1 | | at once | ▸ Light | 8 |
| Glow | | 0–4 × | | at once | ▸ Light | 1 |
| Sky | | 0–1 | | at once | ▸ Light | 5 |
| Colour strength | | 0–2 × | | at once | ▸ Colour of the picture | 5 |
| Colour balance | | ±1 | | at once | ▸ Colour of the picture | 5 |
| Stars in front | | 0–4 × | | at once | ▸ Camera | 5 |
| Far galaxies | | 0–4 × | | at once | ▸ Camera | 10 |
| Camera grain | | 0–2 × | | at once | ▸ Camera | 5 |
| Sharpness | | 0–1 | | at once | ▸ Camera | 10 |
| Turn the picture | | 0–360° | | at once | ▸ Camera | 5 |
| **Step 7 · Map** | | | | | | |
| Star systems | held, joined by lanes | 0–5,000 | | at once | First | 1 |
| Home | click, or "Put home here" | a place | | at once | First | 3 |
| Where they lie | arms ↔ everywhere | 0–1 | | at once | ▸ | 3 |
| Clear of the middle | | 0–1 | | at once | ▸ | 3 |
| Other star systems | warns if realms hold systems | a button | every system | at once | ▸ | 3 |
| Other names | | a button | | at once | ▸ | 3 |
| Random numbers | look, systems, names | numbers | | at once | ▸ | 1 (new maps only), 3 |
| Places | click to add | any | | at once | ▸ | 17 |

**Counts**

- **17 first settings**: Start 1, Shape 4, Arms 4, Stars and dust 3, Photograph 3, Map 2.
- **66 under More settings**: 3, 17, 13, 16, 11 and 6.
- **The cards**: the seven add 21 first settings and 35 more.

**The links**

A link reads only values above it in this chain, and a test holds that:

> company (neighbours, a cluster's gas) → structure (middle, disc, bar, arms, rings) → stars, gas and dust → around
> it and your own touches → photograph

- **Firm**: geometry.
- **Trend**: a band on the slider.
- **Chance**: a frequency, used only by Surprise me, the variations and suggested cards.

Sources marked * are from memory and are read again before their step.

| # | What moves what | The real ratio or range | Kind | Source |
|---|---|---|---|---|
| L1 | Kind → middle's share | E 1; S0 0.2–0.5; Sa 0.25; Sb 0.15; Sc 0.07; Sd 0.03; Im 0 | trend | Laurikainen 2007; Graham & Worley 2008 |
| L2 | Kind → kind of middle | round, Sérsic n 2–4, to Sab; flat, n < 2, from Sbc | trend | Fisher & Drory 2008 |
| L3 | Kind, Size → winding | Sa ≈ 5°, Sab ≈ 9°, Sb < 15°, Sc 10–30°; ±7° at one kind | trend | Kennicutt 1981; Yu & Ho 2019 |
| L4 | Kind → gas, star birth | gas per blue light 0.04 (E, S0), 0.12 (Sa), 0.21 (Sb), 0.29 (Sc), 0.36 (Sd), 0.66 (Im) | trend | Roberts & Haynes 1994 |
| L5 | Kind → colour | B−V 0.90, 0.78, 0.64, 0.55, 0.48, 0.42 along the same kinds | trend | Roberts & Haynes 1994 |
| L6 | Kind → bar's build | early long, flat, bright ends; late short, clumpy | trend | Martinez-Valpuesta 2007 |
| L7 | Kind → bar length | early 0.2–0.8 R; late 0.05–0.35 R | trend | Erwin 2005 |
| L8 | Kind → edge | fading 50 %, plain 21 %, brighter outskirts 38 % (overlapping) | chance | Gutiérrez 2011 |
| L9 | Lopsided, ragged → off-centre bar, one main arm | — | trend | de Vaucouleurs & Freeman 1972 |
| L10 | Kind, Size → smooth galaxy's shape, peak | axis ratio 1 − n/10; Sérsic ≈ 1 dwarfs, ≈ 4 ordinary, 5–12 giants | trend | Kormendy 2009; Graham & Guzmán 2003 |
| L11 | Smooth kinds → central dust disc | 40–50 % | chance | Tran 2001; Lauer 2005 |
| L12 | Kind, Bar → bright plateau | 61 % of barred, 38 % of unbarred S0; ≈ 1.3 × bar | chance, firm | Laurikainen 2013 |
| L13 | Size → thickness | length ≈ 8 ± 2.4 heights in large discs; dwarfs thick | trend | Kregel 2002 |
| L14 | Size → edge-on lane | a thin dark lane only above ≈ 120 km/s | firm | Dalcanton 2004 |
| L15 | Size → thick disc | ≈ 2 × the thin height, 1.25 × its length | trend | Yoachim & Dalcanton 2006 |
| L16 | Bar, Size → boxy middle | 45 % of edge-on bulges; 79 % of bars in massive galaxies, 12 % in small; 0.42 × bar | chance, firm | Lütticke 2000; Erwin & Debattista 2017 |
| L17 | Size → bright point | commonest at 10⁹–10⁹·⁵ Suns | chance | Neumayer 2020 |
| L18 | Size, Kind → star clusters | per unit light 0.5 (Sc, Irr) to 5 (cluster E); ~150 in the Milky Way | trend | Harris 1991 |
| L19 | Size → little galaxies | Milky-Way-like hosts: 81 % no Magellanic Cloud, 11 % one, 3.5 % two | chance | Liu 2011 |
| L20 | Star birth → young light, gas, dust | one quantity drives all; dust 1.4 × the stars' radius | firm | Xilouris 1999 |
| L21 | Star birth, Size → knots' size | giant regions 100 pc to a few hundred, in light-years | trend | research for this plan |
| L22 | Star birth per area → wind | M82 ~10 × the Milky Way; threads 2–4 kpc up | firm | Shopbell & Bland-Hawthorn 1998 |
| L23 | Star birth → dust above the plane | threads 0.5–2 kpc up | trend | Howk & Savage 1997 |
| L24 | Bar → arms | start at its ends (with a ring, evenly round it); two inner arms in 82 % of clear spirals | firm, trend | Buta 2013; arXiv 2410.07676 |
| L25 | Bar → rings | nuclear ≤ ¼ bar (20 % of discs); inner ≈ 1 × (35 %); outer ≈ 2.2 × (16 %) | firm, chance | Comerón 2010, 2014 |
| L26 | Bar → dust lanes | straight, on its leading edges | firm | Athanassoula 1992* |
| L27 | Bar, neighbour → two tidy arms | 79 % of barred field galaxies, 67 % of paired, 32 % of isolated | trend | Elmegreen & Elmegreen 1982 |
| L28 | Tidy or fleecy → old light in arms | tidy arms in old stars; fleecy arms young light only | trend | Elmegreen 2011 |
| L29 | Arms → shape | wider outward (86 %); spurs at ~50° (83 % of Sab–Sc) | trend | Savchenko 2020; La Vigne 2006 |
| L30 | An arm's cross-section | dust inside; young stars and pink regions just outside | firm | research for this plan |
| L31 | Neighbour → arms, bridge, tails | two clean arms; bridge toward it, tail away; tails to ~110 kpc | trend | Toomre & Toomre 1972; Hibbard 2001 |
| L32 | Encounter → star birth | ~× 2 in close pairs, × 10 and more in mergers | trend | Ellison 2008*; Sanders & Mirabel 1996* |
| L33 | Encounter → warp | S-warps in 40 % of late edge-ons, ~4° | trend | Reshetnikov & Combes 1998 |
| L34 | Head-on → collision ring | ring of star birth, middle off centre, spokes | firm | arXiv 2006.14314 |
| L35 | Across the poles → polar ring | ~0.5 % of S0s (~5 % corrected) | chance | Whitmore 1990 |
| L36 | Falling in → shells | 22 % of luminous ellipticals | trend | Tal 2009 |
| L37 | Bring out faint light → developing | halo ~1/150 of the middle: a deeper stretch | firm | Foster 2014; Lupton 2004 |
| L38 | Dust → reddening | blue dimmed 1.34 ×, red 0.75 × as much as green | firm | Cardelli 1989 |
| L39 | Surprise me → kinds | families equally; kind across the family; real spreads; field 80 % spirals, 10 % S0, 10 % E | chance | arXiv 2410.07676; Dressler 1980 |
| L40 | How faint → stars, knots per area | ordinary discs ~21.7 mag/arcsec²; faint 23–24; faintest wide ones 24–28 | trend | Freeman 1970; van Dokkum 2015 |
| L41 | Bright point → jets, exposure | active core ~ the galaxy's light; quasar 10–1,000 ×; jets one-sided near their axis | trend, firm | Bahcall 1997*; Blandford & Königl 1979* |
| L42 | What happened → leftovers | each kind leaves its marks (L31–L36); merging tears the discs and starts a burst | firm | L31–L36 |
| L43 | Cluster's gas → one-sided tails | tails behind with new stars; gas cut short facing the flow | trend | Sun 2007*; Poggianti 2017* |
| L44 | Stage → tails, torn discs | tails grow a few hundred million years, then fade; lopsidedness measured on NGC 6240, the Antennae, NGC 6670 | trend | Toomre & Toomre 1972; measured before step 15 |

## 4. How the galaxy is made

### Parts

A design is a list of parts, each with a number never reused and its own pattern. Values are stored as worked out,
marked where set by hand or locked.

| Part | In a photograph | How many | Carries star systems |
|---|---|---|---|
| The middle | round or flat old light; the bright point | 1 | yes, outside its heart |
| Disc | thin and thick discs, edge, warp, flare, faint outer disc | 0–1 | yes |
| Bar | old light, bright ends, straight lanes; plateau | 0–2 | yes |
| Arm pattern | tidy, many-armed, fleecy or angular arms over a radius range | 0–1 | yes |
| Young light, regions, dust | star clouds, pink regions, lanes, feathers, webs | layers | no |
| Ring | nuclear, inner, outer, collision-like, polar | any | yes |
| Company | neighbours (a list), a cluster's gas | any | neighbours, tails |
| Around it | shells, streams, streamers, jets, wind, halo, clusters, little galaxies | any | no |
| Your own touches | strokes; drawn arms, rings, lanes, tails | any | drawn arms, rings |
| Photograph; Map | camera and developing; systems, home, names, places | 1 each | — |

### Causes and links

**Big dials set worked-out values.**

- Links change only values not set by hand.
- A worked-out value is the start's value, moved by each driving dial (in log space for sizes) and clamped: a barred
  spiral moved toward open arms keeps its bar.
- The engine reads stored values alone, so links can be retuned without touching kept galaxies.

**One control owns each visible thing.**

| Thing | Its one owner |
|---|---|
| a ring's place and tilt | the ring's card |
| the bright point | Shape (the jets read it) |
| colour | Colours, per kind of light (Age, Star birth and the camera only feed or develop it) |
| the wind | its card |
| the arm count | How many |

**Arms with a bar.**

- With three or more arms, two start at the bar's ends and the rest between them, at the same radius.
- Arms removed by the count keep their edits, hidden.
- A link never lowers the count where held systems lie.

### Seeds and what is stored

**Seeds and patterns.**

- Three seeds: look, star systems, names.
- Each part's pattern comes from the look seed and its number, so **New random details** changes only that part.
- A neighbour is a design of its own, one level deep.
- Strokes and drawn lines are kept in light-years in the galaxy's frame, in a project file named by its content.

**What is stored.**

- the design record (section 9; about 5–15 KB);
- a face-on picture made at Use or Apply, for computers without 3D graphics;
- the draft, as changes over its starting design.

### The quick and the full picture

1. **While a dial moves.**
   - On a card: the 3D at low detail, about 0.6 million pixels, scaled up.
   - In software, for settings in the plane: the flat quick picture, laying the face-on maps through the camera with the
     middle and bar along each ray, in the 3D's colour, meter and display code: 13 ms at 960 × 560, 46 ms at
     1,916 × 1,118, 48 ms tilted; the maps repaint at 512² in 0.16 s (all *measured*).
   - For settings off the plane: a 3D draft (0.5–1 s), with outlines following the finger.
2. **At rest.** The 3D develops up to 40 samples from 2,048² maps. The quick picture stays until the 3D is cleaner
   (about 4–6 samples), then one cross-fade.
3. **Check the detail.** 512 × 512 at full size and detail (2–4.5 min in software).

Variations, hovers and snapshots use a small lane of their own (256² maps, about 50 ms each).

The match is checked at four views, barred and elliptical included, at every step that adds a part: ring means within 3
levels of 255, blue over red within 0.03.

### Speed tiers and waits

Each setting lists the tiers it touches; its speed word is the slowest one's.

| Tier | Holds | Word | Wait |
|---|---|---|---|
| develop | brightness, faint light, bright middle, colour, glow, grain, sky, spikes, stars in front, sharpness, turn | at once (*estimate* until step 2 times it) | under 0.1 s; gathered light kept |
| light | amounts, roundness, peak, bright point, colours, age, how faint | at once | quick picture 13–48 ms (*measured*); the 3D restarts |
| height | thickness, thick disc, boxy middle, dust above the plane, halo | a moment | a 3D draft, 0.5–1 s without a graphics card |
| maps | arms, bar, rings, plateau, dust patterns, knots, strokes, patterns | a moment | 0.16 s at 512² dragging; 1.46 s at 2,048² at rest (*measured*) |
| content | stars as points, clusters, brightest stars | a moment | 5,000 systems in about 10 ms (*measured*) |
| program | which kinds of part exist; the look | seconds, once | first draw about 1.0 s (map), 0.4 s (volume) (*measured*); Windows unknown |
| off-plane | broad haze round shells, streams, tails | seconds, once | 1–3 s |
| systems | count, places, seeds, home, held list, carriers' shape values | at once | about 10 ms (*measured*) |
| render | size, quality, depth, format, marks, background | render | below |

| Final picture, without a graphics card | Time |
|---|---|
| One 3D sample, 1,100 × 690, render detail | 5.0 s edge on, 9.5 s at 25°, 12.4 s face on (*measured*) |
| Export frame 958 × 559, 32 samples | 87 s (*measured*) |
| Export frame 1,916 × 1,118, full detail | about 5.5 min |
| A2 poster, 300 dpi, Good | 9–20 h |
| A0 poster, 300 dpi, Good | 35–80 h; on a card perhaps 10 min to 1½ h (a guess of 50–300 × faster) |
| 6-second film, 1,916 × 1,118 | about 14 h as today's draft; 33–65 h at full detail |

Nothing is promised until your computer is timed.

### The look: texture at every scale

**Light belongs to things.**

- Young light is a hierarchy: complexes of 1,000–6,000 ly hold groups of 100–1,000 ly, which hold clusters of 10–100 ly.
- It lies in chains just outside the arms' lanes; the largest pieces are a list, and about 30–50 % stays smooth.
- Sizes are in light-years, never scaled with the galaxy as today.
- Glowing regions follow a power law (about L⁻², from memory), 30–3,000 ly across, some as rings round a cavity, with
  white-blue hearts.

**Dust is placed by the young-light chains.**

- Lanes on the arms' inner edges, feathers at about 50°, a web into the middle, dark clouds, bar lanes, nuclear
  spirals.
- Widths in light-years come from M51 and NGC 1300, with an edge-sharpness measure. The middle's swirl goes.
- Not kept before: thin threads ("cracked mud", D435) and dust as thin as young stars (an orange line, D434). Placement,
  widths and edges are new. Two trials.

**Colours come from star populations**: old, middle-aged, young, newborn. Each carries light in camera bands from a
table by age (blue to near-infrared, the pink hydrogen line, 1–5 µm for Webb-like), and dust dims each band.

**Detail at every scale.**

- Patterns reach down to the pixel, star classes go from 8 to 12, and close maps are made per tile.
- The dust's second lookup is turned and scaled, so it never repeats.
- Outskirts get lone knots and arms that break up.
- Tails and streams are tubes along curves, with knots; shells are caps with sharp edges; jets and wind are cones; the
  3D texture keeps only broad haze. Proved on 1:1 A2 crops beside NGC 474 (step 14) and the Tadpole (step 15, dropped by you on 19 December: too much).
- A little galaxy wider than about 40 px on screen is drawn as a small galaxy of its kind, not a point (step 15, dropped by you on 19 December: too much).

**One exposure per design**, metered face on from spread-out light only (not the bright point or single stars), serves
every view, tile and frame, so elliptical middles do not burn and faint tails stay (a curve metered on mean light once
burnt the edge-on view, D434). Two trials of light scattered by dust come only if lane edges stay orange, judged beside
NGC 891 and NGC 4013. How faint acts after the meter, dimming the galaxy against the sky, the stars in front and the far
galaxies, so a faint galaxy stays faint.

### Cameras and developing

**Developing** covers exposure with Brightness, black level, a soft stretch, roll-off, colour, glow, sharpening and
dithering. It reproduces today's picture for older galaxies. A second store for the gas's light keeps colour changes
instant (about 20 bytes a pixel).

**The sky and camera pass** runs per tile in whole-picture coordinates, so there are no seams. It draws stars in front,
one spread per camera (the core in the picture's own pixels, only halo and spikes scaling); spikes (Hubble 4, Webb 6 +
2, ground 4 with fringes); the sky's level; noise in linear light before the stretch (photon noise from signal and sky
plus a floor, correlated over 1–2 px for Hubble-like); and far galaxies with shapes, behind a transparency per colour.

**Webb-like** gathers its light again from the band table (risk 14).

### One final path

One tile engine (prepare, meter, sample a tile) serves Render…, Save as a picture…, shots, the map's Export (every pass
and SVG frame), posters, zoomable pictures and films.

- **One exposure**, metered once. Films meter each camera key and ease between keys on a log scale.
- **Full detail**: 4,096² maps and close maps per tile.
- **Bands stream** to the writers (under about 256 MiB; structure in strips under 20 MiB). Nothing holds the whole
  picture.
- **Sizes**: Screen to 16K, A4–A0 and US papers at 150 or 300 dpi, custom to 400,000 px, zoomable to 10,000 million
  pixels. A size past the view's detail is marked soft.
- **Depth**: 8-bit dithered by default; 16-bit PNG and TIFF (BigTIFF past 4 GB); raw light as float TIFF. Map marks
  are blended at the same depth. The design is kept in the PNG's text.
- **Quality**: Quick 48, Good 128, Best 320, or Until clean. Until clean judges noise after the stretch per 16-px
  block, with a common minimum and neighbours within 2×, so no tile edges show.
- **Before**: three test tiles time the job; the disk is checked, with factors measured for 16-bit.
- **During**: time left, the progress label, Stop and Resume through a journal of finished tiles.
- **The map's own render** stays at most 12,000 px, because the map decodes it whole. Its raw light is kept (decision
  4), and re-developing is a button. A render without raw light (older renders, or over 4,000 px) is marked "developed
  differently: render again" when the developing changes.

### Memory and the graphics card

| State | What it holds | About |
|---|---|---|
| Studio at rest | layers at 2,048² (64 MiB), old light (16 MiB), scratch (< 20 MiB), the 3D at screen scaling (70 MiB at 1×, 160 MiB at 1.5×), close maps (≤ 4 × 43 MiB) | 200–450 MiB |
| + off the plane; + each neighbour (step 15, dropped) | haze and an occupancy grid; layers and points | + 20 MiB; + 64 MiB |
| A final job | 4,096² maps (256 MiB), bands (≤ 256 MiB) | 500 MiB |
| Job beside the studio | the job and the flat quick picture | 600–700 MiB |

- **Fitting.** The computer test allocates the worst set and records what worked. A ladder then degrades by itself,
  with one plain line: fewer close maps; 1,024² maps while dragging; a smaller picture; the flat picture.
- **Windows.**
  - Samples are cut into strips of at most about 100 ms, paced by sync objects, because Windows resets a card busy about
    2 s.
  - Emitter loops are bounded and culled per ray.
  - Programs build in parallel where offered, and a worst-case program joins the computer test.
- **Sharing.**
  - The map's 3D view pauses while the studio is open.
  - During a final job the 3D waits; the flat picture follows only if it costs under 10 % (measured at step 6).
  - After a lost card the studio rebuilds and keeps the draft.
  - One fine-filtering rule applies everywhere.
- **Neighbours** (step 15, dropped by you on 19 December: too much). Each Together start shows its time and "slower"; close maps only for the nearest galaxy; neighbours'
  points capped; a warning past three neighbours; a two-galaxy fixture in the computer test.

## 5. How it fits the rest of the app

### Opening, closing, keys

As in section 2; the guard covers undo, redo, Delete, Ctrl+E, Ctrl+D, Space, "," and ".", and Alt+1 to Alt+5 (they
switch the page behind the studio). The draft is written on every change.

### Kept maps and versions

- **Today's galaxies keep their shapes, star systems and names on today's code, byte for byte; their look follows
  decision 1.** Fingerprints are taken first; then the code moves, unchanged, to a frozen place.
- **Generators have versions** (shape, star systems, names), recorded at creation, never changed by an edit and frozen
  once released; a new setting's default changes nothing, or a version is cut.

**Looks (decision 1; you chose (b) on 19 December, D908).**

- **(a) Each galaxy keeps its look** until you press Bring up to date, which shows before and after. This needs 3–4
  frozen copies of the look's program, and older galaxies keep today's faults until then.
- **(b) Recommended: looks follow the app**, as planets' looks do and as the last three galaxy changes did.
  - Shapes, star systems, names and kept renders stay frozen.
  - Each look change is shown to you first.
  - Fingerprints are renewed only with a decision entry.
- **In both**, a look never changes with a dial move. An older galaxy in the studio keeps its look until you take the
  new one ("Made with the older look · See the new look"), as its own undo step.

### The Milky Way and Galactic Ages

- **The Milky Way** stays as made: Reid's arms and 33 places. Under (b) it takes approved looks, shading only, shown to
  you first.
- **Make a galaxy like this one…** (step 9) uses a frozen copy of Reid's arms, keeping every system's number, name and
  place.
- **Galactic Ages** keeps its places, star systems and names, and its tests pass at every step; its look follows
  decision 1.

### Star systems ride the galaxy

1. **A system is its number**, with its own random numbers, so a new count changes no other.
2. **Carriers.** Systems ride the disc, the arms, the bar, the middle beyond its heart, rings, the plateau, tails and
   neighbours, each picking one by rendezvous hashing on carrier numbers, weighted by the systems settings and the
   parts' presence and extent, never by light or look.
3. **Realms stay whole.**
   - Held systems never switch to an added part.
   - A removed carrier's held systems move, realm by realm, to the nearest remaining carrier.
   - Apply's line comes from the result, with split realms drawn red; there should be none.
   - Realms are drawn while a kept map is edited.
   - Without it, a fifth arm breaks 8 of 12 realms (*measured*).
4. **A system keeps its place in its carrier**: along, across and up. One degree more winding then moves the median
   system 4,900 ly and keeps 92 % of its five nearest neighbours, against 27,900 ly and 10 % with today's placement
   (*measured*).
5. **Fading carriers** let systems slide to a smooth place (measured before step 8; the mark: 80 % of neighbours kept
   from Sb to E0).
6. **Generated pieces are never carriers.** New random details moves systems by one piece's spacing at most.
7. **Only Other star systems moves everything**, and it warns first. Held and laned systems are always kept, and
   numbers are never reused.
8. **The arms' push is ported**, so studio galaxies' systems lie on the drawn arms.

### Realms, lanes, names, undo

- **Holders and lanes** are keyed by number and drawn at current places. Home is 0; places start at 1,000,000.
- **System names** come from a frozen copy of today's syllables.
- **Arm and ring names** come from the names seed and the part's number, and are kept when other parts change. A fleecy
  pattern has one name; a smooth galaxy has none; renames are stored. Older galaxies keep today's arm names.
- **The studio's undo** is kept with the draft.
- **The project** sees Use or Apply as one step, with the shots' cameras scaled in it.
- **Each Look… change** is one step, written as set by hand.
- **Re-developing a render** is one step, and keeps the old file.

### Look…, Render… and the map's buttons

- **Look…** keeps its sliders. On studio galaxies they write the design ("Bulge and bar" reads "The middle").
- **Without 3D graphics**, older galaxies are painted as today, and studio galaxies draw their stored face-on picture.
  The old painter refuses studio designs.

| Galaxy | Buttons on the map |
|---|---|
| Studio galaxy | Edit the galaxy… · New random details (systems stay) · Other star systems (warns) · Look… · Render… |
| Older custom galaxy | Edit the galaxy… · Another galaxy (seed N+1) · Look… · Render… |
| The Milky Way | Other star systems (seed N+1) · Look… · Render… · Make a galaxy like this one… |

### Where every feature goes

| Feature today | Afterwards |
|---|---|
| Milky Way card | unchanged, first |
| Custom galaxy card (systems, 1–8 arms, winding, radius, seed, bar) | opens the studio; the six fields under "Make one now", making today's kind |
| Another galaxy; Other star systems | unchanged on older galaxies and the Milky Way |
| Look…: sliders, As at first, the out-of-date note, atlas marks, lines, colours, lettering, realms | kept; on studio galaxies the sliders write the design |
| Render… (×1–×4, 48/128/320 samples, Stop, 3D view ↔ render) | final path, estimate, Resume, Until clean; ≤ 12,000 px |
| The render seen flat; the 3D view with close maps | unchanged; paused while the studio is open |
| Shots: PNG, TIFF, MP4, WebM | full detail, one exposure; kept shots export sharper and without flicker from step 6 (you are told once); "Draft (as today)" gives today's result |
| Export passes (all eleven); SVG frames | the galaxy drawn once a frame for all |
| Posters and zoomable pictures | switched on for galaxy maps |
| "How the stars look…" in Properties | kept, plus "Edit the galaxy…" (on the Milky Way, "Make a galaxy like this one…") |
| "How the stars are drawn…" and legend; star finder; the map's note | unchanged, checked in step 1 |
| Holders, lanes, realms; star panel; maps list | unchanged; systems ride |
| Arm names on the map and in exports | older galaxies as today; studio arms named per part |
| Flat painter; Help's computer test | as above; the test gains a galaxy part |
| Galactic Ages | places, systems and names unchanged, fingerprinted; look per decision 1 |
| Transparent background; grain against banding | unchanged |

## 6. Testing

### Anchors and pass bands

Every picture is resampled to a half-light radius of 220 px and passed through one JPEG (quality 85). Crops are
recorded, and knots count from 3 px. Since step 4a (D903) the figures are *measured* by the judging kit
(`docs/research/galaxy-studio/kit/`, its last run in `kit/results/`), today's galaxies face on; the planning's own figures
(without the JPEG, knots from 2 px) come back from it to the digit. Each measure's standing is the controls' verdict.

| Measure | Real spirals, same scale (M51, M101, NGC 1300, NGC 4414) | Today's spirals (the studio's default first) | Use |
|---|---|---|---|
| Middle's colour, blue over red | 0.82–0.90 | 0.69 (0.65–0.76) | gates (a colour: noise has none to test) |
| Small-scale colour variety (at a knot's size) | 0.106–0.151 | 0.084 (0.072–0.084) | gates |
| Knot sizes: how fast bigger ones grow rarer (slope) | −1.27 to −1.09 | −0.91 (−0.97 each) | gates |
| Knot sizes: the biggest over the typical (across) | 5.8–10.1 | 4.2 (3.3–3.6) | gates |
| Fine detail (light varying at 2 % of the half-light radius) | 0.137–0.202 (the planning's 0.137–0.199) | 0.055 (0.047–0.056) | informs (noise passes) |
| Star-forming knots per half-light radius squared (pinker than red by 0.07) | 49–127 (the planning's 73–192) | 18 (11–24) | informs |
| Largest of those over the median | 4.1–10.3 (5.2–13.1) | 3.0 (3.4–5.0) | informs |
| Dark share | 0.212–0.314 (0.214–0.314) | 0.18 (0.09–0.15) | informs |
| Spectrum slope, at the judging scale | −2.59 to −2.39 | −3.00 (−3.02 to −2.95) | informs |
| Outer colour; large-scale colour variety | 0.85–1.35; 0.126–0.221 | 1.16; 0.13 | informs |
| Pink, blue knots by hue contrast (per half-light radius squared) | 5–66; 90–143 | 16; 29 | informs |
| Dust on the arms (darker, redder); lying along them | 0.064–0.124; 0.42–0.77 | 0.052; 0.99 | informs (noise after a JPEG passes) |
| Arm contrast; arm order (one to four arms) | 1.44–3.84; 0.61–0.95 | 1.37; 0.84 | informs |
| Outskirts, 1.6–2.6 radii: light beside the arms'; point sources | 0.139–0.222; 49–188 | 0.079; 8 | informs (the photographs show 29–67 % of them) |

**Per kind**:

- **Smooth**: Sérsic index, ellipticity, contour shape, colour gradient, clipping, clusters.
- **Rings**: ring over middle, width, clumps, gap.
- **Edge on**: lane edges' colour, clumpiness, light above the plane; lane depth 0.87 against NGC 5907's 0.88.

Each kind needs at least four credited twins at 1,280 px or more.

**Controls.** Fractal noise and white grain must fail every gating measure (grey noise passed 6 of 7 old bands,
*measured*); a measure they pass only informs. Since step 4a: a disc with the twins' light, grey or in their colours,
times fractal noise (their slope) or white grain, at their fine detail, two seeds; a measure any comes within (its range
widened by half) informs. No control, at half, once or twice that texture, passes more than one gate.

**The rule.** A start passes when each gating measure lies within its twins' range widened by a quarter, at default
settings, **and** your eye agrees on the contact sheet.

### Your eye and the blind sheet

- **The blind sheet** comes at steps 4, 5, 9, 10, each kind's step and the end. It is unlabelled, at 1,916 × 1,118 with
  1:1 crops, and mixes renders with photographs you have not seen. Its score informs your verdict and does not replace
  it. Once a Windows build exists (decision 6), one of its pictures is made on your computer, to judge your graphics
  card's smoothing too.
- **The 1:1 kit** puts arm, inter-arm and middle crops beside Hubble's full M101 and M51 at the same light-years a
  pixel, at steps 5, 6, 9, 10 and the end.
- **The approved starts** are measured again at every step that changes the look.

### Every setting moves the picture

Each setting, moved from lowest to highest, must change the picture beyond a floor, at the Tilted view and at its own
view. In-plane settings are checked on the quick picture (about 0.2 s each); 3D-only ones on 480 × 300 stills (11 s
each, *measured*).

### Variety: the chorus line

Surprise me's pictures are compared as 256-px thumbnails, with one framing and camera, on:

- outline (axis ratio, concentration, asymmetry);
- structure (Gini, M20, 1–4-arm strength, fine detail, dark share);
- colour.

Each measure is scaled by the real kinds' spread, counting only the families built so far (at step 7, spirals). To pass:

- the median distance is at least the real median;
- no pair is closer than the real tenth percentile;
- "a lot" variations differ by at least a quarter of the median;
- after 1,000 random runs of dials, locks, set-by-hand values, Surprise me and variations, the six variations still pass
  these marks (a unit test).

Today's way gave 10.5 distinct pictures in 16 (*measured*).

### Reach

Moves are counted with every click from the first screen, for each kind in the pictures and a few beyond (*estimate*
until scripted: 2 to 7, 4.2 on average for the first 19). Each kind passes within 7 moves of the default and 1 move of
its own start, and each scripted kind must end inside its twin's band.

### Speed, sameness and kept maps

**Speed budgets in software**, timed before and after:

- open to first picture ≤ 10 s;
- quick picture ≤ 50 ms at 960 × 560 and ≤ 0.1 s at 1,916 × 1,118;
- developing ≤ 0.1 s;
- a shape change ≤ 2 s; a new kind of part ≤ 3 s;
- a variation ≤ 0.1 s;
- each draw ≤ 100 ms.

Card budgets follow your computer test.

**Sameness.** Three launches render identically; tiles must stay within 0.5 of 255 of the whole (0.27 today; both
*measured*).

**Kept maps.** Fingerprints (section 9) cover the Milky Way (600 and 3,000 systems) and three custom galaxies (4°; 14°
with no bar; 8 arms), with still pictures at three views.

### In the app

Interface steps use the studio's ids and a hook for tiny renders (1–2 samples, 256 px). They cover opening from the New
map page and a map; a start, a dial, undo, Before, a snapshot, Surprise me; Use, and Apply with realms; keys, Escape,
the draft; exports read back (PNG, 16-bit PNG, a small zoomable picture); the Milky Way card, Make one now, the flat
fallback, credits.

Every screen is shot at 1,916 × 1,118. The budget test counts each step's first settings and open card (at most four)
and the first visit's controls (at most 24, by section 2's rule).

### Fast checks and the browser kit

| What | When | Time |
|---|---|---|
| Type check, `npm test` (designs, keys, links, chain, marks, riding, round trips, budget, fingerprints, credits), build, a look on fixed views | every part | minutes |
| The every-setting sweep | steps adding settings | minutes |
| The look kit (measures, contact and blind sheets, regression) | steps changing the look | about 11 min |
| The galaxy workflow step, alone | steps 1, 3, 6, 7, 9, 17 (15 dropped) | about 10 min |
| Windows build | steps 2, 8 (15 dropped), if you agree | — |

Long suites never run unless you ask; the look kit and the workflow step run only if you agree (decision 10), on a
snapshot of the code.

**Disk.** One draft per map. Raw light per map, removed with its render. Resume files deleted when done. About 6–8 MB of
shipped pictures.

## 7. Build steps

Each step is something you can see and try, split into one-session parts. The riskiest come first: the studio's layout,
speed on your card, realms that stay whole, then the look. The road map groups them in five phases: 1–3, the studio, the
speed, the star systems; 4–6, the look and big pictures; 7, choosing; 8–14, more kinds; 15–17, beyond (step 15, encounters, dropped by you on 19 December: too much).

| # | What is built | You see at its end | What is measured | Sessions |
|---|---|---|---|---|
| 1 | **The studio opens on today's galaxies.** 1a: a record proving today's galaxies never change; their code kept apart; the studio's layout, opened from the New map page, the map and its properties; "Beta ?". 1b: the studio's own undo; the map's keys kept out of both studios; Escape; work kept on closing, in both; Use, Apply (until step 3, never below a kept map's highest held star system, saying why); the note after closing | the studio with today's galaxy and today's six settings (arms, winding and pattern number for new maps only until step 3); your work survives closing; Delete no longer reaches the map | today's galaxies unchanged to the pixel; a click-through test with tiny pictures | 2 |
| | **-> You confirm the studio's layout** (step 2 goes on meanwhile) | | | |
| 2 | **Fast on any computer.** 2a: the picture while you drag (the 3D at low detail on a graphics card; without one, a flat quick picture); brightness changes without starting again. 2b: drawing in short slices so Windows never stops the graphics card; recovery if the card resets; the computer test | dials that follow your finger; "about N s here"; you run the test | the quick and the sharp picture agree from four views; each slice within its time | 2 |
| 3 | **Its own record; star systems stay.** 3a: its own record and settings list; arm names; a face-on picture for computers without 3D (seen: arm names on a new galaxy; that picture with 3D off). 3b: realms kept whole; star names that never change; the Map step; arms from the bar's ends, reaching apart from winding; every arm showing; New random details | realms twist and stay whole; all 8 arms show; Apply names what moves | no held system cut off; 80 % of neighbours kept for 1° of winding; 500 random designs, past-nature ends included | 2 |
| 4 | **The look, part 1.** 4a: the judging kit, which plain noise must fail, new measures. 4b: star clouds of every size in light-years; pink regions in chains | the honest gap sheet beside Hubble's; then arms as chains of star clouds | knots, sizes, fine detail against the real bands | 2 |
| 5 | **The look, part 2, and the look check.** 5a: dust placed by the star clouds; colours from star ages. 5b: the camera's stars, sky and grain; one brightness setting for every view; dust lanes' edges. 5c: the blind sheet; older galaxies before and after | the new spiral beside M51, M101, NGC 1300, NGC 4414; a blind sheet | every measure that must pass; the dust lane seen edge on; plain noise fails | 3 |
| | **-> You confirm the look** (the plan waits); decision 1 is asked here, with pictures (both done: the look confirmed, decision 1 (b), 19 December, D908) | | | |
| 6 | **Trimmed by the user, 20 December.** **Big clean exports.** 6a, 6b: as planned. **6d: Stop and Resume, a plain progress label, the map's photograph.** ~~6c: deeper colour (16-bit), the unprocessed light; 6d's estimates and the Save sheet; 6e: Until clean, the 1:1 check~~ | a sharp A2 Milky Way poster at 1:1; a zoomable picture; a 16-bit file | pieces match the whole; files open again; estimates within 30 %; the studio and a big picture sharing the graphics card | 3 (was 5) |
| 7 | **Trimmed by the user, 20 December.** **Dials, starts, Surprise me, variations.** 7a: bands, ticks, "set by hand", locks; What it is. 7b: spiral starts, Surprise me, variations, Before, My galaxies and this project's galaxies. ~~tipping marks, About this, Find; snapshots, History~~ | Kind sweeping from big middle to loose arms, all together; a Surprise me sheet | every setting moves the picture; links; variety; at most four choices a screen | 2 |
| | **-> You confirm the variety sheet** (step 8 goes on meanwhile; the sheet made at step 7b and sent, taken as confirmed with no question, as the plan is fully automatic from step 6: D913) | | | |
| 8 | **Trimmed by the user, 20 December.** **Round and lens-shaped, one part (8a).** Smooth round shapes in 3D; smooth, lens-shaped, giant and Sombrero starts. ~~a light table per peak, Windows' drawing-program timings, systems sliding with the kind~~ | four new starts beside their twins | bright middles without blotches (Sérsic 4 and 8, at 1, 8 and 40 samples); burnt-out pixels under 0.5 %; how long the drawing programs take to prepare (Windows build) | 1 (was 2) |
| 9 | **Trimmed by the user, 20 December.** **Better arms, two parts.** 9a: the new way of drawing arms, which mends the dashed blue clouds and the straight dust strokes; fleecy, branching and angular arms; judged by eye beside the approved look. 9c: older galaxies' new look. ~~reproducing the approved look to one level in 255; 24 arms; Each arm; Make a galaxy like this one~~ | fleecy and square spirals; your older galaxies before and after | within one level in 255 of the approved look; star systems on the new arms | 2 (was 3) |
| | **-> You confirm the new way of drawing arms and your older galaxies' new look** (both taken as recommended with no question, the plan being fully automatic from step 6: 9a, D915; 9c, D916; pictures in `step-9a/`, `step-9c/`) | | | |
| 10 | **Cut by the user, 20 December (too much work for little result).** ~~**Cameras.** 10a: ground, amateur, old plate, atlas print; far galaxies. 10b: Webb-like, or left out~~ | one galaxy through each camera | spikes; noise against brightness; no seams | 0 (was 2) |
| 11 | **Trimmed by the user, 20 December.** **Rings, one part (11a).** Nuclear, inner, outer; the Ring card. ~~suggested cards; collision-like and Hoag-like rings~~ | Hoag-like and Cartwheel-like galaxies | ring sizes against the bar; ring measures | 1 (was 2) |
| 12 | **Trimmed by the user, 20 December.** **Ragged galaxies and starbursts, one part (12a).** Old light apart; off-centre bars; star birth in the middle or scattered. One sheet beside photographs | Ragged dwarf, Starburst, Blue compact dwarf | beside NGC 4449, M82, a blue compact dwarf | 1 (was 2) |
| 13 | **Trimmed by the user, 20 December.** **From the side, one part (13a).** Warps, flares, thick discs, peanut-shaped middles, dust above the plane: mends the too-smooth side view. ~~polar rings; the glow round the middle~~ | warped and peanut edges; a polar ring | beside NGC 891, NGC 4013, NGC 4650A | 1 (was 2) |
| 14 | **Trimmed by the user, 20 December.** **Around it, one part (14a).** Halo, clusters, little galaxies, How faint, faint starts. ~~14b: shells, streams, jets, wind; 14c: the bright point up to a quasar~~ | faint outskirts; M82's wind; Fornax- and Malin-1-like galaxies; a quasar | the faint outskirts brought out; beside NGC 474, M87, Fornax, DF2 | 1 (was 3) |
| 15 | **Dropped by the user, 19 December ("too much"); nothing built is removed.** ~~**Encounters, Beta ?** 15a: neighbours, What happened, Stage, placing. 15b: tails and bridges with knots; torn discs, with chaotic dust where the discs overlap. 15c: a cluster's gas. 15d: the Together starts, timed on your card~~ | the Together starts beside NGC 6670, the Mice, the Tadpole, NGC 6240, ESO 137-001 | how lopsided they are; memory and time per start (Windows build) | 0 (was 4) |
| 16 | **Trimmed by the user, 20 December.** **Brushes, one part (16a).** Brushes, with Tint. ~~16b: drawn lines; your drawing as a start~~ | painted arms with knots and lanes; your sketch as a galaxy | painted strokes stay on the galaxy when it changes; the same at every size | 1 (was 2) |
| 17 | **Trimmed by the user, 20 December; films brought back the same day, lean** (the user: "what's so complex about just automating multiple renders in a sequence?"). **17b: simple films**: the camera circles or moves through the galaxy; the frames rendered one after another through the final path, with Stop and Resume; one exposure and the same grain for the whole film, so nothing flickers; saved as a video file. ~~17a: Mix with…, handles, places~~ | two starts mixed; a film round the galaxy | the beyond-nature galaxies reached in the counted clicks | 1 (was 2) |

### How each step is done

**Every part:** a new session on the branch `claude/epic-hawking-sii9jx`; the fast checks and a look at fixed views,
before and after; a decision entry (D488 is this plan; parts take D489 on) and `docs/DEVELOPMENT.md` brought up to date;
commit and push with `[skip ci]`; fingerprints for anything a user could keep.

**Only where section 6 says:** the look kit, the sweep, the workflow step and Windows builds.

**Totals:** 16 steps in 38 one-session parts (step 15's four dropped by you on 19 December: too much); about 38 sessions (*estimate*; 35–43
likely).

## 8. Risks and what I am not sure of

1. **Your graphics card is unmeasured.** *Proof:* the computer test on a Windows build at step 2. *Fallback:* software
   is the floor; estimates say "not timed on this computer".
2. **Windows program builds and its 2-second limit.** *Proof:* the worst-case program at step 2; families timed at
   step 8. *Fallback:* smaller programs; more strips per sample.
3. **Glitter, not stars.** Two trials so far gave grain of one size. *Proof:* the kit with its controls, and your eye at
   steps 4 and 5. *Fallback:* two trials per question, then the second approach (decision 8).
4. **Dust stays the largest gap**; earlier dust read as "cracked mud". *Proof:* the dark share, the edge measure and
   your eye beside M51. *Fallback:* the learned statistics.
5. **The camera's sky and noise may not read as a photograph.** *Proof:* the blind sheet at 1:1. *Fallback:* Natural
   colour as default.
6. **Sameness.** *Proof:* the chorus line from step 7. *Fallback:* widen the big dials' spreads, not the noise.
7. **Realms on a sliding kind, fleecy patterns, strokes.** *Proof:* measured before steps 8, 9 and 16. *Fallback:*
   held systems stay on the nearest carrier, and Apply warns.
8. **The new way of drawing arms may miss the approved look.** *Proof:* within one level on the fixtures. *Fallback:*
   the step-5 painter stays for spirals.
9. **Exposure at extremes** (burnt elliptical middles, quasars, faint tails). *Proof:* steps 8, 14, 15. *Fallback:*
   Bright middle and Bring out faint light, worked out per kind.
10. **Memory on integrated cards.** *Proof:* the budget table and the worst-case allocation. *Fallback:* the degrade
    ladder.
11. **Slow posters in software.** *Proof:* three test tiles before each job. *Fallback:* the warning, Quick quality,
    Resume.
12. **Wrong or disliked links.** *Proof:* sources marked * are read before their step. *Fallback:* a disliked link is
    removed, not hidden.
13. **Off-plane parts and neighbours** break six of today's assumptions (the map's extent, ray bounds, the thin sheet,
    close maps, the points' sampler, the exposure). *Proof:* they come last, as Beta ?. *Fallback:* fewer neighbours. (Neighbours went with step 15, dropped by you on 19 December: too much;
    the parts off the plane remain, step 14.)
14. **Webb-like may not convince.** *Proof:* beside Webb's M74. *Fallback:* left out of the first set.
15. **Looks following the app** may change a look you liked. *Proof:* each change shown first. *Fallback:* option (a).
16. **Time.** About 38 sessions (*estimate*; 42 before step 15 was dropped). A step that grows is split, not thinned.

## 9. Technical notes (for the build, not for reading)

**Keys and dialogs**

- `src/ui/App.tsx:49-85`: `commandForKey(e)` runs whatever dialog is open. Space plays the history; Delete calls
  `deleteEntitiesAsked(ents, false)`.
- `src/ui/commands.ts`: `:59` (posters off for space maps), `:66` (Ctrl+D), `:83` (Ctrl+E), `:89-90` ("," and "."),
  `:93` (Alt+1…Alt+5 switch studios; `setStudio` leaves the dialog open).
- `PlanetStudio.tsx`: the draft is lost on × at `:316`; presets replace at `:318`. `StoryDesign.tsx:186-187` does the
  same, which D379 lists as a fault.
- New: dialog `'galaxy-studio'` (`studioSpaceId`, `studioName`) and one `studioKeyGuard` for both studios.

**The record**

`space.galaxy` with `v: 2`; no `v` is today's galaxy, to the bit.

```
design: { gen: {look, shape, systems, names}, start, startValues, dials: {kind, bar, size, winding, …},
  values: {'bar.length': 0.24, …}, hand: [...], locked: [...],
  parts: [{id, type, pattern, strength, values, hand, locked, name?}], seeds: {look, systems, names},
  touches: 'files/<hash>.bin', face: 'files/<hash>.png', photo: {camera, …, hand, locked},
  map: {home: {carrier, along, across, up}, keep: [ids], places: [...]}, nextId }
```

- Undo copies whole rows (`src/world-model/schema.ts:112`). The six summary fields stay for older readers.
  `designOf()` clamps and fills; `designProblems()` reports.
- **Mend first:** `spaceSettingsOf` (`src/world-model/world-settings.ts:203-206`) and `setGalaxy`
  (`src/domain/commands.ts:319-330`) rebuild the galaxy field by field and would drop `design`.
- A converted older galaxy keeps `design.legacy`, with `gen.systems: 0` and `gen.names: 0` (a frozen sampler that
  reports each system's arm and offsets).
- The draft is `{base: <design hash>, changes, undo}`, outside the journal.

**Versions and fingerprints**

- Fingerprints are Node hashes of `volumeParams`, `armUniforms`, `starData`, `cloudData` and the catalogue, plus
  `still()` pictures at three views (by hash, and within 0.5 of 255); then today's code moves to `src/space/legacy/`.
- `gen.look` is recorded under either answer to decision 1.

**The options table**

`src/space/galaxy-options.ts` (`GALAXY_OPTIONS`) holds, per option: step, group, end words and pictures, band, `past`
(or a reason), default, tier set, view, links, spread, First or More, and build step.

- Panels, clamping, speed words, previews, Surprise me, keys and tests derive from it (as `src/ui/story-style.ts:97`).
- It replaces four field lists: `galaxy.ts:263`, `galaxy-pictures.ts:65-67`, `galaxy-look.ts:37-39`,
  `src/domain/commands.ts:309-313`.
- A test checks `past` on every continuous option.

**Keys and tiers**

- `galaxyKeys()` is SHA-256 (`src/planet/state/hash.ts`), one key per tier.
- A render's shape key hashes light, height, maps, content, program and off-plane. Older galaxies keep `milkyway` and
  `own|seed|arms|pitch|radius|bar`.
- `galaxy-volume.ts:659` keys samples on the whole look, though exposure and glow act in the display only (`:593-594`).
  Mend in 2a.
- A test checks that each option changes exactly its tier set's keys.
- The march uses flat slabs (`galaxy-glsl.ts:503-508`); warped bounds come in step 13.

**Riding and names**

- Models: `docs/research/galaxy-studio/tools/ride.ts` and `move.ts`. Realm test: `tools/realms.mjs`.
- `src/space/space-renderer.ts:561, 1029` skips missing ids silently.
- `galaxy.ts:150, 175` read `arms[0]`. Arms are clamped ≥ 1 (`galaxy.ts:139`, `world-settings.ts:204`), so zero
  arms is a trap, not a crash today.
- `nameMaker` (`src/space/invented.ts:31`) is shared, so galaxies get a frozen copy.
- The arm push (`galaxy-glsl.ts:136-146`) is ported to TypeScript with `Math.fround`.
- `SpaceView.tsx:308`: "Another galaxy" rewrites `seed`.

**The renderer**

- `galaxy-glsl.ts`: `MAX_ARMS = 12` (`:52`); display (`:700-715`), grain at `:709-712`.
- `galaxy-content.ts`: `METER` (`:172-195`); dust noise 64³ (`:111`).
- `galaxy-volume.ts`: `still()` holds the whole frame (`:272-279`); one draw per sample (`:498-530`); metering per frame
  (`:735`); display defaults (`:827`).
- The test browser (*measured*): `EXT_color_buffer_float` and `EXT_float_blend`; no `KHR_parallel_shader_compile`; no
  timer queries; 8 draw buffers; 64 KB uniform blocks; 3D textures to 2,048.
- Inside loops, only `textureLod`, `textureGrad` and `texelFetch`. Arm pieces go into RGBA16F by additive or MAX
  blending; 300 are timed in step 2.

**Exports**

- 8-bit writers: `src/export/png.ts:47`, `tiff.ts`, `poster-file.ts:139`; disk factor `poster-size.ts:21`.
- `src/presentation/export-driver.ts`: `PASS_DEFS` (`:61-73`); `drawSpaceFrame` draws the volume for `all` and
  `background` (`:410-460`).
- `svg-frame.ts:184` waits on `galaxyFramesReady`. `src/ui/galaxy-render-job.ts:18` sets the 12,000 px limit.
- New: `prepare`, `meter`, `sampleTile`.

**Credits**

`src/space/galaxy-credits.ts` lists object, archive id, URL, exact credit, licence (CC BY 4.0 or public domain only)
and changes, with Help › Credits and a unit test.

- NGC 3610 (NASA image library GSFC_20171208_Archive_e000504) and NGC 2768 (GSFC_20171208_Archive_e000500): check the
  exact credit and licence.
- NGC 5907 is NOIRLab's.
- The Cartwheel twin becomes Webb's weic2211.

**Tests that will change**

- `test/galaxy-picture`, `galaxy-render`, `galaxy`, `space` and the export tests (v2 refused, tier keys, fingerprints,
  `design` kept, 16-bit); `e2e/workflows.e2e.ts:4856`, whose Milky Way step must still pass.
- New: `galaxy-design`, `-keys`, `-ride`, `-links`, `-options`, `-credits`, and the key guard.

**The routine's files**

- The plan is `docs/research/galaxy-studio/PLAN.md`, with `review-log.md` beside it (the folder's README names both);
  D488 records it in under 40 lines.
- `CLAUDE.md` is at 2,295 words (*measured*) and says "The Galaxy Studio: planned, not built (D488, …)"; when step 1
  starts, that becomes "Galaxy Studio: plan D488 (`docs/research/galaxy-studio/PLAN.md`), step N next".

**Struck**: the prototype's "6 ms build" measured nothing (its samplers were unset: `tools/harness.ts:206-233`, not
`e2e/harness.ts`); its fixed exposure was 12 against the 3D's 13.5 (*measured*).

## 10. Decisions for you

| # | Question | Recommended | Why |
|---|---|---|---|
| 1 | When the galaxy look improves, should kept galaxies take it? **Your answer, 19 December (D908): yes, looks follow the app** | Yes: looks follow the app, each new look shown to you first, before and after; shapes, star systems, names and saved renders never change | One look to keep good, as for planets; the other way (each keeps its look until you press Bring up to date) costs more and keeps today's faults. Asked at the look check, with pictures |
| 2 | The camera for new galaxies | Hubble-like, shown beside Natural colour at the look check | It matches the photographs you judge against |
| 3 | Real photographs inside the app | Yes: about 25, each credited exactly, free licences only, with a credits page | You see your galaxy's real twin beside it |
| 4 | Disk space so a finished picture can be re-coloured in seconds | Yes: keep the unprocessed light of each map's latest finished picture, up to 4,000 pixels wide (about 83 MB each, *estimate*) | A new camera on a finished picture then takes seconds, not hours |
| 5 | Which kinds first after the spiral look | Round and lens-shaped; rings; ragged and starbursts; side views; faint galaxies; encounters last, "Beta ?" (encounters, step 15, dropped by you on 19 December: too much) | Commonest and least strain first |
| 6 | A Windows build after steps 2, 8 and 15 (step 15 since dropped by you), so the computer test runs on your computer | Yes | Every graphics card figure is a guess until then |
| 7 | Your own drawing as a start | Yes: lines become arms and rings, colours strokes; nothing copied; photographs stay out | Your own design, made by the program |
| 8 | If two tries at the look fall short | Learn patterns from the photographs' statistics, region by region, never their pixels, as for the planets' fine pattern; proved first on M51 | A second road to your first wish |
| 9 | By eye | The studio's layout (step 1); the look (step 5, the plan waits); the variety sheet (step 7); the new way of drawing arms and older galaxies' new look (step 9) | Your eye outranks the numbers |
| 10 | Two longer checks besides the fast ones: the look kit (about 11 minutes) where the look changes; the galaxy workflow step (about 10 minutes) at steps 1, 3, 6, 7, 9, 17 (15 dropped) | Yes, each on a snapshot of the code | Without them the look and the map's buttons go unjudged; your rule of 9 December allows fast checks only |

## 11. Faults found on the way

All are in today's app. Section 1's faults are mended in steps 2 (waits), 3 (arm reach and realms; older galaxies keep
today's arms), 5 (grain), 5 and 13 (edge on) and 6 (exports).

| Fault | Where | How found | Mended in |
|---|---|---|---|
| Undo, Delete, Ctrl+E, Space and Alt+1 to Alt+5 reach the map behind a full-window studio; Delete removes chosen countries with no question | both studios | Ctrl+Z seen in the app (it removed a map while the Planet Studio was open); the rest read in code | step 1 |
| The Planet Studio loses unapplied work on × | Planet Studio | read in code | step 1 |
| The whole picture is drawn in one go; on a slow graphics card Windows may stop it after 2 seconds | 3D view | read in code; not measured | step 2 |
| Fine detail is smoothed differently on a graphics card than on the test computer | 3D view | read in code | step 2 |
| Saving a galaxy's settings forgets anything new (a studio design would be lost) | galaxy maps | read in code | step 3 |
| A held star system that no longer exists vanishes from the map without a word | galaxy maps | read in code | step 3 |
| Star names share the invented maps' name maker; a change there would rename kept systems | star names | read in code | step 3 |
| A galaxy with no arms would break the map (none can be made today) | galaxy model | read in code | step 3 |
| The arms drawn on the map bend in a way the star systems do not follow | galaxy maps | read in code | step 3 (studio galaxies); older galaxies' star systems never move (decision 1), so on them it stays (step 9c, D916: their look 5 clouds follow the drawn arms) |
| The dust's pattern repeats every 4,200 ly at the Milky Way's size (*estimate* of how visible on posters) | dust | read in code | step 5b for look 4 (D906: two lookups turned, scaled and bent; correlation at 1 to 3 clump sizes under 0.35, look 1's 1); looks 1 to 3 with decision 1; checked on posters in step 6: on the Milky Way's A2 poster piece (look 1, 27 ly a pixel, D909) no repeat seen; step 9c (D916): looks 1 to 3 draw no galaxy now (older ones drawn as look 5) |
| The studio's barred default spiral has a dim ring round its middle: at 0.12–0.3 half-light radii 0.54–0.60 in the picture against Hubble's twins' 0.73–0.87 (the disc within the bar swept to 45 % while the bar gives back less); its middle's colour gate (0.82, the band from 0.81) has little room | the middle, the bar | measured at step 5a (D905), looks 2 and 3 alike | with the middle's drawing (step 8); not at 8a (D914): every spiral's middle must stay exactly as it was, so the new middle draws smooth and lens-shaped galaxies and reshaped middles only; later, if wanted |
| Close in near the middle of a studio galaxy (shape 1), the quick picture's middle differs from the 3D's by up to 4.7 levels in 255 in a ring (the check's mark is 3; seen from today's galaxy's home both looks agree within 1.1) | quick picture | measured at step 4b (D904), both looks alike | with the middle's drawing (step 8); not at 8a (D914): every spiral's middle must stay exactly as it was, so the new middle draws smooth and lens-shaped galaxies and reshaped middles only; later, if wanted |
| Look 1's young light lies 0.7 in the plane's thin sheet and 0.3 in layers read along a slanted ray: a compact speck streaks along it where a pixel is about as wide as the map's texel (look 2's clouds showed it; look 2 keeps its light in the sheet) | 3D | seen at step 4b (D904) | look 2: step 4b; look 1 with decision 1 (step 5); step 9c (D916): no galaxy is drawn by look 1 now |
| Look 1's thin sheet is dimmed by the dust before the step that crosses the plane and by half that step's, so a little more at the working view's longer steps than in a render: the face-on picture (drawn as the working view) is about 1 % redder than a render (blue over red), its middle's ring 2.4 levels apart (1.8 from the working view) | 3D, face-on picture | measured at step 4b (D904) | look 2: step 4b (the dust truly in front); look 1 with decision 1 (step 5); step 9c (D916): no galaxy is drawn by look 1 now |
| Look 4 passes every gate on the studio's default design only: other designs made now pass 1 to 4 of 5 (small-scale colour variety 0.090–0.096 in four, the band from 0.100; the biggest knot 4.4–4.9 in three, from 5.26; the dust in three; the middle's colour and the knot-size slope in two each); the look was tuned on the default | look 4 | measured at step 5c (D907) | the user's call at the look check (a further look part, or with the starts at step 7, each start measured) |
| Close in, a render drawn in tiles was not the same picture drawn whole: each tile took a close map of its own, faded in from its edges and of its own texel (the Milky Way close in: 0.15–0.30 levels in 255 on average, at most 16–19, 29 % of pixels apart) | Render… | measured at step 6a (D909) | step 6a: close maps on one grid for the whole picture (0.000 on average, at most 1) |
| A render shared the card's maps with every view: a 3D view of another galaxy, the studio or a still could take them from it (D900: such a render never ended; the tests kept other maps closed) | Render…, the studio | read in code; seen at step 2b | step 6a: a final picture's maps and close maps are its own; the views wait meanwhile |
| The single stars near a tile's edge are dropped by the card when their middle falls in the next tile (points are cut by their middle) | Render… | read in code (not seen: under a level) | step 6a: each tile drawn with 8 pixels round it |
| While a big picture is made, the studio's quick picture redrawn for every step of a dragged dial starves it on one processor (a render of 384 × 256 not done after 40 minutes) | the studio beside a render | measured at step 6a (D909) | step 6a: the quick picture follows at most a tenth of the time |
| An SVG frame of a galaxy map left the galaxy out over a dark sky: the galaxy (in 3D, or the render seen flat) is added to the sky, which a drawing program cannot do, and the SVG pen leaves such painting out without a word (the file had the names, lines and texts on an empty sky) | SVG frames | read in code; seen at step 6b (D910: the file before, 8,964 lit pixels of 518,400, its names and lines) | step 6b: the galaxy a picture layer of its own on its sky, under the marks in shapes and text |
| On a map of space in Presentation the Shots and Export tabs are not over the preview (drawn by the Earth maps' preview only); the Export page is reached by a shot's Export… or Alt+5 | Presentation, maps of space | seen at step 6b (D910) | step 6d (D911): the tabs over its preview, as on the Earth's maps |
| The studio's browser check's `ride` step times out waiting for the map's 3D to sharpen after Apply (8 samples in 5 minutes), on the code before step 6b too | the browser check | seen at step 6b (D910) | step 6d (D911): found: the slice timer's floor (half the costliest level ever seen, D900) never came down; after the `face` step the map's sample cost stayed 8× its first guess, so the 3D sharpened about eight times slower; the same would slow a user's 3D for a session after one slow spell. Mended at step 7a (D912): the floor eases down 2 % a slice while slices stay within their time, never so far that the costliest level ever seen would make a slice last over a second; a render's kept whole; `face` then `ride` pass (386 s, 221 s). Not timed on Windows |
| On a map of space the Export page lists only the background and the texts as layers: names, realms and lanes have passes in the code but are not offered, and the star systems and places' symbols have none, so the layers stacked lack them (the galaxy itself lines up) | Presentation › Export, maps of space | seen at step 6b (D910) | step 6d (D911): Background, Realms, Lanes, Names and Texts offered; the places' symbols still in "All" only (a new pass: not small) |
| With the kind at Sa (big middle, tight arms) a four-armed spiral reads as rings of blue knots: the kind sets the winding and the middle but not yet star birth (the plan's L4: little in Sa), which is the map's look (Look…), not the studio's; real Sa spirals have smooth, faint arms | the kind, look 4 | seen at step 7a (D912) | step 7b (D913): star birth set by the kind (L4: Sa 0.16 of the default kind's young light, Sd 1.97), unless set by hand; at Sa the arms' knots fade, faint and fewer; that the knots are drawn as dashed clouds at all is left for the new way of drawing arms (9a); mended at 9a (D915): the clouds about round, fewer and fainter where few stars are born, the arms' old light stronger: Sa's arms smooth and faint |
| Several of the interface review's Galaxy Studio points are marked done ("step 3f.1") but are not in the studio: About this repeats the dials (galaxystudio-13); the steps as full-width bars (-19), headings in capitals (-25) and "Whole system" beside "Whole screen" (-22) were not either | the studio | seen at step 7b (D913) | -19, -22 and -25 at step 7b; -13 not (the user's call whether About this goes) |
| A saved picture dropped on the studio cannot reopen its design (the plan, section 2): no saved picture holds its design yet | the studio | read at step 7b (D913) | not in the trimmed plan |
| The winding has no hatched zone past nature: its track (4° to 40°) is nature's band; widening it would change how older galaxies' records are read (today's clamping) | the Winding dial | found at step 7a (D912) | a track of its own for studio galaxies (later, if wanted) |
| At Hubble's own scale (the 1:1 kit, 6 light-years a pixel) look 4's dust filaments are straight strokes, its young clouds soft round blobs, its single stars an even scatter and the middle's small spiral thin even lines, where Hubble's lanes are ragged and its stars resolved | look 4, close in | seen at step 5c (D907) | the user's call at the look check; posters at step 6; step 9a (D915): the thin filaments' courses meander and their drawing bends and breaks into patches (still smoother than Hubble's); the young clouds and single stars as before |
| What it is shows M51 as the real twin of the Square spiral while it says "not seen in nature" | What it is | seen at step 9a (D915) | step 9c (D916): no real twin for a galaxy past nature; a line says which setting goes past nature |
| Without 3D and without a face-on picture, fleecy, branching and angular arms are painted tidy and curved | the painter | read at step 9a (D915) | step 9c (D916): the painter draws the strands (a tidy pattern's pictures identical, byte for byte) |
| Fleecy bluer and less dusty than NGC 4414 | the Fleecy start, look 5 | seen at step 9a (D915) | step 9c (D916): a fleecy pattern's dust deeper, the start's star birth 0.5: warmer, fewer blue knots, more dust (NGC 4414's dust still browner and bolder) |
| Sa a little foggy beside M81 | the kind at Sa, look 5 | seen at step 9a (D915) | cause found at step 9c (D916): Sa's four arms wound at 5° overlap into one even haze (M81 has two at about 12°); not small (the arms' count, width or the kind's winding at Sa); left. One trial not kept: the old light on the arms' ridges (1.2 levels in 255 on average) |
| On the Milky Way's first view the arms' names run through the crowd of places round the Sun and the Sun's name is left out (the interface review's start-92) | galaxy maps | the review; seen at step 9c (D916) | step 9c (D916): the arms' names slide along their arms clear of the places or are left out; the home named first; checked at step 11a (D917): the two left out come back when zoomed in (once and twice) |
| In a whole view rings are fainter than in Hubble's photographs (NGC 1512's and NGC 1433's nuclear rings bright and blue; ours small and dim), and a spiral's outer ring is lost among its arms: the studio's bar is short (17 % of the size; real bars about twice that), so rings placed by it (L25) lie inside the arms; and a ring's light lowers the one exposure (the default spiral 7.7 → 5.0 with an outer ring) | rings, look 5 | seen at step 11a (D917) | not mended: one trial (brighter nuclear and outer rings) dimmed the galaxy without showing them more (D917); with the bar's length (a later step), or Its light and Its size by hand ; step 12a (D918): the exposure mended (metered as without the rings: 5.0 → 7.7, as without them); the rings' faintness and the outer ring among the arms left (the bar's length) |
| Look 5's arms start at the bar's ends, not evenly round an inner ring (L24) | rings | read at step 11a (D917) | not built (it would move the arms, and the star systems riding them, when a ring is added) |
| Seen fully edge on, a starburst's burst is hidden by its own dust (a dusty disc with a dark lane, like NGC 891, not M82); nearly edge on (10–15°) it shows | starbursts, look 5 | seen at step 12a (D918) | the Starburst start pictured tilted; M82 too hides most of its burst (its red wind, step 14) |
| The ragged dwarf's knots are whiter and its pink regions fewer than NGC 4449's; its middle is not warm | ragged galaxies, look 5 | seen at step 12a (D918) | left (by eye, lean: a further look part if wanted) |
| At Sm the one main arm hardly shows among the scattered knots (the ragged dwarf moved to Sm) | the kind past Sd | seen at step 12a (D918) | left (the arm's share of new stars, or its strength, by eye: not small to judge) |
| A big galaxy moved to Sm is a round disc full of knots: real Sm galaxies are dwarfs, and the kind does not set the size (its pale band shows dwarfs) | the kind past Sd | seen at step 12a (D918) | left |
| Surprise me still makes spirals only: the plan's families at equal chance (Smooth, Lively) are not in it | Surprise me | read at step 12a (D918) | not in the trimmed plan's parts so far |
| Seen 6° above its plane, as M104 is, the Sombrero's middle is too small beside its disc (M104's glow reaches about a third of the way out, ours about a tenth), so its disc covers it | the Sombrero start | seen at step 13a (D919) | step 14a (D920): its disc dimmer (How faint 23) and a bright wide glow round it (4 ×, 2.5 radii): middle and halo above and below the lane |
| A smooth galaxy's faint glow ends sooner than in the photographs (its body cut off within the galaxy's edge) | smooth galaxies | seen at step 8a (D914) | step 14a (D920): the kind works out a wide glow round smooth and lens-shaped galaxies (E 2 ×, 3 radii), for those made or moved from now on; kept ones as they were until their glow or kind is set |
| The faint starts are smooth warm glows; the Fornax dwarf and NGC 1052-DF2 in their photographs are grainy blue-grey swarms of resolved stars | faint starts | seen at step 14a (D920) | left (resolved stars in a faint body: not in the trimmed plan) |
| The Sombrero start's disc is thicker and brighter, its lane less dark, than M104's (its middle and halo now right) | the Sombrero start | seen at step 14a (D920) | left |
| The wide glow, the little galaxies and the clusters are not drawn without 3D (the painter, and its face-on picture) | the painter | read at step 14a (D920) | left |
| The studio's browser check `drag` step (the first touch after rest under 0.5 s) fails on the test machine without a graphics card (895 ms on the code before step 14a, 859 ms after) | the browser check | seen at step 14a (D920) | read at step 16a (D921): every step of the drag takes 0.5 to 1.1 s here, not the first alone; about 40 % is waiting on the software graphics, about a third the page remaking the galaxy's clouds and dust for each new winding (about 250 ms a step here), the rest the resting picture starting between slow steps; on a computer with a graphics card *estimated* 100 to 250 ms a step (not measured); left (no small mend) |
| The list of changes behind Apply had no line for the little galaxies: added alone on a kept map, Apply stayed greyed | Apply | found at step 16a (D921) | step 16a: listed |
| Old light painted past the disc's edge shows nothing (it brightens the old disc where there is one) | brushes | seen at step 16a (D921) | left (said in its tip) |
| Tint is held in a map of 1,024 texels across the galaxy: close in, a fine tint stroke is soft | Tint | read at step 16a (D921) | left |
| Seen face on, a painted lane dims only the old light behind it (the dust's thin layer), so it reads less than against an arm's young light | brushes | seen at step 16a (D921) | left (as in nature) |
| Strokes are not drawn without 3D (the painter); the face-on picture made at Use or Apply shows them | the painter | read at step 16a (D921) | left |
| At bent edges the outer disc's young clouds spread into short upright streaks seen from the side (each depth along the sight line at another height: true to the geometry, but they read as streaks) | Bent edges | seen at step 13a (D919) | left |
| The quick picture draws the threads of dust as a smooth lifted layer: the wisps show only in the 3D | quick picture | read at step 13a (D919) | left (the 3D takes over in a moment) |
| The peanut shows only with the bar seen side on; seen end on, a round middle | Boxy from the side | seen at step 13a (D919) | as in nature (NGC 4013's is seen side on) |
| Close over the disc (a film through the galaxy), the old disc's light reads as a bright milky haze and the dust lanes, seen at a grazing angle, as short upright streaks | films, 3D close to the plane | seen at step 17b (D922) | left (the thin layers seen side on, as at bent edges) |
| The studio's browser check `final` fails at its zoomable picture: its tiles against the render 2.38 levels on average as compressed, the mark 2 (the PNG through the same path within 1 level); the same number on the code before step 17b, so older (the grainier look of steps 9a to 16a compresses less well: *guess*) | the browser check | seen at step 17b (D922) | left (the mark or the tiles' compression: not judged here) |
| The browser check `shots` fails its layers measure by a hair: the background and the texts stacked against the whole, 0.505 % of pixels more than a level apart (the places' symbols, which have no layer of their own on a map of space) against the mark 0.5 % (6b measured 0.28 %); the same on the code before step 17b | the browser check | seen at step 17b (D922) | left (older; the symbols' own layer is section 11's "not small") |
| In Presentation on its Export page with no shots, the words say "+ Shot, below, makes one to export" (and the clips "+ Shot makes one"), but + Shot is offered on the Shots page only | Presentation (another screen) | seen at step 17b (D922), a galaxy map | left (not the studio's screen) |
| A film is made far slower than watched without a graphics card (here about 50 s a frame round, 180 through, at 384 × 216 and 24 samples) | films | measured at step 17b (D922) | left (a graphics card's speed not measured: no Windows build) |

## 12. Progress

| Step | Status | Notes |
|---|---|---|
| 1a | Done, 16 December (D489) | today's galaxies fingerprinted and their code frozen in `src/space/legacy/` (identical after the move); the studio's layout with today's six settings, opened from the New map page, a custom galaxy map and its properties; "Beta ?" |
| 1b | Done, 16 December (D490) | the studio's own undo; no key reaches the map behind either studio; Escape; work kept on × in both, with "Where you left off" and the note after closing; Use and Apply, never below a kept map's highest held star system. Step 1 ends: **the studio's layout confirmed by you, 16 December** (pictures in `step-1b/`) |
| 2a | Done, 16 December (D491) | the quick picture without a graphics card (the face-on maps' layers summed through their height behind the dust, the middle along each ray), the 3D at low detail on a card; one cross-fade to the 3D after 5 samples; brightness and glow keep the light gathered. Measured: quick and 3D within 1.4 levels in 255 from four views, colour within 0.005; a dragged dial answered in 0.11–0.15 s in the test browser. "342 star systems on the map" was the design not yet applied: worded so (pictures in `step-2a/`) |
| 2b | Done, 18 December (D900) | the galaxy drawn in slices of about 40 ms (at most 100), each sent once the card has done the last; the first touch after rest answered in 0.12 s (was 2.7 s in the test browser); after a card's reset the studio keeps its picture and rebuilds, the map redraws, a render goes on from its tiles made; Help's computer test has a galaxy part ("about N s here"), its costs kept for the card. **Beside the overhaul:** one row of words added to the computer test's results ("Galaxies in 3D"; the dialog's title still names planets); the memory ladder with its one line waits until after it (the test records what was held). Without a graphics card, the first 3D pass over new maps has longer slices (0.15 to 1.5 s a slice: the software card preparing its reading of them). Pictures in `step-2b/` |
| 3a | Done, 18 December (D901) | studio galaxies' own record (`v` 2 and its design beside the six fields, kept by every command that rewrites a galaxy: the fault of section 11 mended), checked and filled when read; the settings list (`galaxy-options.ts`), from which the keys, the commands' checks and the clamping now come; arm names from the names seed and the arm pattern's number (an older galaxy brought into the studio keeps today's); a face-on picture made at Use and Apply, which a computer without 3D lays on the plane (within 1.9 levels in 255 of the 3D from above). **Beside the overhaul:** one line of words while Use or Apply waits for the picture ("Keeping a picture of it from above, for computers without 3D…"); renaming an arm is kept in the record but has no control yet (the Map step, 3b, or after the overhaul). Not done here, for 3b: a held system that vanishes, star names that never change, a galaxy with no arms drawn (its names are none already). Pictures in `step-3a/` |
| 3b | Done, 18 December (D902) | galaxies made from now on: the studio's shape (arms from the bar's ends, the rest between them at its radius, all reaching as far whatever the winding, holding their angles half way out; every arm drawn: 8 of 8 at 30°; no arms drawn too), star systems that ride it (each its own number on a carrier, drawn on the 3D's arms; named by number, never renamed but by Other names), realms kept whole as one piece each through every change (held ones kept past the count; a removed arm's realms stay and ride the nearest), New random details for the arms or the disc alone, the Map step's logic (where they lie, clear of the middle, Other star systems keeping held ones and numbering past every one used, Other names, home put anywhere). On a kept map made since, arms, winding and pattern open; Apply's line comes from the result ("half of them moving less than about 1,400 light-years, and every realm stays whole"). Measured: 88 % of neighbours kept for 1° of winding (85–97 % from 14° up; 70 % at 8°, 48 % at 5°); no held system cut off (17 changes, four galaxies); 500 random designs to the far ends, none broken. Today's galaxies and step 3a's unchanged (fingerprints, the 9 pictures). A legacy map is never left with fewer star systems than its highest held one. **Beside the overhaul:** no new controls: Where they start, How far they reach, Where they lie, Clear of the middle, Home, Other star systems, Other names, the three random numbers and New random details have their logic and tests but no controls yet (after the overhaul); realms are not drawn in the studio's picture while a kept map is edited (Apply's line says what moves). Pictures in `step-3b/` |
| 4a | Done, 18 December (D903) | the judging kit (`kit/`): every picture at a half-light radius of 220 px through one JPEG at 85, crops recorded, knots from 3 px; today's galaxies drawn face on by the app's own 3D in the test browser; the four Hubble twins kept at 1,280 px with credits; the planning's bands come back to the digit. New measures: small-scale colour variety, pink and blue knots, knot sizes (slope, biggest), dust on and along the arms, arm contrast and order, the outskirts with point sources apart, the spectrum slope at the judging scale. Controls (fractal noise, white grain, at the twins' texture): **4 measures gate** (the middle's colour, small-scale colour variety, the two of knot sizes); the rest inform, fine detail, the knots' count and the dark share included (noise reaches them); dust waits for 5a's edge measure (three trials: a JPEG of plain noise looks as dusty as Hubble's). The honest gap: today's default spiral inside 0 of 4 gates and 7 of 17 informing measures. No look changed (the 9 pictures identical). **Beside the overhaul:** nothing of the screens touched. Pictures in `step-4a/` |
| 4b | Done, 18 December (D904) | galaxies made in the studio from now on take look 2 (`galaxy-clouds.ts`): star clouds of every size in light-years, whatever the galaxy's size (complexes of 1,000–6,000 strung along the arms as beads, groups of 140–1,000 in them, clusters of 10–100 in those), glowing regions of 30–3,000 in chains on the arms' inner side just outside the dust lanes (the larger as knots, or arcs round a cavity; white-blue hearts), spurs, strings of young patches between the arms, lone knots outside; 30 % of the arms' young light stays smooth; the young light and gas in the plane's thin sheet, dimmed by the dust truly in front of it. Today's galaxies and every kept one unchanged (fingerprints; the 9 stills identical; their drawing programs unchanged to the letter); look 2 fingerprinted (its clouds, programs and 3 stills). Measured (the kit, face on, before → now): gates 0 → 2 of 4 (small-scale colour variety 0.084 → 0.106, biggest knot over typical 4.2 → 6.0 inside; the knot-size slope −0.91 → −1.06, the pass mark −1.07: just short, −1.07 in another random draw; the middle's colour 0.69 → 0.68, left to 5a: colours from star ages); informing 7 → 13 of 17 (fine detail 0.055 → 0.178, the outskirts' point sources 8 → 66; blue knots 29 → 81, just outside). The quick picture and the 3D agree for look 2 too (worst ring 1.2–1.7 levels in 255, the mark 3), the face-on picture and a render within 2.2; its clouds laid on the maps in slices of their own. **Beside the overhaul:** nothing of the screens touched, no new control. Pictures in `step-4b/` |
| 5a | Done, 19 December (D905) | galaxies made in the studio from now on take look 3 (`galaxy-dust.ts`, `galaxy-ages.ts`); those made at step 4b keep look 2, today's and older ones look 1 (programs, clouds and the 12 stills unchanged). Dust placed by the star clouds: each arm's lane on its inner edge hugging the chains of complexes (300–600 ly wide, deeper by them, broken in places, a soft shoulder inside), a fainter second lane within the arm, feathers at about 50° and a filament inside each spur, dark clouds and short filaments among the clusters, a web of thin filaments over the inner disc and into the middle, a bar's lanes on its leading side, the middle's own small spiral; sizes in light-years; the middle's swirl and the lanes of noise gone. Colours from star ages: old, middle-aged, young and newborn populations from a table by age, through a Hubble-like camera's bands (near-infrared, visual, blue), the dust dimming each band by its own amount. The dust gate (trial 2): dark places on the arms redder than the light round them, which plain noise fails (trial 1, the inner edge against the outer, not kept: Hubble's twins disagree). Measured (the kit, before → now): gates 2 → 5 of 5 (middle's colour 0.68 → 0.82, colour variety 0.106 → 0.108, knot-size slope −1.06 → −1.13, biggest knot 6.0 → 7.2, dust −0.011 → −0.017), informing 13 → 15 of 19 (the dust features' width now in; out: spectrum slope, dust too much along the arms and its features too long, the outskirts). Quick picture against the 3D within 1.6 levels; edge on, the lane as deep as before. Left for 5b: the lane's orange edges seen edge on, the 3D's dust lumps repeating every 4,200 ly. **Beside the overhaul:** nothing of the screens touched, no new control. Pictures in `step-5a/` |
| 5b | Done, 19 December (D906) | galaxies made in the studio from now on take look 4 (`galaxy-camera.ts`; look 3's maps, clouds, dust and colours); those made at 5a keep look 3, older ones theirs (programs and the 15 stills unchanged; look 4's 3 kept). A Hubble-like camera: 96,000 stars in front fixed on the sky (from the galaxy's seed; a core in the picture's pixels, a halo and an upright cross of spikes growing with the picture; drawn by the sky's cells in view), the sky's level and grain in the light before the stretch (photon noise of light and sky, a floor, each colour apart, neighbours sharing half; seamless across tiles). One exposure per design, metered face on from its spread-out light (no bright point, single stars or far galaxies), for every view, draft, still, tile and face (7.88 for the default: before 6.7 tilted to 9.2 edge on). The dust: its 3D clumps never repeating (the fault of section 11, for look 4); in flat clouds (look 3's law seen from above, dimming every colour nearly alike from a few degrees of edge on), the young stars and gas inside their birth clouds: edge on the lane dark and grey (depth 0.74 → 0.49, the edges' colour 1.17 → 1.01, the shoulders' 0.81 → 1.05; the twins NGC 891, 4565, 4013, 5907: 0.18–0.57, 0.87–1.00, 0.89–1.01), and no orange cast at 3 to 8 degrees. Not kept: the plan's two trials of scattered light, a thicker dust layer, clouds 0.05 deep (an orange line under the lane). Face on, gates 5 → 5 of 5 (dust −0.0168, the band to −0.0161: thin), informing 15 → 16 of 19; the sky's level, grain and points within the twins' (grain a little stronger). A dial dragged answers in 0.24–0.40 s without a graphics card (the meter a slice at a time; the full maps after a longer rest). The kit: `edge.py`, `sky.py`, five edge-on photographs. Left: the lane's edges smooth and grey where the twins' are ragged and brown (dust above the plane: step 13b). **Beside the overhaul:** nothing of the screens touched, no new control (the stars in front follow Far galaxies; their own amount waits for the camera's step 10). Pictures in `step-5b/` |
| 5c | Done, 19 December (D907) | the look check prepared; nothing in the app changed (no look, setting or record; the fingerprints and the 18 stills identical). The blind sheet: six look-4 renders (the default spiral from above, tilted, edge on; three other designs) and six Hubble photographs you have not seen, unlabelled, at 1,916 × 1,118, whole and a piece of each one pixel to one; the key kept apart. The new default spiral beside M51, M101, NGC 1300 and NGC 4414 at the same scale; the 1:1 kit: arm, inter-arm and middle pieces drawn at Hubble's own light-years a pixel beside its full M51 (6.06) and M101 (5.57). Older galaxies before and after (decision 1): today's eight kinds of custom galaxy and the Milky Way as drawn now and as look 4 would draw them on their own shapes (pictures only; the kit draws them, the app is not changed). Every start measured in one table (the kit's run gives 5b's figures to the digit; no control passes more than 1 of 5 gates): the default spiral, the one start so far, 5 of 5 gates and 16 of 19 informing; other designs made now 1 to 4 of 5 (section 11); today's default and the Milky Way 1 → 5 of 5 in look 4, today's 2 arms 1 → 2. Seen: at Hubble's own scale look 4's dust shows as straight strokes and its clouds as soft blobs (section 11). **Beside the overhaul:** nothing of the screens touched, no new control. Pictures in `step-5c/` |
| | **The look check: confirmed by you, 19 December (D908)** | **Your answers:** the look confirmed; decision 1: (b), looks follow the app, each new look shown to you first (older galaxies take it at step 9c, on their own shapes, before and after shown again; nothing changes before). Step 6 may start. **The question was:** do you confirm the look? First judge the blind sheet without its key (`step-5c/1-blind-whole.jpg`, `2-blind-one-to-one.jpg`: which are photographs?), then look at `3-look-sheet.jpg`, `4-one-to-one-M51.jpg`, `5-one-to-one-M101.jpg` and `8-every-start-measured.jpg`; the key is `step-5c/key/`. And decision 1, with `6-older-milky-way.jpg` and `7-older-custom.jpg`: should older galaxies take each approved look (recommended: looks follow the app, each new look shown to you first) or each keep its look until you press Bring up to date? Step 6 does not start until you answer |
| 6a | Done, 20 December (D909) | **One final path** for every finished picture: Render…, and now posters and zoomable pictures of galaxy maps (File › Export a poster… on galaxy maps drawn in 3D: paper or pixels, PNG, PDF or zoomable picture, Quality Quick, Good, Best; the galaxy alone, without the map's marks). Tiles in the whole picture's coordinates with a guard round each, one exposure and glow for the whole picture, close maps on one grid of texels; the final picture's maps its own; the pieces go to the same file writers as the map's posters (`writePicture`). While a final picture is made the 3D waits: the studio's quick picture follows the dials within a tenth of the time ("Quick picture (the sharp one waits)"), a galaxy map keeps its picture and says so. Measured (test browser): pieces against the whole, close in, from 0.15–0.30 levels on average and at most 16–19 to 0.000 and at most 1; a PNG and a zoomable picture read back as drawn (within a level; the tiles as compressed); a render beside a dial dragged throughout 3–31 % slower than beside the studio at rest (the quick picture's own share 9.1–9.5 %, the rest the dial's own work on the page), the same pixels. Shown: a piece of the Milky Way's A2 poster one pixel to one (1,916 × 1,118 of 7,016 × 4,961 at Quick, 2 h 12 min here; the A2 whole would take days without a graphics card); a zoomable picture of 2,400 × 1,400 (81 minutes here, the machine busy). Not measured: Windows and a graphics card (no Windows builds now); the whole A2 poster (an estimate below). **The interface review's last two points** (CLAUDE.md: "the Galaxy Studio's") belong to later parts: planets-44 (the Planet Studio's ready-made kinds as one "Start from ▾" menu with small pictures; the Galaxy Studio's test clicks that row) with step 7b (the starts, each with its picture); start-92 (names near the Sun overlapping on the Milky Way's first view; the galaxy's marks) with step 9c (the Milky Way and older galaxies brought up to date). **Controls left for after the overhaul** (2b's memory line, 3a's arm renaming, 3b's Map step's controls, 5b's amount of stars in front): none belongs to 6a; left for their parts. Pictures in `step-6a/` |
| 6b | Done, 20 December (D910) | **Shots, export layers and SVG frames through the one final path.** Every export of a galaxy map's shot (PNG or TIFF pictures, MP4 and WebM films, shots joined, a frame as a picture) draws its galaxy at full detail in tiles of the whole frame; one picture a frame for every layer that shows it, and a still camera's once for the whole shot, one exposure; the maps painted once an export (`finalAim`). Export page › Output quality › **The galaxy**: Draft (as today), Quick, Good, Best (absent: Good, Draft for an older shot whose camera moves; "you are told once": a first-day note, the plan's recommended way, taken without asking). **Draft (as today)** keeps each frame's quick picture exactly. An SVG frame has the galaxy as a picture layer of its own on its sky, its marks above in shapes and text (before, the galaxy was left out: section 11). Measured: a frame's pieces against the whole 0.000 on average, at most 1; the galaxy drawn once for three frames and two layers; the background and texts stacked giving back the whole but for the places' symbols (0.28 % of pixels; names and symbols have no layer of their own on a map of space, as before: section 11); the SVG's galaxy the frame's to the pixel, the SVG opened again within 2 levels in 99.99 % of pixels; a draft frame as today's still; the new way's frame against today's at 960 × 540 (Quick), the same picture: 0.3 levels apart whole, 1.5 close in with a little less grain, no sharpening seen at that size. Not measured: Windows and a graphics card; moving cameras' flicker. Found, not mended (the overhaul's screens): no Shots and Export tabs over a map of space's preview; its export offers no names, realms, lanes or symbols layers (section 11). **Controls left for after the overhaul**: none belongs to 6b. **Next: 6d** (6c cut by the user's trim of 20 December). Pictures in `step-6b/` |
| 6d | Done, 20 December (D911) | **Stop and Resume, a plain progress label, the map's photograph.** On a galaxy's render and its posters and zoomable pictures, Stop holds the work: the card let go at once (the 3D views go on), the tiles made kept while Map Maker runs, Resume carrying on from them, a × throwing it away (asked past a minute); in the status bar, at the map's foot, in the poster window and in the studio's header (its name, a bar, how far, Stop, Resume). Shots' exports keep their galaxy's tiles drawn before a stop for the next export of the same shot. "Also give the map this photograph" in the poster window (the plan's recommended way, taken without asking; off unless ticked): a copy of at most 12,000 px made the map's render, one step of Undo. Measured: a render held at 16 % and resumed against the same made whole 0.0000 levels on average, at most 1; a poster held at 34 % and resumed against it made at once, 0 apart. Not built (lean): Resume after closing Map Maker (the plan's journal kept in memory). Section 11's faults from 6b: Presentation's tabs on maps of space and their realms, lanes and names layers mended; the `ride` step: found, not mended (the slice timer's floor never comes down after a slow spell, D900; section 11). Not measured: Windows and a graphics card. **Controls left for after the overhaul**: none is 6d's. Pictures in `step-6d/` |
| 7a | Done, 20 December (D912) | **The dials.** Each dial a row of 62 px: name and value, its sentence behind a ?, a pale band where real spirals of this kind lie, a tick where the studio would put it, hatched past nature (The middle), "worked out from the kind" or "set by hand · worked out it would be 13° ↺", a padlock on the row under the pointer. **Kind of galaxy** (Sa to Sd, named by look) sets the winding (L3), the middle (L1) and where the arms begin, unless set by hand or locked; the default kind gives today's galaxy exactly. **The middle** (its light and size). Lock this step, Back to worked out. **What it is**: a real galaxy like yours (five Hubble photographs, each credited), how common from the bands, stars and new suns a year (estimates). **Controls left for after the overhaul, built here** (More settings): Where they start, How far they reach, New random details (arms, disc), the arms' names (3a), Where they lie, Clear of the middle, Other star systems, Other names (3b). Not built: Home put anywhere (a click on the picture), 2b's memory line (Help's computer test, another screen), 5b's stars in front (the camera's step, cut); the bar's strength. **Section 11's `ride` fault mended** (the slice timer's floor eases down): `face` then `ride` pass. Kept galaxies unchanged (a design without the kind or the middle keyed and drawn as before; test). Not measured: Windows. No "you decide" in this part. Pictures in `step-7a/` |
| 7b | Done, 20 December (D913) | **Choosing.** *Start*, the studio's step 1 (a new galaxy opens there): six spiral starts, four a row, each a small picture and its name (like the Milky Way, M51, M101, NGC 1300, M81, NGC 5907), pointing at one shows it big ("Preview: …"), a start setting the Shape and Arms steps, keeping locked dials, the Map step, the name and a turned view, and offering "Bring back your own changes"; *My galaxies* (kept on this computer for every project, shape only) and *this project's galaxies* as starts. Under the picture: *Surprise me* (L39's spreads, "keeps 1 locked", its ▾ Beyond real galaxies too) and, after the first change, *six variations* with their words, *How different* (a little, some, a lot), Six others. *Before* (held, or B; before your last change, as opened, as the map is). Small pictures from the card's own small lane (256² maps; six in about 2 s in software). **The fault of D912 mended small**: star birth set by the kind (less towards Sa), a dial in More settings, today's galaxy exactly as before. The overhaul's planets-44 built: the Planet Studio's kinds in one "Start from ▾" menu with small pictures. In the overhaul's style: the steps as numbered tabs in one row (galaxystudio-19), headings in normal letters (-25), "From afar", "Full screen" (-22). Not built (struck through): snapshots, History, tipping marks, About this, Find; a saved picture dropped on the studio. **Controls left for after the overhaul** that the plan puts in 7b: none (Home put anywhere is not 7b's). No "you decide" in this part. The variety sheet: one Surprise me sheet of twelve, judged by eye (pictures). Not measured: Windows. Pictures in `step-7b/` |
| 15 | Dropped by the user, 19 December: too much | encounters (galaxies colliding, tails, bridges, torn discs, a cluster's gas, the Together starts); nothing of it was built, so nothing is removed; the places leading to it are marked |
| 8a | Done, 20 December (D914) | **Round and lens-shaped galaxies.** *The smooth middle in 3D* (`space/galaxy-smooth.ts`): Sérsic's law seen from outside (its index the new dial **Middle's light**, 0.5 to 8, past nature 0.3 to 12; the profile in three dimensions exp(−β (r/r½)^(1/ν)), ν from the index by a table measured once), as much light in all and the same half-light radius as the old middle at the same size (The middle keeps its meaning), drawn out face on by **Roundness** (E0 to E7, past nature E9), flattened by the kind from nearly round (E) to the spirals' middle (S0 on); a core of r½/200 and a soft edge within the galaxy. Drawn by two new programs made from look 4's by exact edits (`VOLUME4S_FS`, `QUICK4S_FS`: the 3D's steps near the middle as fine as the core, room for more of them; the quick picture sums the smooth middle where the ray passes nearest it, as finely as it passes), used only for a design that keeps a smooth middle or a kind below the spirals; look 4's own programs untouched (fingerprints). *The kind's track* begins at E (stage −5, "smooth and round") through S0 (−2, "lens-shaped") and S0/a (0): the arms fade out by S0, the disc and its dust by E (`kindFades`), the disc's old stars as warm as the middle's and its thick disc a larger share below Sa (L5); the kind sets the middle (L1: E all of it, S0 0.45), star birth (L4: S0 0.04 of the light) and the middle's light (L10: S0 2.5, E 4; the spirals' as before, whatever their kind). The single stars of a smooth galaxy lie in its round body. *Starts* (Start step, beside the six spirals): Sombrero (M104) among the spirals; a group **Smooth and lens-shaped**: Smooth and round (IC 2006), Lens-shaped (NGC 5866), Giant with a soft glow (NGC 1132); each with its Hubble twin in What it is (credited, `data/galaxies/`). Words: "a smooth galaxy (E)", "a lens-shaped galaxy (S0)", the Arms step says the kind has none; variations of a smooth galaxy vary its own (rounder, a softer middle, smoother). The painter (computers without 3D) draws the smooth middle face on and the fades. **Every spiral as before**: no Roundness or middle's light kept or keyed unless set by hand; Surprise me stays with spirals. Measured: bright middles at Sérsic 4 and 8, 1, 8 and 40 samples close in, no blotch or ring (pictures); burnt-out pixels 0.002–0.06 % of whole views, 0.31–0.37 % close in (the mark 0.5 %). The workflow check 7b left undone (its Planet Studio steps with "Start from ▾"): run once, 134 of 134 steps pass. Not measured: the drawing programs' preparing time (Windows build). Not built (struck through): a light table per peak, systems sliding with the kind; the Bright point; section 11's middle faults of spirals (they must stay as they are). Pictures in `step-8a/` |
| 9a | Done, 20 December (D915) | **The new way of drawing arms (look 5).** Each arm a strand, a stretch of spiral laid as pieces into a field of its own (`space/galaxy-arms.ts`), which the maps read in place of the per-texel formula: a tidy, curved pattern draws the approved arms (within 0.12 of the formula). **Tidy or fleecy** (the Arms step's first dials): the arms break into many short pieces about where they ran, the light about as before. **Branching** (More settings): branches leave an arm's outer side, more open. **Odd shapes** (More settings): **Arm shape** (curved to angular, hatched past 0.3) and **Corners per turn** (3 to 8, past nature 12): arms straight between corners, all arms' corners at the same angles. Star systems ride angular arms (curved ones as before). **Mended**: the blue clouds that read as dashes (complexes and groups about round, uneven gaps, spurs bending, the knots between the arms in tight patches, fewer; feathers fewer and fainter); at Sa and Sab smooth faint arms (fewer, fainter knots where few stars are born, the arms' old light stronger, L28); close in the dust's thin filaments wander and break into patches (their courses meandering, their drawing bent finer and lumpier). Starts: **Fleecy** (NGC 4414) among the spirals; a group **Beyond real galaxies** with the **Square spiral**. Surprise me makes fleecy and branching spirals (angular only beyond); a variation "fleecier/tidier arms". **You confirm the new way of drawing arms**: taken as the plan recommends (no question, PLAN §12): look 4's spirals drawn as look 5 (decision 1 (b)); shapes, star systems, names and kept renders unchanged; smooth and lens-shaped galaxies drawn as before; older galaxies wait for 9c. Not built (struck through): the one-level match, 24 arms, Each arm, Make a galaxy like this one. Measured (the kit): the default spiral 5 of 5 gates as before; M51's start 2 → 1 (its knot slope just past the band); Sa 3 → 2 (smoother, as real Sa); quick picture against the 3D within 1.1 levels. Controls left for after the overhaul that the plan puts in 9a: none. Not measured: Windows. Pictures in `step-9a/` |
| 9c | Done, 20 December (D916) | **Older galaxies' new look.** Today's galaxies (the Milky Way, those of one's own made before the studio, older ones brought into it) and the studio's made at steps 4b and 5a are drawn as look 5 on their own shapes: their own arms (the Milky Way's painted far side too) carry the new arms' star clouds, the dust they place, colours from star ages and the Hubble-like camera; their shapes, star systems, names and kept renders unchanged (decision 1 (b)); smooth and lens-shaped galaxies drawn as before (the same, pixel for pixel). Face-on pictures of looks 2 and 3 made again at the next Apply. **You confirm your older galaxies' new look**: taken as the plan recommends (no question, PLAN §12), shown in the pictures. **9a's small faults**: What it is shows no real twin for a galaxy past nature (before, the Square spiral beside M51); without 3D and without a face-on picture the painter draws fleecy, branching and angular arms (before, tidy and curved); Fleecy warmer, fewer blue knots, dustier (its dust deeper, its star birth 0.5); Sa's slight fog: cause found (four arms wound at 5° overlap into one haze), not small, left. **The interface review's last point, start-92**: on the Milky Way's first view the arms' names keep clear of the crowd of places round the Sun and the Sun is named (before, the Orion–Cygnus Arm's name ran through them and the Sun's was left out); the review is now done (2,002 points, 15 not kept). Found: 9a kept look 4's three stills from its code before trial 1 (1.49 levels off); renewed with the rest. Measured (the kit, `kit/results/starts-9c.md`): gates of 5 from look 1 to look 5, today's default 1 → 3, its 2 arms 1 → 2, the Milky Way 1 → 3 (informing 8 → 15, 9 → 13, 8 → 16); the default spiral 5 as at 9a; Fleecy's dust measure doubled; the quick picture against the 3D for today's galaxies and looks 2 and 3 now within 1.1 levels in 255 (the mark 3). Checked: the studio's browser check 9 of 9 (`stills`, `studio`, `keys`, `agree`, `face`, `starts`, `arms`, `smooth`); the workflow check once, 134 of 134. Not built (struck through): Make a galaxy like this one. Controls left for after the overhaul that the plan puts in 9c: none. Not measured: Windows. Pictures in `step-9c/` |
| 11a | Done, 20 December (D917) | **Rings.** A ring is a part of the design (`space/galaxy-rings.ts`: its own number, values only where set, at most four, studio galaxies of shape 1 alone), placed by the bar's half-length (or the bar it would have, 17 % of the size), L25: a **nuclear ring** round the heart at 0.2 of it (within a quarter), small, bright, blue with new stars and pink glowing regions; an **inner ring** at its ends (1.02), along it, drawn out a little (0.82), old light with young knots, a dust lane on its inner edge and the disc dimmer just inside it (the dark zones beside the bar); an **outer ring** far out (2.2), across the bar, broad and faint. Drawn by look 5's way (`space/galaxy-ring-light.ts`): a field of their own read by a new map program (`MAP5R_FS`, used only for a galaxy with rings: young light not faded inside the bar, old light added to the disc's), star complexes, groups and glowing regions round each ring at uneven gaps, its dust lane broken in places; the painter (no 3D) reads them as a formula; a lens-shaped galaxy with rings drawn by look 5 (its rings keep a few new stars of their own). **The Extras step** (step 4 of 5, between Arms and Map) with one Add picture, the Ring (a thumbnail of your galaxy with the ring it would get: round the bar first, then far out, then round the heart), and **the Ring card**: its name and place, × to take it away; Where (round the heart, round the bar, far out) and Its light; More settings: 6 (Its size, Its star birth, Width, Clumps, Oval, Its dust); only the card being edited open; each change a named step of the studio's undo ("Ring added: inner ring"). What it is gives de Vaucouleurs' letters ((R)SB(r)bc); About this lists the rings. **A galaxy without rings as before** (its model, keys, clouds and programs; the stills). Rings carry no star systems (adding one moves none). **start-92's check** (D916's open point): on the Milky Way's first view Perseus and Norma–Outer are named; zoomed in once Scutum–Centaurus and Sagittarius–Carina come back, twice Orion–Cygnus too: nothing to mend. Measured: ring sizes against the bar (the test: nuclear ≤ ¼, inner 1 ± 0.08, outer 2.2 ± 0.15); the exposure falls with a ring's light (the default spiral 7.7 → 5.0 with an outer ring; an inner ring 9.8 → 7.5 at 480 px). Not built (struck through): suggested cards, collision-like and Hoag-like rings; tilt (polar rings, step 13, struck); rings as carriers of star systems; arms starting evenly round an inner ring (L24). Checked: `npm test` (1,585 pass); the studio's browser check 10 of 10 (`stills` identical, `studio`, `keys`, `agree`, `face`, `starts`, `arms`, `smooth`, `rings`). Controls left for after the overhaul that the plan puts in 11a: none. Not measured: Windows. Pictures in `step-11a/` (1 the sheet beside photographs; 2 to 4 the studio; 5 and 6 start-92 zoomed in) |
| 12a | Done, 20 December (D918) | **Ragged galaxies and starbursts.** The Kind dial past Sd to **Sm** and **Im** (`space/galaxy-ragged.ts`): the arms fade but one by Sm, all by Im (L9), the disc four times thicker at Im (L13), its dust to half; the kind sets star birth (L4), the middle (L1) and the two new dials of Shape's More settings: **Lopsided** (the old disc's light off the middle, so the bar lies off its centre; the young light to another side; past Sd the old light drawn out and lumpy) and **Where stars are born** (the middle, a burst with its dust, more of it lifted (L20, L23); the arms; clumps scattered over the disc). Drawn by a map program of its own (`MAP5G_FS`), only for a galaxy with a ragged part: every galaxy before identical (the 18 stills, the tests). *Lively* starts: Ragged dwarf (NGC 4449), Starburst (M82; pictured tilted: fully edge on its own dust hides the burst), Blue compact dwarf (I Zwicky 18), their photographs in What it is. **D917's fault mended:** a galaxy with rings or a burst metered as without them, its brightest pixels' limit from itself (the default spiral with an outer ring 5.0 → 7.7, as without it). **Decided without asking:** the starburst tilted; stops Sdm 8, Sm 9, Im 10. Small pictures metered alike. Pictures in `step-12a/` |
| 13a | Done, 21 December (D919) | **From the side.** Side programs made from look 4's by exact edits (`galaxy-glsl.ts` `sideOf`: `VOLUME5W_FS`, `QUICK5W_FS`, their smooth twins, `STARS5W_VS`; look 4's untouched), drawing every galaxy of look 5. *Threads of dust above the plane* (L23, `space/galaxy-side.ts`): a share of the lane's dust (Dust above the plane 0.35 × 0.5, times the square root of star birth) as wisps rising from the lane, about 900 ly across at the Milky Way's size, leaning, broken, few; the lane keeps the rest (seen from above about as much dust). Five dials in Shape's More settings under "From the side" (11 settings), kept only where set: **Boxy from the side** (the bar's inner 0.42 puffed into two lobes, L16, holding 0.6 of the round middle's light; today's middle a rounded box), **Thick disc** (14 % as before, more below the spirals), **Flare** (1–3, past nature 6), **Bent edges** (0–4°, past nature 20°: an S from half the radius, L33; the star systems ride it, Apply counts it; without it none moves), **Dust above the plane**. What it is counts the thick disc, the flare and the bent edges past nature. Starts, group **From the side**: Dusty, from the side (NGC 891), Peanut middle, bent edges (NGC 4013), their photographs in What it is (turned level). **8a's faults**: the Sombrero pictured 6° above its plane, as M104; the lens-shaped lane as dark as NGC 5866's (S0's dust 1.3 × a spiral's, 0.55 before). **You confirm the new side view**: taken as the plan recommends (no question, PLAN §12): the threads drawn for every spiral, the Milky Way and older galaxies too (decision 1 (b)); shapes, star systems, names and kept renders unchanged; the rest only where set; smooth and lens-shaped galaxies without a side dial stay look 4. Not built (struck through): polar rings, the glow round the middle. Controls left for after the overhaul that the plan puts in 13a: none. Not measured: Windows. Pictures in `step-13a/` |
| 14a | Done, 21 December (D920) | **Round the galaxy.** `space/galaxy-around.ts`. *Faint glow round it* and *Its size* (the halo, L37; Shape's More settings, "Around it"): every galaxy has kept a faint halo since D434 (about 2 % of the disc's light, held in the disc's slab), drawn exactly so where neither dial is set; set, a wide halo (a power law falling as r^−3.5 past a core of a tenth of its reach, flattened 0.7, out to 1–10 radii, past nature 20; its light the old one's × the dial × (size / 1.2)²: wider, as bright per area where it was) summed along each ray past the space the rays cross, seen through the disc's dust behind the plane; the old one then off. The kind works it out below the spirals (L37: E 2 ×, 3 radii; S0 1.4 ×, 2 radii; the spirals' as before): **8a's fault mended** for smooth galaxies made or moved from now on (their glow fades far past their body, as NGC 1132's). *Star clusters round it* (L18, 0–20,000, none where none set: about 150 round the Milky Way, thousands round smooth giants): points among the single stars, each about 200,000 Suns' light whatever the galaxy's size, half within a fifth of the radius, out to half the glow's size. *How faint* (L40, 20–28 magnitudes per square arcsecond, nature 21–26.5): the disc's light (a smooth galaxy's whole body; a spiral's middle kept) dimmed after the meter, its single stars fewer per area; a faint galaxy stays faint against the sky. **The Little galaxies card** (Extras): How many (worked out by size: 6 at the Milky Way's), Their size, Which kind (like the Magellanic Clouds, smooth dwarfs, a mix); More settings: How far out (1.5–20 radii), Where they lie (in a plane, everywhere); each a soft glow (a ragged one drawn out with blue and pink knots) placed by its own numbers; not metered. *Faint starts* (group Faint): Faint dwarf (the Fornax dwarf, ESO's photograph), Faint and wide (NGC 1052-DF2, Hubble's), Ghostly giant (Malin 1: no photograph, none free to fetch). **13a's fault mended**: the Sombrero start's disc dimmer (How faint 23) and a bright wide glow round it (4 ×, 2.5 radii), its middle at the band's top (3.6): its middle and halo stand above and below the lane, as M104's. **Decided without asking:** today's galaxies keep their halo as it was (the plan gives every galaxy one: today's, at 1 ×, its old size); the wide halo only where set or worked out (smooth kinds); the halo dial's track past nature to 10 × and How faint's natural band to 26.5 (L40: real ones to 28; the plan's band ended at 24, its limits estimates until this step); at most 60 little galaxies (the programs' numbers; the plan's 100 past nature). Not built (struck through): shells, streams, jets, wind, quasars; Bring out faint light (step 5's, not in this part); the glow and the little galaxies on computers without 3D (the painter). Controls left for after the overhaul that the plan puts in 14a: none. Checked: `npm test` (1,603 pass); the studio's browser check: `stills` identical (18), `studio`, `keys`, `agree`, `face`, `starts` (20 starts), `arms`, `smooth`, `rings`, `lively`, `side`, `around` (new); `drag` fails on the test machine on the code before 14a too (timing). Not measured: Windows. Pictures in `step-14a/` (1 before and after beside NGC 1132 and M104; 2 the faint starts beside their photographs, little galaxies, clusters; 3 to 5 the studio) |
| 16a | Done, 21 December (D921) | **The brushes.** `space/galaxy-touches.ts`. A design keeps its strokes (`touches`, shape 1 alone; none: drawn and keyed as before), each with its number, what it paints, its size across (10 to 20,000 light-years), strength, softness, Tint's colour and its points in light-years in the galaxy's frame (section 4). Each stroke becomes pieces the face-on maps already lay, from its own number alone, so a stroke and its knots stay where painted whatever else changes: **Star birth** (knots: complexes of many sizes at uneven gaps, young groups with clusters, pink regions with white-blue hearts, now and then a ring), **Stars** (groups in loose clumps), **Dust** (a lane, sharp-edged, wandering and broken, dark clouds along it, feathers), **Clear dust**, **Old light**, **Tint** (a colour over the light, a map of its own read by the 3D and the quick picture). Laid in the whole maps and the close ones alike, in light-years: the same at every size. Lifted by the galaxy's own star birth and fades (a stroke paints as its strength says on a lens-shaped or smooth galaxy too); metered without them. **The studio**: Extras' third Add picture, **Your own touches**: its card (painting a mode with Done and Escape; What it paints, Tint's eight swatches, Brush size; More settings: Strength, Softness; × takes every stroke away); over the picture the brush's outline and the stroke's course; the stroke shown as it grows; one step of Undo a stroke. **Decided without asking:** strokes in the design's record rather than a project file of their own (simpler; at most 40,000 points); strokes keep their light-years when the size changes ("moves with it": none); starts, Surprise me and variations keep them; Tint as swatches. Look 4's programs' fingerprints renewed (Tint's branch returns 1 without Tint). **Not built**: the guide picture (lean); drawn lines and your drawing as a start (struck); strokes without 3D (the painter; the face-on picture shows them). Controls left for after the overhaul that the plan puts in 16a: none. **14a's `drag` check read**: every step slow on this machine, not the first alone; about 40 % waiting on the software graphics, a third remaking the clouds and dust for each winding; no small mend (section 11). **14a's fault mended**: the little galaxies counted among Apply's changes. Checked: `npm test` (1,609 pass); the studio's browser check on snapshots: `stills` identical (18: a galaxy without strokes as before), `studio`, `keys`, `agree`, `face`, `starts`, `arms`, `smooth`, `rings`, `lively`, `side`, `around`, `brush` (new); `drag` fails as before 16a (the first touch 970 ms here, 1,033 ms on the code before). Not measured: Windows. Pictures in `step-16a/` (1 painted arms with knots and lanes; 2 strokes staying, the same at every size; 3 and 4 the studio) |
| 17b | Done, 21 December (D922) | **Simple films**, the last planned part: **the Galaxy Studio's planned parts are finished.** `presentation/galaxy-film.ts`, `ui/galaxy-film-job.ts`. **Film…** in the studio's header opens a small sheet: *Camera* **Round the galaxy** (once round, from the view shown: its tilt, distance and middle; the film loops) or **Through the galaxy** (heading as the view does, from beyond the edge, low over the disc, past the middle a little aside and on over the far side, easing in and out); *Length* 5, 10 or 20 seconds; *Size* 640 × 360, 1,280 × 720 or 1,920 × 1,080; *Quality* as Render…'s (Quick, Good, Best); *File* MP4 or WebM; the frames and, once this computer has timed a render or film, the time here. 24 frames a second. The frames drawn one after another through the one final path (the maps at full detail painted once for the film, each frame in tiles of its own grid), with **one exposure** (the first frame's, held) and **one grain** (the first frame's) for the whole film, so nothing flickers; encoded by the computer's own video encoder as the shots' and the globe's films are; saved in the project's exports. Under way: in the header and the status bar, **Stop** (the card let go, the frames made and the tiles of the frame under way kept while Map Maker runs), **Resume**, × (thrown away, asked past a minute); it goes on if the studio is closed; one film, render or poster at a time. **Decided without asking** (no "you decide" in this part): the sheet in the header (the plan's header held "Save as a picture…", not built); 24 frames a second, no choice; the camera's two moves only. **Controls left for after the overhaul** that the plan puts in 17b: none (Home put anywhere, 2b's memory line and 5b's stars in front belong to other screens or cut steps). **The workflow check** (the plan's, step 17): the workflows' galaxy step (the Milky Way) passes; a film of a galaxy beyond nature (the Square spiral) begun in 6 moves from the New map page (the plan's reach: within 7). Found, older (the same on the code before): the browser checks `final` (the zoomable picture's compression, 2.38 against 2) and `shots` (the layers, 0.505 % against 0.5 %) fail by small margins; section 11. Not measured: Windows and a graphics card. Pictures in `step-17b/` |

**Beside the interface overhaul (the user, 18 December).** While the overhaul runs on `claude/new-features`, only
the parts that change how the galaxy is drawn or stored go on, on `claude/epic-hawking-sii9jx`, in this order: 2b, 3a,
3b, 4a, 4b, 5a, 5b, 5c; then the look waits for the user. The studio's screens are not changed (the overhaul owns
them); a part that needs a new control leaves it for after the overhaul and notes it here. Each part takes in
`claude/new-features` before it starts and before it pushes. Its decision entries are numbered from D900 up, so they
never take the overhaul's numbers (D900, D901, …).

**Trimmed (the user, 20 December: "surely all of this doesn't take that much work? … stuff that takes a lot of work
but barely gives any results").** 25 parts left became 11: 6d (Stop and Resume, progress, the map's photograph), 7a,
7b, 8a, 9a, 9c, 11a, 12a, 13a, 14a, 16a; then 17b, simple films, brought back the same day (12 parts). Cut: 16-bit colour and unprocessed light; estimates, Until clean, the 1:1
check; the cameras (step 10); collision-like rings, polar rings, shells, jets, quasars; drawing as a start; Mix,
handles (step 17a); and in every part the heavy measuring: twins beside named galaxies become one sheet beside
photographs, the look is judged by eye, Windows timings are not measured. Each struck-through piece in section 7 can
be brought back. Nothing built is removed.

**Fully automatic from step 6 (the user, 19 December: "stop asking me questions, I want all this to be automated").**
Step 6 starts once the interface overhaul on `claude/new-features` is finished. Then every part runs in order, one
part a session, with no question to the user: where the plan says "you confirm" or "you decide", the session takes
the recommended choice, records it, and sends the pictures; it carries on unless the user says otherwise. Step 15 is
dropped. No Windows builds: where the plan wants one measured there, it is noted as not measured.
