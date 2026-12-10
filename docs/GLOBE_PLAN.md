# The globe: your map as a planet, with the real Sun and Moon (D400, 10 December 2026)

A plan, not built. Concept pictures: `docs/research/globe/figures/`. A concept renderer drew every planet, shadow
and sky in them from real data; they are not the app (code and credits: `docs/research/globe/concept/`). Worked out
on the side branch `claude/side-17968754092507`.

## In short

- **A Globe tab beside Space**: the Earth, or any planet of the project, as a sphere in space. You can move freely,
  set any date and time, and change how it looks (picture `1-the-globe-workspace`).
- **Five views**: Map (your map on the sphere), Photo (the real Earth), Sun (the Sun where it really is), Moon (the
  Earth and the Moon together), Station (a camera on an orbit) (picture `2-four-views`).
- **Light and shadow are true to the date.** The Sun and the Moon are placed by astronomy. The Moon's shadow on the
  Earth and the Earth's red shadow on the Moon come out right for any eclipse, past or future. Checked: the 2024
  eclipse's shadow falls within 19 to 46 km of NASA's path (picture `3-light-and-shadow`).
- **Films like those from the Space Station**: a camera fixed to an orbit, dusk, night cities, the green glow of the
  upper air, sunrise over the edge, the glint on the sea (picture `4-one-orbit`).
- **Your map as a planet**: six looks (photo, atlas, tint, night lines, other colours, glass) made from your own map.
  A look is a set of settings you can change and keep (picture `5-your-map-as-a-planet`).
- **Any world**: your invented planets, Mars, Venus, Jupiter and Saturn with its rings, drawn the same way (picture
  `6-any-world`).
- **Powers of ten**: one long zoom out, from the station to the whole Earth, then to the Moon's orbit. There the
  globe hands over to the app's own Solar System and Galaxy maps (picture `7-powers-of-ten`).
- **60 frames a second comes first.** Measured here in software and scaled to a card like the user's (RX 6800), the
  views should take 2 to 10 ms of the 16.7 ms a frame may use (picture `8-keeping-60-fps`). That holds only with the
  savings below; drawn as the concept draws them, the heaviest views could take up to 26 ms. These are estimates:
  **the first step measures them on the user's PC.**
- **It touches nothing else.** It has its own folder and its own drawing surface, and it is loaded only when the tab
  opens. It reads the project's maps and planets and never changes them.
- **Five steps, about ten to twelve sessions** (picture `9-the-steps`). Each step can be used on its own.

## What the user asked (10 December 2026)

> "For space maps, I also want there to be a map of the earth as a sphere. And there should be a few view modes for
> it, like a photorealistic view, a view with the sun in it's properly place there, a view with the moon as well. But
> the top priority for this mode should be performance since the last thing I want is this running below 60fps.
> However the second highest priority is aesthetic and beauty and good graphics. [...] a view of the map I made but
> as a sphere, and I can customise how it looks as a planet [...] Ability to move my camera around. Simulate
> cinematics coming from something like for instance the international space station. Seeing the shadows the sun
> emits onto the earth and if the moon is in the way, even the shadow the moon emits. [...] the zoom out to the
> solar system, and the zoom out to the galaxy [...] this feature shouldn't interfeer with anything else we have
> made, as this is more of a side feature"

## The rules this plan keeps

1. **60 frames a second first.** Every view is designed against the 16.7 ms a frame may use, at the user's map size
   (1,916 × 1,118). A frame meter is always there to see. When a frame runs long, the next one is drawn a little
   softer, never slower. The speed is measured on the user's PC before anything beautiful is added.
2. **Beauty second, from causes**: physics and real data, never painted (D194). The blue edge comes from how air
   scatters light. Eclipses come from where the Sun and the Moon are. The night's cities come from NASA's
   photographs of the lights.
3. **A side feature that touches nothing.** It has its own folder, it loads only when opened, and it has its own
   drawing surface. It reads maps and planets without changing them. Kept maps and planets never change.
4. **Any date, any world.** The Sun and the Moon follow the date and the clock; a planet is a set of settings.
5. **Never remove or break a feature**: D127's globe in shots stays as it is.

## The views

| View | What you see | In the concept |
|---|---|---|
| Map | Your map's colours, borders and names on the sphere, lit like a lamp; names stay upright | picture 2 |
| Photo | The real Earth for the date and time: day and night, clouds, city lights, air | pictures 1, 2 |
| Sun | The Sun beside the planet, where it really is: a crescent of day, the night side's cities | picture 2 |
| Moon | The Earth and the Moon together, the phase true to the date | picture 2 |
| Station | A camera riding an orbit (the Space Station's by default), looking where an astronaut would | picture 4 |

The camera moves freely in every view: **orbit** (drag to turn, scroll to come closer), **fly** (keys), **station**
(fixed to an orbit), **follow the shadow** (rides along with an eclipse).

## Eighteen ideas for beauty

| # | Idea | What you see | In the concept |
|---|---|---|---|
| 1 | **Air from physics** | The blue edge, red sunsets, the band of twilight; the same method for any air (Mars pink, Venus thick) | yes (2, 4, 6) |
| 2 | **The real Sun for any moment** | Day and night, the seasons, the Sun in its place | yes (2) |
| 3 | **The real Moon** | NASA's colour and relief, its true phase, earthshine on its dark side | yes (2, 3) |
| 4 | **Eclipses both ways** | The Moon's shadow on the Earth with its soft edge; the Earth's shadow on the Moon, red with every sunset's light; the corona | yes (3) |
| 5 | **City lights that come on at dusk** | Warm lights fading in through twilight (NASA's Black Marble) | yes (2, 4) |
| 6 | **Clouds with shadows** | A layer above the ground; its shadows shift with the Sun | yes (2) |
| 7 | **The Sun's glint on the sea** | A bright path on water toward the Sun; land and ice do not shine | yes (4) |
| 8 | **Relief in low light** | Mountains lit and shaded from the app's own heights | yes (6) |
| 9 | **Detail where the camera is close** | Finer pictures (500 m) load for the region in view only | yes, one region (4) |
| 10 | **Real stars, sharp** | A star map made from the Gaia survey; stars stay points when zoomed in; the Milky Way | yes |
| 11 | **Glow of the upper air, aurora** | The faint green line at the night's edge (in); auroras around the poles (an idea, not tried) | partly (4) |
| 12 | **A camera like a photographer's** | Lens, exposure, glow, star spikes, grain, a film's colour curve | yes |
| 13 | **Camera rigs** | Orbit, fly, the station's orbit, follow the Moon's shadow | station only (4) |
| 14 | **Your map on the sphere** | Atlas, tint, night lines, glass; names upright (from D127's flat picture) | yes (5) |
| 15 | **A planet's look, edited and kept** | Air thickness and colours, sea and land colours, clouds, rings; saved looks | partly (5, 6) |
| 16 | **The zoom out to the Space maps** | The globe shrinks to a point and the Solar System map takes over, then the Galaxy | the frames (7) |
| 17 | **Time-lapse** | A day in twenty seconds: dusk sweeping round, the cities coming on; a year of seasons | no |
| 18 | **Pictures and films out** | Stills of any size (as posters, D354); video along a camera path, at full quality | no |

## Twelve ideas for speed

| # | Idea | What it saves | In the concept |
|---|---|---|---|
| P1 | **Spheres drawn by maths, not meshes** | Exact at every distance, no pieces popping in; one pass for the whole frame | yes |
| P2 | **The air's tables made once** | The hard part of the air, worked out when its settings change (35 ms here in software), not every frame | yes |
| P3 | **The air at half size**, scaled back up with care at edges | About three quarters of the air's work; the main saving in low views | no |
| P4 | **Steps only where they count** | Fewer steps for short paths through the air, crowded where the air is dense | partly |
| P5 | **Draw only when something changes** | A still globe costs nothing, so the rest of the app stays quick | no |
| P6 | **A size that gives way** | If a frame runs long, the next is drawn a little smaller and scaled up; full size again when still | no |
| P7 | **Quick while moving, sharp when still** | Half a second after the camera stops, one frame at full quality; pictures and films always at full quality | partly |
| P8 | **Pictures loaded in slices, packed for the card** | No stall when an 8k picture arrives; four to six times less memory | no |
| P9 | **Shaders prepared in the background** | The first preparation took 3.3 s here in software (a fraction of a second on a card); done behind a short fade, not mid-flight | no |
| P10 | **Positions safe at every scale** | Everything placed relative to the camera, worked out in double precision: nothing shakes near the Moon | yes |
| P11 | **Loaded only when the tab opens**, on its own drawing surface | The app starts and runs as today | no |
| P12 | **The frame meter, and the numbers measured first** | The plan's estimates replaced by the user's own, before building on them | no |

## Keeping 60 frames a second (picture 8)

Each frame of the concept was timed here in a software renderer (no graphics card), with and without the air. The
times were then divided by 1,000 and by 300: a card like the user's is usually that much faster than software. The
estimate is that range, at 1,920 × 1,080:

| View | Air's share of the work | As drawn for the pictures | With the savings (P3, P4) |
|---|---|---|---|
| Whole Earth (the photo view) | 58 % | 2.9 to 9.8 ms | 1.7 to 5.6 ms |
| Station, looking ahead | 70 % | 4.6 to 15.2 ms | 1.9 to 6.3 ms |
| Station, looking down, close detail | 74 % | 7.9 to 26.4 ms | 2.9 to 9.8 ms |

- With the savings, every view is under 10 ms even at the cautious end. Full screen (2,560 × 1,440) is about 1.8
  times these: the last row then reaches 18 ms at the cautious end, which is what the size that gives way (P6) is
  for.
- **The risk is stutters, not the average frame.** A stutter comes from a shader prepared mid-flight, an 8k picture
  sent to the card in one go, or a big memory clear-up. P8 and P9 are there for these. The frame meter shows the
  slowest frame of the last few seconds, not only the average.
- A computer without a usable graphics card (the desktop app then draws in software, D127) gets the still frame, at
  most a few a second: the tab says so, and nothing else slows down.

## How it stays apart from the rest

- **Its own folder** (`src/globe3d/`) and **its own bundle, loaded when the Globe tab first opens**. Nothing is loaded
  or started before.
- **Its own drawing surface** (a WebGL2 canvas of its own), so the map, terrain and space renderers are untouched.
- **Reads, never writes**: the project's map is read through D127's flat-picture path, which is not changed. So are
  the planet's heights and colours and the space maps.
- **Its settings are its own**: looks, camera paths and films are stored apart. Kept maps and planets do not change.
- **The pictures are an optional download** (about 30 MB, once; or shipped with the app, the user's choice below).
- Never opening the tab leaves the app exactly as today.

## Under the hood (for the developer)

- **One pass over the screen** (WebGL2): each pixel's ray is met with the spheres in view (the planet, its cloud
  shell, its air, the Moon, rings). Positions are relative to the camera, worked out in double precision on the CPU.
- **The Sun and the Moon** come from Meeus' formulas (`concept/astro.js`), with the Earth's turning from sidereal
  time. An invented planet takes its day, year and tilt from the project's settings where it has them, otherwise
  from the look's settings.
- **The air** follows Hillaire (2020): two small tables per look (light passing through, and light scattered many
  times), then a march along each pixel's ray with samples crowded low. Rayleigh and Mie scattering, ozone, and a
  thin glowing layer at 95 km. Any planet's air is a few numbers (`concept/scenes.js`, `air()`).
- **Shadows**: at every point, the share of the Sun's disc hidden by the Moon or by the planet (the overlap of two
  discs). In a lunar eclipse, the light bent through the Earth's air is reddened. Cloud shadows, and rings on their
  planet.
- **Surfaces**: the Earth from NASA's Blue Marble (day), Black Marble (night) and a cloud picture. The relief comes
  from the app's own heights (`data/earth-4096.bin`). Glint on water (GGX). The Moon reflects light the way the Moon
  does (McEwen's lunar-Lambert), from NASA's LRO colour and heights, with earthshine.
- **Stars**: a star map made from Gaia, Hipparcos and Tycho; when zoomed in, each star is drawn again as a point.
- **The finish**: glow (dual-filter bloom), star spikes, AgX colour curve, vignette, grain, dithering.
- **Your map**: D127's renderer draws the view as an equirectangular picture. The globe lays it over the sphere four
  ways (atlas, tint, night lines, glass) and draws names upright, as D127 does.
- **Invented planets**: the planet's colour picture and heights, 4,096 × 2,048 in the concept. For close views, the
  finer pattern (D369) is needed, and the cells must not show (picture 6, below).
- **The handover**: at about 1.5 million km, the frame cross-fades to the Solar System map (D208: true to scale) with
  its camera matched (direction and scale); further out, to the Galaxy map.
- **Exports**: stills through the poster path (D354); video frame by frame at full quality (P7).

## Data and licences

| Data | From | Terms |
|---|---|---|
| The Earth by day (Blue Marble, 2004) and at night (Black Marble, 2016), 8k; 500 m for close regions | NASA, through GIBS | NASA pictures: free to use, with credit |
| Clouds 8k; Mars, Venus, Jupiter, Saturn and its rings, 2k | Solar System Scope | CC BY 4.0: credit |
| The Moon: colour 4k, heights | NASA Scientific Visualization Studio (CGI Moon Kit, from LRO) | free to use, with credit |
| Stars 4k | NASA Scientific Visualization Studio, Deep Star Maps 2020 (Gaia DR2: ESA/Gaia/DPAC) | credit as asked; Gaia's data are CC BY-NC 3.0 IGO: no use that is sold without ESA's leave (D401) |
| Heights, borders, places, rivers | The app's own data | as today |

The download for the photo look: about 30 MB (day 4.8, night 2.6, clouds 11.1, Moon 2.7, stars about 8 once
packed). Detail regions: about 3 MB each.

## What the concept checked, and what it did not

- **Checked**: the eclipse shadow's place against NASA (2024: 19 to 46 km). The shaders build and draw in a
  standard WebGL2 renderer. 32 frames at 1,920 × 1,080, 1 to 8 s each in software. The app's own Space maps draw
  inside the same page (the handover frames). The air's share of the work (58 to 74 %).
- **Not checked**: any speed on a graphics card. Colours and brightness on the user's screen. Eclipse pictures beside
  photographs (only the geometry was checked). The station's orbit is the right kind (51.6°, 420 km, 93 minutes), not
  the real station's place on that date.

## Not known yet

- **The speed on the user's PC**: estimates only (above). Step G1 starts by measuring.
- **Stutters**: how long shaders and pictures take to prepare on the card. Measured in G1.
- **Close views of invented planets show their cells** (picture 6, found by the concept): from 2,500 km the
  mountains of the test planet show the shapes of the cells they are built from. This is the planets' own open fault
  (D344); the globe needs the finer pattern (D369) and that fault mended before close views. Views from afar are
  fine.
- **Close station views of the Earth**: the cloud picture is 5 km a pixel and soft close up. Sharper clouds are a
  large download.
- **Real clouds of a chosen day**: NASA has a picture of every day, but separating cloud from ground was not tried.
- **Aurora**: not tried.
- **The handover to the Space maps** (matching scale and brightness): built (D405); not measured on a graphics card.

## The steps

Picture `9-the-steps`. Each step: tests, a decision entry, the docs, a look in the test browser at the user's map
size. Kept maps and planets unchanged; no other part of the app changes.

| # | Step | After it, the user can | Sessions |
|---|---|---|---|
| G1 | The globe and the real Sun (**done**, D401: a Globe studio) | open a Globe tab; see the Earth as a photo for any date and time (day and night, air, clouds, city lights, stars); move freely. **First: the frame meter and a test of speed on the user's PC**; then the savings P3 to P12 as the measurements ask | 2 to 3 |
| G2 | Your map on the globe (**done**, D402) | see the map, atlas, tint, night and glass looks made from their own map, names upright; change a look and keep it | 2 |
| G3 | The Moon and the shadows (**done**, D403) | the Moon; eclipses both ways; the corona; earthshine; the Sun and Moon views | 2 |
| G4 | Any world (**done**, D404) | the project's invented planets (their cells' pixels show below about 1,500 km: not mended), the real planets, rings; the planet look editor | 2 |
| G5 | Films (**done**, D405) | camera paths (orbit, station, following the shadow, out to the galaxy); the zoom out to the Space maps (the galaxy's picture not shown close to its plane, where it blurs); pictures and video out | 2 to 3 |

About ten to twelve sessions' work, all in one session (the user, 10 December). The shortest way to a beautiful,
fast Earth: G1 alone.

## Choices for the user (recommendations first)

1. **Where it lives**: a Globe tab of its own (recommended: nothing else changes), or a view inside the Space tab (one
   tab fewer, but it shares the space maps' screen).
2. **The pictures (about 30 MB)**: downloaded the first time the tab opens (recommended: the app stays small), or
   shipped inside the app.
3. **When to build**: whenever the user says. It depends on nothing else in progress, and nothing depends on it.

Not answered; built with the recommendations as near as the app allows (D401): a studio of its own (the app's pages
are studios), and the pictures shipped with the app (16 MB once packed), as there is no place to download them from.

## Learned from others (read, not tried)

- Hillaire 2020, *A Scalable and Production Ready Sky and Atmosphere Rendering Technique* (Computer Graphics Forum
  39(4)): the air's two tables and the march; the method behind Unreal Engine's sky. The concept follows it.
- Bruneton and Neyret 2008, *Precomputed Atmospheric Scattering*: the first full tables of the air, for views from
  the ground to space.
- Meeus 1998, *Astronomical Algorithms*: the places of the Sun and the Moon (the concept's eclipse check rests on it).
- McEwen 1991, *Photometric functions for photoclinometry and other applications* (Icarus 92): how the Moon reflects
  light, which is why the full Moon looks flat.
- Walter and others 2007, *Microfacet Models for Refraction through Rough Surfaces*: the GGX glint on water.
- Bjørge 2015, *Bandwidth-Efficient Rendering* (SIGGRAPH): the dual-filter glow, cheap on any card.
- Celestia, SpaceEngine, Google Earth: planets from orbit at every scale. Their lessons: positions relative to the
  camera, and pictures loaded by region and by distance.
