# Step G4: routes on the galaxy's 2D map (brief by the area's parent session, 30 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the
finished, checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md` (its first lines); `docs/research/galaxy-map-2d/PLAN.md`
(part 4); D3058 to D3062 in `docs/streams/galaxy-decisions.md` (and D3041 to D3057 for what lies where);
`src/space/galaxy-map-*.ts` (lanes are drawn in `galaxy-map-lines.ts` and by each design; the Route diagram is
`galaxy-map-route.ts`); of the star maps, to borrow and never to change: "Routes" in `docs/STAR_MAPS_PLAN.md`,
`src/ui/star/Routes.tsx` and what it stores.

**The user, 29 December**: "how borders and everything like that would work on this and routes. Check out the star maps one,
how they did it." The principle: the user invents, the software builds; nothing made unasked.

G1 to G3b stand. **A lane today** joins two systems, from a date; on the Map, lanes that go on end to end are drawn as one line
(the Route diagram counts their stops). That is all a route can be.

## What G4 builds

1. **A route of many stops**: click system after system, end with a double click or Enter; picked, its stops can be moved,
   added and taken out; one step of Undo each.
2. **Kinds**: trade lane, jump route, patrol line, frontier road, journey, and the user's own. Each kind has its own look
   **in each of the eight designs** (in that design's hand), and stands in its key.
3. **A name** written along the route; beside or in its place the distance or the travel time (at a speed the user sets).
4. **Dates**: a route opens and closes on dates, as a holding does; when the date is played it draws itself on and off.
5. **Laid through the systems on the way** (a switch of the route, on by default for a new one): between two stops it runs by
   the systems between them, so that it follows the arms, in place of a straight line across the dark.
6. **Journeys**: a route with a traveller and two dates; a marker stands where the traveller is on the map's date and moves
   when the date is played.
7. **Many at once**: join every pair of chosen systems within a set distance; or the shortest web that joins a chosen group.
8. **A range ring** round a system: all within one jump of a set length.
9. **Old lanes stay**: every lane of an older project is there as before and shows as a route of two stops (a lasting test).
10. **In 3D the same routes show as lines** through their stops, in the kind's colour; the Picture stays as it is.

## How (decided; the rest is yours)

- Where a route is stored is yours: with the least change to shared files, and so that it is dated and undone like a lane; a new
  number of the project's format only if it must be.
- With no route of the new sort set, every map is G3b's to the pixel (a test).
- The tool where the Lanes tool is (grow it; no second tool for the same thing), panels where a galaxy map's are, in the
  software's plain look (D662). A kind of the user's own: a name, a colour, a line (plain, dashed, dotted, double), a width.
- A name along a route keeps off the powers' names, fronts and closed borders as G3a's names do.

## Also (from G3b, small)

- **The Relief**: ground by hand that lies beyond the galaxy's edge is dark and hard to see (`g3b-full-relief.jpg`, the red
  band on the left, the green shape below). Make it as plain as ground within the edge.
- **The grids of squares and hexagons** are hardly seen on the Atlas and the Luminous at 52,000 light-years
  (`g3b-hexagons-close.jpg`): their codes show, their lines do not. Make them plain without shouting.
- **Speed**: G3b's last mend (a quick card taken for a slow one) was never measured on a real card. At the end of this step,
  one run of the map's own on GitHub's Mac (`mac.yml`, `galaxy-map`; D3062), with twenty routes on the map: write the table
  beside D3062's. Where a design has fallen well under it and the cause is ours, mend what is cheap, name the rest.

## The mark

1. On the default Milky Way, at 1,916 x 1,118: one route of each kind, named, **in all eight designs**, whole and at 52,000
   light-years.
2. One route straight and the same laid through the systems on the way, side by side, in two designs.
3. A journey: six pictures in a row from one playing of the date. A route opening at a date: the same.
4. The tool, a route's panel, a kind of the user's own, many at once, a range ring: one picture each.
5. The same routes in 3D.
6. Set, kept, opened again: the same. A project of before the step opens the same (a test).
7. All Node tests, types, build, the map's browser test with the new parts in it. The real card's table.

## Not in this step

Places, regions, free text, names of sectors, furniture (G5). Settings of each design, pictures and posters out (G6).

## Records and the end

Decisions from D3063 at the top of `docs/streams/galaxy-decisions.md`, short. Pictures in `docs/research/galaxy-map-2d/` as
`g4-*.jpg`. Bring `docs/streams/galaxy.md` and the plan's part 6 up to date. Small commits, every title with `[skip ci]`;
commit and push after every finished part, so that a stop loses nothing. At the end: join as `docs/STREAMS.md` says, then one
short message to the parent (`send_message`, session "@parent"): the result first, what was checked, what falls short.
Report once, at the end, or when truly stuck.
