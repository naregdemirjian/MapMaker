#!/bin/sh
# Sheet 1 (step3/air/1-kinds.jpg): the air by kind of world, each beside a photograph of the nearest real world.
# From the repository's root: sh docs/research/globe/overhaul/kit/air/sheet-kinds.sh <folder>, the folder holding the stills before in b/<name>/, now in f/<name>/
# (air-views.mjs with the shot lists here) and the photographs' tiles in tiles/ (tiles.py).
S=${1:?the folder with b/, f/ and tiles/}; R=$(pwd); B=$R/docs/research/globe/overhaul/kit/clouds/beside.py; O=$R/docs/research/globe/overhaul/step3/air
cd $S && python3 -I $B $O/1-kinds.jpg 395 \
 "The Earth (NASA EPIC team, the DSCOVR satellite)=tiles/earth-africa.png|Earth-like, before=b/earthlike/lit.png|now: as before, the Earth's own air=f/earthlike/lit.png|now, half lit=f/earthlike/half.png|now, low orbit at the day's edge=f/earthlike/low-edge.png" \
 "Mars (NASA/JPL/MSSS, PIA02653)=tiles/mars.png|Thin dry air as Mars's, before: clear, a blue rim=b/mars/lit.png|now: a little dust of its own grey ground=f/mars/lit.png|now, a crescent=f/mars/crescent.png|now, low orbit at the day's edge=f/mars/low-edge.png" \
 "Venus (NASA/JPL-Caltech, PIA23791)=tiles/venus.png|Hothouse of 92 bar, before: a white ball=b/hothouse/lit.png|now: a closed cream deck (yellower than Venus)=f/hothouse/lit.png|now, half lit=f/hothouse/half.png|now, low orbit over the deck=f/hothouse/low-day.png" \
 "Titan (NASA/JPL-Caltech/SSI, PIA14602)=tiles/titan.png|Titan's air on a planet, now: methane's haze=f/titan/lit.png|now, half lit=f/titan/half.png|Titan from behind (NASA/JPL-Caltech/SSI, PIA21625)=tiles/titan-behind.png|now, against its star=f/titan/ring-far.png" \
 "(no photograph: the early Earth of the models)=tiles/none.png|An Earth with methane and no oxygen, now=f/archean/lit.png|now, half lit=f/archean/half.png|now, low orbit=f/archean/low-day.png|now, low orbit at the day's edge=f/archean/low-edge.png" \
 "Jupiter (NASA/JPL-Caltech/SwRI/MSSS/Kevin M. Gill)=tiles/jupiter.png|Gas giant, before: the Earth's blue air=b/gas/lit.png|now: its own air, its bands their own hue=f/gas/lit.png|now, half lit=f/gas/half.png|now, low orbit=f/gas/low-day.png" \
 "(no photograph of such a world)=tiles/none.png|A red dwarf's world (3,240 K), before=b/reddwarf/lit.png|now: as before, its star's colour in its air=f/reddwarf/lit.png|now, half lit=f/reddwarf/half.png|now, low orbit at the day's edge=f/reddwarf/low-edge.png" \
 "(no photograph of such a world)=tiles/none.png|A hot blue star's world (10,800 K), before=b/blue/lit.png|now: as before=f/blue/lit.png|now, half lit=f/blue/half.png|now, low orbit at the day's edge=f/blue/low-edge.png" \
 "(no photograph of such a world)=tiles/none.png|Thick air, 10 bar, before=b/thick/lit.png|now: as before=f/thick/lit.png|now, half lit=f/thick/half.png|now, low orbit=f/thick/low-day.png" \
 "Pluto, hardly any air (NASA/JHUAPL/SwRI, PIA19964)=tiles/pluto-ring.png|Thin air, 0.1 bar, before=b/thin/lit.png|now: as before=f/thin/lit.png|now, against its star: a faint line=f/thin/ring-far.png|now, low orbit at the day's edge=f/thin/low-edge.png" \
 "Mars, clear air (NASA/JPL/USGS, PIA00407)=tiles/mars-clear.png|Desert planet (some sea), before=b/desert/lit.png|now: more haze over its dry land=f/desert/lit.png|now, half lit=f/desert/half.png|now, low orbit at the day's edge=f/desert/low-edge.png"
