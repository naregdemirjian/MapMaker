# Step 9: the galaxy moves like a solid thing (brief by the area's parent session, 27 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the finished,
checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md`; D3030, D3011 (and D3010, D3017, D3021 for what lies where) in `docs/streams/galaxy-decisions.md`; `src/space/galaxy6-view*.ts` whole; `b8/README.md`.

**The user, 27 December, on their own Mac with the finished new galaxies** (D12013's app, a real graphics card):
"performance needs to greatly increase for galaxies. Currently everytime I move my mouse it feels delayed. Like when I let go then it starts finally rendering. The goal is for it to feel almost like a fully fledged 3d model (even though it's on the fly so we get the full detail). The quality of it is amazing right now and it should[n't] decrease at all. However, whenever I move the mouse around, it looks like a flat plain until I stop moving the camera. And if I move quick enough, I see black borders around the edges of the frame. Moving it around, even though the software is performing very quickly, the actual galaxy itself is almost at a few frames per second. [...] The goal is so it is seamless without loosing quality."

## What the parent read in the code (check it, by measuring, before building on it)

| The user sees | The likely cause |
|---|---|
| a flat plane while moving | between two true pictures the last one is laid by `follows` as one flat sheet in the disc's plane (from low down: one facing the eye): the middle's bulge, the dust's height, the stars over the disc are painted on it |
| black borders | the picture is exactly as large as the window; `SHOW_FS` gives the dark sky wherever it does not reach |
| a few pictures a second | a moving picture is a job of many parts (stars counted, rays, stars, developing) sent in slices of 14 ms at most, one in a frame, each waited for by a fence; the way is chosen by `pace` from costs that hold waiting too; it is of the view it was *begun* for, so late when it comes |
| "when I let go then it starts" | nothing sharp is begun before 140 ms of rest, then it goes by the same slices |

On a real card only part of the time is the card's work; the rest is our own waiting for it. Measure which.

## The mark

1. **Every frame the page draws shows the galaxy from where the camera is in that frame, solid**: the bulge, the dust above and below the plane, the stars at their heights move against each other as they would. No flat sheet at any height of view, none from the side.
2. **60 frames a second** at 1,916 x 1,118 and on a Retina screen (twice as many pixels each way, `MOST_PIXELS` holds) on an ordinary Apple card, turning, moving, zooming, in the map, the studio and the shot editor. Without a graphics card: not slower than today, and as solid.
3. **No border, ever**, at the fastest drag, throw or wheel.
4. **While moving it is the same galaxy**: its fine dust, its stars, its colours, its brightness as at rest; what must be a little softer for a moment may only be so where the eye cannot follow. No swimming, shimmering, popping, doubled stars.
5. **Let go, and nothing jumps**: the picture at rest comes in at once by getting finer, never as another picture. On a card like the user's, sharp in well under half a second.
6. **The picture at rest is today's, to the byte**, kept galaxies' too; renders, films and posters too.

Measure 1, 4, 5 with pictures: a frame taken *during* a drag beside the true finished picture of that very camera, in numbers and side by side, at the fastest speeds a hand makes; write the marks down before building.

## Ways (choose by measuring; two trials for each piece)

- *The finished picture's own detail, carried by depth*: the light at rest laid into some sheets by height or depth (before, in and behind the layer, the bulge, the stars by themselves), each following its own place, put together as the light passes through them. One cheap pass a frame, all the fine detail, true parallax for moves of some degrees. Not enough alone for a large turn: what was hidden has to come from the next.
- *A true picture in every frame, or nearly*: the stars from lists laid once on the card by brightness (drawn in one go, nothing counted by view), the rays at fewer pixels with their depth, what the frames before saw carried over by that depth and added up (as games do), the camera's setting not worked out anew. Given to the card in one piece when it is known to fit a frame, no fence in between.
- *Room beyond the window*, filled where a movement is going.
- *Taking less for granted*: whatever the moving view asks of the processor or waits for (counting, metering, `getError`, reading back), begone from the frame.
Likely the first and second together. The slices (D900) stay for the making and for slow cards: a frame must never hang.

## Machines

Here is no graphics card. Count the card's work as well (pixels by steps, stars, passes, bytes), and compare with what an Apple card of the smallest kind does. **GitHub's Mac (Apple's graphics, the real Metal way) is not to be started until the parent sends word that the user gave leave**; get the run ready first: `mac.yml`'s galaxy run with the moving view's frames a second, how late each frame is, frames taken during a drag, in few minutes. Carry on without waiting for it. Help's computer test tells the same moving numbers in its line.

## Checks, rules

- Pictures `b9-*.jpg` here: during a drag, before and now, beside the true picture; from above, aslant, low, from the side; the Milky Way, a two-armed, a smooth, a ragged one; a short film of a turn for the parent (kept small) if it can be made.
- Tests that hold the marks: no pixel of a moving frame outside what was drawn; the same place of the bulge and of the dust at two cameras; at rest to the byte.
- Types, `npm test` in parts side by side, build; the browser test's parts a change touches while working, all of the galaxy's once at the end.
- `git`: small steps, each pushed with `[skip ci]` in the title (merges too); no pull request; never force; never throw away uncommitted work; `e2e/_*` never committed. No new feature or setting. The user's name, address and project go to no outside service.
- One record (next free: D3031) under forty lines; the area's page true; the plan's row 9. No helpers. **Report once, at the end** (send_message to "@parent"), or when truly stuck: done, seen, not known, still short, with the numbers before and after. What misses its mark after two tries: say so, the parent decides who takes it on.
