# Galaxy Studio plan: the review log (16 December 2026)

Five critics read the combined design (`design-combined.md`) and made 87 findings. Each is judged below:
**accepted**, **partly** or **not accepted**, with the reason. Where the evidence mattered it was checked again in this
session:

- the code: `App.tsx` keys, `export-driver.ts` passes, the 8-bit writers, `space-view.ts` framing, arm names in
  `galaxy.ts`, the meter, the grain, the march step, `MAX_ARMS`;
- the critics' scripts, run again: `review/realms.mjs`, `review/chorus.py` and `review/appearance-lens/exp9.py` all
  reproduce their figures;
- the pictures: `centre-quick-vs-3d.png` and `noise-passes-bands.png`;
- the mock-ups' own text: the current four were made at 04:54, and one critic partly read an older file.

**Totals**: 79 accepted, 8 partly, 0 not accepted. Merged findings are named in each row.

Where two critics disagreed, the settlement is given in the row:

- **Escape**: walk-29 wins over rules-52; Escape never closes the studio.
- **Who owns the card during a job**: walk-22 and E12 are settled together. The quick picture keeps following the
  dials when it slows the job by under 10 %; the 3D waits.
- **Making a galaxy at once**: engine-39 and rules-62 agree. "Make one now" keeps making today's kind of galaxy.
- **The rate of checks**: look-73 and rules-66 are settled together. Sweeps and regressions run only at steps that
  change the look or add options.
- **Kept galaxies' looks (J1)**: rules-51 against the design. Both options are now put fairly. The recommendation
  changes to "the look follows the app", for the reasons in the row.

---

## Critic 1: the request (does the plan give what the user asked?)

**Verdict.** The plan covers the request's frame well. It is a full studio like the Planet Studio, with few decisions a
screen, links shown on the sliders, exports of any size and steps the user can follow. Once their steps exist, about
two thirds of 30 kinds tested are within six moves.

But "limitless" is not yet backed:

- Faint galaxies, jellyfish galaxies, quasar hosts, Magellanic satellites, torn mergers and square spirals have no good
  path.
- Only 4 of 77 rows go past nature, though the design says every dial does.
- The encounter causes were lost in the merge.
- The variety guard has no measure, and Surprise me repeats its starting points.
- Some options have two owners: the ring's Kind, the bright core and colour.

| Id | Severity | Problem | Decision | Reason |
|---|---|---|---|---|
| request-1 | major | Nothing sets how faint a galaxy is. Exposure is metered per design, so every galaxy is equally bright against the sky, and a dwarf is a shrunken Milky Way. Fornax, DF2 and Malin 1 cannot be made. | Accepted | Checked: the meter brings every galaxy's half-light level to one key (key 3.2), and the star cells scale with the galaxy's radius. Two designs had the faint kinds; the merge dropped them. Adopted: "How faint" applied after metering; a faint outer disc to 10 R [20]; star cells and points sized by light per area in light-years; three Faint starts. |
| request-2 | major | Only 4 of 77 rows run past nature, although the plan promises every dial does and dropped the Beyond-nature switch for that reason. | Accepted | The count was checked. Every continuous setting gets nature's band and a longer track: at least the band's width again beyond each end, or up to the engine's safe limit, or a stated reason. A `past` field and a unit test hold it, and past-nature corners join the random designs. |
| request-3 | major | The look-alike guard names no measure, starts at step 7 against all 19 kinds, and Surprise me repeats starts: about 10 distinct in 16. | Accepted | Re-ran `chorus.py`: 10.5 distinct of 16, one start about 3 times; at step 7, 5.7 distinct. The measure is named (outline, structure and colour scores on thumbnails framed alike, scaled by the real kinds' spread), with pass marks for the families built so far. Surprise me now draws Kind and each big dial from their real spreads, not a start plus a little scatter. |
| request-4 | major | Encounters drive arms, star birth and warps from the bottom of a "one-way" chain. The causes (head-on, polar capture, swallowed, a cluster's gas) were lost, and a jellyfish galaxy has no path. | Partly | The chain fault and the lost causes are real. Adopted: company (what happened, neighbours, a cluster's gas) heads the chain; the neighbour card's first dial "What happened" with five choices; leftovers as greyed suggested cards; a "Swept by a cluster's gas · Beta ?" card; the Stripped start. Not adopted: putting encounters on the first screen. Both judges kept them as cards marked Beta ?, because they draw only from step 15. The top of the chain is not the top of the screen. |
| request-5 | major | The Ring card's Kind mixes a place, a tilt, a cause and a content, so radius and tilt each have two owners. | Accepted | B6 says one control owns each visible thing. The first dials are now Where, Tilt and Brightness. Under More: the ring's own star birth and dust, width, clumps, oval, off centre and spokes. A head-on neighbour works out a collision ring, and off centre and spokes stay on the ring, so a collision ring needs no neighbour. |
| request-6 | major | There is no path to a galaxy with two Magellanic Clouds. Little galaxies are points, and "Like the Milky Way" is not Reid's Milky Way. | Partly | Adopted at step 15: a "Like the Magellanic Clouds" choice on the Little galaxies card, and little galaxies larger than about 40 px in view drawn as small galaxies. Changed: only "Make a galaxy like this one…" on the Milky Way map uses the frozen Reid shape (step 9). The default start stays a generic barred spiral: everyone edits it, and Reid's model has painted far-side arms that carry no systems. |
| request-7 | major | "A quasar in the middle" has two owners, no brightness scale and no one-sided jet. Exposure metered on all the light would black out the host. | Accepted | Checked: METER keys on half the light. One owner, "Bright point" in Shape, on a track from none through star cluster and active core to quasar (×1,000 the galaxy); the jets card reads it. The meter leaves out point sources. "One side ↔ both" is added for the jets. One quasar design is tried at step 14 before the look is promised. |
| request-8 | major | Mergers would come out as two clean overlapping discs: nothing tears a disc. | Accepted | A guess, made testable. "Torn apart" is worked out from What happened and Stage. It is a tidal displacement of each galaxy's layers and heights, with chaotic dust where the discs overlap. An asymmetry band is measured on NGC 6240, the Antennae and NGC 6670 before step 15. |
| request-9 | major | The reach table counts only changes, and some rows fail its own rule: NGC 4650A takes 7 clicks. The links may not give the looks. There is no pass mark. | Accepted | Recounted by the table's own rule: NGC 4650A is 7. Every click is now counted: steps, More and cards. Each row is scripted as an interface test. A row passes when its measured signature lies in a band measured on its twin, as `planet-presets.test.ts` checks world kinds. Rings get their own star birth and dust. |
| request-10 | major | Square or six-sided spirals, and real arms' straight "rows", have no path. | Accepted | Merged with walk-23. "Arm shape: curved ↔ angular" and "Corners per turn 3–8 [12]" go under Arms › More (step 9). A straight side is a piece whose winding runs from small to large; drawn arms keep their corners. A hexagonal spiral joins the fantastic rows. |
| request-11 | major | A galaxy from the user's own sketch takes dozens of strokes. "Never copied in" is stricter than D193, which forbids photographs, not one's own drawing. | Accepted | Becomes the user's decision J7, with a recommended yes. "Use my drawing" turns a drawing's lines into drawn arms and rings, and its colours into strokes. No pixel of it appears. Photographs stay out. |
| request-12 | minor | Small fixed limits: 3 neighbours; a bar refused in smooth galaxies; no amount of old light; no colour brush; [24] arms before the engine holds them; no nuclear dust spiral; untested emitter limits. | Accepted | All seven are adopted. Neighbours become a list bounded by memory, with a warning past three. A bar shows in a smooth galaxy with the odd-mix line. "Old stars 0–4×" is added, and so is a Tint brush. 24 arms come only from step 9 (checked: today's shader holds 12). "Nuclear spiral" joins Dust's pattern. The limits are reported by the computer test. |
| request-13 | minor | Colour has four owners. How many and Each arm both set the arm count. Wind has two homes. | Accepted | Age becomes "Age of the old stars". Star birth owns young light and pink gas. Colours become overrides per population, and the camera only develops. How many counts the arms; Remove sets an arm's strength to 0 and keeps its id; drawn arms show as "4 + 1 drawn". Wind lives on the "Jets and wind" card, worked out from star birth. |
| request-14 | minor | "Where stars are born" has no "in the middle" end, so blue compact dwarfs and nuclear starbursts need a brush. | Accepted | One track: in the middle ↔ along the arms ↔ everywhere. The wind's cones start where star birth is densest. A "Blue compact dwarf" start is added. |

## Critic 2: a walk through the screens

**Verdict.** At the screens the frame mostly holds. It fits 1,916 × 1,118, except the grouped grid, and reuses words
and habits from the Planet Studio. But several promises break in use:

- Realms split when an arm or ring is added or removed.
- The dragging picture has no bar.
- Touching a dial silently locks it.
- Closing, Escape, starting points and the first edit of an older galaxy each hide work or blame the wrong dial.
- The mock-ups contradict the design in about ten places.

| Id | Severity | Problem | Decision | Reason |
|---|---|---|---|---|
| walk-15 | major | Realms do not stay whole: each system picks its carrier alone. Adding or removing an arm or ring, or Bar → strong, splits 4 to 9 of 12 realms. | Accepted | Re-ran `realms.mjs`. A fifth arm breaks 8 of 12 realms (21 systems cut off). One arm removed breaks 4 (32). Arms 4 → 2 breaks 9 (61). A ring breaks 7 (18). Adopted: held systems never switch to an added part; a removed carrier's systems move one realm at a time; Apply's line is worked out from the result, with split realms drawn red; realms are drawn on every step of a kept map; the ride test requires "no member cut off". |
| walk-16 | major | "Set by hand" is also the lock. After a few minutes of trying dials, Surprise me, the variations and Shuffle run dry, and driver dials go quiet without saying so. | Accepted | Set by hand (the links leave it alone) is split from a padlock (the tries leave it alone). Lock this step locks; each button says what it keeps ("keeps 2 locked"). A driver whose every target is your own says so: "moves nothing now: … · let them follow". A test checks that variations still differ after 1,000 random runs. |
| walk-17 | major | The dragging picture has no bar and a round middle. Release jumps to the 3D, and the 512² map repaint is left out of "at once". | Accepted | Merged with engine-35. Checked: the prototype's quick picture has no bar term and a fixed exposure of 12, against the 3D's metered 13.5. The crop shows a round middle against a barred one. The plan adds the bar, the middle's shape and the 3D's exposure, all through shared code. The quick picture stays until the 3D is cleaner, then one cross-fade. The words become "about 4 pictures a second without a graphics card (estimate)". |
| walk-18 | major | The mock-ups the user will judge contradict the design in about ten places. Two are promises: starts keep own changes, and an A2 poster takes 25 minutes. | Partly | The critic partly read an older mock (`1-shape.png`, 03:21). The current four (04:54) already have the design's starts and groups, Beta ? on the neighbour, bands, ticks, hatched ends and grey lines, one Surprise me, and "Check the detail". Still wrong, and listed for redrawing: the A2 time (the design's own figures give 9–20 h), the ring's Kind, no tipping mark, the Save box inside the step, the neighbour's first controls, "Big telescope", the camera sentence and the dots. One full dial row is drawn at true size. |
| walk-19 | major | Closing keeps the draft silently, while Look… changes the map at once. The draft can go stale, and Look…'s marks and the undo are unstated. | Accepted | A note on the map for a few seconds: "kept, not on the map yet · Apply now · Back to the studio". The draft is stored as changes over the design it started from and shown over the map as it is now, naming values changed meanwhile. Look… writes values as set by hand. The studio's undo is kept with the draft. |
| walk-20 | major | What a start replaces is defined for dials only: extras, strokes, the camera, the map, the name and the view are unsaid. | Accepted | A start gives what its picture shows in Shape, Arms, Stars and dust and the galaxy's own extras. Locked values stay. It never touches the Photograph, the Map, the name, strokes or drawn lines, and changes the view only if you have not turned it. "Bring back" lists cards too. Surprise me follows the same rule. |
| walk-21 | major | "At most four decisions a screen" is false: Photograph has 7, and Extras with two cards has 6. The Neighbour card has 4 first controls, and the counts are off. | Accepted | Counted again: true. Save as a picture moves to a header button with its own sheet. In Extras only the card being edited is open. The Start step's own Surprise me goes (the strip has it). The budget test counts visible, enabled controls in the 1,916 × 1,118 screenshots. |
| walk-22 | major | Saving an A2 poster: the studio pauses for hours, with no visible job, no map photograph from it, no "Render it now" after Apply, and missing format, shape and background. | Accepted | A2 at Good is 9–20 h in software by E1's figures. Each size's time and disk now show in the size list. A job chip shows progress, Stop and Resume. "Also give the map this photograph" and "Render it now" after Apply are added, with Upright/Wide, format and background; map marks are hidden until a map exists. Settled with E12: the quick picture keeps following the dials when it costs the job under 10 % (measured at step 6); the 3D waits. |
| walk-23 | major | Fantastic options are scattered, no start is fantastic, angular spirals have no dial, the rarity word ignores colour, and a bar in a smooth galaxy is refused. | Accepted | Merged with request-10 and request-12(b). A "Beyond nature" group of starts; Arm shape and Corners; chosen colours counted in the rarity word; a bar drawn in smooth galaxies; Find a setting answers "fantasy", "unreal" and "strange". |
| walk-24 | major | Placing a neighbour: a drag on a tilted picture has no depth, handles come only at step 17, the quick picture cannot show off-plane parts, and tails reach past the frame. | Accepted | Placed on the From above view, with In front ↔ behind and Tilt under More. Outlines follow the finger, and the light comes after release. The neighbour's handle comes at step 15. The view zooms out once to fit; a "Whole system" view is added. Slow dials say "about N s after each change". |
| walk-25 | major | Dragging Size leaves the galaxy the same size on screen, because the camera follows the radius. | Accepted | Checked: the camera's distance and scale follow the radius. The camera now holds still while Size moves, with a scale bar and a faint Milky Way outline "for size", and reframes on release. |
| walk-26 | major | About ten settings show little at the default Tilted view or lie outside the frame. The every-option test names no view. | Accepted | Each option records the view where it shows, which appears in a corner inset while the dial moves; outskirt settings zoom out. The every-option test runs at the default view, and its failures are listed. |
| walk-27 | major | The first change to an older galaxy swaps its whole look in the same moment as a winding nudge, against J1 and E2. | Accepted | A look never changes as part of a dial move. An older galaxy opened in the studio keeps its look: "Made with the older look · See the new look" opens a before-and-after, and taking the new look is its own undo step. This holds under either answer to J1. |
| walk-28 | major | With a bar, three arms and a ring, where do the arms start? Lowering the count deletes arms with their edits. | Accepted | With a ring, all arms start evenly round it. Without one, two start at the bar's ends and the rest between them at the same radius; About this says so. A removed arm keeps its edits, hidden. A link never lowers the count on a map whose held systems lie on those arms. |
| walk-29 | major | Escape closes the whole studio, though people press it to leave a menu, a bubble or the whole-screen view. | Accepted | Escape closes the innermost open thing and never the studio; only × closes it. The whole-screen view has a Back button. This overrides rules-52's "Escape closes". |
| walk-30 | minor | First visit: the gallery opens on the Milky Way; two ways to make a galaxy; an old blurb; "three moves" is five clicks; the grid overflows; empty steps; the photograph may be taken for one's own. | Partly | Adopted: clicks counted from the gallery; "Make one now" folded under the studio button; a new blurb; four tiles a row at 76 × 64 with thin dividers; steps with nothing yet hidden; the photograph labelled "A real galaxy like yours". Not adopted: opening the family on Custom galaxy, because the Milky Way first is the user's own layout (D354). |
| walk-31 | minor | A click on the picture means different things by step and key. | Accepted | A click always asks "What is this?", and the bubble offers "Put home here" and "Close in here". Painting and drawing are modes with a banner and Done. Handles show only on their own step. No Alt gestures. |
| walk-32 | minor | Before is the last change only; previews are soft; takeovers are unlabelled; Kept mixes projects; the view's undo is unsaid. | Accepted | "As the map is" comes first when editing a kept map. Before ▾ offers "last change" and "as opened". Previews use the tile's ready-made picture. The picture is labelled when it is not the current design. Snapshots are for this visit, and My galaxies lives under Start › Yours. Turning the view is not an undo step; a start's view is. |
| walk-33 | minor | Confusing words: "Keep" for five things; "Lens"; "open" twice; "How long ago"; photographers' words; jargon in J. | Partly | Adopted: Lock this step; "Yours, unchanged: …"; Bright plateau; Kind's stops named by look; Stage of the meeting (coming ↔ just passed ↔ long after); Sharp; "Sharpening (about a minute here)"; "For printing and editing (larger file)"; plain J wording; the Planet Studio's "set by hand"; old and astronomers' names in Find a setting. Changed: "+ Snapshot" and "Snapshots" for this visit, "My galaxies" for the saved list, so "Keep" no longer names five things. |
| walk-34 | minor | About this (3 lines) and the one-line status are too small for what they carry and for waits of minutes. | Accepted | About this runs to six lines in a fixed order. Any wait over a second shows a thin progress bar along the picture's top, also in the whole-screen view. The job chip is added. |

## Critic 3: the engine

**Verdict.** The plan can be built. The WebGL2 limits hold, the software timings are honest, the riding re-runs, and the
cited faults are where it says, with two citations to correct. It is weakest where speed meets export quality:

- The drag preview is a separate flat renderer that cannot show off-plane options and drifts in colour.
- Memory, 16-bit output and galaxy posters are under-planned.
- There is no fallback for studio galaxies on computers without 3D.
- One 192³ texture is too coarse for posters.

| Id | Severity | Problem | Decision | Reason |
|---|---|---|---|---|
| engine-35 | major | The drag preview is a second renderer. It cannot show options off the plane, and its colours and exposure differ from the 3D (blue/red 0.74 against 0.88 in the outer disc). | Accepted | Merged with walk-17. On a graphics card the moving picture is the same 3D program at low detail and a fixed pixel budget. The flat quick picture is kept for software only, and only for options in the plane, built from the same colour, meter and display code. Options off the plane use a 3D draft and the word "a moment". The match is checked in numbers (each ring's mean within 3 levels, blue/red within 0.03, at four views) at every step that adds a part. |
| engine-36 | major | 16-bit output, float TIFF and galaxy posters are new code, the disk factors are 8-bit, step 3 is too small, and a 10,000-million-pixel galaxy is impractical. | Accepted | Checked: every writer is 8-bit (`png.ts:47`, `tiff.ts:65`, `poster-file.ts:139`). Exports become four one-session parts: the tile engine at 8 bits with posters and zoomable pictures; depth; Stop, Resume and estimates; the 1:1 check. Sizes are capped by estimated time (a warning past a working day), not by the poster limit. |
| engine-37 | major | One 192³ texture is 70–180 times blurrier than the disc, too coarse for shells, streams, knotted tails and jets. The dust's 64³ noise repeats. | Accepted | Merged with look-80 and look-85. Tails and streams become tubes along curves with knots; shells are caps with sharp edges; jets and wind are cones. The 3D texture keeps broad haze only, with a coarse occupancy grid. The dust's second lookup is turned and scaled by unrelated factors. Proved on 1:1 A2 crops beside NGC 474 and the Tadpole. |
| engine-38 | major | The memory budget undercounts structure fields, close maps, screen scaling and a job beside the studio. | Accepted | Structure is painted strip by strip into one scratch area under 20 MiB. The budget table counts device pixels. The computer test allocates the card's worst set and records what worked. A degrade ladder runs by itself, with one plain line. |
| engine-39 | major | Without the 3D, studio galaxies fall back to the flat painter, which knows six fields and would draw a ring or elliptical as a plain spiral. | Accepted | Merged with rules-54. A face-on picture is stored at Use and Apply and drawn by the flat painter. The old painter refuses studio designs. The studio says plainly when the card cannot draw. "Make one now" keeps making today's kind of galaxy, which the flat painter knows. The flat-fallback test is extended. |
| engine-40 | major | The headline timings are at half the studio's pixels, face on only, without screen scaling. | Accepted | Figures are stated at the studio's picture size with the scaling recorded. The moving picture keeps a fixed pixel budget (about 0.6 million, scaled up). "At once" is used only where measured. |
| engine-41 | minor | The Windows compiler risk is found late, and there are no shader rules for loops. | Accepted | A synthetic worst-case program goes into step 2's computer test. Rules: inside loops only explicit-level lookups; emitter loops bounded and culled per ray; parallel building where offered. |
| engine-42 | minor | Options touch several tiers (thickness moves points and systems; bent edges need new ray bounds), so the "exactly its tier" test would fail. | Accepted | Checked: points take heights from thickness, and the march uses flat slabs. Each option lists its set of tiers, and the keys test checks that set. The speed word is the slowest tier's. Bounds for warped and flared discs are written in. |
| engine-43 | minor | The face-on maps push arms by noise, but systems and points sit on the unpushed arms. | Accepted | For studio galaxies: the push is ported to TypeScript with the same hash and applied to systems, points, clouds and the flat picture, with a test that systems lie on the ridges. Older galaxies keep their pinned places. |
| engine-44 | minor | Until clean stops tile by tile, so grain steps at tile edges; "1 % of its light" is undefined in the sky. | Accepted | Merged with look-84. Noise is judged after the stretch in absolute levels per 16-px block, with a common minimum and neighbouring blocks within 2× of each other. A seam test uses a faint fixture. |
| engine-45 | minor | The film estimate is at working detail, and one exposure is wrong for fly-ins. | Accepted | Merged with rules-61. A 6-second film is restated as about 14 h as today's draft and 33–65 h at full detail (estimate). The exposure is metered at each camera key and eased between keys on a log scale. |
| engine-46 | minor | Neighbours have a memory figure but no time. | Accepted | Each Together start gets a time estimate and the word "slower". A two-galaxy fixture is timed in the computer test. Close maps are made for the nearest galaxy only, and neighbours' points are capped. |
| engine-47 | minor | Two mechanisms for arm pieces; float blending may need an extension. | Accepted | Instanced patches into half-float targets with additive or MAX blending (no float-blend extension needed); the coarse index is dropped. 300 pieces are timed in step 2. |
| engine-48 | minor | Peaked middles may be noisy and short of steps in the disc's march. | Accepted | A guess, made testable. Spheroid light comes from a precomputed table per Sérsic index. Proved at step 8 with n = 4 and 8 at 1, 8 and 40 samples. |
| engine-49 | minor | The user's card filters close detail differently from the test browser. | Accepted | One filter rule everywhere; the pins record it; one picture on the blind sheet is made on the user's computer. |
| engine-50 | minor | Two citations to correct: working detail in stills, and a zero-arm crash that cannot happen yet. | Accepted | Checked `galaxy.ts:139`: arms are clamped to at least one. Both are corrected in the technical notes. |

## Critic 4: the project's rules

**Verdict.** Mostly sound under the project's rules: legacy code frozen and pinned, versioned generators, stored
worked-out values, systems that ride, one undo step per Apply, a kept draft, nothing sent out. But:

- J1 is put unfairly and against one judge without a reason.
- The feature list misses arm names, export passes and SVG frames, and leaves studio galaxies without the D193
  fallback.
- Only the undo keys are caught.
- The Planet Studio's faults are left alone.
- Photographs have no licence list.
- The plan drifts from the routine.

| Id | Severity | Problem | Decision | Reason |
|---|---|---|---|---|
| rules-51 | major | J1 is unfair. It understates the cost of keeping looks, omits that D380–D382 changed every galaxy's look, omits that the Milky Way stops improving, and goes against a judge without reason. F4 contradicts it. | Accepted | Checked: the judges split (verdicts.txt:39 keep; :116 follow the app), and CLAUDE.md states D341. J1 now puts both options fairly, with costs. The recommendation changes to "follow the app": it is the user's own rule for looks, the practice of D380–D382, and appearance-first. Shapes, systems, names and renders stay frozen, and each change is shown first. F4 matches walk-27. |
| rules-52 | major | Only the undo keys are caught. Delete deletes chosen countries behind the studio; Ctrl+E closes it; Space plays the history. | Accepted | Checked in `App.tsx`: Delete and Space have no dialog check. One guard keeps project keys out of both full-window studios. The studio handles its own undo, redo and Delete. The draft is written on every change. Escape follows walk-29. An interface check is added. |
| rules-53 | major | Arm names (along the arms, in exports) are never mentioned: how studio arms are named, and whether names survive edits. | Accepted | Checked: names come from the shape's stream (`galaxy.ts:137-143`) and are written by `armLabels`. Each arm and ring takes a name from the names seed and its id, kept when others change. Older galaxies keep today's names, pinned. |
| rules-54 | major | No flat fallback for studio galaxies; the old painter would paint a legacy spiral from the summary fields. | Accepted | Merged with engine-39. |
| rules-55 | major | Real photographs would ship without a list of sources, credits and licences. Two have no source, and NGC 5907's is NOIRLab's. | Accepted | Checked: `refs/ngc3610` and `refs/ngc2768` have no archive id. A credits table (object, id, URL, exact credit, licence, changes) and a Help page are added, with a unit test. The two are replaced. J3 is reworded. Dial-tip pictures are counted. |
| rules-56 | major | Export passes and SVG frames are missing from "every feature kept"; each pass would draw the 3D again. | Accepted | Checked: the volume is drawn for both the "all" and "background" passes. The final path draws the galaxy once a frame for every pass and the SVG frame. Rows and a check are added, with the star finder, the map's note and "How the stars are drawn…". |
| rules-57 | major | The Planet Studio's lost-draft and key faults are left unmended and missing from the user's page. | Accepted | Step 1's guard covers both studios, and the Planet Studio keeps its draft too, reported in one line. Section 11 lists the faults found. |
| rules-58 | major | Dust threads, thin lanes and metering on the whole light repeat trials already not kept (D380, D381), uncited. | Accepted | Merged with look-76. Each is named with what is new, inside the two-trial budget. |
| rules-59 | major | Steps of 2–4 sessions break "a new session for each step", with one entry per step. | Partly | The steps stay as the user's milestones, as the Planet Studio plan's did (its step 13 had five entries, D278–D282). Each is split into one-session parts, each with its entry, push and something seen: 41 parts. |
| rules-60 | major | Every card figure needs the user's computer, but Windows builds are made only when asked, and the plan never asks. | Accepted | J6 asks for a Windows build after steps 2, 8 and 15. Without one, card figures stay marked "not timed on this computer". |
| rules-61 | minor | Shots become 3.6–4.7 times slower with no way back, and the film estimate is stale. | Accepted | Merged with engine-45. "Draft (as today)" is kept for shots, and the estimate is corrected. |
| rules-62 | minor | "Make one now" making studio galaxies breaks the seed's meaning and its test. | Accepted | It keeps making today's kind of galaxy from the six fields, with "Open it in the Galaxy Studio…". The test stays. |
| rules-63 | minor | The start rule cites the story line's themes, which D379 calls a fault, and the dot replaces ↺ (D207) and "set by hand". | Partly | (a) The precedent is corrected: D379's record lists replacing own changes as a known fault. The rule is kept and stated openly as a departure: a start gives its picture, locked values stay, and "Bring back" restores the rest, because the picture clicked is what you get. (b) Adopted: "set by hand" with ↺, no dot. |
| rules-64 | minor | The look, the first wish, reaches the user only after 11–13 sessions, behind exports. D272 is cited wrongly. | Accepted | The order changes: the look (steps 4 and 5) comes before exports (step 6). The honest gap sheet comes at about session 7, the first new look at about 8, and the gate at about 11. D272 and D380 are cited for what they say. |
| rules-65 | minor | Only encounters are marked "Beta ?", though the whole studio is unfinished for 40 sessions. | Accepted | The Custom galaxy card and the studio's title carry "Beta ?" from step 1 until the user says it is done (D354). |
| rules-66 | minor | The per-step checks go beyond "fast checks only", and studies have no two-trial budget. | Partly | Each part runs the routine's fast checks and its own fixed views before and after. Sweeps and the starts' regression run only at steps that add options or change the look. Studies get two trials and a line on what one would see. Changed: the galaxy workflow step runs alone at steps that change the card, the map's buttons or exports (about 10 minutes), not only when asked. Otherwise those changes go untested. |
| rules-67 | minor | No plan file, no length for D383, no CLAUDE.md change (already at its limit) and no branch. | Accepted | Checked: CLAUDE.md is 2,300 words. Plan file `docs/GALAXY_STUDIO_PLAN.md`; D383 under 40 lines; CLAUDE.md line 95 replaced and a line trimmed; branch `claude/epic-hawking-sii9jx`. |
| rules-68 | minor | "Renders never change" against re-developing kept renders by themselves. | Accepted | Re-developing is a button and one undo step: a new file, the old one kept for undo. |
| rules-69 | minor | Pages promise figures nobody checked: "25 minutes" for an A2 poster, and "any size" without hours. | Accepted | Merged with walk-18 and walk-22. Times are shown as ranges marked estimates; At a glance says large posters take hours. |

## Critic 5: the look

**Verdict.** The design aims at the right things: texture at every scale, a camera's fingerprint, one exposure, 1:1
checks and the user's eye over the numbers. But its proof of realism does not hold:

- The bands depend on pixel scale and on unrecorded crops.
- Grey noise passes them.
- The gate judges pictures without the camera's stars, sky and noise.
- The noise model is backwards.
- There is no yardstick outside face-on spirals.

| Id | Severity | Problem | Decision | Reason |
|---|---|---|---|---|
| look-70 | blocker | The bands depend on pixel scale and an unrecorded crop. Real photographs fail them at the judging view's scale, and the rule rewards glitter. | Accepted | Re-ran `exp9.py`. At a half-light radius of 220 px the twins give: knots 73–192, largest/median 5.2–13.1, fine detail 0.137–0.199, dark share 0.214–0.314. Every picture is now resampled to that scale and saved through one JPEG before measuring; crops are recorded; knots count from 3 px. The gaps are restated: knots a third to an eighth of the twins', not a tenth. |
| look-71 | major | The measures cannot tell a galaxy from noise: grey fractal noise passes 6 of 7. Two bands already pass today's renders. | Accepted | Picture checked. Negative controls (fractal noise, white grain) must fail every measure that gates; a measure they pass only informs. Added: colour variety at small scales, pink and blue knots by hue contrast, a knot-size slope, dust as darker-and-redder features along the arms, and arm against inter-arm contrast. |
| look-72 | major | The gate judges renders without stars in front, sky or camera noise. The blind sheet may reuse known photographs, and it is judged at half the map size. | Accepted | The Hubble-like sky-and-camera pass is built in the gate's step (5), before the gate. The blind sheet uses photographs the user has not seen, at 1,916 × 1,118 plus 1:1 crops, at every step that changes the look. |
| look-73 | major | Judging does not run at every look step or on the galaxies users make; the judging view is face on. | Accepted | Each step that changes the look ends with the starts' measures at their own view and face on, a contact sheet, the blind sheet and a regression of approved starts (about 11 minutes). Limited to those steps (rules-66). |
| look-74 | major | The noise model is backwards: grain grows with brightness, and the sky is clean. | Accepted | Checked: grain is added after the stretch, growing with √l. Camera noise is now added in linear light before the stretch (photon noise from signal and sky, plus a floor), correlated over 1–2 px for Hubble-like. A band of noise against brightness is set. Until clean refers only to sampling noise. |
| look-75 | major | The spiral measures do not fit smooth, ring or edge-on galaxies, and the edge-on check is already passed by today's faulty render. | Accepted | Measures per kind: smooth (Sérsic n, ellipticity, isophotes, colour gradient, clipping, clusters); rings (ring/core light, width, clumps, gap); edge on (lane edges' colour, clumpiness, light above the plane). At least four twins a kind at 1,280 px or more. |
| look-76 | major | Dust, the largest gap, repeats D381's rejected threads with no new idea; the centre's swirl is kept. | Accepted | Merged with rules-58. Dust is placed by the young-light chains, as lanes on the arms' inner edges and feathers at about 50°, with widths in light-years from M51 and NGC 1300 and an edge-sharpness measure. The swirl and the one-pitch streaks are replaced. Two trials. |
| look-77 | major | The first wish rests on one approach with two trials, and no second approach is named. | Accepted | The second approach is named: statistics learned from the twins per region, imposed at true sizes, with proof first on M51, as the planets' fine pattern was learned (D352). It becomes the user's decision J8. |
| look-78 | major | Detail at 1:1 on a poster has no measure and is looked at once. | Accepted | A 1:1 kit: arm, inter-arm and centre crops beside Hubble's full M101 and M51 at the same light-years a pixel, with point sources and dust-edge sharpness. Run at steps 5, 6, 9, 10 and the end. Before the final path, crops come from renders of sub-views. |
| look-79 | major | Webb-like cannot be made by recolouring visible light, and one B−V colour a population cannot feed filter mixtures. | Accepted | Populations carry light in camera bands from a table by age, and dust dims each band. Webb-like gathers its light again and is judged beside Webb's M74, or left out of the first set. Mock 4's sentence is corrected. |
| look-80 | major | Tails, bridges and shells in one 192³ texture lose their knots and sharp edges. | Accepted | Merged with engine-37. |
| look-81 | minor | The outskirts are unmeasured, and today's galaxies end in a soft round rim. | Accepted | Measures extend to 1.6–2.6 half-light radii, with point sources counted apart. The outer disc gets lone knots and arms that break up. |
| look-82 | minor | A scatter term adds light (it may not give brown edges); the glow round the bulge is unaddressed. | Accepted | First try one exposure per design for every view. Two scatter trials only if the edges stay orange, measured beside NGC 891 and NGC 4013. |
| look-83 | minor | Far galaxies behind one mean transparency lose their reddening and become blobs on posters. | Accepted | Transparency per colour (one more half-float target); far galaxies with shapes, their number set by the camera's depth. |
| look-84 | minor | Until clean can leave noise steps at tile edges. | Accepted | Merged with engine-44. |
| look-85 | minor | The dust's noise repeats on posters, and the planned mend was dropped. | Accepted | Merged with engine-37: the second lookup is turned and scaled, with an autocorrelation check on poster crops. |
| look-86 | minor | Two conventions for how a star spreads in one picture. | Accepted | One spread a camera, with its core in the picture's own pixels; only the halo and spike length scale. |
| look-87 | minor | The Cartwheel twin is a 1995 press sheet with insets. | Accepted | A single-frame photograph (Webb's weic2211, or a later Hubble one), credit checked; the start says when colours are not natural. |

---

## Changes the mock-up screens need (to match the final plan)

The four mock-ups are renamed `screen-1-start.png`, `screen-2-shape.png`, `screen-3-extras.png` and
`screen-4-photograph.png`.

**All four**:

- Title "Galaxy Studio · Beta ?".
- A "Save as a picture…" button in the header, left of the finish button.
- The dot ○/● is replaced by the words "set by hand" with ↺, and a padlock on the row under the pointer.
- "Kept / + Keep" becomes "Snapshots / + Snapshot".
- The right column's photograph is labelled "A real galaxy like yours (Hubble photograph)", with the exact credit from
  its page. For NGC 1300 (opo0501a) that is "NASA, ESA, and The Hubble Heritage Team (STScI/AURA)".
- About this uses "Yours, unchanged: …" in place of "Kept as you set: …".

**Screen 1 (Start)**:

- Four tiles a row at 76 × 64, with thin dividers in place of headings.
- Groups: Spirals, Smooth, Rings, Lively (with Blue compact dwarf), Faint (Faint dwarf, Faint and wide, Ghostly
  giant), Together · Beta ? (with Stripped) and Beyond nature (five fantastic starts). Then Yours.
- The foot of About this: "click to start from it; what you locked stays".

**Screen 2 (Shape)**:

- Kind's value is named by look ("small middle, open arms", not "open spiral").
- A tipping mark on Bar: "from here the arms start at the bar's ends".
- "Keep this step" becomes "Lock this step"; "More settings: 15" becomes "17".
- Size has a padlock example.
- "Sharpening… 12 of 40" becomes "Sharpening (about a minute here)", with a thin progress bar along the picture's top.
- Surprise me ▾ shows "keeps 1 locked".
- One full dial row is drawn at true size: band, worked-out tick, tipping mark, hatched end, grey line, ↺ and
  padlock.

**Screen 3 (Extras)**:

- Seven add pictures: Ring; Neighbour galaxy · Beta ?; Swept by a cluster's gas · Beta ?; Leftovers; Jets and wind;
  Little galaxies; Your own touches.
- The Ring card's first dials are Where, Tilt and Brightness (no "Kind of ring"), with "More settings: 8".
- Only the card being edited is open; the Neighbour card is folded to one line.
- When open, the Neighbour card shows Which, What happened and Stage of the meeting, with "Place it on the From above
  view".
- Suggested card "Bright plateau" (not "Lens").
- The neighbour's outline is drawn on the From above view, or labelled "placed from above".

**Screen 4 (Photograph)**:

- The Save box leaves the step. Its sheet, opened from the header, shows sizes with time and disk in the list: "Poster
  A2 · 9–20 h without a graphics card · 0.1–0.2 GB (estimate until your computer is timed)". It also has Upright or
  wide, format, background, "For printing and editing (larger file)", "Also give the map this photograph" and Check
  the detail; "with the map's marks" is hidden on a galaxy with no map.
- "Big telescope" becomes "Big ground telescope".
- Webb-like is marked "gathers its light again (about N s here)".
- About this: "Changing the camera never moves the galaxy: Hubble-like, Natural colour, the ground telescope, amateur,
  old plate and atlas print develop the same light again at once; Webb-like gathers its light again".
- The status reads "Ready", not "Developed".
- "Camera grain" replaces "grain" under More.

## The fresh reader's gaps

A fresh reader found 54 gaps after the critics. All were checked against the plan, this log and the code; 51 are
applied as asked or in fewer words, 3 in part (30, 45, 50, each for the reason given). The fixes made the plan 13,155
words; the trims listed below bring it to 11,984.

| # | Gap | Done | How, or why not |
|---|---|---|---|
| 1 | Reading of "the map making menu" | Yes | One sentence with the answer: "…a Galaxy Studio like it, opened from the New map page"; At a glance and sections 2, 6 and 7 now say "New map page", not "gallery" |
| 2 | Names that mean two things | Yes | All eleven renames in sections 2, 3 and 5; the mock-ups belong to the other worker (its redraw shows "Its light") |
| 3 | How faint after the meter | Yes | Shortened to one sentence in section 4; "after the meter" in its row |
| 4 | Ranges and bands | Yes | "counts" written "Star systems" (the only count with no band); "says why in its tip" moved to Going beyond |
| 5 | What Surprise me changes | Yes | Shortened: "what a start changes", the start rule being stated just above |
| 6 | Speed words | Yes | An empty Speed cell now means "a moment" (said in the legend); the height row's *estimate* left off by the Context rule |
| 7 | Apply floor until step 3 | Yes | Shortened |
| 8 | Tubes, caps and cones | Yes | The occupancy grid is left to the memory table, which names it |
| 9, 10 | Chorus: families built; 1,000 runs | Yes | As asked |
| 11 | Neighbours' cost | Yes | One bullet |
| 12 | Step 8's measures | Yes | "a table made once per peak" moved into 8a, where it is built |
| 13 | A picture made on your computer | Yes | Reworded |
| 14 | Without 3D graphics | Yes | The stored face-on picture is left to section 5, which says it |
| 15, 16, 17 | Hidden steps; the Preview label; little galaxies over 40 px | Yes | As asked (15 without its clause on starts, said in Starting points) |
| 18 | D381 and D380 cited | Yes | As asked |
| 19 | When you see it; pictures | Yes | Rows 20, 27, 38 (after gap 47); "a fault seen in the app" added (that picture exists) |
| 20 | Six smaller items | Yes | All six; (5) cites the story line's record (D379) in one sentence; (6) "(you are told once)" |
| 21–24 | Steps; one button; link numbers; the chain | Yes | Link numbers checked against the table |
| 25 | The routine's files | Yes | "copy both in" left out of the plan: an instruction for the copy, listed below |
| 26 | Kept maps against decision 1(b) | Yes | All four places |
| 27, 28 | Judging size; "the frame" | Yes | "the studio's layout" everywhere, decision 9 and the gates included |
| 29 | Each arm against How many | Yes | The first way (Arm pattern 0–1), so the counts stay 66 |
| 30 | Bright plateau shown as a card | In part | The mock-up bullets went for length, so the wrong card is gone from the plan; step 5's example keeps the ring's reason. The redraw greys "Little galaxies", not a Ring: a Ring card is already open on that screen, so that choice is kept |
| 31 | Barred start; Before on screen 1 | Yes | Words here; screen 1 was redrawn without Before by the other worker |
| 32, 33 | Yours row and step 7b; map photograph ≤ 12,000 px | Yes | As asked |
| 34 | Two units for the screen budget | Yes | One rule, in sections 2 and 6; section 3's copy of it removed |
| 35 | Phases, 2 s, MiB, step 4's blind sheet, archive ids | Yes | All five |
| 36–42 | Plain words | Yes | 37: "the new way of drawing arms", as in decision 9, step 9 and the road map. 38: dust darkens 6 % "of the disc", as measured (a ring of 0.4–1.6 half-light radii). 40: shortened. 42: rows repeating section 1 folded into one line, ten rows left |
| 43, 44 | Marking rules; wish 5 | Yes | "your computer is timed at step 2" for the long mark |
| 45 | Unmarked figures | In part | 13.5 marked *measured*; "about 25" and "(seconds)" left unmarked: the Context now makes every unmarked number an estimate |
| 46, 47, 48 | Seen items; step 6 in five parts, 42 sessions; six settings at step 1 | Yes | The road map already matches (08:23); D383 is in the repository (below) |
| 49 | Longer checks | Yes | Decision 10; "(`git archive HEAD`)" left out (the routine says how); minutes unmarked by the Context rule |
| 50 | Files only in the scratch folder | In part | Plan text applied. The ten files are copied unchanged into `stage/galaxy-studio/tools/` (`harness.ts:206-233` still the compile test). `ride.ts`, `move.ts`, `time.ts` and `harness.ts` import from the repository's `src/`; `exp9.py` reads this scratch folder's `refs/` |
| 51 | File names in section 2 | Yes | "Four pictures (1 Start, 2 Shape, 3 Extras, 4 Photograph) and the road map" |
| 52, 53, 54 | Grain; Alt+1 to Alt+5; realms today | Yes | Each checked in the code; the rows 52 and 54 meant to mend in section 11 were folded into its first line |

**Trimmed for length**: the Reach table (now one sentence); the mock-up bullets; the settings tables of steps 1–4 and
6–7 merged; progress as one row; section 11's repeats; section 9's line numbers that are easy to find again (the
renderer's table, holders, arm names, space view, some export lines), with its tests compressed; repeated *estimate*
marks; sentences said twice ("Generators are versioned", the second approach, "The eye outranks the numbers" in
section 6, "Failures are listed", "Studies get two trials", "Free disk is checked first", the ring bullet, the story
line's 65 settings).

**Left for the repository** (nothing in it was edited here):

- Copy `PLAN.md` and this log to `docs/research/galaxy-studio/`, and `stage/galaxy-studio/tools/` to its `tools/`.
- D383: 42 parts (39–47 likely), "the studio's layout", "the new way of drawing arms".
- Screen 4 still reads "develop the same light again"; section 2 now says "only re-colour the same picture".
- This log's mock-up notes above ("Brightness" on the Ring card, "Bright plateau" suggested) are replaced by gaps 2
  and 30.
