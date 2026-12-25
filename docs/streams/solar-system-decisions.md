# The solar system: its maps and views: decisions (D5000 to D5999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D5000. The rules: `docs/STREAMS.md`.

## D5004 (25 December 2026): a linked planet's map is offered its system's light, year and size

**Why.** The user: "Fix the mistakes". Seen in the app: a planet's map takes its star, its orbit and its size from the system
once, when it is made. With the star made a red dwarf the system said of the planet "0.014 times what the Earth gets", 667
days; its map kept a Sun and 365 days, and nothing said so. Only the link's name followed, and in the globe's sky the suns (the
strength of their light goes with the climate there, D1120).

**What** (`src/domain/own-system.ts`, `OwnSystem.tsx`; its two places in `Links.tsx`, a switch in `planet-engine.ts`; nothing of
the Planet Studio).
- On the planet's map, under "Links to other maps": "In Home its light and year are different.", with the button "Make its
  climate again". At the planet in the system, under "Map of its own": "Made with a different light and year.", the same button.
- Pressed, the map takes the system's star, distance, stretch and year: temperature, seas, climate and colours are made again.
  The land stays, also one an older version made; so does what was set in the Planet Studio (tilt, day, air, water).
- Another size has its own line and button, "Make new land at this size", since it gives other coasts. For a giant it is greyed,
  with the reason.
- Each is one step of Undo. Not pressed, nothing of the map changes. A moon's map goes by its planet's star and orbit.

**Checked** in the test browser: the line on the map, on its globe and in the system; pressed on the map and in the system.
The land's heights are the same to the last bit and no history is simulated again; it takes 5 seconds, a new size 22; after
Undo the map is the same pixel for pixel. Pressed in the system, and the map opened only after the app was loaded anew: the
same land. Test: `test/own-linked.test.ts` (it fails with the mend broken in three ways). Pictures:
`docs/research/solar-system/linked-planet-before-and-now.jpg`.

**To know.** Land in detail has to be made again after another light (the button's hint says so). The line also shows on a map
given another star in the Planet Studio on purpose. A difference under a fifth of a per cent is not said. A moon that keeps one
face to its planet (D4026) keeps its day when its orbit is changed; the Planet Studio shows the new month.

## D5003 (25 December 2026): an own solar system's bar: nothing over another thing

**Why.** The user: "Fix the mistakes". Seen in the app at six window sizes, 1,916 to 1,000 wide: the ≡ lay over two thirds of
"+ Star", and "+ Star" over the magnifier, which could not be clicked at all. In narrow windows "+ Moon" fell to a second line.
The cause: D666 put the bar in a wrapper that Plan mode hides, and the rules that set it aside no longer reached it.

**What** (`src/ui/styles.css`, shared; only the lines of these three things).
- ≡, magnifier, + Star, + Planet, + Moon in one line with room between, at every window size.
- The magnifier's box, opened beside a bar, takes the line beneath, so no button lies over what is typed. (On a galaxy's map
  "Photo-like picture…" did.) Without a bar it opens in its place as before.
- The magnifier stands 6 pixels further right on every map of space: it overlapped the ≡ by 2.

**Checked** in the test browser: the six sizes, the box shut, open and with words in it; "+ Planet" clicked while it is open; a
galaxy's map. In a map made narrower than 282 pixels by hand the buttons take more lines, and the opened box lies over those.
Test: `test/own-bar.test.ts` (it fails on the styles as they were). Pictures:
`docs/research/solar-system/moons-and-bar-before-and-now.jpg`.

**Seen, not touched** (Galaxy maps): in the smallest window "Other star systems" lies partly under "Looks…".

## D5002 (25 December 2026): Jupiter's moons where they are

**Why.** The user: "Fix the mistakes"; the Globe's working-out (D1110) had found this one. Seen in the app and held against
NASA's JPL (Horizons) on eleven dates from 1610 to 2200: Io 88 degrees off, Europa 37, Ganymede 99, Callisto 5, the same on
every date. The cause: the book's starting places are those of 10 August 1976, and the map took them for 1 January 2000's.

**What** (`src/space/solar.ts`; `src/ui/globe-bodies.ts`, the Globe's). The places are carried on from 1976 to 2000 (`from1976`).
The globe had right numbers of its own: it now goes by the map's, one set for both. Nothing moved on it (154 places compared).

**Checked.** Io within 0.6 degrees of JPL's place, Europa 1.0, Ganymede 0.3, Callisto 0.9, on all eleven dates; on 24 January
2015 Io, Europa and Callisto stand between Jupiter and the Sun, as Hubble photographed their three shadows. The planets and
Pluto have not this fault (within 0.2 degrees from 1900 to 2200, 0.8 in 1610), nor our Moon (within 6.4: its mean place, which
the app calls rough). Test: `test/solar.test.ts` (three dates; it fails on the old numbers). Pictures: as D5003. To hold the map
against JPL again: `docs/research/solar-system/kit/jpl.mjs`.

**Kept maps**: a kept shot that shows Jupiter's moons shows them at their true places now.

**Seen, not touched**: the nine other moons start at made-up places, as the app says at each. Titan, Phobos, Deimos and Enceladus
stand a steady angle off (some 162, 104, 179 and 88 degrees): one number each would set them right. Rhea needs its period too
(4.5182 days here, 4.5175 by JPL's places). Uranus's two, Triton and Charon go round tipped on their side, so a flat circle
cannot show their places.

## D5001 (22 December 2026): the orbits true to scale: sizes, lines and light set right

**Why.** D5000 ended with a fault seen and left (a planet closed in on is drawn too large). The user: "Correct the orbits".
Measured in the app against the bodies' real radii, eight bodies from three sides: 1.13 times too large from the usual side,
0.14 from another (a dot). My "a quarter" had been measured against the app's own radius, itself wrong. Two causes: the
photograph drawn a quarter larger than its body, and the size taken along the map's own axis, so that it shrank as the view
was turned. Closing in showed more: an orbit's line, 160 straight pieces, passed its planet by up to 4.6 of its radii
(Mercury), 13 (Mars), 425 (Pluto); every planet lit from the left once the Sun had left the picture; a planet gone as soon as
its middle was out of the picture; near the Sun, blocks, and up to 3.9 seconds for one notch of the wheel.

**What** (`src/space/space-renderer.ts`, `solar.ts`, `own-system.ts`).
- **Its true size from every side**, photograph, rings, ring of the holder or the choice and name alike; from afar the dots
  as before (`trueRadius`, `DrawnStar.disc`).
- **Each orbit's line begins at its body** and has finer steps close by it (`orbitTurns`), so it runs through it on any date;
  in custom systems too, where a tipped moon stood off its circle with compressed distances.
- **Light from where the Sun is**, in the picture or not. A body stays while any of it, or of Saturn's rings, is in the
  picture; a moon stands before or behind its planet once that is a globe, and keeps its name before it.
- **From 128 pixels across, the row's picture** (D5000): smooth at any size, made once, never holding up the zoom. Smaller ones
  are made for the screen's own pixels (on a screen of double sharpness they were made at half of it).

**Kept maps**: a kept shot closed in on a body true to scale shows it at its true size and lit from the Sun's side now.
Everything seen from afar, and compressed distances, stays as it was (the lines move by less than a pixel).

**Checked** in the test browser, before and now: eight bodies from three sides, now 0.99 to 1.01 (a soft pixel); the lines on
540 dates from 1900 to 2100, now 0 off; the light from eight sides, within 3 degrees; the wheel down to the Sun, at most 0.13
seconds a notch; clicks, turning, moving, holders, the flat chart; a custom system; shots at 1080 and 4K, names alone, SVG
(Saturn's a ninth as heavy); the globe from afar. Star maps, galaxies and the Milky Way: not a pixel different. Tests:
`test/solar-orbits.test.ts`. Pictures and the size check: `docs/research/solar-system/` (`kit/orbits.mjs`).

**Seen, not touched**: the Sun's photograph has a straight edge of its own near its middle, seen from very near; moons other
than ours have no photograph and are plain discs.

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
true to scale, a photographed planet closed in on is drawn a quarter larger than its true size. (Set right: D5001.)
