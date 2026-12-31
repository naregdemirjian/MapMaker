# Galaxy maps and the Galaxy Studio: decisions (D3000 to D3999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D3000. The rules: `docs/STREAMS.md`.

## D3075 (31 December 2026): what GitHub's Mac showed, and the Retina screen (L1)

**Why.** The one run on GitHub's Mac (`107af8c0`, as D3062's: an Apple card, shared with others), to be laid beside D3062's table "After". Pictures a second, dragged / brought nearer / turned / borders on their way / the date played:

| Design | One pixel, whole | 52,000 light-years | Retina, whole | 52,000 light-years |
|---|---|---|---|---|
| Luminous | 51/36/42/55/51 | 55/57/48/60/58 | 26/18/48/34/32 | 33/42/35/40/28 |
| Atlas | 58/59/56/58/49 | 52/57/54/59/57 | 26/25/51/32/24 | 20/28/37/46/33 |
| Photograph | 41/33/48/60/55 | 50/50/53/59/56 | 37/34/44/38/34 | 29/34/46/35/34 |
| Celestial plate (the Relief) | 57/48/50/53/55 | 57/59/59/58/52 | 21/29/39/31/26 | 26/38/33/36/31 |
| Antique chart | 52/51/58/59/54 | 57/60/60/60/59 | 24/33/43/29/18 | 35/35/35/32/29 |
| Command table | 60/60/45/57/48 | 59/60/58/60/52 | 31/24/33/34/32 | 23/33/21/35/24 |
| Route diagram | 55/58/57/60/57 | 60/58/52/58/58 | 36/32/52/40/32 | 33/33/35/41/37 |
| Schematic | 58/58/57/57/56 | 59/59/58/60/57 | 29/26/28/33/33 | 35/47/45/50/41 |

With one pixel to a point the new designs are as fast as the old (55 over all 80 numbers, 53 then). **At Retina they were a third slower** (33; 49 then).

**What it was.** Not only a busy machine. The same run moved the whole galaxy again some minutes later, twice: the second time 51 brought nearer and 54 turned (56 and 56 in D3062's run); but the first movement after a map had opened 31 (48 then).
- *The card was timed on full pictures.* D3062's last mend, made after its run and so never measured on a card, draws a map's first six moving pictures in full and waits for three of them, then for two more now and then. At Retina that is four times the pixels, and one picture in ten took the page 40 to 135 ms.
- *The new grounds are heavier*: 15 to 33 ms a picture at Retina there, 13 to 19 before (the Antique chart 30, now 19); so all but the Photograph go as kept pictures while they are moved.
- *The page's own work* for a moving picture went from 8 to 12 ms (one pixel: 5 to 10): the words of tables, dials and codes 2.6; in the Command table and the Schematic 2 to 2.4 (measured here) for finding where the values stand on the lines of light.

**The mend.** (1) On a card, a picture of more than 4 million pixels is never drawn in full to see how fast the card is: a quarter of it is, beside what is shown; the first time in one go when the map first rests, so that its first movement begins with the kept, sharp picture. (2) A rough ground (brought nearer, or turned close in) may take 8 ms of a frame there, not 13: about one pixel to a point while it moves. (3) Where the values stand is found by bearing in a list made once: under 0.4 ms.

**Measured here**, with a pretended card as slow as that Mac's (`kit/look.mjs`, `pretend`: now with a rate, its drawings waiting in a row): in a map's first movement at Retina seven pictures drawn in full before, none now; the page stood still 103 ms at the longest before, 26 now. With one pixel to a point nothing is changed but (3).

**Not known: how fast Retina is on a real card now.** That takes another run (`mac.yml`, `galaxy-map`, 35 minutes); the brief allowed one, and it is used.

**Left as it is.** The tables' words could be laid as kept pictures (the 2.6 ms): some 25 places in the eight designs.

**Checked.** At rest the Command table, the Schematic and the Atlas are what they were, at 52,000 light-years to the byte. All 3,247 Node tests (one new: a value's place found as a search through all points finds it), types, build, the map's browser test (16 of 16 steps).

## D3074 (31 December 2026): how fast the eight new designs move (L1)

**Why.** Richer, three of them had become slow where there is no graphics card: the whole galaxy dragged, the Atlas went from 40 pictures a second to 23, the Celestial plate from 49 to 28, the Antique chart from 32 to 18.

**What.**
- *The whole galaxy in sight*: beyond its edge there is nothing but the design's own colour or its paper (measured in the app: seven of the eight). So a map that moves now lays the galaxy's kept picture alone, moved, turned, nearer or farther: nothing is drawn anew at the edges and nothing copied. The Celestial plate's engraving goes on over the whole sheet (`beyond`): round its picture lies a rougher one of what is there, in which lines too fine for it are their mean tone.
- *Antique chart*: the net of wind lines was ruled twice through a round cut-out, 26 of a picture's 42 ms. Now each line's ends are worked out; the same to 4 levels of 255.
- *Atlas*: its four small figures were printed anew at every angle, 12 ms a picture. Now once, and laid turned.
- A shifted picture is copied and not blended: some 2 ms a picture in every design.

**Measured without a graphics card**, before this step and now, in the same hour; pictures a second dragged / brought nearer / turned:

| Design | Whole, before | Whole, now | 52,000 light-years, before | now |
|---|---|---|---|---|
| Luminous | 33/37/22 | 56/28/34 | 35/51/38 | 29/41/32 |
| Atlas | 49/45/24 | 33/23/23 | 45/52/38 | 23/28/24 |
| Photograph | 54/40/41 | 55/37/36 | 39/44/26 | 56/46/29 |
| Celestial plate (the Relief) | 40/39/24 | 44/25/22 | 33/51/37 | 30/44/31 |
| Antique chart | 31/34/18 | 47/25/25 | 29/43/32 | 26/33/27 |
| Command table | 36/37/25 | 45/31/26 | 33/39/30 | 32/40/29 |
| Route diagram | 45/33/22 | 56/36/35 | 44/37/21 | 34/43/25 |
| Schematic | 44/20/20 | 52/33/27 | 37/22/17 | 35/38/27 |

The same run differs there by a fifth from one time to the next. Slower than before: the Atlas (printed on paper that shows round it, and its borders dashed), and most designs a little when brought nearer.

**Left as it is.** Dashed borders take 7 to 10 ms a picture close in without a card, mostly for stretches that are out of sight; to leave those out each border's dashes would have to be counted along it, for some four pictures a second more.

**Checked.** Every design caught in mid-movement (dragged, turned, farther, nearer): nothing missing, no edge to be seen. At rest the pictures are what they were. All 3,246 Node tests, types, build; the map's browser test, with a new step for the panel (all controls there, single systems asked for and then found by the pointer, one step of Undo each, put back to the byte). That test found one thing to change in itself: it clicked a system that the Luminous design no longer shows in the whole view.

## D3073 (31 December 2026): three small things found on the other galaxies (L1)

- *Schematic*: the chart of what lies how far from the middle drew a round galaxy's last traces of dust and gas as tall spikes, for each curve was told "of the most there is". It now shows only what the galaxy has; its lower half is left out where there is neither. Its key stands over the charts, not on the curves; the bar's end and half the light are written apart; the scale goes to 10,000 where a middle is that bright.
- *Route diagram*: the app's label said "Rings every 20,000 light-years" over a map with a square grid of 10,000. It says "Grid lines every 10,000 light-years".
- *Antique chart*: a cloud of stars that lies alone is cut paler than one in an arm (it stood there as a smudge). Tried and left out: the arms cut by the light 2,600 light-years round: one heavy ring, no arms.

**Checked.** The three galaxies whole, the Antique chart at 52,000 light-years too, the label in the app's window; 139 of the maps' own tests, three of them new (`test/galaxy-map-schematic.test.ts`).

## D3072 (31 December 2026): a second look at all eight side by side; what the borders need next (L1)

**Why.** Seen beside the others at full size, the Route diagram's galaxy was mist under broad coloured ribbons, and the Antique chart had dark blots where stars are born.

**What.**
- *Route diagram*: the galaxy is heightened in white on toned paper, as a draughtsman would: the arms clear and sharp, the old middle a warm glow, dust as threads of a deeper slate (paler near by, where it looked like rock), points of starlight, which have a control of their own. A power's ground deepens softly towards a fine line; the ribbon of one width is gone.
- *Antique chart*: the arms are even bands of engraving; the washes under them are lighter.
- An empty map has its date in every design. A control with steps says "2 of 3"; one that is on or off says so.

**Borders: tried, not kept.** The user finds them "way too rounded". A new map's borders beginning less round (0.45, 0.3, 0.15 in place of 0.6; `l1-roundness.jpg`) look worse: the lower, the more the line follows single systems, in knobs and bubbles. New maps keep 0.6.

**What the step after needs.** Towards empty space a border is the outline of circles round systems; no setting takes that away. What would: (a) stretches laid straight from point to point, some thousand light-years long, with true corners, as surveyed borders are, with a control from soft to angular; (b) at the galaxy's edge a line that follows the disc and not the last systems; (c) for the old maps, a border that wavers a little as one drawn by hand. All three belong to the outline itself, before any design draws it.

**Checked.** Both looked at whole, at 52,000 and 15,000 light-years, with powers and without. The maps' own tests pass; in the test's kept project no words changed but the Photograph's.

## D3071 (31 December 2026): the Photograph made over as a print from an observatory, tinted by hand (L1)

**Why.** It was the 3D view's picture under coloured patches with fat outlines: the most beautiful thing the software has, half covered.

**What.** The galaxy stays its own picture from straight above. What a power holds is tinted as photographs were tinted by hand: its colour lies over the light like a filter (what is bright takes it, what is dark stays dark), with a breath of light along the inside of a hairline border. So one sees every arm, dust lane and pink cloud through every ground. Fine crosses stand at round distances, as on the glass plates of observatories; a thin ring of degrees runs round; the title, the date, what it holds, the powers and the signs stand in the lower corner straight on the picture, which darkens there softly: no boxes. No single systems in the whole view.

**Its controls.** Beside the common ones: *The galaxy* is how long it is exposed; colours, from black and white to twice as strong; crosses; ring of degrees; what stands beside it.

**How.** A design whose galaxy is the 3D view's picture can now say how that is developed (`develop` in `galaxy-map-design.ts`): it is laid on the map's own canvas, then exposure, colours and the powers' filters, then the borders. The small pictures and a moved map on a slow computer do the same on the card.

**For all designs.** A system, place or stop that lies under words or a table of the sheet is no longer drawn there, nor found by the pointer.

**Tried and left out.** Stronger filters (0.6): close in the ground was one colour. A soft dark patch under the words: it looked like a smudge.

**Checked.** On the Milky Way whole and at 52,000 light-years, with powers and without; whole on two other galaxies (on a round one without arms the grounds are plain, for there is nothing in them to shine through); with its controls far from what they are; in the app's window. Only this design's words changed in the test's kept project. New: `test/galaxy-map-photograph.test.ts`.

## D3070 (31 December 2026): the Atlas made over as a plate of a great atlas of about 1890 (L1)

**Why.** It was a school atlas's political map: flat pale colours with the galaxy hardly there, single systems by the hundred, a small legend. Too simple for "professional", too bare for "old".

**What.** A round print in night blue on ivory paper, as the great atlases showed the heavens. The galaxy is drawn on stone with chalk: where stars stand the paper is left bare, in grain, not in smooth tints; buff in the old middle, pale blue in the arms, brown for dust, rose for gas. A power's ground is printed in an ink of its own in the blue's place, so the galaxy shines through every ground as white paper and no ground looks like land; its border is a dashed and dotted line with a narrow ribbon of its colour. Lanes are drawn as railways were. Fine points for stars; no single systems in the whole view.

Round it a printed ring of degrees. Beside it on the bare paper: a title in Victorian type; the capitals and up to some seventy places with the square of the sheet each lies in (or its sector, where a grid of sectors is laid), as an atlas's index has them; what the galaxy measures, its arms from where to where; four small round prints, one for each thing it is made of; the key with the systems each power holds; the scale. Close in the title, the key and the scale stand on slips of paper, the rest gives way. Letters: Old Standard (after types of the 1890s, SIL licence), brought in with the software: 160 KB.

**Its controls.** Second colours, grain of the stone, printed stars, age of the paper, ring of degrees, what stands beside it (four steps).

**Tried and left out.** Bright inks for the powers: they led, and the galaxy came second. Dust as flat brown patches: they looked like holes; it has the stone's grain now.

**Checked.** Whole and at 52,000 light-years, with powers and without, on the Milky Way and two other galaxies; in the app's window. Only this design's words changed in the test's kept project. New: `test/galaxy-map-atlas.test.ts`; the old sheet's paper is shared with the Antique chart (`galaxy-map-furniture.ts`).

## D3069 (31 December 2026): the Relief becomes the Celestial plate: the galaxy in gold and silver, inlaid in steel (L1)

**Why.** The user: "looks way too much like a piece of land. It doesn't look like it represents a galaxy. With the blue background and green stuff it looks like real life."

**What.** Another idea of depth: a plate of dark blued steel as a goldsmith of another age would have made it. It is raised where the stars stand dense, and wires of gold and silver are hammered into it as this galaxy's arms wind: gold for the old stars, silver for the young, thicker and closer the more there are; dust is the steel left bare. Each wire is round, so they gleam where they lie across the light, which falls from the sheet's upper left however it is turned. The powers are clear enamel over the metal, their borders a gold wire, the lanes chains of small gold links, a front a red wire with drops of enamel. Round it a gilt ring of degrees, as on an astrolabe; outside the ring a pattern is turned into the steel as watchmakers did. Beside it small plates of dark enamel: name, date, what it holds, what the metals mean, the powers, the signs, a gilt scale. No single systems in the whole view; all are there at a quarter of the width. Its id stays, so a map kept with the Relief opens with it.

**Its controls.** Height, polish, fineness of the wires, bare steel for dust, punched stars, engine turning, ring of degrees, what stands beside it (three steps).

**Tried and left out.** The galaxy chased out of the metal in full relief (gold and silver hills): metal at once, but near by it looked like rock, land again. Tendrils in the sheet's corners: they ran into the title.

**Checked.** Whole and at 52,000 light-years, with powers and without, on the Milky Way and two other galaxies; in the app's window. Only this design's words changed in the test's kept project. New: `galaxy-map-strokes.ts` (what several designs draw with on the card), `test/galaxy-map-celestial.test.ts`.

## D3068 (31 December 2026): the Antique chart made over: a line engraving on vellum (L1)

**Why.** The user: "The older style maps need more old, fantasy, vintage to them. Do you really think they will draw thousands of different stars?" It was speckled dots that hardly read as a galaxy, hundreds of small crosses, a bare sheet round it.

**What.** The galaxy as an engraver of the seventeenth century would have cut it: lines round the middle that wind as this galaxy's own arms wind (measured from the plan it is built by; the card is told it as `uWinds`), swelling where the stars stand dense, broken into strokes and points where they are few, crossed where it is darkest. The nearer the map is brought, others grow in between, so nothing swims. Washes of watercolour under them: gold for the old middle, blue for the young arms, rose for the gas. In the whole view no single system but the capitals and the stops of the lanes; at a quarter of the width all are there.

Round it: a ring of degrees; a net of thirty-two winds from sixteen places, as sea charts had it; a frame whose blocks measure true light-years; the title in scrolled leather with its date on a ribbon, and under it, in a sentence or two, what the galaxy measures (light, size, bar, arms: all measured); the powers by painted shields; a rose of the winds; dividers over the scale. Close in the texts give way to the map, the key stands on a plate. The borders are fine rows of points with a ribbon of colour. Letters: IM Fell (cut about 1670, SIL licence), brought in with the software: 170 KB.

**Its controls.** Fineness of the lines, watercolour, wind lines, age of the vellum, ring of degrees, what stands beside it (four steps).

**Tried and left out.** A sun drawn over the middle: it hid the finest part of the engraving and stood in the way of the names. A lighter patch with an edge behind the texts: it showed; now only a soft one.

**Checked.** Whole and at 52,000 light-years, with powers and without, on the Milky Way and two other galaxies (one with a bar and two arms, one without arms); in the app's window. Only this design's words changed in the test's kept project. New: `galaxy-map-furniture.ts`, `test/galaxy-map-antique.test.ts`.

## D3067 (31 December 2026): the Luminous made over as a projection of light (L1)

**Why.** It was soft blobs of blue under fat glowing outlines: pretty, but nothing one could work from, and it hid the galaxy it showed.

**What.** The galaxy as observatories show one, several instruments' pictures over one another, each kind of matter in a light of its own: old stars in pale gold, young ones in ice blue, glowing gas in rose, and dust in ember where starlight warms it (the dust's own amount times the stars' beside it; nothing invented). It is drawn from the finest layer there is, so arms and dust are threads, not smears. Over it points of light, the more the more stars there are; they stand still, and more come as the map is brought nearer. In a power's ground the galaxy shines in that power's colour in place of lying under a tint; its border is a thin line with a short light inside.

Round it: a circle of degrees, bars for how much light the disc has which way (its old stars' share, its young ones'), pointers for which way the capitals lie. Beside it, on dark glass: its name, date and what it holds, what the four lights mean, the powers with the systems each holds, the signs, the scale; close in also a small galaxy with the part in sight marked, how much that is, and how far and which way from the middle. In the whole view a quarter of the single systems.

**Its controls.** The strength of each of the four lights, the points, what stands round it (three steps), what stands beside it (three).

**Seen on the way.** The Milky Way's old light, as it comes with the software, has faint squares (the picture is packed); drawn sharp they showed in the middle. It is drawn smoothed over some 250 light-years, where it is even anyway.

**Changed knowingly.** The first design has a sheet now (tests told so). New tests: the controls (`galaxy-map-look.test.ts`), the measured facts and the frame's lines (`galaxy-map-facts.test.ts`).

## D3066 (31 December 2026): the Route diagram made over as a pilot's chart (L1)

**Why.** It was a tube map: fat lines on flat tints, no galaxy, and nothing a pilot could plan by.

**What.** The galaxy lies under the lanes in white light on a cool grey sheet, dust and arms in it, so that it is seen as a galaxy at once and the coloured lines still stand out. A square grid, its distances on the frame (across and up from the galaxy's middle), turns with it. What a pilot needs, each true of this map: every line has a number and a colour; from stop to stop how far it is, on the lane itself; nearer in, which way the lane leaves each stop, in degrees, and a rose of degrees round each capital; where a line leaves the sheet, its end and how far that still is. Beside the galaxy: all lines at their true lengths, with their stops where they are and whose ground they run through, and a table of how far the capitals are from one another by the shortest way along the lanes. Distances are those between the systems themselves, their heights over the disc counted. No single systems in the whole view: they come in from 3.4 times nearer. Borders: a thin line with a narrow printed band of the power's colour. Its letters: Barlow Semi Condensed (open licence, made after road signs), six files, 110 KB.

**Its controls.** Dust and gas, what is told along the lanes (three steps), the square grid, the roses, the tables beside it (three).

**New for all designs.** The lanes as a network (`galaxy-map-network.ts`); the capitals' places. With "Single systems" at 0 none at all is there in the whole view (one or two were, as names are laid out for a map a little nearer).

**Changed knowingly.** Its words in the test's kept project (and one name of the Schematic's); powers and borders are the same to the point. Red is now the last of the lines' colours: it is a front's.

## D3065 (31 December 2026): the Command table made over as a display to steer by (L1)

**Why.** It was nearest to what the user means by an instrument, but one web of glowing green contours: no galaxy to be recognised in it, and few readings.

**What.** The galaxy in its own starlight, dim and blue, so that what stands on it is read at once; how bright it is tells how many Suns lie to a square parsec, and the key shows the same colours with their numbers. Its dust darkens it and is hatched nearer in, its glowing gas is tinted. Over it hairlines of what was measured (equal light, with values; the arms; the bar), rings with their distances, sectors with codes, a circle of degrees. Round the display rulers: how far from the galaxy's middle, across and up, with the middle of the view marked. Read-outs, all true: what the map holds; where the middle of the view is, how far from the core and which way, how much starlight, dust and gas lies there; the ways to the capitals from one's own place (the system chosen, or the galaxy's own star), in light-years and degrees; a cut along the line through the view's middle: light, dust, and whose ground it is; each power's systems and the share of the galaxy's circle its ground takes. Nearer in, a capital out of sight has a pointer on the edge, with its distance. Lines are fine, no glow; grounds are tinted and hatched along their border alone.

**Its controls.** Lines of what was measured, net of sectors, dust and gas, read-outs (how many), beside those all have.

**Changed knowingly.** Its words in the test's kept project; powers and borders are the same to the point.

## D3064 (31 December 2026): the Schematic made anew as an astronomer's plate (L1)

**Why.** The user of the Schematic: "way too cartoonish, not professional looking". It was flat discs, broad ribbons and a fat oval.

**What.** The galaxy is printed as a negative on white, each measured layer in an ink of its own: old stars dark grey, young stars blue, dust ochre, glowing gas red with an outline. Over it, as lines, what was measured (`galaxy-map-facts.ts`): lines of equal starlight one magnitude apart, each with its value (Suns a square parsec), finer ones between them nearer in; the crest of each great arm, found along the arm's own line in the light of the young stars; the bar's axis. A circle of degrees round it; nearer in, the degrees stand round the edge of the sheet where the lines of bearing leave it. Beside the galaxy, as long as it leaves them room: how much of each layer lies how far from the middle (a chart), the galaxy's measures (its light, half of it, its fading, its edge, its bar), its arms with where they run and how steeply. Every number is measured from this galaxy's own layers. Ground in dispute: fine lines of both powers crossed, no broad stripes.

**Measured** (the shipped Milky Way): 21 billion Suns, half of it within 20,200 light-years, edge (1 Sun a square parsec) at 53,800, bar 29,400 long at 153°, arms at 10° to 12°. Measuring takes 0.2 s, once for a galaxy.

**Changed knowingly.** No design draws by flat shapes any more (`galaxy-map-flat.ts` stays for the tests and the smooth lines). Only the Schematic's words changed in the test's kept project; powers and borders are the same to the point.

## D3063 (31 December 2026): "Look": a control for whatever a design of the 2D map does by itself (L1)

**Why.** The user (31 December): "If you implement a system into one template (for example, in the vintage template, that there isn't many stars drawn out when zoomed out) then you must also make it an option for us to change it, like just an extra slider somewhere".

**What.** A button "Look" beside the design's (and in the galaxy's Looks): sliders for the design in hand. All designs have: how many **single systems** show with the whole galaxy in sight (none to all), how much nearer the map is when **all of them** are there, how many **names**, how strongly **the galaxy** shows, how strongly **the powers' grounds** are tinted; and each design what it has of its own. Each design starts at its own best; a slider's own reset and "As the design has it" bring that back. Only what is set is kept, with the map, for each design by itself (`SkyLook.galaxyMap.look`), one Undo step each; a map with nothing set is kept as before, to the letter.

**How systems come in.** Each has a lot of its own, so which are there hangs on the nearness alone; the last to come grow; one that is not drawn is not found by the pointer either. Capitals, the lanes' stops, the galaxy's own chosen systems and the one selected are always there; all are while a tool that gives systems or lanes is in hand.

## D3062 (30 December 2026): how fast a galaxy's 2D map moves on a real graphics card (G3b)

**Why.** In three steps the 2D map's speed was only ever measured without a graphics card (D3051).

**How.** A run of its own on GitHub's Mac (`mac.yml`, `galaxy-map`; an Apple card, shared with others), nothing else in it: the Milky Way with its five powers, their fronts and zones, in a window of 1,916 x 1,118, once with one pixel to a point and once with two (Retina). Pictures a second, by the browser's own clock: dragged / brought nearer / turned / borders on their way / the date played. The same movement twice in one run can differ there by ten, once by fifteen.

**Before** (`9c59c847`):

| Design | One pixel, whole | 52,000 light-years | Retina, whole | 52,000 light-years |
|---|---|---|---|---|
| Luminous | 43/30/26/52/40 | 56/52/44/59/48 | 32/35/29/43/44 | 51/46/40/43/36 |
| Atlas | 57/31/25/54/38 | 57/57/46/46/50 | 54/46/38/55/49 | 44/39/38/25/36 |
| Photograph | 47/25/21/47/41 | 32/42/40/55/51 | 43/19/21/44/35 | 33/35/26/49/35 |
| Relief | 57/38/30/59/49 | 55/55/43/59/47 | 43/30/26/43/38 | 38/53/44/50/44 |
| Antique chart | 57/41/30/46/41 | 47/45/41/59/53 | 56/38/27/37/30 | 33/45/36/46/39 |
| Command table | 51/25/17/55/55 | 58/50/43/54/45 | 40/30/27/42/31 | 47/51/34/46/46 |
| Route diagram | 58/43/38/58/54 | 56/58/53/60/52 | 59/47/44/52/46 | 56/55/55/56/53 |
| Schematic | 59/46/28/57/51 | 57/50/42/59/45 | 56/43/38/58/44 | 57/53/51/55/50 |

**After** (`26d13ca8`):

| Design | One pixel, whole | 52,000 light-years | Retina, whole | 52,000 light-years |
|---|---|---|---|---|
| Luminous | 51/35/36/52/46 | 54/49/56/58/55 | 44/40/49/56/48 | 52/39/46/54/53 |
| Atlas | 56/50/60/56/44 | 43/56/56/57/46 | 48/48/56/38/42 | 51/50/48/42/32 |
| Photograph | 44/34/50/48/47 | 31/44/47/59/49 | 44/17/45/47/46 | 43/47/43/51/48 |
| Relief | 50/52/56/53/51 | 37/51/57/57/56 | 44/46/52/58/50 | 53/49/56/59/51 |
| Antique chart | 58/47/56/45/52 | 55/56/58/58/51 | 53/55/53/42/36 | 47/43/51/54/44 |
| Command table | 58/53/59/59/50 | 58/60/60/60/56 | 48/44/44/49/43 | 43/53/51/54/52 |
| Route diagram | 60/59/58/60/59 | 60/59/60/60/59 | 56/46/52/53/53 | 56/51/56/58/55 |
| Schematic | 60/56/60/60/60 | 59/58/59/60/58 | 59/55/58/58/46 | 56/59/58/58/54 |

Of the 160 numbers 60 were 50 or more, now 104; 47 were under 40, now 10.

**What held it up, and the mend.** Not the card but the page's own work: 8 to 17 ms a picture dragged, 17 to 51 turned. The bent letters of the arms' and powers' names were shaped anew by the browser at every new angle and size. While a map moves they are now laid as kept pictures; at rest they are written as before, to the pixel. Measured in the closing run with nothing else different: turned, 57 pictures a second with it and 44 without (Retina 55 and 41), the page's own work 4 to 13 ms against 12 to 31.

**A quick card was taken for a slow one; mended after the run.** Whether the ground is drawn anew in every frame or moved as a kept picture goes by how long the card takes, and that was timed at the first drawings, when the card is asleep and still makes its program. On the Mac most designs so began their first movement with 24 blurred frames (0.4 s), and with one pixel to a point the Relief turned was a quarter as sharp in 149 frames of 151, for good. Now only drawings within a movement count, the best of the last six, and a card found slow is tried again, ever more seldom but without an end (`galaxy-map-pace.ts`). Without a card all is as it was.

*Proved* by a test with made-up cards (asleep, busy, slow, none), and in the app with a browser that pretends to have a quick card that sleeps (`"pretend"` in the kit): the Relief was drawn anew in 0 of 81 frames dragged, 42 of 88 brought nearer and 79 of 91 turned, now in all. **Not measured on a real card** (one run before, one after); in that run the movements that were drawn in full size throughout went at 48 to 60 pictures a second, on the Retina screen at 41 to 60 (the Photograph aside).

**Still short, with its cause.** *The Photograph* is the slowest, some 50 at its best and 17 to 44 in its first movements, with waits of a third of a second: once everything is made the page's own work is only 5 to 9 ms, and leaving any part of it out changes nothing, so it is the card, which draws the galaxy itself there as in 3D (told by what is left over, not looked into). *Luminous* brought nearer or turned is uneven, 35 to 58. *The date played* on a Retina screen: 32 to 55, with 6 to 19 ms of the page's own work a picture (new borders at every moment).

## D3061 (30 December 2026): a power's panel, the Cast and the lists of changes on a galaxy's map (G3b)

**Why.** A power's panel on a galaxy's map said "On [date]: no territory" and offered "Draw territory for ...", for a power that holds a hundred systems there.

**What.** On a galaxy's map that part is now "On this map": how many star systems it holds at the date viewed, how many of them are taken from others, how many of its own are occupied, how many lean to it; what is drawn for it by hand and its treaty lines, each picked by a click; "Give star systems to ..." and "Paint ground for ...". Where it holds nothing yet, a button goes to the first date at which it does. On every other map the panel is as it was.

**Found on the way, and mended.** The Cast on a map of space told every power's land in km² and greyed them all: it now greys those that hold nothing on that map at the date. A star system given and a lane changed were an empty line in the lists of changes: they now say what was given to whom.

## D3060 (30 December 2026): ground, places kept clear and treaty lines are drawn by hand on a galaxy's 2D map (G3b)

**Why.** Until now only a star system made ground. The brief: a brush and a shape for the chosen power, a place that is no one's, a line between two powers that their border follows; painting must feel direct.

**What** (`ui/ground-hand.ts`, `GalaxyMapGround.tsx`). On the page History, a galaxy seen as its 2D map has three tools more: the **brush** (B) and the **shape** (G), which are the two that draw land on maps of lands, in their old places, and the **treaty line** (L). Above the map stands to whom it goes (a power, a new one, "Nobody: kept clear", with the brush also "Take away what was drawn"), how wide the brush is ([ and ] too) and from which date; Alt takes away. A shape and a line are set corner by corner and ended by Enter, a double click or the first corner; Backspace takes the last corner back. A treaty line is between the two powers it runs beside, or the two that are chosen.

- *Direct*: what is drawn lies under the pointer at once, on a canvas of its own over the map, which is not drawn again for it, and stays there until the borders have followed.
- *Picked, changed, deleted*: Select picks a star first, then what is drawn, then the power whose ground it is. Its panel tells whose it is, since when and until when; there it is given to another, ended on the date viewed or deleted. Corners are dragged, the dot between two makes a new one, one dragged onto the next goes.
- *One step of Undo each.* A stroke that touches the one just drawn for the same power on the same date becomes a part of it.

**Chosen.** Places kept clear and treaty lines are marked only with a tool in hand or when picked: otherwise the map shows what they do, not how they were drawn. Taking away works on what was drawn by hand; to cut into what a power has by its systems the place is kept clear.

**Names.** With ground far from its systems a power's name went out there at the first stroke, since nothing is in its way on empty ground: it now stays by its systems unless there is less than half the room for it. And one that finds no room inside ground that lies in several pieces stands beside the largest piece; before, beside the box round them all, near none of them (the one thing that can look otherwise on a map of before).

**Found by looking, and mended.** On a sharp screen, or with the view's setting "Fastest", the outline of what was picked was drawn at the wrong size and place. And the sheet for drawing by hand lay over every galaxy's map, empty: without a graphics card it cost each picture of a drag 3 ms (the Relief at 52,000 light-years: 30 pictures a second against 34). It is there only while something is on it. Both are held by the browser test now.

**Falls short.** On the Relief a red or yellow power's ground painted over the sea is dark: the design multiplies its colour there, as it always did. Left, because a map with nothing drawn must stay the same; it can be settled with the designs' settings (G6).

## D3059 (30 December 2026): a grid of sectors on a galaxy's 2D map, and borders that run along it (G3b)

**Why.** The brief's fourth and fifth parts; the plan's panel C.

**What** (`galaxy-map-sectors.ts`, `galaxy-map-grid.ts`, `GalaxyMapSectors.tsx`). A button "Sectors" beside "Borders"; the same in the galaxy's Looks. *Rings and wedges* (how wide a ring, 1 to 48 wedges, turned by how much), *squares* or *hexagons* (how large). At first the widest round number of which the galaxy has five: 10,000 light-years on the Milky Way. Every sector has a code: on rings a letter from the middle outwards and a number from the right round to the left (C07), on the others a letter from the left and a number from above (F4).

**Each design draws it in its own hand**, in place of its own rings and lines of bearing (the Command table's codes become the grid's): glowing lines with points where they meet (Luminous), fine ink (Atlas), broken lines with crosses (Photograph), ivory cut into the ground (Relief), ink with small rings and red codes (Antique chart), light with crosses (Command table), broad pale bands (Route diagram), dots (Schematic). A code stands where nothing else does, in a sector's middle first, else elsewhere in it, or not at all. The Atlas's frame then loses its own letters. With no grid set every design is as it was, to the byte.

**Borders by sectors**, a switch of the map: a sector is the ground of whoever holds most of the systems in it, nobody's where none is held or two hold as many. The borders run along the edges with the gap, what is occupied, disputed or leaning, the fronts and the zones as ever. The brush gives and takes whole sectors, a shape those whose middle lies in it; they keep the grid they were given on, so that another one laid later leaves them. A treaty line changes nothing there, and its options say so.

**Kept** with the map's look, only when one is set. No new format number.

## D3058 (30 December 2026): what is drawn by hand on a galaxy's 2D map, kept by its date, and what the borders make of it (G3b)

**Kept** (`galaxy-map-hand.ts`) as a dated change of its own kind, as who holds a system is: there from the map's date on, or by the event that is being recorded, until it is ended; one step of Undo; told in the lists of changes; copied with its map, gone with its power. **No new format number.** A project of before the step opens the same: its map in all eight designs, whole and at 52,000 light-years across, is the same to the byte. Held by a test on a project that version made (`test/galaxy-map-before.test.ts`): its borders and every word of all eight designs, at three dates.

**What the borders make of it** (`galaxy-map-laid.ts`, beside the page, after the star maps' engine):

- *A power's ground* is its own as it was drawn, whatever systems lie in it or none; what others have by their systems keeps off it by the gap. A power that has nothing else is a power of the map, with its name, colour and place in the key.
- *Kept clear*: no border reaches in, and those there are stop at its edge. What is drawn later lies over what was drawn before.
- *A treaty line*: the border of the two is the line. From each of its ends the border goes the shortest way back to where it was, and the land between goes to the power on that side, whoever's systems lie there; what was occupied there is that power's own then. A neutral zone runs along it.
- All of it moves with the date as borders do (D3056).

**Not by the engine's own areas and lines**, as the brief had thought. Tried on two powers side by side: its line only stops how far a power reaches, so a border that lies elsewhere stays there; its area for a power without a system does not appear, and it keeps no gap round it. On star maps all that stays as it is.

**Tried and mended.** Between two powers whose systems stand evenly the border can run exactly through the middles of the cells it is made on: a treaty line then did nothing. Held by a test now.

## D3057 (29 December 2026): what looking at all eight showed, and G2's two small faults (G3a)

**Names.**

- A power's, a system's and a ring's name keep off a front and a closed border wherever they can stand elsewhere; also so that none runs between two letters of a word (on the Relief one stood between the C and the H of a power's name).
- "Neutral zone" stood in the middle of its zone, under a lane or on systems. It now looks for the straightest stretch with neither, stands still on the galaxy, and glides while borders move.
- *G2's fault*: on the Route diagram a lane could cut a letter in the smallest ground. The name is written smaller there, down to 8.4 pixels, before it is crossed.

**Keys.** The samples of the Relief and the Command table show their stripes as the map does.

**Speed without a graphics card** (1,916 x 1,118; pictures a second).

- *G2's fault*, the Relief close in without the whole galaxy having been seen: turned 12 before, 25 to 34 now at 52,000 light-years across; 19 and 33 to 48 at 15,000 (the computer it is measured on is itself faster and slower from hour to hour). Once the map has rested, what lies round the view is kept too, a quarter as sharp. *Tried and mended*: drawn right after every movement of the borders, it halved the speed of the next one close in; it now waits until they have been still for two and a half seconds.
- The Schematic had become slower than in G2, because the card laid its grounds. Plain borders are flat shapes again, as they were: 58 to 59 dragged. With standings on it 54 dragged, 23 brought nearer, 21 turned.

**A map with none of it set, beside G2's**, pixel by pixel, whole and at 52,000 light-years across: Atlas, Relief, Antique chart, Route diagram and Schematic are the same to the pixel; Luminous too in one and the same project (between two projects made alike, only the order in which touching powers are laid differs); the Photograph (compared whole only) but for 21 of 2.1 million pixels, by one step of 255. The Command table's fine hatching lies some pixels elsewhere, knowingly: brought nearer, its lines used to jump by half their distance when more came in; now those there stay and others come between them.

**Left as the star maps' engine has it.** Where a neighbour's reach is doubled, a system hard pressed may stand in the gap between the two borders. A power three times as strong moves its border by a few pixels only, where reaches overlap (the hint says so).

**The pictures** (`docs/research/galaxy-map-2d/`): `g3a-eight-whole.jpg`, `g3a-eight-close.jpg`, each design at full size `g3a-full-*.jpg`, `g3a-controls.jpg`, `g3a-moving.jpg`, `g3a-studio.jpg`, `g3a-panels.jpg` (where each thing is set).

## D3056 (29 December 2026): the borders move with the date (G3a)

**Why.** The brief's fifth part: when the date is played or dragged a border flows from where it was to where it will be, and at rest it is exactly that date's.

**What** (`galaxy-map-motion.ts`). When the date is another and its borders are too, the map goes there in nine tenths of a second (a third of that where the next change waits already). Every border leaves its old line at once and reaches the new one everywhere at the same time. Ground won apart from the rest (an outpost, a new power) swells from its own middle and those round it give way; ground lost shrinks so. Occupied, disputed and leaning stretches roll in from the power they are with; a neutral zone opens from the border between its two sides; a front runs where the borders are now. A power's name goes along letter by letter; where it would have to turn over, it goes out and comes in, as every other name does. Names, capitals and the key are those of the borders seen.

**At once**, without a movement: what the user changes at a date (a system given, a control dragged, a relationship), another map, the first sight of one, and everywhere where the computer is set to show less movement.

**How.** Both states are made beside the page as ever; each tells how far inside its border a place lies. What is between them is a mean of the two: so two grounds never lie on each other and the gap between them stays, at every moment, and at both ends the border is that of the date to the point (tests). At rest the picture is the same to the byte as that of a project opened at that date (browser test). The star maps let a change begin some days before its date and arrive on it; here a date at rest shows its own borders, as the brief asks, so the way there runs by the clock. A film of the 2D map (G6) can ask for the same moments by the date (`stateAt`).

**Speed without a graphics card** (1,916 x 1,118; pictures a second, `kit/look.mjs` with `move` and `speed`), the whole galaxy and 52,000 light-years across; with a card it could not be measured here.

| | on their way, whole | close in | date played, whole | close in |
|---|---|---|---|---|
| Atlas | 27 to 32 | 15 to 17 | 13 to 19 | 7 to 10 |
| Luminous, Photograph | 24 to 27 | 14 to 18 | 13 to 20 | 6 to 11 |
| Relief, Command, Schematic | 24 to 31 | 15 to 18 | 14 to 20 | 5 to 10 |
| Route diagram | 30 to 34 | 19 | 18 to 22 | 8 to 11 |
| Antique chart | 19 to 20 | 12 | 12 to 15 | 6 to 7 |

(Measured twice, when it was built and at the end of the step; the computer is itself faster and slower from hour to hour. The Photograph once.) It was 6 and 1 at first. What helped: the galaxy and all that stands still are kept, and only the boxes in which something looks otherwise are drawn again (the same to the pixel as a whole drawing, all eight designs); where a power lays nothing, or the same all round, one look at its cells in place of eight; the 3D galaxy's making waits.

**Not done**: drawing the next moment ahead while the last is shown.

## D3055 (29 December 2026): what is between two powers, drawn where their grounds meet (G3a)

**Why.** The brief's third part: a front, allies, a neutral zone, a closed or an open border.

**What.** War and alliance were there (the relationships, D72). Added to them, where they are kept and set (a power's panel, "Relationships"): **a neutral zone, a closed border, an open border**, begun and ended by a date or an event as a war is. They go for any two countries; only a galaxy's 2D map draws them, and their hints say so. Kept in the same rows, so an older version reads the project and shows the bare word (neutral, closed, open). No new format number.

**On the map** (`galaxy-map-parts.ts`, made beside the page with the borders):

- *At war*: a front between what each of the two **holds**: round an occupied stretch, not along the border it was taken over. Of a war, a zone, a closed and an open border the first is drawn.
- *Allied*: one line round them and the gap between them; their border between them is drawn weak. All that are allied with each other are one; an ally's ally is not.
- *A neutral zone*: a strip as wide as one system reaches (set for the whole map or for two powers under "Borders", where a zone is), taken from both sides alike, as on the star maps: a system close to the border may stand in it. Its name stands in it where it has room.
- *A closed border*: bars or ticks across; *an open one*: the two grounds' borders are weak towards each other.

**Tried and mended.** Fronts first ran on past the corner of a ground, where the gap widens: they end where it begins to.

## D3054 (29 December 2026): a system can be occupied, disputed or in a sphere of influence (G3a)

**Why.** The brief's second part. "Held" alone cannot tell of a war.

**What.** The Star systems tool and a system's panel have "As" beside the power: Held, Occupied, Disputed, Sphere of influence. *Occupied*: the power holds it now and it stays its owner's. *Disputed*: the power claims it, its holder stays. *Sphere of influence*: it leans to the power, whoever holds it or nobody. A stretch is given in one step; those of it that cannot be so are left (a free system has no owner to be occupied from), and where none can the software says why.

**Kept** on what holdings are kept on, dated and undone as they are, with one word more in the same record (`owner`, `rival` or `sphere`; `space/system-standing.ts`). A map without it reads as before; an older version reads the holder and passes over the word. **No new format number.** `entity` is always who holds the system now: so the 3D and the Picture show an occupied system as its occupier's, as the brief asks. A power that is deleted takes its claims with it; what it occupied goes back to its owner.

**On the map** an occupied stretch stays in its owner's ground and border, marked with the occupier's colour, its systems' dots in it too; the numbers of a key count who holds now. A sphere among free systems is the ground the power would have more if they were its own.

**All eight designs draw each in their own hand.** One sense runs through them, so that what was learnt on one is read on the next: thin lines are an occupied stretch, broad stripes in both colours a disputed one, dots with a broken outline a sphere. Colours, weights, edges and what a zone is filled with are each design's own, and so is every line between two powers: a front is a glowing line with sparks (Luminous), teeth (Atlas), a white-edged line with diamonds (Photograph), a line of trenches (Relief), red strokes with crossed swords (Antique chart), chevrons on an alarm line (Command table), a zigzag (Route diagram), large teeth (Schematic). Written as one small paint per design for the graphics card (`GroundPaint.parts`) and one hand for its lines (`MapDesign.between`, `galaxy-map-lines.ts`). All of it stands still on the galaxy, and more of it comes in between as it is brought nearer. The keys of the five designs that have one name what is on the map and only that, each with a sample drawn as the map draws it.

## D3053 (29 December 2026): the borders of a galaxy's 2D map are shaped by the user (G3a)

**Why.** The brief's first part: the star maps let one shape a border, the galaxy's map did not.

**What** (`galaxy-map-settings.ts`, `GalaxyMapBorders.tsx`). A button "Borders" beside the design's, once a power holds a system; the same in the galaxy's Looks, and a power's own in its panel while the 2D map is seen. For the whole map: reach, roundness, bridging, the gap, the smallest island and hole. For one power: these and its strength, and its gap to each neighbour. (Strength is offered for a power alone: the same for all changes nothing.) What a power does not set is the map's. Lengths are shown in light-years and kept in reaches of a system, so they fit a galaxy of any size. Each drag is one step of Undo; one press puts back what was set.

**Kept** with the map's look, only what was set. With nothing set the borders are those of G2 number for number, held by a test that asks the engine what G2 asked. No new format number.

**How.** The star maps' engine has all but the last two, and is asked for them. Islands and holes: the grounds are made, their pieces measured, and made again without the systems of the small ones. A power's largest piece is never an island (tried first without that rule: a power of small pieces vanished). While a control is held, the engine's coarser pass follows the hand (some 50 to 100 ms beside the page, 0.3 s at the shortest reach); let go, the fine borders come (0.15 to 0.6 s; 1.2 s at the shortest reach).

## D3052 (29 December 2026): G1's faults mended, and what looking at eight designs showed (G2)

**Mended from G1.**

- *Luminous's border beside a very bright middle* keeps the power's colour (`g2-glow.jpg`): its glow lies over what is beneath as far as it is strong, and no longer adds up to white. Elsewhere it is as it was.
- *The Photograph without a graphics card*: 7 to 9 pictures a second before, 57 to 60 now (D3051). Two very large pictures had been laid down anew at every step.
- *The whole galaxy in the home view*: it was there already, with all that is held (looked at in all eight designs on the Milky Way, in the five new ones on the two Studio galaxies too). The cut in `g1-full-*.jpg` was made by the script that took the picture.
- *Luminous close in* is as soft as it was (its layers have 42 light-years a cell).

**Found by looking, mended.**

- *A lane through a power's name.* In the Route diagram, where the lanes are thick and lie over the names, a name goes where none of its letters is cut: between two of its words, its words wider apart, a small step aside, or a little smaller. In the smallest ground a letter may still be cut.
- *Great names under a sheet's boxes.* Close in the letters of a power's or an arm's name ran on under the title and the read-outs, half seen through them, and were cut by the frame. Now each letter pales within 9 pixels of a box or the frame and is gone before either cuts it (the Atlas too).
- *A star between two words of a name* read as one of its letters ("Westerlund+1"): it is not drawn at that nearness; the pointer still finds it. (Tried first: the name goes elsewhere. Where it is crowded it then had no place at all.)
- *Letters were measured before their fonts had come*, so names stood a little off until the next change: they are laid out again once the fonts are there.
- *Distances on the rings* are written in another ink where they lie on another ground (the Relief's sea).
- *With the whole galaxy in sight* the Relief's ranges are steeper and the Antique chart's arms have more ink than close in: they were fainter than their sketches.

**Checked.** Node tests for the lanes and names, for the letters by a sheet's boxes and for the stars between words; the rest by eye. The map's browser test walks all eight designs, whole and near.

## D3051 (29 December 2026): the ground of a galaxy's 2D map is kept as a picture while the map is moved (G2)

**Why.** Without a graphics card a map drawn anew at every step moved at 7 to 32 pictures a second, and each new design would have had the same fault.

**What** (`galaxy-map-plate.ts`, used by `galaxy-map-view.ts`), for every design that asks the card. Where a frame would take longer than 13 ms, the ground (galaxy and powers) is kept as a picture: dragging shifts it and draws only the strips that come in sight; the wheel and a turn stretch it, with the whole galaxy's picture round it. All that stands on the map (rings, lanes, signs, names, sheet) is drawn sharp in every frame. 0.15 to 0.6 seconds after the last move the ground is drawn anew. Until then nothing is made beside it: small pictures of the project's other galaxies, or the galaxy itself, wait as they do in 3D (a render goes on). **A card fast enough for all of it draws all of it in every frame, as before.**

**Measured here, without a graphics card**, 1,916 x 1,118, the Milky Way with five powers and four lanes, pictures a second while dragged:

| Design | Whole, before | now | 52,000 light-years across, before | now |
|---|---|---|---|---|
| Luminous | 17 | 44 | 19 | 39 |
| Atlas | 27 | 49 | 19 | 45 |
| Photograph | 9 | 57 | 7 | 60 |
| Relief | 27 | 59 | 12 | 38 |
| Antique chart | 17 | 33 | 15 | 29 |
| Command table | 23 | 46 | 21 | 39 |
| Route diagram | 32 | 49 | 23 | 53 |
| Schematic (asks nothing of the card) | 52 | 57 | 57 | 60 |

With the wheel 31 to 58 (before 6 to 50). Turned 15 to 53: about as before, the Photograph four times as fast. While other galaxies' small pictures were in the making 31 to 60 dragged (`kit/look.mjs`; before they waited the Relief went at 8 to 30). In the first seconds after the map opens it is slower (Luminous 17, the Route diagram 28). **On a real graphics card: not measured.**

**Learnt, for whoever goes on here.** A card's canvas that changes its measure makes its program anew without a card, 150 ms: so the strips are drawn in a canvas of one measure. Reading a canvas back (a test does it) moves it off the card for good and slows every later frame: a measure of speed must not read back. Smoothing reads one row beyond a strip's edge: strips are drawn a row larger, or hairlines show. Whatever else asks the card for work holds each strip up by 40 to 100 ms: all of it goes through one gate (`leaveCard`, `galaxy-volume.ts`). While the Photograph's own galaxy is being made its kept pictures serve alone.

**Falls short.** What comes in sight is a little soft until the map rests. Turned close in before the whole galaxy was in sight once, there is no picture to go round the kept one: the Relief, the costliest, then goes at 11 pictures a second.

## D3050 (29 December 2026): the galaxy map's designs are chosen by small pictures of this very galaxy (G2)

**What** (`GalaxyMapDesigns.tsx`; `g2-picker.jpg`). The button on the map says "Design: Atlas"; under it stand the eight, four by two, each a true small drawing of this galaxy with its powers, capitals and lanes, by the code that draws the map. One click chooses, the panel stays open to try another, and the choice is one step of Undo. The same eight stand at the head of the galaxy's Looks, two abreast. No words but the names; each design's purpose shows when the pointer rests on it.

**How.** A small picture is drawn as a map 520 pixels wide without names and made small, its lines as thin as they are on the map. Each is drawn once for a galaxy, its powers and lanes, and again only when one of these changes.

## D3049 (29 December 2026): the galaxy's 2D map as a *Schematic* (G2)

**What** (`galaxy-map-schematic.ts`, `galaxy-map-flat.ts`). A diagram on a dark ground, all of flat shapes with clean edges: the disc as rings, the arms as ribbons with their names in them, the bar and the middle, the powers laid over them see-through.

**The shapes come from what the galaxy is built from**, not off a picture: each arm along its own line, as wide as it is great, narrowing where the disc ends; the bar and the middle where their own light is the greater. A galaxy without arms is drawn by six lines of equal light. So it is there at once, needs no graphics card, and is crisp at any nearness.

**Falls short.** A galaxy's small spurs are left out where they would only blur an arm.

## D3048 (29 December 2026): the galaxy's 2D map as a *Route diagram* (G2)

**What** (`galaxy-map-route.ts`). A transit map: the lanes are thick lines in strong colours on white paper, their stops white rings, their ends larger and named in bold, with a key; galaxy and powers lie pale beneath.

**Chosen.** Lanes have no names in a project, so a line is what goes on end to end: it ends at a power's first system and where nothing goes on, and the key calls it by its two ends ("Ephn – Jorx, 12 stops"). Colours go by the order the lanes were made in: a new lane leaves the others' colours alone. Names and routes with stops of the user's own: G4.

## D3047 (29 December 2026): the galaxy's 2D map as a *Command table* (G2)

**What** (`galaxy-map-command.ts`). A lit display in a dark room: glowing lines of equal star density, hatched powers, amber lanes, sectors with codes.

**Chosen.** Sectors are rings (the widest round number the galaxy has five of) by twelve wedges, lettered from the middle outwards and numbered round. Nearer in each is cut in four, and its parts carry one figure more: C07, C07-3, C07-31. They are a grid only; sectors of the user's own are G3's. **Its read-outs are all true**: the date, the number of systems, powers and lanes, how much is in sight, the sector in the middle, how many systems each power holds. Nothing is there for show.

## D3046 (29 December 2026): the galaxy's 2D map as an *Antique chart* (G2)

**What** (`galaxy-map-antique.ts`). Parchment; the stars engraved as fine dots, denser where they stand denser; the powers in watercolour, stronger along a broken border; a ring of degrees, a rose, a title in old letters.

**Chosen.** Every dot has its place in the galaxy: it moves with the map and stays when one comes nearer, and others come in between. Paper, stains and rose belong to the sheet and lie still.

**Falls short.** The sketch's arms are a little darker still at the bar's ends.

## D3045 (29 December 2026): the galaxy's 2D map as a *Relief*; a new design is a file of its own (G2)

**What** (`galaxy-map-relief.ts`). A map of a land: how dense the stars are is how high it lies. The arms are its ranges, the disc its lowlands, the dust its valleys, the old middle a high massif, the emptiness round it a sea that deepens outwards. The light falls from the upper left however the map is turned. Close in fine lines of equal height come out.

**Chosen.** The young stars' clumps are held back and the arms smoothed along their own direction: the first try had rows of round hills where a range should be. Very thin outskirts are raised a little, so that the land goes as far as the galaxy does.

**A new design** is a file of its own that says (`galaxy-map-design.ts`) how the card draws the ground (with steps worked out once for a galaxy), how rings, lanes, signs and names stand over it, what lies still beneath or over it (paper, glass), and what it draws on the galaxy itself (degrees, sectors). `galaxy-map-designs.ts` is the list.

**Looked at, all five** (D3045 to D3049), the app's full size: `g2-eight.jpg`, all eight side by side; `g2-beside-1.jpg`, `-2`, each beside its sketch; `g2-closer-1.jpg`, `-2`, at 52,000 and 15,000 light-years across; `g2-studio-1.jpg`, `-2`, a barred spiral and a round galaxy without arms, made in the Studio; `g2-full-*.jpg`, the five whole maps. By eye each is at least as good as its sketch but for the Antique chart's ink (above); names are clear of one another in all; every design reads at all three nearnesses.

## D3044 (29 December 2026): what stands on a galaxy's 2D map: rings, lanes, signs, the Atlas's sheet (G1)

**What** (`galaxy-map-draw.ts`, `galaxy-map-sheet.ts`).

- *Lanes*: one smooth curve through the systems they go on through; a lane alone is bowed a little. (In the sketches they were jagged.) A lane coming into being grows from its first system, as in 3D.
- *Capitals*: the system a power has held longest at the map's date; held alike long, the one given first. Nothing is stored for it. A capital of the user's own choice belongs to G3.
- *Rings* finer the closer in (1, 2 or 5 times a power of ten, some 100 pixels apart or more), lines of bearing in the Atlas and the Photograph.
- *The Atlas's sheet*: a frame with letters and numbers, a title, a key (it leaves out dust, or a golden middle, where a galaxy has none), a scale. The title stands top right and the key above the app's own line, for the app's buttons have the other corners. A name that the frame or a box would cut is left out.
- *The Timeline page's small map*: thinner lines, capitals and lanes, of the powers' names those that have room and can be read (none under 8.5 pixels), no other systems: they were dust there.
- *A sharp screen* shows the same map, finer: every line is measured in the design's own pixels, not the screen's.
- *Wars' fronts* are not drawn on Map yet (G3).

**Checked.** Tests of the lanes, capitals, rings and the sheet's cuts; the app's rooms walked through with Map chosen (History, Timeline, Looks, Plan, a saved view, the map's own find).

## D3043 (29 December 2026): names on a galaxy's 2D map that never lie on one another (G1)

**Why.** In the sketches names collided here and there; the brief asks for none.

**What** (`galaxy-map-names.ts`). For each nearness (six steps to a doubling) and turn all names are laid out once for the whole map and stand still while it is moved. The order says who gives way: capitals, the powers' names, the arms', the rings' distances, places, systems on a lane, held systems, the rest. The Sun (or an invented galaxy's home) is always named. A power's name is bent as the galaxy is, along the deepest stretch of its ground, as large as the ground allows, and goes round its capital and the capital's name; where it has no room it stands beside its ground. Close in it is said again every so far. A system gets the best of eight places about its sign, or no name yet: the nearer, the more.

**Measured** (633 systems, five powers, four lanes): 11 to 24 ms for a layout; when only moved, nothing. Not one name on another in the tests: at four nearnesses and turns, and in each design with every capital at twelve places of its ground.

**Found by looking, mended.** A power's name over its capital and the capital's name; a system named whose sign lay under a letter; a lane through a ring's distance; the Pleiades named and not the Sun beside them. **Speed**: laid out four times as fast as at first (a step of the wheel close in took 100 ms).

## D3042 (29 December 2026): true borders on a galaxy's 2D map, by the star maps' engine (G1)

**What** (`galaxy-map-borders.ts`). `generateBorders` as it is, nothing changed in the star maps' files: a galaxy's systems are given to it in units of a quarter of what one reaches, and its shapes are scaled back. So a galaxy of any size asks of it what a star map does. A held system reaches as far as in the 3D's realms (2,205 light-years in the Milky Way). Closed and smooth, a gap between neighbours, no specks; a pocket with a system in it that nobody holds stays open, one without is filled.

**Speed.** 330 to 550 ms for 535 held systems: so made beside the page, one state at a time and the newest asked for next; those before are seen meanwhile. 16 states are kept, by who holds what.

**Tried, not kept.** Less round and less joined shapes at the same reach: knobbly, and full of holes between a power's own systems.

## D3041 (29 December 2026): a galaxy map has a third view, *Map*: the galaxy itself drawn as a map, in three designs (G1)

**Why.** The user, 29 December: "more of just a 2d real 'map' like kind of view to it, instead of directly looking at a 3d object ... But most importantly: is how the actual galaxy would look"; "Build all eight". The brief: `docs/research/galaxy-map-2d/BRIEF_G1.md`.

**What.**

- ***Map* under View**, beside 3D and Picture: the same powers, systems, lanes and dates; Select, Star systems and Lanes work on it. Its own place and nearness; a saved view brings both back. For galaxies of the new look only, and only while working: Presentation, posters and pictures sent out still show the 3D or the Picture (G6).
- **Three designs** (`galaxy-map-designs.ts`), one table where a new one is one more entry: *Luminous* (the first seen), *Atlas*, *Photograph*. The one chosen is kept with the map's look, one step of Undo; a map without one is saved as it always was (no new number of the project's format).
- **The galaxy's layers behind one door** (`galaxy-map-source.ts`): old starlight, young starlight, dust, glowing gas, 3,072 cells a side. The default Milky Way's come with the software (0.84 MB); any other galaxy's are taken from the finished galaxy the 3D shows, a draft's before, and kept on the computer. `kit/README.md` says how to make the shipped ones again; a test fails when that is due.
- **The ground** (`galaxy-map-ground.ts`) is drawn by the graphics card with smooth curves through the cells, every line worked out where it is seen: sharp at any nearness and in any size. Without WebGL: plain grounds on the galaxy's painted picture, in the Atlas on bare paper.

**Measured.** Layers made by the app beside the study's own: mean difference 0, at most 1 of 255. A Studio galaxy's are there after 95 to 110 s here, without a graphics card. 3D and Picture are as before to the byte (seven views, against the build before the step).

**Speed, all here, without a graphics card**, 1,916 x 1,118, five powers, dragged: Luminous 23 to 26 frames a second, Atlas 19 to 22, Photograph 6 (the 3D lies beneath it); with the wheel 17 to 25, 11 to 18, 8 to 12; sharp again 0.2 to 0.6 s after the hand rests, in one go that takes 0.3 to 1.3 s. The page's own work is 2 to 6 ms a frame. **On a real card: not measured**; reckoned from what a pixel reads, a few ms a frame.

**Looked at in the app at full size** (`g1-*.jpg`): `g1-designs.jpg`, each design beside its sketch; `g1-closer.jpg`, the sketches' three nearnesses beside the app's; `g1-studio.jpg`, a barred spiral and a round galaxy without arms, made in the Studio; `g1-full-*.jpg`, the three whole maps at the screen's own size. By eye each is better than its sketch: lanes smooth, names clear of one another, dust crisp where the sketches were blurred.

**Found and mended on the way: finished galaxies were never kept on some computers.** Two parts of the software opened the same store in the browser, each making only its own place in it. Where the picture of a galaxy of an older look had been painted first, the finished new ones had no place: every map made its galaxy anew each time it was opened. One opener now (`galaxy-store.ts`), which also mends a store already there.

**Found by looking, mended.** Round galaxies had an empty map (their stars stand in a body laid only for photographs); the map stood nearly still when dragged without a card (its speed was learnt from an empty first picture); on the Timeline page's small map names and signs far too large; without WebGL a photograph without its galaxy.

**Falls short.** Close in (15,000 light-years across) Luminous is soft: its layers have 42 light-years a cell; there a star map takes over. A border beside a very bright middle glows nearly white. A saved view's small picture shows its place in the galaxy from straight above, not its design. Without a graphics card a Studio galaxy's first map is a draft for one to two minutes, and Photograph is coarse for long: the first finished picture came after three and a half minutes here (other work beside it), one of another place after about one.

## D3040 (29 December 2026): 2D galaxy maps are planned: a third view of the same galaxy map, eight designs sketched

**Why.** The user, 29 December: "Ok now it's time for us to work on 2d galaxy maps ... more of just a 2d real 'map' like kind of view to it, instead of directly looking at a 3d object. So first, lets plan this out, how it will work, how borders and everything like that would work on this and routes. Check out the star maps one ... But most importantly: is how the actual galaxy would look. Come up with several different possible designs."

**What.** A plan and sketches only; nothing is built. `docs/research/galaxy-map-2d/PLAN.md`, four sheets beside it, the scripts in `trial/`.

- **A view, not a new kind of map**: *Map* beside 3D and Picture under View; the same powers, held systems, lanes and dates (D438).
- **Not the star maps' screen made huge**: it ends at 200 light-years by its geometry (a piece of a sphere, 1,000 light-years a unit) and hangs on star rows; a galaxy's systems are made from settings and numbered. Borrowed instead: the star maps' border engine (one pure routine, no star limit, only its limits in light-years), their moving borders, their idea that a template is a different drawing. What their files need (a scale) is asked through the control room.
- **Eight designs of the galaxy itself**, each drawn from the galaxy's own layers (star density, dust, young stars, glowing clouds, the arms' lines): Photograph (today's flat chart), Luminous, Atlas, Relief, Antique chart, Command table, Route diagram, Schematic.
- **Borders**: by reach as on star maps, by whole sectors, by brush and drawn areas; the star maps' standings; through time.
- **Routes**: many stops, kinds, names, dates, laid through the systems on the way so that they run along the arms.
- **Steps** G1 to G6 in the plan.

**Read from the code** (two readings, 29 December): the facts above; View on a galaxy offers 3D and Picture only, the flat chart lies three steps down in Looks, and pictures sent out follow that setting, not View (a fault of today). **Measured** by a made-up run of the border engine, not in the app: 2,000 systems 0.6 s, 5,000 systems 1.6 s, uncached.

**Tried in the sketches, weak.** A dial "following the arms" (reach farther in dense space): it changes little, because the systems already lie along the arms. Close in, under some 10,000 light-years across, the galaxy's layers have no finer detail: there a star map takes over by a link.

**The sketches** are by hand-written scripts from the app's own Milky Way (its picture from above, its arm lines, names and 600 systems); the powers and lanes are invented examples. They are not the app's drawing.

**Waits for the user**: which designs to build, and which two first (recommended: Luminous and Atlas).

## D3039 (28 December 2026): no hard white flecks in thick dust: a gap seen aslant closes, the more, the more dust lies on the way

**Why.** Seen while judging the moving view on GitHub's Mac (the user's wish of 28 December: the look above all, D3034): in the *finished* picture hard-edged white flecks, dotted white lines and squiggles stood in thick dust, seen from 10 to 50 degrees over the disc; plainest at 28, as a new map opens. So before step 9 too.

**Cause.** The finest dust is told in two parts (D3016): a broad one, as deep as the layer (54 parsecs), and what its threads have more or less than that, as thin as a thread (9). From above the two make a gap. But a ray aslant through that thin "less than nothing" lost the dust before and behind the gap as well. Proved by leaving out in turn the dust (not a fleck left), the young light, the gas (all left).

**What** (`along`, `both`, `galaxy6-photo-glsl.ts`). A gap is as deep as the broad part, so that a slanting ray leaves it again: wholly below 15 degrees, and above that the more, the more dust lies on the ray's way: through thick dust hardly a gap goes from end to end. At 28 degrees 60 % of a thick lane's dust stands before what lies in a gap 100 parsecs wide (before: none), 31 % where the dust is thin; from straight above nothing changes. The moving view's rays have it by the same text. Its shortcut from above (`columns`, `galaxy6-live-light.ts`) looks a gap up only where the ray crosses the threads; how much of it the ray sees all through the layer was measured in the finest gas of two galaxies at eight places (44 % at 14 degrees, 47 at 28, 60 at 50, 94 at 80: the same everywhere), the rest is told as gaps are in the mean: a formula, no look-up more.

**Judged** (`d3039-1-gaps-in-the-dust.jpg`) by eye, before and now: in the app itself, close in, the galaxy with the thickest dust (variation 861635) at 14 and 28 degrees: no hard fleck left low down, few and soft ones at 28; quick pictures of the Milky Way, two bold arms and that galaxy at 14, 28, 50 and 90 degrees: better low down, and the crisp dust of thin places stays. **Measured**: moving beside finished (958 x 560, the middle pace), how alike the fine structure is, before → now: 14 degrees 0.67 → 0.70 (the Milky Way), 0.64 → 0.69 (thick dust); 28 degrees 0.82 → 0.83, 0.75 → 0.76; 55 degrees 0.89 → 0.89, 0.85 → 0.84.

**Tried, not kept.** Every gap as deep as the broad part whatever the dust: the same cure, but the Milky Way's crisp threads at 28 degrees went soft. By the angle alone, fading out from 15 to 37 degrees: half of the flecks stayed at 28.

**Checked.** Types, a test (`test/galaxy6-gaps.test.ts`), all 2,918 Node tests, the build. `MADE` stays 4: no program that makes a galaxy has this part (it stands under `CLOSE`), so finished galaxies kept on a computer stay; only the pinned text is new. The starts' small pictures stay: six drawn again differ by 0.0 to 0.4 of 255 in the mean. *GitHub's Mac* (run 52244073725, `galaxy-rest`, now aslant and low too): the Milky Way on a Retina screen and the galaxy with the thickest dust at one pixel to a point, finished: no fleck, no error. Four more kinds at 14 and 28 degrees, before and now (like NGC 1300, like M81, Starburst, Ragged dwarf): none the worse.

## D3038 (28 December 2026): a galaxy's star systems are points of light where they crowd, no grey specks

**Why.** Seen while judging the round heart (D3037): over the bright parts of a galaxy the map's small dots for star systems stood as grey rings, like dirt (known since 6c for round galaxies; plainest on a Retina screen). **Cause.** Where they crowd they are drawn half seen through (`systemsPlain`, D3015): a pale blue dot of 13 % over a shadow of 4 % is *darker* than a bright heart. **What** (`placeMark`, `galaxy-marks.ts`). A quiet one only adds its light to what lies behind it; from half strength on the dot with its shadow comes in, and at full strength (close in, the Star systems tool in hand, one that is chosen or belongs to a realm) it is what it was, to the letter; on a light sky too, where added light would not be seen. Every galaxy of the new look, moving and at rest, in the app and in what it exports.

**Judged** (`d3038-1-points-of-light.jpg`): over five finished galaxies at three strengths and both kinds of screen; in the app an own galaxy along its bar and from above, 1,916 x 1,118. **Tried, not kept**: smaller and brighter points (white specks everywhere). The Milky Way too. **Checked.** Types, a test (`galaxy6-first-view.test.ts`), the galaxies' tests, the build.

## D3037 (28 December 2026): from the side the heart is one round body, no dark notch over it

**Why.** The user, 28 December: "You need to bring it back, and if it's quick, then improve it even more ... the appearance is the number 1 priority" (D3034). The plainest fault left in a whole galaxy, seen from low down: with the bar pointing at the viewer a dark notch stood over and under the heart, light to both sides of it; in *Big middle* from every side, like a butterfly.

**Cause.** The middle is drawn from a map that tells for each place how much light stands there and how deep, one depth for all of it: the mean. A thin bar (180 parsecs) lies in a round body (900): along the bar's bright line, and at the heart's bright point, the mean is nearly the thin one's, so the round body was gone just where it is thickest.

**What** (`layersOf`, `galaxy6-photo-glsl.ts`). From the mean depth it is worked out how much of the light is in the thin layer and how much in the round one, and each is drawn at its own depth: in the rays, in the stars drawn one by one, and by the same text in the moving view. The *Boxy* dial goes from this law to the one before (its bright body raised off the plane needs it: without, the peanut was a plain dome). Nothing is added: the same light, at the right height. From above nothing changes that one could see.

**Judged** by eye, before and now (`d3037-1-round-heart.jpg`): in the app, finished, 1,916 x 1,118, an own galaxy and the Milky Way along the bar; quick pictures of these and seven kinds of the studio from two sides and more: better or the same everywhere. From above the Milky Way is the same (0.07 of 255 apart in the mean, 14 at most), so its own picture from above stays. The starts' small pictures are made again, each looked at large.

**Tried, not kept.** The round layer raised as the bright one is, by the *Boxy* dial (a thin upright spike over the peanut's heart, seen along its bar); the raising left out where there is a bar (no peanut). The heart's own light at its own depth in the mean: a faint darker line over the middle of *Big middle*, 4 % deep.

**Checked.** Types, the galaxies' tests (`test/galaxy6-heart.test.ts`: along the bar the light only falls away from the heart; by the one mean depth it does not), the build; in the app itself an own galaxy along its bar and from above, finished, 1,916 x 1,118; all 2,912 tests, with the moving view's work joined; on Apple's graphics, moving and finished (GitHub's Mac, run 52223822113), looked at closely: right. `MADE` is 4: finished galaxies kept on a computer are made anew once.

## D3036 (28 December 2026): no galaxy stays coarse for ever: one hiccup no longer cuts the finishing into millions of slices

**Why.** Found while proving D3035 on GitHub's Mac: 3 of 27 views at rest were not finished after five minutes. To the user such a galaxy simply looks worse than it should, and stays so (D3034).

**Cause.** A finished picture is drawn in slices, and the app learns from each how much the card can do in one. One slice of two stars, the last of a list, took a tenth of a second (a card busy elsewhere, a program's first use): so a star was held to cost 50 ms, thousands of times too much. From then on each slice drew a single star, and a single one teaches nothing: four million slices to go. The same way every slice that waits 30 ms and more on a busy computer was held to be work, and they shrank without end. Since D3031 (the Windows installer of D12014; not the Mac app of D12013) more often than before.

**What** (`galaxy6-view-costs.ts`). On a card: a slice with next to nothing in it, by the first cautious guesses, tells how long a slice waits (up to 80 ms, for 20), and may show a kind of work cheaper than thought, never dearer; no kind is held to be dearer than twenty times its first guess; and until the galaxy's own rays were seen, a ray counts at least a quarter of it, so that the slice after the empty sky is not far too long.

**Measured** in a model with the Mac's own times (seconds a picture: the middle of all, one in twenty; the longest work in one slice; before → now):

| The card | before | now |
|---|---|---|
| calm | 1.7, 2.0; 342 ms | 1.9, 2.0; 107 ms |
| a hiccup now and then | 6 s, 16 of 120 never | 3.6, 6.4; 104 ms |
| busy a second in three | 5 s, 56 of 120 never | 1.9, 2.9; 258 ms |
| every slice up to 30 ms longer | 29, 42 | 3.0, 4.3 |
| every slice 30 to 90 ms longer | never | 11, 17 |
| twenty times as slow | 27, 28; 1.5 s | 21, 21; 1.3 s |

**Tried, not kept**: letting go of a price that the next slice proves wrong (never stuck, but minutes on a busy card); a slice cut smaller that takes as long was waiting (no better); a longer memory of the dearest rays (hiccups last longer).

**Proof.** `test/galaxy6-costs.test.ts` plays those cards (the rule before fails it). On GitHub's Mac (run 52213900414, an own galaxy, 3,832 x 2,236): 12 views, all finished; 2 to 11 s after the hand let go (far 2.3 to 6.4, close in 4.7 to 11.4); eight of them were seen a second time, six of those after the map was opened again: the same to the last bit.

## D3035 (28 December 2026): close in, on a graphics card, the finished picture took its finest gas from other places

**Why.** The user, 28 December: since the speed step the look "has gone down a bit. You need to bring it back" (D3034). So the finished pictures of the app before step 9 and of this one were drawn on GitHub's Mac and laid side by side. **Close in the new one was wrong** (`d3035-1-close-in.jpg`): thin dark cracks and red squiggles where nothing is, the true dust lanes smeared: 12 % of the points more than 8 of 255 off, 189 at most.

**Cause.** Close in the gas is read from up to 32 finer pieces; one small table on the card told the rays which piece lies where. A finished picture is drawn in many parts, over many frames. Since step 9 (D3031) the app looks at two other views meanwhile, on a graphics card, to have their programs ready for the next movement (`rehearse`), and asked which pieces those would have: that wrote their table over the one in use. The parts drawn after it had the threads of other places. Every real card was hit, in every view close in, the Windows installer of D12014 too; not the Mac app of D12013. **Nobody saw it because without a card, as here and in all tests, that code never runs**; and on the Mac only moving pictures had been judged.

**What.** Every set of pieces has a table for itself, written once (`Near6.close`; twelve are kept, the longest unused one is written anew). Nothing else of a picture changes.

**Proof.** Here, with that asking played by hand between all frames of a close-up (958 x 560): the old code makes the same cracks and squiggles; the new one the same picture, to the last byte, as left alone. A test holds it (it fails with the code before). On GitHub's Mac (run 52209728495, the Milky Way, 3,832 x 2,236), against the picture of the version before step 9: close in 0.66 % of the points more than 8 of 255 off, 78 at most (finer threads: always 32 pieces now, D3034), with the fault 13.06 %, 189 at most; a little nearer than whole 0.08 %; from above and the side the same (1 and 13 at most, on hardly a point).

**From it.** What is judged at rest is to be drawn on a real card too, not only here.

## D3034 (28 December 2026): the look before and after the speed steps: one loss found and mended; no smooth blue patches

**Why.** The user, 28 December: with the speed step "the appearance, aesthetic, beauty, and quality of the galaxies has gone down a bit. You need to bring it back, and if it's quick, then improve it even more ... the appearance is the number 1 priority above all else". (How a galaxy looks while it moves and just after: D3033.)

**Compared.** Finished pictures of whole galaxies, 1,916 x 1,118, without a card: the Milky Way from three sides before step 9 (`c8b8186a`) and after it: the same to the byte; a galaxy by lot before both speed steps (`89604345`) and now: at most 2 of 255 apart, on 0.03 % of the points. The largest picture drawn was the same all along. On GitHub's Mac, through Metal, the Milky Way of `c8b8186a` beside this one: from above and from the side the same (at most 1 and 14 of 255, on hardly a point), a little nearer too. **Close in it was wrong: D3035.** (That was the loss the user saw; the one below is small.)

**A smaller loss.** Close in, the gas is laid anew in finer pieces, 32 at most. On a card their number hung on how quick the card was held to be at the moment the galaxy was got ready. A galaxy that lies on this computer (every map opened a second time, D3030) is ready before anything is known of the card: 8 pieces, so its finished dust was half as fine in every view nearer than the first (at zoom 1.5 cells of a whole pixel for half of one; on a Retina screen two pixels for one). A newly made one hung on chance: GitHub's Mac came to 32 or 16. Now a card always lays all it has room for (without one 8, as before). Seen: little; the mean 1 of 255 at zoom 2.4, the finest detail 2.5 % weaker at one pixel a point.

**Better than before: no smooth blue patches** (`d3034-1-blue-patches.jpg`; a fault known since D3030). Two causes, both among stars too old to be seen one by one:
- *A lucky stretch.* Where stars are born is left to chance in stretches; one held a tenth of all that were born 35 to 55 million years ago, eleven times its share: a patch with an edge, as if laid on with a brush. Those older than 35 million years have mixed: no stretch gets more than some seven times the usual (`mixedIn`; the studio's quick picture alike).
- *Beside a long bar* nothing was drawn apart by the pattern (D3030), so a patch of gas kept its births of 300 million years in one place: a smooth egg. They drift apart along their own orbits now, for as long as they are old, not for 20 million years.

Judged at full size, finished, before and now: four galaxies by lot, Barred, Fleecy, Ragged dwarf, Starburst, Two bold arms: patches gone or torn, nothing else the worse. The default Milky Way is untouched. `MADE` is 3: finished galaxies kept on a computer are made anew once. The starts' small pictures are made again.

**A test that did not see it.** What tells when `MADE` must be raised never looked at the clusters, which go to the card as lists: it does now.

**Weighed, not done.** The finished picture at a Retina screen's full size (it is drawn at 0.7 of it, before the speed steps too): twice the time for what the eye hardly sees. More pieces than 32: memory. The oval that is left beside the bar of *Barred* is a true cloud of stars: softened, not gone.

**Checked.** Types, all tests (2,885 of 2,887; the two are step 9's, under way), the build. In the app itself, in the test browser: an own galaxy (90210) at 1,916 x 1,118: finished, no blue patch, no error, opened again the same to the byte. The pictures judged are those the final code draws, to the byte. On the Mac: with D3035.

## D3033 (28 December 2026): while it moves a galaxy looks as it does finished (step 9, second part)

**Why.** The user, 27 December: "make it perfect, it needs to look exactly as it looks when fully rendered when moving the camera around"; 28 December: "the appearance is the number 1 priority above all else". So the look goes before the number of pictures a second: the finest picture a card can make some 30 times a second, of full size.

**A moving frame against the finished picture of the same camera** (whole galaxies, 1,916 x 1,118, the finest pace; fine structure under some 3 pixels: how much there is of it, how alike it is; 1: the same. Two *finished* pictures whose rays only fall otherwise are alike 0.84 low and 0.76 from the side):

| | before (D3031) | now |
|---|---|---|
| the Milky Way from above | 0.84, 0.87 | 0.99, 0.97 |
| ... from low down (12 degrees) | 0.73, 0.44 | 0.97, 0.93 |
| ... from the side (4 degrees) | 0.70, 0.44 | 0.94, 0.93 |
| ... close in (zoom 2.4), from above; from low down | 0.78, 0.77 | 1.02, 0.97; 0.95, 0.83 |
| the Sombrero, one like M51, the studio's, a big middle: from above | | 0.98 to 0.99, 0.97 each |
| ... from low down and the side | | 0.87 to 0.96, 0.82 to 0.96 |
| in a drag in the app on GitHub's Mac, a share of a small card: from above; low; moved sideways; close in | 0.80, 0.81; no like frame | 0.90, 0.90; 0.91, 0.89; 0.96, 0.95; 1.04, 0.87 |

Pictures: `d3033-1-on-a-mac.jpg` (out of drags in the app), `d3033-2-other-galaxies.jpg`; how it is measured: `docs/research/galaxy-look/b9/README.md`.

**What a moving frame was**: a formula for the light, a ray for every 24th to 64th pixel put right by the frames before, haze for the faintest stars, on GitHub's Mac 0.45 as large each way. **What it is**: made whole, each time, from the galaxy alone, by the finished picture's own rule. Nothing is carried over from the frames before, so nothing trails or swims.
- *The dust* (`galaxy6-live-light.ts`): a ray straight to it for every pixel; close in as far apart as the galaxy itself is fine there. *The light*, which is smooth, is gathered beforehand by few rays, at seven places along the way, each put before or behind the dust. *The gas that stands up* off the disc has rays of its own. From the side, rays and light stand close up and down and wide across: twice as alike for the same work.
- *The stars*: up to two million one by one, each behind its own dust, at the height the disc has there; the faintest out of a picture of them laid anew as the view goes, a piece beside each frame, and so the finer pieces of a close view. The far stars do not fade any more while the view turns.
- *The pace* (`galaxy6-live-pace.ts`): six of the nine are of full size, and the rays that make the dust sharp are saved on last; a smaller picture only after full size was tried in a movement and was too slow (without a graphics card the coarsest at once, as before). A frame's time is the galaxy's part and what the page has of every frame: before, GitHub's Mac, whose page takes 10 to 20 ms, was given ever smaller pictures for time that could not be won so. How fast a card is is told once it is awake and has nothing else to do (asleep it looked four to thirty times too slow there, and timed right after a frame of another kind three times too quick: ten pictures a second), and by the better part of the last forty frames: a slow moment changes nothing.
- *Apple's cards*: one word in a program (a test whether a number is one) had them do all its arithmetic the slow way. It is told by the number's bits now; a test keeps the word out. *Nothing waits for ever*: every mark set on the card has a limit (`galaxy6-marks.ts`).

**Tried, not kept.** The heart in a program of its own. Rays wider apart in whole views (the dust turns to blots). The dust between two rays told by the maps from low down. More looks along a ray at the gas that stands up (stronger threads, no more alike). The pace judged by the middle one of five frames (it went to and fro), or by trying a coarser one out (chance crept in).

**At rest nothing changed**: seven galaxies in three views each are, to the byte, what the code before this step makes with the parent session's D3034 to D3037 put in (those change the finished picture, this does not).

**Checked.** Types; all 2,915 Node tests; the build; 23 parts of the browser test, with the last code drag, moving, lively, final, studio and shots. *GitHub's Mac* (run 52239389407): a finished galaxy moves at full size nearly all the way (not in the first turn from the side on a Retina screen), 20 to 40 pictures of it a second, on a Retina screen 16 to 35 (the page 37 to 60); let go, as large as at rest within 0.2 s, whole and sharp after 0.5 to 2.1 s, finished after 1.1 to 5.6 s. *Windows* (run 52232637628, no graphics card there): all 116 programs right, at most 16 pictures each, 32 s for all; held too slow for whole frames in the first second, moving as before.

**Not good enough, said plainly.** GitHub's small Mac does not have 30 pictures a second everywhere at full size: from low down, the side and on a Retina screen a frame takes 28 to 42 ms, and now and then a tenth of a second. Low down and from the side it is a little softer there than finished (paces 2 to 5: the finest dust 0.7 to 0.9 alike, from the side a little streaky), and the light a twentieth too strong. A card timed wrongly all the same is put right by the movement itself only to some 20 a second. The hard white flecks the parent session found in thick dust in the finished picture are in the moving one too, by the same rule (mended in both, D3039). Not known: the user's own Mac, a real Windows card.

**Put right by the parent session (28 December, after the user's eight hours: words and the bench, no code of the app).** The numbers of the table's last column, but the Mac's, are of *stills* (a camera where all had been laid beforehand), those before it of frames out of movements: not like for like. Out of the same movements, the finest pace, by `moving.py`: from above 0.84, 0.87 → 1.01, 0.95; low 0.73, 0.44 → 0.97, 0.90; from the side 0.70, 0.44 → 0.94, 0.89; close in 0.78, 0.77 → 1.02, 0.76: as much grain as finished, but no more alike, for in a turn the faintest stars come from the picture laid before it. By eye the same stars in the same places.
- *Known, small, not mended*: close in, star clouds wider than some 16 pixels keep 0.93 to 0.96 of their blue while the view moves, the worst places 0.74 to 0.9; whole galaxies nearly all of it; all light together is right (1.00). Hardly visible. Cause as far as known: the faint stars are laid over the haze less their own mean of eight by eight pixels (`MEAN_FS`, `FAINT_FS`), as if the haze had each of their crowds; it has the maps' smooth light alone. The loss goes with the limit of the old and middle-aged stars, among whom the strayed young stand in crowds (`crowd()`). A mend, not tried: for these and the young take off what the maps truly have of them. First let a frame draw every star one by one (`MOST_LISTED.card` and pace 0's `stars` at 2e7): if the worst places come to 1, this is all of it.
- *Not mended, cause not found*: close in, on GitHub's Mac at one pixel to a point, a faint regular hatching (2 to 3 of 255) in smooth dust while it moves. The rays' lots shuffled changed nothing here.

## D3032 (27 December 2026): no white dots in a galaxy's heart on Apple's cards

**Why.** Found by step 9 on GitHub's Mac: the finished picture from the side had a few white dots in the very middle, before that step too. **Cause.** The disc's warp asks for the angle of every place, and the exact middle has none: Apple's
cards make no number of it, others nought. **What.** There it is nought everywhere now (`warped`). `MADE` is 2: finished galaxies kept on a computer are made anew once, or the dots would stay. **Checked.** Six finished pictures (two galaxies, three views, small) before and now without a card: the same to the last byte. Types, all tests, the build. On GitHub's Mac (run 52176029325): the heart from the side in three finished pictures before, dots in each; in three now, none (other galaxies of the same kind, by lot).

## D3031 (27 December 2026): a galaxy that moves is a true picture in every frame (step 9)

**Why.** The user, 27 December, on their own Mac: "whenever I move the mouse around, it looks like a flat plain until I stop moving the camera. And if I move quick enough, I see black borders around the edges of the frame", "almost at a few frames per second", "it feels delayed"; and "seamless without loosing quality" (`BRIEF_9.md`; the marks, written before the building, and all tools: `docs/research/galaxy-look/b9/README.md`).

**Before and now** (`b9-1-*.jpg` to `b9-3-*.jpg`: pictures taken during a drag beside the finished one of the very same camera; `b9-film.mp4`: both ways side by side):

| | before | now |
|---|---|---|
| **In the pictures** (whole Milky Way, 1,916 x 1,118, played here at the middle pace), turned from above: light off on average, at one place in a hundred (of 255); fine structure alike (1: the same) | 3.3, 13; 0.49 | 1.3, 6; 0.87 |
| ... turned from the side: the same; things out of their place; not found again | 9.9, 58; 0.04; 95 pixels; 18 % | 1.6, 10; 0.44; 1 pixel; none |
| ... tilted from above to the side | 25.5, 176; 0.24; 118 pixels; 95 % | 2.4, 17; 0.54; 1 pixel; none |
| ... drawn away fast: of the picture black | 64 % | none |
| **GitHub's Mac** (Apple's graphics, a share of a small card), 1 pixel to a point: pictures of the galaxy a second | 0 to 1 | 45 to 62, the page 51 to 60; there 20 to 38 ms after the hand (the wheel 63) |
| ... after letting go: as large as at rest; the exact finished picture | finished 8 to over 20 s | 0.03 to 0.11 s; 1.0 to 1.9 s |
| ... 2 pixels to a point (Retina): pictures of the galaxy a second; then as large as at rest, finished | not measured | 34 to 59, the page 51 to 60; 0.05 to 0.16 s; 1.6 to 4.0 s |
| **Without a graphics card** (here, whole galaxy): frames a second, turning; zooming | 20; 18 | 31; 39 |

**What was wrong**, by measuring. A moving picture was a job of many parts, in slices, each waited for, its price guessed from times that held our own waiting: so small pictures, and few. Between two of them the last one lay as a flat sheet just as large as the window. The map drew the galaxy a second time after every frame; the studio lost the pointer's steps while it drew. Without a card the map drew the same view three to four times between two steps of the hand, and waited each time for all the card had been given.

**What was done.**
- *A true picture for every frame of the screen, on a graphics card* (`galaxy6-live*.ts`): a ray for every 4th to 64th pixel, with its depth; what the frames before saw is carried by that depth to where it lies now and set right by the new rays; up to two million stars, brightest first, out of lists laid once on the card, each at its place and height behind its own dust; a developing of its own. All in one piece; nothing in it counted, measured or waited for.
- *As fine as the card can* (`galaxy6-live-pace.ts`): a frame's cost is counted beforehand and set right by the card's own times; nine paces, size saved on last; at most two frames under way. A card is judged at rest, by frames nobody sees, and called too slow only when four looks one after the other say so (one hitch had made GitHub's Mac "too slow" for good; its Windows machine, without a card, was "quick" with a picture that has no stars yet). What the next movement needs is made ready at rest too.
- *Let go*: up to eight frames as large as the picture at rest, their rays added up; then the finished picture passes in over the same view.
- *Without a card, or on one too slow* (`galaxy6-net.ts`): the last picture lies on a net in space, by how deep each thing in it lies, a small picture of all the galaxy behind it: solid for turns of some degrees, never a border. A step of the hand is shown first, the work goes on after it.
- *The page*: the map draws once for a frame of the screen and takes the galaxy's frame without a copy; the studio follows the hand by itself. Slices at rest hold as much as they are meant to (a Mac's clock had made them ten times too small). Help's computer test tells the moving numbers too.
- *Black patches from the side, on Apple's cards alone*: a row of stars through the heart stood black till the view rested. For the galaxy's exact middle the program that lays how high the gas stands asks an angle, which a point has not: there no number comes of it, a ray through it brings dust that is none, and half the old with half the new keeps that for good. A star whose rays bring none keeps the dust it had, and none is drawn with one (`B9_HOLES` finds such numbers): in the Mac's frames no black block is left (up to 10,359 in one before).

**Tried, not kept.** Fine dust read straight from the maps at every pixel (glittering specks). A ray's own pixel set wholly (rows of dots). Rays 4 by 4 from the side. More stars, or a ray for every pixel, for a sharper view from the side: no more alike. The dust before each star told by the frame's rays from above too. The net covering by how much galaxy each knot has. The far sky left out where it is dimmed (its brightest stars blink). A coarser pace for Retina: by then the page's own share is the larger. Without a card: work ahead of every frame, or at once after it (fewer steps of the hand).

**The same pictures at rest, to the last byte**: nine galaxies in three views, small, and the whole Milky Way and one like M51 in three views at 1,916 x 1,118, taken with the code before and with this one: every one the same; and after any movement, on the net or in whole frames (browser test, part `moving`).

**Checked.** Types, all 2,897 Node tests, build; every part of the galaxy's browser test with small galaxies, on the last code. GitHub's Mac (Metal, run 52168062309, the last code): the table. GitHub's Windows (Direct3D, no graphics card, run 52164273534): it takes all 55 programs of a moving view, none wrong, at most 15 pictures each; its net 33 to 43 frames a second, no border. **Shared files touched**: `SpaceView.tsx` (a frame of a moving galaxy asked for once), `mac.yml`, `windows.yml` (the run `galaxy` is about moving now, `galaxy-made` the one of D3030).

**Not good enough, said plainly.** *From the side and low down* the finest dust is alike 0.3 to 0.5 while it moves, for a mark of 0.7 (more than two tries). *GitHub's Mac* takes the coarsest pace, 0.45 as large each way: the right galaxy, softer while it moves; on a better card finer. **Not known**: the user's own card and any real Windows card (Help's computer test tells it). *The last fineness* after letting go takes 1 to 4 s there, not half a second; the first picture as large as at rest is well under it. *A session's first movement* is coarser for a quarter of a second. *Without a card*, turned fast from the side or low down, things stand up to 55 pixels off; the studio while a galaxy is made 16 frames a second (20 to 25 before). *The far sky* dims while a view turns, as before (D3011). **Found, not touched**, for the picture at rest was to stay as it is: on Apple's cards the *finished* picture from the side has some white dots in its heart, before this step too, from that same middle; the mend is one line in `warped` (`galaxy6-glsl.ts`: no angle asked where the warp is nought) and should leave every other place as it is (reckoned, not tried).

## D3030 (26 December 2026): the new galaxies made fast, no picture the worse for it (step 8, first part)

**Why.** The user, 22 December: "Quality and aesthetic is #1 priority. Performance is second highest priority"; now its turn, and no picture may lose by it (`BRIEF_8.md`). All here is measured without a graphics card; GitHub's machines wait for the user's leave.

**Before and now**, whole galaxies at 1,916 x 1,118, nothing else running, by one tool (`docs/research/galaxy-look/b8/measure.ts`; the tools: its `README.md`), in seconds:

| | the first picture | all its shapes | finished | the page stood still for over 0.05 s |
|---|---|---|---|---|
| *Make one now* | 6.2 -> 4.0 | 47 -> 32 | 438 -> 210 | 835 times, 62 in all, at most 0.63 -> 5 times, 0.5, at most 0.19 |
| the studio opened | 5.7 -> 3.1 | 39 -> 34 | 325 -> 232 | 20 times, 2.9 in all -> 3 times, 0.3 |
| a start chosen ° | 1.7 -> 1.0 | 41 -> 27 | 360 -> 204 | 26 times, 2.8 in all -> 3 times, 0.2 |
| a slider let go ° | 0.8 -> 0.8 | 42 -> 28 | 386 -> 201 | 24 times, 3.1 in all -> once, 0.06 |
| a dial of light alone | 0.7 -> 0.7 | 16 -> 12 | 25 -> 19 | 10 times, 1.0 in all -> never |
| *Use this galaxy*: the map ° | 1.8 -> 1.6 | | 103 -> 24 | 175 times, 13.5 in all -> once, 0.16 |
| a map opened again | as made anew -> 6.0 | | 26 | |
| a kept galaxy (of the looks before) in the shot editor | | | | 127 in one go -> 5 times, 0.4, at most 0.1 |

° before: taken two hours earlier, the machine some 15 % slower. Memory: the card's pictures at most 735 -> 550 MB, its process 990 -> 800, the page's 1,240 -> 1,030.

**Where the time went** (*Make one now*, 362 s of drawing; `now` lists it program by program): the finer pieces of the whole view 51 %, its gas in all four sheets 24 %, the picture at rest 11 %. By program: the parcels of gas laid through the flows 62 %, the same finished picture drawn again and again 9 %, blurs 6 %, rays 8 %. The processor: births 12.5 s, foundations 8.6, both in one worker. **On a real card** (a guess) parcels, blurs and rays cost next to nothing; what stays is the processor's part, reading back, and making some fifty programs.

**What was done**, by what it gained.
- *Nothing twice*: the pieces of a whole view are laid at once into their sheets, no parcel that reaches none; what every parcel worked out for itself (its strand's numbers, the noise's corners) is worked out once; a map at rest is drawn when something is new (2,588 -> 48 times).
- *The processor's part by the workers at once*: the foundation in parts, births, wisps, clouds, haze, star lists.
- *Kept on this computer* (`galaxy6-shelf.ts`, `galaxy6-shelved.ts`): the finished galaxy of a map lies in the browser's own store, the last four, some 270 MB each; nothing of the project is written, and one that is gone is made again. `MADE` there is raised when a galaxy is worked out another way (`test/galaxy6-shelf.test.ts` tells when).
- *Never held up*: without a card the page stood still whenever it asked the card for something (a picture taken from its canvas, whether a program is ready). Pictures come by a buffer now, once they are there. Kept galaxies' programs, small pictures and shots come in steps too (`galaxy-older.ts`, `stillSoon`), and their view at rest gives way to a picture made beside it. The picture from above goes before every other, for *Apply* waits for it (`facing`; first it shared the card and stood in line, and *Apply* took twice as long, beside a render for as long as the render): 5.0 s from the click till the studio is closed, 6.7 beside a render, at most 0.15 in one piece; before 4.7 and 5.0, the page frozen for 3.2 and 3.6 of them. While a map is being opened, or a window drawn larger, nothing is made for sizes gone a moment later, and what lies on the card's canvas is taken before the card gets more to do (that alone was 0.7 s at the click on *Use*; `test/galaxy6-view.test.ts`). Variations, a film, a poster: at most 0.07 s in one piece. What is left of a click on *Make one now* or *Use* is the page opening the map.
- *A poster, film or render beside other work* crawled, at worst for ever: every slice told how far it was, the whole window was drawn anew each time, and the slice after it seemed as dear as that wait; so the slices grew ever smaller, down to single stars. It is told four times a second now, and work seems dearer only for as long as it was *seen* under way (a sync object before each batch too, `Costs6`). Four posters at once here: 40 s and more each -> 10 to 14; one alone 9.8 -> 7.8.
- *Painted quickly, several strokes were one step of Undo* (all had one name, and what one control does within 1.2 s is one step; it showed once the page no longer stood still between two strokes): each is one now, and so is each ring added or taken away.
- *The Export page's guess of a shot's size* was twelve times too small for a new galaxy (it was read before the picture was there); it waits for it now: 6.5 MB for files of 11. *Small pictures* are taken of the map's own galaxy; *the programs of the looks before* are made only when such a galaxy is drawn.

**The same pictures.** Nine galaxies, three views each, as plain numbers before and now (`b8-1.jpg` to `b8-3.jpg`). Of the six that were to stay as they were, three pictures of eighteen are the same to the last byte; in the others at most one point in 900 differs, by 2 of 255 at most, the middle one by 0 (the same sums added in another order). The other three galaxies changed on purpose and were looked at at full size. Kept galaxies: `stills` the same to the last byte, 18 of 18. **Three faults of the look mended** (seen by the parent; two trials each; `b8-4-faults.jpg`): *Ragged dwarf*'s straight dark lane from the side (its dust hangs in loose clouds now); *Barred*'s two blue strokes; the row of tufts from the side of a galaxy made by hand. Seven starts' pictures taken anew.

**For a real card** (point 5): `windows.yml` and `mac.yml` have a run of their own, some minutes, started by nobody (how: `b8/README.md`); rehearsed here with small galaxies. It fails if a program reads more than 16 pictures (here: 9 at most, D437). Help's computer test says the same main numbers in a line one can send.

**Tried, not kept**: births in smaller groups (under a tenth). The picture shown before the work, while the view moves too (20 frames a second against 22, zooming 20 against 27). What six variations share made once: they share a foundation in 20 of 378, some 5 %. Not tried: the flows' wander read from a picture, or the places worked out more coarsely (neither to the byte). The parcels have had their two trials; the next piece would gain under a tenth.

**Checked.** Types, build, all 2,868 tests. Bench `fullest`: no cell without a number (65,500 at most, held by the guard of D3024). The browser test's 21 galaxy parts, all of them with small new galaxies (`stills` 18 of 18), and what the last mend touches again on the last code; with the looks before `studio`, `face`, `drag`, `resume`, `slices`, `starts`, `brush`, `film` and `shots` from the draft on: `final` and the beginning of `shots` stop there where they stopped before this step (the notes of `galaxy.md`). **Shared files touched**: `windows.yml`, `mac.yml` (an input and a job each), `SpaceView.tsx`, `scene.ts`, `map-pictures.tsx`, `Presentation.tsx`, `export-driver.ts`, `main.tsx` (for the tests).

**Not good enough, said plainly.** Without a graphics card a finished galaxy still takes over three minutes. How fast a real card is, is not known. Help's computer test still holds the page while it times the looks before (11 s without a card, as it did). A dial of a kept galaxy's shape still holds it for half a second at every new shape in the studio, as it did. A kept galaxy's view crawls beside other heavy work, for the price of its slices counts the waiting (`galaxy-slices.ts`, as before: twelve samples beside four browsers 262 s before, 124 now). **A fault outside the area**: the Earth's finest coasts are got ready in one piece, 0.1 to 1.1 s, some two seconds after a start (`readySteps`, `basemap.ts`); that is what holds up *Make one now* longest.

## D3029 (26 December 2026): every galaxy made from now on has the new look, kept ones keep theirs (step 6f, second part)

**Why.** The user, 26 December: old galaxy maps stay as they are, "I just want the new ones" (`BRIEF_6F2.md`).

**The switch** is built as the area's page had it (its table and what holds the rule: `docs/streams/galaxy.md`, "The switch"). `test/galaxy6-kept.test.ts` walks the whole table on a project really saved by eight versions before (`b6/save-kept.ts`). One thing simpler than planned: `On6` has no `of`; who has the look is one rule, always (`draws6`). **The starts' pictures** stand on their tiles the moment the page opens.

**Faults seen with the new look on, mended** (looked at in the app, before and after):
- *Barred, "fewer arms" showed more* (`b6-58`): with one arm, the second's births went to the short pieces all round it. One arm alone now has fewer births, fewer loose pieces and a dimmer disc between (`Shape6.lone`); so has the arms' slider at one. A kind past Sd, whose others have faded, is as it was.
- *A map without a galaxy, and no word of one coming* (seen by the parent): a line at the map's foot counts ("Getting the galaxy ready… 40%"); a map opened again shows its own kept picture from above from the first second, as the Milky Way does (D3015).
- *A map just made could stand empty for twenty seconds* (two runs of six): a small picture asked for on the page before, which nobody looked at any more, had the card for itself. Small pictures wait now until the map shows its galaxy with all its shapes: after 43 s, before 60 to 95 (`b6-60`).
- *A slider beside a render, poster or film was not answered at all* (0 times in 24 s), and the render took 90 % longer: the page's own drawing was booked as the soft picture's cost, which so grew without end; and a drag over the finished galaxy's own place threw the soft picture away. Now every 3 to 4 s without a graphics card, the render 6 to 10 % longer.
- *The zoomable picture* (2.38 levels from the render since D909's mark of 2): not the new look's making but its stars and grain, single dots, smudged by the tiles' compression. Tiles of these galaxies are kept closer (0.97; others as before, 0.92): 1.13.
- *The picture from above* that a computer without 3D graphics shows was made for the studio's galaxies alone, and only if the map stayed open until it was done: now for every new galaxy that has none (*Make one now*, *Another galaxy*, a map closed too early), after the map's own picture, and 0.8 MB in place of 6 to 8.
- *Small pictures* kept the one before under a new word until their own was made, which takes a second or more now: after half a second they say "Drawing…"; so does a poster's preview, which stood empty for a minute.
- *A shot's small picture* lay under the map's names and rings, each as large as on the map (every map of space, before the switch too). *A project whose map is a galaxy* had no picture on its tile but the one taken as the window closes: now the map as it is on screen.
- The bar under the studio's picture stood at nought and then was full: it tells how far the finished galaxy is. A render's, poster's and film's guessed time went by the old look's pace: they have their own now, by the rays they take. *Edit the galaxy…* as high as its neighbour (seen by the parent); *Winding* on the New map page stood under *Radius*. *Surprise me* is gone from the last comments.

**Help's computer test** makes a new galaxy once, from letting go of a slider to its finished picture (two minutes at most, then "more than 2 minutes"), and says beside it what one of the look before takes; the time left counts the galaxies in (it said "less than a minute" for three).

**What it is like to use**, at 1,916 x 1,118, **without a graphics card** (on one: not known, step 8), whole galaxies, nothing else running. There is always a galaxy to see and to work on, soft, then sharp; the studio says which, the map counts. Six variations come one by one, 28 s each.

| | the first picture | with all its shapes | finished |
|---|---|---|---|
| the studio opened (there in 0.4 s) | 4 s | 37 s | 4 min 43 s |
| a start chosen | 0.9 s | 31 s | 4 min 31 s |
| a slider dragged: every 0.6 to 0.9 s; let go | 0.8 s | 31 s | 4 min 40 s |
| a dial of light alone | 0.4 s | 16 s | 27 s |
| *Use this galaxy*: the map | 0.8 s, the studio's finished one | | |
| *Make one now* (the page just opened) | 7 s | 43 s | about 6 min |

**Checked.** Types, all 2,832 tests, the build, on the joined code. The whole browser test with the new look, part by part (`stills`: 18 kept galaxies the same to the last byte), and the galaxy step of the shared one. `b6/studio.ts`, every stage, on the pages of D3027 (no program reads more than 9 pictures, D437). Looked at with a new galaxy and a kept one (`b6-59`): the New map page, the list of maps, the map, the studio, render, poster, film, shot, export, the projects page, the map without 3D, Help's computer test, and a planet's globe flown out along its links to the galaxy. Six galaxies before and now, each from above, aslant and from the side: `b6-54` to `b6-56`; the studio on three topics: `b6-57`; what a map shows meanwhile: `b6-60`.

**The browser test's expectations changed.** Because a galaxy made at once is a studio galaxy now: in `studio` its arms, winding and pattern are open on the map, and the older galaxy with these fixed (there, in `keys` and in `face`) is made by the test itself (`keptSix`). Because of the look: the number it carries is 6 (`face`, `arms`); its picture from above comes after the map has opened, at `space.face` (`face`). The test runs with the new look and its small galaxies unless `GALAXY_LOOK6=off`. In the shared `workflows` one's own galaxy is a small one too (it had the look before). Not the look's doing: `shots` and `resume` open the Shots page themselves. New: `ride` ends on the project's picture, in `face` *Another galaxy* gets its own.

**Shared files touched**: `commands.ts` (`setGalaxy`), `MapGallery.tsx`, `SpaceView.tsx`, `space-renderer.ts`, `PosterDialog.tsx`, `poster.ts` (an option), `map-pictures.tsx`, `thumbnail.ts`, `detail-test.ts`, `styles.css` (two unused rules), `main.tsx` (a comment), `workflows.e2e.ts`.

**Not good enough, said plainly.** Without a graphics card a finished galaxy takes over four minutes and a small picture half a minute (the map's own in the list stays empty until the map's galaxy is finished): step 8. A kept galaxy in the shot editor holds the page some two minutes there, as before the switch. How long a new galaxy's render will take is not said until one was made on that computer. On *Barred* two faint smooth blue strokes stand near the ends of the bar. The example project's Milky Way has the look before (left alone: the user wants no work on it). **A fault outside the area, not touched**: the Export page of a project without shots tells of a button "+ Shot", which stands on the Shots page alone (`Presentation.tsx`).

## D3028 (26 December 2026): no "Surprise me" anywhere in the app

**Why.** The user: "also get rid of the surprise me thing", then "nah i want all "surprise me" type things to be removed from the software".

**What.** There were two: the Galaxy Studio's (goes with the new layout, D3027) and the star maps' look (*Stars*, *Ready-made looks*: a look by chance), taken out here with `randomLook` and `hsl`, which nothing else used. These are the solar
system area's files (`SkyLook.tsx`, `sky-look.ts`), changed on the user's word while no session of that area worked. A map kept with such a look keeps it (its preset still reads `surprise`; a test holds it).

**Kept**, being other things: *Another* and *Try another* beside a variation number or in a maker (the same settings laid out again: patterns, rivers, trees, street plans, planets), and the custom star map, whose stars are placed by a number.

## D3027 (26 December 2026): the Galaxy Studio's new layout: a bar of topics (step 6u)

**Why.** The user: "it feels so disorganised and confusing how the things change", "not knowing what is changing what and if something is a slider type thing or a template"; "I don't want to add more stuff"; no "massively long menu"; "also get rid of the surprise me thing". Drawn first (`docs/research/galaxy-look/u6/drawing-*.jpg`), taken by the user, built as drawn (`BRIEF_6U.md`; built: `u6/built-*.jpg`). How a galaxy is made, its numbers and pictures: not touched.

**What.**
- *A bar of eleven topics down the left*, always there, in any order. Begin: Start. Change: Variations, Whole, Middle, Arms, New stars, Side view, Around it. Add: Rings, Paint. Finish: Map. Each is one page with its title and one line that says what it does; no fold "More settings". Ready-made galaxies stand on Start alone (a click replaces the galaxy: said there), six changes of your own on Variations, sliders on the others. A new galaxy opens on Start, a map's on Whole.
- *Which slider moved others.* Kind of galaxy says under it on which pages it moved sliders, those pages have a yellow dot until opened, and *Put those back* gives them the values they had, held as if set by hand; one Undo. It counts from where the kind stood when it was first touched. Sliders set by hand or locked never move, so are never named.
- *Nothing under the picture.* Above it the views, *Hold to see it before* and Full screen. On the right what the galaxy is, how common, its stars, a real galaxy like it.
- *One slider, one bar*: the pale stretch (usual) and the hatched one (past nature) lie on the slider itself instead of on a second bar below; the value at its right, short, the full words when pointed at. "Worked out from the kind" is now "set by the kind".
- *Surprise me is gone*: button, menu, function, tests, words. A galaxy kept with it as its start opens and reads as any other (a test). (The star maps' own button of that name: D3028.)
- *Moved*: the blue button and the film from the header to Map; My galaxies and this project's galaxies behind a button under the starts; the star systems' line to Map; the arms' names to Arms; the long list About this galaxy went, all it said stands at the sliders. The two starts seen from the side stand among the spirals.

**Faults found on the way, mended.** A quick click on *Add little galaxies* left "Preview" on the picture for good. At 1,366 wide Full screen was cut off once Before stood beside it (there it is its sign alone). The yellow dots outlived the galaxy they were about when another start was taken. "Bring back your own changes" stood over every page (now on Start alone). Undoing a new start opened Arms (two steps had one key).

**Checked.** Every page at 1,916 x 1,118 and 1,366 x 768 looked at: none scrolls at either size, nothing cut off or overlapping (at the small size still: a galaxy of eight arms, the film's window opened, Start with "Bring back your own changes" on it). Types, 2,798 tests, the build, on the joined code. The browser test brought to the new layout, every check kept but *Surprise me*'s, a part `topics` added (no page scrolls, dots, *Put those back*, its one Undo); run part by part. A film of a galaxy past nature is begun in 7 moves from the New map page (the mark is 7; it was 6). The look's bench (`b6/studio.ts`) finds the sliders on their new pages.

**A fault that was there before, not mended**: the browser test's part `final` stops at its zoomable picture: its tiles stand 2.38 levels from the render, the mark is 2 (1.0 when it was written, D909). The same number to the last place on the build before this step. What comes after it there (the studio beside a big picture) was run by itself.

**Not known.** Whether the words and the order of topics are the user's own: only the user can say.

**Tried and not kept.** All words of a value beside its slider (eight were too long for the row). Variations only after the first change, as before: a topic that is empty at first reads as broken.

## D3026 (26 December 2026): what the new look still needed: the side of the default Milky Way, small pictures, the starts' own pictures, variations one can see (step 6f, first part)

**Why.** Before the new look is switched on for users' galaxies (`BRIEF_6F.md`). The switch itself comes next (`AS_SHIPPED` stays); how it will tell a new galaxy from a kept one is worked out on the area's page ("The switch").

**The default Milky Way of new maps, from the side** (`b6-48`): the studio's one torn layer of dust and its drift (`WEB`, `SWAY`, D3025) in place of the upright tufts, by one function both plans call (`torn`). From 25 degrees up it is the same to the last byte (finished, 28, 40 and 89.9 degrees). A map made with it since 24 December shows the new dust as well: looks follow the app; nothing in the project changes.

**Small pictures** (`b6-49`). The fault of `b6-42` was the bench's, not the software's: that sheet was photographed straight at 639 by 373 dots, where the sky's stars, whose size is so many dots, are giants. The software photographs a map's size and makes it small: start tiles, variations, map cards and faces go one way. Measured on five kinds at 132 by 100 dots, against the finished large picture made small: 0.1 to 0.8 of 100 off, where the bench's were 6 to 13. Nothing was changed but one rule: a larger variation is seen whole (it ran out of its frame).

**The starting galaxies' pictures come with the software** (`data/galaxies/starts/`, 95 KB together; beside their twins: `b6-52`): all twenty, finished, at their twins' angles, 142 by 106 dots (twice what the studio shows). `startPicture(galaxy)` (`galaxy6-starts.ts`) gives a start's, or nothing where the picture would not be that galaxy (the look before, a locked dial, a ring), and `GalaxyThumb` shows one it is given at once; a test says which must be made again, by `b6/start-pictures.py`. The next step puts them in: one word (the area's page).

**Variations one can see** (`b6-50` before, `b6-51` now: the six of eight starts, "some"). As they were, 24 of 48 were the start's own picture again: more or fewer young stars, a bigger or smaller middle, longer arms, new stars more in the middle. The look was not at fault, the lots were: each moved its dial by a fifth of its range in nature, and a photograph sets itself by its galaxy's light, so a fifth more new stars is not seen. Two were wrong: *tighter arms* made the Milky Way a disc without arms (the kind went a quarter of the whole track, the smooth and the ragged in it), and *a bar* only made a smooth galaxy brighter. Now
- a dial moves by no less than the least step one sees (`LEAST`: measured on ten galaxies, 88 small pictures with one dial moved, its own for galaxies of old stars): one of them for "a little", one and a half for "some", 2.2 for "a lot"; where nature leaves no room for one, that dial is not offered;
- nothing is offered that one would not see (`unseen`): arms in a burst or a ragged galaxy, past the disc's edge, or shorter where they are faint or patchy; a smaller middle but in round galaxies, a ragged one's either way; a middle more peaked that is so already; a smooth one's pattern, bar or young stars; a bar under a burst;
- a spiral's kind moves by one, two or three and a half stages and stays a spiral; a size at most doubles or halves; where fewer than six are left a dial goes the other way too; in "a lot" the second change is never the same twice nor against the first.
How far a picture is from the start's own (152 by 118 dots, the mean over the galaxy, of 100; from 3 one sees it at a look, below 2 it is the same picture), the least of each six before and now: like the Milky Way 2.8 and 3.1, two bold arms 0.9 and 2.4, barred 0.4 and 3.7, fleecy 0.3 and 2.1, ragged 0.1 and 4.6, starburst 0.1 and 5.5, smooth 0.0 and 3.6, the Sombrero 0.7 and 2.2. Below 2 before: 24 of 48; now: none, seven between 2 and 3. The rule is the studio's in today's look too (looked at on the two-armed and the smooth one's pages).

**A round galaxy lies as its stars do.** Found by "flatter", which stood the smooth one on end: without a bar the new look laid the body by lot, its own stars (and the look before) always the same way. Now both lie alike, in smooth and lens-shaped galaxies and the Sombrero: from where the studio looks its outline is 0.85 for E1, 0.60 for E4, 0.31 for E7, whatever the pattern number. The Giant lies as its twin does now (`b6-52`).

**Checked.** Types, the project's tests (all 2,798), the build. The studio's browser test: `starts` with the new look's small galaxies, `stills` without it (18 pictures of kept galaxies, all identical). In the app with finished galaxies: a page of variations ("a lot") and the project's page with its maps' pictures; in a copy with the switch made: the Start page, all twenty there the moment it opens (`b6-53`). No flow, birth or blur was touched, so the bench's `fullest` was not needed.

**Not good enough, said plainly.** The seven variations between 2 and 3 (three of them the fleecy galaxy's) are seen side by side, not at a look. The starburst is shown from 10 degrees, not on its edge like M82, and has no red wind (nothing in the app makes one). Six finished variations take some minutes to make without a graphics card; on one it was not measured.

**Tried and not kept.** All moves simply twice as large: some dials need three times as much, and where nature leaves no room the picture stayed the same. The starts' pictures at the zooms their angles were chosen with (a wide window): in so high a frame the thin ones ran out of it (`starts.json` has a view of its own for them).

## D3025 (26 December 2026): the starting galaxies beside their real twins, and a long bar (step 6e)

**Why.** A user who opens the studio begins with one of these; each should pass for a photograph of its twin's kind before the new look is switched on for users' galaxies (6f). `BRIEF_6E.md`. Behind the tests' switch (`AS_SHIPPED` stays). Only a *new* galaxy begins with a start's new numbers (seen in today's look too, and looked at there); a kept one stays as it is.

**How.** All of them finished in the code as it was, each at its twin's angle beside the twin; then the worst first: by a start's own numbers where that was enough, by a law where several shared a fault. A galaxy's pattern number also sets the colours, stars and sky of its photograph, so each start's was chosen near its twin's print (reckoned over some 1,500 numbers, the last few by eye): that is why the twenty no longer look like one photographer's.

**Fifteen starts have new numbers** (`galaxy-starts.ts`; before and now: `b6-40`): all but Like the Milky Way, Many arms, Ragged, Blue compact dwarf and Square. More than the pattern number: Barred (below), Big middle (a larger middle, arms from farther out, fainter), Thin from the side (thinner, hardly any dust above it), Sombrero (arms wound nearly shut from far out, no dust above the plane: one dark line at the rim), Lens-shaped (below), Dusty (a thicker disc), Faint dwarf (fainter), Ghostly giant (a spiral's kind without a bar, a small bright middle in a faint wide disc; its line no longer says SB0a).

**A bar's own length** (`b6-43`). A start may give its bar half a length of its own (`barHalf`: Barred 0.46 of the size, NGC 1300's; every other bar 0.17 as before). No dial. The arms' feet, rings, star systems and names go by it; a design without one is as before in both looks (a test). A longer bar has swept its surroundings: hardly any gas beside it, a slim middle, and what is born on its arms stays there (carried on ahead of them it filled the dark bays up to a cut edge).

**From the side next to nothing stands upright any more** (`b6-44`, `b6-45`). The tufts had three causes, each a pattern carried straight up from the map below: every thread of dust rose over its own place, each place its own height; each cell of that map was a column of its own (small pictures showed a comb); and in the disc itself a patch of glow or dust was as deep as the layer. Now
- *a great burst's dust* goes out in one wind over all its middle, in torn lanes that lie aslant and branch (`WIND`), M82's;
- *every other studio galaxy's* is one torn layer over all its disc (`WEB`), softened over some cells, its threads lying every way; the dial as before;
- *the disc's own patches* drift aside with the height, to and fro in two slow waves (`SWAY`; from nine degrees over the disc down, whole at three), so that a patch is a torn cloud. Small galaxies have less of the last two, the smallest none.

**The lens-shaped one's lane** (`b6-38`) was a pale grey: not for want of dust but by the disc's own light *before* the dust: the lane was 0.47 as bright as the glow beside it. Its ring lies farther out now, the start has a large middle and half its old stars in a thick disc: 0.36 (in NGC 5866's photograph 0.37 to 0.45). The lane is as straight as a ruler, what stands out of it low and fine.

**Also.** In galaxies of more than some 85,000 light-years in radius what is born hardly leaves its place (each star cloud was drawn out to a pale scratch). *The ring round the heart* (`b6-46`) is narrow, of great clusters that stay together, its lane inside. *Old light* ends outward on a clear line and fades inward, as the shells of real galaxies do, in place of a pale sickle.

**Seen** (finished pictures at full size). Beside their twins `b6-37` to `b6-39` (under each: what the photograph has and ours has not); all twenty together `b6-41`; small from above, aslant and from the side `b6-42`. All are the same kind of thing as their twins at a glance. Nearest: Thin from the side, Fleecy, Sombrero, Lens-shaped, the smooth ones; farthest: Starburst, Ragged. Malin 1 has no photograph free to be shown here. The fifteen changed ones in today's look: as good as before or better.

**Faults found on the way, mended.** The studio read Barred as SBb where its own line says SBbc (its kind stood too low: found by the browser test), and called Lens-shaped "not seen in nature", its twin's photograph taken away (a thick disc past nature's most: found by asking the studio's own reckoning of every start). Both have new numbers, the picture by eye the same, and a test for every start. The torn layer made a picture from the side a third slower: reading the body of dust was all the cost; a quarter of the look-ups give the same picture (0.3 of 255 apart in the disc; the sheets' side views are from before that), in half the time the tufts took.

**Checked.** Types, 2,789 tests, the build, on the joined code. In the test browser `starts`, `side`, `rings` and the other parts that begin from a changed start (`smooth`, `arms`, `lively`, `around`, `brush`) with the look `tiny`; `brush` and `stills` with it off: every kept galaxy the same. (`brush` judges its strokes with all their stars now, a tiny galaxy having a fiftieth of them: they stand out by 24 levels where the mark is 10; by 29 before this step, the lens-shaped start being fainter now, and all on it.) Against the code before, the same to the last byte: the default Milky Way (finished from 3 and 40 degrees, drafts from seven sides), and from 25 degrees up the five starts without new numbers, rings round the bar and far out, strokes of birth, stars, dust and Clear, the side dials. What changed, and why (the settings of 460 galaxies): seen from lower than 25 degrees all the studio's but the smallest (dust above the plane, drift); from every side those of more than 85,000 light-years in radius, lens-shaped ones, great bursts, rings round the heart, Old light. The fullest cell of any picture 28,000 of 65,504 (twelve galaxies). The most pictures one program reads: 9 (of 16).

**Measured here, without a graphics card** (finished, 1,278 by 746, Like the Milky Way; before and now): made in 59 and 60 s, its finer pieces 108 and 111; a picture from 40 degrees 9 and 9 s, from 3 degrees 33 and 35 (the drift); memory 272 and 279 MB. The default Milky Way: no change.

**Not good enough, said plainly.**
- *The starburst*: M82's white-hot body and red plumes are not there; at 4 degrees a few arches of dust still stand upright.
- *Dusty, close in*: the lane is a smooth blue-grey band, NGC 891's a ragged one full of blue specks (a guess: so many clouds lie one behind another there that they even out).
- *The ring round the heart, close in*: no white-violet blaze, no fine spiral threads inside it, as NGC 1512's has. *Old light* is still a broad pale band inward of its line.
- *Ragged*: NGC 4449's brighter body and dark clouds; *Blue compact dwarf*: long loops. Unchanged since D3024.
- Drafts, and the quick picture of a view's first seconds, still show patches as deep as the layer from the side: the finished picture mends it. The default Milky Way of new maps shows them, and its tufts, in the finished picture too: it was to stay as it was (a trial for 6f: `b6-47`).

**Tried and not kept.** The burst's dust as one torn shell, and the low fringe left under the wind (the fringe was the hedge); five times the dust (parallel streaks); the lens-shaped lane with hardly any dust above it (a ribbon), more dust in it (a lane across the whole disc); the torn layer with the whole fringe, each map cell its own (a faint comb in small pictures); the drift in the finest threads alone (the strokes are the broad part: they stood) and two to three times as strong (lanes smeared along the disc); a ring round the heart whose clusters had no limit (one white lamp).

## D3024 (26 December 2026): the small galaxies: compact dwarf, ragged, starburst (step 6s)

**Why.** After 6c these three were not good enough by the parent's eye (`BRIEF_6S.md`): a pale fog dotted with blue, star clouds strewn evenly over a carpet, a dim red disc. Their numbers had been mended twice already; so this time first the cause: one part after another turned off on the open bench, and the table written before anything was built (`CAUSES_6S.md`). Behind the tests' switch (`AS_SHIPPED` stays).

**The cause.** A small galaxy was a large one drawn small. Three laws hold only for one as large and as dusty as the Milky Way: how much light dust throws about (39 parts of 100 of the dwarf's young light: a ball of mist), how thin hydrogen glows (a flat plate of it), and how the camera sets itself (by the mean of all places with young light, most of them faint skirts: the dwarf was exposed 21 times as long as a spiral, its body burnt grey). The births of each age had a pattern of their own, so their sum lay evenly. And the sky was developed with the galaxy's own exposure: large orange stars.

**What is new** (laws of size in `galaxy6-light.ts`: nought from 21,000 light-years up, whole from some 10,000 down).
- *Births* (`galaxy6-regions.ts`): in few, very unequal regions that hold all ages: one giant by the end of the body, others in a broken arc on one side, the rest nearly empty. A burst: two unequal knots on one long body, its loose end, a small patch by itself.
- *Gas*: hardly any light thrown about by dust. The pink goes by the heaviest groups; the thin glow comes only where gas stands out against what lies on both sides of it, so in threads, loops and torn shells with dark between them.
- *Layers* as many parsecs deep as in a great galaxy: from the side a lens, no plate.
- *The camera* is set by all the galaxy's light, the burst too, which may burn white. *The sky* is exposed as behind any galaxy: few, small, pale stars.
- *The starburst*: its disc shines by stars some hundred million years old, blue-white (M82's was lit by a burst before this one); the burst stands as deep as it is wide and its dust is thrown up in torn shreds. That is M82's own story, so it ends with its size (`takenIn`: whole at 18,500 light-years, nought from 38,000): in a large spiral the heart bursts in an ordinary disc.
- *The tiniest with births all over* (Where stars are born): a crowd of single stars of every age, a few star clouds and lit clouds of gas.

**Seen.** Finished pictures: beside their twins, before and now, `b6-29`; from above, the side and close in `b6-30`; three patterns of each `b6-31`; on their maps in the app `b6-36`. The dwarf and the ragged one are the same kind of thing as their twins at a glance; no two patterns are alike, none poor. The starburst passes from above and aslant (a blue-white disc, torn lanes), at M82's own low angle not wholly (below). Drafts: dials `b6-32`; painted and with a ring `b6-33`; Kind from 8 to 10, and the starburst from 18,500 to 38,000 light-years, without a jump `b6-35`. Small pictures `b6-34`. How much a dial changes a start's picture (mean of 255, before and now):

| | Star birth 0.4 | Where stars are born 0.5 | Dust 0 | Dust 3 |
|---|---|---|---|---|
| compact dwarf | 21, 45 | 80, 45 | 0.6, 0.5 | 0.9, 0.9 |
| ragged | 20, 25 | 13, 22 | 0.9, 4.2 | 1.5, 5.6 |
| starburst | 9, 19 | 12, 12 | 4.9, 5.8 | 5.4, 6.2 |

**Faults found on the way, mended.** (1) A black picture (the dwarf, pattern 5): the flows had folded so much gas into one cell of nine million that it was past the picture's numbers. (2) In the dwarf a stroke of star birth lay as balls of cotton and a ring did not show at all. (3) My own, each by a law that asked too little: Star birth hardly told on a burst; a ring was washed out on the brighter starburst; from aslant faint upright streaks stood in its disc; a burst in M51's heart turned all of M51 blue-white.

**Checked.** Types, 2,755 tests, the build, on the joined code. In the test browser `lively` with the look on and `stills` with it off: every kept galaxy the same. Against the code before, 32 pictures (the default Milky Way, fourteen other starts, a ringed and a painted galaxy, the ragged one at 21,000 light-years, a burst in M51's heart; quick, tiny and as drafts), and the default Milky Way finished from three views, close in too: the same to the last byte. Of the 21 starts only the five small ones have other numbers. The faint dwarfs (Fornax, the ghostly one) look as before, their light within 2 %. The most pictures one program reads: 9 (of 16).

**Measured here, without a graphics card** (finished, 1,278 by 746, one galaxy at a time, nothing beside, one run each; before and now): the dwarf made in 75 and 66 s, the ragged one in 61 and 59, the starburst in 57 and 59, with its finer pieces 103 and 105 more; a picture from any side 2 to 12 s, as before; memory the same (196 to 252 MB).

**Not good enough, said plainly** (the two rounds a kind are used up).
- *The starburst at M82's own angle* (10 degrees): its white-hot middle is small and pinkish beside M82's (`b6-29`; seen from its other side, `b6-36`, whiter, with torn clouds before it); the dust thrown up stands as a hedge of upright tufts, where M82's lanes run aslant over the whole body (ours rises straight up from its place, M82's fans out from the heart: a guess at the cause, not tried); M82's red plumes were not asked for and are not there.
- *The dwarf's* threads are shorter than I Zwicky 18's long loops and soft when seen close in (its cells are half a parsec already, but the gas is smooth at that size). From the side one young group stands over it like a small crown of dots.
- *The ragged one's* pink breaks into crumpled wisps close in, and it has far less of NGC 4449's brown dust before its body.
- Drafts show a little more pink than the finished pictures. In the tests' `tiny` galaxies the dwarf is a teal sheet: their coarse gas holds no threads. Dust does next to nothing on the dwarf, as before: it has hardly any.

**Tried and not kept.** The brighter places weighing more for the camera (the dwarf far too dark: its burst must count whole); more of the brightest allowed to burn, ten to twenty parts of 100 in place of one (holding all that is bright back less does it better); a heavy group alone within each region (the ragged one's giant pink regions gone); drawing only the very brightest stars of the dwarf (a body like cotton); threads measured against all that lies about them (dots); a thin glow deep enough to show from the edge (upright stripes); half as much dust again, and more, thrown up in the starburst (black tufts); a ring five times as bright in it (whitish).

## D3023 (25 December 2026): what the user puts in by hand: rings, brushes and tint (step 6d)

**Why.** The new look drew no ring, no stroke and no tint. Now they are gas, dust, births and stars of the galaxy's own making. Behind the tests' switch (`AS_SHIPPED` stays). A galaxy with none of them is drawn by the programs before, the same to the last byte: 48 pictures of twelve galaxies against the code before, quick and as drafts, from two sides (two finished ones too, close in).

**Rings** (`galaxy6-rings.ts`; four beside real twins `b6-21`, every dial at two values `b6-22`, before and now `b6-23`). A ring goes into the foundation last: a ridge of gas, on its inner side a lane of strands that part and meet (round the heart one broad torn one), its old stars, the disc a little emptier inside it; the flows then tear it like all other gas. Its births go by its own dials, measured by an arm's ridge (`ridgeOf`; their light by `brushOf`) and not by the gas about it, so between tidy arms and in the largest galaxies it is as strong as anywhere. Few births: smooth and old. *Clumps*: waves of three lengths, so knots of unequal size, with gaps. Round the heart the great flows are weak (`calm`), or they carried the small ring off. Of its stars fewer stay in it the older they are (`STAYED`); all of them kept, it was a band of milk.

**Brushes** (`galaxy6-touches*.ts`; each in all its settings `b6-24`; a galaxy painted by hand, before and now, from three sides and close in, `b6-25`; from the brush to the finished picture `b6-26`; the same strokes on six other kinds, before and now, `b6-27`). A stroke is laid in the finished gas, after the flows, where it was painted; only flows smaller than the brush tear it, so it frays and nothing carries it off, and the same stroke is the same star for star whatever dial is turned (a test). By its own lot its course wanders a little, its edge wavers, its ends run out, and a lane of dust narrows to a cord and opens to a veil by waves of three lengths. Star birth's groups keep the galaxy's own law of complexes; *Stars* are ten to a hundred million years old, in looser groups (`LOOSE`). *Clear dust* takes painted dust too and leaves the light. *Old light* is up to twice the old disc's own, more: arcs that end sharply outside and fade inward, as the shells round real galaxies. The finer pieces for close views have the strokes as well: one 60 light-years broad is a torn thread there. With other strokes only, the foundation and the galaxy's own births are kept (`landKey`).

**On every kind alike.** Smooth and faint galaxies have a thousandth of a disc's gas and births, and a stroke by their measure was as faint; so with rings or strokes they are weighed as a whole disc and their own share made that much fainter (`byHand`): their own star groups stay the same ones. In dwarfs, whose gas holds little dust, painted dust is so much more gas; the light it throws about, its glow and the young stars' holes are held back there (`kept`), or it was pale and swept away. In the tiniest, photographed four times as long, a stroke has a quarter of the light (`thinIn`), or it was a fat white band.

**The exposure is the galaxy's without them** (`atUsual`), or whatever was painted darkened all the rest (a lens-shaped galaxy by 14 to 35 %, seen from above and from aslant; now within 1 % on the four kinds measured, in the quick picture within 4 % on eight). Three small maps of it (gas, haze, old light: 7 MB) are made on the way before anything is painted (`Bare6`); a ring's own light is left out by its place (`coveredIn`). What is painted is still held back like all that is bright.

**Tint** (`#define TINTED`): a colour laid over the smooth light in the photograph, its brightness kept, not over the single stars, as its tip in the app says; for it nothing is made anew.

**Faults found on the way, mended.** (1) *Older, since 6c*: after Finish a map could wait for ever for its galaxy (the quick picture's maps were let go of before its last work was done; a test holds it now). (2) *Older*: a fixed table (the light of the star groups by age) was worked out anew many times for each quick picture. (3) A long slanting stroke by the finest brush on a very large galaxy could not be made at all; fine strokes of stars were a dot here and there, or ten times too bright. (4) A ring's dust dial did nothing from 1 to 3 (its lane was as dark as can be): with more dust it is broader. (5) Two rings on an old disc made it brown-pink: hydrogen's thin glow had spread over all of it. (6) A lane painted with Dust was one breadth all along with even teeth, a fine one a chain of dark links. (7) Beyond a galaxy's own gas broad star birth had flat veils with cut-out edges: any trace of gas shone as much as all of it; now it is measured against what was painted there (`lainMap`). (8) Beside star birth half a pale disc was a brown-red fog: its own thin gas shone by light from afar, as between close arms; now by near light alone (`handIn`). (9) In the quick picture, by numbers too large for its 16 bits, a black patch lay on smooth and faint galaxies (`givenBy`; a test). (10) *Older, since 3b, mended only where something is put in by hand*: small pictures (cards, a poster's preview, faces) are made of 1,024 cells, which do not part evenly into the blocks of 384 and 768 a galaxy is weighed in; so the light its gas glows by lies a third too large and out of place: red veils off the arms, no pink on them, **in the default Milky Way of new maps too** (`b6-28`: today, mended, the map's own). A painted galaxy has sizes that fit (`FITS` in `galaxy6-view-on.ts`; a test). An untouched one keeps its small pictures to the last byte, as this step's order says: it takes no longer (8 to 30 s each here, as before). **Mended for every galaxy by the parent session the same evening**: users saw it on new maps' cards; `SMALL` now has the sizes that fit.

**Checked.** Types, 2,746 tests, the build, on the joined code. In the test browser `rings` and `brush` with the look on, `stills` with it off: every kept galaxy the same. A stroke lies in one place while painted, in the quick picture, the draft and the finished one, in small pictures of three sizes, in renders in tiles (against one made whole: 0 apart), film frames and see-through ones; Undo gives the picture before to the last number. The most pictures one program reads: 9 (of 16). What each brush changes in a picture, beside the look before: a table in `b6/README.md`.

**Measured here, without a graphics card** (1,916 by 1,118, the lens-shaped start at full fineness): a ring's dial answered in 0.59 to 0.67 s (a ring added: 1.09); while a stroke is painted a new picture every 0.7 to 1.0 s (the first of a session after 1.5), as while a dial is dragged; let go, answered after 0.92 to 1.10 s (four strokes; the mark is 1), a dial after 0.60 and 0.89; a tint 0.7. Times to make and memory as in step 6a (121 to 142 s; 411 to 442 / 582 to 706 MB).

| | the draft | the finished galaxy | every pixel sharp | on the card, held / at most |
|---|---|---|---|---|
| the galaxy opened | 36 s | 119 s | 256 s | 381 / 594 MB |
| a stroke of star birth, 3,000 light-years | 28 s | 115 s | 288 s | 415 / 600 MB |
| a stroke of dust, 1,000 light-years | 37 s | 130 s | 310 s | 412 / 601 MB |

(A ring changes the foundation: the first row again.) 400 strokes (tried once): 92 s to make against 53 without, 212 MB, right.

**Not good enough, said plainly.** Close up a soft reddish glow follows the edge of broad star birth on a pale disc (two tries). On a blue spiral a lane of dust, darker at its darkest, is so narrow that over the brush's breadth it takes a third of what it took before; Old light gives four fifths there. The ring round the heart is broader and more ragged than the narrow bright ones of NGC 1512 and NGC 1433, whose bars are longer than ours can be (6e). In the thick pale disc of a lens-shaped galaxy much dust in a ring is only a veil. A tint tells about half as much as in the look before where the light is mostly drawn as stars, and washes out over the brightest bar. On smooth and faint galaxies young strokes are plainly seen but by the numbers weaker than the look before's bright dots; in a faint dwarf the quick picture shows them up to three times as bright as the draft after it, where their light stands in a few single stars. Past the map's end (1.0 to 1.09 of the galaxy's radius) a stroke has its stars but no haze, pink or dust. In the tiniest blue dwarf a painted lane is a smooth soft band. A round galaxy shows no ring, as in the look before. In the tests' `tiny` galaxies a stroke of star birth is brown: they have a fiftieth of the stars.

**Tried and not kept.** Fine strokes of Old light as short patches (sparks); a ring's lane three times deeper (a flat grey band); small shreds of dust in dwarfs (their soft gas blurs them away); a tint over the stars too (the app says it is not); the exposure by leaving out the painted places, or by filling them in from about them (wrong by 15 to 50 % somewhere: a stroke's light reaches further than the stroke).

## D3022 (25 December 2026): what still looked drawn: dust above the plane, the peanut, small ragged galaxies and bursts, arms one can count (step 6c)

**Why.** After 6b (`b6-15`): from the side a hedge of dust of one height and a peanut of two lamps; ragged galaxies like sand on a carpet, with stains and worms; the starburst a patch in a brown spiral, the compact dwarf a ball of dots; "Many arms" an even disc, "Barred" a blue ring; the Fornax dwarf's stars large and orange. Behind the tests' switch (`AS_SHIPPED` stays); from low down the default Milky Way of new maps changes too, from above it is the same to the last byte (two views, against the code before).

**From the side** (`galaxy6-lifted.ts`; `b6-17`). Found: gas was lifted over the whole disc at nearly one strength and by one height, so on a ray all evened out; and it ended where its body ended. Now a thin fringe, uneven, and by lot some sixteen to ninety places where gas is thrown up, each its own height, breadth and strength (more where stars were born of late); it thins out by an exponential law and has no end to be seen (the body is 2.4 units deep, fewer bytes a cell in all: the same memory). Dust above the plane at 0: none. Gas and young stars rise and sink together by some fifty parsecs (`rise`), and from the side the young light lies a little deeper: a layer thinner than its dust stood before the lane as a straight blue line. The peanut (`puffed`): one body, brightest in the middle, a little pinched, its corners out; along the bar round.

**One law of size** (`small6`, `poorIn`, `farther`, `looseUnit` in `galaxy6-light.ts`: nought from 21,000 light-years up, whole at 2,500). The smaller a galaxy, the fewer clusters, and one or two great groups hold much of its young light; older groups were mostly never born; they fall apart more slowly for its size; its giants and old light are paler, its gas bluer (few metals); stars are drawn as fine as those of a galaxy farther off. The ragged kind: its worms were the rims of its shells and glows pulled out by the wandering of leaking light: rims are torn into patches now, the wandering is held back; its stains were dust as strong as a spiral's; its body is a cream bar that melts away. A burst (`blaze`, from a third of all births in the middle on): it has drawn the gas together there, heavier clusters, lanes across it; the disc about it quiet and smooth. **A fault found**: in galaxies this small one cell can hold more light than the picture's numbers reach (NaN, a black picture): the light is laid weaker and made good after.

**Seen only in finished pictures** (the tries were drafts), and mended. (1) A lot drawn as a whole 1, once in some thirty million, gave one cell ninety bright stars: an upright white stroke from the side, a hard dot from above; two or three a picture where a galaxy is dim (`many`; older than this step; the default Milky Way had none in the three views compared, and is the same to the last byte). (2) In the compact dwarf the finer pieces turned smooth gas into crumpled paper: its own cells are half a parsec already, so pieces go no finer in space than the Milky Way's finest, and the smallest galaxies have none (`levelsOf`); such a view is ready two minutes sooner here. (3) Its greatest clusters' light was wider than a card draws a spot, and ended in a square: held to what can be drawn (`WIDEST`); so did one blur wider than its reach. (4) My own: the young light laid deeper from the side stood as a faint comb at 12 degrees over a disc of few clusters: only edge on now, gone at 9 degrees (`edgeOn`).

**Arms one can count** (`tidy` in `shapedBy`; `b6-18`). Found: between tidy arms lay nearly as much gas, births and blue light as on them, and the short bits carried up to twice an arm's gas. Now, the tidier, the less of all three, the more so where arms are many or a bar sweeps the bays. *Tidy or fleecy* at 1 is as it was. Blue light of a ring's brightest quarter over its faintest third (stars taken out, middle of twelve rings from 0.35 to 0.8 of the radius; photographs the same way):

| | photograph | before | now |
|---|---|---|---|
| Many arms (M101) | 5.0 | 1.7 | 2.2 |
| Barred (NGC 1300) | 10.4 | 2.3 | 3.0 |
| Two arms (M51) | 2.5 | 3.1 | 3.6 |

(2, 3, 5 and 8 arms, no bar: kind 3: 3.1, 2.3, 2.9, 2.0; kind 4.5: 3.8, 3.0, 3.3, 2.7; kind 6: 3.7, 3.1, 3.2, 2.8.) M101 and NGC 1300 stand out more in their photographs, whose rings run into dark sky farther out; ours has the two to three times asked for. M51's arms were good and are a little plainer, its bays a little darker.

By eye two, three and five are counted at the kinds 3, 4.5 and 6; eight run together towards the rim.

**The Fornax dwarf** (Part D): fine, pale stars by the law of size, for all small old galaxies.

**Checked.** On the last code: all 2,614 tests (three new: tidy against fleecy arms at twelve galaxies, the law of size, the places gas is thrown up from; the ragged kind's expected numbers are the new law's). The browser test's `arms`, `lively` and `side` with the look on, `stills` with it off: every kept galaxy the same. Rows of pictures: Kind from 6 to 10, Where stars are born from 0 to 1 (`b6-19`), Boxy at 0.5 and 1 from three sides, Dust above the plane at 0, 0.35 and 1.

**Measured here, without a graphics card**: a dial's step answered in 0.54 to 0.72 s (Winding, from above; 1,916 by 1,118), from the side 0.70 to 0.74 s (peanut, dust above the plane); the finished galaxy with the new light after 20 to 24 s from the side; memory on the card 185 to 191 MB held, 268 at most (step 6b: 0.66 to 1.04 s, 22 to 42 s, 303 MB at most). A new galaxy from the side stands finished after some 80 s.

**Not good enough, said plainly.** The compact dwarf: white-blue knots in a pale glow now, no ball of dots, but the glow is still a fog, its loops of gas hardly show, and beside I Zwicky 18 it would be found out (more tries than were allowed; its start's burst is wide: 3.8 units; the stars before it are too many and too large). M82's red outflow is not made (nothing in the app makes one), and the starburst's disc is dimmer and redder than M82's blue-white one. The largest step along Kind is from 8 to 9, where the arms dissolve. In the soft picture while a side dial moves, the dust thrown up is a warm veil; its plumes stand there only when the picture is finished. The default Milky Way in the app, as a user has it: `b6-20`. NGC 891's start, with the dial at its end, throws up more and darker dust than the real one: `lifted` 0.6 would stand nearer (6e).

**Tried and not kept.** For the smallest galaxies: only the brightest stars drawn (sparse, like pinheads); their undrawn light as wide as its groups are strewn (blobs with rims).

## D3021 (24 December 2026): galaxies of old stars as true bodies, the light round a galaxy, the view from the side (step 6b)

**Why.** After 6a every kind was a flat disc: a round galaxy was a plate, a large middle ended in a box from the side, faint galaxies were as bright as any, and the dials for the glow, the clusters, the little galaxies and the side view did nothing. Behind the tests' switch until 6d (`AS_SHIPPED` stays).

**What a galaxy has of its own** (`galaxy6-own.ts`) is laid when the photograph is taken, by programs of its own (`#define OWN`): all these dials change light alone and make no gas or births anew. A plain spiral has nothing of its own and is drawn by the programs before: 15 pictures of five spirals, three views each, the same to the last byte.

**Bodies** (`galaxy6-body.ts`; `b6-7-round-in-the-app.jpg`; beside their twins `b6-8-*.jpg`; the other starts `b6-9-*.jpg`, for whose twins no photograph with such a licence was found; `b6-10-the-kinds.jpg`). The middle of `smoothParams` in three dimensions: one law on one oval distance, its light on any ray read from one table, so no steps, no rim, no box. Round galaxies are all body; between them and the spirals disc, gas and dust come in by `kindFades`. Its brighter stars are drawn one by one, no blue ones; a faint galaxy's are paler (few metals). A test holds the light along both axes against `smoothLight`.

**Round it** (`galaxy6-around.ts`; `b6-11-*.jpg`, `b6-12-*.jpg`). *How faint* dims disc and middle by the app's `faintGains`, a little less for the disc (its power 0.6: at the app's own Malin 1's disc was gone in the print), and the exposure is measured as if it were not faint. *The glow* has no rim; it is as plain as in the look before (a first strength, half of that, was too shy), and past 6 radii grows no brighter by its size, or it was a fog twice as bright as before. *Clusters* and *little galaxies* stand where the app had them, behind or before the disc (the app's crowd of clusters ends at its reach: where there are many, the outermost are fainter and fainter, or that end is seen as a line); round ones by the body's law, ragged ones with blue star clouds and a few pink ones.

**From the side** (`b6-13-*.jpg`, `b6-14-*.jpg`). Gas, births, stars and old light ride one bent, flaring plane. The peanut shows its lobes only with a bar. Dust above the plane: more of it, and the same threads thinning out more slowly with height. A heavy middle holds its dust down (one law, by the body's share of the light): the Sombrero's lane is crisp.

**Measured here, without a graphics card** (1,916 by 1,118 window, small sizes; each list of dials alone on the computer; two values of each dial):

| | |
|---|---|
| a dial's step answered: glow, its size, how faint, clusters (aslant) | 0.69 to 0.89 s |
| boxy, thick, flare, bent, dust above, the glow (from the side) | 0.66 to 1.04 s |
| the very first of them in a session (its programs are made then) | 1.8 s; from the side 2.9 to 3.2 s: **over the mark of 1 s** |
| the finished galaxy with the new light | 9 to 15 s; from the side 22 to 42 s |
| memory on the card, held / at most | 125 to 134 / 185 MB; from the side 174 to 293 / 303 MB |

**Mended on the way.** The ground's key changed with these dials (found by its test): the galaxy would have been made anew for nothing. The quick picture had no lifted dust and dim clusters: it has a veil now (in even steps, fading before it ends: it was all grain, and close in its end showed as a line), and points as bright as they will be. From the side each new galaxy was photographed once *without* its lifted dust and then again with it, spirals too: the dust is made first now (no jump, and one photograph less: NGC 891 at rest after 162 s here in place of 276). The light was looked for up to 4 units above the plane: NGC 891's thick disc ended there in a straight edge, a faint box (now 10, where a galaxy has anything of its own). *The quick picture from the side was half as bright as the finished one, since 6a, spirals too*: its exposure came from a picture in which the disc is one pixel thick, and its even gas hides less than threads. Measured finer edge on, and with 1.2 to 3.5 times the dust by the height (`SOFT_DUST`; from five galaxies), it is now within a tenth or so (the glow 120 against 136 of 255; before, 73 against 127).

**Checked.** On the last code: all 239 tests of galaxies and 2,350 others; the browser test's `smooth`, `side`, `around` with the look on, `stills` with it off: every kept galaxy the same. A picture rendered in tiles of 256 against one piece (Sombrero, bent, with a glow and clusters): no value differs. A film's frames and see-through stills of the same were looked at: there the clusters' end was found.

**Tried and not kept.** Those first programs begun ahead without a graphics card too, once the galaxy stands finished: 2.9 s in place of 3.2 (on a card they are begun ahead). The lifted dust drawn out with height (grass; a curtain at the dial's end). For the lens-shaped lane: a layer up to twice as deep, and more gas in the disc round the ring: neither made it darker. *It stays paler and more even than NGC 5866's*; probably the light of the disc in front of the ring fills it (not proved).

**Not known**: every time on a real graphics card; NGC 1052-DF2, Fornax and the round ones close in beside photographs as near. *Its size* at the dial's end is still a haze over all the picture, as in the look before (the app's own law; the dial says that no real one is so wide).

## D3020 (24 December 2026): the studio works with the new galaxies (step 6a): one galaxy from the first soft picture to the finished one, every dial of the disc, the kinds' faults

**Why.** The studio still drew the look before, whatever its map showed later. The user's leave: one edits "the foundation", then it "creates the fully fledged galaxy". Behind the tests' switch until 6b (`AS_SHIPPED` stays).

**The picture one works with** (`galaxy6-soft.ts`, `galaxy6-view.ts` `follow`; `b6-1-one-dial.jpg`). *Soft*, while a dial moves: the foundation of 256 cells itself, with broad lanes and the light its births are expected to give, by the same rays, lens, exposure and developing. *Draft*, 0.3 s after it rests. *Finished*, 2.5 s after; the map takes over that very galaxy, or what there is and goes on.
Each passes softly into the next. Kept: the fields of chance by lot, a foundation and its births by what they hang on, the last three soft maps, and the finished galaxy before: a dial turned back finds it (to the byte), and one of the middle's light alone (The middle, Roundness, Middle's light) is put on it in 1 s. Fineness goes by measured times.

**The dials** (`b6-2-every-dial-1.jpg` to `-3.jpg`; `galaxy6-settings.ts`, `galaxy6-courses.ts`). Arms, branches, bar, middle and their places are read from `studioShape(d)`, by one law for every kind; the kinds' laws mix between spiral, lens-shaped and ragged. Tests: gas and light against the shape's courses at the ends of every dial; each dial's own mark in the foundation; the Milky Way's plan and foundation as before.
Roundness past 6 nears a middle a third as broad as long (a fifth was a stripe). A burst in the middle has its own gas; small galaxies get large soft clouds, no dotted glow (its waves were as fine as in large ones).

**The kinds' faults.** *Rain beside the two-armed middle*: flows of like strength on each size, wound up alike; now each size has its own strength (`unlike`). *White patches*: what stands far over its neighbourhood **in young light alone** is held back by the neighbourhood's own mean, as a photograph is worked over; stars come out of the patches, the middle keeps its point (held back everywhere, it went flat and grey). The default Milky Way gains it too: its two pictures from above are made again.
*Beads from low down*: every cluster of a complex lay at one height; a complex is now as deep as its layer. *Ragged*: eleven great shells, hollow, their rims dense and full of births, no two alike; broad soft dust in place of ink; no glow left where its stars have thinned out.

**Measured here, without a graphics card** (milliseconds; size of the window 1,916 by 1,118):

| | before | now |
|---|---|---|
| foundation of 256 / 512 cells, warm | 420 / 1,190 to 1,325 | 72 to 102 / 305 |
| births, first of a lot / next | 1,850 / 1,850 | 1,869 / 1,074 (one thread) |
| a dial's step answered, the middle of 12 (look before: 1,000) | - | 717 to 900 (mark 1,000) |
| of it the processor's part | - | 116 to 163 (mark 150), some 257 until it is back |
| draft's foundation and births (mark 1,000) | - | some 900: 305, then 350 to 460 (pairs of ages side by side), put together 210 |
| made: draft / finished, from the dial's step | - | 31 to 34 s / 121 to 142 s |
| "Sharp", the photograph at rest too, at the real size (small sizes: 41 to 49 s) | 95 s | some 6 minutes: for a card to do, step 8 |
| memory on the card, held / at most (MB) | - | 411 to 442 / 582 to 706 (the map: 473 to 487 / 790 to 817, D3018) |

Soft against finished, the light the exposure goes by (from above; from 28 degrees): ragged 1.31 and 1.15; 2.52 and 2.21, two-armed .84 and .79; 1.48 and 1.37, Milky Way .67 and .66; 1.17 and 1.14: under a fifth of a stop everywhere, and evened out by the exposure.

**Checked in the browser**, the switch on (small sizes): the test's parts `studio`, `keys`, `drag`, `slices` (a lost card), `starts`, `ride`, `resume` (a render held, the studio going on); and by `b6/studio.ts`: Use pressed early and late (never made twice), Before, a studio closed and opened again on its map (nothing made anew, sharp after 9 s), a making that fails (today's look serves it, dials too). The switch off: `stills` (every kept galaxy identical), `studio`, `keys`, `agree` pass; `drag` lies on its mark of 1,000 ms on this machine today, before this step as now (1,069, 1,142, 1,036; 1,032, 1,077, 1,058).

**Tried and not kept.** Thin threads left out of small galaxies (not the cause of the dots). Shells torn finely (froth). Bright clouds held back everywhere. **Seen, not mended**: a small patch of short strokes is left right below the two-armed middle; dust on the disc's far side as strong as on the near one; far-out kinds (8.5 to 10) have a few smooth blue smears at the rim.
**Not known**: every time on a real graphics card. *Estimate*: the processor's part is the same there; the soft picture's own share (some 220 ms here) should fall to a few.

## D3019 (24 December 2026): the bar of look 6, once more: no plank, torn dust beside it, cream in place of olive

**Why.** The bar's light of D3018 met the numbers measured on photographs, and yet from above it looked like a smooth plank laid across a plate: as bright from end to end, straight sides, a hard end, bare olive ground beside it. (The parent session, looking at its last pictures at full size. The numbers had asked for just that: D312's lesson again.)

**What.** *The bar* is narrower at its ends than in its middle, brightest at the heart, and its ends lean over into the arms that trail from there; the oval beside it, where few stars are left, lies along the bar, is a little uneven, and keeps a fifth of the stars of middle age. *Dust in the bays*: on each side 34 courses of
gas on their way round the bar, from the ring by its other end ever closer into the lane, of every strength, broken, no two alike. *Torn, not brushed*: they first came out as smooth parallel streaks. Cause: within a radius of 4 the flows were damped to two fifths, two fifths of the gas lay as a smooth veil, and the galaxy's turning wound what
was left into hatching. That holds for a quiet old middle; a bar churns the gas about it, and the gas goes round with the bar, hardly wound. So in barred spirals the flows are nearly whole there, the veil is as thin as in the arms, and a fifth of the winding is left. *The old stars' colour* goes by the kind: golden (B - V 0.98) in
round and lens-shaped galaxies as before, cream (0.84) from the Milky Way's kind on: a spiral's middle holds younger stars too.

**Measured.** Beside the bar against on it, at 0.3, 0.45, 0.6 of its half length: .78 .57 .49 (the user's picture .78 .67 .60; three photographs .71 to .90, .52 to .63, .37 to .44); further out the bar has left its axis, as real ones do. The bays' colour (hue, strength): 29, 40 % before; 24, 36 % now; NGC 1073 28, 30 %; the user's picture
16, 20 %. Gas beside the bar: the median 2.9 Suns a square parsec, one place in twenty over 21 (before 1.2 and 3.2): threads with clean ground between. A twentieth more gas in the whole galaxy. Making a galaxy takes no longer (its foundation 4.3 s here, with the threads or without).

**Seen**: `b5-13-the-bar-again.jpg` and the app itself, from above, aslant, low, from the side; the studio's barred, two-armed and lens-shaped galaxies. The pictures from above that come with the software are made again.

**Tried and not kept.** The ends turned the other way (against the arms: plainly wrong); turned by half a radian from the bar's middle on (an S); a broader, softer bar (a haze); less light taken away beside it (the flat glow of before); the old stars paler still (pink as skin); a bar reaching 1.1 times its length (a smooth tongue over the blue ring);
no winding at all inside the bar (cracked marble); half of it (hatching).

## D3018 (24 December 2026): look 6, the galaxy as a whole and its kinds (step 5, part C)

**Why.** What judges and the parent session had named: hardly an orange star among the blue ones; star clouds as an even rim; no bright point in the middle of two-armed and ragged galaxies; from the side a lane of dust as smooth as a ribbon; a golden oval where the bar should be; and five galaxies like five prints of one photographer.

**Red giants.** The study's law had them up to a magnitude and a half too faint, and the last step of the developing, which softens colour as a camera's cells do, made the few that stood out pale. Now a giant of 9 Suns has a V magnitude of -3.7, one of 15 -5.2, of 22 and more -6.3 (the Perseus double cluster), and what stands out keeps its own colour; the glow between stays soft.

**Groups.** Where star birth goes on is left to chance on three sizes: a complex, a group of them, a stretch of an arm. The older the stars, the more they have mixed since. As many stars in all, the same arms.

**A middle.** Stars stand ever closer towards a galaxy's middle, up to one small cluster: its light is laid in four steps, each a third as wide as the one before; and what is brighter than four fifths of white is held back harder. So it rises to one bright point, where a burnt patch was. A ragged galaxy has a small one, off its middle.

**Dust out of the disc** (`galaxy6-lifted.ts`). Young stars' winds and explosions push gas up out of the layer; in NGC 891 and NGC 4013, seen edge-on, a net of fine threads stands out of the lane, dense at its edge. It is pushed up in walls, and where two walls cross runs a thread: threads lie where two slow numbers are both near nothing, thick ones and fine ones about them, knotted, in every direction. They thin
out by 130 parsecs; higher up only plumes here and there have them. What each ray meets is added up once for a view at rest, in 16 shares of its way; a moving view takes a smooth veil that holds as much. It shows whole up to 10 degrees above the disc and is gone at 25.

**The bar's dust** (`b5-11-the-bar-and-the-ring.jpg`). An even brown wash lay over the golden middle, with one lane that stopped dead. A real bar has swept its surroundings, the gas has fallen into two lanes and to the ring. So the space beside it is nearly empty; on each side runs a torn dark lane, looser towards its end, where it turns over into the arm that trails from there, with threads falling in from
behind. (A hundredth less gas in all.) *The lens-shaped galaxy's ring*, an even band with grooves like a record's, is torn into arcs of unequal breadth.

**The bar's light** (the parent session's measurement; `b5-12-the-bars-light.jpg`). As pictures show it, how bright it is beside the bar against on it, at shares of the bar's half length:

| | 0.3 | 0.45 | 0.6 | 0.75 | 0.9 |
|---|---|---|---|---|---|
| NGC 1073, 1300, 1365 | .71 to .90 | .52 to .63 | .37 to .44 | .28 to .44 | .28 to .42 |
| the user's picture | .78 | .67 | .60 | .56 | .49 |
| ours before (with the dust swept) | .83 (.88) | .70 (.80) | .66 (.74) | .70 (.71) | .77 (.71) |
| **now** | .78 | .63 | .52 | .46 | .48 |

*The cause*: the disc's old stars were thinned out beside the bar, those of middle age not at all, and the bar faded from its middle on. A bar is made of the disc's own stars: now one in 25 of both is left beside it, and the bar is even along its length, ends clearly and falls off softly to its sides; as much light in all. One law for every barred galaxy: the studio's barred one gains most.

**From the side** a bright hair line and rows of white dots and dark beads looked drawn. *One cause*: near in, the threads' thin dust is less than nothing between threads (so that a gap is a gap from above); a ray almost along the disc stays in it so long that it undid the dust before it. Rays that slant less than ten degrees now take nothing there.

**A hand for each** (`galaxy6-print.ts`). By its lot a galaxy is taken and printed by a hand of its own: our own stars before it and far galaxies behind it, how dark the sky was left and of what colour, how warm, how colourful, how hard printed, how strong its pink; ranges as measured on 22 real photographs. **The default Milky Way keeps the plain hand it had**, its arms, lot, star systems and names.

**Measured.** Of the stars that stand out at 8.7 parsecs a pixel, blue / white / orange: 45 / 44 / 11 % before, 63 / 16 / 22 % now; M83 57 / 25 / 18, M51 41 / 26 / 34. In the app without a graphics card, the same hour, before the mends since the judges' round and after: a frame while turning 106 and 113 ms at latitude 28, 90 and 85 at latitude 12; at rest from low down 473 and 487 MB on the card, and at most 790 and 817 while the app also makes the map's small picture, which has a galaxy of its own.

**Seen and judged**: `b5-5` to `b5-12`, the app itself in `b5-10-in-the-app.jpg`. Nine fresh judges (round 8 in `BLIND.md`) still find ours out: fleecy 77 % sure (85 in round 7), ragged 86 (95), two arms 92 (93), the Milky Way as it opens 96 (90), lens 97 (91). The bar, the lens's ring and the view from the side were mended after it, not judged again.

**Tried and not kept.** Lifted dust on curtains across the view: upright strokes again; sampled finely along each ray: 15 times slower; as clouds: loose flakes; its threads drawn out upwards: grass. A bar as hard at its sides as at its ends: a plank. A trace of dust left beside the bar: the hair line stayed. The lens's ring nearer to its middle: leather. Colours not softened: coloured noise close in.

**Seen, not mended.** Left of the two-armed kind's middle a patch of short parallel dashes (for step 6). Turned fast at latitude 12 without a graphics card the last picture is dragged along, smeared, for some seconds (for step 8). At latitude 12 the young clusters of the far inner arm lie in one thin row. **Not checked**: a real graphics card; zoom 5.4 and nearer; posters and films beyond their tests.

## D3017 (24 December 2026): look 6 close in: stars of every brightness, pink clouds with an inside, the broad dust made of wisps (step 5, part B)

**Why.** From zoom 3 on the many old stars read as a camera's coloured noise and pink clouds as smudges. And the parent session found a fault part A had brought: seen from low down, smooth brown bars, as if sprayed, beside the pink clouds.

**Stars.** *What was missing*: in a real photograph some half of all supergiants stand in no group (their group fell apart; Humphreys), and they are what breaks the smooth disc up into stars of very unequal brightness. *Strayed stars*: those born 2 to 300 million years ago that have left their groups (a share 1 - exp(-age / 12 million years)), blue ones and red
giants, stand among the stars of middle age, in loose crowds where groups fell apart; their light is taken off the smooth glow of that age (22 to 46 % of it). *A star's image* is crisp in the whole view and, from 12 parsecs a pixel to 4, passes into a lens's round one, and the drawing of faint ones ends 1.2 magnitudes sooner there: that they stood pixel by pixel, all
as bright, was the noise.

**Pink clouds.** *Lit from their clusters*: the light is used up by the gas on its way, so a cloud has a bright side and a shadow behind each knot; the gas swept out of a hole stands about it as a rim; two fifths of the gas glow as an even veil in which the rest stands. The same light in all as the whole galaxy's own cells (within a fiftieth, levels 1 to 4).

**The bars, and wisps.** *The cause*: the broad dust was one smooth sheet that heaved in small waves; from low down a wave's crest hides behind itself and draws one level bar. *Now the sheet lies calm*, as the threads' does; what its waves were is in its depth. That alone took the bars away and left the lane from the side a plain stripe. So each column's dust
is *shared out over the heights* by a body of numbers (`galaxy6-wisps.ts`): clouds of 50 to 400 parsecs, drawn out by eddies of two sizes; its mean is one in every column, so that from above nothing changes. The glow is shared out by the same. From aslant and low this is the larger gain of the two: the golden middle has real dust before it, where dabs of a soft brush were.

**What was seen**, at full size beside M83, M51, NGC 1300 and NGC 1672 at the same scale: `b5-3-close-in.jpg`, `b5-4-wisps-of-dust.jpg` (before left, now right; latitudes 12 to 50, zooms 1.2 to 3.5), from above and from the side; and the app itself, latitude 35, zoom 2.2.

**Measured.** Stars standing out by more than 0.3 / 0.6 / 1 / 2 times their ground, on 100 by 100 pixels: whole view 130, 62, 33, 11 before, 196, 93, 49, 18 now (M51 205, 84, 39, 13); between the arms at zoom 3.3 107, 20, 6, 1 before, 341, 74, 22, 3 now (M83 413, 158, 63, 13). From above the wisps change the mean light by a thousandth; aslant the darkest tenth
is as dark as before. In the app, the same hour: a frame while turning 84 to 98 ms (91 before), at most 556 to 601 MB on the card (592 before).

**Tried and not kept.** Clouds of the thin gas's own stirring between the arms: a fur of short dark dashes in the golden middle; outside the bar alone, hardly a difference once the stars were right. Newborn clusters strewn off the arms: nothing to be seen. The thin gas at full contrast: hair-thin scratches, "dried mud". Pink from lit rims alone: worms at zoom 2; from the
veil alone: marshmallows at zoom 4.3. Wisps at 1.8 times: curls, like fur.

**Not checked.** A real graphics card. Zoom 5.4 and nearer.

## D3016 (24 December 2026): look 6 from aslant: small clouds lie thin, broad ones deep; the upright strokes are gone (step 5, part A)

**Why.** The look's worst known fault: aslant and close in (latitude 35, zoom 2.2) small dark clouds, and pink ones, were drawn out upwards into short parallel strokes, like dripping paint.

**The cause** (measured on the default Milky Way): every place's dust was one bell in height, some 34 parsecs deep (28 to 50) whatever stood there, so a cloud 15 parsecs wide was a column four times as tall. The pink clouds were points at four crumpled heights, steep at every size, and stood up in the same way.

**What.** *The dust is two sheets now.* The broad part: the galaxy's whole gas blurred as wide as its sheet is deep (37 parsecs), as deep as the sheet was. The rest, what the finer pieces have more **or less** than that, lies in a sheet only as deep as a thread is wide (1.25 to 10 parsecs). Their sum is the same dust at every place, so nothing changes from above; from aslant a thread is a wisp, a hole a hole, and a broad lane
keeps its depth and its darkness. *The pink clouds lie in the same two sheets*, gathered by the rays with the dust, a knot at least 6 parsecs deep (flatter ones were level dashes from low down). The hundred to two hundred thousand points they were drawn by are gone, with their counting, sorting and memory. *The rays made cheaper* to pay for it: the finer pieces hold only what differs from
the broad part, they are not asked where a ray is far from the sheet, and a ray's steps are longer.

**What was seen**, at full size in the app and on the bench, latitudes 12, 20, 35, 45, 60 and 90, zooms 0 to 4.3: `b5-1-no-more-strokes.jpg` (the app, latitude 35, zoom 2.2, before left, now right), `b5-2-low-and-near.jpg` (zoom 3.5). The strokes are gone at every one; dark clouds have a front and a back.

**Measured.** Light in the darkest tenth of a view (the lanes), now against before: from above 1.01, aslant 1.00 in one place and 0.94 in another: as dark, or a little darker. A whole picture from above: 1.000. Longer steps: 0.2 to 0.5 % of the light in half of the pixels, 2 to 5 % in the worst hundredth of one shot (a picture at rest is the mean of four).
In the app, the same machine and hour, before and now: a frame while turning 91 ms and 91 (one in ten over 122 and 137); at most 632 MB on the card and 592 while a map opens, 924 and 567 at latitude 35, zoom 2.2.

**Tried and not kept.** The pink as points on three smooth veils instead of four crumpled ones: good from above, level red dashes at 35 degrees and lower. Pink knots 10 parsecs deep: smudges again.

**Not checked.** A real graphics card. Galaxies other than the Milky Way were not photographed for this part (they are in part C).

## D3015 (24 December 2026): the default Milky Way whole and switched on, step 4b

(D3014 is step 3b's.) **From now on every new map of the Milky Way has the new look** and the redrawn arms (the user's "Layout b"). The studio's galaxies and every map made before keep today's look (`AS_SHIPPED`, `galaxy6-view-on.ts`; steps 6 and 7).

**The galaxy is there at once.** Making it takes a while (a minute or more without a graphics card; on a real card not known), and an empty sky till then would look broken. So its own picture from above lies on the disc from the first moment. That one is sharp and the draft in three dimensions is not: seen from more than some 24 degrees above the disc it stays till the galaxy has all its
detail or the view is moved, then passes softly into it, as bright all the while (the light of the two added up by their shares; laid over one another they were 12 % darker half way). Then its memory is given back.

**A picture from above comes with the software** (`data/galaxies/milky-way.webp`, 4,096 px across 129,600 light-years, 1.9 MB, and made small, 0.4 MB): the app's own large picture from straight above, without a sky. A computer without 3D graphics lays it on the disc, as it does a studio galaxy's own (D901), in place of the painted one (`b4-6-without-3d-graphics.jpg`). *A fault of mine on the way*: the first one, taken
with the study's camera, was a mirror image; no picture sent showed it but the globe's far view and the one without 3D graphics. Its making again, after a change of the look: `docs/research/galaxy-look/b4/README.md`.

**It opens nearer.** The new look's light ends well inside the outer ring, so a galaxy opened small in its map. A galaxy of the new look opens (and stands at the Whole map button, and at a shot's Reset camera) as near as the shape of its map allows with the outer ring in view, a third nearer at most (zoom 0.45). Flat charts, today's looks and every other map of space open as before.

**Its star systems show quietly where they crowd.** Their white dots looked like the galaxy's own stars, and from the side they lay over the dust lane like beads. Now each is as plain as it has room (full at some 30 pixels to itself; a seventh of that at the least), so they are quiet in the whole view, gone from the lane, and plain close in. With a tool in hand that takes star systems (Star systems, Lanes) all are plain; one chosen or held always is.

**The globe's far view shows it too** (`b4-7-the-globe-far-out.jpg`: today's, then the new), with the names and symbols of the galaxy map and quiet star systems. **An old fault of the globe mended on the way** (its area told): while the camera went straight out or in, the galaxy's picture stood still under its moving names, because the renderer was told the camera's direction and not how far off it was. One line in `globe-space.ts`, and a test.

**Checked.** All 2,418 tests, types, build; the long browser test's step of the Milky Way (new map, photo-like picture, flat map, own look, without 3D graphics, a country's star systems, a frame, undone) with a small galaxy of the new look, and after it an own galaxy as shipped; the app as the user has it, nothing set by a test: as it opens, from above, from the side, low, over an arm, close in (`b4-8-as-the-user-has-it.jpg`,
`b4-9-from-four-sides.jpg`). Here, without a graphics card and with other work beside it: the picture from above after 0.4 s, all detail at rest after some 6 minutes, a new view at rest in 40 to 120 s. **Not known**: a real card's times; Windows (Direct3D).

**For step 5, seen now at full size, worst first.** Aslant and close in (latitude 35, zoom 2.2) small dark clouds of dust, and pink ones, are drawn out into short upright strokes: the sheet is as deep under a small cloud as under a large one. At zoom 3 and more, pink clouds are soft smudges and the old stars read as a camera's noise.

## D3014 (23 December 2026): look 6, step 3b: close in, and every other picture by the new galaxies; still behind the switch

**Why.** Step 3b of the building plan (D3008). Nearer than some 15 parsecs a pixel the whole galaxy's cells (13 parsecs) were only shown larger; renders, posters, films, shots, see-through stills and small pictures of these galaxies were still drawn by today's look.
**Close in** (`galaxy6-near*.ts`). *Finer pieces* of gas round the place looked at, on a grid fixed to the galaxy: five levels, cells of 6.5 to 0.41 parsecs, 1,024 cells a side, by the same laws and lots as the whole, in slices while the map goes on. A view asks for the level whose cells are no wider than 0.7 of a
pixel, if no more than 32 pieces cover it (on a slow card fewer, so coarser). A few coarser ones come first; when all are there the picture passes over in half a second; while the view moves, what is there serves. *Two sheets* (D3010): the threads are the pieces', the diffuse gas one picture of the whole galaxy. *Stars*: a step of the zoom draws
stars 1.5 magnitudes fainter one by one, and takes them out of the haze. *The faults*: the thin dark arches and the teeth in broad dust came from the height of the sheet the threads lie in, which heaves by small waves; a thin sheet folds over itself where it is seen aslant. The pieces lie in the same sheet, calmed. The pink clouds have an inside down to the nearest.

**Whole views from pieces too** (the parent's choice, from `b3-17-*.jpg`). Enlarged, the whole galaxy's own cells read as dabs of a brush that repeat; from pieces it is dust. The 32 pieces of the first level, kept in cells twice as wide, serve every whole view at every slant, moving and at rest, renders, posters and films too, and lie under
the finer ones until those are there. They are made after the first finished picture, which stays till then, and stay on the card. One setting turns it back (`wides` in `galaxy6-make.ts`). *The dark lanes* along the arms came out paler (`b3-18-*.jpg`). The dust was the same to a hundredth in both; the calmed sheet was thinner (12 parsecs against 43), so more
stars stood before it. What the calming takes from the sheet's unevenness is now in its depth (light of young stars left in the lanes: 0.488 of it from the own cells, 0.525 from the pieces, 0.477 now): the lanes are as dark as before, and from aslant the combed look is gone.

**Every other picture** (`galaxy6-final.ts`, `galaxy6-small.ts`). *Renders, posters, zoomable pictures, shots, exports, films*: a picture as large as a map's is the map's at rest. A larger one is the same view first (it gives what counts in the map's pixels: the lens's glow, the holding back of the bright middle; sky stars and grain grow with the picture), then parts of
1,024 pixels with pieces as fine as their own pixels ask for; drawn from the middle outward, held and taken up again. *Smaller ones* (map cards, thumbs, faces, small films) are the map's picture made small, each pixel the mean of what it covers. *See-through*: an empty place is empty. *A film's near lens* sees as many sky stars as the map's. *A film passes softly* from one
fineness to the next, over half a second, as the map does. A picture under way says how far the galaxy itself is. An older fault mended: after a photo-like picture was finished the map's card was drawn before that was loaded, as white dots.

**Measured** (test browser, no graphics card, software drawing on one core of four, others busy; 1,916 x 1,118).

| Parsecs a pixel | Level, pieces | Pieces made in | Picture | Light against the step before (of 255) |
|---|---|---|---|---|
| 14.9 | 1, 32 | 150 s | 55 s | - |
| 7.5 | 1, 15 | 98 s | 38 s | -1 |
| 3.7 | 2, 17 | 112 s | 53 s | +5 |
| 1.9 | 3, 18 | 201 s | 67 s | -2 |
| 0.93 | 4, 19 | 252 s | 99 s | -5 |
| 0.47 | 5, 22 | 362 s | 126 s | -12 |

Moving against at rest at four zooms in the app, down to 0.7 parsec a pixel: light 0.1 to 0.35 of 255 apart, the worst square of 24 pixels 3.0; a frame 73 to 96 ms. *Nothing shimmers*: a moving view one pixel further lies on itself within 1.6 to 1.9 of 255 (half of it the film's grain; squares of 8 pixels 0.15 to 0.19), at 15, 6 and 1.3 parsecs a pixel. **On the card**: the pieces 186 MB, always; in all 591 MB at rest close in, 813 at most while a step of the zoom is made ready (some 850 at the nearest; whole views 363, at most 585); with the whole view's pieces kept as well, 726 at rest and at most at 3 parsecs a pixel. A poster of 8,192 x 4,780: 26 min, 885 MB at most; made small it is the map's picture within 0.6 of 255 (squares of 16 pixels). Twice the map's size: 4 min; close in 53 min; no seams.
A film's frame 24 to 44 s. A render and a poster held and resumed: 0 apart. The area's browser test with look 6 on (small galaxies), its parts on finished pictures, shots, films, Stop and Resume, starting points: right; switch off: its 18 kept pictures identical. Types, 2,407 unit tests, build.

*Whole views from the pieces*, a new map at 1,258 x 830: first picture 45 s after opening and the finest from the own cells 139 s later, as before; from the pieces 208 s more, once for a galaxy. 437 MB at rest (363 without), at most 505 while it opens. Turning: 97 ms a frame, one in ten over 154 (step 3a: 97 and 140). Zoomed in, moving and at rest are one picture;
out again nothing is made anew. A film's frame between a whole view and the first finer level (2,560 x 1,440): the mean of the two within 0.1 of 255, no seams.

**Tried and not kept.** The whole galaxy's own dust calmed in the same way (two tries): the arches go, and with them the ragged dust that makes the first view rich.

**Known, or not sure of.** No real card's times are known. The dust's fine shape changes as the pieces come in (from arches to threads): once, softly, as a map opens. Map cards and thumbs have small galaxies of their own without pieces (0.4 to 0.7 of 255 from the map made small). On a map less high than 1,118 pixels a render's far stars are a little smaller than the map's. A few upright red strokes are left in pink clouds seen aslant. On galaxies other than the Milky Way the pieces' pink is 0.5 to 1.1 of the whole's, their dust 1.0 to 1.16. A small galaxy's
thumb takes seconds, since the galaxy is made for it (here 30 s): the studio's gallery stays dark so long.

**For the next steps.** Step 4b: the Milky Way's shipped picture and the app's opening pictures are to be made again, from the pieces. Step 5: the arches and teeth, the worst known fault, are gone from every view. Step 6: the gallery needs kept pictures of its starting points. The test hooks `galaxySheet` and `galaxyFaceCheck` draw at once and give nothing for look 6 unless the picture was made before.
Pictures `docs/research/galaxy-look/b3-11` to `b3-18`; tools and stages: `docs/research/galaxy-look/b3/README.md`.

## D3013 (23 December 2026): the look's worst known fault mended: pink clouds and young star clouds of uneven sizes, in every kind

**Why.** The first item of the plan's step 5, tried early because the law was known (`LOG.md` section 12, 1b) and three numbers decide it: the glowing clouds were too alike, many of one middling size: the first on round 7's list of what still gives ours away.

**What.** A cluster's glow, all of it, goes as its mass to the power 1.3 (before 1.84; hydrogen's own law asks 1); the richest group of clusters may be forty times as rich (Milky Way 4,000, before 100), and a group is as wide as the cube root of its number.
The pink light in all stays what the star birth makes.

**What was seen** (`b4-3-pink-law.jpg`, before left, after right; also a fleecy and a ragged galaxy, from above and as a map opens, and the Milky Way's arm close in). A few great clouds with bright knots of blue stars in them, many small ones between; young stars in clumps of
every size where they lay evenly, so the arms look rougher. That was the fourth fault of the list too, and is half mended by it. Judged by the parent session alone, no strangers yet.

**Tried and not kept.** Hydrogen's law in full (the power 1, the richest group 15,000): the pink breaks up into crumbs and loses its great clouds, and the blue rules.

## D3012 (23 December 2026): the Milky Way of new maps: its mark, its arms by name, star systems along them, its lot; maps before untouched

**Why.** The first half of the plan's step 4 (D3008), by the parent session beside step 3a. The user chose layout (b) (22 December); a project keeps only "milkyway", so maps made before need telling apart from new ones.

**What.** *The mark*: `layout` 2 in a galaxy map's record; none means the Milky Way of every map before, its arms, star systems, names and kept renders to the bit (its fingerprints, D489, unchanged). It travels with the record through every command; a render of
the one is never shown for the other. **New maps get it only once the new look is on** (`newMilkyWay`, behind step 3a's switch), so nothing a user sees has changed but two lines of words. *The model* (`galaxy-milky-way.ts`): five named arms, the same 33 places at the same
points, star systems by number along the arms (62 % on them, as before; none beyond the disc's light), each arm's name on a stretch that shows. For what reads arms as plain spirals (the painter of computers without 3D, the glow of points) five such, fitted.

**Its arms are where they are measured** toward and away from the Sun: Scutum–Centaurus 5.5 thousand parsecs from the middle (measured, Reid and others 2014: 5.8), Sagittarius–Carina 6.6 (6.8), the spur 8.65 (8.5), Perseus 10.25 (10.1), Outer 13.3 (13.8); a
test holds them within half a thousand. The far side is a guess, as in every drawing of the Milky Way; so the New map page now says "Its arms as best known, the Sun and 33 famous places, plus your own star systems".

**Its lot: 20**, chosen by the parent session's eye among nineteen made and photographed by the app's own code, from above and as a map opens (`docs/research/galaxy-look/b4/`, 85 s each). The arms are the user's in all of them; what is short beside them, the clouds and the
stars differ. Pictures: `b4-1-milky-way-as-a-map-opens.jpg`, `b4-2-milky-way-from-above.jpg`. *The bright dash* in the first pictures (`b1-milky-way-from-above.jpg`) was one short piece of arm of 46 that carried three times the gas of the next: by lot one in fifty does. No short piece carries more than 2.4 times now, in every galaxy. *The spur by the
Sun* carried a twelfth of what a spur does and was not seen at all; now it does, faintly.

**Checked.** 5 new tests; the types; the whole test run and the build; not yet seen in the app itself (the switch is step 3a's, still being built).

**Open (4b)**: a new map to open a little closer (zoom 0.45, as `b4-*.jpg` are taken); the picture of computers without 3D and the globe's far view (tell the globe's area first), from one photograph of this galaxy kept with the app; then the switch.

## D3011 (23 December 2026): look 6, step 3a: the new galaxies in the real map, whole views; behind a switch that only tests turn on

**Why.** Step 3a of the building plan (D3008): the making (D3009) and the photograph (D3010) were code that no screen used.

**What** (`src/space/galaxy6-view*.ts`, tests `galaxy6-view`; `galaxy-volume.ts` only branches). *The switch*, off: every picture as before. On: the Milky Way of new maps and the studio's galaxies; a Milky Way of a map made before, and a galaxy of the six
settings alone, keep their looks. *Made while the map goes on*: the foundation and the clusters in workers, the card's part in D900's slices with costs of its own, learned as it goes; a draft first (a quarter of the cells), then the finished galaxy in its place by
a cross-fade of half a second. What the processor made is kept for a card that is lost and comes back. *At rest* every pixel has its ray, every star is drawn, four samples make the edges smooth. *Moving*: a ray for two by two pixels or fewer, through coarser gas;
always the same brightest stars, the light of the rest in the haze; four ways, the finest that the card keeps up with. Between two pictures the last one is laid where the view of now has it, so the map moves at the page's own pace on any card. *One exposure* a galaxy,
measured once from six heights. The look dials act on the picture alone. *The gas above the layer* (100 MB) is made when a galaxy is first at rest seen from the side, and let go of from above; after a minute without a frame, or when another picture wants the card, what is
soon made again goes too.

**The long lens.** The eye stands 15 radii off for these galaxies, for all that is drawn over them too, from one place (`galaxyLens`); star maps, solar systems and looks 4 and 5 keep 3. A render kept in a project notes its lens (none: 3). A flat chart has no sky, as in every look.
With look 6 the arms' names keep clear of the rings' distances (they were written over one another) and may slide a quarter turn along their arm. As a map opens three of the five find room (Perseus, Norma–Outer, Scutum–Centaurus); the others when it is turned or nearer.

**Measured** (test browser, no graphics card, 1,916 x 1,118, alone on the machine).

| The Milky Way as a map opens | Today's look | The new one |
|---|---|---|
| first picture | 5 s | 27 s (the draft; sharp at rest 36 s) |
| finished | 246 s (37 of its 40 samples) | 111 s, sharp 130 s |
| a frame while turning (middle, one in ten over) | 47 ms, 54 ms | 97 ms, 140 ms |
| on the card | 76 MB | 337 MB; 437 with the gas above the layer; 479 at most, while it is made |
| a view at rest, from above, from the side, 25 and 13 parsecs a pixel | – | 18 s, 75 s, 30 s and 26 s |

**A real card's times are not known.** The foundation (2 s here for the draft, 4 s for the finished galaxy) and the clusters are the processor's part: a card does not make them quicker. Until the draft is there the map shows its marks over an empty sky, as today while its maps are made.

**Looked at** at full size: `b3-*.jpg`. The Sun, the famous places, the star systems and the arms' names lie where the galaxy says. One view moving and at rest, at three zooms: the light alike within 0.2 of 255 on the mean (5 in the worst square of 24 pixels), the grain 7.9 against 8.1, 9.3 against 9.7 and 9.6; no jump to be seen (`b3-10`). Today's looks: the area's 18 kept pictures identical, switch off.
With it on: the browser test's parts on slices, a lost card, the studio opened from a map (its keys, Apply, Before, starting points), star systems riding a changed galaxy, shots in layers and see-through, posters, a zoomable picture, renders and posters held and resumed (0 apart), films: right (small galaxies; those pictures are drawn by today's look through the long lens until step 3b). Its `drag` part misses its mark of a second a step on this machine with the switch off (1.0) and on (1.2), as before (D922).

**Known, or not sure of.** The star systems' white dots are hard to tell from the galaxy's own stars in the bright arms, and from the side they cover the thin dust lane (step 4b). While a view turns, the far stars dim, as they would blur for a camera: with the long lens a degree is 130 pixels; back at rest. Closer than 25 parsecs a pixel the same cells are shown larger (3b). Over a light sky the names are hard to read, in every look (an older fault, not touched).

**For step 3b.** `Galaxy6`, `Frame6`, `View6` (making, pictures of one size, what the map asks); `Eye6.chart`; `shownIn` and `ROOM` (which stars are counted for a moving view); `Costs6`; a close-in moving picture draws up to 3 million points. Tools: `docs/research/galaxy-look/b3/`; the area's browser test runs with look 6 on by
`GALAXY_LOOK6=tiny`; two runs beside one another now have folders of their own (`GALAXY_PORT`).

## D3010 (23 December 2026): look 6, step 2: the app's own code photographs a galaxy as the study did; nothing a user sees has changed

**Why.** Step 2 of the building plan (D3008): the *photograph*, from what a made galaxy holds to the finished picture. A port; two small tries were allowed.

**What** (`src/space/galaxy6-photo*.ts`; tests `galaxy6-photo`). `new Photo6(card, heldOf(made, plan), width, height).still(eye, look)` gives the work of one still in slices, as the making's: the rays; the pink clouds as soft points; the stars;
the sky, fixed on the sphere; the developing (`develop(look)` alone when only brightness, far galaxies or glow change). `longLens`: the eye 15 radii off. The eight look dials are plain numbers in it, 1 the study's picture (`b2-4-dials.jpg`).

**How the stars reach the card** (it decides the speed). No list of them is kept. A pass counts, by keys, how many stars bright enough each cell of the light and each of the million clusters brings into the picture; the counts are summed two
by two up to one number; so many points are drawn without data, and each walks down the sums (some ten readings) to its own cell and works out its place, light and colour there. Unequal numbers cost nothing; a star is the same in every
view; every n-th point is an even share of all (for a moving view). The pink clouds the same way.

**Proof.** Each stage against the study's own from the same galaxy (`docs/research/galaxy-look/b2/README.md`): rays 0.1 of 255 apart (the mark: 3), light of the stars within 0.7 %. Whole pictures: `b2-1-milky-way.jpg`, `b2-2-close.jpg`, `b2-3-kinds.jpg`.
**Two fresh judges, seven pairs each: six times "no difference", eight times ours the better, never the study's.** The first galaxy made *and* photographed by the app's own code: `b2-5-made-and-photographed.jpg`.

**The two small tries.** (1) *Upright fibres in pink clouds close in*: smaller folds a little weaker (1.0 for the study's 0.6; 1.6 lay flatter), all a seventh higher so that they stand as tall: kept, the judges chose it. (2) *The colour softened* by
one pixel, not two: one has the grain of colour of the JPEGs the look was judged by; two washed out the small pink clouds.

**Where it differs from the study's, and why.** Stars and sky by our own keys: they stand elsewhere, as many and as bright. Hydrogen's thin glow whole (the study's last camera lost half of it in small galaxies). The lifted gas only below 25 degrees (measured:
above, it changes half a step of 255). Where a place is bright its faintest stars stay in the haze: at the middle, at 2 parsecs a pixel, 94 million stars became 27, the light the same, the grain a tenth softer. "Single stars" moves light between points and haze,
so the galaxy keeps its colour.

**Measured** (test browser, no graphics card, 1,916 x 1,118): a whole view 9 to 16 s, from the side 37, at 8 and 2 parsecs a pixel 40 to 50; the longest slice 1 to 2 s; 124 MB beside the galaxy's 247. **A real card's time is not known, nor how long Windows (Direct3D) takes to prepare the star programs.**

**Not sure of.** Both judges saw in both ways' pictures at 8 parsecs a pixel that the thin dark wisps between the arms repeat one small arch: it is in the gas's height as the study made it, for step 3b or 5. The two sheets of a close piece are proved
only on the study's own pieces; the app does not make such yet. Glow, softening and the sky's stars have sizes in pixels: a poster or a small picture must scale them (step 3b).

## D3009 (23 December 2026): look 6, step 1: the app's own code makes a galaxy as the study did; nothing a user sees has changed

**Why.** Step 1 of the building plan (D3008): the *making*, from a design to the pictures a photograph is taken of. A port, not a new trial.

**What** (`src/space/galaxy6-*.ts`; tests `galaxy6-lots`, `galaxy6-making`). *The foundation* (`foundation`, `courses`, `flow`, `fields`, `settings`): plain TypeScript, 1,024 cells a side, 4 s in one go, for a worker; from the default
Milky Way's layout (b), kept as data (`milky-way`), or from a studio design with the app's own arm courses (`plan`: `milkyWayPlan`, `studioPlan`). *The graphics card* (`card`, `glsl`, `make`): 38 million parcels of gas, the diffuse gas, the sheet in
space, the glow, the gas of nine older ages, the smooth lights, the haze, the clouds' widths, the gas above the layer. *The births* (`births`, `lots`) on the processor, by cell and age: a dial moved a little moves few clusters. *All in
slices* (`Making6.paint(ms, unit)`, as D900's) and handed over as `Made6` (`making`): the plan's table.

**Proof.** Each stage fed with the kit's own input, against the kit's own output (`docs/research/galaxy-look/b1/README.md`): the gas alike 0.9992 (the mark 0.999), in space 1.0000, smooth lights 1.0000. Then the whole, from our own foundation,
photographed by the kit's camera: `b1-beside-the-accepted.jpg` (six pairs; whole ones `b1-milky-way-*`, `b1-two-arms`, `b1-fleecy`, `b1-lens`, `b1-ragged`). **By my eye the same galaxies in kind, light, colour and dust; no judge asked.** The kit's last
camera takes it too (`b1-*-by-the-last-camera.jpg`).

**Measured** (test browser, no graphics card): a galaxy 73 to 77 s (the kit 200 to 270), its gas 35 of them, that of the older ages 16; 340 slices, the longest 0.9 s; 147 MB held, 247 with the gas above the layer; the Milky Way 971,000 clusters, 2.5 Suns
born a year. A real card's time is not known.

**Where it differs from the kit, and why.** (1) Every lot is `hsh`'s, not numpy's: knots, short arms and swirls lie elsewhere. (2) Studio galaxies have the app's own arms, since star systems ride on them; they begin nearer the middle, so there is two to
three times the kit's young light at 2 to 4 units from it (two arms, fleecy). (3) The glow's strength goes by the kind of galaxy (the kit measured it on each). (4) The haze holds the *expected* light of the stars drawn. (5) Births
read the fine gas itself (the kit made a first one only for them); the star birth dial counts as a factor on the kind's own births. (6) The bulge of kinds from 7 on has Sersic's n = 1. (7) The clouds near the light are cleared of dust once, in the picture.

**Faults found in the kit** (left there): `hole_r` and `bar_lane` each serve two things under one name, so the gas hole in the middle never showed, and a galaxy without a bar has faint bar lanes; both kept, as the accepted pictures have them. `cheap8` and
`flat8` lose more than half of hydrogen's thin glow in small galaxies (the ragged one's dim red outskirts); told to step 2.

**Not sure of**: the lot of the default Milky Way (7; one short bright piece of arm below the middle: to be chosen by eye in step 4); whether 3,072 cells of gas are more than the eye needs; the young light near the middle of studio galaxies, above.
Places are left for the other dials (step 6); nothing is built for them.

## D3008 (23 December 2026): the building plan for the new look; its base tested in the app's own graphics

**Why.** Round 7 closed the study (D3007): the look is found, but lives in a Python kit that takes five minutes a galaxy. The user's wish is the look *in the app*, for the Milky Way and
for every galaxy of their own, with nothing lost.

**What.** `docs/research/galaxy-look/PLAN.md`, written anew: how a galaxy is made (foundation on the processor, fine gas and lights on the graphics card, births keyed by cell and age),
what a made galaxy holds (four pictures and a list), how it is photographed, where it sits in the app's engine ("look 6" beside looks 4 and 5 until every dial is served), every dial and part,
eight steps with what each must show to pass. Settled in it: the long lens for galaxy maps; the default Milky Way's arms kept as data (the layout the user chose); a mark for it in the
project, none meaning today's arms; no more trials in the kit.

**Measured.** `kit5/card/`: the kit's carrying of the gas written as a program for the browser's graphics (WebGL2), from the same foundation and flows: 16.8 million parcels, ten sizes, 2,048
cells a side. 6.2 s in the test browser without a graphics card (the kit 14.5 s on the same four cores); the same gas in all; cells alike 0.9993; half numbers as good as full ones; by eye the same.

**Not known.** Times on a real graphics card; how long Direct3D takes to prepare the program; whether the draft is quick enough to follow a dial.

## D3007 (23 December 2026): the new look, round 7: one galaxy, made once and photographed from any side, as the app opens it, close in, and of every kind; every number now by a rule of our own; nothing built

**Result first** (`docs/research/galaxy-look/r7-1-milky-way.jpg`, `r7-2-kinds.jpg`, `r7-3-close.jpg`): from above, aslant as the app opens it, and from the side the new Milky Way reads to my eye as one photographed galaxy,
far from today's app. Fresh judges chose it 4 of 4 over round 6's picture, then 4 of 4 over the round's own first ones. **But beside real photographs of its kind each is still found out**: three judges
named all five of ours, 85 % sure (fleecy) to 95 (ragged), the Milky Way 90; no photograph miscalled. Close in it holds at 2 and 0.6 parsecs a pixel, not yet at 8.

**Why**: the app opens a galaxy aslant, turns it live and goes in 64 times; round 6 was made for one picture from above, with numbers fitted to the user's reference. **What** (`docs/research/galaxy-look/kit5/`:
`make8.py`, `stars8.py`, `light8.py`, `cam8.py`, `sky8.py`, `tone9.py`, `kinds8.py`; nothing in `src/`):
- *Stars that stay*: every star from one catalogue by a key, so the same star comes back in every view; real stars' masses, ages, light and colours. A nearer view draws fainter ones and takes their light out of the haze.
- *One connected net of dust*, from broad shades to hair-thin threads: 38 million parcels of gas carried by eleven sizes of flow, each wound by the disc's turning for as long as gas needs to cross it; then one thin waving
  sheet 35 pc deep. Close in, each cloud as deep as it is dense.
- *Pink by law*: hydrogen's own band in the camera, as Hubble has it, so much for each star born. *The bar* is the bulge seen thick, fading outward to the arms.
- *The camera by four statements of our own* in place of the fit to the reference; true colours; a long lens (15 radii off); a sky by real counts.
- *One maker for every kind*, from the studio's dials: two great arms, fleecy, lens-shaped, ragged; what has a true size in space keeps it.

**Measured**: pink over 0.98 % of the disc (Hubble's M83 1.3, NGC 1300 0.6; the reference 2.2); the finest contrast of dust 0.58 of the broad (photographs 0.6 to 1.3; 0.40 before the net); the fine detail of two views a degree
apart alike to 0.75 to 0.90 once the shift is undone; a galaxy in 200 to 270 s on 4 cores, a view in 80 s. **Four numbers a cell stand for the whole volume of gas, and with them 30 steps a ray do
for 250** (the finished picture 1 of 255 levels apart; from the side up to 178 steps, 2 apart): 151 megabytes in place of 1,800. All an app must hold: `LOG.md` section 13.

**What it cost to learn**: (1) a camera that sees what Hubble's sees gives the pink and the lavender; no paint does. (2) What is right from above can be wrong aslant (dust as walls) and from the side (a thin sheet folds into
wires): judge every change in the three views. (3) The dust decides: all three judges of the kinds gave it as their first reason. (4) Four of four judges refused the first mended Milky Way and gave the reasons that mended it.

**Tried and not kept**: ten numbers for the camera; a round body of old stars over the bar; the thin glow round the knots alone (salmon clouds); flows wound five times (combs) or not at all (short flecks); a crumpled sheet
(scribbles); threads 50 pc deep (teeth).

**Open, worst first** (`LOG.md` section 12, end): the pink (aslant flat smears with teeth, as each cell's glow stands like a curtain; sizes too alike); the dust not one net of lanes that can be followed, and in short wavy lines at some
8 parsecs a pixel; no bright point in the middle of some kinds; stars too even; one sky, one cream, one pink in all of ours, by which they give one another away. **Next**: the plan for building it (the parent session's), then
the user's go.

## D3006 (23 December 2026): the new look, round 6: dust made by flow, pink as glowing gas, starlight as grain; from above the new Milky Way is now chosen over the user's reference by 9 of 10 fresh judges; close in it is not there yet; nothing built

**Result first**: among 7 photographs three fresh judges name ours as made with 91 % sureness, **the user's reference 93 %**, today's
app 99 %. **Asked which of two is the better picture, more real and finer, 9 of 10 choose ours over the reference** (four "plain"; each
side shown first equally often), where it lost 25 of 25 at the round's start; earlier galaxies of the round won 15 of 15 against
today's app. **It wins as a photograph** (black sky, light that breaks up into stars, sharp to the rim): all ten still call the
reference's dust richer or finer, seven its bar or middle better. **A fresh critic**: the whole "nearly", tilted "nearly", close **no**,
nearest **no** ("wriggly threads" over "coloured fog"). Two last tries at the
close dust were refused by two fresh judges, 4 of 4.

**Why**: round 5's two weakest things (dust as dabs, pink as flat discs), and a blind test with no known mark. **What**
(`docs/research/galaxy-look/kit5/`: `make7.py`, `flow7.py`, `cam7.py`, `sky7.py`; nothing in `src/`):
- *Dust*: a hundred million parcels of gas carried by random flows from 1.6 kpc to 9 pc, the largest first, and by the arms' own flow to
  their lanes. A flow lives by the square of its size, so the disc's turning draws the large ones out into long lanes. Threads stand
  only where the gas is dense; the rest is smoke. In three dimensions, askable at any place and nearness.
- *Pink*: glowing gas marched through with the dust: rims, threads and ragged knots, a bright heart, a faint skirt.
- *Stars*: born on the dust's lines, in bursts and ragged clouds. **No starlight is smooth**: faint stars stay sharp, the points stand
  gathered in the arms, and the light itself is grain, the more so the fainter it is.
- *Layout (a)*, the kept Milky Ways' arms, made by the same rules in one go: it holds up by my eye (not judged).

**Measured**: light by rings within 15 % of the reference's out to 15 kpc, most rings within 6; pink 1.29 % of the disc (1.08); star points
5.8 a thousand pixels (5.1; photographs 7.6 to 18); dark lines nearly as long as the reference's and M51's. A galaxy in 2¾ to 3½
minutes, the whole photographed in 50 s, a close view in 5 to 9 minutes. **The whole recipe, and every number fitted to the
reference with a rule of our own for each: `LOG.md` section 11**; every judging (13): `BLIND.md`. Pictures: `r6-1-milky-way.jpg`,
`r6-2-close.jpg`, `r6-3-layers.jpg`, `blind-6.jpg`, `full/r6-*`, `trials/R6-*`.

**What it cost to learn**: (1) Every judge knows a painted Milky Way by name, so it cannot pass among photographs; pairs tell more, but only
with each side first equally often. (2) How the stars' light is laid outweighed all else: the same galaxy went from level to 9 of
10 by it alone. (3) My eye was wrong four times against fresh judges: g22, which it liked best, lost 10 of 10. (4) The judges are one language
model, not people: the user's eye outranks them.

**Tried and not kept**: dust feathers between the arms, much brighter points and a slim bar with a nucleus (g22); a longer life for
flows of every size (combs); threads everywhere (crackle); the smallest flows squeezed harder (smears); colour in the grain (blotches).

**Open, worst first**: close in, beside M51 at one scale; a flat grey-blue veil between and beyond the arms (9 of 10); loose scraps of arm
at the rim (5 of 10); the bar without a nucleus; tilted, no bulge above the disc. **Not tried**: other kinds and an edge-on view through this
making; whether the grain can stay in its place while a view turns, which an app needs.

## D3005 (22 December 2026): the new look, round 5: the new way's star light and arms mended by their causes; arms read as arms in two layouts; a stranger's eye still tells it more easily than today's app; nothing built

**Result first**: three fresh blind judges, twice (before and after one round of mends), named all four of ours
among 7 photographs: **the new way 93 % sure in both layouts, the made history 90 %, today's app 83 %**
(`BLIND.md`). A fresh critic on layout (b) beside the reference: **no** ("pink sweets scattered on top", "a cream
plate set in a grey ring", "grey fog between the arms", "smeared charcoal dashes", "a white paint patch"); good:
colours, the middle's glow, "the fine star dust along the arms in the close view ... nearly believable".
**What the round was for is mended**: the combed streaks and painted bands are gone, and both layouts read as
spirals with arms, not rings. **It is not yet a gain to a stranger's eye.**

**Why**: round 4's three causes (flat streaked star light, amounts, rings). **What** (`kit5/make6.py`, the
camera unchanged): stars are born in ten groups by age, each in gas whose detail is drawn afresh below that age;
stars of 0.3 to 1 billion years are an even haze; the old light's arm wave 0.45; a band's bright part 0.5 to
0.8 kpc; star birth from the bar's ends; dust courses into the heart; gas between the inner arms; pink by a
steep law, width by mass. **Two layouts of the Milky Way through the same making**: (a) the app's courses, few
bright arms; (b) by rule, traced from nothing: two like great arms from the bar's tips (11°, one turn and a
little), two lesser between, a spur by the Sun, the Sun in a gap. **Which the default Milky Way gets is the
user's choice, to be put by the parent session with `r5-1-milky-way.jpg`.**

**Measured**: ring means from the middle outward, (b) 234/198/184, 141/119/123, 76/67/80 against the reference's
222/195/176, 138/121/125, 90/88/105; gaps to arms 0.63 against 0.67. A galaxy in 2 minutes, a draft in 30 s.
Pictures: `r5-1-milky-way.jpg`, `r5-2-layers.jpg`, `r5-3-pieces.jpg`, `blind-4.jpg`, `blind-5.jpg`,
`full/r5-F*`, `trials/R5-*`. Every trial: `LOG.md` section 10.

**Tried and not kept**: pink with a smaller reach and a steeper brightness alone (rows of like discs); star birth
ramped up only by 6.9 kpc (no arms inside 7.5 kpc); the first marks for amounts (stricter than the reference
itself by the same measure).

**Open**: pink (flat round dots; when tilted, drips: the camera takes glowing gas as a flat map); dust as a
branching web (step 5 not reached); the middle's edge; fog between and beyond the arms; a white patch; no
thickness when tilted. **A guess worth one cheap test before more mending**: every judge names the framing, the
empty sky and the missing grain for all of ours, today's app too; these may be half of the 93 %.

## D3004 (22 December 2026): the new look, round 4: two ways of making the detail compared; the new way (F) does not beat the made history (A); nothing built

**Result first**: a blind judge named A, F and today's app among 7 photographs, no photograph miscalled: **F the
easiest to tell (97 % sure), A 93 %, today's app 80 %**. A fresh critic on F beside the reference: **no** ("flat,
blown-out lilac-white slabs ... like spilt paint", an "empty, smooth cream bowl" of a middle, pink "like
stickers", "combed streaks all running one way"); A against F: A from above, close in, for dust and rim; F
tilted (narrowly) and for the middle's shape; **"work further on A: its faults are local ... while F's are in its
basic substance"**. My eye agrees on the whole pictures.

**Why**: four sessions of the made history each met new faults (rings, shells, an egg, dust as lines, soft close
in, minutes for a change). By the user's rule the parent session stopped tuning and had the other way done
properly: the design sets the composition, shaped random fields give the detail (round 1 threw it out after two
weak trials).

**What** (study only, `docs/research/galaxy-look/kit5/`; nothing in `src/`): way F hands kit4's camera the same
things as the history's kit, with no history run. Gas from the app's own arm courses (a sharp lane on the inner
edge, a slow fall behind, gaps, a ragged rim, two lanes on the bar); times e to the power of 8 random fields in
3D from 1.5 kpc to 37 pc, each turned by the disc for its own short life only, swirled, part ridged, finer where
denser; clusters born where the gas is dense and carried from the lane; holes; pink shaped by the gas; the same
fields asked finer close in. Pictures: `r4-1-two-ways.jpg`, `r4-2-pieces.jpg`, `r4-3-close.jpg`, `full/r4-F-*`,
`blind-3.jpg`, `trials/R4-01` to `R4-04`.

**Measured / seen**: a galaxy in 77 s, a draft in 21 s (A: 20 minutes and 80 s). The composition comes out as
designed: no shells, tubes or egg; a bar with bays. Ring colours 216/184/174, 131/112/116, 96/88/105 (the
reference 221/194/176, 134/118/123, 76/75/93); no white pixel. The old light alone through F's dust shows banks,
clumps and threads (`trials/R4-02`); the young stars alone are flat bands: by my eye F's dust is good and its
star light buries it. Fields turned by age for a short life did not marble or wind.

**Tried and not kept**: one pattern speed for the arms (stars of all ages pile up where the pattern turns with
the disc: a white band); kit4's wave-weighting of older stars at full strength (doubles the drift); the push on
the lanes from fields of one size (scalloped edges); strong holes (round black plates); kit4's pink on F's
clusters (balls); a strong gas-shaped pink (hard-edged blots); gas between the arms as rich as round 3's (a brown
inner disc).

**Open**: F's star light (no grain of its own, streaks, a blank inner disc), its pink, the bar's lanes, the edge
round the middle. Not proven: that F's faults are in its stars and not its dust (my eye alone); sharpness close
in (a view at 2.7 pc a pixel was made, not judged; the stars are too few for it). **Not tried, for want of room:
the two together** (A's stars and placement, F's fields for the dust below the size of lanes and for close
views): the layers-apart look and the critic's split both point there. Details: `LOG.md` section 9.

**Added after the judging** (the parent session's eye, one trial): every picture of ours read as rings because
the bright bands (2 kpc) are wider than the gaps between the app's courses (1 to 1.5 kpc between 4 and 10 kpc).
A cast of few bright arms (Perseus great, Norma–Outer and Scutum–Centaurus next, the latter fading at 9.5 kpc,
the rest thin or faint; the disc out to 19 kpc) **reads as arms and fills the frame**
(`trials/R4-05-F-a-cast-of-few-bright-arms.jpg`; my eye alone, not judged). The courses stay; only strengths
and widths change.

## D3000 (22 December 2026): the galaxy's new look: study and plan; nothing built

**Why**: the user finds the galaxies "generated", with "hard spots" and "artistic lines", and wants the quality of
a photograph from every side (`docs/research/galaxy-look/THE_WISH.md`).

**What**: a study and a plan in `docs/research/galaxy-look/` (`PLAN.md` first). The app is unchanged.

- 55 photographs studied; the facts a picture must show: `study-1…`, `study-2…`.
- Today's faults named beside photographs: `today-why-it-fails.jpg`. One cause: a flat map with laid pieces.
- **Chosen way: the made history.** Gas bits moved through 260 million years (turning, crowding in arms, stirring,
  sticking, star birth, the newborn pushing and lifting gas); dust and stars lie where they end. Stars are points;
  light is marched through a true 3D dust cloud, colour by colour; then a camera.
- Proof pictures by a trial kit outside the app (`proof-1…` to `proof-5…`), six kinds, from every side.

**Measured / seen**: by eye beside photographs the new pictures read as photographs, today's as drawings.
**Blind tests (a fresh judge, ours among photographs): failed twice**, 5 of 5 and 7 of 7 of ours named, no photograph wrongly (`BLIND.md`); tells: repeating small marks, soft dust, evenness. Making a finished galaxy: 81 to 117 s; a picture 25 to 45 s (4 cores, no graphics card,
the kit's language). Times on a graphics card are estimates only.

**Tried and not kept**: gas as ridges of wound noise (marbling); gas as wound clouds (smeared paint); dust lanes
drawn into the foundation (ruler lines); a softer dust law (grey veil); strong feedback (clean holes with clawed
rims: the "plates"; found by drawing the dust alone); mending the plates on the stars' side.

**Open**: sharp dust threads close in; patterns in the middle; bold arms; edge on close; kinds not proved
(starburst, faint dwarfs, Sombrero, square spiral); nothing run on a graphics card. The brown colour was a fault of the
camera (too little young light, a stretch that turns highlights orange), cured in trial C. **Not ready to
build: a second round of study comes first** (`PLAN.md` section 8, "The next round").

## D3001 (23 December 2026): the new look, round 2: the history by real forces; better than today's, not yet beside the reference; nothing built

**Why**: round 1's Milky Way had thin rings, fog for dust and an orange edge-on ribbon; beside the user's
reference it would have read as worse than today's. Round 2 was to bring it beside the reference.

**What** (study only; `docs/research/galaxy-look/`, kit in `kit2/`): the gas now moves by real forces (turning,
arms' and bar's pull as turning patterns, pressure, shocks, own gravity, shared stirring, push and lift of newborn
stars; spent clouds). Lanes on the arms' inner edges, feathers, bar lanes, a ring at the heart and fleecy pieces
then come by themselves. The Milky Way uses the app's own arm courses (`drawnModel`). Dust from the gas in 24
layers; pink from each cluster's own newborn stars times dense gas; faint stars a glow, bright ones points; the
camera's exposure falls toward edge on; finer dust on demand close in. Six kinds from one method. `PLAN.md`
rewritten whole.

**Measured**: making a galaxy 155 to 215 s, relighting 55 s, a picture 50 to 65 s (4 cores, no graphics card).
**Blind judge: 7 of 7 of ours named** (75 to 95 % sure), no photograph miscalled. **Critic beside the reference:
plainly better than today's; does not stand beside the reference** (arms as near-circles, dust as beads, pink on
every bead, no clear long bar, soft and cold close in). Edge on and steep tilt: right by eye beside NGC 4565.

**Found**: the Milky Way reads as rings because its measured courses are wound tight (Perseus 9°); the two-armed
galaxy of the same method has bold open arms. The gas layer came out twice as thick as set (the lift), which hid
the star layer edge on. A kind with few young stars needs fainter stars, not fewer clusters.

**Tried and not kept**: strong own gravity or push (blobs); random speeds per gas bit (washes out); a thin dust
sheet with a strong law (orange lace); a steep birth law (white plates); pink as a share of gas (equal dots);
3 million bits at half steps (fainter dust); a sharpening move on children (hardly seen).

**Open**: arms as rings (the user's decision: strengths, or courses); dust beads; pink too even; close view soft;
the middle; quality levels give different galaxies (no trusted draft); ragged weak; starburst, dwarf, Sombrero
not tried; the feature table not checked again against the code; nothing run on a graphics card.

## D3003 (22 December 2026): the new look, round 3, second part: bold arms and dark gaps; two critics say no, "plainly better than today's"; nothing built

**Why**: after the first part the Milky Way from above was pale and thin beside the reference: arms as thin rings,
pink as beads, dust as hairlines, a plain oval middle, two tubes at the rim (D3002).

**What** (study only, `docs/research/galaxy-look/kit4/`; nothing in `src/`):

- The arms' pull as broad wells (0.8 kpc for the two strong arms, 0.3 to 0.4 for the weak), none where the
  pattern turns with the stars. A cloud ripens 10 to 40 Myr before it bears stars.
- A second, broader field from the same courses for the stars: the old light swells on it, and stars past their
  first youth are weighted by it (ragged, uneven along each arm).
- The layers of light weighed apart: old × 0.45, stars × 2, a steeper tone curve; warm inside, blue outside.
- Dust strength 0.15, a layer of 65 pc, none beyond 16 kpc. Pink from each young cluster's own scattered stars.
- A long thin bar with a steep climb and a small heart, dim bays, dust from 2.2 kpc.

**Seen**: the rim's tubes are gone; newborn stars lie in ragged groups across the arm, not on a string; the
picture has bold bands with dark gaps, cream to blue. Ring colours 206/176/166, 148/119/118, 81/73/84 (the
reference 221/194/176, 134/118/123, 76/75/93); no white pixel. **Two fresh critics: no**, the middle first ("a
flat, cream, blown-out oval with a hard rim"), then the hard right rim, arms as shells, thin dust lines, even
pink. Against today's app: "plainly better". Close in, beside M51 and M83, it is soft. Pictures:
`r3-4-milky-way.jpg`, `r3-5-pieces.jpg`, `r3-6-close.jpg`, `full/r3b-*`, `trials/R3-08` to `R3-13`.

**Tried and not kept**: the wave at full strength (two white bands, a near ring); pink by the gas's shape (loops)
or without it (balls); for the middle: no dust inside 2.5 kpc (an egg), dust kept (a whorl of loops), the loops
blurred (a target), a bar pull a third as strong (the same ring).

**Open**: the middle (its cause is the history's gas ring round the bar); the great arm's hard outer rim; arms as
shells; dust banks; the close view's softness; the blind test (not run); the 20 pc level; the other kinds.
Details and guesses: `LOG.md` section 8.

## D3002 (22 December 2026): the new look, round 3: threads in place of beads, light from points; a fresh critic still says no; nothing built

**Why**: round 2 was plainly better than today's but not beside the user's reference: the picture was carried by
chains of black lumps on airbrushed bands (the parent session's verdict on `trials/R2-06-…`).

**What** (study only, `docs/research/galaxy-look/kit3/`; the Milky Way from above alone; nothing in `src/`):

- The history's laws in solar masses per square parsec and parsecs; the level is the softening alone.
- A cloud's life: gas in a newborn cluster's reach is torn for 25 Myr (no star birth, little pull, ragged kicks
  its neighbours share). Gas colder where denser (pressure as density to the 0.6), stirring down to 50 pc.
- Every cluster's stars are free bodies in the history (8 million) and drift, shear and come apart there; all
  light under 300 Myr is drawn from them as points; the generations before as groups of very unequal size grown
  from the history's oldest members.
- Dust by real strength (doubled), richer inward; each parcel's children laid along the line of its neighbours.
- Pink by cluster (power as mass to the 1.3, size with power, 10 Myr, the gas's own shape). A tone curve with a
  long shoulder; the bar's pillar mended; dark bays beside the bar; Scutum–Centaurus and Perseus 1.45, the rest
  0.3 to 0.5.

**Seen**: a coarse run (h 80 pc, 2 minutes) is a blurred copy of a fine one (h 40 pc, 18 minutes): the same lanes
in the same places. The beads are gone at both levels; with the colder gas the whole disc is a web of threads.
Ring colours 234/209/201, 158/132/136, 86/78/91 against the reference's 221/194/176, 134/118/123, 76/75/93; no
white pixel. **A fresh critic (before the last mend): no**: "the core, the bead-string nebulae and the ring-like
arms give it away at a glance"; equal or better: crisp stars, a sharp surface, one convincing star-forming ridge.
Pictures: `r3-1-milky-way.jpg`, `r3-2-pieces.jpg`, `r3-3-close.jpg`, `trials/R3-*`.

**Tried and not kept**: tearing with one reach for every cluster (two thirds of the gas torn, no clouds); the
older light as a smooth share of the old disc (haze) or as even points (airbrushed); real dust strength undoubled
(hardly seen); round pink glows (balls); the bar's dust lanes kept inside 2.5 kpc (squiggles on a bright oval).

**Open** (the round stopped for want of room, not finished): the middle as a long bar; arms as rings; pink only
on the lanes; dust without body; tubes at the rim; the level of 20 pc; a critic on the last mend; the blind test;
the close view beside M51 and M83; the other kinds with the new laws. Details: `LOG.md` section 7.

