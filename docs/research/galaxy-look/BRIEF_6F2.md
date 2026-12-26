# Step 6f, second part: the switch (brief by the area's parent session, 26 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the finished,
checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md`, all of it, above all "The switch"; D3026 and D3027 in `docs/streams/galaxy-decisions.md`. You work alone: every file of the area is yours.

## The work

1. **The switch**, exactly as the page's table and its four points have it: a galaxy made from now on has the new look, one kept before keeps its old look for ever (the user, 26 December). A test walks the whole table, with projects really saved by the code before.
2. **The starts' shipped pictures put in** (the page says where).
3. **Everything that tells of or shows a galaxy**: the New map page and its cards, *Make one now*, the gallery's and the project's small pictures, posters, films and shots, the picture for a computer without 3D, Help's computer test, the film's window: each looked at with a new galaxy and with a kept one.
4. **Two things seen by the parent**: of the start *Barred* the variation called "fewer arms" shows more arms than the start, not fewer (`b6-51`, third row): find why, and make word and picture agree, here and for the arms' slider at one arm. The note "Finished picture" must be true in the new look too.
5. **The whole browser test** `e2e/galaxy-studio.e2e.ts` with the new look on, part by part, several at once as the memory allows (a planet or a finished galaxy is heavy); its expectations changed only where the new look is the reason, each named in the record. `stills` still identical for every kept galaxy.
6. **What it is like to use**: go through a galaxy from start to map at 1,916 x 1,118 as the user would: how long until a first picture, until the finished one, what is seen meanwhile, whether the sliders answer at once. Write the times down (this machine has no graphics card: say so).
   Mend what is a fault; the speed itself is step 8.

7. **Left by 6u**: the browser part `final` fails at its zoomable picture (2.38 levels from the render, the mark is 2), and did before 6u: find the cause and mend it; the mark stays. Of `b6/studio.ts` only the stage `dials` was tried on the new pages.
   The words *Surprise me* still stand in comments of `src/space` and `src/ui/main.tsx`: take them out.

## Marks, checks, rules

- Pictures `b6-54-*.jpg` onward: six studio galaxies made as the user makes them, before the switch and after, from above, aslant, from the side; the studio itself on three topics.
- Types, `npm test` in parts side by side, build. No Windows or Mac builds, no other long suite. At most 16 pictures read by one program (D437).
- `git`: small steps, each pushed with `[skip ci]` in the title (merges too); no pull request; never force; never throw away uncommitted work; `e2e/_*` never committed. No new feature, dial or word that is not needed. The user's name, address and project go to no outside service.
- One record (next free: D3029) under forty lines; the area's page; the plan's row 6; the area's part of the handbook. No helpers. **Report once, at the end** (send_message to "@parent"), or when truly stuck: done, seen, not known, still short. Two rounds for a part, then say so with pictures.
