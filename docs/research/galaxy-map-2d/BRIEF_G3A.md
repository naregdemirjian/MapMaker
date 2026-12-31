# Step G3a: borders the user can shape, that tell more than "held", and that move (brief by the area's parent session, 29 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the
finished, checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md` (its first lines); `docs/research/galaxy-map-2d/PLAN.md`
(part 3 is this step and the next); D3041 to D3052 in `docs/streams/galaxy-decisions.md`; `src/space/galaxy-map-*.ts`,
`src/space/realms.ts`; of the star maps, to borrow and never to change: `src/star-borders/generate.ts` (what the engine takes and
gives), `settings.ts`, `motion.ts`, and in `docs/STAR_MAPS_PLAN.md` the parts on standings, relations and controls.

**The user, 29 December**: "how borders and everything like that would work on this ... Check out the star maps one, how they
did it ... Because its very similar to that." The principle (10 December): the user invents, the software builds; nothing made
unasked; never in the user's way.

G1 and G2 stand: a galaxy map has the view *Map* in eight designs; borders are true shapes from the star maps' engine, fed with
the systems each power holds at the map's date. Today a system has one holder and nothing else can be said or set.

## What G3a builds

1. **Controls of the borders**, for the whole map and for each power alone: reach, roundness, bridging, strength, the gap
   between neighbours, the smallest island and hole kept. These are the engine's own; the star maps show how they are offered.
   Kept with the map. **With nothing set, the borders are G2's to the point** (a test), so no kept map changes.
2. **Standings of a system**, beside "held": **occupied** (it is one power's, another holds it now), **disputed** (a rival claims
   it), **sphere of influence** (leans to a power without being its ground). Set with the Star systems tool and in the system's
   panel, dated as holdings are. Stored on what holdings are stored on today, with one word more; a map without that word reads
   as before, and the project's format needs no new number if that can be kept.
3. **Between two powers**: at war (a front where their grounds meet; the 3D shows it already, `realms.ts`), allied (their
   common outer line reads as one), a neutral zone of a set width, a closed or an open border. Read what relations the software
   has already; add only what is missing, where relations are kept.
4. **Each of the eight designs draws all of it in its own hand**: occupied, disputed, a sphere, a front, an alliance, a neutral
   zone. Stripes on the Atlas are not stripes on the Antique chart or the Command table. The keys of the designs that have one
   name what is on the map, and only that.
5. **Borders move.** When the date is played or dragged, a border flows from where it was to where it will be, as on star maps
   (`motion.ts`), at full speed; at rest it is exactly the border of that date.
6. **The 3D and the Picture stay as they are.** A system with a new standing shows in 3D as its holder's, as today.

## How (decided; the rest is yours)

- Everything of area 6 is borrowed by calling it. If a thing cannot be had without changing their file, an optional input with
  the old behaviour when it is left out, held by a test, and a line on `docs/streams/star-maps.md` (the control room, D12016).
- The controls and the choices of standing sit where a galaxy map's panels and tools are, in the software's plain look (D662);
  no new mode, no new screen. A control that is dragged shows its border at once (the engine has a quicker, coarser pass).
- Borders are never computed inside a frame.
- New files in this area's names; shared files as little as the step needs.

## The mark

1. One scene on the default Milky Way, set by the test: five powers, a stretch occupied, a stretch disputed, a sphere of
   influence, two powers at war, two allied, a neutral zone. **In all eight designs**, at 1,916 x 1,118, whole and at 52,000
   light-years across: each standing can be told from the others at a glance, and from "held"; nothing looks like a fault.
2. The controls: one power's reach doubled; roundness low and high; the gap wide; islands kept and dropped: before and after.
3. A border moving between two dates: six pictures in a row from one movement, and the speed while it moves.
4. Set in Map, kept, opened again: the same. A project of before the step opens with the same borders (a test).
5. The two Studio galaxies of G1 once each, in two designs.
6. All Node tests, types, build, the map's browser test with the new parts in it.

## Not in this step

Sectors, the brush, drawn areas, treaty lines, areas kept clear (G3b, next). Routes with stops (G4). Places, regions, text
(G5). Settings of each design, pictures and posters out (G6).

## Known small faults of G2, to mend if they lie on your way

Route diagram: in the smallest ground a lane may cut a letter. Relief close in without a graphics card: 11 pictures a second
when the whole galaxy was not in sight before.

## Records and the end

Decisions from D3053 at the top of `docs/streams/galaxy-decisions.md`, short. Pictures in `docs/research/galaxy-map-2d/` as
`g3a-*.jpg`. Bring `docs/streams/galaxy.md` and the plan's part 6 up to date. Small commits, every title with `[skip ci]`. At the
end: join as `docs/STREAMS.md` says, then one short message to the parent (`send_message`, session "@parent"): the result first,
what was checked, what falls short. Report once, at the end, or when truly stuck.
