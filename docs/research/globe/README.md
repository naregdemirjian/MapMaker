# The globe: concept pictures (D400)

The pictures of `docs/GLOBE_PLAN.md`, and the concept renderer that drew them. The plan is not built: this folder is
the evidence for it, not a part of the app.

## The figures (`figures/`, 1,800 pixels wide)

| Figure | What it shows |
|---|---|
| `1-the-globe-workspace` | A mock-up of the Globe tab in the app's own look; the globe in it is a real frame |
| `2-four-views` | Map, Photo, Sun, Moon |
| `3-light-and-shadow` | The 2024 eclipse from afar and from close, the corona, the 2025 lunar eclipse, the Moon's hard shadows |
| `4-one-orbit` | Six moments of one orbit of a station at 420 km |
| `5-your-map-as-a-planet` | Six looks of the same map |
| `6-any-world` | An invented planet (and a fault found close in), Mars, Venus, Jupiter, Saturn |
| `7-powers-of-ten` | From the station to the galaxy; the last three frames are the app's own Space maps |
| `8-keeping-60-fps` | The speed estimate, and the same view with and without the air |
| `9-the-steps` | G1 to G5 |

## The concept renderer (`concept/`)

WebGL2, one pass over the screen; the same shaders a graphics card would run, drawn here in software (SwiftShader).

| File | What it does |
|---|---|
| `astro.js` | The Sun and the Moon by the date (Meeus), the Earth's turning, eclipse geometry |
| `globe.js` | The renderer: spheres by ray, the air (Hillaire 2020), shadows and eclipses, surfaces, stars, glow and finish |
| `scenes.js` | Loads the pictures and the app's data (heights, borders, places, rivers); builds a frame from settings |
| `shots.js` | Every frame of the figures, and the timing variants for the speed estimate |
| `appmaps.js` | Draws the app's Solar System and Galaxy maps for the zoom out |
| `capture.mjs` | Draws shots in a test browser and saves PNGs, with their times |
| `figures.mjs` | Lays the frames out as the figures (and computes the speed estimate) |
| `fetch-data.sh`, `prep.py`, `planet.py` | Download the pictures, prepare them, prepare the invented planet |

## Making the pictures again

All in a scratch folder (`<s>`), not in the repository; about 150 MB of downloads and a few minutes of drawing.

```bash
sh docs/research/globe/concept/fetch-data.sh <s>
```

```bash
python3 -m venv <s>/venv && <s>/venv/bin/pip install numpy pillow tifffile imagecodecs OpenEXR
```

```bash
<s>/venv/bin/python -I docs/research/globe/concept/prep.py <s>
```

```bash
node docs/research/planet-realism/scripts/stage3/s3.ts <s>/planet/cache 3 <s>/planet/out
```

```bash
python3 -I docs/research/globe/concept/planet.py <s>/planet/out <s>/prep
```

```bash
node docs/research/globe/concept/capture.mjs <s>/prep photo:1280:720:2,map:960:540:2,sun:960:540:2 <s>/frames
```

```bash
node docs/research/globe/concept/figures.mjs <s>/frames docs/research/globe/figures
```

The figures need these frames at 960 × 540 with 2 × 2 samples (`name:960:540:2`): map, photo, sun, moon,
eclipseFar, eclipseNear, corona, lunar, moonClose, iss1 to iss6, lookPhoto, lookAtlas, lookTint, lookNight,
lookAlien, lookGlass, invented, inventedLow, mars, venus, jupiter, saturn, earthMoon, solarInner, solarAll, galaxy,
costIss2NoAir; and photo at 1280 × 720. The speed estimate's times are in `figures.mjs` (`TIMED`): they come from
`capture.mjs`'s printout for photo, iss1, iss2 and the cost variants (`costPhoto8`, `costPhotoNoAir`,
`costIss1NoAir`, `costIss2_8`, `costIss2NoAir`).

## Credits

- The Earth by day: NASA Earth Observatory, Blue Marble Next Generation (Reto Stöckli), through NASA GIBS.
- The Earth at night: NASA Earth Observatory, Black Marble 2016 (Suomi NPP VIIRS), through NASA GIBS.
- Clouds (8k), Mars, Venus, Jupiter, Saturn and its rings (2k): Solar System Scope, CC BY 4.0
  (solarsystemscope.com).
- The Moon: NASA's Scientific Visualization Studio, CGI Moon Kit (LRO LROC colour, LOLA heights).
- Stars: NASA/Goddard Space Flight Center Scientific Visualization Studio, Deep Star Maps 2020. Gaia DR2:
  ESA/Gaia/DPAC.
- Heights, borders, places, rivers, the invented planet and the Space maps: Map Maker's own data and code.
