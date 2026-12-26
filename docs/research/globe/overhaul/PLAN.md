# Globe view: the overhaul, planned (D1000)

22 December 2026. A plan only: nothing in the app is changed. The user's words are on `docs/streams/globe.md`.

## In short

- **Asked for**: the globe made far better to look at and to use, above all for planets that are not the Earth and
  for star systems with several worlds; clouds; hot worlds that glow; light and air done properly; "realistic view
  options" (a gigantic star was not bright, nor the planet beside it); a backdrop of our own that needs no licence;
  the globe working with linked solar systems. Not now: the planets' own ground pictures.
- **Seen today** (section 1, pictures in `today/`): an invented planet has no clouds; the globe draws the Earth's Sun
  for every planet, whatever its star; nothing is ever brighter or darker; nothing glows; all air is the Earth's
  blue; a solar system of the user's own has no Globe view at all; an invented planet's globe has no way out to the
  user's own system, star map or galaxy; the sky behind is not free for an app that is sold.
- **The plan**: 33 ideas in six groups (section 3), built in 10 steps (section 5), about 20 sub-sessions (a guess).
  The order follows the user's own list: light first, then heat, clouds and air, our own sky, then whole systems.
- **First trials** (section 2, `sheets/`, `aim/`): in a scratch copy, in the app's own drawing: the star at its true
  size and colour, clouds on an invented planet, a sky of our own. They work. Heat glow has no good trial picture
  yet: it needs the new camera first.
- **Yours to decide**: section 6.

## 1. What is seen today, and why

Four planets made in the Planet Studio and one solar system of the user's own, photographed in the test browser at
the user's map size (kit: `kit/`). Sheets: `sheets/1-…jpg` to `sheets/4-…jpg`.

| Seen | Why |
|---|---|
| An invented planet has **no clouds**: an Earth-like one is a hazy blue ball, from low orbit a blank haze | The globe knows one cloud picture, the Earth's, and uses it for the Earth alone |
| **Every planet has the Earth's Sun**: the same small white disc, whatever star it has and however near it is | The globe is not told the planet's star at all: not its size, its colour or its light |
| **Nothing is ever brighter or darker**: a planet with 315,000 times the Earth's sunlight looks as the Earth does | The star's light is always counted as 1 and the camera never changes |
| **Nothing glows**: a lava world is a matte ball, black at night | The ground gives no light of its own; molten ground comes to the globe as bright paint |
| **All air is the Earth's blue**, only thicker or thinner: a scorched planet is a violet ball | The air is the Earth's, scaled by the pressure; not by what it is made of or by its star's colour |
| **A planet that has lost its air still has air** on the globe (the giant star's planet: "it leaked away to space") | The globe takes the pressure set, not what the planet keeps (D261) |
| **A solar system of your own has no Globe view**; its red giant is a flat orange dot | The View menu offers Orbits and Chart there; bodies without a map are dots |
| **An invented planet's globe has no way out**: zooming out leads nowhere | Zooming out is built for the real sky only (the real solar system, the real stars, the Milky Way) |
| **The sky behind** is NASA's picture made from ESA's star data | By the app's own records: free only for use that is not sold |
| **One look for all planets**, kept in the browser, not in the project | So it is lost on another computer and cannot differ between worlds |
| The Sun's glare is a shapeless white blob; the views offered are the Earth's | Small things, mended along the way |

One limit behind several of these: the drawing handles one planet, one moon and one sun, and reads 16 pictures,
the most Direct3D allows (D437). Many bodies and clouds of their own need it rearranged (step 5).

## 2. First trials

Some 50 lines changed in a scratch copy (`kit/trial.diff`), the same planets photographed again
(`kit/planet-aim.mjs`). Sketches of the direction, not the finished look.

- **The star as it is** (`aim/giantstar-star.jpg`, `aim/giantstar-transit.jpg`): size, colour and light taken from
  the planet's own star. Seen from that planet its star is 69° wide (the Sun from the Earth: half a degree) and
  blue-white. Still wrong: its face is flat, no grain, no proper glare.
- **Clouds** (`aim/earthlike-whole.jpg`, `aim/earthlike-low-orbit.jpg`): the Earth's cloud picture laid over the
  invented planet, only to show what clouds do for it. The built ones come from the planet's own weather.
- **A sky of our own** (`aim/sky-whole.jpg`, `aim/sky-behind-planet.jpg`, `kit/make_sky.py`): a galaxy's disc, bulge,
  arms and dust worked out as seen from inside it, and 330,000 stars drawn by lot from the same model. Nothing is
  taken from a photograph or a catalogue. Three runs; still coarse in places, the stars a little too bright.
- **Heat glow** (`aim/giantstar-white-hot.jpg`, `aim/lava-whole.jpg`): the numbers work (a body gives back as heat
  what it takes in: checked), but no picture reads as "glowing" yet. What was learnt:
  - On a lit side the star's light beats the glow until dark rock is hotter than about 2,300 °C: a lava world
    at 1,900 °C glows a third as bright as it is lit. Glow rules night sides, shadows, eclipses and the very hot.
  - The planet's picture holds molten ground as bright paint, so the globe lights it like sand. The globe must be
    told "molten, this hot" instead.
  - A whole white-hot side looks like white paint unless the camera lets it burn out and flood. So glow comes
    after the camera (step 1), and gets a strength setting.

## 3. The ideas

What the user would see; in brackets, what it is made from.

**A. Light: the star, the camera, the heat**

1. **The star as it is**: its true size, its colour by its temperature (a red dwarf orange, the Sun white, a hot star
   blue-white), darker and redder toward its edge, a grainy face, spots and a corona. A red giant truly giant.
   (The planet's own star; the eight kinds of star of own solar systems.)
2. **Light in true amounts**: a planet gets what its star gives at its distance. The star's face, lit ground, glow,
   city lights and the sky's stars all on one scale of real brightness.
3. **The camera, three ways** (the "realistic view options"): *As the eye* (adapts to what is in view, as stepping
   out of a dark room); *True brightness* (a fixed setting on a scale from starlight to a star's face: beside the
   giant star all is blinding, far out nearly dark); *Everything visible* (as today, for reading the map). A small
   line says how bright it truly is there.
4. **Glare**: the brighter a thing truly is, the more it floods the picture: burnt-out white, a soft veil, streaks.
5. **Two and three suns**: each star of the system lights the planet in its own colour: two shadows, two-coloured
   twilight. (The Planet Studio already allows a second star.)
6. **Light from the neighbours**: a moon's dark side lit by its planet, a night side lit by moons and rings.
7. **Shadows between worlds**: eclipses and transits for any pair, their edges as soft as the star is wide.
8. **Hot ground glows**: dull red from about 550 °C in the dark, then orange, yellow, white. (The planet's own
   temperatures by day and night; its own molten ground.) It lights haze and clouds from below. A setting from
   true to stronger.

**B. Air and clouds**

9. **Clouds for every planet with weather**: where its rain falls each month, where its winds meet and rise, as much
   as its own cloud setting says; none without air, a closed deck on a hothouse. (The planet's own climate.)
10. **Clouds with height**: two layers, their shadows on the ground and each other, pink at the day's edge.
11. **Clouds that move**: drifting with the planet's own winds as the clock runs, changing with its seasons. **Dropped
    by the user, 25 December: "the clouds shouldn't move".**
12. **Air by what it is made of**: the colour of sky and haze from its gases, its pressure and its star's colour.
13. **The day's edge**: the thin bright line of air, twilight in the star's colours, the sky at a total eclipse
    (black today: a fault on record).
14. **Dust and haze of dry and hot worlds**: dust where it is dry and windy, a glowing haze over molten ground.
    **Still dust tried once beside NASA's Sahara and Mars and left out (D1254).**
15. **Aurora, lightning, night glow**: only as settings the user turns on (the planet model has no cause for them).
    **Not built: no cause, and nobody asked.**

**C. The ground, without new pictures**

16. **Each kind of ground reflects in its own way**: ice bright, seas mirroring the star at its true size and
    colour, lava dull. (The planet's own cover.)
17. **Mountain shadows at a low sun**. (The planet's own heights.)
18. **Rings**: their shadow on the planet, the planet's on them.
19. **Worlds without a map** (giants, small moons, planets not yet mapped): plain lit balls in their own colour
    in place of flat dots.

**D. The sky behind**

20. **A sky of our own**: needs no licence, replaces NASA's and ESA's.
21. **The sky of where you are**: when the planet's system lies in a galaxy or star map of the user's own, the sky
    is that place's: its band as seen from there, the user's own neighbouring stars as the bright stars.
22. **Sister worlds in the sky**: the system's other planets and moons where they truly stand.

**E. Whole star systems**

23. **A Globe view for your own solar system**: every star, planet and moon a lit world in one space.
24. **Each planet wears its own map**: a planet linked to a map shows that map's land, sea, clouds and air.
25. **Flying between worlds**: a list of the system's bodies, a smooth flight from one to the next; orbit lines and
    names that can be switched off; sizes true or enlarged.
26. **One zoom outward along your own links**: planet, its moons, its solar system, your star map, your galaxy;
    it ends where your links end.
27. **Moons of your own**: phases, eclipses; a finder for the next eclipse or transit of any pair.
28. **The world's own clock**: its day, year and seasons; midnight sun and polar night seen.

**F. Use**

29. **Looks kept with each planet, in the project**.
30. **The Look panel in order**: Light, Air and clouds, Sky, Camera; three ready looks (True, Clear, Showy); every
    effect can be switched off.
31. **Views that fit any world**, and **standing on your planet**: the sky from a place on the map, its suns, moons
    and rings overhead.
32. **Films and stills of systems**: a flight through the system, a year in a minute, an eclipse. **Built (D1253).**
33. **Speed**: the drawing remade for many bodies, 60 frames a second measured at every step.

## 4. The rules it keeps

- **60 frames a second first** (D443). Speed was never measured on a graphics card (D444): the test browser draws
  in software. The user's own speed test (Pictures and films, Speed test) gives the numbers to hold.
- **16 pictures a program** (D437): the scene program is full. Programs by kind of scene (an invented planet needs
  no Moon and no city lights: three places free), proved by the test that counts them and the Windows check.
- **The Earth looks no worse; kept planets never change.** The globe's look is not kept data (D341).
- **Causes, not made-up texture** (D194): clouds, glow, air and sky are placed by the planet's and the galaxy's own
  models. Their fine shapes (a cloud's edge, a star's grain, a dust lane) are drawn by lot, knowingly, as the
  rivers' small bends are (5 December).
- **The user invents** (D387): no city lights without cities, no aurora unasked; everything can be switched off.
  Panels in the plain look (D662).
- **Not in this plan**: the planets' ground pictures (the user: not now); the coarse pixels close in stay.
- **Other areas' files** are read, not changed. Shared files get one line each (`map-views.ts`: the Globe view for
  own systems; `links.ts`: the way out; `data/datasets.json`: the sky's entry). What must change in another area
  goes on its page as a request.

## 5. How it is made

Each step: one to three sub-sessions on `claude/globe`, one at a time; pictures before and after at the user's map
size with this kit; type check, `npm test`, build; a decision entry; joined into the joined copy. Sessions: a guess.

| Step | After it you see | Ideas | Sessions |
|---|---|---|---|
| 1. Light (**built**, D1001 to D1006) | the star as it is; true light; the camera's three ways; glare | 1 to 4 | 1 |
| 2. Heat (**built**, D1007 to D1010) | hot worlds glow | 8 | 1 |
| 3. Clouds and air | clouds of the planet's own weather (standing still: the user); air by its makeup; the day's edge | 9 to 13 | 3 |
| 4. Our own sky | NASA's and ESA's picture gone | 20 | 1 |
| 5. Many bodies | moons, two suns, shadows, neighbours' light, plain balls, rings | 5, 6, 7, 18, 19, 33 | 3 |
| 6. Your solar system on the globe (**built**, D1150, D1151, D1167 to D1175) | its Globe view; planets wearing their maps; flying between; clocks | 23, 24, 25, 27, 28 | 3 |
| 7. Outward (**built**, D1185 to D1192) | the zoom along your links; the sky of where you are; sister worlds (with step 5) | 26, 21, 22 | 2 |
| 8. Use (**built**, D1200 to D1212) | looks kept per planet in the project; rings easy to find; the panel; views; standing on a planet | 29, 30, 31 | 2 |
| 9. The ground (**built**, D1220 to D1230) | reflection by kind of ground; mountain shadows | 16, 17 | 1 |
| 10. A last look, films (**built**, D1240 to D1254) | the whole globe walked through, its faults mended; three ready films of your system; still dust tried and left out | 32, 14, 15 | 1 |

For the sub-sessions:

1. **Light.** `specOf` hands the star on (`derive(def).stars`: light, temperature; size worked out from those two,
   as the model's own three do not agree, section 7); `makeFrame` sets the light by the star's light and distance,
   its colour by temperature, its face as light over its size in the sky. The camera's setting is applied before
   the scene, so that half floats (65,504) hold. *As the eye*: metered from the picture (its smallest copy) and
   eased; it replaces the Sun filter of D446, which greys a star that fills the view. The Sun's photograph stays
   for the Sun; other stars get a face drawn by rule. The Earth's frame must come out as before (a test).
   **Built (22 December; D1001 to D1006; pictures in `step1/`).** Departures: white is the Sun's 5,772 K, not 6,500
   (the Sun stays white); the eye gets used to nine tenths of the light and half the star's colour; the glare is
   worked out in the last pass for a star small in the picture; a star that fills the picture is burnt out to
   white, spills its light through the glow's copies and glows along its edge (D1006: brilliance first; its grain
   only by cause and only where the camera is set for its face); the eye still closes for a star through a long
   lens, as D446's filter did, and no longer in an ordinary view; the sky's stars are never dimmer than before
   unless the user asks for their true light or a star fills the picture; the eye does not open to the dark where
   the solar system's map shows; under Everything visible an invented planet shows its own star too (a large one
   burnt out as under the eye, and no Sun filter); no corona of an invented star; a planet with two stars is lit
   by the main one (step 5). One sub-session, and a second pass for the star's face.
2. **Heat.** The ground's temperature by day and night (`climate/diurnal.ts`, the climate's months) and its molten
   ground (the cover) as one small picture; its light as a black body's (`1.38e6·exp(−25,924/T)` of the picture's
   units, colour by Wien: in the trial). Molten ground reflects as dark rock. A setting for its strength.
   **Built (22 December; D1007 to D1010; pictures in `step2/`).** First the scene's programs by kind of world (room for
   two more pictures, and only what a world needs is made at the start). Departures: the temperature is worked out in
   the program from the Studio's months, its star's light there and then and a small table of the heat stored by day
   (two small pictures, not one), never hotter than its star can make it; the light by two exponentials, a black body's
   colour; the eye takes glowing ground as a day of the same light and may open further before it; molten rock has no
   matt reflection at all, and its mirror's glint of the star is not drawn (step 9); hot worlds without air are grey
   rock, not olive; every invented planet's air is drawn as it is (none where it leaked away). The setting is called
   "Heat glow" (the lens has a "Glow"). The clouds of step 3 have their light from below waiting: `glowUnder`.
3. **Clouds and air.** A cover field by month from the rain, the meeting winds and the lift of mountains
   (`hydroclimate.ts`, `cloudsByLatitude`), scaled to the planet's cloud setting; fine shapes by lot, stretched
   along the wind; two layers; moved along the winds (two phases blended, so it never jumps). Made when the globe
   opens, kept as the planet's other globe pictures are. Air: scattering by the gases and the pressure the planet
   keeps (`airState`, D261: none where it leaked away), the star's colour from step 1. The Earth keeps its
   photographed clouds.
4. **Sky.** `kit/make_sky.py` made into a build script that writes the two sky files in their present form, so
   the drawing does not change; finer, without the trial's blocks; the credits and the datasets' entry changed.
5. **Many bodies.** A list of bodies in the scene program (still no meshes): the world in view in full, the others
   lit balls; shadows and neighbours' light by the spheres' own geometry, as the Moon's eclipses are today; a second
   and third star as further lights (the air's cost measured; in the quick quality they may light the ground only).
6. **Own solar systems.** A scope `own` for the Globe view; bodies and their places on a date from the solar
   system area's own code, read only; a planet linked to a map wears that map's globe pictures (the nearest one or
   two in full); the list of bodies and the flight use the camera paths there are.
7. **Outward.** `globeReach` widened for own systems, star maps and galaxies; far out their own views are layered
   in, as the real sky's are today (agreed on those areas' pages first). The sky of a place: step 4's script run
   in the app from the galaxy's own model.
8. **Use.** The look into the map's settings (the project's format number only if it must: claimed first).

## 6. Decisions that are yours

1. **Go, and in this order?** Recommended as listed. If the app is to be sold soon, step 4 (the sky) first.
2. **The real Earth's sky.** A sky of our own has invented stars: right for invented worlds, but over the real Earth
   the real constellations would be gone. Recommended: our own sky everywhere now; the real bright stars added for
   the real Earth only if a list free of any licence is found and checked in step 4. Not checked yet.
3. **Fine shapes by lot** (clouds, a star's face, the sky's dust): recommended yes; placed by causes, never by lot.
4. **Glow**: true by default with a setting to make it stronger (recommended), or stronger from the start.
5. **Two checks on Windows** (4 minutes each), after steps 1 and 5; and **your speed test once now**, so that the
   numbers to hold are known.

## 7. What was checked, what is a guess, faults found

- **Checked**: today's pictures and their causes in the code; the trials, run in the app's own drawing (software
  rendering, so nothing about speed); the glow's numbers against the energy a body takes in. After writing this:
  type check, `npm test`, build (documents only).
- **A guess**: the count of sessions; that many bodies hold 60 frames a second on the user's card; how good clouds
  from the climate's coarse fields (512 × 256) can look; the licence of any outside star list.
- **Licences, by the app's own records, not checked again at their sources**: only the star backdrop is marked "not
  for use that is sold". The globe's other pictures are marked free to sell with a credit line (NASA's Earth and
  Moon; Solar System Scope's clouds, Sun and planets, CC BY 4.0). The star maps' catalogue (HYG) is CC BY-SA 4.0.
- **Faults found in the Planet Studio's numbers** (Map Studio's area; reported, not touched), on a planet at
  0.02 AU from the largest star: its days are given as 15,243 °C, hotter than its star's own face (about
  11,700 °C); the star's size, temperature and light do not agree (size and temperature give 65 Suns of light, the
  model says 126); the quick formula for the ground's temperature gives 36,751 K.

## Where things are

- `today/`: the globe today. `aim/`: the trials. `sheets/`: both side by side, with captions.
- `step1/`: step 1 as built: `sheets/` (before left, now right; sheets 1 to 3 with the state as first joined
  between them, D1006), `today/` and `now/` (single pictures).
- `light/`: the light of D1019 as built (D1020 to D1026), between step 2 and step 3: sheets 1 to 10 (today, now, a photograph).
  Its departures from the proposal: `step3/BRIEF.md`, section 0, first paragraph.
- `step2/`: step 2 as built: `sheets/` (before, now at True, now at × 8), `today/` and `now/` (single pictures).
- `step7/`: outward along the user's links and the sky of a place: the sheet, the film out and home, the stars round the Sun
  before and now.
- **`overview.jpg`: today's globe in twelve pictures, beside three from the start.** `step10/`: the faults mended, before beside now; a film of
  an own system; the dust that was not kept.
- `kit/planet.mjs`: makes a planet in the Planet Studio and photographs its globe (`node kit/planet.mjs <out> <port>
  <name> <preset or -> '<sliders>'`); `kit/own.mjs`: a solar system of one's own; `kit/planet-aim.mjs` with
  `kit/trial.diff`: the same in a scratch copy with the trial in it; `kit/make_sky.py`: the sky; `kit/sheets.py`:
  the sheets. `kit/README.md`: how to run them.
