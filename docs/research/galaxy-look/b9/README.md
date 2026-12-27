# Step 9: how the moving galaxy is measured, and its marks (D3031)

Written down on 27 December, before the building. No graphics card is at hand here, so a movement is **played**: the map's own
view of a galaxy (`View6`) frame by frame, with a clock that goes on a 60th of a second each frame and a card that is always
done by the next one. Of some frames in the middle of the movement the picture is kept, and then the finished picture of
that very camera is taken: the true one.

`N` = `node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b9`; each file says its settings in its first lines.

| What | How |
|---|---|
| Frames in the middle of a movement beside the finished picture of the same camera | `N/moving.ts <folder> <galaxies> <movements> <tiny or whole> <WxH>` (its page: `moving-page.ts`), then `python3 .../b9/moving.py <folder>`: the numbers, and sheets (seen, true, four times the difference); before, now and true side by side: `sheets.py` |
| ... with the code before this step | in a copy of `44ae1a2f`, `moving-page.ts` as in commit `7fe676bf` laid at the same place, and `B9_PAGE=<that file>` |
| ... at one pace, which this machine would never take by itself | `B9_QUICK=-1` (the finest) to `-9` (the coarsest); `3`: the way before, and without a card |
| A film of a galaxy moved by a hand, sixty frames a second | `N/film.ts <film.mp4> <galaxy> <tiny or whole> <WxH>` |
| The app itself, moved with the mouse: pictures a second, how late after the hand, how soon sharp after letting go; frames of a drag beside the finished ones | after a build: `N/page.ts <folder> above,low,side,close,wheel,studio,shots`; `B9_TRACE=1`: what the browser itself was busy with meanwhile (`trace.ts`) |
| What each frame, each part of it and the picture at rest cost a graphics card | `N/card.ts whole <file>` |
| Every program of a moving view: whether the card takes it, how many pictures it reads (16 at most, D437), how long it is in the making | `N/programs.ts all` |

**On real machines** (only with the user's leave): `gh api -X POST repos/naregdemirjian/MapMaker/actions/workflows/mac.yml/dispatches -f ref=claude/galaxy -f "inputs[check]=galaxy"`, and `windows.yml` alike. GitHub's
Macs draw on a share of Apple's own graphics (Metal), slower than a Mac on a desk; its Windows machines have no card at all, but Direct3D takes the programs there as on any Windows computer.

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
