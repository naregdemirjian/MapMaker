# Looks (area 7)

Branch `claude/looks` · decisions in `docs/streams/looks-decisions.md`, D7000 to D7999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up. The branch starts from the joined copy at D660.
- 22 December 2026: **the Looks page is being made anew** (D7000; the plan, its pictures, its steps and its progress:
  `docs/research/looks/PLAN.md`). Six steps, one sub-session after another, no question to the user on the way.
- 22 December 2026: **step 1 built** (D7001; pictures: `docs/research/looks/step-1/`): one panel with one part at a time, the
  thing pressed on the map, a country's own border and coast, the effects that work. Next: step 1b (effects on everything),
  then step 2.
- 22 December 2026: step 1 checked in the app by the parent session: it holds. What it still showed (effects hardly seen,
  the separate Effects window as before, and small things) is written at the head of step 1b in the plan.
- 22 December 2026: **step 1b built** (D7002; pictures: `docs/research/looks/step-1b/`): effects strong as first given, on
  cities, people, areas, lines, points and names; the Effects window the same list as the Effects part. Next: step 2.
- 22 December 2026: step 1b checked in the app by the parent session: it holds. **Step 2 is being built** (a border change alone on
  a plain background, played again and again): it draws through the map's own renderer and leaves area 9's files alone.
- 22 December 2026: **step 2 built** (D7003; pictures: `docs/research/looks/step-2/`): border changes alone on a stage, looped, in
  four parts; the project's look and one event's; the ten looks as pictures. Next: step 2b (looks with names, the Library),
  then step 3 (a detonation, on the same stage: give `SampleStage` an `Example`, and `LoopBar` its clock).
- 22 December 2026: step 2 checked in the app by the parent session: it holds, with three things mended (D7003): the change
  now moves on the map too, a front that runs can be pressed, the part's name is whole. **Step 2b is being built.**
- 22 December 2026: **step 2b built** (D7004; pictures: `docs/research/looks/step-2b/`): border-change looks of the user's own, with
  names, worn by the whole map, events and shots, changed for all at once; the Library, first form. Next: step 3 (a
  detonation on the stage; area 12's step 1 is in the joined copy now, D13001), its looks kept through `src/domain/looks-store.ts`.
- 22 December 2026: step 2b checked in the app by the parent session: it holds. Step 3 waits for area 12, which builds how a
  strike plays (the first part of its own step 3) and says when that has joined. **Step 4 is being built** (many at once;
  its looks with names are step 4b).
- 22 December 2026: **step 4 built** (D7005; pictures: `docs/research/looks/step-4/`): cities, people, countries, areas, lines, points and
  events chosen together and changed at once; the sets in *Change*, *they differ*, *Make all alike*. Next: step 4b (looks with
  names for everything), and step 3 once area 12 says so.
- 22 December 2026: step 4 checked in the app by the parent session: it holds (three small things are written at the head of
  step 4b in the plan). **Step 4b is being built** (looks with names for everything, given by pressing). Step 3 still waits
  for area 12.
- 22 December 2026: **step 4b built** (D7006; pictures: `docs/research/looks/step-4b/`): looks with names for every kind and part, given by
  pictures, drags and presses, changed for all at once; their pages and the Library. Next: step 4c (names of cities, people,
  areas, lines, points: `label` in the thing's style, through `TAKES` and `partPaths`; the looks take it in by themselves), then
  step 5 (the Library whole). A new part or kind: `src/domain/part-looks.ts` and its table in the test.
- 22 December 2026: step 4b checked in the app by the parent session: it holds (three small things mended: D7006). Area 12 has
  joined the settings of how a strike plays (D13003): **step 3 is being built** (the detonation on the stage), then 4c, 5, 6.
- 22 December 2026: **step 3 built** (D7007; pictures: `docs/research/looks/step-3/`): a nuclear detonation alone on the stage, looped,
  its three looks set part by part; a strike pressed on the map; looks with names; what every new strike gets. Next: step 4c.
- 22 December 2026: step 3 checked in the app by the parent session: it holds (what was mended: D7007). **Step 4c is being built** (names of
  cities, people, areas, lines and points in a style of their own). The texts of steps 4c, 5 and 6 are written anew in the plan: the folders of
  step 5 are the project's own groups.
- 22 December 2026: **step 4c built** (D7008; pictures: `docs/research/looks/step-4c/`): the names of cities, people, areas, lines and points in letters
  of their own, one, many, a layer or all; looks with names; sizes that say what is seen. Next: step 5 (groups for everything, the Library whole).
- 22 December 2026: step 4c checked in the app by the parent session, in a large project made by a script (`docs/research/looks/big-project.ts`): it holds.
  **Step 5 is being built** (groups for everything, the Library whole; first of all things of any kind chosen together).
- 22 December 2026: **step 5 built** (D7009; pictures: `docs/research/looks/step-5/`): anything chosen with anything, groups for everything and in
  each other (file format 18), the Library by groups, kinds and looks with a search, a group's page, notes. Left out: the Library
  opened wide over the stage. Next: step 6, a project with hundreds of things tried through.
- 22 December 2026: step 5 checked in the app by the parent session: it holds, eight things mended. **Step 6 done** (D7010; pictures: `docs/research/looks/step-6/`): ten
  everyday jobs in a project of 1,500 things, each in two or three presses; what gets a change is marked on the map; "+ Group" and *Choose all* in the
  Library; drawing files with looks. **All six steps of the plan are done**; the next task is the user's to give. What is left out: at the end of D7010.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "The looks menu."
- 22 December 2026, the first task: "Like I want to be able to select how the border changes look like, and all it shows is
  just an example of a border shift like there is a black/grey background, and we see a straight line (or an example border
  shift), and then the ability to loop an example border shift. While we have all the effect controls and looks and menus
  to customise it. And also do that with something like customise what a nuclear detonation looks like. Customise if it is
  an animation, or even just the symbol animation.
  It shouldn't be you select something and in the looks menu it just has a massive scroll down thing with absolutely all
  its properties. The reason for the looks menu is so you could select something, like a country, and the "looks studio" is
  meant for you to allow to select things on the actual country, like pressing on the border and then you can customise the
  border. You must severely improve the looks menu so it's an efficient and organised system especially with a project with
  hundreds of different things. And ease of access for changing the looks for a lot of stuff at once. And allow for the
  user themselves to organise it all so they have a great and remember able understanding of their own project."
- 22 December 2026, on the Effects menu: "And especially the effects it's so disorganised like it almost feels pointless
  for the entire effects menu to be there, that needs to change abit, especially because most effects don't work with what
  I've got selected so what's the point."
- 22 December 2026, on the way of working: "Just confirming, you are doing all the steps automatically right without my
  intervention? Because that's what you should be doing."

## What is yours

`src/ui/panels/Looks.tsx`, `LookParts.tsx`, `DrawingLooks.tsx`, `Effects.tsx`; `src/ui/components/LookEditor.tsx`,
`BorderEditor.tsx`, `GraphicStyleEditor.tsx`, `LabelStyles.tsx`, `CountryFill.tsx`, `ColourSwatches.tsx`,
`StageBar.tsx`, `Keyed.tsx`; `src/ui/stage.ts`, `looks-stage.ts`, `effects.ts`, `effect-drag.ts`;
`src/render-engine/country-look.ts`, `border-look.ts`, `textures.ts`, `label-style.ts`, `effects-catalogue.ts`,
`fill-clusters.ts`; `src/domain/group-looks.ts`; `src/presentation/graphic-style.ts`, `looks.ts`, `shot-looks.ts`;
`test/looks`, `look-*`, `country-look`, `border-look`, `label-style`, `group-looks`, `graphic-style`,
`effects-catalogue`, `stage`, `fills`, `fill-clusters`, `shot-looks`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **Border shifts and transitions**: how a border looks is yours; how it moves is theirs (`TransitionLook.tsx`
  is theirs).
- **Star maps**, **flat maps** and **galaxies** have looks of their own (`src/star-look/`, `FlatLooks.tsx`,
  `GalaxyLook.tsx`): theirs.
- **Disasters** (area 12): what a disaster is, how it looks and how it is drawn is theirs (the user gave their plan its go on
  22 December). The stage and the settings of strikes on the Looks page are yours (D7007) and change none of their files.
- The drawing itself is in the shared `map-renderer.ts`.

## Read first

D181 to D186, D221, D236 to D240, D248 to D251, D533.

## The area's checks

The tests above; a look at the Looks page in the test browser.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- The code places, the data and the traps of the Looks page are in `docs/research/looks/PLAN.md`, section 5.
