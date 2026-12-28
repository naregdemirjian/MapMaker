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
| ... how alike they are by how fine a thing is (some 0.7, 1.4, 2.8 and 5.6 pixels), and the light (D3033) | `python3 .../b9/like.py <folder>`: also for the frames `page.ts` keeps |
| A film of a galaxy moved by a hand, sixty frames a second | `N/film.ts <film.mp4> <galaxy> <tiny or whole> <WxH>` |
| The app itself, moved with the mouse: pictures a second, how late after the hand, how soon sharp after letting go; frames of a drag beside the finished ones | after a build: `N/page.ts <folder> above,low,side,close,moved,wheel,studio,shots`; `B9_TRACE=1`: what the browser itself was busy with meanwhile (`trace.ts`); `frames.txt`: each picture of a movement, how long the card took over it and at which pace; `B9_PROFILE=1`: what the page's own time went to (`profile.txt`) |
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

**On GitHub's machines** (27 December). *The Mac* (Apple's own graphics through Metal, a share of a small card; run 52168062309, the last code; a galaxy of *Make one now*, whole, 1,916 x 1,118 points; all at the coarsest pace, the picture 0.45
as large each way). A usual movement of the mouse, then the fastest. Two runs of the same code may differ by half: these machines are shared. The code before made 0 to 1 pictures of the galaxy a second there, and was finished 8 to over 20 s after letting go.

| | the page's frames a second | the galaxy's | there after the hand (ms) | let go: as large as at rest after (s) | finished after (s) | Retina: the page's | the galaxy's | after the hand | as large | finished |
|---|---|---|---|---|---|---|---|---|---|---|
| from above | 54, 59 | 45, 58 | 38, 34 | 0.10, 0.07 | 1.1, 1.0 | 55, 58 | 51, 59 | 38, 33 | 0.09, 0.16 | 2.0, 1.7 |
| low (14 degrees) | 55, 58 | 48, 60 | 38, 24 | 0.06, 0.08 | 1.5, 1.2 | 58, 58 | 50, 51 | 40, 38 | 0.10, 0.09 | 2.2, 2.1 |
| from the side (4 degrees) | 60, 60 | 59, 53 | 31, 36 | 0.10, 0.08 | 1.7, 1.8 | 57, 59 | 38, 34 | 55, 62 | 0.13, 0.09 | 4.0, 3.4 |
| close in | 60, 58 | 61, 56 | 20, 23 | 0.07, 0.11 | 1.4, 1.3 | 57, 56 | 56, 42 | 30, 42 | 0.05, 0.10 | 3.1, 3.0 |
| moved sideways | 59, 58 | 61, 59 | 20, 20 | 0.03, 0.04 | 1.3, 1.6 | 60, 59 | 57, 56 | 31, 30 | 0.14, 0.10 | 2.4, 1.9 |
| zoomed in and out | 56 | 52 | 63 | 0.07 | 1.0 | 60 | 57 | 73 | 0.16 | 1.6 |
| the shot editor | 51 | 51 | 30 | 0.07 | 1.9 | 54 | 47 | 43 | 0.11 | 2.0 |
| the studio | 59 | 57 | 22 |  |  | 58 | 56 | 22 |  |  |
| the studio while the galaxy is made | 60 | 49 | 29 |  |  | 56 | 44 | 25 |  |  |

*Windows* (Direct3D, no graphics card at all; run 52164273534): it takes all 55 programs of a moving view, none wrong, at most 15 pictures each, 17.7 s for all of them. The net there: the page 33 to 43 frames a second, no border.

*What the Mac alone showed*: a row of stars stood black through the heart, from the side. The one cell at the galaxy's exact middle, in the picture of how high its gas stands, holds no number on Apple's cards (`warped`, `galaxy6-glsl.ts`, asks there for
the angle of a point). A moving view is safe from it now; the finished picture shows it as some white dots in the heart from the side, as it did before this step (`b9-3-*.jpg` is from that Mac).

## The second part (D3033): moving as it looks finished

**The mark** is the user's: a moving frame looks exactly as the finished picture of its camera; the look before the pace, as long as a card makes some 30 pictures a second; none of less than full size as long as that can be had.
By numbers: fine structure (`moving.py`) as much as finished (0.95 to 1.05) and alike 0.95 from above, 0.85 from low down and the side: there two *finished* pictures whose rays only fall otherwise are alike 0.84 and 0.76.

**What came of it**, the whole Milky Way at 1,916 x 1,118, the finest pace; how much there is of a thing as fine as that, and how alike it is (`like.py`):

| | some 0.7 pixels | 1.4 | 2.8 | 5.6 |
|---|---|---|---|---|
| from above, 45 degrees | 1.03, 0.95 | 1.02, 0.98 | 1.03, 0.99 | 1.01, 0.99 |
| low, 12 degrees | 1.04, 0.90 | 0.96, 0.94 | 0.95, 0.97 | 0.96, 0.99 |
| from the side, 4 degrees | 0.94, 0.88 | 0.94, 0.91 | 0.95, 0.94 | 0.97, 0.97 |
| close in, zoom 2.4 | 1.03, 0.97 | 1.04, 0.98 | 1.02, 0.98 | 0.97, 0.98 |
| from above at the coarsest pace of full size (5) | 1.05, 0.95 | 1.03, 0.93 | 0.98, 0.91 | 0.95, 0.94 |
| from the side at pace 1; 2; 3; 4 | 0.97, 0.87; 0.92, 0.84; 0.98, 0.74; 0.82, 0.73 | 0.96, 0.90; 0.91, 0.87; 0.90, 0.80; 0.88, 0.64 | 0.96, 0.94; 0.92, 0.94; 0.88, 0.90; 0.89, 0.77 | 0.97, 0.97; 0.95, 0.98; 0.93, 0.97; 0.92, 0.91 |

[MACTABLE]
