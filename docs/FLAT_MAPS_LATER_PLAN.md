# Flat maps, the "later" list: the plan (19 December 2026)

**Built (19 to 20 December, D631 to D647).** Not wanted (the user, 20 December): 3b (a drawn PDF), 4b (the shot flying down into a map) and 10b (ProRes movies).

Steps in order of gain to the user. Every step: tests, a decision entry, the docs, a look in the test browser at
1,916 × 1,118, maps already made unchanged, commit and push.

## Already there (checked in the code; not built again)

- **Looks**: Topographic is complete (contours with height labels, colours by height, shading). Old map, Blueprint,
  Film and Plain exist but are **colours only**; looks of one's own (D413).
- **GIS**: GeoJSON in metres (D381), GeoPackage passing GDAL's checker (D427), OSM and 3D files (D425). Missing: real
  coordinates.
- **Lifespans**: Built and Gone on everything, ground and sea by year (D393, D422–D426). **Done.**
- **Roads over hills**: Connect (D398) finds the cheapest way round steep ground. Missing only: it is hidden under
  "more makers", not on the Roads step.
- **Sheet**: frame, title, legend, scale bar, north arrow, **grid letters and numbers**; posters as PNG, tiles or a
  picture PDF. Missing: street index, locator, bleed and crop marks, a drawn PDF.
- **Packs**: kinds, stamps, layouts, fill templates, looks, name lists. Missing: pictures, patterns, starts, a shared
  library folder.
- **Maps inside maps**: links (D441), the Maps tree, a sign on the place (D618). Missing: where it sits, its frame on
  the wider map, a locator, a shot that flies down.
- **Disasters**: planets only (the tool is offered on spheres only).
- **Starts**: Blank, Region, City (all empty); a picture dropped to trace.
- **Send to…**: PSD (`ag-psd`, already a dependency), SVG, After Effects, a where-file (D384). Videos MP4/WebM, no
  see-through. No Tiled, no web page with pins.
- **Bringing in**: GeoJSON only as planet borders. Nothing as map things. **Round trip**: the server can open a file
  in its own app; no file watching.

## The steps

**1a. Looks: the drawn parts.** Old map gets water lining and a compass rose; Blueprint a grid and measured lines;
Film a glow on bright roads. Ticks in the look, on for maps newly set to it, off for maps already in it. 1 session;
low risk. Checked: one town in each look, before and after; a kept map unchanged pixel for pixel. **Sonnet medium.**

**1b. Hachures for Old map.** Hills drawn as strokes down the slope, thicker where steep. 1 session. Risk: they may
look mechanical: two tries, then stop and record. Checked: unit test on a cone and a ridge; pictures of three
grounds; dragging at 30 frames a second or more. **Opus high.**

**2. Bring in GeoJSON, DXF, SVG, PSD as map things.** Drop a file on a flat map; a window shows what each layer
becomes ("Roads" → roads, the user's kinds by name, the rest → a new layer), changeable; one undo. Our own exports
come back in place by their metres or where-file; other files are fitted to the view, size editable. PSD layers
become pictures under Your pictures. 2 sessions. Risks: no new library: PSD read with `ag-psd`; DXF by our own small
reader (text DXF only; binary refused plainly); SVG paths by our own parser so Node tests can run. Checked: each
format written and read back; our Send to… files land within a metre; a free CAD sample. **Opus high.**

**3a. The full sheet.** A street and place index with grid references (on the sheet and as a CSV); print PDF with
bleed and crop marks. 1 session; the PDF writer exists. Checked: grid references tested; the PDF read back; a
picture. **Sonnet medium.**

**3b. A drawn (vector) PDF.** 1–2 sessions. Risk: fonts (Inter may be embedded; Georgia may not). **Opus high.**

**4a. Maps inside maps.** A linked map gets a place and a turn on the wider map (drag its frame; starts at the
linked city); its frame and name show there; the sheet gets a locator; under a planet map, GIS exports get real
coordinates. 2 sessions. Risk: the link's data grows (old links stay valid); two painters draw the frame. Checked:
place and turn tested both ways; GeoPackage read by GDAL at the real place; pictures. **Opus high.**

**4b. A shot from the wider map down into the flat map.** 2 sessions, a guess. Risk: shots stay on one map today.
Checked: the shot's ends against each map's own view. **Opus high.**

**5. The round trip.** Edit in… opens a picture in the user's app and the map updates on save; "Send to Photoshop,
keep linked": new layers painted there come back in place; Keep in sync rewrites a sent file when the map changes
(only if nobody saved it since); Send again; a Linked files list. 2 sessions. Risks: the server must watch files and
the page ask it every two seconds (no push channel); Photoshop and Illustrator do not reload a changed file (After
Effects does): said in the window. Works in the browser and the desktop app (the server is always local). Checked:
a PSD with an added layer read back in place; a file changed by a script in the test browser. Not Photoshop itself.
**Opus high.**

**6. Disasters on flat maps.** Sized in metres: a fire through blocks and woods, a flood rising to a height over the
map's own ground, a bombardment; on request, "mark what burnt as gone from that day" (one undo). 2 sessions. Risks:
disasters are sized in km; the flat map's hidden sphere is small; the flood must read the flat ground. Checked: a
flood to 12 m covers what lies below 12 m; pictures at three times. **Opus high.**

**7a. A web page with pins.** One folder, the map zoomable in any browser, photo pins with their note, offline. 1
session; the posters' page exists. Checked: opened again in the test browser, a pin clicked. **Sonnet medium.**

**7b. Game export.** A Tiled map (objects by kind with names, heights, years), the map as a picture layer, a 16-bit
height picture, a mask per kind of land (Godot and Unity read Tiled; Unreal the heights). 1–2 sessions. Risks: a
16-bit PNG writer is new; Unreal's sizes (1,009, 2,017…) offered. Checked: files read back, heights compared.
**Opus high.**

**8. Starts, and Connect on the Roads step.** Gallery starts of plain land: Landscape, Island, Coast, Valley, Open
ground with woods and a river crossing; recipes with a seed, all editable. A tick "find the way round hills" on the
road pen. 1 session; low risk. Checked: each start with two seeds; a road round a hill. **Sonnet medium.**

**9. Packs, more.** Pictures and patterns in packs; "Save this map as a start" (in the gallery, in packs); a library
folder every project sees. 1 session. Risk: pack version 2, old packs still read; data only; fonts left out
(licences). Checked: a pack with a picture and a start into a second project; an old pack read. **Opus high.**

**10a. Premiere and Resolve, quick.** Passes as picture sequences with see-through, named as both apps read them,
with a short note. A fifth of a session. **Sonnet medium.**

**10b. ProRes 4444 movies with see-through.** 2 sessions. Risk: no encoder anywhere in the app; our own writer.
Checked: ffmpeg here (for checking only, not shipped) decodes it, frames and see-through equal; not in Premiere or
Resolve (none here). **Opus high.**

## Side by side (git worktrees)

| Lane | Steps in order | Owns |
|---|---|---|
| A, drawing | 1a → 3a → 1b → 4a → 3b | the flat painter, looks and sheet panels, poster PDF |
| B, files in | 2 → 5 → 9 | import, the server, Library panel |
| C, files out | 7a → 7b → 10a → 10b | Send to…, new writers, shot export |
| D, the rest | 8 → 6 → 4b | gallery, road pen; disasters; presentation |

Where lanes meet: **5 after 7b is merged** (both change Send to…); **3a not while 8 runs** (the build panel);
**4a not while 6 runs** (the planet painter). Decision entries and docs: written as notes in a worktree, numbered
and folded at merge by one hand.

## Doubtful worth (kept, last in their lanes)

- 3b: a 300 dpi picture PDF prints as well; the SVG is already a drawing.
- 10b: picture sequences already work in both apps (10a).
- 4b: costly; a cut between two shots does much of it.

## For the user

1. **Town starts** (Coast town, Market town, City) clash with the user's own rule (D387: no whole town from one
   button). Recommended: plain-land starts (step 8), and towns as the user's own starts saved from their maps
   (step 9).
