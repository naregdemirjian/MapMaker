# The pictures of the plan: how they are made again

Everything runs from the repository's folder; `W` is a scratch folder outside it. Twelve minutes in all.

```sh
W=<scratch folder>; K=docs/research/map-studio/satellite-colours/kit
node scripts/build.mjs                                   # the app, as the test browser shows it
cp $K/now.e2e.ts e2e/_now.e2e.ts                         # (never committed there)
NOW_OUT=$W/now MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1 node --disable-warning=ExperimentalWarning e2e/_now.e2e.ts
sh $K/fetch-refs.sh $W                                   # the reference maps (public domain)
mkdir -p $W/work $W/sketch $W/boards
WORK=$W python3 -I $K/refcrop.py $W/work/refs world africa-europe nile alps himalaya
node --disable-warning=ExperimentalWarning $K/heights.mts $W/work/earth-4096.i16
WORK=$W python3 -I $K/sketch_far.py africa-europe 15 22 1.6 $W/sketch/far-b.png 2.0 b
WORK=$W TILE_Z=8 python3 -I $K/sketch_far.py nile 31.5 27.5 4.5 $W/sketch/mid-nile.png 1.6 b
WORK=$W TILE_Z=8 python3 -I $K/sketch_far.py alps 10.5 46.3 5 $W/sketch/mid-alps.png 1.6 b
WORK=$W python3 -I $K/sketch_close.py alps-close 7.9 46.0 8 11 $W/sketch/close-a.png
WORK=$W python3 -I $K/boards.py $W/boards/
```

- `now.e2e.ts` photographs the Earth's Terrain view at the user's map size (1,916 × 1,118) at eight fixed places,
  in each colour choice (`NOW_LOOKS`, `NOW_VIEWS`). The places: name, longitude, latitude, zoom, in the file.
  At zoom z the map shows 0.96 × 1,916 / 360 × 2^z pixels to a degree, both ways (the flat map is equirectangular).
- The sketches change nothing in the app: they take the app's own picture of the terrain view, read its relief
  off it (the picture's lightness against the height colours it was drawn with) and lay that relief on new land
  colours; the sea, the lakes and the rivers are the picture's own.
  - `sketch_far.py`: the land's colours from Blue Marble, smoothed and re-toned (a quick rule, not the palette).
  - `sketch_close.py`: the land's colours from the heights alone (forest, meadow, rock, snow), with the tree line
    and the snow line set by hand for the Valais.
- Needs Python with numpy and Pillow, and the test browser (`CLAUDE.md`).
