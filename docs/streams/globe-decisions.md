# Globe view: decisions (D1000 to D1999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D1000. The rules: `docs/STREAMS.md`.

### D1257. What is shown on the globe: one small menu (27 December 2026)

**Why.** The user: "a simple viewing settings menu", titles of planets, borders, country titles, "not actual rendering stuff", "accessible but not standing out".
**What.** A small eye at the globe's top right, beside Pictures and films. Ticks, only those that apply: names of worlds, orbit lines; on the map country names, cities, borders, country colours, areas, lines and points,
rivers; the words of height and place. It stays open while ticking; Esc or a click elsewhere closes it. Kept on this computer, for every map; the map itself and its own "What is shown" are untouched (what is off there is
grey here, and says so). Pictures and films of the globe follow it. The ticks that lay in the Globe look and Worlds panels moved here. Cities have a switch of their own (they went with the names).
**Left out**: latitude and longitude lines: they are on the map, but so faint (6 of 255 at most) that the tick seemed to do nothing.
**Checked** (`docs/research/globe/camera-and-shown.jpg`) in the app on an Earth map with three countries, two cities, a line: each tick takes away its own thing alone (dots changed, and by eye), and it comes back.

### D1256. The globe's camera goes round what is selected, wherever the pointer is (27 December 2026)

**Why.** The user: dragging did one thing on a planet and another on the background; it should go by what is selected, and with nothing selected be a free camera.
**What.** Left drag: round what is selected. Right drag: aside, up and down. Middle drag: forward and back. Double click on a world: selected, and flown to; on the empty sky (or Esc in a system): let go. On the one selected: closer
to that place, as before. Nothing in the picture tells of it: the same thing is what Properties shows, both ways, open or hidden. Nothing selected: left drag turns the camera where it stands, W A S D fly the way it looks (R F up and
down, Shift faster). A world alone is selected from the start; "The whole system" selects nothing. The real Earth's Moon, where it is drawn, can be selected too. The moves are pure sums in `src/globe3d/hand.ts`.
**Kept as it was**: standing on the ground and riding the station's orbit the camera only turns; a right click that does not move is the ground's menu; with a tool of Plan in hand the left button is the tool's, the right one
turns the globe. Shift and drag looks about from anywhere. **Gone, as asked**: one click on a world no longer flies there; grabbing the ground so that it stays under the pointer (the turn is still slower close in).
**Too far to go to** beside a world alone (its star, its sister planets): the camera turns to it, and what was selected stays.
**Checked** in the app with a real mouse: the same drag from the planet and from the empty sky gives the same turn (32.6 degrees each); system, moon, star, station, ground, Plan; no page error.

### D1255. The Mac's globe check stood too far off for the clouds' height (27 December 2026)

**Why.** Mac run 52059741480 failed on two parts: under a moon's shadow close in, the clouds with height were "not drawn by
their own programs" (`inventedBallsDeep`, `inventedSunsBallsDeep`). They passed on Windows; no Mac run had had them before.
**The cause: the check, not the drawing.** Both parts looked from 900 km up. Clouds have height by how large a dot of the
picture is there (D1087: up to 0.32 of their height), so by the window's height too: in Windows' window (410 dots high) 900 km
is 0.3197, in the Mac's (378 dots) 0.347. The Mac drew the flat clouds with the moon's shadow, as meant from so far; the parts
from 410 and 320 km, with height, passed there.
**What.** The two parts look from 500 km (0.19 on the Mac); a part that waits in vain now says who drew and whether the eye was
close enough. Nothing of the app changed.
**Proven**: Mac run 52061919540 and Windows run 52061917898 pass whole on c766448a; both parts came on the Mac 0.9 and 1.5 s after
they were asked for, their pictures as Windows' (looked at side by side). 2,868 tests, type check, build.

### D1254. By day it is day on the ground; no dust; step 10 as a whole (26 December 2026)

**Why.** With fresh eyes the ground by day was the worst picture left: the star 39° up over the user's own planet, and the land lay as at late dusk. The eye's camera goes by the brightest thing in the picture, as
from space, where that is a cloud; on the ground one arc of rings or one cloud held it shut.
**What.** Standing on a world by day the eye goes by the middle of the picture: as many patches are brighter as darker (the meter's own small reading, nothing new is drawn). It opens until that middle is as bright as
0.16 (white ground under the star: 0.32), by 2.2 stops at most: a dark sea under a clear sky all of it, ice next to nothing. Not with a star in the picture or just outside it, which sets the eye as before (a sunset lost
its gold when it was opened: tried, seen, not kept), nor through a long lens, by night, without air, from space, or with the other two cameras. Every number of the 376 kept views is as it was.
**Tried**: a fixed step of 1.2, 1.9 and 2.6 stops: 1.2 is still dusk, 1.9 to 2.6 a clear day, but any fixed step burns ice white.
**Names**: from the ground a world up to 11° under the horizon had its name written on the land. The rule for what hides a world now goes by how near the camera is to the ground.
**Films** (D1253) wait for the finer colours of a world's own land too, and say so; a film begun in the first quarter of a minute showed the coarse ones first. While any film is made its frames stand in the
window in their own shape, without the live names and lines over them: they were pulled to the panel's shape, and the planet was an egg (the file was right).
**The white ball** (fault 28, found in the last hour): the globe of an own system seen from outside, then the real Solar System's globe, then the own system again: the camera stood close before its star, and the whole
picture was white. The globe did not note that the user's map had left it, and gave the whole system the camera of a planet alone. It notes it now; the ways round it (left at a planet, at a planet alone) come back right too.
**The first planet of a new system** (fault 29, found while proving): star first, planet next, all on the globe, and the planet's orbit ran out of the picture. A star alone reaches no further than nothing, so D1243 did not
count it as a change, but forgot by it that the whole was shown; the planet after it found nothing to keep whole. The rule is now one of its own (`wholeAfter`, tested), and a first star, a moon or a new name leave it in force.
**A picture at rest that did not rest** (fault 30, seen in the Windows check's times: one picture in every run since step 7 took some 50 s to come to rest). While a galaxy the system is linked to is painted in quiet moments, it
tells some fifty times how far it has come, and the globe was drawn anew for each: near a world it went soft and sharp again all the while, once a galaxy, with nothing of the galaxy in the picture. It is drawn anew only where the
maps of what is far out lie over it (here 45 drawings for nothing, now none; the wait 15 s, now 3).
**Dust of dry worlds (idea 14): one trial, left out.** Dust from dry, low land (by the planet's own colours and heights), carried 2,000 km down the wind of its belt, standing still, thicker toward the rim. Beside NASA's
Sahara of 16 June 2020 and Mars it was not better: over the Sahara it only veils the ground and tints the sea off Africa mauve, on a dry planet of the user's it draws streaks like brush strokes, and the app's Sahara without it is
nearer to the photograph. Nothing of it is in the app; the sheet: `docs/research/globe/overhaul/step10/dust-not-kept.jpg`.
**The sky of a place took every processor (fault 31, older; found in the Windows check's own times).** In two of this step's first four whole runs on Windows the globe of an own system with the real Earth was heard to be open
after 40 s, in the other two after 16 and 19. In the two slow runs, too, the globe itself was at rest after some 20 s (what it makes in quiet moments, begun only then, had begun by 23 at the latest); the *answer* came 20 s
late, for the machine was taken up: three workers made the sky of the place on four processors, and with the browser's clearing up after them they took 76 to 97 % of all four, though one was meant to be left. Measured on
Windows, the app opened anew four times on one machine, turn about (`[globe: held]`, `e2e/globe-held-card.ts`): with three workers the answer came 2.6 and 10.4 s late and the sky was made in 31.0 and 33.5 s; with two 0.7 and
0.6 s late, in 32.3 and 32.1. Two processors are left now (two workers on four, six on eight, as before). It is the same sky: its picture to the last byte, its 606,368 stars one by one. Here, with nothing else to do, the four
processors take 18 s for it instead of 14. For the user it was no freeze: a hand on the window's bar was heard after 2 to 3 ms in the middle while the sky was made, at the longest 0.6 s with three workers and 1.1 with two.
**Not settled**: four openings are few. In the whole check on the mended code that opening's answer came at once (24.3 s, 12 of them named waits), but there 9 s had gone by before the globe was even asked for, with no sky in
the making: that machine is late for other reasons too, which this does not mend. And in step 9 an answer came some 19 and 60 s late (two runs), which D1230 laid to the plain ball alone. **Seen and left**: while such a globe
opens on a computer that draws without a graphics card, the app's main program is held for 4 to 6 s at a time, and so is every other program, for the drawing takes all processors. With a card that work is the card's; a guess,
not measured.

**Step 10 as a whole.** The globe used as the user would, from an empty project on, by mouse and keyboard, large and in a small window: 31 things on the list, 27 mended here, 3 on other areas' pages (Map Studio, Solar system),
one (the rings' hard shadows under two suns) no fault. The worst: the globe froze where several worlds were in view (D1240), the ground by day as dark as dusk, the white ball. **Pictures**:
`docs/research/globe/overhaul/overview.jpg` (twelve of today, three from the start), `step10/mended.jpg` (six faults, before and now), `step10/own-system-film.mp4` (15 s). **The same as before** (stills, dot for dot): an
airless world; of the Earth, an ice world and the real planets some views, the rest by 7 of 255 at most, D1247's smoothed weave; what a mend changes on purpose is said there. **Speed** (software, before and now in turns,
twelve views of the Earth and an own planet): 0.98 to 1.04. **What is new holds the page** 47 ms at most (the way down to the ground, waiting for a program as before); a film's pictures wait for the card, as ever. **Windows**:
the check `globe` passes on the last code (run 52035659134), all its 58 pictures looked at. Five whole runs in this step, on five machines that differ by half in speed: ready after 2.5 to 9.2 s (step 9: 5.4 and 8.4), an own
system's first planet after 19.5 to 22.9 (17.2; step 8: 22.3), a flight's picture every 137 to 177 ms (112; 175): against each machine's own speed no slower. The real Earth's globe in an own system was heard to be open after
16 to 41 s (14; 23): see fault 31. The check of the rings from the ground counts a paler green now, for by day the sky there is bright. **Tests**: all 2,850 pass; type check and build clean. **A guess**: a real card's speed.

### D1253. Three ready films of an own system, and an eclipse left comes back (26 December 2026)

**Why.** Idea 32: the flights, the year and the eclipses are there to be looked at, but a film could only stand still, go round one world or out to the galaxy.
**What.** Three more choices of "Camera" in "Pictures and films", only in an own system and only where they fit. *Past its worlds*: from the world the camera is at to each one ticked (worlds with maps are
ticked by themselves, four at most), by the globe's own flights, then a slow turn round each. *A year, from outside*: one year of the planet over the orbits, the camera swinging 40° round. *An eclipse,
from the ground*: from the first touch to the last, the star kept in the middle through the dark glass; the greatest moment in the middle of the film, a quarter of the film while the star is hidden or a ring;
the eclipse found last, else the next total or ring one within 30 years, else a partial one from a place where the star stands 12° up or more. The length goes by the path until one is chosen.
**How.** Pure and tested apart (`system-films.ts`): a film is a list of parts, each a view and a time for each second. Before each part the live globe goes to where it plays and is drawn until its pictures
have all come, so no frame shows a half laid world. Afterwards, stopped or done, the camera and the clock are back where they were.
**Seen**: each film whole in the test browser (24 frames), the panel's two clicks, Stop. The frames of a film on the ground take the longest.
**Mended on the way** (fault 25): the globe left at an eclipse opened later on empty sky: the camera's place was kept, the moment was not. An eclipse's view is now kept with its moment, in a saved view too.

### D1252. The clock and the eclipses name the star (26 December 2026)

**Why.** On an own world with two stars the clock said "the Sun 63° up"; nobody knew which. Beside it stood "20:50" in full daylight, which reads as the hour of the place and is not. And an eclipse was called
"Total eclipse of Pim in Tirra's shadow from Vela B".
**What.** From the ground: "Vela 59° up in the south-west · Vela B 42° up in the east" (the stars that are up; none is: the strongest and how far under the horizon). From space: "Vela over 0°, 28° E". The hour
reads "22:05 world time", as on the Earth, and says on hover that morning and evening at a place go by its star. The eclipse: "Total eclipse of Pim: Tirra hides Vela B from it"; with one star as before.
**Left**: an hour of the place itself. A world's day is of its own length, and its hours would be another clock beside the first.

### D1251. The land in detail is asked for on the globe too (26 December 2026)

**Why.** A planet made by the planet maker first has only the rough ground of its history: seen on the globe, flat patches of colour with straight edges. The offer to make its land in detail stood on its flat map
alone; one who goes from the system to the globe never met it, and took the rough land for the globe's best.
**What.** A line on the globe where such a world is looked at: "Tirra's land is still rough · Make the land in detail (about 3 minutes)", with × to put it away. It is the same work as on the flat map,
goes on in the background with its progress at the foot of the window, and the globe shows the new land when it is there. No line where the land is made, is being made or waits, nor on the ground.

### D1250. A look of the star's light opens by its light (26 December 2026)

**Why.** "Photo" is the look by day and by night. Opened at 21:57 with the place in the middle in the night it was a black ball; "Night lines" at noon showed no lights.
**What.** Until the user has set the clock (its hour, its speed, an eclipse), a change of the look, and the first sight of a map, take the place under the camera to its own morning, the star some 40° up; "Night
lines" to its evening. On the same day; nothing changes where it is so already, in space, on the ground, or while the clock runs. Once the clock is set by hand it stays as set.
**Seen** on the Earth over Mali: Photo 10:10, Night lines 19:50; set to 23:00 by hand, it stays.

### D1249. "Night lines" are seen (26 December 2026)

The borders of the look made for them were 30 to 50 of 255 bright beside city lights of 200 and more. They now glow amber, clearly brighter than the dark land and quieter than the cities (strength 1.8 → 6).

### D1248. With sizes enlarged each star shines as large as it is shown (26 December 2026)

**Why.** "Sizes: Enlarged" makes the stars of a system large enough to be seen beside their planets. The light was weighed by their true sizes: a Sun-like star beside a red giant 20 au away came out a dull brown disc.
**What.** Where the sizes are enlarged, each star's share of the light goes by the size it is shown at. The Sun-like star is white again, the giant golden, and planets are lit by their own star. True
sizes, and systems with one star, as before.
**Not kept**: only the brightness of the discs changed. The star was white, but a flat button without its glow, and the planets were still lit from the giant's side.

### D1247. No weave over open sea (26 December 2026)

**Why.** Seen at rest over any world with air: a fine weave over the open sea, neighbouring dots some 8 of 255 apart in blue, 17 at most. The places at which the air is asked for its light along each line of
sight are set apart from dot to dot, so that the edge of the world's own shadow does not show as steps.
**What.** They are set apart only where that shadow lies across the air (near the edge of the day, at the rim at night). By day the light changes evenly along the line, and the middle of each step does.
**Measured** (an own planet at rest on the screen, the calmest tenth of the picture, dot against its neighbours, before and now): its lit face 3.1 → 1.0 of 255, half lit 3.2 → 1.1, low over the sea 1.1 →
0.6; a crescent and the edge of the day as before. No colour moved by more than 0.3 of 255. No steps at the rim or at the day's edge. The same work as before.
**It changes every world with air by day**, the Earth and the real planets too: meant.

### D1246. No spark on the dark moon in a ring-shaped eclipse (26 December 2026)

A star's glare has six thin rays. They began in the middle of its disc, which nobody sees while the disc is bright; in an eclipse that leaves a ring they lay as a small white spark on the dark moon.
They now begin at the disc's edge. The sun outside an eclipse looks as before.

### D1245. A system without a star says what to do, and does it (26 December 2026)

**Why.** The globe of a new, empty system was black, with a line "Its stars, planets and moons are added in Properties". Beginners look at the middle of the picture.
**What.** "The Vela system has no star yet. Add its first, and it is seen here", with + Star and + Planet: the buttons Properties has, asking the same few questions. The line at the foot of the window says where
its worlds are dragged (View › Orbits), and Find knows the globe's look by "rings", "clouds", "air" and "colours".

### D1244. The world on the globe is the world in Properties (26 December 2026)

**Why.** Flying to a planet by the list "World" left Properties at the world chosen before; a world chosen in Properties, or gone to by Find or "Turn the view around it", was not flown to. The user changed
one world and looked at another.
**What.** They follow each other, both ways. The globe of a system opens at the world chosen. Esc, a click on empty sky and "The whole system" let go of it.
**Only** where the map open is the system's own: on a planet's own map Properties is about that map, as before.

### D1243. The whole system stays whole (26 December 2026)

**Why.** Seen from outside, a second star added 20 or 60 au away lay out of the picture, and nothing led to it: "The whole system" was already the view shown, and its button was gone.
**What.** Where all of the system is in view, it stays so when a world is added, moved or taken away: the camera glides out or in. A view the user has set by hand stays. The button is always there, and
grey only when all of it is in the picture.

### D1242. No jump when a world gets a map (26 December 2026)

**Why.** Making a planet's map while looking at it turned the picture to another side of it, at once: with a map a world turns by its own day, before it by a stand-in's.
**What.** The camera keeps its place in space and the size of the world in the picture; the world alone changes.

### D1241. "Clouds" and "Air" come back in Globe look (26 December 2026)

Their parts were asked for once, while the planet's weather was still being worked out, and stayed away until the planet was chosen again. They are asked for again when it is there.

### D1240. The globe froze with several worlds in view (26 December 2026)

**Why.** The worst fault found. Flying towards or past a second world of a system (a planet with rings and its moon, say) could stop the globe for good: "Cannot read properties of null (reading 'air')" at every
picture, nothing moved any more, and only opening it anew helped. Up to three worlds are drawn with their pictures; one of them was chosen while its facts (its air, its size) were not yet there.
**What.** A world is drawn with its pictures only once its facts are; until then it is the ball it is from afar. A test holds it.
**Seen**: four flights that froze the state before, none frozen now; the state before froze again by itself while the two were compared for these entries.

### D1230. The real Earth in a system of one's own is seen at once, and never stays a plain ball (26 December 2026)

**Why.** Timed for the first time where such a system is the first globe opened. By D1222 the Earth in it had come 6 s later than before it: its pictures were brought between the pictures drawn. And an
older fault, seen on Windows alone: the Earth stood there as a plain ball until something moved (three openings of three, for the 100 s they were watched). All of it was on the card, but nothing drew
the picture again once the card had its drawing prepared. With the card made slow by hand a world of glowing lava did the same. A minute went by so in the Windows check, in two runs of four.

**What.** A world all of whose pictures have come waits for its drawing as a ball, is drawn as soon as the card has it, and until then the globe is not at rest. A system opened at a planet that is the real
Earth asks for its drawing before all others, and its pictures come while the globe opens, as with the Earth's own globe: the Earth itself is the first picture, and the worlds round it come into it some
seconds later.

**Measured**, seconds from the click, each time in a browser never opened before, the middle of three (`[globe: first <commit>]`, `e2e/globe-first-card.ts`: now and earlier states turn about, on one machine):

| | before this step | now |
|---|---|---|
| Windows, a first picture | 12.2 (a ball) | 6.5 (the Earth); on another machine 4.9 |
| Windows, the Earth itself | not until something moved | 6.5 (4.9) |
| the test browser here, the Earth itself | 9.7 | 7.7 to 8.0 |

The picture is the same as before, but for the star in the sea (D1221). The Windows check now fails where the Earth is at rest as a ball.
**Not kept**: the ball first and the Earth over it when it comes: 11.1 s on Windows.

### D1229. Step 9 as a whole: the sheet, what stayed the same, speed, memory (26 December 2026)

**The sheet** (`docs/research/globe/overhaul/step9/`): `light-on-the-ground.jpg`, before, now, and NASA's photograph where there is one; `more-places.jpg`, eight further.
**Strictly.** At the first look: the star in the sea (Cape Cod on 14 February 2013 with the Sun 7 degrees up stands beside NASA's iss034e048455 as the same scene), each of two suns with a picture of its
own there, the ice towards its star, the day's blue edge, a star's spots, Saturn. Only at the second look: the mountains' shadows from low orbit. They are right by the sums (D1227), but a dot of the maps
is 10 km: a range is a soft shape with a soft shadow where NASA's shows every peak. The last light on high tops is the most of it. Low-star pictures stay darker than NASA's: the eye opens half way
while something sunlit is in view (D1023), left as it is.
**The same as before**, stills to the last dot: Mercury, and Venus, Mars, Jupiter, Uranus and Neptune from low orbit. From afar every world with air differs by its thin lit edge alone (no stars through
it, D1223), Saturn by its rings; an own planet and the Earth near at noon by the star in the sea alone; at a low star and straight down as meant (D1220, D1226).
**Speed** (software, 17 views of four kinds of world, the middle of 10 to 52 rounds, now against before): on the move 0.99 to 1.09, at rest 0.99 to 1.09. The most: an own planet's range at a low star (34 rounds).
**Memory on the card**: an own system's globe 480 → 133 MB, with its first planet shown 511 → 170; the Earth's own map 516 → 538 (its heights a second time, for the shadows). The Earth's pictures come when
the Earth is flown to: the small Earth at once (33 to 41 ms), sharp after 4.1 to 4.6 s the first time, 21 ms after that.
**Windows** (the check `globe`, whole, on the step's last code): passed, ready after 5.4 s; an earlier state of it after 8.4 s on another machine, 8.1 before the step. A flight between two worlds:
59 pictures, the longest wait 0.4 s. All its 58 pictures looked at at full size.

### D1228. A star's spots a third as heavy, and what Windows' compiler takes measured before beside now on one machine (26 December 2026)

**Why.** The check on Windows passed, but its programs took longer to prepare than in the run before this step (an invented planet's 2.0 s, now 3.2; the
heaviest 8.5, now 22.4). Two runs are two machines, so a part of the check was made that times both states in one run (`[globe: prepare <commit>]`,
`e2e/globe-prepare-card.ts`). Its answer: the Earth's the same, every invented planet's 1.14 to 1.26 of before (the first one 2.4 s, now 3.0).

**What weighed**: neither the shadows, the clouds nor the sheen, but D1224's spots on stars. A star's face is in every invented planet's program, and its noise
was called at seven places; Direct3D's compiler writes it out at each: 2,000 of 4,824 instructions. **Now** one rule for spot and grain (`skinOf`) calls it at one
place, in a loop that ends at what the star asks for. The same faces dot for dot (six views of three stars, a rounding of one step at a few dots).

**Instructions, before this step and now**: an invented planet 3,958 → 2,883; with its clouds' height 6,100 → 5,155; with moons 5,813 → 5,185; with both 7,981 → 7,493; a
hot world with moons 6,456 → 5,836; the real planets' 1,671 → 1,215; the Earth 3,431 → 3,420.
**Seconds to prepare on Windows, one run, before this step and now**: the Earth 1.1 → 1.1; an invented planet 1.3 → 1.0; with its clouds' height 3.6 → 3.1; with two suns 1.9 → 1.4; with moons
3.2 → 2.8; a planet with lit cities 3.0 → 2.8; a hot world 1.5 → 1.2; the real planets 1.0 → 0.8. One alone is slower: clouds' height and moons together, 5.8 → 6.4; it is prepared as the eye comes near,
never at the opening.

**Learnt**: the trial without Windows (`kit/direct3d`) comes to the same count of instructions as Windows (within 1 %), but its seconds wander by a fifth and had said "no
slower": count there, time on Windows. `weigh.py` says what each function of a program weighs, in a minute.

### D1227. A low star over mountains in the Windows check; shadows end clean; nothing slower to prepare (26 December 2026)

**Why.** The new light had been seen in the test browser alone. A straight range of the check's own, whose shadows plain sums can foretell, showed at once what
my planets' rugged land had hidden.

**The check** (`e2e/globe-land-card.ts`, in `e2e/globe-direct3d.e2e.ts`; alone by `[globe: land]` in a commit's message, a minute and a half here). Three planets of one kind each, every view held
against the same without it, each count with a least and a most: *a range* 2 to 8 km high, its star 8 degrees up: the picture darker by its shadows, at the least by the sums at its true
height, at the most at 2.5 times (as steep as the globe draws slopes); *a sea*: how much the star's picture burns out, and that it stands where a mirror must have it; *ice* toward a star 10 degrees
high: how much lighter by its sheen.

**What it showed**: the shadows' far ends were bitten in steps, with small dark islands beyond. The walk toward the star took long strides and stopped before the last of them. **Now**: strides
of one dot of the heights, farther out longer; the walk ends after a reading, not before; and where an edge may lie, three closer looks round the highest place. One to three readings
more a dot, near an edge alone. Held against the exact answer behind that range (8 degrees): wrong by 0.4 % of the light a dot, before 5 %.

**Windows' compiler** (the trial in `kit/direct3d`): D1221, D1225 and D1226 had made the program an invented planet opens with half as slow again to prepare. The clouds' lumps are now written out once, in a
loop whose end is told, and every kind asks for its rings once a dot (D1122 did so for some). 9.7 s there, before this step 9.8; with the clouds' height 18.5 (17.7);
the Earth's 8.2 (7.9); the shadows' own program 0.14. (These seconds misled, and Windows said so: D1228.)

### D1226. Small clouds close in: no round puffs, no weave, on own planets and on the real Earth (26 December 2026)

**Why.** From low orbit straight down small clouds were balls of one size, strung in rows and columns; from some 1,500 to 3,000 km a field looked woven
like cloth (D1089's list). Looked at: the real Earth's clouds close in had the same fault, worse: frogspawn.

**The cause.** Each size of lumps is strewn over a lattice, and all five lattices lay along the planet's axes, one within the other; a lump was a ball
about its point.

**What** (`CLOUD_TURN`, `cloudBent`, `cloudLump`). Each size's lattice is turned a sixth of a round about one slanting line from the size before, so that no two
lie alike and none along the planet's axes (after six turns it is back, which the clouds' slopes need); and the space the lumps stand in is bent by two soft
waves, so that a lump is a ragged clump. The two smallest sizes of heaps are a little weaker, the second larger a little stronger: fewer crumbs about each cloud,
as in NASA's picture of clouds over the Amazon (iss013e74843). The flat clouds (the real Earth's, and an own planet's until its clouds have height) have
the same, join their lumps softly as those with height do, and a thick cloud's lump nears the thickest there is and is not cut off flat at it.

**The real Earth changes by this, meant**: below some 3,300 km its clouds have other small shapes, in the same places and as thick. From farther out: the same, dot for dot.

**Seen** at 1,916 x 1,118, before beside now: an own planet straight down from 410, 1,500, 1,700, 3,000 and 9,000 km, as a whole, slanting at three heights of
the sun (heaps, a dense field, a storm's deck), on the screen at rest and on the move; the Earth straight down at six places. An own planet as a whole is
as it was. **Tries**: two (the clouds with height; the flat ones). **Not kept**: the turn without the bend (still balls); the flat ones' lumps joined in a crease (hairlines in
thick sheets, like torn paper). Clouds stay still.

### D1225. Saturn's rings: no stairs, no weave (26 December 2026)

**Why.** Seen from afar as the screen shows them (one dot of the picture at a time), Saturn's rings had stairs along both edges and along the
planet's shadow on them; their bands broke into a weave where they run aslant over the picture's dots, and the thin gap (Encke's) into dashes. Their
shadow on the ball had the same weave. A picture saved had less of it: it is drawn twice as large first.

**What.** The rings of the user's own worlds had a soft rule already (D1200): a dot of the picture takes the mean of the rings over its own width there,
out of their picture's coarser copies. Saturn now has it too, in its own colours; the hard rule is gone (`ringDensity`), so there is one rule for the rings
seen, for their shadow on the world and for all worlds. The planet's shadow on the rings is as soft as one dot is wide *there*, seen aslant
(`ringSlant`), and is reckoned with a straight edge: the rule for two discs loses its digits with a Sun 0.05 degrees wide behind a ball of 40 (it left
stairs of its own; first try).

**Checked.** In the app at 1,916 x 1,118, on the screen at rest and on the move, before beside now: Saturn from 4, 5, 7, 9 and 40 of its radii, by day, low
over the rings and from the night side; enlarged ten times. A planet of one's own with rings, by day and low: the same but for the shadow's edge (and the
stars in the blue edge, D1223). Tests: 211 and 48 pass.

**Known.** Very close to the rings their bands are as fine as their picture (2,048 across), as before.

### D1224. A star's spots look like sunspots (26 December 2026)

**Why.** Close by, a spot was a rounded square with a flat dark hole and a soft brown rim (found in step 6b's film).
**What.** As on the Sun: a ragged dark heart, where the star's field stands straight out and no heat comes up, and round it threads of gas that lean outward and
fray both its edges; a spot is a little redder than the skin round it, as cooler gas is, and has none of the skin's grain. Threads finer than the picture's dots
are left out, so from afar it is an uneven dark patch, as in NASA's pictures of the whole Sun (PIA19876). Where the spots are and how large is as it was.
One rule for a single star and for several.
**Not kept**: threads coarse and strong (a sunflower); loose small dark dots round it (real, but they looked like crumbs).
**Known.** Beside a brighter sun a star's face is burnt out close by and its spots are faint, as before. The real Sun keeps its photograph.

### D1223. No star shines through the day's blue edge (26 December 2026)

**Why.** From low orbit stars and the band stood in the blue of the lit air. The rule of D1204 hides them by day on the ground alone, for the whole picture.
**What.** Along each line of sight: where the air before the sky is as bright as four thousandths of white ground under that star, half a star's light is lost,
and in the blue all of it. They fade softly toward it and stand as before in the black over it, on the night side, and in the airglow. This is on every world
with air, so on the Earth and the real planets too: a mend, meant. At dusk on the ground the stars come out first away from the glow.
**With it**: what lies before the sky (clouds, rings) now takes the sky's light behind it out of the eye's measure too. A cloud over the near sea's glint (D1221) was left
out of it with the glint.
**Checked** before beside now: 60 and 410 km, day, dusk, toward the set star, night, the airglow in both cameras, 3 km over the ground.

### D1222. The real Earth's pictures are brought only where the Earth is shown (26 December 2026)

**Why.** Every globe held them, some 390 MB of the card with the Moon's, an invented planet's too, which never shows them.
**What.** A globe opens with the stars, the Sun and a small Earth (512 dots, 1 MB). The Earth's own pictures come when it is chosen, or with a system of one's own
that has a map of the real Earth among its worlds (before anyone flies there; without the real Moon's), once, and stay. Until they have come the Earth is drawn
by its own program with the small picture, its clouds in it, and grows sharp when they have: it is seen at once, without the grey ball. A still, a film
and the speed test wait for them.
**Measured** (this machine, software drawing). *Memory on the card*: a system of one's own 480 MB, now 133; with its first world shown 511, now 170. *Opening* an
invented planet's globe: its first picture after 4.3 s, now 2.6; the Earth's as before. *Going to the Earth*: on a globe opened at Mars 33 ms before, now 41 ms
to the small Earth, sharp after 4.1 to 4.6 s (the first time only; then 22 ms). The page's own work is held at most 0.11 s at a time meanwhile. A real card
is a guess: about as long as the Earth's globe takes to open there. (A system opened at the real Earth: D1230.)

### D1221. Water, ice and snow each mirror a star in their own way (26 December 2026)

**Why.** Close by, the Sun on the sea was a grey smudge, a twelfth as bright as white ground; in NASA's photographs it is the brightest thing in view. Ice under a
low Sun was as flat as paint.
**What.** *The sea close by* is as rough as one under a fresh breeze (Cox and Munk's measured slopes: 0.16 where it was 0.25), so each sun's picture in it is
smaller and two and a half times as bright; the further off, the rougher, and from 1.2 planet radii exactly as it was. A sun large in the sky has a picture as
much wider. *Ice and snow*, told by their own colour, get a soft sheen toward a star less than some 25 degrees high (over Antarctica measured two to four times as
bright that way: Hudson and others 2006); at a high star nothing. All else stays dull. On invented planets, the Earth and planets that wear it.
**The eye** leaves the star's picture in the near sea out of what it sets itself by, as it does a star's own face (D1024): the water burns out, land and sea stay
as bright as when one looks the other way. Before, the brighter glint darkened all the rest by up to half a stop.
**Beside NASA's photographs** (Cape Cod, iss028e009979; the Chesapeake, iss034e048455; same place, day and height): the bay with its white heart, the bays white
gold in dark land. Under two suns one sea holds a white and a rose picture.
**No control more**: "The Sun on the sea" switches it all; its hint says so.
**Not kept**: molten rock as a mirror (tried on a world wholly molten under two suns: their pictures outshine its glow ten times, the eye closes, and the glowing world
turns brown: the user wants hot worlds to glow, D1008). Wet and bare rock and cooled lava are dull and dark by the planet's own colours: nothing to add.
**Known.** One breeze over all seas: no slicks, no calm bays (in the photographs a calm bay burns out more). The sea's frozen part is not water, so it has the sheen of ice.

### D1220. Mountains throw shadows when the star is low (26 December 2026)

**Why.** "How light reacts and appears needs great improvement" (the user). A slope turned from its star was darker, but no mountain ever threw a shadow:
under a low star the ground was a pale blur, and high peaks went dark with the sea beside them, where NASA's photographs show the last light on them.
**What.** Close to the ground and under a star less than 20 degrees high (gone by 30), every dot asks the planet's own heights whether land stands between it
and the star, for each sun by itself: twelve paces, each longer than the last, the way of the light curved with the ball. The edge is as soft as the star is
wide, and at least half a dot of the heights. High ground takes its light past the planet's edge at its own height, through less air: peaks stay lit when the
sea is dark, and their snow is gold there, not pink. On invented planets, on the Earth and on a planet that wears the Earth.
**How it is drawn.** A program of its own (`SHADES_FS`), at half the picture's size, into spare rows under the stars' picture: no kind of world reads a picture
more. The card gets it after the first picture, so the opening waits for nothing. The heights lie on the card a second time as plain numbers: 22 MB a world.
**Measured.** At noon, from afar and by night nothing of it is reckoned: 11 views of a planet from space and at a high sun are the same to the last dot. The
air's own numbers bear the gold out: light from 3 degrees reaches the sea as 255, 194, 86 and a peak of 4.5 km as 255, 223, 149.
**The Earth** was tried and kept: beside NASA's photograph of dusk on the Himalaya (iss037e026714) its lit peaks reach past the day's edge as they do there.
**Not kept**: the full picture's size (four times the work, the same look); a sharper edge (looks cut out when enlarged; hardly seen at full size); the way over
the ground by its first terms in place of the ball (a tenth slower).
**What it cannot do**: a dot of the heights is 10 km, so single peaks throw nothing. The ground's own blur close by is the maps' matter.

### D1212. The globe says that your map is on its way (26 December 2026)

**Why.** One picture of the Windows check said "Shown as Your map" and showed the photograph. The globe has always been there first and the map drawn for it
right after: here 2 s later for most maps, 12 s for one with its relief (before this step 15 s), and nothing on the globe told so. The map just popped up.
**What.** "Drawing your map…" under the buttons, from when the globe is there until the map lies on it. Not while the date moves, nor when the globe is
opened again (the map is kept). A drawing that fails or is given up takes the line away.
**Checked** in the app: opened first, opened again, another map, the photograph and back, the date moved: the line stands exactly while the map is missing.
**What the wait is**: the drawing of the ground by the graphics card, which here is the processor. That a real card is much faster there is a guess.
**Not kept**: holding the loading page until the map is there: the globe can be turned meanwhile, and a slow map would hide it for long.

### D1211. No bright hairline inside the rings from afar (26 December 2026)

**Why.** Seen in the Windows check's picture of a planet with rings: a fine bright line along their inner edge, apart from them.
**The cause.** The picture of Saturn's rings is clear for its first 108 of 2,048 dots, and the file holds white under them. The smaller copies the card
makes of it (what is seen from afar) mixed that white into the faint ring beside it: 0.076 where 0.001 belongs.
**What.** Before those copies are made, the clear dots take the colour of the ring beside them (`clearStart`, `assets.ts`). No drawing program changed.
**Checked**: two ringed planets of one's own from afar, before beside now: the line is gone, all else as it was. Saturn: 171 to 577 dots of a still differ,
by 3 of 255 at most: not to be seen. One new test.
**The Windows check** failed once at D1209, by its own new part: that left the "Worlds" list shut, the pictures after it were wider, and the Earth filled
92.5 % of one that may be 90 % full. The part opens the list again at its end; no mark was changed.

### D1210. The credits name what a whole system shows (26 December 2026)

**Why.** The picture of the rings and the Earth's clouds have a maker who is to be named (Solar System Scope, CC BY 4.0). The credits under "Pictures and
films" went by the world the camera is at: with rings each world's own (D1200), nobody was named from outside a system, or where a ringed planet
stands in another's sky; nor for the real Earth in a system of one's own (since D1187).
**What.** Named wherever any world of the system wears rings, and where one of its worlds is a map of the real Earth.
**Checked** in the app: a system with ringed planets from outside and at a moon without rings; one with the Earth; one with neither.

### D1209. Rings ticked come into view; standing on a planet with the worlds drawn large; both in the Windows check (26 December 2026)

**Why.** Made for the Windows check, a try to give rings to a planet the camera stands level with: the tick gave a hairline. A user would think
nothing had happened. And with "Enlarged" chosen no planet offered "Stand here": drawn large, it counted as too large to have a ground.
**What.**
- **"Rings" ticked where they cannot be seen** (from their edge, 5° or less over their plane; or less than a quarter of them in the picture, as from
  low over the ground): the camera glides to where they are whole, over the same meridian, about 21° over them on the side their star lights
  (`toSeeRings`, `camera.ts`). Where they are seen it stays, also where they run out of the picture at the sides. Undo and a second window move nothing.
  With "Enlarged" the system is told anew when a world gets rings, and that broke the glide off after half a second: a glide at a world goes on now
  (`setOwnSystem`), as a flight did.
- How far off rings are whole (`ringsFit`) now counts their near edge, the lens and a wide picture; the arrival at a ringed world goes by it too
  (a few percent further off).
- **"Stand here" with "Enlarged"**: whether a world has a ground goes by its own size (`ownR`). Down there the sizes are true, as D1204 meant; on the
  way up they stay so until the camera is back where it was (set back at once, they had ended the way up just over the ground).
- **In History a click on the globe that meets no border offers "Stand here" too** (found by the check, which runs there: the note on how to move
  promised it, and nothing came; a click that closes a border's box only closes it).
- **The Windows check gives a planet of an own system rings** by the panel, in a colour nothing else has, and counts it: at the planet, from outside
  among the others, from its ground; the look must be that planet's alone, "Back up" lead back (`e2e/globe-rings-card.ts`; alone: `GLOBE_ASKED=rings`).
**Checked** in the app: ticked level with the rings, from 1,000 km over the ground, on a planet's own globe; stood on two planets under
"Enlarged" and back up: the same height to four figures; in History a border, empty land beside it, Esc, a border again: each click does its own
(the Borders area's test on the globe: 7 of 7).

### D1208. What the proof of step 8 found, and mended (26 December 2026)

**Why.** The mark: untouched worlds the same dot for dot, a project from before opened, the user's own way walked.
**Found and mended.**
- **Under "True brightness" a hot planet right by its star stood there as a red glow with a black dot in it.** The picture points of light are first
  drawn into holds numbers up to 65,504 (half floats); that planet's point passed it, since D1206 in red before the other colours. (Before, in all
  colours at once, which looked like a white glow of the star's.) The middle of no point passes 60,000 now (`heldPoint`, `bodies-frame.ts`), whatever
  the camera, the lens and the place in the picture; every other point is as it was, number for number.
- **"Rings…" came so near that the rings, once ticked, ran out of the picture.** At a planet without a map, which can wear nothing else, the camera
  comes as far as rings need. A world with a map is come to as before: there one wants to see its ground too.
**Checked.** An old project with a look set in its browser before this step (green sea, orange land, more haze), opened with the app now: a lone planet from
two places, two worlds of an own system and the Earth: the same dot for dot; then rings given to one of its planets: the others the same dot for dot.
16 stills of untouched worlds of own systems (one and two suns, moons, an Earth) against the app before: the same dot for dot, but three dots by 1
of 255 in one; the Earth and the real planets, 18 stills: the same dot for dot. A project made now, opened with the app before: no fault, the looks not read, and still there after that app changed these maps.
From an empty project to rings again: 10 clicks, 2 of them from the finished planet.

### D1207. The look's panel shows only what the look shown can show; a look kept by name is the planet's alone (26 December 2026)

**Why.** The panel (D1203) was looked at for every kind of world, and every setting tried by itself under every "Shown as": a control that
changes no dot is a question the user must ask.
**What.**
- **Under "Your map" and Atlas** the colours of sea and land, clouds, city lights, night glow and the sea's shine change nothing, and are
  not offered; one line says that they show in Photo. In Glass, which shows the map's lines alone, none of a planet's look shows, and one
  line stands in its place. Nothing that is set is touched by it.
- **"Looks kept"** keeps the planet's own look alone. It kept the light and the camera too, so that putting one planet's look on another
  moved the camera's settings. A look kept before this step does as it did.
- **A planet whose air is switched off** has no thin lit rim from afar either. **An Earth in a system of one's own** takes the colours of
  its look also seen from its moon: its small picture has its clouds on it, which are told apart by their grey and stay white.
- A star's camera path is called "Round the star".
**Checked.** Every setting of the look tried one by one under Photo, Your map, Atlas, Tint and Glass, two pictures compared dot by dot; the
panel at full length for the Earth, Saturn, Mars, Mercury, own planets with and without a map. Standing on Mercury (black sky, the Sun with its
rays). Plan mode: a click there writes a note, and "Stand here" is not offered. Two new tests. No drawing program changed.
**Known.** The clouds on the Earth's small picture are found by a rule, not known: under a strong colour the pale deserts come out a shade too pale
from afar (looked at: the whole picture under three looks).

### D1206. "Make the film" tried at every kind of place, and what was wrong there (26 December 2026)

**Why.** The brief's point 6. Tried by short films, their frames looked at: a ringed planet of one's own (still, round it, the
low orbit, from the ground), a giant without a map, a star, the whole system, a star map and a galaxy further out, the two
ways out; the real Mars, Saturn and the solar system from far; the Earth. **The films themselves were sound everywhere.**
**What was wrong, and is mended.**
- **The right half of the button "Pictures and films" took no click** with the map alone in its window: the window's own row
  of tabs lies over it, unseen. The globe's buttons stand over that row now; the row still comes at the map's edge.
- **What is offered**: from the ground only the still camera (round the world at the height of one's eyes makes no sense; the
  Camera menu leaves that path out there too); at a star map or a galaxy "Round (its name)", not "Round the system", no "Out
  to" the map one is already at, and no clock, which moves nothing there.
- **A planet right by its star glowed like a second sun** when seen from the star: its point of light had no upper bound, as
  the ball that takes over from it has. It is held to that now, in systems of one's own, where it is brighter than any planet
  of a night's sky (magnitude -8); every other point is as it was, number for number.
- **From the ground of Mars** the day's sky was full of stars, and had a fine check pattern (neighbouring dots 11 of 255 apart).
  The stars go out under thin, dusty air too; a ray from the ground takes all its steps through the air (5 apart: not seen
  any more at full size). The fingerprints of the frames from low in the air are renewed: of 376 frames compared one by one
  nothing differs but how strongly the stars are drawn by day.
**Checked.** Two new tests. No drawing program changed. Not tried: a long film at full size on a real card.

### D1205. "Your map" on the globe is the map as you work on it, and disasters can be read from afar (26 December 2026)

**Why.** Disasters' four wishes for step 8 (their D13010). The one that matters: "Your map" was darker than the flat map.
**The cause.** The globe's picture of the map is drawn as a shot's is, and a shot shows the relief only where the map keeps
it for its presentation and exports. A map worked on in the Terrain view came out plain and dull on the globe: its land at
0.82 of the flat map's light and its sea at 0.76 (387 places over Europe). Nothing was wrong with the lamp.
**What.**
- **The relief of the Terrain view is on the globe** (`asWorkedOn` in `globe-map.ts`: the project read with it, nothing
  written). Now 0.996 and 1.013 of the flat map's light, 4.6 to 5.7 of 255 apart. A map whose shots show the relief keeps
  it in the plain view too, as before; one worked on plain is as it was.
- **Disasters' signs and words from afar**: on the picture of the whole world twice as large (`signsLarger`), so that with
  the whole globe in view they are as large as on the flat map (they were 0.45 of it, specks); nearer than some 14,000 km
  the closer picture is asked for earlier where there are any (from 0.75 of the whole one's sharpness, not 1.3).
- **The Atlas look shows disasters and conditions**; Tint washes them over the photograph as it does all of the map.
**Their four, judged.** (1) Signs over the globe as the names are: done halfway, as said: they lie on the ground, slanted
near the rim; upright ones need a way in their drawing to leave the signs out of the map's picture (`disaster-draw.ts`,
theirs: a wish back to them). (2) Darker: found and mended. (3) Atlas and Tint: done; Photo shows no map by its nature,
Night lines and Glass draw borders alone. (4) A thousand strikes playing: here 23 pictures in 14 seconds, each held 100 ms,
of which 75 the drawing card's (software here) and 40 ours at most: nothing to mend on our side; not measured on a card.
**Shared file**: `map-renderer.ts`, one setting and its use in the call of the disasters' drawing.
**Checked.** "Your map", Atlas and Tint of the Earth and of an own planet, without disasters and worked on plain: the same
dot for dot as before this step. With the relief on, the closer picture takes the drawing card's time (5 seconds in software
here, our own code 0.1); as it did for maps whose shots had it. One new test.

### D1204. Standing on a world, and only the views that fit it (26 December 2026)

**Why.** The brief's point 4: "a click on a place, then 'Stand here'": the sky from there with its suns, moons and rings overhead. The camera
could be scrolled down to the ground, but looked at it, not out, and the hand turned the globe.
**What.** A click on the ground (or a right click; in History, where a click is for the borders, the right one) marks the place with **Stand
here**; or "Go to › Stand on the ground…" and a click. The camera comes down and looks to what there is to see: the rings' arc toward the
equator (near it, along them), else the widest world in the sky, else the sun (`src/globe3d/stand.ts`). There a drag turns the sky, the
horizon level, and the wheel is the lens (84° at first, 100° to 2.5°); a notch past the widest, R or **Back up** goes back to the view
before. The clock's row stands open and says where the sun is ("Asta 16° up in the east"). While standing: true sizes, the star's own light
(from Map, Atlas or Glass) and no orbit lines; nothing of that is kept, and what was set is shown again on leaving. It works on the
Earth, Mercury, Mars, planets and moons with a map, and bodies without one up to 20,000 km radius; not on stars, Venus and giants. Scrolled
down by hand, the camera is as it was.
**By day the air hides the stars** for a camera low in it (`starsByDay`): before, stars and Milky Way stood in a blue sky, also in the
partial phase of an eclipse. From space (the Earth: 65 km up), by night, without air, in totality and with the camera "Everything visible": as before (376 kept views
compared number by number: nothing but these stars differs; the fingerprints of the 50 seen from the ground by day renewed).
**The menus.** Under the lamp (Map, Atlas, Glass) "Night side", "Earth and Moon" and "Sunrise" are not offered (there is none: looked at); nor
"Sunrise" where a planet's air is off. Bodies without a map keep "The whole of …"; from their ground the others can be turned to.
**Checked** in the app at 1,916 × 1,118: Tirra (rings by day, dusk and in the planet's shadow at night), Pim without a map, Cinder with its
giant sun, the Earth; click, right click, menu, Esc, drag (the sky stays under the pointer), wheel, W, R, "Back up"; "Your map" and what is
kept on the computer the same afterwards; a total eclipse of the Sun and one of the Moon from the ground as before. Tests: 7.

### D1203. The look's panel in order: your planet, light and sky, camera, names (26 December 2026)

**Why.** The user asked how to add rings: they were the fifth thing down, their heading at the panel's far right, away from its tick (a fault of ours:
so stood "Clouds" and "The air"). And with the panel open "Shown as" went away, which the panel's own words send one to.
**What.** Four groups that fold, as in Properties (what is folded is remembered): the world shown, by its name (**Rings first**, Ground, Clouds, Air);
Light and sky; Camera; Names. Its tick stands on each part's heading, and what is in it shows while it is on. Folded: the camera's glare, glow and grain,
the faint stars, and "Keep this look for other planets" (open where looks are kept). A line says that the look is kept with its map and that Undo takes a
change back. The one button "Reset the look" is two: a planet's look is the user's work now and does not go with the camera's settings.
"Shown as" stays over the globe, and the bar there is as wide as what is chosen, so it keeps to one line beside the open panel. The panel's × lay
under the window's own tabs on a lone map and could not be clicked: it lies over them now.
**No ready looks for the camera were made**: its three ways (As the eye, True brightness, Everything visible) are that already. No setting is gone, and
every handle of the tests is kept. A planet's panel without rings is about 1,000 dots high, it was 1,272 (some 900 show at once at the user's
size): under the fold now are only the names.

### D1202. Rings found where a planet is made (26 December 2026)

**Why.** The way was View, Globe, "Globe look…", scroll, tick: nothing where the planet is made says that it can have rings.
**What.** One button, "Rings…" at a planet or moon without a map and "Rings, colours, air…" at one with a map: under the facts of the body chosen in a
solar system of the user's own, and with a made planet's own map in Properties. It opens the globe at that world with its look beside it, the rings first.
"Find…" knows it too ("add rings"). With the whole system in view, or at a star, the look's panel says that every world has its own and flies to the one
chosen there; "Light here" is left out there (it gave the light at the star's own skin, 46,200 times the Earth's: a fault).
**Counted, from an empty project**: 8 clicks to a star with a planet, then 2 to its rings ("Rings…", the tick). Walked in the app before this step: that
planet could have none at all, as it had no map; one with a map took 4 (View, Globe, "Globe look…", the tick, fifth thing down), and every planet got them.
**Shared files**: one line and its import in `OwnSystem.tsx` (area 5) and `Properties.tsx`, one command and two imports in `commands.ts`.
**Not kept**: a tick for rings in the system's own form: its flat drawing shows no rings of the user's own yet (a wish, on that area's page).

### D1201. Own rings look the same from near and far, and are lit in every season (26 December 2026)

**Why.** The first rings given to a planet were nearly black: an own planet's spring is on 1 January of each year or near it, its star then stands in the
plane of the rings and lights neither side. True of Saturn too, but a user who ticks "Rings" sees nothing.
**What.** The rings of the user's own worlds are lit as by a star at least 10° over their plane, and near it alike on both sides (`ringSun`). The real
planets keep the true rule. Near and far rings are drawn by one rule now (`ringsOver`: soft edges as wide as a dot of the picture, before a hard edge that
went in steps close to), and so is their shadow on the ground (`ringShade`), soft by the star's own width: with the star in their plane it was a row of dots.
A flight to a world with rings comes to their lit side, some 21° over them, far enough to have all of them in view.
**Checked**: 30 of the 50 programs are letter for letter as before; the other 20 are the ten kinds that draw the user's own worlds, twice each.

### D1200. Each planet has its own look, kept in the project with its map (26 December 2026)

**Why.** "How do i actually add rings to my planet?": where one did, every planet got them, as the look was one setting of the globe, on this computer.
**What.** What is a world's own (rings, colours of sea, land and sky, air, haze, clouds, relief, heat glow, city lights) is kept with its map
(`globe.look` in the map's settings, only what differs from the plain look), so Undo takes it back, a copy of the map wears it too, and another computer
shows it. What is the eye's (camera, exposure, glare, stars, clock, names, sizes) stays the globe's, on this computer. A world without a map keeps its look
in its system's map, and its map takes it on when it is made. In an own system every world wears its own, from afar and in flight as well, rings and all
(`ballRings`: rings round a ball, cut by it, with both shadows). A slider dragged is seen at once and is one step of Undo when let go.
**What was set before**: a map made before this wears on the one look this computer had, frozen, until it is changed there; from then on that planet's whole
look is its own. New maps start plain. Nothing changes by itself. One difference: rings set before now show on all those planets from afar too, not only
on the one looked at. **The project's format number stays 18**: an older app opens the project and leaves the looks unread.
**Checked**: 14 stills of an old project against the app before (own planets, a moon, two suns, the Earth, the Moon): the same dot for dot. Kept through
closing and opening, Undo, Redo, a copy, a second window. Dragging a slider holds the page 16 ms at most. 13 new tests.

### D1192. Without a graphics card a flight no longer stands still; a place kept on the way out opens as it was (26 December 2026)

**Why.** The check `globe` on Windows, where a processor draws, failed three times: on the way out, or on a flight between two worlds, the picture
stood still for 0.9 to 1.5 s (its limit: half a second and three usual waits).
**The cause**, by the browser's trace and by asking the card when it was done with each picture: the pictures were handed over faster than they
could be drawn. Up to nine lay waiting (1.9 s), and the browser, which draws the page with the same processor, waits for all of them whenever it
shows letters or the page anew. And a picture that took over a quarter of a second was taken for a pause: the globe stayed as fine as at rest.
**What.** Where a processor draws (`renderer.software`): no third picture while it still has two (`mark`, `behind`; asked where the globe calls for
its next picture by itself; a change of its box is drawn at once as before). A picture that takes long is counted, and the fineness goes down at once
by as much as it is too slow (`src/globe3d/pace.ts`). **On a graphics card nothing changes**: the same rule in the same steps (a test holds it).
First tried and kept: each map further out is drawn once where nobody sees it, in a quiet moment before its sky is made (`tryOutward`; 0.08 s for a
star map with countries, 0.10 for a galaxy): a galaxy's picture got its drawing context in the middle of the flight (0.6 s). Alone it was not enough.

| The longest wait for a picture | to the star map | on to the galaxy | home | between two worlds |
|---|---|---|---|---|
| Windows, before (the worst of three runs; the way: 19 s, 8.6, 18; 11.5) | 1.53 s | 0.54 | 0.86 | 1.39 |
| Windows, now (12.5 s, 6.7, 14.3; 8.6) | 0.50 s | 0.33 | 0.32 | 0.53 |
| Here, before (the way: 24 s, 8.5, 16) | 1.01 s | 0.28 | 0.46 | |
| Here, now (12 s, 7.6, 15.6) | 0.37 s | 0.24 | 0.32 | |

The globe turned by hand at a world here: a picture every 0.14 s, it was 0.44. **Not kept**: pushing each picture on to the processor at once; the
page's own drawing, by the same processor, then took twice as long (a galaxy 0.09 s for 0.045).
**Also mended.** A view kept while the camera flew to a map further out (the window closed then, or a view saved) opened in black nowhere,
"75,370,952 light-years" off: its goal's name with the system's numbers. It opens as it was now, and a view kept too far out opens on all of what
the camera is at. On the first visits, in a narrower window, the distance lay over the line of help; they stand apart now.
**To look into such a thing again**: each flight's log in the check says how long the card had with each picture round the longest wait.
`[globe: traced]` in the last commit's message has the whole check trace its flights; `[globe: outward]` runs the way out alone, traced, in four
minutes (it then always ends as failed, for a part is no check).

### D1191. Step 7 proved: the sheet, the film, the rest as it was, speed, memory, Windows (26 December 2026)

**Seen** (`overhaul/step7/`, made in the app at 1,916 × 1,118): `way-out-and-skies.jpg` (six stills from the ground of a planet to its galaxy; the
sky from the galaxy's middle, arm and edge beside today's; the star map's neighbours; the real Earth in an own system), `out-and-home.mp4` (17 s,
as a card that keeps up shows it: no jump from picture to picture), `stars-round-the-sun.jpg` (before, now).

| As before | against the build of 25 December (850f9e41) |
|---|---|
| The real Earth, Mars, Jupiter, Saturn (10 views) | the same dot for dot |
| A planet without links (3), a system linked no further (8) | the same dot for dot |
| The Earth's own way out (8) | 6 the same; the two between the stars have the new list (D1188): 0.3 and 3 % of the dots |
| The 54 programs there were | the same letter for letter; four new ones, for the real Earth in an own system |

| Speed (here a processor draws; window 1,258 × 936) | |
|---|---|
| The way out, the first time | 8.8 s to the star map, 6.0 s on to the galaxy, 11.9 s home: a picture every 0.14 s, the longest wait 0.21 s |
| One picture at full fineness | whole system 302 ms, star map 256, galaxy 124; the Earth's globe 268: never dearer than the dearer of two views |
| The globe's own work over 50 ms on the way | none. The maps' own drawing holds longer now and then (countries 111 ms, a galaxy's picture 184), there as in their own views and on the Earth's globe before; it is other areas' code and was only read |
| A sky made | 15 to 27 s with three workers; nothing of it over 50 ms on the page; the globe turned meanwhile is as fast as without |
| Memory | on the card 547 MB with a world and a place's sky (60 of them the sky), the same after six places; while one is made some 150 MB a worker, given back after |

**Mended on the way**: while the globe was moved all workers went on with half the pieces each; now half of the workers do, so that processors are free
for the picture. Six workers at most (it was eight).
**The first way out on Windows** stood still for up to 1.5 s, and the check failed by it: D1192.
**Windows**: the check `globe` passes (13 minutes; four processors, no card). In it a sky is made in 29.7 s: 606,368 stars, 101 neighbours, 62 MB on the
card. Its 48 pictures looked at; none has changed by the last mend (one level of 255 at most, but for the hour in the window's picture).
**Tests**: all 2,782 pass; type check, build.
**Not good enough yet.** While a star map with countries or a galaxy comes over, its own drawing holds the page for 0.1 to 0.2 s now and then (above).
The neighbours have no names in the sky. What is painted by hand on a galaxy's picture, its halo and its clusters are not in its sky.
**For later**: the sky takes the arms as today's look draws them (`paintedArms`). When the galaxies' new look (D3008) is switched on for the user's own
galaxies too, compare a place's sky with the map again.
**Found, older**: near the ground the stars and the band show through the blue of the day's edge (today's own sky too).
The real Earth's pictures (350 MB) are on the card on every globe (D1168).
**A guess**: a real card's speed; that a computer of eight processors needs 10 to 15 s for a sky.

### D1190. The old stars of the user's own galaxies are golden; a view kept far out bears its map's name (26 December 2026)

**Why.** Seen while the sheet was made. From a place near a galaxy's middle the whole sky was mauve. The maker gives the middle's old stars the
colour D1051 fitted to the Milky Way's, seen from here through its dust; without dust between it is rose, and the galaxy's own map has a golden middle.
**What.** In the sky of a place these stars have the colour giants and dwarfs together have (4,000 and 5,800 K, 62 to 38). In the real Milky Way the
fitted colour stays as far out as the Sun and passes to the golden one towards the middle. The app's own sky is not touched. Skies kept before are
made again (`LAWS`, 2). **Seen**: `overhaul/step7/way-out-and-skies.jpg`.
**Also.** A view saved while the globe shows a star map or a galaxy is offered that map's name; it was the system's. Saved at both and opened again
from home: the same place and the same picture.

### D1189. The first way out does not stand still where the star map has come; the check `globe` looks at step 7 (26 December 2026)

**Why.** Found while the check's new part was tried: on the first way out the picture stood for 0.7 to 1.5 seconds here, just as the star map had
come. There the globe has nothing left to draw but the sky, and changed to another program for it, which the card had prepared but never used.
**What.** The program that drew the system goes on drawing, with no body in it (`left`, `NO_BODIES`). The picture is the same dot for dot (at 120
and at 200,000 light-years). The longest wait on the way out fell from 748 to 127 ms in the check's window.
**The check `globe`** (`e2e/globe-outward-card.ts`) has a new last part, in the app as a user has it: the real Earth in an own system, by day and by
night; the sky of its place, made while it is looked at, with a least and a most on its stars (300,000 to 720,000), its neighbours, its memory
and how light it is; out to the star map, on to the galaxy and home, with nothing new asked of the card and no wait on the way.

### D1188. The stars round the Sun, far out, from a list free of terms (26 December 2026)

**Why** (the step's fourth point; D1043). The last thing the globe drew under a share-alike licence was the list of nearby stars it shows when it is
left far behind (the HYG database, CC BY-SA 4.0).
**What.** A list of the globe's own: 1,119 stars in 995 systems within 50 light-years (`data/stars/near-free-50ly.json`, 72 KB, the same form),
made from Wikidata, whose data is in the public domain (CC0), as our own sky's bright stars already are. The globe of the Earth and of the real
planets reads it. `scripts/fetch-near-stars.mjs` makes it again: no planets, no brown dwarfs, none twice; pairs as far off as their brighter star.
**Measured.** Thirteen known stars, from Proxima to Capella: right within 2 % in distance, 0.4° on the sky and 0.15 of a magnitude (a test). The
light of stars Wikidata has only in two other bands is reckoned by a curve through 758 that have all three: off by 0.045 in the middle.
**Seen** (`overhaul/step7/`): from 14 and from 75 light-years off, before and now, the same stars at the same places.
**Better**: names in plain words ("Epsilon Eridani", "Alpha Centauri", not "Ran", "Rigil Kentaurus", "κ¹ Cet"); 137 stars more, mostly faint red ones.
**Lost**: two or three bright stars without a measured distance in Wikidata (Alpha Comae Berenices); some stars stand a little elsewhere, by
its newer distances (Alula Australis at 29 light-years, not 34).
**Still under HYG's licence, and not the globe's**: the user's star maps of the nearby stars (`nearby-50ly.json`) and the flat star maps' two lists
(`hyg-50ly.json`, `hyg-100ly.json`). The licence allows selling, with the name said (the Credits do) and those lists passed on under the same
terms. The new list has the first one's form and could take its place in new maps; kept maps' links and countries hold its star numbers.
**A guess**: that a list of facts taken from Wikidata is as free as Wikidata says; who sells should have a lawyer say so once, for this and the sky.

### D1187. A map of the real Earth is the real Earth in a solar system of the user's own (26 December 2026)

**Why** (the step's third point). An Earth map linked to a planet of an own system was a plain blue ball on that system's globe.
**What.** It is the Earth there: its ground, sea, relief, clouds and their shadows from the pictures the globe has had all along, its air, and its
cities' lights on the night side; as large as its map says, turning in a day, leaning 23°, lit by that system's star or stars (its cities go out
where any of them is up; a far one no brighter than some full moons leaves them on). From its moon and its neighbours it is the Earth too: a small
picture of it, clouds and all, comes with the app (`earth-face.webp`, 57 KB). Of several maps linked to one planet an invented planet's is worn
first, as before, then the Earth's.
**The Earth map's own globe stays as it was**: the real Sun, Moon, stars and way out. Its "Go to" has one entry more when it is linked so:
"〈system〉, your solar system", which opens that system's globe at the Earth.
**Seen**: at the same place under the same light the two globes show the same Earth, from 15,000 km and from 160 km; its night side with the
cities; a crescent over its moon; and under two suns.
**Tests**: `test/globe3d-system.test.ts`, `test/globe3d-shaders.test.ts`. Four programs more (12 to 14 pictures), made only when such a world is seen;
all 54 there were are the same letter for letter.
**Not in it.** The real planets (Mars and on): the app has no maps of them, only their sizes for blank maps. "The Earth through time" cannot be shown
on a globe at all yet, and stays a plain ball. What is drawn on the Earth's map (countries, names) is on its own globe alone, as with every world
that is not the one open; the photographs of a day too.

### D1186. The sky of the place where a planet stands, made in half a minute (26 December 2026)

**Why** (the step's second point; PLAN, 26). A planet in the user's own galaxy wore the Milky Way as seen from the Sun. Our sky's maker (D1040)
could make any other, but takes ten minutes on four processors.
**What.** A solar system linked into a **galaxy** (itself, or through its star map) has that place's sky on all its worlds: the galaxy's band
as seen from there, out of the galaxy's own arms, bar, rings, patches, body and dust as its map draws them, and its stars. Linked into a **3D star
map**: the map's own stars about it stand where they truly stand from there, as bright as their distance says, in their types' colours. At a star
of the real nearby stars: the real band and the real bright stars, the near ones moved (from Tau Ceti the Sun is a star of magnitude 2.65).
**Without a link: today's sky, the same files.** Until a new sky is there, today's; then softly over (1.2 s). No setting, no button.
**How** (for whoever goes on). `sky-place.ts` keeps the maker's galaxy, clouds and laws and asks them far less often: the light in 30 shells outward
at every fourth dot and drawn between, the clouds at every dot, blocks without dust at every second. Pieces of 128 dots go to as many workers as
the computer has processors less one (six at most; half of them while the globe is moved). It is kept on the computer (12 skies, 4 to 9 MB each;
the one not looked at longest goes). `globe-place-sky.ts` says which sky the links ask for; `sky-near.ts` the neighbours; `sky-field.ts` draws it.
**Two looks mended** (a place's sky only): clouds strewn one by one made a lane of equal blots, so they are now carried together into greater ones
with gaps between, as the gas is within each (D1049); and the gas in a galaxy's very middle, seen from near it a field of specks, is made of clouds.

| Measured here (four slow processors, the picture drawn in software) | |
|---|---|
| A new sky in the app, 4,096 dots round, three workers | 21 s (a galaxy's edge) to 31 s (near its middle) |
| A kept one | at the globe's opening, with the ground |
| Pieces of its own work over 50 ms on the page | none |
| On the card | 62 MB, only while a place's sky is worn |
| Its light against the slow maker's, same place | 2 % more; half the dots within 4 %; 12 % fewer faint stars |

**Tests**: `test/globe-sky-place.test.ts` (8), `test/globe-near-sky.test.ts` (5): against the slow maker; the same whoever makes which part; seven kinds
of galaxies; the arms where the map has them; the neighbours' places and light; which sky the links ask for.
**Found by the proof**: a bracket missing in the clouds' code took the streams (D1049) out of the app's own sky's maker. No file made with it was ever
used; it makes the same sky to the last bit again, and a test now holds its clouds to known numbers.
**Not in it**: what is painted by hand on a galaxy's picture, its halo and clusters, how thick it is set; the neighbours have no names in the sky.
**A guess**: 10 to 15 s on a computer of eight processors.

### D1185. Zooming out goes on along the user's own links: star map, galaxy, and home again (25 December 2026)

**Why** (the user: "the globe working with linked solar systems and all like that"; `overhaul/PLAN.md`, 21). Round a solar system of one's own
the globe ended at twice its size, whatever map the user had linked it to.
**What.** A solar system map linked to a star of a **3D star map** (invented, or the real nearby stars), or to a star system of a **galaxy**,
has these maps round it, at their true distance and size: planet, moons, system, star map with its countries, lanes and names, galaxy. Each is
drawn by its own map's code, read only, seen by the globe's camera, and laid over the next at its share (`globe-space.ts` as D448's; the
shares: `outward.ts`). The wheel goes through them and back home; a click on a name in "Worlds", in "Go to" or Camera flies (4 to 9 s, at most
one long journey, the home system in the picture all the way); the film's path "Out to 〈galaxy〉" is that flight. Far out a ring with
the system's name says where home is, and a press on it goes there. It ends where the links end; without a link nothing changed.
**Not gone out to, a plain button instead** ("Open 〈map〉", at the right place): a **flat star map with borders** (its stars have no place in
space: the globe would have to invent their depth), and a link to "a place of its own" (tied to no star, so there is no place to be at).
**How** (for whoever goes on): the camera's place has numbers under -1 for the maps (`levelId`), so flights, views and lists treat them as places;
a way out is told from the system's middle, not from the galaxy's: at 10^17 km its last digits are planets wide (the first try showed only stars
for a second and a half), and the galaxy's axes on the system's are made square to the last digit.
**Tests**: `test/globe-outward.test.ts` (7): no jump of any share over the whole way, flights from planet, moon, giant, star and system to both
maps, home again, the wheel there and back, a system linked no further the same as before to the last number, the links as the user makes them.
Seen in the app: a chain of four maps, a system at Tau Ceti on the real nearby stars in the real Milky Way, a flat star map, a place of its own.

### D1175. Step 6b proved: the sheets, two films, Windows, the rest as it was; the switch taken out (25 December 2026)

**Seen**: `overhaul/step6/app/`: `sheet.jpg` and `more.jpg` (made in the app, 1,916 × 1,118), `flight-true.mp4` and `flight-enlarged.mp4`
(rounds through one system, as a card that keeps up shows them; how to make them again: `kit/system/README.md`). In the app itself, live:
two quick planets, a moon to its giant, outside and back, simulated planets, a hot world, a system of two suns, a second click on the way
(no jolt), planets never opened before.

| | |
|---|---|
| From the click to the arrival | 3.9 to 6 s by the globe's clock |
| Pieces of the app's own work over 50 ms on the way | none in seven flights, also over the arrival (the longest, 38 ms, at a click) |
| Jumps in ten films, frame by frame | none |
| On the card | three worlds at most (D1171) |
| Tests | 2,722, all pass |

**Windows**: the check `globe` passes (run 51840065443, on this state; pictures looked at). Its live flight: 62 pictures in 8.9 s on a card
that is the processor, the longest wait for one 0.38 s, nothing new asked of the card on the way.
**As before**: the Earth and the real planets (20 views), a planet of one's own without a system, by day, at its edge and by night (a quick one and
a simulated hot one): the same dot for dot as on the build before the step (Neptune's within 3 of 255, as that build differs from itself).
Programs: letter for letter, but the 16 kinds with bodies round an own planet, which now read the others' faces; none reads more than 16
pictures. **A planet that stands in a system** (seven views with its moon and its giant): the same but for two things, both meant. Its sky
is now the system's, one for all its worlds, so that nothing jumps at a change of world: its stars stand elsewhere than before. And a
world with a map lights its neighbours in its map's colour, no longer in the colour picked for it.
**The switch** that kept it off meanwhile is gone: every solar system map of one's own has its Globe.

**Not good enough yet.** At true sizes one flight in ten between far worlds has half a second to a second with only named points, orbit
lines and stars. More than three mapped worlds in view: the others wear their maps without clouds. A real Earth's map linked to a
planet is a plain ball. **A guess**: the speed on a real card.

### D1174. What a flight goes by is seen, not a flash; nothing jumps at the arrival (25 December 2026)

**Why.** Looked at frame by frame (`kit/system/app/jumps.py`, a finder of jumps in a film): (1) in every second flight between planets the
star with all its orbits, the best of the flight, crossed the picture in a tenth of a second: the way hurries where nothing is larger than
a few dots (D1169). (2) With the worlds enlarged the star's glare shrank by half in one frame at the arrival outside. (3) A star that left the picture
took its glow, a third of the picture wide, with it in four frames, like a lamp put out. (4) After an arrival the picture could go sharp, soft for
a second, and sharp again.
(5) A flight to a simulated hot world still held the page once, for 78 ms: its heat, reckoned in one go.
**What.** (1) `paced` (`system-view.ts`): a star or a world that is neither end crosses at 1.5 of the picture's widths a second at most; the pace
slows and quickens as a car's before a bend, and the flight takes so much longer, 6 s at most. (2) The glare goes over from the one end's share to
the other's (`starlight`, `system-flight.ts`). (3) On a flight a star's glare goes out over 0.6 of the picture's width past the
edge, elsewhere over a tenth as before (`glareWide`). (4) The eye's last small step at rest is drawn in sharp pictures (`eyeTick`, `view.ts`);
this one holds for every globe, the picture it comes to is the same. (5) The heat is reckoned a little at a time, as the weather is (D1171):
the same numbers (`heatSteps`, `globe-heat.ts`; a test holds them to the Studio's own); nothing over 25 ms is left of it.

| Between two worlds, true sizes (middle / one in ten / worst) | before | now |
|---|---|---|
| fastest crossing, widths a second | 1.9 / 9.8 / 11.7 | 1.4 / 1.7 / 2.0 |
| seconds in all | 5.5 / 6.0 / 6.0 | 5.9 / 6.0 / 6.0 |
| nothing but sky, seconds | 0.3 / 0.5 / 1.0 | 0.4 / 0.6 / 1.0 |

The other kinds and the enlarged worlds cross at 1.5 too. Planning at the click: 1.5 ms more. Tests hold (1) to (3).
**Tried and not kept**: 1.2 and 2 widths a second, a softer and a harder brake, less hurry in all (more points alone, 0.2 s).

### D1173. No flight shows only sky for most of a second, enlarged and on the way out either (25 December 2026)

**Why.** Filmed with the worlds enlarged, a flight had 0.9 s of nothing but sky. D1169's numbers were for true sizes, and took the way out to
the whole system for seen all the time.
**What** (`system-view.ts`): two worlds are joined by the climbing way (D1169) from 25 radii apart on, 12 where they are enlarged (300
before); a way on which the look has far to turn between them costs four times as much in the choice; the lens opens for every such
turn; on the way out the look stays with the world left until the last two fifths, when both are in one picture.

| Seconds of nothing but sky (middle / one in ten / worst; 254 flights) | before | now |
|---|---|---|
| world to world, true sizes | 0.4 / 0.8 / 1.2 | 0.3 / 0.5 / 1.0 |
| moon and planet | 0 / 0.4 / 0.5 | 0 / 0 / 0.2 |
| to and from a star | 0.3 / 1.0 / 1.1 | 0.2 / 0.4 / 0.6 |
| out to the whole system | 0.5 / 1.0 / 1.2 | 0 / 0.4 / 0.5 |
| world to world, enlarged | 0.2 / 0.5 / 0.9 | 0 / 0.1 / 0.4 |

They take as long as before (4 to 6 s) and turn no faster. A test holds it (`globe3d-system.test.ts`; the planner before fails it).

### D1172. The whole system, better seen: enlarged worlds, sixteen balls, a clock of days (25 December 2026)

**Why.** Looked at live from outside: of ten enlarged worlds two whose orbits lie close were dots, the ninth and tenth points of light,
the near ones black discs; and at the clock's fastest, an hour a second, nothing moved.
**What** (`globe-system.ts`, `bodies-frame.ts`, `shaders.ts`, `view.ts`, `Globe.tsx`).
- **Enlarged**: where two worlds would meet, their orbits are drawn further apart (before, both worlds were made small); all worlds a third
  larger; the star keeps room for its glow; a faint, wide light from the camera's side on the dark sides (8 % of their day's), gone
  as a world fills the picture. Only worlds whose orbits cross are still made small.
- **Sixteen balls** in a system of the user's own (eight before, and still elsewhere): the programs have not one instruction more
  (Microsoft's compiler: 5,354, 6,119, 7,525 as before, in the same time). Beyond sixteen the smallest are points of light.
- **The clock** where the whole system is seen: also a day and ten days a second (Space and "Run the clock": ten days, the Earth's year
  in 36 seconds); on the way in to a world it slows to an hour a second. No clouds are made meanwhile. Films have the same clock,
  and offer a low orbit only where there is ground.
- **Another system's map opened** is seen from where it opens, not from where the camera stood in the one before; a view kept at another
  world is offered that world's name.

**Tried and not kept**: the fill light at 5 % (worlds of ocean stay black) and 11 % (a giant loses its round shape).

### D1171. A planet's weather in small steps, and nothing waits for the card (25 December 2026)

**Why.** Live in the app, a flight to a planet not opened before held the page 1.9 s after the arrival (what the clouds' picture is measured
by, read back from the card at once) and three times 50 to 117 ms (the weather's own steps).
**What** (`weather.ts`, `weather-gl.ts`, `view.ts`): the weather's reckoning gives way far more often (the longest step some 10 to 29 ms,
before 80 to 180), its numbers the same to the last bit; the card's numbers come back in their own time, asked for once a frame. A still
waits for them as before.

**Measured live** (software browser; `app/held.mjs`, `app/memory.mjs`): flights to Tirra, Kesh, Nive, Oro, Cinder and outside: no piece of
the app's own work over 50 ms; the longest 23 ms, at the click, where the flight is planned. **Memory**: 499 MB with one world, 527 with two,
554 with three, and 554 still at the tenth and outside: the worlds' own pictures 80 MB, three worlds' at most.
**Found, older than this step**: the real Earth's pictures (some 350 of those MB) are on the card also on the globe of an own planet,
which never shows them.

### D1170. A solar system map gets a Globe; the list of its worlds; faces kept on this computer (25 December 2026)

**What** (`globe-system-state.ts`, `GlobeWorlds.tsx`, `globe-state.ts`; built behind a switch, taken out when the whole was proved, D1175).
- **"Globe" in the View menu of a system's map.** It opens at the world looked at there last, else its first planet with a map, else its
  first planet, else its star; an empty system says so, with the way to where worlds are added. A planet's or moon's own map
  keeps its globe, with the same list; the map open stays the map open (D438), a world with a map has "Open its map".
- **The list** beside the globe: the whole system, stars, planets with their moons, which have a map. A click on a name, in the list or in
  the sky, flies there. Names and orbit lines each go off; **sizes true or enlarged**, the switch also over the globe where the
  whole system is seen. A system without a star is lit as by one in its middle, and the list says so.
- **Over the picture** (`system-over.ts`): each orbit in its world's colour, behind the worlds, into the white of a star; a world too small to
  be a ball is a ring on its line, which goes as the ball grows; names beside their worlds, never on one another nor on a button.
- **A world never opened this time is itself from afar**: the small picture of its map is made while the globe stands still (quick planets;
  a simulated one once it was opened) and kept on this computer, 200 of them at most.
- **Stills, films and saved views know their world**: a view kept at another world of a system comes back at that world.

**Only the world the camera is at is made in full**, and only when it is flown to; it comes as a ball with its map's face until then.

### D1169. The camera in one space; a flight that always has something to look at (25 December 2026)

**What** (`system-flight.ts`, `system-view.ts`, `view.ts`): the trial's camera (D1151) in the app's own view. At most three worlds on the
card; the one wanted least gives way. On a flight the eye's light goes evenly from one world's to the other's, its opening shut.

**The flight made anew**: the trial's showed bare sky for up to 1.8 s (the look had to go round between two points of light). Now
two far worlds are joined by a way that climbs to the north, so that from its middle both stand before the camera, their star and
the orbits between them; it hurries where nothing is larger than a few dots; the look goes over where both are small, by the shortest arc.

| 254 flights of random systems, seconds (middle / one in ten / worst) | trial | now |
|---|---|---|
| world to world, no ball, star or goal in the picture | 0.7 / 1.1 / 1.8 | 0.4 / 0.8 / 1.2 |
| ... nothing but points of light | 1.6 / 2.6 / 3.0 | 0.6 / 1.0 / 1.7 |
| fastest turn, degrees a second | 84 / 104 / 113 | 97 / 109 / 139 |

(`kit/system/flights.ts` makes the table.) In what is left there are named points, orbit lines and stars.

**From outside** the system stands in the middle of the picture, fitted again as the list opens; enlarged worlds have the light and the
star its glare of an ordinary day. **In open space the eye does not open for a night**: with little in the picture it swung between
two openings, and at the wider one the star would have flooded it.

**Tried and not kept**: the climb without the hurry (the bare time stayed); the look turned as one with the head (a roll sent it the long way
round, 570 degrees a second); the turn at fixed shares of the time.

### D1168. Several worlds in one picture (25 December 2026)

**What** (`renderer.ts`, `shaders.ts`, `bodies-frame.ts`, `scene.ts`): the trial's drawing (D1151) taken over by hand into today's: the other
worlds wear faces of their maps (512 x 256, one picture of layers), up to two of them a small picture of their own full drawing;
each has its own air; open space, where no world is drawn in full. No program reads more than 16 pictures.

**Seen**: 38 programs are the same letter for letter; the 16 others are those with bodies round an own planet, as meant. A planet with a
moon and a giant alone on its globe: seven views the same dot for dot.

### D1167. "Your map" on a planet opened there first; a planet's pictures for any map of the project (25 December 2026)

**Why.** Opened first in "Your map", a planet's globe held the page while its rivers were made (the piece the area's page wrote down).
**What.** The flat map on the globe asks for them in pieces and draws again when they are there (`drawFlatMap`'s `wanted`): the longest piece
of it 9 ms, before 42 (a quick planet, software). What is left there is the map's own drawing as one picture, another area's.
A planet's pictures, its clouds and heat can be asked for any map of the project, not only the open one (`inventedNow`).

### D1139. Step 5c proved: the sheet, the speed, worlds without neighbours as they were (25 December 2026)

**Seen**: `overhaul/step5/moons/sheet.jpg`, made in the app as a user gets it (a solar system of one's own with linked planets,
1,916 × 1,118), before beside now, with photographs from the Space Station, Apollo 8, Artemis II, EPIC, Juno and Cassini;
`more.jpg`: special cases, and what Windows drew. How to make all of it again: `kit/moons/README.md`.

**Worlds without neighbours**: all 36 programs of before the same letter for letter; 22 views (the Earth by day, edge and night, with
its Moon, at two views of the eclipse of 2027; the other planets, those with moons with "Moons and other worlds" off; a planet of
one's own) the same dot for dot. Saturn alone differs, as meant: its rings light its night, its shadow on them has a soft edge.

**Speed** (software, 640 × 373, two halves; against the same planet alone):

| | on the move | at rest |
|---|---|---|
| four balls, from afar | 1.04, 1.04 | 1.04, 1.05 |
| four balls, from low orbit | 1.03, 1.03 | 1.03, 1.02 |
| eight, six of them with shadows, from afar | 1.12, 1.10 | 1.19, 1.20 |
| the same from low orbit | 1.11, 1.10 | 1.36, 1.36 |
| one moon and its shadow by day | 1.03, 0.98 | 1.00, 1.05 |
| rings, their light and soft shadow (against the drawing before) | 1.03, 1.02 | 1.02, 1.03 |

The processor's own sums for a frame (places, shadows, the rings' light): 0.1 ms, nine frames in ten under 0.15.

**Not good enough yet**: a world in the sky has one plain colour, so a giant that fills the sky is a smooth ball (step 6b brings the
linked maps' own pictures; nothing is made up, D194). Moons come 3 to 7 seconds after the globe first opens on Windows, the
planet before them. **A guess**: a real card's speed; everything was timed in software.

### D1138. Windows draws them, held against plain sums; a fault it found (25 December 2026)

**What the check `globe` does now**: a planet with a moon by seven of the nine new kinds: the moon's shadow by day; its edge close in
with the clouds' height, under one sun and under two; two suns, two shadows; the moon before a hot world's glowing night, with one
sun and two; a shadow on Jupiter; the moon's own face as a crescent. Each is held against the same view without the moon: as much
of the picture must be darker as plain sums of light and shadow say, 0.7 to 1.35 times that, and nothing lighter.

**Passed** (run 51790789802, and again with the last mends of the panel, 51794890436; the pictures looked at): darker 11.5 % (the sums: 11.5), 95.4 (94.4), 48.9 (47.4), 2.4 (2.2), 5.6
(5.5) twice, 5.3 (5.6); nowhere lighter; the crescent's day 156 of 255, its night 42, the sky 3.
**To prepare** (Direct3D, seconds, beside the kind without moons): planets 1.6 (the Earth's 1.7), invented 3.6 (2.1), with height 7.0
(5.4), two suns 5.5 (3.1), hot 4.2 (2.5), hot with two suns 6.3 (3.8). The two hot kinds with height are not drawn there; Microsoft's
compiler takes them here in 1.4 times their kinds' time (`kit/direct3d/`), as it does the rest.

**The fault**: under "True brightness" and "Everything visible" the moons never came until something moved. A picture at rest asked
again only while the eye's meter was at work, and those two cameras have none. Clouds with height had the same gap since D1083. One
line (`view.ts`, `twinWaits`). Here the drawing waits for its programs, so nothing shows it: `kit/moons/slow-card.mjs` makes the page
such a card.

### D1137. A click on a world turns to it; the finder of eclipses for a world of one's own (25 December 2026)

**Why.** The user: "usability things are extremely important as well. Like the globe working with linked solar systems and all like
that." The other worlds were in the sky, but nothing said which is which, and an eclipse had to be waited for.

**What** (all in the plain look the panel has; nothing of it where there is no other world).
- **A click on a world in the sky, or on its name**, turns the view to it: if it is behind the globe the eye goes round to where it
  stands free. A line says its name, what it goes round, how wide and how far it is. The hand becomes a pointer over it. Dragging
  over a world drags; a double click still comes closer.
- **Names** beside small worlds, under wide ones, the widest first, none over another or over the panel's buttons. "Globe look" has
  two switches: Moons and other worlds; Their names. Pictures and films saved have the names if they are on.
- **"Go to"** lists every world of the system under "Turn to", and "Next" and "Previous eclipse or passage". The finder goes to that
  moment and says what it is in one line, with the pair to choose (any; a world before a star; a world in another's shadow; a world
  before a world), Previous and Next, From space and From the ground, as the real Earth's eclipses have it.
- With several suns it says from which: a moon in shadow under one is lit by the other.

**How long it looks**: a world's own moons and planet 1 to 16 ms; a planet before the star about 0.1 s for a hundred years, looked
for in pieces so that the page goes on (1,000 years or 9 s at most, then it says that there is none). Moons of other planets before
or behind them would take up to 7 s for a hundred years and are not offered.

**Found by looking at a second opening of the globe, and mended**: the names were gone after a change of map or view (their canvas was
put on the page at the first opening alone; now all that is drawn over the globe goes on in one place, `layOver`), and the line of
an eclipse found on one planet stayed over the next one's globe (now another sky, or a changed system, forgets it).

**Not built**: flying to another world is step 6b's.

### D1136. The light neighbours and rings give; the planet's shadow on its rings (25 December 2026)

**What.** A moon's dark side is lit by its planet, a night by its moons, its giant or its rings, each from where it stands in the
sky and in its own colour, less by the share of it that is lit. Under "True brightness" as it is. Under "As the eye" and
"Everything visible" on a squeezed scale, as the eye's own cells answer (`FAINT`): a giant's light on its moon, a hundredth of the
day, is written as a quarter, the full Earth's on the Moon, a ten-thousandth, as a twentieth.
- **By night only** (`BY_DAY`): the more of a disc lies in the day, from a third of it to three quarters, the less its faint light is
  raised. So a crescent's dark side is seen and a half moon's is black, as in photographs.
- **Rings** light the half of the night that faces their lit side (Cassini: eight times the other half), less where the planet's
  own shadow lies on them. The planet's shadow on the rings has an edge as wide as the star makes it. By day their light is that of
  the rings as drawn (Saturn's own picture is six times darker than rings of one's own); over the night the eye opens to it.
- **Rings are not drawn until their own picture has come**, on the move and in stills: before, plain stripes stood there for the
  first second and could be left in a first still.
- **The dark side of a world in the sky** is not raised further than two stops when the eye opens in the dark: among nothing but
  stars a crescent moon had looked full.

**Tried and not kept**: the faint light by a fourth root, a cube root, a half power (a moon's night like day, or nothing at all);
rings' light by the numbers of a moon's; rings' light on the ground alone (the air over it stayed black); faint light raised by day as
by night (Saturn's blue ring shadows went grey, its night's edge golden, an eclipse's black middle brown); red light in every
shadow (now only on a smaller body in the shadow of a larger one with air, as on our Moon).

### D1135. Moons, a moon's planet and sister worlds in the sky, and their shadows (25 December 2026)

**Why.** Step 5c. The globe of a planet linked to a solar system showed its suns and none of its neighbours.

**What the user sees.** Every other world of the system where it stands at that moment, lit by every sun, with its phase and a soft
day's edge, in the colour given to it and with no made-up picture; a thin lit rim where it has air. Small ones are points as bright
as they would be, and grow into balls without a jump. **Shadows between any two worlds**, black in the middle and soft as far as
the star is wide, a shadow for each sun: on ground, sea, clouds with and without height, air, rings and on other worlds; so a moon
goes red in its planet's shadow, and the corona comes out at a total eclipse. The real planets have their own moons so.

**How.** Kinds of programs of their own (part `BALLS`, `bodies-frame.ts`), prepared when a world with neighbours or rings is first
shown; until the card has them the planet is drawn as before, a still waits, and a card that refuses them keeps the planet. The
bodies' numbers go in one block (up to 8 worlds as balls, 8 shadows at once, the ones on the planet first), since a list of plain
numbers would not fit. Two places for pictures stay free for step 6b (at most 14 of 16 are read).

### D1091. A closed deck close in: a soft quilt, no longer cracked glaze (25 December 2026)

**Why.** Seen once D4028 had come in (quick Ice and Volcanic planets open as photographed): over an Ice planet's wide closed
decks every cell had an even grey line round it (D1081's seams). From low orbit the whole view was cracked glaze, no better than
the beads of today, and what is not better in every view was to stay off.

**What** (`cloudLow`, the twins alone; every other program letter for letter as before). The lines are gone. A deck's cells are a
quarter smaller, and its cloud thins softly from their middles to their walls, unevenly, by all its lumps: up to a third darker
there. Open cells end a little earlier where a field closes to a deck.

**Seen** at 1,916 × 1,118 on the quick Ice and Volcanic planets and the user's kind of planet, off beside on
(`step3/windows/5-decks.jpg`). It costs nothing: 0.96 to 1.01 of the time without height on the move, before as now.
**Tried and not kept** (two tries): no cells at all (bare white, like snow); cells half as large as before (leather from 2,500 km); a
dome to each cell for the light to catch (not to be seen).

### D1090. One star of a user's own takes the mends made for several (25 December 2026)

**Why.** Step 5b found three faults of worlds with one star that its drawing of several suns did not have.

**What** (`partUp`, `starFace`; the real Sun, the Earth and the real planets stay as they were, dot for dot).
- **A setting star's glare stands over the part that is up**, as strong as that part, and fades with its last sliver. Before, a
  wide star with a tenth of it left up had a flat orange disc hanging under the horizon like a coin. The share that is up is
  now reckoned over what is up alone, so nothing jumps while a star sets (several suns take the same).
- **A cool giant's face** has a third of its grain: strong contrast close in had drawn it as worms along the rim.
- **A star's face and glare have the star's true colour**: a cool star's glare is golden, no longer nearly white. The light on
  the planet is what it was.

**Seen**: 19 pictures before and now (`step3/windows/4-one-star.jpg`); a star like the Sun looks the same.

### D1089. Clouds with height switched on (25 December 2026)

**What the user sees.** Close in, an invented planet's clouds are heaps, fields, decks and veils with a height, a lit and a shaded
side and shadows, in place of round discs; from some 3,800 km up (at the user's map size) down to low orbit, under one star or
several. From farther out nothing changed, to the last dot. The Earth and the real planets are as they were (33 stills, dot for dot).

**Judged** at 1,916 × 1,118, off beside on, every picture at full size (`step3/windows/1-off-on.jpg`, `2-as-on-screen.jpg`): better
from 3,200 km to low orbit and at the day's edge under one star. **The weakest view: two suns low over a closed deck.** It is
more like real cloud than the discs were, but flat and dull, with less to see in it.

**Found in that look, and mended**: a veil over open sea ended in a faint line (cut off at the picture's last trace). A closed deck
no longer reads the wind it does not use.

**Windows** (runs 51761964572 and, with D1091, 51767205942: passed, their pictures looked at; `3-windows.jpg`): from afar 7.6 %
pale with the height as without it, no dot of the two more than 1 of 255 apart; beside the same drawn here one dot in a thousand
differs to be seen. From 410 km 4.7 % pale, 12.5 without the height. The globe is ready after 6.8 s in the first (7.1 at run
51734361614, the Earth's scene alone 1.7 s in both), 4.5 s in the second (a faster machine: 1.0 s). The height is there 7 to 11 s
after the eye has come close, 9 to 13 under two suns, on that card made of software.

**Speed** (software, 1,916 × 1,118, two runs in opposite order; on against off). On the move the mean is 1.00, at rest 1.07:

| | 2,500 km | 1,800 km | 410 km, heaps | 410 km, storm belt | low orbit |
|---|---|---|---|---|---|
| On the move | 0.99, 1.13 | 1.08, 1.05 | 0.97, 1.02 | 1.02, 1.00 | 0.86, 0.93 |
| At rest | 1.00, 0.99 | 1.07, 1.13 | 1.09, 0.94 | 1.23, 1.12 | 1.07, 1.07 |

One reading of ten on the move is over the tenth allowed (1.13; the mean of three there 1.07).

**Not good enough yet**: (1) open cells stand too evenly (`open` in `cloudLow`: shapes, D1081's). (2) Near 3,000 km the smallest
heaps look woven. (3) The height comes some seconds after the eye (its program is prepared then). **A guess**: how fast a real card
is at it; all was drawn in software.

### D1088. Clouds with height on the move as crisp as at rest (25 December 2026)

**Why.** Looked at as the screen shows it, not in stills: on the move D1082's clouds with height were drawn by their largest
lumps alone and were a blur, while the flat ones stayed crisp; and at every stop they changed their form.

**What.** On the move the same shapes as at rest but for the two smallest lumps: three sizes of lumps, the groups, the cells and
rows, the high sheet's soft lumps and strands (`cloudsDeep`, `cloudLow`). What paid for it: nothing is reckoned that the
dots are too coarse to show, nor low cloud under a sheet that hides it; soft lots by one lot a corner in place of three
(`cloudSoft`: as strong as `gnoise`, 0.191 both); the picture read at whole levels of its fineness; the wind's lines read
only where rows can show. Direct3D's compiler is at the twin 20 s in place of 25 (here, `kit/direct3d/times.sh`).

### D1087. From afar the clouds as before; with height a second picture, made when the eye comes close (25 December 2026)

**Why.** Even with D1085's mend the planet from afar was not the same with the height as without it (8.9 % pale against 7.6 on
Windows): its clouds' picture had two layers and so half as many dots across. From afar height cannot be seen at all.

**What.** The plain picture (one layer, 8,192 across on a card that can) stays as it is and draws every view from afar, **the same
to the last dot as with the switch off**. The picture with height (two layers, half as wide) is a second one, made once the eye is
within twice the height from which it shows, and read by the twins alone. Some 90 MB on the card, only then.
- Where the height shows goes by the dots of the picture shown, not by those of the drawing (`u_cloudDots`): a still and the
  screen agree. At the user's map size: whole from some 2,600 km up, none from some 3,800 (`DEEP_ZONE`). Farther out only
  the largest lumps would show, all of one size, like foam.
- A still from between 3,800 and 5,900 km no longer begins D1061's round discs, which the screen never showed there.
- Out of the twins: D1061's round shapes (the two never go together now) and the rules tried for the Earth's photograph.

### D1086. The clouds' colours at a low star, and four faults of the clouds with height (25 December 2026)

**Why.** With height the clouds were greyer at the day's edge than before, and with the star some 6 degrees up like crumpled foil.

**What** (`shadeCloud`, `cloudSuns`, `lowStar`, `lowTilt`; the same rule for one star and for several; none of it from 14.5
degrees on). D1072's lean is back for them: a rough cloud shows the eye the sides that face the star, or not. And light
wanders in a cloud: the lower the star, the less its own slopes and other cloud's shade tell. As matt slopes they were foil.
**Tried first**: the lean alone: gold again, the foil stayed. Two tries, as set beforehand; what two suns lack is in D1089.

**Found by looking at full size, and mended.** Thin fields cut off along straight lines (their top fell under the base:
`cloudTopKm`; and walls of open cells half clouded to the picture's last trace: `ends`). A crack like a hair in thick sheets (the
strands wandered by another measure where their count doubles). Torn strands in a storm's shield, like plaster (they wandered
with the smallest lumps too).

### D1085. Why clouds with height came out white on Windows (25 December 2026)

**The cause, proven on Windows** (the check, run 51740145320: the weather's picture and the numbers behind it read back from the
card, layer by layer and copy by copy, beside the same made here). Under a clear sky a cloud's thickness, `thick(1)`, is 0.
Direct3D's compiler unrolls its loop and multiplies by rounded constants: 0.0000000037 **under** 0, at every one of the
592,239 clear dots. The high sheet takes a power of it. A power of a number under 0 is no number, and a clamp
makes "no number" 1 through Direct3D, 0 here. So every clear place got a full white sheet over it: the sheet's mean 119 of
255 in place of 47, full over 17.4 % of the planet in place of 1.0.

**Mended**: `thick` never gives less than 0 (one line). In the same run the picture made with it is this container's.
**Ruled out** by the same numbers: the layers, their smaller copies, their reading: alike on both.

**The check** now holds the planet from afar with and without its height against each other (within two points of pale: a most
as well as a least) and close in (within 25); if they part, it reads the card's picture back by itself and keeps it.
**For later**: never a `pow` of what a loop has brought to about 0 without a `max(…, 0.0)`.

### D1166. A planet's rivers made without holding the page (25 December 2026)

**Why.** What D1165 left: once a planet's land was there, its rivers were worked out in one go, the page held for 0.5 to 2.8 s;
with the globe open too, when the project's small picture is taken. Map Studio's files, given to the Globe by the control room.

**What.** Rivers and their bends (`rivers.ts`, `river-bends.ts`) are written as steps, run whole where they are needed at once, or
in D1165's pieces. One part is reckoned in another way, its result the same: two numbers that came from sorting all the land's
water are now found by counting it twice. In `river-cache.ts` one planet's rivers are made after another's (each takes some 60 MB
meanwhile, a simulated planet's land in detail 250); of those a map asks for only the last wait (a date moving on asks at every
step); who cannot wait finishes those under way and begins nothing twice. Exports, posters, vector and small pictures now say
which frame they draw (`terrainFor`; `riversFor`, new, both in `export-driver.ts`), and wait for its rivers. A word changed in
other areas' `poster.ts`, `locator.ts`, `svg-frame.ts`, `map-pictures.tsx`, `plan/small.ts`.

**Measured** in the app as in D1165 (`overhaul/kit/held.mjs`; now: two runs each):

| First opening | The page held in one go, before | The longest piece now | First piece to last, the page's other work between |
|---|---|---|---|
| Earth-like, map | 656 ms | 10 and 11 ms | 2.9 and 3.1 s |
| Desert world, map | 1,932 ms | 9 and 9 ms | 3.2 and 2.7 s |
| Earth-like, the globe first | 597 ms | 9 and 9 ms | 1.3 s |
| Desert world, the globe first | 1,780 ms | 9 and 8 ms | 5.6 s |

From one frame to the next while they are made: 17 to 18 ms (the middle one; nine in ten within 19, the longest 26); before, none
came. The whole work, in Node: Earth-like 0.61 s (before 0.58), desert 1.53 (1.75), the Earth's land at 4,096 across 2.2 (2.5).

**The same to the last byte**: 13 lands against sums made with the code before (`test/river-pieces.test.ts`: quick planets of four
kinds; the real Earth as fine as a simulated planet's land today; with rain and without); sixteen faults put in on purpose were
all caught. In the browser, old build against new: maps left, changed or sculpted while their rivers were made, a simulated planet
today, long ago and after a date moving on, a poster, a vector picture, two films, three small pictures.

**Found, and mended.** A simulated planet's small picture had no second try after its three seconds (`map-pictures.tsx`).

**Left.** (1) The globe's own map picture ("Your map"), where a planet is opened there first, makes what is left of the rivers in
one go, within a drawing of 5 to 7 s (0.1 to 0.5 s in three openings; in a fourth nobody had begun them: 1.6 s; before 0.8 and
1.9): it gives a picture up whose date has moved on meanwhile and never asks for a first one again, so it may not wait longer.
Tried in a copy, and right at rest, with History played and with the map changed all the while: `drawFlatMap` names frame 0 unless
History plays, and goes on only while still wanted; `followMap` asks for a first picture too. Not built: the globe's files were
another step's meanwhile. (2) The first drawing of the rivers' lines, 0.09 and 0.2 s (`map-renderer.ts`), as before. (3) Rivers
come onto a map one to three seconds after its land; before, the page stood still instead. (4) An old fault: a map changed again
and again while the globe opens leaves "Your map" empty until the changes stop (39 s in a trial before, 36 now; with the lines
above 15).

### D1165. A quick planet made without holding the page (25 December 2026)

**Why.** A quick planet's map opened for the first time held the page again and again: its land in 22 pieces of 0.1 to 0.2 s (a
moon's craters 1.9 s in one go), its colours up to 0.9 s in one go, and those twice over. The globe's first flight to a planet
of the user's own (6b) would stutter. The files are Map Studio's; the control room gave this mend to the Globe.

**What.** A routine is written once, as steps of a row or less (`src/terrain/pieces.ts`): run whole where its result is needed at
once, or in pieces of 8 ms, half a frame, with a turn of the page between any two, however many planets are in the making. So
are the land to its end (`planet.ts`), the app's own look from space (`biomes.ts`) and the satellite colours
(`mapcolour-planet.ts`); no sum was touched. The colours are made once, for all who ask (`cover.ts`); a picture or an export
waits for them (`terrainFor`), so that its frame finds them made.

**Measured** in the app (test browser, drawing in software, 1,916 x 1,118; `overhaul/kit/held.mjs`): the longest piece, before
and now; and from the land's first piece to its last, the page's other work between them counted in.

| First opening | Its land | Its colours | First to last |
|---|---|---|---|
| Earth-like, map (2 pairs) | 128 to 204 ms; 9 | 0.31 to 0.50 s, twice; 8 ms, once | 5.8 to 8.6 s; 5.0 to 6.6 |
| Ice world, satellite colours (2) | 138 to 149 ms; 10 | 0.80 to 0.87 s, twice; 12 ms, once | 6.9 to 7.0 s; 4.0 to 4.8 |
| Moon, map; gas giant, map | 1,871 ms; 9. 107 ms; 8 | (none of their own) | 8.5 s; 7.8. 4.2 s; 3.7 |
| Earth-like, the globe first (2) | 163 to 191 ms; 12 to 15 | 0.55 to 0.72 s; 10 ms | on the globe after 14.7 s; 13.0 |
| Desert world, the globe first (1; its last column 2) | 210 ms; 13 | 0.38 s; 10 ms | on the globe after 14.7 to 15.5 s; 15.1 to 16.3 |

From one frame to the next while it is made: 70 to 145 ms before, 18 now (the middle one). The work itself, in Node: under 5 %
longer. **The same to the last byte**: 17 planets of all seven kinds, heights and both looks, against sums made with the code
before (`test/planet-pieces.test.ts`); six in the browser, old build against new; four finished maps to the last pixel.

**Found by looking, and mended.** Small pictures of the maps stayed empty: they wait three seconds for a planet, then give up,
and the held page had held that clock too. A quick planet's now comes once it is made (`map-pictures.tsx`, the Interface's).

**Not kept.** Whole rows as steps (15 ms at the start, while the browser has not yet made the code fast). Not built: the worker of
`planet-engine.ts` (its queue is shared with the simulated planets' stages, minutes long).

**Not good enough.** With the globe open the heights come after 10 to 13.5 s here, before 4 to 6.5 (its sky, 0.35 s a frame in
software, runs beside them now); the planet stands there about when it did, one sooner, one half a second later. Not seen on a
card. Still in one go: a map's rivers, 0.5 to 1.0 s, a desert world's 1.8 to 2.8 (`mapRivers`; mended since, D1166). While a
planet is made its map is bare sea and says nothing. **An old fault, not mended**: an export or a small picture of a planet's map
not yet on the screen since the app opened is shaded a touch otherwise near the poles (D621's mark is set in `store.ts` only).

### D1151. One's own solar system flown through, in a trial outside the app (25 December 2026)

**Why.** Step 6a, point B: see before 6b builds it whether it feels like flying through one's own system, and what it costs.

**What** (a scratch copy; the patch, the photographer and its jobs: `docs/research/globe/overhaul/kit/system/`; how to build it,
file by file: `docs/research/globe/overhaul/step6/BRIEF.md`). A system made in a project: a star, two planets and a moon with
maps of their own, a giant and a small moon without. The camera has one place in the whole system; the largest world is drawn
in full, up to two more small by their own programs into a picture their ball wears, all others as lit balls and points.

**Looked at** at 1,916 x 1,118 (`step6/flight.jpg`, `outside.jpg`, `more-flights.jpg`, three films): from planet to planet past
the star, from the icy moon to its giant, from the whole system down to a moon and back out, to the star itself; the whole
system at true and at enlarged sizes, with and without names and orbit lines.

**Measured** (this container, the drawing in software). Click to arrival 4.0 to 6.0 s. A quick planet's pictures, its map never
opened: 4.2 to 5.2 s, so they come about when the flight arrives (then half a second's fade). A frame on the way 0.62 to 1.00
of the dearer of the two worlds. The change of world at one moment: no dot of the sky differs by more than 1 of 255, the
world's light by 0.3 % at most. On the card 27 MB a quick planet with clouds 2,048 across, 107 with 8,192 (reckoned).

**What holds the picture** (other areas' code, not changed): a planet's colours, half a second in one go (`biomeColours`); its
land in 21 pieces of 130 to 310 ms (`generatePlanetAsync`). This is so in the app today too, when a quick planet's map is
opened for the first time.

**Tried and not kept.** Average clouds on a ball's face (a grey veil). The ball's light matched to the world's by numbers, or a
cross-fade by size (both seen). The point of light gone at once when the ball comes, or fading within it (a jump; a white
spot). The eye measured on the way (the sky pumps). From outside the eye set for the light there, or for ten times it (the
glare hides the near orbits; the far ones go dark). Neighbours' light and shadows with sizes enlarged (a giant lit its
neighbour's night). The flight out looking at the system's middle from the start (bare sky for half of the way).

**Not good enough.** Nothing ran live: the films were drawn picture by picture; 60 a second and the programs' time on Windows
are not proven. Only quick planets, one star, no hot world. Past the star there is most of a second of nothing but sky. With
more than three mapped worlds in view the others wear their maps without clouds.

### D1150. One's own solar system on the globe: the numbers (25 December 2026)

**Why.** Step 6: every star, planet and moon of a system the user made is a lit world in one space, flown through. Each world's
globe has axes and units of its own, so a change of world would make the sky jump. This is the answer, numbers only; nothing
in the app uses it yet (6b).

**What** (`src/globe3d/system-view.ts`, no drawing; `src/ui/globe-system.ts` reads the project and changes nothing).
- **One space, one camera**: the system's own axes, in km. Each frame is handed to the world that is drawn, the sky turned with it.
- **The flight** between any two bodies, or out to the whole system: 4 to 6 seconds however far, evenly on the logarithm of the
  distance; past every body and clear of a star's glare; it arrives over the day side, the world a little over half as high as
  the picture; a second click turns it on the way. The clock runs at true speed meanwhile.
- **Which world is drawn in full**, the light on each and the eye's, what stands round it (as `bodies.ts` has it).
- **The list** (stars; planets, their moons under them; which have a map), the world it opens on, the view from outside, names
  that never cover one another, orbit lines cut behind bodies, true and enlarged sizes.
- **A world's face as a ball**, 512 x 256, from its map's own colours. Only the light the ground truly sends back, under its air.
- A system without a star is lit by one that is only lent, not shown and not listed. Only bodies the user made.

**Measured.** 799 random flights in 200 random systems: none through a body, each ends where it should; 5.8 s on average, planned
in 8 ms (54 at most). 18 tests: the turning there and back is the identity; every body's way, size and light the same before and
after the change of world to a millionth; an empty system, none or many stars, a body round one that is gone, a map linked to
a body that was deleted.

**Tried and not kept.** The clock running on in flight, up to 600 times (one flight in sixty met a moon on its way). Turning at
an even speed (a whip at both ends). Each world lit by its own settings (the light jumps at the change of world).

### D1123. Several suns proved: one star as before, the speed, Windows, the sheet, and what falls short (25 December 2026)

**One star is as it was.** Its programs are letter for letter those of the joined state before (Earth, planet, invented, hot,
all); 13 stills of 13 the same to the last dot (`kit/bodies/same.mjs`: the Earth, Mars, Jupiter, Saturn, and an own planet of
the Planet Studio's with its land and clouds), taken again after D1122 and the join. With several suns a program reads one
picture more (12, a hot world's 14, of the 16 allowed) and declares 185 vectors of numbers at most (224 promised).

**Speed** (software drawing, against the same view with one star; six rounds, turn about):

| | On the move | At rest |
|---|---|---|
| Two suns: the whole planet, low by day, a sun at the horizon | 1.11, 1.07, 1.05 | 1.21, 1.17, 1.24 |
| Three suns, the same | 1.18, 0.95, 1.20 | 1.37, 1.32, 1.28 |

The marks (1.33 and 1.6) are met.

**Windows** (the check `globe`, run 51734361614): passed, its pictures looked at beside those of the test browser
here: a planet of two suns from afar and from low orbit, a hot world between two, the same. Ten of its one-star pictures are,
dot for dot, those of run 51702857748, before the step; the two of an invented planet's weather are within one step of 255, as
two runs of the same programs are. To prepare, each alone: an invented planet's scene with suns 3.0 s (one star's 2.0), a hot
world's 3.8 (2.4); drawn 3.4 and 4.5 s after they were asked for, one star drawn until then. One star's: ready after 7.1 s, an
invented planet's scene after 3.8, a hot world's after 12.1, where that run had 4.7, 2.4 and 8.8: this machine was half as slow
again (the same programs alone 1.7, 2.0 and 2.4 s, there 1.1, 1.3 and 1.7), so by its own pace as soon. The Earth's scene was
noted as prepared only when the loading ended (7.0 s, there 1.4): the noting waits for the pictures, not the program (D1064;
before the step too, 4.6 of 4.7 s in run 51640215721).

**The sheet**: `docs/research/globe/overhaul/step5/suns/sheet.jpg` (before and now, made in the app: custom solar systems with
a planet whose map is made too).

**Heard** (looked at in the app): a companion star and its distance in the planet's own description; a star of the linked
system changed for another, shown the next time the globe is opened. A close pair that a planet goes round is read from the
description by the tests alone, not looked at.

**Not good enough.** Shadows of two colours are plain on the rings; on the ground they are hardly to be seen: a cloud's two
shadows are both nearly grey through the haze of low suns, and mountains throw no shadows on the globe, under one star
either. The planet's ground is soft from low orbit (its picture, not its light). The giant's face beside a white star is the
app's own choice of how much is dimmed, by reason, not by a photograph: there is none.

### D1122. One set of lines for every sun; Direct3D's time measured here (25 December 2026)

**Why.** The first Windows check of several suns (run 51726133150) passed, its pictures like those here; but their scenes took
Direct3D 6.7 s (an invented planet's) and 7.8 s (a hot world's) to prepare, one star's 2.0 and 2.4: more than three times,
where twice was the most allowed.

**What.** In these kinds the first sun is no longer drawn by one star's lines with the others' beside them: all suns stand in
lists, the first among them, and the same lines serve each (the ground's light and shadows, the sea's mirror, the clouds, the
faces, the glow beside them, the rings). Loops end at the frame's own count, so the compiler cannot write them out; what is
the same for every sun at a place is reckoned once; the rings and the lost stars are asked for once a dot. In the air the first
keeps one star's lines, the others are asked at every second step, as before. One star's programs are untouched.

**Measured.** With Microsoft's own compiler, here (`kit/direct3d/`): an invented planet's scene with suns 46.7 s before, 14.6
after (one star's 10.8); a hot world's 18.7 (12.6). On Windows (run 51734361614) 3.0 and 3.8 s: 1.5 and 1.6 times one star's.
The sheet's eleven views taken again: the same to one step or two of 255 (in two of them the planet's finer land had not come
yet: that alone differs). The pace is a little better than before (D1123).

**How it was found.** The compiler Windows uses runs here too, under wine, on the programs' text: a minute, no Windows run.
Leaving out parts said where the time went: the ground's loop 44 % of what the suns added, their faces 36, the clouds' fine
shapes in the shadows 23, the clouds' light and the air 14 each. It says Direct3D's warnings as well (for D1084).

### D1121. Several suns seen side by side: a large dim face beside a small blazing one, their colours, a sun half set (25 December 2026)

**Why.** By one star's rules alone (D1006: a star large in the picture is burnt out to white) a red giant beside a white
star was a white wall with a pattern of worms, no more orange than its neighbour; a wide sun gone down but for its last
edge left a flat red coin on the dark ground, its glare standing at the disc's middle, already under the horizon.

**What** (`suns.ts`; only where a world has several suns). The large face is held by the brighter one: lowered from clean
white by the root of how many times brighter the other's surface is, never so far that its middle is no light any more:
white-hot in the middle, golden toward its edge, its glow in its own colour, its grain hardly there, no spots, its glare
soft over the disc. It comes and goes with how much of the brighter sun is seen. Before the giant the small one is
brighter still. The suns' own colours are Planck's law through the eye's three curves (`trueColour`): one star's rule
(three single wavelengths) has some seven tenths of the difference between an orange star and a white one. Under the eye's
camera white is half way to the most brilliant sun's, as with one star. A sun's glare stands about the part of its disc
still up (`partUp`).

**Checked.** Looked at with lenses of 14 to 110 degrees, under the three cameras. While the clock runs, the eye turns, comes
near or a sun sets, no number of the frame jumps (four systems, 1,500 moments each; two small steps left are one star's own
rule for the stars of the sky beside a large sun).

**Tried and not kept.** The giant's face held where its shapes show (0.6 of white: a lampshade, cream and dull); its grain as
cells with lanes, as the Sun's skin is (a mosaic, made to look at); its glow laid over its face at full strength (the rim as
pale as the middle); its glare at full strength (it ended in a step inside the golden rim: a white disc in an orange ring).

### D1120. Two and three suns in the app: every sun lights the world (25 December 2026)

**Why.** Step 5b. The user: "How light reacts and appears needs great improvement", "especially for star systems with multiple
planets". A planet with two stars was lit by one, with both stars' light in it.

**What.** Which suns: the planet's own second star, or the solar system of the user's own it is linked to (`openSystem`,
`systemOfMap`, D1110's numbers); read whenever the globe is opened or the planet's pictures are made again. Three at most
light the world, each with its own way, width, colour and share, on ground, sea (its mirror too), clouds, air, the glow of
haze and rings, each with its own shadows (slopes, clouds, rings, the planet on its rings); five at most are seen as faces.
One of under a thousandth of the light is seen and lights nothing. Together they give the planet's own light, as before.
The clouds at a low sun follow D1072's rule for each sun. The line for the brightness names each: "Light here, two suns:
0.53 and 0.49 × the Earth's sunlight". Under every camera, in stills and films, with the clock running.

**How.** The part `SUNS` is in kinds of their own, `inventedSuns` and `hotSuns` (and their twins with the clouds' height),
given to the card when a world has several suns (`setSystem`, `foresee`); until they are ready one star is drawn. All suns go through
the same loops, the first among them (since D1122; before, the first through one star's code), which read pictures without
asking for their fineness (Direct3D). Which sun is the first stays the same as two alike turn about each other. Each
further sun has its own table of scattered light, by its width in steps of a fiftieth (else it would be made again at every
picture while the clock runs). A card that refuses these programs shows one star, as before. Taken over from the trial
(D1111) by hand, on the drawing as it is since D1083.

### D1084. Clouds with height switched off until their whiteness on Windows is mended (25 December 2026)

**Why.** On Windows (Direct3D, run 51696913861) the check's invented planet, seen from afar, is far too white with the
clouds' height on: 27 % of the picture pale where the check before (run 51645510933) had 7.6 %, land and sea hidden.
Seen side by side by the main session (`weather.png` of both runs). In the test browser here the two look alike, so the
fault is Direct3D's side of it: the weather's picture with two layers, or its reading from afar. **The cause is not found.**

**What.** `CLOUD_HEIGHT_DEFAULT` is false: an invented planet's clouds are made and drawn as before step 3d, and no twin
is prepared. The code stays, behind the switch. The Windows check looks at the height only where the app draws it.

**To switch it on again**: the cause found, and the check's planet from afar as pale with the height as without it, on
Windows. The check's old rule (clouds there, enough sky covered) did not see this: it needs a most as well as a least.

### D1111. Many bodies drawn in a trial, outside the app: suns, moons, shadows, neighbours' light (25 December 2026)

**Why.** Step 5a, point B: before 5b and 5c build it, see whether it is worth having, and what it costs.

**What** (a scratch copy; the patch, the photographer and the scenes: `docs/research/globe/overhaul/kit/bodies/`; how to
build it: `docs/research/globe/overhaul/step5/BRIEF.md`). A world's own programs get up to three parts more, only when a
frame needs them: further suns (on ground, sea, clouds and air, each with its face and glare), lit balls with their shadows
on the world and on each other, the rings' light at night. Faint light is written in the look as the eye's cells answer to
it; under "True brightness" as it is.

**Looked at** beside photographs, at full size (`step5/sheet.jpg`, `step5/real.jpg`): two sunsets; an orange sun's golden day
and a white one on one planet; a moon's two shadows, one gold, one blue; an evening moon with its dark side lit; a giant
over its moon's horizon and the eclipse it makes; a moon's shadow on its planet; a night lit by rings; balls in place of flat
dots; and Saturn's night, Io before Jupiter and Ganymede's shadow, from about where the spacecraft stood.

**Measured** (software drawing, ratios to the same view with one star and no neighbours; two runs, within 0.09 of each other).
Two suns 1.05 to 1.13 on the move and 1.11 to 1.25 at rest (aim 1.33); three 1.18 to 1.32 and 1.44 to 1.55; one ball 1.02 to
1.04; four 1.02 to 1.08 (aim 1.10); eight with six shadows falling at once 1.20 to 1.24 and 1.35 to 1.67 (1.03 without the
shadows, which are asked for at every step of the air); the rings' light nothing that could be measured. Two savings brought
it there: a further sun's light in the air asked for at every second step; a neighbour's light only where no sun is up.
A world with one star and no neighbours is drawn by today's programs, letter for letter, and thirteen views are the same to
the last dot; no program reads a picture more.

**Tried and not kept.** Faint light by a fourth root (too bright), a cube root (black), the eye's law by its half power
(shadows on a giant brown). The rings' light by the moons' numbers (Saturn's two night halves alike); on the ground alone (the
night's clouds, which show it best, stayed black); let through by the star's height (no better with uneven rings). Red light in
every shadow (a moon's shadow on its giant orange: now only on a smaller body in a larger one's).

**Not good enough.** The evening moon, and a ringed night from behind, are dim as the globe opens (the eye opens half way,
D1023). Saturn's night away from the rings' lit side is too bright (1 to 2.4 of the other half; in Cassini's picture 1 to 12
or 15). A large second star has no glow along its edge, no grain. Balls are not joined with the real Earth's own Moon. Nothing
is timed on a real card.

### D1110. Many bodies round a world: the numbers (24 December 2026)

**Why.** Step 5 draws moons, further suns, sister worlds, their shadows and their light on one another. All of it
needs one answer first: where does each body stand in the globe's sky, how bright, and what falls on what. This is
that answer, numbers only; nothing in the app draws it yet (5b, 5c).

**What** (`src/globe3d/bodies.ts`, no drawing; `src/ui/globe-bodies.ts` reads the project and changes nothing).
- **The star stays where it is.** A world without a link: its star to the last digit. A linked world: its whole
  system is turned as one piece, each moment, so that its star (of a pair, the middle of their light) stands where the
  globe has it and its orbit lies in the globe's plane. Day, night and season stay as its map and climate have them;
  every distance and every angle between bodies is the system's own, so an eclipse there is an eclipse here.
- **Two and three stars** share the light the planet's description says, by their own light and distance. A pair with
  no distance given gets one its planet's orbit can bear (Holman and Wiegert 1999), by the planet's lot, Kepler's period.
- **Worth drawing**: a ball where wider than 1.2 dots (8 at most), a point as bright as it is to magnitude 6.5 (24).
- **Shadows** of any body on any other, as soft as the star is wide. **Light from neighbours** by size, distance, phase
  and reflectance (rock by the Moon's measured phases, air and cloud as a matt globe); rings' light on the night.
- **The finder**: when two bodies next stand in line, forward or back.
- Never: a body inside another, one whose planet is gone, one the user did not make.

**Measured.** The finder against the globe's own eclipses (NASA's canon): 40 of 40 of the same kind within two minutes.
The full Moon gives 1/408,000 of the Sun's light, the full Earth on the Moon 41 to 49 times that. Hubble's three
shadows on Jupiter of 24 January 2015 fall when they fell. 16 tests.

**Found on the way** (not this area's, not changed): `src/space/solar.ts` counts Jupiter's moons from the year 2000 by
numbers that belong to 10 August 1976. Its map shows Io 88 degrees off, Europa 37, Ganymede 99, Callisto 5; here they
stand rightly. **Limits**: a moon made in the Planet Studio has a day of its own, so its planet does not stand still in
its sky; a stretched orbit makes its whole system sway a little against the stars.

### D1083. The clouds' height in programs of its own, given to the card when the eye first comes close (25 December 2026)

**Why.** The Windows check of 24 December, 21:56 UTC (run 51674010718, on D1081's code, switched off) passed, but
the scenes' programs took the card 6.1 to 7.1 s to prepare where the check before had 1.5 to 2.2 s, and the globe
was ready after 11.8 s (4.7 to 8.9 before): Direct3D is long at the clouds' height (its loops, unrolled; a switch
that is off saves nothing there). The mark: no kind's program more than a fifth longer than at run 51645510933.

**What.** No kind's own programs hold the part `DEEP` any more: they are the programs from before the step (the
Earth's to the letter but for three lines without effect). Three **twins** hold it: `inventedDeep`, `hotDeep`,
`allDeep` (`DEEP_TWIN`), each its kind with the clouds' height, reading the same pictures. The renderer gives a twin
to the card when a frame first comes close enough to want it (`cloudsNear`: some dot of the screen under 7.2 km), and
draws with the kind's own programs until the card has it (the clouds meanwhile as before the step); then the view
draws the picture again (`twinCame`, `twinWaits`). A still waits for the twin (a picture to keep shows the height
from the first). A twin the card refuses is left out for good, with a word in the log. So the globe opens as fast
as before, and the height comes in some seconds after the eye first comes close to an invented planet's clouds.

**Checked.** The twins' programs are, letter for letter, the programs D1082's pictures and timings were made with;
each kind's own program is the one from before the step with the picture's two layers read (1,800 letters more, no
loop). The made weather's seven stills and two of an invented planet's: the same, dot for dot, as before this
change. What is shown while the card prepares (the kit's `NO_TWIN=1`; three views looked at): the clouds with
D1061's shapes, sound, a little thicker than before the step. Pace, a third run (now over before the step): the
Earth 0.95 to 1.02; an invented planet on the move 1.03, 0.93, 1.11 (looking down from 2,500 km; 1.05 and 1.15
before), at rest 1.02, 0.99, 1.33. Type check, the tests, the build. **On Windows** (the check `globe`, run
51696913861 on 5939cb51: passed): ready after 2.8 s (11.8 s at the run before, 8.9 s before the step); to prepare
alone, the Earth's scene 1.7 s, an invented planet's 2.0 s, a hot world's 2.4 s (2.1, 2.6, 3.2 s at run 51645510933;
the weather's numbers were reckoned in 3.8 s in both, so the machines kept the same pace); the twin 6.0 s, drawn
9.4 s after the eye came close.

**Found by that run, and open.** (1) Its close picture showed the heaps as stacked arcs, like scales: the clouds'
rows drawn at some 1 km a dot, where the small heaps along them are too small to show. Seen here too with the
check's own weather; mended after the run (`cloudLow`: rows whole at ten dots apart, none under four; the kinds' own
programs are untouched), looked at in three stills, **not yet through Windows**. (2) **From afar the check's planet
is far whiter on Windows with the height on: 27 % of the picture pale as cloud, 7.6 % before the step**, with
blocky holes. Here the same weather, with and without height, looks alike from afar (`kit/clouds/earth-trial.mjs`
with the check's weather): so it is Direct3D's, in the weather's picture with layers or in how it is read from
afar. Not found. Until it is, the height should not be on for Windows (`CLOUD_HEIGHT_DEFAULT`).

**A guess.** How the change-over looks on a real card: the clouds close in change once, some seconds after the eye
first comes close to an invented planet's clouds (in the test browser the card cannot say when a program is
prepared, so it is waited for there and the change-over was not seen).

**For later steps.** Cloud code that is long to prepare (loops over a lattice's cells, a march with picture reads)
belongs in the twins (`#ifdef DEEP`), never in a kind's own programs: the Windows check's log now names what the
twin costs beside its kind.

### D1082. Clouds with height: on for invented planets; the real Earth's clouds stay its photograph's (25 December 2026)

**Why.** Step 3d wound up at the user's word to finish: what is better than the shared copy and holds its pace goes
on, the rest stays out, and the open points are written down for a later session.

**What.**
- **On for an invented planet** (`CLOUD_HEIGHT_DEFAULT`; `localStorage['mapmaker.globe.cloudHeight'] = '0'` gives its
  clouds as before): D1081's clouds with height where a dot of the screen is under 3.6 km wide, blended out to 7.2 km
  (at the user's map size: whole under some 5,500 km up, gone over 11,000). Its weather's picture is then 4,096 across
  with two layers (before: 8,192 with one).
- **The real Earth's own clouds are as before, exactly.** Its program holds no line of the new code: the clouds'
  height is a part of a scene's program by itself, `DEEP` (in which programs: D1083); the kit's trial of made weather
  over the Earth's ground is drawn by the program with everything (`sceneOf`). D1061's shapes are the Earth's alone
  now (left out where an invented planet's clouds have any of their height).
- **For the pace.** From afar the scene does none of the new work (`u_cloudNear`, set by the renderer when no dot can
  be close enough); where clouds have their height whole, the clouds as from afar and their shadow are not read. On
  the move: the picture read at whole levels; no rows, cells' order, groups or strands; low cloud and high sheet one
  cloud; no lumps where the height is only partly in; the cloud as from afar and the cloud with height blended before
  they are lit (lit once); the ground's shadow the picture's own.
- **The kit**: an invented planet's views at a fixed moment (two copies show the same place); `MOVING=1` photographs a
  view as drawn on the move (`kit/README.md`, its last lines).

**Measured** (software, the time now over the time before, `kit/air/air-time.mjs`, two runs; the same code twice
gives 0.89 to 1.14).
- The Earth: 0.94 to 1.05 in all six (its program is the one from before).
- An invented planet, on the move: from afar 1.03 and 1.08; at the Station's height 0.92 and 0.88; **looking down
  from 2,500 km 1.05 and 1.15** (at the mark of a tenth, not clearly inside it: there the far cloud and the cloud with
  height are both read). At rest: 1.05 and 1.04; 1.01 and 0.89; 1.24 and 1.35 (the mark: half again).
- The same, dot for dot: the real planets' 18 stills (the Earth's three among them), and the Earth's seven views near
  and far. Type check, all 2,585 tests, the build.

**The five points** (sheets: `docs/research/globe/overhaul/step3/height/1-near.jpg`, `2-own-close.jpg`, `3-day-edge.jpg`).
1. *Made clouds close in are picked out at a glance*: **much better, not reached.** Heaps in groups with clear sea
   between, a storm's band a smooth white band that thins to veils, open cells in cold air, decks with body and
   shade. Still told from a photograph: heaps from 410 km are fine and dusty; a thick deck shows hairline cracks; a
   high sheet's strands run as long straight lines; open cells seen from the side are flat floes.
2. *From afar one even speckle*: **a little better, not reached**: smooth masses beside broken fields, but single
   white lumps still dot the fields.
3. *A field ends like a block, borders in steps*: **the steps are gone** (the picture's first layer is evened);
   **a field's edge can still run straight** for hundreds of km (a front's edge as the weather's rule draws it).
4. *The real Earth from 410 km reads as printed*: **not reached; left as it was.** Four rounds of its photograph
   with height: its brightness taken as the share of the sky gives sand; with a deck's lumps and soft edges, popcorn
   that is thinner and grainier than the photograph. The cause: the photograph says how bright, not how much of the
   sky nor how high.
5. *The day's edge: pink, long shadows*: **in part.** Clouds have body there and shade each other (D1072's lift and
   lean is off for clouds with height). **No pink, and less gold than before**: most low cloud lies in other
   cloud's shade and takes the twilight's grey-blue.

**Not good enough besides.** On the move an open-cell field is drawn as a closed deck and its holes open when the
picture comes to rest (the cells' order is left out on the move: one read of the wind layer's fourth number would
give their share). In the test browser the moving picture close in is much blurred (the software card: P6).

**Tried and not kept.** The Earth's photograph with height (point 4). The old shapes taken out everywhere: the whole
Earth from 15,000 km then differed by one step in under 1 % of its dots (their faint outermost reach). Blending far
and near cloud before lighting did not by itself bring the moving picture down (1.23 before and after); leaving out
the fine shadow and the lumps in the band did (1.05, 1.15).

**For clouds in time.** `cloudSaid` is the one place where the picture's first layer is read for clouds with height:
blend two moments there. The second layer holds the wind's lines as the share of a round, which cannot be blended
between two moments: keep one moment's lines and blend the amounts. **For step 5.** A moon's or a ring's shadow on
clouds goes through the light `shadeCloud` is given, as for the ground; `cloudLit` is the clouds' own shade on each
other.

### D1081. Clouds with height: what the weather's picture says and how the scene draws it, behind a switch (24 December 2026)

**Why.** Step 3d, points 1 to 3: close in, an invented planet's clouds were flecks of one size without body, a
field of cloud ended like a block and borders showed steps.

**What** (behind the switch `mapmaker.globe.cloudHeight`, off here; with it off every picture is as before).
- **The weather's picture, for clouds with height**: 4,096 across (2,048 on lesser cards), two layers of four
  numbers. The first: how much low cloud, its form (heaps to deck), how thick the high sheet (storms' shields,
  towers' anvils), how high the low cloud's top. The second: where the place lies across the winds' lines (in
  65,536 parts), the wind's speed, how open the cells (cold air over a warmer sea). The winds' lines are the stream
  function of the mean wind and every storm's whirl (`flowField`): rows drawn along them bend round storms and break
  nowhere. The first layer is evened when made (five by five dots), the climate's numbers before that (single wet
  squares of its grid showed as square veils): no edge is as sharp as a dot, so nothing shows steps close in.
- **The scene** reads the picture in one place (`cloudSaid`; clouds in time blend two moments there) and draws,
  where a dot of the screen is under 0.45 to 0.9 of the clouds' height (the Earth: 3.6 to 7.2 km): **low cloud** by
  five sizes of lumps (13 km to 0.4 km), cloud where their sum stands over a level; a size too small for the
  screen's dots counts as chance, so a far field is a veil of its share and clouds come out one size after another
  (nothing flickers). Heaps in soft groups of 25 km with clear sea between, in rows along the wind; open cells
  (walls as wide as their middles); a deck closed, with seams. **The high sheet** at 1.4 of the height: a veil with
  soft lumps and strands along the wind, hiding what is under it where thick; a front's forward side is high cloud
  alone.
- **Height**: the eye's line meets the high sheet, then goes down to the low cloud's top (eight steps where it runs
  sideways), so a tower stands before what lies behind it. **Light**: every lump by its own slope; the high sheet
  and taller cloud toward the star shade lower cloud and the ground. D1072's lift and lean of a cloud's top, which
  stood in for height, now acts from afar alone.
- **The Earth**: its photograph stays the only source. Its cloud is thicker and thinner in soft lumps, the larger
  the stronger; a sheet where the country round is cloudy, sharply ending heaps where clouds stand alone.

**Checked.** With the switch off: the Earth's seven views and the made weather's three, the same dot for dot as
before this step. The globe's tests (119, two new: the winds' lines, the evened numbers). Pictures beside NASA's,
ten rounds.

**Tried and not kept.** Discs of one size (flat); one size of lumps stretched to the whole share (static); strands
by a wave (whorls like fingerprints); the wind as two numbers of 8 bits (rows lost in a storm's wind); the form by
the amounts (thin heaps came out half deck); edges by how fast the measure changes (thinned every lumpy sheet);
heaps gathered by the two largest sizes of lumps (packed grains from 2,500 km); open cells' walls as wide as the
field's share (a web of hairlines); a lump shaded by the top of its own cloud (blue specks in bright cloud).

### D1080. Clouds with height, the groundwork: what today's clouds cost, and their picture as a picture of layers (24 December 2026)

**Why.** Step 3d (the clouds' second round: their look close in, with height) needs more said of a place than
"how thick, what kind": two layers, how high, and which way the wind draws the rows. And the brief asks: measure
the cost before choosing how.

**Measured** (the test browser draws in software; 1,208 by 927 dots; ratios only). Today's clouds cost a moving
picture 200 to 330 ms of 760 to 950 (a third to a half more), a sharp one 80 to 400 ms (`kit/clouds/cloud-time.mjs`).
The same test twice on the same code differs by up to a seventh on one pair, so later marks are read from the
middle of four rounds, twice. One operation at every dot of a picture, in ms (a scratch program, the numbers kept
here): the clouds' picture read as today (`textureGrad`, eight-fold filtering) 88, drawn out as at a low angle 290
to 540; read at a level named (`textureLod`) 13, between two levels 23; one fetch 5; the strewn points of the fine
shapes (eight cells) 16, with the second nearest too 17; a place's longitude and latitude 13.

**So.** Today's cost is its two filtered reads, not its fine shapes: a plain read costs a sixth, a noise call the
same. Height by a short march through the picture (eight plain reads), shadows by a few reads toward the star and
five sizes of fine shapes fit within half again a sharp picture's time; the moving picture can keep to its time by
plain reads where it now takes filtered ones. No new picture is needed, so `all` stays at its 16.

**Done.** The clouds' picture is a picture of layers on the card (`sampler2DArray`): the Earth's photograph one
layer, an invented planet's weather one for now (two to come: low cloud and high, the tops' height, the wind's
rows). The scene reads layer 0 as before. One name stays one picture among a program's 16, and the next step (clouds
in time) can blend two moments as further layers of the same picture.

**Proved.** 14 stills (the Earth's own clouds and the made-up weather over it, 8,192 wide; from afar, 2,500 km,
410 km, low orbit) are the same dot for dot as before (`kit/air/same.py`). Type check, the globe's 118 tests, build.

### D1074. Step 3c on Windows: the check passed; the programs prepare as before, as far as its machines can tell (24 December 2026)

**Why.** The step's last mark: the Windows check `globe` passes, and no scene's program takes more than 0.3 s
longer to prepare than at run 51612161257 (before the step).

**Measured.** The check passed twice on the step's last state (runs 51644897095 and 51645510933; no drawing lost;
the eye at the day's setting, the meter 0.283 as before). To prepare the Earth's scene, an invented planet's, a hot
world's: before the step 1.2, 1.3, 1.7 s; at 18:04 with the day's edge already in the drawing (run 51640215721)
1.1, 1.3, 1.6 s; on the last state 1.5, 1.8, 2.2 s and, four minutes later, the same code 2.1, 2.6, 3.2 s. The
machines differ by more than the mark: the second run was ready after 8.9 s where the others were after 4.7 to
5.8. Set against each run's own "ready after", the scenes take the same share as before: the Earth's 0.25, 0.23,
then 0.26, 0.24; an invented planet's 0.27, 0.28, then 0.31, 0.29; a hot world's 0.35, 0.34, then 0.38, 0.36.

**Judged.** No slower for the Earth's scene; at most a tenth for an invented planet's and a hot world's (0.1 to
0.2 s on the first run's machine): within the mark. A judgement from shares, not a like-for-like reading: one run
cannot tell 0.3 s on these machines. The check was started twice on purpose for that (and once by mistake on a
state without the step, stopped at once: the push before it had been refused).

### D1073. Step 3c judged: the sheets, the proofs, the speed, and what falls short (24 December 2026)

**Why.** The step's mark: each kind of world beside a photograph of the nearest real one, the day's edge before
and now, the control room's seven again; the real planets dot for dot; no picture on the move a tenth slower.

**The sheets** (`docs/research/globe/overhaul/step3/air/`; made with `kit/air/`: `air-views.mjs` and its shot
lists, `tiles.py`, `sheet-kinds.sh`, `sheet-day-edge.sh`): `1-kinds.jpg`, `2-day-edge.jpg`, `3-seven.jpg`.

**Judged at full size, kind by kind.** Changed much: the gas giant (its own bands under a thin haze, equal to its
map; it opens as its photograph now), the hothouse (a closed cream deck, a little yellower than Venus's photograph,
no marks on it), a methane world (Titan's mustard-orange ball and bright ring against its star; an early Earth
khaki). Changed little, rightly: a Mars-like world (the blue rim gone, a pale haze at the limb and a band of dust
at the day's edge; grey, because this preset's ground is grey where Mars is rust), a desert planet (a little more
haze over dry land). As before: Earth-like, a red dwarf's world (tan and warm) and a hot blue star's (a deeper
blue): the star's colour was in the air already (D1065); thick air (10 bar: a pale sky-blue ball) and thin (0.1
bar: next to none). No two share one blue but the Earth-like and the desert planet, which have the Earth's air.

**Proved.** The real planets: 15 stills (Mars, Venus, Jupiter, Saturn, Neptune: lit, half lit, low orbit at the
day's edge) the same, dot for dot, before and now (`kit/air/same.py`, `shots-solar-same.json`). The Earth differs
only at the day's edge: a crescent at the rim of the lit Earth (5 % of the dots), the edge of the half Earth
(13 %), low orbit at the edge (35 %); and in the Moon's shadow. The app's own screenshots (`earth-views.mjs`,
`solar-views.mjs`) cannot prove it: the eye's opening there hangs on the view before and on the moment (Jupiter a
tenth dimmer, the Earth on the solar map a fifth brighter from one run to the next); their differences were looked
at one by one and lie at the day's edge. Type check, the globe's tests (115), `npm test`, the build.

**Speed** (`kit/air/air-time.mjs`: the app's speed test in the copy before and now, turn about; software, ratios
only; two runs). On the move, the mean of both runs: the Earth 1.07, 0.97, 0.99 (whole, station's height, looking
down); an own planet 1.00, 0.96, 0.95. Single readings scatter from 0.84 to 1.14, and the sharp picture of one
view read 0.81 in one run and 1.16 in the next: the measuring's own scatter here, larger than any change. The
change itself is a few sums a cloud's dot and one number more a frame; the air's tables are remade as before, only
when a planet's air changes.

**Tried and not kept.** Dust at 0.3 (D1066). The rough layer's light on a hothouse's deck (a bright orange rim,
D1072). The eclipse's sky by measure alone in the look (black, D1071).

**Not good enough, said plainly.** Clouds at the day's edge are gold and orange, not the photographs' pink, and
throw no long shadows on one another (they have no height yet: the clouds' second round). A dusty world's sunset
has no blue glow about its star. The hothouse's deck has no marks (Venus has faint ones). "Thick air white, then
tan" is not built: 10 bar of the Earth's gases is a pale blue by the rule. The sky beside an eclipse's corona is
dark (D1071). Dark steps: looked for, not found here, not tested on the user's own screen (D1072).

**Faults for others.** The Planet Studio has no control for methane, oxygen or argon: a methane world can be seen
only through the kit (`trialAir`). Quick Ice and Volcanic planets' photographs are still the Earth's blue
(`PHOTO_LATER`). The brief's link to the measured cross-sections (A&A) refused the reading (403).

### D1072. Clouds at the day's edge: lit where their tops stand, and by the side they show the eye (24 December 2026)

**Why.** Step 3c, the day's edge (idea 13). Photographs from orbit show the clouds of the day's edge gold, orange and
pink over a deck already in blue shade. Here they faded to grey and a dull brown: every cloud was lit as a level
sheet at one height, so at the edge it got a tenth of the light, and the sky's blue outweighed it.

**What** (`shadeCloud`, shaders.ts), both only where the star stands low (all of it under 5 degrees, none from 14.5:
by day a cloud's light is as it was, to the last bit, a test holds the weight):
1. **Its top's height.** A thick cloud's top stands high (to 1.8 times the clouds' height), a thin one's low (from
   0.4). The light and the star's setting are reckoned there: the high top's light has come through thinner air
   (paler, later), the low one's is deep orange and ends sooner.
2. **The side it shows.** A cloud layer is rough. Looked at flatly with the light (the star behind the eye), the eye
   sees the sides its bumps turn to the star, lit squarely; against the light, their shaded sides; straight down, as
   before. The side seen leans toward the eye by the bumps' slope squared (0.3: a slope of a half, a guess for a
   mixed sky) times the tangent of how flatly the eye looks, 45 degrees at most. Not for a hothouse's even deck
   (D1067): a haze has no bumps, and with them its far edge got a bright orange rim that Venus does not have.
With D1071's sky light past a cloud's own sunset: lit tops, then clouds in the twilight's blue, then night.

**Seen** (sheet 2, the Earth and an own planet, before and now beside photographs): with the light, the clouds of the
edge go cream, gold, orange, then blue-grey, where they were grey and brown; from afar a warm band along the edge;
against the light they are a little darker (their shaded sides). **Not as the photographs yet**: the pink is an
orange (the pink of photographs is red light on clouds with the blue sky's light strong on them, and a camera's
longer exposure; the eye here opens half-way, D1023, left as it is), and no cloud throws a long shadow on another
(clouds have no height in the picture: the clouds' second round).

**The air's own bands** (orange, white, light blue under deep blue): measured, not changed. Through a long lens they
are as wide and coloured as the photographs' (sheet 2); in a wide view they are a thin line because the air is thin:
100 km at 2,300 km is 2.5 degrees, 50 dots of 1,200 at a 62-degree lens. The ring of air against the star is there
from far enough (from 13 of the Earth's radii on; nearer, the air at the limb lies in the planet's shadow): 3 to 4
dots wide at 1,200, blue outside, white, red inside, brightest where the star stands behind it.

**Dark gradients' steps: looked for, not found.** Stills and the live view, the night's rim, the ground past the
day's edge, the corona, the sky by night, the eye at the look's and at the true sky's setting, enlarged 3 to 25 times
brighter: every dot wanders by one from its neighbour (the last picture's grain, FINAL_FS, is there in both paths),
no flat patch in the canvas (16-dot blocks counted), no band seen. Nothing was changed. **Not tested**: the user's
own card and screen. If steps show there, the mend to try is a grain of two throws instead of one in the last
picture (it changes every dot of every picture by one, so it was not done blind).

### D1071. The sky of a total eclipse is lit: a deep blue away from the corona; clouds past the day's edge get the twilight's light (24 December 2026)

**Why.** Step 3c, the day's edge (the plan's idea 13; "seen, not mended" since D444). In the Moon's shadow the air
was drawn with no light at all: the sky at totality black and full of stars, where it is a deep twilight blue. And a
cloud for which the star had set got no light from the sky either: black the moment the day ended for it.

**What.** `eclipseSky` (shaders.ts) with `ECLIPSE_SKY` (light.ts): in the shadow a share of the light scattered more
than once is left, for the air, the ground under it and the clouds. In true light two thousandths: by measure (the
sky overhead at totality is a ten-thousandth to a thousandth of the day's; the app's own pictures gave 3
ten-thousandths: the same place and lens at totality and a day before). In the look eight times that: its eye opens
8 stops at most where a real eye opens some 11 for such a sky, and by measure alone the sky stayed black (dots of 4,
5, 14 of 255 with the eye fully open). The horizon's glow comes by itself: the eye's line leaves the shadow there.
The sky's light on a cloud no longer stops at its own sunset (the table of that light fades through the twilight by
itself). Where no eclipse is and the star is up, nothing changes, to the last bit (the factor is exactly 1).

**Seen** (`step3/air/2-day-edge.jpg`, last row): looking up from the ground at totality the sky is a deep blue (15,
27, 69) with the look's stars in it; before, black. **Not mended, and why:** with the corona in the picture (the
app's own "From the ground", a lens of 3 degrees) the sky beside it is as dark as before. The eye's meter stays at
the corona's setting, as it stays shut before any bright face in the dark (D1024), and one setting cannot show a
corona and a sky a thousand times fainter; a photograph of the corona has a black sky too. Opening the eye there
would burn the corona out: a choice for the light's own step, not made here. The stars at totality are still the
look's many, not the few an eye sees.

**The guard's fingerprints renewed** (`test/fixtures/globe-light-fingerprints.json`, D1006): every frame carries
the new number (`look.eclSky`). Proven first that nothing else moved: with that number left out of the fingerprint,
all 188 matched the kept ones.

### D1070. Under the lamp no air hides the user's map (24 December 2026)

**Why.** "Your map" of a hothouse was a pale blue ball: half of 92 bar of air is still a wall. The lamp's looks
exist to show the user's map.

**What.** `mapAir` (air.ts): for the looks lit by a lamp the planet's air is first cut to the Earth's at most (its
clear air and its haze each), then halved as before. A thinner air stays as it is; the user's own Thickness and Haze
still multiply it. **Seen**: the hothouse's map through a thin blue rim (sheet 1).

### D1069. Methane's orange haze (24 December 2026)

**Why.** Idea 12: a world with much methane and no oxygen is orange (Titan; the early Earth of the models).

**What.** `methaneHaze` (air.ts): from a tenth as much methane as carbon dioxide, thick from a fifth (Arney and
others); none with oxygen (a thousandth of the air ends it) or with next to no methane (under a ten-thousandth of a
bar). Its depth: Titan's measured 4.5 in green, as one over the wavelength (Tomasko 2008), times the square root of
Titan's gravity over the planet's (a guess: it settles sooner under more; the early Earth of the models comes to a
third of Titan's). It lies twice as deep as the air (it is made high up). Its grains scatter 0.96, 0.87, 0.6 of the
light they meet in red, green and blue: within what is measured on Titan (0.95 to 0.97, 0.86 to 0.93, 0.6 to 0.85),
and of that range the choice that gives Titan's own orange here. **Tried and not kept**: 0.965, 0.9, 0.72 at one and
a half times the air's depth: a pale peach ball, khaki on the early Earth.
**A fault for the Planet area**: the Planet Studio has no control for methane, oxygen or argon, so no user can make
such a world there yet; the globe draws it when a planet's settings hold it (the kit's `trialAir` shows it).

### D1068. A gas giant in its own air, its bands in their own hue; it opens as photographed (24 December 2026)

**Why.** A quick gas giant was washed-out mauve under the Earth's blue air, and so still opened as its map.

**What.** The app tells the globe that the planet is a gas giant (`specOf`: `giant`). Its air is the app's own
Jupiter's, as deep against its size (`inventedAir`: the same column, scale height and top by the radius). Its map is
its cloud tops: kept as drawn (not darkened and turned as land under the Earth's photograph is: that made brown
bands mauve), level (no shade from heights), no sea, no dust, no deck. Off `PHOTO_LATER`: its photograph is its
map's equal (sheet 1 and the seven). Quick Ice and Volcanic stay on it (their ground is Map Studio's).

### D1067. A hothouse has a closed cream cloud deck (24 December 2026)

**Why.** A hothouse was a white ball: 92 bar of clear air. Venus is a closed deck, cream. The clouds' first round
left it: the app makes no weather where no rain falls.

**What.** `deckOver` (air.ts): where the ground is too hot for rain (the app's own line, 380 K), the planet's
settings give it cloud and its air is carbon dioxide's (from a half; under other air nothing here could make cloud
where no rain falls), a layer stands where the air has cooled to 300 K on its way up, closed if enough air is left
there (by the air's own lapse: Venus at a bar or so; a hot rock under one bar at thousandths of a bar: none). Drawn
as an even layer as closed as the settings say (the shader's `u_cloudCover`, which only made-up worlds read before),
with only the air above its top over it (a tenth of a bar, cold, shallow), and in that air what takes Venus's blue
(looked straight down on, 0.99, 0.96, 0.85 of red, green, blue come back; Venus's face is some 0.9, 0.85, 0.7).
With "Clouds" off the whole thick air is back (white). **A planet under a closed deck opens as its map**
(`photoFirst`): its photograph shows none of it. **Tried and not kept**: more of the blue-taker (0.78 back): lemon.
A deck under any air: the scorched preset, 386 K under one bar of nitrogen, got a half veil; step 3a's look of it stays.
**Not built**: the brief's "thick air white, then tan": thick clear gas scatters to white (the globe reckons that);
nothing in clear gas makes tan, so none is painted. Tan and cream come from dust and from the deck.

### D1066. Dust in the air of dry ground (24 December 2026)

**Why.** A dry windy world with Mars's air was clear where Mars is dusty.

**What.** The app reads the planet's bare dry ground from its own picture (`dryGround`: the share of its face that
is land neither green nor white, and its mean colour; a guess where plants are brown). `dustOf` (air.ts): an optical
depth of 0.15 where all the face is such ground (Mars: 0.15 in its clear season to 0.4; **tried and not kept**: 0.3,
which washed the ground's marks out as photographs of Mars do not), less as less is; only what is beyond the Earth's
tenth counts (the Earth's own haze, which every air here has, holds its dust already); none under air too thin to
lift it (a guess: from half a millibar, all of it from three). As deep as the air on a dry world, low where rain
washes it out. Its colour is the ground's: fine dust scatters far more than the ground it lies on reflects, by a
rule fitted on Mars's three colours (ground 0.33, 0.18, 0.07; dust 0.97, 0.91, 0.77). So grey rock gives grey dust:
the app's Mars-like planet is grey-brown, not red, and so is its haze. One haze goes to the renderer (the Earth's
own, the dust and methane's together, by their weight); `hazeH` is new in the air's settings.

### D1065. The clear air by what it is made of (24 December 2026)

**Why.** Step 3c (the plan's idea 12): every air was the Earth's blue, thicker or thinner by pressure and gravity alone.

**The brief's factors, checked** against the measurements it links (He and others 2021, table 2, at 532 nm, in
1e-27 cm²: carbon dioxide 13.3, oxygen 4.55, methane 11.3; nitrogen 5.30 by their table 1; argon 4.45 from Sneep
and Ubachs 2005, from memory). Against the Earth's air, molecule for molecule: **nitrogen 1.03, oxygen 0.89, carbon
dioxide 2.59, methane 2.20, argon 0.87** (the brief: 1.0, 0.9, 2.6, 2.2, 0.9: right to three hundredths). And all
the same blue: from 660 to 404 nm each grows 7.5 to 7.7 times. (The linked page of the measured CO2 refuses to be
read from here: not checked there.)

**What.** `airThickness` (new `src/globe3d/air.ts`): pressure over gravity and a mole's mass, times what the gases
scatter; the Earth exactly 1, Mars 0.027, Venus 170. `specOf` tells the globe the planet's gases; a quick planet's are
the Earth's. The Earth, the real planets and an Earth-like planet come out as before (tests). The cap of 40 stays
(all is white long before). **The star's colour** was in the air's light already (`u_sunE`, D1001): what clear air
scatters of it, blue against red, is 4.7 for the Sun, 1.8 under a red dwarf, 8 under a hot star (2.9 and 6.1 as the
eye takes it); nothing was to build, a test holds it. **The user's settings** (The air: on, Thickness, Haze, Sky's
colour) multiply or replace the new air as they did the old; kept looks hold only those settings, so nothing of a
kept look is lost or needs cleaning (`cleanLooks` untouched): a kept planet's photograph follows its air's causes,
as its colours follow the app's (D341).

### D1064. What a drawing costs the card on Windows: the clouds add 0.3 s; the hot world's 10 s is the check's own (24 December 2026)

**Why.** The step's marks: say what the clouds add to the time to be ready on Windows (an invented planet's under 4 s),
find the cause of a hot world's 10 s; and the main session's question: the Earth's scene was "prepared by the card"
after 5.3 and 6.7 s in the sky's two runs, where the light's had 1.7 and 1.9 s: whose is it?

**What.** The Windows check (`e2e/globe-direct3d.e2e.ts`) now also (1) compiles each scene program alone at its end,
as it is and with single parts left out ("to prepare, …"; a constant written into the text, so that no stored program
is reused); (2) notes when the view itself first asks for a kind's programs and first finds them prepared ("found
prepared by the view"); (3) makes an invented planet's weather and shows its clouds: the weather's own programs go
through Direct3D only here (the marks: its clouds are in the picture, as much of the sky as asked).

**Measured**, two runs (51591223039 before the switch, 51612161257 with everything on; both passed; the test machine
has no card: Direct3D in software). Ready after 5.6 and **4.9 s** (the light's runs 6.4 and 6.9, the sky's 5.7 and
6.7): no later than before. Each program alone: the Earth's scene 1.5 and 1.2 s (without the clouds' fine shapes 1.2
and 1.0), an invented planet's 1.8 and 1.3 s (1.5 and 1.1), a hot world's 2.3 and 1.7 s (without all of its heat 1.8
and 1.4), a hot world's air 0.2 s, the Earth's air 0.1 s. So **the clouds add 0.2 to 0.3 s to a scene's program**.
By the page's timer: the Earth's scene prepared after 1.8 and 2.1 s, **an invented planet's after 3.2 and 2.9 s**
(under 4), a hot world's after 10.4 and 8.8 s. **An invented planet's weather** (second run; a picture 2,048 dots
wide): reckoned after 3.4 s, its programs prepared after 4.8 s (so under a second and a half for them: nothing in
them is unrolled into minutes), its picture whole after 6.5 s; 64.6 % of the sky asked, 64.3 % drawn. The planet
itself shows as soon as before; its clouds come those seconds later.

**The Earth's 5.3 and 6.7 s** in the sky's runs: the second of them had the same program, to the letter, that read
1.8 s in the run after. The reading is the moment the page's timer gets its answer, and while the globe opens the
page is busy reading the pictures: in the two slow runs it comes with "ready after" (5.3 of 5.7 s, 6.7 of 6.7 s). So
it is not the program, the clouds' or anyone's: most likely the timer waits while the pictures are read (a guess as
to which; the sky's larger picture is among them). The globe is ready no later.

**The hot world's 10 s** is the check's way of counting, not the app's. Its program takes 1.7 to 2.3 s alone. The
check gives it to the card early (D1010, as the app does for a planet that may glow) and then draws another planet,
in software, seconds a picture: the card's answer waits behind those pictures, and the timer counts from the early
asking. The view found the hot kind prepared the moment it first asked (0.0 s). "Drawn 9.4 s after it was asked for"
is the flight to the night side, the eye settling in the dark and the check's pauses: in this container, where
programs are prepared at once, the same step took 10.7 s. Nothing to mend in the app. On a real card: not measured.

### D1063. After the graphics card lets go of the globe, the map is on it again (24 December 2026)

**Why.** Found by looking, while the Windows check was tried here: the test machine's card let go of the globe's
drawing, the globe was made again (D437), and in "Your map" it came back as the photograph's bare ground with no map
on it, until the map was changed. On a user's computer the same follows a driver's reset or a laptop changing cards.

**Cause.** The app remembered that the map's picture had been given to the globe (`flat.base` in
`src/ui/globe-state.ts`) and gave it only when the map changed; the new globe had never had it.

**What.** When the card lets go, what is remembered of the map's pictures is forgotten with the drawing (and the
drawers' kept ground let go): the globe made again is given them anew. An own planet's ground, relief and weather
were given anew already (tried: its clouds are back after the same).

**Checked** in the test browser, the card made to let go (`WEBGL_lose_context`): before the mend the Earth came back
without its map, with it the map is there (pictures: `step3/8-card-reset.jpg`); an own planet as photographed comes
back with its ground and clouds, the same picture.

### D1062. Own planets' clouds in the app: switched on; a planet with weather opens as photographed (24 December 2026)

**Why.** The step's last change: until here the clouds were built behind a switch that was off (`OWN_CLOUDS_DEFAULT`),
so that every state on the branch was sound for the sky's session beside it.

**What.** (1) **The switch is on.** An own planet with air has its weather in "Photo" (and the two other looks lit by
its star): made when its globe opens (its numbers in slices of the app's own thread, its picture in strips on the
card: the planet shows without clouds for a moment, then with them), kept on the card with its other pictures, made
again for another month of its year. Its shadows fall on the ground.
(2) **The Look panel** has for such a planet the section the Earth has: "Clouds" (on and off), "Amount", "Clouds'
shadows"; a kept look holds the three. **A look kept before** stays without clouds: its ground clear, as it was kept
(`cleanLooks`). "Your map" and the other looks lit by a lamp never show clouds.
(3) **Opens as photographed** (`photoFirst`, D1013's rule widened as its entry said): a planet with nothing drawn on
it where the photograph has what its map has not: weather of its own, a ground that may glow, or no air. So every
kind of the Planet Studio's but the scorched one (too hot for clouds of water, not hot enough to glow: as before),
and a quick planet **but for three kinds** (`PHOTO_LATER`): an Ice planet and a Volcanic one, whose land by the climate
models (the photograph's ground, D169) is dark rock where their map has ice or red ground, so the planet's kind is
lost in the photograph; and a gas giant, which has no weather made here and is washed out under the Earth's blue air
until it has air of its own (the step's third part). They open as "Your map", as before; so does a planet whose
clouds are set to none, and a map that is no planet. A planet with anything drawn on it, or with a look chosen for
it, opens as it did.

**Seen** (the test browser; `step3/`). The control room's seven in both looks and as they open (`3-seven.jpg`):
Earth-like, Hot desert and the Planet Studio's planet open as photographed, the richer picture; the Barren moon as
before; Ice, Volcanic and the gas giant stay with their map (their photograph is on the sheet). By kind
(`2-kinds.jpg`): Earth-like, ocean, desert (clear over its dry land), frozen (white on white, swirls faint), one
face to its star (the shield under the star), a slow turner (no belts), one turning the other way, thin air (veils),
no air (none). Close (`6-own-close.jpg`): low orbit, 2,500 km down, the day's edge, the panel.
**Dot for dot** (`kit/earth-views.mjs`, `solar-views.mjs`, the camera "Everything visible", against a copy of the app
without this step): the Earth from afar, its Moon, eclipses and night, and the real planets, 27 views, are the same
dot for dot; the two views of the Earth close in differ, as meant (D1061); the galaxy far out differs by the galaxy
area's own change since (the same build draws it the same twice).
**Speed** (software, ratios only; `kit/clouds/cloud-time.mjs`): an own planet's picture with its clouds takes 0.86 to
1.17 times the Earth's with its own, view for view (readings wander by a tenth; what the clouds alone cost is too small
there to split finer).
**Not checked**: a real card (how long the 8,192 picture takes there is a guess: a second or two on a good card,
longer where every frame comes late). **Tests**: `test/globe3d-weather.test.ts`, `test/globe3d-invented.test.ts`.

### D1061. Clouds close in: fine shapes made on the card as the picture is drawn; the Earth's too (24 December 2026)

**Why.** From 2,500 km straight down the trial's clouds were soft blobs out of focus, and the real Earth's own are
blocks and blur from 410 km: a cloud picture has a dot of 5 to 10 km, and a screen dot there is under 1 km.

**What.** (1) **A wider picture**: an invented planet's weather is made 8,192 dots wide where the card takes pictures
of 16,384 (a dot 4.9 km on a planet the Earth's size; 89 MB on the card with its smaller copies), else 4,096, else
2,048 (`cloudPictureWidth`); in strips while the globe is drawn, as many rows a frame as keep its pace.
(2) **Fine shapes** (`cloudFine`, `shaders.ts`; no picture read, so no program reads more pictures than before):
points strewn by lot through the planet's body, a soft dome about each, in three sizes (the largest a little over a
dot of the picture, each next one 2.4 times smaller). By the picture's second number: **a sheet** is thick and thin
in soft lumps; **a deck** a pavement of soft cells with thin dark cracks; **heaps** stand as single clouds, as much
of the sky as the picture says and no more. They fade in as a screen dot gets smaller than a third of a cell (with
the wide picture from about 2,500 km down) and are gone from afar: there the picture alone, as before.
(3) **Their light**: a cloud is lit by its own slopes (thicker is higher: toward the star its lit side, away from it
its shaded side), and a made cloud's body goes from a thin veil one sees the sea through to a bright tower (0.66 to
1 of the cloud's white by its thickness; the Earth's photograph keeps its 0.75 to 1). Shadows on the ground by the
same fine shapes.
(4) **The Earth's own clouds** (its photograph says nothing of kinds): thick cloud keeps a lumpy top, thin cloud
breaks into single lumps with clear sea between, where the photograph has only a blur. From afar the Earth is dot
for dot as it was (D1062).
(5) **On the move** (a quick picture) the largest lumps alone and no fine shadows; the sharp picture has them whole.

**Measured.** Speed in the test browser (software, ratios only; `kit/light/light-time.mjs`, the Earth before and
now): a quick picture 1.02 (whole), 1.07 (the Station's height), 1.09 (straight down) times what it took, a sharp one
0.97, 1.03, 1.15; before (5) a quick picture straight down took 1.34 times. On Windows: D1064.

**Tried and not kept.** Four forms before this one: smoothed noise in worms (soft, no single clouds); round puffs each
by its own lot (confetti, all of one size); cells summed and cut at one level (cobblestones); a tile of small shapes
in a picture of its own (a 17th picture where everything is drawn at once: over D437's 16). For the Earth: the
sheet's lumps on all of its clouds (a cracked mosaic over every deck: `step3/4-earth-near.jpg` has what is kept).

**Not good enough, said plainly** (`step3/5-near.jpg`, beside NASA's satellite pictures of the same places at the same
scale). The made-up weather is picked out at a glance close in. From 410 km its heaps are flecks of much one size
strewn evenly, where the real sea has streets of tiny clouds, bright solid clusters and wide clear water; from
2,500 km its tropics are a curdled mass where the Earth has lines and clusters, and a storm's band is brushed fur
where the real one is a solid front with a field of open cells behind it; nowhere has a cloud a body, or a shadow
beside it. The Earth's own gain close in is real but modest. What it would take: cloud with height (layers, or a
short march through a slab) and sizes over a wider range.

### D1060. An invented planet's own weather, made into a cloud picture on the card (24 December 2026)

**Why.** Step 3 of the overhaul, its first part: clouds on the user's own planets, as good to look at as the Earth's
(`step3/BRIEF.md`). The trial's recipe was the start; what it fell short in is named in the brief.

**What.** Three files of the globe's own, and one of the app's.
(1) `src/globe3d/weather.ts`, numbers only: **how much cloud and where** (the rule of BRIEF.md section 3 on the planet's
own months: rain against what its air holds, cool seas, sinking air; then as much of it as the planet's own cloud
setting asks, by one power on the clear share); **its circulation** (storm belts between its cells; a storm's size by
the Rossby radius: its turning, gravity and air; as many storms as go round a belt; none on a slow turner); **its storms
by lot** (the same for the same planet), their winds, and the air traced back through them in sixteen steps: that
draws the fronts' spirals. **By kind**: a world with one face to its star has a thick shield of cloud about the point
under the star, 40 degrees out, and clearer skies from the day's edge over the night side (`ONE_FACE`: as such worlds'
climate models have it, not measured anywhere); thin air holds thin cloud (`thinAir`: by the square root of the
pressure under half a bar; Mars's air gives veils one sees the ground through).
(2) `src/globe3d/weather-gl.ts`: the card makes the picture from that (three goes: each kind's measure, the share of
places above each value by latitude, the picture), **two numbers a place: how thick (R), and of what kind (G: 0 a
sheet, a half heaps, 1 a deck)**. Sheets in the storm belts, drawn out along the traced air and frayed at their
edges; towers in clusters along the rain's line and over warm wet land, their anvils thin downwind; heaps over the
open sea in fields with clear seas between, in flowers and open rings where cold air runs over warmer sea; decks over
cool seas under sinking air; flat sheets where it freezes. **Every kind follows the curve of the Earth's own cloud
picture** (how much of the sky is how thick), so the weather is as heavy as the Earth's: measured by 10 degrees of
latitude against that picture (`kit/clouds/earth-spec.ts`, the Earth's own climate in): mean thickness 0.200 (the
Earth's 0.214), thicker than 0.05 on 59.4 % (59.1), than 0.3 on 27.8 % (31.3), than 0.6 on 7.8 % (10.3).
(3) The scene (`shaders.ts`): the invented planets' programs read the clouds' picture (**11 and 13 pictures of 16**;
the Earth's 14, a real planet's 8, everything 16, as before); a frame says `cloudsMade` (the Earth's and the real
planets' frames are key for key as they were).
(4) `src/ui/globe-weather.ts`: the app hands the globe the planet's climate from the Planet Studio's own products
(`temperature`, `climate`: read, not changed); a quick planet's from the same models on its own heights (D169).
No weather without air (under 0.001 bar), with a cloud setting of nought, on ground hotter than 380 K, on a barren
moon or a gas giant. The picture is made for the month of the date shown; a still and a film wait for it.

**Measured.** Reckoning in the app's own thread: 70 ms to prepare, 650 ms in 36 slices of 40 ms at most. Cover asked
64.5 %, drawn 64.4. The card's part in the test browser (software): 23 s at 4,096 dots wide; **a real card's is not
known**. **Tests**: `test/globe3d-weather.test.ts` (eleven), the shader test's counts.

**Tried and not kept.** Worms of smoothed noise for the fronts (even brush strokes, the trial's fault). Towers as
billows alone (small dots: the great clusters went). Heaps at half the Earth's thickness with thin poles (measured:
mean 0.105 against 0.214; from afar a planet looked dusted, not clouded).

### D1052. The sky's third round in place: what is better, what still falls short (24 December 2026)

**Why.** The third round's six points (threads for billows, mottled light, bright clouds of stars, a whiter middle,
Carina and the rift's north, the Coalsack), each with a number to reach. In the evening the user asked all running
work to be finished (usage): the try in hand was finished, what is better than the second round is kept, and what
still falls short stands here as open.

**What.** `data/globe/` holds the sky the maker makes now (D1049 to D1051 and one rule more, below): 4.16 MB together
(the glow 2.50, the faint stars 1.56, the bright stars' two runs 0.05 and 0.04; the real ones' file is the same byte
for byte); three new sums in the data list's `globe-sky`. The whole build: **562 s on four processors** (609 before).
**The old lists' clouds bring hardly any dust of their own** (`KNOWN_RULES`: `old` 0.15 → 0.03, `crowdOld` 0.1 → 0,
`denseOld` 0.5 → 1). Measured, not reasoned: the band in cells of 10° by 3°, the dimming still needed there (the
model without known clouds over the sky before) fitted to the three kinds of listed cloud: a clump a square degree
needs 0.93, an atlas cloud without clump 0.45, **a cloud of the old lists −0.10: nothing** (explained 0.61). They are
the small dark things seen by eye; the wide dimming belongs to the atlas's clouds standing at the same places.

**Measured** (the whole sky, `round3/kit/marks.py`, whose head says how each is taken; ours over the sky before):

| Mark | To reach | Second round | Now |
|---|---|---|---|
| The band's light in 90 boxes within 0.75 to 1.33 | 85 | 77 | **81** |
| Carina's plane (l −60° to −80°, b −1.5° to −5°) | 0.8 or more | 0.52 | **0.69** |
| North of the rift (l 20° to 40°, b 1.5° to 5°) | 1.33 or less | 2.11 | **1.53** |
| The Coalsack over the band beside it (the sky before: 0.66) | 0.55 to 0.70 | 0.67 | 0.68 |
| The middle's colour in six regions: red over green | close | ×1.02 to 1.14 | **×0.97 to 1.05** |
| The same: blue over green | close | ×0.87 to 1.10 | **×0.96 to 1.07** |
| Unevenness between the clouds at 1/3°, 2/3°, 4/3°: the band | 0.7 to 1.4 | 0.77, 0.91, 0.93 | 0.94, 0.89, 0.83 |
| The same away from the middle | 0.7 to 1.4 | 0.65, 0.80, 0.84 | **0.89, 0.88, 0.81** |
| The glow's mean over the sky (the sky before 0.01374) | 0.0137 to 0.0143 | 0.01415 | 0.01409 |

The nine boxes still off: the far side at l 140° to 160° (1.92 in the lane, 1.50 south of it: too bright); Cygnus's
north (0.71, 0.66); just north of the lane at l 20° to 40° (1.53), 0° to 20° (1.36) and −20° to −40° (1.34); Carina
(0.67 in the lane, 0.69 south of it). The Coalsack was within its mark by this measure already; nothing was done for it.
**Kept, measured again**: 400,417 stars to magnitude 10 (9,239 to 6.5); no seam (the light's step across it 0.003
in its logarithm; between any two neighbouring columns 0.010) and no pinch (round the rows nearest each pole the
light varies by 0.007); sharp through a lens of 12° (finer than the second round, no blocks); the picture on the
card the same size and 442 more star points of 400,000; the maker's form as it was (`new Sky(galaxy, place)`,
`glowToward`, `stars`). **Not measured again**: a frame's time (nothing of the drawing changed).

**Pictures**: `docs/research/globe/overhaul/step4/round3/`, five sheets (`kit/sheets.py`): the middle at the usual and
a wide lens (1), above the middle and south of the lane through a lens twice as long (2), the rift and Carina (3), each
as three skies side by side (the sky before, the second round, now), and the sky now beside a photograph (4; ESO/S.
Brunier, to judge by only, as D1048). They are drawn by the kit as the app's eye camera shows the sky in the dark
(the globe's own film and star spots), not photographed in three copies of the app as the second round's were;
sheet 5 is the sky now photographed in the app itself (the middle, low orbit over the night side): the same sky.

**By my eye, strictly.** Better than the second round: the dark clouds are flecks, threads and veils and no longer
ink blots; the light between them is mottled; the middle is whiter and a little rose, no longer brown; the rift has
its dark mass north of the lane. **Still plainly the made sky beside the sky before and the photograph**: (1) the
far dark lane is an even bar where the real one is ragged masses; (2) the small flecks are many and alike ("pepper"),
and the darkest masses stand where the lists are crowded, not where the real clouds are darkest (the list has no
darkness); (3) **no bright clouds of stars**: not built. Found on the way: where they stand our boxes are the dim
ones (Cygnus's north 0.66 to 0.71, Scutum south of the lane 0.78, Carina 0.67 to 0.69, Vela's south 0.76). Two causes
to try later: the Local Arm seen along its length is too weak and short in the model (Cygnus, Vela), and the dust by
lot knows nothing of the real windows (Scutum, Sagittarius, Norma: their places are in Wikidata); (4) Carina and the
rift's north, below.

**Tried and not kept** (Carina and the rift's north; each one whole band at 4 dots a degree, the 90 boxes counted;
the kept rule gives 83 there). No dust between the listed clouds: 73. That and heavier clumps: 78. All listed clouds
within 0.8 kpc: 72 (the rift's north 1.17, but the lane 0.5 to 0.6). Within 1.2 kpc: 76. Clouds taken to stand lower, so nearer: 78.
The great clouds nearer the wider they spread on the sky: 77 and 79. Narrower veils with it: 78, 76. More dust
between, lighter clumps: 78, 75. The dust between nearer: 79. The arms' lanes of gas 0.3 kpc inward of their stars:
76 against 82. **The cause stands: the list has no distances.** Wikidata gives one for 8 dark nebulae and some
1,600 mostly far radio clouds, and of the glowing clouds' 135 several are plainly wrong; nothing in the catalogue
(spread in latitude, a cloud's spread, its count of clumps) and nothing in the model (the gas along the line) tells
Aquila's near clouds from Carina's far ones.

**Checked**: the type check; all 2,590 tests, with the branch and the joined copy taken in; the build; the new sky in the app itself, in the test
browser at the user's window (sheet 5: the middle and low orbit over the night side; Carina looked at too).
**The Windows check `globe`**, once (run 51674010718, 21:56 UTC, on the sky together with step 3d's work of the
same branch): **passed**, no drawing lost, the meter 0.283 as before. **But the scenes' programs took far longer to
prepare there**: the Earth's 6.1 s, an invented planet's 6.5 s, a hot world's 7.1 s (1.5, 1.8, 2.2 s at the last
check, D1074); ready after 11.8 s (4.7 to 8.9 before). Between the two checks the scene's programs were changed by
step 3d's two commits alone (clouds with height, behind their switch); the sky's picture has the size it had and
is read with the other pictures in 1.5 s. Not the sky's, not mended here, told to the main session. **For that
reason the sky is not pushed into the joined copy by this session**: it would carry step 3d's slower programs in
before their own Windows check. `claude/globe` holds the sky with the joined copy taken in and every check passed;
the join is the main session's to make (or step 3d's, with its own).

### D1051. The glow's own colour: what is left when the bright stars stand alone; the dust's reddening; a whiter bulge (24 December 2026)

**Why.** The middle was warmer and browner than the real one (red over green 2 to 14 % high by region, blue over
green up to 13 % low), and along the dusty plane the glow had a lilac tint.

**What** (`sky-maker.ts`). (1) **The glow takes the colour of the stars truly left in it.** The stars to magnitude 10
are drawn as points, and they are each kind's brightest: of the young stars the hot blue ones, of the old the red
giants. What is left for the glow near the eye is the faint yellow and orange dwarfs of either kind; only far off is
it the whole kind's colour. Two tables beside the shares of light (`tintYoung`, `tintOld`: the colour of the stars
fainter than a magnitude, against the whole kind's), from the same count of stars by brightness and each
brightness's temperature (`OLD_TEFF` new: giants, the clump, the turn-off, dwarfs; round numbers). (2) **The dust
reddens by the textbooks' law** (Cardelli, Clayton and Mathis 1989, read through the picture's three colours: 0.84,
1, 1.32; the red set to 0.80 by the fit below): `DUST_COLOUR` was 0.74, 1, 1.24. (3) **The bulge's light is no
single glowing body's**: red giants give most of its red, yellow-white dwarfs most of its blue, so it has less green:
`BULGE_COLOUR` 1.283, 0.927, 0.958 (before: 1.27, 0.94, 0.80), set by the same fit.

**Measured** (six regions about the middle, ours over the sky before; a coarse run for each try, then the whole sky):
the mean miss in red over green 9.5 % → 2.3 %, in blue over green 6.8 % → 3.7 %; by region in D1052's table. The
fit is of three numbers for the whole sky, none for a place. **Not cured: the tint along the dusty lane away from
the middle.** Blue over green in the lane (b ±1.5°), box by box round the sky, is 1.12 times the sky before's on the
mean (1.16 before), up to 1.38 at l 20° to 60° and on the far side; red over green there is now a little low (0.95).

**Tried and not kept**: the tints alone (red 8 % off); the law's own red 0.84 with the old bulge (the lane 9 % too
little red, the bulge 15 % too little blue); a bluer inner disc as well (no better: 2.7 and 4.0 against 2.2 and 4.2).

### D1050. The thin dust is uneven on the sky: sheets stretch by stretch (24 December 2026)

**Why.** Between the clouds the glow was smooth where the real one is mottled all over; grain laid over a picture
is not allowed (D194). The cause the maker lacked: thin gas is no even haze, it stands in sheets and shreds of every
size.

**What** (`sky-maker.ts`: `sheetsToward`, `unevenAt`). The way outward is taken in 13 stretches, each 1.6 times the
one before, from 0.04 kpc. Each stretch holds its share of the thin dust by lot, uneven over the sky at every size
from 0.16 kpc (at the stretch's own distance) down to two dots of the picture, **as uneven at small sizes as at
large ones** (`THIN_GAIN` 1, `THIN_ROUGH` 0.45). Near sheets give wide soft shapes, far ones fine ones; the dust's
sum is as before.

**Measured**: the light's unevenness between the clouds, D1052's table: away from the middle 0.65 → 0.89 of the sky
before's at 1/3°. Above the middle (a part at full size, `round3/kit/pcmp.py`) the middle half of the light's
unevenness is 0.82, 0.87, 0.86 of the sky before's at 1/3°, 2/3°, 4/3° (the second round: 0.61, 0.77, 0.97).
**One difference stays, by design**: far from the band the sky before's glow holds its own faint stars as grain (0.07
to 0.10 at 1/3°); ours has none there: its stars to magnitude 10 are points and the rest is smooth light.

**Tried and not kept**: small sizes weaker than large (`THIN_GAIN` 0.83: the bulk too smooth at 1/3°, 0.6 of the
sky before's); waves as fine as one dot (a speckle that reads as grain).

### D1049. Clouds whose gas has run together: threads, sheets and small dense cores in thin veils (24 December 2026)

**Why.** The second round's clouds were billows: soft round masses. Real dark clouds are bundles of threads, sheets
seen from the side, small dense cores in wide thin veils: a stirred gas does not stay in billows, its streams run
together.

**What** (`sky-clouds.ts`, `sky-known.ts`). **Each cloud is worked out as a picture of its own**, in its own frame,
before the maker looks through it. Its gas starts as the blots' sum, massed unevenly by lot; three quarters stay
where they stood as a mottled veil (`veil` 0.75); the rest is carried along the slope of waves drawn by lot (`gather`
0.6, the longest wave the cloud's own size, five sizes), each bit whole, so no dust is made or lost: where streams
meet stands a sheet or a thread, where threads meet a core. **Over the real sky**: the lists name a dark
thread piece by piece, so the dense share of each listed place's dust (`dense`) is laid along the shortest tree
that joins the listed places nearer than `link` 0.9° (`strand` wide): the real threads appear where their pieces are
listed (Rho Ophiuchi's streamer, sheet 2).

**Measured**: with D1050, the table of D1052 and the sheets.

**Tried and not kept**: stronger, longer gathering (`gather` 0.8, waves twice the cloud's size: hair-thin straight
lines all over); joining places only within 0.6° (no gain); fewer, larger far clouds (`size` 0.07, `clouds` 1.4:
the lane more of a bar).

### D1048. The richer sky in place, judged by its pictures; what still falls short (24 December 2026)

**Why.** The second round's mark: at the globe's usual lens and a wide one, the middle and the dim stretches as rich as
the sky before, the same views side by side; and nothing the first sky did well lost.

**What.** `data/globe/` holds the sky the maker makes now (D1045 to D1047): 3.6 MB together (4.1 before; the glow
1.90, the faint stars 1.56, the bright stars' two runs 0.05 and 0.04, the real ones' unchanged); the data list's
entry `globe-sky` names the new list of facts and all six sums. The whole build: **609 s on four processors** (the
stars 34 s). **Pictures**: `docs/research/globe/overhaul/step4/round2/`, sheets 1 to 12: the first round's eight in
three columns (the sky before, D1042's, now), round the band (9), wide and close (10), each Magellanic Cloud (11),
beside a photograph of the real night sky (12; ESO/S. Brunier, Creative Commons Attribution 4.0, credited on the
sheet, to judge by only: its terms in the kit's `README.md`).
**Kept from the first round, measured again**: 400,007 stars to magnitude 10 (9,271 to 6.5; the real sky has some
9,100); the real constellations (24 named stars within 0.007° of the list's places) and an invented world's own; no
seam, no pinch (sheet 2); sharp through the long lenses (sheet 5); the glow's mean over the sky 0.01415 (the sky before
0.01374, D1042's 0.01391); the same picture size on the card and 2.8 % fewer star points, so no more memory; a
frame's time in the test browser (software drawing; D1042's sky and the new one twice each in turn) the same within
its noise (the whole Earth 0.42 to 0.58 s quick, 0.57 to 0.77 s sharp, either way); nothing that needs a licence.
**Better than D1042, by my eye and by the numbers**: the middle (sheet 1: a ragged lane, clouds rising above it where
the real ones stand, rose and orange where the bulge shows through dust); the wide view (the band broken all the way
along); low orbit (sheet 4: no longer a grey column); the Magellanic Clouds (sheet 11); the band's light in boxes of
20° by 3° to 7° round the whole sky lies between 0.75 and 1.33 times the sky before's in 77 boxes of 90 (D1042's in
56). The farthest off: Carina's plane 0.52; north of the rift at l 20° to 40° 2.1 (the real rift is darker higher up).
**Still short of the sky before, said plainly.** (1) **Toward Carina** (sheet 9, last row; sheet 4's orbit) ours has
about half the real light just south of the plane: the catalogue's clouds there stand far off in the real sky, behind
much of the light, and by our rule (no distances in the list) they stand near. (2) **No bright star clouds**: in the
dim stretches (Cygnus, Vela) ours has the right light on the whole but evenly, where the real band has bright clouds
of stars between its dark ones; so it looks dimmer than it measures. (3) **Billows, not threads**: the real dark
clouds are fine threads and wisps (sheet 10, last row); ours are soft-edged masses at the same places. (4) Between
its clouds the glow is smooth where the real one is mottled (no grain is laid over it: the rule). (5) The real
middle is whiter with pink; ours is warmer. Whether it is "the better sky" is the user's to say: beside the
photograph (sheet 12) it is plainly the simpler one; beside the first round's it is the richer one in every view.
**For step 7** (a place in the user's own galaxy): the maker's form is as it was (`new Sky(galaxy, place)`,
`glowToward`, `stars`); a place's known clouds are optional (`sunsPlace(knownSky(list))`). **A place with clouds by
lot only has a much clearer view than the Sun's**: its middle is two to four times brighter north of the lane (the
Sun stands among near cloud complexes that the lot does not give so crowded); the scale would want setting there.
**Checked**: the type check; all 2,523 tests (the sky's thirteen; three new: a cloud's dust through dots of any size,
the list and what the maker is told, the great dark clouds where the real ones stand; the one on reddening now looks
beside the lane's darkest, where the bulge shows through); the build; the three copies of the app in the test browser
at 1,916 × 1,118, every view on the sheets. **The Windows check `globe`**, once (18:04 UTC): passed; ready after 4.7 s
(6.7 with the first sky), no drawing lost, the Earth's scene prepared by the card after 4.6 s (6.7).

### D1047. The light behind the dust: a compact bulge, the real sky's pink clouds, the Magellanic Clouds as ragged bodies (24 December 2026)

**Why.** Gold alone, a grey column from orbit, the Clouds a grey bar (the main session's list); and with dust as
clouds the levels of D1040 no longer held.

**What.** The bulge is more compact and brighter in its middle (half-lengths 1.0, 0.62 and 0.46 kpc, its middle 46
times the disc's light at the Sun; 1.6, 0.62, 0.52 and 15 before): the light falls off above and below the lane as
the sky before's does. Old stars crowd along the arms (0.8 more in an arm's middle) and the young ones follow the gas
layer, uneven by lot: the band's light swells and falls round the sky. Pink clouds: 1,700 by lot through the disc,
and **the real sky's 504 catalogued ones at their places**, as bright as their listed magnitude seen through our own
dust, or faint by lot where none is listed. The Magellanic Clouds: a ragged body with a bar, blue patches where young
stars crowd and pink knots, full of stars; the small one a wedge. Colours: the old stars' light reddened by the dust
it passes (rose and orange through the bulge's clouds, brown at the clouds' edges), bluer where young stars crowd.
**Measured** against the sky before in boxes (never by place: the same numbers for the whole sky): the middle's
boxes, 12° by 2.5° to 7°, before/now (× 1,000): 207/217 and 199/194 just south of the lane at l 0° to 12°, 136/93 and
166/129 at l 0° to −12° (too dark there: a cloud by lot), 116/155 and 89/109 at l 12° to 24° (too bright). The band's colour by
longitude follows the sky before's closely. The whole sky's mean: 0.01415 (0.01374 before; the scale `GLOW_UNIT` left
as D1040 set it).
**Tried and not kept**: more young stars' light (2.2 to 3.2 times in the arms: the glow is set at the Sun, so nothing
moves; left at 3.2); a longer bar (it lit l 12 to 24 half again too bright).

### D1046. The real sky's dark clouds about the Sun: places from Wikidata; width, darkness and distance by rule (24 December 2026)

**Why.** "Facts may be used, pictures never": the great near dust clouds of the real sky should stand where they
do (the rift, Ophiuchus, the Coalsack, Taurus), from a source whose terms allow a sold app.

**What.** `scripts/fetch-sky-clouds.mjs` asks Wikidata's query service for every catalogued dark cloud and cloud of
glowing gas with its place: `scripts/sky-near-clouds.json`, 7,128 dark clouds (2,791 dense clumps of Dobashi and
others' atlas of 2005, each with the cloud it belongs to; 1,457 atlas clouds with no clump named; 2,880 of the older
lists made by eye) and 504 glowing ones. **The terms** (https://www.wikidata.org/wiki/Wikidata:Licensing, read 24
December 2026): "All structured data (i.e. the main, Property, Lexeme, and EntitySchema namespaces) is released into
the public domain under Creative Commons Zero." A reading, not a lawyer's word. **The list has no sizes and no
darkness, and distances for few**: `src/globe3d/sky-known.ts` sets them by rule (`knownSky`), and the maker takes the
result as the place's known clouds (`sunsPlace(known)`); nearer than 2 kpc no cloud is then placed by lot.
**The rule, and how it was found.** The sky before's dimming (its light against ours with no dust) was laid against
the catalogue in boxes of 6° round the whole band: optical depth = 0.18 + 1.00 × clumps + 0.48 × atlas clouds with
no clump + 0.16 × older lists' clouds, a square degree (correlation 0.80); and the depth for one clump a square degree
is about the same at every latitude from 2° to 18°. So **the catalogue's clumps carry the dust themselves**: each
brings the same dust (1.6 optical depth × square degrees) as one soft blot twice as wide as the way to its third
neighbour (1.8° to 2.6°), crowded clumps running together into one dark cloud whose fine shapes are the maker's, by
lot; an atlas cloud with no clump a quarter of that; an older list's cloud 0.15, never deeper than 0.5. Between them
the thin dust near the Sun is as thick as the listed clouds stand close (0.6 optical depth where one clump stands a
square degree, evened over 3°, within 1.5 kpc). A cloud of six clumps or more (96 of them) is drawn out along the
line its clumps stand in. Distance: 60 pc from the plane, so 0.06 kpc / |sin b|, between 0.12 and 2.5 kpc.
Ours, fitted the same way: 0.19 + 0.67 × clumps + 0.44 + 0.43 (correlation 0.83).
**Tests**: the Aquila rift's side of the band is darker than the other, Ophiuchus darker than its mirror place, the
Coalsack darker than the band beside it (0.75 of it; the real one 0.62: fainter than the real); the same every time.
**Tried and not kept** (each looked at in the middle at full size beside the sky before): a hard edge at a depth
(cut-out shapes); veins and threads laid along a cloud's way (read as drawn); a width for each cloud by its count of
clumps; small dense hearts in every clump and strands between a cloud's clumps (fields of round specks); hearts
only for near clouds; the older lists' clouds as small dark blots (specks) or left out (poorer); atlas clouds as wide
sheets (grey veils); veils 3.5 times the neighbour's way, to 5° (hazier, the rift no darker); a first map of thin
dust by direction, fitted with all latitudes lumped (the wrong shape: it took Carina's light); more thin dust where
clumps crowd (1.0 for 0.6: the rift a little darker, the middle's south too dark).
**Not mended**: toward Carina the catalogue's clouds stand far off (2 to 3 kpc, behind much of the light); with no
distances in the list they are drawn near, and the band there keeps half its real light (D1048).

### D1045. The dust is a thin layer and clouds, each cloud a thing of its own before the light behind it (24 December 2026)

**Why.** The first sky's dust was one layer, uneven by lot: one lane, the glow airbrushed beside it, and near clouds
as separate flecks. The real band is cut by clouds of every size hanging together in complexes.

**What.** `src/globe3d/sky-clouds.ts` (`Clouds`): a cloud is a handful of soft blots at one distance; its optical
depth is uneven as gas stirred at every size is, in nine sizes of wave (the longest three times a blot's radius, each
size 0.7 as strong as the one before), read on a ball about the eye, so that a cloud holds the same dust through
small dots and through large ones (tested: within a fifth from 96 dots across to 12); where it is thicker than an
optical depth of 1 it turns dense and dark (an edge). The maker (`sky-maker.ts`) marches the glow outward as before
and meets each cloud as an event on the ray, in order of distance, with the pink clouds; a star is dimmed by the
clouds before it alike (`dustTo`). **Clouds by lot** stand through the whole disc where the gas is (2.4 a square kpc
at the Sun's distance from the middle, more in the arms' lanes, some 45 pc half long, drawn out 2.2 times by the
disc's turning); between them **a thin layer** (optical depth 0.1 a kiloparsec in its middle, gathered into the arms,
thinning outward far more slowly than the clouds, uneven in eleven sizes).
**Found and mended by looking, then measuring.** (1) The near dark clouds first drew as fields of round specks: the
two largest sizes of wave had been calmed and the small ones strengthened where a cloud is thick. With the large
shapes leading (`calm` 1, `knots` 0) a cloud is a billowing mass with a marbled inside. (2) The lane was a straight
even bar: the thin dust rose toward the middle as the clouds do. Thinning it slowly (`thinLength` 20 kpc) and placing
more clouds by lot made the lane ragged. (3) How broken the middle is, size by size (the spread of the light's
logarithm between two blurs, at 0.25°, 0.5°, 1°, 2°, 4° and 8°, within 36° of the middle and 4° of the plane): the
sky before 0.111, 0.156, 0.223, 0.275, 0.252, 0.197; ours 0.117, 0.170, 0.224, 0.252, 0.210, 0.196. Above the lane
(4° to 12°) ours is the more broken (0.17 to 0.30 against 0.12 to 0.17 at 0.5° to 2°): its clouds there are heavier.
**Tried and not kept**: a wavier layer and larger clouds by lot (heavier, no richer); a finer longest wave (hazier);
**grain laid into the glow dot by dot, as the count of faint stars would give it: not built** (the rule: nothing laid
over the picture; and it would break the picture's size without loss and boil through a long lens).

### D1044. The Windows check's clock stands at one moment (24 December 2026)

**Why.** The check `globe` failed once on the sky's branch on a mark the sky does not touch (D1043): "the sunlit Earth
should be seen by the eye at the day's setting". Its globe stood at the hour of the run, and the brightest thing in the
opening view, which the eye goes by since D1023, wanders with the hour: read here in the test browser hour by hour
through 24 December, between 0.195 and 0.258 of the picture's numbers, where white ground squarely lit is 0.318 and
the eye keeps the day's setting down to 0.21.

**What.** `e2e/globe-direct3d.e2e.ts` sets the globe's clock, once the globe is ready, to 24 December 2026, 10:30 UTC,
the minute of the light's two passing runs (on Windows the meter read 0.268 and 0.267 then; 0.199 at 12:31, where it
failed), says so in its log, and fails if the clock did not stay there. Every mark is as strict as it was; no
allowance is added; nothing in the app is changed. Tried here in software (`GLOBE_ANGLE=swiftshader`): as it was, the
check fails on that mark at 12:56 UTC (the eye open 0.36 stop); with the clock set it passes (the eye at 0, the meter
0.281).
**On Windows, once more** (13:03 UTC, the clock set): passed; the eye at the day's setting, the meter 0.283, ready
after 6.7 s, no drawing lost. The Earth's scene was prepared by the card after 6.7 s (5.3 at the failed run; 1.7 and
1.9 at the light's two): slower, through the larger sky's picture or step 3a's longer programs, not told apart.
**Worth knowing for the eye's rule**: at most hours the opening view's brightest patch lies near that line of 0.21, so
in the app the eye often opens a third of a stop on the sunlit Earth, as D1023 means it to.

### D1043. The sky judged by its pictures; what else of the Globe's would hinder selling (24 December 2026)

**Why.** The mark was the user's eye at their map's size: better than the sky before, beside it at the same views.

**What was seen** (`docs/research/globe/overhaul/step4/`, sheets 1 to 8; before and now, the same views).
**Better**: through a long lens (sheet 5) the sky before turns to blur, ours stays sharp with many more faint stars; the
band's middle (sheet 1) is a golden bulge cut by one great dark lane whose edges branch and fray; an invented planet has
stars of its own (sheet 8: Orion stood in every invented sky); the poles are dark with few stars; no seam, no pinch.
**As before**: the stars behind the sunlit Earth and from orbit (sheet 4), the three cameras (sheet 7), the real
constellations (sheet 6; 24 named stars within 0.007° of the list's places).
**Not good enough, said plainly**: the middle is simpler than the photograph: south of the lane the glow is smooth, without
the photograph's star clouds and gaps, and its colour is gold where the photograph has pinks; the two Magellanic Clouds
are plainer (a grey bar in a faint haze, where the photograph shows pink glows full of stars); in the band's dim
stretches the near dust clouds stand as separate smudges, a few of them streaked alike (sheet 3). Whether the whole is
"better" is the user's to say: by my eye it is sharper and cleaner, and less rich in the middle.
**Cost**: the files are 4.1 MB against 2.0 (the glow without loss is 2.4 of them); the glow on the card takes about
90 MB against 22 (four times the dots); 411,000 star points a frame against 333,000. A frame's time here (software drawing) is
the same within its noise (0.5 to 0.9 s either way).
**The Windows check `globe`** (run once, on the sky in place with step 3a's work beside it): ready after 5.7 s (6.4 and
6.9 before), no drawing lost, every mark passed but one: "the sunlit Earth should be seen by the eye at the day's
setting" (the eye had opened 0.34 stop). **Not the sky's**: the check's globe stands at the hour of its run, and since
D1023 the eye opens half way when nothing in view is as bright as white ground squarely lit. Read here by the hour
(`kit/sky-views.mjs … meter`, `METER_AT`): at 10:29 UTC (the hour of the light's two passing runs) the eye rests at 0,
at 12:31 (this run) it opens 0.32 stop, **the same with the sky before as with ours**. The check's mark needs a fixed
hour or the rule's allowance; left to the area's main session, and the sky is **not joined** until it says.

**The list the user asked for** (point 5; nothing changed): what the Globe view draws, by `data/datasets.json`.
**Would hinder selling**: the nearby stars drawn when the globe is left far behind (`data/stars/nearby-50ly.json`, the HYG
database, CC BY-SA 4.0: share alike; it is the space maps' list of nearby stars too, not the Globe's alone).
**Free with a credit** (credits are shown): the Earth by day and its city lights (NASA: Blue Marble, Black Marble), the
Earth's clouds and the planets', Sun's and Moon's faces (Solar System Scope, CC BY 4.0), the Moon's own picture and
heights (NASA), the ice sheets' heights (Copernicus: any use, commercial too, with its credit), the known planets of
nearby stars (Open Exoplanet Catalogue, MIT).
**Free outright**: the Earth's heights and sea floor (ETOPO1, GMTED2010), the water mask and borders (Natural Earth), the
real bright stars (Wikidata, CC0), and all that the app makes itself. A reading of licences, not a lawyer's word.

### D1042. The app's own sky in place; NASA's and ESA's gone (24 December 2026)

**Why.** The user sells the app: nothing made from ESA's Gaia data (CC BY-NC) may stay in it.

**What.** `data/globe/` holds `sky-glow.webp` (4,096 × 2,048, without loss), `sky-stars.bin` (the faint stars, 402,051),
`sky-stars-earth.bin` (the real bright stars, 8,185) and `sky-stars-own.bin` (bright stars by lot, 9,326), in the form
of D444. `assets.ts` reads them and joins the three runs of stars (`joinStarPoints`); the renderer's `starField` takes
the runs' sizes and draws the faint ones always, then the real bright ones for a real world or the invented ones for an
invented world (a frame with `scene`: the project's own planet). **Two files outside the step's list were touched**:
`renderer.ts` (those ten lines) and `Globe.tsx` (the credits). Gone: `stars-glow-2k.webp`, `stars-points.bin`, the entry
`svs-deep-star-maps-2020` of `data/datasets.json` (in its place `globe-sky`: the app's own work, and Wikidata's terms in
its own words with the page and the date), the two credit lines of the Globe's panel and the hint of its "Stars"
setting. Help's list of data sources follows the data list by itself.
**Checked**: the type check, the build, all 2,477 tests (ten of them the sky's: the same every time, the scale, the
counts, Orion's belt in the Earth's sky and not in an invented one, the data list's five files by their sums); in the
test browser the Earth's globe and an invented planet's, the three cameras. Other records still name the sky before as
history (`docs/research/globe/pack.py`, `concept/fetch-data.sh`, `GLOBE_PLAN.md`): left as they are.
**Tried and not kept**: one stars file for all worlds with a flag in each star (the form of D444 has no room for it);
choosing the stars in `assets.ts` alone (it does not know the world: the frame does).

### D1041. The real Earth's bright stars: Wikidata's, in the public domain (24 December 2026)

**Why.** The real Earth's sky should have its real constellations, from a list whose terms allow a sold app.

**What.** `scripts/fetch-sky-stars.mjs` asks Wikidata's query service for every star in a constellation brighter than
magnitude 7 with its place (right ascension and declination of 2000), brightness and temperature or kind:
`scripts/sky-bright-stars.json`, 9,915 stars; those brighter than 6.5 are drawn (8,185), over the app's own glow and
faint stars (which stop at 6.5, so none is drawn twice). The maker turns the galaxy's frame so that the band lies along
the true galactic plane with the middle in its true direction; the Magellanic Clouds, Andromeda and Triangulum stand
at their true places and sizes, drawn by the maker (facts, not pictures).
**The terms, read at the source on 24 December 2026.** Wikidata (https://www.wikidata.org/wiki/Wikidata:Licensing):
"All structured data (i.e. the main, Property, Lexeme, and EntitySchema namespaces) is released into the public domain
under Creative Commons Zero." Used; a credit is given though none is owed.
**Not used.** The Yale Bright Star Catalogue: NASA's archive page
(https://heasarc.gsfc.nasa.gov/W3Browse/star-catalog/bsc5p.html) says "The HEASARC does not own the copyright and,
therefore, does not control the licensing for commercial usage" and that Yale "and/or the authors … still retain the
copyright". HYG: CC BY-SA (share alike). Hipparcos and Gaia: ESA's. A reading of licences, not a lawyer's word.
**Measured**: the 24 named stars of the step's three charts (Orion's, the Plough's, the Cross's and the Pointers) are
in the list within 0.007° of their known places. A star's temperature is from its colour (blue minus visual
brightness) or, where Wikidata has none, from its spectral class.

### D1040. The sky's maker: a galaxy seen from a place inside it (24 December 2026)

**Why.** The user: "we need to change the galaxy backdrop as it is copyrighted, so you need to make your own one that you
think looks better … so I can sell this commercially"; "Appearance is #1 priority". The plan's first trial fell short:
a smooth tube, one mottled strip of dust, an even carpet of stars, cotton-ball companions, coarse blocks.

**What.** `src/globe3d/sky-maker.ts` (numbers only; with `sky-noise.ts`): `new Sky(galaxy, place)`, then `glowToward` (the
light from a direction) and `stars` (the stars one by one). Step 7 can give it the user's galaxy and a place in it.
**The galaxy** (`ourGalaxy`): an old disc, thin and thick, yellower toward the middle; a bulge with a bar, turned 27°;
four arms with a spur at the Sun; young blue stars and 1,700 pink clouds along the arms; dust in a thin layer, thicker
in the arms, absent in the middle's hole, with waves, hollows and their walls. Half of the dust is a thin haze, half is
gathered in clouds of every size from 500 pc down (eleven sizes, wound by the disc's turning), so the dark lanes branch
and fray. **The place** (`sunsPlace`): 8.2 kpc out, 20 pc above the plane, in a hollow, within a tilted ring of nearby
clouds; the dust's layer leans a little toward the middle; 46 near clouds as things of their own (a veil and thin
sheets seen from the side, each with its own axes). **The light**: along each direction the light of every part is
added behind the dust in front of it, which dims blue more than red; colours by temperature through the eye's own
curves. **The stars**: by lot from the same densities and the same dust, brightness by a real share of kinds, to
magnitude 10; brighter than 6.5 kept apart as an invented world's bright stars. The scale is the one before (D444): the
glow's mean over the sky 0.0139 of the map's units against 0.0138.
`scripts/build-globe-sky.ts` writes the files on four cores in **14 minutes** (864 s; the glow is nearly all of it).
**Measured**: 411,377 stars; brighter than magnitude 0: 2, 1: 8, 2: 37, 3: 122, 4: 424, 5: 1,479, 6: 5,044, 6.5: 9,326
(the real sky about 9,100), then three times more for each step fainter. The picture's sides meet without a step
(across the seam the light changes no more than between any two neighbours) and the poles' rows are even to 1 %.
**Tried and not kept**: the glow as a lossy picture (coloured blocks through a long lens, the trial's fault; without
loss it is clean); a glow of 2,048 (the veins blur at the usual lens); grain added to the glow; near clouds cut from
the waves at a level (hard black flakes), then as ridges alone (tangled wire); one colour for the old disc (olive).

### D1026. "Your map" nearer the map's own colours; the lamp's looks on a film of their own (24 December 2026)

**Why.** The brief's third part: "Your map" on the globe was far paler than the map itself (off by 53 of 255: a sea of
11 26 51 shown as 47 76 127). The curve before lifted dark colours; the new one does not, so the lamp's looks needed a look again.

**What.** (1) The map's picture is read back by the film's power (`ovC` in `shaders.ts`), so that the film shows it as drawn.
(2) The looks lit by a lamp ("Your map", "Atlas") take a film of their own (`LAMP_FILM` in `light.ts`: no soft top, no dark
foot, paper squarely lit just white). (3) Atlas' own sea and bare land are written as the colours they had in the picture
before, read back the same way. (4) The glass globe keeps all of its glow, takes the day's film without the dark foot
(`GLASS_FILM`) and 2.1 times the light (`GLASS_SHOWN`), its glow and stars held where they were.

(5) Under the lamp the Earth's own picture is shown as it is, as an invented planet's is (it is read as plain light only
under the Sun): without this the ground where no map lies was near black, seen when the Windows check was tried here.

**Measured** (sheet `light/10-your-map.jpg`). A new map of the Earth, what the globe shows when it first opens
(`kit/light/earth-map.mjs`, `earth-map.py`): off the plain flat map's colours by 52 of 255 before, **4 now** (sea 26 53 80, land
51 64 65 against 22 52 75 and 56 68 58). An invented planet's map (`map-colours.py`): 53 before, 20 through the day's film,
**8 now** (sea 18 32 61, land 41 62 75 against 11 26 51 and 50 68 73).
A map with borders (the example "The End of Empires"): "Your map" stronger; "Atlas" sea 64 96 137 (72 107 148 before; the
first run through the new film gave 17 31 54, near black); the glass ball 17 37 54 (13 45 67; first 6 20 32); tinted
photograph and night borders follow the day's picture.

**The picture as before**: the frames of these looks changed (their film); renewed with D1023. Speed: none.
**A fault found**: the kit's measure took the globe's middle for 12° E always; it takes `LON` now.

### D1025. Bright sand is ground, not snow (24 December 2026)

**Why.** The brief's mark (b): a dry world's sand was pale and burnt out, and lemon yellow in the trial. The globe's paint
(D447) keeps the brightest land "as it is", for snow and ice; a dry world's sand in the planet's own colours is as bright
(255 255 186), so it was kept as it was and shown raw.

**What** (`landInPlace` in `src/ui/globe-paint.ts`). Only what is white is kept as snow: the keeping falls to nothing as the
colour's tint grows (from 0.15 to 0.4 of its brightest part). Tinted bright land is fitted as other ground is.

**Measured** (sheet `light/5-dry-world.jpg`, the lit side face on): pale and burnt out before, lemon in the trial's state, a
cream with its shades now, under a blue rim. Sea ice (224 233 240) stays as it is (tested). **Not good enough, said plainly**:
the land is still far paler than the Sahara beside it; the planet's own colours are pale, which is the Planet area's.

**The picture as before**: an invented planet's ground picture on the globe changes where it had bright tinted land (a kept
planet's map and data do not). **A fault for the Planet area**: the satellite colours hold a lemon sand.

### D1024. The day's edge: a high haze, the eye beside the Sun's face (24 December 2026)

**Why.** The brief's mark (a): photographs of the day's edge show orange, then white, then light blue under the deep blue; the
globe showed a red line and a purple band, and the Sun's glare over both. D1022 took the last red away.

**What.** (1) A high, thin haze beside the low one (`HAZE_HIGH` 0.9 in `scene.ts`; `hazeHigh` in `shaders.ts`, `throughAir` in
`light.ts`): a share that thins twice as fast as the air, and a thin layer about 2.2 of the air's heights up (`HAZE_LAYER`
0.03). Seen only along the rim, where the path is long. (2) The eye's meter reads what lies beside a star's face apart from
the rest (`Frame.meterStar`, `besideStar`): at the day's edge the eye sets itself by the lit rim, not by the Sun's glare.
(3) The Sun's glare does not grow with the first three stops of the eye's opening.

**Measured** (sheet `light/3-day-edge.jpg`, beside NASA's ISS028-E-7274 through a lens as narrow, 6°): orange, pale yellow,
white, light blue, deep blue, in the photograph's order; the Sun's blob no larger than before. The air straight up passes
0.897 of red (0.90 before; the real Earth 0.83 to 0.87): the test's mark set to 0.88.

**Tried and not kept**: the haze with the air's own height (white above the blue); the thinning share alone (orange, no white).
**Not as the photograph**: the Sun there is a small flattened disc and the bands are wider and softer.
**The picture as before**: the Earth's frames changed; renewed. Speed: one sum more in each step through the air.

### D1023. The film after NASA's; a third of the glow; the night stronger; the eye in half light (24 December 2026)

**Why.** D1019, the second part: with the three faults mended (D1020 to D1022) the picture was still pale, because the curve
that makes the picture lifted the dark and the middle. The user: "Stronger colours", "Appearance is #1 priority".

**What** (`light.ts`, `shaders.ts` `film`, `scene.ts`, `worlds.ts`). (1) The film after the curve of NASA's own pictures of
the whole Earth: the 0.7th power of the light, the top held softly, the foot falling to black (`FILM`, `FILM_POWER`); the
colour mixing of the curve before kept. (2) One exposure for every planet (5.5; Jupiter's own colour boost gone). (3) A third
of the glow round bright things (`GLOW_KEPT`); all of it for a glowing world, the Sun's corona and the glass globe. (4) What
the film's dark foot takes is given back to the night: city lights, stars, the Milky Way, airglow, the corona and dull red
ground are written 2.2 times stronger (`NIGHT_SHOWN`). (5) The eye opens whenever the brightest thing in view is under white
ground squarely lit (`DARK_BELOW`), half way while something sunlit is in view (`DARK_LIT`). (6) Clouds send back 0.9 of the
light (0.82). (7) A planet's own picture and the map's are read back by the film's power (`shownOf`).

**Measured**, the same minute as NASA's picture (sheet `light/2-earth.jpg`; `kit/light/table.py`), of 255:

| | clear sea | the Sahara | cloud | the disc's middle |
|---|---|---|---|---|
| before | 84 109 149 | 209 193 177 | 205 200 197 | 154 |
| now | 36 55 102 | 168 143 127 | 195 196 200 | 109 |
| NASA | 35 50 69 | 149 130 108 | 193 196 194 | 110 |

City lights' brightest 214 (183 before), the Milky Way's 152 (138), its middle the same (`light/6-night.jpg`). Looked at
again, before beside now: the step 1 scenes (`light/8-step1.jpg`), the hot worlds (`light/9-hot-worlds.jpg`), the planets
beside photographs (`light/7-planets.jpg`). **Speed**, all of D1020 to D1026 together, the app's own test in software drawing:
a frame costs 1 to 3 % more (whole Earth 1.02, the Station's height 1.01 to 1.02, looking down 1.03); no new pass.

**Not good enough, said plainly**: the sea is bluer than NASA's (blue 102 against 69); the Sahara a little brighter; clouds
from low orbit are as white as in NASA's whole-Earth pictures (about 190) but not as in the Station's (about 220;
`light/4-low-orbit.jpg`). **Not kept**: the trial's aim for the eye, a fifth of white ground's light (clouds from low orbit came out light grey).
**The picture as before**: the frozen frames carry the film, the glow and the meter now; renewed with
`GLOBE_LIGHT_FINGERPRINTS=write node --test test/globe3d-light.test.ts`.

### D1022. The light, fault 3: ozone's colour and the air's thickness by the measured numbers (24 December 2026)

**Why.** D1019: ozone took a quarter of the red it should, and the air was drawn for single wavelengths farther apart than
a screen's three colours. It was the violet rim round the Earth and the purple band at the day's edge.

**What** (`EARTH_AIR` in `scene.ts`; `settings.ts`). Clear air a kilometre: 6.36, 12.3, 29.77 thousandths for the screen's red,
green and blue (5.80, 13.56, 33.1 before); ozone 2.46, 1.79, 0 (0.65, 1.88, 0.085). The setting "the sky's colour" names the
Earth's own sky by its colour: that colour is now `#7facff`, and a look kept with the old one (`#74abff`) is read as the new, so
a kept look still means "the Earth's sky" (tested).

**Measured**, this mend alone on the old film (sheet `docs/research/globe/overhaul/light/1-three-faults.jpg`): clear sea 83 106 146
(today 84 109 149, NASA 35 50 69), the Sahara 206 193 176, cloud 203 200 197. Little in numbers; to the eye the rim is blue,
not violet. **A loss, mended in D1024**: the red band under the purple at the day's edge went with it.

**The picture as before**: the frozen frames of the Earth changed (its air's numbers); renewed with this entry. Speed: none.

### D1021. The light, fault 2: NASA's brightening of the ground's picture undone (24 December 2026)

**Why.** D1019: the Earth's ground is NASA's Blue Marble, which NASA brightened to be looked at (a fixed curve: 30 becomes 110,
60 becomes 160, 120 becomes 210, 190 becomes 240). The globe read it as plain reflected light, so the ground was paler and
flatter than it is.

**What** (`groundOf` in `shaders.ts`, the Earth's ground only). The curve is run backwards, and the result read as NASA's own
measure of reflected light (times 1.1, as in its pictures of the whole Earth); never brighter than fresh snow (0.94).

**Measured**, alone on the old film (same sheet): clear sea 87 111 153, the Sahara 201 184 171 (209 193 177), cloud 202 200 200.
Bright land is darker; the darkest things a little brighter (the curve had lifted the middle most).

**The picture as before**: the shader's text only; the frames' numbers hold. Speed: a few sums for each dot of ground.
**Not done**: the real planets' pictures (Mars, Jupiter) are other makers' and stay as read; "Your map" and own planets: D1023.

### D1020. The light, fault 1: the ground under air no longer lights itself (24 December 2026)

**Why.** D1019: the table that holds the sky's scattered light held the ground's own light too, for ground a third white all
over, and the ground was lit from it. A dark sea was lit as if bright land lay all round it: the sea was grey-blue, the land milky.

**What** (`shaders.ts`: the table's 33rd row, `skyOnGround`; `scene.ts`: `GROUND_SHARE`). The table gets one row more: the
sky's light that falls on level ground, summed over the sky from just above the ground, with the light the ground sends up
and the air sends down again. The ground is lit by that row. The ground all round counts at 0.12 (the Earth's without clouds;
0.3 before). Water mirrors the same sky.

**Measured**, alone on the old film (same sheet): clear sea 75 100 143 (84 109 149), the Sahara 193 175 162 (209 193 177), cloud
196 194 197 (205 200 197), the middle of the disc 145 (154). NASA: 35 50 69, 149 130 108, 193 196 194, 110.

**The picture as before**: the frozen frames changed (the table's size and the share); renewed with this entry.
**Speed**: the table is 32 × 33 dots, made when the air changes, not each frame; one reading more for each dot of ground.
**For the kit**: `kit/light/readout.mjs` (the light before the last step as numbers, in place of `readout.diff`), `table.py`
(the table of the brief), `shots-more.json`.

### D1019. Why the globe is paler than photographs: a study and a proposal, nothing built (23 December 2026)

**Why.** The control room held the app's Earth beside NASA's: clear sea 89 108 141 against 34 48 65 (D12003), and asked for a
check of the cause and one proposal, in two rounds, outside the app, to be judged before step 3.

**What was found** (the light before the last step read out as numbers, at the moments of three of NASA's pictures). The film
curve is the largest cause; the glow over everything the next. Three are plain faults: the ground under air lights itself (the
table of the sky's light holds the ground's own), the ground's picture is read as plain light though NASA brightened it to be
looked at, and ozone takes a quarter of the red it should (the violet edge). The clouds are not too dim.

**The proposal**, drawn on the Earth, six real planets, six own ones: `docs/research/globe/overhaul/step3/light.jpg`; its text and what is
open are section 0 of the brief beside it; the trial is `kit/light/trial.diff`. In numbers: clear sea 84 109 149 today, 31 49 93 in it, 35 50 69
in NASA's; "Your map" off the map's own colours by 52 of 255 today, by 19 in it.

**Round one, not kept**: the same mends with a curve that held bright things harder and night light three times as strong: the
night sky grey, the Sun a hard white disc, the sunrise's arc dull.

**Speed**: as today's within the noise (0.89 to 1.07 times, drawn in software). **Not known**: a real graphics card, eclipses, the
Sun's face, other maps than one in "Your map".

### D1018. An own planet's ozone by its oxygen: no violet rim without it (23 December 2026)

**Why.** Every own planet had the Earth's ozone, and the more the deeper its air: a violet rim round a Mars-like world, a
violet tinge on the hothouse. Air by its makeup is step 3's; this part was ready, and the control room asked for it now.

**What** (`ozoneOver`, `inventedAir`, `worlds.ts`; tested). As much ozone as the oxygen above the ground makes, by a global
model of the Earth's air with less of it (G. J. Cooke and others, 2022, https://arxiv.org/pdf/2102.11675): 279 units at the Earth's
oxygen, 169 at a tenth, 66 at a hundredth, 18 at a thousandth. The layer is still as deep as the air, but thinner for it. Of the
Earth's amount: the Mars-like world and the hothouse 0 (1.4 and 1.9 before), the scorched 1.0 (1.4), a super-Earth 1.0 (0.5),
an Earth-like 1.0 (1.06). The Earth and the real planets: as before.

**A guess**: that it goes by the oxygen's pressure, and the same under any star (a red dwarf's light makes it otherwise).

**Checked** in the app: `docs/research/globe/overhaul/step3/trial-ozone.jpg` (before, and with it). The Mars-like world is clearly
better; the hothouse stays a white ball (its cream deck is step 3's); the others hardly change.

### D1017. A planet whose seas boiled away has air as deep as it is, not six times too deep (23 December 2026)

**Why.** Found while photographing for step 3: the Studio's scorched world, and an Earth-like planet a tenth nearer to its
star than the Earth, had a deep violet sky. The globe took the depth of a planet's air from the model's first balance, which
leaves the seas in place whatever the heat: 2,039 degrees for a world of 108.

**What** (`asItIsNow`, `globe-paint.ts`; tested). The second calculation's planets are read as they are now: without air they
cannot hold (as D1008 did), and dry where the model says that their seas boiled away. The air is then as deep as by the
planet's own climate:

| | before | now | by its climate |
|---|---|---|---|
| scorched | 68.0 km | 11.4 | 11.2 |
| the same nearer in (0.3 of the Earth's distance) | 83.3 | 13.9 | 13.7 |
| Earth-like at 0.9 of the Earth's distance | 48.1 | 8.0 | 8.0 |

Every other as before; so too seas kept by hand, where the model itself says 2,033 degrees, and the first calculation's
planets, which keep their seas. Kept planets show it: nothing of them is changed.

**With it**: whether a planet may glow goes by the same (`mayGlow`), so the scorched kind opens in "Your map" by D1013's own
rule (in "Photo" before), and its model is not asked for a glow it has not.

**Checked** in the app, before and now: `docs/research/globe/overhaul/mends/D1017-air.jpg`; a planet by a giant star the same;
six kinds opened, each as the rule says.

**Not here**: ozone by a planet's oxygen (D1018). Map Studio's `ownRock` and `tintsMeanwhile` read the same first balance, and take such a dry world of 0 degrees for rock
baked dry: told to the control room.

### D1016. While History plays, borders move on the globe as on the flat map (22 December 2026)

**Why.** Left open in D1012: with D9006 a change glides over the flat map while History plays; on the globe it jumped.

**What** (`playMoment`, `globe-map.ts`; `globe-state.ts`; tested). Each picture of the map for the globe is drawn at the
flat map's own moment of Play, from the Borders area's one routine (`borderPlay`, D9006), asked once a picture as it wants
to be: the same maps move (those made from now on, and those switched over, D9008), the same pace, the move under way
finishes after the stop. Nothing of that area's is changed: its routine is handed the globe's drawing in place of the flat
map's, to see there what is still on its way. A picture asked for by itself (another look) is of its own moment, and what
changed while it was drawn follows at once (before, only at the next change). ("Play this move" has its button on the flat
map alone; none move in Plan: by the code, not tried on the globe.)

**Measured** in the test browser. The same moments on both: 5, 18, 35, 55, 74, 90, 99 % of the way at the same dates. A
map picture for the globe 40 ms with a border on its way, 33 without (software); nothing more is drawn than D1012 does but
for the seconds after a stop. In the app: played by the player, stopped inside a move, a look chosen inside one, a colour
changed. Again with Borders' step 6 taken in: the same. Pictures: `docs/research/globe/overhaul/mends/D1016-play.jpg`.

**Known.** Where a picture comes later than half a second after the last (this test browser at the whole window's size), a
move begins anew at each and is not seen: it jumps, as before. How many a second a real card gives: not measured.

### D1015. A world without air is grey rock on the globe, not olive (22 December 2026)

**Why.** Left open in D1009, and D1013 made it matter: an airless planet now opens in "Photo", where it was olive; under
the lamp before it was grey. The globe's land colours are fitted to the Earth's soils and plants, which such rock is not.

**What** (`landInPlace`, `airless`, `globe-paint.ts`; tested). Ground without air is as bright as the fit has it, in its
own hue: wholly without air, by degrees up to Mars's (as `bareRockColour` has the rock's colour). A quick barren moon has no
air on the globe (it had the Earth's: a blue rim about "no sea, grey plains, craters"). Hot worlds as they were (D1009).
Kept planets show it too: colours are not kept (D341).

**Checked** in the app, before and now: `docs/research/globe/overhaul/mends/D1015-airless.jpg`. Half a second for the largest
picture, between frames, these worlds only.

**Further, 23 December** (`bareGround`): the rule ended exactly at Mars's air, and the Studio's inactive world (a hair over it)
was olive; so was the rock of worlds baked dry. Now wholly bare where Map Studio's rule for the flat map says so (D4016: too
little air for water, or rock baked dry), so that both views agree; else by degrees up to a tenth of the Earth's air.
Pictures: `mends/D1017-air.jpg`. Under an air like the Earth's it hardly shows.

### D1014. Never another planet on a planet's globe while its own is made (22 December 2026)

**Why.** Map Studio (D4010) saw the Earth on a planet's globe for a while; the control room asked for it to be looked at.
Three causes, each seen in the app:
- a kind of world shown for the first time waits for the card (D1007), and the picture before stayed on the page: **the
  Earth, on the user's own planet**, for as long as the card took (a card of 6 s pretended; on Windows some seconds);
- from one own planet to another, the first stayed until the second was made (5 s in the test browser), then its map's
  picture lay on the second's ground (5 s more);
- a planet left while its pictures were being laid was laid on the next one's globe all the same (8 s).

**What.**
- As a globe opens for another map, what is on it of another goes at once, and what was in the making for it is not laid
  (`letOthersGo`, `globe-state.ts`).
- Meanwhile a plain grey ball stands there, as large as the planet, by its own star's light and in its own air (`awaits`),
  with the line that says what is being made; the camera is placed once, at the start, so nothing jumps.
- Until the card has the drawing of that kind of world, a ball of a small program of its own (`BALL_FS`, prepared with the
  shared ones, no pictures): same place, size and side of light. A solar system's planets alike. Where the processor
  draws, also for the seconds of the first frame.

**Checked** in the test browser: the Earth, a lava world, an Earth-like planet and the Earth again, in "Photo" and "Your
map"; the second opened at the very moment the first was laid; the pretended slow card with own planets, Mars and Saturn;
where a globe opens (D1011: over the flat map's place by day and at night, from far, at a saved view). Pictures:
`docs/research/globe/overhaul/mends/D1014-wait.jpg`. **Not checked:** a real card, Direct3D.

### D1013. An own planet that glows or has no air, with nothing drawn on it, opens as photographed (22 December 2026)

**Why.** Every globe opened in "Your map": the map under a lamp. For an own planet with nothing on it that is its bare
ground, and a lava world was bright paint that did not glow until "Photo" was chosen (left open in D1010). The control
room proposed "Photo" for planets that glow; first done for every own planet, hot or not (joined at 1db07919).
**Taken back the same night but for planets that may glow (`mayGlow`) or have no air** (`photoFirst`, `globe-heat.ts`): the
control room photographed seven kinds in both looks (`docs/research/control-room/globe-opens.jpg`). With air and no glow the
photograph is the poorer picture today: no rivers, shallows or relief lines, a third dark, an icy quick planet brown and
green. To be widened when step 3's clouds make it at least as rich.

**What** (`openingLook`, `globe-state.ts`; tested).
- The globe of such a planet opens in "Photo" while its map is as it was made (`bareMap`): nothing drawn on it, at no date, in no
  storyline, not in Plan's notes, and its colours as they came (or as from space). With anything on it, or made an old
  chart, say, in "Your map", as before. A changed ground or level of the sea leaves it bare: the photograph shows them. The
  Earth's: as before. (The control room's conditions; the first rule, joined at 1db07919, missed colours and notes.)
- "Shown as" is kept by map, on this computer, the last 300 (one choice for all maps before). A map without a choice of
  its own opens as last chosen on any, but for the rule above. Kept the moment it is chosen: before, a page closed within
  a third of a second lost it.
- "Reset the look" leaves "Shown as" alone: it is chosen over the globe, not in that panel.

**Known.** Which globes were opened before was never kept: a bare planet opens in "Photo" once more; "Your map" chosen
there stays. In "Photo" a globe whose flat map stood over the planet's night opens on the whole planet by day (D1011). Plan's
notes are read when Plan is first opened: a planet with something in the notes alone opens in "Photo" until then. A saved
view, a film and a shot keep no look of the globe today (read, not tried): they are made in the one chosen. The Planet
Studio's hothouse opens in "Photo" too: from the settings alone it may glow; by the model it does not (480 °C at most). It is
a white ball in both looks, its map hidden by its air. (The scorched kind did so too, and was violet in both, until D1017.)

**Checked** in the app: eleven openings over three maps, a look chosen, the page loaded again, a country drawn; coloured as
an atlas and undone; a planned land in Plan. **Never on a black ball**: an Earth-like, a cold airless and a giant star's
planet, each opened where it is midnight on the flat map: by day, whole. After the narrowing: nine kinds opened, each as the
rule says. Pictures: `D1013-opens.jpg` (as they open now), `D1013-look.jpg` (the first rule), `D1013-night.jpg` in
`docs/research/globe/overhaul/mends/`.

### D1012. The map on the globe follows the date and every change (22 December 2026)

**Why.** Found by the Borders area: the globe drew the Earth's map as it opened and never again. "Play history", under
the globe itself, moved the date and nothing on the globe; a country's new colour did not show either. Older than this
area's work (D445); own planets alike.

**What** (`globe-state.ts`, `globe-map.ts`; the rule `mapNext` in `globe-boxes.ts`, tested).
- Every change of the store is heard: another date, or the map changed, and its pictures are drawn again, one after the
  other while it goes on changing, each of the newest state. Close in, what is in view comes first, and while the date
  moves it alone; the rest catches up when it stands. Nothing is drawn while the globe is turned by hand.
- A picture's drawer is kept and keeps the ground, as a film's frames do. The kept pictures (some 100 MB and more) are let
  go when the globe leaves the page (`letKeptGo`, one line in the shared `map-renderer.ts`).

**Measured** in the test browser (software), the Mongol example: a picture of the whole world 9.4 s the first time, 30 to
100 ms while history plays, 0.4 s for another century; close in 2 to 150 ms. The first picture as before (at most 5 of
255 on the globe). In the app: a date set, history played, a colour changed and undone, another map view and back; an own
planet's date. Picture: `docs/research/globe/overhaul/mends/D1012-date.jpg`.

**Not done.** Borders on their way (D9006) are not drawn on the globe: a change shows at its date (done: D1016). How many
pictures a second a real card gives: not measured.

### D1011. An own planet's globe opens where its map stood, and at a saved view (22 December 2026)

**Why.** Found while joining step 2. The Earth's globe opens over the place its flat map was looking at (planets-12); an
own planet's went there and then jumped to the whole planet as its pictures were laid (since D447): the map close over
30° N 120° W, the globe over 18° N 108° E, 16,565 km up. A saved view (D682) clicked after a fresh start was lost alike.

**What** (`globe-state.ts`). A globe brought to a place as it opened stays there: a saved view's always; the flat map's
where it was closer than the whole planet, under the lamp, or where the planet's star is up. By night its ground is
black: the whole planet by day, as before; so too where the map showed the whole planet.

**Checked** in the app before and after: the lamp, "Photo" by day and by night, a saved view after a fresh start, and a
lava world's first opening (as it was). No picture changes.

### D1010. Step 2 on Windows: the globe is ready sooner (22 December 2026)

**Why.** D1007 took the one program apart so that the start waits for less; the check on Windows says whether it does.

**What.**
- The check (`e2e/globe-direct3d.e2e.ts`) has a step more: a planet whose ground glows, on its night side, drawn by
  the kind `hot` through Direct3D. **It counts the globe's own picture**, without the buttons and the hint over it: the
  interface's new layout leaves the globe 410 dots of height in the runner's small window (542 before), and the hint
  lay over the little Sun whose glare is counted. Its limits are as they were.
- **A planet that may glow has the drawing of hot ground prepared early** (`expectHeat`, by `mayGlow`): as it is laid
  on the globe, while it is still seen as "Your map", so that "Photo" waits for less. Seen in the app: a lava world
  asks for it 0.4 s after the globe is ready; an Earth-like planet asks for nothing.

**Measured** (the workflow's `globe`, three runs before and three now; the first of these failed by that hint alone).
| | the Earth's drawing prepared | the globe ready |
|---|---|---|
| Step 1 (one program for every world) | 3.7, 6.3, 6.6 s | 3.7, 6.3, 6.6 s |
| Now | 1.3, 1.9, 2.1 s | 1.9, 2.7, 6.1 s |

The start no longer waits for the program: in the run of 6.1 s it was a picture (the clouds took that machine 4 s to
read, half a second in the others). D437 had 2.2 s, before the true light. No drawing lost, no error. Glowing ground: 39 %
of the picture lit, 1 % with the glow off.

**Not known.** How long an own planet's drawing takes to prepare on Windows (the check starts with the Earth): hot
ground's was not ready 2.5 s after it was asked for. The check now writes down every kind's time ("prepared by the card"),
tried here only: the three Windows runs were used. Step 3 should read it. Nothing is known of the user's own card.

**The look the globe opens in**, "Your map", is lit by a lamp: a hot planet is painted hot there but gives no light of
its own; the glow shows with "Photo". Left as it is: which look a hot planet opens in is not this step's to choose.

### D1009. The ground under the glow, and the air as it is (22 December 2026)

**Why.** D1008's glow lay on ground still painted as glowing rock and lit like sand: at true strength a tan ball.

**What** (`globe-heat.ts`, `shaders.ts`, `globe-paint.ts`).
- **Dark rock, and less of it the more it is melt.** Where the Studio paints rock with its glow (from 650 °C) the
  ground reflects as its rock at 650 °C, dark; its matt reflection goes as it melts, all of it at 1,100 °C (the
  Studio's mark for molten). Lava worlds' melt and fresh glass are measured dark: a tenth of the light at most, the
  melt as a mirror (Essack, Seager and Pajusalu 2020, arXiv 2008.02789). **Departure**: that mirror's glint of the
  star is not drawn; it belongs to the plan's step 9 (reflection by kind of ground). Molten ground is level.
- **The edge of the day.** The Studio's star is a point, the globe's a lava world's 18 degrees wide: ground at the
  day's edge (one face to its star) and about the poles (turning) is baked by the star's rim, and is dark by the
  temperature the globe gives it. The strip of solid land that stays is real: wide on a milder world, narrow here.
- **Grey rock without air.** The globe's land colours are fitted to the Earth's soils and made the airless rock
  (84, 83, 82) olive. A hot world without air takes the rock's own hue over all its ground, as bright as before.
- **The air as it is** (`specOf`, **departure**: seen on every invented planet of the second calculation, also a cold
  one, whose air leaked away: D261): it no longer shows a sky it does not have. The Studio and the heat say none.

**Measured.** Tests: the lava world's molten share is the Studio's 42 % within 2; its day's edge 700 °C, dark. Seen:
the same planet under 170, 310, 560 and 1,110 times the Earth's light, a small dark red lake to a glowing sea.

**Fault left, reported:** cold airless planets still come out olive on the globe (the same fit; the ground's
pictures are not this step's, and kept planets would change): `airless` is (70, 67, 44) there for (84, 83, 82).

**Not kept.** Matt dark rock on molten ground (the tan ball: its star's light drowned the glow). "Molten now" by the
hour's temperature (a hard line). A glassy shore of a quarter's reflection (hides this strip, blackens milder
worlds' land). A mush fading from 1,100 to 1,500 °C (a wide tan band).

### D1008. Hot ground glows (22 December 2026)

**Why.** The user: "extremely hot planets and stuff like that should glow". A lava world was bright paint lit like
sand, its night black; the plan's idea 8.

**What** (`src/globe3d/heat.ts`, `src/ui/globe-heat.ts`; a kind `hot` of the scene's programs, D1007).
- **The temperature is the Planet Studio's**, by place, month and hour: what its air evens out (its months), and the
  ground's own day (in balance with the light it takes in now, and the heat it stored, by the Studio's own column of
  ground), shared by the air's rule there. **Bounded**: the Studio gives days of 15,243 °C under a star of 11,700
  (its solver stops after six rounds; the first lit step of a day ends at 27,000 K). The globe's goes to the end:
  8,760 °C there, never over the balance with the star or the star's face. The Studio is as it was.
- **The light is a black body's**, on step 1's one scale: its brightness as the eye weighs it (3 % off at most, 800
  to 12,000 K), its colour; none under 490 °C, whole from 560. It spills and glares as all the scene's light does,
  dims and reddens through the air over it, and lights that air from below (scattered any number of times).
- **The camera.** True brightness: the camera's gain. As the eye: glowing ground is taken as white ground under a
  star of the same light would be, and before such worlds the eye may open as far as from the Earth's night.
  Everything visible: all that glows is seen, the hottest ground as white ground, ground just red hot at a ninetieth
  of it, the rest between by one power of its light (`glowPower`: 0.17 beside the giant star, 1 under thick air).
- **The setting** "Heat glow" in the Globe look, "The ground" (the camera has a "Glow", the lens's): off, True (the
  default), doublings to × 64; there only where ground glows. Off is the picture before this step. A kept look from
  before opens with it off.

**A frame costs**, on glowing worlds only: no new pass; a dot of ground two picture reads and four exponentials more,
a dot of air three places of ground worked out; 12 pictures read of 16. A degree of the star's height remakes a small
table, 30 to 46 ms, once each (a hitch when the clock runs a year on). Speed not measured.

**Measured** (1,916 × 1,118, before and after). The Earth and the real planets: 58 of 60 the same dot for dot (the
Moon's eclipse as stills; D1007's fault). An ordinary invented planet: 15 of 17 (as in D1007). Off against before:
the same on the lava worlds and under thick air. The Studio's figures against the globe's: within 10 °C (1,928 at
noon; turning, 1,921 by day, 233 by night). Type check; tests.

**Seen.** Lava worlds and hot ground under thick air read as glowing at True. The giant star's planet, as the eye: its
night dull red after dusk, black by midnight (× 8 reads); cooling ground beside its white-hot day tan, not red
(thousands of times dimmer). Everything visible shows it whole: white, gold, orange, a deep red night.

**Not kept.** Glow by one exponential (the plan's: a third too dim at 1,230 °C). Step 1's three-wavelength colour (too
pale for cool bodies: a fault of the star colours, left). The eye by a fixed glow of 0.3. Everything visible against the
day (a fiftieth of white), or in its true proportions (beside the giant star white, tan and black: no red).

### D1007. The scene's programs by kind of world (22 December 2026)

**Why.** The scene program read 16 pictures, the most Direct3D allows (D437): heat needs two more, clouds more.
And on the Windows check the globe was ready after 6.6 s against 2.2 s (D1006): the one program had grown with
every world's parts.

**What** (`shaders.ts`, `renderer.ts`, `scene.ts`, `view.ts`; the Earth's and the real planets' frames as they were).
- **One source, switched.** The scene's source has its parts under names (`MOON`, `LIGHTS`, `CLOUDS`, `RELIEF`,
  `OVERLAY`, `RINGS`, `SUN_PHOTO`, `STAR_FACE`, `DETAIL`, `MADE_UP`); `switched()` leaves a kind only its parts,
  before the card sees it. The kinds (`SCENE_PARTS`): `earth` (the Earth with its Moon: 14 pictures), `planet` (a
  real planet: 8), `invented` (10), `all` (16: every part; frames made by hand and the tests).
- **Made when first needed.** `sceneOf(frame)` names the kind (`Frame.scene`, set for invented worlds only: the
  real worlds' frames have no new key). The renderer makes a kind's two programs (the air's and the scene's) when
  first asked (`prepare`, `ready`) and keeps each kind's own places for its pictures. While a kind is being made
  the picture before stays and the globe says "Preparing the picture…" (`globe-preparing`); a card that cannot
  make one says so once (`onError`), also after the start.
- The test counts each kind's pictures and holds each to 16 (`test/globe3d-shaders.test.ts`).

**Measured.** Pictures at 1,916 × 1,118 from a frozen copy of the app before and from this one, the same moments
(the test browser, drawing in software). The Earth (12 views; the eye and true brightness) and the real planets
(Mars, Saturn, Neptune, Mercury, Venus, Jupiter, the far views; the eye and everything visible): **58 of 60 the
same dot for dot.** The two others are the Moon's eclipse under the eye: taken as stills, the same dot for dot
(see the fault below). An ordinary invented planet under the three cameras: 15 of 17 the same; one differs by 3
dots in the panel, one was the run's first shot, taken while the sharp picture still arrived (the same view later
in the run: the same). The source of `all` is the source before, token for token. Type check; 1,971 tests pass,
step 1's frozen frames and fingerprints unchanged.

**Reasoned, not measured.** Other graphics cards: a kind's source differs from the one before only by parts that
never ran for that kind of world. The time to be ready on Windows: measured with the step's Windows check (its
own entry).

**Fault found** (step 1's, by its design): a picture of the screen of a dim view under the eye depends on when
the eye's meter last read (its hold of 0.3 stops): two runs of the Moon's eclipse differ by up to 9 of 255. Stills
and films find the eye's setting anew and are the same every time.

**Not kept.** Preparing every kind at the start: the wait at the start is what was to go.

### D1006. A star's face: brilliance first, shapes second (22 December 2026)

**Why.** Sheet 1 as joined: the giant star's face was a pale grey wall with a worm pattern, dimmer than the planet
it lights, the dark sky with sharp stars at its edge. "Never a flat disc" is taken back.

**What** (`light.ts`, `scene.ts`, `renderer.ts`, `shaders.ts`: the scene program changed).
- **Burnt out.** An invented star large in the picture (8 to 25 % of its width; the real Sun never is) is not held
  where its grain shows: under the eye and with everything visible it is written at clean white at least
  (`FACE_WHITE` 6; truly the giant is 2.8 times white ground, pale grey on a screen), its edge's shade drawn
  strongly. True brightness: as the setting leaves it; set for its face (19.5 stops less; the slider reaches 24)
  its colour and darkening show, the sky black at its edge.
- **Light that spills** through the glow's own copies, no new pass over the picture: the chain is carried on from
  10 dots across to 2 and weighted (`SPILL`): copies of 48 dots or fewer count half the one before, each; the first
  of 8 or fewer 0.3 times Glare more, a veil. And D1003's glow along its edge on the sky, unless the camera is set
  for the face. The sky's stars are lost beside it (`u_starDrown`). **A frame costs** six draws of 5 × 4 dots or
  fewer and one angle a sky dot more, with such a star only (counted; speed not measured); 16 pictures read still.
- **Grain by cause** (`cellShare`): a cell against the star's width is 0.001 × T/5,772 × R/M (the Sun 1,000 across,
  the red dwarf 1,400, a red supergiant some 30), none above 7,800 K, not drawn when finer than the picture's dots;
  no mottle by lot. Spots: none on a hot star, two belts on one like the Sun, larger and anywhere on a red dwarf.

**Measured** (grey of 255; as joined, now; the same moment: the kit sets 12:00 of the planet's clock). Low orbit,
the eye: the face 227, 250; the sky 10, 60, 200 dots off its edge 194, 129, 44 and 179, 110, 45; the ground 193,
193. The planet before its star: the star 219, 248; the planet 43, 64; a far corner 11, 20. Stills 320 to 2,560
dots wide alike within 3; two runs dot for dot. **The real worlds as they were**: 93 pictures at most 1 step a dot
from as joined; 12,064 frames number for number against the source as joined, which found one corner moved (the Sun
through a long lens, the eye opened in the dark: put back); kept now as fingerprints
(`test/fixtures/globe-light-fingerprints.json`, renewed only with an entry). 1,875 tests pass. The Windows check
`globe` (run 51091655945): ready after 6.6 s (as joined 6.3), no drawing lost, the giant's face 41.7 % burnt out.

**Tried and not kept.** The face at 3 with all copies alike: fog (the far sky 90 to 105 against 26). The spill
without the edge glow: the sky at its edge darker than as joined (109, 58 at 10, 60 dots). Copies at 0.6 each: the
planet before its star 80 to 95. Weights by the copies' share of the picture's width: a still at four samples a dot
had half the screen's glow. Under True brightness the bound of 12: the star glowed less than its world's air.

**Does it read as blinding?** As far as a screen's white allows, yes, in my judgement: the star is the brightest
thing in each picture of sheet 1 (248 to 250; the brightest ground 193), clean white, its light over its edge and
the sky. Plainly: the planet before its star is veiled dark grey (64), not black. **Faults and limits.** True
brightness' mark "A star's face" is the Sun's (15 stops less): a hot star needs more. The far views' thin orbit
line lay half a dot differently in the afternoon's runs, in the app as joined alike.

### D1005. Step 1 judged by its pictures: what was mended, what is not good enough, faults found (22 December 2026)

**Why.** The step's pictures (D1004), looked at one by one as the user would, beside the pictures from before.

**Good.** Under the eye the Earth whole, looking down, from the Moon, its city lights at night and the Sun's total
eclipse are the same dot for dot; its night side and the Moon's eclipses a little brighter (the eye opens half a
stop); the Sun's partial eclipse through a long lens shows the Sun's grain. With the Sun in an ordinary picture the
white blob is a compact burst with six streaks and a soft veil, warm at sunrise. Mars is a little dimmer and
Neptune half as bright, as they are. A red dwarf's planet, black before whenever its sun was in view, is lit, its
sun a warm burst. Beside the giant star the planet is burnt out toward white under the eye, white under True
brightness, and the star fills the sky.

**Mended** (`src/globe3d/scene.ts`, `view.ts`; no shader changed).
- A partial eclipse through a long lens lay under a murky veil (the halo: none there now, and the stars dim as the
  filter dimmed them).
- Far out the eye opened to the dark and the Sun's glare lay over the inner planets' names: the eye stays at the
  day's setting where the solar system's map shows (`darkMost`).
- With everything visible a close star's planet went black whenever the star was in the picture (D446's filter: the
  real Sun's alone now), and a giant star was a flat disc: a large invented star's face is held where its shapes
  show there too, with its halo. A small one keeps its soft glow, as the Sun.
- A large star's halo went out once the star's middle was a fifth of the picture outside it: it goes by the star's
  size now, wherever its middle is.

**Not good enough, said plainly.** A giant star that fills the sky is a pale textured wall with a glowing edge: no
longer flat, but not blinding under the eye (no picture shows a face brighter than white; True brightness shows
white). Its planet is nearly featureless: its ground picture is. A hot star's grain is by lot, not by cause (faint,
with a switch). The stars' true light rests on a fit to the star map (worst 0.65 magnitudes). No corona of an
invented star; two suns light as one (step 5).

**Faults found, not mended.** In the desktop app drawing in software on Linux (not a user's case) the globe loses
its drawing once at the first sharp frame and starts again; on Windows it does not. Map Studio's, from D1000: the
star's size, light and temperature do not agree in the planet model.

### D1004. Step 1 checked: what a frame costs more, the tests, the pictures, the Windows check (22 December 2026)

**What a frame costs more** (counted in the code; **speed is not measured here**: the test browser draws in
software, so nothing is promised about frames a second). No new pass over the whole picture and no new picture read:
the scene program still reads 16 (D437).
- The scene pass: on an invented star's own dots its face's rule (four noise sums, up to six spot tests); on sky
  dots beside a star that fills much of the picture the halo (one angle, two exponentials); where the star is over
  6° wide three more terms a light sample (the Earth and the real planets: one comparison).
- The bloom's seven shrinking passes carry the meter in their fourth number: no more reads. One new pass of
  15 × 9 dots (the meter as bytes) and its read-back without waiting for the card; under the eye only.
- The last pass: the glare's arithmetic when a star's glare is in the picture. The stars' points: one power a star.
  On the processor a frame: 144 rays (a wide star's share of the picture), five paths through the air (the glare).

**Checked.** Type check; `npm test` (1,874 pass on the joined state; 12 are the step's, in
`test/globe3d-light.test.ts`); build. In the test browser at 1,916 × 1,118, under each camera: the Earth (12
views), six real planets, five far views, three invented planets (`kit/earth-views.mjs`, `solar-views.mjs`,
`planet-views.mjs`; sheets by `kit/step1-sheets.py` in `docs/research/globe/overhaul/step1/`). Everything visible
against the pictures before, dot by dot, on all 30 pictures of the Earth, the planets and far out: the globe's
picture the same (the few dots that differ are the app's own lettering over it). Under the eye the sunlit Earth is
the same dot for dot where the Sun is not in the picture. In the dark the eye opens to 18 stops in 8 seconds over
the Earth's night side and comes back by day, without swinging. A still twice the same, also when taken while the
screen's eye was elsewhere; a film's first frames twice the same; the app's speed test runs.

**The Windows check** (`check: globe`; two runs of the three allowed, both passed: 51044095756 before D1005's
mends, 51057262435 after them on the joined state). Through Direct3D (Microsoft's software adapter): no drawing
lost; the meter read back (0.22 to 0.24 for the sunlit Earth); the Sun's glare 434 burnt-out dots against 1 with
the glare off; the eye opened to 18 stops over the night; true brightness; a planet beside a giant star and one
with a Sun of its own drawn (`e2e/globe-direct3d.e2e.ts` does these after the Earth's). **Ready in 3.7 s and in
6.3 s** (2.2 s in D437): the scene program is larger, and preparing it took 1.2 s on one of the check's machines
and 4.5 s on the other, from the same code. The check's limit is 90 s.

### D1003. Glare that follows true brightness (22 December 2026)

**Why.** Idea 4. The Sun was a shapeless white blob of bloom; D446's "Sun filter" greyed a star that filled the view.

**What.**
- **A star small in the picture** (the Sun from the Earth, any star from far): its glare is drawn in the last pass
  from numbers alone (`glare` in `FINAL_FS`, the frame's `glare`): a burnt-out core, a soft veil, six thin streaks.
  Its strength is the star's true light where the camera is, through the camera's setting; its colour that light
  through the air between (`starThrough`: five heights across the disc, so a rising Sun's glare is warm and fades as
  the ground takes the disc); less as the Moon covers the Sun; none when the ground hides it; it fades within a tenth
  of the picture's width once the star has left the picture.
- **A star large in the picture** (8 % to 25 % of its width across): the glare about a point gives way to a glow
  along the star's edge, drawn with the scene so the ground hides it and the air lies before it (`u_starHalo`): a
  tenth of the face's light falling off in 0.7°, a thirtieth in 3.4°, at most 2.5 times the face as shown.
- **Glare** in the Globe look panel: 0 to 3; 0 is off (the star a plain disc).
- Under the eye and true brightness this replaces the bloom's blob about the Sun (the face is held where the bloom
  hardly takes it) and D446's filter. The eye still closes for a star looked at through a long lens (under 18° to
  35°), until its face shows its shapes, without a halo and with the stars dimmed, as the filter did; in an ordinary
  view it no longer does. Everything visible keeps bloom and filter as they were for the real Sun (an invented
  star: D1005).

**Measured.** The glare's veil is about a tenth of what the CIE's rule gives for the eye: the whole of it greyed the
picture. On Windows through Direct3D: 434 burnt-out dots with the glare, 1 without (D1004).

**Tried and not kept.** The glare's colour along one ray with the ozone's part (magenta at sunrise: ozone's three
numbers fail for grazing light; left out of the glare alone). The glare of a Sun outside the picture (streaks
across the night side). Closing the eye by the star's share of the picture as D446 did (a red dwarf's planet, whose
sun is 1.6° wide, went black). The halo through a long lens (a murky veil over a partial eclipse).

### D1002. Light in true amounts, and the camera three ways (22 December 2026)

**Why.** Ideas 2 and 3, the user's "realistic view options": the light was 1 everywhere and the camera fixed.

**What.**
- **One scale.** The picture's 1 is the Earth's sunlight on ground that faces it (about 126,600 lux). A world gets
  what its star gives at its distance (`World.light`): the real planets by their distance at the moment (Mars 0.43,
  Neptune 0.0011), an invented planet by the Planet Studio's own figure, the Earth 1 all year (its 3 % swing left
  out: its picture stays today's). The star's face follows (S over the sky it covers: the Sun's 14,700).
- **In half floats** (65,504 at most): the camera's setting is laid on the light before the scene is written (the
  frame's `gain`); the star's face is bounded after the air has dimmed it (`u_sunCap`); the scene's numbers are
  bounded at 60,000 keeping their colour.
- **As the eye** (the default for every world): used to most of the light, not all: the gain is S to the power
  −0.9. A planet with 315,000 times the Earth's light shows 3.5 times as bright as the Earth's day, Neptune half as
  bright. Half the star's colour is taken away. In the dark the eye opens: a meter (the brightest lit thing, carried
  down the bloom's copies to 15 × 9 dots and read back) and nine tenths of the way to it, at most 8 stops (18 with
  the true sky; none where the solar system's map shows, D1005), opening in about a second, closing in a third.
  Beside a star that covers more than a fiftieth of the picture it closes a little: white ground no brighter than
  the star's face is shown.
- **True brightness**: one fixed setting, −16 to +22 stops, with marks: A star's face (−15), The Earth by day (0),
  City lights (15), Starlight (20). At 0 the giant's planet is white and Neptune nearly black: the blank truth.
- **Everything visible**: the frame without a camera is made by the code before, kept as it was:
  `test/globe3d-light.test.ts` compares every number of the frame with a frozen copy of the old code on 30 views.
- **The line** "Light here: 315,000 × the Earth's sunlight" (`lightText`; `Stats.light`).
- **The sky.** Under the eye the stars and the city lights are never dimmer than today's look, and brighter when the
  eye opens; a switch shows them as faint as they truly are, which True brightness always does.
- **Kept looks** have no camera in them and show as before (Everything visible); kept settings get the eye.
- **Stills and films** come out the same every time: a still lets the eye settle first, from the day's setting, on
  small pictures (`eyeAtRest`); a film's eye eases on the film's own clock and reads its meter at once.
- The map's own looks (lit by a lamp) have no camera: the buttons say so.

**Tried and not kept.** The eye at the power −0.85 (the giant's planet 6.7 times the day: blank). The star's face
bounded before the air (a low Sun a dim red disc). The meter read at once on the screen (waits for the card: kept
for stills and films only).

### D1001. The star as it is: an invented planet's own star, by rule (22 December 2026)

**Why.** The user: "I made the star gigantic but it wasn't bright at all and the planet right next to it didn't
look bright at all." Every planet had the Earth's Sun (D1000). Step 1 of the overhaul (ideas 1 to 4; D1001 to D1005).

**What.**
- The globe is told the planet's star (`specOf` in `src/ui/globe-paint.ts`, `InventedSpec.star`): its light, its
  temperature, the light the planet gets, its seed. A planet not made in the Planet Studio gets the Sun's twin.
- **Its size** from its light and its temperature (`starRadiusKm` in the new `src/globe3d/light.ts`), as D1000
  asked: the planet model's own radius does not agree with them. **Its colour** by temperature (the black body at
  three wavelengths), white at the Sun's 5,772 K (the plan's trial took 6,500 K: the Sun itself would have turned).
- **Its face** (`starFace`, `shadeStar`): darker toward the edge, the more the cooler the star, and redder there;
  grain (bright cells with darker lanes: coarse on a red dwarf, faint on a hot star), larger patches, up to six
  spots (in two belts on a star like the Sun, anywhere and larger on a red dwarf, none on a hot star). The fine
  shapes are by lot from the star's seed, knowingly: the same at every visit. They fade where finer than the
  picture's dots. A switch: "The star's grain and spots". The real Sun keeps its photograph.
- **Never a flat disc.** The face is shown at 0.6 (twice white ground by day), where the film curve still keeps
  shapes, with its own light and shade drawn stronger (a power of 2.5); a star that fills much of the picture has a
  glow along its edge (D1003). A star large in the sky lights its planet from more than one side: the day's edge
  lies further round and is softer (`sunMu`, for stars over 6° wide).
- **Under Everything visible** an invented planet is lit as before, but shows its own star's size, colour and face:
  so kept looks of invented planets show the star changed, their ground as it was.
- **Two stars**: drawn and lit by the main star alone; the second comes with step 5.

**Measured** (three trial planets, seed 7). A red dwarf's (0.014 Suns of light, 3,238 K): 265,533 km, 1.6° wide
from its planet. A giant's (126 Suns, 12,005 K): 1,806,431 km, 74° wide from 0.02 AU (the trial's 69° came from the
model's radius).

**Tried and not kept.** The face at 1.0 and 1.1 (a flat white wall: the film curve flattens all near white), at 0.4
(shapes plain, but grey); letting a share of its true light through (burnt out again); plain noise for the grain
(not seen at all on a face near white).

**Not done.** A corona of its own: beside a face it would not be seen; the glare stands for it.

### D1000. The globe's overhaul planned, with pictures and a first trial (22 December 2026; nothing built)

**Why.** The user (22 December): the globe "needs some extremely big improvements, especially for maps that aren't
earth": clouds, the look of planets unlike the Earth, hot planets that glow, "realistic view options" ("I made the
star gigantic but it wasn't bright at all and the planet right next to it didn't look bright at all"), light and
air done properly, a backdrop of our own that needs no licence, the globe working with linked solar systems; 10 to
20 or more major ideas, and how they will be made. Appearance first. Not now: the planets' ground pictures. The
words in full: the area's page.

**What.** A plan in `docs/research/globe/overhaul/` (`PLAN.md`, `sheets/`, `today/`, `aim/`, `kit/`). Nothing in
`src/` or `data/` changed.

**Seen in the app** (four planets from the Planet Studio and one solar system of the user's own, at 1,916 × 1,118;
`kit/planet.mjs`, `kit/own.mjs`):
- An invented planet has no clouds (the globe uses the Earth's cloud picture for the Earth alone): an Earth-like
  one is a hazy blue ball.
- Every planet has the Earth's Sun: the globe is not told the planet's star. Its light is always 1 and the camera
  fixed, so a planet with 315,000 times the Earth's sunlight looks as the Earth does: the user's complaint, found.
- Nothing glows: a lava world is a matte ball. Its molten ground reaches the globe as bright paint.
- All air is the Earth's blue scaled by pressure: a scorched planet is violet. A planet that has lost its air
  (D261) is still drawn with air: the globe takes the pressure set, not what the planet keeps.
- A solar system of the user's own has no Globe view (Orbits and Chart only), its red giant is a flat dot; an
  invented planet's globe has no way out (zooming out serves the real sky alone).
- The sky behind is NASA's Deep Star Maps, from ESA's Gaia data: by `data/datasets.json` not for use that is sold.
- One look for all planets, kept in the browser.

**Planned** (`PLAN.md`): 33 ideas in six groups (light, the camera and heat; air and clouds; the ground without new
pictures; the sky; whole star systems; use) and 10 steps, about 20 sub-sessions (a guess): light, heat, clouds and
air, our own sky, many bodies, own solar systems on the globe, the way outward, use, the ground, extras. Rules kept:
60 frames a second, 16 pictures a program (programs by kind of scene), the Earth no worse, causes and not made-up
texture (fine shapes by lot, knowingly), other areas' files read and not changed.

**The trial** (`kit/trial.diff`, some 50 lines, in a scratch copy and the app's own drawing; `kit/make_sky.py`):
- The star by the planet's own star: 69° wide and blue-white from that planet. Kept as the aim of step 1.
- The Earth's clouds over an invented planet, as a stand-in: the gain is plain to see.
- A sky of our own: a galaxy worked out from inside (disc, bulge, arms, dust) and 330,000 stars by lot, in the two
  files' present form. Three runs: the first had no dust to speak of, the second counted near starlight twice.
- Heat glow by the black body's law: the numbers hold (a body gives back what it takes in), but no picture reads as
  glowing: on a lit side the star's light beats the glow below about 2,300 °C, the planet's picture holds the glow as
  paint, and a white-hot side looks like white paint until the camera lets it burn out. Six runs, more than the two
  budgeted: stopped. Glow comes after the camera.

**For the user to decide**: the order (the sky first if the app is sold soon); the real Earth's sky (ours everywhere
now, the real bright stars only from a list checked free); fine shapes by lot; glow true or stronger; two Windows
checks and their own speed test once.

**Checked.** Today's pictures and their causes in the code; the trial's pictures; type check, `npm test`, build.
**Guesses.** The count of sessions; speed with many bodies on a graphics card (never measured, D444); how good
clouds from the climate's coarse fields can look. **Faults found for Map Studio** (reported, not touched): on a
planet at 0.02 AU from the largest star the Planet Studio gives days of 15,243 °C, hotter than the star's face;
the star's size, temperature and light do not agree (65 against 126 Suns of light); the quick ground temperature
is 36,751 K.
