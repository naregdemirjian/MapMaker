# Views, links between maps, the projects popup: the plan (D395)

The user's wish of 11 December 2026. In the user's words: the globe "is simply a view"; "you're meant to just see the
map you made in a global view. It only becomes connected to something like other planets, or a solar system, or a
galaxy (or even a flat map connected to a planet map) when the user manually connects it. Almost like a link, and
then they decide on how it is linked up." And: "The projects menu at the start shouldn't be full screen, it should be
like DaVinci Resolve."

Three ideas, each said in one line:

| Idea | What it is |
|---|---|
| **A map** | the thing the user makes. Nothing else is one: not the globe, not a studio. |
| **A view** | a way to look at one map. It changes nothing of the map. |
| **A link** | the only thing that joins two maps, made by the user alone, who says what the one is on the other. |

Picture: `docs/research/views-links/plan.png` (a drawing of the plan, made before building).

## 1. The View button

- **Where**: the right end of the studios bar, always the same place, in every studio. It names the view shown
  ("View: Globe"). One click opens its few choices; one more chooses.
- **What it offers** depends on the kind of map, and is never more than the ways that map can be seen:

| Map | Views |
|---|---|
| A planet (the Earth, the Earth through time, an invented planet) | **Map** (plain: land, sea, what was drawn) · **Terrain** (the same with heights and depths) · **Globe** (the same on a globe in space) |
| A flat map | **Map** |
| A solar system | **Orbits** · **Side by side** · **Globe** (one of its planets as a globe) |
| A star map | **3D** · **Chart** |
| A galaxy | **3D** · **Picture** (once one is rendered) |

- **It changes nothing of the map**: a choice is kept on this computer, map by map; it is not in the undo history
  and not in the project file. (The space maps' Orbits / Side by side and 3D / Chart are kept with the map today, and
  shots follow them: the button calls the same switch, which stays where it is too.)
- **Terrain**: today a map keeps "terrain shown" in itself. That stays as the first choice of a map never viewed here
  and as what presentation and exports show. A map without a terrain look of its own is drawn with the first look.
- **In Presentation** the button offers Map and Terrain and sets what the shots show (kept with the map, as "What is
  shown" does now): there, what is seen is what is exported.
- **The globe is not kept between visits**: a session opens on the flat view (the globe's pictures load when asked).
- The same choices head the View menu of the menu bar.

## 2. The globe as a view

- The Globe studio goes. **View › Globe puts the globe where the map was**, in the Map panel of whatever studio is
  open; the lists and panels round it stay.
- It shows **the map open**: an Earth map on the Earth, an invented planet on its own globe. No picker of worlds
  there. First look: the map as drawn (the photograph and the other looks one click away, in the view).
- Its own options come with it and go with it: over the globe, the look, the places to go, the clock; two buttons
  open its panels (Look; Pictures and films), which dock or float like any other.
- Drawing is for the flat views: taking a drawing tool in hand returns to the flat view last used.
- **Nothing beyond the planet unless linked**: scrolling out stops past the Moon. The solar system, the stars and the
  galaxy are reached only along links (part 3).
- The other planets as globes (Mercury to Neptune) are a view of a solar-system map: View › Globe there.

## 3. Links between maps

One sentence, the same everywhere: **"This map is ⟨a thing⟩ on ⟨another map⟩."**

| This map | is … | on |
|---|---|---|
| a flat map | a country, a city, an area | a planet map (or a wider flat map) |
| a planet map | a planet or moon | a solar-system map |
| a solar-system map | a star | a star map |
| a star map | a star system | a galaxy map |

- **Made from either side.**
  - From the closer map (Properties with nothing chosen, "This map is…"): choose the other map, then what this is
    there (country, city, area), then which one from that map's lists, or a new one by name.
  - From the thing (a city, country or area chosen on the planet map; a planet or star chosen on a space map):
    Properties and the right-click menu offer **Create a map…** (a new map named after it, linked, opened) and
    **Link a map…** (one that exists).
- **The thing is in the lists at once.** Countries and cities belong to the whole project already: a new one made
  while linking stands in the Countries or Places list. Where it is not on the map yet, **Place it on the map** opens
  that map with the right tool in hand (a city: click; a country: paint; an area: draw).
- **Used from both ends.** The thing shows "Its map: … Open"; the closer map shows a crumb beside its name
  ("Paris · a city on Earth 1200") that opens the wider map at the thing. The Maps list shows linked maps under the
  map they are on, so the project's whole shape is read at a glance.
- **Unlink** takes the link away and nothing else: both maps and the thing stay.
- **Kept**: on the closer map (`parent_space_id`, never used until now, and what it is in its settings). One link
  upward for a map; a thing may have several maps (a city in two ages).
- **The globe follows links**: a planet map linked into a solar system can be left outward to it; that system linked
  to a star map, on to the stars; that to a galaxy, on to the galaxy.

A solar system of the user's own starts blank and holds only what is added (D408): a planet map is linked there as
one of its planets, or as a new one made with the link; the real solar system's bodies are the real ones.

**Freed on 11 December (D407), at the user's wish**: the ladder above is only the usual way. Any map can be linked
to any other as "a place of its own" (a planet straight into a galaxy, a station's map into a solar system), and a
map has its own menu (right click in the Maps list): rename, copy, link, delete.

## 4. The projects popup

- **At the start**: a window in the middle with the projects (new, open, examples, recently deleted), not the whole
  screen. In the desktop app the app's window itself starts at that size and becomes the full window when a project
  opens.
- **File › Projects…** with a project open: the same window over the work; closing it returns to the work (today the
  project is closed first).

## Order of building

1. The View button; the globe as a view (D396).
2. The projects popup (D397).
3. Links between flat maps and planet maps, both ways (D398).
4. Links to and among space maps; the globe leaving its planet along them (D399).

All four are built (11 December 2026). What was found on the way: the globe follows links only to the real sky (the
stars around the Sun, the Milky Way), since that is what it draws far out; an invented planet's globe has no way out.

Each step: tests, a decision entry, pictures from the app.
