# Looks: decisions (D7000 to D7999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D7000. The rules: `docs/STREAMS.md`.

## D7001: the Looks page, step 1: one part at a time; the thing itself pressed; own borders and coasts; the effects in order (built, 22 December 2026)

**Why.** D7000 and the user's words there. Step 1 of `docs/research/looks/PLAN.md`; pictures: `docs/research/looks/step-1/`.

**What.**
- **One panel** at the right: a head that never scrolls (name, kind, colour; "Change"; "Look"; the strip of parts), and
  under it the part that is open: ready-made pictures, its main settings, the rare ones behind "More". Every change goes
  through `editLook` (`src/ui/look-edit.ts`). The parts of each kind: `src/ui/looks-parts.ts`. The part open is kept from one
  thing to the next. In History a short panel: colour, fill, name, and the way to the Looks page.
- **Pressed on the map**: the part under the pointer lights up with a tag; a press opens it; Alt and a press takes the next
  one below; a right click lists all that is there (`look-press.ts`, `LookHover.tsx`).
- **A country's and a group's own border and coast** (`own-borders.ts`). At a border the strongest wins: the special border
  of the two; the country's own (of two neighbours, the one set last); the group's; the layer's. A special border set or
  changed from now on is drawn instead of the plain line, so its dashes have true gaps; one kept from before stays as it was.
- **The effects**: only those that work on what is chosen, in three groups (Shadow and glow, Edge, Surface), added in the
  thing's own Effects part. "Stroke" is now "Outline", "Bevel" "Raised edge". Parts and Effects left the first layouts and
  open from the Window menu; a layout arranged by hand stays.

**Measured** (the Mongols example, 1,916 × 1,118). Every part photographed fits without a scroll with "More" closed. Of 45
places on real borders 38 lit the right pair or edge, none a wrong one; 7 had a name, person or road on top. A move of the
pointer: 1.8 ms in the middle, 12.4 at most. Four views of the map, three of them with nothing new set and one with a layer's and
a special border kept from before: no more different from the build before than that build is from itself (5 of 255 at most).

**Plainer choices.** "Coast" is every edge against nobody, open land too, and is called so. A person has no Name part, an
event no pictures yet (step 3). The yellow line round the country chosen is not drawn while its Border or Effects part is
open: it hid what was being designed. The Glow border has a thin pale line under it, or it did not show on the terrain. A
shadow, glow or raised block lifts its country by one level: at the same level its neighbours were drawn over the effect.

**Checked** on the joined copy (with the tidy-up, D665): type check, 1,623 unit tests, build, the Looks steps of the long test.

**Faults found, not mended.** Two steps of the long test broken by the tidy-up (D665), not by this: the shot's sound expects a typed ♪;
the calendar's button in a map's Properties is covered by its name field. A shadow or glow also tints the country's own lakes; both are faint as first given in the
terrain view (step 1b).

## D7000: the Looks page, made anew: one part at a time, pressed on the thing itself; examples that play; looks with names; the user's own folders (planned, 22 December 2026)

**Why.** The user: "it just has a massive scroll down thing with absolutely all its properties"; they want to press on a
border and get the border, to see an example of a border change or a nuclear detonation played again and again on a plain
background with every setting beside it, to change many things at once, and to order it all their own way in a project of
hundreds. Looked at in the app at 1,916 × 1,118: three panels under one another at the right, Parts cut off at its fourth
row, Looks running below the window, Effects 120 px high; the lists' tabs on three ragged rows; an empty band over the map.

**What.** The plan is `docs/research/looks/PLAN.md`, with four pictures of the page to come. In short: one panel, one part;
the part under the pointer lights up and a press opens it; *Alone*, the stage shows an example that loops; a look is made
once, named, worn by many, and changes them all; a Library of the user's own folders. Six steps.

**Chosen, with the reason.**
- *Parts as a strip of buttons, not folding groups*: a fold still scrolls, and what is open differs from thing to thing.
- *Who is changed is said in one row at the top* (this one, all that wear the look, the ones chosen), "this one" by
  default: nothing changes elsewhere unasked.
- *A thing keeps its own values beside the name of the look it wears*, rewritten when the look changes: the drawing, the
  exports and kept projects need nothing new, and the file format stays 16.
- *The detonation plays in seconds on screen, not of history*: its flash and fireball last seconds, a film passes years a
  second. Nothing of the history kept is touched.
- *Folders are the project's own data, not the page's*, so the planned Organiser (D656) can show the same ones.

- *An effect is shown only where it works* (the user, the same day: "most effects don't work with what I've got selected so
  what's the point"). Counted: 49 effects; a country takes 34, a layer 23, an event 10, a city, a person, an area, a line, a
  point none, and the panel listed all of them undimmed. Hiding is half the cure: shadow, glow and outline are made to work
  on everything (step 1b); the routines take any shape already and were only ever joined to countries.

**Found on the way.** A dashed border between two countries shows the map's plain dark line in its gaps (the pair is drawn
over the plain border, D183); seen in the app. Mended in step 1, for borders set or changed from then on.

**Not chosen.** The settings beside the thing on the map (a small floating box at the border pressed): it hides what is
being designed. An example for each look on its card, moving: hundreds of small animations cost the map its speed.
