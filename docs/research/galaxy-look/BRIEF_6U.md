# Step 6u: the Galaxy Studio's layout (brief by the area's parent session, 26 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the finished,
checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md`; the four drawings `u6/drawing-1.jpg` to `-4.jpg`.

**The user's words**: "design a better, more organised, and more of a better workflow setup for the galaxy studio. I don't mean to like changing the way it is actually made, but just the layout and the individual
procedure of us making the galaxy because it feels so disorganised and confusing how the things change. Especially the buttons at the bottom of the map. Like it all feels so weird and not knowing what is changing what and if
something is a slider type thing or a template"; "I don't want to add more stuff". Of the first drawing: "I don't really like how it's only 3 categories and then a massively long menu". Of the second: "also get rid of the surprise me thing".

**Another session works at the same time on the look** (6f, first part): `src/space/` and the pictures are its. Yours: `src/ui/components/GalaxyStudio.tsx`, `GalaxyDial.tsx`, the studio's part of `src/ui/styles.css`,
`e2e/galaxy-studio.e2e.ts`, and of `src/space/galaxy-starts.ts` with its tests only *Surprise me*. Before each push take in `origin/claude/galaxy` by a merge.

## The work

1. **A bar of topics on the left**, always in place, any order, one short page each, as drawn. Begin: Start. Change: Variations, Whole, Middle, Arms, New stars, Side view, Around it. Add: Rings, Paint. Finish: Map.
   - Start: the starting galaxies in their groups, My galaxies, this project's galaxies. It says that a click replaces the galaxy.
   - Variations: the six pictures, how different, six others. It says each is your galaxy with one thing changed.
   - Whole: kind, size, how faint, lopsided. Middle: the middle, its light, roundness, bar. Arms: every arm dial, corners, pattern number. New stars: star birth, where. Side view: boxy, thick disc, flare, bent edges, dust above the plane.
     Around it: glow, its size, star clusters, little galaxies. Rings. Paint: the brushes. Map: star systems, where they lie, clear of the middle, the blue button, the film.
   - No page scrolls at 1,916 x 1,118; at 1,366 x 768 as few as can be. No fold "More settings": all of a topic's dials are on its page.
2. **Every dial, choice, key and action of today stays** (list them before you begin, tick them off at the end, the list in your report): undo, redo, name, film, before, locks and lock all, set by hand and back, bring back your own changes, typed values, the usual range shown,
   keys, full screen, the views. What has no place in the drawings goes where it is looked for, quietly.
3. **Which dial moved others**: when a dial moves dials it drives, a line under it names their topics, those topics get a yellow dot until opened, and "Put those back" holds them at the values they had (as today's set-by-hand does), one undo.
4. **Nothing under the picture.** The views and Before stand above it. The right side is short: what the galaxy is, a real galaxy like it.
5. ***Surprise me* goes altogether**: button, menu, "beyond real galaxies too" where nothing else uses it, its function and tests, its words in titles. A galaxy kept with it as its start still opens and reads well. The star maps' own button of that name (`SkyLook.tsx`) is not ours: leave it.

How a galaxy is made, its numbers and pictures do not change. Not added: any other feature. Look: the app's own plain one, its colours, sizes and buttons; plain short words.

## Marks and checks

- Pictures at 1,916 x 1,118 of every topic, and of three at 1,366 x 768, looked at by you: nothing cut off, nothing overlapping; keep six as `u6/built-*.jpg` beside the drawings. Go through making a galaxy as the user would, start to map, and mend what confuses.
- Types, `npm test` (in the background), build; `e2e/galaxy-studio.e2e.ts` brought to the new layout with every check kept (only *Surprise me*'s go) and run part by part, not the long suite. No Windows or Mac builds.
- `git`: small steps, each pushed with `[skip ci]` in the title (merges too); no pull request; never force; never throw away uncommitted work; `e2e/_*` never committed. The user's name, address and project go to no outside service.
- One record, D3027, under forty lines; the area's page and the area's own part of the handbook. No helpers. **Report once, at the end** (send_message to "@parent"), or when truly stuck: done, seen, not known, still short.
