# Invented land built from the real Earth: the plan and its trials (D4037)

The user's idea of 29 December 2026: a library of labelled pieces of the real Earth, and every invented map built
out of them in layers. **`PLAN.pdf` is the plan as the user got it** (12 pages; `plan.html` is its source,
`pictures/` its pictures, `node kit/pdf.mjs plan.html PLAN.pdf` makes it again). Nothing is built in the app.

## What the trials showed (all outside the app, rough)

| Trial | What | Result |
|---|---|---|
| Country layer on the Earth | Europe and the Mediterranean (4,960 km, cells of 10 km), every shape under some 300 km smoothed away, rebuilt from 100 blocks of 640 km out of the app's own shipped Earth, none from within 5,000 km | Coast 68,070 km of the true 76,310 (smoothed: 30,730); islands 64 of 75 (smoothed: 1); 2 s |
| Landscape layer on the Earth, by shape alone | The Alps (760 km, cells of 1 km), every shape under some 80 km smoothed away, rebuilt from 160 km blocks of 50 other regions | Soft: middle slope 0.75° and steepest tenth 4.1°, against the true 2.2° and 14.6° |
| The same, told how rough each place should be | The roughness of the true land, block by block of 20 km, as a second thing to match | Sharp: 1.7° and 10.0°. Fault: the plain by the sea broke into pools |
| A planet's continents (planet 11, High) | Three squares of 4,960 km | Real bays, capes, islands, plains; coast 35,200 to 40,630 km, 20,460 to 36,110 km, 57,750 to 76,610 km |
| A planet's range | 1,240 km at 1 km, from 54 regions | Steepest tenth 15.2° against 9.4° today; 9 s. Its ranges are like Tibet (to 8 km high), so the Himalaya and the Tien Shan were taken first |
| Water | Hollows filled lowest first, rivers traced | 6.5 to 10.2 % of rebuilt land in hollows over 10 m (the real Alps' raw heights: 7.1 %; the planet today: 1.1 %); rivers cross filled hollows in straight lines |

What made it work where November's borrowing failed (`docs/PLANET_DETAIL_RESEARCH.md` §10.4): whole large blocks
chosen once (not 8 × 8-cell patches at every halving), cut in along the cheapest line through the overlap (not
averaged), a library from the whole Earth (171,704 windows at the country size).

**The lesson that shapes the design**: the broad shape alone does not say what kind of land a place is. Each piece
needs labels, and each place of the invented map a kind of land, before anything is laid.

## The kit (`kit/`)

Python 3 with numpy, scipy and Pillow; run with `python3 -I`. Scratch folders by environment: `LBE_OUT` (results;
default `out`), `LBE_TILES` (fetched height tiles), `LBE_EARTH` (the app's Earth as plain numbers).

```sh
node kit/earth-heights.mts $LBE_EARTH                       # the app's shipped Earth (4096 x 2048) as int16
python3 -I kit/sources.py                                   # 54 real regions of 800 km at 1 km (fetches Terrain Tiles)
python3 -I kit/trial2.py earth 15 42 e1 lin                 # the country layer's test on the Earth
node kit/planet-heights.mts <a kept planet's .mmr> 72 14 2480 10 $LBE_OUT/p.f32    # a planet's land as a square
python3 -I kit/trial2.py planet $LBE_OUT/p.f32 496 b1 lin   # ... dressed in country pieces
python3 -I kit/trial1.py region alps ea alps,apennines,dinarides,pyrenees          # the Alps by shape alone
KIND=true python3 -I kit/trial1.py region alps eb alps,apennines,dinarides,pyrenees # ... told the roughness
node kit/planet-heights.mts <.mmr> 140 33 650 1.0 $LBE_OUT/c.f32 && python3 -I kit/trial1.py planet $LBE_OUT/c.f32 1300 t1c
python3 -I kit/figures.py layers; python3 -I kit/figures.py page                   # the two explaining pictures
```

`dress.py` is the trial's builder (the handover by a smoothing, the match by coarse shape and roughness, the cut,
eight turnings), `rivers.py` the water test, `shade.py` a stand-in for the terrain view. A planet's kept land comes
from `satellite-colours/kit/planet-close.e2e.ts` with `KEEP=` (planet 11 at High: 9 minutes here).

Tried in the trials and not kept: splitting heights as square roots (coasts smoother, fewer islands: 51,910 km and
47 against 76,610 and 64 on the same continent); a sharp kind of land everywhere (lowlands break into pools).
