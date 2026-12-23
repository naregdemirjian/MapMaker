# b4: the default Milky Way's lot, and trials of the look (D3012, D3013)

Galaxies made and photographed by the app's own code in the test browser, to compare by eye.

- Milky Ways by one lot after another (85 s each): `node run.mjs <folder> lots <first> <last> '{}' 90,180,0.153 28,-60,0.45` (views: latitude, longitude, zoom, and where the view looks, in units).
- Other numbers of the making: `'{"set":{"glow.steep":0.16}}'`; another kind of the study's: `'{"of":"m51"}'` (also `fleecy`, `lens`, `ragged`; give one lot, it is not used).
- The pictures come as raw bytes (`.bin`, bottom row first, 1,916 by 1,118, three bytes a dot).
