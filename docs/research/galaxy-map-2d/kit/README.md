# The layers that come with the software

A galaxy's 2D map (D3041) is drawn from four layers of the galaxy itself: old starlight, young starlight, dust and the glow
of its gas, 3,072 cells a side. For the Milky Way of a new map they come with the software, so that the map opens at once:
`data/galaxies/milky-way-map-{old,young,dust,glow}.webp`. Every other galaxy's are made by the app and kept on the computer.

**Make them again** whenever the default Milky Way or the way galaxies are made changes (`MADE` in
`src/space/galaxy6-shelf.ts`). `test/galaxy-map-source.test.ts` fails until it is done, and until then the app leaves the
old ones alone and makes its own:

1. `npm run build`
2. `node docs/research/galaxy-map-2d/kit/layers.mjs <an empty folder>` (a minute and a half without a graphics card).
3. Copy the four pictures to `data/galaxies/`, and set `made`, `n` and `half` of `SHIPPED` in
   `src/space/galaxy-map-source.ts` to what the script says.
