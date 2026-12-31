# Step L1: the eight designs made over (brief by the area's parent session, 31 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the
finished, checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md` (its first lines); `docs/research/galaxy-map-2d/PLAN.md`
(part 2); D3041 to D3062 in `docs/streams/galaxy-decisions.md`; `src/space/galaxy-map-*.ts`; the pictures
`g3a-full-*.jpg` (what the user saw and judged) and the kit `docs/research/galaxy-map-2d/kit/look.mjs`.

## The user's judgement (31 December, their words; this is the whole task)

"they just feel and seem too simple. Like, what would actually be a map used by real people in real life in terms of if we were
in the star age? For different use cases. But also in terms of fantasy. Think professionally, as if you're designing something
that is actually going to be used for real astronaughts thousands of years in the future. What would they use, what would they
need to see? But that should only be for the more holographic type electronic type maps. The older style maps need more old,
fantasy, vintage to them. Do you really think they will draw thousands of different stars? Ok maybe the stars pop up when you
get closer to them, but not really in the full view. But we should also have the ability to change up how it looks as well for
the things you are changing, like the amount of individual stars visible and stuff like that. But also look at the borders bro,
most of the time they look way too rounded and in some maps cartoonish. Especially the last map [the Schematic], just the way
the galaxy looks, it's way too cartoonish, not professional looking. The vibe you should be giving off with the different map
templates being: scientific, fantasy, etc. The fourth map [the Relief] looks way too much like a piece of land. It doesn't look
like it represents a galaxy. With the blue background and green stuff it looks like real life. Maybe for now forget about the
borders, and just focus entirely on how the different templates look like. If you implement a system into one template (for
example, in the vintage template, that there isn't many stars drawn out when zoomed out) then you must also make it an option
for us to change it, like just an extra slider somewhere".

Routes (G4) wait. **This step is only how each design draws the galaxy and what stands on it.** Quality and beauty come first
(the user, of galaxies: "Quality and aesthetic is #1 priority"); speed must not fall under D3062's table by much.

## What it means (the parent's reading; where the user's words say otherwise, theirs count)

Every design must be **rich, professional and of one clear kind**. Two families:

**Instruments** (Command table, Schematic, Route diagram, and the Luminous where it fits): what people who truly travel a
galaxy would work from. Think it through as a professional maker of charts for pilots and navigators would, and write down
(short) what each use needs to see before drawing: navigation (a frame of coordinates round the galaxy's middle with its
degrees and distances; the own place; bearings; scale at every nearness), the medium (how thick the stars stand, dust that
hides, glowing gas, the crowded middle, the empty rim, as measured layers with their values, not as decoration), the galaxy's
build (arms, bar, bulge, named), the traffic (lanes, stops), the powers. Fine, exact, layered, many small true readings, the
hand of a real instrument; nothing that looks like a toy or a game's menu. **Only what the software knows may be shown**: the
galaxy's layers (old and young starlight, dust, gas), its measures, the systems, lanes, powers, dates. No made-up facts
(no invented hazards, traffic or readings): a number on the map is a true number of this galaxy.
- *The Schematic* now: fat flat ovals and bands, "way too cartoonish, not professional looking". Make it anew as a scientific
  diagram of the galaxy: its true build drawn exactly (isophotes of the measured layers, the arms' ridge lines traced from the
  data, the bar's axis, rings of distance, a profile or a side view beside it if it serves), as in an astronomer's paper or a
  survey's chart.
- *The Command table*: nearest already; make it truly dense and exact, less glow for its own sake.
- *The Route diagram*: a working network chart; the galaxy under it must still be a galaxy.

**Old charts** (Antique chart, Relief, and the Atlas where it fits): "more old, fantasy, vintage". Drawn as by a hand of an
older age that could not and would not draw thousands of stars: in the whole view **few or no single systems** (capitals and
the user's chosen ones at most); the galaxy itself as engraving, wash, stipple or hatching; rich furniture (cartouche, border,
compass, scale, lettering of the age), the feeling of a treasured chart. Systems come in as the view comes nearer.
- *The Relief* now reads as an island in a blue sea with green lowland. It must read as a galaxy at first sight. Give it
  another idea of depth and another palette that belongs to no earthly land (the parent's thought, not a rule: the light of
  the stars as raised metal, ivory or cut stone on a dark ground; or an engraved celestial plate). Rename it if the new look
  is another thing; a map kept with the old name must still open with the design that took its place.
- Three vibes at least must be plainly apart across the eight: **scientific, fantasy / old, and the photograph's beauty**.

**For every design**: nothing cartoonish (no fat outlines, no flat toy colours, no blobs). The galaxy must read as a galaxy.

**Borders**: the user says to leave them for now, and also that they look "way too rounded and in some maps cartoonish".
So: do not rework the border tools; but how a design *draws* a border and its ground (line, weight, tint, edge) is part of
its look and is yours; and, if it is small, let a new map's borders begin less round (older maps keep theirs). Note what you
see of it for the step after.

## Controls (the user: a slider for every such thing)

A panel "Look" of the design in hand, beside the Design picker, kept with the map: at least **how many single systems show**
(from none to all, and how soon they come in when the view nears), how strongly the galaxy's ground shows, how many names,
and whatever else this step makes a design do by itself (each such rule gets its control). Each design starts at its own
best setting; "as the design has it" brings it back. Plain look (D662). One Undo step each.

## How

- Work one design at a time; look at each at 1,916 x 1,118, whole and at 52,000 light-years, before going on. Be your own
  hardest judge: beside a real chart of its kind, would it pass for a professional's work? If not, again.
- Kept maps: a map opens in the design it had; its look may be the new one (looks are not kept), nothing else of it changes.
- Borders, standings, relations, ground by hand, sectors and moving borders must still work and be told apart in every design.

## The mark

1. `l1-eight.jpg`: the eight whole, with the powers, at 1,916 x 1,118 each; `l1-eight-bare.jpg`: the same with no powers
   (the galaxy alone); `l1-eight-close.jpg`; each at full size as `l1-full-*.jpg`; before and after side by side for the
   Schematic, the Relief and the Antique chart.
2. `l1-systems.jpg`: the slider for single systems at four settings, in two designs; `l1-look.jpg`: the panel.
3. For the instruments, in the record: what each use needs to see, and where it is on the map.
4. All Node tests, types, build, the map's browser test. Speed without a card beside D3057's numbers; one run on GitHub's
   Mac at the end (`mac.yml`, `galaxy-map`) beside D3062's table.

## Records and the end

Decisions from D3063 at the top of `docs/streams/galaxy-decisions.md`, short. Bring `docs/streams/galaxy.md` and the plan up to
date. Small commits, every title with `[skip ci]`; commit and push after every finished design, so that a stop loses nothing.
At the end: join as `docs/STREAMS.md` says, then one short message to the parent (`send_message`, session "@parent"): the
result first, what was checked, what falls short. Report once, at the end, or when truly stuck.
