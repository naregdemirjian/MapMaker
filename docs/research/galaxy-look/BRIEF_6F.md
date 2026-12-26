# Step 6f, first part: what the new look still needs before it is switched on (brief by the area's parent session, 26 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the finished,
checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md`; `THE_WISH.md`; `PLAN.md`; in `docs/streams/galaxy-decisions.md` D3023 to D3025; `b6/README.md`.

**Another session of this area may work at the same time on the studio's layout** (step 6u). These are its files, do not touch them: `src/ui/components/GalaxyStudio.tsx`, `GalaxyDial.tsx`,
`src/ui/styles.css`, `e2e/galaxy-studio.e2e.ts`. Before each push take in `origin/claude/galaxy` by a merge.
**Not yours**: the switch itself (`AS_SHIPPED` stays) and the whole browser test: they come after the layout.

## The work

1. **The default Milky Way of new maps from the side**: the studio's torn dust in place of upright tufts (`b6-47`: `lifted.web` 1, `sheet.sway` 1). From above it stays the same to the last byte; show 3, 12 and 28 degrees, before and now.
2. **Small pictures** (starts, variations, map cards, faces): the sky's stars are too large and too many for so small a picture (`b6-42`), worst with faint and round galaxies. A small picture is to look like the large one made small.
3. **Shipped pictures of the 19 starts**, so that the studio shows them at once (today each has a galaxy made for it, 10 to 30 s): at the twin's angle, the starburst from 10 degrees or higher; small files, in twice the size they are shown at; a script that remakes them, and a test that tells when a start's numbers no longer fit its picture.
   Make them and one function that gives a start's picture; the layout session or the next step puts it in place. Say on the area's page how.
4. **The variations** in the new look: the six variations of eight starts, as finished small pictures on sheets. Find the poor ones, find why, and mend the look's laws or the lots they are drawn by; name in the record what changed.
   (*Surprise me* is dropped, the user, 26 December: no work on it; the layout session takes its function out of `galaxy-starts.ts`.)
5. **A new galaxy against a kept one**: work out and write down on the area's page exactly how the switch is to tell a galaxy made from then on (new look) from one kept before (its old look for ever, the user, 26 December), also when a kept one is opened in the studio again, copied, undone, or its project saved and read back. Do not build it.

## Marks, checks, rules

- Pictures `b6-48-*.jpg` onward here; judge finished ones. Nothing that looks drawn. Kept galaxies identical (`stills`); at most 16 pictures read by one program (D437).
- Types, `npm test` (some ten minutes, in the background), build, a look in the test browser; of `e2e/galaxy-studio.e2e.ts` (run, not changed) `starts` with `GALAXY_LOOK6=tiny` and `stills` with it off; bench stage `fullest` after any change of flows, births or blurs. No Windows or Mac builds, no long suites.
- `git`: small steps, each pushed with `[skip ci]` in the title (merges too); no pull request; never force; never throw away uncommitted work; `e2e/_*` never committed.
- No new dials or words, nothing playful. Photographs only for study. The user's name, address and project go to no outside service.
- One record (next free: D3026; the layout session has D3027) under forty lines; the area's page; the plan's row 6. No helpers. **Report once, at the end** (send_message to "@parent"), or when truly stuck: done, seen, not known, still short. Two rounds for a part, then say so with pictures.
