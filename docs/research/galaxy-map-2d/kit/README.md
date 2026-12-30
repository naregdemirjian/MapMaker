# The layers that come with the software

A galaxy's 2D map (D3041) is drawn from four layers of the galaxy itself: old starlight, young starlight, dust and the glow
of its gas, 3,072 cells a side. For the Milky Way of a new map they come with the software, so that the map opens at once:
`data/galaxies/milky-way-map-{old,young,dust,glow}.webp`. Every other galaxy's are made by the app and kept on the computer.

**Make them again** whenever the default Milky Way or the way galaxies are made changes (`MADE` in
`src/space/galaxy6-shelf.ts`). `test/galaxy-map.test.ts` fails until it is done, and until then the app leaves the
old ones alone and makes its own:

1. `npm run build`
2. `node docs/research/galaxy-map-2d/kit/layers.mjs <an empty folder>` (a minute and a half without a graphics card).
3. Copy the four pictures to `data/galaxies/`, and set `made`, `n` and `half` of `SHIPPED` in
   `src/space/galaxy-map-source.ts` to what the script says.

# Pictures of the designs, and their speed

`look.mjs` photographs any design in the built app at any nearness on three galaxies (the Milky Way, a barred spiral, a round
one without arms), each with five powers and four lanes (`scene.json`), or measures how fast it moves; with the standings and
relations of G3a, with any settings of the borders, with a grid of sectors, with ground, places kept clear and lines drawn by
hand (G3b), or while borders are on their way between two dates. How: at its head.

**On a real graphics card**: GitHub's Mac, by hand, `mac.yml` with `check=galaxy-map` (some 25 minutes, one pixel and two to a point
beside each other): the table of all designs, a picture of each, and what each part of the drawing takes. The numbers so far: D3062.
