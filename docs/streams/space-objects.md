# Objects in space (area 13)

Branch `claude/space-objects` · decisions in `docs/streams/space-objects-decisions.md`, D14000 to D14999 · the rules: `docs/STREAMS.md`

## What the area is

Things the user places in space that are not a star system, a planet or a map: the real exotic ones the software can
draw (black holes, pulsars, quasars, wormholes) and the user's own (stations, great structures), for which there are
**no templates** (the user, 26 December). Where they stand (in a solar system, or alone on a star map), how they show by
their size, and their close view. It reaches into other areas' files (the solar system's maps, star maps, later the
globe): until it has files of its own, each building step names whose files it needs and is agreed with that area's
page first (`docs/STREAMS.md`, "What keeps the areas apart").

## The user's words (26 December 2026)

"supermassive structures in galaxy maps, and also them being visible in their own "solar system" or even "star maps"
depending on how large they are"; "supermassive things could be treated as their own things. I don't really mean like
maps but they could be connected"; "It doesn't even need to be supermassive ... just celestial things that the user
might want to place in space that isn't just a star system"; "Other, exotic things to star systems ... black holes,
quasars, pulsars, wormholes"; "their own custom things like space stations ... things that we will not provide
defaults/templates for"; "for now atleast, any supermassive structure shouldn't be visible from the galactic view
because that will just be too hard and will ruin how a galaxy looks"; "supermassive black holes and quasars could be
very much visible in a star map. And the closer view of them in a solar system map and how both of these could
collaborate with each other, I'm not so sure of."; "I need you to help me plan it out and give some ideas first before
we start designing because I don't really have too much of a vision."

## The control room's first sketch (shown to the user, who said "Start the planning")

One new kind of thing, an object in space, not a map. Two sorts: real exotic ones the app draws; the user's own (name,
size, a plain shape or an own picture). Placed inside a solar system (in orbit, or in the middle in place of a star) or
straight onto a star map. Its size decides where it shows (small: in its system only; star-sized: a mark on the star
map; huge: seen there from afar); nothing on the galaxy's picture. A click on one on a star map opens its close view: a
solar system's view with it in the middle. Order thought of: black holes and pulsars in solar systems; objects on star
maps; the user's own things; close looks on the globe (last, after the Globe's own work); wormholes as linked pairs.
Open, the user's to say: are a plain shape or an own picture enough for own things; do exotic things change planets
(light, heat) or are they only seen.

**In the app today**: a galaxy map's marks know black holes and pulsars as symbols (`src/space/galaxy-marks.ts`); routes
know wormholes (`src/world-model/routes.ts`); a solar system of the user's own holds stars, planets and moons only
(`src/space/own-system.ts`).

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 26 December 2026: set up by the control room. The branch starts from the joined copy. **Planning only**: nothing is
  built until the user has seen the plan and said yes.
- 26 December 2026: **the plan and its pictures are ready** (D14000): `docs/research/space-objects/PLAN.md`, eleven
  pictures beside it. Shown to the user. **Waits for the user**, five choices (the plan's section 9): how a black hole
  looks on a map; a quasar's light on a star map; a shape or a picture for own things; whether planets round one follow;
  what comes first. Their answers go here, in their own words.
- For the area Star maps (6), found on the way: a star far brighter than its field allows (past -15; seen at -26.7) breaks
  Deep space's dust: `docs/research/space-objects/fault-too-bright-star.jpg`. Nobody meets it by the field.

## Whose files the steps need (the plan's section 7)

The area has no files of its own in `src/` yet. Steps 1 and 2: Solar system (5), a few lines in Globe (1) and in the links
(`src/domain/links.ts`, shared). Steps 3 and 6: Star maps (6). Step 4: Star maps and the links. Step 5: both. Step 7: Globe,
after its own steps 8 to 10. A planet's light round a black hole: Map Studio (4), whose the planets' engine is. Each is
agreed with that area's page before it is touched.
