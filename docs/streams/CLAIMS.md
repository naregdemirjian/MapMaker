# Numbers only one may hold

Some numbers in the software can be taken by one change only. Two areas that each take "the next one" on their
own branches both pass their checks and break a kept project when they join (it happened once: D482). So a number
is claimed here, on the joined copy, **before** it is used:

1. Take in the joined copy (`docs/STREAMS.md`, step 2).
2. Add a line to the table below with the next free number.
3. Commit with `[skip ci]` and join at once (step 4). If the push is refused, take in again and look whether the
   number is still free.
4. Only then use the number in the code.

What is claimed here: the project file's format (`SCHEMA_VERSION` in `src/world-model/schema.ts`; each number has
its own step in `src/server/db.ts`); the versions of a planet's kept stages (`CLAUDE.md`, "In the app now": the
tectonics stage, the features, the relief, the palette, the ground); any other number a kept file is read by.

| What | Number | Area | For what | Date |
|---|---|---|---|---|
| The project file's format | 16 | (before the streams) | the star maps' routes, places and regions (D482) | 14 December 2026 |
| The project file's format | 17 | General interface (the main line) | chapters: groups of events with years, a summary, a status, chapters inside chapters, themes, an event's home chapter (the workflow, D656, D673) | 22 December 2026 |
| The project file's format | 18 | Looks (area 7) | groups for everything: a sea, a road, a base in a group (`feature.group_id`), a group in another and a note on it (`entity_group.parent_id`, `entity_group.notes`) (step 5 of the Looks plan) | 22 December 2026 |
| The land built from the real Earth, kept with a planet's or a map's relief (`REAL_LAND_VERSION` in `src/ui/real-land.ts`) | 6 | Map Studio (area 4) | the water finished: trenches at sea few and by the size of their cause, a trench along a coast with its range, ridges that read as a line, no patch where pieces of floor meet; the choice of plain ground counts the planet's climate (lake country only where it is cold); rivers, lakes and mouths on the built land (D4071 on); land built by versions 1 to 5 and kept stays as it was made | 1 January 2027 |
| The land built from the real Earth, kept with a planet's or a map's relief (`REAL_LAND_VERSION` in `src/ui/real-land.ts`) | 5 | Map Studio (area 4) | high land back with real edges (whole real highlands laid as the islands are, each with its own rim), then the open sea (the sea floor far from land from real sea floor along the planet's plate lines) (D4068 on); land built by versions 1 to 4 and kept stays as it was made | 1 January 2027 |
| The land built from the real Earth, kept with a planet's or a map's relief (`REAL_LAND_VERSION` in `src/ui/real-land.ts`) | 4 | Map Studio (area 4) | the mountains' last faults (a great range's high land with a real edge all round, a sliding scale for "great", a weak coast's modest range), then coasts, islands and joins: the outline read finer along coasts, middling islands whole (D4060 on); land built by versions 1 to 3 and kept stays as it was made | 1 January 2027 |
| The land built from the real Earth, kept with a planet's or a map's relief (`REAL_LAND_VERSION` in `src/ui/real-land.ts`) | 3 | Map Studio (area 4) | mountains by the size of their cause: every plate line's strength from the planet's history, a real range chosen by how alike the causes are, the range's whole breadth from one real place, known places turned round (D4053 on); land built by versions 1 and 2 and kept stays as it was made | 1 January 2027 |
| The land built from the real Earth, kept with a planet's or a map's relief (`REAL_LAND_VERSION` in `src/ui/real-land.ts`) | 2 | Map Studio (area 4) | mountains as ranges laid along a planet's plate lines, then coasts, islands and joins (D4045 on); land built by version 1 and kept stays as it was made | 31 December 2026 |
| The land built from the real Earth, kept with a planet's or a map's relief (`REAL_LAND_VERSION` in `src/ui/real-land.ts`) | 1 | Map Studio (area 4) | how pieces are chosen and laid; a change to either (also to the lists of shapes left out) needs the next number, so that what is kept stays as it was made (D4040) | 31 December 2026 |
