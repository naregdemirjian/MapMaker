# Step 3, clouds and air: the brief

Prepared on 23 December 2026 by step 2's session. **Nothing of it is in the app.** For the main session (from Thursday
24 December): start from here. The plan's own lines: `../PLAN.md`, ideas 9 to 14 and "For the sub-sessions" 3.

## 1. What the user would see

Own planets with their own weather: storms where their storms run, rain clouds where their rain falls, clear skies over
their deserts, drifting as the clock runs; air in the colour of what it is made of. The user's word: "Clouds need to be
made and everything like that", "appearance is #1 priority", and never under 60 frames a second.

**The yardstick (the control room, 22 December)**: an own planet in "Photo" at least as rich as in "Your map"
(`docs/research/control-room/globe-opens.jpg`). Then D1013's rule is widened again (`photoFirst`).

## 2. The pictures here

| Picture | What it shows |
|---|---|
| `before.jpg` | seven own planets and the Earth on the globe as they were on 22 December (since then the Mars-like world's ground is no longer olive, D1015) |
| `trial-planets.jpg` | two of them with the trial's clouds, drawn by the app's own light (a throwaway copy) |
| `photos-clouds.jpg`, `photos-air.jpg` | NASA's photographs to judge by |
| `weather-trial.jpg` | the trial's made-up weather over the real Earth, beside the app's Earth and NASA's |
| `cover-maps.jpg` | how much cloud where: measured, by the rule, and as the app's climate assumes today |
| `trial-ozone.jpg` | five own planets as they are, and with ozone by their oxygen (section 5) |

**What the trial says**: with clouds from its own climate an own planet in "Photo" is clearly richer than in both of
today's looks, through the Earth's cloud drawing as it is. So the yardstick can be reached by the clouds alone; the rest
of this step makes them better.

## 3. How much cloud, where (two trials, the study's budget; `kit/clouds/cover.py`)

Judged on the real Earth: the app's own climate of the Earth against satellites (ISCCP-H, 2003 to 2007).

| | agreement (r) | error, points of cover |
|---|---|---|
| what the app's climate assumes today (by latitude, mean 52) | 0.39 | 22.1 |
| the best any rule by latitude and month could do | 0.62 | 13.7 |
| **the rule, with the app's own rain** | **0.69** | **12.7** |
| a rule with the measured rain in place of the app's | 0.79 | 10.6 |

    cover % = 34 + 36 f + 13 sea + 23 sea·cool + 2 sea·up·sink − 19 sea·f − 2 cold
    f    = 1 − exp(−month's rain / hold / 2)         hold = 48·exp(0.066·(min(T, 30) − 27))   mm
    cool = clip((26 − T)/20, 0, 1)                    cold = clip((−15 − T)/20, 0, 1)
    up   = clip(−current/4, 0, 1)                     sink = exp(−((|latitude| − 22)/10)²)

T: the month's temperature (°C); current: how much warmer the sea is for its currents (K). All of it is in the climate's
product by cell and month. Stretch it 1.35 times about its mean: then its lowest and highest places are as the measured
ones (33 and 94 %; measured 32 and 89).

- **The planet's own setting rules how much, its climate where**: the setting 0.5 of the Earth should mean the measured
  65 %: mean = 1 − (1 − setting)^1.5, reached by one power on the clear share. Tried: the Earth-like planet's own rule gave
  66 % where its setting asks 65; the desert world's 49 where it asks 35.
- **Known faults, by place**: the eastern equatorial Pacific 63 for 28, the Mediterranean's July 63 for 12, the decks off
  Peru and Namibia 61 for 84 and 74. The weak part is the app's rain, not the rule.
- **Worlds without water have no rain in the model**: a hothouse a whole deck, cream not white; a dry world with air a
  few thin clouds; none without air. A frozen world: by its temperature the rule gives it cloud over ice (to be looked at).

## 4. What shapes (three drawings and three mixes of them, over the budget of two; `kit/clouds/weather.py`)

What the Earth's own cloud picture measures (`shapes.py`): thicker than a twentieth on 59 % of the globe, than a half on
16 %; cloud widths by a power law of 1.7 to 1.9; drawn out along the parallels by a third in the tropics, not at 50°.

The recipe: storms by lot in the storm belts (the edge of the Hadley cells + 13°); the air over each dot traced back two
days; air that came from nearer the equator rose (cloud), from nearer the pole sank (clear), drawn together from far
apart is a front (thick); lumps by lot, each size stretched for as long as such clouds live; ranked by latitude, so that
the cover asked for is the cover drawn (65.2 % asked, 65.2 drawn).

- **Right**: the storm belts read as weather at once: fronts, commas, spirals, streaks.
- **Not right yet**: the tropics. The heaps are spread too evenly, like cotton wool, and there is no thin line of rain
  clouds along the equator, no small popcorn clouds, no hurricanes. Try first: the cover's own picture sharper there (the
  model's `convergenceZones` give the line by month), heaps small and thick inside it.
- **Tried and worse**: storms wound for three days (too smooth, too coiled); more fine dots in the storms (the numbers liked
  it, the eye saw cotton wool); heaps from the noise's zero lines (veins).
- **Low over the ground** a picture 2,048 wide is blurred: 8,192 is needed, or small lumps added by the program near by.
- A planet that turns the other way has its storms mirrored; a slow turner has no such storms (the model gives the
  Hadley edge and the cells a hemisphere): its clouds follow the rain alone.

## 5. The air, and what is wrong with it today

Found while photographing; causes tried or read in the code. (Two were plain faults and are mended: a dry world's air was
six times too deep and violet, D1017; bare rock was olive, D1015.)

| Seen | Cause | Mend |
|---|---|---|
| Every own planet has the Earth's ozone, and more the deeper its air (0.5 to 1.9 times, by the kinds): a violet rim and tinge | none is said for them (`inventedAir`), and the layer is widened with the air, not thinned | **ready, not in the app: `kit/clouds/ozone.diff`** (tested): by their oxygen. The Mars-like world loses its violet rim, the hothouse a tinge; the others hardly change |
| A world with Mars's air has clear air; real Mars is dusty tan | its dust follows its pressure (almost none) | dust where it is dry and windy, as the app's real Mars has (dust 2.2, reddish); measured on Mars: an optical depth of 0.15 in the clear half of its year, to 0.4 in the dusty half, over 1 in a storm ([Mars's dust](https://link.springer.com/10.1007/s11214-024-01092-z)) |
| A quick gas giant is mauve in "Photo", brown on its map (control room) | the Earth's air over it (tried without: golden), and the soils' colour rule on its bands: a quick planet has no settings of its own (`specOf`) | by its kind: a giant's air as the app's Jupiter, its bands' own hue (`bareGround`) |
| Another gas changes nothing | only pressure and gravity are read | below |
| The hothouse is a white ball, in "Your map" too | 92 bar of clear air | a cream deck; and the lamp's looks should never hide the user's map: cap the air there |
| An own planet's sea has no shallows and rivers in "Photo" (control room) | the shallows are there, nearly as dark as the deep (the Earth's mean by depth, `SEA_FROM_SPACE`: 5 12 35 at 100 m, 3 5 19 at 6,000) and lost under the air's blue; the rivers are the map's lines, which a photograph has not | light water over the shallowest floors of warm seas, as off the Bahamas; the rivers: leave |
| A quick ice planet is brown and green in "Photo", white on its map | not the globe's: white by its map's palette, bare land about its equator by its climate | given to Map Studio (control room) |

**What gas does** (molecule for molecule against air: nitrogen 1.0, oxygen 0.9, carbon dioxide 2.6, methane 2.2, argon 0.9:
my own estimate from measured refractive indices, to be checked against
[the measured CO2](https://www.aanda.org/articles/aa/full_html/2020/11/aa38779-20/T3.html) and
[the other gases](https://acp.copernicus.org/articles/21/14927/2021/)): thickness against the Earth's =
(P/1.013)·(1/gravity)·(28.97/molar mass)·Σ share·factor. Mars 0.026, Venus some 160. **All clear gases scatter the same
blue**: a gas changes how much, not the hue. Other colours come from dust, from a thick layer (white, then tan), from the
star's colour, and from methane's orange haze where there is much of it and no oxygen (methane a tenth of the carbon
dioxide or more: [Arney and others](https://arxiv.org/pdf/1610.04515)).

**Ozone by oxygen** ([Cooke and others](https://arxiv.org/pdf/2102.11675), a global model): 279 units at the Earth's oxygen,
169 at a tenth, 136 at a twentieth, 66 at a hundredth, 18 at a thousandth; none without oxygen. Taken by the oxygen's
pressure and whatever the star: a guess.

## 6. How to draw it, and what it costs

**Measured in this container** (it draws in software: only the ratios say something), with the trial: the middle of single
frames at 1,208 × 927, while moving, ms; in brackets against the Earth today.

| | the whole planet | from low orbit | straight down |
|---|---|---|---|
| the Earth today, with its clouds | 480 | 531 | 654 |
| own planet today, no clouds | 373 | 457 | 528 |
| own planet, clouds through today's drawing | 429 (0.9) | 534 (1.0) | 653 (1.0) |
| own planet, the whole design below | 531 (1.1) | 695 (1.3) | 939 (1.4) |

By the globe plan's range for a card (`docs/GLOBE_PLAN.md`) the Earth straight down is 2.9 to 9.8 ms of a frame's 16.7: the
whole design at its worst some 14. **It fits, but thinly**: while moving, leave out the look towards the star, or read the
shapes once. That a card reads pictures more cheaply than software does is a guess.

- Two pictures more, held by the programs `invented` and `hot` alone (12 and 14 of the 16 a program may read; `earth` and
  `all` are not touched, and `all` is full): the **shapes** (made once a planet; as large as the Earth's clouds) and the
  **weather map** (cover by month, wind; small numbers, remade as the season moves, as the heat's is: `heatFor`).
- Cloud where the shape's rank is over 1 − cover: seasons change the cover and the clouds grow and shrink in place.
- Motion: the shapes read at two places along the wind and blended, so that nothing jumps.
- Light: one more look towards the star gives a cloud a bright and a dark side; pink at the day's edge is there already
  (`shadeCloud` takes the star's light through the air); from below on hot worlds by `glowUnder`, which waits for it.
- **The Earth and the real planets dot for dot as they are** (the kit's `earth-views.mjs`, `solar-views.mjs`, before and now).

**Where it goes in the code**: `shaders.ts`: `cloudAt` (how thick the cloud over a place), `shadeCloud` (its light), `glowUnder`
(light from below, waiting), the shadow on the ground, `SCENE_PARTS` and `PART_PICTURES` (which program holds what; the
build's `check: globe` counts); `view.ts`: `out.u_clouds` (given to the Earth alone), `heatFor` (the pattern for the
weather map); `globe-planet.ts` `heatOf` and `globe-heat.ts` `heatFrom` (how the planet's model is asked); the air in
`inventedAir` (`worlds.ts`), `air` (`scene.ts`) and `specOf` (`globe-paint.ts`).

**To see the trial**: `../kit/README.md`, "Step 3's preparation".

## 7. Proposed: three sub-sessions, one after the other

1. **Cover and shapes** (the largest gain): the rule, the weather map, the shapes made on the card or in a worker,
   clouds on own planets through today's drawing. Then `photoFirst` widened. Pass: the yardstick, by the eye, on the seven
   planets of the control room; no second frame slower than the Earth's.
2. **Motion, layers, light**: drift, seasons, a high veil, bright and dark sides, light from below, close-up detail.
3. **Air**: section 5's table; the day's edge.

One Windows check each (4 minutes): Direct3D has read none of this. The first also reads what step 2 left open: the plain
ball while a kind of world is prepared (D1014), and how long that takes.

## 8. For the main session or the user to decide

- **Which look own planets open in** once they have clouds: recommended "Photo" for all bare ones.
- **Whether clouds may hide the user's own ground** in "Photo": recommended yes, with the switch and the amount there are
  already (Look, Clouds); "Your map" stays clear.
- Aurora, lightning, night glow stay settings the user turns on (the plan's idea 15): not in this step.

## 9. Not known

- Speed on a real card: only ratios in software are known (section 6).
- How long the shapes take to make on a slow card, and whether a worker is quicker.
- Whether the rule holds far from the Earth (a locked world, a hot one, a dense air): there is nothing to measure it by.
