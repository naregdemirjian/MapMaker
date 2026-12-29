# Star maps (area 6)

Branch `claude/star-maps` · decisions in `docs/streams/star-maps-decisions.md`, D6000 to D6999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: **the star map with borders is seen flat or in 3D** (D6000): done, joined in. Next: whatever the user asks.
- 22 December 2026: **a star map opens in 3D, and then as it was last seen; no Tilt and Turn sliders** (D6001),
  **nor Turn and Tilt boxes in its shots** (D6002).
- 22 December 2026: **the looks' overhaul is being built** (planned in D6003; the user's go the same day: all the
  proposed templates, Deep space to be adjustable in depth, no questions until the whole is done). A new main view
  "Deep space" (stars as lights, dust lit by the map's stars) and templates that are different drawings. The plan
  with its pictures: `docs/research/star-maps/looks/PLAN.md`; what each step must deliver: `BUILD.md` there, "The
  steps". One sub-session a step; two tracks side by side while they share no files (Deep space L2 to L5, the
  templates L6 to L10). Since L6 a sub-session writes its records into `looks/L<step>-notes.md` and the parent session
  alone writes this page, the decisions and `BUILD.md`, folding the notes in. Every file has one track that may edit
  it (each brief lists them); a change wanted in the other track's file is asked of the parent. Decision numbers are given out by the
  parent: D6013 L4, D6014 a shot's date in a look's own hand, D6015 L8, D6016 L5, D6017 the top bar in a narrow window, D6018 L9, D6019 L10, D6020 L3b; the next free one is D6021.

  | Step | What | State |
  |---|---|---|
  | L1 | Groundwork: a look chooses its drawings; the classic looks pinned | done (D6004): nothing seen changes; pictures before and after differ by 0 |
  | L2 | Deep space on the flat map | **done** (D6005; round 2 D6006; round 3 D6008: far in, the same clouds again at an eighth of the size, no hollow round a star; pictures `looks/L2c-*.jpg` beside the design's). The template "Deep space" draws on the flat map; classic looks differ by 0. **In 3D, shots, exports, posters and small pictures a Deep space map draws plain space with dots for now** (L4, L5). For the next builders: the pipeline is `render-engine/star-space.ts` (+ `star-space-shaders.ts`), the sums `star-look/space-math.ts`, the settings `star-look/space-fields.ts`; kept pictures: dust map (remade by `DUST_KEYS`, regions, zoom), light map (`LIGHT_KEYS`, stars), the four layers (anything else remakes only lens and mix). The dust map holds every generation of clouds; those whose weight the zoom can change while it is stretched lie apart in `dustGens` and `compose` brings them to the zoom's weights (`genShift`): **L4's 3D must do the same or zooming jumps**. A new dust setting goes into `DUST_KEYS`. The stand-in is `deepStandIn`, used whenever `opts.deepSpace` is not given; the test hook `starSpace()` reads the frame time and the generations; tests: `test/star-space.test.ts`, `e2e/star-space.e2e.ts`, `e2e/star-space-real.e2e.ts` (their marks are read in the design's points, so any window size will do); the far-in pictures are taken with `looks/trial/capture-far.e2e.ts.txt`, the design's views with `trial/far.py`, the mark against grain with `trial/grain.py` |
  | L3 | Deep space adjustable in depth; moods | **done, joined** (D6012; pictures `looks/L3-*.jpg`): a first page "Deep space" in the look's panel with six moods (small true pictures of the user's own map) and a short list of 16 sliders; all 88 settings with plain labels, sound at both ends; one region and one star set by themselves; the cloud size fitted to the map when the template is chosen; a value tried by hand answers at once (coarsely). **For the next builders** (more in `looks/L3-notes.md`): where Deep space is drawn anew (3D, exports) hand each star its own look (`SpaceStar.own = starLookOf(look, scene, star)`) and read a region's cloud with `look.cloud(id)`; "Glow from one side" is measured across the whole picture (`uSide`, `uMiddle`, `uHalf`): a poster's tile must give the whole picture's middle and half-size; small true pictures of any look: `drawSmallPicture`, `queuePicture` in `ui/star/space-picture.ts`; a region's own cloud settings are `region.strength`, `.ragged`, `.glow`, `.hides`, `.seed`, and which of them a kind shows is one line in `REGION_CLOUD` (`space-fields.ts`); while a value is tried the renderer draws coarsely (`spaceAdjusting()`). Short: Dawn is the weakest mood; a nebula at its strongest burns out to white; the star light's reach is not fitted to a large map; speed on a real card unknown |
  | L3b | Dust placed by hand: a region kind "dust cloud" (BUILD.md part 3) | **built and joined** (D6020; judged by the parent: accepted), with five small mends. Pictures `looks/L3b-*.jpg`; what later builders must know: `looks/L3b-notes.md`, "For the area's page". |
  | L4 | Deep space in 3D | **built and joined** (D6013; pictures `looks/L4-*.jpg`; judged by the parent on 24 December: very good, nothing goes back): the flat map's own dust stands in space as a thin waving layer, stars are lights at their heights, the far sky lies all round; nine settings (page Dust, group "In 3D"); quality Coarse, Medium, Fine, Off. Files: `star-look/space-3d-math.ts`, `render-engine/star-space-3d.ts`, `star-space-3d-shaders.ts`; tests `test/star-space-3d.test.ts`, `e2e/star-space-3d.e2e.ts` (14 steps, 9 minutes; `PART=views|motion|rest|settings` runs one part). **For L5** (more in `looks/L4-notes.md`): ask for `deepSpace: { moving: false }` without `bits`: such a picture is finished in one go (with `bits` it may not be: `StarMapRenderer.lastUnfinished`); in a poster drawn in tiles, which ground is fine and which generations of clouds show go by the frame's size (`seenOf`), as do the darker corners, "Glow from one side" and the film's exposure: give every tile the whole picture's, or the clouds change at the seams. Short: speed on a real card unknown; low down the veils are softer and bluer than the design's; the dust is one thin layer, so nebulae lie flat in it. Shots, exports and posters still draw plain space with dots (L5) |
  | L5 | Shots, exports, posters, small pictures; then new maps start in Deep space | **built and joined** (D6016; pictures `looks/L5-*.jpg`; judged by the parent: accepted): every picture that leaves the screen is Deep space (a shot's frame and film, each layer of an export, a still of any size, the small pictures); **new star maps start in Deep space**, kept maps unchanged. Up to 4.2 million points in one go, larger in tiles (`render-engine/star-space-out.ts`). Asked for by `deepSpace: { moving: false, out: true }` (every caller of `shotFrame` has it); `oneLook` on the renderer keeps one picture in one look. Falls back to plain space with dots, in every layer alike, where Quality is "Off", without a graphics card or float buffers, for a tile beyond the card's size, and after a card lost twice. Tests: `test/star-space-out.test.ts`, `e2e/star-space-out.e2e.ts` (9 steps, 6 minutes). Speed on a real card unknown (software drawing: a 1,920 frame 6 s, a poster 8,000 wide 94 s). |
  | L6 | Atlas | **built and joined** (D6009): the template "Atlas" (`atlas-plate`); the classic one is shown as "Atlas (classic)" (`atlas`, unchanged). Pictures `looks/L6-*.jpg`; notes for the next templates' builders: `looks/L6-notes.md` and BUILD.md part 6, "Built so far". Round 2 done: a power's name reads whole on a crowded map; a shot's date keeps clear of the frame |
  | L7 | Antique chart | **built and joined** (D6011): the template "Antique chart" (`antique-chart`); the classic Old Chart unchanged. Pictures `looks/L7-*.jpg`. **The templates' table** (`render-engine/star-templates.ts`, `star-look/frame-room.ts`): the renderer and `StarMapView.tsx` name no drawing any more, so a new template edits neither. **How the next template adds a drawing**: a ground: one entry in `GROUNDS` and the option of `space.kind` (`fields.ts`); a frame: one entry in `FRAMES` (`under`, `draw`, `furniture`), its room in `FRAME_ROOMS` (`frame-room.ts`) and the option of `frame.kind` (the screen's buttons, the furniture and a shot's date read the room from there); stars: one entry in `STARS` (a `SignSet` through `drawStarSigns` is the short way); territory: one in `TERRITORIES` (what goes inside the border, the line's ink, the key's swatch); its values: one `theme(...)` in `themes.ts` (the eighth argument sets the route kinds' own values). General switches any template may use: `regions.style: engraved`, `names.capitalUpright`. Round 2 done (D6014; `looks/L7-shot.jpg`, `L7-poster.jpg`): a shot's date is written by the look's own frame in its own hand, not on the grey plate (`dateHand` in the table: a later frame gets it with no further edit). Short: stars and names small closer in; a capital's name can lie across its power's name; in 3D the ruler has no ticks. Not tried: a film exported in this look |
  | L8 | Command table | **built and joined** (D6015, two rounds; judged by the parent: accepted): the template "Command table" (`command-table`); Command Display and Holo Table unchanged. Pictures `looks/L8-*.jpg`; **what the next templates' builders must know: `looks/L8-notes.md`, "For the area's page"**. In short: rings with bearings are a kind of grid (`grid.kind: bearings`, `star-bearings.ts`) and a line of a star's data under its name is a setting of the names (`names.data*`, `star-look/star-data.ts`): both for L10, in any look. General switches: `territory.nameTag`, `names.holderTint`, `lanes.upper`, `places.upper`, `regions.nameUpper`, `regions.style: display`, `routes.kind: display` (routes have a chooser now), `screen.hue` (a display's colours go through `displayInk`). A frame that shows the map's date leaves it out when `Furniture.dateShown` says the shot writes it. An unknown kind of region is drawn as a nebula (`DISPLAY_KINDS`). Falls short: see D6015. |
  | L9 | Route diagram | **built and joined** (D6018, two rounds; judged by the parent: accepted): templates "Route diagram" (`route-diagram`) and "Route diagram (dark)" (`route-diagram-dark`). Pictures `looks/L9-*.jpg`; **what later builders must know: `looks/L9-notes.md`, "For the area's page"**. In short: parts for any look: `routes.kind: diagram`, `stars.kind: stops`, `frame.kind: diagram`, `legend.routeList`, `names.routes`, `names.offLines`, `names.meetWeight`. In 3D the diagram lies on the map's plane (`diagram.depth`), the stars on stalks above their stops. The network's plan is kept from frame to frame. `dust` gets its drawing and key sample for this template in the classic's `RegionPainter` and the key's region rows (`star-routes.ts`). **`trial/before-after.e2e.ts.txt` photographs every shipped look by itself now** (flat and 3D, from `THEMES`). Falls short: see D6018. |
  | L10 | Survey chart | **built and joined** (D6019; judged by the parent: accepted): templates "Survey chart" (`survey-chart`) and "Survey chart (dark)" (`survey-chart-dark`). Pictures `looks/L10-*.jpg`; **what later builders must know: `looks/L10-notes.md`, "For the area's page"**. In short: parts for any look: `stars.kind: survey`, `frame.kind: survey`, `names.thin`, `names.offStars`, `names.brightBold`, `names.data: bright`, `names.dataForm`, `territory.shown`, `bearings.form`, `places.clearNames` (labels of rings, routes, ranges and regions keep clear of the stars' names; on in the Command table too). The templates' table gained `StarDrawing.solid`, `FurnitureStyle.blocks`, `Furniture.shown`. `dust` gets its drawing in the classic's `RegionPainter` and the key's region rows (`star-routes.ts`), and a `regions.dust` in grey for the two themes. Falls short: see D6019. |
- 29 December 2026, **from the galaxy area** (D3054): `src/ui/components/Stars.tsx`, a system's panel: on a **galaxy** map alone a choice "As" (held, occupied, disputed, sphere of influence) beside "Give to…", and what a system is beside held in its history. On a star map the panel is as it was. Nothing else of this area is touched: the border engine is asked as it is.
- Open, small: how smoothly 3D turns on the user's own computer, and how long a film and a large still of a Deep space map take there (not measured; to be asked; if badly: Looks › Background › "Quality").
- Looked at and left (found by L5; older, in every look): a still drawn in strips is not quite the picture drawn whole in the map's own lines. The parent drew the plan's map both ways in the classic look, 1,916 by 1,604, strips of 500 rows: flat, 2 points differ by more than 24 of 255; in 3D one point in 3,000, thin traces along the border lines, spread over the picture, none at the strips' edges. Enlarged four times the two cannot be told apart.
- Open, small (found by L3b and the parent, not mended; none is planned): a cloud round a bright star burns near white at its heart, close in; a long thin cloud's edge is rather crisp at its first softness; with the look's dust on, a drawn cloud is found only by its name; in 3D a cloud's name lies on the floor under the star names, and the labels' order (`places.clearNames`) is not applied in 3D or on a turned map; on the real stars the Survey chart writes "Lantern Nebula" under Altair's name (the names are placed after the regions); the Survey chart in 3D on the real stars is crowded; in a film a map label shows through Deep space's date plate when it passes under it.
- Found by the parent, older, not mended (to be told to the user): a new shot takes the screen's view, so in its 16:9 frame the top and bottom of a round map are cut, though the shot's panel says "the whole map" (`defaultShot`, `StarShots.tsx`).
- 24 December 2026: the parent session back after the pause; L4 and L7's second round judged by their pictures: nothing goes back. Next: L5 and L8, side by side.
- 24 December 2026: **L5 built and joined** (D6016), judged by its pictures: accepted. **The Command table (L8, D6015) built and joined**, judged: the template promised; its second round (the ground as the sketch, names tinted by their holder, one date in a shot, no "0.0 ly", one colour for the whole display) judged the same day: accepted. Next: L9 (D6018), then L10 (D6019), then L3b alone (D6020).
- 24 December 2026: **the Route diagram (L9, D6018) built and joined**; flat accepted at once; its second round (in 3D the lines on the map's plane, the network's plan kept, the comparison script listing every look) accepted. **The parent's own look in the app** (1,916 by 1,118; the plan's map and the real stars): the gallery's cards, each of Deep space, Atlas, Antique chart, Command table (and the diagram's first round) chosen by its card, flat and in 3D; Deep space after a walk through all of them is the first picture point for point; a mood by one click; a shot with a look of its own in every look (the map in the Atlas and the shot in Deep space is the picture of the map in Deep space, point for point); stills by the app's own button in Deep space, Command table and Antique chart: no error, nothing amiss but what is listed below. Next: L10 (D6019), then L3b alone (D6020).
- 24 December 2026: **the Survey chart (L10, D6019) built and joined**, judged by its pictures: accepted without a second round. With it the labels of rings, routes, ranges and regions keep clear of the stars' names in the Command table and the chart (`places.clearNames`). **All five templates beside Deep space are built**: 8 gallery entries (Deep space, Atlas, Antique chart, Command table, Route diagram and its dark variety, Survey chart and its dark variety) and the 10 classic looks. Meanwhile the parent's own look in the app went on (every finished look far out, 4 and 16 times closer; the Route diagram's 3D on the plane; a one-second film of a Deep space map by the app's own Export button: 24 frames, each following the last smoothly, no flicker, 9 s a frame in software drawing): nothing amiss. Next: L3b alone (D6020), then the final check.
- 24 December 2026: **dust placed by hand (L3b, D6020) built and joined**, judged by its pictures: accepted. **The looks' overhaul is built whole**: Deep space on the flat map and in 3D, adjustable in depth with moods and dust placed by hand; five templates beside it (8 gallery entries) and the 10 classic looks; shots, exports, posters and small pictures in every look. **The parent's final check** (short, at the user's wish of 24 December to finish within the usage left): on the joined head ea54dd9b, in the test browser at 1,916 by 1,118: type check and build clean, `npm test` 2,589 of 2,589, `e2e/star-antique` 8 of 8 (the one result the builder had not read); in the app a dust cloud drawn by hand with the Region tool (the kind in the list, its panel, the dust in Deep space flat and in 3D), "Only my own clouds" by its button and back, a still of it by the app's own button, the hint now saying "Looks", then the same map through every template flat and in 3D (the cloud in each one's hand with its key row, the zoom buttons clear of the panels): no error, nothing amiss. Looked at the same way before L3b: the Survey chart (gallery, both maps, far out and far in), three posters by the app's own button (Deep space 3,840 by 2,160 in 55 s without a seam, the Atlas at A3 upright, the Survey chart), the Project page's small pictures in three looks, a one-second film. Not re-run by the parent (the builders' word): the other browser tests, the before-and-after comparisons, the speeds; speed on a real graphics card is not known. No session is running; no further step is planned. To be told to the user: a new shot takes the screen's view, so in its 16:9 frame the top and bottom of a round map are cut (older; `defaultShot`).
- Mended (D6017; found by the control room, D12004): in a narrow window the star map screen's top bar gives way step by step (`useRoom`;
  the rules in `star.css`, `.topbar.star-top[data-less]`); nothing lies over anything from 1,000 wide up, in the Stars and the Territory tab.
- 24 December 2026 (the control room, on the user's word): **effort by the work** (`docs/STREAMS.md`, "Effort"). For what is
  left: L3b, L5, L8, L9 and L10 `high` each; a template still short of its sketch after a second try goes, that part alone,
  to a fresh session at `xhigh`.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Star maps."
- 22 December 2026: "Star systems need to act as 3d. It should either be a 3d view where I can wonder and rotate and move
  around it like proper 3d. Or the 2d map like style. The default map for stars around the sun does this right, but not
  generated star maps." (D6000)
- 22 December 2026: "the default should be 3d, but it remains as how they chose it last"; "and remove the whole tilt and
  turn thing, the camera should be hand controlled". (D6001)
- 22 December 2026: "I also want a big overhaul on the actual appearance of star maps. But first just plan it out. And
  I'm talking about the looks itself. Very important is the 2d maps. The default templates. They need to be greatly
  enhanced. Sure have a default realistic view, but also views that are extremely good looking and stuff like that. All
  for aesthetics. ANd then we can adjust those aesthetics. I'm talking like we see dust and there's great realistic
  lighting in some of these viewing settings. And these default templates for other stuff as well not just being basic
  tweaks of adjustments and stuff like that, I mean complete new potentials and almost completely different looks for
  the set purpose. Ok but the big priority here is the aesthetic realistic view - which is a new main view of star
  maps. So plan and design how this will work out" (D6003)
- 22 December 2026, on the plan: "Yes do the templates you did. And ok the deep space looks good in the pictures but
  also, maybe after you first build it, I want to be able to fully customise it in depth. Do not ask anymore questions
  or stop until you're done the entire thing or if you really need to. Just do what you recommend."

## What is yours

`src/ui/star/`; `src/star-borders/`; `src/star-look/`; `src/render-engine/star-*.ts`, `stars.ts`;
`src/world-model/star-*.ts`, `stars.ts`, `routes.ts`; `src/space/catalogue.ts`, `invented.ts`, `territory.ts`,
`realms.ts`; `src/ui/components/Stars.tsx`; `data/stars/`; `test/star-*`, `stars`, `invented`; `e2e/star-map.e2e.ts`;
`docs/star-maps-plan/`; `docs/research/star-maps/`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **Galaxy maps** and **the solar system** share the space view with you (the 3D star maps, D110):
  `SpaceView.tsx`, `space-renderer.ts`, `space-view.ts`, `scene.ts` are shared among the three.
- Both kinds of star map are kept (19 December): the flat ones with borders and the 3D ones.
- **A wish of Globe view (26 December, from the last look over the globe)**: a solar system of the user's own can be linked to a star of a 3D star map, and the globe
  then zooms out to it; a star of a star map *with borders* (flat, in light-years) cannot be linked so, and has no place in space for the globe to zoom out to
  (`src/ui/globe-outward.ts`). If your maps ever get such a link, the globe can follow it.

## Read first

`docs/STAR_MAPS_PLAN.md`; D452 to D482; D110 to D118.

## The area's checks

The tests above; `e2e/star-map.e2e.ts`.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- **3D (D6000)**: `View.deep` is there only when the camera has an `eye`. In it `applyFloor` does nothing: a thing that lies on
  the map belongs on a sheet (`SHEETS` in `star-map-renderer.ts`), one that stands in space is placed with `standPoint` or
  `deepPoint` and sized by `nearerBy`. A new thing drawn on the map must be checked in both views.
- A sheet is reused when only the view changes. While the view moves (`moving`) a sheet a little too coarse will do, and
  `StarMapView` draws a calm frame after it.
- `src/ui/star/depth-view.ts`: into 3D, back to flat, the glide between, and how each map was last seen
  (3D when nothing was chosen yet, D6001). A test that reads places off the screen chooses the flat map first.
- `e2e/star-map.e2e.ts` takes some 4 minutes; `MAPMAKER_E2E_KEEP_GOING=1` runs past a failure.
- **The looks' overhaul (D6003)**: pictures and the trial in `docs/research/star-maps/looks/` (the area's research
  folder). A map in the default look stores no theme: never change what `DEFAULT_THEME` means for reading.
  `setLook` throws on a setting it does not know or a value it cannot take, and the store does not pass that on to
  the caller: a test that sets a look must read the look back.
- **A look's drawings (D6004)**: `Look.kind('space' | 'stars' | 'territory' | 'routes' | 'frame')` is asked where each
  drawing starts (`drawSpace`, `drawStars`, `drawFills` and `drawLines`, `drawRoutes`, `drawFrame`). A new drawing: one
  more option of the part's `.kind` setting in `fields.ts`, one more `case`. The classic drawing stays the `default`.
- **The ten classic looks are pinned** (`test/star-look-classic.json`): add settings to them freely, never change a
  pinned value. To prove a step leaves them as they were: `looks/trial/before-after.e2e.ts.txt` (it fixes the ids:
  a region's clouds are arranged by its id, so two runs with chance ids never agree).
