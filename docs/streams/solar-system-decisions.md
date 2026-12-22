# The solar system: its maps and views: decisions (D5000 to D5999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D5000. The rules: `docs/STREAMS.md`.

## D5000 (22 December 2026): the solar system side by side, laid out anew

**Why.** The user: "The fit screen options are a bit buggy. Make it so there is a button that prevents planets overlapping
each other. Rotating in the side by side view actually is a bit buggy [...] it rotates over the wrong thing. In many
instances, things like mercury and other planets overlap each other, especially going into the sun. [...] needs a bit of
an overhaul. Make sure it looks perfect." Measured first in the app: of 150 settings, bodies lay on each other in 110, and
in all 90 where "Fit screen" for the sizes had been pressed. The cause was one: places were in the map's units, sizes in
the screen's pixels, so what fitted at one zoom or window did not at another; and the Sun was always drawn to the left of
its place, so turned half round it lay on Mercury, Venus and the Earth.

**What** (`src/space/solar-row.ts` the layout, `row-drawing.ts`, `row-names.ts`; taken out of `solar.ts` and the space renderer).
- **One picture in the map's own units**, places and sizes together: clear of each other at every zoom, turn and window.
- **"No overlapping"**, a button at the top of "Sizes and moons", on from the start: evenly spaced, the same gap between
  every two edges (Saturn's rings count); at the distances from the Sun, a body that would stand on the one before it moves
  out until it is clear; moons clear of their planets and of each other. Off: every body exactly at its place.
- **The fits fit**: "Fit the sizes" and "Fit the spacing" always end with the whole row in view and nothing touching; grey
  when there is nothing to do. 100 % is the size that fits; the sliders end where a move would no longer show.
- **Turning** (right-drag): the row about its middle, whole at every turn; closed in on, about what is in the middle of the
  view, which stays where it is. It holds a little at level and upright. Every body, ring and moon column turns with it.
- **A place and zoom of its own** beside the orbits'. Bringing the view to a body stops where it fills a third of the view.
- **Names** stand level by their bodies, or on short lines where there is no room (the slanting ones of D208 are gone);
  never on each other or on a body.
- As a poster the Sun is as large as it truly is beside the planets, only its edge in view. Its photograph is soft at that
  size, so its own grain is laid over it finer near the rim (the picture's, nothing invented). A planet's sharper picture is
  made a little at a time as one comes close, so zooming never waits for it.
- The project's small picture shows the solar system as it was seen (before: always its orbits, or none).

**Kept maps**: chosen sizes stay as they were; "No overlapping" is on for them too, so an even row now has even gaps, not
even steps; a poster row nobody had changed looks as a new map's. A kept shot that closes in on a planet of the row is framed
a little differently (the example's was: set right). In looks without photographs the shapes turn with the row and a poster's
Sun is a round edge.

**Checked**: 390 settings in the test browser and 3.9 million pairs of bodies in all 26 looks: none overlapping. Three
window shapes, three turns each; holders, realms, lanes; shots, layers, SVG. Orbits, charts, star maps and galaxies: pixel
for pixel as before. Turning, zooming, moving: 60 frames a second, as before. Tests: `test/solar-row.test.ts`, `solar`,
`planet-photos`, the solar step of `workflows.e2e.ts`. Pictures and the checking tool: `docs/research/solar-system/`.

**Not kept.** The Sun's texture laid three times finer all over: its repeats showed. **Seen, not touched**: in the orbits
true to scale, a photographed planet closed in on is drawn a quarter larger than its true size.
