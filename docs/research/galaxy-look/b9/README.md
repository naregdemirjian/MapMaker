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
| The app itself, moved with the mouse: pictures a second, how late after the hand, how soon sharp after letting go; frames of a drag beside the finished ones | after a build: `N/page.ts <folder> above,low,side,close,moved,wheel,studio,shots`; `B9_TRACE=1`: what the browser itself was busy with meanwhile (`trace.ts`) |
| What each frame, each part of it and the picture at rest cost a graphics card | `N/card.ts whole <file>` |
| Whether every number of a moving view is one (one that is none, as an endless one, stays and shows black), where not and why | `B9_HOLES=60 N/moving.ts <folder> new,milkyway low,side whole <WxH>`; `B9_BROKEN=1`: with one put in on purpose |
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

## What came of it

**The pictures**: the whole Milky Way at 1,916 x 1,118, before and now, now at the middle of the nine paces (`B9_QUICK=-5`: every pixel its own, a ray for every 24th, 600,000 stars). Three frames
of each movement; the worst of them, for the light's mean and the fine structure their middle. Two *finished* pictures of one view whose rays only fall otherwise are alike 0.84 from low down and 0.76 from the side: no moving frame can be more.

| | things off, nine in ten (px) | not found (of 100) | dark (of 100) | broad light, mean | one place in a hundred | fine structure | alike |
|---|---|---|---|---|---|---|---|
| `turn` | 3 → 0 | 0 → 0 | 0 → 0 | 3.3 → 1.3 | 13 → 6 | 0.52 → 0.84 | 0.49 → 0.87 |
| `throw` | 4 → 0 | 0 → 0 | 0 → 0 | 3.7 → 1.4 | 16 → 6 | 0.62 → 0.84 | 0.45 → 0.87 |
| `low` | 89 → 1 | 33 → 0 | 0 → 0 | 15.3 → 2.0 | 86 → 11 | 0.73 → 0.73 | 0.11 → 0.44 |
| `side` | 95 → 1 | 18 → 0 | 0 → 0 | 9.9 → 1.6 | 58 → 10 | 0.53 → 0.70 | 0.04 → 0.44 |
| `down` | 118 → 1 | 95 → 0 | 0 → 0 | 25.5 → 2.4 | 176 → 17 | 0.66 → 0.74 | 0.24 → 0.54 |
| `wheel` | 2 → 0 | 31 → 0 | 0 → 0 | 4.3 → 2.0 | 22 → 9 | 0.21 → 0.83 | 0.28 → 0.83 |
| `out` | 91 → 0 | 42 → 0 | 64 → 0 | 57.9 → 1.7 | 177 → 10 | 0.62 → 0.89 | 0.27 → 0.87 |
| `close` | 4 → 1 | 67 → 0 | 22 → 0 | 24.2 → 3.0 | 156 → 11 | 0.65 → 0.78 | 0.09 → 0.77 |

What a coarser pace costs, turned from above (fine structure, alike): a ray for every 16th pixel 0.89, 0.91; every 36th 0.87, 0.90; every 64th 0.83, 0.88; the picture 0.8 as large each way 0.59, 0.75, 0.66 as large 0.49, 0.67,
half as large 0.34, 0.52. So size is saved on last. After letting go, from a coarse pace: the third full-size frame is alike 0.80 from above and 0.41 from the side, the eighth 0.84 and 0.52; the finished picture then passes in.
