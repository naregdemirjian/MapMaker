#!/bin/sh
# Sheet 2 (step3/air/2-day-edge.jpg): the day's edge beside photographs from orbit, before and now.
# From the repository's root: sh docs/research/globe/overhaul/kit/air/sheet-day-edge.sh <folder>, the folder holding the stills before in b/<name>/, now in f/<name>/
# (air-views.mjs with the shot lists here) and the photographs' tiles in tiles/ (tiles.py).
S=${1:?the folder with b/, f/ and tiles/}; R=$(pwd); B=$R/docs/research/globe/overhaul/kit/clouds/beside.py; O=$R/docs/research/globe/overhaul/step3/air
cd $S && python3 -I $B $O/2-day-edge.jpg 495 \
 "Photograph: the day's edge, clouds orange (NASA, Expedition 27, iss027e012224)=tiles/edge-clouds.png|The Earth, low orbit, seen with the light, before=b/earth-de/t84-away.png|now: the clouds take the low light's colour=f/earth-de/t84-away.png|now, the Sun lower still=f/earth-de/t88-away.png" \
 "Photograph: cloud tops dark against the red (NASA, Expedition 23, iss023e057948)=tiles/edge-clouds-dark.png|The Earth, low orbit, seen from the side, before=b/earth-de/t88-side.png|now=f/earth-de/t88-side.png|now, looking down just past the edge=f/earth-de/t92-down.png" \
 "Photograph: the air's bands at the edge (NASA, Expedition 28, iss028e007274)=tiles/edge-bands.png|The Earth's air at the edge, a long lens: as before=f/earth/edge-photo.png|now, low orbit toward the Sun (as before)=f/earth-de/le.png|Photograph: low light on a sea (NASA, Expedition 34, iss034e048455)=tiles/low-light.png" \
 "The Earth from afar, the day's edge, before=b/earth-de/t80-far.png|now: a warm band along the edge=f/earth-de/t80-far.png|half lit, before=b/earth-de/half.png|half lit, now=f/earth-de/half.png" \
 "An own planet (Earth-like), low orbit, with the light, before=b/own-edge/t84-away.png|now=f/own-edge/t84-away.png|from the side, before=b/own-edge/t88-side.png|from the side, now=f/own-edge/t88-side.png" \
 "The own planet from afar, the day's edge, before=b/own-edge/t80-far.png|now=f/own-edge/t80-far.png|low orbit toward its star, before=b/own-edge/low-edge.png|now (as before)=f/own-edge/low-edge.png" \
 "A total eclipse from the ground, looking up, before: black=b/eclipse/eclipse-up.png|now: a deep blue=f/eclipse/eclipse-up.png|toward the corona (lens 3 degrees), before=b/eclipse/eclipse-long.png|now: as before, the eye is set for the corona=f/eclipse/eclipse-long.png"
