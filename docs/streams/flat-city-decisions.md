# Flat maps and city maps: decisions (D8000 to D8999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D8000. The rules: `docs/STREAMS.md`.

### D8000. Flat landscape maps: the overhaul planned, with pictures (22 December 2026; nothing built)

**Why.** The user (22 December): flat maps, city and landscape, are "extremely bad" and inconvenient: a lake only with
a straight tool, everything manual, and "whenever I change some parts of the land, the quality of the actual map drops
down severely". Wanted: a plan for a big improvement, landscapes first: how good the maps look, their views
("especially a terrain view"), the in between (decent terrain yet very minimal), colours and mild textures, and how
land is adjusted. The words in full: the area's page.

**What.** A plan and six sheets in `docs/research/flat-maps/landscape-quality/` (`PLAN.md`, `sheets/`, `CAUSES.md`,
`RESEARCH.md`, `kit/`). Nothing in `src/` changed.

**Seen in the app** (a Region of 500 × 350 km at 1,916 × 1,118; `kit/tour2.mjs` to `tour5.mjs`; pictures in `app/`):
- No terrain view: the View button gives a flat map "Plain map" alone; the five themes change colours only.
- **The quality drop, reproduced**: one raised peak far away turns a whole island flat green. The land's colours are
  stretched from the map's lowest to its highest height; the Auto height lines (25 m → 100 m) and the spot heights
  follow the same range. A stroke also replaces the land's fine shape with its own smooth tube.
- Relief hardly shows before any change: shading is true to scale (no exaggeration at 500 m cells); one pixel a cell,
  enlarged soft.
- Lakes, woods, areas: clicked corners, straight sides; no free hand anywhere. Rivers: straight pieces, under a
  pixel wide at this scale, run on into the sea.
- The brush starts 150 m wide, 10 m strong on any map (nothing shows on a region); a stroke leaves a chain of rings
  (the largest of round dabs).
- Rivers and lakes do not follow a change of the ground. A river found downhill can run along the map's edge.

**Planned** (`PLAN.md`): three views of one flat map (Flat, Light terrain, Terrain); colours, lines and spot heights
tied to real heights; relief drawn for the zoom, light from the upper left, warm and cool; water lighter at the
shore, rivers that widen and end at the shore; free-hand and curved drawing; a land and sea brush with a roughness;
a ridge line that builds a range; brushes without rings at sizes that fit the map; finer ground where worked; mild
textures; a mark where water and ground disagree. Twelve steps, about 11 sessions; the first three (2½) end the
quality drop and give the terrain view. All in the area's own files but the view list (shared).

**The aim, sketched** (`kit/land.py`, `looks.py`; two tries each, as budgeted): a test land built from six strokes,
drawn in the three looks, beside the app today with the same land and beside real maps (US National Park Service,
Natural Earth: public domain; `refs/SOURCES.md`). Sketches, not the app.

**For the user to decide** (recommended: yes to each): the three views and their names; a ridge line may build ridges
and valleys not drawn one by one (near D387; a detail setting, 0 = plain); mild textures on flat maps (D194 was
written for planets); kept flat maps take the new drawing at once (the land itself unchanged); a little coast
roughness by default.

**Checked.** The faults and their causes, in the app and in the code. **Guesses.** The costs; that the new relief
draws fast enough while brushing (to measure before step 2); that finer ground fits memory and kept projects
(before step 9); the colours of the sketches.
