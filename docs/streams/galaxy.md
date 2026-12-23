# Galaxy maps and the Galaxy Studio (area 3)

Branch `claude/galaxy` · decisions in `docs/streams/galaxy-decisions.md`, D3000 to D3999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- **What it is about**: the look of all galaxies is made anew (the user's wish below). The study is closed (seven rounds; its page-by-page history: `docs/research/galaxy-look/ROUNDS.md`); the plan the building goes by is
  `docs/research/galaxy-look/PLAN.md` (D3008), eight steps, one sub-session each. **Nothing a user sees has changed yet**: the new look ("look 6") is in the code behind a switch that only tests turn on.
- **Decided by the user (22 December)**: the default Milky Way gets layout (b), two great arms from the bar, the Sun in a gap.
- **Done (23 December)**: step 1, the making (D3009, pictures `docs/research/galaxy-look/b1-*.jpg`); step 2, the photograph (D3010, `b2-*.jpg`). Looked at by the parent session at full size and accepted: whole views equal the
  study's; two fresh judges saw no difference or preferred ours, never the study's. **Not claimed: that they pass for photographs** (among real ones the study's were still named, 85 to 95 % sure).
- Step 4a (D3012): the Milky Way of new maps has its mark, the five arms by name, star systems along them and its lot, chosen by eye among nineteen (`b4-1-*.jpg`, `b4-2-*.jpg`). Behind the switch like the rest.
- The look's worst known fault mended early (D3013, `b4-3-pink-law.jpg`): pink clouds and star clouds of uneven sizes, in every kind.
- Step 3a (D3011, `b3-*.jpg`): the new galaxies in the real map, whole views: made while the map moves (a draft first), the same moving and at rest, everything drawn over them in its place, today's looks unchanged. Behind the switch.
- Step 4b, begun by the parent session (D3015, `b4-4-*.jpg` to `b4-7-*.jpg`): a galaxy opens a third nearer, its star systems show quietly where they crowd, the Milky Way brings its own picture from above for computers without 3D graphics
  and for the globe's far view. The user has seen the new look as a new map opens and at 13 parsecs a pixel (23 December).
- Step 3b (D3014, `b3-11-*.jpg` to `b3-16-*.jpg`): close in, finer pieces of gas from some 15 parsecs a pixel on, in two sheets; and renders, posters, zoomable pictures, films, shots, see-through stills, exports and small pictures
  drawn by the new galaxies. Behind the switch. **A choice for the parent**: the opening view drawn from such pieces too has no small arches (`b3-15`), for 186 MB more.
- **Next**: the rest of 4b (switched on for new Milky Ways, joined; then pictures from the app go to the user), 5 to 8.
- **Known faults of the look, for step 5, worst first**: aslant, until some 15 parsecs a pixel, the thin dark wisps between the arms lie level and repeat one small arch, and broad dust has a few upright teeth (`b1-two-arms.jpg`; nearer both are gone, D3014); close in a few upright red strokes in pink clouds; no bright
  point in the middle of two-armed and ragged galaxies; one hand in all (sky, warmth, pink); few orange and red stars among the blue; few wisps from the side.
- **Not known**: how fast a real graphics card makes and draws them; how long Windows (Direct3D) takes to prepare the star programs. Both need the user's leave for a machine at GitHub, once, in step 8. (A small picture has a galaxy made for it, 10 to 30 s here: the studio's gallery stays dark so long, step 6.)
- **Waits for the user**: nothing.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "The galaxy maps, and the Galaxy Studio."
- 22 December 2026, the look (whole words and the picture sent: `docs/research/galaxy-look/THE_WISH.md`): the
  galaxies, the Milky Way and one's own, "look absolutely horrible" since the Galaxy Studio overhaul: "generated,
  with some very hard spots", "artistic lines instead of dust and stars floating through space". Wanted: "the same
  quality as the photo I just showed", "hyper realistic. Whilst also being 3d", "at all angles"; "nothing should
  look like it is generated using patterns"; "the lighting through the dust" matters as much. Not a copy of any
  picture ("I want to sell this eventually"). "Quality and aesthetic is #1 priority. Performance is second", after
  beauty. The studio may edit "the foundation" and make "the fully fledged galaxy" at the end, "taking as long as
  it needs". First: "plan, design, experiment", "analyse many photos".
- 22 December 2026, asked which arms the default Milky Way gets (pictures: `docs/research/galaxy-look/r5-1-milky-way.jpg`):
  **"Layout b"**: redrawn in the manner of their picture, two great arms from the bar, the Sun's place kept in a gap.
  They were told that Milky Ways kept in a project keep their present arms. What the build must see to, read in the
  code: a project keeps only the word "milkyway", so the new arms need a mark of their own (no mark: today's arms and
  star systems, as `legacy/galaxy-v1.ts` has them, wearing the new look: D908); the 33 famous places stay where they
  truly are; star systems by lot of a new Milky Way stand along the new arms; the new map's note "Real arms" must
  be made true; the arms' names carry over (great: Scutum–Centaurus, Perseus; lesser: Sagittarius–Carina,
  Norma–Outer; the spur: Orion–Cygnus), since (b) crosses the Sun's direction at their known distances.

## What is yours

`src/space/galaxy*.ts`, `src/space/legacy/`; `src/ui/components/Galaxy*.tsx`; `src/ui/galaxy-*.ts`,
`my-galaxies.ts`, `studio-drafts.ts`; `src/presentation/galaxy-*.ts`; `data/galaxies/`; `test/galaxy*.test.ts`;
`e2e/galaxy-studio.e2e.ts`; `docs/research/galaxy-studio/`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **The solar system** and **Star maps** share the space view with you: `src/ui/components/SpaceView.tsx`,
  `src/space/space-renderer.ts`, `space-view.ts`, `scene.ts` are shared among the three; keep to your own lines.
- Posters and exports go through the shared `poster.ts` and `export-driver.ts`.

## Read first

`docs/research/galaxy-studio/PLAN.md` (its faults in §11); D434, D435, D487 to D491, D900 to D922. Galaxies
kept in a project never change shape; looks follow the app (D908).

## The area's checks

`test/galaxy*.test.ts`; `e2e/galaxy-studio.e2e.ts` (long: one part at a time).

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- **The study's rounds, their verdicts and the kits' notes** are in `docs/research/galaxy-look/ROUNDS.md`; every trial in `LOG.md`, the blind tests in `BLIND.md`. Read there only what the part in hand needs.
- **Tools that make and photograph galaxies with the app's own code in the test browser**: `docs/research/galaxy-look/b1/`, `b2/`, `b4/` (`node b4/run.mjs <folder> lots 7 26`: Milky Ways by lot, 85 s each).
