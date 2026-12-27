# Step 9: how the moving galaxy is measured, and its marks (D3031)

Written down on 27 December, before the building. No graphics card is at hand here, so a movement is **played**: the map's own
view of a galaxy (`View6`) frame by frame, with a clock that goes on a 60th of a second each frame and a card that is always
done by the next one. Of some frames in the middle of the movement the picture is kept, and then the finished picture of
that very camera is taken: the true one.

- `moving.ts` (its page: `moving-page.ts`) plays: `node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b9/moving.ts <folder> <galaxies> <movements> <tiny|whole> <WxH>`
- `moving.py` gives the numbers and sheets to look at (seen, true, four times the difference).

A drag turns the view by 0.35 degrees a pixel. The movements: `slow` 100 pixels a second (0.6 degrees a frame), `turn` 400 (2.3),
`throw` 1,500 (8.75), `down` (tilting from 40 degrees to below the disc's plane), `low` and `side` (14 and 4 degrees over the plane),
`wheel` and `out` (twelve wheel steps a second), `close` (a turn at zoom 2.4).

## The marks

| | today, the worst of the kept frames | mark |
|---|---|---|
| Where things stand: the middle one, nine in ten (pixels); not found again (of 100) | 87, 118; 95 | 0.5, 2; 3 |
| Broad light (of 255): the mean, one place in a hundred | 65, 177 | 1.5, 12 |
| Fine structure: how much, how alike (1: the same) | 0.08, 0.01 | 0.8 to 1.1; from above at a usual turn 0.9, from the side 0.7 |
| Places left dark (of 100) | 64 | 0 |
| Steps after letting go | | each nearer to the finished picture than the one before |
| The picture at rest | | to the byte |
| Frames a second without a graphics card (`b8/measure.ts moves`) | 22 turning, 15 zooming; 1 new picture a second | not fewer, and solid |
| A frame's work on the smallest Apple card, counted | 235 ms by the first guess, so 3 to 4 pictures a second | under 16 ms, at 1,916 x 1,118 under 10 |
