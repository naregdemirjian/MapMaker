# Step 5a's hand-over: many bodies (for 5b, the suns, and 5c, moons, sister worlds, rings)

25 December 2026. **In the app nothing is changed.** On the branch: the numbers (`src/globe3d/bodies.ts`,
`src/ui/globe-bodies.ts`, their tests; D1110). Tried in a scratch copy: the drawing (`../kit/bodies/`; D1111). Pictures:
`sheet.jpg` (the six scenes beside photographs), `real.jpg` (the same drawing on Saturn and Jupiter, from about where
the spacecraft stood).

## What it costs (software drawing: against the same view with one star and no neighbours)

| Round the world | The whole planet: on the move, at rest | Low over its day | Low, a star at the horizon |
|---|---|---|---|
| two suns | 1.13, 1.25 | 1.11, 1.23 | 1.05, 1.11 |
| three suns | 1.32, 1.55 | 1.18, 1.44 | 1.18, 1.45 |
| one ball | 1.02, 1.04 | 1.02, 1.03 | |
| four balls | 1.05, 1.08 | 1.02, 1.05 | |
| eight balls, six shadows falling at once | 1.20, 1.35 | 1.24, 1.67 | |

Two runs of eight rounds each, turn about, within 0.09 of each other. The aims (two suns 1.33, four balls 1.10) are met; the
rings' light costs nothing that could be measured. **The dearest parts**: of a second sun at rest, its light in the air (two
thirds of what it adds), then the ground and clouds lit once more; of many balls, not the balls but shadows that fall at
once, asked for at every step of the air (without them eight balls cost 1.03). Six at once is contrived: a real system has
none or one.

**One star, no neighbours, costs what it costs now**: its programs are letter for letter today's, thirteen views the same to
the last dot. No program reads a picture more (Earth 14, planet 8, invented 11, hot 13, all 16). With the new parts a
program's text grows by 15 % (suns), 13 % (balls), 30 % (all): on the Windows check look at the time to prepare them.

## The way to build it

1. **Ask** `systemOfMap(space)` once for the map open, then each frame `aroundAt(world, system, time)`: suns and balls in km
   from the world's middle, in the globe's axes; `null`: the world's own star alone, to the last digit. A planet whose
   settings have a second star and that lies in no system: `pairSystem`.
2. **`bodiesFrame`** (the trial's new `bodies-frame.ts`) turns that into what the drawing takes, in doubles, relative to the
   camera. It can go in as it is; the `trial…` parts of `view.ts` are for the kit alone.
3. **Programs**: three parts added to a world's kind only when a frame needs them: `SUNS`, `BALLS`, `RINGLIGHT` (`switched`, as
   D1007). `renderer.ts`'s `prepare` and `foresee` must ask for the program with its parts, or a first moon in view waits for
   the card.
4. **Numbers into a uniform block** (std140): all parts together take some 270 vectors, WebGL2 promises 224. The trial sets
   plain arrays.

**5b, the suns** (`SUNS`): a loop over further lights after the first star's own code, on ground, the sea's mirror, clouds and
air, each with its own width, height and shadows; their faces; a glare each in the last pass. In the air it is asked for at
every second step. Still to do: the glow along a large second star's edge, its spill, grain and spots; the meter beside a
star (`besideStar`) knows the first alone; the table of the air's many-times scattered light is made for the first star's
width; a sun of under a thousandth of the light should be seen but light nothing. On clouds with height (D1081; the
patch lights them too) one view was looked at, two sunsets: right.

**5c, the bodies** (`BALLS`): the farthest first, laid over what is behind them; rock by the Moon's law, air and cloud as a
matt globe with a soft day's edge and a thin lit rim against the star. Shadows are a list of who throws one on whom now
(`shadesNow`, mostly empty), those on the world first. A neighbour's light only where no sun is up. Points of light go with
the stars' (`starLightFor`). Rings' light (`RINGLIGHT`): a small table by height and hour, 1 ms a frame. Still to do: names and
clicks on bodies; the finder in the panel (`pairsOf`, `nextOfAny`); rings round a ball; the real Moon's program (`MOON`) has its
own shadow code, not joined with balls; a ball far off and small is only as exact as single numbers are.

**Faint light in the look.** A moon's light is a millionth of the day's: true, it is black beside anything sunlit. The trial
writes it on the scale the eye's cells answer by (`faintShown`, `FAINT`), after the eye's opening; under "True brightness" as it
is. A lamp goes by it as one number. The rings' light is a picture of its own: the same law with the power 1 (`RING_FAINT`),
before the eye's opening, so that its bright and its dark half stay apart.

## Tried and not kept

- Faint light by a fourth root (D446's way): a giant's dark side a third as bright as its day; by a cube root: a moon's dark
  side black; the eye's law by its half power: shadows on a giant brown, not black.
- The rings' light by the moons' numbers: Saturn's two night halves alike; on the ground alone: the night's clouds, which show
  it best, stayed black; let through by the star's height (one scattering in a layer): no better with rings as uneven as Saturn's.
- Red light in every shadow of a world with air: a moon's shadow on its giant orange. Now only on a smaller body in a larger one's.

## Short of the mark, and guesses

- **The evening moon, and a ringed night from behind**, are right but dim as the globe opens: the eye opens half way while
  something sunlit is in view (D1023). Two stops more show them (sheet, 2 and 5). A setting of the eye, not of the bodies.
- **Saturn's night** away from the rings' lit side is too bright: 1 to 2.4 against the other half; in Cassini's published
  picture 1 to 12 or 15 (its contrast may have been raised). Two tries; stopped.
- **A ball without a map is a plain ball** (D194). Banded giants come with step 6's maps.
- Guesses: how much light a body sends back, from the colour the user gave and its size (`surfaceOf`); where in the room that
  keeps the planet's orbit (Holman and Wiegert 1999) a pair stands: by lot.
- Nothing is timed on a real card.

## Found on the way, not this area's

- The solar system map draws Jupiter's moons at wrong places (Io 88 degrees off, Ganymede 99): `src/space/solar.ts`, D1110.
- A moon from the Planet Studio turns by its own day (24 hours by default), so its planet wanders through its sky; the Studio
  has no "always the same face to its planet".
- A star or body changed in a solar system does not change the linked planet's own description (its light, its year).
