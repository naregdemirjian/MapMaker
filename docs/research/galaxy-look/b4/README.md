# b4: the default Milky Way's lot, trials of the look, its picture from above (D3012, D3013, D3015)

Galaxies made and photographed by the app's own code in the test browser, to compare by eye.

- Milky Ways by one lot after another (85 s each): `node run.mjs <folder> lots <first> <last> '{}' 90,180,0.153 28,-60,0.45` (views: latitude, longitude, zoom, and where the view looks, in units).
- Other numbers of the making: `'{"set":{"glow.steep":0.16}}'`; another kind of the study's: `'{"of":"m51"}'` (also `fleecy`, `lens`, `ragged`; give one lot, it is not used).
- The pictures come as raw bytes (`.bin`, bottom row first, 1,916 by 1,118, three bytes a dot).

**The picture from above that comes with the software** (`data/galaxies/milky-way.webp`): make it again whenever the default Milky Way or the look changes: `node run.mjs <folder> flat 4096` (2.5 minutes), then `python3 flat.py <folder>/flat-4096.bin <repository>/data/galaxies/milky-way.webp`.

**The app itself** (after a build): `B3_PORT=4561 node --disable-warning=ExperimentalWarning app.ts first` (as a map opens, the Star systems tool, from the side, the Whole map button), `app.ts flat` (without 3D graphics); `node globe-far.mjs <folder> <port> on` (or `off`: today's): the globe let out to the whole galaxy.
