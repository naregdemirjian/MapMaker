# Globe view: decisions (D1000 to D1999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D1000. The rules: `docs/STREAMS.md`.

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
